// The content model, as data: what kinds of record the site has, where each
// one lives, how records name each other, what the site derives from them,
// and which operation changes what. `npm run hub -- model` prints it with
// live counts; maintenance/README.md explains it in prose. An agent that
// reads this first does not need to read the repository to find its way.
//
// It describes; it does not decide. The validators and the change interface
// are the rules — where this disagrees with them, this is what is wrong.

import fs from 'node:fs';
import path from 'node:path';
import {ROW_REFERENCE_SITES} from './change-requests/references.mjs';
import {GENERATORS, VALIDATORS, OPERATIONS} from './change-requests/core.mjs';

export const RECORD_TYPES = Object.freeze([
  {
    type: 'row',
    what: 'A tool, learning resource or opportunity on the Landscape — the catalogue.',
    lives: 'data/landscape-source/<pillar>/<shelf>.json (one file per shelf; order and shelves in manifest.json)',
    id: 'lower-case kebab-case `id` on a map-only row; a hub row is identified by its page path (`permalink`)',
    kinds: {
      'map-only': 'everything about it is in the row: summary, cost, facts, evidence, access, lifecycle',
      hub: 'the row points at our own page under docs/tools, docs/learn or docs/opportunities, whose front matter holds its facts',
    },
    operations: 'add · update · fact · lifecycle · connect · disconnect · verify · rename · move · merge · remove',
  },
  {
    type: 'shelf questions',
    what: 'The tasks a shelf answers and its suggested starting points for each task.',
    lives: 'data/landscape-source/<pillar>/<shelf>.json, in intents',
    id: '<pillar>/<shelf>',
    operations: 'update with shelf, set.intents, expect.intents and reason (human-directed only); hub new update --shelf prints the current questions',
  },
  {
    type: 'category overview',
    what: 'Up to twenty ordered representatives for the default Landscape preview, independent of task starts and Featured.',
    lives: 'data/landscape-source/<pillar>/<shelf>.json, in overview',
    id: '<pillar>/<shelf>',
    operations: 'hub new update --shelf <pillar>/<shelf> --overview; guarded set/expect.overview and reason (human-directed only). New entries do not join automatically; rename, move, merge, retire and remove maintain references.',
  },
  {
    type: 'shelf label and group',
    what: 'The name a reader sees on a shelf, and which group of its pillar the shelf sits in. The shelf key, its file and its URLs are a different thing and do not change.',
    lives: 'data/landscape-source/<pillar>/<shelf>.json, in label and group; the groups themselves (key, label, description, glyph), their order and the order of shelves in data/landscape-source/manifest.json',
    id: '<pillar>/<shelf>',
    operations: 'update with shelf, set.label or set.group, the current value in expect and a reason (human-directed only); hub new update --shelf <pillar>/<shelf> --label | --group. plan lists every page title, sidebar label, label table, test and fixture that still prints the old label. Group labels, a new group and all ordering are edited in manifest.json by hand.',
  },
  {
    type: 'Explore bindings',
    what: 'The existing security board’s bindings to catalogue questions, fallback tracks and rest lines.',
    lives: 'data/explore/sections/securityRows.json; section declared by plugins/explore-views/security.js',
    id: 'registered exploreSection name (currently securityRows); never a filesystem path',
    operations: 'update with exploreSection, set/expect rows, across or leftOff and reason (human-directed only); hub new update --explore-section securityRows prints current rows. Headings, term patterns and verification dates remain immutable.',
  },
  {
    type: 'person',
    what: 'Someone who publishes, teaches or builds in the field — /people.',
    lives: 'data/people.json (sorted by id)',
    id: 'lower-case kebab-case `id`; a separate namespace from rows',
    operations: 'add · update · verify · remove (with `person`); connect works',
  },
  {
    type: 'organization',
    what: 'A company, university or project with a /made-by page.',
    lives: 'data/entities.json',
    id: '`slug`; members are DERIVED from homepage domains (`keys`) and brand names, with `alsoIncludes` / `excludes` for the exceptions',
    operations: 'update (with `organization`)',
  },
  {
    type: 'page',
    what: 'A guide, tutorial, handbook chapter or a hub row\'s explanatory page.',
    lives: 'docs/**.md(x); hub row facts in front matter',
    id: 'its path',
    operations: 'move-page · remove-page (with redirects and every link); update / lifecycle / verify on a hub row edit front matter; prose is written by hand',
  },
  {
    type: 'tracked item',
    what: 'A programme or candidate waiting for its next round or launch.',
    lives: 'data/watchlist.json, data/verification-queue.json',
    id: 'its URL',
    operations: 'watch',
  },
  {
    type: 'editorial list',
    what: 'The Opportunity Navigator\'s suggested starting points per need and per audience, and which shelf questions each audience page asks.',
    lives: 'data/navigator-picks.json (each listed pick is a Featured row; a pick whose round is closed stays listed and is hidden until its record says it is open)',
    id: 'row ids and <shelf>/<group> keys',
    operations: 'edited by hand (an editorial decision); rename, merge, remove and retire keep it true',
  },
  {
    type: 'redirect',
    what: 'An old page address and where it now lives.',
    lives: 'data/redirects.json (loaded by docusaurus.config.ts)',
    id: 'the old path',
    operations: 'written by move-page, remove-page and a hub row\'s remove',
  },
  {
    type: 'retired id',
    what: 'An id that no longer names a live record, why, and where its old links forward.',
    lives: 'data/retired-ids.json (landscape, people, shelves, groups namespaces)',
    id: 'the old id',
    operations: 'written by rename, merge and remove; never edited to reuse an id',
  },
  {
    type: 'explore word',
    what: 'A word in the Explore cloud: its label, the node it opens, its kind and prominence. The featured words, all of them and in that order, are also the cloud in the homepage\'s hero ("Start with a word you know"), computed at build.',
    lives: 'design/explore/explore-words.yml (the only source for the cloud\'s words, order and emphasis)',
    id: 'its label; it opens an existing node (entry:<row id>, term:<glossary anchor>, topic:<area>, doc:<page path>, organization:<slug>)',
    operations: 'edited by hand (an editorial decision); a renamed or removed row a word opens fails the build until the word is pointed elsewhere',
  },
  {
    type: 'search alias',
    what: 'Other names search finds a docs page or a map-only catalogue row by (a row: the names it goes by in another language or before a rename), and the search results for pages no docs file indexes (the navigators, the maps, /made-by, /explore, /closing-soon, /new).',
    lives: 'data/search-aliases.json (read by plugins/scalable-search.js; each group has a dated note)',
    id: 'the page path (docs, pages) or the row id (rows)',
    operations: 'edited by hand, in a new group with its note; frozen: scripts/test-search-benchmark.mjs hashes every route, title and alias, and a change replaces that hash with its evidence (a new blind holdout for an alias)',
  },
]);

