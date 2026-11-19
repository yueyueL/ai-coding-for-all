// Freshness and coverage report — maintenance eyes plus a release gate.
//
// Reports (never rewrites) the things that quietly rot in a resource
// catalog: stale verification dates, passed deadlines, status/prose
// conflicts, missing access metadata, duplicate canonical domains, and
// watchlist items whose re-check month has arrived. Ends with the
// coverage matrix that gap-driven research waves start from.
//
//   npm run freshness              static report (no network)
//   npm run freshness -- --days 60 custom staleness threshold (default 90)
//   npm run freshness -- --fetch   also probe canonical source URLs (slow;
//                                  a 404/410 is actionable, an unreachable
//                                  host is reported but never fails --strict)
//   npm run freshness -- --strict  exit 1 if any actionable section is
//                                  non-empty (used by the weekly Freshness
//                                  workflow)
//
// The weekly workflow (.github/workflows/freshness.yml) runs the strict
// report with network probes, so time-based drift is reported even between
// code changes; `npm run check` does not run it, because a date crossing a
// boundary is not something a pull request changed. A fix can update,
// narrow, retire, or remove the claim.
//
// Human review decides what to do with every line; nothing here edits
// content.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadLandscapeSource} from './lib/landscape-source.mjs';
import {deadlineFloorIso, hasDeadlinePassed, statesAnywhereOnEarth} from './lib/deadline-clock.mjs';

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsRoot = path.join(projectRoot, 'docs');
const landscape = loadLandscapeSource(
  path.join(projectRoot, 'data', 'landscape-source'),
);
// Two tracked lists with the same shape and the same maintenance job: the
// maintainers' dated re-check records for programmes not in the catalogue
// yet. A list may name a maintainer page (`pageFile`) whose '## ' headings
// must match its items; neither does now, so only the re-check scheduling
// below applies.
const trackedLists = [
  {
    label: 'watchlist',
    dataFile: path.join(projectRoot, 'data', 'watchlist.json'),
    pageFile: null,
    structuralHeadings: new Set(),
  },
  {
    label: 'verification queue',
    dataFile: path.join(projectRoot, 'data', 'verification-queue.json'),
    pageFile: null,
    structuralHeadings: new Set(),
  },
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);

// `--days` used to fall back to 90 without a word when its value was missing,
// and `--days abc` crashed several lines later with "RangeError: Invalid time
// value" from new Date(NaN). Both matter more now that a workflow runs this.
const daysIndex = args.indexOf('--days');
const rawStaleDays = daysIndex === -1 ? '90' : (args[daysIndex + 1] ?? '');
const STALE_DAYS = Number(rawStaleDays);
if (!Number.isFinite(STALE_DAYS) || STALE_DAYS <= 0) {
  console.error(
    `Invalid --days value '${rawStaleDays}'. Pass a positive number of days, for example --days 60.`,
  );
  process.exit(1);
}

function walkMarkdownFiles(dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(full));
    } else if (/\.mdx?$/.test(item.name)) {
      files.push(full);
    }
  }
  return files;
}

