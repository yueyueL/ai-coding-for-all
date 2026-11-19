// Words that look like claims but are names. scripts/validate-people.mjs strips
// them before it looks for merit words in the data, and tests/e2e/people.spec.ts
// strips the same ones before it looks for them on the page: one list, so the
// page's check is never broader than the data's.

// Proper nouns that happen to contain a banned word. 'OWASP Top 10' is the
// name of a standard — as are its variants, 'OWASP LLM Top 10' and
// 'OWASP API Top 10' — and 'Best Practical' is a company someone founded;
// rejecting an entry for naming either is rejecting it for a fact.
export const TITLE_EXEMPTIONS =
  /Google Developer Expert|Microsoft MVP|GitHub Star|AWS Community Builder|Docker Captain|OWASP(?: [A-Z]{2,5})? Top 10|Best Practical/gi;

// A bare domain is a name, not a claim: someone's blog lives at mmh1.top.
export const DOMAIN =
  /\b[\w-]+(?:\.[\w-]+)*\.(?:top|com|net|org|io|dev|ai|me|cn|jp|kr|co|uk|xyz|blog|app|sh|fm|tv|so|to|gg|re|it|de|fr|es|br|in|id)\b/gi;
