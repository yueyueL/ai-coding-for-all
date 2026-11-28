// The change interface, end to end, in a throwaway copy of the repository.
//
// scripts/hub.mjs is the one write path people and agents share, so what it
// promises is tested by running it, against the real catalogue, the real
// generators and the real validators — never against a mock of them:
//
//   - one request adds a course and connects it to a tool, corrects a student
//     offer, closes an expired window and retires a programme; the validators
//     pass, and the reverse links appear without being written;
//   - running the same request again changes nothing;
//   - a duplicate (same page, same name, retired id, already proposed) is
//     refused before anything is written;
//   - a stale proposal (wrong `expect`, older evidence) and a blind
//     overwrite are refused;
//   - an unattended agent may not touch Featured, state a fact without a
//     quote, or use old evidence;
//   - a shelf's label and group change the same way, with its key, file and
//     URLs kept, and the plan lists every place that still prints the old
//     label;
//   - rename, move, merge and remove rewrite every reference — page links,
//     works, about, logos, registries — and refuse while a page sentence or a
//     test still names a removed record; people and organizations change the
//     same way;
//   - a request the validators reject, and a crash after writing, both leave
//     every file byte-identical;
//   - `git revert` of an applied change restores the tree, and the restored
//     tree still validates.
//
// Records are chosen from the live data by their shape, not by id, so the
// test keeps working as the catalogue changes. About 40 seconds.
//
//   node scripts/test-change-requests.mjs

import assert from 'node:assert/strict';
import './test-change-request-safety.mjs';
import './test-shelf-update.mjs';
import './test-overview-update.mjs';
import './test-review-coverage.mjs';
import './test-profile-reference-namespace.mjs';
import './test-move-transition.mjs';
import './test-hub-links.mjs';
import './test-hub-source-update.mjs';
import './test-move-opportunity-access.mjs';
import './test-hub-country-update.mjs';
import './test-standing-catalogue-access.mjs';
import './test-explore-section-update.mjs';
import './test-record-restoration.mjs';
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  describe as describeRequest,
  pendingFromBodies,
  plan,
  quoteFound,
  localToday,
  sameValue,
  setFrontMatter,
  similarNames,
  openWorkspace,
  pageText,
} from './lib/change-requests/index.mjs';
import {copyRepository} from './lib/repo-copy.mjs';
import {claimDates} from './lib/claim-dates.mjs';
import './test-tool-intake.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const today = localToday();
let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
};

// ---- pure helpers first: cheap, and they explain the end-to-end failures --

check('a quote survives the markup a page puts around it', () => {
  const text = pageText('<p><strong>Duration</strong>: 1 Hour (self-paced)&nbsp;with concise <em>video</em> lessons.</p>');
  assert.ok(quoteFound(text, 'Duration: 1 Hour (self-paced) with concise video lessons.'));
  assert.ok(quoteFound(text, 'Duration: 1 Hour … video lessons.'), 'an ellipsis stands for omitted words');
  assert.ok(!quoteFound(text, 'Duration: 2 Hours'), 'a different number is not the quote');
  assert.ok(!quoteFound(text, 'video lessons … Duration'), 'the parts must appear in order');
  // A Chinese notice split into <span>s: tag stripping puts spaces between characters.
  const cjk = pageText('<p>基金申报截止时间为：<span>2026</span>年<span>11</span>月<span>11</span>日</p>');
  assert.ok(quoteFound(cjk, '基金申报截止时间为：2026年11月11日'), 'a contiguous Chinese quote survives span splits');
  assert.ok(!quoteFound(cjk, '基金申报截止时间为：2026年12月11日'), 'a different month is still not the quote');
  assert.ok(quoteFound(pageText('<p>Free <b>for</b> students</p>'), 'Free for students'), 'Latin words keep their spaces');
  assert.ok(!quoteFound(pageText('<p>Freefor students</p>'), 'Free for students'), 'and a missing space between Latin words still matters');
  assert.ok(!quoteFound(pageText('<!-- <p>Applications are closed.</p> --><p>Applications are open.</p>'), 'Applications are closed.'), 'hidden template comments cannot confirm a factual quote');
  assert.ok(quoteFound(pageText('<!-- old notice --><p>Applications are open.</p>'), 'Applications are open.'), 'visible source text still confirms');
  // One run of text split across adjacent inline elements (a Google Sites page,
  // 2026-11-19): with every tag read as a space, the date is two numbers.
  const runs = '<li><span>November 2</span><span>9</span><span> (Sunday)</span><span>: Application to join teams closes.</span></li>';
  const closes = 'November 29 (Sunday): Application to join teams closes.';
  assert.ok(!quoteFound(pageText(runs), closes), 'read with spaces, the split date does not match');
  assert.ok(quoteFound(pageText(runs, {joinInline: true}), closes), 'read the way the page shows it, the quote is there');
  assert.ok(!quoteFound(pageText(runs, {joinInline: true}), 'November 28 (Sunday): Application to join teams closes.'), 'a different day is still not the quote');
  assert.ok(quoteFound(pageText('<p>Free <b>for</b> students</p>', {joinInline: true}), 'Free for students'), 'joined text keeps the page\'s own spaces');
  assert.ok(!quoteFound(pageText('<p>Apply by</p><p>30 November</p>', {joinInline: true}), 'Apply by30 November'), 'a paragraph still reads as a break');
  assert.ok(quoteFound(pageText('<p>Apply by<br>30 November</p>', {joinInline: true}), 'Apply by 30 November'), 'and so does a line break');
  assert.ok(quoteFound(pageText('<p><img src="x.png">Apply by 30 November</p>', {joinInline: true}), 'Apply by 30 November'), 'an image is not an inline text element');
  // Linear on a hostile page: 40,000 unclosed "<script" once took 14 s (2026-11-19).
  for (const hostile of ['<script'.repeat(40000), '<!--'.repeat(40000), '<'.repeat(200000), '<span'.repeat(40000), '<style x'.repeat(30000)]) {
    const started = Date.now();
    pageText(hostile);
    pageText(hostile, {joinInline: true});
    assert.ok(Date.now() - started < 2000, `pageText reads ${JSON.stringify(hostile.slice(0, 8))}… in one pass`);
  }
  assert.ok(quoteFound(pageText('<p>Open</p><script>var x = "<p>Closed</p>";</script><p>now</p>'), 'Open now'), 'a script block goes whole');
  assert.ok(!quoteFound(pageText('<style>p:after{content:"Closed"}</style><p>Open</p>'), 'Closed'), 'so does a style block');
  assert.ok(quoteFound(pageText('<p>Open <script>never closed'), 'Open'), 'an unclosed script leaves the page as it is');
});

check('front matter edits touch one line and keep the quoting style', () => {
  const page = '---\ntitle: X\ncost: freemium\nlast_checked: "2026-01-01"\n---\nBody cost: freemium.\n';
  assert.equal(setFrontMatter(page, 'cost', 'paid'), page.replace('cost: freemium\n', 'cost: paid\n'));
  assert.equal(setFrontMatter(page, 'last_checked', '2026-02-02'), page.replace('"2026-01-01"', '"2026-02-02"'));
  assert.ok(setFrontMatter(page, 'cost_note', 'A key is needed.').includes('cost_note: "A key is needed."\nlast_checked'));
  assert.ok(!setFrontMatter(page, 'cost', null).includes('cost: freemium\nlast'), 'null removes the key');
  assert.ok(setFrontMatter(page, 'cost', null).includes('Body cost: freemium.'), 'the body is never touched');
});

check('an open proposal is read back from its pull request body', () => {
  const pending = pendingFromBodies([{where: '#9', body: 'text\n<!-- hub-change-request {"id":"x","tasks":["deadline-passed:a"],"ids":["new-row"],"homepages":["https://www.example.org/course/"]} -->'}]);
  assert.equal(pending.ids.get('new-row'), '#9');
  assert.equal(pending.tasks.get('deadline-passed:a'), '#9');
  assert.equal(pending.homepages.get('example.org/course'), '#9');
});

// ---- a throwaway copy of the repository -------------------------------------

const copy = copyRepository(projectRoot, 'hub-change-requests-');
const {scratch, root, git} = copy;

function treeHash() {
  const hash = crypto.createHash('sha256');
  for (const directory of ['data', 'docs', 'src/data']) {
    const walk = (rel) => {
      for (const entry of fs.readdirSync(path.join(root, rel), {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        const child = path.posix.join(rel, entry.name);
        if (entry.isDirectory()) walk(child);
        else hash.update(child).update(fs.readFileSync(path.join(root, child)));
      }
    };
    walk(directory);
  }
  return hash.digest('hex');
}

function hub(args, env = {}) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), ...args, '--today', today, '--no-hubmatch'], {
    cwd: root, encoding: 'utf8', env: {...process.env, ...env}, maxBuffer: 64 * 1024 * 1024,
  });
  return {status: result.status, out: `${result.stdout}${result.stderr}`};
}

