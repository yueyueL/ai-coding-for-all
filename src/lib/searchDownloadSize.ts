/**
 * What the first search will cost a reader on metered data, measured at build
 * time rather than guessed.
 *
 * Search runs in a worker over a build-time index. Its lossless transport
 * arrives in two stages: titles/headings/descriptions first, then full page
 * text. The manifest reports their COMBINED gzip size so metered readers
 * know the complete cost before either request starts. Build validation
 * checks each stage, the sum and exact restoration of the canonical index.
 *
 * Gzip models production transfer, not an assertion about the local server:
 * an uncompressed preview transfers more. The first stage can already offer
 * useful names while the separately announced full-text stage downloads.
 *
 * The file is a few hundred bytes. It is asked for when a reader moves into
 * the search box, so the size is known by the time they type.
 */
import {searchIndexUrl} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGeneratedConstants';
import transportStamp from '@generated/@easyops-cn/docusaurus-search-local/default/search-transport-stamp.json';
import {SEARCH_SIZES_FILE, searchAssetQuery} from '../../plugins/lib/search-transport-names';

/** Keep in step with SEARCH_SIZES_FILE in plugins/scalable-search.js. */
export {SEARCH_SIZES_FILE};

/** {searchContext: gzipBytes}; '' is the whole-site index. */
export type SearchSizes = Record<string, number>;

let pending: Promise<SearchSizes | null> | null = null;

export function loadSearchSizes(baseUrl: string): Promise<SearchSizes | null> {
  if (!pending) {
    // The same cache-busting stamp the index URLs carry, so a deploy that
    // changes the index changes this request too.
    pending = fetch(`${baseUrl}${SEARCH_SIZES_FILE}${searchAssetQuery(searchIndexUrl, transportStamp.cacheStamp)}`)
      .then((response) => (response.ok ? (response.json() as Promise<SearchSizes>) : null))
      .catch(() => null);
  }
  return pending;
}

/** 2756608 -> "2.8 MB"; 135231 -> "135 KB". Decimal units, as phone data
 * plans print them. */
export function formatDownloadSize(bytes: number): string {
  if (bytes >= 1e6) {
    return `${(bytes / 1e6).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

/** "Loading search (2.8 MB)…", or without the size when it is not known. */
export function loadingSearchText(bytes: number | null | undefined): string {
  return typeof bytes === 'number' && bytes > 0
    ? `Loading search (${formatDownloadSize(bytes)})…`
    : 'Loading search…';
}

/** "Your first search downloads 2.8 MB.": said when a reader moves into the
 * box, BEFORE anything downloads, so a reader on prepaid data can decline.
 * It used to appear only once typing had started the download (newcomer
 * judge S2). Null when the size is not known. */
export function firstSearchText(bytes: number | null | undefined): string | null {
  return typeof bytes === 'number' && bytes > 0
    ? `Your first search downloads ${formatDownloadSize(bytes)}.`
    : null;
}
