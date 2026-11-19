/**
 * /new — what the catalogue added lately, newest first.
 *
 * The route module is plugins/time-pages.js's recently-added.json: every live
 * map row whose `added` date falls in the 30 days up to the NEWEST addition,
 * already ordered newest first and, within a day, in the map's own order
 * (pillar, then shelf). Up to the newest addition rather than up to today, so
 * the build never reads a clock and the page is honest every day: when nothing
 * has been added for a while, the reader's clock says so in the header, and
 * the list still shows what the last month of work was.
 *
 * Each day shows its first ten rows and folds the rest into a native
 * <details>, so a 259-row day does not bury the days after it, and every row
 * is still in the server HTML for a reader without JavaScript. A filter
 * narrows inside the same days; it never re-orders.
 */
import {useEffect, useRef, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import EntryName from '@site/src/components/EntryName';
import CostLabel from '@site/src/components/CostLabel';
import {COST_LABELS} from '@site/src/data/catalogLabels';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import {readerToday} from '@site/src/lib/datePassed';
import {
  historyModeForChange,
  listenForHistoryNavigation,
  readAllowedQueryValue,
  relativeUrl,
  updateQueryString,
} from '@site/src/data/navigatorUrlState';
import {daysUntil, formatDay, relativeDayWords} from '@site/plugins/lib/window-dates';
// The header, the filter chips and the closing note are /closing-soon's: the
// two lists are siblings and should look it.
import page from '@site/src/components/ClosingSoon/styles.module.css';
import styles from './styles.module.css';

const ENDONYMS = languageEndonyms as Record<string, string>;
const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;

interface AddedRow {
  id: string;
  name: string;
  added: string;
  shelf: string;
  cost: string;
  langs?: string[];
  homepage?: string;
}

interface RecentData {
  from: string | null;
  to: string | null;
  days: number;
  total: number;
  shelves: Record<string, {label: string; pillar: string}>;
  homes: Record<string, string>;
  items: AddedRow[];
  updated: string | null;
}

type PillarFilter = 'all' | 'tools' | 'resources' | 'opportunities';
const PILLAR_FILTERS: readonly PillarFilter[] = ['all', 'tools', 'resources', 'opportunities'];
const PILLAR_LABELS: Record<string, string> = {
  all: 'Everything',
  tools: 'Tools',
  resources: 'Resources',
  opportunities: 'Opportunities',
};
const LANGUAGE_FILTERS = ['any', 'other'] as const;
type LanguageFilter = (typeof LANGUAGE_FILTERS)[number];

/** Rows a day shows before its fold. */
const DAY_FOLD = 10;

function languageWords(codes: readonly string[]): {text: string; lang?: string} {
  if (codes.length === 1) {
    const code = codes[0]!;
    const base = code.split('-')[0]!;
    // The language's own name, marked so a screen reader voices it in that
    // language — the tile family's rule (src/components/MapTile).
    return {text: ENDONYMS[code] ?? ENDONYMS[base] ?? LANGUAGE_LABELS[code] ?? code, lang: code};
  }
  return {text: `${codes.length} languages besides English`};
}

/** Where the row's card is: its shelf's section page when it has one, or the
 * map — the same address its tile answers to. */
function cardHref(row: AddedRow, homes: Record<string, string>): string {
  const home = homes[row.shelf];
  return home
    ? `${home}#shelf-entry-${row.id}`
    : `/landscape?q=${encodeURIComponent(row.name)}#landscape-entry-${row.id}`;
}

function AddedItem({row, data}: {row: AddedRow; data: RecentData}): ReactNode {
  const shelf = data.shelves[row.shelf];
  const language = row.langs?.length ? languageWords(row.langs) : null;
  // The whole row is the one link (SITE-REVIEW item 25): a short name ("Git",
  // "Rig") was a 22x26px target alone in a 44px row. Name, section, cost and
  // language are all inside it, so the row is at least 44px tall at any
  // width, and there is still exactly one link per entry.
  return (
    <li className={styles.row} data-added={row.id} data-pillar={shelf?.pillar}>
      <Link className={styles.rowLink} to={cardHref(row, data.homes)}>
        <span className={styles.name}>
          <EntryName name={row.name} homepage={row.homepage} id={row.id} contentLanguage={row.langs?.[0]} />
        </span>
        <span className={styles.meta}>
          <span>{shelf ? `${PILLAR_LABELS[shelf.pillar] ?? shelf.pillar} › ${shelf.label}` : row.shelf}</span>
          <CostLabel cost={row.cost}>{COST_LABELS[row.cost] ?? row.cost}</CostLabel>
          {language ? <span lang={language.lang}>{language.text}</span> : null}
        </span>
      </Link>
    </li>
  );
}

function pillarWords(rows: readonly AddedRow[], data: RecentData): string {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const pillar = data.shelves[row.shelf]?.pillar ?? 'other';
    counts[pillar] = (counts[pillar] ?? 0) + 1;
  }
  const words: string[] = [];
  if (counts.tools) words.push(`${counts.tools} ${counts.tools === 1 ? 'tool' : 'tools'}`);
  if (counts.resources) words.push(`${counts.resources} to learn from`);
  if (counts.opportunities) {
    words.push(`${counts.opportunities} ${counts.opportunities === 1 ? 'opportunity' : 'opportunities'}`);
  }
  return words.join(' · ');
}

