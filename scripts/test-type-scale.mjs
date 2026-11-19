// CHECK — no text on this site renders below the recorded 12px floor.
//
// There were 15 distinct sub-1rem font sizes across 123 declarations, 11.8px
// to 15.2px in roughly 0.3px steps, and the same semantic role landed on
// several of them: "Links checked <date>", generated from one field into the
// same markup, rendered at 0.87rem on a shelf card and 0.78rem on a landscape
// card. Three tokens in src/css/custom.css now carry the three modal values.
//
// This does NOT enforce the tokens. Several off-token sizes are deliberate,
// and the phone step-downs inside media queries are responsive design working
// correctly — a gate demanding one grid would be a restyle wearing a
// validator's clothes. What it enforces is the floor, which was decided (see
// .coverageTag in src/pages/landscape.module.css, measured 2026-08-28) and
// until now unenforced: one declaration had already drifted 0.16px under it.
//
// This site's stated audience includes readers on small and old devices.
// 12px is the smallest text we ask them to read.
//
//   node scripts/test-type-scale.mjs

import fs from 'node:fs';
import path from 'node:path';

const FLOOR_REM = 0.75;
const ROOT_PX = 16;
const errors = [];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.css')) out.push(full);
  }
  return out;
}

// The tokens themselves have to clear the floor, or lowering one would move
// every rule that uses it while this check reported success.
const customCss = fs.readFileSync(
  path.join(process.cwd(), 'src/css/custom.css'),
  'utf8',
);
const tokens = [...customCss.matchAll(/--hub-text-([a-z]+):\s*([0-9.]+)rem;/g)];
if (tokens.length === 0) {
  console.error(
    'type scale: no --hub-text-* token found in src/css/custom.css — the scale has been removed or renamed, and this check no longer measures anything',
  );
  process.exit(1);
}
for (const [, name, value] of tokens) {
  if (Number(value) < FLOOR_REM - 1e-9) {
    errors.push(
      `src/css/custom.css: --hub-text-${name} is ${(Number(value) * ROOT_PX).toFixed(1)}px, below the ${FLOOR_REM * ROOT_PX}px floor — every rule using it renders under the floor`,
    );
  }
}

const files = walk(path.join(process.cwd(), 'src'));
let declarations = 0;
const values = new Set();

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    // Bare declarations only. clamp() and calc() carry their own floors and a
    // naive read of their arguments would report sizes that never render.
    const match = line.match(/font-size:\s*([0-9.]+)(rem|px|em)\s*;/);
    if (!match) return;
    declarations += 1;
    const [, raw, unit] = match;
    const rem =
      unit === 'px' ? Number(raw) / ROOT_PX : Number(raw); // em is relative; treat as rem for the floor
    values.add(`${raw}${unit}`);
    if (rem < FLOOR_REM - 1e-9) {
      errors.push(
        `${path.relative(process.cwd(), file)}:${index + 1}: font-size ${raw}${unit} is ${(rem * ROOT_PX).toFixed(1)}px, below the ${FLOOR_REM * ROOT_PX}px floor`,
      );
    }
  });
}

if (declarations === 0) {
  console.error(
    'type scale: no font-size declaration was found at all — the parser has stopped matching, so this check would pass vacuously',
  );
  process.exit(1);
}

if (errors.length > 0) {
  console.error(`Type scale failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Type scale passed: ${declarations} literal font-size declarations across ${files.length} stylesheets, ${values.size} distinct values, plus ${tokens.length} --hub-text-* tokens; none below ${FLOOR_REM * ROOT_PX}px.`,
);
