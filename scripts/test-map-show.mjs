// CHECK — the maps' "Show: Names · Icons only" choice (src/lib/mapShow.ts):
// the stored value heals, a choice for one map leaves the others alone, and the
// pre-paint script docusaurus.config.ts puts on every page decides exactly what
// the switch's own reader decides, for every stored value below.
//
// The last part is the one that matters most and is the easiest to get wrong:
// the head script and readMapShow are two readings of one stored string, and a
// check that compares two derived views is only as good as the proof that both
// are derived the same way (README, "Conventions that are not obvious"). So the
// script is not re-implemented here — its exact text is run in a sandbox with a
// fake <html> and a fake localStorage.
//
//   node --experimental-strip-types scripts/test-map-show.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  MAP_SHOW_MAPS,
  MAP_SHOW_STORAGE_KEY,
  mapShowAttribute,
  mapShowHeadScript,
  parseMapShow,
  readMapShow,
  serializeMapShow,
  writeMapShow,
} from '../src/lib/mapShow.ts';

const projectRoot = process.cwd();

/** A localStorage stand-in that records what was written. */
function fakeStorage(initial) {
  const items = new Map(initial === undefined || initial === null ? [] : [[MAP_SHOW_STORAGE_KEY, initial]]);
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
    raw: () => (items.has(MAP_SHOW_STORAGE_KEY) ? items.get(MAP_SHOW_STORAGE_KEY) : null),
  };
}

/** Storage as a private window can present it: every call throws. */
const blocked = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
  removeItem() {
    throw new Error('SecurityError');
  },
};

// 1. Reading: only "icons" for a known map counts; everything else is Names.
const STORED = [
  null,
  '{"landscape":"icons"}',
  '{"learning":"icons","people":"icons"}',
  '{"landscape":"icons","learning":"names"}',
  '{"landscape":"grid"}',
  '{"landscape":true}',
  '{"Landscape":"icons"}',
  '{"atlas":"icons","people":"icons"}',
  '{"__proto__":{"landscape":"icons"}}',
  '{"constructor":"icons"}',
  '{}',
  '[]',
  '["landscape"]',
  'null',
  '"icons"',
  'icons',
  '{"landscape":"icons"',
  '',
];
const expected = {
  '{"landscape":"icons"}': {landscape: 'icons'},
  '{"learning":"icons","people":"icons"}': {learning: 'icons', people: 'icons'},
  '{"landscape":"icons","learning":"names"}': {landscape: 'icons'},
  '{"atlas":"icons","people":"icons"}': {people: 'icons'},
};
for (const raw of STORED) {
  for (const map of MAP_SHOW_MAPS) {
    const want = expected[raw]?.[map] ?? 'names';
    assert.equal(readMapShow(fakeStorage(raw), map), want, `${map} from ${JSON.stringify(raw)}`);
  }
}

// 2. Healing: a value this version does not fully understand is rewritten to
// the part it does, or removed; a clean value and an empty slot are left alone.
for (const [raw, healed] of [
  [null, null],
  ['{"landscape":"icons"}', '{"landscape":"icons"}'],
  ['{"landscape":"icons","learning":"names"}', '{"landscape":"icons"}'],
  ['{"atlas":"icons","people":"icons"}', '{"people":"icons"}'],
  ['{"landscape":"grid"}', null],
  ['{}', null],
  ['[]', null],
  ['icons', null],
  ['', null],
]) {
  const storage = fakeStorage(raw);
  readMapShow(storage, 'learning');
  assert.equal(storage.raw(), healed, `${JSON.stringify(raw)} heals to ${JSON.stringify(healed)}`);
}
assert.deepEqual(parseMapShow('{"people":"icons"}'), {choices: {people: 'icons'}, heal: false});
assert.deepEqual(parseMapShow(null), {choices: {}, heal: false});
assert.equal(serializeMapShow({}), null, 'nothing chosen stores nothing');

