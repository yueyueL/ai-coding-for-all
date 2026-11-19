// Maintainer tool: fetch official logos for the /landscape map into
// static/logos/ and record every file in data/logos-manifest.json.
//
// THIS SCRIPT IS NEVER PART OF `npm run build` OR `npm run check`. The site
// makes zero runtime external requests and the build stays network-free; a
// maintainer runs this by hand, REVIEWS EVERY NEW FILE VISUALLY, fills in
// license notes, and commits files + manifest together. Half-done reviews
// cannot land: scripts/validate-landscape.mjs fails on any manifest/file
// mismatch, oversized file, or unsanitized SVG.
//
// The human loop:
//   1. node scripts/fetch-logos.mjs            # fetch whatever is missing
//   2. open static/logos/ and LOOK at each new image — ON A WHITE TILE.
//      The map's logo box is white in BOTH themes, so a logo drawn in white
//      on transparency renders as an empty square and no gate here catches
//      it: the manifest checks that the file exists, never that it is
//      visible. Four shipped logos were invisible this way until a contact
//      sheet on white exposed them (llm-gateway-io, nand2tetris,
//      openai-academy, vesuvius-challenge, plus one fully transparent file).
//      Two byte-identical files from unrelated projects is the other tell —
//      that is a docs-platform favicon, not a brand.
//   3. bad/ugly/wrong fetch? delete the file (its manifest row is removed on
//      the next run) and either add an override in data/logo-overrides.json
//      or leave the item on its letter tile — the letter tile is a fine
//      permanent state, not an error.
//   4. commit static/logos/* and data/logos-manifest.json in one change.
//
// Probe order per item (stop at first hit):
//   a. data/logo-overrides.json entry ({url} to fetch or {file} already in
//      the repo)
//   b. <link rel="icon" type="image/svg+xml"> on the homepage
//   c. apple-touch-icon (usually a 180px PNG, the best raster commonly
//      published)
//   d. the largest sized PNG <link rel="icon">
//   e. og:image is DELIBERATELY NOT COMMITTED — a social banner is not a logo.
//      It is printed as a suggestion; the item stays on its letter tile until
//      a human decides.
//   f. /favicon.ico LAST, and only when a human has looked at it. The original
//      rule refused it outright on the grounds that "a 16px favicon upscales to
//      mush". That reason no longer holds: a modern favicon.ico is multi-size,
//      and on 2026-08-22 all 200 committed favicon-sourced marks measured 64x64
//      or better, none under 48px on a side. Refusing them would have cost the
//      map two hundred real institutional marks — Rice, CMU, KAIST, CNIL, ICO.
//      The rules that DO decide are visibility on white and legibility at 32px,
//      which audit-logo-visibility.mjs and the human contact sheet enforce.
//
// Rasters are resized to 64×64 with macOS `sips` when available (no npm
// dependency; on other platforms oversized rasters are reported for manual
// treatment). SVGs are size-capped and rejected if they contain scripts or
// external references. Trademark stance lives in the manifest comment.
//
// Usage:
//   node scripts/fetch-logos.mjs                 fetch all missing
//   node scripts/fetch-logos.mjs --only <slug>   one item
//   node scripts/fetch-logos.mjs --refresh <slug> refetch even if present
//   node scripts/fetch-logos.mjs --refresh-simple-icons
//                                                recolour only reviewed SI rows

import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const projectRoot = process.cwd();
const logosDir = path.join(projectRoot, 'static', 'logos');
const manifestFile = path.join(projectRoot, 'data', 'logos-manifest.json');
const overridesFile = path.join(projectRoot, 'data', 'logo-overrides.json');
const brandAliasesFile = path.join(projectRoot, 'data', 'logo-brand-aliases.json');
const monogramReviewsFile = path.join(
  projectRoot,
  'data',
  'logo-monogram-reviews.json',
);
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const docsRoot = path.join(projectRoot, 'docs');

const SVG_CAP = 20 * 1024;
const PNG_CAP = 30 * 1024;
const FETCH_TIMEOUT_MS = 15000;
const UA =
  'ai-coding-for-all logo fetcher (nominative use; contact via repo issues)';

