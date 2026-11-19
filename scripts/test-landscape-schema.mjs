// Negative controls for the multi-axis fields in scripts/validate-landscape.mjs.
//
// Each case injects one violation into a THROWAWAY COPY of the tree and
// asserts the validator rejects it with the expected message. Then it asserts
// the unmodified tree still passes. Cases cover both the item metadata axes
// and the visible pillar -> group -> shelf hierarchy.
//
//   node scripts/test-landscape-schema.mjs
//
// Why this file exists: the new fields are all optional, so a bug that made
// one of them unenforceable would look exactly like a clean run.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';

const projectRoot = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-schema-'));
process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));

// plugins/lib holds url-identity.js, which the validator imports relative to
// its own location; without it every case would fail on the import, and
// every one would "pass" for that wrong reason.
for (const rel of ['data', 'docs', 'scripts', 'src', 'static/logos', 'plugins/lib']) {
  const from = path.join(projectRoot, rel);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(tmp, rel), {recursive: true});
}

// Every case below corrupts data/landscape.json ON PURPOSE and asserts the
// validator rejects it for a named reason. validate-landscape.mjs also refuses
// to run at all when landscape.json disagrees with data/landscape-source/ —
// a deliberately corrupted file always disagrees, so with the sources present
// all 67 cases would be answered "the file is stale" and 67 schema rules would
// stop being proven. The sources are dropped from the copy instead of adding a
// bypass flag to the validator: a flag would hand the false green back to
// anyone who hit the staleness error, which is the whole thing it prevents.
fs.rmSync(path.join(tmp, 'data', 'landscape-source'), {recursive: true, force: true});

const dataFile = path.join(tmp, 'data', 'landscape.json');
const pristine = fs.readFileSync(dataFile, 'utf8');
const registryFile = path.join(tmp, 'data', 'retired-ids.json');
const pristineRegistry = fs.readFileSync(registryFile, 'utf8');
// A group key from the live manifest, so the group cases keep meaning what
// they say when a group is relabelled, reordered or added.
const liveToolsGroup = JSON.parse(pristine).categories.find((category) => category.key === 'tools').groups[0].key;
const exemptionFile = path.join(tmp, 'data', 'track-exemptions.json');
const pristineExemptions = fs.readFileSync(exemptionFile, 'utf8');

/** A row by canonical id (map-only id, or a hub permalink's last segment).
 * The relationship cases name real rows, so a renamed fixture fails loudly
 * here rather than turning a case into a pass for the wrong reason. */
function row(data, id) {
  for (const c of data.categories) {
    for (const s of c.subcategories) {
      for (const i of s.items) {
        const key = i.kind === 'hub' ? i.permalink.split('/').filter(Boolean).pop() : i.id;
        if (key === id) return i;
      }
    }
  }
  throw new Error(`fixture row '${id}' is gone — pick another for this case`);
}

function target(data) {
  for (const c of data.categories) {
    for (const s of c.subcategories) {
      for (const i of s.items) if (i.kind === 'map-only' && i.status !== 'retired') return i;
    }
  }
  throw new Error('no map-only entry to mutate');
}

function targetHub(data) {
  for (const c of data.categories) {
    for (const s of c.subcategories) {
      for (const i of s.items) {
        if (i.kind === 'hub') return i;
      }
    }
  }
  throw new Error('no hub entry to mutate');
}

/** One shelf by key, for the intents cases. */
function shelfOf(data, key) {
  for (const c of data.categories) {
    for (const s of c.subcategories) if (s.key === key) return s;
  }
  throw new Error(`fixture shelf '${key}' is gone — pick another for this case`);
}
const groupOf = (data, shelf, key) => {
  const group = shelfOf(data, shelf).intents.groups.find((candidate) => candidate.key === key);
  if (!group) throw new Error(`fixture intents group '${shelf}/${key}' is gone — pick another for this case`);
  return group;
};

/** A live map-only opportunity row that already carries an access block. */
function accessRow(data) {
  const opportunities = data.categories.find((category) => category.key === 'opportunities');
  for (const shelf of opportunities.subcategories) {
    const item = shelf.items.find(
      (candidate) => candidate.kind === 'map-only' && candidate.status !== 'retired' && candidate.access,
    );
    if (item) return item;
  }
  throw new Error('no map-only opportunity row with an access block to mutate');
}

function targetOpportunity(data) {
  const opportunities = data.categories.find((category) => category.key === 'opportunities');
  for (const shelf of opportunities.subcategories) {
    const item = shelf.items.find(
      (candidate) => candidate.kind === 'map-only' && candidate.status !== 'retired',
    );
    if (item) return item;
  }
  throw new Error('no map-only opportunity entry to mutate');
}

