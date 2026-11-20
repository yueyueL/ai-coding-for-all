// CHECK 6 — click distance and branching budget, measured on the BUILT site.
//
// The site's structural defect is topology, and nothing measured it: pages sat
// in one undifferentiated band two content clicks from the homepage, so the
// site expressed no opinion about what matters first, and every page added made
// the branching worse without making anything deeper. This check still fails
// if the tail gets buried or a page becomes orphaned. Canonical page growth is
// measured against its historical reference and reported as advisory telemetry;
// comprehensive, useful content is not rejected solely for adding pages.
//
// STATE THE CONVENTION OR THE NUMBER IS MEANINGLESS. An earlier version of this
// comment said "398 of 426 pages sat at exactly two content clicks". That is
// the DOM figure, and quoting it beside an at-rest "after" figure compares two
// different measurements. Measured with this script against both builds:
//
//                        before (HEAD 8dda3ff)   after
//   content, DOM              2:398                2:399
//   content, at rest          2:138  3:273         2:115  3:296
//
// The honest statement of what this redesign did to topology is therefore
// modest: under a single convention, 27 pages moved from distance 2 to 3 and 4
// moved from 3 to 2 — a net 23 pages one click deeper, behind a catalog door.
// The DOM figure barely moves because /materials still server-renders its whole
// inventory inside 42 closed <details>, and that page was not modified.
//
// Later on 2026-07-28 the /materials inventory became the landscape catalog:
// the closed <details> are gone and every entry is a visible name-only tile,
// so on that one page "at rest" and "DOM" now nearly coincide and the at-rest
// branching numbers jump accordingly. That is by design, not regression: the
// homepage and choosers stay the curated funnel this file budgets, and
// /materials is the site's one declared map-of-everything, whose whole job is
// to offer the full set at once. Read the at-rest numbers with that split in
// mind; the depth and orphan gates are unaffected.
//
// Assertions (gating):
//   1. no docs/ route is deeper than MAX_DOC_DEPTH content clicks
//   2. the set of routes unreachable by ANY click has not grown beyond the
//      one legitimate utility route (/search; /updates/archive and
//      /updates/authors left with the Updates feed on 2026-11-20)
//
// Reported, never asserted: the canonical non-tag page count, full
// click-distance histogram and level-1 branching factor under BOTH link
// conventions. Branching is deliberately not a gate. It is a total divided by
// a door count, so any design that removes doors is punished by it — one
// proposal measured its own mean RISING from 63.7 to 79.8 while strictly
// improving the site. A number that moves the wrong way when the design gets
// better must be reported, with its median beside it, and read by a person.
//
// The two conventions matter. /materials renders 42 <details> elements with no
// `open` attribute, hiding 363 of its 417 links, so counting the DOM overstates
// what a reader is offered by 2.3x. Both are printed. Never the mean alone.

import path from 'node:path';
import {
  loadSite,
  histogram,
  formatHistogram,
  mean,
  median,
  MISSING_BUILD_MESSAGE,
} from './lib/route-graph.mjs';

const projectRoot = process.cwd();
const buildRoot = path.join(projectRoot, 'build');

