// Apply the exact landscape replacements and additions recorded by a semantic
// audit wave. The command refuses ambiguous identities, stale placements, and
// undeclared additions so a research packet cannot silently modify the wrong
// shelf.
//
//   node scripts/apply-landscape-audit-wave.mjs \
//     data/landscape.json \
//     research/audit-2026-08/waveC001-landscape-rows.json

import fs from 'node:fs';
import path from 'node:path';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  loadLandscapeSource,
  serializeLandscape,
  writeCanonicalLandscape,
  writeLandscapeSource,
} from './lib/landscape-source.mjs';

const [landscapeFile, waveFile] = process.argv.slice(2);
if (!landscapeFile || !waveFile) {
  console.error(
    'usage: node scripts/apply-landscape-audit-wave.mjs <landscape.json> <wave-landscape.json>',
  );
  process.exit(2);
}

const projectRoot = process.cwd();
const canonicalLandscapeFile = path.resolve(projectRoot, 'data', 'landscape.json');
const updatesCanonical = path.resolve(landscapeFile) === canonicalLandscapeFile;
const sourceDirectory = path.join(projectRoot, LANDSCAPE_SOURCE_DIRECTORY);
const lockFile = path.join(projectRoot, 'data', '.landscape-source.lock');
let lockDescriptor = null;

function releaseLock() {
  if (lockDescriptor === null) return;
  try {
    fs.closeSync(lockDescriptor);
  } finally {
    lockDescriptor = null;
    fs.rmSync(lockFile, {force: true});
  }
}

