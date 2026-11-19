import {useEffect, useRef, useState, type ReactNode} from 'react';
import Translate from '@docusaurus/Translate';
import Icon from '@site/src/components/Icon';
import styles from './styles.module.css';

export const PHONE_CARD_QUERY = '(max-width: 767px), (max-width: 1024px) and (pointer: coarse)';
export const isPhoneCard = () => window.matchMedia(PHONE_CARD_QUERY).matches;

function isVisible(element: HTMLElement): boolean {
  if (typeof element.checkVisibility === 'function') return element.checkVisibility();
  // Safari versions with popovers but without checkVisibility still need to
  // exclude controls behind native, closed disclosures from the Tab loop.
  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
    if (parent instanceof HTMLDetailsElement && !parent.open &&
        !parent.querySelector(':scope > summary')?.contains(element)) return false;
  }
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
}

/** Only the open card renders these controls. The server's native details
 * and desktop card keep their existing anatomy, with no extra per-row DOM.
 * `title`: the entry's name, as the sheet's header (the Landscape, since
 * 2026-11-11: a sheet headed "Details" over a page of 4,041 things did not
 * say which one was open once its first lines scrolled away). The card's own
 * name line steps aside then, so the name is said once. */
export function MapCardClose({close, title}: {close: () => void; title?: string}): ReactNode {
  return <div className={styles.controls} data-map-sheet-controls="" data-map-sheet-titled={title ? '' : undefined}>
    <span className={title ? styles.title : undefined}>
      {title ?? <Translate id="mapCard.details">Details</Translate>}
    </span>
    <button type="button" data-map-sheet-close="" onClick={close}>
      <Translate id="mapCard.close">Close</Translate> <Icon name="close" size={16} />
    </button>
  </div>;
}

/** Previous / Next within the list an open card belongs to: the foot of the
 * phone sheet and of the desktop drawer, so a reader walks a shelf without
 * closing, finding and opening again. Only the open card renders it. A step
 * that does not exist (the first or last entry) is marked aria-disabled and
 * does nothing, rather than being removed or disabled: the two buttons never
 * change places, and focus stays on the one just pressed at the end of the
 * list. */
export function MapCardNav({onPrevious, onNext}: {
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
}): ReactNode {
  return <div className={styles.nav} data-map-card-nav="">
    <button type="button" data-map-card-step="previous" aria-disabled={onPrevious ? undefined : true} onClick={onPrevious ?? undefined}>
      <Icon name="arrow-left" size={16} /> <Translate id="mapCard.previous">Previous</Translate>
    </button>
    <button type="button" data-map-card-step="next" aria-disabled={onNext ? undefined : true} onClick={onNext ?? undefined}>
      <Translate id="mapCard.next">Next</Translate> <Icon name="arrow-right" size={16} />
    </button>
  </div>;
}

/** The entries of the list `details` belongs to (`scope`: a selector for
 * that list's element), in screen order, with this one's place among them. */
export function cardNeighbours(details: Element, scope: string, entry: string): {
  previous: HTMLElement | null;
  next: HTMLElement | null;
} {
  const list = details.closest(scope);
  const all = list ? [...list.querySelectorAll<HTMLElement>(entry)] : [];
  const at = all.indexOf(details as HTMLElement);
  return {previous: at > 0 ? all[at - 1] : null, next: at >= 0 && at < all.length - 1 ? all[at + 1] : null};
}

/**
 * THE DESKTOP DRAWER (whole-site round, 2026-11-11): the open card of a map
 * drawn as a panel fixed at the right of the screen, in the browser's top
 * layer, so the map beside it stays visible and scrolls. It replaces the
 * 368px popover that covered an entry's neighbours and the heading above it,
 * and the in-flow accordion on category pages.
 *
 * Like the phone sheet below it enhances the SAME native card: nothing is
 * moved or copied, and a reader without JavaScript (or with a browser that
 * predates the Popover API) keeps the card in the flow under its row. Unlike
 * the sheet it is not modal: nothing is inert, the page scrolls, and the
 * map's own dismissal rules (src/lib/useCardDismissal.ts) close it on
 * Escape, on a press outside it and when focus leaves it.
 */
