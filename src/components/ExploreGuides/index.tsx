/**
 * An area guide: /explore/<topic>, one plain chapter per area (rebuilt
 * 2026-10-17; plugins/lib/explore-guides.js says what each part holds and
 * why).
 *
 * PHONE FIRST. Before any tap a phone shows what the area is (its sentence),
 * why it matters to you, and one next step: "Read first" (the area's ordered
 * route) and "Do this first" (one activity with the time, device, cost and
 * account need its own page states). From 996px those two sit in a card
 * beside the chapter, with a list of the chapter's sections under it.
 *
 * OPEN SECTIONS, SHORT LISTS. Every section is open: no content hides behind
 * a label that is only a count (the guides of 2026-09-29 folded twelve such
 * rows on a phone). Each list shows its first few and keeps the rest in a
 * native "Show all N" disclosure (ShowAll), so nothing needs JavaScript and
 * find-in-page and a deep link still reach everything. No heading carries a
 * number, and no heading sits inside a <summary>.
 *
 * FACES, LOGOS AND ICONS, ALWAYS WITH A NAME. A tool or course shows its logo
 * (MapPlate: the maps' plate, a monogram where there is none), a person
 * their reviewed photo (PersonFace), an area its drawing (AreaIcon) — each
 * beside the printed name, decorative to a screen reader.
 *
 * Everything printed is the module's, verbatim (src/components/Explore says
 * why): no sorting, counting or measuring here, and every number beside a
 * link is that destination's own count (CountLink, data-explore-count).
 * Headings are plain, their ids collected for the build's anchor check; the
 * ids the 2026-09-29 guides used for the same answers stay (#parts, #learn,
 * #key-words, #people, #opportunities, #next, #how-it-fits, #start), and
 * the rest (#explains, #skills, #evidence, #security, #other-areas) sit on
 * the part of a section that now holds that answer.
 */
import {useEffect, useState, type ReactNode, type KeyboardEvent} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import EntryName from '@site/src/components/EntryName';
import {MapPlate} from '@site/src/components/MapTile';
import {
  ActivityFacts,
  AreaMeaning,
  CostTag,
  CountLink,
  DeadlineNote,
  formatCount,
  HowThisPageIsMade,
  LanguageTag,
  PeopleCountLink,
  PersonFace,
  ScriptNote,
  ShowAll,
  areaLabel,
  glossaryHref,
  groupLabel,
  plural,
  type ActivityData,
  type AreaMeaningData,
  type ExploreLinks,
  type GroupRowData,
  type Handoff,
} from '@site/src/components/Explore';
import {AreaIcon} from '@site/src/components/Explore/icons';
import {SKILL_LABELS} from '@site/src/lib/landscapeFilter';
import {LEVEL_LABELS} from '@site/src/lib/learningFilter';
import {PLATFORM_LABELS} from '@site/src/lib/peopleFilter';
import {TOPIC_ROUTES} from '@site/src/lib/topicRoutes';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import Pipeline, {type PipelineData} from './Pipeline';
import Locator, {type LocatorData} from '@site/src/components/ExploreField/Locator';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import styles from './styles.module.css';

// ---------------------------------------------------------------------------
// The module's shape.

type SectionKey = 'start' | 'how' | 'tools' | 'learn' | 'words' | 'people' | 'waysIn' | 'connects' | 'nextStop';

/** A named row: enough to link it, show its mark and say its cost. */
interface Named {
  id: string;
  name: string;
  href: string;
  logo: string | null;
  /** Its shelf, for the icon drawn when it has no logo. */
  shelf?: string | null;
  cost: string | null;
  track?: string | null;
  languageCodes?: string[];
}

interface ToolGroup extends GroupRowData {
  examples: Named[];
  /** The area the group is mainly about, when it is another one. */
  home?: string | null;
}

interface Split<T> {
  shown: T[];
  more: T[];
  total: number;
}

interface Rung {
  level: string;
  count: number;
  href: string;
  entries: Named[];
  noneMainly: boolean;
}

interface Person {
  id: string;
  name: string;
  href: string;
  tier: 'recommended' | 'start';
  reason: string;
  avatar: string | null;
  platform: string | null;
  languages: string[];
}

interface Opening extends Named {
  /** Who can apply, in the words its access record gives (eligibilityWords
   * in plugins/lib/explore-words.js, run at build). */
  who: string[];
  lifecycle?: string;
  lifecycleDate?: string | null;
}

interface Connection {
  other: string;
  text: string;
  source: string;
  sourceTitle: string | null;
  href: string;
}

