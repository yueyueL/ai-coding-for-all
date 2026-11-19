import dns from 'node:dns';
import net from 'node:net';
import {isObject} from './core.mjs';

// ---------------------------------------------------------------------------
// Quote confirmation: does the page say what the request says it says?
// ---------------------------------------------------------------------------

// Chinese and Japanese put no space between words, so one beside a Han, kana,
// CJK-punctuation or full-width character is tag stripping's: a CCF notice
// split by <span>s read "基金申报截止时间为： 2026 年 11 月", and no contiguous
// quote of it could be confirmed (2026-11-01). Removed before NFKC turns the
// full-width "：" into an ASCII colon. Korean keeps its spaces.
const CJK = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\u3000-\\u303f\\uff00-\\uffef';
const SPACE_BEFORE_CJK = new RegExp(`\\s+(?=[${CJK}])`, 'gu');
const SPACE_AFTER_CJK = new RegExp(`([${CJK}])\\s+`, 'gu');

export function normalizeForQuote(text) {
  return String(text)
    .replace(SPACE_BEFORE_CJK, '')
    .replace(SPACE_AFTER_CJK, '$1')
    .normalize('NFKC')
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/ /g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    // Tag stripping leaves "Duration</strong>: 1 hour" as "duration : 1 hour".
    .replace(/ ([:;,.!?)\]])/g, '$1')
    .replace(/([(\[]) /g, '$1')
    .trim();
}

export const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', para: '¶', sect: '§', middot: '·', copy: '©'};

// Inline elements a browser draws with no break between them. Some sites split
// one run of text across adjacent ones: a Google Sites page wrote
// "<span>November 2</span><span>9</span> (Sunday)", which reads "November 2 9"
// when every tag is a space (2026-11-19). `joinInline` reads such a page the way
// it shows; every other tag (a paragraph, a list item, a line break, an image)
// still reads as a space.
const INLINE_TAGS = /<\/?(?:a|abbr|b|bdi|bdo|cite|code|data|del|dfn|em|font|i|ins|kbd|mark|q|s|samp|small|span|strong|sub|sup|time|u|var|wbr)\b[^<>]*>/gi;

/** Remove each block from `open` to the first `close` after it, in one pass.
 * A lazy regex such as /<script[\s\S]*?<\/script>/ scans to the end of the
 * page from every opening it cannot close: a page of 40,000 unclosed
 * "<script" took 14 s (2026-11-19). Like that regex, the first opening with
 * no close leaves the rest of the page as it is. */
function stripBlocks(text, open, close) {
  const opening = new RegExp(open, 'gi');
  const closing = new RegExp(close, 'gi');
  let out = '';
  let at = 0;
  for (;;) {
    opening.lastIndex = at;
    const start = opening.exec(text);
    if (!start) return out + text.slice(at);
    closing.lastIndex = start.index + start[0].length;
    const end = closing.exec(text);
    if (!end) return out + text.slice(at);
    out += `${text.slice(at, start.index)} `;
    at = end.index + end[0].length;
  }
}

export function pageText(html, {joinInline = false} = {}) {
  let visible = String(html);
  for (const [open, close] of [['<!--', '-->'], ['<script', '<\\/script>'], ['<style', '<\\/style>'], ['<noscript', '<\\/noscript>']]) {
    visible = stripBlocks(visible, open, close);
  }
  // A tag ends at the next '>' before any other '<', so a page of unclosed
  // '<' is read in one pass too.
  return (joinInline ? visible.replace(INLINE_TAGS, '') : visible)
    .replace(/<[^<>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole);
}

/** Does `text` contain `quote`? An ellipsis in the quote stands for omitted
 * words, so each part must appear, in order. */
export function quoteFound(text, quote) {
  return quoteFoundIn(normalizeForQuote(text), quote);
}

/** quoteFound on text already put through normalizeForQuote: a page read
 * once is searched for each of its quotes without normalizing it again. */
export function quoteFoundIn(haystack, quote) {
  const parts = normalizeForQuote(quote).split(/\s*(?:…|\.\.\.)\s*/).filter((part) => part.length > 0);
  let from = 0;
  for (const part of parts) {
    const at = haystack.indexOf(part, from);
    if (at === -1) return false;
    from = at + part.length;
  }
  return parts.length > 0;
}

/** Every (url, quote) pair a request carries. */
export function quotesOf(request) {
  const pairs = [];
  for (const [index, op] of request.operations.entries()) {
    if (isObject(op.evidence) && op.evidence.quote) pairs.push({index, url: op.evidence.url, quote: op.evidence.quote});
    for (const entry of Array.isArray(op.evidence) ? op.evidence : []) {
      if (isObject(entry) && entry.quote) pairs.push({index, url: entry.url, quote: entry.quote});
    }
    for (const entry of op.quotes ?? []) if (isObject(entry) && entry.quote) pairs.push({index, url: entry.url, quote: entry.quote});
    for (const entry of Array.isArray(op.assessment?.evidence) ? op.assessment.evidence : []) {
      if (isObject(entry) && entry.quote) pairs.push({index, url: entry.url, quote: entry.quote});
    }
    // A new row's facts each carry their own quote, from the page the fact cites.
    for (const fact of op.op === 'add' && Array.isArray(op.row?.facts) ? op.row.facts : []) {
      if (isObject(fact) && fact.quote) pairs.push({index, url: fact.url, quote: fact.quote});
    }
  }
  return pairs;
}

// ---------------------------------------------------------------------------
// Which pages the quote check may fetch
// ---------------------------------------------------------------------------
//
// A request names the pages `--fetch` requests, so a request could point this
// machine at http://127.0.0.1:…/latest/meta-data/… (a cloud metadata
// address) or at a public page that redirects there (2026-11-19). Only an
// https page on a public address is fetched, and each redirect is followed by
// hand and checked the same way. A name is resolved before it is fetched;
// the fetch resolves it again, so a DNS answer that changes in between is
// not covered.

const MAX_REDIRECTS = 5;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
// The most of one page the quote check reads, counted after decompression: a
// 64 KiB gzip body once grew to 64 MiB in memory (2026-11-19). An official
// page is far smaller; a larger one is "unreachable", never read in part.
export const MAX_PAGE_BYTES = 5 * 1024 * 1024;
// The most quotes one request may ask --fetch to confirm. The largest real
// request quoted 47 passages (2026-11-18); `plan` refuses more than this.
export const MAX_QUOTES = 100;

/** A response's text, or null once it passes `cap` bytes: the body is read
 * as a stream and cancelled there, so a huge or compressed page never lands
 * in memory whole. A response without a stream (a test's stand-in) is read
 * with text() and measured after. */
async function readCapped(response, cap = MAX_PAGE_BYTES) {
  if (!response.body?.getReader) {
    const text = await response.text();
    return Buffer.byteLength(text) > cap ? null : text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > cap) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, {stream: true});
  }
  return text + decoder.decode();
}

