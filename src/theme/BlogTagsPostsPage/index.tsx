/**
 * A kind of update (/updates/tags/<tag>) in the Updates frame (refinement,
 * 2026-10-27; entries-docs critique fix 3).
 *
 * Upstream's page, one click from /updates, put the reader back in the stock
 * blog layout: a left "Recent updates" rail, a 32px "2 posts tagged with
 * "Students"" over 48px blue post titles, each post's opening paragraph
 * reprinted with its author block and "Read more". It now opens as /updates
 * does — PageHeader inside PageFrame: "Updates" as the kicker, the kind as
 * the title, the tag's own description as the lead, the count and span as
 * facts — and lists the posts with the same rows (src/components/UpdatesList).
 *
 * The document title, the search metadata and the paginator are upstream's;
 * the "Unlisted" banner too. Swizzled from @docusaurus/theme-classic
 * BlogTagsPostsPage.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {PageMetadata, HtmlClassNameProvider, ThemeClassNames} from '@docusaurus/theme-common';
import {useBlogTagsPostsPageTitle} from '@docusaurus/theme-common/internal';
import Layout from '@theme/Layout';
import BlogListPaginator from '@theme/BlogListPaginator';
import SearchMetadata from '@theme/SearchMetadata';
import Unlisted from '@theme/ContentVisibility/Unlisted';
import type {Props} from '@theme/BlogTagsPostsPage';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import UpdatesList, {UpdatesSpan, updateFromMetadata} from '@site/src/components/UpdatesList';

function BlogTagsPostsPageMetadata({tag}: Props): ReactNode {
  const title = useBlogTagsPostsPageTitle(tag);
  return (
    <>
      <PageMetadata title={title} description={tag.description} />
      <SearchMetadata tag="blog_tags_posts" />
    </>
  );
}

function BlogTagsPostsPageContent({tag, items, listMetadata}: Props): ReactNode {
  const posts = items.map((item) => updateFromMetadata(item.content.metadata));
  return (
    <Layout>
      <main style={{paddingBottom: 'var(--hub-space-8)'}}>
        <PageFrame>
          {tag.unlisted ? <Unlisted /> : null}
          <PageHeader
            kicker={<Link to="/updates">Updates</Link>}
            title={tag.label}
            lead={tag.description}
            meta={
              <>
                <UpdatesSpan posts={posts} />
                <span aria-hidden="true"> · </span>
                <Link to={tag.allTagsPath}>All tags</Link>
              </>
            }
          />
          <UpdatesList posts={posts}>
            <BlogListPaginator metadata={listMetadata} />
          </UpdatesList>
        </PageFrame>
      </main>
    </Layout>
  );
}

export default function BlogTagsPostsPage(props: Props): ReactNode {
  return (
    <HtmlClassNameProvider
      className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogTagPostListPage)}>
      <BlogTagsPostsPageMetadata {...props} />
      <BlogTagsPostsPageContent {...props} />
    </HtmlClassNameProvider>
  );
}
