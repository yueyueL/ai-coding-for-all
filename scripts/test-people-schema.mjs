// Negative controls for scripts/validate-people.mjs.
//
// Each case injects ONE violation into a throwaway copy of the tree and asserts
// the validator rejects it with the expected message; then the unmodified copy
// must still pass.
//
//   node scripts/test-people-schema.mjs
//
// Why this file exists: every checker written in this repository has been wrong
// on its first run, and a validator whose rules never fire looks exactly like a
// clean dataset. The rules that matter most here are the ones that keep the
// directory factual — merit language, popularity-as-a-reason, evidence count —
// and those are the easiest to get subtly wrong, because a regex that matches
// nothing reports success.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {peopleBalanceWarnings} from './lib/people-balance.mjs';
import {peopleCountsByLanguage} from './generate-people-topics.mjs';

const projectRoot = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'people-schema-'));
process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));

// plugins/lib holds url-identity.js, which the validator imports relative to
// its own location. The validator that runs is the COPY in the tree, so that
// data/retired-ids.json — resolved from the script's directory, not the
// working directory — is the copy these cases can tamper with.
for (const rel of ['data', 'scripts', 'src', 'plugins/lib']) {
  const from = path.join(projectRoot, rel);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(tmp, rel), {recursive: true});
}
{
  const avatars = path.join(projectRoot, 'static', 'people-avatars');
  if (fs.existsSync(avatars)) {
    fs.cpSync(avatars, path.join(tmp, 'static', 'people-avatars'), {recursive: true});
  }
}
// Read-only, and only for a hub row's `source:` in the works cases, so a link
// rather than a 3.6 MB copy.
fs.symlinkSync(path.join(projectRoot, 'docs'), path.join(tmp, 'docs'));

const dataFile = path.join(tmp, 'data', 'people.json');
const pristine = fs.readFileSync(dataFile, 'utf8');
const registryFile = path.join(tmp, 'data', 'retired-ids.json');
const pristineRegistry = fs.readFileSync(registryFile, 'utf8');
const landscape = JSON.parse(fs.readFileSync(path.join(tmp, 'data', 'landscape.json'), 'utf8'));

