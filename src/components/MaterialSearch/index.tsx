import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';

interface MaterialSearchProps {
  id: string;
  className?: string;
  /** What the field holds before the reader types: the 404 offers the words
   * of the address that was not found. May arrive after the page has mounted
   * (the 404 learns its address in the browser); an untouched field takes
   * it, a field the reader has typed in keeps their words. */
  defaultValue?: string;
  /** The label over the field is kept for assistive technology only, where
   * the page around the form already says what it is (the homepage's hero). */
  quietLabel?: boolean;
}

/**
 * Things a reader might type, each one a search that returns something: a
 * language, who you are, a constraint, a tool. Links (2026-11-11): they were
 * a sentence ("Try “Python”, “student”, …") a reader had to retype.
 * CHANGED 2026-11-28: "student offers", not "student": the bare word opened
 * on single-provider offers and put the student guide 65th (review ux-2).
 */
const EXAMPLES = ['Python', 'student offers', 'slow connection', 'Cursor'];

/**
 * A plain GET form for the existing local search page. It works without a
 * client-side filter bundle and keeps the active locale and GitHub Pages base
 * path through useBaseUrl. On the homepage and the 404.
 */
export default function MaterialSearch({
  id,
  className,
  defaultValue,
  quietLabel = false,
}: MaterialSearchProps): ReactNode {
  return (
    <form
      className={clsx(styles.search, className)}
      role="search"
      aria-labelledby={`${id}-label`}
      action={useBaseUrl('/search')}
      method="get">
      {/* The search page's own title, so the box and the page it opens are
          one thing ("Search all materials" until 2026-10-17); it names this
          search landmark too. */}
      <label className={clsx(styles.label, quietLabel && styles.quietLabel)} htmlFor={id} id={`${id}-label`}>
        <Translate id="materials.search.label">Search the site</Translate>
      </label>
      <div className={styles.controls}>
        <input
          className={styles.input}
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={defaultValue}
          placeholder={translate({
            id: 'materials.search.placeholder.v2',
            message: 'Search tools, courses, people and opportunities',
          })}
        />
        <button className={styles.button} type="submit">
          <Translate id="materials.search.button">Search</Translate>
        </button>
      </div>
      {/* Not the field's description: a screen reader would read four link
          names into every focus of the field. A short list of its own. Each
          separator ends the item before it, so a wrapped line ends with "·"
          and never starts with one (review round 1). */}
      <p className={styles.hint}>
        <span className={styles.hintLabel}>
          <Translate id="materials.search.try">Try:</Translate>
        </span>{' '}
        {EXAMPLES.map((example, index) => (
          <span key={example} className={styles.example}>
            <Link to={`/search?q=${encodeURIComponent(example)}`}>{example}</Link>
            {index < EXAMPLES.length - 1 ? <span aria-hidden="true"> · </span> : null}
          </span>
        ))}
      </p>
    </form>
  );
}
