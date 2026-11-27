import type {ReactNode} from 'react';
import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import NotFoundContent from '@theme/NotFound/Content';
import {TabRowAllowed} from '@site/src/components/PillarNav';

/**
 * A page's address with a trailing slash (/landscape/, /docs/tools/) is not a
 * file on GitHub Pages, so Pages answers it with this page and a 404: the
 * reader saw "We can't find that page" until the scripts loaded and the
 * router swapped the real page in under the slashed address (14.7s on a slow
 * phone; accessibility review, 2026-11-28). The site's addresses have no
 * trailing slash (trailingSlash: false), so this script in the head replaces
 * the address with the one without it before the page renders. Only a
 * missing address gets this page, so a real directory (/people/evidence/)
 * and the redirect stubs (/learn/) never run it, and a missing /x/ becomes
 * /x and is answered here once more.
 *
 * WHERE IT MUST STOP. A folder in the build with no page of its own (/docs,
 * /updates/2026, /docs/handbook/understand: 85 of them) has no address
 * without the slash: Pages answers /docs with a 301 back to /docs/, which is
 * this page again (checked on the live site, 2026-11-28). The first version
 * stripped the slash there too and reloaded the tab without end (final
 * review, 2026-11-28). So the script leaves the address alone when the page
 * arrived by a redirect, and remembers, for this tab, the address it last
 * stripped: arriving there again, it stays. Either guard alone ends the loop
 * (a browser may not report the redirect, or may keep no storage); with
 * both, /docs/ makes one hop to /docs and then stays on this page at /docs/.
 *
 * It runs twice on this page, from the server's HTML and again when React
 * takes over the head (the minified copy never matches this one), so the
 * second run must find the first one's answer. tests/e2e/trailing-slash.spec.ts
 * answers these addresses the way Pages does.
 */
const SLASH_HOP_KEY = 'aicfa.slashHop';

function slashRedirect(baseUrl: string): string {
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

/**
 * The stock 404 page. Its tab title, "Page not found" in the site's sentence
 * case (the theme said "Page Not Found"), is set by NotFound/Content, which a
 * missing docs path renders without this wrapper; the route announcer reads
 * the title aloud on a client-side move to a missing page. Everything else is
 * upstream's, except that it asks for no tab row and sends an address with a
 * trailing slash to the one without (above).
 */
export default function NotFound(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    // No tab row, even where the missing address sits under a subject.
    <TabRowAllowed.Provider value={false}>
      <Layout>
        <Head>
          <script>{slashRedirect(siteConfig.baseUrl)}</script>
        </Head>
        <NotFoundContent />
      </Layout>
    </TabRowAllowed.Provider>
  );
}