function run() {
  try {
    const stdout = execFileSync('node', [path.join(tmp, 'scripts', 'validate-people.mjs')], {
      cwd: tmp,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return {code: 0, output: stdout};
  } catch (error) {
    return {code: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}`};
  }
}

let failures = 0;
// `mutateRegistry`, when given, tampers with data/retired-ids.json for the
// one case; both files are restored afterwards whatever happened.
const languageCountsFile = path.join(tmp, 'src', 'data', 'peopleCountsByLanguage.json');
const pristineLanguageCounts = fs.readFileSync(languageCountsFile, 'utf8');
function writeDerivedLanguageCounts(people) {
  fs.writeFileSync(languageCountsFile, `${JSON.stringify(peopleCountsByLanguage(people), null, 2)}\n`);
}

function check(label, mutate, expected, mutateRegistry = null) {
  const data = JSON.parse(pristine);
  mutate(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  if (mutateRegistry) {
    const registry = JSON.parse(pristineRegistry);
    mutateRegistry(registry);
    fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2));
  }
  const {code, output} = run();
  fs.writeFileSync(dataFile, pristine);
  fs.writeFileSync(registryFile, pristineRegistry);
  fs.writeFileSync(languageCountsFile, pristineLanguageCounts);
  if (expected === '__EXPECT_PASS__') {
    if (code !== 0) {
      console.error(`FAIL ${label}: validator rejected something it should accept`);
      console.error(output.split('\n').filter((l) => l.startsWith('- ')).slice(0, 3).join('\n'));
      failures += 1;
    } else {
      console.log(`  ok  ${label}`);
    }
    return;
  }
  if (code === 0) {
    console.error(`FAIL ${label}: validator passed a tampered file`);
    failures += 1;
  } else if (!output.includes(expected)) {
    console.error(`FAIL ${label}: expected a message containing ${JSON.stringify(expected)}`);
    console.error(output.split('\n').filter((l) => l.startsWith('- ')).slice(0, 4).join('\n'));
    failures += 1;
  } else {
    console.log(`  ok  ${label}`);
  }
}

const first = (data) => data.people[0];
const [FIRST_ID, SECOND_ID] = JSON.parse(pristine).people.map((p) => p.id);
const person = (data, id) => {
  const found = data.people.find((p) => p.id === id);
  if (!found) throw new Error(`fixture person '${id}' is gone — pick another for this case`);
  return found;
};
// Evidence rather than links for the works fixtures: a link is checked for
// uniqueness across people, evidence is not, so adding one cannot trip an
// unrelated rule and make a case pass or fail for the wrong reason.
const addEvidence = (p, url) => {
  p.evidence.push({url, shows: 'A page on this site showing the work, dated and readable in full.'});
};

// -- the rules that keep the directory factual -------------------------------
check('merit language in publishes', (d) => {
  first(d).publishes = 'The best writing on agents anywhere, published weekly on their own blog.';
}, 'publishes says');

check('merit language in role', (d) => {
  first(d).role = 'Leading researcher';
}, 'role says');

check('merit language in evidence', (d) => {
  first(d).evidence[0].shows = 'A renowned post that everyone in the field has read and cites often.';
}, 'shows says');

check('popularity offered as the reason to follow', (d) => {
  first(d).publishes = 'Writes about coding agents for an audience of 250k followers, posting most weeks.';
}, 'circular');

check('one evidence item is not a body of work', (d) => {
  first(d).evidence = [first(d).evidence[0]];
}, 'at least 2');

check('evidence url repeated', (d) => {
  first(d).evidence[1].url = first(d).evidence[0].url;
}, 'repeats url');

check('evidence shows nothing', (d) => {
  first(d).evidence[0].shows = 'a post';
}, 'at least 20 characters');

// 'learn-ai' once held five people who teach programming, not how models
// work. A start must share something with its lane.
check('a lane start whose record never mentions the lane', (d) => {
  const p = d.people.find((x) => (x.startFor ?? []).includes('learn-ai'));
  p.topics = ['web-development'];
}, "shares none of that lane's");
check('a stale peopleCountsByLanguage.json fails like the topic counts', (d) => {
  d.people[0].languages = ['en', 'sw'];
}, 'peopleCountsByLanguage.json has drifted');
check("region 'global' for a person", (d) => {
  first(d).region = 'global';
}, "region 'global' is not where a person lives");

// The shape of the 465 sentences a tool cut at 218 characters: a quotation
// opened and never closed. Both mark families, so neither check can go quiet.
check('evidence cut off inside a quotation', (d) => {
  first(d).evidence[0].shows = "Post dated 17 Aug 2026 quoting \"the fund is on Open Collective, and al.";
}, 'shows leaves " open');
check('evidence cut off inside a bracket', (d) => {
  first(d).evidence[0].shows = 'Channel feed dated 2026-04-06, first on the Videos tab (a Short, recorded in.';
}, 'shows leaves ( open');

// -- identity and shape ------------------------------------------------------
check('two people sharing an account', (d) => {
  const [a, b] = d.people;
  const key = Object.keys(a.links).find((k) => k !== 'site') ?? Object.keys(a.links)[0];
  b.links[key] = a.links[key];
}, 'has the wrong handle');

check('two people sharing an account in different case', (d) => {
  // The real defect this rule missed for weeks: Mario Souto was entered twice
  // as @DevSoutinho and @devsoutinho, and Téo Calvo under two spellings of one
  // X handle. Both passed an exact-string uniqueness check.
  const [a, b] = d.people;
  const key = Object.keys(a.links).find((k) => k !== 'site') ?? Object.keys(a.links)[0];
  // Only the handle changes case — uppercasing the whole URL would break the
  // https rule instead and never reach the uniqueness check.
  const url = a.links[key].replace(/\/+$/, '');
  const cut = url.lastIndexOf('/');
  b.links[key] = `${url.slice(0, cut + 1)}${url.slice(cut + 1).toUpperCase()}/`;
}, 'has the wrong handle');

check('the same person entered twice', (d) => {
  const clone = JSON.parse(JSON.stringify(first(d)));
  clone.id = `${clone.id}-2`;
  clone.links = {site: 'https://example.invalid/unique-for-this-test'};
  clone.evidence = clone.evidence.map((e, i) => ({...e, url: `https://example.invalid/e${i}`}));
  d.people.push(clone);
  d.people.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}, 'appears twice');

check('unknown field silently ignored', (d) => {
  first(d).folowFor = 'typo of a real field';
}, "unknown field 'folowFor'");

check('nowhere to actually read their work', (d) => {
  // A Discord invite is neither a place their work lives nor a feed to follow.
  // An X account IS allowed when it is the primaryPlatform — the landscape
  // exists partly for people whose public output is their feed.
  first(d).links = {discord: 'https://discord.gg/example'};
  first(d).primaryPlatform = 'discord';
}, 'a handle with nothing behind it is not an entry');

check('a feed IS somewhere to read when it is the primary platform', (d) => {
  first(d).links = {x: 'https://x.com/someone-unique-for-this-test'};
  first(d).primaryPlatform = 'x';
}, '__EXPECT_PASS__');

check('link is not https', (d) => {
  first(d).links.site = 'http://example.com';
}, 'must be a plain https URL');

check('topic outside the shared vocabulary', (d) => {
  first(d).topics = ['vibes'];
}, 'not in the shared vocabulary');

check('purpose outside the closed set', (d) => {
  first(d).purpose = 'miscellaneous';
}, 'is not one of');

check('person type outside the closed set', (d) => {
  first(d).personType = 'wizard';
}, 'is not one of');

check('a second purpose that repeats the first', (d) => {
  first(d).alsoPurpose = first(d).purpose;
}, 'repeats purpose');

check('primaryPlatform the person does not actually have', (d) => {
  first(d).primaryPlatform = 'twitch';
}, 'the tile would point at nothing');

check('primaryPlatform outside the closed set', (d) => {
  first(d).primaryPlatform = 'myspace';
}, 'is not one of');

check('reach outside its bands', (d) => {
  first(d).reach = 'enormous';
}, "reach 'enormous' is not one of");

// Researchers past a fifth of the directory: see "the balance ceilings" below.

check('a quoted post title is not our claim', (d) => {
  // Must PASS: recording what a page is titled is what evidence is for.
  first(d).evidence[0].shows = 'Post dated 17 Aug 2026 titled "10x Faster Typescript", readable in full without a subscription.';
}, '__EXPECT_PASS__');

check('a merit word outside quotes still fails', (d) => {
  first(d).evidence[0].shows = 'The best post on this subject, dated 17 Aug 2026 and readable without a subscription.';
}, 'shows says');

check('an identifier is not a merit claim', (d) => {
  // Must PASS: a repo name containing a banned word is a name.
  first(d).publishes = 'Publishes agent guides on GitHub such as claude-code-best-practice, roughly monthly, with runnable examples.';
}, '__EXPECT_PASS__');

check('file left unsorted', (d) => {
  const [a, b] = d.people;
  d.people[0] = b;
  d.people[1] = a;
}, 'not in id order');

function writeTmpAvatar(id, ext = 'png') {
  const dir = path.join(tmp, 'static', 'people-avatars');
  fs.mkdirSync(dir, {recursive: true});
  const sample = fs.readdirSync(dir).find((name) => /\.(png|jpg|webp)$/.test(name));
  const dest = path.join(dir, `${id}.${ext}`);
  if (sample) fs.copyFileSync(path.join(dir, sample), dest);
  else fs.writeFileSync(dest, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  return `/people-avatars/${id}.${ext}`;
}

// People a QA review held on the monogram, and image URLs it rejected
// (data/people-avatars/README.md). The validator enforces both, so a case that
// gives someone an avatar must pick a person who is not held.
const avatarList = (name) => fs.readFileSync(path.join(tmp, 'data', 'people-avatars', name), 'utf8').split('\n');
const HELD = new Set(avatarList('do-not-assign.txt').map((line) => line.replace(/#.*/, '').trim().split(/\s+/)[0]).filter(Boolean));
const BLOCKED = avatarList('blocked-sources.txt').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));

check('optional avatar fields accepted on a person who had none', (d) => {
  const p = d.people.find((person) => !person.avatar && !HELD.has(person.id));
  if (!p) throw new Error('fixture has no person without an avatar');
  p.avatar = writeTmpAvatar(p.id);
  p.avatarSource = 'github';
  p.avatarSourceUrl = 'https://github.com/example.png?size=80';
  p.avatarChecked = '2026-09-03';
}, '__EXPECT_PASS__');

check('missing avatar still passes', (d) => {
  const p = d.people.find((person) => person.avatar);
  if (!p) throw new Error('fixture has no person with an avatar');
  delete p.avatar;
  delete p.avatarSource;
  delete p.avatarSourceUrl;
  delete p.avatarChecked;
}, '__EXPECT_PASS__');

check('non-https avatar source URL rejected', (d) => {
  const p = d.people.find((person) => person.avatar) ?? first(d);
  if (!p.avatar) {
    p.avatar = writeTmpAvatar(p.id);
    p.avatarSource = 'github';
    p.avatarChecked = '2026-09-03';
  }
  p.avatarSourceUrl = 'http://github.com/example.png';
}, 'avatarSourceUrl must be a plain https URL');

// 2026-11-19: an expired S3 download link, carrying an AWS access key id, was
// recorded as a picture's source; RESEARCH.md §9 had always ruled it out.
check('signed, expiring avatar source URL rejected', (d) => {
  const p = d.people.find((person) => person.avatar);
  p.avatarSourceUrl = 'https://example-bucket.s3.amazonaws.com/a1b2?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=EXAMPLE%2F20260914%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Expires=300&X-Amz-Signature=abc123';
}, 'signed or expiring URL');

// 2026-11-19: Snoopy came back at the very URL blocked-sources.txt lists.
check('avatar source URL a QA review blocked rejected', (d) => {
  const p = d.people.find((person) => person.avatar);
  p.avatarSourceUrl = BLOCKED[0];
}, 'blocked-sources.txt');

check('avatar on a person held on the monogram rejected', (d) => {
  const p = d.people.find((person) => HELD.has(person.id) && !person.avatar);
  if (!p) throw new Error('fixture has no held person');
  p.avatar = writeTmpAvatar(p.id);
  p.avatarSource = 'github';
  p.avatarSourceUrl = 'https://github.com/example.png?size=80';
  p.avatarChecked = '2026-09-03';
}, 'do-not-assign.txt');

check('avatar without its sister fields rejected', (d) => {
  const p = d.people.find((person) => !person.avatar) ?? first(d);
  p.avatar = writeTmpAvatar(p.id);
}, 'all present or all absent');

check('avatar path pointing at another person rejected', (d) => {
  const withAvatar = d.people.find((person) => person.avatar);
  const other = d.people.find((person) => person.id !== withAvatar?.id);
  if (!withAvatar || !other) throw new Error('need two people');
  other.avatar = withAvatar.avatar;
  other.avatarSource = withAvatar.avatarSource;
  other.avatarSourceUrl = withAvatar.avatarSourceUrl;
  other.avatarChecked = withAvatar.avatarChecked;
}, 'must match the person id');

check('unknown avatar source rejected', (d) => {
  const p = d.people.find((person) => person.avatar);
  if (!p) throw new Error('fixture has no person with an avatar');
  p.avatarSource = 'youtube';
}, "avatarSource 'youtube'");

function withAvatarUrl(d, url) {
  const p = d.people.find((person) => person.avatar) ?? first(d);
  if (!p.avatar) {
    p.avatar = writeTmpAvatar(p.id);
    p.avatarSource = 'github';
    p.avatarChecked = '2026-09-03';
  }
  p.avatarSourceUrl = url;
}

check('X pbs.twimg.com avatar URL rejected', (d) => {
  withAvatarUrl(d, 'https://pbs.twimg.com/profile_images/1/foo_400x400.jpg');
}, 'not an allowed identity source');

check('YouTube yt3.ggpht.com avatar URL rejected', (d) => {
  withAvatarUrl(d, 'https://yt3.ggpht.com/a/channel-avatar');
}, 'not an allowed identity source');

check('YouTube yt3.googleusercontent.com avatar URL rejected', (d) => {
  withAvatarUrl(d, 'https://yt3.googleusercontent.com/a/channel-avatar');
}, 'not an allowed identity source');

check('unavatar.io avatar URL rejected', (d) => {
  withAvatarUrl(d, 'https://unavatar.io/twitter/foo');
}, 'not an allowed identity source');

check('Google Images host avatar URL rejected', (d) => {
  withAvatarUrl(d, 'https://encrypted-tbn0.gstatic.com/images?q=foo');
}, 'not an allowed identity source');

check('a disability claimed with nothing behind it', (d) => {
  // Every other topic is a claim about subject matter. This one is a claim
  // about a person, and it has to be one they made themselves.
  const person = d.people.find((p) => !p.topics.includes('coding-with-a-disability'));
  person.topics = ['coding-with-a-disability', 'web-development'];
  person.role = 'Software engineer writing about build tooling';
  person.publishes = 'Posts about bundlers and build pipelines on his own blog, roughly monthly, with runnable configs.';
  person.evidence = person.evidence.map((e) => ({...e, shows: 'A post dated 2 August 2026 about build pipeline configuration, readable in full.'}));
}, 'nothing in the role, publishes or evidence supports it');

// -- the starting-point band -------------------------------------------------
check('an unknown newcomer lane', (d) => {
  const person = d.people.find((p) => p.startFor);
  person.startFor = ['made-up-lane'];
}, 'is not one of');

check('a scalar newcomer lane', (d) => {
  d.people.find((p) => p.startFor).startFor = 'learn-ai';
}, 'must be a non-empty array');

check('a repeated newcomer lane', (d) => {
  const person = d.people.find((p) => p.startFor);
  person.startFor = [person.startFor[0], person.startFor[0]];
}, 'repeats a lane');

check('merit language in the reason to start there', (d) => {
  d.people.find((p) => p.startFor).startWhy =
    'One of the best places to start, by a leading voice everyone in the field already follows.';
}, 'describe what they publish');

check('audience size offered as the reason to start there', (d) => {
  d.people.find((p) => p.startFor).startWhy =
    'A sensible first stop for anyone new to this, with well over 400k subscribers already watching.';
}, 'audience size');

check('a band that grew into a shortlist', (d) => {
  // The failure this cap exists for: a large "starting points" cohort is a
  // ranking of everyone else, whatever the heading calls it.
  for (const person of d.people.slice(0, 40)) {
    person.startFor = ['ai-coding-agents'];
    person.startWhy = 'Publishes a free introductory series that a newcomer can open before anything else here.';
  }
  // The set was re-judged on 2026-09-08 and lanes are no longer five slots
  // each, so the cap that catches this is the share of the directory, not a
  // per-lane count.
}, 'the band must stay a band');

check('a lane the chooser offers with nobody behind it', (d) => {
  // Emptying a lane is how the LAST vocabulary entry went stale unnoticed:
  // 'data-infrastructure' kept its label after its people stopped belonging.
  for (const person of d.people) {
    if (!person.startFor?.includes('security')) continue;
    person.startFor = person.startFor.filter((lane) => lane !== 'security');
    if (person.startFor.length === 0) {
      delete person.startFor;
      delete person.startWhy;
    }
  }
}, "starting point(s) in 'security'");

check('half a starting point', (d) => {
  delete d.people.find((p) => p.startFor).startWhy;
}, 'must be present together');

// -- the balance ceilings ----------------------------------------------------
//
// DEMOTED 2026-09-18: category balance is an editorial judgement about who the
// directory lists, so these moved from validate-people.mjs to doctor warnings
// (scripts/lib/people-balance.mjs explains why). Each is proven twice, so the
// move cannot quietly become a deletion: the VALIDATOR now accepts the
// imbalance (a positive control — it must not have stayed a gate), and the
// pure function doctor calls still names it (a negative control — the
// warning must still fire).
{
  const BALANCE_CASES = [
    ['researchers swallowing the landscape', (d) => {
      // The specific failure the maintainer rejected: a page that reads as
      // "AI4SE people = mostly professors".
      // Lane starts are left alone: a start must match its lane's kind of
      // person (validate-people START_LANES), and this control is about the
      // balance rule, not that one. The count moved is unchanged.
      for (const p of d.people.filter((x) => !x.startFor).slice(0, Math.ceil(d.people.length / 3))) p.personType = 'researcher';
    }, 'over the 20% ceiling'],
    ['one kind of person becoming the directory', (d) => {
      for (const p of d.people.filter((x) => !x.startFor).slice(0, Math.ceil(d.people.length / 2))) p.personType = 'educator';
    }, "are 'educator'"],
    ['an axis with only one value left', (d) => {
      // alsoPurpose goes where it would now repeat purpose, or the positive
      // control would fail on that rule instead of proving this one.
      for (const p of d.people) {
        p.purpose = 'build';
        if (p.alsoPurpose === 'build') delete p.alsoPurpose;
      }
    }, 'purposes are used'],
    ['an English-only directory', (d) => {
      for (const p of d.people) p.languages = ['en'];
      // The per-language people counts are a derived file with its own drift
      // gate; rewrite it to match, so this control proves the balance rule
      // and not that one.
      writeDerivedLanguageCounts(d.people);
    }, 'not all reading in English'],
    ['people from too few regions', (d) => {
      for (const p of d.people) p.region = 'europe';
    }, 'below the floor of 4'],
  ];
  for (const [label, mutate, warning] of BALANCE_CASES) {
    check(`${label} is a doctor warning, not a validation failure`, mutate, '__EXPECT_PASS__');
    const data = JSON.parse(pristine);
    mutate(data);
    // A mutation may rewrite a derived file for its own validator run; this
    // second call only needs the data, so put the file back.
    fs.writeFileSync(languageCountsFile, pristineLanguageCounts);
    const warnings = peopleBalanceWarnings(data.people);
    if (!warnings.some((line) => line.includes(warning))) {
      console.error(`FAIL ${label}: peopleBalanceWarnings no longer reports it (expected ${JSON.stringify(warning)})`);
      console.error(`     got: ${JSON.stringify(warnings)}`);
      failures += 1;
    } else {
      console.log(`  ok  ${label} is still reported by peopleBalanceWarnings`);
    }
  }
  // And a balanced set produces no warning at all, or every line above could
  // pass by the function reporting everything. Synthetic, not the real file:
  // asserting the real directory is inside every line would put the gate back
  // under a different name.
  const TYPES = ['builder', 'maintainer', 'educator', 'writer', 'founder', 'researcher'];
  const PURPOSE_KEYS = ['keep-up', 'learn', 'build', 'applied-research'];
  const REGION_KEYS = ['europe', 'east-asia', 'africa', 'latin-america'];
  const balanced = Array.from({length: 24}, (_, i) => ({
    personType: TYPES[i % TYPES.length],
    purpose: PURPOSE_KEYS[i % PURPOSE_KEYS.length],
    region: REGION_KEYS[i % REGION_KEYS.length],
    languages: i % 3 === 0 ? ['es'] : ['en'],
    links: {site: `https://example.invalid/${i}`},
  }));
  const quiet = peopleBalanceWarnings(balanced);
  if (quiet.length > 0) {
    console.error(`FAIL a balanced directory: peopleBalanceWarnings reported ${JSON.stringify(quiet)}`);
    failures += 1;
  } else {
    console.log('  ok  a balanced directory produces no balance warning');
  }
}

// -- the lesser messages, which used to leave the fix to a file search --------
check('a topic typo names the nearest topic', (d) => {
  first(d).topics = ['ai-agent'];
}, "did you mean 'ai-agents'?");

check('a duplicate name names the other record', (d) => {
  const clone = JSON.parse(JSON.stringify(first(d)));
  clone.id = `${clone.id}-2`;
  clone.links = {site: 'https://example.invalid/unique-for-this-test'};
  clone.evidence = clone.evidence.map((e, i) => ({...e, url: `https://example.invalid/e${i}`}));
  d.people.push(clone);
  d.people.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}, `(also '${FIRST_ID}')`);

check('a non-https link prints the value it rejected', (d) => {
  first(d).links.site = 'http://example.com/me';
}, "links.site is 'http://example.com/me'");

check('an API endpoint is reported even when shows is too short', (d) => {
  // The API rule used to sit inside the shows-length branch, so a short
  // `shows` hid it until the first error was fixed.
  first(d).evidence[0] = {url: 'https://api.github.com/repos/example/example', shows: 'short'};
}, 'is an API endpoint');

check('a file-level checked date is refused', (d) => {
  d.checked = '2026-09-10';
}, "top-level 'checked' is no longer accepted");

// -- the retired-id registry, people namespace --------------------------------
check('a live person may not reuse a retired person id', () => {}, 'reuses a retired person id', (registry) => {
  registry.people[FIRST_ID] = {
    name: 'The first person in the file',
    reason: 'Fixture: a person id recorded as retired, to prove it cannot be reused.',
  };
});

check("a retired person's replacedBy must name somebody here", () => {}, "replacedBy 'nobody-by-this-id' is not a live person", (registry) => {
  registry.people['someone-who-left'] = {
    name: 'Someone Who Left',
    reason: 'Fixture: merged into another record that does not exist.',
    replacedBy: 'nobody-by-this-id',
  };
});

check('a retired person entry needs a reason', () => {}, 'reason must be 20-300 characters', (registry) => {
  registry.people['someone-who-left'] = {name: 'Someone Who Left', reason: 'gone'};
});

check('a merged person pointing at a live person passes', () => {}, '__EXPECT_PASS__', (registry) => {
  registry.people['someone-who-left'] = {
    name: 'Someone Who Left',
    reason: 'Fixture: merged into a live record, which is the legal shape.',
    removed: '2026-09-18',
    replacedBy: SECOND_ID,
  };
});

// -- works: rows a person makes, as foreign keys with checkable ownership -----
check('works must be an array', (d) => {
  person(d, 'gergely-orosz').works = 'the-pragmatic-engineer';
}, 'works must be an array of 1-6');

// The empty array has its own message, because the maintainer reaches it
// straight from the dangling-works error, having just deleted the id it
// named: "must be an array of 1-6" reads as "put one back".
check('an empty works list says to delete the key, not to refill it', (d) => {
  person(d, 'gergely-orosz').works = [];
}, 'works is empty — delete the key');

check('works is capped', (d) => {
  person(d, 'gergely-orosz').works = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
}, 'works must be an array of 1-6');

check('works may not repeat a row', (d) => {
  person(d, 'gergely-orosz').works = ['the-pragmatic-engineer', 'the-pragmatic-engineer'];
}, "works repeats 'the-pragmatic-engineer'");

check('a works typo names the nearest row', (d) => {
  person(d, 'gergely-orosz').works = ['the-pragmatic-enginer'];
}, "did you mean 'the-pragmatic-engineer'?");

check('a works id that was retired says why and what replaced it', (d) => {
  person(d, 'gergely-orosz').works = ['windsurf'];
}, 'replacedBy devin-desktop');

check('a works id that is a tombstone says why and what replaced it', (d) => {
  person(d, 'gergely-orosz').works = ['vercel-ai-sdk-docs'];
}, "'vercel-ai-sdk-docs' was retired");

check('works without ownership evidence is refused', (d) => {
  // Mu Li's d2l.ai is not Gergely Orosz's, and nothing in his record says so.
  person(d, 'gergely-orosz').works = ['dive-into-deep-learning'];
}, 'no link or evidence URL of Gergely Orosz points at');

check('two subdomains of one blogging platform are two owners', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://hugobowne.substack.com/p/an-episode');
  p.works = ['deep-learning-focus'];
}, 'no link or evidence URL');

check("an employer's domain is not ownership of its products", (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://developer.nvidia.com/blog/author/someone/');
  p.works = ['nemo-guardrails'];
}, 'employer or team products belong on /made-by');

// The case above passed even under the first, too-loose rules, because
// nvidia.com is on the shared list. The review of 2026-09-18 found the real
// cases that the list does not cover; each is injected here as ONE evidence
// URL on a person who otherwise has nothing to do with the row, so the only
// thing that could make the edge pass is the URL under test. The rules
// themselves are unit-tested in scripts/test-works-ownership.mjs; these prove
// the validator uses them.
check('a commit list in an org repository is not ownership of a sibling repository', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://github.com/microsoft/agent-framework/commits?author=victordibia');
  p.works = ['playwright'];
}, "works 'playwright' — no link or evidence URL");

check('a pull request to one repository is not ownership of a sibling (NVIDIA-NeMo)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://github.com/NVIDIA-NeMo/NeMo/pull/1');
  p.works = ['nemo-guardrails'];
}, "works 'nemo-guardrails' — no link or evidence URL");

