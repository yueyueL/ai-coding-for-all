import fs from 'node:fs';
import path from 'node:path';
import {test, expect, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {EXPLORE_E2E_ROUTES} from './explore-routes';

/**
 * The /explore family in the browser, as the field guide of 2026-10-17 shapes
 * it: the landing (/explore, doors by situation and a tile per area), the
 * eighteen area guides (/explore/<area>, one open chapter each) and the
 * security board (/explore/security), and the doors into them — the navbar,
 * the "See the whole area" line under a selected topic on /landscape and
 * /learning, and the route page each guide names.
 *
 * Every route also runs through the shared hydration, no-javascript,
 * heading-order, console-clean (both themes) and 360px-overflow specs, from
 * the views' own e2e declarations (plugins/explore-views/*.js, via
 * tests/e2e/explore-routes.ts). explore-landing.spec.ts holds the landing's
 * own behaviour (the doors and concise area cards); this file holds the guides, the
 * board and what crosses pages.
 */

const GUIDE = 'explore/rag-and-data';

/** "1,234" → 1234. */
const toNumber = (text: string): number => Number(text.replace(/,/g, ''));

/** The first number of a page's role=status line: "285 of 3713 shown" → 285. */
async function statusCount(page: Page): Promise<number> {
  const status = page.locator('[role="status"]').first();
  await expect(status).toHaveText(/^\s*\d[\d,]* of /, {timeout: 15_000});
  return toNumber(/^\s*(\d[\d,]*) of/.exec((await status.textContent()) ?? '')![1]!);
}

test.describe('the landing and a guide, at every width', () => {
  test("an area's dossier on the map opens its guide as a real page, and Back returns to the map with the area still chosen", async ({page}) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'explore');
      await page.locator('a[data-node="rag-and-data"]').click();
      await page.locator('article[data-dossier="rag-and-data"]').getByRole('link', {name: /^Open the RAG & retrieval guide/}).click();
      await expect(page).toHaveURL(/\/explore\/rag-and-data$/);
      await expect(page.locator('h1')).toHaveText('RAG & retrieval');
      // Choosing an area makes it the stage's one selection (2026-11-11):
      // the address names it as the word topic:<area>.
      await page.goBack();
      await expect(page).toHaveURL(/\/explore\?node=topic%3Arag-and-data$/);
      await expect(page.locator('h1')).toHaveText('Explore the field');
      await expect(page.locator('article[data-dossier="rag-and-data"]')).toBeVisible();
    }
  });

  test("a guide's header shows where the area sits on the map and names its neighbours; the locator lands on the map with that area chosen, the kicker on the field's top", async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore/mcp-and-tools');
    const box = page.locator('main header nav[data-locator-box]');
    const locator = box.locator('a[data-locator]');
    await expect(locator).toBeVisible();
    await expect(locator).toHaveAttribute('href', /\/explore#mcp-and-tools$/);
    await expect(locator).toContainText('See it in the field');
    // The thumbnail and the arrow (the shared Icon since 2026-11-12) are both pictures only.
    for (const svg of await locator.locator('svg').all()) await expect(svg).toHaveAttribute('aria-hidden', 'true');
    // Its neighbours by name, each its own guide, in the guide's own order.
    const names = box.locator('p a');
    expect((await names.allInnerTexts()).sort(), 'the three areas MCP connects to').toEqual(['AI agents', 'AI safety & security', 'Coding with AI']);
    for (const link of await names.all()) await expect(link).toHaveAttribute('href', /\/explore\/[a-z-]+$/);
    await expect(page.locator('main header p', {hasText: 'Explore the field'}).getByRole('link', {name: 'Explore the field'})).toHaveAttribute('href', /\/explore$/);
    await page.mouse.move(0, 0);
    await locator.click();
    // #<area> arrives as the stage's selection, the area's dossier the card
    // (2026-11-11); the card's map shows where it sits.
    await expect(page).toHaveURL(/\/explore\?node=topic%3Amcp-and-tools$/);
    const area = page.locator('article[data-dossier="mcp-and-tools"] h2');
    await expect(area).toBeInViewport();
    await expect(page.locator('[data-thumb-node="mcp-and-tools"]')).toBeVisible();
    await expect(page.locator('article[data-dossier="mcp-and-tools"]')).toBeVisible();
    const covered = await area.evaluate((anchor) => {
      const rect = anchor.getBoundingClientRect();
      const center = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return !center || (!anchor.contains(center) && !center.contains(anchor));
    });
    expect(covered, "the area's name is never covered").toBe(false);
    // On a phone the drawing is left out and the names stay, under the title.
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'explore/mcp-and-tools');
    await expect(page.locator('main header a[data-locator]')).toBeHidden();
    await expect(page.locator('main header nav[data-locator-box] p a').first()).toBeVisible();
  });
});

test.describe('an area guide on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true});

  test('the first screen says what the area is, why it matters to you and one next step, with its time, before any tap', async ({page}) => {
    for (const guide of [GUIDE, 'explore/ai-agents', 'explore/coding-with-a-disability', 'explore/career-and-community']) {
      await gotoHydrated(page, guide);
      // The meaning is the PageHeader's lead since round 3 (inside its <p>).
      await expect(page.locator('main header [data-area-meaning]'), `${guide}: what it is`).toBeInViewport();
      await expect(page.locator('main header p[class*="why"]'), `${guide}: why it matters to you`).toBeInViewport();
      await expect(page.locator('h2#start'), `${guide}: start here`).toBeInViewport();
      await expect(page.locator('section[aria-labelledby="start"] a').first(), `${guide}: the route`).toBeInViewport();
      const step = page.locator('h2#do-this-first');
      if ((await step.count()) > 0) {
        await expect(step, `${guide}: do this first`).toBeInViewport();
        // An activity that states its time says it on the first screen; one
        // that is a heading of a page (coding with a disability's fit check)
        // names what to do.
        const time = page.locator('section[aria-labelledby="do-this-first"] li').first();
        if ((await time.count()) > 0) await expect(time, `${guide}: its time`).toBeInViewport();
      }
      expect(await page.locator('main details[open]').count(), `${guide}: nothing had to be opened`).toBe(0);
    }
  });

  test('every section is open: a reader scrolls, never taps to read; only the long tails fold, behind "Show all N"', async ({page}) => {
    await gotoHydrated(page, 'explore/ai-agents');
    const sections = page.locator('main section[aria-labelledby]');
    expect(await sections.count()).toBeGreaterThanOrEqual(8);
    for (const summary of await page.locator('main summary').allInnerTexts()) {
      expect(summary.trim(), 'only list tails and the method fold').toMatch(/^(Show all [\d,]+ .+|How we chose)$/);
    }
    // A short list shows whole (plugins/lib/fold-rule.js): six people need
    // no "Show all 6".
    await expect(page.locator('section[aria-labelledby="people"] details')).toHaveCount(0);
    // A long tail opens in place, and its first item is a link.
    const tail = page.locator('main section[aria-labelledby] details', {has: page.locator('> summary', {hasText: /^Show all/})}).first();
    await tail.locator('> summary').click();
    await expect(tail).toHaveAttribute('open', '');
    await expect(tail.locator('a').first()).toBeVisible();
  });

  test('a hash deep link lands on its section, in view', async ({page}) => {
    for (const hash of ['learn', 'how-it-fits', 'opportunities', 'next']) {
      await page.goto('about:blank');
      await gotoHydrated(page, `${GUIDE}#${hash}`);
      await expect(page.locator(`[id="${hash}"]`), `#${hash}`).toBeInViewport();
    }
  });
});

