#!/usr/bin/env node

// READ-ONLY maintainer helper. Compare the authoritative shelf files (and
// data/people.json) in the working tree with a committed base without writing
// either source or the generated compatibility snapshot.
//
//   npm run landscape:diff
//   npm run landscape:diff -- --base=HEAD~1
//   npm run landscape:diff -- --base=main --json
//
// What it reports, and why each class is separate:
//   identity / placement  added, removed, moved, renamed, idRenamed, retired,
//                         reopened, kindChanged, homepageChanged, permalinkChanged
//   fieldsChanged         every other top-level field that changed, per row —
//                         printed grouped by what the field MEANS (lifecycle,
//                         deadline, recommendation, relationships, language,
//                         cost …) with from -> to for scalar values
//   restamped             rows where nothing moved but an evidence date:
//                         counted apart, because a re-dated claim nobody re-read
//                         is the one edit this repo forbids
//   hints                 a hub URL that moved or vanished needs a redirect; a
//                         removed id, and the old id of a rename (map-only id
//                         or hub slug), belongs in data/retired-ids.json
//   people                the same for data/people.json, or 'unavailable' when
//                         the base (or a fixture repository) has no such file

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  LANDSCAPE_SOURCE_MANIFEST,
  loadLandscapeSource,
  serializeLandscape,
} from './lib/landscape-source.mjs';

const projectRoot = process.cwd();
const sourceDirectory = path.join(projectRoot, LANDSCAPE_SOURCE_DIRECTORY);
const generatedFile = path.join(projectRoot, 'data', 'landscape.json');

function fail(message) {
  throw new Error(message);
}

const USAGE = [
  'usage: npm run landscape:diff -- [--base=<git-ref>] [--json]',
  '  Compares the working tree\'s shelf files and data/people.json with a',
  '  committed base (default HEAD). Reads only; writes nothing, and never',
  '  touches the network.',
  '',
  '  --base=<git-ref>  what to compare against (default HEAD)',
  '  --json            the whole report as JSON, for a script',
  '',
  '  It groups what changed: additions, removals, moves, renames (id and hub',
  '  slug), retirements and reopenings, then every other field change by what',
  '  the field MEANS, with rows whose only change is an evidence date counted',
  '  apart. It also says whether data/landscape.json matches the shelves.',
  '',
  '  Hints it can print: a redirect a moved or removed hub page needs, an id',
  '  to register in data/retired-ids.json (with replacedBy for a rename or a',
  '  supersede), and a changed claim whose evidence date did not move.',
  '',
  '  Exit 0 for any clean run, including one with changes: this is a report,',
  '  not a gate. Exit 1 only on a usage error or an unreadable base.',
].join('\n');

function parseOptions(args) {
  let base = 'HEAD';
  let baseSeen = false;
  let json = false;
  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      return {help: true};
    } else if (arg === '--json') {
      if (json) fail("option '--json' may be supplied only once");
      json = true;
    } else if (arg.startsWith('--base=')) {
      if (baseSeen) fail("option '--base' may be supplied only once");
      base = arg.slice('--base='.length);
      if (!base) fail("option '--base' requires a non-empty git revision");
      baseSeen = true;
    } else if (arg === '--base') {
      fail("use '--base=<git-ref>' with a non-empty git revision");
    } else {
      fail(`unknown option '${arg}'`);
    }
  }
  return {base, json};
}

function git(args, failureMessage) {
  const result = spawnSync('git', ['-C', projectRoot, ...args], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.status !== 0) {
    const detail = result.stderr.trim();
    fail(`${failureMessage}${detail ? ` (${detail})` : ''}`);
  }
  return result.stdout;
}

function resolveBase(base) {
  return git(
    ['rev-parse', '--verify', '--end-of-options', `${base}^{commit}`],
    `unknown or non-commit base revision '${base}'`,
  ).trim();
}

function readGitJson(commit, relativeFile) {
  const source = git(
    ['show', `${commit}:${relativeFile}`],
    `base revision has no readable '${relativeFile}'`,
  );
  try {
    return JSON.parse(source);
  } catch (error) {
    fail(`${relativeFile} at base revision is malformed JSON: ${error.message}`);
  }
}

function safeShelfPath(value, where) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    path.isAbsolute(value) ||
    value.split('/').includes('..') ||
    !value.endsWith('.json')
  ) {
    fail(`${where}: '${String(value)}' must be a relative .json path`);
  }
  return value;
}

