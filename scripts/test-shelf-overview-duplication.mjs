// CHECK — an overview may name its default; it may not re-list the shelf.
//
// ShelfLandscape already renders every entry from data/landscape-source. A
// hand-written table of those same entries elsewhere on the page becomes a
// second catalogue: it drifts when the data changes, and it makes the reader
// scan the inventory twice. That is the thing worth failing a build over.
//
// WHY THIS CHECK WAS NARROWED, 2026-08-31. Its first version failed on ANY
// occurrence of a shelf entry's name in authored prose, including inside a
// link. Applied to 29 pages, that banned the one device this site has for
// expressing an opinion. `scripts/validate-answer-coverage.mjs` requires every
// docs index page to open with `## Short answer` and calls it "the one device
// on this site that expresses an opinion"; the two gates cannot both be
// obeyed, so twenty Short answers were rewritten to name nothing:
//
//   "Once you can write a little code, start with Exercism. It is free,
//    learning-oriented, and adds human mentoring instead of ranking you."
//   became
//   "Once you can write a small function, choose a learning-oriented exercise
//    route with feedback rather than a leaderboard if ranking distracts you."
//
// The second sentence answers no question. It restates the chooser's own
// group names, which is the failure mode the whole overview rebuild existed to
// remove. The rule was also arbitrary in effect rather than in principle: the
// courses page may still recommend freeCodeCamp, only because freeCodeCamp
// happens to be shelved under learning-platforms rather than under courses.
//
// So the subject of the check is now SHAPE, not mention. A table is the
// inventory shape; a sentence and a short decision list are editorial. Naming
// two defaults is an opinion the reader can act on and a maintainer can
// defend. Naming fourteen products with a cost column beside each is a
// catalogue, and it belongs to the shelf.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const generated = path.join(root, '.docusaurus', 'materials-index', 'default');

/**
 * A table that names this many distinct shelf entries is re-listing the shelf.
 * Three lets a page compare a handful of options side by side on an axis the
 * card does not carry (platform floors, weekly hours, what a scanner checks);
 * four begins to track the shelf itself.
 */
const MAX_NAMES_PER_TABLE = 4;
/**
 * And a catalogue can be written as prose. This budget is deliberately loose:
 * a Short answer names one or two, a "Choose this if..." list names one per
 * situation, and a page occasionally needs to say why a well-known thing is
 * absent. Past that, the page has become a directory.
 */
const MAX_NAMES_PER_PAGE = 12;

if (!fs.existsSync(generated)) {
  console.error(
    'Shelf overview duplication: generated shelf data is missing. Run `npm run build` first; this gate runs after the build in `npm run check`.',
  );
  process.exit(1);
}

function markdownFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(target);
    return /\.mdx?$/.test(entry.name) ? [target] : [];
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The one documented exception, carried over from this check's first version.
 *
 * "Start from your question" on the research shelf is not a roster with a
 * decorative column. It groups studies by the question a reader arrives with
 * and says why each group belongs together — including, twice, that the
 * studies in it disagree and that the disagreement is the point. A card can
 * carry a study's design and date; it cannot say "read this one against that
 * one". Nothing else on the site does this, and the shelf below the table
 * still owns every name.
 */
const EXEMPT_SECTIONS = [
  {
    file: path.join('learn', 'research-evidence', 'index.md'),
    section: /## Start from your question[\s\S]*?(?=## The complete shelf)/,
  },
];

/** Authored text only: no frontmatter, no imports, no rendered shelf. */
function authoredText(file, source) {
  let text = source
    .replace(/^---[\s\S]*?---\s*/, '')
    .replace(/^import .*$/gm, '')
    .replace(/<ShelfLandscape[\s\S]*?\/>/g, '')
    .replace(/<ShelfRoutes[\s\S]*?\/>/g, '')
    .replace(/<ShelfIndex[\s\S]*?\/>/gs, '')
    // Link targets are not visible text. Without this, a generic label such as
    // "first-session walkthrough" falsely matches a product named in its URL.
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  for (const exemption of EXEMPT_SECTIONS) {
    if (file.endsWith(exemption.file)) {
      text = text.replace(exemption.section, '');
    }
  }
  return text;
}