test.describe('an area guide at 1440px', () => {
  test.use({viewport: {width: 1440, height: 1000}});

  test('"Read first" and "Do this first" sit beside the chapter and stay in view; "On this page" names every section it shows', async ({page}) => {
    await gotoHydrated(page, GUIDE);
    const card = page.locator('section[aria-labelledby="start"]');
    const content = page.locator('main section[aria-labelledby="parts"]');
    const [cardBox, contentBox] = [(await card.boundingBox())!, (await content.boundingBox())!];
    expect(cardBox.x, 'the card is to the right of the chapter').toBeGreaterThan(contentBox.x + contentBox.width);
    await page.mouse.wheel(0, 2400);
    await expect(card).toBeInViewport();
    const listed = await page.locator('nav[aria-label="On this page"] a').evaluateAll((els) => els.map((el) => el.getAttribute('href')!.slice(1)));
    const sections = await page.locator('main section[aria-labelledby] > h2[id]').evaluateAll((els) => els.map((el) => el.id).filter((id) => !['start', 'do-this-first'].includes(id)));
    expect(listed).toEqual(sections);
  });

  test('the RAG guide shows how it works, ten stages in the route\'s order; a guide with no pipeline shows none', async ({page}) => {
    await gotoHydrated(page, GUIDE);
    const how = page.locator('section[aria-labelledby="how-it-fits"]');
    await expect(how.locator('> h2')).toHaveText('How it works');
    const stages = how.locator('ol > li h3');
    await expect(stages).toHaveCount(10);
    await expect(stages.filter({hasText: 'Extract'})).toHaveCount(1);
    await expect(stages.filter({hasText: 'Review'})).toHaveCount(1);
    const parser = how.locator('ol a[data-explore-count]', {hasText: 'Turn PDFs'});
    await expect(parser.first()).toHaveAttribute('href', /#shelf-group-/);
    // Each group a stage holds names its tools with their cost labels
    // ("which tools for RAG, and which are free?").
    const lines = await how.locator('ol > li li:has(a[data-explore-count])').allInnerTexts();
    expect(lines.length).toBeGreaterThanOrEqual(8);
    for (const line of lines) expect(line, line).toMatch(/Free|Free tier|Freemium|Student offer|Paid|Cost unknown/);
    // A group a stage holds is not listed again under "Tools to try".
    const staged = await how.locator('ol a[data-explore-count]').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    const tools = await page.locator('section[aria-labelledby="parts"] a[data-explore-count]').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    for (const href of staged) expect(tools, `${href} is on a stage and under tools`).not.toContain(href);
    await gotoHydrated(page, 'explore/ai-agents');
    await expect(page.locator('#how-it-fits')).toHaveCount(0);
  });

  test('"How it connects" says how in a sentence, the closest area first; a connection opens its guide, and Back returns', async ({page}) => {
    await gotoHydrated(page, 'explore/mcp-and-tools');
    const connects = page.locator('section[aria-labelledby="next"] li');
    expect(await connects.count()).toBeGreaterThanOrEqual(3);
    await expect(connects.first()).toContainText('AI agents');
    await expect(connects.first()).toContainText('MCP is the standard plug an agent uses');
    for (const text of await connects.allInnerTexts()) expect(text, 'a relation is said, never counted').not.toMatch(/\b\d[\d,]* (entries|shared|in common)\b/);
    const link = connects.first().locator('a[href$="/explore/ai-agents"]');
    await link.click();
    await expect(page).toHaveURL(/\/explore\/ai-agents$/);
    await expect(page.locator('h1')).toHaveText('AI agents');
    await page.goBack();
    await expect(page).toHaveURL(/\/explore\/mcp-and-tools$/);
  });

  test('tools carry their logos and cost labels; people their faces; each picture beside a name a reader can see', async ({page}) => {
    test.slow();
    for (const guide of [GUIDE, 'explore/ai-agents', 'explore/web-development']) {
      await gotoHydrated(page, guide);
      const costs = await page.locator('section[aria-labelledby="parts"] li[class*="named"]:visible').allInnerTexts();
      expect(costs.length, `${guide}: tools are named`).toBeGreaterThan(0);
      for (const item of costs) expect(item, `${guide}: "${item}" says its cost`).toMatch(/Free|Free tier|Freemium|Student offer|Paid|Cost unknown/);
      const pictures = await page.locator('main [data-logo-state], main [class*="face"]').evaluateAll((els) =>
        els
          // Shown now: a picture inside a closed "Show all" tail is not
          // (checkVisibility sees the closed <details>; a box size does not).
          .filter((el) => el.checkVisibility())
          // The name itself (a link), not a monogram or a cost label.
          .map((el) => ({name: el.closest('li')?.querySelector<HTMLElement>('a')?.innerText.trim() ?? '', hidden: el.getAttribute('aria-hidden')})),
      );
      expect(pictures.length).toBeGreaterThanOrEqual(6);
      for (const picture of pictures) {
        expect(picture.name.length, `${guide}: a picture with no visible name`).toBeGreaterThan(1);
        expect(picture.hidden, `${guide}: a picture beside its name is decorative`).toBe('true');
      }
      expect(await page.locator('section[aria-labelledby="people"] [class*="face"]').count(), `${guide}: faces beside the people`).toBeGreaterThan(0);
    }
  });

  test('no heading on a guide holds a number', async ({page}) => {
    for (const guide of [GUIDE, 'explore/ai-agents', 'explore/data-and-sql']) {
      await gotoHydrated(page, guide);
      for (const heading of await page.locator('main h1, main h2').allInnerTexts()) expect(heading, `${guide}: "${heading}"`).not.toMatch(/\d/);
    }
  });

  test('the tools a guide names are "Tools to try", not "Tools people use": they are picks, not a count of users', async ({page}) => {
    // "Tools people use" claimed popularity beside a How we chose that says
    // nothing is ranked by size or popularity (promises judge P14).
    for (const guide of [GUIDE, 'explore/ai-agents']) {
      await gotoHydrated(page, guide);
      await expect(page.locator('main h2#parts')).toHaveText('Tools to try');
      // Every link to the section says it the same way: "On this page", and
      // on the RAG guide the pipeline's pointer to the tools on no stage.
      const links = page.locator('main a[href="#parts"]');
      expect(await links.count()).toBeGreaterThan(0);
      for (const text of await links.allInnerTexts()) expect(text.trim()).toBe('Tools to try');
    }
  });

  test('the keyboard reaches "On this page" with a visible focus ring, and Enter follows it', async ({page}) => {
    await gotoHydrated(page, GUIDE);
    let reached: {href: string | null; outline: string; width: number} | null = null;
    for (let presses = 0; presses < 60 && !reached; presses++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active?.closest('nav[aria-label="On this page"]')) return null;
        const style = getComputedStyle(active);
        return {href: active.getAttribute('href'), outline: style.outlineStyle, width: parseFloat(style.outlineWidth)};
      });
    }
    expect(reached, 'Tab never reached "On this page"').not.toBeNull();
    expect(reached!.href).toMatch(/^#/);
    expect(reached!.outline).not.toBe('none');
    expect(reached!.width).toBeGreaterThanOrEqual(1);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${reached!.href}$`));
  });
});

test.describe('an area guide without JavaScript', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, javaScriptEnabled: false});

  test('every section is there and readable, and a "Show all" tail opens', async ({page}) => {
    await page.goto(GUIDE, {waitUntil: 'domcontentloaded'});
    for (const id of ['start', 'parts', 'learn', 'people', 'opportunities', 'next']) await expect(page.locator(`h2#${id}`), `#${id}`).toBeVisible();
    expect(await page.locator('main summary h2, main summary h3, main summary [role="heading"]').count()).toBe(0);
    const tail = page.locator('section[aria-labelledby="parts"] details');
    await tail.locator('> summary').click();
    await expect(tail.locator('a').first()).toBeVisible();
  });
});

