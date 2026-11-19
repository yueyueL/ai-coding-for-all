// THE /explore WORDS — how a relation, a share and a count are said to a
// reader, written once for the build (the projections and the tests) and the
// page (the primitives in src/components/Explore import this file, as they
// import plugins/lib/row-state.js).
//
// PLAIN LANGUAGE. A reader of an area guide is a student, not a statistician.
// The model decides what is related with lift and z (plugins/lib/explore-
// model.js), and those numbers stay there: a page says the same thing in
// counts and shares — "155 entries are about both; 3 in 4 MCP & tool
// integration entries are also about AI agents; mostly tools and references
// used together". PLAIN_LANGUAGE_RULES are the words a page never prints
// (lift, "×" multipliers, chance, expected, z, within-pillar, "open to you",
// "people to follow"); scripts/test-explore.mjs holds every module, the
// primitives and the area meanings to them. The method belongs in a collapsed
// "How this page is made" (HowThisPageIsMade in src/components/Explore), in
// words too.
//
// PURE and BROWSER-SAFE: no require, no disk, no clock, no randomness, no
// locale. The sentence builders a page may call during render (formatCount,
// plural, countOf, relationDetail, apartDetail, peopleCountWords,
// noneMainlyWords, kindWords, mixWords) use no Math at all and only put together strings and numbers the
// module already holds, so the server HTML and the first client render agree
// (React #418). shareWords divides, so it runs at build, in the model: a
// module ships its phrase, never the division. Numbers are formatted by string
// (formatCount), never with Intl or toLocaleString.

'use strict';

// "No country limit", one test for every surface (the Navigator, the
// opportunity guides and here): plain string tests, no Intl or locale.
const {openToAnyone} = require('./access-countries');

/** "3705" → "3,705", by string, so every engine prints the same thing. The
 * one copy: src/components/Explore re-exports it.
 * @param {number} value
 * @returns {string} */
function formatCount(value) {
  const digits = String(value);
  const negative = digits.startsWith('-');
  const body = negative ? digits.slice(1) : digits;
  let out = '';
  for (let index = 0; index < body.length; index += 1) {
    const fromEnd = body.length - index;
    out += body[index];
    if (fromEnd > 1 && (fromEnd - 1) % 3 === 0) out += ',';
  }
  return negative ? `-${out}` : out;
}

/** The words for a count: `one` for exactly 1, else `many` — "1 part is",
 * "0 parts are", "4 parts are". THE singular/plural rule of every /explore
 * page and module (countOf is built on it); scripts/test-explore.mjs refuses
 * a component that keeps its own ("=== 1 ?") or prints a count before a
 * plural noun without it.
 * @param {number} count
 * @param {string} one
 * @param {string} many
 * @returns {string} */
function plural(count, one, many) {
  return count === 1 ? one : many;
}

/** "1 entry" / "12 entries", with the count formatted.
 * @param {number} count
 * @param {string} one
 * @param {string} many
 * @returns {string} */
function countOf(count, one, many) {
  return `${formatCount(count)} ${plural(count, one, many)}`;
}

/** The denominators a reader says a share with: "1 in 2", "2 in 3", "3 in 4",
 * "1 in 5", "3 in 10". Ties go to the smaller denominator. */
const SHARE_DENOMINATORS = [2, 3, 4, 5, 10];

/**
 * A share as a reader says it, from two whole numbers (never a float the
 * page recomputes): 155 of 206 → {phrase: '3 in 4', percent: 75}.
 *   0 of N              'none'
 *   under 1 in 10       'fewer than 1 in 10'
 *   N of N              'all'
 *   9 in 10 or more     'nearly all' (but not all)
 *   otherwise           the nearest n in d, d from SHARE_DENOMINATORS
 */
