// CHECK — every place the code names a shelf by its KEY is listed, with its role.
//
// A shelf key is data (data/landscape-source/<pillar>/<key>.json) and a public
// address, but about a dozen code sites also use it as a ROLE: the scope rule
// on the three structured learning shelves, 'Evidence:' instead of 'Learn it:'
// for research-benchmarks, the navigator's purpose for model-api-access and
// friends, the learner order of /learning's Kind axis, the free-training
// wording. Rename, split or merge one of those shelves and the role switches
// off with no error anywhere: `.get(sub.key)` returns undefined, a Set stops
// matching, a blurb stops rendering. Measured by the 2026-09-24 mechanics
// audit, which found the sites by hand.
//
// So every quoted string in src/, plugins/ and scripts/ (tests and fixtures
// excluded) that EXACTLY equals a live or registered-retired shelf key must be
// listed in scripts/fixtures/shelf-key-literals.json with the role it plays
// and how many times the file says it. This fails on:
//   - a new literal nobody listed (a new role, or a new coincidence to explain);
//   - a listed literal that is gone, or whose count changed (the list is stale);
//   - a listed literal that names no LIVE shelf (the shelf was renamed, merged
//     or split away and this role silently went with it).
// Exact strings only, and comments are not code: 'evaluation' is a topic word
// as often as a shelf, so a substring match would drown the list.
//
//   node scripts/test-shelf-key-literals.mjs           check
//   node scripts/test-shelf-key-literals.mjs --print   print what the scan finds
//
// Runs before the build in `npm run check`: it reads source files only.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {stringLiterals} from './lib/string-literals.mjs';

const root = path.join(import.meta.dirname, '..');
const FIXTURE = 'scripts/fixtures/shelf-key-literals.json';

// --- the scanner is not blind, and not fooled (controls) ------------------------

{
  const values = (source, jsx = false) => stringLiterals(source, {jsx}).map((literal) => literal.value);
  assert.deepEqual(values(`const a = 'forums-qa'; const b = "books";`), ['forums-qa', 'books']);
  assert.deepEqual(values('const t = `books`; const u = `shelf-${key}`;'), ['books'], 'an interpolated template is not an exact key');
  assert.deepEqual(values('const t = `a ${"books"} b`;'), ['books'], 'code inside an interpolation is scanned');
  assert.deepEqual(values(`// 'forums-qa' in a comment\n/* "books" */ const x = 1;`), [], 'comments are not code');
  assert.deepEqual(
    values(`const re = /^["']|["']$/g; const k = 'books';`),
    ['books'],
    'a quote inside a regular expression does not open a string',
  );
  assert.deepEqual(values(`const half = a / 2; const k = 'books'; const q = b / 3;`), ['books'], 'division is not a regex');
  assert.deepEqual(values(`const u = 'https://example.com/books'; const k = 'books';`), ['https://example.com/books', 'books']);
  assert.deepEqual(
    values(`return <p className="books">Don't do it, it's '{k}'</p>; const z = 'forums-qa';`, true),
    ['books', 'forums-qa'],
    'JSX: attribute strings are literals, apostrophes in text are prose',
  );
  assert.deepEqual(
    values(`const x = (<A b={'books'}><B/>{c ? 'forums-qa' : null}</A>);`, true),
    ['books', 'forums-qa'],
  );
  assert.deepEqual(values(`if (a < b && c > 'books') {}`, true), ['books'], 'a comparison is not a JSX element');
  assert.deepEqual(values(`const m = new Map<string, 'books'>();`, true), ['books'], 'a generic is not a JSX element');
  const lines = stringLiterals(`\n\nconst a = 'x';\n/*\n*/\nconst b = "y";`).map((literal) => literal.line);
  assert.deepEqual(lines, [3, 6], 'line numbers survive comments');
}

// --- what the code says ---------------------------------------------------------------

const landscape = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape.json'), 'utf8'));
const liveKeys = new Set();
for (const category of landscape.categories) {
  for (const sub of category.subcategories) liveKeys.add(sub.key);
}
const registry = JSON.parse(fs.readFileSync(path.join(root, 'data', 'retired-ids.json'), 'utf8'));
const retiredKeys = new Set(Object.keys(registry.shelves ?? {}).map((key) => key.split('/')[1]).filter(Boolean));
const keys = new Set([...liveKeys, ...retiredKeys]);
assert.ok(liveKeys.size >= 50, `only ${liveKeys.size} shelf keys read from data/landscape.json`);

