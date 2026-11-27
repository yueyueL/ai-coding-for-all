// CHECK — the atlas navigator module the homepage and /landscape actually call.
//
// These assertions execute src/lib/atlasNavigator.ts. They do not re-implement
// the matcher, and they do not invent a parallel card builder. A change to
// mode parsing, compare bounds, or the six-field card must fail here.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {inLandscapeSection, landscapeSectionOptions, readLandscapeSection, selectLandscapeSection} from '../src/lib/landscapeSections.ts';
import {FREE_TO_START, SKILL_LABELS, TOPIC_LABELS} from '../src/lib/landscapeFilter.ts';
import {MADE_BY_VALUES} from '../plugins/lib/made-by.js';
import {historyModeForChange} from '../src/data/navigatorUrlState.ts';
import {
  ATLAS_MODE_LABELS,
  ATLAS_MODES,
  COMPARE_FIELDS,
  COMPARE_MAX,
  COMPARE_MIN,
  CONTENT_STATUS,
  DENSITY_LABELS_MAX,
  DENSITY_QUERY_MIN,
  DENSITY_ROWS_MAX,
  DEPLOYMENT_TEXT,
  ENTRY_ROUTES,
  INFERENCE_TEXT,
  LEGACY_VIEW_PARAMS,
  SCOPE_TEXT,
  STARTING_POINT_SCENES,
  atlasModeFromSearch,
  mapDensityFor,
  buildStandardCard,
  canOpenCompare,
  compareFieldRows,
  contentStatusLabel,
  deviceAccessLine,
  exactCountriesText,
  languageLabelPhrase,
  landscapeSearchFor,
  landscapeStateFromSearch,
  parseCompareParam,
  resolveCompareIds,
  serializeCompareParam,
  featuredFromSearch,
  tileFaceName,
  toggleCompareSelection,
} from '../src/lib/atlasNavigator.ts';

const projectRoot = process.cwd();

// CHANGED 2026-11-11 (whole-site round): two views, named for what they are,
// Map and List. The keys are the old ones (`map`, `directory`), so every
// ?atlas= link keeps its meaning. "Start here" was a third mode; it is the
// Featured toggle now (featuredFromSearch), and ?atlas=start still resolves:
// the Map, with Featured on.
// (2026-09-26: three modes, Start here / Browse / Directory.)
assert.deepEqual([...ATLAS_MODES], ['map', 'directory']);
assert.equal(ATLAS_MODE_LABELS.map, 'Map');
assert.equal(ATLAS_MODE_LABELS.directory, 'List');

assert.equal(atlasModeFromSearch(''), 'map');
assert.equal(atlasModeFromSearch('?q=python'), 'map');
assert.equal(atlasModeFromSearch('?atlas=start'), 'map');
assert.equal(featuredFromSearch('?atlas=start'), true, 'the old Start here address is Featured on the Map');
assert.equal(featuredFromSearch('?featured=1&cost=free'), true);
assert.equal(featuredFromSearch('?atlas=directory&featured=1'), true, 'Featured composes with the List');
assert.equal(featuredFromSearch(''), false);
assert.equal(featuredFromSearch('?featured=0'), false);
assert.equal(featuredFromSearch('?atlas=map'), false);
assert.equal(atlasModeFromSearch('?atlas=directory&q=grant'), 'directory');
// The legacy view parameters open the mode they always named: view=card was
// the Directory, view=grid (and its tile= size) the map. atlas= wins.
assert.equal(atlasModeFromSearch('?view=card'), 'directory');
assert.equal(atlasModeFromSearch('?view=card&q=agent'), 'directory');
assert.equal(atlasModeFromSearch('?atlas=start&view=card'), 'map');
assert.equal(atlasModeFromSearch('?atlas=nope'), 'map');
assert.equal(atlasModeFromSearch('?view=grid'), 'map');
assert.equal(atlasModeFromSearch('?view=grid&tile=64'), 'map');
assert.equal(atlasModeFromSearch('?tile=64'), 'map');
assert.deepEqual([...LEGACY_VIEW_PARAMS], ['view', 'tile']);

