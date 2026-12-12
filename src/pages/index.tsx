import type {ReactNode} from 'react';
import {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Comic from '@site/src/components/Comic';
import Icon, {type IconName} from '@site/src/components/Icon';
import MaterialSearch from '@site/src/components/MaterialSearch';
import TrailingArrow from '@site/src/components/TrailingArrow';
import HubPulse from '@site/src/components/HubPulse';
import {STARTING_POINT_SCENES, type StartingPointScene} from '@site/src/lib/atlasNavigator';
import guidedPathData from '@site/src/data/guidedPath.json';
import {PILLAR_WORDS} from '@site/src/data/pillarWords';
import {firstSearchText, loadSearchSizes} from '@site/src/lib/searchDownloadSize';
import rawLandscapeSummary from '@generated/materials-index/default/landscape-summary.json';
import startWords from '@generated/explore-pages/default/home-start-words.json';
import topicResourceCounts from '@site/src/data/topicResourceCounts.json';
import styles from './index.module.css';

/**
 * The homepage: the catalogue's front desk (2026-11-11).
 *
 * In order: what is here (words you recognise), find it (search), browse it
 * (an index by subject), I'm new, take me (the guided path), what changed
 * (dated names).
 *
 *   1. Hero            the title, the guided-path link, search; beside them
 *                      the words Explore's cloud opens with
 *   2. Browse the      one box, four columns: Tools, Learning, Opportunities,
 *      catalogue       People & communities — each with its Featured logos
 *                      and the catalogue's own groups, counted
 *   3. New here?       the default door (the free guided path) and the seven
 *                      situations, then the questions a newcomer has first
 *   4. What's new      five recent additions and the next three deadlines
 *                      (src/components/HubPulse)
 *
 * WHY IT CHANGED. Until then the page was a funnel into the guided path: the
 * first screen offered nine links, all doors into the path or a situation
 * page; search sat 1.3 screens down (1.9 on a phone) under a heading that
 * began "Or"; and the page named no tool, course or person — the catalogue
 * was three counts on three cards. The site's job is to help someone find a
 * tool, a course, a person or an opportunity, so that comes first, and the
 * path is one strong door instead of the page. The doors, their labels and
 * their addresses are unchanged (src/lib/atlasNavigator.ts).
 *
 * WHAT HOLDS IT. Every link is declared, with its reason, in
 * scripts/fixtures/canonical-routes.json, and
 * scripts/validate-homepage-routes.mjs checks the BUILT page against it: each
 * label and destination, that the guided-path link is the first link on the
 * page, and that each required learner question closes within one click.
 * Every number, group, logo, word and name is computed at build
 * (plugins/lib/home-index.js, plugins/lib/explore-discovery-input.js,
 * plugins/lib/dated-windows.js): the page types none of them, and loads none
 * of the maps' own modules.
 */

interface IndexGroup {
  key: string;
  label: string;
  count: number;
}

interface IndexPillar extends IndexGroup {
  /** Rows that can be opened today (no withdrawn ones): what /learning counts. */
  live: number;
  groups: IndexGroup[];
  featured: Array<{id: string; name: string; logo: string; href: string}>;
}

interface IndexFace {
  id: string;
  name: string;
  src?: string;
  initials: string;
  hue: number;
}

interface ShelfDoor {
  label: string;
  count: number;
  href: string;
}

interface LandscapeSummary {
  total: number;
  index: {
    pillars: IndexPillar[];
    people: {count: number; purposes: IndexGroup[]; faces: IndexFace[]};
    communities: ShelfDoor | null;
    forums: ShelfDoor | null;
    organizations: number;
  };
}

const SUMMARY = rawLandscapeSummary as LandscapeSummary;

const count = (value: number) => value.toLocaleString('en-US');

/** The guided path: where the hero's first link and the default door's label
 * lead. (The cloud's word "Learn to code" opens that path's card in Explore,
 * like every word, not the path itself.) */
const GUIDED_PATH = STARTING_POINT_SCENES[0].href;

/* ------------------------------------------------------------------ hero */

const PATH_LINK = translate({id: 'home.path.link', message: 'New to coding? Start the free guided path'});

/**
 * What the site is, the way in for someone new, and search — with the page's
 * one filled button.
 *
 * The guided-path link is the first link in <main>
 * (scripts/validate-homepage-routes.mjs): a reader who has never coded gets
 * their door before anything else, in one line, and everyone else is not
 * asked to decline eight self-descriptions before the page admits it has a
 * catalogue.
 */
function Hero(): ReactNode {
  return (
    <header className={styles.hero}>
      <div className={`container ${styles.inner} ${styles.heroGrid}`}>
        <div className={styles.heroText}>
          <h1 className={styles.title}>
            <Translate id="home.title.v3">Find what you need to build software with AI</Translate>
          </h1>
          <p className={styles.sub}>
            <Translate id="home.tagline.v5">
              Compare tools, courses and funding by cost and access. Check
              the source and review date on each listing.
            </Translate>
          </p>
          <p className={styles.pathLine}>
            <Link to={GUIDED_PATH} data-home-path="">
              <TrailingArrow text={PATH_LINK} size={18} className={styles.pathArrow} />
            </Link>
          </p>
          <HomeSearch />
          <div className={styles.shortcuts} data-home-shortcuts="">
            <Link to="/learning?kind=courses-you-can-finish&level=newcomer&cost=free">
              <Translate id="home.shortcuts.courses">Free beginner lessons</Translate>
            </Link>
            <Link to="/opportunity-navigator/for/students">
              <Translate id="home.shortcuts.students">Student benefits</Translate>
            </Link>
          </div>
        </div>
        <StartWords />
        <Promises />
      </div>
    </header>
  );
}

/**
 * The one search on the page: a plain GET form to /search, so it works
 * without JavaScript. In the hero since 2026-11-11 (it was the third band,
 * under "Or search and browse everything"), with the page's one filled
 * button. It says what the first search costs when a reader moves into it,
 * as the navbar search does, before anything downloads; the line's height is
 * reserved, so nothing moves when it fills.
 */
function HomeSearch(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const [cost, setCost] = useState<string | null>(null);
  const askCost = () => {
    if (cost !== null) return;
    void loadSearchSizes(siteConfig.baseUrl).then((sizes) => {
      setCost(firstSearchText(sizes?.[''] ?? null) ?? '');
    });
  };
  return (
    <div className={styles.search} onFocus={askCost}>
      <MaterialSearch id="home-material-search" quietLabel />
      <p className={styles.searchCost} aria-live="polite">
        {cost || ''}
      </p>
    </div>
  );
}

/**
 * Three promises, as facts a skimming eye can catch. Each one is true of
 * every page a reader can open from here:
 * - every cost marked, never guessed: every tile, card and guide prints the
 *   cost its record carries, and "Cost unknown" where there is none;
 * - checked at the source and dated: every entry is read against its official
 *   page and shows the date it was checked (docs/start-here/how-we-verify);
 * - the guided path works on a phone and a slow connection: there is a phone
 *   route through the whole path. Not "works on a phone" for the whole site:
 *   the Landscape's own HTML is 669 KB gzip, before its scripts.
 * Not links: they are not destinations. One quiet row closing the hero,
 * under both columns. Hidden below 600px to leave space for the search
 * and shortcuts.
 */
function Promises(): ReactNode {
  const promises: Array<{icon: IconName; text: ReactNode}> = [
    {
      icon: 'gift',
      text: <Translate id="home.promise.cost">Every cost marked, never guessed</Translate>,
    },
    {
      icon: 'calendar-check',
      text: <Translate id="home.promise.checked.v2">Checked at the source and dated</Translate>,
    },
    {
      icon: 'signal',
      text: (
        <Translate id="home.promise.phone.v2">The guided path works on a phone and a slow connection</Translate>
      ),
    },
  ];
  return (
    <ul className={styles.promises} role="list" data-home-promises>
      {promises.map((promise) => (
        <li key={promise.icon}>
          <Icon name={promise.icon} size={16} className={styles.promiseIcon} />
          <span>{promise.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** How many areas the Explore map draws: the topic registry its areas are
 * (src/data/topicResourceCounts.json has one row per area;
 * tests/e2e/site-frame.spec.ts compares it with the map's own heading). */
const AREA_COUNT = Object.keys(topicResourceCounts).length;

/** The words a phone shows: about four lines under the search field. The
 * rest are one tap away ("More words in Explore"). */
const PHONE_WORDS = 12;

/** What each kind is called, as Explore's legend calls it. */
const WORD_KINDS: Record<(typeof startWords)[number]['kind'], ReactNode> = {
  tool: <Translate id="home.words.kind.tool">Tool</Translate>,
  idea: <Translate id="home.words.kind.idea">Idea</Translate>,
  goal: <Translate id="home.words.kind.goal">Goal</Translate>,
  organization: <Translate id="home.words.kind.organization">Organization</Translate>,
};

/**
 * The words Explore's cloud opens with, as the hero's picture: every one of
 * them, in the cloud's order, shapes and colours (a tool a square, an idea a
 * dot, a goal a triangle, an organization a diamond) and its four sizes, so
 * the first screen holds names a newcomer already knows and the page a word
 * opens looks like the promise.
 *
 * Which words, and what each one is: computed at build from the cloud's own
 * source (plugins/lib/explore-discovery-input.js homeStartWords, written by
 * plugins/explore-pages.js as a module of about 6 KB — the cloud's own data
 * is a 745 KB module the homepage must not load). So
 * design/explore/explore-words.yml is the one place to change them:
 * scripts/fixtures/canonical-routes.json declares them as one row by their
 * mark and destination, not word by word, and tests/e2e/site-frame.spec.ts
 * holds this list to the rendered /explore cloud word by word.
 *
 * Each is a plain link to /explore with that word chosen (?node=…#discovery),
 * so it works without scripts. THE READING LINE under the cloud says what the
 * pointed-at or focused word is, in the sentence its card opens with. It is
 * CSS alone (the word's note is its next sibling, laid over the line on
 * :hover and :focus-visible; the line's height is reserved), so it works
 * without JavaScript, nothing moves, and hydration has nothing to change. A screen
 * reader hears the note as the link's description. On a touch screen there
 * is nothing to point with: no line, and a tap opens the word.
 */
type StartWord = (typeof startWords)[number];

/** A word's note: its name in its kind's mark and ink, its kind, and the
 * sentence its card opens with. `id` on the one a link is described by. */
function WordNoteText({word, id}: {word: StartWord; id?: string}): ReactNode {
  return (
    <>
      <span className={styles.noteName} data-word-kind={word.kind}>
        {word.label}
      </span>{' '}
      <span id={id}>
        <span className={styles.noteKind}>{WORD_KINDS[word.kind]}</span>
        {word.what ? <> · {word.what}</> : null}
      </span>
    </>
  );
}

function StartWords(): ReactNode {
  return (
    <section className={styles.words} aria-labelledby="home-start-words" data-home-explore="">
      <h2 id="home-start-words" className={styles.wordsLabel}>
        <Translate id="home.words.heading">Start with a word you know</Translate>
      </h2>
      <div className={styles.cloud}>
        <ul className={styles.wordList} aria-labelledby="home-start-words" role="list">
          {startWords.map((word, index) => {
            const noteId = `home-word-${index}`;
            return (
              <li key={word.node} className={index >= PHONE_WORDS ? styles.laterWord : undefined}>
                <Link
                  className={styles.word}
                  to={`/explore?node=${encodeURIComponent(word.node)}#discovery`}
                  data-word-kind={word.kind}
                  data-weight={word.weight}
                  aria-describedby={noteId}>
                  {word.label}
                </Link>
                <span className={styles.wordNote} data-word-note="">
                  <WordNoteText word={word} id={noteId} />
                </span>
              </li>
            );
          })}
          {/* A phone has seen twelve of the words; the door to the rest is
              the cloud's own last item, on its last line. */}
          <li className={styles.moreWords}>
            <Link to="/explore">
              <TrailingArrow
                text={translate({id: 'home.words.more', message: 'More words in Explore'})}
                className={styles.lineArrow}
              />
            </Link>
          </li>
        </ul>
        {/* At rest: what the shapes mean, and what pointing does. Decoration
            for a screen reader, which gets each word's note with the word.
            Under it, unseen, every note again: they share the line's one grid
            cell, so the line is as tall as the tallest note at this width and
            text size, and no note runs onto the link below. */}
        <p className={styles.reading} aria-hidden="true" data-word-reading="">
          <span className={styles.readingRest} data-word-rest="">
            <span className={styles.legend}>
              <span data-word-kind="tool">
                <Translate id="home.words.legend.tools">Tools</Translate>
              </span>
              <span data-word-kind="idea">
                <Translate id="home.words.legend.ideas">Ideas</Translate>
              </span>
              <span data-word-kind="goal">
                <Translate id="home.words.legend.goals">Goals</Translate>
              </span>
              <span data-word-kind="organization">
                <Translate id="home.words.legend.organizations">Organizations</Translate>
              </span>
            </span>
            <span className={styles.readingHint}>
              <Translate id="home.words.hint">Point at a word to see what it is; choose it to open it in Explore.</Translate>
            </span>
          </span>
          {startWords.map((word) => (
            <span key={word.node} className={styles.readingSizer}>
              <WordNoteText word={word} />
            </span>
          ))}
        </p>
      </div>
      {/* From 600px every opening word is on the page, and the door is to
          the field itself. */}
      <p className={styles.exploreLine}>
        <Link to="/explore" data-home-map="explore" data-home-map-count={AREA_COUNT}>
          <TrailingArrow
            text={translate({id: 'home.words.explore', message: 'Explore the field — {count} areas'}, {count: AREA_COUNT})}
            className={styles.lineArrow}
          />
        </Link>
      </p>
    </section>
  );
}

/* ----------------------------------------------------------------- index */

interface IndexColumn {
  /** `data-home-map`, which scripts/validate-build.mjs reads. */
  id: string;
  /** Plain words, so the last one can travel with the counter. */
  title: string;
  to: string;
  count: number;
  marksLabel: string;
  marks: ReactNode;
  rows: Array<{key: string; label: string; count: number; to: string}>;
  foot: Array<{key: string; label: ReactNode; to: string; count?: number}>;
}

/** What the page calls each pillar and where its heading goes: the header's
 * own destinations (DESIGN §1.1). The groups under it are the manifest's.
 *
 * EACH NUMBER IS THE ONE ITS LINK OPENS ON. A group row opens the Landscape
 * filtered to that group, so it prints the Landscape's count. A heading
 * prints what its destination prints: /learning says "1,987 things to learn
 * from" (live rows: no withdrawn course), so the Learning heading counts
 * `live`, while the Landscape's Resources count, and so the sum of the rows
 * under it, also holds the withdrawn ones it still draws. /docs/tools and
 * /opportunity-navigator print no total; their headings print the pillar's
 * size on the Landscape. scripts/validate-build.mjs checks each against the
 * built pages (review round 1: the Learning heading printed the Landscape's
 * 1,991 on a link to a page that prints 1,987). */
const PILLAR_DOORS: Record<
  string,
  {id: string; title: string; to: string; counts: 'landscape' | 'live'; marksLabel: string; foot: IndexColumn['foot']}
> = {
  tools: {
    id: 'tools',
    counts: 'landscape',
    title: PILLAR_WORDS.tools,
    to: '/docs/tools',
    marksLabel: translate({id: 'home.index.tools.featured', message: 'Featured tools'}),
    foot: [
      {
        key: 'choose',
        label: <Translate id="home.index.tools.choose">Which tool should I start with?</Translate>,
        to: '/docs/tools',
      },
    ],
  },
  resources: {
    id: 'learning',
    counts: 'live',
    title: PILLAR_WORDS.resources,
    to: '/learning',
    marksLabel: translate({id: 'home.index.learning.featured', message: 'Featured learning resources'}),
    foot: [
      {
        key: 'language',
        label: <Translate id="home.index.learning.language">In your language</Translate>,
        to: '/language-navigator',
      },
      {
        key: 'tutorials',
        label: <Translate id="home.index.learning.tutorials">Tutorials on this site</Translate>,
        to: '/docs/tutorials',
      },
    ],
  },
  opportunities: {
    id: 'opportunities',
    counts: 'landscape',
    title: PILLAR_WORDS.opportunities,
    to: '/opportunity-navigator',
    marksLabel: translate({id: 'home.index.opportunities.featured', message: 'Featured opportunities'}),
    foot: [
      {
        key: 'closing',
        label: <Translate id="home.index.opportunities.closing">Closing soon</Translate>,
        to: '/closing-soon',
      },
      {
        key: 'students',
        label: <Translate id="home.index.opportunities.students">For students</Translate>,
        to: '/opportunity-navigator/for/students',
      },
    ],
  },
};

/** A Featured row's logo, on the plate the Landscape gives it (white in
 * light, light gray in dark: the marks are drawn for a light ground). The
 * link is named by the entry; the image is decoration beside that name. A
 * file that fails to load leaves the link, with the entry's first letter. */
function FeaturedMark({name, logo, href}: {name: string; logo: string; href: string}): ReactNode {
  const src = useBaseUrl(logo);
  const [failed, setFailed] = useState(false);
  return (
    <Link className={styles.mark} to={href} aria-label={name} title={name} data-home-featured="">
      {failed ? (
        <span className={styles.markLetter} aria-hidden="true">
          {name.slice(0, 1)}
        </span>
      ) : (
        <img
          className={styles.markImage}
          src={src}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </Link>
  );
}

/** A person's face as /people draws it: their reviewed avatar, or their own
 * monogram on a tint of their own hue. */
function FaceMark({face}: {face: IndexFace}): ReactNode {
  const src = useBaseUrl(face.src ?? '/');
  const [failed, setFailed] = useState(false);
  return (
    <Link
      className={`${styles.mark} ${styles.face}`}
      to={`/people#person-${face.id}`}
      aria-label={face.name}
      title={face.name}
      data-home-face="">
      {face.src && !failed ? (
        <img
          className={styles.markImage}
          src={src}
          alt=""
          width={28}
          height={28}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className={styles.markLetter}
          aria-hidden="true"
          style={{['--face-bg' as string]: `hsl(${face.hue} 70% 50% / 0.20)`}}>
          {face.initials}
        </span>
      )}
    </Link>
  );
}

/** A column's name and the size of what it opens. Where the columns sit side
 * by side, the name's last word and the counter are one unbreakable run, so
 * where the name wraps the counter goes with its last word, never to a line
 * of its own ("1,122" under "People & communities" at about 1100-1160px,
 * review round 2). On a phone the run may break (index.module.css .keep). */
function ColumnName({title, count: size}: {title: string; count: number}): ReactNode {
  const cut = title.lastIndexOf(' ') + 1;
  return (
    <span className={styles.columnName}>
      {title.slice(0, cut)}
      <span className={styles.keep}>
        {title.slice(cut)} <span className={styles.counter}>{count(size)}</span>
      </span>
    </span>
  );
}

function indexColumns(): IndexColumn[] {
  const {pillars, people, communities, forums, organizations} = SUMMARY.index;
  const columns: IndexColumn[] = pillars
    .filter((pillar) => PILLAR_DOORS[pillar.key])
    .map((pillar) => {
      const door = PILLAR_DOORS[pillar.key];
      return {
        id: door.id,
        title: door.title,
        to: door.to,
        count: door.counts === 'live' ? pillar.live : pillar.count,
        marksLabel: door.marksLabel,
        marks: pillar.featured.map((entry) => (
          <li key={entry.id}>
            <FeaturedMark name={entry.name} logo={entry.logo} href={entry.href} />
          </li>
        )),
        rows: pillar.groups.map((group) => ({
          key: group.key,
          label: group.label,
          count: group.count,
          // The Landscape, filtered to this group: it shows exactly `count`.
          // The anchor is the group's own section, which the server HTML
          // already holds, so the page opens on it before the filter applies.
          to: `/landscape?pillar=${pillar.key}&group=${group.key}#${pillar.key}-${group.key}`,
        })),
        foot: door.foot,
      };
    });
  const peopleFoot: IndexColumn['foot'] = [];
  if (communities) {
    peopleFoot.push({
      key: 'communities',
      label: <Translate id="home.index.people.communities">Communities & networks</Translate>,
      to: communities.href,
      count: communities.count,
    });
  }
  if (forums) {
    peopleFoot.push({
      key: 'forums',
      label: <Translate id="home.index.people.forums">Forums & Q&A</Translate>,
      to: forums.href,
      count: forums.count,
    });
  }
  peopleFoot.push({
    key: 'organizations',
    label: <Translate id="home.index.people.organizations">Companies & organizations</Translate>,
    to: '/made-by',
    count: organizations,
  });
  columns.push({
    id: 'people',
    title: translate({id: 'home.index.people', message: 'People & communities'}),
    to: '/people',
    count: people.count,
    marksLabel: translate({id: 'home.index.people.featured', message: 'Suggested starting points'}),
    marks: people.faces.map((face) => (
      <li key={face.id}>
        <FaceMark face={face} />
      </li>
    )),
    // What you follow someone for: the purposes /people filters by.
    rows: people.purposes.map((purpose) => ({
      key: purpose.key,
      label: purpose.label,
      count: purpose.count,
      to: `/people?purpose=${purpose.key}`,
    })),
    foot: peopleFoot,
  });
  return columns;
}

/**
 * "Browse the catalogue": the whole catalogue as an index, in one box.
 *
 * Four columns (rows on a phone), one per subject the header names. Each is
 * a heading with the size of what it opens, a row of real things — the
 * pillar's Featured entries by their logos, people by their faces, each a
 * link to its entry — and then the catalogue's own groups with their sizes,
 * each opening the Landscape (or /people) filtered to exactly that group.
 * A ruled index, the kind GitHub Docs and GOV.UK use: no icon tiles, no
 * shadows.
 *
 * It replaced three map cards that showed three counts and no name.
 * Nothing in it is chosen here: the groups and their order are the
 * manifest's (data/landscape-source/manifest.json), "Featured" is the
 * editors' mark on a row (`landmark`), and which eight are shown is a rule
 * (plugins/lib/home-index.js).
 */
function CatalogueIndex(): ReactNode {
  const columns = indexColumns();
  return (
    <section className={styles.band} aria-labelledby="browse-catalogue">
      <div className={`container ${styles.inner}`}>
        {/* A plain h2: the theme Heading adds a "#" link, a tab stop with
            nothing to say. */}
        <h2 id="browse-catalogue" className={styles.bandTitle}>
          <Translate id="home.index.heading">Browse the catalogue</Translate>
        </h2>
        <div className={styles.index} data-home-index="">
          {columns.map((column) => (
            <section key={column.id} className={styles.column} data-column={column.id} aria-labelledby={`home-index-${column.id}`}>
              <h3 className={styles.columnHead} id={`home-index-${column.id}`}>
                <Link to={column.to} data-home-map={column.id} data-home-map-count={column.count}>
                  <ColumnName title={column.title} count={column.count} />
                </Link>
              </h3>
              <ul className={styles.marks} role="list" aria-label={column.marksLabel}>
                {column.marks}
              </ul>
              <ul className={styles.rows} role="list">
                {column.rows.map((row) => (
                  <li key={row.key}>
                    <Link className={styles.row} to={row.to} data-home-group={row.key} data-home-group-count={row.count}>
                      <span className={styles.rowLabel}>{row.label}</span>{' '}
                      <span className={styles.rowCount}>{count(row.count)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className={`${styles.rows} ${styles.foot}`} role="list">
                {column.foot.map((link) => (
                  <li key={link.key}>
                    <Link className={styles.row} to={link.to}>
                      <span className={styles.rowLabel}>{link.label}</span>
                      {link.count !== undefined ? (
                        <>
                          {' '}
                          <span className={styles.rowCount}>{count(link.count)}</span>
                        </>
                      ) : (
                        <Icon name="arrow-right" size={16} className={styles.rowArrow} />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {/* The whole of it on one page, and what the images above mean, said
            once where they are (the footer says nobody can pay for any of
            it). Two signals, kept apart (BRIEF §2.6): the logos are Featured,
            the editors' mark on a row; the faces are suggested starting
            points, a different rule. Each term opens its own section of the
            method page (review round 2: one note called the faces Featured
            too). */}
        <p className={styles.under}>
          <Link to="/landscape" data-home-map="landscape" data-home-map-count={SUMMARY.total}>
            <TrailingArrow
              text={translate({id: 'home.index.landscape', message: 'Everything on one page: the Landscape'})}
              className={styles.lineArrow}
            />
          </Link>
          <span className={styles.underNote} data-home-signals="">
            <Translate
              id="home.index.signals.note"
              values={{
                featured: (
                  <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks" data-signal="featured">
                    <Translate id="home.index.signals.featured">Featured entries</Translate>
                  </Link>
                ),
                starts: (
                  <Link to="/docs/start-here/how-we-verify#how-people-are-chosen" data-signal="starts">
                    <Translate id="home.index.signals.starts">suggested starting points</Translate>
                  </Link>
                ),
              }}>
              {'Logos are {featured}, chosen by our editors. Faces are {starts} from People.'}
            </Translate>
          </span>
        </p>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- doors */

// Four doors on a phone (the default and the next three), all eight
// everywhere else. `folded` starts false, which is what the server renders,
// so a reader without JavaScript still gets every door;
// tests/e2e/no-javascript.spec.ts asserts the count.
const NARROW_SCENE_CARDS = 4;

// Each door's face, by scene id. One metaphor a newcomer already knows, never
// the only cue: the label beside it says the same thing in words.
const SCENE_ICONS: Record<string, IconName> = {
  'never-coded': 'sprout',
  'limited-device': 'phone',
  'need-access': 'key',
  'learn-in-my-language': 'language',
  'pick-a-tool': 'compass',
  'build-now': 'hammer',
  'cs-student': 'cap',
  'working-developer': 'code',
};

/** The default door's first step: the path's own first item, so the button
 * cannot open a page the path no longer starts with; and the stage it
 * belongs to, by its own short name. */
const FIRST_STAGE = guidedPathData.stages[0];
const FIRST_STEP_HREF = `/docs/${FIRST_STAGE.items[0]}`;

/**
 * The default door: the free guided path, drawn as the default. One panel:
 * the project's own comic beside it from 997px (the door was never locked),
 * why it is recommended in the path page's own words, a button that starts
 * it, and the path's five stages along its foot, by their own short names
 * (src/data/guidedPath.json, the file the path page's overview reads).
 *
 * The label opens the path page, which says what it costs and needs; the
 * button opens its first step. "Do I need to know how to code?" sits beside
 * the button: it is exactly the question this reader has.
 *
 * The comic was the hero's picture until 2026-11-11; it illustrates this
 * door, so it stands beside it. Below 997px it is neither shown nor
 * downloaded (src/components/Comic).
 */
function DefaultDoor({scene}: {scene: StartingPointScene}): ReactNode {
  return (
    <div className={styles.door} data-home-default>
      <div className={styles.doorTop}>
        <div className={styles.doorBody}>
          {/* An eyebrow, not a heading: the door's own label is the heading,
              so the outline reads h2 "New here? …" > h3 "I have never
              written code". */}
          <p className={styles.eyebrow}>
            <Translate id="home.default.eyebrow.v2">Recommended: the free guided path</Translate>
          </p>
          <h3 className={styles.doorTitle}>
            <Link to={scene.href} data-scene={scene.id}>
              <TrailingArrow text={scene.label} size={20} className={styles.doorArrow} />
            </Link>
          </h3>
          {/* Why it is recommended, in the path page's own words
              (docs/start-here/paths/the-full-path.md: "Cost: $0. Nothing on
              this path asks for a card", its title "zero to a shared
              project", "you can start this path with no account at all").
              Reasons a reader can check, not a claim that it is best for
              everyone: the way out for a reader it does not suit is the
              heading beside it, "Not for you? Start from your situation". */}
          <ul
            className={styles.reasons}
            role="list"
            aria-label={translate({id: 'home.default.reasons', message: 'Why it is recommended'})}>
            <li>
              <Check />
              <Translate id="home.default.reason.cost">$0, no card</Translate>
            </li>
            <li>
              <Check />
              <Translate id="home.default.reason.outcome">Ends in a shared project</Translate>
            </li>
            <li>
              <Check />
              <Translate id="home.default.reason.account">Start with no account</Translate>
            </li>
          </ul>
          <div className={styles.doorActions}>
            <div className={styles.start}>
              <Link className={styles.startButton} to={FIRST_STEP_HREF}>
                <Translate id="home.default.start">Start the guided path</Translate>
              </Link>
              {/* Where the button lands, in the path's own words: its first
                  stage, of as many as it has. */}
              <p className={styles.startNote}>
                <Translate
                  id="home.default.start.note"
                  values={{total: guidedPathData.stages.length, stage: FIRST_STAGE.shortTitle}}>
                  {'Stage 1 of {total} · {stage}'}
                </Translate>
              </p>
            </div>
            <p className={styles.notSure}>
              <Translate id="home.default.notSure">Not sure?</Translate>{' '}
              <Link to="/docs/start-here/do-i-need-to-know-how-to-code">
                <Translate id="home.primers.code">Do I need to know how to code?</Translate>
              </Link>
            </p>
          </div>
        </div>
        {/* After the words in the page's order, beside them on the screen: a
            reader, or a screen reader, meets the door before its picture. */}
        <figure className={`hub-comic-frame ${styles.doorArt}`}>
          <Comic
            className={styles.doorArtImage}
            src="/img/figures/do-i-need-code--open-door.webp"
            width={640}
            height={1000}
            minWidth={997}
            lazy
            // The doc page's own description of the drawing, less its last
            // clause: the caption below says it.
            alt={translate({
              id: 'home.comic.alt',
              message:
                'A hesitant learner finds the coding door already open, its padlock on the floor, while the AI robot welcomes them in.',
            })}
          />
          {/* The drawing's own lettered caption is below the crop; it is set
              here as text (see .hub-comic-frame in custom.css). */}
          <figcaption>
            <Translate id="home.comic.caption">The door was never locked.</Translate>
          </figcaption>
        </figure>
      </div>
      {/* The path, as one line from 600px: numbered because the stages have
          an order, joined by a hairline because they are one route. Words,
          not links: the path page is one click away and says what each
          stage asks. */}
      <ol
        className={styles.stages}
        aria-label={translate({id: 'home.default.stages', message: 'The five stages'})}>
        {guidedPathData.stages.map((stage) => (
          <li key={stage.id}>
            <span>{stage.shortTitle}</span>
            {'optional' in stage && stage.optional && (
              <span className={styles.optional}>
                {' '}
                <Translate id="home.default.optional">(optional)</Translate>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A check mark on the Icon component's 24px grid and stroke (the shared
 * set has none; src/components/Icon is outside this page's files). */
function Check(): ReactNode {
  return (
    <svg
      className={styles.reasonIcon}
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** A chevron for the fold's row, drawn on the Icon component's 24px grid
 * and stroke, which has no chevron of its own. */
function ChevronDown(): ReactNode {
  return (
    <svg
      className={styles.rowIcon}
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// What the phone fold holds, in a few words each, so its button names the
// doors behind it instead of counting them (a reader looking for the tool
// chooser had to guess it was in "4 more situations").
const SCENE_SHORT: Record<string, string> = {
  'pick-a-tool': 'choosing a tool',
  'build-now': 'building now',
  'cs-student': 'CS students',
  'working-developer': 'people who already code',
};

/**
 * "New here? Start from where you are": the default door and the seven
 * situations, on the page's one tinted band. The page's third band since
 * 2026-11-11 (it was the first screen); the doors, their words and their
 * addresses are unchanged, and the hero's first link is this band's door.
 */
function StartingPointScenes(): ReactNode {
  const [folded, setFolded] = useState(false);
  // Opening the fold unmounts its button, which would drop keyboard focus to
  // <body> and make the next Tab skip the doors just revealed.
  const firstRevealed = useRef<HTMLAnchorElement>(null);
  const [justExpanded, setJustExpanded] = useState(false);
  useEffect(() => {
    if (justExpanded) firstRevealed.current?.focus();
  }, [justExpanded]);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 767px)');
    const apply = () => setFolded(narrow.matches);
    apply();
    narrow.addEventListener('change', apply);
    return () => narrow.removeEventListener('change', apply);
  }, []);

  const [defaultScene, ...otherScenes] = STARTING_POINT_SCENES;
  const hiddenScenes = folded ? STARTING_POINT_SCENES.slice(NARROW_SCENE_CARDS) : [];
  // A plain <h2>, so the broken-anchor checker needs telling: guides link
  // here (/#find-starting-point) for the eight situation doors.
  useBrokenLinks().collectAnchor('find-starting-point');

  return (
    <section
      className={`${styles.band} ${styles.tinted}`}
      aria-labelledby="find-starting-point"
      data-starting-point>
      <div className={`container ${styles.inner}`}>
        <h2 id="find-starting-point" className={styles.bandTitle}>
          <Translate id="home.scenes.heading.v3">New here? Start from where you are</Translate>
        </h2>
        {/* From about 1200px the default door and the other seven side by
            side, at one height. Below that, one column in source order: the
            default (with its comic beside its words from 997px), the seven,
            the questions. */}
        <div className={styles.startGrid}>
          <DefaultDoor scene={defaultScene} />
          <div className={styles.situations}>
            <h3 className={styles.situationsHeading}>
              <Translate id="home.scenes.others.v2">Not for you? Start from your situation</Translate>
            </h3>
            {/* One list with hairline rows rather than seven more cards: they
                are alternatives to the panel beside them, and should read as
                quieter than it. On a phone the fold is the list's own last
                row, not a second kind of box. */}
            <ul className={styles.sceneGrid} role="list">
              {otherScenes.map((scene, offset) => {
                const index = offset + 1;
                if (folded && index >= NARROW_SCENE_CARDS) return null;
                const icon = SCENE_ICONS[scene.id];
                return (
                  <li key={scene.id}>
                    <Link
                      className={styles.sceneRow}
                      to={scene.href}
                      data-scene={scene.id}
                      ref={index === NARROW_SCENE_CARDS ? firstRevealed : undefined}>
                      {icon && <Icon name={icon} size={20} className={styles.rowIcon} />}
                      <span className={styles.cardText}>
                        <span className={styles.sceneLabel}>{scene.label}</span>
                        <span className={styles.sceneDetail}>{scene.detail}</span>
                      </span>
                      <Icon name="arrow-right" size={18} className={styles.cardArrow} />
                    </Link>
                  </li>
                );
              })}
              {hiddenScenes.length > 0 && (
                <li>
                  <button
                    type="button"
                    className={`${styles.sceneRow} ${styles.moreScenes}`}
                    aria-expanded={false}
                    onClick={() => {
                      setFolded(false);
                      setJustExpanded(true);
                    }}>
                    <ChevronDown />
                    <span className={styles.cardText}>
                      <span className={styles.moreLabel}>
                        <Translate id="home.scenes.more.v3" values={{count: hiddenScenes.length}}>
                          {'Show {count} more'}
                        </Translate>
                      </span>
                      <span className={styles.sceneDetail}>
                        {hiddenScenes.map((scene) => SCENE_SHORT[scene.id] ?? scene.label).join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>
        {/* The questions a newcomer has before choosing, as one quiet row
            under both (they were a block of bold links under the default
            door). "Do I need to know how to code?" is in the default door,
            where that reader is. */}
        <div className={styles.primers}>
          <p className={styles.primersLabel} id="home-primers">
            <Translate id="home.primers.label">Before you start</Translate>
          </p>
          <ul role="list" aria-labelledby="home-primers">
            <li>
              <Link to="/docs/start-here/what-is-ai-for-software-development">
                <Translate id="home.primers.what">What AI for software development is</Translate>
              </Link>
            </li>
            <li>
              <Link to="/docs/start-here/is-using-ai-allowed-at-my-school">
                <Translate id="home.primers.school">Is AI allowed at my school?</Translate>
              </Link>
            </li>
            <li>
              <Link to="/docs/learn/collections/proof-of-learning">
                <Translate id="home.primers.proof">Which certificates are free?</Translate>
              </Link>
            </li>
            <li>
              <Link to="/docs/learn/collections/accessible-ai-coding">
                <Translate id="home.primers.accessibility">Screen reader, voice or switch input?</Translate>
              </Link>
            </li>
            <li>
              <Link to="/docs/help">
                <Translate id="home.primers.help">Stuck? Get help</Translate>
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function Home(): ReactNode {
  return (
    <Layout
      // What a shared link's preview says under the title (a WhatsApp link
      // is how the phone reader in the 2026-10-16 walk arrived).
      description={translate({
        id: 'home.meta.description.v3',
        message:
          'Find AI coding tools, courses, people, communities and opportunities, each checked at its official source and dated, and a free guided path if you are new.',
      })}>
      <main className={styles.home}>
        <Hero />
        <CatalogueIndex />
        <StartingPointScenes />
        {/* What's new closes the page: five recent additions and the next
            three deadlines. */}
        <HubPulse />
      </main>
    </Layout>
  );
}
