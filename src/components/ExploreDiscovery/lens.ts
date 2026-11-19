/**
 * The cloud's arrangement (2026-11-11): the word file's order is an order of
 * importance (design/explore/explore-words.yml `featured`, the first word
 * most), and the cloud sets it as a lens — the first word in the middle, the
 * next ones alternately before and after it — so that, wrapped into centred
 * rows, the largest words gather in the middle rows and the smallest at the
 * top and the foot, never a ramp from large to small. Pure and deterministic,
 * so the server and the browser draw the same cloud, and the order a reader
 * tabs through is the order they see.
 *
 *   [a, b, c, d, e] → [d, b, a, c, e]
 */
export function lensOrder<T>(items: readonly T[]): T[] {
  const before: T[] = [];
  const after: T[] = [];
  items.forEach((item, index) => {
    if (index % 2 === 1) before.unshift(item);
    else after.push(item);
  });
  return [...before, ...after];
}