export interface AreaGuideData {
  topic: string;
  zone: {key: string; label: string; hue: number} | null;
  meaning: AreaMeaningData | null;
  gist: string | null;
  why: {text: string; source: string; sourceTitle: string | null} | null;
  route: string | null;
  /** 'part': a person judged the route page to answer one part of the area. */
  routeCovers: 'whole' | 'part' | null;
  doFirst: ActivityData | null;
  isSecurityArea: boolean;
  pipeline: PipelineData | null;
  tools: {
    shown: ToolGroup[];
    more: Array<Omit<ToolGroup, 'examples'>>;
    total: number;
    guide: {page: string; title: string; lead: string} | null;
    all: Handoff;
  };
  learn: {
    guides: Split<{permalink: string; title: string; section: string}>;
    rungs: Rung[];
    all: Handoff;
    byTopic: Array<Omit<GroupRowData, 'examples'>>;
    skills: string[];
    research: Handoff[];
    evidenceExamples: Named[];
  };
  words: Split<{anchor: string; heading: string; text: string}>;
  people: Split<Person> & {all: Handoff; placeSpecific: number};
  waysIn: Split<Opening> & {all: Handoff; heldBack: number; namedFrom: string; placedFirst: boolean};
  connects: Connection[];
  nextStop: {other: string; href: string; gist: string | null; why: string} | null;
  /** The field map drawn small, this area marked (plugins/explore-views/_field.js). */
  locator?: LocatorData | null;
  landscape: Handoff;
  sections: Array<{key: SectionKey; id: string; display: 'section' | 'none'}>;
  oldAnchors: Array<{id: string; within: string}>;
  exploreLinks: ExploreLinks;
}

// ---------------------------------------------------------------------------
// Words.

// "Tools to try", not "Tools people use": the lists are Featured entries and
// each shelf's suggested starting points, not usage, and How we chose says nothing is
// ranked by size or popularity (promises judge P14, 2026-10-17).
const SECTION_TITLES: Record<SectionKey, string> = {
  // The area's ordered route is reading; "Do this first" beside it is the
  // card's one first step (review 2026-11-12: two first steps in one card).
  start: 'Read first',
  how: 'How it works',
  tools: 'Tools to try',
  learn: 'Learn it',
  words: 'Words you’ll meet',
  people: 'People to follow',
  waysIn: 'Ways in',
  connects: 'How it connects',
  nextStop: 'A good next stop',
};

/** A level's heading: the Learning map's word (LEVEL_LABELS), except that a
 * heading reading only "Varies" says nothing on its own. */
const LEVEL_TITLES: Record<string, string> = {varies: 'Level varies'};

/** What kind of Hub page explains an area (doc-page-links sections). */
const PAGE_KINDS: Record<string, string> = {
  handbook: 'Handbook chapter',
  skills: 'Skill',
  'learn-route': 'Route',
  tutorial: 'Tutorial',
  collection: 'Collection',
  tools: 'Tool guide',
  'start-here': 'Start here',
  other: 'Guide',
};

/** The address of a part of the page that now holds an old section's answer
 * (the module's oldAnchors), collected so a link to it is checked. */
function useOldAnchor(data: AreaGuideData, id: string): string | undefined {
  const brokenLinks = useBrokenLinks();
  const kept = data.oldAnchors.some((anchor) => anchor.id === id);
  if (kept) brokenLinks.collectAnchor(id);
  return kept ? id : undefined;
}

// ---------------------------------------------------------------------------
// Small pieces.

function Arrow(): ReactNode {
  return <span aria-hidden="true"> →</span>;
}

/** Return to discovery with this area's context intact. The Hub's own
 * topic key selects the node; its connected content stays owned by Explore. */
function discoveryHref(topic: string): string {
  return `/explore?node=${encodeURIComponent(`topic:${topic}`)}#discovery`;
}

function DiscoveryLink({topic}: {topic: string}): ReactNode {
  return (
    <Link to={discoveryHref(topic)} className={styles.discoveryLink} aria-label={`Explore connections around ${areaLabel(topic)}`}>
      <span className={styles.discoveryTitle}>
        Explore connections
        <Arrow />
      </span>
      <span className={styles.discoveryHint}>Follow related topics, tools, learning and opportunities.</span>
    </Link>
  );
}

/** A plain h2 whose id is collected (see the note at the top). */
function SectionHeading({id, children}: {id: string; children: ReactNode}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  return (
    <h2 id={id} className={styles.sectionTitle}>
      {children}
    </h2>
  );
}

function Section({id, title, children}: {id: string; title: string; children: ReactNode}): ReactNode {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <SectionHeading id={id}>{title}</SectionHeading>
      {children}
    </section>
  );
}

/** One named tool, course or program: its logo, its name (a link), and the
 * tags after it. */
