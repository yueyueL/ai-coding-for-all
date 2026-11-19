/**
 * /explore/security — the security board.
 *
 * Renders the module plugins/lib/explore-security.js projects: one row per
 * habit of the handbook's security chapter, in the chapter's order, then
 * "Across every habit", each with a <dl> whose terms are the five columns.
 *
 * ONE DOM FOR EVERY WIDTH. Each row is a card: the habit's heading, then a
 * native <details> whose <summary> holds its key words and the columns that
 * hold something for it, by name (until 2026-10-17 it counted each column,
 * zeros included). The heading sits OUTSIDE the summary, so it stays
 * a heading in every browser's accessibility tree (WebKit, and so VoiceOver,
 * exposes a summary as a button and flattens what is in it), open or closed;
 * a CSS layer on the summary still makes the whole closed card the control.
 * On a phone the rows start closed, so the board is a short list of habits a
 * reader opens one at a time. From 900px they are open and line up as a
 * matrix under an aria-hidden column-header row: before hydration (and
 * without JavaScript) a CSS rule shows a closed row's content at that width;
 * after mount an effect opens the rows there instead and marks the board
 * enhanced, so the disclosure's state is true. The same effect opens the row
 * a #fragment names, or the row (and fold) around a group a pointer names,
 * on load and on every in-page jump. A pointer's address sits on the group
 * itself, inside the row's content, so a browser that reveals a closed
 * <details> around the fragment it scrolls to opens it without JavaScript.
 *
 * Everything printed is the module's, verbatim (src/components/Explore
 * explains why): no sorting, counting or measuring here, and every split —
 * which groups a cell shows, which entries a group names, the counts on a
 * row — was made by the projection. Labels come from the files that own
 * them (TRACK_LABELS, TOPIC_LABELS), never from the module.
 *
 * The page stays under 1,000 elements with the site chrome, so the markup is
 * lean on purpose: <dt>/<dd> pairs without wrappers, a group's entries as
 * links shown as list items rather than a second list, and a group's link
 * carrying its own count. (Under 900 until 2026-10-17, when each column's name
 * gained its drawing, in the column heads and the phone's labels, each empty
 * cell a link to suggest something, and each person a face: 945 measured at
 * 1440px, from 817.)
 */
import {useEffect, useRef, type ReactNode, type RefObject} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import EntryName from '@site/src/components/EntryName';
import {mapStatusText} from '@site/src/components/MapTile';
import {
  CostTag,
  CountLink,
  DeadlineNote,
  ExploreSection,
  HowThisPageIsMade,
  PeopleCountLink,
  PersonFace,
  ScriptNote,
  areaLabel,
  countOf,
  glossaryHref,
  formatCount,
  plural,
  type ExploreLinks,
  type Handoff,
} from '@site/src/components/Explore';
import {ExploreIcon} from '@site/src/components/Explore/icons';
import {PLATFORM_LABELS} from '@site/src/lib/peopleFilter';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import styles from './styles.module.css';

type Column = 'check' | 'evidence' | 'practise' | 'involved';

/** The columns after "Understand", in board order (COLUMNS in
 * plugins/lib/explore-security.js; the key `practise` is the code's, the
 * word a reader sees is "Practice"), with the words each is headed by. Each
 * wears its drawing (src/components/Explore/icons.tsx) beside its words. */
const COLUMNS: Array<{key: Column; label: string}> = [
  {key: 'check', label: 'Check or contain it'},
  {key: 'evidence', label: 'Evidence & standards'},
  {key: 'practise', label: 'Practice'},
  {key: 'involved', label: 'Get involved'},
];
const UNDERSTAND = 'Understand';
/** Where the rows open and line up as a matrix (styles.module.css). */
const WIDE_QUERY = '(min-width: 900px)';

interface Stub {
  id: string;
  name: string;
  href: string;
  /** As recorded; null prints "Cost unknown". */
  cost?: string | null;
  lifecycle?: string | null;
  lifecycleDate?: string;
  window?: 'standing' | 'dated' | 'other';
  access?: boolean;
}

interface LineWords {
  question?: string;
  track?: string | null;
  label?: string | null;
}

interface Piece extends LineWords {
  key: string;
  /** The group's address, when a pointer on the page lands on it. */
  anchor: string | null;
  line: string;
  scope: 'placed' | 'topic';
  share: boolean;
  count: number;
  entries: Stub[];
  more: Stub[];
  moreCount: number;
  /** A share's entries not named at this build: windows closing before
   * namedFrom, passed, or with no day (nameableAtBuild). */
  heldBack: number;
  handoff: {href: string; count: number; track?: string};
}

