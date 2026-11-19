// data/landscape.json is the build-compatible snapshot. Maintainers edit the
// smaller, ordered shelf files under data/landscape-source/ and regenerate it.
//
//   npm run landscape:generate             source -> generated snapshot
//   npm run landscape:check                fail when the snapshot is stale
//   node scripts/generate-landscape.mjs --from-canonical  one-time/sync split

import fs from 'node:fs';
import path from 'node:path';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  loadLandscapeSource,
  serializeLandscape,
  writeCanonicalLandscape,
  writeLandscapeSource,
} from './lib/landscape-source.mjs';

const projectRoot = process.cwd();
const sourceDirectory = path.join(projectRoot, LANDSCAPE_SOURCE_DIRECTORY);
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const check = process.argv.includes('--check');
const fromCanonical = process.argv.includes('--from-canonical');

if (check && fromCanonical) {
  throw new Error('--check and --from-canonical cannot be combined');
}

if (fromCanonical) {
  const landscape = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
  const result = writeLandscapeSource(landscape, sourceDirectory);
  const rebuilt = serializeLandscape(loadLandscapeSource(sourceDirectory));
  const canonical = fs.readFileSync(landscapeFile, 'utf8');
  if (rebuilt !== canonical) {
    throw new Error('split source does not reproduce data/landscape.json byte-for-byte');
  }
  console.log(
    `landscape source synchronized: ${result.shelves} shelf files, ${result.changed} file(s) changed`,
  );
  process.exit(0);
}

const landscape = loadLandscapeSource(sourceDirectory);
const generated = serializeLandscape(landscape);
const current = fs.existsSync(landscapeFile)
  ? fs.readFileSync(landscapeFile, 'utf8')
  : null;

/**
 * The first row-level difference between the snapshot on disk and what the
 * shelves produce: which row, which field, and what each side says.
 *
 * Hand-editing the generated snapshot is the mistake CONTRIBUTING calls this
 * repo's most common, and `npm run landscape:generate` discards such an edit
 * silently — so the staleness message has to name what regenerating is about
 * to throw away. Returns null when the difference is not row-level (a label,
 * an ordering, a shelf), where the sentence would be a guess.
 */
function firstDifference(snapshotText, generatedText) {
  let snapshotDoc;
  let sourceDoc;
  try {
    snapshotDoc = JSON.parse(snapshotText);
    sourceDoc = JSON.parse(generatedText);
  } catch {
    return null;
  }
  const rowsOf = (doc) => {
    const rows = new Map();
    for (const category of doc.categories ?? []) {
      for (const shelf of category.subcategories ?? []) {
        for (const item of shelf.items ?? []) {
          const id = item.id ?? item.permalink;
          if (id && !rows.has(id)) rows.set(id, item);
        }
      }
    }
    return rows;
  };
  const show = (value) => {
    const text = JSON.stringify(value ?? null);
    return text.length > 120 ? `${text.slice(0, 117)}…` : text;
  };
  const snapshot = rowsOf(snapshotDoc);
  const source = rowsOf(sourceDoc);
  for (const [id, item] of source) {
    const other = snapshot.get(id);
    if (!other) return `${id} is on a shelf in the source and missing from the snapshot`;
    for (const key of [...new Set([...Object.keys(other), ...Object.keys(item)])]) {
      if (JSON.stringify(other[key] ?? null) === JSON.stringify(item[key] ?? null)) continue;
      return `${id}.${key} (snapshot ${show(other[key])}, source ${show(item[key])})`;
    }
  }
  for (const id of snapshot.keys()) {
    if (!source.has(id)) return `${id} is in the snapshot and on no shelf in the source`;
  }
  return null;
}

if (check) {
  if (current !== generated) {
    const difference = current === null ? null : firstDifference(current, generated);
    console.error(
      'data/landscape.json is stale. Edit data/landscape-source/ and run npm run landscape:generate.' +
        (difference
          ? `\n  first difference: ${difference}.\n  If that edit is the one you want, make it in data/landscape-source/ instead.`
          : ''),
    );
    process.exit(1);
  }
  const shelves = landscape.categories.reduce(
    (sum, category) => sum + category.subcategories.length,
    0,
  );
  console.log(`Landscape source check passed: ${shelves} ordered shelf files reproduce data/landscape.json.`);
  process.exit(0);
}

const changed = writeCanonicalLandscape(landscape, landscapeFile);
console.log(
  changed
    ? 'Generated data/landscape.json from data/landscape-source/.'
    : 'data/landscape.json is already current.',
);
