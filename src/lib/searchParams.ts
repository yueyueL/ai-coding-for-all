/**
 * Parse a location.search that another component may have malformed.
 *
 * The navbar search (@easyops-cn/docusaurus-search-local) appends
 * `?_highlight=<token>` to a suggestion's URL, and for catalogue rows and
 * people that URL already carries `?q=`. The result is
 * `/people?q=Andrej Karpathy?_highlight=karpathy`, which URLSearchParams reads
 * as a search for "Andrej Karpathy?_highlight=karpathy": measured 2026-09-23,
 * every navbar suggestion for a person or a directory row opened on an empty
 * filter ("0 of 992 shown"). /search fixed its own links in
 * src/theme/SearchPage; this repairs the navbar's, and any link already shared
 * in that form. A raw '?' after the first can only be a separator here —
 * URLSearchParams always encodes a literal question mark as %3F.
 */
export function readSearchParams(search: string): URLSearchParams {
  const head = search.startsWith('?') ? '?' : '';
  const body = head ? search.slice(1) : search;
  return new URLSearchParams(body.replaceAll('?', '&'));
}

/**
 * What a reader typed into a map's own search box before the page hydrated.
 *
 * The box is in the server HTML and looks ready seconds before its scripts
 * arrive — 5 to 8 s on a cheap phone (weight judge, 2026-10-17). Its text
 * survived hydration, but each map then set its query from the address, which
 * named no search, and the controlled box emptied under the reader, the board
 * still unfiltered. The navbar search already treats such text as a search
 * (src/theme/SearchBar). A map reads it once, on mount, before it applies the
 * address, and only when the address names no search of its own, so a shared
 * link still wins.
 */
export function typedBeforeHydration(id: string): string {
  if (typeof document === 'undefined') return '';
  const input = document.getElementById(id);
  return input instanceof HTMLInputElement ? input.value : '';
}
