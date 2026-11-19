import {useEffect, useRef, useState, type ReactNode} from 'react';
import styles from './styles.module.css';

/**
 * The phone filter drawer, shared by the maps.
 *
 * WHAT IT DOES. On a wide screen every control is inline, exactly where the
 * page put it. Below `narrowQuery` (a phone) the controls passed as
 * `children` collapse behind a counted "Filters" button, and open as a modal
 * dialog: focus moves in, Tab wraps, Escape closes, the page behind stops
 * scrolling, and focus returns to where it was. The controls passed as
 * `always` — the Search field — stay visible at every width, beside the
 * button; so does `status`, the "N of M shown" line, so the count is readable
 * with the drawer closed.
 *
 * WHAT IT DOES NOT DO. It owns no filter state and never touches the URL. The
 * page's own `update()` keeps owning the query string and history, so a deep
 * link, Back and Forward behave exactly as they did before the drawer existed.
 * Whether the drawer is open is not in the URL either, the same as /landscape.
 *
 * SERVER RENDER IS THE INLINE LAYOUT. `isNarrow` is unknown until mount, so
 * the server HTML and the first client render carry `always` and `children`
 * inline, with no dialog role, no toggle and no header. A reader without
 * JavaScript gets every control; hydration matches byte for byte. A phone
 * WITH JavaScript hides the drawer's controls from the first paint by CSS
 * alone (styles.module.css, `html[data-theme]`, which Docusaurus's inline
 * colour-mode script sets before paint and a no-JS page never has), so it
 * does not paint every control inline and then jump when they collapse:
 * that shift measured CLS 0.177 on /people at 4x CPU, 0.031 after.
 *
 * THE TOGGLE'S PLACE IS HELD FROM THE FIRST PAINT. Until mount a phone with
 * JavaScript draws an invisible, inert box of the toggle's own size where the
 * toggle will be (a <span>, never a button that does nothing). Without it the
 * count fitted beside the search box before hydration and wrapped under it
 * after, and /learning's whole board jumped 42px at hydration on a phone —
 * CLS 0.006 on main, 0.255 here (visual D1, weight W1, 2026-10-17); /people
 * moved 17px. A no-JS page never draws it (`.toggle` is display:none there).
 * The drawer starts closed.
 *
 * This is the drawer /landscape grew in place (src/pages/landscape.tsx,
 * `filterDrawerOpen`), lifted out so /people and /learning stop each carrying
 * a fifth of a screen of selects above the first tile. One deliberate change:
 * opening it focuses the first CONTROL rather than the first focusable, which
 * on the landscape was the Close button in the header.
 */

// `summary` is focusable and was missing: the Tab loop wrapped from the last
// select back to the top and never reached the visible "More filters"
// summary, so on phones 7 of 9 Landscape filters and 5 of 7 Learning filters
// could not be reached by keyboard (measured 2026-09-23).
const FOCUSABLE =
  'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';

function isRendered(element: HTMLElement): boolean {
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility();
  }
  return element.getClientRects().length > 0;
}

export type FilterDrawerLabels = {
  /** The toggle's text. Default "Filters". */
  toggle?: string;
  /** The Close button in the drawer header. Default "Close filters". */
  close?: string;
  /** The backdrop's accessible name. Default "Close filters". */
  dismiss?: string;
};

export type FilterDrawerProps = {
  /** DOM id of the drawer; the toggle's aria-controls and the focus trap use it. */
  id: string;
  /** The dialog's heading, shown in the drawer header on a phone. */
  title: string;
  /** How many filters inside the drawer are narrowing the result — the badge. */
  activeCount: number;
  /** The "N of M shown" line. Rendered beside the toggle on a phone. */
  status?: ReactNode;
  /** Controls that stay visible at every width (Search). */
  always?: ReactNode;
  /** Controls that collapse into the drawer below `narrowQuery`. */
  children: ReactNode;
  /** The media query that means "phone". Default matches /landscape. It must
   * match the max-width of the pre-paint rule in styles.module.css, or controls
   * between the two breakpoints flash before hydration. */
  narrowQuery?: string;
  labels?: FilterDrawerLabels;
  /**
   * Optional. The words of a button at the foot of the OPEN phone drawer that
   * closes it — "Show 212 of 3,244" — so a reader sees what the filters give
   * before leaving the drawer (ui-maps UIM-15: 70% of the drawer was empty
   * and it said nothing about the result). Only the phone drawer renders it;
   * the page's own status line stays the live region.
   */
  showLabel?: string;
};

