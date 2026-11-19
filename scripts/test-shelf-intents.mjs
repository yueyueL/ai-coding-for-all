// CHECK — the reader intents that decide how an overview page is organised.
//
// An intent is a saved query. That is its whole value: add an entry to
// data/landscape-source and it lands in the right group with no page edit. It
// is also the failure mode, because a saved query fails silently. A typo in a
// track name renders an empty heading; a predicate that stops matching renders
// a heading with nothing under it; a "starting point" whose predicate puts it
// in a different group orders an entry somewhere other than its declared route.
// None of that breaks the build.
//
// So this executes the page's OWN matcher (src/lib/shelfIntents.ts) against
// the real catalogue, and fails on the things a reader would notice.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {groupByIntent, intentKeyFor} from '../src/lib/shelfIntents.ts';

// The page's matcher is the one the pre-build validator runs
// (plugins/lib/intent-match.js), so what passes here and what passed there
// are judged by the same function. scripts/test-intent-match.mjs pins its
// clauses; this pins that nobody forked it.
assert.equal(
  intentKeyFor,
  createRequire(import.meta.url)('../plugins/lib/intent-match.js').intentKeyFor,
  'src/lib/shelfIntents.ts must re-export plugins/lib/intent-match.js, not a copy',
);

// Read the GENERATED shelf modules, not data/landscape.json.
//
// Why it matters, and it cost this check its first run: a `hub` row in the
// source carries only a `permalink` — no id, no name. Ids for those rows are
// resolved by plugins/materials-index.js when it joins the catalogue to the
// docs pages. Validating starts against the source therefore reports every
// hub-backed starting point as "not a live entry on this shelf", which is
// exactly the false red this repo has hit three times before.
const generated = path.join(
  process.cwd(),
  '.docusaurus',
  'materials-index',
  'default',
);
if (!fs.existsSync(generated)) {
  // Not a skip. A silence here reads as success, and this check exists
  // because saved queries fail quietly.
  console.error(
    'Shelf intents: .docusaurus/materials-index/default is missing, so nothing was checked. Run `npm run build` (or `npm start`) first — this check runs after the build in `npm run check`.',
  );
  process.exit(1);
}
const shelves = fs
  .readdirSync(generated)
  .filter((file) => /^shelf-[a-z0-9-]+\.json$/.test(file))
  .map((file) => JSON.parse(fs.readFileSync(path.join(generated, file), 'utf8')));

/** A remainder bigger than this is a shelf that has outgrown its questions. */
const MAX_REST_SHARE = 0.15;
/** A group holding most of a shelf is a filter, not a choice. */
const MAX_GROUP_SHARE = 0.6;
/**
 * And a share cap ALONE does not catch the thing it was written to catch.
 *
 * The courses shelf shipped for weeks with three headings holding 226, 210 and
 * 117 of its 636 entries. Every one of them was under 60%, so this check
 * printed "passed" while the page it was checking opened with a heading a
 * reader could not scan, could not act on, and could not tell apart from the
 * flat list the whole intents mechanism exists to replace. The share was the
 * wrong instrument: on a big enough shelf, a third of it is still a wall.
 *
 * 120 is where a group stops being something you read and starts being
 * something you filter. It is a judgement, not a measurement, and it is set
 * where it currently binds nothing so that the NEXT shelf to grow past it
 * fails here rather than in front of a reader.
 */
const MAX_GROUP_ENTRIES = 120;
/** More than this many suggested openings is a list, not a starting point. */
const MAX_STARTS = 3;
/**
 * The global discovery shortcut relies on these openings wherever measured
 * adoption is unavailable. A large shelf with zero or one opening technically
 * has routes, but still collapses to an empty-looking shortcut. Keep the floor
 * deliberately modest: this is coverage across reader intents, not a ranking.
 */
const MIN_STARTS_FOR_MEDIUM_SHELF = 4;
const MIN_STARTS_FOR_LARGE_SHELF = 8;

