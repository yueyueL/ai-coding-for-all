// Merge authored candidate rows into data/people.json.
//
//   node scripts/merge-people-candidates.mjs <rows.json>            dry run
//   node scripts/merge-people-candidates.mjs <rows.json> --write    apply
//
// <rows.json> is an array of complete person rows, as authored by a research
// wave. This script does NOT judge whether a person belongs in the directory —
// that is what the wave's verification is for. It refuses the mechanical
// mistakes that a wave makes silently, every time, and that validate-people
// would only catch AFTER the file was already written:
//
//   - an id that collides with an existing one, or with another row in the
//     same batch (the batch is the harder case: both rows look new);
//   - a link that already belongs to somebody else, compared the way a browser
//     resolves it — no scheme, no `www.`, no trailing slash. That comparison
//     is what caught Shawn Wang being in the directory twice, and a whole
//     research wave once proposed a person who was already there;
//   - a language code that is not the one this repo uses: `pt-BR` where the
//     directory says `pt`, a bare `zh` where it says `zh-Hans`;
//   - a topic, region, purpose, personType, primaryPlatform or link kind
//     outside the closed vocabulary;
//   - a primaryPlatform with no link of that kind, which renders a tile
//     pointing at nothing.
//
// Everything it rejects is reported with the row and the reason, and NOTHING
// is written unless every row passes. A partial merge is how a batch ends up
// half in the file and half in a scratch buffer nobody can find again.

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';

// The account comparison is the one scripts/validate-people.mjs gates on,
// imported from plugins/lib/url-identity.js rather than copied: a merge that
// normalised URLs differently from the validator would let through exactly
// the duplicate the validator then rejects after the file is written.
const require = createRequire(import.meta.url);
const {accountIdentity} = require('../plugins/lib/url-identity.js');

const projectRoot = process.cwd();
const peopleFile = path.join(projectRoot, 'data', 'people.json');
const [inputArg] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const write = process.argv.includes('--write');

if (!inputArg) {
  console.error('usage: node scripts/merge-people-candidates.mjs <rows.json> [--write]');
  process.exit(1);
}

const LINK_KINDS = new Set([
  'x', 'youtube', 'github', 'blog', 'newsletter', 'podcast', 'linkedin',
  'bilibili', 'bluesky', 'huggingface', 'mastodon', 'site', 'talks',
  'twitch', 'zhihu', 'qiita', 'discord',
]);
const SUBSTANTIVE = new Set([
  'site', 'blog', 'newsletter', 'github', 'youtube', 'huggingface', 'talks',
  'podcast', 'bilibili', 'zhihu', 'qiita', 'twitch',
]);
const SOCIAL_AS_PRIMARY = new Set(['x', 'bluesky', 'mastodon', 'linkedin']);
const REGIONS = new Set([
  'africa', 'east-asia', 'europe', 'latin-america', 'middle-east',
  'north-america', 'oceania', 'south-asia', 'southeast-asia', 'global',
]);
const PURPOSES = new Set(['keep-up', 'learn', 'build', 'applied-research']);
const PERSON_TYPES = new Set([
  'builder', 'maintainer', 'educator', 'writer', 'founder', 'researcher',
]);
const REACH = new Set(['1m+', '100k+', '10k+', 'under-10k', 'unknown']);

// The exact spellings this directory uses. A wave that writes pt-BR, zh, or
// zh-CN is not wrong about the world, it is wrong about this file — and the
// filter would then offer two entries for one language.
const LANGUAGE_FIXES = new Map([
  ['pt-br', 'pt'], ['pt-pt', 'pt'], ['zh', 'zh-Hans'], ['zh-cn', 'zh-Hans'],
  ['zh-tw', 'zh-Hant'], ['zh-hk', 'zh-Hant'], ['en-us', 'en'], ['en-gb', 'en'],
  ['es-es', 'es'], ['es-mx', 'es'], ['fr-fr', 'fr'], ['ja-jp', 'ja'],
  ['ko-kr', 'ko'], ['ru-ru', 'ru'], ['de-de', 'de'],
]);

const topicSource = fs.readFileSync(
  path.join(projectRoot, 'src', 'lib', 'landscapeFilter.ts'),
  'utf8',
);
const topicBlock = topicSource.match(/export const TOPIC_LABELS[\s\S]*?\{([\s\S]*?)\n\};/);
if (!topicBlock) {
  console.error('cannot read TOPIC_LABELS from src/lib/landscapeFilter.ts');
  process.exit(1);
}
const TOPICS = new Set([...topicBlock[1].matchAll(/^\s*'?([a-z0-9-]+)'?\s*:/gm)].map((m) => m[1]));

const document = JSON.parse(fs.readFileSync(peopleFile, 'utf8'));
const existing = document.people;
const existingIds = new Set(existing.map((person) => person.id));
const existingLinks = new Map();
for (const person of existing) {
  for (const url of Object.values(person.links ?? {})) {
    existingLinks.set(accountIdentity(url), person.id);
  }
}

const rows = JSON.parse(fs.readFileSync(path.resolve(inputArg), 'utf8'));
if (!Array.isArray(rows)) {
  console.error(`${inputArg} is not an array of rows`);
  process.exit(1);
}

const problems = [];
const batchIds = new Set();
const batchLinks = new Map();
const accepted = [];

