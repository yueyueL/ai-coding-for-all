/**
 * What a row without a logo draws in its plate: the icon of the kind of thing
 * it is — a cap for a course, a key for credits and access, a shield for code
 * review and security — rather than an empty frame or two grey letters. The
 * plate carries only the name (data-plate-glyph); src/css/shelf-glyphs.css
 * draws it.
 *
 * WHY AN ICON (owner's brief 2026-10-31). About four in ten rows have no
 * official mark we may publish. An empty plate (/landscape since 2026-10-30)
 * left visible holes and an empty accent ring on Featured rows; grey letters
 * beside real logos read as broken images (owner's brief 2026-10-30). A line
 * icon drawn to the site's own icon rules is plainly not a missing picture,
 * says what the row is, and keeps every name in line with its neighbours'.
 *
 * WHERE IT COMES FROM. Data, never code: a shelf's own `glyph` in
 * data/landscape-source/<pillar>/<shelf>.json, else its group's in
 * data/landscape-source/manifest.json, resolved per shelf by
 * plugins/materials-index.js. A new shelf has an icon without an edit here;
 * validate-landscape keeps every name one src/css/shelf-glyphs.css draws.
 */
import shelfGlyphs from '@generated/materials-index/default/shelf-glyphs.json';

const GLYPHS = shelfGlyphs as Record<string, string | null>;

/** The icon for a row on this shelf, or null for a key no shelf has. */
export function glyphForShelf(shelf: string | null | undefined): string | null {
  return (shelf && GLYPHS[shelf]) || null;
}
