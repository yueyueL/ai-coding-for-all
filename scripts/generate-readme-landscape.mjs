#!/usr/bin/env node
// Writes README.md's "landscape at a glance": every current entry, by its
// logo, grouped as /landscape groups it (scripts/lib/readme-landscape.mjs says
// what is drawn and why).
//
//   npm run readme:landscape          rewrite the section from the records
//   npm run readme:landscape:check    what `npm run check` runs:
//       fails when README.md has no section, draws a logo static/logos/ no
//       longer has (a rename or a removal moved or deleted it), or is itself
//       past the budget kept clear of GitHub's 500 KiB README limit; says so,
//       without failing, when the section is only behind the catalogue, or
//       when the next refresh would be past the budget (a content change must
//       not fail for the README: `hub apply` does not rewrite README.md, so
//       a content change leaves it behind until someone runs the command
//       above, and that command refuses to write past the budget).
//   --strict                          a section behind the catalogue fails too
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {README_BUDGET, buildModel, missingLogos, readCatalogue, renderSection, spliceReadme, summarize} from './lib/readme-landscape.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readmeFile = path.join(root, 'README.md');
const args = new Set(process.argv.slice(2));
const check = args.has('--check');
const strict = args.has('--strict');
const kib = (bytes) => `${Math.round(bytes / 1024)} KiB`;

function fail(message) {
  console.error(`readme-landscape: ${message}`);
  process.exit(1);
}

const catalogue = readCatalogue(root);
const model = buildModel(catalogue);
const readme = fs.readFileSync(readmeFile, 'utf8');
let next;
try {
  next = spliceReadme(readme, renderSection(model));
} catch (error) {
  fail(error.message);
}
const bytes = Buffer.byteLength(next);
const {entries, logos, linked, shelves} = summarize(model);
const overBudget = bytes > README_BUDGET
  ? `README.md would be ${kib(bytes)}, past the ${kib(README_BUDGET)} kept clear of the 500 KiB GitHub shows of a README. ` +
    'Give the section less to draw in scripts/lib/readme-landscape.mjs: for example move one pillar to a page of its own and link it from the README.'
  : null;

if (!check) {
  if (overBudget) fail(overBudget);
  if (next !== readme) fs.writeFileSync(readmeFile, next);
  console.log(`readme-landscape: ${next === readme ? 'already current' : 'written'}: ${entries.toLocaleString('en-US')} entries on ${shelves} shelves, ${logos.toLocaleString('en-US')} with a logo, ${linked.toLocaleString('en-US')} of those linked to their official site; README.md is ${kib(bytes)} of the ${kib(README_BUDGET)} budget.`);
  process.exit(0);
}

const problems = [];
const gone = missingLogos(readme, catalogue.logoFiles);
if (gone.length > 0) problems.push(`README.md draws ${gone.length} logo${gone.length === 1 ? '' : 's'} static/logos/ no longer has (${gone.slice(0, 5).join(', ')}${gone.length > 5 ? ', …' : ''}): run npm run readme:landscape`);
if (Buffer.byteLength(readme) > README_BUDGET) problems.push(`README.md is ${kib(Buffer.byteLength(readme))}, past the ${kib(README_BUDGET)} kept clear of GitHub's 500 KiB README limit`);
if (overBudget) console.log(`readme-landscape (advisory): ${overBudget}`);
if (next !== readme) {
  const before = new Set(readme.split('\n'));
  const after = new Set(next.split('\n'));
  const changed = [...after].filter((line) => !before.has(line)).length + [...before].filter((line) => !after.has(line)).length;
  const behind = `README.md's landscape section is behind the catalogue (${changed} line${changed === 1 ? ' differs' : 's differ'}): run npm run readme:landscape to refresh it`;
  if (strict) problems.push(behind);
  else console.log(`readme-landscape (advisory): ${behind}.`);
}
if (problems.length > 0) fail(problems.join('\n  '));
console.log(`readme-landscape: every logo README.md draws exists, and README.md is ${kib(Buffer.byteLength(readme))} of the ${kib(README_BUDGET)} budget (the catalogue has ${entries.toLocaleString('en-US')} current entries, ${logos.toLocaleString('en-US')} with a logo).`);
