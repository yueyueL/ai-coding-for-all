// The README's "landscape at a glance": every current entry on /landscape,
// by its logo, grouped as the Landscape groups it (pillar, group, shelf).
//
// README.md holds it between two markers; scripts/generate-readme-landscape.mjs
// writes it from the records (data/landscape.json, data/logos-manifest.json,
// data/logo-brand-aliases.json, the hub pages' titles) and `--check` reads it
// back. Nothing in the section is written by hand.
//
// What it shows, and why:
//   - current entries only: a tombstone is on no surface, and a retired
//     product's logo, unmarked, would read as a live choice;
//   - one logo per file on a shelf: a provider's sixteen courses on one
//     shelf drew sixteen identical logos in a row; the logo stands once and
//     its alt text and tooltip name every entry it stands for;
//   - entries without a logo are counted on their shelf's line, not drawn;
//   - A–Z by name, never an order of merit;
//   - one link per shelf, around its logos: a link per logo (2,705 of them,
//     2026-11-19) took the README past the 500 KiB GitHub shows of it.
//
// The section's lines can name a row id (an alt text that equals its id, as
// 67 names do): scripts/find-landscape.mjs files them as generated, so a
// rename or removal is not blocked by them. A removal or rename that deletes
// or moves a logo leaves an image here that no longer exists; `--check`
// refuses that, and `npm run readme:landscape` repairs it.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);

export const START = '<!-- landscape-at-a-glance:start -->';
export const END = '<!-- landscape-at-a-glance:end -->';
/** GitHub shows the first 500 KiB of a README and cuts the rest; the whole
 * file stays clear of it. */
export const README_BUDGET = 480_000;
const ICON_HEIGHT = 20;
const LOGO_DIR = 'static/logos';

/** The README lines between the markers, both included (1-based), or null. */
export function generatedSpan(readme) {
  const lines = String(readme).split('\n');
  const start = lines.findIndex((line) => line.trim() === START);
  const end = lines.findIndex((line, index) => index > start && line.trim() === END);
  return start >= 0 && end > start ? [start + 1, end + 1] : null;
}

/** '/docs/a/b' → the file that page is built from, or null. */
function docFileFor(root, permalink) {
  const rel = String(permalink).replace(/^\/docs\/?/, '');
  const base = path.join(root, 'docs', ...rel.split('/').filter(Boolean));
  for (const candidate of [`${base}.md`, `${base}.mdx`, path.join(base, 'index.md'), path.join(base, 'index.mdx')]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/** The site's own address, from the config the build reads. */
function siteUrlFrom(config) {
  const url = config.match(/^\s*url:\s*'([^']+)'/m)?.[1];
  const base = config.match(/^\s*baseUrl:\s*'([^']+)'/m)?.[1] ?? config.match(/^const BASE_URL = '([^']+)'/m)?.[1];
  if (!url || !base) throw new Error('docusaurus.config.ts: no url and baseUrl to link the README to');
  return `${url.replace(/\/$/, '')}/${base.replace(/^\/|\/$/g, '')}/`;
}

/** Everything the section is made from, read from the repository. */
export function readCatalogue(root) {
  const yaml = require('js-yaml');
  const read = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const landscape = read('data/landscape.json');
  const pages = new Map();
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.kind !== 'hub') continue;
        const file = docFileFor(root, item.permalink);
        if (!file) throw new Error(`data/landscape.json: hub item ${item.permalink} has no docs page`);
        const front = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
        const data = front ? yaml.load(front[1]) ?? {} : {};
        pages.set(item.permalink, {title: data.title == null ? null : String(data.title), lastChecked: data.last_checked ?? null});
      }
    }
  }
  const registryFile = path.join(root, 'data/retired-ids.json');
  return {
    landscape,
    logoRows: read('data/logos-manifest.json').items,
    aliasGroups: read('data/logo-brand-aliases.json').groups,
    logoFiles: new Set(fs.readdirSync(path.join(root, LOGO_DIR))),
    registry: fs.existsSync(registryFile) ? read('data/retired-ids.json') : {},
    pages,
    siteUrl: siteUrlFrom(fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8')),
  };
}

const byName = (a, b) => {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  return left < right ? -1 : left > right ? 1 : a < b ? -1 : a > b ? 1 : 0;
};