// A newcomer refinement is the existing level filter, with every other
// choice intact. Exercise the URL writer used by both history and the link,
// including literal question marks, Unicode and a navbar highlight.
const filterState = {
  pillar: 'resources', group: 'structured-learning',
  q: 'API? 日本語', cost: 'free', coverage: 'site-page', topic: 'ai-agents',
  level: 'all', scope: 'single', skill: 'prompting-and-context',
  lifecycle: 'open', deployment: 'hosted', inference: 'vendor-cloud',
  maker: 'product-company', adoption: 'shortlist', featured: '1', atlas: 'directory',
  compare: 'chatgpt,claude',
};
const refinedSearch = new URLSearchParams(landscapeSearchFor(
  '?view=card&tile=large&card=old&state=reviewed&_highlight=agent',
  {...filterState, level: 'newcomer'},
));
assert.equal(refinedSearch.get('level'), 'newcomer');
for (const [key, value] of Object.entries(filterState)) {
  if (key !== 'level') assert.equal(refinedSearch.get(key), value, `refinement keeps ${key}`);
}
assert.equal(refinedSearch.get('_highlight'), 'agent');
for (const legacy of ['view', 'tile', 'card', 'state']) assert.equal(refinedSearch.has(legacy), false);
const clearedSearch = new URLSearchParams(landscapeSearchFor(refinedSearch.toString(), {
  pillar: 'all', group: 'all',
  q: '', cost: 'all', coverage: 'all', topic: 'all', level: 'all', scope: 'all',
  skill: 'all', lifecycle: 'all', deployment: 'all', inference: 'all',
  maker: 'all', adoption: 'all', featured: '', atlas: 'map', compare: '',
}));
assert.equal(clearedSearch.toString(), '_highlight=agent', 'clearing defaults preserves integration parameters only');

// How much a tile says. The map is the default and stays the map for a broad
// filter or a broad search; a medium result set labels its tiles; a very small
// result set, and Directory mode, read as rows. Thresholds pinned so a change
// is deliberate.
assert.equal(DENSITY_ROWS_MAX, 12);
assert.equal(DENSITY_LABELS_MAX, 300);
assert.equal(DENSITY_QUERY_MIN, 2);
const density = (mode, query, filterActive, shown, otherFilters = false) =>
  mapDensityFor({mode, query, filterActive, shown, otherFilters});
assert.equal(density('map', '', false, 3713), 'map');
assert.equal(density('map', '', true, 2400), 'map', 'a broad filter keeps the map');
assert.equal(density('map', '', true, 300), 'labels');
assert.equal(density('map', '', true, 301), 'map');
assert.equal(density('map', 'claude', true, 102), 'labels');
assert.equal(density('map', 'python', true, 277), 'labels');
assert.equal(density('map', 'cursor', true, 22), 'labels');
assert.equal(density('map', 'postgres', true, 10), 'rows');
assert.equal(density('map', '', true, 12), 'rows');
assert.equal(density('map', '', true, 13), 'labels');
assert.equal(density('directory', '', false, 3713), 'rows');
assert.equal(density('directory', 'agent', true, 400), 'rows');
// CHANGED 2026-09-27 (judged): a query no longer labels whatever it leaves.
// The first keystroke, "o", matched all 3,713 entries and turned the map into
// a 78,000px list; "agent" (958) did the same. A search labels its tiles only
// when it leaves 300 or fewer AND is two characters or more.
assert.equal(density('map', 'o', true, 3713), 'map', 'one keystroke is not a search');
assert.equal(density('map', 'c', true, 2900), 'map');
assert.equal(density('map', 'agent', true, 958), 'map', 'a broad search keeps the map');
assert.equal(density('map', 'ai', true, 2611), 'map');
assert.equal(density('map', 'py', true, 280), 'labels', 'two characters that narrow the map label it');
assert.equal(density('map', '語', true, 40), 'map', 'one character, even a whole CJK word, waits for the next');
assert.equal(density('map', ' z ', true, 150), 'map', 'counted after trimming');
assert.equal(density('map', '語', true, 40, true), 'labels', 'a filter that already labelled the map keeps its labels');
assert.equal(density('map', 'o', true, 3000, true), 'map');
assert.equal(density('map', 'z', true, 7), 'rows', 'a handful of results reads as rows at any query length');
assert.equal(density('map', '😀', true, 20), 'map', 'characters, not UTF-16 units');
assert.equal(density('map', '😀x', true, 20), 'labels');