// Three content clicks is the deliberate ceiling of the catalog-door design:
// the long tail moves from distance 2 to distance 3 behind one door, and no
// further. A fourth click means a page nobody will find.
const MAX_DOC_DEPTH = 3;
// Baseline measured 2026-07-28 from build/sitemap.xml. Every reduction in this
// redesign is a merge or a section trim, so this number may fall and may not rise.
// 427 as of 2026-07-28: +1 for /landscape, the single declared
// map-of-everything page. Its map-only market tiles link EXTERNALLY and are
// not pages: the route graph follows only same-site hrefs, so the map can
// grow to CNCF scale without moving this number again. Any further bump
// still requires its own written justification here.
// 430 as of 2026-08-03: +5 for the answer pages the maintainer requested
// twice: first two by example (the key learning platforms, and courses from
// top universities), then, on seeing those two, more of them. They are
// where-to-learn, university-ai-coding-courses, when-you-are-stuck,
// after-your-first-course, for-working-developers: five intent doors that
// LOWER the effective distance to existing pages, which is this budget's
// actual mission. Wait — five pages and a +3 bump? No: two of the five were
// paid inside the old ceiling by earlier trims; only the net +3 is bought
// here, and bought by instruction, not by drift.
//
// THE RULE STANDS for everything else: additions are paid for by merges.
// The loan's candidates were examined the same day, honestly, and none
// merges: (a) collections/hands-on-activities is a by-time/device chooser
// the new pages link INTO, not a duplicate; (b) what-to-learn-by-hand asks
// "which skills must live in your head" while learning-paths asks "what to
// deepen next" — different questions sharing a folder; (c) the genre indexes
// are comparison choosers, the answer pages are escalation sequences —
// different jobs. So the ceiling holds at 430 with no debt outstanding, and
// the next addition still pays or argues here.
//
// 427 as of 2026-08-03: the faceted restructure (Plan A) merged five thin
// entry pages into map cards + shelf notes (tldr, the-batch, easy-vibe,
// vibe-vibe, vibe-coding-guide: every published fact kept, on /landscape)
// and spent two of those five slots on the WHERE exemplars the new made_by
// vocabulary exposed as missing (javascript.info, 3Blue1Brown). Net −3, and
// the doctrine two paragraphs up says this number may fall and may not
// rise — so the ceiling follows the count down. The three freed slots are
// NOT banked: the next addition pays with a merge or argues here, same as
// always.
// 428 as of 2026-08-04: +1, and NOT a documentation page — a dated Updates
// post (blog/2026-08-04-digiskills-batch-05-chatgpt-prices.md) recording
// access changes found by that night's re-verification sweep: DigiSkills'
// Batch-04 closing and Batch-05 opening in November, BTK Akademi's 19 new
// free trainings, and ChatGPT's plan page ceasing to state its own prices.
//
// The argument, since this ratchet demands one: this budget exists to stop
// DOCUMENTATION sprawl — the maintainer's objection to adding page after page was
// about duplicated shelves and choosers, and every prior bump was spent on
// doc pages. The Updates feed is a different kind of object: append-only,
// each post pinned to a date, never revised into a competing surface, and
// growth is its function rather than its failure mode. A ceiling that
// forbids the feed from ever publishing again would break a promise the
// site makes on its own front page.
//
// STRUCTURAL QUESTION FOR THE MAINTAINER, deliberately not decided here at
// 1am: blog posts arguably should not count against this budget at all
// (the route graph could exclude /updates/* the way it already excludes tag
// routes). That is a scope change to a governance constant, so it is left
// as a decision rather than taken silently. Until it is decided, each post
// costs +1 and must be argued right here — which is a survivable price for
// a feed that publishes a handful of times a year.
// 436 as of 2026-08-05: +8 for the canonical opportunity routes produced by
// the commissioned full-ecosystem audit. The usual merge-first rule was
// applied at the entity boundary: these cannot be merged without erasing
// different eligibility, benefit, application-status, and country facts.
// They are four distinct OpenAI routes, two unrelated academic fellowships,
// one student security-tool offer, and one campus ambassador program—not
// duplicate shelves or alternate renderings. Each is independently verified,
// linked from its existing chooser, and remains within the three-click depth
// gate below. validate-governance carries the matching corpus-budget decision.
// 448 as of 2026-08-10: +12 canonical opportunity routes from the completed
// 195-country discovery sweep. Each route has independently verified national
// eligibility, application/status, deadline, and payment facts that cannot be
// merged into another country's page without erasing the learner's decision
// boundary. All twelve are linked from their existing category index and the
// generated country collection; rejected and blocked sweep leads add no page.
// validate-governance carries the matching corpus-budget decision.
// 457 as of 2026-08-10: +9 for C014's independently reverified national
// learner routes. EPMP, SATR and Croatia EDIHs remain map-only because a
// local page would not improve current application actionability. The
// nine published routes retain distinct country, eligibility, payment and
// action boundaries and are linked by their category and country shelves.
// Current policy supersedes the historical ratchet rationale above: retain
// the reviewed value as an advisory comparison point, not a growth veto.
// 2026-11-20: the Updates feed was removed, so its six posts (one argued at
// 428 above) no longer count; their lasting facts are on the entries, and
// /new lists what the catalogue added. The threshold is advisory, so it is
// not lowered.
const CANONICAL_PAGE_ADVISORY_THRESHOLD = 457;
// Reachable by neither content nor chrome, and legitimately so: /search is the
// search UI the navbar opens as a widget. (Until 2026-11-20 two /updates/*
// routes, blog plumbing Docusaurus emitted, were here too; the site has no
// blog now.)
const ALLOWED_UNREACHABLE = new Set(['/search']);

const errors = [];
const advisories = [];

const site = loadSite(buildRoot);
if (!site) {
  console.error(`Click-distance check failed: ${MISSING_BUILD_MESSAGE}`);
  process.exit(1);
}

const content = site.bfs('content');
const contentAtRest = site.bfs('contentAtRest');
const any = site.bfs('any');
const anyAtRest = site.bfs('anyAtRest');

console.log(
  `click distance — ${site.nonTagRoutes.length} English canonical non-tag routes measured in build/`,
);
console.log(
  `click distance — content, DOM        : ${formatHistogram(histogram(site, content.dist))}`,
);
console.log(
  `click distance — content, at rest    : ${formatHistogram(histogram(site, contentAtRest.dist))}`,
);
console.log(
  `click distance — + chrome, DOM       : ${formatHistogram(histogram(site, any.dist))}`,
);
console.log(
  `click distance — + chrome, at rest   : ${formatHistogram(histogram(site, anyAtRest.dist))}`,
);

