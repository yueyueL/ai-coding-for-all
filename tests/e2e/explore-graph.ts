// The /explore discovery graph exactly as the built site ships it, read once
// per worker, and the few page helpers every discovery spec shares.
//
// The /explore route module carries an INDEX of every node (its name, kinds,
// link and one line, plus the opening words). Each node's panel (what it is,
// its maker and official site, its typed groups of connections, its full-page
// link and the next ring of words) lives in one of the bucketed detail chunks
// plugins/explore-details.js writes, which the page loads when a reader
// hovers, focuses or opens that node. Both are read here from .docusaurus, the
// build the suite serves (as docs-pages.spec.ts does), so an expectation is
// always about the bytes in the browser.
//
// The owner's word file (design/explore/explore-words.yml) is read here too:
// it is the only source of the cloud's words, their order and the words the
// owner related to each one, and the browser specs compare the page with it.
// It must be the file the build was made from. When the working copy has moved
// on and the build has not (an edit in progress), EXPLORE_WORDS_FILE names the
// copy the build used; otherwise rebuild first.

import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createRequire} from 'node:module';
import {expect, type Locator, type Page} from '@playwright/test';
import {lensOrder} from '../../src/components/ExploreDiscovery/lens';

export interface DiscoveryNode {
  id: string;
  label: string;
  /** The item's own name, when the cloud word renames it (a course the cloud calls "Kaggle"). */
  title?: string;
  kind: string;
  wordKind: 'tool' | 'idea' | 'goal' | 'organization';
  wordWeight?: number;
  /** Empty where the projection had only a placeholder for it. */
  description: string;
  href?: string;
  logo?: string;
  cost?: string;
  level?: string;
  format?: string;
  languageCodes?: string[];
  aliases?: string[];
  /** The reviewed organizations that make it. */
  makers?: string[];
  /** One of the cloud's own words. */
  inCloud?: boolean;
  /** Only when it needs saying: closing, check, deadline or retired. */
  lifecycle?: string;
  /** Where the word sits on the field map, by way, as the build places it
   * (plugins/explore-views/_words.js; craft round 1, 2026-10-27). */
  areas?: Partial<Record<'part' | 'guide' | 'also' | 'related', string[]>>;
}

export interface DiscoveryGroup {
  type: string;
  title: string;
  items: string[];
  total?: number;
  fill?: boolean;
  notes?: Record<string, string>;
}

export interface DiscoveryDetail {
  what: string;
  /** `site`: no reviewed maker, only where it is published (and perhaps the kind of maker). */
  maker?: {id?: string; name: string; type?: string | null; site?: boolean};
  official?: string;
  /** How the official link reads: a host, or host/account on a code host (github.com/meta-llama). */
  officialLabel?: string;
  costNote?: string;
  /** An opportunity's own "who can apply": the maps' few words for its groups and countries (eligibilityWords), round 3. */
  who?: string;
  /** The record's own words on who may apply, in full (round 3 refinement): under `who`, or alone as "Who and where". */
  whoRecord?: string;
  /** An editors' pick's reason, quoted from its record (convention 9), the day it was judged, and a tool's own region (round 3). */
  pick?: {recommendedFor: string; reviewed?: string; where?: string};
  /** `from`: borrowed from tools like it, which the panel says. */
  first?: {id: string; time?: string | null; device?: string | null; from?: string};
  groups: DiscoveryGroup[];
  page: {href: string; label: string; external?: boolean};
  ring: string[];
}

export interface DiscoveryIndex {
  version: number;
  featured: string[];
  starters: Record<'tool' | 'idea' | 'goal', string[]>;
  more: string[];
  organizations: string[];
  buckets: number;
  nodes: Record<string, DiscoveryNode>;
}

const root = process.cwd();
const BUILD_FIRST = 'Build the site before running these tests.';
const built = (...parts: string[]) => join(root, '.docusaurus', ...parts);

export const graph = (JSON.parse(readFileSync(built('explore-pages', 'default', 'explore-outline.json'), 'utf8')) as {discovery?: DiscoveryIndex}).discovery!;
if (!graph?.nodes || !Number.isInteger(graph.buckets)) throw new Error(`The built Explore outline has no discovery index. ${BUILD_FIRST}`);

