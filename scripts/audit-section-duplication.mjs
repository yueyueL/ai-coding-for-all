#!/usr/bin/env node

// Per-H2 duplication advisory: a list section is an accidental duplicate when
// a single existing facet query or generated shelf already returns its item
// set; it is a deliberate collection when inclusion requires a judgment no
// field stores.
//
// WHY THIS EXISTS: a hand-written subsection can restate a map facet one
// heading at a time. Applied to the whole of docs/learn/university-ai-coding-courses.md
// the check is a no-op; applied per H2 it caught the region-grouped dump of
// 46 /landscape?q= queries (United States / Europe / Asia-Pacific) — a
// grouping the map's region facet already generates. Drift enters a
// legitimate page one section at a time.
//
// WHAT IT FLAGS: an H2 whose linked catalogue entries are covered (>=90%) by
// one facet value (topic, category/shelf, tag, made_by, region, or a generated
// shelf) AND either (a) the section's item set is essentially that facet's
// item set, or (b) the section's own grouping (H3 / full-line bold labels)
// recreates two or more values of one facet dimension — the facet's grouping,
// even when the section is only a subset of the union. (b) is a `grouping`
// finding; it does not require 90% recall against any single value. If each
// row carries per-item prose the facet cannot show, the finding is
// `grouping (annotated)` and names what replacing the section would lose.
//
// WHAT IT MUST NOT FLAG: a deliberate collection whose inclusion rule is not
// a stored field — the eligibility-routes pages are the control. A small
// curated subset of a large facet, with no grouping the facet already has,
// is that case.
//
// ADVISORY. Prints findings and exits 0 unless it errors internally. Not
// wired to `npm run check`. A gate that fires wrongly on day one teaches
// people to bypass it.
//
//   npm run audit:duplication
//   npm run audit:duplication -- --json
//   npm run audit:duplication -- docs/learn/university-ai-coding-courses.md
//   git show HEAD~2:docs/learn/university-ai-coding-courses.md \
//     | npm run audit:duplication -- --stdin docs/learn/university-ai-coding-courses.md

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsRoot = path.join(projectRoot, 'docs');
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const rankingFile = path.join(
  projectRoot,
  'scripts',
  'fixtures',
  'university-ranking.json',
);

const COVER_THRESHOLD = 0.9;
const MIN_RESOLVED = 8;
const MIN_GROUP_HEADINGS = 2;

const TODAY =
  process.env.AUDIT_TODAY ??
  (() => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  })();

const TOPIC_LABELS = {
  'ai-assisted-coding': 'Coding with AI',
  'prompt-engineering': 'Prompt engineering',
  'ai-agents': 'AI agents',
  'mcp-and-tools': 'MCP & tool integration',
  'llm-foundations': 'How LLMs work',
  'machine-learning': 'Machine learning',
  'model-customization': 'Model customization & post-training',
  'rag-and-data': 'RAG & retrieval',
  'ai-evaluation': 'Evaluation & benchmarks',
  'ai-safety-security': 'AI safety & security',
  'programming-foundations': 'Programming foundations',
  'web-development': 'Web development',
  'software-engineering-practice': 'Software engineering practice',
  'devops-deployment': 'Deployment & operations',
  'data-and-sql': 'Data & SQL',
  'coding-with-a-disability': 'Coding with a disability',
  'building-accessible-software': 'Building accessible software',
  'career-and-community': 'Career & community',
};

const MADE_BY_LABELS = {
  university: 'University',
  government: 'Government',
  'product-company': 'Product company',
  'commercial-publisher': 'Commercial publisher',
  nonprofit: 'Nonprofit',
  'open-project': 'Open project',
  individual: 'Individual',
};

const MADE_BY_TAG = {
  university: 'by-university',
  government: 'by-government',
  'product-company': 'by-product-company',
  'commercial-publisher': 'by-commercial-publisher',
  nonprofit: 'by-nonprofit',
  'open-project': 'by-open-project',
  individual: 'by-individual',
};

const LEARN_SHELF_FOLDERS = [
  'learn/courses/coding-foundations',
  'learn/courses/ai-assisted-development',
  'learn/courses/ai-and-ml',
  'learn/courses/career-and-regional',
];

const GENERATED_MARKERS = ['SHELF:BEGIN', 'COUNTRY-SHELF:BEGIN'];

