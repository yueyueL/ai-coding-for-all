import {useEffect, useMemo, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import CostLabel from '@site/src/components/CostLabel';
import type {MaterialEntry} from '@site/src/data/materials';
import {recordedDateText} from '@site/plugins/lib/window-dates';
import {
  byKind,
  coverageLine,
  coverageOf,
  emptyKinds,
  KIND_KEYS,
  kindTop,
  schoolShare,
  startsFor,
  type KindKey,
  type LanguageCounts,
} from '@site/src/lib/languageHome';
import {CODES, count, countsFor, endonymFor, labelFor, learningFor, optionName, peopleFor, rankedFor} from './data';
import {INTAKE_TEXT, LanguageRow, NamesFold} from './Row';
import {PeopleSection, PersonLine} from './People';
import {KeepGoing} from './KeepGoing';
import {SiteLanguageNote} from './Atlas';
import {KIND_LABELS, KIND_WORDS} from './labels';
import styles from './styles.module.css';

type Choose = (code: string, focusTarget?: string | null) => void;

const PHONE = '(max-width: 600px)';
/** A phone-width window. Safe to read in render: a language home is never in
 * the server HTML (the address is read after hydration), so the server and
 * the first browser render never disagree about it. */
function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}

function machineWords(machine: number): string {
  if (machine === 0) return '';
  return machine === 1
    ? translate({id: 'languageNav.coverage.machineOne', message: ' (1 says it is machine-translated)'})
    : translate(
        {id: 'languageNav.coverage.machineMany', message: ' ({count} say they are machine-translated)'},
        {count: count(machine)},
      );
}

/** ONE plain coverage sentence (DESIGN.md, Language Navigator 2), from counts:
 * how many were made in the language, and how many are its editions of
 * resources offered in other languages. */
function CoverageSentence({code, counts}: {code: string; counts: LanguageCounts}): ReactNode {
  const language = labelFor(code);
  const line = coverageLine(counts);
  switch (line.kind) {
    case 'none':
      return (
        <Translate id="languageNav.coverage.none" values={{language}}>
          {'We haven’t verified any learning material in {language} yet. That is a gap in our collection, not a claim that none exists.'}
        </Translate>
      );
    case 'allMade':
      return line.total === 1 ? (
        <Translate id="languageNav.coverage.allMadeOne" values={{language}}>
          {'It was made in {language}.'}
        </Translate>
      ) : (
        <Translate id="languageNav.coverage.allMade" values={{language, total: count(line.total)}}>
          {'All {total} were made in {language}.'}
        </Translate>
      );
    case 'allEditions':
      return line.total === 1 ? (
        <Translate id="languageNav.coverage.allEditionsOne.v2" values={{machine: machineWords(line.machine)}}>
          {'It also exists in other languages{machine}.'}
        </Translate>
      ) : (
        <Translate
          id="languageNav.coverage.allEditions.v2"
          values={{total: count(line.total), machine: machineWords(line.machine)}}>
          {'All {total} also exist in other languages{machine}.'}
        </Translate>
      );
    case 'split':
      return (
        <Translate
          id="languageNav.coverage.split.v2"
          values={{
            language,
            made: count(line.made),
            verb: line.made === 1 ? 'was' : 'were',
            editions: count(line.editions),
            machine: machineWords(line.machine),
          }}>
          {'{made} {verb} made in {language}; the other {editions} also exist in other languages{machine}.'}
        </Translate>
      );
  }
}

/** One kind's bar: made in the language (solid) and other editions
 * (hatched), its width relative to the largest kind. Decoration: the counts
 * are text beside it, and the split is said to screen readers. */
function Bar({made, other, max}: {made: number; other: number; max: number}): ReactNode {
  const total = made + other;
  return (
    <span className={styles.bar} aria-hidden="true">
      {total > 0 ? (
        <span className={styles.barFill} style={{width: `${Math.max(4, (total / max) * 100)}%`}}>
          {made > 0 ? <span className={styles.barMade} style={{flexGrow: made}} /> : null}
          {other > 0 ? <span className={styles.barOther} style={{flexGrow: other}} /> : null}
        </span>
      ) : null}
    </span>
  );
}

/**
 * WHAT EXISTS (DESIGN.md, Language Navigator 3): listings only, by kind,
 * each a jump link to its section; two tones, made in the language and other
 * editions. People are a different unit, so they are a line of their own,
 * not a bar. A thin language lists only what exists and names the gaps in
 * one line instead of a column of "none yet".
 */
