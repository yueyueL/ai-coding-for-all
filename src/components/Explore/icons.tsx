/**
 * The /explore icons: one line drawing per area, per door and per column of
 * the security board, drawn for these pages on a 24px grid (2026-10-17).
 *
 * WHY DRAWN, AND WHY HERE. The audit of 2026-10-16 found the /explore pages
 * text-only — no icon, logo or face on a phone — while the owner asked for
 * pages a newcomer enjoys. An area such as "MCP & tool integration" has no
 * logo, so it gets a symbol (a plug), the way a periodic table gives an
 * element one. They are inline SVG, one path each (two where a drawing needs
 * a filled part), so they cost no request, no font and no script, render the
 * moment the HTML arrives, and draw in `currentColor`, which makes them
 * right in both themes and in forced colors. This file is the sprite: every
 * drawing lives here once, and a page renders only the ones it shows.
 *
 * ALWAYS BESIDE A NAME. An icon is decoration (aria-hidden, no title): the
 * area's, door's or column's name is always printed next to it, so nothing a
 * reader needs depends on recognizing a shape. scripts/explore-tests/
 * outline.mjs holds the set to every TOPIC_LABELS key.
 */
import type {ReactNode} from 'react';

/** A drawing: stroked lines, and optionally parts filled solid. */
type Drawing = string | {stroke: string; fill: string};

/** One drawing per area, keyed by its TOPIC_LABELS key. */
export const AREA_ICONS: Record<string, Drawing> = {
  // Code brackets with a spark: code an AI helps with.
  'ai-assisted-coding': 'M8 7 3 12l5 5M16 7l5 5-5 5M13.5 5l-3 14M19.5 1.5v3.5M17.75 3.25h3.5',
  // A speech bubble with two lines of text: what you ask.
  'prompt-engineering': 'M4 4.5h16a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1h-8.5L7 20v-4H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1zM7 8.5h10M7 12h6',
  // A loop with a play mark: acting, step after step.
  'ai-agents': 'M20 12a8 8 0 1 1-2.35-5.66M20 3.5V8h-4.5M10.5 9.25v5.5l4.5-2.75z',
  // A plug: a new ability, plugged in.
  'mcp-and-tools': 'M9 2.5v4.5M15 2.5v4.5M6 7h12v3.5a6 6 0 0 1-12 0zM12 16.5v5',
  // Stacked layers: the model inside the tools.
  'llm-foundations': 'M12 3 3 7.75l9 4.75 9-4.75zM3 12.25 12 17l9-4.75M3 16.5l9 4.75 9-4.75',
  // Points and the line learned from them.
  'machine-learning': {
    stroke: 'M3.5 3.5v17h17M6.5 17.5 19 6',
    fill: 'M8.5 13.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12.25 8.75a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM15.25 12.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM17.75 15a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z',
  },
  // Three sliders: tuning a model.
  'model-customization': 'M6 3.5v17M12 3.5v17M18 3.5v17M3.75 8.5h4.5M9.75 15h4.5M15.75 11h4.5',
  // A page and a magnifier: looking things up first.
  'rag-and-data': 'M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5M13 3l5 5v3M13 3v5h5M16 13.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18.25 18.75 21 21.5',
  // Bars on a baseline: measuring results.
  'ai-evaluation': 'M3.5 20.5h17M6.5 17v-5M11 17V7M15.5 17v-8M20 17v-3.5',
  // A shield with a check: kept from harm.
  'ai-safety-security': 'M12 2.75 4.5 5.75v6.1c0 4.4 3.15 8.15 7.5 9.4 4.35-1.25 7.5-5 7.5-9.4v-6.1zM8.75 12.25l2.25 2.25 4.25-4.5',
  // A terminal window and a prompt: writing code yourself.
  'programming-foundations': 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM7 9.5l3 2.5-3 2.5M12.5 15H17',
  // A browser window: the web.
  'web-development': {
    stroke: 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM3 8.75h18M8 12.5h8M8 15.75h5',
    fill: 'M5.6 5.85a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6zM8.1 5.85a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z',
  },
  // A branch in version control: the work around the code.
  'software-engineering-practice': 'M6 3.5v12M6 15.5a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5zM18 3a2.75 2.75 0 1 0 0 5.5A2.75 2.75 0 0 0 18 3zM18 8.5a8.5 8.5 0 0 1-8.5 8.5H8.5',
  // A cloud and an arrow up: putting it where people can use it.
  'devops-deployment': 'M7.5 18.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18.4 8.8a4.85 4.85 0 0 1-.4 9.7M12 21v-8M9 15.75 12 12.75l3 3',
  // A database: data that outlives the program.
  'data-and-sql': 'M12 3c4.4 0 8 1.35 8 3s-3.6 3-8 3-8-1.35-8-3 3.6-3 8-3zM4 6v12c0 1.65 3.6 3 8 3s8-1.35 8-3V6M4 12c0 1.65 3.6 3 8 3s8-1.35 8-3',
  // A braille cell, three dots raised: coding by touch, sound and keys.
  'coding-with-a-disability': {
    stroke: 'M9 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM15 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM9 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
    fill: 'M15 5.1a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8zM9 11.1a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8zM15 17.1a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z',
  },
  // The access symbol: software everyone can use.
  'building-accessible-software': {
    stroke: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM6.75 9.75 12 11l5.25-1.25M12 11v3.5M9.25 18.25 12 14.5l2.75 3.75',
    fill: 'M12 5.5a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8z',
  },
  // Two people: growing alongside others.
  'career-and-community': 'M9 4a3.25 3.25 0 1 0 0 6.5A3.25 3.25 0 0 0 9 4zM2.75 20.5a6.25 6.25 0 0 1 12.5 0M16.5 5.25a2.75 2.75 0 0 1 0 5.5M17.5 14.25a5.5 5.5 0 0 1 3.75 5.25',
};

