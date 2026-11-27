// What is worth doing next, as tasks a person or a bot can pick up — and the
// field reference and skeletons that let either one write the change.
//
// Every finding here already had an instrument; none of them spoke a shape a
// bot could act on. Deadlines came from scripts/lib/deadline-clock.mjs (the
// one "has it passed?" rule), relationship gaps from the doctor's
// relationship report (scripts/lib/relationship-health.mjs), link rot from
// the monthly external-link report, re-check months from the watchlist.
// This module reads those, never re-derives them, and gives each finding a
// stable key, the record it concerns, the question to answer and the
// change-request operation that would answer it.
//
// Three areas, one task list, for anyone — a person, an agent a person is
// directing, or an unattended run; each area has a playbook in
// maintenance/playbooks/:
//   verify   — is what we say still true? (dates, prices, eligibility, links)
//   connect  — can a reader find it from where they would look, and is each link right?
//   discover — what verified thing is missing? (learning for a tool, offers for a group)
//
// A task is a question, never an instruction to change something: "the
// deadline passed" may mean the next round opened, and the answer is on the
// provider's page, not here.

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {loadHubModel, relationshipReport} from '../doctor.mjs';
import {hasDeadlinePassed, statesAnywhereOnEarth} from './deadline-clock.mjs';
import {addDays, CHANGE_REQUEST_VERSION, evidenceBlocks, localToday, openWorkspace, ROW_KEY_ORDER} from './change-requests/index.mjs';
import {ASSESSMENT_FIELDS, TOOL_KINDS} from './change-requests/intake.mjs';
import {exploreSection as readExploreSection} from './change-requests/explore-sections.mjs';
import {compareText} from './relationship-health.mjs';
import {activeSetAside} from './maintenance-memory.mjs';

const require = createRequire(import.meta.url);
const {accountIdentity} = require('../../plugins/lib/url-identity.js');
const {AUDIENCE_VALUES} = require('../../plugins/lib/audience.js');
const {MADE_BY_VALUES} = require('../../plugins/lib/made-by.js');
const {cohortDateMeans} = require('../../plugins/lib/dated-windows.js');

// CONTRIBUTING.md, "The re-verification rota": 90 days, about 20 a week.
export const STALE_DAYS = 90;
// A row parked at lifecycle 'check' is re-asked "is there a new round?" this
// often; a row closing within this many days has its date re-confirmed.
export const CHECK_AGAIN_DAYS = 30;
export const CLOSING_SOON_DAYS = 14;
// A cohort note that reads like the last day to apply (C2's hint). The
// pages read the note's sentence about the row's own day with
// cohortDateMeans; this looser rule also catches a note that names a
// closing on another day.
export const COHORT_READS_AS_DEADLINE = /\bopen through\b|\bcloses?\b|\bdeadline\b|\bapplications (?:are )?accepted\b|\bruns? to\b|\bapplications?\b[^.;]*\b(?:to|until|by) \d{1,2} [A-Z][a-z]+/i;

/** What a cohort's date is by its note ('apply-by', 'ends', 'starts' or
 * null), the reading the Opportunities pages print. */
export function cohortReading(note, date) {
  return cohortDateMeans(note ?? null, String(date ?? '').slice(0, 10));
}
// An audience with fewer live offers than this is a discovery question.
const THIN_AUDIENCE = 12;

// A hub row's `verify` must list every source its front matter cites: the
// same five keys the verify operation checks (scripts/lib/change-requests/
// ops.mjs). A suggested request that left one out was refused by `plan`.
const HUB_SOURCE_KEYS = ['source', 'cost_source', 'access_region_source', 'access_account_source', 'access_deadline_source'];
const hubSources = (page) => [...new Set(HUB_SOURCE_KEYS.map((key) => page?.fm[key]).filter(Boolean))];
// Shelves where a wrong price or a wrong gate costs a reader money or an
// opportunity first (CONTRIBUTING.md, "Order by consequence").
const CONSEQUENTIAL_SHELVES = new Set([
  'model-api-access', 'cloud-compute-gpu', 'student-programmes', 'educator-programmes', 'funding-grants',
  'fellowships-mentorships', 'research-computing', 'startup-research-credits', 'developer-memberships',
  'hosted-inference-apis',
]);

function oldestCheck(item) {
  const dates = evidenceBlocks(item).map(({block}) => block.checked).filter((d) => typeof d === 'string');
  if (typeof item.linksChecked === 'string') dates.push(item.linksChecked);
  return dates.sort()[0] ?? null;
}

function newestCheck(item) {
  const dates = evidenceBlocks(item).map(({block}) => block.checked).filter((d) => typeof d === 'string');
  return dates.sort().at(-1) ?? null;
}

function liveRows(model) {
  return model.rows.filter((row) => row.state === 'live');
}

// Every kind of task the worklist raises; a task's key is `<kind>:<id>`.
// `hub set-aside` refuses a key whose kind is not here, so a typo cannot
// hide nothing in silence.
export const TASK_KINDS = Object.freeze([
  'deadline-passed', 'date-passed', 'cohort-date-is-end', 'cohort-is-deadline', 'closing-soon', 'next-round',
  'status-unsettled', 'stale-evidence', 'person-stale', 'watch-due', 'link-gone',
  'about-missing', 'works-missing', 'about-by-name', 'about-unnamed', 'page-unlinked',
  'learning-gap', 'audience-gap',
]);

export const FOCUS_FILE = 'maintenance/focus.json';

/**
 * The focus tier (maintenance/focus.json): the shelves this site is most
 * about, and the Learning rows that carry one of its topics or skills. A
 * missing file is no focus at all; a file that names no list is an error.
 */
