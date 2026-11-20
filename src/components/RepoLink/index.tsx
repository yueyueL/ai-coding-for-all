/**
 * The public repository, linked where a reader looks for it (2026-11-20): the
 * GitHub mark at the right end of the desktop header, beside the theme
 * toggle, and a named row at the foot of the phone drawer. Until then the
 * source was one link inside the footer's legal sentence, which a reader
 * looking for the code had to scroll to the end of a page to find.
 *
 * The address is docusaurus.config.ts's REPO_URL, passed on as
 * `customFields.repoUrl` only while PUBLIC_REPO is true: a private
 * repository 404s for every reader, and scripts/validate-build.mjs fails a
 * build that renders a repository link while the flag is false. Without the
 * address nothing renders.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './styles.module.css';

/** What the link says: the words in the drawer, the name of the header's mark. */
export const REPO_LABEL = 'Source code on GitHub';

export function useRepoUrl(): string | null {
  const {siteConfig} = useDocusaurusContext();
  const url = siteConfig.customFields?.repoUrl;
  return typeof url === 'string' && url.startsWith('https://') ? url : null;
}

/** GitHub's mark (Octicons `mark-github`), drawn in the text colour. */
export function RepoMark({className}: {className?: string}): ReactNode {
  return (
    <svg className={className} viewBox="0 0 16 16" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
      />
    </svg>
  );
}

/**
 * The header's item (`type: 'custom-repoLink'` in docusaurus.config.ts,
 * registered in src/theme/NavbarItem/ComponentTypes.tsx): the mark alone, a
 * 44px target like the theme toggle beside it, named for a screen reader and
 * on hover. Desktop only — below 997px the bar's right end holds Search, and
 * the drawer carries the named row (RepoDrawerLink).
 */
export default function RepoNavbarItem(): ReactNode {
  const url = useRepoUrl();
  if (!url) return null;
  return (
    <a href={url} className={clsx('clean-btn', styles.navbarLink)} aria-label={REPO_LABEL} title={REPO_LABEL} data-repo-link="header">
      <RepoMark />
    </a>
  );
}

/** The phone drawer's row: the mark and the words, after the shortcuts. */
export function RepoDrawerLink({className}: {className?: string}): ReactNode {
  const url = useRepoUrl();
  if (!url) return null;
  return (
    <a href={url} className={clsx('menu__link', styles.drawerLink, className)} data-repo-link="drawer">
      <RepoMark className={styles.drawerMark} />
      {REPO_LABEL}
    </a>
  );
}
