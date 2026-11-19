import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {Page} from '@playwright/test';

/**
 * The Landscape's areas (groups that hold at least one non-empty shelf), per
 * pillar in manifest order, read from the canonical source so a test never
 * pins how many there are: the taxonomy adds and merges groups
 * (2026-11-11: thirteen, then fourteen with `plans-by-status`). Mirrors
 * buildAtlasLayout's areas in plugins/lib/plate-layout.js.
 */
export function landscapeAreas(): {pillar: string; areas: string[]}[] {
  const root = join(process.cwd(), 'data', 'landscape-source');
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as {
    categories: {key: string; groups: {key: string}[]; subcategories: string[]}[];
  };
  return manifest.categories.map((category) => {
    const filled = new Set(
      category.subcategories
        .map((file) => JSON.parse(readFileSync(join(root, file), 'utf8')) as {group: string; items: unknown[]})
        .filter((shelf) => shelf.items.length > 0)
        .map((shelf) => shelf.group),
    );
    return {pillar: category.key, areas: category.groups.map((group) => group.key).filter((key) => filled.has(key))};
  });
}

/**
 * Navigate and wait for React hydration before any interaction.
 *
 * WHY: the server-rendered page LOOKS interactive immediately, but until
 * Docusaurus hydrates, a change to a <select> or input fires events no React
 * listener hears — the filter silently never applies. This raced roughly
 * once per four runs on the cost-filter test ("1407 of 1407 shown" forever).
 * The theme stamps html[data-has-hydrated="true"] when listeners are live,
 * so interacting before that stamp is interacting with a mannequin.
 *
 * Use this instead of page.goto() in every test that clicks, types or
 * selects. Read-only assertions may use plain goto().
 */
export async function gotoHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForSelector('html[data-has-hydrated="true"]', {
    state: 'attached',
    timeout: 15_000,
  });
}