const CASES = [
  ['excluded locations must be a list', (_, data) => { accessRow(data).access.excludedCountries = 'Canada'; }, /access\.excludedCountries must be a non-empty list/],
  ['excluded locations cannot be empty', (_, data) => { accessRow(data).access.excludedCountries = []; }, /access\.excludedCountries must be a non-empty list/],
  ['excluded locations cannot be scopes', (_, data) => { accessRow(data).access.excludedCountries = ['Global']; }, /access\.excludedCountries contains scope/],
  ['excluded aliases cannot be duplicated', (_, data) => { accessRow(data).access.excludedCountries = ['United States', 'USA']; }, /access\.excludedCountries repeats country/],
  ['included and excluded aliases cannot contradict', (_, data) => { const access = accessRow(data).access; access.countries = ['United States']; access.excludedCountries = ['USA']; }, /access\.excludedCountries both includes and excludes/],

  // Who can apply (2026-09-24), inside the access block, from the closed list
  // in plugins/lib/audience.js that validate-content applies to front matter.
  ['access.audience outside the list', (_, data) => {
    accessRow(data).access.audience = ['students', 'wizards'];
  }, /access\.audience names 'wizards'/],
  ['access.audience: anyone stands alone', (_, data) => {
    accessRow(data).access.audience = ['anyone', 'students'];
  }, /access\.audience combines 'anyone' with another group/],
  ['access.audience may not be empty', (_, data) => {
    accessRow(data).access.audience = [];
  }, /access\.audience must be a non-empty list/],
  // Reader intents (2026-09-24). The validator runs the pages' own matcher
  // (plugins/lib/intent-match.js), so a clause it does not know, a value
  // outside its vocabulary, a tracked row a cost clause shuts out, and a start
  // its predicate places elsewhere all fail before the build.
  ['an intents clause the matcher does not know', (_, data) => {
    groupOf(data, 'courses-you-can-finish', 'short-courses').match.topicAny = ['ai-agents'];
  }, /intents group 'short-courses' match has unknown clause 'topicAny'/],
  ['an intents cost outside the cost vocabulary', (_, data) => {
    groupOf(data, 'courses-you-can-finish', 'short-courses').match.cost = ['gratis'];
  }, /intents group 'short-courses' match\.cost names 'gratis'/],
  ['topicsAnyFirst needs a whole n of 1 or more', (_, data) => {
    groupOf(data, 'university-class-materials', 'building-on-models').match = {topicsAnyFirst: {topics: ['prompt-engineering'], n: 0}};
  }, /intents group 'building-on-models' match\.topicsAnyFirst\.n is 0/],
  ['a cost clause that shuts a tracked row out is caught before the build', (_, data) => {
    groupOf(data, 'courses-you-can-finish', 'short-courses').match.cost = ['paid'];
  }, /carries track 'short-courses', which 'short-courses' routes, but no group's other clauses hold for it/],
  ['a start its own predicate places elsewhere is caught before the build', (_, data) => {
    groupOf(data, 'courses-you-can-finish', 'short-courses').match.cost = ['paid'];
  }, /intents group 'short-courses' starts at '[a-z0-9-]+', but the predicates place that row in/],
  // Publisher (2026-09-24): the made_by vocabulary, shared with front matter.
  ['madeBy outside the made_by vocabulary', (i) => { i.madeBy = 'vendor'; },
    /madeBy 'vendor' is not in the made_by vocabulary/],
  // Required on Resources (2026-09-24); the pristine run proves Tools and
  // Opportunities rows still pass without one.
  ['a Resources row with no madeBy', (_i, data) => { delete row(data, 'sqlbolt').madeBy; },
    /sqlbolt has no madeBy — every Resources row records who publishes it/],
  // The message names the FILE a maintainer edits, not the generated
  // data/landscape.json nor a pillar/shelf label (2026-09-18).
  ['unknown field is rejected', (i) => { i.lifecyle = 'open'; },
    /data\/landscape-source\/[a-z]+\/[a-z0-9-]+\.json: \S+ has unknown field 'lifecyle'/],
  // 'deadline' asserts a fixed date exists. The injection satisfies the other
  // lifecycle rules (a note, evidence) so the ONLY violation is the missing
  // date — otherwise the note-or-date rule would fire first and this case
  // would pass for the wrong reason. Added 2026-09-02 after three entries
  // shipped with the date sitting in their own note as prose.
  ['deadline without a date', (i) => {
    i.lifecycle = 'deadline';
    i.lifecycleNote = 'Closes soon, the page says.';
    i.lifecycleEvidence = {url: i.homepage, checked: '2026-09-02'};
    delete i.lifecycleDate;
    i.facts = (i.facts ?? []).filter((f) => f.kind !== 'deadline');
  }, /says lifecycle 'deadline' but records no date/],
  ['cost unknown needs a note', (i) => { i.cost = 'unknown'; }, /no costNote/],
  ['costNote on a priced row', (i) => { i.cost = 'paid'; i.costNote = 'checked pricing page'; }, /costNote explains an unknown price, or what a free resource costs to run/],
  ['free-row costNote longer than one line', (i) => { i.cost = 'free'; i.costNote = 'Free to read; '.repeat(12); }, /costNote on a free row is \d+ characters/],
  ['bad openness value', (i) => { i.openness = 'kinda-open'; }, /openness 'kinda-open' not in/],
  ['open-source needs a license', (i) => {
    i.openness = 'open-source'; i.links = {repository: 'https://github.com/x/y'};
  }, /'open-source' with no license/],
  ['open-source needs a repository', (i) => { i.openness = 'open-source'; i.license = 'MIT'; }, /no links\.repository/],
  ['license without openness', (i) => {
    delete i.openness;
    i.license = 'MIT';
  }, /names a license but no openness/],
  ['non-SPDX license', (i) => {
    i.openness = 'open-source'; i.license = 'free for everyone!';
    i.links = {repository: 'https://github.com/x/y'};
  }, /not an SPDX expression/],
  ['bad modelOpenness value', (i) => { i.modelOpenness = 'open'; }, /modelOpenness 'open' not in/],
  // The injection must CREATE the defect, not assume it: after the 2026-07-29
  // link-enrichment wave the first map-only entry carries links.documentation,
  // and setting modelOpenness alone stopped being a violation.
  ['open-source-ai needs documentation', (i) => {
    i.modelOpenness = 'open-source-ai';
    if (i.links) delete i.links.documentation;
  }, /with no links\.documentation/],
  ['unknown link kind', (i) => { i.links = {twitter: 'https://x.com/a'}; }, /link kind 'twitter' not in/],
  ['non-https link', (i) => { i.links = {pricing: 'http://example.com/p'}; }, /links\.pricing must be an https URL/],
  ['tracking parameters in a link', (i) => {
    i.links = {pricing: 'https://example.com/p?utm_source=hub'};
  }, /tracking or referral parameters/],
  ['one destination cannot carry two link labels', (i) => {
    i.links = {
      documentation: 'https://example.com/reference/',
      pricing: 'https://example.com/reference',
    };
  }, /links\.pricing duplicates links\.documentation/],
  ['marketing language in a summary', (i) => {
    i.summary = 'A leading editor with a documented official site.';
  }, /summary uses merit language 'leading'/],
  ['merit word "genuinely" in a summary', (i) => {
    i.summary = 'A terminal agent that is genuinely free to run on a laptop.';
  }, /summary uses merit language 'genuinely'/],
  ['merit word "honest" in a summary', (i) => {
    i.summary = 'An honest shortlist of open coding models for a laptop.';
  }, /summary uses merit language 'honest'/],
  ['vague free-use claim in a summary', (i) => {
    i.summary = 'A multi-model assistant that is free for most usage.';
  }, /summary uses merit language 'free for most usage'/],
  ['typed links need a check date', (i) => {
    i.links = {documentation: 'https://example.com/docs'};
    delete i.linksChecked;
  }, /publishes typed links but has no linksChecked date/],
  ['link check date needs typed links', (i) => {
    delete i.links;
    i.linksChecked = '2026-07-29';
  }, /has linksChecked but publishes no typed links/],
  ['lifecycle claim needs official evidence', (i) => {
    i.lifecycle = 'closing';
    i.lifecycleNote = 'New registrations are closing.';
    delete i.lifecycleEvidence;
  }, /without lifecycleEvidence/],
  ['unknown fact kind', (i) => {
    i.facts = [{
      kind: 'quality',
      value: 'Excellent',
      url: 'https://example.com/evidence',
      checked: '2026-07-29',
    }];
  }, /fact kind 'quality' not in/],
  ['fact needs an official URL', (i) => {
    i.facts = [{
      kind: 'eligibility',
      value: 'Current university students.',
      url: 'not-a-url',
      checked: '2026-07-29',
    }];
  }, /fact 'eligibility' url must be https/],
  ['bad deployment value', (i) => { i.deployment = 'cloud'; }, /deployment 'cloud' not in/],
  ['bad inferenceLocation value', (i) => { i.inferenceLocation = 'local'; }, /inferenceLocation 'local' not in/],
  ['hosted cannot be on-device', (i) => {
    i.deployment = 'hosted'; i.inferenceLocation = 'on-device';
  }, /cannot keep the work on your machine/],
  ['adoption signal must be in the vocabulary', (i) => {
    i.adoption = {
      signal: 'twitter-followers',
      value: 999999,
      evidence: {url: 'https://example.com/x', checked: '2026-08-20'},
    };
  }, /adoption\.signal 'twitter-followers' not in/],
  ['adoption under the published floor is rejected', (i) => {
    i.adoption = {
      signal: 'github-stars',
      value: 300,
      evidence: {url: 'https://github.com/example/example', checked: '2026-08-20'},
    };
  }, /is under the published floor of 20000/],
  ['adoption value must be a number, not an adjective', (i) => {
    i.adoption = {
      signal: 'github-stars',
      value: 'very widely used',
      evidence: {url: 'https://github.com/example/example', checked: '2026-08-20'},
    };
  }, /adoption\.value must be an integer/],
  ['adoption published-users-weekly under its floor is rejected', (i) => {
    i.adoption = {
      signal: 'published-users-weekly',
      value: 4200,
      evidence: {url: 'https://example.com/post', checked: '2026-08-21'},
    };
  }, /is under the published floor of 1000000/],
  ['adoption period signal must still be in the vocabulary', (i) => {
    i.adoption = {
      signal: 'published-users-daily',
      value: 5000000,
      evidence: {url: 'https://example.com/post', checked: '2026-08-21'},
    };
  }, /adoption\.signal 'published-users-daily' not in/],
  ['adoption without evidence is rejected', (i) => {
    i.adoption = {signal: 'github-stars', value: 50000};
  }, /adoption needs evidence \{url, checked\}/],
  ['adoption evidence must be https', (i) => {
    i.adoption = {
      signal: 'github-stars',
      value: 50000,
      evidence: {url: 'http://github.com/example/example', checked: '2026-08-20'},
    };
  }, /adoption\.evidence\.url must be https/],
  ['adoption evidence date must be ISO', (i) => {
    i.adoption = {
      signal: 'github-stars',
      value: 50000,
      evidence: {url: 'https://github.com/example/example', checked: 'August 2026'},
    };
  }, /adoption\.evidence\.checked 'August 2026' is not a YYYY-MM-DD date/],
  // Every date message prints the value and the format, since 2026-09-18.
  ['added date prints its value and the format', (i) => {
    i.added = '18/09/2026';
  }, /added '18\/09\/2026' is not a YYYY-MM-DD date/],
  ['sharesDomainWith must be a string or array', (i) => {
    i.sharesDomainWith = 42;
  }, /sharesDomainWith must be a string or an array of strings/],
  ['sharesDomainWith target must exist', (i) => {
    i.sharesDomainWith = ['map-only:not-a-real-card'];
  }, /unknown sharesDomainWith target 'map-only:not-a-real-card'/],
  // An unknown target says WHICH kind of unknown: retired (and what replaced
  // it), or a near-miss on a live id.
  ['sharesDomainWith a retired id says why and what replaced it', (i) => {
    i.sharesDomainWith = ['map-only:windsurf'];
  }, /unknown sharesDomainWith target 'map-only:windsurf' — 'windsurf' was retired: .*replacedBy devin-desktop/],
  ['sharesDomainWith a near-miss names the nearest id', (i) => {
    i.sharesDomainWith = ['map-only:the-pragmatic-enginer'];
  }, /did you mean 'the-pragmatic-engineer'\?/],
  ['sharesDomainWith a near-miss permalink names the nearest page', (i) => {
    i.sharesDomainWith = ['/docs/tools/editors/devin-destop'];
  }, /did you mean '\/docs\/tools\/editors\/devin-desktop'\?/],
  // A domain that already holds many records prints the WHOLE declaration,
  // ready to paste, instead of naming one colliding record and leaving the
  // maintainer to assemble the rest. arXiv is the case that earned it: every
  // paper collapses to the identity "arxiv.org", so the next one needs a
  // declaration naming every arXiv row and every arXiv-sourced hub page, and
  // that list grows with each paper. No host allowlist instead — this rule is
  // the only gate against the same paper being catalogued twice.
  ['a duplicate domain prints the whole sharesDomainWith array', (i) => {
    i.homepage = 'https://arxiv.org/abs/2999.99999';
  }, /duplicates map-only domain arxiv\.org \([a-z0-9-]+\) — if genuinely distinct, add: "sharesDomainWith": \["map-only:[^"]+"(?:, "map-only:[^"]+"){5,}(?:, "\/docs\/[^"]+")+\]/],
  ['a skill outside SKILLS names the set and the nearest skill', (i) => {
    i.skills = ['testing-with-a'];
  }, /skill 'testing-with-a' is not in SKILLS \(validate-landscape\.mjs\) — did you mean 'testing-with-ai'\?/],
  // The registry replaced EXCLUDED_MAP_IDS; a live row may still not reuse
  // an excluded id, and now the message carries the successor.
  // The message names BOTH exits, because this check cannot tell them apart:
  // it fires while iterating live shelf items, so "is it still a live row?"
  // is true by construction. Here the row is new and must take another id;
  // in the registry block below the same message is right for the opposite
  // mistake — a staying row filed as removed — and "choose another id" alone
  // would have renamed a live row and broken every bookmark pointing at it.
  ['a live row may not reuse a retired id', (i) => {
    i.id = 'windsurf';
  }, /windsurf is a live row and is also registered in data\/retired-ids\.json — 'windsurf' was retired: .*replacedBy devin-desktop.*Either this row is new and must choose another id.*or this row is staying and the registry entry is the mistake/],
  // cursor-hobby named the Cursor row until c6594289 (2026-08-26) and
  // docusaurus.config.ts still redirects it; it was registered only on
  // 2026-09-18, and until then a new row could have taken the id.
  ['a live row may not take a renamed id (cursor-hobby is now cursor)', (i) => {
    i.id = 'cursor-hobby';
  }, /cursor-hobby is a live row and is also registered in data\/retired-ids\.json — 'cursor-hobby' was retired: .*replacedBy cursor/],
  ['landmark on a lifecycle-retired row is rejected', (_i, data) => {
    const retired = row(data, 'github-spark');
    retired.landmark = 'A browser workspace that turns a written prompt into a small working app.';
    retired.recommendedFor = 'readers prototyping a small web app';
    retired.landmarkReviewed = '2026-09-18';
  }, /github-spark is lifecycle 'retired' and carries a landmark/],
  // A scope names a reader and a task, in five words at least (2026-09-24).
  // Four words passed every other rule — 12-90 characters, no merit word —
  // and was, every time it was measured, the category restated.
  ['a recommendedFor of four words is refused', (_i, data) => {
    row(data, 'pytest').recommendedFor = 'Python test automation, generally';
  }, /pytest recommendedFor 'Python test automation, generally' is 4 words — name a reader and a task in at least 5/],
  // The per-shelf cap, both branches (2026-09-24): 6 below 150 live rows, 8
  // from 150. Each case adds one pick past the shelf's cap to non-pick rows,
  // with a sentence and scope that pass every per-row rule, so the only
  // violation is the count.
  //
  // The under-150 case used research-benchmarks until 2026-10-18, when the
  // October discovery pass took that shelf to 153 live rows and this fixture's
  // own guard refused it, as written. Books (92 live rows) sits well inside the
  // 51-149 band where the cap is exactly 6, so ordinary growth cannot move it.
  ...[
    ['books', 6, 'a seventh pick on a shelf under 150 live rows is refused (cap 6)'],
    ['courses-you-can-finish', 8, 'a ninth pick on a shelf of 150+ live rows is refused (cap 8)'],
  ].map(([key, cap, label]) => [label, (_i, data) => {
    const shelf = shelfOf(data, key);
    const live = shelf.items.filter((item) => item.status !== 'retired');
    if (key === 'books' && live.length >= 150) throw new Error(`fixture: ${key} has ${live.length} live rows — pick a shelf under 150`);
    if (key === 'courses-you-can-finish' && live.length < 150) throw new Error(`fixture: ${key} has ${live.length} live rows — pick a shelf of 150+`);
    let picks = live.filter((item) => typeof item.landmark === 'string').length;
    for (const item of live) {
      if (picks > cap) break;
      if (typeof item.landmark === 'string') continue;
      item.landmark = 'A fixture sentence long enough to pass the landmark length rule.';
      item.recommendedFor = 'Readers checking that the shelf cap holds';
      item.landmarkReviewed = '2026-09-24';
      picks += 1;
    }
  }, new RegExp(`${key}\\.json: ${cap + 1} landmarks on a shelf of \\d+ live entries — the cap is ${cap} `)]),
  // The 150 threshold itself: the same large shelf, cut below 150 live rows
  // by retiring rows that carry no pick, falls back to 6 and its 8 picks fail.
  ['a shelf that drops under 150 live rows falls back to a cap of 6', (_i, data) => {
    const shelf = shelfOf(data, 'learning-platforms');
    let live = shelf.items.filter((item) => item.status !== 'retired').length;
    for (const item of shelf.items) {
      if (live < 150) break;
      if (item.kind !== 'map-only' || item.status === 'retired' || typeof item.landmark === 'string') continue;
      item.status = 'retired';
      live -= 1;
    }
  }, /learning-platforms\.json: \d+ landmarks on a shelf of 149 live entries — the cap is 6 /],

  // ---- about: which Tools rows a Resources row is specifically about ----
  ['about outside the Resources pillar is rejected', (i) => {
    i.about = ['gptel'];
  }, /declares about outside the Resources pillar/],
  ['about must name a live row, with a near-miss hint', (_i, data) => {
    row(data, 'sqlbolt').about = ['gptl-el'];
  }, /sqlbolt about 'gptl-el' is not a live row — did you mean 'gptel'\?/],
  ['about naming a retired id says why and what replaced it', (_i, data) => {
    row(data, 'sqlbolt').about = ['windsurf'];
  }, /about 'windsurf' is not a live row — 'windsurf' was retired: .*replacedBy devin-desktop/],
  ['about must name a Tools row', (_i, data) => {
    row(data, 'sqlbolt').about = ['the-pragmatic-engineer'];
  }, /about 'the-pragmatic-engineer' is a row in data\/landscape-source\/resources\/blogs-newsletters\.json, not in the Tools pillar/],
  ['about may not name a lifecycle-retired tool', (_i, data) => {
    row(data, 'sqlbolt').about = ['github-spark'];
  }, /about 'github-spark' is lifecycle 'retired'/],
  ['about may not repeat a tool', (_i, data) => {
    row(data, 'sqlbolt').about = ['gptel', 'gptel'];
  }, /repeats about 'gptel'/],
  ['about is capped at three', (_i, data) => {
    row(data, 'sqlbolt').about = ['gptel', 'chatgpt', 'gemini-notebook', 'vercel-ai-sdk'];
  }, /about must be an array of 1-3 Tools row ids/],
  ['about cannot name itself', (_i, data) => {
    row(data, 'sqlbolt').about = ['sqlbolt'];
  }, /sqlbolt about cannot name itself/],
  ['a help forum may not declare about', (_i, data) => {
    row(data, 'github-community-discussions').about = ['chatgpt'];
  }, /github-community-discussions is a help forum and declares about/],
  ['a leaderboard is not about one tool', (_i, data) => {
    row(data, 'aider-llm-leaderboards').about = ['chatgpt'];
  }, /aider-llm-leaderboards has track 'coding-benchmarks' and declares about/],
  // The neighbour with no track at all. The message used to print "has track
  // 'undefined'"; the regex below cannot match that wording.
  ['a research row with no track is not about one tool, and says it has none', (_i, data) => {
    // Every research row carries a track since the 2026-09-24 reorganisation
    // (aicrowd, the old fixture, moved to Competitions), so the fixture removes
    // one to reach the no-track wording.
    const untracked = row(data, 'arxiv-cs-se');
    delete untracked.track;
    untracked.about = ['chatgpt'];
  }, /arxiv-cs-se has no track and declares about — on the research shelf only developer-studies or field-reports rows may/],
  ["about is refused when the resource IS the tool's own page", (_i, data) => {
    const resource = row(data, 'sqlbolt');
    resource.homepage = 'https://ai-sdk.dev/docs/';
    resource.about = ['vercel-ai-sdk'];
  }, /this row's homepage is vercel-ai-sdk's own links\.documentation .*same product generation, not same brand/],

  // ---- replacedBy: the live successor of a lifecycle-retired row ----
  ['replacedBy on a row a reader can still use is rejected', (i) => {
    i.replacedBy = 'chatgpt';
  }, /declares replacedBy but is not lifecycle 'retired'/],
  ['replacedBy must name a live row, with a near-miss hint', (_i, data) => {
    row(data, 'github-spark').replacedBy = 'chatgtp';
  }, /github-spark replacedBy 'chatgtp' is not a live row — did you mean 'chatgpt'\?/],
  ['replacedBy naming a tombstone says why it left', (_i, data) => {
    row(data, 'github-spark').replacedBy = 'rwaq';
  }, /replacedBy 'rwaq' is not a live row — 'rwaq' was retired/],
  ['replacedBy naming another retired row is rejected', (_i, data) => {
    row(data, 'github-spark').replacedBy = 'llm-guard';
  }, /replacedBy 'llm-guard' is not a live row — it is lifecycle 'retired' too/],
  ['replacedBy cannot name itself', (_i, data) => {
    row(data, 'github-spark').replacedBy = 'github-spark';
  }, /github-spark replacedBy cannot name itself/],
  // NAME LANGUAGE (2026-11-01): the language a row's name is written in, a
  // closed-set code; it was an EXPLICIT map of row ids in src/lib/nameLanguage.ts.
  ['a name language outside the closed list is rejected', (i) => {
    i.nameLanguage = 'zh-CN';
  }, /nameLanguage "zh-CN" is not a code in src\/data\/languageLabels\.json — /],
  ['a name language must be one code', (i) => {
    i.nameLanguage = ['zh-Hans'];
  }, /nameLanguage \["zh-Hans"\] is not a code in src\/data\/languageLabels\.json/],
  ['unknown exact language is rejected', (i) => {
    i.languageCodes = ['xx-test'];
    i.languageEvidence = {url: 'https://example.com/languages', checked: '2026-08-15'};
  }, /language code 'xx-test' is not in/],
  ['exact languages need evidence', (i) => {
    i.languageCodes = ['en'];
    delete i.languageEvidence;
  }, /languageCodes needs languageEvidence/],
  ['learning language stays on learning routes', (i) => {
    i.languageCodes = ['en'];
    i.languageEvidence = {url: 'https://example.com/languages', checked: '2026-08-15'};
  }, /declares learning language outside Resources or sponsored training/],
  ['access classification stays in opportunities', (i) => {
    i.lifecycle = 'open';
    i.access = {
      region: 'Worldwide',
      account: 'free',
      url: 'https://example.com/access',
      checked: '2026-08-15',
    };
  }, /declares access outside the opportunities pillar/],
  ['unknown access account is rejected', (_i, data) => {
    const item = targetOpportunity(data);
    item.lifecycle = 'open';
    item.access = {
      region: 'Brazil',
      countries: ['Brazil'],
      account: 'sometimes',
      url: 'https://example.com/access',
      checked: '2026-08-15',
    };
  }, /access\.account 'sometimes' not in/],
  ['scope words cannot masquerade as exact countries', (_i, data) => {
    const item = targetOpportunity(data);
    item.lifecycle = 'open';
    item.access = {
      region: 'Worldwide',
      countries: ['Global'],
      account: 'free',
      url: 'https://example.com/access',
      checked: '2026-08-15',
    };
  }, /access country 'Global' is a scope, not an exact country/],
  ['structured access needs an intake status', (_i, data) => {
    const item = targetOpportunity(data);
    delete item.lifecycle;
    item.access = {
      region: 'Kenya',
      countries: ['Kenya'],
      account: 'application',
      url: 'https://example.com/access',
      checked: '2026-08-15',
    };
  }, /structured access needs a lifecycle status/],
  // The topic axis is a promise the filter makes ("pick what you want to
  // learn"). These four controls are what stop it becoming a promise the data
  // does not keep: an untagged learning entry, an invented topic, a padded
  // list, and a topic on a pillar the filter does not cover.
  ['learning entry cannot go untagged', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    const shelf = resources.subcategories.find((s) =>
      s.items.some((i) => i.status !== 'retired'),
    );
    delete shelf.items.find((i) => i.status !== 'retired').topics;
  }, /has no topics/],
  ['unknown topic is rejected', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    resources.subcategories[0].items[0].topics = ['vibe-coding'];
  }, /topic 'vibe-coding' not in/],
  ['topic list cannot be padded', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    resources.subcategories[0].items[0].topics = [
      'ai-agents', 'prompt-engineering', 'machine-learning', 'web-development',
    ];
  }, /at most 3, or the filter stops discriminating/],
  // Reversed 2026-07-31: topics now span all three pillars, so the control
  // that mattered is the opposite one — any entry, in any pillar, that carries
  // no topic is invisible to the topic filter while still rendering.
  // A route start that names a row living on ANOTHER shelf — what a merge or a
  // move leaves behind. Until 2026-09-18 only the post-build intents test saw
  // it, nine minutes into npm run check. The neighbouring positive is the
  // unmodified data, where every start resolves on its own shelf.
  ['a route start left behind by a move is caught before the build', (_i, data) => {
    const tools = data.categories.find((c) => c.key === 'tools');
    const frameworks = tools.subcategories.find((s) => s.key === 'agent-application-frameworks');
    const group = frameworks.intents.groups.find((g) => (g.starts ?? []).length > 0);
    group.starts = [...group.starts, 'mem0'];
  }, /starts at 'mem0', which is not a live row on this shelf: it now lives on data\/landscape-source\/tools\/agent-memory\.json/],
  // A row the catalogue WITHDREW is still in the shelf file, so it used to
  // pass this validator and fail nine minutes later in test:shelf-intents,
  // after a build. The message has to say which of the three it is: moved,
  // gone, or withdrawn in place.
  ['a route start at a lifecycle-retired row is caught before the build', (_i, data) => {
    const tools = data.categories.find((c) => c.key === 'tools');
    const frameworks = tools.subcategories.find((s) => s.key === 'agent-application-frameworks');
    const group = frameworks.intents.groups.find((g) => (g.starts ?? []).length > 0);
    const start = group.starts[0];
    const row = frameworks.items.find((item) => item.id === start);
    row.lifecycle = 'retired';
    row.lifecycleEvidence = {url: row.homepage, checked: '2026-09-18'};
    delete row.landmark;
    delete row.recommendedFor;
    delete row.landmarkReviewed;
  }, /which is not a live row on this shelf: it is lifecycle 'retired' — a route cannot start at a row the catalogue has withdrawn; start the group at a live row/],
  ['a route start naming a retired id says what replaced it', (_i, data) => {
    const tools = data.categories.find((c) => c.key === 'tools');
    const frameworks = tools.subcategories.find((s) => s.key === 'agent-application-frameworks');
    const group = frameworks.intents.groups.find((g) => (g.starts ?? []).length > 0);
    group.starts = [...group.starts, 'litellm-proxy'];
  }, /starts at 'litellm-proxy', which is not a live row on this shelf: 'litellm-proxy' was retired: .*replacedBy litellm/],
  ['a tool with no topics is rejected', (_i, data) => {
    const tools = data.categories.find((c) => c.key === 'tools');
    for (const shelf of tools.subcategories) {
      const target = shelf.items.find((x) => x.status !== 'retired');
      if (target) {
        delete target.topics;
        return;
      }
    }
    throw new Error('no tools entry to strip');
  }, /has no topics/],
  // Level: same contract as topics. A learning entry that declares no level
  // renders on the map and answers no level filter, which is the exact
  // silent-omission failure these controls exist to catch.
  ['learning entry cannot go levelless', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    for (const shelf of resources.subcategories) {
      const target = shelf.items.find(
        (i) => i.kind === 'map-only' && i.status !== 'retired',
      );
      if (target) {
        delete target.level;
        return;
      }
    }
    throw new Error('no map-only resources entry to strip');
  }, /is a learning entry with no level/],
  ['unknown level is rejected', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    for (const shelf of resources.subcategories) {
      const target = shelf.items.find((i) => i.kind === 'map-only');
      if (target) {
        target.level = 'expert';
        return;
      }
    }
    throw new Error('no map-only resources entry to mutate');
  }, /level 'expert' not in/],
  ['level outside the resources pillar is rejected', (i) => {
    i.level = 'newcomer';
  }, /declares a level outside the 'resources' pillar/],
  ['hub rows may not restate a level', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    for (const shelf of resources.subcategories) {
      const target = shelf.items.find((i) => i.kind === 'hub');
      if (target) {
        target.level = 'newcomer';
        return;
      }
    }
    throw new Error('no hub resources entry to mutate');
  }, /declares a level — that belongs in the page's front matter/],
  // Scope: the course-versus-library split. Same contract again — an entry
  // without one renders and answers no filter, and the reader cannot tell a
  // six-module course from a 900-course subscription.
  ['learning entry cannot go scopeless', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    for (const shelf of resources.subcategories) {
      const target = shelf.items.find((i) => i.status !== 'retired');
      if (target) {
        delete target.scope;
        return;
      }
    }
    throw new Error('no resources entry to strip');
  }, /is a learning entry with no scope/],
  ['unknown scope is rejected', (_i, data) => {
    const resources = data.categories.find((c) => c.key === 'resources');
    resources.subcategories[0].items[0].scope = 'bundle';
  }, /scope 'bundle' not in/],
  ['scope outside the resources pillar is rejected', (i) => {
    i.scope = 'course';
  }, /declares a scope outside the 'resources' pillar/],
  ['the single-exam exception cannot turn a whole academy into one lesson', (_i, data) => {
    const item = shelfOf(data, 'learning-platforms').items.find(item => item.kind === 'map-only' && item.track === 'online-academies');
    if (!item) throw new Error('no academy fixture');
    item.scope = 'single';
  }, /scope 'single' belongs on/],
  ['shelf needs a group', (_i, data) => {
    delete data.categories[0].subcategories[0].group;
  }, /subcategory missing key\/label\/group/],
  ['shelf group must be declared', (_i, data) => {
    data.categories[0].subcategories[0].group = 'imaginary-group';
  }, /group 'imaginary-group' is not declared/],
  ['fourth top-level pillar is rejected', (_i, data) => {
    data.categories.push({
      key: 'courses',
      label: 'Courses',
      description: 'An obsolete fourth pillar.',
      groups: [{
        key: 'all',
        label: 'All',
        description: 'An obsolete group.',
      }],
      subcategories: [],
    });
  }, /unexpected top-level pillar 'courses'/],
  ['required pillar cannot disappear', (_i, data) => {
    data.categories = data.categories.filter((category) => category.key !== 'resources');
  }, /missing required top-level pillar 'resources'/],
];