function NamedRow({entry, children}: {entry: Named; children?: ReactNode}): ReactNode {
  return (
    <li className={styles.named}>
      <MapPlate logo={entry.logo} name={entry.name} glyph={glyphForShelf(entry.shelf)} />
      <span className={styles.namedText}>
        <Link to={entry.href} className={styles.namedLink}>
          <EntryName name={entry.name} id={entry.id} />
        </Link>
        <span className={styles.tags}>{children}</span>
      </span>
    </li>
  );
}

/** One job in a list of jobs: what it does, then how many tools its group
 * heading counts (the group's own number, as CountLink's are), then the
 * arrow. The words lead, so a list reads as a list of jobs, not numbers. */
function JobLink({group}: {group: Omit<GroupRowData, 'examples'>}): ReactNode {
  return (
    <Link to={group.href} className={styles.jobLink} data-explore-count={group.count}>
      <span className={styles.jobName}>{groupLabel(group)}</span> <span className={styles.jobCount}>{formatCount(group.count)}</span>
      <span aria-hidden="true"> →</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// The sections.

/** "Read first" and "Do this first": the card a phone shows right after the
 * header, and a wide screen beside the chapter. */
function StartCard({data}: {data: AreaGuideData}): ReactNode {
  const route = TOPIC_ROUTES[data.topic];
  const doFirstId = 'do-this-first';
  useBrokenLinks().collectAnchor(doFirstId);
  return (
    <div className={styles.startCard}>
      {data.route ? (
        <section aria-labelledby="start" className={styles.startBlock}>
          <SectionHeading id="start">
            {data.routeCovers === 'part' ? 'Read first, on one part of it' : SECTION_TITLES.start}
          </SectionHeading>
          <Link to={data.route} className={styles.routeLink}>
            {route?.label ?? 'The ordered route for this area'}
            <Arrow />
          </Link>
        </section>
      ) : null}
      <StartChoices key={data.topic} data={data}>{data.doFirst ? (
        <section aria-labelledby={doFirstId} className={styles.startBlock}>
          <h2 id={doFirstId} className={styles.sectionTitle}>
            Do this first
          </h2>
          <Link to={data.doFirst.href} className={styles.activityLink}>
            {data.doFirst.title}
            <Arrow />
          </Link>
          <ActivityFacts activity={data.doFirst} />
        </section>
      ) : (
        // Said, rather than an empty place a reader cannot tell from a page
        // that failed to load (explore judge D5).
        <section aria-labelledby={doFirstId} className={styles.startBlock}>
          <h2 id={doFirstId} className={styles.sectionTitle}>
            Do this first
          </h2>
          <p className={styles.muted}>We have no hands-on activity for this area yet.</p>
        </section>
      )}</StartChoices>
    </div>
  );
}

/** One immediate choice for different readers, using only this guide's data.
 * The complete chapter stays open below; these are previews, not filters.
 * Hash links survive Back, reload and sharing. Without scripts the original
 * first activity and every chapter section remain available. */
function StartChoices({data, children}: {data: AreaGuideData; children: ReactNode}): ReactNode {
  const {hash} = useLocation();
  const history = useHistory();
  const options = [
    {key: 'try', label: 'Try it'},
    ...(data.learn.rungs.some((rung) => rung.entries.length) || data.learn.guides.total ? [{key: 'learn', label: 'Learn'}] : []),
    ...(data.learn.research.length ? [{key: 'research', label: 'Research'}] : []),
    ...(data.waysIn.total ? [{key: 'access', label: 'Access'}] : []),
  ];
  const [selected, select] = useState('try');
  useEffect(() => {
    const key = hash.replace(/^#start-/, '');
    select(options.some((option) => option.key === key) ? key : 'try');
  }, [hash, data.topic]);
  useEffect(() => {
    if (hash === `#start-${selected}`) document.getElementById(`start-${selected}`)?.scrollIntoView({block: 'nearest'});
  }, [hash, selected]);
  const choose = (key: string) => {
    select(key);
    const next = `#start-${key}`;
    if (history.location.hash !== next) history.push({...history.location, hash: next});
  };
  const brokenLinks = useBrokenLinks();
  for (const option of options) brokenLinks.collectAnchor(`start-${option.key}`);
  const keyboard = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : event.key === 'ArrowRight' ? (index + 1) % options.length : event.key === 'ArrowLeft' ? (index - 1 + options.length) % options.length : null;
    if (next === null) return;
    event.preventDefault();
    const tab = document.getElementById(`start-tab-${options[next]!.key}`);
    tab?.focus();
    tab?.click();
  };
  const panel = (key: string, body: ReactNode) => <div id={`start-${key}`} role="tabpanel" aria-labelledby={`start-tab-${key}`} tabIndex={0} hidden={selected !== key} className={styles.startPanel}>{body}</div>;
  return <div className={styles.startChoices}>
    <div role="tablist" aria-label="Choose your next step" className={`guide-intents ${styles.intentTabs}`}>
      {options.map((option, index) => <button key={option.key} type="button" id={`start-tab-${option.key}`} role="tab" aria-controls={`start-${option.key}`} aria-selected={selected === option.key} tabIndex={selected === option.key ? 0 : -1} onClick={() => choose(option.key)} onKeyDown={(event) => keyboard(event, index)}>{option.label}</button>)}
    </div>
    {panel('try', children)}
    {options.some((option) => option.key === 'learn') ? panel('learn', <>
      <p className={styles.choiceTitle}>Choose a learning level</p>
      <ul className={styles.choiceList}>{data.learn.rungs.filter((rung) => rung.entries.length).map((rung) => <li key={rung.level}>
        <span className={styles.choiceLabel}>{LEVEL_TITLES[rung.level] ?? LEVEL_LABELS[rung.level] ?? rung.level}</span>
        <Link to={rung.entries[0]!.href}>{rung.entries[0]!.name}<Arrow /></Link> <CostTag cost={rung.entries[0]!.cost} />
      </li>)}</ul>
      {!data.learn.rungs.some((rung) => rung.entries.length) && data.learn.guides.shown[0] ? <Link to={data.learn.guides.shown[0].permalink}>{data.learn.guides.shown[0].title}<Arrow /></Link> : null}
      <a href="#learn" className={styles.choiceMore}>All guides, courses and skills<Arrow /></a>
    </>) : null}
    {options.some((option) => option.key === 'research') ? panel('research', <>
      <p className={styles.choiceTitle}>Read and question the evidence</p>
      <ul className={styles.choiceList}>{data.learn.evidenceExamples.slice(0, 2).map((entry) => <li key={entry.id}><Link to={entry.href}>{entry.name}<Arrow /></Link>{entry.track ? <span className={styles.choiceLabel}>{TRACK_LABELS[entry.track] ?? entry.track}</span> : null}</li>)}</ul>
      <a href="#research-evidence" className={styles.choiceMore}>Studies, benchmarks and full research lists<Arrow /></a>
    </>) : null}
    {options.some((option) => option.key === 'access') ? panel('access', <>
      <p className={styles.choiceTitle}>Find a way in</p>
      <ul className={styles.choiceList}>{data.waysIn.shown.slice(0, 2).map((entry) => <li key={entry.id}><Link to={entry.href}>{entry.name}<Arrow /></Link> <CostTag cost={entry.cost} /><span className={styles.choiceLabel}>{entry.who.join(' · ')}</span></li>)}</ul>
      <a href="#opportunities" className={styles.choiceMore}>All access routes and eligibility<Arrow /></a>
    </>) : null}
  </div>;
}

function Tools({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const {tools} = data;
  const label = areaLabel(data.topic);
  return (
    <Section id={id} title={SECTION_TITLES.tools}>
      {tools.guide ? (
        <p className={styles.lead}>
          {tools.guide.lead}{' '}
          <Link to={tools.guide.page}>
            {tools.guide.title}
            <Arrow />
          </Link>
        </p>
      ) : null}
      <div className={styles.toolGroups}>
        {tools.shown.map((group) => (
          <div key={group.id} className={styles.toolGroup}>
            <h3 className={styles.groupTitle}>{groupLabel(group)}</h3>
            {group.home ? <p className={styles.groupHome}>Mostly used in {areaLabel(group.home)}</p> : null}
            <ul className={styles.namedList}>
              {group.examples.map((entry) => (
                <NamedRow key={entry.id} entry={entry}>
                  <CostTag cost={entry.cost} />
                </NamedRow>
              ))}
            </ul>
            <CountLink to={group.href} count={group.count} prefix="All" label={plural(group.count, 'tool for this job', 'tools for this job')} />
          </div>
        ))}
      </div>
      {tools.more.length > 0 ? (
        <ShowAll total={tools.total} one="kind of tool" many="kinds of tool">
          <ul className={styles.jobList}>
            {tools.more.map((group) => (
              <li key={group.id}>
                <JobLink group={group} />
                {group.home ? <span className={styles.groupHome}> · mostly {areaLabel(group.home)}</span> : null}
              </li>
            ))}
          </ul>
        </ShowAll>
      ) : null}
      <p className={styles.allLine}>
        <CountLink to={tools.all.href} count={tools.all.count} prefix="All" label={`${plural(tools.all.count, 'tool', 'tools')} in ${label} on the Landscape`} />
      </p>
    </Section>
  );
}

function Learn({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const {learn} = data;
  const label = areaLabel(data.topic);
  const explainsId = useOldAnchor(data, 'explains');
  const skillsId = useOldAnchor(data, 'skills');
  const evidenceId = useOldAnchor(data, 'evidence');
  const brokenLinks = useBrokenLinks();
  if (learn.research.length) brokenLinks.collectAnchor('research-evidence');
  return (
    <Section id={id} title={SECTION_TITLES.learn}>
      {/* An old address whose block this area does not have lands at the
          top of the section that would hold it, so a kept link still
          arrives somewhere that answers it. */}
      {learn.guides.total === 0 && explainsId ? <span id={explainsId} /> : null}
      {learn.skills.length === 0 && skillsId ? <span id={skillsId} /> : null}
      {learn.guides.total > 0 ? (
        <div className={styles.learnBlock}>
          <h3 id={explainsId} className={styles.groupTitle}>
            Our own guides, free
          </h3>
          <ul className={styles.guideList}>
            {learn.guides.shown.map((page) => (
              <li key={page.permalink}>
                <Link to={page.permalink}>{page.title}</Link> <span className={styles.kind}>{PAGE_KINDS[page.section] ?? PAGE_KINDS.other}</span>
              </li>
            ))}
          </ul>
          {learn.guides.more.length > 0 ? (
            <ShowAll total={learn.guides.total} one="guide" many="guides">
              <ul className={styles.guideList}>
                {learn.guides.more.map((page) => (
                  <li key={page.permalink}>
                    <Link to={page.permalink}>{page.title}</Link> <span className={styles.kind}>{PAGE_KINDS[page.section] ?? PAGE_KINDS.other}</span>
                  </li>
                ))}
              </ul>
            </ShowAll>
          ) : null}
        </div>
      ) : null}
      {learn.rungs.map((rung) => (
        <div key={rung.level} className={styles.learnBlock}>
          <h3 className={styles.groupTitle}>{LEVEL_TITLES[rung.level] ?? LEVEL_LABELS[rung.level] ?? rung.level}</h3>
          {rung.noneMainly ? (
            <p className={styles.muted}>Nothing at this level is mainly about {label} yet.</p>
          ) : (
            <ul className={styles.namedList}>
              {rung.entries.map((entry) => (
                <NamedRow key={entry.id} entry={entry}>
                  <CostTag cost={entry.cost} />
                  <LanguageTag codes={entry.languageCodes} />
                  {entry.track ? <span className={styles.kind}>{TRACK_LABELS[entry.track] ?? entry.track}</span> : null}
                </NamedRow>
              ))}
            </ul>
          )}
          <CountLink
            to={rung.href}
            count={rung.count}
            prefix="All"
            label={
              rung.noneMainly
                ? `at this level that ${plural(rung.count, 'touches', 'touch')} it, on the Learning map`
                : `at this level, on the Learning map`
            }
          />
        </div>
      ))}
      {learn.byTopic.length > 0 ? (
        <div className={styles.learnBlock}>
          <h3 className={styles.groupTitle}>Guides and practice, by subject</h3>
          <ul className={styles.jobList}>
            {learn.byTopic.map((group) => (
              <li key={group.id}>
                <JobLink group={group} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {learn.skills.length > 0 ? (
        <div className={styles.learnBlock}>
          <h3 id={skillsId} className={styles.groupTitle}>
            Skills to practice
          </h3>
          <ul className={styles.skillList}>
            {learn.skills.map((skill) => (
              <li key={skill}>
                <Link to={`/docs/skills/${skill}`} className={styles.skillChip}>
                  {SKILL_LABELS[skill] ?? skill}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p id={evidenceId} className={styles.allLine}>
        <CountLink to={learn.all.href} count={learn.all.count} prefix="All" label={`${plural(learn.all.count, 'thing', 'things')} to learn ${label} from, on the Learning map`} />
      </p>
      {learn.research.length ? <div className={styles.learnBlock}>
        <h3 id="research-evidence" className={styles.groupTitle}>Research and evidence</h3>
        {learn.evidenceExamples.length ? <ul className={styles.namedList}>{learn.evidenceExamples.map((entry) => <NamedRow key={entry.id} entry={entry}><CostTag cost={entry.cost} />{entry.track ? <span className={styles.kind}>{TRACK_LABELS[entry.track] ?? entry.track}</span> : null}</NamedRow>)}</ul> : null}
      {learn.research.map((handoff) => (
        <p key={handoff.href} className={styles.allLine}>
          <CountLink
            to={handoff.href}
            count={handoff.count}
            label={`${plural(handoff.count, 'study or benchmark', 'studies and benchmarks')} on ${label}, on the Learning map`}
          />
        </p>
      ))}</div> : null}
    </Section>
  );
}

function Words({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const {words, exploreLinks} = data;
  const terms = (list: AreaGuideData['words']['shown']) => (
    <dl className={styles.terms}>
      {list.map((term) => (
        <div key={term.anchor} className={styles.term}>
          {/* The word opens in the field's word cloud, with what it
              connects to; the glossary's definition is one step aside. */}
          <dt>
            <Link to={`/explore?node=${encodeURIComponent(`term:${term.anchor}`)}#discovery`} className={styles.termLink} data-term-cloud="">
              {term.heading}
            </Link>
            <Link to={glossaryHref(exploreLinks, term.anchor)} className={styles.termGlossary} aria-label={`${term.heading} in the glossary`}>
              glossary
            </Link>
          </dt>
          <dd>{term.text}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <Section id={id} title={SECTION_TITLES.words}>
      {terms(words.shown)}
      {words.more.length > 0 ? (
        <ShowAll total={words.total} one="word" many="words">
          {terms(words.more)}
        </ShowAll>
      ) : null}
    </Section>
  );
}

function PersonRow({person}: {person: Person}): ReactNode {
  return (
    <li className={styles.person}>
      <PersonFace id={person.id} name={person.name} avatar={person.avatar} size={40} />
      <span className={styles.personText}>
        <span className={styles.personHead}>
          <Link to={person.href} className={styles.namedLink}>
            {person.name}
          </Link>
          {person.platform ? <span className={styles.kind}>{PLATFORM_LABELS[person.platform] ?? person.platform}</span> : null}
          <LanguageTag codes={person.languages} />
        </span>
        <span className={styles.reason}>
          {/* "For …", as People to follow words the same reason: "Recommended
              for" is the Featured phrase, and a person here is a suggested
              starting point (final review, 2026-11-12). */}
          {person.tier === 'recommended' ? <span className={styles.reasonLabel}>For </span> : null}
          {person.reason}
        </span>
      </span>
    </li>
  );
}

function People({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const {people} = data;
  return (
    <Section id={id} title={SECTION_TITLES.people}>
      {people.total > 0 ? (
        <>
          <ul className={styles.peopleList}>
            {people.shown.map((person) => (
              <PersonRow key={person.id} person={person} />
            ))}
          </ul>
          {people.more.length > 0 ? (
            <ShowAll total={people.total} one="person" many="people">
              <ul className={styles.peopleList}>
                {people.more.map((person) => (
                  <PersonRow key={person.id} person={person} />
                ))}
              </ul>
            </ShowAll>
          ) : null}
        </>
      ) : (
        <p className={styles.muted}>
          No one is named for {areaLabel(data.topic)} with a reason yet.{' '}
          <Link to="/docs/help/suggest-a-resource">Suggest someone</Link>
        </p>
      )}
      <p className={styles.allLine}>
        <PeopleCountLink topic={data.topic} handoff={people.all} />
      </p>
    </Section>
  );
}

function OpeningRow({entry}: {entry: Opening}): ReactNode {
  return (
    <NamedRow entry={entry}>
      <CostTag cost={entry.cost} />
      {entry.who.map((words) => (
        <span key={words} className={styles.kind}>
          {words}
        </span>
      ))}
      {entry.lifecycle ? (
        <span className={styles.kind}>
          <DeadlineNote lifecycle={entry.lifecycle} lifecycleDate={entry.lifecycleDate ?? null} />
        </span>
      ) : null}
    </NamedRow>
  );
}

function WaysIn({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const {waysIn} = data;
  return (
    <Section id={id} title={SECTION_TITLES.waysIn}>
      <p className={styles.lead}>
        <Link to="/opportunity-navigator" className={styles.strongLink}>
          Find opportunities to apply for
          <Arrow />
        </Link>{' '}
        The Opportunity Navigator filters free and low-cost programs by what you need and your country.
      </p>
      {waysIn.total > 0 ? (
        <>
          <ul className={styles.namedList}>
            {waysIn.shown.map((entry) => (
              <OpeningRow key={entry.id} entry={entry} />
            ))}
          </ul>
          {waysIn.more.length > 0 ? (
            <ShowAll total={waysIn.total} one="opportunity" many="opportunities">
              <ul className={styles.namedList}>
                {waysIn.more.map((entry) => (
                  <OpeningRow key={entry.id} entry={entry} />
                ))}
              </ul>
            </ShowAll>
          ) : null}
        </>
      ) : null}
      <p className={styles.allLine}>
        <CountLink
          to={waysIn.all.href}
          count={waysIn.all.count}
          prefix="All"
          label={`${plural(waysIn.all.count, 'opportunity', 'opportunities')} in ${areaLabel(data.topic)} on the Landscape`}
        />
      </p>
      <p className={styles.muted}>Always check who can apply, and whether it is still running, on the program&apos;s own page.</p>
    </Section>
  );
}

/** The one line on safety every guide carries: the habits apply whatever
 * the area (the old Security step, said once). */
function StayingSafe({data}: {data: AreaGuideData}): ReactNode {
  const id = useOldAnchor(data, 'security');
  const board = data.exploreLinks.security;
  const isBoard = board.startsWith('/explore/') && board !== data.exploreLinks.area[data.topic];
  // Without the board in this build, the old address still lands here.
  if (!isBoard) return id ? <span id={id} /> : null;
  return (
    <p id={id} className={styles.safety}>
      <AreaIcon topic="ai-safety-security" size={18} className={styles.safetyIcon} />
      <span>
        {data.isSecurityArea
          ? 'Every habit, with a tool that checks it, a standard, a lab and a contest, side by side: '
          : 'Whatever you use, a handful of habits keep you safe from your first session: '}
        <Link to={board} className={styles.strongLink}>
          the security board
          <Arrow />
        </Link>
      </span>
    </p>
  );
}

function Connects({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  return (
    <Section id={id} title={SECTION_TITLES.connects}>
      <ul className={styles.connects}>
        {data.connects.map((connection) => (
          <li key={connection.other} className={styles.connection}>
            <Link to={connection.href} className={styles.connectionArea}>
              <span className={styles.connectionIcon}>
                <AreaIcon topic={connection.other} size={18} />
              </span>
              {areaLabel(connection.other)}
            </Link>
            <span className={styles.connectionText}>{connection.text}</span>
            {connection.sourceTitle ? (
              <Link to={connection.source} className={styles.source}>
                Read more: {connection.sourceTitle}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function NextStop({data, id}: {data: AreaGuideData; id: string}): ReactNode {
  const next = data.nextStop!;
  return (
    <Section id={id} title={SECTION_TITLES.nextStop}>
      <Link to={next.href} className={styles.nextCard}>
        <span className={styles.nextIcon}>
          <AreaIcon topic={next.other} size={28} />
        </span>
        <span className={styles.nextText}>
          <span className={styles.nextName}>
            {areaLabel(next.other)}
            <Arrow />
          </span>
          {next.gist ? <span className={styles.nextGist}>{next.gist}</span> : null}
          <span className={styles.nextWhy}>{next.why}</span>
        </span>
      </Link>
    </Section>
  );
}

/** Every rule this page follows, in one place (principle 10). */
function HowWeChose({data}: {data: AreaGuideData}): ReactNode {
  return (
    <HowThisPageIsMade>
      <ul className={styles.method}>
        <li>
          &ldquo;Read first&rdquo; is our ordered route for the area
          {data.routeCovers === 'part' ? ', which covers one part of it' : ''}.{' '}
          {data.doFirst === null
            ? 'We have no hands-on activity for this area yet, so there is no “Do this first”.'
            : data.doFirst.ours
              ? '“Do this first” is one activity we chose for it, a section of a page; its time, device, cost and account are what that section asks, in our words.'
              : '“Do this first” is one activity we chose for it; its time, device, cost and account are that page’s own words.'}
        </li>
        <li>
          Tools are grouped by the job they do. The jobs that hold a Featured entry for the area come first, then
          the rest in the order our shelves list them, and the tools under each are the shelf&rsquo;s suggested
          starting points first. A cost is the label its own record carries, never a guess.
        </li>
        <li>
          Under each level we name only things whose main subject is this area, never research papers, and the free
          ones first; one taught in a single language other than English carries that language&rsquo;s own name and
          comes after the rest.
        </li>
        <li>The opening choices reuse this page&apos;s first activity, first named learning resource at each level, and first two research examples or access routes. Research examples keep the catalogue&apos;s editorial order; they are a starting sample, not a ranking.</li>
        <li>
          People are named only with a reason a person wrote: people we recommend for this area, then people
          whose starter line in People to follow speaks to it
          {data.people.placeSpecific > 0 ? ', and those for one language or place after the rest' : ''}.
        </li>
        <li>
          Opportunities with no closing date come first, then ones that close on a date at least two weeks after
          this page was built ({data.waysIn.namedFrom} or later)
          {data.waysIn.heldBack > 0
            ? `; ${plural(data.waysIn.heldBack, 'one closing sooner, or already closed, is', 'the ones closing sooner, or already closed, are')} on the full list`
            : ''}
          {data.waysIn.placedFirst ? '. The ones on our security shelves come first, ' : '. In each, '}
          the ones mainly about this area first, and any that cost money last. A date is marked on your own clock
          once it has passed. Who can apply is what each program&rsquo;s record says, in a few words.
        </li>
        <li>
          Two areas connect where many of our tools, courses and programs cover both, or where our own guides
          explain them together. We wrote one sentence for each pair from the page it names.
        </li>
        <li>
          A number on this page only ever sits inside a link, and it is what the page that link opens shows. Nothing
          is ranked by size or popularity, and no pick is paid for.
        </li>
      </ul>
    </HowThisPageIsMade>
  );
}

/** "On this page", beside the chapter on a wide screen: one link per section
 * the page shows. */
function OnThisPage({data}: {data: AreaGuideData}): ReactNode {
  const shown = data.sections.filter((section) => section.display === 'section' && section.key !== 'start');
  return (
    <nav className={styles.toc} aria-label="On this page">
      <p className={styles.tocLabel}>On this page</p>
      <ul className={styles.tocList}>
        {shown.map((section) => (
          <li key={section.key}>
            <a href={`#${section.id}`} className={styles.tocLink}>
              {SECTION_TITLES[section.key]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// The page.

export default function ExploreGuides({data}: {data: AreaGuideData}): ReactNode {
  const label = areaLabel(data.topic);
  const otherAreasId = useOldAnchor(data, 'other-areas');
  const shows = (key: SectionKey): string | null => {
    const section = data.sections.find((entry) => entry.key === key);
    return section && section.display === 'section' ? section.id : null;
  };
  const how = shows('how');
  const tools = shows('tools');
  const learn = shows('learn');
  const words = shows('words');
  const people = shows('people');
  const waysIn = shows('waysIn');
  const connects = shows('connects');
  const nextStop = shows('nextStop');
  return (
    <Layout title={`${label} — area guide`} description={data.meaning?.text ?? `What ${label} is, where to start, what to do first and who to follow.`}>
      <main className={styles.main} data-zone-hue={data.zone?.hue ?? 0}>
        {/* The site's own header on its page frame (round 3, convention 1):
            the kicker names where the guide sits, the title its area, the
            lead what the area is; why it matters follows, and the field map
            drawn small (the locator) sits beside them as the header's one
            action. It was a grey band on a 1080px frame. */}
        <PageFrame>
          <PageHeader
            className={data.locator ? `${styles.header} ${styles.zoneInLocator}` : styles.header}
            kicker={
              <>
                {/* The field's top; the locator goes to this area on it. */}
                <Link to={data.exploreLinks.outline}>Explore the field</Link>
                {data.zone ? <span aria-hidden="true"> · </span> : null}
                {data.zone ? <span>{data.zone.label}</span> : null}
              </>
            }
            title={
              <span className={styles.titleRow}>
                <span className={styles.titleIcon} aria-hidden="true">
                  <AreaIcon topic={data.topic} size={26} />
                </span>
                {label}
              </span>
            }
            lead={data.meaning ? <AreaMeaning meaning={data.meaning} inline /> : undefined}
            meta={
              data.why ? (
                <p className={styles.why}>
                  <span className={styles.whyLabel}>Why it matters to you: </span>
                  {data.why.text}
                  {data.why.sourceTitle ? (
                    <>
                      {' '}
                      <Link to={data.why.source} className={styles.source}>
                        Read: {data.why.sourceTitle}
                      </Link>
                    </>
                  ) : null}
                </p>
              ) : undefined
            }
            actions={
              data.locator ? (
                <div className={styles.headerMap}>
                  <Locator topic={data.topic} locator={data.locator} href={`${data.exploreLinks.outline}#${data.topic}`} near={data.connects ?? []} zone={data.zone?.label} />
                </div>
              ) : undefined
            }
          />
        <div className={styles.layout}>
          <div className={styles.side}>
            <StartCard data={data} />
            <DiscoveryLink topic={data.topic} />
            <OnThisPage data={data} />
          </div>
          <div className={styles.content}>
            <ScriptNote />
            {how && data.pipeline ? (
              <Section id={how} title={SECTION_TITLES.how}>
                <Pipeline pipeline={data.pipeline} area={data.topic} />
              </Section>
            ) : null}
            {tools ? <Tools data={data} id={tools} /> : null}
            {learn ? <Learn data={data} id={learn} /> : null}
            {words ? <Words data={data} id={words} /> : null}
            {people ? <People data={data} id={people} /> : null}
            {waysIn ? <WaysIn data={data} id={waysIn} /> : null}
            <StayingSafe data={data} />
            {connects ? <Connects data={data} id={connects} /> : null}
            {nextStop ? <NextStop data={data} id={nextStop} /> : null}
            <p id={otherAreasId} className={styles.closing}>
              <Link to={discoveryHref(data.topic)} className={styles.keepExploring}>
                Keep exploring {label}
                <Arrow />
              </Link>
              {/* Back to the map with this area chosen, its lines lit. */}
              <Link to={`${data.exploreLinks.outline}#${data.topic}`}>All the areas</Link>
              {' · '}
              <CountLink
                to={data.landscape.href}
                count={data.landscape.count}
                prefix="All"
                label={`${plural(data.landscape.count, 'tool, course or program', 'tools, courses and programs')} in ${label} on the Landscape`}
              />
            </p>
            <HowWeChose data={data} />
          </div>
        </div>
        </PageFrame>
      </main>
    </Layout>
  );
}