// Continent / country buckets the map's region grouping already uses. Country
// names are geography, not a claim about any programme. United States and
// Canada stay distinct because list pages split them that way (the regression
// fixture's H3s are United States / Europe / Asia-Pacific and Canada).
const COUNTRY_REGION = {
  'united states': 'united-states',
  usa: 'united-states',
  'united states of america': 'united-states',
  canada: 'canada',
  mexico: 'latin-america',
  brazil: 'latin-america',
  argentina: 'latin-america',
  chile: 'latin-america',
  colombia: 'latin-america',
  peru: 'latin-america',
  'costa rica': 'latin-america',
  uruguay: 'latin-america',
  ecuador: 'latin-america',
  bolivia: 'latin-america',
  paraguay: 'latin-america',
  venezuela: 'latin-america',
  guatemala: 'latin-america',
  honduras: 'latin-america',
  nicaragua: 'latin-america',
  panama: 'latin-america',
  'united kingdom': 'europe',
  britain: 'europe',
  england: 'europe',
  scotland: 'europe',
  wales: 'europe',
  ireland: 'europe',
  germany: 'europe',
  france: 'europe',
  belgium: 'europe',
  netherlands: 'europe',
  switzerland: 'europe',
  austria: 'europe',
  sweden: 'europe',
  norway: 'europe',
  denmark: 'europe',
  finland: 'europe',
  iceland: 'europe',
  spain: 'europe',
  portugal: 'europe',
  italy: 'europe',
  poland: 'europe',
  'czech republic': 'europe',
  czechia: 'europe',
  slovakia: 'europe',
  hungary: 'europe',
  romania: 'europe',
  bulgaria: 'europe',
  greece: 'europe',
  croatia: 'europe',
  serbia: 'europe',
  slovenia: 'europe',
  estonia: 'europe',
  latvia: 'europe',
  lithuania: 'europe',
  ukraine: 'europe',
  'united arab emirates': 'middle-east',
  uae: 'middle-east',
  'saudi arabia': 'middle-east',
  qatar: 'middle-east',
  kuwait: 'middle-east',
  bahrain: 'middle-east',
  oman: 'middle-east',
  jordan: 'middle-east',
  lebanon: 'middle-east',
  israel: 'middle-east',
  palestine: 'middle-east',
  iraq: 'middle-east',
  turkey: 'middle-east',
  turkiye: 'middle-east',
  egypt: 'africa',
  morocco: 'africa',
  tunisia: 'africa',
  algeria: 'africa',
  'south africa': 'africa',
  nigeria: 'africa',
  kenya: 'africa',
  ghana: 'africa',
  rwanda: 'africa',
  uganda: 'africa',
  tanzania: 'africa',
  ethiopia: 'africa',
  senegal: 'africa',
  cameroon: 'africa',
  'ivory coast': 'africa',
  "cote d'ivoire": 'africa',
  'cote d ivoire': 'africa',
  malawi: 'africa',
  zambia: 'africa',
  zimbabwe: 'africa',
  botswana: 'africa',
  namibia: 'africa',
  mozambique: 'africa',
  eswatini: 'africa',
  china: 'asia-pacific',
  'hong kong': 'asia-pacific',
  taiwan: 'asia-pacific',
  japan: 'asia-pacific',
  'south korea': 'asia-pacific',
  korea: 'asia-pacific',
  singapore: 'asia-pacific',
  india: 'asia-pacific',
  pakistan: 'asia-pacific',
  bangladesh: 'asia-pacific',
  'sri lanka': 'asia-pacific',
  nepal: 'asia-pacific',
  thailand: 'asia-pacific',
  vietnam: 'asia-pacific',
  indonesia: 'asia-pacific',
  malaysia: 'asia-pacific',
  philippines: 'asia-pacific',
  australia: 'asia-pacific',
  'new zealand': 'asia-pacific',
};

const REGION_HEADINGS = [
  {value: 'united-states', labels: ['united states', 'usa', 'u.s.', 'u.s.a.']},
  {value: 'canada', labels: ['canada']},
  {value: 'europe', labels: ['europe']},
  {
    value: 'asia-pacific',
    labels: ['asia-pacific', 'asia pacific', 'asia', 'oceania'],
  },
  {value: 'africa', labels: ['africa']},
  {value: 'latin-america', labels: ['latin america', 'south america']},
  {value: 'middle-east', labels: ['middle east', 'mena']},
  {value: 'global', labels: ['global', 'worldwide', 'anywhere']},
];

function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokens(value) {
  return fold(value).split(' ').filter(Boolean);
}

function wordIn(haystack, phrase) {
  const h = fold(haystack);
  const p = fold(phrase);
  if (!p) return false;
  return (` ${h} `).includes(` ${p} `);
}

function unquote(value) {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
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

function parseFrontmatter(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return {};
  const frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) continue;
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) frontmatter[field[1]] = parseValue(field[2]);
  }
  return frontmatter;
}

function posixRel(from, to) {
  return path.relative(from, to).split(path.sep).join('/');
}

function walkMarkdownFiles(dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) files.push(...walkMarkdownFiles(full));
    else if (/\.mdx?$/.test(item.name)) files.push(full);
  }
  return files;
}

function permalinkFromDocRel(rel) {
  const withoutExt = rel.replace(/\.mdx?$/, '').split(path.sep).join('/');
  if (withoutExt === 'index' || withoutExt.endsWith('/index')) {
    const parent = withoutExt.replace(/\/?index$/, '');
    return parent ? `/docs/${parent}` : '/docs';
  }
  return `/docs/${withoutExt}`;
}

