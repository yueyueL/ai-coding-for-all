// Runs the frozen multilingual holdout against a served build of the site.
//
// Why a browser rather than the in-process replica used by
// test-search-benchmark.mjs: the defects this corpus was written for lived in
// the interaction between our SearchPage and the vendored lunr worker, and a
// replica of one half cannot see them. This drives the real page.
//
// Usage: node scripts/test-search-multilingual.mjs <baseUrl>
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium} = await import(
  path.join(process.cwd(), 'node_modules/@playwright/test/index.mjs')
);
const fixture = require('./fixtures/search-multilingual-holdout.json');
const base = (process.argv[2] ?? 'http://127.0.0.1:4174').replace(/\/+$/, '');

const browser = await chromium.launch();
const page = await browser.newPage();
const rows = [];
for (const testCase of fixture.cases) {
  await page.goto(`${base}/search?q=${encodeURIComponent(testCase.q)}`, {
    waitUntil: 'networkidle',
  });
  await page.waitForTimeout(1200);
  const titles = await page.evaluate(() =>
    [...document.querySelectorAll('article h2')].map((h) =>
      h.textContent.trim(),
    ),
  );
  const rank = titles.findIndex((t) => t.includes(testCase.expect)) + 1;
  rows.push({...testCase, total: titles.length, rank, top: titles[0] ?? ''});
}
await browser.close();

// The regression half. Each of these was measurably wrong before 2026-09-10 and
// the pre-fix number is recorded in the fixture, so a change that reintroduces
// the defect fails here. `expectScript` matches by Unicode script rather than by
// a literal name, because the defect was that results came back in the WRONG
// script — an English row where a Chinese one belonged.
const SCRIPT_TESTS = {
  han: /\p{Script=Han}/u,
  hangul: /\p{Script=Hangul}/u,
  kana: /\p{Script=Hiragana}|\p{Script=Katakana}/u,
};
// A gate that can be emptied by renaming a key is not a gate. `regressionCases`
// is read with `?? []`, so dropping or misspelling it would make the half with
// actual teeth print nothing and pass green. The count is asserted against the
// number the fixture itself declares, so adding a case is a deliberate edit in
// two places rather than an accident in one.
const EXPECTED_REGRESSION_CASES = 5;
const regressionCases = fixture.regressionCases?.cases ?? [];
if (regressionCases.length !== EXPECTED_REGRESSION_CASES) {
  console.error(
    `Multilingual regression: the fixture holds ${regressionCases.length} locked-in cases, ` +
      `expected ${EXPECTED_REGRESSION_CASES}. A case was added or removed, or the key was ` +
      'renamed — either way this half of the gate is no longer checking what its name says.',
  );
  process.exit(1);
}
const regressionRows = [];
const regressionBrowser = await chromium.launch();
const regressionPage = await regressionBrowser.newPage();
for (const testCase of regressionCases) {
  await regressionPage.goto(
    `${base}/search?q=${encodeURIComponent(testCase.q)}`,
    {waitUntil: 'networkidle'},
  );
  await regressionPage.waitForTimeout(1200);
  const observed = await regressionPage.evaluate(() => ({
    titles: [...document.querySelectorAll('article h2')].map((h) =>
      h.textContent.trim(),
    ),
    // The low-confidence panel says "Nothing below actually contains X". On a
    // query whose results are correct that is a lie, and on 2026-09-10 its
    // first version told exactly these readers so: `\b` is an ASCII word
    // boundary and never matches before a Han, Hangul or Cyrillic character,
    // so the panel fired on `编程 智能体`, `李宏毅` and `부스트코스` — every one
    // of them answered perfectly. Any case that is supposed to succeed must
    // therefore also be free of that panel.
    lowConfidence: Boolean(
      document.querySelector('[data-search-low-confidence]'),
    ),
  }));
  const titles = observed.titles;
  const test = testCase.expectScript
    ? SCRIPT_TESTS[testCase.expectScript]
    : null;
  const rank =
    titles.findIndex((t) => (test ? test.test(t) : t.includes(testCase.expect))) +
    1;
  const ok =
    titles.length >= testCase.minResults &&
    rank > 0 &&
    rank <= testCase.maxRank &&
    !observed.lowConfidence;
  regressionRows.push({
    ...testCase,
    total: titles.length,
    rank,
    ok,
    lowConfidence: observed.lowConfidence,
  });
}
await regressionBrowser.close();

console.log('');
for (const r of regressionRows) {
  console.log(
    `${r.ok ? 'ok  ' : 'FAIL'} ${r.q.padEnd(28)} → ${(r.expectScript ?? r.expect).padEnd(16)} ` +
      `${r.rank === 0 ? 'NOT FOUND' : `rank ${r.rank}`}, ${r.total} results` +
      `${r.lowConfidence ? ', WRONGLY flagged low-confidence' : ''} ` +
      `(was: ${r.before})`,
  );
}
const regressionFailures = regressionRows.filter((r) => !r.ok);
if (regressionFailures.length > 0) {
  console.error(
    `Multilingual regression: ${regressionFailures.length} of ${regressionRows.length} ` +
      `locked-in fixes have regressed — ${regressionFailures
        .map((r) => `"${r.q}" (${r.defect})`)
        .join('; ')}. These are not tuning targets; the product is wrong again.`,
  );
  process.exitCode = 1;
}

