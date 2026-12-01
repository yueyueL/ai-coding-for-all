import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {detail, expectOpen, explorer, graph, panel, placedIn, word, wordIds, openingWords} from './explore-graph';

/**
 * /explore in the browser — one stage, one selection (2026-11-11).
 *
 * The page is one frame with two panes that keep their size: the words on
 * the left (a filter that is also the key, the cloud set as a lens, a
 * two-line peek) and the eighteen areas on the right (two columns of tiles,
 * a line drawn only for the area pointed at, focused or chosen). Choosing a
 * word or an area is one selection, held in the address (?node=<id>; an
 * area is the word topic:<area>; #<area> is still accepted and becomes it):
 * the word moves to the middle of the words with its connections in
 * labelled lanes, and the right pane becomes its card (the map drawn small
 * at its top) or, for an area, its dossier. Back, Forward and Escape step
 * through the selections; the frame does not move. On a phone the answer
 * starts under the navbar: a sticky summary, then the lanes, the facts and
 * "More about …".
 *
 * Without JavaScript every word is a link to its own page and every area a
 * link to its dossier (/explore#<area>, the :target), as before.
 *
 * Under the stage: "More about <word>", the six situations, "How the areas
 * connect" as one fold, the security line and "How we chose".
 *
 * The route also runs through the shared hydration, no-javascript,
 * heading-order, console-clean and 360px-overflow specs (declared in
 * plugins/explore-views/outline.js `e2e`).
 */

const tile = (page: Page, key: string) => page.locator(`[data-field] a[data-node="${key}"]`);
const dossier = (page: Page, key: string) => page.locator(`article[data-dossier="${key}"]`);
const near = (page: Page, key: string) => page.locator(`[data-near-of="${key}"]`);
const stage = (page: Page) => page.locator('#discovery [data-explore]');
const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const nodeParam = (page: Page) => new URL(page.url()).searchParams.get('node');