// The tile face's short name (2026-09-27, judged): a leading institution word
// and its "of"/"de" become "U.", so the two lines a compact tile prints reach
// the institution's own name and the course. Face only; the page keeps the
// full name everywhere else.
assert.equal(tileFaceName('University of Cape Town MAM5020F Generative AI for Research'), 'U. Cape Town MAM5020F Generative AI for Research');
assert.equal(tileFaceName('Universidad de Granada Sistemas Inteligentes'), 'U. Granada Sistemas Inteligentes');
assert.equal(tileFaceName('Universidad de la República Taller de Aprendizaje Automático'), 'U. República Taller de Aprendizaje Automático');
assert.equal(tileFaceName('Universität Trier Programmieren 2: Machine Learning'), 'U. Trier Programmieren 2: Machine Learning');
assert.equal(tileFaceName('Université de Lorraine UE903 Application to Text'), 'U. Lorraine UE903 Application to Text');
assert.equal(tileFaceName('Université d’Ottawa CSI 4506'), 'U. Ottawa CSI 4506');
assert.equal(tileFaceName('Università di Pisa Machine Learning'), 'U. Pisa Machine Learning');
assert.equal(tileFaceName('Universidade de Aveiro Sistemas Inteligentes II'), 'U. Aveiro Sistemas Inteligentes II');
assert.equal(tileFaceName('Universidade Nova de Lisboa Information Retrieval'), 'U. Nova de Lisboa Information Retrieval');
assert.equal(tileFaceName('Universite Laval GLO-4030 Deep Learning'), 'U. Laval GLO-4030 Deep Learning');
assert.equal(tileFaceName('Universitas Indonesia Kecerdasan Artifisial'), 'U. Indonesia Kecerdasan Artifisial', 'the longer word wins');
assert.equal(tileFaceName('Universiteit Leiden NLP'), 'U. Leiden NLP');
assert.equal(tileFaceName('The University of Texas at Austin CS 378'), 'U. Texas at Austin CS 378');
assert.equal(tileFaceName('university of oslo IN5550'), 'U. oslo IN5550', 'case-insensitive, rest kept as written');
// Left alone: no leading institution word, a word that only starts like one,
// or nothing left to name.
assert.equal(tileFaceName('National University of Singapore CS1010'), null);
assert.equal(tileFaceName('Harvard CS50x'), null);
assert.equal(tileFaceName('Universityland Prep'), null);
assert.equal(tileFaceName('University'), null);
assert.equal(tileFaceName('University of'), null);
assert.equal(tileFaceName('Universe of Code'), null);

// The languages a tile's accessible name says (2026-09-27, judged): beside
// English, "also in …", so an entry in English and three more no longer
// sounds as if it were only in the three.
const englishName = (code) =>
  ({ko: 'Korean', ja: 'Japanese', es: 'Spanish', 'zh-Hans': 'Chinese (Simplified)', fr: 'French', de: 'German', hi: 'Hindi'})[code] ?? code;
assert.equal(languageLabelPhrase(['en', 'zh-Hans', 'ja', 'es'], englishName), 'also in Chinese (Simplified), Japanese, Spanish');
assert.equal(languageLabelPhrase(['ko'], englishName), 'in Korean');
assert.equal(languageLabelPhrase(['en-GB', 'ko'], englishName), 'also in Korean', 'any English counts');
assert.equal(languageLabelPhrase(['en'], englishName), null, 'English alone says nothing');
assert.equal(languageLabelPhrase([], englishName), null);
assert.equal(languageLabelPhrase(null, englishName), null);
assert.equal(languageLabelPhrase(['es', 'es-419', 'fr'], englishName), 'in Spanish, French', 'one per base language');
assert.equal(
  languageLabelPhrase(['en', 'ko', 'ja', 'es', 'fr', 'de'], englishName),
  'also in Korean, Japanese, Spanish and 2 more languages',
);

// The Featured toggle is written as featured=1 and dropped when off, like
// every other default.
{
  const state = {
    q: '', pillar: 'all', group: 'all', cost: 'all', coverage: 'all', topic: 'all', level: 'all', scope: 'all',
    skill: 'all', lifecycle: 'all', deployment: 'all', inference: 'all', maker: 'all', adoption: 'all',
    featured: '1', atlas: 'map', compare: '',
  };
  assert.equal(landscapeSearchFor('?atlas=start', state), 'featured=1', 'atlas=start is rewritten to the toggle');
  assert.equal(landscapeSearchFor('?featured=1', {...state, featured: ''}), '');
  assert.equal(landscapeSearchFor('', {...state, atlas: 'directory'}), 'featured=1&atlas=directory');
}

// CHANGED 2026-10-17: the answer under "Our guide" (filter, chip, compare
// row), where it was "Explained guide" / "Verified directory entry" — which
// told a reader only the rows without a guide were verified. Every row is
// checked at its source; the label says only whether we wrote a guide.
assert.equal(contentStatusLabel(false), 'Yes');
assert.equal(contentStatusLabel(true), 'Not yet');

