import fs from 'node:fs';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// ROUND 2 (2026-10-27): the Opportunities pillar's finders open with answers,
// not a form, and its three surfaces read as siblings.
//
// Before: the Navigator opened on five questions and a closed "Browse every…"
// fold — nothing to read until the form was answered, two screens of selects
// on a phone — and the Language Navigator on one select and a closed fold
// (SITE-REVIEW item 11). The Navigator, Closing soon and the Opportunity
// guides had three headers and two widths (item 12), and a cost had five
// treatments across them (item 14).

// DISCOVERY ROUND (2026-10-30). CHANGED: the Navigator no longer opens on the
// first question's answers ("What do you need?", eight rows with one pick
// each). It opens on "Who are you?" — a door per group naming what is
// inside — and each group has its own page (/opportunity-navigator/for/<group>)
// listing every offer by what you receive. The principles these tests kept
// still hold, on the new pages: a start is a Featured row with its reason or
// a shelf's own start with its question, never "easiest" or "best"; with a
// country entered a start lists it or has no country limit; choosing pushes
// and Back undoes it; on a phone the first answer is on the first screen,
// before any control. One premise changed on purpose: a group's kind
// sections are complete, so a start is also listed in its own kind (it was
// left out of the list below the starts).
test.describe('the Opportunity Navigator starts from who you are', () => {
  test('the landing asks “Who are you?”, one door per group, each naming what is inside', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator');
    await expect(page.getByRole('heading', {level: 2, name: 'Who are you?'})).toBeVisible();
    const doors = page.locator('[data-doors] [data-door]');
    expect(await doors.count(), 'seven doors, the rest on one line').toBe(7);
    for (const door of await doors.all()) {
      const key = (await door.getAttribute('data-door'))!;
      await expect(door.locator('a').first()).toHaveAttribute('href', new RegExp(`/opportunity-navigator/for/${key}$`));
      // CHANGED 2026-11-28: the anyone door said "118 need no status"; it
      // says "118 offers, no status needed", like the chip (review ux-8).
      await expect(door).toContainText(key === 'anyone' ? /\d+ offers, no status needed/ : /\d+ offers/);
      // What is inside, by name: never a count by kind ("Tool plans 28 ·").
      const names = (await door.locator('p').last().innerText()).trim();
      expect(names, `${key} names offers`).toMatch(/\S.+(and \d+ more)?$/);
      expect(names).not.toMatch(/\b[A-Z][a-z]+ \d+ ·/);
    }
    for (const key of ['young-people', 'recent-graduates', 'women-and-gender-minorities', 'organisations', 'public-servants']) {
      await expect(page.locator(`a[data-door="${key}"]`)).toHaveAttribute('href', new RegExp(`/opportunity-navigator/for/${key}$`));
    }
    await expect(page.locator('main')).not.toContainText(/easiest/i);
    // The door counts what its page lists.
    const students = Number((await page.locator('[data-door="students"]').innerText()).match(/(\d+) offers/)![1]);
    await page.locator('[data-door="students"] a').first().click();
    await expect(page).toHaveURL(/\/opportunity-navigator\/for\/students$/);
    await expect(page.locator('main [data-page-header]')).toContainText(`${students} offers`);
    // The deadlines live next door, one link away.
    await page.goBack();
    await expect(page.getByRole('link', {name: /Every dated window, soonest first/})).toHaveAttribute('href', /\/closing-soon$/);
  });

  // CHANGED 2026-10-31 (terms round): the panel is "Suggested starting
  // points" (it was "Start here") and a Featured row says "Featured ·
  // Recommended for: …" (it said "Editors’ pick: …"). Same two-sided rule.
  test('a group’s starts are a Featured row with its reason, or its shelf’s own start under the question', async ({page}) => {
    for (const [group, pick] of [['students', 'github-student-developer-pack'], ['researchers', 'nsf-access-allocations'], ['educators', 'github-education-for-teachers']] as const) {
      await gotoHydrated(page, `opportunity-navigator/for/${group}`);
      const box = page.locator('[data-starts]');
      await expect(box.getByRole('heading', {name: 'Suggested starting points'})).toBeVisible();
      await expect(box).not.toContainText(/Editors’ pick|Start here/);
      await expect(box.getByRole('link', {name: 'How we choose'})).toHaveAttribute('href', /how-we-verify#navigator-starts$/);
      const starts = box.locator('[data-start]');
      const count = await starts.count();
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThanOrEqual(3);
      await expect(starts.first()).toHaveAttribute('data-offer', pick);
      for (const start of await starts.all()) {
        const why = start.locator('[data-start-reason]');
        if ((await start.getAttribute('data-start')) === 'editors') {
          await expect(why).toHaveText(/^Featured · Recommended for: \S.+Reviewed \d{1,2} [A-Z][a-z]{2} \d{4}$/);
          await expect(why.locator('[data-start-reviewed] time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
        } else {
          // The shelf's question in its own words — no mechanism sentence.
          await expect(why).toHaveText(/^\S.{8,}$/);
          await expect(why).not.toContainText(/suggest|shelf/i);
        }
        // Every start: what you get, one facts line with its cost, the
        // official page.
        await expect(start.locator('[data-cost]')).toHaveCount(1);
        await expect(start.locator('[data-official]')).toHaveAttribute('href', /^https?:\/\//);
      }
      await expect(box).not.toContainText(/easiest|\bbest\b|\btop\b/i);
      // A start whose status is unclear is never one. CHANGED 2026-11-12: this
      // named EuroHPC, whose record was "check" until its 11 November
      // re-check found six calls open; the rule is now asked of every start
      // shown, by the status each row carries.
      await expect(box.locator('[data-start][data-status="check"]')).toHaveCount(0);
    }
  });

  test('a need view leads with its editors’ picks, or its shelves’ starts where none answers it', async ({page}) => {
    // CHANGED 2026-11-01 (maintainable round): the same "at least one start"
    // bar, polled. The starts render in a deferred pass after hydration; a
    // one-shot count read 0 once under the full suite's load and passed on
    // retry, as window-dates' deadline list did on 2026-10-31.
    await gotoHydrated(page, 'opportunity-navigator?need=build');
    const starts = page.locator('[data-starts] [data-start]');
    await expect.poll(() => starts.count()).toBeGreaterThan(0);
    for (const start of await starts.all()) await expect(start).toHaveAttribute('data-start', 'editors');
    await gotoHydrated(page, 'opportunity-navigator?need=money');
    const money = page.locator('[data-starts] [data-start]');
    await expect.poll(() => money.count()).toBeGreaterThan(0);
    for (const start of await money.all()) await expect(start).toHaveAttribute('data-start', 'shelf');
    // Not the donations platform, nor the sponsorship platform an editor
    // left out of this need (round 3, fix 7).
    await expect(page.locator('[data-starts]')).not.toContainText('Liberapay');
    await expect(page.locator('[data-starts]')).not.toContainText('GitHub Sponsors');
    // A round its own record says is closed is not a start (Outreachy).
    await gotoHydrated(page, 'opportunity-navigator?need=experience');
    await expect(page.locator('[data-starts]')).not.toContainText('Outreachy');
  });

  test('with a country entered, a start lists it or has no country limit', async ({page}) => {
    // ?need=credits&region=China once led with Claude for Startups, whose own
    // Who and where excludes China (round 3 refinement, fix 1).
    await gotoHydrated(page, 'opportunity-navigator?need=credits&region=China');
    await expect(page.locator('[data-starts] [data-offer="anthropic-claude-for-startups"]')).toHaveCount(0);
    // CHANGED 2026-11-12 (review round 1): a start whose record defers to
    // its provider's supported countries is 'unstated' for a country it does
    // not name, as its row in the list is, so it stays a start — and says in
    // place that the provider's list decides, rather than being withheld for
    // every country (AI Studio for India) or said to have no limit.
    // CHANGED 2026-11-12 (review 2): the mark says what the record does say
    // about places — the provider's list (ChatGPT, Claude), a limit that does
    // not name Iran (Gemini: "230+ countries and territories; … coverage
    // differ"), never "No country limit stated". Each must be a start here
    // and carry its mark: the round-1 version skipped absent starts and
    // could not fail.
    await gotoHydrated(page, 'opportunity-navigator?need=tools&region=Iran');
    const iranMarks: Record<string, RegExp> = {
      chatgpt: /^Its supported countries decide: check its page$/,
      claude: /^Its supported countries decide: check its page$/,
      gemini: /^Does not name Iran: check its terms$/,
    };
    for (const [id, words] of Object.entries(iranMarks)) {
      const start = page.locator(`[data-starts] [data-offer="${id}"]`);
      await expect(start, `${id} is a start on ?need=tools`).toHaveCount(1);
      await expect(start.locator('[data-country-mark]')).toHaveText(words);
    }
    await expect(page.locator('[data-starts] [data-country-mark]').filter({hasText: 'No country limit stated'})).toHaveCount(0);
    // A start whose record names embargoes says so for every country (GSoC:
    // "Eligible non-embargoed countries"); it never reads as unlimited.
    await gotoHydrated(page, 'opportunity-navigator/for/students?region=Iran');
    await expect(page.locator('[data-starts] [data-offer="google-summer-of-code"] [data-country-mark]')).toHaveText(
      'Excludes embargoed countries: check whether yours is one',
    );
    await expect(page.locator('[data-starts] [data-offer="microsoft-azure-for-students"] [data-country-mark]')).toHaveText(
      'Does not name Iran: check its terms',
    );
    // A start the record excludes by name is withheld, and the page says so.
    // (Azure for Students, pinned here before, no longer records a Cuba
    // exclusion; GSoC excludes Russia by name.)
    await gotoHydrated(page, 'opportunity-navigator/for/students?region=Russia');
    await expect(page.locator('[data-starts] [data-offer="google-summer-of-code"]'), 'GSoC excludes Russia').toHaveCount(0);
    await expect(page.locator('[data-starts-withheld]')).toContainText('Google Summer of Code');
  });

  test('a start that states no country limit stays a start, marked; only one for other places only is withheld', async ({page}) => {
    // Review round 1 (2026-11-12): the starts were checked by a stricter
    // rule than the list's three states, so GSoC and Azure for Students were
    // "not suggested" for every country while the list kept them as "no
    // country limit stated". A start is now withheld only in the third state.
    for (const country of ['United States', 'India', 'Colombia']) {
      await gotoHydrated(page, `opportunity-navigator/for/students?region=${encodeURIComponent(country)}`);
      for (const id of ['github-student-developer-pack', 'google-summer-of-code', 'microsoft-azure-for-students']) {
        await expect(page.locator(`[data-starts] [data-offer="${id}"]`), `${id} stays a start for ${country}`).toHaveCount(1);
      }
      await expect(page.locator('[data-starts-withheld]'), `nothing withheld for ${country}`).toHaveCount(0);
      // Each kept start says what its record says about places (review 2).
      await expect(page.locator('[data-starts] [data-offer="github-student-developer-pack"] [data-country-mark]')).toHaveText('No country limit stated: check its page');
      await expect(page.locator('[data-starts] [data-offer="google-summer-of-code"] [data-country-mark]')).toHaveText('Excludes embargoed countries: check whether yours is one');
      await expect(page.locator('[data-starts] [data-offer="microsoft-azure-for-students"] [data-country-mark]')).toHaveText(`Does not name ${country}: check its terms`);
      await gotoHydrated(page, `opportunity-navigator?need=build&region=${encodeURIComponent(country)}`);
      for (const id of ['google-ai-studio', 'google-colab']) {
        await expect(page.locator(`[data-starts] [data-offer="${id}"]`), `${id} stays a start for ${country}`).toHaveCount(1);
      }
    }
  });

  test('across groups, every offer and every start says who can apply or where', async ({page}) => {
    // The questionnaire printed "Who can apply" or "Who and where" on every
    // result and every start. A need view lists every group's offers, so it
    // is where a reader most needs it: each full row and each start carries
    // the groups its record names, or its region sentence, or says that who
    // can apply is not recorded. (A group's own page leaves out the group it
    // is for; its index lines give who and where on opening.)
    for (const need of ['build', 'credits', 'learn']) {
      await gotoHydrated(page, `opportunity-navigator?need=${need}`);
      const rows = page.locator('[data-kind-section] [data-offer]:not([data-compact])');
      await expect(rows.first()).toBeVisible();
      const missing = await rows.evaluateAll((items) => items.filter((item) => {
        const who = item.querySelector('[data-who]')?.textContent?.trim() ?? '';
        const where = item.querySelector('[data-where]')?.textContent?.trim() ?? '';
        return who === '' && where === '';
      }).map((item) => item.getAttribute('data-offer')));
      expect(missing, `?need=${need}: rows that say neither who nor where`).toEqual([]);
      const starts = page.locator('[data-starts] [data-offer]');
      for (const start of await starts.all()) {
        await expect(start.locator('[data-who], [data-where]').first(), `?need=${need}: a start says who or where`).toBeVisible();
      }
    }
  });

  // CHANGED 2026-11-11 (whole-site round): one row type. The one-line index
  // rows are gone; every row is the same row, five per kind until "Show all
  // N". The promise is the same: a closed row keeps its cost, its deadline
  // and its limits in view, never only on opening.
  test('a closed row keeps its cost, its deadline and its limits in view', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator/for/students');
    for (const button of await page.locator('[data-show-all]').all()) await button.click();
    const rows = page.locator('[data-kind-section] [data-offer]');
    const shown = await rows.evaluateAll((items) => items.filter((item) => item.checkVisibility()).length);
    expect(shown, 'every row is on screen once each kind is shown in full').toBe(await rows.count());
    const problems = await rows.evaluateAll((items) => items.flatMap((item) => {
      const head = item.querySelector(':scope > div') as HTMLElement | null;
      if (!head || !head.checkVisibility()) return [`${item.getAttribute('data-offer')}: no visible closed row`];
      const out: string[] = [];
      if (!head.querySelector('[data-cost]')) out.push(`${item.getAttribute('data-offer')}: no cost`);
      const receipt = item.querySelector('[data-receipt]');
      if (receipt?.querySelector('[data-deadline]') && !head.querySelector('[data-deadline]')) out.push(`${item.getAttribute('data-offer')}: deadline only on opening`);
      if (item.hasAttribute('data-flags') && !head.querySelector('[data-limits]')) out.push(`${item.getAttribute('data-offer')}: limits only on opening`);
      return out;
    }));
    expect(problems).toEqual([]);
    // Five rows per kind until asked; the rest are in the page, folded.
    await gotoHydrated(page, 'opportunity-navigator/for/students');
    const tools = page.locator('#get-tools [data-offer]');
    expect(await tools.evaluateAll((items) => items.filter((item) => item.checkVisibility()).length)).toBe(5);
    await page.locator('#get-tools [data-show-all]').click();
    expect(await tools.evaluateAll((items) => items.filter((item) => item.checkVisibility()).length)).toBe(await tools.count());
  });

  // TERMS ROUND (2026-10-31; the owner: "Do not automatically classify them
  // as 'anyone' simply because the audience is unspecified… Keep general
  // tools separate from specific opportunities and eligibility-based
  // programmes"). ChatGPT, Claude and Gemini record no group: no group page
  // lists them (not even "Open to anyone"), a group page's Tools note never
  // calls them open to everyone, and the free-tools view lists them under
  // their own heading, with "Who can use it" and "How to start" in place of
  // a program's "Who qualifies" and "How to apply".
  test('general tools are never offers for a group, and are listed apart from the programs', async ({page}) => {
    for (const group of ['students', 'anyone', 'researchers']) {
      await gotoHydrated(page, `opportunity-navigator/for/${group}`);
      for (const id of ['chatgpt', 'claude', 'gemini']) {
        await expect(page.locator(`[data-offer="${id}"]`), `${group}: ${id}`).toHaveCount(0);
      }
    }
    await gotoHydrated(page, 'opportunity-navigator/for/students');
    const note = page.locator('[data-tools-elsewhere]');
    await expect(note).toContainText('not listed by group');
    await expect(note).toContainText('each sets its own country, age and account rules');
    await expect(note).not.toContainText(/no status|anyone/i);
    await gotoHydrated(page, 'opportunity-navigator?need=tools');
    // CHANGED 2026-11-11: a kind shows five rows, and its general tools five
    // of their own, until "Show all".
    await page.locator('#get-tools [data-show-all]').click();
    const general = page.locator('#get-tools [data-general-tools]');
    await expect(general.getByRole('heading', {name: /^General AI tools \d+$/})).toBeVisible();
    await expect(general).toContainText('not programs: there is no group to qualify for');
    for (const id of ['chatgpt', 'claude', 'gemini']) {
      await expect(general.locator(`[data-offer="${id}"]`)).toHaveCount(1);
      // Never in a program's group.
      await expect(page.locator(`#get-tools [data-question]:not([data-general-tools]) [data-offer="${id}"]`)).toHaveCount(0);
    }
    const chat = general.locator('[data-offer="chatgpt"] [data-receipt]');
    await expect(chat.locator(':scope > summary')).toContainText('Who can use it and how to start');
    await chat.locator(':scope > summary').click();
    await expect(chat.locator('dt', {hasText: /^Who can use it$/})).toBeVisible();
    await expect(chat.locator('dt', {hasText: /^How to start$/})).toBeVisible();
    await expect(chat.locator('dt', {hasText: /^Who qualifies$/})).toHaveCount(0);
    await expect(chat).not.toContainText('No status needed');
    // A program in the same view keeps a program's words.
    const program = page.locator('#get-tools [data-question]:not([data-general-tools]) [data-receipt]').first();
    await expect(program.locator(':scope > summary')).toContainText('Who qualifies');
  });

  test('when nothing can be a start, the page says so instead of leaving a gap', async ({page}) => {
    // The questionnaire said "None of these has a confirmed next round, so we
    // won’t pick one" (or that no pick fits); the group pages keep that
    // promise. Whatever the data, a group page or need view with offers shows
    // exactly one of the two: its starts, or the sentence saying why there
    // are none.
    for (const address of [
      'opportunity-navigator/for/students',
      'opportunity-navigator/for/recent-graduates',
      'opportunity-navigator/for/students?status=cohort',
      'opportunity-navigator/for/young-people?status=cohort&account=no-application',
      // A need view too: credits from China once fell back to a start whose
      // terms exclude China (round 3, fix 1).
      'opportunity-navigator?need=credits&region=China',
    ]) {
      await gotoHydrated(page, address);
      const starts = page.locator('[data-starts]');
      const none = page.locator('[data-no-start]');
      await expect.poll(async () => (await starts.count()) + (await none.count()), address).toBe(1);
      if ((await none.count()) === 1) {
        await expect(none).toHaveText(/so we (don’t suggest one|won’t pick one to try first)/);
        await expect(none.getByRole('link', {name: 'How we choose'})).toHaveAttribute('href', /how-we-verify#navigator-starts$/);
      }
    }
  });

  test('with a country entered, offers that list it come first and say so, and the field says what it does', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'opportunity-navigator?need=any&region=Kenya');
    const field = page.locator('#oppnav-region');
    await expect(field).toHaveValue('Kenya');
    await expect(field).toHaveAttribute('aria-describedby', 'oppnav-region-hint');
    // CHANGED 2026-11-11: a country alone keeps the landing; the every-kind
    // view is ?need=any. The line under the field counts the three states.
    await expect(page.locator('#oppnav-region-hint')).toHaveText(/^\d+ names? Kenya; \d+ state no country limit\./);
    // CHANGED 2026-11-11: ?need=any is one searchable list ([data-every]),
    // not a section per kind; the rows naming Kenya still come first.
    const marks = page.locator('[data-every] [data-country-mark="named"]');
    expect(await marks.count(), 'some offers list Kenya').toBeGreaterThan(0);
    for (const section of await page.locator('[data-every]').all()) {
      const named = await section.locator('ul[role="list"]').first().locator(':scope > li').evaluateAll((items) =>
        items.map((item) => item.querySelector('[data-country-mark="named"]') !== null));
      const firstUnnamed = named.indexOf(false);
      if (firstUnnamed >= 0) expect(named.slice(firstUnnamed).includes(true), 'named rows first').toBe(false);
    }
  });

  // WHOLE-SITE ROUND (2026-11-11): "Every offer, in one list" was a fold of
  // every row with no control (122,633px open). It is a view: 50 rows at a
  // time, a search and a kind, in the address; the plain list is the
  // landing's no-script answer only (no-javascript.spec.ts).
  test('every offer is one searchable list, 50 rows at a time', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator');
    await expect(page.locator('main [data-catalogue]'), 'the plain list is for no-script readers only').toHaveCount(0);
    await page.locator('[data-every-link] a').click();
    await expect(page).toHaveURL(/[?&]need=any(&|$)/);
    const list = page.locator('[data-every]');
    const total = Number((await list.locator('h2 span').innerText()).replace(/,/g, ''));
    expect(total).toBeGreaterThan(500);
    await expect(list.locator('ul[role="list"] > li')).toHaveCount(50);
    await list.locator('[data-every-more]').click();
    await expect(list.locator('ul[role="list"] > li')).toHaveCount(100);
    await page.locator('#oppnav-search').fill('gpu');
    await expect(page).toHaveURL(/[?&]q=gpu(&|$)/);
    const narrowed = Number((await list.locator('h2 span').innerText()).replace(/,/g, ''));
    expect(narrowed).toBeGreaterThan(0);
    expect(narrowed).toBeLessThan(total);
    await expect(list.locator('[data-offer="google-colab"]')).toHaveCount(1);
    await page.locator('#oppnav-kind').selectOption('compute');
    await expect(page).toHaveURL(/[?&]kind=compute(&|$)/);
    for (const kind of await list.locator('ul[role="list"] > li').evaluateAll((items) => items.map((item) => item.getAttribute('data-kind')))) {
      expect(kind).toBe('compute');
    }
    // The address brings the same view back.
    await page.reload();
    await expect(page.locator('#oppnav-search')).toHaveValue('gpu');
    await expect(page.locator('#oppnav-kind')).toHaveValue('compute');
    // One control per answer: the header's need select is not here too.
    await expect(page.locator('#oppnav-need')).toHaveCount(0);
    // Review 2: one bar (search, what you get, timing, applications), no
    // suggested starts repeating the first rows, and the first row on the
    // first screen at 1440.
    await page.setViewportSize({width: 1440, height: 900});
    await expect(page.locator('main [data-starts]')).toHaveCount(0);
    await expect(list.locator('#oppnav-status')).toHaveCount(1);
    await expect(list.locator('#oppnav-account')).toHaveCount(1);
    await expect(page.locator('main [data-refine]')).toHaveCount(0);
    const first = (await list.locator('ul[role="list"] > li').first().boundingBox())!;
    expect(first.y, 'the first row is on the first screen').toBeLessThan(900);
  });

  test('choosing a need applies it in place, and Back undoes it', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator');
    const learn = page.locator('[data-need-overview] [data-need="learn"] a');
    const promised = Number((await learn.innerText()).match(/(\d[\d,]*)\s*$/)![1].replace(/,/g, ''));
    await learn.click();
    await expect(page).toHaveURL(/[?&]need=learn(&|$)/);
    await expect(page.locator('#oppnav-need')).toHaveValue('learn');
    await expect(page.locator('h1')).toHaveText('Learn or join free training');
    await expect(page.locator('main [data-page-header]')).toContainText(`${promised.toLocaleString('en-US')} offers`);
    await page.goBack();
    await expect(page.locator('[data-doors]')).toBeVisible();
    await expect(page.locator('#oppnav-need')).toHaveCount(0);
  });

  test('on a phone a door is on the first screen, before any control', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'opportunity-navigator');
    const door = page.locator('[data-doors] [data-door]').first();
    expect((await door.boundingBox())!.y, 'the first door is on the first screen').toBeLessThan(844 - 60);
    // CHANGED 2026-11-11: the landing has the one country field (the doors
    // carry it); on a phone it follows the doors, so a door still comes first.
    // CHANGED 2026-11-12 (review round 1): it is the one "For [group] in
    // [country]" bar of every Opportunities view, so the landing has the
    // group select too — after the doors on a phone, like the field.
    const select = page.locator('main select');
    await expect(select).toHaveCount(1);
    const field = page.locator('main input');
    await expect(field).toHaveCount(1);
    for (const control of [select, field]) {
      expect((await control.boundingBox())!.y, 'the profile bar comes after the doors').toBeGreaterThan((await door.boundingBox())!.y);
    }
    // CHANGED 2026-11-12 (review 2): on a phone the suggested starts come
    // first and "How it works for <group>" follows them, so the first
    // start's official page is on the first screen again (round 1 had
    // loosened this to two screens when the strip came first); the strip
    // is still on the page, after the starts.
    await door.locator('a').first().click();
    const official = page.locator('[data-starts] [data-official]').first();
    const box = (await official.boundingBox())!;
    expect(box.y + box.height, 'the first official link is on the first screen').toBeLessThanOrEqual(844);
    const step = page.locator('[data-guide-step="qualify"]');
    expect((await step.boundingBox())!.y, 'the guide follows the starts').toBeGreaterThan(box.y);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  test('a group’s kinds are complete, and an offer opens into who qualifies, how to apply, where and when, with sources', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator/for/students');
    // The jump link's count is the section's, every row in it, full or index.
    for (const link of await page.locator('[data-kind-nav] a[href^="#get-"]').all()) {
      const id = (await link.getAttribute('href'))!.slice(1);
      const count = Number((await link.innerText()).match(/(\d+)\s*$/)![1]);
      await expect(page.locator(`#${id} [data-offer]`)).toHaveCount(count);
    }
    // CHANGED: the starts are listed in their kind too.
    await expect(page.locator('#get-tools [data-offer="github-student-developer-pack"]')).toHaveCount(1);
    // Every student tool plan's name is one press away. CHANGED 2026-11-11:
    // a kind shows five rows, then "Show all N" (the page was 18 screens).
    await page.locator('#get-tools [data-show-all]').click();
    for (const id of ['google-ai-student-offer', 'jetbrains-student-pack', 'kiro-for-students', 'zed-student-plan']) {
      const row = page.locator(`#get-tools [data-offer="${id}"]`);
      if (await row.count()) await expect(row.first()).toBeVisible();
    }
    const pack = page.locator('#get-tools [data-offer="github-student-developer-pack"]');
    await expect(pack.locator('[data-official]')).toHaveAttribute('href', 'https://education.github.com/pack');
    const receipt = pack.locator('[data-receipt]');
    await receipt.locator(':scope > summary').click();
    await expect(receipt).toHaveAttribute('open', '');
    // CHANGED 2026-11-11: "How to get it" and "Account" say what the record
    // holds (it said "How to apply" over both).
    for (const label of ['You get', 'Who qualifies', 'How to get it', 'Account', 'Where', 'When']) {
      await expect(receipt.locator('dt', {hasText: new RegExp(`^${label}$`)})).toBeVisible();
    }
    await expect(receipt.locator('[data-used-with]').getByRole('link', {name: 'GitHub Copilot', exact: true})).toHaveAttribute('href', /\/docs\/tools\/editors\/github-copilot$/);
    // CHANGED 2026-10-31 (terms round): the relationship as recorded — our
    // GitHub Copilot guide links the offer — not "Used with".
    await expect(receipt.locator('[data-used-with]')).toContainText(/^Related tool guides?: GitHub Copilot/);
    await expect(receipt.locator('[data-used-with]')).not.toContainText('Used with');
    await expect(receipt.getByRole('link', {name: 'Our page on it, with every source'})).toHaveAttribute('href', /\/docs\/opportunities\/students\/github-student-developer-pack$/);
    await expect(receipt.getByRole('link', {name: 'More from GitHub'})).toHaveAttribute('href', /\/made-by\/github$/);
    // A decisive limit is flagged on the closed row: the Pack states an age.
    await expect(pack.locator('[data-limits]').first()).toHaveText('Limits apply');
    // A map row's facts carry their source and the day they were checked.
    const azure = page.locator('#get-compute [data-offer="azure-for-students-starter"] [data-receipt]');
    await azure.locator(':scope > summary').click();
    await expect(azure.locator('dd').filter({hasText: 'Verified students aged 13'})).toContainText(/\(source, checked \d{1,2} [A-Z][a-z]{2} \d{4}\)/);
  });
});