export function useMapDrawer({openId, detailsFor, reserve, top}: {
  openId: string | null;
  detailsFor: (id: string) => string;
  /** The list the drawer must not cover. While the drawer is open this
   * element is padded at its inline end by as much as the drawer would
   * overlap it, so the entry that was pressed, and the column it sits in,
   * stay in view beside their details (review 2026-11-12: an entry in a
   * plate's right-hand third opened under its own drawer). A size container
   * lays itself out again for the narrower room. */
  reserve?: () => HTMLElement | null;
  /** Where the drawer starts, in viewport pixels: under whatever of the
   * page's own chrome is on screen. Read again as the page scrolls. */
  top?: () => number;
}): void {
  const [wide, setWide] = useState(false);
  const active = useRef<{card: HTMLElement; summary: HTMLElement | null; dispose: () => void} | null>(null);
  const reserved = useRef<{element: HTMLElement; previous: string} | null>(null);
  const reserveRef = useRef(reserve);
  const topRef = useRef(top);
  reserveRef.current = reserve;
  topRef.current = top;
  useEffect(() => {
    const media = window.matchMedia(PHONE_CARD_QUERY);
    const update = () => setWide(!media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    // After every commit, as the sheet does: a search can replace an open
    // entry's DOM while its id stays the same.
    const details = wide && openId ? document.querySelector<HTMLElement>(detailsFor(openId)) : null;
    const card = details?.querySelector<HTMLElement>(':scope > div') ?? null;
    if (active.current?.card === card) return;
    const leaving = active.current?.summary ?? null;
    active.current?.dispose();
    active.current = null;
    if (!card || typeof card.showPopover !== 'function') {
      release(reserved, leaving);
      return;
    }
    const summary = details?.querySelector<HTMLElement>(':scope > summary') ?? null;
    const saved = ['role', 'aria-label', 'popover'].map((key) => [key, card.getAttribute(key)] as const);
    card.dataset.mapDrawer = '';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', card.querySelector('[data-map-card-title]')?.textContent?.trim() || 'Entry details');
    card.setAttribute('popover', 'manual');
    const place = () => {
      const at = topRef.current?.();
      if (at !== undefined) card.style.setProperty('--map-drawer-top', `${Math.max(0, Math.round(at))}px`);
    };
    place();
    card.showPopover();
    card.scrollTop = 0;
    // A handover between entries keeps the room already made; only the
    // first opening makes it, and only by the overlap it measures.
    if (!reserved.current) {
      const element = reserveRef.current?.();
      if (element) {
        const style = getComputedStyle(element);
        const padding = parseFloat(style.paddingInlineEnd) || 0;
        const rect = element.getBoundingClientRect();
        const overlap = rect.right - padding - card.getBoundingClientRect().left + 24;
        const left = rect.width - (parseFloat(style.paddingInlineStart) || 0) - padding - overlap;
        // Only where the list keeps room for a column of names beside the
        // drawer (18rem): at 200% text on a laptop the drawer is 800px wide,
        // and narrowing the board to nothing would hide every entry.
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        if (overlap > 0 && left >= 18 * rem) {
          const before = summary?.getBoundingClientRect().top ?? null;
          reserved.current = {element, previous: element.style.paddingInlineEnd};
          element.style.paddingInlineEnd = `${Math.ceil(padding + overlap)}px`;
          keepInView(summary, before);
        }
      }
    }
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        place();
      });
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', onScroll);
    active.current = {card, summary, dispose: () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      if (card.matches(':popover-open')) card.hidePopover();
      delete card.dataset.mapDrawer;
      card.style.removeProperty('--map-drawer-top');
      for (const [key, value] of saved) {
        if (value === null) card.removeAttribute(key); else card.setAttribute(key, value);
      }
    }};
  });

  useEffect(() => () => {
    const leaving = active.current?.summary ?? null;
    active.current?.dispose();
    active.current = null;
    release(reserved, leaving);
  }, []);
}

/** Give back the room the drawer took, keeping the entry that was open
 * where the reader last saw it. */
function release(
  reserved: {current: {element: HTMLElement; previous: string} | null},
  anchor: HTMLElement | null,
): void {
  const room = reserved.current;
  if (!room) return;
  reserved.current = null;
  const before = anchor?.isConnected ? anchor.getBoundingClientRect().top : null;
  room.element.style.paddingInlineEnd = room.previous;
  keepInView(anchor, before);
}

/** After the list beside the drawer has laid itself out again, scroll by as
 * much as `anchor` moved, so it stays where it was on screen; and if it was
 * not on screen at all (a deep link still arriving), bring it into view. */
function keepInView(anchor: HTMLElement | null, before: number | null): void {
  if (!anchor?.isConnected || before === null) return;
  const rect = anchor.getBoundingClientRect();
  const navbar = document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0;
  if (before >= navbar && before < window.innerHeight) {
    window.scrollBy(0, rect.top - before);
  } else if (rect.bottom < navbar || rect.top > window.innerHeight) {
    anchor.scrollIntoView({block: 'center'});
  }
}

/** Enhance the SAME native card, rather than duplicating its data or moving
 * React-owned nodes. The browser top layer escapes grid containment/clipping.
 * Popovers do not supply modality: this hook owns inertness, focus and scroll.
 * Older engines retain the complete in-flow details fallback. */
