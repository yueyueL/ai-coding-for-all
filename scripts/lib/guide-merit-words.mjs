// Merit words in a tool guide's prose (2026-11-11, whole-site round).
//
// The house rule — no merit or popularity words in prose — was enforced on
// catalogue summaries and card descriptions (MERIT_LANGUAGE in
// scripts/validate-landscape.mjs) but not on the guides themselves, and the
// tools review found eight in the twenty most-read guides: "It is genuinely
// free", "a real free tier", "The free tier is a real playground", "a real
// way to try", "Two genuinely free routes", "genuinely useful", "One honest
// split on data", "One honesty note". Each says the site vouches for the
// thing instead of stating what it does. validate-content.mjs applies this
// to every sourced page under docs/tools; the same words joined
// MERIT_LANGUAGE for summaries.
//
// Narrow on purpose: "real" is a merit word only as praise of an offer
// ("a real free tier", "a real standing free route", "a real way to try"),
// never in "real repositories" or "in real time"; quoted text (a provider's
// own words) and code are not our prose. Since review round 1 (2026-11-12)
// it runs on every page under docs/tools, overviews included, not only the
// sourced guides: "the honest first stop" sat in the editors overview.
export const GUIDE_MERIT_WORDS = /\b(?:genuinely|genuine|honest(?:ly)?|honesty|a real (?:standing |usable |working )?(?:free\b|way\b|route\b|option\b|playground\b|alternative\b)|real playground)/i;

/** The merit words a guide's own prose uses, outside front matter, code and
 * quotations. */
export function meritWordsInGuide(markdown) {
  const prose = String(markdown)
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')
    .replace(/`[^`\n]*`/g, '')
    // A heading's kept anchor ({#old-words}) is an address, not prose.
    .replace(/\{#[^}\n]*\}/g, '')
    .replace(/"[^"\n]*"|“[^”]*”/g, '');
  const found = [];
  for (const [index, line] of prose.split('\n').entries()) {
    const match = line.match(GUIDE_MERIT_WORDS);
    if (match) found.push({line: index + 1, word: match[0]});
  }
  return found;
}