function loadGitLandscape(commit) {
  const manifestPath = `${LANDSCAPE_SOURCE_DIRECTORY}/${LANDSCAPE_SOURCE_MANIFEST}`;
  const manifest = readGitJson(commit, manifestPath);
  if (!Array.isArray(manifest.categories) || manifest.categories.length === 0) {
    fail(`${manifestPath} at base revision needs a non-empty categories array`);
  }
  const categoryKeys = new Set();
  const shelfKeys = new Set();
  const referencedFiles = new Set([LANDSCAPE_SOURCE_MANIFEST]);
  const categories = manifest.categories.map((category, categoryIndex) => {
    const where = `${manifestPath}: categories[${categoryIndex}]`;
    if (!category || typeof category !== 'object' || Array.isArray(category)) {
      fail(`${where} must be an object`);
    }
    if (!category.key || categoryKeys.has(category.key)) {
      fail(`${where}: missing or duplicate category key '${category.key ?? ''}'`);
    }
    categoryKeys.add(category.key);
    if (!Array.isArray(category.subcategories) || category.subcategories.length === 0) {
      fail(`${where}: subcategories must be a non-empty ordered file list`);
    }
    const subcategories = category.subcategories.map((rawFile, shelfIndex) => {
      const relativeFile = safeShelfPath(
        rawFile,
        `${where}.subcategories[${shelfIndex}]`,
      );
      if (referencedFiles.has(relativeFile)) {
        fail(`${where}: shelf file '${relativeFile}' is referenced more than once`);
      }
      referencedFiles.add(relativeFile);
      const shelf = readGitJson(
        commit,
        `${LANDSCAPE_SOURCE_DIRECTORY}/${relativeFile}`,
      );
      if (!shelf || typeof shelf !== 'object' || Array.isArray(shelf) || !shelf.key) {
        fail(`${relativeFile} at base revision must be an object with a shelf key`);
      }
      const expectedFile = `${category.key}/${shelf.key}.json`;
      if (relativeFile !== expectedFile) {
        fail(`${relativeFile} at base revision must be '${expectedFile}'`);
      }
      const globalKey = `${category.key}/${shelf.key}`;
      if (shelfKeys.has(globalKey)) {
        fail(`base revision repeats shelf key '${globalKey}'`);
      }
      shelfKeys.add(globalKey);
      if (!Array.isArray(shelf.items)) fail(`${relativeFile} at base revision needs an items array`);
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
  const prefix = `${LANDSCAPE_SOURCE_DIRECTORY}/`;
  const baseJsonFiles = git(
    ['ls-tree', '-r', '--name-only', commit, '--', LANDSCAPE_SOURCE_DIRECTORY],
    `cannot enumerate landscape source at base revision`,
  )
    .split(/\r?\n/)
    .filter((file) => file.startsWith(prefix) && file.endsWith('.json'))
    .map((file) => file.slice(prefix.length));
  const orphaned = baseJsonFiles.filter((file) => !referencedFiles.has(file));
  if (orphaned.length > 0) {
    fail(`base revision has unreferenced shelf file(s): ${orphaned.join(', ')}`);
  }

  return {
    version: manifest.version,
    comment: manifest.comment,
    licensing: manifest.licensing,
    categories,
  };
}

function canonicalId(item) {
  if (item.kind === 'map-only' && typeof item.id === 'string') return item.id;
  if (item.kind === 'hub' && typeof item.permalink === 'string') {
    return item.permalink.replace(/\/$/, '').split('/').filter(Boolean).at(-1);
  }
  return null;
}

function placementOf(record) {
  return `${record.pillar}/${record.shelf}`;
}

function flatten(landscape, label) {
  const rows = [];
  const ids = new Set();
  for (const category of landscape.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const [index, item] of (shelf.items ?? []).entries()) {
        const id = canonicalId(item);
        if (!id) fail(`${label}: ${category.key}/${shelf.key}[${index}] has no canonical identity`);
        if (ids.has(id)) fail(`${label}: canonical identity '${id}' occurs more than once`);
        ids.add(id);
        rows.push({
          id,
          pillar: category.key,
          shelf: shelf.key,
          index,
          item,
        });
      }
    }
  }
  return rows;
}

function publicRow(record) {
  const {item} = record;
  return {
    id: record.id,
    kind: item.kind,
    placement: placementOf(record),
    ...(item.name ? {name: item.name} : {}),
    ...(item.homepage ? {homepage: item.homepage} : {}),
    ...(item.permalink ? {permalink: item.permalink} : {}),
    ...(item.status ? {status: item.status} : {}),
  };
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort(compareText)
        .map((key) => [key, stableValue(value[key])]),
    );
  }
  return value;
}

function stableJson(value) {
  return JSON.stringify(stableValue(value ?? null));
}

// Dates that say WHEN evidence was read, not WHAT it says. A diff whose only
// change is one of these is a restamp — which is either a real re-read or the
// one edit this repo forbids (bumping a checked date nobody verified). The diff
// cannot tell which; it can make sure the restamps are counted apart, instead
// of hiding inside "fields changed" next to a real change of cost or deadline.
const EVIDENCE_DATE_KEYS = new Set(['checked', 'linksChecked', 'landmarkReviewed', 'avatarChecked']);

function withoutEvidenceDates(value) {
  if (Array.isArray(value)) return value.map(withoutEvidenceDates);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !EVIDENCE_DATE_KEYS.has(key))
        .map(([key, child]) => [key, withoutEvidenceDates(child)]),
    );
  }
  return value;
}

/**
 * Top-level fields that differ between two records, each marked with whether
 * the difference is evidence dates only. `id` is never a field change here:
 * rows are paired BY id (or by an explicit rename), so a differing id is
 * reported as a rename, not as an edit.
 */
function changedFields(baseItem, currentItem) {
  const keys = new Set([...Object.keys(baseItem), ...Object.keys(currentItem)]);
  keys.delete('id');
  const out = [];
  for (const key of [...keys].sort(compareText)) {
    if (stableJson(baseItem[key]) === stableJson(currentItem[key])) continue;
    const restampOnly = EVIDENCE_DATE_KEYS.has(key)
      ? true
      : stableJson(withoutEvidenceDates(baseItem[key])) === stableJson(withoutEvidenceDates(currentItem[key]));
    out.push({field: key, restampOnly});
  }
  return out;
}