const HUB_CASES = [
  ['a hub row may not carry madeBy — its page owns it', (i) => { i.madeBy = 'university'; },
    /declares madeBy — a hub row's publisher is its page's `made_by` front matter/],
  // A hub row's name is its page's title, and no hub row needs a recorded
  // name language today (2026-11-01): the field is map-only until one does.
  ['a hub row may not carry nameLanguage', (i) => { i.nameLanguage = 'ja'; },
    /hub item .* has unknown field\(s\) nameLanguage/],
  ['hub unknown link kind', (i) => {
    i.links = {twitter: 'https://example.com/account'};
    i.linksChecked = '2026-07-29';
  }, /hub item .* link kind 'twitter' not in/],
  ['hub link must use https', (i) => {
    i.links = {documentation: 'http://example.com/docs'};
    i.linksChecked = '2026-07-29';
  }, /hub item .* links\.documentation must be an https URL/],
  ['hub link cannot carry tracking', (i) => {
    i.links = {pricing: 'https://example.com/pricing?utm_source=hub'};
    i.linksChecked = '2026-07-29';
  }, /hub item .* links\.pricing carries tracking or referral parameters/],
  ['hub destination cannot carry two labels', (i) => {
    i.links = {
      documentation: 'https://example.com/reference/',
      pricing: 'https://example.com/reference',
    };
    i.linksChecked = '2026-07-29';
  }, /hub item .* links\.pricing duplicates links\.documentation/],
  ['hub typed links need a check date', (i) => {
    i.links = {repository: 'https://example.com/repository'};
    delete i.linksChecked;
  }, /hub item .* publishes typed links but has no linksChecked date/],
  ['hub link check date needs typed links', (i) => {
    delete i.links;
    i.linksChecked = '2026-07-29';
  }, /hub item .* has linksChecked but publishes no typed links/],
  ['hub unknown field is rejected', (i) => {
    i.lifecyle = 'open';
  }, /unknown field\(s\) lifecyle/],
  ['hub bad deployment value', (i) => {
    i.deployment = 'cloud';
  }, /deployment 'cloud' not in/],
  ['hub adoption under the floor is rejected', (i) => {
    i.adoption = {
      signal: 'github-stars',
      value: 12,
      evidence: {url: 'https://github.com/example/example', checked: '2026-08-20'},
    };
  }, /is under the published floor of 20000/],
  ['hub hosted cannot be on-device', (i) => {
    i.deployment = 'hosted';
    i.inferenceLocation = 'on-device';
  }, /cannot keep the work on your machine/],
  // Checked for map-only rows only until 2026-09-18: a typo on a hub stub
  // rendered the row under "Not yet grouped" and passed.
  ['hub track outside the vocabulary is rejected', (i) => {
    i.track = 'chat-assistant';
  }, /track 'chat-assistant' is not in the published vocabulary.*did you mean 'chat-assistants'\?/],
  ['hub replacedBy while its page is open is rejected', (i) => {
    i.replacedBy = 'gemini-notebook';
  }, /declares replacedBy but is not lifecycle 'retired'/],
];

