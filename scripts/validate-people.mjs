// CHECK — data/people.json is a directory of people, and every field in it
// must be a fact someone can check, not an opinion we hold.
//
// WHY THIS FILE EXISTS. On 2026-09-02 this site published 135 attributed lines
// of practitioner advice across 37 pages and removed them the same day: the
// maintainer's read was that they were subjective, and that was correct. The
// tell was the disclaimer the section needed ("their posts are their opinions,
// not this site's verification"). A block that has to disclaim its own
// epistemic status does not belong beside dated evidence.
//
// A people directory can fail exactly the same way — "the leading voice on
// agents", "a must-follow for anyone serious" — so this validator exists to
// make that failure impossible rather than merely discouraged. The central
// design decision is the field name: the sentence explaining a person is called
// `publishes`, not `why` or `bio`. A field called `publishes` cannot
// grammatically hold "brilliant insights"; it holds what they publish. The
// name does most of the enforcement and this file does the rest.
//
// WHO IS IN SCOPE, written down 2026-09-24 so a recheck applies the rule the
// page publishes rather than a stricter one: someone whose output is not about
// AI stays listed when their current, free-to-read output teaches a foundation
// a builder uses to write, check or run software (SQL and query plans, version
// control and the terminal, testing, accessibility, security), with a dated
// teaching item in the last 12 months. Release notes, devlogs, commit streams
// and a single project's product blog do not count as teaching. This is an
// editorial rule, not a check: no field records it, so a maintainer applies it
// when re-reading a person (CONTRIBUTING.md, Add a person).
//
// Run: node scripts/validate-people.mjs
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {
  learningCountsByTopic,
  peopleCountsByLanguage,
  peopleCountsByTopic,
  relatedTopics,
  resourceCountsByTopic,
  topicsWithPeople,
} from './generate-people-topics.mjs';
import path from 'node:path';
import {closedSetHint} from './lib/closed-set.mjs';
import {DOMAIN, TITLE_EXEMPTIONS} from './lib/people-names.mjs';
import {PERSON_TYPES, PURPOSES, peopleBalanceNotes, peopleBalanceWarnings} from './lib/people-balance.mjs';
import {ownershipMatch} from './lib/works-ownership.mjs';

// "Two links are the same account" is decided once, in
// plugins/lib/url-identity.js. This file carried its own copy of
// accountIdentity until 2026-09-18, as did merge-people-candidates.mjs, the
// script that is supposed to refuse exactly what this one rejects.
const require = createRequire(import.meta.url);
const {accountIdentity} = require('../plugins/lib/url-identity.js');

const projectRoot = process.cwd();
const peopleFile = path.join(projectRoot, 'data', 'people.json');
const topicSourceFile = path.join(projectRoot, 'src', 'lib', 'landscapeFilter.ts');
const languageLabelsFile = path.join(projectRoot, 'src', 'data', 'languageLabels.json');
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
// Resolved from this script's directory, like validate-landscape.mjs does, so
// both validators read the same registry whatever the working directory is.
const retiredIdsFile = path.join(import.meta.dirname, '..', 'data', 'retired-ids.json');

const errors = [];
const notes = [];
// Evidence sentences long enough to be a tool's cut; see openMarks.
const possibleCuts = [];

// ---------------------------------------------------------------- vocabulary

// PURPOSES (why a reader follows someone) and PERSON_TYPES (what kind of
// person) are imported from scripts/lib/people-balance.mjs, with the reasons
// for each. They live there because the balance report counts over them and
// must count against the same sets this file enforces.

const CATEGORIES = new Map([
  ['keep-up', 'Keep up with what is new'],
  ['ai-coding-agents', 'AI coding & agents'],
  ['build-experiment', 'Build & experiment'],
  ['learn-understand', 'Learn & understand'],
  ['open-source', 'Open source & maintainers'],
  ['software-engineering', 'Software engineering'],
  ['security-safety', 'Security & safety'],
  ['product-industry', 'Product & industry'],
  ['research-frontier', 'Research & frontier ideas'],
]);

// The audience band used to ORDER people inside a group, and for nothing else.
// Never displayed, never compared across groups, never a reason for inclusion.
const REACH = new Set(['1m+', '100k+', '10k+', 'under-10k', 'unknown']);

// Platforms a person publishes on. Closed set, because an open one turns into
// a junk drawer of one-off keys nobody renders.
const LINK_KINDS = new Set([
  'x', 'youtube', 'github', 'blog', 'newsletter', 'podcast', 'linkedin',
  'bilibili', 'bluesky', 'huggingface', 'mastodon', 'site', 'talks',
  'twitch', 'zhihu', 'qiita', 'discord',
]);

// Every person needs at least one place where their work actually lives, so an
// entry is never just a handle with nothing behind it.
//
// A social account counts WHEN IT IS THE PRIMARY PLATFORM. The rule originally
// excluded them outright, which was right for a directory of things to read and
// wrong for a landscape of voices: it rejected people whose public output IS
// their feed — the maintainer named @thsottiaux, who works on Codex at OpenAI
// and posts there, as exactly the kind of person this page is for. The real
// protection against an empty entry is the two-evidence rule below, which
// demands readable pages either way.
const SUBSTANTIVE_LINKS = new Set([
  'site', 'blog', 'newsletter', 'github', 'youtube', 'huggingface', 'talks',
  'podcast', 'bilibili', 'zhihu', 'qiita', 'twitch',
]);
const SOCIAL_AS_PRIMARY = new Set(['x', 'bluesky', 'mastodon', 'linkedin']);

const REGIONS = new Set([
  'africa', 'east-asia', 'europe', 'latin-america', 'middle-east',
  'north-america', 'oceania', 'south-asia', 'southeast-asia',
]);