// The exact countries a provider names (card Access line, compare row): the
// names up to six, then a count that says territories count too. Never an
// eligibility claim about the reader.
assert.equal(exactCountriesText(['Kenya', 'Nigeria']), 'Countries: Kenya, Nigeria');
assert.equal(
  exactCountriesText(['A', 'B', 'C', 'D', 'E', 'F', 'G']),
  '7 countries or territories, listed by the provider',
);
assert.doesNotMatch(exactCountriesText(['Kenya']), /open to you/i);
// Languages by name in the compare table when the page passes its names, as
// the cards print them; the codes stay the fallback for a bare call.
const languageNamed = deviceAccessLine(
  {id: 'x', name: 'X', external: true, languageCodes: ['en', 'zh-Hans']},
  (code) => ({en: 'English', 'zh-Hans': 'Chinese (Simplified)'})[code] ?? code,
);
assert.equal(languageNamed, 'Languages: English, Chinese (Simplified)');
assert.equal(
  deviceAccessLine({id: 'x', name: 'X', external: true, languageCodes: ['ko']}),
  'Languages: ko',
);

let selected = [];
selected = toggleCompareSelection(selected, 'alpha');
assert.deepEqual(selected, ['alpha']);
assert.equal(canOpenCompare(selected), false);
selected = toggleCompareSelection(selected, 'beta');
assert.deepEqual(selected, ['alpha', 'beta']);
assert.equal(canOpenCompare(selected), true);
selected = toggleCompareSelection(selected, 'gamma');
selected = toggleCompareSelection(selected, 'delta');
assert.equal(selected.length, COMPARE_MAX);
selected = toggleCompareSelection(selected, 'epsilon');
assert.equal(selected.length, COMPARE_MAX);
assert.ok(!selected.includes('epsilon'));
selected = toggleCompareSelection(selected, 'alpha');
assert.deepEqual(selected, ['beta', 'gamma', 'delta']);
assert.ok(selected.length >= COMPARE_MIN);

assert.deepEqual(parseCompareParam('beta,gamma,delta'), [
  'beta',
  'gamma',
  'delta',
]);
assert.deepEqual(parseCompareParam('a,a,b,c,d,e'), ['a', 'b', 'c', 'd']);
assert.equal(serializeCompareParam(['a', '', 'a', 'b']), 'a,b');
assert.deepEqual(parseCompareParam(null), []);

const generatedLandscape = path.join(
  projectRoot,
  '.docusaurus',
  'materials-index',
  'default',
  'landscape.json',
);
const sourceLandscape = path.join(projectRoot, 'data', 'landscape.json');
const dataFile = fs.existsSync(generatedLandscape)
  ? generatedLandscape
  : sourceLandscape;
const landscape = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

// The section controls project the existing taxonomy. Every entry remains
// reachable exactly once; stale/cross-pillar group keys cannot hide rows.
// A cold check uses source rows: hub identities are their unique permalinks
// until the plugin joins the document and supplies its generated entry ID.
// Keep every source row in these structural checks rather than collapsing
// all hub rows onto the same undefined Set key.
const sectionCategories = landscape.categories.map((category) => ({...category,
  subcategories: category.subcategories.map((shelf) => ({...shelf,
    items: shelf.items.map((item) => ({...item, id: item.id ?? item.permalink})),
  })),
}));
const sectionRecords = sectionCategories.flatMap((category) => category.subcategories.flatMap((shelf) =>
  shelf.items.map((item) => ({key: item.id, item, shelfLabel: shelf.label, pillar: category.key, group: shelf.group})),
));
assert.ok(sectionRecords.every((record) => typeof record.key === 'string' && record.key), 'every source and generated row has an identity');
const sectionOptions = landscapeSectionOptions(sectionCategories, sectionRecords, '', 'resources');
assert.equal(sectionOptions.all, sectionRecords.length);
assert.equal(sectionOptions.pillars.reduce((sum, option) => sum + option.count, 0), sectionRecords.length);
assert.equal(sectionOptions.groups.reduce((sum, option) => sum + option.count, 0), sectionOptions.pillars.find((option) => option.key === 'resources').count);
assert.deepEqual(sectionOptions.groups.map((option) => option.key), sectionCategories.find((category) => category.key === 'resources').groups.map((group) => group.key));
assert.deepEqual(readLandscapeSection(sectionCategories, 'missing', 'structured-learning'), {pillar: 'all', group: 'all'});
assert.deepEqual(readLandscapeSection(sectionCategories, 'resources', 'work-surfaces'), {pillar: 'resources', group: 'all'});
assert.deepEqual(readLandscapeSection(sectionCategories, 'resources', 'structured-learning', '#resources-reference-evidence'), {pillar: 'resources', group: 'all'});
const firstTool = sectionRecords.find((record) => record.pillar === 'tools');
assert.deepEqual(readLandscapeSection(sectionCategories, 'resources', 'structured-learning', `#landscape-entry-${firstTool.key}`), {pillar: 'all', group: 'all'}, 'an explicit entry anchor heals a conflicting section');
for (const category of sectionCategories) for (const group of category.groups) {
  const section = {pillar: category.key, group: group.key};
  const selected = selectLandscapeSection(sectionRecords, '', section);
  assert.equal(selected.keys.size, sectionRecords.filter((record) => inLandscapeSection(section, record.pillar, record.group)).length);
}
const outside = Array.from({length: 12}, (_, index) => ({key: `outside-${index}`, item: {name: 'Nonprofit git hosting Berlin'}, shelfLabel: 'Tools', pillar: 'tools', group: 'work-surfaces'}));
const inside = {key: 'inside', item: {name: 'Nonprofit repository deploy Berlin'}, shelfLabel: 'Courses', pillar: 'resources', group: 'structured-learning'};
const recovered = selectLandscapeSection([...outside, inside], 'nonprofit git hosting berlin', {pillar: 'resources', group: 'structured-learning'});
assert.deepEqual([...recovered.keys], ['inside'], 'related recovery runs inside the selected section, before its bounded fill');
assert.equal(recovered.strictCount, 0);
assert.equal(recovered.relatedUsed, true);