export function readFocus(root) {
  const file = path.join(root, FOCUS_FILE);
  if (!fs.existsSync(file)) return {shelves: [], learning: {pillar: null, topics: [], skills: []}};
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = (value, where) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) throw new Error(`${FOCUS_FILE}: ${where} must be a list of keys`);
    return value;
  };
  return {
    shelves: list(doc.shelves, 'shelves'),
    learning: {pillar: typeof doc.learning?.pillar === 'string' ? doc.learning.pillar : null, topics: list(doc.learning?.topics, 'learning.topics'), skills: list(doc.learning?.skills, 'learning.skills')},
  };
}

/** The ids of the rows in focus: on a focus shelf, or a Learning row with a
 * focus topic or skill. */
export function focusRowIds(model, focus) {
  const shelves = new Set(focus.shelves);
  const topics = new Set(focus.learning.topics);
  const skills = new Set(focus.learning.skills);
  const ids = new Set();
  for (const row of model.rows) {
    const learning = row.pillar === focus.learning.pillar
      && ((row.item.topics ?? []).some((topic) => topics.has(topic)) || (row.item.skills ?? []).some((skill) => skills.has(skill)));
    if (shelves.has(row.placement) || learning) ids.add(row.id);
  }
  return ids;
}

/** Every task in `area` ("all" for every area), highest priority first.
 * `pending` (pendingFromBodies) and `setAside` (the set-aside file's
 * entries) keep tasks out; `focus` defaults to maintenance/focus.json. */
