import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import EntryName from '@site/src/components/EntryName';
import {revealRow} from '@site/src/lib/revealRow';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import sectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import {
  requireRow,
  startFacts,
  type TemplateShelf,
} from '@site/src/lib/pageTemplates';
import styles from './styles.module.css';

const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;

/** The page a reader is on, without the site's base path or a trailing slash. */
export function useHerePath(): string {
  const {pathname} = useLocation();
  const {siteConfig} = useDocusaurusContext();
  const base = siteConfig.baseUrl.replace(/\/$/, '');
  const here = pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return here.replace(/\/$/, '') || '/';
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * START HERE — a category page's one recommendation, as a block.
 *
 * Every overview page opens with "## Short answer" and one paragraph: the
 * single thing to open if you read nothing else. This is that paragraph with
 * the recorded facts of the entry it names beside it, so the price and the
 * check date a reader sees next to the recommendation are the catalogue's,
 * not a copy typed into prose.
 *
 * USAGE, in a docs page that already imports its shelf module:
 *
 *   ## Short answer
 *
 *   <StartHere data={coursesShelf} entry="harvard-cs50x">
 *
 *   **If you have never coded, start with Harvard CS50x.** It is free…
 *
 *   </StartHere>
 *
 * - children: the editor's own words. Keep the blank lines around them so MDX
 *   reads them as Markdown.
 * - data + entry (optional): the shelf module(s) and the row id the prose
 *   recommends. Adds a fact line (cost, level, a language other than English,
 *   checked date) and the links: "Open <name>" to the official page, plus our
 *   guide, or the row on this page's shelf. An id that is not on `data` fails
 *   the build. Leave both out when the recommendation lives on another shelf —
 *   importing a second shelf module for one line costs its whole payload.
 * - check (optional): the one warning a reader must see BEFORE choosing — the
 *   impersonation warning on free training, the key-handling rule on model
 *   APIs. It renders inside the block, above the fold, instead of in the
 *   caveats after the shelf where readers who have already left never meet it.
 *
 * Not a second recommendation system: the block marks the page's existing
 * Short answer, and the site's one-pick-per-page rule is the editor's to keep.
 */
export default function StartHere({
  children,
  data,
  entry,
  check,
}: {
  children: ReactNode;
  data?: TemplateShelf | readonly TemplateShelf[];
  entry?: string;
  check?: ReactNode;
}): ReactNode {
  const here = useHerePath();
  const shelves: readonly TemplateShelf[] = data
    ? Array.isArray(data)
      ? (data as readonly TemplateShelf[])
      : [data as TemplateShelf]
    : [];
  if (entry && shelves.length === 0) {
    throw new Error(`StartHere: entry="${entry}" needs the shelf module that holds it, as data={…}.`);
  }
  const found = entry ? requireRow('StartHere', shelves, entry) : null;
  const row = found?.row;
  const facts = row ? startFacts(row, LANGUAGE_LABELS) : [];
  const official = row?.officialUrl ?? row?.primarySourceUrl;
  const guide = row?.onSite?.[0]?.permalink;
  const onThisPage =
    found !== null &&
    (sectionPages as Record<string, string>)[found.shelf.key] === here;

  return (
    <div className={styles.startHere} data-start-here>
      <div className={styles.prose}>{children}</div>
      {row && (
        <div className={styles.record} data-start-here-entry={row.id}>
          {facts.length > 0 && (
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.key} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  <dd>
                    {fact.key === 'checked' ? (
                      <time dateTime={fact.value}>{fact.value}</time>
                    ) : (
                      fact.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className={styles.actions}>
            {official && (
              <Link className={`button button--primary ${styles.open}`} href={official}>
                Open{' '}
                <EntryName name={row.name} homepage={official} id={row.id} />
                <span className={styles.host}> ({hostOf(official)})</span>
                <span aria-hidden="true"> ↗</span>
              </Link>
            )}
            {guide ? (
              <Link className={styles.secondary} to={guide}>
                Our guide
              </Link>
            ) : onThisPage ? (
              <Link
                className={styles.secondary}
                to={`#shelf-entry-${row.id}`}
                onClick={revealRow(row.id)}>
                See it in the list below
              </Link>
            ) : null}
          </p>
        </div>
      )}
      {check && (
        <p className={styles.check} data-start-here-check>
          <strong>Check first:</strong> {check}
        </p>
      )}
    </div>
  );
}
