/**
 * A post (/updates/<slug>) in the Updates frame (refinement, 2026-10-27;
 * entries-docs critique fix 3).
 *
 * Upstream set the post at x=376 beside a "Recent updates" rail that
 * repeated /updates' six titles, so the click from /updates (x=104) moved
 * the reader's eye 272px and back into the stock blog layout. Here the post
 * starts where /updates does — PageFrame, the site's gutter — with
 * "Updates" above the title as the way back (the kicker of the site's
 * PageHeader, as on the tag pages and the archive), the post at a reading measure
 * and its contents beside it on a laptop (upstream's TOC, sticky). The title
 * is the site's page size (BlogPostItem/Header/Title) and the dateline
 * "17 Oct 2026" (BlogPostItem/Header/Info).
 *
 * Provider, metadata, structured data, the unlisted/draft banners and the
 * newer/older pager are upstream's. Swizzled from @docusaurus/theme-classic
 * BlogPostPage; BlogLayout (container, rail, columns) is the only part left
 * out.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import {BlogPostProvider, useBlogPost} from '@docusaurus/plugin-content-blog/client';
import Layout from '@theme/Layout';
import BlogPostItem from '@theme/BlogPostItem';
import BlogPostPaginator from '@theme/BlogPostPaginator';
import BlogPostPageMetadata from '@theme/BlogPostPage/Metadata';
import BlogPostPageStructuredData from '@theme/BlogPostPage/StructuredData';
import TOC from '@theme/TOC';
import ContentVisibility from '@theme/ContentVisibility';
import type {Props} from '@theme/BlogPostPage';
import {PageFrame} from '@site/src/components/PageHeader';
import styles from './styles.module.css';

function BlogPostPageContent({children}: {children: ReactNode}): ReactNode {
  const {metadata, toc} = useBlogPost();
  const {nextItem, prevItem, frontMatter} = metadata;
  const {
    hide_table_of_contents: hideTableOfContents,
    toc_min_heading_level: tocMinHeadingLevel,
    toc_max_heading_level: tocMaxHeadingLevel,
  } = frontMatter;
  const showToc = !hideTableOfContents && toc.length > 0;
  return (
    <Layout>
      <main className={styles.page}>
        <PageFrame>
          <div className={clsx(styles.grid, showToc && styles.withToc)}>
            <div className={styles.column}>
              <p className={styles.back} data-updates-back="">
                <Link to="/updates">Updates</Link>
              </p>
              <ContentVisibility metadata={metadata} />
              <BlogPostItem>{children}</BlogPostItem>
              {nextItem || prevItem ? <BlogPostPaginator nextItem={nextItem} prevItem={prevItem} /> : null}
            </div>
            {showToc ? (
              <div className={styles.toc}>
                <TOC toc={toc} minHeadingLevel={tocMinHeadingLevel} maxHeadingLevel={tocMaxHeadingLevel} />
              </div>
            ) : null}
          </div>
        </PageFrame>
      </main>
    </Layout>
  );
}

export default function BlogPostPage(props: Props): ReactNode {
  const BlogPostContent = props.content;
  return (
    <BlogPostProvider content={props.content} isBlogPostPage>
      <HtmlClassNameProvider
        className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogPostPage)}>
        <BlogPostPageMetadata />
        <BlogPostPageStructuredData />
        <BlogPostPageContent>
          <BlogPostContent />
        </BlogPostPageContent>
      </HtmlClassNameProvider>
    </BlogPostProvider>
  );
}