check("an author page on a vendor's blog is not ownership of its products (jetbrains.com is on no list)", (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://blog.jetbrains.com/author/antonarhipov/');
  p.works = ['junie'];
}, "works 'junie' — no link or evidence URL");

check('a blog author page is not ownership of a product on the same domain (cloudflare.com)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://blog.cloudflare.com/author/kenton-varda/');
  p.works = ['cloudflare-ai-gateway'];
}, "works 'cloudflare-ai-gateway' — no link or evidence URL");

check('a profile on a community site is not ownership of the site (viblo.asia/u/…)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://viblo.asia/u/phanngoc123');
  p.works = ['viblo'];
}, "works 'viblo' — no link or evidence URL");

check('a site root is not ownership of a sibling subdomain (www.fast.ai is not timm.fast.ai)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://www.fast.ai/');
  p.works = ['timm'];
}, "works 'timm' — no link or evidence URL");

check('a platform section is not an owner', (d) => {
  // huggingface.co/learn/<course> is many courses, not one person's.
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://huggingface.co/learn/nlp-course');
  p.works = ['hugging-face-smol-course'];
}, 'no link or evidence URL');

check('one course on a shared platform is not another course', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://www.coursera.org/learn/generative-ai-with-llms');
  p.works = ['prompt-engineering-for-chatgpt'];
}, 'no link or evidence URL');

