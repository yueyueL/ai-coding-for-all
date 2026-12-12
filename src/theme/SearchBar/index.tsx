/**
 * The navbar search. Ejected from @easyops-cn/docusaurus-search-local 0.55.3
 * (dist/client/client/theme/SearchBar/SearchBar.jsx and index.jsx), with the
 * worker, the dropdown library and the stylesheet still imported from the
 * package, because the things below live inside the component and no wrapper
 * can reach them.
 *
 * 1. IT SEARCHES THE WHOLE SITE, ON EVERY PAGE (2026-11-11). It used to search
 *    the section a page sat in, silently: on a tool page ⌘K said "Searching
 *    Tools" in small grey text, and a developer on that day's visitor journey
 *    lost four queries to it before noticing. The section scope stays as an
 *    explicit chip the reader turns on ("Only in Tools", aria-pressed), which
 *    also downloads the section's smaller index; it is off on every page load.
 *
 * 2. ENTER OPENS THE RESULTS PAGE for the typed text, unless the reader moved
 *    onto a suggestion with the arrow keys first. Enter used to open the first
 *    suggestion: "MCP" + Enter landed on the Landscape filtered to Playwright
 *    MCP. A pointer resting on a row does not count as choosing it.
 *
 * 3. EACH SUGGESTION SAYS WHAT IT IS: a glyph and a word (Tool, Course,
 *    Opportunity, Person, Guide…; src/lib/searchKinds.ts) and one short line
 *    (a page's description, a catalogue row's shelf and fact, a person's
 *    role). Several matches on one page are one row, the page's best. A query
 *    that names a glossary term ("agent", "what is MCP") shows the definition
 *    first; the results follow unchanged.
 *
 * 4. THE EMPTY BOX OFFERS THE HEADER'S SUBJECTS, from src/data/siteNav.ts,
 *    with what the first search will download — and downloads nothing.
 *
 * 5. THE INDEX LOADS WHEN THE READER TYPES — never on focus, hover or the
 *    shortcut (upstream fetched it on mouseenter and focus; 2,692 KiB gzip,
 *    reader walks 2026-10-16). Focus fetches only the few-hundred-byte size
 *    file (src/lib/searchDownloadSize.ts), and while it loads the box says
 *    what it weighs ("Loading search (2.2 MB)…"), to a screen reader too.
 *
 * 6. FOCUS COMES BACK ONLY IF THE LOAD TOOK IT. The dropdown library re-mounts
 *    the input when it starts, which blurs it mid-typing (WebKit without a
 *    blur event). The decision is made right before the re-mount: if the input
 *    had focus then and lost it, it gets it back with its caret where it was.
 *
 * 7. SMALL FIXES kept from earlier rounds: Escape closes the list and leaves
 *    focus in the box; Tab moves on (never opens a suggestion); the ✕ is named
 *    "Clear the search", is as tall as the box and works on a phone; the
 *    package's two colours that failed AA use the site's tokens; the selected
 *    row is the site's selected tint, never a filled blue.
 */
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import useIsomorphicLayoutEffect from '@docusaurus/useIsomorphicLayoutEffect';
import {useHistory, useLocation} from '@docusaurus/router';
import Translate, {translate} from '@docusaurus/Translate';
import {
  DocsPreferredVersionContextProvider,
  useActivePlugin,
  useActiveVersion,
} from '@docusaurus/plugin-content-docs/client';
import {
  fetchIndexesByWorker,
  fetchCompleteIndexesByWorker,
  cancelSearchDownload,
  glossaryByWorker,
  searchByWorker,
  type GlossaryEntry,
} from '@site/src/lib/searchByWorker';
import {
  Mark,
  docsPluginIdForPreferredVersion,
  searchBarPosition,
  searchBarShortcut,
  searchBarShortcutHint,
  searchBarShortcutKeymap,
  searchContextByPaths,
} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGenerated';
import {searchResultLimits} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGeneratedConstants';
import {normalizeContextByPath} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/normalizeContextByPath';
import {
  getKeymapHints,
  matchesKeymap,
  parseKeymap,
} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/keymap';
import {isMacPlatform} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/platform';
import {escapeHtml} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/escapeHtml';
import {highlight} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/highlight';
import LoadingRing from '@easyops-cn/docusaurus-search-local/dist/client/client/theme/LoadingRing/LoadingRing';
import upstream from '@easyops-cn/docusaurus-search-local/dist/client/client/theme/SearchBar/SearchBar.module.css';
import Icon, {type IconName} from '@site/src/components/Icon';
import {
  KINDS,
  SEARCH_DESTINATIONS,
  factBeside,
  SEARCH_ICONS,
  filterForSection,
  kindOf,
  matchGlossary,
  type ResultKind,
} from '@site/src/lib/searchKinds';
import {kindWord} from '@site/src/lib/searchWords';
import {
  firstSearchText,
  loadSearchSizes,
  loadingSearchText,
  type SearchSizes,
} from '@site/src/lib/searchDownloadSize';
import styles from './styles.module.css';

const SEARCH_PARAM_HIGHLIGHT = '_highlight';

/** Latin letters with the accented forms mark.js folds under its own
 * `diacritics` option, which the whole-word pattern below stands in for. */
const ACCENTED_LETTERS = [
  'aàáảãạăằắẳẵặâầấẩẫậäåāą', 'cçćč', 'dđď', 'eèéẻẽẹêềếểễệëěēę', 'iìíỉĩịîïī', 'lł', 'nñňń',
  'oòóỏõọôồốổỗộơởỡớờợöøō', 'rř', 'sšśșş', 'tťțţ', 'uùúủũụưừứửữựûüůū', 'yýỳỷỹỵÿ', 'zžżź',
];

/** A typed word as a pattern that also matches its accented spellings
 * ("andre" finds "André"), with everything a pattern reads specially
 * escaped. Only what is special outside a class is escaped: under the "u"
 * flag an escaped hyphen there ("few\-shot") is an error. */
function accentFolded(word: string): string {
  return [...word]
    .map((character) => {
      const letters = ACCENTED_LETTERS.find((group) => group.includes(character.toLowerCase()));
      return letters ? `[${letters}]` : character.replace(/[.*+?^${}()|[\]\\]/g, (special) => `\\${special}`);
    })
    .join('');
}

