/**
 * /closing-soon — every dated window on the map, soonest first.
 *
 * The route module is plugins/time-pages.js's closing-soon.json: every row and
 * page whose deadline, cohort or closing date reads as a day, passed or not,
 * already in date order (plugins/lib/dated-windows.js). This component never
 * re-sorts, recounts or drops a window by itself; the reader's clock only
 * decides which heading each one sits under and what it says beside the date.
 *
 * TWO RENDERS, ON PURPOSE. The server, the first client paint and a reader
 * without JavaScript have no "today" (`today === null`), so they see the list
 * grouped by month, with full dates — a page built in October and read in
 * December must not call an October deadline "this week". What the data alone
 * can say is said there too: a window dated before the catalogue's own last
 * update (`updated`) had closed by then, so it is listed after the months,
 * under "Closed before …", and a month index above the list lets a phone
 * without JavaScript jump to the reader's own month instead of scrolling past
 * every window since then (16.9 screens on 2026-10-17). Once the page has
 * mounted, the reader's day (readerToday) regroups the same rows into This
 * week, Next week and Later, and moves every passed window to Recently
 * closed, below them. Both renders come from the same rows, so a reader who
 * filters sees the same windows either way.
 *
 * WHAT A ROW SAYS: the date (and how far off it is), the name linked to the
 * provider's own page, the note that says what the date means (a time zone, an
 * earlier gate), who can apply in the record's own words, the cost exactly as
 * recorded ("Cost unknown" stays unknown), the day the date was read off the
 * official page, its card here, and a calendar file. Nothing here ranks: rows
 * on the same day are in name order, and a filter only hides.
 */
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import Icon from '@site/src/components/Icon';
import useBaseUrl from '@docusaurus/useBaseUrl';
import EntryName from '@site/src/components/EntryName';
import CostLabel from '@site/src/components/CostLabel';
import FilterDrawer from '@site/src/components/FilterDrawer';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {readerToday} from '@site/src/lib/datePassed';
import {countryFit, resolveCountry} from '@site/plugins/lib/access-countries';
import {type CountryCounts} from '@site/src/components/OpportunityViews/CountryField';
import ProfileBar, {audienceDoor, navigatorGroups, type GroupOption} from '@site/src/components/OpportunityViews/ProfileBar';
import {AUDIENCES} from '@site/plugins/lib/audience-doors';
import {
  historyModeForChange,
  listenForHistoryNavigation,
  readAllowedQueryValue,
  relativeUrl,
  updateQueryString,
} from '@site/src/data/navigatorUrlState';
import {AUDIENCE_SHORT_WORDS} from '@site/plugins/lib/audience';
import {whereWords, whoToken} from '@site/src/components/OpportunityViews/parts';
import type {WhereToken} from '@site/src/components/OpportunityViews/model';
import {
  CLOSES_ON_DATE,
  addDays,
  daysLeft,
  daysUntil,
  formatDay,
  monthLabel,
  monthName,
  needsYear,
  relativeDayWords,
  weekGroup,
  weekdayName,
} from '@site/plugins/lib/window-dates';
import styles from './styles.module.css';

export type WindowKind = 'money' | 'training' | 'compute' | 'plans' | 'events' | 'tools';

export interface DatedWindow {
  id: string;
  name: string;
  pillar: string;
  shelf: string;
  shelfLabel: string;
  kind: WindowKind;
  lifecycle: 'deadline' | 'closing' | 'cohort';
  date: string;
  aoe?: boolean;
  note: string | null;
  /** What it gives, in the record's words (benefit fact or summary). */
  get?: string | null;
  /** An earlier closing its note names ("International applications close
   * 15 November"), said on the row (plugins/lib/dated-windows.js earlierClosing). */
  earlier?: string;
  /** What a cohort's date is, when its note says (dated-windows cohortDateMeans):
   * never assumed to be a start. */
  means?: 'starts' | 'apply-by' | 'ends';
  /** Where, as one short token (plugins/lib/access-countries.js whereToken). */
  where?: WhereToken;
  region: string | null;
  audience: string[] | null;
  countries?: string[];
  excludedCountries?: string[];
  cost: string;
  costNote?: string;
  url: string | null;
  checked: string | null;
  href: string;
  hub?: boolean;
  homepage?: string;
  langs?: string[];
}

interface ClosingSoonData {
  windows: DatedWindow[];
  updated: string | null;
}

type KindFilter = 'all' | WindowKind;
const KIND_FILTERS: readonly KindFilter[] = ['all', 'money', 'training', 'compute', 'plans', 'events', 'tools'];

/** The things a reader looks for, in their words. "Courses & training"
 * rather than "Free training": of the 38 training windows on 2026-10-17, 9
 * are not recorded as free (3 paid, 3 freemium, 3 cost unknown), and a filter
 * called "Free" would claim a cost the rows do not. The tools being shut down
 * have a chip of their own: without it "Everything 55" was more than its
 * kinds added up to (53), and the two shutdowns were in no chip at all.
 * Student, teacher and open-source plans have one too (2026-11-11): they
 * were counted under "Computing & credits" while their shelves shared a
 * group with the model and cloud shelves. */
const KIND_LABELS: Record<KindFilter, string> = {
  all: 'Everything',
  money: 'Money & scholarships',
  training: 'Courses & training',
  compute: 'Computing & credits',
  plans: 'Free & discounted plans',
  events: 'Events & competitions',
  tools: 'Tools shutting down',
};

