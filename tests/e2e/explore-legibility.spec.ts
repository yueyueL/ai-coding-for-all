import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {
  graph, node, connections, nextRing, sectionGroups, RING_ONE, RING_TWO, MATERIAL_GROUPS, KIND_NAMES,
  shownKind, wordText, levelWord, statusWord, explorer, panel, card, word, expectOpen, wordIds, showWholeCard, findBox, found, detail, itemName,
} from './explore-graph';

/**
 * How /explore's words and panels read, for readers who cannot rely on colour,
 * on a mouse or on a wide screen:
 *
 *   - each kind of word has a shape as well as a colour, and the legend (the
 *     filter, since 2026-11-11) draws the same shapes; people and lists are
 *     shown as what they are;
 *   - two words on show with one label say which is which;
 *   - list rows say a level in words and when an item's dates need checking;
 *   - on a touch phone every word, chip, list link and trail step is a full
 *     target, and Shift+Tab never leaves focus under the sticky summary.
 */

const CHATGPT = 'entry:chatgpt';
const open = (id: string) => `explore?node=${encodeURIComponent(id)}`;
const words = (page: Page) => explorer(page).locator('#discovery-words [data-discovery-node]');
const legend = (page: Page) => explorer(page).locator('[data-discovery-legend]');

test('each kind of word has a shape of its own as well as a colour, and the legend draws the same shapes', async ({page}) => {
  await gotoHydrated(page, 'explore');
  // Everything that makes a shape but its size, which follows the word's.
  const marks = (elements: Element[]) => elements.map((element) => {
    const mark = getComputedStyle(element, '::before');
    return {kind: element.getAttribute('data-word-kind')!, shape: [mark.content, mark.clipPath, mark.borderRadius, mark.borderTopStyle, mark.backgroundImage].join(' | ')};
  });
  const cloud = await words(page).evaluateAll(marks);
  const shapes = new Map<string, Set<string>>();
  for (const {kind, shape} of cloud) shapes.set(kind, (shapes.get(kind) ?? new Set()).add(shape));
  expect(shapes.size, 'the opening words show several kinds').toBeGreaterThanOrEqual(3);
  for (const [kind, kindShapes] of shapes) expect([...kindShapes], `every ${kind} word has the same shape`).toHaveLength(1);
  const shapeOf = new Map([...shapes].map(([kind, kindShapes]) => [kind, [...kindShapes][0]!]));
  expect(new Set(shapeOf.values()).size, 'no two kinds share a shape').toBe(shapeOf.size);
  for (const [kind, shape] of shapeOf) expect(shape, `a ${kind} word has a shape drawn before it`).not.toMatch(/^none/);
  for (const entry of await legend(page).locator('span[data-word-kind]').evaluateAll(marks)) {
    if (shapeOf.has(entry.kind)) expect(entry.shape, `the legend's ${entry.kind} entry looks like its words`).toBe(shapeOf.get(entry.kind));
  }
});

test('a person and a list are shown as what they are, not as ideas, and a key names their marks', async ({page}) => {
  const person = Object.values(graph.nodes).find((item) => item.kind === 'person' && shownKind(item.id) === 'person' && !item.logo);
  const list = Object.values(graph.nodes).find((item) => ['category', 'pillar'].includes(item.kind) && shownKind(item.id) === 'list' && !item.logo);
  if (!person || !list) throw new Error('Explore needs a person and a list that are not cloud words.');
  await gotoHydrated(page, 'explore');
  // Find a word draws each match with its kind's mark (2026-11-11: a list
  // under the box, where the cloud showed matches as words).
  for (const item of [person, list]) {
    await findBox(page).fill(item.label);
    await expect(found(page, item.id).locator('[data-word-kind]')).toHaveAttribute('data-word-kind', shownKind(item.id));
    // The filter row names four kinds; the list's own key names the rest.
    const key = page.locator('#discovery-results ~ [data-discovery-key]');
    await expect(key).toBeVisible();
    await expect(key).toContainText(KIND_NAMES[shownKind(item.id)]!.many);
    await expect(key.locator(`[data-word-kind="${shownKind(item.id)}"]`)).toHaveCount(1);
  }
  // Around a word whose lanes hold a person, the lanes' key names the ring.
  const withPerson = Object.keys(graph.nodes).filter((id) => id.startsWith('entry:')).find((id) => laneIds(id).some((other) => shownKind(other) === 'person' && !node(other).logo));
  if (withPerson) {
    await gotoHydrated(page, open(withPerson));
    await expectOpen(page, withPerson);
    await expect(explorer(page).locator('[data-discovery-ring="1"] [data-discovery-key]')).toContainText(KIND_NAMES.person!.many);
  }
});

/** A chosen word's lane words, in the stage's order: its first step, its
 * own groups, then what it borrows (src/components/ExploreDiscovery lanes). */
