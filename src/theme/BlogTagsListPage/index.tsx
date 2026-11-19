/**
 * /updates/tags in the Updates frame (refinement, 2026-10-27; entries-docs
 * critique fix 3): the kinds of update as a short list — each kind, its own
 * description and how many updates carry it — under the site's PageHeader,
 * instead of upstream's letter index beside the stock "Recent updates" rail.
 * The page's title ("Tags") and search metadata are upstream's. Swizzled from
 * @docusaurus/theme-classic BlogTagsListPage.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {
  PageMetadata,
  HtmlClassNameProvider,
  ThemeClassNames,
  translateTagsPageTitle,
} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import SearchMetadata from '@theme/SearchMetadata';
import type {Props} from '@theme/BlogTagsListPage';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import styles from './styles.module.css';

export default function BlogTagsListPage({tags}: Props): ReactNode {
  const title = translateTagsPageTitle();
  // The kinds by how many updates carry them, then by name: a short list,
  // read top to bottom, not a letter index.
  const sorted = [...tags].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en'));
  return (
    <HtmlClassNameProvider
      className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogTagsListPage)}>
      <PageMetadata title={title} />
      <SearchMetadata tag="blog_tags_list" />
      <Layout>
        <main className={styles.page}>
          <PageFrame>
            <PageHeader
              kicker={<Link to="/updates">Updates</Link>}
              title={title}
              lead="Each kind of update, and how many updates carry it."
            />
            <ul className={styles.kinds}>
              {sorted.map((tag) => (
                <li key={tag.permalink} className={styles.kind}>
                  <Link className={styles.name} to={tag.permalink}>
                    {tag.label}
                  </Link>
                  <span className={styles.count}>{`${tag.count} ${tag.count === 1 ? 'update' : 'updates'}`}</span>
                  {tag.description ? <p className={styles.description}>{tag.description}</p> : null}
                </li>
              ))}
            </ul>
          </PageFrame>
        </main>
      </Layout>
    </HtmlClassNameProvider>
  );
}