function shareWords(part, whole) {
  if (!Number.isInteger(part) || !Number.isInteger(whole) || part < 0 || whole <= 0 || part > whole) {
    throw new Error(`shareWords: needs whole numbers 0 <= part <= whole, whole > 0 (got ${part} of ${whole})`);
  }
  const percent = Math.round((100 * part) / whole);
  if (part === 0) return {phrase: 'none', percent: 0};
  if (part === whole) return {phrase: 'all', percent: 100};
  if (10 * part < whole) return {phrase: 'fewer than 1 in 10', percent};
  if (10 * part >= 9 * whole) return {phrase: 'nearly all', percent};
  // |n/d − part/whole| = |n·whole − d·part| / (d·whole); two candidates are
  // compared cross-multiplied, in whole numbers, and a tie keeps the earlier
  // (smaller) denominator.
  let best = null;
  for (const d of SHARE_DENOMINATORS) {
    for (let n = 1; n < d; n += 1) {
      const off = Math.abs(n * whole - d * part);
      if (!best || off * best.d < best.off * d) best = {n, d, off};
    }
  }
  return {phrase: `${best.n} in ${best.d}`, percent};
}

/** What the rows two areas share mostly are, by the model's edge kind
 * (EDGE_KINDS in plugins/lib/explore-model.js). */
const KIND_WORDS = {
  used: 'mostly tools and references used together',
  taught: 'mostly courses, books and talks that teach both',
  funded: 'mostly opportunities that fund or give access to both',
};
/** The same kinds as nouns, for a mix. */
const KIND_NOUNS = {used: 'tools and references', taught: 'courses and talks', funded: 'opportunities'};

/** "a mix, partly tools and references and partly courses and talks": the
 * kinds that hold at least 1 in 5 of the shared rows, largest first (the
 * model's edgeMix order). */
function mixWords(mix) {
  const nouns = (mix ?? []).map((kind) => KIND_NOUNS[kind]).filter(Boolean);
  if (nouns.length === 0) return 'a mix of tools, teaching and opportunities';
  if (nouns.length === 1) return `a mix, mostly ${nouns[0]}`;
  const partly = nouns.map((noun) => `partly ${noun}`);
  return `a mix, ${partly.slice(0, -1).join(', ')} and ${partly[partly.length - 1]}`;
}

/** What a relation's shared rows are, in words, or null when it has no tag. */
function kindWords(relation) {
  if (!relation?.tag) return null;
  if (relation.tag.kind === 'mixed') return mixWords(relation.tag.mix);
  return KIND_WORDS[relation.tag.kind] ?? null;
}

/**
 * One relation between two areas, in words, after the other area's name
 * (which a page renders as a link):
 *
 *   "155 entries are about both; 3 in 4 MCP & tool integration entries are
 *    also about AI agents; mostly tools and references used together"
 *
 * @param {{both: number, share: {of: string, about: string, phrase: string} | null, tag: {kind: string, mix: string[]} | null, guides: number}} relation
 *   relationBetween(model, key, other) from explore-model.js
 * @param {(topic: string) => string} labelOf  the area's name (TOPIC_LABELS)
 * @returns {string}
 */
function relationDetail(relation, labelOf) {
  const parts = [];
  if (relation.both > 0) parts.push(`${countOf(relation.both, 'entry is', 'entries are')} about both`);
  else parts.push('no entry is about both');
  const share = relation.share;
  if (share && relation.both > 0 && share.phrase !== 'none') {
    const of = labelOf(share.of);
    const about = labelOf(share.about);
    parts.push(
      share.phrase === 'all'
        ? `every ${of} entry is also about ${about}`
        : `${share.phrase} ${of} entries are also about ${about}`,
    );
  }
  const kind = kindWords(relation);
  if (kind) parts.push(kind);
  if (relation.guides > 0) {
    parts.push(`${countOf(relation.guides, 'of the Hub’s guides explains', 'of the Hub’s guides explain')} both`);
  }
  return parts.join('; ');
}