// The second review of 2026-09-18: an org's Pages subdomain was read like a
// personal blog, so one project's page owned every other project on it, and
// an issue anyone can file counted as work on the repository.
check('a Pages project is not ownership of a sibling project (microsoft.github.io/AI-For-Beginners -> language-server-protocol)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://microsoft.github.io/AI-For-Beginners/');
  p.works = ['language-server-protocol'];
}, "works 'language-server-protocol' — no link or evidence URL");

check('a Pages project is not ownership of a sibling project (… -> code-with-engineering-playbook)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://microsoft.github.io/AI-For-Beginners/');
  p.works = ['microsoft-code-with-engineering-playbook'];
}, "works 'microsoft-code-with-engineering-playbook' — no link or evidence URL");

check('an issue in a repository is not ownership of it (github.com/karthink/gptel/issues/1)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://github.com/karthink/gptel/issues/1');
  p.works = ['gptel'];
}, "works 'gptel' — no link or evidence URL");

check('a Hatena blog is not ownership of another Hatena blog (karaage.hatenadiary.jp -> t-wada.hatenablog.jp)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://karaage.hatenadiary.jp/entry/2026/09/01/004718');
  p.works = ['canon-tdd-japanese-translation'];
}, "works 'canon-tdd-japanese-translation' — no link or evidence URL");

