/**
 * The generated parts of /docs/opportunities (docs/opportunities/index.md).
 *
 * The page keeps its own Markdown headings, because the table of contents,
 * the short-answer gate and the anchors other pages link to all read them.
 * Under them, these components render what plugins/lib/opportunities-overview.js
 * projected from the Opportunity Navigator's rows: the short answer's picks,
 * one link each to the Navigator's two questions and to Closing soon with the
 * counts said once, and every shelf. The page imports the projection once
 * (@generated/pillar-overviews/default/opportunities-overview.json) and passes
 * it to each component as `data`; nothing here imports a catalogue module.
 *
 * WHY. The page used to type all of this by hand, and then (until
 * 2026-11-11) retold the Navigator's "Who are you?", "What do you need?" and
 * Closing soon in full; the pages one click away answer those better.
 *
 * WITHOUT JAVASCRIPT every section is in the server HTML, and nothing here
 * reads a clock. The Navigator's filters do need JavaScript, which
 * NavigatorNote says once.
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Heading from '@theme/Heading';
import EntryName from '@site/src/components/EntryName';
import {MapPlate} from '@site/src/components/MapTile';
import {CountLink, HowThisPageIsMade, LanguageTag, formatCount, plural} from '@site/src/components/Explore';
import CostLabel from '@site/src/components/CostLabel';
import {recordedDateText} from '@site/plugins/lib/window-dates';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import styles from './styles.module.css';

/** A row's cost as the site's one cost label (round 2, convention 5): the
 * word in body ink after a dot coloured by class, as the organization pages
 * and the entry pages print it — it was a green filled pill here. */
function CostTag({cost}: {cost: string | null | undefined}): ReactNode {
  return <CostLabel cost={cost} className={styles.cost} />;
}

/** One route the page names: a Navigator row, with its words built at build. */
export interface OverviewRoute {
  name: string;
  /** Its own page, or its card on its shelf's page (#shelf-entry-<id>). */
  href: string;
  id: string;
  logo?: string;
  /** Its shelf, for the icon drawn when it has no logo. */
  shelf?: string | null;
  cost: string;
  /** Who can apply, a few words each ("For students", "Only in: Kenya"). */
  who: string[];
  /** Set only for a dated route: cohort or deadline, and its day. */
  lifecycle?: string;
  lifecycleDate?: string;
  /** Its languages, when one is not English. */
  langs?: string[];
  /** On a short-answer pick only: the answer to "What do you need?" it is
   * the Opportunity Navigator's first Featured row for. */
  need?: string;
  /** On a short-answer pick only: our editors' "Recommended for", quoted. */
  reason?: string;
  /** On a short-answer pick only: the day that judgement was last made. */
  reviewed?: string;
  /** On a short-answer pick only: the groups its record names ("educators"). */
  groups?: string[];
  /** On a short-answer pick only: its record's who-and-where sentence. */
  where?: string;
}

export interface OverviewShelf {
  label: string;
  count: number;
  href?: string;
}

export interface OverviewGroup {
  key: string;
  label: string;
  description?: string;
  /** The id this group's heading had when the page typed it. */
  anchor: string;
  shelves: string[];
}

export interface OpportunitiesOverviewData {
  /** The data's newest date, "our last update", in words. */
  updatedWords?: string;
  /** Routes open to anyone that start any time, in the Navigator. */
  startNowCount: number;
  /** Every offer the Navigator lists (free or low-cost, access checked). */
  offersTotal: number;
  /** Every live row on the Landscape's Opportunities pillar. */
  listedTotal: number;
  routes: OverviewRoute[];
  start: number[];
  shelves: Record<string, OverviewShelf>;
  groups: OverviewGroup[];
}

type DataProps = {data: OpportunitiesOverviewData};

const NAVIGATOR = '/opportunity-navigator';

/**
 * The Navigator's own words for each answer to "What do you need?"
 * (NEED_OPTION_TEXT in src/pages/opportunity-navigator.tsx; change the two
 * together), so a short-answer pick names the answer it leads there.
 */
const NEED_QUESTIONS: Record<string, string> = {
  build: 'Use or run an AI model, or host code (APIs, computing, hosting)',
  tools: 'A free AI coding tool, plan or sandbox',
  learn: 'Learn or join free training',
  students: 'Offers for students and teachers',
  credits: 'Credits for my startup, lab or nonprofit',
  money: 'Money: grants and scholarships',
  experience: 'Experience: internships, fellowships, hackathons, mentoring',
  people: 'Meet people or join a community',
};

function Arrow(): ReactNode {
  return <span aria-hidden="true"> →</span>;
}