/** Every node's panel detail, and which chunk carries it (from the files the build wrote). */
export const details: Record<string, DiscoveryDetail> = {};
export const bucketOf: Record<string, number> = {};
for (let bucket = 0; bucket < graph.buckets; bucket += 1) {
  const chunk = JSON.parse(readFileSync(built('explore-details', 'default', `explore-detail-${bucket}.json`), 'utf8')) as Record<string, DiscoveryDetail>;
  for (const [id, detail] of Object.entries(chunk)) {
    details[id] = detail;
    bucketOf[id] = bucket;
  }
}

export function node(id: string): DiscoveryNode {
  const found = Object.hasOwn(graph.nodes, id) ? graph.nodes[id] : undefined;
  if (!found) throw new Error(`${id} is not on the built discovery graph. ${BUILD_FIRST}`);
  return found;
}

export function detail(id: string): DiscoveryDetail {
  const found = Object.hasOwn(details, id) ? details[id] : undefined;
  if (!found) throw new Error(`${id} has no built panel detail. ${BUILD_FIRST}`);
  return found;
}

const isNode = (id: string | undefined): id is string => Boolean(id) && Object.hasOwn(graph.nodes, id!);
const unique = (ids: Array<string | undefined>) => [...new Set(ids.filter(isNode))];

/** The panel shows these groups as lists of things to read or apply for: the first two, then a fold. */
export const MATERIAL_GROUPS = new Set(['courses', 'docs', 'research', 'learn', 'learn-more', 'start', 'ways-in', 'related-offers', 'try-it']);
/** Words in the first ring, and in the next ring, before "Show more connections". */
export const RING_ONE = 16;
export const RING_TWO = 8;
/** Words the first ring takes from each borrowed group. */
export const BORROWED_IN_RING = 2;

/** A group the panel borrows (its maker's other work, or a fill from its group or area) rather than one of its own relations. */
export const isBorrowed = (group: DiscoveryGroup): boolean => group.type === 'from-maker' || Boolean(group.fill);

/** The groups a card shows as its own sections ("More about …", under the
 * words since round 3), in order: its ways in first (who can apply; the
 * summary's "Ways in ↓" lands there), then the rest in the build's order.
 * The maker is a fact, not a section. */
export function sectionGroups(id: string): DiscoveryGroup[] {
  const groups = detail(id).groups
    .filter((group) => group.type !== 'made-by')
    .map((group) => ({...group, items: group.items.filter((item) => isNode(item) && item !== id)}))
    .filter((group) => group.items.length > 0);
  return [...groups.filter((group) => group.type === 'ways-in'), ...groups.filter((group) => group.type !== 'ways-in')];
}

/** The card's h3 headings, in reading order: the summary's, then its sections'. */
export function panelHeadings(id: string): string[] {
  const {first} = detail(id);
  return ['What it is', ...(first && isNode(first.id) ? ['Do this first'] : []), ...sectionGroups(id).map((group) => group.title)];
}

/** The term of the maker fact: a maker known only by its site says where it is published. */
export function makerTerm(id: string): string {
  const maker = detail(id).maker;
  return maker?.site && !maker.type ? 'Published at' : 'Made by';
}

/** Where the panel shows an item: 'what' (its maker, a fact), 'first' (Do this first), the type of
 * the section that lists it, or null when the panel does not show it. */
export function placeOf(id: string, item: string): string | null {
  const {maker, first} = detail(id);
  if (!isNode(item) || item === id) return null;
  if (maker?.id === item) return 'what';
  if (first?.id === item) return 'first';
  return sectionGroups(id).find((group) => group.items.includes(item))?.type ?? null;
}

/** Every node the panel links to: its maker, what to try first, then each section's items. */
export function panelLinks(id: string): string[] {
  const {maker, first} = detail(id);
  return unique([maker?.id, first?.id, ...sectionGroups(id).flatMap((group) => group.items)]).filter((other) => other !== id);
}

/** The first ring around an opened word: what to try first, then the items of its own groups,
 * interleaved across them so each kind of connection comes up before the second item of any one,
 * then at most BORROWED_IN_RING words from each borrowed group. */