// 3. Writing: one map's choice keeps the others'; Names is the absence of an
// entry, and the key goes when no map is on icons.
{
  const storage = fakeStorage(null);
  writeMapShow(storage, 'learning', 'icons');
  assert.equal(storage.raw(), '{"learning":"icons"}');
  writeMapShow(storage, 'landscape', 'icons');
  assert.deepEqual(JSON.parse(storage.raw()), {landscape: 'icons', learning: 'icons'});
  writeMapShow(storage, 'learning', 'names');
  assert.equal(storage.raw(), '{"landscape":"icons"}', 'Names on one map leaves the other on icons');
  writeMapShow(storage, 'landscape', 'names');
  assert.equal(storage.raw(), null, 'the key is removed once every map is back on Names');
  // Writing over a corrupt value replaces it rather than failing.
  const corrupt = fakeStorage('{not json');
  writeMapShow(corrupt, 'people', 'icons');
  assert.equal(corrupt.raw(), '{"people":"icons"}');
}

// 4. Blocked storage throws to the caller, which keeps the page view's own
// choice (src/components/MapTile/show.tsx); nothing here swallows it silently.
assert.throws(() => readMapShow(blocked, 'landscape'));
assert.throws(() => writeMapShow(blocked, 'landscape', 'icons'));

// 5. The head script: its exact text, run against every stored value above,
// sets data-show-<map>="icons" exactly where readMapShow says icons — and
// throws nothing, with storage blocked or not.
const script = mapShowHeadScript();
assert.ok(script.length <= 300, `the pre-paint script is ${script.length} characters, over the 300 it is allowed`);
assert.doesNotMatch(
  script,
  /localStorage\.getItem\(["']theme/,
  'plugins/people-evidence.js finds the theme key with this pattern; the script must not match it',
);
function runHead(storageGetter) {
  const attributes = new Map();
  const context = {
    document: {documentElement: {setAttribute: (name, value) => attributes.set(name, value)}},
    JSON,
  };
  Object.defineProperty(context, 'localStorage', {get: storageGetter});
  vm.runInNewContext(script, context);
  return attributes;
}
for (const raw of STORED) {
  const set = runHead(() => fakeStorage(raw));
  for (const map of MAP_SHOW_MAPS) {
    const want = readMapShow(fakeStorage(raw), map);
    assert.equal(
      set.get(mapShowAttribute(map)) ?? 'names',
      want,
      `the head script and readMapShow disagree about ${map} for ${JSON.stringify(raw)}`,
    );
  }
  for (const [name, value] of set) {
    assert.ok(MAP_SHOW_MAPS.some((map) => mapShowAttribute(map) === name), `the head script set ${name}`);
    assert.equal(value, 'icons');
  }
}
assert.equal(runHead(() => blocked).size, 0, 'blocked storage: no attribute, no error');
assert.equal(
  runHead(() => {
    throw new Error('SecurityError: localStorage is not available');
  }).size,
  0,
  'a storage getter that throws: no attribute, no error',
);

// 6. The stylesheets read the attribute the script writes. A renamed map or
// attribute would leave the switch storing a choice no rule ever applies.
//
// CHANGED 2026-10-31 (the Map, discovery round): /landscape has no Icons view
// any more — its two tiers of entries (logo-forward marks and full-name rows)
// replace the switch, so the page neither draws it nor styles the attribute.
// A choice stored for it before is still read and healed here (src/lib/
// mapShow.ts keeps the key, so old storage stays valid) and changes nothing
// on the page. What is checked for it instead: the page draws no switch.
const sheets = {
  learning: 'src/components/MapTile/styles.module.css',
  people: 'src/components/MapTile/styles.module.css',
};
{
  const page = fs.readFileSync(path.join(projectRoot, 'src/pages/landscape.tsx'), 'utf8');
  assert.ok(!/<MapShowToggle\b/.test(page), '/landscape draws the Show switch again, but no rule styles its Icons view');
}
for (const map of MAP_SHOW_MAPS) {
  if (!sheets[map]) continue;
  const css = fs.readFileSync(path.join(projectRoot, sheets[map]), 'utf8');
  assert.ok(
    css.includes(`[${mapShowAttribute(map)}='icons']`),
    `${sheets[map]} has no rule for html[${mapShowAttribute(map)}='icons']`,
  );
}

// 7. And docusaurus.config.ts puts the script on every page.
const config = fs.readFileSync(path.join(projectRoot, 'docusaurus.config.ts'), 'utf8');
assert.match(config, /headTags:\s*\[[^\]]*innerHTML:\s*mapShowHeadScript\(\)/, 'the pre-paint script is not in headTags');

console.log(
  `Map show passed: ${STORED.length} stored values x ${MAP_SHOW_MAPS.length} maps agree between readMapShow and the ${script.length}-character head script; healing, per-map writes and blocked storage behave.`,
);