/** The section's content: pillars, their groups and shelves, each shelf's
 * logos, with counts of current entries. Throws on a record the Landscape
 * itself could not draw. */
export function buildModel({landscape, logoRows, aliasGroups, logoFiles, registry = {}, pages, siteUrl}) {
  const {isTombstone} = require('../../plugins/lib/row-state.js');
  const {newestChange} = require('../../plugins/lib/dated-windows.js');
  // The Landscape's own rule (plugins/materials-index.js logoFor): the
  // entry's own art, else a reviewed owner-level alias; a manifest row whose
  // file is not on disk draws nothing.
  const logoBySlug = new Map(logoRows.map((row) => [row.slug, row]));
  const aliasOf = new Map(aliasGroups.flatMap((group) => group.items.map((slug) => [slug, group.asset])));
  const logoFor = (slug) => {
    const row = logoBySlug.get(logoBySlug.has(slug) ? slug : aliasOf.get(slug));
    return row && logoFiles.has(row.file) ? row.file : null;
  };
  let updated = newestChange({raw: landscape, landscape: {categories: []}, registry});
  for (const page of pages.values()) {
    const day = typeof page.lastChecked === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(page.lastChecked) ? page.lastChecked : null;
    if (day && (!updated || day > updated)) updated = day;
  }

  const pillars = [];
  for (const category of landscape.categories ?? []) {
    const known = new Set((category.groups ?? []).map((group) => group.key));
    for (const sub of category.subcategories ?? []) {
      if (!known.has(sub.group)) throw new Error(`data/landscape.json: shelf ${category.key}/${sub.key} names group '${sub.group}', which ${category.key} does not have`);
    }
    const groups = [];
    for (const group of category.groups ?? []) {
      const shelves = [];
      for (const sub of (category.subcategories ?? []).filter((candidate) => candidate.group === group.key)) {
        const byFile = new Map();
        let count = 0;
        let withoutLogo = 0;
        for (const item of sub.items ?? []) {
          if (isTombstone(item) || item.lifecycle === 'retired') continue;
          const hub = item.kind === 'hub';
          const id = hub ? String(item.permalink).split('/').pop() : item.id;
          const name = hub ? pages.get(item.permalink)?.title : item.name;
          if (!id || !name) throw new Error(`data/landscape.json: an entry on ${category.key}/${sub.key} has no ${id ? 'name' : 'id'}`);
          count += 1;
          const file = logoFor(id);
          if (!file) {
            withoutLogo += 1;
            continue;
          }
          if (!byFile.has(file)) byFile.set(file, []);
          byFile.get(file).push(name);
        }
        if (count === 0) continue;
        const icons = [...byFile].map(([file, names]) => ({file, names: [...names].sort(byName)}));
        icons.sort((a, b) => byName(a.names[0], b.names[0]) || (a.file < b.file ? -1 : 1));
        shelves.push({key: sub.key, label: sub.label, count, withoutLogo, icons});
      }
      if (shelves.length === 0) continue;
      groups.push({key: group.key, label: group.label, count: shelves.reduce((sum, shelf) => sum + shelf.count, 0), shelves});
    }
    if (groups.length === 0) continue;
    pillars.push({key: category.key, label: category.label, count: groups.reduce((sum, group) => sum + group.count, 0), groups});
  }
  return {siteUrl, updated, pillars};
}

