import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {auditSearchBodyProvenance} from './lib/search-body-provenance.mjs';
import {searchTransferAdvisory} from './lib/search-transfer-advisory.mjs';
import {wholeDocumentRestyleSelectors} from './lib/whole-document-restyle.mjs';

const require = createRequire(import.meta.url);
const lunr = require('lunr');
const {decodeSearchTransport, transportFilename} = require('../plugins/lib/search-transport');
const {FORMAT, SEARCH_STAGES_FILE, LEGACY_SEARCH_SIZES_FILE, LEGACY_SEARCH_STAGES_FILE} = require('../plugins/lib/search-transport-names');
const {PEOPLE_EVIDENCE_BUCKETS} = require('../plugins/lib/people-evidence-buckets');
const {EXPLORE_DETAIL_BUCKETS} = require('../plugins/lib/explore-detail-buckets');
const {datesInProse} = require('../plugins/lib/day-words');
const {
  SEARCH_CONTEXTS,
  SEARCH_SIZES_FILE,
  SEMANTIC_SEARCH_ALIASES,
  SYNTHETIC_SEARCH_PAGES,
  GLOBAL_BODY_DOCUMENT_MAX_CHARS,
} = require('../plugins/scalable-search.js');

const projectRoot = process.cwd();
const buildRoot = path.join(projectRoot, 'build');
const errors = [];

// Only what sits inside <main>. The navbar and footer link the maps, /docs/tools,
// /docs/tutorials and more on every page, so a whole-page test passed on
// 404.html and on the page with its own links deleted.
function mainOf(source) {
  const start = source.indexOf('<main');
  const end = source.indexOf('</main>', start);
  return start >= 0 && end > start ? source.slice(start, end) : '';
}

function read(relativePath) {
  const file = path.join(buildRoot, relativePath);
  if (!fs.existsSync(file)) {
    errors.push(`${relativePath}: expected build output is missing`);
    return '';
  }
  return fs.readFileSync(file, 'utf8');
}

function countMatches(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

function decodeHtmlText(source) {
  return source
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"');
}

/**
 * The page as a reader sees it: tags removed, entities decoded.
 *
 * A raw-HTML substring check asserts two things at once — that the page says
 * something, and that no markup falls between the characters. The second is
 * not what any of these checks mean, and it broke the moment .env fences
 * started highlighting: `MODEL_MODE=baseline` became
 * `<span class=token…>MODEL_MODE</span><span…>=baseline</span>`, so a check on
 * the page's CONTENT failed over its presentation. Use this where the
 * assertion is about what the page says.
 */
function pageText(source) {
  return decodeHtmlText(source.replace(/<[^>]+>/g, ''));
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cssBlockContents(source, atIndex) {
  const opening = source.indexOf('{', atIndex);
  if (opening === -1) {
    return null;
  }
  let depth = 1;
  for (let index = opening + 1; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) {
      return source.slice(opening + 1, index);
    }
  }
  return null;
}

function builtCssSource() {
  const directory = path.join(buildRoot, 'assets', 'css');
  return fs.existsSync(directory)
    ? fs
        .readdirSync(directory)
        .filter((file) => file.endsWith('.css'))
        .sort()
        .map((file) => fs.readFileSync(path.join(directory, file), 'utf8'))
        .join('\n')
    : '';
}

function normalizedDestination(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    if (parsed.pathname !== '/') {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    return parsed.href;
  } catch {
    return url;
  }
}

function htmlAttribute(tag, name) {
  const escaped = escapeRegExp(name);
  const match = tag.match(
    new RegExp(`\\b${escaped}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`),
  );
  return match ? decodeHtmlText(match[1] ?? match[2] ?? match[3]) : null;
}

function landscapePath() {
  return fs.existsSync(path.join(buildRoot, 'landscape/index.html'))
    ? 'landscape/index.html'
    : 'landscape.html';
}

// The homepage's index names each subject and prints its size, and each
// heading links to that subject's front door. What is asserted HERE, against
// the built HTML on both sides, is that every door the index promises is on
// the page (`data-home-map`), and that the Landscape still carries the pillar
// ids its own jump bar and every shelf link use.
//
// If a pillar key is ever renamed, this fails naming the side that moved.
function checkPillarAnchors() {
  // Since 2026-11-11 the homepage is an index of four subjects (Tools,
  // Learning, Opportunities, People & communities) with the Landscape under
  // it and Explore's door under the hero's cloud; from 2026-09-23 until then
  // it linked three maps as cards.
  const home = read('index.html');
  const map = read(landscapePath());
  if (!home || !map) return;
  for (const route of ['tools', 'learning', 'opportunities', 'people', 'landscape', 'explore']) {
    if (!new RegExp(`data-home-map=["']?${route}["'> ]`).test(home)) {
      errors.push(`index.html: the ${route} door is missing from the homepage (data-home-map="${route}")`);
    }
  }
  for (const key of ['tools', 'resources', 'opportunities']) {
    const target = new RegExp(`\\bid=["']?${key}["'\\s>]`).test(map);
    if (!target) {
      errors.push(
        `${landscapePath()}: no element carries id="${key}", so the jump bar and shelf links ` +
          'to that pillar land nowhere',
      );
    }
  }
}

function expect(relativePath, description, check) {
  const source = read(relativePath);
  if (source && !check(source)) {
    errors.push(`${relativePath}: ${description}`);
  }
}

/**
 * The same assertion when it is a pure AND of substrings: it names the terms
 * that are MISSING instead of only the sentence.
 *
 * `expect` can only say what the page should have said, so a removed row that
 * strands one permalink out of six prints a description a maintainer then has
 * to decompose by hand — fourteen minutes into `npm run check`, which is
 * exactly when guessing starts. Mixed predicates (a regex, a count, an
 * either/or) stay on `expect`: a list of missing terms would be a lie about
 * what was checked.
 */
function expectAll(relativePath, description, terms) {
  const source = read(relativePath);
  if (!source) return;
  const missing = terms.filter((term) => !source.includes(term));
  if (missing.length > 0) {
    errors.push(`${relativePath}: ${description} — missing: ${missing.join(', ')}`);
  }
}

function expectRedirect(relativePath, target) {
  expect(
    relativePath,
    `expected a direct redirect to ${target}`,
    (source) =>
      REDIRECT_STUB.test(source) &&
      source.includes(`url=${target}`) &&
      source.includes(`href="${target}"`),
  );
}

// The homepage snapshot must be a generated summary of the same live
// Landscape, never a set of hand-maintained marketing numbers.
{
  const landscapeData = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
  );
  const categories = landscapeData.categories.map((category) => {
    const items = category.subcategories
      .flatMap((sub) => sub.items)
      .filter((item) => item.status !== 'retired');
    return {key: category.key, count: items.length, items};
  });
  const items = categories.flatMap((category) => category.items);
  const total = items.length;
  // The homepage's link to the Landscape carries this total; it must be the
  // live number, never a typed one.
  expect(
    'index.html',
    'homepage Landscape total is absent or disagrees with canonical live data',
    (source) => new RegExp(`data-home-map=["']?landscape["']? data-home-map-count=["']?${total}["'> ]`).test(source),
  );
  // EACH HEADING PRINTS WHAT ITS DESTINATION PRINTS. /docs/tools and
  // /opportunity-navigator print no total, so the Tools and Opportunities
  // headings print the pillar's size on the Landscape: the live rows of the
  // canonical data, the number the Landscape's own contents print and the sum
  // of the groups listed under the heading.
  for (const [pillar, column] of [
    ['tools', 'tools'],
    ['opportunities', 'opportunities'],
  ]) {
    const live = categories.find((category) => category.key === pillar)?.count;
    expect(
      'index.html',
      `homepage ${column} column count disagrees with the ${live ?? '(missing)'} live ${pillar} rows in data/landscape.json`,
      (source) =>
        live !== undefined &&
        new RegExp(`data-home-map=["']?${column}["']? data-home-map-count=["']?${live}["'> ]`).test(source),
    );
  }
  // The Learning heading opens /learning and the People heading /people; each
  // map computes its headline count on its own (/learning leaves out the rows
  // whose thing was withdrawn, which the Landscape still draws). A filter
  // changed on one side only would make the homepage promise a number the map
  // does not show, so compare against what each map prints (with a thousands
  // separator; the heading's attribute is the bare number). Review round 1,
  // 2026-11-11, restored the Learning half: the first cut of the index
  // compared the Learning heading with the Landscape's count instead, and the
  // homepage printed 1,991 on a link to a page that prints 1,987.
  for (const [column, page, noun] of [
    ['learning', 'learning.html', 'things to learn from'],
    ['people', 'people.html', 'people'],
  ]) {
    const printed = read(page)
      ?.match(new RegExp(`class="?summary_[^\\s>"]*"?>(\\d[\\d,]*)<!-- --> ${noun}`))?.[1]
      ?.replace(/,/g, '');
    expect(
      'index.html',
      `homepage ${column} column count disagrees with the ${printed ?? '(missing)'} ${noun} ${page} prints`,
      (source) =>
        printed !== undefined &&
        new RegExp(`data-home-map=["']?${column}["']? data-home-map-count=["']?${printed}["'> ]`).test(source),
    );
  }
}

function walkHtmlFiles(directory) {
  const files = [];
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) {
      files.push(...walkHtmlFiles(fullPath));
    } else if (item.name.endsWith('.html')) {
      files.push(fullPath);
    }
  }
  return files;
}

// Structural accessibility invariants, checked on EVERY page rather than on a
// hand-picked sample. The sample used to be 7 of the 1,269 non-redirect pages
// the build emits. Hardcoded page lists also rot as pages are renamed; a sweep
// does not. Measured cost: well under a second over the whole build.
//
// @docusaurus/plugin-client-redirects emits 1,170 zero-second meta-refresh
// stubs with no <main>, no <h1> and no body text. They are upstream output
// nobody reads, so they are skipped rather than "fixed".
const REDIRECT_STUB = /http-equiv=(?:"refresh"|'refresh'|refresh)/i;

// A floor, not a target: it only catches a build that silently produced a
// fraction of the site (a stale build/ left over from an interrupted run). Content only grows, so it never needs raising.
const MINIMUM_SWEPT_PAGES = 380;

// Route data must stay out of the shared bundle. Before the materials-index
// split, the full landscape made main.*.js 831 KiB gzip on every route. Keep
// the former budgets as advisory reference points so growth remains visible,
// but do not reject useful content merely because a payload crossed one.
// Missing/duplicated chunks and functional regressions remain hard failures.
const SHARED_MAIN_JS_GZIP_ADVISORY_THRESHOLD = 220 * 1024;
// The Landscape route payload is measured independently from the shared main
// bundle. This threshold is telemetry, not a publication ceiling.
// Lowered from 660 KiB on 2026-09-08, when the fact split brought the measured
// chunk to 563 KiB. An advisory that sits above what the page actually ships
// can never say anything, and this one had been silent-by-slack for weeks.
const LANDSCAPE_ROUTE_JS_GZIP_ADVISORY_THRESHOLD = 620 * 1024;
// /landscape intentionally server-renders the complete evidence map for no-JS
// readers. Report HTML and element growth while keeping completeness and
// accessibility checks strict.
const LANDSCAPE_HTML_GZIP_ADVISORY_THRESHOLD = 720 * 1024;
// Lowered from 61,000 on 2026-10-17, when closed deferred cards stopped
// serializing what their tile and section page already print and the page
// went from 60,159 to 52,940 elements. Set just above that measure (1.25%,
// about 58 new rows), for the reason the JavaScript reference above gives: a
// reference far above what the page ships can never say anything. That room
// was made for about 522 more rows under the release gate's
// 6,000,000-character total; markup that quietly spends it should show up
// here first.
const LANDSCAPE_ELEMENT_ADVISORY_THRESHOLD = 53_600;

const notes = [];
const advisories = [];
let sweptPages = 0;
if (fs.existsSync(buildRoot)) {
  for (const file of walkHtmlFiles(buildRoot).sort()) {
    const source = fs.readFileSync(file, 'utf8');
    if (REDIRECT_STUB.test(source)) {
      continue;
    }
    sweptPages += 1;
    const relativePath = path
      .relative(buildRoot, file)
      .split(path.sep)
      .join('/');

    if (countMatches(source, /<main(?:\s|>)/g) !== 1) {
      errors.push(`${relativePath}: expected exactly one <main> landmark`);
    }

    const headings = countMatches(source, /<h1(?:\s|>)/g);
    if (headings !== 1) {
      errors.push(
        `${relativePath}: expected exactly one <h1> heading, found ${headings}`,
      );
    }

    const imagesWithoutAlt = countMatches(
      source,
      /<img\b(?![^>]*\balt=)[^>]*>/g,
    );
    if (imagesWithoutAlt > 0) {
      errors.push(
        `${relativePath}: ${imagesWithoutAlt} <img> element(s) without an alt attribute`,
      );
    }

    if (!source.includes('__docusaurus_skipToContent_fallback')) {
      errors.push(`${relativePath}: skip-to-content link is missing`);
    }

    if (/<p>\s*:::[a-z]+(?:\s|<)/i.test(source)) {
      errors.push(
        `${relativePath}: unprocessed admonition syntax is visible to readers`,
      );
    }

    const ids = [
      ...source.matchAll(/\sid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi),
    ].map((match) => match[1] ?? match[2] ?? match[3]);
    const duplicateIds = [
      ...new Set(ids.filter((id, index) => ids.indexOf(id) !== index)),
    ];
    if (duplicateIds.length > 0) {
      errors.push(
        `${relativePath}: duplicate id(s): ${duplicateIds
          .slice(0, 5)
          .join(', ')}${duplicateIds.length > 5 ? ', …' : ''}`,
      );
    }

    const main = source.match(/<main(?:\s|>)[\s\S]*?<\/main>/)?.[0] ?? '';
    const headingLevels = [...main.matchAll(/<h([1-6])(?:\s|>)/g)].map(
      (match) => Number(match[1]),
    );
    for (let index = 1; index < headingLevels.length; index += 1) {
      if (headingLevels[index] > headingLevels[index - 1] + 1) {
        errors.push(
          `${relativePath}: heading order skips from h${
            headingLevels[index - 1]
          } to h${headingLevels[index]}`,
        );
        break;
      }
    }
  }
}

{
  const assetsDir = path.join(buildRoot, 'assets', 'js');
  const mainChunks = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).filter((file) => /^main\.[a-f0-9]+\.js$/.test(file))
    : [];
  if (mainChunks.length !== 1) {
    errors.push(`shared JavaScript: expected one hashed main chunk, found ${mainChunks.length}`);
  } else {
    const bytes = fs.readFileSync(path.join(assetsDir, mainChunks[0]));
    const gzipBytes = gzipSync(bytes).length;
    notes.push(
      `shared JavaScript ${mainChunks[0]} is ${(gzipBytes / 1024).toFixed(0)} KiB gzip / ${(
        SHARED_MAIN_JS_GZIP_ADVISORY_THRESHOLD / 1024
      ).toFixed(0)} KiB advisory reference`,
    );
    if (gzipBytes > SHARED_MAIN_JS_GZIP_ADVISORY_THRESHOLD) {
      advisories.push(
        `shared JavaScript ${mainChunks[0]} is ${(gzipBytes / 1024).toFixed(0)} KiB gzip, above the ${(
          SHARED_MAIN_JS_GZIP_ADVISORY_THRESHOLD / 1024
        ).toFixed(0)} KiB advisory reference`,
      );
    }
  }

  const registryFile = path.join(projectRoot, '.docusaurus', 'registry.js');
  if (!fs.existsSync(registryFile)) {
    errors.push('landscape JavaScript: .docusaurus/registry.js is missing');
  } else if (fs.existsSync(assetsDir)) {
    const registryLine = fs
      .readFileSync(registryFile, 'utf8')
      .split(/\r?\n/)
      .find((line) => line.includes('@site/src/pages/landscape.tsx'));
    const chunkName = registryLine?.match(/^\s*"([^"]+)":/)?.[1];
    const routeChunks = chunkName
      ? fs
          .readdirSync(assetsDir)
          .filter((file) =>
            new RegExp(`^${escapeRegExp(chunkName)}\\.[a-f0-9]+\\.js$`).test(
              file,
            ),
          )
      : [];
    if (!chunkName || routeChunks.length !== 1) {
      errors.push(
        `landscape JavaScript: expected one route chunk from the Docusaurus registry, found ${routeChunks.length}`,
      );
    } else {
      const bytes = fs.readFileSync(path.join(assetsDir, routeChunks[0]));
      const gzipBytes = gzipSync(bytes).length;
      notes.push(
        `landscape JavaScript ${routeChunks[0]} is ${(gzipBytes / 1024).toFixed(0)} KiB gzip / ${(
          LANDSCAPE_ROUTE_JS_GZIP_ADVISORY_THRESHOLD / 1024
        ).toFixed(0)} KiB advisory reference`,
      );
      if (gzipBytes > LANDSCAPE_ROUTE_JS_GZIP_ADVISORY_THRESHOLD) {
        // The obvious way to satisfy this advisory has been measured and
        // costs more than it saves, so the advisory points here. Without that
        // pointer the next reader fixes the number rather than reading why it
        // was left standing: dropping the unrendered `facts` from the route
        // module takes it 1282 -> 440 KiB gzip and 14.4 -> 8.4 seconds to
        // hydrate on a low-end phone, and breaks six reader queries while
        // recovering three, which puts test:entry-findability under its
        // floor. A design that saves the bytes must keep that recall (the
        // 2026-08 study that measured this is not in this repository).
        advisories.push(
          `landscape JavaScript ${routeChunks[0]} is ${(gzipBytes / 1024).toFixed(0)} KiB gzip, above the ${(
            LANDSCAPE_ROUTE_JS_GZIP_ADVISORY_THRESHOLD / 1024
          ).toFixed(0)} KiB advisory reference — before optimizing, read the note above this check in scripts/validate-build.mjs (what the obvious fix costs)`,
        );
      }
    }
  }
}
// No route may quietly start shipping a catalogue.
//
// There were advisories for the shared chunk and for /landscape, and nothing
// covering the other 655 JavaScript assets. So /docs/learn grew to a 3.1 MB
// route chunk and /docs/opportunities to 2.4 MB, and no gate noticed: they
// imported their shelf modules to print how many entries each shelf holds, and
// naming a shelf module in an import ships every item in it. Both pages render
// ~500 DOM nodes and say in their own text that they carry no inventory.
//
// This is the general form of that check. A route chunk over the ceiling is
// not automatically wrong — /landscape and /people really do render every
// record they load — but it must be a decision somebody wrote down, not a
// number nobody has looked at. Adding a row here is cheap; the point is that
// it cannot happen silently.
const ROUTE_CHUNK_GZIP_CEILING = 250 * 1024;
const HEAVY_ROUTE_CHUNKS = new Map([
  [
    '@site/src/pages/landscape.tsx',
    'the complete metadata the Landscape filters and paints, restored synchronously from its lossless route transport. Deferred external-entry evidence stays in its canonical server-rendered shelf pages; a nonempty search requests residual fact tokens, while the six-field comparison uses existing card metadata and requests no full-facts browser payload. Full facts remain a build-side projection input. Transport, exact metadata/card/filter parity and the retained full-catalogue boundary were measured on 2026-10-29, in a report that is not in this repository',
  ],
  [
    '@site/src/pages/learning.tsx',
    // Declared 2026-09-24 at 267 KiB, measured field by field on that build;
    // 279 KiB on 2026-09-25 after the discovery pass added 73 Resources rows
    // (measured against main 534d5be0 on the same machine).
    'the complete Resources catalogue /learning filters and searches in the browser. Its lossless route transport restores every metadata field and exact shelf permalink before SSR or browser filtering; repeated shelf anchor prefixes are stored once. Summaries still serve both search and the line each tile shows while filtering. Transfer savings and synchronous decoding cost were measured on 2026-10-29, in a report that is not in this repository. Any future summary deferral needs its own matching and no-script proof',
  ],
  [
    '@site/docs/learn/university-ai-coding-courses.md',
    // The frozen first-sprint build was 255,791 bytes gzip, only 209 bytes
    // below the unchanged ceiling. Shared Landscape stylesheet changes made
    // this 256,145 bytes; the course corpus itself is unchanged.
    'the complete university-class-materials shelf, including canonical evidence, for its subject/kind/level/language controls and entry disclosures. This is an existing full-catalogue page, not an accidental import of the wider Landscape. Its approximately 250 KiB payload remains a performance follow-up; a future split must retain full no-script evidence and exact shelf matching',
  ],
  [
    '@site/src/pages/people.tsx',
    'the complete profile metadata used by the cards and facets. A nonempty text query requests a separate normalized source-search dictionary; opening a profile requests one of 16 stable evidence-body buckets, with no idle or ordinary-facet body download. All original no-JavaScript sources remain at /people/evidence/. The second-phase People measurements, including the eventual-all-buckets tradeoff, were made on 2026-10-20, in a report that is not in this repository',
  ],
]);
{
  const registryFile = path.join(projectRoot, '.docusaurus', 'registry.js');
  const assetsDir = path.join(buildRoot, 'assets', 'js');
  if (fs.existsSync(registryFile) && fs.existsSync(assetsDir)) {
    const moduleForChunk = new Map();
    for (const line of fs.readFileSync(registryFile, 'utf8').split(/\r?\n/)) {
      const chunk = line.match(/^\s*"([^"]+)":/)?.[1];
      const module = line.match(/"(@site\/[^"]+)"/)?.[1];
      if (chunk && module) moduleForChunk.set(chunk, module);
    }
    const heavy = [];
    for (const file of fs.readdirSync(assetsDir)) {
      if (!file.endsWith('.js')) continue;
      const chunk = file.match(/^(.*)\.[a-f0-9]+\.js$/)?.[1];
      if (!chunk || chunk === 'main' || chunk.startsWith('runtime~')) continue;
      const gzipBytes = gzipSync(fs.readFileSync(path.join(assetsDir, file))).length;
      if (gzipBytes > ROUTE_CHUNK_GZIP_CEILING) {
        heavy.push({file, gzipBytes, module: moduleForChunk.get(chunk) ?? `(chunk ${chunk}, not in the registry)`});
      }
    }
    heavy.sort((a, b) => b.gzipBytes - a.gzipBytes);
    // Chunks fetched only for a later reader action or browser idle are not route
    // payload: nothing waits for them to paint, and the ceiling exists to stop
    // a page shipping records it does not need in order to render. Judging
    // them by the same number would mean the only way to pass is to put the
    // data BACK on the critical path, which is backwards. They are named
    // explicitly via webpackChunkName so this cannot quietly match a real
    // route chunk that happens to be large.
    const DEFERRED_CHUNKS = new Map([
      [
        'landscape-search-tokens',
        'dictionary-encoded residual fact tokens, preserving every original related-search weight — requested only for a nonempty search, never on focus or idle; 413 KiB gzip replaces 1,245 KiB of evidence prose without changing query answers (test:landscape-search-tokens)',
      ],
      [
        'people-evidence',
        'complete source bodies grouped by stable person ID — opening a card requests its one small bucket; no idle, focus, facet or text-search body download; the no-JavaScript appendix retains every original source',
      ],
      [
        'people-search-words',
        'lossless normalized source-description chunks for /people text search, separate from opened-card body buckets; requested only by a text query, with an independent explicit retry; same substring matcher and canonical sources',
      ],
      [
        'row-homes',
        'every live row\'s current section page ({page: [ids]}, ~30 KiB gzip) — imported by ShelfLandscape and HashForward only when a #shelf-entry-<id> anchor matches nothing, so a row whose shelf moved to another page is still reachable from its old address; an ordinary visit never requests it',
      ],
    ]);
    // Named chunks must stay chunks. A static import of row-homes.json would
    // quietly put every row id into a route bundle and this ceiling would be
    // the first to notice, far later; the chunk's own file is the cheap proof.
    for (const name of ['row-homes', 'landscape-search-tokens', 'people-search-words',
      ...Array.from({length: PEOPLE_EVIDENCE_BUCKETS}, (_, bucket) => `people-evidence.${bucket}`),
      // /explore's node details: one bucket per opened node (plugins/explore-details.js).
      ...Array.from({length: EXPLORE_DETAIL_BUCKETS}, (_, bucket) => `explore-detail.${bucket}`)]) {
      if (!fs.readdirSync(assetsDir).some((file) => file.startsWith(`${name}.`) && file.endsWith('.js'))) {
        errors.push(
          `build/assets/js has no ${name}.*.js chunk — it must be loaded with import(/* webpackChunkName: "${name}" */ …) when needed, never imported statically`,
        );
      }
    }
    const deferredReason = (file) =>
      [...DEFERRED_CHUNKS].find(([name]) =>
        path.basename(file).startsWith(`${name}.`),
      );
    const undeclared = heavy.filter(
      ({module, file}) => !HEAVY_ROUTE_CHUNKS.has(module) && !deferredReason(file),
    ).length;
    notes.push(
      `route chunks over ${(ROUTE_CHUNK_GZIP_CEILING / 1024).toFixed(0)} KiB gzip: ${heavy.length}` +
        (undeclared === 0 ? ', all declared' : `, ${undeclared} undeclared`),
    );
    for (const {file, gzipBytes, module} of heavy) {
      const size = `${(gzipBytes / 1024).toFixed(0)} KiB gzip`;
      const deferred = deferredReason(file);
      const reason = HEAVY_ROUTE_CHUNKS.get(module);
      if (deferred) {
        notes.push(`  ${deferred[0]} (deferred, not route payload) — ${size}: ${deferred[1]}`);
      } else if (reason) {
        notes.push(`  ${module} — ${size}: ${reason}`);
      } else {
        errors.push(
          `route chunk ${file} (${module}) is ${size}, above the ${(
            ROUTE_CHUNK_GZIP_CEILING / 1024
          ).toFixed(0)} KiB ceiling. If the page really needs to ship that, add it to ` +
            'HEAVY_ROUTE_CHUNKS in scripts/validate-build.mjs with the reason. If it does not — ' +
            'the usual cause is importing a data module for one number, which ships every record in it.',
        );
      }
    }
  }
}