/** The theme renders <SearchBar /> with no props; the package also accepts
 * this callback from older navbars, and so does this copy. */
type Props = {handleSearchBarToggle?: (expanded: boolean) => void};

// SearchDocumentType in the package's shared/interfaces.js: which partition of
// the index a result came from.
const TITLE = 0;
const HEADING = 1;

// How long typing must pause before the screen reader hears the count, so a
// word typed letter by letter is not read out eight times.
const ANNOUNCE_PAUSE_MS = 600;

// The worker returns matches, several per page; the dropdown shows one row
// per page. Ask for enough matches that collapsing still fills the list.
const MATCHES_PER_ROW = 4;

interface SearchDocument {
  i: number;
  t: string;
  u: string;
  h?: string;
  s?: string;
  b?: string[];
  p?: number;
  d?: string;
  k?: string;
  l?: string;
}

interface SearchResult {
  document: SearchDocument;
  type: number;
  page?: SearchDocument | false;
  metadata: Record<string, Record<string, {position: Array<[number, number]>}>>;
  tokens: string[];
  /** Set on the glossary row the dropdown puts first. */
  definition?: GlossaryEntry;
}

interface AutocompleteInstance {
  autocomplete: {
    open(): void;
    close(): void;
    destroy(): void;
    setVal(value: string): void;
  };
  on(event: string, handler: (...args: never[]) => void): AutocompleteInstance;
}

type AutocompleteFactory = (
  input: HTMLInputElement,
  options: Record<string, unknown>,
  datasets: Array<Record<string, unknown>>,
) => AutocompleteInstance;

async function fetchAutoCompleteJS(): Promise<AutocompleteFactory> {
  const module = await import('@easyops-cn/autocomplete.js');
  const autoComplete = module.default;
  if (autoComplete.noConflict) {
    // For webpack v5 since docusaurus v2.0.0-alpha.75
    autoComplete.noConflict();
  } else if (module.noConflict) {
    module.noConflict();
  }
  return autoComplete as unknown as AutocompleteFactory;
}

/** The page a match belongs to: itself for a title, else its page. */
function pageOf(result: SearchResult): SearchDocument {
  return result.type === TITLE || !result.page ? result.document : result.page;
}

/**
 * One row per page. The worker's order is kept: a page's title match comes
 * before its headings, so the first match of a page is the one that best
 * says why it is here, and a heading match keeps its anchor.
 */
function onePerPage(results: SearchResult[], limit: number): SearchResult[] {
  const seen = new Set<string>();
  const rows: SearchResult[] = [];
  for (const result of results) {
    const page = pageOf(result);
    if (seen.has(page.u)) continue;
    seen.add(page.u);
    rows.push(result);
    if (rows.length >= limit) break;
  }
  return rows;
}

/** The one short line under a row's name. */
function lineFor(result: SearchResult): string {
  const page = pageOf(result);
  const fact = factBeside(page.b, page.l);
  const about = page.l
    ? [...(page.b ?? []), ...(fact ? [fact] : [])].join(' · ')
    : page.d ?? (page.b ?? []).join(' › ');
  if (result.type === TITLE) return about;
  // A match in a heading or a section's text: where on the page, then what
  // the page is.
  const section = result.type === HEADING ? result.document.t : result.document.s;
  return section && section !== page.t ? [section, about].filter(Boolean).join(' — ') : about;
}

/** Matched words in a name drawn in the strong weight, never in colour
 * (coloured words belong to the Explore cloud; DESIGN.md §5). */
const strongMatches = (html: string): string => html.replace(/<mark>/g, `<mark class="${styles.match}">`);

