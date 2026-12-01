/**
 * A row's CURRENT home page, for an old <page>#shelf-entry-<id> address.
 *
 * <page>#shelf-entry-<id> is the one row address keyed by page, and it changes
 * whenever a row's shelf is mounted by a different page. Until 2026-09-24 the
 * old address found no target and forwarded nowhere (measured on
 * /docs/learn/courses#shelf-entry-academia-portugal-digital, a row that had
 * moved to learning-platforms at /docs/learn/where-to-learn). The build now
 * emits row-homes.json — {sectionPage: [ids]}, derived from the shelf mounts —
 * and the page fetches it ONLY on a miss, so an ordinary visit pays nothing.
 *
 * The pure halves are here so scripts/test-shelf-aliases.mjs can drive them;
 * the import is the one impure line, and it is cached.
 */

export type RowHomes = Readonly<Record<string, readonly string[]>>;

/** {page: [ids]} -> id -> page. */
export function homeById(homes: RowHomes): Map<string, string> {
  const out = new Map<string, string>();
  for (const [page, ids] of Object.entries(homes)) {
    for (const id of ids) if (!out.has(id)) out.set(id, page);
  }
  return out;
}

const trimSlash = (value: string): string => (value.length > 1 ? value.replace(/\/+$/, '') : value);

/**
 * Where an unmatched '#shelf-entry-<id>' should go, or null to stay.
 *
 * `aliases` is the retired-id map ({oldId: liveId}): a retired row forwards to
 * its successor's home, under the successor's anchor. `base` is the site's
 * baseUrl ('/ai-coding-for-all/'); the homes are site paths without it.
 * Null when the id has no home, or when its home IS this page — the anchor
 * missed here for some other reason, and a reload would loop.
 */
export function rowHomeRedirect({
  hash,
  pathname,
  base,
  homes,
  aliases,
  removed,
}: {
  hash: string;
  pathname: string;
  base: string;
  homes: ReadonlyMap<string, string>;
  aliases?: Readonly<Record<string, string>>;
  removed?: Readonly<Record<string, unknown>>;
}): string | null {
  const prefix = '#shelf-entry-';
  if (!hash.startsWith(prefix)) return null;
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(prefix.length));
  } catch {
    return null;
  }
  if (!id) return null;
  let home = homes.get(id);
  if (!home && aliases && Object.hasOwn(aliases, id)) {
    const next = aliases[id];
    home = homes.get(next);
    if (home) id = next;
  }
  if (!home && removed && Object.hasOwn(removed, id)) {
    return `${base.replace(/\/+$/, '')}/landscape#landscape-entry-${encodeURIComponent(id)}`;
  }
  if (!home) return null;
  const href = `${base.replace(/\/+$/, '')}${home}`;
  if (trimSlash(href) === trimSlash(pathname)) return null;
  return `${href}${prefix}${encodeURIComponent(id)}`;
}

let loading: Promise<Map<string, string>> | null = null;

/** The deferred row-homes chunk, fetched once per page load. */
export function loadRowHomes(): Promise<Map<string, string>> {
  loading ??= import(
    /* webpackChunkName: "row-homes" */ '@generated/materials-index/default/row-homes.json'
  ).then((loaded) => homeById(((loaded as {default?: unknown}).default ?? loaded) as RowHomes));
  // A failed fetch must not wedge every later miss on the same rejection.
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

/**
 * Where an unmatched '#shelf-group-<shelf>-<group>' should go, or null to stay.
 *
 * A route group's anchor is keyed by its SHELF, so when a page stops mounting
 * a shelf (2026-09-24: /docs/tools/technical-inventory became the AI
 * application stack overview and its shelves moved to the layer pages) the old
 * address can be sent to whichever page mounts that shelf now. `pages` is
 * shelf-section-pages.json ({shelfKey: page}); `aliases` maps a retired bare
 * shelf key to its live successor. Both halves of the anchor may contain
 * hyphens, so shelf keys are tried longest first. Null when no known shelf
 * prefixes the anchor, or when the shelf's home IS this page (a reload would
 * loop).
 */
export function shelfGroupRedirect({
  hash,
  pathname,
  base,
  pages,
  aliases,
}: {
  hash: string;
  pathname: string;
  base: string;
  pages: Readonly<Record<string, string>>;
  aliases?: Readonly<Record<string, string>>;
}): string | null {
  const prefix = '#shelf-group-';
  if (!hash.startsWith(prefix)) return null;
  let rest: string;
  try {
    rest = decodeURIComponent(hash.slice(prefix.length));
  } catch {
    return null;
  }
  const keys = [...Object.keys(pages), ...Object.keys(aliases ?? {})].sort(
    (a, b) => b.length - a.length,
  );
  for (const key of keys) {
    if (!rest.startsWith(`${key}-`) || rest.length === key.length + 1) continue;
    const live = Object.hasOwn(pages, key) ? key : aliases?.[key];
    if (!live || !Object.hasOwn(pages, live)) continue;
    const href = `${base.replace(/\/+$/, '')}${pages[live]}`;
    if (trimSlash(href) === trimSlash(pathname)) return null;
    // The hash is passed on unchanged: a retired key's group anchor is
    // rewritten by the destination page's own shelf-alias handling
    // (ShelfLandscape, parseRetiredShelfGroupHash).
    return `${href}${hash}`;
  }
  return null;
}

let loadingPages: Promise<Record<string, string>> | null = null;

/** shelf-section-pages.json, fetched once and only when a group anchor missed. */
export function loadShelfPages(): Promise<Record<string, string>> {
  loadingPages ??= import(
    /* webpackChunkName: "shelf-pages" */ '@generated/materials-index/default/shelf-section-pages.json'
  ).then((loaded) => ((loaded as {default?: unknown}).default ?? loaded) as Record<string, string>);
  loadingPages.catch(() => {
    loadingPages = null;
  });
  return loadingPages;
}
