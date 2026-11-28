/**
 * /opportunity-navigator — free and low-cost access for coding with AI,
 * starting from who you are (discovery round, 2026-10-30; DESIGN.md
 * "Opportunity Navigator").
 *
 * WHY THE PAGE CHANGED. It was a questionnaire: five selects ("What do you
 * need?", then "Who are you?" defaulting to "Prefer not to say") beside eight
 * need rows with one pick each, and nothing on screen said what anyone
 * receives. A student on ?need=students saw two picks — one of them for
 * teachers — and a closed fold of 72. People know who they are long before
 * they know our shelves, so the page now opens on one question with a door
 * per group, each naming what is inside; the group pages
 * (/opportunity-navigator/for/<audience>, plugins/opportunity-pages.js) list
 * every offer by what you receive, each with who qualifies, how to apply,
 * where and when. "What do you need?" stays, second, for a reader who knows
 * the thing and not the group.
 *
 * ADDRESSES THAT STILL WORK. ?audience=<group> opens that group's page, and
 * ?need=students the students' page, keeping every other key; any other
 * ?need= (support included), ?status=, ?account= or ?region= opens the need
 * view here, across groups, with who can apply on every row. Read after
 * mount: the build serves the landing to every address, which is also what a
 * reader without JavaScript gets — and it holds the complete catalogue in its
 * "Browse every…" fold, so every program is reachable without a script.
 */