for (const [index, row] of rows.entries()) {
  const at = `row ${index} (${row?.name ?? 'unnamed'})`;
  const say = (message) => problems.push(`${at}: ${message}`);

  for (const key of ['id', 'name', 'role', 'publishes', 'purpose', 'personType', 'primaryPlatform', 'topics', 'links', 'evidence', 'checked']) {
    if (row?.[key] === undefined) say(`missing ${key}`);
  }
  if (problems.length && problems[problems.length - 1].startsWith(at)) continue;

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.id)) say(`id '${row.id}' is not kebab-case ASCII`);
  if (existingIds.has(row.id)) say(`id '${row.id}' already exists`);
  if (batchIds.has(row.id)) say(`id '${row.id}' is used twice in this batch`);
  batchIds.add(row.id);

  if (!Array.isArray(row.topics) || row.topics.length === 0 || row.topics.length > 4) {
    say(`topics must be 1-4, got ${row.topics?.length}`);
  } else {
    for (const topic of row.topics) if (!TOPICS.has(topic)) say(`unknown topic '${topic}'`);
    if (new Set(row.topics).size !== row.topics.length) say('topics repeat');
  }

  // As scripts/validate-people.mjs rules: no region is an honest answer when
  // no page says where someone lives, and 'global' is never one.
  if (row.region !== undefined && !REGIONS.has(row.region)) say(`unknown region '${row.region}'`);
  if (row.region === 'global') say(`region 'global' is not where a person lives — record their region, or leave region out`);
  if (!PURPOSES.has(row.purpose)) say(`unknown purpose '${row.purpose}'`);
  if (!PERSON_TYPES.has(row.personType)) say(`unknown personType '${row.personType}'`);
  if (row.reach !== undefined && !REACH.has(row.reach)) say(`unknown reach '${row.reach}'`);
  if (row.alsoPurpose !== undefined && row.alsoPurpose === row.purpose) {
    say('alsoPurpose repeats purpose');
  }

  if (Array.isArray(row.languages)) {
    row.languages = row.languages.map((code) => {
      const fixed = LANGUAGE_FIXES.get(String(code).toLowerCase());
      if (fixed && fixed !== code) console.log(`${at}: language ${code} -> ${fixed}`);
      return fixed ?? code;
    });
  } else {
    say('languages must be an array');
  }

  const links = row.links ?? {};
  let substantive = 0;
  for (const [kind, url] of Object.entries(links)) {
    if (!LINK_KINDS.has(kind)) say(`link kind '${kind}' is not one of the seventeen`);
    if (!/^https:\/\//.test(url)) say(`links.${kind} is not a plain https URL`);
    if (SUBSTANTIVE.has(kind)) substantive += 1;
    const identity = accountIdentity(url);
    const owner = existingLinks.get(identity);
    if (owner) say(`links.${kind} ${url} already belongs to '${owner}'`);
    const twin = batchLinks.get(identity);
    if (twin && twin !== row.id) say(`links.${kind} ${url} is also on '${twin}' in this batch`);
    batchLinks.set(identity, row.id);
  }
  if (!LINK_KINDS.has(row.primaryPlatform)) {
    say(`primaryPlatform '${row.primaryPlatform}' is not a link kind`);
  } else if (!links[row.primaryPlatform]) {
    say(`primaryPlatform '${row.primaryPlatform}' has no link — the tile would point at nothing`);
  }
  if (substantive === 0 && !SOCIAL_AS_PRIMARY.has(row.primaryPlatform)) {
    say('no link to somewhere their work actually lives');
  }

  if (!Array.isArray(row.evidence) || row.evidence.length < 2) {
    say(`evidence needs at least two items, got ${row.evidence?.length}`);
  } else {
    for (const item of row.evidence) {
      if (!item?.url || !item?.shows) say('an evidence item is missing url or shows');
    }
  }

  if (typeof row.publishes === 'string' && !/[.?]$/.test(row.publishes.trim())) {
    say('publishes must end with a period');
  }

  accepted.push(row);
}

console.log(`\n${rows.length} row(s) read; ${problems.length} problem(s).`);
for (const problem of problems) console.log(`  - ${problem}`);

if (problems.length > 0) {
  console.log('\nNothing written. Fix every row and run again — a partial merge is how a');
  console.log('batch ends up half in the file and half in a buffer nobody finds again.');
  process.exit(1);
}

if (!write) {
  console.log(`\nDry run. ${accepted.length} row(s) would be added (${existing.length} -> ${existing.length + accepted.length}).`);
  console.log('Re-run with --write to apply, then: npm run validate:people && npm run people:topics');
  process.exit(0);
}

document.people = [...existing, ...accepted].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
// No file-level `checked`. This line used to hardcode a single day (the 7th
// of September 2026), so every merge told the reader the directory had been
// reviewed on that one day; it then wrote the RUN date, which is when a
// script ran, not when anyone read anything. Since 2026-09-18 the directory's
// reviewed date is derived at build time as the newest per-person `checked`,
// and scripts/validate-people.mjs rejects a top-level one — so a merge must
// not write it back. Each accepted row carries its own `checked`.
delete document.checked;
fs.writeFileSync(peopleFile, `${JSON.stringify(document, null, 2)}\n`);
console.log(`\nWrote ${accepted.length} row(s); the directory now holds ${document.people.length}.`);
console.log('Next: npm run validate:people && npm run people:topics');