function laneIds(id: string): string[] {
  const d = detail(id);
  const borrowed = (type: string, fill?: boolean) => type === 'from-maker' || Boolean(fill);
  const ids = [d.first?.id, ...d.groups.filter((group) => !borrowed(group.type, group.fill)).flatMap((group) => group.items), ...d.groups.filter((group) => borrowed(group.type, group.fill)).flatMap((group) => group.items)];
  return [...new Set(ids.filter((other): other is string => Boolean(other) && other !== id && Object.hasOwn(graph.nodes, other!)))];
}

test('two words on show with one label say which is which', async ({page}) => {
  // Around a word, a twin says what it is; the word in the middle keeps its name.
  const centre = Object.keys(graph.nodes).filter((id) => id.startsWith('entry:') || id.startsWith('organization:')).find((id) => {
    const shown = [id, ...laneIds(id)];
    return shown.some((other) => wordText(other, shown, id) !== node(other).label);
  });
  test.skip(!centre, 'No open word shows two words with one label.');
  await gotoHydrated(page, open(centre!));
  await expectOpen(page, centre!);
  const folded = explorer(page).locator('[data-discovery-ring="1"] button[aria-expanded="false"]');
  while (await folded.count()) await folded.first().click();
  const shown = [centre!, ...laneIds(centre!)];
  expect([...await wordIds(words(page))].sort(), 'every lane word is on show').toEqual([...shown].sort());
  // A lane names each item by its own name (Visual Studio Code, where the
  // cloud's word is "VS Code"), with the twin's tag after it.
  const asShown = (id: string) => (id === centre ? wordText(id, shown, centre) : `${itemName(id)}${wordText(id, shown, centre).slice(node(id).label.length)}`);
  for (const id of shown) await expect(word(page, id)).toHaveText(asShown(id));
  // Find a word tells twins apart: each row carries its kind's mark (or its
  // logo) and a fact saying what it is, under its kind's heading.
  const byLabel = new Map<string, string[]>();
  for (const item of Object.values(graph.nodes)) byLabel.set(item.label, [...(byLabel.get(item.label) ?? []), item.id]);
  // Every pair of words that share a label, as before the list (2026-11-12).
  const allTwins = [...byLabel.values()].filter((ids) => ids.length > 1);
  expect(allTwins.length, 'the index has words that share a label').toBeGreaterThan(0);
  for (const twins of allTwins) {
    await findBox(page).fill(node(twins[0]!).label);
    const told = await Promise.all(twins.map(async (id) => {
      const row = found(page, id);
      await expect(row, `${id} is found by its label`).toBeVisible();
      const group = row.locator('xpath=ancestor::*[@role="group"][1]');
      const heading = (await group.locator('[role="presentation"]').innerText()).trim();
      expect(heading, 'under a kind heading').not.toBe('');
      const mark = row.locator('[data-word-kind]');
      return `${heading} ${(await mark.count()) ? await mark.getAttribute('data-word-kind') : 'logo'} ${(await row.locator('[class*="resultFact"]').innerText()).trim()}`;
    }));
    expect(new Set(told).size, `the twins read differently: ${told.join(' / ')}`).toBe(twins.length);
  }
});

test('the Landscape row is an ordinary way on, with the arrow every internal link has', async ({page}) => {
  await gotoHydrated(page, 'explore');
  await findBox(page).fill('cursor');
  const last = page.locator('#discovery-results [role="option"]').last();
  // No count: Find a word's matches (people, organizations, pages) are not
  // the Landscape's rows, so a number here would not be the number there.
  await expect(last).toHaveText('Search the Landscape for “cursor”');
  await expect(last).not.toContainText('↗');
  await expect(last.locator('svg')).toHaveCount(1);
  // A real link under the site's base, so a middle click works too
  // (review 2026-11-12: the row pushed a bare /landscape and opened the 404).
  await expect(last.getByRole('link')).toHaveAttribute('href', '/ai-coding-for-all/landscape?q=cursor');
  await last.click();
  await expect(page).toHaveURL(/\/ai-coding-for-all\/landscape\?q=cursor$/);
  await expect(page.locator('h1')).not.toHaveText(/Page not found/i);
  await expect(page.locator('h1')).toHaveText(/landscape/i);
});

test('the trail\'s steps are in the page\'s font and grow with the reader\'s text, never broken mid-word', async ({page}) => {
  // ROUND 4 (BA9): the trail was 13.6px in the site's font, but "All words"
  // and each step kept the browser's 13.33px Arial for a button, at any text
  // size. Grown with the text, the steps beside Back and Start over had 95px
  // of a 352px column at 200% on a wide screen and broke "GitHub Copilot"
  // mid-word, so the controls go under the trail when it is that squeezed.
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, open('entry:github-copilot'));
  const trail = explorer(page).getByRole('navigation', {name: 'Your discovery trail'});
  const fonts = () => trail.evaluate((nav) => [nav, ...nav.querySelectorAll('button')].map((element) => {
    const style = getComputedStyle(element);
    return `${style.fontSize} ${style.fontFamily}`;
  }));
  const normal = await fonts();
  expect(new Set(normal).size, `${normal.join(' | ')}: one font for the trail and its steps`).toBe(1);
  await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
  const doubled = await fonts();
  expect(new Set(doubled).size).toBe(1);
  expect(parseFloat(doubled[0]!)).toBeCloseTo(2 * parseFloat(normal[0]!), 1);
  const current = trail.locator('[aria-current="location"]');
  await expect(current).toHaveText('GitHub Copilot');
  const lines = await current.evaluate((button) => {
    const style = getComputedStyle(button);
    return Math.round((button.getBoundingClientRect().height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight));
  });
  expect(lines, 'two words, one line: not broken mid-word in a squeezed column').toBe(1);
});

