declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/hooks/useSearchQuery' {
  interface SearchQueryState {
    searchValue: string;
    searchContext: string;
    searchVersion: string;
    updateSearchPath: (value: string) => void;
    updateSearchContext: (value: string) => void;
  }

  export default function useSearchQuery(): SearchQueryState;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/searchByWorker' {
  export function fetchIndexesByWorker(
    versionUrl: string,
    searchContext: string,
  ): Promise<void>;
  export function searchByWorker(
    versionUrl: string,
    searchContext: string,
    query: string,
    limit: number,
  ): Promise<unknown>;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/highlight' {
  export function highlight(content: string, tokens: string[]): string;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/highlightStemmed' {
  export function highlightStemmed(
    content: string,
    positions: Array<[number, number]>,
    tokens: string[],
    maxLength?: number,
  ): string;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/getStemmedPositions' {
  export function getStemmedPositions(
    metadata: unknown,
    field: string,
  ): Array<[number, number]>;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGenerated' {
  export const Mark: unknown;
  export const searchContextByPaths:
    | Array<
        | string
        | {
            label: string | Record<string, string>;
            path: string;
          }
      >
    | undefined;
  export const useAllContextsWithNoSearchContext: boolean;
}