// The registry, data/retired-ids.json, replaced EXCLUDED_MAP_IDS on
// 2026-09-18. Each case tampers with the registry (returning null deletes the
// file) against the pristine data.
const REGISTRY_CASES = [
  ['the registry cannot go missing', () => null, /data\/retired-ids\.json is missing/],
  ['the registry keeps a closed top-level key set', (r) => {
    r.formerIds = {};
  }, /unknown top-level key 'formerIds'/],
  ['a registry entry keeps a closed key set', (r) => {
    r.landscape.windsurf.formerName = 'Codeium Windsurf';
  }, /landscape\.windsurf: unknown field 'formerName'/],
  ['a registry entry needs a reason a contributor can check', (r) => {
    r.landscape['roo-code'].reason = 'archived';
  }, /landscape\.roo-code: reason must be 20-300 characters/],
  ['a registry removed date prints its value and the format', (r) => {
    r.landscape.rwaq.removed = 'July 2026';
  }, /landscape\.rwaq: removed 'July 2026' is not a YYYY-MM-DD date/],
  ['registry replacedBy must name a live row, with a near-miss hint', (r) => {
    r.landscape.windsurf.replacedBy = 'devin-destop';
  }, /landscape\.windsurf: replacedBy 'devin-destop' is not a live row — did you mean 'devin-desktop'\?/],
  ['registry replacedBy may not name a lifecycle-retired row', (r) => {
    r.landscape.windsurf.replacedBy = 'github-spark';
  }, /landscape\.windsurf: replacedBy 'github-spark' is not a live row — it is lifecycle 'retired'/],
  ['registry replacedBy may not end on another retired id', (r) => {
    r.landscape.windsurf.replacedBy = 'codeium';
  }, /landscape\.windsurf: replacedBy 'codeium' is not a live row — it is itself retired/],
  // The filing mistake, presented to the validator exactly as the case above:
  // the row is staying and the REGISTRY entry is wrong, so the message has to
  // offer that exit too — `replacedBy` on the row itself, not a rename.
  ['a registered id may not be a live map-only row', (r) => {
    r.landscape.gptel = {name: 'gptel', reason: 'Fixture: registering a live id must fail.'};
  }, /gptel is a live row and is also registered in data\/retired-ids\.json — 'gptel' was retired.*a staying row names its successor with `replacedBy` on the row itself/],
  ['a registered id may not be a live hub slug', (r) => {
    r.landscape.chatgpt = {name: 'ChatGPT', reason: 'Fixture: registering a live hub slug must fail.'};
  }, /hub item \/docs\/tools\/chat-assistants\/chatgpt is a live row and is also registered in data\/retired-ids\.json/],
  ['a tombstone must say in the registry why it left', (r) => {
    delete r.landscape.rwaq;
  }, /tombstone 'rwaq' \(status: "retired"\) has no entry in data\/retired-ids\.json/],
  // Retired SHELF keys (2026-09-24). A shelf key is a public address —
  // /learning?kind=, /landscape#<pillar>-<key>, #shelf-group-<key>-<g> — so the
  // registry holds old ones and the pages forward them.
  ['a retired shelf is keyed <pillar>/<key>', (r) => {
    r.shelves.courses = {name: 'Courses', reason: 'Fixture: a bare key must be refused.', removed: '2026-09-24'};
  }, /shelves\.courses: a retired shelf is keyed "<pillar>\/<shelf key>"/],
  ['a retired shelf key needs its removed date', (r) => {
    r.shelves['resources/old-courses'] = {
      name: 'Old courses',
      reason: 'Fixture: a retired shelf without a date must be refused.',
      replacedBy: 'resources/courses-you-can-finish',
    };
  }, /shelves\.resources\/old-courses: removed undefined is not a YYYY-MM-DD date/],
  ['a live shelf may not be registered as retired', (r) => {
    r.shelves['tools/general-assistants'] = {
      name: 'General assistants',
      reason: 'Fixture: registering a live shelf key must fail.',
      removed: '2026-09-24',
    };
  }, /shelves\.tools\/general-assistants: 'tools\/general-assistants' is a live shelf and is also registered as retired/],
  ['a retired shelf key may not be live in another pillar', (r) => {
    r.shelves['tools/books'] = {
      name: 'Books',
      reason: 'Fixture: the bare key is live on Resources, so ?kind=books would be forwarded.',
      removed: '2026-09-24',
    };
  }, /shelves\.tools\/books: the bare key 'books' is live as resources\/books/],
  ['a retired shelf must reach a live shelf, with a near-miss hint', (r) => {
    r.shelves['resources/old-courses'] = {
      name: 'Old courses',
      reason: 'Fixture: replacedBy names a misspelt shelf.',
      removed: '2026-09-24',
      replacedBy: 'resources/courses-you-can-finsh',
    };
  }, /shelves\.resources\/old-courses: replacedBy 'resources\/courses-you-can-finsh' reaches no live shelf — did you mean 'resources\/courses-you-can-finish'\?/],
  ['a bare shelf key is registered in one pillar only', (r) => {
    r.shelves['tools/old-guides'] = {name: 'Old guides', reason: 'Fixture: the same bare key retired on Tools.', removed: '2026-09-24'};
    r.shelves['resources/old-guides'] = {name: 'Old guides', reason: 'Fixture: the same bare key retired on Resources.', removed: '2026-09-24'};
  }, /shelves tools\/old-guides and resources\/old-guides share the bare key 'old-guides'|shelves resources\/old-guides and tools\/old-guides share the bare key 'old-guides'/],
  ['a retired shelf chain may not loop', (r) => {
    r.shelves['resources/old-a'] = {name: 'A', reason: 'Fixture: a forwards to b, b back to a.', removed: '2026-09-24', replacedBy: 'resources/old-b'};
    r.shelves['resources/old-b'] = {name: 'B', reason: 'Fixture: b forwards to a, a back to b.', removed: '2026-09-24', replacedBy: 'resources/old-a'};
  }, /shelves\.resources\/old-a: replacedBy loops \(resources\/old-a -> resources\/old-b -> resources\/old-a\)/],
  // Retired GROUP keys (2026-11-11). /landscape?pillar=&group= and
  // /landscape#<pillar>-<group> carry a group key, so one that leaves is
  // registered, never reused, and forwarded inside its own pillar.
  ['a retired group is keyed <pillar>/<key>', (r) => {
    r.groups['old-group'] = {name: 'Old group', reason: 'Fixture: a bare key must be refused.', removed: '2026-11-11'};
  }, /groups\.old-group: a retired group is keyed "<pillar>\/<group key>"/],
  ['a retired group key needs its removed date', (r) => {
    r.groups['tools/old-group'] = {name: 'Old group', reason: 'Fixture: a retired group without a date must be refused.', replacedBy: `tools/${liveToolsGroup}`};
  }, /groups\.tools\/old-group: removed undefined is not a YYYY-MM-DD date/],
  ['a live group may not be registered as retired', (r) => {
    r.groups[`tools/${liveToolsGroup}`] = {name: 'A live group', reason: 'Fixture: registering a live group key must fail.', removed: '2026-11-11'};
  }, /groups\.tools\/[a-z-]+: 'tools\/[a-z-]+' is a live group and is also registered as retired/],
  ['a retired group key may not be a live shelf of its pillar', (r) => {
    r.groups['tools/general-assistants'] = {name: 'Assistants', reason: 'Fixture: /landscape gives a shelf and a group one id.', removed: '2026-11-11'};
  }, /groups\.tools\/general-assistants: 'tools\/general-assistants' is a live shelf/],
  ['a retired group must reach a live group', (r) => {
    r.groups['tools/old-group'] = {name: 'Old group', reason: 'Fixture: replacedBy names no group at all.', removed: '2026-11-11', replacedBy: 'tools/no-such-group'};
  }, /groups\.tools\/old-group: replacedBy 'tools\/no-such-group' reaches no live group/],
  ['a retired group forwards inside its own pillar', (r) => {
    r.groups['resources/old-group'] = {name: 'Old group', reason: 'Fixture: the address carries the pillar.', removed: '2026-11-11', replacedBy: `tools/${liveToolsGroup}`};
  }, /groups\.resources\/old-group: replacedBy reaches 'tools\/[a-z-]+', a group of another pillar/],
  ['a retired group chain may not loop', (r) => {
    r.groups['tools/old-a'] = {name: 'A', reason: 'Fixture: a forwards to b, b back to a.', removed: '2026-11-11', replacedBy: 'tools/old-b'};
    r.groups['tools/old-b'] = {name: 'B', reason: 'Fixture: b forwards to a, a back to b.', removed: '2026-11-11', replacedBy: 'tools/old-a'};
  }, /groups\.tools\/old-a: replacedBy loops \(tools\/old-a -> tools\/old-b -> tools\/old-a\)/],
];

