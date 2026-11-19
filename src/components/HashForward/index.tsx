import {useEffect} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import retiredAliases from '@generated/materials-index/default/retired-aliases.json';
import {
  loadRowHomes,
  loadShelfPages,
  rowHomeRedirect,
  shelfGroupRedirect,
} from '@site/src/lib/rowHomes';
import {bareShelfAliases} from '@site/src/lib/shelfAliases';

const ROW_ALIASES = (retiredAliases as {landscape?: Record<string, string>}).landscape ?? {};
const REMOVED_ROWS = (retiredAliases as {removed?: Record<string, unknown>}).removed ?? {};
const SHELF_ALIASES = bareShelfAliases(
  (retiredAliases as {shelves?: Record<string, string>}).shelves,
);

/**
 * Sends an in-page anchor that has moved to the page that now holds it.
 *
 * /docs/tools carried the whole technical inventory until 2026-09-23, so
 * shared links, exports and indexed anchors of the form
 * /docs/tools#shelf-entry-<id> exist in the wild. A server redirect cannot see
 * a fragment; this can. `replace` keeps the dead address out of history.
 *
 * `byRowHome` (2026-09-24) resolves a #shelf-entry-<id> PER ROW, through the
 * deferred row-homes chunk (src/lib/rowHomes.ts), so a page that stops
 * mounting several shelves can send each old row address to whichever page
 * mounts that row's shelf now. `byShelfHome` (2026-09-24) does the same for a
 * route group, #shelf-group-<shelf>-<group>, through shelf-section-pages.json:
 * /docs/tools/technical-inventory stopped mounting its shelves when it became
 * the AI application stack overview. `to` stays the answer for every other
 * prefix, for an address neither chunk knows, and if a chunk fails to load.
 */
export default function HashForward({
  prefixes,
  to,
  byRowHome = false,
  byShelfHome = false,
}: {
  prefixes: readonly string[];
  to: string;
  byRowHome?: boolean;
  byShelfHome?: boolean;
}): null {
  const target = useBaseUrl(to);
  const base = useBaseUrl('/');
  const key = prefixes.join('|');
  useEffect(() => {
    const {hash, pathname} = window.location;
    if (!key.split('|').some((prefix) => hash.startsWith(prefix))) return;
    const fallback = () => window.location.replace(
      rowHomeRedirect({hash, pathname, base, homes: new Map(), removed: REMOVED_ROWS}) ?? target + hash,
    );
    if (byRowHome && hash.startsWith('#shelf-entry-')) {
      loadRowHomes()
        .then((homes) => {
          const url = rowHomeRedirect({hash, pathname, base, homes, aliases: ROW_ALIASES, removed: REMOVED_ROWS});
          if (url) window.location.replace(url);
          else fallback();
        })
        .catch(fallback);
      return;
    }
    if (byShelfHome && hash.startsWith('#shelf-group-')) {
      loadShelfPages()
        .then((pages) => {
          const url = shelfGroupRedirect({hash, pathname, base, pages, aliases: SHELF_ALIASES});
          if (url) window.location.replace(url);
          else fallback();
        })
        .catch(fallback);
      return;
    }
    fallback();
  }, [key, target, base, byRowHome, byShelfHome]);
  return null;
}
