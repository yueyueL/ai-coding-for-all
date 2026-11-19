import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {
  loadLandscapeSource,
  serializeLandscape,
  writeLandscapeSource,
} from './lib/landscape-source.mjs';

const canonical = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-source-test-'));

/** Rename one shelf in a fixture, file, key and manifest path together, so the
 * ONLY thing wrong is the new key itself. */
function renameShelf(fixture, pillar, from, to) {
  const oldFile = path.join(fixture, pillar, `${from}.json`);
  const shelf = JSON.parse(fs.readFileSync(oldFile, 'utf8'));
  shelf.key = to;
  fs.unlinkSync(oldFile);
  fs.writeFileSync(path.join(fixture, pillar, `${to}.json`), `${JSON.stringify(shelf, null, 2)}\n`);
  const manifestFile = path.join(fixture, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  for (const category of manifest.categories) {
    category.subcategories = category.subcategories.map((file) =>
      file === `${pillar}/${from}.json` ? `${pillar}/${to}.json` : file,
    );
  }
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
}

function expectFailure(label, mutate, pattern) {
  const fixture = path.join(temporary, label);
  writeLandscapeSource(canonical, fixture);
  mutate(fixture);
  try {
    loadLandscapeSource(fixture);
    throw new Error(`${label}: expected failure but source loaded`);
  } catch (error) {
    if (!pattern.test(error.message)) throw error;
  }
}

try {
  const roundTrip = path.join(temporary, 'round-trip');
  const result = writeLandscapeSource(canonical, roundTrip);
  const rebuilt = serializeLandscape(loadLandscapeSource(roundTrip));
  const original = serializeLandscape(canonical);
  if (rebuilt !== original) throw new Error('round-trip bytes differ from canonical');
  // 55 -> 54 on 2026-08-28: tools/containers-ci was retired. Its 72 entries were
  // generic container and CI infrastructure with no AI component, removed under
  // the strict-scope decision; an empty shelf cannot be server-rendered, so the
  // shelf goes with them rather than sitting on the map as an empty promise.
  // 54 -> 52 on 2026-08-29: tools/documentation-api-generation and
  // tools/version-control were emptied by the strict-scope removal — hosted
  // documentation platforms and generic version control, neither with an AI
  // component. An empty shelf cannot be server-rendered, so the shelf is
  // retired with its entries rather than left as an empty promise.
  // 52 -> 53 on 2026-08-29: resources/university-class-materials was split out
  // of resources/courses-you-can-finish. No entry was added or removed — 364 of
  // that shelf's 636 rows were university classes whose materials are public
  // and whose enrolment is not, which is a different thing from a course you
  // can sign up for and finish. Shelved together, no grouping of the page
  // worked: the best cut still put 226 courses under one heading. The split is
  // the fix, and the two shelves now group cleanly at 72 and 113.
  // 53 -> 59 on 2026-09-24:
  // - resources/official-docs was split out of resources/specifications-references,
  //   which held four reader needs on one shelf (the docs you use daily, the
  //   protocols AI tools share, law, and AI-use rules); the standards,
  //   specifications and policy half kept the key.
  // - tools/language-and-regional-models, tools/code-editors-runtimes and
  //   tools/ml-frameworks-libraries split off (models built for a language, and
  //   the editors, apps and libraries filed under "Notebooks"); tools/model-hubs
  //   merged into the models shelf and its key is registered in
  //   data/retired-ids.json `shelves`.
  // - opportunities/research-computing split off cloud-compute-gpu (rows that
  //   need an institution) and opportunities/educator-programmes off
  //   student-programmes and developer-memberships.
  // - opportunities/bootcamps-apprenticeships split off sponsored-training:
  //   months-long routes to a first job are a different decision from training
  //   someone else pays for that you can start tonight or take part time.
  // No entry was added or removed by a split or merge itself.
  // 59 -> 60 on 2026-10-18: personal-bots adds continuing app/browser
  // assistants, distinct from browser chat and issue-to-PR coding agents.
  if (result.shelves !== 60) throw new Error(`expected 60 shelves, found ${result.shelves}`);

  expectFailure(
    'missing',
    (fixture) => fs.unlinkSync(path.join(fixture, 'tools', 'general-assistants.json')),
    /does not exist/,
  );
  expectFailure(
    'orphan',
    (fixture) => fs.writeFileSync(path.join(fixture, 'tools', 'orphan.json'), '{}\n'),
    /unreferenced shelf/,
  );
  expectFailure(
    'duplicate',
    (fixture) => {
      const file = path.join(fixture, 'manifest.json');
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
      manifest.categories[0].subcategories.push(manifest.categories[0].subcategories[0]);
      fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
    },
    /referenced more than once/,
  );
  expectFailure(
    'path-mismatch',
    (fixture) => {
      const file = path.join(fixture, 'tools', 'general-assistants.json');
      const shelf = JSON.parse(fs.readFileSync(file, 'utf8'));
      shelf.key = 'wrong-key';
      fs.writeFileSync(file, `${JSON.stringify(shelf, null, 2)}\n`);
    },
    /path must be/,
  );
  // A shelf key is a public address carried WITHOUT its pillar
  // (shelf-<key>.json, /learning?kind=, #shelf-group-), so these fail loudly
  // here rather than as a silently shadowed module or anchor (2026-09-24).
  expectFailure(
    'repeated-across-pillars',
    (fixture) => renameShelf(fixture, 'tools', 'general-assistants', 'books'),
    /resources\/books\.json: shelf key 'books' is already a shelf on tools/,
  );
  expectFailure(
    'reserved-module-name',
    (fixture) => renameShelf(fixture, 'tools', 'general-assistants', 'summaries'),
    /shelf key 'summaries' is reserved/,
  );
  expectFailure(
    'reserved-anchor-prefix',
    (fixture) => renameShelf(fixture, 'tools', 'general-assistants', 'entry-points'),
    /shelf key 'entry-points' is reserved/,
  );
  expectFailure(
    'equals-a-group-key',
    (fixture) => renameShelf(fixture, 'tools', 'general-assistants', 'work-surfaces'),
    /shelf key 'work-surfaces' equals a group key of 'tools'/,
  );
  expectFailure(
    'not-kebab-case',
    (fixture) => renameShelf(fixture, 'tools', 'general-assistants', 'General_Assistants'),
    /must be lower-case kebab-case/,
  );

  const applyFixture = path.join(temporary, 'canonical-apply');
  const sourceDirectory = path.join(applyFixture, 'data', 'landscape-source');
  const landscapeFile = path.join(applyFixture, 'data', 'landscape.json');
  writeLandscapeSource(canonical, sourceDirectory);
  fs.writeFileSync(landscapeFile, serializeLandscape(canonical));
  let target = null;
  for (const category of canonical.categories) {
    for (const shelf of category.subcategories) {
      const row = shelf.items.find((item) => item.kind === 'map-only');
      if (row) {
        target = {category: category.key, shelf: shelf.key, row};
        break;
      }
    }
    if (target) break;
  }
  if (!target) throw new Error('test fixture has no map-only row');
  const replacement = {...target.row, summary: `${target.row.summary} [source-sync-test]`};
  const waveFile = path.join(applyFixture, 'wave.json');
  fs.writeFileSync(
    waveFile,
    `${JSON.stringify({
      label: 'landscape-source-test',
      placements: {
        replace: {
          pillar: target.category,
          subcategory: target.shelf,
        },
      },
      replace: replacement,
      add: [],
    }, null, 2)}\n`,
  );
  execFileSync(
    process.execPath,
    [path.resolve('scripts/apply-landscape-audit-wave.mjs'), 'data/landscape.json', waveFile],
    {cwd: applyFixture, stdio: 'pipe'},
  );
  const applied = fs.readFileSync(landscapeFile, 'utf8');
  const rebuiltAfterApply = serializeLandscape(loadLandscapeSource(sourceDirectory));
  if (applied !== rebuiltAfterApply || !applied.includes('[source-sync-test]')) {
    throw new Error('canonical wave apply did not update source and snapshot together');
  }

  const movedLandscape = JSON.parse(applied);
  const destinationShelf = movedLandscape.categories
    .find((category) => category.key === target.category)
    ?.subcategories.find((shelf) => shelf.key !== target.shelf);
  if (!destinationShelf) throw new Error('test fixture has no destination shelf for a move');
  const movedReplacement = {...replacement, summary: `${target.row.summary} [source-move-test]`};
  fs.writeFileSync(
    waveFile,
    `${JSON.stringify({
      label: 'landscape-source-move-test',
      placements: {
        replace: {
          pillar: target.category,
          subcategory: destinationShelf.key,
          from: {
            pillar: target.category,
            subcategory: target.shelf,
          },
        },
      },
      replace: movedReplacement,
      add: [],
    }, null, 2)}\n`,
  );
  execFileSync(
    process.execPath,
    [path.resolve('scripts/apply-landscape-audit-wave.mjs'), 'data/landscape.json', waveFile],
    {cwd: applyFixture, stdio: 'pipe'},
  );
  const movedBytes = fs.readFileSync(landscapeFile, 'utf8');
  const rebuiltAfterMove = loadLandscapeSource(sourceDirectory);
  if (movedBytes !== serializeLandscape(rebuiltAfterMove)) {
    throw new Error('canonical wave move did not update source and snapshot together');
  }
  const movedSource = rebuiltAfterMove.categories
    .find((category) => category.key === target.category)
    ?.subcategories.find((shelf) => shelf.key === target.shelf)
    ?.items.filter((item) => item.id === target.row.id).length;
  const movedDestination = rebuiltAfterMove.categories
    .find((category) => category.key === target.category)
    ?.subcategories.find((shelf) => shelf.key === destinationShelf.key)
    ?.items.filter((item) => item.id === target.row.id).length;
  if (movedSource !== 0 || movedDestination !== 1 || !movedBytes.includes('[source-move-test]')) {
    throw new Error('canonical wave move did not relocate exactly one row');
  }

  console.log('Landscape source tests passed: round-trip, 9 negative controls, canonical wave sync, and cross-shelf move sync.');
} finally {
  fs.rmSync(temporary, {recursive: true, force: true});
}
