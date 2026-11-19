// Regenerate the regional tables on the country-specific learning guide, and
// the "where it applies" counts on the two training overviews.
//
//   node scripts/generate-learn-shelves.mjs          rewrite every marked index
//   node scripts/generate-learn-shelves.mjs --check  exit 1 if any block drifted
//
// The --check mode is what validate-content invokes: it regenerates each
// marked block from front matter + the landscape join and byte-compares. A
// hand edit inside the markers, a made_by change that never reran the
// generator, or a scope change on the landscape all fail the build with the
// file named. Edit the DATA, rerun the generator, commit both.

import fs from 'node:fs';
import path from 'node:path';
import {
  COUNT_PAGES,
  COUNTRY_PAGE,
  REGIONS,
  collectCountryRows,
  countBlock,
  countMarker,
  countryBlock,
  countryMarker,
  withCountBlock,
  withCountryBlock,
} from './lib/country-shelf.mjs';

const projectRoot = process.cwd();
const checkOnly = process.argv.includes('--check');

let drifted = 0;
let written = 0;
// Every row the guide lists: entry front matter (country_shelf* fields) plus
// the training shelves' provider-confirmed country lists (data/regions.json
// places each country). Read once, rendered twice.
const countryRows = collectCountryRows(projectRoot);
// Six region tables, same drift contract as the course shelves.
{
  const pageFile = path.join(projectRoot, COUNTRY_PAGE);
  let text = fs.readFileSync(pageFile, 'utf8');
  let changed = false;
  for (const region of REGIONS) {
    if (!text.includes(countryMarker(region, 'begin'))) {
      console.log(`  (no markers) country:${region}`);
      continue;
    }
    const next = withCountryBlock(text, region, countryBlock(projectRoot, region, countryRows));
    if (next !== text) {
      changed = true;
      text = next;
      if (checkOnly) {
        console.error(
          `learn shelves: country table '${region}' drifted from entry front matter — run \`node scripts/generate-learn-shelves.mjs\` and commit the result`,
        );
        drifted += 1;
      }
    }
  }
  if (changed && !checkOnly) {
    fs.writeFileSync(pageFile, text);
    console.log('  rewrote     country tables');
    written += 1;
  }
}

// "Where it applies" counts on each training overview, from the same rows.
for (const [shelfKey, page] of Object.entries(COUNT_PAGES)) {
  const pageFile = path.join(projectRoot, page);
  if (!fs.existsSync(pageFile)) {
    console.log(`  (no page) counts:${shelfKey}`);
    continue;
  }
  const text = fs.readFileSync(pageFile, 'utf8');
  if (!text.includes(countMarker(shelfKey, 'begin'))) {
    console.log(`  (no markers) counts:${shelfKey}`);
    continue;
  }
  const next = withCountBlock(text, shelfKey, countBlock(projectRoot, shelfKey, countryRows));
  if (next === text) continue;
  if (checkOnly) {
    console.error(
      `learn shelves: country counts on ${page} drifted from the shelf data — run \`node scripts/generate-learn-shelves.mjs\` and commit the result`,
    );
    drifted += 1;
  } else {
    fs.writeFileSync(pageFile, next);
    console.log(`  rewrote     country counts (${shelfKey})`);
    written += 1;
  }
}

if (checkOnly && drifted > 0) process.exit(1);
console.log(
  checkOnly
    ? 'learn shelves: all marked blocks match their data'
    : `learn shelves: ${written} block(s) rewritten`,
);