test.describe('shared-model rules in the page', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('a guardrail group link opens that group on its shelf page, its count in view — not the closed shelf', async ({page}) => {
    await gotoHydrated(page, 'explore/ai-safety-security');
    const link = page.locator('main a[data-explore-count][href*="#shelf-group-ai-application-safety-guardrails-"]').first();
    // Lists show a few and fold the rest behind "Show all N". When new rows
    // put other jobs first (the October discovery pass added four security
    // tools), the guardrail group sits in that fold: open it as a reader would.
    if (!(await link.isVisible())) {
      const fold = link.locator('xpath=ancestor::details[1]');
      await expect(fold).toHaveCount(1);
      await fold.locator(':scope > summary').click();
    }
    await expect(link).toBeVisible();
    const href = (await link.getAttribute('href'))!;
    const count = Number(await link.getAttribute('data-explore-count'));
    const id = decodeURIComponent(href.split('#')[1]!);
    await link.click();
    const group = page.locator(`details[id="${id}"]`);
    await expect(group).toHaveAttribute('open', '');
    const heading = group.locator(':scope > summary');
    await expect(heading).toBeInViewport();
    await expect(heading).toContainText(String(count));
  });

  // "Read first", not "Start here" (review 2026-11-12): the route is reading,
  // and "Do this first" beside it is the card's one first step.
  test('"Read first" is the area\'s ordered route, and says when it covers only one part of the area', async ({page}) => {
    for (const [guide, title] of [
      ['explore/web-development', 'Read first, on one part of it'],
      ['explore/career-and-community', 'Read first, on one part of it'],
      [GUIDE, 'Read first'],
    ] as const) {
      await gotoHydrated(page, guide);
      await expect(page.locator('h2#start')).toHaveText(title);
      await expect(page.locator('section[aria-labelledby="start"] a')).toHaveAttribute('href', /\/docs\//);
    }
  });

  test('"Do this first" gives the time, device, cost and account the activity\'s own page states', async ({page}) => {
    await gotoHydrated(page, 'explore/rag-and-data');
    const step = page.locator('section[aria-labelledby="do-this-first"]');
    const link = step.locator('a').first();
    // Each fact's own words, without the label a screen reader hears first.
    const facts = await step.locator('li').evaluateAll((els) =>
      els.map((li) => [...li.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join('').trim()),
    );
    expect(facts.length).toBeGreaterThanOrEqual(3);
    const href = (await link.getAttribute('href'))!;
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href.replace(/^.*\/docs\//, '/docs/')}$`));
    const opening = (await page.locator('article .markdown > p').filter({hasText: 'Time:'}).first().innerText()).replace(/\s+/g, ' ');
    for (const fact of facts.filter((text) => !text.startsWith('Experimental'))) {
      expect(opening.toLowerCase(), `"${fact}" is the page's own words`).toContain(fact.toLowerCase().slice(0, 18));
    }
  });

  test('every guide gives "Do this first" its time, device, cost and account — or says it has no activity yet', async ({page}) => {
    // The disability guide's card read "A five-minute fit check →" and
    // nothing more, and two guides had no "Do this first" while their How we
    // chose described one (explore judge D5).
    for (const guide of ['explore/coding-with-a-disability', 'explore/building-accessible-software', 'explore/model-customization']) {
      await gotoHydrated(page, guide);
      const step = page.locator('section[aria-labelledby="do-this-first"]');
      await expect(step, `${guide}: a "Do this first"`).toHaveCount(1);
      const facts = await step.locator('li').count();
      if (facts > 0) {
        expect(facts, `${guide}: time, device, cost and account`).toBeGreaterThanOrEqual(4);
        await expect(page.locator('main'), `${guide}: How we chose says whose words they are`).toContainText('in our words');
      } else {
        await expect(step).toContainText('no hands-on activity for this area yet');
        await expect(page.locator('main')).toContainText('so there is no “Do this first”');
      }
    }
  });

  test('a level with nothing mainly about the area says so, with the link to all that touch it', async ({page}) => {
    await gotoHydrated(page, 'explore/mcp-and-tools');
    const learn = page.locator('section[aria-labelledby="learn"]');
    await expect(learn).toContainText('Nothing at this level is mainly about MCP & tool integration yet.');
    await expect(learn.locator('a[href$="/learning?topic=mcp-and-tools&level=newcomer"]')).toContainText('that touch it');
  });

  test('"Ways in" opens with the Opportunity Navigator, and each program says who can apply in plain words', async ({page}) => {
    await gotoHydrated(page, 'explore/career-and-community');
    const ways = page.locator('section[aria-labelledby="opportunities"]');
    await expect(ways.locator('a').first()).toHaveAttribute('href', /\/opportunity-navigator$/);
    const items = await ways.locator('li:visible').allInnerTexts();
    expect(items.length).toBeGreaterThanOrEqual(3);
    // Each says it in the words its record gives — a list's words, or the
    // record's own sentence (explore judge D1) — as the module carries them.
    const guide = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'explore-pages', 'default', 'explore-topic-career-and-community.json'), 'utf8'),
    ) as {waysIn: {shown: Array<{name: string; who: string[]}>}};
    for (const entry of guide.waysIn.shown) {
      const item = items.find((text) => text.includes(entry.name));
      expect(item, `${entry.name} is listed`).toBeTruthy();
      for (const words of entry.who) expect(item!, `${entry.name} says who can apply`).toContain(words);
    }
    await expect(ways).not.toContainText('names a region');
    await expect(ways).not.toContainText(/open to you/i);
  });

  test('on the disability guide, a program whose record says who it is for says so — never "not recorded"', async ({page}) => {
    // BIT Academy's record says "Professionals with disabilities", and the
    // AccessComputing Student Team's eligibility fact names students with
    // disabilities; both read "Who can apply is not recorded" (explore D1).
    await gotoHydrated(page, 'explore/coding-with-a-disability');
    const ways = page.locator('section[aria-labelledby="opportunities"]');
    await expect(ways).toContainText(/with disabilities/);
  });
});

