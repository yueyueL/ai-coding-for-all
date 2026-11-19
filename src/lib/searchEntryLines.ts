/**
 * A catalogue row's one line under its name on the search results page.
 *
 * WHAT IT DOES: fetches the small chunks that hold those lines
 * (plugins/search-entry-lines.js), only for the rows a results page shows,
 * and answers from memory after that.
 *
 * WHAT IT DOES NOT DO: search or rank. The lines are never in the search
 * index (its download budget is why they are here, lazily), and a line that
 * has not arrived, or whose chunk failed to load, is simply not shown: a
 * result's name, kind and place are already there.
 */
import loaders from '@generated/search-entry-lines/default/search-entry-line-loaders.js';
import {searchEntryLineBucket} from '@site/plugins/lib/search-entry-line-buckets';

const ENTRY_HASH = '#landscape-entry-';
const loaded = new Map<number, Record<string, string>>();
const pending = new Map<number, Promise<void>>();
/** Chunks whose last fetch failed: their rows keep no room for a line that
 * is not coming, and the next list that needs them asks again. */
const failed = new Set<number>();

/** The catalogue id a result's fragment names ("#landscape-entry-<id>"). */
export function entryIdOf(hash: string | null | undefined): string | null {
  return hash && hash.startsWith(ENTRY_HASH) && hash.length > ENTRY_HASH.length ? hash.slice(ENTRY_HASH.length) : null;
}

/** The row's line, once its chunk has arrived. */
export function entryLine(id: string): string | undefined {
  return loaded.get(searchEntryLineBucket(id))?.[id];
}

/** Whether every one of these rows' chunks has arrived. */
export function entryLinesLoaded(ids: readonly string[]): boolean {
  return ids.every((id) => loaded.has(searchEntryLineBucket(id)));
}

/** Whether nothing more is on its way for these rows: each chunk has arrived
 * or its fetch failed. A row waits, with room kept for its line, only while
 * this is false. */
export function entryLinesSettled(ids: readonly string[]): boolean {
  return ids.every((id) => {
    const bucket = searchEntryLineBucket(id);
    return loaded.has(bucket) || failed.has(bucket);
  });
}

/** Fetches the chunks these rows live in. Resolves when each has arrived or
 * failed; a failed one is asked for again the next time it is needed. */
export function loadEntryLines(ids: readonly string[]): Promise<void> {
  const wanted = [...new Set(ids.map(searchEntryLineBucket))].filter((bucket) => !loaded.has(bucket));
  return Promise.all(
    wanted.map((bucket) => {
      const running = pending.get(bucket);
      if (running) return running;
      const load = loaders[bucket];
      if (!load) return Promise.resolve();
      failed.delete(bucket);
      const request = load()
        .then((module) => {
          loaded.set(bucket, module.default);
        })
        .catch(() => {
          failed.add(bucket);
        })
        .finally(() => {
          pending.delete(bucket);
        });
      pending.set(bucket, request);
      return request;
    }),
  ).then(() => undefined);
}