test.describe('the stage at rest', () => {
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720]] as const) {
    test(`${width}×${height}: every opening word and all eighteen areas are on the first screen, side by side; no area overlaps another or is covered`, async ({page}) => {
      await page.setViewportSize({width, height});
      await gotoHydrated(page, 'explore');
      const words = explorer(page).locator('#discovery-words [data-discovery-node]');
      await expect.poll(() => wordIds(words)).toEqual(openingWords('all'));
      for (const item of await words.all()) await expect(item, 'every opening word is on the first screen').toBeInViewport({ratio: 1});
      const tiles = page.locator('[data-field] a[data-node]');
      await expect(tiles).toHaveCount(18);
      for (const item of await tiles.all()) await expect(item, 'every area is on the first screen').toBeInViewport({ratio: 1});
      const [wordsPane, fieldPane] = [await box(page, '#discovery-words'), await box(page, '[data-field]')];
      expect(fieldPane.x, 'the areas beside the words').toBeGreaterThan(wordsPane.x + wordsPane.width - 1);
      // A name, on one line or two, keeps room above and below it inside
      // its tile (review 2026-11-12: two-line names touched their borders at
      // 1280×720 and 1366×768).
      const room = await tiles.evaluateAll((links) => links.map((link) => {
        const tileBox = link.getBoundingClientRect();
        const name = link.querySelector('[class*="nodeName"]')!.getBoundingClientRect();
        return {name: link.textContent, above: name.top - tileBox.top, below: tileBox.bottom - name.bottom};
      }));
      for (const tileRoom of room) expect(Math.min(tileRoom.above, tileRoom.below), `${tileRoom.name}: room around its name`).toBeGreaterThanOrEqual(5);
      const boxes = await tiles.evaluateAll((links) => links.map((link) => ({name: link.textContent, ...link.getBoundingClientRect().toJSON()})));
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
          expect(apart, `${a.name} and ${b.name} overlap`).toBe(true);
        }
      }
      const covered = await tiles.evaluateAll((links) => links.flatMap((link) => {
        const rect = link.getBoundingClientRect();
        const centre = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return !centre || (!link.contains(centre) && !centre.contains(link)) ? [link.textContent] : [];
      }));
      expect(covered, 'no name is covered').toEqual([]);
      // No line at rest: the thirty lines are drawn one area at a time.
      const shown = await page.locator('[data-field] .map svg path, [data-field] svg path[data-ends]').evaluateAll((paths) => paths.filter((path) => Number(getComputedStyle(path).opacity) > 0.01).length);
      expect(shown, 'no line is drawn at rest').toBe(0);
    });
  }

  test('a cloud, not a list: centred rows, its largest words in the middle rows, six sizes in two weights', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    const words = explorer(page).locator('#discovery-words [data-discovery-node]');
    const items = await words.evaluateAll((elements) => elements.map((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, size: parseFloat(style.fontSize), weight: style.fontWeight};
    }));
    const rows = new Map<number, typeof items>();
    for (const item of [...items].sort((a, b) => a.top + a.bottom - b.top - b.bottom)) {
      const centre = (item.top + item.bottom) / 2;
      const line = [...rows.keys()].find((key) => Math.abs(key - centre) < 10) ?? centre;
      rows.set(line, [...(rows.get(line) ?? []), item]);
    }
    const cloud = await box(page, '#discovery-words');
    for (const row of rows.values()) {
      const left = Math.min(...row.map((item) => item.left)) - cloud.x;
      const right = cloud.x + cloud.width - Math.max(...row.map((item) => item.right));
      expect(Math.abs(left - right), 'each row is centred').toBeLessThan(28);
    }
    const ordered = [...rows.values()];
    const biggest = ordered.map((row) => Math.max(...row.map((item) => item.size)));
    const peak = biggest.indexOf(Math.max(...biggest));
    expect(peak, 'the largest words are not in the first row').toBeGreaterThan(0);
    expect(peak, 'nor in the last').toBeLessThan(ordered.length - 1);
    expect(Math.max(...biggest), 'the top step is about 44px').toBeGreaterThanOrEqual(40);
    expect(Math.min(...items.map((item) => item.size)), 'nothing under 15px').toBeGreaterThanOrEqual(15);
    expect([...new Set(items.map((item) => item.weight))].sort(), 'two weights').toEqual(['400', '600']);
    for (const item of items) if (item.size < 24) expect(item.weight, 'the weight falls with the size').toBe('400');
    // Six steps, counted (review 2026-11-12: the title said six and the
    // opening words drew four, 24 of 30 bold).
    expect(new Set(items.map((item) => item.size)).size, 'six type steps at rest').toBe(6);
    expect(items.filter((item) => item.weight === '600').length, 'bold is the larger half at most').toBeLessThanOrEqual(items.length / 2);
  });

  test('on a phone the opening words keep the steps 15–30px, regular under 24px', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'explore');
    const items = await explorer(page).locator('#discovery-words [data-discovery-node]:visible').evaluateAll((elements) => elements.map((element) => ({size: parseFloat(getComputedStyle(element).fontSize), weight: getComputedStyle(element).fontWeight})));
    expect(Math.max(...items.map((item) => item.size))).toBeLessThanOrEqual(30);
    expect(Math.min(...items.map((item) => item.size))).toBeGreaterThanOrEqual(15);
    expect(new Set(items.map((item) => item.size)).size, 'several steps on a phone too').toBeGreaterThanOrEqual(4);
    expect([...new Set(items.map((item) => item.weight))].sort(), 'two weights').toEqual(['400', '600']);
    for (const item of items) if (item.size < 24) expect(item.weight, `${item.size}px is regular`).toBe('400');
  });

  test('the filter is the legend: All, Tools, Ideas, Things to do, Organizations; switching never moves the page', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    const filter = explorer(page).getByRole('tablist', {name: 'Kinds of word'});
    await expect(filter).toHaveAttribute('data-discovery-legend', '');
    await expect(filter.getByRole('tab')).toHaveText(['All', 'Tools', 'Ideas', 'Things to do', 'Organizations']);
    for (const kind of ['tool', 'idea', 'goal', 'organization']) {
      const mark = filter.locator(`[role="tab"] [data-word-kind="${kind}"]`);
      await expect(mark, `the ${kind} filter carries its mark`).toHaveCount(1);
      expect(await mark.evaluate((element) => getComputedStyle(element, '::before').content)).not.toBe('none');
    }
    await expect(explorer(page).locator('[data-discovery-organizations]:visible'), 'no separate organizations fold').toHaveCount(0);
    const before = {stage: await box(page, '#discovery [data-explore]'), words: await box(page, '#discovery-words'), field: await box(page, '[data-field]')};
    for (const name of ['Tools', 'Ideas', 'Things to do', 'Organizations', 'All']) {
      await filter.getByRole('tab', {name, exact: true}).click();
      expect({stage: await box(page, '#discovery [data-explore]'), words: await box(page, '#discovery-words'), field: await box(page, '[data-field]')}, `${name}: the panes keep their size`).toEqual(before);
    }
  });

  test("pointing at a word keeps its neighbours bright, quiets the rest, lights its areas and says what it is in a two-line peek that holds its room", async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    const peek = explorer(page).locator('[data-discovery-peek]');
    const rest = await peek.boundingBox();
    const python = word(page, 'term:python');
    await python.hover();
    await expect(explorer(page).locator('[data-discovery-peek="term:python"]')).toContainText('Python');
    await expect(peek).toContainText('Related to Programming foundations');
    expect(await peek.boundingBox(), 'the peek keeps its room').toEqual(rest);
    const quiet = await explorer(page).locator('#discovery-words [data-discovery-node]').evaluateAll((elements) => elements.filter((element) => Number(getComputedStyle(element).opacity) < 0.9).map((element) => element.getAttribute('data-discovery-node')));
    expect(quiet.length, 'the rest go quiet').toBeGreaterThan(0);
    expect(quiet, 'the word itself stays bright').not.toContain('term:python');
    await expect(tile(page, 'programming-foundations')).toHaveCSS('border-top-color', await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = getComputedStyle(document.querySelector('[data-field]')!).getPropertyValue('--field-near-ring');
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }));
    await page.mouse.move(2, 2);
    await expect.poll(() => explorer(page).locator('#discovery-words [data-discovery-node]').evaluateAll((elements) => elements.filter((element) => Number(getComputedStyle(element).opacity) < 0.9).length)).toBe(0);
    // A word several guides list says so, way by way.
    await word(page, 'term:hallucination').hover();
    await expect(peek).toContainText('In the guides to Coding with AI, RAG & retrieval and Evaluation & benchmarks; related to How LLMs work');
  });

  test('the other way: pointing at an area quiets the words it does not hold and draws its own lines', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    await tile(page, 'programming-foundations').hover();
    const bright = () => explorer(page).locator('#discovery-words [data-discovery-node]').evaluateAll((elements) => elements.filter((element) => Number(getComputedStyle(element).opacity) > 0.9).map((element) => element.getAttribute('data-discovery-node')));
    await expect.poll(async () => (await bright()).every((id) => placedIn(id!).includes('programming-foundations')), 'only its words stay bright').toBe(true);
    expect((await bright()).length, 'Python, CS50, freeCodeCamp…').toBeGreaterThan(2);
    const lit = page.locator('[data-field] .map svg path[data-ends~="programming-foundations"], [data-field] svg path[data-ends~="programming-foundations"]').first();
    await expect.poll(() => lit.evaluate((element) => Number(getComputedStyle(element).opacity))).toBe(1);
  });

  test('the map reads in the registry order, marks where "I have never written code" begins, and "How the areas connect" is one fold under the stage', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    const order = await page.locator('[data-field] a[data-node]').evaluateAll((links) => links.map((link) => link.getAttribute('data-node')));
    expect(order.slice(0, 4), 'Build with AI first, in its own order').toEqual(['ai-assisted-coding', 'ai-agents', 'mcp-and-tools', 'rag-and-data']);
    const marked = await page.locator('[data-field] a[data-begin]').evaluateAll((links) => links.map((link) => link.getAttribute('data-node')));
    expect(marked.sort(), "the first door's own areas").toEqual(['ai-assisted-coding', 'programming-foundations', 'prompt-engineering']);
    await expect(page.locator('#field-begin')).toContainText('I have never written code');
    await expect(page.locator('#field-begin a')).toHaveAttribute('href', /#never-coded$/);
    for (const key of marked) await expect(tile(page, key!)).toHaveAttribute('aria-describedby', 'field-begin');
    const fold = page.locator('details#how-the-areas-connect');
    await expect(fold).toHaveJSProperty('open', false);
    expect((await fold.boundingBox())!.y, 'under the stage').toBeGreaterThan((await box(page, '#discovery [data-explore]')).y);
    await fold.locator(':scope > summary').click();
    const items = fold.locator('li');
    expect(await items.count(), 'every pair the guides explain together').toBeGreaterThanOrEqual(22);
    await expect(items.first().getByRole('link').first()).toHaveAttribute('href', /\/explore\/[^?#]+$/);
  });
});

