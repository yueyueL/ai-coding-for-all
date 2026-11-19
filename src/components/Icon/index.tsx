import type {ReactNode} from 'react';

/**
 * The site's own line icons, drawn for it on a 24px grid (2026-10-17).
 *
 * WHY THESE EXIST. The first screens of the site were numbers and controls:
 * seven routes carried no picture at all, and the home page's eight doors
 * were identical gray boxes of text. A reader who does not read English
 * fluently, or is skimming on a phone, finds a door by its shape before its
 * words. A small icon beside a label is the cheapest way to give each door a
 * face — cheaper than any picture, and it costs no request.
 *
 * WHY INLINE SVG, AND NOT AN ICON FONT OR A LIBRARY. A font is a download and
 * a flash of empty boxes on a slow connection; a library ships hundreds of
 * icons to use fifteen. These are a few hundred bytes each, drawn in
 * currentColor so they take the text or tile color around them, in light and
 * dark, and in forced-colors mode too.
 *
 * ALWAYS DECORATIVE. Every icon sits beside text that says the same thing, so
 * it is aria-hidden and never the only way to tell two things apart (SC
 * 1.1.1, 1.4.1). Do not add a <title>: the link or label it sits in already
 * has its name, and a title would be read twice — and would change the text
 * scripts/validate-homepage-routes.mjs reads from each home door.
 *
 * DRAWING RULES, for the next icon: a 24px viewBox, live area 2.5–21.5, stroke
 * 1.75 with round caps and joins, no fills (a dot is a zero-length round-capped
 * line), and one metaphor a newcomer already knows. Add an icon only where it
 * is used: the whole set ships wherever this component is imported.
 */
export type IconName =
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right'
  | 'book'
  | 'building'
  | 'calendar-check'
  | 'cap'
  | 'check'
  | 'chevron-down'
  | 'close'
  | 'code'
  | 'compass'
  | 'external'
  | 'gift'
  | 'hammer'
  | 'key'
  | 'language'
  | 'map'
  | 'people'
  | 'phone'
  | 'search'
  | 'signal'
  | 'sprout';

const ICONS: Record<IconName, ReactNode> = {
  'arrow-down': <path d="M12 5v14m-6-6 6 6 6-6" />,
  'arrow-left': <path d="M19 12H5m6-6-6 6 6 6" />,
  'arrow-right': <path d="M5 12h14m-6-6 6 6-6 6" />,
  book: (
    <>
      <path d="M12 6.5C10.5 5.2 8.2 4.5 4 4.5V18c4.2 0 6.5.7 8 2 1.5-1.3 3.8-2 8-2V4.5c-4.2 0-6.5.7-8 2z" />
      <path d="M12 6.5V20" />
    </>
  ),
  // An organization in search results (src/lib/searchKinds.ts): a block with
  // windows and a door.
  building: (
    <path d="M4 21h16M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21m-8 0v-4h4v4M9.5 7h.01m5 0h.01m-5 3.5h.01m5 0h.01m-5 3.5h.01m5 0h.01" />
  ),
  'calendar-check': (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v4m8-4v4m-7.25 8 2.25 2.25 4.25-4.5" />
    </>
  ),
  cap: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
      <path d="M6.5 11.6V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.4m4-2.1v5" />
    </>
  ),
  // Yes, this one: an opportunity row's "Lists <your country>" and the search
  // box's section chip when the reader has turned it on.
  check: <path d="m4.5 12.5 5 5 10-11" />,
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  code: <path d="m8.5 7.5-5 4.5 5 4.5m7-9 5 4.5-5 4.5M13.5 5l-3 14" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z" />
    </>
  ),
  // A link that leaves the site: an arrow out of a corner.
  external: <path d="M8 6.5h9.5V16m0-9.5L6.5 17.5" />,
  gift: (
    <>
      <rect x="3" y="7.5" width="18" height="4" rx="1" />
      <path d="M4.5 11.5v8A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-8M12 7.5V21" />
      <path d="M12 7.5S10.5 3 8 3a2.25 2.25 0 0 0 0 4.5m4 0S13.5 3 16 3a2.25 2.25 0 0 1 0 4.5" />
    </>
  ),
  // Drawn upright and turned, so the head and handle stay true rectangles.
  hammer: (
    <g transform="translate(-1.5 1.5) rotate(45 12 12)">
      <rect x="7" y="3.5" width="10" height="4.5" rx="1" />
      <path d="M10.75 8v12a1.25 1.25 0 0 0 2.5 0V8" />
    </g>
  ),
  key: (
    <>
      <circle cx="8.5" cy="15.5" r="4.5" />
      <path d="m11.7 12.3 8.3-8.3m-2.5 2.5 2.5 2.5M15 9l2 2" />
    </>
  ),
  // A letter in a speech bubble: "the language you speak", not "chat".
  language: (
    <>
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V16H6a2 2 0 0 1-2-2z" />
      <path d="m9 13.2 3-6.4 3 6.4m-4.9-2.2h3.8" />
    </>
  ),
  map: <path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5m6-11V20" />,
  people: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M15 5.1a3.5 3.5 0 0 1 0 6.8m2.5 1.8c2.3.8 4 3.2 4 6.3" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  signal: (
    <path d="M2.5 9.3a13.5 13.5 0 0 1 19 0m-15.9 3.3a9 9 0 0 1 12.8 0m-9.6 3.2a4.5 4.5 0 0 1 6.4 0M12 19.25h.01" />
  ),
  sprout: (
    <path d="M12 21v-9m0 0c0-4 2.5-7 7-7 0 4.5-3 7-7 7zm0 3c0-3-2-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5zm-4 6h8" />
  ),
};

export default function Icon({
  name,
  size = 24,
  className,
}: {
  name: IconName;
  /** Rendered size in CSS px; the drawing scales from its 24px grid. */
  size?: number;
  className?: string;
}): ReactNode {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false">
      {ICONS[name]}
    </svg>
  );
}