// Positive controls, one per ownership rule, on real rows.
check('works: the root of their own site owns its apex (blog.pragmaticengineer.com ~ pragmaticengineer.com)', (d) => {
  person(d, 'gergely-orosz').works = ['the-pragmatic-engineer'];
}, '__EXPECT_PASS__');

check('works: the root of their own site owns its apex (zh.d2l.ai ~ d2l.ai; the sibling repo d2l-zh alone would not)', (d) => {
  // mu-li's record now also cites https://d2l.ai/ itself, which would pass
  // by same-page and leave this control testing nothing. Strip it, so only
  // his zh.d2l.ai site root can own the row.
  const p = person(d, 'mu-li');
  p.evidence = p.evidence.filter((e) => e.url !== 'https://d2l.ai/');
  p.works = ['dive-into-deep-learning'];
}, '__EXPECT_PASS__');

check('works: a bare GitHub account page owns the repositories under it (github.com/karthink)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://github.com/karthink');
  p.works = ['gptel'];
}, '__EXPECT_PASS__');

// The neighbour of the sibling-repository cases above: a commit list IS
// evidence of work on its own repository.
check('works: a page inside the row\'s own repository (github.com/karthink/gptel/commits)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://github.com/karthink/gptel/commits?author=karthink');
  p.works = ['gptel'];
}, '__EXPECT_PASS__');

