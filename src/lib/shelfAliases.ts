/**
 * Old shelf keys, forwarded to the shelf that replaced them.
 *
 * A shelf key is a public address in four places: /learning?kind=<key>,
 * /landscape#<pillar>-<key>, #shelf-group-<key>-<group> on a section page, and
 * the generated shelf-<key>.json module. Until 2026-09-24 nothing registered an
 * old one, so a renamed shelf failed silently everywhere: measured on the local
 * build, /learning?kind=no-such-shelf rendered "0 of 1575 shown" with a blank
 * Kind select, and /landscape#tools-no-such-shelf went nowhere.
 *
 * data/retired-ids.json now has a `shelves` namespace ('<pillar>/<old>' ->
 * {replacedBy: '<pillar>/<new>'}), plugins/lib/relationships.js reduces it with
 * the same forwardMap that forwards row ids (chains followed to their live end,
 * a loop dropped, a live key never shadowed), and the result reaches the pages
 * as retired-aliases.json `shelves`. These are the pure halves each page needs,
 * so a unit test can drive them without a browser
 * (scripts/test-shelf-aliases.mjs).
 *
 * Only ever consulted AFTER the address matched nothing live: a forward can
 * never hide a real shelf.
 */

/** '<pillar>/<old>' -> '<pillar>/<live>', as retired-aliases.json ships it. */
export type ShelfAliasMap = Readonly<Record<string, string>>;

function split(key: string): [string, string] | null {
  const at = key.indexOf('/');
  if (at <= 0 || at === key.length - 1) return null;
  return [key.slice(0, at), key.slice(at + 1)];
}

/**
 * Bare-key aliases — old key -> live key — for the surfaces that carry only
 * the bare key (?kind=, #shelf-group-). With `pillar`, only forwards that stay
 * inside that pillar: /learning lists Resources alone, so a key that moved to
 * Opportunities has no successor on that page.
 */
export function bareShelfAliases(
  aliases: ShelfAliasMap | null | undefined,
  pillar?: string,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [from, to] of Object.entries(aliases ?? {})) {
    const old = split(from);
    const live = split(to);
    if (!old || !live) continue;
    if (pillar !== undefined && (old[0] !== pillar || live[0] !== pillar)) continue;
    out[old[1]] = live[1];
  }
  return out;
}

export type KindResolution = {
  /** The shelf key to filter on; '' when the value named no shelf at all. */
  shelf: string;
  /**
   * What happened to the value the URL carried, when it was not a live key:
   * `renamed` (forwarded — the page heals its address) or `unknown` (cleared —
   * the page says so in one line instead of showing "0 of N shown").
   */
  notice: null | {kind: 'renamed'; from: string; to: string} | {kind: 'unknown'; from: string};
};

/** /learning's ?kind= value, resolved against the live shelves and the aliases. */
export function resolveKind(
  value: string,
  live: ReadonlySet<string>,
  aliases: Readonly<Record<string, string>>,
): KindResolution {
  if (!value || live.has(value)) return {shelf: value, notice: null};
  const next = Object.hasOwn(aliases, value) ? aliases[value] : undefined;
  if (next && live.has(next)) {
    return {shelf: next, notice: {kind: 'renamed', from: value, to: next}};
  }
  return {shelf: '', notice: {kind: 'unknown', from: value}};
}

/**
 * /landscape's shelf panel anchor, '#<pillar>-<key>'. Returns the live anchor
 * an old one forwards to, or null. `pillars` is the list of pillar keys; the
 * longest match wins so a pillar key that prefixes another cannot misparse.
 */
export function forwardPillarShelfHash(
  hash: string,
  aliases: ShelfAliasMap | null | undefined,
  pillars: readonly string[],
): string | null {
  if (!hash.startsWith('#')) return null;
  let raw: string;
  try {
    raw = decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
  for (const pillar of [...pillars].sort((a, b) => b.length - a.length)) {
    if (!raw.startsWith(`${pillar}-`)) continue;
    const next = aliases?.[`${pillar}/${raw.slice(pillar.length + 1)}`];
    const live = next ? split(next) : null;
    if (live) return `#${live[0]}-${live[1]}`;
  }
  return null;
}

/**
 * A section page's route-group anchor, '#shelf-group-<key>-<group>', when <key>
 * is a retired one. Both halves may contain hyphens, so the registered old keys
 * are tried longest first. Returns the live key and the group, or null — the
 * caller decides whether that group still exists on the new shelf, and sends
 * the reader to the shelf's filter bar (#shelf-filter) when it does not.
 */
export function parseRetiredShelfGroupHash(
  hash: string,
  bareAliases: Readonly<Record<string, string>>,
): {from: string; to: string; group: string} | null {
  const prefix = '#shelf-group-';
  if (!hash.startsWith(prefix)) return null;
  let rest: string;
  try {
    rest = decodeURIComponent(hash.slice(prefix.length));
  } catch {
    return null;
  }
  const olds = Object.keys(bareAliases).sort((a, b) => b.length - a.length);
  for (const old of olds) {
    if (!rest.startsWith(`${old}-`)) continue;
    const group = rest.slice(old.length + 1);
    if (!group) continue;
    return {from: old, to: bareAliases[old], group};
  }
  return null;
}
