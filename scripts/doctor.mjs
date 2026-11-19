// npm run doctor — one worklist for the jobs that keep this site true.
//
//   npm run doctor                          everything, grouped by what to do about it
//   npm run doctor -- --quiet               only the sections that have something in them
//   npm run doctor -- --relationships       the full relationship-health lists and the
//                                           coverage matrix (the main run shows counts)
//   npm run doctor -- --relationships --json  the same, as JSON
//
// WHY THIS EXISTS. Measured 2026-09-20: 106 scripts under scripts/, 57 of them
// run inside `npm run check`, which is a GATE: it answers "may this deploy",
// and it is deliberately silent when everything passes. The rest are
// report-only instruments, and 33 of them have no npm script at all — run by
// nothing: not by the gate, not by a workflow, not by a habit. Their findings
// were real; nobody was reading them. `data/mention-index.json` had been stale
// for weeks with a working --check nobody ran.
//
// So this is NOT a new checker, and it must never become one. It calls the
// scripts that already exist, reads what they say, and answers a different
// question from the gate's: "what is worth my time this morning". Everything
// it prints comes with the exact command that fixes it.
//
// Three rules, so it stays worth running:
//
//   1. NEVER duplicate a check. If `npm run check` already fails on something,
//      it does not belong here — the gate has it. This reports the things that
//      are true, unblocking, and rotting.
//   2. NEVER go to the network. A worklist you cannot run on a plane, or that
//      turns red because a vendor is down, is one you stop running. Link rot
//      is checked by `npm run links:check` on its own schedule; doctor only
//      says how old that report is.
//   3. ALWAYS print the fix. A finding without a command is a chore.
//
// It exits 0 even with findings. It is a worklist, not a gate: the gate is
// `npm run check`, and making this fail a build would give the site two
// answers to the same question.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deadlineFloorIso} from './lib/deadline-clock.mjs';
import {loadLandscapeSource} from './lib/landscape-source.mjs';
import {peopleBalanceWarnings} from './lib/people-balance.mjs';
import {
  buildPages,
  buildRows,
  compareText,
  coverageMatrix,
  deriveEdges,
  deriveMentions,
  docsRowAnchorProblems,
  entityLikeQueryLinks,
  landmarkToolsWithoutLearnPath,
  oneWayLearnToolPairs,
  peopleLinkingRowsWithoutWorks,
  registryMaps,
  renderCoverageMatrix,
  resolveDocLinks,
  zeroInboundEntryPages,
} from './lib/relationship-health.mjs';

const require = createRequire(import.meta.url);
// The identity a URL points at, as a browser resolves it: two links that
// differ only in scheme, `www.` or a trailing slash are the same place, and
// the query string is part of the identity (course platforms route every
// course through one path — ocw.uc3m.es/course/view.php?id=… — so dropping it
// reported five distinct UC3M courses as one entry five times over). This file
// carried its own copy of that rule until 2026-09-18; it now imports the one
// definition every consumer shares.
const {accountIdentity} = require('../plugins/lib/url-identity.js');

const root = process.cwd();
const scriptsDirectory = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const quiet = argv.includes('--quiet');

const sections = [];

/**
 * One heading, its findings, and the command that clears them.
 *
 * A finding is a string (one item) or {text, count, details}. The section's
 * number is the sum of `count`, not the number of printed lines: until
 * 2026-09-18 "11 live windows close within seven days" was headed "10",
 * because the header and the "…and 3 more" line were counted and the three
 * hidden windows were not.
 */
function section(title, findings, fix, status = undefined) {
  const normalized = findings
    .filter(Boolean)
    .map((finding) =>
      typeof finding === 'string' ? {text: finding, count: 1, details: []} : {count: 1, details: [], ...finding},
    );
  sections.push({title, findings: normalized, fix, status});
}

/** Run an existing script and hand back what it said. Never throws: a broken
 * instrument is itself a finding, not a crash. `stdout` is kept apart from
 * stderr so a script that prints JSON and then exits 1 (audit:logos does,
 * when it has errors) can still be read — which holds only while that script
 * sets process.exitCode instead of calling process.exit() after the write
 * (see the end of audit-landscape-logos.mjs). The script is resolved from
 * this file's directory; `cwd` is the repository it reads (a test passes a
 * fixture). */
export function run(file, args = [], {cwd = root} = {}) {
  try {
    const stdout = execFileSync(process.execPath, [path.join(scriptsDirectory, file), ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
    return {ok: true, out: stdout, stdout};
  } catch (error) {
    return {
      ok: false,
      out: `${error.stdout ?? ''}${error.stderr ?? ''}`,
      stdout: error.stdout ?? '',
      missing: error.code === 'ENOENT',
    };
  }
}

function readJson(relative) {
  const file = path.join(root, relative);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/**
 * Retired PEOPLE whose bookmark forwards nowhere although the catalogue does
 * hold what replaced them: `replacedBy` is absent, and the entry's own reason
 * names a live ROW id in parentheses ("…now catalogued as its own entry
 * (last-week-in-ai)").
 *
 * The registry can forward a person only to another PERSON — validate-people
 * rejects anything else — so "person out, resource in" leaves `#person-<id>`
 * opening the directory with nothing highlighted. Adding a `replacedByRow`
 * key was proposed and refused: two entries is not the "several demonstrated
 * use cases" the repo asks of a new schema field. This lists the dead
 * bookmarks until there are enough to revisit that.
 *
 * An entry with no row named in its reason (dani-sandoval: nothing replaced
 * her, and the resource was read and judged off-subject) is correctly
 * forwarding nowhere and is not listed.
 *
 * @returns [{id, rowId, text}]
 */
export function retiredPeopleForwardingNowhere({registry, rows}) {
  const live = new Set(rows.filter((row) => row.state !== 'tombstone').map((row) => row.id));
  const entries = registry?.people instanceof Map ? [...registry.people] : Object.entries(registry?.people ?? {});
  const out = [];
  for (const [id, entry] of entries) {
    if (!entry || entry.replacedBy) continue;
    const named = [...String(entry.reason ?? '').matchAll(/\(([a-z0-9][a-z0-9-]*)\)/g)]
      .map((match) => match[1])
      .filter((candidate) => live.has(candidate));
    if (named.length !== 1) continue;
    out.push({
      id,
      rowId: named[0],
      text: `person:${id} forwards nowhere — its own reason names the live row ${named[0]}, but a #person-${id} bookmark opens /people with nothing highlighted`,
    });
  }
  return out.sort((a, b) => compareText(a.id, b.id));
}

/** People who appear to own the same account. */
export function findSharedAccounts(people) {
  const byUrl = new Map();
  for (const person of people) {
    for (const url of Object.values(person.links ?? {})) {
      const key = accountIdentity(url);
      const owners = byUrl.get(key) ?? new Set();
      owners.add(person.id);
      byUrl.set(key, owners);
    }
  }
  const out = [];
  for (const [key, owners] of byUrl) {
    if (owners.size > 1) out.push(`people share ${key}: ${[...owners].join(', ')}`);
  }
  return out;
}

/** Landscape entries on one URL that have not declared each other. */
export function findUndeclaredSharedHomepages(landscape) {
  const byHome = new Map();
  const declares = new Map();
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        const raw = item.sharesDomainWith;
        const named = (Array.isArray(raw) ? raw : raw ? [raw] : []).map((value) =>
          String(value).replace(/^map-only:/, ''),
        );
        declares.set(item.id, new Set(named));
        if (!item.homepage) continue;
        const key = accountIdentity(item.homepage);
        const owners = byHome.get(key) ?? new Set();
        owners.add(item.id);
        byHome.set(key, owners);
      }
    }
  }
  const out = [];
  for (const [key, owners] of byHome) {
    if (owners.size < 2) continue;
    const ids = [...owners];
    const undeclared = ids.filter(
      (id) =>
        !ids.some(
          (other) => other !== id && (declares.get(id)?.has(other) || declares.get(other)?.has(id)),
        ),
    );
    if (undeclared.length > 1) {
      out.push(`landscape entries share the homepage ${key}: ${undeclared.join(', ')}`);
    }
  }
  return out;
}