// Topics are SHARED with the landscape, so a reader can move between "who works
// on this" and "what exists for this". Parsed from the one place that already
// defines them rather than copied, because two copies drift and the drift is
// silent. If the parse fails, that is an error and not an empty set: an
// unmeasurable check that stays quiet reads as a passing one.
function readSharedTopics() {
  if (!fs.existsSync(topicSourceFile)) {
    errors.push(
      `src/lib/landscapeFilter.ts is missing — the shared topic vocabulary cannot be read, so topic values cannot be checked at all`,
    );
    return null;
  }
  const source = fs.readFileSync(topicSourceFile, 'utf8');
  const block = source.match(/export const TOPIC_LABELS[^{]*\{([\s\S]*?)\n\};/);
  if (!block) {
    errors.push(
      `src/lib/landscapeFilter.ts: TOPIC_LABELS block not found — the shared topic vocabulary cannot be read`,
    );
    return null;
  }
  const keys = [...block[1].matchAll(/^\s*'([a-z0-9-]+)':/gm)].map((m) => m[1]);
  if (keys.length < 15) {
    errors.push(
      `src/lib/landscapeFilter.ts: only ${keys.length} topics parsed from TOPIC_LABELS, expected at least 15 — the parse is broken, not the data`,
    );
    return null;
  }
  return new Set(keys);
}

function readLanguageCodes() {
  if (!fs.existsSync(languageLabelsFile)) return null;
  return new Set(Object.keys(JSON.parse(fs.readFileSync(languageLabelsFile, 'utf8'))));
}

// ------------------------------------------------------------ merit language

// The list the site already uses for its catalogue, plus the words that show up
// specifically when describing PEOPLE. Ranking a person is worse than ranking a
// product: it is an opinion about a human being, published without their say.
const MERIT_LANGUAGE =
  /\b(?:best|top|leading|greatest|most (?:popular|respected|influential|prominent)|renowned|must[- ]follow|must[- ]read|expert|guru|legend(?:ary)?|rock ?star|thought[- ]leader|influential|prolific|prominent|famous|respected|authoritative|pioneer(?:ing)?|visionary|brilliant|genius|world[- ]class|foremost|unmatched|unrivall?ed|iconic|10x|superstar|luminary|heavyweight|titan|guiding light|widely[- ](?:regarded|considered)|one of the (?:few|only))\b/i;

// Following someone because many people follow them is circular, and the brief
// for this directory says popularity is not the selection criterion. Counts are
// still legitimate INSIDE an evidence item, where they are a checkable fact
// about reach rather than a reason we are offering the reader.
const POPULARITY_AS_REASON =
  /\b\d[\d.,]*\s*(?:k|m|thousand|million)?\+?\s*(?:followers?|subscribers?|fans)\b/i;

// Named programme titles that happen to contain a banned word. "Google
// Developer Expert" is what a programme calls its members, not a ranking this
// site is asserting, and rejecting it lost real people from the directory.
// Those proper nouns (TITLE_EXEMPTIONS) and bare domains (DOMAIN) are in
// scripts/lib/people-names.mjs, shared with the page's own check in
// tests/e2e/people.spec.ts.

// Identifiers are names, not claims. A repository called
// `claude-code-best-practice` contains "best" the way a person called Mr Best
// does: rejecting it made a rewrite mangle the repo name into
// `claude-code--practice`, which is worse than the thing the rule was
// protecting against. Slugs, handles and URLs are stripped before the check.
// "on top of a long archive" is an idiom, not a superlative.
const IDIOM = /\bon top of\b|\bfrom the top\b|\btop[- ]level\b|\btop[- ]down\b/gi;
const IDENTIFIER = /\b[\w]+(?:[-_/][\w]+)+\b|https?:\/\/\S+|@[\w.-]+/g;

// The narrow list, for recommendation fields only.
//
// `meritIn` above is the BROAD list and it still guards `role`, `publishes` and
// the rest, because those are descriptions and a description has no business
// calling anyone influential. A recommendation is different: saying someone is
// a strong person to follow for evaluation work IS the field's job. What stays
// banned is the unscoped superlative, which no scope can make checkable.
const RECOMMENDATION_SUPERLATIVE =
  /\b(?:the best|best[- ]in[- ]class|number one|no\.? ?1|the leading|world[- ]class|unmatched|unrivall?ed|second to none|must[- ]follow|must[- ]read|guru|legend(?:ary)?|rock ?star|thought[- ]leader|10x|superstar|luminary|titan|guiding light|the greatest|the definitive|the ultimate)\b/i;

function meritIn(text) {
  if (typeof text !== 'string') return null;
  // Quotations are the SOURCE's words, not ours. Evidence exists to record what
  // a page says, and a page may legitimately be titled "10x Faster Typescript"
  // or announce a score that is "top under 3B". Quoting that verbatim is the
  // job; asserting it in our own voice is the thing this rule forbids.
  const prose = text
    .replace(TITLE_EXEMPTIONS, '')
    .replace(DOMAIN, ' ')
    .replace(IDIOM, ' ')
    .replace(IDENTIFIER, ' ')
    .replace(/"[^"]*"|“[^”]*”|'[^']{6,}'/g, ' ');
  return prose.match(MERIT_LANGUAGE)?.[0] ?? null;
}

// ------------------------------------------------------------------ key sets

// Closed key set. Until the landscape had one, a misspelled field was silently
// ignored, so a typo'd 'lifecyle' meant that gate simply did not run and
// nothing said so. Same protection here.
const PERSON_KEYS = new Set([
  'id', 'name', 'role', 'org', 'publishes', 'purpose', 'alsoPurpose', 'personType',
  'primaryPlatform',
  'reach', 'topics', 'languages', 'region', 'links', 'evidence', 'checked', 'note',
  'avatar', 'avatarSource', 'avatarSourceUrl', 'avatarChecked',
  'startFor', 'startWhy',
  // A RECOMMENDATION, and deliberately not the same thing as startFor/startWhy.
  // Those two mean "a newcomer lane starts here", which is routing; these mean
  // "one of the strongest people to follow for X", which is a judgement about
  // the work. Conflating them made one mechanism carry both claims, so a person
  // could not be recommended without being made a lane start, and a lane start
  // implied an endorsement nobody had written down. Learning already keeps the
  // two apart; this is People catching up.
  'landmark', 'recommendedFor', 'landmarkReviewed',
  // Catalogue rows this person makes — see WORKS below. The reverse ("By
  // <name>" on the row) is derived at build time and never authored.
  'works',
  // Tools this person's recorded work is about — see COVERS below.
  'covers',
]);

// The set was re-judged on 2026-09-08; 'data-infrastructure' went with it.
// Re-judged on 2026-09-24 around what a READER needs: 'learn-ai' held five
// people who teach programming in their own language, so 'new-to-programming'
// took them, and 'accessibility' exists because the listing rule names it.
//
// Each lane says which people can start it, in the directory's own fields: a
// start must share at least one purpose (main or also), topic or kind of
// person with its lane. That is not a judgement of the person — the startWhy
// is — it stops a start from being filed under a lane its record never
// mentions, which is how 'learn-ai' came to hold programming teachers.
//
// Re-judged on 2026-10-22, when each lane took the name of the filter it opens
// onto ("Start here for: Coding with AI"): a start must carry THAT topic, or
// for open-source be a maintainer, so the card's label is true of the record.
// The two purpose lanes (practical-building, keep-up) went with the purposes;
// their starts moved to the lanes of what they cover, and ai-agents is new.
//
// The keys must equal STARTER_LANES in src/lib/peopleFilter.ts; the parity is
// checked below, so a lane added in one place fails here until it is in both.
const START_LANES = new Map([
  ['ai-coding-agents', {topics: ['ai-assisted-coding']}],
  ['ai-agents', {topics: ['ai-agents']}],
  ['research-to-practice', {topics: ['ai-evaluation']}],
  ['security', {topics: ['ai-safety-security']}],
  ['learn-ai', {topics: ['llm-foundations']}],
  ['accessibility', {topics: ['coding-with-a-disability']}],
  ['new-to-programming', {topics: ['programming-foundations']}],
  ['software-product', {topics: ['software-engineering-practice']}],
  ['open-source', {personTypes: ['maintainer']}],
]);

function matchesLane(person, rule) {
  const purposes = [person.purpose, person.alsoPurpose].filter(Boolean);
  return (
    (rule.purposes ?? []).some((key) => purposes.includes(key)) ||
    (rule.topics ?? []).some((key) => (person.topics ?? []).includes(key)) ||
    (rule.personTypes ?? []).includes(person.personType)
  );
}

// Closed set of avatar sources. X and YouTube are not on it: their terms and
// CDNs make hotlinking and redistribution a poor fit. `local` is a file the
// person (or a maintainer with their say-so) supplied directly.
// Evidence must cite a page a READER can open, not the endpoint a verifier
// happened to query. Fifteen entries cited api.github.com contributor JSON,
// Substack and Zenn archive APIs, npm download counters and a YouTube oEmbed
// response — each of which was a real check, and none of which a reader can
// follow to see the same thing. Every one had a reader-facing equivalent
// (a contributor graph, an archive page, a package page, a channel).
const API_EVIDENCE =
  /^https:\/\/(?:api\.|public\.api\.|raw\.githubusercontent\.com)|\/api\/v?\d|\/api\/(?:articles|users|models|archive)|\/xrpc\/|\/oembed(?:\?|$)|\.json(?:\?|$)/i;

const AVATAR_SOURCES = new Set(['github', 'huggingface', 'bluesky', 'site', 'local']);
const AVATAR_PATH = /^\/people-avatars\/([a-z0-9]+(?:-[a-z0-9]+)*)\.(png|jpg|webp)$/;
const AVATAR_BYTES_CAP = 30 * 1024;
// The decisions a QA review records in data/people-avatars/ (README.md there).
// The fetcher reads them; the validator does too, because a hold the fetcher
// missed is how a reverted picture came back: on 2026-11-19 Snoopy was live
// again at the very URL blocked-sources.txt lists, and a GitHub candidate's
// URL is built after the block is consulted.
const avatarList = (name) => {
  const file = path.join(projectRoot, 'data', 'people-avatars', name);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : [];
};
const BLOCKED_AVATAR_SOURCES = new Set(
  avatarList('blocked-sources.txt').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')),
);
const HELD_ON_MONOGRAM = new Set(
  avatarList('do-not-assign.txt').map((line) => line.replace(/#.*/, '').trim().split(/\s+/)[0]).filter(Boolean),
);
// A signed or expiring URL is not a source anyone can re-check, and it carries
// the signer's credentials (RESEARCH.md §9). An expired S3 download link with
// an AWS access key id was recorded as a source until 2026-11-19.
const SIGNED_URL = /[?&](?:x-amz-(?:signature|credential|security-token|expires)|signature|expires|sig|token|jwt|se)=/i;
const REJECTED_AVATAR_HOSTS = new Set([
  'pbs.twimg.com',
  'abs.twimg.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
  'i.ytimg.com',
  'unavatar.io',
  'unavatar.vercel.app',
]);
function isRejectedAvatarHost(url) {
  const host = hostOf(url);
  if (!host) return false;
  if (REJECTED_AVATAR_HOSTS.has(host)) return true;
  if (host.endsWith('.gstatic.com') || host === 'gstatic.com') return true;
  if (host.endsWith('.googleusercontent.com') || host === 'googleusercontent.com') return true;
  return false;
}

const REQUIRED_KEYS = ['id', 'name', 'role', 'publishes', 'purpose', 'personType', 'primaryPlatform', 'topics', 'links', 'evidence', 'checked'];

// ------------------------------------------------------------ shape of a URL

// accountIdentity — the identity a URL points at, as a browser would resolve
// it: no scheme, no `www.`, no trailing slash, case-folded — is imported from
// plugins/lib/url-identity.js at the top of this file.

function isHttps(value) {
  return typeof value === 'string' && /^https:\/\/[^\s"'<>]+$/.test(value);
}

/** A rejected value, printed so the message can be acted on without opening
 * the file: "must be a plain https URL" alone did not say which of a person's
 * nine links was wrong, or how. */
function shown(value) {
  return typeof value === 'string' ? `'${value}'` : String(value);
}

function hostOf(url) {
  try {
    return new URL(url).host.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

/**
 * The quotation marks and brackets a `shows` leaves open, or '' when none.
 *
 * An upstream tool once cut 465 evidence sentences at 218 characters and
 * closed each with a full stop, so the card read "free on newslet." under a
 * recommendation (repaired 2026-09-24 by marking each cut with an ellipsis).
 * Most of those cuts left a quotation or a bracket open, which is the one
 * property of a cut that can be checked without the page: a quotation that
 * never closes is not something the source said.
 *
 * Single quotes are not counted. They double as apostrophes ("Kent's",
 * "Dec 12 '25"), so a count would fail honest text.
 */
const MARK_PAIRS = {'(': ')', '[': ']', '“': '”', '「': '」', '『': '』', '《': '》', '（': '）', '【': '】'};
const MARK_CLOSERS = new Map(Object.entries(MARK_PAIRS).map(([open, close]) => [close, open]));
function openMarks(text) {
  const open = [];
  let straight = 0;
  for (const ch of text) {
    if (MARK_PAIRS[ch]) open.push(ch);
    else if (MARK_CLOSERS.has(ch)) {
      const at = open.lastIndexOf(MARK_CLOSERS.get(ch));
      if (at !== -1) open.splice(at, 1);
    } else if (ch === '"') straight += 1;
  }
  if (straight % 2 === 1) open.push('"');
  return open.join('');
}

// --------------------------------------------------------------------- rules

function validatePerson(person, index, seen, TOPICS, LANGUAGES) {
  const where = `people[${index}]`;
  const id = typeof person.id === 'string' ? person.id : `(no id at ${where})`;
  const at = `${where} ${id}`;

  if (typeof person !== 'object' || person === null || Array.isArray(person)) {
    errors.push(`${where}: not an object`);
    return;
  }

  for (const key of Object.keys(person)) {
    if (!PERSON_KEYS.has(key)) {
      errors.push(
        `${at}: unknown field '${key}' — a misspelled field is silently ` +
          `ignored unless the key set is closed. ` +
          closedSetHint(key, PERSON_KEYS, {
            source: 'PERSON_KEYS in scripts/validate-people.mjs',
          }),
      );
    }
  }
  for (const key of REQUIRED_KEYS) {
    if (person[key] === undefined) errors.push(`${at}: missing required field '${key}'`);
  }

  // -- id
  if (typeof person.id === 'string') {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(person.id)) {
      errors.push(`${at}: id must be lower-case kebab-case`);
    }
    if (seen.ids.has(person.id)) errors.push(`${at}: duplicate id`);
    seen.ids.add(person.id);
    // A retired person id is never reused: an old /people#person-<id> link
    // or a works edge written against it must keep meaning one person.
    const retired = retiredPeople.get(person.id);
    if (retired) {
      errors.push(
        `${at}: reuses a retired person id — '${person.id}' was retired: ${retired.reason}` +
          (retired.replacedBy ? `; replacedBy ${retired.replacedBy}` : '') +
          ` (data/retired-ids.json). Choose another id`,
      );
    }
  }

  // -- name
  if (typeof person.name === 'string') {
    if (person.name.trim().length < 2) errors.push(`${at}: name is too short`);
    const nameKey = person.name.trim().toLowerCase();
    // Names the OTHER record. "appears twice" alone sent the reader searching
    // a 995-person file for the twin the validator had already found.
    if (seen.names.has(nameKey)) {
      errors.push(
        `${at}: '${person.name}' appears twice (also '${seen.names.get(nameKey)}') — the PERSON is the entry, so merge the two records and keep both sets of links`,
      );
    }
    seen.names.set(nameKey, id);
    if (meritIn(person.name)) errors.push(`${at}: name contains merit language`);
  }

  // -- role and org: what they do, stated plainly and currently
  for (const field of ['role', 'org']) {
    const value = person[field];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.trim().length === 0) {
      errors.push(`${at}: ${field} must be a non-empty string`);
      continue;
    }
    // 120, from the same measurement as `publishes` below: median role length
    // across the shipped set is 58 characters, so this binds only a tail of
    // multi-clause titles that a card can still carry on two lines.
    if (value.length > 120) errors.push(`${at}: ${field} is ${value.length} chars, over 120 — state the role, not a biography`);
    const merit = meritIn(value);
    if (merit) errors.push(`${at}: ${field} says '${merit}' — state what they do, not how well they do it`);
    if (POPULARITY_AS_REASON.test(value)) {
      errors.push(`${at}: ${field} cites a follower or subscriber count — reach is not a role`);
    }
  }

  // -- publishes: the load-bearing field. Named for what it must contain.
  if (typeof person.publishes === 'string') {
    const value = person.publishes.trim();
    // 40-400. The upper bound was 240 when it was a guess made before there was
    // any data. Measured against the shipped set the MEDIAN is 201 characters
    // and the mean 205, so the cap binds only a tail; and reading that tail
    // showed the long ones were the useful ones, naming specific papers, dates
    // and where to read them free. A cap that excludes a person for describing
    // their work thoroughly is the wrong instrument.
    if (value.length < 40 || value.length > 400) {
      errors.push(`${at}: publishes is ${value.length} chars, outside 40-400 — what they publish, where, and roughly how often`);
    }
    if (!/[.?]$/.test(value)) errors.push(`${at}: publishes must end with a period`);
    const merit = meritIn(value);
    if (merit) {
      errors.push(
        `${at}: publishes says '${merit}' — this field records WHAT they publish, where and how often; it is not a recommendation`,
      );
    }
    if (POPULARITY_AS_REASON.test(value)) {
      errors.push(
        `${at}: publishes cites a follower or subscriber count — "follow them because many people follow them" is circular, and popularity is not this directory's selection criterion`,
      );
    }
  }

  // -- purpose and person type
  if (person.purpose !== undefined && !PURPOSES.has(person.purpose)) {
    errors.push(`${at}: purpose '${person.purpose}' is not one of ${[...PURPOSES.keys()].join(', ')}`);
  }
  if (person.alsoPurpose !== undefined) {
    if (!PURPOSES.has(person.alsoPurpose)) {
      errors.push(`${at}: alsoPurpose '${person.alsoPurpose}' is not a purpose`);
    } else if (person.alsoPurpose === person.purpose) {
      errors.push(`${at}: alsoPurpose repeats purpose '${person.purpose}'`);
    }
  }
  if (person.personType !== undefined && !PERSON_TYPES.has(person.personType)) {
    errors.push(`${at}: personType '${person.personType}' is not one of ${[...PERSON_TYPES.keys()].join(', ')}`);
  }
  // The one place to follow them. Must be a platform they actually have, or
  // the tile sends a reader somewhere that does not exist.
  if (person.primaryPlatform !== undefined) {
    if (!LINK_KINDS.has(person.primaryPlatform)) {
      errors.push(`${at}: primaryPlatform '${person.primaryPlatform}' is not one of ${[...LINK_KINDS].join(', ')}`);
    } else if (person.links && typeof person.links === 'object' && !person.links[person.primaryPlatform]) {
      errors.push(
        `${at}: primaryPlatform is '${person.primaryPlatform}' but links has no ${person.primaryPlatform} — the tile would point at nothing`,
      );
    }
  }
  if (person.reach !== undefined && !REACH.has(person.reach)) {
    errors.push(`${at}: reach '${person.reach}' is not one of ${[...REACH].join(', ')}`);
  }

  // -- topics, shared with the landscape
  if (person.topics !== undefined) {
    if (!Array.isArray(person.topics) || person.topics.length < 1) {
      errors.push(`${at}: topics must be a non-empty array`);
    } else {
      if (person.topics.length > 4) errors.push(`${at}: ${person.topics.length} topics, max 4 — pick what they actually work on`);
      if (TOPICS) {
        for (const key of person.topics) {
          if (!TOPICS.has(key)) {
            errors.push(
              `${at}: topic '${key}' is not in the shared vocabulary in src/lib/landscapeFilter.ts — ` +
                closedSetHint(key, TOPICS, {limit: TOPICS.size}),
            );
          }
        }
      }
      if (new Set(person.topics).size !== person.topics.length) errors.push(`${at}: topics has duplicates`);
    }
  }

  // -- languages and region
  if (person.languages !== undefined) {
    if (!Array.isArray(person.languages) || person.languages.length < 1) {
      errors.push(`${at}: languages must be a non-empty array of codes`);
    } else if (LANGUAGES) {
      for (const code of person.languages) {
        if (!LANGUAGES.has(code)) errors.push(`${at}: language '${code}' is not in src/data/languageLabels.json`);
      }
    }
  }
  if (person.region === 'global') {
    // 22 people carried it until 2026-09-24. A person lives somewhere; if the
    // record does not say where, the honest value is no region at all.
    errors.push(`${at}: region 'global' is not where a person lives — record their region, or leave region out`);
  } else if (person.region !== undefined && !REGIONS.has(person.region)) {
    errors.push(`${at}: region '${person.region}' is not one of ${[...REGIONS].join(', ')}`);
  }

  // -- links
  if (person.links !== undefined) {
    if (typeof person.links !== 'object' || person.links === null || Array.isArray(person.links)) {
      errors.push(`${at}: links must be an object`);
    } else {
      const keys = Object.keys(person.links);
      if (keys.length === 0) errors.push(`${at}: links is empty — a directory entry with nowhere to go is not an entry`);
      let substantive = 0;
      for (const key of keys) {
        if (!LINK_KINDS.has(key)) {
          errors.push(`${at}: link kind '${key}' is not one of ${[...LINK_KINDS].join(', ')}`);
          continue;
        }
        const url = person.links[key];
        if (!isHttps(url)) {
          errors.push(`${at}: links.${key} is ${shown(url)} — it must be a plain https URL`);
          continue;
        }
        if (SUBSTANTIVE_LINKS.has(key)) substantive += 1;
        // Two people cannot own the same account. When they appear to, one of
        // the two records has the wrong handle, which is the defect that makes
        // a directory actively misleading rather than merely incomplete.
        // Compared case-INSENSITIVELY and without a trailing slash. Handles on
        // every platform here resolve the same regardless of case, and on
        // 2026-09-03 exactly that gap let two people through twice: Mario
        // Souto as @DevSoutinho and @devsoutinho, and Téo Calvo under two
        // spellings of the same X handle. An exact-string check on URLs looks
        // like a uniqueness rule and is not one.
        // ...and without the `www.` a site serves interchangeably. On
        // 2026-09-06 that gap hid a whole duplicated PERSON, not just a
        // handle: Shawn "swyx" Wang was in the directory twice, once with
        // site https://latent.space and once with newsletter
        // https://www.latent.space/, two ids and two avatars. Normalise the
        // host the way a browser does before comparing.
        const accountKey = accountIdentity(url);
        const previous = seen.links.get(accountKey);
        if (previous && previous !== id) {
          errors.push(`${at}: links.${key} ${url} is also listed for '${previous}' — one of the two has the wrong handle`);
        }
        seen.links.set(accountKey, id);
      }
      const socialPrimary =
        SOCIAL_AS_PRIMARY.has(person.primaryPlatform) && Boolean(person.links[person.primaryPlatform]);
      if (substantive === 0 && !socialPrimary) {
        errors.push(
          `${at}: no link to somewhere their work actually lives (${[...SUBSTANTIVE_LINKS].join(
            ', ',
          )}, or a social account that is their primaryPlatform) — a handle with nothing behind it is not an entry`,
        );
      }
    }
  }

  // -- evidence: why this person is in the directory, as pages anyone can open
  if (person.evidence !== undefined) {
    if (!Array.isArray(person.evidence)) {
      errors.push(`${at}: evidence must be an array`);
    } else {
      if (person.evidence.length < 2) {
        errors.push(
          `${at}: ${person.evidence.length} evidence item(s), needs at least 2 — one page can be a fluke, two is a body of work`,
        );
      }
      const urls = new Set();
      person.evidence.forEach((item, i) => {
        const eAt = `${at} evidence[${i}]`;
        if (typeof item !== 'object' || item === null) {
          errors.push(`${eAt}: not an object`);
          return;
        }
        for (const key of Object.keys(item)) {
          if (key !== 'url' && key !== 'shows')
            errors.push(
              `${eAt}: unknown field '${key}' — ` +
                closedSetHint(key, ['url', 'shows'], {}),
            );
        }
        if (!isHttps(item.url)) errors.push(`${eAt}: url is ${shown(item.url)} — it must be a plain https URL`);
        else if (urls.has(item.url)) errors.push(`${eAt}: repeats url ${item.url} — two evidence items on one page is one item`);
        else urls.add(item.url);
        // A property of the URL, so it is checked beside the URL. It used to
        // sit inside the `shows` length branch, where a too-short `shows`
        // hid it: fixing the one error then surfaced the other, one round
        // trip later.
        if (typeof item.url === 'string' && API_EVIDENCE.test(item.url)) {
          errors.push(
            `${at}: evidence ${item.url} is an API endpoint — cite the page a reader can open instead`,
          );
        }
        if (typeof item.shows !== 'string' || item.shows.trim().length < 20) {
          errors.push(`${eAt}: shows must state, in at least 20 characters, what that page demonstrates`);
        } else {
          if (item.shows.length > 220) errors.push(`${eAt}: shows is ${item.shows.length} chars, over 220`);
          const unclosed = openMarks(item.shows);
          if (unclosed) {
            errors.push(
              `${eAt}: shows leaves ${unclosed} open — a sentence cut short reads as a broken quotation. ` +
                `Re-read the page and finish it, or end the kept part with '…' and close the mark`,
            );
          }
          // Not a failure: a sentence can honestly run to 220 characters. But
          // a tool that cut at 218 and added a full stop is how 465 of these
          // were broken, so a long one ending in a bare full stop is counted
          // and printed for a re-read.
          if (item.shows.length >= 217 && /\.$/.test(item.shows)) possibleCuts.push(`${person.id}[${i}]`);
          const merit = meritIn(item.shows);
          if (merit) {
            errors.push(`${eAt}: shows says '${merit}' — evidence records what is on the page, not a verdict about it`);
          }
        }
      });
    }
  }

  // -- checked
  if (person.checked !== undefined) {
    if (typeof person.checked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(person.checked)) {
      errors.push(`${at}: checked is ${shown(person.checked)} — it must be a YYYY-MM-DD date`);
    }
  }

  // -- note: the optional caveat field, held to the same standard
  if (person.note !== undefined) {
    if (typeof person.note !== 'string' || person.note.trim().length < 10) {
      errors.push(`${at}: note must be a sentence or absent`);
    } else if (meritIn(person.note)) {
      errors.push(`${at}: note contains merit language`);
    }
  }

  // -- the one claim that is not ours to make ---------------------------------
  //
  // `coding-with-a-disability` says something about a person that they have to
  // have said about themselves. Every other topic is a claim about subject
  // matter; this one is a claim about someone's body or mind, and getting it
  // wrong is a specific harm rather than a miscategorisation.
  //
  // So the record must carry the evidence in its own text. This does not prove
  // the claim — nothing mechanical can — but it makes an unsupported one
  // visible, and it stops the tag being applied to an accessibility engineer
  // who has never said they are disabled. That distinction is exactly the one
  // the two-topic split exists for: use building-accessible-software instead.
  if (Array.isArray(person.topics) && person.topics.includes('coding-with-a-disability')) {
    const said = [
      person.role,
      person.publishes,
      ...(Array.isArray(person.evidence) ? person.evidence.map((item) => item && item.shows) : []),
    ]
      .filter((text) => typeof text === 'string')
      .join(' ');
    const SELF_DESCRIBED =
      /\b(blind|low[- ]vision|screen[- ]reader|deaf|hard of hearing|voice cod\w+|Talon|Cursorless|disabilit\w+|disabled|accessib\w+|a11y|neurodiverg\w+|autis\w+|ADHD|dyslex\w+|RSI|chronic (?:pain|illness)|NVDA|JAWS|VoiceOver)\b/i;
    if (!SELF_DESCRIBED.test(said)) {
      errors.push(
        `${at}: carries coding-with-a-disability but nothing in the role, publishes or evidence supports it —` +
          ` use building-accessible-software unless this person says it themselves`,
      );
    }
  }

  // -- starting points: a small, explained band, not a shortlist of the good
  // ones. Both fields or neither; lane keys are closed and unique; and the
  // reason must survive the same merit check as everything else,
  // because "one of the best places to start" is exactly the sentence this
  // device would otherwise drift into.
  // A recommendation is three fields that travel together: why, for whom, and
  // when the judgement was made. Any one alone is incomplete — a reason with no
  // scope is puffery, a scope with no reason scopes nothing, and neither is
  // reviewable without a date.
  const recKeys = ['landmark', 'recommendedFor', 'landmarkReviewed'];
  const recPresent = recKeys.filter((key) => person[key] !== undefined);
  if (recPresent.length > 0 && recPresent.length < recKeys.length) {
    errors.push(
      `${at}: a recommendation needs ${recKeys.join(', ')} together (have ${recPresent.join(', ')})`,
    );
  }
  if (typeof person.landmark === 'string') {
    const text = person.landmark;
    if (text.trim() !== text) errors.push(`${at}: landmark has leading or trailing whitespace`);
    // 132, the same budget as startWhy: both are drawn in the same two-line
    // tile cell, and at 160 the cell clipped 12 of the 15 recommendations.
    if (text.length < 40 || text.length > 132) {
      errors.push(`${at}: landmark is ${text.length} characters — it must be 40-132 to fit the two-line tile`);
    }
    if (!/\.$/.test(text)) errors.push(`${at}: landmark must end with a period`);
    const sup = text.match(RECOMMENDATION_SUPERLATIVE);
    if (sup) {
      errors.push(
        `${at}: landmark says '${sup[0]}' — an unscoped superlative is an advertisement. Say what they are strong AT, in recommendedFor`,
      );
    }
    if (POPULARITY_AS_REASON.test(text)) {
      errors.push(
        `${at}: landmark offers a follower count as the reason — reach belongs in an evidence item, not in the recommendation`,
      );
    }
  }
  if (typeof person.recommendedFor === 'string') {
    const scope = person.recommendedFor;
    if (scope.trim() !== scope || scope.length < 12 || scope.length > 90) {
      errors.push(`${at}: recommendedFor must be a trimmed 12-90 character scope`);
    }
    const sup = scope.match(RECOMMENDATION_SUPERLATIVE);
    if (sup) errors.push(`${at}: recommendedFor says '${sup[0]}' — the scope names a topic, it does not re-assert quality`);
  }
  if (person.landmarkReviewed !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(person.landmarkReviewed))) {
    errors.push(`${at}: landmarkReviewed is ${shown(person.landmarkReviewed)} — it must be a YYYY-MM-DD date, when the recommendation was judged`);
  }

  const startPresent = ['startFor', 'startWhy'].filter((key) => person[key] !== undefined);
  if (startPresent.length === 1) {
    errors.push(`${at}: startFor and startWhy must be present together (have ${startPresent[0]})`);
  }
  if (person.startFor !== undefined) {
    if (!Array.isArray(person.startFor) || person.startFor.length === 0) {
      errors.push(`${at}: startFor must be a non-empty array of newcomer lane keys`);
    } else {
      for (const lane of person.startFor) {
        if (typeof lane !== 'string' || !START_LANES.has(lane)) {
          errors.push(`${at}: startFor lane '${lane}' is not one of ${[...START_LANES.keys()].join(', ')}`);
        } else if (!matchesLane(person, START_LANES.get(lane))) {
          const rule = START_LANES.get(lane);
          errors.push(
            `${at}: starts '${lane}' but shares none of that lane's ` +
              [
                rule.purposes ? `purposes (${rule.purposes.join(', ')})` : '',
                rule.topics ? `topics (${rule.topics.join(', ')})` : '',
                rule.personTypes ? `kinds of person (${rule.personTypes.join(', ')})` : '',
              ].filter(Boolean).join(' or ') +
              ` — a start is filed under a lane its own record says it serves`,
          );
        }
      }
      if (new Set(person.startFor).size !== person.startFor.length) {
        errors.push(`${at}: startFor repeats a lane`);
      }
    }
    if (typeof person.startWhy !== 'string' || person.startWhy.trim().length < 60) {
      errors.push(`${at}: startWhy must say who this person is and what makes their work distinctive, in at least 60 characters`);
    } else if (person.startWhy.length > 132) {
      // Not a style preference: a landmark tile is two grid rows tall and holds
      // exactly two lines of 0.8rem text. Swept every viewport width from 620
      // to 1520 — the longest sentence that still wraps to two lines at the
      // tightest two-column width is 130 characters, filling 97% of its second
      // line. Past that the sentence takes a third line and overflows onto the
      // tiles below. tests/e2e/people.spec.ts sweeps the widths and would catch
      // it, but this says so before the page is even built.
      errors.push(
        `${at}: startWhy is ${person.startWhy.length} characters; a landmark tile holds 132 at the tightest column width`,
      );
    } else {
      const merit = meritIn(person.startWhy);
      if (merit) errors.push(`${at}: startWhy says '${merit}' — describe what they publish, not how good it is`);
      if (POPULARITY_AS_REASON.test(person.startWhy)) {
        errors.push(`${at}: startWhy offers audience size as the reason to start there`);
      }
    }
  }

  // -- avatar: all four fields or none. A local file, never a hotlink.
  const avatarFields = ['avatar', 'avatarSource', 'avatarSourceUrl', 'avatarChecked'];
  const avatarPresent = avatarFields.filter((key) => person[key] !== undefined);
  if (avatarPresent.length > 0 && avatarPresent.length !== avatarFields.length) {
    errors.push(
      `${at}: avatar fields must be all present or all absent (have ${avatarPresent.join(', ')})`,
    );
  }
  if (person.avatar !== undefined) {
    if (typeof person.avatar !== 'string' || !AVATAR_PATH.test(person.avatar)) {
      errors.push(`${at}: avatar must be /people-avatars/<id>.png, .jpg or .webp`);
    } else {
      const match = person.avatar.match(AVATAR_PATH);
      if (match[1] !== id) {
        errors.push(`${at}: avatar filename must match the person id — one person, one file`);
      }
      const file = path.join(projectRoot, 'static', person.avatar.slice(1));
      if (!fs.existsSync(file)) {
        errors.push(`${at}: avatar file ${person.avatar} is missing from static/`);
      } else {
        const bytes = fs.statSync(file).size;
        if (bytes > AVATAR_BYTES_CAP) {
          errors.push(`${at}: avatar is ${bytes} bytes, over ${AVATAR_BYTES_CAP} — keep the thumbnail small`);
        }
        if (bytes < 32) {
          errors.push(`${at}: avatar file is empty or truncated`);
        }
      }
    }
    if (!AVATAR_SOURCES.has(person.avatarSource)) {
      errors.push(
        `${at}: avatarSource '${person.avatarSource}' is not one of ${[...AVATAR_SOURCES].join(', ')}`,
      );
    }
    if (!isHttps(person.avatarSourceUrl)) {
      errors.push(`${at}: avatarSourceUrl must be a plain https URL`);
    } else if (isRejectedAvatarHost(person.avatarSourceUrl)) {
      errors.push(
        `${at}: avatarSourceUrl host is not an allowed identity source (X/YouTube CDN, unavatar, or Google Images)`,
      );
    } else if (SIGNED_URL.test(person.avatarSourceUrl)) {
      errors.push(
        `${at}: avatarSourceUrl is a signed or expiring URL — record the public page the picture is shown on (data/people-avatars/RESEARCH.md §9)`,
      );
    } else if (BLOCKED_AVATAR_SOURCES.has(person.avatarSourceUrl)) {
      errors.push(
        `${at}: avatarSourceUrl is in data/people-avatars/blocked-sources.txt — a QA review rejected this picture`,
      );
    }
    if (HELD_ON_MONOGRAM.has(id)) {
      errors.push(
        `${at}: is held on the monogram in data/people-avatars/do-not-assign.txt — remove the four avatar fields and the file, or lift the hold with new evidence (qa-reversions.txt says why it was set)`,
      );
    }
    if (typeof person.avatarChecked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(person.avatarChecked)) {
      errors.push(`${at}: avatarChecked is ${shown(person.avatarChecked)} — it must be a YYYY-MM-DD date`);
    }
  }
}

// ------------------------------------------------------------------- balance
//
// The balance ceilings (one kind of person past 38%, research past a fifth,
// too few non-English publishers, too few regions, an unused purpose or person
// type) are no longer checked here. They are editorial judgements about who
// the directory lists, and since 2026-09-18 they are reported by `npm run
// doctor` from scripts/lib/people-balance.mjs, which explains the move. What
// stays a gate below is what the page depends on: the newcomer lane floors.

// ---------------------------------------------------------- retired people
//
// data/retired-ids.json has a `people` namespace, separate from the landscape
// one because six people share an id with a catalogue row. A removed or merged
// person is recorded there, and a live person may not reuse the id. The
// landscape namespace is read too, so a `works` edge that names a retired row
// can say why it left and what replaced it.
const RETIRED_ENTRY_KEYS = new Set(['name', 'reason', 'removed', 'replacedBy']);
const retiredPeople = new Map();
const retiredRows = new Map();
{
  let registry = null;
  if (!fs.existsSync(retiredIdsFile)) {
    errors.push(
      'data/retired-ids.json is missing — retired person ids cannot be checked, so one could be reused unnoticed',
    );
  } else {
    try {
      registry = JSON.parse(fs.readFileSync(retiredIdsFile, 'utf8'));
    } catch (error) {
      errors.push(`data/retired-ids.json: unreadable — ${error.message}`);
    }
  }
  const section = registry?.people ?? {};
  if (typeof section !== 'object' || Array.isArray(section)) {
    errors.push('data/retired-ids.json: people must be an object of id → {name, reason, removed?, replacedBy?}');
  } else {
    for (const [id, entry] of Object.entries(section)) {
      const at = `data/retired-ids.json: people.${id}`;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        errors.push(`${at}: the id must be lower-case kebab-case, as person ids are`);
      }
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push(`${at}: must be an object {name, reason, removed?, replacedBy?}`);
        continue;
      }
      for (const key of Object.keys(entry)) {
        if (!RETIRED_ENTRY_KEYS.has(key)) {
          errors.push(`${at}: unknown field '${key}' — ${closedSetHint(key, RETIRED_ENTRY_KEYS)}`);
        }
      }
      if (typeof entry.name !== 'string' || entry.name.trim() === '') {
        errors.push(`${at}: name must be the name a reader knew them by`);
      }
      if (typeof entry.reason !== 'string' || entry.reason.trim().length < 20 || entry.reason.length > 300) {
        errors.push(`${at}: reason must be 20-300 characters — why they left, in words the next contributor can check`);
      }
      if (entry.removed !== undefined && (typeof entry.removed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.removed))) {
        errors.push(`${at}: removed is ${shown(entry.removed)} — it must be a YYYY-MM-DD date`);
      }
      if (entry.replacedBy !== undefined && (typeof entry.replacedBy !== 'string' || entry.replacedBy === '')) {
        errors.push(`${at}: replacedBy must be one live person id`);
      }
      retiredPeople.set(id, entry);
    }
  }
  const rows = registry?.landscape;
  if (rows && typeof rows === 'object' && !Array.isArray(rows)) {
    for (const [id, entry] of Object.entries(rows)) retiredRows.set(id, entry);
  }
}

