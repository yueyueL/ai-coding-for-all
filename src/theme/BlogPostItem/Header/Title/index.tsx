/**
 * A post's title at the site's one page-title size (round 2, 2026-10-27;
 * convention 1, SITE-REVIEW.md items 2 and 21): --hub-title-page, the size of
 * every docs page's h1 (36px on a laptop). The stock 48px made a post the
 * largest heading on the site, one click after the homepage's "Latest update"
 * line. Swizzled from @docusaurus/theme-classic BlogPostItem/Header/Title;
 * only the class differs.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import type {Props} from '@theme/BlogPostItem/Header/Title';
import styles from './styles.module.css';

export default function BlogPostItemHeaderTitle({className}: Props): ReactNode {
  const {metadata, isBlogPostPage} = useBlogPost();
  const {permalink, title} = metadata;
  const TitleHeading = isBlogPostPage ? 'h1' : 'h2';
  return (
    <TitleHeading className={clsx(styles.title, className)}>
      {isBlogPostPage ? title : <Link to={permalink}>{title}</Link>}
    </TitleHeading>
  );
}
