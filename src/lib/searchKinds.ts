/**
 * What a search result is, in words and a glyph, and which filter it falls
 * under (2026-11-11). The navbar suggestions and /search both read this.
 *
 * The plugin stores one letter per page-title record (`k`, see
 * plugins/lib/search-kinds.js); this file turns it into a word a newcomer
 * knows, a glyph from the shared Icon set, and the pillar tone the glyph is
 * drawn in (the ledger: pillar colour only as a 16px glyph or a 2px rule).
 *
 * Plain data and small pure functions; no React, so both search surfaces
 * and scripts can import it.
 */
import type {IconName} from '../components/Icon/index.tsx';
import {subjectOf, SUBJECTS, type SubjectId} from '../data/siteNav.ts';

export type KindCode = 't' | 'c' | 'r' | 'o' | 'm' | 'p' | 'z' | 'g' | 'a';
/** A glossary definition shown before the results; not a stored kind. */
export type ResultKind = KindCode | 'definition';
export type FilterId = 'all' | 'tools' | 'learning' | 'opportunities' | 'people' | 'guides';
export type Tone = 'tools' | 'learning' | 'opportunities' | 'people' | 'neutral';

interface KindInfo {
  word: string;
  icon: IconName;
  tone: Tone;
  /** The filter it falls under; a page's comes from its subject instead. */
  group: Exclude<FilterId, 'all'> | null;
}

export const KINDS: Record<ResultKind, KindInfo> = {
  t: {word: 'Tool', icon: 'hammer', tone: 'tools', group: 'tools'},
  z: {word: 'Organization', icon: 'building', tone: 'tools', group: 'tools'},
  c: {word: 'Course', icon: 'cap', tone: 'learning', group: 'learning'},
  r: {word: 'Resource', icon: 'book', tone: 'learning', group: 'learning'},
  o: {word: 'Opportunity', icon: 'gift', tone: 'opportunities', group: 'opportunities'},
  p: {word: 'Person', icon: 'people', tone: 'people', group: 'people'},
  m: {word: 'Community', icon: 'people', tone: 'people', group: 'people'},
  g: {word: 'Guide', icon: 'compass', tone: 'neutral', group: 'guides'},
  a: {word: 'Page', icon: 'map', tone: 'neutral', group: null},
  definition: {word: 'Definition', icon: 'language', tone: 'neutral', group: 'guides'},
};

/** The results page's filter row, in this order. */
export const SEARCH_FILTERS: ReadonlyArray<{id: FilterId; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'tools', label: 'Tools'},
  {id: 'learning', label: 'Learning'},
  {id: 'opportunities', label: 'Opportunities'},
  {id: 'people', label: 'People'},
  {id: 'guides', label: 'Guides'},
];

export function isFilterId(value: string | null | undefined): value is FilterId {
  return SEARCH_FILTERS.some((filter) => filter.id === value);
}