export function connections(id: string): string[] {
  const {first, groups} = detail(id);
  const items = (group: DiscoveryGroup) => group.items.filter((item) => item !== id && isNode(item));
  const lists = [
    ...(first && isNode(first.id) ? [[first.id]] : []),
    ...groups.filter((group) => !isBorrowed(group)).map(items),
  ];
  const out: string[] = [];
  for (let at = 0; lists.some((list) => at < list.length); at += 1) for (const list of lists) if (at < list.length) out.push(list[at]!);
  const ring = unique(out);
  for (const group of groups.filter(isBorrowed)) ring.push(...items(group).filter((item) => !ring.includes(item)).slice(0, BORROWED_IN_RING));
  return ring;
}

/** The next ring: words two steps away that are not already in the first ring. */
export function nextRing(id: string): string[] {
  const near = new Set(connections(id));
  return detail(id).ring.filter((other) => other !== id && !near.has(other) && isNode(other));
}

// What the panel says, word for word.

/** The name an item has in a panel's lists, in "Do this first" and in the trail: its own name when
 * the cloud word renames it. The cloud and the panel's heading keep the cloud word. */
export function itemName(id: string): string {
  const item = node(id);
  return item.title ?? item.label;
}

/** The term before an offer's note: a tool's own route says how to start, any other offer who can apply. */
export const noteLabel = (item: string): string => (item.startsWith('access:') ? 'How to start:' : 'Who can apply:');

/** The placeholder lines older builds carried as a grouping's description. A panel never shows one. */
export const PLACEHOLDER = /^(Products and resources grouped under .+ in the Hub|Explore .+ by purpose, then open an entry or follow a related idea|Read .+ on the Hub|Explore .+ (for this purpose|across related shelves))\.$/;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The line a list row gives under its name: none when it is empty or a placeholder, and none when
 * its note starts with it, since the note is shown whole. */
export function rowDescription(item: string, note?: string): string | null {
  const {description} = node(item);
  if (!description || PLACEHOLDER.test(description.trim())) return null;
  return note && squash(note).startsWith(squash(description)) ? null : description;
}

const LEVEL_WORDS: Record<string, string> = {newcomer: 'Newcomer', intermediate: 'Intermediate', advanced: 'Advanced', varies: 'Mixed levels'};
/** A row's level, as its facts line says it. */
export const levelWord = (level: string): string => (Object.hasOwn(LEVEL_WORDS, level) ? LEVEL_WORDS[level]! : `${level[0]!.toUpperCase()}${level.slice(1)}`);
const LIFECYCLE_WORDS: Record<string, string> = {closing: 'Closing soon', check: 'Check dates', deadline: 'Has a deadline', retired: 'Retired'};
/** The status a panel shows beside a listed item, when its dates or state need checking. */
export function statusWord(item: string): string | null {
  const {lifecycle} = node(item);
  return lifecycle && Object.hasOwn(LIFECYCLE_WORDS, lifecycle) ? LIFECYCLE_WORDS[lifecycle]! : null;
}

/** What a borrowed section says about where its items come from, or null when it says nothing. */
export function fillNote(id: string, group: DiscoveryGroup): string | null {
  if (!group.fill) return null;
  const {label} = node(id);
  if (group.type === 'courses' || group.type === 'ideas') {
    const subject = /^(?:Learning for|Courses for|Ideas behind) (.+)$/.exec(group.title)?.[1];
    return subject ? `${label} has no ${group.type} of its own here; these are shared by several ${subject}.` : `Shared by several tools like ${label}.`;
  }
  if (group.type === 'from-maker') return `More from ${detail(id).maker?.name ?? group.title.replace(/^From /, '')}.`;
  if (group.type === 'same-group' || group.type === 'same-area') {
    const own = new Set(detail(id).groups.filter((other) => !other.fill).flatMap((other) => other.items).filter((item) => item !== id && isNode(item)));
    if (own.size < 3) return `${label} has few connections of its own, so these come from its ${group.type === 'same-area' ? 'area' : 'group'}.`;
  }
  return null;
}

/** What a capped section says under its items, and its link to where the rest are: an organization's
 * own page, the maker's panel for the maker's other work, and the list's page for a list's members, or
 * for the list an item is on when the panel's page is the item's place in it (an anchor). */
