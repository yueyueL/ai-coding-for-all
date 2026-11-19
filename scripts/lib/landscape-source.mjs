import fs from 'node:fs';
import path from 'node:path';

export const LANDSCAPE_SOURCE_DIRECTORY = 'data/landscape-source';
export const LANDSCAPE_SOURCE_MANIFEST = 'manifest.json';

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
}

function jsonFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, {recursive: true, withFileTypes: true})
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join('/'))
    .sort();
}

function safeRelativeFile(file, label) {
  if (
    typeof file !== 'string'
    || file.length === 0
    || path.isAbsolute(file)
    || file.split('/').includes('..')
    || !file.endsWith('.json')
  ) {
    throw new Error(`${label}: '${String(file)}' must be a relative .json path`);
  }
  return file;
}

// A shelf key is a public address, and every output below the bare key is
// keyed without the pillar: plugins/materials-index.js writes
// shelf-<key>.json, /learning?kind=<key>, #shelf-group-<key>-<group>, the
// section-page map. So a key must be unique ACROSS pillars, not only within
// one, and may not collide with a name those outputs already use:
//   - 'summaries' and 'section-pages' are shelf-summaries.json and
//     shelf-section-pages.json, generated beside the shelf modules;
//   - a section page's own ids are shelf-<key> (heading), shelf-filter (the
//     filter bar), shelf-entry-<id> (rows) and shelf-group-<key>-<group>
//     (routes), so 'filter' and any key starting 'entry-' or 'group-' would
//     make a heading answer a row's or a route's address.
// And /landscape gives both a shelf (#<pillar>-<shelf>) and a manifest group
// (#<pillar>-<group>) an id, so a shelf key may not equal a group key of its
// own pillar.
const SHELF_KEY_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const RESERVED_SHELF_KEYS = new Set(['summaries', 'section-pages', 'filter']);
export const RESERVED_SHELF_KEY_PREFIXES = ['entry-', 'group-'];

export function serializeLandscape(landscape) {
  return `${JSON.stringify(landscape, null, 2)}\n`;
}

/** Assemble the authoritative shelf files into the compatibility object.
 * Ordering comes only from manifest.json; filesystem order is never semantic. */
export function loadLandscapeSource(sourceDirectory) {
  const manifestFile = path.join(sourceDirectory, LANDSCAPE_SOURCE_MANIFEST);
  const manifest = readJson(manifestFile);
  if (!Array.isArray(manifest.categories) || manifest.categories.length === 0) {
    throw new Error(`${manifestFile}: categories must be a non-empty array`);
  }

  const categoryKeys = new Set();
  const shelfKeys = new Set();
  // bare key -> the pillar that holds it
  const bareShelfKeys = new Map();
  const referencedFiles = new Set([LANDSCAPE_SOURCE_MANIFEST]);
  const categories = manifest.categories.map((category, categoryIndex) => {
    const where = `${manifestFile}: categories[${categoryIndex}]`;
    if (!category || typeof category !== 'object' || Array.isArray(category)) {
      throw new Error(`${where}: must be an object`);
    }
    if (!category.key || categoryKeys.has(category.key)) {
      throw new Error(`${where}: missing or duplicate category key '${category.key ?? ''}'`);
    }
    categoryKeys.add(category.key);
    if (!Array.isArray(category.subcategories) || category.subcategories.length === 0) {
      throw new Error(`${where}: subcategories must be a non-empty ordered file list`);
    }

    const subcategories = category.subcategories.map((rawFile, shelfIndex) => {
      const relativeFile = safeRelativeFile(
        rawFile,
        `${where}.subcategories[${shelfIndex}]`,
      );
      if (referencedFiles.has(relativeFile)) {
        throw new Error(`${where}: shelf file '${relativeFile}' is referenced more than once`);
      }
      referencedFiles.add(relativeFile);
      const shelfFile = path.join(sourceDirectory, relativeFile);
      if (!fs.existsSync(shelfFile)) {
        throw new Error(`${where}: shelf file '${relativeFile}' does not exist`);
      }
      const shelf = readJson(shelfFile);
      if (!shelf || typeof shelf !== 'object' || Array.isArray(shelf) || !shelf.key) {
        throw new Error(`${shelfFile}: shelf must be an object with a key`);
      }
      const expectedFile = `${category.key}/${shelf.key}.json`;
      if (relativeFile !== expectedFile) {
        throw new Error(
          `${shelfFile}: path must be '${expectedFile}' for category '${category.key}' and shelf '${shelf.key}'`,
        );
      }
      const globalKey = `${category.key}/${shelf.key}`;
      if (shelfKeys.has(globalKey)) {
        throw new Error(`${shelfFile}: duplicate shelf key '${globalKey}'`);
      }
      shelfKeys.add(globalKey);
      if (!SHELF_KEY_SHAPE.test(shelf.key)) {
        throw new Error(`${shelfFile}: shelf key '${shelf.key}' must be lower-case kebab-case — it is a URL token`);
      }
      if (
        RESERVED_SHELF_KEYS.has(shelf.key) ||
        RESERVED_SHELF_KEY_PREFIXES.some((prefix) => shelf.key.startsWith(prefix))
      ) {
        throw new Error(
          `${shelfFile}: shelf key '${shelf.key}' is reserved — ${[...RESERVED_SHELF_KEYS].join(', ')} and keys starting ${RESERVED_SHELF_KEY_PREFIXES.join(' or ')} collide with generated modules (shelf-summaries.json, shelf-section-pages.json) or a section page's own ids (#shelf-filter, #shelf-entry-, #shelf-group-)`,
        );
      }
      if (bareShelfKeys.has(shelf.key)) {
        throw new Error(
          `${shelfFile}: shelf key '${shelf.key}' is already a shelf on ${bareShelfKeys.get(shelf.key)} — shelf-<key>.json, /learning?kind= and #shelf-group- carry the key without its pillar, so it must be unique across pillars`,
        );
      }
      bareShelfKeys.set(shelf.key, category.key);
      if ((category.groups ?? []).some((group) => group?.key === shelf.key)) {
        throw new Error(
          `${shelfFile}: shelf key '${shelf.key}' equals a group key of '${category.key}' — /landscape gives both the id '${category.key}-${shelf.key}'`,
        );
      }
      if (!Array.isArray(shelf.items)) {
        throw new Error(`${shelfFile}: items must be an array`);
      }
      return shelf;
    });

    return {
      key: category.key,
      label: category.label,
      description: category.description,
      groups: category.groups,
      subcategories,
    };
  });

  const orphaned = jsonFiles(sourceDirectory).filter(
    (file) => !referencedFiles.has(file),
  );
  if (orphaned.length > 0) {
    throw new Error(
      `${sourceDirectory}: unreferenced shelf file(s): ${orphaned.join(', ')}`,
    );
  }

  return {
    version: manifest.version,
    comment: manifest.comment,
    licensing: manifest.licensing,
    categories,
  };
}