function Days({data, children}: {data: RecentData; children?: ReactNode}): ReactNode {
  const [today, setToday] = useState<string | null>(null);
  const [pillar, setPillar] = useState<PillarFilter>('all');
  const [language, setLanguage] = useState<LanguageFilter>('any');
  const [urlInitialized, setUrlInitialized] = useState(false);
  const lastQuery = useRef<string | null>(null);
  useEffect(() => setToday(readerToday()), []);

  // ?pillar=resources&language=other, read after mount and written back once
  // read — the Navigators' contract (src/data/navigatorUrlState.ts).
  useEffect(() => {
    const read = () => {
      setPillar(readAllowedQueryValue(window.location.search, 'pillar', PILLAR_FILTERS) ?? 'all');
      setLanguage(readAllowedQueryValue(window.location.search, 'language', LANGUAGE_FILTERS) ?? 'any');
    };
    read();
    setUrlInitialized(true);
    return listenForHistoryNavigation(window, read);
  }, []);
  useEffect(() => {
    if (!urlInitialized) return;
    const query = updateQueryString(window.location.search, {
      pillar: {value: pillar, fallback: 'all'},
      language: {value: language, fallback: 'any'},
    });
    const mode = historyModeForChange(lastQuery.current, query, []);
    lastQuery.current = query;
    if (`?${query}` === window.location.search || (query === '' && window.location.search === '')) return;
    const url = relativeUrl(window.location.pathname, query, window.location.hash);
    if (mode === 'push') window.history.pushState(window.history.state, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }, [pillar, language, urlInitialized]);

  const matches = (row: AddedRow, pillarValue: PillarFilter, languageValue: LanguageFilter) =>
    (pillarValue === 'all' || data.shelves[row.shelf]?.pillar === pillarValue) &&
    (languageValue === 'any' || (row.langs?.length ?? 0) > 0);
  const shown = data.items.filter((row) => matches(row, pillar, language));
  const count = (pillarValue: PillarFilter) => data.items.filter((row) => matches(row, pillarValue, language)).length;
  const otherLanguageCount = data.items.filter((row) => matches(row, pillar, 'other')).length;

  // Consecutive rows share a day: the module is ordered newest first.
  const days: Array<{day: string; rows: AddedRow[]}> = [];
  for (const row of shown) {
    const last = days[days.length - 1];
    if (last && last.day === row.added) last.rows.push(row);
    else days.push({day: row.added, rows: [row]});
  }
  const sinceNewest = today !== null && data.to ? daysUntil(data.to, today) : null;
  // The notice is in the server HTML, in the words the data alone can say;
  // the reader's clock only adds how long ago that was, on the same line. It
  // used to arrive at hydration and push the filters and the list 121px down
  // on a phone (CLS 0.085, visual and weight judges, 2026-10-17). The rare
  // reader on the day of an addition or the day after gets the short form.
  const fresh = sinceNewest !== null && sinceNewest <= 1;

  return (
    <div className={page.layout}>
      <section className={`${page.controls} ${page.side}`} aria-label="Choose what to show">
        <noscript>
          <style>{`.${page.filterRow} { display: none; }`}</style>
          <p className={page.noscript}>
            Filters need JavaScript, which is off or blocked in this browser. Every addition is listed
            below, newest first; open “Show the other …” under a day to see all of it.
          </p>
        </noscript>
        {/* Closing soon's controls, in its places: a column beside the list
            from 997px (the kinds as a list, "Not only English" a toggle under
            them), wrapping above it on a phone. */}
        <div className={`${page.filterRow} ${page.closingFilters}`}>
          <div className={`${styles.chips} ${page.kinds}`} role="group" aria-label="Show">
            {PILLAR_FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                className={pillar === value ? page.chipOn : page.chip}
                aria-pressed={pillar === value}
                onClick={() => setPillar(value)}>
                {PILLAR_LABELS[value]} <span className={page.chipCount}>{count(value).toLocaleString('en-US')}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className={language === 'other' ? page.chipOn : page.chip}
            aria-pressed={language === 'other'}
            onClick={() => setLanguage(language === 'other' ? 'any' : 'other')}>
            Not only English <span className={page.chipCount}>{otherLanguageCount.toLocaleString('en-US')}</span>
          </button>
        </div>
      </section>


      <div className={page.listPane}>
        {data.to ? (
          <p className={styles.quiet} data-since-newest={fresh ? undefined : ''}>
            {fresh ? (
              <>
                Our newest additions are from{' '}
                {sinceNewest === 0 ? 'today, ' : sinceNewest === 1 ? 'yesterday, ' : ''}
                {formatDay(data.to)}.
              </>
            ) : (
              // How long ago is the first day's heading's to say, right under
              // this ("93 added · 4 days ago"); it was said here too (round 2
              // refinement, critique fix 9).
              <>
                Nothing has been added since {formatDay(data.to)}. The list below is the month of
                additions up to then.
              </>
            )}
          </p>
        ) : null}
        <p className={page.status} role="status" aria-live="polite" aria-atomic="true">
          {/* Unfiltered, the header has just said how many ("The 618 tools,
              things to learn from and opportunities…") and "Everything"
              counts them again: the line says what it adds, the order. */}
          {shown.length === data.total
            ? 'Showing all of them, newest first.'
            : `${shown.length.toLocaleString('en-US')} of ${data.total.toLocaleString('en-US')} additions${
                pillar !== 'all' ? ` in ${PILLAR_LABELS[pillar]}` : ''
              }${language === 'other' ? ', taught or written in a language other than English' : ''}, newest first.`}
        </p>
      {days.length === 0 ? <p className={styles.empty}>Nothing added in these days matches.</p> : null}
      {days.map(({day, rows}) => {
        const head = rows.slice(0, DAY_FOLD);
        const rest = rows.slice(DAY_FOLD);
        const ago = today !== null ? daysUntil(today, day) : null;
        return (
          <section key={day} className={styles.day} aria-labelledby={`added-${day}`}>
            <h2 id={`added-${day}`} className={styles.dayTitle}>
              <time dateTime={day}>{formatDay(day, {weekday: true})}</time>{' '}
              <span className={styles.dayCount}>
                {rows.length} added{ago !== null ? ` · ${relativeDayWords(ago)}` : ''}
              </span>
            </h2>
            <p className={styles.dayMix}>{pillarWords(rows, data)}</p>
            <ul className={styles.list} role="list">
              {head.map((row) => (
                <AddedItem key={row.id} row={row} data={data} />
              ))}
            </ul>
            {rest.length > 0 ? (
              <details className={styles.fold}>
                <summary>
                  Show the other {rest.length} added on {formatDay(day, {year: false})}
                </summary>
                <ul className={styles.list} role="list">
                  {rest.map((row) => (
                    <AddedItem key={row.id} row={row} data={data} />
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        );
      })}
      {children}
      </div>
    </div>
  );
}

export default function RecentlyAdded({data}: {data: RecentData}): ReactNode {
  return (
    <Layout
      title="Recently added"
      description="What we added to the Landscape lately — tools, things to learn from and opportunities — newest first, each with its section, cost and a link to its card.">
      {/* The site's own header (src/components/PageHeader) in the page
          measure, with Closing soon's frame and shape: the two date pages are
          siblings. The Explore tab row above it says where the page sits
          (What's new); a "Landscape" kicker between the two named a third
          place, and went (2026-11-11). */}
      <main className={page.main}>
        <PageFrame>
          <PageHeader
            title="Recently added"
            lead={
              data.to && data.from ? (
                <>
                  The {data.total.toLocaleString('en-US')} tools, things to learn from and opportunities
                  we added in the 30 days to {formatDay(data.to)}, newest first.
                </>
              ) : (
                'Nothing on the Landscape has an added date yet.'
              )
            }
            meta={<p>Open a name to see what it is, its official source and when we checked it.</p>}
          />
          <Days data={data}>
          <section className={page.about} aria-labelledby="about-recently-added">
            <h2 id="about-recently-added" className={page.aboutTitle}>
              About this list
            </h2>
            <ul>
              <li>
                Every entry on the Landscape is dated the day we added it, and this list covers the 30
                days up to the newest of those dates ({data.from ? formatDay(data.from) : '—'} to{' '}
                {data.to ? formatDay(data.to) : '—'}). Newest first, and within a day in the
                Landscape&apos;s own order: nothing here is ranked.
              </li>
              <li>
                Our own guides carry no added date, so they are not listed here.
              </li>
              <li>
                Entries we added and have since withdrawn are left out; the Landscape still shows them,
                marked.
                {data.updated ? (
                  <>
                    {' '}
                    We last updated the Landscape on <time dateTime={data.updated}>{formatDay(data.updated)}</time>,
                    counting re-checks of entries already on it.
                  </>
                ) : null}
              </li>
              <li>
                Looking for something to apply to? <Link to="/closing-soon">Closing soon</Link> lists every
                deadline and start date, soonest first. Everything else is on{' '}
                <Link to="/landscape">the Landscape</Link>.
              </li>
            </ul>
          </section>
          </Days>
        </PageFrame>
      </main>
    </Layout>
  );
}
