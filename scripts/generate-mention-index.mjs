// Mention index: every hub-authored leaf entry under tools / learn /
// opportunities, and every docs page that actually points at it.
//
// WHY THIS EXISTS: a planned "everything this site says about X" page needs
// a data layer before anyone commits to a route. The site already catalogues
// entries it never mentions again; that number is the product question, so
// this script measures inbound *links* rather than guessing from names.
//
// WHY LINKS, NOT NAMES: catalogue names include ordinary English words
// (Anything, ReadMe, mise, Void, Marker, Instructor, Observable). A
// substring pass reports 178 hits for "ReadMe" and is noise. Link targets
// and `source:` / `homepage` URLs are unambiguous. This file never records
// a name-in-prose hit.
//
// WHY A SCRIPT, NOT A WIRED PLUGIN: the emitter follows the same frontmatter
// walk as plugins/materials-index.js, but it is not registered in
// docusaurus.config.ts (that file is owned elsewhere). Run it directly:
//
//   node scripts/generate-mention-index.mjs          write data/mention-index.json
//   node scripts/generate-mention-index.mjs --check  exit 1 if the file drifted
//
// Category indexes that render <ShelfLandscape> do not count as inbound
// unless they also carry a markdown (or HTML <a>) link. That is deliberate:
// the component is a generated inventory, not an authored mention.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  LANDSCAPE_SOURCE_DIRECTORY,
  loadLandscapeSource,
} from './lib/landscape-source.mjs';

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsRoot = path.join(projectRoot, 'docs');
const outputFile = path.join(projectRoot, 'data', 'mention-index.json');

const ENTRY_SECTIONS = Object.freeze(['tools', 'learn', 'opportunities']);

// Required browse-axis tags. Every material page carries a level and a cost;
// most also carry format and made-by. Those peer lists belong once, inverted,
// in `byTag`. Per-entry `sharedTags` is label -> peer-count for the optional
// topic/audience tags only.
const TAXONOMY_TAGS = Object.freeze([
  'newcomer',
  'intermediate',
  'advanced',
  'free',
  'free-tier',
  'freemium',
  'student',
  'paid',
  'unknown',
  'video',
  'reading',
  'interactive',
  'by-university',
  'by-government',
  'by-product-company',
  'by-commercial-publisher',
  'by-nonprofit',
  'by-open-project',
  'by-individual',
]);
const TAXONOMY_TAG_SET = new Set(TAXONOMY_TAGS);

const checkOnly = process.argv.includes('--check');

function walkMarkdownFiles(dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(full));
    } else if (/\.mdx?$/.test(item.name)) {
      files.push(full);
    }
  }
  return files;
}

function posixRel(from, to) {
  return path.relative(from, to).split(path.sep).join('/');
}

function stripTrailingSlash(value) {
  if (!value || value === '/') return value || '/';
  return value.replace(/\/+$/, '');
}

function unquote(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

function parseValue(rawValue) {
  const value = rawValue.trim();
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    return inner ? inner.split(',').map((item) => unquote(item.trim())) : [];
  }
  return unquote(value);
}

// Same deliberately small YAML subset plugins/materials-index.js and
// validate-content.mjs read: single-line scalars and inline lists. A richer
// parser would silently disagree with the pages the site actually builds.
function parseFrontmatter(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return {};
  const frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) continue;
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) {
      frontmatter[field[1]] = parseValue(field[2]);
    }
  }
  return frontmatter;
}

function markdownBody(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
}

function stripIgnored(body) {
  return body
    .replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*\r?\n/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`]*`/g, '');
}

