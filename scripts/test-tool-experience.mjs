import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {load} from 'cheerio';
const require = createRequire(import.meta.url);
const {projectToolExperience, moduleForDoc, remarkToolExperience, wrapGuideSlots, taskSteps, catalogueFacts, introducePeople} = require('../plugins/lib/tool-experience');
const {slotForHeading} = require('../plugins/lib/tool-guide-slots');
import {meritWordsInGuide} from './lib/guide-merit-words.mjs';
import {eligibilitySentences, LIMIT_SENTENCE, splitEligibility, toolLimits, ageLimits, AGE_LIMIT, COUNTRY_LIMIT} from '../src/components/ToolExperience/eligibility.ts';
import yaml from 'js-yaml';
import {entryWho} from '../src/components/ResourceMeta/who.ts';
const {editorPins, reviewedDay, startLimits, makersByPage} = require('../plugins/entity-pages.js');
/** Every part of a "Who can apply" line (parts joined by " … " where it
 * skips a sentence) is in the record, each after the one before. */
const inRecordOrder = (shown, record) => {
  let from = 0;
  for (const part of shown.split(' … ')) {
    const at = record.indexOf(part, from);
    if (at < 0) return false;
    from = at + part.length;
  }
  return true;
};

const nodes = {
  tool: {id: 'tool', label: 'Tool', kind: 'tool', href: '/docs/tools/example', card: {first: {id: 'task', time: '20 minutes', device: 'Computer'}, learning: ['task', 'course'], access: [{id: 'own', eligibility: 'own access'}, {id: 'offer', eligibility: 'Verified students only'}], similar: ['tool', 'other', 'missing'], ideas: ['idea']}, related: ['course', 'offer', 'missing']},
  task: {id: 'task', label: 'Task', kind: 'tutorial', href: '/docs/tutorials/task'},
  own: {id: 'own', label: 'Tool access', kind: 'opportunity', href: '/docs/tools/example#free-and-affordable-access'},
  offer: {id: 'offer', label: 'Offer', kind: 'opportunity', href: '/docs/opportunities/offer', cost: 'student'},
  course: {id: 'course', label: 'Course', kind: 'resource', href: '/docs/learn/course'},
  other: {id: 'other', label: 'Other', kind: 'tool', href: '/docs/tools/other', cost: 'paid'},
  idea: {id: 'idea', label: 'Idea', kind: 'concept', href: '/docs/glossary#idea'},
  paper: {id: 'paper', label: 'Study', kind: 'resource', href: '/docs/learn/research/study', cost: 'free'},
  unrelated: {id: 'unrelated', label: 'Same-topic offer', kind: 'opportunity', href: '/docs/opportunities/unrelated', cost: 'free'},
};
const source = () => '---\ntutorial_status: experimental\n---\n\n**Time:** 20 minutes · **Device:** Computer · **Cost:** Needs a paid tool · **Account:** A provider account';
const result = projectToolExperience(nodes.tool, nodes, source);
assert.equal(result.first.status, 'experimental');
assert.equal(result.first.costText, 'Needs a paid tool');
assert.equal(result.first.accountText, 'A provider account');
assert.deepEqual(result.offers.map((item) => [item.id, item.eligibility]), [['offer', 'Verified students only']]);
assert.equal(result.ownAccess.href, nodes.own.href);
assert.deepEqual(result.tools.map((item) => item.id), ['other']);
assert.equal(result.tools[0].cost, 'paid', 'related tools must not be presented as free alternatives');
const withEvidence = projectToolExperience({...nodes.tool, card: {...nodes.tool.card, learning: ['paper', 'course']}, related: ['paper', 'course']}, nodes, source, new Set(['paper']));
assert.deepEqual(withEvidence.learning.map((item) => item.id), ['course'], 'a research paper is not a getting-started course');
assert.deepEqual(withEvidence.evidence.map((item) => item.id), ['paper'], 'evidence remains available with its original cost');
assert.deepEqual(projectToolExperience({...nodes.tool, related: ['unrelated']}, nodes, source).offers.map((item) => item.id), ['offer'], 'shared-topic discovery must not imply product access');
assert.equal(projectToolExperience({...nodes.tool, card: {similar: ['other']}}, nodes, () => '## Free and affordable access\n\nTargeted programs apply.').ownAccess.href, `${nodes.tool.href}#free-and-affordable-access`, 'a paid tool can still have a useful full access section');
assert.equal(projectToolExperience({...nodes.tool, card: {similar: ['other']}}, nodes, () => '## Free and paid boundaries\n\nTargeted programs apply.').ownAccess.href, `${nodes.tool.href}#free-and-paid-boundaries`, 'the existing access-heading variant keeps its actual anchor');
assert.equal(projectToolExperience({...nodes.tool, href: '/docs/tools/index#shared-shelf'}, nodes, source), null, 'a shelf anchor is not the product guide');
assert.equal(projectToolExperience({...nodes.tool, kind: 'topic'}, nodes, source), null);
assert.equal(projectToolExperience({kind: 'tool', href: '/docs/tools/empty', card: {}}, {}, source), null);
assert.deepEqual(projectToolExperience({...nodes.tool, card: {similar: ['other']}, related: ['course']}, nodes, source).learning, [], 'a related-word preview cannot establish a tool-specific learning relationship');
const catalogue = new Map([
  ['course', {scope: 'course', level: 'intermediate', languageCodes: ['bn'], costNote: 'Free lessons; the lab needs separate product access.', aboutRows: [{id: 'tool'}]}],
  ['guide', {scope: 'single', aboutRows: [{id: 'tool'}]}],
]);
const specific = projectToolExperience({...nodes.tool, card: {...nodes.tool.card, learning: ['task', 'course', 'paper']}}, nodes, source, new Set(['paper']), catalogue);
assert.deepEqual(specific.learning.map((item) => item.id), ['course'], 'the timed activity and research stay out of the course list');
assert.equal(specific.learning[0].format, 'course');
assert.deepEqual(specific.learning[0].languageCodes, ['bn'], 'teaching language comes from verified catalogue metadata, not the title script');
assert.equal(specific.learning[0].costNote, catalogue.get('course').costNote, 'free course access must retain the separate paid-lab boundary');
assert.deepEqual(specific.learningAll, {href: '/learning?about=tool', count: 2}, 'the complete route counts existing explicit about edges, not shared-topic matches');
const manyNodes = {...nodes};
const manyCatalogue = new Map(catalogue);
const programs = ['free', 'unknown', 'paid', 'educator', 'grant'].map((cost, i) => {
  const id = `program-${i}`;
  manyNodes[id] = {id, label: `Program ${i}`, kind: 'opportunity', href: `/docs/opportunities/programs#shelf-entry-${id}`, cost};
  manyCatalogue.set(id, {costNote: `Separate benefit ${i}`, lifecycleNote: `Applications status ${i}`, facts: [{kind: 'eligibility', value: `Verified group ${i}`, checked: '2026-10-20'}]});
  return id;
});
const lessons = Array.from({length: 9}, (_, i) => {
  const id = `lesson-${i}`;
  manyNodes[id] = {id, label: `Lesson ${i}`, kind: 'resource', href: `/docs/learn/courses#shelf-entry-${id}`, description: `Lesson summary ${i}`, cost: 'free'};
  manyCatalogue.set(id, {scope: 'course', level: 'advanced', costNote: `Lab boundary ${i}`, aboutRows: [{id: 'tool'}]});
  return id;
});
const complete = projectToolExperience({...nodes.tool, card: {...nodes.tool.card, opportunities: programs, learning: lessons}}, manyNodes, source, new Set(), manyCatalogue);
assert.deepEqual(complete.offers.map((item) => item.id), [...programs, 'offer'], 'all authored programs survive the compact preview, including unknown and paid benefits');
assert.ok(!complete.offers.some((item) => item.id === 'unrelated'), 'complete access lists still require a real authored relationship');
assert.equal(complete.offers[1].cost, 'unknown', 'community support must not be relabelled free');
assert.equal(complete.offers[1].eligibility, 'Verified group 1');
assert.equal(complete.offers[1].checked, '2026-10-20');
assert.equal(complete.offers[1].costNote, 'Separate benefit 1');
assert.equal(complete.offers[1].statusNote, 'Applications status 1');
manyCatalogue.set('program-1', {access: {region: 'Supported countries only'}, accessChecked: '2026-10-19', lifecycle: 'deadline', lifecycleDate: '2027-06-30'});
const accessOnly = projectToolExperience({...nodes.tool, card: {opportunities: ['program-1']}}, manyNodes, source, new Set(), manyCatalogue).offers[0];
assert.equal(accessOnly.checked, '2026-10-19', 'generated accessChecked is the canonical dated access review');
assert.equal(accessOnly.region, 'Supported countries only', 'structured regional limits survive even when eligibility is recorded separately');
assert.equal(accessOnly.lifecycle, 'deadline');
assert.equal(accessOnly.lifecycleDate, '2027-06-30', 'the guide must retain a dated window even when the compact Explore view would hold it back');
assert.deepEqual(complete.learning.map((item) => item.id), lessons, 'every explicitly connected lesson is available in the guide');
assert.equal(complete.learning[8].costNote, 'Lab boundary 8', 'a compact later row retains access boundaries');
assert.equal(complete.learning[8].level, 'advanced');
assert.equal(complete.learning[8].description, undefined, 'later rows do not repeat full catalogue summaries');
const specificEvidence = projectToolExperience({...nodes.tool, related: []}, {...nodes, 'entry:paper': {...nodes.paper, id: 'entry:paper'}}, source, new Set(['entry:paper']), new Map([
  ['paper', {aboutRows: [{id: 'tool'}]}],
]));
assert.deepEqual(specificEvidence.evidence.map((item) => item.id), ['entry:paper'], 'a short related-word preview cannot hide a canonical study explicitly about the tool');
const tree = {children: []};
remarkToolExperience({siteDir: '/hub'})(tree, {path: '/hub/docs/tools/example.md'});
assert.ok(tree.children[0].value.includes(moduleForDoc('tools/example.md')));
const untouched = {children: []};
remarkToolExperience({siteDir: '/hub'})(untouched, {path: '/hub/docs/learn/example.md'});
assert.deepEqual(untouched.children, [], 'other documents must not import tool data');
// 2026-11-11: merit words in a guide's own prose are refused
// (validate-content.mjs); a provider's quoted words and code are not ours,
// and "real" is a merit word only as praise of an offer.
assert.deepEqual(meritWordsInGuide('---\ntitle: x\n---\nIt is genuinely free.\nIt has a real free tier.\nOne honest note.').map((hit) => hit.word.toLowerCase()), ['genuinely', 'a real free', 'honest']);
// Review round 1: "a real standing free route" (promptfoo) passed the narrow
// pattern; "a genuine $0 route" and "the honest first stop" too. A kept
// heading anchor is an address, not prose.
assert.deepEqual(meritWordsInGuide('It is still a real standing free route.\nA key gives a genuine $0 route.\nThe honest first stop.\nA real way to try it.').map((hit) => hit.word.toLowerCase()), ['a real standing free', 'genuine', 'honest', 'a real way']);
assert.deepEqual(meritWordsInGuide('### Two questions \\{#cannot-honestly-rank\\}'), [], 'a kept anchor is not prose');
assert.deepEqual(meritWordsInGuide('Tested on real repositories in real time.\nThe page says "an honest price".\n```\ngenuinely\n```'), [], 'quotes, code and plain uses of "real" pass');
// 2026-11-11: the tabs are cut by question. Each guide H2 is slotted into a
// tab by its heading; the lead and an unknown heading stay in Overview.
assert.equal(slotForHeading('How to access it'), 'start');
assert.equal(slotForHeading('Lower-risk starter configuration'), 'start');
assert.equal(slotForHeading('Free and affordable access'), 'access');
assert.equal(slotForHeading('Learn it'), 'learn');
assert.equal(slotForHeading('Related'), 'compare');
assert.equal(slotForHeading('Good to know'), 'overview');
assert.equal(slotForHeading('A heading nobody has written yet'), 'overview', 'an unknown heading stays in Overview, never vanishes');
{
  const h2 = (text, id) => ({type: 'heading', depth: 2, children: [{type: 'text', value: text}], data: {hProperties: {id}}});
  const p = (text) => ({type: 'paragraph', children: [{type: 'text', value: text}]});
  const esm = {type: 'mdxjsEsm', value: 'import X from "x";'};
  const guide = {children: [esm, p('Lead.'), h2("Why it's here", 'why-its-here'), p('Why.'), h2('How to access it', 'how-to-access-it'), p('Steps.'),
    h2('Free and affordable access', 'free-and-affordable-access'), p('Free.'), h2('Good to know', 'good-to-know'), p('Know.'), h2('Related', 'related'), p('Links.')]};
  wrapGuideSlots(guide);
  const exported = guide.children[0];
  assert.equal(exported.type, 'mdxjsEsm');
  assert.ok(exported.value.startsWith('export const toolGuideSlots = '));
  assert.deepEqual(JSON.parse(exported.value.replace('export const toolGuideSlots = ', '').replace(/;$/, '')), {
    slots: ['overview', 'start', 'access', 'compare'],
    headings: [{id: 'why-its-here', slot: 'overview'}, {id: 'how-to-access-it', slot: 'start'}, {id: 'free-and-affordable-access', slot: 'access'}, {id: 'good-to-know', slot: 'overview'}, {id: 'related', slot: 'compare'}],
  });
  assert.equal(exported.data.estree.body[0].declaration.declarations[0].init.type, 'ObjectExpression', 'the export carries its estree');
  assert.equal(guide.children[1], esm, 'imports stay at the top level');
  const slots = guide.children.slice(2).map((node) => [node.name, node.attributes[0].value, node.children.length]);
  assert.deepEqual(slots, [['GuideSlot', 'overview', 3], ['GuideSlot', 'start', 2], ['GuideSlot', 'access', 2], ['GuideSlot', 'overview', 2], ['GuideSlot', 'compare', 2]], 'the lead travels with Overview; each section with its heading');
  const indexTree = {children: [h2('Short answer', 'short-answer')]};
  remarkToolExperience({siteDir: '/hub'})(indexTree, {path: '/hub/docs/tools/editors/index.md'});
  assert.ok(!indexTree.children.some((node) => node.name === 'GuideSlot'), 'a category index is not cut into tabs');
}
// Every heading in the guides today: one that names a cost, a price, a plan
// or free access is not left in Overview, and one about learning is under
// Learn — so a renamed heading cannot quietly answer a question in the
// wrong tab. (Census of the 62 guides' 30 heading orders: the tools NOTES.)
{
  const ALLOWED_OVERVIEW = new Set([
    // About what a free plan can do, not how to get it.
    'Compute and capability boundary', 'Capability and compute boundary',
    'What it does—and does not include',
    // Mostly row-level security and data terms; billing is one bullet.
    'Security, privacy and billing boundaries',
    // Why the page exists: the overview's question.
    'Why a paid reference is included',
  ]);
  const walk = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
  for (const file of walk('docs/tools').filter((name) => name.endsWith('.md') && !name.endsWith('index.md'))) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/^cost:/m.test(text)) continue;
    const body = text.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '');
    for (const [, heading] of body.matchAll(/^## (.+)$/gm)) {
      const slot = slotForHeading(heading);
      if (/\b(free|cost|price|prices|plan|plans|paid|payment|billing)\b/i.test(heading) && slot === 'overview' && !ALLOWED_OVERVIEW.has(heading)) assert.fail(`${file}: "${heading}" is about cost or access but stays in Overview — add it to plugins/lib/tool-guide-slots.js`);
      if (/^learn/i.test(heading) && slot !== 'learn') assert.fail(`${file}: "${heading}" is about learning but is slotted under ${slot}`);
    }
  }
}
// A guide that links nobody borrows its area's reviewed picks; the page must
// say whose picks they are rather than "people who explain" this product.
const peopleNodes = {...nodes, 'person:ada': {id: 'person:ada', label: 'Ada', kind: 'person', href: '/people#person-ada'},
  'topic:coding': {id: 'topic:coding', label: 'Coding with AI', kind: 'topic', href: '/docs/topics/coding'}};
