export interface QueryValue {
  value: string;
  fallback: string;
}

/**
 * Read a closed-vocabulary query parameter. Unknown or stale values degrade to
 * the caller's default instead of creating state the visible controls cannot
 * represent.
 */
export function readAllowedQueryValue<T extends string>(
  search: string,
  key: string,
  allowed: readonly T[],
): T | null {
  const raw = new URLSearchParams(search).get(key);
  return raw !== null && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : null;
}

/**
 * Update only the query keys owned by a navigator. Unknown keys remain intact,
 * while retired keys are removed deliberately so old bookmarks canonicalize on
 * the next interaction.
 */
export function updateQueryString(
  search: string,
  values: Record<string, QueryValue>,
  retiredKeys: readonly string[] = [],
): string {
  const params = new URLSearchParams(search);
  for (const key of retiredKeys) {
    params.delete(key);
  }
  for (const [key, {value, fallback}] of Object.entries(values)) {
    if (value === fallback) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
  }
  return params.toString();
}

export function relativeUrl(
  pathname: string,
  query: string,
  hash: string,
): string {
  return `${pathname}${query === '' ? '' : `?${query}`}${hash}`;
}

/**
 * Which history entry a map's URL write should occupy.
 *
 * THE CONTRACT, which /learning and /people already state at their call sites —
 * the search box passes 'replace', every other control takes the 'push'
 * default:
 *
 *   TYPING REPLACES. A free-text box changes on every keystroke, and a reader
 *   who typed "agent" and presses Back expects the map they came from, not the
 *   letters "agen", "age", "ag", "a".
 *   CHOOSING PUSHES. Picking a cost, a topic or an axis is a deliberate step,
 *   and Back is how a reader undoes one.
 *
 * /landscape cannot say this at a call site: it writes the whole URL from one
 * effect over sixteen dependencies, so it has to infer which kind of change
 * happened. That is what this function is for, and it is the reason the rule
 * lives here rather than being written a third time. Measured on 2026-09-18
 * before it existed: typing five characters added 0 history entries on all
 * three maps, one select added 1 on /learning and /people and 0 on /landscape —
 * which is why Back left the site entirely there.
 *
 * The first write after mount replaces: canonicalising a URL on arrival is not
 * a step the reader took.
 */
export function historyModeForChange(
  previous: string | null,
  next: string,
  transientKeys: readonly string[] = ['q'],
): 'push' | 'replace' {
  if (previous === null || previous === next) return 'replace';
  const before = new URLSearchParams(previous);
  const after = new URLSearchParams(next);
  const keys = new Set([...before.keys(), ...after.keys()]);
  for (const key of keys) {
    if (transientKeys.includes(key)) continue;
    if (before.get(key) !== after.get(key)) return 'push';
  }
  // Only the free-text box moved.
  return 'replace';
}

/**
 * Keep a mounted navigator synchronized with same-document Back/Forward
 * traversal. replaceState itself emits no event; popstate is the signal that
 * the visible controls must reread the URL instead of retaining stale state.
 */
export function listenForHistoryNavigation(
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  readUrlState: () => void,
): () => void {
  target.addEventListener('popstate', readUrlState);
  return () => target.removeEventListener('popstate', readUrlState);
}