export function restOf(id: string, group: DiscoveryGroup): {text: string; link: {name: string; href?: string; node?: string} | null} | null {
  const shown = group.items.filter((item) => item !== id && isNode(item)).length;
  if (!group.total || group.total <= shown) return null;
  const {page, maker} = detail(id);
  if (node(id).kind === 'organization' && !page.external) {
    const name = `All ${group.total} on ${node(id).label}'s organization page`;
    return {text: name, link: {name, href: page.href}};
  }
  const text = `The first ${shown} of ${group.total}.`;
  if (group.type === 'from-maker' && maker?.id && isNode(maker.id)) return {text, link: {name: `More from ${itemName(maker.id)}`, node: maker.id}};
  if (!page.external && (group.type === 'in-group' || (group.type === 'same-list' && page.href.includes('#')))) return {text, link: {name: `See all ${group.total}`, href: page.href}};
  return {text, link: null};
}

const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};
/** How the panel's Official site link reads: the label the build gives it, or the bare host. */
export function officialName(id: string): string | null {
  const {official, officialLabel} = detail(id);
  return official ? officialLabel ?? hostOf(official) : null;
}

/** One node for every id prefix and kind on the graph, in index order: a panel is assembled per kind. */
export const kindSample: string[] = (() => {
  const seen = new Map<string, string>();
  for (const [id, item] of Object.entries(graph.nodes)) {
    const key = `${id.slice(0, id.indexOf(':'))}/${item.kind}`;
    if (!seen.has(key)) seen.set(key, id);
  }
  return [...seen.values()];
})();

// The owner's word file.
interface ExploreWord {label: string; node: string; related?: string[]}
export interface ExploreWords {
  starters: {tools: ExploreWord[]; ideas: ExploreWord[]; goals: ExploreWord[]};
  more: string[];
  featured: string[];
  prominence?: Record<string, number>;
  nodes?: Record<string, string>;
}

export const WORDS_FILE = resolve(root, process.env.EXPLORE_WORDS_FILE ?? join('design', 'explore', 'explore-words.yml'));
const {load} = createRequire(join(root, 'package.json'))('js-yaml') as {load: (source: string) => unknown};
export const wordConfig = load(readFileSync(WORDS_FILE, 'utf8')) as ExploreWords;
export const TABS = [{kind: 'tool', key: 'tools', label: 'Tools'}, {kind: 'idea', key: 'ideas', label: 'Ideas'}, {kind: 'goal', key: 'goals', label: 'Things to do'}] as const;
/** The legend is the filter (2026-11-11): All, the three kinds of word the
 * word file starts from, and Organizations. */
export const FILTER_LIST = 'Kinds of word';
export const FILTER_TABS = ['All', ...TABS.map((tab) => tab.label), 'Organizations'];
export const configuredWords: ExploreWord[] = TABS.flatMap((tab) => wordConfig.starters[tab.key]);

export function configuredId(label: string): string {
  const id = configuredWords.find((word) => word.label === label)?.node ?? wordConfig.nodes?.[label];
  if (!id || id === '?' || !isNode(id)) throw new Error(`Configured word ${label} must resolve to an existing Hub node. ${BUILD_FIRST} (Reading ${WORDS_FILE}; set EXPLORE_WORDS_FILE to the word file the build was made from.)`);
  return id;
}

// How the cloud shows its words.

/** The opening words of a filter ('all' is All), set as the cloud sets them — a lens, the first in the
 * word file's order in the middle (src/components/ExploreDiscovery/lens.ts) — and what "More words"
 * adds under them: on All, the starting words it does not feature (Tools, Ideas, then Things to do)
 * and then More words; on a kind, its More words. Organizations has no more. */
export function openingWords(kind: 'all' | 'tool' | 'idea' | 'goal' | 'organization', expanded = false): string[] {
  const opening = (kind === 'all' ? graph.featured : kind === 'organization' ? graph.organizations : graph.starters[kind]).filter(isNode);
  if (kind === 'organization') return lensOrder(opening);
  const more = graph.more.filter((id) => isNode(id) && (kind === 'all' || graph.nodes[id]!.wordKind === kind));
  const extra = [...(kind === 'all' ? TABS.flatMap((tab) => graph.starters[tab.kind]) : []), ...more];
  return [...lensOrder(opening), ...(expanded ? unique(extra).filter((id) => !opening.includes(id) && isNode(id)) : [])];
}