const escapeHtml = (text) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeMarkdown = (text) => String(text).replace(/[\\[\]*_`<>]/g, '\\$&');
const number = (value) => value.toLocaleString('en-US');
const entries = (value) => `${number(value)} ${value === 1 ? 'entry' : 'entries'}`;
/** "A, B and C". */
const listed = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/** What each pillar is called in a sentence ("939 tools"). */
const PILLAR_NOUNS = {tools: ['tool', 'tools'], resources: ['learning resource', 'learning resources'], opportunities: ['opportunity', 'opportunities']};

/** The section, markers included. */
export function renderSection(model) {
  const {recordedDateText} = require('../../plugins/lib/day-words.js');
  const site = model.siteUrl;
  const landscape = `${site}landscape`;
  const pillarUrl = (pillar) => `${landscape}?pillar=${encodeURIComponent(pillar.key)}`;
  const groupUrl = (pillar, group) => `${pillarUrl(pillar)}&group=${encodeURIComponent(group.key)}`;
  const shelfUrl = (pillar, group, shelf) => `${groupUrl(pillar, group)}#${encodeURIComponent(`${pillar.key}-${shelf.key}`)}`;
  const total = model.pillars.reduce((sum, pillar) => sum + pillar.count, 0);
  const counts = model.pillars.map((pillar) => {
    const [one, many] = PILLAR_NOUNS[pillar.key] ?? [pillar.label.toLowerCase(), pillar.label.toLowerCase()];
    return `${number(pillar.count)} ${pillar.count === 1 ? one : many}`;
  });
  const out = [
    START,
    '<!-- Generated by `npm run readme:landscape` from data/landscape.json and data/logos-manifest.json. Edit those, then run it; an edit here is overwritten. -->',
    '',
    `Every current entry on [the Landscape](${landscape}), by its logo and grouped as the site groups it: **${entries(total)}**, of which ${listed(counts)}${model.updated ? ` (catalogue updated ${recordedDateText(model.updated)})` : ''}. Hover over a logo for its name. A shelf's name and its logos open that shelf on the site, where every entry has its cost, who can use it and its sources.`,
    '',
    "Nothing here is ranked. Logos are in A–Z order; a provider's logo appears once on a shelf, however many of its entries the shelf holds; entries without a logo are counted, not drawn.",
    '',
  ];
  for (const pillar of model.pillars) {
    out.push('<details open>', `<summary><b>${escapeHtml(pillar.label)}</b> · ${entries(pillar.count)}</summary>`, '');
    for (const group of pillar.groups) {
      out.push(`#### [${escapeMarkdown(group.label)}](${groupUrl(pillar, group)}) · ${entries(group.count)}`, '');
      for (const shelf of group.shelves) {
        const missing = shelf.withoutLogo > 0 ? `, ${number(shelf.withoutLogo)} without a logo` : '';
        out.push(`**[${escapeMarkdown(shelf.label)}](${shelfUrl(pillar, group, shelf)})** · ${entries(shelf.count)}${missing}`, '');
        if (shelf.icons.length === 0) continue;
        out.push(`<a href="${escapeHtml(shelfUrl(pillar, group, shelf))}">`);
        for (const icon of shelf.icons) {
          const label = escapeHtml(icon.names.join('; '));
          out.push(`<img src="${LOGO_DIR}/${encodeURI(icon.file)}" height="${ICON_HEIGHT}" alt="${label}" title="${label}">`);
        }
        out.push('</a>', '');
      }
    }
    out.push('</details>', '');
  }
  out.push(END);
  return out.join('\n');
}

/** README with its section replaced; throws if the markers are not there
 * exactly once, in order. */
export function spliceReadme(readme, section) {
  const text = String(readme);
  const starts = text.split(START).length - 1;
  const ends = text.split(END).length - 1;
  if (starts !== 1 || ends !== 1) throw new Error(`README.md must hold ${START} and ${END} once each (it has ${starts} and ${ends})`);
  const from = text.indexOf(START);
  const to = text.indexOf(END) + END.length;
  if (to <= from) throw new Error(`README.md: ${END} comes before ${START}`);
  return `${text.slice(0, from)}${section}${text.slice(to)}`;
}

/** Logo files the README draws that are not in static/logos. */
export function missingLogos(readme, logoFiles) {
  const missing = new Set();
  for (const match of String(readme).matchAll(/src="static\/logos\/([^"]+)"/g)) {
    const file = decodeURI(match[1]);
    if (!logoFiles.has(file)) missing.add(file);
  }
  return [...missing].sort();
}

/** The numbers a person reads in the summary line. */
export function summarize(model) {
  const shelves = model.pillars.flatMap((pillar) => pillar.groups.flatMap((group) => group.shelves));
  return {
    entries: model.pillars.reduce((sum, pillar) => sum + pillar.count, 0),
    logos: shelves.reduce((sum, shelf) => sum + shelf.icons.length, 0),
    drawnEntries: shelves.reduce((sum, shelf) => sum + shelf.icons.reduce((count, icon) => count + icon.names.length, 0), 0),
    shelves: shelves.length,
  };
}
