// View 'guides': one area guide per topic, at /explore/<topic>.
//
// Since 2026-10-17 each guide is one plain chapter, phone first: what the
// area is and why it matters to you, then "Start here" (its ordered route)
// and "Do this first" (one activity, with the time, device, cost and account
// its own page states) before anything else; then, where the Hub's own route
// lays the system out as a line, how it works; the tools people use, by job,
// with their logos and cost labels; how to learn it, free first, by level;
// the words you will meet; people to follow, with their faces; ways in;
// how it connects to its neighbors, one sentence each; and a next stop.
// Every section is open and every list shows its first few, the rest behind
// "Show all N"; no heading carries a number, and every selection rule sits
// once in "How we chose". (From 2026-09-29 to 2026-10-16 the guide was
// eleven folded steps, each headed by a count, which a phone read as "a
// blind accordion of counts".)
//
// Projection: plugins/lib/explore-guides.js (and the pipeline strip,
// plugins/lib/explore-guides-pipeline.js); component:
// src/components/ExploreGuides; checks: scripts/explore-tests/guides.mjs.
//
// Three authored sections, each its own file: areaGuides (key words, the
// skills a person kept, the page that says which kind of tool is which),
// pipelines (the RAG pipeline strip, adopted on 2026-09-29 from the
// /explore/how-it-fits view the 20-route decision removed) and areaChapters
// (below).

const {projectAreaGuide, areaGuidesProblems, deriveAreaGuides, SECTION} = require('../lib/explore-guides.js');
const {areaGuidePath} = require('../lib/explore-paths.js');
const {locatorOf} = require('./_field.js');
const {
  SECTION: PIPELINES,
  pipelinesProblems,
  derivePipelines,
  pipelineDocPages,
} = require('../lib/explore-guides-pipeline.js');
const {SECTION: CHAPTERS, areaChaptersProblems, deriveAreaChapters, chapterDocPages} = require('../lib/explore-chapters.js');

module.exports = {
  id: 'guides',
  component: '@site/src/components/ExploreGuides',
  routes: (model) =>
    model.topicKeys.map((key) => ({
      path: areaGuidePath(key),
      module: `explore-topic-${key}.json`,
      link: {area: key},
    })),
  // `locator`: the field map drawn small in the guide's header, with this
  // area and its lines marked (_field.js), the hand-over back to /explore.
  project: (model, {route, exploreLinks}) => ({
    ...projectAreaGuide(model, route.link.area, model.sections, exploreLinks),
    locator: locatorOf(model, route.link.area),
  }),
  maxGzipKiB: 20,
  sitemap: {
    since: '2026-09-29',
    routes: 18,
    reason:
      'One area guide per topic (18): what the area is and why it matters, where to start and one thing to do first, the tools people use with their cost, how to learn it, people to follow, ways in and how it connects to its neighbors, on a single server-rendered page, replacing five or six pages and eight to ten clicks for "I keep hearing RAG".',
  },
  // No footer door (2026-09-29): each guide's doors are its tile on /explore
  // (exploreLinks.area) and the connections listed there, the other guides'
  // "How it connects" and "A good next stop", and the security board's links.
  // Every guide, since 2026-09-29 (the 20-route decision): the browser suite
  // drives all eighteen, not the five the reader tasks were judged on, so a
  // thin area's page is held to hydration, no-JS, heading order, a clean
  // console in both themes and no overflow at 360px like the richest one.
  // minChars: the floor of main-content text painted without JavaScript at
  // the suite's desktop viewport, where every step is shown in full; the
  // thinnest guide painted 6,969 characters when this was set.
  e2e: ({topicKeys}) => topicKeys.map((key) => ({path: areaGuidePath(key), name: `the ${key} area guide`, minChars: 2500})),
  // Since 2026-10-17, a third section: areaChapters (each area's gist, why
  // it matters, one thing to do first and a next stop, and one sentence per
  // pair of areas on how they connect). The landing reads it too
  // (model.sections.areaChapters): its tiles print the gists and light the
  // connections; a build without this view leaves the landing its meanings.
  registry: [
    {section: SECTION, check: areaGuidesProblems, derive: deriveAreaGuides},
    {section: PIPELINES, check: pipelinesProblems, derive: derivePipelines},
    {section: CHAPTERS, check: areaChaptersProblems, derive: deriveAreaChapters},
  ],
  // Read at build (a list of sections: docPages gets {name: data}): the
  // pipeline figures' pages (their line of stages and headings), and each
  // chapter's activity pages (their fact lines) and sourced headings.
  docPages: (data) => [...new Set([...pipelineDocPages(data?.[PIPELINES]), ...chapterDocPages(data?.[CHAPTERS])])],
};
