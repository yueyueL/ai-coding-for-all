'use strict';

// Who can use a tool (2026-10-27, owner: "keep important regional or
// eligibility restrictions immediately discoverable, especially where they
// affect a user's decision"). The tool page's header quotes, from the
// guide's own front matter, the limits a reader acts on before opening the
// tool — the country list, an age, a use or group limit — and the Access tab
// keeps every word of `access` and `access_region`. Nothing is paraphrased:
// a line is the record's region, or one of its `access` sentences, cut only
// at a clause boundary with "…" where the record goes on.
//
// Plain CommonJS with no imports, so one function serves every reader of it
// (craft refinement, 2026-10-27): the tool header and the Compare table
// (src/components/ToolExperience/eligibility.ts re-exports it for webpack),
// the organization page's "Start here" card (plugins/entity-pages.js, at
// build), the tool-experience projection (plugins/lib/tool-experience.js)
// and scripts/test-tool-experience.mjs. Two copies would let an
// organization page and the tool page it sends a reader to disagree.

/**
 * A sentence ends at a full stop after a lower-case letter, a digit, a "+"
 * or a closing bracket or quote, before a capital or the end: the rule the
 * homepage's deadlines use (firstSentence in plugins/lib/dated-windows.js),
 * so "U.S. K-12" stays whole and a semicolon never ends a sentence. Common
 * abbreviations do not end one either ("e.g. Python", "Acme Inc.
 * Applicants"; round 3 review, fix 8).
 */