test.describe('one selection', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('choosing an area makes it the selection: its dossier is the card, its word in the middle, its lines lit; nothing moves; Escape steps back', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const frame = {stage: await box(page, '#discovery [data-explore]'), words: await box(page, '#discovery-words')};
    const y = await page.evaluate(() => scrollY);
    await tile(page, 'rag-and-data').click();
    await expect.poll(() => nodeParam(page)).toBe('topic:rag-and-data');
    await expectOpen(page, 'topic:rag-and-data');
    await expect(dossier(page, 'rag-and-data')).toBeVisible();
    await expect(page.locator('article[data-dossier]:visible')).toHaveCount(1);
    await expect(explorer(page).locator('[data-discovery-center]')).toHaveAttribute('data-discovery-node', 'topic:rag-and-data');
    await expect(dossier(page, 'rag-and-data').getByRole('link', {name: /^Open the RAG & retrieval guide/})).toHaveAttribute('href', /\/explore\/rag-and-data$/);
    expect(await page.evaluate(() => scrollY), 'the page does not jump').toBe(y);
    expect({stage: await box(page, '#discovery [data-explore]'), words: await box(page, '#discovery-words')}, 'the frame keeps its size').toEqual(frame);
    // Its lines and neighbours, on the map drawn small at the card's top.
    const sentences = near(page, 'rag-and-data').locator('[data-rel]');
    expect(await sentences.count(), 'RAG connects to several areas').toBeGreaterThanOrEqual(2);
    const lit = page.locator('[data-field] svg:visible path[data-ends~="rag-and-data"]');
    await expect(lit).toHaveCount(await sentences.count());
    for (const path of await lit.all()) await expect.poll(() => path.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
    await page.keyboard.press('Escape');
    await expect.poll(() => nodeParam(page)).toBeNull();
    await expect(page.locator('article[data-dossier]:visible')).toHaveCount(0);
    await expect(page.locator('[data-field] a[data-node]')).toHaveCount(18);
  });

  test('from the keyboard: a tile shows a 2px ring; Enter makes its area the selection with focus on the word in the middle; Tab reaches its guide; Escape steps back', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const agents = tile(page, 'ai-agents');
    await agents.focus();
    const ring = await agents.evaluate((element) => ({style: getComputedStyle(element).outlineStyle, width: parseFloat(getComputedStyle(element).outlineWidth)}));
    expect(ring.style, 'a focus ring').not.toBe('none');
    expect(ring.width, 'a 2px focus ring').toBeGreaterThanOrEqual(2);
    await page.keyboard.press('Enter');
    await expect.poll(() => nodeParam(page)).toBe('topic:ai-agents');
    await expect(explorer(page).locator('[data-discovery-center]'), 'focus on the word in the middle').toBeFocused();
    const guide = dossier(page, 'ai-agents').getByRole('link', {name: /^Open the AI agents guide/});
    let reached = false;
    for (let step = 0; step < 40 && !reached; step += 1) {
      await page.keyboard.press('Tab');
      reached = await guide.evaluate((element) => element === document.activeElement);
    }
    expect(reached, 'Tab reaches the card\'s guide link').toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => nodeParam(page)).toBeNull();
    await expect(page.locator('#discovery-words-heading'), 'focus returns to the words').toBeFocused();
  });

  test('choosing an area is one step in the history: Back returns to the page as it was', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const before = await page.evaluate(() => history.length);
    await tile(page, 'ai-agents').click();
    await expect.poll(() => nodeParam(page)).toBe('topic:ai-agents');
    expect(await page.evaluate(() => history.length), 'one entry, not a hash and then a choice').toBe(before + 1);
    expect(new URL(page.url()).hash).toBe('');
    await page.goBack();
    await expect.poll(() => nodeParam(page)).toBeNull();
    expect(new URL(page.url()).pathname).toMatch(/\/explore$/);
    expect(new URL(page.url()).hash).toBe('');
  });

  test('one "Do this first" per area: the lanes name the activity the dossier names, a page or a section of one', async ({page}) => {
    // ai-agents: a tutorial page; coding-with-a-disability: a section of a collection page.
    for (const area of ['ai-agents', 'coding-with-a-disability']) {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(`topic:${area}`)}`);
      await expectOpen(page, `topic:${area}`);
      const named = dossier(page, area).locator('dt', {hasText: /^Do this first$/}).locator('xpath=following-sibling::dd[1]').locator('a').first();
      const inLane = explorer(page).locator('[data-discovery-ring="1"] [data-lane="site"] a[data-discovery-node]').first();
      await expect(explorer(page).locator('[data-lane="site"] [class*="laneCaption"]')).toContainText('do this first');
      await expect(inLane).toHaveText((await named.innerText()).trim());
      // A page the cloud holds opens as a word here; a section of a page is
      // a plain link to it. Either way, the dossier's own address.
      const id = (await inLane.getAttribute('data-discovery-node'))!;
      const address = id.startsWith('first:') ? id.slice('first:'.length) : graph.nodes[id]!.href!;
      const href = (await named.getAttribute('href'))!;
      expect(href.endsWith(address), `${area}: one address, ${href} and ${address}`).toBe(true);
    }
  });

  test('what the fixed pane cannot show is announced at its foot, and a press brings it into view', async ({page}) => {
    await gotoHydrated(page, 'explore?node=entry%3Achatgpt');
    await expectOpen(page, 'entry:chatgpt');
    const cue = explorer(page).locator('[data-discovery-below]');
    await expect(cue).toBeVisible();
    await expect(cue).toHaveText(/^\d+ more groups? below$/);
    const before = Number(await cue.getAttribute('data-discovery-below'));
    // The open word's own sentence is its card's; the peek does not repeat it.
    await expect(explorer(page).locator('[data-discovery-center]')).toBeFocused();
    await expect(explorer(page).locator('[data-discovery-peek]')).toHaveAttribute('data-discovery-peek', '');
    await cue.click();
    await expect(explorer(page).locator('[data-discovery-ring="1"] a[data-discovery-node]:focus'), 'focus moves into what was below').toHaveCount(1);
    await expect.poll(async () => ((await cue.count()) ? Number(await cue.getAttribute('data-discovery-below')) : 0)).toBeLessThan(before);
  });

  test('the card\'s map opens the areas with the selection lit; a connected area walks to it', async ({page}) => {
    await gotoHydrated(page, 'explore?node=topic%3Aai-agents');
    await expectOpen(page, 'topic:ai-agents');
    await page.getByRole('button', {name: /^Show AI agents among the 18 areas$/}).click();
    await expect(tile(page, 'ai-agents')).toHaveAttribute('aria-current', 'true');
    await expect(tile(page, 'ai-agents')).toBeInViewport();
    await page.locator('[data-field]').getByRole('button', {name: 'AI agents', exact: true}).click();
    await expect(dossier(page, 'ai-agents')).toBeVisible();
    await near(page, 'ai-agents').locator('a[data-go="rag-and-data"]').click();
    await expect.poll(() => nodeParam(page)).toBe('topic:rag-and-data');
    await expectOpen(page, 'topic:rag-and-data');
    await page.goBack();
    await expectOpen(page, 'topic:ai-agents');
  });

  test("arriving at an area's address chooses it, as the address ?node=topic:<area>", async ({page}) => {
    await gotoHydrated(page, 'explore#mcp-and-tools');
    await expect.poll(() => nodeParam(page)).toBe('topic:mcp-and-tools');
    await expectOpen(page, 'topic:mcp-and-tools');
    await expect(dossier(page, 'mcp-and-tools')).toBeInViewport();
  });

  test('opening a word lights its areas on the card\'s map and names them; "On the map" chooses an area', async ({page}) => {
    await gotoHydrated(page, 'explore');
    await word(page, 'entry:chatgpt').click();
    await expectOpen(page, 'entry:chatgpt');
    const onMap = panel(page).locator('[data-discovery-on-map] a');
    await expect(onMap).toHaveText(['Coding with AI', 'AI agents', 'Prompt engineering']);
    await expect(panel(page).locator('[data-discovery-on-map]')).toContainText('Part of');
    await expect(panel(page).locator('[data-discovery-on-map]')).toContainText('Also in');
    await expect(panel(page).locator('[data-thumb-node][data-lit]')).toHaveCount(3);
    await expect(panel(page)).toContainText('On the map: Coding with AI, AI agents and Prompt engineering');
    await onMap.first().click();
    await expectOpen(page, 'topic:ai-assisted-coding');
    await expect(dossier(page, 'ai-assisted-coding')).toBeVisible();
    await page.goBack();
    await expectOpen(page, 'entry:chatgpt');
  });

  test("a word's connections sit in labelled lanes, each with how it relates; the first opens in the middle in turn", async ({page}) => {
    await gotoHydrated(page, 'explore?node=entry%3Achatgpt');
    await expectOpen(page, 'entry:chatgpt');
    const lanes = explorer(page).locator('[data-discovery-ring="1"] [data-lane]');
    const names = await lanes.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-lane')));
    const order = ['tool', 'idea', 'organization', 'learning', 'opportunity', 'site', 'person'];
    expect(names, 'lanes in one order').toEqual([...names].sort((a, b) => order.indexOf(a!) - order.indexOf(b!)));
    expect(names).toEqual(expect.arrayContaining(['tool', 'idea', 'organization', 'learning', 'opportunity']));
    const labels: Record<string, string> = {tool: 'Tools', idea: 'Ideas', organization: 'Organizations', learning: 'Learning', opportunity: 'Opportunities', site: 'On this site', person: 'People'};
    for (const lane of await lanes.all()) {
      const key = (await lane.getAttribute('data-lane'))!;
      await expect(lane.locator('[class*="laneName"]')).toHaveText(labels[key]!);
      expect((await lane.locator('[class*="laneCaption"]').innerText()).trim().length, `${key}: a relation caption`).toBeGreaterThan(2);
    }
    await expect(lanes.filter({has: page.locator('[data-discovery-node="organization:openai"]')}), 'its maker sits under Organizations').toHaveAttribute('data-lane', 'organization');
    const first = lanes.first().locator('[data-discovery-node]').first();
    const id = (await first.getAttribute('data-discovery-node'))!;
    await first.click();
    await expectOpen(page, id);
    await expect(explorer(page).locator('[data-discovery-center]')).toHaveAttribute('data-discovery-node', id);
  });

  test('Find a word lists matches by kind under the box, arrow keys and Enter choose one, and the last row opens the Landscape; the words stay put', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const before = await wordIds(explorer(page).locator('#discovery-words [data-discovery-node]'));
    await page.keyboard.press('/');
    const input = page.getByRole('combobox', {name: 'Find a word', exact: true});
    await expect(input).toBeFocused();
    await page.keyboard.type('cursor');
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    const groups = list.getByRole('group');
    expect(await groups.count()).toBeGreaterThanOrEqual(2);
    for (const group of await groups.all()) expect(await group.getByRole('option').count(), 'at most five a kind').toBeLessThanOrEqual(5);
    await expect(list.getByRole('option').last(), 'no count the Landscape would not show').toHaveText('Search the Landscape for “cursor”');
    expect(await wordIds(explorer(page).locator('#discovery-words [data-discovery-node]')), 'the cloud stays where it is').toEqual(before);
    await page.keyboard.press('ArrowDown');
    await expect(input).toHaveAttribute('aria-activedescendant', 'discovery-option-0');
    const chosen = (await list.getByRole('option').first().getAttribute('data-discovery-result'))!;
    await page.keyboard.press('Enter');
    await expectOpen(page, chosen);
    await input.fill('cursor');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/ai-coding-for-all\/landscape\?q=cursor$/);
    await expect(page.locator('h1')).not.toHaveText(/Page not found/i);
  });
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

  test('the words start on the first screen; the areas follow as a two-column grid of short tiles, then the situations', async ({page}) => {
    await gotoHydrated(page, 'explore');
    await expect(explorer(page).locator('#discovery-words [data-discovery-node]:visible').first(), 'the first words are on the first screen').toBeInViewport();
    // Every kind wholly in sight, not one pixel of it (review 2026-11-12: a
    // sideways scroll showed only the diamond of "Organizations").
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({width, height: 844});
      for (const tab of await explorer(page).getByRole('tablist', {name: 'Kinds of word'}).getByRole('tab').all()) await expect(tab, `${width}: ${await tab.textContent()} in sight`).toBeInViewport({ratio: 1});
    }
    await page.setViewportSize({width: 390, height: 844});
    const tiles = page.locator('[data-field] a[data-node]');
    await expect(tiles).toHaveCount(18);
    const boxes = await tiles.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().toJSON()));
    expect(new Set(boxes.map((rect) => Math.round(rect.x))).size, 'two columns').toBe(2);
    for (const rect of boxes) expect(rect.height, 'a short tile, a full touch target').toBeGreaterThanOrEqual(44);
    expect(Math.max(...boxes.map((rect) => rect.bottom)) - Math.min(...boxes.map((rect) => rect.top)), 'the grid is compact').toBeLessThan(900);
    await expect(explorer(page).locator('[data-discovery-peek]')).toBeHidden();
    const order = await page.evaluate(() => ['#discovery-words', '[data-field]', '#start-from-where-you-are'].map((selector) => document.querySelector(selector)!.getBoundingClientRect().top));
    expect(order, 'the words, then the areas, then the situations').toEqual([...order].sort((a, b) => a - b));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("after a tap the answer starts under the navbar: a sticky summary (name, sentence, its guide), then the lanes, the facts and More about", async ({page}) => {
    await gotoHydrated(page, 'explore');
    await word(page, 'entry:chatgpt').tap();
    await expectOpen(page, 'entry:chatgpt');
    const navbar = await page.evaluate(() => document.querySelector('.navbar')!.getBoundingClientRect().bottom);
    const head = panel(page).locator('[class*="summaryHead"]');
    await expect.poll(async () => Math.round((await head.boundingBox())!.y - navbar)).toBeLessThanOrEqual(1);
    await expect(head.getByRole('heading', {level: 2, name: 'ChatGPT', exact: true})).toBeInViewport();
    await expect(head.locator('[data-discovery-page]')).toBeInViewport();
    await expect(head.getByRole('button', {name: 'Go back one discovery'})).toBeVisible();
    const tops = await page.evaluate(() => ['[class*="summaryHead"]', '[data-discovery-ring="1"]', '[data-discovery-section="what"]', '[data-discovery-more]'].map((selector) => document.querySelector(selector)!.getBoundingClientRect().top));
    expect(tops, 'summary, lanes, facts, More about').toEqual([...tops].sort((a, b) => a - b));
    // Reading on, the summary stays under the navbar, opaque.
    await page.evaluate(() => scrollBy(0, 1400));
    await expect.poll(async () => Math.round((await head.boundingBox())!.y - navbar)).toBeLessThanOrEqual(1);
    expect(await head.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    await head.getByRole('button', {name: 'Go back one discovery'}).tap();
    await expect.poll(() => nodeParam(page)).toBeNull();
  });

  test("a word's More about shows its ways in first; the rest waits behind one button that names it", async ({page}) => {
    await gotoHydrated(page, 'explore?node=entry%3Achatgpt');
    await expectOpen(page, 'entry:chatgpt');
    await expect(panel(page).locator('[data-discovery-ways-in]')).toContainText('each with its own eligibility');
    const more = explorer(page).locator('[data-discovery-more]');
    await expect(more.getByRole('heading', {level: 2})).toHaveText('More about ChatGPT');
    await expect(more.locator('[data-discovery-section]').first()).toHaveAttribute('data-discovery-section', 'ways-in');
    await expect(more.locator('[data-discovery-section="similar"]')).toBeHidden();
    const fold = more.getByRole('button', {name: /^Show \d+ more/});
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await expect(fold).toContainText('Similar tools');
    await fold.tap();
    await expect(more.getByRole('button', {name: /^Show fewer/})).toHaveAttribute('aria-expanded', 'true');
    await expect(more.locator('[data-discovery-section="similar"]')).toBeVisible();
  });

  test('a tapped area answers the same way, with Back beside its name', async ({page}) => {
    await gotoHydrated(page, 'explore');
    await tile(page, 'ai-agents').tap();
    await expectOpen(page, 'topic:ai-agents');
    const head = dossier(page, 'ai-agents').locator('[data-dossier-head]');
    await expect(head).toBeInViewport();
    const back = head.getByRole('button', {name: 'Go back one discovery'});
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await back.tap();
    await expect.poll(() => nodeParam(page)).toBeNull();
  });

  // Added 2026-11-19. A phone's summary cut the sentence that answers the
  // word just tapped: an area's to one line of four, mid-word ("AI set up to
  // take several steps on its own toward a go…"), a word's to two of three,
  // and for an area the whole sentence was nowhere else on the screen. It
  // shows whole where the summary rests, folds to two lines once the summary
  // follows the reader, and nothing under the summary moves when it folds.
  for (const [name, node, line] of [
    ['an area', 'topic:ai-agents', 'article[data-dossier="ai-agents"] [data-dossier-meaning]'],
    ['a word', 'entry:chatgpt', '[data-summary-line]'],
  ] as const) {
    test(`${name}'s sentence shows whole where the summary rests, and folds without moving the page once it follows`, async ({page}) => {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(node)}`);
      await expectOpen(page, node);
      const sentence = page.locator(line);
      await expect(sentence).toBeVisible();
      const lines = () => sentence.evaluate((element) => Math.round(element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)));
      const whole = await sentence.evaluate((element) => ({cut: element.scrollHeight > element.clientHeight + 1, text: (element.textContent ?? '').trim()}));
      expect(whole.cut, 'no line of the sentence is cut').toBe(false);
      expect(whole.text).toMatch(/[.!?]$/);
      const full = await lines();
      expect(full, 'the sentence takes the lines it needs on a 390px phone').toBeGreaterThanOrEqual(3);
      await expect(stage(page)).not.toHaveAttribute('data-summary-folded', '');

      // The lanes under the summary: where they are on the page, not on screen.
      const place = () => page.locator('#discovery-words').evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
      const before = await place();
      await page.evaluate(() => window.scrollBy(0, 700));
      await expect(stage(page)).toHaveAttribute('data-summary-folded', '');
      await expect.poll(lines, {message: 'two lines while the summary follows'}).toBeLessThanOrEqual(2);
      expect(Math.abs((await place()) - before), 'what is under the summary stays where it was').toBeLessThanOrEqual(1);
      const head = page.locator('[data-summary-head], [data-dossier-head]').filter({visible: true});
      const navbar = await page.evaluate(() => document.querySelector('.navbar')!.getBoundingClientRect().bottom);
      expect(Math.abs((await head.boundingBox())!.y - navbar), 'the folded summary holds under the navbar').toBeLessThanOrEqual(1);

      // Back at its own place, the sentence is whole again.
      await page.evaluate(() => window.scrollBy(0, -700));
      await expect(stage(page)).not.toHaveAttribute('data-summary-folded', '');
      await expect.poll(lines).toBe(full);
      expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({viewport: {width: 1440, height: 900}, javaScriptEnabled: false});

  test("an area's link on the map is its dossier's address: choosing it shows the dossier and its connections, which open its guide", async ({page}) => {
    await page.goto('explore', {waitUntil: 'domcontentloaded'});
    await expect(page.locator('article[data-dossier]:visible')).toHaveCount(0);
    for (const href of await page.locator('a[data-node]').evaluateAll((els) => els.map((el) => el.getAttribute('href')!))) {
      expect(href).toMatch(/^#[a-z-]+$/);
      await expect(page.locator(`article[id="${href.slice(1)}"]`)).toBeAttached();
    }
    await tile(page, 'mcp-and-tools').click();
    await expect(page).toHaveURL(/#mcp-and-tools$/);
    await expect(dossier(page, 'mcp-and-tools')).toBeVisible();
    await expect(near(page, 'mcp-and-tools')).toBeVisible();
    await expect(page.locator('article[data-dossier]:visible')).toHaveCount(1);
    await dossier(page, 'mcp-and-tools').getByRole('link', {name: /^Open the MCP & tool integration guide/}).click();
    await expect(page).toHaveURL(/\/explore\/mcp-and-tools$/);
  });

  test('the six situations keep their names and addresses', async ({page}) => {
    await page.goto('explore', {waitUntil: 'domcontentloaded'});
    const headings = page.locator('section[aria-labelledby="start-from-where-you-are"] h3');
    await expect(headings).toHaveCount(6);
    await expect(page.locator('h3#never-coded')).toHaveText('I have never written code');
    await expect(page.locator('#field-begin a')).toHaveAttribute('href', '#never-coded');
    for (const id of ['never-coded', 'new-to-ai', 'no-money', 'one-hour', 'ways-in', 'people']) await expect(page.locator(`h3[id="${id}"]`)).toBeAttached();
  });

  test("an area's words open their own Hub pages", async ({page}) => {
    await page.goto('explore#rag-and-data', {waitUntil: 'domcontentloaded'});
    const id = 'term:rag-retrieval-augmented-generation';
    const link = dossier(page, 'rag-and-data').locator(`a[data-word="${id}"]`);
    await expect(link).toBeVisible();
    const own = graph.nodes[id]!.href!;
    expect((await link.getAttribute('href'))!.endsWith(own), `${own}: the word's own page`).toBe(true);
  });

  test('the zone of the two areas for disabled developers is called "Accessibility", so "access" means one thing here', async ({page}) => {
    await page.goto('explore', {waitUntil: 'domcontentloaded'});
    const zone = page.locator('section[aria-labelledby^="zone-"]', {has: page.locator('a[data-node="coding-with-a-disability"]')});
    await expect(zone.locator('h3')).toHaveText('Accessibility');
    await expect(zone.locator('a[data-node="building-accessible-software"]')).toBeAttached();
    await page.goto('explore/coding-with-a-disability', {waitUntil: 'domcontentloaded'});
    await expect(page.locator('main header p', {hasText: 'Explore the field'})).toHaveText(/^Explore the field · Accessibility$/);
  });
});

test.describe('six situations', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('the six situations are one compact reference: side by side, ruled not boxed, each with its links and its areas as places on the map', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const doors = page.locator('section[aria-labelledby="start-from-where-you-are"] article');
    await expect(doors).toHaveCount(6);
    expect(await doors.first().evaluate((el) => getComputedStyle(el).borderLeftStyle), 'a row, not a box').toBe('none');
    const tops = await doors.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size, 'two rows of three').toBe(2);
    await expect(page.locator('article', {has: page.locator('h3#ways-in')}).getByRole('link', {name: /opportunities on the Landscape/})).toBeVisible();
    const never = page.locator('article', {has: page.locator('h3#never-coded')});
    const areas = never.locator('a[href^="#"]');
    expect(await areas.evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(['#programming-foundations', '#ai-assisted-coding', '#prompt-engineering']);
    // An area there chooses it on the stage.
    await areas.first().click();
    await expect.poll(() => nodeParam(page)).toBe('topic:programming-foundations');
    await expectOpen(page, 'topic:programming-foundations');
  });
});

