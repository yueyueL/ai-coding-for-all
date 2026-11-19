import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

/**
 * One shelf, reduced to the two things this chooser shows.
 *
 * Comes from `@generated/materials-index/default/shelf-summaries.json`, which
 * the materials-index plugin derives from the same shelves the section pages
 * render. See the note in this file about why it is not the shelf itself.
 */
export type ShelfSummary = {
  key: string;
  label: string;
  /** Entries the shelf holds today, retired ones excluded. Counted at build. */
  count: number;
};

export type ShelfIndexRow = {
  /** One shelf, or the several a single page hosts. */
  data: ShelfSummary | ShelfSummary[];
  /** The page that hosts them. */
  href: string;
  /** Overrides the shelf's own label when a page covers more than one. */
  name?: string;
  /** One line: what a reader would come here for. */
  blurb: ReactNode;
};

/**
 * The chooser at the top of a PILLAR landing page: which shelf do you want.
 *
 * WHY IT IS A COMPONENT AND NOT A TABLE. The landing page used to be a
 * hand-written table of the pages this site happened to have written, and it
 * aged exactly as badly as you would expect — it named only the courses with
 * local pages, and it could not tell a reader that one route held hundreds and another
 * held nine. Size is the single most useful thing a reader can know before
 * clicking, and it is the one thing a hand-written table always gets wrong.
 * So the counts are counted, at build time.
 *
 * WHY IT TAKES A SUMMARY AND NOT THE SHELF. It used to take the whole
 * ShelfData and do `items.filter(...).length` here. That is one number, but
 * naming the shelf module in an import makes every item in it — summary,
 * facts, topics, permalink — part of the page's JavaScript bundle. It cost
 * 3.1 MB on /docs/learn and 2.4 MB on /docs/opportunities, neither of which
 * renders a single one of those records; both pages say in their own text that
 * they carry no inventory of their own. The count is now derived in
 * plugins/materials-index.js, with the same retired filter, and the pages
 * import only the summaries.
 *
 * It is NOT a ranking: order is the maintainer's editorial order, the same as
 * any prose list, and the count is a fact about coverage rather than about
 * quality — a nine-entry shelf is not a worse shelf.
 */
export default function ShelfIndex({rows}: {rows: ShelfIndexRow[]}): ReactNode {
  return (
    <ul className={styles.index} role="list">
      {rows.map((row) => {
        const shelves = Array.isArray(row.data) ? row.data : [row.data];
        // A missing key reaches here as undefined rather than as a broken
        // import path, so say which row and fail the build rather than
        // rendering a chooser with a blank name and no number.
        for (const [index, shelf] of shelves.entries()) {
          if (!shelf || typeof shelf.count !== 'number') {
            throw new Error(
              `ShelfIndex: row "${row.href}" has no shelf summary at position ${index}. ` +
                'Check the key against @generated/materials-index/default/shelf-summaries.json.',
            );
          }
        }
        const count = shelves.reduce((total, shelf) => total + shelf.count, 0);
        const name = row.name ?? shelves.map((shelf) => shelf.label).join(' + ');
        return (
          <li key={row.href} className={styles.row}>
            <p className={styles.head}>
              <Link to={row.href} className={styles.name}>
                {name}
              </Link>
              <span className={styles.count}>
                {count.toLocaleString('en-US')}
              </span>
            </p>
            <p className={styles.blurb}>{row.blurb}</p>
          </li>
        );
      })}
    </ul>
  );
}
