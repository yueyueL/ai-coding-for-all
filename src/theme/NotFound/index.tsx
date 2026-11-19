import type {ReactNode} from 'react';
import Layout from '@theme/Layout';
import NotFoundContent from '@theme/NotFound/Content';
import {TabRowAllowed} from '@site/src/components/PillarNav';

/**
 * The stock 404 page. Its tab title, "Page not found" in the site's sentence
 * case (the theme said "Page Not Found"), is set by NotFound/Content, which a
 * missing docs path renders without this wrapper; the route announcer reads
 * the title aloud on a client-side move to a missing page. Everything else is
 * upstream's, except that it asks for no tab row.
 */
export default function NotFound(): ReactNode {
  return (
    // No tab row, even where the missing address sits under a subject.
    <TabRowAllowed.Provider value={false}>
      <Layout>
        <NotFoundContent />
      </Layout>
    </TabRowAllowed.Provider>
  );
}