// Reading an address (2026-11-28). The page records
// landscapeSearchFor(address, landscapeStateFromSearch(address)) as already
// written, so arriving by an old address rewrites it as a REPLACE, and Back
// can leave the page. Until then it recorded the address with only the
// section, mode and Featured keys tidied: each old address below pushed a
// second entry, and Back to it pushed again. What it settles to must also
// read back to itself, or a Back to it would rewrite it once more.
{
  const vocabulary = {
    cost: [FREE_TO_START, 'free', 'free-tier', 'freemium', 'student', 'paid', 'unknown'],
    topic: Object.keys(TOPIC_LABELS),
    level: ['newcomer', 'intermediate', 'advanced'],
    scope: Object.keys(SCOPE_TEXT),
    skill: Object.keys(SKILL_LABELS),
    lifecycle: ['open', 'cohort', 'deadline', 'closing', 'check', 'retired'],
    deployment: Object.keys(DEPLOYMENT_TEXT),
    inference: Object.keys(INFERENCE_TEXT),
    maker: MADE_BY_VALUES,
    section: (pillar, group) => readLandscapeSection(sectionCategories, pillar, group),
    rows: new Set(['cursor', 'claude-code', 'zed', 'aider', 'windsurf']),
    aliases: {'codeium-windsurf': 'windsurf'},
  };
  const read = (search, typed) => landscapeStateFromSearch(search, vocabulary, typed);
  const settled = (search) => landscapeSearchFor(search, read(search));
  for (const [arrive, healed] of [
    ['state=reviewed', 'coverage=site-page'],
    ['adoption=widely-used', 'adoption=shortlist'],
    ['coverage=map-only', 'coverage=landscape-only'],
    ['card=claude-code', ''],
    ['cost=not-a-cost', ''],
    ['level=varies&maker=nobody&lifecycle=gone&topic=x', ''],
    ['compare=cursor,cursor', 'compare=cursor'],
    ['compare=codeium-windsurf,not-a-row,claude-code', 'compare=windsurf%2Cclaude-code'],
    ['view=card&tile=64&q=agent', 'q=agent&atlas=directory'],
    ['atlas=start', 'featured=1'],
    ['pillar=resources&group=work-surfaces', 'pillar=resources'],
    ['pillar=nowhere', ''],
    ['q=claude?_highlight=claude', 'q=claude&_highlight=claude'],
    ['q=agent&cost=free-to-start&_highlight=agent', 'q=agent&cost=free-to-start&_highlight=agent'],
    ['', ''],
  ]) {
    const once = settled(`?${arrive}`);
    assert.equal(once, healed, `?${arrive} settles to "${healed}"`);
    assert.equal(settled(once), once, `"${once}" reads back to itself`);
    // The page's first write is landscapeSearchFor(address, the state it set),
    // and the state it set is this read: the same string, so a replace.
    assert.equal(historyModeForChange(once, landscapeSearchFor(`?${arrive}`, read(`?${arrive}`))), 'replace');
  }
  assert.equal(read('?atlas=directory').atlas, 'directory');
  assert.equal(read('?q=agent').q, 'agent');
  assert.equal(read('', 'python').q, 'python', 'a search typed before hydration is read');
  assert.equal(read('', '   ').q, '', 'whitespace is not a search');

  // ?compare= holds only ids the tray can draw: a retired id is forwarded to
  // the row that replaced it, an unknown one dropped, before the cap of four.
  const {rows, aliases} = vocabulary;
  assert.deepEqual(resolveCompareIds('codeium-windsurf,not-a-row,claude-code', rows, aliases), ['windsurf', 'claude-code']);
  assert.deepEqual(resolveCompareIds('codeium-windsurf,windsurf', rows, aliases), ['windsurf'], 'one row, once');
  assert.deepEqual(resolveCompareIds('gone,cursor,zed,aider,claude-code,windsurf', rows, aliases), ['cursor', 'zed', 'aider', 'claude-code']);
  assert.deepEqual(resolveCompareIds(' cursor , ,zed', rows), ['cursor', 'zed']);
  assert.deepEqual(resolveCompareIds('cursor', rows, {cursor: 'zed'}), ['cursor'], 'an alias never shadows a live row');
  assert.deepEqual(resolveCompareIds('constructor,__proto__,toString', rows, aliases), [], 'nothing inherited is an alias');
  assert.deepEqual(resolveCompareIds(null, rows, aliases), []);
  assert.deepEqual(resolveCompareIds('', rows, aliases), []);
}