function stripIgnored(body) {
  return body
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
  const body = stripIgnored(source);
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
      index: match.index ?? 0,
    });
  }
  const refUse = /(!?)\[((?:\\.|[^\]])*)\]\[([^\]]*)\]/g;
  for (const match of body.matchAll(refUse)) {
    if (match[1] === '!') continue;
    const id = (match[3] || match[2]).toLowerCase();
    const target = refs.get(id);
    if (target) {
      links.push({
        text: unescapeMarkdown(match[2]),
        target,
        index: match.index ?? 0,
      });
    }
  }
  const htmlA =
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of body.matchAll(htmlA)) {
    const target = (match[1] ?? match[2] ?? '').trim();
    if (!target) continue;
    links.push({
      text: unescapeMarkdown(match[3].replace(/<[^>]+>/g, '')),
      target,
      index: match.index ?? 0,
    });
  }
  return links;
}

function resolveInternalTarget(fromFile, rawTarget) {
  const trimmed = rawTarget.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('pathname://')
  ) {
    return null;
  }
  const noHash = trimmed.split('#')[0];
  if (!noHash) return null;
  let dest;
  try {
    dest = decodeURI(noHash.split('?')[0]);
  } catch {
    dest = noHash.split('?')[0];
  }
  if (dest.startsWith('/docs/')) {
    return dest.replace(/\/+$/, '') || '/docs';
  }
  if (dest.startsWith('/')) return null;
  const fromDir = path.dirname(fromFile);
  let resolved;
  if (dest.startsWith('./') || dest.startsWith('../')) {
    resolved = path.normalize(path.join(fromDir, dest));
  } else if (dest.startsWith('docs/')) {
    resolved = path.normalize(path.join(projectRoot, dest));
  } else {
    resolved = path.normalize(path.join(docsRoot, dest));
  }
  if (!resolved.startsWith(docsRoot + path.sep) && resolved !== docsRoot) {
    return null;
  }
  return permalinkFromDocRel(posixRel(docsRoot, resolved));
}

