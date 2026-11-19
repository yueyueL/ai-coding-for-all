import React, {useEffect, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Mermaid from '@theme-original/Mermaid';
import type MermaidType from '@theme/Mermaid';
import type {WrapperProps} from '@docusaurus/types';
import Translate, {translate} from '@docusaurus/Translate';
import styles from './styles.module.css';

type Props = WrapperProps<typeof MermaidType>;

function accLine(source: string, key: 'accTitle' | 'accDescr'): string | undefined {
  const match = new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'm').exec(source);
  return match?.[1].trim();
}

/**
 * A diagram is never cut off at the column's edge (round 2, 2026-10-27;
 * SITE-REVIEW.md item 10).
 *
 * HOW IT WAS. Mermaid draws at its natural width; this wrapper used to let a
 * wide drawing run past the column inside a scroll region with "Scroll
 * sideways to see the whole diagram." On a phone 41 of 45 diagrams did, and
 * the reader met a drawing cut mid-word ("fo…", "Collaborati…") with nothing
 * at the edge saying there was more; on /docs/skills it was cut at 1440 too.
 * Before that (2026-08-13) theme-mermaid shrank every wide drawing to the
 * column, which took 14px labels to ~4px. Neither is reading.
 *
 * HOW IT IS. Measured once the svg exists (the drawing is client-side only),
 * against the column it sits in:
 *
 *   fits      the drawing at its natural size, as before.
 *   scaled    a little too wide (at least FIT_FLOOR of its size): scaled to
 *             the column, labels stay readable (>= ~10px from Mermaid's 14).
 *   too wide  the diagram's own sentence first — the `accDescr` every fence
 *             must carry (validate-content.mjs) — "In words: …", then the
 *             whole drawing scaled to the column as an overview, never cut,
 *             and "View full size", which sets it at its natural size in a
 *             labelled, keyboard-reachable scroll region with a fade at the
 *             edge that has more. On a phone that is most lesson flowcharts:
 *             the words are what a 360px reader can use; the drawing is
 *             there to look at.
 *
 * The server and the first client render are the "fits" state (no svg yet),
 * so hydration agrees; a reader without JavaScript gets the <noscript> title,
 * description and source, as before.
 */
const FIT_FLOOR = 0.75;

type Mode = 'fits' | 'scaled' | 'overview' | 'full';

/** Natural px where the drawing fits or the reader asked for full size; the
 * column's width otherwise (the viewBox keeps the proportions). */
function size(svg: SVGSVGElement, natural: number, mode: Mode): void {
  if (mode === 'fits' || mode === 'full') {
    svg.style.width = `${natural}px`;
    svg.style.maxWidth = 'none';
  } else {
    svg.style.width = '100%';
    svg.style.maxWidth = `${natural}px`;
  }
  svg.style.height = 'auto';
}