test.describe('no /explore page gives a heading a Docusaurus hash link, a zero-width tab stop', () => {
  for (const route of EXPLORE_E2E_ROUTES) {
    test(`${route.name}: no a.hash-link on its headings`, async ({page}) => {
      await gotoHydrated(page, route.path);
      expect(await page.locator('main h2').count(), route.path).toBeGreaterThanOrEqual(2);
      await expect(page.locator('main a.hash-link')).toHaveCount(0);
    });
  }
});

test.describe('the guides\' fixes of 2026-09-29, kept', () => {
  test('People names those for no one language or place first, and still names the rest after them', async ({page}) => {
    // Web development named four single-language educators before Blake
    // Watson (2026-09-29); Start with already ordered its picks this way.
    await gotoHydrated(page, 'explore/web-development');
    const people = page.locator('section[aria-labelledby="people"]');
    const names = people.locator('li a[href*="/people#person-"]');
    await expect(names.first()).toHaveText('Blake Watson');
    expect(await names.count()).toBeGreaterThanOrEqual(4);
    await expect(page.locator('main')).toContainText('those for one language or place after the rest');
  });
});

test('WebKit exposes every section heading of a guide as a heading, outside any control (what VoiceOver reads)', async ({baseURL}) => {
  test.slow();
  let browser;
  try {
    browser = await webkit.launch();
  } catch (error) {
    // As in access-and-weight.spec.ts: in CI a WebKit that cannot launch is a
    // failure, not a skip, or the pipeline goes green without the check.
    if (process.env.CI) throw new Error(`WebKit could not launch in CI: ${String(error)}`);
    test.skip(true, 'WebKit is not installed — run: npx playwright install webkit');
    return;
  }
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    await page.goto(new URL(GUIDE, baseURL).href, {waitUntil: 'networkidle'});
    const sections = await page.locator('main section[aria-labelledby]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const id = node.getAttribute('aria-labelledby')!;
        const heading = node.querySelector(':scope > h2');
        return {id, heading: heading?.id === id, inControl: Boolean(heading?.closest('summary, button, [role="button"]'))};
      }),
    );
    expect(sections.length).toBeGreaterThanOrEqual(8);
    for (const section of sections) expect(section.heading && !section.inControl, `#${section.id}: its own h2, outside any control`).toBe(true);
    // WebKit's own accessibility objects (the Web Inspector protocol's
    // DOM.getAccessibilityPropertiesForNode, through Playwright's WebKit
    // session): each section heading is role=heading, level 2, not ignored.
    // The session is Playwright's internals; if an upgrade moves it, this
    // says so in CI rather than passing silently.
    const internals = page as unknown as {_connection?: {toImpl?: (x: unknown) => any}};
    const impl = internals._connection?.toImpl?.(page);
    const session = impl?.delegate?._session ?? impl?._delegate?._session;
    if (!session) {
      if (process.env.CI) throw new Error('Playwright no longer exposes the WebKit session this check reads');
      test.info().annotations.push({type: 'skipped-part', description: 'WebKit accessibility objects not reachable in this Playwright'});
      return;
    }
    await session.send('DOM.getDocument');
    const handles = await page.locator('main section[aria-labelledby] > h2').elementHandles();
    for (const handle of handles) {
      const objectId = internals._connection!.toImpl!(handle)._objectId;
      const {nodeId} = await session.send('DOM.requestNode', {objectId});
      const {properties} = await session.send('DOM.getAccessibilityPropertiesForNode', {nodeId});
      const id = await handle.getAttribute('id');
      expect({exists: properties.exists, role: properties.role, level: properties.headingLevel, ignored: Boolean(properties.ignored)}, `#${id}`).toEqual({
        exists: true,
        role: 'heading',
        level: 2,
        ignored: false,
      });
    }
  } finally {
    await browser.close();
  }
});

