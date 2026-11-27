import {useEffect, type RefObject} from 'react';

/**
 * WCAG 2.4.11, Focus Not Obscured, for a bar stuck to the foot of the screen.
 *
 * WHY IT IS SHARED. /landscape's compare tray sticks to the foot of the
 * screen, and Tab walked onto tiles entirely behind it (judged: 24 of 60
 * focus stops at 390, 5 at 1440). The shelf pages' compare bar arrived with
 * the same defect and without the fix (accessibility review, 2026-11-28: 10
 * of 80 stops fully hidden at 1440, 12 at 390). This is the one
 * implementation both use.
 *
 * WHAT IT DOES. While `shown`, the page's bottom scroll padding is the bar's
 * height, so the browser scrolls a focused element clear of it. It follows
 * the bar's height (its words change, it wraps on a phone) and gives the
 * padding back when the bar goes. The bar's own buttons sit in that padding,
 * so src/css/custom.css turns it off while focus is in the bar: a bar this
 * serves carries data-compare-bar or data-compare-tray.
 *
 * WHAT IT DOES NOT DO: render the bar or decide when it shows. `barRef` must
 * point at the bar whenever `shown` is true.
 */
export function useStickyFootPadding(
  shown: boolean,
  barRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const bar = barRef.current;
    if (!shown || !bar) return undefined;
    const root = document.documentElement;
    const apply = () => {
      root.style.scrollPaddingBottom = `${Math.ceil(bar.getBoundingClientRect().height)}px`;
    };
    apply();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;
    observer?.observe(bar);
    return () => {
      observer?.disconnect();
      root.style.scrollPaddingBottom = '';
    };
  }, [shown, barRef]);
}
