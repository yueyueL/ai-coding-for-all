/**
 * The shared pieces every /explore view is built from.
 *
 * A view's component (src/components/Explore<View>) receives its route module
 * as `data` — the projection plugins/explore-pages.js built from the one
 * explore model — and renders it with these. The rules that keep the server
 * HTML and the browser's first render identical (React 19 reports any
 * difference as hydration error #418 and re-renders the page) are the rules
 * for everything here:
 *
 *   - values from the module are rendered verbatim: a count is the number the
 *     model computed with the destination page's own predicate, never
 *     recounted or re-sorted here;
 *   - no Math, no localeCompare, no Intl, no window, no Date during render
 *     (the one clock read is DeadlineNote's, in an effect after mount);
 *   - every heading another page may link to is collected as an anchor, so
 *     onBrokenAnchors can check the links at build;
 *   - PLAIN LANGUAGE: nothing here prints a lift, a "1.9×", chance, an
 *     expected count or a z. Since 2026-10-17 a relation between two areas is
 *     an authored sentence (data/explore/sections/areaChapters.json), never a
 *     count; counts are said by the words module both the build and the page
 *     use (plugins/lib/explore-words.js: peopleCountWords, formatCount,
 *     plural), and the method goes in a collapsed HowThisPageIsMade.
 *     scripts/test-explore.mjs scans this file for it.
 *
 * ONE COUNT BASIS: every number beside a link is the `count` of a hand-off
 * the model built for that link (plugins/lib/explore-model.js, "Hand-offs"),
 * and every area total is the catalogue's (/landscape's) — see CountLink.
 *
 * Styling uses only --hub-explore-* tokens (src/css/custom.css, with
 * [data-theme='dark'] overrides) and the site's --hub-text-* scale, whose
 * smallest step is 0.75rem.
 */
