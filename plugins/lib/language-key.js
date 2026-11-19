// The key a language code groups and filters under, for the scripts and the
// build. The same rule as `languageGroupKey` in src/lib/learningFilter.ts and
// src/lib/peopleFilter.ts, which the pages use; scripts/test-people-filter.mjs
// checks that this copy and the page's agree.
//
// A region subtag collapses (pt-BR is pt, es-419 is es): a reader asking for
// Portuguese wants all of them, and /learning's filter matches that way. A
// script subtag stays (zh-Hans and zh-Hant are two groups): a reader of one
// does not read the other. The key is spelled the way
// src/data/languageLabels.json spells it.
function languageGroupKey(code) {
  const [base, ...rest] = String(code).split('-');
  const script = rest.find((part) => /^[A-Za-z]{4}$/.test(part));
  const key = base.toLowerCase();
  return script ? `${key}-${script[0].toUpperCase()}${script.slice(1).toLowerCase()}` : key;
}

/** How many entries carry each language key, counting an entry once per key. */
function countByLanguage(entries, languagesOf) {
  const counts = {};
  for (const entry of entries) {
    for (const key of new Set((languagesOf(entry) ?? []).map(languageGroupKey))) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

module.exports = {languageGroupKey, countByLanguage};
