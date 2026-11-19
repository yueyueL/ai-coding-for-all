import {useEffect, useState} from 'react';

/** How long typing must pause before the tiles change shape — map, labels and
 * rows on /landscape, icons and names on /learning and /people. Long enough
 * to cover the gap between two keystrokes of an ordinary typist, short enough
 * that the new shape arrives while the reader is looking. */
export const TYPING_SETTLE_MS = 450;

/**
 * `target`, held back while the reader is typing: a change their keystrokes
 * caused waits until the typing pauses, so the tiles do not change shape
 * under them — the board still narrows as they type; only its shape waits.
 * Anything else (a select, a chip, a tab, an arrival by URL) applies at once,
 * because it did not stamp `typedAt`.
 *
 * Lifted out of /landscape on 2026-10-16, where it had been the density
 * effect since 2026-09-26, so /learning's and /people's 300-entry rule (Icons
 * back to Names) waits the same way; landscape-map-invariants.spec.ts and
 * map-tiles.spec.ts pin the behavior.
 *
 *   `typedAt`  when the search box last changed (Date.now()), 0 for never;
 *   `typing`   the text typed so far — a new keystroke re-measures the pause.
 */
export function useTypingSettled<T>(
  target: T,
  typedAt: {readonly current: number},
  typing: string,
  initial: T,
): T {
  const [shape, setShape] = useState<T>(initial);
  useEffect(() => {
    if (shape === target) return undefined;
    let timer = 0;
    let idle = 0;
    // Re-measured when the timer fires, not trusted from when it was set: a
    // keystroke can land between the two (its onChange stamps typedAt before
    // React re-runs this effect), and switching then would reshape the tiles
    // under that keystroke.
    //
    // And a pause the PAGE saw is not always a pause the reader made. On a
    // busy main thread (measured 2026-09-26: a slow phone, or four test
    // workers at once) a render can outlast the settle time while the next
    // keystroke waits in the input queue; the timer then fired first and the
    // tiles changed shape mid-word. So the switch also waits for an idle
    // moment, which the browser does not grant while input is queued, and
    // re-reads the clock there; isInputPending says the same thing directly
    // where it exists.
    const remaining = () => TYPING_SETTLE_MS - (Date.now() - typedAt.current);
    const apply = () => {
      if (remaining() > 0) {
        timer = window.setTimeout(schedule, remaining());
        return;
      }
      const scheduling = (navigator as {scheduling?: {isInputPending?: () => boolean}}).scheduling;
      if (typedAt.current !== 0 && scheduling?.isInputPending?.()) {
        timer = window.setTimeout(schedule, 50);
        return;
      }
      setShape(target);
    };
    function schedule() {
      if (remaining() > 0) {
        timer = window.setTimeout(schedule, remaining());
      } else if (typedAt.current !== 0 && typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(apply, {timeout: 2000});
      } else {
        apply();
      }
    }
    schedule();
    return () => {
      window.clearTimeout(timer);
      if (idle && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
    };
  }, [shape, target, typing, typedAt]);
  return shape;
}