test('list rows say an item\'s level in words, and when its dates need checking', async ({page}) => {
  const visibleRows = (id: string) => sectionGroups(id).flatMap((group) => group.items.slice(0, 2).map((item) => ({group, item})));
  const levelled = Object.keys(graph.nodes).find((id) => visibleRows(id).some(({group, item}) => MATERIAL_GROUPS.has(group.type) && node(item).level));
  const dated = Object.keys(graph.nodes).find((id) => visibleRows(id).some(({item}) => statusWord(item)));
  if (!levelled || !dated) throw new Error('Explore needs a panel listing a levelled item and one listing an item whose dates need checking.');
  for (const id of new Set([levelled, dated])) {
    await gotoHydrated(page, open(id));
    await expectOpen(page, id);
    for (const {group, item} of visibleRows(id)) {
      const row = card(page).locator(`[data-discovery-section="${group.type}"] [data-discovery-related="${item}"]`).first().locator('xpath=ancestor::li[1]');
      const status = statusWord(item);
      if (status) await expect(row.getByText(status, {exact: true}), `${node(item).label} says its dates need checking`).toBeVisible();
      const {level} = node(item);
      if (MATERIAL_GROUPS.has(group.type) && level) {
        await expect(row.getByText(levelWord(level), {exact: true})).toBeVisible();
        await expect(row.getByText(level, {exact: true}), 'not the bare catalogue word').toHaveCount(0);
      }
    }
  }
});

test.describe('on a touch phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, contextOptions: {reducedMotion: 'reduce'}});

  test('every word, chip, list link, fact link and trail step is a full touch target', async ({page}) => {
    await gotoHydrated(page, 'explore');
    await word(page, CHATGPT).tap();
    await expectOpen(page, CHATGPT);
    const targets = explorer(page).locator('[data-discovery-node], [data-discovery-related], [data-discovery-rest], [data-discovery-section="what"] a, nav[aria-label="Your discovery trail"] button');
    const small = await targets.evaluateAll((elements) => elements.flatMap((element) => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && (box.height < 44 || box.width < 24) ? [`${element.textContent?.trim()} (${Math.round(box.width)}×${Math.round(box.height)})`] : [];
    }));
    expect(small, 'a finger gets 44px of height, and never under 24px of width').toEqual([]);
    await findBox(page).fill('cursor');
    for (const option of await page.locator('#discovery-results [role="option"]').all()) {
      expect((await option.boundingBox())!.height, 'each of Find a word\'s rows').toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe('on a narrow screen', () => {
  test.use({viewport: {width: 640, height: 800}, contextOptions: {reducedMotion: 'reduce'}});

  // Re-pinned 2026-11-11: on a phone-width screen the open word's summary
  // (name, sentence, guide, Back) sticks under the navbar; the walk starts at
  // the view's last link and goes up through the sections, the facts and the
  // lanes, and nothing focused may hide under the summary.
  test('Shift+Tab up a long word view never leaves the focused control under the sticky summary', async ({page}) => {
    await gotoHydrated(page, open(CHATGPT));
    await expectOpen(page, CHATGPT);
    await showWholeCard(page);
    await explorer(page).locator('[data-discovery-more] a[href]').last().focus();
    const covered: string[] = [];
    let stuck = false;
    for (let step = 0; step < 160; step += 1) {
      await page.keyboard.press('Shift+Tab');
      const focus = await page.evaluate(() => {
        const element = document.activeElement;
        const head = document.querySelector('[data-discovery-panel] [class*="summaryHead"]');
        if (!element || !head || head.contains(element) || !element.closest('[aria-label="Words and areas"]') || element.matches('input')) return null;
        const bar = head.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const navbar = document.querySelector('.navbar')!.getBoundingClientRect().bottom;
        const sticking = Math.abs(bar.top - navbar) < 2;
        return {name: (element.textContent ?? '').trim().slice(0, 60), sticking, covered: sticking && box.top < bar.bottom - 1 && box.bottom > bar.top + 1};
      });
      if (!focus) break;
      stuck ||= focus.sticking;
      if (focus.covered) covered.push(focus.name);
    }
    expect(stuck, 'the walk passed under the sticky summary').toBe(true);
    expect(covered, 'each focused control scrolls clear of the summary').toEqual([]);
  });
});