/** The first non-English language, for the name's own language marking. */
function contentLanguage(codes: readonly string[] | undefined): string | undefined {
  return codes?.find((code) => code.split('-')[0] !== 'en');
}

/**
 * One suggested starting point in the short answer, in the words the
 * Opportunity Navigator gives it (convention 9): "Suggested starting point
 * for “<the answer>”" (CHANGED 2026-10-31, terms round: it said "Our
 * editors’ pick for …"; a recommendation made for one need is a suggested
 * starting point in the owner's words) — the answer to "What do you need?"
 * it is the Navigator's first Featured row for, in the Navigator's words —
 * its name and cost, "Recommended for:"
 * quoted from its record, the day that was last judged on its own line, then
 * who can apply and where, as the Navigator's rows say it — the groups when
 * the record names some, then its sentence. Every value was written at
 * build; the date's words are a pure string function.
 */
function PickRow({route}: {route: OverviewRoute}): ReactNode {
  const groups = route.groups ?? [];
  const question = route.need ? NEED_QUESTIONS[route.need] : undefined;
  return (
    <li className={styles.named} data-start-pick="" data-start-need={route.need}>
      <MapPlate logo={route.logo} name={route.name} glyph={glyphForShelf(route.shelf)} />
      <span className={styles.pickText}>
        <span className={styles.pickKicker}>
          {question ? <>Suggested starting point for “{question}”</> : 'Suggested starting point'}
        </span>
        <span className={styles.nameLine}>
          <Link to={route.href} className={styles.namedLink}>
            <EntryName name={route.name} id={route.id} contentLanguage={contentLanguage(route.langs)} />
          </Link>
          <span className={styles.tags}>
            <CostTag cost={route.cost} />
            <LanguageTag codes={route.langs} />
          </span>
        </span>
        {route.reason ? (
          <span className={styles.pickReason} data-start-reason="">
            <strong>Recommended for:</strong> {route.reason}
          </span>
        ) : null}
        {/* Its own line: run on after the quotation it read as part of it
            (round 3 critique, fix 8). */}
        {route.reason && route.reviewed ? (
          <span className={styles.pickReviewed} data-start-reviewed="">
            Reviewed <time dateTime={route.reviewed}>{recordedDateText(route.reviewed)}</time>
          </span>
        ) : null}
        {groups.length > 0 ? (
          <span className={styles.pickWho}>
            <strong>Who can apply:</strong> {groups.join(', ')}
            {route.where ? <span className={styles.pickWhere}>{route.where}</span> : null}
          </span>
        ) : route.where ? (
          <span className={styles.pickWho} data-who-where="">
            <strong>Who and where:</strong> {route.where}
          </span>
        ) : null}
      </span>
    </li>
  );
}

/**
 * Under "Short answer": for each answer to the Navigator's "What do you
 * need?", in its order, the Navigator's first Featured row for it when
 * that pick is open any time and free (suggestedStarts,
 * plugins/lib/navigator-need.js, the Navigator's own function), each under
 * the answer it leads. Each says who it is for and where, so none is offered
 * as right for everyone.
 *
 * Then, apart from them, the Navigator's routes for anyone that start any
 * time. Directly under the picks, "All 96 routes open to anyone…" read as
 * these and more, and most of the picks are not among them (round 3
 * critique, fix 4): a rule and "Or browse" set it apart, and "for anyone, no
 * status needed" is the Navigator's own answer to "Who are you?", not a
 * promise about countries.
 */
export function StartNow({data}: DataProps): ReactNode {
  return (
    <div className={styles.overview}>
      {data.start.length > 0 ? (
        <ul className={`${styles.namedList} ${styles.pickList}`}>
          {data.start.map((position) => (
            <PickRow key={data.routes[position]!.href} route={data.routes[position]!} />
          ))}
        </ul>
      ) : null}
      <p className={`${styles.allLine} ${styles.allApart}`} data-start-browse="">
        <CountLink
          to={`${NAVIGATOR}/for/anyone?status=start-now`}
          count={data.startNowCount}
          prefix="Or browse the Navigator’s"
          label={`${plural(data.startNowCount, 'route', 'routes')} for anyone, no status needed, that start any time`}
        />
      </p>
    </div>
  );
}