function parseLandscapeHref(rawTarget) {
  const trimmed = rawTarget.trim();
  let url;
  try {
    url = new URL(trimmed, 'https://hub.invalid');
  } catch {
    return null;
  }
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (pathname !== '/landscape') return null;
  return url.searchParams;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function splitH2Sections(text) {
  const lines = text.split(/\n/);
  const sections = [];
  let current = null;
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceOpen = /^(```|~~~)/.exec(line);
    if (fenceOpen) {
      if (fence === fenceOpen[1]) fence = null;
      else if (!fence) fence = fenceOpen[1];
      if (current) current.lines.push(line);
      continue;
    }
    if (fence) {
      if (current) current.lines.push(line);
      continue;
    }
    const h2 = /^##[ \t]+(.+?)\s*$/.exec(line);
    if (h2 && !line.startsWith('###')) {
      if (current) sections.push(current);
      current = {
        heading: h2[1].replace(/\s+#+\s*$/, '').trim(),
        line: i + 1,
        lines: [line],
      };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);
  return sections;
}

function sectionText(section) {
  return section.lines.join('\n');
}

function isGeneratedSection(text) {
  return GENERATED_MARKERS.some((marker) => text.includes(marker));
}

function groupHeadings(section) {
  const headings = [];
  for (const line of section.lines) {
    const h3 = /^###[ \t]+(.+?)\s*$/.exec(line);
    if (h3) {
      headings.push(h3[1].replace(/\s+#+\s*$/, '').trim());
      continue;
    }
    const bold = /^\*\*([^*]+)\*\*\s*$/.exec(line.trim());
    if (bold) headings.push(bold[1].trim());
  }
  return headings;
}

function matchRegionHeading(folded) {
  const parts = folded
    .split(/\s+(?:and|&|\/)\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const values = [];
  const consume = (chunk) => {
    const sorted = REGION_HEADINGS.flatMap((row) =>
      row.labels.map((label) => ({value: row.value, label: fold(label)})),
    ).sort((a, b) => b.label.length - a.label.length);
    for (const row of sorted) {
      if (chunk === row.label || chunk.startsWith(`${row.label} `)) {
        return row.value;
      }
    }
    return null;
  };
  if (parts.length > 1) {
    for (const part of parts) {
      const value = consume(part);
      if (!value) return [];
      values.push(value);
    }
    return values;
  }
  const value = consume(folded);
  return value ? [value] : [];
}

function headingToFacet(heading, facets) {
  const folded = fold(heading);
  if (!folded) return null;
  const regionValues = matchRegionHeading(folded);
  if (regionValues.length > 0) {
    return {dimension: 'region', values: [...new Set(regionValues)]};
  }
  for (const facet of facets) {
    for (const label of facet.labels) {
      if (folded === fold(label)) {
        return {dimension: facet.dimension, values: [facet.value]};
      }
    }
  }
  return null;
}

function detectGrouping(section, facets) {
  const headings = groupHeadings(section);
  if (headings.length < MIN_GROUP_HEADINGS) return null;
  const mapped = headings.map((heading) => ({
    heading,
    facet: headingToFacet(heading, facets),
  }));
  const known = mapped.filter((row) => row.facet);
  if (known.length / headings.length < COVER_THRESHOLD) return null;
  const dimensions = new Set(known.map((row) => row.facet.dimension));
  if (dimensions.size !== 1) return null;
  const dimension = [...dimensions][0];
  const values = [...new Set(known.flatMap((row) => row.facet.values))];
  return {dimension, values, headings: known.map((row) => row.heading)};
}

function textOutsideLinks(line) {
  return String(line)
    .replace(/\[(?:\\.|[^\]])*\]\([^)]*\)/g, ' ')
    .replace(/\[(?:\\.|[^\]])*\]\[[^\]]*\]/g, ' ')
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')
    .replace(/\*\*[^*]+\*\*/g, ' ')
    .replace(/__[^_]+__/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/^\s*(?:[-*+]|\d+\.)\s*/, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rowLooksAnnotated(outside) {
  if (!outside) return false;
  if (/[—–]/.test(outside) && /[A-Za-z]{4,}/.test(outside)) return true;
  const words = fold(outside)
    .split(' ')
    .filter((word) => word.length >= 2 && word !== 'map');
  return words.length >= 4;
}

function sectionHasPerItemProse(section) {
  const rows = [];
  for (const line of section.lines) {
    if (/^#{1,6}[ \t]/.test(line)) continue;
    if (/^\s*\|?\s*:?-+:?\s*\|/.test(line)) continue;
    const isList = /^\s*(?:[-*+]|\d+\.)[ \t]+/.test(line);
    const isTable = /^\s*\|/.test(line);
    if (!isList && !isTable) continue;
    if (!/\[[^\]]+\]\([^)]+\)/.test(line) && !/<a\b[^>]*href=/i.test(line)) {
      continue;
    }
    rows.push(line);
  }
  if (rows.length === 0) return false;
  const annotated = rows.filter((row) => rowLooksAnnotated(textOutsideLinks(row)));
  // Conservative: a mostly-annotated list is not a pure duplicate. Do not
  // wait for every row; half is enough to say the reader would lose prose.
  return annotated.length / rows.length >= 0.5;
}

function groupingFacetUrl(grouping, facets) {
  if (grouping.dimension === 'region') return '/landscape';
  const urls = [];
  for (const value of grouping.values) {
    const facet = facets.find(
      (row) => row.dimension === grouping.dimension && row.value === value,
    );
    if (facet?.query) urls.push(facet.query);
  }
  return [...new Set(urls)].join(' ') || '/landscape';
}

function regionFromCountryName(name) {
  const folded = fold(name);
  if (!folded) return null;
  const keys = Object.keys(COUNTRY_REGION).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (folded === key || wordIn(folded, key)) return COUNTRY_REGION[key];
  }
  return null;
}

function regionsFromText(text) {
  const folded = fold(text);
  if (!folded) return [];
  const found = new Set();
  const keys = Object.keys(COUNTRY_REGION).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (wordIn(folded, key)) found.add(COUNTRY_REGION[key]);
  }
  for (const row of REGION_HEADINGS) {
    if (row.value === 'global') continue;
    for (const label of row.labels) {
      if (wordIn(folded, label)) found.add(row.value);
    }
  }
  return [...found];
}

function classifyRegions(item, ranking) {
  const found = new Set();
  for (const country of item.countries ?? []) {
    const region = regionFromCountryName(country);
    if (region) found.add(region);
  }
  if (item.accessRegion) {
    for (const region of regionsFromText(item.accessRegion)) found.add(region);
  }
  const host = hostOf(item.homepage);
  const hay = fold(`${item.name} ${item.id} ${host}`);
  if (ranking) {
    for (const inst of ranking.institutions) {
      let hit = false;
      for (const domain of inst.domains ?? []) {
        const d = domain.toLowerCase().replace(/^www\./, '');
        if (host === d || host.endsWith(`.${d}`)) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        // Aliases shorter than 4 letters are dropped: "ucl" is a prefix of
        // "ucla". Four-letter codes (ucla, ucsd, cuhk) are how github.io
        // course sites get a region when the host is not the university
        // domain. Word boundaries avoid "penn" inside "pennsylvania".
        const aliases = [inst.name, ...(inst.aliases ?? [])]
          .map(fold)
          .filter((alias) => alias.length >= 4);
        hit = aliases.some((alias) => wordIn(hay, alias));
      }
      if (!hit) continue;
      const region = regionFromCountryName(inst.country);
      if (region) found.add(region);
    }
  }
  if (found.size === 0 && item.regionFact) {
    for (const region of regionsFromText(item.regionFact)) found.add(region);
  }
  found.delete('global');
  return [...found];
}

function loadDocsByPermalink() {
  const byPermalink = new Map();
  for (const file of walkMarkdownFiles(docsRoot)) {
    const rel = posixRel(docsRoot, file);
    const source = fs.readFileSync(file, 'utf8');
    const fm = parseFrontmatter(source);
    const permalink = permalinkFromDocRel(rel);
    const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : [];
    const countries = Array.isArray(fm.access_countries)
      ? fm.access_countries.map(String)
      : [];
    byPermalink.set(permalink, {
      file,
      permalink,
      rel: `docs/${rel}`,
      title: typeof fm.title === 'string' ? fm.title : path.basename(rel, path.extname(rel)),
      tags,
      madeBy: typeof fm.made_by === 'string' ? fm.made_by : null,
      accessRegion: typeof fm.access_region === 'string' ? fm.access_region : null,
      countries,
      sourceUrl: typeof fm.source === 'string' ? fm.source : null,
      countryShelf: typeof fm.country_shelf === 'string' ? fm.country_shelf : null,
    });
  }
  return byPermalink;
}

function slugOf(item) {
  if (typeof item.id === 'string' && item.id.length > 0) return item.id;
  if (typeof item.permalink === 'string') {
    return item.permalink.replace(/\/$/, '').split('/').filter(Boolean).at(-1);
  }
  return null;
}

function loadCatalogue() {
  if (!fs.existsSync(landscapeFile)) {
    throw new Error(`missing ${path.relative(projectRoot, landscapeFile)}`);
  }
  const landscape = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
  const docs = loadDocsByPermalink();
  const ranking = fs.existsSync(rankingFile)
    ? JSON.parse(fs.readFileSync(rankingFile, 'utf8'))
    : null;

  const items = [];
  for (const category of landscape.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const raw of shelf.items ?? []) {
        if (raw.status === 'retired') continue;
        const id = slugOf(raw);
        if (!id) continue;
        const doc = raw.kind === 'hub' ? docs.get(raw.permalink) : null;
        const regionFact = Array.isArray(raw.facts)
          ? raw.facts.find((fact) => fact && fact.kind === 'region')?.value
          : null;
        const item = {
          id,
          name: doc?.title || raw.name || id,
          summary: raw.summary ?? '',
          kind: raw.kind,
          permalink: raw.kind === 'hub' ? raw.permalink : null,
          homepage: raw.homepage || doc?.sourceUrl || null,
          category: category.key,
          categoryLabel: category.label,
          shelf: shelf.key,
          shelfLabel: shelf.label,
          topics: Array.isArray(raw.topics) ? raw.topics : [],
          tags: doc?.tags ?? [],
          madeBy: doc?.madeBy ?? null,
          scope: raw.scope ?? null,
          countries: [
            ...(doc?.countries ?? []),
            ...(Array.isArray(raw.access?.countries) ? raw.access.countries : []),
          ],
          accessRegion: doc?.accessRegion || raw.access?.region || null,
          regionFact,
        };
        item.regions = classifyRegions(item, ranking);
        items.push(item);
      }
    }
  }
  return {items, docs};
}

function buildFacets(catalogue) {
  const {items, docs} = catalogue;
  const facets = [];
  const add = (row) => {
    facets.push({
      ...row,
      ids: row.ids instanceof Set ? row.ids : new Set(row.ids),
      labels: row.labels ?? [row.value],
    });
  };

  const byTopic = new Map();
  const byCategory = new Map();
  const byShelf = new Map();
  const byTag = new Map();
  const byMadeBy = new Map();
  const byRegion = new Map();
  for (const item of items) {
    for (const topic of item.topics) {
      if (!byTopic.has(topic)) byTopic.set(topic, new Set());
      byTopic.get(topic).add(item.id);
    }
    if (!byCategory.has(item.category)) byCategory.set(item.category, new Set());
    byCategory.get(item.category).add(item.id);
    const shelfKey = `${item.category}/${item.shelf}`;
    if (!byShelf.has(shelfKey)) byShelf.set(shelfKey, new Set());
    byShelf.get(shelfKey).add(item.id);
    for (const tag of item.tags) {
      if (!byTag.has(tag)) byTag.set(tag, new Set());
      byTag.get(tag).add(item.id);
    }
    if (item.madeBy) {
      if (!byMadeBy.has(item.madeBy)) byMadeBy.set(item.madeBy, new Set());
      byMadeBy.get(item.madeBy).add(item.id);
    }
    for (const region of item.regions) {
      if (!byRegion.has(region)) byRegion.set(region, new Set());
      byRegion.get(region).add(item.id);
    }
  }

  for (const [topic, ids] of byTopic) {
    add({
      dimension: 'topic',
      value: topic,
      query: `/landscape?topic=${encodeURIComponent(topic)}`,
      labels: [topic, TOPIC_LABELS[topic] ?? topic],
      ids,
    });
  }
  for (const [key, ids] of byCategory) {
    const label = items.find((item) => item.category === key)?.categoryLabel ?? key;
    add({
      dimension: 'category',
      value: key,
      query: `/landscape#${key}`,
      labels: [key, label],
      ids,
    });
  }
  for (const [key, ids] of byShelf) {
    const sample = items.find((item) => `${item.category}/${item.shelf}` === key);
    add({
      dimension: 'category',
      value: key,
      query: `/landscape#${key.replace('/', '-')}`,
      labels: [key, sample?.shelfLabel, sample?.shelf].filter(Boolean),
      ids,
    });
  }
  for (const [tag, ids] of byTag) {
    add({
      dimension: 'tag',
      value: tag,
      query: `/docs/tags/${tag}`,
      labels: [tag, tag.replace(/^by-/, 'made by ').replace(/-/g, ' ')],
      ids,
    });
  }
  for (const [madeBy, ids] of byMadeBy) {
    add({
      dimension: 'made_by',
      value: madeBy,
      query: `/docs/tags/${MADE_BY_TAG[madeBy] ?? madeBy}`,
      labels: [madeBy, MADE_BY_LABELS[madeBy] ?? madeBy],
      ids,
    });
  }
  for (const [region, ids] of byRegion) {
    const heading = REGION_HEADINGS.find((row) => row.value === region);
    add({
      dimension: 'region',
      value: region,
      query: '/landscape',
      labels: [region, ...(heading?.labels ?? [])],
      ids,
    });
  }

  for (const folder of LEARN_SHELF_FOLDERS) {
    const dir = path.join(docsRoot, folder);
    if (!fs.existsSync(dir)) continue;
    const byScope = new Map();
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md') || file === 'index.md') continue;
      const permalink = `/docs/${folder}/${file.replace(/\.md$/, '')}`;
      const item = items.find((row) => row.permalink === permalink);
      if (!item) continue;
      const scope = item.scope ?? 'unscoped';
      if (!byScope.has(scope)) byScope.set(scope, new Set());
      byScope.get(scope).add(item.id);
    }
    for (const [scope, ids] of byScope) {
      add({
        dimension: 'generated-shelf',
        value: `${folder}#${scope}`,
        query: `/docs/${folder}`,
        labels: [`${folder} ${scope}`],
        ids,
      });
    }
  }

  const byCountryShelf = new Map();
  for (const doc of docs.values()) {
    if (!doc.countryShelf) continue;
    const item = items.find((row) => row.permalink === doc.permalink);
    if (!item) continue;
    if (!byCountryShelf.has(doc.countryShelf)) {
      byCountryShelf.set(doc.countryShelf, new Set());
    }
    byCountryShelf.get(doc.countryShelf).add(item.id);
  }
  for (const [region, ids] of byCountryShelf) {
    add({
      dimension: 'generated-shelf',
      value: `country:${region}`,
      query: '/docs/learn/collections/free-training-in-your-country',
      labels: [`country ${region}`, region],
      ids,
    });
  }

  return facets;
}

