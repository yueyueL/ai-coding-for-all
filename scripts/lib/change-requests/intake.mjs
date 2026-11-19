import {checkedDateProblems, isObject, QUOTE_MAX, siteOf, urlProblems} from './core.mjs';

// Inclusion is a separate decision from Featured or a route's starting
// points. Keep the review with the proposal, not as an implied endorsement
// on every catalogue row. There is deliberately no stars or release-age gate.
export const TOOL_KINDS = Object.freeze([
  'product', 'research-prototype', 'experimental-project', 'plugin',
  'supporting-utility', 'maintenance-only',
]);
export const ASSESSMENT_FIELDS = Object.freeze({
  useCase: 'who uses it, for which AI-assisted development task, and how they can try it',
  support: 'documentation/install route, release or update evidence, accountable maintainer/support, and unresolved concerns',
  distinction: 'what it adds beside the comparedWith catalogue entries, or why no close alternative exists',
  inclusion: 'why this value warrants a directory entry, including limits; this does not select Featured or a starting point',
});

/** Required on new Tools rows, from people and unattended agents alike.
 * This checks that there is a review to assess, not whether its judgement is
 * right. The quoted official evidence goes through the usual --fetch path. */
export function reviewToolIntake(op, row, ws, ctx, out) {
  const review = op.assessment;
  out.flags.add('tool-intake');
  if (!isObject(review)) {
    out.errors.push('a new Tools row needs assessment {kind, useCase, support, comparedWith, distinction, inclusion, evidence} — inclusion is a separate review from discovery (maintenance/playbooks/discover.md)');
    return;
  }
  const allowed = new Set(['kind', ...Object.keys(ASSESSMENT_FIELDS), 'comparedWith', 'evidence']);
  for (const key of Object.keys(review)) if (!allowed.has(key)) out.errors.push(`unknown assessment field '${key}'`);
  if (!TOOL_KINDS.includes(review.kind)) out.errors.push(`assessment.kind must be one of ${TOOL_KINDS.join(', ')}`);
  for (const [key, instruction] of Object.entries(ASSESSMENT_FIELDS)) {
    if (typeof review[key] !== 'string' || review[key].trim().length < 20 || review[key].length > 1000) {
      out.errors.push(`assessment.${key} must be 20-1000 characters: ${instruction}`);
    }
  }
  if (!Array.isArray(review.comparedWith) || review.comparedWith.some((id) => typeof id !== 'string')) {
    out.errors.push('assessment.comparedWith must be an array of existing Tools ids (empty only when distinction explains there is no close alternative)');
  } else {
    for (const id of review.comparedWith) {
      if (id === row.id || ws.rows.get(id)?.shelf.pillar !== 'tools') {
        out.errors.push(`assessment.comparedWith '${id}' must name another existing Tools row`);
      }
    }
  }
  if (!Array.isArray(review.evidence) || review.evidence.length === 0) {
    out.errors.push('assessment.evidence needs dated official quotations supporting the use case and maintenance/support assessment');
  } else {
    for (const [i, entry] of review.evidence.entries()) {
      const label = `assessment.evidence[${i}]`;
      if (!isObject(entry)) {
        out.errors.push(`${label} must be {url, checked, quote}`);
        continue;
      }
      for (const key of Object.keys(entry)) if (!['url', 'checked', 'quote'].includes(key)) out.errors.push(`unknown ${label} field '${key}'`);
      for (const problem of urlProblems(entry.url)) out.errors.push(`${label}.url ${problem}`);
      checkedDateProblems(entry.checked, ctx, out, `${label}.checked`);
      if (typeof entry.quote !== 'string' || entry.quote.trim().length < 12 || entry.quote.length > QUOTE_MAX) {
        out.errors.push(`${label}.quote must contain 12-${QUOTE_MAX} characters from the official page`);
      }
      if (siteOf(entry.url) && siteOf(entry.url) !== siteOf(row.homepage)) {
        out.warnings.push(`${label} is not on the homepage's site — confirm the repository or documentation belongs to its maker`);
        out.flags.add('new-evidence-site');
      }
    }
  }
  if (review.kind && review.kind !== 'product') {
    out.warnings.push(`intake classifies this as ${review.kind}; make its role and limitations clear in the summary and classification, and review prominence separately`);
  }
}