const CLOUD = new Set([...graph.featured, ...TABS.flatMap((tab) => graph.starters[tab.kind]), ...graph.more]);
/** The kind a word is shown as: its colour, its shape and its legend entry. The cloud's own words
 * keep the kind the word file gives them; elsewhere a person and a list (a shelf, a route, a group
 * or a pillar) are not called ideas. */
export function shownKind(id: string): string {
  const item = node(id);
  if (item.wordKind !== 'idea' || item.inCloud || CLOUD.has(id)) return item.wordKind;
  return item.kind === 'person' ? 'person' : ['category', 'pillar'].includes(item.kind) ? 'list' : 'idea';
}
/** Each shown kind's name, one and many (the legend's entries). */
export const KIND_NAMES: Record<string, {one: string; many: string}> = {
  tool: {one: 'Tool', many: 'Tools'}, idea: {one: 'Idea', many: 'Ideas'}, goal: {one: 'Thing to do', many: 'Things to do'},
  organization: {one: 'Organization', many: 'Organizations'}, person: {one: 'Person', many: 'People'}, list: {one: 'List', many: 'Lists'},
};
const KIND_LABELS: Record<string, string> = {
  topic: 'Research & practice', category: 'A closer look', pillar: 'Across the site',
  concept: 'Concept', tool: 'Tool', resource: 'Learning resource', opportunity: 'Opportunity',
  tutorial: 'Hands-on tutorial', guide: 'Our guide', person: 'Person', organization: 'Organization',
};
/** A word's text among the words on show: its label, then its kind when another word on show has the
 * same label ("Cursor · Organization"), or what it is when the kind is shared too ("Prompting · Our
 * guide"), or nothing more when neither tells it apart. The word in the middle of a re-centred cloud
 * keeps its label alone. */
export function wordText(id: string, shown: string[], centre?: string): string {
  const {label} = node(id);
  const twins = shown.filter((other) => node(other).label === label);
  if (twins.length < 2 || id === centre) return label;
  const kindTag = (other: string) => KIND_NAMES[shownKind(other)]?.one ?? shownKind(other);
  const whatTag = (other: string) => KIND_LABELS[node(other).kind] ?? node(other).kind;
  const sameKind = twins.filter((other) => kindTag(other) === kindTag(id));
  if (sameKind.length === 1) return `${label} · ${kindTag(id)}`;
  return sameKind.filter((other) => whatTag(other) === whatTag(id)).length === 1 ? `${label} · ${whatTag(id)}` : label;
}

// Page helpers.
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function explorer(page: Page): Locator {
  return page.getByRole('region', {name: 'Words and areas', exact: true});
}

/** The open word's card beside the words: its summary (what it is, its
 * facts, an editors' pick, what to try first, its guide). */
export function panel(page: Page): Locator {
  return explorer(page).locator('[data-discovery-panel]');
}

/** The open word's whole card: the summary beside the words and its
 * sections under them, in "More about …" (round 3: the sections moved out of
 * the summary, which had left two thirds of the page empty beside it). */
export function card(page: Page): Locator {
  return explorer(page).locator('[data-discovery-panel], [data-discovery-more]');
}

/** A word in the cloud. */
export function word(page: Page, id: string): Locator {
  return explorer(page).locator(`[data-discovery-node="${id}"]`).first();
}

/** Find a word (2026-11-11): a combobox in the page's head, beside the stage. */
export function findBox(page: Page): Locator {
  return page.getByRole('combobox', {name: 'Find a word', exact: true});
}

/** One of Find a word's options. */
export function found(page: Page, id: string): Locator {
  return page.locator(`#discovery-results [data-discovery-result="${id}"]`);
}

/** The panel's link to the node's own full page. */
export function pageLink(page: Page): Locator {
  return panel(page).locator('[data-discovery-page]');
}

