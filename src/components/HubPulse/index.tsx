/**
 * "What's new" — the catalogue's own dates, for the homepage: what was added
 * lately, what closes soon, and the latest update.
 *
 * WHY IT EXISTS (product-gaps audit, 2026-10-16). The homepage carried no date
 * at all, so a returning reader saw nothing change between visits and a
 * first-time reader could not tell whether a source-checked atlas was still
 * being checked. The facts are the data's own — plugins/time-pages.js writes
 * hub-pulse.json from data/landscape.json at build, about 8 KB — so a
 * rebuild with no data change claims nothing new. An honest date also shows a
 * lapse; that is the point of printing it.
 *
 * THREE COLUMNS IN ONE BOX, EACH WITH NAMES (2026-11-11). Recently added:
 * five of the newest additions in /new's own row design (name, pillar and
 * shelf, cost, language), then the door to all of them. Closing soon: the
 * next three deadlines on the reader's day, each with its date, a link to
 * its card here and who can apply in the record's first sentence, then the
 * door to every date. Latest update: the newest Updates post with its own
 * description, the two before it, and the door to the rest. Until then
 * "Recently added" was a count over about 120px of nothing, and the page's
 * only named records were three deadlines.
 *
 * EACH DOOR'S NUMBER IS ONE ITS PAGE PRINTS. The server and a reader without
 * JavaScript get what the data alone can say: how many dated windows were
 * still ahead at our last update (the list /closing-soon shows without
 * JavaScript, which puts the rest at its end), how many rows the 30 days up
 * to the newest addition hold, and when the catalogue last changed. Once the
 * page has mounted, the reader's day turns the first into "close in the next
 * 14 days" — the rule /closing-soon groups by (plugins/lib/window-dates.js),
 * and the number its status line prints. The second stays the count /new
 * leads with: until 2026-10-17 the door counted the reader's own last 30
 * days ("515 added") and opened a page that said 1,088, the 30 days up to
 * its newest addition (promises judge, P4).
 */
