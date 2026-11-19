// Whether you need an account — one set of words, for the card and the fact.
//
// `access_account` on an entry page (none | free | application | unknown) is
// printed twice on the same card: in the card's fact strip, by the maps and
// the shelf pages, and as the row's dated "How to get it" fact, which
// plugins/materials-index.js writes from the same field so the fact can carry
// its source and check date. Until 2026-10-17 the two had their own words,
// and 53 cards read "Registration/application required" under "Sign-up or
// application needed"; /landscape matched the plugin's exact text to swap
// its words back and to drop the Access line's duplicate. One list, read by
// both, needs no swap: the card and its fact cannot disagree.
//
// 'unknown' is the conservative answer, never a guess that one is not needed;
// the strips leave it out (a card does not open on what is not known) and the
// facts list and the Opportunity Navigator say it.
//
// CommonJS, like made-by.js and day-words.js, so the build plugins require it
// and TypeScript under src/ imports it (allowJs). Four short strings, so the
// route chunks that carry the card pay nothing for it being shared.

/** By `access_account` value, in the words a reader meets on every card. */
const ACCOUNT_WORDS = Object.freeze({
  none: 'No account needed',
  free: 'Free account',
  application: 'Sign-up or application needed',
  unknown: 'Not stated if you need an account',
});

module.exports = {ACCOUNT_WORDS};
