/**
 * Whole-site browser crawl. NOT part of `npm run check` and NOT part of the
 * Playwright suite — it visits every route in a real Chromium and takes
 * minutes, which is exactly what the E2E house rules say must never enter the
 * <3 minute regression suite.
 *
 * WHY A SEPARATE INSTRUMENT: the repo's static gates read no-JavaScript HTML.
 * They cannot see a console error, a hydration mismatch, a control with no
 * accessible name, or a page that scrolls sideways. Those are found by driving
 * a browser, and until now only a human ever did that.
 *
 * Serves build/ through the gzip mirror (tests/tools/gzip-serve.cjs), never
 * `docusaurus serve`: Pages gzips every text asset, the dev server sends none,
 * and measuring against the dev server overstates transfer cost by up to 40x.
 *
 * Usage:
 *   npm run build
 *   node scripts/audit-site-crawl.mjs [--out DIR] [--limit N] [--concurrency N]
 */
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_PATH = '/ai-coding-for-all';
const ORIGIN = 'http://127.0.0.1:4174';
const BASE = `${ORIGIN}${BASE_PATH}/`;

const args = process.argv.slice(2);
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i === -1 ? fallback : args[i + 1];
};
// Default OUT of the way, not into a dated evidence folder.
//
// This used to default to audit-evidence/overnight-2026-08-18/crawl, so simply
// running `npm run audit:site-crawl` overwrote the crawl record of the 18 August
// audit with today's numbers — silently, and in a tracked directory, so the
// only sign was three modified files in `git status`. A dated evidence folder is
// a claim about what was true on that date; a diagnostic run must not be able
// to rewrite it by accident. `research/` is gitignored, so a routine run now
// leaves the working tree clean, and re-recording a dated audit takes an
// explicit `--out`.
const OUT = path.resolve(ROOT, argOf('--out', 'research/site-crawl'));
const LIMIT = Number(argOf('--limit', '0')) || Infinity;
const CONCURRENCY = Number(argOf('--concurrency', '6'));
const VIEWPORT = {width: 1440, height: 900};

/** Landmarks whose text is chrome, not page content. */
const CHROME_SELECTORS = ['nav', 'footer', '.navbar', '.theme-doc-sidebar-container'];

function startMirror() {
  const proc = spawn('node', [path.join(ROOT, 'tests/tools/gzip-serve.cjs')], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  proc.stderr.on('data', (d) => {
    stderr += String(d);
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('gzip mirror did not start')), 15000);
    proc.stdout.on('data', (d) => {
      if (String(d).includes('gzip mirror')) {
        clearTimeout(timer);
        resolve(proc);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      const hint = /EADDRINUSE/.test(stderr)
        ? ' — port 4174 is already taken; kill the stale mirror first'
        : '';
      reject(new Error(`gzip mirror exited early (${code})${hint}`));
    });
  });
}

