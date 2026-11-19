// MEASUREMENT — can a reader who does not know a product's name find its
// landscape entry?
//
// Nobody had ever measured this. All 192 search-benchmark queries target site
// routes; none targets a landscape tile; and most map-only entries do not
// appear in the search index at all. So the pile the maintainer keeps pointing
// at — many entries, hard to find — sat exactly outside every
// eval. This script scores it through both reader paths:
//
//   A. The /landscape filter box, via the same pure module the page uses
//      (src/lib/landscapeFilter.ts). The filter does not rank, so "recall@10"
//      is defined honestly for a set: the target SURVIVES the query and the
//      surviving set is small enough to scan (<=10, and <=25 reported too).
//
//   B. The site search index: does the entry's NAME occur in a built shard?
//      This is an indexability ceiling, not a ranking measurement. The search
//      page also offers the same reader query to the complete Landscape, whose
//      summaries can resolve intent without inflating the near-full index.
//
// GATES vs NUMBERS. Fixture integrity gates (ids resolve, no name-leak,
// row count); the findability numbers themselves DO NOT gate tonight — this
// run is the baseline publication, and the Blind3 lesson applies: a gate you
// can only satisfy by editing the fixture teaches people to edit the fixture.
// Floors get added on top of a published baseline, not before one exists.
//
//   node --experimental-strip-types scripts/test-entry-findability.mjs
//   (requires build/ for part B — run after `npm run build`)

import fs from 'node:fs';
import path from 'node:path';
import {
  itemHaystack,
  matchesQuery,
  selectLandscapeQuery,
} from '../src/lib/landscapeFilter.ts';

const projectRoot = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(
    path.join(projectRoot, 'scripts', 'fixtures', 'entry-findability.json'),
    'utf8',
  ),
);
const generatedLandscape = path.join(
  projectRoot,
  '.docusaurus',
  'materials-index',
  'default',
  'landscape.json',
);
// This gate MUST score the corpus the page actually receives, and say which
// one it scored.
//
// It used to fall back to data/landscape.json whenever .docusaurus/ was
// absent, silently. That is a different corpus: the plugin synthesises
// license, openness and model-openness facts, so the source file carries
// 2,404 rows with facts and 11,805 fact objects where the generated module
// carries 2,562 and 12,941 — and `facts` is exactly what the related-fill
// matcher reads. On 2026-08-19 this one gate reported 44, 48 and 51 out of 57
// on the SAME commit, differing only by build state and one uncommitted file,
// with nothing in its output naming the corpus behind the number.
//
// `npm run check` runs this after `npm run build`, so the generated module is
// always there in the gate's real setting. Standalone, refuse rather than
// answer from the wrong corpus — a confident wrong number is worse than none.
if (!fs.existsSync(generatedLandscape)) {
  console.error(
    'entry findability: .docusaurus/materials-index/default/landscape.json is missing — ' +
      'run npm run build first. Refusing to score data/landscape.json instead: it is a ' +
      'different corpus and would report a different number without saying so.',
  );
  process.exit(1);
}