const args = process.argv.slice(2);
const explicitOnly = args.includes('--only')
  ? args[args.indexOf('--only') + 1]
  : null;
const refresh = args.includes('--refresh')
  ? args[args.indexOf('--refresh') + 1]
  : null;
// `--refresh x` has always been documented as a one-item operation. Treat it
// as an implicit `--only x`; otherwise it also fills every unrelated missing
// logo while the maintainer is trying to replace one reviewed asset.
const only = explicitOnly ?? refresh;
const refreshSimpleIcons = args.includes('--refresh-simple-icons');

fs.mkdirSync(logosDir, {recursive: true});
const overrides = fs.existsSync(overridesFile)
  ? JSON.parse(fs.readFileSync(overridesFile, 'utf8'))
  : {};
// Tier 2 source: Simple Icons (CC0). Used only where the product's own site
// publishes nothing fetchable, and only through hand-asserted slugs in
// data/logo-simple-icons-aliases.json — see that file's comment for why
// fuzzy matching is banned and why owner-removed brands stay letter tiles.
const aliasFile = path.join(projectRoot, 'data', 'logo-simple-icons-aliases.json');
const simpleIconAliases = fs.existsSync(aliasFile)
  ? JSON.parse(fs.readFileSync(aliasFile, 'utf8')).aliases
  : {};
const brandAliasData = JSON.parse(fs.readFileSync(brandAliasesFile, 'utf8'));
const brandAliases = new Map(
  brandAliasData.groups.flatMap((group) =>
    group.items.map((slug) => [slug, group.asset]),
  ),
);
const reviewedMonograms = new Set(
  JSON.parse(fs.readFileSync(monogramReviewsFile, 'utf8')).items,
);
// Pin both SVGs and metadata. `@latest` made a reviewed asset silently change
// on a later refresh, defeating the manifest's role as a review record.
const SIMPLE_ICONS_VERSION = '16.28.0';
const SIMPLE_ICONS_CDN =
  `https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS_VERSION}/icons`;
const SIMPLE_ICONS_DATA =
  `https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS_VERSION}/data/simple-icons.json`;

// Hosts whose favicon identifies the HOST, not the product living on it. A
// repo page returns the octocat; a paper returns the arXiv mark. Fetching
// those put GitHub's logo on Gemini CLI, vLLM, and Zoekt twice — first in the
// initial run, then again after an alias freed them from suppression, because
// the direct probe ran first. Skipping the probe for these hosts fixes it
// structurally instead of deleting the files a third time: such items go
// straight to their Simple Icons alias, or to a monogram.
// A bulk run on 2026-07-31 proved how badly this bites at scale: eighteen
// independent YouTube channels, two more, three subreddits and seven Coursera
// courses each received their PLATFORM's favicon. Twenty identical YouTube
// tiles carry strictly less information than twenty letter tiles, and they
// misattribute each creator's work to the platform hosting it.
const HOST_NOT_PRODUCT = new Set([
  'github.com',
  'www.github.com',
  'gitlab.com',
  'raw.githubusercontent.com',
  'arxiv.org',
  'doi.org',
  'www.usenix.org',
  'usenix.org',
  'dl.acm.org',
  'huggingface.co',
  'zenodo.org',
  'youtube.com',
  'www.youtube.com',
  'reddit.com',
  'www.reddit.com',
  'old.reddit.com',
  'coursera.org',
  'www.coursera.org',
  'udemy.com',
  'www.udemy.com',
  'edx.org',
  'www.edx.org',
  'medium.com',
  'substack.com',
  'discord.com',
  'discord.gg',
  'open.spotify.com',
  'podcasts.apple.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'www.linkedin.com',
]);

function hostIdentifiesProduct(url) {
  try {
    return !HOST_NOT_PRODUCT.has(new URL(url).hostname.toLowerCase());
  } catch {
    return true;
  }
}

