import type {ReactNode} from 'react';

/**
 * 16px line icons for the repository-style tool and organization pages
 * (2026-10-26). Drawn for this site on a 16px grid in the manner of GitHub's
 * own interface icons — thin strokes, round caps, no fills — because the
 * pages borrow GitHub's repository and organization layouts, and an icon
 * beside each About fact is part of how those layouts read.
 *
 * Always decorative: every icon sits beside words that say the same thing,
 * so it is aria-hidden and never the only way to tell two things apart.
 * currentColor, so light, dark and forced-colors modes all follow the text.
 */
export type GlyphName =
  | 'book'
  | 'play'
  | 'cap'
  | 'key'
  | 'compare'
  | 'list'
  | 'tag'
  | 'person'
  | 'device'
  | 'cloud'
  | 'globe'
  | 'pulse'
  | 'org'
  | 'comment'
  | 'level'
  | 'clock'
  | 'link'
  | 'check'
  | 'search'
  | 'repo'
  | 'calendar'
  | 'external'
  | 'arrow'
  | 'eye'
  | 'pencil';

const GLYPHS: Record<GlyphName, ReactNode> = {
  book: (
    <>
      <path d="M2.5 3.25c1.9-.6 3.9-.35 5.5 1v9c-1.6-1.35-3.6-1.6-5.5-1z" />
      <path d="M13.5 3.25c-1.9-.6-3.9-.35-5.5 1v9c1.6-1.35 3.6-1.6 5.5-1z" />
    </>
  ),
  play: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M6.75 5.75v4.5L10.25 8z" />
    </>
  ),
  cap: (
    <>
      <path d="M1.75 6 8 3l6.25 3L8 9z" />
      <path d="M4.25 7.25v3.25c1.9 1.6 5.6 1.6 7.5 0V7.25M14.25 6v3.5" />
    </>
  ),
  key: (
    <>
      <circle cx="5.25" cy="10.75" r="2.75" />
      <path d="m7.25 8.75 5.5-5.5M10.5 5.5l1.75 1.75M12 4l1.25 1.25" />
    </>
  ),
  compare: (
    <>
      <path d="M5 2.5v11M11 2.5v11" />
      <path d="M2.75 5.5H5M2.75 8H5M2.75 10.5H5M11 5.5h2.25M11 8h2.25M11 10.5h2.25" />
    </>
  ),
  list: <path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h0M2.5 8h0M2.5 12h0" />,
  tag: (
    <>
      <path d="M2.25 2.25h5l6.5 6.5-5 5-6.5-6.5z" />
      <path d="M5.25 5.25h0" />
    </>
  ),
  person: (
    <>
      <circle cx="8" cy="5.25" r="2.75" />
      <path d="M2.75 13.75c.6-2.6 2.75-4 5.25-4s4.65 1.4 5.25 4" />
    </>
  ),
  device: (
    <>
      <rect x="2" y="2.75" width="12" height="8.25" rx="1.25" />
      <path d="M6 13.75h4M8 11v2.75" />
    </>
  ),
  cloud: <path d="M4.5 12.5h7a2.75 2.75 0 0 0 .3-5.48A4 4 0 0 0 4.1 6.5 3 3 0 0 0 4.5 12.5z" />,
  globe: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c1.7 1.7 2.5 3.7 2.5 6S9.7 12.3 8 14C6.3 12.3 5.5 10.3 5.5 8S6.3 3.7 8 2z" />
    </>
  ),
  pulse: <path d="M1.75 8.5h2.5l1.75-4.25 3 8 2-5.25h3.25" />,
  org: (
    <>
      <rect x="2.75" y="2.25" width="7" height="11.5" rx="1" />
      <path d="M9.75 6.25h2.5a1 1 0 0 1 1 1v6.5H9.75M5.25 5h2M5.25 7.75h2M5.25 10.5h2" />
    </>
  ),
  comment: <path d="M2.75 3.25h10.5v7H8.5l-3 2.5v-2.5H2.75z" />,
  level: <path d="M2.5 13.25h3v-3.5h3v-3.5h3v-3.5h2" />,
  clock: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.75V8l2.25 1.5" />
    </>
  ),
  link: (
    <>
      <path d="M6.75 9.25a2.75 2.75 0 0 0 3.9 0l2-2a2.75 2.75 0 0 0-3.9-3.9l-.75.75" />
      <path d="M9.25 6.75a2.75 2.75 0 0 0-3.9 0l-2 2a2.75 2.75 0 0 0 3.9 3.9l.75-.75" />
    </>
  ),
  check: <path d="m3.25 8.5 3 3 6.5-7" />,
  search: (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.25 10.25 3.5 3.5" />
    </>
  ),
  repo: (
    <>
      <path d="M3.25 12.25V3.5a1.25 1.25 0 0 1 1.25-1.25h8.25v9.5H4.5a1.25 1.25 0 0 0 0 2.5h8.25" />
    </>
  ),
  // An official page, off this site: GitHub's link-external.
  external: <path d="M9.75 2.75h3.5v3.5M13.25 2.75 7.5 8.5M11.75 9.25v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3" />,
  arrow: <path d="M2.75 8h10.5M9.25 4l4 4-4 4" />,
  // What a tool can see, and what it can change (the fact sheet).
  eye: (
    <>
      <path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8z" />
      <circle cx="8" cy="8" r="1.75" />
    </>
  ),
  pencil: <path d="M10.75 2.75 13.25 5.25 6 12.5H3.5V10zM9.25 4.25l2.5 2.5" />,
  calendar: (
    <>
      <rect x="2.25" y="3.25" width="11.5" height="10.5" rx="1.25" />
      <path d="M2.25 6.5h11.5M5.25 1.75v3M10.75 1.75v3" />
    </>
  ),
};

export default function Glyph({name, className}: {name: GlyphName; className?: string}): ReactNode {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false">
      {GLYPHS[name]}
    </svg>
  );
}