// Registry changes that must PASS, for the same reason as POSITIVE_CASES.
const REGISTRY_POSITIVE_CASES = [
  ['a retired group chain is followed to its live end', (r) => {
    r.groups['tools/old-a'] = {name: 'A', reason: 'Fixture: renamed twice, followed to the live key.', removed: '2026-11-01', replacedBy: 'tools/old-b'};
    r.groups['tools/old-b'] = {name: 'B', reason: 'Fixture: the second rename, onto the live key.', removed: '2026-11-11', replacedBy: `tools/${liveToolsGroup}`};
    r.groups['tools/old-gone'] = {name: 'Gone', reason: 'Fixture: retired with no successor at all.', removed: '2026-11-11'};
  }],
  ['a retired shelf chain is followed to its live end', (r) => {
    r.shelves['resources/old-a'] = {name: 'A', reason: 'Fixture: renamed twice, followed to the live key.', removed: '2026-09-01', replacedBy: 'resources/old-b'};
    r.shelves['resources/old-b'] = {name: 'B', reason: 'Fixture: the second rename, onto the live key.', removed: '2026-09-24', replacedBy: 'resources/courses-you-can-finish'};
    r.shelves['tools/old-gone'] = {name: 'Gone', reason: 'Fixture: retired with no successor at all.', removed: '2026-09-24'};
  }],
];