test.describe('a word open at 1440px', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('the card beside the words: its guide on the first screen; its longer sections under the stage in two columns', async ({page}) => {
    for (const id of ['entry:chatgpt', 'entry:github-copilot']) {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(id)}`);
      await expectOpen(page, id);
      const guide = panel(page).locator('[data-discovery-page]');
      await expect(guide, `${id}: its guide is on the first screen`).toBeInViewport();
      const more = explorer(page).locator('[data-discovery-more]');
      const [stageBox, sections] = [await box(page, '#discovery [data-explore]'), (await more.boundingBox())!];
      expect(sections.y, 'the sections follow the stage').toBeGreaterThan(stageBox.y + stageBox.height - 1);
      const columns = await more.locator('[data-discovery-section]').evaluateAll((elements) => new Set(elements.map((element) => Math.round(element.getBoundingClientRect().left))).size);
      expect(columns, 'two columns at 1440').toBe(2);
    }
  });

  test('an opportunity says who can apply, an editors\' pick its reason, and an organization\'s ways in who can apply to each', async ({page}) => {
    const pack = 'entry:github-student-developer-pack';
    const {who, pick} = detail(pack);
    expect(who, 'the Student Developer Pack\'s card carries who can apply (explore-discovery.js, through its detail chunk)').toBeTruthy();
    expect(pick?.recommendedFor, 'and its editors\' reason').toBeTruthy();
    expect(graph.nodes[pack], 'neither is in the route\'s index').not.toHaveProperty('who');
    await gotoHydrated(page, `explore?node=${encodeURIComponent(pack)}`);
    await expectOpen(page, pack);
    const summary = panel(page);
    // CHANGED round 3 refinement: the few words, then the record's own
    // words in full (the Navigator's "Who can apply" and its sentence).
    const term = summary.locator('[data-discovery-section="what"] dt', {hasText: /^Who can apply$/});
    const answer = term.locator('xpath=following-sibling::dd[1]');
    await expect(answer.locator('[data-discovery-who-few]')).toHaveText(who!);
    await expect(answer.locator('[data-discovery-who-record]')).toHaveText(detail(pack).whoRecord!);
    const picked = summary.locator('[data-discovery-pick]');
    // CHANGED 2026-10-31 (terms round): the kicker is "Featured" (it said
    // "Our editors’ pick"), the site's one word for an editorial highlight.
    await expect(picked.locator('[class*="pickKicker"]')).toContainText(/^Featured/);
    await expect(picked).not.toContainText(/editors’ pick/i);
    await expect(picked).toContainText(`Recommended for: ${pick!.recommendedFor}`);
    await expect(picked.getByRole('link', {name: 'How we choose'})).toHaveAttribute('href', /\/docs\/start-here\/how-we-verify#larger-tiles-our-picks$/);
    await expect(picked, 'a pick is never called the best').not.toContainText(/\bbest\b|\btop\b|easiest/i);
    // The day it was judged, when its record carries one, as every date reads.
    if (pick!.reviewed) await expect(picked.locator('time')).toHaveAttribute('datetime', pick!.reviewed);
    await expect(picked.locator('[data-discovery-pick-where]'), "an opportunity's pick leaves who can apply to the facts above it").toHaveCount(0);
    // A word that is not a pick says nothing of the kind.
    const notPick = Object.keys(graph.nodes).find((id) => id.startsWith('entry:') && graph.nodes[id]!.kind === 'opportunity' && !detail(id).pick && detail(id).who);
    if (notPick) {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(notPick)}`);
      await expectOpen(page, notPick);
      await expect(panel(page).locator('[data-discovery-pick]')).toHaveCount(0);
    }
    const github = 'organization:github';
    const ways = detail(github).groups.find((group) => group.type === 'ways-in');
    // A list keeps the maps' one line; for the Pack, its group alone.
    expect(ways?.notes?.[pack], 'GitHub\'s ways in say who can apply to the Pack').toBe(who);
    await gotoHydrated(page, `explore?node=${encodeURIComponent(github)}`);
    await expectOpen(page, github);
    const row = explorer(page).locator(`[data-discovery-more] [data-discovery-section="ways-in"] [data-discovery-related="${pack}"]`).locator('xpath=ancestor::li[1]');
    await expect(row).toContainText(`Who can apply: ${who}`);
  });
});

