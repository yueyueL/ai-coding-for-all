import {useEffect, useRef, type MouseEvent, type ReactNode} from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import Translate from '@docusaurus/Translate';
import TOCItems from '@theme/TOCItems';
import styles from './styles.module.css';

/** The same 12px chevron "Ask an AI" draws beside it (CopyPageActions), so
 * the phone's pair of controls reads as one: a text "⌄" sat about 5px below
 * its label and, rotated when open, sat high. */
function Chevron(): ReactNode {
  return (
    <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M2.5 4.25 6 8.25l3.5-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Native outline on phones: useful without scripts, reachable while reading,
 * and bounded independently of the length of the document's heading list.
 * A section choice closes the outline before the browser positions its target.
 * Desktop keeps the existing sidebar outline. */
export default function DocItemTOCMobile(): ReactNode {
  const {toc, frontMatter, metadata} = useDoc();
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (fold.current) fold.current.open = false;
  }, [metadata.id]);
  function choose(event: MouseEvent<HTMLElement>): void {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (fold.current) fold.current.open = false;
    let id: string;
    try { id = decodeURIComponent(link.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    // A learning choice can live inside a native fold. Reveal it before
    // handing focus over; closing the focused outline alone strands focus on
    // BODY in both Chromium and WebKit. Keep -1, as the site's skip link does:
    // removing it immediately would blur a heading again in Chromium.
    for (let parent = target.closest('details'); parent; parent = parent.parentElement?.closest('details') ?? null) parent.open = true;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({preventScroll: true});
  }
  return <details ref={fold} className={clsx(ThemeClassNames.docs.docTocMobile, styles.tocCollapsible)} data-mobile-doc-outline>
    <summary><Translate id="theme.TOCCollapsible.toggleButtonLabel">On this page</Translate><Chevron /></summary>
    <nav className={styles.contents} aria-label="On this page (phone)" onClick={choose}>
      <TOCItems toc={toc} minHeadingLevel={frontMatter.toc_min_heading_level} maxHeadingLevel={frontMatter.toc_max_heading_level} />
    </nav>
  </details>;
}