/** The doors on the landing, and the small marks the pages use beside
 * words (an activity's time, device and account; the board's columns). */
export const UI_ICONS: Record<string, Drawing> = {
  // A sprout: just starting.
  'never-coded': 'M12 21.5V12.5M12 12.5C12 8.4 8.9 5.5 4.75 5.5c0 4.1 3.1 7 7.25 7zM12 10.25c0-3.3 2.6-5.75 6.75-5.75 0 3.3-2.6 5.75-6.75 5.75z',
  // A spark: AI, new to someone who already codes.
  'new-to-ai': 'M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9zM18.5 15v5.5M15.75 17.75h5.5',
  // A phone: a small screen, little data.
  'no-money': 'M8 2.5h8a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM10.75 18.5h2.5',
  // A clock: an hour.
  'one-hour': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2',
  // An open door: a way in (never a padlock).
  'ways-in': 'M3 21h18M5.5 21V3.5h8M13.5 3.5 19 5.75V21M13.5 3.5V21M16.25 12.5h.01',
  // A person and a plus: someone to follow.
  people: 'M10 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3.5 20.5a6.5 6.5 0 0 1 13 0M19.5 7.5v6M16.5 10.5h6',
  // The marks beside an activity's facts.
  time: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2',
  device: 'M8 2.5h8a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM10.75 18.5h2.5',
  account: 'M12 4a3.75 3.75 0 1 0 0 7.5A3.75 3.75 0 0 0 12 4zM5 20.5a7 7 0 0 1 14 0',
  cost: 'M3.5 12.5V4.25a.75.75 0 0 1 .75-.75h8.25l8.5 8.5-9 9zM8 7.25a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5z',
  // The security board's columns: check or contain it, evidence and
  // standards, practice, get involved.
  check: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM16 16l5 5M7.5 10.5l2 2 3.75-3.75',
  evidence: 'M14 3H6.5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V7.5zM14 3v4.5h4.5M8.75 12.5h6.5M8.75 16h6.5',
  practise: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 11.25a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5z',
  involved: 'M8.5 12.5V6a1.5 1.5 0 0 1 3 0v5.5M11.5 11V4.5a1.5 1.5 0 0 1 3 0V11M14.5 11V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.6-2.15L3 15.6a1.5 1.5 0 0 1 2.3-1.95l3.2 2.85',
  // A small arrow for "next".
  next: 'M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5',
};

function Svg({drawing, size, className}: {drawing: Drawing; size: number; className?: string}): ReactNode {
  const stroke = typeof drawing === 'string' ? drawing : drawing.stroke;
  const fill = typeof drawing === 'string' ? null : drawing.fill;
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
      <path d={stroke} />
      {fill ? <path d={fill} fill="currentColor" stroke="none" /> : null}
    </svg>
  );
}

/** An area's drawing, decorative: its name is always printed beside it. */
export function AreaIcon({topic, size = 24, className}: {topic: string; size?: number; className?: string}): ReactNode {
  const drawing = AREA_ICONS[topic];
  if (!drawing) return null;
  return <Svg drawing={drawing} size={size} className={className} />;
}

/** A door's or a mark's drawing, decorative, beside its words. */
export function ExploreIcon({name, size = 20, className}: {name: string; size?: number; className?: string}): ReactNode {
  const drawing = UI_ICONS[name];
  if (!drawing) return null;
  return <Svg drawing={drawing} size={size} className={className} />;
}
