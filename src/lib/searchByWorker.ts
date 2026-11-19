import * as Comlink from 'comlink';

interface SearchWorker {
  fetchIndexes(baseUrl: string, context: string): Promise<void>;
  fetchCompleteIndexes(baseUrl: string, context: string, owner: string): Promise<void>;
  cancelDownload(baseUrl: string, context: string, owner: string): Promise<void>;
  search(baseUrl: string, context: string, query: string, limit: number): Promise<unknown>;
  searchAll(baseUrl: string, context: string, query: string): Promise<unknown>;
  glossary(baseUrl: string, context: string): Promise<GlossaryEntry[]>;
}

/** A glossary term as the index carries it: its heading, page, anchor and
 * the definition's first sentences. */
export interface GlossaryEntry {
  t: string;
  u: string;
  h: string;
  d: string;
}

let remote: Promise<SearchWorker> | undefined;

async function worker(): Promise<SearchWorker> {
  if (!remote) {
    const pending = (async () => {
      const target = new Worker(new URL('./searchWorker.js', import.meta.url));
      const Remote = Comlink.wrap<new () => SearchWorker>(target);
      let stopListening = () => {};
      const startupFailure = new Promise<never>((_resolve, reject) => {
        const failed = (event: Event) => {
          event.preventDefault();
          reject(new Error('Search worker did not load'));
        };
        target.addEventListener('error', failed);
        target.addEventListener('messageerror', failed);
        stopListening = () => {
          target.removeEventListener('error', failed);
          target.removeEventListener('messageerror', failed);
        };
      });
      try {
        return await Promise.race([new Remote(), startupFailure]);
      } catch (error) {
        target.terminate();
        throw error;
      } finally {
        stopListening();
      }
    })();
    remote = pending;
    pending.catch(() => { if (remote === pending) remote = undefined; });
  }
  return remote;
}

export async function fetchIndexesByWorker(baseUrl: string, context: string): Promise<void> {
  if (process.env.NODE_ENV === 'production') await (await worker()).fetchIndexes(baseUrl, context);
}

export async function fetchCompleteIndexesByWorker(baseUrl: string, context: string, owner: string): Promise<void> {
  if (process.env.NODE_ENV === 'production') await (await worker()).fetchCompleteIndexes(baseUrl, context, owner);
}

export async function cancelSearchDownload(baseUrl: string, context: string, owner: string): Promise<void> {
  if (process.env.NODE_ENV === 'production' && remote) await (await remote).cancelDownload(baseUrl, context, owner);
}

export async function searchByWorker(baseUrl: string, context: string, query: string, limit: number): Promise<unknown> {
  return process.env.NODE_ENV === 'production' ? (await worker()).search(baseUrl, context, query, limit) : [];
}

/** Every document the query matches, unranked and with no limit: what the
 * results page counts its kinds from (searchWorker.js, searchAll). */
export async function searchAllByWorker(baseUrl: string, context: string, query: string): Promise<unknown> {
  return process.env.NODE_ENV === 'production' ? (await worker()).searchAll(baseUrl, context, query) : [];
}

/** The glossary's definitions in the downloaded index (empty in development,
 * where there is no index). Call after fetchIndexesByWorker. */
export async function glossaryByWorker(baseUrl: string, context: string): Promise<GlossaryEntry[]> {
  return process.env.NODE_ENV === 'production' ? (await worker()).glossary(baseUrl, context) : [];
}