/**
 * The one kind of absence a page states: two areas the Hub's guides explain
 * together while few entries carry both tags (today, and only: Coding with AI
 * and AI safety & security). The note is what apartButExplained(model) in
 * explore-model.js returns; `note.security` is the side that is the Hub's
 * security area, when one is.
 *
 * On any page but the security area's own (from the other side):
 *   "Security still matters for Coding with AI: 5 of the Hub’s guides explain
 *    both, though only 44 entries are tagged with both, because the Hub files
 *    security tools and courses under an area of their own, AI safety &
 *    security."
 * On the security area's guide (from === note.security):
 *   "Coding with AI needs security too: 5 of the Hub’s guides explain both,
 *    though only 44 entries are tagged with both, because the Hub files
 *    security tools and courses here rather than under Coding with AI."
 * With no security side:
 *   "A and B are explained together in 3 of the Hub’s guides, though only 41
 *    entries are tagged with both."
 *
 * @param {{a: string, b: string, both: number, guides: number, security: string | null}} note
 *   one of apartButExplained(model)
 * @param {(topic: string) => string} labelOf  the area's name (TOPIC_LABELS)
 * @param {string | null} [from]  the area whose page this is (a, b, or null
 *   for a page about all areas, which speaks for the side that is not
 *   security)
 * @returns {string}
 */
function apartDetail(note, labelOf, from = null) {
  const guides = countOf(note.guides, 'of the Hub’s guides explains', 'of the Hub’s guides explain');
  const tagged = `though only ${countOf(note.both, 'entry is', 'entries are')} tagged with both`;
  if (!note.security) {
    return `${labelOf(note.a)} and ${labelOf(note.b)} are explained together in ${formatCount(note.guides)} of the Hub’s guides, ${tagged}.`;
  }
  const other = note.a === note.security ? note.b : note.a;
  if (from === note.security) {
    return (
      `${labelOf(other)} needs security too: ${guides} both, ${tagged}, because the Hub files security tools ` +
      `and courses here rather than under ${labelOf(other)}.`
    );
  }
  return (
    `Security still matters for ${labelOf(other)}: ${guides} both, ${tagged}, because the Hub files security ` +
    `tools and courses under an area of their own, ${labelOf(note.security)}.`
  );
}

/**
 * Words a reader-facing string may not contain. Each rule says what to write
 * instead. scripts/test-explore.mjs applies them to every string an explore
 * module ships (entry names and other catalogue text aside), to the area
 * meanings, and to the text of the shared primitives and the kept views.
 */
const PLAIN_LANGUAGE_RULES = [
  {id: 'lift', pattern: /\b[Ll]ift(?:s|ed)?\b|[a-z]Lift\b/, instead: 'say how many entries are about both, and what share of each area that is'},
  {id: 'multiplier', pattern: /\d(?:\.\d+)?\s?×/, instead: "no '1.9×' multipliers: say it as a share ('3 in 4') or a count"},
  {id: 'chance', pattern: /\bchance\b/i, instead: "no 'what chance would give' or 'x chance': say the counts"},
  {id: 'expected', pattern: /\bexpected\b/i, instead: "no 'expected' counts: say what the Hub holds"},
  {id: 'z', pattern: /\bz\s?(?:[≥≤<>=]|score)|\bz-score/i, instead: 'no z values: say it in words, or put the method in "How this page is made"'},
  {id: 'withinPillar', pattern: /within[ -]?pillar/i, instead: 'no within-pillar ratios'},
  {id: 'open-to-you', pattern: /open to you/i, instead: 'never say an opportunity is open to the reader: say what it names and that they must check'},
  // A COUNT of people is never "people to follow": a topic tag is not a
  // recommendation. Since 2026-10-17 the heading over the people a page names
  // WITH a reason someone wrote may say it (that is a recommendation, and the
  // owner's word for it); the number beside the People-map link still says
  // what it counts (peopleCountWords).
  {id: 'people-to-follow', pattern: /\d[\d,]*\s+people to follow|\b(?:all|every|the)\s+people to follow\b/i, instead: "a count of people is 'N people who cover <area>, in People to follow' (the page's name); the words 'people to follow' never stand for a count"},
];

