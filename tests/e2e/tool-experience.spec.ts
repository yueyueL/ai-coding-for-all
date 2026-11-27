import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// A connected tool guide is a repository page (2026-10-26): header, About,
// and tabs — Overview · Start · Learn · Access · Compare (by question since
// 2026-11-11) — over one panel at a
// time. Every tab is an address (#tool-try, #tool-learn, #tool-access,
// #tool-related); without JavaScript all panels are stacked.
for (const width of [360, 1280]) {
  test(`a newcomer can try ChatGPT, compare it, then follow Codex and Claude Code (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    const requested: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt');
    const repo = page.locator('[data-tool-experience="entry:chatgpt"]');
    // The header says whose tool it is and opens the real site.
    await expect(repo.locator('[data-tool-header]')).toContainText('OpenAI');
    await expect(repo.locator('[data-entry-official]')).toHaveAttribute('href', 'https://chatgpt.com/');
    // The guide is the first panel; the others wait behind their tabs.
    await expect(page.locator('#tool-guide')).toBeVisible();
    await expect(page.locator('#tool-related')).toBeHidden();
    const tabs = page.locator('[data-tool-tabs]');
    await tabs.getByRole('link', {name: /^Start/}).click();
    await expect(page).toHaveURL(/#tool-try$/);
    const tryPanel = page.locator('#tool-try');
    await expect(tryPanel).toBeVisible();
    await expect(page.locator('#tool-guide')).toBeHidden();
    // The task's own steps, with the prompt it quotes.
    await expect(tryPanel).toContainText('Ask it to explain something');
    await expect(tryPanel).toContainText('Explain what happens when I type a web address');
    await tryPanel.locator('[data-tool-first]').click();
    await expect(page).toHaveURL(/\/tutorials\/first-steps\/your-first-conversation-with-an-ai$/);
    await expect(page.locator('h1')).toHaveText('Your first conversation with an AI');
    await page.goBack();
    await expect(page.locator('#tool-try')).toBeVisible();
    await tabs.getByRole('link', {name: /^Learn/}).click();
    await expect(page.locator('#tool-learn')).toBeVisible();
    await expect(page.locator('#tool-learn').getByRole('link', {name: 'Under 18: what you can actually sign up for'})).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), 'learning titles must fit the phone').toBe(false);
    await tabs.getByRole('link', {name: /^Compare/}).click();
    await expect(page).toHaveURL(/#tool-related$/);
    const compare = page.locator('#tool-related [data-tool-compare]');
    await expect(compare).toBeVisible();
    // A real comparison: facts side by side, only the rows that differ.
    await expect(compare.getByRole('rowheader', {name: 'Account'})).toBeVisible();
    await expect(compare).toContainText('No account needed');
    // On a narrow column one neighbour at a time is set beside ChatGPT.
    const pickCodex = compare.getByRole('button', {name: 'Codex', exact: true});
    if (await pickCodex.isVisible()) await pickCodex.click();
    await compare.getByRole('link', {name: 'Codex', exact: true}).click();
    await expect(page.locator('h1')).toHaveText(/Codex/);
    const codex = page.locator('[data-tool-experience="entry:openai-codex"]');
    await codex.locator('[data-tool-tabs]').getByRole('link', {name: /^Start/}).click();
    await expect(codex.locator('#tool-try')).toContainText('45–75 minutes');
    await expect(codex.locator('#tool-try')).toContainText('Computer');
    await expect(codex.locator('#tool-try')).toContainText('Experimental — testing incomplete');
    await codex.locator('[data-tool-tabs]').getByRole('link', {name: /^Compare/}).click();
    const pickClaude = codex.locator('[data-tool-compare]').getByRole('button', {name: 'Claude Code', exact: true});
    if (await pickClaude.isVisible()) await pickClaude.click();
    await codex.locator('[data-tool-compare]').getByRole('link', {name: 'Claude Code', exact: true}).click();
    const claude = page.locator('[data-tool-experience="entry:claude-code"]');
    await claude.locator('[data-tool-tabs]').getByRole('link', {name: /^Learn/}).click();
    await expect(claude.getByRole('link', {name: 'Claude Code in Action (Anthropic Academy)'})).toBeVisible();
    await claude.getByRole('link', {name: 'Claude Code in Action (Anthropic Academy)'}).click();
    await expect(page).toHaveURL(/\/courses#shelf-entry-anthropic-claude-code-in-action$/);
    await page.goBack();
    await expect(claude.getByRole('link', {name: 'Claude Code in Action (Anthropic Academy)'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    expect(requested.filter((url) => /explore-outline|landscape(?:-facts|-search-tokens)?\.[a-f\d]+\.js/.test(url)), 'a tool journey must not download the discovery graph or the full catalogue').toEqual([]);
  });

  test(`a student sees the real eligibility and returns to their access choice (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'docs/tools/editors/github-copilot#tool-access');
    const access = page.locator('[data-tool-experience] #tool-access');
    // A link to the old anchor opens the Access tab.
    await expect(access).toBeVisible();
    await expect(page.locator('a[data-tool-tab="tool-access"]')).toHaveAttribute('aria-current', 'true');
    await expect(access).toContainText('at least 13');
    await expect(access).toContainText('degree- or diploma-granting');
    await access.getByRole('link', {name: 'GitHub Student Developer Pack'}).click();
    await expect(page.locator('h1')).toHaveText('GitHub Student Developer Pack');
    await page.goBack();
    await expect(access).toBeVisible();
  });
}

