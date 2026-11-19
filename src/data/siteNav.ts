/**
 * The site's navigation, by subject (2026-11-11).
 *
 * One model for the header, the phone drawer, the footer, the no-script menu,
 * the tab row above a subject's pages (src/components/PillarNav) and the
 * first crumb on a docs page. Nothing else spells these labels or routes:
 * docusaurus.config.ts builds the bar and the footer from this file, and the
 * components import it.
 *
 * The bar used to name page types (Maps, Guides, Finders & dates, behind one
 * "Browse" menu that was lit on two thirds of the site). It now names what a
 * visitor came for: seven plain links, one front door each, and under each a
 * short row of that subject's other views.
 *
 * Plain data and pure functions, no imports: the site config (Node), the
 * validators (scripts/test-site-nav.mjs) and the browser all read it.
 * Paths are local (no base URL, no trailing slash).
 */

export type SubjectId = 'start' | 'tools' | 'learn' | 'people' | 'opportunities' | 'explore' | 'landscape';

export interface NavLink {
  label: string;
  to: string;
}

export interface Tab extends NavLink {
  id: string;
  /** The tab's name away from its row (the footer, the drawer's shortcuts),
   * where "Guides" or "Navigator" alone would not say whose. */
  long?: string;
  /** Pages under this tab name it in their breadcrumb, after the subject:
   * "Start here › Tutorials › …". Left unset where the docs sidebar already
   * supplies that crumb, or where the tab is a view rather than a parent. */
  crumb?: boolean;
  /** A query key this tab carries from the page the reader is on, and the
   * keys it reads it from: the reader's country rides from the Navigator
   * (`?region=`) to Closing soon (`?country=`) and back, so it is stated
   * once (whole-site round, 2026-11-11). */
  carry?: {key: string; from: readonly string[]};
  /** The reader's group rides too (review round 1, 2026-11-12): Closing
   * soon's `?for=students` opens the Navigator's group page, and a group
   * page's group becomes Closing soon's `?for=`. 'path' puts it in this
   * tab's path (`<to>/for/<group>`), 'query' in `?for=`. Read from either
   * form on the page the reader is on (GROUP_PATH, `?for=`). */
  carryGroup?: 'path' | 'query';
}

/** Where the Navigator's group pages live: `/opportunity-navigator/for/<group>`. */
export const GROUP_PATH = '/opportunity-navigator/for/';

/**
 * The tab's address with what it carries from the page the reader is on
 * (`here`, a local path; `search`, its query): the country, and the group
 * where the tab takes one. A group is a key's shape only ("students"); the
 * page that reads it checks it. "anyone" is not a group to narrow by.
 */
export function carriedHref(tab: Tab, here: string, search: string): string {
  if (!tab.carry && !tab.carryGroup) return tab.to;
  const params = new URLSearchParams(search);
  const out = new URLSearchParams();
  let path = tab.to;
  if (tab.carry) {
    const value = tab.carry.from.map((key) => params.get(key)?.trim() ?? '').find((text) => text !== '');
    if (value) out.set(tab.carry.key, value);
  }
  if (tab.carryGroup) {
    // The Navigator's own tab, on a group page, still leads up to the
    // landing: only Closing soon's `?for=` opens a group page.
    const fromPath = tab.carryGroup === 'query' && here.startsWith(GROUP_PATH) ? here.slice(GROUP_PATH.length).replace(/\/+$/, '') : '';
    const group = [fromPath, params.get('for')?.trim() ?? ''].find((key) => /^[a-z]+(?:-[a-z]+)*$/.test(key) && key !== 'anyone');
    if (group && tab.carryGroup === 'path') path = `${tab.to}/for/${group}`;
    else if (group) out.set('for', group);
  }
  const query = out.toString();
  return query ? `${path}?${query}` : path;
}

export interface Subject {
  id: SubjectId;
  /** The header's word, and the name at the left of the tab row. */
  label: string;
  /** Its front door: where the header link goes, and the first tab. */
  to: string;
  /** Where the header item is lit: these paths and everything under them.
   * A longer path listed by another subject wins (/docs/learn/forums-qa is
   * People's, inside Learn's /docs/learn). */
  owns: readonly string[];
  /** The subject's views, first the front door. At most six. */
  tabs: readonly Tab[];
}

