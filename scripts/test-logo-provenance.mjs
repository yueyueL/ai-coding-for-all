import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const audit = fileURLToPath(new URL('./audit-landscape-logos.mjs', import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-provenance-'));
const source = 'https://github.com/apple-touch-icon.png';
const slug = 'example-project';
const write = (name, value) => fs.writeFileSync(path.join(root, 'data', name), `${JSON.stringify(value)}\n`);
fs.mkdirSync(path.join(root, 'data'));
try {
  write('landscape.json', {categories: [{key: 'tools', subcategories: [{key: 'agents', items: [{kind: 'map-only', id: slug}]}]}]});
  write('logo-brand-aliases.json', {checked: '2026-10-19', groups: []});
  write('logo-monogram-reviews.json', {items: []});
  write('logo-simple-icons-aliases.json', {aliases: {}});
  write('logos-manifest.json', {items: [{slug, file: `${slug}.png`, source}]});
  const run = () => spawnSync(process.execPath, [audit, '--json'], {cwd: root, encoding: 'utf8'});
  write('logo-overrides.json', {});
  let result = run();
  assert.notEqual(result.status, 0, 'a hosting-platform favicon must not silently count as a reviewed product image');
  assert.match(result.stderr, /GitHub host favicon.*owner-brand review/);
  write('logo-overrides.json', {[slug]: {url: source, note: 'Official GitHub-owned program; the parent mark identifies its actual publisher.'}});
  result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).exactAssets, 1, 'an explicit reviewed owner-brand decision remains an image');
  write('logo-overrides.json', {[slug]: {url: source}});
  assert.notEqual(run().status, 0, 'an asset URL alone is not an ownership review');
  write('logo-overrides.json', {[slug]: {url: `${source}?different`, note: 'Reviewed owner.'}});
  assert.notEqual(run().status, 0, 'the review must name the exact fetched source');
  write('logo-overrides.json', {});
  write('logos-manifest.json', {items: [{slug, file: `${slug}.svg`, source: 'https://example.org/product.svg'}]});
  assert.equal(run().status, 0, 'an unrelated official product asset needs no hosting-platform exception');
  console.log('Logo provenance passed: host favicon refusal, exact owner review, missing/mismatched review rejection, own-brand control.');
} finally {
  fs.rmSync(root, {recursive: true, force: true});
}
