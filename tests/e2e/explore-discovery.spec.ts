import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {
  graph, node, detail, wordConfig, TABS, FILTER_LIST, FILTER_TABS, findBox, found, configuredWords, configuredId, panelHeadings, panelLinks, sectionGroups, connections, nextRing, RING_ONE, RING_TWO, explorer, panel, card, word, pageLink, fact, makerTerm, expectOpen, revealRelated, wordIds, escapeRegExp, itemName, noteLabel, openingWords, placeOf, showWholeCard,
} from './explore-graph';

/**
 * The YAML owns cloud membership, order and the words the owner related to
 * each word. Browser expectations read that file directly; the existing Hub
 * graph owns the useful details, tutorials, offers and guides behind every
 * word: the built discovery index and each node's panel (explore-graph.ts).
 */

/** Follow the maintained words and their related words in file order. */
function discoveryJourney(): string[] {
  const queue = wordConfig.starters.tools.map((entry) => [configuredId(entry.label)]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1]!;
    const configured = configuredWords.find((entry) => entry.node === last);
    if (path.length >= 3 && detail(last).page.href && configured?.related?.length) return path;
    if (path.length >= 5) continue;
    for (const id of (configured?.related ?? []).map(configuredId)) {
      if (!path.includes(id)) queue.push([...path, id]);
    }
  }
  throw new Error('The configured words need a continuous route through several useful panels.');
}

function toolNamed(label: string): string {
  const id = Object.values(graph.nodes).find((item) => item.label === label && item.kind === 'tool')?.id;
  if (!id) throw new Error(`The Hub already contains ${label}; discovery should project the actual tool.`);
  return id;
}

