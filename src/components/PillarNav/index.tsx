import {createContext, type ReactNode, useContext, useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import useIsomorphicLayoutEffect from '@docusaurus/useIsomorphicLayoutEffect';
import {useLocation} from '@docusaurus/router';
import {useLocalPathname} from '@docusaurus/theme-common/internal';
import {GROUP_PATH, carriedHref, tabRowFor, type Tab} from '@site/src/data/siteNav';
import styles from './styles.module.css';

/**
 * A subject's tab row (2026-11-11): the row GitHub puts under a section's
 * name (Explore · Topics · Trending). The subject is the header's word; the
 * tabs are that subject's views, the first its front door, the current one
 * underlined in the site's blue. A reader on the Learning map can see that
 * Courses, In your language and the guides are its siblings and reach them
 * in one step. Only Opportunities had such a row
 * (ClosingSoon/OpportunitiesNav, which this generalises).
 *
 * The page does not say which row it wants: the row and its current tab come
 * from the address (src/data/siteNav.ts `tabRowFor`), the same data the
 * header lights its item from, so the two cannot disagree. Renders nothing
 * on a page that has no row.
 *
 * One place on every page: src/theme/Layout draws it as a band right under
 * the header, across the window and on the header's own gutter, before any
 * page frame (GitHub's Explore subnav sits the same way above a narrower
 * page). A row inside each page's frame stood where that frame put it — at
 * x=24 on the Learning map, 104 on In your language, 316 beside a docs
 * sidebar, 16px lower on docs pages — so the tabs moved under the pointer
 * as a reader went from tab to tab. Pages leave it alone.
 *
 * Links, not tabs: each is its own page with its own URL, so this is a <nav>
 * of links with aria-current, and it works without JavaScript. On a narrow
 * screen the row scrolls sideways rather than wrapping, so every page keeps
 * one row height.
 */

/** False on a page that must not show a row whatever its address says: the
 * 404, whose address can sit under a subject (/learning/typo). */
export const TabRowAllowed = createContext(true);

/** Scroll the row just far enough to show the current tab whole, clear of
 * the subject's name pinned at the row's start, with a little of its
 * neighbour. The same lines run twice: inline, as the row is parsed (so a
 * phone's first paint is already right, before or without hydration), and
 * after a client-side move between pages. */
const REVEAL_MARGIN = 24;
const REVEAL_SCRIPT = `(function(b){var c=b&&b.querySelector('[aria-current]');if(!c)return;var l=c.offsetLeft-b.firstElementChild.offsetWidth-${REVEAL_MARGIN},r=c.offsetLeft+c.offsetWidth+${REVEAL_MARGIN};if(r>b.clientWidth)b.scrollLeft=Math.max(0,Math.min(l,r-b.clientWidth))})(document.currentScript.previousElementSibling)`;

function reveal(box: HTMLElement | null): void {
  const current = box?.querySelector<HTMLElement>('[aria-current]');
  const subject = box?.firstElementChild as HTMLElement | null | undefined;
  if (!box || !current || !subject) return;
  const left = current.offsetLeft - subject.offsetWidth - REVEAL_MARGIN;
  const right = current.offsetLeft + current.offsetWidth + REVEAL_MARGIN;
  box.scrollLeft = right > box.clientWidth ? Math.max(0, Math.min(left, right - box.clientWidth)) : 0;
}

export default function PillarNav(): ReactNode {
  const pathname = useLocalPathname();
  const allowed = useContext(TabRowAllowed);
  const row = allowed ? tabRowFor(pathname) : null;
  const scroller = useRef<HTMLDivElement>(null);
  useIsomorphicLayoutEffect(() => reveal(scroller.current), [pathname]);
  // Carried query keys, after mount only: the server and the first client
  // paint have no query, so the links hydrate as rendered and then gain it.
  // The page writes its own address with history.replaceState, which
  // useLocation does not see, so the address is read again on focus and
  // pointer entry, just before the link is used.
  const {search} = useLocation();
  const [query, setQuery] = useState('');
  useEffect(() => setQuery(search), [search]);
  const fresh = () => setQuery(window.location.search);
  const here = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const hrefFor = (tab: Tab): string => (query || here.startsWith(GROUP_PATH) ? carriedHref(tab, here, query) : tab.to);
  if (!row) return null;
  return (
    <nav className={styles.nav} aria-label={row.subject.label} data-pillar-nav={row.subject.id}>
      <div className={styles.scroller} ref={scroller}>
        {/* The subject's name, for the eye; the nav's own label says it to a
            screen reader, so it is not read twice. */}
        <span className={styles.subject} aria-hidden="true">
          {row.subject.label}
        </span>
        <ul className={styles.list}>
          {row.subject.tabs.map((tab) => (
            <li key={tab.id}>
              <Link
                to={hrefFor(tab)}
                onFocus={fresh}
                onPointerEnter={fresh}
                className={styles.item}
                // "page" on the tab's own page; "true" on a page under it
                // (an area guide under The field), where the link leads up.
                aria-current={tab === row.current ? (tab.to === here ? 'page' : 'true') : undefined}
                data-label={tab.label}>
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <script dangerouslySetInnerHTML={{__html: REVEAL_SCRIPT}} />
    </nav>
  );
}