/**
 * Round 3 refinement (critique fixes 4 and 5): who can apply is never cut
 * mid-clause on a word's own card, and a tool's pick says where, as the
 * Opportunity Navigator's pick does.
 */
test.describe("a word's card says who can apply whole", () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('the record\'s words alone are "Who and where", in full; a group comes with the record\'s condition', async ({page}) => {
    const bounty = 'entry:microsoft-copilot-bounty';
    const words = detail(bounty).whoRecord!;
    expect(words, 'the Bounty\'s record, its exclusions to the end').toMatch(/current or recent Microsoft employees\.$/);
    await gotoHydrated(page, `explore?node=${encodeURIComponent(bounty)}`);
    await expectOpen(page, bounty);
    const term = panel(page).locator('[data-discovery-section="what"] dt', {hasText: /^Who and where$/});
    await expect(term.locator('xpath=following-sibling::dd[1]')).toHaveText(words);
    await expect(panel(page)).not.toContainText(/US-sanctioned…/);
    const researchers = 'entry:chatgpt-for-academic-researchers';
    await gotoHydrated(page, `explore?node=${encodeURIComponent(researchers)}`);
    await expectOpen(page, researchers);
    const answer = panel(page).locator('[data-discovery-who]');
    await expect(answer.locator('[data-discovery-who-few]')).toHaveText(detail(researchers).who!);
    await expect(answer.locator('[data-discovery-who-record]')).toContainText('participating institution in an OpenAI-supported country');
  });

  test("a tool's pick says who and where, in its record's words", async ({page}) => {
    const {pick} = detail('entry:chatgpt');
    expect(pick?.where).toBe('OpenAI-supported countries and territories');
    await gotoHydrated(page, 'explore?node=entry%3Achatgpt');
    await expectOpen(page, 'entry:chatgpt');
    await expect(panel(page).locator('[data-discovery-pick-where]')).toHaveText(`Who and where: ${pick!.where}`);
  });
});

