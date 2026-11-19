// plugins/explore-pages.js writes this during plugin loading (homeStartWords
// in plugins/lib/explore-discovery-input.js): the homepage's "Start with a
// word you know", from design/explore/explore-words.yml. Declared here because
// `npm run check` clears `.docusaurus` before `tsc` runs.
declare module '@generated/explore-pages/default/home-start-words.json' {
  const words: ReadonlyArray<{
    label: string;
    node: string;
    kind: 'tool' | 'idea' | 'goal' | 'organization';
    weight: number;
    /** What the word is, in one sentence: the card it opens says the same. */
    what: string;
  }>;
  export default words;
}
