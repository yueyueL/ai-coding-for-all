/**
 * /updates as a dated dispatch list (round 2, 2026-10-27; SITE-REVIEW.md
 * item 21), in the manner of GitHub's changelog: the day in the site's one
 * date format ("17 Oct 2026") in its own column, the title, the post's own
 * one-sentence summary (its `description`), and its kinds as labels.
 *
 * The stock list reprinted each post's opening paragraphs, its author block
 * and its tags under a left "Recent updates" rail that repeated the same six
 * titles, and printed "October 17, 2026" one click after the homepage said
 * "17 Oct 2026". The posts are the site's best editorial writing; the list's
 * job is to say what changed and when, so a reader can pick one.
 *
 * Headings: the page's h1, a year as h2, each post title as h3 — the archive
 * uses the same year grouping (tests/e2e/heading-order.spec.ts). The rows are
 * src/components/UpdatesList, shared with a tag's page and the archive, so
 * the next click stays in this frame (refinement, critique fix 3).
 *
 * Swizzled from @docusaurus/theme-classic BlogListPage (metadata and
 * structured data unchanged). Server-rendered: nothing here needs the
 * reader's clock or JavaScript.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {PageMetadata, HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import BlogListPaginator from '@theme/BlogListPaginator';
import SearchMetadata from '@theme/SearchMetadata';
import type {Props} from '@theme/BlogListPage';
import BlogListPageStructuredData from '@theme/BlogListPage/StructuredData';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import UpdatesList, {UpdatesSpan, updateFromMetadata} from '@site/src/components/UpdatesList';

import styles from './styles.module.css';

function BlogListPageMetadata(props: Props): ReactNode {
  const {metadata} = props;
  const {
    siteConfig: {title: siteTitle},
  } = useDocusaurusContext();
  const {blogDescription, blogTitle, permalink} = metadata;
  const isBlogOnlyMode = permalink === '/';
  const title = isBlogOnlyMode ? siteTitle : blogTitle;
  return (
    <>
      <PageMetadata title={title} description={blogDescription} />
      <SearchMetadata tag="blog_posts_list" />
    </>
  );
}

function BlogListPageContent(props: Props): ReactNode {
  const {metadata, items} = props;
  const posts = items.map((item) => updateFromMetadata(item.content.metadata));
  // The archive is linked only when this list is paginated: with every post
  // on one page, "Archive" opened the same six posts again (refinement,
  // critique fix 3). Its URL stays, in the same frame and rows.
  const paginated = metadata.totalPages > 1;
  return (
    <Layout>
      <main className={styles.page}>
        <PageFrame>
          <PageHeader
            title={metadata.blogTitle}
            lead={metadata.blogDescription}
            meta={
              <>
                <UpdatesSpan posts={posts} />
                {paginated ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <Link to="/updates/archive">Every update</Link>
                  </>
                ) : null}
                <span aria-hidden="true"> · </span>
                {/* As the footer links it: a file, not a route. */}
                <Link to="pathname:///updates/rss.xml">RSS feed</Link>
              </>
            }
          />
          <UpdatesList posts={posts}>
            <BlogListPaginator metadata={metadata} />
          </UpdatesList>
        </PageFrame>
      </main>
    </Layout>
  );
}

export default function BlogListPage(props: Props): ReactNode {
  return (
    <HtmlClassNameProvider
      className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogListPage)}>
      <BlogListPageMetadata {...props} />
      <BlogListPageStructuredData {...props} />
      <BlogListPageContent {...props} />
    </HtmlClassNameProvider>
  );
}