// data/track-exemptions.json names the SHELF KEY its reason was written about
// (2026-09-24; it used to be the label, which nothing checked). Select a live
// exemption: correcting a placement must not require retaining a stale one
// merely to keep this negative control alive.
const exemptionFixture = Object.entries(JSON.parse(pristineExemptions).items).find(([id, entry]) =>
  JSON.parse(pristine).categories.some((category) => category.subcategories.some((shelf) =>
    shelf.key === entry.shelf && shelf.items.some((item) => (item.kind === 'hub' ? item.permalink.split('/').filter(Boolean).at(-1) : item.id) === id),
  )),
);
if (!exemptionFixture) throw new Error('no live track-exemption fixture remains');
const [exemptionId, exemption] = exemptionFixture;
const otherShelf = JSON.parse(pristine).categories.flatMap((category) => category.subcategories).find((shelf) => shelf.key !== exemption.shelf).key;
const EXEMPTION_CASES = [
  ['an exemption names a shelf key, not a label', (x) => {
    x.items[exemptionId].shelf = 'Not a shelf key';
  }, new RegExp(`track-exemptions: ${exemptionId} names shelf 'Not a shelf key', which is not a shelf key`)],
  ['an exemption is re-read when its row moves', (x) => {
    x.items[exemptionId].shelf = otherShelf;
  }, new RegExp(`track-exemptions: ${exemptionId} is exempted on '${otherShelf}' but now sits on '${exemption.shelf}'`)],
];

