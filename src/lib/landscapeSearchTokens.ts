/** Already-tokenized residual facts, dictionary encoded at build time. */
export interface LandscapeSearchIndex {
  dictionary: string[];
  rows: Record<string, number[]>;
}

export function decodeLandscapeSearchIndex(index: LandscapeSearchIndex): Record<string, string[]> {
  return Object.fromEntries(Object.entries(index.rows).map(([id, differences]) => {
    let position = 0;
    return [id, differences.map((difference) => {
      position += difference;
      if (!Number.isInteger(difference) || difference < 0 || position >= index.dictionary.length) {
        throw new Error(`Invalid Landscape search token for ${id}`);
      }
      return index.dictionary[position];
    })];
  }));
}