// Same minimal scalar/inline-list reader the site itself uses
// (plugins/materials-index.js).
function readFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const result = {};
  if (!match) {
    return result;
  }
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.+?)\s*$/);
    if (!kv) {
      continue;
    }
    let value = kv[2];
    if (value.startsWith('[') && value.endsWith(']')) {
      const inner = value.slice(1, -1).trim();
      result[kv[1]] =
        inner === ''
          ? []
          : inner
              .split(',')
              .map((item) => item.trim().replace(/^["']|["']$/g, ''))
              .filter(Boolean);
      continue;
    }
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[kv[1]] = value;
  }
  return result;
}

const today = new Date();
// The maintainer's local calendar date, used for the STALENESS cutoff and the
// watchlist month — "how long since I last looked at this" is a question about
// their own calendar, and en-CA formats as YYYY-MM-DD like the frontmatter.
//
// NOT for deadlines. The original comment here claimed local was right for
// those too, on the grounds that a UTC reader "sees yesterday's cutoffs — a
// program whose deadline is today locally reads as still open". That treats
// still-open as the failure, and it is not: a deadline dated today HAS not
// passed. At 01:14 CST on 2026-09-12 this gate called the Twilio AI Startup
// Searchlight window closed and blocked a release, while UTC was still the 11th
// and Twilio's own page was still taking applications. Deadlines now use the
// shared UTC floor — see scripts/lib/deadline-clock.mjs for why that direction
// is the safe one, and for the sibling gate that had it right all along.
const todayIso = today.toLocaleDateString('en-CA');
const deadlineFloor = deadlineFloorIso(today);
const thisMonth = todayIso.slice(0, 7);

const entries = [];
for (const file of walkMarkdownFiles(docsRoot).sort()) {
  const source = fs.readFileSync(file, 'utf8');
  const fm = readFrontmatter(source);
  entries.push({
    rel: path.relative(projectRoot, file),
    section: path.relative(docsRoot, file).split(path.sep)[0],
    isIndex: path.basename(file).startsWith('index.'),
    fm,
    body: source,
  });
}

const sections = [];
// Far enough ahead that a maintainer can re-read a provider page in a normal
// working week rather than on the morning of, and short enough that the list
// stays readable — a 90-day window printed most of the opportunities pillar.
const UPCOMING_WINDOW_DAYS = 21;

function section(title, lines, {actionable = true} = {}) {
  sections.push({title, lines, actionable});
}

// 1. Stale verification dates ------------------------------------------------
const staleCutoff = new Date(
  today.getTime() - STALE_DAYS * 24 * 3600 * 1000,
).toLocaleDateString('en-CA');
const stale = entries
  .filter((e) => e.fm.last_checked && e.fm.last_checked < staleCutoff)
  .sort((a, b) => a.fm.last_checked.localeCompare(b.fm.last_checked))
  .map((e) => `${e.fm.last_checked}  ${e.rel}`);
section(`External entries not re-verified in ${STALE_DAYS} days`, stale);

// 2. Passed deadlines --------------------------------------------------------
// A past date means "this entry now tells the reader something untrue" — except
// on a retired entry, where the date IS the retirement and having passed is the
// whole point. Flagging those would be a permanent false positive that never
// clears, and a report with a line nobody can action is a report people stop
// reading. A `closing` entry remains actionable on the first report after its
// deadline; once confirmed, remove it or move it to `retired`.
const passedDeadlines = entries
  .filter((e) => {
    const deadline = e.fm.access_deadline;
    if (!deadline || e.fm.access_status === 'retired') {
      return false;
    }
    if (e.fm.access_deadline_utc) {
      const instant = new Date(e.fm.access_deadline_utc);
      // validate-content.mjs owns shape errors. If the timestamp is malformed,
      // leave it to that precise error rather than also declaring the program
      // closed here.
      return !Number.isNaN(instant.valueOf()) && instant.valueOf() < Date.now();
    }
    // The LATEST date in the field, not the first. A recurring programme's
    // deadline legitimately names more than one — "closed 2026-08-01; new calls
    // open 2026-09-03, next deadline 2026-11-03" — and reading the first would
    // report an entry as out of date precisely when it had just been brought up
    // to date. The entry only tells the reader something untrue once EVERY date
    // it names has passed.
    //
    // This field is for deadlines. Putting a re-check date in it makes that
    // date look like a deadline; on 2026-08-01 I did exactly that, and the
    // annotation became a passed deadline the moment the day ended. It belongs
    // in last_checked.
    const dates = deadline.match(/\d{4}-\d{2}-\d{2}/g);
    return dates !== null && dates.every((date) => hasDeadlinePassed(date, today));
  })
  .map((e) => `${e.fm.access_deadline}  ${e.rel}`);
section('access_deadline dates in the past', passedDeadlines);

// Cohort and check entries may honestly write prose windows ("end of August
// 2026", "early to mid August") because no exact day is published. Those
// cannot trip the ISO matcher above, so they would vanish from the report.
// Surface them for review; never fail --strict on them. Deadline-status
// entries with the same shape are a validate-content error instead.
const proseDeadlineWindows = entries
  .filter((e) => {
    const status = e.fm.access_status;
    if (status !== 'cohort' && status !== 'check') {
      return false;
    }
    const deadline = e.fm.access_deadline;
    if (!deadline || e.fm.access_deadline_utc) {
      return false;
    }
    if (/\d{4}-\d{2}-\d{2}/.test(deadline)) {
      return false;
    }
    return /20\d{2}/.test(deadline);
  })
  .map((e) => `${e.fm.access_deadline}  ${e.rel}`);
section(
  'cohort/check access_deadline prose with a year but no ISO date',
  proseDeadlineWindows,
  {actionable: false},
);

// 3. Status/prose conflicts (heuristics for human review) --------------------
const conflicts = [];
for (const e of entries) {
  const status = e.fm.access_status;
  if (!status) {
    continue;
  }
  const body = e.body.toLowerCase();
  if (
    status === 'open' &&
    /applications? (are|were|is) closed|registration (has )?closed|window (is|has) closed/.test(
      body,
    )
  ) {
    conflicts.push(`status 'open' but prose mentions closed: ${e.rel}`);
  }
  if (status === 'retired' && !/retire|discontinu|shut down|no longer/.test(body)) {
    conflicts.push(`status 'retired' but prose never says so: ${e.rel}`);
  }
  if (
    status === 'closing' &&
    (!e.fm.access_deadline ||
      !/clos|retir|discontinu|shut down|end(?:ing|s)?/.test(body))
  ) {
    conflicts.push(
      `status 'closing' without an access_deadline and closure explanation: ${e.rel}`,
    );
  }
  if (status === 'deadline' && !e.fm.access_deadline) {
    conflicts.push(`status 'deadline' without access_deadline: ${e.rel}`);
  }
}
section("'open now' metadata conflicting with prose (review each)", conflicts);

// 4. Missing access metadata (program-style opportunity entries) -------------
// Guide pages (smart-budget, eligibility-routes, the watchlist, the student
// guides) are prose, not programs — they are exempt. Keep this list in sync
// with ACCESS_EXEMPT_FOLDERS / ACCESS_EXEMPT_FILES in
// scripts/validate-content.mjs.
const exemptFolders = new Set(['smart-budget', 'eligibility-routes']);
const exemptFiles = new Set([
  'watchlist.md',
  'verify-your-student-status.md',
  // Added 2026-08-14 alongside the same entry in validate-content.mjs: a prose
  // guide to national supercomputing centres. Each centre it names is its own
  // map entry carrying its own region and status.
  'public-national-computing.md',
]);
const missingAccess = entries
  .filter((e) => {
    if (e.section !== 'opportunities' || e.isIndex) {
      return false;
    }
    const parts = e.rel.split(path.sep);
    const folder = parts.length > 3 ? parts[2] : null;
    const base = parts[parts.length - 1];
    if ((folder && exemptFolders.has(folder)) || exemptFiles.has(base)) {
      return false;
    }
    return e.fm.access_region === undefined;
  })
  .map((e) => e.rel);
section('program entries missing access metadata', missingAccess);

// 5. Duplicate canonical domains ---------------------------------------------
const byDomain = new Map();
for (const e of entries) {
  const source = e.fm.source;
  if (!source) {
    continue;
  }
  try {
    const host = new URL(source).hostname.replace(/^www\./, '');
    if (!byDomain.has(host)) {
      byDomain.set(host, []);
    }
    byDomain.get(host).push(e.rel);
  } catch {
    // Non-URL source values are validate-content's business.
  }
}
const duplicateDomains = [...byDomain.entries()]
  .filter(([, files]) => files.length > 1)
  .map(([host, files]) => `${host}: ${files.join(', ')}`);
section('canonical domains shared by multiple entries (verify intent)', duplicateDomains, {
  actionable: false,
});

// 5a2. Deadline FACTS whose date has passed --------------------------------
// lifecycleDate was already checked. A deadline written only in a fact was
// not, so an entry could say "Applications close 10 August 2026" in the
// present tense six days after that date and no gate would notice — which is
// exactly what happened to the OpenAI Student Collective entry.
{
  const passed = [];
  const MONTHS = {january:1,february:2,march:3,april:4,may:5,june:6,july:7,
    august:8,september:9,october:10,november:11,december:12};
  const parseWritten = (text) => {
    const iso = text.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[0];
    const written = text.match(
      /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})|([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/,
    );
    if (!written) return null;
    const day = written[1] ?? written[5];
    const month = MONTHS[(written[2] ?? written[4]).toLowerCase()];
    const year = written[3] ?? written[6];
    if (!month || !day || !year) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };
  const upcoming = [];
  const upcomingFloor = new Date(today);
  upcomingFloor.setDate(upcomingFloor.getDate() + UPCOMING_WINDOW_DAYS);
  const upcomingCutoff = upcomingFloor.toISOString().slice(0, 10);
  for (const category of landscape.categories ?? []) {
    // Only Opportunities. A course syllabus saying "assignment 3 closes 27
    // April" is not stale, and a repository's release notes are not an
    // application window. The claim that rots is "you can apply until X" —
    // that lives here, and scoping to it took the report from 219 lines to
    // something a maintainer will actually read.
    if (category.key !== 'opportunities') continue;
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.status === 'retired' || item.lifecycle === 'retired') continue;
        // An entry that already says "check current status" has been dealt with.
        if (item.lifecycle === 'check') continue;
        // A row whose own evidence says Anywhere on Earth is judged on the AoE
        // floor, the rule audit-stale-deadlines.mjs already used; see
        // scripts/lib/deadline-clock.mjs for the ICLR abstract deadline this
        // report failed nine hours early.
        const anywhereOnEarth = statesAnywhereOnEarth(item);
        for (const fact of item.facts ?? []) {
          if (fact.kind !== 'deadline') continue;
          // A deadline fact often narrates dates that have simply gone by — a
          // past cohort, an end-of-support notice, a calendar of stages. Only
          // a sentence that says a window CLOSES is a claim that goes stale,
          // and only its own date matters. Matching any date in the value
          // reported 219 entries, nearly all of them fine; a report that
          // large is one nobody reads.
          const closing = fact.value.match(
            /\b(?:close[sd]?|closing|due|apply by|deadline(?:\s+is)?)\b[^.]{0,80}/i,
          );
          if (!closing) continue;
          const date = parseWritten(closing[0]);
          if (date && hasDeadlinePassed(date, today, {anywhereOnEarth})) {
            passed.push(`${date}  [deadline passed] ${item.name} — re-read ${fact.url}`);
          } else if (date && date <= upcomingCutoff) {
            upcoming.push(`${date}  ${item.id} — re-read ${fact.url}`);
          }
        }
      }
    }
  }
  section('deadline facts whose date has passed (re-verify or mark for checking)', passed);

  // The same scan, pointed forwards. Everything above is already a release
  // problem; this is the list of entries that will BECOME one, on the morning
  // their date arrives. Before it existed the only notice a maintainer got was
  // a red deploy on the day, which is the worst possible moment to have to go
  // and read a provider's page carefully — on 2026-09-12 and 2026-09-13 two
  // separate merges went red exactly that way, and in three of the four cases
  // the window had been EXTENDED rather than missed, so the fix was a re-read
  // and not a retirement.
  //
  // Advisory on purpose. There are normally dozens of entries with a date in
  // the next month and every one of them is perfectly correct today; failing
  // --strict on them would make the gate unpassable by construction and teach
  // everyone to ignore it.
  upcoming.sort();
  section(
    `deadlines arriving within ${UPCOMING_WINDOW_DAYS} days (re-read before the date, not after)`,
    upcoming,
    {actionable: false},
  );
}

