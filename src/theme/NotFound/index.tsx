import type {ReactNode} from 'react';
import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import NotFoundContent from '@theme/NotFound/Content';
import {TabRowAllowed} from '@site/src/components/PillarNav';
import {slashRedirectScript} from '@site/src/lib/slashHop';

/**
 * A page's address with a trailing slash (/landscape/, /docs/tools/) is not a
 * file on GitHub Pages, so Pages answers it with this page and a 404: the
 * reader saw "We can't find that page" until the scripts loaded and the
 * router swapped the real page in under the slashed address (14.7s on a slow
 * phone; accessibility review, 2026-11-28). The site's addresses have no
 * trailing slash (trailingSlash: false), so a script in this page's head
 * replaces the address with the one without it before the page renders.
 * Only a missing address gets this page, so a real directory
 * (/people/evidence/) and the redirect stubs (/learn/) never run it, and a
 * missing /x/ becomes /x and is answered here once more.
 *
 * Where it must stop (folders with no page of their own, which Pages
 * redirects back to the slashed address) and why every page forgets the
 * remembered hop: src/lib/slashHop.ts.
 *
 * It runs twice on this page, from the server's HTML and again when React
 * takes over the head (the minified copy never matches this one), so the
 * second run must find the first one's answer. tests/e2e/trailing-slash.spec.ts
 * answers these addresses the way Pages does.
 */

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
          <script>{slashRedirectScript(siteConfig.baseUrl)}</script>
        </Head>
        <NotFoundContent />
      </Layout>
    </TabRowAllowed.Provider>
  );
}
