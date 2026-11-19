import type {ReactNode} from 'react';

const ICONS: Record<string, ReactNode> = {
  tools: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8.5 3.5 7 5l1.2 1.2-3.4 3.4 1.4 1.4 3.4-3.4L11 9l1.5-1.5-4-4Zm8.2 6.1-1.8 1.8 4.2 7.3c.3.5.1 1.2-.5 1.5l-.9.4c-.6.3-1.2 0-1.5-.5l-4.2-7.3-1.8 1.8c-.4.4-1 .4-1.4 0L7.4 13c-.4-.4-.4-1 0-1.4l6.2-6.2c.4-.4 1-.4 1.4 0l1.4 1.4c.4.4.4 1 0 1.4l-.7.7 1.1 1.1c.3.4.3 1-.1 1.4Z"
      />
    </svg>
  ),
  resources: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6 4h8.5A3.5 3.5 0 0 1 18 7.5V20H8.5A2.5 2.5 0 0 0 6 17.5V4Zm10 14V7.5A1.5 1.5 0 0 0 14.5 6H8v11.5A.5.5 0 0 0 8.5 18H16Z"
      />
    </svg>
  ),
  // An open door, not the closed padlock it was until 2026-10-17. For this
  // audience a padlock reads as "locked, paid or restricted" — the opposite
  // of a pillar of free and low-cost ways in, and of the site's own comic,
  // "The door was never locked". Frame, floor and the leaf swung open on its
  // hinge, one filled shape in the style of the other two marks; the knob is
  // the one subpath wound the other way, so it is a hole.
  opportunities: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M5 3h14v17h-2V5H7v15H5zM3 20h18v2H3zM7 5l6.5 2v14.5L7 20zm4.6 7.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z"
      />
    </svg>
  ),
};

/**
 * Fixed pillar mark. Colour comes from the parent; the visible name sits
 * beside the icon so the map still reads in grayscale.
 */
export default function PillarMark({
  pillar,
  className,
}: {
  pillar: string;
  className?: string;
}): ReactNode {
  const icon = ICONS[pillar];
  if (!icon) {
    return null;
  }
  return (
    <span className={className} data-pillar={pillar} aria-hidden="true">
      {icon}
    </span>
  );
}