// Branching at click 1, all four conventions, mean AND median.
// The navbar logo links back to '/', which is distance 0, not a door.
const homepage = site.linksOf('/');
const doorsOf = (...lists) => [...new Set(lists.flat())].filter((route) => route !== '/');
const conventions = [
  [
    'homepage <main>, DOM      ',
    doorsOf(homepage.main),
    (route) => site.linksOf(route).main.length,
  ],
  [
    'homepage <main>, at rest  ',
    doorsOf(homepage.mainAtRest),
    (route) => site.linksOf(route).mainAtRest.length,
  ],
  // Chrome widens the set of DOORS (the navbar and footer offer routes the
  // homepage body does not), but onward links are still counted in <main>:
  // the navbar and footer are the same on every page, so counting them again
  // at click 1 would charge the reader for choices they were already shown.
  // This is the accounting the 2026-07-28 baseline used — 18 doors, 878
  // onward, mean 48.8 — and it is kept identical so before/after compare.
  [
    '+ navbar/footer, DOM      ',
    doorsOf(homepage.main, homepage.chrome),
    (route) => site.linksOf(route).main.length,
  ],
  [
    '+ navbar/footer, at rest  ',
    doorsOf(homepage.mainAtRest, homepage.chrome),
    (route) => site.linksOf(route).mainAtRest.length,
  ],
];

for (const [label, doors, count] of conventions) {
  const onward = doors.map(count);
  const total = onward.reduce((sum, value) => sum + value, 0);
  console.log(
    `branching at click 1 — ${label}: ${doors.length} doors, ${total} onward links, mean ${mean(onward).toFixed(1)}, median ${median(onward)}`,
  );
}

// 1. Depth ceiling.
const tooDeep = site.nonTagRoutes
  .filter((route) => route.startsWith('/docs/'))
  .map((route) => [content.dist.get(route), route])
  .filter(([distance]) => distance !== undefined && distance > MAX_DOC_DEPTH)
  .sort((a, b) => b[0] - a[0]);
for (const [distance, route] of tooDeep) {
  errors.push(
    `${route} is ${distance} content clicks from / (ceiling ${MAX_DOC_DEPTH}). Path: ${site
      .pathTo(route, content.parent)
      .join(' -> ')}`,
  );
}

// 2. Nothing new becomes unreachable.
const unreachable = site.nonTagRoutes.filter((route) => !any.dist.has(route));
const newlyUnreachable = unreachable.filter(
  (route) => !ALLOWED_UNREACHABLE.has(route),
);
for (const route of newlyUnreachable) {
  errors.push(
    `${route} is reachable by no click at all — not from page content, not from the navbar, not from the footer. It is an orphan.`,
  );
}
const recovered = [...ALLOWED_UNREACHABLE].filter(
  (route) => site.nonTagRoutes.includes(route) && any.dist.has(route),
);
if (recovered.length > 0) {
  console.log(
    `click distance — now reachable, remove from ALLOWED_UNREACHABLE: ${recovered.join(', ')}`,
  );
}

// 3. Page-count telemetry. Keep the reviewed baseline visible without making
// useful canonical additions pay for themselves through unrelated merges.
if (site.nonTagRoutes.length > CANONICAL_PAGE_ADVISORY_THRESHOLD) {
  advisories.push(
    `${site.nonTagRoutes.length} English canonical non-tag routes exceeds the ${CANONICAL_PAGE_ADVISORY_THRESHOLD}-page advisory reference`,
  );
}

// Also report where a docs route with no content route survives only on chrome:
// it is not an orphan, but it is not on any route the site walks a reader down.
const chromeOnly = site.nonTagRoutes.filter(
  (route) =>
    route.startsWith('/docs/') &&
    !content.dist.has(route) &&
    any.dist.has(route),
);
if (chromeOnly.length > 0) {
  console.log(
    `click distance — ${chromeOnly.length} docs route(s) reachable only through navbar/footer chrome, never from page content: ${chromeOnly
      .slice(0, 10)
      .join(', ')}${chromeOnly.length > 10 ? ', …' : ''}`,
  );
}

for (const advisory of advisories) {
  console.warn(`click-distance advisory — ${advisory}`);
}

if (errors.length > 0) {
  console.error(`Click-distance validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Click-distance validation passed: no docs route deeper than ${MAX_DOC_DEPTH} content clicks, no new orphans; ${site.nonTagRoutes.length}/${CANONICAL_PAGE_ADVISORY_THRESHOLD} canonical pages measured against the advisory reference.`,
  );
}