let counter = 0;
function request(operations, {actor = {kind: 'human', name: 'test'}, title = 'Change request under test'} = {}) {
  counter += 1;
  const file = path.join(scratch, `request-${counter}.json`);
  fs.writeFileSync(file, JSON.stringify({version: 1, id: `test-${counter}`, title, actor, operations}, null, 2));
  return file;
}

// ---- choose records by shape ---------------------------------------------------

const ws = openWorkspace(root);
const rows = [...ws.rows.values()];
const registryAfterPages = () => JSON.parse(fs.readFileSync(path.join(root, 'data/retired-ids.json'), 'utf8')).landscape;
const live = (row) => row.item.status !== 'retired' && row.item.lifecycle !== 'retired' && ws.pageOf(row)?.fm.access_status !== 'retired';
const tool = rows.find((row) => live(row) && row.shelf.pillar === 'tools' && row.shelf.key === 'general-assistants' && row.item.kind === 'hub');
const studentOffer = rows.find((row) => live(row) && row.shelf.key === 'student-programmes' && row.item.kind === 'map-only'
  && row.item.facts?.some((fact) => fact.kind === 'benefit') && row.item.costEvidence);
const expiring = rows.find((row) => live(row) && row.shelf.pillar === 'opportunities' && row.item.kind === 'map-only'
  && row.item.lifecycle === 'deadline' && row.item.lifecycleEvidence && row !== studentOffer);
const startShelf = [...new Set(rows.map((row) => row.shelf))].find((shelf) => shelf.pillar === 'opportunities'
  && (shelf.shelf.intents?.groups ?? []).some((group) => (group.starts ?? []).some((id) => ws.rows.get(id)?.item.kind === 'map-only' && !ws.rows.get(id)?.item.landmark)));
const retiring = startShelf && (startShelf.shelf.intents.groups.flatMap((group) => group.starts ?? []))
  .map((id) => ws.rows.get(id)).find((row) => row && row.item.kind === 'map-only' && live(row) && row !== studentOffer && row !== expiring);
const successor = retiring && rows.find((row) => row.shelf === retiring.shelf && live(row) && row !== retiring && row !== studentOffer && row !== expiring && row.item.kind === 'map-only');
const retiredId = [...ws.registry.landscape.keys()][0];
const toolWithLearning = rows.find((row) => live(row) && row.shelf.pillar === 'tools' && rows.some((other) => live(other) && (other.item.about ?? []).includes(row.id)));
for (const [name, value] of Object.entries({tool, studentOffer, expiring, retiring, successor, retiredId, toolWithLearning})) {
  assert.ok(value, `the live data has no ${name} of the shape this test needs — the selector, not the data, needs updating`);
}
const benefit = studentOffer.item.facts.find((fact) => fact.kind === 'benefit');
// A kind the offer has no fact for yet (a row carries at most one per kind).
const freeKind = ['commitment', 'prerequisite', 'deadline', 'application', 'region', 'eligibility']
  .find((kind) => !studentOffer.item.facts.some((fact) => fact.kind === kind));
assert.ok(freeKind, 'the student offer has every fact kind; pick another row');
const courseHome = 'https://courses.example-test-hub.org/working-with-a-chat-assistant';
const evidence = (url, quote = 'The official page states this in so many words.') => ({url, checked: today, quote});
const course = {
  kind: 'map-only',
  id: 'test-hub-chat-assistant-course',
  name: 'Working with a Chat Assistant (Example Test University)',
  homepage: courseHome,
  summary: 'Self-paced course on asking a chat assistant for code explanations and checking what it says.',
  cost: 'free',
  costEvidence: {url: courseHome, checked: today},
  lifecycle: 'open',
  scope: 'course',
  level: 'newcomer',
  topics: ['ai-assisted-coding'],
  about: [tool.id],
  // Its own quote: an unattended agent's add quotes each fact (never written to the row).
  facts: [{kind: 'benefit', value: 'Six short lessons with exercises on reading and checking assistant answers.', url: courseHome, checked: today, quote: 'Six short lessons with exercises.'}],
  track: 'self-paced-courses',
  madeBy: 'university',
};

// ---- 1. one request, five kinds of change, validated ----------------------------

const before = treeHash();
const wave = request([
  {op: 'add', shelf: 'resources/courses-you-can-finish', row: course, evidence: [{url: courseHome, quote: 'Six short lessons with exercises.'}]},
  {op: 'fact', id: studentOffer.id, kind: 'benefit', expect: benefit.value, value: `${benefit.value.replace(/\.$/, '')}; the provider page was re-read for this test.`, evidence: evidence(benefit.url)},
  {op: 'verify', id: studentOffer.id, checked: today, urls: [studentOffer.item.costEvidence.url], quotes: [{url: studentOffer.item.costEvidence.url, quote: 'still says what the record says'}]},
  {op: 'lifecycle', id: expiring.id, to: 'check', expect: {lifecycle: 'deadline'}, note: 'The listed window has closed; the next one is not announced yet.', evidence: evidence(expiring.item.lifecycleEvidence.url)},
  {op: 'lifecycle', id: retiring.id, to: 'retired', replacedBy: successor.id, note: 'The provider has ended this programme and points applicants to its successor.', evidence: evidence(retiring.item.homepage)},
// A person's request: the retired row is a suggested starting point, and an
// unattended agent may not retire a row that carries an editorial choice
// (test-change-request-safety covers that refusal; the agent-proposals
// rehearsal applies an agent's request end to end).
], {actor: {kind: 'human', name: 'test maintainer'}, title: 'Five kinds of change in one request'});

check('the request plans cleanly and lists what it changes', () => {
  const result = hub(['plan', wave]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /\[apply\] 0 add test-hub-chat-assistant-course/);
  assert.match(result.out, new RegExp(`lifecycleDate: "${expiring.item.lifecycleDate}" → \\(removed\\)`));
  assert.equal(treeHash(), before, 'plan writes nothing');
});

check('applying it runs the generators and every validator, and keeps the result', () => {
  const result = hub(['apply', wave]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /^applied: /m);
  for (const name of ['landscape:generate', 'validate:landscape', 'validate:people', 'validate:content', 'validate:governance']) {
    assert.match(result.out, new RegExp(`(?:generate|validate): .*${name}`), `${name} ran`);
  }
});

const afterWave = treeHash();
// What a refused or rolled-back request must leave untouched; moves forward
// when a later section applies a change on purpose.
let baseline = afterWave;
const reopened = openWorkspace(root);

check('the new course is on its shelf, and the tool gains it as "Learn it" without being edited', () => {
  assert.ok(reopened.rows.get(course.id));
  const found = spawnSync(process.execPath, [path.join(root, 'scripts', 'find-landscape.mjs'), tool.id], {cwd: root, encoding: 'utf8'});
  assert.match(found.stdout, new RegExp(`learn ←: [^\\n]*${course.id}`), `the reverse edge is derived (${tool.id}: ${found.stdout}${found.stderr})`);
  assert.equal(JSON.stringify(reopened.rows.get(tool.id).item), JSON.stringify(tool.item), 'the tool row itself was not touched');
});

check('a closed window is check with no date; a retired row keeps its id and leaves the route starts', () => {
  const closed = reopened.rows.get(expiring.id).item;
  assert.equal(closed.lifecycle, 'check');
  assert.equal(closed.lifecycleDate, undefined);
  const gone = reopened.rows.get(retiring.id);
  assert.equal(gone.item.lifecycle, 'retired');
  assert.equal(gone.item.replacedBy, successor.id);
  assert.equal(gone.shelf.key, retiring.shelf.key, 'same shelf, so #shelf-entry-<id> still lands');
  assert.ok(!gone.shelf.shelf.intents.groups.some((group) => (group.starts ?? []).includes(retiring.id)));
  const found = spawnSync(process.execPath, [path.join(root, 'scripts', 'find-landscape.mjs'), retiring.id], {cwd: root, encoding: 'utf8'});
  assert.equal(found.status, 0, 'landscape:find still answers for the retired id');
  assert.match(found.stdout, /state: retired/);
});

check('the same request again changes nothing', () => {
  const result = hub(['apply', wave]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /nothing to do/);
  assert.equal(treeHash(), afterWave);
});

// ---- 2. duplicates are refused before anything is written ----------------------

const refused = (operations, pattern, options) => {
  const result = hub(['apply', request(operations, options)]);
  assert.equal(result.status, 1, result.out);
  assert.match(result.out, pattern);
  assert.match(result.out, /refused: nothing was written/);
  assert.equal(treeHash(), baseline);
};