function WhatExists({code, counts, thin}: {code: string; counts: LanguageCounts; thin: boolean}): ReactNode {
  const language = labelFor(code);
  const people = peopleFor(code);
  const kinds = (KIND_KEYS as KindKey[]).map((key) => ({key, made: counts.kinds[key][0], other: counts.kinds[key][1]}));
  const shown = thin ? kinds.filter((kind) => kind.made + kind.other > 0) : kinds;
  const gaps = emptyKinds(counts);
  const max = Math.max(1, ...kinds.map((kind) => kind.made + kind.other));
  const Wrapper = thin ? 'div' : 'nav';
  return (
    <Wrapper
      className={styles.contents}
      aria-labelledby="language-contents"
      data-language-shape={thin ? 'thin' : 'full'}>
      <h3 id="language-contents" className={styles.contentsTitle}>
        <Translate id="languageNav.contents.heading" values={{language}}>
          {'What exists in {language}'}
        </Translate>
      </h3>
      {counts.editions > 0 ? (
        <p className={styles.key} aria-hidden="true">
          {counts.made > 0 ? (
            <span>
              <i className={styles.keyMade} />
              <Translate id="languageNav.contents.keyMade" values={{language}}>
                {'made in {language}'}
              </Translate>
            </span>
          ) : null}
          <span>
            <i className={styles.keyOther} />
            <Translate id="languageNav.contents.keyOther.v2">also in other languages</Translate>
          </span>
        </p>
      ) : null}
      <ul role="list" className={styles.contentsList}>
        {shown.map((kind) => {
          const total = kind.made + kind.other;
          const inner = (
            <>
              <span className={styles.contentsLabel}>{KIND_LABELS[kind.key]}</span>
              <Bar made={kind.made} other={kind.other} max={max} />
              {total > 0 ? (
                <span className={styles.contentsCount}>
                  {count(total)}
                  <span className={styles.srOnly}>
                    {translate(
                      {id: 'languageNav.contents.split', message: ', {made} made in {language}'},
                      {made: count(kind.made), language},
                    )}
                  </span>
                </span>
              ) : (
                <span className={styles.contentsNone}>
                  <Translate id="languageNav.contents.none">none yet</Translate>
                </span>
              )}
            </>
          );
          return (
            <li key={kind.key} data-kind={kind.key} data-empty={total === 0 ? '' : undefined}>
              {!thin && total > 0 ? (
                <a href={`#kind-${kind.key}`} className={styles.contentsRow} data-count={total}>
                  {inner}
                </a>
              ) : (
                <span className={styles.contentsRow}>{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
      {thin && gaps.length > 0 ? (
        <p className={styles.gaps} data-language-gaps="">
          <strong>
            <Translate id="languageNav.contents.notYet" values={{language}}>
              {'Not yet in {language}:'}
            </Translate>
          </strong>{' '}
          {gaps.map((key) => KIND_WORDS[key]).join(', ')}.
        </p>
      ) : null}
      <p className={styles.contentsPeople}>
        {people.total > 0 ? (
          <a href="#kind-people">
            <Translate
              id="languageNav.contents.people"
              values={{
                count: count(people.total),
                who: people.total === 1 ? 'person' : 'people',
                verb: people.total === 1 ? 'publishes' : 'publish',
                language: labelFor(people.key),
              }}>
              {'{count} {who} we list {verb} in {language}'}
            </Translate>
            <span aria-hidden="true">↓</span>
          </a>
        ) : (
          <Translate id="languageNav.contents.noPeople" values={{language: labelFor(people.key)}}>
            {'No one we list publishes in {language} yet.'}
          </Translate>
        )}
      </p>
    </Wrapper>
  );
}

/**
 * WHERE TO BEGIN (DESIGN.md, Language Navigator 4), from records only:
 * suggested starting points made in the language (Featured rows recommended
 * for newcomers), people who teach in it, and a first course in the stated
 * order, labelled as an order (startsFor). CHANGED 2026-10-31 (terms round):
 * "Editors’ pick · made in …" says "Suggested starting point · made in …",
 * the owner's words for a recommendation made for a particular need.
 */
function WhereToBegin({code, ranked}: {code: string; ranked: MaterialEntry[]}): ReactNode {
  const people = peopleFor(code);
  const starts = startsFor(ranked, code, people.list);
  if (starts.picks.length + starts.people.length + (starts.course ? 1 : 0) === 0) return null;
  const language = labelFor(code);
  const peopleLanguage = labelFor(people.key);
  const allTeach = starts.people.every((person) => person.personType === 'educator');
  return (
    <section className={styles.begin} aria-labelledby="language-begin" data-language-begin="">
      <div className={styles.beginHead}>
        <h3 id="language-begin" className={styles.beginTitle}>
          <Translate id="languageNav.begin.heading">Where to begin</Translate>
        </h3>
        <Link to="/docs/start-here/how-we-verify#navigator-starts" className={styles.how}>
          <Translate id="languageNav.begin.how">How we choose</Translate>
        </Link>
      </div>
      {starts.picks.length > 0 ? (
        <ul role="list" className={styles.rows} data-starts="editors">
          {starts.picks.map((entry) => (
            <LanguageRow
              key={entry.permalink}
              entry={entry}
              code={code}
              pick
              lead={
                <Translate id="languageNav.begin.pickLead" values={{language}}>
                  {'Suggested starting point · made in {language}'}
                </Translate>
              }
            />
          ))}
        </ul>
      ) : null}
      {starts.people.length > 0 ? (
        <div className={styles.beginPeopleBlock} data-starts="people">
          <p className={styles.rowLead}>
            {allTeach ? (
              <Translate id="languageNav.begin.peopleTeach" values={{language: peopleLanguage}}>
                {'People who teach in {language}'}
              </Translate>
            ) : (
              <Translate id="languageNav.begin.peopleStart" values={{language: peopleLanguage}}>
                {'People to start with, in {language}'}
              </Translate>
            )}
          </p>
          <ul role="list" className={styles.beginPeople}>
            {starts.people.map((person) => (
              <PersonLine key={person.id} person={person} language={people.key} />
            ))}
          </ul>
        </div>
      ) : null}
      {starts.course ? (
        <ul role="list" className={styles.rows} data-starts="order">
          <LanguageRow
            entry={starts.course}
            code={code}
            lead={
              <Translate id="languageNav.begin.courseLead">
                A course to try first · chosen by level, cost and language, not by quality
              </Translate>
            }
          />
        </ul>
      ) : null}
    </section>
  );
}

/**
 * A THIN LANGUAGE'S NEXT STEP, on its first screen (refinement 1): the people
 * who teach in it, when the People map has any (Kiswahili's only teaching in
 * Kiswahili is two educators there), then the two routes the page holds —
 * everything we found, said for what it is, and the way to keep going in
 * another language — as jump links, so the confident next step is not at
 * the bottom of the page.
 */
function ThinBegin({code, counts, also}: {code: string; counts: LanguageCounts; also: string}): ReactNode {
  const language = labelFor(code);
  const alsoName = also === 'en' ? 'English' : labelFor(also);
  const people = peopleFor(code);
  const starts = startsFor([], code, people.list);
  const school = schoolShare(counts);
  const peopleLanguage = labelFor(people.key);
  return (
    <section className={styles.begin} aria-labelledby="language-begin" data-language-begin="thin">
      <div className={styles.beginHead}>
        <h3 id="language-begin" className={styles.beginTitle}>
          <Translate id="languageNav.begin.heading">Where to begin</Translate>
        </h3>
      </div>
      {starts.people.length > 0 ? (
        <div className={styles.beginPeopleBlock} data-starts="people">
          <p className={styles.rowLead}>
            <Translate id="languageNav.begin.peopleTeach" values={{language: peopleLanguage}}>
              {'People who teach in {language}'}
            </Translate>
          </p>
          <ul role="list" className={styles.beginPeople}>
            {starts.people.map((person) => (
              <PersonLine key={person.id} person={person} language={people.key} />
            ))}
          </ul>
        </div>
      ) : null}
      <ul role="list" className={styles.routes}>
        <li>
          <a href="#language-everything" className={styles.route}>
            <span className={styles.routeName}>
              <Translate id="languageNav.begin.everything" values={{language, count: count(counts.total)}}>
                {'Everything we found in {language} ({count})'}
              </Translate>
            </span>
            <span className={styles.routeWhat}>
              {school !== null ? (
                school === counts.total ? (
                  <Translate id="languageNav.begin.everythingSchoolAll">All of it is for school classrooms</Translate>
                ) : (
                  <Translate id="languageNav.begin.everythingSchool" values={{school: count(school)}}>
                    {'{school} of them for school classrooms'}
                  </Translate>
                )
              ) : (
                // What it is, by kind, from the counts: "Courses you can
                // finish 7 · Books, guides & lessons 3".
                (KIND_KEYS as KindKey[])
                  .map((key) => ({key, total: counts.kinds[key][0] + counts.kinds[key][1]}))
                  .filter((kind) => kind.total > 0)
                  .map((kind, index) => (
                    <span key={kind.key}>
                      {index > 0 ? ' · ' : null}
                      {KIND_LABELS[kind.key]} {count(kind.total)}
                    </span>
                  ))
              )}
            </span>
          </a>
        </li>
        <li>
          <a href="#language-keep-going" className={styles.route}>
            <span className={styles.routeName}>
              <Translate id="languageNav.begin.keepGoing.v2" values={{also: alsoName, language}}>
                {'Keep going in {also}, with help in {language}'}
              </Translate>
            </span>
            <span className={styles.routeWhat}>
              {also === 'en' ? (
                <Translate id="languageNav.begin.keepGoingWhat">
                  A first tutorial, a course our editors suggest, and a request for any AI chat tool
                </Translate>
              ) : (
                <Translate id="languageNav.begin.keepGoingWhatOther" values={{also: alsoName}}>
                  {'Where we suggest beginning in {also}, and a request for any AI chat tool'}
                </Translate>
              )}
            </span>
          </a>
        </li>
      </ul>
    </section>
  );
}

/** A kind of help: two rows in full by the stated order (one on a phone, the
 * second drawn compact), the rest as names. */
function KindSection({
  code,
  kind,
  rows,
  shown,
  full,
}: {
  code: string;
  kind: KindKey;
  rows: MaterialEntry[];
  shown: ReadonlySet<string>;
  /** Rows drawn in full: two, or one on a phone. */
  full: number;
}): ReactNode {
  if (rows.length === 0) return null;
  const {top, more} = kindTop(rows, shown, full);
  return (
    <section id={`kind-${kind}`} className={styles.kind} aria-labelledby={`kind-${kind}-h`} data-kind-section={kind}>
      <h3 id={`kind-${kind}-h`} className={styles.kindTitle}>
        {KIND_LABELS[kind]} <span className={styles.kindCount}>{count(rows.length)}</span>
      </h3>
      {top.length > 0 ? (
        <ul role="list" className={`${styles.rows} ${styles.kindRows}`}>
          {top.map((entry) => (
            <LanguageRow key={entry.permalink} entry={entry} code={code} />
          ))}
        </ul>
      ) : null}
      <NamesFold
        entries={more}
        code={code}
        summary={
          top.length > 0 ? (
            <Translate id="languageNav.kind.more" values={{count: count(more.length)}}>
              {'{count} more'}
            </Translate>
          ) : (
            <Translate id="languageNav.kind.all" values={{count: count(more.length)}}>
              {'All {count}'}
            </Translate>
          )
        }
      />
    </section>
  );
}

function ProgrammeItem({entry}: {entry: MaterialEntry}): ReactNode {
  const checked = entry.accessChecked ?? entry.lastChecked;
  return (
    <li className={styles.programme}>
      <Link to={entry.permalink} className={styles.programmeName}>
        {entry.title}
      </Link>
      <p className={styles.programmeWho}>
        {entry.access?.region ?? (
          <Translate id="languageNav.programme.whoUnknown">Who can join is not recorded; check the listing.</Translate>
        )}
      </p>
      <p className={styles.facts}>
        <CostLabel cost={entry.cost} />
        {entry.access?.status && INTAKE_TEXT[entry.access.status] ? <span>{INTAKE_TEXT[entry.access.status]}</span> : null}
        {checked ? (
          <time dateTime={checked}>
            <Translate id="catalog.checked" values={{date: recordedDateText(checked)}}>
              {'Checked {date}'}
            </Translate>
          </time>
        ) : null}
      </p>
    </li>
  );
}

const PROGRAMMES_SHOWN = 3;

/** Programmes are decided by who may join and where, so none is featured:
 * each leads with its record's "who and where" (DESIGN.md, 5). */
function ProgrammeSection({rows, shownCount = PROGRAMMES_SHOWN}: {rows: MaterialEntry[]; shownCount?: number}): ReactNode {
  if (rows.length === 0) return null;
  const first = rows.slice(0, shownCount);
  const rest = rows.slice(shownCount);
  return (
    <section id="kind-programme" className={`${styles.kind} ${styles.kindWide}`} aria-labelledby="kind-programme-h" data-kind-section="programme">
      <h3 id="kind-programme-h" className={styles.kindTitle}>
        {KIND_LABELS.programme} <span className={styles.kindCount}>{count(rows.length)}</span>
      </h3>
      <p className={styles.kindNote}>
        <Translate id="languageNav.programme.note">
          Who can join decides these, so each says who and where first.
        </Translate>
      </p>
      <ul role="list" className={styles.programmes}>
        {first.map((entry) => (
          <ProgrammeItem key={entry.permalink} entry={entry} />
        ))}
      </ul>
      {rest.length > 0 ? (
        <details className={styles.more} data-language-more="">
          <summary>
            <Translate id="languageNav.kind.more" values={{count: count(rest.length)}}>
              {'{count} more'}
            </Translate>
          </summary>
          <ul role="list" className={styles.programmes}>
            {rest.map((entry) => (
              <ProgrammeItem key={entry.permalink} entry={entry} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** Everything in a thin language, in one list (DESIGN.md, 6), with what kind
 * of help it is when the records say so ("3 of the 4 are for school
 * classrooms"). */
function EverythingWeFound({code, ranked, counts}: {code: string; ranked: MaterialEntry[]; counts: LanguageCounts}): ReactNode {
  const language = labelFor(code);
  const school = schoolShare(counts);
  return (
    <section id="language-everything" className={styles.everything} aria-labelledby="language-everything-h" data-language-coverage="sparse">
      <h3 id="language-everything-h" className={styles.kindTitle}>
        <Translate id="languageNav.everything.heading" values={{language}}>
          {'Everything we found in {language}'}
        </Translate>{' '}
        <span className={styles.kindCount}>{count(ranked.length)}</span>
      </h3>
      {school !== null ? (
        <p className={styles.kindNote} data-language-school="">
          {school === counts.total ? (
            <Translate id="languageNav.everything.schoolAll" values={{total: count(counts.total)}}>
              {'All {total} are for school classrooms: young learners and their teachers.'}
            </Translate>
          ) : (
            <Translate id="languageNav.everything.school" values={{school: count(school), total: count(counts.total)}}>
              {'{school} of the {total} are for school classrooms: young learners and their teachers.'}
            </Translate>
          )}
        </p>
      ) : null}
      <ul role="list" className={styles.rows} data-starts-kind="thin">
        {ranked.map((entry) => (
          <LanguageRow key={entry.permalink} entry={entry} code={code} />
        ))}
      </ul>
    </section>
  );
}

function Onward({code}: {code: string}): ReactNode {
  const language = labelFor(code);
  const learning = learningFor(code);
  return (
    <div className={styles.onward}>
      <p>
        {learning.count > 0 ? (
          <Link to={`/learning?language=${encodeURIComponent(learning.key)}`} className={styles.onwardLink}>
            <Translate
              id="languageNav.onward.learning"
              values={{language: endonymFor(learning.key), count: count(learning.count)}}>
              {'Narrow by level, cost and format on the Learning map in {language} ({count})'}
            </Translate>
            <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <Link to="/learning" className={styles.onwardLink}>
            <Translate id="languageNav.onward.learningAll">The Learning map in all languages</Translate>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </p>
      <p className={styles.suggestMissing}>
        <Translate id="languageNav.onward.missing" values={{language}}>
          {'Know something in {language} we’re missing?'}
        </Translate>{' '}
        <Link to="/docs/help/suggest-a-resource">
          <Translate id="languageNav.onward.suggest">Share its official page and the language of the lessons</Translate>
        </Link>
        .
      </p>
    </div>
  );
}

/**
 * A LANGUAGE HOME (DESIGN.md, Language Navigator — decision A): the language
 * as a small home rather than a filter result. Its own name; one coverage
 * sentence; what exists, by kind; where to begin; each kind with two rows and
 * the rest as names; the people who publish in it; programmes led by who can
 * join. A thin or empty language gets everything we found, what it is for,
 * the gaps, and a designed way to keep going in a language the reader reads.
 */
export function LanguageHome({
  code,
  also,
  choose,
  setAlso,
}: {
  code: string;
  also: string;
  choose: Choose;
  setAlso: (code: string) => void;
}): ReactNode {
  const counts = countsFor(code);
  const phone = useIsPhone();
  const ranked = useMemo(() => rankedFor(code), [code]);
  const kinds = useMemo(() => byKind(ranked), [ranked]);
  const coverage = coverageOf(counts);
  const own = endonymFor(code);
  const english = labelFor(code);
  const people = peopleFor(code);
  const options = CODES.includes(code) ? CODES : [...CODES, code];
  const starts = useMemo(
    () => (coverage === 'full' ? startsFor(ranked, code, people.list) : null),
    [coverage, ranked, code, people.list],
  );
  const thinStarts = useMemo(
    () => (coverage === 'thin' ? startsFor([], code, people.list) : null),
    [coverage, code, people.list],
  );
  const shown = new Set(
    starts ? [...starts.picks, ...(starts.course ? [starts.course] : [])].map((entry) => entry.permalink) : [],
  );
  // People already drawn under "Where to begin" are not drawn again below.
  const startedPeople = new Set((starts ?? thinStarts)?.people.map((person) => person.id) ?? []);
  return (
    <section className={styles.home} aria-labelledby="language-results" data-coverage={coverage}>
      <div className={styles.homeNav}>
        <a
          href="?#language-filter"
          className={styles.back}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            choose('any', 'language-filter');
          }}>
          <span aria-hidden="true">←</span>
          <Translate id="languageNav.home.back" values={{count: count(CODES.length)}}>
            {'All {count} languages'}
          </Translate>
        </a>
        <div className={styles.switch}>
          <label htmlFor="language-nav-select">
            <Translate id="languageNav.home.select">Language</Translate>
          </label>
          <select id="language-nav-select" value={code} onChange={(event) => choose(event.target.value, null)}>
            {options.map((other) => (
              <option key={other} value={other}>
                {optionName(other)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={coverage === 'none' ? styles.heroSingle : styles.hero}>
        <div className={styles.heroMain}>
          <h2 id="language-results" tabIndex={-1} className={styles.homeTitle}>
            <span lang={code}>{own}</span>
            {own !== english ? (
              <>
                <span className={styles.srOnly}>, </span>
                <span className={styles.homeEnglish}>{english}</span>
              </>
            ) : null}
          </h2>
          <p className={styles.homeCounts} data-language-counts="">
            {counts.total === 1 ? (
              <Translate id="languageNav.home.listingOne">1 listing</Translate>
            ) : (
              <Translate id="languageNav.home.listings" values={{count: count(counts.total)}}>
                {'{count} listings'}
              </Translate>
            )}
            {' · '}
            {people.total > 0 ? (
              <Translate
                id="languageNav.home.people"
                values={{count: count(people.total), who: people.total === 1 ? 'person' : 'people'}}>
                {'{count} {who} in People to follow'}
              </Translate>
            ) : (
              <Translate id="languageNav.home.noPeople">no one in People to follow yet</Translate>
            )}
          </p>
          <p className={styles.coverage} data-language-coverage-line="">
            <CoverageSentence code={code} counts={counts} />
          </p>
          <SiteLanguageNote />
          {coverage === 'full' ? <WhereToBegin code={code} ranked={ranked} /> : null}
          {coverage === 'thin' ? <ThinBegin code={code} counts={counts} also={also} /> : null}
        </div>
        {coverage === 'none' ? null : <WhatExists code={code} counts={counts} thin={coverage === 'thin'} />}
      </div>

      <p className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {translate(
          {id: 'languageNav.home.status', message: '{language}: {count} listings'},
          {language: english, count: count(counts.total)},
        )}
      </p>

      {coverage === 'full' ? (
        <>
          <div className={styles.kinds}>
            {(KIND_KEYS as KindKey[])
              .filter((key) => key !== 'programme')
              .map((key) => (
                <KindSection
                  key={key}
                  code={code}
                  kind={key}
                  rows={kinds.get(key) ?? []}
                  shown={shown}
                  full={phone ? 1 : 2}
                />
              ))}
          </div>
          <PeopleSection code={code} exclude={startedPeople} max={phone ? 2 : 6} />
          <ProgrammeSection rows={kinds.get('programme') ?? []} shownCount={phone ? 2 : 3} />
          {counts.made === 0 ? <KeepGoing code={code} also={also} setAlso={setAlso} choose={choose} /> : null}
        </>
      ) : (
        <>
          <PeopleSection code={code} exclude={startedPeople} />
          {ranked.length > 0 ? <EverythingWeFound code={code} ranked={ranked} counts={counts} /> : null}
          <KeepGoing code={code} also={also} setAlso={setAlso} choose={choose} />
        </>
      )}

      <Onward code={code} />
    </section>
  );
}

