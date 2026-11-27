/**
 * The 404 page's trailing-slash fix, and the one line every page runs so the
 * fix never strands a reader.
 *
 * A page's address with a trailing slash (/docs/tools/) is not a file on
 * GitHub Pages, which answers it with 404.html. src/theme/NotFound/index.tsx
 * puts slashRedirectScript() in that page's head: it replaces the address
 * with the one without the slash (/docs/tools) before the page renders.
 *
 * WHERE IT MUST STOP. A folder in the build with no page of its own (/docs,
 * /updates/2026: 85 of them) has no address without the slash: Pages answers
 * /docs with a 301 back to /docs/, which is 404.html again (checked on the
 * live site, 2026-11-28). The first version stripped the slash there too and
 * reloaded the tab without end. So the script leaves the address alone when
 * the page arrived by a redirect, and remembers, in this tab's
 * sessionStorage, the address it last stripped: arriving there again before
 * any other page has loaded, it stays. Either guard alone ends the loop (a
 * browser may not report the redirect, or may keep no storage).
 *
 * WHY EVERY PAGE CLEARS IT. Remembered for good, the address stranded a
 * reader who opened /docs/tools/ a second time in the same tab on "We can't
 * find that page" (review, 2026-11-28). slashHopClearScript() runs in every
 * page's head (docusaurus.config.ts) and forgets the address whenever a page
 * loads at an address without a trailing slash, as /docs/tools does. The
 * folder loop renders no such page between its hops, so it still stops.
 */
export const SLASH_HOP_KEY = 'aicfa.slashHop';

/** The head script of the 404 page. */
export function slashRedirectScript(baseUrl: string): string {
  // `<` escaped, so no base URL can end the script element early.
  const base = JSON.stringify(baseUrl).replace(/</g, '\\u003c');
  const key = JSON.stringify(SLASH_HOP_KEY);
  return (
    `(function(){var b=${base},p=location.pathname,w=window.performance,n,s;` +
    `if(p===b||p.charAt(p.length-1)!=='/')return;` +
    `n=w&&w.getEntriesByType&&w.getEntriesByType('navigation')[0];` +
    `if((n?n.redirectCount:w&&w.navigation&&w.navigation.redirectCount)>0)return;` +
    `try{s=sessionStorage.getItem(${key})}catch(e){}` +
    `if(s===p)return;` +
    `try{sessionStorage.setItem(${key},p)}catch(e){}` +
    `location.replace(p.replace(/\\/+$/,'')+location.search+location.hash)})()`
  );
}

/** The line every page runs: a page at an address without a trailing slash forgets the hop. */
export function slashHopClearScript(): string {
  const key = JSON.stringify(SLASH_HOP_KEY);
  return `try{location.pathname.slice(-1)!=='/'&&sessionStorage.removeItem(${key})}catch(e){}`;
}
