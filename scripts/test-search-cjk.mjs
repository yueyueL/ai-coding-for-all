// Han text in search (plugins/lib/search-cjk.js), and what the index stores
// beside each record (plugins/lib/search-kinds.js, plugins/lib/search-glossary.js).
// Runs in Node against the real smartQueries/cutZhWords from the installed
// search package, so a query-side change is checked the way the worker runs it.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import lunr from 'lunr';

const require = createRequire(import.meta.url);
const {cjkBigrams, refineCjkQueries} = require('../plugins/lib/search-cjk.js');
const {kindForRow, kindForPath, factForRow, personLine} = require('../plugins/lib/search-kinds.js');
const {shortDefinition, addGlossaryDefinitions} = require('../plugins/lib/search-glossary.js');
const {indexedTitle} = require('../plugins/scalable-search.js');
const {cutZhWords} = await import('../node_modules/@easyops-cn/docusaurus-search-local/dist/client/client/utils/cutZhWords.js');

// --- Index side: bigrams ----------------------------------------------------
assert.deepEqual(cjkBigrams('智谱 BigModel 免费模型'), ['免费', '费模', '模型']);
assert.deepEqual(cjkBigrams('AI 编程'), [], 'a two-character word is already a whole term');
assert.deepEqual(cjkBigrams('Claude Code'), [], 'Latin text gets no pieces');
assert.deepEqual(cjkBigrams('コード入門'), [], 'Kana are not Han; 入門 alone is two characters');
assert.deepEqual(cjkBigrams('大規模言語モデル入門'), ['大規', '規模', '模言', '言語']);
// indexedTitle adds the pieces of the title (and of its aliases), never a
// term the title already holds.
const zhipu = indexedTitle({t: '智谱 BigModel 免费模型', u: '/x', h: '#landscape-entry-not-named'});
assert.match(zhipu, / 免费 /);
assert.ok(!/ 智谱 .* 智谱/.test(zhipu), 'a two-character word the title holds is not added again');
assert.equal(indexedTitle({t: 'Claude Code', u: '/x'}), 'Claude Code', 'English titles are untouched');

// --- Query side: a Han word is read whole -----------------------------------
// The worker's own query builder: upstream smartQueries (with smartTerms and
// cutZhWords) read from the installed package. Its files are ES modules that
// import extensionless paths and the build's generated constants, which Node
// cannot resolve, so the three are joined and given the site's constants
// (language ['en'], fuzzyMatchingDistance 1; docusaurus.config.ts).
const fs = await import('node:fs');
const UTILS = new URL('../node_modules/@easyops-cn/docusaurus-search-local/dist/client/client/utils/', import.meta.url);
const upstreamSource = ['cutZhWords.js', 'smartTerms.js', 'smartQueries.js']
  .map((file) => fs.readFileSync(new URL(file, UTILS), 'utf8').replace(/^import .*$/gm, '').replace(/^export function/gm, 'function'))
  .join('\n');
const {smartQueries} = new Function('lunr', 'language', 'removeDefaultStopWordFilter', 'fuzzyMatchingDistance',
  `${upstreamSource}\nreturn {smartQueries};`)(lunr, ['en'], [], 1);
const dictionary = ['免费', '费模', '模型', '免费模型', '大模', '大規模', '课程', '课程课件', '入門', '入門講座', '编程', '通义', '义千', '千问', '通义千问'];
function queriesFor(input) {
  const tokens = input.toLowerCase().match(/[^-\s]+/g) ?? [];
  const fallback = [{tokens, term: tokens.map((value) => ({value, wildcard: 3}))}];
  return refineCjkQueries(smartQueries(tokens, dictionary), tokens, fallback);
}
const values = (queries) => queries.map((query) => query.term.map((item) => item.value + (item.wildcard === 3 ? '(*)' : '')).join('+'));