import {useEffect, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import rawPulse from '@generated/time-pages/default/hub-pulse.json';
import rawPosts from '@generated/docusaurus-plugin-content-blog/default/blog-post-list-prop-default.json';
import CostLabel from '@site/src/components/CostLabel';
import EntryName from '@site/src/components/EntryName';
import TrailingArrow from '@site/src/components/TrailingArrow';
import {COST_LABELS} from '@site/src/data/catalogLabels';
import {PILLAR_WORDS} from '@site/src/data/pillarWords';
import {readerToday} from '@site/src/lib/datePassed';
import {
  closingWithin14Days,
  daysLeft,
  daysUntil,
  formatDay,
  needsYear,
  relativeDayWords,
} from '@site/plugins/lib/window-dates';
import styles from './styles.module.css';

interface Pulse {
  updated: string | null;
  added: {from: string | null; to: string | null; total: number; days: Array<[string, number]>};
  /** [date, lifecycle] or [date, lifecycle, 1] for an Anywhere-on-Earth window. */
  windows: Array<[string, string] | [string, string, number]>;
  /** The first application deadlines on or after `updated`, in date order
   * (plugins/lib/dated-windows.js hubPulse): absent from a build before
   * 2026-10-25. */
  next?: NextDeadline[];
  /** Five of the newest additions, as /new lists them (latestAdded). */
  latest?: LatestAdded[];
  /** The newest Updates post's day and its own description. */
  dispatch?: {date: string; summary: string};
}

interface LatestAdded {
  id: string;
  name: string;
  href: string;
  pillar: string;
  shelf: string;
  cost: string;
  /** /new's language tag: the language's own name, or how many there are. */
  language?: {text: string; lang?: string};
  lang?: string;
  homepage?: string;
}

interface NextDeadline {
  id: string;
  name: string;
  date: string;
  aoe?: boolean;
  href: string;
  /** The record's eligibility, its first sentence, or null. */
  who: string | null;
  /** "Who and where" when `who` is the record's region sentence, which may
   * name only a place ("In person in Espoo, Finland."); absent for a line
   * made from the recorded groups, which says who can apply. */
  whoLabel?: string;
  lang?: string;
  homepage?: string;
}

const pulse = rawPulse as Pulse;

const count = (value: number) => value.toLocaleString('en-US');

/** How many earlier posts the third column lists under the newest. */
const EARLIER_POSTS = 2;

/**
 * The newest Updates posts, from the blog plugin's own recent-posts list (a
 * few hundred bytes the blog sidebar already builds): the monthly free-access
 * dispatch is the most editorial thing the site writes. A permalink carries
 * the base URL, which Link keeps as is.
 */
function dispatches(): Array<{title: string; permalink: string; date: string}> {
  const posts = (rawPosts as {items: Array<{title: string; permalink: string; date: string; unlisted?: boolean}>}).items;
  return posts
    .filter((item) => !item.unlisted)
    .slice(0, 1 + EARLIER_POSTS)
    .map((post) => ({title: post.title, permalink: post.permalink, date: post.date.slice(0, 10)}));
}

/** A column's door: its words and the homepage's arrow, kept with the last
 * word when the line wraps (decoration beside the words). */
function Door({text}: {text: string}): ReactNode {
  return <TrailingArrow text={text} className={styles.arrow} />;
}

/** A recent addition's line under its name: where it sits, what it costs,
 * its language. The shelf's last word and the cost are one unbreakable run,
 * so a long shelf name wraps before the cost and its dot never stands alone
 * on a line (review round 2: "● Free" fell to a line of its own under
 * "Learning › Lectures & assignments from real classes"). Not where the text
 * is huge for the band (styles.module.css .keep). */
function AddedMeta({row}: {row: LatestAdded}): ReactNode {
  const place = `${PILLAR_WORDS[row.pillar] ?? row.pillar} › ${row.shelf}`;
  const cut = place.lastIndexOf(' ') + 1;
  return (
    <span className={styles.addedMeta}>
      {place.slice(0, cut)}
      <span className={styles.keep}>
        {place.slice(cut)}
        <CostLabel cost={row.cost} className={styles.addedCost}>
          {COST_LABELS[row.cost] ?? row.cost}
        </CostLabel>
      </span>
      {row.language ? (
        <>
          {' '}
          <span className={styles.addedLanguage} lang={row.language.lang}>
            {row.language.text}
          </span>
        </>
      ) : null}
    </span>
  );
}

export default function HubPulse(): ReactNode {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const {updated, added, windows} = pulse;
  if (!updated) return null;
  const closing = today !== null ? closingWithin14Days(windows, today) : null;
  const sinceUpdate = today !== null ? daysUntil(today, updated) : null;
  // Before the clock: the windows still ahead at our last update, the count
  // /closing-soon's own list starts with without JavaScript.
  const ahead = windows.filter(([date]) => date >= updated).length;

  const closingDoor =
    closing === null
      ? `All ${count(ahead)} deadlines and start dates, in date order`
      : closing === 0
        ? 'All dates: nothing closes in the next 14 days'
        : `All dates: ${count(closing)} close in the next 14 days`;

  const [dispatch, ...earlier] = dispatches();
  // The post's own description, when the build read it from the same post.
  const summary = dispatch && pulse.dispatch?.date === dispatch.date ? pulse.dispatch.summary : null;
  // The next three to close, named. On the reader's day, the first three
  // still open; before the clock is known (the server, a reader without
  // JavaScript), the first three after our last update, with full dates, as
  // /closing-soon's own list starts. The data carries a dozen, so a build
  // read a week later still has three ahead; when it runs out, the door's
  // count stays and nothing is named.
  const named = (pulse.next ?? [])
    .map((window) => ({window, days: today !== null ? daysLeft(window, today) : null}))
    .filter(({days}) => days === null || days >= 0)
    .slice(0, 3);
  const latest = pulse.latest ?? [];

  return (
    <section className={styles.pulse} aria-labelledby="whats-new" data-hub-pulse="">
      <div className={`container ${styles.inner}`}>
        {/* A plain h2, as the homepage's others: the theme Heading adds a "#"
            link, a tab stop with nothing to say. */}
        <h2 id="whats-new" className={styles.heading}>
          What&apos;s new
        </h2>
        {/* One box, three ruled columns (stacked below about 900px, or where
            the text is large for the width), in the order a
            returning reader asks: what is new, what is about to close, what
            did you write. Each ends in the door to its whole list. */}
        <div className={styles.box}>
          <section className={styles.cell} aria-labelledby="pulse-added">
            <h3 id="pulse-added" className={styles.cellTitle}>
              Recently added
            </h3>
            {latest.length > 0 && (
              <ul className={styles.added} role="list" data-hub-pulse-latest="">
                {latest.map((row) => (
                  <li key={row.id} data-added={row.id}>
                    {/* /new's row: the whole row is the entry's one link. */}
                    <Link className={styles.addedRow} to={row.href} data-home-added="">
                      <span className={styles.addedName}>
                        <EntryName name={row.name} homepage={row.homepage} id={row.id} contentLanguage={row.lang} />
                      </span>
                      <AddedMeta row={row} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.all}>
              <Link to="/new" data-hub-pulse-added={added.total}>
                <Door
                  text={added.to ? `All ${count(added.total)} added in the 30 days to ${formatDay(added.to)}` : 'Everything added lately'}
                />
              </Link>
            </p>
          </section>
          <section className={styles.cell} aria-labelledby="pulse-closing">
            <h3 id="pulse-closing" className={styles.cellTitle}>
              Closing soon
            </h3>
            {named.length > 0 && (
              // Keyed by the names it holds: when the reader's day replaces
              // the three our last update knew, the new three fade in rather
              // than swapping in place; when they are the same three, nothing
              // moves. Under reduced motion, no fade.
              <ol
                key={named.map(({window}) => window.id).join(' ')}
                className={styles.next}
                role="list"
                aria-label="Next to close"
                data-hub-pulse-next="">
                {named.map(({window, days}, index) => {
                  // A day said once: three that close on the same day read
                  // "Sun 25 Oct · closes today" three times. The later ones
                  // keep the date for a screen reader, hidden from the eye,
                  // so each item still says its day.
                  const sameDay = index > 0 && named[index - 1]!.window.date === window.date;
                  return (
                    <li key={window.id} className={styles.nextItem} data-window={window.id}>
                      {/* So the eye can see that they close together, not an
                          undated row. Hidden from a screen reader, which
                          hears the date. */}
                      {sameDay && (
                        <p className={styles.nextSame} aria-hidden="true">
                          Same day
                        </p>
                      )}
                      <p className={`${styles.nextWhen} ${sameDay ? styles.visuallyHidden : ''}`}>
                        <time dateTime={window.date}>
                          {formatDay(window.date, {weekday: days !== null, year: needsYear(window.date, today)})}
                        </time>
                        {days !== null && (
                          <>
                            {' '}
                            <span className={styles.nextDays}>
                              {days === 0 ? 'closes today' : `closes ${relativeDayWords(days)}`}
                            </span>
                          </>
                        )}
                      </p>
                      <div className={styles.nextBody}>
                        <Link to={window.href} className={styles.nextName}>
                          <EntryName
                            name={window.name}
                            homepage={window.homepage}
                            id={window.id}
                            contentLanguage={window.lang}
                          />
                        </Link>
                        {window.who && (
                          <p className={styles.nextWho}>
                            <span className={styles.nextWhoLabel}>{window.whoLabel ?? 'Who can apply'}:</span>{' '}
                            {/* The excerpt mark kept with the last word, so a
                                wrap never leaves "…" alone on a line. */}
                            {window.who.replace(/ …$/, '\u00a0…')}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className={styles.all}>
              <Link to="/closing-soon" data-hub-pulse-closing={closing ?? ahead}>
                <Door text={closingDoor} />
              </Link>
            </p>
          </section>
          <section className={styles.cell} aria-labelledby="pulse-update">
            <h3 id="pulse-update" className={styles.cellTitle}>
              Latest update
            </h3>
            {dispatch && (
              <div className={styles.dispatch}>
                <p className={styles.when}>
                  <time dateTime={dispatch.date}>{formatDay(dispatch.date)}</time>
                </p>
                <Link className={styles.headline} to={dispatch.permalink} data-hub-pulse-dispatch="">
                  {dispatch.title}
                </Link>
                {summary && <p className={styles.summary}>{summary}</p>}
              </div>
            )}
            {earlier.length > 0 && (
              <ul className={styles.earlier} role="list" aria-label="Earlier updates">
                {earlier.map((post) => (
                  <li key={post.permalink}>
                    <p className={styles.when}>
                      <time dateTime={post.date}>{formatDay(post.date)}</time>
                    </p>
                    <Link className={styles.earlierTitle} to={post.permalink} data-hub-pulse-earlier="">
                      {post.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.all}>
              <Link to="/updates">
                <Door text="All updates" />
              </Link>
            </p>
          </section>
        </div>
        {/* When the catalogue last changed. "Updated", not "added": a re-check
            counts, which is why this date can be later than the newest
            addition /new lists. */}
        <p className={styles.updated}>
          The Landscape was last updated on <time dateTime={updated}>{formatDay(updated)}</time>
          {sinceUpdate !== null && sinceUpdate < 0 ? ` (${relativeDayWords(sinceUpdate)})` : ''}
          {sinceUpdate === 0 ? ' (today)' : ''}, including re-checks of existing entries.
        </p>
      </div>
    </section>
  );
}
