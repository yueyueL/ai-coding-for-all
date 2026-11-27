import React, {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import clsx from 'clsx';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import {useHistory} from '@docusaurus/router';
import {PageMetadata} from '@docusaurus/theme-common';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Comic from '@site/src/components/Comic';
import useSearchQuery from '@easyops-cn/docusaurus-search-local/dist/client/client/theme/hooks/useSearchQuery';
import {
  fetchIndexesByWorker,
  fetchCompleteIndexesByWorker,
  cancelSearchDownload,
  glossaryByWorker,
  searchAllByWorker,
  searchByWorker,
  type GlossaryEntry,
} from '@site/src/lib/searchByWorker';
import Icon from '@site/src/components/Icon';
import {
  KINDS,
  SEARCH_FILTERS,
  factBeside,
  filterForSection,
  filterOf,
  isFilterId,
  kindOf,
  matchGlossary,
  type FilterId,
  type KindCode,
} from '@site/src/lib/searchKinds';
import {filterWord, kindWord} from '@site/src/lib/searchWords';
import {highlight} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/highlight';
import {highlightStemmed} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/highlightStemmed';
import {getStemmedPositions} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/getStemmedPositions';
// `searchContextByPaths` only types normalizeContext, inside the frozen block
// below; the page no longer offers the sections (2026-11-11).
import {
  Mark,
  searchContextByPaths,
} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGenerated';
import {
  firstSearchText,
  loadSearchSizes,
  loadingSearchText,
  type SearchSizes,
} from '@site/src/lib/searchDownloadSize';
import LANGUAGE_LABELS from '@site/src/data/languageLabels.json';
import {entryIdOf, entryLine, entryLinesLoaded, entryLinesSettled, loadEntryLines} from '@site/src/lib/searchEntryLines';
import styles from './styles.module.css';

const INITIAL_PAGE_COUNT = 10;
const SEARCH_MATCH_LIMIT = 100;
/* RELAXED_SEARCH_ALGORITHM_START */
const SEARCH_DEBOUNCE_MS = 120;
const RELAXED_QUERY_MAX_TOKENS = 6;
const RELAXED_RESULTS_PER_TOKEN = 20;
const RELAXED_ADDITIONAL_PAGE_LIMIT = 10;
const RECIPROCAL_RANK_FUSION_K = 20;
const STRICT_QUERY_RRF_WEIGHT = 2;
// Two tokens, because that is where names stop and questions start: "GitHub
// Copilot" and "MCP Inspector" are names; "local coding agent" is a
// description and must keep competing on relevance alone.
const BARE_IDENTITY_MAX_TOKENS = 2;
// How much a title may lift a page inside the fused ranking. Multiplicative on
// the fused score and capped, so a page whose title carries every query word
// rises past comparable pages without overturning a decisively better match —
// the failure mode being guarded against is a generic title holding one query
// word leaping over a far more relevant result.
const TITLE_COVERAGE_WEIGHT = 0.6;
const CATALOG_NAME_QUALIFIERS = new Set([
  'ai',
  'app',
  'apps',
  'application',
  'applications',
  'bot',
  'bots',
  'chatbot',
  'chatbots',
  'api',
  'apis',
  'model',
  'models',
  'platform',
  'platforms',
  'assistant',
  'assistants',
  'service',
  'services',
  'site',
  'software',
  'tool',
  'tools',
  'website',
]);
const RELAXED_QUERY_STOP_WORDS = new Set([
  'a',
  'after',
  'an',
  'and',
  'anything',
  'are',
  'as',
  'at',
  'available',
  'avoid',
  'be',
  'before',
  'begin',
  'by',
  'can',
  'choose',
  'completing',
  'details',
  'do',
  'does',
  'entirely',
  'find',
  'follow',
  'for',
  'from',
  'get',
  'give',
  'happened',
  'help',
  'how',
  'i',
  'in',
  'into',
  'inside',
  'install',
  'is',
  'it',
  'just',
  'legally',
  'me',
  'my',
  'need',
  'of',
  'often',
  'on',
  'or',
  'put',
  'saved',
  'should',
  'simple',
  'start',
  'take',
  'that',
  'the',
  'this',
  'today',
  'to',
  'use',
  'using',
  'want',
  'what',
  'when',
  'where',
  'which',
  'who',
  'with',
  'without',
  'works',
  'written',
]);

const SearchDocumentType = {
  Title: 0,
  Heading: 1,
  Description: 2,
  Keywords: 3,
  Content: 4,
} as const;

interface SearchDocument {
  i: number | string;
  t: string;
  u: string;
  b?: string[];
  h?: string;
  s?: string;
}

interface SearchResult {
  document: SearchDocument;
  type: number;
  page?: SearchDocument;
  tokens: string[];
  metadata: unknown;
  score: number;
}

interface SearchResultGroup {
  url: string;
  title: string;
  breadcrumbs: string[];
  matches: SearchResult[];
  best: SearchResult;
}

interface FusedPageResult {
  matches: SearchResult[];
  score: number;
  exactLandscapeName: boolean;
  /** Share of query tokens the page's own title carries, 0..1. */
  titleCoverage: number;
  /** 0 the thing itself, 1 a programme about it, 2 not a name match. */
  identity: number;
  strictRank: number;
  bestTokenRank: number;
  firstTokenIndex: number;
}

interface SearchContext {
  label: string;
  path: string;
}

function normalizeContext(
  context: NonNullable<typeof searchContextByPaths>[number],
  locale: string,
): SearchContext {
  if (typeof context === 'string') {
    return {label: context, path: context};
  }

  if (typeof context.label === 'string') {
    return {label: context.label, path: context.path};
  }

  return {
    label: context.label[locale] ?? context.path,
    path: context.path,
  };
}

function canonicalDocument(result: SearchResult): SearchDocument {
  return result.type === SearchDocumentType.Title
    ? result.document
    : (result.page ?? result.document);
}

function matchPriority(result: SearchResult): number {
  if (result.type === SearchDocumentType.Content) {
    return 4;
  }
  if (result.type === SearchDocumentType.Description) {
    return 3;
  }
  if (result.type === SearchDocumentType.Heading) {
    return 2;
  }
  return 1;
}

function chooseBestMatch(matches: SearchResult[]): SearchResult {
  return [...matches].sort(
    (a, b) => matchPriority(b) - matchPriority(a) || b.score - a.score,
  )[0]!;
}

function groupSearchResults(results: SearchResult[]): SearchResultGroup[] {
  const groups = new Map<string, SearchResult[]>();

  for (const result of results) {
    const canonical = canonicalDocument(result);
    const existing = groups.get(canonical.u);
    if (existing) {
      existing.push(result);
    } else {
      groups.set(canonical.u, [result]);
    }
  }

  return [...groups.entries()].map(([url, matches]) => {
    const canonical = canonicalDocument(matches[0]!);
    return {
      url,
      title: canonical.t,
      breadcrumbs: canonical.b ?? [],
      matches,
      best: chooseBestMatch(matches),
    };
  });
}

/**
 * Fold a string for matching: strip accents, lower-case — and put Hangul and
 * Kana back together again.
 *
 * NFKD is here to make "café" match "cafe", and it does. What it ALSO does is
 * decompose Hangul syllables into jamo and split Kana from their marks:
 * "코딩" becomes five code points instead of two, and "エージェント" changes
 * too, while Han and Arabic are untouched. The index holds the composed forms,
 * so every Korean and Japanese query token was being compared in a form no
 * document could ever carry — which is why `编程 智能体` could be repaired by
 * the rule below while `AI 코딩` stayed broken.
 *
 * Recomposing with NFC after the marks are stripped keeps the accent folding
 * (the mark is gone before recomposition, so "café" stays "cafe") and restores
 * the syllables. Verified 2026-09-10: NFKD leaves 编程 and البرمجة unchanged,
 * changes 코딩 and エージェント, and NFKD→NFC round-trips both back.
 */
/**
 * Fold a string so an accented Latin query can match unaccented indexed text
 * (`café` ↔ `cafe`) WITHOUT damaging any other script.
 *
 * Three details here were each established by measurement on 2026-09-10, and
 * each of the two obvious shorter versions of this function is wrong:
 *
 * 1. `NFKD` alone is not enough to end on. It decomposes a Hangul syllable
 *    into Jamo (`코딩` becomes 5 code points, not 2) and it separates Kana
 *    voiced marks. No indexed document is stored in that form, so a Korean or
 *    Japanese query token folded that way could never match anything. The
 *    closing `NFC` recomposes it; `编程`, `البرمجة` and Han generally are
 *    untouched by both passes.
 * 2. Stripping `\p{Mark}` is too wide. The Japanese voiced sound marks
 *    (U+3099/U+309A) are `Mn` marks, but in Japanese they are letters, not
 *    accents: strip them and `コード` (code) folds to `コート` (coat), `パソコン`
 *    to `ハソコン`, `エージェント` to `エーシェント`. The same argument applies to
 *    Devanagari, Thai and Hebrew marks. So only the Combining Diacritical
 *    Marks block is removed — that is what Latin, Greek and Cyrillic accents
 *    decompose into, and it is the only range this feature was ever for.
 * 3. The order matters: decompose, then strip, then recompose. Stripping
 *    before decomposing would do nothing to precomposed `é`.
 */
function foldForMatching(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase();
}

/**
 * A token whose letters are all non-Latin — Han, Kana, Hangul, Arabic,
 * Cyrillic, Thai, Devanagari and so on.
 *
 * This matters because of what the corpus is. Every page this site WRITES is
 * in English, so a non-Latin token can only ever be matched by a catalogue
 * entry carrying that name — never by a prose page. The relaxed pass below
 * drops catalogue entries so that one loose token cannot flood the results
 * with 3,000 synthetic rows; applied to a non-Latin token that guard removes
 * the only documents that could have matched, and the reader gets nothing.
 *
 * Measured 2026-09-10 before this rule: `编程` alone found 2 (single tokens
 * skip the relaxed pass), `智能体` alone found 2, and `编程 智能体` found
 * ZERO, because both tokens' matches were catalogue entries and every one was
 * skipped. `코딩` found 5 Korean results; `AI 코딩` found 6 English ones,
 * because "ai" matched prose pages and the Korean token's matches were all
 * dropped — adding a word made the answer worse.
 */
function isNonLatinToken(token: string): boolean {
  return /\p{L}/u.test(token) && !/\p{Script=Latin}/u.test(token);
}

function searchNameTokens(input: string): string[] {
  const tokens =
    foldForMatching(input)
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return [
    ...new Set(
      tokens.filter(
        (token) =>
          !RELAXED_QUERY_STOP_WORDS.has(token) &&
          (token.length > 1 || /^\d+$/.test(token)),
      ),
    ),
  ];
}

function relaxedQueryTokens(input: string): string[] {
  return searchNameTokens(input).slice(0, RELAXED_QUERY_MAX_TOKENS);
}

function compareCodePoints(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isLandscapeEntryDestination(destination: string): boolean {
  const [pathname, query = ''] = destination.split('?', 2);
  return (
    pathname?.replace(/\/$/, '').endsWith('/landscape') === true &&
    new URLSearchParams(query).has('q')
  );
}

function normalizedWords(value: string): string {
  return (foldForMatching(value).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
}

function isExactLandscapeName(
  destination: string,
  tokens: string[],
): boolean {
  if (!isLandscapeEntryDestination(destination) || tokens.length === 0) {
    return false;
  }
  const [, query = ''] = destination.split('?', 2);
  const name = new URLSearchParams(query).get('q');
  if (name === null) return false;
  const nameTokens = searchNameTokens(name);
  if (nameTokens.length === 0 || nameTokens.length > tokens.length) {
    return false;
  }
  for (let start = 0; start <= tokens.length - nameTokens.length; start += 1) {
    if (
      nameTokens.every((token, index) => tokens[start + index] === token) &&
      tokens
        .filter(
          (_token, index) =>
            index < start || index >= start + nameTokens.length,
        )
        .every((token) => CATALOG_NAME_QUALIFIERS.has(token))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Title-aware ranking, added 2026-09-13.
 *
 * THE DEFECT. Ranking fused a strict-phrase pass with a per-token pass and
 * neither could tell a word in a page's TITLE from the same word repeated in
 * its body. Measured against a served build: "evaluate coding agents" put
 * "Retrieval and grounded generation: learn RAG without the magic" first, on
 * six occurrences of "agent" and five of "evaluation", while pages whose
 * titles are about evaluating agents sat below it; "how do I use coding agents
 * safely" ranked "Understanding coding agents" above the page actually titled
 * "Use coding agents safely". An exact-name boost already existed here, but
 * `isExactLandscapeName` applies only to catalogue entries, so no document
 * page could ever earn one.
 *
 * A title is the one place an author states what a page IS, so it earns a say.
 */

/**
 * Tokens specific enough for a title to mean anything by carrying them.
 *
 * "AI" is two characters and sits in a great many titles on this site; letting
 * it earn title credit lifted every English "AI …" page and knocked the Kana
 * match for "AI エージェント" from first to fourth — caught by the locked-in
 * multilingual fixes, which is exactly what they are for. Non-Latin tokens keep
 * a floor of two, because most Chinese and Japanese search terms really are two
 * characters.
 */
function significantTokens(tokens: string[]): string[] {
  return tokens.filter((token) =>
    isNonLatinToken(token) ? token.length >= 2 : token.length >= 3,
  );
}

/** Words of a folded title, for comparison against relaxed query tokens. */
function titleWordsFor(title: string): string[] {
  return foldForMatching(title).match(/[\p{L}\p{N}]+/gu) ?? [];
}

/**
 * How many query tokens the title actually contains.
 *
 * Prefix matching is deliberately conservative: a token must be at least five
 * characters before a prefix counts, and the prefix must match the START of a
 * title word. That is what lets "evaluate" reach "Evaluating" without letting
 * "ai" match "aims", "aid" and every third title on the site.
 */
function titleTokenHits(titleWords: string[], tokens: string[]): number {
  const words = new Set(titleWords);
  let hits = 0;
  for (const token of tokens) {
    if (words.has(token)) {
      hits += 1;
      continue;
    }
    if (
      token.length >= 5 &&
      titleWords.some((word) => word.startsWith(token.slice(0, 5)))
    ) {
      hits += 1;
    }
  }
  return hits;
}

/** A directory name may corroborate a relaxed question without being its
 * exact identity. Require at least two significant terms and all but one of
 * them in the actual name. One generic token still cannot flood search with
 * catalogue rows. Generic entity qualifiers (tool, assistant, AI, etc.)
 * already cannot establish identity and earn no corroboration either. */
function corroboratedCatalogName(title: string, tokens: string[]): boolean {
  const significant = significantTokens(tokens).filter((token) => !CATALOG_NAME_QUALIFIERS.has(token));
  return titleTokenHits(titleWordsFor(title), significant) >= Math.max(2, significant.length - 1);
}

/**
 * A bare identity query: one or two tokens that read as a name rather than a
 * question. "Codex", "Cursor", "GitHub Copilot".
 */
function isBareIdentityQuery(tokens: string[]): boolean {
  return tokens.length > 0 && tokens.length <= BARE_IDENTITY_MAX_TOKENS;
}

/** Share of the query's SIGNIFICANT tokens that the title carries, 0..1. */
function titleCoverageFor(titleWords: string[], tokens: string[]): number {
  const significant = significantTokens(tokens);
  return significant.length
    ? titleTokenHits(titleWords, significant) / significant.length
    : 0;
}

/**
 * A programme ABOUT a product is not the product.
 *
 * Searching a bare product name returned student programmes, ambassador
 * programmes and grants above the product's own page — "Codex" put
 * "OpenAI Codex Ambassadors" and "OpenAI Codex for Students" above
 * "OpenAI Codex CLI". This is a statement about query relevance and not about
 * quality: the opportunities stay in the results, directly below, and nothing
 * here is product-specific.
 */
function isProgrammeDestination(destination: string): boolean {
  return destination.split('?', 1)[0]!.includes('/docs/opportunities/');
}

/**
 * The identity tier for a bare name query. Lower sorts first.
 *   0 — the title carries the whole name, and the page is the thing itself
 *   1 — the title carries the whole name, but the page is a programme about it
 *   2 — everything else, left in the order the index produced
 */
function identityTier(
  destination: string,
  titleWords: string[],
  tokens: string[],
): number {
  if (!isBareIdentityQuery(tokens)) return 2;
  const significant = significantTokens(tokens);
  if (significant.length === 0) return 2;
  if (titleTokenHits(titleWords, significant) < significant.length) return 2;
  return isProgrammeDestination(destination) ? 1 : 0;
}

/**
 * The few one-word queries that name an IDEA rather than a thing.
 *
 * WHY. The tier machinery above assumes a bare token is somebody's NAME, and
 * for "Cursor" or "Codex" it is. For "MCP" it is not, and the assumption fails
 * loudly: every one of the first twelve results was a product with MCP in its
 * title — Playwright MCP, MCP Inspector, MCP Conformance, MCP-Universe — while
 * the page that says what MCP actually is sat at rank 14. "RAG" put three
 * courses above the page that defines it; "agents" returned five unrelated
 * products that merely end in "Agent"; "LLM" buried the explainer at 62.
 * Somebody who types three letters into a search box is asking what they mean.
 *
 * WHAT THIS IS, precisely — because a concept map is exactly the kind of thing
 * that grows into a hand-tuned ranking if it is not fenced:
 *
 *   1. It fires ONLY on a query whose significant tokens are exactly one, and
 *      only when that token is a key here. "Playwright MCP" and "MCP servers"
 *      are two tokens, do not reach this path at all, and are unchanged.
 *   2. It can only PROMOTE a page the index already returned. If the
 *      destination is not in the result set the map does nothing — it can
 *      never invent a result, and it never removes or hides one.
 *   3. It moves exactly one row to the top. Everything else keeps the order
 *      the index gave it, products included, directly underneath.
 *   4. Each destination has to be a page on this site that explains the
 *      concept in its own opening paragraph — not a catalogue shelf and not a
 *      product. `npm run check` refuses a route that has stopped existing.
 *      A word for WHO is asking ("student") is admitted on the same terms: its
 *      page is the guide written for that reader, which opens by saying what
 *      the word can get them. (2026-11-28: "student" put that guide 65th.)
 *
 * This is not relevance scoring and must not become it. There is no weight
 * here to tune, nothing is learned, and adding a row is a source edit somebody
 * has to read. If this map ever needs a number in it, that is the signal that
 * the answer was supposed to be a better index rather than a bigger list.
 */
const CONCEPT_DESTINATIONS = new Map<string, string>([
  ['mcp', '/docs/tools/mcp-servers'],
  ['rag', '/docs/learn/retrieval-and-grounded-generation'],
  ['agent', '/docs/handbook/grow/understanding-agents'],
  ['agents', '/docs/handbook/grow/understanding-agents'],
  ['llm', '/docs/handbook/understand/how-ai-coding-models-actually-work'],
  ['llms', '/docs/handbook/understand/how-ai-coding-models-actually-work'],
  ['eval', '/docs/skills/evaluating-ai-outputs'],
  ['evals', '/docs/skills/evaluating-ai-outputs'],
  ['student', '/docs/opportunities/students'],
  ['students', '/docs/opportunities/students'],
]);

/** The route this query is asking to have explained, or null for every other query. */
function conceptDestinationFor(tokens: string[]): string | null {
  const significant = significantTokens(tokens);
  if (significant.length !== 1) return null;
  return CONCEPT_DESTINATIONS.get(significant[0]!) ?? null;
}

/** Does this result URL point at that route? Base URL and query string aside. */
function isConceptDestination(destination: string, route: string): boolean {
  return destination.split('?', 1)[0]!.replace(/\/$/, '').endsWith(route);
}

/**
 * The names of the eighteen areas, each with the page that lays its area out:
 * its /explore guide (and the security board by its own name).
 *
 * WHY. The guides are titled "<area> — area guide", and a reader who types an
 * area's name is asking for the area. Measured on 2026-09-29: "MCP" put the
 * MCP guide 29th of 72, behind products named "… MCP"; "AI agents" 12th;
 * "machine learning" 24th; "Evaluation" 12th; "Coding with AI" 8th.
 *
 * WHAT THIS IS — the same four fences as CONCEPT_DESTINATIONS above:
 *
 *   1. It fires only when the WHOLE query, as relaxedQueryTokens reads it, is
 *      one of these names read the same way ("Coding with AI" and "coding AI"
 *      alike). One more word and it does not fire: "MCP servers", "AI agents
 *      for data" and every frozen benchmark question are outside it.
 *   2. It can only promote a page the index already returned; it never adds,
 *      removes or hides one.
 *   3. It moves exactly one row. A concept destination keeps the first place
 *      it already had ("MCP" → what an MCP server is, then the MCP guide).
 *   4. Every route is a registered page, and every row names its area as the
 *      area is named (scripts/test-search-benchmark.mjs checks both).
 *
 * The names are an area's label, and the short name or abbreviation it goes
 * by where it has one. No weight, nothing learned.
 */
const AREA_GUIDE_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['Coding with AI', '/explore/ai-assisted-coding'],
  ['AI-assisted coding', '/explore/ai-assisted-coding'],
  ['Prompt engineering', '/explore/prompt-engineering'],
  ['AI agents', '/explore/ai-agents'],
  ['Agents', '/explore/ai-agents'],
  ['MCP & tool integration', '/explore/mcp-and-tools'],
  ['MCP', '/explore/mcp-and-tools'],
  ['Model Context Protocol', '/explore/mcp-and-tools'],
  ['How LLMs work', '/explore/llm-foundations'],
  ['Machine learning', '/explore/machine-learning'],
  ['ML', '/explore/machine-learning'],
  ['Model customization & post-training', '/explore/model-customization'],
  ['Model customization', '/explore/model-customization'],
  ['RAG & retrieval', '/explore/rag-and-data'],
  ['RAG', '/explore/rag-and-data'],
  ['Evaluation & benchmarks', '/explore/ai-evaluation'],
  ['Evaluation', '/explore/ai-evaluation'],
  ['Evals', '/explore/ai-evaluation'],
  ['AI safety & security', '/explore/ai-safety-security'],
  ['AI safety', '/explore/ai-safety-security'],
  ['Programming foundations', '/explore/programming-foundations'],
  ['Web development', '/explore/web-development'],
  ['Software engineering practice', '/explore/software-engineering-practice'],
  ['Deployment & operations', '/explore/devops-deployment'],
  ['Data & SQL', '/explore/data-and-sql'],
  ['Coding with a disability', '/explore/coding-with-a-disability'],
  ['Building accessible software', '/explore/building-accessible-software'],
  ['Accessibility', '/explore/building-accessible-software'],
  ['Career & community', '/explore/career-and-community'],
  ['Security board', '/explore/security'],
];

/** The guide whose area this whole query names, or null. */
function areaGuideFor(tokens: string[]): string | null {
  const query = tokens.join(' ');
  if (!query) return null;
  for (const [name, route] of AREA_GUIDE_NAMES) {
    if (relaxedQueryTokens(name).join(' ') === query) return route;
  }
  return null;
}

/**
 * Reorder a strict result list so a bare name reaches the thing it names.
 *
 * Queries of one token never enter the fusion below — `searchRankedPages`
 * returns the index order directly — so this is the only place a one-word
 * product name can be ranked at all. Stable by construction: pages inside a
 * tier keep the order the index gave them.
 */
function rankIdentityFirst(
  results: SearchResult[],
  tokens: string[],
): SearchResult[] {
  if (!isBareIdentityQuery(tokens)) return results;
  const concept = conceptDestinationFor(tokens);
  const guide = areaGuideFor(tokens);
  const tiers = new Map<string, number>();
  for (const result of results) {
    const document = canonicalDocument(result);
    if (!tiers.has(document.u)) {
      tiers.set(
        document.u,
        concept && isConceptDestination(document.u, concept)
          ? -2
          : guide && isConceptDestination(document.u, guide)
            ? -1
            : identityTier(document.u, titleWordsFor(document.t), tokens),
      );
    }
  }
  return [...results].sort(
    (a, b) =>
      tiers.get(canonicalDocument(a).u)! - tiers.get(canonicalDocument(b).u)!,
  );
}

async function searchRankedPages(
  versionUrl: string,
  searchContext: string,
  input: string,
): Promise<SearchResult[]> {
  const strictResults = (await searchByWorker(
    versionUrl,
    searchContext,
    input,
    SEARCH_MATCH_LIMIT,
  )) as SearchResult[];
  const tokens = relaxedQueryTokens(input);
  if (tokens.length < 2) {
    return rankIdentityFirst(strictResults, tokens);
  }
  const tokenResults = await Promise.all(
    tokens.map(
      async (token) =>
        (await searchByWorker(
          versionUrl,
          searchContext,
          token,
          RELAXED_RESULTS_PER_TOKEN,
        )) as SearchResult[],
    ),
  );
  const strictGroups = groupSearchResults(strictResults);
  const strictPageUrls = new Set(strictGroups.map((group) => group.url));
  const fused = new Map<string, FusedPageResult>();

  for (const [index, group] of strictGroups.entries()) {
    const strictRank = index + 1;
    const strictTitleWords = titleWordsFor(group.title);
    fused.set(group.url, {
      matches: group.matches,
      score:
        STRICT_QUERY_RRF_WEIGHT /
        (RECIPROCAL_RANK_FUSION_K + strictRank),
      exactLandscapeName: isExactLandscapeName(group.url, tokens),
      titleCoverage: titleCoverageFor(strictTitleWords, tokens),
      identity: identityTier(group.url, strictTitleWords, tokens),
      strictRank,
      bestTokenRank: Number.POSITIVE_INFINITY,
      firstTokenIndex: Number.POSITIVE_INFINITY,
    });
  }

  for (const [tokenIndex, results] of tokenResults.entries()) {
    for (const [index, group] of groupSearchResults(results).entries()) {
      const exactLandscapeName = isExactLandscapeName(group.url, tokens);
      if (
        isLandscapeEntryDestination(group.url) &&
        !exactLandscapeName &&
        !isNonLatinToken(tokens[tokenIndex] ?? '') &&
        !corroboratedCatalogName(group.title, tokens)
      ) {
        continue;
      }
      const pageRank = index + 1;
      const score = 1 / (RECIPROCAL_RANK_FUSION_K + pageRank);
      const existing = fused.get(group.url);
      if (existing) {
        existing.score += score;
        existing.exactLandscapeName ||= exactLandscapeName;
        existing.bestTokenRank = Math.min(
          existing.bestTokenRank,
          pageRank,
        );
        existing.firstTokenIndex = Math.min(
          existing.firstTokenIndex,
          tokenIndex,
        );
      } else {
        const tokenTitleWords = titleWordsFor(group.title);
        fused.set(group.url, {
          matches: [group.best],
          score,
          exactLandscapeName,
          titleCoverage: titleCoverageFor(tokenTitleWords, tokens),
          identity: identityTier(group.url, tokenTitleWords, tokens),
          strictRank: Number.POSITIVE_INFINITY,
          bestTokenRank: pageRank,
          firstTokenIndex: tokenIndex,
        });
      }
    }
  }

  // A title lifts a page multiplicatively rather than jumping it to the front:
  // a page whose title carries every query word rises past comparable matches,
  // and a decisively better match still wins. `identity` runs before that,
  // because a bare name asking for a product should not be answered by a
  // programme about the product however well that page scores.
  const rankOf = (entry: FusedPageResult) =>
    entry.score * (1 + TITLE_COVERAGE_WEIGHT * entry.titleCoverage);
  const rankedPages = [...fused.entries()]
    .sort(
      ([urlA, a], [urlB, b]) =>
        a.identity - b.identity ||
        Number(b.exactLandscapeName) - Number(a.exactLandscapeName) ||
        rankOf(b) - rankOf(a) ||
        a.strictRank - b.strictRank ||
        a.bestTokenRank - b.bestTokenRank ||
        a.firstTokenIndex - b.firstTokenIndex ||
        compareCodePoints(urlA, urlB),
    );
  // The whole query is an area's name (AREA_GUIDE_NAMES): its guide, found
  // anywhere in the list, moves to the top; nothing else moves.
  const guide = areaGuideFor(tokens);
  const guideAt = guide
    ? rankedPages.findIndex(([url]) => isConceptDestination(url, guide))
    : -1;
  if (guideAt > 0) rankedPages.unshift(...rankedPages.splice(guideAt, 1));
  let additionalPages = 0;
  return rankedPages.flatMap(([url, entry]) => {
    if (strictPageUrls.has(url)) {
      return entry.matches;
    }
    additionalPages += 1;
    return additionalPages <= RELAXED_ADDITIONAL_PAGE_LIMIT
      ? entry.matches
      : [];
  });
}
/* RELAXED_SEARCH_ALGORITHM_END */

/**
 * A page-title document, plus the page description the search plugin now
 * attaches for display.
 *
 * Declared HERE and not on SearchDocument, which sits inside the
 * RELAXED_SEARCH_ALGORITHM block whose sha256 is pinned by
 * test-search-benchmark.mjs — editing it would demand a fresh blind holdout
 * for a change that does not touch ranking at all. `d` is never indexed:
 * buildIndex declares only ref 'i' and field 't'.
 */
type DisplaySearchDocument = SearchDocument & {d?: string; k?: string; l?: string};

// `destination` matters: this used to return a suffix that always began with
// '?', which was correct for every result until landscape catalogue entries
// joined the index with destinations like /landscape?q=Termux. Appending a
// second '?' percent-encoded the highlight tokens INTO the q value, and the
// click-through landed on a filter for "termux?_highlight=termux" — zero
// results, from the one feature meant to take a reader straight to the entry.
// Join with '&' when the destination already carries a query string.
function highlightQuery(destination: string, tokens: string[]): string {
  if (!Mark || tokens.length === 0) {
    return '';
  }

  const params = new URLSearchParams();
  for (const token of tokens) {
    params.append('_highlight', token);
  }
  return `${destination.includes('?') ? '&' : '?'}${params.toString()}`;
}

function matchLabel(result: SearchResult): string {
  if (result.type === SearchDocumentType.Heading) {
    return result.document.t;
  }
  if (result.type === SearchDocumentType.Content) {
    return result.document.s ?? translate({
      id: 'search.match.pageContent.v2',
      message: 'Page text',
    });
  }
  if (result.type === SearchDocumentType.Description) {
    return translate({
      id: 'search.match.description.v2',
      message: 'Page summary',
    });
  }
  if (result.type === SearchDocumentType.Keywords) {
    return translate({id: 'search.match.keywords.v2', message: 'Keywords'});
  }
  // "Page title", beside "Page text" and "Page summary": the bare word
  // "Title" was a link that did not say what it opened.
  return translate({id: 'search.match.title.v3', message: 'Page title'});
}

function MatchSummary({result, lead}: {result: SearchResult; lead?: string}): ReactNode {
  if (
    result.type !== SearchDocumentType.Content &&
    result.type !== SearchDocumentType.Description
  ) {
    return null;
  }

  return (
    <p className={styles.resultSummary}>
      {lead ? <span className={styles.summaryLead}>{lead} — </span> : null}
      <span
        dangerouslySetInnerHTML={{
          __html: highlightStemmed(
            result.document.t,
            getStemmedPositions(result.metadata, 't'),
            result.tokens,
            180,
          ),
        }}
      />
    </p>
  );
}

/**
 * The ranked pages, then every other page the query matches.
 *
 * searchRankedPages stops at SEARCH_MATCH_LIMIT documents, so the kind
 * counts taken from it read as totals and were not: "agent" said
 * "Opportunities 4" while nine offers carry the word in their name (review,
 * 2026-11-12). The ranked pages keep their order (the frozen block above is
 * not touched); the pages past the limit follow in the worker's match order,
 * so "All", each count and each filter cover every match.
 */
function allPagesAfter(ranked: SearchResultGroup[], all: SearchResult[]): SearchResultGroup[] {
  if (all.length === 0) return ranked;
  const listed = new Set(ranked.map((group) => group.url));
  return [...ranked, ...groupSearchResults(all).filter((group) => !listed.has(group.url))];
}

/** Marks <html> with data-search-idle before the first paint when the
 * address has no query (see the column in SearchPage). */
const IDLE_SCRIPT =
  "(function(){try{if(!(new URLSearchParams(location.search).get('q')||'').trim())" +
  "document.documentElement.setAttribute('data-search-idle','true')}catch(e){}})();";

/** Whether a result's name is itself the answer: every word of the query
 * (two characters or more) starts a word of the name. */
function nameAnswersQuery(title: string, query: string): boolean {
  const nameWords = foldForMatching(title).match(/[\p{L}\p{N}]+/gu) ?? [];
  const queryWords = (foldForMatching(query).match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length >= 2);
  return queryWords.length > 0 && queryWords.every((word) => nameWords.some((name) => name.startsWith(word)));
}

/** A group with what it is and which filter it falls under. */
interface KindedGroup extends SearchResultGroup {
  kind: KindCode;
  filter: Exclude<FilterId, 'all'>;
}

/** How long a query that arrived in the address waits for its catalogue
 * rows' lines before showing the rows without them. */
const ENTRY_LINES_WAIT_MS = 600;
/** How long the list stands still before the lines of its catalogue rows
 * are fetched. */
const ENTRY_LINES_SETTLE_MS = 350;

/** The catalogue rows among these results, by id. */
function entryIdsOf(results: readonly SearchResult[]): string[] {
  return results.flatMap((result) => entryIdOf((result.document as DisplaySearchDocument).h) ?? []);
}

function SearchResultRow({group, query: typed}: {group: KindedGroup; query: string}): ReactNode {
  const {best} = group;
  const otherMatches = group.matches.filter((match) => match !== best);
  const query = highlightQuery(group.url, best.tokens);
  const entryHash = isLandscapeEntryDestination(group.url)
    ? canonicalDocument(best).h ?? ''
    : '';
  const page = canonicalDocument(group.matches[0]!) as DisplaySearchDocument;
  const info = KINDS[group.kind];

  // When the page matched only on its title or a heading, MatchSummary has
  // nothing to show, so the row would be a bare name. The page's own
  // description (or a person's role) answers what it is; it is already in the
  // file the reader downloaded. Only the top row gets it: repeating one
  // sentence under every heading in "more matches" would be worse.
  const titleOnly =
    best.type === SearchDocumentType.Title ||
    best.type === SearchDocumentType.Heading;
  // When the name itself answers the query ("cursor" → Cursor), the row says
  // what the page is — its description — and the passage that matched moves
  // into "more matches". It used to open with a sub-section ("Free learning
  // from the maker — Cursor publishes…"; home/nav critic, 2026-11-11).
  const nameAnswers = !titleOnly && Boolean(page.d) && nameAnswersQuery(group.title, typed);
  // A catalogue row has no description in the index (only its name is
  // there): its one line comes from src/lib/searchEntryLines.ts once that
  // chunk has arrived. "Cloudflare for Students · Opportunity · Student
  // offers" seven times over gave nothing to choose by (review 2026-11-19).
  const entryId = entryIdOf(entryHash);
  const fallbackSummary = titleOnly || nameAnswers ? page.d ?? (entryId ? entryLine(entryId) : undefined) : undefined;
  // Its line is on the way: the row keeps room for it, so the rows under it
  // do not move when it lands. A chunk that failed to load is not on its
  // way: the row then stands as it did before, a name and its kind.
  const linePending = Boolean(entryId) && titleOnly && !page.d && !entryLinesSettled([entryId!]);
  const moreMatches = nameAnswers ? group.matches : otherMatches;

  // Where it sits and its one fact: "Tools › Coding agents", "Full courses ·
  // Spanish". A person's breadcrumb is "People", which the kind word says.
  const where = [
    ...(group.kind === 'p' ? [] : group.breadcrumbs.length > 0 ? [group.breadcrumbs.join(' › ')] : []),
    ...(factBeside(group.breadcrumbs, page.l) ? [page.l!] : []),
  ].join(' · ');

  return (
    <article className={styles.result} data-search-result-kind={group.kind}>
      {/* The name is plain: the words that matched are marked in the text
          under it, where they say why the page is here (a title marked
          whole read as ten yellow blocks). */}
      <h2 className={styles.resultTitle}>
        <Link to={`${group.url}${query}${entryHash}`}>{group.title}</Link>
      </h2>
      <p className={styles.resultMeta}>
        <span className={styles.glyph} data-tone={info.tone} aria-hidden="true">
          <Icon name={info.icon} size={16} />
        </span>
        <span className={styles.kindWord} data-search-kind>
          {kindWord(group.kind)}
        </span>
        {where ? <span className={styles.where}>{where}</span> : null}
      </p>
      {best.type === SearchDocumentType.Heading && !nameAnswers ? (
        <p className={styles.resultSummary}>
          <span className={styles.summaryLead}>
            <Translate id="search.result.section">Section:</Translate>{' '}
          </span>
          {best.document.t}
        </p>
      ) : null}
      {/* A match in the page's text says which section it is in, then the
          words around the match. */}
      {nameAnswers ? null : (
        <MatchSummary
          result={best}
          lead={best.type === SearchDocumentType.Content ? matchLabel(best) : undefined}
        />
      )}
      {fallbackSummary && (
        <p
          className={styles.resultSummary}
          data-search-summary=""
          dangerouslySetInnerHTML={{
            __html: highlight(fallbackSummary, best.tokens),
          }}
        />
      )}
      {linePending && <p className={clsx(styles.resultSummary, styles.resultSummaryPending)} data-search-summary-pending="" aria-hidden="true" />}
      {moreMatches.length > 0 && (
        <details className={styles.moreMatches}>
          <summary>
            {moreMatches.length === 1 ? (
              <Translate id="search.result.moreMatches.one">
                1 more match on this page
              </Translate>
            ) : (
              <Translate
                id="search.result.moreMatches.many"
                values={{count: moreMatches.length}}>
                {'{count} more matches on this page'}
              </Translate>
            )}
          </summary>
          <ul>
            {moreMatches.map((match) => (
              <li key={`${match.document.i}-${match.type}`}>
                <Link
                  to={`${match.document.u}${highlightQuery(match.document.u, match.tokens)}${
                    match.document.h ?? ''
                  }`}>
                  {matchLabel(match)}
                </Link>
                <MatchSummary result={match} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

// A query in a script our pages are not written in: its dead end offers the
// learning written in that language first (the Language Navigator's home for
// it). Kana before Han, since Japanese mixes both; Han alone reads as Chinese.
const SCRIPT_LANGUAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\p{Script=Hiragana}|\p{Script=Katakana}/u, 'ja'],
  [/\p{Script=Hangul}/u, 'ko'],
  [/\p{Script=Han}/u, 'zh-Hans'],
  [/\p{Script=Arabic}/u, 'ar'],
  [/\p{Script=Cyrillic}/u, 'ru'],
];

function languageOfQuery(query: string): {code: string; name: string} | null {
  for (const [script, code] of SCRIPT_LANGUAGES) {
    if (!script.test(query)) continue;
    const label = (LANGUAGE_LABELS as Record<string, string>)[code];
    return label ? {code, name: label.replace(/\s*\(.*\)\s*$/, '')} : null;
  }
  return null;
}

/** The glossary's definition, when the whole query names a term. */
function DefinitionCard({entry}: {entry: GlossaryEntry}): ReactNode {
  return (
    <aside className={styles.definition} aria-labelledby="search-definition-term" data-search-definition>
      <p className={styles.resultMeta}>
        <span className={styles.glyph} data-tone="neutral" aria-hidden="true">
          <Icon name={KINDS.definition.icon} size={16} />
        </span>
        <span className={styles.kindWord}>
          <Translate id="search.definition.kind">Definition, from our glossary</Translate>
        </span>
      </p>
      <p className={styles.definitionTerm} id="search-definition-term">
        {entry.t}
      </p>
      <p className={styles.definitionText}>{entry.d}</p>
      <p className={styles.definitionMore}>
        <Link to={`${entry.u}${entry.h}`}>
          <Translate id="search.definition.more">Read it in the glossary</Translate>
        </Link>
      </p>
    </aside>
  );
}

function SearchPageContent(): ReactNode {
  const {
    siteConfig: {baseUrl},
  } = useDocusaurusContext();
  const history = useHistory();
  const {searchValue, searchVersion, updateSearchPath} = useSearchQuery();
  // The whole site, always (2026-11-11): the page filters by what a result
  // IS (the kind row below) instead of by the docs section it is filed in.
  // An old address's ?ctx=docs/<section> becomes the matching filter.
  const searchContext = '';
  const [searchQuery, setSearchQuery] = useState(searchValue);
  // The query the page opened with, until its first results are in (see the
  // catalogue rows' lines in the search effect).
  const arrivedQuery = useRef<string | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const [queryReady, setQueryReady] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>();
  // Every match, unranked and unlimited, for the kind counts and filters
  // (see allPagesAfter).
  const [allMatches, setAllMatches] = useState<SearchResult[]>([]);
  const [workerReady, setWorkerReady] = useState(false);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  // What the index being fetched weighs, so the wait says it (see
  // src/lib/searchDownloadSize.ts). Null until known, or if unknown.
  const [sizes, setSizes] = useState<SearchSizes | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [visibleCount, setVisibleCount] = useState(INITIAL_PAGE_COUNT);
  const versionUrl = `${baseUrl}${searchVersion}`;
  const groupedResults = useMemo<KindedGroup[]>(
    () =>
      allPagesAfter(groupSearchResults(searchResults ?? []), allMatches).map((group) => {
        const kind = kindOf(canonicalDocument(group.matches[0]!) as DisplaySearchDocument, baseUrl);
        return {...group, kind, filter: filterOf(kind, group.url, baseUrl)};
      }),
    [searchResults, allMatches, baseUrl],
  );
  const filterCounts = useMemo(() => {
    const counts: Record<FilterId, number> = {all: groupedResults.length, tools: 0, learning: 0, opportunities: 0, people: 0, guides: 0};
    for (const group of groupedResults) counts[group.filter] += 1;
    return counts;
  }, [groupedResults]);
  const filteredResults = useMemo(
    () => (filter === 'all' ? groupedResults : groupedResults.filter((group) => group.filter === filter)),
    [filter, groupedResults],
  );
  const visibleResults = filteredResults.slice(0, visibleCount);
  // The lines of the catalogue rows on screen that were not fetched with the
  // results: a filter, "Show more", or a chunk slower than the first wait.
  const [, setEntryLinesAt] = useState(0);
  const visibleEntryIds = useMemo(
    () => visibleResults.flatMap((group) => (isLandscapeEntryDestination(group.url) ? entryIdOf(canonicalDocument(group.best).h) ?? [] : [])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredResults, visibleCount],
  );
  useEffect(() => {
    if (visibleEntryIds.length === 0 || entryLinesLoaded(visibleEntryIds)) return undefined;
    let cancelled = false;
    // Once the list has stood still: each keystroke changes it.
    const timer = window.setTimeout(() => {
      void loadEntryLines(visibleEntryIds).then(() => {
        if (!cancelled) setEntryLinesAt((at) => at + 1);
      });
    }, ENTRY_LINES_SETTLE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [visibleEntryIds]);
  const trimmedQuery = searchQuery.trim();
  const definition = useMemo(
    () => (trimmedQuery ? matchGlossary(glossary, trimmedQuery) : null),
    [glossary, trimmedQuery],
  );
  // A zero-result page. It used to send the reader to the Landscape's search,
  // whose own empty state sent them back here (visitor journey, 2026-11-11:
  // 通义 → Landscape → "search the whole site" → 通义). It now says what was
  // searched and offers places to browse, none of them another search.
  const queryLanguage = useMemo(() => languageOfQuery(trimmedQuery), [trimmedQuery]);
  const noResults =
    !searching && !bodyLoading && !bodyError && Boolean(searchResults) && groupedResults.length === 0 && !searchError;
  // The catalogue's rows are in these results: a banner telling the reader to
  // search the Landscape for them contradicted the list under it.
  const hasCatalogueRows = groupedResults.some((group) => isLandscapeEntryDestination(group.url));

  // The other half of a dead end, and the one that looks like success.
  //
  // Measured 2026-09-10: searching `cafe` returns TEN results and not one of
  // them contains the word — lunr forgives one substitution, so "Cape Town"
  // and "safely" answer a query the site has no answer for. `quantum knitting`
  // does the same with seven. The reader gets a full page of confident wrong
  // answers and, because the page is not empty, none of the recovery offered
  // to a reader who got nothing.
  //
  // The rule: fire only when NO shown result contains ANY query token as the
  // start of a word. Two details keep it honest. It compares the first four
  // characters, not the whole token, because the index is stemmed and
  // `coding` legitimately matches `code`. And it declines to judge when every
  // token is two characters or fewer, which is what made an early version fire
  // on `ci` — a query whose results ("Add a basic CI check") were perfectly
  // good. Tested against 14 real queries and 6 hopeless ones: it fired on the
  // hopeless ones and none of the real ones.
  //
  // It does not touch ranking or remove a single result. It offers the working
  // route above them, and leaves the reader to judge.
  const lowConfidence = useMemo(() => {
    if (searching || bodyLoading || bodyError || searchError || visibleResults.length === 0) return false;
    // A token long enough to judge on — and "long enough" is script-dependent.
    // In a script that writes words without spaces, two characters IS a whole
    // word: 無料 (free), 安全 (safety), 教程 (tutorial), 코딩 (coding).
    const tokens = relaxedQueryTokens(trimmedQuery).filter((token) =>
      isNonLatinToken(token) ? token.length >= 2 : token.length > 2,
    );
    if (tokens.length === 0) return false;
    // Tokenise the haystack the same way the query is tokenised, then ask
    // whether any result word STARTS with the token's prefix. Not `\b`: no
    // ASCII boundary exists before a Han, Hangul or Cyrillic character, and a
    // first version told exactly the readers whose search had just been fixed
    // that their perfect results were worthless (adversarial review,
    // 2026-09-10).
    const haystackWords =
      foldForMatching(
        visibleResults
          .map((group) => {
            // BOTH documents per match, not just the canonical page: a
            // Content match's own text is what the row shows.
            const documents = group.matches.flatMap((match) => {
              const page = canonicalDocument(match) as {t?: string; d?: string};
              const matched = (match as {document?: {t?: string; d?: string}}).document ?? {};
              return [page.t, page.d, matched.t, matched.d];
            });
            // And the index terms each match actually hit (lunr's
            // matchData). A page found by another name it goes by — an
            // alias such as "coursework" or "postmortem", which is in the index
            // and never on screen — did contain the reader's word; without
            // these the panel told them it did not (2026-11-12).
            const matchedTerms = group.matches.flatMap((match) =>
              match.metadata && typeof match.metadata === 'object' ? Object.keys(match.metadata) : [],
            );
            return `${group.title} ${group.breadcrumbs.join(' ')} ${documents
              .filter(Boolean)
              .join(' ')} ${matchedTerms.join(' ')}`;
          })
          .join(' '),
      ).match(/[\p{L}\p{N}]+/gu) ?? [];
    return !tokens.some((token) => {
      const prefix = token.slice(0, 4);
      // A script with no spaces between words cannot use a word start at all;
      // containment is the only honest test there.
      // A word of the query found inside a result counts too: 免费课程 is
      // one token, and a title holding 免费 holds one of its two words
      // (2026-11-12; two characters, never one, as 入 is not 入门).
      if (isNonLatinToken(token)) {
        return haystackWords.some(
          (word) => word.includes(prefix) || ([...word].length >= 2 && token.includes(word)),
        );
      }
      // `startsWith`, then a contained match for a token long enough that
      // containment is not a coincidence (`Neovim` contains `vim`). Five
      // characters is the floor because three is where the false positives
      // live: `rag` inside `storage`.
      return haystackWords.some(
        (word) =>
          word.startsWith(prefix) || (prefix.length >= 5 && word.includes(prefix)),
      );
    });
  }, [searching, bodyLoading, bodyError, searchError, visibleResults, trimmedQuery]);
  const landscapeQueryPath =
    trimmedQuery === ''
      ? '/landscape'
      : `/landscape?q=${encodeURIComponent(trimmedQuery)}`;
  const pageTitle = searchQuery
    ? translate(
        {
          id: 'theme.SearchPage.existingResultsTitle',
          message: 'Search results for "{query}"',
        },
        {query: searchQuery},
      )
    : translate({
        id: 'theme.SearchPage.emptyResultsTitle',
        message: 'Search the site',
      });

  // Keep the query in the labeled input and browser title; repeating a full
  // reader question in the page heading pushes phone results below the fold.
  const heading = trimmedQuery === ''
    ? translate({id: 'theme.SearchPage.emptyResultsTitle', message: 'Search the site'})
    : translate({id: 'search.resultsHeading', message: 'Search results'});

  // Docusaurus intentionally reports "not browser" during the first hydration
  // render, so the plugin hook temporarily exposes an empty query even when
  // the direct URL contains ?q=. Seed once from the real URL; only subsequent
  // input events are allowed to write query state back to browser history.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSearchQuery(params.get('q') ?? '');
    arrivedQuery.current = (params.get('q') ?? '').trim() ? params.get('q') : null;
    const kind = params.get('kind');
    setFilter(isFilterId(kind) ? kind : filterForSection(params.get('ctx') ?? ''));
    setQueryReady(true);
  }, []);

  /** Show only one kind; the address keeps it, so a shared link does too. */
  // On a phone the filter row scrolls sideways: keep the chosen chip in
  // view (an address with ?kind=guides opens with Guides off the edge).
  const filtersRef = useRef<HTMLDivElement | null>(null);
  const chooseFilter = useCallback(
    (next: FilterId) => {
      setFilter(next);
      setVisibleCount(INITIAL_PAGE_COUNT);
      const params = new URLSearchParams(window.location.search);
      params.delete('ctx');
      if (next === 'all') params.delete('kind');
      else params.set('kind', next);
      history.replace({search: params.toString()});
    },
    [history],
  );

  // The index is fetched once there is something to search for, as the
  // navbar's is: arriving at /search with no query — from the 404 page or How
  // to use this site — started the whole download before a key was pressed,
  // and said nothing (icons judge D11, newcomer judge S2). The size is fetched
  // on arrival, a few hundred bytes, so the page can say it first.
  const wantIndex = queryReady && searchQuery.trim() !== '';
  const [indexWanted, setIndexWanted] = useState(false);
  useEffect(() => {
    if (wantIndex) setIndexWanted(true);
  }, [wantIndex]);

  useEffect(() => {
    if (!queryReady) {
      return;
    }
    let cancelled = false;
    void loadSearchSizes(baseUrl).then((known) => {
      if (!cancelled) {
        setSizes(known);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, queryReady]);

  useEffect(() => {
    if (!queryReady || !indexWanted) {
      return;
    }

    let cancelled = false;
    setWorkerReady(false);
    setSearchError(false);

    void fetchIndexesByWorker(versionUrl, searchContext)
      .then(() => {
        if (!cancelled) {
          setWorkerReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWorkerReady(true);
          setSearchError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [indexWanted, queryReady, searchContext, versionUrl, retry]);

  useEffect(() => () => {
    void cancelSearchDownload(versionUrl, searchContext, 'page');
  }, [versionUrl, searchContext]);

  useEffect(() => {
    if (!queryReady) {
      return;
    }

    let cancelled = false;
    setVisibleCount(INITIAL_PAGE_COUNT);
    setSearchError(false);
    setBodyError(false);

    if (!searchQuery.trim()) {
      setSearchResults(undefined);
      // With the ranked list: the unranked matches alone still drew rows, so
      // an emptied box kept ten results for the query just deleted under
      // "Search the site" (review 2026-11-19).
      setAllMatches([]);
      setSearching(false);
      setBodyLoading(false);
      void cancelSearchDownload(versionUrl, searchContext, 'page');
      return;
    }

    setSearchResults(undefined);
    setAllMatches([]);
    setSearching(true);
    setBodyLoading(true);
    // The ranked list, every match (for the counts) and the glossary (for a
    // definition) arrive together and are set in one render: a definition
    // card or a count that came a moment later pushed the list down under
    // the reader (layout shift, review 2026-11-12).
    const searchStage = () =>
      Promise.all([
        searchRankedPages(versionUrl, searchContext, searchQuery),
        searchAllByWorker(versionUrl, searchContext, searchQuery) as Promise<SearchResult[]>,
        glossaryByWorker(versionUrl, searchContext).catch(() => [] as GlossaryEntry[]),
      ]);
    const timer = window.setTimeout(() => {
      void searchStage()
        .then(async ([results, all, entries]) => {
          // A query that arrived in the address (from the header, the home
          // page or a link) is whole: its first rows' one-line summaries
          // arrive with them, up to a short wait. A query being typed here
          // is not: its lines wait until it has settled (the effect below),
          // so a keystroke's passing results fetch nothing.
          // Not under a kind filter in the address (?kind=people): the first
          // ranked rows are then not the rows drawn, and the effect below
          // fetches for those.
          const kindInAddress = new URLSearchParams(window.location.search).get('kind');
          if (arrivedQuery.current !== null && arrivedQuery.current === searchQuery && (!kindInAddress || kindInAddress === 'all')) {
            arrivedQuery.current = null;
            await Promise.race([
              loadEntryLines(entryIdsOf(results.slice(0, INITIAL_PAGE_COUNT))),
              new Promise((resolve) => window.setTimeout(resolve, ENTRY_LINES_WAIT_MS)),
            ]);
          } else {
            arrivedQuery.current = null;
          }
          if (!cancelled) {
            setSearchResults(results);
            setAllMatches(all);
            setGlossary(entries);
            setSearching(false);
          }
          if (cancelled) return;
          try {
            await fetchCompleteIndexesByWorker(versionUrl, searchContext, 'page');
            if (cancelled) return;
            const [complete, completeAll] = await searchStage();
            if (!cancelled) {
              setSearchResults(complete);
              setAllMatches(completeAll);
            }
          } catch (error) {
            if (!cancelled && (error as Error)?.name !== 'AbortError') setBodyError(true);
          } finally {
            if (!cancelled) setBodyLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchResults([]);
            setSearching(false);
            setSearchError(true);
            setBodyLoading(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [queryReady, searchContext, searchQuery, versionUrl, retry]);

  useEffect(() => {
    if (!queryReady) {
      return;
    }

    // Ignore the hook's deliberate pre-hydration empty value. Once its value
    // matches the actual URL, it becomes the source for browser navigation.
    const currentQuery =
      new URLSearchParams(window.location.search).get('q') ?? '';
    if (searchValue === currentQuery && searchValue !== searchQuery) {
      setSearchQuery(searchValue);
    }
  }, [queryReady, searchQuery, searchValue]);

  const handleSearchInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const nextQuery = event.target.value;
      setSearchQuery(nextQuery);
      updateSearchPath(nextQuery);
    },
    [updateSearchPath],
  );

  const handleSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  }, []);

  const filterLabel = filterWord(filter);
  // The count is the only thing this page announces, so on a low-confidence
  // result set it says so rather than the number the panel contradicts.
  const countMessage =
    lowConfidence
      ? translate(
          {
            id: 'search.pagesFoundLowConfidence.v2',
            message: 'No exact matches for “{query}” — {count} pages with a similar spelling',
          },
          {count: groupedResults.length, query: trimmedQuery},
        )
      : groupedResults.length === 0
        ? translate(
            {id: 'search.pagesFound.none', message: 'No pages match “{query}”'},
            {query: trimmedQuery},
          )
        : filter !== 'all'
          ? translate(
              {id: 'search.pagesFound.filtered', message: '{shown} of {count} pages: {filter}'},
              {shown: filteredResults.length, count: groupedResults.length, filter: filterLabel},
            )
          : groupedResults.length === 1
            ? translate({id: 'search.pagesFound.one', message: '1 page found'})
            : translate(
                {
                  id: 'search.pagesFound.many',
                  message: '{count} pages found',
                },
                {count: groupedResults.length},
              );
  const settled = Boolean(searchResults) && !searching;
  // After the first paint the page's own state says whether it is idle; the
  // mark the inline script set is only for that first paint.
  useEffect(() => {
    if (queryReady) document.documentElement.removeAttribute('data-search-idle');
    return () => document.documentElement.removeAttribute('data-search-idle');
  }, [queryReady]);
  useEffect(() => {
    const row = filtersRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const start = chip.offsetLeft;
    const end = start + chip.offsetWidth;
    if (start < row.scrollLeft || end > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = start - (row.clientWidth - chip.offsetWidth) / 2;
    }
  }, [filter, settled]);

  return (
    <>
      <Head>
        {/* `name`, not `property`: a robots directive is read from the name
            attribute. An internal search results page is exactly what Google
            asks sites not to index. */}
        <meta name="robots" content="noindex, follow" />
      </Head>
      {/* The site's title template, as every other page has it: "Search
          results for "cursor" | AI Coding for All" (SITE-REVIEW item 23). */}
      <PageMetadata title={pageTitle} />
      <PageFrame className={styles.page}>
        <div
          className={clsx(styles.column, queryReady && trimmedQuery === '' && styles.columnIdle)}>
          {/* The column's reserved screen is for results arriving under a
              query, which needs the script: without it, none (review 2).
              The server cannot see the address, so with no query an inline
              script marks <html> before the first paint (as /learning
              does); dropping the room only at hydration moved the footer
              up in view (layout shift 0.097 at 1440px). */}
          <noscript>
            <style>{`.${styles.column} { min-height: 0; }`}</style>
          </noscript>
          <script dangerouslySetInnerHTML={{__html: IDLE_SCRIPT}} />
          <PageHeader title={heading} className={styles.header} />
          {/* A plain GET form: without JavaScript it still carries the query
              (and the filter) to this page's address. */}
          <form
            className={styles.searchForm}
            role="search"
            action={`${baseUrl}search`}
            method="get"
            onSubmit={handleSubmit}>
            <div className={styles.control}>
              <label htmlFor="search-page-query">
                <Translate id="search.query.label.v3">Search tools, courses, people and pages</Translate>
              </label>
              <input
                id="search-page-query"
                type="search"
                name="q"
                className={styles.searchInput}
                onChange={handleSearchInputChange}
                value={searchQuery}
                autoComplete="off"
                enterKeyHint="search"
              />
            </div>
            {filter !== 'all' ? <input type="hidden" name="kind" value={filter} /> : null}
          </form>

          {/* What a result IS, as the filter: the site's subjects, not its
              filing (the old "Search within: Handbook / Tutorials…" select).
              Counts once the results are in. */}
          {/* Hidden while there is nothing to filter — no query yet, or a
              search that settled empty (six zeros say nothing the line
              under them does not). Server-rendered, so the page's shape is
              known before the script runs. */}
          {/* Its place is kept from the first paint, invisible (and out of
              the accessibility tree) until there is something to filter:
              before the script has read the address (and so with no
              JavaScript at all, where six buttons would do nothing), or on
              a search that settled empty. Appearing in place, it moves
              nothing under it. With no query at all it goes, with the
              status line's room: nothing in view sits under them yet. */}
          <div ref={filtersRef} className={styles.filters} role="group" aria-labelledby="search-filters-label" data-search-filters
            hidden={(queryReady && trimmedQuery === '') || undefined}
            data-pending={!queryReady || noResults ? 'true' : undefined}>
            <span className={styles.filtersLabel} id="search-filters-label">
              <Translate id="search.filters.label">Show</Translate>
            </span>
            {SEARCH_FILTERS.map((item) => {
              const count = filterCounts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={styles.filter}
                  data-empty={settled && trimmedQuery !== '' && count === 0 ? 'true' : undefined}
                  aria-pressed={filter === item.id}
                  onClick={() => chooseFilter(item.id)}
                  data-search-filter={item.id}>
                  {filterWord(item.id)}
                  {/* Always there, so a count arriving does not widen the
                      chip; empty until the search settles. */}
                  <span className={styles.filterCount}>
                    {settled && trimmedQuery !== '' ? (
                      <>
                        <span className={styles.srOnly}>, </span>
                        {count}
                      </>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>

          {/* On a dead end the panel under it says the same thing in full,
              so the line is only announced, not shown twice. */}
          <div
            className={clsx(
              styles.status,
              noResults && process.env.NODE_ENV === 'production' && styles.statusQuiet,
              queryReady && trimmedQuery === '' && styles.statusIdle,
            )}
            role="status"
            aria-live="polite"
            aria-atomic="true">
            {/* While the index is still downloading, say so and what it
                weighs, out of a phone's data plan; "Searching…" is for the
                moment after, when the words are being matched. */}
            {!workerReady && searchQuery && !searchResults ? (
              loadingSearchText(sizes?.[searchContext])
            ) : searching ? (
              <Translate id="search.loading">Searching…</Translate>
            ) : null}
            {!searching && searchResults && !searchError && (bodyLoading
              ? 'Showing title and heading matches. Searching full page text…'
              : bodyError ? 'Showing title and heading matches. Full page text did not load.' : countMessage)}
          </div>
          {bodyError ? <p role="status"><button type="button" className={styles.secondaryButton} onClick={() => setRetry((value) => value + 1)}>Try full page search again</button></p> : null}
          {/* Before anything is typed: the hint, beside the comic whose line
              is the advice. A reader who arrives with ?q= never sees it
              flash in: before the real URL is read it shows only when the
              inline script found no query. */}
          {/* Server-rendered too, hidden unless the inline script marked
              the address as having no query, so it is in place at the first
              paint rather than arriving at hydration under the footer. */}
          {(!queryReady || trimmedQuery === '') && !searchError && (
            <div
              className={clsx(styles.emptyState, !queryReady && styles.emptyStatePending)}
              // The empty state proper is the one the page chose; the
              // pending copy is for the first paint only (and hidden unless
              // the address has no query).
              data-search-empty={queryReady ? '' : undefined}
              data-search-empty-pending={queryReady ? undefined : ''}>
              <figure className={`hub-comic-frame ${styles.emptyComic}`}>
                <Comic
                  src="/img/figures/what-is-ai--describe-check.webp"
                  width={800}
                  height={1000}
                  minWidth={768}
                  lazy
                  alt={translate({
                    id: 'search.empty.comic.alt',
                    message:
                      'Two panels show a learner describing a button and music in pictures, then testing the AI-made page while inspecting it with a magnifying glass.',
                  })}
                />
                <figcaption>
                  <Translate id="search.empty.comic.caption">
                    Say it in your words — then check what you get.
                  </Translate>
                </figcaption>
              </figure>
              <p className={styles.emptyHint}>
                <Translate id="search.empty.try">Try</Translate>{' '}
                {['Python', 'student offers', 'slow connection', 'what is MCP'].map((example, index) => (
                  <React.Fragment key={example}>
                    {index > 0 ? ', ' : ''}
                    <Link to={`/search?q=${encodeURIComponent(example)}`}>{example}</Link>
                  </React.Fragment>
                ))}
                <Translate id="search.empty.tryEnd">, or a tool’s name.</Translate>
                {!workerReady && firstSearchText(sizes?.[searchContext]) ? (
                  <>
                    {' '}
                    <span className={styles.costLine} data-search-cost>{firstSearchText(sizes?.[searchContext])}</span>
                  </>
                ) : null}
              </p>
            </div>
          )}
          {searchError && (
            <p className={styles.errorRecovery} role="alert">
              <button type="button" className={styles.secondaryButton} onClick={() => setRetry((value) => value + 1)}>Try search again</button>{' '}
              <Translate id="search.error.v2">Search didn’t load. You can</Translate>{' '}
              <Link to="/materials">
                <Translate id="search.error.materials">browse pages by tag</Translate>
              </Link>{' '}
              <Translate id="search.error.or">or</Translate>{' '}
              <Link to="/landscape">
                <Translate id="search.error.landscape.v2">open the Landscape</Translate>
              </Link>
              .
            </p>
          )}

          {definition && settled ? <DefinitionCard entry={definition.entry} /> : null}

          {noResults &&
            (process.env.NODE_ENV === 'production' ? (
              <div className={styles.deadEnd} data-search-dead-end>
                <p className={styles.deadEndLead}>
                  <Translate id="search.deadEnd.lead.v4" values={{query: trimmedQuery}}>
                    {'Nothing on this site matches “{query}”.'}
                  </Translate>
                </p>
                <p className={styles.deadEndWhy}>
                  <Translate id="search.deadEnd.why.v4">
                    Search reads our pages and the names of the tools, courses,
                    offers and people we list. Our pages are in English; a name
                    in another script is found when an entry carries it. Try
                    fewer words or the English name.
                  </Translate>
                </p>
                {/* Places to browse, none of them another search box: the
                    old empty state sent the reader to the Landscape's search,
                    whose own empty state sent them back here. */}
                <p className={styles.deadEndHead} id="search-dead-end-browse">
                  <Translate id="search.deadEnd.browse.v2">Browse instead</Translate>
                </p>
                <ul className={styles.browseList} aria-labelledby="search-dead-end-browse">
                  {queryLanguage ? (
                    <li>
                      <Link to={`/language-navigator?language=${queryLanguage.code}`} data-search-language-home>
                        <Translate id="search.deadEnd.inLanguage" values={{language: queryLanguage.name}}>
                          {'Learning resources in {language}'}
                        </Translate>
                      </Link>
                    </li>
                  ) : null}
                  <li>
                    <Link to="/landscape">
                      <Translate id="search.deadEnd.landscape.v4">Every tool, course and offer: the Landscape</Translate>
                    </Link>
                  </li>
                  <li>
                    <Link to="/learning">
                      <Translate id="search.deadEnd.learning.v3">The Learning map</Translate>
                    </Link>
                  </li>
                  {queryLanguage ? null : (
                    <li>
                      <Link to="/language-navigator">
                        <Translate id="search.deadEnd.language.v2">Learning in your language</Translate>
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link to="/people">
                      <Translate id="search.deadEnd.people.v4">People to follow</Translate>
                    </Link>
                  </li>
                </ul>
              </div>
            ) : (
              <p>
                <Translate id="search.developmentIndex">
                  The search index is created by the production build.
                </Translate>
              </p>
            ))}

          {lowConfidence ? (
            <div className={styles.deadEnd} data-search-low-confidence>
              <p className={styles.deadEndLead}>
                {/* The status line just above already says "No exact matches
                    for … — N pages with a similar spelling"; the panel asks
                    the question instead of saying it a second time. */}
                <Translate id="search.lowConfidence.lead.v3">
                  Did you mean one of these?
                </Translate>
              </p>
              {/* A typo ("cusor") gets the right page first and this warning.
                  The top result's own name is the likeliest thing the reader
                  meant, so it is offered as a lookup. */}
              {groupedResults[0] &&
                groupedResults[0].title.trim().toLowerCase() !==
                  trimmedQuery.toLowerCase() && (
                  <p className={styles.deadEndPrimary}>
                    {/* Where that name lives: a person is on /people, not on
                        the Landscape. */}
                    <Link
                      to={`${
                        /\/people(?:[/?#]|$)/.test(groupedResults[0].url) ? '/people' : '/landscape'
                      }?q=${encodeURIComponent(groupedResults[0].title.trim())}`}>
                      <Translate
                        id="search.lowConfidence.topResult.v3"
                        values={{title: groupedResults[0].title.trim()}}>
                        {'Look up “{title}”'}
                      </Translate>
                    </Link>
                  </p>
                )}
              <p className={styles.deadEndWhy}>
                <Translate id="search.lowConfidence.why.v3">
                  None of the pages below contains your words; their names are
                  spelled like them.
                </Translate>
              </p>
            </div>
          ) : null}

          <section
            className={clsx(styles.results, visibleResults.length > 0 && styles.resultsFilled)}
            aria-label={translate({
              id: 'search.results.label',
              message: 'Search results',
            })}>
            {visibleResults.map((group) => (
              <SearchResultRow group={group} query={trimmedQuery} key={group.url} />
            ))}
          </section>

          {settled && filter !== 'all' && filteredResults.length === 0 && groupedResults.length > 0 ? (
            <p className={styles.filterEmpty}>
              <Translate id="search.filter.empty" values={{filter: filterLabel}}>
                {'None of these results is under {filter}.'}
              </Translate>{' '}
              <button type="button" className={styles.linkButton} onClick={() => chooseFilter('all')}>
                <Translate id="search.filter.showAll" values={{count: groupedResults.length}}>
                  {'Show all {count}'}
                </Translate>
              </button>
            </p>
          ) : null}

          {visibleCount < filteredResults.length && (
            <button
              className={clsx(styles.secondaryButton, styles.showMore)}
              type="button"
              onClick={() =>
                setVisibleCount((count) => count + INITIAL_PAGE_COUNT)
              }>
              {/* The number it will show: with 13 pages found it said
                  "Show 10 more" and showed 3. */}
              {filteredResults.length - visibleCount === 1 ? (
                <Translate id="search.showMore.one">Show 1 more page</Translate>
              ) : (
                <Translate
                  id="search.showMore.many"
                  values={{count: Math.min(INITIAL_PAGE_COUNT, filteredResults.length - visibleCount)}}>
                  {'Show {count} more pages'}
                </Translate>
              )}
            </button>
          )}

          {/* Results with no catalogue row in them: the Landscape also reads
              each entry's description, which this index does not carry
              (its download stays small). Never shown over results that
              already list catalogue rows, and never on an empty page. */}
          {settled && trimmedQuery !== '' && groupedResults.length > 0 && !hasCatalogueRows && !lowConfidence && (
            <p className={styles.landscapeBridge} data-search-landscape-bridge>
              <Translate id="search.landscapeBridge.intro.v3">
                Looking for a tool, course or program by what it does?
              </Translate>{' '}
              <Link to={landscapeQueryPath}>
                <Translate id="search.landscapeBridge.link.v4">
                  Search descriptions in the Landscape
                </Translate>
              </Link>
            </p>
          )}
          {/* Under the People filter: this index knows a person by name and
              one line, so "SWE-bench" found two unrelated people and none of
              its three authors, who are all listed (review 2026-11-19). The
              People page reads what each person publishes and their sources. */}
          {settled && trimmedQuery !== '' && filter === 'people' && !lowConfidence && (
            <p className={styles.landscapeBridge} data-search-people-bridge>
              <Translate id="search.peopleBridge.intro">
                Looking for people by what they made or write about?
              </Translate>{' '}
              <Link to={`/people?q=${encodeURIComponent(trimmedQuery)}`}>
                <Translate id="search.peopleBridge.link">
                  Search People to follow
                </Translate>
              </Link>
            </p>
          )}
        </div>
      </PageFrame>
    </>
  );
}

export default function SearchPage(): ReactNode {
  return (
    <Layout>
      <SearchPageContent />
    </Layout>
  );
}
