// CHECK — the /landscape entry routes lead somewhere.
//
// The saved-query routes exist so a newcomer does not have to guess which
// filter expresses "I have never written code". Each one hardcodes filter
// VALUES — a topic key or a level — and the page hides any route whose count
// is zero.
//
// That hiding is correct behaviour and a terrible failure mode to rely on: a
// renamed vocabulary value makes a route silently disappear, and a disappearing
// entry path looks exactly like a design decision. This is not hypothetical. On
// 2026-07-31 the topic `accessibility` was split into `coding-with-a-disability`
// and `building-accessible-software`; any route still naming the old value would
// have vanished from the page with every gate still green.
//
// So this check does what the repo keeps having to learn to do: it validates the
// TRUTH of the promise, not its shape. Every route's filter values must exist in
// the live vocabulary, and every route must actually match entries in
// the generated landscape the page reads.

import fs from 'node:fs';
import path from 'node:path';
import {ENTRY_ROUTES} from '../src/lib/atlasNavigator.ts';

const projectRoot = process.cwd();
const pageFile = path.join(projectRoot, 'src', 'pages', 'landscape.tsx');
const routeDataFile = path.join(
  projectRoot,
  '.docusaurus',
  'materials-index',
  'default',
  'landscape.json',
);

const source = fs.readFileSync(pageFile, 'utf8');
if (!fs.existsSync(routeDataFile)) {
  console.error(
    'entry routes: generated landscape route data missing — run `npm run build` first.\n' +
      'This check reads the merged payload the page reads, not data/landscape.json.',
  );
  process.exit(1);
}
const landscape = JSON.parse(fs.readFileSync(routeDataFile, 'utf8'));

const items = landscape.categories.flatMap((category) =>
  category.subcategories.flatMap((sub) => sub.items),
);

if (!source.includes("from '../lib/atlasNavigator'") && !source.includes("from '@site/src/lib/atlasNavigator'")) {
  console.error('entry routes: landscape.tsx must import ENTRY_ROUTES from atlasNavigator');
  process.exit(1);
}

const routes = ENTRY_ROUTES;
if (routes.length === 0) {
  console.error('entry routes: ENTRY_ROUTES is empty');
  process.exit(1);
}

const topics = new Set(items.flatMap((item) => item.topics ?? []));
const levels = new Set(items.map((item) => item.level).filter(Boolean));

const errors = [];
for (const route of routes) {
  const {topic, level} = route.filters;
  if (topic && !topics.has(topic)) {
    errors.push(`${route.key}: topic '${topic}' is on no entry — renamed or removed?`);
  }
  if (level && !levels.has(level)) {
    errors.push(`${route.key}: level '${level}' is on no entry`);
  }
  const count = items.filter(
    (item) =>
      (!topic || (item.topics ?? []).includes(topic)) &&
      (!level || item.level === level),
  ).length;
  if (count === 0) {
    errors.push(`${route.key}: matches 0 entries, so the page would hide it`);
  } else {
    console.log(`  ${String(count).padStart(4)}  ${route.key}`);
  }
}

if (errors.length > 0) {
  console.error(`\nentry routes: ${errors.length} problem(s)`);
  for (const line of errors) {
    console.error(`  - ${line}`);
  }
  process.exit(1);
}

console.log(`\nentry routes: ${routes.length} routes, all reachable and non-empty`);
