import {Children, isValidElement, type ReactElement, type ReactNode} from 'react';
import styles from './ChapterList.module.css';

/**
 * A part's chapters as a book's contents (round 2, 2026-10-27; SITE-REVIEW.md
 * item 9): the Handbook index was a bare bullet list — "[Title](…) — what it
 * covers" run together in one paragraph per chapter. This sets the same
 * Markdown list as rows: the chapter's name as the row's link, the line the
 * author wrote under it, a hairline between. The list stays the page's own
 * Markdown (the words, links and order are the author's); only the " — "
 * that joined name and line is dropped, because the line now starts below
 * the name. Without the expected shape (a link, then text) a row prints as
 * written.
 */
type El = ReactElement<{children?: ReactNode; href?: string}>;
const elements = (children: ReactNode): El[] => Children.toArray(children).filter(isValidElement) as El[];

function splitRow(children: ReactNode): {name: ReactNode; line: ReactNode[]} | null {
  const parts = Children.toArray(children);
  // A list item may wrap its content in a <p> when the list is "loose".
  if (parts.length === 1 && isValidElement(parts[0]) && (parts[0] as El).type === 'p') {
    return splitRow((parts[0] as El).props.children);
  }
  const first = parts[0];
  if (!isValidElement(first) || !(first as El).props.href) return null;
  const rest = parts.slice(1);
  if (typeof rest[0] === 'string') {
    const trimmed = (rest[0] as string).replace(/^\s*—\s*/, '');
    if (trimmed === rest[0]) return null;
    rest[0] = trimmed;
  }
  return {name: first, line: rest};
}

export default function ChapterList({children}: {children: ReactNode}): ReactNode {
  // The Markdown list arrives as the theme's MDX list component (MDXComponents
  // maps ul and li), not a bare 'ul': the first element is the list.
  const list = elements(children)[0];
  if (!list || !elements(list.props.children).length) return children;
  return (
    <ol className={styles.chapters} data-chapter-list="">
      {elements(list.props.children).map((item, index) => {
        const row = splitRow(item.props.children);
        return (
          <li key={index} className={styles.chapter}>
            {row ? (
              <>
                <span className={styles.name}>{row.name}</span>
                <span className={styles.line}>{row.line}</span>
              </>
            ) : (
              item.props.children
            )}
          </li>
        );
      })}
    </ol>
  );
}