/** Each relationship is written ONCE, on one side; the rest is derived. */
export const RELATIONSHIPS = Object.freeze([
  {written: 'a resource row\'s `about: [tool ids]`', meaning: 'this course, guide or study is specifically about that tool', derived: '"Learn it" / "Evidence" on the tool\'s card and guide, /learning, Explore, search, the tool\'s /made-by page'},
  {written: 'a person\'s `works: [row ids]`', meaning: 'the row\'s own source credits them as its maker', derived: '"By" on the row; "On the Hub" on the person'},
  {written: 'a person\'s `covers: [tool ids]`', meaning: 'their recorded work is about that tool', derived: 'the person on the tool\'s card'},
  {written: 'a link in a docs page', meaning: 'the page mentions the row', derived: '"Mentioned in" on the row (data/mention-index.json)'},
  {written: 'a retired row\'s `replacedBy`', meaning: 'its successor', derived: '"Replaced by" on the row; old bookmarks forward'},
  {written: 'a shelf question\'s `intents.groups[].starts`', meaning: 'a suggested starting point for that need', derived: 'shelf pages, the Landscape Start here view, the Opportunity Navigator'},
  {written: 'a shelf\'s `overview`', meaning: 'ordered representatives for understanding the category', derived: 'the default Landscape name preview, while available; no task recommendation or popularity badge'},
  {written: 'a need\'s or audience\'s list in data/navigator-picks.json', meaning: 'where the Opportunity Navigator suggests starting', derived: 'Suggested starting points on /opportunity-navigator and /for/<audience>, only while each pick can be suggested today'},
  {written: 'a row\'s `nameLanguage`', meaning: 'the language its name is written in, where no rule can tell', derived: 'the lang attribute on its name everywhere it is shown'},
  {written: 'a row\'s `landmark` (+ recommendedFor, landmarkReviewed)', meaning: 'Featured: an editorial highlight', derived: 'the large tile; "Why we feature it"'},
  {written: 'a row\'s `adoption` (signal, value, evidence)', meaning: 'a published usage number', derived: '"Widely used" beside its source'},
  {written: 'homepage domains and brand names', meaning: 'who makes it', derived: '/made-by/<organization> membership (data/entities.json keys)'},
]);