test.describe('the security board', () => {
  test('it names no opportunity whose date is within two weeks of its build, and says how many a list leaves to the group\'s page', async ({page}) => {
    await gotoHydrated(page, 'explore/security');
    const main = page.locator('main');
    const text = (await main.textContent()) ?? '';
    const namedFrom = /is named only when that date is at least two weeks after this page was built \((\d{4}-\d{2}-\d{2}) or later\)/.exec(text.replace(/\s+/g, ' '));
    expect(namedFrom, 'the method says the first day a named window may end on').not.toBeNull();
    // Every date beside a named entry, open disclosures or not.
    const dates = (await main.locator('li[class*="piece"] [data-explore-date-passed], li[class*="piece"] span[class*="deadline"]').allTextContents())
      .map((value) => /\d{4}-\d{2}-\d{2}/.exec(value)?.[0])
      .filter((value): value is string => Boolean(value));
    for (const date of dates) expect(date >= namedFrom![1], `a named window ends ${date}, before ${namedFrom![1]}`).toBe(true);
    for (const note of await main.locator('p[class*="heldBack"]').allTextContents()) {
      expect(note.replace(/\s+/g, ' ')).toMatch(new RegExp(`^\\d+ more, closing before ${namedFrom![1]} or already closed, (is|are) on the group’s page\\.$`));
    }
  });

  test('on a phone its habit rows start closed and open one at a time', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'explore/security');
    const rows = page.locator(BOARD_ROWS);
    expect(await rows.count()).toBeGreaterThanOrEqual(8);
    expect(await page.locator(`${BOARD_ROWS}[open]`).count()).toBe(0);
    // The whole closed card is the control: a tap on the heading (whose
    // point the summary's layer covers) opens it.
    const box = (await page.locator('[data-habit] > h3').first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 3, box.y + box.height / 2);
    await expect(rows.first()).toHaveAttribute('open', '');
    expect(await page.locator(`${BOARD_ROWS}[open]`).count()).toBe(1);
  });

  test('on a wide screen every row is open, as a matrix', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'explore/security');
    const rows = page.locator(BOARD_ROWS);
    expect(await rows.count()).toBeGreaterThanOrEqual(8);
    expect(await page.locator(`${BOARD_ROWS}:not([open])`).count()).toBe(0);
  });

  test('every tool, lab, standard and program it names says what it costs, as recorded', async ({page}) => {
    // About 200 names and not one cost, on a board that invites beginners in
    // ("New to this?") while every guide prints one (explore judge D4).
    await gotoHydrated(page, 'explore/security');
    const board = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'explore-pages', 'default', 'explore-security.json'), 'utf8'),
    );
    const costs = new Map<string, string | null>();
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') {
        const node = value as Record<string, unknown>;
        if (typeof node.id === 'string' && typeof node.href === 'string' && 'cost' in node) costs.set(node.id, node.cost as string | null);
        Object.values(node).forEach(walk);
      }
    };
    walk(board);
    expect(costs.size, 'the board names its entries with their costs').toBeGreaterThan(50);
    await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
    const entries = await page.locator('[data-habit] [class*="entry_"]').evaluateAll((els) =>
      els.map((el) => ({text: el.querySelector('a')?.textContent ?? '', cost: el.querySelector('[class*="costTag"]')?.textContent ?? null})),
    );
    expect(entries.length).toBeGreaterThan(100);
    const words: Record<string, string> = {free: 'Free', 'free-tier': 'Free tier', freemium: 'Freemium', student: 'Student offer', paid: 'Paid', unknown: 'Cost unknown'};
    expect(entries.filter((entry) => !entry.cost), 'names with no cost beside them').toEqual([]);
    for (const entry of entries) expect(Object.values(words), `${entry.text}: ${entry.cost}`).toContain(entry.cost);
  });

  test('a dated window says the day in the maps\' words, "Closes 31 Oct", never the raw date', async ({page}) => {
    // It said "Has a deadline — 2026-10-31" while every map says "Closes 31
    // Oct" (explore judge D12).
    const board = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'explore-pages', 'default', 'explore-security.json'), 'utf8'),
    );
    const dated: Array<{id: string; lifecycleDate: string}> = [];
    const walk = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') {
        const node = value as Record<string, unknown>;
        if (node.window === 'dated' && typeof node.lifecycleDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(node.lifecycleDate)) {
          dated.push({id: node.id as string, lifecycleDate: node.lifecycleDate});
        }
        Object.values(node).forEach(walk);
      }
    };
    walk(board);
    test.skip(dated.length === 0, 'no dated window is named on the board at this build');
    const {lifecycleDate} = dated[0]!;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    await page.clock.setFixedTime(new Date(`${lifecycleDate.slice(0, 8)}01T09:00:00Z`));
    await gotoHydrated(page, 'explore/security');
    const main = page.locator('main');
    await expect(main).toContainText(`Closes ${Number(lifecycleDate.slice(8, 10))} ${months[Number(lifecycleDate.slice(5, 7)) - 1]}`);
    await expect(main).not.toContainText(`— ${lifecycleDate}`);
  });

  test('at 360px every target in the board is 24px, or spaced as WCAG 2.5.8 allows', async ({page}) => {
    // The judged defect: the entry links in a cell were 20px tall on a 22px
    // pitch, and 88 of 143 undersized targets failed the spacing exception.
    await page.setViewportSize({width: 360, height: 740});
    await gotoHydrated(page, 'explore/security');
    await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
    const result = await page.evaluate(() => {
      // Every link, summary and button in <main> with a box; one inside a
      // <p> is in a sentence (the inline exception) and is not counted.
      const boxes = [...document.querySelectorAll<HTMLElement>('main a, main summary, main button')]
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => {
          const r = e.getBoundingClientRect();
          return {e, x: r.left, y: r.top + scrollY, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + scrollY + r.height / 2};
        });
      const counted = boxes.filter((b) => !b.e.closest('p'));
      const small = counted.filter((b) => b.w < 24 || b.h < 24);
      const failing: string[] = [];
      for (const s of small) {
        for (const o of boxes) {
          if (o === s || o.e.contains(s.e) || s.e.contains(o.e)) continue;
          const dx = Math.max(o.x - s.cx, 0, s.cx - (o.x + o.w));
          const dy = Math.max(o.y - s.cy, 0, s.cy - (o.y + o.h));
          const hitsBox = dx * dx + dy * dy < 144;
          const hitsCircle = (o.w < 24 || o.h < 24) && (o.cx - s.cx) ** 2 + (o.cy - s.cy) ** 2 < 576;
          if (hitsBox || hitsCircle) {
            failing.push(`${Math.round(s.w)}x${Math.round(s.h)} "${(s.e.textContent ?? '').trim().slice(0, 30)}"`);
            break;
          }
        }
      }
      const entries = [...document.querySelectorAll<HTMLElement>('[data-habit] li a:not([data-explore-count])')].filter((e) => e.getClientRects().length > 0);
      return {counted: counted.length, failing, entries: entries.length, shortest: Math.min(...entries.map((e) => e.getBoundingClientRect().height))};
    });
    expect(result.counted).toBeGreaterThan(200);
    expect(result.failing, 'undersized targets whose 24px circle touches another target').toEqual([]);
    expect(result.entries).toBeGreaterThan(100);
    expect(result.shortest, 'every entry link in a cell is itself 24px tall').toBeGreaterThanOrEqual(24);
  });

  test('each habit heading is a heading outside its disclosure, so a closed row keeps it', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'explore/security');
    await expectHeadingsOutsideSummaries(page);
  });

  test('WebKit: each habit heading is outside its summary and found as a heading while the rows are closed', async ({baseURL}) => {
    // VoiceOver is WebKit's reader, and WebKit exposes a <summary> as a
    // button whose contents it flattens, so a heading inside one is lost to
    // heading navigation. Playwright 1.62 has no view of WebKit's native tree
    // (page.accessibility is gone), so this holds the structure that avoids
    // the flattening, in WebKit itself. Launched directly, as in
    // access-and-weight.spec.ts: the suite has no WebKit project.
    test.slow();
    let browser;
    try {
      browser = await webkit.launch();
    } catch (error) {
      if (process.env.CI) throw new Error(`WebKit could not launch in CI, so the heading check did not run: ${String(error)}`);
      test.skip(true, 'WebKit is not installed — run: npx playwright install webkit');
      return;
    }
    try {
      const page = await browser.newPage({viewport: {width: 390, height: 844}});
      await page.goto(`${baseURL}explore/security`, {waitUntil: 'load', timeout: 60_000});
      await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 20_000});
      await expectHeadingsOutsideSummaries(page);
    } finally {
      await browser.close();
    }
  });

  test('a link to a habit (the chapter links each one) opens its row with the heading just under the navbar', async ({page}) => {
    // The site's html {scroll-padding-top} already clears the navbar; a
    // navbar-sized scroll-margin on top of it landed the row 76px low.
    for (const width of [390, 1440]) {
      await page.setViewportSize({width, height: width > 900 ? 900 : 844});
      const id = 'read-commands-before-you-run-them';
      await page.goto('explore');
      await gotoHydrated(page, `explore/security#${id}`);
      const heading = page.locator(`[data-habit] > h3[id="${id}"]`);
      await expect(heading.locator('xpath=../details')).toHaveAttribute('open', '');
      const navbar = (await page.locator('.navbar').boundingBox())!;
      const box = (await heading.boundingBox())!;
      expect(box.y, `${width}px: the heading is below the navbar (and the column heads)`).toBeGreaterThanOrEqual(navbar.y + navbar.height - 1);
      expect(box.y, `${width}px: and not far below it`).toBeLessThan(navbar.y + navbar.height + 60);
    }
  });

  test('without JavaScript, the "Also see" pointer opens the row that holds its group and shows the group', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 390, height: 844}});
    const page = await context.newPage();
    await page.goto('explore/security');
    const from = page.locator('[data-habit]', {has: page.locator('p', {hasText: /^Also see/})});
    await expect(from).toHaveCount(1);
    await from.locator('> details > summary').click();
    await expect(from.locator('> details')).toHaveAttribute('open', '');
    const pointer = from.locator('p', {hasText: /^Also see/}).locator('a').first();
    await expectPointerLands(page, pointer);
    await context.close();
  });

  test('without JavaScript, each "look under" pointer above the board opens its row and shows its group', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 390, height: 844}});
    const page = await context.newPage();
    await page.goto('explore/security');
    const pointers = page.locator('#the-habits ~ p a[href^="#"], section[aria-labelledby="the-habits"] > p a[href^="#"]');
    const count = await pointers.count();
    expect(count).toBeGreaterThanOrEqual(2);
    for (let at = 0; at < count; at += 1) {
      await page.goto('explore/security');
      await expectPointerLands(page, pointers.nth(at));
    }
    await context.close();
  });

  test('with JavaScript, the "Also see" pointer lands on its group, open, at 390 and 1440', async ({page}) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({width, height: width > 900 ? 900 : 844});
      await gotoHydrated(page, 'explore/security');
      const from = page.locator('[data-habit]', {has: page.locator('p', {hasText: /^Also see/})});
      if ((await from.locator('> details').getAttribute('open')) === null) await from.locator('> details > summary').click();
      await expectPointerLands(page, from.locator('p', {hasText: /^Also see/}).locator('a').first());
    }
  });

  // Re-pinned 2026-11-11: an empty cell of the matrix is a quiet dash
  // (heard as "Nothing here yet"), and the board invites a suggestion once,
  // at its foot, instead of in every empty cell.
  test('a row\'s empty columns: said once for the row on a phone, a quiet dash in each cell on the matrix, one invitation at the foot', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'explore/security');
    const rowsWithNote = page.locator('[data-habit]:has(dd[data-empty-note])');
    const withNote = await rowsWithNote.count();
    expect(withNote, 'the board has rows with empty columns (the judges counted 10 empty cells)').toBeGreaterThan(0);
    for (let at = 0; at < withNote; at += 1) {
      const row = rowsWithNote.nth(at);
      const note = row.locator('dd[data-empty-note]');
      await row.locator('> details > summary').click();
      await expect(note).toBeVisible();
      await expect(row.locator('dt:visible', {hasText: /^Nothing here yet$/})).toHaveCount(1);
      await expect(note.locator('a'), 'no link in every gap').toHaveCount(0);
      await row.locator('> details > summary').click();
    }
    const foot = page.locator('[data-board-foot]');
    await expect(foot.getByRole('link', {name: 'Suggest a resource', exact: true})).toHaveAttribute('href', /\/docs\/help\/suggest-a-resource$/);
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore/security');
    await expect(page.locator('[data-habit] dd[data-empty-note]').first()).toBeHidden();
    const cells = page.locator('[data-habit] [data-none-yet]:visible');
    expect(await cells.count(), 'each empty cell of the matrix shows a dash').toBeGreaterThanOrEqual(withNote);
    for (const cell of (await cells.all()).slice(0, 3)) {
      await expect(cell).toHaveText(/—\s*Nothing here yet/);
      await expect(cell.locator('a')).toHaveCount(0);
    }
    await expect(page.locator('[data-board-foot]').getByRole('link', {name: 'Suggest a resource', exact: true})).toBeVisible();
  });

  test('every group link on the board lands on its group, open, with the count the link prints in view', async ({page}) => {
    // Each link carries the count its group's heading prints
    // (data-explore-count) and points at the group's own anchor (S4). The
    // first link to each page is a fresh load — the arrival a reader makes,
    // and the one a late diagram above the group used to spoil (three
    // red-team groups on /docs/tools/evals-observability landed below the
    // viewport at 1440px) — and the rest follow as in-page jumps.
    test.slow();
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore/security');
    const links = await page.locator('main [data-habit] a[data-explore-count][href*="#shelf-group-"]').evaluateAll((all) => {
      const seen = new Map<string, number>();
      for (const a of all) seen.set(a.getAttribute('href')!, Number(a.getAttribute('data-explore-count')));
      return [...seen.entries()];
    });
    expect(links.length).toBeGreaterThanOrEqual(20);
    const byPage = new Map<string, Array<[string, number]>>();
    for (const [href, count] of links) {
      const [path, id] = href.split('#') as [string, string];
      byPage.set(path, [...(byPage.get(path) ?? []), [decodeURIComponent(id), count]]);
    }
    for (const [path, groups] of byPage) {
      for (const [index, [id, count]] of groups.entries()) {
        if (index === 0) {
          await page.goto(`${path}#${id}`);
          await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 15_000});
          await page.waitForLoadState('networkidle');
        } else {
          await page.evaluate((hash) => {
            window.location.hash = hash;
          }, id);
        }
        const group = page.locator(`details[id="${id}"]`);
        await expect(group, `${path}#${id}`).toHaveAttribute('open', '');
        const heading = group.locator(':scope > summary');
        await expect(heading, `${path}#${id}`).toBeInViewport();
        await expect(heading, `${path}#${id}`).toContainText(count.toLocaleString('en-US'));
      }
    }
  });
});