const liveItems = [];
for (const category of landscape.categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      if (item.status === 'retired') continue;
      liveItems.push(item);
    }
  }
}
assert.ok(liveItems.length > 0, 'atlas tests must see at least one landscape item');

// The face's short name on the real catalogue: 114 names lead with an
// institution word (2026-09-27), every short form keeps the rest of its name
// word for word, and tiles of one shelf that start the same way — what a
// compact tile's two lines (about twenty characters at 1440) could not tell
// apart — drop by more than a third. The rendered count is in the commit.
const faced = liveItems.map((item) => [item, tileFaceName(item.name)]).filter(([, face]) => face);
assert.ok(faced.length >= 100, `only ${faced.length} names shortened on the tile face`);
for (const [item, face] of faced) {
  assert.ok(face.startsWith('U. '), `${item.name} -> ${face}`);
  assert.ok(face.length < item.name.length, `${item.name} -> ${face} is not shorter`);
  assert.ok(item.name.endsWith(face.slice(3)), `${item.name} -> ${face} changed more than its first word`);
}
const lookAlikes = (label) => {
  let count = 0;
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      const seen = new Map();
      for (const item of sub.items) {
        if (item.status === 'retired' || item.landmark) continue;
        // Hub-backed rows carry no name here (their page title is their name,
        // joined at build time), so they sit out of both counts alike.
        const text = label(item);
        if (!text) continue;
        const key = text.slice(0, 20).toLowerCase();
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      for (const same of seen.values()) if (same > 1) count += same;
    }
  }
  return count;
};
const lookAlikeBefore = lookAlikes((item) => item.name);
const lookAlikeAfter = lookAlikes((item) => tileFaceName(item.name) ?? item.name);
assert.ok(
  lookAlikeAfter <= lookAlikeBefore * 0.65,
  `same-shelf tiles sharing their first 20 characters: ${lookAlikeBefore} before, ${lookAlikeAfter} after`,
);

function asCardInput(item) {
  if (typeof item.external === 'boolean') {
    return item;
  }
  const isHub = item.kind === 'hub';
  return {
    id: isHub
      ? String(item.permalink).replace(/\/$/, '').split('/').pop()
      : item.id,
    name: item.name ?? item.permalink,
    summary: item.summary ?? null,
    external: !isHub,
    cost: item.cost ?? null,
    costNote: item.costNote ?? null,
    lastChecked: item.costEvidence?.checked ?? item.linksChecked ?? null,
    linksChecked: item.linksChecked ?? null,
    level: item.level ?? null,
    scope: item.scope ?? null,
    skills: item.skills ?? null,
    access: item.access ?? null,
    deployment: item.deployment ?? null,
    inferenceLocation: item.inferenceLocation ?? null,
    languageCodes: item.languageCodes ?? null,
  };
}

const directorySource = liveItems.find((item) =>
  typeof item.external === 'boolean' ? item.external : item.kind === 'map-only',
);
const guideSource = liveItems.find((item) =>
  typeof item.external === 'boolean' ? !item.external : item.kind === 'hub',
);
assert.ok(directorySource, 'need one directory record from the live landscape');
assert.ok(guideSource, 'need one explained-guide record from the live landscape');

const directoryCard = buildStandardCard(asCardInput(directorySource));
assert.equal(directoryCard.contentStatus, CONTENT_STATUS.directory);
assert.equal(directoryCard.contentStatusLabel, 'Not yet');
assert.ok(directoryCard.purpose.length > 0);
assert.ok(directoryCard.audience.length > 0);
assert.ok(directoryCard.cost.length > 0);
assert.ok(directoryCard.deviceAccess.length > 0);
assert.ok(directoryCard.verifiedOn.length > 0);
if (directorySource.summary) {
  assert.equal(directoryCard.purpose, asCardInput(directorySource).summary);
}