const journey = discoveryJourney();
const destination = journey[journey.length - 1]!;
const chatgpt = toolNamed('ChatGPT');
const codex = toolNamed('Codex');
const claude = toolNamed('Claude');
const opportunity = Object.values(graph.nodes).find((item) => item.kind === 'opportunity' && item.id.startsWith('entry:') && !detail(item.id).page.external && panelLinks(item.id).length > 0)?.id;
if (!opportunity) throw new Error('Discovery should connect the Hub\'s real opportunities as well as tools.');
const topicGuide = Object.values(graph.nodes).find((item) => item.kind === 'topic' && /^\/explore\/[^?#]+$/.test(item.href ?? ''));
if (!topicGuide) throw new Error('Discovery should link back to the existing topic guides.');

const back = (page: Page) => explorer(page).getByRole('button', {name: 'Go back one discovery', exact: true}).click();
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The first connection a reader meets in the open card: the first one on
 * show (on a phone the card's later sections wait behind one button). */
function nextConnection(page: Page) {
  return card(page).locator('[data-discovery-related]:visible').first();
}

async function followJourney(page: Page): Promise<void> {
  for (const [index, id] of journey.entries()) {
    const link = index === 0 ? word(page, id) : await revealRelated(page, id);
    await link.click();
    await expectOpen(page, id);
  }
}

async function expectPageLink(page: Page, id: string): Promise<void> {
  await expect(pageLink(page)).toHaveAccessibleName(detail(id).page.label);
  await expect(pageLink(page)).toHaveAttribute('href', new RegExp(`${escapeRegExp(detail(id).page.href)}$`));
}

async function expectCompleteToolPanel(page: Page, id: string): Promise<void> {
  await expectOpen(page, id);
  // Every section is there: the summary beside the words, the rest under
  // them in "More about …" (round 3); on a phone all but its ways in are one
  // tap away, behind one button (craft round 1).
  await showWholeCard(page);
  const aside = card(page);
  const {label} = node(id);
  const d = detail(id);
  const headings = panelHeadings(id);
  await expect(aside.getByRole('heading', {level: 3})).toHaveText(headings);
  for (const fold of await aside.locator('details').all()) if (!await fold.evaluate((element) => (element as HTMLDetailsElement).open)) await fold.locator(':scope > summary').click();
  for (const heading of headings) {
    const title = aside.getByRole('heading', {level: 3, name: heading, exact: true});
    await title.scrollIntoViewIfNeeded();
    await expect(title).toBeInViewport();
    const problems = await title.locator('xpath=ancestor::section[1]').evaluate((section) => {
      const hidden = [...section.querySelectorAll('a, p, h3, dt, dd')].filter((element) => {
        const style = getComputedStyle(element);
        return !element.checkVisibility() || style.textOverflow === 'ellipsis' || (element.scrollWidth > element.clientWidth + 1 && style.overflowX === 'hidden');
      });
      return hidden.map((element) => element.textContent);
    });
    expect(problems, `${label}: ${heading} is readable without clipping`).toEqual([]);
  }
  await expect(aside.locator('[data-discovery-section="what"]')).toContainText(d.what || node(id).description);
  await expect(fact(page, 'Cost'), `${label} states its cost beside its definition`).toBeVisible();
  expect(d.maker, `${label} names who makes it`).toBeTruthy();
  const makerId = d.maker!.id;
  if (makerId && graph.nodes[makerId]) await expect(fact(page, 'Made by').locator(`[data-discovery-related="${makerId}"]`)).toHaveText(itemName(makerId));
  else await expect(fact(page, makerTerm(id))).toContainText(d.maker!.name);
  if (d.official) await expect(fact(page, 'Official site').getByRole('link')).toHaveAttribute('href', d.official);
  expect(d.first?.time, `${label} offers the tutorial's actual duration`).toBeTruthy();
  expect(d.first?.device, `${label} offers the tutorial's actual device requirement`).toBeTruthy();
  const first = aside.locator('[data-discovery-section="first"]');
  await expect(first).toContainText(d.first!.time!);
  await expect(first).toContainText(d.first!.device!);
  for (const group of d.groups) {
    for (const [other, eligibility] of Object.entries(group.notes ?? {})) {
      expect(eligibility, `${label} explains who can use ${node(other).label}`).toBeTruthy();
      const row = aside.locator(`[data-discovery-section="${group.type}"] [data-discovery-related="${other}"]`).locator('xpath=ancestor::li[1]');
      // A tool's own route says how to start; another offer, who can apply.
      await expect(row).toContainText(`${noteLabel(other)} ${eligibility}`);
      const line = node(other).description;
      if (line && eligibility.startsWith(line)) expect((await row.textContent())!.split(line).length - 1, `${node(other).label}'s note is not repeated by its description`).toBe(1);
    }
  }
  await expectPageLink(page, id);
  expect(await overflow(page), 'a complete panel stays inside the viewport').toBeLessThanOrEqual(1);
}

const CONNECTIONS_PER_CASE = 6;
const connectionCases: {width: number; id: string; targets: string[]}[] = [];

/** Follow one bounded set of the panel's connections. The registration
 * union test below requires every connection, once and in authored order. */
async function expectConnections(page: Page, id: string, targets: readonly string[]): Promise<void> {
  await expectOpen(page, id);
  for (const other of targets) {
    await test.step(`${node(id).label} → ${node(other).label} → Back`, async () => {
      await (await revealRelated(page, other)).click();
      await expectOpen(page, other);
      await back(page);
      await expectOpen(page, id);
    });
  }
  await expectPageLink(page, id);
  expect(await overflow(page), 'the restored panel stays inside the viewport').toBeLessThanOrEqual(1);
}

test.describe('knowledge discovery', () => {
  // Re-pinned 2026-11-11 (one stage, one selection): the legend is the
  // filter — All, Tools, Ideas, Things to do, Organizations — and each
  // filter's words are set as a lens (the word file's first in the middle,
  // src/components/ExploreDiscovery/lens.ts); membership still follows the
  // YAML exactly, and more words still come only on request.
  test('the cloud and its filter follow the YAML exactly and expose additional words only on request', async ({page}) => {
    const colors: string[] = [];
    expect(TABS.flatMap((tab) => graph.starters[tab.kind])).toEqual(configuredWords.map((entry) => entry.node));
    expect(graph.featured.map((id) => node(id).label)).toEqual(wordConfig.featured);
    expect(graph.more.map((id) => node(id).label)).toEqual(wordConfig.more);
    for (const tab of TABS) {
      await gotoHydrated(page, 'explore');
      const discovery = explorer(page);
      const filter = discovery.getByRole('tablist', {name: FILTER_LIST});
      await expect(filter.getByRole('tab')).toHaveText(FILTER_TABS);
      await expect(filter, 'the filter is the legend').toHaveAttribute('data-discovery-legend', '');
      await filter.getByRole('tab', {name: tab.label, exact: true}).click();
      const opening = discovery.locator('#discovery-words [data-discovery-node]');
      expect(graph.starters[tab.kind]).toEqual(wordConfig.starters[tab.key].map((entry) => entry.node));
      await expect.poll(() => wordIds(opening)).toEqual(openingWords(tab.kind));
      expect([...await wordIds(opening)].sort()).toEqual([...wordConfig.starters[tab.key].map((entry) => entry.node)].sort());
      expect(await opening.evaluateAll((words) => words.map((element) => element.getAttribute('data-word-kind')))).toEqual(openingWords(tab.kind).map(() => tab.kind));
      for (const id of await wordIds(opening)) {
        expect(node(id).href, `${node(id).label} has an existing Hub destination`).toMatch(/^\/(docs|explore|landscape|learning|opportunity-navigator|people)(\/|\?|#|$)/);
      }
      colors.push(await opening.first().evaluate((element) => getComputedStyle(element).color));
      const extraLabels = wordConfig.more.filter((label) => node(configuredId(label)).wordKind === tab.kind);
      const more = discovery.getByRole('button', {name: /^More words/});
      if (extraLabels.length) {
        await more.click();
        await expect.poll(() => wordIds(opening)).toEqual(openingWords(tab.kind, true));
      } else await expect(more).toBeHidden();
      // At rest the card is not drawn (the areas hold its place) and there
      // are no sections under the stage.
      await expect(panel(page).locator('[data-discovery-related]')).toHaveCount(0);
      expect((await panel(page).boundingBox())?.width ?? 0, 'the card takes no room at rest').toBeLessThanOrEqual(1);
      await expect(explorer(page).locator('[data-discovery-more]'), 'and has no sections under the words').toHaveCount(0);
    }
    expect(new Set(colors).size, 'word colors distinguish tools, ideas and things to do').toBe(3);
    const collapse = explorer(page).getByRole('button', {name: /^Fewer words/});
    if (await collapse.count()) await collapse.click();
    const tablist = explorer(page).getByRole('tablist', {name: FILTER_LIST});
    await tablist.getByRole('tab', {name: 'Things to do', exact: true}).focus();
    for (const [key, label, ids] of [
      ['Home', 'All', openingWords('all')],
      ['ArrowRight', 'Tools', openingWords('tool')],
      ['ArrowRight', 'Ideas', openingWords('idea')],
      ['ArrowLeft', 'Tools', openingWords('tool')],
      ['End', 'Organizations', openingWords('organization')],
    ] as const) {
      await page.keyboard.press(key);
      const selected = tablist.getByRole('tab', {name: label, exact: true});
      await expect(selected).toBeFocused();
      await expect(selected).toHaveAttribute('aria-selected', 'true');
      await expect(selected).toHaveAttribute('tabindex', '0');
      expect(await tablist.getByRole('tab').evaluateAll((items) => items.filter((item) => item.getAttribute('tabindex') === '0').length), 'the selected tab is the only tab stop').toBe(1);
      await expect.poll(() => wordIds(explorer(page).locator('#discovery-words [data-discovery-node]'))).toEqual(ids);
    }
  });

  test('"More words" on All adds every starting word it does not feature, then More words', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const words = explorer(page).locator('#discovery-words [data-discovery-node]');
    await expect.poll(() => wordIds(words)).toEqual(openingWords('all'));
    await explorer(page).getByRole('button', {name: /^More words/}).click();
    await expect.poll(() => wordIds(words), {message: 'featured words, then the starting words of each kind not featured, then More words'}).toEqual(openingWords('all', true));
    const shown = await wordIds(words);
    // VS Code, Cursor, Git and the rest of each kind's own words are on All too.
    expect(configuredWords.map((entry) => entry.node).filter((id) => !shown.includes(id)), 'every starting word can be reached from All').toEqual([]);
    expect(new Set(shown).size, 'no word shows twice').toBe(shown.length);
  });

  test('the words the YAML relates to a starting word sit in its panel under their relation and open their own panels', async ({page}) => {
    // One round trip per related word on every tab; with the word file's
    // added relations (2026-10-27) the loop ran close to 30s and once past it.
    test.slow();
    for (const tab of TABS) {
      await gotoHydrated(page, 'explore');
      await explorer(page).getByRole('tablist', {name: FILTER_LIST}).getByRole('tab', {name: tab.label, exact: true}).click();
      const configured = wordConfig.starters[tab.key][0]!;
      const id = configured.node;
      await word(page, id).click();
      await expectOpen(page, id);
      // There is no separate list: each related word joins the section that
      // names its relation, wherever the build typed it (Related tools, From
      // the maker, Where to try it…), or is the panel's Do this first.
      await expect(card(page).getByRole('heading', {name: 'Related words', exact: true})).toHaveCount(0);
      for (const label of configured.related ?? []) {
        const other = configuredId(label);
        const place = placeOf(id, other);
        expect(place, `${configured.label}'s panel shows the word ${label} it is related to`).not.toBeNull();
        const link = await revealRelated(page, other);
        expect(await link.evaluate((element) => element.closest('[data-discovery-section]')?.getAttribute('data-discovery-section') ?? null), `${label} sits in ${configured.label}'s panel where its relation puts it`).toBe(place);
        await link.click();
        await expectOpen(page, other);
        await back(page);
        await expectOpen(page, id);
      }
    }
  });

  for (const viewport of [{width: 1280, height: 900}, {width: 360, height: 740}]) {
    test(`ChatGPT, Codex and Claude panels show every section at ${viewport.width}px (on a phone, once "More about" is open)`, async ({page}) => {
      await page.setViewportSize(viewport);
      await gotoHydrated(page, 'explore');
      await word(page, chatgpt).click();
      await expectCompleteToolPanel(page, chatgpt);
      await (await revealRelated(page, codex)).click();
      await expectCompleteToolPanel(page, codex);
      await back(page);
      await expectOpen(page, chatgpt);
      await (await revealRelated(page, claude)).click();
      await expectCompleteToolPanel(page, claude);
    });

    for (const id of [chatgpt, codex, claude]) {
      const all = panelLinks(id);
      for (let start = 0; start < all.length; start += CONNECTIONS_PER_CASE) {
        const targets = all.slice(start, start + CONNECTIONS_PER_CASE);
        connectionCases.push({width: viewport.width, id, targets});
        test(`${node(id).label}: connections ${start + 1}–${start + targets.length}/${all.length} open their panels and Back returns at ${viewport.width}px`, async ({page}) => {
          // Keep the existing reduced-motion condition. A bounded set of
          // actual round trips now uses the normal 30-second test budget,
          // rather than making 35–42 trips share one slow-test deadline.
          await page.emulateMedia({reducedMotion: 'reduce'});
          await page.setViewportSize(viewport);
          await gotoHydrated(page, `explore?node=${encodeURIComponent(id)}`);
          await expectConnections(page, id, targets);
        });
      }
    }
  }

  test('connection cases cover every named connection once and in order at both widths', () => {
    for (const width of [1280, 360]) for (const id of [chatgpt, codex, claude]) {
      const expected = panelLinks(id);
      expect(expected.length, `${node(id).label} must have actual connections to exercise`).toBeGreaterThan(0);
      const assigned = connectionCases.filter((item) => item.width === width && item.id === id);
      expect(assigned).toHaveLength(Math.ceil(expected.length / CONNECTIONS_PER_CASE));
      expect(assigned.flatMap((item) => item.targets), `${node(id).label} at ${width}px lost, duplicated or reordered a connection`).toEqual(expected);
    }
    expect(connectionCases.every((item) => item.targets.length > 0 && item.targets.length <= CONNECTIONS_PER_CASE)).toBe(true);
    expect([...new Set(connectionCases.map((item) => `${item.width}:${item.id}`))])
      .toEqual([1280, 360].flatMap((width) => [chatgpt, codex, claude].map((id) => `${width}:${id}`)));
  });

  test('configured words lead through useful panels with a reversible trail', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const discovery = explorer(page);
    await expect(discovery).toBeVisible();
    await expect.poll(() => wordIds(discovery.locator('[data-discovery-node]'))).toEqual(openingWords('all'));
    await word(page, journey[0]!).click();
    await expectOpen(page, journey[0]!);
    await back(page);
    await expect.poll(() => new URL(page.url()).searchParams.has('node'), {message: 'Back from the first word returns to the opening cloud'}).toBe(false);
    await followJourney(page);

    await expect(panel(page)).toContainText(detail(destination).what || node(destination).description);
    await expectPageLink(page, destination);
    const trail = discovery.getByRole('navigation', {name: 'Your discovery trail'});
    await expect(trail.getByRole('button').first(), 'the trail starts from all the words').toHaveText('All words');
    // The trail names each stop by its own name, as the panel's lists do.
    for (const id of journey) await expect(trail).toContainText(itemName(id));

    const connection = nextConnection(page);
    const relatedId = (await connection.getAttribute('data-discovery-related'))!;
    expect(panelLinks(destination)).toContain(relatedId);
    await connection.click();
    await expectOpen(page, relatedId);
    await back(page);
    await expectOpen(page, destination);

    // A breadcrumb can return to any earlier stop, without clicking Back
    // once for every level. It then offers new paths from that stop.
    await trail.getByText(itemName(journey[0]!), {exact: true}).click();
    await expectOpen(page, journey[0]!);
    await expect(trail.locator('[aria-current="location"]')).toHaveText(itemName(journey[0]!));
    await expect(trail).not.toContainText(itemName(destination));
    await expect(await revealRelated(page, journey[1]!)).toBeVisible();
    // "All words" returns to the opening words and Back still returns here.
    await trail.getByRole('button', {name: 'All words', exact: true}).click();
    await expect.poll(() => new URL(page.url()).searchParams.has('node')).toBe(false);
    await expect.poll(() => wordIds(discovery.locator('[data-discovery-node]'))).toEqual(openingWords('all'));
    // At rest the stage has no Back of its own (2026-11-11: the orphan trail
    // row went); the browser's Back returns to the word.
    await page.goBack();
    await expectOpen(page, journey[0]!);
    // Escape steps back one selection, as Back does (2026-11-11; "Start
    // over" went with the second Back: the trail's "All words" is the way
    // to the start). The step before this one was the journey's end.
    await page.keyboard.press('Escape');
    await expectOpen(page, destination);
    await trail.getByRole('button', {name: 'All words', exact: true}).click();
    await expect.poll(() => new URL(page.url()).searchParams.has('node')).toBe(false);
    await expect(word(page, journey[0]!)).toBeVisible();
  });

  test('a shared node URL opens its detail and browser Back and Forward restore the selected idea', async ({page}) => {
    await gotoHydrated(page, `explore?node=${encodeURIComponent(destination)}`);
    await expectOpen(page, destination);
    // A shared link has no step of its own to go back to: Back steps out to
    // all the words instead (2026-11-11: it was disabled).
    await expect(explorer(page).getByRole('button', {name: 'Go back one discovery', exact: true})).toBeEnabled();
    const connection = nextConnection(page);
    const relatedId = (await connection.getAttribute('data-discovery-related'))!;
    await connection.click();
    await expectOpen(page, relatedId);
    await page.goBack();
    await expectOpen(page, destination);
    await page.goForward();
    await expectOpen(page, relatedId);
    await page.reload();
    await expectOpen(page, relatedId);
  });

  test('search reaches a specific existing tool directly and recovers from no results', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const input = findBox(page);
    await input.fill('ChatGPT');
    await expect(found(page, chatgpt)).toBeVisible();
    await found(page, chatgpt).click();
    await expectOpen(page, chatgpt);
    const toolLinks = await panel(page).locator('a[href]').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
    expect(toolLinks.some((href) => href.endsWith(detail(chatgpt).page.href)), 'a named tool opens its existing full Hub guide').toBe(true);
    expect(await panel(page).locator('[data-discovery-related]').count(), 'a named tool offers more discovery').toBeGreaterThan(0);

    await input.fill('zzzz-no-such-ai4se-topic-8192');
    await expect(page.locator('#discovery-results [data-discovery-result]')).toHaveCount(0);
    await expect(page.locator('#discovery-results')).toContainText('No word matches');
    await expect(page.locator('#discovery-results'), 'the Landscape is offered instead').toContainText('Search the Landscape');
    expect(await explorer(page).locator('[data-discovery-node]').count(), 'the words stay where they are while searching').toBeGreaterThan(0);
    await input.fill('');
    await expect(page.locator('#discovery-results')).toHaveCount(0);
  });

  test('search finds More words and unconfigured discoveries without expanding or switching tabs', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const discovery = explorer(page);
    const extraLabel = wordConfig.more.find((label) => node(configuredId(label)).wordKind === 'tool');
    if (!extraLabel) throw new Error('The configured More list needs a tool to exercise its explicit reveal.');
    const input = findBox(page);
    await input.fill(extraLabel);
    await expect(found(page, configuredId(extraLabel))).toBeVisible();
    await found(page, configuredId(extraLabel)).click();
    await expectOpen(page, configuredId(extraLabel));

    const configuredIds = new Set([...configuredWords.map((entry) => entry.node), ...wordConfig.more.map(configuredId)]);
    const unconfigured = Object.values(graph.nodes).find((item) => item.kind === 'tool' && item.label.length >= 8 && !configuredIds.has(item.id)
      && [...configuredIds].every((id) => !`${node(id).label} ${node(id).description}`.toLowerCase().includes(item.label.toLowerCase())));
    if (!unconfigured) throw new Error('The Hub needs an unconfigured tool to verify that its full inventory is not silently added to the cloud.');
    await input.fill(unconfigured.label);
    await expect(found(page, unconfigured.id)).toBeVisible();
    await found(page, unconfigured.id).click();
    await expectOpen(page, unconfigured.id);
    const outsideToolTab = Object.values(graph.nodes).find((item) => item.kind === 'tutorial' && item.label.length >= 8)!;
    await input.fill(outsideToolTab.label);
    await expect(found(page, outsideToolTab.id)).toBeVisible();
  });

  test('an unknown shared node leaves an understandable, usable starting point', async ({page}) => {
    for (const invalidId of ['no-such-discovery-node', 'constructor', '__proto__']) {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(invalidId)}`);
      await expect(explorer(page)).toBeVisible();
      await expect(word(page, journey[0]!)).toBeVisible();
      await word(page, journey[0]!).click();
      await expectOpen(page, journey[0]!);
    }
  });

  for (const width of [1280, 360]) {
    test(`the canvas changes with a concept, a tool and Back at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'explore');
      const discovery = explorer(page);
      const input = findBox(page);
      const opening = await wordIds(discovery.locator('[data-discovery-node]'));
      const idea = 'term:vibe-coding';
      await input.fill(node(idea).label);
      await found(page, idea).click();
      await expectOpen(page, idea);
      const context = discovery.locator('#discovery-words');
      await expect(context.getByRole('group', {name: `Connected to ${node(idea).label}`, exact: true})).toBeVisible();
      const conceptWords = await wordIds(context.locator('[data-discovery-node]'));
      expect(conceptWords.length).toBeGreaterThan(2);
      expect(conceptWords).not.toEqual(opening);
      expect(conceptWords[0], 'the concept sits in the middle of its words').toBe(idea);
      for (const id of await wordIds(context.locator('[data-discovery-ring="1"] [data-discovery-node]'))) expect(panelLinks(idea), 'the first ring is what the panel names').toContain(id);
      for (const id of await wordIds(context.locator('[data-discovery-ring="2"] [data-discovery-node]'))) expect(detail(idea).ring, 'the outer ring is one step further').toContain(id);
      const tool = context.locator('[data-discovery-ring="1"] [data-kind="tool"]').first();
      const toolId = (await tool.getAttribute('data-discovery-node'))!;
      await tool.click();
      await expectOpen(page, toolId);
      const toolWords = await wordIds(context.locator('[data-discovery-node]'));
      expect(toolWords).not.toEqual(conceptWords);
      expect(toolWords[0], 'the tool moves to the middle').toBe(toolId);
      if (width === 360) {
        const material = context.locator('[data-kind="tutorial"], [data-kind="resource"]').first();
        if (await material.count()) expect(await material.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)), 'long learning titles use readable body-sized words on phones').toBeLessThanOrEqual(20);
      }
      // The chosen word, in the middle, takes focus; its card describes it.
      await expect(word(page, toolId)).toBeFocused();
      await back(page);
      await expectOpen(page, idea);
      expect(await wordIds(context.locator('[data-discovery-node]'))).toEqual(conceptWords);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
    });
  }

  for (const [engine, browserType] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
    for (const width of [390, 1280]) {
      test(`${engine} ${width}px: reviewed organization collections retain their Back journey`, async ({baseURL}) => {
        const browser = await browserType.launch();
        const context = await browser.newContext({baseURL, viewport: {width, height: 844}, ...(width < 760 ? {hasTouch: true, isMobile: true} : {}), reducedMotion: 'reduce'});
        try {
          const page = await context.newPage();
          await gotoHydrated(page, 'explore');
          const discovery = explorer(page);
          // Organizations are one of the filter's kinds (2026-11-11: they
          // were a separate disclosure beside the tabs).
          await discovery.getByRole('tab', {name: 'Tools', exact: true}).focus();
          await page.keyboard.press('End');
          const organizationsTab = discovery.getByRole('tab', {name: 'Organizations', exact: true});
          await expect(organizationsTab).toBeFocused();
          await expect(organizationsTab).toHaveAttribute('aria-selected', 'true');
          const choices = discovery.locator('#discovery-words [data-discovery-node]');
          await expect.poll(() => wordIds(choices)).toEqual(openingWords('organization'));
          expect([...await wordIds(choices)].sort()).toEqual([...graph.organizations].sort());
          const organization = openingWords('organization')[0]!;
          const choice = word(page, organization);
          if (width < 760) expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await choice.click();
          await expectOpen(page, organization);
          await expectPageLink(page, organization);
          await expect(pageLink(page)).toHaveAttribute('href', new RegExp(`${escapeRegExp(node(organization).href!)}$`));
          const member = discovery.locator('#discovery-words [data-discovery-ring="1"] [data-kind="tool"]').first();
          const id = (await member.getAttribute('data-discovery-node'))!;
          expect(sectionGroups(organization).flatMap((group) => group.items), 'a tool around an organization is one it makes').toContain(id);
          await member.click();
          await expectOpen(page, id);
          await expect(fact(page, 'Made by').locator(`[data-discovery-related="${organization}"]`), 'the tool names its maker').toBeVisible();
          await back(page);
          await expectOpen(page, organization);
          await back(page);
          await expect.poll(() => new URL(page.url()).searchParams.has('node')).toBe(false);
          await expect(organizationsTab).toHaveAttribute('aria-selected', 'true');
          await expect.poll(() => wordIds(choices)).toEqual(openingWords('organization'));
          // Find a word reaches organizations too; clearing it leaves the cloud as it was.
          const search = findBox(page);
          await search.fill(node(organization).label);
          await expect(found(page, organization)).toBeVisible();
          await page.getByRole('button', {name: 'Clear discovery search', exact: true}).click();
          await expect.poll(() => wordIds(choices)).toEqual(openingWords('organization'));
          await word(page, organization).click();
          await expectOpen(page, organization);
          await back(page);
          await expect.poll(() => new URL(page.url()).searchParams.has('node')).toBe(false);
        } finally { await context.close(); await browser.close(); }
      });
    }
    test(`${engine}: without JavaScript the organizations are plain links to their canonical collections`, async ({baseURL}) => {
      const browser = await browserType.launch();
      const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, javaScriptEnabled: false});
      try {
        const page = await context.newPage();
        await page.goto('explore');
        const discovery = explorer(page);
        // Without scripting the filter cannot switch kinds: it is not shown
        // (review 2026-11-12: dead controls), its key to the shapes is, and
        // the organizations are listed as plain links under the words.
        await expect(discovery.getByRole('tab')).toHaveCount(0);
        // "More words" cannot open either, so every opening word shows
        // (review 2026-11-12: a phone hid 14 of the 30 without scripting).
        const opening = discovery.locator('#discovery-words a[data-discovery-node]');
        await expect(opening).toHaveCount(graph.featured.length);
        expect(await opening.evaluateAll((links) => links.filter((link) => !link.checkVisibility()).map((link) => link.textContent)), 'every opening word is visible').toEqual([]);
        await expect(discovery.getByRole('button', {name: /More words/})).toBeHidden();
        await expect(discovery.getByText(/Point at a word/)).toBeHidden();
        await expect(discovery.locator('[class*="scriptNote"] p[class*="markKey"] [data-word-kind]')).toHaveCount(FILTER_TABS.length - 1);
        await expect(discovery.locator('[class*="scriptNote"] p[class*="markKey"]')).toHaveText(FILTER_TABS.slice(1).join(''));
        const fold = discovery.locator('[data-discovery-organizations]');
        await expect(fold.getByRole('link')).toHaveCount(graph.organizations.length);
        const organization = node(graph.organizations[0]!);
        const link = fold.getByRole('link', {name: organization.label, exact: true});
        await expect(link).toHaveAttribute('href', new RegExp(`${escapeRegExp(organization.href!)}$`));
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await link.tap();
        await expect(page).toHaveURL(new RegExp(`${escapeRegExp(organization.href!)}/?$`));
        await expect(page.locator('main h1')).toContainText(organization.label);
      } finally { await context.close(); await browser.close(); }
    });
  }

  test('opening a course keeps its canonical access limitation beside the cost', async ({page}) => {
    const course = 'entry:openai-academy-get-started-with-codex';
    expect(detail(course).costNote).toBeTruthy();
    await page.setViewportSize({width: 360, height: 740});
    await gotoHydrated(page, `explore?node=${encodeURIComponent(codex)}`);
    await expectOpen(page, codex);
    await (await revealRelated(page, course)).click();
    await expectOpen(page, course);
    const what = panel(page).locator('[data-discovery-section="what"]');
    await expect(what).toContainText(detail(course).costNote!);
    await expect(fact(page, 'Cost')).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test('researchers can find a course explicitly named by the agent learning route', async ({page}) => {
    const course = 'entry:cmu-11-768-ai-agents';
    await page.setViewportSize({width: 360, height: 740});
    await gotoHydrated(page, 'explore');
    await findBox(page).fill('CMU 11-768');
    await found(page, course).click();
    await expectOpen(page, course);
    await expect(panel(page).getByRole('heading', {name: 'Do this first', exact: true})).toHaveCount(0);
    await expectPageLink(page, course);
    await pageLink(page).click();
    const entry = page.locator(`#shelf-entry-${course.slice(6)}`);
    await expect(entry).toHaveAttribute('open', '');
    // The row's own summary: since 2026-11-11 its card holds a second one,
    // the "Checked <day> · sources and details" fold.
    await expect(entry.locator('> summary')).toBeInViewport();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  });

  test('technical identities stay distinct in the rendered discovery search', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const input = findBox(page);
    const results = page.locator('#discovery-results [data-discovery-result]');
    await input.fill('C++');
    await expect(results.first()).toHaveAttribute('data-discovery-result', 'entry:tiny-vllm-course');
    await expect(found(page, chatgpt)).toHaveCount(0);
    const cpp = await results.allTextContents();
    await input.fill('C#');
    await expect.poll(() => results.allTextContents()).not.toEqual(cpp);
    await expect(found(page, chatgpt)).toHaveCount(0);
    await input.fill('ChatGPT');
    await expect(found(page, chatgpt)).toBeVisible();
  });

  test('Back restores expanded starting words and connections', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const discovery = explorer(page);
    await discovery.getByRole('button', {name: /^More words/}).click();
    const opening = await wordIds(discovery.locator('[data-discovery-node]'));
    // A tool whose lanes hold more than they show at first ("+N").
    let tool: string | null = null;
    for (const id of graph.featured.filter((other) => node(other).wordKind === 'tool')) {
      await word(page, id).click();
      await expectOpen(page, id);
      if (await discovery.locator('[data-discovery-ring="1"] button[aria-expanded="false"]').count()) {
        tool = id;
        break;
      }
      await back(page);
    }
    if (!tool) throw new Error('An opening tool needs a lane with more connections than it shows at first.');
    const lane = discovery.locator('[data-discovery-ring="1"] button[aria-expanded="false"]').first();
    await lane.click();
    await expect(discovery.locator('[data-discovery-ring="1"] button[aria-expanded="true"]')).toHaveCount(1);
    const shown = await wordIds(discovery.locator('[data-discovery-node]'));
    await discovery.locator('[data-discovery-ring="1"] [data-discovery-node]').first().click();
    await back(page);
    await expectOpen(page, tool);
    await expect(discovery.locator('[data-discovery-ring="1"] button[aria-expanded="true"]')).toHaveCount(1);
    await expect.poll(() => wordIds(discovery.locator('[data-discovery-node]'))).toEqual(shown);
    await back(page);
    await expect(discovery.getByRole('button', {name: /^Fewer words/})).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => wordIds(discovery.locator('[data-discovery-node]'))).toEqual(opening);
  });

  test('a real opportunity remains directly accessible and offers its existing Hub evidence', async ({page}) => {
    await gotoHydrated(page, `explore?node=${encodeURIComponent(opportunity)}`);
    await expectOpen(page, opportunity);
    const links = await panel(page).locator('a[href]').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
    expect(links.some((href) => href.endsWith(detail(opportunity).page.href)), 'opportunity details lead to its existing full Hub guide').toBe(true);
    await expect(nextConnection(page)).toBeVisible();
  });

  test('an existing area guide returns to the same topic in the discovery experience', async ({page}) => {
    await gotoHydrated(page, topicGuide.href!.replace(/^\//, ''));
    const connection = page.locator('main a[href*="node="][href$="#discovery"]').first();
    await expect(connection).toBeVisible();
    await connection.click();
    await expectOpen(page, topicGuide.id);
    await expect(panel(page)).toBeInViewport();
    // The link that was followed is gone with its page: focus goes to the
    // word it opened, in the middle of the words (its card describes it),
    // not back to the top of the document.
    await expect(word(page, topicGuide.id)).toBeFocused();
    await expect(word(page, topicGuide.id)).toHaveAttribute('data-discovery-center', '');
  });
});