function contextAround(text, index) {
  const start = Math.max(0, index - 280);
  const end = Math.min(text.length, index + 280);
  return text.slice(start, end);
}

function resolveQuery(query, context, items) {
  const queryTokens = tokens(query);
  if (queryTokens.length === 0) return [];
  const haystackHits = items.filter((item) => {
    const hay = fold(`${item.name} ${item.id} ${item.summary}`);
    return queryTokens.every((token) => hay.includes(token));
  });
  const nameHits = haystackHits.filter((item) =>
    queryTokens.every((token) => fold(item.name).includes(token)),
  );
  const pool = nameHits.length > 0 ? nameHits : haystackHits;
  if (pool.length <= 1) return pool;
  const extraTokens = tokens(context).filter(
    (token) => token.length >= 3 && !queryTokens.includes(token),
  );
  const scored = pool.map((item) => {
    const hay = fold(`${item.name} ${item.id} ${item.shelfLabel}`);
    let extra = 0;
    for (const token of extraTokens) {
      if (hay.includes(token)) extra += 1;
    }
    return {item, extra, nameLen: item.name.length};
  });
  scored.sort((a, b) => b.extra - a.extra || a.nameLen - b.nameLen);
  if (scored[0].extra > (scored[1]?.extra ?? -1)) return [scored[0].item];
  const top = scored.filter((row) => row.extra === scored[0].extra);
  return top.map((row) => row.item);
}