function readSitemapRoutes() {
  const file = path.join(ROOT, 'build/sitemap.xml');
  if (!fs.existsSync(file)) throw new Error('build/sitemap.xml missing — run npm run build first');
  const xml = fs.readFileSync(file, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  // Rewrite the published origin onto the local mirror.
  return [...new Set(locs.map((u) => u.replace(/^https?:\/\/[^/]+/, ORIGIN)))].sort();
}

/** Everything measured inside the page, in one pass. */
const PAGE_PROBE = () => {
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const accName = (el) => {
    const aria = norm(el.getAttribute('aria-label'));
    if (aria) return aria;
    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
      const t = labelledby
        .split(/\s+/)
        .map((id) => norm(document.getElementById(id)?.textContent))
        .filter(Boolean)
        .join(' ');
      if (t) return t;
    }
    const text = norm(el.textContent);
    if (text) return text;
    const img = el.querySelector('img[alt]');
    if (img && norm(img.getAttribute('alt'))) return norm(img.getAttribute('alt'));
    const title = norm(el.getAttribute('title'));
    if (title) return title;
    if (el.tagName === 'INPUT') {
      const v = norm(el.getAttribute('value'));
      if (v) return v;
    }
    return '';
  };

  const main = document.querySelector('main') || document.body;
  const pageH1s = [...document.querySelectorAll('h1')]
    .filter(visible)
    .filter((h) => !h.closest('nav') && !h.closest('footer') && !h.closest('.navbar'));
  const headings = [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')]
    .filter(visible)
    .map((h) => ({level: Number(h.tagName[1]), text: norm(h.textContent).slice(0, 120), id: h.id || ''}));

  // Heading order: a jump of more than one level down is the classic defect.
  const headingJumps = [];
  for (let i = 1; i < headings.length; i += 1) {
    const delta = headings[i].level - headings[i - 1].level;
    if (delta > 1) {
      headingJumps.push({
        from: `h${headings[i - 1].level}`,
        to: `h${headings[i].level}`,
        text: headings[i].text,
      });
    }
  }

  const de = document.documentElement;
  // Horizontal overflow: which elements actually stick out past the viewport.
  const vw = de.clientWidth;
  const overflowing = [];
  if (de.scrollWidth > vw + 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 1 && r.left < vw) {
        // Only report the outermost offender in each subtree.
        if (!overflowing.some((o) => o.el.contains(el))) {
          overflowing.push({el, right: Math.round(r.right), width: Math.round(r.width)});
        }
      }
      if (overflowing.length > 40) break;
    }
  }

  const chromeSel = ['nav', 'footer', '.navbar', '.theme-doc-sidebar-container'];
  const contentClone = main.cloneNode(true);
  for (const sel of chromeSel) contentClone.querySelectorAll(sel).forEach((n) => n.remove());

  const linksRaw = [...document.querySelectorAll('a[href]')];
  const buttonsRaw = [...document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]')];

  return {
    title: document.title,
    lang: de.getAttribute('lang') || '',
    hydrated: de.getAttribute('data-has-hydrated') === 'true',
    description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
    robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
    // Scoped to <main> at first, which reported the Updates archive (removed
    // 2026-11-20) as having no h1. It had one — Docusaurus put the hero <h1>
    // in a <header> BESIDE main, not inside it. Count every h1 that is page content, meaning
    // anything outside the navigation and footer landmarks.
    h1Count: pageH1s.length,
    h1Texts: pageH1s.map((h) => norm(h.textContent).slice(0, 120)),
    headings,
    headingJumps,
    domNodes: document.querySelectorAll('*').length,
    mainTextLength: norm(contentClone.textContent).length,
    renderedHeight: Math.round(de.scrollHeight),
    scrollWidth: Math.round(de.scrollWidth),
    clientWidth: vw,
    horizontalOverflowPx: Math.max(0, de.scrollWidth - vw),
    overflowingElements: overflowing.slice(0, 12).map((o) => ({
      selector:
        o.el.tagName.toLowerCase() +
        (o.el.id ? `#${o.el.id}` : '') +
        (typeof o.el.className === 'string' && o.el.className
          ? `.${o.el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
          : ''),
      right: o.right,
      width: o.width,
    })),
    counts: {
      links: linksRaw.length,
      buttons: buttonsRaw.length,
      images: document.querySelectorAll('img').length,
      details: document.querySelectorAll('details').length,
      selects: document.querySelectorAll('select').length,
      tables: document.querySelectorAll('table').length,
      iframes: document.querySelectorAll('iframe').length,
    },
    imagesMissingAlt: [...document.querySelectorAll('img')]
      .filter((img) => !img.hasAttribute('alt'))
      .slice(0, 20)
      .map((img) => img.getAttribute('src') || '(no src)'),
    // alt="" is a legitimate decorative marking; a missing attribute is not.
    decorativeImages: [...document.querySelectorAll('img[alt=""]')].length,
    unnamedControls: [
      ...buttonsRaw.filter(visible).filter((b) => !accName(b)).map((b) => ({
        kind: b.tagName.toLowerCase(),
        cls: typeof b.className === 'string' ? b.className.trim().slice(0, 80) : '',
      })),
      ...linksRaw.filter(visible).filter((a) => !accName(a)).map((a) => ({
        kind: 'a',
        cls: (a.getAttribute('href') || '').slice(0, 80),
      })),
      ...[...document.querySelectorAll('select, input:not([type="hidden"]), textarea')]
        .filter(visible)
        .filter((c) => {
          const byFor = c.id && document.querySelector(`label[for="${CSS.escape(c.id)}"]`);
          return !(byFor || c.getAttribute('aria-label') || c.getAttribute('aria-labelledby') || c.closest('label'));
        })
        .map((c) => ({kind: c.tagName.toLowerCase(), cls: c.id || c.getAttribute('name') || '(anonymous)'})),
    ].slice(0, 25),
    ids: [...document.querySelectorAll('[id]')].map((el) => el.id),
    internalLinks: [
      ...new Set(
        linksRaw
          .map((a) => a.getAttribute('href') || '')
          .filter((h) => h && !/^(https?:|mailto:|tel:|javascript:|#)/i.test(h))
          .map((h) => new URL(h, location.href).href)
          .filter((h) => h.startsWith(location.origin)),
      ),
    ],
    anchorLinks: [
      ...new Set(
        linksRaw
          .map((a) => a.getAttribute('href') || '')
          .filter((h) => h.includes('#') && !/^(https?:\/\/(?!127\.0\.0\.1)|mailto:|tel:)/i.test(h))
          .map((h) => new URL(h, location.href).href)
          .filter((h) => h.startsWith(location.origin) && h.includes('#')),
      ),
    ],
  };
};

async function crawlOne(context, url) {
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const responses = [];
  let htmlBytes = 0;
  let totalBytes = 0;
  let jsBytes = 0;
  let cssBytes = 0;

  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      const text = msg.text();
      // Only errors count as defects; hydration problems arrive as warnings.
      const hydration = /hydrat|did not match|server (?:HTML|rendered)|Minified React error/i.test(text);
      if (msg.type() === 'error' || hydration) {
        consoleErrors.push({type: msg.type(), text: text.slice(0, 500), hydration});
      }
    }
  });
  page.on('pageerror', (err) => pageErrors.push(String(err && err.message ? err.message : err).slice(0, 500)));
  page.on('requestfailed', (req) => {
    failedRequests.push({url: req.url().slice(0, 300), reason: req.failure()?.errorText || 'unknown'});
  });
  page.on('response', async (res) => {
    const status = res.status();
    const type = res.request().resourceType();
    let size = 0;
    try {
      const len = res.headers()['content-length'];
      size = len ? Number(len) : 0;
    } catch {}
    totalBytes += size;
    if (type === 'document') htmlBytes += size;
    if (type === 'script') jsBytes += size;
    if (type === 'stylesheet') cssBytes += size;
    if (status >= 400) {
      responses.push({url: res.url().slice(0, 300), status, type});
    }
  });

  const record = {url, ok: true};
  const t0 = Date.now();
  try {
    const resp = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 45000});
    record.status = resp ? resp.status() : null;
    const chain = [];
    let r = resp;
    let guard = 0;
    while (r && guard < 12) {
      const req = r.request();
      const redirected = req.redirectedFrom();
      if (!redirected) break;
      chain.unshift(redirected.url());
      r = await redirected.response();
      guard += 1;
    }
    record.redirectChain = chain;
    record.redirectLoop = guard >= 12 || new Set(chain).size !== chain.length;

    await page
      .waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 20000})
      .catch(() => {});
    // Let post-hydration effects settle before measuring.
    await page.waitForTimeout(350);

    record.loadMs = Date.now() - t0;
    Object.assign(record, await page.evaluate(PAGE_PROBE));
    record.timing = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      if (!nav) return null;
      return {
        domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
        loadEvent: Math.round(nav.loadEventEnd),
        responseEnd: Math.round(nav.responseEnd),
        transferSize: nav.transferSize || 0,
        decodedBodySize: nav.decodedBodySize || 0,
      };
    });
  } catch (err) {
    record.ok = false;
    record.error = String(err && err.message ? err.message : err).slice(0, 400);
  }

  record.consoleErrors = consoleErrors;
  record.pageErrors = pageErrors;
  record.failedRequests = failedRequests;
  record.httpErrorResources = responses;
  record.bytes = {html: htmlBytes, js: jsBytes, css: cssBytes, total: totalBytes};
  await page.close();
  return record;
}

/**
 * Resolve links and anchors by streaming crawl.jsonl three times instead of
 * holding 510 hydrated pages in memory at once. The first version kept every
 * page record, every element id on every page, and every internal href, then
 * ran matchAll over 6 MB HTML strings — it exhausted a 4 GB heap and died
 * AFTER a complete 510-route crawl. The crawl survived only because records
 * are streamed to disk as they land; the analysis is now streamed too.
 */
async function analyze(outDir) {
  const jsonl = path.join(outDir, 'crawl.jsonl');
  /**
   * One document, whatever the query string. The site deep-links into
   * /landscape with hundreds of distinct ?q= and ?atlas= values; treating
   * those as separate URLs meant fetching a 6 MB page 2,868 times and
   * keeping an id set for each, which exhausted a 4 GB heap in six seconds.
   * Static hosting ignores the query string, and so does the gzip mirror.
   */
  const docKey = (u) => u.split('#')[0].split('?')[0];
  const readLines = async function* () {
    const rl = (await import('node:readline')).createInterface({
      input: fs.createReadStream(jsonl, 'utf8'),
      crlfDelay: Infinity,
    });
    for await (const line of rl) if (line.trim()) yield JSON.parse(line);
  };

  // Pass 1 — what is linked, what is anchored, and what we already know.
  const statusOf = new Map();
  const linkBases = new Set();
  const anchorTargets = new Set();
  let routeCount = 0;
  for await (const r of readLines()) {
    routeCount += 1;
    statusOf.set(docKey(r.url), r.status ?? (r.ok ? 200 : 0));
    for (const l of r.internalLinks || []) linkBases.add(docKey(l));
    for (const a of r.anchorLinks || []) anchorTargets.add(a);
  }
  const anchorBases = new Set([...anchorTargets].map(docKey));

  // Pass 2 — keep ids ONLY for pages something actually anchors into.
  const idsOf = new Map();
  for await (const r of readLines()) {
    const base = docKey(r.url);
    if (anchorBases.has(base)) idsOf.set(base, new Set(r.ids || []));
  }

  // Fill the gaps over HTTP: targets nothing in the sitemap covers, such as
  // redirect stubs. Streamed, so a 6 MB page never becomes a match array.
  const unresolved = [...new Set([...linkBases, ...anchorBases])].filter(
    (u) => !statusOf.has(u) || (anchorBases.has(u) && !idsOf.has(u)),
  );
  for (const target of unresolved) {
    try {
      const res = await fetch(target, {redirect: 'follow'});
      statusOf.set(target, res.status);
      const isHtml = (res.headers.get('content-type') || '').includes('text/html');
      if (res.ok && isHtml && anchorBases.has(target) && !idsOf.has(target)) {
        const html = await res.text();
        const ids = new Set();
        // Production HTML is minified with UNQUOTED attributes (`id=foo`), so
        // a quoted-only regex reports every anchor on the site as broken.
        // That false positive fired on this script's first run.
        const re = /\sid=(?:"([^"]*)"|'([^']*)'|([^\s>"'`]+))/g;
        let m;
        while ((m = re.exec(html)) !== null) ids.add(m[1] ?? m[2] ?? m[3]);
        idsOf.set(target, ids);
      }
    } catch {
      statusOf.set(target, 0);
    }
  }

  // Pass 3 — grade each page and keep only a compact record.
  const pages = [];
  const byTitle = new Map();
  for await (const r of readLines()) {
    const brokenInternalLinks = (r.internalLinks || [])
      .map((l) => ({href: l, status: statusOf.get(docKey(l)) ?? 0}))
      .filter((x) => x.status === 0 || x.status >= 400);
    const brokenAnchors = (r.anchorLinks || [])
      .map((a) => {
        const base = docKey(a);
        const frag = decodeURIComponent(a.split('#')[1] || '');
        if (!frag) return null;
        const ids = idsOf.get(base);
        if (!ids) return null; // target never resolved; the link check reports it
        return ids.has(frag) ? null : {href: a, fragment: frag};
      })
      .filter(Boolean);

    const linkCount = (r.internalLinks || []).length;
    const anchorCount = (r.anchorLinks || []).length;
    delete r.ids;
    delete r.internalLinks;
    delete r.anchorLinks;
    Object.assign(r, {brokenInternalLinks, brokenAnchors, linkCount, anchorCount});
    pages.push(r);

    if (r.title) {
      if (!byTitle.has(r.title)) byTitle.set(r.title, []);
      byTitle.get(r.title).push(r.url);
    }
  }
  pages.sort((a, b) => a.url.localeCompare(b.url));
  const duplicateTitles = [...byTitle.entries()]
    .filter(([, urls]) => urls.length > 1)
    .map(([title, urls]) => ({title, urls}));
  return {routeCount, pages, duplicateTitles};
}

