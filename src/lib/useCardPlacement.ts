import {useEffect, useRef, useState} from 'react';

import {isPhoneCard} from '@site/src/components/MobileMapSheet';

import {calculateLandscapeCardPlacement} from '@site/src/data/landscapeInteractions';

/** Where an open detail card should sit relative to the tile that owns it. */
export type CardPlacement = {above: boolean; shift: number; maxHeight: number | null};

/** One frozen value for "in flow, unshifted, unclamped".
 *
 * Shared rather than rebuilt per reset: /people resets placement for every
 * tile that is not open, and a fresh object each time made that reset a state
 * change on 998 tiles instead of a no-op. */
export const FLAT_CARD_PLACEMENT: CardPlacement = Object.freeze({
  above: false,
  shift: 0,
  maxHeight: null,
});

export type CardPlacementTargets = {
  card: HTMLElement | null;
  summary: HTMLElement | null;
} | null;

/**
 * The floating-card placement loop Learning and People share.
 *
 * Landscape, Learning and People all open one detail card at a time over a
 * grid of tiles, and all three have to answer the same three questions:
 * does the card fit below its tile or must it flip above, how far must it
 * shift to stay inside the viewport, and does it need a scroll cap. The maths
 * has always been shared (`calculateLandscapeCardPlacement`); the effect
 * around it is shared here by Learning and People; Landscape still has its
 * older per-tile loop because migrating that large map is a separate change.
 *
 * Three constraints are load-bearing and every one was learnt by breaking it:
 *
 *   MEASURE ON OPEN AND ON RESIZE, NEVER ON SCROLL. The original was a
 *   scroll-driven loop that restyled the card from inside a compositor-driven
 *   event, and the renderer does not survive that — it took the tab down with
 *   SIGTRAP, reported as "Aw Snap, error code 5".
 *
 *   MEASURE THE STICKY BAR. Each map has a filter bar that paints over the
 *   card. Without `occlusionSelector` the card believes the whole viewport top
 *   is free, flips above a tile that had plenty of room below it, and renders
 *   with its own title sliced off under the bar.
 *
 *   MAKE ROOM BEFORE MEASURING, NOT AFTER. A tile clicked low in the window
 *   gets only the space beneath it: on a 700px screen with a 220px bar that
 *   was 277px against 456px of content, and the reader saw a sentence cut in
 *   half. Scrolling afterwards would measure geometry that no longer applies.
 *
 * `resolveTargets` is called inside the effect, so a page may hold refs
 * (Landscape keeps one per entry) or query the DOM for whichever tile is open
 * (People and Learning keep none, which is worth ~5,000 hooks at hydration).
 */
export function useCardPlacement({
  open,
  targetKey,
  resolveTargets,
  occlusionSelector,
  makeRoom = false,
}: {
  /** Whether a card is open at all. */
  open: boolean;
  /**
   * Identity of the open card. A direct A → B switch leaves `open` true, so
   * this key makes the effect focus and measure the new card as well.
   */
  targetKey: string | null;
  /** Called inside the effect to find the open card and its summary. */
  resolveTargets: () => CardPlacementTargets;
  /** The sticky element that paints over the card, as a CSS selector. */
  occlusionSelector: string;
  /**
   * Scroll the tile up far enough for the card to fit before measuring.
   * Pages whose cards are tall and whose tiles are small want this; the
   * Landscape's cards open beside a compact grid and do not.
   */
  makeRoom?: boolean;
}): CardPlacement {
  const [placement, setPlacement] = useState<CardPlacement>(FLAT_CARD_PLACEMENT);
  // Held in a ref so a caller may pass an inline closure without the effect
  // re-running on every render — the effect's real dependencies are whether
  // a card is open and which card it is.
  const resolve = useRef(resolveTargets);
  resolve.current = resolveTargets;

  useEffect(() => {
    if (!open) {
      setPlacement(FLAT_CARD_PLACEMENT);
      return undefined;
    }
    const targets = resolve.current();
    const card = targets?.card ?? null;
    const summary = targets?.summary ?? null;
    if (!card) return undefined;

    // Chromium SIGTRAPs on mouse-down text selection while the native summary
    // still holds focus. Moving focus into the card makes a drag-select an
    // ordinary selection rather than a details hit-test.
    if (!isPhoneCard()) card.focus({preventScroll: true});

    const occluderBottom = () => {
      const bar = document.querySelector(occlusionSelector);
      return bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
    };

    if (makeRoom && summary && !isPhoneCard()) {
      const barBottom = occluderBottom();
      const rect = summary.getBoundingClientRect();
      const needed = card.scrollHeight + 16;
      const below = window.innerHeight - rect.bottom - 12;
      if (needed > below) {
        const room = Math.max(0, rect.top - (barBottom + 8));
        const delta = Math.min(room, needed - below);
        if (delta > 4) window.scrollBy(0, delta);
      }
    }

    const measure = () => {
      if (isPhoneCard()) { setPlacement(FLAT_CARD_PLACEMENT); return; }
      const rect = card.getBoundingClientRect();
      const summaryRect = summary?.getBoundingClientRect() ?? null;
      const next = calculateLandscapeCardPlacement({
        card: {left: rect.left, right: rect.right, top: rect.top, height: rect.height},
        summary: summaryRect ? {top: summaryRect.top, bottom: summaryRect.bottom} : null,
        // The LAYOUT viewport, not window.innerWidth — the fix /landscape got
        // on 2026-09-27 and this shared loop never did. On a phone innerWidth
        // is the visual viewport, and a card that overflows the page has
        // already zoomed it out by the time this runs: tapped from the right
        // column of 44px icons at 390px, a /learning card opened at 292-658,
        // the page grew to 658px, innerWidth read 658, and the clamp kept the
        // card off the edge (measured 2026-10-16). clientWidth is the width
        // the page lays out in, and excludes a scrollbar.
        viewport: {
          width: document.documentElement.clientWidth || window.innerWidth,
          height: window.innerHeight,
        },
        contentHeight: card.scrollHeight,
        currentShift: parseFloat(card.style.marginInlineStart) || 0,
        occlusionBottom: occluderBottom(),
      });
      // Identity-stable when nothing moved, so a resize that changes nothing
      // does not re-render the board.
      setPlacement((current) =>
        current.above === next.above &&
        current.shift === next.shift &&
        current.maxHeight === next.maxHeight
          ? current
          : next,
      );
    };
    measure();
    let frame = 0;
    const resized = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', resized);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resized); };
  }, [open, targetKey, occlusionSelector, makeRoom]);

  return placement;
}
