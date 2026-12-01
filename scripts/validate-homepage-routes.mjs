// CHECK 2 — the canonical learner routes, executed against the BUILT homepage.
//
// The previous round's navigation benchmark scored 40/40 and was worthless
// within three commits, because it was written as prose. Every label it
// measured was deleted and nothing noticed. This reads build/index.html and
// asserts:
//
//   1. every row declared in scripts/fixtures/canonical-routes.json is rendered
//      inside <main>, with the expected VISIBLE TEXT and the expected href
//   2. the fixture's declared default route is the FIRST main-content link
//   3. each of the required learner questions is served by a named row,
//      and its destination closes within `maximumClicksFromRow` further
//      content clicks of that row
//   4. the homepage renders no undeclared internal main-content link
//
// Assertion 1 makes a wording change fail. Assertion 4 makes a silent addition
// fail. Together they mean the homepage can still change — it just cannot
// change without someone editing the fixture in the same commit.
//
// LINKS THE CATALOGUE CHOOSES (2026-11-11). The homepage shows real things:
// Featured logos, the catalogue's own groups, recent additions. Their names
// are the catalogue's and change with it, so a row for them declares `attr`
// (a data attribute those links carry) and `repeat` ({min, max}: how few and
// how many the page may hold) and matches every link with that mark. A row
// with `attr` matches only marked links, so a pattern cannot swallow a door
// it was not written for. A link drawn as a logo or a face has no text; it is
// read by its aria-label.
//
// GATES.

import fs from 'node:fs';
import path from 'node:path';
import {
  loadSite,
  anchors,
  normalizeRoute,
  MISSING_BUILD_MESSAGE,
} from './lib/route-graph.mjs';

const projectRoot = process.cwd();
const buildRoot = path.join(projectRoot, 'build');
const fixturePath = path.join(
  projectRoot,
  'scripts/fixtures/canonical-routes.json',
);

const errors = [];
const notes = [];

function report(message) {
  errors.push(message);
}

const site = loadSite(buildRoot);
if (!site) {
  console.error(`Homepage route check failed: ${MISSING_BUILD_MESSAGE}`);
  process.exit(1);
}

let fixture;
try {
  fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
} catch (error) {
  console.error(
    `Homepage route check failed: scripts/fixtures/canonical-routes.json is unreadable (${error.message})`,
  );
  process.exit(1);
}

const homepageFile = site.fileFor('/');
if (!homepageFile) {
  console.error('Homepage route check failed: build/index.html is missing.');
  process.exit(1);
}

const html = fs.readFileSync(homepageFile, 'utf8');
const main = site.mainFragment(html);
if (!main) {
  console.error(
    'Homepage route check failed: build/index.html renders no <main> element.',
  );
  process.exit(1);
}

// Internal, route-bearing anchors only. Same-page fragment links (the skip
// link) and external links are not routes and are not the subject here.
const rendered = anchors(main)
  .filter((anchor) => anchor.href && anchor.href.startsWith(site.basePath))
  .map((anchor) => ({
    href: normalizeRoute(anchor.href.slice(site.basePath.length) || '/'),
    // A logo or a face is named by its aria-label.
    text: anchor.text || anchor.label,
    attrs: anchor.attrs,
  }));

const rows = Array.isArray(fixture.rows) ? fixture.rows : [];
if (rows.length === 0) {
  report('scripts/fixtures/canonical-routes.json declares no rows');
}

const matchedIndexes = new Set();
const rowsById = new Map();

for (const row of rows) {
  rowsById.set(row.id, row);
  if (typeof row.role !== 'string' || row.role.trim().length < 20) {
    report(
      `row '${row.id}' needs a written role — an href with no stated purpose is what lets a route be deleted unnoticed`,
    );
  }
  let pattern;
  try {
    pattern = new RegExp(row.text);
  } catch (error) {
    report(`row '${row.id}' has an invalid text pattern: ${error.message}`);
    continue;
  }
  // A row whose destination is one of several pages (an index group's door
  // opens /landscape or /people) declares `hrefPattern`, a regular
  // expression over the normalized route, instead of a fixed `href`.
  let hrefMatches;
  if (typeof row.hrefPattern === 'string') {
    let hrefPattern;
    try {
      hrefPattern = new RegExp(row.hrefPattern);
    } catch (error) {
      report(`row '${row.id}' has an invalid hrefPattern: ${error.message}`);
      continue;
    }
    hrefMatches = (href) => hrefPattern.test(href);
  } else if (typeof row.href === 'string') {
    hrefMatches = (href) => href === normalizeRoute(row.href);
  } else {
    report(`row '${row.id}' declares neither href nor hrefPattern`);
    continue;
  }
  // A row with `attr` reads only links that carry that data attribute.
  const marked = (anchor) => typeof row.attr !== 'string' || anchor.attrs.includes(row.attr.toLowerCase());
  if (row.repeat !== undefined) {
    const {min, max} = row.repeat ?? {};
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min || typeof row.attr !== 'string') {
      report(`row '${row.id}' declares repeat, which needs an attr and whole numbers {min, max} with 0 <= min <= max`);
      continue;
    }
    const found = [];
    rendered.forEach((anchor, position) => {
      if (found.length < max && !matchedIndexes.has(position) && marked(anchor) && hrefMatches(anchor.href) && pattern.test(anchor.text)) {
        found.push(position);
      }
    });
    for (const position of found) matchedIndexes.add(position);
    if (found.length < min) {
      report(
        `canonical row '${row.id}' matched ${found.length} link(s) marked ${row.attr}; it declares at least ${min}. The homepage no longer shows them, or their mark, wording or destination moved.`,
      );
    }
    row.renderedIndex = found[0];
    row.renderedCount = found.length;
    continue;
  }
  const index = rendered.findIndex(
    (anchor, position) =>
      !matchedIndexes.has(position) &&
      marked(anchor) &&
      hrefMatches(anchor.href) &&
      pattern.test(anchor.text),
  );
  if (index === -1) {
    const where = row.href ?? `/${row.hrefPattern}/`;
    const sameHref = rendered.filter((anchor) => hrefMatches(anchor.href));
    const sameText = rendered.filter((anchor) => pattern.test(anchor.text));
    let diagnosis;
    if (sameHref.length > 0) {
      diagnosis = `the homepage links '${where}' but its visible text is now ${sameHref
        .map((anchor) => JSON.stringify(anchor.text))
        .join(', ')}, which does not match /${row.text}/`;
    } else if (sameText.length > 0) {
      diagnosis = `the homepage still renders text matching /${row.text}/ but it now points at ${sameText
        .map((anchor) => anchor.href)
        .join(', ')} instead of '${where}'`;
    } else {
      diagnosis = `the homepage renders neither '${where}' nor any text matching /${row.text}/ — this row has been deleted`;
    }
    report(`canonical row '${row.id}' is gone: ${diagnosis}`);
    continue;
  }
  matchedIndexes.add(index);
  row.renderedIndex = index;
}