function collectLinkedEntries(file, section, catalogue) {
  const text = sectionText(section);
  const itemsByPermalink = new Map();
  const itemsByHomepage = new Map();
  for (const item of catalogue.items) {
    if (item.permalink) itemsByPermalink.set(item.permalink, item);
    if (item.homepage) {
      const hostPath = (() => {
        try {
          const url = new URL(item.homepage);
          const host = url.hostname.replace(/^www\./, '').toLowerCase();
          const pathname = (url.pathname || '/').replace(/\/+$/, '') || '/';
          return `${host}${pathname}`;
        } catch {
          return null;
        }
      })();
      if (hostPath) {
        const list = itemsByHomepage.get(hostPath) ?? [];
        list.push(item);
        itemsByHomepage.set(hostPath, list);
      }
    }
  }

  const resolved = new Map();
  let landscapeQueries = 0;
  for (const link of extractMarkdownLinks(text)) {
    const params = parseLandscapeHref(link.target);
    if (params) {
      const q = params.get('q');
      if (q) {
        landscapeQueries += 1;
        const hits = resolveQuery(
          q,
          contextAround(text, link.index),
          catalogue.items,
        );
        for (const item of hits) resolved.set(item.id, item);
      }
      continue;
    }
    if (/^https?:\/\//i.test(link.target)) {
      try {
        const url = new URL(link.target);
        const host = url.hostname.replace(/^www\./, '').toLowerCase();
        const pathname = (url.pathname || '/').replace(/\/+$/, '') || '/';
        const hostPath = `${host}${pathname}`;
        for (const item of itemsByHomepage.get(hostPath) ?? []) {
          resolved.set(item.id, item);
        }
      } catch {
        // ignore malformed URLs
      }
      continue;
    }
    const permalink = resolveInternalTarget(file, link.target);
    if (!permalink) continue;
    if (permalink.startsWith('/docs/tags/')) continue;
    const item = itemsByPermalink.get(permalink);
    if (item) resolved.set(item.id, item);
  }
  return {
    items: [...resolved.values()],
    landscapeQueries,
  };
}