// --------------------------------------------------------------------- works
//
// `works` names the catalogue rows a person authors, hosts or leads as the
// NAMED author, host or lead maintainer on the row's own primary source: their
// blog, newsletter, podcast or channel, a course they teach, a book they
// wrote, an open-source project they created or lead, a benchmark they built.
// Not their employer's products and not their team's. Those belong on the
// /made-by entity pages; a "By Jane" under every product her company ships
// would be a byline doing the work merit language used to do.
//
// The reverse ("By <name>" on the row's card) is derived at build time, so
// this is the only place the edge is authored and the only place it can be
// checked. It is resolved against data/landscape.json ONLY, because that is
// what the build derives from: a hub row's canonical id is the last segment of
// its permalink, and a status: "retired" row is a tombstone that names nothing.
const WORKS_MAX = 6;

// OWNERSHIP, the checkable half of "they make it": one of the row's own URLs
// (its homepage, its links.repository, or a hub page's `source:`) must be
// shown as theirs by one of the person's links or evidence URLs. The rules
// live in scripts/lib/works-ownership.mjs, which explains each one and why it
// is shaped the way it is; scripts/test-works-ownership.mjs pins them on the
// real cases that broke the first version. In short: the same page; their own
// account page on the host that owns the row (github.com/<owner>, not a commit
// list inside somebody else's repository); a commit, release or file page
// inside the row's own repository (not an issue, a discussion or a list of its
// stargazers); the same subdomain on a blogging platform, or the same project
// on a Pages or docs host (only a Pages root owns the whole subdomain); or the
// root of their own site. It cannot prove authorship; nothing mechanical can. What it does
// is make an unsupported edge fail, and the fix it asks for is evidence, not a
// waiver.