// The neighbours of the Pages cases above: a page of the row's own project,
// and the bare org root, which owns every project on its subdomain.
check('works: a page of the row\'s own Pages project (microsoft.github.io/AI-For-Beginners/lessons/…)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://microsoft.github.io/AI-For-Beginners/lessons/1-Intro/');
  p.works = ['ai-for-beginners'];
}, '__EXPECT_PASS__');

check('works: the bare root of an org Pages subdomain owns its projects (microsoft.github.io/)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://microsoft.github.io/');
  p.works = ['microsoft-code-with-engineering-playbook'];
}, '__EXPECT_PASS__');

// A blog platform keeps per-subdomain ownership: a page under a different
// first segment (/about, not /entry/…) still owns the blog's entries. This
// needs hatenablog.jp in OWNER_IN_SUBDOMAIN, and needs Hatena NOT to be read
// like a Pages host.
check('works: any page of their own Hatena blog (t-wada.hatenablog.jp/about ~ /entry/…)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://t-wada.hatenablog.jp/about');
  p.works = ['canon-tdd-japanese-translation'];
}, '__EXPECT_PASS__');

check('works: a YouTube channel page owns the channel (youtube.com/@AIJasonZ/videos)', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://www.youtube.com/@AIJasonZ/videos');
  p.works = ['ai-jason'];
}, '__EXPECT_PASS__');

