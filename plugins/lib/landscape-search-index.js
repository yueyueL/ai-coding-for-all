// Build-only projection. Facts stay complete on their canonical evidence
// pages and in the compare asset; search needs their token weights alone.
const {relatedTokens, weightedTokens} = require('./landscape-related');

function buildLandscapeSearchIndex(landscape, deferredFacts, topicLabels) {
  const residuals = new Map();
  const vocabulary = new Set();
  for (const category of landscape.categories) {
    for (const shelf of category.subcategories) {
      for (const item of shelf.items) {
        const facts = deferredFacts[item.id];
        if (!facts) continue;
        const higher = weightedTokens({...item, facts: [], factTokens: []}, shelf.label, topicLabels);
        // A fact token at 0.75 cannot change a token already weighted at 1+.
        const tokens = relatedTokens(facts.map((fact) => fact.value ?? '').join(' '))
          .filter((token) => !higher.has(token));
        residuals.set(item.id, tokens);
        for (const token of tokens) vocabulary.add(token);
      }
    }
  }
  const dictionary = [...vocabulary].sort();
  const positions = new Map(dictionary.map((token, index) => [token, index]));
  const rows = Object.fromEntries([...residuals].map(([id, tokens]) => {
    const sorted = tokens.map((token) => positions.get(token)).sort((a, b) => a - b);
    let previous = 0;
    return [id, sorted.map((position) => {
      const difference = position - previous;
      previous = position;
      return difference;
    })];
  }));
  return {dictionary, rows};
}

module.exports = {buildLandscapeSearchIndex};