// A changed CLAIM and the evidence date that is supposed to move with it.
// `restampOnly` above catches the opposite direction (a date moved and nothing
// else); this is the one nothing else sees — scripts/freshness-report.mjs only
// asks whether a lifecycleEvidence date is older than 180 days, so a status
// rewritten today behind a check from six weeks ago is invisible everywhere.
//
// Written out rather than inferred from field names, in the FIELD_CATEGORY
// spirit: a new field asserts nothing until someone pairs it with the date
// that backs it. `lifecycleNote` is deliberately absent — on these rows the
// note averages 186 characters and runs to 572, so every wording fix would
// fire an advisory about a source the maintainer never contradicted.
//
// Advisory only, never a gate: a correction made from a page read the same
// week is legitimate, and the diff cannot tell that from a retyped claim.
const EVIDENCE_PAIRS = [
  {claims: ['cost'], evidence: ['costEvidence', 'checked'], label: 'costEvidence.checked'},
  // `access` is paired with its OWN checked date, not costEvidence's: the
  // block carries {region, account, url, checked} and the date that answers
  // "was this re-read?" is the one inside it. Pairing it with costEvidence
  // instead fired on all 60 rows of the 2026-09-20 access backfill, none of
  // which touched cost.
  {claims: [], evidence: ['access', 'checked'], label: 'access.checked'},
  {claims: ['homepage', 'links'], evidence: ['linksChecked'], label: 'linksChecked'},
  {
    claims: ['lifecycle', 'lifecycleDate', 'replacedBy'],
    evidence: ['lifecycleEvidence', 'checked'],
    label: 'lifecycleEvidence.checked',
  },
];

/** The value at a dotted path, or null when any step is missing. */
function valueAt(item, keys) {
  let value = item;
  for (const key of keys) {
    if (!value || typeof value !== 'object') return null;
    value = value[key];
  }
  return value ?? null;
}

/**
 * Rows whose claim changed while the evidence date behind it stood still, as
 * [{id, claims, label, date}]. Fires only when the date is present on BOTH
 * sides: a row that has no lifecycleEvidence at all is a different question,
 * owned by the schema, and reporting it here would read as an unmoved date.
 *
 * The evidence OBJECT counts as a claim too (a costEvidence.url that moved
 * while its checked date did not is the same "was this re-read?" question),
 * which is why the url is compared with the date excluded.
 */
function evidenceLag(fieldDetails) {
  const out = [];
  for (const {id, base, current} of fieldDetails) {
    for (const pair of EVIDENCE_PAIRS) {
      const before = valueAt(base, pair.evidence);
      const after = valueAt(current, pair.evidence);
      if (!before || !after || before !== after) continue;
      const changed = pair.claims.filter((key) => stableJson(base[key]) !== stableJson(current[key]));
      const evidenceKey = pair.evidence[0];
      if (
        pair.evidence.length > 1 &&
        stableJson(withoutEvidenceDates(base[evidenceKey])) !== stableJson(withoutEvidenceDates(current[evidenceKey]))
      ) {
        changed.push(evidenceKey === 'access' ? 'access' : `${evidenceKey} source`);
      }
      if (changed.length === 0) continue;
      out.push({id, claims: changed, label: pair.label, date: after});
    }
  }
  return out;
}

// What a changed field MEANS, so the human report reads "lifecycle: open ->
// closing" under Lifecycle rather than an alphabetical list of keys. Static on
// purpose: a new field lands under "other" until someone decides where it
// belongs, which is better than a heuristic guessing wrong.
const FIELD_CATEGORY = {
  kind: 'identity',
  name: 'identity',
  homepage: 'identity',
  permalink: 'identity',
  added: 'identity',
  status: 'lifecycle',
  lifecycle: 'lifecycle',
  lifecycleNote: 'lifecycle',
  lifecycleEvidence: 'lifecycle',
  lifecycleDate: 'deadline',
  landmark: 'recommendation',
  recommendedFor: 'recommendation',
  landmarkReviewed: 'recommendation',
  startFor: 'recommendation',
  startWhy: 'recommendation',
  about: 'relationships',
  replacedBy: 'relationships',
  sharesDomainWith: 'relationships',
  works: 'relationships',
  languageCodes: 'language',
  languageEvidence: 'language',
  languages: 'language',
  cost: 'cost',
  costEvidence: 'cost',
  costNote: 'cost',
  access: 'access',
  links: 'links',
  linksChecked: 'links',
  facts: 'facts',
  evidence: 'evidence',
  summary: 'summary',
  role: 'summary',
  org: 'summary',
  publishes: 'summary',
  topics: 'classification',
  track: 'classification',
  skills: 'classification',
  level: 'classification',
  scope: 'classification',
  openness: 'classification',
  license: 'classification',
  deployment: 'classification',
  inferenceLocation: 'classification',
  modelOpenness: 'classification',
  adoption: 'classification',
  purpose: 'classification',
  alsoPurpose: 'classification',
  personType: 'classification',
  primaryPlatform: 'classification',
  reach: 'classification',
  region: 'classification',
  avatar: 'avatar',
  avatarSource: 'avatar',
  avatarSourceUrl: 'avatar',
};

const CATEGORY_ORDER = [
  'identity',
  'lifecycle',
  'deadline',
  'recommendation',
  'relationships',
  'language',
  'cost',
  'access',
  'links',
  'facts',
  'evidence',
  'summary',
  'classification',
  'avatar',
  'other',
];