function writeReports(outDir, viewport, analysis) {
  const {pages, duplicateTitles} = analysis;
  fs.writeFileSync(
    path.join(outDir, 'crawl.json'),
    JSON.stringify(
      {
        generated: new Date().toISOString(),
        viewport,
        routeCount: pages.length,
        duplicateTitles,
        pages,
      },
      null,
      1,
    ),
  );

  const csvCols = [
    'url', 'status', 'title', 'h1Count', 'domNodes', 'mainTextLength', 'renderedHeight',
    'horizontalOverflowPx', 'htmlBytes', 'jsBytes', 'totalBytes', 'loadMs', 'hydrated',
    'consoleErrors', 'pageErrors', 'failedRequests', 'brokenInternalLinks', 'brokenAnchors',
    'unnamedControls', 'imagesMissingAlt', 'headingJumps', 'hasDescription', 'hasCanonical',
  ];
  const csv = [csvCols.join(',')];
  for (const r of pages) {
    csv.push(
      [
        r.url, r.status ?? '', JSON.stringify(r.title || ''), r.h1Count ?? '', r.domNodes ?? '',
        r.mainTextLength ?? '', r.renderedHeight ?? '', r.horizontalOverflowPx ?? '',
        r.bytes?.html ?? '', r.bytes?.js ?? '', r.bytes?.total ?? '', r.loadMs ?? '',
        r.hydrated ?? '', (r.consoleErrors || []).length, (r.pageErrors || []).length,
        (r.failedRequests || []).length, (r.brokenInternalLinks || []).length,
        (r.brokenAnchors || []).length, (r.unnamedControls || []).length,
        (r.imagesMissingAlt || []).length, (r.headingJumps || []).length,
        r.description ? 1 : 0, r.canonical ? 1 : 0,
      ].join(','),
    );
  }
  fs.writeFileSync(path.join(outDir, 'crawl.csv'), csv.join('\n'));

  const tally = (fn) => pages.filter(fn).length;
  const lines = [
    ['pages that failed to load', tally((r) => !r.ok)],
    ['non-200 status', tally((r) => r.status && r.status !== 200)],
    ['console errors', tally((r) => (r.consoleErrors || []).length)],
    ['page errors', tally((r) => (r.pageErrors || []).length)],
    ['failed network requests', tally((r) => (r.failedRequests || []).length)],
    ['never hydrated', tally((r) => r.ok && !r.hydrated)],
    ['h1 count != 1', tally((r) => r.ok && r.h1Count !== 1)],
    ['broken internal links', tally((r) => (r.brokenInternalLinks || []).length)],
    ['broken anchors', tally((r) => (r.brokenAnchors || []).length)],
    ['horizontal overflow', tally((r) => (r.horizontalOverflowPx || 0) > 1)],
    ['unnamed controls', tally((r) => (r.unnamedControls || []).length)],
    ['images with no alt attribute', tally((r) => (r.imagesMissingAlt || []).length)],
    ['heading-level jumps', tally((r) => (r.headingJumps || []).length)],
    ['missing meta description', tally((r) => r.ok && !r.description)],
    ['missing canonical', tally((r) => r.ok && !r.canonical)],
    ['near-empty content (<250 chars)', tally((r) => r.ok && (r.mainTextLength ?? 0) < 250)],
    ['redirect loops', tally((r) => r.redirectLoop)],
    ['duplicate titles', duplicateTitles.length],
  ];
  for (const [label, n] of lines) console.log(`  ${label.padEnd(34, '.')} ${n}`);
  return lines;
}

