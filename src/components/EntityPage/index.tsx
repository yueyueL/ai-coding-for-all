/**
 * An organization's page: /made-by/<slug>, laid out as a GitHub
 * organization page (2026-10-26, audits/2026-10-26-pages).
 *
 *   header    the organization's avatar (its reviewed owner logo), its name,
 *             what it makes (the registry summary), and what we list from it.
 *   pinned    "Suggested starting point" — our reviewed first step with its caveat (and,
 *             when it is a tool, who can use it, as its guide's header says),
 *             as an organization README — and, in the same card, every tool,
 *             course and way in our editors featured, each with its reason
 *             (plugins/entity-pages.js editorPins; none when none was featured).
 *   list      "Everything from <org>": GitHub's repository list. One list,
 *             in three parts (Tools, Learn, Ways in) whose headings keep their
 *             ids; each row its name, kind, summary, cost and status. After
 *             hydration a toolbar filters it by kind and cost and finds a
 *             name or a word; without JavaScript every row is there, the long
 *             parts behind native "Show all N" folds.
 *   sidebar   what its listings cost (GitHub's language bar, from the real
 *             counts), the languages its learning is taught in, and our own
 *             guides that teach it.
 *   sources   access and eligibility, comparisons, official links and the
 *             method — the evidence, at the end.
 *
 * OFFICIAL FIRST, OPEN FIRST. Every part keeps the module's order
 * (plugins/lib/entity-sections.js builds and orders it, and says why). Ways
 * in lists what is open before what we could not confirm, and keeps what has
 * closed or ended in a closed disclosure at the end, never first.
 *
 * Everything printed is the module's, verbatim: no sorting, dates or
 * locale-aware text here, so the server's HTML and the browser's first render
 * agree. The one clock read is DeadlineNote's, after mount. The ids the page
 * used before (#entity-what, #entity-start, #entity-verified, #entity-cost,
 * #entity-access, #entity-teaches, #entity-comparisons, #entity-check,
 * #entity-assembled, #start, #tools, #learn, #ways-in) stay on the part that
 * now holds the same answer.
 */
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import EntryName from '@site/src/components/EntryName';
import {MapPlate} from '@site/src/components/MapTile';
import {DeadlineNote, HowThisPageIsMade, ShowAll} from '@site/src/components/Explore';
import {ACCOUNT_TEXT} from '@site/src/lib/atlasNavigator';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import languageLabels from '@site/src/data/languageLabels.json';
import Glyph, {type GlyphName} from '@site/src/components/ToolPage/icons';
import {PeopleIntro, type IntroducedPerson} from '@site/src/components/ToolPage/people';
import {limitGlyph} from '@site/src/components/ToolPage/limitGlyph';
import {revealInRow, useScrollRow} from '@site/src/components/ToolPage/scrollRow';
import rowStyles from '@site/src/components/ToolPage/scrollRow.module.css';
import CostLabel, {costClass} from '@site/src/components/CostLabel';
import {PageFrame} from '@site/src/components/PageHeader';
import {recordedDateText} from '@site/plugins/lib/day-words';
import {FOLD_PHONE, foldAtLeast} from '@site/plugins/lib/fold-rule';
import styles from './styles.module.css';

// ---------------------------------------------------------------------------
// The module's shape (plugins/lib/entity-gather.js, entity-sections.js, and
// plugins/entity-pages.js for `avatar` and each row's `summary`).

interface Row {
  id: string;
  name: string;
  href: string;
  logo?: string;
  cost?: string;
  track?: string;
  lang?: string[];
  lifecycle?: string;
  lifecycleDate?: string;
  /** The row's catalogue summary, verbatim. */
  summary?: string;
  /** On a pin: the editors' reason, the row's `recommendedFor`, verbatim. */
  reason?: string;
  /** On a pin with a reason: the day the editors reviewed it, the row's
   * `landmarkReviewed` (plugins/entity-pages.js reviewedDay). */
  reviewed?: string;
}

interface Group {
  key: string;
  label: string;
  rows: Row[];
}

interface OtherRow extends Row {
  about: string;
}

interface Opening extends Row {
  shelf: string;
  who: string[];
  state: 'open' | 'dated' | 'unclear' | 'closed';
  ended?: string;
}

interface TeachingPage {
  permalink: string;
  title: string;
  signals: Array<'links-to-this-entry' | 'cites-official-site'>;
}

interface OfficialRow {
  id: string;
  name: string;
  links: {kind: string; url: string}[];
}

interface AccessFact {
  kind: string;
  value: string;
  url: string;
  checked: string;
}

interface AccessRow {
  id: string;
  name: string;
  permalink?: string;
  lastChecked?: string;
  facts: AccessFact[];
  access?: {region: string | null; account: string | null; deadline: string | null};
  accessEvidenceUrl?: string;
}

interface CostRow {
  key: string;
  count: number;
}

interface StartHere {
  slug: string;
  permalink: string;
  title: string;
  caveat: string;
  /** Our editors' reason for this row, its `recommendedFor` verbatim, when
   * they wrote one (plugins/entity-pages.js startReason). */
  reason?: string;
  /** The day they reviewed that reason, its `landmarkReviewed`. */
  reviewed?: string;
  /** A tool guide's "Who can use it" lines, quoted from its record at build
   * (plugins/entity-pages.js startLimits, the tool header's own function). */
  limits?: {lines: {kind: 'region' | 'terms'; text: string}[]; href: string; regionSource?: string};
}

interface Comparison {
  permalink: string;
  title: string;
}

export interface EntityPageData {
  slug: string;
  name: string;
  summary?: string;
  /** The organization's own site (plugins/lib/entity-gather.js officialSite). */
  site?: string;
  avatar?: string;
  startHere?: StartHere;
  identityLine: string;
  /** The Featured rows, every one that passes the access rules, newcomer
   * level first within a kind (plugins/entity-pages.js editorPins). */
  picks?: {tools: Row[]; learning: Row[]; waysIn: Opening[]};
  tools: Group[];
  learn: {groups: Group[]; others: OtherRow[]};
  waysIn: {list: Opening[]; closed: Opening[]};
  updated?: string;
  /** The oldest day any listed source was read (ISO). */
  oldestCheck?: string;
  costCounts: CostRow[];
  accessRows: AccessRow[];
  teaching: TeachingPage[];
  comparisons: Comparison[];
  officialRows: OfficialRow[];
  /** plugins/entity-pages.js: the people whose recorded work covers its tools. */
  people?: {count: number; people: IntroducedPerson[]; byTool: {id: string; name: string; count: number; href: string}[]};
}