function isScalar(value) {
  return value === null || value === undefined || ['string', 'number', 'boolean'].includes(typeof value);
}

function shortValue(value) {
  if (value === undefined || value === null) return '(none)';
  return String(value);
}

// An enum, a date, a URL or a short label reads well as "from -> to"; a
// rewritten sentence does not, and truncating both halves to fit a line shows
// two fragments that usually differ somewhere off-screen.
const SHORT_SCALAR = 80;

/** One human line per changed field: "lifecycle open -> closing" for a
 * scalar, "facts[deadline] changed" for the fact kinds that moved. */
function describeField(baseItem, currentItem, field) {
  const from = baseItem[field];
  const to = currentItem[field];
  if (isScalar(from) && isScalar(to)) {
    const short = [from, to].every((value) => shortValue(value).length <= SHORT_SCALAR);
    return short ? `${field} ${shortValue(from)} -> ${shortValue(to)}` : `${field} rewritten`;
  }
  if (field === 'facts') {
    const kinds = new Set();
    const byKind = (facts) => {
      const map = new Map();
      for (const fact of Array.isArray(facts) ? facts : []) {
        map.set(fact.kind, [...(map.get(fact.kind) ?? []), stableJson(withoutEvidenceDates(fact))]);
      }
      return map;
    };
    const before = byKind(from);
    const after = byKind(to);
    for (const kind of new Set([...before.keys(), ...after.keys()])) {
      if (JSON.stringify(before.get(kind) ?? []) !== JSON.stringify(after.get(kind) ?? [])) kinds.add(kind);
    }
    return kinds.size > 0 ? `facts[${[...kinds].sort(compareText).join(', ')}] changed` : 'facts changed';
  }
  return `${field} changed`;
}

/** A deadline fact changing is a deadline change, whatever key it lives under. */
function categoryOf(baseItem, currentItem, field) {
  if (field === 'facts') {
    const deadlines = (facts) =>
      stableJson((Array.isArray(facts) ? facts : []).filter((fact) => fact.kind === 'deadline').map(withoutEvidenceDates));
    if (deadlines(baseItem.facts) !== deadlines(currentItem.facts)) return 'deadline';
  }
  return FIELD_CATEGORY[field] ?? 'other';
}

function hubFingerprint(record) {
  if (record.item.kind !== 'hub') return null;
  const withoutPermalink = {...record.item};
  delete withoutPermalink.permalink;
  return `hub:${stableJson(withoutPermalink)}`;
}

function mapOnlyFingerprint(record) {
  if (record.item.kind !== 'map-only') return null;
  const withoutId = {...record.item};
  delete withoutId.id;
  return `map-only:${stableJson(withoutId)}`;
}