const errors = [];
let shelvesWithIntents = 0;
let groupsChecked = 0;
let startsChecked = 0;

for (const shelf of shelves) {
  {
    const intents = shelf.intents;
    if (!intents) continue;
    shelvesWithIntents += 1;
    const where = `${shelf.categoryKey}/${shelf.key}`;

    // `note` became reader-facing on 2026-09-10: ShelfRoutes renders it above
    // the routes. It had been maintainer-only, so one of the sixteen ended with
    // a repo path ("… a different shelf: resources/university-class-materials
    // .json") — harmless in a comment, and something no reader should ever be
    // shown. This is the same voice rule the rest of the catalogue keeps, now
    // applied to a field that just changed audience.
    if (intents.note) {
      const leak = /[\w-]+\/[\w-]+\.(json|mjs|tsx?|jsx?|md)|data\/|scripts\/|src\//.exec(
        intents.note,
      );
      if (leak) {
        errors.push(
          `${where}: intents note names '${leak[0]}' — this sentence is rendered above the routes, so it is read by people who do not have the repository`,
        );
      }
      if (intents.note.length > 320) {
        errors.push(
          `${where}: intents note is ${intents.note.length} characters — it is one line above the routes explaining the axis, not a section`,
        );
      }
    }
    if (!intents.restLabel) {
      errors.push(`${where}: intents needs a restLabel — entries matching no group must have an honest heading, not a silent one`);
    }
    // `lifecycle`, not `status`. The generated shelf modules carry no `status`
    // field at all, so the retired filter this line has always claimed to
    // apply was matching nothing — three retired rows were being counted into
    // every share and remainder below. Same failure as everything else in this
    // file: a check whose SHAPE was right and whose subject did not exist.
    const live = (shelf.items ?? []).filter((item) => item.lifecycle !== 'retired');
    const byId = new Map(live.map((item) => [item.id, item]));
    const shelfStarts = new Set();

    const seenKeys = new Set();
    for (const group of intents.groups ?? []) {
      groupsChecked += 1;
      if (seenKeys.has(group.key)) {
        errors.push(`${where}: duplicate intent key '${group.key}'`);
      }
      seenKeys.add(group.key);
      if (!group.question) {
        errors.push(`${where}/${group.key}: needs a 'question' written from the reader's side`);
      }
      // Superlatives are how a routing aid turns into a ranking.
      const wording = `${group.question ?? ''} ${group.hint ?? ''}`;
      const merit = wording.match(/\b(best|top|leading|greatest|most popular|recommended|premier|superior)\b/i);
      if (merit) {
        errors.push(`${where}/${group.key}: wording says "${merit[0]}" — an intent names what the reader wants, never how good the entries are`);
      }

      const matched = live.filter((item) => intentKeyFor(item, intents) === group.key);
      if (matched.length === 0) {
        errors.push(`${where}/${group.key}: matches no live entry — an empty heading, usually a misspelt track or topic`);
      }
      const share = matched.length / Math.max(1, live.length);
      if (share > MAX_GROUP_SHARE) {
        errors.push(
          `${where}/${group.key}: holds ${matched.length} of ${live.length} entries (${Math.round(share * 100)}%) — a group that is most of the shelf is not a choice`,
        );
      }
      if (matched.length > MAX_GROUP_ENTRIES) {
        errors.push(
          `${where}/${group.key}: holds ${matched.length} entries, over the ${MAX_GROUP_ENTRIES} a reader can scan — split the question, or split the shelf`,
        );
      }

      const starts = group.starts ?? [];
      if (starts.length > MAX_STARTS) {
        errors.push(`${where}/${group.key}: ${starts.length} starts, max ${MAX_STARTS}`);
      }
      for (const id of starts) {
        shelfStarts.add(id);
        startsChecked += 1;
        const item = byId.get(id);
        if (!item) {
          errors.push(`${where}/${group.key}: start '${id}' is not a live entry on this shelf`);
          continue;
        }
        // The one that matters most. A start is rendered at the top OF ITS
        // GROUP; if the predicate sorts it elsewhere, its editorial ordering
        // metadata and the shelf's actual grouping contradict one another.
        const actual = intentKeyFor(item, intents);
        if (actual !== group.key) {
          errors.push(
            `${where}/${group.key}: start '${id}' is named here but the predicates place it in '${actual ?? intents.restLabel}'`,
          );
        }
      }
    }

    const minimumStarts =
      live.length >= 50
        ? MIN_STARTS_FOR_LARGE_SHELF
        : live.length >= 25
          ? MIN_STARTS_FOR_MEDIUM_SHELF
          : 0;
    if (shelfStarts.size < minimumStarts) {
      errors.push(
        `${where}: ${live.length} live entries but only ${shelfStarts.size} suggested openings — large shelves need at least ${minimumStarts} so the discovery shortcut remains useful`,
      );
    }

    const buckets = groupByIntent(live, intents);
    const rest = buckets.find((bucket) => bucket.isRest);
    const restCount = rest ? rest.entries.length : 0;
    const restShare = restCount / Math.max(1, live.length);
    if (restShare > MAX_REST_SHARE) {
      errors.push(
        `${where}: ${restCount} of ${live.length} entries (${Math.round(restShare * 100)}%) match no group — the remainder is becoming the shelf. Add a question or fill in the missing track values.`,
      );
    }
    console.log(
      `  ${shelf.key}: ${buckets.length} groups over ${live.length} entries, remainder ${restCount} (${Math.round(restShare * 100)}%)`,
    );
  }
}