// Changes that must PASS. Every rule above could be satisfied by a validator
// that rejects everything, so each new relationship field is also shown
// accepting its legal shape.
const POSITIVE_CASES = [
  ['one certification exam keeps its single scope on the certification route', data => {
    const item = shelfOf(data, 'learning-platforms').items.find(item => item.kind === 'map-only' && item.track === 'certification-exams');
    if (!item) throw new Error('no certification route fixture');
    item.scope = 'single';
  }],
  ['a recorded whole-applicant-location exclusion', data => { accessRow(data).access.excludedCountries = ['Cuba']; }],
  ['a recorded name language from the closed list', (data) => { target(data).nameLanguage = 'zh-Hant'; }],
  ['a recorded access.audience', (data) => {
    accessRow(data).access.audience = ['students', 'educators'];
  }],
  // topicsAnyFirst with n = 3 is topicsAny for rows that carry 1-3 topics, so
  // converting a shelf's topicsAny clauses must change nothing — starts
  // included. Since 2026-09-24 the class shelf routes most groups by
  // topicsAnyFirst already, so the conversion applies to every group whose
  // clause is still a bare topicsAny (a match may hold one topicsAnyFirst, so
  // a group that already has one keeps its topicsAny).
  ['topicsAnyFirst over a whole shelf', (data) => {
    let converted = 0;
    for (const group of shelfOf(data, 'university-class-materials').intents.groups) {
      if (!group.match.topicsAny || group.match.topicsAnyFirst) continue;
      const {topicsAny, ...rest} = group.match;
      group.match = {...rest, topicsAnyFirst: {topics: topicsAny, n: 3}};
      converted += 1;
    }
    if (converted === 0) throw new Error('fixture: no topicsAny group left on the class shelf — pick another shelf for this case');
  }],
  // A cost clause listing every cost excludes nothing.
  ['a cost clause that keeps every row', (data) => {
    groupOf(data, 'courses-you-can-finish', 'short-courses').match.cost = [
      'free', 'free-tier', 'freemium', 'student', 'paid', 'unknown',
    ];
  }],
  ['madeBy from the vocabulary on a map-only row', (data) => {
    target(data).madeBy = 'university';
  }],
  ['about naming live tools, map-only and hub', (data) => {
    row(data, 'sqlbolt').about = ['gptel', 'chatgpt'];
  }],
  ['about on a developer study', (data) => {
    row(data, 'ai-impact-development-speed-rct').about = ['chatgpt'];
  }],
  ['replacedBy from a lifecycle-retired row to a live one', (data) => {
    row(data, 'github-spark').replacedBy = 'chatgpt';
  }],
];

// A hub row's lifecycle is its page's access_status, so the lifecycle rules
// for hub rows need the page changed too. The optional fourth element changes
// the data alongside the page.
const retirePage = (text) => {
  if (!/^access_status:.*$/m.test(text)) throw new Error('fixture hub page has no access_status line');
  return text.replace(/^access_status:.*$/m, 'access_status: retired');
};
const DOC_CASES = [
  ['marketing language in a hub description', (text) => (
    text.replace(
      /^description:.*$/m,
      'description: An AI-first code editor with repository context.',
    )
  ), /landscape card description uses merit language 'AI-first'/],
  ['landmark on a hub row whose page is retired is rejected', retirePage,
    /chatgpt is lifecycle 'retired' and carries a landmark/],
  ['a hub row whose page is retired may name its successor', retirePage, '__EXPECT_PASS__', (data) => {
    const hub = row(data, 'chatgpt');
    delete hub.landmark;
    delete hub.recommendedFor;
    delete hub.landmarkReviewed;
    hub.replacedBy = 'gemini-notebook';
    // Courses whose `about` names chatgpt would now point at a retired tool,
    // which the validator refuses (the case above proves it). Retiring a tool
    // for real means re-pointing those edges first; this positive case does
    // the same so it tests only the successor rule.
    for (const category of data.categories) {
      for (const shelf of category.subcategories) {
        for (const item of shelf.items) {
          if (Array.isArray(item.about) && item.about.includes('chatgpt')) {
            item.about = item.about.filter((id) => id !== 'chatgpt');
            if (item.about.length === 0) delete item.about;
          }
        }
      }
    }
  }],
];

function runValidator() {
  try {
    // stdout on a pass too: the warning cases read the notes a passing run prints.
    const out = execFileSync('node', [path.join(tmp, 'scripts', 'validate-landscape.mjs')],
      {encoding: 'utf8', cwd: tmp, stdio: ['ignore', 'pipe', 'pipe']});
    return {ok: true, out};
  } catch (err) {
    return {ok: false, out: `${err.stdout ?? ''}${err.stderr ?? ''}`};
  }
}

