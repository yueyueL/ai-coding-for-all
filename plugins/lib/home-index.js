// The homepage's "Browse the catalogue" index (src/pages/index.tsx), computed
// at build so the page types no number, no group name and no entry.
//
// WHAT IT HOLDS, per pillar: the manifest's own groups in the manifest's
// order, each with the number of rows the Landscape prints for it (the same
// sum, so ?pillar=…&group=… opens exactly that many), and up to eight Featured
// rows that have a logo, so the page shows real things. For People: how many
// people are on file, the four purposes /people filters by, and the first
// eight suggested starting points as /people introduces them.
//
// NOTHING HERE IS CHOSEN BY HAND. A Featured row is one an editor marked
// (`landmark`); which eight the homepage shows is a rule: one from each of the
// pillar's groups in turn, in the map's order, a logo once — so the row spans
// the pillar instead of showing one shelf, and two rows that share a maker's
// mark do not print it twice.
//
// It rides in landscape-summary.json (plugins/materials-index.js), a few KB
// the homepage imports; never the Landscape's own module.
//
// Pure, except readHomePeople, which asks the People page's own module.

'use strict';

const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {isLive} = require('./row-state');
const {entryAnchor} = require('./row-href');

/** How many logos (or faces) one column shows. */
const HOME_MARKS = 8;

/** Where a reader meets the row: its own page here, else its card on the page
 * that mounts its shelf, else its tile on the map — the rule of
 * plugins/lib/row-href.js, on a projected Landscape item. */
function entryHref(item, shelfKey, sectionPages) {
  const page = item.onSite?.[0]?.permalink;
  if (!item.external && page) return page;
  const section = sectionPages[shelfKey];
  if (section) return `${section}${entryAnchor('shelf', item.id)}`;
  return `/landscape?q=${encodeURIComponent(item.name)}${entryAnchor('landscape', item.id)}`;
}

/**
 * Up to `limit` of a pillar's Featured rows with a logo: one from each group
 * in turn (the manifest's group order, then the map's row order inside the
 * group), skipping a logo already taken.
 * @returns {{id: string, name: string, logo: string, href: string}[]}
 */
function featuredMarks(category, sectionPages, limit = HOME_MARKS) {
  const queues = (category.groups ?? []).map((group) =>
    (category.subcategories ?? [])
      .filter((shelf) => shelf.group === group.key)
      .flatMap((shelf) =>
        (shelf.items ?? [])
          .filter((item) => item.landmark && item.logo && isLive(item))
          .map((item) => ({id: item.id, name: item.name, logo: item.logo, href: entryHref(item, shelf.key, sectionPages)})),
      ),
  );
  const picked = [];
  const logos = new Set();
  while (picked.length < limit && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      if (picked.length >= limit) break;
      let next = queue.shift();
      while (next && logos.has(next.logo)) next = queue.shift();
      if (!next) continue;
      logos.add(next.logo);
      picked.push(next);
    }
  }
  return picked;
}

/**
 * @param landscape     the projected Landscape (plugins/materials-index.js):
 *                      live rows only, each category with its `groups`
 * @param sectionPages  {shelfKey: permalink}
 * @returns {{key: string, label: string, count: number, live: number,
 *   groups: {key: string, label: string, count: number}[],
 *   featured: {id: string, name: string, logo: string, href: string}[]}[]}
 */
function homePillars(landscape, sectionPages) {
  return (landscape.categories ?? []).map((category) => {
    const shelves = category.subcategories ?? [];
    const size = (list) => list.reduce((sum, shelf) => sum + (shelf.items ?? []).length, 0);
    return {
      key: category.key,
      label: category.label,
      // The Landscape's own sums (CONTENTS in src/pages/landscape.tsx).
      count: size(shelves),
      // What can be opened today: the rows /learning counts for Resources
      // ("1,987 things to learn from"), leaving out the ones whose thing was
      // withdrawn (lifecycle "retired"), which the Landscape still draws.
      live: shelves.reduce((sum, shelf) => sum + (shelf.items ?? []).filter((item) => isLive(item)).length, 0),
      groups: (category.groups ?? []).map((group) => ({
        key: group.key,
        label: group.label,
        count: size(shelves.filter((shelf) => shelf.group === group.key)),
      })),
      featured: featuredMarks(category, sectionPages),
    };
  });
}

/** A shelf the People column links by name, with its size and the page that
 * mounts it. Null when the shelf or its page is gone, so the homepage drops
 * the link instead of printing one that 404s. */
function shelfDoor(landscape, sectionPages, shelfKey) {
  for (const category of landscape.categories ?? []) {
    const shelf = (category.subcategories ?? []).find((entry) => entry.key === shelfKey);
    if (shelf && sectionPages[shelfKey]) return {label: shelf.label, count: (shelf.items ?? []).length, href: sectionPages[shelfKey]};
  }
  return null;
}

/**
 * The People column, from the People page's own module
 * (src/lib/peopleFilter.ts, under Node's type stripping, as
 * plugins/lib/explore-vocab.js reads it): how many people, the purposes
 * /people filters by (?purpose=<key>) with each one's size, and the first
 * `limit` suggested starting points in the order /people introduces them
 * (its lanes in order, a lane's people by name), each with the face the page
 * draws: their reviewed avatar, or their monogram and hue.
 * @returns {{count: number,
 *   purposes: {key: string, label: string, count: number}[],
 *   faces: {id: string, name: string, src?: string, initials: string, hue: number}[]}}
 */
function readHomePeople(siteDir, limit = HOME_MARKS) {
  const source = `
    import {pathToFileURL} from 'node:url';
    import fs from 'node:fs';
    const lib = await import(pathToFileURL(${JSON.stringify(path.join(siteDir, 'src', 'lib', 'peopleFilter.ts'))}).href);
    const {people} = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(siteDir, 'data', 'people.json'))}, 'utf8'));
    const faces = [];
    const seen = new Set();
    for (const lane of lib.startingPoints(people)) {
      for (const person of lane.people) {
        if (faces.length >= ${Number(limit)} || seen.has(person.id)) continue;
        seen.add(person.id);
        const mark = lib.personMark(person);
        faces.push({
          id: person.id,
          name: person.name,
          ...(mark.kind === 'image' ? {src: mark.src} : {}),
          initials: mark.initials,
          hue: mark.hue,
        });
      }
    }
    process.stdout.write(JSON.stringify({
      count: people.length,
      purposes: Object.entries(lib.PURPOSE_LABELS).map(([key, label]) => ({
        key,
        label,
        count: people.filter((person) => person.purpose === key).length,
      })),
      faces,
    }));
  `;
  const out = execFileSync(
    process.execPath,
    [
      '--experimental-strip-types',
      '--disable-warning=ExperimentalWarning',
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
      '--input-type=module',
      '-e',
      source,
    ],
    {cwd: siteDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']},
  );
  return JSON.parse(out);
}

module.exports = {HOME_MARKS, entryHref, featuredMarks, homePillars, shelfDoor, readHomePeople};