/** The board's rows: each habit's disclosure (the heading sits beside it). */
const BOARD_ROWS = '[data-enhanced="true"] > [data-habit] > details';

/** Every habit heading on the board is an h3 outside any <summary>, visible
 * while its row is closed, found by role and level, and named by its row's
 * summary (aria-labelledby), so a list of buttons still names each habit. */
async function expectHeadingsOutsideSummaries(page: Page): Promise<void> {
  const rows = page.locator('[data-habit]');
  const count = await rows.count();
  expect(count).toBeGreaterThanOrEqual(9);
  expect(await page.locator('[data-habit] > details[open]').count(), 'on a phone the rows start closed').toBe(0);
  expect(await page.locator('main summary h1, main summary h2, main summary h3, main summary h4').count(), 'no heading inside a summary').toBe(0);
  for (let at = 0; at < count; at += 1) {
    const row = rows.nth(at);
    const heading = row.locator('> h3');
    await expect(heading).toBeVisible();
    const name = ((await heading.textContent()) ?? '').trim();
    await expect(page.getByRole('heading', {level: 3, name, exact: true})).toBeVisible();
    const id = await heading.getAttribute('id');
    expect(id).toBe(await row.getAttribute('data-habit'));
    expect(await row.locator('> details > summary').getAttribute('aria-labelledby')).toMatch(new RegExp(`^${id} `));
  }
}