const SENTENCE_END = /[a-z0-9)\]'"’”+]\.(?=\s+[A-Z(“"]|\s*$)/g;
const NOT_AN_END = /(?:^|[\s(])(?:e\.g|i\.e|cf|vs|approx|Inc|Ltd|Corp|Dr|Mr|Mrs|Ms|Prof)\.$/i;

/**
 * The record's sentences, in order and verbatim (inner spacing kept).
 * @param {string} text
 * @returns {string[]}
 */
function eligibilitySentences(text) {
  const trimmed = String(text ?? '').trim();
  const out = [];
  let start = 0;
  for (const match of trimmed.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    if (end < trimmed.length && NOT_AN_END.test(trimmed.slice(start, end))) continue;
    out.push(trimmed.slice(start, end).trim());
    start = end;
  }
  const tail = trimmed.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

/** An age in the terms: "at least 13", "18 or older", "minimum age",
 * "under-18s", "minors". Not "macOS 14+", "15+ providers" or "models under
 * 13GB". */
const AGE_LIMIT = /\bat least 1\d\b|\b1\d or older\b|\bminimum age\b|\bage (?:of )?1\d\b|\bunder[- ]1\d(?:s\b|\b)|\bminors\b|\bage of (?:majority|consent)\b/i;
/** Where it may be used, said in an `access` sentence: a supported country,
 * sanctions, an embargo or trade controls ("a U.S. sanctions clause",
 * "US-embargoed countries", "GitHub's trade-controls page says …"), where
 * the reader is. Round 3 (2026-10-27): "trade controls" added — GitHub
 * Copilot's record names the countries GitHub's trade-controls page lists,
 * and its header showed only the age. */
const COUNTRY_LIMIT = /\bsupported (?:country|countries|location)|\bsanctioned countr|\bsanctions\b|\bembargo|\btrade[- ]controls?\b|\bphysically located\b|\bcountry or territory\b/i;
/** An age or a place, for a terms sentence that states both. */
const AGE_OR_COUNTRY = new RegExp(`${AGE_LIMIT.source}|${COUNTRY_LIMIT.source}`, 'i');
/** Who or what it is for: a use or a group limit. */
const USE_LIMIT = /\bnon-commercial\b|\bstudents? only\b|\bonly (?:for )?(?:verified )?students\b/i;
/** A region clause that limits a reader: countries, territories or
 * locations, sanctions, a phone number, places it is unavailable, or a use. */
const REGION_LIMIT = /\bcountr(?:y|ies)\b|\bterritor(?:y|ies)\b|\bsupported location\b|\bsanction|\bphone number\b|\bunavailable\b|\bnon-commercial\b/i;
/** …unless the clause places data, or says no gate is published: "you choose
 * a data location", "no exhaustive public country list was found". */
const REGION_NOT_A_LIMIT = /\bdata location\b|\bdatabase locations\b|\bplacement\b|\bno (?:project-specific|published|complete public|complete|exhaustive)\b/i;

/** A sentence longer than this keeps only the clauses that state the limit. */
const LONG_SENTENCE = 170;

/** The clauses of a sentence — split after "; " and before ", but " — as
 * [start, end) offsets into it, so a quote is always a slice of the record. */
function clauseSpans(sentence) {
  const spans = [];
  const cut = /;\s+|,\s+but\s/g;
  let start = 0;
  for (const match of sentence.matchAll(cut)) {
    // "; " ends the clause after the semicolon; ", but" starts the next one.
    const end = match[0].startsWith(';') ? match.index + 1 : match.index;
    spans.push([start, end]);
    start = match[0].startsWith(';') ? match.index + match[0].length : match.index;
  }
  spans.push([start, sentence.length]);
  return spans.filter(([from, to]) => sentence.slice(from, to).trim());
}

/**
 * The sentence, or for a long one the clauses that match, with "…" where
 * the record skips or goes on. Each run of kept clauses is one slice of the
 * sentence, so the words and the punctuation between them are the record's
 * (the first cut joined "under 18" and "but the official pages" without the
 * record's comma); only a run's trailing ";" or "," and a leading ", " are
 * trimmed where a "…" takes their place.
 */
function quoteLimit(sentence, test) {
  if (sentence.length <= LONG_SENTENCE) return sentence;
  const spans = clauseSpans(sentence);
  const keep = spans.map((span, index) => (test.test(sentence.slice(span[0], span[1])) ? index : -1)).filter((index) => index >= 0);
  if (!keep.length || spans.length < 2 || keep.length === spans.length) return sentence;
  const runs = [];
  for (const index of keep) {
    const last = runs.at(-1);
    if (last && last[1] === index - 1) last[1] = index;
    else runs.push([index, index]);
  }
  const parts = runs.map(([first, last]) =>
    sentence
      .slice(spans[first][0], spans[last][1])
      .trim()
      .replace(/^,\s+/, '')
      .replace(/[;,]$/, ''),
  );
  const head = runs[0][0] > 0 ? '… ' : '';
  const tail = runs.at(-1)[1] < spans.length - 1 ? ' …' : '';
  return `${head}${parts.join(' … ')}${tail}`;
}

/**
 * The limits the header shows, in the record's order: the region first when
 * it names one, then each `access` sentence that states an age (with its
 * country clause too when no region is shown: Replit's "a U.S. sanctions
 * clause" was cut while Bolt's shorter "sanctioned countries" sentence kept
 * it), or — when no region is shown — a country, or a use or group limit.
 * Empty when the record states none (most of the 61 guides: "Global", a data
 * location, or no published gate), so no tool gets a box that says nothing.
 *
 * @param {{access?: string, region?: string}} record
 * @returns {{kind: 'region' | 'terms', text: string}[]}
 */
function toolLimits({access, region} = {}) {
  const out = [];
  const regionText = String(region ?? '').trim();
  const regionShown =
    Boolean(regionText) &&
    regionText.split(/;\s*/).some((part) => REGION_LIMIT.test(part) && !REGION_NOT_A_LIMIT.test(part));
  if (regionShown) out.push({kind: 'region', text: regionText});
  for (const sentence of access ? eligibilitySentences(access) : []) {
    if (AGE_LIMIT.test(sentence)) out.push({kind: 'terms', text: quoteLimit(sentence, regionShown ? AGE_LIMIT : AGE_OR_COUNTRY)});
    else if (!regionShown && COUNTRY_LIMIT.test(sentence)) out.push({kind: 'terms', text: quoteLimit(sentence, COUNTRY_LIMIT)});
    else if (!regionShown && USE_LIMIT.test(sentence)) out.push({kind: 'terms', text: quoteLimit(sentence, USE_LIMIT)});
  }
  return out;
}

/**
 * The terms lines that state an age, for the Compare table's age row.
 * @param {{access?: string, region?: string}} record
 * @returns {string[]}
 */
function ageLimits(record) {
  return toolLimits(record).filter((limit) => limit.kind === 'terms' && AGE_LIMIT.test(limit.text)).map((limit) => limit.text);
}

module.exports = {eligibilitySentences, toolLimits, ageLimits, AGE_LIMIT, COUNTRY_LIMIT, USE_LIMIT};