test.describe('discovery on a small phone', () => {
  test.use({viewport: {width: 360, height: 740}});

  test('the cloud, deeper detail and related ideas fit the screen and remain touchable', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const assertFits = async () => {
      expect(await overflow(page), 'discovery must not widen the phone').toBeLessThanOrEqual(1);
      const undersized = await explorer(page).locator('[data-discovery-node], [data-discovery-related], [data-discovery-rest], nav[aria-label="Your discovery trail"] button').evaluateAll((buttons) => buttons.filter((button) => {
        const box = button.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && (box.width < 24 || box.height < 24);
      }).map((button) => button.textContent));
      expect(undersized, 'words, chips and trail steps meet the WCAG 2.2 minimum target size').toEqual([]);
    };
    await assertFits();
    await followJourney(page);
    await assertFits();
    // The whole card, as a reader opens it with "More about …".
    await showWholeCard(page);
    await assertFits();
    const related = nextConnection(page);
    const id = (await related.getAttribute('data-discovery-related'))!;
    await related.click();
    await expectOpen(page, id);
    await assertFits();
    await back(page);
    await expectOpen(page, destination);
  });

  // Re-pinned 2026-11-11: the words are one tab stop (a roving tabindex);
  // the arrow keys walk them, so a long view no longer costs dozens of Tab
  // presses.
  test('the word in the middle takes focus; the arrow keys reach its connections, Enter opens one', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const first = journey[0]!;
    await word(page, first).click();
    await expectOpen(page, first);
    await expect(word(page, first)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    const reached = await page.evaluate(() => document.activeElement?.getAttribute('data-discovery-node') ?? null);
    expect(reached, 'ArrowDown reaches a connection').toBeTruthy();
    expect(connections(first), 'it is a word connected to the current selection').toContain(reached);
    const stops = await explorer(page).locator('#discovery-words [data-discovery-node][tabindex="0"]').count();
    expect(stops, 'the words are one tab stop').toBe(1);
    await page.keyboard.press('Enter');
    await expectOpen(page, reached!);
  });
});