function atomicWrite(file, contents) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === contents) return false;
  const temporary = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, contents);
  fs.renameSync(temporary, file);
  return true;
}

/** Split a complete landscape object into its authoritative shelf files.
 * Existing unknown files are refused rather than silently deleted. */
export function writeLandscapeSource(landscape, sourceDirectory) {
  if (!landscape || !Array.isArray(landscape.categories)) {
    throw new Error('landscape must be an object with categories');
  }
  const manifest = {
    version: landscape.version,
    comment: landscape.comment,
    licensing: landscape.licensing,
    categories: [],
  };
  const expected = new Set([LANDSCAPE_SOURCE_MANIFEST]);
  const shelves = [];
  for (const category of landscape.categories) {
    const categoryManifest = {
      key: category.key,
      label: category.label,
      description: category.description,
      groups: category.groups,
      subcategories: [],
    };
    for (const shelf of category.subcategories ?? []) {
      const relativeFile = `${category.key}/${shelf.key}.json`;
      categoryManifest.subcategories.push(relativeFile);
      expected.add(relativeFile);
      shelves.push({relativeFile, shelf});
    }
    manifest.categories.push(categoryManifest);
  }

  const existing = jsonFiles(sourceDirectory);
  const orphaned = existing.filter((file) => !expected.has(file));
  if (orphaned.length > 0) {
    throw new Error(
      `${sourceDirectory}: refusing to overwrite source with unreferenced file(s): ${orphaned.join(', ')}`,
    );
  }

  let changed = 0;
  for (const {relativeFile, shelf} of shelves) {
    if (
      atomicWrite(
        path.join(sourceDirectory, relativeFile),
        `${JSON.stringify(shelf, null, 2)}\n`,
      )
    ) {
      changed += 1;
    }
  }
  if (
    atomicWrite(
      path.join(sourceDirectory, LANDSCAPE_SOURCE_MANIFEST),
      `${JSON.stringify(manifest, null, 2)}\n`,
    )
  ) {
    changed += 1;
  }
  return {changed, shelves: shelves.length};
}

export function writeCanonicalLandscape(landscape, landscapeFile) {
  return atomicWrite(landscapeFile, serializeLandscape(landscape));
}