export default function MermaidWrapper(props: Props): ReactNode {
  const value = (props as {value?: string}).value ?? '';
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const naturalRef = useRef<number | null>(null);
  // tooWide: measured; full: the reader asked for full size.
  const [tooWide, setTooWide] = useState(false);
  const [scaled, setScaled] = useState(false);
  const [full, setFull] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const modeRef = useRef<Mode>('fits');
  // Set by the reader's click: the opened region takes focus, so a keyboard
  // reader is where the arrow keys pan it (refinement, critique fix 7: the
  // region sat before the button, and Tab from the button left it behind).
  const focusOnOpen = useRef(false);

  useEffect(() => {
    const host = scrollRef.current;
    if (!host) return undefined;
    const fix = () => {
      const svg = host.querySelector('svg');
      if (!svg) return;
      // The drawing's NATURAL width, read once, before this wrapper sets its
      // own sizes: Mermaid writes it as the svg's width attribute (this
      // site's flowcharts set useMaxWidth: false), or as an inline max-width
      // where a diagram type uses it; the viewBox is the last resort.
      if (naturalRef.current === null) {
        const viewBox = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number);
        const natural = [parseFloat(svg.style.maxWidth), parseFloat(svg.getAttribute('width') ?? ''), viewBox?.[2] ?? NaN].find(
          (value) => Number.isFinite(value) && value > 0,
        );
        if (natural === undefined) return;
        naturalRef.current = natural;
      }
      const natural = naturalRef.current;
      const column = host.clientWidth;
      if (!column) return;
      const ratio = column / natural;
      setTooWide(ratio < FIT_FLOOR);
      setScaled(ratio < 1);
      // A re-render (the theme switched) is a new svg: size it again.
      size(svg, natural, modeRef.current);
    };
    fix();
    const observer = new MutationObserver(fix);
    observer.observe(host, {childList: true, subtree: true});
    const resize = new ResizeObserver(fix);
    resize.observe(host);
    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, []);

  const mode: Mode = !scaled ? 'fits' : !tooWide ? 'scaled' : full ? 'full' : 'overview';
  modeRef.current = mode;

  useEffect(() => {
    const host = scrollRef.current;
    const svg = host?.querySelector('svg');
    const natural = naturalRef.current;
    if (!host || !svg || natural === null) return undefined;
    size(svg, natural, mode);
    if (mode === 'full') {
      const update = () => setAtEnd(host.scrollLeft + host.clientWidth >= host.scrollWidth - 2);
      update();
      if (focusOnOpen.current) {
        focusOnOpen.current = false;
        host.focus({preventScroll: false});
      }
      host.addEventListener('scroll', update, {passive: true});
      return () => host.removeEventListener('scroll', update);
    }
    setAtEnd(false);
    return undefined;
  }, [mode]);

  const title = accLine(value, 'accTitle');
  const description = accLine(value, 'accDescr');
  const scrolls = mode === 'full';
  return (
    <div className={styles.figure} data-mermaid-mode={mode}>
      {mode === 'overview' || mode === 'full' ? (
        description ? (
          <p className={styles.words} data-mermaid-words="">
            <strong>
              <Translate id="mermaid.inWords">In words:</Translate>
            </strong>{' '}
            {description}
          </p>
        ) : null
      ) : null}
      {/* The region is a focus stop only while it scrolls (full size): a
          labelled group a keyboard reader can pan with the arrow keys. A
          focus stop on a drawing that fits does nothing. */}
      <div className={clsx(styles.frame, scrolls && !atEnd && styles.more)}>
        <div
          ref={scrollRef}
          className={clsx('mermaid-scroll', styles.scroll, scrolls && styles.scrolling)}
          tabIndex={scrolls ? 0 : undefined}
          role={scrolls ? 'group' : undefined}
          aria-label={
            scrolls
              ? title
                ? `${title} (scrollable diagram)`
                : translate({id: 'mermaid.scrollLabel', message: 'Scrollable diagram'})
              : undefined
          }>
          <Mermaid {...props} />
        </div>
      </div>
      {mode === 'overview' || mode === 'full' ? (
        <p className={styles.tools}>
          {/* The label says what the button does next; no aria-pressed
              beside it, which read "Fit to the page, pressed" (critique
              fix 7). */}
          <button
            type="button"
            className={styles.toggle}
            onClick={() => {
              focusOnOpen.current = !full;
              setFull((value) => !value);
            }}
            data-mermaid-toggle="">
            {full ? (
              <Translate id="mermaid.fitWidth">Fit to the page</Translate>
            ) : (
              <Translate id="mermaid.fullSize">View full size</Translate>
            )}
          </button>
          {full ? (
            <span className={styles.hint} aria-hidden="true">
              <Translate id="mermaid.scrollHint">Scroll sideways to see the whole diagram.</Translate>
            </span>
          ) : null}
        </p>
      ) : null}
      <noscript>
        <div className="mermaid-noscript alert alert--secondary margin-bottom--md">
          <p>
            <strong>
              {title ?? (
                <Translate id="mermaidFallback.title">Diagram</Translate>
              )}
            </strong>
            {description ? ` — ${description}` : null}
          </p>
          <details>
            <summary>
              <Translate id="mermaidFallback.showSource">
                Show the diagram as text
              </Translate>
            </summary>
            <pre>{value}</pre>
          </details>
        </div>
      </noscript>
    </div>
  );
}