// The default route has to look like the default. The identity lives in the
// fixture so a deliberate product-direction change updates the executable
// contract rather than requiring a validator rewrite.
const defaultRouteId = fixture.defaultRouteId;
if (typeof defaultRouteId !== 'string' || defaultRouteId.length === 0) {
  report('scripts/fixtures/canonical-routes.json declares no defaultRouteId');
} else {
  const defaultRoute = rowsById.get(defaultRouteId);
  if (!defaultRoute) {
    report(
      `defaultRouteId '${defaultRouteId}' does not name a declared homepage row`,
    );
  } else if (
    defaultRoute.renderedIndex !== undefined &&
    defaultRoute.renderedIndex !== 0
  ) {
    report(
      `the '${defaultRouteId}' row is main-content link #${defaultRoute.renderedIndex + 1} on the homepage; the declared default must be the first thing offered`,
    );
  }
}

const undeclared = rendered.filter((_, index) => !matchedIndexes.has(index));
for (const anchor of undeclared) {
  report(
    `undeclared homepage link ${JSON.stringify(anchor.text)} -> '${anchor.href}'. Add it to scripts/fixtures/canonical-routes.json with a role, or remove it: an unrecorded homepage door is exactly how branching grew unnoticed.`,
  );
}

// Each required question must actually close from the row that claims it.
const budget = Number.isInteger(fixture.maximumClicksFromRow)
  ? fixture.maximumClicksFromRow
  : 1;

function distanceFrom(start, target) {
  const startRoute = normalizeRoute(start);
  const targetRoute = normalizeRoute(target);
  if (startRoute === targetRoute) {
    return 0;
  }
  const seen = new Set([startRoute]);
  let frontier = [startRoute];
  for (let depth = 1; depth <= budget; depth += 1) {
    const next = [];
    for (const route of frontier) {
      for (const link of site.linksOf(route).main) {
        if (seen.has(link)) {
          continue;
        }
        if (link === targetRoute) {
          return depth;
        }
        seen.add(link);
        next.push(link);
      }
    }
    frontier = next;
  }
  return null;
}

for (const question of fixture.requiredQuestions ?? []) {
  const row = rowsById.get(question.entryRowId);
  if (!row) {
    report(
      `required question ${question.caseId} names entry row '${question.entryRowId}', which is not declared`,
    );
    continue;
  }
  if (row.renderedIndex === undefined) {
    // Already reported as a missing row; do not double-count.
    continue;
  }
  const target = normalizeRoute(question.destination);
  if (!site.fileFor(target)) {
    report(
      `required question ${question.caseId} ("${question.question}") points at '${question.destination}', which has no built page`,
    );
    continue;
  }
  const distance = distanceFrom(row.href, target);
  if (distance === null) {
    report(
      `required question ${question.caseId} ("${question.question}") does not close: '${question.destination}' is not within ${budget} content click(s) of the homepage row '${row.id}' (${row.href}). The homepage label promises an answer the route does not reach.`,
    );
  }
}

notes.push(
  `${rendered.length} internal main-content links on the built homepage; ${matchedIndexes.size} matched declared canonical rows`,
);
notes.push(
  `${(fixture.requiredQuestions ?? []).length} required learner questions checked against the rendered labels, not against prose`,
);

for (const note of notes) {
  console.log(`homepage routes — ${note}`);
}

if (errors.length > 0) {
  console.error(`Homepage route validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    'Homepage route validation passed: every canonical row renders with its expected label and destination, and every required question closes from the row that claims it.',
  );
}
