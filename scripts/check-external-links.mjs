// External link checker for every URL the landscape and entry pages point at.
//
//   node scripts/check-external-links.mjs              check all, write report
//   node scripts/check-external-links.mjs --limit 40   check the 40 oldest
//   node scripts/check-external-links.mjs --json       machine output
//   node scripts/check-external-links.mjs --collect-only  inventory only
//
// DELIBERATELY NOT IN `npm run check`, and that is a design decision, not an
// omission. This script makes hundreds of network requests to third parties.
// Wiring it into the build would mean a vendor's outage, rate limiter or WAF
// fails our deploy — the build would be reporting someone else's uptime as our
// correctness. Worse, the failure would be intermittent, and an intermittent
// gate is one people learn to re-run until it passes, which costs more trust
// than it buys.
//
// So it runs on demand and writes a dated report. Its output is a worklist for
// a human, in the same spirit as freshness-report.mjs.
//
// What a failure here does NOT mean: that the entry is wrong. A 403 is usually
// a bot filter, and several of these hosts serve a challenge page to anything
// without a browser fingerprint. Those are reported separately from 404s,
// which are the ones that actually mean a page is gone.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {loadLandscapeSource} from './lib/landscape-source.mjs';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const blogRoot = path.join(projectRoot, 'blog');
const buildRoot = path.join(projectRoot, 'build');
const jsonOnly = process.argv.includes('--json');
const collectOnly = process.argv.includes('--collect-only');
const limitArg = process.argv.indexOf('--limit');
const limit = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;

const TIMEOUT_MS = 15000;
const CONCURRENCY = 8;

// Some hosts reject unknown clients outright. Sending a normal browser UA is
// not evasion — it is asking the way a reader's browser would ask, which is
// the thing we actually want to test.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function frontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!match) return out;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.+)\s*$/);
    if (kv) out[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (/\.mdx?$/.test(e.name)) out.push(path.relative(base, p));
  }
  return out;
}

function walkHtml(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(file, base, out);
    else if (/\.html?$/.test(entry.name)) out.push(path.relative(base, file));
  }
  return out;
}

