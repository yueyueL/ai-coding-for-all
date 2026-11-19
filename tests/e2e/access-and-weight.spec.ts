// Three things fixed on 2026-08-29 that nothing else in the repo can catch.
//
// All three are runtime behaviour: they are invisible to the schema validators,
// invisible to the build, and each one silently *looked* fine while being
// broken. `npm run check` does not run this file — it runs on pull requests and
// on the Pages deployment — so treat a failure here as a shipped regression
// rather than a flaky browser.

import {test, expect, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The skip link was inert on every page of this site. Docusaurus sets
// tabindex="-1" on the target, focuses it, then REMOVES the attribute, which
// blurs an element that was only focusable because of it — so focus returned
// to <body>, the fragment never moved, and a screen-reader user pressing the
// first control on the page went nowhere. src/theme/SkipToContent keeps the
// attribute. If that swizzle is ever dropped, this fails.
for (const route of ['', 'landscape', 'docs/start-here/glossary']) {
  test(`skip link moves focus into main on /${route}`, async ({page}) => {
    await gotoHydrated(page, route);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const focused = await page.evaluate(
      () => document.activeElement?.tagName ?? 'NONE',
    );
    expect(
      focused,
      'focus must land on <main>; BODY means the skip link did nothing',
    ).toBe('MAIN');
  });
}

// /landscape is ~2,900 tab stops with runs of hundreds carrying no heading.
// The way out is a link that is invisible until focused and names the count.
test('landscape offers a way past the entry list', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  const skip = page.locator('a[href="#atlas-catalogue-end"]');
  await expect(skip).toHaveCount(1);

  // Invisible until focused, then a real target — not a 1px sliver.
  await skip.focus();
  const box = await skip.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(24);
  // "listings" since 2026-10-17 ("entries" is the catalog's word).
  await expect(skip).toContainText(/Skip the [\d,]+ listings below/);

  // A fragment jump moves the viewport; only a focusable target moves the
  // screen reader's cursor with it.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const landed = await page.evaluate(() => document.activeElement?.id ?? '');
  expect(landed).toBe('atlas-catalogue-end');
});

// Docusaurus prefetches the route chunk of every internal link that scrolls
// into view. Several links here point at /landscape, whose chunk is 6.2 MB
// uncompressed, so a reader who never opened the map still paid for it.
// src/clientModules/noViewportPrefetch.ts refuses that. The assertion is on
// what the browser DOWNLOADED, not on how many <link> elements survive in the
// DOM — the runtime removes those once the fetch completes, so counting them
// afterwards measures cleanup and reports a fix that is not there.
test('the homepage does not download the map nobody asked for', async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') {
      scripts.push(request.url());
    }
  });
  await gotoHydrated(page, '');
  await page.waitForTimeout(2500);

  const prefetched = await page.evaluate(
    () => document.querySelectorAll('link[rel="prefetch"]').length,
  );
  expect(prefetched, 'no speculative prefetch links should be inserted').toBe(0);

  // The homepage's own bundle is a handful of files. Before the fix it pulled
  // fifteen, the largest of them the entire landscape route.
  expect(
    scripts.length,
    `homepage requested ${scripts.length} scripts: ${scripts
      .map((url) => url.split('/').pop())
      .join(', ')}`,
  ).toBeLessThanOrEqual(6);
});

// Hover, focus and touch preloading is a different mechanism and must survive:
// a reader who reaches for a link should get its chunk starting before the
// click lands. Killing that too would trade one cost for another.
test('reaching for a link still preloads it', async ({page}) => {
  await gotoHydrated(page, '');
  // The homepage's link to the Landscape, under the index (since 2026-11-11;
  // from 2026-09-23 a map card, earlier 'What exists', and before that
  // 'Explore the map').
  const mapLink = page.getByRole('main').locator('a[data-home-map="landscape"]');
  await mapLink.scrollIntoViewIfNeeded();
  // Wait for the fetch itself rather than for 1.2 seconds and a count: the
  // request either starts or it does not, and this way a busy machine gets
  // the time it needs while a quiet one spends none. The failure also names
  // the thing that did not happen instead of "expected > 0, received 0".
  const preload = page
    .waitForRequest((request) => request.resourceType() === 'script', {timeout: 10_000})
    .catch(() => null);
  await mapLink.hover();
  expect(
    await preload,
    'hovering the map link should start fetching something',
  ).not.toBeNull();
});

// Safari and every iOS browser are WebKit, which does NOT support
// <link rel="prefetch"> — Docusaurus falls back to an XMLHttpRequest there,
// which a DOM guard cannot see. The first version of this fix therefore saved
// nothing for exactly the metered readers it was written for. This runs the
// real engine rather than trusting that the Chromium result generalises.
//
// The suite has no webkit project, so the browser is launched directly here.
test('the map is not prefetched on WebKit either', async ({baseURL}) => {
  test.slow();
  let browser;
  try {
    browser = await webkit.launch();
  } catch (error) {
    // On a contributor's machine, a missing WebKit is a setup gap and a skip is
    // the kind thing to do. In CI it is the opposite: `npx playwright install
    // webkit` exits 0 whether or not the ~45 system libraries WebKit needs are
    // present, and both workflows deliberately skip `--with-deps`, so the only
    // place the gap shows is here at launch. Skipping there would let the
    // pipeline go green having never run the Safari check this test exists to
    // provide — a silence that reads as success.
    if (process.env.CI) {
      throw new Error(
        'WebKit could not launch in CI, so the Safari weight check did not run. ' +
          'Install its system libraries (or add --with-deps) rather than skipping: ' +
          String(error),
      );
    }
    test.skip(true, 'WebKit is not installed — run: npx playwright install webkit');
    return;
  }
  try {
    const page = await browser.newPage();
    const scripts: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'script' || request.resourceType() === 'xhr') {
        scripts.push(request.url());
      }
    });
    // The test's own budget is 90s under test.slow(), so 120s was decoration.
    await page.goto(baseURL!, {waitUntil: 'load', timeout: 60_000});
    await page.waitForTimeout(4000);

    const state = await page.evaluate(() => {
      const client = (window as unknown as {docusaurus?: Record<string, unknown>})
        .docusaurus;
      return {
        supportsLinkPrefetch: document
          .createElement('link')
          .relList.supports('prefetch'),
        prefetchNeutered:
          typeof client?.prefetch === 'function' &&
          (client.prefetch as (u: string) => unknown)('/x') === false,
        preloadIntact: typeof client?.preload === 'function',
      };
    });

    expect(
      state.supportsLinkPrefetch,
      'if WebKit ever supports link prefetch this test is measuring the wrong path',
    ).toBe(false);
    expect(state.prefetchNeutered, 'prefetch must be a no-op on WebKit').toBe(true);
    expect(state.preloadIntact, 'preload must survive so intent still works').toBe(true);
    expect(
      scripts.length,
      `WebKit requested ${scripts.length} scripts/xhr on the homepage`,
    ).toBeLessThanOrEqual(6);
  } finally {
    await browser.close();
  }
});