// 5b. Landscape map-only staleness -------------------------------------------
// Map-only items on /landscape carry dated official evidence for cost,
// learning language, structured access, typed links, lifecycle, and factual
// claims. Time decays every one of those reads; decay is a review prompt,
// never an automatic rewrite.
{
  const staleLines = [];
  const staleBefore = new Date(today);
  staleBefore.setDate(staleBefore.getDate() - 180);
  const cutoff = staleBefore.toISOString().slice(0, 10);
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.kind !== 'map-only' || item.status === 'retired') {
          continue;
        }
        const evidence = [
          ['cost', item.costEvidence],
          ['learning language', item.languageEvidence],
          ['access', item.access],
          [
            'typed links',
            item.linksChecked
              ? {checked: item.linksChecked, url: item.homepage}
              : null,
          ],
          ['lifecycle', item.lifecycleEvidence],
          ...(item.facts ?? []).map((fact) => [
            `${fact.kind} fact`,
            {checked: fact.checked, url: fact.url},
          ]),
        ];
        for (const [label, record] of evidence) {
          if (record?.checked && record.checked < cutoff) {
            staleLines.push(
              `${record.checked}  [landscape:${label}] ${item.name} — re-read ${record.url}`,
            );
          }
        }
      }
    }
  }
  section('landscape map-only evidence older than 180 days', staleLines);
}

