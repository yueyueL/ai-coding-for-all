// The parts of @easyops-cn/docusaurus-search-local 0.55.3 that the navbar
// search (src/theme/SearchBar) imports by path. The package ships no types
// for its client internals; src/theme/SearchPage/search-local.d.ts declares
// the ones the search page shares (the worker, highlighting, three generated
// options), and these declarations merge with those.

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGenerated' {
  export const searchBarShortcut: boolean;
  export const searchBarShortcutHint: boolean;
  export const searchBarShortcutKeymap: string;
  export const searchBarPosition: 'left' | 'right';
  export const docsPluginIdForPreferredVersion: string | undefined;
  export const hideSearchBarWithNoSearchContext: boolean;
  export const explicitSearchResultPath: boolean;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGeneratedConstants' {
  export const searchIndexUrl: string;
  export const searchResultLimits: number;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/normalizeContextByPath' {
  export function normalizeContextByPath(
    context: string | {label: string | Record<string, string>; path: string},
    currentLocale: string,
  ): {label: string; path: string};
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/keymap' {
  export interface ParsedKeymap {
    key: string;
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
    meta: boolean;
  }
  export function parseKeymap(keymap: string): ParsedKeymap;
  export function matchesKeymap(event: KeyboardEvent, keymap: ParsedKeymap): boolean;
  export function getKeymapHints(keymap: string, isMac: boolean): string[];
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/platform' {
  export function isMacPlatform(): boolean;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/utils/escapeHtml' {
  export function escapeHtml(unsafe: string): string;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/SearchBar/icons' {
  export const iconTitle: string;
  export const iconHeading: string;
  export const iconContent: string;
  export const iconAction: string;
  export const iconTreeInter: string;
  export const iconTreeLast: string;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/SearchBar/EmptyTemplate' {
  export function EmptyTemplate(): string;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/SearchBar/SearchBar.module.css' {
  const classes: Record<string, string>;
  export default classes;
}

declare module '@easyops-cn/docusaurus-search-local/dist/client/client/theme/LoadingRing/LoadingRing' {
  import type {ReactNode} from 'react';
  export default function LoadingRing(props: {className?: string}): ReactNode;
}

declare module '@easyops-cn/autocomplete.js' {
  const autoComplete: ((...args: unknown[]) => unknown) & {noConflict?: () => void};
  export default autoComplete;
  export const noConflict: (() => void) | undefined;
}