check('works: the exact page on a shared platform', (d) => {
  const p = person(d, 'gergely-orosz');
  addEvidence(p, 'https://coursera.org/learn/prompt-engineering/');
  p.works = ['prompt-engineering-for-chatgpt'];
}, '__EXPECT_PASS__');

{
  // A hub row's ownership comes from its page's `source:` front matter, which
  // the validator reads from docs/. Picked from the real catalogue so the case
  // follows the data rather than pinning one page.
  let hub = null;
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (hub || item.kind !== 'hub') continue;
        const file = path.join(projectRoot, `${item.permalink.replace(/^\/docs\//, 'docs/')}.md`);
        if (!fs.existsSync(file)) continue;
        const source = fs.readFileSync(file, 'utf8').match(/^source:\s*["']?(https:\/\/[^"'\s]+)/m)?.[1];
        if (source) hub = {slug: item.permalink.split('/').filter(Boolean).pop(), source};
      }
    }
  }
  if (!hub) throw new Error('no hub row with a source: to test works against');
  check(`works: a hub row, owned through its page's source: (${hub.slug})`, (d) => {
    const p = person(d, 'gergely-orosz');
    addEvidence(p, hub.source);
    p.works = [hub.slug];
  }, '__EXPECT_PASS__');
  check(`works: a hub row with no matching evidence is refused (${hub.slug})`, (d) => {
    person(d, 'gergely-orosz').works = [hub.slug];
  }, 'no link or evidence URL');
}