export function useMobileMapSheet({openId, close, detailsFor}: {
  openId: string | null;
  close: () => void;
  detailsFor: (id: string) => string;
}): void {
  const [phone, setPhone] = useState(false);
  const closeRef = useRef(close);
  const activeSheet = useRef<{card: HTMLElement; dispose: () => void} | null>(null);
  closeRef.current = close;
  useEffect(() => {
    const media = window.matchMedia(PHONE_CARD_QUERY);
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    // A deferred search can move an open entry into a new results section.
    // Its id stays the same but React replaces its DOM, so reconcile the
    // actual card after each commit. Ordinary updates on the same card must
    // preserve the reader's focus, scroll and native source disclosure.
    const details = phone && openId
      ? document.querySelector<HTMLElement>(detailsFor(openId)) : null;
    const card = details?.querySelector<HTMLElement>(':scope > div');
    const summary = details?.querySelector<HTMLElement>(':scope > summary');
    if (activeSheet.current?.card === card) return;
    activeSheet.current?.dispose();
    activeSheet.current = null;
    if (!card || !summary || typeof card.showPopover !== 'function') return;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const viewportWidth = document.documentElement.clientWidth;
    const triggerTop = summary.getBoundingClientRect().top;
    const pathname = window.location.pathname;
    const bodyStyle = document.body.getAttribute('style');
    const saved = ['role', 'aria-modal', 'aria-label', 'popover'].map(key => [key, card.getAttribute(key)] as const);
    card.dataset.mapSheet = '';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', card.querySelector('[data-map-card-title]')?.textContent?.trim() || 'Entry details');
    card.setAttribute('popover', 'manual');
    document.documentElement.setAttribute('data-map-sheet-open', '');
    // Lock the layout viewport too: overflow:hidden alone lets iOS scroll
    // the document behind an internally scrolling card.
    Object.assign(document.body.style, {position: 'fixed', top: `${-scrollY}px`, left: `${-scrollX}px`, width: '100%', overflow: 'hidden'});
    const more = card.querySelector<HTMLDetailsElement>('[data-map-card-more]');
    if (more) more.open = false;

    // Inert siblings along the ancestor path; never inert an ancestor of the
    // card, which would also disable its links in the top layer.
    const inert: {element: HTMLElement; previous: string | null}[] = [];
    for (let branch: HTMLElement | null = card; branch?.parentElement && branch !== document.body; branch = branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
        inert.push({element: sibling, previous: sibling.getAttribute('inert')});
        sibling.setAttribute('inert', '');
      }
    }
    // Batch the source fold and inert writes before scrollTop forces layout.
    // Otherwise WebKit lays out the full map once here and again when the
    // focus target's visibility is checked after those additional writes.
    card.showPopover();
    card.scrollTop = 0;
    const targets = () => [...card.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, input, select, [tabindex="0"]')]
      .filter(element => !element.closest('[inert]') && isVisible(element));
    const focusFirst = () => (targets()[0] ?? card).focus({preventScroll: true});
    focusFirst();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const list = targets();
        const index = list.indexOf(document.activeElement as HTMLElement);
        const next = index < 0 ? (event.shiftKey ? list.length - 1 : 0)
          : (index + (event.shiftKey ? -1 : 1) + list.length) % list.length;
        // Safari's reduced keyboard navigation otherwise skips valid links
        // and buttons. Every visible action belongs in this modal's loop.
        event.preventDefault();
        (list[next] ?? card).focus();
      }
    };
    const focusin = (event: FocusEvent) => {
      if (!card.contains(event.target as Node)) focusFirst();
    };
    const outside = (event: MouseEvent) => {
      if (card.contains(event.target as Node)) return;
      // Keep the background inert until the ENTIRE gesture completes.
      // Closing on pointerdown allowed iOS's later click to open whatever
      // control appeared underneath the dismissed sheet (the hamburger).
      event.preventDefault();
      event.stopImmediatePropagation();
      closeRef.current();
    };
    window.addEventListener('keydown', keydown, true);
    window.addEventListener('focusin', focusin, true);
    window.addEventListener('click', outside, true);
    activeSheet.current = {card, dispose: () => {
      window.removeEventListener('keydown', keydown, true);
      window.removeEventListener('focusin', focusin, true);
      window.removeEventListener('click', outside, true);
      if (card.matches(':popover-open')) card.hidePopover();
      if (more) more.open = true;
      delete card.dataset.mapSheet;
      for (const [key, value] of saved) {
        if (value === null) card.removeAttribute(key); else card.setAttribute(key, value);
      }
      for (const {element, previous} of inert) {
        if (previous === null) element.removeAttribute('inert'); else element.setAttribute('inert', previous);
      }
      document.documentElement.removeAttribute('data-map-sheet-open');
      if (bodyStyle === null) document.body.removeAttribute('style'); else document.body.setAttribute('style', bodyStyle);
      // Route navigation owns its new scroll position; only restore on this
      // still-mounted map. Similar-card handovers remain within the map.
      if (summary.isConnected && window.location.pathname === pathname) {
        // Rotation reflows and folds the map. Preserve the visible entry,
        // rather than an absolute scroll offset into an unrelated new row.
        const minimumTop = Math.max(0, document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0) + 12;
        const maximumTop = Math.max(minimumTop, window.innerHeight - summary.offsetHeight - 12);
        const visibleTop = Math.min(maximumTop, Math.max(minimumTop, triggerTop));
        const top = viewportWidth === document.documentElement.clientWidth
          ? scrollY
          : window.scrollY + summary.getBoundingClientRect().top - visibleTop;
        window.scrollTo(scrollX, viewportWidth === document.documentElement.clientWidth ? top : Math.round(top));
        summary.focus({preventScroll: true});
      }
    }};
  });

  useEffect(() => () => {
    activeSheet.current?.dispose();
    activeSheet.current = null;
  }, []);
}
