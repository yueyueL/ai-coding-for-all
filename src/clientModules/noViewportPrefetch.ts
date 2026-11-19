/**
 * Do not buy a page the reader has not asked for.
 *
 * Docusaurus prefetches the route chunk of every internal link that merely
 * scrolls into view. On a site whose links point at a 1.3 MB map, that means a
 * reader who opens the homepage and never touches the map still pays for it.
 * Measured on a throttled mid-range phone at 1.6 Mbps against the gzipped
 * build: the homepage transferred 1,710 KB, of which 1,365 KB was a JavaScript
 * chunk the homepage never executes. /search transferred 1,997 KB for the same
 * reason and showed "Searching…" for 24 seconds.
 *
 * It does not even pay off for the reader who DOES open the map: homepage then
 * map costs 1,710 KB with the eager prefetch and 1,627 KB without it. The
 * prefetch never saved bytes. It only moved them earlier, onto everybody.
 *
 * So the viewport-triggered prefetch is switched off. The *intent*-triggered
 * one is untouched: Docusaurus calls a separate `preload` on hover, focus and
 * touchstart, so a reader who reaches for a link still gets its chunk starting
 * before the click lands. What goes away is speculative downloading on behalf
 * of someone who is paying by the megabyte.
 *
 * If this is ever reverted, re-measure first — with the network throttled and
 * against a gzipped build, because `docusaurus serve` sends everything
 * uncompressed and overstates transfer roughly fourfold.
 */
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

if (ExecutionEnvironment.canUseDOM) {
  // Two guards, because one browser family needs each.
  //
  // The DOM guard refuses the <link rel="prefetch"> the runtime appends. Only
  // that rel is refused: stylesheets, preloads, and the script tags webpack
  // appends for a chunk the reader actually asked for all pass through.
  //
  // The runtime guard replaces `window.docusaurus` outright. Assigning to its
  // `prefetch` property throws — the object is frozen, and that threw an
  // uncaught error on every navigation until it was found — but the property
  // ON window is writable, so the object can be swapped. That is what covers
  // WebKit, where `relList.supports('prefetch')` is false and Docusaurus falls
  // back to an XMLHttpRequest the DOM guard cannot see.
  const guardHead = () => {
    const head = document.head;
    if (!head || (head as unknown as {__noPrefetch?: boolean}).__noPrefetch) {
      return;
    }
    (head as unknown as {__noPrefetch?: boolean}).__noPrefetch = true;
    const originalAppend = head.appendChild.bind(head);
    head.appendChild = (<T extends Node>(node: T): T => {
      const el = node as unknown as {tagName?: string; rel?: string};
      if (el && el.tagName === 'LINK' && el.rel === 'prefetch') {
        return node;
      }
      return originalAppend(node) as T;
    }) as typeof head.appendChild;
  };

  // The head guard only sees <link rel="prefetch">. Docusaurus uses that only
  // where the browser supports it; WebKit does not, so every iOS and Safari
  // reader gets an XMLHttpRequest instead — invisible to the guard, and those
  // are exactly the metered readers this exists for.
  //
  // `window.docusaurus` is frozen, so its properties cannot be assigned. The
  // property ON window is writable, so the object can be replaced wholesale.
  // Replacing it neuters prefetch on both paths at once, and preload is copied
  // through untouched so reaching for a link still starts its download.
  const replaceRuntime = (): boolean => {
    const holder = window as unknown as {docusaurus?: Record<string, unknown>};
    const current = holder.docusaurus;
    if (!current || typeof current.prefetch !== 'function') {
      return false;
    }
    const replacement: Record<string, unknown> = {};
    for (const key of Object.getOwnPropertyNames(current)) {
      replacement[key] = current[key];
    }
    replacement.prefetch = () => false;
    try {
      holder.docusaurus = Object.freeze(replacement);
    } catch {
      // A future Docusaurus could make the property itself read-only. The head
      // guard still covers every browser that supports link prefetching.
      return true;
    }
    return true;
  };

  guardHead();
  if (!replaceRuntime()) {
    // The runtime global is assigned after client modules evaluate, so retry
    // across the next frames rather than racing it.
    let attempts = 0;
    const retry = () => {
      if (replaceRuntime() || (attempts += 1) > 30) {
        return;
      }
      window.requestAnimationFrame(retry);
    };
    window.requestAnimationFrame(retry);
  }
}