/** The rules `text` breaks: [{id, match, instead}]; [] when it is plain. */
function plainLanguageProblems(text) {
  const out = [];
  for (const rule of PLAIN_LANGUAGE_RULES) {
    const match = String(text ?? '').match(rule.pattern);
    if (match) out.push({id: rule.id, match: match[0], instead: rule.instead});
  }
  return out;
}

/**
 * The one line a page says instead of naming entries that only touch an
 * area (learnRung's noneMainly, an evidence group's mainlyAbout): "No
 * newcomer entry is mainly about MCP & tool integration" — then, where there
 * is one, the link to all that touch it ("all 19 that touch it →").
 * @param {string} areaLabel  the area's name (TOPIC_LABELS)
 * @param {string | null} [what]  what kind of entry, lower case ("newcomer");
 *   null for any
 * @returns {string} */
function noneMainlyWords(areaLabel, what = null) {
  return `No ${what ? `${what} ` : ''}entry is mainly about ${areaLabel}`;
}

/** The label of the count link to /people?topic=: "539 people who cover
 * Coding with AI, on the People map" (never "people to follow": a topic is
 * what a person publishes about, not a recommendation). Until 2026-10-17 it
 * read "539 people tagged Coding with AI", and "tagged" is the catalog's
 * word, not a reader's.
 * @param {number} count
 * @param {string} areaLabel
 * @returns {string} */
function peopleCountWords(count, areaLabel) {
  return `${countOf(count, 'person', 'people')} who ${plural(count, 'covers', 'cover')} ${areaLabel}, in People to follow`;
}

/** Who may apply, in a reader's words, for each audience value an access
 * record may hold (plugins/lib/audience.js; 'anyone' is said apart). */
const AUDIENCE_WORDS = {
  students: 'students',
  'young-people': 'young people',
  'recent-graduates': 'recent graduates',
  educators: 'teachers',
  researchers: 'researchers',
  startups: 'startups',
  organisations: 'organizations',
  nonprofits: 'nonprofits',
  'oss-maintainers': 'open-source maintainers',
  'women-and-gender-minorities': 'women and gender minorities',
  'public-servants': 'public servants',
};
/** How many countries a line names before "and N more". */
const COUNTRIES_NAMED = 3;

/** "A", "A and B", "A, B and C". */
function andList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** How long the record's own words may run in one line of Ways in. */
const RECORD_WORDS_MAX = 110;

/** The first sentence of a record's own words, its quotation marks and
 * full stop dropped, cut at a word near RECORD_WORDS_MAX with an ellipsis —
 * or null when there are none. Not at a semicolon: "An email list; the
 * subscription form … has no country restriction" says who may join only
 * after it. By string alone, like everything here. */