function compareText(left, right) {
  const a = String(left);
  const b = String(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortChanges(rows) {
  return rows.sort((left, right) =>
    compareText(left.id ?? left.from, right.id ?? right.from) ||
    compareText(JSON.stringify(left), JSON.stringify(right)),
  );
}

/**
 * Pair rows that lost their id with the row that took it, when that is
 * PROVABLE: every other field identical and unique on both sides, or the
 * retired-id registry naming the successor. Guessing from a similar name, URL,
 * shelf position or array order would be less truthful than remove + add.
 */
function pairByFingerprint(baseRows, currentRows, matchedBase, matchedCurrent, fingerprint, onMatch) {
  const collect = (rows, matched) => {
    const map = new Map();
    for (const row of rows) {
      if (matched.has(row)) continue;
      const key = fingerprint(row);
      if (!key) continue;
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return map;
  };
  const baseMap = collect(baseRows, matchedBase);
  const currentMap = collect(currentRows, matchedCurrent);
  for (const [key, baseCandidates] of baseMap) {
    const currentCandidates = currentMap.get(key) ?? [];
    if (baseCandidates.length !== 1 || currentCandidates.length !== 1) continue;
    onMatch(baseCandidates[0], currentCandidates[0]);
  }
}

function compareLandscapes(baseLandscape, currentLandscape, {registry = null, docsPageExists = () => false, redirectedFrom = new Set()} = {}) {
  const baseRows = flatten(baseLandscape, 'base landscape');
  const currentRows = flatten(currentLandscape, 'working-tree landscape');
  const baseById = new Map(baseRows.map((row) => [row.id, row]));
  const currentById = new Map(currentRows.map((row) => [row.id, row]));
  const matches = [];
  const matchedBase = new Set();
  const matchedCurrent = new Set();
  const idRenamed = [];
  const match = (base, current) => {
    matches.push({base, current});
    matchedBase.add(base);
    matchedCurrent.add(current);
  };

  for (const [id, base] of baseById) {
    const current = currentById.get(id);
    if (current) match(base, current);
  }

  // A hub row has no explicit ID beyond its permalink. Reconcile a changed
  // terminal slug only when all other shelf-owned fields form a unique exact
  // fingerprint on both sides. Ambiguous rows stay remove/add.
  pairByFingerprint(baseRows, currentRows, matchedBase, matchedCurrent, hubFingerprint, match);

  // The same rule for a map-only id rename: everything but the id identical,
  // unique on both sides.
  pairByFingerprint(baseRows, currentRows, matchedBase, matchedCurrent, mapOnlyFingerprint, (base, current) => {
    match(base, current);
    idRenamed.push({from: base.id, to: current.id, placement: placementOf(current), via: 'fingerprint'});
  });

  // And the rename the author DECLARED: an old id registered in
  // data/retired-ids.json with replacedBy naming a row that is new here.
  const unmatchedCurrentById = new Map(
    currentRows.filter((row) => !matchedCurrent.has(row)).map((row) => [row.id, row]),
  );
  for (const base of baseRows) {
    if (matchedBase.has(base)) continue;
    const successor = registry?.landscape?.[base.id]?.replacedBy;
    const current = typeof successor === 'string' ? unmatchedCurrentById.get(successor) : null;
    if (!current || matchedCurrent.has(current)) continue;
    match(base, current);
    idRenamed.push({from: base.id, to: current.id, placement: placementOf(current), via: 'registry'});
  }

  const removedRows = baseRows.filter((row) => !matchedBase.has(row));
  const changes = {
    added: sortChanges(
      currentRows.filter((row) => !matchedCurrent.has(row)).map(publicRow),
    ),
    removed: sortChanges(
      removedRows.map((row) => {
        const entry = registry?.landscape?.[row.id];
        return {
          ...publicRow(row),
          ...(entry ? {registered: {reason: entry.reason ?? null, replacedBy: entry.replacedBy ?? null}} : {}),
        };
      }),
    ),
    moved: [],
    renamed: [],
    idRenamed: sortChanges(idRenamed),
    retired: [],
    reopened: [],
    kindChanged: [],
    homepageChanged: [],
    permalinkChanged: [],
    fieldsChanged: [],
    restamped: [],
  };
  const fieldDetails = [];

  for (const {base, current} of matches) {
    const id = current.id;
    const fromPlacement = placementOf(base);
    const toPlacement = placementOf(current);
    if (fromPlacement !== toPlacement) {
      changes.moved.push({id, from: fromPlacement, to: toPlacement});
    }
    const retirementState = (item) =>
      item.status === 'retired'
        ? 'status:retired'
        : item.lifecycle === 'retired'
          ? 'lifecycle:retired'
          : 'active';
    const fromRetirement = retirementState(base.item);
    const toRetirement = retirementState(current.item);
    const wasRetired = fromRetirement !== 'active';
    const isRetired = toRetirement !== 'active';
    if (!wasRetired && isRetired) {
      changes.retired.push({
        id,
        placement: toPlacement,
        from: fromRetirement,
        to: toRetirement,
      });
    } else if (wasRetired && !isRetired) {
      changes.reopened.push({
        id,
        placement: toPlacement,
        from: fromRetirement,
        to: toRetirement,
      });
    }
    const kindChanged = base.item.kind !== current.item.kind;
    if (kindChanged) {
      changes.kindChanged.push({id, from: base.item.kind, to: current.item.kind});
    }
    const retirementChanged = wasRetired !== isRetired;
    if (
      !kindChanged &&
      !retirementChanged &&
      (base.item.name ?? null) !== (current.item.name ?? null)
    ) {
      changes.renamed.push({
        id,
        from: base.item.name ?? null,
        to: current.item.name ?? null,
      });
    }
    if (!kindChanged && !retirementChanged && base.item.homepage !== current.item.homepage) {
      changes.homepageChanged.push({
        id,
        from: base.item.homepage ?? null,
        to: current.item.homepage ?? null,
      });
    }
    if (!kindChanged && !retirementChanged && base.item.permalink !== current.item.permalink) {
      changes.permalinkChanged.push({
        id,
        from: base.item.permalink ?? null,
        to: current.item.permalink ?? null,
      });
    }
    const fields = changedFields(base.item, current.item);
    if (fields.length === 0) continue;
    const names = fields.map((entry) => entry.field);
    if (fields.every((entry) => entry.restampOnly)) {
      changes.restamped.push({id, fields: names});
    } else {
      changes.fieldsChanged.push({id, fields: names});
      fieldDetails.push({id, base: base.item, current: current.item, fields});
    }
  }

  for (const rows of Object.values(changes)) sortChanges(rows);
  fieldDetails.sort((a, b) => compareText(a.id, b.id));

  // A hub page that moved or left the map is a URL somebody bookmarked.
  // Docusaurus serves nothing at the old path unless it is redirected, and
  // the build's link checker only sees links INSIDE the site.
  const hints = [];
  // removed id -> the added id that sits on the same homepage, when exactly
  // one row on each side does. Hint material only (see the register hint).
  const successorByHomepage = new Map();
  {
    const byHomepage = (rows) => {
      const map = new Map();
      for (const row of rows) {
        if (typeof row.homepage !== 'string' || !row.homepage) continue;
        map.set(row.homepage, [...(map.get(row.homepage) ?? []), row.id]);
      }
      return map;
    };
    const removedByHomepage = byHomepage(changes.removed);
    const addedByHomepage = byHomepage(changes.added);
    for (const [homepage, removedIds] of removedByHomepage) {
      const addedIds = addedByHomepage.get(homepage) ?? [];
      if (removedIds.length !== 1 || addedIds.length !== 1) continue;
      successorByHomepage.set(removedIds[0], addedIds[0]);
    }
  }
  // CHANGED 2026-11-01 (data out of code): "already redirected" was a
  // substring search of docusaurus.config.ts for the quoted permalink, which
  // also counted a page that was only a redirect's TARGET, and missed the
  // entries written as bare 'section/slug' pairs. The list is
  // data/redirects.json now, and a URL counts as redirected only when it is
  // exactly one of its `from` paths.
  const needsRedirect = (permalink) =>
    typeof permalink === 'string' && !docsPageExists(permalink) && !redirectedFrom.has(permalink);
  for (const row of changes.permalinkChanged) {
    if (needsRedirect(row.from)) {
      hints.push({kind: 'redirect', id: row.id, from: row.from, to: row.to, message: `add a redirect in data/redirects.json: ${row.from} -> ${row.to}`});
    }
  }
  for (const row of changes.removed) {
    if (row.kind === 'hub' && needsRedirect(row.permalink)) {
      hints.push({
        kind: 'redirect',
        id: row.id,
        from: row.permalink,
        to: null,
        message: `add a redirect in data/redirects.json for ${row.permalink} (the page is gone and nothing forwards it)`,
      });
    }
    if (registry && !row.registered) {
      // The rename the recipe actually tells you to do — a new name AND a new
      // id — defeats mapOnlyFingerprint (everything but the id must match), so
      // it degrades to added + removed and the generic hint above. A shared
      // homepage is a weaker signal than the fingerprint and is used for the
      // HINT ONLY, never to pair rows into `idRenamed`: the worst case is a
      // wrong suggestion inside a sentence that already says "if this is a
      // rename".
      const twin = successorByHomepage.get(row.id) ?? null;
      hints.push({
        kind: 'register',
        id: row.id,
        ...(twin ? {to: twin} : {}),
        message: twin
          ? `register '${row.id}' in data/retired-ids.json — added row '${twin}' has the same homepage, so if this is a rename use \`replacedBy: "${twin}"\` (old bookmarks forward only through the registry)`
          : `register '${row.id}' in data/retired-ids.json (reason, removed date, replacedBy when it moved)`,
      });
    }
    // 24: the registry entry exists but forwards nowhere — the shape the merge
    // and supersede recipes produce. A question, not an error: a row removed as
    // out of scope legitimately has no successor.
    if (registry && row.registered && !row.registered.replacedBy) {
      hints.push({
        kind: 'forward',
        id: row.id,
        message: `set replacedBy on '${row.id}' in data/retired-ids.json when it was merged or superseded — a #landscape-entry-${row.id} bookmark forwards only through replacedBy, and without it the page opens nothing`,
      });
    }
  }
  // A rename the diff PAIRED is still an id that stopped existing. Pairing
  // keeps it out of `removed`, and until 2026-09-18 only `removed` was checked
  // against the registry, so the one tool that sees both sides of a rename
  // stayed silent about it — and #landscape-entry-<old> bookmarks forward only
  // through a registry entry with replacedBy. Two shapes: a map-only id rename
  // (idRenamed) and a hub permalink whose final segment, the hub's id, moved.
  if (registry) {
    const renamedIds = [
      ...changes.idRenamed.map((row) => ({from: row.from, to: row.to})),
      ...changes.permalinkChanged
        .map((row) => ({from: canonicalId({kind: 'hub', permalink: row.from}), to: canonicalId({kind: 'hub', permalink: row.to})}))
        .filter((row) => row.from && row.to && row.from !== row.to),
    ];
    for (const {from, to} of renamedIds) {
      const entry = registry.landscape?.[from];
      if (entry?.replacedBy === to) continue;
      hints.push({
        kind: 'register',
        id: from,
        to,
        message: entry
          ? `set replacedBy '${to}' on '${from}' in data/retired-ids.json (the id was renamed; the entry ${entry.replacedBy ? `forwards to '${entry.replacedBy}'` : 'forwards nowhere'})`
          : `register '${from}' in data/retired-ids.json with replacedBy '${to}' (the id was renamed; old bookmarks forward only through the registry)`,
      });
    }
  }
  for (const row of evidenceLag(fieldDetails)) {
    hints.push({
      kind: 'evidence',
      id: row.id,
      message: `${row.id}: ${row.claims.join(', ')} changed but ${row.label} is still ${row.date} — re-read the source and re-stamp it, or say in the note why the old check still supports the new value`,
    });
  }
  hints.sort((a, b) => compareText(a.kind, b.kind) || compareText(a.id, b.id));
  return {changes, fieldDetails, hints};
}

/** The PEOPLE half. Keyed by person id; a separate namespace from rows. */
function comparePeople(basePeople, currentPeople, {registry = null} = {}) {
  const baseById = new Map(basePeople.map((person) => [person.id, person]));
  const currentById = new Map(currentPeople.map((person) => [person.id, person]));
  const changes = {added: [], removed: [], fieldsChanged: [], restamped: []};
  const fieldDetails = [];
  const hints = [];
  for (const [id, person] of currentById) {
    if (!baseById.has(id)) changes.added.push({id, name: person.name ?? null});
  }
  for (const [id, person] of baseById) {
    const current = currentById.get(id);
    if (!current) {
      const works = Array.isArray(person.works) ? person.works : [];
      const entry = registry?.people?.[id] ?? null;
      changes.removed.push({
        id,
        name: person.name ?? null,
        ...(works.length ? {works} : {}),
        ...(entry ? {registered: {reason: entry.reason ?? null, replacedBy: entry.replacedBy ?? null}} : {}),
      });
      // The same registry nudge a removed ROW gets. The people registry is
      // small (8 entries on 2026-09-20), which is exactly why a maintainer
      // will not have it in memory: a missing entry was caught only
      // indirectly, by validate:people noticing that a DIFFERENT entry's
      // replacedBy no longer resolved.
      if (registry && !entry) {
        hints.push({
          kind: 'register',
          id,
          message: `register '${id}' in data/retired-ids.json (the people block: reason, removed date, replacedBy when another person took over)`,
        });
      }
      if (registry && entry && !entry.replacedBy) {
        hints.push({
          kind: 'forward',
          id,
          message: `set replacedBy on '${id}' in data/retired-ids.json when somebody took their place — a #person-${id} bookmark forwards only through replacedBy, and without it the page opens nothing`,
        });
      }
      continue;
    }
    const fields = changedFields(person, current);
    if (fields.length === 0) continue;
    const names = fields.map((entry) => entry.field);
    if (fields.every((entry) => entry.restampOnly)) changes.restamped.push({id, fields: names});
    else {
      changes.fieldsChanged.push({id, fields: names});
      fieldDetails.push({id, base: person, current, fields});
    }
  }
  for (const rows of Object.values(changes)) sortChanges(rows);
  fieldDetails.sort((a, b) => compareText(a.id, b.id));
  hints.sort((a, b) => compareText(a.kind, b.kind) || compareText(a.id, b.id));
  return {changes, fieldDetails, hints};
}

function changeCount(changes) {
  return Object.values(changes).reduce((sum, rows) => sum + rows.length, 0);
}

function describeChange(kind, row) {
  switch (kind) {
    case 'added':
      return `${row.id} (${row.kind}, ${row.placement})`;
    case 'removed':
      return `${row.id} (${row.kind}, ${row.placement})${
        row.registered
          ? ` — registered${row.registered.replacedBy ? `, replaced by ${row.registered.replacedBy}` : ''}`
          : ''
      }`;
    case 'moved':
      return `${row.id}: ${row.from} -> ${row.to}`;
    case 'idRenamed':
      return `${row.from} -> ${row.to} (${row.placement}; ${row.via === 'registry' ? 'declared in data/retired-ids.json' : 'every other field identical'})`;
    case 'renamed':
    case 'kindChanged':
    case 'homepageChanged':
    case 'permalinkChanged':
      return `${row.id}: ${String(row.from)} -> ${String(row.to)}`;
    case 'retired':
    case 'reopened':
      return `${row.id}: ${row.from} -> ${row.to} (${row.placement})`;
    default:
      return JSON.stringify(row);
  }
}

// The identity and placement classes print as they always have; field changes
// print grouped by meaning below them.
const IDENTITY_CLASSES = [
  'added',
  'removed',
  'moved',
  'renamed',
  'idRenamed',
  'retired',
  'reopened',
  'kindChanged',
  'homepageChanged',
  'permalinkChanged',
];

function printFieldGroups(fieldDetails, indent = '') {
  const groups = new Map();
  for (const {id, base, current, fields} of fieldDetails) {
    const byCategory = new Map();
    for (const {field, restampOnly} of fields) {
      const category = restampOnly ? 'evidence dates' : categoryOf(base, current, field);
      const text = restampOnly ? `${field} re-dated` : describeField(base, current, field);
      byCategory.set(category, [...(byCategory.get(category) ?? []), text]);
    }
    for (const [category, texts] of byCategory) {
      groups.set(category, [...(groups.get(category) ?? []), `${id}: ${texts.join('; ')}`]);
    }
  }
  const order = [...CATEGORY_ORDER, 'evidence dates'];
  for (const category of order) {
    const lines = groups.get(category);
    if (!lines) continue;
    console.log(`${indent}  ${category} (${lines.length})`);
    for (const line of lines.slice(0, 25)) console.log(`${indent}    - ${line}`);
    if (lines.length > 25) console.log(`${indent}    …and ${lines.length - 25} more`);
  }
}

function printRestamped(rows, indent = '') {
  if (rows.length === 0) return;
  const ids = rows.map((row) => row.id);
  console.log(
    `${indent}evidence dates only (${rows.length}) — nothing but a checked date moved; confirm each source was actually re-read:`,
  );
  console.log(`${indent}  ${ids.slice(0, 20).join(', ')}${ids.length > 20 ? `, …and ${ids.length - 20} more` : ''}`);
}

function printHuman(report, details) {
  console.log(
    `landscape diff — ${report.base.ref} (${report.base.commit.slice(0, 12)}) -> working tree`,
  );
  console.log(
    `generated snapshot: ${report.generated.synchronized ? 'synchronized' : report.generated.status}`,
  );
  if (report.totalChanges === 0) {
    console.log('no landscape changes (identity, placement or fields)');
  } else {
    for (const kind of IDENTITY_CLASSES) {
      const rows = report.changes[kind];
      if (rows.length === 0) continue;
      console.log(`${kind} (${rows.length})`);
      for (const row of rows) console.log(`  - ${describeChange(kind, row)}`);
    }
    if (report.changes.fieldsChanged.length > 0) {
      console.log(`fieldsChanged (${report.changes.fieldsChanged.length}), by what they mean:`);
      printFieldGroups(details.landscape);
    }
    printRestamped(report.changes.restamped);
    console.log(`total reported changes: ${report.totalChanges}`);
  }
    const evidenceHints = report.hints.filter((hint) => hint.kind === 'evidence');
  if (evidenceHints.length > 0) {
    console.log(`changed facts whose evidence date did not move (${evidenceHints.length}):`);
    for (const hint of evidenceHints) console.log(`  - ${hint.message}`);
  }
  for (const hint of report.hints) {
    if (hint.kind !== 'evidence') console.log(`hint: ${hint.message}`);
  }

  const people = report.people;
  if (people.status !== 'compared') {
    console.log(`PEOPLE: unavailable — ${people.reason}`);
    return;
  }
  const total = changeCount(people.changes);
  console.log(`PEOPLE: ${total === 0 ? 'no changes' : `${total} change(s)`}`);
  if (people.changes.added.length > 0) {
    console.log(`  added (${people.changes.added.length})`);
    for (const row of people.changes.added) console.log(`    - person:${row.id} (${row.name})`);
  }
  if (people.changes.removed.length > 0) {
    console.log(`  removed (${people.changes.removed.length})`);
    for (const row of people.changes.removed) {
      console.log(
        `    - person:${row.id} (${row.name})${row.works ? ` — had works: ${row.works.join(', ')}; their byline disappears from those rows` : ''}${
          row.registered ? ` — registered${row.registered.replacedBy ? `, replaced by person:${row.registered.replacedBy}` : ''}` : ''
        }`,
      );
    }
  }
  if (people.changes.fieldsChanged.length > 0) {
    console.log(`  fieldsChanged (${people.changes.fieldsChanged.length}), by what they mean:`);
    printFieldGroups(details.people, '  ');
  }
  printRestamped(people.changes.restamped, '  ');
  for (const hint of people.hints ?? []) console.log(`  hint: ${hint.message}`);
}

function readGitJsonIfPresent(commit, relativeFile) {
  const result = spawnSync('git', ['-C', projectRoot, 'show', `${commit}:${relativeFile}`], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) return {present: false};
  try {
    return {present: true, value: JSON.parse(result.stdout)};
  } catch (error) {
    fail(`${relativeFile} at base revision is malformed JSON: ${error.message}`);
  }
}

function readWorkingJsonIfPresent(relativeFile) {
  const file = path.join(projectRoot, relativeFile);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${relativeFile} is malformed JSON: ${error.message}`);
  }
}

function docsPageExists(permalink) {
  const rel = permalink.replace(/^\/docs\/?/, '');
  return ['.md', '.mdx', '/index.md', '/index.mdx'].some((suffix) =>
    fs.existsSync(path.join(projectRoot, 'docs', `${rel}${suffix}`)),
  );
}

try {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    console.log(USAGE);
  } else {
    const commit = resolveBase(options.base);
    const baseLandscape = loadGitLandscape(commit);
    const currentLandscape = loadLandscapeSource(sourceDirectory);
    // The registry is read from the working tree only: a rename is declared in
    // the same change that makes it. Absent file, no declared renames.
    const registry = readWorkingJsonIfPresent('data/retired-ids.json');
    // Absent file, nothing redirected (a fixture repository).
    const redirects = readWorkingJsonIfPresent('data/redirects.json');
    const redirectedFrom = new Set(
      (redirects?.redirects ?? []).flatMap(({from}) => (Array.isArray(from) ? from : [from])),
    );
    const {changes, fieldDetails, hints} = compareLandscapes(baseLandscape, currentLandscape, {
      registry,
      docsPageExists,
      redirectedFrom,
    });
    const summary = Object.fromEntries(
      Object.entries(changes).map(([kind, rows]) => [kind, rows.length]),
    );
    const expectedGenerated = serializeLandscape(currentLandscape);
    const generatedExists = fs.existsSync(generatedFile);
    const generatedSynchronized =
      generatedExists && fs.readFileSync(generatedFile, 'utf8') === expectedGenerated;

    // People are optional here: a fixture repository, or a base older than the
    // directory, has no data/people.json, and that is "unavailable", not an error.
    const basePeople = readGitJsonIfPresent(commit, 'data/people.json');
    const currentPeople = readWorkingJsonIfPresent('data/people.json');
    let people;
    let peopleDetails = [];
    if (!basePeople.present) {
      people = {status: 'unavailable', reason: 'data/people.json is absent at the base revision'};
    } else if (!currentPeople) {
      people = {status: 'unavailable', reason: 'data/people.json is absent in the working tree'};
    } else {
      const compared = comparePeople(basePeople.value.people ?? [], currentPeople.people ?? [], {registry});
      peopleDetails = compared.fieldDetails;
      people = {
        status: 'compared',
        summary: Object.fromEntries(Object.entries(compared.changes).map(([kind, rows]) => [kind, rows.length])),
        totalChanges: changeCount(compared.changes),
        changes: compared.changes,
        hints: compared.hints,
      };
    }

    const report = {
      base: {ref: options.base, commit},
      current: 'working-tree authoritative shelves',
      generated: {
        file: 'data/landscape.json',
        synchronized: generatedSynchronized,
        status: generatedSynchronized ? 'current' : generatedExists ? 'stale' : 'missing',
      },
      summary,
      totalChanges: changeCount(changes),
      changes,
      hints,
      people,
    };
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else printHuman(report, {landscape: fieldDetails, people: peopleDetails});
  }
} catch (error) {
  console.error(`landscape:diff: ${error.message}`);
  process.exitCode = 1;
}
