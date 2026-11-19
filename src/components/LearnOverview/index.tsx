/**
 * The sections of /docs/learn, drawn from data (2026-10-22).
 *
 * The page used to type its picks, subjects and situations into Markdown.
 * Now plugins/lib/learn-overview.js projects them from the rows /learning
 * filters, into @generated/pillar-overviews/default/learn-overview.json, and
 * docs/learn/index.md passes each section its slice. The Markdown keeps the
 * `##` headings (the table of contents and the Short answer gate read them);
 * these components draw what goes under each.
 *
 * Render rules, the same as /explore's (src/components/Explore): values from
 * the module are rendered verbatim. Every count is the one the plugin made
 * for the link beside it, with the destination's own rule, and every list
 * arrives in its order, so nothing here counts, sorts, or reads a clock,
 * Intl or localeCompare (React would report the server and browser HTML as
 * different). Everything is in the server HTML: "Show all" and "How we chose"
 * are native <details>, and every entry links to a page of ours, so the page
 * works without JavaScript. Only the /learning filters need it, and the page
 * says so (LearnScriptNote) before the first filtered link and again under
 * Browse, where every link is one.
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Heading from '@theme/Heading';
import EntryName from '@site/src/components/EntryName';
import {MapPlate, languageNames} from '@site/src/components/MapTile';
import {CountLink, HowThisPageIsMade, LanguageTag, ShowAll, formatCount, plural} from '@site/src/components/Explore';
import CostLabel from '@site/src/components/CostLabel';
import {TOPIC_LABELS} from '@site/src/lib/landscapeFilter';
import {LEVEL_LABELS} from '@site/src/lib/learningFilter';
import {TOPIC_ROUTES} from '@site/src/lib/topicRoutes';
import {areaGuidePath} from '@site/plugins/lib/explore-paths';
import {PathStrip} from '@site/src/components/LearningJourneys';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import styles from './styles.module.css';

/** A row's cost as the site's one cost label (round 2, convention 5): the
 * word in body ink after a dot coloured by class, as the organization pages
 * and the entry pages print it — it was a green filled pill here. */
function CostTag({cost}: {cost: string | null | undefined}): ReactNode {
  return <CostLabel cost={cost} className={styles.cost} />;
}

/** A link into /learning and the number of rows it opens there. */
export interface LearningLink {
  href: string;
  count: number;
}

/** A row as the module ships it: enough to name and link it, and its tags.
 * `href` is ours (its own page, or its entry on its shelf's page). */
export interface LearnEntry {
  id: string;
  name: string;
  href: string;
  logo?: string;
  /** Its shelf, for the icon drawn when it has no logo. */
  shelf?: string | null;
  level?: string;
  cost?: string;
  /** Its recorded languages, only when one is not English. */
  langs?: string[];
  /** The language its name is written in, when not English. */
  lang?: string;
}

export interface StartPick extends LearnEntry {
  /** Its kind of material (the shelf's label). */
  kind: string;
  /** Who the pick is for, as its editor wrote it. */
  recommendedFor?: string;
  /** Why it is a pick (its landmark), sent only when it has no
   * recommendedFor, so the "Recommended for:" label never heads it. */
  why?: string;
}

export interface KindOfMaterial {
  key: string;
  label: string;
  /** The kind's own page, with #shelf-<key> on a page that hosts several. */
  page: string;
  all: LearningLink;
  newcomerFree?: LearningLink;
  items: LearnEntry[];
}

export interface KindGroup {
  key: string;
  /** The heading id the Markdown gave this group, kept for old links. */
  id: string;
  label: string;
  description?: string;
  shelves: KindOfMaterial[];
}

export interface GuidePage {
  title: string;
  description?: string;
  href: string;
}

export interface LanguageLink extends LearningLink {
  key: string;
}

export interface LearnLimits {
  startHere: number;
  perKind: number;
  languages: number;
}

/** Words a screen reader needs to tell two links apart, and the eye does not:
 * the kind or subject a link belongs to, said once above it. */
function Hidden({children}: {children: ReactNode}): ReactNode {
  return <span className={styles.visuallyHidden}>{children}</span>;
}