test.describe('discovery by keyboard with reduced motion', () => {
  test.use({contextOptions: {reducedMotion: 'reduce'}});

  test('Enter opens a word, announces its detail and keeps controls available without motion', async ({page}) => {
    await gotoHydrated(page, 'explore');
    const first = word(page, journey[0]!);
    await first.focus();
    await expect(first).toBeFocused();
    const visibleFocus = await first.evaluate((element) => {
      const style = getComputedStyle(element);
      return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2) || style.boxShadow !== 'none';
    });
    expect(visibleFocus, 'keyboard focus has a visible outline or ring').toBe(true);
    await page.keyboard.press('Enter');
    await expectOpen(page, journey[0]!);
    // Focus moves to the chosen word in the middle, which the card describes
    // (aria-describedby), so a screen reader hears what opened.
    const announced = await page.evaluate(() => {
      const focus = document.activeElement;
      const described = focus?.getAttribute('aria-describedby');
      return Boolean(focus?.matches('[data-discovery-center]') && described && document.getElementById(described)?.closest('[data-discovery-panel]'));
    });
    expect(announced, 'a changing discovery receives focus and is described by its card').toBe(true);
    const moving = await explorer(page).locator('*').evaluateAll((elements) => elements.filter((element) => {
      const style = getComputedStyle(element);
      return (style.animationName !== 'none' && style.animationDuration.split(',').some((duration) => parseFloat(duration) > 0.01)) || style.transitionDuration.split(',').some((duration) => parseFloat(duration) > 0.01);
    }).map((element) => element.tagName));
    expect(moving, 'reduced motion removes animated discovery transitions').toEqual([]);
    const next = await revealRelated(page, journey[1]!);
    await next.focus();
    await page.keyboard.press('Enter');
    await expectOpen(page, journey[1]!);
    const backButton = explorer(page).getByRole('button', {name: 'Go back one discovery', exact: true});
    await backButton.focus();
    await page.keyboard.press('Enter');
    await expectOpen(page, journey[0]!);
  });
});

