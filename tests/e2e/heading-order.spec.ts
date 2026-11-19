import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {EXPLORE_E2E_ROUTES} from './explore-routes';
import {TIME_E2E_ROUTES} from './time-routes';
import {OPPORTUNITY_E2E_SAMPLE} from './opportunity-routes';

/**
 * WCAG 1.3.1 heading order, pinned per page.
 *
 * WHY: a screen-reader user navigates a long page by jumping heading to
 * heading. A jump from h1 straight to h3 tells them a level of structure
 * exists that they missed, so they go looking for it. Two pages here shipped
 * exactly that defect:
 *
 *   /updates        - no <h1> at all (fixed in 04f01c6, src/theme/BlogListPage)
 *   /updates/archive - h1 -> h3, no h2 anywhere (fixed in
 *                      src/theme/BlogArchivePage; the ONLY axe-core violation
 *                      on the site across 76 scans of 34 URLs, 2026-08-13)
 *
 * Both were upstream theme-classic defaults, which means both come back the
 * moment someone deletes a swizzle to "reduce customisation". scripts/
 * validate-build.mjs counts <h1> tags on every built page but says nothing
 * about the ORDER of the rest, so nothing but this file stops the return.
 *
 * This mirrors axe-core's `heading-order` rule: whole document, DOM order,
 * every level counted, a failure being any heading more than one level below
 * its predecessor. Running it in a real browser after hydration (not over the
 * built HTML, which the repo's other gates already read) is deliberate:
 * React reconstructs the page from the JS bundle, so the served HTML is not
 * proof of what the reader's accessibility tree ends up containing.
 *
 * Pages are chosen for structural variety rather than coverage - one of each
 * kind of template on the site. Adding pages is cheap; adding SLOW pages is
 * not, and the suite has a ~3 minute budget (see playwright.config.ts).
 */

const PAGES = [
  // The archive: hero <h1> from the theme, year groups rendered in main.
  {label: '/updates/archive', path: 'updates/archive'},
  // The blog list template that carries the 04f01c6 fix.
  {label: '/updates', path: 'updates'},
  // Custom React landing page, headings written by hand.
  {label: 'the homepage', path: ''},
  // A handbook doc: MDX prose plus a client-rendered Mermaid diagram.
  {label: 'a handbook doc', path: 'docs/handbook/practice/where-your-code-goes'},
  // A tutorial: the deepest heading nesting on the site (h1 -> h2 -> h3).
  {
    label: 'a tutorial',
    path: 'docs/tutorials/basics/build-a-tiny-text-predictor',
  },
  // A generated listing page, where headings come from data, not an author.
  {label: 'a listing page', path: 'materials'},
  // Every /explore route a view asks for: generated too, h1 > h2 > h3.
  ...EXPLORE_E2E_ROUTES.map((route) => ({label: route.name, path: route.path})),
  // /closing-soon and /new: h1, an h2 per group, an h3 per month.
  ...TIME_E2E_ROUTES.map((route) => ({label: route.name, path: route.path})),
  // The Opportunity Navigator: its landing (h1, an h2 per question, an h3 per
  // need in the complete list) and a group page (h1, Start here h2 with an h3
  // per start, an h2 per kind with an h3 per question).
  {label: 'the Opportunity Navigator', path: 'opportunity-navigator'},
  ...OPPORTUNITY_E2E_SAMPLE.map((route) => ({label: route.name, path: route.path})),
];

type Heading = {level: number; text: string};

async function headingsInDomOrder(page: Page): Promise<Heading[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')]
      .filter((element) => {
        // A heading hidden from the accessibility tree is not a heading a
        // screen reader announces, so it cannot create a gap in the order.
        if (element.closest('[aria-hidden="true"]')) {
          return false;
        }
        // checkVisibility walks ANCESTORS, which getComputedStyle does not:
        // an element inside a display:none subtree still reports its own
        // display. visibilityProperty adds visibility:hidden.
        //
        // Note what this deliberately does NOT filter: headings that are
        // visually hidden but still read aloud (the sr-only h2 on /updates
        // is clipped to 1px, not hidden). Those are real headings to the
        // reader this test exists for, so they must count.
        return element.checkVisibility({visibilityProperty: true});
      })
      .map((element) => {
        // role="heading" carries its level in aria-level; ARIA's default for
        // a role="heading" without one is 2.
        const ariaLevel = Number(element.getAttribute('aria-level'));
        const tagLevel = /^H[1-6]$/.test(element.tagName)
          ? Number(element.tagName.slice(1))
          : 2;
        return {
          level: Number.isInteger(ariaLevel) && ariaLevel > 0 ? ariaLevel : tagLevel,
          // Docusaurus injects a zero-width space into anchored headings.
          text: (element.textContent ?? '')
            .replace(/\u200b/g, '')
            .trim()
            .slice(0, 60),
        };
      }),
  );
}

function describe(headings: Heading[]): string {
  return headings.map((h) => `  h${h.level} ${h.text}`).join('\n');
}

for (const {label, path} of PAGES) {
  test(`heading levels never skip on ${label}`, async ({page}) => {
    // gotoHydrated, not page.goto: hydration can replace server-rendered
    // markup, and this asserts on the page the reader actually gets.
    await gotoHydrated(page, path);
    const headings = await headingsInDomOrder(page);

    expect(headings.length, `no headings found on ${label}`).toBeGreaterThan(0);
    expect(
      headings[0]!.level,
      `${label} should open with an h1, not h${headings[0]!.level}:\n${describe(headings)}`,
    ).toBe(1);

    const skips = headings
      .slice(1)
      .map((heading, index) => ({previous: headings[index]!, heading}))
      .filter(({previous, heading}) => heading.level > previous.level + 1)
      .map(
        ({previous, heading}) =>
          `h${previous.level} "${previous.text}" -> h${heading.level} "${heading.text}"`,
      );

    expect(
      skips,
      `${label} skips a heading level (WCAG 1.3.1). Full sequence:\n${describe(headings)}\n`,
    ).toEqual([]);
  });
}
