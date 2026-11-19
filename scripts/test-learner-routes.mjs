// CHECK 1 — execute the 105-case learner-decision corpus against the BUILT site.
//
// scripts/fixtures/learner-decisions.json has held 105 {id, persona, question,
// route, closure} cases since it was written, and the only navigation
// assertion anywhere in 6,700 lines of validation was:
//
//     if (fixture.maximumNavigations !== 2) {
//       report(fixturePath, 'maximumNavigations must remain 2');
//     }
//
// That asserts a number is written in a file. It never opened build/, never
// followed a link, and never measured a route — which is exactly how two
// one-navigation homepage routes were deleted with `npm run check` still
// green. This file measures instead.
//
// For each case it asserts, against the rendered HTML:
//   1. the route resolves to a real built page (not a 404, not a redirect stub)
//   2. any #anchor in the route exists in that page
//   3. the click distance from / — breadth-first over links inside <main> —
//      is within the case's declared tier budget
//      (curated <= 2, catalog <= 3; see scripts/fixtures/route-budget.json)
//   4. the five required cases are tiered curated and stay there
//
// It also reports, non-fatally, any catalog-tier case that now measures 2 or
// better, because the demotion list is meant to shrink.
//
// GATES. A failure here means a learner question the site claims to answer no
// longer reaches its answer.

import fs from 'node:fs';
import path from 'node:path';
import {
  loadSite,
  normalizeRoute,
  MISSING_BUILD_MESSAGE,
} from './lib/route-graph.mjs';

const projectRoot = process.cwd();
const buildRoot = path.join(projectRoot, 'build');
const decisionsPath = path.join(
  projectRoot,
  'scripts/fixtures/learner-decisions.json',
);
const budgetPath = path.join(projectRoot, 'scripts/fixtures/route-budget.json');

const errors = [];
const notes = [];

function report(message) {
  errors.push(message);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    report(`${path.relative(projectRoot, file)}: unreadable (${error.message})`);
    return null;
  }
}

// Docusaurus emits heading ids as `id="slug"` on the heading element itself.
// The built HTML is minified, so the attribute may be unquoted.
function hasAnchor(html, anchor) {
  const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`id=(?:"${escaped}"|'${escaped}'|${escaped})(?=[\\s>])`).test(
    html,
  );
}

const decisions = readJson(decisionsPath);
const budget = readJson(budgetPath);
const site = loadSite(buildRoot);

if (!site) {
  console.error(`Learner-route check failed: ${MISSING_BUILD_MESSAGE}`);
  process.exit(1);
}