async function main() {
  fs.mkdirSync(OUT, {recursive: true});

  if (!args.includes('--analyze-only')) {
    const mirror = await startMirror();
    const browser = await chromium.launch();
    const context = await browser.newContext({viewport: VIEWPORT});

    let routes = readSitemapRoutes();
    if (routes.length > LIMIT) {
      // Sample ACROSS the sitemap, not the first N of it.
      //
      // slice(0, LIMIT) took a prefix, and the sitemap is grouped, so every
      // limited run crawled the same head of the docs tree and never reached
      // the tail. Measured on 2026-09-07: `--limit 250` crawled 250 routes and
      // included none of /landscape, /people or /learning — the three pages the
      // site is mostly for. A quick run that structurally cannot see the most
      // important pages is worse than no quick run, because it reports clean.
      //
      // The non-docs routes are pinned first because there are only a handful
      // of them and they are the ones a truncated run must not lose; the rest
      // are taken at an even stride, which is deterministic and reproducible.
      const pinned = routes.filter((route) => !/\/docs\//.test(route));
      const rest = routes.filter((route) => /\/docs\//.test(route));
      const room = Math.max(0, LIMIT - pinned.length);
      const stride = room > 0 ? Math.max(1, Math.floor(rest.length / room)) : 1;
      const sampled = [];
      for (let i = 0; i < rest.length && sampled.length < room; i += stride) sampled.push(rest[i]);
      routes = [...pinned.slice(0, LIMIT), ...sampled];
      console.log(
        `  limited to ${routes.length}: ${Math.min(pinned.length, LIMIT)} non-docs route(s) pinned, ` +
          `${sampled.length} docs routes sampled at a stride of ${stride}`,
      );
    }
    console.log(`Crawling ${routes.length} routes at ${VIEWPORT.width}x${VIEWPORT.height}`);

    // Stream each record to disk the moment it lands. A whole-site run
    // exhausted the heap once and would have taken every measurement with it;
    // a .jsonl trail means a crash costs the run, not the evidence.
    const stream = fs.createWriteStream(path.join(OUT, 'crawl.jsonl'), {flags: 'w'});
    let done = 0;
    let cursor = 0;
    const workers = Array.from({length: CONCURRENCY}, async () => {
      while (cursor < routes.length) {
        const i = cursor;
        cursor += 1;
        const rec = await crawlOne(context, routes[i]);
        stream.write(JSON.stringify(rec) + '\n');
        done += 1;
        if (done % 25 === 0) console.log(`  ${done}/${routes.length}`);
      }
    });
    await Promise.all(workers);
    await new Promise((resolve) => stream.end(resolve));
    await browser.close();
    mirror.kill();
  }

  // The analysis needs the mirror for any target the sitemap does not cover.
  const mirror2 = await startMirror();
  const analysis = await analyze(OUT);
  mirror2.kill();

  console.log(`\nWrote ${path.relative(ROOT, OUT)}/crawl.json, crawl.jsonl and crawl.csv (${analysis.pages.length} routes)`);
  writeReports(OUT, VIEWPORT, analysis);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
