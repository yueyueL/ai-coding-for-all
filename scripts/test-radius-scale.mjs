// CHECK — a stylesheet that has moved onto the radius scale stays on it.
//
// Measured 2026-10-16 on main 8fd26961: nine corner radii on one site (6px,
// 999px, 3, 4, 5, 8, 10px, 0.35rem and 0.6rem), four of them in a single
// /explore screen. Part of why every page looked like a different tool was
// that nothing as small as a corner was shared. src/css/custom.css now holds
// the scale: --hub-radius-sm (controls, tiles, square chips), --hub-radius-md
// (cards, panels, doors), --hub-radius-lg (hero art) and the older
// --hub-radius-pill.
//
// WHAT IT ENFORCES. A stylesheet that uses --hub-radius-sm, -md or -lg has
// adopted the scale, and from then on every corner in it is a token: a
// literal radius there fails. Zero, 50% (a circle) and inherit pass, since
// they pick no length. A stylesheet that has not adopted the scale is not
// policed; the literal radii in those are printed as the worklist for
// whoever migrates them, page by page, the way the home page went first.
//
// WHY NOT EVERY FILE. A ratchet on all of src/ was written first and dropped
// (2026-10-17): the literal radii in files that have not migrated are
// today's legitimate exceptions, and new work on those pages still writes
// them. A gate that fails on work it was never asked about is a restyle
// wearing a validator's clothes. --hub-radius-pill alone does not opt a file
// in: it predates the scale and sits beside literal radii in a dozen files.
//
// Title sizes are not checked. An h1's size is set through many selectors in
// many modules (`.title`, a page's own `h1`, `.hero__title`…), and a
// stylesheet cannot say which rule sizes a heading without reading the
// components that apply it. An honest title check measures rendered h1s in
// a browser, which belongs in the e2e suite, not here.
//
// It runs inside `npm run test:type-scale`, beside the 12px type floor, so
// the two scale checks are one step of `npm run check`.
//
//   node scripts/test-radius-scale.mjs

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const SCALE = ['--hub-radius-sm', '--hub-radius-md', '--hub-radius-lg'];
const TOKENS = [...SCALE, '--hub-radius-pill'];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.css')) out.push(full);
  }
  return out;
}

/** A value with no length of its own to pick: a token, zero, or a circle. */
function isAllowed(value) {
  if (value.includes('var(--')) return true;
  return value.split(/\s+/).every((part) => /^(0|0px|50%|inherit|initial|unset)$/.test(part));
}

const errors = [];

const customCss = fs.readFileSync(path.join(projectRoot, 'src/css/custom.css'), 'utf8');
for (const token of TOKENS) {
  if (!new RegExp(`${token}\\s*:`).test(customCss)) {
    errors.push(
      `src/css/custom.css defines no ${token}: the radius scale has been removed or renamed, so this check would hold pages to a token that does not exist`,
    );
  }
}

let declarations = 0;
const onScale = [];
const worklist = [];
for (const file of walk(path.join(projectRoot, 'src'))) {
  const relative = path.relative(projectRoot, file).split(path.sep).join('/');
  // Comments keep their line breaks, so line numbers stay true, and a radius
  // named in a comment is never read as one.
  const css = fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const adopted = SCALE.some((token) => css.includes(`var(${token}`));
  if (adopted) onScale.push(relative);
  css.split('\n').forEach((line, index) => {
    for (const match of line.matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;]+);/g)) {
      declarations += 1;
      const value = match[1].replace(/!important/, '').trim().replace(/\s+/g, ' ');
      if (isAllowed(value)) continue;
      const where = `${relative}:${index + 1}: border-radius ${value}`;
      if (adopted) {
        errors.push(
          `${where}. This stylesheet uses the radius scale, so its corners are tokens: ` +
            'var(--hub-radius-sm) for controls and tiles, var(--hub-radius-md) for cards and panels, ' +
            'var(--hub-radius-lg) for hero art, or var(--hub-radius-pill).',
        );
      } else {
        worklist.push(where);
      }
    }
  });
}

if (declarations === 0) {
  errors.push(
    'no border-radius declaration was found at all: the parser has stopped matching, so this check would pass vacuously',
  );
}
if (onScale.length === 0) {
  errors.push(
    'no stylesheet uses --hub-radius-sm, -md or -lg: either the scale was renamed or every page left it, and this check now measures nothing',
  );
}

if (errors.length > 0) {
  console.error(`Radius scale failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Radius scale passed: ${onScale.length} stylesheet(s) on the scale, none with a literal radius (${onScale.join(', ')}). ` +
    `${worklist.length} literal radii remain in stylesheets not yet on it; run with --list to print them.`,
);
if (process.argv.includes('--list')) {
  for (const where of worklist) console.log(`  ${where}`);
}