export const SUBJECTS: readonly Subject[] = [
  {
    id: 'start',
    label: 'Start here',
    to: '/docs/start-here/paths/the-full-path',
    owns: ['/docs/start-here', '/docs/tutorials', '/docs/skills', '/docs/handbook', '/docs/help'],
    tabs: [
      {id: 'path', label: 'Guided path', to: '/docs/start-here/paths/the-full-path'},
      {id: 'tutorials', label: 'Tutorials', to: '/docs/tutorials', crumb: true},
      {id: 'skills', label: 'Skills', to: '/docs/skills', crumb: true},
      {id: 'handbook', label: 'Handbook', to: '/docs/handbook', crumb: true},
      {id: 'glossary', label: 'Glossary', to: '/docs/start-here/glossary'},
      {id: 'help', label: 'Help', to: '/docs/help', crumb: true},
    ],
  },
  {
    id: 'tools',
    label: 'Tools',
    to: '/docs/tools',
    owns: ['/docs/tools'],
    tabs: [
      {id: 'choose', label: 'Choose a tool', to: '/docs/tools'},
      {id: 'all', label: 'All tools', to: '/landscape?pillar=tools'},
      {id: 'makers', label: 'By maker', long: 'Companies & organizations', to: '/made-by'},
    ],
  },
  {
    id: 'learn',
    label: 'Learn',
    to: '/learning',
    owns: ['/learning', '/docs/learn', '/language-navigator'],
    tabs: [
      {id: 'map', label: 'Learning map', to: '/learning'},
      {id: 'courses', label: 'Courses', to: '/docs/learn/courses'},
      {id: 'language', label: 'In your language', long: 'Learn in your language', to: '/language-navigator'},
      {id: 'situation', label: 'By your situation', to: '/docs/learn/collections'},
      {id: 'guides', label: 'Guides', long: 'Learning guides', to: '/docs/learn'},
    ],
  },
  {
    id: 'people',
    label: 'People',
    to: '/people',
    owns: ['/people', '/docs/opportunities/communities', '/docs/learn/forums-qa'],
    tabs: [
      {id: 'follow', label: 'People to follow', to: '/people'},
      {id: 'communities', label: 'Communities', to: '/docs/opportunities/communities'},
      {id: 'forums', label: 'Forums & Q&A', to: '/docs/learn/forums-qa'},
    ],
  },
  {
    id: 'opportunities',
    label: 'Opportunities',
    to: '/opportunity-navigator',
    owns: ['/opportunity-navigator', '/closing-soon', '/docs/opportunities'],
    tabs: [
      {id: 'navigator', label: 'Navigator', long: 'Opportunity Navigator', to: '/opportunity-navigator', carry: {key: 'region', from: ['region', 'country']}, carryGroup: 'path'},
      {id: 'closing', label: 'Closing soon', to: '/closing-soon', carry: {key: 'country', from: ['country', 'region']}, carryGroup: 'query'},
      {id: 'guides', label: 'Guides', long: 'Opportunity guides', to: '/docs/opportunities'},
    ],
  },
  {
    id: 'explore',
    label: 'Explore',
    to: '/explore',
    // /docs/tags is /materials' second level (a tag's own list of pages).
    owns: ['/explore', '/made-by', '/new', '/updates', '/materials', '/docs/tags'],
    tabs: [
      {id: 'field', label: 'The field', long: 'Explore the field', to: '/explore'},
      {id: 'organizations', label: 'Organizations', to: '/made-by'},
      {id: 'new', label: 'What’s new', to: '/new'},
      {id: 'updates', label: 'Updates', to: '/updates'},
    ],
  },
  {
    // The whole catalogue on one page. It has its own view switch, so no
    // tab row; "All tools" in the Tools row opens it filtered.
    id: 'landscape',
    label: 'Landscape',
    to: '/landscape',
    owns: ['/landscape'],
    tabs: [],
  },
];

const BY_ID = new Map<SubjectId, Subject>(SUBJECTS.map((subject) => [subject.id, subject]));

export function subject(id: SubjectId): Subject {
  return BY_ID.get(id)!;
}

function tab(id: SubjectId, tabId: string): Tab {
  return subject(id).tabs.find((item) => item.id === tabId)!;
}

/** A tab under its long name, for a list that does not sit under its subject. */
const named = (item: Tab): NavLink => ({label: item.long ?? item.label, to: item.to});

