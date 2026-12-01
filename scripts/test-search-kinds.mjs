// The words, filters and glossary matching both search surfaces use
// (src/lib/searchKinds.ts).
import assert from 'node:assert/strict';
import {
  KINDS,
  SEARCH_DESTINATIONS,
  factBeside,
  filterForSection,
  filterOf,
  kindOf,
  matchGlossary,
  namesOfTerm,
  termOfQuery,
} from '../src/lib/searchKinds.ts';
import {LADDER_KIND_TIERS} from '../src/lib/learningFilter.ts';
import {createRequire} from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const {COURSE_SHELVES, COMMUNITY_SHELVES} = require('../plugins/lib/search-kinds.js');

const base = '/ai-coding-for-all/';

// A term is the whole query less a question.
assert.equal(termOfQuery('what is an agent?'), 'agent');
assert.equal(termOfQuery('What is MCP'), 'mcp');
assert.equal(termOfQuery('vibe coding'), 'vibe coding');
assert.equal(termOfQuery('what does RAG mean'), 'rag');
assert.equal(termOfQuery('¿qué es MCP?'.replace('¿', '')), 'mcp');
assert.deepEqual(namesOfTerm('MCP (Model Context Protocol)').sort(), ['mcp', 'mcp (model context protocol)', 'model context protocol'].sort());
assert.ok(namesOfTerm('Bug and debugging').includes('debugging'));

const glossary = [
  {t: 'Agent', u: `${base}docs/start-here/glossary`, h: '#agent', d: 'An AI that acts.'},
  {t: 'MCP (Model Context Protocol)', u: `${base}docs/start-here/glossary`, h: '#mcp-model-context-protocol', d: 'A standard way…'},
  {t: 'Vibe coding', u: `${base}docs/start-here/glossary`, h: '#vibe-coding', d: 'Building by describing…'},
  {t: 'Repository (repo)', u: `${base}docs/start-here/glossary`, h: '#repository-repo', d: 'A project folder…'},
];
assert.equal(matchGlossary(glossary, 'agent')?.entry.t, 'Agent');
assert.equal(matchGlossary(glossary, 'agents')?.entry.t, 'Agent', 'a plural finds its term');
assert.equal(matchGlossary(glossary, 'what is an agent')?.entry.t, 'Agent');
assert.equal(matchGlossary(glossary, 'what is MCP?')?.entry.t, 'MCP (Model Context Protocol)');
assert.equal(matchGlossary(glossary, 'model context protocol')?.entry.t, 'MCP (Model Context Protocol)');
assert.equal(matchGlossary(glossary, 'Vibe Coding')?.entry.t, 'Vibe coding');
assert.equal(matchGlossary(glossary, 'repo')?.entry.t, 'Repository (repo)');
assert.equal(matchGlossary(glossary, 'agent permissions secrets'), null, 'a longer query is not asking for the definition');
assert.equal(matchGlossary(glossary, 'playwright mcp'), null);
assert.equal(matchGlossary(glossary, 'a'), null);

// Kinds and filters.
assert.equal(kindOf({k: 't', u: `${base}landscape?q=Kiro`}, base), 't');
assert.equal(kindOf({u: `${base}people?q=Ada`}, base), 'p', 'an index without letters still knows a person');
assert.equal(kindOf({u: `${base}docs/handbook`}, base), 'g');
assert.equal(filterOf('t', `${base}landscape?q=Kiro`, base), 'tools');
assert.equal(filterOf('c', '', base), 'learning');
assert.equal(filterOf('m', '', base), 'people', 'communities are under People, as in the header');
assert.equal(filterOf('a', `${base}learning`, base), 'learning', 'a page falls under the subject the header lights for it');
assert.equal(filterOf('a', `${base}opportunity-navigator`, base), 'opportunities');
assert.equal(filterOf('a', `${base}explore`, base), 'guides');
assert.equal(filterForSection('docs/tools'), 'tools');
assert.equal(filterForSection('docs/handbook'), 'guides');
assert.equal(filterForSection(''), 'all');
assert.equal(KINDS.definition.word, 'Definition');

// The empty box offers the header's seven subjects, in its order.
assert.deepEqual(SEARCH_DESTINATIONS.map((d) => d.label), ['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape']);
assert.ok(SEARCH_DESTINATIONS.every((d) => d.to.startsWith('/')));
assert.ok(SEARCH_DESTINATIONS.every((d) => d.line !== ''), 'every destination has its one line');

// A fact the shelf already says is not said twice.
assert.equal(factBeside(['Student offers'], 'Student offer'), undefined);
assert.equal(factBeside(['Coding agents on your computer'], 'Freemium'), 'Freemium');
assert.equal(factBeside(undefined, 'Free'), 'Free');
assert.equal(factBeside(['Free model APIs & trial credit'], undefined), undefined);
assert.equal(factBeside(['Free model APIs & trial credit'], 'Free'), 'Free', 'a shelf that merely starts with the word still gets the row its fact');

// The shelves search calls courses and communities are shelves, and the
// course shelves are the ones the learning ladder puts first: a course shelf
// added in one place and not the other fails here (review 2, 2026-11-12).
for (const shelf of [...COURSE_SHELVES, ...COMMUNITY_SHELVES]) {
  assert.ok(['resources', 'opportunities'].some((pillar) => fs.existsSync(new URL(`../data/landscape-source/${pillar}/${shelf}.json`, import.meta.url))), `${shelf} is a shelf`);
}
assert.deepEqual([...COURSE_SHELVES].sort(), [...LADDER_KIND_TIERS[0]].sort(), 'search\'s course shelves are the learning ladder\'s first tier');

console.log('Search kinds, filters and glossary matching: all checks pass.');
