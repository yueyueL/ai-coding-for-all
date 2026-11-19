// Probe the people directory's own links for rot.
//
//   node scripts/probe-people-links.mjs                 blogs, sites, newsletters
//   node scripts/probe-people-links.mjs --kinds github,x --limit 200
//
// DELIBERATELY NOT IN `npm run check`, for the same reason
// check-external-links is not: it makes hundreds of third-party requests, and
// a gate that reports somebody else's uptime as our correctness is a gate
// people learn to re-run until it passes.
//
// This exists next to check-external-links because that script checks the
// OLDEST urls across the whole site, and a person's blog rots on a different
// clock from a course page. Personal sites and newsletters are where a
// directory of people goes stale first: someone lets a domain lapse, moves
// from Substack to their own domain, or stops.
//
// WHAT A NON-200 DOES NOT MEAN. Every one of these was learnt the hard way in
// this repository and each one, taken at face value, would have deleted a
// person who is publishing fine:
//   - bsky.app serves 404 to anything without a browser fingerprint. Resolve
//     the handle through the public AT Protocol API instead.
//   - LinkedIn answers 999, Zhihu 403, Bilibili 412, npm 403 to robots.
//   - Some hosts 404 a HEAD and 200 the same URL for a GET.
//   - Cloudflare and friends serve a challenge page with a 403 to a curl UA.
// So: GET not HEAD, a browser user-agent, and the classes are reported
// separately. Only 404 and 410 mean "the page is not there".

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const argv = process.argv.slice(2);
const kindsArg = argv.find((a) => a.startsWith('--kinds='))?.split('=')[1];
const limitArg = Number(argv.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? 0);
const KINDS = new Set((kindsArg ?? 'blog,site,newsletter').split(','));

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const people = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'data', 'people.json'), 'utf8'),
).people;

const targets = [];
for (const person of people) {
  for (const [kind, url] of Object.entries(person.links ?? {})) {
    if (KINDS.has(kind)) targets.push({person: person.id, kind, url});
  }
}
const work = limitArg > 0 ? targets.slice(0, limitArg) : targets;
console.log(`probing ${work.length} link(s) of kind ${[...KINDS].join(', ')} across ${people.length} people\n`);

/** Bluesky needs the API; the web app lies to robots. */
async function probeBluesky(url) {
  const handle = url.match(/bsky\.app\/profile\/([^/?#]+)/)?.[1];
  if (!handle) return {state: 'other', status: 0, note: 'unparseable bsky url'};
  const api = `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(handle)}`;
  try {
    const response = await fetch(api, {headers: {'user-agent': UA}});
    if (response.ok) return {state: 'ok', status: 200, note: 'resolved via getProfile'};
    return {state: response.status === 400 ? 'gone' : 'other', status: response.status, note: 'getProfile'};
  } catch (error) {
    return {state: 'unreachable', status: 0, note: String(error).slice(0, 60)};
  }
}

async function probe(url) {
  if (/bsky\.app\/profile\//.test(url)) return probeBluesky(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    // GET, never HEAD: several hosts 404 a HEAD and 200 the same GET.
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*'},
    });
    const status = response.status;
    if (status >= 200 && status < 300) return {state: 'ok', status};
    if (status === 404 || status === 410) return {state: 'gone', status};
    if ([401, 403, 429, 999, 412].includes(status)) return {state: 'blocked', status};
    if (status >= 500) {
      // Ask twice before calling it a server error.
      //
      // A run of 900 links at concurrency 8 drew 30 GitHub 504s on
      // 2026-09-07. Every one of the three I spot-checked answered 200 to a
      // single curl a moment later: they were rate-limiting the burst, not
      // failing. Reporting those as "server error" puts thirty rows on a
      // human's worklist that have nothing wrong with them, which is how a
      // checker teaches people to skim it.
      //
      // The retry has to WAIT. An immediate second request recovered nothing,
      // because the limit was still in force; the same URL answered 200 after
      // a 45-second pause. Two seconds is enough to clear a burst without
      // making a clean run noticeably slower — only 5xx rows pay it.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const second = await curlStatus(url);
      if (second >= 200 && second < 400) {
        return {state: 'ok', status: second, note: `${status} on the first try; a single curl got ${second}`};
      }
      return {state: 'server-error', status};
    }
    return {state: 'other', status};
  } catch (error) {
    // node's fetch gave up where curl does not, twice in the first run:
    // llm-arena.kcores.com and racheleditullio.com both answer 200 to curl in
    // under six seconds. A checker that reports a live site as unreachable
    // teaches people to ignore it, so ask a second implementation before
    // saying it.
    const second = await curlStatus(url);
    if (second >= 200 && second < 400) {
      return {state: 'ok', status: second, note: 'node fetch failed; curl got it'};
    }
    return {state: 'unreachable', status: 0, note: String(error.message ?? error).slice(0, 60)};
  } finally {
    clearTimeout(timer);
  }
}

/** A second opinion from a different HTTP stack. */
async function curlStatus(url) {
  try {
    const {execFileSync} = await import('node:child_process');
    const out = execFileSync(
      'curl',
      ['-sS', '-o', '/dev/null', '-w', '%{http_code}', '-L', '--max-time', '45', '-A', UA, url],
      {encoding: 'utf8', timeout: 50_000},
    );
    return Number(out.trim()) || 0;
  } catch {
    return 0;
  }
}

const results = [];
const CONCURRENCY = 8;
let cursor = 0;
async function worker() {
  while (cursor < work.length) {
    const index = cursor;
    cursor += 1;
    const target = work[index];
    const outcome = await probe(target.url);
    results.push({...target, ...outcome});
    if (results.length % 50 === 0) console.log(`  ${results.length}/${work.length}`);
  }
}
await Promise.all(Array.from({length: CONCURRENCY}, worker));

const by = (state) => results.filter((row) => row.state === state);
console.log(
  `\nok ${by('ok').length} · gone ${by('gone').length} · blocked ${by('blocked').length} · ` +
    `server-error ${by('server-error').length} · unreachable ${by('unreachable').length} · other ${by('other').length}`,
);

if (by('gone').length > 0) {
  console.log('\nGONE — these need a human. 404 or 410 with a browser user-agent:');
  for (const row of by('gone')) console.log(`  ${row.person} (${row.kind}) ${row.url}  [${row.status}]`);
}
if (by('unreachable').length > 0) {
  console.log('\nUNREACHABLE — DNS, TLS or timeout. Often a lapsed domain; check by hand:');
  for (const row of by('unreachable')) console.log(`  ${row.person} (${row.kind}) ${row.url}  ${row.note ?? ''}`);
}
const recovered = results.filter((row) => row.state === 'ok' && row.note);
if (recovered.length > 0) {
  console.log(
    `\n${recovered.length} link(s) answered only on the second try and are counted ok — ` +
      'a first attempt that fails is not a finding.',
  );
}
if (by('server-error').length > 0) {
  console.log('\nSERVER ERROR — probably theirs and probably temporary:');
  for (const row of by('server-error')) console.log(`  ${row.person} (${row.kind}) ${row.url}  [${row.status}]`);
}
console.log('\nBlocked responses are not deaths. Nothing was edited.');
if (by('server-error').length > 0) {
  console.log(
    'A large run rate-limits GitHub: 5xx here usually means we asked too fast,\n' +
      'not that an account is gone. Each was retried once after a two-second\n' +
      'pause; re-run just those with --limit if you want a third opinion.',
  );
}