/** A label with nothing behind it, or a value on entries with no label. */
export function findVocabularyDrift(landscape, declaredTopics) {
  const counts = new Map();
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        for (const topic of item.topics ?? []) counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
  }
  const out = [];
  for (const topic of declaredTopics) {
    if (!counts.has(topic)) out.push(`topic '${topic}' is offered as a filter and matches nothing`);
  }
  for (const topic of counts.keys()) {
    if (!declaredTopics.includes(topic)) {
      out.push(`topic '${topic}' is on ${counts.get(topic)} entries but has no label — it renders as a slug`);
    }
  }
  for (const [topic, count] of counts) {
    if (declaredTopics.includes(topic) && count < 5) {
      out.push(`topic '${topic}' has only ${count} entries — thin enough that the filter reads as broken`);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Opportunity windows. Pure, so scripts/test-doctor.mjs can plant a window and
// move the clock instead of waiting for the calendar to produce a case.
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

function addDays(iso, days) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

// The zones this catalogue's windows are actually written in. A date without
// its zone is a day wide: "23:59 AoE" closes twelve hours after "23:59 UTC",
// which for a reader on the other side of the world is the difference between
// tonight and tomorrow.
const ZONE_TOKEN =
  /\b(Anywhere on Earth|AoE|UTC\s?[+±−-]\s?\d{1,2}(?::?\d{2})?|GMT\s?[+−-]\s?\d{1,2}(?::?\d{2})?|UTC|GMT|PST|PDT|PT|EST|EDT|ET|CEST|CET|JST|KST|AEST|AEDT|BST|SGT|HKT|(?:[A-Z][a-z]+ ){1,3}[Tt]ime)\b/g;

/**
 * The time zone a deadline sentence names, or null. Only a token that follows
 * a number within a short distance counts — "23:59 PT", "12:00 CEST", "14:00
 * Panama time" — so a language code (PT-BR) or an acronym in passing is not
 * read as a zone.
 */
export function zoneToken(text) {
  const value = String(text ?? '');
  for (const match of value.matchAll(ZONE_TOKEN)) {
    const before = value.slice(Math.max(0, match.index - 24), match.index);
    if (!/\d/.test(before)) continue;
    const token = match[1];
    if (/^anywhere on earth$/i.test(token)) return 'AoE';
    // "Real time", "Full time" and friends are not zones; a place name is.
    if (/ [Tt]ime$/.test(token) && /^(Real|Full|Part|Any|Some|First|Next|Last|Same|Each|Every|One|Local) /.test(token)) continue;
    return token.replace(/\s+(?=[+±−-])|(?<=[+±−-])\s+/g, '').replace('−', '-');
  }
  return null;
}

const MONTH_NUMBER = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8,
  september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function isoFromParts(year, month, day) {
  const m = MONTH_NUMBER[String(month).toLowerCase()] ?? Number(month);
  const d = Number(day);
  if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(d) || d < 1 || d > 31) return null;
  const iso = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
}

/** Every calendar date a sentence names: ISO, "20 September 2026", "Sept 20, 2026". */
export function datesIn(text) {
  const value = String(text ?? '');
  const out = new Set();
  for (const m of value.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const iso = isoFromParts(m[1], m[2], m[3]);
    if (iso) out.add(iso);
  }
  for (const m of value.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/g)) {
    if (!(m[2].toLowerCase() in MONTH_NUMBER)) continue;
    const iso = isoFromParts(m[3], m[2], m[1]);
    if (iso) out.add(iso);
  }
  for (const m of value.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    if (!(m[1].toLowerCase() in MONTH_NUMBER)) continue;
    const iso = isoFromParts(m[3], m[1], m[2]);
    if (iso) out.add(iso);
  }
  return [...out].sort(compareText);
}

const WINDOW_LIFECYCLES = new Set(['deadline', 'cohort', 'closing']);

/**
 * Windows that close inside the horizon, from both places a window is
 * written: a map-only row's lifecycleDate, and a hub page's access_deadline /
 * access_deadline_utc. `rows` come from buildRows (hub rows carry their page);
 * `pages` catches docs pages with a deadline that are not on the map. Only
 * LIVE rows: a retired window is history, not a worklist item.
 */
export function findOpportunityWindows({rows, pages = [], today, horizonDays = 14}) {
  const horizon = addDays(today, horizonDays);
  const inWindow = (date) => date >= today && date <= horizon;
  const out = [];
  for (const row of rows) {
    if (row.state !== 'live' || row.kind !== 'map-only') continue;
    const date = row.item.lifecycleDate;
    if (!WINDOW_LIFECYCLES.has(row.item.lifecycle) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) continue;
    if (!inWindow(date)) continue;
    const said = [
      row.item.lifecycleNote,
      ...(row.item.facts ?? []).filter((fact) => fact.kind === 'deadline').map((fact) => fact.value),
      ...(row.item.facts ?? []).filter((fact) => fact.kind !== 'deadline').map((fact) => fact.value),
    ].join(' \n ');
    out.push({date, days: daysBetween(today, date), id: row.id, zone: zoneToken(said), file: row.shelfFile, field: 'lifecycleDate'});
  }
  const hubRowByPermalink = new Map(
    rows.filter((row) => row.kind === 'hub').map((row) => [row.permalink, row]),
  );
  for (const page of pages) {
    const fm = page.fm ?? {};
    if (!fm.access_deadline && !fm.access_deadline_utc) continue;
    if (fm.access_status === 'retired') continue;
    const row = hubRowByPermalink.get(page.permalink);
    if (row && row.state === 'tombstone') continue;
    const id = row?.id ?? page.permalink;
    if (fm.access_deadline_utc) {
      const instant = new Date(fm.access_deadline_utc);
      if (Number.isNaN(instant.valueOf())) continue;
      const date = instant.toISOString().slice(0, 10);
      if (inWindow(date)) {
        out.push({date, days: daysBetween(today, date), id, zone: `UTC ${instant.toISOString().slice(11, 16)}`, file: page.rel, field: 'access_deadline_utc'});
      }
      continue;
    }
    // Every ISO date the field names, not only the last: "Part 1 closed
    // 2026-08-14; Part 2 due 2026-10-16" has one window still to come.
    for (const date of String(fm.access_deadline).match(/\d{4}-\d{2}-\d{2}/g) ?? []) {
      if (!inWindow(date)) continue;
      out.push({date, days: daysBetween(today, date), id, zone: zoneToken(fm.access_deadline), file: page.rel, field: 'access_deadline'});
    }
  }
  return out.sort((a, b) => compareText(a.date, b.date) || compareText(a.id, b.id));
}

/**
 * Prerequisites that have a date of their own inside the horizon — "register
 * by 20 September", "the qualifying round closes 2026-09-25". They are not the
 * window, so nothing else watches them, and missing one closes the window
 * just as surely.
 */