test.describe("the landing's weight, headings and pictures", () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('the page stays under its 2,500-element budget, with nothing folded but its tails', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const elements = await page.evaluate(() => document.querySelectorAll('*').length);
    expect(elements, `${elements} elements`).toBeLessThan(2500);
    expect(await page.locator('main details[open]').count()).toBe(0);
  });

  test('headings use plain sentence case and none carries a Docusaurus hash link', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const headings = await page.locator('main h1, main h2').allInnerTexts();
    // h1, the map's h2 (its six zones are h3 under it), the list, discovery, doors.
    expect(headings.length).toBeGreaterThanOrEqual(5);
    for (const heading of headings.filter((text) => text !== 'The 18 areas')) expect(heading, heading).not.toMatch(/\d/);
    const lede = await page.locator('main header p').first().innerText();
    expect(lede, lede).not.toMatch(/\d/);
    await expect(page.locator('main a.hash-link')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/A field of possibilities|There is no single starting point|Ideas connect\. Possibilities unfold\./);
    const uppercase = await page.locator('main h1, main h2, main h3, main [class*="eyebrow"]').evaluateAll((labels) => labels.filter((label) => getComputedStyle(label).textTransform === 'uppercase').map((label) => label.textContent));
    expect(uppercase, 'headings and labels retain sentence case').toEqual([]);
  });

  test('every logo and every face sits beside a name a reader can see', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const pictures = await page.locator('main [data-logo-state], main [class*="face"]').evaluateAll((els) =>
      els.map((el) => {
        // The name itself (a link, or a tile pick's name), not a monogram or
        // a cost label beside the picture.
        const name = el.closest('li')?.querySelector<HTMLElement>('a, [class*="Name"]')?.innerText.trim() ?? '';
        // Shown now: checkVisibility sees a closed <details> or a phone's
        // hidden picks, which a box size does not.
        return {shown: el.checkVisibility(), name, hidden: el.getAttribute('aria-hidden')};
      }),
    );
    expect(pictures.filter((picture) => picture.shown).length, 'situation doors still include named people').toBeGreaterThan(0);
    for (const picture of pictures.filter((p) => p.shown)) {
      expect(picture.name.length, 'a picture with no visible name beside it').toBeGreaterThan(1);
      expect(picture.hidden, 'a picture beside its name is decorative').toBe('true');
    }
  });
});