/** The panel's one status line: "Opening X…" or "Could not load X", and empty once the panel is open. */
export function panelStatus(page: Page): Locator {
  return panel(page).getByRole('status');
}

/** The address of the chunk that carries a node's panel details. */
export function detailChunk(id: string): RegExp {
  return new RegExp(`/explore-detail\\.${bucketOf[id]}\\.[^/]*\\.js$`);
}

/** A fact in "What it is" (Made by, Cost, Official site): the description beside its term. */
export function fact(page: Page, term: string): Locator {
  return panel(page).locator('[data-discovery-section="what"] dt', {hasText: new RegExp(`^${escapeRegExp(term)}$`)}).locator('xpath=following-sibling::dd[1]');
}

/** The panel is open on this node: its details arrived, its heading shows and the URL names it. */
export async function expectOpen(page: Page, id: string): Promise<void> {
  const aside = panel(page);
  await expect(aside).toHaveAttribute('data-discovery-panel', id);
  await expect(aside.getByRole('heading', {level: 2, name: node(id).label, exact: true})).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('node')).toBe(id);
}

/** On a phone a card's "More about …" shows its ways in, the rest behind one
 * button that names them (craft round 1; round 3 under the words): open it,
 * where it is shown and closed. */
export async function showWholeCard(page: Page): Promise<void> {
  const more = explorer(page).locator('[data-discovery-card-more]');
  if ((await more.count()) && (await more.isVisible()) && (await more.getAttribute('aria-expanded')) === 'false') {
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
  }
}

/** The open card's link to another node, unfolding its list first when it is past the first two. */
export async function revealRelated(page: Page, id: string): Promise<Locator> {
  const links = card(page).locator(`[data-discovery-related="${id}"]`);
  await expect(links.first(), `${node(id).label} is linked from the open panel`).toBeAttached();
  for (const link of await links.all()) if (await link.isVisible()) return link;
  await showWholeCard(page);
  for (const link of await links.all()) if (await link.isVisible()) return link;
  const link = links.first();
  await link.locator('xpath=ancestor::details[1]/summary').click();
  await expect(link).toBeVisible();
  return link;
}

/** A chosen word's lanes (2026-11-11, src/components/ExploreDiscovery): its
 * connections by what they are — its first step, its own groups, then what
 * it borrows — each lane showing its first five before "+N". */
const LANE_KINDS: Array<[string, string[]]> = [['tool', ['tool']], ['idea', ['concept', 'topic']], ['organization', ['organization']], ['learning', ['resource']], ['opportunity', ['opportunity']], ['site', ['guide', 'tutorial', 'category', 'pillar']], ['person', ['person']]];
export const LANE_SHOWN = 5;
export function lanesOf(id: string): Array<{lane: string; items: string[]}> {
  const d = detail(id);
  const borrowed = (group: DiscoveryGroup) => isBorrowed(group);
  const ids = unique([d.first?.id, ...d.groups.filter((group) => !borrowed(group)).flatMap((group) => group.items), ...d.groups.filter(borrowed).flatMap((group) => group.items)]).filter((other) => other !== id);
  // A cloud word sits in the lane of what the cloud shows it as.
  const laneOf = (other: string) => (CLOUD.has(other) && ['tool', 'organization'].includes(node(other).wordKind) ? node(other).wordKind : LANE_KINDS.find(([, kinds]) => kinds.includes(node(other).kind))?.[0] ?? 'site');
  return LANE_KINDS.map(([lane]) => ({lane, items: ids.filter((other) => laneOf(other) === lane)})).filter((lane) => lane.items.length > 0);
}
/** The lane words on show before any "+N". */
export function laneShown(id: string): string[] {
  return lanesOf(id).flatMap((lane) => lane.items.slice(0, LANE_SHOWN));
}

/** The ids of the cloud words a locator matches, in reading order. */
export function wordIds(words: Locator): Promise<string[]> {
  return words.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-discovery-node')!));
}

/** Every area a node sits in, strongest way first (its `data-areas`). */
export function placedIn(id: string): string[] {
  const areas = graph.nodes[id]?.areas ?? {};
  return (['part', 'guide', 'also', 'related'] as const).flatMap((way) => areas[way] ?? []);
}