function coverageOf(sectionItems, facetIds) {
  if (sectionItems.length === 0) return {covered: 0, coverage: 0, recall: 0};
  let covered = 0;
  for (const item of sectionItems) {
    if (facetIds.has(item.id)) covered += 1;
  }
  return {
    covered,
    coverage: covered / sectionItems.length,
    recall: facetIds.size === 0 ? 0 : covered / facetIds.size,
  };
}

function unionIds(facets, dimension, values) {
  const ids = new Set();
  for (const facet of facets) {
    if (facet.dimension !== dimension) continue;
    if (values.length > 0 && !values.includes(facet.value)) continue;
    for (const id of facet.ids) ids.add(id);
  }
  return ids;
}

function percent(n) {
  return `${Math.round(n * 1000) / 10}%`;
}

function inspectSection(fileRel, filePath, section, catalogue, facets) {
  const text = sectionText(section);
  if (isGeneratedSection(text)) return null;
  const linked = collectLinkedEntries(filePath, section, catalogue);
  const grouping = detectGrouping(section, facets);
  if (process.env.AUDIT_DEBUG) {
    console.error(
      `debug ${fileRel}:${section.line} ## ${section.heading} linked=${linked.items.length} q=${linked.landscapeQueries} grouping=${JSON.stringify(grouping)}`,
    );
  }
  if (linked.items.length < MIN_RESOLVED) return null;
  const candidates = [];

  if (grouping && grouping.values.length >= 2) {
    // Coverage is against the UNION of the detected values, not one value.
    // A region-split section never hits 0.9 recall on a single region
    // bucket; that is the case this kind exists for.
    const ids = unionIds(facets, grouping.dimension, grouping.values);
    const stats = coverageOf(linked.items, ids);
    const annotated = sectionHasPerItemProse(section);
    if (process.env.AUDIT_DEBUG) {
      console.error(
        `debug coverage ${section.heading} covered=${stats.covered}/${linked.items.length} coverage=${stats.coverage} facetSize=${ids.size} annotated=${annotated} regions=${linked.items.map((item) => `${item.id}:${item.regions.join(',') || '-'}`).join(' | ')}`,
      );
    }
    if (stats.coverage >= COVER_THRESHOLD) {
      candidates.push({
        kind: annotated ? 'grouping (annotated)' : 'grouping',
        annotated,
        dimension: grouping.dimension,
        value: grouping.values.join('|'),
        query: groupingFacetUrl(grouping, facets),
        coverage: stats.coverage,
        recall: stats.recall,
        covered: stats.covered,
        grouping: grouping.headings,
        lost: annotated
          ? 'per-item annotations (what each entry publishes)'
          : null,
      });
    }
  }

  for (const facet of facets) {
    const stats = coverageOf(linked.items, facet.ids);
    if (stats.coverage < COVER_THRESHOLD) continue;
    if (stats.recall >= COVER_THRESHOLD) {
      candidates.push({
        kind: 'item-set',
        dimension: facet.dimension,
        value: facet.value,
        query: facet.query,
        coverage: stats.coverage,
        recall: stats.recall,
        covered: stats.covered,
        grouping: grouping?.headings ?? [],
      });
    }
    // A small curated subset of a large facet is a deliberate collection
    // unless the section's own grouping is a stored facet — that case is
    // already recorded as a grouping candidate above.
  }

  if (candidates.length === 0) return null;
  const groupingKind = (kind) => (String(kind).startsWith('grouping') ? 1 : 0);
  candidates.sort(
    (a, b) =>
      groupingKind(b.kind) - groupingKind(a.kind) ||
      b.coverage - a.coverage ||
      b.recall - a.recall ||
      a.dimension.localeCompare(b.dimension),
  );
  const best = candidates[0];
  return {
    file: fileRel,
    line: section.line,
    heading: section.heading,
    linked: linked.items.length,
    landscapeQueries: linked.landscapeQueries,
    kind: best.kind,
    annotated: Boolean(best.annotated),
    dimension: best.dimension,
    value: best.value,
    coverage: best.coverage,
    recall: best.recall,
    covered: best.covered,
    grouping: best.grouping,
    query: best.query,
    lost: best.lost ?? null,
    sampleIds: linked.items.slice(0, 8).map((item) => item.id),
  };
}