// 6. Watchlist items due -----------------------------------------------------
let watchlistLines = [];
let watchlistSyncLines = [];
for (const list of trackedLists) {
  const dataName = path.basename(list.dataFile);
  if (!fs.existsSync(list.dataFile)) {
    watchlistSyncLines.push(`data/${dataName} is missing`);
    continue;
  }
  const tracked = JSON.parse(fs.readFileSync(list.dataFile, 'utf8'));
  watchlistLines.push(
    ...tracked.items
      .filter((item) => item.next_check <= thisMonth)
      .map(
        (item) =>
          `${item.next_check}  [${list.label}] ${item.name} — ${item.url}`,
      ),
  );

  // Sync check: every '## ' heading on the page needs a data item, and vice
  // versa, so an item cannot be edited on one side and forgotten on the other.
  if (list.pageFile === null) {
    continue;
  }
  if (!fs.existsSync(list.pageFile)) {
    if (!list.pageOptional) {
      watchlistSyncLines.push(
        `${list.label} page is missing: ${path.relative(projectRoot, list.pageFile)}`,
      );
    }
    continue;
  }
  const page = fs.readFileSync(list.pageFile, 'utf8');
  const headings = [...page.matchAll(/^## (.+)$/gm)]
    .map((m) => m[1].trim())
    .filter((h) => !list.structuralHeadings.has(h));
  const names = new Set(tracked.items.map((item) => item.name));
  watchlistSyncLines.push(
    ...headings
      .filter((h) => !names.has(h))
      .map((h) => `page heading missing from data/${dataName}: '${h}'`),
    ...[...names]
      .filter((n) => !headings.includes(n))
      .map((n) => `data item missing from the ${list.label} page: '${n}'`),
  );
}
section('watchlist items due for re-check', watchlistLines);
section('watchlist page/data out of sync', watchlistSyncLines);

// 6b. Updates-feed cadence ---------------------------------------------------
// The Updates blog is the one surface that records access-affecting changes.
// Nothing else watches whether it has gone quiet while entries kept moving, so
// warn when the newest post ages past the quarterly cadence the plan commits to.
const BLOG_CADENCE_DAYS = 100;
const blogRoot = path.join(projectRoot, 'blog');
const blogCadenceLines = [];
if (fs.existsSync(blogRoot)) {
  const postDates = fs
    .readdirSync(blogRoot)
    .map((name) => name.match(/^(\d{4}-\d{2}-\d{2})/))
    .filter(Boolean)
    .map((m) => m[1])
    .sort();
  const newest = postDates[postDates.length - 1];
  if (newest) {
    const ageDays = Math.floor(
      (today.getTime() - new Date(`${newest}T00:00:00Z`).getTime()) /
        (24 * 3600 * 1000),
    );
    if (ageDays > BLOG_CADENCE_DAYS) {
      blogCadenceLines.push(
        `newest Updates post is ${newest} (${ageDays} days old, past the ${BLOG_CADENCE_DAYS}-day cadence) — check for unposted access changes`,
      );
    }
  } else {
    blogCadenceLines.push('no dated posts found in blog/');
  }
}
section('Updates feed past its check-in cadence', blogCadenceLines);

// 7. Optional network probe --------------------------------------------------
if (flag('--fetch')) {
  const targets = entries
    .filter((e) => e.fm.source && /^https?:\/\//.test(e.fm.source))
    .map((e) => ({rel: e.rel, url: e.fm.source}));
  // Two buckets, because they carry different certainty and --strict turns
  // one of them into a failing weekly job:
  //   - a 404/410 is the host telling us the page is gone. That is a content
  //     problem and someone has to fix the entry.
  //   - a DNS failure, TLS error, timeout or 5xx is as likely to be the
  //     network between the runner and the host, a geo-block, or a blip. A
  //     scheduled job that goes red on someone else's flaky TLS gets ignored,
  //     and the sections that DO mean something get ignored along with it.
  //     Measured 2026-07-25: 3 of 217 probes failed this way, none of them
  //     dead pages.
  const deadPages = [];
  const unreachable = [];
  for (const target of targets) {
    try {
      const response = await fetch(target.url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
        headers: {'user-agent': 'ai-coding-for-all freshness check'},
      });
      // 403/429 usually mean bot walls, not dead pages.
      if ([404, 410].includes(response.status)) {
        deadPages.push(`${response.status}  ${target.url}  (${target.rel})`);
      } else if (response.status >= 500) {
        unreachable.push(`${response.status}  ${target.url}  (${target.rel})`);
      }
      // We only need the status. Cancel the unread body so Undici can release
      // the request and timeout listeners before the next one; leaving 100+
      // bodies open triggers a misleading MaxListeners warning.
      await response.body?.cancel();
    } catch (error) {
      unreachable.push(`${target.url}  (${target.rel}): ${error.message}`);
    }
  }
  section(`canonical URLs the host reports as gone (${targets.length} probed)`, deadPages);
  section('canonical URLs that could not be reached (verify by hand)', unreachable, {
    actionable: false,
  });
}

// Report ---------------------------------------------------------------------
console.log(
  `Freshness report — ${todayIso} local, deadlines judged against ${deadlineFloor} UTC ` +
    `(stale threshold ${STALE_DAYS} days)`,
);
let actionableCount = 0;
for (const {title, lines, actionable} of sections) {
  console.log(`\n## ${title}: ${lines.length === 0 ? 'none' : lines.length}`);
  for (const line of lines) {
    console.log(`  - ${line}`);
  }
  if (actionable) {
    actionableCount += lines.length;
  }
}

// Coverage matrix ------------------------------------------------------------
function count(list) {
  const counter = new Map();
  for (const item of list) {
    counter.set(item, (counter.get(item) ?? 0) + 1);
  }
  return [...counter.entries()].sort((a, b) => b[1] - a[1]);
}
const materials = entries.filter((e) => !e.isIndex);
const mapOnlyEntries = landscape.categories
  .flatMap((category) => category.subcategories ?? [])
  .flatMap((subcategory) => subcategory.items ?? [])
  .filter((item) => item.kind === 'map-only' && item.status !== 'retired');
console.log('\n## Coverage matrix (gap-research starting point)');
console.log(
  `  authored sections: ${count(materials.map((e) => e.section))
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}`,
);
console.log(
  `  levels: ${count(materials.map((e) => e.fm.level).filter(Boolean))
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}`,
);
console.log(
  `  costs: ${count(materials.map((e) => e.fm.cost).filter(Boolean))
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}`,
);
const nonEnglish = materials.filter(
  (e) => e.fm.language && !/^English/.test(e.fm.language),
);
console.log(
  `  non-English-first materials: ${nonEnglish.length} (${count(
    nonEnglish.map((e) => e.fm.language.split(/[,(]/)[0].trim()),
  )
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')})`,
);
const authoredLanguageIndexed = materials.filter(
  (e) =>
    Array.isArray(e.fm.language_codes) &&
    e.fm.language_codes.some((code) => code !== 'en'),
);
const mapOnlyLanguageIndexed = mapOnlyEntries.filter(
  (item) =>
    Array.isArray(item.languageCodes) &&
    item.languageCodes.some((code) => code !== 'en'),
);
const exactLanguageCodes = [
  ...authoredLanguageIndexed.flatMap((e) =>
    e.fm.language_codes.filter((code) => code !== 'en'),
  ),
  ...mapOnlyLanguageIndexed.flatMap((item) =>
    item.languageCodes.filter((code) => code !== 'en'),
  ),
];
console.log(
  `  exact non-English learning routes: ${
    authoredLanguageIndexed.length + mapOnlyLanguageIndexed.length
  } (${authoredLanguageIndexed.length} authored, ${mapOnlyLanguageIndexed.length} map-only) | ${count(
    exactLanguageCodes,
  )
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}`,
);
const authoredAccess = materials
  .filter((e) => e.fm.access_region)
  .map((e) => ({
    id: e.rel,
    region: e.fm.access_region,
    countries: Array.isArray(e.fm.access_countries)
      ? e.fm.access_countries
      : [],
  }));
const mapOnlyAccess = mapOnlyEntries
  .filter((item) => item.access)
  .map((item) => ({
    id: `landscape:${item.id}`,
    region: item.access.region,
    countries: item.access.countries ?? [],
  }));
const accessIndexed = [...authoredAccess, ...mapOnlyAccess];
const accessRegionDepth = count(
  accessIndexed.map((entry) => entry.region.split('(')[0].trim()),
);
const displayedAccessRegions = accessRegionDepth.slice(0, 12);
console.log(
  `  access-classified routes: ${accessIndexed.length} (${authoredAccess.length} authored, ${mapOnlyAccess.length} map-only) | most repeated scopes: ${displayedAccessRegions
    .map(([k, v]) => `${k} ${v}`)
    .join(', ')}${
      accessRegionDepth.length > displayedAccessRegions.length
        ? `, plus ${accessRegionDepth.length - displayedAccessRegions.length} other scope statements`
        : ''
    }`,
);
const countryIndexed = accessIndexed.filter(
  (entry) => entry.countries.length > 0,
);
console.log(
  `  exact-country access: ${countryIndexed.length} routes | ${
    new Set(countryIndexed.flatMap((entry) => entry.countries)).size
  } named countries`,
);
const countryRouteDepth = count(
  countryIndexed.flatMap((entry) => entry.countries),
);
const singleRouteCountries = countryRouteDepth
  .filter(([, routes]) => routes === 1)
  .map(([country]) => country)
  .sort((a, b) => a.localeCompare(b));
const deeperCountryCoverage = countryRouteDepth
  .filter(([, routes]) => routes > 1)
  .sort(([countryA], [countryB]) => countryA.localeCompare(countryB));
console.log(
  `  geographic research gaps: ${singleRouteCountries.length} countries have only one exact route${
    singleRouteCountries.length > 0
      ? ` — ${singleRouteCountries.join(', ')}`
      : ''
  }`,
);
console.log(
  `  deeper exact-country coverage: ${deeperCountryCoverage.length} countries have 2+ routes${
    deeperCountryCoverage.length > 0
      ? ` — ${deeperCountryCoverage
          .map(([country, routes]) => `${country} ${routes}`)
          .join(', ')}`
      : ''
  }`,
);
const numberedRegionalClaimsWithoutCountries = accessIndexed
  .filter(
    (entry) =>
      /\b\d+\s+countries\b/i.test(entry.region || '') &&
      entry.countries.length === 0,
  )
  .map((entry) => entry.id);
console.log(
  `  numbered multi-country claims still missing an exact list: ${
    numberedRegionalClaimsWithoutCountries.length
  }${
    numberedRegionalClaimsWithoutCountries.length > 0
      ? ` — ${numberedRegionalClaimsWithoutCountries.join(', ')}`
      : ''
  }`,
);

console.log(
  `\n${actionableCount} actionable line(s). This report never edits content — review and decide.`,
);
if (flag('--strict') && actionableCount > 0) {
  process.exit(1);
}