const withPeople = {...nodes.tool, topic: 'coding', card: {...nodes.tool.card, people: ['person:ada']}};
assert.equal(projectToolExperience(withPeople, peopleNodes, source).peopleArea, 'Coding with AI', 'borrowed area picks name their area');
assert.equal(projectToolExperience(withPeople, peopleNodes, () => `${source()}\n\nAsk [Ada](/people#person-ada).`).peopleArea, undefined, 'people the guide links itself need no area');
// Round 3 review (fixes 1 and 8): the "Who can apply" line is the record's
// first sentence plus the first later sentence that states an age or an
// exclusive limit, verbatim and in order; abbreviations end no sentence.
{
  const pack = 'Verify your student status with GitHub Education using an academic email address (school ID, or an enrollment verification letter). You must be at least 13 and enrolled in a degree- or diploma-granting program. Verification is free.';
  assert.deepEqual(splitEligibility(pack), {
    head: 'Verify your student status with GitHub Education using an academic email address (school ID, or an enrollment verification letter). You must be at least 13 and enrolled in a degree- or diploma-granting program.',
    rest: 'Verification is free.', more: true}, 'an age limit in the second sentence is lifted into view');
  const teachers = 'Educators in US K-12 schools. Teachers verify with a school email. Not for students.';
  assert.deepEqual(splitEligibility(teachers), {head: 'Educators in US K-12 schools. … Not for students.', rest: 'Teachers verify with a school email.', more: false}, 'a skipped sentence is marked, and the line does not claim more follows');
  assert.deepEqual(splitEligibility('Verified U.S. K-12 teachers and school staff. Schools can claim a domain.'), {head: 'Verified U.S. K-12 teachers and school staff.', rest: 'Schools can claim a domain.', more: true}, '"U.S." ends no sentence');
  assert.deepEqual(eligibilitySentences('Know a language, e.g. Python. Staff of Acme Inc. Applicants may not apply.'), ['Know a language, e.g. Python.', 'Staff of Acme Inc. Applicants may not apply.'], '"e.g." and "Inc." end no sentence');
  assert.deepEqual(splitEligibility('Age 18+ in a supported region.'), {head: 'Age 18+ in a supported region.', rest: '', more: false}, 'a one-sentence record is shown whole');
  assert.ok(inRecordOrder('A b. … C d.', 'A b. X y. C d.') && !inRecordOrder('C d. … A b.', 'A b. X y. C d.'), 'the order check reads the record');
}
// 2026-10-26 (the repository-style tool page): "Try it" shows the guided
// task's own steps, read from its page — numbered step headings with the ids
// the page gives them, or a bold-led numbered list with the prompts it quotes.
{
  const headed = '---\ntitle: T\n---\n\n## What you need\n\n## 1. Meet the code\n\n```md\n## 2. Not a heading\n```\n\n## 2. Plan one small change\n\n## 3. Verify {#check-it}\n\n## What you learned\n';
  assert.deepEqual(taskSteps(headed), [
    {label: 'Meet the code', anchor: '1-meet-the-code'},
    {label: 'Plan one small change', anchor: '2-plan-one-small-change'},
    {label: 'Verify', anchor: 'check-it'},
  ], 'numbered step headings, in order, with the page\'s own ids; fenced examples are not steps');
  const listed = '## Try these, in order\n\n1. **Ask it to explain something.** "Explain what happens when I type a web\n   address and press enter."\n2. **Ask it to build something.** "Write one complete HTML file."\n3. **Record one check.** Before pressing the button, write a prediction.\n\n## If you cannot register\n\n1. **Check a door.** Text.\n2. **Or the worked one.** Text.\n3. **More practice.** Text.\n';
  assert.deepEqual(taskSteps(listed), [
    {label: 'Ask it to explain something', anchor: 'try-these-in-order', quote: 'Explain what happens when I type a web address and press enter.'},
    {label: 'Ask it to build something', anchor: 'try-these-in-order', quote: 'Write one complete HTML file.'},
    {label: 'Record one check', anchor: 'try-these-in-order'},
  ], 'the first bold-led list only, with the prompts it quotes verbatim');
  assert.deepEqual(taskSteps('## 1. One\n\n## 2. Two\n'), [], 'fewer than three steps give no preview');
  assert.deepEqual(catalogueFacts({cost: 'free', access: {account: 'none', region: 'Anywhere'}, deployment: 'local', inferenceLocation: 'n/a', level: 'newcomer', recommendedFor: 'X',
    adoption: {signal: 'github-stars', value: 5, evidence: {url: 'https://example.com', checked: '2026-08-01'}}}),
  {cost: 'free', account: 'none', region: 'Anywhere', deployment: 'local', level: 'newcomer', goodFor: 'X', adoption: {signal: 'github-stars', value: 5, url: 'https://example.com', checked: '2026-08-01'}},
  'catalogue facts are copied; "n/a" is not a place');
  assert.equal(catalogueFacts({adoption: {signal: 'github-stars', value: 5}}).adoption, undefined, 'no adoption figure without its evidence');
}
// 2026-10-26 refinement, rule stated 2026-11-11 (DESIGN.md §4.3). People who
// cover a tool are introduced by name, role and language, by one rule: its
// makers, then suggested starting points and Featured people (one per
// language first, newest dated evidence first), then one per language by
// newest dated evidence, quiet people skipped; at most five, every
// field copied from people.json — never a ranking.
{
  const dated = (day) => [{shows: `Post dated ${day} on the blog.`, url: 'https://example.org/a'}];
  const person = (id, name, languages, day, extra = {}) => ({id, name, role: `Role of ${name}`, languages, covers: ['tool'], evidence: day ? dated(day) : [], ...extra});
  const roster = [
    person('zed', 'Zed', ['en'], '2026-09-01', {avatar: '/a/z.jpg'}),
    person('ana', 'Ana', ['en'], '2026-10-01'),
    person('bo', 'Bo', ['ja'], '2026-06-01'),
    person('cy', 'Cy', ['es', 'en'], '2026-08-01'),
    person('di', 'Di', ['ja'], '2026-07-01'),
    person('ed', 'Ed', ['fa'], '2024-01-01'),
    person('fu', 'Fu', ['ko'], 'October 2, 2026'),
    person('gu', 'Gu', ['ta'], ''),
    person('ha', 'Ha', ['en'], '2025-01-01', {startFor: ['ai-agents'], startWhy: 'x'}),
  ];
  const maker = person('mo', 'Mo', ['en'], '2023-01-01', {works: ['tool'], covers: []});
  const shown = introducePeople(roster, {makers: [maker]});
  assert.deepEqual(
    shown.map((row) => row.id),
    ['mo', 'ha', 'fu', 'cy', 'di'],
    'makers, then the editors\' choices, then one per language not yet shown, by newest dated work',
  );
  const editors = roster.map((one) => ({...one, landmark: 'x'}));
  assert.equal(
    introducePeople(editors).filter((row) => !row.languages.includes('en')).length >= 2,
    true,
    'the editors\' choices leave two places to widen the languages',
  );
  // The editors' choices are not taken in name order (an A–B slice): one per
  // first language, the newest dated work first; a quiet choice comes last.
  const picks = [
    person('aa', 'Aa', ['en'], '2026-01-05', {landmark: 'x'}),
    person('ab', 'Ab', ['en'], '2026-02-01', {startFor: ['ai-agents'], startWhy: 'x'}),
    person('ac', 'Ac', ['en'], '2023-02-01', {landmark: 'x'}),
    person('wu', 'Wu', ['zh'], '2026-09-20', {landmark: 'x'}),
    person('xi', 'Xi', ['en'], '2026-10-10', {startFor: ['ai-agents'], startWhy: 'x'}),
    person('yo', 'Yo', ['es'], '2026-08-15', {landmark: 'x'}),
  ];
  assert.deepEqual(
    introducePeople([...picks, ...roster]).slice(0, 3).map((row) => row.id),
    ['xi', 'wu', 'yo'],
    'editors\' choices: one per language, newest dated work first, not the start of the alphabet',
  );
  assert.deepEqual(
    introducePeople(picks.filter((one) => one.languages[0] === 'en'), {limit: 6}).map((row) => row.id),
    ['xi', 'ab', 'aa', 'ac'],
    'one language: newest first, and a quiet editor\'s choice after the active ones',
  );
  const recent = introducePeople(roster, {limit: 9}).map((row) => row.id);
  assert.ok(!recent.includes('ed'), 'quiet for a year: skipped');
  assert.ok(!recent.includes('gu'), 'no dated work: skipped');
  const ids = shown.map((row) => row.id);
  assert.ok(ids.includes('di') && !ids.includes('bo'), 'one per language: the newest of the two Japanese');
  assert.deepEqual(shown[3], {id: 'cy', name: 'Cy', role: 'Role of Cy', languages: ['es', 'en'], href: '/people#person-cy'}, 'fields verbatim; no avatar invented');
  assert.equal(introducePeople([roster[0]])[0].avatar, '/a/z.jpg');
  const coverNodes = {...nodes, tool: {...nodes.tool, card: {similar: ['other']}}};
  const covered = projectToolExperience(coverNodes.tool, coverNodes, source, new Set(), new Map(), roster);
  assert.equal(covered.coveredBy.count, 9, 'the count is everyone whose work covers it');
  assert.equal(covered.coveredBy.people.length, 5);
  assert.equal(covered.coveredBy.href, '/people?tool=tool');
}
// Compare's neighbours carry the reason they are there, and the hand-made
// Explore pairs are read in both directions (Cursor pairs itself with
// Copilot, so Copilot's table includes Cursor); a page that merely lists a
// tool among its similar ones does not pull itself in.
{
  const pairNodes = {
    me: {id: 'me', label: 'Me', kind: 'tool', href: '/docs/tools/editors/me', card: {similar: ['kin', 'far']}, related: []},
    kin: {id: 'kin', label: 'Kin', kind: 'tool', href: '/docs/tools/editors/kin', card: {}},
    far: {id: 'far', label: 'Far', kind: 'tool', href: '/docs/tools/other/far', card: {}},
    pair: {id: 'pair', label: 'Pair', kind: 'tool', href: '/docs/tools/editors/pair', card: {curated: ['me']}},
    lister: {id: 'lister', label: 'Lister', kind: 'tool', href: '/docs/tools/editors/lister', card: {similar: ['me']}},
    'topic:coding': {id: 'topic:coding', label: 'Coding with AI', kind: 'topic', href: '/docs/topics/coding'},
  };
  const rows = new Map([['me', {track: 'ide', topics: ['coding']}], ['kin', {track: 'ide', topics: ['coding']}], ['far', {track: 'chat', topics: ['coding']}], ['pair', {track: 'ide-native', topics: ['coding']}]]);
  const projected = projectToolExperience(pairNodes.me, pairNodes, () => '', new Set(), rows);
  assert.deepEqual(projected.tools.map((tool) => tool.id), ['pair', 'kin', 'far'], 'a hand-made pair that names this tool comes first; a mere lister does not');
  assert.deepEqual(projected.tools.map((tool) => tool.why.via), ['explore', 'kind', 'topic']);
  assert.equal(projected.tools[2].why.topic, 'Coding with AI', 'the shared topic is named by its label');
  assert.equal(projected.tools[1].why.track, 'ide');
}
// "Who can use it" (2026-10-27): the limits a reader acts on before opening
// a tool, quoted from its record for the page header — the region when it
// names one, then each access sentence that states an age, or (with no region
// shown) a country or a use limit. Verbatim; a long sentence keeps only its
// matching clauses, with "…" where the record goes on. Nothing for data
// placement, "Global", or a record that says no gate is published.
{
  const chatgpt = toolLimits({
    region: 'OpenAI-supported countries and territories',
    access: 'Open ChatGPT from a supported country. Signed-out web chats remain documented. Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission.',
  });
  assert.deepEqual(chatgpt, [
    {kind: 'region', text: 'OpenAI-supported countries and territories'},
    {kind: 'terms', text: 'Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission.'},
  ], 'the region, then the age sentence; the country sentence is not said twice beside the region');
  assert.deepEqual(toolLimits({region: 'Global; you choose a data location per product', access: 'Create a project on the no-cost Spark plan.'}), [], 'a data location is not a limit on the reader');
  assert.deepEqual(toolLimits({region: 'Automatic or jurisdiction-constrained Cloudflare placement; hints are not exact-location guarantees'}), [], 'placement is not a limit');
  assert.deepEqual(toolLimits({region: 'No complete public country list is published for the no-cost plan; Google account eligibility, capacity and local law can affect access.'}), [], 'a record that says no list is published names no limit');
  assert.deepEqual(toolLimits({access: 'Install on macOS 14+, Windows 10 22H2+, or Linux. It works with 15+ providers.'}), [], 'a version or a provider count is not an age');
  assert.deepEqual(toolLimits({access: 'Download it. Bolt\'s terms require you to be 18 or older and bar use from comprehensively sanctioned countries (checked 2026-10-22).'}),
    [{kind: 'terms', text: 'Bolt\'s terms require you to be 18 or older and bar use from comprehensively sanctioned countries (checked 2026-10-22).'}]);
  assert.deepEqual(toolLimits({access: 'Visit the site and continue from a supported country.'}), [{kind: 'terms', text: 'Visit the site and continue from a supported country.'}], 'with no region, a country sentence is the limit');
  assert.deepEqual(toolLimits({region: 'Provider-supported jurisdictions (personal, non-commercial Hobby use)', access: 'The Hobby plan is free, but is limited to personal, non-commercial use.'}),
    [{kind: 'region', text: 'Provider-supported jurisdictions (personal, non-commercial Hobby use)'}], 'a use limit in the region; its sentence is not repeated');
  const long = 'Replit\'s terms require you to be at least 13, with a parent\'s or guardian\'s permission under 18, but the official pages do not publish exhaustive phone-verification rules or a country list beyond a U.S. sanctions clause, so the live sign-up flow may add checks (checked 2026-10-22).';
  // Refinement (2026-10-27, critique fix 1): with no region shown, an age
  // sentence keeps its country clause too — Replit's "U.S. sanctions clause"
  // was cut while Bolt's shorter "sanctioned countries" sentence kept it.
  assert.deepEqual(toolLimits({access: long}), [{kind: 'terms', text: long}], 'an age sentence keeps its sanctions clause when no region is shown');
  assert.deepEqual(toolLimits({region: 'Provider-supported countries', access: long}), [{kind: 'region', text: 'Provider-supported countries'}, {kind: 'terms', text: 'Replit\'s terms require you to be at least 13, with a parent\'s or guardian\'s permission under 18 …'}], 'beside a region, a long sentence keeps the age clause and says the record goes on');
  const embargo = 'Cursor\'s terms require users to be at least 18, or the local age of majority if that is higher, and bar use in US-embargoed countries or territories; the free plan has limited agent and Chat requests and no third-party models (checked 2026-10-22).';
  assert.deepEqual(toolLimits({access: embargo}), [{kind: 'terms', text: 'Cursor\'s terms require users to be at least 18, or the local age of majority if that is higher, and bar use in US-embargoed countries or territories …'}], 'an embargo is a country limit, and the cut is a slice of the record');
  // Round 3: trade controls are a place limit too (GitHub Copilot's record).
  const trade = 'GitHub\'s trade-controls page says Copilot may not be sold or exported without authorization to Cuba, Iran, North Korea, Russia, Belarus, or the Crimea/Sevastopol, Donetsk and Luhansk regions of Ukraine, and that this list can change (checked 2026-10-22).';
  assert.deepEqual(toolLimits({access: `Sign in with a personal account. ${trade}`}), [{kind: 'terms', text: trade}], 'a trade-controls sentence names where it may not be used, quoted whole');
  assert.deepEqual(toolLimits({region: 'Provider-supported countries', access: trade}), [{kind: 'region', text: 'Provider-supported countries'}], 'beside a region, the trade-controls sentence is not said twice');
  const middle = 'The editor is free; Pro adds hosted models; the terms say you must be at least 18; billing is monthly and usage beyond the included tokens is charged at list price plus ten percent.';
  assert.equal(toolLimits({access: middle})[0].text, '… the terms say you must be at least 18 …', 'a clause in the middle is cut on both sides, without its semicolon');
  const later = 'You bring your own API key, point it at a free local model to run at no cost, or sign in to a Cline account for its limited-time free models; Cline\'s terms bar minors, "under the age of 18 in most jurisdictions" (checked 2026-10-22).';
  assert.deepEqual(toolLimits({access: later}), [{kind: 'terms', text: '… Cline\'s terms bar minors, "under the age of 18 in most jurisdictions" (checked 2026-10-22).'}], 'a clause after the start is marked as a cut');
  for (const limit of [...chatgpt, ...toolLimits({access: long}), ...toolLimits({access: later}), ...toolLimits({access: embargo}), ...toolLimits({access: middle})]) {
    for (const part of limit.text.replace(/^… /, '').replace(/ …$/, '').split(' … ')) assert.ok(`${long} ${later} ${embargo} ${middle} OpenAI-supported countries and territories Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission.`.includes(part), `"${part}" is quoted verbatim`);
  }
  assert.deepEqual(ageLimits({region: 'OpenAI-supported countries and territories', access: 'Open it from a supported country. Users must be at least 13.'}), ['Users must be at least 13.'], 'the Compare row takes only the terms lines that state an age');
  assert.deepEqual(toolLimits({}), []);
}
// A guide whose own body states an age, an embargo or a sanctions limit that
// its record does not carry (craft refinement, 2026-10-27, critique fix 1):
// the header block quotes only `access`/`access_region`, so on Cursor it read
// as complete while step 2 adds "US-embargoed countries". Every such gap is
// named here with what to do about it, so a new one fails this test and a
// fixed one must be taken off the list. RECORD_EDIT: the docs owner copies the
// guide's sourced, dated sentence into the record (nothing new is claimed).
// NOT_THE_TOOL: the sentence is about something else on the page.
{
  // Round 2 (entries-docs, 2026-10-27): the seven guides' own sentences were
  // copied into their records (v0, Cursor, Devin Desktop, GitHub Copilot, Zed,
  // Hugging Face Spaces, Gemini CLI), so the list is empty. A new entry here is
  // a guide whose limit has not reached its header yet.
  const RECORD_EDIT = {};
  const NOT_THE_TOOL = {
    'kiro:age': 'The Kiro student offer\'s own rule (18+, enrolled), not the editor\'s terms.',
    'vs-code:age': 'Cline\'s terms, under Related; Cline\'s own page shows them.',
  };
  // Refinement (entries-docs critique fix 2): "trade controls" is a place
  // limit too — GitHub Copilot's guide lists the countries GitHub's
  // trade-controls page names, and its header showed only the age. The
  // record now carries that sentence, verbatim; LIMIT_RULE names a gap whose
  // sentence IS in the record but whose words plugins/lib/tool-limits.js does
  // not recognise yet, so the header still leaves it out. That is a rule
  // change for that file's owner, not a record edit, and a fixed rule must
  // take the entry off this list. Round 3 (2026-10-27): COUNTRY_LIMIT now
  // knows "trade controls", so Copilot's header quotes the sentence and the
  // list is empty; from here on the ratchet guards that case.
  const LIMIT_RULE = {};
  const PLACE = /\bembargo|\bsanction|\btrade[- ]controls?\b/i;
  const gaps = new Set();
  const walk = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : /\.mdx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []));
  for (const file of walk(path.resolve('docs/tools'))) {
    const text = fs.readFileSync(file, 'utf8');
    const head = text.match(/^---\n([\s\S]*?)\n---/);
    const front = head ? yaml.load(head[1]) ?? {} : {};
    if (!front.source) continue;
    const body = text.slice(head[0].length).replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '');
    const shown = toolLimits({access: front.access, region: front.access_region});
    const said = shown.map((limit) => limit.text).join(' ');
    const slug = path.basename(file).replace(/\.mdx?$/, '');
    if (AGE_LIMIT.test(body) && !AGE_LIMIT.test(said)) gaps.add(`${slug}:age`);
    if (PLACE.test(body) && !shown.some((limit) => limit.kind === 'region') && !COUNTRY_LIMIT.test(said)) gaps.add(`${slug}:place`);
  }
  for (const gap of gaps) assert.ok(gap in RECORD_EDIT || gap in NOT_THE_TOOL || gap in LIMIT_RULE, `${gap}: the guide states a limit its record does not carry, so "Who can use it" leaves it out — copy the guide's sentence into the record's access`);
  for (const gap of [...Object.keys(RECORD_EDIT), ...Object.keys(NOT_THE_TOOL), ...Object.keys(LIMIT_RULE)]) assert.ok(gaps.has(gap), `${gap}: no longer a gap — take it off the list`);
  for (const gap of Object.keys(LIMIT_RULE)) {
    const [slug] = gap.split(':');
    const file = walk(path.resolve('docs/tools')).find((candidate) => path.basename(candidate).replace(/\.mdx?$/, '') === slug);
    const front = yaml.load(fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/)[1]);
    assert.ok(PLACE.test(`${front.access ?? ''} ${front.access_region ?? ''}`), `${gap}: the record itself carries the guide's sentence (else it is a RECORD_EDIT)`);
  }
}
// Organization pins (2026-10-27): only the editors' picks — a catalogue row of
// the organization's own with a reviewed reason — never "the best-known"
// (an adoption figure, a guide we wrote); none of a kind when the editors
// picked none of it.
{
  const catalogue = new Map([
    ['famous', {id: 'famous', adoption: {value: 1000000}}],
    ['picked-tool', {id: 'picked-tool', recommendedFor: 'Trying it on a phone', level: 'intermediate'}],
    ['picked-new', {id: 'picked-new', recommendedFor: 'A first project', level: 'newcomer', landmarkReviewed: '2026-09-24'}],
    ['picked-paid', {id: 'picked-paid', recommendedFor: 'Teams with a budget', level: 'newcomer'}],
    ['course', {id: 'course', landmark: 'Free and short', recommendedFor: 'Learning the basics'}],
    ['popular-course', {id: 'popular-course', adoption: {value: 5}}],
    ['grant', {id: 'grant', recommendedFor: 'Researchers', level: 'advanced', access: {countries: []}}],
    ['pack', {id: 'pack', recommendedFor: 'Students', level: 'newcomer', access: {countries: [], audience: ['students']}}],
    ['local', {id: 'local', recommendedFor: 'People in one country', level: 'newcomer', access: {countries: ['Kenya']}}],
    ['unpicked', {id: 'unpicked', access: {audience: ['anyone']}}],
  ]);
  const row = (id, name, extra = {}) => ({id, name, href: `/x/${id}`, cost: 'free', ...extra});
  const org = {
    startHere: {slug: 'course-start', permalink: '/docs/learn/start'},
    tools: [{rows: [row('famous', 'Famous'), row('picked-tool', 'Alpha'), row('picked-new', 'Zulu'), row('picked-paid', 'Beta', {cost: 'paid'})]}],
    learn: {groups: [{rows: [row('popular-course', 'Popular'), row('course', 'Course')]}], others: []},
    waysIn: {list: [row('unpicked', 'Open to all', {state: 'open'}), row('grant', 'Grant', {state: 'open'}), row('pack', 'Pack', {state: 'open', cost: 'student'}), row('local', 'Local', {state: 'open'})], closed: []},
  };
  const pins = editorPins(org, catalogue);
  const ids = (rows) => rows.map((row) => row.id);
  // Craft refinement (critique fix 2): every pick that passes the access
  // rules, newcomer level first then by name — an order, nothing dropped by
  // it (four of ten pins had been chosen by the alphabet).
  assert.deepEqual(ids(pins.tools), ['picked-new', 'picked-tool'], 'every pick, never the famous row; not Paid; the newcomer-level pick first');
  assert.equal(pins.tools[0].reason, 'A first project', 'a pin carries the editors\' reason');
  // Round 3 refinement (fix 4): and the day it was reviewed, when the record has one.
  assert.equal(pins.tools[0].reviewed, '2026-09-24', 'a pin carries the day its reason was reviewed');
  assert.equal(pins.tools[1].reviewed, undefined, 'no day recorded, none shipped');
  assert.equal(reviewedDay({landmarkReviewed: '24 Sep'}), null, 'only an ISO day');
  assert.deepEqual(ids(pins.learning), ['course'], 'a picked course, never the popular one');
  assert.deepEqual(ids(pins.waysIn), ['pack', 'grant'], 'open, reachable picks, newcomer level first; never an unpicked program open to all, nor one that lists countries while reachable ones exist');
  const twins = editorPins({...org, tools: [{rows: [row('b', 'Bravo'), row('a', 'Alpha')]}]}, new Map([['a', {recommendedFor: 'One thing', level: 'newcomer'}], ['b', {recommendedFor: 'Another', level: 'newcomer'}]]));
  assert.deepEqual(ids(twins.tools), ['a', 'b'], 'two picks at one level are both shown, by name: the name orders, it does not choose');
  const onlyListed = editorPins({...org, waysIn: {list: [row('local', 'Local', {state: 'open'})], closed: []}}, catalogue);
  assert.deepEqual(ids(onlyListed.waysIn), ['local'], 'with no reachable pick, the open picks are shown with who can apply');
  const none = editorPins({...org, tools: [{rows: [row('famous', 'Famous')]}], learn: {groups: [{rows: [row('popular-course', 'Popular')]}], others: []}, waysIn: {list: [row('unpicked', 'Open to all', {state: 'open'})], closed: []}}, catalogue);
  assert.deepEqual([none.tools, none.learning, none.waysIn], [[], [], []], 'no editor pick, no pin: popularity does not fill the place');
  const toolStart = editorPins({...org, startHere: {slug: 'famous', permalink: '/docs/tools/x/famous'}}, catalogue);
  assert.deepEqual(toolStart.tools, [], 'no Try beside a Start here that is itself a tool');
  assert.deepEqual(ids(editorPins({...org, startHere: {slug: 'picked-new', permalink: '/docs/learn/x'}}, catalogue).tools), ['picked-tool'], 'never the Start here row again');
}
// The Start here card quotes the tool guide's own limits (critique fix 3),
// and "Made by" maps a page to the organization that lists it as its own
// (critique fix 4) — from the real records.
{
  const chatgpt = startLimits(process.cwd(), {permalink: '/docs/tools/chat-assistants/chatgpt'});
  const front = yaml.load(fs.readFileSync('docs/tools/chat-assistants/chatgpt.md', 'utf8').match(/^---\n([\s\S]*?)\n---/)[1]);
  assert.deepEqual(chatgpt.lines, toolLimits({access: front.access, region: front.access_region}), 'the organization page quotes what the tool header quotes');
  assert.equal(chatgpt.href, '/docs/tools/chat-assistants/chatgpt#tool-access');
  assert.equal(chatgpt.regionSource, front.access_region_source, 'the region links its list');
  assert.equal(startLimits(process.cwd(), {permalink: '/docs/opportunities/cloud-compute/aws-free-tier'}), null, 'only a tool guide');
  // GitHub Copilot's record carries its guide's age sentence since round 2
  // (entries-docs), so GitHub's Start here card quotes it too — and, since
  // round 3 (COUNTRY_LIMIT knows "trade controls"), the countries GitHub's
  // trade-controls page names, in the record's words.
  const copilot = startLimits(process.cwd(), {permalink: '/docs/tools/editors/github-copilot'});
  assert.deepEqual(copilot?.lines.map((line) => line.kind), ['terms', 'terms'], 'GitHub\'s Start here card quotes Copilot\'s age and place sentences');
  assert.match(copilot.lines[0].text, /13 or older/, 'the age first, in the record\'s order');
  assert.match(copilot.lines[1].text, /^GitHub's trade-controls page says Copilot may not be sold or exported without authorization to Cuba, Iran, North Korea, Russia, Belarus, or the Crimea\/Sevastopol, Donetsk and Luhansk regions of Ukraine/, 'the trade-controls sentence, whole');
  assert.equal(startLimits(process.cwd(), {permalink: '/docs/tools/editors/vs-code'}), null, 'nothing when its record states no limit');
  const makers = makersByPage([
    {slug: 'acme', name: 'Acme', tools: [{rows: [{id: 't', href: '/docs/tools/x/t'}, {id: 's', href: '/docs/tools/x#shelf-entry-s'}]}], learn: {groups: [], others: [{id: 'o', href: '/docs/learn/other'}]}, waysIn: {list: [], closed: []}, startHere: {permalink: '/docs/opportunities/acme'}},
    {slug: 'beta', name: 'Beta', tools: [{rows: [{id: 't', href: '/docs/tools/x/t'}]}], learn: {groups: [], others: []}, waysIn: {list: [{id: 'w', href: '/docs/opportunities/w'}], closed: []}},
  ]);
  assert.deepEqual(makers.pages, {'/docs/opportunities/acme': 'acme', '/docs/opportunities/w': 'beta'}, 'own pages only: not a shelf anchor, not "from others", not a page two organizations list');
  assert.deepEqual(makers.orgs, {acme: 'Acme', beta: 'Beta'});
}
// Course and opportunity entries (round 2, entries-docs, 2026-10-27): their
// header's "Who and where" block uses the same limit rules as the tool header
// and MOVES each limit sentence out of "How to get it" — every sentence of the
// record printed once, in the record's words.
{
  const pack = {
    access: 'Verify your student status with GitHub Education. You must be at least 13 and enrolled in a degree- or diploma-granting program. Verification is free.',
    region: 'Global (enrolled students)',
    audience: ['students'],
  };
  const who = entryWho({...pack, opportunity: true});
  assert.equal(who.title, 'Who and where', 'an opportunity that names a place: Closing soon\'s label');
  assert.deepEqual(who.rows.map((row) => row.kind), ['who', 'terms', 'where'], 'groups, then the terms sentence, then the place');
  assert.equal(who.rows[0].text, 'Students', 'the Navigator\'s short words for the group');
  assert.equal(who.rows[1].text, 'You must be at least 13 and enrolled in a degree- or diploma-granting program.', 'the record\'s sentence, verbatim');
  assert.equal(who.access, 'Verify your student status with GitHub Education. Verification is free.', 'the moved sentence leaves "How to get it"');
  assert.ok(who.regionShown, 'the region moves too');
  const everyWord = [who.access, ...who.rows.filter((row) => row.kind === 'terms').map((row) => row.text)].join(' ').split(/\s+/).sort();
  assert.deepEqual(everyWord, pack.access.split(/\s+/).sort(), 'no word of the record lost or added');
  const course = entryWho({access: 'Read it free without an account.', region: 'Global', opportunity: false});
  assert.deepEqual([course.title, course.rows, course.regionShown], ['Who can use it', [], false], 'a course with no limit gets no block, and "Global" stays a detail');
  const anyone = entryWho({access: 'Apply online.', audience: ['anyone'], opportunity: true});
  assert.deepEqual(anyone.rows, [{kind: 'who', text: 'Anyone, no status needed'}], '"anyone" only when nothing else is said');
  const beside = entryWho({access: 'Applicants must be 18 or older.', audience: ['anyone'], opportunity: true});
  assert.ok(!beside.rows.some((row) => /anyone/i.test(row.text)), 'never "anyone" beside a sentence (Closing soon\'s rule)');
  const long = `Partners set the cohort dates and ${'the programme rules that each provider publishes on its own page, '.repeat(3)}online; applicants must be at least 18.`;
  const kept = entryWho({access: long, opportunity: true});
  assert.equal(kept.access, long, 'a long sentence stays whole under "How to get it"');
  assert.deepEqual(kept.rows.map((row) => row.text), ['… applicants must be at least 18.'], 'and its limit clause is quoted, with "…"');
  const whole = `You must be at least 18 and ${'meet the programme rules that the provider publishes on its own page '.repeat(4)}in full.`;
  const moved = entryWho({access: whole, opportunity: true});
  assert.deepEqual([moved.access, moved.rows[0]?.text], [null, whole], 'with no clause to cut at, it moves whole, never printed twice');
  // Refinement (critique fix 1): a course's region is a limit whenever it
  // names a place, not only when it says "supported countries" — the seven
  // regional courses whose region sat under the Open button, from their
  // records.
  const coursesDir = path.resolve('docs/learn/courses');
  const regional = ['career-and-regional/digiskills-pk', 'career-and-regional/rakyat-digital-malaysia', 'career-and-regional/thai-mooc', 'career-and-regional/btk-akademi', 'career-and-regional/moeys-khmer-scratch-ai', 'career-and-regional/dp-education-coding-school-sri-lanka', 'career-and-regional/swayam-nptel'];
  for (const id of regional) {
    const fm = yaml.load(/^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(coursesDir, `${id}.md`), 'utf8'))[1]);
    const shown = entryWho({access: fm.access, region: fm.access_region, audience: fm.access_audience, opportunity: false});
    assert.deepEqual(shown.rows.filter((row) => row.kind === 'where').map((row) => row.text), [fm.access_region], `${id}: its region, verbatim, above the Open button`);
    assert.ok(shown.regionShown, `${id}: and not again under "Where"`);
  }
  for (const region of ['Global', 'Worldwide', 'Global; German university platform with German and English courses']) {
    assert.equal(entryWho({region, opportunity: false}).regionShown, false, `"${region}" limits no one: it stays a detail on a course`);
  }
  // "18+" is an age where a verb of being or "aged" puts it; "15+ providers" is not.
  const plus = entryWho({access: 'Browse freely. You must be 18+, know one programming language, and be available on weekdays.', opportunity: true});
  assert.deepEqual(plus.rows.map((row) => row.text), ['You must be 18+, know one programming language, and be available on weekdays.'], '"You must be 18+" moves into the block');
  assert.equal(entryWho({access: 'It connects to 15+ providers. Bring your own key.', opportunity: true}).rows.length, 0, '"15+ providers" is not an age');
}
if (process.argv.includes('--pure')) {
  console.log('Tool experience pure projection passed: explicit learning, course priority, cost boundaries, evidence separation, access eligibility, task steps, catalogue facts, header limits and record gaps, organization pins, Start here limits, page makers and empty-page controls.');
  process.exit(0);
}