export function worklist(root, {area = 'all', today = null, limit = Infinity, pending, setAside = [], focus = readFocus(root)} = {}) {
  const model = loadHubModel(root);
  const focusShelves = new Set(focus.shelves);
  const inFocus = focusRowIds(model, focus);
  // "Has it passed?" is asked of the real clock (scripts/lib/deadline-clock.mjs:
  // UTC floor, never a day early); `today` is the reader's calendar date for
  // the "how long ago" questions. A test pins both with `today`.
  const now = today ? new Date(`${today}T12:00:00Z`) : new Date();
  today ??= localToday(now);
  const tasks = [];
  const want = (a) => area === 'all' || area === a;
  const task = (t) => tasks.push({...t, playbook: `maintenance/playbooks/${t.area}.md`});

  if (want('verify')) {
    for (const row of liveRows(model)) {
      const item = row.item;
      const page = row.page;
      const lifecycle = row.kind === 'hub' ? page?.fm.access_status : item.lifecycle;
      const date = row.kind === 'hub'
        ? (typeof page?.fm.access_deadline === 'string' ? page.fm.access_deadline.slice(0, 10) : null)
        : item.lifecycleDate ?? null;
      const aoe = row.kind === 'hub' ? /anywhere on earth|\bAoE\b/i.test(page?.fm.access_deadline ?? '') : statesAnywhereOnEarth(item);
      const base = {id: row.id, name: row.name, shelf: row.placement, url: row.homepage};
      if (['deadline', 'closing'].includes(lifecycle) && date && hasDeadlinePassed(date, now, {anywhereOnEarth: aoe})) {
        task({...base, area: 'verify', kind: 'deadline-passed', priority: 1, sortKey: date,
          question: `${row.name}: the window we list closed ${date}. Is a new round open or announced? If not, it becomes 'check' with the date removed.`,
          facts: {lifecycle, date, note: item.lifecycleNote ?? page?.fm.access ?? null},
          suggested: {op: 'lifecycle', id: row.id, to: 'check', note: '<what a reader finds today, present tense>', evidence: evidenceSkeleton()}});
        continue;
      }
      // Any other dated lifecycle whose day has gone (fixes/opportunities C2,
      // 2026-11-11): five cohort rows carried a past lifecycleDate on
      // 2026-11-11 and Closing soon still printed them, because only a
      // deadline or a closing date raised a task. A cohort's date is a start,
      // so it has passed once its day is over.
      if (!['deadline', 'closing'].includes(lifecycle) && date && /^\d{4}-\d{2}-\d{2}$/.test(date.slice(0, 10)) && date.slice(0, 10) < today) {
        task({...base, area: 'verify', kind: 'date-passed', priority: 1, sortKey: date,
          question: lifecycle === 'check'
            ? `${row.name}: it is between rounds, and the date it still carries (${date.slice(0, 10)}) has passed. Is a new round announced? If not, remove the date.`
            : `${row.name}: its ${lifecycle ?? 'listed'} date ${date.slice(0, 10)} has passed. Is a later round or cohort announced? If not, it becomes 'check' with the date removed.`,
          facts: {lifecycle, date, note: item.lifecycleNote ?? page?.fm.access ?? null},
          suggested: {op: 'lifecycle', id: row.id, to: 'check', note: '<what a reader finds today, present tense>', evidence: evidenceSkeleton()}});
        continue;
      }
      // A cohort whose own note reads like a closing date ("open through",
      // "closes", "deadline", "applications accepted"): the date may be the
      // last day to apply, which belongs under `deadline` (AFB, Talos and
      // AAAI were this shape on 2026-11-11).
      // Since review 2 (2026-11-12) also a cohort whose note's sentence about
      // its own day says the day is the last to apply ("run to 4 December")
      // or a cohort's last day ("8–29 November"): the pages print "Apply by"
      // or "Ends" from that sentence, and the record should say it.
      const reading = lifecycle === 'cohort' && date ? cohortReading(item.lifecycleNote, date) : null;
      if (reading === 'ends') {
        task({...base, area: 'verify', kind: 'cohort-date-is-end', priority: 2, sortKey: date,
          question: `${row.name}: its cohort date ${date} is the last day of the cohort by its note. Is a start date or an application deadline published? Record that day instead.`,
          facts: {lifecycle, date, note: item.lifecycleNote},
          suggested: {op: 'lifecycle', id: row.id, to: '<cohort | deadline>', date: '<the start day, or the last day to apply>', note: '<what the date means, from the official page>', evidence: evidenceSkeleton()}});
      } else if (lifecycle === 'cohort' && date && (reading === 'apply-by' || COHORT_READS_AS_DEADLINE.test(item.lifecycleNote ?? ''))) {
        task({...base, area: 'verify', kind: 'cohort-is-deadline', priority: 2, sortKey: date,
          question: `${row.name}: its cohort date ${date} sits beside a note that reads like a closing date. Is ${date} the day it starts, or the last day to apply (a deadline)?`,
          facts: {lifecycle, date, note: item.lifecycleNote},
          suggested: {op: 'lifecycle', id: row.id, to: '<cohort | deadline>', date, note: '<what the date means, from the official page>', evidence: evidenceSkeleton()}});
      }
      if (['deadline', 'closing'].includes(lifecycle) && date && date <= addDays(today, CLOSING_SOON_DAYS)) {
        // First priority, beside passed deadlines: readers act on this date
        // within days. At priority 2 its date sorted as text behind hundreds
        // of stale-evidence tasks keyed by older check dates, so "take the
        // top verify tasks" never reached a deadline due this week.
        task({...base, area: 'verify', kind: 'closing-soon', priority: 1, sortKey: date,
          question: `${row.name} closes ${date}. Is that still the official last day to apply?`,
          facts: {lifecycle, date},
          suggested: {op: 'verify', id: row.id, checked: CHECKED, urls: row.kind === 'hub' ? hubSources(page) : ['<every page you re-read>'], quotes: [{url: '<url>', quote: '<the date as the page states it>'}]}});
      }
      if (lifecycle === 'check') {
        // On Opportunities 'check' means "between rounds"; elsewhere it means
        // the official pages did not settle availability, which moves slower.
        const between = row.pillar === 'opportunities';
        const last = row.kind === 'hub' ? page?.fm.last_checked : item.lifecycleEvidence?.checked ?? newestCheck(item);
        if (last && last <= addDays(today, between ? -CHECK_AGAIN_DAYS : -STALE_DAYS)) {
          task({...base, area: 'verify', kind: between ? 'next-round' : 'status-unsettled', priority: between ? 2 : 3, sortKey: last,
            question: between
              ? `${row.name} is waiting for its next round (last read ${last}). Has one been announced?`
              : `${row.name}: its availability was unsettled when last read (${last}). Do the official pages settle it now?`,
            facts: {lifecycle, lastChecked: last, note: item.lifecycleNote ?? null},
            suggested: {op: 'lifecycle', id: row.id, to: between ? '<open | cohort | deadline (with date) | check>' : '<open | retired | check>', note: '<what a reader finds today>', evidence: evidenceSkeleton()}});
        }
      }
      const oldest = row.kind === 'hub' ? page?.fm.last_checked ?? null : oldestCheck(item);
      if (oldest && oldest <= addDays(today, -STALE_DAYS)) {
        const consequential = CONSEQUENTIAL_SHELVES.has(row.shelf) || ['deadline', 'closing', 'cohort'].includes(lifecycle);
        // A focus shelf's tools change their plans and prices often, and they
        // are what most readers come for: as urgent as a money shelf.
        const central = focusShelves.has(row.placement);
        task({...base, area: 'verify', kind: 'stale-evidence', priority: consequential || central ? 2 : 3, sortKey: oldest,
          question: `${row.name}: evidence last read ${oldest}. Do the cost, access route and facts still match the official pages?`,
          facts: {oldestCheck: oldest, cost: row.kind === 'hub' ? page?.fm.cost : item.cost},
          suggested: {op: 'verify', id: row.id, checked: CHECKED, urls: row.kind === 'hub'
            ? hubSources(page)
            : [...new Set(evidenceBlocks(item).map(({block}) => block.url))],
          quotes: [{url: '<url>', quote: '<what the page still says>'}]}});
      }
    }
    // People: a person's `checked` means every evidence page was re-read
    // (CONTRIBUTING.md, "Add a person"); twice the row cadence, since what a
    // person publishes moves more slowly than a price.
    for (const person of model.people) {
      if (typeof person.checked !== 'string' || person.checked > addDays(today, -2 * STALE_DAYS)) continue;
      task({area: 'verify', kind: 'person-stale', priority: 3, sortKey: person.checked, id: null, name: person.name, shelf: 'people', url: person.links ? Object.values(person.links)[0] : null,
        question: `${person.name}: their evidence was last read ${person.checked}. Do the pages still show what the record says (role, what they publish, languages, links)?`,
        facts: {person: person.id, checked: person.checked, evidence: (person.evidence ?? []).map((entry) => entry.url)},
        suggested: {op: 'verify', person: person.id, checked: CHECKED, urls: (person.evidence ?? []).map((entry) => entry.url), quotes: [{url: '<url>', quote: '<what it still shows>'}]}});
    }
    for (const [label, file] of [['watchlist', 'data/watchlist.json'], ['verification queue', 'data/verification-queue.json']]) {
      const doc = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
      for (const item of doc.items ?? []) {
        if (typeof item.next_check !== 'string' || item.next_check > today.slice(0, 7)) continue;
        task({area: 'verify', kind: 'watch-due', priority: 2, sortKey: item.next_check,
          id: null, name: item.name, url: item.url, shelf: label,
          question: `${item.name} (${label}) was due for a re-check in ${item.next_check}. Has it opened or launched? Add the row, or re-schedule with what the page says.`,
          facts: {nextCheck: item.next_check, note: item.note},
          suggested: {op: 'add', shelf: '<pillar>/<shelf>', row: '<npm run hub -- new add --shelf …>'}});
      }
    }
    const linkReport = path.join(root, 'research', 'overnight', 'external-link-check.json');
    if (fs.existsSync(linkReport)) {
      const report = JSON.parse(fs.readFileSync(linkReport, 'utf8'));
      const byUrl = new Map();
      for (const row of liveRows(model)) {
        for (const url of rowUrls(row)) {
          const key = accountIdentity(url);
          if (!byUrl.has(key)) byUrl.set(key, []);
          byUrl.get(key).push(row);
        }
      }
      // The report is an artifact another run uploaded, so only its status and
      // a URL matching one of the row's own are used, never its text: a forged
      // report once put headings and workflow commands into the task
      // (2026-11-19).
      const reportDay = [report.generatedAt, report.checked].find((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))?.slice(0, 10) ?? null;
      for (const result of report.results ?? []) {
        if (![404, 410].includes(result?.status)) continue;
        const key = accountIdentity(String(result.url));
        for (const row of byUrl.get(key) ?? []) {
          const url = rowUrls(row).find((own) => accountIdentity(own) === key);
          task({area: 'verify', kind: 'link-gone', priority: 1, sortKey: row.id, id: row.id, name: row.name, shelf: row.placement, url,
            question: `${row.name}: ${url} answered ${result.status}. Has the page moved (update the URL) or has the offer ended (lifecycle)? A 404 alone is not proof — open it in a browser.`,
            facts: {status: result.status, checkedAt: reportDay},
            suggested: {op: 'update', id: row.id, set: {homepage: '<new official URL>'}, expect: {homepage: row.homepage}, evidence: evidenceSkeleton()}});
        }
      }
    }
  }

  if (want('connect') || want('discover')) {
    const report = relationshipReport(model, []);
    if (want('connect')) {
      for (const pair of report.oneWayLearnToolPairs) {
        task({area: 'connect', kind: 'about-missing', priority: 2, sortKey: pair.resource, id: pair.resource, name: pair.resource, shelf: null, url: null,
          question: `${pair.resource} links ${pair.tool} from its page but does not declare about. Is it specifically about ${pair.tool} (the same product generation, not the same brand)?`,
          facts: pair,
          suggested: {op: 'connect', relation: 'about', from: pair.resource, to: pair.tool, evidence: {url: '<resource page>', quote: '<words naming the tool as its subject>'}}});
      }
      for (const link of report.peopleLinkingRowsWithoutWorks) {
        if (link.refused) continue;
        task({area: 'connect', kind: 'works-missing', priority: 3, sortKey: link.person, id: link.row, name: link.rowName, shelf: null, url: link.url,
          question: `${link.personName} links ${link.rowName}. Does its own source name them as its author, host or lead maintainer?`,
          facts: link,
          suggested: {op: 'connect', relation: 'works', person: link.person, row: link.row, evidence: {url: '<the work\'s own page>', quote: '<the credit line>'}}});
      }
      for (const match of aboutByName(model, root)) {
        task({area: 'connect', kind: 'about-by-name', priority: 3, sortKey: match.resource, id: match.resource, name: match.resourceName, shelf: match.shelf, url: null,
          question: `"${match.resourceName}" names ${match.toolName} and declares no about. Is it specifically about ${match.toolName}? (A vendor's general course is not about every product.)`,
          facts: match,
          suggested: {op: 'connect', relation: 'about', from: match.resource, to: match.tool, evidence: {url: '<resource page>', quote: '<words naming the tool as its subject>'}}});
      }
      for (const edge of aboutUnnamed(model)) {
        task({area: 'connect', kind: 'about-unnamed', priority: 3, sortKey: edge.resource, id: edge.resource, name: edge.resourceName, shelf: edge.shelf, url: edge.url,
          question: `${edge.resourceName} declares it is specifically about ${edge.toolName}, but its name, summary and facts never name ${edge.toolName}. Is the relationship right? If yes, a fact should say so; if not, disconnect it.`,
          facts: edge,
          suggested: {op: 'disconnect', relation: 'about', from: edge.resource, to: edge.tool, reason: '<why it is not specifically about this tool>'}});
      }
      for (const page of report.zeroInboundEntryPages) {
        task({area: 'connect', kind: 'page-unlinked', priority: 4, sortKey: page.permalink, id: null, name: page.title, shelf: null, url: page.permalink,
          question: `No other page links ${page.title} (${page.permalink}). Which page's question does it answer? Link it there — a prose edit for a person, not a change request.`,
          facts: page, suggested: null});
      }
    }
    if (want('discover')) {
      const inbound = new Map();
      for (const row of model.rows) for (const target of row.item.about ?? []) inbound.set(target, (inbound.get(target) ?? 0) + 1);
      for (const row of liveRows(model)) {
        if (row.pillar !== 'tools') continue;
        const featured = Boolean(row.item.landmark);
        if (!(featured || row.kind === 'hub') || inbound.get(row.id)) continue;
        task({area: 'discover', kind: 'learning-gap', priority: featured ? 2 : 3, sortKey: row.id, id: row.id, name: row.name, shelf: row.placement, url: row.homepage,
          question: `No course, guide or tutorial in the catalogue is specifically about ${row.name}. Is there a free or low-cost one with official, checkable access terms?`,
          facts: {featured, kind: row.kind},
          suggested: {op: 'add', shelf: 'resources/<courses-you-can-finish | guides-cookbooks | single-lessons-and-material | …>', row: {about: [row.id]}}});
      }
      const counts = new Map(AUDIENCE_VALUES.map((value) => [value, 0]));
      for (const row of liveRows(model)) {
        if (row.pillar !== 'opportunities') continue;
        const audience = row.kind === 'hub' ? row.page?.fm.access_audience : row.item.access?.audience;
        for (const value of Array.isArray(audience) ? audience : []) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      for (const [audience, count] of counts) {
        if (audience === 'anyone' || count >= THIN_AUDIENCE) continue;
        task({area: 'discover', kind: 'audience-gap', priority: 3, sortKey: String(count).padStart(4, '0'), id: null, name: audience, shelf: 'opportunities', url: null,
          question: `Only ${count} live offer(s) record who may apply as '${audience}'. Are there verified offers whose official terms name this group? Record the audience only from the provider's own words.`,
          facts: {audience, count},
          suggested: {op: 'add', shelf: 'opportunities/<shelf>', row: {access: {audience: [audience]}}}});
      }
    }
  }

  const skippedKeys = pending?.tasks ?? new Map();
  const asideKeys = activeSetAside(setAside, today);
  const keyed = tasks.map((t) => ({key: `${t.kind}:${t.id ?? t.facts?.person ?? slug(t.name)}`, ...t, focus: Boolean(t.id && inFocus.has(t.id))}));
  const seen = new Set();
  const unique = keyed.filter((t) => !seen.has(t.key) && seen.add(t.key));
  const unclaimed = unique.filter((t) => !skippedKeys.has(t.key));
  // Set aside only what no pull request already holds back: each task is
  // counted once, under the first reason it is out.
  const aside = unclaimed.filter((t) => asideKeys.has(t.key));
  const open = unclaimed.filter((t) => !asideKeys.has(t.key));
  // Within one priority a focus task comes first, except priority 1: a
  // deadline is a deadline whatever the shelf, and those keep their date
  // order (AGENTS.md: the worklist puts deadlines first).
  open.sort((a, b) => a.priority - b.priority || (a.priority > 1 ? Number(b.focus) - Number(a.focus) : 0) || compareText(a.sortKey, b.sortKey) || compareText(a.key, b.key));
  const counts = {};
  for (const t of open) counts[t.kind] = (counts[t.kind] ?? 0) + 1;
  return {
    version: CHANGE_REQUEST_VERSION,
    today,
    area,
    counts,
    skipped: unique.length - unclaimed.length,
    setAside: aside.map((t) => asideKeys.get(t.key)).sort((a, b) => compareText(a.key, b.key)),
    total: open.length,
    tasks: open.slice(0, limit).map(({sortKey, ...rest}) => rest),
  };
}

function slug(text) {
  return String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

// A check date is the day someone read the page (scripts/test-date-literals.mjs):
// a skeleton never types one in.
const CHECKED = '<YYYY-MM-DD you read it>';

function evidenceSkeleton() {
  return {url: '<the official page you read>', checked: CHECKED, quote: '<the exact words that support the change>'};
}

function rowUrls(row) {
  const urls = [];
  if (row.homepage) urls.push(row.homepage);
  for (const {block} of evidenceBlocks(row.item)) urls.push(block.url);
  for (const url of Object.values(row.item.links ?? {})) urls.push(url);
  return urls;
}

/**
 * Resources whose NAME names a live tool they do not declare `about` for.
 * Only names: a summary mentions products in passing, a title says what the
 * thing is. A tool name must be at least five letters, and is skipped when
 * it is a common word another row's name also uses for something else.
 */
export function aboutByName(model, root) {
  // The validator's own limits on who may carry `about`.
  const source = fs.readFileSync(path.join(root, 'scripts', 'validate-landscape.mjs'), 'utf8');
  const forbidden = new Set(validatorSet(source, 'ABOUT_FORBIDDEN_SHELVES'));
  const researchTracks = new Set(validatorSet(source, 'ABOUT_RESEARCH_TRACKS'));
  const researchShelf = source.match(/const ABOUT_RESEARCH_SHELF = '([a-z0-9-]+)';/)?.[1];
  const mayCarryAbout = (row) => !forbidden.has(row.shelf) && (row.shelf !== researchShelf || researchTracks.has(row.item.track));
  const tools = liveRows(model).filter((row) => row.pillar === 'tools' && row.name && row.name.replace(/[^A-Za-z]/g, '').length >= 5);
  const resources = liveRows(model).filter((row) => row.pillar === 'resources' && row.name && mayCarryAbout(row));
  const pattern = (name) => new RegExp(`(^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u');
  // A one-word tool name that is also an everyday word ("Happy", "Pieces")
  // matches titles about something else: such a name must not appear in
  // lower case as a word in other rows' prose.
  const prose = model.rows.map((row) => `${row.item.summary ?? ''} ${row.page?.fm.description ?? ''}`).join(' ');
  const everyday = (name) => !/\s/.test(name) && /^[A-Z][a-z]+$/.test(name)
    && (prose.match(new RegExp(`\\b${name.toLowerCase()}\\b`, 'g')) ?? []).length >= 3;
  const candidates = tools.filter((tool) => /[A-Z]/.test(tool.name) && !/^(?:The|An?|AI|Open)\b/.test(tool.name) && !everyday(tool.name));
  const matches = [];
  for (const resource of resources) {
    // A row that already declares `about` has had the question asked.
    if ((resource.item.about ?? []).length) continue;
    const hits = candidates.filter((tool) => pattern(tool.name).test(resource.name));
    // "Claude Code 101" names Claude Code, not Claude: the longest name wins.
    const kept = hits.filter((tool) => !hits.some((other) => other !== tool && other.name.length > tool.name.length && other.name.includes(tool.name)));
    for (const tool of kept) {
      matches.push({resource: resource.id, resourceName: resource.name, shelf: resource.placement, tool: tool.id, toolName: tool.name});
    }
  }
  return matches;
}

/**
 * `about` edges whose resource never names its tool — in its name, summary
 * (a hub page's description) or facts. Most are right and only under-described;
 * some are a brand mistaken for a product. Either way it is a question for a
 * reader of the resource's page, which is where the connection bot looks.
 */
export function aboutUnnamed(model) {
  const byId = new Map(model.rows.map((row) => [row.id, row]));
  const out = [];
  for (const row of liveRows(model)) {
    if (row.pillar !== 'resources' || !Array.isArray(row.item.about)) continue;
    const text = [row.name, row.item.summary, row.page?.fm.description, ...(row.item.facts ?? []).map((fact) => fact.value)]
      .filter(Boolean).join(' ').toLowerCase();
    for (const toolId of row.item.about) {
      const tool = byId.get(toolId);
      const toolName = tool?.name ?? toolId;
      const names = [toolName, toolName.replace(/\s*\(.*\)\s*$/, ''), toolId.replace(/-/g, ' '), toolName.split(/[\s(]/)[0]]
        .map((name) => name.toLowerCase().trim()).filter((name) => name.length >= 3);
      if (names.some((name) => text.includes(name))) continue;
      out.push({resource: row.id, resourceName: row.name, shelf: row.placement, url: row.homepage, tool: toolId, toolName});
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Field reference and skeletons
// ---------------------------------------------------------------------------

/** The string members of `const NAME = new Set([...])` in the validator — the
 * same parse scripts/test-vocabulary-parity.mjs uses, so this reference can
 * never disagree with the gate it describes. */
function validatorSet(source, name) {
  const block = source.match(new RegExp(`const ${name} = new Set\\(\\[([\\s\\S]*?)\\]\\);`));
  if (!block) return [];
  return [...block[1].split('\n').map((line) => line.replace(/\/\/.*$/, '')).join('\n').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
}

function validatorScopes(source) {
  const block = source.match(/const STRUCTURED_LEARNING_SHELF_SCOPE = new Map\(\[([\s\S]*?)\]\);/);
  return Object.fromEntries([...(block?.[1] ?? '').matchAll(/\['([a-z0-9-]+)', '([a-z]+)'\]/g)].map((m) => [m[1], m[2]]));
}

const REQUIRED = {
  all: [
    'id: kebab-case, unique, never a retired id',
    'name: carries the institution or publisher ("Intro to X (University of Y)") — the search index drops a repeated name',
    'homepage: https, canonical, no tracking parameters',
    'summary: 30-160 characters, ends with a period, original, no merit language ("best", "leading", "popular" …)',
    'cost + costEvidence {url, checked}: the official page that settles it; cost "unknown" also needs costNote',
    'topics: 1-3, the main subject first',
    'track: from this shelf (tracks below)',
    'facts: [{kind, value, url, checked}] — each fact its own official page and date',
  ],
  resources: ['scope (this shelf: see scope)', 'level: the lowest level it is written for', 'madeBy: who can take it down or relicense it', 'languageCodes + languageEvidence when the lessons themselves are not (only) English', 'about: [tool id] when it is specifically about a catalogued tool'],
  opportunities: ['lifecycle (+ lifecycleEvidence unless open; lifecycleDate for deadline/closing = the LAST day anyone can submit)', 'access {region, countries?, account, audience?, url, checked} — audience only from the provider\'s words; absent is "not recorded", never "anyone"'],
  tools: ['openness, deployment, inferenceLocation where the official pages settle them', 'assessment on the add operation: use case, kind, support, closest alternatives, distinction, inclusion and dated official evidence (see intake below)'],
};

/** Every shelf, or one shelf's vocabulary, groups, tracks and an exemplar. */
export function shelfFields(root, shelfRef = null) {
  const source = fs.readFileSync(path.join(root, 'scripts', 'validate-landscape.mjs'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape-source', 'manifest.json'), 'utf8'));
  const shelves = [];
  for (const category of manifest.categories) {
    for (const relativeFile of category.subcategories) {
      const shelf = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape-source', relativeFile), 'utf8'));
      shelves.push({ref: `${category.key}/${shelf.key}`, pillar: category.key, shelf});
    }
  }
  if (!shelfRef) {
    return {
      shelves: shelves.map(({ref, shelf}) => ({shelf: ref, label: shelf.label, group: shelf.group, rows: shelf.items.length, note: shelf.intents?.note ?? null})),
      groups: manifest.categories.flatMap((category) => category.groups.map((group) => ({group: `${category.key}/${group.key}`, label: group.label}))),
      structure: 'a shelf\'s label and group change through update with shelf (hub new update --shelf <pillar>/<shelf> --label | --group); groups, their labels and the order are edited in data/landscape-source/manifest.json',
    };
  }
  const found = shelves.find(({ref, shelf}) => ref === shelfRef || shelf.key === shelfRef);
  if (!found) return {error: `no shelf '${shelfRef}' — npm run hub -- fields lists them`};
  const {ref, pillar, shelf} = found;
  const routed = new Set((shelf.intents?.groups ?? []).flatMap((group) => group.match?.track ?? []));
  const used = new Set(shelf.items.map((item) => item.track).filter(Boolean));
  const exemplar = [...shelf.items].reverse().find((item) => item.kind === 'map-only' && item.status !== 'retired' && !item.landmark);
  return {
    shelf: ref,
    label: shelf.label,
    group: shelf.group,
    pillarGroups: manifest.categories.find((category) => category.key === pillar).groups.map((group) => ({key: group.key, label: group.label})),
    note: shelf.intents?.note ?? null,
    groups: (shelf.intents?.groups ?? []).map((group) => ({key: group.key, question: group.question, match: group.match})),
    tracks: [...new Set([...routed, ...used])].sort(),
    scope: validatorScopes(source)[shelf.key] ?? null,
    ...(shelf.key === 'learning-platforms' ? {scopeExceptions: {'certification-exams': 'single for one assessment; catalog for a collection of credentials or practice assessments'}} : {}),
    required: [...REQUIRED.all, ...(REQUIRED[pillar] ?? [])],
    vocabulary: {
      topics: validatorSet(source, 'TOPICS'),
      skills: validatorSet(source, 'SKILLS'),
      cost: validatorSet(source, 'COSTS'),
      factKinds: validatorSet(source, 'FACT_KINDS'),
      lifecycle: validatorSet(source, 'LIFECYCLES'),
      level: validatorSet(source, 'MAP_ONLY_LEVELS'),
      scope: validatorSet(source, 'SCOPES'),
      linkKinds: validatorSet(source, 'LINK_KINDS'),
      accessAccount: validatorSet(source, 'ACCESS_ACCOUNTS'),
      audience: AUDIENCE_VALUES,
      madeBy: MADE_BY_VALUES,
      openness: validatorSet(source, 'OPENNESS'),
      deployment: validatorSet(source, 'DEPLOYMENT'),
      inferenceLocation: validatorSet(source, 'INFERENCE_LOCATION'),
    },
    keyOrder: ROW_KEY_ORDER,
    ...(pillar === 'tools' ? {intake: {required: 'assessment on the add operation, not on the row', kinds: TOOL_KINDS, fields: ASSESSMENT_FIELDS, comparedWith: 'existing Tools ids; explain an empty list in distinction', evidence: 'official {url, checked, quote} supporting the use case and maintenance/support review'}} : {}),
    exemplar: exemplar ?? null,
    authority: 'npm run validate:landscape is the gate; this is a reference generated from it',
  };
}

/** A change-request skeleton for one operation. Angle-bracket placeholders
 * are left to fill in; the plan refuses any that remain. */
export function skeleton(root, op, {id = null, shelf = null, overview = false, label = false, group = false, exploreSection = null, actor = 'human', name = null} = {}) {
  const today = localToday();
  const evidence = evidenceSkeleton();
  const wrap = (operation, title) => ({
    $schema: '../change-request.schema.json',
    version: CHANGE_REQUEST_VERSION,
    id: `${today}-${op}-${id ?? 'record'}`,
    title,
    actor: actor === 'agent' ? {kind: 'agent', name: '<what ran it: a scheduled Codex task, a CI job…>', model: '<model id>'} : {kind: 'human', name: '<your name>'},
    rationale: '<why this change is worth making, for the reviewer>',
    operations: [operation],
  });
  if (op === 'add') {
    const fields = shelf ? shelfFields(root, shelf) : null;
    const pillar = fields?.shelf?.split('/')[0];
    const row = {
      kind: 'map-only', id: id ?? '<kebab-case-id>', name: name ?? '<Name (Institution)>', homepage: '<https://…>',
      summary: '<30-160 characters, ends with a period.>', cost: `<${(fields?.vocabulary.cost ?? []).join(' | ')}>`,
      costEvidence: {url: '<https://… official pricing or access page>', checked: CHECKED},
      topics: ['<1-3 topics>'], track: `<${(fields?.tracks ?? []).join(' | ')}>`,
      facts: [{kind: '<benefit | eligibility | application | …>', value: '<one sentence>', url: '<https://…>', checked: CHECKED,
        ...(actor === 'agent' ? {quote: '<the words on that page that say this fact>'} : {})}],
      sharesDomainWith: 'auto',
    };
    if (pillar === 'resources') Object.assign(row, {scope: fields.scope ?? '<single | course | catalog>', level: '<newcomer | intermediate | advanced>', madeBy: `<${MADE_BY_VALUES.join(' | ')}>`, about: ['<tool id, if specifically about one>']});
    if (pillar === 'opportunities') Object.assign(row, {lifecycle: '<open | cohort | deadline | closing | check>', access: {region: '<who may apply, where>', account: '<none | free | application | unknown>', audience: ['<only if the page says>'], url: '<https://…>', checked: CHECKED}});
    const assessment = pillar === 'tools' ? {
      kind: `<${TOOL_KINDS.join(' | ')}>`,
      ...Object.fromEntries(Object.entries(ASSESSMENT_FIELDS).map(([key, instruction]) => [key, `<${instruction}>`])),
      comparedWith: ['<closest existing Tools id; empty only with an explanation in distinction>'],
      evidence: [{url: '<official documentation or repository>', checked: CHECKED, quote: '<words supporting the use case and maintenance/support assessment>'}],
    } : undefined;
    return wrap({op: 'add', shelf: fields?.shelf ?? '<pillar>/<shelf>', row, ...(assessment ? {assessment} : {}), evidence: [{url: '<each page cited>', quote: '<the words that support the row>'}]}, `Add ${name ?? '<name>'}`);
  }
  const target = id ?? '<row id>';
  if (op === 'update' && exploreSection && !id && !shelf) {
    const {data} = readExploreSection(openWorkspace(root), exploreSection);
    return wrap({op: 'update', exploreSection, set: {rows: structuredClone(data.rows)}, expect: {rows: structuredClone(data.rows)}, reason: '<which existing shelf question or track changed, and why the revised bindings preserve the board’s scope>'}, `Repair ${exploreSection} bindings`);
  }
  if (op === 'restore') {
    const ws = openWorkspace(root);
    const retired = id ? ws.json('data/retired-ids.json').landscape[id] : null;
    return wrap({op: 'restore', id: target, shelf: shelf ?? '<pillar>/<shelf>', fromRevision: '<fixed 40-character Git revision containing the original row>', expectRetired: retired ?? {name: '<original name>', reason: '<exact registered removal reason>', removed: '<YYYY-MM-DD>'}, row: {kind: 'map-only', id: target, name: '<original name>', homepage: '<original homepage>', added: '<original added date>', summary: '<corrected role; no Featured or starting-point selection>'}, reason: '<why the same-product removal was mistaken>', assessment: {kind: 'supporting-utility', ...Object.fromEntries(Object.entries(ASSESSMENT_FIELDS).map(([key, instruction]) => [key, `<${instruction}>`])), comparedWith: [], evidence: [evidence]}, evidence: [evidence]}, `Restore ${name ?? target} after removal review`);
  }
  if (op === 'update' && shelf && !id) {
    const ws = openWorkspace(root);
    const current = ws.shelves.get(shelf);
    if (!current) throw new Error(`unknown shelf '${shelf}'`);
    // The shelf's place in the structure: its name, or its group. The key,
    // the file and every URL stay; `plan` lists where the old label is
    // still printed.
    if (label) return wrap({op: 'update', shelf, set: {label: '<the new label: what the shelf holds, in a reader\'s words>'}, expect: {label: current.shelf.label}, reason: '<what a reader could not find or tell apart under the old label>'}, `Relabel ${current.label}`);
    if (group) {
      const groups = ws.json('data/landscape-source/manifest.json').categories.find((category) => category.key === current.pillar).groups;
      return wrap({op: 'update', shelf, set: {group: `<${groups.filter((entry) => entry.key !== current.shelf.group).map((entry) => entry.key).join(' | ')}>`}, expect: {group: current.shelf.group}, reason: '<why the shelf belongs with that group\'s shelves>'}, `Move ${current.label} to another group`);
    }
    if (overview) return wrap({op: 'update', shelf, set: {overview: structuredClone(current.shelf.overview ?? [])}, expect: {overview: structuredClone(current.shelf.overview ?? null)}, reason: '<category purpose, representative alternatives, usable access and evidence; explain changes independently of task starts>'}, `Review ${current.label} overview`);
    return wrap({op: 'update', shelf, set: {intents: structuredClone(current.shelf.intents ?? {restLabel: 'Other entries', groups: [{key: '<task-key>', question: '<the reader task>', match: {track: ['<existing track>']}, starts: []}]})}, expect: {intents: structuredClone(current.shelf.intents ?? null)}, reason: '<reader need, alternatives considered, setup and support limits; explain each changed start>'}, `Review ${current.label} starting points`);
  }
  const operations = {
    update: {op: 'update', id: target, set: {'<field>': '<new value>'}, expect: {'<field>': '<the value it replaces>'}, evidence},
    fact: {op: 'fact', id: target, kind: '<eligibility | benefit | …>', expect: '<current fact text, or null to add>', value: '<new fact, or null to remove>', evidence},
    lifecycle: {op: 'lifecycle', id: target, to: '<open | cohort | deadline | closing | check | retired>', date: '<YYYY-MM-DD for deadline/closing>', note: '<what a reader finds today>', evidence},
    connect: {op: 'connect', relation: '<about | works>', from: '<resource id>', to: '<tool id>', evidence: {url: '<page>', quote: '<words>'}},
    disconnect: {op: 'disconnect', relation: '<about | works>', from: '<resource id>', to: '<tool id>', reason: '<why the relationship is wrong>'},
    verify: {op: 'verify', id: target, checked: CHECKED, urls: ['<every page you re-read>'], quotes: [{url: '<url>', quote: '<what it still says>'}]},
    watch: {op: 'watch', name: '<programme name>', url: '<https://…>', next_check: '<YYYY-MM>', note: '<what was checked, and what would make it catalogue-ready>'},
    rename: {op: 'rename', id: target, to: '<new id, or leave out>', name: '<new name, or leave out>', reason: '<20-300 characters: what changed>'},
    move: {op: 'move', id: target, to: '<pillar>/<shelf>', track: '<a track of that shelf>', reason: '<why it belongs there>'},
    merge: {op: 'merge', id: target, into: '<id of the record it duplicates>', reason: '<why they are the same thing>'},
    remove: {op: 'remove', id: target, reason: '<why it should not be listed>', replacedBy: '<where old bookmarks should go, or leave out>', redirectTo: '<a hub row only: where its page forwards>'},
    'move-page': {op: 'move-page', page: '<docs/… path of the page>', to: '<new docs/… path, ending .md>', reason: '<why it moves>'},
    'remove-page': {op: 'remove-page', page: '<docs/… path of the page>', redirectTo: '</docs/… page old links should reach>', reason: '<why it goes>'},
  };
  return wrap(operations[op], `${op[0].toUpperCase()}${op.slice(1)} ${target}`);
}

