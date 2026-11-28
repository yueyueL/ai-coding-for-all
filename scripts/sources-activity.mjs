#!/usr/bin/env node

// How alive each monitoring source is, read from the network.
//
// maintenance/sources.json lists the places agents watch
// (maintenance/playbooks/monitor.md). A discovery source earns its place by
// posting; one that has gone quiet only costs reading time. This reads each
// source's `feed` (or its `url` when it has no feed), finds the newest dated
// item in it, and lists the sources that are stale (nothing newer than
// --stale-days, default 90), unreachable, or undated. The weekly sources
// upkeep (monitor.md) acts on the list; this script never edits the registry.
//
// A source with access "x" or "login" is read through its open `feed` (a
// person's newsletter or blog) when it has one, and skipped otherwise. This
// script never polls X: agents read X accounts themselves, on X's own public
// pages or with authorised native X access. Nobody signs in or uses a service
// that gets round an access restriction for this.
// It is not part of `npm run check`: it needs the network, and its answer
// changes daily.
//
//   node scripts/sources-activity.mjs [--ids a,b] [--stale-days 90] [--today YYYY-MM-DD] [--json]
//
// Exit 0 with a report; 2 on a usage error.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const MONTHS = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11};

/**
 * The newest date written in a feed or page `text` that is not after `now`
 * plus one day, as YYYY-MM-DD, or null. Reads RSS pubDate and dc:date, Atom
 * updated and published, JSON date fields, and HTML <time datetime>.
 */