/** Click a pointer and expect its group, inside a row, to be shown: the
 * target is inside the row's disclosure (not the row itself), every
 * disclosure around it is open, and it is in the viewport. */
async function expectPointerLands(page: Page, pointer: ReturnType<Page['locator']>): Promise<void> {
  const href = (await pointer.getAttribute('href'))!;
  expect(href).toMatch(/^#.+--/);
  const id = decodeURIComponent(href.slice(1));
  await pointer.scrollIntoViewIfNeeded();
  await pointer.click();
  await expect(page).toHaveURL(new RegExp(`#${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
  const group = page.locator(`[id="${id}"]`);
  await expect(group).toBeVisible();
  await expect(group).toBeInViewport();
  const closed = await group.evaluate((element) => {
    const out: string[] = [];
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement && !node.open) out.push(node.className);
    }
    return out;
  });
  expect(closed, `every disclosure around #${id} is open`).toEqual([]);
  expect(await group.evaluate((element) => Boolean(element.closest('[data-habit] > details'))), 'the target is inside a row').toBe(true);
}

test.describe('the doors', () => {
  // "Explore" is its own word in the bar since 2026-11-11; it was "Explore
  // the field", the first door inside the Browse menu.
  test('the navbar\'s Explore link opens /explore, "Explore the field"', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 800});
    await gotoHydrated(page, 'docs/learn');
    const door = page.locator('.navbar__inner').getByRole('link', {name: 'Explore', exact: true});
    await expect(door).toBeVisible();
    await door.click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.locator('h1')).toHaveText('Explore the field');
  });

  test('/landscape?topic=rag-and-data keeps deeper area guidance in a native disclosure', async ({page}) => {
    test.slow();
    await gotoHydrated(page, 'landscape?topic=rag-and-data');
    const door = page.locator('main [data-area-guide-link] a');
    const guides = page.locator('[data-landscape-guides]');
    await expect(guides).toHaveCount(1);
    await expect(guides).not.toHaveAttribute('open', '');
    await expect(door).not.toBeVisible();
    await guides.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(door).toBeVisible();
    await expect(door).toHaveCount(1);
    await expect(door).toHaveText('See the whole area: RAG & retrieval →');
    await expect(door).toHaveAttribute('href', /\/explore\/rag-and-data$/);
    await door.click();
    await expect(page).toHaveURL(/\/explore\/rag-and-data$/);
    await expect(page.locator('h1')).toHaveText('RAG & retrieval');
  });

  test('/learning?topic=mcp-and-tools offers the whole area; with no topic, no line', async ({page}) => {
    await gotoHydrated(page, 'learning?topic=mcp-and-tools');
    const door = page.locator('main [data-area-guide-link] a');
    await expect(door).toHaveCount(1);
    await expect(door).toHaveText('See the whole area: MCP & tool integration →');
    await expect(door).toHaveAttribute('href', /\/explore\/mcp-and-tools$/);
    await gotoHydrated(page, 'learning');
    await expect(page.locator('main [data-area-guide-link]')).toHaveCount(0);
  });

  test('the page a guide names as the Hub\'s page for its area links back to the guide, and Back returns', async ({page}) => {
    await gotoHydrated(page, 'docs/learn/retrieval-and-grounded-generation');
    const door = page.locator('article [data-area-guide-link] a');
    await expect(door).toHaveCount(1);
    await expect(door).toHaveText('See the whole area on one page: RAG & retrieval →');
    await expect(door).toHaveAttribute('href', /\/explore\/rag-and-data$/);
    await door.focus();
    await expect(door).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/explore\/rag-and-data$/);
    await expect(page.locator('h1')).toHaveText('RAG & retrieval');
    await page.goBack();
    await expect(page).toHaveURL(/\/docs\/learn\/retrieval-and-grounded-generation$/);
  });

  test('a page two guides name links back to both; a page no guide names carries no line', async ({page}) => {
    await gotoHydrated(page, 'docs/handbook/understand/how-ai-coding-models-actually-work');
    const line = page.locator('article [data-area-guide-link]');
    await expect(line).toHaveCount(1);
    await expect(line).toHaveText('See the whole area on one page: How LLMs work → or Model customization & post-training →');
    expect(await line.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href')!.replace(/^.*\/explore\//, '')))).toEqual([
      'llm-foundations',
      'model-customization',
    ]);
    await gotoHydrated(page, 'docs/learn');
    await expect(page.locator('[data-area-guide-link]')).toHaveCount(0);
  });
});