if (updatesCanonical && fs.existsSync(path.join(sourceDirectory, 'manifest.json'))) {
  try {
    lockDescriptor = fs.openSync(lockFile, 'wx');
    fs.writeFileSync(
      lockDescriptor,
      `${JSON.stringify({pid: process.pid, startedAt: new Date().toISOString()})}\n`,
    );
  } catch (error) {
    throw new Error(
      `${lockFile}: cannot acquire landscape source lock (${error.message}). Verify no writer is active before removing a stale lock.`,
    );
  }
  process.on('exit', releaseLock);
  const canonicalBytes = fs.readFileSync(canonicalLandscapeFile, 'utf8');
  const sourceBytes = serializeLandscape(loadLandscapeSource(sourceDirectory));
  if (canonicalBytes !== sourceBytes) {
    releaseLock();
    throw new Error(
      'data/landscape.json differs from data/landscape-source/. Run npm run landscape:generate or reconcile the source before applying a wave.',
    );
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function asRows(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'object' && Object.keys(value).length === 0) return [];
  return [value];
}

function identityFor(row) {
  if (row?.kind === 'map-only' && row.id) return `map-only:${row.id}`;
  if (row?.kind === 'hub' && row.permalink) return `hub:${row.permalink}`;
  throw new Error(`row lacks a supported identity: ${JSON.stringify(row).slice(0, 160)}`);
}

function placementsFor(kind, rows, wave) {
  const declaration = wave.placements?.[kind];
  if (rows.length === 0) return new Map();
  if (!declaration) throw new Error(`wave has ${rows.length} ${kind} row(s) but no placements.${kind}`);

  if (rows.length === 1 && declaration.pillar && declaration.subcategory) {
    return new Map([[identityFor(rows[0]), declaration]]);
  }

  if (Array.isArray(declaration)) {
    const byIdentity = new Map();
    for (const placement of declaration) {
      const identity = placement.identity ?? (placement.id ? `map-only:${placement.id}` : null);
      if (!identity) throw new Error(`placements.${kind} array entry lacks identity or id`);
      if (byIdentity.has(identity)) throw new Error(`placements.${kind} repeats ${identity}`);
      byIdentity.set(identity, placement);
    }
    return byIdentity;
  }

  const byIdentity = new Map();
  for (const row of rows) {
    const identity = identityFor(row);
    const key = row.id ?? row.permalink;
    const placement = declaration[key] ?? declaration[identity];
    if (!placement) throw new Error(`placements.${kind} lacks ${identity}`);
    byIdentity.set(identity, placement);
  }
  return byIdentity;
}

function allItems(landscape) {
  const items = [];
  for (const category of landscape.categories ?? []) {
    for (const subcategory of category.subcategories ?? []) {
      for (let index = 0; index < (subcategory.items ?? []).length; index += 1) {
        items.push({category, subcategory, index, row: subcategory.items[index]});
      }
    }
  }
  return items;
}

function requirePlacement(landscape, placement, label) {
  const category = (landscape.categories ?? []).find((row) => row.key === placement.pillar);
  if (!category) throw new Error(`${label}: unknown pillar ${placement.pillar}`);
  const subcategory = (category.subcategories ?? []).find(
    (row) => row.key === placement.subcategory,
  );
  if (!subcategory) {
    throw new Error(`${label}: unknown subcategory ${placement.pillar}/${placement.subcategory}`);
  }
  return {category, subcategory};
}

const landscape = readJson(landscapeFile);
const wave = readJson(waveFile);
const replacements = asRows(wave.replace);
const additions = asRows(wave.add);
const replacementPlacements = placementsFor('replace', replacements, wave);
const additionPlacements = placementsFor('add', additions, wave);

const replacementIdentities = new Set(replacements.map(identityFor));
const additionIdentities = new Set(additions.map(identityFor));
for (const identity of additionIdentities) {
  if (replacementIdentities.has(identity)) {
    throw new Error(`identity appears in both replace and add: ${identity}`);
  }
}

for (const row of replacements) {
  const identity = identityFor(row);
  const matches = allItems(landscape).filter((item) => identityFor(item.row) === identity);
  if (matches.length !== 1) {
    throw new Error(`${identity}: expected exactly one replacement target, found ${matches.length}`);
  }
  const [match] = matches;
  const placement = replacementPlacements.get(identity);
  const sourcePlacement = placement.from ?? placement;
  if (
    match.category.key !== sourcePlacement.pillar
    || match.subcategory.key !== sourcePlacement.subcategory
  ) {
    throw new Error(
      `${identity}: current placement ${match.category.key}/${match.subcategory.key} does not match declared source ${sourcePlacement.pillar}/${sourcePlacement.subcategory}`,
    );
  }
  if (placement.identity && placement.identity !== identity) {
    throw new Error(`${identity}: placement declares mismatched identity ${placement.identity}`);
  }
  const {subcategory: destination} = requirePlacement(landscape, placement, identity);
  if (destination === match.subcategory) {
    match.subcategory.items[match.index] = row;
  } else {
    match.subcategory.items.splice(match.index, 1);
    destination.items.push(row);
  }
}

for (const row of additions) {
  const identity = identityFor(row);
  const matches = allItems(landscape).filter((item) => identityFor(item.row) === identity);
  if (matches.length !== 0) {
    throw new Error(`${identity}: addition already exists ${matches.length} time(s)`);
  }
  const placement = additionPlacements.get(identity);
  const {subcategory} = requirePlacement(landscape, placement, identity);
  subcategory.items.push(row);
}

if (updatesCanonical && fs.existsSync(path.join(sourceDirectory, 'manifest.json'))) {
  writeLandscapeSource(landscape, sourceDirectory);
  const rebuilt = loadLandscapeSource(sourceDirectory);
  if (serializeLandscape(rebuilt) !== serializeLandscape(landscape)) {
    releaseLock();
    throw new Error('landscape source round-trip changed the applied wave');
  }
  writeCanonicalLandscape(rebuilt, canonicalLandscapeFile);
  releaseLock();
} else {
  fs.writeFileSync(landscapeFile, `${JSON.stringify(landscape, null, 2)}\n`);
}
console.log(JSON.stringify({
  wave: wave.label ?? null,
  replacements: replacements.length,
  additions: additions.length,
  landscapeItems: allItems(landscape).length,
}, null, 2));