check('the same page under another id is refused', () => refused(
  [{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: 'test-hub-other-id', name: 'Another Name (Example Test University)'}}],
  /homepage is the same page as 'test-hub-chat-assistant-course'/));

check('the same name under another id is refused', () => refused(
  [{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: 'test-hub-other-id', homepage: `${courseHome}-two`, costEvidence: {url: `${courseHome}-two`, checked: today}}}],
  /names must be unique/));

check('the same id with different content is refused', () => refused(
  [{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, summary: 'A different summary for the same id, which is a duplicate.'}}],
  /already a row on resources\/courses-you-can-finish with different content/));

check('a retired id is never reused', () => refused(
  [{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: retiredId, name: 'Fresh Name (Example Test University)', homepage: `${courseHome}-three`, costEvidence: {url: `${courseHome}-three`, checked: today}}}],
  /retired-ids\.json/));

check('a candidate another open pull request already adds is refused', () => {
  const bodies = path.join(scratch, 'open-prs.json');
  fs.writeFileSync(bodies, JSON.stringify([{number: 41, body: `<!-- hub-change-request {"id":"x","tasks":[],"ids":["test-hub-pending"],"homepages":["${courseHome}-four"]} -->`}]));
  const file = request([{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: 'test-hub-pending', name: 'Pending Course (Example Test University)', homepage: `${courseHome}-four`, costEvidence: {url: `${courseHome}-four`, checked: today}}}]);
  const result = hub(['plan', file, '--pending', bodies]);
  assert.equal(result.status, 1);
  assert.match(result.out, /already proposed in #41/);
  // The same claim from a fork's pull request is ignored: anyone can open one.
  const forks = path.join(scratch, 'open-prs-fork.json');
  fs.writeFileSync(forks, JSON.stringify([{number: 42, isCrossRepository: true, body: `<!-- hub-change-request {"id":"x","tasks":[],"ids":["test-hub-pending"],"homepages":["${courseHome}-four"]} -->`}]));
  assert.doesNotMatch(hub(['plan', file, '--pending', forks]).out, /already proposed/, 'a fork cannot mark a candidate as proposed');
});

check('a renamed offer is surfaced as a similar name, not reported absent', () => {
  const similar = similarNames(reopened, course.name.replace('Working with', 'Working With'), 'some-new-id');
  assert.ok(similar.some((row) => row.id === course.id));
});

// ---- 3. stale proposals and blind overwrites -------------------------------------

const offerNow = reopened.rows.get(studentOffer.id).item;
check('a second fact of a kind the row already has is refused', () => refused(
  [{op: 'fact', id: studentOffer.id, kind: 'benefit', expect: null, value: 'A second benefit sentence for the same row.', evidence: evidence(benefit.url)}],
  /already has a benefit fact — replace it/));

check('a fact whose text changed since the proposal is refused', () => refused(
  [{op: 'fact', id: studentOffer.id, kind: 'benefit', expect: benefit.value, value: 'A third version of the benefit sentence.', evidence: evidence(benefit.url)}],
  /changed since this proposal was written/));

check('replacing a value without naming it is refused', () => refused(
  [{op: 'update', id: studentOffer.id, set: {cost: offerNow.cost === 'free' ? 'student' : 'free'}, evidence: evidence(offerNow.costEvidence.url)}],
  /name it in expect\.cost to replace it \(no blind overwrites\)/));

check('replacing a value with the wrong expect is refused', () => refused(
  [{op: 'update', id: studentOffer.id, set: {cost: 'paid'}, expect: {cost: 'not-what-it-says'}, evidence: evidence(offerNow.costEvidence.url)}],
  /expected "not-what-it-says"/));

check('evidence older than the date already on the record is refused', () => refused(
  [{op: 'update', id: studentOffer.id, set: {cost: 'paid'}, expect: {cost: offerNow.cost}, evidence: {url: offerNow.costEvidence.url, checked: '2020-01-01'}}],
  /a newer check exists/));

// ---- 4. what an unattended agent may not do ------------------------------------------------------

const agent = {actor: {kind: 'agent', name: 'test agent'}};
check('an unattended agent may not make something Featured', () => refused(
  [{op: 'update', id: studentOffer.id, set: {landmark: 'A strong choice for students who need this exact kind of offer.'}, evidence: evidence(offerNow.costEvidence.url)}],
  /an unattended agent may not change landmark/, agent));

check('an unattended agent may not state a fact without quoting the page', () => refused(
  [{op: 'fact', id: studentOffer.id, kind: 'region', expect: null, value: 'Open in every country the provider serves today.', evidence: {url: benefit.url, checked: today}}],
  /evidence\.quote is required from an unattended agent/, agent));

check('an unattended agent may not use evidence older than two weeks', () => refused(
  [{op: 'verify', id: studentOffer.id, checked: '2020-01-01', urls: [offerNow.costEvidence.url], quotes: [{url: offerNow.costEvidence.url, quote: 'some words from the page'}]}],
  /more than 14 days old/, agent));

check('retiring a tool that resources are still about is refused until they are repointed', () => refused(
  [{op: 'lifecycle', id: toolWithLearning.id, to: 'retired', note: 'The provider has discontinued this tool entirely.', evidence: evidence(toolWithLearning.item.homepage ?? 'https://example.org/')}],
  /is still about/));

check('an unfinished skeleton is refused', () => refused(
  [{op: 'verify', id: '<row id>', checked: today, urls: ['<every page you re-read>']}],
  /unfilled placeholder/));

// ---- 4b. hub rows: their facts live in a docs page's front matter ----------------

const hubTool = [...reopened.rows.values()].find((row) => row.item.kind === 'hub' && live(row) && reopened.pageOf(row)?.fm.cost === 'freemium'
  && reopened.pageOf(row)?.fm.cost_source && (reopened.pageOf(row)?.fm.tags ?? []).includes('freemium'));
assert.ok(hubTool, 'no freemium hub page with a cost_source to test the front-matter path on');
const hubPage = reopened.pageOf(hubTool);

check('a price change on a hub page edits its front matter and its cost tag together, and no other line', () => {
  const planned = plan({version: 1, id: 'test-hub-price', title: 'Hub page price change', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'update', id: hubTool.id, set: {cost: 'paid'}, expect: {cost: 'freemium'}, evidence: {url: hubPage.fm.cost_source, checked: today}},
  ]}, root, {today});
  assert.ok(planned.ok, planned.errors.join('\n'));
  const file = planned.files.find((f) => f.rel === hubPage.rel);
  const changed = file.after.split('\n').filter((line, i) => line !== file.before.split('\n')[i]);
  assert.deepEqual(changed.map((line) => line.split(':')[0]).sort(), ['cost', 'tags']);
  assert.match(file.after, /^tags: \[.*\bpaid\b.*\]$/m);
  assert.ok(planned.warnings.some((w) => /last_checked is unchanged/.test(w)), 'says the page date did not move');
});

check('last_checked moves only when every page the front matter cites was re-read', () => {
  const planned = plan({version: 1, id: 'test-hub-verify', title: 'Hub page re-verification', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'verify', id: hubTool.id, checked: today, urls: [hubPage.fm.source]},
  ]}, root, {today});
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), /these pages it cites were not/);
});

const hubWindow = [...reopened.rows.values()].find((row) => row.item.kind === 'hub' && live(row) && row.shelf.pillar === 'opportunities'
  && reopened.pageOf(row)?.fm.access_status === 'check' && typeof reopened.pageOf(row)?.fm.access_deadline === 'string'
  && !/^\d{4}-\d{2}-\d{2}/.test(reopened.pageOf(row).fm.access_deadline));
assert.ok(hubWindow, 'no hub opportunity page in check with a "When" line in words to test lifecycle on');

check('a lifecycle on a hub page writes its note as the "When" line, and the same words again change nothing', () => {
  const windowPage = reopened.pageOf(hubWindow);
  const lifecycle = (to, note) => plan({version: 1, id: 'test-hub-lifecycle', title: 'Hub page lifecycle', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'lifecycle', id: hubWindow.id, to, note, evidence: evidence(windowPage.fm.source)},
  ]}, root, {today});
  const note = 'Between rounds: the last round has closed and the next dates are not published yet.';
  const planned = lifecycle('cohort', note);
  assert.ok(planned.ok, planned.errors.join('\n'));
  const after = planned.files.find((f) => f.rel === windowPage.rel).after;
  assert.match(after, /^access_status: cohort$/m);
  assert.ok(after.includes(`access_deadline: ${JSON.stringify(note)}`), `the note is the page's "When" line:\n${after.slice(0, 1500)}`);
  const same = lifecycle('check', windowPage.fm.access_deadline);
  assert.ok(same.ok, same.errors.join('\n'));
  assert.equal(same.files.length, 0, 'the status and words it already has are not a change');
});