const SCANNED = ['src', 'plugins', 'scripts'];
const excluded = (rel) =>
  rel.startsWith('scripts/fixtures/') ||
  /^scripts\/test-[^/]+$/.test(rel) ||
  rel === 'scripts/lib/string-literals.mjs';
const walk = (dir) =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(?:[cm]?js|jsx|tsx?)$/.test(entry.name) ? [full] : [];
  });
const found = new Map(); // `${file}\0${key}` -> {file, key, lines}
let scannedFiles = 0;
for (const dir of SCANNED) {
  for (const full of walk(path.join(root, dir))) {
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (excluded(rel)) continue;
    scannedFiles += 1;
    for (const literal of stringLiterals(fs.readFileSync(full, 'utf8'), {jsx: /\.[jt]sx$/.test(rel)})) {
      if (!keys.has(literal.value)) continue;
      const id = `${rel}\0${literal.value}`;
      if (!found.has(id)) found.set(id, {file: rel, key: literal.value, lines: []});
      found.get(id).lines.push(literal.line);
    }
  }
}
// The scan reached the files the audit named, or it is blind rather than clean.
for (const rel of ['src/lib/learningFilter.ts', 'plugins/lib/relationships.js', 'scripts/validate-landscape.mjs']) {
  assert.ok(
    [...found.values()].some((hit) => hit.file === rel),
    `the scan found no shelf key in ${rel} — the scanner has stopped matching, so this check would pass vacuously`,
  );
}

if (process.argv.includes('--print')) {
  for (const hit of [...found.values()].sort((a, b) => (a.file + a.key < b.file + b.key ? -1 : 1))) {
    console.log(`${hit.file}\t${hit.key}\t${hit.lines.length}\tlines ${hit.lines.join(',')}`);
  }
  process.exit(0);
}

// --- what the fixture says --------------------------------------------------------------

const fixture = JSON.parse(fs.readFileSync(path.join(root, FIXTURE), 'utf8'));
const errors = [];
const listed = new Map();
for (const entry of fixture.literals ?? []) {
  const id = `${entry.file}\0${entry.key}`;
  if (listed.has(id)) errors.push(`${FIXTURE}: ${entry.file} '${entry.key}' is listed twice`);
  listed.set(id, entry);
  if (typeof entry.role !== 'string' || entry.role.trim().length < 20) {
    errors.push(`${FIXTURE}: ${entry.file} '${entry.key}' needs a role of at least 20 characters — what breaks if this shelf is renamed?`);
  }
  if (!liveKeys.has(entry.key)) {
    errors.push(
      `${entry.file}: '${entry.key}' names no live shelf${retiredKeys.has(entry.key) ? ' (it is a RETIRED key in data/retired-ids.json)' : ''} — the role "${entry.role}" is switched off. Point it at the shelf that replaced it, move the role into the shelf file, or delete it, then update ${FIXTURE}`,
    );
  }
}
for (const [id, hit] of found) {
  const entry = listed.get(id);
  const where = `${hit.file}:${hit.lines.join(',')}`;
  if (!entry) {
    errors.push(
      `${where}: '${hit.key}' is a shelf key, and this literal is not in ${FIXTURE}. If the code gives that shelf a role, list it with the role (so a rename cannot switch it off silently); if the string only coincides with a shelf key, list it and say so`,
    );
  } else if (entry.count !== hit.lines.length) {
    errors.push(
      `${where}: '${hit.key}' appears ${hit.lines.length} time(s), and ${FIXTURE} says ${entry.count} — list what changed and why`,
    );
  }
}
for (const [id, entry] of listed) {
  if (!found.has(id)) {
    errors.push(`${FIXTURE}: ${entry.file} '${entry.key}' is no longer in that file — drop the entry`);
  }
}

if (errors.length > 0) {
  console.error(`Shelf-key literals failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
const roles = [...listed.values()].filter((entry) => !/^coincidence\b/i.test(entry.role)).length;
console.log(
  `Shelf-key literals passed: ${found.size} (file, key) literals in ${scannedFiles} files, every one listed — ${roles} role-bearing, ${listed.size - roles} coincidences.`,
);
