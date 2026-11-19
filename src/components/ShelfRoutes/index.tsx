import {Fragment, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import EntryName from '@site/src/components/EntryName';
import {revealRow} from '@site/src/lib/revealRow';
import {
  groupByIntent,
  type IntentBucket,
  type ShelfIntents,
} from '@site/src/lib/shelfIntents';
import {compareRenderOrder} from '@site/src/lib/landscapeFilter';
import type {ShelfData, ShelfItem} from '@site/src/components/ShelfLandscape';
// Two build-time maps, both a few KB: which page renders each shelf, and each
// shelf's live count. Together they say how many entries the ONE filter bar on
// this page searches, without importing a second shelf module (see below).
import sectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import shelfSummaries from '@generated/materials-index/default/shelf-summaries.json';
// The one definition of "retired" (plugins/lib/row-state.js — CommonJS, so the
// build plugins can require it; webpack and allowJs read it from here too).
import {isLive} from '@site/plugins/lib/row-state';
import styles from './styles.module.css';

/** A row as the chooser reads it: the shelf row plus the two editorial fields
 * plugins/materials-index.js projects onto it. */
type RouteItem = ShelfItem & {landmark?: string; routeStart?: boolean};

/** How many names a route may print. The judge's cap for picks in one group
 * is about four; `starts` is capped at three by scripts/test-shelf-intents. */
const MAX_NAMED = 4;

/**
 * The entries a route names as the place to start: ONE signal, never two.
 *
 * If the group holds Featured rows (a live row with a `landmark`), those
 * are the names — they are what the shelf below draws larger, so the chooser
 * and the shelf agree. Only when a group has no pick does it fall back to the
 * group's authored `starts`, in declared order. Printing both is what the
 * 2026-09-24 design review found on every Courses sub-group: a "Start with"
 * line naming Claude Code, Aider and OpenCode above larger tiles for Claude
 * Code, Gemini CLI, Codex CLI and OpenCode — two recommendations that
 * disagreed on the same screen.
 *
 * Only entries that are live and first-matched into THIS group are named, so
 * a name always leads to a row inside the group the route opens.
 */
export function routeStarts(
  bucket: IntentBucket<RouteItem>,
  starts: readonly string[] | undefined,
): RouteItem[] {
  const picks = bucket.entries.filter((item) => Boolean(item.landmark));
  if (picks.length > 0) {
    const position = (item: RouteItem) => {
      const index = (starts ?? []).indexOf(item.id);
      return index === -1 ? Number.MAX_SAFE_INTEGER : index;
    };
    return [...picks]
      .sort((a, b) => position(a) - position(b) || compareRenderOrder(a, b))
      .slice(0, MAX_NAMED);
  }
  const byId = new Map(bucket.entries.map((item) => [item.id, item]));
  return (starts ?? [])
    .map((id) => byId.get(id))
    .filter((item): item is RouteItem => Boolean(item))
    .slice(0, MAX_NAMED);
}

/**
 * How many entries the page's filter bar searches: every shelf this page
 * renders, counted live.
 *
 * A page can host several shelves under one bar (Quality holds three), and
 * the old link counted only the shelf of the chooser it sat in — "Search and
 * filter all 34" above a bar that searched 65, on seven pages. The shelves a
 * page renders are known at build time (shelf-section-pages.json, derived by
 * plugins/lib/shelf-mounts.js from the <ShelfLandscape> elements themselves),
 * so the total is summed from the live counts in shelf-summaries.json rather
 * than by importing every shelf module the page already imports once.
 */
function useSearchTotal(data: ShelfData, ownLive: number): number {
  const {pathname} = useLocation();
  const {siteConfig} = useDocusaurusContext();
  const pages = sectionPages as Record<string, string>;
  const counts = shelfSummaries as Record<string, {count: number}>;
  const base = siteConfig.baseUrl.replace(/\/$/, '');
  const here = pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const page = here.replace(/\/$/, '') || '/';
  if (pages[data.key] !== page) return ownLive;
  let total = 0;
  for (const [key, host] of Object.entries(pages)) {
    if (host !== page) continue;
    const count = counts[key]?.count;
    if (typeof count !== 'number') return ownLive;
    total += count;
  }
  return total;
}

/**
 * The chooser that goes ABOVE a shelf, so the page answers a question before
 * it hands over a list.
 *
 * WHY THIS EXISTS. Every overview page on this site had the same shape: a
 * short answer, then the entire shelf, then a table of the handful of entries
 * we happened to have written a page about. A reader arriving at a large shelf
 * met hundreds of entries before a sentence about what kinds of thing were in
 * front of them, and the table underneath named only the few with local pages. The reader's
 * question — "which of these is for me?" — was answered nowhere.
 *
 * So the routing moves above the inventory, and it is GENERATED from the same
 * intents that group the shelf below. That matters more than it looks: a
 * hand-written chooser goes stale the moment an entry is added, and this
 * repository has the receipts for that. Counts here are counted, not typed.
 *
 * WHAT IT IS NOT. Not a ranking, a filter, or a second miniature catalogue.
 * Each route is a question a reader arrives with, the distinction that helps
 * them answer it, and — since 2026-09-24 — where to start: the group's picks,
 * or, when it has none, its authored starts (routeStarts above). At most four
 * names, never the list. They were removed once because printing every start
 * made readers scan the catalogue twice; the 2026-09-24 page audit measured
 * the cost of removing them: 144 of 152 groups had authored starts and no
 * reader could see one before jumping ~6,000px down a phone to a group of
 * unlabelled rows. scripts/test-shelf-intents.mjs checks the routing metadata.
 *
 * Usage (docs pages): `<ShelfRoutes data={someShelf} />`, with the same
 * imported shelf module the page passes to <ShelfLandscape>. Nothing else to
 * author: questions, hints, counts and names all come from the shelf's data.
 */
export default function ShelfRoutes({
  data,
  footer,
}: {
  data: ShelfData;
  footer?: ReactNode;
}): ReactNode {
  const intents = data.intents as ShelfIntents | null | undefined;
  // isLive, not "not a tombstone": these counts answer "what can I open
  // today", like /learning and the shelf chooser, so a withdrawn course is not
  // counted. The shelf modules carry no tombstones, so on them this is exactly
  // the `lifecycle !== 'retired'` it replaced.
  const live = (data.items as RouteItem[]).filter((item) => isLive(item));
  const searchTotal = useSearchTotal(data, live.length);
  if (!intents) return null;
  const buckets = groupByIntent(live, intents);
  const startsFor = new Map(
    intents.groups.map((group) => [group.key, group.starts] as const),
  );

  return (
    <nav className={styles.routes} aria-label={`Ways into ${data.label}`}>
      {/* `intents.note` says WHY this shelf is cut this way — "grouped by what
          you would be doing while it plays", "grouped by what the course asks
          of you, not by subject". Sixteen shelves carry one, every one written
          in reader voice, and until 2026-09-10 nothing rendered it: the field
          was already inside the shelf module every reader downloads, so the
          bytes were being paid and the sentence shown to nobody.

          It belongs here rather than in a comment because the reader's next
          question after "which of these is for me?" is "why are these the
          choices?", and a chooser that answers only the first makes the second
          look arbitrary. validate-landscape keeps a repo path out of it. */}
      {intents.note ? <p className={styles.axis}>{intents.note}</p> : null}
      <ol className={styles.list}>
        {buckets.map((bucket) => {
          const target =
            bucket.href ?? `#shelf-group-${data.key}-${bucket.key}`;
          const named = routeStarts(
            bucket,
            bucket.isRest ? undefined : startsFor.get(bucket.key),
          );
          return (
            <li key={bucket.key} className={styles.route} data-route={bucket.key}>
              <p className={styles.routeHead}>
                <Link to={target} className={styles.routeLink} data-route-link>
                  {bucket.question}
                  <span className={styles.arrow} aria-hidden="true">
                    {' '}→
                  </span>
                </Link>
                <span className={styles.count} data-route-count>
                  {bucket.entries.length.toLocaleString('en-US')}
                </span>
              </p>
              {bucket.hint ? <p className={styles.hint}>{bucket.hint}</p> : null}
              {named.length > 0 ? (
                <p className={styles.starts} data-route-starts>
                  {/* CHANGED 2026-10-31 (terms round): "Start with:" — each
                      name is recommended for this route's question, so the
                      owner's words are "Suggested starting point(s)". */}
                  <span className={styles.startsLabel}>
                    {named.length === 1 ? 'Suggested starting point:' : 'Suggested starting points:'}
                  </span>{' '}
                  {named.map((item, index) => (
                    <Fragment key={item.id}>
                      {index > 0 ? ', ' : null}
                      <Link
                        to={`#shelf-entry-${item.id}`}
                        onClick={revealRow(item.id)}
                        data-route-start={item.id}>
                        <EntryName
                          name={item.name}
                          homepage={item.officialUrl ?? undefined}
                          id={item.id}
                          contentLanguage={(item.languageCodes ?? []).find(
                            (code) => code !== 'en',
                          )}
                        />
                      </Link>
                    </Fragment>
                  ))}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
      {/* The way past the chooser.
          Measured on a 390px phone: the search box for the courses shelf sits
          4,195px down /docs/learn/courses and 2,698px down /docs/tools, so a
          reader who arrives knowing what they want scrolls five screens of
          routing to reach it. Routing above the inventory is deliberate and
          stays; this is the door out of it. */}
      <p className={styles.searchJump}>
        <Link to="#shelf-filter" className={styles.routeLink} data-search-jump>
          Know what you want? Search or filter all{' '}
          {searchTotal.toLocaleString('en-US')}
          <span className={styles.arrow} aria-hidden="true"> →</span>
        </Link>
      </p>
      {footer}
    </nav>
  );
}