// CHANGED (discovery round, 2026-10-30): the directory is an atlas in
// coverage tiers ([data-language-atlas], "100 or more listings" …), and a
// language opens its home, not a filtered list. "Where to start" is "Where
// to begin": our editors' picks MADE in the language (still MoureDev, still
// not Harvard CS50x, whose lectures are dubbed), with "Recommended for" and
// the day the pick was reviewed, then people who teach in it, then one course
// by the stated order that says so. The four "First in our stated order"
// rows and their paragraph are gone: each kind of help now shows its own
// first rows. The select lives on a language's home only.
test('the Language Navigator lists every language by its own name, and one opens its home', async ({page}) => {
  await gotoHydrated(page, 'language-navigator');
  const atlas = page.locator('[data-language-atlas]');
  await expect(atlas).toBeVisible();
  const navigatorRows = JSON.parse(
    fs.readFileSync('.docusaurus/materials-index/default/language-navigator-entries.json', 'utf8'),
  ) as {languages: string[]}[];
  const codes = new Set(navigatorRows.flatMap((row) => row.languages.filter((code) => code !== 'en')));
  await expect(atlas.locator('[data-tier] li > a'), 'every language with a listing, once').toHaveCount(codes.size);
  const spanish = atlas.locator('[data-tier] a[href="?language=es#language-results"]');
  await expect(spanish).toContainText('Español');
  const listed = Number(((await spanish.innerText()).match(/(\d[\d,]*) listings/)?.[1] ?? '-1').replace(/,/g, ''));
  expect(listed).toBe(navigatorRows.filter((row) => row.languages.includes('es')).length);
  await spanish.click();
  await expect(page).toHaveURL(/[?&]language=es(&|$)/);
  await expect(page.locator('#language-nav-select')).toHaveValue('es');
  await expect(page.locator('#language-results')).toContainText('Español');
  await expect(page.locator('[data-language-counts]')).toContainText(`${listed.toLocaleString('en-US')} listings`);
  await expect(atlas, 'the home replaces the atlas').toHaveCount(0);
  // The keyboard lands on the answer, not on <body>.
  await expect(page.locator('#language-results')).toBeFocused();
  const begin = page.locator('[data-language-begin]');
  await expect(begin.getByRole('heading', {name: 'Where to begin'})).toHaveCount(1);
  await expect(page.getByRole('heading', {name: /easiest/i})).toHaveCount(0);
  const starts = begin.locator('[data-starts="editors"] > li');
  await expect(starts.first()).toContainText('MoureDev');
  // CHANGED 2026-10-31 (terms round): a recommendation for newcomers in the
  // language is a "Suggested starting point" (it said "Editors’ pick"), and
  // its review date reads "Reviewed …" as everywhere else ("Pick reviewed").
  await expect(starts.first()).toContainText(/Suggested starting point · made in Spanish/i);
  await expect(starts.first().locator('[data-start-reason]')).toContainText(/^Recommended for: .*Spanish speakers/);
  await expect(starts.first().locator('[data-start-reviewed]')).toHaveText(/^Reviewed \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  await expect(begin.locator('[data-starts="editors"]')).not.toContainText('Harvard CS50x');
  // CHANGED 2026-11-19: a person's link carries the page's language (/people?language=…#person-…).
  await expect(begin.locator('[data-starts="people"] a[href*="#person-"]').first()).toBeVisible();
  await expect(begin.locator('[data-starts="order"]')).toContainText('chosen by level, cost and language, not by quality');
  await expect(page.locator('main [data-cost]').first()).toBeVisible();
  // Dates in the site's one format (convention 4), never raw ISO on a row.
  for (const text of await page.locator('main time').allTextContents()) {
    expect(text).toMatch(/^(Reviewed|Checked) \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  }
  await page.goBack();
  await expect(page.locator('[data-language-atlas]')).toBeVisible();
  await expect(page.locator('#language-nav-select')).toHaveCount(0);
});

async function localNav(page: Page, path: string, current: string): Promise<void> {
  await gotoHydrated(page, path);
  const nav = page.getByRole('navigation', {name: 'Opportunities'});
  // The Opportunities row of src/components/PillarNav (2026-11-11): the
  // Navigator first, as the subject's front door; it was Guides first.
  await expect(nav.getByRole('link')).toHaveText(['Navigator', 'Closing soon', 'Guides']);
  await expect(nav.getByRole('link', {name: current, exact: true})).toHaveAttribute('aria-current', 'page');
  // The site's one page header and its one title size (convention 1).
  await expect(page.locator('main [data-page-header] h1')).toHaveCount(1);
}

test('the Navigator and Closing soon share one local navigation and one header', async ({page}) => {
  await localNav(page, 'opportunity-navigator', 'Navigator');
  const navigatorTitle = await page.locator('main h1').evaluate((h1) => getComputedStyle(h1).fontSize);
  const navigatorX = (await page.locator('main h1').boundingBox())!.x;
  await localNav(page, 'closing-soon', 'Closing soon');
  expect(await page.locator('main h1').evaluate((h1) => getComputedStyle(h1).fontSize)).toBe(navigatorTitle);
  expect(Math.abs((await page.locator('main h1').boundingBox())!.x - navigatorX), 'one left edge').toBeLessThanOrEqual(1);
});

test('a cost is one label everywhere: the recorded word after a dot of its class', async ({page}) => {
  const classOf: Record<string, string> = {
    free: 'free', 'free-tier': 'conditional', freemium: 'conditional', student: 'conditional', paid: 'paid', unknown: 'unknown',
  };
  // CHANGED 2026-11-11: the landing's complete list is for no-script
  // readers only; the Navigator's rows are read on its every-offer view.
  for (const path of ['closing-soon', 'new', 'opportunity-navigator?need=any']) {
    await gotoHydrated(page, path);
    const labels = page.locator('main [data-cost]');
    // ?need=any loads its rows after hydration: wait for the first one
    // rather than count once (it read 0 once under two workers).
    await expect(labels.first(), `/${path} prints its costs with CostLabel`).toBeAttached();
    expect(await labels.count(), `/${path} prints its costs with CostLabel`).toBeGreaterThan(0);
    for (const label of (await labels.all()).slice(0, 25)) {
      const cost = (await label.getAttribute('data-cost'))!;
      await expect(label).toHaveAttribute('data-cost-class', classOf[cost] ?? 'unknown');
      // The word is always there: the dot is decoration (SC 1.4.1).
      expect(((await label.textContent()) ?? '').trim().length).toBeGreaterThan(2);
    }
  }
});

test('/new: every entry is one row-sized link, at least 44px tall at 320px', async ({page}) => {
  await page.setViewportSize({width: 320, height: 700});
  await gotoHydrated(page, 'new');
  const rows = page.locator('main [data-added] > a');
  expect(await rows.count()).toBeGreaterThan(10);
  const small = await rows.evaluateAll((links) =>
    links.filter((link) => link.getClientRects().length > 0 && link.getBoundingClientRect().height < 44).length,
  );
  expect(small, 'rows under 44px').toBe(0);
  // One link per entry, still.
  const perRow = await page.locator('main [data-added]').evaluateAll((items) =>
    items.filter((item) => item.querySelectorAll('a[href]').length !== 1).length,
  );
  expect(perRow).toBe(0);
});

test('/docs/opportunities: the short answer names the Navigator’s first pick for a need, under that need', async ({page}) => {
  // ROUND 3 (S1/E1): it named PLLuM, AtCoder, Inclusive Design 24 and OWASP
  // Local Chapters under "open now, free, open to anyone, and have no country
  // limit", a rule no editors' pick passed. REFINEMENT (fix 3): it then took
  // the first pick among the free and open rows, so it named Kaggle Notebooks
  // and GitHub Education for Teachers where the Navigator, one click away,
  // leads with Google AI Studio and the Student Pack, and said "one for each
  // kind of need" over four of eight. Now: for each need, the Navigator's
  // FIRST editors' pick, only when it is free and open any time, under the
  // need it answers.
  // CHANGED (discovery round): the Navigator's first pick for a need is the
  // first start of that need's view (?need=), the same suggestedStarts.
  const navigatorFirst = new Map<string, string>();
  for (const need of ['build', 'tools', 'learn', 'students', 'credits', 'money', 'experience', 'people']) {
    await gotoHydrated(page, `opportunity-navigator?need=${need}`);
    const first = page.locator('[data-starts] [data-start]').first();
    if ((await first.count()) === 0 || (await first.getAttribute('data-start')) !== 'editors') continue;
    navigatorFirst.set(need, (await first.locator('h3 a').innerText()).trim());
  }
  await gotoHydrated(page, 'docs/opportunities');
  const card = page.locator('[data-start-here]');
  await expect(card).not.toContainText('no country limit');
  await expect(card).not.toContainText('one for each kind of need');
  await expect(card.getByRole('link', {name: 'how we choose'})).toHaveAttribute('href', /how-we-verify#navigator-starts$/);
  const picks = card.locator('[data-start-pick]');
  const count = await picks.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(4);
  for (const pick of await picks.all()) {
    const need = (await pick.getAttribute('data-start-need'))!;
    expect(navigatorFirst.get(need), `the Navigator leads "${need}" with the same pick`).toBe(
      (await pick.locator('a').first().innerText()).trim(),
    );
    // CHANGED 2026-10-31 (terms round): a recommendation for one need is a
    // "Suggested starting point for “…”" (it said "Our editors’ pick for").
    await expect(pick.locator('[class*="pickKicker"]')).toHaveText(/^Suggested starting point for “.+”$/);
    await expect(pick.locator('[data-start-reason]')).toHaveText(/^Recommended for: \S/);
    await expect(pick.locator('[data-start-reviewed]')).toHaveText(/^Reviewed \d{1,2} [A-Z][a-z]{2} \d{4}$/);
    await expect(pick).toContainText(/Who (and where|can apply): \S/);
    await expect(pick.locator('[data-cost]')).toHaveAttribute('data-cost', 'free');
  }
  for (const name of ['PLLuM', 'AtCoder', 'OWASP Local Chapters']) await expect(card).not.toContainText(name);
  // The Navigator's routes for anyone, apart from the picks (fix 4).
  await expect(card.locator('[data-start-browse]')).toHaveText(/^Or browse the Navigator’s \d+ routes? for anyone, no status needed, that start any time/);
});

test('the method page has the sections the Navigators and entries link to', async ({page}) => {
  await gotoHydrated(page, 'docs/start-here/how-we-verify');
  await expect(page.locator('h2#check-dates')).toHaveText(/What the check date means/);
  await expect(page.locator('h2#navigator-starts')).toHaveText(/How the Navigators suggest a start/);
  // The older anchors other pages link to stay. CHANGED 2026-10-31 (terms
  // round): "Larger tiles: Featured" keeps #larger-tiles-our-picks, and the
  // Widely used rule has its own section.
  await expect(page.locator('h2#larger-tiles-our-picks')).toHaveText(/^Larger tiles: Featured/);
  await expect(page.locator('h2#widely-used')).toHaveText(/^Widely used/);
  for (const id of ['the-promise', 'larger-tiles-our-picks', 'how-people-are-chosen', 'widely-used']) {
    await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
  }
});

// Added 2026-11-19. Three visitors met the same thing from three directions
// (a student in India, a researcher in Germany, a teacher in Nigeria): the
// Opportunity pages said more than a record knew, in three places.
test.describe('an opportunity page says only what its record knows', () => {
  test('with a country chosen, an open row says why the country is not named, never "no limit" under a stated one', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator/for/educators?region=Nigeria');
    for (const more of await page.locator('[data-kind-section] [data-show-all]').all()) await more.click();
    // Rows that stay because nothing names Nigeria either way, by what their
    // Where cell says: "See terms" (a place rule this page cannot read as a
    // list of countries) and "No country list" (none recorded).
    const rows = page.locator('[data-kind-section] [data-offer]');
    const whereOf = (words: string) => rows.filter({has: page.locator('[data-where]', {hasText: words})}).filter({hasNot: page.locator('[data-country-mark="named"], [data-country-mark="excluded"]')});
    const terms = whereOf('See terms');
    await expect.poll(() => terms.count(), {message: 'rows whose place is in their terms'}).toBeGreaterThan(0);
    const receipt = terms.first().locator('[data-receipt]');
    await receipt.locator(':scope > summary').click();
    const line = receipt.locator('[data-receipt-country="unstated"]');
    await expect(line).toContainText('Nigeria: not named');
    // It read "no country limit is stated here" straight under "44 listed
    // countries and territories" and "Africans aged 18 or over who live in
    // Africa".
    await expect(line).not.toContainText('no country limit is stated here');
    await expect(line).toContainText(/terms decide|embargoed countries|supported countries decides/);

    // A row with no country list at all still says so, as before.
    const none = whereOf('No country list');
    if (await none.count()) {
      const plain = none.first().locator('[data-receipt]');
      await plain.locator(':scope > summary').click();
      await expect(plain.locator('[data-receipt-country="unstated"]')).toContainText(/no country limit is stated here|embargoed countries|supported countries decides/);
    }
  });

  test('a row whose record has the provider’s eligibility sentence points to it; one without says "Not stated"', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator/for/educators');
    for (const more of await page.locator('[data-kind-section] [data-show-all]').all()) await more.click();
    const rows = page.locator('[data-kind-section] [data-offer]');
    const withSentence = rows.filter({has: page.locator('[data-who]', {hasText: 'See details'})});
    await expect.poll(() => withSentence.count(), {message: 'rows with no group tagged and an eligibility sentence'}).toBeGreaterThan(0);
    const receipt = withSentence.first().locator('[data-receipt]');
    await receipt.locator(':scope > summary').click();
    const who = receipt.locator('dt', {hasText: /^Who (qualifies|can use it)$/}).locator('xpath=following-sibling::dd[1]');
    await expect(who).not.toContainText('Not recorded');
    expect(((await who.textContent()) ?? '').trim().length, 'the provider’s sentence is there').toBeGreaterThan(20);
    // Still never "anyone": a missing group is not a claim that all may apply.
    await expect(withSentence.first().locator('[data-who]')).not.toContainText(/anyone|No status needed/i);

    const without = rows.filter({has: page.locator('[data-who]', {hasText: 'Not stated'})});
    if (await without.count()) {
      const bare = without.first().locator('[data-receipt]');
      await bare.locator(':scope > summary').click();
      await expect(bare.locator('dt', {hasText: /^Who (qualifies|can use it)$/}).locator('xpath=following-sibling::dd[1]')).toContainText('Not recorded');
    }
  });

  test('Closing soon counts the dates that name the chosen group, and never calls the whole list theirs', async ({page}) => {
    await gotoHydrated(page, 'closing-soon?for=students');
    const status = page.locator('main [role="status"]').filter({hasText: 'still open'});
    await expect(status).toContainText(/[\d,]+ still open, soonest first\./);
    const text = ((await status.textContent()) ?? '').replace(/\s+/g, ' ');
    // It read "36 still open for students" when 4 of the 36 named students.
    expect(text).not.toMatch(/still open for students/);
    const number = (pattern: RegExp) => Number((text.match(pattern)?.[1] ?? '0').replace(/,/g, ''));
    const open = number(/([\d,]+) still open/);
    const named = number(/([\d,]+) names? students/);
    const anyone = number(/([\d,]+) needs? no status/);
    const none = number(/([\d,]+) names? no group/);
    expect(named, 'some dates name students').toBeGreaterThan(0);
    expect(named + anyone + none, 'the three add up to the list').toBe(open);
    // Most name no group; the sentence does not claim they "do not say who
    // can apply" (their "Who and where" line often does).
    expect(text).not.toMatch(/do(es)? not say who can apply/);
  });
});
