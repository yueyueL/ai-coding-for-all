// Docusaurus creates these route-scoped JSON modules during plugin loading
// (plugins/people-evidence.js). `npm run check` deliberately clears
// `.docusaurus` before running `tsc`, so the declarations must exist
// independently of that generated cache.

// data/people.json with every `evidence` array removed. What /people imports
// eagerly: the compact card and every filter need role, publishes, links and
// topics; nothing on the board paints from the evidence bodies.
declare module '@generated/people-evidence/default/people-slim.json' {
  const value: unknown;
  export default value;
}

// Exact source-description search words, requested only for a text query.
// The dictionary/delta-row format is shared with Landscape, while People keeps
// complete normalized whitespace chunks to preserve substring matching.
declare module '@generated/people-evidence/default/people-search-words.json' {
  const value: unknown;
  export default value;
}

// A fixed-size generated map of dynamic imports, one complete source bucket
// per stable ID hash. Importing this map eagerly does not fetch any body.
declare module '@generated/people-evidence/default/people-evidence-loaders.js' {
  const loaders: Array<() => Promise<unknown>>;
  export default loaders;
}

// The introductions /people opens with (2026-10-26): for each newcomer lane's
// hand-chosen people, one dated piece of their work quoted from their record.
declare module '@generated/people-evidence/default/people-intro.json' {
  const value: unknown;
  export default value;
}