/** The groups a reader can say they are: the Navigator's own list, order
 * and words (ProfileBar navigatorGroups), less "None of these", which no
 * dated window names (review 2, 2026-11-12: a hand-copied list said
 * "Educators", "Organisations", "Young people"). */
const groupOptions = (): GroupOption[] => navigatorGroups(true, {withoutAnyone: true});
const GROUPS: readonly string[] = AUDIENCES.map((audience) => audience.key).filter((key) => key !== 'anyone');

/** The cost words every map prints, exactly as recorded. */
const COST_WORDS: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

/** A host to show beside a link, so a reader knows where it goes before
 * spending data on it. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** How a window stands against the reader's country: it names it, it
 * states no country limit, or it names other places only (the one country
 * rule of every Opportunities view, plugins/lib/access-countries.js). A
 * window whose eligibility the map does not record states no limit:
 * "not recorded" is not "not for you". */
function fitOf(window: DatedWindow, country: string): 'names' | 'unstated' | 'other' {
  return country === '' ? 'unstated' : (countryFit(window, country) as 'names' | 'unstated' | 'other');
}

/** The words before the date: what it is, and on the reader's clock how far
 * off it is. Before the clock is known, only what it is — or, for a window
 * the data alone knows had closed (`passed`, dated before the catalogue's
 * last update), that it closed. A service being shut down "shuts down": it
 * takes no applications, and "Closes in 5 months" beside Firebase Studio
 * read like an open sign-up whose sign-ups had been off since June. */
function whenWords(window: DatedWindow, today: string | null, passed = false): string {
  const closes = CLOSES_ON_DATE.has(window.lifecycle);
  const shuts = window.lifecycle === 'closing';
  if (closes) {
    if (today === null) return passed ? (shuts ? 'Shut down' : 'Closed') : shuts ? 'Shuts down' : 'Closes';
    const days = daysLeft(window, today);
    if (days < 0) {
      return shuts ? `Shutdown date passed ${relativeDayWords(days)}` : `Closed ${relativeDayWords(days)}`;
    }
    if (shuts) return days === 0 ? 'Shuts down today' : `Shuts down ${relativeDayWords(days)}`;
    return days === 0 ? 'Closes today' : `Closes ${relativeDayWords(days)}`;
  }
  // A cohort's date is what its note says it is, or only "a cohort date"
  // (review 2, 2026-11-12: three of four "Starts" were the last day to apply
  // or a cohort's last day). The words are the Navigator rows' (DayWord).
  const [ahead, gone] = COHORT_WORDS[window.means ?? 'cohort'];
  if (today === null) return passed ? gone : ahead;
  const days = daysUntil(today, window.date);
  if (days < 0) return `${gone} ${relativeDayWords(days)}`;
  return `${ahead} ${days === 0 ? 'today' : relativeDayWords(days)}`;
}

/** A cohort's day, ahead and passed, by what its note says it is. */
const COHORT_WORDS: Record<NonNullable<DatedWindow['means']> | 'cohort', [string, string]> = {
  starts: ['Starts', 'Started'],
  'apply-by': ['Applications close', 'Applications closed'],
  ends: ['Ends', 'Ended'],
  cohort: ['Next date', 'Date passed'],
};

/** Whether the row closes today on the reader's clock: the day the page
 * cannot answer alone, because most calls close at a set hour (the
 * Commonwealth Master's at 16:00 BST) and the reader's day is the earlier of
 * theirs and UTC (src/lib/datePassed.ts). */
function closesToday(window: DatedWindow, today: string | null): boolean {
  return today !== null && CLOSES_ON_DATE.has(window.lifecycle) && daysLeft(window, today) === 0;
}

/** A note's first sentence, for the one line a shutdown shows in place of
 * "Who can apply". */
function firstSentence(text: string): string {
  const match = /^.*?[.;](?=\s|$)/.exec(text);
  return (match ? match[0] : text).replace(/;$/, '.');
}

/** Who can apply, in the record's own words. The groups a row records
 * (students, researchers…) are the fallback, for a row whose eligibility
 * sentence was not recorded: beside a sentence they only repeat it, or worse
 * — "anyone, no status needed" before "Colombian nationals aged 18 or over"
 * reads as a contradiction, though one is about status and the other about
 * nationality.
 *
 * The rule the sibling Navigator shares (inspect3 review, fix 8): never
 * "anyone" beside a sentence; the sentence alone, under "Who and where",
 * whenever one is recorded. The Navigator, a fuller result row, also prints
 * SPECIFIC groups ("students, young people") above the sentence under "Who
 * can apply"; this one-line-per-window list keeps the sentence alone, which
 * already names them ("Students from junior high…"). */
function whoWords(window: DatedWindow): string {
  if (window.region) return window.region;
  const groups = (window.audience ?? []).map(
    (value) => (AUDIENCE_SHORT_WORDS as Record<string, string>)[value] ?? value,
  );
  if (groups.length > 0) {
    const words = groups.join(', ');
    return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
  }
  return 'not recorded here — check the official page.';
}

/** Whether a window closes within two days on the reader's clock, so its
 * day's leaf takes the warning surface. Never before the clock is known. */
function closesSoon(window: DatedWindow, today: string | null): boolean {
  return (
    today !== null &&
    CLOSES_ON_DATE.has(window.lifecycle) &&
    weekGroup(window, today) !== 'passed' &&
    daysLeft(window, today) <= 2
  );
}