check('a later operation in the same request reads the hub page as the earlier one left it', () => {
  const windowPage = reopened.pageOf(hubWindow);
  const first = 'Between rounds: the last round has closed and the next dates are not published yet.';
  const second = 'Between rounds: the provider says the next round opens in the spring; no date yet.';
  const planned = plan({version: 1, id: 'test-hub-two-steps', title: 'Hub page edited twice in one request', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'lifecycle', id: hubWindow.id, to: 'cohort', note: first, evidence: evidence(windowPage.fm.source)},
    {op: 'update', id: hubWindow.id, set: {access_deadline: second}, expect: {access_deadline: first}, evidence: {url: windowPage.fm.source, checked: today}},
  ]}, root, {today});
  assert.ok(planned.ok, `the update's expect is the value the lifecycle wrote:\n${planned.errors.join('\n')}`);
  assert.ok(planned.files.find((f) => f.rel === windowPage.rel).after.includes(`access_deadline: ${JSON.stringify(second)}`));
});

check('a lifecycle drops a UTC instant that is not on its deadline day, and keeps one that is', () => {
  // NLnet's page kept access_deadline_utc "2026-11-03T11:00:00Z" beside
  // access_deadline 2027-01-03, and re-applying that date changed nothing
  // (2026-11-28). The page is set up in memory; nothing is written.
  const day = (offset) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  const next = day(40);
  const lifecycleFrom = (front, date) => {
    const scratchWs = openWorkspace(root);
    const page = scratchWs.pageOf(scratchWs.rows.get(hubWindow.id));
    let text = scratchWs.pageText(page);
    for (const [key, value] of Object.entries(front)) text = setFrontMatter(text, key, value);
    scratchWs.setPageText(page, text);
    const planned = plan({version: 1, id: 'test-hub-utc', title: 'Hub page deadline instant', actor: {kind: 'human', name: 'test'}, operations: [
      {op: 'lifecycle', id: hubWindow.id, to: 'deadline', date, note: 'The call page lists the next deadline for proposals.', evidence: evidence(page.fm.source)},
    ]}, root, {today, workspace: scratchWs});
    assert.ok(planned.ok, planned.errors.join('\n'));
    const after = planned.files.find((f) => f.rel === page.rel)?.after ?? '';
    return {status: planned.outcomes[0].status, after, fields: planned.outcomes[0].changes.map((change) => change.field)};
  };
  const stale = `${day(-25)}T11:00:00Z`;
  const moved = lifecycleFrom({access_status: 'deadline', access_deadline: day(20), access_deadline_utc: stale}, next);
  assert.equal(moved.status, 'apply');
  assert.match(moved.after, new RegExp(`^access_deadline: "?${next}"?$`, 'm'));
  assert.doesNotMatch(moved.after, /^access_deadline_utc:/m, 'a new date drops the old round\'s instant');
  const same = lifecycleFrom({access_status: 'deadline', access_deadline: next, access_deadline_utc: stale}, next);
  assert.equal(same.status, 'apply', 'the date is already right, but the instant beside it is not: not "already"');
  assert.doesNotMatch(same.after, /^access_deadline_utc:/m);
  assert.ok(same.fields.includes('front matter access_deadline_utc'), 'the plan lists the removal');
  // 23:59 Pacific on the deadline day is the next day in UTC, and still that deadline.
  const pacific = `${day(41)}T06:59:00Z`;
  const kept = lifecycleFrom({access_status: 'deadline', access_deadline: next, access_deadline_utc: pacific}, next);
  assert.equal(kept.status, 'already');
  assert.match(kept.after, new RegExp(`^access_deadline_utc: "?${pacific}"?$`, 'm'));
  const opened = lifecycleFrom({access_status: 'check', access_deadline: 'Between rounds: the next call is not announced yet.', access_deadline_utc: `${next}T11:00:00Z`}, next);
  assert.equal(opened.status, 'apply');
  assert.match(opened.after, new RegExp(`^access_deadline_utc: "?${next}T11:00:00Z"?$`, 'm'), 'an instant on the new deadline day stays');
});

check('a row reopened to open drops its lifecycleEvidence, which only backs a non-open claim', () => {
  const closed = [...reopened.rows.values()].find((row) => row.item.kind === 'map-only' && live(row) && row.item.lifecycle === 'check' && row.item.lifecycleEvidence);
  assert.ok(closed, 'no map-only row in check with lifecycleEvidence to reopen');
  const planned = plan({version: 1, id: 'test-reopen', title: 'Reopen a row that was in check', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'lifecycle', id: closed.id, to: 'open', evidence: evidence(closed.item.lifecycleEvidence.url)},
  ]}, root, {today});
  assert.ok(planned.ok, planned.errors.join('\n'));
  const after = JSON.parse(planned.files.find((f) => f.rel === closed.shelf.rel).after);
  const item = after.items.find((it) => it.id === closed.id);
  assert.equal(item.lifecycle, 'open');
  assert.equal(item.lifecycleEvidence, undefined, 'validate-landscape refuses lifecycleEvidence on an open row');
});

check('a works edge is connected to, and disconnected from, an existing person', () => {
  const people = JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people;
  const author = people.find((p) => (p.works ?? []).length > 0);
  const other = rows.find((row) => live(row) && row.item.kind === 'map-only' && !(author.works ?? []).includes(row.id));
  const connect = plan({version: 1, id: 'test-works-connect', title: 'Credit a person with a row', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'connect', relation: 'works', person: author.id, row: other.id},
  ]}, root, {today});
  assert.ok(connect.ok, `connect works reaches the row handler:\n${connect.errors.join('\n')}`);
  assert.ok(JSON.parse(connect.files.find((f) => f.rel === 'data/people.json').after).people.find((p) => p.id === author.id).works.includes(other.id));
  const disconnect = plan({version: 1, id: 'test-works-disconnect', title: 'Uncredit a person from a row', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'disconnect', relation: 'works', person: author.id, row: author.works[0], reason: 'The row\'s own source no longer credits this person.'},
  ]}, root, {today});
  assert.ok(disconnect.ok, disconnect.errors.join('\n'));
});

check('a rename that keeps the id moves no logo file', () => {
  const logos = JSON.parse(fs.readFileSync(path.join(root, 'data/logos-manifest.json'), 'utf8')).items;
  const withLogo = rows.find((row) => live(row) && row.item.kind === 'map-only' && logos.some((item) => item.slug === row.id));
  const planned = plan({version: 1, id: 'test-rename-name-only', title: 'Retitle a row that has a logo', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'rename', id: withLogo.id, name: `${withLogo.item.name} Family`, formerName: false, reason: 'A family title that does not go stale with each release.'},
  ]}, root, {today});
  assert.ok(planned.ok, planned.errors.join('\n'));
  assert.deepEqual(planned.binary ?? [], [], 'the logo stays where it is');
});

check('a row\'s other names in search follow a new id, and a removal leaves them for a person', () => {
  // The file names no row today (the first group was withdrawn on
  // 2026-11-12), so the check gives one a group for its own run and puts the
  // file back as it was.
  const aliasPath = path.join(root, 'data/search-aliases.json');
  const original = fs.readFileSync(aliasPath, 'utf8');
  // A row nothing else in the repository names, so the rename has only this
  // file to rewrite (the row the withdrawn group named, Qoder CN). Joined, so
  // this line does not name it either.
  const id = ['qoder', 'cn'].join('-');
  const row = rows.find((candidate) => candidate.id === id);
  assert.ok(row && live(row), `${id} is a live map-only row; choose another if it moved`);
  fs.writeFileSync(aliasPath, `${JSON.stringify({...JSON.parse(original), rows: [{note: 'test', ids: {[id]: ['另一个名字']}}]}, null, 2)}\n`);
  try {
    const renamed = plan({version: 1, id: 'test-rename-search-names', title: 'A row with search names takes a new id', actor: {kind: 'human', name: 'test'}, operations: [
      {op: 'rename', id, to: `${id}-renamed`, name: `${row.item.name} Renamed`, reason: 'Test: the product took a new name and a new id.'},
    ]}, root, {today});
    const aliasFile = renamed.files?.find((f) => f.rel === 'data/search-aliases.json');
    assert.ok(aliasFile, `the rename rewrites data/search-aliases.json:\n${(renamed.errors ?? []).join('\n')}`);
    const after = JSON.parse(aliasFile.after).rows.flatMap((group) => Object.keys(group.ids));
    assert.ok(after.includes(`${id}-renamed`) && !after.includes(id), 'the names moved to the new id');
    const removed = plan({version: 1, id: 'test-remove-search-names', title: 'Remove a row with search names', actor: {kind: 'human', name: 'test'}, operations: [
      {op: 'remove', id, reason: 'Test: the product is gone.'},
    ]}, root, {today});
    assert.ok(!removed.ok);
    assert.match(removed.errors.join('\n'), /gives '.+' the search names/);
  } finally {
    fs.writeFileSync(aliasPath, original);
  }
});