function unescapeMarkdown(text) {
  return String(text)
    .replace(/\\([\\`*_{}[\]()#+\-.!|])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMarkdownLinks(source) {
  const body = stripIgnored(markdownBody(source));
  const links = [];

  const refs = new Map();
  for (const match of body.matchAll(/^\[([^\]]+)\]:\s*<?([^\s>]+)>?/gm)) {
    refs.set(match[1].toLowerCase(), match[2]);
  }

  const inline =
    /(!?)\[((?:\\.|[^\]])*)\]\(\s*<?([^>\n)]+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
  for (const match of body.matchAll(inline)) {
    if (match[1] === '!') continue;
    links.push({
      text: unescapeMarkdown(match[2]),
      target: match[3].trim(),
    });
  }

  const refUse = /(!?)\[((?:\\.|[^\]])*)\]\[([^\]]*)\]/g;
  for (const match of body.matchAll(refUse)) {
    if (match[1] === '!') continue;
    const id = (match[3] || match[2]).toLowerCase();
    const target = refs.get(id);
    if (target) {
      links.push({text: unescapeMarkdown(match[2]), target});
    }
  }

  for (const match of body.matchAll(/<((?:https?:\/\/)[^>\s]+)>/gi)) {
    links.push({text: match[1], target: match[1]});
  }

  const htmlA =
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of body.matchAll(htmlA)) {
    const target = (match[1] ?? match[2] ?? '').trim();
    if (!target) continue;
    const text = unescapeMarkdown(match[3].replace(/<[^>]+>/g, ''));
    links.push({text, target});
  }

  return links;
}

// host + path only. Protocol, www, query, hash, and a trailing slash are not
// identity. Path case is preserved: some providers treat it as significant.
export function normalizeHostPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let pathname = parsed.pathname || '/';
  try {
    pathname = decodeURI(pathname);
  } catch {
    // keep the raw path if it is not valid percent-encoding
  }
  pathname = stripTrailingSlash(pathname) || '/';
  return `${host}${pathname}`;
}

function permalinkFromDocRel(rel) {
  const withoutExt = rel.replace(/\.mdx?$/, '');
  if (withoutExt === 'index' || withoutExt.endsWith('/index')) {
    const parent = withoutExt.replace(/\/?index$/, '');
    return parent ? `/docs/${parent}` : '/docs';
  }
  return `/docs/${withoutExt}`;
}

function isDocsIndexRel(rel) {
  return /^index\.mdx?$/.test(rel.split('/').pop() ?? '');
}

function isLeafEntryRel(rel) {
  const parts = rel.split('/');
  if (!ENTRY_SECTIONS.includes(parts[0])) return false;
  const base = parts[parts.length - 1];
  return !/^index\.mdx?$/.test(base);
}

export function resolveLinkTarget(fromFile, rawTarget, docsDirectory) {
  if (!rawTarget) return {kind: 'other'};
  const trimmed = rawTarget.trim();
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('pathname://')
  ) {
    return {kind: 'other'};
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return {kind: 'external', url: trimmed, hostPath: normalizeHostPath(trimmed)};
  }

  const noHash = trimmed.split('#')[0].split('?')[0];
  if (!noHash) return {kind: 'other'};

  let dest;
  try {
    dest = decodeURI(noHash);
  } catch {
    dest = noHash;
  }

  if (dest.startsWith('/docs/')) {
    return {
      kind: 'internal',
      permalink: stripTrailingSlash(dest) || '/docs',
    };
  }
  if (dest.startsWith('/')) {
    return {kind: 'other'};
  }

  const fromDir = path.dirname(fromFile);
  let resolved;
  if (dest.startsWith('./') || dest.startsWith('../')) {
    resolved = path.normalize(path.join(fromDir, dest));
  } else if (dest.startsWith('docs/')) {
    resolved = path.normalize(path.join(path.dirname(docsDirectory), dest));
  } else {
    resolved = path.normalize(path.join(docsDirectory, dest));
  }

  if (!resolved.startsWith(docsDirectory + path.sep) && resolved !== docsDirectory) {
    return {kind: 'other'};
  }
  const rel = posixRel(docsDirectory, resolved);
  return {
    kind: 'internal',
    permalink: permalinkFromDocRel(rel),
    docRel: rel,
  };
}

function loadTopicsByPermalink() {
  const landscape = loadLandscapeSource(
    path.join(projectRoot, LANDSCAPE_SOURCE_DIRECTORY),
  );
  const byPermalink = new Map();
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (item.kind !== 'hub' || !item.permalink) continue;
        const permalink = stripTrailingSlash(item.permalink);
        const existing = byPermalink.get(permalink) ?? new Set();
        for (const topic of item.topics ?? []) {
          existing.add(topic);
        }
        byPermalink.set(permalink, existing);
      }
    }
  }
  return byPermalink;
}

function comparePermalink(a, b) {
  return a.localeCompare(b, 'en');
}

function sortLinkRecords(records) {
  return records.sort((a, b) => {
    const byPage = comparePermalink(a.permalink, b.permalink);
    if (byPage !== 0) return byPage;
    return a.linkText.localeCompare(b.linkText, 'en');
  });
}

function addLinkRecord(bucket, fromPermalink, fromTitle, linkText, fromIndex) {
  const existing = bucket.find(
    (row) => row.permalink === fromPermalink && row.linkText === linkText,
  );
  if (existing) {
    existing.count += 1;
    return;
  }
  bucket.push({
    permalink: fromPermalink,
    title: fromTitle,
    linkText,
    fromIndex,
    count: 1,
  });
}

function compactLinks(records) {
  return sortLinkRecords(records).map((row) => {
    const out = {
      permalink: row.permalink,
      title: row.title,
      linkText: row.linkText,
    };
    if (row.fromIndex) out.fromIndex = true;
    if (row.count > 1) out.count = row.count;
    return out;
  });
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function buildIndex() {
  const topicsByPermalink = loadTopicsByPermalink();
  const allDocs = walkMarkdownFiles(docsRoot).sort((a, b) =>
    posixRel(docsRoot, a).localeCompare(posixRel(docsRoot, b), 'en'),
  );

  const pages = [];
  const entries = new Map();

  for (const file of allDocs) {
    const rel = posixRel(docsRoot, file);
    const source = fs.readFileSync(file, 'utf8');
    const fm = parseFrontmatter(source);
    const permalink = permalinkFromDocRel(rel);
    const title = typeof fm.title === 'string' && fm.title
      ? fm.title
      : path.basename(rel).replace(/\.mdx?$/, '');
    const tags = Array.isArray(fm.tags) ? [...fm.tags] : [];
    const sourceUrl =
      typeof fm.source === 'string' && fm.source
        ? fm.source
        : typeof fm.homepage === 'string' && fm.homepage
          ? fm.homepage
          : null;

    const page = {
      file,
      rel,
      permalink,
      title,
      tags,
      sourceUrl,
      fromIndex: isDocsIndexRel(rel),
      body: source,
    };
    pages.push(page);

    if (isLeafEntryRel(rel)) {
      const topics = [...(topicsByPermalink.get(permalink) ?? [])].sort((a, b) =>
        a.localeCompare(b, 'en'),
      );
      entries.set(permalink, {
        permalink,
        title,
        docPath: `docs/${rel}`,
        section: rel.split('/')[0],
        source: sourceUrl,
        homepageKey: normalizeHostPath(sourceUrl),
        tags: [...tags].sort((a, b) => a.localeCompare(b, 'en')),
        topics,
        inboundDocLinks: [],
        inboundHomepageLinks: [],
      });
    }
  }

  const entryByHostPath = new Map();
  for (const entry of entries.values()) {
    if (!entry.homepageKey) continue;
    const list = entryByHostPath.get(entry.homepageKey) ?? [];
    list.push(entry);
    entryByHostPath.set(entry.homepageKey, list);
  }

  for (const page of pages) {
    for (const link of extractMarkdownLinks(page.body)) {
      const resolved = resolveLinkTarget(page.file, link.target, docsRoot);
      if (resolved.kind === 'internal') {
        const target = entries.get(resolved.permalink);
        if (target && target.permalink !== page.permalink) {
          addLinkRecord(
            target.inboundDocLinks,
            page.permalink,
            page.title,
            link.text || resolved.permalink,
            page.fromIndex,
          );
        }
        continue;
      }
      if (resolved.kind === 'external' && resolved.hostPath) {
        const targets = entryByHostPath.get(resolved.hostPath) ?? [];
        for (const target of targets) {
          if (target.permalink === page.permalink) continue;
          addLinkRecord(
            target.inboundHomepageLinks,
            page.permalink,
            page.title,
            link.text || resolved.hostPath,
            page.fromIndex,
          );
        }
      }
    }
  }

  const tagIndex = new Map();
  const topicIndex = new Map();
  for (const entry of entries.values()) {
    for (const tag of entry.tags) {
      const list = tagIndex.get(tag) ?? [];
      list.push(entry.permalink);
      tagIndex.set(tag, list);
    }
    for (const topic of entry.topics) {
      const list = topicIndex.get(topic) ?? [];
      list.push(entry.permalink);
      topicIndex.set(topic, list);
    }
  }

  const entryObjects = [...entries.values()].sort((a, b) =>
    comparePermalink(a.permalink, b.permalink),
  );

  for (const entry of entryObjects) {
    const sharedTags = {};
    for (const tag of entry.tags) {
      if (TAXONOMY_TAG_SET.has(tag)) continue;
      const peers = (tagIndex.get(tag) ?? []).filter(
        (permalink) => permalink !== entry.permalink,
      );
      if (peers.length > 0) {
        // Pages live once in top-level byTag. Repeating the 99-row
        // `courses` list on every course entry was a 1.7 MB duplicate.
        sharedTags[tag] = peers.length;
      }
    }
    const sharedTopics = {};
    for (const topic of entry.topics) {
      const peers = (topicIndex.get(topic) ?? []).filter(
        (permalink) => permalink !== entry.permalink,
      );
      if (peers.length > 0) {
        sharedTopics[topic] = peers.length;
      }
    }
    entry.inboundDocLinks = compactLinks(entry.inboundDocLinks);
    entry.inboundHomepageLinks = compactLinks(entry.inboundHomepageLinks);
    entry.sharedTags = sharedTags;
    entry.sharedTopics = sharedTopics;
  }

  const inboundCounts = entryObjects.map((entry) => entry.inboundDocLinks.length);
  const authoredInboundCounts = entryObjects.map(
    (entry) => entry.inboundDocLinks.filter((row) => !row.fromIndex).length,
  );
  const zeroInbound = entryObjects.filter((entry) => entry.inboundDocLinks.length === 0);
  const zeroAuthoredInbound = entryObjects.filter((entry) =>
    entry.inboundDocLinks.every((row) => row.fromIndex),
  );
  const top = [...entryObjects]
    .sort((a, b) => {
      const byCount = b.inboundDocLinks.length - a.inboundDocLinks.length;
      if (byCount !== 0) return byCount;
      return comparePermalink(a.permalink, b.permalink);
    })
    .slice(0, 15)
    .map((entry) => ({
      permalink: entry.permalink,
      title: entry.title,
      inboundDocLinks: entry.inboundDocLinks.length,
      inboundHomepageLinks: entry.inboundHomepageLinks.length,
    }));

  return {
    comment:
      'Generated by scripts/generate-mention-index.mjs. Inbound records are markdown/HTML link targets and source:/homepage URLs only. Names in prose are not matched. Per-entry sharedTags/sharedTopics are label -> peer-count; the other pages are in byTag/byTopic. taxonomyTags are omitted from per-entry sharedTags because every material page carries them.',
    matchPolicy: 'link-targets-and-source-urls-only',
    taxonomyTags: [...TAXONOMY_TAGS],
    stats: {
      entryCount: entryObjects.length,
      docsPagesScanned: pages.length,
      inboundDocLinksZero: zeroInbound.length,
      inboundDocLinksMedian: median(inboundCounts),
      inboundDocLinksMax: inboundCounts.length === 0 ? 0 : Math.max(...inboundCounts),
      inboundDocLinksZeroOutsideIndexes: zeroAuthoredInbound.length,
      inboundDocLinksMedianOutsideIndexes: median(authoredInboundCounts),
      inboundDocLinksMaxOutsideIndexes:
        authoredInboundCounts.length === 0 ? 0 : Math.max(...authoredInboundCounts),
      inboundHomepageLinksZero: entryObjects.filter(
        (entry) => entry.inboundHomepageLinks.length === 0,
      ).length,
      mentionedOnlyFromIndexes: zeroAuthoredInbound.map((entry) => ({
        permalink: entry.permalink,
        title: entry.title,
      })),
      topByInboundDocLinks: top,
    },
    byTag: Object.fromEntries(
      [...tagIndex.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], 'en'))
        .map(([tag, permalinks]) => [tag, [...permalinks].sort(comparePermalink)]),
    ),
    byTopic: Object.fromEntries(
      [...topicIndex.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], 'en'))
        .map(([topic, permalinks]) => [topic, [...permalinks].sort(comparePermalink)]),
    ),
    entries: Object.fromEntries(entryObjects.map((entry) => [entry.permalink, entry])),
  };
}

function runSelfTests() {
  const hostCases = [
    ['https://chatgpt.com/', 'chatgpt.com/'],
    ['https://www.chatgpt.com/', 'chatgpt.com/'],
    ['https://chatgpt.com', 'chatgpt.com/'],
    ['http://chatgpt.com/pricing/?utm=1#x', 'chatgpt.com/pricing'],
  ];
  for (const [raw, expected] of hostCases) {
    const got = normalizeHostPath(raw);
    if (got !== expected) {
      throw new Error(`normalizeHostPath(${raw}) => ${got}, expected ${expected}`);
    }
  }

  const from = path.join(docsRoot, 'tools/chat-assistants/index.md');
  const cases = [
    ['tools/chat-assistants/chatgpt.md', '/docs/tools/chat-assistants/chatgpt'],
    ['./chatgpt.md', '/docs/tools/chat-assistants/chatgpt'],
    ['../editors/trae.md', '/docs/tools/editors/trae'],
    ['/docs/tools/editors/trae', '/docs/tools/editors/trae'],
    ['tools/chat-assistants/index.md', '/docs/tools/chat-assistants'],
    ['./index.md', '/docs/tools/chat-assistants'],
  ];
  for (const [target, expected] of cases) {
    const got = resolveLinkTarget(from, target, docsRoot);
    if (got.kind !== 'internal' || got.permalink !== expected) {
      throw new Error(
        `resolveLinkTarget(${target}) => ${JSON.stringify(got)}, expected ${expected}`,
      );
    }
  }
}

function assertPermalinkConvention(index) {
  const bad = [];
  for (const permalink of Object.keys(index.entries)) {
    if (permalink.endsWith('/index')) {
      bad.push(`entry ${permalink}`);
    }
    const entry = index.entries[permalink];
    for (const row of [...entry.inboundDocLinks, ...entry.inboundHomepageLinks]) {
      if (row.permalink.endsWith('/index')) {
        bad.push(`${permalink} <- ${row.permalink}`);
      }
    }
  }
  if (bad.length > 0) {
    throw new Error(
      `index.md pages must use the Docusaurus permalink (no trailing /index):\n  ${bad.slice(0, 20).join('\n  ')}`,
    );
  }
}

function serialize(index) {
  return `${JSON.stringify(index, null, 2)}\n`;
}

function printStats(stats) {
  console.log(`mention index: ${stats.entryCount} leaf entries, ${stats.docsPagesScanned} docs pages scanned`);
  console.log(
    `inbound doc links: zero=${stats.inboundDocLinksZero}  median=${stats.inboundDocLinksMedian}  max=${stats.inboundDocLinksMax}`,
  );
  console.log(
    `inbound doc links outside index.md pages: zero=${stats.inboundDocLinksZeroOutsideIndexes}  median=${stats.inboundDocLinksMedianOutsideIndexes}  max=${stats.inboundDocLinksMaxOutsideIndexes}`,
  );
  console.log(
    `inbound homepage links: zero=${stats.inboundHomepageLinksZero} of ${stats.entryCount}`,
  );
  console.log('top 15 by inbound doc links:');
  for (const [i, row] of stats.topByInboundDocLinks.entries()) {
    console.log(
      `  ${String(i + 1).padStart(2, ' ')}. ${row.inboundDocLinks}  ${row.title}  ${row.permalink}`,
    );
  }
}

runSelfTests();
const index = buildIndex();
assertPermalinkConvention(index);
const generated = serialize(index);
const current = fs.existsSync(outputFile) ? fs.readFileSync(outputFile, 'utf8') : null;

if (checkOnly) {
  if (current !== generated) {
    console.error(
      'data/mention-index.json is stale. Run `node scripts/generate-mention-index.mjs` and commit the result.',
    );
    process.exit(1);
  }
  printStats(index.stats);
  console.log('mention index: data/mention-index.json matches the docs corpus.');
  process.exit(0);
}

if (current !== generated) {
  const temporary = `${outputFile}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, generated);
  fs.renameSync(temporary, outputFile);
  console.log(`wrote ${path.relative(projectRoot, outputFile)}`);
} else {
  console.log(`${path.relative(projectRoot, outputFile)} is already current.`);
}
printStats(index.stats);
