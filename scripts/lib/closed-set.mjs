// Message text for a value rejected against a closed set.
//
// Measured 2026-09-10: of 646 error messages across 61 validator and audit
// scripts, 24 rejected a value against a closed set without printing the set.
// Most of this repo's messages already teach the fix ("state the role, not a
// biography"); these 24 were the class where reading the validator source was
// the only way forward, which is the one thing an error message exists to
// prevent. The problem was much smaller than it looked, so the fix is a shared
// helper applied at those sites rather than a rewrite.

// Levenshtein, capped: a maintainer's mistake is nearly always a typo or a
// near-miss on a name they half-remember, and the nearest allowed value is more
// useful than the whole list when the list is long.
function distance(a, b) {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = Array.from({length: cols}, (_, index) => index);
  for (let row = 1; row < rows; row += 1) {
    const current = [row];
    for (let col = 1; col < cols; col += 1) {
      current[col] = Math.min(
        previous[col] + 1,
        current[col - 1] + 1,
        previous[col - 1] + (a[row - 1] === b[col - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[cols - 1];
}

export function nearest(value, allowed) {
  const candidates = [...allowed];
  if (candidates.length === 0 || typeof value !== 'string') return null;
  let best = null;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    const score = distance(value.toLowerCase(), String(candidate).toLowerCase());
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  // Beyond a third of the length the "did you mean" is noise, not help.
  return bestScore <= Math.max(2, Math.ceil(value.length / 3)) ? best : null;
}

// `limit` keeps a 60-value vocabulary from burying the line it is attached to.
export function closedSetHint(value, allowed, {limit = 12, source = null} = {}) {
  const candidates = [...allowed].map(String).sort();
  const guess = nearest(value, candidates);
  const parts = [];
  if (guess) parts.push(`did you mean '${guess}'?`);
  if (candidates.length <= limit) {
    parts.push(`allowed: ${candidates.join(', ')}`);
  } else if (source) {
    parts.push(
      `${candidates.length} allowed values, listed in ${source}`,
    );
  } else {
    parts.push(
      `${candidates.length} allowed values, first ${limit}: ${candidates
        .slice(0, limit)
        .join(', ')}`,
    );
  }
  return parts.join(' ');
}