check('a JSON file a request only reads keeps its own formatting', () => {
  const workspace = openWorkspace(root);
  workspace.json('data/navigator-picks.json');
  workspace.json('data/retired-ids.json');
  assert.deepEqual(workspace.files().map((f) => f.rel), [], 'reading is not a change, whatever the file\'s formatting');
});

check('an added row with two facts of one kind is refused at plan, not at apply', () => {
  const planned = plan({version: 1, id: 'test-two-facts', title: 'Row with a repeated fact kind', actor: {kind: 'human', name: 'test'}, operations: [
    {op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: 'test-two-facts-course', name: 'Two Facts Course (Example Test University)', homepage: 'https://courses.example-test-hub.org/two-facts',
      facts: [...course.facts, {...course.facts[0], value: 'A second benefit sentence that should have been joined to the first.'}]},
    evidence: [{url: courseHome, quote: 'Six short lessons with exercises.'}]},
  ]}, root, {today});
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), /repeats kind 'benefit'/);
});

// ---- 4b'. what the validators would refuse, said at plan for every operation ---
//
// On 2026-11-11, 52 of 366 requests planned cleanly and were rolled back by
// apply: an update left a summary, a Featured reason, a costNote or a region
// outside validate-landscape's limits, or a verify dated a hub page past the
// dated claims in its prose. plan checked those rules for `add` only.

const ruled = [...reopened.rows.values()].filter(live);
const ruleRequest = (id, operations) => plan({version: 1, id, title: 'A rule said at plan, not at apply', actor: {kind: 'human', name: 'test'}, operations}, root, {today});
const sentenceOf = (length) => `${'A sentence long enough to break the limit it is measured against'.padEnd(length - 1, ' and more').slice(0, length - 1)}.`;
const citedSources = (fm) => ['source', 'cost_source', 'access_region_source', 'access_account_source', 'access_deadline_source'].map((key) => fm[key]).filter(Boolean);
const summaryRow = ruled.find((row) => row.item.kind === 'map-only' && typeof row.item.summary === 'string');
const notedRow = ruled.find((row) => row.item.kind === 'map-only' && row.item.costNote && ['unknown', 'free'].includes(row.item.cost) && row.item.costEvidence?.checked <= today);
const freeRow = ruled.find((row) => row.item.kind === 'map-only' && row.item.cost === 'free' && !row.item.costNote && row.item.costEvidence?.checked <= today);
const featuredHub = ruled.find((row) => row.item.kind === 'hub' && typeof row.item.landmark === 'string' && reopened.pageOf(row)?.fm.source);
const regionRow = ruled.find((row) => row.item.kind === 'map-only' && typeof row.item.access?.region === 'string' && row.item.access.checked <= today);
const openRow = ruled.find((row) => row.item.kind === 'map-only' && row.item.openness === 'open-source' && row.item.links?.repository && !(row.item.linksChecked > today));
const claimsOf = (row) => (row.item.kind === 'hub' && reopened.pageOf(row) ? claimDates(reopened.pageOf(row).source) : null);
const datedHub = ruled.find((row) => claimsOf(row)?.newest && claimsOf(row).newest < today && claimsOf(row).stamp < today);
const undatedHub = ruled.find((row) => claimsOf(row) && claimsOf(row).dates.size === 0 && claimsOf(row).stamp < today);
for (const [name, value] of Object.entries({summaryRow, notedRow, freeRow, featuredHub, regionRow, openRow, datedHub, undatedHub})) {
  assert.ok(value, `the live data has no ${name} of the shape the plan-rule tests need — update the selector`);
}

check('an update that leaves a summary over 160 characters is refused at plan, not at apply', () => {
  const planned = ruleRequest('test-long-summary', [{op: 'update', id: summaryRow.id, set: {summary: sentenceOf(170)}, expect: {summary: summaryRow.item.summary}}]);
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), new RegExp(`operations\\[0\\] update ${summaryRow.id}: summary is 170 characters; it must be 30-160`));
});

check('a costNote left beside a cost that is now paid is refused at plan; unsetting it in the same request is not', () => {
  const evidence = {url: notedRow.item.costEvidence.url, checked: today};
  const paid = ruleRequest('test-paid-note', [{op: 'update', id: notedRow.id, set: {cost: 'paid'}, expect: {cost: notedRow.item.cost}, evidence}]);
  assert.ok(!paid.ok, 'the request names only cost; the costNote it leaves behind is what validate-landscape refuses');
  assert.match(paid.errors.join('\n'), /costNote is only for cost 'unknown' \(what was checked\) or 'free' \(what it costs to run\), not 'paid'/);
  const moved = ruleRequest('test-paid-note-moved', [
    {op: 'update', id: notedRow.id, set: {cost: 'paid'}, expect: {cost: notedRow.item.cost}, evidence},
    {op: 'update', id: notedRow.id, unset: ['costNote'], expect: {costNote: notedRow.item.costNote}, evidence},
  ]);
  assert.ok(moved.ok, `a later operation can clear what an earlier one would break:\n${moved.errors.join('\n')}`);
});

check('a costNote over 140 characters on a free row is refused at plan', () => {
  const planned = ruleRequest('test-free-note', [{op: 'update', id: freeRow.id, set: {costNote: sentenceOf(150)}, evidence: {url: freeRow.item.costEvidence.url, checked: today}}]);
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), /costNote on a free row is 150 characters; keep it to one line \(140\)/);
});

check('a Featured reason outside 40-132 characters is refused at plan, on a hub row too', () => {
  const planned = ruleRequest('test-long-landmark', [{op: 'update', id: featuredHub.id, set: {landmark: sentenceOf(150)}, expect: {landmark: featuredHub.item.landmark},
    evidence: {url: reopened.pageOf(featuredHub).fm.source, checked: today}}]);
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), /landmark is 150 characters; it must be 40-132/);
});

check('an access.region over 240 characters is refused at plan', () => {
  const planned = ruleRequest('test-long-region', [{op: 'update', id: regionRow.id, set: {'access.region': sentenceOf(250)}, expect: {'access.region': regionRow.item.access.region},
    evidence: {url: regionRow.item.access.url, checked: today}}]);
  assert.ok(!planned.ok);
  assert.match(planned.errors.join('\n'), /access\.region is 250 characters; it must be a 3-240 character scope/);
});

check('an open-source row cannot lose its repository link, and an open-source row cannot be added without one', () => {
  const unlinked = ruleRequest('test-open-source-unlinked', [{op: 'update', id: openRow.id, unset: ['links.repository'], expect: {'links.repository': openRow.item.links.repository},
    evidence: {url: openRow.item.homepage, checked: today}}]);
  assert.ok(!unlinked.ok);
  assert.match(unlinked.errors.join('\n'), /openness 'open-source' needs links\.repository — the claim must be checkable/);
  const added = ruleRequest('test-open-source-add', [{op: 'add', shelf: 'resources/courses-you-can-finish', row: {...course, id: 'test-open-course', name: 'Open Course (Example Test University)',
    homepage: 'https://courses.example-test-hub.org/open-course', costEvidence: {url: 'https://courses.example-test-hub.org/open-course', checked: today}, openness: 'open-source', license: 'MIT'},
  evidence: [{url: courseHome, quote: 'Six short lessons with exercises.'}]}]);
  assert.ok(!added.ok);
  assert.match(added.errors.join('\n'), /row\.openness 'open-source' needs links\.repository/);
});

check('a verify that dates a hub page past the dated claims in its prose is refused at plan; a page with none moves', () => {
  const verify = (row) => ruleRequest(`test-claim-dates-${row.id}`, [{op: 'verify', id: row.id, checked: today, urls: citedSources(reopened.pageOf(row).fm)}]);
  const dated = verify(datedHub);
  assert.ok(!dated.ok);
  assert.match(dated.errors.join('\n'), new RegExp(`operations\\[0\\] verify ${datedHub.id}: validate:claim-dates would refuse this — .*last_checked: ${today}, but the newest dated verification claim on the page is ${claimsOf(datedHub).newest}`));
  const undated = verify(undatedHub);
  assert.ok(undated.ok, undated.errors.join('\n'));
  assert.ok(undated.files.some((file) => file.rel === reopened.pageOf(undatedHub).rel));
});

// ---- 4c. structure: rename, move, merge, remove; people; organizations ----------