interface CellData {
  shown: Piece[];
  hidden: Piece[];
  hiddenCount: number;
}

interface Cells {
  cells: Record<Column, CellData>;
  columnCounts: Record<Column, number>;
  /** The columns that hold nothing for this row, in board order. */
  emptyColumns: Column[];
}

interface Pointer extends LineWords {
  line: string;
  /** The habit row that holds the group. */
  row: string;
  /** The group's address on this page (or the across row's heading). */
  target: string;
}

interface Habit extends Cells {
  id: string;
  heading: string;
  href: string;
  glossary: Array<{anchor: string; heading: string}>;
  rungs: Array<{number: number; lead: string}>;
  alsoSee: Array<Pointer & {column: Column; heading: string}>;
}

interface SecurityBoardData {
  topic: string;
  totals: {
    placed: number;
    retired: number;
    leftOff: number;
    landscape: {href: string; count: number};
  };
  /** The first day a named window may end on: the build's day + two weeks. */
  namedFrom: string;
  chapter: {href: string; title: string | null};
  route: {href: string; title: string | null; rungCount: number};
  filed: Pointer[];
  rows: Habit[];
  across: Cells & {id: string};
  leftOff: Array<{id: string; name: string; href: string; track: string | null}>;
  people: {
    picks: Array<{id: string; name: string; href: string; tier: string; reason: string | null; avatar: string | null; platform: string | null}>;
    all: Handoff;
  };
  exploreLinks: ExploreLinks;
}

function lineTitle(line: LineWords): string {
  if (line.question) return line.question;
  if (line.track) return TRACK_LABELS[line.track] ?? line.track;
  return line.label ?? '';
}

/** "A, B and C", with each item already rendered. */
function inWords(items: ReactNode[]): ReactNode[] {
  return items.map((item, index) => [index === 0 ? null : index === items.length - 1 ? ' and ' : ', ', item]);
}

/** An opportunity's window, in the words the maps use (a dated one through
 * DeadlineNote, which marks a passed date on the reader's clock after mount;
 * one with no closing date says so), and "check who can apply" when its card
 * records who may. Never that it is open for the reader: only the card can
 * say that. */
function Window({entry}: {entry: Stub}): ReactNode {
  if (!entry.window) return null;
  const access = entry.access ? 'check who can apply' : null;
  if (entry.window === 'dated') {
    return (
      <span className={styles.window}>
        <DeadlineNote lifecycle={entry.lifecycle ?? ''} lifecycleDate={entry.lifecycleDate ?? null} />
        {access ? ` · ${access}` : null}
      </span>
    );
  }
  const status =
    entry.window === 'standing'
      ? 'No closing date'
      : mapStatusText({pillar: 'opportunities', lifecycle: entry.lifecycle ?? null});
  if (!status && !access) return null;
  return <span className={styles.window}>{status && access ? `${status} · ${access}` : (status ?? access)}</span>;
}

/** Each named row: its link, its cost as recorded (the CostTag every guide
 * prints), and an opportunity's window. */
function EntryLinks({entries}: {entries: Stub[]}): ReactNode {
  return entries.map((entry) => (
    <span key={entry.id} className={styles.entry}>
      <Link to={entry.href} className={styles.entryLink}>
        <EntryName name={entry.name} id={entry.id} />
      </Link>{' '}
      <CostTag cost={entry.cost} />
      <Window entry={entry} />
    </span>
  ));
}

/** One group of a cell: a link to its heading on its shelf page, with that
 * heading's own count ("Check the packages you depend on — 13"), then its
 * entries for this habit — the first three of a whole group (the link opens
 * the rest), or every one of a share, three and then the rest behind a
 * disclosure — each only when the page may name it at build. A share says how
 * many dated windows it leaves to the group's page: ones closing before
 * `namedFrom`, or already closed, which a reader without JavaScript would
 * otherwise see listed after the date. */