/** Strip the base URL and any query or hash: the site path a record names. */
export function localPath(url: string, baseUrl: string): string {
  const bare = url.split(/[?#]/, 1)[0]!;
  const local = bare.startsWith(baseUrl) ? `/${bare.slice(baseUrl.length)}` : bare;
  return local.length > 1 ? local.replace(/\/+$/, '') : local;
}

const KIND_CODES = new Set<string>(Object.keys(KINDS));

/** A record's kind: the stored letter, or (for an index built before the
 * letter existed) what its address says. */
export function kindOf(document: {k?: string; u: string}, baseUrl: string): KindCode {
  if (document.k && KIND_CODES.has(document.k) && document.k !== 'definition') return document.k as KindCode;
  const path = localPath(document.u, baseUrl);
  if (path === '/people' && document.u.includes('?q=')) return 'p';
  if (path.startsWith('/docs/')) return 'g';
  return 'a';
}

const GROUP_BY_SUBJECT: Partial<Record<SubjectId, Exclude<FilterId, 'all'>>> = {
  tools: 'tools',
  learn: 'learning',
  opportunities: 'opportunities',
  people: 'people',
};

/** The filter a record falls under. A page (the maps, navigators, lists)
 * falls under the subject the header lights for it; the rest are guides. */
export function filterOf(kind: ResultKind, url: string, baseUrl: string): Exclude<FilterId, 'all'> {
  const group = KINDS[kind].group;
  if (group) return group;
  const subject = subjectOf(localPath(url, baseUrl));
  return (subject && GROUP_BY_SUBJECT[subject.id]) || 'guides';
}

/** The section a scoped navbar search was narrowed to, read as the filter
 * the results page shows for it: /docs/tools → Tools, and so on. */
export function filterForSection(section: string): FilterId {
  if (section === 'docs/tools') return 'tools';
  if (section === 'docs/learn') return 'learning';
  if (section === 'docs/opportunities') return 'opportunities';
  return section ? 'guides' : 'all';
}

/** A catalogue row's fact, unless the shelf it sits on already says it:
 * "Student offers · Student offer" is one fact said twice. */
export function factBeside(shelves: readonly string[] | undefined, fact: string | undefined): string | undefined {
  if (!fact) return undefined;
  const said = fact.toLowerCase();
  return (shelves ?? []).some((shelf) => [said, `${said}s`].includes(shelf.toLowerCase())) ? undefined : fact;
}

/** The glyph each of the header's subjects wears in the empty search box. */
export const SUBJECT_ICONS: Record<SubjectId, IconName> = {
  start: 'sprout',
  tools: 'hammer',
  learn: 'cap',
  people: 'people',
  opportunities: 'gift',
  explore: 'compass',
  landscape: 'map',
};

/** A subject with no tab row (Landscape has its own view switch) says what
 * it holds instead, so no row in the empty box goes without a line. */
const SUBJECT_LINES: Partial<Record<SubjectId, string>> = {
  landscape: 'Every tool, resource and opportunity on one page',
};

/** The header's subjects, as the empty search box offers them: each with
 * the names of its views as its one line ("Choose a tool · All tools ·
 * By maker"), straight from src/data/siteNav.ts. */
export const SEARCH_DESTINATIONS = SUBJECTS.map((subject) => ({
  id: subject.id,
  label: subject.label,
  to: subject.to,
  icon: SUBJECT_ICONS[subject.id],
  line: subject.tabs.map((tab) => tab.label).join(' · ') || SUBJECT_LINES[subject.id] || '',
}));

/** Every glyph the search surfaces draw, for the dropdown's template. */
export const SEARCH_ICONS: readonly IconName[] = [
  ...new Set<IconName>([...Object.values(KINDS).map((kind) => kind.icon), ...Object.values(SUBJECT_ICONS)]),
];

// ---------------------------------------------------------------------------
// The glossary: a term's meaning before the results.

/** Words that ask what something means, at the start of a query. */
const DEFINITION_ASKS = /^(?:what(?:'s|’s| is| are| does)|whats|define|definition of|meaning of|what do you mean by|explain|qué es|que es|o que é|什么是)\s+/i;

function normalizeTerm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[“”"'’?!.:]/g, '')
    .replace(/[-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The term a query asks about: "what is an agent?" → "agent". */
export function termOfQuery(query: string): string {
  let text = query.trim();
  text = text.replace(DEFINITION_ASKS, '');
  text = text.replace(/\s+(?:mean|means|meaning|stand for|是什么|是什么意思)\s*\??$/i, '');
  text = normalizeTerm(text).replace(/^(?:an?|the)\s+/, '');
  return text;
}

/** The names a glossary heading answers to: "MCP (Model Context Protocol)"
 * → "mcp (model context protocol)", "mcp", "model context protocol";
 * "Bug and debugging" → also "bug", "debugging". */
export function namesOfTerm(heading: string): string[] {
  const names = new Set<string>();
  const whole = normalizeTerm(heading);
  names.add(whole);
  const paren = heading.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (paren) {
    names.add(normalizeTerm(paren[1]!));
    for (const part of paren[2]!.split(/,|;|\bor\b/)) {
      const name = normalizeTerm(part.replace(/^(?:and|also)\s+/i, ''));
      if (name) names.add(name);
    }
  }
  const base = paren ? paren[1]! : heading;
  for (const part of base.split(/\s+and\s+/i)) names.add(normalizeTerm(part));
  return [...names].filter(Boolean);
}

/** A singular for an English plural, for matching only: agents → agent. */
function singular(word: string): string {
  if (/ies$/.test(word)) return `${word.slice(0, -3)}y`;
  if (/(?:ss|us|is)$/.test(word)) return word;
  return word.replace(/s$/, '');
}

export interface GlossaryMatch<T> {
  entry: T;
  name: string;
}

/**
 * The glossary entry a query is asking for, or null. Only when the WHOLE
 * query (less a "what is") is one of the term's names, so "agent" and "what
 * is MCP" find their definition and "agent permissions secrets" does not.
 * It never touches the results; it is shown above them.
 */
export function matchGlossary<T extends {t: string}>(entries: readonly T[], query: string): GlossaryMatch<T> | null {
  const term = termOfQuery(query);
  if (term.length < 2) return null;
  const wanted = new Set([term, singular(term)]);
  for (const entry of entries) {
    for (const name of namesOfTerm(entry.t)) {
      if (wanted.has(name) || wanted.has(singular(name))) return {entry, name};
    }
  }
  return null;
}
