/**
 * A post's dateline in the site's one date format (round 2, 2026-10-27;
 * convention 4, SITE-REVIEW.md item 20): "17 Oct 2026", as the homepage's
 * "Latest update" line and every dated surface print it. The stock line said
 * "October 17, 2026" one click after the homepage said "17 Oct 2026".
 *
 * Swizzled from @docusaurus/theme-classic BlogPostItem/Header/Info: only the
 * date's words changed (formatDay, plugins/lib/day-words.js, from the post's
 * own day — no locale, no time zone, the same text on the server and the
 * client). The reading time is upstream's.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import {translate} from '@docusaurus/Translate';
import {usePluralForm} from '@docusaurus/theme-common';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import type {Props} from '@theme/BlogPostItem/Header/Info';
import {formatDay} from '@site/plugins/lib/day-words';

import styles from './styles.module.css';

function useReadingTimePlural() {
  const {selectMessage} = usePluralForm();
  return (readingTimeFloat: number) => {
    const readingTime = Math.ceil(readingTimeFloat);
    return selectMessage(
      readingTime,
      translate(
        {
          id: 'theme.blog.post.readingTime.plurals',
          description:
            'Pluralized label for "{readingTime} min read". Use as much plural forms (separated by "|") as your language support (see https://www.unicode.org/cldr/cldr-aux/charts/34/supplemental/language_plural_rules.html)',
          message: 'One min read|{readingTime} min read',
        },
        {readingTime},
      ),
    );
  };
}

export default function BlogPostItemHeaderInfo({className}: Props): ReactNode {
  const {metadata} = useBlogPost();
  const {date, readingTime} = metadata;
  const day = date.slice(0, 10);
  const readingTimePlural = useReadingTimePlural();
  return (
    <div className={clsx(styles.container, 'margin-vert--md', className)}>
      <time dateTime={day}>{formatDay(day)}</time>
      {typeof readingTime !== 'undefined' && (
        <>
          {' · '}
          {readingTimePlural(readingTime)}
        </>
      )}
    </div>
  );
}
