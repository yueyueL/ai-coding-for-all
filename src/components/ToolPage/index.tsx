/**
 * The tool page (2026-10-26 as a repository page; cut by question since
 * 2026-11-11, whole-site round, tools §4.6).
 *
 * A developer already knows how GitHub presents a repository: owner / name,
 * a kind label, one sentence and the primary action in the header, a README
 * under a row of tabs, a column beside it. The 61 connected tool guides use
 * that layout to answer five questions in order:
 *
 *   header   "Ask an AI" at the end of the trail's line; logo, maker / tool
 *            (the maker links to its /made-by page), the tool's kind; one
 *            lead sentence (the reviewed landmark, else the description);
 *            on a phone the guided task's line; the fact sheet (facts.tsx:
 *            good for, cost and the free route, account, where and age,
 *            runs, can see, can change, level); the provider's own pages;
 *            "Open <host>" with the day access was checked.
 *   tabs     Overview · Start · Learn · Access · Compare. A build-time
 *            heading map (plugins/lib/tool-guide-slots.js) slots each guide
 *            section into its tab, so no guide is rewritten; each panel is
 *            the guide's part and then the records for that question (Start:
 *            the guided task's steps; Learn: the language bar, courses and
 *            people who cover it; Access: programs and the access terms;
 *            Compare: the shared comparison rows, src/lib/toolCompareRows.ts).
 *            Every panel is in the server HTML, stacked, so a reader without
 *            JavaScript, find in page and the search index see all of it;
 *            after hydration one panel shows at a time and the URL hash says
 *            which (a link to any id inside a panel, old heading anchors
 *            included, opens that panel).
 *   rail     "Try it first" and "Beside <tool>": three similar tools with
 *            their cost and the reason, and "Compare all". Beside the guide
 *            from 1160px, staying in view while the window can hold it
 *            whole (DocItem/Content measures it); at the foot of each panel
 *            on a phone.
 *
 * Nothing here is authored: every value is a front-matter field, a reviewed
 * catalogue field or an edge the Explore model already validated
 * (plugins/lib/tool-experience.js). Generated blocks keep the search-ignore
 * classes (`tool-experience`, `resource-meta`), so the indexed text — the
 * title, the guide's first paragraph and its sections — is unchanged.
 */
import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type MouseEvent} from 'react';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import {useDoc, useSidebarBreadcrumbs} from '@docusaurus/plugin-content-docs/client';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import {compareNamesForRender} from '@site/src/lib/landscapeFilter';
import {kindForTrack} from '@site/src/data/toolKinds';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import languageLabels from '@site/src/data/languageLabels.json';
import {recordedDateText} from '@site/plugins/lib/day-words';
import {MADE_BY_PHRASES} from '@site/plugins/lib/made-by';
import {OfficialSource, useEntryFacts, type ResourceMetaProps} from '@site/src/components/ResourceMeta';
import {MapPlate} from '@site/src/components/MapTile';
import type {ConnectedItem, ToolExperienceData, CatalogueFacts} from '@site/src/components/ToolExperience/context';
import Glyph, {type GlyphName} from './icons';
import {revealInRow, useScrollRow} from './scrollRow';
import {FactSheet, OfficialLinks, type ToolEntry} from './facts';
import CostLabel from '@site/src/components/CostLabel';
import {toolCompareRows, type ToolCompareItem} from '@site/src/lib/toolCompareRows';
import {COMPARE_LIMIT_REASON} from '@site/src/lib/shelfCompare';
import {navbarHeight} from '@site/src/lib/navbarHeight';
import styles from './styles.module.css';
import rowStyles from './scrollRow.module.css';

const ENDONYMS: Record<string, string> = {...(languageLabels as Record<string, string>), ...(languageEndonyms as Record<string, string>)};
// The Landscape card's words for a measured adoption figure (landscape.tsx),
// printed only with the page it came from and the day it was read.
const ADOPTION_WORDS: Record<string, string> = {
  'github-stars': 'GitHub stars',
  'package-downloads-monthly': 'downloads a month',
  'published-users': 'users, published by the provider',
  'published-users-weekly': 'users a week, published by the provider',
  'published-users-monthly': 'users a month, published by the provider',
  // The survey is named by its page's host where the figure is printed.
  'survey-share-percent': '% of respondents',
};

/** The panels, in tab order. Ids are the page's long-standing anchors; the
 * tabs are cut by question since 2026-11-11 (Overview · Start · Learn ·
 * Access · Compare), so #tool-guide is Overview and #tool-try is Start. */
export const PANELS = {
  guide: 'tool-guide',
  try: 'tool-try',
  learn: 'tool-learn',
  access: 'tool-access',
  compare: 'tool-related',
} as const;

/** A guide slot (plugins/lib/tool-guide-slots.js) and the panel it fills. */
export const SLOT_PANEL: Record<string, string> = {
  overview: PANELS.guide,
  start: PANELS.try,
  learn: PANELS.learn,
  access: PANELS.access,
  compare: PANELS.compare,
};
const SLOT_LABEL: Record<string, string> = {overview: 'Overview', start: 'Start', learn: 'Learn', access: 'Access', compare: 'Compare'};

