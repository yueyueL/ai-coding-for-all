/**
 * /updates/archive: every post, newest first, in the Updates frame
 * (refinement, 2026-10-27; entries-docs critique fix 3).
 *
 * Until now this was upstream's page with one change (the year headings as
 * h2, below): a 48px hero at the left edge, three columns of "July 19 - …"
 * links and, inside each year, the oldest post first — under a line that
 * said "Every post, newest first." (listPostsByYears prepends). A reader one
 * click from /updates met a different page, a US-style date and the wrong
 * order. It now opens with the site's PageHeader inside PageFrame and lists
 * the posts as /updates does (src/components/UpdatesList), as an index: the
 * day "17 Oct 2026", the title, its kinds — no summaries, which /updates
 * prints.
 *
 * HEADING ORDER (kept from the 2026-08-13 fix): upstream rendered the year
 * groups as h3 under the h1, the only axe-core violation on the site then
 * (WCAG 1.3.1). The years are h2, the titles h3. DO NOT DELETE to "reduce
 * swizzles": tests/e2e/heading-order.spec.ts fails if this regresses.
 *
 * ANCHORS: each year keeps its stock id ("#2026").
 */

import React, {type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {translate} from '@docusaurus/Translate';
import {PageMetadata} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import type {Props} from '@theme/BlogArchivePage';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import UpdatesList, {UpdatesSpan, updateFromMetadata} from '@site/src/components/UpdatesList';

export default function BlogArchive({archive}: Props): ReactNode {
  const title = translate({
    id: 'blogArchive.title',
    message: 'All updates',
    description: 'The page & hero title of the blog archive page',
  });
  const description = translate({
    id: 'blogArchive.description',
    message: 'Every post, newest first.',
    description: 'The page & hero description of the blog archive page',
  });
  const posts = archive.blogPosts.map((post) => updateFromMetadata(post.metadata));
  return (
    <>
      <PageMetadata title={title} description={description} />
      <Layout>
        <main style={{paddingBottom: 'var(--hub-space-8)'}}>
          <PageFrame>
            <PageHeader
              kicker={<Link to="/updates">Updates</Link>}
              title={title}
              lead={description}
              meta={<UpdatesSpan posts={posts} />}
            />
            {posts.length > 0 ? <UpdatesList posts={posts} summaries={false} yearId={(year) => year} /> : null}
          </PageFrame>
        </main>
      </Layout>
    </>
  );
}