function SearchBar({handleSearchBarToggle}: Props): ReactNode {
  const isBrowser = useIsBrowser();
  const {
    siteConfig: {baseUrl},
    i18n: {currentLocale},
  } = useDocusaurusContext();
  // It returns undefined for non-docs pages.
  const activePlugin = useActivePlugin();
  let versionUrl = baseUrl;
  const activeVersion = useActiveVersion(
    activePlugin?.pluginId ?? docsPluginIdForPreferredVersion,
  );
  if (activeVersion && !activeVersion.isLast) {
    versionUrl = `${activeVersion.path}/`;
  }
  const history = useHistory();
  const location = useLocation();
  const searchBarRef = useRef<HTMLInputElement | null>(null);
  const searchRootRef = useRef<HTMLDivElement | null>(null);
  const scopeActionRef = useRef<HTMLDivElement | null>(null);
  const glyphsRef = useRef<HTMLDivElement | null>(null);
  const indexStateMap = useRef(new Map<string, 'loading' | 'done'>());
  const glossaries = useRef(new Map<string, Promise<GlossaryEntry[]>>());
  const search = useRef<AutocompleteInstance | null>(null);
  const restoringInputFocus = useRef(false);
  // Enter opens a suggestion only after the arrow keys moved onto one.
  const arrowChose = useRef(false);
  const [loading, setLoading] = useState(false);
  const [bodyLoading, setBodyLoading] = useState(false);
  const bodyPending = useRef(false);
  const bodyFailed = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const retrySuggestions = useRef<(() => void) | null>(null);
  // The contexts whose index has landed in this page view: no first-search
  // cost is left to warn about there.
  const [indexReady, setIndexReady] = useState<Record<string, true>>({});
  const [inputValue, setInputValue] = useState('');
  const didSyncHighlights = useRef(false);
  const initialHighlightLocation = useRef(location.pathname + location.search);
  const [focused, setFocused] = useState(false);
  // A phone with enlarged text (root text 150% or more): the open field
  // takes the logo's place too, or "python course" read "course" at 200%
  // (review 2, 2026-11-12). Measured while the box is open; the CSS that
  // uses it is in styles.module.css (data-search-cramped).
  const [cramped, setCramped] = useState(false);
  useEffect(() => {
    if (!focused) {
      setCramped(false);
      return undefined;
    }
    const measure = () => {
      const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setCramped(window.innerWidth <= 576 && rootPx >= 24);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [focused]);
  // Escape in the empty box puts the list of destinations away until the
  // reader comes back to the box.
  const [destinationsDismissed, setDestinationsDismissed] = useState(false);
  const [sizes, setSizes] = useState<SearchSizes | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const announceTimer = useRef<number | undefined>(undefined);
  // The section this page sits in, if any; searched only when the reader
  // turns the chip on (`scoped`). The effective scope is `searchContext`.
  const [sectionContext, setSectionContext] = useState('');
  const [scoped, setScoped] = useState(false);
  const searchContext = scoped ? sectionContext : '';
  const prevSearchContext = useRef('');
  const [searchContextReady, setSearchContextReady] = useState(false);
  const bootstrapSearchPending = useRef(false);
  const prevVersionUrl = useRef(baseUrl);

  useEffect(() => {
    if (!Array.isArray(searchContextByPaths)) {
      if (prevVersionUrl.current !== versionUrl) {
        // Reset index state map once version url is changed.
        indexStateMap.current.delete('');
        prevVersionUrl.current = versionUrl;
      }
      setSearchContextReady(true);
      return;
    }
    let nextSection = '';
    if (location.pathname.startsWith(versionUrl)) {
      const uri = location.pathname.substring(versionUrl.length);
      for (const item of searchContextByPaths) {
        const contextPath = typeof item === 'string' ? item : item.path;
        if (uri === contextPath || uri.startsWith(`${contextPath}/`)) {
          nextSection = contextPath;
          break;
        }
      }
    }
    setSectionContext((previous) => {
      // A new section starts unscoped: the chip is the reader's choice for
      // this section, never carried to another.
      if (previous !== nextSection) setScoped(false);
      return nextSection;
    });
    setSearchContextReady(true);
  }, [location.pathname, versionUrl]);

  /** Say `text` once: emptied first, so the same words twice are read twice. */
  const announce = useCallback((text: string, delay = 0) => {
    if (announceTimer.current !== undefined) {
      window.clearTimeout(announceTimer.current);
    }
    announceTimer.current = window.setTimeout(() => {
      setAnnouncement('');
      announceTimer.current = window.setTimeout(() => {
        setAnnouncement(searchBarRef.current?.value.trim() ? text : '');
        announceTimer.current = undefined;
      }, 100);
    }, delay);
  }, []);

  useEffect(
    () => () => {
      if (announceTimer.current !== undefined) {
        window.clearTimeout(announceTimer.current);
      }
    },
    [],
  );

  const sectionLabel = sectionContext
    ? normalizeContextByPath(
        searchContextByPaths?.find((entry) => (typeof entry === 'string' ? entry : entry.path) === sectionContext) ?? sectionContext,
        currentLocale,
      ).label
    : null;

  /** The results page for `query`, in the scope the reader chose. */
  const resultsPath = useCallback(
    (query: string) => {
      const params = new URLSearchParams();
      params.set('q', query);
      if (searchContext) params.set('kind', filterForSection(searchContext));
      return `${baseUrl}search?${params.toString()}`;
    },
    [baseUrl, searchContext],
  );

  /** A glyph from the shared Icon set, as markup for the dropdown's rows
   * (the library takes HTML strings): copied from a hidden set of <Icon>s
   * this component renders once the index is loading, so no drawing is
   * written twice. */
  const glyph = useCallback((name: IconName): string => {
    return glyphsRef.current?.querySelector(`[data-glyph="${name}"]`)?.innerHTML ?? '';
  }, []);

  const glossaryFor = useCallback(
    (context: string): Promise<GlossaryEntry[]> => {
      let pending = glossaries.current.get(context);
      if (!pending) {
        pending = glossaryByWorker(versionUrl, context).catch(() => []);
        glossaries.current.set(context, pending);
      }
      return pending;
    },
    [versionUrl],
  );

  const loadIndex = useCallback(async () => {
    if (!searchContextReady) {
      bootstrapSearchPending.current = true;
      return;
    }
    if (indexStateMap.current.get(searchContext)) {
      // Do not load the index (again) if it is already loaded or loading.
      return;
    }
    indexStateMap.current.set(searchContext, 'loading');
    setLoadError(false);
    // A scope change rebuilds the dropdown: destroying the old one unwraps
    // the input, which takes focus from a reader who just pressed the chip.
    // Give it straight back, caret and all, so the box stays open.
    const before = searchBarRef.current;
    const focusedBefore = Boolean(before && document.activeElement === before);
    const caretBefore = focusedBefore && before ? [before.selectionStart, before.selectionEnd] : null;
    search.current?.autocomplete.destroy();
    search.current = null;
    if (before && focusedBefore && document.activeElement !== before) {
      restoringInputFocus.current = true;
      try {
        before.focus({preventScroll: true});
      } finally {
        restoringInputFocus.current = false;
      }
      if (caretBefore && caretBefore[0] !== null && caretBefore[1] !== null) {
        before.setSelectionRange(caretBefore[0], caretBefore[1]);
      }
    }
    setLoading(true);
    // The size file was asked for on focus; give it a moment rather than
    // saying "Loading search…" now and the size a beat later, twice.
    void Promise.race([
      loadSearchSizes(baseUrl),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 400)),
    ]).then((known) => {
      if (indexStateMap.current.get(searchContext) === 'loading') {
        announce(loadingSearchText(known?.[searchContext]));
      }
    });

    let autoComplete: AutocompleteFactory;
    try {
      [autoComplete] = await Promise.all([
        fetchAutoCompleteJS(),
        fetchIndexesByWorker(versionUrl, searchContext),
      ]);
    } catch {
      indexStateMap.current.delete(searchContext);
      setLoading(false);
      setLoadError(true);
      announce('Search did not load. Try again or open all results.');
      return;
    }

    const input = searchBarRef.current;
    if (!input) {
      // The page changed while the index loaded; the worker keeps it for the
      // next search box.
      indexStateMap.current.delete(searchContext);
      return;
    }

    const footerLink = (query: string): HTMLAnchorElement => {
      const a = document.createElement('a');
      const url = resultsPath(query);
      a.href = url;
      a.textContent = translate(
        {id: 'search.bar.allResultsFor', message: 'All results for “{query}”', description: 'The navbar dropdown footer link to /search for the typed text'},
        {query},
      );
      a.addEventListener('click', (event) => {
        if (!event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          search.current?.autocomplete.close();
          history.push(url);
        }
      });
      return a;
    };

    /** The kind word at the start of a row's second line, shown only when
     * the row is too narrow to keep it at the end (styles.module.css,
     * search-option): "Tool · Coding agents…" rather than a third line. */
    const kindLead = (word: string, beforeLine: boolean): string =>
      `<span class="${styles.kindLead}">${word}${beforeLine ? ' · ' : ''}</span>`;

    /** One option, as an HTML string. The visible part is aria-hidden and a
     * visually hidden name says the same in reading order: the name, what
     * kind of thing it is, then its line. */
    const suggestion = (result: SearchResult): string => {
      if (result.definition) {
        const entry = result.definition;
        return [
          `<span class="${styles.srOnly}">${escapeHtml(`${entry.t}, ${kindWord('definition')}: ${entry.d}`)}</span>`,
          `<span class="${clsx(styles.optionVisual, styles.definitionRow)}" aria-hidden="true">`,
          `<span class="${styles.glyph}" data-tone="neutral">${glyph(KINDS.definition.icon)}</span>`,
          `<span class="${upstream.hitWrapper}">`,
          `<span class="${upstream.hitTitle}">${escapeHtml(entry.t)}</span>`,
          `<span class="${clsx(upstream.hitPath, styles.definitionText)}">${kindLead(kindWord('definition'), true)}${escapeHtml(entry.d)}</span>`,
          '</span>',
          `<span class="${styles.kindWord}">${kindWord('definition')}</span>`,
          '</span>',
        ].join('');
      }
      const page = pageOf(result);
      const kind: ResultKind = kindOf(page, baseUrl);
      const info = KINDS[kind];
      // A heading match is named by the page it is on; its section is in the line.
      const name = page.t;
      const line = lineFor(result);
      return [
        `<span class="${styles.srOnly}">${escapeHtml([name, kindWord(kind), line].filter(Boolean).join(', '))}</span>`,
        `<span class="${styles.optionVisual}" aria-hidden="true">`,
        `<span class="${styles.glyph}" data-tone="${info.tone}">${glyph(info.icon)}</span>`,
        `<span class="${upstream.hitWrapper}">`,
        `<span class="${upstream.hitTitle}">${strongMatches(highlight(name, result.tokens))}</span>`,
        line
          ? `<span class="${upstream.hitPath}">${kindLead(kindWord(kind), true)}${escapeHtml(line)}</span>`
          : `<span class="${clsx(upstream.hitPath, styles.kindOnly)}">${kindLead(kindWord(kind), false)}</span>`,
        '</span>',
        `<span class="${styles.kindWord}">${kindWord(kind)}</span>`,
        '</span>',
      ].join('');
    };

    // The re-mount below can take focus from a reader who is still typing.
    // Note where they were, now, before it happens.
    const hadFocus = document.activeElement === input;
    const selection = hadFocus ? [input.selectionStart, input.selectionEnd] : null;
    const rowLimit = searchResultLimits;

    search.current = autoComplete(
      input,
      {
        hint: false,
        // Nothing is chosen until the reader chooses it: Enter on the typed
        // text opens the results page (onKeyDownCapture below).
        autoselect: false,
        openOnFocus: true,
        // Tab moves on. The library's default opened the highlighted
        // suggestion on Tab.
        tabAutocomplete: false,
        cssClasses: {
          root: clsx(upstream.searchBar, {
            [upstream.searchBarLeft]: searchBarPosition === 'left',
          }),
          noPrefix: true,
          dropdownMenu: clsx(upstream.dropdownMenu, styles.menu),
          input: upstream.input,
          hint: upstream.hint,
          suggestions: upstream.suggestions,
          // One class each: the library also uses these two as selectors.
          suggestion: upstream.suggestion,
          cursor: upstream.cursor,
          dataset: upstream.dataset,
          empty: upstream.empty,
        },
      },
      [
        {
          // Index downloads/results are cached in the worker. The library's
          // one-callback cache can otherwise preserve a partial response after
          // the body request was cancelled and prevent it ever resuming.
          cache: false,
          source: async function source(query: string, callback: (results: SearchResult[]) => void) {
            // Match autocomplete's whitespace equivalence: an edit that emits
            // no new source call must still accept its in-flight completion.
            const equivalent = (value: string) => value.replace(/^\s*/g, '').replace(/\s{2,}/g, ' ');
            const current = () => equivalent(searchBarRef.current?.value ?? '') === equivalent(query);
            // The library calls this from its native input handler, before
            // React's delegated onChange. Progress updates must not restore
            // the previous controlled value and eat the character just typed.
            setInputValue(searchBarRef.current?.value ?? query);
            retrySuggestions.current = () => { void source(query, callback); };
            bodyPending.current = true;
            bodyFailed.current = false;
            setBodyLoading(true);
            setLoadError(false);
            let availableResults: SearchResult[] = [];
            // The definition, when the whole query names a glossary term,
            // leads; the matches follow in the worker's order.
            const rows = async (matches: SearchResult[]): Promise<SearchResult[]> => {
              const definition = matchGlossary(await glossaryFor(searchContext), query);
              const pages = onePerPage(matches, definition ? rowLimit - 1 : rowLimit);
              return definition
                ? [{document: {i: -1, t: definition.entry.t, u: definition.entry.u}, type: -1, metadata: {}, tokens: [], definition: definition.entry}, ...pages]
                : pages;
            };
            try {
              const results = await rows((await searchByWorker(
                versionUrl,
                searchContext,
                query,
                rowLimit * MATCHES_PER_ROW,
              )) as SearchResult[]);
              if (!current()) return;
              availableResults = results;
              callback(results);
              if (query.trim() && document.activeElement === searchBarRef.current) {
                announce(
                  `${results.length} title or heading suggestions. Searching full page text.`,
                  ANNOUNCE_PAUSE_MS,
                );
              }
              await fetchCompleteIndexesByWorker(versionUrl, searchContext, 'navbar');
              if (!current()) return;
              const complete = await rows((await searchByWorker(versionUrl, searchContext, query, rowLimit * MATCHES_PER_ROW)) as SearchResult[]);
              bodyPending.current = false;
              setBodyLoading(false);
              callback(complete);
              if (document.activeElement === searchBarRef.current) {
                announce(`${complete.length} suggestions. Full page text searched.`, ANNOUNCE_PAUSE_MS);
              }
            } catch (error) {
              if (current() && (error as Error)?.name !== 'AbortError') {
                bodyFailed.current = true;
                bodyPending.current = false;
                setLoadError(true);
                announce('Full page text did not load. Showing available matches. Try again.');
                // Keep the coherent matches already shown. A failed complete
                // stage may invalidate its initial cache, so searching again
                // here could start an unrequested, unhandled refresh.
                callback(availableResults);
              }
            } finally {
              if (current()) {
                bodyPending.current = false;
                setBodyLoading(false);
              }
            }
          },
          templates: {
            suggestion,
            empty: ({query}: {query: string}) =>
              bodyPending.current
                ? `<p class="${styles.emptyNote}">${escapeHtml(translate({id: 'search.bar.searchingFullText', message: 'Searching full page text…'}))}</p>`
                : `<p class="${styles.emptyNote}">${escapeHtml(
                    // Enter keeps the scope the reader chose (resultsPath).
                    searchContext && sectionLabel
                      ? translate(
                          {id: 'search.bar.noNamesScoped', message: 'No names or headings match “{query}” in {section}. Press Enter to see all results in {section}.'},
                          {query, section: sectionLabel},
                        )
                      : translate(
                          {id: 'search.bar.noNames', message: 'No names or headings match “{query}”. Press Enter to search every page.'},
                          {query},
                        ),
                  )}</p>`,
            footer: ({query}: {query: string}) => {
              const div = document.createElement('div');
              div.className = clsx(upstream.hitFooter, styles.footer);
              if (bodyPending.current || bodyFailed.current) {
                const status = document.createElement('div');
                status.className = styles.progress;
                status.dataset.searchBodyLoading = bodyPending.current ? 'true' : 'false';
                status.textContent = bodyPending.current ? 'Title and heading matches. Searching full page text…' : 'Full page text did not load. ';
                div.appendChild(status);
              }
              div.appendChild(footerLink(query));
              return div;
            },
          },
        },
      ],
    )
      .on('autocomplete:selected', (_event: never, result: SearchResult) => {
        searchBarRef.current?.blur();
        void cancelSearchDownload(versionUrl, searchContext, 'navbar');
        if (result.definition) {
          history.push(`${result.definition.u}${result.definition.h}`);
          return;
        }
        const {document: {u, h}, tokens} = result;
        let url = u;
        if (Mark && tokens.length > 0) {
          const params = new URLSearchParams();
          for (const token of tokens) {
            params.append(SEARCH_PARAM_HIGHLIGHT, token);
          }
          url += `${url.includes('?') ? '&' : '?'}${params.toString()}`;
        }
        if (h) {
          url += h;
        }
        history.push(url);
      });
    // Upstream also blurred the input on every close, so Escape sent focus to
    // <body>. A selection blurs above, and a click or Tab away needs nothing.

    indexStateMap.current.set(searchContext, 'done');
    setLoading(false);
    setIndexReady((ready) => ({...ready, [searchContext]: true}));

    if (hadFocus && document.activeElement !== input) {
      // Taken by the re-mount, not moved by the reader: give it back, caret
      // and all, in the same task, so no keystroke lands anywhere else.
      restoringInputFocus.current = true;
      try {
        input.focus({preventScroll: true});
      } finally {
        restoringInputFocus.current = false;
      }
      if (selection && selection[0] !== null && selection[1] !== null) {
        input.setSelectionRange(selection[0], selection[1]);
      }
    }
    if (input.value && document.activeElement === input) {
      search.current?.autocomplete.open();
    }
  }, [announce, baseUrl, glossaryFor, glyph, history, resultsPath, searchContext, searchContextReady, sectionLabel, versionUrl]);

  // The reader turned the chip on or off (or moved to a page in another
  // section while it was on): the dropdown is rebuilt for the new scope and,
  // if there is a query, asked again at once. The worker keeps every index it
  // has downloaded, so going back costs nothing.
  useEffect(() => {
    if (prevSearchContext.current === searchContext) return;
    prevSearchContext.current = searchContext;
    indexStateMap.current.delete(searchContext);
    const input = searchBarRef.current;
    if (input?.value && document.activeElement === input) void loadIndex();
  }, [searchContext, loadIndex]);

  useEffect(() => () => {
    void cancelSearchDownload(versionUrl, searchContext, 'navbar');
  }, [versionUrl, searchContext]);

  useEffect(() => {
    if (!Mark || !isBrowser) {
      return;
    }
    const keywords = isBrowser
      ? new URLSearchParams(location.search).getAll(SEARCH_PARAM_HIGHLIGHT)
      : [];
    // A workaround to fix an issue of highlighting in code blocks: they are
    // re-rendered after this effect ran, so the marking runs a task later.
    // See https://github.com/easyops-cn/docusaurus-search-local/issues/92
    const timer = window.setTimeout(() => {
      const initialSync = !didSyncHighlights.current &&
        initialHighlightLocation.current === location.pathname + location.search;
      didSyncHighlights.current = true;
      const root = document.querySelector('article');
      if (!root) {
        return;
      }
      const MarkClass = Mark as new (root: Element) => {
        unmark(): void;
        mark(keywords: string[], options: Record<string, unknown>): void;
        markRegExp(pattern: RegExp, options: Record<string, unknown>): void;
      };
      const mark = new MarkClass(root);
      mark.unmark();
      if (keywords.length !== 0) {
        // Whole words that begin with a typed word, in the page's text: not
        // its name, its trail or its fact strip. Marked anywhere, "course"
        // cut the title in two ("Open[Course]Ware") and painted the trail
        // and the Free badge (review 2026-11-19). mark.js tests a text's own
        // parent against `exclude`, hence the "*" forms. A script written
        // without spaces between words keeps mark.js's own matching.
        const exclude = [
          '.theme-doc-toc-mobile > button',
          'h1', 'h1 *', 'nav', 'nav *',
          '[data-entry-facts]', '[data-entry-facts] *',
        ];
        const spaced = keywords.filter((word) => /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}'’-]+$/u.test(word));
        for (const word of spaced) {
          mark.markRegExp(new RegExp(`(^|[^\\p{L}\\p{N}])(${accentFolded(word)}[\\p{L}\\p{N}]*)`, 'giu'), {exclude, ignoreGroups: 1});
        }
        const unspaced = keywords.filter((word) => !spaced.includes(word));
        if (unspaced.length !== 0) mark.mark(unspaced, {exclude});
      }
      // Show the keywords in the box, so clearing it can clear the marks of a
      // page that was opened with a highlight in its address.
      // An empty highlight on initial hydration is not a request to clear
      // text already entered in the server-rendered search field. Later
      // navigation and explicit highlight queries retain their existing sync.
      if (keywords.length !== 0 || !initialSync) {
        setInputValue(keywords.join(' '));
        search.current?.autocomplete.setVal(keywords.join(' '));
      }
    });
    return () => window.clearTimeout(timer);
  }, [isBrowser, location.search, location.pathname]);

  const onInputFocus = useCallback(() => {
    // Only the size of what a search would download — not the download.
    void loadSearchSizes(baseUrl).then(setSizes);
    setFocused(true);
    if (!restoringInputFocus.current) setDestinationsDismissed(false);
    handleSearchBarToggle?.(true);
    // On small screens the input is collapsed by default; after expanding via
    // focus, move the caret to the end so backspace works as expected.
    // An autocomplete re-wrap restores the reader's captured selection below.
    // Its programmatic focus must not queue a second move-to-end that later
    // overwrites native ArrowLeft/selection editing during a cold download.
    if (!restoringInputFocus.current && window.matchMedia('(max-width: 576px)').matches) {
      const input = searchBarRef.current;
      if (input) {
        window.setTimeout(() => {
          input.setSelectionRange(input.value.length, input.value.length);
        }, 0);
      }
    }
  }, [baseUrl, handleSearchBarToggle]);

  // The box counts as open while focus is anywhere in it: moving from the
  // field to its ✕, the scope chip or a destination is not leaving.
  const onBoxBlur = useCallback(
    (event: ReactFocusEvent<HTMLDivElement>) => {
      const next = event.relatedTarget;
      if (next instanceof Node && event.currentTarget.contains(next)) {
        return;
      }
      setFocused(false);
      handleSearchBarToggle?.(false);
    },
    [handleSearchBarToggle],
  );

  const clearSearchFeedback = useCallback(() => {
    if (announceTimer.current !== undefined) {
      window.clearTimeout(announceTimer.current);
      announceTimer.current = undefined;
    }
    setAnnouncement('');
    void cancelSearchDownload(versionUrl, searchContext, 'navbar');
    setBodyLoading(false);
  }, [versionUrl, searchContext]);

  const onInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setInputValue(event.target.value);
      // New text: nothing is chosen until the arrows choose it again.
      arrowChose.current = false;
      if (event.target.value) {
        void loadIndex();
      } else {
        clearSearchFeedback();
      }
    },
    [loadIndex, clearSearchFeedback],
  );

  // A character being composed (Chinese, Japanese, Korean input) is typing
  // too, before the input event that commits it.
  const onCompositionStart = useCallback(() => {
    void loadIndex();
  }, [loadIndex]);

  /**
   * Enter, decided before the dropdown library sees it: the library opens
   * whichever row its cursor is on, and a pointer resting on a row puts the
   * cursor there. Only a row the reader reached with the arrow keys is
   * chosen; otherwise Enter searches every page for the typed text.
   */
  const onKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.target !== searchBarRef.current || event.key !== 'Enter') return;
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      const input = event.target as HTMLInputElement;
      // The library's cursor itself, not aria-activedescendant: the library
      // leaves that attribute behind when ArrowUp walks off the first row
      // back to the text, and Enter would then open nothing.
      const onARow = Boolean(
        searchRootRef.current?.querySelector('[role="option"][aria-selected="true"]'),
      );
      if (arrowChose.current && onARow) return;
      const query = input.value.trim();
      if (query === '') return;
      event.preventDefault();
      event.stopPropagation();
      search.current?.autocomplete.close();
      void cancelSearchDownload(versionUrl, searchContext, 'navbar');
      history.push(resultsPath(query));
    },
    [history, resultsPath, searchContext, versionUrl],
  );

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      // Safari can finish composition before its committing keydown, leaving
      // isComposing false and keyCode 229. Keep IME keystrokes out.
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape' && event.currentTarget.value === '') {
        setDestinationsDismissed(true);
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        // With nothing typed, the arrows walk the destinations below.
        if (event.currentTarget.value === '') {
          const first = searchRootRef.current?.querySelector<HTMLAnchorElement>('[data-search-destination]');
          if (event.key === 'ArrowDown' && first) {
            event.preventDefault();
            first.focus();
          }
          return;
        }
        arrowChose.current = true;
        // The library has already moved its cursor in the native key handler.
        // Its scroll calculation adds padding to an already border-box menu
        // height, leaving the selected row clipped. Correct only this list's
        // scroll from actual bounds; do not scroll the underlying document.
        const id = event.currentTarget.getAttribute('aria-activedescendant');
        const selected = id ? document.getElementById(id) : null;
        const list = selected?.closest<HTMLElement>('[role="listbox"]');
        if (selected && list && searchRootRef.current?.contains(list)) {
          const row = selected.getBoundingClientRect();
          const bounds = list.getBoundingClientRect();
          if (row.bottom > bounds.bottom) list.scrollTop += Math.ceil(row.bottom - bounds.bottom);
          else if (row.top < bounds.top) list.scrollTop += Math.floor(row.top - bounds.top);
        }
        return;
      }
      // Safari uses Option+Tab to include links and buttons. The library skips
      // its Tab-close handler whenever a modifier is held; native focus can
      // then land on its footer just before blur removes that footer. Close
      // transient suggestions before native navigation chooses its next target.
      if (event.key === 'Tab') {
        search.current?.autocomplete.close();
      }
    },
    [],
  );

  /** Arrow keys inside the destinations list; Escape goes back to the box. */
  const onDestinationKeyDown = useCallback((event: ReactKeyboardEvent<HTMLAnchorElement>) => {
    const links = [...(searchRootRef.current?.querySelectorAll<HTMLAnchorElement>('[data-search-destination]') ?? [])];
    const at = links.indexOf(event.currentTarget);
    if (event.key === 'ArrowDown' && at < links.length - 1) {
      event.preventDefault();
      links[at + 1]!.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      (at > 0 ? links[at - 1]! : searchBarRef.current)?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      searchBarRef.current?.focus();
      setDestinationsDismissed(true);
    }
  }, []);

  const isMac = isBrowser ? isMacPlatform() : false;

  // Sync the input value and focus state for SSR: a reader who typed before
  // the page finished loading has asked to search.
  useEffect(
    () => {
      const searchBar = searchBarRef.current;
      const domValue = searchBar?.value;
      if (domValue) {
        setInputValue(domValue);
      }
      if (searchBar && document.activeElement === searchBar) {
        setFocused(true);
        handleSearchBarToggle?.(true);
        void loadSearchSizes(baseUrl).then(setSizes);
        if (domValue) {
          bootstrapSearchPending.current = true;
        }
      }
    },
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // The mount adopter runs before the pathname's section state has committed.
  // Only this already-typed bootstrap query waits here; focus alone stays lazy.
  useEffect(() => {
    if (!searchContextReady || !bootstrapSearchPending.current) return;
    bootstrapSearchPending.current = false;
    if (searchBarRef.current?.value) void loadIndex();
  }, [searchContextReady, loadIndex]);

  useEffect(() => {
    if (!searchBarShortcut || !searchBarShortcutKeymap) {
      return undefined;
    }
    const parsedKeymap = parseKeymap(searchBarShortcutKeymap);
    const handleShortcut = (event: KeyboardEvent) => {
      if (matchesKeymap(event, parsedKeymap)) {
        event.preventDefault();
        // Into the box; the index waits for the first character.
        searchBarRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  const onClearSearch = useCallback(() => {
    clearSearchFeedback();
    const params = new URLSearchParams(location.search);
    params.delete(SEARCH_PARAM_HIGHLIGHT);
    const paramsStr = params.toString();
    const searchUrl =
      location.pathname + (paramsStr !== '' ? `?${paramsStr}` : '') + location.hash;
    if (searchUrl !== location.pathname + location.search + location.hash) {
      history.push(searchUrl);
    }
    // Always cleared here: with no highlight in the address the push above
    // does not happen.
    setInputValue('');
    arrowChose.current = false;
    search.current?.autocomplete.setVal('');
    // The ✕ goes away with the text, so a reader who pressed it would be left
    // on <body>. Back into the box, ready for the next search.
    searchBarRef.current?.focus();
  }, [location.pathname, location.search, location.hash, history, clearSearchFeedback]);

  const hasQuery = inputValue.trim() !== '';
  const loadingNote = loading && focused && hasQuery;
  const showDestinations = focused && inputValue === '' && !destinationsDismissed;
  // Before anything is typed, what the first search will cost: shown, and
  // the box's description, the moment the reader is in it — never only once
  // the download has begun (newcomer judge S2).
  const costText =
    showDestinations && !loading && !indexReady[searchContext]
      ? firstSearchText(sizes?.[searchContext])
      : null;
  const costId = 'navbar-search-cost';
  // A download may fail after the reader clears the field.
  const showLoadError = loadError && focused && hasQuery;
  const hasBodyRetry = showLoadError && Boolean(indexReady[searchContext]);
  const hasScopeAction = focused && (Boolean(sectionLabel) || hasBodyRetry);
  // The hidden glyphs the dropdown copies; client-only, once a search starts.
  const needGlyphs = loading || Object.keys(indexReady).length > 0;

  // The persistent strip can wrap when text is enlarged, and a phone keyboard
  // can shorten the visual viewport. Measure the actual anchor and strip rather
  // than reserve fixed lines of copy. This also bounds the library-owned menu,
  // whose results remain scrollable instead of extending below the screen.
  useIsomorphicLayoutEffect(() => {
    const root = searchRootRef.current;
    if (!focused || !root) return;
    const viewport = window.visualViewport;
    const updateBounds = () => {
      const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight);
      root.style.setProperty('--hub-search-available-height', `${Math.max(0, bottom - root.getBoundingClientRect().bottom)}px`);
      root.style.setProperty('--hub-search-actions-height', `${scopeActionRef.current?.getBoundingClientRect().height ?? 0}px`);
    };
    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(root);
    if (scopeActionRef.current) observer.observe(scopeActionRef.current);
    window.addEventListener('resize', updateBounds);
    viewport?.addEventListener('resize', updateBounds);
    viewport?.addEventListener('scroll', updateBounds);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateBounds);
      viewport?.removeEventListener('resize', updateBounds);
      viewport?.removeEventListener('scroll', updateBounds);
      root.style.removeProperty('--hub-search-available-height');
      root.style.removeProperty('--hub-search-actions-height');
    };
  }, [focused, hasScopeAction, hasBodyRetry]);

  return (
    <div
      ref={searchRootRef}
      className={clsx('navbar__search', upstream.searchBarContainer, styles.root, {
        [upstream.searchIndexLoading]: loading,
        [upstream.focused]: focused,
        [styles.hasClear]: searchBarShortcut && searchBarShortcutHint && inputValue !== '',
        [styles.hasScopeAction]: hasScopeAction,
      })}
      data-search-body-pending={bodyLoading || undefined}
      data-search-cramped={cramped || undefined}
      onBlur={onBoxBlur}
      onKeyDownCapture={onKeyDownCapture}
      // Manually make the search bar be LTR even if in RTL
      dir="ltr">
      <svg aria-hidden="true" className={clsx(upstream.searchIcon, styles.searchIcon)} focusable="false" viewBox="0 0 16 16">
        <path
          fill="currentColor"
          d="M6.02945 10.20327a4.17382 4.17382 0 1 1 4.17382-4.17382 4.15609 4.15609 0 0 1-4.17382 4.17382Zm9.69195 4.2199-4.8225-4.82338A5.88021 5.88021 0 0 0 12.058 6.02856 6.00467 6.00467 0 1 0 9.59979 10.8989l4.82338 4.82338a.89729.89729 0 0 0 1.29912 0 .89749.89749 0 0 0-.00087-1.29909Z"
        />
      </svg>
      {/* "Search": the whole site. When the reader narrows it with the chip,
          the field's name says so too ("Search Tools only"). */}
      <input
        placeholder={translate({
          id: 'theme.SearchBar.label',
          message: 'Search',
          description: 'The ARIA label and placeholder for search button',
        })}
        aria-label={
          searchContext && sectionLabel
            ? translate(
                {id: 'search.bar.labelScoped', message: 'Search {section} only', description: 'The navbar field\'s name while the section chip is on'},
                {section: sectionLabel},
              )
            : translate({id: 'theme.SearchBar.label', message: 'Search', description: 'The ARIA label and placeholder for search button'})
        }
        aria-describedby={costText ? costId : undefined}
        className={`navbar__search-input ${upstream.searchInput}`}
        onFocus={onInputFocus}
        onChange={onInputChange}
        onCompositionStart={onCompositionStart}
        onKeyDown={onKeyDown}
        ref={searchBarRef}
        value={inputValue}
        enterKeyHint="search"
      />
      <LoadingRing className={upstream.searchBarLoadingRing} />
      {searchBarShortcut &&
        searchBarShortcutHint &&
        (inputValue !== '' ? (
          // Named, so a screen reader does not read the glyph ("times"), and
          // as tall as the box, so a thumb does not need to find a 16 px ✕.
          <button
            type="button"
            className={clsx(upstream.searchClearButton, styles.clearButton)}
            // A pointer press leaves focus in the field, so nothing closes
            // under the finger and the cleared field is ready to type in.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClearSearch}
            aria-label={translate({
              id: 'search.bar.clear',
              message: 'Clear the search',
              description: 'The accessible name of the ✕ that empties the navbar search box',
            })}>
            <span aria-hidden="true">✕</span>
          </button>
        ) : (
          isBrowser &&
          searchBarShortcutKeymap && (
            <div className={upstream.searchHintContainer}>
              {getKeymapHints(searchBarShortcutKeymap, isMac).map((hint, index) => (
                <kbd key={index} className={upstream.searchHint}>
                  {hint}
                </kbd>
              ))}
            </div>
          )
        ))}
      {hasScopeAction ? (
        <div className={styles.scopeAction} ref={scopeActionRef} data-search-actions>
          {sectionLabel ? (
            // The section scope, only ever on because the reader turned it on.
            <button
              type="button"
              className={styles.scopeChip}
              aria-pressed={scoped}
              data-search-scope-chip
              onMouseDown={(event) => {
                // Keep focus in the field (WebKit does not focus a button on
                // a press, and its blur would close the box under the tap).
                if (event.button === 0) event.preventDefault();
              }}
              onClick={() => setScoped((on) => !on)}>
              <span className={styles.chipBox} aria-hidden="true">
                {scoped ? <Icon name="check" size={12} /> : null}
              </span>
              <Translate id="search.bar.onlyIn" values={{section: sectionLabel}} description="The chip that narrows the navbar search to the page's section">
                {'Only in {section}'}
              </Translate>
            </button>
          ) : (
            <span><Translate id="search.bar.fullTextUnavailable">Full text unavailable</Translate></span>
          )}
          {hasBodyRetry ? <button type="button" onMouseDown={(event) => {
            // WebKit does not focus a button on a primary pointer press. Its
            // blur has no relatedTarget, so closing the box here removed this
            // action before click. Prevent the mouse focus default.
            if (event.button === 0) event.preventDefault();
          }} onClick={() => {
            searchBarRef.current?.focus();
            retrySuggestions.current?.();
          }}><Translate id="search.bar.retryFullText">Retry full text</Translate></button> : null}
          {hasQuery ? (
            <a href={resultsPath(inputValue.trim())} data-search-all-results onMouseDown={(event) => { if (event.button === 0) event.preventDefault(); }}>
              <Translate id="search.bar.allResults">All results</Translate>
            </a>
          ) : null}
        </div>
      ) : null}
      {showDestinations ? (
        // Before anything is typed: where the reader can go, and what the
        // first search will cost. Nothing here downloads the index.
        <div className={styles.destinations} data-search-destinations>
          <p className={styles.destinationsHead} id="navbar-search-destinations">
            <Translate id="search.bar.destinations">Go to</Translate>
          </p>
          <ul aria-labelledby="navbar-search-destinations">
            {SEARCH_DESTINATIONS.map((destination) => (
              <li key={destination.id}>
                <Link
                  to={destination.to}
                  className={styles.destination}
                  data-search-destination
                  // The arrow keys walk the list (onKeyDown above); Tab
                  // leaves the box, which closes it. Seven Tab stops here
                  // covered the page before any content (final review,
                  // 2026-11-12).
                  tabIndex={-1}
                  // A press keeps focus in the box, so the list does not
                  // close under the pointer before the click lands (WebKit
                  // does not focus a link on a press).
                  onMouseDown={(event) => event.preventDefault()}
                  onKeyDown={onDestinationKeyDown}
                  onClick={() => searchBarRef.current?.blur()}>
                  <span className={styles.glyph} aria-hidden="true">
                    <Icon name={destination.icon} size={16} />
                  </span>
                  <span className={styles.destinationText}>
                    <span className={styles.destinationLabel}>{destination.label}</span>
                    {destination.line ? <span className={styles.destinationLine}>{destination.line}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {costText ? (
            <p className={styles.costNote} id={costId} data-search-cost>
              {costText}
            </p>
          ) : null}
        </div>
      ) : null}
      {loadingNote ? (
        // Seen, not read: the live region below says the same words once.
        <p className={styles.loadingNote} aria-hidden="true" data-search-loading>
          {loadingSearchText(sizes?.[searchContext])}
        </p>
      ) : null}
      {showLoadError && !indexReady[searchContext] ? (
        <p className={styles.loadingNote} role="status" data-search-error>
          <Translate id="search.bar.didNotFinish">Search did not finish.</Translate>{' '}
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => {
            searchBarRef.current?.focus();
            if (indexStateMap.current.get(searchContext) === 'done') retrySuggestions.current?.();
            else void loadIndex();
          }}><Translate id="search.bar.tryAgain">Try again</Translate></button>{' '}
          <Translate id="search.bar.or">or</Translate>{' '}
          <a href={resultsPath(inputValue.trim())}><Translate id="search.bar.openAllResults">open all results</Translate></a>.
        </p>
      ) : null}
      {needGlyphs ? (
        <div hidden ref={glyphsRef}>
          {SEARCH_ICONS.map((name) => (
            <span key={name} data-glyph={name}>
              <Icon name={name} size={16} />
            </span>
          ))}
        </div>
      ) : null}
      <span className={styles.srOnly} aria-live="polite" aria-atomic="true" data-search-announcer>
        {announcement}
      </span>
    </div>
  );
}

export default function SearchBarWrapper(props: Props): ReactNode {
  return (
    <DocsPreferredVersionContextProvider>
      <SearchBar {...props} />
    </DocsPreferredVersionContextProvider>
  );
}