const guideCard = buildStandardCard(asCardInput(guideSource));
assert.equal(guideCard.contentStatus, CONTENT_STATUS.guide);
assert.equal(guideCard.contentStatusLabel, 'Yes');

const rows = compareFieldRows([guideCard, directoryCard]);
assert.equal(rows.length, COMPARE_FIELDS.length);
assert.deepEqual(
  rows.map((row) => row.key),
  COMPARE_FIELDS.map((field) => field.key),
);
for (const row of rows) {
  assert.equal(row.values.length, 2);
  assert.equal(typeof row.values[0], 'string');
  assert.equal(typeof row.values[1], 'string');
}
assert.equal(rows.find((row) => row.key === 'contentStatusLabel')?.values[0], 'Yes');
assert.equal(rows.find((row) => row.key === 'contentStatusLabel')?.label, 'Our guide');
assert.equal(
  rows.find((row) => row.key === 'contentStatusLabel')?.values[1],
  'Not yet',
);

assert.ok(ENTRY_ROUTES.length >= 5);
for (const route of ENTRY_ROUTES) {
  assert.ok(route.key && route.label && route.filters);
}
assert.ok(STARTING_POINT_SCENES.length >= 6);
assert.ok(
  STARTING_POINT_SCENES.some((scene) =>
    scene.href.includes('/docs/start-here/paths/the-full-path'),
  ),
);
assert.ok(
  STARTING_POINT_SCENES.some((scene) =>
    scene.href.includes('/docs/start-here/paths/limited-device'),
  ),
);
assert.ok(
  STARTING_POINT_SCENES.some((scene) => scene.href.includes('/opportunity-navigator')),
);
// The tool door goes to the tool chooser (since 2026-09-23), not a filtered
// map of 634 mixed rows; the chooser links the filtered map itself.
assert.ok(
  STARTING_POINT_SCENES.some((scene) => scene.href === '/docs/tools'),
);

const homepage = fs.readFileSync(
  path.join(projectRoot, 'src', 'pages', 'index.tsx'),
  'utf8',
);
const landscapePage = fs.readFileSync(
  path.join(projectRoot, 'src', 'pages', 'landscape.tsx'),
  'utf8',
);
const landscapeCss = fs.readFileSync(
  path.join(projectRoot, 'src', 'pages', 'landscape.module.css'),
  'utf8',
);
const homepageCss = fs.readFileSync(
  path.join(projectRoot, 'src', 'pages', 'index.module.css'),
  'utf8',
);
const filterDrawerCss = fs.readFileSync(
  path.join(projectRoot, 'src', 'components', 'FilterDrawer', 'styles.module.css'),
  'utf8',
);