// The positive control runs FIRST. Every case below re-runs the validator
// over this same working tree, so a pre-existing error in it fails all of
// them AND prints "REGRESSED — the schema rejects its canonical data": a
// maintainer whose own edit is the problem reads that as having broken the
// schema harness, and then scrolls four "expected a pass, got <your unrelated
// error>" lines looking for it. Fix the tree first; then the per-rule sweep
// means something. The REGRESSED wording below is kept for the case it was
// written for — canonical data that stopped validating with no local edits.
{
  const control = runValidator();
  if (!control.ok) {
    console.error(
      "landscape schema controls: the working tree's data does not validate, so the positive controls cannot run. Fix these first (`npm run validate:landscape`):",
    );
    // The validator's own error list, without the notes it prints on the way
    // (tile counts, landmark shares): those are not what is wrong.
    const lines = control.out.split('\n');
    const from = lines.findIndex((line) => /^Landscape validation failed/.test(line));
    console.error((from === -1 ? lines : lines.slice(from)).join('\n').trim());
    process.exit(1);
  }
}

let failures = [];
for (const [label, mutate, expect] of CASES) {
  const data = JSON.parse(pristine);
  mutate(target(data), data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const {ok, out} = runValidator();
  const matched = !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
for (const [label, mutate, expect] of HUB_CASES) {
  const data = JSON.parse(pristine);
  mutate(targetHub(data), data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const {ok, out} = runValidator();
  const matched = !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
const hubDocItem = targetHub(JSON.parse(pristine));
const hubDocFile = path.join(
  tmp,
  `${hubDocItem.permalink.replace(/^\/docs\//, 'docs/')}.md`,
);
const pristineHubDoc = fs.readFileSync(hubDocFile, 'utf8');
for (const [label, mutate, expect, mutateData] of DOC_CASES) {
  const data = JSON.parse(pristine);
  if (mutateData) mutateData(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  fs.writeFileSync(hubDocFile, mutate(pristineHubDoc));
  const {ok, out} = runValidator();
  const matched = expect === '__EXPECT_PASS__' ? ok : !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(
      expect === '__EXPECT_PASS__'
        ? `        expected a pass, got ${out.split('\n').filter(Boolean).slice(-2).join(' / ')}`
        : `        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`,
    );
  }
}
fs.writeFileSync(hubDocFile, pristineHubDoc);
for (const [label, mutateRegistry, expect] of REGISTRY_CASES) {
  fs.writeFileSync(dataFile, pristine);
  const registry = JSON.parse(pristineRegistry);
  if (mutateRegistry(registry) === null) fs.rmSync(registryFile);
  else fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
  const {ok, out} = runValidator();
  fs.writeFileSync(registryFile, pristineRegistry);
  const matched = !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
// A shelf no docs page mounts (2026-09-24): checked before the build with the
// build's own rule (plugins/lib/shelf-mounts.js). The control drops the one
// import that mounts some shelf, so its <ShelfLandscape> binding no longer
// resolves — the way a rename that forgot its section page looks.
const MOUNT_CASES = [];
{
  const {shelfMountsIn} = createRequire(import.meta.url)(path.join(tmp, 'plugins', 'lib', 'shelf-mounts.js'));
  const docsDir = path.join(tmp, 'docs');
  const walkDocs = (dir) =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walkDocs(full) : /\.mdx?$/.test(entry.name) ? [full] : [];
    });
  const pagesFor = new Map();
  for (const full of walkDocs(docsDir).sort()) {
    for (const key of shelfMountsIn(fs.readFileSync(full, 'utf8')).rendered) {
      pagesFor.set(key, [...(pagesFor.get(key) ?? []), full]);
    }
  }
  const data = JSON.parse(pristine);
  const only = data.categories
    .flatMap((category) => category.subcategories.map((sub) => [category.key, sub.key]))
    .find(([, key]) => (pagesFor.get(key) ?? []).length === 1);
  if (!only) throw new Error('no shelf is mounted by exactly one docs page — pick another mount control');
  const [pillar, key] = only;
  const file = pagesFor.get(key)[0];
  MOUNT_CASES.push([
    `a shelf no docs page mounts (${pillar}/${key})`,
    file,
    (text) => {
      const next = text.replace(new RegExp(`^import\\s+\\w+\\s+from\\s+['"][^'"]*shelf-${key}\\.json['"];?\\s*$`, 'm'), '');
      if (next === text) throw new Error(`the mount control found no import of shelf-${key}.json in ${file}`);
      return next;
    },
    new RegExp(`shelf '${pillar}/${key}' is mounted by no docs page`),
  ]);
}
for (const [label, file, mutateDoc, expect] of MOUNT_CASES) {
  fs.writeFileSync(dataFile, pristine);
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, mutateDoc(original));
  const {ok, out} = runValidator();
  fs.writeFileSync(file, original);
  const matched = !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
for (const [label, mutateExemptions, expect] of EXEMPTION_CASES) {
  fs.writeFileSync(dataFile, pristine);
  const exemptions = JSON.parse(pristineExemptions);
  mutateExemptions(exemptions);
  fs.writeFileSync(exemptionFile, JSON.stringify(exemptions, null, 2));
  const {ok, out} = runValidator();
  fs.writeFileSync(exemptionFile, pristineExemptions);
  const matched = !ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label}`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a rejection matching ${expect}, got ${ok ? 'a PASS' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
for (const [label, mutateRegistry] of REGISTRY_POSITIVE_CASES) {
  fs.writeFileSync(dataFile, pristine);
  const registry = JSON.parse(pristineRegistry);
  mutateRegistry(registry);
  fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
  const {ok, out} = runValidator();
  fs.writeFileSync(registryFile, pristineRegistry);
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label} (must be accepted)`);
  if (!ok) {
    failures.push(label);
    console.log(`        expected a pass, got ${out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}
for (const [label, mutate] of POSITIVE_CASES) {
  const data = JSON.parse(pristine);
  mutate(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const {ok, out} = runValidator();
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label} (must be accepted)`);
  if (!ok) {
    failures.push(label);
    console.log(`        expected a pass, got ${out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}

// Warnings (2026-09-24): the run must PASS and still print the named note.
// A pick sentence copied from its row's summary tells a card reader the same
// thing twice; that is reported, not refused, so both halves are asserted.
const WARNING_CASES = [
  ['a pick that repeats its summary passes with a warning naming it', (data) => {
    const pytest = row(data, 'pytest');
    pytest.landmark = pytest.summary;
  }, /warning: \d+ landmark\(s\) share 60%\+ of their content words with the row's summary[^\n]*\bpytest \(100%\)/],
];
for (const [label, mutate, expect] of WARNING_CASES) {
  const data = JSON.parse(pristine);
  mutate(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const {ok, out} = runValidator();
  const matched = ok && expect.test(out);
  console.log(`  ${matched ? 'PASS' : 'FAIL'}  ${label} (must pass and warn)`);
  if (!matched) {
    failures.push(label);
    console.log(`        expected a pass whose notes match ${expect}, got ${ok ? 'a pass without that note' : out.split('\n').filter(Boolean).slice(-2).join(' / ')}`);
  }
}

// Positive control: the real v2 hierarchy and metadata must pass.
fs.writeFileSync(dataFile, pristine);
fs.writeFileSync(hubDocFile, pristineHubDoc);
fs.writeFileSync(registryFile, pristineRegistry);
const clean = runValidator();
const total =
  CASES.length +
  HUB_CASES.length +
  DOC_CASES.length +
  REGISTRY_CASES.length +
  MOUNT_CASES.length +
  EXEMPTION_CASES.length +
  REGISTRY_POSITIVE_CASES.length +
  POSITIVE_CASES.length +
  WARNING_CASES.length;
console.log(
  `\n  ${total - failures.length}/${total} schema rules proven able to reject (or, for the positive cases, to accept)`,
);
console.log(`  unmodified data: ${clean.ok ? 'passes the positive control' : 'REGRESSED — the schema rejects its canonical data'}`);

if (failures.length || !clean.ok) {
  console.error('\nlandscape schema control test FAILED');
  process.exit(1);
}
console.log('\nlandscape schema controls pass');