/** Consecutive `|`-prefixed lines, which is how a Markdown table looks. */
function tableBlocks(text) {
  const blocks = [];
  let current = [];
  for (const line of text.split('\n')) {
    if (line.trim().startsWith('|')) {
      current.push(line);
    } else if (current.length > 0) {
      blocks.push(current.join('\n'));
      current = [];
    }
  }
  if (current.length > 0) blocks.push(current.join('\n'));
  return blocks;
}

function namesIn(text, names) {
  const found = new Set();
  for (const name of names) {
    const escaped = escapeRegExp(name);
    const startsWithWord = /^[\p{L}\p{N}_]/u.test(name);
    const endsWithWord = /[\p{L}\p{N}_]$/u.test(name);
    const pattern = new RegExp(
      `${startsWithWord ? '(?<![\\p{L}\\p{N}_])' : ''}${escaped}${endsWithWord ? '(?![\\p{L}\\p{N}_])' : ''}`,
      'iu',
    );
    if (pattern.test(text)) found.add(name);
  }
  return found;
}

const pages = markdownFiles(path.join(root, 'docs')).filter((file) =>
  fs.readFileSync(file, 'utf8').includes('<ShelfLandscape'),
);
const errors = [];
let entriesChecked = 0;
let tablesChecked = 0;

for (const file of pages) {
  const relative = path.relative(root, file);
  const source = fs.readFileSync(file, 'utf8');
  const shelfFiles = [
    ...source.matchAll(
      /import\s+\w+\s+from\s+['"]@generated\/materials-index\/default\/(shelf-[^'"]+\.json)['"]/g,
    ),
  ].map((match) => match[1]);

  assert.ok(
    shelfFiles.length > 0,
    `${relative} renders ShelfLandscape without importing generated shelf data`,
  );

  const names = new Set();
  for (const shelfFile of shelfFiles) {
    const shelfPath = path.join(generated, shelfFile);
    assert.ok(
      fs.existsSync(shelfPath),
      `${relative} imports missing generated shelf ${shelfFile}`,
    );
    const shelf = JSON.parse(fs.readFileSync(shelfPath, 'utf8'));
    for (const item of shelf.items ?? []) {
      // Very short and generic labels produce accidental prose matches. A
      // four-character floor still covers every meaningful current catalogue
      // name while avoiding noise such as "R" or "AI".
      if (item.name?.trim().length >= 4) names.add(item.name.trim());
    }
  }
  entriesChecked += names.size;

  const text = authoredText(file, source);

  for (const block of tableBlocks(text)) {
    tablesChecked += 1;
    const inTable = namesIn(block, names);
    if (inTable.size >= MAX_NAMES_PER_TABLE) {
      errors.push(
        `${relative}: a table names ${inTable.size} entries from this page's own shelf (${[...inTable].slice(0, 5).join(', ')}${inTable.size > 5 ? ', …' : ''}) — that is the shelf written twice. Keep the axis the card cannot carry and drop the roster, or move the comparison to a guide page that does not render the shelf.`,
      );
    }
  }

  const onPage = namesIn(text, names);
  if (onPage.size > MAX_NAMES_PER_PAGE) {
    errors.push(
      `${relative}: authored prose names ${onPage.size} of this shelf's entries, over the ${MAX_NAMES_PER_PAGE} a page can name before it is a directory rather than a decision.`,
    );
  }
}

assert.ok(
  pages.length >= 20,
  'too few shelf pages found; the gate may be scanning the wrong directory',
);
assert.ok(entriesChecked > 0, 'no generated shelf entries were checked');
assert.ok(tablesChecked > 0, 'no tables were examined; the block parser is broken');

if (errors.length > 0) {
  console.error(
    `Shelf overview duplication failed with ${errors.length} error(s):`,
  );
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Shelf overview duplication passed: ${pages.length} pages, ${tablesChecked} tables examined against ${entriesChecked} shelf entry names. Naming a default is allowed; re-listing the shelf is not.`,
);