function replacementLine(finding) {
  if (finding.dimension === 'region') {
    return `ship the map's region filter instead of this section (${finding.query})`;
  }
  if (finding.dimension === 'generated-shelf') {
    return `ship the generated shelf instead of this section (${finding.query})`;
  }
  if (finding.dimension === 'tag' || finding.dimension === 'made_by') {
    return `ship the facet link instead of this section (${finding.query})`;
  }
  return `ship the facet query instead of this section (${finding.query})`;
}

function groupingGuidance(finding) {
  const split = finding.grouping.join(' / ');
  const lines = [
    `  ${finding.kind}: headings recreate the ${finding.dimension} split (${split})`,
    `  that split is the ${finding.dimension} grouping at ${finding.query}`,
  ];
  if (finding.annotated) {
    lines.push(
      '  replacing the section with that view would lose the per-item annotations (what each entry publishes)',
    );
  } else {
    lines.push(
      `  replacing the section with that view would drop nothing the ${finding.dimension} facet cannot already show`,
    );
  }
  return lines;
}

function printHuman(report) {
  console.log(
    `Section duplication advisory: ${report.checked} — ${report.docsScanned} docs, ${report.sectionsScanned} H2 sections, ${report.findings.length} finding${report.findings.length === 1 ? '' : 's'} (advisory; does not gate).`,
  );
  if (report.findings.length === 0) {
    console.log(
      'advisory only — inspect findings; this command does not change files or fail on content gaps',
    );
    return;
  }
  console.log('');
  console.log('Findings:');
  for (const finding of report.findings) {
    const grouping =
      finding.grouping.length > 0
        ? ` grouped by ${finding.dimension} (${finding.grouping.join(' / ')})`
        : '';
    console.log(`- ${finding.file}:${finding.line} ## ${finding.heading}`);
    console.log(
      `  ${finding.linked} catalogue entries, ${finding.landscapeQueries} /landscape?q= queries;${grouping}`,
    );
    console.log(
      `  ${percent(finding.coverage)} of linked entries sit in ${finding.dimension}=${finding.value} (${finding.kind}; recall ${percent(finding.recall)})`,
    );
    if (String(finding.kind).startsWith('grouping')) {
      for (const line of groupingGuidance(finding)) console.log(line);
    } else {
      console.log(`  ${replacementLine(finding)}`);
    }
  }
  console.log('');
  console.log(
    'advisory only — inspect findings; this command does not change files or fail on content gaps',
  );
}

function parseOptions(args) {
  let json = false;
  let stdinPath = null;
  const files = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--json') {
      if (json) throw new Error('duplicate option --json');
      json = true;
    } else if (arg === '--stdin') {
      if (stdinPath) throw new Error('duplicate option --stdin');
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('--stdin requires a path (used as the file name for the piped content)');
      }
      stdinPath = next;
      i += 1;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option '${arg}'`);
    } else {
      files.push(arg);
    }
  }
  return {json, stdinPath, files};
}

function resolveScanList(options, stdinContent) {
  const requested = [...options.files];
  if (options.stdinPath && !requested.includes(options.stdinPath)) {
    requested.unshift(options.stdinPath);
  }
  if (requested.length === 0) {
    return walkMarkdownFiles(docsRoot).map((file) => ({
      file,
      rel: posixRel(projectRoot, file),
      source: fs.readFileSync(file, 'utf8'),
    }));
  }
  return requested.map((rel) => {
    const file = path.isAbsolute(rel) ? rel : path.join(projectRoot, rel);
    if (options.stdinPath && posixRel(projectRoot, file) === options.stdinPath.replace(/\\/g, '/')) {
      return {file, rel: options.stdinPath.replace(/\\/g, '/'), source: stdinContent ?? ''};
    }
    if (!fs.existsSync(file)) {
      throw new Error(`file not found: ${rel}`);
    }
    return {file, rel: posixRel(projectRoot, file), source: fs.readFileSync(file, 'utf8')};
  });
}

function run(options, stdinContent) {
  const catalogue = loadCatalogue();
  const facets = buildFacets(catalogue);
  const pages = resolveScanList(options, stdinContent);
  const findings = [];
  let sectionsScanned = 0;
  for (const page of pages) {
    const sections = splitH2Sections(page.source);
    sectionsScanned += sections.length;
    for (const section of sections) {
      const finding = inspectSection(
        page.rel,
        page.file,
        section,
        catalogue,
        facets,
      );
      if (finding) findings.push(finding);
    }
  }
  findings.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  );
  return {
    checked: TODAY,
    advisory: true,
    docsScanned: pages.length,
    sectionsScanned,
    liveItems: catalogue.items.length,
    findings,
  };
}

try {
  const options = parseOptions(process.argv.slice(2));
  const stdinContent = options.stdinPath ? fs.readFileSync(0, 'utf8') : null;
  const report = run(options, stdinContent);
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else printHuman(report);
} catch (error) {
  console.error(`audit:duplication: ${error.message}`);
  process.exitCode = 1;
}
