/**
 * Skip to main content — swizzled to make the link actually move focus.
 *
 * Upstream focuses the target like this:
 *
 *   el.setAttribute('tabindex', '-1');
 *   el.focus();
 *   el.removeAttribute('tabindex');
 *
 * Removing the attribute from an element that is only focusable *because* of
 * that attribute blurs it again immediately, so focus returns to <body>. A
 * screen-reader user pressing Tab then Enter on the first control of every page
 * on this site went nowhere: activeElement stayed BODY, the fragment stayed
 * empty, and the scroll position did not move. The same call runs on every
 * client-side navigation, which is why route changes announced nothing either.
 *
 * The fix is to leave the tabindex in place. It is what keeps the element
 * focused, and a permanent tabindex="-1" adds nothing to the tab order — it
 * only makes the element programmatically focusable, which is exactly what a
 * skip target needs to be.
 */
import React, {useCallback, useRef} from 'react';
import {useHistory} from '@docusaurus/router';
import {translate} from '@docusaurus/Translate';
import {useLocationChange} from '@docusaurus/theme-common/internal';
import styles from './styles.module.css';

const FALLBACK_ID = '__docusaurus_skipToContent_fallback';

const label = translate({
  id: 'theme.common.skipToMainContent',
  description:
    'The skip to content label used for accessibility, allowing to rapidly navigate to main content with keyboard tab/enter navigation',
  message: 'Skip to main content',
});

function focusAndKeepIt(el: HTMLElement | null): void {
  if (!el) {
    return;
  }
  // Deliberately not removed afterwards — see the note at the top of the file.
  el.setAttribute('tabindex', '-1');
  el.focus();
}

function target(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('main:first-of-type') ??
    document.getElementById(FALLBACK_ID)
  );
}

export default function SkipToContent(): React.ReactNode {
  const containerRef = useRef<HTMLDivElement>(null);
  const {action} = useHistory();

  const onClick = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    focusAndKeepIt(target());
  }, []);

  // A new page only: a change of just the ?query keeps the reader on the
  // page they are on (Explore's selected word), and focusing the top here
  // would scroll them to it.
  useLocationChange(({location, previousLocation}) => {
    if (containerRef.current && !location.hash && action === 'PUSH' && location.pathname !== previousLocation?.pathname) {
      focusAndKeepIt(containerRef.current);
    }
  });

  return (
    <div ref={containerRef} role="region" aria-label={label}>
      {/* eslint-disable-next-line @docusaurus/no-html-links */}
      <a
        className={styles.skipToContent}
        href={`#${FALLBACK_ID}`}
        onClick={onClick}>
        {label}
      </a>
    </div>
  );
}
