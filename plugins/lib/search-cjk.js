// Chinese (Han) text in search: how an unspaced query finds an unspaced title.
//
// THE DEFECT (visitor journey, 2026-11-11). The index tokenizes on spaces, so
// a Chinese title is a few long terms: "智谱 BigModel 免费模型" holds 免费模型,
// never 免费. The worker's segmenter (cutZhWords) cuts a Han query against a
// dictionary made of those index terms, matched from the front. So:
//   - 免费课程 (how Chinese is typed: no spaces) found nothing, because no term
//     starts 免费课程 and nothing is a whole word 免费;
//   - 编程 入门 cut 入门 down to its first character, 入, as a prefix, which
//     matched the Japanese word 入門 — a different character (门 ≠ 門) — and
//     put four Japanese books among seven results;
//   - 千问 matched 千代田 by one edit: for a two-character word, one edit is
//     half the word.
//
// THE CHANGE, two halves.
//
// 1. Index side (cjkBigrams): every Han run of three or more characters in a
//    title is also indexed as its overlapping two-character pieces (免费模型 →
//    免费 费模 模型). Most Chinese words are two characters, so the dictionary
//    now holds the words a reader types, and 免费课程 segments into 免费 + 课程.
//    Title partition only, beside cjkRuns and asciiFolds in
//    plugins/scalable-search.js, and display still uses the authored title.
//
// 2. Query side (refineCjkQueries): a Han query word is matched whole or not
//    at all. A query whose pieces cover only part of a Han word the reader
//    typed (入 for 入门, 通义 for 通义灵码) is dropped, and Han pieces get no
//    edit distance. Upstream's "one word missing" variants of an honest cut
//    stay (免费大模型 finds 免费模型), and an unspaced two-word phrase gets
//    the same: each word alone (免费课程 → 免费, 课程). When nothing is left, the upstream
//    fallback applies (every word required, as a substring).
//
// English is untouched: neither half fires on a word without a Han character,
// and the benchmark's corpora are English (its replica is English-only).

const HAN = /\p{Unified_Ideograph}/u;
const HAN_RUN = /\p{Unified_Ideograph}+/gu;

/** Overlapping two-character pieces of every Han run of three or more. */
function cjkBigrams(text) {
  const out = new Set();
  for (const run of String(text).match(HAN_RUN) ?? []) {
    if (run.length < 3) continue;
    const chars = [...run];
    for (let i = 0; i + 1 < chars.length; i += 1) out.add(chars[i] + chars[i + 1]);
  }
  return [...out];
}

/**
 * Whether a query's pieces spell every Han word the reader typed, in full.
 *
 * `items` is one query's term list; `rawTokens` the tokenized input. The
 * items of one raw token are consecutive and in order (smartTerms
 * concatenates each token's cut), so walking both lists aligns them. A Han
 * token whose items spell only part of it is a partial match; a token with no
 * items at all is the deliberate "one word missing" fallback and passes.
 * Pieces left over belong to no word the reader typed in that order: a cut
 * that skipped a character it could not match (X通义 searched as 通义).
 */
function spellsEveryHanWord(items, rawTokens) {
  let at = 0;
  for (const token of rawTokens) {
    if (!HAN.test(token)) {
      if (items[at] && items[at].value === token) at += 1;
      continue;
    }
    let spelled = '';
    const start = at;
    while (at < items.length && HAN.test(items[at].value) && (token.startsWith(spelled + items[at].value))) {
      spelled += items[at].value;
      at += 1;
      if (spelled === token) break;
    }
    if (at > start && spelled !== token) return false;
  }
  return at === items.length;
}

/** A lone Han character standing by itself matches any word that starts
 * with it, in any language that writes it (入 for 入門): never on its own. */
const isWholeHanWord = (item) => !HAN.test(item.value) || [...item.value].length >= 2;

/**
 * Keep only the queries that read the reader's Han words honestly.
 *
 * `queries` is smartQueries' output: [{tokens, term: [{value, wildcard,
 * presence, editDistance}]}]; `rawTokens` the tokenized input; `fallback`
 * what upstream returns when no term survives.
 *
 * Two kinds of query are kept:
 *  1. a cut that spells every Han word in full (spellsEveryHanWord);
 *  2. upstream's own "one word missing" variant of such a cut: a cut of
 *     three or more pieces with exactly one left out, every remaining Han
 *     piece a whole word of two characters or more. Chinese is typed without
 *     spaces, so 免费大模型 is ONE token and its words are its pieces; no
 *     title holds 免费 + 大… + 模型, and the variant 免费 + 模型 is how
 *     upstream finds 智谱 BigModel 免费模型. (Fixed 2026-11-12: the first
 *     version required every query to spell the whole token, which dropped
 *     all of these variants, so every unspaced phrase that no single title
 *     contains in full found nothing.)
 * Han pieces get no edit distance: one edit is half a two-character word.
 */
function refineCjkQueries(queries, rawTokens, fallback) {
  if (!rawTokens.some((token) => HAN.test(token))) return queries;
  const honest = new Set(queries.filter((query) => spellsEveryHanWord(query.term, rawTokens)));
  const fullCuts = [...honest]
    .filter((query) => query.term.length > 2)
    .map((query) => query.term.map((item) => item.value));
  const oneWordMissing = (items) => {
    if (!items.every(isWholeHanWord)) return false;
    const values = items.map((item) => item.value);
    return fullCuts.some((cut) => cut.length === values.length + 1 &&
      cut.some((_, skip) => cut.filter((__, index) => index !== skip).every((value, index) => value === values[index])));
  };
  const kept = [];
  const seen = new Set();
  for (const query of queries) {
    const items = query.term;
    if (!honest.has(query) && !oneWordMissing(items)) continue;
    const term = items.map((item) =>
      HAN.test(item.value) && item.editDistance ? {...item, editDistance: undefined} : item,
    );
    // A fuzzy variant whose only fuzziness was on Han pieces now repeats an
    // exact one, as upstream drops a variant with no fuzzy term left.
    if (items.some((item) => item.editDistance) && term.every((item) => !item.editDistance)) continue;
    const key = JSON.stringify(term);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push({...query, term});
  }
  // A single unspaced Han token that cuts into exactly two whole words
  // (免费课程 → 免费 + 课程) gets upstream's "one word missing" too: each
  // word on its own, after the queries that ask for both. Upstream drops a
  // word only from a cut of three or more, which suits spaced English, where
  // a title that holds one word usually holds the other; a Chinese title is a
  // few long terms, so no title held 免费 and 课程 together and the phrase
  // found nothing (review 2026-11-12). Both words stay two characters or
  // more: a lone character still never stands alone.
  for (const query of [...honest]) {
    const items = query.term;
    if (items.length !== 2 || !items.every((item) => HAN.test(item.value) && isWholeHanWord(item))) continue;
    if (!rawTokens.includes(items[0].value + items[1].value)) continue;
    for (const item of items) {
      const term = [{...item, editDistance: undefined}];
      const key = JSON.stringify(term);
      if (seen.has(key)) continue;
      seen.add(key);
      kept.push({...query, tokens: [item.value], term});
    }
  }
  return kept.length > 0 ? kept : fallback;
}

module.exports = {cjkBigrams, refineCjkQueries};
