// Shared by the build and the browser (2026-10-27): where a discovery word
// sits on the field map. The leading `_` keeps this file out of the view
// loader (plugins/explore-pages.js), as _field.js.
//
// Refined the same day (craft round 1, notes/explore-critique.md 1–3): a word
// sits only where a record or an editor says it does, never where the areas
// of the rows a page or a list links happen to fall. The build reads, for
// each word, what the site already states (outline.js, `placesOf`):
//
//   part     the area's own word; a catalogue entry's first topic (the area
//            its card says it is part of); the glossary term an area is named
//            for (areaMeanings.json);
//   guide    an area's guide names it: one of its "Key words"
//            (areaGuides.json keyTerms, judged by a person), its "Hub page"
//            (src/lib/topicRoutes.ts, which that page links back from), its
//            first activity or the page its one line cites (areaChapters.json),
//            the page that tells its kinds of tool apart (partsGuide), or the
//            security board of the security area;
//   also     a catalogue entry's other topics: with `part`, exactly the
//            chips its tool page shows in its About rail;
//   related  the owner's own word list relates it to an area's word
//            (design/explore/explore-words.yml, either way round); a person's
//            recorded topics; and, for a glossary term nothing above places,
//            the one area its card names (the area of the catalogue entries
//            that mention it).
//
// A page's or a list's computed "Related areas" stays on its card, as text;
// it never lights the map and never makes a word one area's word.
//
// The build ships each placed word's places in the index (`areas`, an object
// of these four lists, an area in one only, the strongest). A word the build
// did not place (a catalogue entry without a tool page of its own, an access
// route) is read here from its panel: its "Part of" area only, which is its
// catalogue entry's first topic.
'use strict';

/** The ways a word sits in an area, strongest first.
 * @type {Array<'part' | 'guide' | 'also' | 'related'>} */
const WAYS = ['part', 'guide', 'also', 'related'];

/** How the page says each way: one area, then several. */
const WAY_WORDS = {
  part: ['part of', 'part of'],
  guide: ['in the guide to', 'in the guides to'],
  also: ['also in', 'also in'],
  related: ['related to', 'related to'],
};

const empty = () => ({part: [], guide: [], also: [], related: []});

/**
 * Four lists from whatever was given, each area once, in the strongest way.
 * @param {Partial<Record<'part' | 'guide' | 'also' | 'related', string[]>> | null | undefined} places
 * @returns {{part: string[], guide: string[], also: string[], related: string[]}}
 */
function normalise(places) {
  const out = empty();
  const seen = new Set();
  for (const way of WAYS) {
    for (const key of places?.[way] ?? []) {
      if (typeof key !== 'string' || seen.has(key)) continue;
      seen.add(key);
      out[way].push(key);
    }
  }
  return out;
}

/**
 * Where a word sits on the map.
 * @param {string} id a discovery node id ('topic:rag-and-data', 'entry:chatgpt')
 * @param {{areas?: Partial<Record<'part' | 'guide' | 'also' | 'related', string[]>>} | null} [node]
 *   its index node, whose `areas` the build wrote, if any
 * @param {{groups?: Array<{type: string, items?: unknown[]}>} | null} [detail]
 *   its panel, for a word the build did not place
 * @returns {{part: string[], guide: string[], also: string[], related: string[]}}
 */
function wordPlaces(id, node = null, detail = null) {
  if (typeof id === 'string' && id.startsWith('topic:')) return {...empty(), part: [id.slice(6)]};
  if (node?.areas) return normalise(node.areas);
  const part = [];
  for (const group of detail?.groups ?? []) {
    if (group.type !== 'part-of') continue;
    for (const item of group.items ?? []) if (typeof item === 'string' && item.startsWith('topic:') && !part.includes(item.slice(6))) part.push(item.slice(6));
  }
  return {...empty(), part};
}

/**
 * Every area a word sits in, strongest first (a word's `data-areas`).
 * @param {Partial<Record<'part' | 'guide' | 'also' | 'related', string[]>> | null | undefined} places
 * @returns {string[]}
 */
function placedAreas(places) {
  return WAYS.flatMap((way) => places?.[way] ?? []);
}

/**
 * The ways that hold an area, in order, each with its words.
 * @param {Partial<Record<'part' | 'guide' | 'also' | 'related', string[]>>} places
 * @returns {Array<{way: 'part' | 'guide' | 'also' | 'related', keys: string[], words: string}>}
 */
function placedWays(places) {
  return WAYS.filter((way) => (places?.[way] ?? []).length > 0).map((way) => ({way, keys: places[way], words: WAY_WORDS[way][places[way].length > 1 ? 1 : 0]}));
}

module.exports = {WAYS, WAY_WORDS, wordPlaces, placedAreas, placedWays, normalise};
