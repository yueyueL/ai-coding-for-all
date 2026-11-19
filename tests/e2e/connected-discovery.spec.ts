import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {wordConfig as words, detail, showWholeCard} from './explore-graph';
import {lensOrder} from '../../src/components/ExploreDiscovery/lens';

const chatgpt = detail('entry:chatgpt');
const courses = chatgpt.groups.find((group) => group.type === 'courses')!;
const waysIn = chatgpt.groups.find((group) => group.type === 'ways-in')!;
const relatedOffers = chatgpt.groups.find((group) => group.type === 'related-offers')!;
// The ChatGPT guide's own data, as plugins/tool-experiences.js wrote it. The
// guide shows its first learning item before any fold; which course leads is
// the catalogue's ranking (plugins/lib/explore-discovery.js), not this spec's.
const toolData = (file: string) => JSON.parse(readFileSync(join(process.cwd(), '.docusaurus', 'tool-experiences', 'default', file), 'utf8'));
const guideModule = (toolData('manifest.json') as Array<{module: string; href: string | null}>).find((entry) => entry.href === '/docs/tools/chat-assistants/chatgpt')?.module;
if (!guideModule) throw new Error('The ChatGPT guide has no built tool-experience data. Build the site before running these tests.');
const guideLead = (toolData(guideModule) as {learning: Array<{label: string}>}).learning[0]!;