function recordWords(text) {
  if (typeof text !== 'string') return null;
  const plain = text.replace(/\s+/g, ' ').trim();
  if (plain === '') return null;
  // A sentence ends at a full stop, a closing quote after it included
  // ('…the world." Entry runs…'), but not at initials or a common
  // abbreviation: "U.S. 501(c)(3) organisations" read "U.S" until
  // 2026-10-27 (the rule plugins/lib/explore-discovery.js oneSentence uses).
  let end = -1;
  for (const match of plain.matchAll(/\.["'”’]?(?:\s|$)/g)) {
    const before = plain.slice(0, match.index + 1);
    if (/(?:\b[A-Z]\.){2,}$|\b(?:e\.g|i\.e|etc|vs|approx)\.$/i.test(before)) continue;
    end = match.index;
    break;
  }
  let first = (end === -1 ? plain : plain.slice(0, end)).replace(/^["'“‘]+|["'”’]+$/g, '').trim();
  if (first.length > RECORD_WORDS_MAX) {
    const cut = first.slice(0, RECORD_WORDS_MAX - 1);
    const space = cut.lastIndexOf(' ');
    first = `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, '')}…`;
  }
  return first === '' ? null : first;
}

/**
 * "No status needed" — the Opportunities surface's word for a recorded
 * audience of `anyone` (src/components/OpportunityViews/parts.tsx whoToken):
 * no status gate, never a claim about place or age. Until 2026-11-12 this
 * said "Anyone can apply", which claimed more than the record holds (Google
 * AI Studio's record limits it to people 18 or older) and read differently
 * from the Navigator for the same record (final review). When the record's
 * region names a limit, the region's own words follow it: "No status needed
 * · Google-supported countries and territories". Bare only when the region says there is no country limit
 * (openToAnyone, plugins/lib/access-countries.js: "Global" as its scope, or
 * "worldwide") or records nothing. Until 2026-10-27 117 routes recorded the
 * audience "anyone" and no country list, and every one printed the bare
 * line; 91 of them do not say they are open everywhere, 23 name the limit
 * (Colab, Google AI Studio, Kaggle, OpenRouter, the Anthropic API…), and
 * /made-by/google told a reader "Anyone can apply" to Colab, whose record
 * says "Provider-supported jurisdictions" (round 3 editorial review, E3).
 * @param {string | null | undefined} region
 * @returns {string}
 */
function anyoneWords(region) {
  const where = openToAnyone({region}) ? null : recordWords(region);
  return where ? `No status needed · ${where}` : 'No status needed';
}

/**
 * Who can apply to an opportunity, from its own access record, in a few
 * plain words each: "No status needed", "For students and researchers",
 * "Only in: Kenya, Nigeria and Ghana" (three at most, then "and 19 more").
 * When the record's lists name neither, its own words say it: the first
 * sentence of its access region ("Professionals with disabilities"), else of
 * its first eligibility fact — and "Who can apply is not recorded" only when
 * it has none of these. Never that a program is open to the reader: only
 * its own page can say that, and the page says to check it there.
 *
 * Until 2026-10-17 the record's words were not read at all, and the guides
 * printed "Who can apply is not recorded" for 342 opportunities whose record
 * says who can apply — every named program on the disability guide among
 * them, BIT Academy ("Professionals with disabilities"), Deaf Kids Code and
 * the AccessComputing Student Team — under a How we chose that promised the
 * record's own words (explore judge D1). Before that a guide said "Free ·
 * names a region, not countries", which told a reader nothing.
 * Runs at build, in the projection: a module ships the words.
 * @param {{audience?: readonly string[], countries?: readonly string[], region?: string | null, eligibility?: string | null}} record
 * @returns {string[]} */
function eligibilityWords({audience = [], countries = [], region = null, eligibility = null} = {}) {
  const out = [];
  const anyone = audience.includes('anyone');
  const groups = audience.filter((value) => value !== 'anyone').map((value) => AUDIENCE_WORDS[value] ?? value);
  if (groups.length > 0) out.push(`For ${andList(groups)}`);
  else if (anyone && countries.length === 0) out.push(anyoneWords(region));
  if (countries.length > 0) {
    const named = countries.slice(0, COUNTRIES_NAMED);
    const rest = countries.length - named.length;
    const where = rest > 0 ? `${named.join(', ')} and ${formatCount(rest)} more` : andList(named);
    out.push(`${anyone && groups.length === 0 ? 'Anyone in' : 'Only in'}: ${where}`);
  }
  if (out.length === 0) out.push(recordWords(region) ?? recordWords(eligibility) ?? 'Who can apply is not recorded');
  return out;
}

module.exports = {
  SHARE_DENOMINATORS,
  anyoneWords,
  KIND_WORDS,
  KIND_NOUNS,
  PLAIN_LANGUAGE_RULES,
  formatCount,
  plural,
  countOf,
  shareWords,
  mixWords,
  kindWords,
  relationDetail,
  apartDetail,
  plainLanguageProblems,
  peopleCountWords,
  AUDIENCE_WORDS,
  COUNTRIES_NAMED,
  RECORD_WORDS_MAX,
  recordWords,
  eligibilityWords,
  noneMainlyWords,
};