export function findDatedPrerequisites({rows, today, horizonDays = 14}) {
  const horizon = addDays(today, horizonDays);
  const out = [];
  for (const row of rows) {
    if (row.state !== 'live' || row.kind !== 'map-only') continue;
    for (const fact of row.item.facts ?? []) {
      if (fact.kind !== 'prerequisite') continue;
      for (const date of datesIn(fact.value)) {
        if (date < today || date > horizon) continue;
        out.push({date, days: daysBetween(today, date), id: row.id, zone: zoneToken(fact.value), file: row.shelfFile, url: fact.url});
      }
    }
  }
  return out.sort((a, b) => compareText(a.date, b.date) || compareText(a.id, b.id));
}

/**
 * Watchlist and verification-queue items whose month has not arrived but
 * begins inside the horizon, grouped by the first of that month. These files
 * schedule by MONTH, so a batch of them appears out of `none` on a morning
 * nobody chose — the same cliff the 90-day wall looks six weeks ahead to
 * avoid. `next_check` is "YYYY-MM", so this is a string compare and needs no
 * new field.
 */
export function upcomingScheduledChecks({items, today, horizonDays = 42}) {
  const horizon = addDays(today, horizonDays);
  const byDate = new Map();
  for (const item of items) {
    if (typeof item?.next_check !== 'string') continue;
    const starts = `${item.next_check}-01`;
    if (starts <= today || starts > horizon) continue;
    byDate.set(starts, (byDate.get(starts) ?? 0) + 1);
  }
  return [...byDate]
    .map(([date, count]) => ({date, count}))
    .sort((a, b) => compareText(a.date, b.date));
}


/** A `## <heading>: <n>` block of freshness-report output, or null. */
export function parseFreshnessSection(text, heading) {
  const match = String(text).match(
    new RegExp(`## ${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: (\\d+|none)([\\s\\S]*?)(?=\\n## |$)`),
  );
  if (!match) return null;
  const lines = match[2]
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));
  return {count: match[1] === 'none' ? 0 : Number(match[1]), lines};
}

/**
 * Pages about to cross the 90-day re-verification wall: listed at a shorter
 * threshold (`early`, e.g. freshness --days 76) and not yet at 90 (`stale`).
 * Lines are freshness's own "YYYY-MM-DD  docs/…" shape.
 */
export function reverificationWall({early, stale, wallDays = 90}) {
  const already = new Set(stale);
  return early
    .filter((line) => !already.has(line))
    .map((line) => {
      const [lastChecked, ...rest] = line.split(/\s+/);
      return {lastChecked, file: rest.join(' '), crosses: /^\d{4}-\d{2}-\d{2}$/.test(lastChecked) ? addDays(lastChecked, wallDays + 1) : null};
    })
    .sort((a, b) => compareText(a.lastChecked, b.lastChecked) || compareText(a.file, b.file));
}

// The pace CONTRIBUTING.md's "The re-verification rota" asks for. A warning
// that counts pages but not the weeks it takes to re-read them arrives too
// late: on 2026-09-19, 65 pages crossed the wall on the same two days in
// October and the two-week warning above would first have fired on 9 October,
// leaving two weeks for three and a half weeks of reading.
export const ROTA_PAGES_PER_WEEK = 20;

/**
 * The wall as re-reading work: pages crossing in each week from `today`, the
 * weeks the rota pace needs for all of them, and the last day to start so the
 * first crossing is not missed. `wall` is reverificationWall()'s output.
 */
export function reverificationSchedule({wall, today, perWeek = ROTA_PAGES_PER_WEEK}) {
  const crossings = wall.map((entry) => entry.crosses).filter(Boolean).sort(compareText);
  const weeks = new Map();
  for (const crosses of crossings) {
    const start = addDays(today, Math.floor(Math.max(0, daysBetween(today, crosses)) / 7) * 7);
    weeks.set(start, (weeks.get(start) ?? 0) + 1);
  }
  const weeksOfWork = Math.ceil(crossings.length / perWeek);
  const first = crossings[0] ?? null;
  const startBy = first ? addDays(first, -weeksOfWork * 7) : null;
  return {
    pages: crossings.length,
    weeks: [...weeks].sort(([a], [b]) => compareText(a, b)).map(([start, count]) => ({start, count})),
    weeksOfWork,
    first,
    startBy,
    startNow: startBy !== null && startBy <= today,
  };
}

/**
 * What the logo audit's --json report says, as findings. Read the JSON, not
 * the prose: the regex this replaced matched "Advisory: N stale Simple Icons
 * alias" — a sentence the audit stopped printing on 2026-09-18, when stale
 * aliases became errors — and would have gone silent without a word.
 * `result` is what run() returns.
 */
export function logoAuditFindings(result) {
  let report = null;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    report = null;
  }
  if (!report) return ['the logo audit printed no report — `npm run audit:logos` and read its error'];
  const findings = [];
  if (report.unreviewedMonograms > 0) {
    findings.push(
      `${report.unreviewedMonograms} landscape entries have no own-brand logo (${report.imageCoveragePercent}% coverage) — \`npm run audit:logos -- --details\` for the list`,
    );
  }
  if ((report.errors ?? []).length > 0) {
    findings.push(
      `the logo audit fails with ${report.errors.length} error(s) (stale keys included) — \`npm run audit:logos\`; the gate will stop on this too`,
    );
  }
  return findings;
}

// ---------------------------------------------------------------------------
// People balance. The share ceilings (educator share, research share, the
// non-English and region floors, every purpose and type in use) were hard
// errors in validate-people.mjs until 2026-09-18. Category balance is an
// editorial judgement, not an invariant, so they moved to
// scripts/lib/people-balance.mjs and are reported here. The lane floors stay
// in the validator: those are a UI contract.
// ---------------------------------------------------------------------------

/**
 * The People balance lines doctor prints: peopleBalanceWarnings, the module's
 * one warning export, which returns string[] — the same function
 * test-people-schema.mjs pins. This used to be a guarded dynamic import that
 * tried six export names and three return shapes, written before the module
 * existed; with the module in the tree that guessing could only hide a
 * renamed export behind an "unavailable" line, so doctor now imports the one
 * name, and a rename fails loudly at load.
 */
export function peopleBalanceFindings(people) {
  return peopleBalanceWarnings(people ?? []);
}

// ---------------------------------------------------------------------------
// The model the relationship sections reason about. The only I/O in the
// relationship path; everything it feeds is in scripts/lib/relationship-health.mjs.
// ---------------------------------------------------------------------------