// "Who can use it" (2026-10-27, owner: important regional or eligibility
// restrictions immediately discoverable where they affect a decision): the
// limits ChatGPT's record states — the countries it is offered in and the
// age its terms set — are quoted in the header, on the first screen; the
// full sentences stay under Access. Craft refinement (critique fix 5): the
// region links the list it names. CHANGED (round 3, one header order for
// tools and entries): the block comes BEFORE "Open …" at every width, in the
// source as on screen — who can use it is read before the button that sends
// you there, as an entry's "Who and where" is; "Access checked" stays beside
// or under Open. (Round 1 had put it after Open and the date on a phone.)
for (const width of [360, 1280]) {
  test(`a tool's country and age limits are in its header, quoted from its record (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt');
    // CHANGED 2026-11-11 (the fact sheet): the limits are the sheet's
    // "Where and age" row, marked by the attention stripe, not a box with a
    // heading of its own; the quoted lines and their order are unchanged.
    const limits = page.locator('[data-tool-header] [data-tool-limits]');
    await expect(limits.locator('dt')).toHaveText('Where and age');
    await expect(limits.locator('[data-limit="region"]')).toContainText('OpenAI-supported countries and territories');
    // The list it names, so a reader can check their own country.
    await expect(limits.locator('[data-limit="region"] [data-limit-source]')).toHaveAttribute('href', 'https://help.openai.com/en/articles/7947663-chatgpt-supported-countries');
    await expect(limits.locator('[data-limit="terms"]')).toHaveText('Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission.');
    await expect(limits).toBeInViewport({ratio: 1});
    // One order at every width: the limits, then Open with its check date.
    const open = (await page.locator('[data-tool-header] [data-entry-official]').boundingBox())!;
    const block = (await limits.boundingBox())!;
    expect(block.y + block.height, 'who can use it comes before the button').toBeLessThanOrEqual(open.y + 1);
    const checked = page.locator('[data-tool-header] [data-entry-official] ~ p').first();
    await expect(checked).toContainText('Access checked');
    expect((await checked.boundingBox())!.y, 'the check date travels with Open').toBeGreaterThanOrEqual(open.y - 1);
    const order = await page.evaluate(() => {
      const all = [...document.querySelectorAll('[data-tool-header] a')];
      const at = (selector: string) => all.indexOf(document.querySelector(`[data-tool-header] ${selector}`)!);
      return {open: at('[data-entry-official]'), terms: at('[data-tool-limits] a[href="#tool-access"]')};
    });
    expect(order.terms, 'focus meets the limits before Open, as the eye does').toBeLessThan(order.open);
    // The same words are the record's, under Access, in full.
    const quoted = await limits.locator('li > span').evaluateAll((spans) =>
      spans.map((span) => [...span.childNodes].filter((node) => !(node instanceof HTMLAnchorElement)).map((node) => node.textContent).join('').trim()),
    );
    await limits.getByRole('link', {name: 'Full access terms'}).click();
    await expect(page).toHaveURL(/#tool-access$/);
    const record = page.locator('#tool-access [data-tool-access-notes]');
    await expect(record).toBeVisible();
    for (const text of quoted) await expect(record).toContainText(text);
    // The Access tab's "Where" links the same list.
    await expect(record.locator('[data-region-source]')).toHaveAttribute('href', 'https://help.openai.com/en/articles/7947663-chatgpt-supported-countries');
  });
}

test('a tool whose record states no limit gets no "Who can use it" block', async ({page}) => {
  // VS Code's record names no country or age; Firebase's region is a data
  // location ("Global; you choose a data location per product"). Copilot's
  // record has stated GitHub's age and trade-controls sentences since
  // 2026-10-27 (copied from its guide), so it now gets the block, below.
  for (const route of ['docs/tools/editors/vs-code', 'docs/tools/backend-data/firebase']) {
    await gotoHydrated(page, route);
    await expect(page.locator('[data-tool-header] h1')).toBeVisible();
    await expect(page.locator('[data-tool-limits]'), route).toHaveCount(0);
  }
  await gotoHydrated(page, 'docs/tools/editors/github-copilot');
  await expect(page.locator('[data-tool-limits] [data-limit="terms"]').first()).toContainText('13 or older');
  // Round 3: "trade controls" is a place limit (plugins/lib/tool-limits.js),
  // so the countries GitHub's trade-controls page names reach the header,
  // the whole sentence as the record has it.
  await expect(page.locator('[data-tool-limits] [data-limit="terms"]').nth(1)).toHaveText(/^GitHub's trade-controls page says Copilot may not be sold or exported without authorization to Cuba, Iran, North Korea, Russia, Belarus, or the Crimea\/Sevastopol, Donetsk and Luhansk regions of Ukraine, and that this list can change \(checked \d{4}-\d{2}-\d{2}\)\.$/);
  // With no region shown, an age sentence keeps its country clause: Replit's
  // "U.S. sanctions clause" is quoted with its age (critique fix 1).
  await gotoHydrated(page, 'docs/tools/app-builders/replit');
  await expect(page.locator('[data-tool-limits] [data-limit="terms"]')).toHaveText(/^Replit's terms require you to be at least 13, .*a U\.S\. sanctions clause, .*\(checked \d{4}-\d{2}-\d{2}\)\.$/);
  // A long sentence beside a region is cut at a clause, never paraphrased:
  // "…" says the record goes on.
  await gotoHydrated(page, 'docs/tools/chat-assistants/gemini');
  await expect(page.locator('[data-tool-limits] [data-limit="terms"]')).toHaveText('Personal accounts normally require age 13 or the local minimum …');
});

// Compare sets the ages side by side (critique fix 9): 13 for ChatGPT and
// Gemini, 18 for Claude, each quoted from that tool's record, "Not recorded"
// where its record states none.
test('Compare sets each tool\'s age limit beside the others, quoted from its record', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt#tool-related');
  const row = page.locator('#tool-related [data-tool-compare] tr', {has: page.getByRole('rowheader', {name: 'Age in its terms'})});
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Users must be at least 13 or the local consent age');
  await expect(row).toContainText('The consumer terms set a minimum age of 18');
});

// The tab row on a phone (critique fix 6): either every tab fits, or the
// first one that does not is cut through its middle — never an edge hidden
// under the fade, which made "Guide · Try it · Learn · Access" read as the
// whole row at 390px.
for (const width of [320, 360, 390, 430]) {
  test(`the tab row shows there is more at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    for (const route of ['docs/tools/chat-assistants/chatgpt', 'docs/tools/hosting-deployment/vercel']) {
      await gotoHydrated(page, route);
      const list = page.locator('[data-tool-tabs] ul').first();
      await expect(list.locator('a[data-tool-tab]').first()).toBeVisible();
      await expect.poll(async () => list.evaluate((row) => {
        const edge = row.getBoundingClientRect().right;
        const tabs = [...row.querySelectorAll('a[data-tool-tab]')].map((tab) => tab.getBoundingClientRect());
        const cut = tabs.find((tab) => tab.right > edge + 0.5);
        return cut ? Math.round(((edge - cut.left) / cut.width) * 100) : 100;
      }), `${route}: the first tab past the edge is cut through its middle`).toBeGreaterThanOrEqual(25);
      const shown = await list.evaluate((row) => {
        const edge = row.getBoundingClientRect().right;
        const tabs = [...row.querySelectorAll('a[data-tool-tab]')].map((tab) => tab.getBoundingClientRect());
        const cut = tabs.find((tab) => tab.right > edge + 0.5);
        return cut ? (edge - cut.left) / cut.width : 0;
      });
      expect(shown, `${route}: and not so little of it is hidden that it reads as whole`).toBeLessThanOrEqual(0.75);
    }
  });
}

