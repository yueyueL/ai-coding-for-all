// What each search result IS, decided at build time and stored beside it.
//
// WHY (visitor journeys and the home/nav critic, 2026-11-11): every
// suggestion looked the same — one document glyph and a shelf name in small
// grey — so a reader could not tell a tool from a course, a programme or a
// person without knowing the site's shelf names. The kind was already known
// here, per record; the browser was never told.
//
// WHAT IS STORED, display only (buildIndex indexes the field `t` alone, so
// none of this is searchable or moves a ranking):
//   k  the kind, one letter (KIND_CODES below), on every page-title record;
//   l  for a catalogue row, its one quiet fact: the cost word and, for a
//      learning resource not in English, its language ("Spanish · Paid");
//   d  for a person, their role, cut to ~80 characters (pages already carry
//      their description in `d`).
// A catalogue row's summary is NOT stored: measured 2026-11-11 it adds
// 77 KiB gzip at 60 characters to the first-stage download (+13%), for
// every reader's first search; the shelf name and the fact cost about 6 KiB.
//
// Mechanical derivations from data/landscape.json, data/people.json and the
// URL, like the catalogue and people records themselves: nothing written by
// hand, nothing to tune.

const path = require('node:path');
const fs = require('node:fs');
const {COST_WORDS} = require('./dated-windows');

/** One letter per kind; src/lib/searchKinds.ts holds the words and glyphs. */
const KIND_CODES = Object.freeze({
  tool: 't',
  course: 'c',
  resource: 'r',
  opportunity: 'o',
  community: 'm',
  person: 'p',
  organization: 'z',
  guide: 'g',
  page: 'a',
});

// A shelf's rows are courses when the shelf holds whole courses or the
// platforms and classes that publish them; communities when it is a place to
// talk to people. Shelf keys are addresses that never change (AGENTS.md).
// The course shelves are the first tier of LADDER_KIND_TIERS in
// src/lib/learningFilter.ts too; scripts/test-search-kinds.mjs fails when
// the two lists part, or when a key here is not a shelf.
const COURSE_SHELVES = new Set(['courses-you-can-finish', 'learning-platforms', 'university-class-materials']);
const COMMUNITY_SHELVES = new Set(['forums-qa', 'communities-networks']);

function kindForRow(pillar, shelf) {
  if (COMMUNITY_SHELVES.has(shelf)) return KIND_CODES.community;
  if (pillar === 'tools') return KIND_CODES.tool;
  if (pillar === 'opportunities') return KIND_CODES.opportunity;
  return COURSE_SHELVES.has(shelf) ? KIND_CODES.course : KIND_CODES.resource;
}

/** The kind of a page this site writes, from its address alone. */
function kindForPath(route) {
  if (/^\/made-by\/[^/]+$/.test(route)) return KIND_CODES.organization;
  if (/^\/explore\/[^/]+$/.test(route)) return KIND_CODES.guide;
  if (route.startsWith('/docs/')) return KIND_CODES.guide;
  return KIND_CODES.page;
}

/** "Freemium", "Spanish", "Spanish · Paid": the fact a row's name needs.
 * Free is said for tools and offers (it answers the question), and left out
 * for learning resources, nearly all of which are free; unknown is never
 * said here (the row's own card says what is not recorded). */
function factForRow(pillar, item, languageNames) {
  const words = [];
  if (pillar === 'resources') {
    const codes = item.languageCodes ?? [];
    if (codes.length > 0 && !codes.includes('en')) {
      const name = languageNames[codes[0]] ?? languageNames[String(codes[0]).split('-')[0]];
      if (name) words.push(String(name).replace(/\s*\(.*\)\s*$/, ''));
    }
    if (item.cost && item.cost !== 'free' && item.cost !== 'unknown' && COST_WORDS[item.cost]) words.push(COST_WORDS[item.cost]);
  } else if (item.cost && item.cost !== 'unknown' && COST_WORDS[item.cost]) {
    words.push(COST_WORDS[item.cost]);
  }
  return words.join(' · ');
}

/** A person's role, cut at a word near 80 characters. */
function personLine(role) {
  const text = String(role ?? '').trim();
  if (text.length <= 80) return text;
  const cut = text.slice(0, 80);
  const space = cut.lastIndexOf(' ');
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,;:—-]+$/, '')}…`;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Everything the records need, read once: the docs pages that are catalogue
 * rows (a guide's permalink → its row's kind), and the language names.
 */
function searchKindContext(siteDir) {
  const landscape = readJson(path.join(siteDir, 'data', 'landscape.json'));
  const languageNames = readJson(path.join(siteDir, 'src', 'data', 'languageLabels.json'));
  const byPermalink = new Map();
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.permalink) byPermalink.set(item.permalink, kindForRow(category.key, sub.key));
      }
    }
  }
  return {byPermalink, languageNames};
}

/** The kind of a page-title record at `url` (base URL included). */
function kindForUrl(url, baseUrl, context) {
  const local = `/${url.slice(baseUrl.length).replace(/^\/+/, '')}`.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
  return context.byPermalink.get(local) ?? kindForPath(local);
}

module.exports = {KIND_CODES, COURSE_SHELVES, COMMUNITY_SHELVES, kindForRow, kindForPath, kindForUrl, factForRow, personLine, searchKindContext};