test.describe('the landing and the guides agree, search finds the guides, and /landscape lands on its anchor', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('the landing and a guide say the same connections, in the same words', async ({page}) => {
    await gotoHydrated(page, 'explore');
    // One fold under the stage since 2026-11-11.
    const connections = page.locator('details#how-the-areas-connect');
    await connections.locator(':scope > summary').click();
    const onLanding = await connections.locator('li').evaluateAll((items) => items.flatMap((item) => {
      const pair = [...item.querySelectorAll('a')].map((anchor) => anchor.getAttribute('href')!.replace(/^.*\/explore\//, ''));
      if (pair.length !== 2 || !pair.includes('rag-and-data')) return [];
      return [{
        other: pair.find((topic) => topic !== 'rag-and-data')!,
        text: item.querySelector('[class*="connectionText"]')!.textContent!.trim(),
      }];
    }).sort((a, b) => a.other.localeCompare(b.other)));
    expect(onLanding.length).toBeGreaterThanOrEqual(3);
    await gotoHydrated(page, GUIDE);
    const inGuide = await page.locator('section[aria-labelledby="next"] li').evaluateAll((els) =>
      els.map((el) => ({
        other: el.querySelector('a')!.getAttribute('href')!.replace(/^.*\/explore\//, ''),
        text: el.querySelector('span[class*="connectionText"]')!.textContent!.trim(),
      })).sort((a, b) => a.other.localeCompare(b.other)),
    );
    expect(inGuide).toEqual(onLanding);
  });

  const firstResults = async (page: Page, query: string): Promise<string[]> => {
    await gotoHydrated(page, `search?q=${encodeURIComponent(query)}`);
    const links = page.locator('main article h2 a');
    await expect(links.first()).toBeVisible({timeout: 15_000});
    return (await links.evaluateAll((els) => els.slice(0, 3).map((el) => el.getAttribute('href') ?? ''))).map((href) => href.split('?')[0]!);
  };

  test('search: an area\'s whole name puts its guide first; a bare acronym keeps its explainer first, then the guide', async ({page}) => {
    test.slow();
    for (const [query, route] of [
      ['AI agents', '/explore/ai-agents'],
      ['machine learning', '/explore/machine-learning'],
      ['Evaluation', '/explore/ai-evaluation'],
      ['Coding with AI', '/explore/ai-assisted-coding'],
      ['security board', '/explore/security'],
    ] as const) {
      expect((await firstResults(page, query))[0], query).toMatch(new RegExp(`${route}$`));
    }
    const mcp = await firstResults(page, 'MCP');
    expect(mcp[0], 'MCP: the explainer').toMatch(/\/docs\/tools\/mcp-servers$/);
    expect(mcp[1], 'MCP: then its area guide').toMatch(/\/explore\/mcp-and-tools$/);
    // One more word and nothing is promoted.
    expect((await firstResults(page, 'MCP servers'))[0]).not.toMatch(/\/explore\//);
  });

  test('/landscape?topic=<area>#opportunities lands on the Opportunities panel once the filter has applied; Back and Forward still work', async ({page}) => {
    test.slow();
    // The panel's heading is on screen and below the sticky filter bar, where
    // it can be read.
    const inView = async () =>
      page.locator('section#opportunities').evaluate((el) => {
        const top = el.getBoundingClientRect().top;
        const bar = document.querySelector('[data-landscape-filter-bar]');
        const below = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
        return top >= below - 1 && top <= window.innerHeight / 2;
      });
    // A fresh visit.
    await gotoHydrated(page, 'landscape?topic=rag-and-data#opportunities');
    await expect.poll(inView, {timeout: 15_000}).toBe(true);
    await page.waitForTimeout(1500);
    expect(await inView(), 'still there once the page has settled').toBe(true);
    // From the guide's link, then Back and Forward.
    await gotoHydrated(page, GUIDE);
    await page.locator('main a[href$="/landscape?topic=rag-and-data#opportunities"]').first().click();
    await expect(page).toHaveURL(/\/landscape\?topic=rag-and-data#opportunities$/);
    await expect.poll(inView, {timeout: 15_000}).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/\/explore\/rag-and-data$/);
    await expect(page.locator('h1')).toHaveText('RAG & retrieval');
    await page.goForward();
    await expect(page).toHaveURL(/\/landscape\?topic=rag-and-data#opportunities$/);
    await expect(page.locator('section#opportunities')).toBeAttached();
    // On a phone, where tiles above the panel grow after the filter has
    // applied, the panel stays where the page put it.
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape?topic=rag-and-data#opportunities');
    await expect.poll(inView, {timeout: 15_000}).toBe(true);
    await page.waitForTimeout(2500);
    expect(await inView(), 'still there once the tiles above have grown').toBe(true);
  });
});

test('one count basis: the numbers a guide prints beside its links are the ones /landscape and /learning show', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 1440, height: 1000});
  await gotoHydrated(page, GUIDE);
  const count = async (selector: string) => Number(await page.locator(selector).first().getAttribute('data-explore-count'));
  const onMap = await count('main a[data-explore-count][href$="/landscape?topic=rag-and-data"]');
  const onLearning = await count('main a[data-explore-count][href$="/learning?topic=rag-and-data"]');
  const newcomerRung = await count('main a[data-explore-count][href$="/learning?topic=rag-and-data&level=newcomer"]');
  await expect(page.locator('main a[href$="/landscape?topic=rag-and-data"]').first()).toContainText(`${onMap.toLocaleString('en-US')} tools, courses and programs in RAG & retrieval on the Landscape`);
  // What the destinations show once they have hydrated and applied the filter.
  await gotoHydrated(page, 'landscape?topic=rag-and-data');
  expect(await statusCount(page), '/landscape?topic=rag-and-data').toBe(onMap);
  await gotoHydrated(page, 'learning?topic=rag-and-data');
  expect(await statusCount(page), '/learning?topic=rag-and-data').toBe(onLearning);
  await gotoHydrated(page, 'learning?topic=rag-and-data&level=newcomer');
  expect(await statusCount(page), '/learning?topic=rag-and-data&level=newcomer').toBe(newcomerRung);
});
