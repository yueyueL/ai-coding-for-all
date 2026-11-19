/**
 * The Updates rows (round 2 refinement, 2026-10-27; SITE-REVIEW.md item 21,
 * entries-docs critique fix 3): one list for every page under /updates — the
 * list itself, a tag's page and the archive — so the click after /updates
 * lands in the same frame, with the same rows, instead of the stock blog
 * layout (a left rail, 48px blue titles, reprinted opening paragraphs).
 *
 * GitHub's changelog shape: the day in the site's one date format ("17 Oct
 * 2026", plugins/lib/day-words.js) in a column of its own, the title, the
 * post's own one-sentence summary (`description`), its kinds as labels and
 * the reading time. A year is an h2 and a title an h3 (heading-order.spec).
 *
 * Server-rendered from the posts' metadata: no reader clock, no locale.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {formatDay} from '@site/plugins/lib/day-words';
import styles from './styles.module.css';

export interface UpdatePost {
  permalink: string;
  title: string;
  /** ISO date; the day in the file name is the day the editors meant. */
  date: string;
  description?: string;
  tags: readonly {label: string; permalink: string}[];
  readingTime?: number;
}

/** The post's day, without a time zone shift. */
export function dayOf(post: Pick<UpdatePost, 'date'>): string {
  return post.date.slice(0, 10);
}

/** "6 updates, 18 Dec 2024 to 17 Oct 2026" — the list's span, as facts. */
export function UpdatesSpan({posts}: {posts: readonly UpdatePost[]}): ReactNode {
  if (!posts.length) return null;
  const days = posts.map(dayOf).sort();
  const oldest = days[0]!;
  const newest = days.at(-1)!;
  const count = `${posts.length} ${posts.length === 1 ? 'update' : 'updates'}`;
  if (oldest === newest) {
    return (
      <span>
        {`${count}, `}
        <time dateTime={newest}>{formatDay(newest)}</time>
      </span>
    );
  }
  return (
    <span>
      {`${count}, `}
      <time dateTime={oldest}>{formatDay(oldest)}</time>
      {' to '}
      <time dateTime={newest}>{formatDay(newest)}</time>
    </span>
  );
}

function Row({post, summary}: {post: UpdatePost; summary: boolean}): ReactNode {
  const day = dayOf(post);
  const minutes = post.readingTime ? Math.max(1, Math.ceil(post.readingTime)) : null;
  return (
    <li className={styles.item}>
      <time className={styles.date} dateTime={day}>
        {formatDay(day)}
      </time>
      <article className={styles.body}>
        <h3 className={styles.title}>
          <Link to={post.permalink}>{post.title}</Link>
        </h3>
        {summary && post.description ? <p className={styles.summary}>{post.description}</p> : null}
        <p className={styles.meta}>
          {post.tags.length ? (
            <span className={styles.labels}>
              {post.tags.map((tag) => (
                <Link key={tag.permalink} className={styles.label} to={tag.permalink}>
                  {tag.label}
                </Link>
              ))}
            </span>
          ) : null}
          {minutes ? <span className={styles.reading}>{`${minutes} min read`}</span> : null}
        </p>
      </article>
    </li>
  );
}

/**
 * The posts newest first (the plugin's order is kept; the archive's stock
 * grouping reversed it within a year), grouped by year.
 */
export default function UpdatesList({
  posts,
  summaries = true,
  yearId = (year) => `updates-${year}`,
  className,
  children,
}: {
  posts: readonly UpdatePost[];
  /** The archive is the index of every post: titles and kinds, no summary. */
  summaries?: boolean;
  /** The year heading's id: the archive keeps its stock "#2026" anchors. */
  yearId?: (year: string) => string;
  className?: string;
  /** After the last year: a paginator, where there is one. */
  children?: ReactNode;
}): ReactNode {
  const ordered = [...posts].sort((a, b) => (dayOf(a) < dayOf(b) ? 1 : dayOf(a) > dayOf(b) ? -1 : 0));
  const years: {year: string; posts: UpdatePost[]}[] = [];
  for (const post of ordered) {
    const year = dayOf(post).slice(0, 4);
    const last = years.at(-1);
    if (last && last.year === year) last.posts.push(post);
    else years.push({year, posts: [post]});
  }
  return (
    <div className={clsx(styles.list, !summaries && styles.compact, className)} data-updates-list="">
      {years.map((group) => (
        <section key={group.year} className={styles.year} aria-labelledby={yearId(group.year)}>
          <h2 id={yearId(group.year)} className={styles.yearTitle}>
            {group.year}
          </h2>
          <ol className={styles.items}>
            {group.posts.map((post) => (
              <Row key={post.permalink} post={post} summary={summaries} />
            ))}
          </ol>
        </section>
      ))}
      {children}
    </div>
  );
}

/** A post's metadata as a row (the list, tag and archive pages all carry it). */
export function updateFromMetadata(metadata: {
  permalink: string;
  title: string;
  date: string | Date;
  description?: string;
  tags: readonly {label: string; permalink: string}[];
  readingTime?: number;
}): UpdatePost {
  return {
    permalink: metadata.permalink,
    title: metadata.title,
    date: typeof metadata.date === 'string' ? metadata.date : metadata.date.toISOString(),
    description: metadata.description,
    tags: metadata.tags,
    readingTime: metadata.readingTime,
  };
}