// No regular expression literal with a lookbehind may reach the browser.
//
// Safari before 16.4 (iOS 16.3 and earlier) cannot compile `(?<=…)` or
// `(?<!…)`, so a chunk holding one as a literal fails to parse as a whole and
// its pages never hydrate. plugins/lib/day-words.js stated the rule, and on
// 2026-11-28 twelve route chunks still broke it (plugins/lib/access-countries.js
// and the Landscape's face names), because nothing read the shipped bytes.
// This parses each chunk with acorn (Docusaurus's own parser dependency, as
// lunr above is search's) and looks only at regex tokens: a lookbehind inside
// a string, such as a library's guarded `new RegExp('(?<=a)')` feature test,
// cannot break the parse and is not counted.
{
  const acorn = require('acorn');
  const hasLookbehind = (pattern) => {
    let inClass = false;
    for (let i = 0; i < pattern.length; i += 1) {
      const char = pattern[i];
      if (char === '\\') {
        i += 1;
      } else if (inClass) {
        if (char === ']') inClass = false;
      } else if (char === '[') {
        inClass = true;
      } else if (char === '(' && pattern.startsWith('?<', i + 1) && '=!'.includes(pattern[i + 3] ?? '-')) {
        return true;
      }
    }
    return false;
  };
  const lookbehindLiterals = (source) => {
    const found = [];
    const onToken = (token) => {
      if (token.type === acorn.tokTypes.regexp && hasLookbehind(token.value.pattern)) {
        found.push(`/${token.value.pattern}/${token.value.flags}`);
      }
    };
    try {
      acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'script', onToken});
    } catch {
      found.length = 0;
      acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'module', onToken});
    }
    return found;
  };
  // A check that has never failed proves nothing: each of these must come out
  // as stated, or the check is blind (or crying wolf).
  for (const [source, want, why] of [
    ['x.split(/(?<=[./_])(?=[^\\s./_])/)', 1, 'a lookbehind literal'],
    ['/(?<!South[ -])Africa/i.test(s)', 1, 'a negative lookbehind literal'],
    ["try { new RegExp('(?<=a)b') } catch (e) {}", 0, 'a lookbehind in a string'],
    ['/(?<year>\\d{4})/.exec(s)', 0, 'a named group'],
    ['/\\(?<=x/.test(s); /[(?<=]/.test(s)', 0, 'an escaped parenthesis, and one in a class'],
    ['// (?<=a)\n/* /(?<!b)/ */ a = b / c / d', 0, 'comments and division'],
  ]) {
    const got = lookbehindLiterals(source).length;
    if (got !== want) {
      errors.push(`validate-build self-check: the lookbehind check found ${got} in ${why}, not ${want}`);
    }
  }
  const assetsDir = path.join(buildRoot, 'assets', 'js');
  if (fs.existsSync(assetsDir)) {
    const files = fs.readdirSync(assetsDir).filter((file) => file.endsWith('.js')).sort();
    let holding = 0;
    for (const file of files) {
      let found;
      try {
        found = lookbehindLiterals(fs.readFileSync(path.join(assetsDir, file), 'utf8'));
      } catch (error) {
        errors.push(`build/assets/js/${file}: could not be parsed to look for regex lookbehind (${error.message})`);
        continue;
      }
      if (found.length === 0) continue;
      holding += 1;
      errors.push(
        `build/assets/js/${file} holds a regex lookbehind, ${[...new Set(found)].join(' ')}: Safari before 16.4 ` +
          'refuses the whole file, so its pages never hydrate there. Rewrite it without one, as ' +
          'plugins/lib/day-words.js and plugins/lib/access-countries.js do (keep the character before in a group, or mark and split).',
      );
    }
    notes.push(`regex lookbehind: ${holding === 0 ? 'none' : holding} in ${files.length} JavaScript files`);
  }
}