if (!decisions || !budget) {
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

const cases = Array.isArray(decisions.cases) ? decisions.cases : [];
if (cases.length !== 105) {
  report(
    `scripts/fixtures/learner-decisions.json: expected 105 cases, found ${cases.length}`,
  );
}

const tiers = budget.tiers ?? {};
for (const [name, tier] of Object.entries(tiers)) {
  if (!Number.isInteger(tier?.maximumNavigations) || tier.maximumNavigations < 1) {
    report(`scripts/fixtures/route-budget.json: tier '${name}' needs an integer maximumNavigations`);
  }
  if (typeof tier?.meaning !== 'string' || tier.meaning.trim().length < 40) {
    report(
      `scripts/fixtures/route-budget.json: tier '${name}' needs a written meaning — a bare number is what this check exists to replace`,
    );
  }
}
if (
  Number.isInteger(tiers.curated?.maximumNavigations) &&
  Number.isInteger(tiers.catalog?.maximumNavigations) &&
  tiers.curated.maximumNavigations > tiers.catalog.maximumNavigations
) {
  report(
    'scripts/fixtures/route-budget.json: the curated budget must be tighter than the catalog budget',
  );
}

// The legacy field stays, but it now has to agree with the tier it names,
// so it can never again drift into being the only thing asserted.
if (decisions.maximumNavigations !== tiers.curated?.maximumNavigations) {
  report(
    `scripts/fixtures/learner-decisions.json: maximumNavigations (${decisions.maximumNavigations}) must equal the curated tier budget (${tiers.curated?.maximumNavigations}) in route-budget.json`,
  );
}

const caseTiers = budget.caseTiers ?? {};
const required = new Set(budget.requiredCuratedCaseIds ?? []);
for (const id of decisions.requiredCaseIds ?? []) {
  if (!required.has(id)) {
    report(
      `scripts/fixtures/route-budget.json: required case ${id} must be listed in requiredCuratedCaseIds`,
    );
  }
}
for (const id of required) {
  if (caseTiers[String(id)] !== 'curated') {
    report(
      `scripts/fixtures/route-budget.json: required case ${id} is tiered '${caseTiers[String(id)]}' — the five required questions may never be demoted to the catalog tail`,
    );
  }
}

const {dist, parent} = site.bfs('content');
const anyDist = site.bfs('any').dist;

let curatedCount = 0;
let catalogCount = 0;
const promotable = [];
const measured = new Map();

for (const entry of cases) {
  const id = entry.id;
  const tierName = caseTiers[String(id)];
  if (!tierName) {
    report(
      `scripts/fixtures/route-budget.json: case ${id} has no tier — every case must declare curated or catalog`,
    );
    continue;
  }
  const tier = tiers[tierName];
  if (!tier) {
    report(
      `scripts/fixtures/route-budget.json: case ${id} names unknown tier '${tierName}'`,
    );
    continue;
  }
  if (tierName === 'curated') {
    curatedCount += 1;
  } else {
    catalogCount += 1;
    const rationale = budget.catalogRationale?.[String(id)];
    if (typeof rationale !== 'string' || rationale.trim().length < 40) {
      report(
        `scripts/fixtures/route-budget.json: case ${id} sits in the catalog tail with no written rationale — demotion is a decision and must be argued in the fixture`,
      );
    }
  }

  const route = normalizeRoute(entry.route);
  const file = site.fileFor(route);
  if (!file) {
    report(
      `case ${id} ("${entry.question}") — route '${entry.route}' has no built page in build/`,
    );
    continue;
  }
  if (site.isRedirectStub(route)) {
    report(
      `case ${id} ("${entry.question}") — route '${entry.route}' builds to a redirect stub, not an answer page`,
    );
    continue;
  }
  const hash = String(entry.route).split('#')[1];
  if (hash && !hasAnchor(fs.readFileSync(file, 'utf8'), hash)) {
    report(
      `case ${id} ("${entry.question}") — route '${entry.route}' targets anchor '#${hash}', which the built page does not render`,
    );
  }

  const distance = dist.get(route);
  measured.set(id, distance);
  if (distance === undefined) {
    const viaChrome = anyDist.get(route);
    report(
      `case ${id} ("${entry.question}") — '${entry.route}' is unreachable from / through page content` +
        (viaChrome === undefined
          ? ' and through navbar/footer chrome too'
          : `; it is only reachable through navbar/footer chrome at ${viaChrome} click(s)`),
    );
    continue;
  }
  if (distance > tier.maximumNavigations) {
    const trail = site.pathTo(route, parent).join(' -> ');
    report(
      `case ${id} ("${entry.question}") — '${entry.route}' is ${distance} content clicks from /, over the ${tierName} budget of ${tier.maximumNavigations}. Measured path: ${trail}`,
    );
    continue;
  }
  if (tierName === 'catalog' && distance <= tiers.curated?.maximumNavigations) {
    promotable.push(id);
  }
}

const histogram = new Map();
for (const distance of measured.values()) {
  const key = distance === undefined ? 'unreachable' : String(distance);
  histogram.set(key, (histogram.get(key) ?? 0) + 1);
}
const histogramText = [...histogram.entries()]
  .sort((a, b) => (a[0] === 'unreachable' ? 1 : Number(a[0]) - Number(b[0])))
  .map(([key, count]) => `${key}: ${count}`)
  .join('  |  ');

notes.push(
  `${cases.length} learner cases executed against build/ — click distance ${histogramText}`,
);
notes.push(
  `tiers: ${curatedCount} curated (<=${tiers.curated?.maximumNavigations}) / ${catalogCount} catalog (<=${tiers.catalog?.maximumNavigations})`,
);
if (promotable.length > 0) {
  notes.push(
    `catalog case(s) ${promotable.join(', ')} now measure within the curated budget — promote them back in scripts/fixtures/route-budget.json`,
  );
}

for (const note of notes) {
  console.log(`learner routes — ${note}`);
}

if (errors.length > 0) {
  console.error(`Learner-route measurement failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    'Learner-route measurement passed: every one of the 105 corpus routes renders, resolves its anchor, and is reachable inside its declared navigation budget.',
  );
}