export function newestDate(text, now = new Date()) {
  const found = [];
  const add = (value) => {
    const time = Date.parse(value);
    if (!Number.isNaN(time)) found.push(time);
  };
  for (const match of text.matchAll(/<(?:pubDate|dc:date|updated|published|lastBuildDate)>\s*([^<]{8,60}?)\s*<\//gi)) add(match[1]);
  for (const match of text.matchAll(/"(?:date_published|date_modified|published_at|updated_at|pushed_at|createdAt|indexedAt|created_at|pubDate|datePublished|dateModified|addedDate|lastVerified|date)"\s*:\s*"([^"]{8,40})"/g)) add(match[1]);
  // Unix seconds in JSON APIs (an OpenRouter model's "created").
  for (const match of text.matchAll(/"(?:created|created_at|updated|published)"\s*:\s*(1\d{9})\b/g)) found.push(Number(match[1]) * 1000);
  for (const match of text.matchAll(/<(?:relative-)?time[^>]*\sdatetime=["']?([^"'\s>]{8,40})/gi)) add(match[1]);
  // RFC 822 dates in feeds that Date.parse reads differently across engines.
  for (const match of text.matchAll(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4}) \d{2}:\d{2}/g)) {
    found.push(Date.UTC(Number(match[3]), MONTHS[match[2].toLowerCase()], Number(match[1])));
  }
  const latest = now.getTime() + 24 * 60 * 60 * 1000;
  const floor = Date.UTC(2000, 0, 1);
  const kept = found.filter((time) => time >= floor && time <= latest);
  if (!kept.length) return null;
  return new Date(Math.max(...kept)).toISOString().slice(0, 10);
}

const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

/** Whether `text` is a feed (RSS, Atom or JSON), whose newest item date can be trusted. */
export function isFeed(text) {
  const head = text.slice(0, 2000).trimStart();
  return /^(?:<\?xml|<rss|<feed)/i.test(head) || /<(?:rss|feed)[\s>]/i.test(head) || /^[[{]/.test(head);
}

/**
 * What to read for `source`: its feed; else, for a GitHub repository or list,
 * the repository's commit feed (its page's dates are the README's, not the
 * last commit's); else its url.
 */
export function readTarget(source) {
  if (source.feed) return source.feed;
  const repo = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/.exec(source.url ?? '');
  if (repo && (source.kind === 'github-list' || source.kind === 'github-repo')) return `https://github.com/${repo[1]}/${repo[2]}/commits.atom`;
  return source.url;
}

async function read(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {'user-agent': 'Mozilla/5.0 (compatible; sources-activity)', accept: 'application/rss+xml, application/atom+xml, application/json, text/html;q=0.9, */*;q=0.5'},
    });
    const text = response.ok ? await response.text() : '';
    return {status: response.status, text};
  } catch (error) {
    return {status: 0, text: '', error: error.name === 'AbortError' ? 'timed out after 20 s' : error.message};
  } finally {
    clearTimeout(timer);
  }
}

async function main(args) {
  const option = (name) => {
    const at = args.indexOf(name);
    if (at === -1) return null;
    const value = args[at + 1];
    if (value === undefined || value.startsWith('--')) {
      console.error(`sources-activity: ${name} needs a value`);
      process.exit(2);
    }
    return value;
  };
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const doc = JSON.parse(fs.readFileSync(path.join(root, 'maintenance/sources.json'), 'utf8'));
  const today = option('--today') ?? new Date().toISOString().slice(0, 10);
  const staleDays = Number(option('--stale-days') ?? 90);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(staleDays) || staleDays < 1) {
    console.error('sources-activity: --today must be YYYY-MM-DD and --stale-days a positive number');
    process.exit(2);
  }
  const wanted = option('--ids')?.split(',').map((id) => id.trim()).filter(Boolean);
  const sources = doc.sources.filter((source) => !wanted || wanted.includes(source.id));
  const now = new Date(`${today}T12:00:00Z`);
  const rows = [];
  const queue = [...sources];
  async function worker() {
    for (let source = queue.shift(); source; source = queue.shift()) {
      // An X or login-only source is read through its open feed when it has
      // one (a person's newsletter or blog), and skipped otherwise.
      if ((source.access === 'x' || source.access === 'login') && !source.feed) {
        rows.push({id: source.id, state: 'skipped', note: source.access === 'x' ? 'an X account: read it on X (agents do, this script does not)' : 'needs a login'});
        continue;
      }
      const target = readTarget(source);
      const {status, text, error} = await read(target);
      if (!text) {
        rows.push({id: source.id, state: 'unreachable', note: error ?? `HTTP ${status}`, target});
        continue;
      }
      const newest = newestDate(text, now);
      const feed = isFeed(text);
      if (!newest) rows.push({id: source.id, state: 'undated', note: 'no dated item found; give it a feed or check by hand', target});
      else if (!feed) {
        // A page's dates may be old ones it quotes, not its newest item: only
        // a feed can show a source has gone quiet.
        const age = daysBetween(newest, today);
        rows.push({id: source.id, state: age > staleDays ? 'undated' : 'active', newest, age, target, note: age > staleDays ? `a page, not a feed: newest date seen ${newest}; give it a feed or check by hand` : undefined, recorded: source.lastPost ?? null});
      } else {
        const age = daysBetween(newest, today);
        rows.push({id: source.id, state: age > staleDays ? 'stale' : 'active', newest, age, target, recorded: source.lastPost ?? null});
      }
    }
  }
  await Promise.all(Array.from({length: 6}, () => worker()));
  const order = ['unreachable', 'stale', 'undated', 'skipped', 'active'];
  rows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || (b.age ?? 0) - (a.age ?? 0) || a.id.localeCompare(b.id));
  if (args.includes('--json')) {
    console.log(JSON.stringify({today, staleDays, rows}, null, 2));
    return;
  }
  const count = (state) => rows.filter((row) => row.state === state).length;
  console.log(`sources-activity ${today}: ${rows.length} sources; ${count('active')} active, ${count('stale')} stale (> ${staleDays} days), ${count('unreachable')} unreachable, ${count('undated')} undated, ${count('skipped')} skipped (X or login)`);
  for (const row of rows.filter((row) => row.state !== 'active' && row.state !== 'skipped')) {
    console.log(`  ${row.state.padEnd(11)} ${row.id}${row.newest ? ` — newest ${row.newest} (${row.age} days)` : ''}${row.note ? ` — ${row.note}` : ''}`);
  }
  console.log('Act on these in the weekly sources upkeep (maintenance/playbooks/monitor.md): fix the url or feed, or remove the source with this line as the reason.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
