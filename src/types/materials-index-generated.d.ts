// Docusaurus creates these route-scoped JSON modules during plugin loading.
// `npm run check` deliberately clears `.docusaurus` before running `tsc`, so
// the declarations must exist independently of that generated cache.
declare module '@generated/materials-index/default/entries.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/materials-index/default/navigator-entries.json' {
  const value: unknown;
  export default value;
}

// The rows each navigator can show, split from navigator-entries.json so a
// page does not ship the other page's data.
declare module '@generated/materials-index/default/language-navigator-entries.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/materials-index/default/opportunity-navigator-entries.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/materials-index/default/tag-counts.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/materials-index/default/landscape.json' {
  const value: unknown;
  export default value;
}

// {tracks, field, plates}: the Landscape's layout, decided at build time from
// entry counts (plugins/lib/plate-layout.js buildAtlasLayout). The page
// narrows it (src/pages/landscape.tsx ATLAS).
declare module '@generated/materials-index/default/landscape-atlas.json' {
  const value: unknown;
  export default value;
}

// Lossless route companions; the readable projections above/below remain
// audit inputs. The shared codec restores the complete tree before rendering.
declare module '@generated/materials-index/default/landscape-transport.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/materials-index/default/learning-transport.json' {
  const value: unknown;
  export default value;
}

// The fact bodies of every entry whose card defers to a section page. Split
// out of landscape.json because their prose was 789 of that module's 1,410 KiB
// gzip while the map never renders it. Only comparisons request the prose;
// related search requests the separate residual-token projection below.
declare module '@generated/materials-index/default/landscape-facts.json' {
  const value: unknown;
  export default value;
}

// Created by materials-index at build, after the cold check's typecheck step.
// The decoder validates the versioned dictionary/delta payload at runtime.
declare module '@generated/materials-index/default/landscape-search-tokens.json' {
  const value: unknown;
  export default value;
}

// {sectionPage: [row ids]} for every row on a mounted shelf. Imported only on
// a #shelf-entry-<id> miss (src/lib/rowHomes.ts), so a row whose shelf moved to
// another page is still reachable from its old address.
declare module '@generated/materials-index/default/row-homes.json' {
  const homes: Record<string, string[]>;
  export default homes;
}

declare module '@generated/materials-index/default/landscape-summary.json' {
  const value: unknown;
  export default value;
}

// The resources pillar projected for /learning: the same rows the shelf pages
// render, narrowed to the fields that map needs.
declare module '@generated/materials-index/default/learning-index.json' {
  const value: unknown;
  export default value;
}

// One module per landscape shelf, emitted by plugins/materials-index.js so a
// section page can host a scoped landscape without importing the whole map.
declare module '@generated/materials-index/default/shelf-*.json' {
  const shelf: {
    key: string;
    label: string;
    categoryKey: string;
    categoryLabel: string;
    group?: string;
    items: unknown[];
  };
  export default shelf;
}

declare module '@generated/materials-index/default/shelf-section-pages.json' {
  const map: Record<string, string>;
  export default map;
}

// Label and live count per shelf, and nothing else. The pillar landing pages
// show a chooser of shelves with the number each holds; importing the shelf
// modules to get that number put every item's summary, facts and topics into
// their JavaScript bundle. An exact declaration wins over the `shelf-*.json`
// wildcard above, the same way shelf-section-pages.json does.
declare module '@generated/materials-index/default/shelf-summaries.json' {
  const summaries: Record<
    string,
    {key: string; label: string; count: number}
  >;
  export default summaries;
}

// Each person's `works` from data/people.json, resolved to catalogue rows —
// only the people who declare any. /people prints it as "On this site:" in the
// open card; the /people/evidence/ appendix reads the same file at postBuild.
declare module '@generated/materials-index/default/people-works.json' {
  const works: Record<
    string,
    {id: string; name: string; href: string; kind?: string; pick?: boolean; own?: boolean}[]
  >;
  export default works;
}

// {personId: [{id, name, href}]} — each person's `covers`, the tools their
// recorded work is about, resolved by plugins/lib/relationships.js. /people
// prints them in the open card and filters on them with ?tool=.
declare module '@generated/materials-index/default/people-covers.json' {
  const covers: Record<string, {id: string; name: string; href: string}[]>;
  export default covers;
}

// {languageKey: entries} over the rows /learning filters — the count behind
// /people's link to the same language on the learning landscape.
declare module '@generated/materials-index/default/learning-language-counts.json' {
  const counts: Record<string, number>;
  export default counts;
}

// data/retired-ids.json reduced to {oldId: liveId} per namespace, for the hash
// handlers that forward an old bookmark to what replaced it. Never anchors.
// `shelves` is keyed '<pillar>/<key>' on both sides (src/lib/shelfAliases.ts
// derives the bare-key forms the pages carry).
declare module '@generated/materials-index/default/retired-aliases.json' {
  const aliases: {
    landscape: Record<string, string>;
    people: Record<string, string>;
    shelves?: Record<string, string>;
  };
  export default aliases;
}

// {rowId: BCP-47 code}: the rows that record the language their name is
// written in (`nameLanguage` in data/landscape-source), for EntryName.
declare module '@generated/materials-index/default/name-languages.json' {
  const nameLanguages: Record<string, string>;
  export default nameLanguages;
}

// {shelfKey: icon name}: what a row without a logo draws (src/lib/entryGlyph.ts),
// a shelf's own `glyph` or its group's in data/landscape-source.
declare module '@generated/materials-index/default/shelf-glyphs.json' {
  const shelfGlyphs: Record<string, string | null>;
  export default shelfGlyphs;
}