/** A row's logo, its name as a link, and its tags. */
function EntryRow({entry, children}: {entry: LearnEntry; children?: ReactNode}): ReactNode {
  return (
    <li className={styles.named}>
      <MapPlate logo={entry.logo} name={entry.name} glyph={glyphForShelf(entry.shelf)} />
      <span className={styles.namedText}>
        <span className={styles.nameLine}>
          <Link to={entry.href} className={styles.namedLink}>
            <EntryName name={entry.name} id={entry.id} contentLanguage={entry.lang} />
          </Link>
          <span className={styles.tags}>{children}</span>
        </span>
      </span>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Short answer: Start here.

function PickRow({pick}: {pick: StartPick}): ReactNode {
  return (
    <li className={styles.named}>
      <MapPlate logo={pick.logo} name={pick.name} glyph={glyphForShelf(pick.shelf)} />
      <span className={styles.namedText}>
        <span className={styles.nameLine}>
          <Link to={pick.href} className={styles.namedLink}>
            <EntryName name={pick.name} id={pick.id} contentLanguage={pick.lang} />
          </Link>
          <span className={styles.tags}>
            <span className={styles.kind}>{pick.kind}</span>
            <CostTag cost={pick.cost} />
            <LanguageTag codes={pick.langs} />
          </span>
        </span>
        {pick.recommendedFor ? (
          <span className={styles.reason}>
            <span className={styles.reasonLabel}>Recommended for:</span> {pick.recommendedFor}
          </span>
        ) : pick.why ? (
          // The maps' own label for a landmark (MapWhyPick in MapTile).
          <span className={styles.reason}>
            <span className={styles.reasonLabel}>Why we feature it:</span> {pick.why}
          </span>
        ) : null}
      </span>
    </li>
  );
}

/** The suggested starting points: Featured entries that are free and for
 * newcomers, in the module's order; the first `shown`, then the rest behind
 * "Show all". */
export function LearnStartHere({picks, shown, children}: {picks: StartPick[]; shown: number; children?: ReactNode}): ReactNode {
  if (picks.length === 0) return null;
  const rest = picks.slice(shown);
  return (
    <div className={`${styles.root} ${styles.startCard}`}>
      {/* A label, as on the Tools and Opportunities landings: the authored
          "## Short answer" heads this section and is in "On this page". */}
      <p className={styles.startTitle}>Start here</p>
      {/* The page's short answer, inside the card it describes (round 2,
          SITE-REVIEW.md item 8): it was a striped callout naming the guided
          path, right above a card that draws the same path — two
          recommendations, one answer. */}
      {children ? <div className={styles.startLead}>{children}</div> : null}
      {/* The path the Short answer names, drawn as the road it is: five
          stages on one rail, each opening its first step. */}
      <p className={styles.startSub}>
        <Link to="/docs/start-here/paths/the-full-path">The free guided path</Link>, in five stages
      </p>
      <PathStrip label="The free guided path, stage by stage" />
      <p className={styles.startSub}>Or begin with a suggested starting point: free, and made for newcomers</p>
      <ul className={styles.namedList}>
        {picks.slice(0, shown).map((pick) => (
          <PickRow key={pick.id} pick={pick} />
        ))}
      </ul>
      {rest.length > 0 ? (
        <ShowAll total={picks.length} one="starting point" many="starting points">
          <ul className={styles.namedList}>
            {rest.map((pick) => (
              <PickRow key={pick.id} pick={pick} />
            ))}
          </ul>
        </ShowAll>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Every kind of material.

function KindCard({shelf}: {shelf: KindOfMaterial}): ReactNode {
  return (
    <div className={styles.kindCard}>
      <h4 className={styles.kindTitle}>
        <Link to={shelf.page}>{shelf.label}</Link>
      </h4>
      <ul className={styles.namedList}>
        {shelf.items.map((entry) => (
          <EntryRow key={entry.id} entry={entry}>
            {entry.level ? <span className={styles.kind}>{LEVEL_LABELS[entry.level] ?? entry.level}</span> : null}
            <CostTag cost={entry.cost} />
            <LanguageTag codes={entry.langs} />
          </EntryRow>
        ))}
      </ul>
      <ul className={styles.countLinks}>
        <li>
          <CountLink
            to={shelf.all.href}
            count={shelf.all.count}
            prefix="All"
            label={
              <>
                on the Learning map<Hidden>: {shelf.label}</Hidden>
              </>
            }
          />
        </li>
        {shelf.newcomerFree ? (
          <li>
            <CountLink
              to={shelf.newcomerFree.href}
              count={shelf.newcomerFree.count}
              label={
                <>
                  free for newcomers<Hidden>: {shelf.label}</Hidden>
                </>
              }
            />
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Every kind, in the Landscape's groups. Each group heading keeps the id the
 * Markdown heading had, and is collected, so a link to it is checked. */
export function LearnKinds({groups}: {groups: KindGroup[]}): ReactNode {
  return (
    <div className={styles.root}>
      {groups.map((group) => (
        <div key={group.key} className={styles.group}>
          <Heading as="h3" id={group.id} className={styles.groupTitle}>
            {group.label}
          </Heading>
          {group.description ? <p className={styles.groupLead}>{group.description}</p> : null}
          <div className={styles.kindGrid}>
            {group.shelves.map((shelf) => (
              <KindCard key={shelf.key} shelf={shelf} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// By topic.

/** Every topic, in TOPIC_LABELS order: what the Learning map holds on it (the
 * module counts only topics some entry carries), its ordered route when this
 * site has written one (TOPIC_ROUTES), and its area guide. Every topic has a
 * guide, whether or not an entry carries it: the guides view registers
 * /explore/<topic> for each TOPIC_LABELS key, through the same areaGuidePath,
 * so the link is drawn for each one. */
export function LearnTopics({topics}: {topics: Record<string, LearningLink>}): ReactNode {
  return (
    <div className={styles.root}>
      <ul className={styles.topicList}>
        {Object.keys(TOPIC_LABELS).map((key) => {
          const label = TOPIC_LABELS[key]!;
          const topic = topics[key];
          const route = TOPIC_ROUTES[key];
          return (
            <li key={key} className={styles.topic}>
              <span className={styles.topicName}>{label}</span>
              {route ? (
                <Link to={route.to} className={styles.topicRoute}>
                  {route.label}
                </Link>
              ) : null}
              <span className={styles.topicLinks}>
                {topic && topic.count > 0 ? (
                  <CountLink
                    to={topic.href}
                    count={topic.count}
                    label={
                      <>
                        on the Learning map<Hidden>: {label}</Hidden>
                      </>
                    }
                  />
                ) : null}
                {/* The words of the guides' own back link (AreaGuideBacklink). */}
                <Link to={areaGuidePath(key)} className={styles.guideLink}>
                  See the whole area on one page<Hidden>: {label}</Hidden>
                  <span aria-hidden="true"> →</span>
                </Link>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// By situation.

/** Our own guides by situation, in the module's order: the situation pages,
 * then the other guides at the top of the section. */
export function LearnSituations({pages}: {pages: {collections: GuidePage[]; guides: GuidePage[]}}): ReactNode {
  return (
    <div className={styles.root}>
      <ul className={styles.pageList}>
        {[...pages.collections, ...pages.guides].map((page) => (
          <li key={page.href} className={styles.page}>
            <Link to={page.href} className={styles.pageLink}>
              {page.title}
            </Link>
            {page.description ? <span className={styles.pageText}>{page.description}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// In your language.

function LanguageRow({language}: {language: LanguageLink}): ReactNode {
  // The words every map uses for a language (MapTile): its own name, marked
  // so a screen reader says it in that language, then the English name. The
  // chip's grid puts the count beside the first name and the English name
  // under both; the reading order stays name, name, count.
  const {endonym, english} = languageNames(language.key);
  return (
    <li className={styles.language}>
      <Link to={language.href} className={styles.languageLink}>
        {endonym !== english ? (
          <>
            <span lang={language.key} className={styles.endonym}>
              {endonym}
            </span>{' '}
            <span className={styles.english}>{english}</span>
          </>
        ) : (
          <span className={styles.endonym}>{english}</span>
        )}{' '}
        <span className={styles.languageCount}>
          {formatCount(language.count)}
          <Hidden> {plural(language.count, 'entry', 'entries')}</Hidden>
        </span>
      </Link>
    </li>
  );
}

/** Everything not only in English, then each language with what
 * /learning?language=<key> shows, most entries first; the first `shown`, then
 * the rest behind "Show all". */
export function LearnLanguages({
  languages,
  shown,
}: {
  languages: {nonEnglish: LearningLink; list: LanguageLink[]};
  shown: number;
}): ReactNode {
  const rest = languages.list.slice(shown);
  return (
    <div className={styles.root}>
      <p className={styles.allLine}>
        <CountLink
          to={languages.nonEnglish.href}
          count={languages.nonEnglish.count}
          label={`${plural(languages.nonEnglish.count, 'entry', 'entries')} in a language other than English, on the Learning map`}
        />
      </p>
      <ul className={styles.languageList}>
        {languages.list.slice(0, shown).map((language) => (
          <LanguageRow key={language.key} language={language} />
        ))}
      </ul>
      {rest.length > 0 ? (
        <ShowAll total={languages.list.length} one="language" many="languages">
          <ul className={styles.languageList}>
            {rest.map((language) => (
              <LanguageRow key={language.key} language={language} />
            ))}
          </ul>
        </ShowAll>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Browse the Learning map.

/** What a reader without JavaScript needs to know about the counted links:
 * /learning reads its filter from the address after mount, so without
 * JavaScript it opens unfiltered and lists everything (it says so itself).
 * The page places it before its first filtered link, and LearnBrowse repeats
 * it under the links that are all filtered. Only a reader without JavaScript
 * sees it. */
export function LearnScriptNote(): ReactNode {
  return (
    <noscript>
      <p className={styles.scriptNote}>
        Links that open the Learning map filtered by kind, topic, level, cost, language or publisher need JavaScript.
        Without it, the map opens with no filter and lists every entry, so its count will not match the link.
      </p>
    </noscript>
  );
}

export interface BrowseLinks {
  all: LearningLink;
  newcomer: LearningLink;
  newcomerFree: LearningLink;
  makers: Array<LearningLink & {key: string; phrase: string}>;
  nonEnglish: LearningLink;
}

/** The map's own front doors, each with the number it opens. */
export function LearnBrowse({links}: {links: BrowseLinks}): ReactNode {
  const entries = (count: number) => plural(count, 'entry', 'entries');
  return (
    <div className={styles.root}>
      <ul className={styles.countLinks}>
        <li>
          <CountLink to={links.all.href} count={links.all.count} prefix="All" label={`${entries(links.all.count)} on the Learning map`} />
        </li>
        <li>
          <CountLink to={links.newcomer.href} count={links.newcomer.count} label={`${entries(links.newcomer.count)} for newcomers`} />
        </li>
        <li>
          <CountLink
            to={links.newcomerFree.href}
            count={links.newcomerFree.count}
            label={`free ${entries(links.newcomerFree.count)} for newcomers`}
          />
        </li>
        <li>
          <CountLink
            to={links.nonEnglish.href}
            count={links.nonEnglish.count}
            label={`${entries(links.nonEnglish.count)} in a language other than English`}
          />
        </li>
      </ul>
      <h3 className={styles.subTitle}>By who published it</h3>
      <ul className={styles.countLinks}>
        {links.makers.map((maker) => (
          <li key={maker.key}>
            <CountLink to={maker.href} count={maker.count} label={`${entries(maker.count)} made by ${maker.phrase}`} />
          </li>
        ))}
      </ul>
      <LearnScriptNote />
    </div>
  );
}

// ---------------------------------------------------------------------------
// How we chose.

/** The order rules, in words, with the limits the plugin applied. */
export function LearnHowWeChose({limits}: {limits: LearnLimits}): ReactNode {
  return (
    <div className={styles.root}>
      <HowThisPageIsMade>
        <ul className={styles.method}>
          <li>
            Every number is counted when the site is built, from the entries the Learning map lists, with the map’s own
            filter rules. A link’s number is what the map shows when it opens with that filter.
          </li>
          <li>
            The suggested starting points under Start here are Featured entries that are free and made for newcomers.
            Ones you can read in English come first, and ones taught only in another language come last. In each of
            those two lists, we take one from each kind in turn, in the order of the kinds on this page; within a kind,
            the starting points its page names come first, then the rest by name. The first{' '}
            {formatCount(limits.startHere)} show, and the rest are under “Show all”.
          </li>
          <li>
            Each kind shows {formatCount(limits.perKind)} entries. Featured entries come first, then widely used ones
            (a usage number we checked, such as GitHub stars, with its source). Then come entries for newcomers, then
            free ones, then the starting points the kind’s page names, then the rest by name. Widely used does not mean
            better, or right for you.
          </li>
          <li>
            Each language counts every entry in it, regional variants included. The{' '}
            {formatCount(limits.languages)} languages with the most entries show, and the rest are under “Show all”.
          </li>
          <li>
            By situation lists our own guides: the situation pages in menu order, then the other guides in this section
            that are not a kind’s own page.
          </li>
        </ul>
      </HowThisPageIsMade>
    </div>
  );
}
