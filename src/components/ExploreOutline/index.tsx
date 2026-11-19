/**
 * /explore (2026-11-11): one stage, one selection. The stage
 * (src/components/ExploreDiscovery) holds the page's head with Find a word,
 * the words on the left and the eighteen areas on the right
 * (src/components/ExploreField), one selection that both answer, and the
 * chosen word's longer sections under it. Then the six situations, how the
 * areas connect as one fold, the security board's line and "How we chose".
 * This shell renders the outline projection without deriving a competing
 * taxonomy or inventory.
 *
 * Existing /explore#<area> (now the area chosen on the stage), #zone-<zone>,
 * #field-guides, #how-the-areas-connect, the situations' anchors and
 * #how-this-page-is-made addresses remain stable. Discovery links select
 * nodes with ?node= and can return to these same guide pages.
 */
import type {ReactNode} from 'react';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import {
  ActivityFacts,
  CountLink,
  HowThisPageIsMade,
  PersonFace,
  areaLabel,
  plural,
  type ActivityData,
  type ExploreLinks,
} from '@site/src/components/Explore';
import {AreaIcon, ExploreIcon} from '@site/src/components/Explore/icons';
import ExploreDiscovery, {type DiscoveryData} from '@site/src/components/ExploreDiscovery';
import type {FieldArea, FieldBegin, FieldGeometry} from '@site/src/components/ExploreField';
import {PageFrame} from '@site/src/components/PageHeader';
import {PLATFORM_LABELS} from '@site/src/lib/peopleFilter';
import styles from './styles.module.css';

type Area = FieldArea;

interface Door {
  key: string;
  chip: string;
  heading: string;
  lead: string;
  links: Array<{href: string; text: string; note: string | null}>;
  activities: ActivityData[];
  areas: string[];
  shelves?: Array<{key: string; label: string; href: string}>;
  people?: Array<{id: string; name: string; href: string; avatar: string | null; platform: string | null; topic: string}>;
  all?: {href: string; count: number};
}

interface Connection {
  a: string;
  b: string;
  text: string;
  source: string;
}

export interface OutlineData {
  discovery: DiscoveryData;
  zones: Array<{key: string; label: string; areas: string[]; span: number; hue: number}>;
  areas: Record<string, Area>;
  /** How many areas the field draws, for its heading. */
  areaCount: number;
  /** Where each area sits on the stage's map, and each connection's line
   * (plugins/explore-views/_field.js, the compact layout). */
  field: FieldGeometry;
  /** The map's "begin here" cue: the first door's areas, in its words. */
  begin: FieldBegin | null;
  /** Every connection once (`shown` then `more`; `total` is both), spread so
   * the first few name different areas (plugins/explore-views/outline.js). */
  connections: {shown: Connection[]; more: Connection[]; total: number};
  doors: Door[];
  board: boolean;
  securityZone: string | null;
  exploreLinks: ExploreLinks;
}

const SECTION_IDS = {
  doors: 'start-from-where-you-are',
  connect: 'how-the-areas-connect',
  about: 'how-this-page-is-made',
  guides: 'field-guides',
};

/** A plain h2 whose id is collected for the anchor check (see the file
 * comment). */
function SectionHeading({id, children}: {id: string; children: ReactNode}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  return (
    <h2 id={id} className={styles.sectionHeading}>
      {children}
    </h2>
  );
}

/**
 * One situation, compact (2026-10-27): its name and one line, then what it
 * offers as links — its pages, its activities with their time and device,
 * the people it names, its one count — and the areas it suggests, as places
 * on the map above. The homepage offers the same doors under "New here?
 * Start from where you are"; here the six sit side by side, a reference
 * rather than a second hero.
 *
 * Named in the reader's own words, the door's `chip` (craft round 1): the
 * map's key already says "Where “I have never written code” begins" (the homepage's words for the same door since 2026-10-27), and the section
 * said "Never written code before" for the same door, two names on one page.
 */