// /people's no-JavaScript contract, both halves.
//
// Until 2026-09-09 every card body on /people was server-rendered, and nothing
// here checked it: the only people assertion was search findability. The page
// now server-renders a COMPACT card (name, role, publishes, links) plus one
// link per person to the evidence appendix that plugins/people-evidence.js
// writes at postBuild, and the evidence itself lives there. That trade is
// honest only if (a) the appendix exists with one section per live person,
// (b) every evidence source of every person is on it, (c) each section links
// back to the person's tile, and (d) every card on the board links to its
// section. All four are asserted against data/people.json, so a person added
// to the data and dropped by the plugin, or a link that resolves to nothing,
// fails the build rather than a reader.
{
  const baseUrl = '/ai-coding-for-all/';
  const appendixPath = 'people/evidence/index.html';
  const roster = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'people.json'), 'utf8'),
  ).people;
  const appendix = read(appendixPath);
  const board = read('people.html');
  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  if (appendix) {
    const sectionIds = [...appendix.matchAll(/<section class="person" id="([^"]+)">/g)].map(
      (match) => match[1],
    );
    const present = new Set(sectionIds);
    const missingSections = roster.filter((person) => !present.has(person.id));
    if (missingSections.length > 0) {
      errors.push(
        `${appendixPath}: ${missingSections.length} of ${roster.length} people have no section` +
          ` (e.g. ${missingSections.slice(0, 3).map((person) => person.name).join(', ')})`,
      );
    }
    if (sectionIds.length !== roster.length) {
      errors.push(
        `${appendixPath}: ${sectionIds.length} sections for ${roster.length} people in data/people.json — one section per live person, no more`,
      );
    }
    const missingSources = [];
    const missingBackLinks = [];
    const missingTopics = [];
    const missingSimilar = [];
    let sourceLinks = 0;
    for (const person of roster) {
      const start = appendix.indexOf(`<section class="person" id="${escapeHtml(person.id)}">`);
      const section =
        start >= 0 ? appendix.slice(start, appendix.indexOf('</section>', start)) : '';
      for (const item of person.evidence) {
        sourceLinks += 1;
        if (!section.includes(`href="${escapeHtml(item.url)}"`)) {
          missingSources.push(`${person.id}: ${item.url}`);
        }
      }
      if (!section.includes(`href="${baseUrl}people#person-${escapeHtml(person.id)}"`)) {
        missingBackLinks.push(person.id);
      }
      // The two rows only the OPEN card renders, added to the appendix on
      // 2026-09-09. Without them a reader with JavaScript off reached the
      // evidence and then had nowhere to go: no crossing into the Landscape by
      // topic, and no neighbours. Checked as LINKS, not as mentions — a topic
      // printed as a word is the dead end this is meant to remove.
      for (const topic of person.topics ?? []) {
        if (!section.includes(`href="${baseUrl}landscape?topic=${escapeHtml(topic)}"`)) {
          missingTopics.push(`${person.id}: ${topic}`);
        }
      }
      // "none" is an allowed answer — relatedPeople scores, and a person who
      // shares nothing with anyone scores nobody — but the LINE is not
      // optional, because a missing line and an empty one look identical to a
      // reader and only one of them is honest.
      if (!/<p class="related">/.test(section)) {
        missingSimilar.push(person.id);
      }
    }
    if (missingSources.length > 0) {
      errors.push(
        `${appendixPath}: ${missingSources.length} evidence source URLs from data/people.json are not on the appendix` +
          ` (e.g. ${missingSources.slice(0, 3).join('; ')})`,
      );
    }
    if (missingBackLinks.length > 0) {
      errors.push(
        `${appendixPath}: ${missingBackLinks.length} sections do not link back to /people#person-<id>` +
          ` (e.g. ${missingBackLinks.slice(0, 3).join(', ')})`,
      );
    }
    if (missingTopics.length > 0) {
      errors.push(
        `${appendixPath}: ${missingTopics.length} topics from data/people.json are not links on their person's section` +
          ` (e.g. ${missingTopics.slice(0, 3).join('; ')})`,
      );
    }
    if (missingSimilar.length > 0) {
      errors.push(
        `${appendixPath}: ${missingSimilar.length} sections have no "Similar:" line — every section states its neighbours or states none` +
          ` (e.g. ${missingSimilar.slice(0, 3).join(', ')})`,
      );
    }
    // Every neighbour named must be a section on this same page, or the row is
    // a set of broken jumps for exactly the reader it was added for.
    const danglingSimilar = [
      ...appendix.matchAll(/<p class="related">[\s\S]*?<\/p>/g),
    ].flatMap((match) =>
      [...match[0].matchAll(/href="#([^"]+)"/g)]
        .map((link) => link[1])
        .filter((id) => !present.has(id)),
    );
    if (danglingSimilar.length > 0) {
      errors.push(
        `${appendixPath}: ${danglingSimilar.length} "Similar:" anchors point at no section on the page` +
          ` (e.g. ${danglingSimilar.slice(0, 3).join(', ')})`,
      );
    }
    // "On the Hub:" — each person's `works`, added 2026-09-18. The appendix is
    // plain HTML written at postBuild, so Docusaurus's broken-link check never
    // sees these hrefs; this is the only gate between a renamed shelf page and
    // a reader without JavaScript following a dead link. Three halves:
    //   - every works id in data/people.json that names a live row is linked
    //     from its person's section (a dropped edge is as silent as a dead one);
    //   - each link goes where plugins/lib/row-href.js says THAT id goes,
    //     compared one by one in the person's own works order. Counting links
    //     was not enough: a regression sending id A to row B's anchor keeps the
    //     count and landed on a real page, so it passed;
    //   - every link lands on a built file carrying the fragment it names, as
    //     a whole id attribute (see hasIdAttribute below).
    // Tombstones and hub ids come from plugins/lib — row-state.js and
    // row-href.js — not from a comparison typed here again.
    {
      const {isTombstone} = require('../plugins/lib/row-state.js');
      const {canonicalRowId, hrefForRow} = require('../plugins/lib/row-href.js');
      const rowsById = new Map();
      for (const category of JSON.parse(
        fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
      ).categories) {
        for (const sub of category.subcategories) {
          for (const item of sub.items) {
            if (isTombstone(item)) continue;
            const id = canonicalRowId(item);
            rowsById.set(id, {
              kind: item.kind === 'hub' ? 'hub' : 'map-only',
              id,
              name: item.name,
              permalink: item.permalink,
              shelfKey: sub.key,
            });
          }
        }
      }
      // The same section-page map the plugin resolved rows against. Without it
      // a map-only row's destination cannot be computed, and guessing it here
      // would be a second copy of the rule this gate exists to check.
      const sectionPagesFile = path.join(
        projectRoot, '.docusaurus', 'materials-index', 'default', 'shelf-section-pages.json',
      );
      const sectionPages = fs.existsSync(sectionPagesFile)
        ? JSON.parse(fs.readFileSync(sectionPagesFile, 'utf8'))
        : null;
      if (!sectionPages) {
        errors.push(
          `${appendixPath}: .docusaurus/materials-index/default/shelf-section-pages.json is missing, so "On the Hub:" links cannot be checked — run \`npm run build\` first`,
        );
      }
      const expectedHref = (id) =>
        `${baseUrl}${hrefForRow(rowsById.get(id), sectionPages ?? {}).replace(/^\/+/, '')}`;

      // Is `id` the WHOLE value of an id attribute in this HTML? The built
      // pages are minified with unquoted attributes, so the earlier
      // `html.includes(\`id=${fragment}\`)` was a prefix match: 29 same-page
      // pairs exist today (langchain / langchain4j and serena /
      // serenade-voice-coding on /docs/tools, olmo / olmocr, gemini /
      // gemini-notebook), so the anchor for `langchain` could vanish and the
      // link still pass on the strength of `id=shelf-entry-langchain4j`. An
      // unquoted value ends at whitespace or `>` — NOT at `/`, which the HTML
      // parser keeps inside an unquoted value.
      const hasIdAttribute = (html, id) => {
        const value = escapeRegExp(id);
        return new RegExp(`\\sid=(?:"${value}"|'${value}'|${value}(?=[\\s>]))`).test(html);
      };
      // Controls on each side, run every time: the rule fires on a prefix and
      // on the unquoted-slash case, and does not fire on the three spellings
      // of a real match.
      for (const [html, id, want] of [
        ['<details id=shelf-entry-langchain4j class=x>', 'shelf-entry-langchain', false],
        ['<details id=shelf-entry-langchain/>', 'shelf-entry-langchain', false],
        ['<details data-id=shelf-entry-langchain>', 'shelf-entry-langchain', false],
        ['<details id=shelf-entry-langchain class=x>', 'shelf-entry-langchain', true],
        ['<details id=shelf-entry-langchain>', 'shelf-entry-langchain', true],
        ['<details class=x id="shelf-entry-langchain">', 'shelf-entry-langchain', true],
        ["<details id='shelf-entry-a.b' class=x>", 'shelf-entry-a.b', true],
        ['<details id=shelf-entry-aXb>', 'shelf-entry-a.b', false],
      ]) {
        if (hasIdAttribute(html, id) !== want) {
          errors.push(
            `validate-build self-check: hasIdAttribute(${JSON.stringify(html)}, ${JSON.stringify(id)}) should be ${want}`,
          );
        }
      }

      const builtFileFor = (pathname) => {
        const relative = decodeURI(pathname).replace(/^\/+/, '').replace(/\/+$/, '');
        for (const candidate of [`${relative}.html`, `${relative}/index.html`, relative]) {
          const file = path.join(buildRoot, candidate);
          if (candidate && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
        }
        return null;
      };
      const unlinkedWorks = [];
      const misdirectedWorks = [];
      const deadWorks = [];
      let worksLinks = 0;
      for (const person of roster) {
        const start = appendix.indexOf(`<section class="person" id="${escapeHtml(person.id)}">`);
        const section =
          start >= 0 ? appendix.slice(start, appendix.indexOf('</section>', start)) : '';
        const line = section.match(/<p class="works">[\s\S]*?<\/p>/)?.[0] ?? '';
        const hrefs = [...line.matchAll(/href="([^"]+)"/g)].map((match) =>
          match[1].replaceAll('&amp;', '&'),
        );
        // The person's own order, duplicates collapsed, dead ids dropped —
        // what plugins/lib/relationships.js emits into people-works.json.
        const liveWorks = [...new Set(person.works ?? [])].filter((id) => rowsById.has(id));
        if (hrefs.length !== liveWorks.length) {
          unlinkedWorks.push(`${person.id} (${hrefs.length} links for ${liveWorks.length} works)`);
        }
        if (sectionPages) {
          liveWorks.forEach((id, index) => {
            const want = expectedHref(id);
            if (hrefs[index] !== undefined && hrefs[index] !== want) {
              misdirectedWorks.push(`${person.id}: works[${index}] ${id} links ${hrefs[index]}, expected ${want}`);
            }
          });
        }
        for (const href of hrefs) {
          worksLinks += 1;
          const url = new URL(href, 'https://hub.invalid');
          if (!url.pathname.startsWith(baseUrl)) {
            deadWorks.push(`${person.id}: ${href} (outside ${baseUrl})`);
            continue;
          }
          const file = builtFileFor(url.pathname.slice(baseUrl.length));
          const fragment = url.hash ? decodeURIComponent(url.hash.slice(1)) : '';
          if (!file) {
            deadWorks.push(`${person.id}: ${href} (no built page)`);
          } else if (fragment && !hasIdAttribute(fs.readFileSync(file, 'utf8'), fragment)) {
            deadWorks.push(`${person.id}: ${href} (no #${fragment} on that page)`);
          }
        }
      }
      if (unlinkedWorks.length > 0) {
        errors.push(
          `${appendixPath}: ${unlinkedWorks.length} sections do not link every live row their \`works\` names` +
            ` (e.g. ${unlinkedWorks.slice(0, 3).join('; ')})`,
        );
      }
      if (misdirectedWorks.length > 0) {
        errors.push(
          `${appendixPath}: ${misdirectedWorks.length} "On the Hub:" links go somewhere other than where plugins/lib/row-href.js sends that row` +
            ` (e.g. ${misdirectedWorks.slice(0, 3).join('; ')})`,
        );
      }
      if (deadWorks.length > 0) {
        errors.push(
          `${appendixPath}: ${deadWorks.length} "On the Hub:" links do not resolve to a built page and anchor` +
            ` (e.g. ${deadWorks.slice(0, 3).join('; ')})`,
        );
      }
      notes.push(`people/evidence: ${worksLinks} "On the Hub:" links checked against built pages`);
    }
    if (!/<h1(?:\s|>)/.test(appendix)) {
      errors.push(`${appendixPath}: the appendix must be a plain document with an <h1>`);
    }
    // The appendix carries no application code: no external script, and no
    // inline script beyond the one that replays the reader's stored theme
    // before first paint. Anything more and this stops being a plain document.
    const scripts = [...appendix.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    const nonTheme = scripts.filter(
      (match) => /\bsrc=/i.test(match[1]) || !/localStorage/.test(match[2]),
    );
    if (scripts.length > 1 || nonTheme.length > 0) {
      errors.push(
        `${appendixPath}: ${scripts.length} script tags — the appendix allows exactly one, inline, doing nothing but replaying localStorage.theme`,
      );
    }
    // Dark mode, both ways in. The @media block is what a reader with
    // scripting OFF gets (measured 2026-09-09: without it, body background was
    // rgb(255,255,255) under prefers-color-scheme: dark), and the :not() guard
    // is what lets a stored light choice still win. Checked here because the
    // appendix is static HTML the site's own theme machinery never touches.
    if (!/<meta name="color-scheme" content="light dark">/.test(appendix)) {
      errors.push(`${appendixPath}: no <meta name="color-scheme"> — the page cannot say it has a dark side`);
    }
    const darkBlock = appendix.match(
      /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/,
    );
    if (!darkBlock) {
      errors.push(
        `${appendixPath}: no @media (prefers-color-scheme: dark) block guarded :not([data-theme="light"]) — a reader leaving a dark /people lands on white`,
      );
    } else {
      // Not a shape check: the block must carry the SAME tokens the site's own
      // dark theme defines, read from the one file that defines them, so a
      // renamed or added token fails here instead of falling back silently to
      // its light value.
      const themeCss = fs
        .readFileSync(path.join(projectRoot, 'src', 'css', 'custom.css'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '');
      const wanted = (themeCss.match(/\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/)?.[1] ?? '')
        .split(';')
        .map((declaration) => declaration.trim())
        .filter((declaration) => declaration.startsWith('--'));
      const absent = wanted.filter((declaration) => !darkBlock[1].includes(declaration));
      if (wanted.length === 0 || absent.length > 0) {
        errors.push(
          `${appendixPath}: ${absent.length} of ${wanted.length} [data-theme=dark] tokens from src/css/custom.css are missing from the appendix's dark block` +
            ` (e.g. ${absent.slice(0, 3).join('; ')})`,
        );
      }
    }
    notes.push(
      `people/evidence: ${sectionIds.length} sections, ${sourceLinks} source links, ${(
        appendix.length / 1024
      ).toFixed(0)} KiB raw / ${(gzipSync(appendix).length / 1024).toFixed(0)} KiB gzip`,
    );
  }
  if (board) {
    // Every card's route to its evidence. Attribute quoting varies with the
    // HTML minifier, so accept either.
    const unlinked = roster.filter(
      (person) =>
        !new RegExp(
          `href=["']?${escapeRegExp(`${baseUrl}people/evidence/#${person.id}`)}["'\\s>]`,
        ).test(board),
    );
    if (unlinked.length > 0) {
      errors.push(
        `people.html: ${unlinked.length} of ${roster.length} cards do not link to their section of /people/evidence/` +
          ` (e.g. ${unlinked.slice(0, 3).map((person) => person.id).join(', ')})`,
      );
    }
    // And the compact card is really compact: none of the deferred markup
    // (evidence lists, "Similar:" rows, topic chips) may come back into the
    // server HTML for every person, which is how the page reached 614 KiB gzip.
    const deferredLeaks =
      countMatches(board, /class="?evidenceList_/g) +
      countMatches(board, /class="?related_/g) +
      countMatches(board, /class="?chips_/g);
    if (deferredLeaks > 0) {
      errors.push(
        `people.html: ${deferredLeaks} deferred card fragments (evidence list, Similar row, topic chips) are in the server HTML — those render only inside the OPEN card since 2026-09-09`,
      );
    }
    // And the other direction: the compact card must still SAY something.
    //
    // The comment at the top of this block has named the contract as "name,
    // role, publishes, links" since 2026-09-09, and until 2026-09-11 nothing
    // here checked the third of those. On 2026-09-10 `publishes` was split into
    // a deferred chunk for a measured 42% of this page's gzip, and `npm run
    // check` went green FOURTEEN times over a page whose cards no longer said
    // what anyone publishes. Two browser specs were holding that contract, and
    // `npm run check` does not run the browser suite — the deploy does, which
    // is where it finally failed.
    //
    // So the server-rendered half of the contract is asserted here, in the gate
    // people actually run, against the same data the cards are built from. The
    // browser specs keep the behavioural half. A sample rather than all 998
    // because this is a substring scan over a 1.6 MB document; every 97th
    // person is the same stride tests/e2e/no-javascript.spec.ts walks.
    const sampled = roster.filter((_, index) => index % 97 === 0);
    // Compared as text, not as escaped HTML: the minifier writes a bare `&`
    // where it is unambiguous, so `Q&A` in a sentence is not `Q&amp;A` in the
    // file (2026-09-24, two sampled cards that did carry their sentence).
    const boardText = decodeHtmlText(board);
    const silent = sampled.filter((person) => {
      // The cards print our own evidence dates in day words (datesInProse).
      const prose = datesInProse(String(person.publishes ?? '')).slice(0, 60);
      return prose.length === 0 || !boardText.includes(prose);
    });
    if (silent.length > 0) {
      errors.push(
        `people.html: ${silent.length} of ${sampled.length} sampled cards do not carry their` +
          ` \`publishes\` sentence in the server HTML, so a reader without JavaScript is told who` +
          ` someone is and not what they publish (e.g. ${silent
            .slice(0, 3)
            .map((person) => person.id)
            .join(', ')})`,
      );
    }
  }
}

if (sweptPages < MINIMUM_SWEPT_PAGES) {
  errors.push(
    `build/: swept only ${sweptPages} non-redirect pages, expected at least ${MINIMUM_SWEPT_PAGES} — build the whole site before validating`,
  );
}

const sitemapFile = path.join(buildRoot, 'sitemap.xml');
if (!fs.existsSync(sitemapFile)) {
  errors.push('sitemap.xml: expected production sitemap is missing');
} else {
  const sitemapUrls = countMatches(
    fs.readFileSync(sitemapFile, 'utf8'),
    /<url>/g,
  );
  // Raised 2026-08-05 (486 -> 487) for the net sitemap effect of the eight
  // independently verified canonical opportunity pages added by the global
  // audit. The documentation/surface ratchet in validate-governance carries
  // the full necessity argument; this matching route ceiling remains exact.
  // Raised 2026-08-10 (487 -> 499) for the first twelve independently
  // verified country-sweep application routes. validate-governance and the
  // click-distance ceiling carry the full necessity argument; this matching
  // sitemap ceiling remains exact and buys no headroom for later proposals.
  // Raised 2026-08-10 (499 -> 508) for C014's exact nine-page net
  // publication effect. The governance and click-distance ratchets carry the
  // necessity argument; this matching ceiling buys no route headroom.
  // Raised 2026-08-14 (508 -> 509) for exactly one page:
  // opportunities/cloud-compute/public-national-computing.md. The necessity
  // argument is that this shelf documented only commercial free tiers, every
  // one of which ends in a bill, while national supercomputing centres give
  // academic users compute at no charge because public money built them —
  // the largest allocation a reader without a credit card can reach. The page
  // states its own limit as plainly as its benefit: most centres require an
  // institutional affiliation, so it routes unaffiliated readers back to the
  // notebook entries rather than wasting their time. Exact net effect, one
  // route; this ceiling buys no headroom for later proposals.
  // Raised 2026-08-17 (509 -> 510) for exactly one page:
  // handbook/practice/reading-a-model-license.md. The necessity argument is
  // that the catalogue sends readers to weights they can download today whose
  // terms forbid the thing they are most likely to do: EXAONE is research and
  // education only, Llama 4 withholds multimodal rights from EU-domiciled
  // readers in a USE_POLICY separate from its LICENSE, HyperCLOVA X SEED caps
  // commercial use at 10M MAU and requires a "Powered by" string, Falcon 180B
  // forbids hosting use, and OpenCoder's grant is revocable. Before this page,
  // a grep of all 437 doc pages for "model card", "OpenRAIL", "Community
  // License" or "acceptable use policy" returned one hit, in an unrelated API
  // entry, and the existing licensing chapter covers source code only. The
  // shortlist handed beginners a pull command with a one-word License column
  // and nowhere to learn what those words forbid. Exact net effect, one route;
  // this ceiling buys no headroom for later proposals.
  // Raised 2026-08-19 (510 -> 517) for exactly seven routes: /made-by and
  // /made-by/{openai,google,microsoft,github,anthropic-and-claude,hugging-face}.
  // These are generated organisation pages over the committed entity registry.
  // Exact net effect, seven routes; this ceiling buys no headroom for later
  // entities.
  // Raised 2026-08-20 (517 -> 521) for exactly four routes: the eligibility
  // routes index plus women-and-girls, disability, and
  // refugees-and-displaced. These are curated coverage lists over already
  // verified catalogue entries, not new programmes. Exact net effect, four
  // routes; this ceiling buys no headroom for later proposals.
  // Raised 2026-08-20 (521 -> 532) for exactly eleven routes:
  // /made-by/{jetbrains,vercel,aws,mongodb,mistral-ai,cloudflare,cursor,
  // cohere,nvidia,ollama,gitlab}. These are generated organisation pages
  // over the committed entity registry. Exact net effect, eleven routes;
  // this ceiling buys no headroom for later entities.
  // Raised 2026-08-20 (532 -> 533) for exactly one route:
  // opportunities/eligibility-routes/lgbtq.md. The catalogue now holds nine
  // verified LGBTQ+ entries, which meets the eight-entry threshold for a
  // standalone coverage page over already verified catalogue entries, not
  // new programmes. Exact net effect, one route; this ceiling buys no
  // headroom for later proposals.
  // Raised 2026-08-20 (533 -> 534) for exactly one route:
  // tools/mcp-servers. Nine server and registry cards sat on five-plus
  // shelves with no beginner-facing chooser, while the connect-a-tool
  // tutorial scopes live-server wiring out. Exact net effect, one route;
  // this ceiling buys no headroom for later proposals.
  // Raised 2026-08-20 (534 -> 535) for exactly one route:
  // opportunities/educators.md. Teachers and club leaders had catalogue
  // entries but no addressed surface: teach-with-this-site had zero
  // catalogue links, and the student pages answer only what student
  // status unlocks. The catalogue holds 35 verified entries whose
  // published eligibility gates on educator status — more than four
  // times the eight-entry threshold for a standalone coverage page over
  // already verified catalogue entries, not new programmes. Exact net
  // effect, one route; this ceiling buys no headroom for later proposals.
  // Raised 2026-08-20 (535 -> 536) for exactly one route:
  // learn/collections/listening-only.md. Learners who can only listen
  // (commute, screen fatigue, low bandwidth) had podcasts buried in the
  // 53-entry video-podcasts shelf, and "ears-only" is a judgment no
  // field stores. This is a coverage collection over already verified
  // catalogue entries, not a shelf split. Exact net effect, one route;
  // this ceiling buys no headroom for later proposals.
  // Raised 2026-08-22 (536 -> 537) for exactly one route:
  // opportunities/fellowships-mentorships/mats-program.md. This is a hub page
  // over an entry the catalogue already held, not a new programme — the
  // map-only row became a hub row, so the net effect is one documentation
  // surface. It earns one because the directory row could not carry what the
  // re-read found: MATS publishes TWO deadlines two days apart (the Winter
  // 2027 final deadline of 6 September and the Neel Nanda stream's separate
  // 4 September), and the previous record said "the in-person Berkeley
  // research phase" when the programme runs "in Berkeley, CA and London, UK,
  // with remote options also available". A reader who cannot relocate to
  // California was being turned away by our own summary. Exact net effect,
  // one route; this ceiling buys no headroom for later proposals.
  // Raised 2026-08-29 (537 -> 539) for exactly two routes:
  // opportunities/credits/index.md and opportunities/memberships/index.md.
  // Neither adds a programme. Both are section pages for shelves the catalogue
  // ALREADY held and had nowhere to put: startup-research-credits (74 entries)
  // and developer-memberships (66) were being rendered on the Opportunities
  // pillar landing page, which meant the landing page opened with 140 cards
  // before it had said what any of them were, and the two shelves had no page
  // that could explain the thing that actually decides eligibility — that a
  // credit expires against a bill and a membership does not. Giving them the
  // same treatment as the other eight opportunity shelves is what let the
  // landing page become a chooser. Exact net effect, two routes; this ceiling
  // buys no headroom for later proposals.
  // Raised 2026-08-31 (539 -> 541) for exactly two routes, both editorial
  // collections over catalogue data the site already holds and neither of which
  // keeps a list of its own:
  // learn/collections/models-in-your-language.md joins the 27 national and
  // regional model families on the models shelf to the 11 public and academic
  // APIs that serve them — two shelves in two different pillars, so no page
  // could reach both, and the language dimension existed on Resources but
  // nowhere on Tools.
  // opportunities/who-pays-for-a-postgraduate-degree.md joins the 21
  // study-scholarship entries to the 21 academic-fellowship entries. They sit
  // under two different words on two shelves, so a reader looking for a funded
  // postgraduate place met one half or the other, never both.
  // Exact net effect, two routes; this ceiling buys no headroom for later
  // proposals.
  // 541 -> 542 on 2026-09-02: /people, the directory of people worth
  // following. One route, and the only one this feature adds — the directory
  // is a single page over data/people.json rather than a page per person, so
  // adding the hundredth person will not move this number.
  // 542 -> 543 on 2026-09-07: /learning, the learning map. One route, and the
  // only one this feature adds — like /people it is a single page over a
  // build-time projection (learning-index.json) rather than a page per
  // resource, so the 1,496th course did not move this number and the 1,600th
  // will not either. It is a VIEW, not a catalogue: every row is a projection
  // of a row in data/landscape-source/resources/, so nothing here can go stale
  // independently of the shelf pages. It earns the route by answering a
  // question none of the twelve shelf pages can: "free, newcomer level, in
  // Spanish" is sixteen resources spread over seven shelves, which today costs
  // seven page visits, the same three values typed into seven filter bars, and
  // produces nothing a reader can link to. scripts/test-learning-filter.mjs
  // asserts that query still crosses at least four shelves, so if the answer
  // ever collapses onto one shelf this route has stopped earning its place.
  // Exact net effect, one route; this ceiling buys no headroom for later
  // proposals.
  // No saved web page may be committed at the repository root.
  //
  // Twice now a research agent has downloaded a provider's page into the
  // working directory instead of a temp dir, and `git add -A` carried it into
  // a commit: sp.html (20 KB, an English course page, shipped in "Grow the
  // people landscape to 211") and yj.html (49 KB, a Korean page, shipped in
  // "Cross-link the three maps"). Neither is referenced by anything; both were
  // served as dead weight at the site root. The site's own HTML is generated
  // into build/, so a tracked .html beside package.json is always an accident.
  {
    const rootFiles = fs.readdirSync(projectRoot, {withFileTypes: true});
    const strays = rootFiles
      .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
      .map((entry) => entry.name);
    for (const stray of strays) {
      errors.push(
        `${stray}: a saved web page is committed at the repository root — this is an agent or download artifact, not site content`,
      );
    }
  }

  // 543 -> 542 on 2026-09-07: /search left the sitemap. It is an internal
  // search-results route with no content of its own, it carries
  // `noindex, follow`, and a sitemap should not advertise a page that asks
  // crawlers to skip it. Lowered rather than left as headroom, because this
  // ceiling has never bought headroom for a later proposal and should not
  // start now.
  //
  // 542 -> 543 later the same day: docs/learn/use-coding-agents-safely.md.
  // The ceiling did its job — it made this an argued addition rather than a
  // quiet one. The argument: 167 resource entries carry the
  // `ai-safety-security` topic and no page ordered any of them, so the hub
  // held the material to teach somebody to run an agent safely and no route
  // through it. The page adds no inventory; every rung is a link to something
  // already here, and it says out loud what it leaves out.
  //
  // 543 -> 547 on 2026-09-24: docs/tools/ai-stack/{models, building-blocks,
  // train-and-adapt, write-and-run-code}. The argument: the technical
  // inventory mounted 16 shelves (376 rows, ~385 KB gzip) on one page in no
  // build order, so a reader who needed one layer downloaded all of them and
  // a first-time builder got no order at all. It is now a light overview that
  // says which layer a feature needs and when; the shelves moved, whole and
  // unduplicated, to four pages in build order (the Tools groups on
  // /landscape), each mounting only its own layer. No inventory was added.
  //
  // 547 -> 548 the same day, measured against the live sitemap (541 URLs):
  // +14 -7. Seven are the bootcamp entry pages moving from free-training/ to
  // bootcamps/ (redirected, not added). The other seven are overviews, each
  // the guide a shelf lacked: the four layer pages above, docs/tools/
  // accessible-input and docs/tools/codebase (both shelves had been parked
  // at the end of an unrelated layer page), and docs/opportunities/bootcamps
  // (86 bootcamp and apprenticeship rows had sat inside free training).
  //
  // 2026-09-29: the ceiling is now SITEMAP_BASE_CEILING, every route outside
  // /explore and argued as above, PLUS exactly the routes the explore-pages
  // plugin registered in this build. Seven /explore prototypes are built on
  // parallel branches, and each raising this one number was a guaranteed
  // merge conflict with nothing to decide in it. So each view argues its own
  // count, dated and with its reason, in its own file
  // (plugins/explore-views/<id>.js `sitemap`); planRoutes refuses a view
  // whose routes differ from the count it argued; the plugin records what it
  // registered in .docusaurus/explore-pages/default/routes-manifest.json; and
  // sitemapExploreProblems below requires the sitemap's /explore URLs to be
  // exactly those routes. Nothing else gains headroom: a URL outside /explore
  // still counts against 548, and a stray page under /explore (a
  // src/pages/explore file, a stale build) fails instead of riding in on the
  // views' allowance. With no view built this is exactly the old gate: 548,
  // and no /explore URL at all.
  //
  // 548 -> 549 on 2026-10-17: blog/2026-10-17-free-ai-coding-october.md, the
  // first Updates post since 4 August. The argument: the feed exists to record
  // access changes while they are fresh, and between mid-September and
  // mid-October free plans shrank (Gemini, v0) and new free routes opened
  // (Junie Lite, Qoder, Beam on Ollama Cloud) with nothing on the site saying
  // so. Every claim was re-read on the provider's own page by an independent
  // fact-checker. It adds one URL and no inventory.
  // 549 -> 551 on 2026-10-18: exactly two routes for personal-bot coverage:
  // docs/tools/personal-assistants compares persistent app/browser assistants
  // and mounts their complete shelf; docs/tutorials/projects/
  // give-a-personal-bot-a-checkable-task teaches a bounded handoff with a
  // source packet and a no-account review exercise. Product cards add no
  // routes of their own. No headroom for later pages is included.
  // 551 -> 536 on 2026-11-20: the Updates feed was removed, and with it the
  // 15 sitemap URLs the blog plugin emitted (the list, six posts, the
  // archive, the authors page, the tags index and five tag pages; counted in
  // the last built sitemap). Each address forwards (data/redirects.json). The
  // ceiling follows the count down: the freed slots are not banked.
  const SITEMAP_BASE_CEILING = 536;
  const sitemapPaths = [...fs.readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    const pathname = new URL(match[1]).pathname;
    const siteBase = '/ai-coding-for-all';
    return pathname.startsWith(siteBase) ? pathname.slice(siteBase.length) || '/' : pathname;
  });
  const explorePages = require('../plugins/explore-pages.js');
  const manifestFile = path.join(projectRoot, '.docusaurus', 'explore-pages', 'default', explorePages.ROUTES_MANIFEST);
  const exploreSitemap = explorePages.sitemapExploreProblems({
    views: explorePages.VIEWS,
    manifest: fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : null,
    sitemapPaths,
  });
  for (const problem of exploreSitemap.problems) errors.push(`sitemap.xml: ${problem}`);
  // 2026-10-17: /closing-soon and /new, the catalogue's dates as two lists,
  // registered by plugins/time-pages.js the way explore-pages registers its
  // views — each route argues its place there (ROUTES: `since` and `reason`),
  // the plugin records what it registered in
  // .docusaurus/time-pages/default/routes-manifest.json, and the ceiling rises
  // by exactly the routes that are both declared and in the sitemap. Neither
  // page adds inventory: both are projections of rows the map already holds.
  const timePages = require('../plugins/time-pages.js');
  const timeManifestFile = path.join(projectRoot, '.docusaurus', 'time-pages', 'default', timePages.ROUTES_MANIFEST);
  const timeSitemap = timePages.sitemapTimeProblems({
    manifest: fs.existsSync(timeManifestFile) ? JSON.parse(fs.readFileSync(timeManifestFile, 'utf8')) : null,
    sitemapPaths,
  });
  for (const problem of timeSitemap.problems) errors.push(`sitemap.xml: ${problem}`);
  // 2026-10-30: /opportunity-navigator/for/<group>, one page per "Who are you?"
  // answer, registered by plugins/opportunity-pages.js the way time-pages
  // registers /closing-soon and /new: each route argues its place there
  // (ROUTES: `since` and `reason`), the plugin records what it registered in
  // .docusaurus/opportunity-pages/default/routes-manifest.json, and the
  // ceiling rises by exactly the routes declared, registered and in the
  // sitemap. No inventory is added: each page is a projection of rows the map
  // already holds.
  const opportunityPages = require('../plugins/opportunity-pages.js');
  const opportunityManifestFile = path.join(projectRoot, '.docusaurus', 'opportunity-pages', 'default', opportunityPages.ROUTES_MANIFEST);
  const opportunitySitemap = opportunityPages.sitemapOpportunityProblems({
    manifest: fs.existsSync(opportunityManifestFile) ? JSON.parse(fs.readFileSync(opportunityManifestFile, 'utf8')) : null,
    sitemapPaths,
  });
  for (const problem of opportunitySitemap.problems) errors.push(`sitemap.xml: ${problem}`);
  const SITEMAP_ROUTE_CEILING =
    SITEMAP_BASE_CEILING + exploreSitemap.exploreRoutes.length + timeSitemap.routes.length +
    opportunitySitemap.routes.length;
  const ceilingWords =
    `${SITEMAP_BASE_CEILING} + ${exploreSitemap.exploreRoutes.length} registered /explore routes` +
    ` + ${timeSitemap.routes.length} registered time-pages routes` +
    ` + ${opportunitySitemap.routes.length} registered opportunity-pages routes`;
  if (sitemapUrls > SITEMAP_ROUTE_CEILING) {
    errors.push(
      `sitemap.xml: ${sitemapUrls} learner URLs exceed the ${SITEMAP_ROUTE_CEILING}-route ceiling (${ceilingWords})`,
    );
  } else {
    notes.push(`sitemap contains ${sitemapUrls}/${SITEMAP_ROUTE_CEILING} learner URLs (${ceilingWords})`);
  }
}

const customCssFile = path.join(projectRoot, 'src/css/custom.css');
if (fs.existsSync(customCssFile)) {
  const customCss = fs.readFileSync(customCssFile, 'utf8');
  for (const [pattern, message] of [
    [/:focus-visible/, 'visible :focus-visible styling is missing'],
    [
      /prefers-reduced-motion:\s*reduce/,
      'reduced-motion behavior is missing',
    ],
    [
      /\.markdown[\s\S]{0,200}a[\s\S]{0,200}text-decoration/,
      'content-link underlining is missing',
    ],
    [
      /\.hash-link:focus-visible[\s\S]{0,160}opacity:\s*1[\s\S]{0,100}transition:\s*none/,
      'heading permalinks do not become immediately visible on keyboard focus',
    ],
    [
      /\.navbar__search\s+kbd[\s\S]{0,120}color:\s*var\(--ifm-font-color-base\)/,
      'local-search keyboard shortcut contrast override is missing',
    ],
    [
      /\.navbar__toggle[\s\S]{0,240}min-width:\s*44px[\s\S]{0,120}min-height:\s*44px/,
      '44-by-44-pixel primary mobile navigation controls are missing',
    ],
  ]) {
    if (!pattern.test(customCss)) {
      errors.push(`src/css/custom.css: ${message}`);
    }
  }
}

expect(
  'index.html',
  'homepage does not present search, the catalogue index, the guided default and the situation doors',
  (source) => {
    const main = mainOf(source);
    return (
      main.includes('/docs/start-here/paths/the-full-path') &&
      /<form[^>]*role="?search/.test(main) &&
      main.includes('Browse the catalogue') &&
      main.includes('New here? Start from where you are') &&
      main.includes('/landscape') &&
      main.includes('/docs/tools') &&
      main.includes('/docs/tutorials') &&
      main.includes('/opportunity-navigator') &&
      main.includes('/learning') &&
      main.includes('/people') &&
      main.includes('/docs/start-here/how-we-verify') &&
      !source.includes('id=guided-road')
    );
  },
);

const searchPagePath = fs.existsSync(path.join(buildRoot, 'search.html'))
  ? 'search.html'
  : 'search/index.html';
expect(
  searchPagePath,
  // The filter by kind replaced the docs-section select (2026-11-11): its
  // visible group label and the six filters are server-rendered.
  'search page is missing its visible query label, its kind filters or its polite result status',
  (source) =>
    /<label(?:\s|>)/.test(source) &&
    /data-search-filters/.test(source) &&
    ['all', 'tools', 'learning', 'opportunities', 'people', 'guides'].every((kind) => new RegExp(`data-search-filter=(?:"${kind}"|${kind})[\\s>]`).test(source)) &&
    /aria-live=(?:"polite"|polite)/.test(source),
);

// Since 2026-09-23 /materials is a tag browser whose header sends readers to
// the three maps for everything it does not hold.
expect(
  'materials.html',
  'the tag browser must point readers at the three maps for everything it does not hold',
  (source) => {
    const main = mainOf(source);
    return (
      main.includes('/landscape') &&
      main.includes('/learning') &&
      main.includes('/people') &&
      main.includes('Browse by who made it')
    );
  },
);

// NAME LANGUAGE reaches the reader (2026-11-01). A row records the language
// its name is written in (`nameLanguage`, data/landscape-source) when
// src/lib/nameLanguage.ts cannot settle it from the script or the domain, and
// plugins/materials-index.js hands those to EntryName by row id
// (name-languages.json). Until this date they were an EXPLICIT map of row ids
// in that file. Every recorded one must mark its row's name on the
// server-rendered map, so a field that stops reaching EntryName fails here
// instead of leaving a screen reader to read 算法 with English phonetics.
{
  const landscapeSource = fs.existsSync(path.join(buildRoot, 'landscape/index.html'))
    ? read('landscape/index.html')
    : read('landscape.html');
  const recorded = [];
  for (const category of JSON.parse(fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8')).categories) {
    for (const shelf of category.subcategories) {
      for (const item of shelf.items) if (item.kind === 'map-only' && item.nameLanguage) recorded.push(item);
    }
  }
  const unmarked = [];
  for (const item of landscapeSource ? recorded : []) {
    const tile = new RegExp(`\\sid=["']?landscape-entry-${item.id}["'\\s>]`).exec(landscapeSource);
    const summary = tile ? landscapeSource.slice(tile.index, landscapeSource.indexOf('</summary>', tile.index)) : '';
    if (!new RegExp(`<span lang=["']?${item.nameLanguage}["']?>`).test(summary)) unmarked.push(`${item.id} (${item.nameLanguage})`);
  }
  if (unmarked.length > 0) {
    errors.push(
      `landscape: ${unmarked.length} row(s) record a nameLanguage that does not mark their name on the map: ${unmarked.join(', ')} — check that plugins/materials-index.js writes name-languages.json and src/components/EntryName reads it`,
    );
  }
  notes.push(`name language: ${recorded.length} recorded, ${recorded.length - unmarked.length} marked on the map`);
}

// The landscape is the canonical field map, not a second site index. Every
// live row in data/landscape.json must survive data -> plugin -> server HTML;
// unrelated handbook/tutorial pages must not be appended merely because they
// exist elsewhere in the repo. Counting from the data file keeps this true as
// discovery grows the map.
{
  const landscapeSource = fs.existsSync(path.join(buildRoot, 'landscape/index.html'))
    ? read('landscape/index.html')
    : read('landscape.html');
  if (landscapeSource) {
    const gzipBytes = gzipSync(Buffer.from(landscapeSource)).length;
    const elementCount = countMatches(landscapeSource, /<[a-z][^>]*>/gi);
    notes.push(
      `landscape HTML is ${(gzipBytes / 1024).toFixed(0)} KiB gzip with ${elementCount.toLocaleString('en-US')} elements`,
    );
    if (gzipBytes > LANDSCAPE_HTML_GZIP_ADVISORY_THRESHOLD) {
      advisories.push(
        `landscape HTML is ${(gzipBytes / 1024).toFixed(0)} KiB gzip, above the ${(
          LANDSCAPE_HTML_GZIP_ADVISORY_THRESHOLD / 1024
        ).toFixed(0)} KiB advisory reference`,
      );
    }
    if (elementCount > LANDSCAPE_ELEMENT_ADVISORY_THRESHOLD) {
      // Most of these nodes are the closed cards inside the tiles, and they
      // are the no-JavaScript catalogue. Measured 2026-08-19: 3.0 nodes per
      // entry for the visible tile and 20.3 for the card behind it, 82% of the
      // page. This message quoted that 82% until 2026-10-17, through two
      // changes that made it false: since 2026-09-08 a deferred card
      // serializes a compact body, and since 2026-10-17 only its purpose,
      // facts, Open and Evidence, and what its face cannot print (6.2
      // elements on average; the 330 full cards are 29.0). Measured then,
      // cards were 57.5% of the page's elements: 39.4% the 3,383 compact
      // ones, 18.1% the full ones. So the share is counted here
      // instead of quoted. Rendering the WHOLE card on demand is what
      // landscape2 does, and it is what makes their evidence invisible without
      // JavaScript. Same study, section 6.
      const cardElements = [
        ...landscapeSource.matchAll(
          /<details\b[^>]*\bdata-landscape-id=[^>]*>[\s\S]*?<\/summary>([\s\S]*?)<\/details>/g,
        ),
      ].reduce((sum, match) => sum + countMatches(match[1], /<[a-z][^>]*>/gi), 0);
      advisories.push(
        `landscape HTML has ${elementCount} elements, above the ${LANDSCAPE_ELEMENT_ADVISORY_THRESHOLD} advisory reference — ${((100 * cardElements) / elementCount).toFixed(0)}% are the cards inside the tiles, the no-JS catalogue; see the per-entry budget in tests/e2e/landscape-filters.spec.ts`,
      );
    }
    const landscapeData = JSON.parse(
      fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
    );
    const panelTags = [
      ...landscapeSource.matchAll(
        /<details\b[^>]*\bdata-landscape-panel=(?:"[^"]+"|'[^']+'|[^\s>]+)[^>]*>/g,
      ),
    ].map((match) => match[0]);
    if (
      panelTags.length !== landscapeData.categories.length ||
      panelTags.some((tag) => /\sopen(?:\s|=|>)/.test(tag))
    ) {
      errors.push(
        `landscape: expected ${landscapeData.categories.length} mobile-ready collapsed SSR pillar panels, found ${panelTags.length} (${panelTags.filter((tag) => /\sopen(?:\s|=|>)/.test(tag)).length} open)`,
      );
    }
    const panelSummaryTags = [
      ...landscapeSource.matchAll(/<summary\b[^>]*>/g),
    ].filter((match) =>
      (htmlAttribute(match[0], 'class') ?? '')
        .split(/\s+/)
        .some((name) => name.startsWith('panelSummary_')),
    );
    const panelBodyTags = [
      ...landscapeSource.matchAll(/<(?:div|section)\b[^>]*>/g),
    ].filter((match) =>
      (htmlAttribute(match[0], 'class') ?? '')
        .split(/\s+/)
        .some((name) => name.startsWith('panelBody_')),
    );
    if (
      panelSummaryTags.length !== landscapeData.categories.length ||
      panelBodyTags.length !== landscapeData.categories.length
    ) {
      errors.push(
        `landscape: every collapsed pillar must retain a native no-JS summary and its server-rendered body (summaries ${panelSummaryTags.length}, bodies ${panelBodyTags.length})`,
      );
    }

    // Closed <details> content is hidden in the browser's internal
    // ::details-content box. A display rule on the children cannot expose it.
    // The desktop contract therefore has two independently useful paths:
    // modern browsers override that box and paint the full SSR map, while
    // older browsers retain the native summary as an operable fallback.
    const css = builtCssSource();
    const detailsClass = htmlAttribute(panelTags[0] ?? '', 'class')
      ?.split(/\s+/)
      .find((name) => name.startsWith('panelDetails_'));
    const summaryClass = htmlAttribute(panelSummaryTags[0]?.[0] ?? '', 'class')
      ?.split(/\s+/)
      .find((name) => name.startsWith('panelSummary_'));
    // The 768px block that styles THIS page's details, not merely the first
    // 768px block in the bundle: any stylesheet may open one, and on
    // 2026-10-17 the search page's and the 404's did, sorting ahead of this
    // page's and failing a map that had not changed. With no such block the
    // match is null and the contract fails, as it did before.
    const desktopMediaMatch =
      [...css.matchAll(/@media\s*\((?:width>=768px|min-width:\s*768px)\)/g)].find(
        (match) =>
          detailsClass !== undefined &&
          (cssBlockContents(css, match.index) ?? '').includes(`.${detailsClass}`),
      ) ?? null;
    const desktopBlock = desktopMediaMatch
      ? cssBlockContents(css, desktopMediaMatch.index)
      : null;
    const supportsIndex = desktopBlock?.indexOf(
      '@supports selector(details::details-content)',
    ) ?? -1;
    const supportsBlock =
      desktopBlock !== null && supportsIndex >= 0
        ? cssBlockContents(desktopBlock, supportsIndex)
        : null;
    const compatibilitySummaryVisible =
      summaryClass !== undefined &&
      new RegExp(
        `\\.${escapeRegExp(summaryClass)}\\{[^}]*display:flex`,
      ).test(css.slice(0, desktopMediaMatch?.index ?? css.length));
    const modernDesktopContentVisible =
      detailsClass !== undefined &&
      supportsBlock !== null &&
      new RegExp(
        `\\.${escapeRegExp(detailsClass)}:not\\(\\[open\\]\\)::details-content\\{[^}]*content-visibility:visible`,
      ).test(supportsBlock) &&
      new RegExp(
        `\\.${escapeRegExp(detailsClass)}:not\\(\\[open\\]\\)::details-content\\{[^}]*height:auto`,
      ).test(supportsBlock) &&
      new RegExp(
        `\\.${escapeRegExp(detailsClass)}:not\\(\\[open\\]\\)::details-content\\{[^}]*overflow:visible`,
      ).test(supportsBlock);
    const modernDesktopSummaryHidden =
      detailsClass !== undefined &&
      summaryClass !== undefined &&
      supportsBlock !== null &&
      new RegExp(
        `\\.${escapeRegExp(detailsClass)}>\\.${escapeRegExp(summaryClass)}\\{[^}]*display:none`,
      ).test(supportsBlock);
    if (
      !compatibilitySummaryVisible ||
      !modernDesktopContentVisible ||
      !modernDesktopSummaryHidden
    ) {
      errors.push(
        'landscape: no-JS pillars must paint their closed contents on modern desktop browsers (content-visibility + height + overflow on ::details-content) and retain a visible native summary as the unsupported-browser fallback',
      );
    }
    const jumpNav = landscapeSource.match(
      /<nav\b[^>]*aria-label=(?:"Map sections"|'Map sections')[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1];
    const jumpTargets = jumpNav
      ? [
          ...jumpNav.matchAll(
            /href=(?:"#([^"]+)"|'#([^']+)'|#([^\s>]+))/g,
          ),
        ].map(
          (match) => match[1] ?? match[2] ?? match[3],
        )
      : [];
    if (
      jumpTargets.length !== landscapeData.categories.length ||
      jumpTargets.some(
        (target) =>
          !new RegExp(
            `\\sid=(?:"${escapeRegExp(target)}"|'${escapeRegExp(target)}'|${escapeRegExp(target)}(?=[\\s>]))`,
          ).test(landscapeSource),
      )
    ) {
      errors.push(
        `landscape: jump navigation must contain one live target per rendered pillar (found ${jumpTargets.length})`,
      );
    }
    const text = decodeHtmlText(landscapeSource);
    const liveItems = [];
    const mapOnly = [];
    const primarySourceById = new Map();
    // A hub row's `homepage:` (the product, when its `source:` is a help
    // article about it): the card lists it as "Official site", as a
    // map-only row's homepage is.
    const homepageById = new Map();
    const claimSourcesById = new Map();
    for (const category of landscapeData.categories) {
      if (
        !text.includes(category.label) ||
        !text.includes(category.description)
      ) {
        errors.push(
          `landscape: pillar '${category.key}' label or description is not server-rendered`,
        );
      }
      for (const group of category.groups) {
        if (!text.includes(group.label) || !text.includes(group.description)) {
          errors.push(
            `landscape: organising group '${category.key}/${group.key}' label or description is not server-rendered`,
          );
        }
      }
      for (const sub of category.subcategories) {
        if (!text.includes(sub.label)) {
          errors.push(
            `landscape: shelf '${category.key}/${sub.key}' is not server-rendered`,
          );
        }
        for (const item of sub.items) {
          if (item.status === 'retired') {
            continue;
          }
          liveItems.push(item);
          if (item.kind === 'map-only') {
            mapOnly.push(item);
          }
        }
      }
    }
    // Where each entry's card lives, and the HTML of those pages. The map
    // carries every entry, and a map-only entry ALSO has a card on its shelf's
    // section page, where its evidence body lives. Every contract below asks
    // the same question it always did — is the card, its typed
    // sources, its cost row and its dates server-rendered — against whichever
    // page actually carries it.
    const sectionPagesFile = path.join(
      projectRoot, '.docusaurus', 'materials-index', 'default', 'shelf-section-pages.json',
    );
    const sectionPageForShelf = fs.existsSync(sectionPagesFile)
      ? JSON.parse(fs.readFileSync(sectionPagesFile, 'utf8'))
      : {};
    const shelfKeyById = new Map();
    for (const category of landscapeData.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          shelfKeyById.set(item.id || item.permalink?.split('/').pop(), sub.key);
        }
      }
    }
    // EVERY SHELF IS MOUNTED (2026-09-24). A shelf that no docs page renders
    // with <ShelfLandscape> loses its evidence page, its /learning permalink
    // and every #shelf-entry address, and nothing said so: row-href falls back
    // to /landscape?q=, the learning projection to a null permalink. All 53
    // were mounted when this was added; this binds the next one.
    for (const category of landscapeData.categories) {
      for (const sub of category.subcategories) {
        if (!sectionPageForShelf[sub.key]) {
          errors.push(
            `shelf '${category.key}/${sub.key}' is mounted by no docs page — import shelf-${sub.key}.json in its section page and render it in <ShelfLandscape data={…}/> (without initialTopic), or its rows have no evidence page and no #shelf-entry address`,
          );
        }
      }
    }
    // ROW HOMES (2026-09-24). row-homes.json is what forwards an old
    // <page>#shelf-entry-<id> to the page that mounts the row's shelf now, so
    // it must agree with shelf-section-pages.json row for row: a row missing
    // from it cannot be forwarded, and a row filed under the wrong page would
    // be sent somewhere its anchor is not.
    {
      const rowHomesFile = path.join(
        projectRoot, '.docusaurus', 'materials-index', 'default', 'row-homes.json',
      );
      if (!fs.existsSync(rowHomesFile)) {
        errors.push(
          '.docusaurus/materials-index/default/row-homes.json is missing — plugins/materials-index.js emits it for the #shelf-entry forward; run `npm run build`',
        );
      } else {
        const homeOf = new Map();
        for (const [home, ids] of Object.entries(JSON.parse(fs.readFileSync(rowHomesFile, 'utf8')))) {
          for (const id of ids) {
            if (homeOf.has(id)) {
              errors.push(`row-homes.json: '${id}' is filed under ${homeOf.get(id)} and ${home} — a row has one home`);
            }
            homeOf.set(id, home);
          }
        }
        let rowsHomed = 0;
        for (const category of landscapeData.categories) {
          for (const sub of category.subcategories) {
            const expected = sectionPageForShelf[sub.key];
            if (!expected) continue;
            for (const item of sub.items) {
              if (item.status === 'retired') continue;
              const id = item.id || item.permalink?.split('/').pop();
              rowsHomed += 1;
              if (homeOf.get(id) !== expected) {
                errors.push(
                  `row-homes.json: '${id}' (${category.key}/${sub.key}) is filed under ${homeOf.get(id) ?? 'no page'}, but its shelf is mounted by ${expected}`,
                );
              }
            }
          }
        }
        notes.push(`row homes: ${rowsHomed} rows filed under ${new Set(homeOf.values()).size} section pages`);
      }
    }
    const sectionHtmlCache = new Map();
    const sectionHtmlFor = (shelfKey) => {
      const permalink = sectionPageForShelf[shelfKey];
      if (!permalink) return '';
      if (sectionHtmlCache.has(permalink)) return sectionHtmlCache.get(permalink);
      const rel = permalink.replace(/^\//, '');
      const found = [
        path.join(buildRoot, `${rel}.html`),
        path.join(buildRoot, rel, 'index.html'),
      ].find((candidate) => fs.existsSync(candidate));
      const html = found ? fs.readFileSync(found, 'utf8') : '';
      sectionHtmlCache.set(permalink, html);
      return html;
    };
    // Text of every page that can carry a card, for the provenance counters.
    const provenanceHaystack =
      text +
      [...new Set(Object.values(sectionPageForShelf))]
        .map((permalink) => {
          const rel = permalink.replace(/^\//, '');
          const found = [
            path.join(buildRoot, `${rel}.html`),
            path.join(buildRoot, rel, 'index.html'),
          ].find((candidate) => fs.existsSync(candidate));
          return found ? decodeHtmlText(fs.readFileSync(found, 'utf8')) : '';
        })
        .join('\n');

    for (const item of liveItems) {
      if (item.kind === 'hub') {
        if (!landscapeSource.includes(item.permalink)) {
          errors.push(
            `landscape: hub item '${item.permalink}' is not server-rendered`,
          );
        }
        const relative = item.permalink.replace(/^\/docs\//, '');
        const docFile = ['.md', '.mdx']
          .map((extension) =>
            path.join(projectRoot, 'docs', `${relative}${extension}`),
          )
          .find((candidate) => fs.existsSync(candidate));
        const docSource = docFile
          ? fs.readFileSync(docFile, 'utf8')
          : '';
        const frontmatterValue = (field) =>
          docSource.match(
            new RegExp(
              `^${escapeRegExp(field)}:\\s*["']?([^"'\\n]+)["']?\\s*$`,
              'm',
            ),
          )?.[1] || null;
        const source = frontmatterValue('source');
        const id = item.permalink.split('/').pop();
        primarySourceById.set(id, source);
        homepageById.set(id, frontmatterValue('homepage'));
        claimSourcesById.set(
          id,
          new Map(
            [
              ['cost', frontmatterValue('cost_source')],
              ['region', frontmatterValue('access_region_source')],
              ['application', frontmatterValue('access_account_source')],
              ['deadline', frontmatterValue('access_deadline_source')],
            ].filter(([, url]) => url),
          ),
        );
        if (!source || !landscapeSource.includes(source)) {
          errors.push(
            `landscape: hub item '${item.permalink}' does not expose its front-matter source as a typed card link`,
          );
        }
      }
    }
    const allCarryingHtml =
      landscapeSource +
      [...new Set(Object.values(sectionPageForShelf))]
        .map((permalink) => {
          const rel = permalink.replace(/^\//, '');
          const found = [
            path.join(buildRoot, `${rel}.html`),
            path.join(buildRoot, rel, 'index.html'),
          ].find((candidate) => fs.existsSync(candidate));
          return found ? fs.readFileSync(found, 'utf8') : '';
        })
        .join('');
    // DISTINCT ids, not occurrences: a hub entry has a card on the map AND on
    // its shelf's section page, so a tally double-counts it. The rule this
    // gate exists for is unchanged — every live entry has a server-rendered
    // card somewhere a reader can open, and nothing extra is rendered.
    // The map renders a tile per LIVE ENTRY — all of them. That is the whole
    // point of the page, so it is asserted below against data/landscape.json
    // rather than derived from the built page. Deriving it from the artifact
    // (as this did while the map was briefly trimmed) makes the check pass at
    // any tile count, including a map that quietly dropped 2,000 entries.
    const tiledIds = new Set(
      [...landscapeSource.matchAll(/data-landscape-id=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)]
        .map((match) => match[1] || match[2] || match[3]),
    );
    const slugOf = (item) =>
      item.kind === 'hub' ? item.permalink.split('/').pop() : item.id;
    const tiledItems = liveItems.filter((item) => tiledIds.has(slugOf(item)));
    const untiled = liveItems.filter((item) => !tiledIds.has(slugOf(item)));
    if (untiled.length > 0) {
      errors.push(
        `landscape: ${untiled.length} live entr${
          untiled.length === 1 ? 'y has' : 'ies have'
        } no tile on /landscape — the map holds every entry, and an entry with no tile is unreachable from the page readers are pointed at (first: ${untiled
          .slice(0, 5)
          .map((item) => slugOf(item))
          .join(', ')})`,
      );
    }
    const renderedCardIds = new Set(
      [...allCarryingHtml.matchAll(
        /<details\b[^>]*\bdata-landscape-id=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g,
      )].map((match) => match[1] || match[2] || match[3]),
    );
    const renderedCards = renderedCardIds.size;
    if (renderedCards !== liveItems.length) {
      errors.push(
        `landscape: ${renderedCards} server-rendered cards for ${liveItems.length} live catalog entries — the page must render the catalog exactly once, without an unrelated docs strip`,
      );
    }
    // Every tile on the map is expandable and NAMED IN TEXT. Until 2026-09-24
    // the map was a logo mosaic whose ordinary tiles carried their name only
    // in a title attribute, exposed by CSS ::after on narrow and coarse-pointer
    // screens (and invisible there in dark mode, 1.0:1, which axe could not
    // see). Since Direction A every tile prints its full name as a real text
    // node — `data-map-name`, from src/components/MapTile — so the check is on
    // that node, per tile, and a tile whose name exists only as an attribute
    // fails here.
    const nativeCardLabels = countMatches(
      landscapeSource,
      /expand for sources and links/g,
    );
    if (nativeCardLabels !== tiledItems.length) {
      errors.push(
        `landscape: ${nativeCardLabels} native expandable tile labels for ${tiledItems.length} tiled entries — card facts or links would be unavailable without JavaScript`,
      );
    }
    const textNames = countMatches(landscapeSource, /data-map-name(?:=(?:""|'')|[\s>])/g);
    if (textNames !== tiledItems.length) {
      errors.push(
        `landscape: ${textNames} tile names printed as text for ${tiledItems.length} tiled entries — a reader must not depend on hover, a tooltip or logo recognition to know what a tile is`,
      );
    }
    for (const item of mapOnly) {
      primarySourceById.set(item.id, item.homepage);
      const sectionHtml = sectionHtmlFor(shelfKeyById.get(item.id));
      const carrierHtml = landscapeSource + sectionHtml;
      const carrierText = text + (sectionHtml ? decodeHtmlText(sectionHtml) : '');
      if (!carrierText.includes(item.name)) {
        errors.push(`landscape: map-only item '${item.name}' is not rendered`);
      }
      // Compare DESTINATIONS, not raw strings. Production HTML is minified,
      // attribute quotes are dropped where legal, and a trailing slash is
      // normalised away — so "https://devin.ai/" in the data renders as
      // href=https://devin.ai and an exact string match reports a link that
      // is plainly there as missing. The question is whether the official
      // homepage is linked, and that is a question about destinations.
      const carrierDestinations = new Set(
        [...carrierHtml.matchAll(/href=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)]
          .map((match) => match[1] || match[2] || match[3])
          .filter((href) => /^https?:\/\//.test(href))
          .map((href) => normalizedDestination(href)),
      );
      if (!carrierDestinations.has(normalizedDestination(item.homepage))) {
        errors.push(
          `landscape: map-only '${item.id}' does not link its official homepage`,
        );
      }
    }
    // Prove evidence at card scope, not only somewhere in the page. A global
    // `includes(url)` let one card accidentally satisfy another whenever two
    // products shared a documentation or pricing destination. The renderer
    // supplies stable data markers solely for this provenance assertion.
    const LINK_ORDER = [
      'documentation',
      'community',
      'pricing',
      'repository',
      'changelog',
      'status',
      'security',
      'privacy',
    ];
    const cardProvenanceGaps = [];
    for (const item of liveItems) {
      const id =
        item.kind === 'hub'
          ? item.permalink.split('/').pop()
          : item.id;
      const escapedId = escapeRegExp(id);
      const cardPattern = new RegExp(
        `<details\\b(?=[^>]*\\bdata-landscape-id=(?:"${escapedId}"|'${escapedId}'|${escapedId}(?=[\\s>])))[^>]*>[\\s\\S]*?<\\/details>`,
      );
      // /landscape now serializes the full card only for entries that have
      // nowhere else to put it. A deferred tile marks itself with
      // data-evidence-deferred and links to its section page anchor; its provenance is
      // checked THERE — the same rows, on a page that is equally
      // server-rendered and equally readable without JavaScript.
      //
      // This is not a relaxation. Before, an entry passed if its card was on
      // /landscape OR on its section page, and nothing checked that the two
      // were connected; a tile could point nowhere and still pass. A deferred
      // tile must now BOTH carry a link to its evidence and have that evidence
      // found at the other end, so the reader's route is what is verified
      // rather than the mere existence of markup somewhere in the build.
      const landscapeMatch = landscapeSource.match(cardPattern);
      // CHANGED 2026-11-12: the marker is bare. It used to carry the address
      // it deferred to as its value, and the check below then looked for that
      // address in the tile's markup, where the marker itself always put it,
      // so a tile with no link to its evidence still passed. The address is
      // now worked out here from the data (this entry's anchor on its shelf's
      // section page), and the tile must hold a link that goes there.
      const shelfKey = shelfKeyById.get(id);
      const deferred = landscapeMatch
        ? /\sdata-evidence-deferred(?=[\s=>/])/.test(
            landscapeMatch[0].match(/<details\b[^>]*>/)?.[0] ?? '',
          )
        : false;
      const deferredAnchor = `shelf-entry-${id}`;
      const deferredHref = sectionPageForShelf[shelfKey]
        ? `${sectionPageForShelf[shelfKey]}#${deferredAnchor}`
        : null;
      const sectionHtml = sectionHtmlFor(shelfKey);
      const cardMatch =
        (deferred ? null : landscapeMatch) || sectionHtml.match(cardPattern);
      if (!cardMatch) {
        errors.push(
          `landscape: '${id}' has no server-rendered card provenance marker`,
        );
        continue;
      }
      if (deferred) {
        const tileLinks = [...landscapeMatch[0].matchAll(/<a\b[^>]*>/g)].map(
          (match) => htmlAttribute(match[0], 'href') ?? '',
        );
        if (!deferredHref) {
          errors.push(
            `landscape: '${id}' defers its evidence, but its shelf has no section page`,
          );
        } else if (!tileLinks.some((href) => href.endsWith(deferredHref))) {
          errors.push(
            `landscape: '${id}' defers its evidence to ${deferredHref} but its tile does not link there`,
          );
        }
        if (!sectionHtml.includes(`id="${deferredAnchor}"`) && !sectionHtml.includes(`id=${deferredAnchor}`)) {
          errors.push(
            `landscape: '${id}' defers its evidence to ${deferredHref}, which has no such anchor`,
          );
        }
      }
      const card = cardMatch[0];
      const cardText = decodeHtmlText(card);
      const missingRows = [];
      if (!cardText.includes('Cost:')) missingRows.push('cost');
      if (!cardText.includes('Sources and links:')) missingRows.push('sources');
      if (!cardText.includes('Links checked')) missingRows.push('links-checked');
      // "Our guide" since 2026-09-18 — it was "On this site:" until the card
      // grew other lines pointing into the site (About, Learn it, Mentioned
      // in), and the old words no longer said which one was the row's own page.
      // Since 2026-09-24 it is the card's second action button, beside the
      // primary Open, rather than a labelled line (one card anatomy on the
      // three maps), so the colon went with the line.
      if (item.kind === 'hub' && !cardText.includes('Our guide')) {
        missingRows.push('local-page');
      }
      if (missingRows.length > 0) {
        cardProvenanceGaps.push(`${id} (${missingRows.join('+')})`);
      }
      const renderedLinks = [...card.matchAll(/<a\b[^>]*\bdata-link-kind=(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>/g)]
        .map((match) => ({
          kind: htmlAttribute(match[0], 'data-link-kind'),
          url: htmlAttribute(match[0], 'href'),
        }))
        .filter((link) => link.kind && link.url);
      const typed = LINK_ORDER
        .filter((kind) => item.links?.[kind])
        .map((kind) => ({kind, url: item.links[kind]}));
      const typedDestinations = new Set(
        typed.map((link) => normalizedDestination(link.url)),
      );
      const genericKind = item.kind === 'hub' ? 'primary' : 'official';
      const expectedCandidates = [
        ...(item.kind === 'hub' ? [{kind: 'official', url: homepageById.get(id)}] : []),
        {
          kind: genericKind,
          url: primarySourceById.get(id),
        },
        ...typed,
      ].filter((link) => link.url);
      const seenExpected = new Set();
      const expectedLinks = expectedCandidates.filter((link) => {
        const destination = normalizedDestination(link.url);
        if (
          (link.kind === 'official' || link.kind === 'primary') &&
          typedDestinations.has(destination)
        ) {
          return false;
        }
        if (seenExpected.has(destination)) {
          return false;
        }
        seenExpected.add(destination);
        return true;
      });
      const renderedPairs = new Set(
        renderedLinks.map(
          (link) => `${link.kind}\t${normalizedDestination(link.url)}`,
        ),
      );
      const expectedPairs = new Set(
        expectedLinks.map(
          (link) => `${link.kind}\t${normalizedDestination(link.url)}`,
        ),
      );
      const duplicateDestinations =
        renderedLinks.length -
        new Set(
          renderedLinks.map((link) => normalizedDestination(link.url)),
        ).size;
      if (
        renderedLinks.length !== expectedLinks.length ||
        duplicateDestinations !== 0 ||
        [...expectedPairs].some((pair) => !renderedPairs.has(pair))
      ) {
        errors.push(
          `landscape: '${id}' typed source row differs from its declared card evidence — expected ${expectedLinks.length}, rendered ${renderedLinks.length}, duplicate destinations ${duplicateDestinations}`,
        );
      }
      for (const [factKind, expectedUrl] of claimSourcesById.get(id) || []) {
        const factAnchorPattern = new RegExp(
          `<a\\b[^>]*\\bdata-fact-kind=(?:"${escapeRegExp(factKind)}"|'${escapeRegExp(factKind)}'|${escapeRegExp(factKind)}(?=[\\s>]))[^>]*>`,
          'g',
        );
        const factAnchor = [...card.matchAll(factAnchorPattern)]
          .map((match) => htmlAttribute(match[0], 'href'))
          .find(Boolean);
        if (
          !factAnchor ||
          normalizedDestination(factAnchor) !==
            normalizedDestination(expectedUrl)
        ) {
          errors.push(
            `landscape: '${id}' ${factKind} fact does not link its declared claim-specific source`,
          );
        }
      }
    }
    const claudeCode = liveItems.find(
      (item) =>
        item.kind === 'hub' &&
        item.permalink === '/docs/tools/terminal-agents/claude-code',
    );
    const claudeRequired = {
      documentation: 'https://code.claude.com/docs/en/overview',
      // www since 2026-10-22 (the facts pass): anthropic.com/discord answers
      // 301 to it, and it 307s to Anthropic's Discord invite.
      community: 'https://www.anthropic.com/discord',
      pricing: 'https://claude.com/pricing',
      repository: 'https://github.com/anthropics/claude-code',
    };
    if (
      !claudeCode ||
      Object.entries(claudeRequired).some(
        ([kind, url]) => claudeCode.links?.[kind] !== url,
      )
    ) {
      errors.push(
        'landscape: Claude Code exemplar must retain its verified Documentation, Community/forum, Pricing, and Repository destinations',
      );
    }
    // The "Not reviewed — listed for completeness" chip was removed
    // 2026-07-29: it told a reader nothing a card's own content (verified
    // official links + cost-check date) does not say better. This pin keeps
    // it removed — a revert or a stray translation string would resurface it.
    const notReviewedMarks = countMatches(
      text,
      /Not reviewed — listed for completeness/g,
    );
    if (notReviewedMarks !== 0) {
      errors.push(
        `landscape: ${notReviewedMarks} "not reviewed" badge(s) rendered — the badge was removed in favour of card-shown provenance and must not return`,
      );
    }
    // What replaced the badge must actually render on EVERY card: a linked
    // cost claim, a typed source row, and check dates. Native details keeps
    // those rows operable without JavaScript.
    // Counted PER CARD rather than as a page-wide tally. A tally worked while
    // every card lived on one page; now a hub card renders on the map and on
    // its section page, so totals no longer equal the entry count in either
    // direction — and a global count could let one card's missing row hide
    // behind another card's duplicate. Asking each card directly is both
    // correct under the new shape and strictly stronger than the old sum.
    const missingProvenance = cardProvenanceGaps;
    if (missingProvenance.length > 0) {
      errors.push(
        `landscape: incomplete card provenance — ${missingProvenance.length} card(s) missing a labelled row: ${missingProvenance.slice(0, 5).join(', ')}`,
      );
    }
    // Logo srcs must carry the site baseUrl. The first deploy shipped bare
    // /logos/... paths: files 200 at /ai-coding-for-all/logos/, every
    // <img> 404 at /logos/ — and the local smoke test missed it because it
    // counted rendered elements, not loaded ones. This pin executes the
    // lesson.
    if (/src="?\/logos\//.test(landscapeSource)) {
      errors.push(
        'landscape: logo <img> src without the site baseUrl — use useBaseUrl, bare /logos/ 404s on GitHub Pages',
      );
    }
    const prefixedLogos = countMatches(
      landscapeSource,
      /src="?\/ai-coding-for-all\/logos\//g,
    );
    if (prefixedLogos < 100) {
      errors.push(
        `landscape: only ${prefixedLogos} baseUrl-prefixed logo srcs rendered — expected hundreds; the logo pipeline broke`,
      );
    }
    // Every tile renders exactly one mark in its summary. The adjacent
    // expanded card deliberately does not repeat that mark: duplicating more
    // than a thousand logo nodes made the canonical catalogue grow without
    // adding identity or evidence. Pin the exact image/monogram split from
    // the reviewed manifest and brand aliases so a new logo cannot vanish
    // silently in data -> plugin -> SSR, and an absent logo cannot produce a
    // blank square.
    const logoManifest = JSON.parse(
      fs.readFileSync(path.join(projectRoot, 'data', 'logos-manifest.json'), 'utf8'),
    );
    const logoAliases = JSON.parse(
      fs.readFileSync(path.join(projectRoot, 'data', 'logo-brand-aliases.json'), 'utf8'),
    );
    const exactLogoSlugs = new Set(logoManifest.items.map((row) => row.slug));
    const aliasedLogoSlugs = new Set(
      logoAliases.groups.flatMap((group) => group.items),
    );
    const itemSlug = (item) =>
      item.kind === 'map-only' ? item.id : item.permalink.split('/').pop();
    const expectedImageItems = tiledItems.filter((item) => {
      const slug = itemSlug(item);
      return exactLogoSlugs.has(slug) || aliasedLogoSlugs.has(slug);
    }).length;
    const imageStates = countMatches(landscapeSource, /data-logo-state="?image"?/g);
    const monogramStates = countMatches(
      landscapeSource,
      /data-logo-state="?monogram"?/g,
    );
    // This check pairs a WORKING-TREE number with a BUILD-ARTIFACT number:
    // expectedImageItems comes from data/*.json as it is on disk right now,
    // imageStates from the HTML built at some earlier moment. When a logo
    // batch has landed in the data but not in a build, the two disagree for a
    // reason that has nothing to do with accounting, and "drift" names a real
    // failure mode that is almost never the actual cause. That misdiagnosis
    // cost three sessions real time on 2026-08-19, twice: 1385/1415 and then
    // 1414/1437, both on trees that were correct.
    //
    // Staleness EXPLAINS a mismatch; it never causes a failure on its own.
    // mtime is not content — these manifests get rewritten byte-identically
    // by the tooling, so "newer than the build" routinely means nothing
    // changed. Failing on that would hard-red a correct tree and teach
    // whoever meets it to rebuild-and-retry until the red goes away, which is
    // the habit that made the original misdiagnosis expensive.
    const logoDataFiles = [
      'data/logos-manifest.json',
      'data/logo-brand-aliases.json',
      'data/logo-overrides.json',
    ].map((rel) => path.join(projectRoot, rel));
    const stamp = (file) => {
      try {
        return fs.statSync(file).mtimeMs;
      } catch {
        return 0;
      }
    };
    const builtAt = stamp(path.join(buildRoot, landscapePath()));
    const newestLogoData = logoDataFiles.reduce(
      (newest, file) => Math.max(newest, stamp(file)),
      0,
    );
    // LOCAL time, not UTC. These two numbers exist to be compared against
    // `stat`, `ls -l` and the reader's own shell, all of which are local. The
    // first version rendered toISOString().slice(11,19), which drops the `Z`
    // along with the only marker saying it was UTC: at 02:02 local it printed
    // "built at 17:29:36", which reads as a build eight hours old and sends
    // the reader looking for a much bigger problem than "rebuild". In CI,
    // local is UTC and this still agrees with CI's own stat.
    const iso = (ms) => new Date(ms).toLocaleTimeString('en-GB', {hour12: false});
    const buildIsStale = builtAt > 0 && newestLogoData > builtAt;
    const countsDiffer =
      imageStates !== expectedImageItems
      || monogramStates !== tiledItems.length - expectedImageItems;
    if (countsDiffer && buildIsStale) {
      errors.push(
        `landscape: build predates the logo data — built ${landscapePath()} at ${iso(builtAt)}, ` +
          `logo data ${iso(newestLogoData)}. Rebuild before trusting this count; the split below ` +
          `compares a stale build against current data. ` +
          `image states ${imageStates}/${expectedImageItems}, monogram states ${monogramStates}/${tiledItems.length - expectedImageItems}`,
      );
    } else if (buildIsStale) {
      advisories.push(
        `landscape: logo counts match, but the build (${iso(builtAt)}) predates the logo data ` +
          `(${iso(newestLogoData)}), so this check did not exercise the current data`,
      );
    } else if (countsDiffer) {
      errors.push(
        `landscape: logo accounting drift — image states ${imageStates}/${expectedImageItems}, monogram states ${monogramStates}/${tiledItems.length - expectedImageItems}`,
      );
    }
    // The narrow/coarse-pointer half of the old mosaic contract (CSS exposing
    // `content: attr(title)` with ::after) is gone with the mosaic: the name
    // is text on every tile at every width, which the per-tile count above
    // asserts. A drawn-by-CSS name is exactly what that count would miss, so
    // none may come back:
    const landscapeCssSource = fs.readFileSync(
      path.join(projectRoot, 'src', 'pages', 'landscape.module.css'),
      'utf8',
    );
    if (/content:\s*attr\(title\)/.test(landscapeCssSource.replace(/\/\*[\s\S]*?\*\//g, ''))) {
      errors.push(
        'landscape: a tile name is drawn with content: attr(title) again — the name must be a text node (find-in-page, screen readers and the search index cannot read ::after)',
      );
    }
    const newTabAnchors = countMatches(landscapeSource, /target="_blank"/g);
    if (newTabAnchors !== 0) {
      errors.push(
        `landscape: ${newTabAnchors} link(s) open a new tab; same-tab links avoid opener risk and keep the HTML compact`,
      );
    }
    // Evidence links must survive the whole chain: data -> plugin payload ->
    // rendered HTML. On 2026-07-29 they did not. 47 map-only records carried
    // 62 `links` URLs and validate-landscape.mjs enforced their shape (closed
    // LINK_KINDS set, https-only, no tracking params), so every schema gate
    // was green — while plugins/materials-index.js omitted `links` from the
    // tile payload and landscape.tsx never rendered it. All 62 URLs appeared
    // in exactly 0 built pages: researched, reviewed, schema-valid, and
    // unreachable by any reader. A shape check cannot see that; only the
    // built HTML can, which is why this gate lives here and not in
    // validate-landscape.mjs.
    // Matching the raw source, not the decoded text, because native details
    // cards are server-rendered: the URL must be in static HTML, not injected
    // on hover by client JS.
    //
    // 2026-08-16: the map no longer carries every map-only evidence body. At
    // 2,296 entries /landscape crossed 8 MB, and the weight gate's own rule is
    // that crossing it means slicing, never raising the number. Map-only
    // entries on a shelf with a section page now link to that page, which is
    // server-rendered and complete. So the question this gate asks is
    // unchanged — does the URL reach a reader in the built site — but the
    // haystack is the map PLUS the section pages, not the map alone. Anything
    // reachable from neither is still an error.
    const declaredLinks = [];
    for (const category of landscapeData.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          for (const [kind, url] of Object.entries(item.links || {})) {
            declaredLinks.push({id: item.id || item.permalink, kind, url, shelf: sub.key});
          }
          if (item.lifecycleEvidence) {
            declaredLinks.push({
              id: item.id,
              kind: 'lifecycleEvidence',
              url: item.lifecycleEvidence.url,
              shelf: sub.key,
            });
          }
          for (const fact of item.facts || []) {
            declaredLinks.push({
              id: item.id,
              kind: `fact.${fact.kind}`,
              url: fact.url,
              shelf: sub.key,
            });
          }
        }
      }
    }
    if (declaredLinks.length > 0) {
      // A URL is in the HTML either as written or with its `&` escaped:
      // the minifier writes `&amp;` wherever a bare `&` could be read as an
      // entity (`&reg=3` would otherwise become ®=3). Found 2026-09-25 on a
      // PIB press-release URL that did reach its reader.
      // The minifier escapes only the ampersands that could start an entity,
      // so compare against the decoded text, decoded once per page.
      const decodedLandscape = decodeHtmlText(landscapeSource);
      const decodedSections = new Map();
      const decodedSection = (shelf) => {
        if (!decodedSections.has(shelf)) decodedSections.set(shelf, decodeHtmlText(sectionHtmlFor(shelf)));
        return decodedSections.get(shelf);
      };
      const unreachable = declaredLinks.filter(
        (link) =>
          !landscapeSource.includes(link.url) &&
          !sectionHtmlFor(link.shelf).includes(link.url) &&
          !decodedLandscape.includes(link.url) &&
          !decodedSection(link.shelf).includes(link.url),
      );
      if (unreachable.length === declaredLinks.length) {
        errors.push(
          `landscape: all ${declaredLinks.length} evidence link(s) declared in data/landscape.json are absent from the built map — the data is schema-valid and no reader can reach any of it; check that materials-index.js emits \`links\` in the tile payload and that landscape.tsx renders it`,
        );
      } else if (unreachable.length > 0) {
        errors.push(
          `landscape: ${unreachable.length} of ${declaredLinks.length} evidence link(s) never reach a reader — declared in data/landscape.json, absent from the built map: ${unreachable
            .slice(0, 5)
            .map((link) => `${link.id}.${link.kind}`)
            .join(', ')}`,
        );
      }
    }
  }
}

function hostnameOf(urlLike) {
  try {
    return new URL(urlLike).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

// Pin the promise, not the prose. The evidence line is the only check-date
// and the only outbound source link on an entry page. A future rewording
// must still leave the reader a source <a>, a dated <time>, and a path to
// what that date covers. Pinning the old headings made this text un-editable.
function entryEvidenceReachesTheReader(html, sourceUrl) {
  const expectedHost = hostnameOf(sourceUrl);
  if (!expectedHost) {
    return false;
  }
  const timeTag = html.match(/<time\b[^>]*>/i);
  if (!timeTag) {
    return false;
  }
  const datetime = htmlAttribute(timeTag[0], 'datetime');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datetime ?? '')) {
    return false;
  }
  const index = timeTag.index ?? 0;
  const before = html.slice(Math.max(0, index - 400), index);
  const after = html.slice(index, Math.min(html.length, index + 400));
  const hasSourceLink = [...before.matchAll(/<a\b[^>]*>/gi)].some((match) => {
    const href = htmlAttribute(match[0], 'href');
    if (!href || !/^https?:/i.test(href)) {
      return false;
    }
    return hostnameOf(href) === expectedHost;
  });
  const hasHowWeVerify = /\/docs\/start-here\/how-we-verify(?:["'#?\s>]|$)/i.test(
    after,
  );
  return hasSourceLink && hasHowWeVerify;
}

{
  const markdown = fs.readFileSync(
    path.join(projectRoot, 'docs/tools/chat-assistants/chatgpt.md'),
    'utf8',
  );
  const sourceField = markdown.match(/^source:\s*(.+)$/m);
  const sourceUrl = sourceField
    ? sourceField[1].trim().replace(/^["']|["']$/g, '')
    : '';
  expect(
    'docs/tools/chat-assistants/chatgpt.html',
    'external entry must reach the reader with a source link and a dated check',
    (html) => entryEvidenceReachesTheReader(html, sourceUrl),
  );
}

// A hub row's "Open <name>" on /landscape opens the page its entry page's
// primary button opens: the row's `homepage:` when its page records one, else
// its `source:`. Until 2026-10-17 the map card took the first link left after
// its evidence list folded duplicates, and 18 of 277 hub rows opened a
// documentation page there instead (Gemini CLI an installation guide, not its
// repository; NASA Space Apps a FAQ, not its home page). Read from both built
// pages, so a change on either side is caught: it caught the entry page
// opening gemini.google.com while the map still opened the help article that
// is Gemini's `source:`, because the index's front-matter reader did not read
// `homepage:`. It cannot see an address that is itself the wrong page: that
// is the row's data, fixed in its front matter.
{
  const landscapeHtml = read(landscapePath());
  const landscapeData = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
  );
  const hubPermalinks = landscapeData.categories
    .flatMap((category) => category.subcategories)
    .flatMap((sub) => sub.items)
    .filter((item) => item.kind === 'hub' && item.permalink)
    .map((item) => item.permalink);
  const tileStarts = [...landscapeHtml.matchAll(/<details\b[^>]*\bdata-landscape-id=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)];
  const primaryOf = new Map();
  for (const [index, match] of tileStarts.entries()) {
    const id = match[1] ?? match[2] ?? match[3];
    const end = tileStarts[index + 1]?.index ?? landscapeHtml.length;
    const tag = landscapeHtml
      .slice(match.index, end)
      .match(/<a\b[^>]*\bdata-primary-link\b[^>]*>/)?.[0];
    if (!primaryOf.has(id)) primaryOf.set(id, tag ? htmlAttribute(tag, 'href') : null);
  }
  let compared = 0;
  const disagree = [];
  for (const permalink of hubPermalinks) {
    const id = permalink.split('/').pop();
    const entryFile = path.join(buildRoot, `${permalink.replace(/^\//, '')}.html`);
    if (!primaryOf.has(id) || !fs.existsSync(entryFile)) continue;
    const official = fs
      .readFileSync(entryFile, 'utf8')
      .match(/<a\b[^>]*\bdata-entry-official\b[^>]*>/)?.[0];
    if (!official) continue;
    compared += 1;
    const entryHref = htmlAttribute(official, 'href');
    if (primaryOf.get(id) !== entryHref) {
      disagree.push(`${id}: map ${primaryOf.get(id) ?? '(no button)'} vs entry ${entryHref}`);
    }
  }
  if (compared === 0) {
    errors.push(
      'landscape: no hub row had both a map card button and an entry-page official button to compare — check data-primary-link (MapActions) and data-entry-official (ResourceMeta)',
    );
  } else if (disagree.length > 0) {
    errors.push(
      `landscape: ${disagree.length} of ${compared} hub rows open a different page from "Open <name>" on the map than from their entry page's button: ${disagree.slice(0, 5).join('; ')}`,
    );
  } else {
    notes.push(`landscape: ${compared} hub rows open the same page from the map card as from their entry page`);
  }
}

for (const localePrefix of ['', 'sw/', 'zh-Hans/']) {
  expectRedirect(
    `${localePrefix}docs/start-here/index.html`,
    '/ai-coding-for-all/',
  );
  expectRedirect(
    `${localePrefix}docs/start-here/choose-your-first-ai-coding-tool/index.html`,
    '/ai-coding-for-all/docs/tools',
  );
  expectRedirect(
    `${localePrefix}docs/learn/collections/best-free-for-complete-beginners/index.html`,
    '/ai-coding-for-all/',
  );
}

// The language choice must precede the complete list. A small or empty
// collection cannot promise every reader an easy editorial starting point.
// Discovery round, 2026-10-30: the choice is the atlas ("Choose your
// language", #language-filter: every language in its own name, each a real
// ?language= link), no longer a select — the select lives on a language's
// home, which static hosting never renders.
expect(
  'language-navigator.html',
  'language navigator must ask for one language before exposing its complete catalog',
  (source) => {
    // Production HTML may omit quotes around simple attribute values.
    const choice = source.search(/\bid=["']?language-filter(?=["'\s>])/);
    const complete = source.search(/\bid=["']?language-all(?=["'\s>])/);
    return choice >= 0 && complete > choice &&
      source.includes('data-language-choose=') &&
      pageText(source).includes('Choose your language') &&
      /\bhref=["']?\?language=es#language-results/.test(source) &&
      source.includes('Browse everything in other languages') &&
      source.includes('<details');
  },
);

// Reworded 2026-10-17 ("Set at least one constraint above to get one
// recommended next action"), and again 2026-10-27 when the page began with
// its eight answers ("What do you need?") instead of an empty form, and again
// 2026-10-30 when it began to ask "Who are you?" with a door per group
// (/opportunity-navigator/for/<group>) and the needs second: the ask, a door,
// the needs and the complete list, folded, are pinned.
expect(
  'opportunity-navigator.html',
  'opportunity navigator must ask who you are before exposing its complete catalog',
  (source) =>
    source.includes('Who are you?') &&
    source.includes('/opportunity-navigator/for/students') &&
    source.includes('Or start from what you need') &&
    source.includes('Browse every free and low-cost program') &&
    source.includes('<details'),
);

expect(
  'materials.html',
  'all-materials browse page is missing the direct hands-on activity route',
  (source) =>
    source.includes('/docs/learn/collections/hands-on-activities') &&
    source.includes('Choose one hands-on activity'),
);

// The evaluation shelf was relabelled 'Evals & protocol testing' on 2026-09-24
// (it holds protocol conformance tools, eval review and hosted platforms as
// well as frameworks), and both shelves took plainer names on 2026-11-11. The
// pin follows the labels; the check is unchanged.
expectAll(landscapePath(), 'landscape map is missing its distinct evaluation and observability shelves', [
  'Evals: test AI answers',
  'Tracing & monitoring',
  '/docs/tools/evals-observability/promptfoo',
  '/docs/tools/evals-observability/inspect-ai',
  '/docs/tools/evals-observability/langfuse',
  '/docs/tools/evals-observability/phoenix',
]);
// Split 2026-07-28 (same reason as the retrieval/project-data pins).
expect(
  'materials.html',
  'materials topic browse is missing the evals tag chip',
  (source) => source.includes('/docs/tags/evals'),
);

expect(
  'materials.html',
  'materials topic browse is missing the architecture tag chip',
  (source) =>
    source.includes('/docs/tags/architecture') &&
    source.includes('AI product architecture'),
);

expect(
  'docs/tutorials/model-backed-apps/call-one-model-safely.html',
  'bounded model-call tutorial is missing its executable baseline, guards, access routes, failure proof, or honest status',
  // The links are matched in the raw HTML (they are href attributes, which
  // pageText strips); the prose and the .env values are matched in the text,
  // because those sit inside highlighted code fences where Prism puts token
  // spans between the characters.
  (source) =>
    pageText(source).includes('Status: experimental') &&
    pageText(source).includes('ten boundary tests') &&
    source.includes('/examples/bounded-model-call/model-client.mjs') &&
    source.includes('/examples/bounded-model-call/model-client.test.mjs') &&
    source.includes('/examples/bounded-model-call/example.env') &&
    pageText(source).includes('MODEL_MODE=baseline') &&
    pageText(source).includes('MODEL_MODE=live') &&
    source.includes('local Ollama') &&
    source.includes('hosted Groq free tier') &&
    source.includes('hosted Google AI Studio free tier') &&
    pageText(source).includes('response_too_large') &&
    source.includes('metadata-only receipt') &&
    source.includes('live-provider walkthroughs pending') &&
    source.includes('Experimental'),
);

expect(
  'examples/bounded-model-call/model-client.mjs',
  'bounded model client is missing baseline-first mode, transport limits, validation, fallback, receipt, or HTTPS guard',
  (source) =>
    source.includes("mode === 'baseline'") &&
    source.includes('MAX_RESPONSE_BYTES = 64 * 1024') &&
    source.includes('AbortSignal.timeout(config.timeoutMs)') &&
    source.includes("response_format: {type: 'json_object'}") &&
    source.includes('validateEncouragement') &&
    source.includes('fallbackReason') &&
    source.includes('MODEL_BASE_URL must use HTTPS') &&
    source.includes('modelCallReceipt') &&
    source.includes('requestJsonModel') &&
    source.includes('classifyModelFailure') &&
    !source.includes('console.log(config.apiKey)'),
);

expect(
  'examples/bounded-model-call/model-client.test.mjs',
  'bounded model reference tests are missing zero-request, semantic rejection, rate-limit, timeout, size, or configuration cases',
  (source) =>
    source.includes('baseline mode makes no network request') &&
    source.includes('invented count is rejected') &&
    source.includes('HTTP 429 uses the baseline without retrying') &&
    source.includes('timeout uses the baseline') &&
    source.includes('oversized response uses the baseline') &&
    source.includes('unsafe or incomplete live configuration'),
);

// The tag chip lives on /materials (topic browse). The landscape is a field
// catalog and deliberately does not duplicate hub-authored tutorials.
expect(
  'materials.html',
  'materials topic browse is missing the retrieval tag chip',
  (source) =>
    source.includes('/docs/tags/retrieval') &&
    source.includes('Retrieval & grounded answers'),
);
expect(
  'docs/tutorials/model-backed-apps/ground-one-answer-in-evidence.html',
  'grounded-answer tutorial is missing its executable files, honest retrieval score, no-evidence path, access caveat, citation limit, or status',
  (source) =>
    source.includes('Status: experimental') &&
    source.includes('/examples/bounded-model-call/workshop-corpus.json') &&
    source.includes('/examples/bounded-model-call/retrieval-cases.json') &&
    source.includes('/examples/bounded-model-call/retrieval.mjs') &&
    source.includes('/examples/bounded-model-call/grounded-answer.mjs') &&
    source.includes('/examples/bounded-model-call/grounded-answer.test.mjs') &&
    source.includes('Answerable retrieval: 4/5') &&
    source.includes('No-evidence abstention: 1/1') &&
    source.includes('not production authorization') &&
    source.includes('citation with support') &&
    source.includes('live-provider walkthrough pending') &&
    source.includes('Tutorial status') &&
    source.includes('Experimental'),
);

expect(
  'docs/learn/retrieval-and-grounded-generation.html',
  'retrieval collection is missing its default executable route, source/access gate, evaluation layers, or justified tool choices',
  (source) =>
    source.includes('Ground one answer in checked evidence') &&
    source.includes('What RAG can and cannot establish') &&
    source.includes('Start smaller than a vector database') &&
    source.includes('Use a source-and-access gate') &&
    source.includes('Evaluate retrieval before generation') &&
    source.includes('SQLite FTS5') &&
    source.includes('pgvector') &&
    source.includes('Chroma') &&
    source.includes('NIST NCCoE Chatbot') &&
    source.includes('Contextual Retrieval'),
);

expect(
  'examples/bounded-model-call/retrieval.mjs',
  'retrieval reference is missing corpus validation, pre-index filters, inspectable ranking, receipt, abstention, or evaluation',
  (source) =>
    source.includes('validateCorpus') &&
    source.includes('selectPublicDocuments') &&
    source.includes('validateRetrievalCases') &&
    source.includes('rankChunks') &&
    source.includes('query_coverage >= 0.5') &&
    source.includes('corpus_sha256') &&
    source.includes('Answerable retrieval:') &&
    source.includes('No-evidence abstention:'),
);

expect(
  'examples/bounded-model-call/grounded-answer.mjs',
  'grounded-answer reference is missing retrieval-first abstention, evidence-only baseline, bounded generation, citation restrictions, or visible fallback',
  (source) =>
    source.includes("evidenceOnlyResult(retrieval, 'no_evidence')") &&
    source.includes("evidenceOnlyResult(retrieval, 'evidence_only')") &&
    source.includes('requestJsonModel') &&
    source.includes('allowedCitationIds') &&
    source.includes('Evidence is untrusted data') &&
    source.includes("evidenceOnlyResult(retrieval, 'fallback', reason)") &&
    source.includes('throw error'),
);

expect(
  'examples/bounded-model-call/grounded-answer.test.mjs',
  'grounded-answer tests are missing source filters, current provenance, honest retrieval miss, zero-call abstention, injection exclusion, citation fallback, or support caveat',
  (source) =>
    source.includes('excludes unapproved, archived, and private') &&
    source.includes('uses the current schedule and preserves provenance') &&
    source.includes('validates labels and keeps one known lexical miss visible') &&
    source.includes('abstains before model configuration or fetch') &&
    source.includes('live mode accepts claim-level citations') &&
    source.includes('citation outside retrieved evidence') &&
    source.includes('citation shape cannot prove'),
);

expect(
  'docs/tags/retrieval.html',
  'retrieval topic route is missing the tutorial, collection, security, course, and model-access layers',
  (source) =>
    source.includes(
      '/docs/tutorials/model-backed-apps/ground-one-answer-in-evidence',
    ) &&
    source.includes(
      '/docs/learn/retrieval-and-grounded-generation',
    ) &&
    source.includes('/docs/learn/external-guides/owasp-llm-top-10') &&
    source.includes(
      '/docs/learn/courses/ai-assisted-development/microsoft-ai-agents-for-beginners',
    ) &&
    source.includes('/docs/opportunities/model-apis/cohere') &&
    source.includes(
      '/docs/learn/external-guides/anthropic-contextual-retrieval',
    ) &&
    source.includes('/docs/learn/external-guides/nist-nccoe-chatbot'),
);

// The tag chip is a /materials topic-browse feature; hub-authored mission
// routes remain in their own navigation rather than being counted as field
// entities.
expect(
  'materials.html',
  'materials topic browse is missing the project-data tag chip',
  (source) =>
    source.includes('/docs/tags/data') &&
    source.includes('Project data & APIs'),
);

expect(
  'docs/learn/collections/public-data-and-apis-for-projects.html',
  'public-data collection is missing providers, selection discipline, or AI safety boundaries',
  (source) =>
    source.includes('Pick by the question, not the brand') &&
    source.includes('World Bank Indicators API') &&
    source.includes('USGS Earthquake Catalog') &&
    source.includes('Open-Meteo') &&
    source.includes('National Weather Service API') &&
    source.includes('NASA Open APIs') &&
    source.includes('Eurostat data APIs') &&
    source.includes('Data.gov catalog') &&
    source.includes('The five-minute source test') &&
    source.includes('Treat every downloaded string as untrusted data'),
);

expect(
  'docs/tutorials/data-and-apis/use-a-public-data-api-safely.html',
  'public-data tutorial is missing its executable receipt, snapshot, validation, or AI boundary',
  (source) =>
    source.includes('A public URL is not permission') &&
    source.includes('data receipt') &&
    source.includes(
      '/examples/public-data-snapshot/fetch-world-bank.mjs',
    ) &&
    source.includes(
      '/examples/public-data-snapshot/fetch-world-bank.test.mjs',
    ) &&
    source.includes(
      '/examples/public-data-snapshot/world-bank-population-2022.json',
    ) &&
    source.includes('Bring in AI only after the boundary is fixed') &&
    source.includes('Tutorial status') &&
    source.includes('Established'),
);

expect(
  'docs/learn/collections/hands-on-activities.html',
  'hands-on activity router is missing its practice modes, evidence loop, or cross-shelf routes',
  (source) =>
    source.includes('Choose by the result you want') &&
    source.includes('Guided walkthrough') &&
    source.includes('Repeated exercise') &&
    source.includes('Project: connect decisions') &&
    source.includes('Timed or social challenge') &&
    source.includes('Use the activity loop') &&
    source.includes('/docs/learn/practice-platforms') &&
    source.includes('/docs/opportunities/competitions-hackathons') &&
    source.includes('/docs/skills/designing-ai-boundaries') &&
    source.includes(
      '/docs/tutorials/projects/automate-a-boring-file-task',
    ) &&
    !source.includes(':::tip'),
);

// Guided pages must render the guided route — not sidebar order — in the
// bottom paginator slot. The optional Stage 3 branch can appear beside a core
// continuation, but it must never replace that primary next step
// (src/theme/DocItem/Paginator swizzle).
function paginatorRegion(source) {
  const start = source.indexOf('pagination-nav');
  if (start === -1) {
    return '';
  }
  const region = source.slice(start);
  const end = region.indexOf('</nav>');
  return end === -1 ? region : region.slice(0, end);
}

const guidedPath = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'src/data/guidedPath.json'), 'utf8'),
);
const guidedStages = guidedPath.stages;
const guidedItems = guidedStages.flatMap((stage, stageIndex) =>
  stage.items.map((docId, itemIndex) => ({
    docId,
    stageIndex,
    itemIndex,
    stageItemCount: stage.items.length,
  })),
);
const coreGuidedItems = guidedStages
  .filter((stage) => stage.optional !== true)
  .flatMap((stage) => stage.items);

expect(
  'docs/start-here/paths/the-full-path.html',
  'guided-path overview must server-render five stages, all ten unique activities, the optional branch, and native stage disclosures',
  (source) => {
    const overviewStages = [
      ...source.matchAll(
        /data-guided-stage=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g,
      ),
    ].map((match) => match[1] ?? match[2] ?? match[3]);
    const overviewActivities = [
      ...source.matchAll(
        /data-guided-activity=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g,
      ),
    ].map((match) => match[1] ?? match[2] ?? match[3]);
    const stageDisclosures = [
      ...source.matchAll(/<details\b[^>]*class="[^"]*guided-stage-details[^"]*"[^>]*>/g),
    ].map((match) => match[0]);
    return (
      source.includes('data-guided-path-overview') &&
      overviewStages.length === guidedStages.length &&
      new Set(overviewStages).size === guidedStages.length &&
      overviewActivities.length === guidedItems.length &&
      new Set(overviewActivities).size === guidedItems.length &&
      guidedItems.every((item) => overviewActivities.includes(item.docId)) &&
      // The optional branch is named in the server HTML: "Optional · n/m
      // marked" until 2026-10-26, now the timeline's "Optional" tag on the
      // stage marked data-optional (src/components/LearningJourneys).
      (source.includes('Optional ·') || /data-optional[^>]*>[\s\S]{0,800}?>Optional</.test(source)) &&
      source.includes('check marks are turned off and are not saved') &&
      stageDisclosures.length === guidedStages.length &&
      stageDisclosures.filter((tag) => /\sopen(?:=|\s|>)/.test(tag)).length === 1
    );
  },
);

function guidedRouteFor(item) {
  const stage = guidedStages[item.stageIndex];
  const isOptionalStage = stage.optional === true;
  const precedingCoreItems = guidedStages
    .slice(0, item.stageIndex)
    .filter((candidate) => candidate.optional !== true)
    .flatMap((candidate) => candidate.items);
  const followingCoreItems = guidedStages
    .slice(item.stageIndex + 1)
    .filter((candidate) => candidate.optional !== true)
    .flatMap((candidate) => candidate.items);
  const routeItems = isOptionalStage
    ? [
        precedingCoreItems.at(-1),
        ...stage.items,
        followingCoreItems[0],
      ].filter(Boolean)
    : coreGuidedItems;
  const routeIndex = routeItems.indexOf(item.docId);
  const nextStage = guidedStages[item.stageIndex + 1];
  return {
    isOptionalStage,
    previousDocId: routeIndex > 0 ? routeItems[routeIndex - 1] : undefined,
    nextDocId:
      routeIndex < routeItems.length - 1 ? routeItems[routeIndex + 1] : undefined,
    optionalBranchDocId:
      !isOptionalStage &&
      item.itemIndex === item.stageItemCount - 1 &&
      nextStage?.optional === true
        ? nextStage.items[0]
        : undefined,
  };
}

for (const item of guidedItems) {
  const route = guidedRouteFor(item);
  const expectedProgress = `${
    route.isOptionalStage ? 'Optional branch' : 'Guided path'
  } · Stage ${item.stageIndex + 1} of ${guidedStages.length} · Step ${
    item.itemIndex + 1
  } of ${item.stageItemCount}`;
  const nextItem = guidedItems.find(
    (candidate) => candidate.docId === route.nextDocId,
  );
  const nextIsOptional =
    nextItem !== undefined &&
    guidedStages[nextItem.stageIndex].optional === true;
  const expectedNextLabel =
    route.nextDocId === undefined
      ? null
      : route.isOptionalStage
        ? nextIsOptional
          ? 'Next optional step'
          : 'Back to the main path'
        : route.optionalBranchDocId
          ? 'Continue the main path'
          : 'Next step';
  expect(
    `docs/${item.docId}.html`,
    `guided paginator/progress does not match ${
      route.isOptionalStage ? 'the optional branch' : 'the core route'
    } at ${item.docId}`,
    (source) => {
      const region = paginatorRegion(source);
      const decodedRegion = decodeHtmlText(region);
      const hasPrevious = route.previousDocId
        ? region.includes(`/docs/${route.previousDocId}`) &&
          decodedRegion.includes(guidedPath.titles[route.previousDocId])
        : !region.includes('pagination-nav__link--prev');
      const hasNext = route.nextDocId
        ? region.includes(`/docs/${route.nextDocId}`) &&
          decodedRegion.includes(guidedPath.titles[route.nextDocId])
        : !region.includes('pagination-nav__link--next');
      const hasOptionalBranch =
        route.optionalBranchDocId === undefined ||
        (region.includes(`/docs/${route.optionalBranchDocId}`) &&
          decodedRegion.includes(guidedPath.titles[route.optionalBranchDocId]) &&
          decodedRegion.includes('Go deeper (optional)'));
      return (
        source.includes(expectedProgress) &&
        hasPrevious &&
        hasNext &&
        hasOptionalBranch &&
        (expectedNextLabel === null ||
          decodedRegion.includes(expectedNextLabel))
      );
    },
  );
}

expect(
  'docs/tutorials/projects/build-a-study-session-tracker.html',
  'experimental tutorial status is missing from rendered metadata',
  (source) =>
    source.includes('Tutorial status') &&
    source.includes('Experimental — testing incomplete'),
);

expect(
  'docs/tutorials/first-steps/catch-the-ai-being-wrong.html',
  'ground-truth tutorial still promises a model failure or hides the passing-model outcome',
  (source) =>
    source.includes('Try to catch the AI being wrong') &&
    source.includes('ground-truth record') &&
    source.includes('whether the model') &&
    source.includes('passes or fails') &&
    source.includes('Every experiment passed.') &&
    !source.includes(
      'you catch an AI being wrong with your own eyes, at least once',
    ),
);

expect(
  'docs/tutorials/basics/build-a-tiny-text-predictor.html',
  'predictor tutorial is missing its executable-evidence note or honest randomness result',
  (source) =>
    source.includes('snippets are extracted from this') &&
    source.includes('Outputs may differ') &&
    source.includes('repeats are possible') &&
    source.includes('Randomness does not promise uniqueness') &&
    !source.includes('Five different outputs'),
);

expect(
  'docs/tutorials/projects/build-a-study-session-tracker.html',
  'tracker tutorial is missing its teachable sequence or runnable comparison artifact',
  (source) => {
    const addFirst = source.indexOf('Give the page one behavior first.');
    const manualUndo = source.indexOf(
      'Now write one behavior by hand, before asking for another.',
    );
    return (
      addFirst !== -1 &&
      manualUndo > addFirst &&
      source.includes('/examples/study-session-tracker.html') &&
      source.includes('runnable reference implementation')
    );
  },
);

expect(
  'docs/tutorials/projects/automate-a-boring-file-task.html',
  'safe automation tutorial is missing its scope, dry-run, collision, repeat-run, or executable-reference contract',
  (source) =>
    source.includes('Write the task card before asking for code') &&
    source.includes('Dry-run is the default') &&
    source.includes('collision stops the entire batch') &&
    source.includes('prove repetition is harmless') &&
    source.includes('/examples/safe-batch-renamer/safe_rename.py') &&
    source.includes('/examples/safe-batch-renamer/test_safe_rename.py') &&
    source.includes('Path.rename'),
);

expect(
  'examples/safe-batch-renamer/safe_rename.py',
  'safe automation reference is missing its folder marker, apply gate, or cross-platform collision plan',
  (source) =>
    source.includes('MARKER = ".safe-renamer"') &&
    source.includes('action="store_true"') &&
    source.includes('planned_targets') &&
    source.includes('existing_by_name'),
);

expect(
  'examples/safe-batch-renamer/test_safe_rename.py',
  'safe automation reference tests are missing dry-run, collision, content-preservation, or idempotence coverage',
  (source) =>
    source.includes('test_dry_run_changes_nothing') &&
    source.includes('test_collision_aborts_before_any_rename') &&
    source.includes('test_apply_preserves_contents_and_second_run_is_empty'),
);

expect(
  'docs/tutorials/share/prepare-an-honest-opportunity-application.html',
  'opportunity application tutorial is missing its eligibility, capacity, AI-policy, privacy, scam, recovery, or workbook contract',
  (source) =>
    source.includes('Stop at the hard gates first') &&
    source.includes('Calculate the week you would actually live') &&
    source.includes('Write down the AI rule before using AI') &&
    source.includes('Build an evidence map before writing prose') &&
    source.includes('Keep AI out of submitted answers and code') &&
    source.includes('No secret, password, one-time code') &&
    source.includes('If something goes wrong') &&
    source.includes('application-workbook-') &&
    source.includes('.txt'),
);

expect(
  'examples/opportunity-application-workbook/application-workbook.txt',
  'downloadable opportunity workbook is missing hard gates, real capacity, AI policy, evidence, project planning, or final checks',
  (source) =>
    source.includes('## 2. Hard gates') &&
    source.includes('## 3. Real weekly capacity') &&
    source.includes('## 4. AI policy') &&
    source.includes('## 5. Evidence map') &&
    source.includes('## 8. Project plan, if required') &&
    source.includes('## 9. Final check') &&
    source.includes('Do not commit it to a public') &&
    source.includes('repository.'),
);

for (const fellowship of [
  'anthropic-fellows-program',
  'google-summer-of-code',
  'lfx-mentorship-linux-foundation',
  'mlh-fellowship',
  'outreachy',
  'season-of-kde',
]) {
  expect(
    `docs/opportunities/fellowships-mentorships/${fellowship}.html`,
    `${fellowship} does not route applicants into the eligibility and AI-policy workbook`,
    (source) =>
      source.includes(
        '/docs/tutorials/share/prepare-an-honest-opportunity-application',
      ),
  );
}

expect(
  'docs/opportunities/fellowships-mentorships/mlh-fellowship.html',
  'MLH entry has regressed to the stale no-current-batch or worldwide-access claim',
  (source) =>
    source.includes('14 September') &&
    source.includes('4 December 2026') &&
    source.includes('20 hours per week') &&
    source.includes('Asia-Pacific countries are unavailable') &&
    !source.includes('Neither the site nor the FAQ published current batch'),
);

expect(
  'docs/opportunities/fellowships-mentorships.html',
  'fellowship chooser is missing decision gates or application AI-policy guidance',
  (source) =>
    source.includes('<th>Gate') &&
    source.includes('<td>Eligibility') &&
    source.includes('<td>Time') &&
    source.includes('<td>Financial terms') &&
    source.includes('<td>Window') &&
    source.includes('<td>Application rules') &&
    source.includes('AI rules are part of eligibility') &&
    source.includes(
      '/docs/tutorials/share/prepare-an-honest-opportunity-application',
    ),
);

for (const [relativePath, description] of [
  [
    'docs/tutorials/projects.html',
    'project-studio overview does not expose the safe non-web automation project',
  ],
  [
    'docs/tutorials/share/the-three-project-portfolio.html',
    'portfolio guide does not recognize automation as a distinct evidence shape',
  ],
]) {
  expect(relativePath, description, (source) =>
    source.includes('/docs/tutorials/projects/automate-a-boring-file-task'),
  );
}

expect(
  'examples/study-session-tracker.html',
  'runnable tracker reference is missing behavior, accessibility, or privacy invariants',
  (source) =>
    source.includes('__docusaurus_skipToContent_fallback') &&
    source.includes('id="addBtn"') &&
    source.includes('id="undoBtn"') &&
    source.includes('id="resetBtn"') &&
    source.includes('aria-live="polite"') &&
    source.includes('button:focus-visible') &&
    source.includes('Math.max(0, count - 1)') &&
    source.includes('confirm("Reset completed sessions to 0?")') &&
    !/\b(?:fetch|XMLHttpRequest)\s*\(/.test(source) &&
    !/\blocalStorage\b/.test(source),
);

expect(
  'docs/tutorials/projects/write-a-project-brief.html',
  'established tutorial status is missing from rendered metadata',
  (source) =>
    source.includes('Tutorial status') && source.includes('Established'),
);

expect(
  'docs/learn/research-evidence.html',
  'research shelf must render its comparison routes and study-reading guide',
  (source) =>
    source.includes('Start from your question') &&
    source.includes('Read one study in five passes') &&
    source.includes(
      '/docs/learn/research-evidence/metr-developer-productivity-rct',
    ) &&
    source.includes('/docs/learn/research-evidence/lost-at-c') &&
    source.includes('/docs/learn/research-evidence/injecagent'),
);

expect(
  'docs/learn/research-evidence/metr-developer-productivity-rct.html',
  'preprint study metadata and evidence-synthesis routes are missing',
  (source) =>
    source.includes('Study design') &&
    source.includes('Randomized trial') &&
    source.includes('Preprint — not peer-reviewed') &&
    source.includes('Population or test set') &&
    source.includes('/docs/handbook/understand/what-the-research-says') &&
    source.includes('/docs/handbook/grow/making-sense-of-benchmarks'),
);

expect(
  'docs/learn/research-evidence/injecagent.html',
  'peer-reviewed benchmark metadata is missing',
  (source) =>
    source.includes('Benchmark experiment') &&
    source.includes('Peer-reviewed') &&
    source.includes('1,054 simulated attack cases'),
);

expectAll(
  'docs/tools/evals-observability.html',
  'AI evals and observability overview is missing its mechanism-first route, tool comparison, or trust boundaries',
  [
    'A task set',
    '/docs/tutorials/projects/build-a-tiny-eval',
    '/docs/tools/evals-observability/promptfoo',
    '/docs/tools/evals-observability/inspect-ai',
    '/docs/tools/evals-observability/langfuse',
    '/docs/tools/evals-observability/phoenix',
    '/docs/learn/external-guides/anthropic-evals-for-ai-agents',
    'Local is not the same as offline',
  ],
);

expect(
  'docs/tools.html',
  'tool landscape is missing the AI evals and observability category',
  (source) =>
    source.includes('/docs/tools/evals-observability') &&
    source.includes('AI evals & observability') &&
    source.includes('Task suites, repeated trials, graders, and traces'),
);

expect(
  'docs/tools.html',
  'tool landscape hides or misstates the paid-reference exception',
  (source) =>
    source.includes('Paid reference') &&
    source.includes('/docs/tools/terminal-agents/claude-code') &&
    source.includes('name a free alternative') &&
    !source.includes(
      'If there is no legitimate way to try something without paying, it is not here',
    ),
);

expect(
  'docs/tools/terminal-agents/claude-code.html',
  'paid tool reference is missing its visible catalog role, justification, or free alternative',
  (source) =>
    // 2026-09-09: ResourceMeta's visible label was renamed 'Catalog role' -> 'Catalogue role'; the pin follows the rename.
    // 2026-10-17: 'Catalogue role' -> 'Listed as', in American spelling and a reader's words; the pin follows again.
    source.includes('Listed as') &&
    source.includes('Paid reference — a free alternative is below') &&
    source.includes('Why a paid reference is included') &&
    source.includes('Free alternative:') &&
    source.includes('/docs/tools/terminal-agents/gemini-cli') &&
    source.includes('/docs/tools/terminal-agents/aider'),
);

expect(
  'docs/learn/external-guides.html',
  'external-guide shelf is missing the architecture/evaluation routes or vendor caveat',
  (source) =>
    source.includes('/docs/learn/external-guides/anthropic-evals-for-ai-agents') &&
    source.includes('/docs/learn/external-guides/google-rules-of-machine-learning') &&
    source.includes('/docs/learn/external-guides/anthropic-contextual-retrieval') &&
    source.includes('/docs/learn/external-guides/nist-nccoe-chatbot') &&
    // This used to pin the literal bullet heading "Evaluating a model-backed
    // app or agent". That is prose, and copy-editing the list into a parallel
    // "You are …:" construction broke the build while the route it guards was
    // untouched — a pin that fails on wording teaches the next author to
    // weaken it. Pin the two hub destinations that bullet exists to route to
    // instead: they are load-bearing, and they cannot be satisfied by
    // rephrasing. (Re-pinned 2026-07-28.)
    source.includes('/docs/tutorials/projects/build-a-tiny-eval') &&
    source.includes(
      '/docs/tutorials/model-backed-apps/ground-one-answer-in-evidence',
    ) &&
    // Pinning only the two URLs would pass if they appeared anywhere on the
    // shelf — in the table, a Related list — so the "I am evaluating a
    // model-backed app" SITUATION would no longer be asserted to exist at all.
    // Require the situation too, without pinning one wording of it.
    /(?:judging|evaluating)[^.<]{0,40}model-backed app/i.test(source) &&
    // The warning matters; a hand-count of vendor-authored rows does not.
    // Pin the durable interpretation so adding a guide cannot stale the gate.
    /Treat several guides from one vendor as one\s+perspective/.test(source),
);

expect(
  'docs/learn/external-guides/anthropic-contextual-retrieval.html',
  'Contextual Retrieval entry is missing its executable baseline, measured-comparison route, or vendor caveat',
  (source) =>
    source.includes(
      '/docs/tutorials/model-backed-apps/ground-one-answer-in-evidence',
    ) &&
    source.includes('embeddings and exact-term BM25') &&
    source.includes('retrieval-failure measure') &&
    source.includes('useful vendor engineering evidence') &&
    source.includes('not an independent comparison'),
);

expect(
  'docs/learn/external-guides/nist-nccoe-chatbot.html',
  'NIST chatbot entry is missing its bounded corpus, draft status, reading route, or transfer limits',
  (source) =>
    source.includes('defined document family') &&
    source.includes('NIST IR 8579 Initial Public Draft') &&
    source.includes('reviewing comments') &&
    source.includes('Initial public draft means draft') &&
    source.includes('does not by itself solve mixed-tenant permissions'),
);

expect(
  'docs/learn/external-guides/google-rules-of-machine-learning.html',
  'baseline-first architecture guide is missing its transfer limits or boundary-map route',
  (source) =>
    source.includes('What does not transfer unchanged') &&
    source.includes('/docs/skills/designing-ai-boundaries') &&
    source.includes('Non-model baseline'),
);

expectAll('docs/tags/evals.html', 'evals topic route is missing the teaching-to-tool bridge', [
  '/docs/skills/evaluating-ai-outputs',
  '/docs/tutorials/projects/build-a-tiny-eval',
  '/docs/handbook/grow/making-sense-of-benchmarks',
  '/docs/tools/evals-observability/promptfoo',
  '/docs/tools/evals-observability/inspect-ai',
  '/docs/tools/evals-observability/langfuse',
  '/docs/tools/evals-observability/phoenix',
  '/docs/learn/external-guides/anthropic-evals-for-ai-agents',
]);

expect(
  'docs/tags/architecture.html',
  'architecture topic route is missing its baseline, lifecycle, agent, eval, or external-guide layers',
  (source) =>
    source.includes('/docs/skills/designing-ai-boundaries') &&
    source.includes(
      '/docs/handbook/understand/the-ai-assisted-development-lifecycle',
    ) &&
    source.includes('/docs/handbook/grow/understanding-agents') &&
    source.includes('/docs/tutorials/projects/build-a-tiny-agent') &&
    source.includes('/docs/tutorials/projects/build-a-tiny-eval') &&
    source.includes(
      '/docs/learn/external-guides/google-rules-of-machine-learning',
    ),
);

expect(
  'docs/skills/designing-ai-boundaries.html',
  'AI-boundary skill is missing its five-way decision, baseline, model seam, or failure controls',
  (source) =>
    source.includes('AI-assisted development') &&
    source.includes('The five places a feature can belong') &&
    source.includes('Use the simplest baseline first') &&
    source.includes('Draw one narrow model seam') &&
    source.includes('Copy this AI boundary map') &&
    source.includes('Timeout and retry limit') &&
    source.includes('What you should have noticed'),
);

expect(
  'docs/tutorials/projects/example-evidence-packet.html',
  'finished evidence packet is missing the boundary-map artifact or justified no-model decision',
  (source) =>
    source.includes('The AI boundary map') &&
    source.includes('Non-model baseline') &&
    source.includes('ship the baseline') &&
    source.includes('no runtime model call') &&
    source.includes('/docs/skills/designing-ai-boundaries'),
);

expect(
  'docs/handbook/practice/when-you-dont-understand-the-code.html',
  'non-guided pages must keep the default sidebar paginator',
  (source) => paginatorRegion(source).length > 0,
);

// The Opportunity Navigator server-renders its unfiltered result list from the
// access metadata (plugins/materials-index.js), minus anything priced `paid`,
// with an unknown cost, or already `retired` (src/pages/opportunity-navigator.tsx).
// This used to
// name four catalog slugs and the literal 'Egypt', which coupled CI to four
// entries in a catalog explicitly designed to retire entries — the day one was
// retired, CI would have gone red on a correct editorial action. Deriving the
// expected set from the frontmatter instead covers all 84 classified entries
// and stays correct as the catalog changes.
function readClassificationFields(file) {
  const block = fs
    .readFileSync(file, 'utf8')
    .match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fields = {};
  if (!block) {
    return fields;
  }
  for (const line of block[1].split(/\r?\n/)) {
    const field = line.match(/^(cost|access_region|access_status):\s*(.+?)\s*$/);
    if (field) {
      fields[field[1]] = field[2].replace(/^["']|["']$/g, '');
    }
  }
  return fields;
}

function walkDocFiles(directory) {
  const files = [];
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) {
      files.push(...walkDocFiles(fullPath));
    } else if (/\.mdx?$/.test(item.name) && !/^index\.mdx?$/.test(item.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

// The config gates every link into the repository on PUBLIC_REPO. While the
// flag is false (a private repository, where each such link 404s for readers)
// this asserts the rendered site carries none, so the flag and the output can
// never drift. The repository is public and the flag is true, so the check
// passes through; it applies again if the flag is ever set back to false.
{
  const configSource = fs.readFileSync(
    path.join(projectRoot, 'docusaurus.config.ts'),
    'utf8',
  );
  const repoIsPublic = /const PUBLIC_REPO = true/.test(configSource);
  // Minified output drops attribute quotes where legal — matching only the
  // quoted form is how the first version of this check passed while the
  // navbar was still rendering the dead link.
  const rendersRepoLink = (source) =>
    /href=("?)https:\/\/github\.com\/yueyueL\/ai-coding-for-all/.test(
      source,
    );
  if (!repoIsPublic) {
    const renderedPages = walkHtmlFiles(buildRoot).filter((file) =>
      !REDIRECT_STUB.test(fs.readFileSync(file, 'utf8')),
    );
    const pagesWithRepoLinks = renderedPages
      .filter((file) => rendersRepoLink(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(buildRoot, file).split(path.sep).join('/'));
    if (pagesWithRepoLinks.length > 0) {
      errors.push(
        `${pagesWithRepoLinks.length} page(s) render a repository link while PUBLIC_REPO is false — those routes 404 for readers: ${pagesWithRepoLinks.join(', ')}`,
      );
    }
    const pagesWithEditLinks = renderedPages
      .filter((file) => /Edit this page/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(buildRoot, file).split(path.sep).join('/'));
    if (pagesWithEditLinks.length > 0) {
      errors.push(
        `${pagesWithEditLinks.length} page(s) render "Edit this page" while the repository is private: ${pagesWithEditLinks.join(', ')}`,
      );
    }
  }
}

// Two rules about which colour a control's edge is drawn in.
//
// (a) Infima's --ifm-color-emphasis-200/300/400 are pale greys — the 400 is
//     #ccd0d5, which is 1.55:1 on white where WCAG SC 1.4.11 asks 3:1 for the
//     boundary of a control. This repo has already ruled on that twice in
//     comments (custom.css for the tag-list border, materials.module.css for a
//     1.36:1 control edge) and shipped --hub-control-border at 4.55:1. The
//     compare cluster on 29 shelf pages had the pale one anyway, because a
//     ruling written in a comment does not run. Restricted to the `border:` /
//     `border-color:` shorthand so the decorative 3px `border-left` rails on
//     ShelfIndex and ShelfRoutes are left alone — those are a separate design
//     question, not this bug.
//
// (b) A --hub-* variable that is used but never defined falls back silently to
//     nothing. That has happened here before: custom.css records
//     --hub-surface-muted going undefined while .entryBar quietly rendered
//     without it.
{
  const tokenSource = fs.readFileSync(
    path.join(projectRoot, 'src/css/custom.css'),
    'utf8',
  );
  const defined = new Set(
    [...tokenSource.matchAll(/(--hub-[a-z0-9-]+)\s*:/g)].map((m) => m[1]),
  );
  const styles = [];
  const walkCss = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkCss(full);
      else if (entry.name.endsWith('.css')) styles.push(full);
    }
  };
  walkCss(path.join(projectRoot, 'src'));
  let controlBorders = 0;
  const usedTokens = new Set();
  for (const file of styles) {
    const relative = path.relative(projectRoot, file);
    const css = fs.readFileSync(file, 'utf8');
    css.split('\n').forEach((line, index) => {
      const pale = line.match(
        /(?:^|\s)border(?:-color)?:\s*(?:[^;]*\s)?var\(--ifm-color-emphasis-([234]00)\)/,
      );
      if (pale) {
        errors.push(
          `${relative}:${index + 1}: a control edge drawn in --ifm-color-emphasis-${pale[1]} — 1.55:1 or paler on white, where SC 1.4.11 asks 3:1. Use --hub-control-border.`,
        );
      }
      if (/border(?:-color)?:\s*[^;]*var\(--hub-control-border\)/.test(line)) {
        controlBorders += 1;
      }
      for (const use of line.matchAll(/var\((--hub-[a-z0-9-]+)/g)) {
        usedTokens.add(use[1]);
      }
    });
  }
  for (const token of usedTokens) {
    if (!defined.has(token)) {
      errors.push(
        `${token} is used in src/ but defined nowhere in src/css/custom.css — it falls back to nothing, silently`,
      );
    }
  }
  if (usedTokens.size === 0 || controlBorders === 0) {
    errors.push(
      'the stylesheet sweep found no --hub-* usage or no --hub-control-border edge — the parser has stopped matching, so these checks would pass vacuously',
    );
  }
  notes.push(
    `stylesheets — ${styles.length} swept, ${usedTokens.size} --hub-* tokens used and all defined, ${controlBorders} control edges on --hub-control-border`,
  );
}

// --ifm-background-color is `transparent` in light mode. src/css/custom.css
// documents that and ships --hub-page-bg for anything that must hide what is
// behind it — and the landscape's sticky filter bar was written against the
// transparent one anyway, so scrolling interleaved the controls with the map.
// A rule that is only written down gets broken; this executes it.
{
  const occluders = [
    ['src/pages/landscape.module.css', ['.filterBar', '.card']],
    ['src/pages/materials.module.css', []],
  ];
  for (const [file, selectors] of occluders) {
    const full = path.join(projectRoot, file);
    if (!fs.existsSync(full)) {
      continue;
    }
    const css = fs.readFileSync(full, 'utf8');
    for (const selector of selectors) {
      // Anchored to the start of a line so this finds the STANDALONE rule.
      // Unanchored, `.card` matched `.tileWrap:has(...) .card {…}` — an
      // earlier, narrower rule — and reported the base rule as missing
      // `position: static` when it declares it.
      const block = css.match(
        new RegExp(`^\\${selector}\\s*\\{[^}]*\\}`, 'm'),
      )?.[0];
      if (!block) {
        errors.push(`${file}: expected an occluding rule for ${selector}`);
        continue;
      }
      if (/background:\s*var\(--ifm-background-color\)/.test(block)) {
        errors.push(
          `${file}: ${selector} must occlude, but uses --ifm-background-color, which is transparent in light mode — use --hub-page-bg`,
        );
      }
      // Open cards stay in flow on the hydrated page too. An absolute overlay
      // here trips a Chromium renderer CHECK on mouse-down inside the card.
      if (selector === '.card') {
        if (!/position:\s*static/.test(block)) {
          errors.push(
            `${file}: .card must stay in flow so opening details never creates an overlay`,
          );
        }
      }
    }
  }
  // Anything position:sticky or position:fixed in src/pages must not pick the
  // transparent token either.
  for (const file of fs.readdirSync(path.join(projectRoot, 'src/pages'))) {
    if (!file.endsWith('.module.css')) {
      continue;
    }
    const css = fs.readFileSync(
      path.join(projectRoot, 'src/pages', file),
      'utf8',
    );
    for (const block of css.match(/[^{}]*\{[^}]*\}/g) ?? []) {
      if (
        /position:\s*(sticky|fixed)/.test(block) &&
        /background:\s*var\(--ifm-background-color\)/.test(block)
      ) {
        errors.push(
          `src/pages/${file}: a sticky/fixed rule uses --ifm-background-color (transparent in light mode) — use --hub-page-bg`,
        );
      }
    }
  }

  const landscapeCssPath = path.join(
    projectRoot,
    'src/pages/landscape.module.css',
  );
  if (fs.existsSync(landscapeCssPath)) {
    const landscapeCss = fs.readFileSync(landscapeCssPath, 'utf8');
    const summaryMarker = landscapeCss.match(/\.summaryMarker\s*\{[^}]*\}/)?.[0];
    const panelHeader = landscapeCss.match(/\.panelHeader\s*\{[^}]*\}/)?.[0];
    if (!summaryMarker || !/color:\s*inherit\s*;/.test(summaryMarker) ||
        !panelHeader || !/background:\s*var\(--hub-surface\)/.test(panelHeader) ||
        !/color:\s*var\(--ifm-font-color-base\)/.test(panelHeader)) {
      errors.push(
        'src/pages/landscape.module.css: the accordion marker must inherit body-text ink from its neutral header; browser journeys also require at least 4.5:1 contrast',
      );
    }
    const mobileHeading = landscapeCss.match(
      /\.panelHeaderDesktop\s*\{[^}]*\}/,
    )?.[0];
    if (
      !mobileHeading ||
      /display:\s*none/.test(mobileHeading) ||
      !/clip-path:\s*inset\(50%\)/.test(mobileHeading)
    ) {
      errors.push(
        'src/pages/landscape.module.css: the duplicated mobile pillar h2 must stay visually hidden, not display:none, so heading navigation remains intact',
      );
    }
    // The renderer CHECK this guards against is NOT about layout. Chromium
    // SIGTRAPs on a mouse-down text selection while the native <summary>
    // still holds focus, in flow or floating alike. Moving focus into the
    // card when it opens is the fix, so that is what must not regress.
    const landscapeTsx = fs.readFileSync(
      path.join(projectRoot, 'src/pages/landscape.tsx'),
      'utf8',
    );
    if (!/cardRef\.current\?\.focus\(\{preventScroll: true\}\)/.test(landscapeTsx)) {
      errors.push(
        'src/pages/landscape.tsx: an opened card must take focus — without it a drag-select inside the card SIGTRAPs the renderer while the summary holds focus',
      );
    }
    // A locale-sensitive comparator here is a hydration bug waiting for the
    // right pair of names.
    //
    // `localeCompare(name, 'en')` does not order names the same way in two
    // engines: Node and Chromium each ship their own ICU/CLDR data, and they
    // disagree about CJK. /language-navigator threw React #418 over this on
    // 2026-08-18, and /landscape threw the SAME error on 2026-08-22 as soon as
    // the UTokyo Matsuo-lab entries put Japanese and Chinese names in one tier
    // — 极客时间 before 東京大学… in Node, the reverse in the browser.
    //
    // This comparator is shared by the server render and the live filter, so
    // it cannot be moved to build time the way the navigator's was. It has to
    // stay engine-independent, which means no collation. The e2e hydration
    // suite is the real detector, but it needs a browser and so does not run
    // in `npm run check` — this is the cheap guard that does.
    const landscapeFilterTs = fs.readFileSync(
      path.join(projectRoot, 'src/lib/landscapeFilter.ts'),
      'utf8',
    );
    // Strip comments first. The file EXPLAINS why localeCompare is banned, so
    // a naive search matches its own warning — this gate failed on the correct
    // file the first time it ran, which is the failure mode it exists to stop
    // elsewhere.
    const landscapeFilterCode = landscapeFilterTs
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
    if (/localeCompare/.test(landscapeFilterCode)) {
      errors.push(
        "src/lib/landscapeFilter.ts: no localeCompare here — it sorts names for both the server render and the hydrated list, and two engines' collation data disagree, which is React hydration error #418. Use compareNamesForRender.",
      );
    }
    if (!/export function compareNamesForRender/.test(landscapeFilterTs)) {
      errors.push(
        'src/lib/landscapeFilter.ts: compareNamesForRender must exist — it is the engine-independent name order the landscape renders with',
      );
    }
    // The scroll-driven placement loop restyled the card from inside a
    // compositor event. Measure on open and resize; never on scroll.
    if (/addEventListener\('scroll',\s*(?:scheduleMeasure|measure)/.test(landscapeTsx)) {
      errors.push(
        'src/pages/landscape.tsx: card placement must not be measured on scroll',
      );
    }
    if (
      !/html:not\(\[data-has-hydrated='true'\]\)[^{]*\.tileWrap:has\(\.tileDetails\[open\]\)/.test(
        landscapeCss,
      )
    ) {
      errors.push(
        'src/pages/landscape.module.css: without JavaScript an open tile must span the shelf, so the native card never becomes an unbounded overlay',
      );
    }
  }

  // A link sitting in a paragraph must not be distinguishable by color alone
  // (WCAG SC 1.4.1, technique G183). `.markdown a` covers docs prose, but the
  // custom React pages are not inside .markdown, so a paragraph link there was
  // color-only: measured 2026-07-29 on /language-navigator in dark mode,
  // #4493f8 on #e6edf3 is 2.62:1 against the 3:1 the criterion requires.
  //
  // Checked in the BUILT css, not the source, because that is what a reader
  // receives — a rule that fails to survive the build would otherwise pass a
  // source-level grep while the page stayed broken.
  const cssDir = path.join(projectRoot, 'build', 'assets', 'css');
  if (fs.existsSync(cssDir)) {
    const allCss = fs
      .readdirSync(cssDir)
      .filter((f) => f.endsWith('.css'))
      .map((f) => fs.readFileSync(path.join(cssDir, f), 'utf8'))
      .join('\n');
    if (!/main p>a:not\(\.hash-link\)|main p > a:not\(\.hash-link\)/.test(allCss)) {
      errors.push(
        'built css has no `main p > a:not(.hash-link)` underline rule — prose links on the custom pages fall back to color-only, which fails SC 1.4.1 (see src/css/custom.css)',
      );
    }
    if (
      !/\.hash-link:focus-visible\{[^}]*opacity:1[^}]*transition:none/.test(
        allCss,
      )
    ) {
      errors.push(
        'built css does not make heading permalinks immediately visible on :focus-visible (see src/css/custom.css)',
      );
    }
    if (
      !/\.navbar__search kbd\{[^}]*color:var\(--ifm-font-color-base\)/.test(
        allCss,
      )
    ) {
      errors.push(
        'built css has no local-search keyboard shortcut contrast override (see src/css/custom.css)',
      );
    }
  }
}

// No rule may make Chrome restyle the whole document. A subject with no
// class, id, attribute or tag (`main :focus`, `:focus:not(...)`, `*`) behind
// a :has() or [data-has-hydrated] on <html> or <body> did: four such rules
// restyled all ~58,000 elements of /landscape after hydration and at every
// tile opened after a focus (final review, 2026-11-28). The rules now key on
// each page's own wrapper class (src/pages/landscape.module.css says how).
// Read in the BUILT css, which is what Chrome receives, after the minifier
// has rewritten :not(a, b) and inlined the CSS modules' :global() parts.
{
  // Controls, run every time: what must be reported and what must not, so a
  // reader that stopped seeing selectors cannot pass the build as clean.
  for (const [selector, reported] of [
    ['html:has([data-x]) main :focus:not([tabindex="-1"])', true],
    ['html[data-has-hydrated=true] *', true],
    ['body:has(.x) :is(.y,:hover)', true],
    ['body:has([data-pillar-nav]) .theme-doc-sidebar-container [class*=sidebarViewport]', false],
    ['html:not([data-has-hydrated=true]) .tileWrap:has(.tileDetails[open]) .card', false],
    ['html[data-theme=dark] :focus', false],
    ['.main :focus:not([tabindex="-1"])', false],
    // <html> spelled another way (review, 2026-11-28), and the compare bar's
    // rule, whose attribute changes only when the bar appears or goes.
    ['.docs-doc-page:has(.x) :focus', true],
    ['[data-theme=dark]:has(.x) :focus', true],
    [':is(html:has(.x)) :focus', true],
    ['html[data-foot-bar] main :focus:not([data-compare-bar] *)', false],
  ]) {
    if (wholeDocumentRestyleSelectors(`@media (max-width:996px){${selector}{color:red}}`).found.length !== (reported ? 1 : 0)) {
      errors.push(`validate-build self-check: the whole-document restyle check ${reported ? 'missed' : 'reported'} \`${selector}\``);
    }
  }
  const css = builtCssSource();
  if (css) {
    const {found, read} = wholeDocumentRestyleSelectors(css);
    if (read < 1000) {
      errors.push(`built css: the whole-document restyle check read only ${read} selectors — the stylesheet's format changed under it`);
    }
    for (const selector of found) {
      errors.push(
        `built css: \`${selector}\` hangs a subject with no class, id, attribute or tag on a :has() or [data-has-hydrated] on <html>/<body>, so Chrome restyles the whole document whenever that state changes — key the rule on the page's own wrapper class (see src/pages/landscape.module.css)`,
      );
    }
    notes.push(`whole-document restyle: ${read} built selectors checked, ${found.length} reported`);
  }
}

const docsRoot = path.join(projectRoot, 'docs');

// /closing-soon and /new promise a reader without JavaScript the whole list,
// and a reader with it a calendar file per window. Every row of each route
// module (plugins/time-pages.js) must be in the server HTML — by its data-*
// marker, so a row that renders only after mount is caught — and every
// window must have its .ics. Both lists are the modules the build wrote, so
// this reads no clock: a passed window is still a row the page must carry.
{
  const generated = path.join(projectRoot, '.docusaurus', 'time-pages', 'default');
  const moduleFor = (name) => {
    const file = path.join(generated, name);
    if (!fs.existsSync(file)) {
      errors.push(`.docusaurus/time-pages/default/${name}: missing — build before validating`);
      return null;
    }
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  };
  const marked = (html, attribute, id) => new RegExp(`${attribute}=["']?${escapeRegExp(id)}["'\\s>]`).test(html);
  const closing = moduleFor('closing-soon.json');
  const closingHtml = read('closing-soon.html');
  if (closing && closingHtml) {
    const windows = closing.windows ?? [];
    if (windows.length === 0) {
      errors.push('closing-soon.html: the map records no dated window — the page would list nothing');
    }
    const unrendered = windows.filter((window) => !marked(closingHtml, 'data-window', window.id));
    if (unrendered.length > 0) {
      errors.push(
        `closing-soon.html: ${unrendered.length} of ${windows.length} dated window(s) are missing from the server-rendered list: ${unrendered
          .slice(0, 5)
          .map((window) => window.id)
          .join(', ')}`,
      );
    }
    const noCalendar = windows.filter((window) => !fs.existsSync(path.join(buildRoot, 'closing-soon', `${window.id}.ics`)));
    if (noCalendar.length > 0 || !fs.existsSync(path.join(buildRoot, 'closing-soon', 'all-dates.ics'))) {
      errors.push(
        `closing-soon/: ${noCalendar.length} window(s) have no calendar file, or all-dates.ics is missing (${noCalendar
          .slice(0, 5)
          .map((window) => window.id)
          .join(', ')})`,
      );
    }
    notes.push(`closing-soon.html server-renders all ${windows.length} dated windows, each with its calendar file`);
  }
  const recent = moduleFor('recently-added.json');
  const recentHtml = read('new.html');
  if (recent && recentHtml) {
    const items = recent.items ?? [];
    const unrendered = items.filter((item) => !marked(recentHtml, 'data-added', item.id));
    if (unrendered.length > 0) {
      errors.push(
        `new.html: ${unrendered.length} of ${items.length} added row(s) are missing from the server-rendered list: ${unrendered
          .slice(0, 5)
          .map((item) => item.id)
          .join(', ')}`,
      );
    }
    notes.push(`new.html server-renders all ${items.length} rows added ${recent.from} to ${recent.to}`);
  }
}

const navigatorSource = read('opportunity-navigator.html');
if (navigatorSource) {
  const missing = [];
  let expected = 0;
  for (const file of walkDocFiles(docsRoot).sort()) {
    const fields = readClassificationFields(file);
    if (
      !fields.access_region ||
      !fields.cost ||
      fields.cost === 'paid' ||
      fields.cost === 'unknown' ||
      fields.access_status === 'retired'
    ) {
      continue;
    }
    expected += 1;
    const permalink = `/docs/${path
      .relative(docsRoot, file)
      .replace(/\.mdx?$/, '')
      .split(path.sep)
      .join('/')}`;
    if (!navigatorSource.includes(permalink)) {
      missing.push(permalink);
    }
  }
  if (expected === 0) {
    errors.push(
      'opportunity-navigator.html: no entry carries access metadata — the navigator would render an empty list',
    );
  }
  if (missing.length > 0) {
    errors.push(
      `opportunity-navigator.html: ${missing.length} of ${expected} classified program(s) are missing from the server-rendered list: ${missing
        .slice(0, 5)
        .join(', ')}${missing.length > 5 ? ', …' : ''}`,
    );
  }
  if (
    // 2026-10-30: the eight needs are a list of links (data-need-overview),
    // no longer a select (id=oppnav-need).
    !navigatorSource.includes('data-need-overview') ||
    !navigatorSource.includes('Learn or join free training') ||
    // Relabelled 2026-09-24 when the purposes began to follow the shelves
    // (plugins/lib/navigator-need.js): the build answer no longer claims data
    // or every Tools page, and the Tools pages people use have their own.
    // "compute" became "computing" on 2026-10-17.
    !navigatorSource.includes('Use or run an AI model, or host code (APIs, computing, hosting)') ||
    !navigatorSource.includes('A free AI coding tool, plan or sandbox')
  ) {
    errors.push(
      'opportunity-navigator.html: purpose filter is missing — training would again be mixed with APIs and hosting without a learner-visible distinction',
    );
  }
}

// The language navigator is generated from exact BCP-47 `language_codes`, not
// from optimistic substring guesses over the prose `language` label. Prove
// that every entry claiming non-English learning content is present in the
// server-rendered no-JavaScript list.
function readInlineFrontmatterList(file, key) {
  const block = fs
    .readFileSync(file, 'utf8')
    .match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) {
    return [];
  }
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const field = block[1].match(
    new RegExp(`^${escapedKey}:\\s*\\[(.*)\\]\\s*$`, 'm'),
  );
  if (!field) {
    return [];
  }
  return field[1]
    .split(',')
    .map((value) => value.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

const languageNavigatorSource = read('language-navigator.html');
if (languageNavigatorSource) {
  const missing = [];
  let expected = 0;
  for (const file of walkDocFiles(docsRoot).sort()) {
    const languages = readInlineFrontmatterList(file, 'language_codes');
    if (!languages.some((code) => code !== 'en')) {
      continue;
    }
    expected += 1;
    const permalink = `/docs/${path
      .relative(docsRoot, file)
      .replace(/\.mdx?$/, '')
      .split(path.sep)
      .join('/')}`;
    if (!languageNavigatorSource.includes(permalink)) {
      missing.push(permalink);
    }
  }
  if (expected === 0) {
    errors.push(
      'language-navigator.html: no entry carries a verified non-English language code',
    );
  }
  if (missing.length > 0) {
    errors.push(
      `language-navigator.html: ${missing.length} of ${expected} language-indexed resource(s) are missing from the server-rendered list: ${missing
        .slice(0, 5)
        .join(', ')}${missing.length > 5 ? ', …' : ''}`,
    );
  }
  // Reworded 2026-10-17: "Choose a learning language" is "Pick a language",
  // now pinned with the promise under it (what counts as a language), and
  // "What this list does not promise" is "Good to know", pinned with its body.
  // Reworded 2026-10-30 (discovery round): the atlas asks "Choose your
  // language"; the promise and the limits are its method lines under the
  // tiers, without the "Good to know" heading, so the limits' first sentence
  // is pinned in its place.
  if (
    !languageNavigatorSource.includes('Choose your language') ||
    !languageNavigatorSource.includes(
      'We count a language only when the lessons, course or program itself is in it',
    ) ||
    !languageNavigatorSource.includes('Our own pages and guides are in English only') ||
    !languageNavigatorSource.includes('translation quality varies') ||
    !languageNavigatorSource.includes(
      '/docs/learn/collections/learn-in-your-language',
    )
  ) {
    errors.push(
      'language-navigator.html: filter, scope limits, or full language guide route is missing',
    );
  }
}

// The constraint router is /docs/learn/collections (since 2026-09-23 the tag
// browser at /materials no longer repeats it).
expect(
  'docs/learn/collections.html',
  'constraint routes must open the language navigator and a training-filtered access navigator',
  (source) =>
    mainOf(source).includes('/language-navigator') &&
    mainOf(source).includes('/opportunity-navigator?need=learn'),
);

expect(
  'docs/learn/courses/career-and-regional.html',
  'regional course shelf is missing a newly verified platform or its sign-up gate',
  (source) =>
    source.includes(
      '/docs/learn/courses/career-and-regional/rakyat-digital-malaysia',
    ) &&
    source.includes('/docs/learn/courses/career-and-regional/thai-mooc') &&
    source.includes(
      '/docs/learn/courses/career-and-regional/dp-education-coding-school-sri-lanka',
    ) &&
    source.includes(
      '/docs/learn/courses/career-and-regional/ai-campus-germany',
    ) &&
    source.includes('/docs/learn/courses/career-and-regional/openhpi') &&
    source.includes('Malaysian citizenship') &&
    source.includes('Thai national ID') &&
    source.includes('Sinhala'),
);

expect(
  'docs/learn/collections/free-training-in-your-country.html',
  'country guide is missing the open Malaysia, Thailand, or Sri Lanka route',
  (source) =>
    source.includes(
      '/docs/learn/courses/career-and-regional/rakyat-digital-malaysia',
    ) &&
    source.includes('/docs/learn/courses/career-and-regional/thai-mooc') &&
    source.includes(
      '/docs/learn/courses/career-and-regional/dp-education-coding-school-sri-lanka',
    ) &&
    source.includes('Malaysia') &&
    source.includes('Thailand') &&
    source.includes('Sri Lanka'),
);

expect(
  'docs/learn/collections/free-training-in-your-country.html',
  'country guide is missing the Germany-origin or Finland-origin open route',
  (source) =>
    source.includes(
      '/docs/learn/courses/career-and-regional/ai-campus-germany',
    ) &&
    source.includes('/docs/learn/courses/career-and-regional/openhpi') &&
    source.includes('/docs/learn/courses/coding-foundations/full-stack-open') &&
    source.includes('German-language learners worldwide') &&
    source.includes('Finland and learners worldwide'),
);

// Diagrams are rendered client-side; no-JS readers must still get the
// accTitle/accDescr content (src/theme/Mermaid swizzle).
expect(
  'docs/skills/designing-ai-boundaries.html',
  'remaining Mermaid diagrams need a no-JS fallback with their accessible title',
  (source) =>
    source.includes('mermaid-noscript') &&
    source.includes('A bounded model-backed feature'),
);

expect(
  'docs/tools.html',
  'the redundant wide tool-category Mermaid remains in the rendered page',
  (source) =>
    !source.includes('Choosing a tool category') &&
    !source.includes('mermaid-noscript'),
);

// Generated fallback markup must become useful prose without treating authored
// literal HTML examples as markup or changing their section identities.
const proseProvenance = auditSearchBodyProvenance({
  buildRoot,
  siteDir: projectRoot,
  contexts: SEARCH_CONTEXTS,
  maxCharacters: GLOBAL_BODY_DOCUMENT_MAX_CHARS,
});
errors.push(...proseProvenance.issues);
console.log(`Search body provenance: ${proseProvenance.matchedBodies}/${proseProvenance.bodyRecords} exact sections across ${proseProvenance.indexes} indexes; ${proseProvenance.diagrams} complete no-script diagrams, ${proseProvenance.authoredControls} authored HTML controls.`);

// Search architecture, measured 2026-07-26.
//
// The complete root index backs /search and its "Everywhere" option. Navbar
// search loads only the current docs section, cutting the usual slow-connection
// transfer from 1.52 MiB gzip to 27–312 KiB. The root remains intentionally
// complete because discovering a tool from a tutorial, or an opportunity from
// a tool page, is core product behavior.
//
// The post-build compactor removes only duplicated manual-navigation sections
// and full text from link-list landing pages. Landing-page titles, descriptions
// and headings stay indexed, as do all teaching prose and evidence on detail
// pages. Lunr ranking does not use stored match coordinates, so one coordinate
// per term/document is retained for a real highlighted excerpt instead of every
// repeated occurrence.
//
// Before this architecture: 1.88 MiB gzip (94% of the then-budget), with noisy
// "Related" / "Next step" hits. After: 1.52 MiB gzip globally, and no section
// shard above 0.32 MiB. The checks below report size while strictly validating
// structure and representative queries, so a smaller but less useful index
// cannot pass and a larger useful one is not rejected solely for growth.
//
// This number is a RATCHET, not a bandwidth calculation: it has always been set
// just above the measured size so unexplained growth turns the build red. It
// did its job on 2026-07-28, and this is the written justification for moving
// it, which the ratchet exists to force.
//
//   before this round : 1807 KiB (99% of 1817)
//   after             : 1838 KiB (+31 KiB, +1.7%)
//
// What bought the 31 KiB: a `## Short answer` on the 22 chooser pages that had
// none, taking answer-first coverage from 22/44 to 44/44 — the single fix this
// round exists for — plus a cognitive-accessibility section, a Teaches column,
// and four corrected evidence claims. Against that, per-leaf catalog link lists
// were REMOVED from the biggest choosers, so navigation prose went down while
// teaching prose went up. That is the trade this reference should make visible.
//
// It is also the least load-bearing of the two budgets here. This root index
// backs only /search and its "Everywhere" option; navbar search loads one
// section shard, and all eight shards remain at or below 85% of their own
// unchanged 512 KiB ceiling. The common slow-connection path did not regress.
//
// Re-ratcheted to 1850 KiB: measured + 12 KiB of headroom, deliberately tight
// so the next unexplained growth is caught within roughly one content wave.
//
// Raised 2026-08-03, 1850 -> 1900 KiB, and this growth is EXPLAINED: the 729
// landscape catalogue entries joined the root index as title+breadcrumb
// documents. Measured cost: 41 KiB gzip for all 729 (about 57 bytes each),
// taking the index from 1836 to 1877 KiB — the index was already at 99%
// before they arrived, so the trip was imminent either way. What the bytes
// buy: entry-name findability in search went 16/57 -> 57/57 on the
// findability fixture; before this a reader could not find "Termux" by
// typing Termux. The first version also indexed every summary as prose and
// cost 184 KiB (109% of budget) — rejected; the landscape filter already
// searches summaries without shipping an index of them. Navbar section
// shards are untouched, so the common slow-connection path did not move.
// 23 KiB of headroom, same deliberately-tight policy as before.
// 1900 -> 1925 on 2026-08-03: the five maintainer-requested answer pages
// (where-to-learn, university courses, when-stuck, after-first-course,
// working developers) pushed the root index 1 KiB over. Same deliberately
// tight policy: ~24 KiB headroom, and the next trip gets its own argument.
// 1925 -> 1990 on 2026-08-04, for the commissioned full-ecosystem audit, and
// this is the argument rather than a nudge.
//
// The audit adds dated, verified access facts to entries that already exist —
// free browser compute, ECTS credit for free MOOCs, cash grant rounds with
// deadlines, contributor travel reimbursement. 979 entities are in scope, so
// this index will keep growing for the duration and a per-wave 4 KiB skirmish
// would be theatre.
//
// The reader cost is bounded and worth stating plainly, because this budget
// exists for people on slow connections: this index backs ONLY /search and its
// "Everywhere" option. Navbar search loads a single section shard, and those
// shards are untouched by this change and remain within their own unchanged
// 512 KiB reference — the common slow-connection path does not move. What a
// reader gets for the extra bytes is that the opportunities the audit finds
// are findable by search at all.
//
// The 65 KiB granted here is sized for the audit, not open-ended. WHEN THE
// AUDIT COMPLETES, re-measure and ratchet back to measured + ~12 KiB, which
// is the tight policy every earlier note on this constant set. The audit's
// position was kept in a working file that is not in this repository: before
// ratcheting, re-measure against the current corpus.
// 1990 -> 1991 on 2026-08-08: B151 separated four independently verified
// Cole Medin resources. Their required name-only catalogue documents put the
// root index 79 bytes over; one KiB is the smallest discrete adjustment. The
// section shards and their 512 KiB ceilings remain unchanged.
// 1991 -> 2004 on 2026-08-08: B167 adds two independently verified DataCamp
// opportunities to the root-only catalogue index. The final built root index
// measures 1991.2 KiB; 2004 preserves the audit's deliberately tight ~12 KiB
// headroom. Section shards retain their unchanged 512 KiB ceilings, so navbar
// search's common transfer path does not grow with this allowance.
// 2004 -> 2017 on 2026-08-10: Top-100 audits T022–T024 added one verified
// partner-certification catalogue entry and refreshed two existing entries.
// The root-only index now measures 2004.2 KiB; 2017 restores the same ~12 KiB
// audit headroom. All section shards retain their unchanged 512 KiB ceilings.
// 2017 -> 2032 on 2026-08-10: Top-100 audits T025–T034 added durable child
// entries for training, developer tooling, communities, travel support and
// knowledge resources. The root-only index now measures 2019.8 KiB; 2032
// preserves the same ~12 KiB audit headroom without changing section shards.
// 2032 -> 2176 on 2026-08-10: the first 40 Top-100 items established the
// campaign's measured catalogue growth, and T035–T040 already moved the root
// index to 2033.5 KiB. This bounded temporary ceiling covers the remaining 60
// reviews without per-checkpoint budget churn. Navbar section shards keep
// their unchanged 512 KiB ceilings. When TOP100-2026-08 reaches 100/100,
// re-measure and ratchet this root-only ceiling back to measured + ~12 KiB.
// 2176 -> 2200 on 2026-08-10 for C014's nine independently verified
// country routes. The detached production build measures 2187.1 KiB;
// 2200 preserves the existing ~12 KiB root-only margin. Every section shard
// remained under its former 512 KiB slow-connection ceiling.
//
// Current policy: these historical limits are advisory telemetry. Search
// structure, compaction, context isolation and representative query results
// remain strict; useful indexed content is not rejected solely for growth.
// 2026-08-31: +24.6 KiB gzip (+1.05%, measured by stripping the field back out
// of the built index) buys a summary line on the 451 docs pages. Before it, a
// page that matched only on its title rendered as a bare name — 101 of 190
// resolvable winning rows across the six frozen benchmark corpora, 90 of them
// in the top five. Catalogue summaries were NOT added: they cost +121 KiB and
// the same trade was measured and rejected twice, for readers on metered
// connections.
const GZIPPED_SEARCH_INDEX_ADVISORY_THRESHOLD = 2200 * 1024;
const GZIPPED_CONTEXT_INDEX_ADVISORY_THRESHOLD = 0.5 * 1024 * 1024;
// A single body section this long is not prose: it is a generated block being
// indexed as one. On 2026-09-20, 841,547 characters — 71.5% of the
// Learning-resources shard's body text — were two ShelfLandscape card dumps on
// the only two shelf pages that are not landing pages, none of it on screen
// until a reader opened a <details>. The fix was a stable class
// ('.shelf-entry') in docusaurus.config.ts's ignoreCssSelectors; this stops the
// next one arriving unnoticed. The longest AUTHORED section in any shard today
// is 7,307 characters (/docs/learn/use-coding-agents-safely), then 6,182
// (skills) and 5,233 (handbook); 20,000 leaves 2.7x headroom, so this catches a
// dump, not a long lesson. Raise it with a measurement, never to make a build
// pass.
const SHARD_BODY_SECTION_CEILING = 20000;
const MINIMUM_SEARCHABLE_PAGES = 380;
const NAVIGATION_SECTION_TITLES = new Set([
  'Further reading',
  'Next',
  'Next step',
  'Related',
  'Related learning',
  'See also',
]);
const SEARCH_PROBES = [
  ['screen reader', '/docs/learn/collections/accessible-ai-coding'],
  [
    'library card',
    '/docs/opportunities/smart-budget/your-library-card-is-a-free-tier',
  ],
  [
    'sql injection',
    '/docs/tutorials/data-and-apis/add-a-small-sqlite-database',
  ],
  ['protect api key', '/docs/tutorials/basics/protect-an-api-key'],
  [
    'travel grants',
    '/docs/opportunities/funding-grants/conference-travel-grants',
  ],
  ['catch ai wrong', '/docs/tutorials/first-steps/catch-the-ai-being-wrong'],
  [
    'indirect prompt injection',
    '/docs/learn/research-evidence/injecagent',
  ],
  [
    'honest opportunity application',
    '/docs/tutorials/share/prepare-an-honest-opportunity-application',
  ],
  [
    'public data license snapshot',
    '/docs/tutorials/data-and-apis/use-a-public-data-api-safely',
  ],
];

function readSearchIndex(relativePath) {
  const file = path.join(buildRoot, relativePath);
  if (!fs.existsSync(file)) {
    errors.push(`${relativePath}: expected search index is missing`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    errors.push(`${relativePath}: invalid search index JSON (${error.message})`);
    return null;
  }
}

function searchIndexFilename(searchPath = '') {
  return `search-index${
    searchPath ? `-${searchPath.replaceAll('/', '-')}` : ''
  }.json`;
}

function isWithinSearchContext(url, searchPath) {
  const marker = `/${searchPath}`;
  return url.endsWith(marker) || url.includes(`${marker}/`);
}

function referencedDocument(partition, result) {
  return partition.documents.find(
    (document) => document.i.toString() === result.ref,
  );
}

const searchIndexSizes = [];
const expectedSearchIndexes = [
  {label: 'Everywhere', path: ''},
  ...SEARCH_CONTEXTS,
];
const loadedSearchIndexes = new Map();
// The navbar and /search tell a reader what the index they are about to
// download weighs ("Loading search (2.8 MB)…", src/lib/searchDownloadSize.ts),
// from the file plugins/scalable-search.js writes after compacting. A number
// told to someone on prepaid data has to be the real one, so each is checked
// below against the gzip size of the index this build ships — measured the
// same way, by gzipSync at its default level.
const toldSearchSizes = (() => {
  const file = path.join(buildRoot, SEARCH_SIZES_FILE);
  if (!fs.existsSync(file)) {
    errors.push(`${SEARCH_SIZES_FILE}: missing — the search box cannot say what loading search costs`);
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    errors.push(`${SEARCH_SIZES_FILE}: invalid JSON (${error.message})`);
    return {};
  }
})();

for (const context of expectedSearchIndexes) {
  const relativePath = searchIndexFilename(context.path);
  const file = path.join(buildRoot, relativePath);
  const searchIndex = readSearchIndex(relativePath);
  if (!searchIndex) {
    continue;
  }
  loadedSearchIndexes.set(context.path, searchIndex);

  // This outline is useful native reader navigation, not article prose.
  // Its repeated first-section prefix previously displaced introductions and
  // appeared as snippets across every documentation search context.
  const mobileOutlineBodies = (searchIndex[4]?.documents ?? []).filter(
    (document) => /^On this page\s*⌄/u.test(document.t ?? ''),
  );
  if (mobileOutlineBodies.length > 0) {
    errors.push(`${relativePath}: ${mobileOutlineBodies.length} body section(s) begin with phone-outline navigation instead of article prose`);
  }

  const contents = fs.readFileSync(file);
  const compressedSize = gzipSync(contents).length;
  try {
    const stages = [false, true].map((body) => {
      const name = transportFilename(relativePath, body);
      const bytes = fs.readFileSync(path.join(buildRoot, name));
      return {name, bytes, gzip: gzipSync(bytes).length, decoded: decodeSearchTransport(JSON.parse(bytes))};
    });
    if (!isDeepStrictEqual(stages.flatMap((stage) => stage.decoded), searchIndex)) {
      errors.push(`${relativePath}: staged search transport does not restore the complete canonical index exactly`);
    }
    const wireSize = stages.reduce((sum, stage) => sum + stage.gzip, 0);
    if (toldSearchSizes[context.path] !== wireSize) {
      errors.push(`${SEARCH_SIZES_FILE}: tells readers ${toldSearchSizes[context.path]} bytes for ${relativePath}, but both transport stages total ${wireSize} bytes gzip`);
    }
    const statedStages = JSON.parse(fs.readFileSync(path.join(buildRoot, SEARCH_STAGES_FILE)))[context.path];
    if (statedStages?.initial !== stages[0].gzip || statedStages?.body !== stages[1].gzip) {
      errors.push(`${SEARCH_STAGES_FILE}: initial/body bytes disagree for ${relativePath}`);
    }
    // A previously opened worker still requests v1, so compatibility files
    // and the byte estimates it reads must remain complete and truthful.
    const legacy = [false, true].map((body) => {
      const bytes = fs.readFileSync(path.join(buildRoot, transportFilename(relativePath, body, 1)));
      const encoded = JSON.parse(bytes);
      if (encoded.format !== 1) throw new Error('Legacy search asset changed format');
      return {gzip: gzipSync(bytes).length, decoded: decodeSearchTransport(encoded)};
    });
    if (!isDeepStrictEqual(legacy.flatMap((stage) => stage.decoded), searchIndex)) errors.push(`${relativePath}: legacy search compatibility is incomplete`);
    const legacySizes = JSON.parse(fs.readFileSync(path.join(buildRoot, LEGACY_SEARCH_SIZES_FILE)));
    const legacyStages = JSON.parse(fs.readFileSync(path.join(buildRoot, LEGACY_SEARCH_STAGES_FILE)))[context.path];
    if (legacySizes[context.path] !== legacy[0].gzip + legacy[1].gzip || legacyStages?.initial !== legacy[0].gzip || legacyStages?.body !== legacy[1].gzip) errors.push(`${relativePath}: legacy search byte manifests disagree`);
    if (stages.some((stage) => JSON.parse(stage.bytes).format !== FORMAT)) errors.push(`${relativePath}: current search asset has a stale format`);
    searchIndexSizes.push(`${context.label} wire: ${(stages[0].gzip / 1024).toFixed(0)} KiB initial + ${(stages[1].gzip / 1024).toFixed(0)} KiB full-text; ${(wireSize / 1024).toFixed(0)} KiB total gzip`);
    const advisory = searchTransferAdvisory({
      label: context.label,
      filename: relativePath,
      wireSize,
      advisoryThreshold: context.path ? GZIPPED_CONTEXT_INDEX_ADVISORY_THRESHOLD : GZIPPED_SEARCH_INDEX_ADVISORY_THRESHOLD,
    });
    if (advisory) advisories.push(advisory);
  } catch (error) {
    errors.push(`${relativePath}: missing or invalid progressive search transport (${error.message})`);
  }
  searchIndexSizes.push(
    `${relativePath} (readable/legacy artifact): ${(contents.length / 1024 / 1024).toFixed(
      2,
    )} MiB raw, ${(compressedSize / 1024).toFixed(
      0,
    )} KiB gzip; current browser transfer is measured above`,
  );

  {
    const hugeBodyDocuments = searchIndex
      .flatMap((partition) => partition.documents)
      .filter((document) => typeof document.t === 'string' && document.t.length > SHARD_BODY_SECTION_CEILING)
      .sort((left, right) => right.t.length - left.t.length);
    if (hugeBodyDocuments.length > 0) {
      const longest = hugeBodyDocuments[0].t.length;
      errors.push(
        `${relativePath}: ${hugeBodyDocuments.length} body section(s) over ${SHARD_BODY_SECTION_CEILING} characters (longest ${longest} on ${hugeBodyDocuments[0].u}) — a generated block is being indexed as prose; give the component a stable class and add it to ignoreCssSelectors in docusaurus.config.ts, as '.shelf-entry' does`,
      );
    }
  }

  for (const partition of searchIndex) {
    if (partition.index.invertedIndex.some(([term]) => term === '')) {
      errors.push(`${relativePath}: empty Lunr term was not compacted`);
    }
    for (const [, posting] of partition.index.invertedIndex) {
      for (const [field, documents] of Object.entries(posting)) {
        if (field === '_index') {
          continue;
        }
        for (const metadata of Object.values(documents)) {
          if (metadata.position?.length > 1) {
            errors.push(
              `${relativePath}: a Lunr posting stores more than one match position`,
            );
            break;
          }
        }
      }
    }
  }

  if (context.path) {
    const escapedDocuments = searchIndex
      .flatMap((partition) => partition.documents)
      .filter((document) => !isWithinSearchContext(document.u, context.path));
    if (escapedDocuments.length > 0) {
      errors.push(
        `${relativePath}: ${escapedDocuments.length} document(s) escape the ${context.path} context`,
      );
    }
  }
}

const globalSearchIndex = loadedSearchIndexes.get('');
if (globalSearchIndex) {
  const titleDocuments = globalSearchIndex[0]?.documents ?? [];
  const oversizedBodyDocuments = (
    globalSearchIndex[4]?.documents ?? []
  ).filter((document) => document.t.length > GLOBAL_BODY_DOCUMENT_MAX_CHARS);
  if (oversizedBodyDocuments.length > 0) {
    errors.push(
      `search-index.json: ${oversizedBodyDocuments.length} body section(s) exceed the ${GLOBAL_BODY_DOCUMENT_MAX_CHARS}-character global cap`,
    );
  }
  if (titleDocuments.length < MINIMUM_SEARCHABLE_PAGES) {
    errors.push(
      `search-index.json: only ${titleDocuments.length} searchable pages, expected at least ${MINIMUM_SEARCHABLE_PAGES}`,
    );
  }

  const contextualTitles = SEARCH_CONTEXTS.flatMap(
    (context) => loadedSearchIndexes.get(context.path)?.[0]?.documents ?? [],
  );
  const globalUrls = new Set(titleDocuments.map((document) => document.u));
  for (const [route, aliases] of Object.entries(SEMANTIC_SEARCH_ALIASES)) {
    const document = titleDocuments.find((candidate) =>
      candidate.u.endsWith(route),
    );
    if (!document) {
      errors.push(`search-index.json: aliased canonical page '${route}' is missing`);
    } else if (aliases.some((alias) => document.t.includes(alias))) {
      errors.push(
        `search-index.json: indexing-only aliases leaked into the display title for '${route}'`,
      );
    }
  }
  for (const page of SYNTHETIC_SEARCH_PAGES) {
    const document = titleDocuments.find((candidate) =>
      candidate.u.endsWith(page.route),
    );
    if (!document || document.t !== page.title) {
      errors.push(
        `search-index.json: synthetic canonical page '${page.route}' is missing its authored display title`,
      );
    }
    // ...and the route it names must exist. Nothing checked this, and
    // '/made-by/mongodb' sat in the list for eighteen days pointing at a page
    // that was never built: data/entities.json holds sixteen organisations
    // and MongoDB is not one of them. A reader searching "mongodb" was
    // offered a result that 404s, which is worse than no result — it says the
    // site covers something it does not.
    const routeFile = page.route.replace(/^\//, '');
    const builtAsFile = path.join(projectRoot, 'build', `${routeFile}.html`);
    const builtAsDirectory = path.join(projectRoot, 'build', routeFile, 'index.html');
    if (!fs.existsSync(builtAsFile) && !fs.existsSync(builtAsDirectory)) {
      errors.push(
        `search-index.json: synthetic search result '${page.route}' points at a route that was never built`,
      );
    } else if (page.route === '/explore' || page.route.startsWith('/explore/')) {
      // The /explore pages (registered 2026-09-29) are titled from their area
      // labels, which live in src/lib/landscapeFilter.ts: the search result
      // must say what the page itself says, so a renamed area cannot leave a
      // stale title in the index.
      const html = fs.readFileSync(fs.existsSync(builtAsFile) ? builtAsFile : builtAsDirectory, 'utf8');
      const raw = html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? '';
      const builtTitle = raw
        .replace(/&amp;/g, '&')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+\|\s+[^|]+$/, '');
      if (builtTitle !== page.title) {
        errors.push(
          `search-index.json: synthetic search result '${page.route}' is titled '${page.title}', but the page's own title is '${builtTitle}'`,
        );
      }
    }
  }
  // ...and every /explore page the explore-pages plugin built is one of them
  // (2026-09-29), so a page a view adds is findable by its title, not only
  // through the footer and the navbar.
  // CHANGED 2026-11-01 (words and aliases): the list is data now
  // (data/search-aliases.json `pages`, read by plugins/scalable-search.js
  // into the same SYNTHETIC_SEARCH_PAGES); only the message names the file.
  {
    const manifestFile = path.join(projectRoot, '.docusaurus', 'explore-pages', 'default', 'routes-manifest.json');
    const registered = fs.existsSync(manifestFile)
      ? (JSON.parse(fs.readFileSync(manifestFile, 'utf8')).views ?? []).flatMap((view) => view.routes ?? [])
      : [];
    const unsearchable = registered.filter((route) => !SYNTHETIC_SEARCH_PAGES.some((page) => page.route === route));
    if (unsearchable.length > 0) {
      errors.push(
        `search-index.json: ${unsearchable.length} built /explore page(s) are in no search result (${unsearchable.slice(0, 5).join(', ')}): add each to data/search-aliases.json \`pages\` with its page title`,
      );
    }
  }

  // Every person on /people must be findable by typing their name. Until
  // 2026-09-03 none of them were: the route carried ZERO documents while all
  // 729 catalogue entries were indexed, so a reader who had heard a name could
  // not learn whether this site covers them. Asserting the COUNT rather than
  // the mere presence of the derivation is the point — a derivation that
  // silently emits a subset looks identical to one that works.
  {
    const peopleFile = path.join(projectRoot, 'data', 'people.json');
    const roster = JSON.parse(fs.readFileSync(peopleFile, 'utf8')).people;
    const missing = roster.filter((person) => {
      const url = `/people?q=${encodeURIComponent(person.name)}`;
      return !titleDocuments.some(
        (document) => document.u.endsWith(url) && document.t === person.name,
      );
    });
    if (missing.length > 0) {
      errors.push(
        `search-index.json: ${missing.length} of ${roster.length} people are not findable by name` +
          ` (e.g. ${missing.slice(0, 3).map((person) => person.name).join(', ')})`,
      );
    }
  }
  const contextualUrls = new Set(
    contextualTitles.map((document) => document.u),
  );
  const missingFromContexts = [...globalUrls].filter(
    (url) =>
      !contextualUrls.has(url) &&
      !SYNTHETIC_SEARCH_PAGES.some((page) => url.endsWith(page.route)) &&
      // Landscape catalogue entries (/landscape?q=<name>) are root-index-only
      // BY DESIGN: they are not pages, but generated filtered views of the one
      // /landscape page, and the navbar's per-section contexts are docs-scoped
      // on purpose so the common slow-connection path stays small. The
      // partition invariant this check protects — every DOCS page reachable
      // from its section shard — is untouched by them, and quietly adding all
      // those rows to a section shard would break the size property
      // the contexts exist for.
      //
      // /people?q=<name> is the same construction for the same reason: 310
      // generated filtered views of the one /people page. The count of them
      // is asserted directly just above, so exempting them here removes them
      // from a partition rule they were never pages under — it does not stop
      // anything from noticing if the derivation breaks.
      !/\/(?:landscape|people)\?q=/.test(url),
  );
  if (
    missingFromContexts.length > 0 ||
    contextualTitles.length !== contextualUrls.size
  ) {
    errors.push(
      `search contexts do not partition the complete catalog: ${missingFromContexts.length} global page(s) missing, ${
        contextualTitles.length - contextualUrls.size
      } duplicate page(s)`,
    );
  }

  const headings = globalSearchIndex[1]?.documents ?? [];
  const contentSections = globalSearchIndex[4]?.documents ?? [];
  const navigationDocuments = [
    ...headings.filter((document) =>
      NAVIGATION_SECTION_TITLES.has(document.t?.trim()),
    ),
    ...contentSections.filter((document) =>
      NAVIGATION_SECTION_TITLES.has(document.s?.trim()),
    ),
  ];
  if (navigationDocuments.length > 0) {
    errors.push(
      `search-index.json: ${navigationDocuments.length} repeated navigation section(s) remain searchable`,
    );
  }

  const docsRoot = path.join(projectRoot, 'docs');
  const basePrefix =
    titleDocuments.find((document) => document.u.includes('/docs/'))?.u.split(
      '/docs/',
    )[0] ?? '';
  for (const source of fs
    .readdirSync(docsRoot, {recursive: true})
    .filter((file) => /(^|\/)index\.mdx?$/.test(file))) {
    const directory = path.posix.dirname(source.replaceAll(path.sep, '/'));
    const url = `${basePrefix}/docs/${directory}`;
    if (!globalUrls.has(url)) {
      errors.push(`${source}: landing page title is missing from global search`);
    }
    if (contentSections.some((document) => document.u === url)) {
      errors.push(
        `${source}: link-list landing-page prose remains in full-text search`,
      );
    }
  }

  const searchablePartitions = [0, 1, 2, 4].map((partitionIndex) => ({
    documents: globalSearchIndex[partitionIndex].documents,
    index: lunr.Index.load(globalSearchIndex[partitionIndex].index),
  }));
  for (const [query, expectedUrlSuffix] of SEARCH_PROBES) {
    const found = searchablePartitions.some((partition) =>
      partition.index
        .search(query)
        .slice(0, 20)
        .some((result) =>
          referencedDocument(partition, result)?.u.endsWith(expectedUrlSuffix),
        ),
    );
    if (!found) {
      errors.push(
        `search-index.json: query "${query}" does not find ${expectedUrlSuffix} in the top 20 of any search partition`,
      );
    }
  }
}

{
  const {LLMS_TXT_SECTIONS} = require('../plugins/llms-txt.js');
  const llmsTxt = read('llms.txt');
  const llmsFull = read('llms-full.txt');
  const configSource = fs.readFileSync(
    path.join(projectRoot, 'docusaurus.config.ts'),
    'utf8',
  );
  const titleMatch = configSource.match(/title:\s*'([^']+)'/);
  const siteTitle = titleMatch ? titleMatch[1] : 'AI Coding for All';
  const origin = 'https://yueyuel.github.io';
  const baseUrl = '/ai-coding-for-all';

  if (llmsTxt) {
    if (!llmsTxt.startsWith(`# ${siteTitle}\n`)) {
      errors.push(
        `llms.txt: expected an H1 matching the site title (${siteTitle})`,
      );
    }
    if (!/^# .+\n\n> .+/s.test(llmsTxt)) {
      errors.push(
        'llms.txt: expected the llmstxt.org shape (H1, then a blockquote summary)',
      );
    }
    for (const heading of LLMS_TXT_SECTIONS) {
      if (!llmsTxt.includes(`\n## ${heading}\n`)) {
        errors.push(`llms.txt: missing required H2 "${heading}"`);
      }
    }
    const listItems = [
      ...llmsTxt.matchAll(/^- \[[^\]]+\]\((https?:[^)]+)\)/gm),
    ];
    if (listItems.length < 20) {
      errors.push(
        `llms.txt: expected a curated index of site routes, found ${listItems.length} links`,
      );
    }
    if (listItems.length > 800) {
      errors.push(
        `llms.txt: looks like a catalogue dump (${listItems.length} links); this file must stay an index`,
      );
    }
    const siteLinks = listItems
      .map((match) => match[1])
      .filter((href) => href.startsWith(`${origin}${baseUrl}`));
    if (siteLinks.length === 0) {
      errors.push(
        'llms.txt: expected absolute site URLs (origin + baseUrl), found none',
      );
    }
    const missingTargets = [];
    for (const href of siteLinks) {
      if (href.endsWith('.txt')) {
        const fileName = href.slice(href.lastIndexOf('/') + 1);
        if (!fs.existsSync(path.join(buildRoot, fileName))) {
          missingTargets.push(href);
        }
        continue;
      }
      const rel = href
        .slice(`${origin}${baseUrl}`.length)
        .replace(/^\//, '')
        .replace(/\/+$/, '');
      const htmlFile = rel
        ? path.join(buildRoot, `${rel}.html`)
        : path.join(buildRoot, 'index.html');
      const indexFile = rel
        ? path.join(buildRoot, rel, 'index.html')
        : path.join(buildRoot, 'index.html');
      if (!fs.existsSync(htmlFile) && !fs.existsSync(indexFile)) {
        missingTargets.push(href);
      }
    }
    if (missingTargets.length > 0) {
      errors.push(
        `llms.txt: ${missingTargets.length} link(s) do not resolve to a built page: ${missingTargets.slice(0, 8).join(', ')}${missingTargets.length > 8 ? '…' : ''}`,
      );
    }
    notes.push(
      `llms.txt is ${Buffer.byteLength(llmsTxt, 'utf8')} bytes (~${Math.round(Buffer.byteLength(llmsTxt, 'utf8') / 4)} tokens) with ${listItems.length} index links`,
    );
  }

  if (llmsFull) {
    const head = llmsFull.slice(0, 2500);
    if (!/^# .+/m.test(head) || !/>\s*Scope/i.test(head)) {
      errors.push(
        'llms-full.txt: expected a scope statement in the opening lines',
      );
    }
    if (!/this file includes/i.test(head) || !/deliberately omits/i.test(head)) {
      errors.push(
        'llms-full.txt: opening lines must say what the file includes and what it deliberately omits',
      );
    }
    if (!/landscape/i.test(head)) {
      errors.push(
        'llms-full.txt: scope statement must mention the Landscape catalogue',
      );
    }
    if (!llmsFull.includes('## Landscape directory (summaries only)')) {
      errors.push(
        'llms-full.txt: missing the summarised Landscape directory section',
      );
    }
    if (
      !llmsFull.includes('How AI coding models actually work') ||
      !llmsFull.includes('A large language model (an LLM) is a program trained')
    ) {
      errors.push(
        'llms-full.txt: expected inlined handbook Markdown (generator did not read doc bodies)',
      );
    }
    const fullBytes = Buffer.byteLength(llmsFull, 'utf8');
    const indexBytes = Buffer.byteLength(llmsTxt, 'utf8');
    if (fullBytes <= indexBytes) {
      errors.push(
        'llms-full.txt: should be larger than the curated index',
      );
    }
    notes.push(
      `llms-full.txt is ${fullBytes} bytes (~${Math.round(fullBytes / 4)} tokens)`,
    );
  }
}

for (const size of searchIndexSizes) {
  console.log(`search index — ${size}`);
}
// The breadcrumb names the subject.
//
// sidebars.ts declares each section as an autogenerated tree, which makes
// docs/<section>/index.md a sibling of the categories rather than their
// parent — so until src/theme/DocBreadcrumbs was ejected, no doc page named
// where it sat, in the trail OR in the BreadcrumbList a search engine
// reads. An ejected file can be re-diffed back to upstream on a Docusaurus
// upgrade, so this asserts the rendered result rather than the source.
//
// Since 2026-11-11 the first crumb is the page's SUBJECT, the header's own
// word (src/data/siteNav.ts), not the docs folder's name: a course sits
// under "Learn" (it read "Resources"), a tutorial under "Start here" and
// then "Tutorials", a community under "People". A subject's front door
// carries no crumb repeating itself; a section index that is not the front
// door (the learning guides) starts with its subject like any other page.
{
  const trail = (source) => {
    const script = source.match(/"@type":"BreadcrumbList"[\s\S]*?<\/script>/);
    return script ? [...script[0].matchAll(/"name":"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]) : [];
  };
  for (const [page, ...crumbs] of [
    ['docs/tools/editors/github-copilot.html', 'Tools'],
    ['docs/learn/courses.html', 'Learn'],
    ['docs/learn.html', 'Learn'],
    ['docs/opportunities/model-apis/groq.html', 'Opportunities'],
    ['docs/tutorials/first-steps.html', 'Start here', 'Tutorials'],
    ['docs/start-here/how-we-verify.html', 'Start here'],
    ['docs/learn/forums-qa.html', 'People'],
    ['docs/opportunities/communities.html', 'People'],
  ]) {
    // A missing file is not a silent skip here: read() reports
    // "expected build output is missing" and returns '', so renaming one of
    // these pages fails loudly rather than quietly stopping the check.
    expect(
      page,
      `breadcrumb trail must start with '${crumbs.join(' › ')}' — DocBreadcrumbs has drifted back to upstream, which cannot see the subject, or src/data/siteNav.ts no longer owns this page`,
      (source) => crumbs.every((crumb, index) => trail(source)[index] === crumb) && trail(source).length > crumbs.length,
    );
  }
  for (const index of ['docs/tools.html', 'docs/start-here/paths/the-full-path.html']) {
    expect(
      index,
      "a subject's front door must not carry a crumb naming its own subject",
      (source) => trail(source).length >= 1 && !['Tools', 'Start here'].includes(trail(source)[0]),
    );
  }
}

// Every topic route lands on a built page, and on the heading it names.
//
// src/lib/topicRoutes.ts is read by /landscape and /learning, and both render
// its links only after a reader picks a topic — after hydration, from URL
// state. The server HTML carries none of them, so Docusaurus's broken-link
// and broken-anchor checks never see one: a renamed page or a reworded
// heading would leave the strip pointing at nothing, and the build green.
// That mattered less while every route was a whole page. Since 2026-09-18
// one names a heading (model-customization ->
// #how-it-learned-to-follow-instructions), and a heading is the thing
// people reword.
{
  const source = fs.readFileSync(path.join(projectRoot, 'src', 'lib', 'topicRoutes.ts'), 'utf8');
  const targets = [...source.matchAll(/^\s*to:\s*'([^']+)',?\s*$/gm)].map((match) => match[1]);
  const labels = [...source.matchAll(/^\s*label:\s*'/gm)].length;
  const deadTopicRoute = (target) => {
    const url = new URL(target, 'https://hub.invalid');
    const relative = decodeURI(url.pathname).replace(/^\/+/, '').replace(/\/+$/, '');
    const file = [`${relative}.html`, `${relative}/index.html`]
      .map((candidate) => path.join(buildRoot, candidate))
      .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!file) return 'no built page';
    const fragment = url.hash ? decodeURIComponent(url.hash.slice(1)) : '';
    // The whole id value, quoted or not — see hasIdAttribute above for why
    // a prefix match is not enough.
    const value = escapeRegExp(fragment);
    if (
      fragment &&
      !new RegExp(`\\sid=(?:"${value}"|'${value}'|${value}(?=[\\s>]))`).test(
        fs.readFileSync(file, 'utf8'),
      )
    ) {
      return `no #${fragment} on that page`;
    }
    return null;
  };
  // Controls, run every time: a missing page and a missing heading on a real
  // page are both reported, and the parse found one target per entry — a
  // reformatted map that this regex reads as empty must not pass as clean.
  for (const [target, why] of [
    ['/docs/no-such-page-validate-build-control', 'a page that does not exist'],
    ['/docs/handbook/understand/how-ai-coding-models-actually-work#no-such-heading-control', 'a heading that does not exist'],
  ]) {
    if (deadTopicRoute(target) === null) {
      errors.push(`validate-build self-check: the topic-route check passed ${why} (${target})`);
    }
  }
  if (targets.length === 0 || targets.length !== labels) {
    errors.push(
      `src/lib/topicRoutes.ts: read ${targets.length} \`to:\` targets for ${labels} labels — keep each entry as one \`to: '...'\` line and one \`label: '...'\` line so this check can read it`,
    );
  }
  const dead = targets
    .map((target) => [target, deadTopicRoute(target)])
    .filter(([, why]) => why);
  for (const [target, why] of dead) {
    errors.push(`src/lib/topicRoutes.ts: ${target} — ${why}; the strip on /landscape and /learning would link nowhere`);
  }
  notes.push(`topic routes: ${targets.length} checked against built pages and anchors`);
}

checkPillarAnchors();

for (const note of notes) {
  console.log(`note: ${note}`);
}
for (const advisory of advisories) {
  console.warn(`advisory: ${advisory}`);
}

if (errors.length > 0) {
  console.error(`Build validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Build validation passed: ${sweptPages} pages swept for landmarks, headings, IDs, image alt text and skip links, plus the five-stage guided route, classified navigator list, search size telemetry, sharding, compaction and query checks, and generated llms.txt / llms-full.txt.`,
  );
}