/** Whether the guide has sections for this slot. */
export function guideHas(data: ToolExperienceData, slot: string): boolean {
  return Boolean(data.guideSlots?.slots.includes(slot));
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function adoptionText(adoption: NonNullable<CatalogueFacts['adoption']>): string | null {
  const words = ADOPTION_WORDS[adoption.signal];
  if (!words) return null;
  const value = adoption.value.toLocaleString('en');
  return adoption.signal === 'survey-share-percent' ? `${value}${words}` : `${value} ${words}`;
}

// ---------------------------------------------------------------------------
// Header

/** Whether the header prints "Maker /" before the name. Not when it would say
 * the name twice: "Cursor / Cursor", "GitHub / GitHub Copilot" (the tool's
 * name starts with its maker's) or "Anthropic and Claude / Claude" (the
 * maker's ends with the tool's). The labels line then says "by GitHub". */
export function ownerShown(data: ToolExperienceData, title: string): boolean {
  const maker = data.makers?.[0];
  if (!maker) return false;
  const owner = maker.label.toLowerCase();
  const name = title.toLowerCase();
  return name !== owner && !name.startsWith(`${owner} `) && !owner.endsWith(` ${name}`);
}

/**
 * The header (2026-11-11, "fact sheet, then five questions"). In the source
 * as on screen, at every width:
 *   1. the name's row — logo, maker / name, its kind — with "Ask an AI" at
 *      its end, as GitHub's repository buttons;
 *   2. one lead sentence: the reviewed landmark when the row has one (it
 *      says what a reader can do with the tool), else the page description;
 *   3. the fact sheet (./facts.tsx): good for, cost and the free route,
 *      account, where and age, where it runs, what it can see and change,
 *      level;
 *   4. the provider's own pages — Documentation, Pricing, Privacy,
 *      Changelog — a phone reader had them 6 to 12 screens down;
 *   5. "Open <host>" with the day access was checked beside it.
 * Who can use it is read before the button that sends you there (round 3).
 */
export function ToolHeader({
  title,
  description,
  entry,
  data,
  ask,
}: {
  title: string;
  description?: string;
  entry: ToolEntry;
  data: ToolExperienceData;
  ask: ReactNode;
}): ReactNode {
  const shown = ownerShown(data, title);
  const maker = data.makers?.[0];
  const logo = data.about?.logo;
  const kind = data.about?.track ? TRACK_LABELS[data.about.track] ?? null : null;
  // A phone's breadcrumb is the one "‹ <parent>" link right above the name;
  // where the kind says the same words ("Chat assistants"), the phone shows
  // it once. A narrower kind ("IDE plugins" under Editors) stays.
  const crumbs = useSidebarBreadcrumbs();
  const kindIsParent = Boolean(kind) && crumbs?.at(-2)?.label === kind;
  const experimental = entry.maturity === 'experimental';
  // The maker the title does not name ("GitHub Copilot", "Cursor") is a
  // quiet "by GitHub" link among the labels, so every page still links its
  // maker's /made-by page.
  const byMaker = !shown && maker ? maker : undefined;
  // With no organization page, the publisher's class from the guide's
  // `made_by` ("by a product company"), as every entry header says it.
  const makerClass = !maker && entry.madeBy ? (MADE_BY_PHRASES as Record<string, string>)[entry.madeBy] : undefined;
  const phoneLabels = (Boolean(kind) && !kindIsParent) || experimental || Boolean(byMaker) || Boolean(makerClass);
  const lead = data.about?.landmark ?? description;
  return (
    // The h1 is a direct child of <header>, as on every doc page: the search
    // index reads the title's section from the header's next siblings (the
    // guide's first paragraph), so the indexed text is unchanged.
    <header className={styles.header} data-tool-header="">
      {/* First in the source as on screen: it ends the trail's line above
          the name (styles.module.css, `.ask`). */}
      <div className={styles.ask}>{ask}</div>
      {logo ? (
        <span className={styles.logo}>
          <MapPlate logo={logo} name={title} pick />
        </span>
      ) : null}
      {shown && maker ? (
        <span className={styles.ownerWrap}>
          <Link to={maker.href} className={styles.owner} data-entry-maker="">
            {maker.label}
          </Link>
          <span className={styles.slash} aria-hidden="true">
            /
          </span>
        </span>
      ) : null}
      <h1 className={styles.title}>{title}</h1>
      {kind || experimental || byMaker || makerClass ? (
        <span className={phoneLabels ? styles.labels : `${styles.labels} ${styles.repeatsCrumb}`}>
          {kind ? <span className={kindIsParent ? `${styles.kind} ${styles.repeatsCrumb}` : styles.kind}>{kind}</span> : null}
          {experimental ? <span className={styles.kind}>New &amp; fast-moving</span> : null}
          {byMaker ? (
            <span className={styles.byMaker}>
              {/* "Ollama by Ollama" says nothing; its maker's page is
                  "More from Ollama". */}
              {title.toLowerCase().includes(byMaker.label.toLowerCase()) ? 'More from ' : 'by '}
              <Link to={byMaker.href} data-entry-maker="">
                {byMaker.label}
              </Link>
            </span>
          ) : null}
          {makerClass ? (
            <span className={styles.byMaker} data-tool-maker-class="">
              Made by {makerClass}
            </span>
          ) : null}
        </span>
      ) : null}
      {lead ? <p className={styles.description}>{lead}</p> : null}
      {/* On a phone the right column follows the guide, so the guided task —
          the most useful first thing for a newcomer — gets one line here,
          right under what the tool is, on the first screen (the fact sheet
          after it would push it to the second). Beside the guide, "Try it
          first" in the rail says it. */}
      {data.first ? (
        <p className={`${styles.tryLine} tool-experience`} data-tool-try-line="">
          <Glyph name="play" className={styles.glyph} />
          <span>
            <span className={styles.tryLineLabel}>Try it first:</span> <Link to={data.first.href}>{data.first.label}</Link>
            {/* A no-break space before the "·": a wrapped line ends with
                it rather than starting with it. */}
            <span className={styles.quiet}>{'\u00a0· '}{data.first.time}</span>
          </span>
        </p>
      ) : null}
      <FactSheet entry={entry} data={data} />
      <OfficialLinks data={data} />
      {/* The official page and the day its access was checked, together, as
          on every entry (validate-build's entryEvidenceReachesTheReader). */}
      {entry.source ? <OfficialSource source={entry.source} homepage={entry.homepage} last_checked={entry.last_checked} className={styles.source} /> : null}
    </header>
  );
}

// ---------------------------------------------------------------------------
// About

/** One About row: an icon, a visually hidden term, the value. */
function AboutRow({glyph, term, children}: {glyph: GlyphName; term: ReactNode; children: ReactNode}): ReactNode {
  return (
    <div className={styles.aboutRow}>
      <dt>
        <Glyph name={glyph} className={styles.glyph} />
        <span className={styles.term}>{term}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

const LEVEL_RANK: Record<string, number> = {newcomer: 0, intermediate: 1, advanced: 2};
/** A course at or below the tool's own level (the fact box's rule since
 * 2026-10-19: an intermediate course is not offered first for a newcomer tool). */
function fitsLevel(item: ConnectedItem, data: ToolExperienceData): boolean {
  const course = item.level ? LEVEL_RANK[item.level] : undefined;
  const tool = data.level ? LEVEL_RANK[data.level] : undefined;
  return course === undefined || tool === undefined || course <= tool;
}

/**
 * "Try it first": the guided task by name, its time, and the first prompt it
 * has a reader type, set like code — the first exchange — then the
 * tool-specific course beside it (the 2026-10-19 rule: the course stands
 * beside the practical action). GitHub's Releases box, at the top of the
 * right column. It is not shown while the Try it tab is (it would say the
 * same thing twice, side by side).
 */
function TryFirst({data}: {data: ToolExperienceData}): ReactNode {
  const first = data.first;
  const course = data.learning.find((item) => item.format === 'course' && fitsLevel(item, data));
  if (!first && !course) return null;
  const quote = first?.steps?.find((step) => step.quote);
  return (
    <section className={styles.tryFirst} aria-labelledby="tool-try-first" data-tool-try-first="">
      <h2 id="tool-try-first" className={styles.railTitle}>
        {first ? 'Try it first' : 'Learn it'}
      </h2>
      {first ? (
        <>
          <p className={styles.railLead}>
            <Glyph name="play" className={styles.glyph} />
            <Link to={first.href}>{first.label}</Link>
          </p>
          <p className={styles.quiet}>
            Guided task · {first.time}
            {first.status === 'experimental' ? ' · Experimental tutorial' : ''}
          </p>
          {quote ? (
            <blockquote className={styles.prompt}>
              <span className={styles.promptLabel}>You type</span>
              <span lang="en">“{quote.quote}”</span>
            </blockquote>
          ) : null}
          {first.steps?.length ? (
            <p className={styles.railMore}>
              <a href={`#${PANELS.try}`}>All {first.steps.length} steps under Start</a>
            </p>
          ) : null}
        </>
      ) : null}
      {course ? (
        <div className={first ? styles.courseLine : undefined}>
          <p className={styles.railLead}>
            <Glyph name="cap" className={styles.glyph} />
            <Link to={course.href} data-tool-course="">
              {course.label}
            </Link>
          </p>
          <p className={styles.quiet}>
            Tool-specific course{course.cost ? ` · ${costWord(course.cost)}` : ''}
          </p>
        </div>
      ) : null}
    </section>
  );
}

/** "21% of respondents in a survey on blog.jetbrains.com": the record holds
 * the figure and the page it came from; the page's host names the survey. */
function AdoptionText({adoption}: {adoption: NonNullable<CatalogueFacts['adoption']>}): ReactNode {
  const words = adoptionText(adoption);
  if (!words) return null;
  return (
    <>
      <a href={adoption.url}>{words}</a>
      {adoption.signal === 'survey-share-percent' ? <> in a survey published on {hostOf(adoption.url)}</> : null}
      {adoption.checked ? (
        <span className={`${styles.quiet} ${styles.checkedDay}`}>
          Checked <time dateTime={adoption.checked}>{recordedDateText(adoption.checked)}</time>
        </span>
      ) : null}
    </>
  );
}

/**
 * About: the tool's topics and the published adoption figure with its
 * source. What it is (the lead), the deciding facts and the official pages
 * are in the header since 2026-11-11; the language sentence in full and the
 * people who cover it are under Learn; "How to get it" under Access.
 */
export function ToolAbout({data}: {data: ToolExperienceData}): ReactNode {
  const about = data.about;
  const cat = about?.facts ?? {};
  const adoption = cat.adoption && adoptionText(cat.adoption) ? cat.adoption : null;
  if (!about?.topics.length && !adoption) return null;
  return (
    <aside className={`${styles.about} resource-meta`} aria-labelledby="tool-about-title" data-tool-about="">
      <h2 id="tool-about-title" className={styles.railTitle}>
        About
      </h2>
      {about?.topics.length ? (
        <ul className={styles.topics} aria-label="Topics">
          {about.topics.map((topic) => (
            <li key={topic.id}>
              <Link to={topic.href} className={styles.topic}>
                {topic.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {adoption ? (
        <dl className={styles.aboutFacts}>
          <AboutRow glyph="pulse" term="Adoption">
            <AdoptionText adoption={adoption} />
          </AboutRow>
        </dl>
      ) : null}
    </aside>
  );
}

/** What the entry's record says about getting it — the "How to get it"
 * sentence, the cost note, where it is offered, a deadline — at the top of
 * the Access tab, where a reader looking for a way in looks. */
export function hasAccessNotes(entry: ResourceMetaProps): boolean {
  return Boolean(entry.access || entry.costNote || entry.accessRegion || entry.accessDeadline || entry.studyPopulation);
}
/** The language sentence in full ("English interface; official
 * documentation also in German, …"), at the top of Learn, when the sheet's
 * Level row had to shorten it. */
export function ToolLanguageNote({entry}: {entry: ResourceMetaProps}): ReactNode {
  const {details} = useEntryFacts(entry);
  const language = details.find((fact) => fact.key === 'language-details');
  return language ? (
    <p className={`${styles.languageNote} resource-meta`} data-tool-language="">
      <Glyph name="comment" className={styles.glyph} />
      <span>{language.detail}</span>
    </p>
  ) : null;
}

export function ToolAccessNotes({entry}: {entry: ResourceMetaProps}): ReactNode {
  const {details} = useEntryFacts(entry);
  const rest = details.filter((fact) => fact.key !== 'language-details');
  if (!rest.length) return null;
  return (
    <dl className={`${styles.accessNotes} resource-meta`} data-tool-access-notes="">
      {rest.map((fact) => (
        <div key={fact.key}>
          <dt>{fact.term}</dt>
          <dd>{fact.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------------------------------------------------------------------------
// Tabs

interface TabSpec {
  id: string;
  label: string;
  glyph: GlyphName;
  count?: number;
}

export function toolTabs(data: ToolExperienceData, accessNotes = false): TabSpec[] {
  const learnCount = data.learning.length;
  const accessCount = data.offers.length;
  return [
    {id: PANELS.guide, label: 'Overview', glyph: 'book'},
    ...(data.first || guideHas(data, 'start') ? [{id: PANELS.try, label: 'Start', glyph: 'play' as GlyphName}] : []),
    ...(learnCount || guideHas(data, 'learn') || data.coveredBy?.people?.length
      ? [{id: PANELS.learn, label: 'Learn', glyph: 'cap' as GlyphName, ...(learnCount ? {count: learnCount} : {})}]
      : []),
    ...(accessCount || data.ownAccess || accessNotes || guideHas(data, 'access')
      ? [{id: PANELS.access, label: 'Access', glyph: 'key' as GlyphName, ...(accessCount ? {count: accessCount} : {})}]
      : []),
    ...(data.tools.length || data.evidence.length || guideHas(data, 'compare')
      ? [{id: PANELS.compare, label: 'Compare', glyph: 'compare' as GlyphName, ...(data.tools.length ? {count: data.tools.length} : {})}]
      : []),
  ];
}

/** Which panel holds the element a hash names; the guide when none does. */
function panelForHash(hash: string): string {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (!id || id === 'tool-experience') return PANELS.guide;
  const target = document.getElementById(id);
  const panel = target?.closest<HTMLElement>('[data-tool-panel]');
  return panel?.id ?? PANELS.guide;
}

/**
 * The tab row over the README, GitHub's UnderlineNav, with the guide's
 * outline at its end (GitHub's README outline menu). Links, so every tab is
 * an address: without JavaScript they jump down the stacked panels; with it
 * they switch the one panel in view and Back returns to the previous one.
 */
/** Bring the panel's top under the stuck tab row, when the reader is below
 * it: a reader deep in the guide who switches tab lands at the start of the
 * new panel, not 1,473px into it (refinement fix 1). A stuck sticky row
 * always reports its top at the navbar, so the test is the panel's top. */
function revealPanel(bar: HTMLElement | null, panelId: string): void {
  const panel = document.getElementById(panelId);
  if (!bar || !panel) return;
  const navbar = navbarHeight() || 60;
  const below = navbar + bar.offsetHeight;
  const top = panel.getBoundingClientRect().top;
  if (top < below - 1) window.scrollBy({top: top - below, behavior: 'instant' as ScrollBehavior});
}

export function ToolTabs({data, accessNotes = false}: {data: ToolExperienceData; accessNotes?: boolean}): ReactNode {
  const tabs = toolTabs(data, accessNotes);
  const {toc} = useDoc();
  const [active, setActive] = useState<string | null>(null);
  const bar = useRef<HTMLElement>(null);
  const outline = useRef<HTMLDetailsElement>(null);
  const brokenLinks = useBrokenLinks();
  for (const tab of tabs) brokenLinks.collectAnchor(tab.id);
  brokenLinks.collectAnchor('tool-experience');

  const show = useCallback((panelId: string) => {
    for (const panel of document.querySelectorAll<HTMLElement>('[data-tool-panel]')) {
      if (panel.id === panelId) panel.removeAttribute('hidden');
      // "until-found": find in page still reaches a hidden panel where the
      // browser supports it (beforematch below opens it); elsewhere it is
      // plain `hidden`.
      else panel.setAttribute('hidden', 'until-found');
    }
    document.documentElement.setAttribute('data-tool-shown', panelId);
    setActive(panelId);
  }, []);

  useEffect(() => {
    const sync = () => {
      const panelId = panelForHash(window.location.hash);
      show(panelId);
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (target && target.id !== panelId) {
        for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) fold.open = true;
        target.scrollIntoView({block: 'start'});
      } else if (target && panelId !== PANELS.guide) {
        // A link to the panel itself (…#tool-related): the browser scrolled
        // to it while every panel was stacked; with the others hidden that
        // offset is wrong (a phone stayed at the top, the panel 1,450px
        // down). Put the tab row at the top, the panel under it.
        // Instant: the site scrolls smoothly, and a smooth scroll started
        // during hydration stopped short (the row half under the navbar).
        requestAnimationFrame(() => bar.current?.scrollIntoView({block: 'start', behavior: 'instant' as ScrollBehavior}));
      }
    };
    sync();
    const found = (event: Event) => {
      const panel = (event.target as HTMLElement).closest<HTMLElement>('[data-tool-panel]');
      if (panel) show(panel.id);
    };
    window.addEventListener('hashchange', sync);
    document.addEventListener('beforematch', found, true);
    return () => {
      window.removeEventListener('hashchange', sync);
      document.removeEventListener('beforematch', found, true);
      document.documentElement.removeAttribute('data-tool-shown');
    };
  }, [show, data.id]);

  const onTab = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(window.location.href);
    url.hash = id === PANELS.guide ? '' : id;
    if (url.href !== window.location.href) window.history.pushState(window.history.state, '', url.href.replace(/#$/, ''));
    show(id);
    revealPanel(bar.current, id);
    document.getElementById(id)?.focus({preventScroll: true});
  };

  // The row scrolls sideways where it is wider than its column (a phone at
  // 320–360px): it fades at the edge with more beyond it, and a focused or
  // chosen tab is scrolled fully into it, clear of the fade (round 3,
  // ./scrollRow.ts, shared with the organization page's kinds row).
  const list = useRef<HTMLUListElement>(null);
  const edges = useScrollRow(list, [tabs.length]);
  // …and the first tab that does not fit is cut through its middle, never
  // at its edge (critique fix 6): at 390px the row ended 9px into Compare,
  // all of it under the 24px fade, so "Guide · Try it · Learn · Access" read
  // as the whole row. The tabs' side padding moves within 4.5–16px so the
  // cut lands between 30% and 70% of that tab — or, when a slightly tighter
  // padding fits every tab (round 3: a bold current tab can tip a row that
  // just fits), that padding. Set on the element after mount (React renders
  // no style here), so the server HTML and the first client render are the
  // stylesheet's; a row that fits keeps it.
  useEffect(() => {
    const row = list.current;
    if (!row) return undefined;
    const fit = () => {
      row.style.removeProperty('--tab-pad');
      delete row.dataset.tabPad;
      const links = [...row.querySelectorAll<HTMLElement>('a[data-tool-tab]')];
      if (!links.length) return;
      const base = parseFloat(getComputedStyle(links[0]!).paddingLeft) || 0;
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const widths = links.map((link) => link.getBoundingClientRect().width);
      const lefts = widths.map((_, j) => widths.slice(0, j).reduce((sum, w) => sum + w + gap, 0));
      const room = row.clientWidth;
      // With padding p: where each tab starts, and how much of the first one
      // past the edge is in view (0–1); null when every tab fits.
      const cut = (p: number): number | null => {
        const grow = 2 * (p - base);
        const j = widths.findIndex((w, k) => lefts[k]! + grow * k + w + grow > room + 0.5);
        return j < 0 ? null : (room - (lefts[j]! + grow * j)) / (widths[j]! + grow);
      };
      const well = (p: number, slack = 0) => {
        const f = cut(p);
        return f === null || (f >= 0.3 - slack && f <= 0.7 + slack);
      };
      if (cut(base) === null) return;
      // Every tab fits at a padding no tighter than 4.5px: that, first.
      const total = lefts.at(-1)! + widths.at(-1)!;
      const fits = base - (total - room + 0.5) / (2 * widths.length);
      const set = (p: number) => {
        row.style.setProperty('--tab-pad', `${Math.floor(p * 10) / 10}px`);
        row.dataset.tabPad = String(Math.floor(p * 10) / 10);
      };
      if (fits >= 4.5) {
        set(fits);
        return;
      }
      if (well(base)) return;
      const first = widths.findIndex((w, j) => lefts[j]! + w > room + 0.5);
      // The paddings that put the cut a third to a half into the first tab
      // that does not fit (tighter), or half to two thirds into the one
      // before it (looser); the smallest change wins.
      const at = (j: number, f: number) => base + (room - lefts[j]! - f * widths[j]!) / (2 * j + 2 * f);
      const options = [
        ...[0.5, 0.4, 0.33].map((f) => at(first, f)),
        ...(first > 0 ? [0.5, 0.6, 0.67].map((f) => at(first - 1, f)) : []),
      ].filter((p) => p >= 4.5 && p <= 16 && well(p, 0.02));
      const next = options.sort((a, b) => Math.abs(a - base) - Math.abs(b - base))[0];
      if (next !== undefined) set(next);
    };
    // The current tab stays in view after the padding moves.
    const onResize = () => {
      fit();
      revealInRow(row, row.querySelector('[aria-current="true"]'));
      // The padding changed the row's scroll width, not its size: let the
      // fade read the edges again.
      row.dispatchEvent(new Event('scroll'));
    };
    // Measured once the row has its final size (the first observation comes
    // after layout; measuring in the effect itself read a row the page had
    // not finished laying out), and again whenever its width changes.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
    observer?.observe(row);
    onResize();
    window.addEventListener('resize', onResize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    };
    // Again when the current tab changes: it is set in bold, a pixel or two
    // wider, which moves every tab after it.
  }, [tabs.length, active]);
  // A chosen tab is in full view, clear of the fade.
  useEffect(() => {
    revealInRow(list.current, list.current?.querySelector('[aria-current="true"]'));
  }, [active]);

  // A choice closes the menu and hands focus to the heading it names, as the
  // phone outline did before this menu replaced it: closing the menu alone
  // hides the focused link and strands focus on BODY in Chromium and WebKit,
  // so a keyboard or screen-reader reader would restart from the top. The
  // link still navigates (the browser scrolls to the hash); -1 as the skip
  // link keeps it (e2e-fix 2026-10-26).
  const chooseHeading = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (outline.current) outline.current.open = false;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(id);
    if (!target) return;
    // The heading may be in another tab (the outline lists the whole guide).
    const panel = target.closest<HTMLElement>('[data-tool-panel]');
    if (panel) show(panel.id);
    for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) fold.open = true;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({preventScroll: true});
  };

  // The outline is the whole guide's, grouped by the tab each section is in
  // (the build's heading map), so it is also the map of where things went:
  // "Free and affordable access" is listed under Access. Every tab shows it.
  const headings = toc.filter((item) => item.level === 2);
  const slotOf = new Map((data.guideSlots?.headings ?? []).map((heading) => [heading.id, heading.slot]));
  const groups = Object.keys(SLOT_PANEL)
    .map((slot) => ({slot, items: headings.filter((item) => (slotOf.get(item.id) ?? 'overview') === slot)}))
    .filter((group) => group.items.length);
  const outlineShown = headings.length > 2;
  return (
    <nav
      ref={bar}
      id="tool-experience"
      className={`tool-experience ${styles.tabs}`}
      aria-label={`${data.label}: overview, start, learn, access and compare`}
      data-tool-tabs="">
      <ul ref={list} className={`${styles.tabList} ${rowStyles.fade}`} data-fade-start={edges.start ? '' : undefined} data-fade-end={edges.end ? '' : undefined}>
        {tabs.map((tab) => {
          const current = (active ?? PANELS.guide) === tab.id;
          return (
            <li key={tab.id}>
              <a
                href={`#${tab.id}`}
                className={styles.tab}
                aria-current={active && current ? 'true' : undefined}
                data-tool-tab={tab.id}
                onClick={(event) => onTab(event, tab.id)}>
                <Glyph name={tab.glyph} className={styles.glyph} />
                <span>{tab.label}</span>
                {tab.count ? <span className={styles.counter}>{tab.count}</span> : null}
              </a>
            </li>
          );
        })}
      </ul>
      {outlineShown ? (
        <details ref={outline} className={styles.outline}>
          <summary aria-label="Outline of the guide">
            <Glyph name="list" className={styles.glyph} />
            <span className={styles.outlineWord}>Outline</span>
          </summary>
          <div className={styles.outlineMenu}>
            {groups.map((group) => (
              <div key={group.slot} className={styles.outlineGroup}>
                {groups.length > 1 ? <p className={styles.outlineTab} aria-hidden="true">{SLOT_LABEL[group.slot]}</p> : null}
                <ul aria-label={groups.length > 1 ? `${SLOT_LABEL[group.slot]} tab` : undefined}>
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(event) => chooseHeading(event, item.id)}
                        // Heading text from the guide's own TOC: Docusaurus
                        // escapes it into HTML for its own outline.
                        dangerouslySetInnerHTML={{__html: item.value}}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </nav>
  );
}

/** A panel's frame: an id the tabs and old links name, focusable for the
 * tab switch. A panel holds the guide's sections for its question first
 * (`guide`, indexed Markdown), then the generated records under the
 * search-ignore class — or, on Compare, the records first (`guideLast`).
 * A panel with no guide section is generated whole and carries the class
 * itself, as before. */
export function ToolPanel({
  id,
  label,
  generated = true,
  guide,
  guideLast = false,
  className,
  children,
}: {
  id: string;
  label: string;
  generated?: boolean;
  guide?: ReactNode;
  guideLast?: boolean;
  className?: string;
  children?: ReactNode;
}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  const guidePart = guide ? (
    <div className={`${ThemeClassNames.docs.docMarkdown} markdown ${styles.readme}`} data-tool-guide-part="">
      {guide}
    </div>
  ) : null;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-label={label}
      data-tool-panel=""
      className={[generated && !guide ? 'tool-experience' : '', styles.panel, className].filter(Boolean).join(' ')}>
      {guide ? (
        <>
          {guideLast ? null : guidePart}
          {children ? <div className="tool-experience">{children}</div> : null}
          {guideLast ? guidePart : null}
        </>
      ) : (
        children
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Try it

export function ToolTry({data, guide}: {data: ToolExperienceData; guide?: ReactNode}): ReactNode {
  const first = data.first;
  if (!first) return guide ? <ToolPanel id={PANELS.try} label={`Start with ${data.label}`} guide={guide} /> : null;
  const steps = first.steps ?? [];
  const stepHref = (anchor?: string) => (anchor ? `${first.href}#${anchor}` : first.href);
  return (
    <ToolPanel id={PANELS.try} label={`Start with ${data.label}`} guide={guide}>
      <p className={styles.panelKicker}>
        <Glyph name="play" className={styles.glyph} /> A guided task with {data.label}
      </p>
      <h2 className={styles.panelTitle}>
        <Link to={first.href} data-tool-first="">
          {first.label}
        </Link>
      </h2>
      {first.description ? <p className={styles.panelLede}>{first.description}</p> : null}
      <ul className={styles.taskFacts} aria-label="What the task needs">
        <li>
          <Glyph name="clock" className={styles.glyph} />
          {first.time}
        </li>
        <li>
          <Glyph name="device" className={styles.glyph} />
          {first.device}
        </li>
        {first.costText ? (
          <li>
            <Glyph name="tag" className={styles.glyph} />
            {first.costText}
          </li>
        ) : null}
      </ul>
      {first.status === 'experimental' ? <p className={styles.experimental}>Experimental — testing incomplete</p> : null}
      {steps.length ? (
        <>
          <h3 className={styles.subTitle}>What you will do</h3>
          <ol className={styles.steps}>
            {steps.map((step, index) => (
              <li key={`${step.label}-${index}`}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <div className={styles.stepBody}>
                  <Link to={stepHref(step.anchor)}>{step.label}</Link>
                  {step.quote ? (
                    <blockquote className={styles.prompt}>
                      <span className={styles.promptLabel}>You type</span>
                      <span lang="en">“{step.quote}”</span>
                    </blockquote>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          <p className={styles.quiet}>The steps as the task page names them; each opens that step.</p>
        </>
      ) : null}
      {first.accountText ? (
        <p className={styles.note}>
          <strong>Account and setup:</strong> {first.accountText}
        </p>
      ) : first.costText ? (
        <p className={styles.note}>Tool access is separate from the tutorial route. Check its setup before starting.</p>
      ) : null}
      <p>
        <Link to={first.href} className={`button button--secondary ${styles.startButton}`}>
          Start the task
        </Link>
      </p>
    </ToolPanel>
  );
}

// ---------------------------------------------------------------------------
// Compare

const COST_WORDS: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};
function costWord(cost: string): string {
  return COST_WORDS[cost] ?? cost;
}
/** "Where the AI runs" → "where the AI runs": only the first letter, so
 * "AI" stays "AI" (the footnote said "where the ai runs"). */
const lowerFirst = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);

/** Why a tool sits beside this one: the edge that put it there (plugins/lib/
 * tool-experience.js), in words a reader can check. "Paired with Claude
 * Code in Explore" meant nothing to a first-time visitor (journey, task 1),
 * and "by an editor", on pages where an editor is VS Code or Cursor, read as
 * a program (review 2026-11-19): "our editors", as the site says elsewhere. */
function whyText(why: NonNullable<ConnectedItem['why']>, label: string): string {
  switch (why.via) {
    case 'explore':
      return `Paired with ${label} by our editors`;
    case 'guide':
      return 'Named in this guide';
    case 'kind':
      // lowerFirst keeps an acronym: "Also AI pull-request reviewers", not "aI".
      return why.track && TRACK_LABELS[why.track] ? `Also ${lowerFirst(TRACK_LABELS[why.track]!)}` : 'The same kind of tool';
    default:
      return why.topic ? `Also about ${why.topic}` : 'A related tool';
  }
}

/** A tool as the comparison reads it (src/lib/toolCompareRows.ts). */
interface CompareColumn {
  id: string;
  label: string;
  href: string;
  logo?: string | null;
  track?: string | null;
  why?: ConnectedItem['why'];
  item: ToolCompareItem;
}
function columnFor(id: string, label: string, href: string, logo: string | undefined | null, track: string | undefined | null, facts: CatalogueFacts & {privacy?: string; checked?: string}, why?: ConnectedItem['why']): CompareColumn {
  return {
    id,
    label,
    href,
    logo,
    track,
    why,
    item: {
      id,
      name: label,
      cost: facts.cost,
      account: facts.account,
      deployment: facts.deployment,
      inference: facts.inference,
      track,
      level: facts.level,
      goodFor: facts.goodFor,
      region: facts.region,
      age: facts.age,
      privacy: facts.privacy,
      checked: facts.checked,
    },
  };
}

/** The most tools set side by side: this one and four more. */
const MAX_BESIDE = 4;

interface GuidedTool {
  id: string;
  label: string;
  href: string;
  logo?: string;
  track?: string;
  facts: CatalogueFacts & {privacy?: string; checked?: string};
}

/**
 * A real side-by-side: this tool and the similar tools the Explore model
 * connects to it, on the shared comparison rows. A row where every tool says
 * the same is said once under the table, so the table shows only what
 * differs. The reader can choose the tools (any guided tool, up to four
 * beside this one: the list loads only when "Choose tools" is opened). On a
 * narrow column one tool at a time is set beside this one; the full table
 * stays in the HTML (a scroll region) without JavaScript.
 */
export function ToolCompare({data}: {data: ToolExperienceData}): ReactNode {
  const self = columnFor(data.id, data.label, data.href, data.about?.logo, data.about?.track,
    {...(data.about?.facts ?? {}), ...(data.about?.links.find((link) => link.kind === 'privacy') ? {privacy: data.about.links.find((link) => link.kind === 'privacy')!.url} : {}), ...(data.checked ? {checked: data.checked} : {})});
  const neighbours = data.tools.map((tool) => columnFor(tool.id, tool.label, tool.href, tool.logo, tool.why?.track, tool.facts ?? (tool.cost ? {cost: tool.cost} : {}), tool.why));
  const recorded = (column: CompareColumn) => toolCompareRows([column.item], COST_WORDS).filter((row) => !['checked', 'privacy'].includes(row.key)).length;
  // A tool whose record holds fewer than three comparable facts would be a
  // column of "Not recorded": it is named under the table instead.
  const defaults = neighbours.filter((column) => recorded(column) >= 3);
  const sparse = neighbours.filter((column) => recorded(column) < 3);
  const [chosen, setChosen] = useState<CompareColumn[] | null>(null);
  const [pool, setPool] = useState<GuidedTool[] | null>(null);
  const [pick, setPick] = useState<number>(1);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => setEnhanced(true), []);
  const others = chosen ?? defaults;
  const columns = [self, ...others];
  const load = () => {
    if (pool) return;
    void import('@generated/tool-experiences/default/guided-tools.json').then((module) => setPool((module.default as GuidedTool[]).filter((tool) => `entry:${tool.id}` !== data.id)));
  };
  const toggle = (tool: GuidedTool) => {
    const id = `entry:${tool.id}`;
    setChosen((current) => {
      const list = current ?? defaults;
      if (list.some((column) => column.id === id)) return list.filter((column) => column.id !== id);
      if (list.length >= MAX_BESIDE) return list;
      return [...list, columnFor(id, tool.label, tool.href, tool.logo, tool.track, tool.facts)];
    });
    setPick(1);
  };
  const rows = toolCompareRows(columns.map((column) => column.item), COST_WORDS);
  const differ = rows.filter((row) => new Set(row.values.map((value) => value ?? '')).size > 1);
  const same = rows.filter((row) => !differ.includes(row) && row.values[0]);
  const allWord = ['', 'both', 'all three', 'all four', 'all five', 'all six'][columns.length - 1] ?? `all ${columns.length}`;
  // The ways of working with an assistant first (src/data/toolKinds.ts:
  // this tool's own kind, then the others A to Z), then everything else —
  // hosting, databases, scanners — in a closed "Other tools" group: next to
  // a coding agent, Vercel and Netlify were noise (review round 1).
  const groups = useMemo(() => {
    const map = new Map<string, {assistant: boolean; tools: GuidedTool[]}>();
    for (const tool of pool ?? []) {
      const key = (tool.track && TRACK_LABELS[tool.track]) || 'Other tools';
      const group = map.get(key) ?? {assistant: Boolean(kindForTrack(tool.track)), tools: []};
      group.tools.push(tool);
      map.set(key, group);
    }
    const own = (data.about?.track && TRACK_LABELS[data.about.track]) || '';
    const sorted = [...map].sort((a, b) => Number(b[0] === own) - Number(a[0] === own) || compareNamesForRender(a[0], b[0]));
    return {assistants: sorted.filter(([key, group]) => group.assistant || key === own), others: sorted.filter(([key, group]) => !group.assistant && key !== own)};
  }, [pool, data.about?.track]);
  const option = (tool: GuidedTool) => {
    const on = others.some((column) => column.id === `entry:${tool.id}`);
    return (
      <label key={tool.id} className={styles.chooserOption}>
        <input type="checkbox" checked={on} disabled={!on && others.length >= MAX_BESIDE} onChange={() => toggle(tool)} />
        <span>{tool.label}</span>
      </label>
    );
  };
  const fieldsets = (list: [string, {tools: GuidedTool[]}][]) => list.map(([group, {tools}]) => (
    <fieldset key={group} className={styles.chooserGroup}>
      <legend>{group}</legend>
      {tools.map(option)}
    </fieldset>
  ));
  return (
    <div className={styles.compare} data-tool-compare="" data-enhanced={enhanced ? '' : undefined} data-pick={pick}>
      {/* In the server HTML too, so the table does not move down when the
          page hydrates (a deep link to #tool-related shifted 0.023); without
          JavaScript it says the table below is the comparison. */}
      <details className={styles.chooser} onToggle={(event) => (event.currentTarget.open ? load() : undefined)} data-tool-compare-chooser="">
        <summary>
          <Glyph name="compare" className={styles.glyph} />
          Choose tools to compare
          <span className={styles.chooserCount}>{others.length} of {MAX_BESIDE} chosen</span>
        </summary>
        <div className={styles.chooserBody}>
          {enhanced ? (
            <>
              {/* Why a fifth cannot be added, before the reader tries. */}
              <p className={styles.quiet} data-compare-limit="">
                Up to {MAX_BESIDE} beside {data.label}, {MAX_BESIDE + 1} columns in all: {COMPARE_LIMIT_REASON}.
                {others.length >= MAX_BESIDE ? ' Remove one to add another.' : null}
              </p>
              {pool ? (
                <>
                  {fieldsets(groups.assistants)}
                  {groups.others.length ? (
                    <details className={styles.chooserMore}>
                      <summary>Other tools ({groups.others.reduce((sum, [, group]) => sum + group.tools.length, 0)})</summary>
                      {fieldsets(groups.others)}
                    </details>
                  ) : null}
                </>
              ) : (
                <p className={styles.quiet}>Loading the guided tools…</p>
              )}
              {chosen ? (
                <button type="button" className={styles.pickButton} onClick={() => setChosen(null)}>
                  Back to the similar tools
                </button>
              ) : null}
            </>
          ) : (
            <p className={styles.quiet}>Choosing other tools needs JavaScript. The table below sets the similar tools side by side.</p>
          )}
        </div>
      </details>
      {others.length ? (
        <>
          {enhanced ? (
            <div className={styles.comparePick} role="group" aria-label={`Set beside ${data.label}`}>
              <span className={styles.quiet}>Beside {data.label}:</span>
              {others.map((tool, index) => (
                <button key={tool.id} type="button" className={styles.pickButton} aria-pressed={pick === index + 1} onClick={() => setPick(index + 1)}>
                  {tool.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className={styles.tableScroll} role="region" aria-label={`${data.label} compared with similar tools`} tabIndex={0}>
            <table className={styles.compareTable}>
              <thead>
                <tr>
                  <td />
                  {columns.map((column, index) => (
                    <th key={column.id} scope="col" data-col={index}>
                      <span className={styles.compareName}>
                        <MapPlate logo={column.logo ?? null} name={column.label} />
                        {index === 0 ? <span>{column.label}</span> : <Link to={column.href}>{column.label}</Link>}
                      </span>
                      {column.track && TRACK_LABELS[column.track] ? <span className={styles.compareKind}>{TRACK_LABELS[column.track]}</span> : null}
                      {column.why ? <span className={styles.compareWhy}>{whyText(column.why, data.label)}</span> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {differ.map((row) => (
                  <tr key={row.key} data-row={row.key}>
                    <th scope="row">{row.label}</th>
                    {row.values.map((value, index) => (
                      <td key={columns[index]!.id} data-col={index} className={['region', 'goodFor', 'age', 'see', 'change'].includes(row.key) ? styles.long : undefined}>
                        {value && row.links?.[index] ? <a href={row.links[index]!}>{value}</a> : value ?? <span className={styles.quiet}>Not recorded</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {same.length ? (
            <p className={styles.same}>
              <strong>The same for {allWord}:</strong> {same.map((row) => (row.key === 'checked' ? `checked ${row.values[0]}` : `${lowerFirst(row.label)} — ${row.values[0]}`)).join('; ')}.
            </p>
          ) : null}
        </>
      ) : null}
      {sparse.length && !chosen ? (
        <p className={styles.same}>
          <strong>{others.length ? 'Also similar, with too few recorded facts to compare:' : 'Similar tools:'}</strong>{' '}
          {sparse.map((tool, index) => (
            <span key={tool.id}>
              {index ? ', ' : ''}
              <Link to={tool.href}>{tool.label}</Link>
            </span>
          ))}
          .
        </p>
      ) : null}
      {others.length ? (
        <p className={styles.quiet}>
          From each tool&apos;s catalogue record and its kind of tool; open a tool for its sources. Under each name, its
          kind and why it is here. Not ranked: the order is the connections&apos; own (pairs made by our editors first, then
          tools of the same kind, then tools on a shared topic), or the order you chose.
        </p>
      ) : null}
    </div>
  );
}

/**
 * "Beside it" (2026-11-11): three similar tools, each with its cost and the
 * reason it is here, and "Compare all" — so a comparison is in view on every
 * tab, not only in the fifth (journey: found "by accident"). In the rail on a
 * laptop; on a phone the rail follows the panel, so it is at each panel's foot.
 */
export function BesideIt({data}: {data: ToolExperienceData}): ReactNode {
  const tools = data.tools.slice(0, 3);
  if (!tools.length) return null;
  // One reason shared by every tool shown is said once, under the heading:
  // "Paired with Claude Code by our editors" three times over crowded out
  // the cost (first-visit review 2026-11-27, ux-9).
  const whys = tools.map((tool) => (tool.why ? whyText(tool.why, data.label) : null));
  const shared = whys[0] && whys.every((why) => why === whys[0]) ? whys[0] : null;
  return (
    <section className={styles.railBlock} aria-labelledby="tool-beside" data-tool-beside="">
      <h2 id="tool-beside" className={styles.railTitle}>
        Beside {data.label}
      </h2>
      {shared ? (
        <p className={styles.besideWhy} data-tool-beside-why="">
          {shared}
        </p>
      ) : null}
      <ul className={styles.beside}>
        {tools.map((tool) => (
          <li key={tool.id}>
            <MapPlate logo={tool.logo ?? null} name={tool.label} />
            <span className={styles.besideText}>
              <Link to={tool.href} className={styles.besideName}>
                {tool.label}
              </Link>
              <span className={styles.besideMeta}>
                {tool.cost ? <CostLabel cost={tool.cost} /> : null}
                {tool.why && !shared ? <span>{whyText(tool.why, data.label)}</span> : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.railMore}>
        <a href={`#${PANELS.compare}`} data-tool-compare-all="">
          Compare {data.tools.length > 1 ? `all ${data.tools.length + 1}` : 'them'} side by side
          <Glyph name="arrow" className={styles.inlineGlyph} />
        </a>
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The second rail: try first, languages, people, ideas

// A tie goes by code-unit order, the same in Node and in every browser (see
// learningLanguages in src/components/EntityPage).
function languageCounts(items: ConnectedItem[]): {code: string; count: number}[] {
  const counts = new Map<string, number>();
  for (const item of items) for (const code of new Set(item.languageCodes ?? [])) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts]
    .map(([code, count]) => ({code, count}))
    .sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

/** "Learn it in your language": GitHub's Languages bar, over the learning
 * this page connects, by the languages each one is taught in. */
export function LanguageBar({items, onPick}: {items: ConnectedItem[]; onPick?: (code: string) => void}): ReactNode {
  const all = useMemo(() => languageCounts(items), [items]);
  const total = all.reduce((sum, row) => sum + row.count, 0);
  // Five named, the rest as one grey "other languages", so no two share a hue.
  const counts: {code: string; count: number; other?: number}[] = all.length > 6
    ? [...all.slice(0, 5), {code: 'other', count: all.slice(5).reduce((sum, row) => sum + row.count, 0), other: all.length - 5}]
    : all;
  if (counts.length < 1 || total < 2) return null;
  return (
    <div className={styles.langBar}>
      <div className={styles.bar} aria-hidden="true">
        {counts.map((row, index) => (
          <span
            key={row.code}
            className={styles.barPart}
            data-hue={row.other ? 5 : index % 6}
            style={{flexGrow: row.count}}
          />
        ))}
      </div>
      <ul className={styles.legend}>
        {counts.map((row, index) => (
          <li key={row.code}>
            <span className={styles.dot} data-hue={row.other ? 5 : index % 6} aria-hidden="true" />
            {row.other ? (
              <span>{row.other} other languages</span>
            ) : onPick ? (
              <a
                href={`#${PANELS.learn}`}
                lang={row.code}
                onClick={(event) => {
                  event.preventDefault();
                  onPick(row.code);
                }}>
                {ENDONYMS[row.code] ?? row.code}
              </a>
            ) : (
              <span lang={row.code}>{ENDONYMS[row.code] ?? row.code}</span>
            )}{' '}
            <span className={styles.quiet}>{row.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The rail (2026-11-11): "Try it first" and "Beside it" — the guided task and
 * the comparison, in view beside every tab. It was five blocks (try it,
 * About, languages, 245 people), about 1,700px beside a 700px panel; the
 * languages and the people are under Learn now, where they are its filter
 * and who you learn from. Sticky beside the panel on a laptop.
 */
export function ToolRail({data}: {data: ToolExperienceData}): ReactNode {
  return (
    <aside className={`tool-experience ${styles.rail}`} aria-label={`More about ${data.label}`} data-tool-rail="">
      <TryFirst data={data} />
      <BesideIt data={data} />
    </aside>
  );
}

/**
 * The guide's last lines: the ideas behind the tool and the two Handbook
 * chapters every tool guide shares — where a reader who finished the README
 * looks next. They were the rail's last two sections, below the fold beside
 * the guide's first screen (refinement fix 3).
 */
export function ToolGuideFoot({data}: {data: ToolExperienceData}): ReactNode {
  const {frontMatter} = useDoc();
  const tags = (frontMatter as {tags?: string[]}).tags ?? [];
  const ideas = data.ideas.length || data.areas.length;
  if (!ideas && !tags.includes('tools')) return null;
  return (
    <footer className={`tool-experience ${styles.guideFoot}`} data-tool-guide-foot="">
      {ideas ? (
        <section aria-labelledby="tool-foot-ideas">
          <h2 id="tool-foot-ideas" className={styles.footTitle}>
            Ideas behind it
          </h2>
          <ul className={styles.footList}>
            {data.ideas.map((item) => (
              <li key={item.id}>
                <Link to={item.href}>{item.label}</Link>
              </li>
            ))}
            <li>
              <Link to={data.discovery}>Every connection in Explore</Link>
            </li>
          </ul>
        </section>
      ) : null}
      {tags.includes('tools') ? (
        <section aria-labelledby="tool-foot-handbook">
          <h2 id="tool-foot-handbook" className={styles.footTitle}>
            From the Handbook
          </h2>
          <ul className={styles.footList}>
            <li>
              <Link to="/docs/handbook/understand/the-tool-landscape">Understand the tool landscape</Link>
            </li>
            <li>
              <Link to="/docs/handbook/practice/verify-everything">Learn how to check AI-generated work</Link>
            </li>
          </ul>
        </section>
      ) : null}
    </footer>
  );
}