function PieceView({piece, namedFrom}: {piece: Piece; namedFrom: string}): ReactNode {
  // Only a group a pointer lands on has an address (collected, so the build
  // fails on a pointer to an address the page does not render).
  const brokenLinks = useBrokenLinks();
  if (piece.anchor) brokenLinks.collectAnchor(piece.anchor);
  return (
    <li className={styles.piece} id={piece.anchor ?? undefined}>
      <Link to={piece.handoff.href} className={styles.groupLink} data-explore-count={piece.handoff.count}>
        {lineTitle(piece)} — {formatCount(piece.handoff.count)}
      </Link>
      <div className={styles.names}>
        <EntryLinks entries={piece.entries} />
      </div>
      {piece.moreCount > 0 ? (
        <details className={styles.moreNames}>
          <summary>{formatCount(piece.moreCount)} more</summary>
          <EntryLinks entries={piece.more} />
        </details>
      ) : null}
      {piece.heldBack > 0 ? (
        <p className={styles.heldBack}>
          {formatCount(piece.heldBack)} more, closing before {namedFrom} or already closed,{' '}
          {plural(piece.heldBack, 'is', 'are')} on the group&rsquo;s page.
        </p>
      ) : null}
    </li>
  );
}

/** A cell's groups: the first ones open, the rest behind a disclosure (the
 * module made the split). */