const reread = openWorkspace(root);
const manifestSlugs = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/logos-manifest.json'), 'utf8')).items.map((item) => item.slug));
const docsText = reread.model.pages.map((page) => page.source).join('\n');
const fixtureText = fs.readdirSync(path.join(root, 'scripts/fixtures')).map((file) => fs.readFileSync(path.join(root, 'scripts/fixtures', file), 'utf8')).join('\n');
// maintenance/sources.json names rows too (record, informs): a rename,
// merge or removal of one is refused until it follows, so the rows it names
// are left out of the picks below, like the rows code names.
const codeText = ['scripts', 'src', 'plugins', 'tests', 'maintenance/sources.json'].map((rel) => {
  const full = path.join(root, rel);
  return fs.statSync(full).isDirectory() ? spawnSync('git', ['-C', root, 'grep', '-h', '-I', '-e', '', '--', rel], {encoding: 'utf8', maxBuffer: 128 * 1024 * 1024}).stdout : fs.readFileSync(full, 'utf8');
}).join('\n');
const peopleDoc = JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people;
const madeBy = new Set(peopleDoc.flatMap((person) => person.works ?? []));
const aboutTargets = new Set([...reread.rows.values()].flatMap((row) => row.item.about ?? []));
const mapOnly = [...reread.rows.values()].filter((row) => row.item.kind === 'map-only' && live(row));
const untested = (id) => !fixtureText.includes(`"${id}"`) && !codeText.includes(`'${id}'`) && !codeText.includes(`"${id}"`) && !codeText.includes(`entry-${id}`);
const linkedAs = (id, kind) => docsText.includes(`#${kind}-entry-${id})`);
// Linked from a sentence, never from a table row (a table row carries the
// record's own facts and dates, which a merge into another record makes false).
const docsLines = docsText.split('\n');
const linkedInProseOnly = (id) => {
  const lines = docsLines.filter((line) => line.includes(`entry-${id})`));
  return lines.length > 0 && lines.every((line) => !line.trimStart().startsWith('|'));
};

const renamed = mapOnly.find((row) => manifestSlugs.has(row.id) && linkedAs(row.id, 'landscape') && (madeBy.has(row.id) || aboutTargets.has(row.id)) && untested(row.id));
const moving = mapOnly.find((row) => linkedAs(row.id, 'shelf') && row.shelf.key === 'guides-cookbooks' && untested(row.id) && row !== renamed);
const mergedAway = mapOnly.find((row) => linkedInProseOnly(row.id) && row.shelf.pillar === 'resources' && untested(row.id) && ![renamed, moving].includes(row) && !madeBy.has(row.id));
const survivor = mergedAway && mapOnly.find((row) => row.shelf === mergedAway.shelf && row !== mergedAway && !(row.item.sharesDomainWith ?? []).length);
const removable = mapOnly.find((row) => !linkedAs(row.id, 'landscape') && !linkedAs(row.id, 'shelf') && !madeBy.has(row.id) && !aboutTargets.has(row.id) && untested(row.id) && manifestSlugs.has(row.id) && row.shelf.pillar === 'tools');
const linkedRemoval = mapOnly.find((row) => linkedAs(row.id, 'landscape') && untested(row.id) && ![renamed, moving, mergedAway, survivor, removable].includes(row));
const pinnedInCode = mapOnly.find((row) => codeText.includes(`'${row.id}'`) && row.id.length > 6);
const officialDocsTrack = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source/resources/official-docs.json'), 'utf8')).items.map((item) => item.track).find(Boolean);
const person = peopleDoc.find((p) => p.role && !(p.works ?? []).length && !docsText.includes(`person-${p.id}`));
const organization = JSON.parse(fs.readFileSync(path.join(root, 'data/entities.json'), 'utf8')).entities[0];
for (const [name, value] of Object.entries({renamed, moving, mergedAway, survivor, removable, linkedRemoval, pinnedInCode, officialDocsTrack, person, organization})) {
  assert.ok(value, `no ${name} of the shape the structural tests need — update the selector`);
}
const historicalRequestRel = 'maintenance/requests/test-applied-request.json';
const historicalRequestText = `${JSON.stringify({version: 1, id: 'test-applied-request', operations: [{op: 'update', id: renamed.id, expect: {name: renamed.item.name}}]}, null, 2)}\n`;
fs.mkdirSync(path.join(root, 'maintenance/requests'), {recursive: true});
fs.writeFileSync(path.join(root, historicalRequestRel), historicalRequestText);
git('add', historicalRequestRel);
const beforeStructure = treeHash();
const structure = request([
  {op: 'rename', id: renamed.id, to: `${renamed.id}-renamed`, name: 'Zephyr Test Product', reason: 'Test: the product took a new name and a new id.'},
  {op: 'move', id: moving.id, to: 'resources/official-docs', track: officialDocsTrack, reason: 'Test: the guide belongs on another shelf.'},
  {op: 'merge', id: mergedAway.id, into: survivor.id, reason: 'Test: the two records describe the same thing.'},
  {op: 'remove', id: removable.id, reason: 'Test: this product is out of scope for the catalogue.'},
  {op: 'update', person: person.id, set: {role: `${person.role} (updated)`}, expect: {role: person.role}},
  {op: 'update', organization: organization.slug, set: {summary: `${organization.summary} Updated in a test.`}, expect: {summary: organization.summary}},
], {title: 'Rename, move, merge, remove, a person and an organization'});

check('rename, move, merge, remove, a person and an organization apply together and every validator passes', () => {
  const result = hub(['apply', structure]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, new RegExp(`still reads "${mergedAway.item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" and now links to '${survivor.id}'`), 'a merge names each sentence that still says the old name');
  assert.match(result.out, /validate: .*audit:logos/, 'a logo change runs the logo audit');
  assert.match(result.out, /validate: .*audit:avatars/, 'a people change runs the avatar audit');
});

const structured = openWorkspace(root);
const registryNow = JSON.parse(fs.readFileSync(path.join(root, 'data/retired-ids.json'), 'utf8')).landscape;
const docsNow = structured.model.pages.map((page) => page.source).join('\n');

check('a rename moves the id, the name, the logo, the works and the page links, and the old id forwards', () => {
  const newId = `${renamed.id}-renamed`;
  const row = structured.rows.get(newId);
  assert.ok(row && !structured.rows.has(renamed.id));
  assert.equal(row.item.name, `Zephyr Test Product (formerly ${renamed.item.name})`, 'the old name stays searchable');
  assert.equal(registryNow[renamed.id].replacedBy, newId);
  assert.ok(fs.existsSync(path.join(root, 'static/logos', JSON.parse(fs.readFileSync(path.join(root, 'data/logos-manifest.json'), 'utf8')).items.find((item) => item.slug === newId).file)));
  assert.ok(!docsNow.includes(`#landscape-entry-${renamed.id})`) && docsNow.includes(`#landscape-entry-${newId})`));
  const people = JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people;
  const about = [...structured.rows.values()].flatMap((r) => r.item.about ?? []);
  assert.ok(!people.some((p) => (p.works ?? []).includes(renamed.id)) && !about.includes(renamed.id));
  assert.ok(people.some((p) => (p.works ?? []).includes(newId)) || about.includes(newId));
});

check('a retained request keeps its original id and expect values after a later rename', () => {
  assert.equal(fs.readFileSync(path.join(root, historicalRequestRel), 'utf8'), historicalRequestText);
});

check('a move puts the row on the new shelf and its #shelf-entry links on the new shelf\'s page', () => {
  assert.equal(structured.rows.get(moving.id).shelf.key, 'official-docs');
  assert.ok(!docsNow.match(new RegExp(`\\]\\((?!learn/documentation)[^)]*#shelf-entry-${moving.id}\\)`)));
});

check('a merge deletes one record and moves every reference to the survivor', () => {
  assert.ok(!structured.rows.has(mergedAway.id));
  assert.equal(registryNow[mergedAway.id].replacedBy, survivor.id);
  assert.ok(!docsNow.includes(`entry-${mergedAway.id})`));
});

check('a removal deletes the row and its logo and registers the id', () => {
  assert.ok(!structured.rows.has(removable.id));
  assert.ok(registryNow[removable.id] && !registryNow[removable.id].replacedBy);
  assert.ok(!JSON.parse(fs.readFileSync(path.join(root, 'data/logos-manifest.json'), 'utf8')).items.some((item) => item.slug === removable.id));
});

check('the structural request is idempotent too', () => {
  const after = treeHash();
  baseline = after;
  assert.notEqual(after, beforeStructure);
  const result = hub(['apply', structure]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /nothing to do/);
  assert.equal(treeHash(), after);
});

check('removing a record a page sentence links to is refused, naming the line', () => refused(
  [{op: 'remove', id: linkedRemoval.id, reason: 'Test: removing a record a page still links to.'}],
  new RegExp(`links to '${linkedRemoval.id}' — rewrite that sentence`)));

check('renaming a record the code names is refused, naming the file', () => refused(
  [{op: 'rename', id: pinnedInCode.id, to: `${pinnedInCode.id}-x`, reason: 'Test: renaming a record a script names by id.'}],
  new RegExp(`still names '${pinnedInCode.id}'`)));