export default function FilterDrawer({
  id,
  title,
  activeCount,
  status,
  always,
  children,
  narrowQuery = '(max-width: 767px)',
  labels,
  showLabel,
}: FilterDrawerProps): ReactNode {
  const [open, setOpen] = useState(false);
  // Unknown during SSR and the first client render, so the markup starts
  // inline and the phone collapses only after mount.
  const [isNarrow, setIsNarrow] = useState<boolean | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const media = window.matchMedia(narrowQuery);
    setIsNarrow(media.matches);
    const onChange = () => setIsNarrow(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [narrowQuery]);

  // Widening past the breakpoint lays the controls back inline; an "open"
  // drawer nobody can see would otherwise reappear the next time the window
  // narrowed, with a toggle claiming aria-expanded for nothing.
  useEffect(() => {
    if (isNarrow === false) setOpen(false);
  }, [isNarrow]);

  useEffect(() => {
    if (!open || isNarrow !== true) {
      return;
    }
    const drawer = document.getElementById(id);
    if (!drawer) {
      return;
    }
    const previous = document.activeElement;
    // Only what is actually rendered. A select behind a closed "More filters"
    // disclosure matches the selector and cannot take focus; if it counted as
    // the LAST target, Tab from the disclosure's summary would leave the
    // dialog instead of wrapping. Measured: such a select still reports one
    // client rect in Chromium (closed <details> skips layout with
    // content-visibility, not display:none), so getClientRects() is not the
    // test — checkVisibility() is.
    const focusables = () =>
      [...drawer.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => !element.hasAttribute('disabled') && isRendered(element),
      );
    const initial = focusables();
    // The first control, not the Close button that precedes it in the header:
    // the reader pressed "Filters" to filter.
    (
      initial.find((element) => !element.closest('[data-filter-drawer-header]')) ??
      initial[0]
    )?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const targets = focusables();
      if (targets.length === 0) {
        return;
      }
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement) {
        previous.focus();
      } else {
        toggleRef.current?.focus();
      }
    };
  }, [open, isNarrow, id]);

  const narrow = isNarrow === true;
  const showing = narrow && open;
  const titleId = `${id}-title`;

  return (
    <div
      className={styles.root}
      data-filter-drawer
      data-narrow={narrow ? 'true' : undefined}
      // Read by the page's stylesheet: a fixed drawer inside a sticky,
      // z-indexed bar is trapped in that bar's stacking context, and the page
      // lifts the bar while its drawer is open.
      data-filter-drawer-open={showing ? 'true' : undefined}>
      <div className={styles.row}>
        {always}
        {isNarrow === null && (
          // Only the toggle's box, for the layout before mount; see above.
          <span className={styles.toggle} aria-hidden="true" data-filter-drawer-placeholder>
            {labels?.toggle ?? 'Filters'}
            {activeCount > 0 && <span className={styles.count}>{activeCount}</span>}
          </span>
        )}
        {narrow && (
          <button
            ref={toggleRef}
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((current) => !current)}>
            {labels?.toggle ?? 'Filters'}
            {activeCount > 0 && <span className={styles.count}>{activeCount}</span>}
          </button>
        )}
        {showing && (
          <button
            type="button"
            className={styles.backdrop}
            aria-label={labels?.dismiss ?? 'Close filters'}
            onClick={() => setOpen(false)}
          />
        )}
        <div
          id={id}
          className={styles.drawer}
          data-open={showing ? 'true' : undefined}
          role={narrow ? 'dialog' : undefined}
          aria-modal={showing ? true : undefined}
          aria-labelledby={narrow ? titleId : undefined}>
          {narrow && (
            <div className={styles.header} data-filter-drawer-header>
              <h2 id={titleId}>{title}</h2>
              <button type="button" className={styles.close} onClick={() => setOpen(false)}>
                {labels?.close ?? 'Close filters'}
              </button>
            </div>
          )}
          {children}
          {showing && showLabel ? (
            <button type="button" className={styles.show} onClick={() => setOpen(false)}>
              {showLabel}
            </button>
          ) : null}
        </div>
        {status}
      </div>
    </div>
  );
}