function decodeHtmlUrl(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&#38;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function probeUrl(value) {
  try {
    const parsed = new URL(decodeHtmlUrl(value));
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    // Fragments are browser-local. Probe the document once and retain every
    // source location that points at it.
    parsed.hash = '';
    return parsed.href;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ collect
const targets = new Map(); // url -> {url, sources:[], checked}

function add(url, source, checked) {
  const normalized = url ? probeUrl(url) : null;
  if (!normalized) return;
  const existing = targets.get(normalized);
  if (existing) {
    if (!existing.sources.includes(source)) existing.sources.push(source);
    if (checked && (!existing.checked || checked < existing.checked)) existing.checked = checked;
  } else {
    targets.set(normalized, {url: normalized, sources: [source], checked: checked ?? null});
  }
}

function addMarkdownBodyLinks(source, where) {
  // These cover ordinary Markdown links, reference definitions, autolinks,
  // and MDX/HTML link props. The built-HTML pass below is the final authority;
  // this source pass keeps `--collect-only` useful before a build exists.
  const patterns = [
    /\]\(\s*<?(https?:\/\/[^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g,
    /^\s*\[[^\]]+\]:\s*<?(https?:\/\/[^\s>]+)>?/gm,
    /<(https?:\/\/[^\s>]+)>/g,
    /\b(?:href|to)=["'](https?:\/\/[^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) add(match[1], `${where} (body link)`, null);
  }
}

// Read the canonical split source directly. The compatibility snapshot is
// generated only after an editing wave is complete, so using it here would
// silently omit precisely the newest evidence URLs a maintainer is trying to
// audit.
const data = loadLandscapeSource(
  path.join(projectRoot, 'data', 'landscape-source'),
);
for (const c of data.categories) {
  for (const s of c.subcategories) {
    for (const i of s.items) {
      const id =
        i.kind === 'hub' ? i.permalink.split('/').pop() : i.id;
      const where = `landscape:${id}`;
      for (const [kind, url] of Object.entries(i.links ?? {})) {
        add(url, `${where} (${kind})`, i.linksChecked);
      }
      if (i.kind !== 'map-only') continue;
      add(i.homepage, where, i.costEvidence?.checked);
      add(i.costEvidence?.url, `${where} (cost evidence)`, i.costEvidence?.checked);
      add(
        i.lifecycleEvidence?.url,
        `${where} (lifecycle evidence)`,
        i.lifecycleEvidence?.checked,
      );
      add(
        i.languageEvidence?.url,
        `${where} (learning-language evidence)`,
        i.languageEvidence?.checked,
      );
      add(
        i.access?.url,
        `${where} (access evidence)`,
        i.access?.checked,
      );
      for (const fact of i.facts ?? []) {
        add(fact.url, `${where} (${fact.kind} fact)`, fact.checked);
      }
    }
  }
}

// The people directory. Link rot is its main failure mode over time: a person
// changes handle or takes a site down and the card quietly points nowhere,
// which is worse here than in the catalogue because the entry is about a
// human being. Swept alongside everything else so one command covers the site.
{
  const peopleFile = path.join(projectRoot, 'data', 'people.json');
  if (fs.existsSync(peopleFile)) {
    const people = JSON.parse(fs.readFileSync(peopleFile, 'utf8')).people ?? [];
    for (const person of people) {
      for (const [kind, url] of Object.entries(person.links ?? {})) {
        add(url, `people:${person.id} (${kind})`, person.checked);
      }
      for (const item of person.evidence ?? []) {
        add(item.url, `people:${person.id} (evidence)`, person.checked);
      }
    }
  }
}

for (const rel of walk(docsRoot)) {
  const source = fs.readFileSync(path.join(docsRoot, rel), 'utf8');
  const fm = frontmatter(source);
  if (fm.source) add(fm.source, `docs/${rel}`, fm.last_checked);
  if (fm.evidence) add(fm.evidence, `docs/${rel} (evidence)`, fm.last_checked);
  // Hub-backed landscape cards derive their claim links from these
  // frontmatter fields at build time. Check every one: testing only `source`
  // would leave a reader-visible pricing, eligibility, account, or
  // deadline link outside the report.
  for (const [field, label] of [
    ['cost_source', 'cost evidence'],
    ['access_region_source', 'region evidence'],
    ['access_account_source', 'account evidence'],
    ['access_deadline_source', 'deadline evidence'],
  ]) {
    if (fm[field]) {
      add(fm[field], `docs/${rel} (${label})`, fm.last_checked);
    }
  }
  addMarkdownBodyLinks(source, `docs/${rel}`);
}

for (const rel of walk(blogRoot)) {
  const source = fs.readFileSync(path.join(blogRoot, rel), 'utf8');
  addMarkdownBodyLinks(source, `blog/${rel}`);
}

// Built HTML catches links emitted by React/MDX components and custom pages,
// which a Markdown regex cannot see. It is deliberately additive: source
// labels remain more useful to a maintainer, while build labels close the
// reader-visible coverage gap.
for (const rel of walkHtml(buildRoot)) {
  const html = fs.readFileSync(path.join(buildRoot, rel), 'utf8');
  for (const match of html.matchAll(/\bhref=["'](https?:\/\/[^"']+)["']/g)) {
    add(match[1], `build/${rel} (rendered link)`, null);
  }
}

// Oldest-checked first, so a partial run with --limit checks the most stale.
let queue = [...targets.values()].sort((a, b) => (a.checked ?? '0').localeCompare(b.checked ?? '0'));
const skipped = Math.max(0, queue.length - limit);
if (Number.isFinite(limit)) queue = queue.slice(0, limit);

if (collectOnly) {
  const bodyTargets = queue.filter((item) =>
    item.sources.some((source) => source.includes('(body link)') || source.includes('(rendered link)')),
  ).length;
  const payload = {
    targets: queue.length,
    skipped,
    readerVisibleBodyTargets: bodyTargets,
    renderedHtmlIncluded: fs.existsSync(buildRoot),
  };
  if (jsonOnly) console.log(JSON.stringify(payload, null, 2));
  else console.log(
    `external links — ${payload.targets} collected; ${bodyTargets} appear in reader-visible bodies`
      + `; rendered HTML ${payload.renderedHtmlIncluded ? 'included' : 'not present'}`,
  );
  process.exit(0);
}

// -------------------------------------------------------------------- probe
async function probe(url) {
  const attempt = async (method) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method, redirect: 'follow', signal: ctrl.signal,
        headers: {'user-agent': UA, accept: 'text/html,*/*'},
      });
      return {status: res.status, finalUrl: res.url};
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    // HEAD first — cheap, and many hosts answer it correctly.
    let r = await attempt('HEAD');
    // A 405/403/501 on HEAD often just means HEAD is unsupported. Retry GET
    // before reporting anything, or the report fills with fake failures.
    if ([403, 405, 404, 501, 500].includes(r.status)) r = await attempt('GET');
    return r;
  } catch (err) {
    // Node's fetch fails on some TLS and HTTP/2 configurations that a browser
    // handles without complaint. On the first run four of five "unreachable"
    // URLs resolved perfectly under curl — reporting those as dead links would
    // have sent a human to fix four things that were never broken. So a
    // failure here is not believed until curl has also failed.
    const viaCurl = curlStatus(url);
    if (viaCurl.status > 0) {
      return {status: viaCurl.status, note: 'node fetch failed; verified reachable with curl'};
    }
    if (viaCurl.kind === 'auth-redirect-loop') {
      return {
        status: -1,
        error: 'redirects into a sign-in flow and never settles',
        note: 'a signed-in browser probably reaches it; the question is whether a gated page can evidence a claim',
      };
    }
    return {
      status: 0,
      error: err.name === 'AbortError' ? `timeout after ${TIMEOUT_MS}ms` : String(err.message ?? err),
      note: 'unreachable by both node fetch and curl',
    };
  }
}

function curlStatus(url) {
  try {
    const out = execFileSync('curl', [
      '-sS', '-o', '/dev/null', '-w', '%{http_code}', '-L', '--max-redirs', '10',
      '--max-time', String(Math.round(TIMEOUT_MS / 1000)), '-A', UA, url,
    ], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
    return {status: Number(out.trim()) || 0};
  } catch (err) {
    // curl exit 47 is "too many redirects". On this catalogue that is not a
    // broken link — it is a page that bounces a signed-out client through an
    // OAuth handshake and never settles. A browser with a session resolves it
    // fine. Naming the case matters: "unreachable" would send someone to fix a
    // URL that works, while "auth wall" asks the real question, which is
    // whether a sign-in-gated page is adequate evidence for a price claim.
    if (err.status === 47) return {status: -1, kind: 'auth-redirect-loop'};
    return {status: 0};
  }
}

const results = [];
let cursor = 0;
async function worker() {
  while (cursor < queue.length) {
    const item = queue[cursor++];
    const r = await probe(item.url);
    const redirected = r.finalUrl && r.finalUrl.replace(/\/$/, '') !== item.url.replace(/\/$/, '');
    results.push({
      url: item.url,
      status: r.status,
      error: r.error ?? null,
      note: r.note ?? null,
      redirectedTo: redirected ? r.finalUrl : null,
      checked: item.checked,
      sources: item.sources,
    });
    if (!jsonOnly && results.length % 25 === 0) {
      process.stderr.write(`  ${results.length}/${queue.length}\n`);
    }
  }
}
await Promise.all(Array.from({length: CONCURRENCY}, worker));

// ------------------------------------------------------------------- report
// Separated by what the reader must actually do about it.
// Hosts observed to redirect THIS MACHINE into a sign-in while serving the same
// page publicly to an ordinary browser. Bot mitigation, not a gate — and the
// distinction matters more here than anywhere else in this report, because the
// "auth wall" section tells a maintainer to doubt the EVIDENCE, not the link.
// Acting on a false positive here would mean weakening a correctly-sourced cost
// claim.
//
// ai.google.dev, checked 2026-08-01: curl with a browser user-agent gets a 302
// to accounts.google.com, but fetching the same URL from other infrastructure
// returns the full public pricing page ("Free Tier" and "Paid Tier" columns per
// model, no sign-in). Nine URLs behind five entries were affected.
//
// Add a host here only with a dated note saying how you established it.
const BOT_MITIGATED_NOT_GATED = new Set(['ai.google.dev']);

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

const gone = results.filter((r) => r.status === 404 || r.status === 410);
const authWalled = results.filter(
  (r) => r.status === -1 && !BOT_MITIGATED_NOT_GATED.has(hostOf(r.url)),
);
const botMitigated = results.filter(
  (r) => r.status === -1 && BOT_MITIGATED_NOT_GATED.has(hostOf(r.url)),
);
const unreachable = results.filter((r) => r.status === 0);
const blocked = results.filter((r) => [401, 403, 429].includes(r.status));
const otherClientError = results.filter(
  (r) =>
    r.status >= 400 &&
    r.status < 500 &&
    ![401, 403, 404, 410, 429].includes(r.status),
);
const serverError = results.filter((r) => r.status >= 500);
const moved = results.filter((r) => r.redirectedTo && r.status >= 200 && r.status < 300);
const ok = results.filter((r) => r.status >= 200 && r.status < 300 && !r.redirectedTo);
const classified = new Set([
  ...gone,
  ...authWalled,
  ...botMitigated,
  ...unreachable,
  ...blocked,
  ...otherClientError,
  ...serverError,
  ...moved,
  ...ok,
]);
const other = results.filter((result) => !classified.has(result));

const today = new Date().toISOString().slice(0, 10);
const summary = {
  date: today, checked: results.length, skipped,
  ok: ok.length, moved: moved.length, gone: gone.length,
  blocked: blocked.length, otherClientError: otherClientError.length,
  unreachable: unreachable.length, serverError: serverError.length,
  authWalled: authWalled.length,
  botMitigated: botMitigated.length,
  other: other.length,
};

if (jsonOnly) {
  console.log(JSON.stringify({...summary, results}, null, 2));
} else {
  const outDir = path.join(projectRoot, 'research', 'overnight');
  fs.mkdirSync(outDir, {recursive: true});
  const lines = [
    `# External link check — ${today}`, '',
    `Advisory. Not wired into \`npm run check\` — see the header of`,
    '`scripts/check-external-links.mjs` for why gating a build on third-party',
    'uptime costs more trust than it buys.', '',
    `Checked **${results.length}** distinct URLs` + (skipped ? ` (${skipped} skipped by --limit)` : '') + '.', '',
    '| Outcome | Count | What it means |',
    '| --- | ---: | --- |',
    `| OK | ${ok.length} | resolved, no redirect |`,
    `| Redirected | ${moved.length} | resolves, but the URL we publish is not the final one |`,
    `| **Gone (404/410)** | ${gone.length} | **the page is not there — act on these first** |`,
    `| Blocked (401/403/429) | ${blocked.length} | usually a bot filter, not a broken link |`,
    `| Other client error (4xx) | ${otherClientError.length} | unusual client response; inspect in a browser before disposition |`,
    `| Server error (5xx) | ${serverError.length} | their problem, probably temporary |`,
    `| Unreachable | ${unreachable.length} | DNS, TLS or timeout — for both node and curl |`,
    `| Auth wall | ${authWalled.length} | redirects into sign-in; a gated page is weak evidence |`,
    `| Bot-mitigated (verified public) | ${botMitigated.length} | this checker is refused, a browser is not — evidence stands |`,
    `| Other response | ${other.length} | an unexpected status that does not fit the categories above |`,
    '',
  ];
  const section = (title, rows, note) => {
    if (!rows.length) return;
    lines.push(`## ${title}`, '');
    if (note) lines.push(note, '');
    for (const r of rows.sort((a, b) => a.url.localeCompare(b.url))) {
      lines.push(`- \`${r.url}\` — ${r.error ?? r.status}${r.redirectedTo ? ` → ${r.redirectedTo}` : ''}`);
      lines.push(`  - used by: ${r.sources.join(', ')}`);
    }
    lines.push('');
  };
  section('Gone', gone, 'These need a human: repoint or retire the entry.');
  section('Redirected', moved, 'Publishing the final URL saves the reader a hop, but a redirect is not a fault — check the destination is the same product before changing anything.');
  section('Unreachable', unreachable, null);
  section('Server errors', serverError, null);
  section('Auth wall', authWalled, 'These settle in a signed-in browser. The question is not whether the link works but whether a page behind sign-in can serve as public evidence for a claim we publish.');
  section('Bot-mitigated (verified public)', botMitigated, 'These redirect THIS checker into a sign-in but serve the same page publicly to an ordinary browser — see BOT_MITIGATED_NOT_GATED in this script for how each host was established. No action: the evidence behind these links is sound, and treating them as gated would wrongly weaken a correctly-sourced claim.');
  section('Blocked', blocked, 'A 403 here usually means a bot filter. Open one in a browser before believing it.');
  section('Other client errors', otherClientError, 'These are neither a confirmed missing page nor a standard access block. Inspect them in a browser before changing a published link.');
  section('Other responses', other, 'These statuses did not fit another outcome. They remain explicit so the report total always reconciles.');

  fs.writeFileSync(path.join(outDir, 'external-link-check.md'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(outDir, 'external-link-check.json'),
    JSON.stringify({...summary, results}, null, 2) + '\n');

  console.log(`external links — ${results.length} checked${skipped ? `, ${skipped} skipped` : ''}`);
  console.log(`  ok ${ok.length} · redirected ${moved.length} · gone ${gone.length} · blocked ${blocked.length} · other-4xx ${otherClientError.length} · 5xx ${serverError.length} · unreachable ${unreachable.length} · auth-wall ${authWalled.length} · bot-mitigated ${botMitigated.length} · other ${other.length}`);
  console.log('\nwrote research/overnight/external-link-check.{md,json} — advisory, nothing edited');
  if (gone.length) console.log(`\n${gone.length} URL(s) returned 404/410 — these are the ones that need a human.`);
}
