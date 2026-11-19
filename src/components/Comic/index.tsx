import type {ReactNode} from 'react';
import clsx from 'clsx';
import useBaseUrl from '@docusaurus/useBaseUrl';

/**
 * One of the project's own CC BY comics (static/img/figures/) outside a doc
 * page: the home hero, the empty search page and the 404 (2026-10-17).
 *
 * The comics are the most human thing the site owns — a stick-figure learner
 * and a friendly robot labeled "AI" — and until now they lived only inside
 * thirteen doc pages. Out here they are a welcome, not content, so they obey
 * one rule: A PHONE NEVER DOWNLOADS ONE. This audience pays for data, and on
 * a phone the space they would take belongs to the first door.
 *
 * Hence <picture>: the browser picks a <source> by its media query before it
 * fetches anything, and when none matches it falls back to the <img>'s own
 * src — here a 42-byte inline GIF, so a narrow screen makes no request at
 * all. The HTML spec defines that selection for every engine, where
 * `loading="lazy"` on a hidden image leaves the fetch to each engine's own
 * heuristics. CSS hides the wrapper below the same width, so nothing empty
 * is ever shown.
 *
 * Explicit width and height reserve the space before the file arrives (no
 * layout shift). fetchpriority="low" lets the page's own text and scripts go
 * first; React 19 also declines to emit a preload <link> for an <img> inside
 * <picture>, which would otherwise download it on every screen. `hub-comic`
 * is the hook for the dark-mode dimming in src/css/custom.css.
 */

// A 1x1 transparent GIF: what the <img> shows when no <source> matches.
const NOTHING =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export default function Comic({
  src,
  width,
  height,
  alt,
  minWidth,
  lazy = false,
  className,
}: {
  /** Site-relative path, e.g. /img/figures/do-i-need-code--open-door.webp. */
  src: string;
  /** The file's own pixel size, so the box is reserved before it loads. */
  width: number;
  height: number;
  alt: string;
  /** The narrowest viewport, in CSS px, that downloads and shows it. */
  minWidth: number;
  /** For a comic below the first screen; the home hero is not. */
  lazy?: boolean;
  className?: string;
}): ReactNode {
  return (
    <picture>
      <source
        media={`(min-width: ${minWidth}px)`}
        srcSet={useBaseUrl(src)}
        width={width}
        height={height}
      />
      <img
        className={clsx('hub-comic', className)}
        src={NOTHING}
        alt={alt}
        width={width}
        height={height}
        decoding="async"
        fetchPriority="low"
        loading={lazy ? 'lazy' : undefined}
        data-comic={src}
      />
    </picture>
  );
}