/** Where each record surfaces, so a change can be checked where readers meet it. */
export const SURFACES = Object.freeze([
  {page: '/landscape', from: 'every live row (data/landscape.json, generated)'},
  {page: 'a section page (<ShelfLandscape>)', from: 'the complete shelf it mounts'},
  {page: '/learning', from: 'Resources rows and learning opportunities'},
  {page: '/opportunity-navigator and /for/<audience>', from: 'Opportunities rows with access, lifecycle and audience'},
  {page: '/language-navigator and language homes', from: 'rows with languageCodes; people with languages'},
  {page: '/explore and its guides', from: 'topics, about, works and docs links'},
  {page: 'a tool guide (docs/tools/…)', from: 'its row, the resources about it, people who cover it, offers its page links'},
  {page: '/made-by/<organization>', from: 'rows on its domains or brand'},
  {page: '/people', from: 'data/people.json'},
  {page: 'search, llms.txt, /new', from: 'all of the above at build'},
]);

function count(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source/manifest.json'), 'utf8'));
  let rows = 0;
  let shelves = 0;
  for (const category of manifest.categories) {
    for (const file of category.subcategories) {
      shelves += 1;
      rows += JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source', file), 'utf8')).items.length;
    }
  }
  const people = JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people.length;
  const organizations = JSON.parse(fs.readFileSync(path.join(root, 'data/entities.json'), 'utf8')).entities.length;
  return {rows, shelves, people, organizations};
}

export function contentModel(root) {
  return {
    counts: count(root),
    records: RECORD_TYPES,
    relationships: RELATIONSHIPS,
    references: ROW_REFERENCE_SITES,
    surfaces: SURFACES,
    operations: OPERATIONS,
    generated: GENERATORS.map((generator) => generator.run.join(' ')),
    validators: VALIDATORS,
    guide: 'maintenance/README.md',
  };
}

export function renderContentModel(model) {
  const lines = [];
  const {counts} = model;
  lines.push(`AI Coding for All — content model (${counts.rows} rows on ${counts.shelves} shelves · ${counts.people} people · ${counts.organizations} organizations)`, '');
  lines.push('RECORDS');
  for (const record of model.records) {
    lines.push(`  ${record.type}: ${record.what}`, `      lives in   ${record.lives}`, `      id         ${record.id}`, `      change by  ${record.operations}`);
  }
  lines.push('', 'RELATIONSHIPS (written once → derived everywhere else)');
  for (const relation of model.relationships) lines.push(`  ${relation.written}`, `      means ${relation.meaning}`, `      shows ${relation.derived}`);
  lines.push('', 'WHERE A ROW ID IS NAMED (rename / merge / remove rewrite these)');
  for (const site of model.references) lines.push(`  ${site.file}: ${site.at.join(' · ')}`);
  lines.push('', 'WHERE READERS MEET IT');
  for (const surface of model.surfaces) lines.push(`  ${surface.page} ← ${surface.from}`);
  lines.push('', `GENERATED (never edit): ${model.generated.join(' · ')}`);
  lines.push(`VALIDATED on every apply: ${model.validators.join(' · ')}`);
  lines.push(`OPERATIONS: ${model.operations.join(' · ')}`, '', `Guide: ${model.guide}`);
  return lines.join('\n');
}