/** Canonical row id → what `works` needs to know about the row. */
function loadLandscapeRows() {
  if (!fs.existsSync(landscapeFile)) return null;
  const rows = new Map();
  for (const category of JSON.parse(fs.readFileSync(landscapeFile, 'utf8')).categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        const id =
          item.kind === 'hub'
            ? String(item.permalink ?? '').split('/').filter(Boolean).pop()
            : item.id;
        if (!id || rows.has(id)) continue;
        rows.set(id, {id, item, pillar: category.key, tombstone: item.status === 'retired'});
      }
    }
  }
  return rows;
}

// A hub row's title and `source:` live in its page's front matter. Read only
// for the rows a works edge actually names, not for all 277 pages.
function hubFrontMatter(permalink) {
  const rel = String(permalink).replace(/^\/docs\//, '');
  for (const ext of ['.md', '.mdx']) {
    const file = path.join(projectRoot, 'docs', `${rel}${ext}`);
    if (!fs.existsSync(file)) continue;
    const block = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    const field = (name) =>
      block.match(new RegExp(`^${name}:\\s*(.+?)\\s*$`, 'm'))?.[1].replace(/^["']|["']$/g, '') ?? null;
    return {title: field('title'), source: field('source')};
  }
  return {title: null, source: null};
}

/** The URLs that say whose a row is: homepage or hub source, and repository. */
function rowOwnership(row) {
  const {item} = row;
  const urls = [];
  let name = item.name ?? row.id;
  if (item.kind === 'hub') {
    const fm = hubFrontMatter(item.permalink);
    if (fm.title) name = fm.title;
    if (fm.source) urls.push(fm.source);
  } else if (typeof item.homepage === 'string') {
    urls.push(item.homepage);
  }
  if (typeof item.links?.repository === 'string') urls.push(item.links.repository);
  return {name, urls};
}

function retiredRowNote(id) {
  const entry = retiredRows.get(id);
  if (!entry) return null;
  const replaced = entry.replacedBy ? `; replacedBy ${entry.replacedBy}` : '';
  return `'${id}' was retired: ${entry.reason}${replaced} (data/retired-ids.json)`;
}

// -------------------------------------------------------------------- covers
//
// `covers` names the TOOLS a person's recorded public work is about — a
// tutorial, a review, a walkthrough, a build with it — as catalogue row ids,
// so a card can say "Tools they cover: Claude Code" and /people?tool=<id>
// can list everyone who does (2026-10-22). It is not authorship (`works`) and
// not anything the tool's maker said. The checkable half: the person's own
// record names the tool — one of their evidence sentences, or their
// `publishes` line — so an edge with nothing behind it fails here, and the fix
// is evidence, not a waiver. Whether the page is ABOUT the tool rather than
// mentioning it in passing is the judgement the research wave records; it was
// made once per edge for the first 632 (audits/2026-10-22-people).
const COVERS_MAX = 6;
// Words a tool's catalogue name carries that its users leave out: "Codex" is
// "OpenAI Codex CLI", "Hugging Face" is "Hugging Face Hub". A closed list, so
// a name is never shortened to a word that means something else.
const MAKER_PREFIXES = new Set(['OpenAI', 'GitHub', 'Google', 'Microsoft', 'Anthropic', 'Meta', 'Amazon', 'AWS']);
const GENERIC_SUFFIXES = new Set(['CLI', 'Hub', 'App', 'app']);

/** The forms of a tool's name its users write, longest first. A trailing
 * bracket is the catalogue's gloss, not the name: "DeepSeek Harness (dsh)". */
function toolNameForms(name) {
  const full = String(name).trim();
  const words = full.replace(/\s*\([^)]*\)$/, '').split(/\s+/);
  const forms = new Set([full, words.join(' ')]);
  const start = words.length > 1 && MAKER_PREFIXES.has(words[0]) ? 1 : 0;
  const end = words.length - start > 1 && GENERIC_SUFFIXES.has(words.at(-1)) ? words.length - 1 : words.length;
  for (const [from, to] of [[start, words.length], [0, end], [start, end]]) {
    if (to > from) forms.add(words.slice(from, to).join(' '));
  }
  return [...forms];
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Case-insensitive, a space optional ("HuggingFace"), and bounded only by
// Latin letters and digits: Chinese and Japanese text runs a name into the
// words around it ("图解deepseek的grpo").
function namesTool(text, forms) {
  return forms.some((form) =>
    new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegExp(form).replace(/ /g, '\\s?')}(?:$|[^A-Za-z0-9])`, 'i').test(text),
  );
}

/** Checks one person's covers edges; returns how many resolved cleanly. */
function validateCovers(person, index, rows, byTool) {
  if (!person || typeof person !== 'object' || person.covers === undefined) return 0;
  const at = `people[${index}] ${typeof person.id === 'string' ? person.id : '(no id)'}`;
  const covers = person.covers;
  if (!Array.isArray(covers) || covers.length === 0 || covers.length > COVERS_MAX) {
    errors.push(`${at}: covers must be an array of 1-${COVERS_MAX} tool row ids — or no covers key at all`);
    return 0;
  }
  if (!rows) {
    errors.push(`${at}: covers cannot be resolved — data/landscape.json is missing`);
    return 0;
  }
  const said = [person.publishes, ...(Array.isArray(person.evidence) ? person.evidence.map((item) => item?.shows) : [])]
    .filter((text) => typeof text === 'string');
  const seenHere = new Set();
  let clean = 0;
  for (const toolId of covers) {
    if (typeof toolId !== 'string' || !toolId) {
      errors.push(`${at}: covers entries must be non-empty row ids`);
      continue;
    }
    if (seenHere.has(toolId)) {
      errors.push(`${at}: covers repeats '${toolId}'`);
      continue;
    }
    seenHere.add(toolId);
    const row = rows.get(toolId);
    if (!row || row.tombstone) {
      const note = retiredRowNote(toolId);
      errors.push(
        note
          ? `${at}: covers ${note} — update covers`
          : `${at}: covers '${toolId}' matches no live row in data/landscape.json — ` +
              closedSetHint(toolId, [...rows.keys()], {source: 'data/landscape.json'}),
      );
      continue;
    }
    if (row.pillar !== 'tools') {
      errors.push(`${at}: covers '${toolId}' is a ${row.pillar} row — covers names tools; a course or programme they made belongs in works`);
      continue;
    }
    const {name} = rowOwnership(row);
    const forms = toolNameForms(name);
    if (!said.some((text) => namesTool(text, forms))) {
      errors.push(
        `${at}: covers '${toolId}' but no evidence sentence and no publishes line names ${forms.map((form) => `'${form}'`).join(' or ')} — cite the page where they cover it`,
      );
      continue;
    }
    byTool.set(toolId, (byTool.get(toolId) ?? 0) + 1);
    clean += 1;
  }
  return clean;
}

/** Checks one person's works edges; returns how many resolved cleanly. */
function validateWorks(person, index, rows) {
  if (!person || typeof person !== 'object' || person.works === undefined) return 0;
  const id = typeof person.id === 'string' ? person.id : `(no id at people[${index}])`;
  const at = `people[${index}] ${id}`;
  const works = person.works;
  if (Array.isArray(works) && works.length === 0) {
    // The maintainer arrives here straight from the dangling-works message,
    // having just deleted the id it named. "works must be an array of 1-6"
    // reads as "put one back", which re-creates the edge that was wrong.
    errors.push(
      `${at}: works is empty — delete the key. A person with no catalogued work is fine; an empty works list is not, and re-adding a removed row id to satisfy this line re-creates the dangling edge. If their remaining value is a resource the Hub does not list, catalogue the resource (CONTRIBUTING, "Remove a person").`,
    );
    return 0;
  }
  if (!Array.isArray(works) || works.length > WORKS_MAX) {
    errors.push(
      `${at}: works must be an array of 1-${WORKS_MAX} catalogue row ids — the rows they author, host or lead`,
    );
    return 0;
  }
  if (!rows) {
    errors.push(`${at}: works cannot be resolved — data/landscape.json is missing`);
    return 0;
  }
  const personUrls = [
    ...Object.values(person.links && typeof person.links === 'object' ? person.links : {}),
    ...(Array.isArray(person.evidence) ? person.evidence.map((item) => item?.url) : []),
  ].filter((url) => typeof url === 'string');
  const who = typeof person.name === 'string' ? person.name : id;
  const seen = new Set();
  let resolved = 0;
  for (const rowId of works) {
    if (typeof rowId !== 'string' || rowId === '') {
      errors.push(`${at}: works entries must be non-empty row ids`);
      continue;
    }
    if (seen.has(rowId)) {
      errors.push(`${at}: works repeats '${rowId}'`);
      continue;
    }
    seen.add(rowId);
    const row = rows.get(rowId);
    if (!row || row.tombstone) {
      const note = retiredRowNote(rowId);
      errors.push(
        note
          ? `${at}: works ${note} — update works`
          : `${at}: works '${rowId}' matches no live row in data/landscape.json — removed or renamed? see data/retired-ids.json; update works. ` +
              closedSetHint(
                rowId,
                [...rows.values()].filter((r) => !r.tombstone).map((r) => r.id),
                {source: 'data/landscape.json'},
              ),
      );
      continue;
    }
    const {name, urls} = rowOwnership(row);
    if (!ownershipMatch(urls, personUrls)) {
      errors.push(
        `${at}: works '${rowId}' — no link or evidence URL of ${who} points at ${name} ` +
          `(${urls.join(', ') || 'it has no homepage, repository or source'}) — add the evidence ` +
          `that they make it, or drop the edge (employer or team products belong on /made-by). ` +
          `An author page on a shared or employer site, or a commit or pull request in another ` +
          `repository, is not ownership; scripts/lib/works-ownership.mjs lists what is`,
      );
      continue;
    }
    resolved += 1;
  }
  return resolved;
}

// ---------------------------------------------------------------------- main

if (!fs.existsSync(peopleFile)) {
  console.error('data/people.json is missing');
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(peopleFile, 'utf8'));
} catch (error) {
  console.error(`data/people.json does not parse: ${error.message}`);
  process.exit(1);
}

const TOPICS = readSharedTopics();
const LANGUAGES = readLanguageCodes();

// No file-level `checked`, since 2026-09-18. It was one date for 995 people
// that no single review could have produced: merge-people-candidates.mjs
// stamped it on every run, first as a hardcoded day and then as the run date.
// The directory's "reviewed" date is now derived at build time as the newest
// per-person `checked`, which is a date somebody actually read something on.
const TOP_LEVEL_KEYS = ['version', 'comment', 'people'];
for (const key of Object.keys(data)) {
  if (key === 'checked') {
    errors.push(
      `data/people.json: top-level 'checked' is no longer accepted — the directory's reviewed date is derived at build as the newest person's checked; delete the key`,
    );
  } else if (!TOP_LEVEL_KEYS.includes(key)) {
    errors.push(
      `data/people.json: unknown top-level key '${key}' — ` +
        closedSetHint(key, TOP_LEVEL_KEYS, {}),
    );
  }
}
if (!Array.isArray(data.people)) {
  console.error('data/people.json: people must be an array');
  process.exit(1);
}

const seen = { ids: new Set(), names: new Map(), links: new Map() };
data.people.forEach((person, index) => validatePerson(person, index, seen, TOPICS, LANGUAGES));
{
  const rows = data.people.some((person) => person && (person.works !== undefined || person.covers !== undefined))
    ? loadLandscapeRows()
    : null;
  let edges = 0;
  let covered = 0;
  const byTool = new Map();
  data.people.forEach((person, index) => {
    edges += validateWorks(person, index, rows);
    covered += validateCovers(person, index, rows, byTool);
  });
  if (edges > 0) notes.push(`${edges} works edges resolve to live catalogue rows and pass the ownership check`);
  if (covered > 0) {
    notes.push(
      `${covered} covers edges name a live tool their record names; ${byTool.size} tools: ` +
        [...byTool].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([tool, n]) => `${tool} ${n}`).join(', '),
    );
  }
}
// A merged or renamed person's replacedBy must name somebody who is here.
for (const [id, entry] of retiredPeople) {
  if (typeof entry?.replacedBy !== 'string' || entry.replacedBy === '') continue;
  if (entry.replacedBy === id || !seen.ids.has(entry.replacedBy)) {
    errors.push(
      `data/retired-ids.json: people.${id}: replacedBy '${entry.replacedBy}' is not a live person — ` +
        closedSetHint(entry.replacedBy, seen.ids, {source: 'data/people.json'}),
    );
  }
}
// Measured, never judged: see scripts/lib/people-balance.mjs for why the
// ceilings that used to fail here are now doctor warnings.
notes.push(...peopleBalanceNotes(data.people));
// One line, never a failure, so the move to doctor cannot read as the checks
// having been deleted: whoever runs only this validator still learns that a
// ceiling is crossed and where the details are.
{
  const warnings = peopleBalanceWarnings(data.people).length;
  notes.push(
    warnings > 0
      ? `balance: ${warnings} editorial warning(s), not a failure — read them with 'npm run doctor' (People balance)`
      : `balance: no ceiling crossed — 'npm run doctor' (People balance) reports it when one is`,
  );
}

// The lanes are a judged set, not a grid.
//
// This block used to require EXACTLY five people per lane, and that pin is what
// produced the shape it was supposed to prevent: nine lanes times five slots
// got FILLED, so five database-infrastructure people ended up drawn as
// landmarks on a map about AI-assisted coding. The set was re-judged on
// 2026-09-08 — each lane as large as it deserves, and no larger — so what is
// checked is no longer a count per lane but the three properties that actually
// matter: a lane in the vocabulary has somebody behind it, no single lane is
// most of the band, and the band stays a band rather than becoming a second
// landscape.
//
// This comment used to name the band's size ("38 people across 8 lanes"); it
// was 37 within a day of being written. The size is counted from
// data/people.json below and printed in the notes line at the end of this
// block — read it there, dated by the run, rather than from prose here.
{
  const START_MIN_PER_LANE = 3;
  const START_MAX_LANE_SHARE = 0.5;
  const START_TOTAL_SHARE = 0.06;
  const byLane = new Map();
  const peopleWithStart = new Set();
  for (const person of data.people) {
    if (!person || !person.startFor) continue;
    peopleWithStart.add(person.id);
    for (const lane of person.startFor) byLane.set(lane, (byLane.get(lane) ?? 0) + 1);
  }
  for (const lane of START_LANES.keys()) {
    const count = byLane.get(lane) ?? 0;
    if (count < START_MIN_PER_LANE) {
      errors.push(
        `data/people.json: ${count} starting point(s) in '${lane}', below ${START_MIN_PER_LANE} —` +
          ` a lane the chooser offers has to have somebody behind it, so either judge more people` +
          ` into it or drop the lane from START_LANES and from STARTER_LANES in src/lib/peopleFilter.ts`,
      );
    }
  }
  const total = peopleWithStart.size;
  const biggest = [...byLane.entries()].sort((a, b) => b[1] - a[1])[0];
  if (biggest && total > 0 && biggest[1] / total > START_MAX_LANE_SHARE) {
    errors.push(
      `data/people.json: '${biggest[0]}' holds ${biggest[1]} of the ${total} starting points (${Math.round(
        (biggest[1] / total) * 100,
      )}%), over the ${Math.round(START_MAX_LANE_SHARE * 100)}% ceiling — a chooser whose lanes are one lane is not a chooser`,
    );
  }
  if (total > 0 && total / data.people.length > START_TOTAL_SHARE) {
    errors.push(
      `data/people.json: ${total} starting points is ${((total / data.people.length) * 100).toFixed(1)}% of the directory, over the ${START_TOTAL_SHARE * 100}% ceiling — the band must stay a band`,
    );
  }
  if (total > 0) {
    notes.push(`${total} people in ${byLane.size} newcomer lanes (${((total / data.people.length) * 100).toFixed(1)}% of the directory)`);
  }
  // The page draws a chip for each STARTER_LANES entry. A lane only here
  // would never be offered; a lane only there would be a chip this file never
  // checks. Parsed, like the topics, from the one file that defines it.
  const filterFile = path.join(projectRoot, 'src', 'lib', 'peopleFilter.ts');
  const source = fs.existsSync(filterFile) ? fs.readFileSync(filterFile, 'utf8') : '';
  const block = source.match(/export const STARTER_LANES[^[]*\[([\s\S]*?)\n\] as const;/);
  const pageKeys = block ? [...block[1].matchAll(/^\s*key: '([a-z0-9-]+)'/gm)].map((m) => m[1]) : [];
  if (pageKeys.length === 0) {
    errors.push(`src/lib/peopleFilter.ts: STARTER_LANES not found or empty — the lane keys cannot be compared with START_LANES`);
  } else {
    const onlyPage = pageKeys.filter((key) => !START_LANES.has(key));
    const onlyHere = [...START_LANES.keys()].filter((key) => !pageKeys.includes(key));
    if (onlyPage.length || onlyHere.length) {
      errors.push(
        `lane keys disagree: ${onlyPage.length ? `only in STARTER_LANES (${onlyPage.join(', ')})` : ''}` +
          `${onlyPage.length && onlyHere.length ? '; ' : ''}` +
          `${onlyHere.length ? `only in START_LANES here (${onlyHere.join(', ')})` : ''} — keep the two lists equal`,
      );
    }
  }
}

// Order is a maintenance property, not a display one: the page sorts for the
// reader, and a file kept in id order makes a two-person diff readable.
const ids = data.people.map((p) => (p && p.id) || '');
const sorted = [...ids].sort();
if (ids.some((id, index) => id !== sorted[index])) {
  const firstOutOfPlace = ids.find((id, i) => id !== sorted[i]);
  errors.push(
    `data/people.json: entries are not in id order (first out of place: '${firstOutOfPlace}') — keep the file sorted so a diff shows only what changed`,
  );
}

// /people names and orders its topics with Explore's six zones (TOPIC_ZONES in
// src/lib/peopleFilter.ts, a copy because that module cannot import the
// registry). Compared here with data/explore/registry.json, which Explore's
// model reads, so the Topic select, the jump line and /explore can never
// group the 18 areas two ways again — the drift this copy replaced.
{
  const registryFile = path.join(projectRoot, 'data', 'explore', 'registry.json');
  const filterFile = path.join(projectRoot, 'src', 'lib', 'peopleFilter.ts');
  const source = fs.existsSync(filterFile) ? fs.readFileSync(filterFile, 'utf8') : '';
  const block = source.match(/export const TOPIC_ZONES[^=]*=\s*\[([\s\S]*?)\n\];/);
  const pageZones = block
    ? [...block[1].matchAll(/\{key: '([a-z0-9-]+)', label: '([^']+)', topics: \[([^\]]*)\]\}/g)].map((m) => ({
        key: m[1],
        label: m[2],
        topics: [...m[3].matchAll(/'([a-z0-9-]+)'/g)].map((t) => t[1]),
      }))
    : [];
  const registryZones = fs.existsSync(registryFile)
    ? (JSON.parse(fs.readFileSync(registryFile, 'utf8')).zones?.list ?? []).map((zone) => ({
        key: zone.key,
        label: zone.label,
        topics: [...(zone.topics ?? [])],
      }))
    : [];
  if (pageZones.length === 0) {
    errors.push('src/lib/peopleFilter.ts: TOPIC_ZONES not found or empty — /people cannot be compared with Explore\'s zones');
  } else if (registryZones.length === 0) {
    errors.push('data/explore/registry.json: zones.list not found — /people\'s TOPIC_ZONES cannot be checked');
  } else if (JSON.stringify(pageZones) !== JSON.stringify(registryZones)) {
    const first = registryZones.findIndex((zone, index) => JSON.stringify(zone) !== JSON.stringify(pageZones[index]));
    errors.push(
      `src/lib/peopleFilter.ts TOPIC_ZONES differs from data/explore/registry.json zones` +
        ` (first difference at zone ${first + 1}: '${registryZones[first]?.key ?? pageZones[first]?.key}')` +
        ` — copy the registry's zones, in its order, with its labels and topic order`,
    );
  } else {
    notes.push(`TOPIC_ZONES matches Explore's ${registryZones.length} zones`);
  }
}

// The derived topic list behind /landscape's "People publishing about this"
// link. If it drifts, that link is offered for a topic with nobody behind it
// (or withheld from one that has people) and nothing else would notice: a
// stale file is valid JSON and the page renders fine.
{
  const derivedFile = path.join(projectRoot, 'src', 'data', 'peopleTopics.json');
  const expected = topicsWithPeople(data.people);
  let actual = null;
  try {
    actual = JSON.parse(fs.readFileSync(derivedFile, 'utf8'));
  } catch {
    errors.push(
      `src/data/peopleTopics.json is missing or unreadable — run 'npm run people:topics'`,
    );
  }
  if (actual && JSON.stringify(actual) !== JSON.stringify(expected)) {
    const missing = expected.filter((t) => !actual.includes(t));
    const extra = actual.filter((t) => !expected.includes(t));
    errors.push(
      `src/data/peopleTopics.json has drifted from data/people.json` +
        (missing.length ? ` (missing ${missing.join(', ')})` : '') +
        (extra.length ? ` (offers ${extra.join(', ')} with nobody behind it)` : '') +
        ` — run 'npm run people:topics'`,
    );
  }
}

// The per-topic PEOPLE counts /landscape and /learning print beside their
// "People publishing about this" links. generate-people-topics.mjs writes this
// file with its four siblings, and until 2026-09-18 it was the only one of the
// five that nothing checked: a person added without regenerating left both
// pages quoting the old number, and a stale integer renders like a fresh one.
{
  const countsFile = path.join(projectRoot, 'src', 'data', 'peopleCountsByTopic.json');
  const expected = peopleCountsByTopic(data.people.filter((p) => p && typeof p === 'object'));
  let actual = null;
  try {
    actual = JSON.parse(fs.readFileSync(countsFile, 'utf8'));
  } catch {
    errors.push(`src/data/peopleCountsByTopic.json is missing or unreadable — run 'npm run people:topics'`);
  }
  if (actual && JSON.stringify(actual) !== JSON.stringify(expected)) {
    const wrong = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
      .filter((t) => actual[t] !== expected[t])
      .sort()
      .slice(0, 3);
    errors.push(
      `src/data/peopleCountsByTopic.json has drifted from data/people.json` +
        (wrong.length
          ? ` (e.g. ${wrong.map((t) => `${t}: shows ${actual[t] ?? 'nothing'}, is ${expected[t] ?? 'nothing'}`).join('; ')})`
          : '') +
        ` — run 'npm run people:topics'`,
    );
  }
}

// The per-topic catalogue counts shown on a person's chips. These derive from
// data/landscape.json, which changes far more often than data/people.json, so
// the stale case here is the likely one rather than the exotic one: the
// catalogue grows, the chips keep quoting last month's numbers, and nothing
// looks wrong because a stale integer renders exactly like a fresh one.
{
  const countsFile = path.join(projectRoot, 'src', 'data', 'topicResourceCounts.json');
  if (!fs.existsSync(landscapeFile)) {
    errors.push('data/landscape.json is missing, so the topic resource counts cannot be checked');
  } else {
    const expected = resourceCountsByTopic(JSON.parse(fs.readFileSync(landscapeFile, 'utf8')).categories);
    let actual = null;
    try {
      actual = JSON.parse(fs.readFileSync(countsFile, 'utf8'));
    } catch {
      errors.push(`src/data/topicResourceCounts.json is missing or unreadable — run 'npm run people:topics'`);
    }
    if (actual && JSON.stringify(actual) !== JSON.stringify(expected)) {
      const wrong = Object.keys(expected).filter((t) => actual[t] !== expected[t]).slice(0, 3);
      errors.push(
        `src/data/topicResourceCounts.json has drifted from data/landscape.json` +
          (wrong.length ? ` (e.g. ${wrong.map((t) => `${t}: shows ${actual[t]}, is ${expected[t]}`).join('; ')})` : '') +
          ` — run 'npm run people:topics'`,
      );
    }

    // Same guard for the learning map's own count. It is a DIFFERENT number
    // from the one above — resources only, not the whole catalogue — and
    // offering the larger one beside a link into /learning would promise more
    // than that page holds.
    const learningFile = path.join(projectRoot, 'src', 'data', 'topicLearningCounts.json');
    const expectedLearning = learningCountsByTopic(
      JSON.parse(fs.readFileSync(landscapeFile, 'utf8')).categories,
    );
    let actualLearning = null;
    try {
      actualLearning = JSON.parse(fs.readFileSync(learningFile, 'utf8'));
    } catch {
      errors.push(`src/data/topicLearningCounts.json is missing or unreadable — run 'npm run people:topics'`);
    }
    if (actualLearning && JSON.stringify(actualLearning) !== JSON.stringify(expectedLearning)) {
      const wrong = Object.keys(expectedLearning)
        .filter((t) => actualLearning[t] !== expectedLearning[t])
        .slice(0, 3);
      errors.push(
        `src/data/topicLearningCounts.json has drifted from data/landscape.json` +
          (wrong.length
            ? ` (e.g. ${wrong.map((t) => `${t}: shows ${actualLearning[t]}, is ${expectedLearning[t]}`).join('; ')})`
            : '') +
          ` — run 'npm run people:topics'`,
      );
    }

    // Same gate for the topic adjacency /learning prints. A derived file with no
    // drift check is the shape-not-truth failure this repo keeps relearning: the
    // page would keep offering yesterday's neighbours with today's confidence,
    // and nothing would say so. This is the one that matters most of the three,
    // because a stale neighbour is a claim about the catalogue rather than a
    // count a reader can eyeball.
    const relatedFile = path.join(projectRoot, 'src', 'data', 'relatedTopics.json');
    const expectedRelated = relatedTopics(
      JSON.parse(fs.readFileSync(landscapeFile, 'utf8')).categories,
    );
    let actualRelated = null;
    try {
      actualRelated = JSON.parse(fs.readFileSync(relatedFile, 'utf8'));
    } catch {
      errors.push(
        `src/data/relatedTopics.json is missing or unreadable — run 'npm run people:topics'`,
      );
    }
    if (actualRelated && JSON.stringify(actualRelated) !== JSON.stringify(expectedRelated)) {
      const wrongTopics = Object.keys(expectedRelated)
        .filter(
          (t) =>
            JSON.stringify(actualRelated[t]) !== JSON.stringify(expectedRelated[t]),
        )
        .slice(0, 3);
      errors.push(
        `src/data/relatedTopics.json has drifted from data/landscape.json` +
          (wrongTopics.length
            ? ` (e.g. ${wrongTopics
                .map(
                  (t) =>
                    `${t}: shows ${(actualRelated[t] ?? [])
                      .map((n) => n.key)
                      .join('+') || 'none'}, is ${(expectedRelated[t] ?? [])
                      .map((n) => n.key)
                      .join('+') || 'none'}`,
                )
                .join('; ')})`
            : '') +
          ` — run 'npm run people:topics'`,
      );
    }
  }
}

// The per-language people counts behind /learning's "People who publish in
// Español (n)". Derived like their topic siblings, and checked like them: a
// stale count renders exactly like a fresh one. (The other direction's count,
// learning entries per language, is emitted by the build from the projection
// /learning filters — plugins/materials-index.js — so it cannot drift.)
{
  const pairs = [
    ['peopleCountsByLanguage.json', peopleCountsByLanguage(data.people.filter((p) => p && typeof p === 'object')), 'data/people.json'],
  ];
  for (const [name, expected, source] of pairs) {
    let actual = null;
    try {
      actual = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src', 'data', name), 'utf8'));
    } catch {
      errors.push(`src/data/${name} is missing or unreadable — run 'npm run people:topics'`);
    }
    if (actual && JSON.stringify(actual) !== JSON.stringify(expected)) {
      const wrong = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
        .filter((key) => actual[key] !== expected[key])
        .sort()
        .slice(0, 3);
      errors.push(
        `src/data/${name} has drifted from ${source}` +
          (wrong.length ? ` (e.g. ${wrong.map((key) => `${key}: shows ${actual[key] ?? 'nothing'}, is ${expected[key] ?? 'nothing'}`).join('; ')})` : '') +
          ` — run 'npm run people:topics'`,
      );
    }
  }
}

if (possibleCuts.length > 0) {
  notes.push(
    `${possibleCuts.length} evidence sentence(s) run to 217-220 characters and end in a bare full stop — the shape of a cut; re-read them when next checked (${possibleCuts.slice(0, 6).join(', ')}${possibleCuts.length > 6 ? ', …' : ''})`,
  );
}

if (errors.length > 0) {
  console.error(`People validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`People validation passed: ${data.people.length} people.`);
for (const note of notes) console.log(`  ${note}`);