for (const [engineName, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430, 1280]) {
    test(`${engineName} ${width}: a curated mixed cloud opens a useful card and retains the next steps`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width < 500, isMobile: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'explore');
        const region = page.getByRole('region', {name: 'Words and areas'});
        await expect(region.getByRole('tab', {name: 'All', exact: true})).toHaveAttribute('aria-selected', 'true');
        const opening = region.locator('#discovery-words [data-discovery-node]');
        // The word file's order, set as a lens: its first word in the middle (2026-11-11).
        await expect(opening).toHaveText(lensOrder(words.featured));
        const sizes = await opening.evaluateAll((elements) => elements.map((element) => ({label: element.textContent!.trim(), size: parseFloat(getComputedStyle(element).fontSize), weight: Number(element.getAttribute('data-weight')), kind: element.getAttribute('data-word-kind')})));
        expect(new Set(sizes.map((word) => word.kind)).size).toBe(4);
        expect(new Set(sizes.map((word) => word.size)).size).toBeGreaterThanOrEqual(3);
        for (const word of sizes) expect(word.weight).toBe(words.prominence?.[word.label] ?? 2);
        await region.locator('[data-discovery-node="organization:openai"]').click();
        await expect(region.locator('[data-discovery-panel] h2:visible')).toHaveText('OpenAI');
        await region.locator('#discovery-words [data-discovery-node="entry:chatgpt"]').click();
        const panel = region.locator('[data-discovery-panel]');
        // The card's sections, under the words since round 3 ("More about …").
        const sections = region.locator('[data-discovery-more]');
        await expect(panel.locator('h2:visible')).toHaveText('ChatGPT');
        if (width < 500) {
          const order = await region.evaluate((element) => ({card: element.querySelector('[data-discovery-panel] [class*="summaryHead"]')!.getBoundingClientRect().top, connections: element.querySelector('#discovery-words')!.getBoundingClientRect().top, sections: element.querySelector('[data-discovery-more]')!.getBoundingClientRect().top}));
          expect(order.card, 'the selected card is before deeper connections on a phone').toBeLessThan(order.connections);
          expect(order.connections, 'and its longer sections follow the words').toBeLessThan(order.sections);
        }
        // Ways in are shown at once on every width, first under the words;
        // the summary says they are there. On a phone the card's other
        // sections wait behind one button, which names them (craft round 1;
        // explore-landing.spec.ts keeps that fold honest).
        await expect(sections.locator('[data-discovery-section="ways-in"]')).toBeVisible();
        await expect(panel.locator('[data-discovery-ways-in]')).toHaveAttribute('href', '#discovery-more-ways-in');
        if (width < 500) {
          await expect(sections.locator('[data-discovery-card-more]')).toContainText(courses.title);
          await showWholeCard(page);
        }
        // Courses for ChatGPT: the first two to read at once, the rest behind one fold.
        const learning = sections.locator('[data-discovery-section="courses"]');
        await expect(learning.getByRole('heading', {level: 3})).toHaveText(courses.title);
        await expect(learning.locator('[data-discovery-related]', {hasText: /Tilburg University Prompt Engineering/}), 'the course ChatGPT\'s guide recommends is listed').toBeAttached();
        for (const id of courses.items.slice(0, 2)) await expect(learning.locator(`[data-discovery-related="${id}"]`)).toBeVisible();
        if (courses.items.length > 2) {
          const later = learning.locator(`[data-discovery-related="${courses.items[2]}"]`);
          await expect(later, 'later courses wait behind one fold').toBeHidden();
          await learning.locator('details > summary').click();
          await expect(later).toBeVisible();
        }
        // Ways in: each with who can apply.
        const ways = sections.locator('[data-discovery-section="ways-in"]');
        await expect(ways.getByRole('heading', {level: 3})).toHaveText(waysIn.title);
        // The first two routes are visible; further routes use their own
        // native fold. Catalogue changes can move the research offer into
        // that tail without making it unreachable.
        for (const id of waysIn.items.slice(0, 2)) await expect(ways.locator(`[data-discovery-related="${id}"]`)).toBeVisible();
        for (const id of waysIn.items.slice(2)) await expect(ways.locator(`[data-discovery-related="${id}"]`)).toBeHidden();
        const researcherId = 'entry:chatgpt-for-academic-researchers';
        expect(waysIn.items).toContain(researcherId);
        const researcher = ways.locator(`[data-discovery-related="${researcherId}"]`);
        if (waysIn.items.indexOf(researcherId) >= 2) {
          await ways.locator(':scope > details > summary').click();
        }
        await expect(researcher).toBeVisible();
        await expect(researcher.locator('xpath=ancestor::li[1]')).toContainText(`Who can apply: ${waysIn.notes!['entry:chatgpt-for-academic-researchers']}`);
        // The API is not a way into the chat app: it is an offer the guide
        // links to, listed with its billing condition and no apply note.
        const offers = sections.locator('[data-discovery-section="related-offers"]');
        await expect(offers.getByRole('heading', {level: 3})).toHaveText(relatedOffers.title);
        await expect(ways.locator('[data-discovery-related="entry:openai-api"]')).toHaveCount(0);
        const api = offers.locator('[data-discovery-related="entry:openai-api"]').locator('xpath=ancestor::li[1]');
        await expect(api).toContainText('normal new accounts require prepaid billing');
        await expect(offers).not.toContainText('before you apply');
        await researcher.click();
        await expect(panel.locator('h2:visible')).toHaveText('ChatGPT for Academic Researchers');
        await region.getByRole('button', {name: 'Go back one discovery', exact: true}).click();
        await expect(panel.locator('h2:visible')).toHaveText('ChatGPT');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      } finally {await context.close(); await browser.close();}
    });
  }
}


for (const [engineName, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 1280]) {
    test(`${engineName} ${width}: a tool guide's tabs reach its learning and access choices`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width < 500, isMobile: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt');
        const guide = page.locator('[data-tool-experience="entry:chatgpt"]');
        const tabs = page.locator('[data-tool-tabs]');
        await expect(tabs.getByRole('link', {name: /^Access\s*\d+$/})).toBeAttached();
        await tabs.getByRole('link', {name: /^Learn/}).click();
        await expect(guide.locator('#tool-learn').getByRole('link', {name: guideLead.label, exact: true}), 'the Learn tab names its first course first').toBeVisible();
        // CHANGED 2026-11-12: the tool pages' tabs answer one question each
        // since the Tools round; 'Try it' is 'Start' (its panel keeps #tool-try).
        await tabs.getByRole('link', {name: /^Start/}).click();
        await expect(guide.locator('#tool-try')).toContainText('Account and setup');
        await tabs.getByRole('link', {name: /^Access/}).click();
        const access = guide.locator('#tool-access');
        await expect(access).toBeVisible();
        const researcher = access.locator('[data-tool-opportunity="entry:chatgpt-for-academic-researchers"]');
        // Who can apply is in view without opening anything (round 3).
        await expect(researcher.locator('[data-tool-who]')).toBeVisible();
        await expect(researcher.locator('[data-tool-who]')).toContainText(/faculty|postdoc/i);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      } finally {await context.close(); await browser.close();}
    });
  }
}

// CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape" 4): a highlighted entry
// is a MARK — a large logo with its whole name, in its shelf's row of marks —
// not a wider tile one row high. What these protected stays: the highlight is
// legible and compact, its name is never cut or spilled, at 200% text too,
// and nothing scrolls sideways.
for (const width of [360, 1440]) {
  test(`Landscape marks: a large logo and a whole name, compact, at ${width}`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape?atlas=map');
    const geometry = await page.locator('details[data-landscape-id="chatgpt"]').evaluate((element) => {
      const summary = element.querySelector('summary')!;
      const logo = summary.querySelector('[data-logo-state]')!.getBoundingClientRect();
      const name = summary.querySelector<HTMLElement>('[data-map-name]')!;
      const box = summary.getBoundingClientRect();
      return {
        logo: logo.width,
        height: box.height,
        width: box.width,
        whole: name.scrollWidth <= name.clientWidth + 1 && name.scrollHeight <= name.clientHeight + 1,
        inside: name.getBoundingClientRect().bottom <= box.bottom + 0.5,
      };
    });
    expect(geometry.logo, 'the mark’s logo is large').toBeGreaterThanOrEqual(40);
    expect(geometry.whole, 'the name is whole').toBe(true);
    expect(geometry.inside, 'the name stays inside its mark').toBe(true);
    expect(geometry.height, 'a mark stays compact').toBeLessThanOrEqual(110);
    // CHANGED 2026-11-11 (whole-site round): on a phone a Featured entry
    // leads its shelf's list as one row of its own (logo, name, who it is
    // for), above two columns of names; it was a quarter of a row of marks.
    // It stays one row high and inside the screen; on a wide screen it is
    // still one name-column.
    expect(geometry.width, 'a mark is not a panel').toBeLessThanOrEqual(width < 500 ? width - 32 : 260);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}

for (const width of [390, 1280]) {
  test(`Landscape names remain inside their tiles with 200% text at ${width}`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape?atlas=map');
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    for (const id of ['github-copilot', 'codecompanion-nvim']) {
      const summary = page.locator(`details[data-landscape-id="${id}"] > summary`);
      // A name past a phone's preview: open its shelf's fold, as a reader would.
      if (!(await summary.isVisible())) {
        await summary.locator('xpath=ancestor::*[@data-map-fold-scope][1]/details[@data-map-fold]/summary').click();
      }
      await summary.scrollIntoViewIfNeeded();
      const geometry = await summary.evaluate((tile) => {
        const name = tile.querySelector<HTMLElement>('[data-map-name]')!;
        const box = tile.getBoundingClientRect(), label = name.getBoundingClientRect();
        return {
          top: label.top, bottom: label.bottom, left: label.left, right: label.right,
          tileTop: box.top, tileBottom: box.bottom, tileLeft: box.left, tileRight: box.right,
          height: box.height,
          whole: name.scrollWidth <= name.clientWidth + 1,
        };
      });
      expect(geometry.height, `${id}: a 44px target`).toBeGreaterThanOrEqual(44);
      expect(geometry.top).toBeGreaterThanOrEqual(geometry.tileTop - 0.5);
      expect(geometry.bottom).toBeLessThanOrEqual(geometry.tileBottom + 0.5);
      expect(geometry.left).toBeGreaterThanOrEqual(geometry.tileLeft - 0.5);
      expect(geometry.right).toBeLessThanOrEqual(geometry.tileRight + 0.5);
      expect(geometry.whole, `${id}: the name is cut at 200%`).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}