import {useCallback, useEffect, useMemo, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {useHistory} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import rawFront from '@generated/opportunity-pages/default/opportunity-front.json';
import shelfSummaries from '@generated/materials-index/default/shelf-summaries.json';
import shelfPages from '@generated/materials-index/default/shelf-section-pages.json';
import {needFor} from '@site/plugins/lib/navigator-need';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {NEED_FILTER_VALUES, suggestedStarts, type Need, type NeedFilter} from '@site/src/data/opportunityFilters';
import type {MaterialEntry} from '@site/src/data/materials';
import {listenForHistoryNavigation, relativeUrl, updateQueryString} from '@site/src/data/navigatorUrlState';
import {readView, type View} from '@site/src/components/OpportunityViews/urlView';
import {readerToday} from '@site/src/lib/datePassed';
import {daysUntil, formatDay, relativeDayWords} from '@site/plugins/lib/window-dates';
import {AUDIENCES} from '@site/plugins/lib/opportunity-audiences';
import OfferBrowser, {navigatorGroups, useOpenGroup} from '@site/src/components/OpportunityViews/OfferBrowser';
import ProfileBar from '@site/src/components/OpportunityViews/ProfileBar';
import {DayWord, OfferLogo, OfferRow, whoToken} from '@site/src/components/OpportunityViews/parts';
import {useRefine} from '@site/src/components/OpportunityViews/useRefine';
import {HOW_WE_CHOOSE, closesOnItsDay, dayKind, type DateMeans, type Kind, type Offer, type Start} from '@site/src/components/OpportunityViews/model';
import {audienceDoor} from '@site/src/components/OpportunityAudience';
import {resolveCountry} from '@site/plugins/lib/access-countries';
import views from '@site/src/components/OpportunityViews/styles.module.css';
import own from './opportunity-navigator.module.css';

interface Door {
  key: string;
  count: number;
  named: {id: string; title: string}[];
  logos: {id: string; title: string; logo: string}[];
}

interface Front {
  total: number;
  doors: Door[];
  needs: {need: Need; count: number}[];
  windows: {id: string; title: string; permalink: string; date: string; cost: string; status: string; means?: DateMeans; aoe?: true; audience: string[]}[];
  catalogue: Offer[];
  kinds: Kind[];
}

const front = rawFront as Front;

/** The reader's side of each answer to "What do you need?", in the order
 * plugins/lib/navigator-need.js asks them. `support` only rides on old links. */
const NEED_TEXT: Record<Exclude<NeedFilter, 'any'>, () => string> = {
  build: () => translate({id: 'oppNav.filter.needBuild', message: 'Use or run an AI model, or host code (APIs, computing, hosting)'}),
  tools: () => translate({id: 'oppNav.filter.needTools', message: 'A free AI coding tool, plan or sandbox'}),
  learn: () => translate({id: 'oppNav.filter.needLearn', message: 'Learn or join free training'}),
  students: () => translate({id: 'oppNav.filter.needStudents', message: 'Offers for students and teachers'}),
  credits: () => translate({id: 'oppNav.filter.needCredits', message: 'Credits for my startup, lab or nonprofit'}),
  money: () => translate({id: 'oppNav.filter.needMoney', message: 'Money: grants and scholarships'}),
  // Named by what a reader looks for: the page never said internship,
  // fellowship or hackathon, which is what this answer holds (review
  // 2026-11-19: "Get experience or mentorship", and a student had to guess).
  experience: () => translate({id: 'oppNav.filter.needExperience.v2', message: 'Experience: internships, fellowships, hackathons, mentoring'}),
  people: () => translate({id: 'oppNav.filter.needPeople', message: 'Meet people or join a community'}),
  support: () => translate({id: 'oppNav.filter.needSupport', message: 'Funding or student support (credits, grants, student offers)'}),
};

/** One deferred chunk per need, loaded only when ?need= asks for it (a
 * named chunk, so it never rides in the landing's route payload). */
const NEED_MODULES: Record<string, () => Promise<{default: unknown}>> = {
  build: () => import(/* webpackChunkName: "opportunity-need-build" */ '@generated/opportunity-pages/default/opportunity-need-build.json'),
  tools: () => import(/* webpackChunkName: "opportunity-need-tools" */ '@generated/opportunity-pages/default/opportunity-need-tools.json'),
  learn: () => import(/* webpackChunkName: "opportunity-need-learn" */ '@generated/opportunity-pages/default/opportunity-need-learn.json'),
  students: () => import(/* webpackChunkName: "opportunity-need-students" */ '@generated/opportunity-pages/default/opportunity-need-students.json'),
  credits: () => import(/* webpackChunkName: "opportunity-need-credits" */ '@generated/opportunity-pages/default/opportunity-need-credits.json'),
  money: () => import(/* webpackChunkName: "opportunity-need-money" */ '@generated/opportunity-pages/default/opportunity-need-money.json'),
  experience: () => import(/* webpackChunkName: "opportunity-need-experience" */ '@generated/opportunity-pages/default/opportunity-need-experience.json'),
  people: () => import(/* webpackChunkName: "opportunity-need-people" */ '@generated/opportunity-pages/default/opportunity-need-people.json'),
  other: () => import(/* webpackChunkName: "opportunity-need-other" */ '@generated/opportunity-pages/default/opportunity-need-other.json'),
};

/** The modules one answer reads: an alias reads each need it covers, and
 * "every kind" reads them all. */
function modulesFor(need: NeedFilter): string[] {
  if (need === 'any') return Object.keys(NEED_MODULES);
  if (need === 'support') return ['credits', 'money', 'students'];
  return [need];
}

/** The section of the complete catalogue for one need (no-JS answers open it). */
function allSectionId(need: string | null): string {
  return `navigator-all-${need ?? 'other'}`;
}

/* ---------------------------------------------------------------- doors */

/** "?region=India" for the links a reader takes from here, when the field
 * holds a country (unknown text is not carried). */
function regionQuery(region: string): string {
  const country = resolveCountry(region);
  return country ? `?${new URLSearchParams({region: region.trim()}).toString()}` : '';
}

function Doors({region, profile}: {region: string; profile: ReactNode}): ReactNode {
  const doors = new Map(front.doors.map((door) => [door.key, door]));
  const primary = AUDIENCES.filter((audience) => audience.primary);
  const secondary = AUDIENCES.filter((audience) => !audience.primary && (doors.get(audience.key)?.count ?? 0) > 0);
  return (
    <section className={own.doorsSection} aria-labelledby="oppnav-doors">
      <h2 id="oppnav-doors" className={own.sectionTitle}>
        <Translate id="oppNav.doors.title">Who are you?</Translate>
      </h2>
      {/* Where you are, beside who: above the doors from 768px; on a phone
          after them, so a door is still on the first screen. */}
      <div className={own.doorsProfile}>{profile}</div>
      <ul className={own.doors} role="list" data-doors="">
        {primary.map((audience) => {
          const door = doors.get(audience.key);
          if (!door || door.count === 0) return null;
          const more = door.count - door.named.length;
          return (
            <li key={audience.key} className={own.door} data-door={audience.key}>
              <div className={own.doorHead}>
                <Link to={`/opportunity-navigator/for/${audience.key}${regionQuery(region)}`} className={own.doorLink}>
                  {audienceDoor(audience.key)}
                </Link>
                <span className={own.doorCount}>
                  {audience.key === 'anyone' ? (
                    <Translate id="oppNav.doors.countAnyone.v2" values={{count: door.count}}>
                      {'{count} offers, no status needed'}
                    </Translate>
                  ) : (
                    <Translate id="oppNav.doors.count" values={{count: door.count}}>
                      {'{count} offers'}
                    </Translate>
                  )}
                </span>
              </div>
              <p className={own.doorNames}>
                {door.named.map((offer, index) => (
                  <span key={offer.id}>
                    {index > 0 ? (index === door.named.length - 1 && more === 0 ? ' and ' : ', ') : null}
                    <span className={own.doorName}>{offer.title}</span>
                  </span>
                ))}
                {more > 0 ? (
                  <Translate id="oppNav.doors.more" values={{count: more}}>
                    {' and {count} more'}
                  </Translate>
                ) : null}
              </p>
              <span className={own.doorLogos} aria-hidden="true">
                {door.logos.map((logo) => (
                  <OfferLogo key={logo.id} src={logo.logo} size={28} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {secondary.length > 0 ? (
        <p className={own.otherDoors}>
          <span className={own.otherLabel}>
            <Translate id="oppNav.doors.also">Also for</Translate>
          </span>{' '}
          {secondary.map((audience, index) => {
            // Only the last word and the count wrap as one ("Recent /
            // graduates 7" left the count alone at a line start), and the
            // dot travels with the name after it, so at 200% text on a phone
            // a long name wraps inside itself (review 2: "School pupils and
            // young people 45" as one unbreakable piece ran 86px off a 390px
            // screen, and a dot sat alone on its line).
            const label = audienceDoor(audience.key);
            const cut = label.lastIndexOf(' ');
            return (
              <span key={audience.key}>
                {index > 0 ? <span aria-hidden="true">{'·\u00a0'}</span> : null}
                <Link to={`/opportunity-navigator/for/${audience.key}${regionQuery(region)}`} data-door={audience.key}>
                  {cut > 0 ? label.slice(0, cut + 1) : null}
                  <span className={own.pair}>{cut > 0 ? label.slice(cut + 1) : label}</span>
                </Link>
                {'\u00a0'}
                <span className={own.count}>{doors.get(audience.key)?.count}</span>
                {index < secondary.length - 1 ? ' ' : null}
              </span>
            );
          })}
        </p>
      ) : null}
    </section>
  );
}

/* ---------------------------------------------------------------- needs */

function Needs({hrefFor, onChoose}: {hrefFor: (need: Need) => string; onChoose: (need: Need) => void}): ReactNode {
  // The Guides index links straight here (/opportunity-navigator#oppnav-needs).
  useBrokenLinks().collectAnchor('oppnav-needs');
  return (
    <section className={own.needsSection} aria-labelledby="oppnav-needs">
      <h2 id="oppnav-needs" className={own.sectionTitle}>
        <Translate id="oppNav.needs.title">Or start from what you need</Translate>
      </h2>
      <ul className={own.needs} role="list" data-need-overview="">
        {front.needs.map(({need, count}) => (
          <li key={need} data-need={need}>
            <a
              href={hrefFor(need)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                onChoose(need);
              }}>
              <span className={own.needText}>{NEED_TEXT[need]()}</span>
              <span className={own.count}>{count}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------- closing soon */

/** The landing's dated windows: the next 14 days on the reader's clock, five
 * at most, each with who it is for (whole-site round, 2026-11-11: it showed
 * the next three, all "closes today", and no one could tell whom they were
 * for). A cohort's date says what it is only where its note does (dayKind). */
const SOON_DAYS = 14;
const SOON_SHOWN = 5;

/** Days left on the reader's clock; an Anywhere-on-Earth deadline runs to
 * the day after its date, as on /closing-soon. */
function daysLeftOf(window: Front['windows'][number], today: string): number {
  return daysUntil(today, window.date) + (window.aoe && closesOnItsDay(window) ? 1 : 0);
}

function ClosingSoonStrip({today}: {today: string | null}): ReactNode {
  const ahead = today ? front.windows.filter((window) => daysLeftOf(window, today) >= 0 && daysLeftOf(window, today) < SOON_DAYS) : [];
  const next = ahead.slice(0, SOON_SHOWN);
  return (
    <section className={own.soonSection} aria-labelledby="oppnav-soon">
      <div className={own.soonHead}>
        <h2 id="oppnav-soon" className={own.sectionTitleSmall}>
          <Translate id="oppNav.soon.title.v2">In the next 14 days</Translate>
        </h2>
        <Link to="/closing-soon">
          <Translate id="oppNav.soon.all">Every dated window, soonest first</Translate>
          <span aria-hidden="true"> →</span>
        </Link>
      </div>
      {next.length > 0 ? (
        <ul className={own.soon} role="list" data-closing-soon="">
          {next.map((window) => {
            const left = today ? daysLeftOf(window, today) : null;
            const kind = dayKind(window.status, window.means);
            const closing = kind === 'closes' || kind === 'apply-by';
            const who = whoToken({audience: window.audience ?? []});
            return (
              <li key={window.id}>
                <time dateTime={window.date} className={own.soonDay}>
                  {formatDay(window.date, {year: false})}
                </time>
                <span className={own.soonBody}>
                  <Link to={window.permalink}>{window.title}</Link>
                  <span className={own.soonMeta} data-day-kind={kind}>
                    {left !== null ? (
                      <span className={closing ? own.soonLeft : undefined}>
                        {closing ? (
                          // The strip's own capitalised pair: each row starts
                          // with its day word, like "Starts in 3 days" beside
                          // it (parts.tsx keeps the lower-case pair for use
                          // mid-sentence).
                          left === 0 ? (
                            <Translate id="oppNav.soon.closesToday">Closes today</Translate>
                          ) : (
                            <Translate id="oppNav.soon.closesIn" values={{when: relativeDayWords(left)}}>
                              {'Closes {when}'}
                            </Translate>
                          )
                        ) : (
                          <>
                            <DayWord kind={kind} passed={false} /> {left === 0 ? translate({id: 'oppNav.cell.today', message: 'today'}) : relativeDayWords(left)}
                          </>
                        )}
                      </span>
                    ) : null}
                    <span aria-hidden="true"> · </span>
                    <span className={who.stated ? undefined : own.soonUnstated}>
                      {who.stated ? who.words : translate({id: 'oppNav.soon.whoUnstated', message: 'Who can apply: not stated'})}
                    </span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : today ? (
        <p className={own.soonNone}>
          <Translate id="oppNav.soon.none">Nothing here has a date in the next 14 days.</Translate>
        </p>
      ) : null}
      {ahead.length > next.length ? (
        <p className={own.soonMore}>
          <Link to="/closing-soon">
            <Translate id="oppNav.soon.more" values={{count: ahead.length - next.length}}>
              {'{count} more in the next 14 days'}
            </Translate>
          </Link>
        </p>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------ catalogue */

/**
 * "Every offer, in one list" (whole-site round, 2026-11-11). With a script it
 * is one link to the searchable view (?need=any: 50 rows at a time, a search,
 * what you get, the country and timing). Without one, the plain complete list
 * is here, inside <noscript>, by the answer to "What do you need?" each gives,
 * in the closed row's anatomy (each name opens our page with every source);
 * the needs list above links each answer to its section. Until then the fold
 * held all 746 rows for every reader (122,633px open, no control at all).
 */
function Catalogue({today, everyHref, onEvery}: {today: string | null; everyHref: string; onEvery: () => void}): ReactNode {
  const groups = [
    ...front.needs.map(({need}) => ({need: need as string | null, rows: front.catalogue.filter((offer) => offer.need === need)})),
    {need: null, rows: front.catalogue.filter((offer) => offer.need === null)},
  ].filter((group) => group.rows.length > 0);
  return (
    <section className={own.catalogueSection} aria-labelledby="oppnav-all">
      <h2 id="oppnav-all" className={own.sectionTitleSmall}>
        <Translate id="oppNav.all.title.v2">Every offer, in one list</Translate>
      </h2>
      <p className={own.everyLink} data-every-link="">
        <a
          href={everyHref}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            onEvery();
          }}>
          <Translate id="oppNav.all.link" values={{count: front.catalogue.length.toLocaleString('en-US')}}>
            {'Search all {count}, 50 at a time'}
          </Translate>
        </a>{' '}
        <span className={own.everyNote}>
          <Translate id="oppNav.all.linkNote">with what you get, your country and when you can start.</Translate>
        </span>
      </p>
      <noscript>
        <details className={own.catalogue} data-catalogue="">
          <summary>
            <Translate id="oppNav.results.all" values={{count: front.catalogue.length.toLocaleString('en-US')}}>
              {'Browse every free and low-cost program ({count})'}
            </Translate>
          </summary>
          {groups.map(({need, rows}) => (
            <section key={need ?? 'other'} aria-labelledby={allSectionId(need)} className={own.catalogueGroup}>
              <h3 id={allSectionId(need)} className={own.catalogueTitle}>
                {need ? NEED_TEXT[need as Need]() : <Translate id="oppNav.all.other">Programs that answer none of these</Translate>}{' '}
                <span className={own.count}>{rows.length.toLocaleString('en-US')}</span>
              </h3>
              <ul className={views.rows} role="list">
                {rows.map((offer) => (
                  <OfferRow key={offer.id} offer={offer} today={today} detail={false} />
                ))}
              </ul>
            </section>
          ))}
        </details>
      </noscript>
    </section>
  );
}

/* ------------------------------------------------------------ need view */

/** The Opportunities shelves one answer covers, with how many entries each
 * page lists (fixes/opportunities C4, 2026-11-11): the money answer said "67
 * offers" while its funding shelf lists 157, and nothing said why — the
 * Navigator lists only routes whose access is checked and free or low-cost. */
function shelvesFor(need: NeedFilter): {key: string; label: string; count: number; href: string}[] {
  if (need === 'any') return [];
  const summaries = shelfSummaries as unknown as Record<string, {label: string; count: number}>;
  const pages = shelfPages as Record<string, string>;
  return Object.keys(pages)
    .filter((key) => summaries[key] && needFor({section: 'opportunities', group: null, shelf: key}) === need)
    .map((key) => ({key, label: summaries[key]!.label, count: summaries[key]!.count, href: pages[key]!}));
}

/** The Featured rows and shelf starts for one answer (suggestedStarts, the
 * function every opportunity starting point uses), as the receipts of
 * "Suggested starting points". */
function needStarts(need: NeedFilter) {
  return (rows: Offer[], {today, region}: {today: string | null; region: string}): Start[] => {
    const entries = rows.map((offer) => ({
      ...offer,
      landmark: offer.pick ? offer.pick.reason : null,
      recommendedFor: offer.pick?.reason ?? null,
    })) as unknown as MaterialEntry[];
    const {starts} = suggestedStarts(entries, need, {today, region, limit: 3});
    return starts.map(({entry, question}) => {
      const offer = rows.find((row) => row.permalink === entry.permalink)!;
      return question === null && offer.pick
        ? {offer, reason: {kind: 'pick' as const, text: offer.pick.reason, reviewed: offer.pick.reviewed}}
        : {offer, reason: {kind: 'question' as const, text: question ?? ''}};
    });
  };
}

function NeedView({need, onChooseNeed}: {need: NeedFilter; onChooseNeed: (need: NeedFilter) => void}): ReactNode {
  const {refine, ready, update} = useRefine();
  const [today, setToday] = useState<string | null>(null);
  const [rows, setRows] = useState<Offer[] | null>(null);
  const [questionOrder, setQuestionOrder] = useState<string[]>([]);
  useEffect(() => setToday(readerToday()), []);
  useEffect(() => {
    let live = true;
    setRows(null);
    Promise.all(modulesFor(need).map((key) => NEED_MODULES[key]!())).then((modules) => {
      if (!live) return;
      const loaded = modules.map((module) => module.default as {rows: Offer[]; shelves?: Record<string, {groups: {key: string}[]}>});
      setRows(loaded.flatMap((module) => module.rows));
      // The shelves' own question order, for the kinds' groups (C3).
      setQuestionOrder([
        ...new Set(loaded.flatMap((module) => Object.entries(module.shelves ?? {}).flatMap(([shelf, info]) => info.groups.map((group) => `${shelf}/${group.key}`)))),
      ]);
    });
    return () => {
      live = false;
    };
  }, [need]);
  const startsFor = useMemo(() => needStarts(need), [need]);
  const shelves = useMemo(() => shelvesFor(need), [need]);
  const title = need === 'any' ? translate({id: 'oppNav.need.everything', message: 'Every free and low-cost program'}) : NEED_TEXT[need]();
  return (
    <>
      <PageHeader
        id="navigator-results"
        kicker={
          <Link to="/opportunity-navigator" className={views.back}>
            <span aria-hidden="true">‹ </span>
            <Translate id="oppNav.backNavigator">Opportunity Navigator</Translate>
          </Link>
        }
        title={title}
        lead={
          rows === null ? (
            <Translate id="oppNav.need.loading">Loading the offers…</Translate>
          ) : (
            // CHANGED 2026-10-31 (terms round): "for every group" could read as
            // "open to every group"; the view gathers offers ACROSS groups,
            // and each row says whom it is for.
            <Translate id="oppNav.need.lead.v3" values={{count: rows.length.toLocaleString('en-US')}}>
              {'{count} offers across all groups, by what you get, each with who it is for and where.'}
            </Translate>
          )
        }
        meta={
          <p>
            <Translate id="oppNav.need.meta">Checked against each provider’s own page.</Translate>
            {shelves.length > 0 ? (
              <span data-need-shelves="">
                {' '}
                <Translate id="oppNav.need.shelves">
                  Only free or low-cost routes whose access we have checked are here; the shelf lists every entry:
                </Translate>{' '}
                {shelves.map((shelf, index) => (
                  <span key={shelf.key}>
                    {index > 0 ? ', ' : null}
                    <Link to={shelf.href}>{shelf.label}</Link> <span className={own.count}>{shelf.count}</span>
                  </span>
                ))}
                .
              </span>
            ) : null}{' '}
            <Link to={HOW_WE_CHOOSE}>
              <Translate id="oppNav.starts.how">How we choose</Translate>
            </Link>
          </p>
        }
        actions={
          // Every offer has its own "What you get" beside its search; a
          // second control for the same answer up here only competed with it
          // (review round 1). The needs are one step back, on the landing.
          need === 'any' ? undefined : (
            <div className={views.groupSwitch}>
              <label htmlFor="oppnav-need">
                <Translate id="oppNav.filter.need">What do you need?</Translate>
              </label>
              <select id="oppnav-need" value={need} onChange={(event) => onChooseNeed(event.target.value as NeedFilter)}>
                <option value="any">{translate({id: 'oppNav.filter.needAny', message: 'Show every kind of access'})}</option>
                {NEED_FILTER_VALUES.filter((value) => value !== 'any' && (value !== 'support' || need === 'support')).map((value) => (
                  <option key={value} value={value}>
                    {NEED_TEXT[value as Exclude<NeedFilter, 'any'>]()}
                  </option>
                ))}
              </select>
            </div>
          )
        }
      />
      {rows === null ? (
        <p className={own.loading} aria-busy="true">
          <Translate id="oppNav.need.loadingRows">Loading…</Translate>
        </p>
      ) : (
        <OfferBrowser
          rows={rows}
          kinds={front.kinds}
          audience={null}
          need={need}
          startsFor={startsFor}
          questionOrder={questionOrder}
          refine={{...refine, need}}
          update={(patch, mode) => update({...patch, need: patch.need ?? need}, mode)}
          ready={ready}
          today={today}
          aside={
            need === 'tools' ? (
              <p className={own.aside} data-chat-chooser="">
                <Translate id="oppNav.results.chatChooserLead">To try AI in your browser:</Translate>{' '}
                <Link to="/docs/tools/chat-assistants" className={own.asideLink}>
                  <Translate id="oppNav.results.chatChooserLink">Compare chat assistants with free routes</Translate>
                  <span aria-hidden="true"> →</span>
                </Link>{' '}
                <span className={own.asideNote}>
                  <Translate id="oppNav.results.chatChooserTerms">
                    Check each tool's access terms; that guide is separate from these program filters.
                  </Translate>
                </span>
              </p>
            ) : null
          }
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ page */

/** The landing's "For [Any group] in [country]": the same bar as every
 * other view; choosing a group opens its page, as its door does. */
function LandingProfile({region, setRegion, ready}: {region: string; setRegion: (text: string) => void; ready: boolean}): ReactNode {
  const openGroup = useOpenGroup();
  return (
    <ProfileBar
      ready={ready}
      group={{id: 'oppnav-audience', value: '', options: navigatorGroups(true), onChange: openGroup}}
      country={{
        id: 'oppnav-region',
        value: region,
        counts: null,
        onChange: (text) => {
          setRegion(text);
          const query = updateQueryString(window.location.search, {region: {value: text.trim(), fallback: ''}});
          window.history.replaceState(window.history.state, '', relativeUrl(window.location.pathname, query, window.location.hash));
        },
        knownNote: (country) => (
          <Translate id="oppNav.country.landingNote" values={{country}}>
            {'Each group’s page puts offers that name {country} first and hides those for other places only.'}
          </Translate>
        ),
      }}
    />
  );
}

function Navigator(): ReactNode {
  const history = useHistory();
  const groupBase = useBaseUrl('/opportunity-navigator/for/');
  const [view, setView] = useState<View>({kind: 'landing'});
  const [mounted, setMounted] = useState(false);
  const [today, setToday] = useState<string | null>(null);
  const [region, setRegion] = useState('');
  useEffect(() => {
    setToday(readerToday());
    const read = () => {
      const {view: next, redirect} = readView(window.location.search);
      if (redirect !== null) {
        history.replace(`${groupBase}${redirect}${window.location.hash}`);
        return;
      }
      setRegion(new URLSearchParams(window.location.search).get('region') ?? '');
      setView(next);
    };
    read();
    setMounted(true);
    return listenForHistoryNavigation(window, read);
  }, [history, groupBase]);

  // Choosing a need is a step Back undoes (navigatorUrlState: choosing pushes).
  const chooseNeed = useCallback((need: NeedFilter) => {
    if (need === 'students') {
      const rest = updateQueryString(window.location.search, {need: {value: 'any', fallback: 'any'}}, ['card', 'audience']);
      history.push(`${groupBase}students${rest ? `?${rest}` : ''}`);
      return;
    }
    // Every kind (?need=any) is a view of its own, so it is written out.
    const query = updateQueryString(window.location.search, {need: {value: need, fallback: need === 'any' ? '' : 'any'}}, ['card', 'audience']);
    window.history.pushState(window.history.state, '', relativeUrl(window.location.pathname, query, ''));
    setView({kind: 'need', need});
    window.requestAnimationFrame(() => {
      window.scrollTo({top: 0});
      const heading = document.getElementById('navigator-results');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({preventScroll: true});
    });
  }, [history, groupBase]);

  if (view.kind === 'need') return <NeedView need={view.need} onChooseNeed={chooseNeed} />;
  return (
    <>
      <PageHeader
        title={<Translate id="oppNav.title.v3">Find free AI tools, credit and training</Translate>}
        lead={
          <Translate id="oppNav.intro.v5">
            Student plans, cloud and model credit, research computing, courses and funding. Who you are decides most of
            what you can get, so start there.
          </Translate>
        }
        meta={
          <p>
            <Translate id="oppNav.meta.line.v3" values={{count: front.total.toLocaleString('en-US')}}>
              {'{count} free and low-cost offers, each checked against the provider’s own page.'}
            </Translate>{' '}
            <Link to={HOW_WE_CHOOSE}>
              <Translate id="oppNav.starts.how">How we choose</Translate>
            </Link>
          </p>
        }
      />
      <Doors region={region} profile={<LandingProfile region={region} setRegion={setRegion} ready={mounted} />} />
      <div className={own.lower}>
        <Needs
          // Without JavaScript an answer opens its own part of the complete
          // list below; once mounted it is the answer's address.
          hrefFor={(need) =>
            mounted ? relativeUrl(currentPath(), `need=${need}${regionQuery(region).replace('?', '&')}`, '') : `#${allSectionId(need)}`
          }
          onChoose={chooseNeed}
        />
        <ClosingSoonStrip today={today} />
      </div>
      <Catalogue
        today={today}
        // Without a script the link would only reload the landing; the
        // complete list under it is the no-script answer.
        everyHref={mounted ? relativeUrl(currentPath(), `need=any${regionQuery(region).replace('?', '&')}`, '') : '#oppnav-all'}
        onEvery={() => chooseNeed('any')}
      />
      <p className={views.afterList}>
        <Translate id="oppNav.results.honesty.v2">
          This covers free and low-cost programs whose access we’ve checked. For paid programs, ones marked “Cost
          unknown” and ones no longer offered,
        </Translate>{' '}
        <Link to="/landscape#opportunities">
          <Translate id="oppNav.results.browseInventory">see every opportunity on the Landscape</Translate>
        </Link>{' '}
        <Translate id="oppNav.results.or">or</Translate>{' '}
        <Link to="/docs/opportunities">
          <Translate id="oppNav.results.readGuides">read our Opportunity guides</Translate>
        </Link>
        .
      </p>
    </>
  );
}

/** The page's own path, for the needs' links once mounted. */
function currentPath(): string {
  return typeof window === 'undefined' ? '' : window.location.pathname;
}

export default function OpportunityNavigator(): ReactNode {
  return (
    <Layout
      title={translate({id: 'oppNav.meta.title', message: 'Opportunity Navigator'})}
      description={translate({
        id: 'oppNav.meta.description.v2',
        message:
          'Free and low-cost AI coding tools, credit, research computing, training and funding — by who you are, with who qualifies, how to apply, where and when.',
      })}>
      <main className={views.main}>
        <PageFrame>
          <Navigator />
        </PageFrame>
      </main>
    </Layout>
  );
}