const normalize = (path: string): string => {
  const bare = path.split(/[?#]/)[0]!;
  return bare.length > 1 ? bare.replace(/\/+$/, '') : bare;
};

const under = (path: string, prefix: string): boolean => path === prefix || path.startsWith(`${prefix}/`);

/**
 * The subject a page sits in, by its local path; null on the homepage,
 * /search and anything no subject owns. The longest owning path wins.
 */
export function subjectOf(pathname: string): Subject | null {
  const here = normalize(pathname);
  let best: {subject: Subject; length: number} | null = null;
  for (const candidate of SUBJECTS) {
    for (const prefix of candidate.owns) {
      if (under(here, prefix) && (!best || prefix.length > best.length)) best = {subject: candidate, length: prefix.length};
    }
  }
  return best?.subject ?? null;
}

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The same rule as `subjectOf`, as the `activeBaseRegex` Docusaurus tests a
 * navbar item with (against the full pathname, base URL included): the
 * subject's paths, less any longer path another subject owns.
 */
export function litRegex(id: SubjectId, baseUrl: string): string {
  const base = escapeRegex(baseUrl.replace(/\/+$/, ''));
  const others = SUBJECTS.filter((candidate) => candidate.id !== id).flatMap((candidate) => candidate.owns);
  const alternatives = subject(id).owns.map((prefix) => {
    const carved = others
      .filter((other) => other.startsWith(`${prefix}/`))
      .map((other) => `${escapeRegex(other.slice(prefix.length))}(?:/|$)`);
    return `${escapeRegex(prefix)}${carved.length > 0 ? `(?!${carved.join('|')})` : ''}`;
  });
  return `^${base}(?:${alternatives.join('|')})(?:/|$)`;
}

/**
 * The tab row a page shows: its subject and which tab is current (none on a
 * page that is in the subject but under no tab, such as /materials).
 *
 * A docs page shows the row only where it IS a tab (a section's index); the
 * pages under it carry the subject as their first breadcrumb instead. The
 * site's own pages show it on the tab's page and the pages under it
 * (/explore/<area>, /made-by/<organization>, /opportunity-navigator/for/…).
 */
export function tabRowFor(pathname: string): {subject: Subject; current: Tab | null} | null {
  const here = normalize(pathname);
  const owner = subjectOf(here);
  if (!owner || owner.tabs.length === 0) return null;
  const own = owner.tabs.filter((item) => !item.to.includes('?'));
  if (under(here, '/docs')) {
    const current = own.find((item) => item.to === here) ?? null;
    return current ? {subject: owner, current} : null;
  }
  const current = own
    .filter((item) => under(here, item.to))
    .sort((a, b) => b.to.length - a.to.length)[0] ?? null;
  return {subject: owner, current};
}

/**
 * The crumbs a docs page opens with, after Home: its subject (to the
 * subject's front door), then the tab it sits under where that tab is its
 * parent ("Start here › Tutorials"). Never the page itself.
 */
export function leadingCrumbs(pathname: string): NavLink[] {
  const here = normalize(pathname);
  const owner = subjectOf(here);
  if (!owner) return [];
  const crumbs: NavLink[] = [];
  if (owner.to !== here) crumbs.push({label: owner.label, to: owner.to});
  const parent = owner.tabs.find((item) => item.crumb && here.startsWith(`${item.to}/`));
  if (parent) crumbs.push({label: parent.label, to: parent.to});
  return crumbs;
}

/** The phone drawer and the no-script menu, under the seven subjects: the
 * places a phone reader most often wants one tap away. One line each. */
export const SHORTCUTS: readonly NavLink[] = [
  named(tab('start', 'tutorials')),
  named(tab('people', 'communities')),
  named(tab('learn', 'language')),
  named(tab('opportunities', 'closing')),
  named(tab('explore', 'new')),
  named(tab('start', 'help')),
];

/** The drawer's first row: the beginner's door, with its one line. */
export const START_LINE = 'New to coding? The free guided path';

export interface FooterLink extends NavLink {
  /** A file the site serves (the feed), not a page. */
  file?: boolean;
}

export interface FooterColumn {
  title: string;
  links: readonly FooterLink[];
}

const column = (id: SubjectId): FooterColumn => ({title: subject(id).label, links: subject(id).tabs.map(named)});

/**
 * The footer: the header's subjects in the header's order, each column its
 * tab row under the tabs' long names. The last column closes the sitemap:
 * the two whole-field views, what changed, and the project's own pages.
 */
export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  column('start'),
  column('tools'),
  column('learn'),
  column('people'),
  column('opportunities'),
  {
    title: 'Explore & project',
    links: [
      named(tab('explore', 'field')),
      {label: subject('landscape').label, to: subject('landscape').to},
      named(tab('explore', 'new')),
      named(tab('explore', 'updates')),
      {label: 'RSS feed', to: '/updates/rss.xml', file: true},
      {label: 'Our pages by tag', to: '/materials'},
      {label: 'How we verify', to: '/docs/start-here/how-we-verify'},
      {label: 'Report a problem', to: '/docs/help/report-a-problem'},
      {label: 'Suggest a resource', to: '/docs/help/suggest-a-resource'},
    ],
  },
];