const found = rows.filter((r) => r.rank > 0);
const topTen = rows.filter((r) => r.rank > 0 && r.rank <= 10);
const topOne = rows.filter((r) => r.rank === 1);
for (const r of rows) {
  const verdict =
    r.rank === 0 ? 'NOT FOUND' : r.rank <= 10 ? `rank ${r.rank}` : `rank ${r.rank} (past ten)`;
  console.log(
    `${r.rank > 0 && r.rank <= 10 ? 'ok  ' : 'MISS'} ${r.q.padEnd(28)} → ${r.expect.padEnd(16)} ${verdict}, ${r.total} results${r.rank === 0 ? ` — top was “${r.top}”` : ''}`,
  );
}
console.log(
  `\nMultilingual holdout: ${topTen.length}/${rows.length} top ten, ` +
    `${topOne.length}/${rows.length} top one, ${found.length}/${rows.length} found at all. ` +
    `Predeclared target: >=${fixture.target.topTen}/${rows.length} top ten.` +
    (rows.length === fixture.target.of
      ? ''
      : ` (the fixture declares ${fixture.target.of} cases and ${rows.length} ran — the corpus changed.)`),
);
if (topTen.length < fixture.target.topTen) {
  console.error(
    `Multilingual holdout: ${topTen.length}/${rows.length} top ten is below the predeclared ${fixture.target.topTen}. ` +
      `Do NOT tune the algorithm against this corpus — investigate whether the miss is a query defect or a genuine content gap, and record which.`,
  );
  process.exitCode = 1;
}

// The alias holdouts: the evidence for the alias groups in
// data/search-aliases.json added since 2026-11-11 (Spanish learner words,
// Qwen's Chinese name, the Chinese names of two catalogue rows) and for the
// Han bigrams the plugin indexes (plugins/lib/search-cjk.js). Each one's
// provenance says what it is and is not, and each was run once before any
// result could shape it. Non-gating, like Blind3 and Blind4: a gate on them
// would reward tuning aliases against them. Their integrity is pinned (the
// case count and the queries' digest), so neither can quietly shrink or change.
//
// 2026-11-11: written by the person who then wrote the aliases; its one-shot
// run missed its target (5/14 against 9/14), see its oneShotResult.
// 2026-11-12: written blind by a session that never saw the aliases; its
// one-shot run missed too (10/18 against 12/18), so both groups were
// withdrawn. Both stay here as diagnostics for any future group.
const {createHash} = await import('node:crypto');
const ALIAS_HOLDOUTS = [
  {file: 'search-aliases-holdout-2026-11-11.json', cases: 14, sha256: 'a4062f1c08382a8840cc9fef54be056102fb388320be1ca20df8f4b6569404a1'},
  {file: 'search-aliases-holdout-2026-11-12.json', cases: 18, sha256: 'e241591eef4bfcdfaaf1ba2f722d015c99f038e9e12e96800dd804f97b320cc0'},
];
const aliasBrowser = await chromium.launch();
const aliasPage = await aliasBrowser.newPage();
for (const holdout of ALIAS_HOLDOUTS) {
  const corpus = require(`./fixtures/${holdout.file}`);
  const digest = createHash('sha256')
    .update(JSON.stringify(corpus.cases.map((c) => [c.q, c.expect ?? null, c.expectScript ?? null])))
    .digest('hex');
  if (corpus.cases.length !== holdout.cases || (holdout.sha256 && digest !== holdout.sha256)) {
    console.error(
      `${holdout.file}: the frozen corpus changed (${corpus.cases.length} cases, digest ${digest}). ` +
        'A holdout is edited never; a new one is written instead.',
    );
    process.exitCode = 1;
  }
  const results = [];
  for (const testCase of corpus.cases) {
    await aliasPage.goto(`${base}/search?q=${encodeURIComponent(testCase.q)}`, {waitUntil: 'networkidle'});
    // Settled: the count (or the dead end) is said once full text is in.
    // A fixed wait read a cold index as "no results" (2026-11-11).
    await aliasPage
      .locator('main [role="status"]')
      .first()
      .filter({hasText: /pages? found|No pages match|similar spelling/})
      .waitFor({state: 'attached', timeout: 30_000})
      .catch(() => {});
    const titles = await aliasPage.evaluate(() =>
      [...document.querySelectorAll('article h2')].map((h) => h.textContent.trim()),
    );
    const test = testCase.expectScript ? SCRIPT_TESTS[testCase.expectScript] : null;
    const rank = titles.findIndex((t) => (test ? test.test(t) : t.includes(testCase.expect))) + 1;
    // "A Chinese query must not rank Japanese titles first": the first title
    // must carry no Kana.
    const kanaFirst = Boolean(testCase.rejectKanaFirst && titles[0] && SCRIPT_TESTS.kana.test(titles[0]));
    results.push({...testCase, rank, kanaFirst, top: titles[0] ?? '', total: titles.length});
  }
  console.log(`\n${holdout.file} (digest ${digest})`);
  for (const r of results) {
    const ok = r.rank > 0 && r.rank <= 10 && !r.kanaFirst;
    console.log(
      `${ok ? 'ok  ' : 'MISS'} ${r.q.padEnd(34)} → ${(r.expectScript ?? r.expect).padEnd(30)} ` +
        `${r.rank === 0 ? 'NOT FOUND' : `rank ${r.rank}`}${r.kanaFirst ? ', a Japanese title first' : ''}, ${r.total} results` +
        `${r.reach ? ` (${r.reach})` : ''}${r.rank === 0 && r.top ? ` — top was “${r.top}”` : ''}`,
    );
  }
  const topTen = results.filter((r) => r.rank > 0 && r.rank <= 10 && !r.kanaFirst).length;
  console.log(
    `${holdout.file} (non-gating): ${topTen}/${results.length} top ten. ` +
      `Predeclared target: >=${corpus.target.topTen}/${corpus.target.of}. Never tune against it.`,
  );
}
await aliasBrowser.close();