// ---- 4d. pages: move, rename, remove — with redirects and every link ------------

const paged = openWorkspace(root);
const exploreWords = fs.readFileSync(path.join(root, 'design/explore/explore-words.yml'), 'utf8');
const pathNamedElsewhere = (permalink) => codeText.includes(permalink.slice(1)) || fixtureText.includes(permalink) || exploreWords.includes(permalink)
  || fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8').includes(`'${permalink}'`);
const pageDocs = paged.model.pages.map((page) => page.source).join('\n');
const inboundLinks = (page) => pageDocs.split(page.rel.replace(/^docs\//, '')).length + pageDocs.split(page.permalink).length - 2;
const hubHomes = new Set([...paged.rows.values()].filter((row) => row.item.kind === 'hub').map((row) => row.item.permalink));
const hubToRename = [...paged.rows.values()].find((row) => row.item.kind === 'hub' && live(row) && row.shelf.pillar === 'tools'
  && !pathNamedElsewhere(row.item.permalink) && untested(row.id) && !exploreWords.includes(`entry:${row.id}`) && inboundLinks(paged.pageOf(row)) > 0);
const guides = paged.model.pages.filter((page) => /^docs\/(handbook|skills)\//.test(page.rel) && !page.isIndex && !hubHomes.has(page.permalink) && !pathNamedElsewhere(page.permalink));
const guideToMove = guides.find((page) => inboundLinks(page) > 1);
const guideToRemove = guides.find((page) => page !== guideToMove && inboundLinks(page) > 0);
const guideInWords = paged.model.pages.find((page) => /^docs\/handbook\//.test(page.rel) && !page.isIndex && !hubHomes.has(page.permalink) && exploreWords.includes(`doc:${page.permalink}`));
const logoAssets = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/logo-brand-aliases.json'), 'utf8')).groups.map((group) => group.asset));
const hubToRemove = [...paged.rows.values()].find((row) => row.item.kind === 'hub' && live(row) && row.shelf.pillar === 'opportunities' && row !== hubToRename
  && !pathNamedElsewhere(row.item.permalink) && untested(row.id) && !logoAssets.has(row.id) && !pageDocs.includes(`entry-${row.id})`) && !exploreWords.includes(`entry:${row.id}`));
for (const [name, value] of Object.entries({hubToRename, guideToMove, guideToRemove, guideInWords, hubToRemove})) {
  assert.ok(value, `no ${name} of the shape the page tests need — update the selector`);
}
const renamedHubPage = paged.pageOf(hubToRename);
const renamedRel = renamedHubPage.rel.replace(/\.mdx?$/, '-guide.md');
// Into another EXISTING folder: a new docs folder must also be registered in
// src/pages/materials.tsx, which validate:content enforces (and rolls back).
const siblingFolder = fs.readdirSync(path.join(root, 'docs/handbook'), {withFileTypes: true})
  .filter((entry) => entry.isDirectory() && `docs/handbook/${entry.name}` !== path.posix.dirname(guideToMove.rel)).map((entry) => entry.name)[0];
const movedRel = `docs/handbook/${siblingFolder}/moved-${path.posix.basename(guideToMove.rel)}`;
const pageRequest = request([
  {op: 'move-page', page: renamedHubPage.rel, to: renamedRel, reason: 'Test: the page takes a clearer file name.'},
  {op: 'move-page', page: guideToMove.permalink, to: movedRel, reason: 'Test: the guide moves to another folder.'},
  {op: 'remove-page', page: guideToRemove.rel, redirectTo: '/docs/skills', reason: 'Test: the page is folded into the skills overview.'},
  {op: 'remove', id: hubToRemove.id, redirectTo: '/docs/opportunities', reason: 'Test: this programme is out of scope for the catalogue.'},
], {title: 'Move, rename and remove pages'});

check('moving, renaming and removing pages apply together and every validator passes', () => {
  const result = hub(['apply', pageRequest]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /now \/docs\/skills — read the sentence/, 'a removal names each sentence whose link now goes elsewhere');
});

const afterPages = openWorkspace(root);
const redirects = JSON.parse(fs.readFileSync(path.join(root, 'data/redirects.json'), 'utf8')).redirects;
const forwards = (from) => redirects.find((entry) => (Array.isArray(entry.from) ? entry.from : [entry.from]).includes(from))?.to;
const allDocs = afterPages.model.pages.map((page) => fs.existsSync(path.join(root, page.rel)) ? fs.readFileSync(path.join(root, page.rel), 'utf8') : '').join('\n');

check('a renamed hub page moves its file, its row, its id and every link, and its old URL forwards', () => {
  const newPermalink = hubToRename.item.permalink.replace(/$/, '-guide');
  const newId = newPermalink.split('/').at(-1);
  assert.ok(!fs.existsSync(path.join(root, renamedHubPage.rel)) && fs.existsSync(path.join(root, renamedRel)));
  assert.equal(forwards(hubToRename.item.permalink), newPermalink);
  assert.ok(forwards(`/sw${hubToRename.item.permalink}`), 'its retired locale copies forward too');
  assert.equal(afterPages.rows.get(newId)?.item.permalink, newPermalink);
  assert.equal(registryAfterPages()[hubToRename.id].replacedBy, newId);
  assert.ok(!allDocs.includes(`${renamedHubPage.rel.replace(/^docs\//, '')})`) && !allDocs.includes(`${hubToRename.item.permalink})`), 'no page links the old path');
});

check('a moved guide is at its new path, links follow it, and its own links still resolve', () => {
  assert.ok(fs.existsSync(path.join(root, movedRel)) && !fs.existsSync(path.join(root, guideToMove.rel)));
  assert.equal(forwards(guideToMove.permalink), movedRel.replace(/^docs/, '/docs').replace(/\.mdx?$/, ''));
  assert.ok(!allDocs.includes(`${guideToMove.rel.replace(/^docs\//, '')})`));
  const own = fs.readFileSync(path.join(root, movedRel), 'utf8');
  assert.ok(!/\]\(\.\.?\//.test(own), 'its relative links became content-root paths');
});

check('a removed page and a removed hub row forward their URLs, and nothing links them', () => {
  assert.equal(forwards(guideToRemove.permalink), '/docs/skills');
  assert.equal(forwards(hubToRemove.item.permalink), '/docs/opportunities');
  assert.ok(!fs.existsSync(path.join(root, guideToRemove.rel)));
  assert.ok(!afterPages.rows.has(hubToRemove.id) && registryAfterPages()[hubToRemove.id]);
  assert.ok(!allDocs.includes(`${guideToRemove.rel.replace(/^docs\//, '')})`) && !allDocs.includes(`${hubToRemove.item.permalink})`));
});

check('the page request is idempotent', () => {
  const now = treeHash();
  baseline = now;
  const result = hub(['apply', pageRequest]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /nothing to do/);
  assert.equal(treeHash(), now);
});

check('removing a page an Explore word points at is refused, naming the line', () => refused(
  [{op: 'remove-page', page: guideInWords.rel, redirectTo: '/docs/handbook', reason: 'Test: a page that an Explore word names.'}],
  /explore-words\.yml:\d+ \(code\) still names/));

check('removing a hub row without saying where its page should go is refused', () => refused(
  [{op: 'remove', id: [...afterPages.rows.values()].find((row) => row.item.kind === 'hub' && live(row) && untested(row.id)).id, reason: 'Test: a hub row removed without a redirect.'}],
  /give redirectTo/));

// ---- 4e. shelf structure: a label and a group, with every key and URL kept ------

const manifestNow = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source/manifest.json'), 'utf8'));
const groupsOfPillar = (pillar) => manifestNow.categories.find((category) => category.key === pillar).groups;
const shelvesNow = [...new Set(afterPages.shelves.values())];
// A shelf whose label a docs sidebar or page title copies (so there is
// something for plan to list), in a pillar with another group to move to.
const copiedLabel = (shelf) => spawnSync('git', ['-C', root, 'grep', '-l', '-F', '-e', shelf.shelf.label, '-e', shelf.shelf.label.replace(/&/g, '&amp;'), '--', 'docs', 'src'], {encoding: 'utf8'}).stdout.trim().length > 0;
const relabelled = shelvesNow.find((shelf) => groupsOfPillar(shelf.pillar).length > 1 && copiedLabel(shelf));
assert.ok(relabelled, 'no shelf whose label a page or label table copies — update the selector');
const relabelledRef = `${relabelled.pillar}/${relabelled.key}`;
const oldLabel = relabelled.shelf.label;
const oldGroup = relabelled.shelf.group;
const newLabel = 'A shelf label under test';
const newGroup = groupsOfPillar(relabelled.pillar).find((group) => group.key !== oldGroup).key;
const shelfReason = 'Test: the old label did not name what the shelf holds.';
const structureOps = [
  {op: 'update', shelf: relabelledRef, set: {label: newLabel}, expect: {label: oldLabel}, reason: shelfReason},
  {op: 'update', shelf: relabelledRef, set: {group: newGroup}, expect: {group: oldGroup}, reason: 'Test: the shelf belongs with the shelves of the other group.'},
];
const shelfStructure = request(structureOps, {title: 'Relabel a shelf and move it to another group'});
const shelfOnMap = () => JSON.parse(fs.readFileSync(path.join(root, 'data/landscape.json'), 'utf8')).categories
  .find((category) => category.key === relabelled.pillar).subcategories.find((sub) => sub.key === relabelled.key);

check('a plan for a new label lists every place that still prints the old one, and refuses nothing', () => {
  const result = hub(['plan', shelfStructure]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, new RegExp(`warning: .*:\\d+ \\((?:docs|src)\\) still prints "${oldLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.match(result.out, /review attention: .*shelf-structure/);
  assert.equal(treeHash(), baseline, 'plan writes nothing');
});

check('an unattended agent may not relabel a shelf or move it between groups', () => {
  for (const op of structureOps) refused([op], /an unattended agent may not change shelf questions, suggested starting points, overview selections, labels or groups/, {actor: {kind: 'agent', name: 'test agent', model: 'none'}});
});

check('a label or group proposal written against an older value is refused', () => {
  refused([{...structureOps[0], expect: {label: 'A label the shelf no longer has'}}], /label: expected "A label the shelf no longer has", found/);
  refused([{...structureOps[1], expect: {group: 'a-group-it-is-not-in'}}], /group: expected "a-group-it-is-not-in", found/);
  refused([{op: 'update', shelf: relabelledRef, set: {label: newLabel}, reason: shelfReason}], /needs only the current label in expect/);
});

check('a group the pillar does not have is refused, and so is another pillar\'s group', () => {
  refused([{...structureOps[1], set: {group: 'no-such-group'}}], /group 'no-such-group' is not a group of the/);
  const foreign = manifestNow.categories.find((category) => category.key !== relabelled.pillar).groups[0].key;
  refused([{...structureOps[1], set: {group: foreign}}], new RegExp(`group '${foreign}' is not a group of the ${relabelled.pillar} pillar`));
});

check('a crash after writing a new label and group leaves every file as it was', () => {
  const result = hub(['apply', shelfStructure], {HUB_TEST_FAIL_AFTER_WRITE: '1'});
  assert.equal(result.status, 1, result.out);
  assert.match(result.out, /rolled back: write failed; every file is as it was/);
  assert.equal(treeHash(), baseline);
  assert.equal(shelfOnMap().label, oldLabel);
});

check('a relabel in a request the validators reject is rolled back with it', () => {
  const file = request([structureOps[0], {op: 'add', shelf: 'resources/courses-you-can-finish', row: {
    ...course, id: 'test-hub-merit-with-label', name: 'Merit Language Course Two (Example Test University)', homepage: 'https://merit-two.example-test-hub.net/course',
    costEvidence: {url: 'https://merit-two.example-test-hub.net/course', checked: today}, about: undefined,
    facts: [{...course.facts[0], url: 'https://merit-two.example-test-hub.net/course'}],
    summary: 'The best course there is for anyone who wants to learn coding with chat assistants.',
  }}]);
  const result = hub(['apply', file]);
  assert.equal(result.status, 1, result.out);
  assert.match(result.out, /rolled back: npm run -s validate:landscape failed; every file is as it was/);
  assert.equal(treeHash(), baseline);
});

check('a new label and group apply, regenerate the map and pass every validator; key, file and rows stay', () => {
  const rowsBefore = JSON.stringify(shelfOnMap().items);
  const result = hub(['apply', shelfStructure]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /^applied: /m);
  assert.match(result.out, /validate: .*validate:landscape/);
  const shelf = shelfOnMap();
  assert.equal(shelf.label, newLabel);
  assert.equal(shelf.group, newGroup);
  assert.equal(JSON.stringify(shelf.items), rowsBefore, 'no row changed');
  const source = JSON.parse(fs.readFileSync(path.join(root, relabelled.rel), 'utf8'));
  assert.deepEqual([source.key, source.label, source.group], [relabelled.key, newLabel, newGroup], 'the same file, under the same key');
  assert.equal(fs.readFileSync(path.join(root, 'data/landscape-source/manifest.json'), 'utf8'), JSON.stringify(manifestNow, null, 2) + '\n', 'groups and order are the manifest\'s: untouched');
});

check('the shelf-structure request is idempotent', () => {
  const now = treeHash();
  assert.notEqual(now, baseline);
  baseline = now;
  const result = hub(['apply', shelfStructure]);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /nothing to do/);
  assert.equal(treeHash(), now);
});

// ---- 5. rollback ---------------------------------------------------------------------

check('a change the validators reject leaves every file as it was', () => {
  const file = request([{op: 'add', shelf: 'resources/courses-you-can-finish', row: {
    ...course, id: 'test-hub-merit', name: 'Merit Language Course (Example Test University)', homepage: 'https://merit.example-test-hub.net/course',
    costEvidence: {url: 'https://merit.example-test-hub.net/course', checked: today}, about: undefined,
    facts: [{...course.facts[0], url: 'https://merit.example-test-hub.net/course'}],
    summary: 'The best course there is for anyone who wants to learn coding with chat assistants.',
  }}]);
  const result = hub(['apply', file]);
  assert.equal(result.status, 1, result.out);
  assert.match(result.out, /rolled back: npm run -s validate:landscape failed; every file is as it was/);
  assert.equal(treeHash(), baseline);
});

check('a crash after writing leaves every file as it was', () => {
  const file = request([{op: 'fact', id: studentOffer.id, kind: freeKind, expect: null, value: 'A sentence that the crash must take back.', evidence: evidence(benefit.url)}]);
  const result = hub(['apply', file], {HUB_TEST_FAIL_AFTER_WRITE: '1'});
  assert.equal(result.status, 1, result.out);
  assert.match(result.out, /rolled back: write failed; every file is as it was/);
  assert.equal(treeHash(), baseline);
});

check('apply --check validates and then puts the tree back', () => {
  const file = request([{op: 'fact', id: studentOffer.id, kind: freeKind, expect: null, value: 'A sentence that only the check run writes.', evidence: evidence(benefit.url)}]);
  const result = hub(['apply', file, '--check']);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /checked: every generator and validator passed; the tree was put back \(clean\)/);
  assert.equal(treeHash(), baseline);
});

check('git revert of an applied change restores the tree, which still validates', () => {
  git('add', '-A');
  git('commit', '-q', '-m', 'apply the wave');
  git('revert', '--no-edit', 'HEAD');
  assert.equal(treeHash(), before);
  for (const script of ['landscape:check', 'validate:landscape']) {
    const result = spawnSync('npm', ['run', '-s', script], {cwd: root, encoding: 'utf8'});
    assert.equal(result.status, 0, `${script} after revert: ${result.stdout}${result.stderr}`);
  }
});

// ---- 6. describing and the worklist -------------------------------------------------

check('the pull request body names the flags, the changes and a machine-readable footer', () => {
  const planned = plan(JSON.parse(fs.readFileSync(wave, 'utf8')), root, {today});
  const body = describeRequest(planned);
  assert.match(body, /\*\*Review attention:\*\*/);
  assert.match(body, /changes availability or a deadline/);
  const pending = pendingFromBodies([{where: '#1', body}]);
  assert.ok(pending.ids.has(course.id));
  assert.ok(sameValue([...pending.homepages.keys()], ['courses.example-test-hub.org/working-with-a-chat-assistant']));
});

check('the worklist gives stable task keys and skips tasks an open proposal answers', () => {
  const full = JSON.parse(hub(['worklist', '--json']).out);
  assert.ok(full.tasks.length > 0);
  const first = full.tasks[0];
  assert.match(first.key, /^[a-z-]+:/);
  const bodies = path.join(scratch, 'open-task.json');
  fs.writeFileSync(bodies, JSON.stringify([{number: 7, body: `<!-- hub-change-request {"id":"y","tasks":["${first.key}"],"ids":[],"homepages":[]} -->`}]));
  const skipped = JSON.parse(hub(['worklist', '--json', '--pending', bodies]).out);
  assert.ok(!skipped.tasks.some((task) => task.key === first.key));
  assert.equal(skipped.skipped, 1);
});

copy.cleanup();
console.log(`Change-request tests passed (${passed}): add + connect, fact, verify, close, retire, repeat runs, duplicates, stale proposals, agent limits, rename, move, merge, remove, pages (move, rename, remove, with redirects), shelf labels and groups, people, organizations, rollback, revert, pull request body, worklist.`);
