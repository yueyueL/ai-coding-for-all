import {useEffect, useState, type RefObject} from 'react';

/**
 * A row of tabs or toggles that scrolls sideways when it is wider than its
 * screen (round 3, 2026-10-27): the tool page's tab row and the organization
 * page's "Everything from …" kinds share it.
 *
 *   - It says which edge has more beyond it (`start`, `end`), for the fade
 *     (scrollRow.module.css `.fade`), so a cut row reads as one that scrolls.
 *   - Whatever takes focus in it — by Tab, or by a click that selects it — is
 *     scrolled fully into the row, clear of the fade: the row's
 *     scroll-padding keeps it 1.75rem from either edge. Keyboard focus on
 *     "Compare" used to stay half under the fade with its ring cut.
 *
 * Set up after mount only (the server HTML and the first render carry no
 * edge attributes), so hydration agrees.
 */
/** On focus: the browser has already brought the item into the page's view,
 * so "nearest" only scrolls the row. */
function revealFocused(target: Element | null | undefined): void {
  if (target && 'scrollIntoView' in target) target.scrollIntoView({inline: 'nearest', block: 'nearest'});
}

/** After a selection, a resize or a load: the same, but the row only — never
 * the page (on a phone the tab row can be below the fold when the page
 * opens, and the page must not jump to it). */
export function revealInRow(row: HTMLElement | null | undefined, target: Element | null | undefined): void {
  if (!row || !target) return;
  const pad = parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0;
  const box = row.getBoundingClientRect();
  const item = target.getBoundingClientRect();
  const left = item.left - box.left + row.scrollLeft;
  const right = left + item.width;
  if (left - pad < row.scrollLeft) row.scrollLeft = Math.max(0, left - pad);
  else if (right + pad > row.scrollLeft + row.clientWidth) row.scrollLeft = right + pad - row.clientWidth;
}

export function useScrollRow(ref: RefObject<HTMLElement | null>, deps: readonly unknown[] = []): {start: boolean; end: boolean} {
  const [edges, setEdges] = useState<{start: boolean; end: boolean}>({start: false, end: false});
  useEffect(() => {
    const row = ref.current;
    if (!row) return undefined;
    const update = () => {
      const start = row.scrollLeft > 2;
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      setEdges((old) => (old.start === start && old.end === end ? old : {start, end}));
    };
    const onFocus = (event: FocusEvent) => revealFocused((event.target as Element | null)?.closest('a, button'));
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(row);
    update();
    row.addEventListener('scroll', update, {passive: true});
    row.addEventListener('focusin', onFocus);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      row.removeEventListener('scroll', update);
      row.removeEventListener('focusin', onFocus);
      window.removeEventListener('resize', update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return edges;
}