function walkDocs(directory) {
  const out = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...walkDocs(full));
    else if (/\.mdx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

export function loadHubModel(projectRoot = root) {
  const docsRoot = path.join(projectRoot, 'docs');
  const files = fs.existsSync(docsRoot)
    ? walkDocs(docsRoot).map((file) => ({
        rel: path.relative(projectRoot, file).split(path.sep).join('/'),
        source: fs.readFileSync(file, 'utf8'),
      }))
    : [];
  const pages = buildPages(files);
  const landscape = loadLandscapeSource(path.join(projectRoot, 'data', 'landscape-source'));
  const rows = buildRows(landscape, {pagesByPermalink: new Map(pages.map((page) => [page.permalink, page]))});
  const peopleFile = path.join(projectRoot, 'data', 'people.json');
  const people = fs.existsSync(peopleFile) ? JSON.parse(fs.readFileSync(peopleFile, 'utf8')).people ?? [] : [];
  const registryFile = path.join(projectRoot, 'data', 'retired-ids.json');
  const registry = registryMaps(
    fs.existsSync(registryFile) ? JSON.parse(fs.readFileSync(registryFile, 'utf8')) : null,
  );
  const mentionFile = path.join(projectRoot, 'data', 'mention-index.json');
  const mentionIndex = fs.existsSync(mentionFile) ? JSON.parse(fs.readFileSync(mentionFile, 'utf8')) : null;
  // Person -> row pairs somebody has already read and refused. Data, not code:
  // its `checked` dates are the days a source was read, and
  // scripts/test-date-literals.mjs rightly refuses a date typed into a script.
  const refusedFile = path.join(projectRoot, 'data', 'refused-works.json');
  const refusedWorks = fs.existsSync(refusedFile)
    ? JSON.parse(fs.readFileSync(refusedFile, 'utf8')).refused ?? []
    : [];
  const links = resolveDocLinks({rows, pages});
  const mentions = deriveMentions({rows, pages, links});
  const edges = deriveEdges({rows, people, registry});
  return {rows, pages, people, registry, mentionIndex, refusedWorks, links, mentions, edges};
}

/** TOPIC_LABELS from src/lib/landscapeFilter.ts, as [{key, label}]. */
function declaredTopics(projectRoot = root) {
  const file = path.join(projectRoot, 'src', 'lib', 'landscapeFilter.ts');
  if (!fs.existsSync(file)) return [];
  const block = fs.readFileSync(file, 'utf8').match(/export const TOPIC_LABELS[\s\S]*?\{([\s\S]*?)\n\};/);
  if (!block) return [];
  return [...block[1].matchAll(/^\s*'?([a-z0-9-]+)'?\s*:\s*'([^']*)'/gm)].map((m) => ({key: m[1], label: m[2]}));
}

/** The full relationship-health report: every list, uncapped, plus the matrix. */
export function relationshipReport(model, topics) {
  return {
    peopleLinkingRowsWithoutWorks: peopleLinkingRowsWithoutWorks(model),
    landmarkToolsWithoutLearnPath: landmarkToolsWithoutLearnPath(model),
    oneWayLearnToolPairs: oneWayLearnToolPairs(model),
    zeroInboundEntryPages: zeroInboundEntryPages(model.mentionIndex),
    entityLikeQueryLinks: entityLikeQueryLinks(model),
    coverage: coverageMatrix({...model, topics}),
  };
}

const RELATIONSHIP_FIX = {
  people:
    'Add `works` only where the row\'s own source names the person as what made it — its author, creator, host or lead maintainer, alone or with the few co-creators it credits the same way; one name on an organisation\'s roster, or heading the organisation that runs it, is not. Employer and team products belong on /made-by.',
  landmark:
    'Give the landmark a way in: a documentation link on the row, a resource that declares `about` for it, or a guide page of our own.',
  oneWay:
    'If the resource is specifically about the tool, declare `about` on the resource (the reverse is derived at build); a passing mention stays one-way.',
  zeroInbound:
    'Link the page from the page whose question it answers; do not add a link just to move this number.',
  entityQuery:
    'Open the row the sentence names: keep the query, append #landscape-entry-<id>, and write ( ) inside the query as %28 %29 (the link reader stops at the first \')\'). A link that names a retired entry is prose that outlived a merge: rewrite the sentence, then link. A link meant to show several rows is fine as it is; say so in its text ("search the map for …") and this stays quiet.',
};

/** One line per link, for both reports. */
/** What to do about one finding: rewrite the sentence, write this href, or choose. */
function entityQueryFix(row) {
  if (row.retired) {
    return [
      `this name was folded into ${row.candidates[0].id}: rewrite the sentence for the row that is left, then link it`,
    ];
  }
  if (row.fix) return [`write: ${row.fix}`];
  return ['the text and the query name different rows; decide which the sentence means'];
}

function entityQueryLine(row) {
  const names = row.candidates.map((candidate) => `${candidate.id} (${candidate.reasons.join('; ')})`).join(' | ');
  return `${row.rel}:${row.line ?? '?'}  [${row.text}](${row.target}) names ${names}`;
}

// A test importing this module for its detectors must not also run the report.
const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

const DOCTOR_USAGE = [
  'usage: npm run doctor [-- --quiet] [-- --relationships [--json]]',
  '  The worklist: what is worth your time this morning. It never touches the',
  '  network, it writes nothing, and it always exits 0 — the gate is',
  '  `npm run check`, and a worklist that can fail a build would give the site',
  '  two answers to one question.',
  '',
  '  --quiet           only the sections that have something in them',
  '  --relationships   the full relationship-health lists and the coverage',
  '                    matrix, instead of the morning report',
  '  --json            with --relationships, the same report as JSON',
  '',
  '  Every line it prints comes with the command that clears it.',
].join('\n');

if (!invokedDirectly) {
  // Imported. The exports above are the whole point; nothing below should run.
} else if (argv.includes('--help') || argv.includes('-h')) {
  // Asked, not run: --help used to be ignored and the full ~4s report printed.
  console.log(DOCTOR_USAGE);
} else if (argv.includes('--relationships')) {

// ---------------------------------------------------------------------------
// --relationships: the full lists behind the "Relationships" counts, and the
// coverage matrix. Separate from the morning run because it is a research
// view — hundreds of lines nobody should have to scroll past to reach today's
// deadlines.
//
// It ends by falling off the end of this branch, never with process.exit():
// when stdout is a pipe (`doctor -- --relationships --json | jq`), macOS
// writes it asynchronously, and exit() drops whatever is still queued past
// 64 KiB. The JSON was 46 KB on 2026-09-18 and grows with the catalogue.
// ---------------------------------------------------------------------------

{
  const model = loadHubModel();
  const report = relationshipReport(model, declaredTopics());
  if (argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const block = (title, rows, fix, format) => {
      console.log(`\n${title}: ${rows.length === 0 ? 'none' : rows.length}`);
      for (const row of rows) console.log(`  - ${format(row)}`);
      console.log(`  → ${fix}`);
    };
    console.log('Relationship health — every list in full. None of these reaches zero, and none should:');
    console.log('each is a place an edge COULD be authored, and most candidates are rightly left alone.');
    block(
      'People who link a catalogue row\'s own homepage but list no works',
      report.peopleLinkingRowsWithoutWorks,
      RELATIONSHIP_FIX.people,
      (row) =>
        `person:${row.person} → ${row.row}  (${row.url})` +
        (row.refused ? `  [refused on review ${row.refused.checked}: ${row.refused.reason}]` : ''),
    );
    block(
      'Landmark tools with no learning path (no guide page, no `about` inbound, no documentation link)',
      report.landmarkToolsWithoutLearnPath,
      RELATIONSHIP_FIX.landmark,
      (row) => `${row.id} — ${row.name}  ${row.shelfFile}`,
    );
    block(
      'One-way learn → tools pairs (a Resources guide links a tool without `about`, and the tool\'s page does not link it back)',
      report.oneWayLearnToolPairs,
      RELATIONSHIP_FIX.oneWay,
      (row) =>
        `${row.resource} → ${row.tool}  (${row.resourcePage})` +
        (row.shownOnCard ? '  [the tool\'s card already lists it under "Mentioned in"]' : ''),
    );
    block(
      'Map links that name one row and open none (a bare /landscape?q= the build credits to no row)',
      report.entityLikeQueryLinks,
      RELATIONSHIP_FIX.entityQuery,
      (row) => `${entityQueryLine(row)}\n      ${entityQueryFix(row)[0]}`,
    );
    block(
      'Docs entry pages no other docs page links to (data/mention-index.json)',
      report.zeroInboundEntryPages,
      RELATIONSHIP_FIX.zeroInbound,
      (row) => `${row.permalink} — ${row.title}`,
    );
    console.log('\nCoverage matrix (live rows only)');
    console.log(
      '  columns: tools · rec = tools with a recommendation · learn = Resources rows (not benchmarks) ·\n' +
        '  tut = hub tutorials · hb/sk = handbook and skills pages · people · sec = rows that are also AI-security\n' +
        '  material · evid = research-benchmarks rows · opps = Opportunities rows · connected tools = tools with a\n' +
        '  guide page, a learn/evidence resource, a `works` byline or a docs mention.',
    );
    console.log(
      '  The tut and hb/sk columns use an APPROXIMATE crosswalk (a page counts when it links a row in the set,\n' +
        '  carries a mapped docs tag, is the mapped skills page, or names the subject in its title) — see\n' +
        '  TAG_CROSSWALK and SKILL_PAGE_CROSSWALK in scripts/lib/relationship-health.mjs. Read an empty cell,\n' +
        '  not the difference between 7 and 8.',
    );
    for (const line of renderCoverageMatrix(report.coverage)) console.log(`  ${line}`);
  }
  process.exitCode = 0;
}

} else {

// ---------------------------------------------------------------------------
// 1. Generated files that have drifted from their source.
// ---------------------------------------------------------------------------

{
  const drifted = [];

  const landscape = run('generate-landscape.mjs', ['--check']);
  if (!landscape.ok) {
    drifted.push('data/landscape.json no longer matches data/landscape-source/ — `npm run landscape:generate`');
  }

  const mentions = run('generate-mention-index.mjs', ['--check']);
  if (!mentions.ok && !mentions.missing) {
    drifted.push(
      'data/mention-index.json is stale — `npm run mention-index` (the gate fails on this too; regenerate before you commit)',
    );
  }

  section(
    'Generated data that has drifted from its source',
    drifted,
    'Regenerate and commit. A generated file edited by hand, or left behind, is the failure this repo has hit most often.',
  );
}

// ---------------------------------------------------------------------------
// 2. Dates that have gone by. The gate covers deadlines on entries it calls
//    live; this adds the ones it deliberately does not fail on.
// ---------------------------------------------------------------------------

const freshness = run('freshness-report.mjs');

{
  const findings = [];

  // freshness prints "## <heading>: <n>" and then indented lines. Pull the
  // sections that name work rather than the ones that are inventory. The
  // watchlist items that are due moved to "Opportunity windows" below: they
  // are windows to re-read, not dates that have gone by.
  for (const heading of [
    'External entries not re-verified in 90 days',
    'access_deadline dates in the past',
    'deadline facts whose date has passed (re-verify or mark for checking)',
    'watchlist page/data out of sync',
    "'open now' metadata conflicting with prose (review each)",
  ]) {
    const parsed = parseFreshnessSection(freshness.out, heading);
    if (!parsed || parsed.count === 0) continue;
    const shown = parsed.lines.slice(0, 6);
    findings.push({
      text: `${heading} (${parsed.count}):`,
      count: parsed.count,
      details: [...shown, ...(parsed.count > shown.length ? [`…and ${parsed.count - shown.length} more`] : [])],
    });
  }

  const deadlines = run('audit-stale-deadlines.mjs');
  if (!deadlines.ok) {
    findings.push('Live entries point at a date already gone — `npm run audit:stale-deadlines` for the list');
  }

  section(
    'Dates that have gone by',
    findings,
    'Re-read the source page, then either update the date or re-tense the entry to `check`. Never just bump last_checked.',
  );
}

// The model the window and relationship sections read. Built once.
const model = loadHubModel();

// ---------------------------------------------------------------------------
// 2a. Opportunity windows: what closes in the next fortnight.
//
// The daily Deadlines workflow fails the morning AFTER a date passes, so the
// news arrives by email rather than here. (Until 2026-09-23 it failed the
// deploy gate instead.) That happened on 2026-09-15 with three entries. This
// is the same information one and two weeks early, from BOTH places a window
// is written — a map-only row's lifecycleDate and a hub page's
// access_deadline(_utc); the version before 2026-09-18 read only the first,
// and only seven days out, inside "Dates that have gone by".
//
// "Today" is the UTC floor the gates use (scripts/lib/deadline-clock.mjs), so
// this list and the gate cannot disagree about which day it is.
// ---------------------------------------------------------------------------

{
  const today = deadlineFloorIso();
  const findings = [];
  const format = (window) =>
    `${window.date}  ${window.id}${window.zone ? `  [${window.zone}]` : ''}  ${window.file}`;
  const cap = (lines, limit) => [
    ...lines.slice(0, limit),
    ...(lines.length > limit ? [`…and ${lines.length - limit} more`] : []),
  ];

  const windows = findOpportunityWindows({rows: model.rows, pages: model.pages, today, horizonDays: 14});
  const week = windows.filter((window) => window.days <= 7);
  const fortnight = windows.filter((window) => window.days > 7);
  if (week.length > 0) {
    findings.push({
      text: `${week.length} window(s) close within 7 days — re-read the source BEFORE the date; the daily Freshness job reports it the morning after:`,
      count: week.length,
      details: cap(week.map(format), 20),
    });
  }
  if (fortnight.length > 0) {
    findings.push({
      text: `${fortnight.length} more close in 8–14 days:`,
      count: fortnight.length,
      details: cap(fortnight.map(format), 12),
    });
  }

  const prerequisites = findDatedPrerequisites({rows: model.rows, today, horizonDays: 14});
  if (prerequisites.length > 0) {
    findings.push({
      text: `${prerequisites.length} dated prerequisite fact(s) fall inside the next 14 days — a missed registration step closes the window as surely as the deadline:`,
      count: prerequisites.length,
      details: cap(prerequisites.map(format), 10),
    });
  }

  // The forward list `npm run freshness` already prints, minus the rows named
  // above: a window written only as a deadline fact carries no lifecycleDate
  // and no access_deadline, so findOpportunityWindows cannot see it, and the
  // two commands held two halves of one list.
  const arriving = parseFreshnessSection(
    freshness.out,
    'deadlines arriving within 21 days (re-read before the date, not after)',
  );
  if (arriving && arriving.count > 0) {
    // Named over freshness's own 21 days, not the fortnight shown above: a row
    // whose window is 15 days out is already written where this section can
    // see it, and printing it here would call a lifecycleDate a deadline fact.
    const named = new Set(
      findOpportunityWindows({rows: model.rows, pages: model.pages, today, horizonDays: 21}).map(
        (window) => window.id,
      ),
    );
    const extra = arriving.lines.filter((line) => !named.has(line.split(/\s+/)[1]));
    if (extra.length > 0) {
      findings.push({
        text: `${extra.length} more row(s) whose only date is in a deadline fact:`,
        count: extra.length,
        details: cap(extra, 10),
      });
    }
  }

  const due = parseFreshnessSection(freshness.out, 'watchlist items due for re-check');
  if (due && due.count > 0) {
    findings.push({
      text: `${due.count} watchlist / verification-queue item(s) are due for re-check this month:`,
      count: due.count,
      details: cap(due.lines, 10),
    });
  }

  // The same six weeks the wall below looks ahead, for the same reason: a
  // month's worth of items that appears out of `none` on the first is not a
  // worklist.
  const upcoming = upcomingScheduledChecks({
    items: ['data/watchlist.json', 'data/verification-queue.json'].flatMap(
      (file) => readJson(file)?.items ?? [],
    ),
    today,
  });
  if (upcoming.length > 0) {
    findings.push({
      text: `${upcoming[0].count} watchlist / verification-queue item(s) come due on ${upcoming[0].date} — nothing lists them until that morning`,
      count: upcoming[0].count,
      details: upcoming.slice(1).map((entry) => `${entry.count} more come due on ${entry.date}`),
    });
  }

  section(
    'Opportunity windows',
    findings,
    'Re-read each source before its date. Moved: update the date together with its evidence. Closed: re-tense the entry to `check`. A zone in brackets is the one the source names — judge the day in that zone, not your own.',
  );
}

// ---------------------------------------------------------------------------
// 2b. The 90-day re-verification wall, early enough to re-read it.
//
// The weekly Freshness workflow fails on any page whose last_checked is more
// than 90 days old. Like the deadlines above, it goes red on a morning nobody
// chose. Running the same report at 48 days and subtracting what is already
// past 90 lists the pages that cross the wall in the next six weeks. Pages
// crossing within 14 days are listed by name; the whole six weeks is shown as
// weekly load against the rota's pace, because a wave of pages checked on the
// same day needs weeks of reading, not a two-week notice.
// ---------------------------------------------------------------------------

{
  const findings = [];
  const horizonDays = 42;
  const early = parseFreshnessSection(
    run('freshness-report.mjs', ['--days', String(90 - horizonDays)]).out,
    `External entries not re-verified in ${90 - horizonDays} days`,
  );
  const stale = parseFreshnessSection(freshness.out, 'External entries not re-verified in 90 days');
  if (early && stale) {
    const today = deadlineFloorIso();
    const wall = reverificationWall({early: early.lines, stale: stale.lines});
    const soon = wall.filter((entry) => entry.crosses && entry.crosses <= addDays(today, 14));
    if (soon.length > 0) {
      findings.push({
        text: `${soon.length} page(s) cross the 90-day wall within 14 days — the weekly Freshness job fails once they do:`,
        count: soon.length,
        details: soon.slice(0, 12).map((entry) => `${entry.lastChecked}  ${entry.file}  (stale from ${entry.crosses})`),
      });
    }
    const schedule = reverificationSchedule({wall, today});
    if (schedule.pages > 0) {
      findings.push({
        text:
          `${schedule.pages} page(s) cross the wall in the next ${horizonDays / 7} weeks — ` +
          `${schedule.weeksOfWork} week(s) of re-reading at ${ROTA_PAGES_PER_WEEK} a week; ` +
          (schedule.startNow
            ? `start now, the first crosses on ${schedule.first}:`
            : `start by ${schedule.startBy}, the first crosses on ${schedule.first}:`),
        // Every page is work once the rota is late; before that it is one plan.
        count: schedule.startNow ? schedule.pages : 1,
        details: [
          ...schedule.weeks.map((week) => `week of ${week.start}: ${week.count}`),
          '`npm run freshness -- --days N` lists them, oldest first',
        ],
      });
    }
  } else {
    findings.push('freshness-report printed no re-verification section — run `npm run freshness` and read what it says');
  }
  section(
    '90-day re-verification wall',
    findings,
    'Re-read each page\'s source and update last_checked only for what you actually verified. A date moved without the evidence moving is worse than a red gate.',
  );
}

// ---------------------------------------------------------------------------
// 3. Coverage that is measured but bounded by nothing. These numbers appear
//    inside passing runs, where nobody sees them move.
// ---------------------------------------------------------------------------

{
  const findings = [];

  const people = readJson('data/people.json');
  if (people) {
    const missing = people.people.filter((person) => !person.avatar).length;
    if (missing > 0) {
      findings.push(
        `${missing} of ${people.people.length} people have no avatar — \`node scripts/fetch-people-avatars.mjs\`, then \`npm run audit:avatars\``,
      );
    }
  }

  findings.push(...logoAuditFindings(run('audit-landscape-logos.mjs', ['--json'])));

  section(
    'Coverage nothing puts a floor under',
    findings,
    'None of these blocks a deploy, and none of them improves on its own. Pick the smallest one and close it.',
  );
}

// ---------------------------------------------------------------------------
// 3a. Relationships. Bounded counts with a few examples each; the full lists
//     are `npm run doctor -- --relationships`. Each line counts once: these
//     are standing measures, and a worklist whose total is dominated by
//     numbers that never reach zero hides the ones that should.
// ---------------------------------------------------------------------------

{
  const findings = [];
  const report = relationshipReport(model, []);
  const top = (rows, format, limit = 5) => [
    ...rows.slice(0, limit).map(format),
    ...(rows.length > limit ? [`…and ${rows.length - limit} more`] : []),
  ];
  const unreviewedWorksPairs = report.peopleLinkingRowsWithoutWorks.filter((row) => !row.refused);
  if (unreviewedWorksPairs.length > 0) {
    const refused = report.peopleLinkingRowsWithoutWorks.length - unreviewedWorksPairs.length;
    findings.push({
      text:
        `${unreviewedWorksPairs.length} person→row pair(s) nobody has read yet: the person links the row's own homepage, but the row is not in their works` +
        (refused > 0 ? ` (${refused} more were read and refused; \`npm run doctor -- --relationships\` prints the reasons)` : ''),
      details: top(unreviewedWorksPairs, (row) => `person:${row.person} → ${row.row}`),
    });
  }
  if (report.landmarkToolsWithoutLearnPath.length > 0) {
    findings.push({
      text: `${report.landmarkToolsWithoutLearnPath.length} landmark tool(s) with no learning path (no guide page, no \`about\` inbound, no documentation link)`,
      details: top(report.landmarkToolsWithoutLearnPath, (row) => `${row.id}  ${row.shelfFile}`),
    });
  }
  if (report.oneWayLearnToolPairs.length > 0) {
    const unanswered = report.oneWayLearnToolPairs.filter((row) => !row.shownOnCard).length;
    findings.push({
      text: `${report.oneWayLearnToolPairs.length} one-way learn → tools pair(s): a Resources guide links a tool without \`about\`; for ${unanswered} of them nothing on the tool's side points back`,
      details: top(report.oneWayLearnToolPairs, (row) => `${row.resource} → ${row.tool}`),
    });
  }
  const stats = model.mentionIndex?.stats ?? {};
  if (report.zeroInboundEntryPages.length > 0) {
    // The stats keys are flat (inboundDocLinksZero, …OutsideIndexes). The
    // version before 2026-09-18 read stats.inboundDocLinks.zero, a key that
    // never existed, and so never printed this line at all.
    const viaIndexOnly =
      typeof stats.inboundDocLinksZeroOutsideIndexes === 'number'
        ? `; ${stats.inboundDocLinksZeroOutsideIndexes - report.zeroInboundEntryPages.length} more are reached only from a section index`
        : '';
    findings.push({
      text: `${report.zeroInboundEntryPages.length} docs entry page(s) no other page links to${viaIndexOnly}`,
      details: top(report.zeroInboundEntryPages, (row) => row.permalink),
    });
  }
  section(
    'Relationships',
    findings,
    'Standing measures, not a to-do list: none of these reaches zero, and most candidates are rightly left alone. `npm run doctor -- --relationships` prints every list, the fix for each, and the coverage matrix.',
  );
}

// ---------------------------------------------------------------------------
// 3b. People balance — the share ceilings that used to fail validate-people.
// ---------------------------------------------------------------------------

{
  section(
    'People balance',
    peopleBalanceFindings(model.people),
    'Balance is an editorial judgement, not a gate: decide who the directory lists, then re-run. The lane floors stay in validate-people.mjs because the /people page is built on them.',
  );
}

// ---------------------------------------------------------------------------
// 3c. Map links that name one row and open none. A heuristic, never a gate:
//     see entityLikeQueryLinks in scripts/lib/relationship-health.mjs for the
//     signals and for why a search link is left alone. Unlike 3a this SHOULD
//     be empty; every finding comes with the href to write.
// ---------------------------------------------------------------------------

{
  const found = entityLikeQueryLinks(model);
  const LIMIT = 5;
  section(
    'Map links that name one row and open none',
    [
      ...found.slice(0, LIMIT).map((row) => ({
        text: entityQueryLine(row),
        details: entityQueryFix(row),
      })),
      ...(found.length > LIMIT
        ? [
            `…and ${found.length - LIMIT} more — \`npm run doctor -- --relationships\` lists each with the href to write`,
          ]
        : []),
    ],
    RELATIONSHIP_FIX.entityQuery,
  );
}

// ---------------------------------------------------------------------------
// 3d. Docs links that name a row by anchor and would not open it, computed
//     without a build. Rule order is what else sees the form:
//
//     `<page>#shelf-entry-<id>` has NO other owner. test:landscape-deep-links
//     passes such a link to an id that exists nowhere without a word; only a
//     full `npx docusaurus build` fails on it, minutes later, and the anchor
//     dies silently the day the row moves shelf.
//
//     `#landscape-entry-<id>` DOES have one: test:landscape-deep-links checks
//     it after a build. This repeats that check — in that test's own sentence
//     — only so the answer costs seconds instead of a build plus a 40s test.
//     It is the one duplicate in this file, and it is here for the speed.
// ---------------------------------------------------------------------------

{
  const found = docsRowAnchorProblems({rows: model.rows, pages: model.pages, registry: model.registry});
  const LIMIT = 8;
  section(
    'Docs anchors that name no row, or the wrong page',
    [
      ...found.slice(0, LIMIT).map((entry) => entry.message),
      ...(found.length > LIMIT ? [`…and ${found.length - LIMIT} more`] : []),
    ],
    'Each line carries the anchor to write. `npm run landscape:find -- <id>` prints the row\'s current `surfaces` — the two forms it answers to — and `--refs` lists every file that names it.',
  );
}

// ---------------------------------------------------------------------------
// 3e. Retired people whose bookmark forwards nowhere although the thing that
//     replaced them IS catalogued — as a row, which the people registry
//     cannot point at.
// ---------------------------------------------------------------------------

{
  const found = retiredPeopleForwardingNowhere(model);
  section(
    'Retired people whose bookmark forwards nowhere',
    found.map((entry) => entry.text),
    'No schema field forwards a person to a catalogue row, and two cases is not the "several demonstrated use cases" this repo asks of a new field — so this is a standing list, not a chore. Keep the row named in the reason, and link the row from wherever the person used to be named. A retired person nothing replaced is correctly absent from this list.',
  );
}

// ---------------------------------------------------------------------------
// 4. Two records that look like one thing. Ids and exact URLs are already
//    gated; this is the near-miss that gets through.
//
// Both detectors below are exported and covered by negative controls in
// scripts/test-doctor.mjs. That is not ceremony: the first version of this
// section reported nine findings and every one was wrong — five because it
// dropped the query string that distinguishes courses on a shared platform
// URL, four because it did not read the sharesDomainWith declaration that
// says a pair is deliberate. A checker nobody has tried to fool is a rumour.
// ---------------------------------------------------------------------------


{
  const findings = [];

  const peopleDoc = readJson('data/people.json');
  if (peopleDoc) findings.push(...findSharedAccounts(peopleDoc.people));

  const landscape = readJson('data/landscape.json');
  if (landscape) findings.push(...findUndeclaredSharedHomepages(landscape));

  section(
    'Records that may be the same thing twice',
    findings.slice(0, 20),
    'Compared without scheme or `www.`, query string included. Pairs already declared with sharesDomainWith are not listed — declare a deliberate pair rather than living with the noise.',
  );
}

// ---------------------------------------------------------------------------
// 5. A closed vocabulary with a value nothing uses is a filter that can only
//    ever return an empty page.
// ---------------------------------------------------------------------------

{
  const findings = [];
  const landscape = readJson('data/landscape.json');
  const filterSource = fs.readFileSync(path.join(root, 'src', 'lib', 'landscapeFilter.ts'), 'utf8');
  const topicBlock = filterSource.match(/export const TOPIC_LABELS[\s\S]*?\{([\s\S]*?)\n\};/);
  if (landscape && topicBlock) {
    const declared = [...topicBlock[1].matchAll(/^\s*'?([a-z0-9-]+)'?\s*:/gm)].map((m) => m[1]);
    findings.push(...findVocabularyDrift(landscape, declared));
  }

  section(
    'Vocabulary that has drifted from the data',
    findings,
    'A value in the label map with nothing behind it, or on entries with no label, is a control that lies. Fix the data or retire the value.',
  );
}

// ---------------------------------------------------------------------------
// 6. Search reaches everything by SOME spelling. It does not reach everything
//    by the spelling a reader is most likely to use.
// ---------------------------------------------------------------------------

{
  const findings = [];
  const indexFile = path.join(root, 'build', 'search-index.json');
  if (fs.existsSync(indexFile)) {
    // Can a reader find a row by typing its name the way it is written?
    //
    // This used to be a standing number rather than a check. lunr's shipped
    // trimmer is ASCII-only (`\W` means "not [A-Za-z0-9_]"), so it treated
    // every letter outside ASCII as punctuation and shaved it off a token's
    // ends: Ángel indexed as "ngel", and a name written wholly in Han,
    // Hangul, Kana, Arabic, Thai or Hebrew collapsed to the empty string.
    // plugins/scalable-search.js now installs a Unicode-aware trimmer, so
    // those names survive indexing and this section became a live check
    // instead: if the number climbs off zero, something about tokenising
    // regressed and readers lost their own spelling again.
    //
    // A run counts as reachable if it is an index term or appears inside one.
    // Both are matchable: the worker sends terms with leading and trailing
    // wildcards when it cannot segment a query, so a substring resolves.
    //
    // What this does NOT claim to cover is word segmentation — and the shape
    // of that gap is narrower than it looks. Measured on the built site after
    // the trimmer fix: a Han query is one token, and the worker wraps an
    // unmatched token in leading+trailing wildcards, so ANY CONTIGUOUS
    // SUBSTRING of an indexed term resolves. 时间 finds 极客时间, 愛一郎 finds
    // 大賀愛一郎, 人工智能 finds three university courses.
    //
    // What fails is a query that is not a substring of one term, because
    // nothing splits it into words: 免费课程 ("free" + "course") returns
    // nothing, and so does 编程学习. That — splitting a Han query so its parts
    // can match separately — is what jieba would buy. Not "partial names do
    // not work", which is what this comment used to say.
    const parsed = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    const terms = [];
    for (const partition of parsed) {
      for (const [term] of partition?.index?.invertedIndex ?? []) terms.push(term);
    }
    const termSet = new Set(terms);
    const nonAsciiTerms = terms.filter((term) => /[^\x00-\x7F]/.test(term));
    const scripts =
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}\p{M}]{2,}/gu;
    const unreachable = [];
    let carryNativeScript = 0;
    for (const doc of parsed[0]?.documents ?? []) {
      const runs = String(doc.t ?? '').match(scripts);
      if (!runs?.length) continue;
      carryNativeScript += 1;
      const lost = runs
        .map((run) => run.toLowerCase())
        .filter(
          (run) =>
            !termSet.has(run) &&
            !nonAsciiTerms.some((term) => term.includes(run)),
        );
      if (lost.length > 0) unreachable.push(`${doc.t} (${lost.join(', ')})`);
    }
    if (unreachable.length > 0) {
      findings.push(
        `${unreachable.length} of ${carryNativeScript} indexed rows written in a non-Latin script cannot be found by typing their own name: ${unreachable.slice(0, 5).join('; ')}${unreachable.length > 5 ? ' …' : ''}`,
      );
    }
  }
  // The other half of the same question, and the bigger half.
  //
  // A row can only be found by a spelling it actually carries. Catalogue
  // entries are indexed by their NAME alone — summaries are deliberately not
  // in the index, for transfer weight — so an entry recorded as teaching in
  // Chinese, but named only in English, cannot be found by a reader searching
  // in Chinese. That is not a tokenizer problem and no amount of segmentation
  // fixes it.
  //
  // Measured 2026-09-07 against the LIVE search page, which is the only oracle
  // that counts. Twenty realistic Chinese queries: fourteen return something,
  // six return nothing (免费课程, 编程学习, 人工智能入门, 深度学习, 数据, 面试).
  //
  // An earlier pass here concluded that bigram indexing would buy nothing.
  // That was measured against substring containment rather than against the
  // search, and substring containment is NOT what the search does: 深度学习 is
  // inside 动手学深度学习 and still returns nothing. Re-measured properly,
  // bigrams would newly reach exactly one of the six (深度学习 — all three of
  // its bigrams are in the corpus); 免费课程 and 编程学习 need a real word
  // segmenter because their middle bigram spans a word boundary, and 数据 and
  // 面试 are not in the corpus in any form. That is the honest trade: +2.9%
  // index terms and a new false-positive mode to fix one query in twenty.
  //
  // Which leaves this section as the bigger lever, and the reason it is here.
  //
  // Advisory, not an error: plenty of entries are English resources that
  // happen to offer a translated interface, and inventing a native title for
  // those would be worse than leaving them. The fix is to carry the title the
  // source itself publishes, in the `Native (Latin)` shape data/people.json
  // already uses.
  {
    const landscapeFile = path.join(root, 'data', 'landscape.json');
    if (fs.existsSync(landscapeFile)) {
      const land = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
      const rows = [];
      for (const category of land.categories ?? []) {
        for (const sub of category.subcategories ?? []) {
          for (const item of sub.items ?? []) rows.push(item);
        }
      }
      const scripts = [
        ['Chinese', 'zh', /[\u3400-\u4dbf\u4e00-\u9fff]/],
        ['Japanese', 'ja', /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/],
        ['Korean', 'ko', /[\uac00-\ud7af]/],
        ['Russian', 'ru', /\p{Script=Cyrillic}/u],
        ['Arabic', 'ar', /\p{Script=Arabic}/u],
        ['Thai', 'th', /\p{Script=Thai}/u],
      ];
      const blind = [];
      for (const [label, code, re] of scripts) {
        const tagged = rows.filter((item) =>
          (item.languageCodes ?? []).some((one) => String(one).startsWith(code)),
        );
        const missing = tagged.filter(
          (item) => !re.test(`${item.name ?? ''} ${item.summary ?? ''}`),
        );
        if (missing.length > 0) {
          blind.push(`${label}: ${missing.length} of ${tagged.length}`);
        }
      }
      if (blind.length > 0) {
        findings.push(
          `entries taught in a non-Latin language but carrying no text in it, so search cannot reach them in that language — ${blind.join(' · ')}`,
        );
      }
    }
  }

  section(
    'Search reach',
    findings,
    'Every row written in a non-Latin script is findable by its own spelling. If this stops being true, look at the Unicode trimmer in plugins/scalable-search.js before anything else. The second finding is a worklist and will never reach zero: working through the Japanese and Korean rows on 2026-09-07, five of ten checked had a native name their own site publishes (JMOOC, KOCW, UTokyo Channel) and the rest were English resources offering a translated interface — Refactoring.Guru, Kubernetes docs, Conventional Commits. Add the title the source publishes; invent nothing for the others.',
  );
}