function privateIpv4(address) {
  const [a, b, c] = address.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 // this network, private, loopback; multicast and reserved
    || (a === 100 && b >= 64 && b <= 127) // carrier-grade NAT
    || (a === 169 && b === 254) // link-local: cloud metadata lives here
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
    // IETF protocol assignments and TEST-NET-1 only: the rest of 192.0/16
    // is public (WordPress.com serves from 192.0.78.0/24).
    || (a === 192 && b === 0 && (c === 0 || c === 2))
    || (a === 198 && (b === 18 || b === 19)); // benchmarking
}

function ipv6Groups(address) {
  let text = address.toLowerCase().split('%')[0];
  const v4 = text.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number);
    text = `${text.slice(0, -v4[0].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, tail] = text.split('::');
  const first = head ? head.split(':') : [];
  const last = tail === undefined ? [] : tail ? tail.split(':') : [];
  const fill = tail === undefined ? [] : Array(8 - first.length - last.length).fill('0');
  return [...first, ...fill, ...last].map((group) => parseInt(group || '0', 16));
}

/** True for an address a maintenance run must never fetch from: loopback,
 * private, link-local, unique-local, carrier-grade NAT, multicast,
 * unspecified or reserved, in IPv4, IPv6 or IPv4 carried inside IPv6. */
export function privateAddress(address) {
  const version = net.isIP(address);
  if (version === 4) return privateIpv4(address);
  if (version !== 6) return true;
  const g = ipv6Groups(address);
  const zeros = (from, to) => g.slice(from, to).every((group) => group === 0);
  const embedded = () => privateIpv4([g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255].join('.'));
  if (zeros(0, 5) && g[5] === 0xffff) return embedded(); // IPv4-mapped
  if (g[0] === 0x64 && g[1] === 0xff9b && zeros(2, 6)) return embedded(); // NAT64
  if (zeros(0, 6)) return true; // unspecified, loopback, IPv4-compatible
  return (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0 // link-local, site-local
    || (g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xff00) === 0xff00; // unique-local (metadata fd00:ec2::254), multicast
}

const lookupAll = (host) => dns.promises.lookup(host, {all: true, verbatim: true});

/** Why `url` may not be fetched, or null. `lookup` resolves a host name to
 * [{address}]; null skips resolution (an offline fixture, tests only). */
async function fetchRefusal(url, lookup) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return {status: 'refused', error: 'not a URL'};
  }
  if (parsed.protocol !== 'https:') return {status: 'refused', error: `${parsed.protocol} is not https`};
  if (parsed.username || parsed.password) return {status: 'refused', error: 'a URL with credentials'};
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) return privateAddress(host) ? {status: 'refused', error: `${host} is a private or local address`} : null;
  if (/(?:^|\.)localhost\.?$/i.test(host)) return {status: 'refused', error: `${host} is this machine`};
  if (!lookup) return null;
  let addresses;
  try {
    addresses = await lookup(host);
  } catch (error) {
    return {status: 'unreachable', error: `${host} does not resolve (${error.code ?? error.message})`};
  }
  const local = (addresses ?? []).find((entry) => privateAddress(entry.address));
  if (local || !addresses?.length) return {status: 'refused', error: `${host} resolves to ${local ? `${local.address}, a private or local address` : 'nothing'}`};
  return null;
}

/** Fetch an official page for the quote check: refuse what fetchRefusal
 * refuses, and follow at most MAX_REDIRECTS redirects by hand, checking
 * each hop before requesting it. Returns {response} or {status, error}. */
export async function fetchPage(url, {fetchImpl = globalThis.fetch, lookup = lookupAll, signal, headers} = {}) {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const refusal = await fetchRefusal(current, lookup);
    if (refusal) return hop === 0 ? refusal : {...refusal, error: `redirected to ${current}: ${refusal.error}`};
    const response = await fetchImpl(current, {redirect: 'manual', signal, headers});
    const location = REDIRECTS.has(response.status) ? response.headers?.get?.('location') : null;
    if (!location) return {response};
    current = new URL(location, current).href;
  }
  return {status: 'refused', error: `more than ${MAX_REDIRECTS} redirects`};
}

/**
 * Fetch each quoted page and look for the quote. `status` is one of
 * confirmed | not-found | gone (404/410) | blocked (401/403/429) |
 * unreachable | empty (a JavaScript shell with no readable text) |
 * refused (not a public https page: never requested).
 * CONTRIBUTING.md: "A blocked fetch is not a dead programme" — so only
 * not-found on a page that answered with text is evidence against a quote.
 * `lookup` resolves host names before fetching; tests and the offline
 * fixture pass their own, or null.
 */
export async function confirmQuotes(request, {fetchImpl = globalThis.fetch, lookup = lookupAll, timeoutMs = 20000} = {}) {
  const pages = new Map();
  const results = [];
  for (const pair of quotesOf(request)) {
    if (!pages.has(pair.url)) {
      pages.set(pair.url, (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const fetched = await fetchPage(pair.url, {
            fetchImpl,
            lookup,
            signal: controller.signal,
            headers: {'user-agent': 'AI-Coding-for-All-maintenance/1 (evidence check)', accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5'},
          });
          if (fetched.status) return {status: fetched.status, error: fetched.error};
          const {response} = fetched;
          if ([404, 410].includes(response.status)) return {status: 'gone', http: response.status};
          if ([401, 403, 429].includes(response.status)) return {status: 'blocked', http: response.status};
          if (!response.ok) return {status: 'unreachable', http: response.status};
          const html = await readCapped(response);
          if (html === null) return {status: 'unreachable', http: response.status, error: `the page is larger than ${MAX_PAGE_BYTES / 1024 / 1024} MiB`};
          const text = pageText(html);
          const spaced = normalizeForQuote(text);
          if (spaced.length < 400) return {status: 'empty', http: response.status, text};
          // Normalized once per page, in both readings, and searched per quote.
          return {status: 'fetched', http: response.status, text, haystacks: [spaced, normalizeForQuote(pageText(html, {joinInline: true}))]};
        } catch (error) {
          return {status: 'unreachable', error: error.name === 'AbortError' ? 'timeout' : error.message};
        } finally {
          clearTimeout(timer);
        }
      })());
    }
    const page = await pages.get(pair.url);
    // Found in the page read with every tag as a space, or as the page shows it
    // (inline elements joined): either is the page's own text.
    const found = page.status === 'fetched' && page.haystacks.some((haystack) => quoteFoundIn(haystack, pair.quote));
    const status = page.status === 'fetched' ? (found ? 'confirmed' : 'not-found') : page.status;
    results.push({...pair, status, http: page.http ?? null, error: page.error ?? null});
  }
  return results;
}

/** Fold quote results into a plan. From a person, a quote the checker could
 * not confirm is a warning: they open the page and decide. From an
 * unattended agent it is an error, whatever the reason: a quote no page
 * showed is no evidence, and a blocked, empty, gone or unreachable page is
 * never grounds to change, close or retire anything (rules.md, Evidence 4).
 * An invented quote on a page that answered 403 once retired a programme
 * with a warning (2026-11-19). */
export function withQuoteResults(planned, results) {
  const agent = planned.request.actor?.kind === 'agent';
  const errors = [...planned.errors];
  const warnings = [...planned.warnings];
  const flags = new Set(planned.flags);
  for (const result of results) {
    const excerpt = String(result.quote).replace(/\s+/g, ' ');
    const where = `operations[${result.index}] quote "${excerpt.length > 70 ? `${excerpt.slice(0, 67)}…` : excerpt}" from ${result.url}`;
    if (result.status === 'confirmed') continue;
    if (result.status === 'not-found') (agent ? errors : warnings).push(`${where}: the page answered, and does not contain the quote`);
    else {
      const why = `could not be confirmed (${result.status}${result.http ? ` ${result.http}` : ''}${result.error ? `: ${result.error}` : ''})`;
      if (agent) errors.push(`${where}: ${why} — an unattended agent cannot rely on a page it could not read: write no change, mark the task needs-human and say you could not read the page`);
      else warnings.push(`${where}: ${why} — open it in a browser`);
      flags.add('unconfirmed-evidence');
    }
  }
  return {...planned, ok: errors.length === 0, errors, warnings, flags: [...flags].sort(), files: errors.length ? [] : planned.files, quotes: results};
}