import {useEffect, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import CostLabel from '@site/src/components/CostLabel';
import EntryName from '@site/src/components/EntryName';
import {MAP_COST_TEXT, mapLanguageChip, mapStatusText} from '@site/src/components/MapTile';
import {datePassed, readerToday} from '@site/src/lib/datePassed';
import {formatDay, isoDay} from '@site/plugins/lib/day-words';
import {TOPIC_LABELS} from '@site/src/lib/landscapeFilter';
import {personHue, personInitials} from '@site/src/lib/peopleFilter';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import {ExploreIcon} from './icons';
import {
  countOf,
  formatCount as formatCountWords,
  noneMainlyWords,
  peopleCountWords,
  plural,
} from '@site/plugins/lib/explore-words';
import styles from './styles.module.css';

/** The `exploreLinks` object plugins/explore-pages.js adds to every module:
 * each explore page's address in THIS build, or an existing page standing in
 * for one that is not built (see resolveExploreLinks). */
export interface ExploreLinks {
  outline: string;
  security: string;
  glossary: string;
  area: Record<string, string>;
}

/** A row as a view ships it: enough to name and link it, nothing to render a
 * card from. `reason` is a pick's authored line, when the view carries one. */
export interface EntryStub {
  id: string;
  name: string;
  href: string;
  reason?: string | null;
}

/** "No newcomer entry is mainly about <area>" — the words module's, for a
 * view that says it itself. And the one singular/plural rule every view
 * phrases a count with: plural(n, 'part is', 'parts are'), countOf(n, 'kind',
 * 'kinds') → "1 kind" (plugins/lib/explore-words.js). */
export {noneMainlyWords, plural, countOf};

/** "3705" → "3,705", by string, so every engine prints the same thing. The
 * one copy lives in plugins/lib/explore-words.js, which the build uses too. */
export function formatCount(value: number): string {
  return formatCountWords(value);
}

/** An area's name, from TOPIC_LABELS (never shipped in a module). */
export function areaLabel(topic: string): string {
  return TOPIC_LABELS[topic] ?? topic;
}

/** A glossary term's own entry: /docs/start-here/glossary#<anchor>. */
export function glossaryHref(links: ExploreLinks, anchor: string): string {
  return `${links.glossary}#${anchor}`;
}

/** One step of a page: a plain h2 with an id other pages can link to, and
 * the id collected for onBrokenAnchors. Plain as the guides' and the
 * outline's headings are: @theme/Heading gives every h2–h6 with an id a
 * Docusaurus hash link, a zero-width tab stop that WebKit reads out as
 * "The habits Direct link to The habits". The page's own jump links and the
 * address bar already give a section its address. */
export function ExploreSection({
  id,
  title,
  children,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionHeading}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * A hand-off that says how many entries it opens: "All 136 learning entries
 * on the Learning map →". `count` must be the `count` of the model's
 * hand-off for exactly that link (landscapeHandoff, learningHandoff,
 * learnRung, peopleHandoff, opportunitiesHandoff, areaHandoff, questionHandoff
 * and groupRow in plugins/lib/explore-model.js), which counts with the
 * destination's own predicate — never a question's live `count` beside its
 * shelf-page anchor, never an area's live total, never a rung's evidence-free
 * size. data-explore-count lets scripts/test-explore.mjs compare it, in the
 * built page, with what the destination shows.
 */
export function CountLink({
  to,
  count,
  prefix,
  label,
}: {
  to: string;
  count: number;
  prefix?: ReactNode;
  label: ReactNode;
}): ReactNode {
  // "All 136 …", but "The 1 …": "all" of one is not English.
  const lead = prefix === 'All' ? plural(count, 'The', 'All') : prefix;
  return (
    <Link to={to} className={styles.countLink} data-explore-count={count}>
      {lead ? <>{lead} </> : null}
      <span className={styles.count}>{formatCount(count)}</span> {label}
      <span aria-hidden="true"> →</span>
    </Link>
  );
}

/** A hand-off the model built: {href, count}, and whether its destination
 * filters in the browser (needsScript). */
export interface Handoff {
  href: string;
  count: number;
  population?: string | null;
  needsScript?: boolean;
}

/**
 * The count link to an area's people: "539 people tagged Coding with AI on
 * the People map →" (peopleCountWords). Never "people to follow": a topic tag
 * is not a recommendation; the people a page names each carry a reason.
 */
export function PeopleCountLink({topic, handoff}: {topic: string; handoff: Handoff}): ReactNode {
  return (
    <Link to={handoff.href} className={styles.countLink} data-explore-count={handoff.count}>
      <span className={styles.linkWords}>
        {peopleCountWords(handoff.count, areaLabel(topic))}
        <span aria-hidden="true"> →</span>
      </span>
    </Link>
  );
}

/** A shelf group as the model's groupRow ships it. */
export interface GroupRowData {
  id: string;
  question?: string;
  label?: string | null;
  track?: string | null;
  shelf: string;
  href: string;
  count: number;
  examples: EntryStub[];
  inArea?: number;
  /** Set when the group names only entries mainly about this area and holds
   * none (groupRow's mainlyAbout): the row says so instead of naming others. */
  mainlyAbout?: string;
}

/** What a group is called: its question, its shelf's rest label, or its
 * track's label. */
export function groupLabel(row: {question?: string; label?: string | null; track?: string | null}): string {
  if (row.question !== undefined) return row.question;
  if (row.label !== undefined && row.label !== null) return row.label;
  return TRACK_LABELS[row.track ?? 'unclassified'] ?? row.track ?? '';
}

/**
 * One shelf group, as a link to its heading on its shelf page with that
 * heading's count, then a few example names to read inline:
 * "Run a coding agent in the terminal you already use — 24 · Claude Code,
 * Aider". The count is the group's own (groupRow), never the area's share of
 * it; the names are plain text, so a list of groups stays one link each. A
 * group that may name only entries mainly about the area, and holds none,
 * says "no entry is mainly about <area>" instead (noneMainlyWords).
 */
export function GroupRowLink({row, examples = true}: {row: GroupRowData; examples?: boolean}): ReactNode {
  return (
    <span className={styles.groupRow}>
      <Link to={row.href} className={styles.groupLink} data-explore-count={row.count}>
        {groupLabel(row)}
        <span className={styles.groupCount}> — {formatCount(row.count)}</span>
      </Link>
      {examples && row.examples.length > 0 ? (
        <span className={styles.examples}>
          {' · '}
          {row.examples.map((entry, index) => (
            <span key={entry.id}>
              {index > 0 ? ', ' : null}
              <EntryName name={entry.name} id={entry.id} />
            </span>
          ))}
        </span>
      ) : null}
      {examples && row.examples.length === 0 && row.mainlyAbout ? (
        <span className={styles.examples}>
          {' · '}
          {noneMainlyWords(areaLabel(row.mainlyAbout)).replace(/^No /, 'no ')}
        </span>
      ) : null}
    </span>
  );
}

/** What an area is, as the model ships it (topics[t].meaning, from
 * data/explore/sections/areaMeanings.json). */
export interface AreaMeaningData {
  text: string;
  more: {anchor: string; heading: string; href: string} | null;
}

/** An area's one plain sentence, and its glossary term for "more" when it has
 * one. Never a route page's description. */
export function AreaMeaning({meaning, className, inline = false}: {meaning: AreaMeaningData | null; className?: string; inline?: boolean}): ReactNode {
  if (!meaning) return null;
  const words = (
    <>
      {meaning.text}
      {meaning.more ? (
        <>
          {' '}
          <Link to={meaning.more.href} className={styles.more}>
            More: {meaning.more.heading}
          </Link>
        </>
      ) : null}
    </>
  );
  // `inline`: inside a paragraph the caller owns (an area guide's PageHeader
  // lead), marked as the meaning all the same.
  return inline ? <span className={className ?? styles.meaning} data-area-meaning="">{words}</span> : <p className={className ?? styles.meaning}>{words}</p>;
}

/** The method, collapsed: a closed disclosure at the end of a page, in words
 * — where a rule's thresholds may be named. Since 2026-10-17 every /explore
 * page calls it "How we chose" and keeps ALL of its selection rules and
 * captions in it, once, instead of a caption under each list. */
export function HowThisPageIsMade({children, title = 'How we chose'}: {children: ReactNode; title?: string}): ReactNode {
  return (
    <details className={styles.method}>
      <summary className={styles.methodSummary}>{title}</summary>
      <div className={styles.methodBody}>{children}</div>
    </details>
  );
}

/**
 * The tail of a list that shows its first few: "Show all 22 groups", a
 * native <details> that works without JavaScript and keeps the rest in the
 * page for find-in-page and a deep link. `total` is the whole list, the few
 * shown above included — the reader counts the list they see. Never a
 * heading inside the summary.
 */
export function ShowAll({total, one, many, children}: {total: number; one: string; many: string; children: ReactNode}): ReactNode {
  return (
    <details className={styles.showAll}>
      <summary className={styles.showAllSummary}>
        Show all {formatCount(total)} {plural(total, one, many)}
      </summary>
      <div className={styles.showAllBody}>{children}</div>
    </details>
  );
}

/** An activity as a view ships it: its page, its title, and the facts the
 * page states about itself (plugins/lib/explore-activities.js), null where
 * it states none. */
export interface ActivityData {
  href: string;
  title: string;
  time: string | null;
  device: string | null;
  cost: string | null;
  account: string | null;
  status: 'established' | 'experimental' | null;
  /** A heading activity's facts are ours, from what the section asks (its
   * page states none); a page's How we chose says so. */
  ours?: boolean;
}

const FACT_WORDS: Array<{key: 'time' | 'device' | 'cost' | 'account'; label: string}> = [
  {key: 'time', label: 'Time'},
  {key: 'device', label: 'Device'},
  {key: 'cost', label: 'Cost'},
  {key: 'account', label: 'Account'},
];

/**
 * What an activity asks of you, in its page's own words: time and device,
 * and unless `compact`, cost and account, each beside a small mark with its
 * label said to a screen reader. An experimental page says so: its steps
 * pass the maintainers' tests but no one has yet walked them on a device.
 */
export function ActivityFacts({activity, compact = false}: {activity: ActivityData; compact?: boolean}): ReactNode {
  const facts = FACT_WORDS.filter(({key}) => activity[key] && (!compact || key === 'time' || key === 'device'));
  if (facts.length === 0 && activity.status !== 'experimental') return null;
  return (
    <ul className={compact ? `${styles.facts} ${styles.factsCompact}` : styles.facts}>
      {facts.map(({key, label}) => (
        <li key={key} className={styles.fact}>
          <ExploreIcon name={key} size={16} className={styles.factIcon} />
          <span className={styles.visuallyHidden}>{label}: </span>
          {activity[key]}
        </li>
      ))}
      {!compact && activity.status === 'experimental' ? (
        <li className={`${styles.fact} ${styles.factNote}`}>Experimental: tested by us, not yet walked through on a real device</li>
      ) : null}
    </ul>
  );
}

/** A row's cost, in the words every map uses (MAP_COST_TEXT): Free, Free
 * tier, Freemium, Student offer, Paid, Cost unknown. Never guessed: a row
 * with none recorded says "Cost unknown". Drawn as the site's one cost
 * label (CostLabel, convention 5; round 3): the word in body ink after a
 * dot for its class, where Explore and the area guides had a grey outlined
 * pill and a green filled one. */
export function CostTag({cost}: {cost: string | null | undefined}): ReactNode {
  const key = cost ?? 'unknown';
  return (
    <CostLabel cost={key} className={styles.costTag}>
      {MAP_COST_TEXT[key] ?? key}
    </CostLabel>
  );
}

/** A row's language when it is not English, in that language's own name and
 * marked with `lang` (한국어, not "Korean"), as the maps tag it; nothing for
 * an English-only row. */
export function LanguageTag({codes}: {codes: readonly string[] | null | undefined}): ReactNode {
  const chip = mapLanguageChip(codes);
  if (!chip) return null;
  return (
    <span className={styles.langTag} lang={chip.lang}>
      {chip.text}
    </span>
  );
}

/**
 * A person's face beside their name: the reviewed photo /people draws
 * (static/people-avatars), or, without one or if it fails to load, their
 * initials on a tint of their own hue — the People map's own rule
 * (personInitials, personHue), so the same person looks the same on both.
 * Decorative: the name is always printed beside it. Starts as the photo on
 * the server and in the first render; onError swaps after mount.
 */
export function PersonFace({id, name, avatar, size = 36}: {id: string; name: string; avatar: string | null; size?: number}): ReactNode {
  const src = useBaseUrl(avatar ?? '/');
  const [failed, setFailed] = useState<string | null>(null);
  if (avatar && failed !== avatar) {
    // The size in the style as well as the attributes: the stylesheet's 36px
    // overrode the attributes, so a 40px list drew photos at 36 and initials
    // at 40, and the names beside them jogged by 4px (visual judge D12).
    return (
      <img
        className={styles.face}
        src={src}
        alt=""
        width={size}
        height={size}
        style={{width: size, height: size}}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        onError={() => setFailed(avatar)}
      />
    );
  }
  return (
    <span
      className={`${styles.face} ${styles.faceInitials}`}
      aria-hidden="true"
      style={{width: size, height: size, ['--face-tint' as string]: `hsl(${personHue(id)} 70% 50% / 0.2)`}}>
      {personInitials(name)}
    </span>
  );
}

/**
 * Said once per page that hands off to a filtered list (/landscape?topic=,
 * /learning?…, /people?…: every hand-off with needsScript): without
 * JavaScript those pages show everything, unfiltered. Server-rendered in a
 * <noscript>, so only a reader without JavaScript sees it. A static shelf
 * anchor (groupRow) needs no note.
 */
export function ScriptNote(): ReactNode {
  return (
    <noscript>
      <p className={styles.scriptNote}>
        The filtered lists linked here, on the Landscape, the Learning map and People to follow, need JavaScript. Without it those
        pages open unfiltered, so their counts will not match. The shelf-group links work either way.
      </p>
    </noscript>
  );
}

/**
 * The status of a window that ends on a date, in the words every map uses
 * (mapStatusText): "Closes 5 Oct" — the year dropped inside the reader's
 * year once their clock is known — and "Date passed — 28 Sep 2026" once the
 * date is behind the reader. It said "Has a deadline — 2026-10-31", the raw
 * date in another voice from the maps' "Closes 31 Oct" (explore judge D12).
 * A date recorded as words rather than a day is printed as recorded. The model is built days
 * before it is read, so it never calls such a row open, and a page names one
 * only when its day is at least two weeks after the build (nameableAtBuild);
 * the mark is still made here, with datePassed on the reader's own UTC day,
 * after mount, as /landscape tiles and shelf cards make it, for a page read
 * later than that. `today` is null on the server and in the first client
 * render, so the HTML and hydration agree, and a reader without JavaScript
 * still sees the date to judge by.
 */
export function DeadlineNote({
  lifecycle,
  lifecycleDate,
}: {
  lifecycle: string;
  lifecycleDate: string | null;
}): ReactNode {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const passed = datePassed({lifecycle, lifecycleDate}, today);
  const status = mapStatusText({pillar: 'opportunities', lifecycle, lifecycleDate, passed, today});
  const day = isoDay(lifecycleDate);
  // "Closes 31 Oct" already says the day; any other status is followed by it.
  const saysDay = Boolean(status && day && !passed && status.startsWith('Closes '));
  const date = saysDay || !lifecycleDate ? null : day ? formatDay(day) : lifecycleDate;
  return (
    <span className={styles.deadline} data-explore-date-passed={passed ? 'true' : undefined}>
      {status ? <strong>{status}</strong> : null}
      {status && date ? ' — ' : null}
      {date}
    </span>
  );
}