test.describe('discovery without JavaScript', () => {
  test.use({javaScriptEnabled: false});

  test('the discovery entry offers real Hub links and the existing field guides remain usable', async ({page}) => {
    await page.goto('explore', {waitUntil: 'domcontentloaded'});
    const discovery = explorer(page);
    await expect(discovery).toBeVisible();
    const fallback = discovery.locator('a[data-discovery-node][href]');
    expect(await fallback.count(), 'the discovery introduction supplies useful links without scripting').toBeGreaterThan(2);
    const entryAnimations = await fallback.evaluateAll((words) => words.reduce((count, element) => count + element.getAnimations().length, 0));
    expect(entryAnimations, 'words are painted and immediately stable when scripts are unavailable').toBe(0);
    const useful = fallback.filter({hasText: /.+/}).first();
    const href = (await useful.getAttribute('href'))!;
    expect(href).toMatch(/\/(docs|explore|landscape|learning|opportunity-navigator)(\/|\?|#|$)/);
    await useful.click();
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByRole('heading', {level: 1})).toBeVisible();
    await page.goto('explore#mcp-and-tools', {waitUntil: 'domcontentloaded'});
    // Without scripting the address chooses the area (:target): its dossier
    // shows, with the way into its guide.
    const guide = page.locator('article#mcp-and-tools').getByRole('link', {name: /^Open the MCP & tool integration guide/});
    await expect(guide).toBeVisible();
    await guide.click();
    await expect(page).toHaveURL(/\/explore\/mcp-and-tools$/);
    await expect(page.getByRole('heading', {level: 1})).toHaveText('MCP & tool integration');
  });
});