// ---------------------------------------------------------------------------
// Words.

const SHOWN = 5;

export const COST_WORDS: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

const LANGUAGE_NAMES: Record<string, string> = {
  ...(languageLabels as Record<string, string>),
  ...(languageEndonyms as Record<string, string>),
};

const LINK_LABELS: Record<string, string> = {
  official: 'Official site',
  primary: 'Primary source',
  documentation: 'Documentation',
  repository: 'Repository',
  pricing: 'Pricing',
  security: 'Security',
  privacy: 'Privacy',
  status: 'Status',
  changelog: 'Changelog',
  community: 'Community',
};

const SIGNAL_LABELS: Record<string, string> = {
  'links-to-this-entry': 'links to one of its entries',
  'cites-official-site': 'cites its official site',
};

const STATE_WORDS: Record<string, string> = {
  open: 'Open any time',
  unclear: 'Status unclear — check its page',
};

const ASSEMBLY = [
  'We gather what is on this page in two ways: links from our pages to this organization’s entries, and web addresses on its official sites.',
  'A page that only names the organization, without such a link or address, is not listed here: we would rather miss something than guess.',
  'A date after “Closes”, “Starts”, “Retired” or “Date passed” is the date of that event. Any other date is the day we read the source.',
  'Being listed here isn’t a recommendation or a mark of quality.',
] as const;

// ---------------------------------------------------------------------------
// Small pieces.

function SectionHeading({id, as = 'h2', className, children}: {id: string; as?: 'h2' | 'h3'; className?: string; children: ReactNode}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  const Tag = as;
  return (
    <Tag id={id} className={className ?? styles.sectionTitle}>
      {children}
    </Tag>
  );
}

function useOldAnchor(id: string): string {
  useBrokenLinks().collectAnchor(id);
  return id;
}

/** A row's cost: the site's one cost label (round 3, convention 5). It was
 * a dot in one of six hues here — Freemium purple, Student offer magenta,
 * Paid orange — while the entry one click away showed the same "Student
 * offer" with a blue dot. */
function CostMark({cost}: {cost?: string}): ReactNode {
  const key = cost ?? 'unknown';
  return <CostLabel cost={key}>{COST_WORDS[key] ?? key}</CostLabel>;
}

/** A row's languages when it is not English only: up to three by their own
 * names, then how many more (Google's crash course is in 22). */
function Languages({codes}: {codes?: string[]}): ReactNode {
  if (!codes?.length || (codes.length === 1 && codes[0] === 'en')) return null;
  const shown = codes.slice(0, 3);
  const more = codes.length - shown.length;
  return (
    <span>
      {shown.map((code, index) => (
        <span key={code} lang={code}>
          {index ? ', ' : ''}
          {LANGUAGE_NAMES[code] ?? code}
        </span>
      ))}
      {more > 0 ? ` and ${more} more ${more === 1 ? 'language' : 'languages'}` : null}
    </span>
  );
}

type Kind = 'tools' | 'learn' | 'ways-in';

interface ListRow {
  row: Row | OtherRow | Opening;
  kind: Kind;
  label: string;
  /** "From others, about its tools": a row about this organization's tool by someone else. */
  other?: boolean;
}

/** One row of the list: GitHub's repository list item. */
const KIND_GLYPHS: Record<Kind, GlyphName> = {tools: 'repo', learn: 'cap', 'ways-in': 'key'};

/**
 * A row's mark. A tool's logo always; elsewhere a real logo only when it is
 * someone else's — another publisher's course; the organization's own logo
 * on every learning row (Google 100+) and the generated two-letter tiles
 * ("AC", "AE") said nothing, so those rows carry the kind's icon instead
 * (refinement fix 5), as GitHub's list carries none.
 */
function RowMark({row, kind, avatar}: {row: Row; kind: Kind; avatar?: string}): ReactNode {
  // A tool shows its logo even where it is the organization's (2026-11-11):
  // nine of OpenAI's ten tools were the same book glyph, which said less.
  if (row.logo && (row.logo !== avatar || kind === 'tools')) return <MapPlate logo={row.logo} name={row.name} />;
  return (
    <span className={styles.kindMark} aria-hidden="true">
      <Glyph name={KIND_GLYPHS[kind]} className={styles.glyph} />
    </span>
  );
}

function ListItem({item, avatar}: {item: ListRow; avatar?: string}): ReactNode {
  const {row} = item;
  const opening = item.kind === 'ways-in' ? (row as Opening) : null;
  const about = item.other ? (row as OtherRow).about : null;
  return (
    <li className={styles.item} data-org-row={row.id}>
      <div className={styles.itemHead}>
        <RowMark row={row} kind={item.kind} avatar={avatar} />
        <span className={styles.itemTitle}>
          <Link to={row.href} className={styles.itemName}>
            <EntryName name={row.name} id={row.id} />
          </Link>
          <span className={styles.label}>{item.label}</span>
        </span>
      </div>
      {row.summary ? <p className={styles.itemSummary}>{row.summary}</p> : null}
      <p className={styles.itemMeta}>
        <CostMark cost={row.cost} />
        {about ? <span>{about}</span> : null}
        <Languages codes={row.lang} />
        {opening ? (
          opening.state === 'dated' && opening.lifecycle ? (
            <DeadlineNote lifecycle={opening.lifecycle} lifecycleDate={opening.lifecycleDate ?? null} />
          ) : (
            <span className={styles.state}>{opening.ended ?? STATE_WORDS[opening.state]}</span>
          )
        ) : row.lifecycle ? (
          <DeadlineNote lifecycle={row.lifecycle} lifecycleDate={row.lifecycleDate ?? null} />
        ) : null}
      </p>
      {opening?.who.length ? (
        <p className={styles.who}>
          <strong>Who can apply:</strong> {opening.who.join(' · ')}
        </p>
      ) : null}
    </li>
  );
}