function WindowRow({
  window,
  today,
  named,
  other = false,
  country,
  passed,
}: {
  window: DatedWindow;
  today: string | null;
  named: boolean;
  /** Shown on request though it names other places only. */
  other?: boolean;
  country: string;
  /** Listed among the windows that have closed: its note was written before
   * the date, in the present tense. */
  passed: boolean;
}): ReactNode {
  const calendar = useBaseUrl(`/closing-soon/${window.id}.ics`);
  const contentLanguage = (window.langs ?? []).find((code) => !code.startsWith('en'));
  const tool = window.kind === 'tools';
  const starts = window.lifecycle === 'cohort' && window.means !== 'apply-by';
  const soon = closesSoon(window, today);
  const who = whoToken({audience: window.audience ?? []});
  // The compact row (whole-site round, 2026-11-11; it was five lines and
  // three underlined actions, 158px a window): the name, linking to our page
  // with every source, and the date words beside it; what it gives; one line
  // of cost · who · where · checked, then the calendar, the details and the
  // official page last. The record's "Who and where" sentence and the note
  // are in Details.
  return (
    <li className={styles.row} data-window={window.id} data-kind={window.kind} data-lifecycle={window.lifecycle}>
      <p className={styles.name}>
        <Link to={window.href}>
          <EntryName name={window.name} homepage={window.homepage} id={window.id} contentLanguage={contentLanguage} />
        </Link>
      </p>
      <p className={`${styles.when} ${soon ? styles.whenSoon : ''} ${starts ? styles.whenStarts : ''}`}>
        <strong data-when="">{whenWords(window, today, passed)}</strong>
        {/* "Closes today" cannot say whether today's closing time has gone:
            the record gives a day, and the provider an hour. */}
        {closesToday(window, today) ? (
          <span className={styles.todayHint} data-closes-today="">
            {' '}
            — check the closing time on its page
          </span>
        ) : null}
        {/* The full date: on screen until the reader's clock gives the words
            above ("in 4 days"), and then for a screen reader only — the day's
            leaf shows it to the eye. */}
        <span className={today === null ? undefined : styles.srOnly}>
          {' · '}
          <time dateTime={window.date}>{formatDay(window.date, {weekday: true, long: true})}</time>
        </span>
        {window.aoe ? <span className={styles.aoe}> · Anywhere on Earth time</span> : null}
        {named ? (
          <span className={styles.named}>
            <Translate id="closing.row.names" values={{country}}>
              {'Names {country}'}
            </Translate>
          </span>
        ) : null}
        {other ? (
          <span className={styles.other} data-country-mark="other">
            <Translate id="oppNav.cell.otherPlaces">Other places only</Translate>
          </span>
        ) : null}
      </p>
      {/* A tool being shut down takes no applications; what has already
          stopped (new sign-ups, as a rule) is the line a reader needs. */}
      {tool && window.note ? (
        <p className={styles.get}>
          <strong>
            <Translate id="closing.row.already">Already:</Translate>
          </strong>{' '}
          {firstSentence(window.note)}
        </p>
      ) : window.get ? (
        <p className={styles.get} data-get="">
          {window.get}
        </p>
      ) : null}
      {window.earlier && !passed ? (
        <p className={styles.earlier} data-earlier="">
          <strong>
            <Translate id="closing.row.earlier">Earlier date:</Translate>
          </strong>{' '}
          {window.earlier}
        </p>
      ) : null}
      <div className={styles.meta}>
        <span className={styles.facts}>
          <CostLabel cost={window.cost}>{COST_WORDS[window.cost] ?? window.cost}</CostLabel>
          {tool ? null : (
            <span className={who.stated ? undefined : styles.unstated} data-who-token="">
              {/* A chip has no column header, so a missing answer names its
                  question (review 2026-11-27, ux-8); a row whose record has
                  the eligibility sentence points to it in Details, as the
                  Navigator's rows do. */}
              {who.stated
                ? who.words
                : window.region
                  ? translate({id: 'closing.row.whoDetails', message: 'Who can apply: see details'})
                  : translate({id: 'closing.row.whoUnstated', message: 'Who can apply: not stated'})}
            </span>
          )}
          {tool || !window.where ? null : (
            <span data-where-token="">
              {window.where.kind === 'terms'
                ? translate({id: 'closing.row.whereTerms', message: 'Where: see terms'})
                : whereWords(window.where)}
            </span>
          )}
          {window.checked ? (
            <span>
              Checked <time dateTime={window.checked}>{formatDay(window.checked)}</time>
            </span>
          ) : null}
        </span>
        <span className={styles.actions}>
          <a className={styles.calendarLink} href={calendar} type="text/calendar">
            Add to calendar<span className={styles.srOnly}>: {window.name}</span>
          </a>
          {/* Who and where in the record's words, what the date means — a time
              zone, an earlier gate, who may still join — and what the cost label
              means, folded, so the list can be scanned by date, name and what it
              gives. */}
          <details className={styles.more}>
            <summary>
              Details<span className={styles.srOnly}> about {window.name}</span>
            </summary>
            <div className={styles.note}>
              {tool ? null : (
                // The record's eligibility sentence says who, where, or both ("In
                // person in Espoo, Finland."), so it is labelled for both; the
                // recorded groups alone are only ever who (polish round 3).
                <p className={styles.who} data-who-where={window.region ? '' : undefined}>
                  <strong>{window.region ? 'Who and where:' : 'Who can apply:'}</strong> {whoWords(window)}
                </p>
              )}
              {/* Written before the date, in its present tense ("Still open."):
                  once it has passed, it is what we noted then, as the map's cards
                  say. */}
              {window.note ? (
                passed ? (
                  <p>
                    Our earlier note
                    {window.checked ? (
                      <>
                        {' '}
                        (read <time dateTime={window.checked}>{formatDay(window.checked)}</time>)
                      </>
                    ) : null}
                    : {window.note}
                  </p>
                ) : (
                  <p>{window.note}</p>
                )
              ) : null}
              {window.costNote ? (
                <p>
                  <strong>{COST_WORDS[window.cost] ?? window.cost}:</strong> {window.costNote}
                </p>
              ) : null}
              <p className={styles.shelf}>On the Landscape under {window.shelfLabel}.</p>
            </div>
          </details>
          {window.url ? (
            <a href={window.url} className={styles.official} data-official="">
              <Translate id="closing.row.official">Official</Translate>
              <span className={styles.srOnly}>
                {' '}page for {window.name}, {hostOf(window.url)}
                {/\.pdf(?:$|[?#])/i.test(window.url) ? ' (PDF)' : ''}
              </span>
              <Icon name="external" size={16} className={styles.officialIcon} />
            </a>
          ) : null}
        </span>
      </div>
    </li>
  );
}

/** Consecutive windows on one day: the list is in date order, so a day's
 * windows are next to each other. */
function byDay(windows: readonly DatedWindow[]): Array<{date: string; windows: DatedWindow[]}> {
  const days: Array<{date: string; windows: DatedWindow[]}> = [];
  for (const window of windows) {
    const last = days[days.length - 1];
    if (last && last.date === window.date) last.windows.push(window);
    else days.push({date: window.date, windows: [window]});
  }
  return days;
}

/**
 * The list as an agenda: one block per day, the day's calendar leaf on the
 * left — sticky, so a day with ten windows keeps its date in view — and its
 * windows beside it, in name order. 94 windows fall on 49 days (2026-10-17),
 * up to ten on one, and a leaf per window repeated "MON 19 Oct" four times
 * in a row on the first screen of a phone.
 *
 * `newestFirst` turns the days around (Recently closed) and keeps each day's
 * windows in name order.
 */
function WindowList({
  windows,
  today,
  country,
  countryLabel,
  newestFirst = false,
  closed = false,
}: {
  windows: readonly DatedWindow[];
  today: string | null;
  country: string;
  countryLabel: string;
  newestFirst?: boolean;
  /** Every window here has closed (Recently closed, or before the clock is
   * known, Closed before our last update). */
  closed?: boolean;
}): ReactNode {
  const days = byDay(windows);
  if (newestFirst) days.reverse();
  return (
    <ol className={styles.days} role="list">
      {days.map(({date, windows: rows}) => {
        const passed = closed || (today !== null && rows.every((window) => weekGroup(window, today) === 'passed'));
        const soon = rows.some((window) => closesSoon(window, today));
        return (
          <li key={date} id={`day-${date}`} className={`${styles.day} ${passed ? styles.dayPassed : ''}`} data-day={date}>
            {/* The leaf is for the eye; each window's own line says the date
                in full for a screen reader. */}
            <div className={`${styles.leaf} ${soon ? styles.leafSoon : ''}`} aria-hidden="true">
              <span className={styles.leafDay}>{weekdayName(date)}</span>
              <span className={styles.leafNumber}>{Number(date.slice(8))}</span>
              <span className={styles.leafMonth}>
                {monthName(date)}
                {needsYear(date, today) ? ` ${date.slice(0, 4)}` : ''}
              </span>
            </div>
            <ol className={styles.dayRows} role="list">
              {rows.map((window) => (
                <WindowRow
                  key={window.id}
                  window={window}
                  today={today}
                  named={country !== '' && fitOf(window, country) === 'names'}
                  other={country !== '' && fitOf(window, country) === 'other'}
                  country={countryLabel}
                  passed={closed}
                />
              ))}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

/** How a window stands against the group a reader chose, by the same three
 * states as the country: its record names the group (or needs no status),
 * names no group, or names other groups only. Only the last is hidden: a
 * window that records no group is "not stated", never "not for you". */
function forGroup(window: DatedWindow, group: string): 'names' | 'unstated' | 'other' {
  if (group === '') return 'unstated';
  const audience = window.audience ?? [];
  if (audience.length === 0) return 'unstated';
  return audience.includes(group) || audience.includes('anyone') ? 'names' : 'other';
}

/** The weeks the strip shows, today's first. */
const STRIP_WEEKS = 12;

/**
 * Twelve weeks at a glance (whole-site round, 2026-11-11): one cell a week
 * from the reader's today, the number of dates in it as the list stands
 * (kind, group and country kept), and a bar of that length; a cell with
 * dates jumps to its first day. The agenda below was 17 desktop screens to
 * scroll through with no way to skip ahead. After mount only: a week needs
 * the reader's clock.
 *
 * Review round 1 (2026-11-12): the first cell says "This week", as the
 * heading it jumps to does (it said "Today" for seven days), and a last
 * "Later" cell counts and reaches what lies past the twelfth week, so the
 * cells add up to the "still open" count above them.
 */
function WeekStrip({rows, today}: {rows: readonly DatedWindow[]; today: string}): ReactNode {
  const weeks: Array<{key: string; label: string; words: string; count: number; first: string | null}> = Array.from({length: STRIP_WEEKS}, (_, index) => {
    const from = addDays(today, index * 7);
    const to = addDays(from, 6);
    const inWeek = rows.filter((window) => window.date >= from && window.date <= to);
    return {
      key: from,
      label: index === 0 ? translate({id: 'closing.strip.thisWeek', message: 'This week'}) : formatDay(from, {year: false}),
      words: rangeWords(from, to),
      count: inWeek.length,
      first: inWeek[0]?.date ?? null,
    };
  });
  const after = addDays(today, STRIP_WEEKS * 7);
  const later = rows.filter((window) => window.date >= after);
  weeks.push({
    key: 'later',
    label: translate({id: 'closing.strip.later', message: 'Later'}),
    words: translate({id: 'closing.strip.laterWords', message: 'from {day}'}, {day: formatDay(after, {year: false})}),
    count: later.length,
    first: later[0]?.date ?? null,
  });
  const most = Math.max(1, ...weeks.map((week) => week.count));
  return (
    <nav className={styles.strip} aria-label={translate({id: 'closing.strip.label', message: 'Jump to a week'})} data-week-strip="">
      <ol className={styles.stripWeeks} role="list">
        {weeks.map((week) => {
          const body = (
            <>
              <span className={styles.stripLabel}>{week.label}</span>
              <span className={styles.stripCount}>{week.count}</span>
              <span className={styles.stripBar} aria-hidden="true">
                <span style={{width: `${Math.round((week.count / most) * 100)}%`}} />
              </span>
            </>
          );
          const words =
            week.count === 1
              ? translate({id: 'closing.strip.one', message: '1 date, {range}'}, {range: week.words})
              : translate({id: 'closing.strip.many', message: '{count} dates, {range}'}, {count: week.count, range: week.words});
          return (
            <li key={week.key} data-week={week.key}>
              {week.first ? (
                <a href={`#day-${week.first}`} className={styles.stripCell} aria-label={words}>
                  {body}
                </a>
              ) : (
                <span className={`${styles.stripCell} ${styles.stripEmpty}`} aria-label={words} role="img">
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** "16–22 Oct", "30 Oct – 5 Nov": a rolling week's dates, so "this week"
 * needs no interpreting. */
function rangeWords(from: string, to: string): string {
  if (from.slice(0, 7) === to.slice(0, 7)) {
    return `${Number(from.slice(8))}–${formatDay(to, {year: false})}`;
  }
  return `${formatDay(from, {year: false})} – ${formatDay(to, {year: false})}`;
}

/** Consecutive windows sharing a month, for the server render and for Later. */
function byMonth(windows: readonly DatedWindow[]): Array<{month: string; label: string; windows: DatedWindow[]}> {
  const groups: Array<{month: string; label: string; windows: DatedWindow[]}> = [];
  for (const window of windows) {
    const month = window.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.windows.push(window);
    else groups.push({month, label: monthLabel(window.date), windows: [window]});
  }
  return groups;
}

function countWords(n: number, one: string, many: string): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

function Windows({windows, updated}: {windows: readonly DatedWindow[]; updated: string | null}): ReactNode {
  const allDates = useBaseUrl('/closing-soon/all-dates.ics');
  const [today, setToday] = useState<string | null>(null);
  const [kind, setKind] = useState<KindFilter>('all');
  // Who the reader is (?for=students): the windows that name another group
  // only are hidden, as the country hides those for other places only.
  const [forKey, setForKey] = useState('');
  // The reader's words for a country, as typed (?country=, or ?region= as
  // the Navigator writes it); `country` is the canonical name they resolve
  // to, or '' — unknown text filters nothing (CountryField says so).
  const [countryText, setCountryText] = useState('');
  const [showOther, setShowOther] = useState(false);
  const [urlInitialized, setUrlInitialized] = useState(false);
  const lastQuery = useRef<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const country = resolveCountry(countryText) ?? '';
  const countryLabel = country;

  // ?kind=money&country=Kenya — read after mount (no window at build time),
  // re-read on Back/Forward, written back once the first read has happened:
  // a reader can send a teacher "money, Kenya" as one link. Their history
  // contract too (src/data/navigatorUrlState.ts): choosing a kind pushes, so
  // Back undoes a choice; typing a country replaces.
  useEffect(() => {
    const read = () => {
      setKind(readAllowedQueryValue(window.location.search, 'kind', KIND_FILTERS) ?? 'all');
      setForKey(readAllowedQueryValue(window.location.search, 'for', GROUPS) ?? '');
      const params = new URLSearchParams(window.location.search);
      setCountryText(params.get('country') ?? params.get('region') ?? '');
    };
    read();
    setUrlInitialized(true);
    return listenForHistoryNavigation(window, read);
  }, []);
  useEffect(() => {
    if (!urlInitialized) return;
    const query = updateQueryString(
      window.location.search,
      {
        kind: {value: kind, fallback: 'all'},
        for: {value: forKey, fallback: ''},
        country: {value: countryText.trim(), fallback: ''},
      },
      ['region'],
    );
    const mode = historyModeForChange(lastQuery.current, query, ['country']);
    lastQuery.current = query;
    if (`?${query}` === window.location.search || (query === '' && window.location.search === '')) return;
    const url = relativeUrl(window.location.pathname, query, window.location.hash);
    if (mode === 'push') window.history.pushState(window.history.state, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }, [kind, forKey, countryText, urlInitialized]);

  const keepsCountry = (window: DatedWindow) =>
    forGroup(window, forKey) !== 'other' && (showOther || fitOf(window, country) !== 'other');
  const shown = windows.filter((window) => (kind === 'all' || window.kind === kind) && keepsCountry(window));
  // Before the reader's clock is known, what the data alone can say: a window
  // dated before our own last update had closed by then, and every reader
  // reads after that update, whatever day it is. The build still reads no
  // clock — `updated` is the data's newest date (plugins/time-pages.js).
  const closedByUpdate = (window: DatedWindow) => updated !== null && window.date < updated;
  const isOpen = (window: DatedWindow) =>
    today === null ? !closedByUpdate(window) : weekGroup(window, today) !== 'passed';
  // Per kind, what the chip would show with the country kept: the count a
  // reader gets by pressing it, of the windows still open.
  const kindCount = (value: KindFilter) =>
    windows.filter(
      (window) =>
        (value === 'all' || window.kind === value) && keepsCountry(window) && isOpen(window),
    ).length;

  const groups = today === null ? null : {
    thisWeek: shown.filter((window) => weekGroup(window, today) === 'this-week'),
    nextWeek: shown.filter((window) => weekGroup(window, today) === 'next-week'),
    later: shown.filter((window) => weekGroup(window, today) === 'later'),
    // Shown most recently passed first (WindowList newestFirst): last week's
    // deadline matters more than last spring's. The one place the order runs
    // backwards, and still a date.
    passed: shown.filter((window) => weekGroup(window, today) === 'passed'),
  };
  const beforeClock =
    today === null
      ? {open: shown.filter((window) => !closedByUpdate(window)), closed: shown.filter(closedByUpdate)}
      : null;
  const openRows = groups ? [...groups.thisWeek, ...groups.nextWeek, ...groups.later] : beforeClock!.open;
  const open = openRows.length;
  const closingToday = groups ? groups.thisWeek.filter((window) => closesToday(window, today)).length : 0;
  // The homepage's "N close in the next 14 days", counted the same way
  // (closingWithin14Days in plugins/lib/window-dates.js): deadlines and
  // closing dates in This week and Next week, never a cohort's date. The
  // door's number has to be one this page prints (promises judge, P4).
  const closingSoonCount = groups
    ? [...groups.thisWeek, ...groups.nextWeek].filter((window) => CLOSES_ON_DATE.has(window.lifecycle)).length
    : 0;
  // How many of the open ones name the reader's country. The rest are in the
  // list because they name no countries or say they are open more widely, as
  // the hint under the status says — never "open to someone in Kenya", which
  // 25 of 34 such rows recorded nothing to support (promises judge, P1): only
  // a provider's own page can say who may apply.
  const namedCount = country !== '' ? openRows.filter((window) => fitOf(window, country) === 'names').length : 0;
  // How the open windows of this kind stand against the country, for the
  // line under the field.
  const countryCounts: CountryCounts | null =
    country === ''
      ? null
      : windows
          .filter((window) => (kind === 'all' || window.kind === kind) && forGroup(window, forKey) !== 'other' && isOpen(window))
          .reduce((out, window) => ({...out, [fitOf(window, country)]: out[fitOf(window, country)] + 1}), {names: 0, unstated: 0, other: 0});
  const kindWords = kind !== 'all' ? ` (${KIND_LABELS[kind].toLowerCase()})` : '';
  // How the open ones stand against the reader's group, by the country's own
  // rule (P1 above): how many name it, how many need no status, and how many
  // name no group and so stay in the list. "Name no group", not "do not say
  // who can apply": most of those say it in their "Who and where" sentence,
  // which is not a group. The count used to read "36 still open for
  // students" when 4 of the 36 named students and 26 named no group (review
  // 2026-11-19).
  const groupWords = (() => {
    if (forKey === '') return '';
    const named = openRows.filter((window) => (window.audience ?? []).includes(forKey)).length;
    const anyone = openRows.filter((window) => !(window.audience ?? []).includes(forKey) && (window.audience ?? []).includes('anyone')).length;
    const unstated = open - named - anyone;
    const group = audienceDoor(forKey).toLowerCase();
    return ` ${[
      `${named.toLocaleString('en-US')} ${named === 1 ? 'names' : 'name'} ${group}`,
      anyone > 0 ? `${anyone.toLocaleString('en-US')} ${anyone === 1 ? 'needs' : 'need'} no status` : '',
      unstated > 0 ? `${unstated.toLocaleString('en-US')} ${unstated === 1 ? 'names' : 'name'} no group` : '',
    ].filter(Boolean).join('; ')}.`;
  })();
  const countryWords =
    country !== ''
      ? ` ${namedCount.toLocaleString('en-US')} ${namedCount === 1 ? 'names' : 'name'} ${countryLabel}.`
      : '';
  // The months the list is in before the clock is known, for the index a
  // reader without JavaScript jumps from (their own month is often a dozen
  // screens down on a phone).
  const months = beforeClock ? byMonth(beforeClock.open) : [];

  const list = (rows: readonly DatedWindow[], {newestFirst = false, closed = false} = {}) => (
    <WindowList
      windows={rows}
      today={today}
      country={country}
      countryLabel={countryLabel}
      newestFirst={newestFirst}
      closed={closed}
    />
  );
  const empty = (words: string) => <p className={styles.empty}>{words}</p>;

  return (
    // Filters beside the list from the site's laptop breakpoint, as the
    // Navigator has them (round 2): the two finders of the pillar share one
    // frame and one shape. Above the list on a phone and a tablet.
    <div className={styles.layout}>
      {/* "For [group] in [country]": the one profile bar of the
          Opportunities views, under the page's header and across both
          columns, as on the Navigator (review 2, 2026-11-12: it sat under
          seven kind filters in the side column, and behind "Filters" on a
          phone). The country was once a select of the 56 countries these
          windows happened to name. */}
      <div className={styles.profileRow}>
        <ProfileBar
          ready={urlInitialized}
          group={{id: 'closing-for', value: forKey, options: groupOptions(), onChange: setForKey}}
          country={{
            id: 'closing-country',
            value: countryText,
            counts: countryCounts,
            showOther,
            onToggleOther: () => setShowOther((value) => !value),
            onChange: setCountryText,
            noun: 'dates',
          }}
        />
      </div>
      <section className={`${styles.controls} ${styles.side}`} aria-label="Choose what to show">
        <noscript>
          {/* Filters and today's date both need JavaScript. Say so, and hide
              the controls, instead of leaving buttons that do nothing (the
              phone audit counted 9 to 40 dead controls above the first entry
              of each map with JavaScript off). */}
          <style>{`.${styles.filterRow} { display: none; }`}</style>
          <p className={styles.noscript}>
            Filters need JavaScript, which is off or blocked in this browser. Everything is
            listed below by month, including some that may already have closed, so compare each
            date with today&apos;s.
          </p>
          {months.length > 1 ? (
            <p className={styles.noscript} data-month-index="">
              Jump to a month:{' '}
              {months.map((month, index) => (
                <span key={month.month}>
                  {index > 0 ? ' · ' : ''}
                  <a href={`#month-${month.month}`}>{month.label}</a>
                </span>
              ))}
            </p>
          ) : null}
        </noscript>
        {/* On a phone the kinds and the country wait behind the maps' one
            counted "Filters" button (src/components/FilterDrawer), as the
            Navigator's questions do (round 2 refinement, critique fix 3). A
            page whose order is "soonest first" opened on a header, six kind
            cells, a select and a three-line sentence: the soonest deadline
            started at y=857 on a 390x844 phone, below the first screen. The
            status sentence under it still says which kind and country are
            applied. From 768px the controls are inline (the column from
            997px), and a reader without JavaScript gets them inline too. */}
        <FilterDrawer
          id="closing-filter-drawer"
          title="Filter the dates"
          activeCount={kind !== 'all' ? 1 : 0}
          showLabel={`Show ${open.toLocaleString('en-US')} still open`}>
        <div className={`${styles.filterRow} ${styles.closingFilters}`}>
          <div
            className={styles.kinds}
            role="group"
            aria-label="Show"
            onFocus={(event) =>
              // A sideways row: Tab moves focus to a chip half past the screen
              // edge, and the browser leaves it there with its focus ring cut
              // (inspect3 review, fix 4). Nearest is a no-op on a wide screen.
              event.target.scrollIntoView?.({block: 'nearest', inline: 'nearest'})
            }>
            {KIND_FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                className={kind === value ? styles.chipOn : styles.chip}
                aria-pressed={kind === value}
                onClick={() => setKind(value)}>
                {KIND_LABELS[value]} <span className={styles.chipCount}>{kindCount(value)}</span>
              </button>
            ))}
          </div>
        </div>
        </FilterDrawer>
      </section>

      <div className={styles.listPane}>
        {/* The count and the order in body ink at 600, the rest of the
            sentence at body weight (critique fix 3: three bold lines above
            the list on a phone). One live region, one sentence, as before. */}
        <p className={styles.status} role="status" aria-live="polite" aria-atomic="true">
          {today === null ? (
            <>
              <strong>{`${countWords(open, 'deadline or start date', 'deadlines and start dates')}${kindWords}, in date order.`}</strong>
              {`${groupWords}${countryWords}${
                beforeClock!.closed.length > 0
                  ? ` ${beforeClock!.closed.length} that had closed by our last update ${beforeClock!.closed.length === 1 ? 'is' : 'are'} listed at the end.`
                  : ''
              }`}
            </>
          ) : (
            <>
              <strong>{`${open.toLocaleString('en-US')} still open${kindWords}, soonest first.`}</strong>
              {`${groupWords}${countryWords}${
                closingSoonCount > 0
                  ? ` ${closingSoonCount.toLocaleString('en-US')} ${closingSoonCount === 1 ? 'closes' : 'close'} in the next 14 days${
                      closingToday > 0 ? `, ${closingToday} of them today` : ''
                    }.`
                  : ''
              }`}
              {/* On a phone the strip under this line counts the weeks; the
                  closed ones have their own heading at the end (review 2:
                  the line kept the soonest date off the first screen). */}
              {groups!.passed.length > 0 ? (
                <span className={styles.statusExtra}>
                  {` ${groups!.passed.length} recently closed ${groups!.passed.length === 1 ? 'is' : 'are'} listed at the end.`}
                </span>
              ) : null}
            </>
          )}
        </p>

      {groups ? <WeekStrip rows={openRows} today={today!} /> : null}

      {groups === null ? (
        <>
          {months.map((group) => (
            <section key={group.month} className={styles.group} aria-labelledby={`month-${group.month}`}>
              <h2 id={`month-${group.month}`} className={styles.groupTitle}>
                {group.label} <span className={styles.groupCount}>{group.windows.length}</span>
              </h2>
              {list(group.windows)}
            </section>
          ))}
          {beforeClock!.closed.length > 0 && updated ? (
            <section className={styles.group} aria-labelledby="closed-before-update">
              <h2 id="closed-before-update" className={styles.groupTitle}>
                Closed before our last update{' '}
                <span className={styles.groupRange}>{formatDay(updated)}</span>
              </h2>
              <p className={styles.groupNote}>
                Their dates had passed when we last updated the Landscape, newest first. Many open
                again on the same page next year.
              </p>
              {list(beforeClock!.closed, {newestFirst: true, closed: true})}
            </section>
          ) : null}
        </>
      ) : (
        <>
          <section className={styles.group} aria-labelledby="this-week">
            <h2 id="this-week" className={styles.groupTitle}>
              This week{' '}
              <span className={styles.groupRange}>{rangeWords(today!, addDays(today!, 6))}</span>
            </h2>
            {groups.thisWeek.length > 0 ? list(groups.thisWeek) : empty('Nothing here closes in the next seven days.')}
          </section>
          <section className={styles.group} aria-labelledby="next-week">
            <h2 id="next-week" className={styles.groupTitle}>
              Next week{' '}
              <span className={styles.groupRange}>{rangeWords(addDays(today!, 7), addDays(today!, 13))}</span>
            </h2>
            {groups.nextWeek.length > 0 ? list(groups.nextWeek) : empty('Nothing here closes in the week after.')}
          </section>
          <section className={styles.group} aria-labelledby="later">
            <h2 id="later" className={styles.groupTitle}>
              Later <span className={styles.groupRange}>from {formatDay(addDays(today!, 14), {year: false})}</span>
            </h2>
            {groups.later.length > 0
              ? byMonth(groups.later).map((month) => (
                  <div key={month.month}>
                    <h3 className={styles.monthTitle}>{month.label}</h3>
                    {list(month.windows)}
                  </div>
                ))
              : empty('Nothing further ahead matches.')}
          </section>
          <section className={styles.group} aria-labelledby="recently-closed">
            <h2 id="recently-closed" className={styles.groupTitle}>
              Recently closed — watch for the next round
            </h2>
            <p className={styles.groupNote}>
              Deadlines that have passed, newest first, until we check them again. Many open again
              on the same page next year. A cohort&apos;s date can be the day it starts; its note
              says whether late joiners are accepted.
            </p>
            {groups.passed.length > 0 ? (
              <details className={styles.fold}>
                <summary>Show the {groups.passed.length} that closed</summary>
                {list(groups.passed, {newestFirst: true, closed: true})}
              </details>
            ) : (
              empty('None.')
            )}
          </section>
        </>
      )}

      <section className={styles.about} aria-labelledby="about-this-list">
        <h2 id="about-this-list" className={styles.aboutTitle}>
          About this list
        </h2>
        <ul>
          <li>
            Every deadline, cohort date and closing date on the Landscape — scholarships and grants,
            courses and training, calls for computing time, contests and events, and tools being
            shut down — whatever they cost. Nothing is ranked: the list is in date order only.
          </li>
          <li>
            Your device&apos;s date decides what counts as this week and what has closed. A date
            counts as passed only once that day is over both on your device and in UTC, so nothing
            is called closed while it is still that date where you are. Most calls close at a set
            time on their last day, and the provider may be in another time zone, so on the day
            itself check the time on the official page. The list itself is the same for everyone.
          </li>
          <li>
            Dates move. Each one says the day we read it off the official page; check that page
            before you apply.
            {updated ? (
              <>
                {' '}
                We last updated the Landscape on{' '}
                <time dateTime={updated}>{formatDay(updated)}</time>.
              </>
            ) : null}
          </li>
          <li>
            <a href={allDates} type="text/calendar">
              Add every date to your calendar
            </a>{' '}
            — one .ics file, {windows.length} dates, each with a reminder three days before. Calendar
            apps can also subscribe to that address.
          </li>
          <li>
            Only want free or low-cost programs you can apply to?{' '}
            <Link to="/opportunity-navigator?status=apply-now">
              The Opportunity Navigator&apos;s deadline view
            </Link>{' '}
            narrows them by who you are and where you live. For what we added lately, see{' '}
            <Link to="/new">Recently added</Link>.
          </li>
        </ul>
      </section>
      </div>
    </div>
  );
}

export default function ClosingSoon({data}: {data: ClosingSoonData}): ReactNode {
  const allDates = useBaseUrl('/closing-soon/all-dates.ics');
  return (
    <Layout
      title="Closing soon"
      description="Every scholarship, course, call for computing time and event on the Landscape with a published date, soonest first, with who can apply and the cost as recorded.">
      {/* The site's own header (src/components/PageHeader) in the page
          measure, under the subject's tab row — the Navigator's top,
          so the two read as siblings (SITE-REVIEW items 2, 12). It replaces
          a grey band with an amber eyebrow and a 44px title in a 62rem
          column. */}
      <main className={styles.main}>
        <PageFrame>
          <PageHeader
            title="Closing soon"
            lead="Scholarships, courses, computing credits and events with a published date, soonest first. Each says what it costs and, where its record says, who can apply."
            meta={
              <p className={styles.headerMeta}>
                {data.updated ? (
                  <span>
                    Landscape last updated <time dateTime={data.updated}>{formatDay(data.updated)}</time>
                  </span>
                ) : null}
                <a className={styles.calendarLink} href={allDates} type="text/calendar">
                  Add every date to your calendar
                </a>
              </p>
            }
          />
          <Windows windows={data.windows} updated={data.updated} />
        </PageFrame>
      </main>
    </Layout>
  );
}
