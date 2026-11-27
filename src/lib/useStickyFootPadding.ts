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
 * WHAT IT DOES. While `shown`, <html> carries data-foot-bar and the bar's
 * height as --foot-bar-room, and src/css/custom.css gives a focused control
 * in <main> that much scroll-margin-bottom, so the browser scrolls it clear
 * of the bar. The bar's own controls get none, so focusing one never moves
 * the page. It follows the bar's height (its words change, it wraps on a
 * phone) and takes both back when the bar goes. A bar this serves carries
 * data-compare-bar or data-compare-tray.
 *
 * WHY NOT THE PAGE'S SCROLL PADDING (its first form, 2026-11-28). A root
 * scroll-padding-bottom also covered the bar's own buttons, which sit inside
 * it: focusing one scrolled the page about 400px. Turning the padding off
 * while focus was in the bar took html:has(... :focus-within), and Chrome
 * then re-checked that :has() across the whole document on every focus
 * change: the Landscape's phone search missed its recovery banner in 2 of 4
 * runs (4 of 4 passed without the rule). Focus listeners could not replace
 * it: Chrome scrolls the focused element into view before focus events fire.
 * Setting the attribute and the height restyles the page once when the bar
 * appears, goes or changes height, never per focus change.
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
    let room = '';
    const apply = () => {
      const next = `${Math.ceil(bar.getBoundingClientRect().height)}px`;
      if (next === room) return;
      room = next;
      root.style.setProperty('--foot-bar-room', next);
    };
    apply();
    root.setAttribute('data-foot-bar', '');
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;
    observer?.observe(bar);
    return () => {
      observer?.disconnect();
      root.removeAttribute('data-foot-bar');
      root.style.removeProperty('--foot-bar-room');
    };
  }, [shown, barRef]);
}