function ItemList({items, avatar}: {items: ListRow[]; avatar?: string}): ReactNode {
  return (
    <ul className={styles.items}>
      {items.map((item) => (
        <ListItem key={`${item.kind}-${item.row.id}`} item={item} avatar={avatar} />
      ))}
    </ul>
  );
}

/** The first few, then a native "Show all N" for the rest — or, while a
 * filter is on, every match. The shared fold rule (plugins/lib/fold-rule.js)
 * keeps a short list whole: a fold that hides two rows is not worth a click. */
function Part({items, filtering, one, many, avatar}: {items: ListRow[]; filtering: boolean; one: string; many: string; avatar?: string}): ReactNode {
  const shown = filtering ? items.length : foldAtLeast(items.length, SHOWN, FOLD_PHONE.minHidden);
  if (shown >= items.length) return <ItemList items={items} avatar={avatar} />;
  return (
    <>
      <ItemList items={items.slice(0, shown)} avatar={avatar} />
      <ShowAll total={items.length} one={one} many={many}>
        <ItemList items={items.slice(shown)} avatar={avatar} />
      </ShowAll>
    </>
  );
}

// ---------------------------------------------------------------------------
// Pinned: the organization's README and the Featured rows.

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Who can use the Start here tool (craft refinement, critique fix 3): the
 * lines its guide's header quotes, from the same record by the same function
 * at build — so a reader sent from OpenAI to ChatGPT meets "at least 13" and
 * the supported countries before they leave, and the two pages cannot
 * disagree. A rule in the logo's amber at its start, as the tool header's
 * block, but no box of its own: it sits inside the Start here card.
 */