function CellPieces({cell, namedFrom}: {cell: CellData; namedFrom: string}): ReactNode {
  return (
    <>
      <ul className={styles.pieces}>
        {cell.shown.map((piece) => (
          <PieceView key={piece.key} piece={piece} namedFrom={namedFrom} />
        ))}
      </ul>
      {cell.hiddenCount > 0 ? (
        <details className={styles.moreGroups}>
          <summary>
            {formatCount(cell.hiddenCount)} more {plural(cell.hiddenCount, 'group', 'groups')}
          </summary>
          <ul className={styles.pieces}>
            {cell.hidden.map((piece) => (
              <PieceView key={piece.key} piece={piece} namedFrom={namedFrom} />
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

/** What a closed row says it holds: the columns with something in them, by
 * name ("Check or contain it · Practice"). Until 2026-10-17 it counted each
 * column ("Check 2 · Evidence 0 · Practise 1 · Get involved 0"), and a
 * phone reader met a row of zeros before any habit. */
function holdsLine(row: Cells, columns: typeof COLUMNS): string {
  return columns
    .filter((column) => !row.emptyColumns.includes(column.key))
    .map((column) => column.label)
    .join(' · ');
}

/** What a column with no groups for a row says (2026-11-11): a quiet dash
 * in the matrix, heard as "Nothing here yet"; the one invitation to fill a
 * gap is the board's foot, not a link in every empty cell. */
const NONE_YET = 'Nothing here yet';
const SUGGEST = '/docs/help/suggest-a-resource';

function NoneYet({text}: {text?: string}): ReactNode {
  if (text) return <span className={styles.none}>{text}</span>;
  return (
    <span className={styles.none} data-none-yet="">
      <span aria-hidden="true">—</span>
      <span className={styles.srOnly}>{NONE_YET}</span>
    </span>
  );
}

/** A column's name with its drawing, decorative beside the words. */
function ColumnName({column}: {column: (typeof COLUMNS)[number]}): ReactNode {
  return (
    <>
      <ExploreIcon name={column.key} size={16} className={styles.colIcon} />
      {column.label}
    </>
  );
}

/**
 * One row of the board: its heading, then a disclosure holding the cells.
 * `understand` is the first cell (the chapter section, key words and rungs,
 * or the across row's own sentence); `special` is what an empty column says
 * instead of NONE_YET (the across row's check column); `extra` adds to a
 * column (the "Also see" pointers). `shaded` alternates the matrix's rows.
 *
 * The heading is outside the <summary> (see the top of this file) and
 * carries the row's address — the chapter's own slug for the section, so the
 * chapter links here by the same fragment. A plain h3, not @theme/Heading,
 * whose hash link would be a tab stop with no visible text. The summary's
 * name is the heading and its own line, so a list of the page's buttons
 * still names each habit.
 *
 * A column that holds nothing for the row says so in its cell on a wide
 * screen, where the matrix has a cell for it; on a phone those cells fold
 * into one last pair for the row (emptyNote: "none on the map yet", then the
 * columns), so the empty columns cost one label and one line, not a label and
 * a line each. A column with a pointer in it is never folded.
 */
function BoardRow({
  id,
  heading,
  terms,
  row,
  columns,
  understand,
  special,
  extra,
  shaded,
  namedFrom,
}: {
  id: string;
  heading: string;
  terms: string | null;
  row: Cells;
  columns: typeof COLUMNS;
  understand: ReactNode;
  special?: Partial<Record<Column, string>>;
  extra?: (column: Column) => ReactNode;
  shaded: boolean;
  namedFrom: string;
}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  const summaryId = `${id}-summary`;
  const extras = Object.fromEntries(COLUMNS.map((column) => [column.key, extra?.(column.key) ?? null])) as Record<
    Column,
    ReactNode
  >;
  const saidOnce = new Set(row.emptyColumns.filter((column) => !special?.[column] && !extras[column]));
  const folded = COLUMNS.filter((column) => saidOnce.has(column.key));
  return (
    <div className={`${styles.habit}${shaded ? ` ${styles.shaded}` : ''}`} data-habit={id}>
      <h3 className={styles.habitHeading} id={id}>
        {heading}
      </h3>
      <details className={styles.habitBody}>
        <summary className={styles.summary} id={summaryId} aria-labelledby={`${id} ${summaryId}`}>
          {terms ? <span className={styles.summaryTerms}>{terms}</span> : null}
          <span className={styles.summaryHolds}>{holdsLine(row, columns)}</span>
        </summary>
        <dl className={styles.cells}>
          <dt className={styles.cellLabel}>{UNDERSTAND}</dt>
          <dd className={`${styles.cellBody} ${styles.understand}`}>{understand}</dd>
          {COLUMNS.map((column) => {
            const cell = row.cells[column.key];
            const none = cell.shown.length === 0;
            const fold = saidOnce.has(column.key) ? ` ${styles.saidOnce}` : '';
            return [
              <dt key={`${column.key}-t`} className={`${styles.cellLabel}${fold}`}>
                <ColumnName column={column} />
              </dt>,
              <dd key={`${column.key}-d`} className={`${styles.cellBody}${fold}${none ? ` ${styles.emptyCell}` : ''}`}>
                {none ? <NoneYet text={special?.[column.key]} /> : <CellPieces cell={cell} namedFrom={namedFrom} />}
                {extras[column.key]}
              </dd>,
            ];
          })}
          {folded.length > 0
            ? [
                <dt key="none-t" className={`${styles.cellLabel} ${styles.emptyNote}`}>
                  {NONE_YET}
                </dt>,
                <dd key="none-d" className={`${styles.cellBody} ${styles.emptyNote}`} data-empty-note="">
                  {inWords(folded.map((column) => column.label))}.
                </dd>,
              ]
            : null}
        </dl>
      </details>
    </div>
  );
}

function HabitRow({habit, data, shaded}: {habit: Habit; data: SecurityBoardData; shaded: boolean}): ReactNode {
  return (
    <BoardRow
      id={habit.id}
      heading={habit.heading}
      terms={habit.glossary.map((term) => term.heading).join(' · ') || null}
      row={habit}
      columns={COLUMNS}
      shaded={shaded}
      namedFrom={data.namedFrom}
      understand={
        <>
          <Link to={habit.href} className={styles.read}>
            Read the section
          </Link>
          {habit.glossary.map((term) => (
            <Link key={term.anchor} to={glossaryHref(data.exploreLinks, term.anchor)} className={styles.term}>
              {term.heading}
            </Link>
          ))}
          {habit.rungs.map((rung) => (
            <Link key={rung.number} to={data.route.href} className={styles.rung}>
              Step {rung.number} of {data.route.rungCount}: {rung.lead}
            </Link>
          ))}
        </>
      }
      extra={(column) => {
        const pointers = habit.alsoSee.filter((pointer) => pointer.column === column);
        if (pointers.length === 0) return null;
        return (
          <p className={styles.alsoSee}>
            Also see{' '}
            {inWords(
              pointers.map((pointer) => (
                <Link key={pointer.line} to={pointer.target}>
                  {lineTitle(pointer)}
                </Link>
              )),
            )}{' '}
            under &ldquo;{pointers[0]!.heading}&rdquo;.
          </p>
        );
      }}
    />
  );
}

/**
 * Opens the rows where the board is a matrix (and closes them where it is a
 * list, when the width changes), and opens what a #fragment names — a row
 * (its address is its heading, beside its disclosure) or a group a pointer
 * lands on (inside a row, perhaps behind "more groups") — on load and on
 * every in-page jump. A browser that already revealed a closed group for the
 * fragment (Chromium does, with or without this) has scrolled to it; one
 * that did not is scrolled to it once it is open. Marks the board enhanced,
 * which retires the CSS that shows a closed row's content on a wide screen
 * before this runs.
 */
function useRowDisclosure(board: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const element = board.current;
    if (!element) return undefined;
    const rows = Array.from(element.querySelectorAll<HTMLDetailsElement>(':scope > [data-habit] > details'));
    const wide = window.matchMedia(WIDE_QUERY);
    const openNamed = () => {
      let id = '';
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      const target = id ? document.getElementById(id) : null;
      if (!target || !element.contains(target)) return;
      const folds: HTMLDetailsElement[] = [];
      const row = target.closest('[data-habit]')?.querySelector<HTMLDetailsElement>(':scope > details');
      if (row) folds.push(row);
      for (let node = target.parentElement; node && node !== element; node = node.parentElement) {
        if (node instanceof HTMLDetailsElement && node !== row) folds.push(node);
      }
      const hidden = folds.some((fold) => !fold.open && fold.contains(target));
      for (const fold of folds) fold.open = true;
      if (hidden) target.scrollIntoView({block: 'start'});
    };
    const fit = () => {
      for (const row of rows) row.open = wide.matches;
      openNamed();
    };
    fit();
    element.dataset.enhanced = 'true';
    wide.addEventListener('change', fit);
    window.addEventListener('hashchange', openNamed);
    return () => {
      wide.removeEventListener('change', fit);
      window.removeEventListener('hashchange', openNamed);
    };
  }, [board]);
}

function Board({data}: {data: SecurityBoardData}): ReactNode {
  const board = useRef<HTMLDivElement>(null);
  useRowDisclosure(board);
  const acrossColumns = COLUMNS.filter((column) => column.key !== 'check');
  return (
    <div className={styles.board} ref={board}>
      <div className={styles.colHeads} aria-hidden="true">
        {COLUMNS.map((column) => (
          <span key={column.key} className={styles.colHead}>
            <ColumnName column={column} />
          </span>
        ))}
      </div>
      {data.rows.map((habit, index) => (
        <HabitRow key={habit.id} habit={habit} data={data} shaded={index % 2 === 1} />
      ))}
      <BoardRow
        id={data.across.id}
        heading="Across every habit"
        terms={null}
        row={data.across}
        columns={acrossColumns}
        shaded={data.rows.length % 2 === 1}
        namedFrom={data.namedFrom}
        understand={
          <span className={styles.acrossNote}>
            Tools, studies and programs that help with every habit above, not just one.
          </span>
        }
        special={{check: 'Every tool sits in one of the habits above.'}}
      />
      <p className={styles.boardFoot} data-board-foot="">
        Know a resource that fits a gap? <Link to={SUGGEST}>Suggest a resource</Link>
      </p>
    </div>
  );
}

function People({data}: {data: SecurityBoardData}): ReactNode {
  return (
    <ExploreSection id="who-to-start-with" title="People to follow">
      <ul className={styles.peopleList}>
        {data.people.picks.map((person) => (
          <li key={person.id} className={styles.person}>
            <PersonFace id={person.id} name={person.name} avatar={person.avatar} size={40} />
            <span className={styles.personText}>
              <span className={styles.personHead}>
                <Link to={person.href} className={styles.personName}>
                  {person.name}
                </Link>
                {person.platform ? <span className={styles.platform}>{PLATFORM_LABELS[person.platform] ?? person.platform}</span> : null}
              </span>
              {person.reason ? (
                <span className={styles.personReason}>
                  {person.tier === 'recommended' ? <strong>Recommended for: </strong> : null}
                  {person.reason}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.peopleAll}>
        <PeopleCountLink topic={data.topic} handoff={data.people.all} />
      </p>
    </ExploreSection>
  );
}

export default function ExploreSecurity({data}: {data: SecurityBoardData}): ReactNode {
  const chapter = data.chapter.title ?? 'the security chapter';
  const discoveryHref = `/explore?node=${encodeURIComponent(`topic:${data.topic}`)}#discovery`;
  return (
    <Layout
      title="Security board"
      description={`The tool, the test, the standard, the lab and the funding for each habit of ${chapter}, side by side.`}>
      <main className={styles.main}>
        <header className={styles.hero}>
          <div className={`container ${styles.inner}`}>
            <p className={styles.eyebrow}>
              <Link to={data.exploreLinks.outline}>Explore the field</Link> · Security board
            </p>
            <Heading as="h1" className={styles.title}>
              Security, habit by habit
            </Heading>
            <p className={styles.lede}>
              <strong>New to this?</strong> If you use any AI coding tool, these habits apply from your first session,
              and none of them needs a security background. <Link to={data.chapter.href}>{chapter}</Link> explains each
              one; beside it here are the tools that check it, the evidence and standards, a place to practice and a
              way to get involved.
            </p>
            <p className={styles.heroLinks}>
              <Link to={data.route.href} className={styles.routeLink}>
                Prefer one step at a time? {data.route.title}, in {countOf(data.route.rungCount, 'step', 'steps')}
                <span aria-hidden="true"> →</span>
              </Link>
              <CountLink
                to={data.totals.landscape.href}
                count={data.totals.landscape.count}
                prefix="All"
                label={`${plural(data.totals.landscape.count, 'tool, course or program', 'tools, courses and programs')} on ${areaLabel(data.topic)}, on the Landscape`}
              />
            </p>
            <Link to={discoveryHref} className={styles.discoveryLink} aria-label={`Explore connections around ${areaLabel(data.topic)}`}>
              <span className={styles.discoveryTitle}>
                Explore connections <span aria-hidden="true">→</span>
              </span>
              <span className={styles.discoveryHint}>Follow security topics into tools, learning and opportunities.</span>
            </Link>
            <ScriptNote />
          </div>
        </header>

        <div className={`container ${styles.inner}`}>
          <ExploreSection id="the-habits" title="The habits">
            <p className={styles.sectionLede}>
              One row per habit, in the chapter&rsquo;s order. Using a chat assistant, an editor or a coding agent? The
              protections for those are under{' '}
              {inWords(
                data.filed.map((pointer) => (
                  <Link key={pointer.line} to={pointer.target}>
                    &ldquo;{lineTitle(pointer)}&rdquo;
                  </Link>
                )),
              )}
              .
            </p>
            <nav className={styles.jump} aria-label="Habits on this board">
              {data.rows.map((habit) => (
                <Link key={habit.id} to={`#${habit.id}`}>
                  {habit.heading}
                  {habit.glossary.length > 0 ? (
                    <span className={styles.jumpTerms}>{habit.glossary.map((term) => term.heading).join(' · ')}</span>
                  ) : null}
                </Link>
              ))}
              <Link to={`#${data.across.id}`}>
                Across every habit
                <span className={styles.jumpTerms}>What helps with every habit</span>
              </Link>
            </nav>
            <Board data={data} />
          </ExploreSection>

          <People data={data} />

          <p className={styles.keepExploring}>
            <Link to={discoveryHref}>
              Keep exploring {areaLabel(data.topic)} <span aria-hidden="true">→</span>
            </Link>
          </p>

          <HowThisPageIsMade>
            <ul className={styles.method}>
              <li>
                Something is on this board when we place it on one of our security shelves or tracks, whatever its
                topics: {countOf(data.totals.placed, 'tool, study or program is', 'tools, studies and programs are')} placed there. Some
                of them do not carry the security topic, which is why the Landscape&rsquo;s topic filter alone misses
                them.
                {data.totals.retired > 0 ? ' A retired one stays listed on its shelf page only.' : null}
              </li>
              {data.leftOff.length > 0 ? (
                <li>
                  Left off, because their own area (the first of their topics) is another one:{' '}
                  {inWords(
                    data.leftOff.map((entry) => (
                      <Link key={entry.id} to={entry.href}>
                        <EntryName name={entry.name} id={entry.id} />
                      </Link>
                    )),
                  )}
                  .
                </li>
              ) : null}
              <li>
                Where one group serves several habits, its tools are split by what their own name and one-line summary
                say, and a person read every split. What no habit&rsquo;s words claim sits under Across every habit.
              </li>
              <li>
                Studies, incident reports and grants from other shelves appear where a habit names them, when security
                is their own area. One that lists security only among its later topics does not.
              </li>
              <li>
                The number in a group&rsquo;s link is that group&rsquo;s count on its shelf page, so it can be
                larger than what the cell names.
              </li>
              <li>
                An opportunity that closes on a date is named only when that date is at least two weeks after this page
                was built ({data.namedFrom} or later): one closing sooner, or already closed, stays in its group&rsquo;s
                count and on the group&rsquo;s page, and a cell that lists a group&rsquo;s names says how many it
                leaves there. A date on an opportunity is marked on your own clock once it has passed. &ldquo;Check who
                can apply&rdquo; means its card records who may; read it before you apply.
              </li>
            </ul>
          </HowThisPageIsMade>
        </div>
      </main>
    </Layout>
  );
}
