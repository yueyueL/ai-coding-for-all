/**
 * Say the new page's name when a link changes the page without a reload.
 *
 * A link inside the site does not load a new document: React swaps the page
 * in place, so a screen reader hears nothing at all. Docusaurus 3.10 has no
 * route announcer (nothing in @docusaurus/core, theme-classic or theme-common
 * writes to a live region), and the focus move it does make tells the reader
 * where focus went, not where they are: from a docs page the swizzled
 * SkipToContent focuses a region named "Skip to main content"; from the home
 * page, whose layout is replaced rather than kept, focus falls to <body> and
 * nothing is said (keyboard walk in Chromium's accessibility tree,
 * 2026-10-16).
 *
 * So one polite live region, created once and never re-rendered, receives the
 * new page's title — "AI coding tools: which one to start with", without the
 * " | AI Coding for All" every title ends with — after each route change.
 * That is the second half of what Gatsby built into its router in 2020 from
 * Marcy Sutton's 2019 user testing with Fable Tech Labs: a skip link that
 * takes focus on a route change (SkipToContent here focuses the region that
 * holds one, so the next Tab reaches it), and
 * a live region present from page load that receives the current page's
 * name. Polite, so it waits for whatever the reader's screen reader is
 * already saying, including that focus move.
 *
 * WHAT IS NOT ANNOUNCED, so nothing is said twice:
 * - the first page load, which the screen reader reads itself;
 * - a change of only the #fragment (the "On this page" links) or the ?query
 *   (the maps write their filters to the address bar on every keystroke);
 * - a route change that a newer one overtakes before it is spoken — only
 *   the last page is named.
 * The region has no role="status", deliberately: pages here keep one status
 * line each (the maps' "277 of 3,713"), and tests and readers both find it by
 * that role.
 */
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
import type {ClientModule} from '@docusaurus/types';
import siteConfig from '@generated/docusaurus.config';

export const ROUTE_ANNOUNCER_ID = 'route-announcer';

let region: HTMLElement | null = null;
let pending: number | undefined;

function ensureRegion(): HTMLElement | null {
  if (region?.isConnected) {
    return region;
  }
  if (!document.body) {
    return null;
  }
  region = document.createElement('div');
  region.id = ROUTE_ANNOUNCER_ID;
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  // Visually hidden but in the accessibility tree; inline, so the region
  // needs no stylesheet and cannot lose its styling to a CSS-module rename.
  region.style.cssText =
    'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;' +
    'clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;';
  document.body.appendChild(region);
  return region;
}

/** "Gemini | AI Coding for All" -> "Gemini". The home page's title is the
 * site name alone and stays as it is. */
export function pageName(title: string, siteTitle: string, delimiter: string): string {
  const suffix = ` ${delimiter} ${siteTitle}`;
  const trimmed = title.trim();
  return trimmed.endsWith(suffix) ? trimmed.slice(0, -suffix.length).trim() : trimmed;
}

function announce(): void {
  const target = ensureRegion();
  if (!target) {
    return;
  }
  const name =
    pageName(document.title, siteConfig.title, siteConfig.titleDelimiter ?? '|') ||
    document.querySelector('main h1')?.textContent?.trim() ||
    '';
  if (!name) {
    return;
  }
  // Emptied first, then filled a moment later: a live region that is set to
  // the text it already holds announces nothing, and two pages can share a
  // name ("Overview").
  target.textContent = '';
  pending = window.setTimeout(() => {
    target.textContent = name;
    pending = undefined;
  }, 100);
}

if (ExecutionEnvironment.canUseDOM) {
  // Created before the first navigation, not during it: a live region that
  // appears together with its text is not reliably read.
  if (!ensureRegion()) {
    document.addEventListener('DOMContentLoaded', () => ensureRegion(), {once: true});
  }
}

// How many animation frames to wait for the new <title> before saying what
// is there. Ten frames is about 160 ms: the title normally lands in the first.
const TITLE_FRAMES = 10;

// Which route change a waiting announcement belongs to: a newer one makes
// every older wait give up, so a page is never named twice.
let generation = 0;

/** Announce once the title is no longer `before`, or after TITLE_FRAMES
 * frames, since two pages can share a title. */
function announceWhenTitled(before: string, frames: number, forChange: number): void {
  window.requestAnimationFrame(() => {
    if (forChange !== generation) {
      return;
    }
    pending = window.setTimeout(() => {
      pending = undefined;
      if (forChange !== generation) {
        return;
      }
      if (document.title === before && frames > 1) {
        announceWhenTitled(before, frames - 1, forChange);
        return;
      }
      announce();
    }, 0);
  });
}

const clientModule: ClientModule = {
  onRouteDidUpdate({location, previousLocation}) {
    if (!previousLocation || location.pathname === previousLocation.pathname) {
      return;
    }
    generation += 1;
    if (pending !== undefined) {
      window.clearTimeout(pending);
      pending = undefined;
    }
    // The new page is in the DOM by now, but its <title> is not: Docusaurus's
    // head manager (react-helmet-async) writes it in an animation frame, and
    // cancels and re-requests that frame on every change. The gtag plugin
    // reads it one task later for the same reason (facebook/docusaurus#7420);
    // a fixed wait can still read the old page's title, so this waits until
    // the title has changed.
    announceWhenTitled(document.title, TITLE_FRAMES, generation);
  },
};

export default clientModule;