test('Cursor offers a real guided task, its course and the research evidence in their tabs', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/editors/cursor');
  const tabs = page.locator('[data-tool-tabs]');
  // "Try it first" names the task; the Try it tab shows its steps.
  await expect(page.locator('[data-tool-try-first]').getByRole('link', {name: /^Change code you didn't write/})).toHaveAttribute('href', /\/tutorials\/basics\/change-code-you-didnt-write$/);
  await tabs.getByRole('link', {name: /^Start/}).click();
  await expect(page.locator('#tool-try').getByRole('link', {name: 'Plan one small change'})).toHaveAttribute('href', /change-code-you-didnt-write#3-plan-one-small-change$/);
  await tabs.getByRole('link', {name: /^Learn/}).click();
  const learn = page.locator('#tool-learn');
  // The guide's own "Free learning from the maker" is in this tab too since
  // 2026-11-11, so the record's row is found in the list.
  await expect(learn.locator('#tool-courses').getByRole('link', {name: 'Cursor Learn'})).toBeVisible();
  await expect(learn).not.toContainText('METR');
  await tabs.getByRole('link', {name: /^Compare/}).click();
  await expect(page.locator('#tool-related')).toContainText('Research and evidence');
  await expect(page.locator('#tool-related').getByRole('link', {name: 'Early-2025 AI on experienced maintainers'})).toBeVisible();
});

// 2026-11-11: the tabs are cut by question and each guide section sits in
// the tab that asks it; an old heading link opens that tab at the heading,
// and the outline lists the whole guide by tab.
test('the outline and old heading links open the tab that holds the heading', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt#tool-learn');
  await expect(page.locator('#tool-learn')).toBeVisible();
  for (const [id, panel] of [['free-and-affordable-access', 'tool-access'], ['how-to-access-it', 'tool-try'], ['why-its-here', 'tool-guide'], ['related', 'tool-related']]) {
    await page.evaluate((hash) => { window.location.hash = hash; }, id);
    await expect(page.locator(`#${panel}`), `#${id} opens ${panel}`).toBeVisible();
    await expect(page.locator(`a[data-tool-tab="${panel}"]`)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  const outline = page.locator('[data-tool-tabs] details');
  await outline.locator('summary').click();
  await expect(outline.getByRole('list', {name: 'Access tab'}).getByRole('link', {name: 'Free and affordable access'})).toBeVisible();
  await outline.getByRole('link', {name: 'How to access it'}).click();
  await expect(page.locator('#tool-try')).toBeVisible();
  await expect(page.locator('#how-to-access-it')).toBeFocused();
});

test('connected guides stay usable with scripts disabled', async ({browser}) => {
  const context = await browser.newContext({baseURL: String(test.info().project.use.baseURL), javaScriptEnabled: false, viewport: {width: 360, height: 900}});
  const page = await context.newPage();
  try {
    await page.goto('docs/tools/terminal-agents/claude-code');
    const repo = page.locator('[data-tool-experience]');
    // Every panel is in the page, stacked, without JavaScript.
    await expect(repo.locator('#tool-try')).toContainText('Experimental — testing incomplete');
    await expect(repo.getByRole('link', {name: 'Claude Code in Action (Anthropic Academy)'})).toBeVisible();
    await repo.locator('#tool-related').getByRole('link', {name: 'Codex', exact: true}).first().click();
    await expect(page.locator('h1')).toHaveText(/Codex/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  } finally { await context.close(); }
});

// Round 3 (S4, P3): one header order for a tool and an entry, written in the
// source as it is on screen, so focus and sight agree — the name's row with
// "Ask an AI" at its end, what it is, the facts (the cost as the site's
// CostLabel), who can use it, then "Open …" with its check date. The
// actions came first in the source and were moved by CSS order, so at 390px
// Tab went Open → what we check → Ask → back up to "Made by"; Gemini's Open
// wrapped under its name beside an 800px check line.
for (const width of [390, 1280]) {
  test(`a tool header reads in one order, on screen as in the source (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    for (const route of ['docs/tools/editors/github-copilot', 'docs/tools/chat-assistants/gemini']) {
      await gotoHydrated(page, route);
      const header = page.locator('[data-tool-header]');
      // CHANGED 2026-11-12 (review round 1): "Ask an AI" ends the trail's
      // line above the name at every width, and is first in the header's
      // source, so it comes first here too.
      const parts = ['.copy-page-actions > summary', 'h1', ':scope > p:not([data-tool-try-line])', '[data-tool-facts]', '[data-tool-limits]', '[data-entry-official]'];
      const tops: number[] = [];
      for (const part of parts) tops.push((await header.locator(part).first().boundingBox())!.y);
      for (let i = 1; i < tops.length; i++) expect(tops[i]!, `${route}: ${parts[i]} after ${parts[i - 1]}`).toBeGreaterThan(tops[i - 1]!);
      // Closed native details can give their hidden menu links an offsetParent.
      // Measure the controls the browser actually renders, then follow their
      // real Tab order so an action folded behind Ask is not a phantom stop.
      const controls = header.locator('a[href], summary, button');
      const stops = await controls.evaluateAll((elements) => elements.flatMap((element, index) =>
        element.checkVisibility({visibilityProperty: true})
          ? [{index, top: Math.round(element.getBoundingClientRect().top)}]
          : []));
      for (let i = 1; i < stops.length; i++) expect(stops[i]!.top, `${route}: focus stop ${i + 1} is not above stop ${i}`).toBeGreaterThanOrEqual(stops[i - 1]!.top - 24);
      expect(stops.length, `${route}: the header has keyboard controls`).toBeGreaterThan(0);
      await controls.nth(stops[0]!.index).focus();
      for (let i = 0; i < stops.length; i++) {
        await expect(controls.nth(stops[i]!.index), `${route}: Tab follows the visible header order`).toBeFocused();
        if (i + 1 < stops.length) await page.keyboard.press('Tab');
      }
      // The cost is the site's one cost label. CHANGED 2026-11-11: the facts
      // are a sheet of label and value, so every value starts on one edge
      // (the dot-in-the-icons'-column rule belonged to the icon line).
      await expect(header.locator('[data-fact="cost"] [data-cost="freemium"]')).toHaveText('Freemium');
      const edges = await header.locator('[data-tool-facts] > [data-fact] > dd').evaluateAll((values) => values.map((dd) => Math.round(dd.getBoundingClientRect().left)));
      expect(new Set(edges).size, `${route}: the values share one edge per column`).toBeLessThanOrEqual(width >= 997 ? 2 : 1);
      // "Ask an AI" is the site's control height (36px with a mouse; this
      // test's phone is not a touch device either).
      expect(Math.round((await header.locator('.copy-page-actions > summary').boundingBox())!.height)).toBe(36);
    }
  });
}

// Round 4: on a wide screen the lead stays on its own line under the name's
// row. Its 48rem max-width clamped its 100% flex basis, so from 1600px it fit
// on the name's row: Copilot's lead jumped from 316,179 (1440) to 1086,132
// (1920), with "Ask an AI" floating between the name and the lead.
// CHANGED 2026-11-12 (review round 1): Ask ends the trail's line above the
// name, at the article's right edge, on every width.
test('a tool\'s lead keeps its own line under the name on a wide screen', async ({page}) => {
  for (const width of [1600, 1920]) {
    await page.setViewportSize({width, height: 900});
    for (const route of ['docs/tools/editors/github-copilot', 'docs/tools/chat-assistants/claude', 'docs/tools/chat-assistants/gemini']) {
      await gotoHydrated(page, route);
      const header = page.locator('[data-tool-header]');
      const name = (await header.locator('h1').boundingBox())!;
      const ask = (await header.locator('.copy-page-actions > summary').boundingBox())!;
      const trail = (await page.locator('article nav.theme-doc-breadcrumbs').boundingBox())!;
      const lead = (await header.locator(':scope > p:not([data-tool-try-line])').first().boundingBox())!;
      const headerBox = (await header.boundingBox())!;
      expect(Math.abs(ask.y + ask.height / 2 - (trail.y + trail.height / 2)), `${route} at ${width}px: Ask on the trail's line`).toBeLessThan(6);
      expect(Math.abs(ask.x + ask.width - (headerBox.x + headerBox.width)), `${route} at ${width}px: Ask ends the line`).toBeLessThanOrEqual(1);
      expect(ask.y + ask.height, `${route} at ${width}px: Ask is above the name`).toBeLessThanOrEqual(name.y);
      expect(lead.y, `${route} at ${width}px: the lead starts below the name`).toBeGreaterThanOrEqual(name.y + name.height);
    }
  }
});

// Round 3 refinement (fixes 1, 2): on a phone the name keeps its words whole
// and "Ask an AI" is never left alone at the right edge. The page's
// `overflow-wrap: anywhere` let the title shrink to one letter's width, so
// at 360px Gemini read "Gemi / ni" and Claude Code "Clau / de / Cod / e";
// and Ask, after a label line, took a third line of its own at the right
// edge (26 of the 61 guides at 320px). Every guide, every phone width: a
// word of the name or its maker lies on one line, and Ask either ends the
// labels' line or starts a line of its own at the gutter (since 2026-11-12:
// Ask ends the trail's line above the name). And (fix 5) the
// facts grid leaves no short fact alone on its row: 7 guides with no maker
// fact ended [language | empty] above the long "where it runs".
const toolRoutes: string[] = (JSON.parse(readFileSync(join(process.cwd(), '.docusaurus', 'tool-experiences', 'default', 'manifest.json'), 'utf8')) as {href?: string}[])
  .flatMap((tool) => (tool.href ? [tool.href.replace(/^\//, '')] : []));
test('every tool header on a phone: names keep their words whole, Ask an AI ends the trail\'s line, the facts share one edge', async ({page}) => {
  test.setTimeout(Math.max(120_000, toolRoutes.length * 4_000));
  expect(toolRoutes.length, 'the guides listed').toBeGreaterThanOrEqual(50);
  const problems: string[] = [];
  for (const route of toolRoutes) {
    await page.setViewportSize({width: 430, height: 900});
    await gotoHydrated(page, route);
    for (const width of [430, 390, 360, 320]) {
      await page.setViewportSize({width, height: 900});
      const found = await page.locator('[data-tool-header]').evaluate((header) => {
        const out: string[] = [];
        // A word broken across lines: its letters lie on more than one line.
        for (const element of [header.querySelector('h1'), header.querySelector(':scope > span > [data-entry-maker]')]) {
          if (!element) continue;
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent ?? '';
            for (const match of text.matchAll(/\S+/g)) {
              const tops = new Set<number>();
              const range = document.createRange();
              for (let k = 0; k < match[0].length; k++) {
                range.setStart(node, match.index! + k);
                range.setEnd(node, match.index! + k + 1);
                const box = range.getClientRects()[0];
                if (box && box.width) tops.add(Math.round(box.top));
              }
              if (tops.size > 1) out.push(`"${match[0]}" breaks across lines`);
            }
          }
        }
        // CHANGED 2026-11-12 (review round 1): Ask ends the trail's line
        // above the name, so it is never alone under it; the trail's link
        // stops short of it.
        const ask = header.querySelector('.copy-page-actions > summary')!.getBoundingClientRect();
        const trailRight = Math.max(0, ...[...document.querySelectorAll('article nav.theme-doc-breadcrumbs a')]
          .filter((link) => link.getClientRects().length).map((link) => link.getBoundingClientRect().right));
        const name = header.querySelector('h1')!.getBoundingClientRect();
        if (Math.abs(ask.right - header.getBoundingClientRect().right) > 1) out.push('Ask an AI does not end the trail\'s line');
        if (ask.bottom > name.top + 1) out.push('Ask an AI is not above the name');
        if (trailRight > ask.left + 1) out.push('the trail runs under Ask an AI');
        // CHANGED 2026-11-11: the facts are one column of label and value on
        // a phone (the two-to-a-row pairing is gone), so the rule is that
        // every value starts on the one edge and none runs past the header.
        const right = header.getBoundingClientRect().right;
        const lefts = new Set<number>();
        for (const value of header.querySelectorAll<HTMLElement>('[data-tool-facts] > [data-fact] > dd')) {
          const box = value.getBoundingClientRect();
          lefts.add(Math.round(box.left));
          if (box.right > right + 1) out.push(`the ${value.parentElement!.dataset.fact} value runs past the header`);
        }
        if (lefts.size > 1) out.push(`the fact values start on ${lefts.size} edges`);
        return out;
      });
      problems.push(...found.map((problem) => `${route} at ${width}px: ${problem}`));
    }
  }
  expect(problems).toEqual([]);
});

// Review round 1 (2026-11-12): a phone's first screen says what the tool
// can see and change. ChatGPT's two rows ended at 931px on a 390×844 phone
// ("Ask an AI" had a line of its own under the name, and each row repeated
// "as a chat assistant").
test('what a tool can see and change is on a 390px phone\'s first screen', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  for (const route of ['docs/tools/chat-assistants/chatgpt', 'docs/tools/terminal-agents/claude-code']) {
    await gotoHydrated(page, route);
    const change = (await page.locator('[data-tool-facts] [data-fact="change"]').boundingBox())!;
    expect(change.y + change.height, `${route}: "Can change" ends on the first screen`).toBeLessThanOrEqual(844);
    await expect(page.locator('[data-tool-facts] [data-fact="see"] dt')).toHaveText('Can see');
    await expect(page.locator('[data-tool-facts] [data-fact="change"] dt')).toHaveText('Can change');
  }
});

// Round 3 (P2, tool-tabs-clipped-laptop): the five tabs fit from 390px on a
// phone and at every laptop width (the right column moves under the guide
// below 1160px, and the tabs drop their icons below 1300px); at 320px the
// row still scrolls, and a focused tab is scrolled fully into view, clear of
// the fade (its ring was half under it).
for (const width of [390, 430, 1024, 1180, 1280]) {
  test(`all five tabs fit at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    for (const route of ['docs/tools/editors/github-copilot', 'docs/tools/chat-assistants/chatgpt']) {
      await gotoHydrated(page, route);
      const list = page.locator('[data-tool-tabs] ul').first();
      await expect(list.locator('a[data-tool-tab]')).toHaveCount(5);
      await expect.poll(() => list.evaluate((row) => row.scrollWidth - row.clientWidth), `${route}: every tab in view`).toBeLessThanOrEqual(1);
      if (width >= 997) {
        expect((await page.locator('#tool-guide').boundingBox())!.width, `${route}: the guide has a reading width`).toBeGreaterThanOrEqual(480);
      }
    }
  });
}

test('at 320px a focused tab is scrolled clear of the fade', async ({page}) => {
  await page.setViewportSize({width: 320, height: 800});
  await gotoHydrated(page, 'docs/tools/editors/github-copilot');
  const list = page.locator('[data-tool-tabs] ul').first();
  await expect(list).toHaveAttribute('data-fade-end', '');
  const compare = list.locator('a[data-tool-tab="tool-related"]');
  await compare.focus();
  await expect.poll(() => list.evaluate((row) => {
    const tab = row.querySelector('a[data-tool-tab="tool-related"]')!.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    const fade = row.hasAttribute('data-fade-end') ? 24 : 0;
    return tab.left >= box.left - 0.5 && tab.right <= box.right - fade + 0.5;
  }), 'Compare is in full view').toBe(true);
});

// 2026-11-11: comparison is in view on every tab ("Beside it" in the rail,
// at each panel's foot on a phone), and the reader chooses the tools — up
// to four beside this one, the limit said before it is hit.
test('a reader sees similar tools beside every tab and chooses what to compare', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'docs/tools/terminal-agents/claude-code#tool-access');
  const beside = page.locator('[data-tool-rail] [data-tool-beside]');
  await expect(beside).toBeVisible();
  await expect(beside.locator('li')).toHaveCount(3);
  // A reason every tool shown shares is said once, under the heading, not on
  // each row (first-visit review 2026-11-27, ux-9: "Paired with Claude Code by
  // our editors" three times over crowded out the cost).
  const generated = join(process.cwd(), '.docusaurus', 'tool-experiences', 'default');
  const own = (JSON.parse(readFileSync(join(generated, 'manifest.json'), 'utf8')) as {module: string; href?: string | null}[])
    .find((tool) => tool.href === '/docs/tools/terminal-agents/claude-code')!;
  const shown = (JSON.parse(readFileSync(join(generated, own.module), 'utf8')) as {tools: {why?: {via?: string}}[]}).tools.slice(0, 3);
  const said = beside.locator('[data-tool-beside-why]');
  // An editors' pairing is worded by the page's own tool alone, whatever the
  // track: three of them are one reason.
  if (shown.every((tool) => tool.why?.via === 'explore')) await expect(said).toHaveText('Paired with Claude Code by our editors');
  if (await said.count()) await expect(beside.getByText((await said.innerText()).trim(), {exact: true}), 'said once, not on each row').toHaveCount(1);
  await beside.locator('[data-tool-compare-all]').click();
  await expect(page.locator('#tool-related')).toBeVisible();
  // Compare takes the page's width: the rail steps out.
  await expect(page.locator('[data-tool-rail]')).toBeHidden();
  const compare = page.locator('#tool-related [data-tool-compare]');
  const heads = compare.locator('thead th');
  const before = await heads.count();
  const chooser = compare.locator('[data-tool-compare-chooser]');
  await chooser.locator('summary').click();
  await expect(chooser.locator('[data-compare-limit]')).toContainText('Up to 4 beside Claude Code');
  // Full at four: the rest wait, and the note says why.
  if (before - 1 >= 4) {
    await expect(chooser.getByRole('checkbox', {name: 'Gemini CLI', exact: true})).toBeDisabled();
    await expect(chooser.locator('[data-compare-limit]')).toContainText('Remove one to add another.');
    await chooser.getByRole('checkbox', {checked: true}).first().uncheck();
    await expect(heads).toHaveCount(before - 1);
  }
  await chooser.getByRole('checkbox', {name: 'Gemini CLI', exact: true}).check();
  await expect(compare.locator('thead')).toContainText('Gemini CLI');
  await expect(compare.getByRole('rowheader', {name: 'What it can change'}).or(compare.locator('p', {hasText: 'what it can change'}))).toHaveCount(1);
});