// Naming the corpus is not the same as knowing it describes the tree.
//
// The generated module is refreshed ONLY by `npm run build`; `npm run
// landscape:generate` rewrites data/landscape.json and leaves the module
// alone. So a session adding catalogue entries and re-running this gate
// without building scores whatever catalogue existed at the last build, and
// the headline's row and fact counts make that stale number read as
// provenance rather than decoration.
//
// Compared by CONTENT, not mtime. These files are routinely rewritten
// byte-identically by the tooling, so "newer than the build" usually means
// nothing changed; refusing on a timestamp would hard-red a correct tree.
// The id set is the cheap exact signal for the case that actually matters
// here — entries added or removed since the build — and it cannot fire on a
// no-op rewrite. It does NOT catch an edit that changes a fact while keeping
// every id, which is a real gap and the reason a build-stamped content hash
// is the better long-term answer.
const sourceCatalogue = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
);
const idSet = (parsed) => {
  const ids = [];
  for (const category of parsed.categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        // Retired tombstones live in the source and are dropped by the
        // plugin, so counting them made the two sides differ by 2 on a
        // perfectly fresh build. The scoring loop below skips them for the
        // same reason; this must skip them identically or it is comparing
        // two different populations — the exact mistake it exists to catch.
        if (item.status === 'retired') continue;
        // EXACTLY the key the scoring loop below derives. The two sides
        // describe hub rows differently — the source carries only a
        // permalink, the plugin adds an id — so `id ?? permalink` produced
        // 276 phantom differences on a perfectly fresh build. Any divergence
        // between this expression and the one below turns this guard into a
        // generator of the false alarms it exists to prevent.
        ids.push(item.id ?? (item.permalink ?? '').replace(/\/$/, '').split('/').pop());
      }
    }
  }
  return ids.sort().join('\n');
};
const corpusIds = idSet(JSON.parse(fs.readFileSync(generatedLandscape, 'utf8')));
const sourceIds = idSet(sourceCatalogue);
if (corpusIds !== sourceIds) {
  const countOf = (joined) => (joined === '' ? 0 : joined.split('\n').length);
  console.error(
    `entry findability: the generated corpus does not describe the current catalogue — ` +
      `.docusaurus module has ${countOf(corpusIds)} entries, data/landscape.json has ` +
      `${countOf(sourceIds)}. Run npm run build. Refusing to score a corpus that predates the ` +
      `change being measured: landscape:generate does not refresh this module, so the number ` +
      `would not move no matter what you added.`,
  );
  process.exit(1);
}
const dataFile = generatedLandscape;
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const searchPageSource = fs.readFileSync(
  path.join(projectRoot, 'src', 'theme', 'SearchPage', 'index.tsx'),
  'utf8',
);
const opportunityNavigatorSource = fs.readFileSync(
  path.join(projectRoot, 'src', 'pages', 'opportunity-navigator.tsx'),
  'utf8',
);

let failed = false;
const fail = (message) => {
  failed = true;
  console.error(`entry findability: ${message}`);
};

if (
  !searchPageSource.includes('data-search-landscape-bridge') ||
  !searchPageSource.includes(
    '`/landscape?q=${encodeURIComponent(trimmedQuery)}`',
  )
) {
  fail(
    'site search must preserve every non-empty reader query in its Landscape bridge',
  );
}
// Since 2026-11-11 the inventory link may land on the Landscape's
// Opportunities section (`<section id=opportunities>` on /landscape): the
// complete inventory still, at the part the footnote speaks of.
if (
  !/to="\/landscape(?:#opportunities)?"/.test(opportunityNavigatorSource) ||
  !opportunityNavigatorSource.includes('to="/docs/opportunities"')
) {
  fail(
    'Opportunity Navigator must link separately to the complete inventory and local guides',
  );
}

// ---------------------------------------------------------- fixture gates
// 57 -> 53 on 2026-08-28. Four pinned entries left the map under the
// strict-scope decision — Codeberg and Jujutsu (Git hosting and a version
// control system), Renovate (a rule-driven dependency bot) and Socket
// (package-risk scanning). Their reader queries went with them: "nonprofit
// place to host my git repositories" is not a question this catalogue answers
// any more. Recorded as versioned migrations in the fixture rather than
// dropped silently, which is what this pin exists to force.
//
// The survival floors below are deliberately NOT lowered. 50 of 53 is a
// higher bar than the 50 of 57 they were written for.
if (fixture.rows.length !== 53) {
  fail(`fixture must hold exactly 53 rows, found ${fixture.rows.length}`);
}

// Score the complete canonical fact vocabulary. Landscape's browser search
// uses the independently verified residual-token projection of this build-side
// artifact; it no longer downloads full prose for comparison. Reading only the
// slim rows would drop the same fact words the projection preserves and would
// measure a different corpus. test:landscape-search-tokens proves every weighted
// map and the frozen query answers agree between these full facts and tokens.
// Fail loudly if the build-side artifact is missing rather than scoring only
// the slim rows. The artifact also serves Explore and dated-page generation.
const generatedFacts = path.join(
  projectRoot,
  '.docusaurus',
  'materials-index',
  'default',
  'landscape-facts.json',
);
if (!fs.existsSync(generatedFacts)) {
  fail(
    'entry findability: .docusaurus/materials-index/default/landscape-facts.json is ' +
      'missing — run npm run build first. Refusing to score landscape.json alone: ' +
      'the complete canonical fact vocabulary is needed to verify the residual-token ' +
      'search projection; scoring only slim rows would measure a different corpus.',
  );
}
const deferredFacts = JSON.parse(fs.readFileSync(generatedFacts, 'utf8'));

const entries = [];
const byKey = new Map();
for (const category of data.categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      if (item.status === 'retired') continue;
      const deferred = deferredFacts[item.id];
      if (deferred) item.facts = deferred;
      const key = item.id ?? (item.permalink ?? '').replace(/\/$/, '').split('/').pop();
      const record = {item, shelf: sub.label, key};
      entries.push(record);
      byKey.set(key, record);
    }
  }
}