function StartLimits({start}: {start: StartHere}): ReactNode {
  const limits = start.limits;
  if (!limits?.lines.length) return null;
  return (
    <div className={styles.startLimits} data-org-start-limits="">
      <p className={styles.startLimitsTitle}>Who can use {start.title}</p>
      <ul className={styles.startLimitsList}>
        {limits.lines.map((line) => (
          <li key={line.text} data-limit={line.kind}>
            <Glyph name={limitGlyph(line)} className={styles.glyph} />
            <span>
              {line.text.split(/(\d{4}-\d{2}-\d{2})/).map((part, index) => (index % 2 ? <span key={index} className={styles.nowrap}>{part}</span> : part))}
              {line.kind === 'region' && limits.regionSource ? (
                <>
                  {' '}
                  <a href={limits.regionSource} className={styles.startLimitsSource}>
                    Source: {hostOf(limits.regionSource)}
                    <span aria-hidden="true"> ↗</span>
                  </a>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.startLimitsMore}>
        <Link to={limits.href}>Full access terms on the {start.title} page</Link>
      </p>
    </div>
  );
}

const ROLES = [
  {key: 'tools', role: 'Try', glyph: 'play'},
  {key: 'learning', role: 'Learn', glyph: 'cap'},
  {key: 'waysIn', role: 'Way in', glyph: 'key'},
] as const;

/**
 * The suggested starting point (the organization README; it said "Start
 * here" until 2026-10-31) and, under it in the same card, the other Featured
 * rows of its tools, learning and ways in
 * (plugins/entity-pages.js editorPins: only reviewed picks, each with its
 * reason; none of a kind when the editors picked none, so most organizations
 * show Start here alone). A pick says why it is here — "Recommended for:"
 * and the record's own words (round 3: the label the Landscape, Learning
 * and the Navigators use; it said "A good fit for:" here) — instead of
 * repeating the summary the list below prints. One
 * card, rows inside it: the picks are the same kind of thing as Start here —
 * our suggestions — so they read as one unit.
 *
 * Craft refinement (critique fixes 2 and 8): every pick that passes the
 * access rules is listed, grouped by kind — the name no longer decides which
 * of two picks is shown — and the role is said once per group (each row
 * still carries it for a screen reader). No logos in these rows: only some
 * picks had one, so the names started at two different places, and a
 * GitHub Skills mark beside GitHub's own picks repeated the avatar under
 * another file name.
 */
function Pinned({data}: {data: EntityPageData}): ReactNode {
  const oldId = useOldAnchor('entity-start');
  const picks = ROLES.flatMap(({key, role, glyph}) =>
    ((data.picks?.[key] ?? []) as Array<Row | Opening>).map((row, index) => ({
      role,
      glyph,
      row,
      first: index === 0,
      opening: key === 'waysIn' ? (row as Opening) : undefined,
    })),
  );
  if (!data.startHere && !picks.length) return null;
  return (
    <section id={oldId} aria-labelledby="start" className={styles.pinned}>
      <div className={styles.readme}>
        {/* CHANGED 2026-10-31 (terms round): "Start here: …" under the label
            "Where we suggest you start" is one heading, "Suggested starting
            point: …", the owner's words for a recommendation made for one
            need (here, a first step with this organization's material). */}
        {data.startHere ? (
          <>
            <SectionHeading id="start" className={styles.readmeTitle}>
              Suggested starting point: <Link to={data.startHere.permalink}>{data.startHere.title}</Link>
            </SectionHeading>
            {/* Our editors' reason, in the record's words, where they wrote
                one (convention 9); the caveat follows as written. */}
            {data.startHere.reason ? (
              <p className={styles.readmeReason} data-org-start-reason="">
                <span className={styles.pickReasonLabel}>Recommended for:</span> {data.startHere.reason}
              </p>
            ) : null}
            {/* When they reviewed it, on its own muted line, as the
                Navigator and the opportunities overview print it after the
                same reason (refinement fix 4). */}
            {data.startHere.reason && data.startHere.reviewed ? (
              <p className={styles.readmeReviewed} data-org-reviewed="">
                Reviewed <time dateTime={data.startHere.reviewed}>{recordedDateText(data.startHere.reviewed)}</time>
              </p>
            ) : null}
            <p className={styles.readmeText}>{data.startHere.caveat}</p>
            <StartLimits start={data.startHere} />
          </>
        ) : (
          <SectionHeading id="start" className={styles.readmeTitle}>
            Featured
          </SectionHeading>
        )}
        {picks.length ? (
          <div className={styles.picks}>
            <h3 className={styles.picksTitle} id="org-picks">
              {data.startHere ? 'Also featured by our editors' : 'Featured by our editors'}
            </h3>
            <ul className={styles.pickList} aria-labelledby="org-picks" data-org-pins="">
              {picks.map(({role, glyph, row, first, opening}) => (
                <li key={`${role}-${row.id}`} className={styles.pick} data-org-pin={row.id} data-org-pin-role={role} data-first-of-role={first ? '' : undefined}>
                  <span className={first ? styles.pickRole : `${styles.pickRole} ${styles.pickRoleRepeat}`}>
                    <Glyph name={glyph} className={styles.glyph} /> {role}
                  </span>
                  <div className={styles.pickBody}>
                    <div className={styles.itemHead}>
                      <span className={styles.itemTitle}>
                        <Link to={row.href} className={styles.itemName}>
                          <EntryName name={row.name} id={row.id} />
                        </Link>
                      </span>
                    </div>
                    {row.reason ? (
                      <p className={styles.pickReason} data-org-pin-reason="">
                        <span className={styles.pickReasonLabel}>Recommended for:</span> {row.reason}
                      </p>
                    ) : null}
                    <p className={styles.itemMeta}>
                      <CostMark cost={row.cost} />
                      {row.track ? <span>{TRACK_LABELS[row.track] ?? row.track}</span> : opening ? <span>{opening.shelf}</span> : null}
                      {opening?.state === 'dated' && opening.lifecycle ? (
                        <DeadlineNote lifecycle={opening.lifecycle} lifecycleDate={opening.lifecycleDate ?? null} />
                      ) : null}
                      {/* The day the reason above was reviewed, in the row's
                          muted facts, as GitHub's "Updated …" ends a
                          repository row (refinement fix 4). */}
                      {row.reason && row.reviewed ? (
                        <span data-org-reviewed="">
                          Reviewed <time dateTime={row.reviewed}>{recordedDateText(row.reviewed)}</time>
                        </span>
                      ) : null}
                    </p>
                    {opening?.who.length ? (
                      <p className={styles.who}>
                        <strong>Who can apply:</strong> {opening.who.join(' · ')}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Everything from the organization: the filterable list.

function useListRows(data: EntityPageData) {
  return useMemo(() => {
    const tools: ListRow[] = data.tools.flatMap((group) => group.rows.map((row) => ({row, kind: 'tools' as Kind, label: group.label})));
    const learn: ListRow[] = data.learn.groups.flatMap((group) => group.rows.map((row) => ({row, kind: 'learn' as Kind, label: group.label})));
    const others: ListRow[] = data.learn.others.map((row) => ({row, kind: 'learn' as Kind, label: 'By others', other: true}));
    const ways: ListRow[] = data.waysIn.list.map((row) => ({row, kind: 'ways-in' as Kind, label: row.shelf}));
    const closed: ListRow[] = data.waysIn.closed.map((row) => ({row, kind: 'ways-in' as Kind, label: row.shelf}));
    return {tools, learn, others, ways, closed};
  }, [data]);
}

interface Filter {
  enhanced: boolean;
  kind: '' | Kind;
  cost: string;
  lang: string;
  query: string;
  set: (next: Partial<Omit<Filter, 'enhanced' | 'set'>>) => void;
}

/** One filter for the list, set from its toolbar and from the sidebar's
 * bars (a cost or a language in the legend is a toggle, so the bars do work
 * instead of decorating the corner: refinement fix 7). Only after hydration;
 * without JavaScript the whole list is there and the legends are plain. */
function useFilter(): Filter {
  const [enhanced, setEnhanced] = useState(false);
  const [state, setState] = useState<{kind: '' | Kind; cost: string; lang: string; query: string}>({kind: '', cost: '', lang: '', query: ''});
  useEffect(() => setEnhanced(true), []);
  return {enhanced, ...state, set: (next) => setState((old) => ({...old, ...next}))};
}

function matches(item: ListRow, filter: Filter): boolean {
  if (filter.cost && (item.row.cost ?? 'unknown') !== filter.cost) return false;
  if (filter.lang && !(item.row.lang ?? []).includes(filter.lang)) return false;
  const query = filter.query.trim();
  if (!query) return true;
  const text = [item.row.name, item.row.summary, item.label, (item.row as OtherRow).about, ...((item.row as Opening).who ?? [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

/** The languages its learning is taught in, five named and the rest as one.
 * A tie goes by code-unit order, the same in Node and in every browser:
 * localeCompare follows the reader's language (Estonian puts "zh" before
 * "ta"), and the server's order would not survive hydration. */
function learningLanguages(data: EntityPageData) {
  const learning = [...data.learn.groups.flatMap((group) => group.rows), ...data.learn.others];
  const counts = new Map<string, number>();
  for (const row of learning) for (const code of new Set(row.lang ?? [])) counts.set(code, (counts.get(code) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return {all: sorted, named: sorted.slice(0, 5), rest: sorted.slice(5)};
}

function Everything({data, filter}: {data: EntityPageData; filter: Filter}): ReactNode {
  const listsId = useOldAnchor('entity-verified');
  const teachesId = useOldAnchor('entity-teaches');
  const rows = useListRows(data);
  const {enhanced, kind, cost, lang, query} = filter;
  const filtering = Boolean(kind || cost || lang || query.trim());
  const pick = (items: ListRow[], k: Kind) => (kind && kind !== k ? [] : items.filter((item) => matches(item, filter)));
  const tools = pick(rows.tools, 'tools');
  const learn = pick(rows.learn, 'learn');
  const others = pick(rows.others, 'learn');
  const ways = pick(rows.ways, 'ways-in');
  const closed = pick(rows.closed, 'ways-in');
  const shown = tools.length + learn.length + others.length + ways.length + closed.length;
  const counts = {
    tools: rows.tools.length,
    learn: rows.learn.length + rows.others.length,
    'ways-in': rows.ways.length + rows.closed.length,
  };
  const all = counts.tools + counts.learn + counts['ways-in'];
  const costs = data.costCounts.map((row) => row.key);
  const languages = learningLanguages(data).all;
  const show = (k: Kind) => !kind || kind === k;
  const avatar = data.avatar;
  // The kinds row scrolls sideways where it is wider than a phone (under
  // 360px): it fades at the edge with more beyond it, and a focused or
  // chosen kind is scrolled fully into it — the tool tabs' helper. "Ways in",
  // the eligibility list, was cut at 320–375 with nothing to say so.
  const kindsRow = useRef<HTMLDivElement>(null);
  const kindsEdges = useScrollRow(kindsRow, [enhanced]);
  return (
    <section id={listsId} className={styles.everything} aria-labelledby="org-everything">
      <h2 id="org-everything" className={styles.listTitle}>
        Everything from {data.name}
      </h2>
      {enhanced ? (
        <div className={styles.toolbar} role="search" aria-label={`Find in everything from ${data.name}`}>
          {/* GitHub's UnderlineNav with counters, as on the tool pages; one
              row that scrolls sideways on a narrow screen. */}
          <div
            ref={kindsRow}
            className={`${styles.kinds} ${rowStyles.fade}`}
            role="group"
            aria-label="Show"
            data-fade-start={kindsEdges.start ? '' : undefined}
            data-fade-end={kindsEdges.end ? '' : undefined}>
            {(
              [
                ['', 'All', all, 'list'],
                ['tools', 'Tools', counts.tools, 'repo'],
                ['learn', 'Learn', counts.learn, 'cap'],
                ['ways-in', 'Access', counts['ways-in'], 'key'],
              ] as const
            ).map(([key, label, count, glyph]) =>
              count || key === '' ? (
                <button
                  key={key || 'all'}
                  type="button"
                  aria-pressed={kind === key}
                  onClick={(event) => {
                    filter.set({kind: key});
                    revealInRow(kindsRow.current, event.currentTarget);
                  }}>
                  <Glyph name={glyph} className={styles.glyph} />
                  {label} <span className={styles.counter}>{count}</span>
                </button>
              ) : null,
            )}
          </div>
          <div className={styles.findRow}>
            <label className={styles.find}>
              <Glyph name="search" className={styles.glyph} />
              <span className={styles.visuallyHidden}>Find a tool, course or program</span>
              <input
                type="search"
                value={query}
                placeholder="Find a tool, course or program…"
                onChange={(event) => filter.set({query: event.target.value})}
              />
            </label>
            <label className={styles.select}>
              <span>Cost</span>
              <select value={cost} onChange={(event) => filter.set({cost: event.target.value})}>
                <option value="">Any</option>
                {costs.map((key) => (
                  <option key={key} value={key}>
                    {COST_WORDS[key] ?? key}
                  </option>
                ))}
              </select>
            </label>
            {languages.length > 1 ? (
              <label className={styles.select}>
                <span>Language</span>
                <select value={lang} onChange={(event) => filter.set({lang: event.target.value})}>
                  <option value="">Any</option>
                  {languages.map(([code]) => (
                    <option key={code} value={code} lang={code}>
                      {LANGUAGE_NAMES[code] ?? code}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <p className={styles.status} aria-live="polite">
            {filtering ? `${shown} of ${all} shown` : ''}
            {filtering ? (
              <>
                {' '}
                <button type="button" className={styles.clear} onClick={() => filter.set({kind: '', cost: '', lang: '', query: ''})}>
                  Clear filters
                </button>
              </>
            ) : null}
          </p>
        </div>
      ) : null}
      {show('tools') ? (
        <div className={styles.part} hidden={filtering && !tools.length}>
          <SectionHeading id="tools" className={styles.partTitle}>
            <Glyph name="repo" className={styles.glyph} /> Tools <span className={styles.counter}>{counts.tools}</span>
          </SectionHeading>
          {rows.tools.length ? (
            <Part items={tools} filtering={filtering} one="tool" many="tools" avatar={avatar} />
          ) : (
            <p className={styles.muted}>We list no tools from {data.name} yet.</p>
          )}
        </div>
      ) : null}
      {show('learn') ? (
        <div className={styles.part} hidden={filtering && !learn.length && !others.length}>
          <SectionHeading id="learn" className={styles.partTitle}>
            <Glyph name="cap" className={styles.glyph} /> Learn <span className={styles.counter}>{counts.learn}</span>
          </SectionHeading>
          {rows.learn.length ? (
            <Part items={learn} filtering={filtering} one="resource" many="resources" avatar={avatar} />
          ) : (
            <p className={styles.muted}>We list no courses, guides or docs from {data.name} itself yet.</p>
          )}
          {others.length ? (
            <>
              <h3 className={styles.subTitle}>From others, about its tools</h3>
              <Part items={others} filtering={filtering} one="resource" many="resources" avatar={avatar} />
            </>
          ) : null}
          <span id={teachesId} />
        </div>
      ) : null}
      {show('ways-in') ? (
        <div className={styles.part} hidden={filtering && !ways.length && !closed.length}>
          <SectionHeading id="ways-in" className={styles.partTitle}>
            <Glyph name="key" className={styles.glyph} /> Access <span className={styles.counter}>{counts['ways-in']}</span>
          </SectionHeading>
          {rows.ways.length ? (
            <Part items={ways} filtering={filtering} one="program" many="programs" avatar={avatar} />
          ) : (
            <p className={styles.muted}>We list nothing from {data.name} to apply for that is open now.</p>
          )}
          {closed.length ? (
            filtering ? (
              <>
                <h3 className={styles.subTitle}>Closed or ended</h3>
                <ItemList items={closed} avatar={avatar} />
              </>
            ) : (
              <details className={styles.closed}>
                <summary className={styles.closedSummary}>Closed or ended ({closed.length})</summary>
                <ItemList items={closed} avatar={avatar} />
              </details>
            )
          ) : null}
          <p className={styles.allLine}>
            Always check who can apply, and whether it is still running, on the program&apos;s own page. More free
            access and programs, from every maker: <Link to="/opportunity-navigator">the Opportunity Navigator</Link>.
          </p>
        </div>
      ) : null}
      {filtering && !shown ? (
        <p className={styles.muted}>
          Nothing from {data.name} matches.{' '}
          <button type="button" className={styles.reset} onClick={() => filter.set({kind: '', cost: '', lang: '', query: ''})}>
            Show everything
          </button>
        </p>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Sidebar

interface BarRow {
  key: string;
  label: ReactNode;
  count: number;
  /** A language's hue (the Explore zone inks), or… */
  hue?: number;
  /** …a recorded cost key: its part and its legend take CostLabel's four
   * classes (free green, conditional blue, paid grey, unknown a ring). */
  cost?: string;
  lang?: string;
}

/** A stacked bar and its legend: GitHub's Languages bar, for counts. With
 * `onPick`, each named part of the legend is a toggle that filters the list.
 * A cost bar keeps the six words in its legend and colours them by the four
 * classes every other cost label on the site uses (round 3). */
export function CountBar({rows, label, picked, onPick}: {rows: BarRow[]; label: string; picked?: string; onPick?: (key: string) => void}): ReactNode {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (!total) return null;
  return (
    <div>
      <div className={styles.bar} role="img" aria-label={label}>
        {rows.map((row) => (
          <span
            key={row.key}
            className={styles.barPart}
            data-hue={row.cost ? undefined : row.hue}
            data-cost-class={row.cost ? costClass(row.cost) : undefined}
            data-dim={picked && picked !== row.key ? '' : undefined}
            style={{flexGrow: row.count}}
          />
        ))}
      </div>
      <ul className={styles.legend}>
        {rows.map((row) => (
          <li key={row.key}>
            {onPick && row.key !== 'other' ? (
              <button type="button" className={styles.legendButton} aria-pressed={picked === row.key} onClick={() => onPick(picked === row.key ? '' : row.key)}>
                <LegendLabel row={row} /> <span className={styles.legendCount}>{row.count}</span>
              </button>
            ) : (
              <>
                <LegendLabel row={row} /> <span className={styles.legendCount}>{row.count}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function LegendLabel({row}: {row: BarRow}): ReactNode {
  if (row.cost) return <CostLabel cost={row.cost}>{row.label}</CostLabel>;
  return (
    <>
      <span className={styles.dot} data-hue={row.hue} aria-hidden="true" />
      <span lang={row.lang}>{row.label}</span>
    </>
  );
}

function GuideList({pages}: {pages: TeachingPage[]}): ReactNode {
  const item = (page: TeachingPage) => (
    <li key={page.permalink}>
      <Link to={page.permalink}>{page.title}</Link>
    </li>
  );
  const shown = foldAtLeast(pages.length, SHOWN, FOLD_PHONE.minHidden);
  return (
    <>
      <ul className={styles.sideList}>{pages.slice(0, shown).map(item)}</ul>
      {pages.length > shown ? (
        <ShowAll total={pages.length} one="guide" many="guides">
          <ul className={styles.sideList}>{pages.slice(shown).map(item)}</ul>
        </ShowAll>
      ) : null}
    </>
  );
}

/** What the cost bar counts (round 3): the organization's own listings —
 * its tools, its own learning and its ways in — and not the courses by
 * others about its tools, which the header's "to learn from" includes.
 * GitHub's bar totalled 60 beside a header that read 13 + 47 + 16 = 76. */
export function CostScope({data}: {data: EntityPageData}): ReactNode {
  const total = data.costCounts.reduce((sum, row) => sum + row.count, 0);
  const others = data.learn.others.length;
  if (!total) return null;
  return (
    <p className={styles.costScope} data-org-cost-scope="">
      Counts its {total} own {total === 1 ? 'listing' : 'listings'}
      {others ? `, not the ${others} by others about its tools` : ''}.
    </p>
  );
}

function Sidebar({data, filter}: {data: EntityPageData; filter: Filter}): ReactNode {
  const costId = useOldAnchor('entity-cost');
  const {named, rest} = learningLanguages(data);
  const langRows: BarRow[] = [
    ...named.map(([code, count], index) => ({key: code, label: LANGUAGE_NAMES[code] ?? code, count, hue: index, lang: code})),
    ...(rest.length ? [{key: 'other', label: `${rest.length} other languages`, count: rest.reduce((sum, [, count]) => sum + count, 0), hue: 5}] : []),
  ];
  // "Our guides that teach it" was mostly guides that only cite its
  // official site (refinement fix 6): the two kinds are now said apart.
  const about = data.teaching.filter((page) => page.signals.includes('links-to-this-entry'));
  const cite = data.teaching.filter((page) => !page.signals.includes('links-to-this-entry'));
  const reveal = () => {
    const list = document.getElementById('org-everything');
    if (list && list.getBoundingClientRect().top > window.innerHeight * 0.6) list.scrollIntoView({block: 'start'});
  };
  const pick = (next: Partial<Omit<Filter, 'enhanced' | 'set'>>) => {
    filter.set(next);
    reveal();
  };
  return (
    <aside className={styles.sidebar} aria-label={`About ${data.name}'s listings`}>
      <section className={styles.sideBlock} aria-labelledby={costId}>
        <h2 id={costId} className={styles.sideTitle}>
          What they cost
        </h2>
        <CountBar
          label={data.costCounts.map((row) => `${COST_WORDS[row.key] ?? row.key}: ${row.count}`).join(', ')}
          rows={data.costCounts.map((row) => ({key: row.key, label: COST_WORDS[row.key] ?? row.key, count: row.count, cost: row.key}))}
          picked={filter.enhanced ? filter.cost : undefined}
          onPick={filter.enhanced ? (key) => pick({cost: key}) : undefined}
        />
        <CostScope data={data} />
      </section>
      {named.length > 1 ? (
        <section className={styles.sideBlock} aria-labelledby="org-languages">
          <h2 id="org-languages" className={styles.sideTitle}>
            Its learning, by language
          </h2>
          <CountBar
            label={langRows.map((row) => `${typeof row.label === 'string' ? row.label : row.key}: ${row.count}`).join(', ')}
            rows={langRows}
            picked={filter.enhanced ? filter.lang : undefined}
            onPick={filter.enhanced ? (key) => pick({lang: key}) : undefined}
          />
        </section>
      ) : null}
      {data.people?.people.length ? (
        <section className={styles.sideBlock} aria-labelledby="org-people" data-org-people="">
          <h2 id="org-people" className={styles.sideTitle}>
            People who cover its tools <span className={styles.counter}>{data.people.count}</span>
          </h2>
          <PeopleIntro
            people={data.people.people}
            count={data.people.count}
            subject={`${data.name}'s tools`}
            more={
              <p className={styles.sideNote}>
                By tool, in People to follow:{' '}
                {data.people.byTool.map((row, index) => (
                  <span key={row.id}>
                    {index ? ' · ' : ''}
                    <Link to={row.href}>{row.name}</Link> {row.count}
                  </span>
                ))}
              </p>
            }
          />
        </section>
      ) : null}
      {about.length || cite.length ? (
        <section className={styles.sideBlock} aria-labelledby="org-guides">
          <h2 id="org-guides" className={styles.sideTitle}>
            In our guides
          </h2>
          {about.length ? (
            <>
              <h3 className={styles.sideSub}>
                Link to its tools and courses <span className={styles.counter}>{about.length}</span>
              </h3>
              <GuideList pages={about} />
            </>
          ) : null}
          {cite.length ? (
            <>
              <h3 className={styles.sideSub}>
                Cite its official site <span className={styles.counter}>{cite.length}</span>
              </h3>
              <GuideList pages={cite} />
            </>
          ) : null}
        </section>
      ) : null}
      <section className={styles.sideBlock} aria-labelledby="org-elsewhere">
        <h2 id="org-elsewhere" className={styles.sideTitle}>
          Other organizations
        </h2>
        <p className={styles.sideNote}>
          <Link to="/made-by">All companies &amp; organizations</Link> we list, each with what it offers a learner.
        </p>
      </section>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// The evidence behind the lists.

function AccessFacts({row}: {row: AccessRow}): ReactNode {
  if (row.facts.length > 0) {
    return (
      <ul>
        {row.facts.map((fact) => (
          <li key={`${row.id}-${fact.kind}`}>
            {fact.value} <a href={fact.url}>source</a> <time dateTime={fact.checked}>{fact.checked}</time>
          </li>
        ))}
      </ul>
    );
  }
  if (!row.access) return null;
  return (
    <ul>
      {row.access.region ? (
        <li>
          {row.access.region}
          {row.accessEvidenceUrl ? (
            <>
              {' '}
              <a href={row.accessEvidenceUrl}>source</a>
            </>
          ) : null}
        </li>
      ) : null}
      {row.access.account ? <li>{ACCOUNT_TEXT[row.access.account] ?? row.access.account}</li> : null}
      {row.access.deadline ? <li>Deadline: {row.access.deadline}</li> : null}
      {row.lastChecked ? (
        <li>
          <time dateTime={row.lastChecked}>{row.lastChecked}</time>
        </li>
      ) : null}
    </ul>
  );
}

function Fold({total, one, many, children}: {total: number; one: string; many: string; children: ReactNode}): ReactNode {
  // A short list shows whole (plugins/lib/fold-rule.js): "Show all 2
  // listings" is a click that saves two lines.
  if (total < FOLD_PHONE.minHidden) return <>{children}</>;
  return (
    <ShowAll total={total} one={one} many={many}>
      {children}
    </ShowAll>
  );
}

function Sources({data}: {data: EntityPageData}): ReactNode {
  const assembledId = useOldAnchor('entity-assembled');
  const comparisonsItem = (page: Comparison) => (
    <li key={page.permalink}>
      <Link to={page.permalink}>{page.title}</Link>
    </li>
  );
  const comparisonsShown = foldAtLeast(data.comparisons.length, SHOWN, FOLD_PHONE.minHidden);
  return (
    <section className={styles.sources} aria-labelledby="org-sources">
      <h2 id="org-sources" className={styles.listTitle}>
        Sources and checks
      </h2>
      <p className={styles.lead}>
        Where each listing&apos;s facts come from, so you can check what we say. Each date is the day we read the source.
      </p>
      <div className={styles.sourceGrid}>
        {data.accessRows.length > 0 ? (
          <div>
            <SectionHeading id="entity-access" as="h3" className={styles.subTitle}>
              Access and eligibility
            </SectionHeading>
            <p className={styles.sideNote}>Where it works, who can use it and how to sign up, in each one&apos;s own pages.</p>
            <Fold total={data.accessRows.length} one="listing" many="listings">
              <ul className={styles.factList}>
                {data.accessRows.map((row) => (
                  <li key={row.id}>
                    {row.permalink ? <Link to={row.permalink}>{row.name}</Link> : row.name}
                    <AccessFacts row={row} />
                  </li>
                ))}
              </ul>
            </Fold>
          </div>
        ) : null}
        {data.officialRows.length > 0 ? (
          <div>
            <SectionHeading id="entity-check" as="h3" className={styles.subTitle}>
              Check it yourself
            </SectionHeading>
            <p className={styles.sideNote}>Each listing&apos;s own official pages.</p>
            <Fold total={data.officialRows.length} one="listing" many="listings">
              <ul className={styles.factList}>
                {data.officialRows.map((row) => (
                  <li key={row.id}>
                    {row.name}
                    {': '}
                    {row.links.map((link, index) => (
                      <span key={`${row.id}-${link.kind}-${link.url}`}>
                        {index > 0 ? ', ' : null}
                        <a href={link.url}>{LINK_LABELS[link.kind] ?? link.kind}</a>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </Fold>
          </div>
        ) : null}
        {data.comparisons.length > 0 ? (
          <div>
            <SectionHeading id="entity-comparisons" as="h3" className={styles.subTitle}>
              Where it shows up in comparisons
            </SectionHeading>
            <ul className={styles.factList}>{data.comparisons.slice(0, comparisonsShown).map(comparisonsItem)}</ul>
            {data.comparisons.length > comparisonsShown ? (
              <ShowAll total={data.comparisons.length} one="comparison" many="comparisons">
                <ul className={styles.factList}>{data.comparisons.slice(comparisonsShown).map(comparisonsItem)}</ul>
              </ShowAll>
            ) : null}
          </div>
        ) : null}
      </div>
      <div id={assembledId}>
        <HowThisPageIsMade title="How this page was assembled">
          <ul className={styles.method}>
            <li>
              A tool, course or program is listed as {data.name}&apos;s own when its official site is one of{' '}
              {data.name}&apos;s web addresses, or when we checked it and added it by hand.
            </li>
            <li>
              Tools and Learn keep their kinds together, each starting with the Featured ones, then the widely used
              ones (a measured adoption figure, such as GitHub stars or published user numbers, with its source), then
              the ones we wrote a guide for, then the rest by name. The kinds follow the same order, by their best entry, and so does &ldquo;From
              others, about its tools&rdquo;. Nothing is ranked by size, and no place is paid for.
            </li>
            <li>
              Access lists open programs first: the ones open at any time, then the ones with a date
              {data.updated ? ` on or after ${data.updated}, our last data update,` : ''} soonest first. In each of
              these two parts, the ones marked &ldquo;Paid&rdquo; or &ldquo;Cost unknown&rdquo; come last. Then come
              the ones whose status we could not confirm. A program that was withdrawn, or whose date had passed by
              our last update, is under &ldquo;Closed or ended&rdquo;. Once a closing date has passed on your device,
              the page says &ldquo;Date passed&rdquo;.
            </li>
            <li>
              The &ldquo;Suggested starting point&rdquo; is a first step with {data.name}&apos;s material that our
              editors reviewed, with its caveat; it is not the organization&apos;s own advice. When our editors also
              recorded who it suits, that reason is printed after &ldquo;Recommended for&rdquo;, in their words; it
              says who it fits, not that it is best for everyone.
            </li>
            <li data-org-pin-method="">
              When the suggested starting point is a tool, &ldquo;Who can use&rdquo; it quotes the same lines from that tool
              guide&apos;s record as the tool&apos;s own page: the countries and the age its terms set.
            </li>
            <li>
              &ldquo;Also featured by our editors&rdquo;, under the suggested starting point, lists every entry our
              editors reviewed and featured, each with the reason they wrote (&ldquo;Recommended for&rdquo;): tools to
              try, things to learn and programs. Try is never marked &ldquo;Paid&rdquo;, and there is none when the
              suggested starting point is itself a tool. Programs are open ones; when some of them are free to take and their record lists no
              countries, only those. Within each kind, the ones we list for newcomers come first, then by name: an
              order, not a choice, and none is left out. When we featured none of a kind, there is none: we do not fill
              the place by popularity, size or adoption figures.
            </li>
            <li>
              Each row&apos;s sentence is its catalogue summary. The avatar is the owner logo our logo review
              recorded for {data.name}; a row shows a logo only when it is another publisher&apos;s.
            </li>
            <li>
              &ldquo;People who cover its tools&rdquo; are the people whose recorded public work covers one of these
              tools, as People to follow records it. Five are introduced: who made the tools, then Featured people
              and suggested starting points, then others; within each, one per language first and the latest
              dated work first. It is not a ranking.
            </li>
            <li>
              &ldquo;From others, about its tools&rdquo; lists courses and guides by other people whose record names
              one of {data.name}&apos;s tools as its subject.
            </li>
            {ASSEMBLY.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
            <li>
              <Link to="/docs/start-here/how-we-verify">How we verify what is here</Link>
            </li>
          </ul>
        </HowThisPageIsMade>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The page.

export function OrgAvatar({src, name, size = 'large'}: {src?: string; name: string; size?: 'large' | 'small'}): ReactNode {
  return (
    <span className={size === 'large' ? styles.avatar : styles.avatarSmall}>
      <MapPlate logo={src ?? null} name={name} pick />
    </span>
  );
}

export default function EntityPage({data}: {data: EntityPageData}): ReactNode {
  const title = `${data.name} — everything on this site`;
  const filter = useFilter();
  const whatId = useOldAnchor('entity-what');
  const counts = {
    tools: data.tools.reduce((sum, group) => sum + group.rows.length, 0),
    learn: data.learn.groups.reduce((sum, group) => sum + group.rows.length, 0) + data.learn.others.length,
    ways: data.waysIn.list.length,
  };
  return (
    <Layout
      title={title}
      description={
        data.summary ??
        `Everything we list from ${data.name}: tools, courses and programs, our guides, and official links we have checked.`
      }>
      <main className={styles.main}>
        {/* The site frame (round 3, convention 1): the page measure and the
            one gutter, so the kicker and the avatar start where every site
            page's title does (x=104 at 1440, 24 at 1024; they were at 152
            and 32 on Infima's 1200px container). */}
        <PageFrame className={styles.page}>
          <header className={styles.header}>
            <OrgAvatar src={data.avatar} name={data.name} />
            <div className={styles.headerText}>
              <Heading as="h1" className={styles.title}>
                {data.name}
              </Heading>
              {data.summary ? (
                <p id={whatId} className={styles.meaning}>
                  {data.summary}
                </p>
              ) : (
                <span id={whatId} />
              )}
              <ul className={styles.meta} aria-label="What we list">
                <li>
                  <Glyph name="repo" className={styles.glyph} />
                  <a href="#tools">
                    <strong>{counts.tools}</strong> {counts.tools === 1 ? 'tool' : 'tools'}
                  </a>
                </li>
                <li>
                  <Glyph name="cap" className={styles.glyph} />
                  <a href="#learn">
                    <strong>{counts.learn}</strong> to learn from
                  </a>
                </li>
                <li>
                  <Glyph name="key" className={styles.glyph} />
                  <a href="#ways-in">
                    <strong>{counts.ways}</strong> open {counts.ways === 1 ? 'program' : 'programs'}
                  </a>
                </li>
                {data.site ? (
                  <li>
                    <Glyph name="external" className={styles.glyph} />
                    <a href={data.site} data-entity-site="">
                      {data.site.replace(/^https:\/\//, '')}
                    </a>
                  </li>
                ) : null}
                {data.oldestCheck ? (
                  <li>
                    <Glyph name="calendar" className={styles.glyph} />
                    Oldest source check <time dateTime={data.oldestCheck}>{recordedDateText(data.oldestCheck)}</time>
                  </li>
                ) : null}
              </ul>
            </div>
          </header>
          <div className={styles.layout}>
            <div className={styles.content}>
              <Pinned data={data} />
              <Everything data={data} filter={filter} />
            </div>
            <Sidebar data={data} filter={filter} />
          </div>
          <Sources data={data} />
        </PageFrame>
      </main>
    </Layout>
  );
}
