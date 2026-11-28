// Post-deployment smoke check: does the PUBLIC site serve the revision we just
// built, and do its load-bearing routes actually work?
//
// WHY THIS EXISTS. Every gate in this repo runs before the artifact is
// uploaded. Nothing ran after it was published, so "CI passed" and "the site is
// correct" were separate claims with nothing joining them. On 2026-09-13 main
// was one merge ahead of the live site and the only way to notice was to fetch
// /landscape and grep it for a date a recent commit had changed.
//
// WHAT IT ASSERTS, in order of how badly a failure would matter:
//
//   1. IDENTITY. /build-info.json reports the SHA we expect. This is the whole
//      point: without it every check below could pass against last week's site.
//   2. THE THREE MAPS RESOLVE. /landscape, /learning and /people are the
//      product; a 404 here is total failure and has happened.
//   3. THE CATALOGUE IS REALLY IN THE HTML. A server-rendered entry count, not
//      just a 200 — an empty shell returns 200 perfectly well.
//   4. THE NO-JAVASCRIPT CONTRACT. A person card must carry its `publishes`
//      sentence and the evidence appendix must exist. This contract has been
//      broken once by an optimisation that every static gate passed.
//
// It does NOT try to be the browser suite. Everything here is fetchable with
// curl, because a smoke check that needs a browser is one that gets skipped.
//
// Usage:
//   node scripts/smoke-deployment.mjs --sha=<sha>  (public HTTPS site)
//   node scripts/smoke-deployment.mjs --base=http://127.0.0.1:4000  (local)
// --sha defaults to GITHUB_SHA, then to git HEAD; pass --sha=skip to check
// only the routes (useful against a local build whose SHA is uninteresting).

import {execFileSync} from 'node:child_process';

const SITE_ORIGIN = 'https://aicodingforall.org';
const args = new Map(
  process.argv.slice(2).map((a) => {
    const i = a.indexOf('=');
    return i === -1 ? [a.replace(/^--/, ''), ''] : [a.slice(2, i), a.slice(i + 1)];
  }),
);

const base = (args.get('base') ?? SITE_ORIGIN).replace(/\/+$/, '');
if (!base) {
  console.error('smoke: --base needs a URL');
  process.exit(2);
}

function localSha() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

const wantSha = args.has('sha') ? args.get('sha') : localSha();
// Pages serves the previous build until the new one propagates, so identity is
// retried. Everything else is checked once, after identity settles.
const attempts = Number(args.get('attempts') ?? 10);
const waitMs = Number(args.get('wait') ?? 20_000);

const failures = [];
const notes = [];

async function get(pathname) {
  const url = `${base}${pathname}`;
  const response = await fetch(url, {redirect: 'follow'});
  if (base === SITE_ORIGIN && new URL(response.url).origin !== SITE_ORIGIN) {
    throw new Error(`request redirected to ${response.url}`);
  }
  const body = await response.text();
  return {url, status: response.status, body};
}

function check(condition, message) {
  if (!condition) failures.push(message);
  return condition;
}

async function waitForRevision() {
  if (wantSha === 'skip' || !wantSha) {
    notes.push('identity: not checked (no --sha given and no git/GITHUB_SHA)');
    return true;
  }
  const short = wantSha.slice(0, 7);
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let info = null;
    let saw = 'no readable build-info.json';
    try {
      const res = await get('/build-info.json');
      if (res.status === 200) info = JSON.parse(res.body);
      else saw = `HTTP ${res.status} at /build-info.json`;
    } catch (error) {
      saw = error.cause?.message ?? error.message;
    }
    if (info && (info.sha === wantSha || info.shortSha === short)) {
      notes.push(
        `identity: live site reports ${info.shortSha} (${info.ref}), built ${info.builtAt}`,
      );
      return true;
    }
    if (info) saw = `${info.shortSha} built ${info.builtAt}`;
    if (attempt === attempts) {
      failures.push(
        `identity: after ${attempts} attempts the live site still reports ${saw}, ` +
          `expected ${short}. The deployment did not land, or it published a different revision.`,
      );
      return false;
    }
    console.log(`  waiting for ${short} — saw ${saw} (attempt ${attempt}/${attempts})`);
    await new Promise((resolve) => {
      setTimeout(resolve, waitMs);
    });
  }
  return false;
}

const revisionOk = await waitForRevision();

// The three maps, plus the routes whose absence would be silent.
const routes = [
  {path: '/', name: 'homepage'},
  {path: '/landscape', name: 'Landscape'},
  {path: '/learning', name: 'Learning'},
  {path: '/people', name: 'People'},
  {path: '/people/evidence/', name: 'People evidence appendix'},
  {path: '/search', name: 'search page'},
];

for (const route of routes) {
  let res;
  try {
    res = await get(route.path);
  } catch (error) {
    failures.push(`${route.name} (${route.path}): request failed — ${error.message}`);
    continue;
  }
  if (!check(res.status === 200, `${route.name} (${route.path}): HTTP ${res.status}, expected 200`)) {
    continue;
  }

  // A 200 proves routing, never content. Each map is asked for the thing that
  // would be missing if its data failed to ship.
  if (route.path === '/landscape') {
    const entries = (res.body.match(/data-landscape-id=/g) ?? []).length;
    check(
      entries > 1000,
      `Landscape server-rendered only ${entries} entries — the catalogue did not ship`,
    );
    notes.push(`Landscape: ${entries} entries server-rendered`);
  }
  if (route.path === '/people') {
    // The no-JS contract: the card itself carries what the person publishes.
    const publishes = (res.body.match(/publishes_/g) ?? []).length;
    check(publishes > 100, `People rendered ${publishes} publishes elements — the no-JS contract is broken`);
    notes.push(`People: ${publishes} publishes elements server-rendered`);
  }
  if (route.path === '/learning') {
    check(
      /routeChip/.test(res.body),
      'Learning served no starting-point chips — its routes did not render',
    );
  }
  if (route.path === '/people/evidence/') {
    // Not /<section id=/ — the appendix writes <section class="person" id="…">,
    // and the tighter pattern reported zero against a perfectly good page.
    const sections = (res.body.match(/<section\b[^>]*\sid=/g) ?? []).length;
    check(sections > 100, `evidence appendix has ${sections} sections — too few to be complete`);
  }
}

for (const note of notes) console.log(`  ${note}`);

if (failures.length > 0) {
  console.error(`\nDeployment smoke check FAILED (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `\nDeployment smoke check passed against ${base}${revisionOk ? '' : ' (identity unverified)'}.`,
);
