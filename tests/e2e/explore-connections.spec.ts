import {test, expect, chromium, webkit, type BrowserContextOptions, type BrowserType, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {
  graph, node, detail, bucketOf, connections, nextRing, panelHeadings, sectionGroups, kindSample,
  RING_ONE, RING_TWO, MATERIAL_GROUPS, lanesOf, laneShown, LANE_SHOWN, explorer, panel, card, word, pageLink, fact, makerTerm, expectOpen, revealRelated, wordIds, escapeRegExp,
  itemName, fillNote, restOf, officialName, levelWord, statusWord, rowDescription, PLACEHOLDER,
} from './explore-graph';

/**
 * /explore since the October 2026 redesign (plugins/lib/explore-connections.js):
 *
 *   - an opened word moves to the middle of the words, its connections
 *     around it in labelled lanes by what they are (2026-11-11; they were
 *     two unlabelled rings), each lane showing five and the rest on request;
 *   - its panel says what it is, who makes it and where it lives officially,
 *     then gives each kind of connection its own section, headed by the
 *     relation (Similar tools, Courses for this, Ways in…), and ends with a
 *     link that names the page it opens;
 *   - those details load per word, from a small chunk, only when a reader
 *     points at, focuses or opens that word: /explore itself ships the index.
 *
 * Expectations come from the built index and details (explore-graph.ts).
 */

const ENGINES = [['Chromium', chromium], ['WebKit', webkit]] as const;

async function inEngine(engine: BrowserType, baseURL: string | undefined, options: BrowserContextOptions, run: (page: Page) => Promise<void>): Promise<void> {
  const browser = await engine.launch();
  const context = await browser.newContext({baseURL, reducedMotion: 'reduce', ...options});
  try {
    await run(await context.newPage());
  } finally {
    await context.close();
    await browser.close();
  }
}

const viewport = (width: number): BrowserContextOptions => ({viewport: {width, height: 900}, ...(width < 760 ? {isMobile: true, hasTouch: true} : {})});
const open = (id: string) => `explore?node=${encodeURIComponent(id)}`;
const back = (page: Page) => explorer(page).getByRole('button', {name: 'Go back one discovery', exact: true}).click();
/** The panel's sections that list connections (not "What it is" or "Do this first"). */
const typedSections = (page: Page) => card(page).locator('section[data-discovery-section]:not([data-discovery-section="what"]):not([data-discovery-section="first"])');

/** Opening words of each kind: a tool, an idea, a goal and a maker. */
const RING_SAMPLE = (['tool', 'idea', 'goal', 'organization'] as const)
  .map((kind) => graph.featured.find((id) => node(id).wordKind === kind))
  .filter((id): id is string => Boolean(id));
/** The four nodes the redesign brief names, then one node of every kind on the graph. */
const NAMED = ['entry:chatgpt', 'entry:meta-ai', 'organization:google', 'organization:meta'];
const PANEL_SAMPLE = [...new Set([...NAMED, ...kindSample])];

for (const [name, engine] of ENGINES) {
  for (const width of [390, 1280]) {
    test(`${name} ${width}px: an opened word moves to the middle, its connections in lanes by kind, each showing five and the rest on request`, async ({baseURL}) => {
      await inEngine(engine, baseURL, viewport(width), async (page) => {
        await gotoHydrated(page, 'explore');
        const cloud = explorer(page).locator('#discovery-words');
        for (const id of RING_SAMPLE) {
          const label = node(id).label;
          await test.step(label, async () => {
            await cloud.locator(`[data-discovery-node="${id}"]`).click();
            await expectOpen(page, id);
            const centre = cloud.locator('[data-discovery-ring="0"] [data-discovery-node]');
            await expect(centre, 'one word sits in the middle').toHaveCount(1);
            await expect(centre).toHaveAttribute('data-discovery-node', id);
            await expect(centre).toHaveAttribute('aria-current', 'true');
            await expect(centre).toHaveText(label);
            const group = cloud.getByRole('group', {name: `Connected to ${label}`, exact: true});
            const lanes = lanesOf(id);
            await expect(group.locator('[data-lane]')).toHaveCount(lanes.length);
            for (const lane of lanes) {
              const shown = group.locator(`[data-lane="${lane.lane}"] [data-discovery-node]`);
              await expect.poll(() => wordIds(shown), {message: `${label}: its ${lane.lane} lane shows its first five, in the card's order`}).toEqual(lane.items.slice(0, LANE_SHOWN));
              const more = group.locator(`[data-lane="${lane.lane}"] button[aria-expanded]`);
              if (lane.items.length > LANE_SHOWN) {
                await expect(more).toHaveText(new RegExp(`^\\+${lane.items.length - LANE_SHOWN}`));
                await more.click();
                await expect(more).toHaveAttribute('aria-expanded', 'true');
                await expect.poll(() => wordIds(shown)).toEqual(lane.items);
                await more.click();
                await expect.poll(() => wordIds(shown)).toEqual(lane.items.slice(0, LANE_SHOWN));
              } else await expect(more).toHaveCount(0);
            }
            const sizes = await cloud.locator('[data-discovery-node]').evaluateAll((words) => words.map((element) => ({
              ring: element.closest('[data-discovery-ring]')?.getAttribute('data-discovery-ring'),
              size: parseFloat(getComputedStyle(element).fontSize),
            })));
            const ring = (key: string) => sizes.filter((size) => size.ring === key).map((size) => size.size);
            expect(Math.min(...ring('0')), `${label} is the largest word on show`).toBeGreaterThan(Math.max(...ring('1')));
            for (const other of laneShown(id)) {
              await expect(card(page).locator(`[data-discovery-related="${other}"]`).first(), `${node(other).label} sits around ${label} because the card names that connection`).toBeAttached();
            }
            // Escape steps back one selection, to all the words.
            await page.keyboard.press('Escape');
            await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
          });
        }
      });
    });
  }

  test(`${name}: a panel reads What it is, Do this first, then one section per kind of connection listing its own items`, async ({baseURL}) => {
    test.slow();
    await inEngine(engine, baseURL, viewport(1280), async (page) => {
      for (const id of PANEL_SAMPLE) {
        await test.step(id, async () => {
          await gotoHydrated(page, open(id));
          await expectOpen(page, id);
          // An area's card is its dossier (2026-11-11): its sentences of
          // connection, then the same sections under the stage.
          const headings = id.startsWith('topic:') ? sectionGroups(id).map((group) => group.title) : panelHeadings(id);
          await expect(card(page).getByRole('heading', {level: 3}).filter({hasNotText: /^Connects to \d+ areas?$/})).toHaveText(headings);
          const groups = sectionGroups(id);
          const sections = typedSections(page);
          await expect(sections).toHaveCount(groups.length);
          for (const [index, group] of groups.entries()) {
            const section = sections.nth(index);
            await expect(section.getByRole('heading', {level: 3})).toHaveText(group.title);
            const links = await section.locator('[data-discovery-related]').evaluateAll((anchors) => anchors.map((anchor) => ({
              id: anchor.getAttribute('data-discovery-related'),
              text: anchor.textContent!.trim(),
              href: anchor.getAttribute('href'),
            })));
            expect(links.map((link) => link.id), `${group.title} lists its own items, in order`).toEqual(group.items);
            // By the item's own name: a course the cloud calls "Kaggle" is Kaggle Learn here.
            expect(links.map((link) => link.text), `${group.title} names each item`).toEqual(group.items.map(itemName));
            for (const link of links) expect(link.href, `${link.text} is a link a reader can follow`).toMatch(/\S/);
            // A borrowed section says where its items come from, and says the
            // panel is thin only when it is.
            const note = fillNote(id, group);
            if (note) await expect(section).toContainText(note);
            else await expect(section).not.toContainText('has few connections of its own');
            // A capped section says how many it shows and where the rest are.
            const rest = restOf(id, group);
            if (rest) await expect(section).toContainText(rest.text);
            if (rest?.link) await expect(section.getByRole('link', {name: rest.link.name, exact: true})).toHaveCount(1);
            for (const item of group.items) {
              const row = section.locator(`[data-discovery-related="${item}"]`).locator('xpath=ancestor::li[1]');
              const status = statusWord(item);
              if (status) await expect(row, `${itemName(item)} says its dates need checking`).toContainText(status);
              if (!MATERIAL_GROUPS.has(group.type)) continue;
              const {level} = node(item);
              if (level) await expect(row).toContainText(levelWord(level));
              const line = rowDescription(item, group.notes?.[item]);
              if (line) await expect(row, `${itemName(item)} says what it is`).toContainText(line);
            }
            if (MATERIAL_GROUPS.has(group.type) && group.items.length > 2) {
              // Things to read or apply for: the first two, then the rest behind one fold.
              const fold = section.locator('details');
              await expect(fold.locator(':scope > summary')).toHaveText(`Show ${group.items.length - 2} more`);
              await expect(fold).toHaveJSProperty('open', false);
              for (const item of group.items.slice(0, 2)) await expect(section.locator(`[data-discovery-related="${item}"]`)).toBeVisible();
              await expect(fold.locator(`[data-discovery-related="${group.items[2]}"]`)).toBeHidden();
            }
          }
          // No list row carries a grouping's placeholder line.
          const lines = await card(page).locator('li > p').allTextContents();
          expect(lines.filter((line) => PLACEHOLDER.test(line.trim())), 'list rows say what each item is, or nothing').toEqual([]);
        });
      }
    });
  });

  test(`${name}: every item Google's panel lists opens that word's own panel, and Back returns to Google`, async ({baseURL}) => {
    test.slow();
    const id = 'organization:google';
    await inEngine(engine, baseURL, viewport(1280), async (page) => {
      await gotoHydrated(page, open(id));
      await expectOpen(page, id);
      for (const group of sectionGroups(id)) {
        for (const item of group.items) {
          await test.step(`${group.title}: ${node(item).label}`, async () => {
            await (await revealRelated(page, item)).click();
            await expectOpen(page, item);
            await back(page);
            await expectOpen(page, id);
          });
        }
      }
    });
  });

  test(`${name}: the full-page link names the page it opens and opens it`, async ({baseURL}) => {
    test.slow();
    await inEngine(engine, baseURL, viewport(1280), async (page) => {
      for (const id of PANEL_SAMPLE) {
        await test.step(id, async () => {
          await gotoHydrated(page, open(id));
          await expectOpen(page, id);
          const {href, label, external} = detail(id).page;
          const link = pageLink(page);
          await expect(link, 'one link to the full page').toHaveCount(1);
          if (external) {
            // Meta has no Hub page: its link is its official site, and says it opens a new tab.
            await expect(link).toHaveAccessibleName(`${label} (opens in a new tab)`);
            await expect(link).toHaveAttribute('href', href);
            await expect(link).toHaveAttribute('target', '_blank');
            await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
          } else {
            // An area's card is its dossier, whose link reads "Open the <area> guide".
            await expect(link).toHaveAccessibleName(id.startsWith('topic:') ? `Open the ${node(id).label} guide` : label);
            expect(await link.evaluate((anchor) => (anchor as HTMLAnchorElement).href)).toBe(new URL(href.replace(/^\//, ''), baseURL!).href);
            await expect(link).not.toHaveAttribute('target', '_blank');
          }
        });
      }
      expect(detail('organization:meta').page.external, 'Meta, with no /made-by page, links out').toBe(true);
      const chatgpt = detail('entry:chatgpt').page;
      await gotoHydrated(page, open('entry:chatgpt'));
      await expectOpen(page, 'entry:chatgpt');
      await pageLink(page).click();
      await expect(page).toHaveURL(new RegExp(`${escapeRegExp(chatgpt.href)}$`));
      await expect(page.getByRole('heading', {level: 1})).toHaveText(node('entry:chatgpt').label);
    });
  });

  test(`${name}: ChatGPT, Meta AI, Google and Meta say what they are, who makes them, where they live officially and how they connect`, async ({baseURL}) => {
    await inEngine(engine, baseURL, viewport(1280), async (page) => {
      for (const id of NAMED) {
        const {label, kind} = node(id);
        await test.step(label, async () => {
          await gotoHydrated(page, open(id));
          await expectOpen(page, id);
          const d = detail(id);
          const what = panel(page).locator('[data-discovery-section="what"]');
          await expect(what.getByRole('heading', {level: 3})).toHaveText('What it is');
          const meaning = what.locator('p').first();
          await expect(meaning, `${label} says what it is`).toHaveText(/\S/);
          if (d.what) await expect(meaning).toHaveText(d.what);
          if (kind === 'tool') {
            expect(d.maker, `${label} has a maker`).toBeTruthy();
            const madeBy = fact(page, makerTerm(id));
            const makerId = d.maker!.id;
            if (makerId && graph.nodes[makerId]) {
              const maker = madeBy.locator(`[data-discovery-related="${makerId}"]`);
              await expect(maker).toHaveText(itemName(makerId));
              await maker.click();
              await expectOpen(page, makerId);
              await back(page);
              await expectOpen(page, id);
            } else {
              await expect(madeBy).toContainText(d.maker!.name);
            }
            await expect(fact(page, 'Cost'), `${label} states its cost`).toHaveText(/\S/);
          }
          const official = fact(page, 'Official site');
          if (d.official) {
            const link = official.getByRole('link');
            await expect(link).toHaveAttribute('href', d.official);
            await expect(link).toHaveAttribute('target', '_blank');
            // Its host, or on a code host the account too (github.com/meta-llama).
            await expect(link).toHaveAccessibleName(new RegExp(`^${escapeRegExp(officialName(id)!)}\\s*\\(opens the official site in a new tab\\)$`));
          } else {
            await expect(official).toHaveCount(0);
          }
          const sections = typedSections(page);
          expect(await sections.count(), `${label} connects in at least two named ways`).toBeGreaterThanOrEqual(2);
          for (const section of await sections.all()) {
            await expect(section.getByRole('heading', {level: 3})).toHaveText(/\S/);
            expect(await section.locator('[data-discovery-related]').count(), 'each section links what it names').toBeGreaterThan(0);
          }
          // A capped group says how many it shows, claims no order, and links
          // to where the rest are: an organization to its own page, From
          // <maker> to the maker's panel.
          for (const group of sectionGroups(id).filter((item) => item.total)) {
            const section = card(page).locator(`section[data-discovery-section="${group.type}"]`).filter({has: page.getByRole('heading', {name: group.title, exact: true})});
            await expect(section).not.toContainText('best known first');
            const rest = restOf(id, group);
            if (!rest) continue;
            await expect(section).toContainText(rest.text);
            if (!rest.link) continue;
            const link = section.getByRole('link', {name: rest.link.name, exact: true});
            if (rest.link.href) await expect(link).toHaveAttribute('href', new RegExp(`${escapeRegExp(rest.link.href)}$`));
            else {
              await link.click();
              await expectOpen(page, rest.link.node!);
              await back(page);
              await expectOpen(page, id);
            }
          }
        });
      }
    });
  });

  test(`${name}: /explore loads no panel details until a reader points at, focuses or opens a word, then only that word's chunk`, async ({baseURL}) => {
    await inEngine(engine, baseURL, viewport(1280), async (page) => {
      const requested: string[] = [];
      page.on('request', (request) => {
        if (/explore-detail\./.test(request.url())) requested.push(request.url());
      });
      const chunk = (id: string) => new RegExp(`/explore-detail\\.${bucketOf[id]}\\.[^/]*\\.js$`);
      await gotoHydrated(page, 'explore');
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => {
        scrollTo(0, document.body.scrollHeight);
        scrollTo(0, 0);
      });
      await page.waitForLoadState('networkidle');
      expect(requested, 'loading /explore alone fetches no node details').toEqual([]);

      const pointed = graph.featured[0]!;
      const focused = graph.featured.find((id) => bucketOf[id] !== bucketOf[pointed])!;
      await word(page, pointed).hover();
      await expect.poll(() => requested.length, {message: 'pointing at a word starts loading its details'}).toBe(1);
      expect(requested[0]).toMatch(chunk(pointed));
      await word(page, focused).focus();
      await expect.poll(() => requested.length, {message: 'focusing a word starts loading its details'}).toBe(2);
      expect(requested[1]).toMatch(chunk(focused));
      await word(page, pointed).click();
      await expectOpen(page, pointed);
      expect(requested.filter((url) => chunk(pointed).test(url)), 'a word whose details arrived opens without fetching them again').toHaveLength(1);

      // A shared link to a node fetches that node's chunk alone.
      const shared = Object.keys(graph.nodes).find((id) => ![bucketOf[pointed], bucketOf[focused]].includes(bucketOf[id]!))!;
      await page.mouse.move(0, 0);
      requested.length = 0;
      await gotoHydrated(page, open(shared));
      await expectOpen(page, shared);
      await page.waitForLoadState('networkidle');
      expect(requested, `a link to ${node(shared).label} fetches only its own details`).toHaveLength(1);
      expect(requested[0]).toMatch(chunk(shared));
    });
  });
}

// Every word around an opened word is there because the card names how it
// relates (each lane says so in its caption). An access section is opened
// from its tool's "Ways in"; its lanes place the tool's maker beside it.
test('the words around ChatGPT access are connections its card names, its maker included', async ({page}) => {
  const tool = 'entry:chatgpt';
  const access = detail(tool).groups.find((group) => group.type === 'ways-in')?.items.find((id) => id.startsWith('access:'));
  if (!access) throw new Error('ChatGPT lists its free and affordable access among its ways in.');
  await gotoHydrated(page, open(tool));
  await expectOpen(page, tool);
  await (await revealRelated(page, access)).click();
  await expectOpen(page, access);
  const near = explorer(page).getByRole('group', {name: `Connected to ${node(access).label}`, exact: true}).locator('[data-discovery-node]');
  await expect.poll(() => wordIds(near)).toEqual(laneShown(access));
  const unnamed: string[] = [];
  for (const id of await wordIds(near)) if (!await card(page).locator(`[data-discovery-related="${id}"]`).count()) unnamed.push(node(id).label);
  expect(unnamed, `every word around ${node(access).label} is a connection its panel names`).toEqual([]);
});

// An organization's node used to say only that the Hub groups its products.
// The panel's "What it is" is where a reader learns what the organization is.
test('every organization in Explore says what the organization is', async ({page}) => {
  test.slow();
  const placeholder = /^Products and resources grouped under .+ in the Hub\.$/;
  const vague: string[] = [];
  await gotoHydrated(page, 'explore');
  // Organizations are one of the filter's kinds (2026-11-11).
  const filter = explorer(page).getByRole('tablist', {name: 'Kinds of word'});
  for (const id of graph.organizations) {
    await filter.getByRole('tab', {name: 'Organizations', exact: true}).click();
    await word(page, id).click();
    await expectOpen(page, id);
    const what = panel(page).locator('[data-discovery-section="what"] p').first();
    await expect(what).toBeVisible();
    const meaning = (await what.innerText()).trim();
    if (!meaning || placeholder.test(meaning)) vague.push(`${node(id).label}: “${meaning}”`);
    await back(page);
    await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
  }
  expect(vague, 'an organization panel says what the organization is').toEqual([]);
});