// ---------------------------------------------------------------------------
// 7. Link rot has its own schedule and its own report. Say how old it is.
// ---------------------------------------------------------------------------

{
  const findings = [];
  const reportDir = path.join(root, 'research', 'overnight');
  let newest = null;
  if (fs.existsSync(reportDir)) {
    for (const name of fs.readdirSync(reportDir)) {
      if (!/link/i.test(name)) continue;
      const stat = fs.statSync(path.join(reportDir, name));
      if (!newest || stat.mtimeMs > newest.mtimeMs) newest = {name, mtimeMs: stat.mtimeMs};
    }
  }
  if (!newest) {
    findings.push('no external-link report on this machine — `npm run links:check` (makes hundreds of requests; run it when you can leave it)');
  } else {
    const days = Math.floor((Date.now() - newest.mtimeMs) / 86_400_000);
    if (days > 30) {
      findings.push(`the newest link report is ${days} days old (${newest.name}) — \`npm run links:check\``);
    }
  }
  section(
    'Link rot',
    findings,
    'Deliberately not in the gate and deliberately not in this run: it is the one job that needs the network, and a vendor outage must never redden a deploy.',
  );
}

// ---------------------------------------------------------------------------

const width = 78;
const rule = (char = '─') => char.repeat(width);
let total = 0;

console.log(`\n${rule('═')}`);
console.log('  npm run doctor — what is worth your time, not what blocks a deploy');
console.log(`  The gate is \`npm run check\`. This is the other half.`);
console.log(rule('═'));

for (const {title, findings, fix, status} of sections) {
  const count = findings.reduce((sum, finding) => sum + finding.count, 0);
  total += count;
  if (quiet && findings.length === 0) continue;
  console.log(`\n${title}: ${status ?? (findings.length === 0 ? 'nothing' : count)}`);
  if (findings.length === 0) continue;
  for (const finding of findings) {
    console.log(`  - ${finding.text}`);
    for (const detail of finding.details) console.log(`      ${detail}`);
  }
  console.log(`  → ${fix}`);
}

console.log(`\n${rule()}`);
if (total === 0) {
  console.log('Nothing to do. Everything measurable here is current.');
} else {
  console.log(`${total} thing(s) to look at. None of them blocks a deploy.`);
}
console.log(`${rule()}\n`);

// Always zero. See the header: the gate answers "may this ship", this answers
// "what is worth doing", and a repo with two things that can fail a build has
// two answers to the first question. exitCode rather than exit() for the
// reason the --relationships branch gives: a piped report must not be cut off.
process.exitCode = 0;

}