// The passing run's own words. The note used to say the edges resolve to rows
// the person "demonstrably makes", which is more than a URL-shape check can
// show; and the balance line is what keeps the move of the ceilings to doctor
// from reading as their deletion.
{
  const data = JSON.parse(pristine);
  person(data, 'gergely-orosz').works = ['the-pragmatic-engineer'];
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const {code, output} = run();
  fs.writeFileSync(dataFile, pristine);
  // The count is whatever the file now holds (the seeded directory carries
  // works of its own), so it is computed rather than pinned; the wording is
  // what this control is about.
  const edges = data.people.reduce((sum, one) => sum + (one.works?.length ?? 0), 0);
  const wanted = [
    `${edges} works edges resolve to live catalogue rows and pass the ownership check`,
    "'npm run doctor' (People balance)",
  ];
  const missing = wanted.filter((line) => !output.includes(line));
  if (code !== 0 || missing.length > 0 || output.includes('demonstrably')) {
    console.error(`FAIL the passing run's notes: expected ${JSON.stringify(wanted)} and no 'demonstrably'`);
    console.error(output);
    failures += 1;
  } else {
    console.log('  ok  a passing run says the edges pass the ownership check, and where balance is reported');
  }
}

// -- the fifth derived file ---------------------------------------------------
{
  const countsFile = path.join(tmp, 'src', 'data', 'peopleCountsByTopic.json');
  const original = fs.readFileSync(countsFile, 'utf8');
  const counts = JSON.parse(original);
  const topic = Object.keys(counts)[0];
  counts[topic] += 1;
  fs.writeFileSync(countsFile, JSON.stringify(counts, null, 2));
  const {code, output} = run();
  if (code === 0 || !output.includes('peopleCountsByTopic.json has drifted')) {
    console.error('FAIL peopleCountsByTopic.json drift: a stale count must fail like its four siblings');
    failures += 1;
  } else {
    console.log('  ok  a stale peopleCountsByTopic.json fails like its four siblings');
  }
  fs.writeFileSync(countsFile, original);
}

// -- the shared-vocabulary parse must be loud when it breaks ------------------
{
  const filterFile = path.join(tmp, 'src', 'lib', 'landscapeFilter.ts');
  const original = fs.readFileSync(filterFile, 'utf8');
  fs.writeFileSync(filterFile, original.replace(/export const TOPIC_LABELS/, 'const RENAMED_LABELS'));
  const {code, output} = run();
  if (code === 0 || !output.includes('vocabulary cannot be read')) {
    console.error('FAIL shared topic vocabulary: a broken parse must be an error, not an empty set that passes');
    failures += 1;
  } else {
    console.log('  ok  shared topic vocabulary parse failure is loud');
  }
  fs.writeFileSync(filterFile, original);
}

// -- and the real file must pass ---------------------------------------------
{
  const {code, output} = run();
  if (code !== 0) {
    console.error('FAIL the unmodified data/people.json does not pass its own validator');
    console.error(output);
    failures += 1;
  } else {
    console.log('  ok  the unmodified file passes');
  }
}

if (failures > 0) {
  console.error(`\nPeople schema negative controls failed: ${failures}`);
  process.exit(1);
}
console.log('\nPeople schema negative controls passed.');
