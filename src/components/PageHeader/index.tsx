import type {ReactNode} from 'react';
import clsx from 'clsx';
import styles from './styles.module.css';

/**
 * The one header for the site's own (non-doc) pages (2026-10-27).
 *
 * A reader moving between Explore, the maps, the Navigator, Closing soon and
 * the organization pages met seven h1 sizes and nine left edges (whole-site
 * review, SITE-REVIEW.md item 2). Every such page now opens the same way —
 * the way GitHub opens an organization: an optional kicker (where this page
 * sits), the title, one lead sentence in body ink, one muted line of facts,
 * and a hairline — while what comes after the header stays each page's own.
 *
 * Width: put the header and the page body inside `PageFrame` (the page
 * measure, 1280px) or `PageFrame wide` (the map measure, 1720px). Both use
 * the same gutter (--hub-gutter), so the title starts where the content does.
 * Docs pages keep Docusaurus's own header; the home hero keeps its own.
 */
export function PageFrame({
  wide = false,
  className,
  children,
}: {
  wide?: boolean;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return <div className={clsx(styles.frame, wide && styles.wide, className)}>{children}</div>;
}

export default function PageHeader({
  kicker,
  title,
  lead,
  meta,
  actions,
  size = 'page',
  id,
  className,
}: {
  /** A short link or label naming where the page sits ("Opportunities"). */
  kicker?: ReactNode;
  title: ReactNode;
  /** One sentence: what the page answers. Body ink, not grey. */
  lead?: ReactNode;
  /** One muted line of facts (counts, the date last checked, method links). */
  meta?: ReactNode;
  /** At most one or two controls, set beside the title on wide screens. */
  actions?: ReactNode;
  /** 'landing' for Explore-like entry pages; 'page' for everything else. */
  size?: 'page' | 'landing';
  id?: string;
  className?: string;
}): ReactNode {
  return (
    <header className={clsx(styles.header, size === 'landing' && styles.landing, className)} data-page-header="">
      <div className={styles.main}>
        {kicker ? (
          <p className={styles.kicker} data-page-kicker="">
            {kicker}
          </p>
        ) : null}
        <h1 id={id} className={styles.title}>
          {title}
        </h1>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
        {meta ? <div className={styles.meta}>{meta}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