const normalise = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
for (const row of fixture.rows) {
  if (!byKey.has(row.entryId)) {
    fail(`fixture entry '${row.entryId}' no longer exists on the map — update the fixture with a versioned migration, not a silent drop`);
    continue;
  }
  const nameWords = normalise(row.entryName).split(' ').filter((w) => w.length >= 5);
  const queryText = normalise(row.query);
  const leak = nameWords.find((word) => queryText.includes(word));
  if (leak) {
    fail(`fixture query for '${row.entryId}' contains name word '${leak}' — a leaked name measures memory, not findability`);
  }
}

// ------------------------------------------------- A. the filter path
const haystacks = entries.map((r) => ({
  key: r.key,
  item: r.item,
  shelfLabel: r.shelf,
  hay: itemHaystack(r.item, r.shelf),
}));
// Two numbers per query: STRICT (the literal answer) and EFFECTIVE (what the
// page actually shows — literal matches plus enough bounded related entries
// to fill at most ten places, exactly as src/pages/landscape.tsx does). Both
// are reported so the strict history stays comparable across nights.
let strictSurvives = 0;
let survives = 0;
let atTen = 0;
let atTwentyFive = 0;
const setSizes = [];
const misses = [];
for (const row of fixture.rows) {
  if (!byKey.has(row.entryId)) continue;
  const strictSet = haystacks.filter(({hay}) => matchesQuery(hay, row.query));
  if (strictSet.some(({key}) => key === row.entryId)) strictSurvives += 1;
  const selection = selectLandscapeQuery(haystacks, row.query);
  const hit = selection.keys.has(row.entryId);
  setSizes.push(selection.keys.size);
  if (hit) {
    survives += 1;
    if (selection.keys.size <= 10) atTen += 1;
    if (selection.keys.size <= 25) atTwentyFive += 1;
  } else {
    misses.push(`    MISS  ${row.entryId}  ${JSON.stringify(row.query)}  (set=${selection.keys.size})`);
  }
}

// ------------------------------------------------- B. search indexability
const buildDir = path.join(projectRoot, 'build');
let indexed = null;
if (fs.existsSync(buildDir)) {
  const shards = fs
    .readdirSync(buildDir)
    .filter((f) => f.startsWith('search-index') && f.endsWith('.json'))
    .map((f) => fs.readFileSync(path.join(buildDir, f), 'utf8').toLowerCase());
  indexed = fixture.rows.filter((row) =>
    shards.some((shard) => shard.includes(row.entryName.toLowerCase())),
  ).length;
} else {
  console.log('  (build/ missing — search-indexability skipped; run after npm run build)');
}

// ------------------------------------------------------------- report
const n = fixture.rows.length;
const sorted = [...setSizes].sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
// Name the corpus in the headline. A score with no corpus behind it is what
// let this gate report three different numbers on one commit.
const corpusRows = entries.length;
const corpusWithFacts = entries.filter((r) => (r.item.facts ?? []).length > 0).length;
console.log(
  `entry findability — ${n} reader-language queries, fixture v${fixture.version}, ` +
    `corpus ${path.relative(projectRoot, dataFile)} ` +
    `(${corpusRows} rows, ${corpusWithFacts} carrying facts)`,
);
console.log(`  filter path (strict only):     target survives ${strictSurvives}/${n}`);
console.log(`  filter path (page behaviour):  target survives ${survives}/${n} · findable@10 ${atTen}/${n} · findable@25 ${atTwentyFive}/${n} · median result set ${median}`);
if (indexed !== null) {
  console.log(`  search path: entry name present in ANY search shard ${indexed}/${n} — a name absent from every shard cannot be found by search at any rank`);
}
if (misses.length > 0) {
  console.log(`  filter misses (the work list, not a failure):`);
  for (const line of misses) console.log(line);
}

// Regression floors are deliberately below the current measurement. A floor
// protects the reader improvement without turning the holdout into a fixture
// authors edit merely to make an exact count pass.
if (survives < 50) {
  fail(`page-behaviour findability fell to ${survives}/${n}; floor is 50`);
}
if (atTen < 50) {
  fail(`findable@10 fell to ${atTen}/${n}; floor is 50`);
}

if (failed) process.exit(1);
console.log('\nentry findability: fixture and regression floors pass');