function DoorSection({door}: {door: Door}): ReactNode {
  useBrokenLinks().collectAnchor(door.key);
  return (
    <article className={styles.door} aria-labelledby={door.key}>
      <h3 id={door.key} className={styles.doorHeading}>
        <span className={styles.doorIcon}>
          <ExploreIcon name={door.key} size={18} />
        </span>
        {door.chip}
      </h3>
      <p className={styles.doorLead}>{door.lead}</p>
      <ul className={styles.doorLinks}>
        {door.links.map((link) => (
          <li key={link.href}>
            <Link to={link.href} className={styles.doorLink}>
              {link.text}
              {/* The arrow travels with the last word, never alone on a line. */}
              <span aria-hidden="true">{'\u00a0→'}</span>
            </Link>
          </li>
        ))}
        {door.activities.map((activity) => (
          <li key={activity.href} className={styles.doorActivity}>
            <Link to={activity.href} className={styles.activityLink}>
              {activity.title}
            </Link>
            <ActivityFacts activity={activity} compact />
          </li>
        ))}
      </ul>
      {door.people && door.people.length > 0 ? (
        <ul className={styles.doorPeople} aria-label="People to start with">
          {door.people.map((person) => (
            <li key={person.id} className={styles.doorPerson}>
              <PersonFace id={person.id} name={person.name} avatar={person.avatar} size={28} />
              <span className={styles.personText}>
                <Link to={person.href} className={styles.personName}>
                  {person.name}
                </Link>
                <span className={styles.personMeta}>
                  {areaLabel(person.topic)}
                  {person.platform ? ` · ${PLATFORM_LABELS[person.platform] ?? person.platform}` : null}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {door.areas.length > 0 ? (
        <p className={styles.doorAreas}>
          <span className={styles.doorAreasWord}>On the map:</span>{' '}
          {door.areas.map((topic, index) => (
            <span key={topic}>
              {index > 0 ? <span aria-hidden="true"> · </span> : null}
              <a href={`#${topic}`} className={styles.areaChip}>
                {areaLabel(topic)}
              </a>
            </span>
          ))}
        </p>
      ) : null}
      {door.all ? (
        <p className={styles.doorAll}>
          <CountLink
            to={door.all.href}
            count={door.all.count}
            prefix="All"
            label={door.people ? `${plural(door.all.count, 'person', 'people')} in People to follow` : `${plural(door.all.count, 'opportunity', 'opportunities')} on the Landscape`}
          />
        </p>
      ) : null}
    </article>
  );
}

function ConnectionItem({connection, data}: {connection: Connection; data: OutlineData}): ReactNode {
  return (
    <li className={styles.connection}>
      {/* The pair as two names joined by a line, each kept whole: a long
          pair breaks between the names, never inside one. */}
      <span className={styles.connectionAreas}>
        <Link to={data.exploreLinks.area[connection.a]} className={styles.connectionArea}>
          <AreaIcon topic={connection.a} size={16} /> {areaLabel(connection.a)}
        </Link>
        <span className={styles.connectionAnd}>
          <span aria-hidden="true">↔</span>
          <span className={styles.srOnly}> and </span>
        </span>
        <Link to={data.exploreLinks.area[connection.b]} className={styles.connectionArea}>
          <AreaIcon topic={connection.b} size={16} /> {areaLabel(connection.b)}
        </Link>
      </span>
      <span className={styles.connectionText}>{connection.text}</span>
    </li>
  );
}

/**
 * "How the areas connect": every connection once, with the sentence that
 * explains it, as one fold under the stage (the chosen area's card already
 * says its own in context) — the map's list view, for scanning, printing and
 * reading without the map.
 */
function ConnectList({data}: {data: OutlineData}): ReactNode {
  const {shown, more, total} = data.connections;
  useBrokenLinks().collectAnchor(SECTION_IDS.connect);
  return (
    <details id={SECTION_IDS.connect} className={styles.connectSection}>
      <summary className={styles.connectSummary}>
        <h2 className={styles.connectHeading}>How the areas connect</h2>
        <span className={styles.connectCount}>{total} {plural(total, 'pair', 'pairs')} of areas, each with the sentence that joins them</span>
      </summary>
      <ul className={styles.connections}>
        {[...shown, ...more].map((connection) => (
          <ConnectionItem key={`${connection.a}--${connection.b}`} connection={connection} data={data} />
        ))}
      </ul>
    </details>
  );
}

function Method(): ReactNode {
  useBrokenLinks().collectAnchor(SECTION_IDS.about);
  return (
    <div id={SECTION_IDS.about} className={styles.method}>
      <HowThisPageIsMade title="How we chose">
        <ul className={styles.about}>
          <li>
            The word cloud connects existing topics, catalogue shelves, glossary concepts and named entries. It
            follows the Hub&rsquo;s recorded placements, guide links and learning relationships; it does not infer a
            prerequisite or promise eligibility. The cloud offers a manageable set of connections, and the complete
            inventory stays on the Landscape. Word size marks a good place to start, chosen by us, not quality or
            popularity; the largest words sit in the middle so the cloud reads from its centre.
          </li>
          <li>
            A chosen word&rsquo;s connections are grouped by what they are (tools, ideas, organizations, learning,
            opportunities and our own pages), each group saying how it relates: similar, made by, ways in, and so on.
            Each group shows a few and the rest on request, in the order the word&rsquo;s own card lists them.
          </li>
          <li>
            A word lights an area on the map only where our records or editors place it there: a catalogue
            entry&rsquo;s own topics (the same areas its tool page shows), the glossary term an area is named for, the
            key words, first activity and main page an area&rsquo;s guide names, the words our word list relates to an
            area, and a person&rsquo;s recorded topics. Some words sit in no area yet; pointing at them says
            &ldquo;across the field&rdquo;.
          </li>
          <li>
            The areas and their zones are our own grouping of AI-assisted software development, by theme rather than
            in an order to learn them: start with any area.
          </li>
          <li>
            Each area&rsquo;s card uses its guide&rsquo;s own first sentence and first activity, and names up to three
            tools from its start picks and Featured entries, in the guide&rsquo;s newcomer order. In a guide, the kinds of tool that hold the area&rsquo;s
            start picks and Featured entries come first, then those with a suggested starting point: places to begin,
            not a ranking or paid placement.
          </li>
          <li>
            Two areas are shown as connected where many tools, courses and programs cover both, or where our own
            guides explain them together. We wrote one sentence for each pair from one of our pages, which each
            area&rsquo;s guide links under How it connects.
          </li>
          <li>
            Each activity&rsquo;s time, device and account are the activity page&rsquo;s own words, read from that
            page whenever this one is built.
          </li>
          <li>
            Find a word shows a few matches of each kind; the Landscape holds every result and remains the complete
            inventory.
          </li>
        </ul>
      </HowThisPageIsMade>
    </div>
  );
}

export default function ExploreOutline({data}: {data: OutlineData}): ReactNode {
  const {shown, more, total} = data.connections;
  const connections = [...shown, ...more];
  return (
    <Layout
      title="Explore the field"
      description="AI-assisted software development, from a word you know: what it is, what it connects to and where it sits among the areas of the field, each with its guide.">
      <main className={styles.main}>
        <PageFrame className={styles.top}>
          <ExploreDiscovery
            data={data.discovery}
            title="Explore the field"
            lead="Start from a word you know. Each opens the tools, courses, organizations and opportunities around it."
            field={{
              zones: data.zones,
              areas: data.areas,
              connections,
              geometry: data.field,
              begin: data.begin ?? null,
              links: data.exploreLinks,
              areaCount: data.areaCount,
            }}
          />
        </PageFrame>
        <PageFrame className={styles.body}>
          {data.doors.length > 0 ? (
            <section className={styles.doorsSection} aria-labelledby={SECTION_IDS.doors}>
              <SectionHeading id={SECTION_IDS.doors}>Start from where you are</SectionHeading>
              <div className={styles.doors}>
                {data.doors.map((door) => (
                  <DoorSection key={door.key} door={door} />
                ))}
              </div>
            </section>
          ) : null}
          {total > 0 ? <ConnectList data={data} /> : null}
          {data.board && data.securityZone ? (
            <p className={styles.boardNote}>
              Using any AI coding tool? A handful of habits keep you safe from your first session:{' '}
              <Link to={data.exploreLinks.security} className={styles.boardLink}>
                the security board
                <span aria-hidden="true">{'\u00a0'}→</span>
              </Link>
            </p>
          ) : null}
          <Method />
          <p className={styles.closing}>
            Want everything at once? <Link to="/landscape">The Landscape</Link> lists every tool, course and program we
            have checked.
          </p>
        </PageFrame>
      </main>
    </Layout>
  );
}
