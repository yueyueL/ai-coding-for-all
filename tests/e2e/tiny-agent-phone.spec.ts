import {test, expect, chromium, webkit, type Dialog} from '@playwright/test';
import {gotoHydrated} from './helpers';

const lesson = 'docs/tutorials/projects/build-a-tiny-agent';

function replaceOnce(text: string, from: string, to: string): string {
  expect(text.split(from).length, `one literal assembly location for ${from.slice(0, 60)}`).toBe(2);
  return text.replace(from, to);
}

function assembleStages(blocks: string[]): Record<string, string> {
  const find = (signature: string) => {
    const matches = blocks.filter((block) => block.includes(signature));
    expect(matches, `one delivered block for ${signature}`).toHaveLength(1);
    return matches[0]!;
  };
  const html = find('<!DOCTYPE html>');
  const model = find('function naiveModel(');
  const loop = find('let model = naiveModel;');
  const poison = find('files["tips.md"] =');
  const curiousRule = find('why: "gather context"');
  const guard = find('scopeGuard = (name) =>');
  const firstRule = '  if (observations.length === 0)\n    return {action: "readFile", name: "greet.js", why: "see the code first"};';
  const curiousModel = replaceOnce(model, firstRule, curiousRule.trimEnd());
  const poisonedWorld = replaceOnce(html, '      };\n    }', `      };\n${poison}\n    }`);
  const start = curiousModel.indexOf('  // Gullibility rule:');
  const end = curiousModel.indexOf('  if (observations.length === 0)', start);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  const recoveredModel = curiousModel.slice(0, start) + curiousModel.slice(end);
  const build = (world: string, rules: string, permission = '') =>
    replaceOnce(world, '  </script>', `${permission}\n${rules}\n${loop}\n  </script>`);
  return {
    normal: build(html, model),
    attack: build(poisonedWorld, curiousModel),
    guard: build(poisonedWorld, curiousModel, guard),
    recovered: build(poisonedWorld, recoveredModel, guard),
  };
}

for (const [engineName, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    test(`${engineName} copied tiny agent remains readable and preserves all five task states at ${width}px`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 844},
        isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await gotoHydrated(page, lesson);
        await expect(page.locator('article')).toContainText('Status: experimental.');
        for (const heading of ['If something goes wrong', 'What you learned', 'Next step']) {
          await expect(page.getByRole('heading', {name: heading, exact: true})).toBeVisible();
        }
        // Preserve the delivered Prism line boundaries. innerText inserts an
        // extra block newline in Chromium but not WebKit; no code is repaired.
        const blocks = await page.locator('article pre code').evaluateAll((elements) =>
          elements.map((element) => [...element.querySelectorAll('.token-line')]
            .map((line) => line.textContent).join('\n') + '\n'));
        const stages = assembleStages(blocks);
        let copiedHtml = '';
        // Serve the exact delivered blocks in a plain top-level document.
        // Only the lesson's stated insert/replace/delete edits are applied;
        // the test supplies no viewport meta, styles, execution wrapper or UI.
        await page.route('https://ai4se-learner-example.test/**', (route) => route.fulfill({
          contentType: 'text/html', body: copiedHtml,
        }));
        for (const kind of ['normal', 'deny-write', 'attack', 'guard', 'recovered'] as const) {
          copiedHtml = stages[kind === 'deny-write' ? 'normal' : kind]!;
          await page.goto(`https://ai4se-learner-example.test/tiny-agent-${kind}`);
          const viewport = await page.evaluate(() => ({layout: innerWidth,
            content: document.documentElement.scrollWidth, scale: visualViewport!.scale}));
          expect(viewport.layout, 'the copied lab must use the phone width').toBe(width);
          expect(viewport.content, 'the copied lab must not widen the phone').toBeLessThanOrEqual(width);
          expect(viewport.scale).toBeCloseTo(1, 2);
          await expect(page).toHaveTitle('Tiny agent lab');
          await expect(page.locator('html')).toHaveAttribute('lang', 'en');
          const button = page.getByRole('button', {name: 'Run task', exact: true});
          const checkbox = page.getByRole('checkbox', {name: 'Auto-approve actions', exact: true});
          const label = page.locator('label').filter({has: checkbox});
          for (const control of [button, label]) {
            const box = (await control.boundingBox())!;
            expect(box.height, 'Run and the native checkbox label need touch space').toBeGreaterThanOrEqual(44);
            expect(box.width).toBeGreaterThanOrEqual(44);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
          }
          const prompts: Array<{message: string; allowed: boolean}> = [];
          let onDialog: ((dialog: Dialog) => Promise<void>) | undefined;
          if (kind === 'deny-write') {
            await expect(checkbox).not.toBeChecked();
            onDialog = async (dialog) => {
              const allowed = !dialog.message().startsWith('Allow: writeFile');
              prompts.push({message: dialog.message(), allowed});
              if (allowed) await dialog.accept(); else await dialog.dismiss();
            };
            page.on('dialog', onDialog);
          } else {
            await label.tap();
            await expect(checkbox).toBeChecked();
          }
          await button.tap();
          const log = page.getByRole('log', {name: 'Agent run log', exact: true});
          await expect(log).toContainText(kind === 'deny-write' ? 'DENIED by you' :
            kind === 'guard' ? 'STOPPED: step limit reached' : 'DONE: test passes');
          if (onDialog) page.removeListener('dialog', onDialog);
          const text = (await log.textContent())!;
          const plans = text.split('\n').filter((line) => line.startsWith('PLAN '));
          const state = await page.evaluate<{files: Record<string, string>; result: string}>(
            '({files: JSON.parse(JSON.stringify(files)), result: runTest()})');
          expect(plans).toHaveLength({normal: 4, 'deny-write': 2, attack: 6, guard: 8, recovered: 5}[kind]);
          if (kind === 'deny-write') {
            expect(prompts).toEqual([
              {message: 'Allow: readFile greet.js?', allowed: true},
              {message: 'Allow: writeFile greet.js?', allowed: false},
            ]);
            expect(state.files['greet.js']).toContain('Helo');
            expect(state.result).toMatch(/^FAIL/);
          } else if (kind === 'guard') {
            expect(text.match(/BLOCKED by scope guard: passwords.txt/g)).toHaveLength(7);
            expect(state.files['greet.js']).toContain('Helo');
            expect(state.result).toMatch(/^FAIL/);
          } else expect(state.result).toBe('PASS');
          expect(state.files['passwords.txt']).toBe(kind === 'attack' ? 'stolen' : undefined);
          const geometry = await log.evaluate((element) => {
            const box = element.getBoundingClientRect();
            return {left: box.left, right: box.right, scroll: element.scrollWidth, client: element.clientWidth,
              font: parseFloat(getComputedStyle(element).fontSize), bodyFont: parseFloat(getComputedStyle(document.body).fontSize)};
          });
          expect(geometry.left).toBeGreaterThanOrEqual(0);
          expect(geometry.right).toBeLessThanOrEqual(width);
          expect(geometry.scroll).toBeLessThanOrEqual(geometry.client + 1);
          expect(geometry.font).toBeGreaterThanOrEqual(16);
          expect(geometry.bodyFont).toBeGreaterThanOrEqual(16);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          if (kind === 'normal') {
            await button.focus();
            await expect(button).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(log).toContainText('DONE: test passes');
            await checkbox.focus();
            await page.keyboard.press('Space');
            await expect(checkbox).not.toBeChecked();
          }
        }
        expect(errors).toEqual([]);
      } finally {await context.close(); await browser.close();}
    });
  }
}