assert.ok(values(queriesFor('免费课程')).includes('免费+课程'), 'an unspaced query segments into its words');
assert.ok(!values(queriesFor('免费课程')).some((v) => v === '免费+课'), 'and never into a word and a fragment');
assert.deepEqual(values(queriesFor('入门')), ['入门(*)'], '入门 is not 入 + anything: only the substring fallback is left');
assert.deepEqual(values(queriesFor('通义灵码')), ['通义灵码(*)'], 'a word only partly in the dictionary is not searched as its first part');
assert.ok(values(queriesFor('通义千问')).includes('通义千问'));
assert.ok(
  queriesFor('千问').every((query) => query.term.every((item) => !item.editDistance)),
  'Han pieces get no edit distance: one edit is half a two-character word',
);
// English passes through untouched, fuzzy variants and all.
const english = [{tokens: ['cursor'], term: [{value: 'cursor', editDistance: 1}]}];
assert.equal(refineCjkQueries(english, ['cursor'], []), english);
// Unspaced Chinese is one token, and its words are its pieces. No title has
// to hold every word: upstream's "one word missing" variant of an honest cut
// stays (免费 + 模型 finds 智谱 BigModel 免费模型), and a variant never
// leaves a lone character standing (大 alone would match 大規模 and 大學).
const free = values(queriesFor('免费大模型'));
assert.ok(free.includes('免费+大+模型'), 'the whole phrase is still asked, first');
assert.ok(free.includes('免费+模型'), 'one word missing: 免费 + 模型');
assert.ok(!free.includes('免费+大'), 'never a lone character left standing');
assert.ok(free.indexOf(free.find((v) => v.split('+').length === 3)) < free.indexOf('免费+模型'), 'whole phrases before variants');
assert.ok(values(queriesFor('编程课程')).includes('编程+课程'));
// An unspaced two-word phrase: both words first, then each word alone (no
// title holds 免费 and 课程 together, so the phrase alone found nothing).
const freeCourse = values(queriesFor('免费课程'));
assert.equal(freeCourse[0], '免费+课程', 'both words are asked first');
assert.ok(freeCourse.includes('免费') && freeCourse.includes('课程'), 'then each word alone');
assert.ok(freeCourse.indexOf('免费') > freeCourse.lastIndexOf('免费+课程'), 'single words after every two-word query');
assert.ok(!freeCourse.includes('课') && !freeCourse.includes('课(*)'), 'never a lone character');
assert.ok(!values(queriesFor('免费 课程')).includes('免费'), 'words the reader spaced are both required, as upstream asks');
assert.ok(!values(queriesFor('免费模型')).includes('免费模型'.slice(0, 1)), 'a whole dictionary word is not cut to one character');
// Mixed: the Latin word stays, the Han word must be whole.
assert.ok(values(queriesFor('python 编程')).includes('python+编程'));

// --- What each record is ------------------------------------------------------
assert.equal(kindForRow('tools', 'terminal-desktop-agents'), 't');
assert.equal(kindForRow('resources', 'courses-you-can-finish'), 'c');
assert.equal(kindForRow('resources', 'official-docs'), 'r');
assert.equal(kindForRow('resources', 'forums-qa'), 'm');
assert.equal(kindForRow('opportunities', 'communities-networks'), 'm');
assert.equal(kindForRow('opportunities', 'student-programmes'), 'o');
assert.equal(kindForPath('/made-by/openai'), 'z');
assert.equal(kindForPath('/explore/ai-agents'), 'g');
assert.equal(kindForPath('/docs/start-here/glossary'), 'g');
assert.equal(kindForPath('/learning'), 'a');
const languages = {es: 'Spanish', 'zh-Hans': 'Chinese (Simplified)'};
assert.equal(factForRow('tools', {cost: 'freemium'}, languages), 'Freemium');
assert.equal(factForRow('tools', {cost: 'unknown'}, languages), '', 'unknown is never said here');
assert.equal(factForRow('resources', {cost: 'free', languageCodes: ['es']}, languages), 'Spanish');
assert.equal(factForRow('resources', {cost: 'paid', languageCodes: ['zh-Hans']}, languages), 'Chinese · Paid');
assert.equal(factForRow('resources', {cost: 'free', languageCodes: ['en']}, languages), '', 'English and free say nothing');
assert.equal(personLine('Short role'), 'Short role');
assert.ok(personLine('x '.repeat(80)).length <= 81 && personLine('x '.repeat(80)).endsWith('…'));

// --- Glossary definitions -----------------------------------------------------
assert.equal(shortDefinition('One. Two.'), 'One. Two.');
assert.ok(shortDefinition(`${'word '.repeat(60)}end.`).endsWith('…'));
const base = '/ai-coding-for-all/';
const docs = [[], [
  {i: 2, t: 'Agent', u: `${base}docs/start-here/glossary`, h: '#agent', p: 1},
  {i: 3, t: 'The terms', u: `${base}docs/start-here/glossary`, h: '#the-terms', p: 1},
], [], [], [
  {i: 4, t: 'An AI that takes actions. It can run tools.', u: `${base}docs/start-here/glossary`, h: '#agent', p: 1},
  {i: 5, t: 'Intro', u: `${base}docs/start-here/glossary`, h: '#the-terms', p: 1},
]];
assert.equal(addGlossaryDefinitions(docs, base, new Set(['Agent'])), 1);
assert.equal(docs[1][0].d, 'An AI that takes actions. It can run tools.');
assert.equal(docs[1][1].d, undefined, 'a section heading is not a term');

console.log('Search CJK, kinds and glossary: all checks pass.');