// CHANGED 2026-11-11 (the homepage as the catalogue's front desk): the doors
// are the page's third band, under "New here? Start from where you are"; it
// said "Where are you starting from?" while they were the first screen. The
// doors themselves, STARTING_POINT_SCENES, are unchanged.
assert.match(
  homepage,
  /New here\? Start from where you are/,
  'homepage must render the situation doors under their heading',
);
assert.match(homepage, /STARTING_POINT_SCENES/);
assert.match(homepage, /data-starting-point/);
assert.match(landscapePage, /from ['"][^'"]*lib\/atlasNavigator['"]/);
assert.match(landscapePage, /data-atlas-mode/);
assert.match(landscapePage, /data-compare-tray/);
assert.match(landscapePage, /data-standard-card/);
// The coverage filter is "Our guide", and the old pair of labels is gone from
// the page source, chips and select alike (2026-10-17).
assert.match(landscapePage, /Our guide/);
assert.doesNotMatch(landscapePage, /Verified directory entry|'Explained guide'/);
// The page reads its address through landscapeStateFromSearch, which reads
// the mode with atlasModeFromSearch (2026-11-28; it called that directly
// before), and claims as already written what the writer makes of that read.
assert.match(landscapePage, /landscapeStateFromSearch\(/);
assert.match(landscapePage, /lastWrittenSearch\.current = landscapeSearchFor\(window\.location\.search, next\)/);
assert.match(landscapePage, /buildStandardCard/);
assert.match(landscapePage, /toggleCompareSelection/);
assert.match(landscapePage, /landscape-filter-drawer/);
// The drawer panel is the shared FilterDrawer's, not the page sheet's:
// landscape.module.css only MENTIONS `.filterDrawer` in a comment, which is all
// the old /\.filterDrawer\b/ match against it was passing on. Assert the rules
// that exist — the inline `.drawer` and the fixed panel it becomes on a phone.
assert.match(filterDrawerCss, /^\.drawer\s*\{/m);
assert.match(
  filterDrawerCss,
  /\.root\[data-narrow='true'\]\s+\.drawer\[data-open\]\s*\{/,
);
assert.match(filterDrawerCss, /position:\s*fixed/);
assert.match(landscapeCss, /\.compareTray\b/);
assert.match(landscapeCss, /position:\s*sticky/);
assert.match(homepageCss, /\.sceneGrid\b/);

const topics = new Set(
  liveItems.flatMap((item) => item.topics ?? []),
);
const levels = new Set(liveItems.map((item) => item.level).filter(Boolean));
for (const route of ENTRY_ROUTES) {
  if (route.filters.topic) {
    assert.ok(
      topics.has(route.filters.topic),
      `ENTRY_ROUTES ${route.key} topic must exist on a live item`,
    );
  }
  if (route.filters.level) {
    assert.ok(
      levels.has(route.filters.level),
      `ENTRY_ROUTES ${route.key} level must exist on a live item`,
    );
  }
}

const builtHome = path.join(projectRoot, 'build', 'index.html');
const builtLandscape = path.join(projectRoot, 'build', 'landscape.html');
if (fs.existsSync(builtHome) && fs.existsSync(builtLandscape)) {
  const homeHtml = fs.readFileSync(builtHome, 'utf8');
  const landscapeHtml = fs.readFileSync(builtLandscape, 'utf8');
  const homeMain = homeHtml.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
  assert.match(homeMain, /New here\? Start from where you are/);
  assert.match(homeMain, /data-starting-point/);
  // Read as text: the homepage keeps a door's last word with its arrow
  // (<span class="nowrap">code<svg…></span>), so the label is split by markup.
  const homeText = homeMain.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  for (const scene of STARTING_POINT_SCENES) {
    assert.ok(
      homeText.includes(scene.label),
      `built homepage must include scene "${scene.label}"`,
    );
  }
  assert.match(landscapeHtml, /data-atlas-mode=/);
  // CHANGED 2026-11-11: two views, Map and List, and a Featured toggle where
  // "Start here" was a third tab (2026-09-26: Start here / Browse /
  // Directory). The invariant kept: the server HTML names the views a reader
  // can choose, in the words the tabs use, and the retired "Explore map"
  // label does not come back.
  assert.match(landscapeHtml, /id="?atlas-mode-map"?[^>]*>Map</);
  assert.match(landscapeHtml, /id="?atlas-mode-directory"?[^>]*>List</);
  assert.match(landscapeHtml, /id="?landscape-featured/);
  assert.doesNotMatch(landscapeHtml, /Explore map/);
  assert.match(landscapeHtml, /landscape-filter-drawer/);
  // The coverage select, server-rendered under its reader's name.
  assert.match(landscapeHtml, /<label[^>]*for="?landscape-coverage"?[^>]*>Our guide<\/label>/);
  assert.doesNotMatch(landscapeHtml, /Verified directory entry/);
  assert.match(landscapeHtml, /data-standard-card/);
  // The card leads with what the thing is, unlabelled, since 2026-09-24 (one
  // card anatomy on the three maps): name, what-line, facts, actions, summary.
  assert.match(landscapeHtml, /class="?cardSummary_/);
  assert.match(landscapeHtml, /data-primary-link/);
  // CHANGED 2026-10-17: "Learning fit:" and "Device / access:" became "Who it
  // suits:" and "Where it runs:" — a tool is not something you learn from.
  assert.match(landscapeHtml, /Who it suits:/);
  assert.match(landscapeHtml, /Where it runs:/);
  // The discovery shortcut includes measured and editorial signals. Keep the
  // measured evidence visible so it cannot collapse into an unexplained badge.
  assert.match(landscapeHtml, /landscape-adoption/);
  assert.match(landscapeHtml, /GitHub stars/);
  // The number's date, "(as of 2026-08-20)" — it read "· read 2026-08-20".
  // Since the date-words pass it reads "(as of 21 Aug 2026)", the ISO day in
  // its <time datetime>: both halves are pinned.
  assert.match(landscapeHtml, /\(as of <time datetime="?2\d{3}-\d{2}-\d{2}"?>\d{1,2} [A-Z][a-z]{2} \d{4}<\/time>\)/);
}

console.log(
  `atlas navigator: ${liveItems.length} live items · ${ENTRY_ROUTES.length} entry routes · ${STARTING_POINT_SCENES.length} scenes`,
);
console.log('Atlas navigator checks passed.');
