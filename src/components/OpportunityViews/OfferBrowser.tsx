/**
 * The body of an audience page and of a need view (discovery round,
 * 2026-10-30; whole-site round, 2026-11-11): who and where you are, how it
 * works for your group, where to start, two optional refinements, then every
 * offer by what you receive — split by the shelves' own reader questions
 * where a kind is long — five rows per kind until the reader asks for all.
 *
 * Server-rendered whole: every row and its open state is in the HTML, inside
 * native <details>, and the rows past a kind's fold are in it too (shown
 * without JavaScript), so the page reads and works without a script (the
 * refinements need one, and say so). Keyboard order is screen order: the
 * kinds' jump links, then each kind's rows top to bottom, each row's name
 * and its chevron, then "Show all N". */
import React, {useEffect, useMemo, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {foldRegion, type NeedFilter} from '@site/src/data/opportunityFilters';
import {type CountryCounts} from './CountryField';
import ProfileBar, {audienceDoor, navigatorGroups} from './ProfileBar';
import {useHistory} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import shelfSectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import {needFor} from '@site/plugins/lib/navigator-need';
import {relativeUrl, updateQueryString} from '@site/src/data/navigatorUrlState';
import {refineQuery} from './useRefine';
import {AUDIENCES, GENERAL_TOOLS, HOME_QUESTIONS, groupByKind, kindOrder} from '@site/plugins/lib/opportunity-audiences';
import {
  STATUS_VALUES,
  chosenCountry,
  fitFor,
  kindLabel,
  orderRows,
  refineRows,
  statusWords,
  type Kind,
  type Offer,
  type Refine,
  type Start,
  type StatusFilter,
} from './model';
import {ColumnHeads, OfferRow, StartHere} from './parts';

/** The funding shelf's own page, from the shelves' homes (one page, or no
 * link: a need with several homes is not shortened to one of them). */
const FUNDING_PAGES = [
  ...new Set(
    Object.entries(shelfSectionPages as Record<string, string>)
      .filter(([shelf]) => needFor({section: 'opportunities', group: null, shelf}) === 'money')
      .map(([, page]) => page),
  ),
];
import {foldAtLeast} from '@site/plugins/lib/fold-rule';
import Icon from '@site/src/components/Icon';
import styles from './styles.module.css';

/** Rows a kind shows before "Show all N" (whole-site round, 2026-11-11:
 * the students' page was 17,800px, every kind in full). */
const KIND_SHOWN = 5;
/** A fold that would hide one row hides nothing. */
const KIND_MIN_HIDDEN = 2;
/** "?region=India&status=start-now" from the refinements another
 * Opportunities page reads ('' when none is set; unknown country text is
 * not carried). */
function refineCarry(refine: Refine): string {
  const params = new URLSearchParams();
  if (chosenCountry(refine)) params.set('region', refine.region.trim());
  if (refine.status !== 'any') params.set('status', refine.status);
  if (refine.noApplication) params.set('account', 'no-application');
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** One list of rows under the Who · Where · When heads; the rows from
 * `foldFrom` on are past the kind's fold. */
function Rows({
  rows,
  today,
  region,
  foldFrom = Infinity,
}: {
  rows: readonly Offer[];
  today: string | null;
  region: string;
  foldFrom?: number;
}): ReactNode {
  return (
    <ul className={styles.rows} role="list">
      {rows.map((offer, index) => (
        <OfferRow key={offer.id} offer={offer} today={today} region={region} beyond={index >= foldFrom} />
      ))}
    </ul>
  );
}

/** A question group's count; "1 of 2" when the kind's fold cuts through
 * it, so the count agrees with the rows shown (review 2). Without a script
 * every row shows, and so does the plain count (the noscript style in
 * KindSection hides the "1 of" part). */
function GroupCount({total, foldFrom}: {total: number; foldFrom: number}): ReactNode {
  const shown = Math.min(total, foldFrom);
  return (
    <span className={styles.count} data-group-count="">
      {shown > 0 && shown < total ? (
        <span className={styles.shownOf}>
          {translate({id: 'oppNav.list.groupShownOf', message: '{shown} of '}, {shown})}
        </span>
      ) : null}
      {total}
    </span>
  );
}

function KindSection({
  kind,
  label,
  rows,
  groups,
  today,
  region,
  note,
}: {
  note?: ReactNode;
  kind: string;
  label: string;
  rows: readonly Offer[];
  groups: {key: string; text: string | null; rows: Offer[]}[];
  today: string | null;
  region: string;
}): ReactNode {
  const [all, setAll] = useState(false);
  const id = `get-${kind}`;
  const general = groups.find((group) => group.key === GENERAL_TOOLS);
  // Five rows of the kind, in the order its groups come (the starts and the
  // rows naming the reader's country lead), then "Show all N". Every row is
  // in the HTML; the rest are hidden until asked, and shown without a script.
  // The general tools (ChatGPT, Claude, Gemini…) keep five of their own: on
  // "A free AI coding tool" they are what many readers came for, and the
  // programmes above them would otherwise fold them away.
  const generalCount = general?.rows.length ?? 0;
  const programmeCount = rows.length - generalCount;
  const shownProgrammes = all ? programmeCount : foldAtLeast(programmeCount, KIND_SHOWN, KIND_MIN_HIDDEN);
  const shownGeneral = all ? generalCount : foldAtLeast(generalCount, KIND_SHOWN, KIND_MIN_HIDDEN);
  const shown = shownProgrammes + shownGeneral;
  const folds = shownProgrammes < programmeCount || shownGeneral < generalCount;
  let before = 0;
  const placed = groups.map((group) => {
    if (group.key === GENERAL_TOOLS) return {group, foldFrom: shownGeneral};
    const foldFrom = Math.max(0, shownProgrammes - before);
    before += group.rows.length;
    return {group, foldFrom};
  });
  const single = !(groups.length > 1 || general);
  const groupBlock = ({group, foldFrom}: (typeof placed)[number]) =>
    group.key === GENERAL_TOOLS ? (
      <div
        key={GENERAL_TOOLS}
        className={clsx(styles.question, styles.generalTools, foldFrom === 0 && styles.beyond)}
        data-question={GENERAL_TOOLS}
        data-general-tools=""
        data-beyond={foldFrom === 0 ? '' : undefined}>
        <h3 className={styles.questionTitle}>
          <Translate id="oppNav.list.generalTools">General AI tools</Translate>{' '}
          <GroupCount total={group.rows.length} foldFrom={foldFrom} />
        </h3>
        <p className={styles.generalNote}>
          <Translate id="oppNav.list.generalToolsNote">
            Products with a free plan, not programs: there is no group to qualify for. Each sets its own country, age and
            account rules, which its row says.
          </Translate>
        </p>
        <Rows rows={group.rows} today={today} region={region} foldFrom={foldFrom} />
      </div>
    ) : (
      <div
        key={group.key || 'other'}
        className={clsx(styles.question, foldFrom === 0 && styles.beyond)}
        data-question={group.key || 'other'}
        data-beyond={foldFrom === 0 ? '' : undefined}>
        <h3 className={styles.questionTitle}>
          {group.text ??
            (general && groups.length === 2 ? (
              // The one programme list beside the general tools: it is
              // not "other" anything, it is the programs.
              <Translate id="oppNav.list.programs">Programs</Translate>
            ) : (
              <Translate id="oppNav.list.otherRoutes">Other routes</Translate>
            ))}
          {/* A no-break space: the count never starts a line alone. */}
          {'\u00a0'}
          <GroupCount total={group.rows.length} foldFrom={foldFrom} />
        </h3>
        <Rows rows={group.rows} today={today} region={region} foldFrom={foldFrom} />
      </div>
    );
  return (
    <section id={id} className={styles.kind} aria-labelledby={`${id}-title`} data-kind-section={kind} data-folded={folds ? '' : undefined}>
      <div className={styles.kindHead}>
        <h2 id={`${id}-title`} className={styles.kindTitle}>
          {label} <span className={styles.count}>{rows.length.toLocaleString('en-US')}</span>
        </h2>
      </div>
      {note ? <p className={styles.kindNote}>{note}</p> : null}
      {/* Who · Where · When once per kind, held under the navbar while its
          rows scroll (review 2: printed above each of 25 groups). */}
      <ColumnHeads />
      {single ? (
        <Rows rows={rows} today={today} region={region} foldFrom={shown} />
      ) : (
        placed.map(groupBlock)
      )}
      {folds || all ? (
        <>
          <noscript>
            {/* Without a script every row is listed, and nothing folds. */}
            <style>{`.${styles.beyond}{display:revert!important}.${styles.showAll},.${styles.shownOf}{display:none!important}`}</style>
          </noscript>
          <button
            type="button"
            className={styles.showAll}
            aria-expanded={all}
            aria-controls={id}
            onClick={() => setAll((value) => !value)}
            data-show-all={kind}>
            {all ? (
              <Translate id="oppNav.list.showFewer">Show fewer</Translate>
            ) : (
              <Translate id="oppNav.list.showAll" values={{count: rows.length.toLocaleString('en-US')}}>
                {'Show all {count}'}
              </Translate>
            )}
            <Icon name="chevron-down" size={16} className={clsx(styles.showAllIcon, all && styles.showAllOpen)} />
          </button>
        </>
      ) : null}
    </section>
  );
}

/** Rows "Every offer" shows at a time. */
const FLAT_PAGE = 50;

/** The words a search looks in: name, what you get, maker, where. */
function searchText(offer: Offer): string {
  return foldRegion([offer.title, offer.get.text, offer.maker?.label ?? '', offer.access.region ?? ''].join(' '));
}

/**
 * "Every offer" (?need=any; whole-site round, 2026-11-11): every free and
 * low-cost offer as one list in the stated order, narrowed by a search, by
 * what you get and by the profile and refinements above, 50 rows at a time.
 * It was a fold of 746 rows (122,633px open) with no control at all; that
 * plain list stays on the landing for a reader without JavaScript only.
 * The search and the kind ride in the address (?q=, ?kind=), replaced as
 * the reader types, so a view can be sent.
 */
function FlatList({
  rows,
  kinds,
  today,
  region,
  more,
}: {
  rows: readonly Offer[];
  kinds: Map<string, Kind>;
  today: string | null;
  region: string;
  /** The timing and application fields, in the same bar (review 2). */
  more: ReactNode;
}): ReactNode {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [shown, setShown] = useState(FLAT_PAGE);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get('q') ?? '');
    setKind(params.get('kind') ?? '');
  }, []);
  const write = (patch: {q?: string; kind?: string}) => {
    const next = {q: patch.q ?? query, kind: patch.kind ?? kind};
    const search = updateQueryString(window.location.search, {q: {value: next.q.trim(), fallback: ''}, kind: {value: next.kind, fallback: ''}});
    window.history.replaceState(window.history.state, '', relativeUrl(window.location.pathname, search, window.location.hash));
  };
  const present = useMemo(() => [...kinds.keys()].filter((key) => rows.some((offer) => offer.kind === key)), [kinds, rows]);
  const words = foldRegion(query).split(' ').filter(Boolean);
  const matches = useMemo(
    () => rows.filter((offer) => (kind === '' || offer.kind === kind) && words.every((word) => searchText(offer).includes(word))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, kind, query],
  );
  useEffect(() => setShown(FLAT_PAGE), [rows, kind, query]);
  const left = matches.length - shown;
  return (
    <section className={styles.kind} aria-labelledby="oppnav-every" data-every="">
      <h2 id="oppnav-every" className={styles.kindTitle}>
        <Translate id="oppNav.every.title">Every offer</Translate>{' '}
        <span className={styles.count}>{matches.length.toLocaleString('en-US')}</span>
      </h2>
      <div className={styles.everyBar}>
        <div className={styles.refineField}>
          <label htmlFor="oppnav-search">
            <Translate id="oppNav.every.search">Search</Translate>
          </label>
          <input
            id="oppnav-search"
            type="search"
            value={query}
            placeholder={translate({id: 'oppNav.every.placeholder', message: 'Name, provider or what you get'})}
            onChange={(event) => {
              setQuery(event.target.value);
              write({q: event.target.value});
            }}
          />
        </div>
        <div className={styles.refineField}>
          <label htmlFor="oppnav-kind">
            <Translate id="oppNav.every.kind">What you get</Translate>
          </label>
          <select
            id="oppnav-kind"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              write({kind: event.target.value});
            }}>
            <option value="">{translate({id: 'oppNav.every.kindAll', message: 'Every kind'})}</option>
            {present.map((key) => (
              <option key={key} value={key}>
                {kindLabel(kinds.get(key) ?? {key, label: key})}
              </option>
            ))}
          </select>
        </div>
        {more}
      </div>
      {matches.length === 0 ? (
        <p className={styles.noStart} data-every-empty="">
          <Translate id="oppNav.every.empty">Nothing here matches that search. Try fewer words, or every kind.</Translate>
        </p>
      ) : (
        <>
          <ColumnHeads />
          <ul className={styles.rows} role="list">
            {matches.slice(0, shown).map((offer) => (
              <OfferRow key={offer.id} offer={offer} today={today} region={region} />
            ))}
          </ul>
          {left > 0 ? (
            <button type="button" className={styles.showAll} onClick={() => setShown((count) => count + FLAT_PAGE)} data-every-more="">
              <Translate id="oppNav.every.more" values={{count: Math.min(FLAT_PAGE, left), left: left.toLocaleString('en-US')}}>
                {'Show {count} more · {left} left'}
              </Translate>
              <Icon name="chevron-down" size={16} className={styles.showAllIcon} />
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

/** One line of what is inside, as jump links; a sticky rail from 1200px. */
function KindNav({
  sections,
  kinds,
  anyoneCount,
}: {
  sections: {kind: string; rows: Offer[]}[];
  kinds: Map<string, Kind>;
  anyoneCount: number;
}): ReactNode {
  return (
    <nav className={styles.kindNav} aria-label={translate({id: 'oppNav.kinds.nav', message: 'What you can get'})} data-kind-nav="">
      <p className={styles.kindNavTitle} aria-hidden="true">
        <Translate id="oppNav.kinds.nav">What you can get</Translate>
      </p>
      <ul role="list">
        {sections.map(({kind, rows}) => (
          <li key={kind}>
            <a href={`#get-${kind}`}>
              <span>{kindLabel(kinds.get(kind) ?? {key: kind, label: kind})}</span>{' '}
              <span className={styles.count}>{rows.length}</span>
            </a>
          </li>
        ))}
        {anyoneCount > 0 ? (
          <li className={styles.kindNavAlso}>
            <a href="#open-to-anyone">
              <span>
                <Translate id="oppNav.kinds.also">Open to anyone, too</Translate>
              </span>{' '}
              <span className={styles.count}>{anyoneCount}</span>
            </a>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

/** The Navigator's other answers a student needs, in the words a student
 * uses for them (journey review, 2026-11-11: the student's answer was spread
 * over five doors that did not link to each other). */
const NEED_DOOR: Record<string, () => string> = {
  tools: () => translate({id: 'oppNav.guide.door.tools', message: 'Free AI coding tools'}),
  build: () => translate({id: 'oppNav.guide.door.build', message: 'Model access and cloud credit'}),
  experience: () => translate({id: 'oppNav.guide.door.experience', message: 'Experience and mentorship'}),
  people: () => translate({id: 'oppNav.guide.door.people', message: 'Communities'}),
};

export interface AudienceGuide {
  /** "For students", the page's title, said as "How it works for students". */
  group: string;
  /** The group's own guide pages, titles read from their front matter. */
  guides: {to: string; title: string}[];
  /** Other Navigator answers to link (students). */
  needs: string[];
}

/**
 * "How it works for students": three steps in one ruled row — check that
 * you qualify (the group's own guide pages), claim a starting point (the rows
 * below), fill the gap (every kind, and for students the Navigator's other
 * answers). The steps say what to do in order; the pages they link explain.
 */
function GuideStrip({
  guide,
  startCount,
  total,
  firstKind,
  carry,
}: {
  guide: AudienceGuide;
  startCount: number;
  total: number;
  firstKind: string | null;
  /** "?region=India" for the links that leave the page. */
  carry: string;
}): ReactNode {
  return (
    <section className={styles.guide} aria-labelledby="oppnav-guide" data-guide="">
      <h2 id="oppnav-guide" className={styles.guideTitle}>
        <Translate id="oppNav.guide.title" values={{group: guide.group}}>
          {'How it works {group}'}
        </Translate>
      </h2>
      <ol className={styles.guideSteps} role="list">
        <li className={styles.guideStep} data-guide-step="qualify">
          <h3 className={styles.guideStepTitle}>
            <Translate id="oppNav.guide.qualify">Check that you qualify</Translate>
          </h3>
          {guide.guides.length > 0 ? (
            <ul className={styles.guideLinks} role="list">
              {guide.guides.map((page) => (
                <li key={page.to}>
                  <Link to={page.to}>{page.title}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.guideText}>
              <Translate id="oppNav.guide.qualifyRows">Each offer says who qualifies, in the provider’s words.</Translate>
            </p>
          )}
        </li>
        <li className={styles.guideStep} data-guide-step="start">
          <h3 className={styles.guideStepTitle}>
            <Translate id="oppNav.guide.start">Claim a starting point</Translate>
          </h3>
          <p className={styles.guideText}>
            {startCount > 0 ? (
              <a href="#oppnav-starts-section">
                {startCount === 1 ? (
                  <Translate id="oppNav.guide.startOne.v2">One suggested starting point</Translate>
                ) : (
                  <Translate id="oppNav.guide.startMany.v2" values={{count: startCount}}>
                    {'{count} suggested starting points'}
                  </Translate>
                )}
              </a>
            ) : (
              <Translate id="oppNav.guide.startNone">None is suggested here today.</Translate>
            )}
            {startCount > 0 ? '. ' : ' '}
            <Translate id="oppNav.guide.startHow">Each is claimed on its own official page.</Translate>
          </p>
        </li>
        <li className={styles.guideStep} data-guide-step="gap">
          <h3 className={styles.guideStepTitle}>
            <Translate id="oppNav.guide.gap">Fill the gap</Translate>
          </h3>
          <p className={styles.guideText}>
            {firstKind ? (
              <a href={`#get-${firstKind}`}>
                <Translate id="oppNav.guide.gapAll" values={{count: total.toLocaleString('en-US')}}>
                  {'{count} offers by what you get'}
                </Translate>
              </a>
            ) : null}
            {guide.needs.length > 0 ? (
              <>
                {firstKind ? '. ' : null}
                <Translate id="oppNav.guide.gapAlso">Also:</Translate>{' '}
                {guide.needs.map((need, index) => (
                  <React.Fragment key={need}>
                    {index > 0 ? <span aria-hidden="true"> · </span> : null}
                    <Link to={`/opportunity-navigator?need=${need}${carry ? `&${carry.slice(1)}` : ''}`} data-guide-need={need}>
                      {NEED_DOOR[need]?.() ?? need}
                    </Link>
                  </React.Fragment>
                ))}
              </>
            ) : null}
          </p>
        </li>
      </ol>
    </section>
  );
}

/** The offers that need no status, one link away (they were appended under
 * every group as "Open to anyone, too": 117 rows on the students' page). */
function AnyoneLink({count, carry}: {count: number; carry: string}): ReactNode {
  return (
    <section id="open-to-anyone" className={styles.anyone} aria-labelledby="open-to-anyone-title" data-anyone-link="">
      <h2 id="open-to-anyone-title" className={styles.anyoneTitle}>
        <Translate id="oppNav.kinds.also">Open to anyone, too</Translate>
      </h2>
      <div className={styles.anyoneText}>
        <Link to={`/opportunity-navigator/for/anyone${carry}`} className={styles.anyoneLink}>
          <Translate id="oppNav.anyone.link" values={{count: count.toLocaleString('en-US')}}>
            {'{count} offers need no school, employer or project'}
          </Translate>
          {'\u00a0'}
          <Icon name="arrow-right" size={16} className={styles.anyoneArrow} />
        </Link>
        <p className={styles.anyoneNote}>
          <Translate id="oppNav.anyone.note">Country, age and account limits still apply; each says which.</Translate>
        </p>
      </div>
    </section>
  );
}

// Short enough for a phone at 200% text (a native select's label is not
// wrapped, and WebKit lets it spill past the box); the question says the rest.
const STATUS_OPTIONS: Record<StatusFilter, () => string> = {
  any: () => translate({id: 'oppNav.filter.anyTime', message: 'Any time'}),
  'start-now': () => translate({id: 'oppNav.filter.startNow.v2', message: 'Start today'}),
  'apply-now': () => translate({id: 'oppNav.filter.applyNow.v2', message: 'Apply by a deadline'}),
  cohort: () => translate({id: 'oppNav.filter.cohort.v2', message: 'Wait for a cohort'}),
};

// The groups' words and the select's options are ProfileBar's (one list for
// every Opportunities view, Closing soon included).
export {audienceDoor, navigatorGroups};

/** Choosing a group on the Navigator opens its page, keeping the address's
 * answers (country, need, timing). */
export function useOpenGroup(): (key: string) => void {
  const history = useHistory();
  const base = useBaseUrl('/opportunity-navigator/for/');
  return (key: string) => {
    if (key !== '') history.push(`${base}${key}${window.location.search}`);
  };
}

/**
 * "For [group] in [country]" on the Navigator's audience and need views
 * (ProfileBar, the one bar of every Opportunities view): the group is the
 * page, the country the one country control, carried in the address and in
 * the tab links.
 */
function NavigatorProfile({
  audience,
  refine,
  update,
  ready,
  counts,
}: {
  audience: string | null;
  refine: Refine;
  update: (next: Partial<Refine>, mode?: 'push' | 'replace') => void;
  ready: boolean;
  counts: CountryCounts | null;
}): ReactNode {
  const openGroup = useOpenGroup();
  return (
    <ProfileBar
      ready={ready}
      group={{id: 'oppnav-audience', value: audience ?? '', options: navigatorGroups(audience === null), onChange: openGroup}}
      country={{
        id: 'oppnav-region',
        value: refine.region,
        counts,
        showOther: refine.showExcluded,
        onToggleOther: () => update({showExcluded: !refine.showExcluded}, 'replace'),
        onChange: (text) => update({region: text}, 'replace'),
      }}
    />
  );
}

/** When, applications: optional, above the list. */
function RefineBar({
  refine,
  update,
  ready,
  bare = false,
}: {
  refine: Refine;
  update: (next: Partial<Refine>, mode?: 'push' | 'replace') => void;
  ready: boolean;
  /** Only the fields, for a bar that holds other fields too (Every offer). */
  bare?: boolean;
}): ReactNode {
  const fields = (
    <>
      <noscript>
        {/* No dead controls (round 3, P12): without a script the fields
            cannot narrow anything, so only this note is drawn. */}
        <style>{`.${styles.refineField},.${styles.refineCheck}{display:none}`}</style>
        <p className={styles.noscript}>
          <Translate id="oppNav.refine.noscript">
            Narrowing by country, timing and applications needs JavaScript. Every offer is listed below with its region,
            dates and who can apply.
          </Translate>
        </p>
      </noscript>
      <div className={styles.refineField}>
        <label htmlFor="oppnav-status">
          <Translate id="oppNav.filter.status">When can you start?</Translate>
        </label>
        <select
          id="oppnav-status"
          value={refine.status}
          disabled={!ready}
          onChange={(event) => update({status: event.target.value as StatusFilter})}>
          {STATUS_VALUES.map((value) => (
            <option key={value} value={value}>
              {STATUS_OPTIONS[value]()}
            </option>
          ))}
        </select>
      </div>
      <label className={styles.refineCheck}>
        <input
          id="oppnav-account"
          type="checkbox"
          checked={refine.noApplication}
          disabled={!ready}
          onChange={(event) => update({noApplication: event.target.checked})}
        />{' '}
        <Translate id="oppNav.filter.noApplicationShort">No application, a free account at most</Translate>
      </label>
    </>
  );
  if (bare) return fields;
  return (
    <div className={styles.refine} data-refine="">
      <h2 className={styles.srOnly}>
        <Translate id="oppNav.refine.title">Narrow the list</Translate>
      </h2>
      {fields}
    </div>
  );
}

export interface BrowserProps {
  rows: readonly Offer[];
  /** An audience page's "How it works" strip. */
  guide?: AudienceGuide;
  /** How many offers need no status (a link to /for/anyone), 0 for none. */
  anyoneCount?: number;
  kinds: readonly Kind[];
  /** The audience page's group, or null on a need view. */
  audience: string | null;
  /** The need a need view is about, for the stated order's relevance. */
  need?: NeedFilter;
  startsFor: (rows: Offer[], options: {today: string | null; region: string}) => Start[];
  refine: Refine;
  update: (next: Partial<Refine>, mode?: 'push' | 'replace') => void;
  ready: boolean;
  today: string | null;
  /** Something the page says above the kinds (a need's own guide link). */
  aside?: ReactNode;
  /** A need view's question order: its shelves' own `intents.groups` order
   * (`<shelf>/<group>` keys), so the money answer reads master's and PhD
   * funding before event sponsorship, as the funding shelf does. */
  questionOrder?: string[];
}

export default function OfferBrowser({
  rows,
  guide,
  anyoneCount = 0,
  kinds,
  audience,
  need = 'any',
  startsFor,
  refine,
  update,
  ready,
  today,
  aside,
  questionOrder,
}: BrowserProps): ReactNode {
  const kindMap = useMemo(() => new Map(kinds.map((kind) => [kind.key, kind])), [kinds]);
  const effectiveNeed = audience ? refine.need : need;
  const refined = useMemo(() => refineRows(rows, refine, today), [rows, refine, today]);
  const ordered = useMemo(
    () => orderRows(refined, refine.region, effectiveNeed, refine.status),
    [refined, refine.region, effectiveNeed, refine.status],
  );
  const order = useMemo(
    () => kindOrder(audience ?? '', kinds.map((kind) => kind.key), rows as Offer[]),
    [audience, kinds, rows],
  );
  const sections = useMemo(() => groupByKind(ordered, order, (audience ? HOME_QUESTIONS[audience as keyof typeof HOME_QUESTIONS] : questionOrder) ?? []) as {kind: string; rows: Offer[]; groups: {key: string; text: string | null; rows: Offer[]}[]}[], [ordered, order, audience, questionOrder]);
  const country = chosenCountry(refine);
  const folded = foldRegion(country);
  // The starts are chosen without the country, then checked against it by
  // the list's own three states: only a start that names other places only
  // (or excludes the country) is withheld, by name, never silently swapped
  // for another (whole-site round; typing India swapped Google AI Studio,
  // OpenRouter and Colab for GitHub Pages and Firebase without a word). A
  // start that states no country limit stays, marked in place (review round
  // 1: the stricter startFitsCountry withheld GSoC and Azure for Students for
  // every country while the list kept them).
  const placeless = useMemo(
    () => orderRows(refineRows(rows, {...refine, region: '', showExcluded: false}, today), '', effectiveNeed, refine.status),
    [rows, refine, today, effectiveNeed],
  );
  const allStarts = useMemo(() => startsFor(placeless, {today, region: ''}), [startsFor, placeless, today]);
  const starts = useMemo(
    () => (country === '' ? allStarts : allStarts.filter((start) => fitFor(start.offer, country) !== 'other')),
    [allStarts, country],
  );
  const withheld = allStarts.filter((start) => !starts.includes(start));
  const counts = useMemo<CountryCounts | null>(() => {
    if (country === '') return null;
    const out = {names: 0, unstated: 0, other: 0};
    for (const offer of placeless) out[fitFor(offer, country)] += 1;
    return out;
  }, [placeless, country]);
  // The reader's country and timing, carried on the links that leave the
  // page (after mount; the server's links are plain).
  const carry = ready ? refineCarry(refine) : '';
  const byDate = refine.status === 'apply-now';
  // "Every free and low-cost program": one searchable list, not 8 kinds.
  const flat = audience === null && need === 'any';

  // One answer at a time, each count keeping the others (the Navigator's
  // counted recovery), as real links: a modified click opens it in a new tab,
  // and keys this page does not own ride along. Only when nothing is left —
  // which needs a refinement, so only after mount.
  const recovery =
    refined.length === 0
      ? [
          {key: 'region', active: folded !== '', patch: {region: ''}, label: translate({id: 'oppNav.recovery.anyRegion', message: 'Any country or region'})},
          {key: 'status', active: refine.status !== 'any', patch: {status: 'any' as StatusFilter}, label: translate({id: 'oppNav.recovery.anyStart', message: 'Any start time'})},
          {key: 'account', active: refine.noApplication, patch: {noApplication: false}, label: translate({id: 'oppNav.recovery.allowApplications', message: 'Include applications'})},
          {key: 'need', active: audience !== null && refine.need !== 'any', patch: {need: 'any' as NeedFilter}, label: translate({id: 'oppNav.recovery.anyNeed', message: 'Any kind of access'})},
        ]
          .filter((choice) => choice.active)
          .map((choice) => ({...choice, count: refineRows(rows, {...refine, ...choice.patch}, today).length}))
          .filter((choice) => choice.count > 0)
          .slice(0, 3)
      : [];
  const hrefFor = (patch: Partial<Refine>, path?: string): string =>
    typeof window === 'undefined'
      ? ''
      : relativeUrl(path ?? window.location.pathname, refineQuery(window.location.search, {...refine, ...patch}), '');
  const follow = (event: React.MouseEvent<HTMLAnchorElement>, act: () => void) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    act();
    window.requestAnimationFrame(() => {
      const heading = document.getElementById('navigator-results');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({preventScroll: true});
    });
  };
  const fundingPage = useBaseUrl(FUNDING_PAGES[0] ?? '/docs/opportunities');
  const aboutMoney = (audience !== null ? refine.need : need) === 'money';

  return (
    <div className={styles.browser} data-offer-browser="">
      <NavigatorProfile audience={audience} refine={refine} update={update} ready={ready} counts={counts} />
      {guide && !byDate ? (
        <GuideStrip
          guide={guide}
          startCount={starts.length}
          total={refined.length}
          firstKind={sections[0]?.kind ?? null}
          carry={carry}
        />
      ) : null}
      {byDate || flat ? null : (
        <StartHere
          starts={starts}
          withheld={withheld.map((start) => start.offer.title)}
          country={country}
          rows={ordered}
          today={today}
          region={refine.region}
        />
      )}
      {/* Every offer holds these in its own bar, beside its search: one bar,
          and no suggested starts repeating its first rows (review 2). */}
      {flat ? null : <RefineBar refine={refine} update={update} ready={ready} />}
      {aside}
      <p className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {!ready
          ? ''
          : refined.length === 1
            ? translate({id: 'oppNav.results.statusOne', message: '1 offer listed'})
            : translate({id: 'oppNav.results.statusCount', message: '{count} offers listed'}, {count: refined.length.toLocaleString('en-US')})}
      </p>
      {audience !== null && refine.need !== 'any' ? (
        <p className={styles.narrowed} data-narrowed="">
          <Translate id="oppNav.narrowed" values={{count: refined.length}}>
            {'Narrowed to one kind of need ({count}).'}
          </Translate>{' '}
          <button type="button" className={styles.linkButton} onClick={() => update({need: 'any'})}>
            <Translate id="oppNav.narrowed.clear">Show every kind</Translate>
          </button>
        </p>
      ) : null}
      {refined.length === 0 ? (
        <div className={styles.empty} data-opportunity-recovery="">
          <p>
            <Translate id="oppNav.results.emptyShort">Nothing here matches all of that yet.</Translate>
          </p>
          {recovery.length > 0 ? (
            <>
              <h2 className={styles.emptyTitle}>
                <Translate id="oppNav.recovery.heading">Broaden one answer</Translate>
              </h2>
              <p className={styles.emptyNote}>
                <Translate id="oppNav.recovery.explanation">
                  These counts keep your other answers. Check who can apply on each program’s page.
                </Translate>
              </p>
              <ul className={styles.recovery} role="list">
                {recovery.map((choice) => (
                  <li key={choice.key}>
                    <a href={hrefFor(choice.patch)} data-recovery={choice.key} onClick={(event) => follow(event, () => update(choice.patch))}>
                      <Translate id="oppNav.recovery.choice" values={{answer: choice.label, count: choice.count.toLocaleString('en-US')}}>
                        {'{answer} · {count} programs'}
                      </Translate>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {aboutMoney && FUNDING_PAGES.length === 1 ? (
            <div data-complete-funding="">
              <p className={styles.recoveryRoute}>
                <a href={fundingPage}>
                  <Translate id="oppNav.recovery.completeFunding">Browse all grants and scholarships</Translate>
                </a>
              </p>
              <p className={styles.emptyNote}>
                <Translate id="oppNav.recovery.completeFundingScope">
                  That collection includes awards marked “Cost unknown”. Your answers are not applied there; check each
                  award’s eligibility and current round.
                </Translate>
              </p>
            </div>
          ) : null}
          <p className={styles.recoveryRoute}>
            <a
              href={hrefFor({region: '', status: 'any', noApplication: false, need: audience !== null ? 'any' : need, showExcluded: false})}
              data-start-over=""
              onClick={(event) => follow(event, () => update({region: '', status: 'any', noApplication: false, need: audience !== null ? 'any' : need, showExcluded: false}))}>
              <Translate id="oppNav.recovery.reset">Start over</Translate>
            </a>
          </p>
        </div>
      ) : byDate ? (
        <section className={styles.kind} aria-labelledby="oppnav-by-date" data-by-date="">
          <h2 id="oppnav-by-date" className={styles.kindTitle}>
            <Translate id="oppNav.byDate.title">Soonest deadline first</Translate>{' '}
            <span className={styles.count}>{ordered.length}</span>
          </h2>
          <p className={styles.kindNote}>
            <Translate id="oppNav.results.applyNowNote.v4">
              Only offers with a published deadline still ahead. Rolling and undated ones are under “Wait for a
              cohort”.
            </Translate>{' '}
            <Link to="/closing-soon">
              <Translate id="oppNav.results.closingSoon">Closing soon</Translate>
            </Link>{' '}
            <Translate id="oppNav.results.closingSoonWhy">lists everything on the Landscape with a published date, free or paid.</Translate>
          </p>
          <Rows rows={ordered} today={today} region={refine.region} />
        </section>
      ) : flat ? (
        <FlatList rows={ordered} kinds={kindMap} today={today} region={refine.region} more={<RefineBar refine={refine} update={update} ready={ready} bare />} />
      ) : (
        <div className={styles.layout}>
          <KindNav sections={sections} kinds={kindMap} anyoneCount={anyoneCount} />
          <div className={styles.sections}>
            {sections.map((section) => (
              <KindSection
                key={section.kind}
                kind={section.kind}
                label={kindLabel(kindMap.get(section.kind) ?? {key: section.kind, label: section.kind})}
                rows={section.rows}
                groups={section.groups}
                today={today}
                region={refine.region}
                note={
                  // CHANGED 2026-10-31 (terms round): it said "Free AI tools
                  // that ask for no status at all are listed under …", which
                  // read a missing audience as universal eligibility. General
                  // tools record no group; they are products with their own
                  // terms, and the need view lists them apart, with those terms.
                  audience !== null && section.kind === 'tools' ? (
                    <span data-tools-elsewhere="">
                      <Translate id="oppNav.tools.elsewhere.v2">
                        General AI tools, such as chat assistants and code editors, are not listed by group: they are
                        products, not programs, and each sets its own country, age and account rules. They are under
                      </Translate>{' '}
                      <Link to="/opportunity-navigator?need=tools">
                        <Translate id="oppNav.filter.needTools">A free AI coding tool, plan or sandbox</Translate>
                      </Link>
                      <Translate id="oppNav.tools.elsewhere.tail">, each with those rules.</Translate>
                    </span>
                  ) : undefined
                }
              />
            ))}
            {anyoneCount > 0 ? <AnyoneLink count={anyoneCount} carry={carry} /> : null}
          </div>
        </div>
      )}
    </div>
  );
}

export {statusWords};