const dir = path.resolve('.docusaurus/tool-experiences/default');
assert.ok(fs.existsSync(path.join(dir, 'manifest.json')), 'build first to check actual document modules');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
let guides = 0;
let largest = 0;
for (const entry of manifest) {
  const text = fs.readFileSync(path.join(dir, entry.module), 'utf8');
  const data = JSON.parse(text);
  if (!data) continue;
  guides++;
  const gzip = gzipSync(text).length;
  largest = Math.max(largest, gzip);
  // 6 -> 7 KiB on 2026-10-21: Claude Code, the most connected guide (31
  // courses and guides, 5 offers), measured 6,114 B on main. 7 -> 8 KiB on
  // 2026-10-26 (the repository page): the About rail's catalogue fields, the
  // Compare table's facts for four neighbours, the guided task's steps and
  // the people who cover the tool took Claude Code from 6,525 to 7,711 B and
  // GitHub Copilot from 5,057 to 6,031 B; each is shown on the page. 8 -> 9
  // KiB on 2026-11-01 (the research intake): a French course about Claude
  // Code and four more people who cover it took Claude Code to 8,249 B
  // (learning 41 entries, coveredBy 597 B gzip); the next guide is GitHub
  // Copilot at 6,464 B. Content shown on the page, not markup.
  assert.ok(gzip < 9 * 1024, `${data.label}: per-document data must stay below 9KiB gzip`);
  const htmlFile = [path.join('build', `${data.href}.html`), path.join('build', data.href, 'index.html')].find(fs.existsSync);
  assert.ok(htmlFile, `${data.label}: guide has built HTML`);
  const $ = load(fs.readFileSync(htmlFile, 'utf8'));
  // 2026-10-26: a connected guide is a repository page. One root carries the
  // tool's id; the header names the maker and opens the official page; the
  // tab row comes before the guide; every panel is in the server HTML,
  // stacked, with none hidden before JavaScript runs.
  const widget = $('[data-tool-experience]');
  assert.equal(widget.length, 1, `${data.label}: one repository page`);
  assert.equal(widget.attr('data-tool-experience'), data.id, `${data.label}: server-render the correct tool's connected content`);
  assert.equal(widget.find('[data-tool-header] h1').length, 1, `${data.label}: the title is in the page header`);
  assert.equal(widget.find('[data-tool-header] > h1').length, 1, `${data.label}: the h1 is a direct child of the header (search reads its section from there)`);
  const tabs = widget.find('[data-tool-tabs]');
  assert.equal(tabs.attr('id'), 'tool-experience', `${data.label}: the old "Where next" anchor lands on the tab row`);
  const html = $.html();
  assert.ok(html.indexOf('data-tool-tabs') < html.indexOf('id="tool-guide"'), `${data.label}: the tabs precede the guide`);
  assert.ok(html.indexOf('id="tool-guide"') < html.indexOf('id="tool-learn"') || !data.learning.length, `${data.label}: the guide precedes its connections`);
  assert.equal(widget.find('[data-tool-panel][hidden]').length, 0, `${data.label}: no panel is hidden in the server HTML`);
  assert.ok(widget.find('#tool-guide').hasClass('theme-doc-markdown') && !widget.find('#tool-guide').hasClass('tool-experience'), `${data.label}: the guide stays indexed Markdown`);
  // 2026-11-11: a panel holds the guide's sections for its question (indexed
  // Markdown) and the generated records (search-ignored), or only records.
  const SLOT_PANEL = {overview: 'tool-guide', start: 'tool-try', learn: 'tool-learn', access: 'tool-access', compare: 'tool-related'};
  for (const id of ['tool-try', 'tool-learn', 'tool-access', 'tool-related']) {
    const panel = widget.find(`#${id}`);
    if (!panel.length) continue;
    const guidePart = panel.children('[data-tool-guide-part]');
    if (guidePart.length) {
      assert.ok(!panel.hasClass('tool-experience') && guidePart.hasClass('theme-doc-markdown'), `${data.label}: #${id}'s guide sections stay indexed Markdown`);
      for (const child of panel.children().toArray()) if (!$(child).is('[data-tool-guide-part]')) assert.ok($(child).hasClass('tool-experience'), `${data.label}: #${id}'s records keep the search-ignore class`);
    } else assert.ok(panel.hasClass('tool-experience'), `${data.label}: #${id} keeps the search-ignore class`);
  }
  // Every guide H2 is in the panel its heading's slot names, once.
  for (const h2 of widget.find('#tool-guide > h2, [data-tool-guide-part] > h2').toArray()) {
    const text = $(h2).clone().children('a.hash-link').remove().end().text().trim();
    const panel = $(h2).closest('[data-tool-panel]').attr('id');
    assert.equal(panel, SLOT_PANEL[slotForHeading(text)], `${data.label}: "${text}" is in the ${slotForHeading(text)} tab`);
    assert.equal(widget.find(`h2[id="${$(h2).attr('id')}"]`).length, 1, `${data.label}: "${text}" is rendered once`);
  }
  // 2026-11-11: About holds only topics and an adoption figure, so a guide
  // with neither has none; the rail (Try it first, Beside it) always.
  const aboutBlock = widget.find('[data-tool-about]');
  assert.ok((!aboutBlock.length || aboutBlock.hasClass('resource-meta')) && widget.find('[data-tool-rail]').hasClass('tool-experience'), `${data.label}: About and the rail keep their search-ignore classes`);
  if (data.tools.length) assert.ok(widget.find('[data-tool-rail] [data-tool-beside] a[href="#tool-related"]').length === 1, `${data.label}: "Beside it" links the comparison`);
  // Refinement (2026-10-26): the deciding facts are a line in the header;
  // the right column comes after the panels in the source (keyboard and
  // reading order), and the guide closes with the ideas and the Handbook.
  assert.ok(widget.find('[data-tool-header] [data-tool-facts]').hasClass('resource-meta'), `${data.label}: the facts line is in the header, search-ignored`);
  assert.ok(html.indexOf('data-tool-facts') < html.indexOf('data-tool-tabs'), `${data.label}: the facts come before the tabs`);
  const lastPanel = Math.max(...['tool-guide', 'tool-try', 'tool-learn', 'tool-access', 'tool-related'].map((id) => html.indexOf(`id="${id}"`)));
  assert.ok(html.indexOf('data-tool-rail') > lastPanel && (!aboutBlock.length || html.indexOf('data-tool-about') > lastPanel), `${data.label}: the rail and About follow the panels in the source`);
  const foot = widget.find('[data-tool-guide-foot]');
  if (foot.length) assert.ok(foot.hasClass('tool-experience') && foot.parents('#tool-guide').length === 1, `${data.label}: the guide's foot is in the guide panel, search-ignored`);
  // 2026-10-27: "Who can use it" — the record's limits in the header,
  // quoted, search-ignored, before the tabs; the full text under Access.
  const front = yaml.load(fs.readFileSync(path.join('docs', entry.relative), 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '') ?? {};
  const limits = toolLimits({access: front.access, region: front.access_region});
  const limitsBlock = widget.find('[data-tool-header] [data-tool-limits]');
  assert.equal(limitsBlock.length, limits.length ? 1 : 0, `${data.label}: a "Who can use it" block exactly when the record states a limit`);
  if (limits.length) {
    // 2026-11-11: the limits are the fact sheet's "Where and age" row.
    assert.equal(limitsBlock.closest('.resource-meta').length, 1, `${data.label}: the limits are search-ignored (the Access tab's record is indexed text)`);
    assert.ok(html.indexOf('data-tool-limits') < html.indexOf('data-tool-tabs'), `${data.label}: the limits come before the tabs`);
    for (const limit of limits) assert.ok(limitsBlock.text().includes(limit.text), `${data.label}: "${limit.text}" is in the header`);
    const record = widget.find('#tool-access [data-tool-access-notes]').text();
    if (front.access) assert.ok(record.includes(String(front.access).replace(/`/g, '')), `${data.label}: the full access sentence is under Access`);
    if (front.access_region) assert.ok(record.includes(front.access_region), `${data.label}: the full region is under Access`);
  }
  if (data.coveredBy) for (const person of data.coveredBy.people) assert.ok(widget.find('[data-tool-people]').text().includes(person.name), `${data.label}: ${person.name} is introduced by name`);
  assert.equal($('h2').filter((_, h) => /^(Full guide|Around |Where next)/.test($(h).text().trim())).length, 0, `${data.label}: no wrapper headings`);
  if (data.peopleArea) for (const person of data.people) assert.equal(widget.find(`a[href$="${person.href}"]`).length, 0, `${data.label}: ${person.label} is an area pick, not someone the guide names`);
  if (data.makers?.length) assert.ok(widget.find('[data-entry-maker]').first().text().includes(data.makers[0].label), `${data.label}: the page names its maker`);
  for (const item of data.learning) {
    assert.ok(widget.find('#tool-learn a').toArray().some((link) => $(link).attr('href')?.endsWith(item.href)), `${data.label}: retain each selected learning destination`);
    if (item.costNote) assert.ok(widget.find('#tool-learn').text().includes(item.costNote), `${data.label}: preserve the resource's access boundary`);
  }
  if (data.id === 'entry:openai-codex') {
    assert.equal(data.learning[0].id, 'entry:openai-academy-get-started-with-codex', 'the existing Codex-specific course must lead the learning preview');
    assert.ok(widget.find('[data-tool-try-first]').text().includes('Get Started with Codex'), 'the course stands beside the guided task, before the long access prose');
  }
  for (const item of data.offers) if (item.statusNote) assert.ok(widget.find(`[data-tool-opportunity="${item.id}"] details`).text().includes(item.statusNote), `${data.label}: ${item.label}'s source note sits in its fold`);
  // Round 3 (2026-10-26): who can apply is in view, never folded.
  for (const item of data.offers) {
    if (!item.eligibility) continue;
    const who = widget.find(`[data-tool-opportunity="${item.id}"] [data-tool-who]`);
    assert.equal(who.length, 1, `${data.label}: ${item.label} says who can apply`);
    assert.equal(who.parents('details[id^="tool-eligibility-"]').length, 0, `${data.label}: ${item.label}'s who can apply is not folded`);
    const shown = who.text().replace(/^Who can apply:\s*/, '').replace(/\s…$/, '').trim();
    assert.ok(shown.startsWith(eligibilitySentences(item.eligibility)[0]), `${data.label}: ${item.label}'s who line starts with its record's first sentence`);
    assert.ok(inRecordOrder(shown, item.eligibility), `${data.label}: ${item.label}'s who line quotes its record, in order`);
    const limit = eligibilitySentences(item.eligibility).slice(1).find((sentence) => LIMIT_SENTENCE.test(sentence));
    if (limit) assert.ok(shown.includes(limit), `${data.label}: ${item.label}'s limit "${limit}" is in view`);
  }
  for (const idea of data.ideas) assert.ok(widget.find('a').toArray().some((link) => $(link).attr('href')?.endsWith(idea.href)), `${data.label}: link the idea ${idea.label}`);
  if (data.first) {
    assert.ok(widget.find('[data-tool-try-first] a').first().attr('href')?.endsWith(data.first.href), `${data.label}: "Try it first" names the task`);
    assert.ok(widget.find('#tool-try [data-tool-first]').text().includes(data.first.label), `${data.label}: the Try it panel links the task by its name`);
    const tryText = widget.find('#tool-try').text();
    assert.ok(tryText.includes(data.first.time) && tryText.includes(data.first.device), `${data.label}: preserve actual activity requirements`);
    if (data.first.status === 'experimental') assert.ok(tryText.includes('Experimental — testing incomplete'));
    for (const step of data.first.steps ?? []) {
      assert.ok(tryText.includes(step.label), `${data.label}: step "${step.label}" is shown`);
      if (step.quote) assert.ok(tryText.includes(step.quote), `${data.label}: the prompt it quotes is shown verbatim`);
    }
  }
  // Compare: the comparable facts, side by side, only where they differ.
  if (data.tools.length) {
    const table = widget.find('[data-tool-compare] table');
    if (table.length) {
      for (const row of table.find('tbody tr').toArray()) {
        const values = $(row).find('td').toArray().map((cell) => $(cell).text().trim());
        assert.ok(new Set(values).size > 1, `${data.label}: compare row "${$(row).find('th').text()}" differs across tools`);
      }
    }
  }
}
assert.ok(guides >= 40, 'the connected experience must cover the important existing tool guides, not a hand-picked demo');
console.log(`Tool experience passed: ${guides} canonical guides, all server-rendered as repository pages (tabs, guide, then the stacked panels); largest document-local data ${largest}B gzip. Scope, eligibility, paid alternatives, activity status and empty-page controls pass.`);