// ---------------------------------------------------------- collect targets
function frontmatter(sourceText) {
  const match = sourceText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!match) {
    return out;
  }
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.+)\s*$/);
    if (kv) {
      out[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return out;
}

const landscape = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
const targets = [];
for (const category of landscape.categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      if (item.kind === 'map-only') {
        if (item.status !== 'retired') {
          targets.push({slug: item.id, url: item.homepage});
        }
      } else {
        const rel = item.permalink.replace(/^\/docs\//, '');
        const file = ['.md', '.mdx']
          .map((ext) => path.join(docsRoot, `${rel}${ext}`))
          .find((candidate) => fs.existsSync(candidate));
        if (file) {
          const fm = frontmatter(fs.readFileSync(file, 'utf8'));
          if (fm.source) {
            targets.push({slug: item.permalink.split('/').pop(), url: fm.source});
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------- fetching
async function get(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {'user-agent': UA, accept: '*/*'},
    });
    if (!response.ok) {
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function resolveUrl(base, href) {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function iconLinksFrom(html, baseUrl) {
  const links = [];
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = tag.match(/rel=["']?([^"'>\s]+(?:\s[^"'>]*)?)["']?/i)?.[1]?.toLowerCase() ?? '';
    if (!/icon/.test(rel)) {
      continue;
    }
    // A mask-icon is a monochrome SILHOUETTE for Safari's pinned tabs: the
    // browser paints it in a colour of its own choosing. Fetched as a logo it
    // renders as a solid black square. Three shipped that way on 2026-09-02
    // (microblocks, sigstore, tuebingen) and were caught only on the contact
    // sheet; "mask-icon" contains "icon", so the test above let it through.
    if (rel.includes('mask-icon')) {
      continue;
    }
    const href = tag.match(/href=["']?([^"'>\s]+)["']?/i)?.[1];
    if (!href) {
      continue;
    }
    const type = tag.match(/type=["']?([^"'>\s]+)["']?/i)?.[1]?.toLowerCase() ?? '';
    const sizes = tag.match(/sizes=["']?(\d+)x/i)?.[1];
    links.push({
      url: resolveUrl(baseUrl, href),
      svg: type.includes('svg') || href.endsWith('.svg'),
      apple: rel.includes('apple-touch-icon'),
      size: sizes ? Number(sizes) : 0,
    });
  }
  return links.filter((l) => l.url);
}

function svgIsSafe(buffer) {
  const svg = buffer.toString('utf8');
  return !/<script|<foreignObject|href\s*=\s*["']https?:|url\(\s*["']?https?:/i.test(
    svg,
  );
}

// A 200 response is not an image. A WAF rejection page ("Request Rejected")
// was once saved as unesco-….svg and shipped as a broken <img> — the safety
// check passed because it contained no scripts, and nothing asked whether the
// bytes were actually an SVG. They must be.
function looksLikeSvg(buffer) {
  const head = buffer.slice(0, 512).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<svg') || head.startsWith('<?xml');
}

function looksLikeRaster(buffer) {
  if (buffer.length < 8) {
    return false;
  }
  const png = buffer.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  const jpg = buffer[0] === 0xff && buffer[1] === 0xd8;
  const gif = buffer.slice(0, 3).toString('ascii') === 'GIF';
  const webp =
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP';
  const ico = buffer.slice(0, 4).toString('hex') === '00000100';
  return png || jpg || gif || webp || ico;
}

function sipsAvailable() {
  try {
    execFileSync('sips', ['--help'], {stdio: 'ignore'});
    return true;
  } catch {
    return false;
  }
}
const hasSips = sipsAvailable();

function shrinkPng(file) {
  if (!hasSips) {
    return false;
  }
  try {
    execFileSync('sips', ['-Z', '64', file], {stdio: 'ignore'});
    return true;
  } catch {
    return false;
  }
}

// Some official favicon URLs return ICO bytes. Saving those under a .png name
// happened to work in browsers but broke image tooling and made the manifest's
// format field false. Convert every fetched raster to real PNG bytes first.
function normalizeRasterToPng(file) {
  if (!hasSips) {
    return fs.readFileSync(file).slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  }
  const normalized = `${file}.normalized.png`;
  try {
    execFileSync('sips', ['-s', 'format', 'png', file, '--out', normalized], {
      stdio: 'ignore',
    });
    fs.renameSync(normalized, file);
    return true;
  } catch {
    fs.rmSync(normalized, {force: true});
    return false;
  }
}

let simpleIconMetadata = null;
async function simpleIconHex(slug) {
  if (simpleIconMetadata === null) {
    const body = await get(SIMPLE_ICONS_DATA);
    if (!body) return null;
    const parsed = JSON.parse(body.toString('utf8'));
    simpleIconMetadata = new Map(parsed.map((icon) => [icon.slug, icon.hex]));
  }
  return simpleIconMetadata.get(slug) ?? null;
}

function channel(hex, start) {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrastOnWhite(hex) {
  const normalized = hex.replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return 0;
  const luminance =
    0.2126 * channel(normalized, 0)
    + 0.7152 * channel(normalized, 2)
    + 0.0722 * channel(normalized, 4);
  return 1.05 / (luminance + 0.05);
}

// ----------------------------------------------------------------- manifest
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const rows = new Map(manifest.items.map((row) => [row.slug, row]));
// Rows whose file was deleted by a reviewing human: drop the row.
for (const [slug, row] of [...rows]) {
  if (!fs.existsSync(path.join(logosDir, row.file))) {
    console.log(`row dropped (file removed by review): ${row.file}`);
    rows.delete(slug);
  }
}

const suggestions = [];
let fetched = 0;
let kept = 0;
let aliased = 0;
let fallback = 0;

function isSimpleIconRow(row) {
  return /^simple-icons(?:@[^:]+)?:/.test(row?.source ?? '');
}

for (const {slug, url} of targets) {
  if (only && slug !== only) {
    continue;
  }
  // This maintenance mode is intentionally closed over the reviewed
  // Simple-Icons manifest rows. It must not opportunistically fetch hundreds
  // of unrelated missing marks while recolouring that known set.
  if (refreshSimpleIcons && !isSimpleIconRow(rows.get(slug))) {
    continue;
  }
  if (brandAliases.has(slug)) {
    aliased += 1;
    continue;
  }
  // A reviewed name-first monogram is a finished identity decision, not a
  // fetch failure. Do not repeatedly probe papers, hosted course pages, and
  // co-branded public programmes whose host or parent logo would mislabel the
  // listed item. New landscape slugs are absent from this exact ledger and
  // still enter the normal review pipeline.
  if (reviewedMonograms.has(slug)) {
    fallback += 1;
    continue;
  }
  const existingRow = rows.get(slug);
  const refreshThisSimpleIcon = refreshSimpleIcons && isSimpleIconRow(existingRow);
  if (existingRow && refresh !== slug && !refreshThisSimpleIcon) {
    kept += 1;
    continue;
  }

  let saved = null;
  const override = overrides[slug];
  // {letter: true} is a WRITTEN review rejection: the host's icon is not this
  // product's mark (octocat on a repo, arXiv on a paper), so the item stays on
  // its letter tile permanently. Deleting a file alone is not durable — the
  // next run would refetch it; this is the durable form.
  if (override?.letter) {
    fallback += 1;
    continue;
  }
  const candidates = [];
  if (override?.file) {
    const local = path.join(projectRoot, override.file);
    if (fs.existsSync(local)) {
      const ext = path.extname(local);
      const dest = path.join(logosDir, `${slug}${ext}`);
      fs.copyFileSync(local, dest);
      saved = {file: `${slug}${ext}`, source: 'manual', format: ext.slice(1)};
    }
  } else if (!refreshThisSimpleIcon) {
    if (override?.url) {
      candidates.push({url: override.url, svg: override.url.endsWith('.svg')});
    }
    if (candidates.length === 0 && hostIdentifiesProduct(url)) {
      const homepageHtml = await get(url);
      if (homepageHtml) {
        const links = iconLinksFrom(homepageHtml.toString('utf8'), url);
        const svg = links.find((l) => l.svg);
        const apple = links
          .filter((l) => l.apple)
          .sort((a, b) => b.size - a.size)[0];
        const sizedPng = links
          .filter((l) => !l.svg && !l.apple && l.size >= 32)
          .sort((a, b) => b.size - a.size)[0];
        for (const pick of [svg, apple, sizedPng]) {
          if (pick) {
            candidates.push(pick);
          }
        }
        if (candidates.length === 0) {
          suggestions.push(`${slug}: no committed candidate; consider og:image or ${resolveUrl(url, '/favicon.ico')} manually`);
        }
      }
    }
    for (const candidate of candidates) {
      const body = await get(candidate.url);
      if (!body || body.length === 0) {
        continue;
      }
      if (candidate.svg || body.slice(0, 200).toString('utf8').includes('<svg')) {
        if (!looksLikeSvg(body) || body.length > SVG_CAP || !svgIsSafe(body)) {
          suggestions.push(`${slug}: SVG at ${candidate.url} oversized or unsafe — needs manual treatment`);
          continue;
        }
        const dest = path.join(logosDir, `${slug}.svg`);
        fs.writeFileSync(dest, body);
        saved = {file: `${slug}.svg`, source: candidate.url, format: 'svg'};
      } else {
        if (!looksLikeRaster(body)) {
          suggestions.push(`${slug}: ${candidate.url} returned non-image bytes (error page?) — skipped`);
          continue;
        }
        const dest = path.join(logosDir, `${slug}.png`);
        fs.writeFileSync(dest, body);
        if (!normalizeRasterToPng(dest)) {
          fs.unlinkSync(dest);
          suggestions.push(`${slug}: raster at ${candidate.url} could not be converted to PNG`);
          continue;
        }
        if (fs.statSync(dest).size > PNG_CAP) {
          shrinkPng(dest);
        }
        if (fs.statSync(dest).size > PNG_CAP) {
          fs.unlinkSync(dest);
          suggestions.push(`${slug}: raster at ${candidate.url} exceeds ${PNG_CAP / 1024}KB after resize — needs manual treatment`);
          continue;
        }
        shrinkPng(dest);
        saved = {file: `${slug}.png`, source: candidate.url, format: 'png'};
      }
      break;
    }
  }

  // Tier 2: Simple Icons, only if the site itself yielded nothing.
  if (!saved && simpleIconAliases[slug]) {
    const iconSlug = simpleIconAliases[slug];
    const body = await get(`${SIMPLE_ICONS_CDN}/${iconSlug}.svg`);
    if (body && body.length > 0 && body.length <= SVG_CAP && svgIsSafe(body)) {
      // Simple Icons ships monochrome paths with no fill, which inherit
      // currentColor and would render invisible inside the white logo box.
      // Use the upstream brand colour. Extremely pale marks retain the body
      // ink because the plate is intentionally white in both themes.
      const upstreamHex = await simpleIconHex(iconSlug);
      const brandHex = upstreamHex && contrastOnWhite(upstreamHex) >= 1.8
        ? upstreamHex.toUpperCase()
        : '1F2328';
      const svg = body
        .toString('utf8')
        .replace(/<svg\b/, `<svg fill="#${brandHex}"`);
      const dest = path.join(logosDir, `${slug}.svg`);
      fs.writeFileSync(dest, svg);
      saved = {
        file: `${slug}.svg`,
        source: `simple-icons@${SIMPLE_ICONS_VERSION}:${iconSlug} (CC0)`,
        format: 'svg',
        brandColor: `#${brandHex}`,
      };
    }
  }

  if (saved) {
    rows.set(slug, {
      slug,
      file: saved.file,
      source: saved.source,
      fetchedAt: new Date().toISOString().slice(0, 10),
      format: saved.format,
      brandColor: saved.brandColor,
      license_note: rows.get(slug)?.license_note ?? 'trademark of its owner; nominative use',
    });
    fetched += 1;
    console.log(`fetched ${saved.file} (${saved.source})`);
  } else {
    fallback += 1;
  }
}

manifest.items = [...rows.values()].sort((a, b) => a.slug.localeCompare(b.slug));
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');

console.log(
  `\nlogos — targets ${targets.length}: fetched ${fetched}, already present ${kept}, reviewed brand aliases ${aliased}, letter-fallback ${fallback}`,
);
if (suggestions.length > 0) {
  console.log('\nmanual suggestions (nothing was committed for these):');
  for (const line of suggestions) {
    console.log(`  ${line}`);
  }
}
console.log(
  '\nREVIEW REQUIRED: open static/logos/, look at every new file, then run\n  node scripts/validate-landscape.mjs\nbefore committing files and manifest together.',
);