assert.ok(
  shelvesWithIntents > 0,
  'no shelf declares intents — this check would pass vacuously',
);

// A <ShelfRoutes> over a shelf with no intents renders NOTHING.
//
// src/components/ShelfRoutes/index.tsx does `if (!intents) return null` — the
// right behaviour for a component, and a silent one for a page. Half the
// shelves declare no intents, and tsc does not compile .mdx, so mounting the
// wrong one costs a chooser with no error anywhere. All current mounts are
// clean; this binds the next one.
{
  const shelfIntents = new Map(
    shelves.map((shelf) => [shelf.key, Boolean(shelf.intents)]),
  );
  const byModule = new Map(
    shelves.map((shelf) => [`shelf-${shelf.key}.json`, shelf.key]),
  );
  let mounts = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.mdx?$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        // `import courses from '@generated/.../shelf-courses.json'`
        const bindings = new Map(
          [
            ...text.matchAll(
              /import\s+(\w+)\s+from\s+'@generated\/materials-index\/default\/(shelf-[a-z0-9-]+\.json)'/g,
            ),
          ].map((match) => [match[1], match[2]]),
        );
        for (const match of text.matchAll(
          /<ShelfRoutes[^>]*?\bdata=\{(\w+)\}/gs,
        )) {
          mounts += 1;
          const key = byModule.get(bindings.get(match[1]));
          if (!key) {
            errors.push(
              `${path.relative(process.cwd(), full)}: <ShelfRoutes data={${match[1]}}> — cannot resolve that binding to a generated shelf`,
            );
          } else if (!shelfIntents.get(key)) {
            errors.push(
              `${path.relative(process.cwd(), full)}: <ShelfRoutes> is mounted over shelf '${key}', which declares no intents — it renders nothing at all`,
            );
          }
        }
      }
    }
  };
  walk(path.join(process.cwd(), 'docs'));
  assert.ok(
    mounts > 0,
    'no <ShelfRoutes> mount was found — the parser has stopped matching, so this check passes vacuously',
  );
  console.log(`Shelf intents: ${mounts} <ShelfRoutes> mounts resolved to a shelf that declares intents.`);
}

if (errors.length > 0) {
  console.error(`\nShelf intents failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(
  `Shelf intents passed: ${shelvesWithIntents} shelves, ${groupsChecked} groups, ${startsChecked} starting points, every group non-empty and every start inside the group that names it.`,
);