/** Shelves as one link each: the shelf's name, then how many its page lists. */
function ShelfLinks({data, keys}: DataProps & {keys: string[]}): ReactNode {
  const shelves = keys.filter((key) => data.shelves[key]?.href);
  return (
    <ul className={styles.jobList}>
      {shelves.map((key) => {
        const shelf = data.shelves[key]!;
        return (
          <li key={key}>
            <Link to={shelf.href!} className={styles.jobLink}>
              <span className={styles.jobName}>{shelf.label}</span>{' '}
              <span className={styles.jobCount}>{formatCount(shelf.count)}</span>
              <Arrow />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Under "Every shelf": the map's groups of Opportunities shelves, each with
 * its own description, and every shelf in it with how many its page lists.
 * A group's heading keeps the id it had when the page typed it, so an old
 * link to it still lands here.
 */
export function EveryShelf({data}: DataProps): ReactNode {
  return (
    <div className={styles.overview}>
      {data.groups.map((group) => (
        <div key={group.key} className={styles.shelfGroup}>
          <Heading as="h3" id={group.anchor}>
            {group.label}
          </Heading>
          {group.description ? <p className={styles.groupDescription}>{group.description}</p> : null}
          <ShelfLinks data={data} keys={group.shelves} />
        </div>
      ))}
    </div>
  );
}

/**
 * Said once, near the first link into the Navigator: without JavaScript the
 * Navigator cannot read the answer in its address, so it opens unfiltered.
 */
export function NavigatorNote(): ReactNode {
  return (
    <noscript>
      <p className={styles.scriptNote}>
        The links into the Opportunity Navigator need JavaScript to apply their filter. Without it the Navigator opens
        its full list, so its count will not match. Every other link on this page works either way.
      </p>
    </noscript>
  );
}

/**
 * "Find your way in" (whole-site round, 2026-11-11): one link each to the
 * Opportunities' three ways of looking — who you are and what you need, both
 * the Opportunity Navigator's, and the dated windows — and the counts said
 * once. The page used to retell "Who are you?" (13 answers with their
 * routes), "What do you need?" and "Closing soon" in prose, 10,000px that the
 * pages one click away show better and keep current.
 */
export function FindYourWay({data}: DataProps): ReactNode {
  const ways = [
    {
      key: 'who',
      to: NAVIGATOR,
      title: 'Who are you?',
      text: 'Students, teachers, researchers, open-source maintainers, startups, nonprofits and more: each group has a page of what it can get, and how to claim it.',
    },
    {
      key: 'need',
      to: `${NAVIGATOR}#oppnav-needs`,
      title: 'What do you need?',
      text: 'Model and cloud access, tool plans, training, credits, money, experience and communities, across every group.',
    },
    {key: 'dates', to: '/closing-soon', title: 'Closing soon', text: 'Every deadline and start date on the Landscape, soonest first, week by week.'},
  ];
  return (
    <div className={styles.overview}>
      <ul className={styles.ways} role="list" data-find-ways="">
        {ways.map((way) => (
          <li key={way.key} data-way={way.key}>
            <Link to={way.to} className={styles.wayLink}>
              {way.title}
              <Arrow />
            </Link>
            <span className={styles.wayText}>{way.text}</span>
          </li>
        ))}
      </ul>
      <p className={styles.allLine} data-offer-counts="">
        {formatCount(data.offersTotal)} free or low-cost of {formatCount(data.listedTotal)} listed. The Navigator lists
        the ones whose access we have checked; the{' '}
        <Link to="/landscape#opportunities">Landscape</Link> lists them all, paid and unsettled ones included.
      </p>
    </div>
  );
}

/**
 * Every rule this page's lists follow, in one place, at the end. Each
 * sentence must stay true of what the page renders.
 */
export function HowWeChose({data}: DataProps): ReactNode {
  return (
    <HowThisPageIsMade>
      <ul className={styles.method}>
        <li>
          The short answer names our editors&apos; picks: for each answer to the Navigator&apos;s “What do you need?”,
          in its order, the Navigator&apos;s first editors&apos; pick for that answer, when that pick is open any time
          and free; four at most. An answer whose first pick is not, or that has no editors&apos; pick, is left out
          rather than given a later one, so this page and the Navigator agree on what comes first. Each pick names
          its answer. How those picks are chosen is in{' '}
          <Link to="/docs/start-here/how-we-verify#navigator-starts">How the Navigators suggest a start</Link>. Each
          says who it is for in its record&apos;s words. A pick is not required to be open everywhere: its “Who and
          where” says where it is.
        </li>
        <li>
          The counts are read from the data when the page is built
          {data.updatedWords ? `, as of our last update on ${data.updatedWords}` : ''}. “Free or low-cost” is every
          route the Opportunity Navigator lists: the ones with a free or low-cost way in whose access we have checked.
          “Listed” is every Opportunities entry on the Landscape, withdrawn ones left out. A shelf&apos;s number is how
          many entries its page lists. A number is coverage, not a verdict on quality, and nothing here is ranked by
          size or popularity.
        </li>
      </ul>
    </HowThisPageIsMade>
  );
}
