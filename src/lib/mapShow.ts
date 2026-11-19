/**
 * HOW A MAP SHOWS ITS TILES: "Names" (the default) or "Icons only", chosen
 * per map and remembered in this browser — the pure half. The switch and the
 * hook are in src/components/MapTile/show.tsx; the pre-paint script below is
 * added to every page by docusaurus.config.ts (`headTags`).
 *
 * WHAT IT IS. A display preference, like the color theme, and stored the same
 * way: one localStorage key, applied to <html> before the first paint as
 * `data-show-<map>="icons"`, which the maps' stylesheets read. It is never in
 * the address, on purpose. The address says WHAT the reader is looking at —
 * a search, a filter, a mode, an open card — and a shared link must not force
 * a presentation on whoever opens it; a switch that wrote the URL would also
 * add history steps, so Back would flip views instead of leaving the page.
 * (/learning's and /people's URL writers rebuild the query from known keys
 * only, so a `?show=` would be dropped at the first filter change anyway.)
 *
 * WHY BEFORE PAINT. Without it a returning reader who chose icons got a page
 * of names and then, at hydration, a 33,194 -> 22,586px reflow of /landscape
 * (measured 2026-10-16). The script is the same pattern Docusaurus's own theme
 * script uses for `data-theme`, and it sets attributes on <html> only, which
 * survive client-side navigation between pages.
 *
 * HOW IT HEALS. Every read and write is the caller's to try/catch (storage
 * throws in some privacy modes); anything that is not a map of known map names
 * to "icons" is ignored and rewritten without it. "names" is stored as the
 * absence of an entry, so the default needs no storage at all.
 *
 * Pure, so scripts/test-map-show.mjs runs it under Node — including the head
 * script itself, against the same stored values readMapShow is given.
 */

/** The maps that offer the switch, in the order the site lists them. */
export const MAP_SHOW_MAPS = ['landscape', 'learning', 'people'] as const;
export type MapShowMap = (typeof MAP_SHOW_MAPS)[number];

/** What a map shows. Names is the default everywhere: the judged comparison
 * of 2026-09-27 found named tiles better for finding and telling apart, and
 * 38-41% of /landscape's and /learning's tiles have no logo of their own. */
export type MapShow = 'names' | 'icons';

/** One key for the three maps, holding e.g. {"landscape":"icons"}. */
export const MAP_SHOW_STORAGE_KEY = 'aicfa.mapShow';

/** The attribute on <html> a map's stylesheet reads is this prefix and the
 * map's name, set to ICONS: html[data-show-learning="icons"]. */
const ATTRIBUTE_PREFIX = 'data-show-';
const ICONS: MapShow = 'icons';

/** The attribute on <html> that a map's stylesheet reads. */
export function mapShowAttribute(map: MapShowMap): string {
  return `${ATTRIBUTE_PREFIX}${map}`;
}

/** What `Storage` offers that this module uses, so a test can pass a fake. */
export type MapShowStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

type Choices = Partial<Record<MapShowMap, 'icons'>>;

/**
 * The stored choices, and whether the stored text needs rewriting: it is not
 * JSON, not an object, or carries a name or value this version does not know
 * (an old key, a hand edit, "grid" from a version that never shipped). Own
 * properties only — the same set the head script's `s[m] === 'icons'` sees,
 * because JSON.parse never builds a prototype chain.
 */
export function parseMapShow(raw: string | null): {choices: Choices; heal: boolean} {
  if (raw === null) return {choices: {}, heal: false};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {choices: {}, heal: true};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {choices: {}, heal: true};
  }
  const choices: Choices = {};
  let heal = false;
  for (const [key, value] of Object.entries(parsed)) {
    if ((MAP_SHOW_MAPS as readonly string[]).includes(key) && value === 'icons') {
      choices[key as MapShowMap] = 'icons';
    } else {
      heal = true;
    }
  }
  if (Object.keys(choices).length === 0) heal = true;
  return {choices, heal};
}

/** The text to store for `choices`, or null to remove the key altogether. */
export function serializeMapShow(choices: Choices): string | null {
  const kept: Choices = {};
  for (const map of MAP_SHOW_MAPS) if (choices[map] === 'icons') kept[map] = 'icons';
  return Object.keys(kept).length > 0 ? JSON.stringify(kept) : null;
}

/** Write `choices`, or remove the key when nothing is chosen. Throws what
 * the storage throws. */
function store(storage: MapShowStorage, choices: Choices): void {
  const text = serializeMapShow(choices);
  if (text === null) storage.removeItem(MAP_SHOW_STORAGE_KEY);
  else storage.setItem(MAP_SHOW_STORAGE_KEY, text);
}

/**
 * The map's stored choice, healing the stored text on the way. Throws what
 * the storage throws; the caller falls back to what this page view chose.
 */
export function readMapShow(storage: MapShowStorage, map: MapShowMap): MapShow {
  const {choices, heal} = parseMapShow(storage.getItem(MAP_SHOW_STORAGE_KEY));
  if (heal) store(storage, choices);
  return choices[map] === 'icons' ? 'icons' : 'names';
}

/** Remember `show` for `map`, keeping the other maps' choices. Throws what
 * the storage throws. */
export function writeMapShow(storage: MapShowStorage, map: MapShowMap, show: MapShow): void {
  const {choices} = parseMapShow(storage.getItem(MAP_SHOW_STORAGE_KEY));
  if (show === 'icons') choices[map] = 'icons';
  else delete choices[map];
  store(storage, choices);
}

/**
 * The inline script that applies the stored choices before first paint.
 *
 * Written from the constants above, never by hand, so the key, the map names
 * and the one value it honors cannot drift from what the switch writes;
 * scripts/test-map-show.mjs runs this exact text against the stored values it
 * gives readMapShow and requires the same answer for every map. It only ever
 * ADDS an attribute: a stale one is removed by the switch's hook when the map
 * mounts. About 230 characters, on every page, because a reader may arrive on
 * any page and reach a map by client-side navigation.
 */
export function mapShowHeadScript(): string {
  const maps = JSON.stringify(MAP_SHOW_MAPS);
  const key = JSON.stringify(MAP_SHOW_STORAGE_KEY);
  const prefix = JSON.stringify(ATTRIBUTE_PREFIX);
  const icons = JSON.stringify(ICONS);
  return (
    `(function(){try{var s=JSON.parse(localStorage.getItem(${key}));` +
    `if(!s||typeof s!=="object")return;${maps}.forEach(function(m){` +
    `if(s[m]===${icons})document.documentElement.setAttribute(${prefix}+m,${icons})})}catch(e){}})();`
  );
}
