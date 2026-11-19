import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const projectRoot = path.join(import.meta.dirname, '..');
const validator = path.join(projectRoot, 'scripts', 'validate-landscape.mjs');

function run(cwd, args = []) {
  return spawnSync(process.execPath, [validator, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function outputOf(result) {
  return `${result.stdout}${result.stderr}`;
}

const ordinary = run(projectRoot);
assert.equal(ordinary.status, 0, outputOf(ordinary));
const ordinaryLines = ordinary.stdout.trim().split(/\r?\n/);
assert(
  ordinaryLines.length < 60,
  `default validator output must stay concise; received ${ordinaryLines.length} lines`,
);
assert.doesNotMatch(
  ordinary.stdout,
  /declare(?:s|d) (?:it is a )?distinct product/,
  'successful coexistence details belong behind --verbose',
);
assert.match(ordinary.stdout, /Landscape validation passed:/);

const detailed = run(projectRoot, ['--verbose']);
assert.equal(detailed.status, 0, outputOf(detailed));
assert.match(
  detailed.stdout,
  /declare(?:s|d) (?:it is a )?distinct product/,
  '--verbose must retain same-domain coexistence diagnostics',
);
assert(
  detailed.stdout.split(/\r?\n/).length > ordinaryLines.length,
  '--verbose must add detail rather than changing validation semantics',
);

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-output-test-'));
try {
  fs.mkdirSync(path.join(fixtureRoot, 'data'));
  fs.mkdirSync(path.join(fixtureRoot, 'src', 'data'), {recursive: true});
  fs.symlinkSync(path.join(projectRoot, 'docs'), path.join(fixtureRoot, 'docs'));
  fs.symlinkSync(path.join(projectRoot, 'static'), path.join(fixtureRoot, 'static'));
  fs.copyFileSync(
    path.join(projectRoot, 'src', 'data', 'languageLabels.json'),
    path.join(fixtureRoot, 'src', 'data', 'languageLabels.json'),
  );

  for (const file of ['logos-manifest.json', 'logo-brand-aliases.json']) {
    fs.copyFileSync(
      path.join(projectRoot, 'data', file),
      path.join(fixtureRoot, 'data', file),
    );
  }

  const landscape = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
  );
  const invalid = landscape.categories
    .flatMap((category) => category.subcategories)
    .flatMap((subcategory) => subcategory.items)
    .find((item) => item.kind === 'map-only' && item.summary);
  assert(invalid, 'fixture needs one map-only summary to invalidate');
  invalid.summary = invalid.summary.replace(/\.$/, '');
  if (invalid.summary.endsWith('.')) invalid.summary += ' invalid';
  fs.writeFileSync(
    path.join(fixtureRoot, 'data', 'landscape.json'),
    `${JSON.stringify(landscape, null, 2)}\n`,
  );

  const failure = run(fixtureRoot);
  assert.notEqual(failure.status, 0, 'invalid landscape must fail in default mode');
  assert.match(
    outputOf(failure),
    /summary must end with a period/,
    'concise mode must never suppress actionable validation errors',
  );
} finally {
  fs.rmSync(fixtureRoot, {recursive: true, force: true});
}

console.log(
  `landscape validator output tests passed: ${ordinaryLines.length} default lines; verbose and failure diagnostics preserved.`,
);
