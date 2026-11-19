// Gating checks for data/landscape.json — the single source of map truth
// behind /landscape.
//
// The map makes three promises that can silently rot, and each has a check
// that executes it rather than trusting it (the lesson this repo keeps
// re-learning: validate the truth, not the shape):
//
//   1. COMPLETENESS. Every external entry page in the three source-backed doc
//      sections (tools / learn / opportunities — "external" = carries a `source:` URL,
//      the same definition plugins/materials-index.js and validate-content.mjs
//      use) appears on the map exactly once. The map may never know less than
//      the docs do. Direction two: every hub reference resolves to a real
//      docs file.
//   2. IDENTITY. A map-only item whose domain matches a hub entry's source
//      domain is the same product listed twice — the moment it gains an entry
//      page it must switch kind, and this check is what notices.
//   3. EVIDENCE. Map-only items carry their own cost claim; each must name
//      the official page a human read and the date they read it. Time decay
//      of that date is freshness-report territory (advisory, never gating) —
//      here we gate only on the field being present and well-formed.
//
// Logos: data/logos-manifest.json rows and static/logos/ files must match
// bidirectionally; files have size caps and SVGs are sanitized (no scripts,
// no external references — the site makes zero runtime external requests).
// An item with NO logo is legal (letter-fallback tile); an inconsistent
// manifest is not.
//
// `node scripts/validate-landscape.mjs --print-missing` prints ready-to-paste
// hub stubs for any unmapped entries instead of just failing (report-only
// helper; nothing here edits content). `--verbose` additionally prints every
// valid same-domain coexistence declaration. Those records are useful while
// debugging identity, but made an ordinary successful run exceed 1,100 lines.

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {closedSetHint} from './lib/closed-set.mjs';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  loadLandscapeSource,
  serializeLandscape,
} from './lib/landscape-source.mjs';

// What counts as "the same place" for a URL is written once, in
// plugins/lib/url-identity.js, and imported here rather than copied. This file
// carried its own identityOf until 2026-09-18; the copies agreed, and nothing
// made them keep agreeing. Resolved from this script's own location, so a run
// from a fixture root still loads the real module.
const require = createRequire(import.meta.url);
const {identityOf, accountIdentity} = require('../plugins/lib/url-identity.js');
// Who publishes a row: the same seven values hub pages carry as `made_by`,
// from the one list both validators read (plugins/lib/made-by.js).
const MADE_BY = new Set(require('../plugins/lib/made-by.js').MADE_BY_VALUES);
// The icons a shelf group or a shelf may name as `glyph` (src/lib/entryGlyph.ts):
// the names src/css/shelf-glyphs.css draws — read beside this script, like the
// requires above, so a run from a copy's cwd works.
const GLYPH_NAMES = new Set(
  [
    ...fs
      .readFileSync(new URL('../src/css/shelf-glyphs.css', import.meta.url), 'utf8')
      .matchAll(/\[data-plate-glyph='([a-z-]+)'\]/g),
  ].map((match) => match[1]),
);
// The reader-intent matcher the pages run (plugins/lib/intent-match.js), so the
// route and orphan checks below judge a row exactly as the shelf page groups it.
const {intentKeyFor, matchProblems} = require('../plugins/lib/intent-match.js');
// Who can apply (access.audience), the vocabulary the Navigator filters on and
// validate-content checks in front matter (plugins/lib/audience.js).
const {audienceProblems} = require('../plugins/lib/audience.js');
const {excludedCountryProblems} = require('../plugins/lib/access-countries.js');

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const manifestFile = path.join(projectRoot, 'data', 'logos-manifest.json');
const logoAliasesFile = path.join(projectRoot, 'data', 'logo-brand-aliases.json');
const logosDir = path.join(projectRoot, 'static', 'logos');
const languageLabelsFile = path.join(projectRoot, 'src/data/languageLabels.json');

// Everything below validates data/landscape.json, which is GENERATED from
// data/landscape-source/**. Editing a source file and running this script
// alone therefore validates the PREVIOUS build of the catalogue and passes,
// which is a false green that has been hit repeatedly: the edit looks
// checked and nothing checked it. `npm run check` is safe because it runs
// landscape:check first; a standalone run had no such guard.
//
// This is a read-only comparison. It never writes landscape.json — the fix
// is an explicit `npm run landscape:generate`, because generation is a
// mutation and mutations should be asked for, not performed by a validator.
{
  const sourceDirectory = path.join(projectRoot, LANDSCAPE_SOURCE_DIRECTORY);
  if (fs.existsSync(sourceDirectory)) {
    try {
      const expected = serializeLandscape(loadLandscapeSource(sourceDirectory));
      const actual = fs.existsSync(landscapeFile)
        ? fs.readFileSync(landscapeFile, 'utf8')
        : null;
      if (actual !== expected) {
        console.error(
          'data/landscape.json is stale: it does not match data/landscape-source/.\n' +
            'Validating it now would check the previous catalogue, not your edit.\n' +
            'Run: npm run landscape:generate',
        );
        process.exit(1);
      }
    } catch (error) {
      console.error(
        `data/landscape-source/: unreadable, so staleness cannot be ruled out — ${error.message}`,
      );
      process.exit(1);
    }
  }
}

const errors = [];
const notes = [];
const verboseNotes = [];
const printMissing = process.argv.includes('--print-missing');
const verbose = process.argv.includes('--verbose');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// A date message prints the value it rejected and the format it wanted.
// "costEvidence.checked malformed" sent the reader back into a 5,000-line
// shelf file to find out what was wrong with a field whose value the
// validator was already holding.
function notADate(value) {
  const shown = typeof value === 'string' ? `'${value}'` : String(value);
  return `${shown} is not a YYYY-MM-DD date`;
}

// Where a row lives, as the file a maintainer opens. Errors used to say
// `resources/books` or a shelf's display label, and neither is a path: the
// row is edited in data/landscape-source/<pillar>/<shelf>.json, and the
// generated data/landscape.json this script reads is never hand-edited.
function shelfFileOf(categoryKey, shelfKey) {
  return `${LANDSCAPE_SOURCE_DIRECTORY}/${categoryKey}/${shelfKey}.json`;
}

// A hub row's canonical id is the last segment of its permalink — the same
// token #landscape-entry-<id>, intents.starts and the logo slugs already use.
function canonicalIdOf(item) {
  if (item?.kind === 'hub') {
    return String(item.permalink ?? '').split('/').filter(Boolean).pop() ?? '';
  }
  return item?.id ?? '';
}

// 'unknown' exists so that "we could not establish the price from an official
// source" is recordable. Without it the only way to add an entry was to assert
// a price, which is how a catalogue starts guessing. It is deliberately
// expensive to use: an unknown cost must carry a costNote saying what was
// looked at, so it cannot become the lazy default.
const COSTS = new Set(['free', 'free-tier', 'freemium', 'student', 'paid', 'unknown']);
const LANGUAGE_CODES = new Set(
  Object.keys(JSON.parse(fs.readFileSync(languageLabelsFile, 'utf8'))),
);
const ACCESS_ACCOUNTS = new Set(['none', 'free', 'application', 'unknown']);
// Coverage is expressed by `kind`, not a review score. `status` survives only
// for retired research tombstones, which do not render.
const STATUSES = new Set(['retired']);

// Openness of the SOFTWARE, kept strictly separate from openness of a MODEL.
// The inventory audit found the two conflated in prose; encoding them as one
// field would bake that confusion into the data.
const OPENNESS = new Set(['open-source', 'source-available', 'proprietary', 'unknown']);

// Open weights are NOT open-source AI. A model whose weights are downloadable
// but whose training data and code are not published is 'open-weights', and
// saying so is the whole point of having a separate vocabulary.
const MODEL_OPENNESS = new Set([
  'open-weights', 'open-source-ai', 'proprietary', 'not-applicable', 'unknown',
]);

// REMOVED 2026-08-03: SDLC_STAGES (12 values) and AXES (3 values). The first
// had ZERO entries using it after three weeks — a vocabulary, a gate, and
// three negative-control tests standing guard over an empty field, which is
// this repo's own named failure mode turned inside out. The second was carried
// by 12 of 979 entries and rendered NOWHERE; the repo's standing rule (set
// when a language facet on 30 of 331 entries was refused) is that a facet is
// required across its pillar or it is absent. Deleting the data cost nothing a
// reader could see, because no reader could see it. standards-crosswalk.md §7
// remains the design record if either is ever wanted back — as a rendered,
// pillar-wide axis or not at all.

// "Runs on your device" and "your code stays on your device" are different
// questions, and conflating them is the third definitional trap in
// research/overnight/ai4se-taxonomy-research.md §10. Cline and Ollama are both
// local software; one ships your code to a vendor cloud and the other sends
// nothing. Two fields, because one cannot express that.
const DEPLOYMENT = new Set(['hosted', 'local', 'self-hosted', 'hybrid']);

// 'your-choice' is the most learner-important value here: it is the bridge
// between "a capable agent" and "can run without a hosted inference bill".
const INFERENCE_LOCATION = new Set(['on-device', 'vendor-cloud', 'your-choice', 'n/a']);
// Measured adoption, and the floor each signal must clear to count as one.
//
// This is the only field on the map that sorts anything by standing, so it
// records a NUMBER a reader can re-check on the cited page, never an
// adjective — the banned-praise pattern below would reject the adjective in
// any case. A signal under its floor is not strong enough to affect discovery
// order. The floor therefore lives here, executable, rather than in the
// judgement of whoever edits a shelf.
//
// Adoption is not quality, not health, and not fitness for a given reader.
// It answers one question only: can this reader expect to meet other people
// using it. Availability (`lifecycle`) and cost stay separate filters.
const ADOPTION_FLOORS = new Map([
  ['github-stars', 20000],
  ['package-downloads-monthly', 1000000],
  // A provider's user count is meaningless without its period: one billion
  // people a WEEK and one billion a MONTH are different claims, and a card
  // that renders both as "users" quietly equates them. The period therefore
  // lives in the signal name, so it cannot be dropped in display.
  // `published-users` stays for the case where the provider states no period.
  ['published-users', 1000000],
  ['published-users-weekly', 1000000],
  ['published-users-monthly', 1000000],
  ['survey-share-percent', 5],
]);

// Evidence links. Each is a place a reader can check a claim we make, or that
// we could not make. Closed set so a typo cannot invent a link type.
const LINK_KINDS = new Set([
  'documentation', 'repository', 'pricing', 'security', 'privacy', 'status', 'changelog',
  'community',
]);
const FACT_KINDS = new Set([
  'eligibility', 'application', 'commitment', 'region',
  'deadline', 'benefit', 'prerequisite',
]);

// Learning topics — a cross-cutting axis over the Resources pillar. The shelf
// answers "who made this" (a university, a vendor, an independent author); the
// topic answers "what does it teach". A reader arrives saying "I want to learn
// prompt engineering", and no provider shelf can answer that: the material is
// spread across university courseware, vendor academies, guides and video.
// Closed set, because a filter is only as honest as its vocabulary — a typo'd
// topic would quietly produce an option that matches nothing.
const TOPICS = new Set([
  'ai-assisted-coding', 'prompt-engineering', 'ai-agents', 'mcp-and-tools',
  'llm-foundations', 'machine-learning', 'model-customization', 'rag-and-data', 'ai-evaluation',
  'ai-safety-security', 'programming-foundations', 'web-development',
  'software-engineering-practice', 'devops-deployment', 'data-and-sql',
  // One 'accessibility' topic used to hold both halves of a word that means
  // two opposite things here: NVDA and Talon are what a disabled developer
  // WORKS WITH, Lighthouse and axe are what anyone TESTS OTHER PEOPLE'S sites
  // with. A blind reader filtering "Accessibility" got eleven results of which
  // four were about auditing someone else's web page. Split 2026-07-31.
  'coding-with-a-disability', 'building-accessible-software',
  'career-and-community',
]);

// Topics span ALL THREE pillars, since 2026-07-31. They were scoped to
// learning material on the reasoning that a reader filtering by topic wants
// something to read, not a vector database. Six expert reviewers independently
// showed that was backwards: with topics on Resources alone, filtering the map
// for "AI agents" returned courses and blog posts while hiding LangGraph,
// CrewAI, Claude Code, OpenHands, E2B and the free API tiers that would let a
// reader actually run one. The most useful question a reader can ask — show me
// everything about X: what to read, what to run it with, and how to get access
// — was the one question the data model could not answer.
//
// Level and scope stay learning-only. Those really are properties of study
// material; a vector database has no difficulty level.
const LEVEL_PILLAR = 'resources';

// Competences, from docs/skills/. The map described SUPPLY — tools by form
// factor, learning by provider, opportunities by mechanism — and nothing
// described what a reader is trying to become able to do. Six expert lenses
// converged on that, and the sharpest version was that this site already owns
// the missing vocabulary and never used it: thirteen competence pages with
// drills and a dependency graph, referenced by no entry on the map. So a
// reader who knows they are bad at reviewing code they did not write had no
// route from that knowledge to the things that would help.
//
// Optional by design, unlike topics. A vector database trains no competence,
// and forcing a skill onto it would make the facet meaningless. Capped at
// three for the same reason the topic list is.
const SKILLS = new Set([
  'prompting-and-context', 'plan-before-you-build', 'designing-ai-boundaries',
  'debugging-with-ai', 'testing-with-ai', 'ai-assisted-code-review',
  'evaluating-ai-outputs', 'git-and-version-control',
  'dependency-and-supply-chain-safety', 'collaborating-with-ai-and-humans',
  'asking-good-technical-questions', 'studying-with-ai', 'accessibility',
]);

// Difficulty, in the SAME three words the entry pages already use
// (validate-content.mjs LEVELS), so the map and the pages cannot drift into
// two dialects. Hub rows do not repeat it — the plugin reads it from their
// front matter, where it is already curated and gated.
//
// 'varies' was a fourth value here until 2026-10-22, the answer for a
// catalog, a marketplace, an ongoing blog or a forum. It answered no learner's
// question ("can I start here?") and held 380 rows, so it is retired: a row
// that spans levels carries the level where a learner STARTS with it (a real
// beginner on-ramp makes it newcomer; data/landscape-source/README.md, "What
// level does a learning row get?"). /learning maps an old ?level=varies link.
const MAP_ONLY_LEVELS = new Set(['newcomer', 'intermediate', 'advanced']);

// Can a reader finish it? Measured on this data, 136 of 296 learning entries
// are catalogs — libraries, marketplaces, academies holding many courses,
// channels, feeds. Until this field existed a six-module course and a
// 900-course subscription platform were the same tile with the same badges,
// so "teach me X" answered mostly with things that have no last lesson.
// Like `topics`, this is a map decision and applies to hub rows too.
const SCOPES = new Set(['single', 'course', 'catalog']);
const STRUCTURED_LEARNING_SHELF_SCOPE = new Map([
  ['single-lessons-and-material', 'single'],
  ['courses-you-can-finish', 'course'],
  ['learning-platforms', 'catalog'],
]);

// Landscape summaries describe identity and function, never comparative
// standing. Hub cards inherit `description` from their local entry pages, so
// this rule must cover both map-only summaries and source-backed doc entries.
// The phrases are intentionally narrow: "best practices" is a named Lighthouse
// audit category, while "best for" is an unevidenced recommendation.
//
// The unscoped superlatives at the front of this list are the ones
// LANDMARK_MERIT_LANGUAGE has always refused. A summary may never make a
// comparative claim at all (the rule stated just above), while a landmark MAY
// make a SCOPED one (the policy at LANDMARK_MERIT_LANGUAGE) — so the summary
// list should be at least as strict as the landmark list, and until
// 2026-09-20 it was looser: "The best terminal agent for reviewing diffs, and
// a must-read for every engineer who ships." passed the whole gate as a
// map-only summary. Measured when they were added: 0 of 2967 existing
// summaries fail on them, so no exemption list is needed. 'genuinely',
// 'honest' and the praise uses of 'real' joined on 2026-11-11 with the guide
// rule in scripts/lib/guide-merit-words.mjs (0 summaries used them).
const MERIT_LANGUAGE =
  /\b(?:the best|must[- ]read|must[- ]follow|the ultimate|the definitive|unmatched|perfect|number one|best[- ]in[- ]class|best for|leading|industry[- ](?:leading|standard)|flagship|world[- ]class|cutting[- ]edge|easiest|famous|most generous|generous|huge|popular|strong|great for|good place|better answers|free for (?:most|typical) (?:use|usage)|frontier models?|autonomous (?:AI )?software engineer|AI teammate|keeps? (?:the )?documentation up[- ]to[- ]date|self[- ]healing|finds? performance optimizations?|privately on (?:an? )?everyday laptops?|for practical model study|code you own|wide range of (?:app|application) types|real (?:editor|source code|free tier|playground|way to)|genuinely|honest(?:ly)?|honesty|longer technical work|AI[- ]first|very small (?:cloud )?quota|makes coding possible|how to get it safely|a fast (?:open-source )?(?:code editor|static-analysis tool)|surprise[- ]bill|tiny serverless|verified picks|honest (?:RAM )?guidance|quality to expect|privacy[- ]first|friendly (?:desktop )?app|the standard open-source|before they leak|useful evidence (?:when|for)|hand it a GitHub task|check back for the diff|light use included|more capacity on paid plans)\b/i;

function meritLanguageIn(text) {
  return typeof text === 'string' ? text.match(MERIT_LANGUAGE)?.[0] : null;
}

// ------------------------------------------------------------ LANDMARK RULES
//
// `landmark` is the only field on this map whose presence changes how big a
// tile is drawn, so what it MEANS is a policy decision, and the rules below are
// where that policy actually lives.
//
// WHAT IT MEANS, SINCE 2026-09-14: "this is one of the strongest options to
// use, learn from or follow within its stated category, and here is what it is
// particularly good for". It is an editorial recommendation. Quality,
// reliability, reputation, popularity and practical fit may all inform it.
//
// WHAT IT MEANT BEFORE, and why that changed: until today it meant orientation
// only — "a reader scanning this map can use this entry as a fixed point" —
// and merit language was refused outright so the field could not become a
// ranking. That policy had a real cost: two excellent tools could not both be
// recommended if they solved similar problems, because neither could claim the
// single "reference point" role. The judgement being made was a recommendation
// either way; the old rules only stopped it being said out loud.
//
// WHAT DID NOT CHANGE, because these are what protect the reader:
//   1. A recommendation must be SCOPED. `recommendedFor` says for whom or for
//      what, and it is required whenever `landmark` is present. "Strong choice"
//      with no "for" is the puffery the old rule was really aimed at.
//   2. An UNSCOPED SUPERLATIVE is still refused. "The best editor" is not a
//      recommendation, it is an advertisement, and no scope makes it checkable.
//      Words that describe a scoped quality — reliable, well-documented,
//      thorough, established — are now allowed, because they are the substance
//      of a recommendation rather than a claim of universal supremacy.
//   3. A NUMBER is still not a reason. "Used by 40M developers" answers a
//      different question, and adoption numbers belong in `adoption` with the
//      source and date that prove them. Popularity may inform the judgement;
//      it may not stand in for it.
//   4. `landmarkReviewed` records when the EDITORIAL judgement was last made,
//      kept deliberately separate from the `checked` dates on factual claims.
//      A price verified today does not make a recommendation current.
//
// Still separate from `routeStart`, which is ROUTING ("this shelf names it as
// a start for one intent group") and is derived from the shelf's intents block,
// never authored. Conflating the two in 2026-09-08 meant changing where a shelf
// sent a reader also changed which tiles were drawn large.
//
// WHY A SENTENCE AND NOT A BOOLEAN: a boolean can be set for any reason and
// none of them are readable afterwards. The sentence is the reason, it ships to
// the reader on the card and under the name, and it is the thing a reviewer
// argues with.
const LANDMARK_MERIT_LANGUAGE =
  /\b(?:the best|best[- ]in[- ]class|number one|no\.? ?1|the leading|world[- ]class|unmatched|unrivall?ed|second to none|must[- ]follow|must[- ]read|guru|legend(?:ary)?|rock ?star|thought[- ]leader|10x|superstar|luminary|titan|guiding light|the greatest|the definitive|the ultimate|perfect|flawless)\b/i;

const LANDMARK_POPULARITY_AS_REASON =
  /\b\d[\d.,]*\s*(?:k|m|b|thousand|million|billion)?\+?\s*(?:%|percent|stars?|users?|followers?|subscribers?|fans|downloads?|installs?|contributors?)\b/i;

// Same exemptions as the people validator, and for the same reasons written
// there: a programme title, a bare domain, an identifier and an idiom are all
// names, not claims this file is making.
const LANDMARK_TITLE_EXEMPTIONS =
  /Google Developer Expert|Microsoft MVP|GitHub Star|AWS Community Builder|Docker Captain|OWASP(?: [A-Z]{2,5})? Top 10|Best Practical/gi;
const LANDMARK_DOMAIN =
  /\b[\w-]+(?:\.[\w-]+)*\.(?:top|com|net|org|io|dev|ai|me|cn|jp|kr|co|uk|xyz|blog|app|sh|fm|tv|so|to|gg|re|it|de|fr|es|br|in|id)\b/gi;
const LANDMARK_IDIOM = /\bon top of\b|\bfrom the top\b|\btop[- ]level\b|\btop[- ]down\b/gi;
const LANDMARK_IDENTIFIER = /\b[\w]+(?:[-_/][\w]+)+\b|https?:\/\/\S+|@[\w.-]+/g;

function landmarkMeritIn(text) {
  if (typeof text !== 'string') return null;
  const prose = text
    .replace(LANDMARK_TITLE_EXEMPTIONS, '')
    .replace(LANDMARK_DOMAIN, ' ')
    .replace(LANDMARK_IDIOM, ' ')
    .replace(LANDMARK_IDENTIFIER, ' ')
    .replace(/"[^"]*"|“[^”]*”|'[^']{6,}'/g, ' ');
  return prose.match(LANDMARK_MERIT_LANGUAGE)?.[0] ?? null;
}

// A pick sentence that repeats its row's summary (2026-09-24). The Landscape
// card prints "Why we feature it: <landmark>" directly above "Purpose:
// <summary>", so a landmark made of the summary's own words tells the reader
// the same thing twice and leaves out what the pick is for: the fit, the
// requirement, the cost or access fact. Measured that day: 48 of 115 picks
// shared half their content words with the summary, 23 shared 60% or more.
//
// A WARNING, NOT AN ERROR. Word overlap is a crude proxy — a sentence can
// share nouns with its summary ("PDF", "Python") and still add the gate that
// matters — so the build does not fail on it; the note names the rows so a
// maintainer rereads them. Content words are the ones a reader would notice:
// lower-cased, three letters or more, minus the function words below.
const LANDMARK_REPEAT_SHARE = 0.6;
const LANDMARK_STOP_WORDS = new Set(
  ('the and for with from that this your you are its it into onto over under than then them they their what when where which ' +
    'while who why how can not but all any each one two use uses using used own also more most very just only even like via per ' +
    'out off our has have had was were will would should could may might been being about after before same such some other ' +
    'these those there here both every').split(' '),
);
function contentWordsOf(text) {
  return new Set(
    String(text ?? '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length >= 3 && !LANDMARK_STOP_WORDS.has(word)),
  );
}
/** Share of the landmark's content words that also appear in the summary. */
function landmarkSummaryOverlap(landmark, summary) {
  const own = contentWordsOf(landmark);
  if (own.size === 0 || !summary) return 0;
  const theirs = contentWordsOf(summary);
  let shared = 0;
  for (const word of own) if (theirs.has(word)) shared += 1;
  return shared / own.size;
}

// One sentence. Long enough to carry a reason, short enough that the reader
// scanning a map reads it rather than skips it — measured against the model
// sentence for MDN, which is 111 characters.
const LANDMARK_MIN = 40;
// A scope is a phrase, not a sentence: "teams adding review to a pull-request
// workflow", not a paragraph restating the reason.
const RECOMMENDED_FOR_MIN = 12;
const RECOMMENDED_FOR_MAX = 90;
// And at least five words (2026-09-24). A scope of four words or fewer was,
// in every case measured that day (24 of 115), the category restated —
// "Advanced NLP study", "Python test automation", "Model development and
// training" — which tells a reader nothing the shelf label did not. Five words
// is room for a reader AND a task ("Python learners checking AI-written
// functions"). It is a floor against the obvious case only: "Python test
// automation for beginners" passes, so the README's rule, not this count, is
// what a reviewer holds a scope to.
const RECOMMENDED_FOR_MIN_WORDS = 5;
const LANDMARK_MAX = 132;
// Per shelf: min(6, ceil(live / 10)), with a floor for small shelves and a
// ceiling of 8 once a shelf has 150 live rows (both explained in the body). A
// thirty-entry shelf gets three, and no shelf ever gets more than eight
// however large it grows. The point of the field is that a reader's eye lands on a
// few tiles; a shelf where every fourth tile is large has no reference points,
// only a busier mosaic.
//
// CORRECTED 2026-09-08: this function first shipped as min(3, ceil(live/12)),
// transcribed from the draft rubric, while the landmark set itself was
// authored to the rule that was actually decided — min(6, ceil(n/10)),
// recorded in the set's brief and in the session's decision note. The five
// largest resources shelves (learning platforms, courses, specifications,
// forums, video) carry 4-6 landmarks each and are the ones the wrong cap
// rejected; each of them sits at or under this one.
const LANDMARK_LARGE_SHELF = 150;
function landmarkCapFor(liveCount) {
  // ceil(n/10) is roughly a tenth of a shelf, which is a sensible density on a
  // big one and strands a small one. Under the 2026-09-08 meaning — sparse
  // ORIENTATION marks — that was fine: one fixed point per category was the
  // whole idea. Under the 2026-09-14 meaning it is not, because a category can
  // genuinely contain three strong choices and the formula allowed one.
  //
  // MEASURED before changing it: the cap bound on 15 of 53 shelves, and ten of
  // those are small competitive categories — general assistants at 14 live with
  // a cap of 2 (ChatGPT and Claude, so Gemini could not be named), visual
  // workflow builders at 8 with a cap of 1 (n8n, so Dify could not), code
  // review, AI-native editors, red-teaming, vector stores and supply-chain
  // security all the same shape. The large shelves were never the problem.
  //
  // So the floor scales with the shelf instead of the percentage: three on a
  // shelf big enough that three is still clearly a minority, two on a smaller
  // one, and the ordinary tenth once a shelf is big enough for that to be more.
  // A 14-entry shelf showing 3 large tiles is 21% — still plainly "these three",
  // as the rendered comparison showed — while 3 of 8 would read as "most of
  // this shelf", which is why the floor steps down rather than staying flat.
  //
  // The 5% whole-map ceiling is untouched and remains the binding constraint:
  // filling every shelf to this cap would be 220 landmarks, 7.0% of live
  // entries, so the ceiling still refuses it. Today's set is 100, 3.2%.
  //
  // RAISED TO 8 ON A SHELF OF 150+ LIVE ROWS (2026-09-24). The largest shelves
  // (class materials 441, platforms 242, courses 227, sponsored training 177)
  // carry six to twelve reader-question groups each, and at six picks a group
  // with none could get one only by taking a place a reader already relied on.
  // 8 of 227 is 3.5% of that shelf, still a sparse mark. The two extra places
  // are for groups that have no pick (README, "How to write one"); the count
  // cannot tell which group a place went to, so that half stays editorial.
  const floor = liveCount >= 12 ? 3 : liveCount >= 6 ? 2 : 1;
  const ceiling = liveCount >= LANDMARK_LARGE_SHELF ? 8 : 6;
  return Math.min(ceiling, Math.max(Math.ceil(liveCount / 10), floor));
}
// And across the whole map: 5% of live entries.
//
// MEASURED 2026-09-08, and worth knowing before trusting this line: filling
// every shelf to its own cap would yield 201 landmarks — 6.4% of 3,144 live
// entries — so this ceiling is the BINDING constraint in the limit, not a
// decoration: the per-shelf caps alone would let the map grow past the point
// where a large tile still means anything. Today's set is 88 (2.8%). It is
// also the rule that still holds if shelves are merged (53 shelves become 20
// and the per-shelf caps stop adding up to a small number), and it is the
// number to argue with rather than the arithmetic of 53 caps. Both branches
// were shown firing on planted data before being trusted.
const LANDMARK_TOTAL_SHARE = 0.05;

// Checks that hold for BOTH kinds of record, so they run once at the top of
// the item loop rather than twice inside the kind branches. Returns nothing;
// pushes into `errors`. `lifecycleRetired` is the row's own availability —
// map-only `lifecycle`, or a hub page's `access_status` — which the item alone
// cannot answer for a hub row.
function checkLandmark(item, where, label, errors, lifecycleRetired = false) {
  const value = item.landmark;
  if (value === undefined) return;
  if (typeof value !== 'string') {
    errors.push(`${where}: ${label} landmark must be a string — one sentence saying why this is a strong choice`);
    return;
  }
  const text = value.trim();
  if (text !== value) {
    errors.push(`${where}: ${label} landmark has leading or trailing whitespace`);
  }
  if (text.length < LANDMARK_MIN || text.length > LANDMARK_MAX) {
    errors.push(
      `${where}: ${label} landmark is ${text.length} characters — it must be ${LANDMARK_MIN}-${LANDMARK_MAX}, one sentence a reader reads at a glance`,
    );
  }
  if (!/\.$/.test(text)) {
    errors.push(`${where}: ${label} landmark must end with a period — it is a sentence, not a label`);
  }
  const merit = landmarkMeritIn(text);
  if (merit) {
    errors.push(
      `${where}: ${label} landmark says '${merit}' — an unscoped superlative is an advertisement, not a recommendation. Say what it is strong AT, in 'recommendedFor'`,
    );
  }
  if (LANDMARK_POPULARITY_AS_REASON.test(text)) {
    errors.push(
      `${where}: ${label} landmark offers a number as the reason — adoption numbers belong in 'adoption', with the source and date that prove them`,
    );
  }
  if (item.status === 'retired') {
    errors.push(
      `${where}: ${label} is retired and carries a landmark — a tombstone cannot be recommended`,
    );
  }
  // The same rule for a row that still renders but can no longer be used.
  // A tombstone is hidden everywhere, so a landmark on one only wasted a slot;
  // a lifecycle-retired row is drawn, and a landmark would draw it LARGE,
  // recommending to every reader a thing nobody can start today.
  if (lifecycleRetired) {
    errors.push(
      `${where}: ${label} is lifecycle 'retired' and carries a landmark — a retired row cannot be recommended; drop the landmark (and name the successor in replacedBy)`,
    );
  }

  // The scope. A recommendation with no "for whom or for what" is the puffery
  // the old merit rule was really aimed at, and it is the half a reader needs:
  // a demanding course can be an excellent choice for its intended audience and
  // a bad one for a beginner, and both statements are true at once.
  //
  // Required. Optional only during the 2026-09-14 migration; every one of the
  // 89 live recommendations carries a scope now, so a new one without it is an
  // omission rather than a leftover.
  const scope = item.recommendedFor;
  if (scope === undefined) {
    errors.push(
      `${where}: ${label} has a landmark but no recommendedFor — a recommendation must say who or what it is for`,
    );
  } else {
    if (typeof scope !== 'string' || scope.trim() !== scope) {
      errors.push(
        `${where}: ${label} recommendedFor must be a trimmed string — the audience or task this is a strong choice for`,
      );
    } else if (scope.length < RECOMMENDED_FOR_MIN || scope.length > RECOMMENDED_FOR_MAX) {
      errors.push(
        `${where}: ${label} recommendedFor is ${scope.length} characters — it must be ${RECOMMENDED_FOR_MIN}-${RECOMMENDED_FOR_MAX}`,
      );
    } else if (scope.split(/\s+/).length < RECOMMENDED_FOR_MIN_WORDS) {
      errors.push(
        `${where}: ${label} recommendedFor '${scope}' is ${scope.split(/\s+/).length} words — name a reader and a task in at least ${RECOMMENDED_FOR_MIN_WORDS} ("Python learners checking AI-written functions"), not the category ("Python test automation")`,
      );
    } else if (landmarkMeritIn(scope)) {
      errors.push(
        `${where}: ${label} recommendedFor says '${landmarkMeritIn(scope)}' — the scope names an audience or a task, it does not re-assert quality`,
      );
    }
    if (item.landmark === undefined) {
      errors.push(
        `${where}: ${label} has recommendedFor but no landmark — a scope with nothing to scope`,
      );
    }
  }

  // When the EDITORIAL judgement was last made. Deliberately not one of the
  // `checked` dates: a price verified today does not make a recommendation
  // current, and conflating them is how a stale endorsement looks fresh.
  const reviewed = item.landmarkReviewed;
  if (reviewed === undefined) {
    errors.push(
      `${where}: ${label} has a landmark but no landmarkReviewed — record when the recommendation was judged`,
    );
  } else {
    if (typeof reviewed !== 'string' || !ISO_DATE.test(reviewed)) {
      errors.push(
        `${where}: ${label} landmarkReviewed ${notADate(reviewed)} — when the recommendation itself was last judged`,
      );
    }
    if (item.landmark === undefined) {
      errors.push(
        `${where}: ${label} has landmarkReviewed but no landmark`,
      );
    }
  }
}

// Closed key set for map-only records. Until this existed a misspelled field
// was silently ignored, so a typo'd 'lifecyle' meant the lifecycle gate simply
// did not run and nothing said so.
const MAP_ONLY_KEYS = new Set([
  'kind', 'id', 'name', 'homepage', 'summary', 'cost', 'status', 'added',
  // The language the NAME is written in, for the few non-Latin names
  // src/lib/nameLanguage.ts cannot settle from the script or the domain (see
  // NAME LANGUAGE below). Written right after `name`, which it describes.
  'nameLanguage',
  'costEvidence', 'costNote', 'lifecycle', 'lifecycleDate', 'lifecycleNote',
  'lifecycleEvidence', 'sharesDomainWith', 'openness', 'license',
  'modelOpenness', 'links', 'linksChecked', 'facts',
  'deployment', 'inferenceLocation', 'topics', 'level', 'scope', 'skills',
  // Optional, evidence-bearing discovery metadata. These fields let a
  // map-only route participate in the same language and country navigators as
  // an authored entry without pretending that prose can be parsed reliably.
  'languageCodes', 'languageEvidence', 'access', 'adoption',
  // What KIND of thing this is within its shelf — see TRACKS below.
  'track',
  // One authored sentence saying why this entry is a reference point for a
  // reader scanning the map. Its PRESENCE is what draws the tile larger; see
  // LANDMARK RULES below for everything that keeps that from becoming a
  // ranking.
  'landmark',
  // The scope of that recommendation — for whom, or for what task — and the
  // date the editorial judgement was last made.
  'recommendedFor',
  'landmarkReviewed',
  // Relationships, authored once on the side that is hand-edited anyway and
  // derived in the other direction at build time. Both are foreign keys and
  // are checked as such below (ABOUT and REPLACEDBY): `about` on a Resources
  // row names the Tools rows it is specifically about; `replacedBy` on a
  // lifecycle-retired row names the live row a reader should use instead.
  'about',
  'replacedBy',
  // Who publishes it (2026-09-24): the made_by vocabulary hub pages already
  // carry, on any pillar. Optional — editors fill it row by row, on the
  // evidence of the owner the official page shows — and closed. A hub row's
  // publisher is its page's `made_by`, never a second copy here.
  'madeBy',
]);
// Hub rows do not override display facts inherited from the local entry.
// They may, however, add independently checked typed destinations: those are
// landscape evidence, not doc-frontmatter overrides.
// `topics` joins this set for the same reason `kind` is here: it is a MAP
// decision, not a display fact. Which shelf a hub page sits on is already
// decided in this file rather than in the page's front matter, and what a
// page teaches is the same kind of navigational judgement.
// `deployment` and `inferenceLocation` are the same kind of map decision:
// they power landscape filters and are not inherited from entry front matter.
const HUB_KEYS = new Set([
  'kind', 'permalink', 'links', 'linksChecked', 'topics', 'scope', 'skills',
  'deployment', 'inferenceLocation', 'adoption', 'track',
  // A map decision like `topics` and `track`: whether a reader scanning the
  // whole field should be able to use this row as a fixed point. It is not a
  // display fact the entry page owns, so it is authored here, on the stub.
  'landmark', 'recommendedFor', 'landmarkReviewed',
  // Relationships between rows are map decisions too, for the same reason:
  // the page describes one thing, the map places it beside the others.
  'about', 'replacedBy',
]);
// A shelf that groups must not grow a silent ungrouped tail.
//
// WHY THIS EXISTS: tracks fixed the flat-list problem, and the next failure is
// obvious — someone adds an entry with no track, it lands under "Not yet
// grouped", and nobody notices. That is precisely how the hand-written
// sections went stale: not by being wrong on the day they were written, but by
// nobody revisiting them as the shelf grew.
//
// So once a shelf is mostly tracked, every entry on it must either carry a
// track or appear in data/track-exemptions.json with a written reason. The
// reason matters more than the exemption: most of the current 67 are not a
// missing vocabulary key, they are an entry on the wrong shelf — 21
// conferences and calls for papers on a competitions shelf, affiliate schemes
// on a communities shelf, project hosting on a GPU shelf. That is a placement
// decision for the maintainer, and this file is its backlog rather than a way
// to look away from it.
const TRACK_EXEMPTION_FILE = path.join(projectRoot, 'data', 'track-exemptions.json');
const trackExemptions = fs.existsSync(TRACK_EXEMPTION_FILE)
  ? JSON.parse(fs.readFileSync(TRACK_EXEMPTION_FILE, 'utf8')).items ?? {}
  : {};
// Below this share a shelf is not "a grouped shelf" yet, and demanding a track
// for every entry would be demanding the classification before it is done.
const TRACKED_SHELF_SHARE = 0.6;

// `track` answers "what KIND of thing is this, within its shelf".
//
// WHY THIS EXISTS: a section page such as /docs/opportunities/fellowships-mentorships
// rendered its 75 entries as one undifferentiated run of tiles, and the
// maintainer's verdict was that it only listed every item, which misled
// and did not help. The obvious repair — write the groups out by hand — is what
// already failed: the page's hand-written table still described the ten
// programmes of the first version while the shelf grew past seventy.
//
// So the grouping lives in the data and the page renders it. The existing
// group axes could not do this: 73 of those 75 entries carry the same topic,
// `career-and-community`, so grouping by topic produced one bucket.
//
// A track is a browsing aid, NOT a claim about quality or eligibility. An
// entry belongs to the one track a reader would use to find it, so Outreachy
// sits under open-source mentorship rather than widening participation even
// though its eligibility is about under-representation.
const TRACKS = new Set([
  'agent-orchestration-desktops',
  'desktop-model-apps',
  'managed-backends',
  // Added 2026-09-25 with the app-stack discovery pass. "Databases & sign-in"
  // held only hosted services and no row that is sign-in alone; hosting held
  // only hosted platforms; retrieval had no group for graph RAG over your own
  // documents. Twins of the labels in src/components/ShelfLandscape.
  'self-hosted-backends',
  'sign-in-and-identity',
  'orms-and-migrations',
  'self-hosted-platforms',
  'graph-retrieval',
  'model-registries',
  'self-hosted-web-interfaces',
  'visual-workflow-builders',

  // The rest of the tools pillar, 2026-08-29 — mirror of the labels above.
  'agent-frameworks',
  'jvm-and-go-agent-frameworks',
  'ai-native-ides',
  // 2026-11-11: the personal-agents shelf was the one tracked shelf with no
  // track at all. What separates its rows is who runs the agent.
  'hosted-personal-agents',
  'self-hosted-personal-agents',
  'ai-native-security-platforms',
  'browser-automation-servers',
  'benchmark-methodology',
  'chat-assistants',
  'chunking-libraries',
  'codebase-understanding',
  'coding-agent-workflows',
  'dataset-tooling',
  'design-to-code',
  'developer-memory',
  'document-parsers',
  'documentation-generators',
  'embedded-and-extension-stores',
  'embedding-models-and-libraries',
  'evaluation-frameworks',
  'experiment-tracking',
  'fine-tuning-frameworks',
  'general-inference-apis',
  'guardrail-frameworks',
  'hosted-app-builders',
  'mobile-app-builders',
  'internal-tool-builders',
  'hosted-guardrail-services',
  'self-operated-agent-infrastructure',
  'managed-training-apis',
  'hosted-evaluation-platforms',
  'hosted-gateways',
  'hosted-review-agents',
  'hosted-sandboxes',
  'hosted-testing-platforms',
  'hosted-vector-services',
  'local-and-self-hosted-builders',
  'local-model-runners',
  'language-and-text-access',
  'mcp-tooling',
  'multi-provider-client-libraries',
  'on-device-runtimes',
  'opentelemetry-instrumentation',
  'output-checkers',
  'performance-profiling',
  'phone-dev-environments',
  'privacy-and-pii-tools',
  'protocol-conformance-tools',
  'quantisation-and-compression',
  'red-team-frameworks',
  'regional-and-public-apis',
  'reinforcement-learning-training',
  'repository-packagers',
  'routing-and-proxy-layers',
  'safety-classifier-models',
  'self-hosted-gateways',
  'self-hosted-sandboxes',
  'serverless-gpu-platforms',
  'serving-engines',
  'speech-and-embedding-apis',
  'test-generation',
  'threat-knowledge-bases',
  'tracing-and-evaluation-platforms',
  'training-infrastructure',
  'vector-databases',
  'vulnerability-scanners',
  'web-and-pipeline-ingestion',
  'web-and-ui-sdks',

  // Added 2026-09-24 with the work-surface and check-and-maintain regroup
  // (agents split by where the work runs, security by the failure it catches,
  // testing by the kind of check). Retired the same day, once no row used
  // them: hosted-agent-platforms, hosted-agent-services,
  // agent-runtimes-and-frameworks, scanners-and-linters and
  // accessibility-review-tools. Mirror of the labels in ShelfLandscape.
  'multi-model-and-private-relays',
  'task-specific-assistants',
  'agent-skills-and-plugins',
  'multi-agent-workspaces',
  'issue-to-pr-agents',
  'cloud-agent-workspaces',
  'large-scale-code-changes',
  'code-health-analysis',
  'review-workflow-tools',
  'test-runners',
  'linters-and-formatters',
  'hooks-and-local-ci',
  'accessibility-and-page-audits',
  'secret-scanners',
  'static-code-analysis',
  'dynamic-app-scanners',
  'dependency-and-sbom-scanners',
  'package-and-project-trust',
  'ci-and-infrastructure-config',
  'signing-and-model-artifacts',
  'agent-and-mcp-audits',

  // Added 2026-08-29 alongside the labels in src/components/ShelfLandscape.
  // These two lists must stay in sync: a key here without a label renders as a
  // raw slug, and a label without a key here fails the build.
  'terminal-coding-agents',
  'desktop-agent-environments',
  'research-and-reference-agents',
  'ide-plugins',
  'editor-agents',
  'platform-assistants',
  'self-hosted-assistants',
  'text-editor-plugins',
  'open-weight-families',
  'hosted-model-families',
  'code-specialised-models',
  // Added 2026-09-24 by the tools-stack reorganisation (language shelf, notebook
  // split, sandboxes by what they isolate, memory by how it is kept). Twins of
  // the labels in src/components/ShelfLandscape; the retired keys went with them.
  'east-asian-language-models',
  'south-and-southeast-asian-language-models',
  'european-language-models',
  // 2026-09-25: Latam-GPT is built for Latin American Spanish and Portuguese,
  // and the european track would have told a reader it was built for Europe.
  'latin-american-language-models',
  'arabic-hebrew-turkish-models',
  'african-language-models',
  'many-language-models',
  'speech-to-text-runtimes',
  'phone-model-apps',
  'model-chat-clients',
  'structured-output-libraries',
  'coding-agent-model-routers',
  'web-search-apis',
  'memory-layers',
  'graph-memory',
  'file-based-memory',
  'stateful-agent-platforms',
  'coding-assistant-memory',
  'coding-agent-containment',
  'mcp-server-isolation',
  'isolation-primitives',
  'eval-review-and-analysis',
  'application-monitoring',
  'coding-agent-monitoring',
  'threat-modelling-tools',
  'notebook-apps',
  'hosted-notebooks',
  'notebook-and-project-tooling',
  'browser-editors',
  'teaching-ides',
  'desktop-editors-and-tooling',
  'creative-and-media-apps',
  'deep-learning-frameworks',
  'pretrained-model-libraries',
  'classical-ml-and-nlp',
  // 2026-09-25: NumPy and pandas are neither classical ML nor NLP, and the
  // card prints its track label, so the stand-in would have mislabelled them.
  'arrays-and-dataframes',
  'static-site-hosting',
  'app-and-function-hosting',
  'ai-demo-hosting',
  'provider-free-tiers',
  'trial-credits',
  'no-account-public-apis',
  'gateways-and-routers',
  // 2026-09-24 (opp-access): the old 'public-and-academic-services' mixed a
  // Thai or Polish model anyone may register for with services only a
  // university's own members can sign into, and three prepaid APIs sat under
  // "without paying". Each now has a track whose group question is true of it.
  'language-and-national-model-services',
  'institution-model-services',
  'prepaid-model-providers',
  'screen-readers',
  'voice-control',
  'dictation-and-transcription',
  'alternative-input-devices',

  // Added 2026-08-28 alongside the labels in src/components/ShelfLandscape.
  // These two lists are twins: a key here with no label there renders as
  // "Not yet grouped", and a label there with no key here fails this check.
  // Nine shelves had no track vocabulary at all, so every entry on them was
  // ungrouped — 52 of 56 on the media shelf.
  'build-along-books',
  'build-alongs',
  'build-projects',
  'commentary-channels',
  'company-engineering-blogs',
  'competency-frameworks',
  'concept-explainers',
  'course-series',
  'course-textbooks',
  'curated-indexes',
  'early-career-roles',
  'essay-newsletters',
  'exercises-and-assignments',
  'explainer-channels',
  'funded-study-places',
  'general-qa-sites',
  // 2026-11-11: Discord and Slack servers, a WhatsApp community and a mailing
  // list moved beside the forums from Opportunities. A place to ask is a place
  // to ask, whether it keeps an archive or not.
  'chat-communities',
  'governance-and-policy',
  'guided-exercises',
  'interactive-explainers',
  'interop-protocols',
  'interview-prep',
  'interview-shows',
  'lab-and-foundation-blogs',
  'learn-to-code-books',
  'lecture-slides-and-notes',
  'live-seminar-series',
  'long-form-guides',
  'lookup-references',
  'method-references',
  'news-digests',
  // Multi-author developer platforms (Zenn, Qiita, Velog, Habr), 2026-09-24:
  // not one voice's feed, and not a forum you ask on.
  'developer-publishing-platforms',
  'official-product-docs',
  'personal-blogs',
  'playbooks-and-checklists',
  'practice-and-interview-boards',
  'practice-repos',
  'practitioner-handbooks',
  'problem-judges',
  'product-support-forums',
  'project-community-forums',
  'prompt-and-agent-packs',
  'provenance-and-openness',
  'recorded-talks',
  'runnable-cookbooks',
  'runnable-notebooks',
  'security-standards',
  'security-wargames',
  'short-primers',
  'social-feeds',
  'student-course-access',
  'student-tool-plans',
  'study-companions',
  'talk-archives',
  'tutorial-libraries',
  'written-lessons',
  // Opportunities → fellowships & mentorships, grouped by what the placement
  // is (2026-09-24). Money tied to a master's or PhD left for funding-grants,
  // and community mentoring for communities-networks.
  'open-source-mentorship',
  'ai-safety-research',
  'widening-participation',
  'research-posts',
  'public-interest-placements',
  'own-project-funding',
  'skills-fellowships',
  // Learn → communities & contributor networks: one kind of participation
  // per track (2026-09-24 split writing from mentoring, and gave expert help
  // its own key instead of leaving it untracked).
  'local-chapters',
  'online-peer-spaces',
  'oss-contributor-networks',
  'ambassador-roles',
  'affinity-communities',
  'research-working-groups',
  'mentoring-networks',
  'writing-and-reviewing',
  'expert-help',
  'events-and-gatherings',
  // A call to take part in someone else's event: speak, publish, or host one.
  // These were sitting on the competitions shelf, where they are not
  // competitions; beside the events they belong to, they are findable.
  'calls-for-participation',
  // Opportunities → funding, grants & sponsorship
  'oss-project-grants',
  'compute-and-credits',
  'community-sponsorship',
  'conference-travel',
  'research-awards',
  'study-scholarships',
  'startup-and-innovation',
  // One home for postgraduate money (2026-09-24): a master's scholarship,
  // or a PhD / either-level graduate award, whatever the funder calls it.
  'masters-scholarships',
  'doctoral-funding',
  // Lists of other people's grants: named as directories, not grants.
  'funding-directories',
  // Opportunities → cloud, compute & GPU access (self-service, 2026-09-24)
  'browser-notebooks',
  'cloud-dev-machines',
  'cloud-free-tiers',
  // Renting GPUs by the hour: compute, not free, and said so on its own
  // heading. (Subsidised national compute moved to research-computing.)
  'metered-gpu-clouds',
  // Opportunities → research computing allocations (split off cloud &
  // compute 2026-09-24). A reader's question on the 47 national systems is
  // "is there one for my country?", so the national track is split by where
  // you apply; the retired 'national-supercomputers', 'vendor-gpu-programmes'
  // and 'paid-and-subsidised-compute' have no rows left.
  'national-hpc-europe',
  'national-hpc-asia-pacific',
  'national-hpc-americas',
  'national-hpc-africa-middle-east',
  'federated-research-clouds',
  'company-research-compute',
  // Opportunities → competitions & hackathons
  'build-hackathons',
  'ml-shared-tasks',
  'programming-contests',
  'security-contests',
  'judged-project-awards',
  // Resources → research, benchmarks & evidence
  'developer-studies',
  'coding-benchmarks',
  'eval-harnesses',
  'score-indexes',
  'paper-archives',
  'field-reports',
  'research-datasets',
  // Resources → the reference shelves regrouped, 2026-09-24. Each names what a
  // row IS inside its shelf, so a reader evaluating a tool and a reader
  // studying the field, or someone mid-task and someone complying, each get a
  // group of their own: agent and security benchmarks apart from coding ones,
  // surveys apart from one team's postmortem, an agent's permission pages
  // apart from its feature docs, the protocols AI tools share apart from
  // general software standards, and coding-agent method apart from LLM-app
  // design.
  'agent-benchmarks',
  'security-benchmarks',
  'industry-surveys',
  'tool-permissions-and-security-docs',
  'language-and-platform-docs',
  'agent-protocols',
  'coding-agent-method-guides',
  'llm-app-design-guides',
  // Resources → full courses. Re-cut 2026-09-24 by what the course
  // ASKS OF YOU, never by who publishes it: the provider tracks
  // (open-lecture-courses, public-training, career-programmes, guided-moocs,
  // short-workshops) mixed a publisher into the format, and their route hints
  // contradicted their own rows (14 of 20 "funded" career programmes were
  // paid). The publisher is now `madeBy`, a filter.
  'self-paced-courses',
  'project-paths',
  'short-courses',
  'live-courses',
  'credential-programmes',
  'product-courses',
  'teacher-courses',
  // Resources → university class materials. Until 2026-09-24
  // these keys copied the SUBJECT from the intents, so the Kind view repeated
  // the routes. Subject stays in the intents (first-N topics); the track now
  // says what the class PUBLISHED, which is what a self-learner needs to know
  // before opening it: work to attempt, lectures alone, or a seminar's papers.
  'lectures-and-assignments',
  'lectures-only',
  'seminar-readings',
  // Resources → practice & projects (formerly shared with sponsored training)
  'hands-on-labs',
  // Opportunities → free & funded training, grouped by how you start
  // (2026-09-24). The old tracks mixed four axes — who pays (vendor), what
  // it is (catalogue, aid), who it is for (teachers) and where (national);
  // the payer is now prose on the card and the country is access.countries.
  'public-learning-platforms',
  'funded-programmes',
  'training-aid',
  'live-classes',
  'short-schools',
  'public-sector-and-business-training',
  'teacher-training',
  // Opportunities → bootcamps, coding schools & apprenticeships: months of
  // your time, usually full time, to become job-ready. Cost is a match
  // clause on the shelf, not a track.
  'peer-learning-schools',
  'job-bootcamps',
  'group-specific-bootcamps',
  'apprenticeships',
  // Opportunities → startup & research credits
  'accelerator-programmes',
  'model-api-credits',
  'data-platform-credits',
  'cloud-credits',
  'product-credits',
  // Research and nonprofit routes on the same shelf, grouped apart from the
  // startup ones because who may apply is a hard, non-overlapping gate.
  'research-model-access',
  'research-tool-plans',
  'nonprofit-product-credits',
  // Opportunities → free tool plans & sandboxes (developer-memberships)
  'product-sandboxes',
  'vendor-programmes',
  'oss-project-plans',
  'professional-societies',
  'non-commercial-licences',
  'partner-programmes',
  'nonprofit-plans',
  // Opportunities → student offers (campus roles that need enrolment; the
  // community track 'ambassador-roles' is for roles anyone may take)
  'campus-ambassador-roles',
  // Opportunities → educator & classroom programs (2026-09-24)
  'classroom-tool-plans',
  'school-and-institution-programmes',
  'educator-training-and-roles',
  // Resources → platforms, academies & catalogs. Re-cut 2026-09-24 by what
  // the place DOES (teaches its own courses, hosts partners' courses, points
  // elsewhere, archives past classes), replacing vendor-academies,
  // public-catalogs, university-platforms, course-catalogs, course-academies
  // and classroom-platforms, which named a publisher or an audience.
  'online-academies',
  'product-academies',
  'mooc-platforms',
  'course-directories',
  'open-courseware',
  'young-learners-and-classrooms',
  'teacher-kits',
  'certification-exams',
  // Resources → single lessons, talks & essays: an argument from someone who
  // builds with AI is not a lesson, and was hiding among the written lessons.
  'essays',
]);

// Lifecycle is NOT price and NOT review state — a service can be free and
// retired, or paid and closing tomorrow. Same vocabulary the entry pages
// already use in access_status (validate-content.mjs), so the map and the
// entries can never drift into two dialects.
const LIFECYCLES = new Set([
  'open',
  'cohort',
  'deadline',
  'closing',
  'retired',
  'check',
]);
const MAP_PILLARS = new Set(['tools', 'learn', 'opportunities']);
const LANDSCAPE_PILLARS = new Set(['tools', 'resources', 'opportunities']);

// ------------------------------------------------------ retired-id registry
//
// Ids that no longer name a live row: standing exclusions from the candidate
// ledger, removals, merges and renames. Until 2026-09-18 the exclusions were a
// Map in this file (EXCLUDED_MAP_IDS) and removals were recorded nowhere but
// git history — an outside contributor adding one entry spent most of their
// time rediscovering retirements a page at a time. Now there is one registry,
// data/retired-ids.json, and it is data a contributor (and landscape:find)
// can read, not a constant in a validator.
//
// Resolved from THIS SCRIPT's directory rather than the working directory:
// test-landscape-validator-output runs the real validator in a fixture root
// that has no registry, and a registry that silently vanished there would
// report every tombstone as unregistered. A missing file is an error, not an
// empty registry — an absent list of exclusions reads exactly like a clean one.
const RETIRED_IDS_FILE = path.join(import.meta.dirname, '..', 'data', 'retired-ids.json');
const RETIRED_TOP_KEYS = new Set(['comment', 'landscape', 'people', 'shelves', 'groups']);
const RETIRED_ENTRY_KEYS = new Set(['name', 'reason', 'removed', 'replacedBy']);
const RETIRED_REASON_MIN = 20;
const RETIRED_REASON_MAX = 300;
const retiredLandscape = new Map();
// Retired SHELF keys, '<pillar>/<key>' -> entry. A shelf key is a public
// address — /learning?kind=<key>, /landscape#<pillar>-<key>,
// #shelf-group-<key>-<group> — and until 2026-09-24 nothing registered an old
// one: /learning?kind=no-such-shelf rendered "0 of 1575 shown" with a blank
// Kind select, and /landscape#tools-no-such-shelf went nowhere. Checked
// against the live shelves once the landscape is loaded (below).
const RETIRED_SHELF_KEY = /^([a-z]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const retiredShelves = new Map();
// Retired GROUP keys, '<pillar>/<key>' -> entry, the same shape. A group key
// is a public address as well — /landscape?pillar=<pillar>&group=<key> and
// /landscape#<pillar>-<key> — so one that stops being live is registered
// here, with the group that took its shelves, and never reused.
const retiredGroups = new Map();
{
  let registry = null;
  if (!fs.existsSync(RETIRED_IDS_FILE)) {
    errors.push(
      'data/retired-ids.json is missing — the standing exclusions and retired ids cannot be checked, so a retired id could be reused unnoticed',
    );
  } else {
    try {
      registry = JSON.parse(fs.readFileSync(RETIRED_IDS_FILE, 'utf8'));
    } catch (error) {
      errors.push(`data/retired-ids.json: unreadable — ${error.message}`);
    }
  }
  if (registry && (typeof registry !== 'object' || Array.isArray(registry))) {
    errors.push('data/retired-ids.json must be an object {comment, landscape, people}');
    registry = null;
  }
  if (registry) {
    for (const key of Object.keys(registry)) {
      if (!RETIRED_TOP_KEYS.has(key)) {
        errors.push(
          `data/retired-ids.json: unknown top-level key '${key}' — ${closedSetHint(key, RETIRED_TOP_KEYS)}`,
        );
      }
    }
    const section = registry.landscape ?? {};
    if (typeof section !== 'object' || Array.isArray(section)) {
      errors.push('data/retired-ids.json: landscape must be an object of id → {name, reason, removed?, replacedBy?}');
    } else {
      for (const [id, entry] of Object.entries(section)) {
        const at = `data/retired-ids.json: landscape.${id}`;
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
          errors.push(`${at}: the id must be lower-case kebab-case, as row ids are`);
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
          errors.push(`${at}: name must be the name a reader knew it by`);
        }
        if (
          typeof entry.reason !== 'string' ||
          entry.reason.trim().length < RETIRED_REASON_MIN ||
          entry.reason.length > RETIRED_REASON_MAX
        ) {
          errors.push(
            `${at}: reason must be ${RETIRED_REASON_MIN}-${RETIRED_REASON_MAX} characters — why it left, in words the next contributor can check`,
          );
        }
        if (entry.removed !== undefined && (typeof entry.removed !== 'string' || !ISO_DATE.test(entry.removed))) {
          errors.push(`${at}: removed ${notADate(entry.removed)}`);
        }
        if (entry.replacedBy !== undefined && (typeof entry.replacedBy !== 'string' || entry.replacedBy === '')) {
          errors.push(`${at}: replacedBy must be one live row id`);
        }
        retiredLandscape.set(id, entry);
      }
    }
    const shelvesBlock = registry.shelves ?? {};
    if (typeof shelvesBlock !== 'object' || Array.isArray(shelvesBlock) || shelvesBlock === null) {
      errors.push(
        'data/retired-ids.json: shelves must be an object of "<pillar>/<key>" → {name, reason, removed, replacedBy?}',
      );
    } else {
      for (const [key, entry] of Object.entries(shelvesBlock)) {
        const at = `data/retired-ids.json: shelves.${key}`;
        const parsed = RETIRED_SHELF_KEY.exec(key);
        if (!parsed || !LANDSCAPE_PILLARS.has(parsed[1])) {
          errors.push(
            `${at}: a retired shelf is keyed "<pillar>/<shelf key>" with a pillar of ${[...LANDSCAPE_PILLARS].join(', ')} and a kebab-case key, as data/landscape-source/manifest.json names its files`,
          );
        }
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          errors.push(`${at}: must be an object {name, reason, removed, replacedBy?}`);
          continue;
        }
        for (const field of Object.keys(entry)) {
          if (!RETIRED_ENTRY_KEYS.has(field)) {
            errors.push(`${at}: unknown field '${field}' — ${closedSetHint(field, RETIRED_ENTRY_KEYS)}`);
          }
        }
        if (typeof entry.name !== 'string' || entry.name.trim() === '') {
          errors.push(`${at}: name must be the label a reader knew the shelf by`);
        }
        if (
          typeof entry.reason !== 'string' ||
          entry.reason.trim().length < RETIRED_REASON_MIN ||
          entry.reason.length > RETIRED_REASON_MAX
        ) {
          errors.push(
            `${at}: reason must be ${RETIRED_REASON_MIN}-${RETIRED_REASON_MAX} characters — why the key changed, in words the next contributor can check`,
          );
        }
        // Required here, unlike a row: a shelf key is only ever registered
        // because it WAS live, so there is no standing-exclusion reading.
        if (typeof entry.removed !== 'string' || !ISO_DATE.test(entry.removed)) {
          errors.push(`${at}: removed ${notADate(entry.removed)} — the date the key stopped being live`);
        }
        if (
          entry.replacedBy !== undefined &&
          (typeof entry.replacedBy !== 'string' || !RETIRED_SHELF_KEY.test(entry.replacedBy))
        ) {
          errors.push(`${at}: replacedBy must be one "<pillar>/<shelf key>"`);
        }
        retiredShelves.set(key, entry);
      }
    }
    const groupsBlock = registry.groups ?? {};
    if (typeof groupsBlock !== 'object' || Array.isArray(groupsBlock) || groupsBlock === null) {
      errors.push(
        'data/retired-ids.json: groups must be an object of "<pillar>/<group key>" → {name, reason, removed, replacedBy?}',
      );
    } else {
      for (const [key, entry] of Object.entries(groupsBlock)) {
        const at = `data/retired-ids.json: groups.${key}`;
        const parsed = RETIRED_SHELF_KEY.exec(key);
        if (!parsed || !LANDSCAPE_PILLARS.has(parsed[1])) {
          errors.push(
            `${at}: a retired group is keyed "<pillar>/<group key>" with a pillar of ${[...LANDSCAPE_PILLARS].join(', ')} and a kebab-case key, as data/landscape-source/manifest.json names its groups`,
          );
        }
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          errors.push(`${at}: must be an object {name, reason, removed, replacedBy?}`);
          continue;
        }
        for (const field of Object.keys(entry)) {
          if (!RETIRED_ENTRY_KEYS.has(field)) {
            errors.push(`${at}: unknown field '${field}' — ${closedSetHint(field, RETIRED_ENTRY_KEYS)}`);
          }
        }
        if (typeof entry.name !== 'string' || entry.name.trim() === '') {
          errors.push(`${at}: name must be the label a reader knew the group by`);
        }
        if (
          typeof entry.reason !== 'string' ||
          entry.reason.trim().length < RETIRED_REASON_MIN ||
          entry.reason.length > RETIRED_REASON_MAX
        ) {
          errors.push(
            `${at}: reason must be ${RETIRED_REASON_MIN}-${RETIRED_REASON_MAX} characters — why the key changed, in words the next contributor can check`,
          );
        }
        // Required, as for a shelf: a group key is registered because it WAS live.
        if (typeof entry.removed !== 'string' || !ISO_DATE.test(entry.removed)) {
          errors.push(`${at}: removed ${notADate(entry.removed)} — the date the key stopped being live`);
        }
        if (
          entry.replacedBy !== undefined &&
          (typeof entry.replacedBy !== 'string' || !RETIRED_SHELF_KEY.test(entry.replacedBy))
        ) {
          errors.push(`${at}: replacedBy must be one "<pillar>/<group key>"`);
        }
        retiredGroups.set(key, entry);
      }
    }
  }
}

/** "was retired: <reason>; replacedBy <x>" for an id in the registry, else null. */
function retiredNote(id) {
  const entry = retiredLandscape.get(id);
  if (!entry) return null;
  const replaced = entry.replacedBy ? `; replacedBy ${entry.replacedBy}` : '';
  return `'${id}' was retired: ${entry.reason}${replaced} (data/retired-ids.json)`;
}

// Hub-authored curation pages inside the three source-backed doc sections that legitimately
// carry a `source:` (rare) but are routes, not market items. Shrink-only.
const COMPLETENESS_EXEMPT = new Set([]);

function walkMarkdownFiles(dir, base = dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(full, base));
    } else if (item.name.endsWith('.md') || item.name.endsWith('.mdx')) {
      files.push(path.relative(base, full));
    }
  }
  return files;
}

function frontmatter(sourceText) {
  const match = sourceText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!match) {
    return out;
  }
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.+)\s*$/);
    if (kv) {
      out[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return out;
}

// identityOf (which PRODUCT a URL points at) and accountIdentity (which exact
// PAGE) are imported from plugins/lib/url-identity.js at the top of this file.

function normalizedDestination(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    if (parsed.pathname !== '/') {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    return parsed.href;
  } catch {
    return String(url);
  }
}

// ---------------------------------------------------------------- docs walk
const docEntries = [];
for (const rel of walkMarkdownFiles(docsRoot).sort()) {
  if (path.basename(rel).startsWith('index.')) {
    continue;
  }
  const parts = rel.split(path.sep);
  if (!MAP_PILLARS.has(parts[0])) {
    continue;
  }
  const fm = frontmatter(fs.readFileSync(path.join(docsRoot, rel), 'utf8'));
  const permalink = `/docs/${rel.replace(/\.mdx?$/, '').split(path.sep).join('/')}`;
  const meritLanguage = fm.source
    ? meritLanguageIn(fm.description)
    : null;
  if (meritLanguage) {
    errors.push(
      `${rel}: landscape card description uses merit language '${meritLanguage}' — describe identity and function without ranking or marketing`,
    );
  }
  docEntries.push({
    permalink,
    external: Boolean(fm.source),
    source: fm.source || null,
    sourceDomain: fm.source ? identityOf(fm.source) : null,
    title: fm.title || rel,
    description: fm.description || '',
    // A hub row's lifecycle is its page's access_status, the same field
    // plugins/materials-index.js reads into `lifecycle`.
    retired: fm.access_status === 'retired',
    // A hub row's cost and level are its page's too; an intents `match` may
    // test either, so the route checks read them from here.
    cost: fm.cost || null,
    level: fm.level || null,
  });
}
const docByPermalink = new Map(docEntries.map((e) => [e.permalink, e]));

// ------------------------------------------------------------ landscape file
let data;
try {
  data = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
} catch (error) {
  console.error(`data/landscape.json: unreadable — ${error.message}`);
  process.exit(1);
}

// Live rows only. It drives the logo orphan gates below, so tombstones must
// stay out of it: a tombstone renders nowhere and owns no logo.
const seenIds = new Map();
// Tombstones by id, kept apart from seenIds so that a LIVE row reusing a
// tombstone's id is still caught without making the tombstone a logo owner.
const tombstoneIds = new Map();
// Every row by canonical id — live, lifecycle-retired and tombstoned — so the
// relationship fields (about, replacedBy) can be resolved after the loop,
// whichever order the rows appear in.
const rowIndex = new Map();
const seenPermalinks = new Map();
const mapOnlyDomains = new Map();
const mapOnlyRecords = [];
const mapOnlyIds = new Set();
const seenCategoryKeys = new Set();
let hubCount = 0;
let mapOnlyCount = 0;
let retiredCount = 0;
let landmarkTotal = 0;
let landmarkLiveTotal = 0;
let landmarkMaxPerShelf = 0;
const landmarkRepeats = [];
// Two region sentences that say nothing a reader can use (fixes/opportunities
// C7, 2026-11-11): "No eligibility-country list is recorded here; check the
// official page." and "Provider-supported jurisdictions". A reader saw them
// as the where of 44 offers. They are replaced row by row from the
// provider's own words (a content task); until then the build lists them as
// a warning and refuses any NEW one: the count may only fall. Lower the
// ceiling when rows are fixed.
const PLACEHOLDER_REGIONS = new Set([
  'No eligibility-country list is recorded here; check the official page.',
  'Provider-supported jurisdictions',
]);
const PLACEHOLDER_REGION_CEILING = 0; // 2026-11-18: all 32 legacy placeholder regions replaced from official pages
const placeholderRegions = [];

function sharesDomainDeclarations(value, where, id) {
  if (value === undefined) return [];
  const declarations = typeof value === 'string' ? [value] : value;
  if (!Array.isArray(declarations)) {
    errors.push(
      `${where}: ${id} sharesDomainWith must be a string or an array of strings`,
    );
    return [];
  }
  const seen = new Set();
  for (const target of declarations) {
    if (typeof target !== 'string' || target.trim() === '') {
      errors.push(
        `${where}: ${id} sharesDomainWith entries must be non-empty strings`,
      );
      continue;
    }
    if (seen.has(target)) {
      errors.push(`${where}: ${id} repeats sharesDomainWith target '${target}'`);
    }
    seen.add(target);
  }
  return [...seen];
}

// Every row and hub page already on a domain, so the two identity errors below
// can hand a maintainer the declaration instead of making them assemble it.
// Adding one more arXiv paper needs fifteen entries in `sharesDomainWith`
// today, and one more with every paper after it — pure copying, which is how a
// gate stops being read.
//
// NO HOST ALLOWLIST. Exempting arxiv.org (or doi.org, or aclanthology.org)
// would be cheaper still, and it would remove the only cross-row
// duplicate-homepage gate there is: identityOf collapses every arXiv URL to
// "arxiv.org", so two rows on the SAME paper are caught by this rule and
// nothing else. MULTI_TENANT_HOSTS in plugins/lib/url-identity.js is not the
// lever either: it keys on host plus first path segment, which for arXiv is
// "arxiv.org/abs" and collapses every paper anyway, and it is shared with
// validate-entities.mjs and /made-by, so widening it would silently re-group
// the entity clusters.
const domainMembers = new Map();
function noteDomainMember(domain, value) {
  if (!domain) return;
  const members = domainMembers.get(domain) ?? [];
  if (!members.includes(value)) members.push(value);
  domainMembers.set(domain, members);
}
for (const category of data.categories ?? []) {
  for (const sub of category.subcategories ?? []) {
    for (const item of sub.items ?? []) {
      if (item?.kind !== 'map-only' || !item.id || !item.homepage) continue;
      if (item.status === 'retired') continue;
      noteDomainMember(identityOf(item.homepage), `map-only:${item.id}`);
    }
  }
}
for (const entry of docEntries) {
  // Every hub page the collision rule below reads, retired ones included:
  // the paste has to satisfy the gate, not describe the catalogue.
  if (entry.external && entry.sourceDomain) noteDomainMember(entry.sourceDomain, entry.permalink);
}

/** The ready-made `sharesDomainWith` array for a domain, minus the row itself. */
function sharesDomainHint(domain, self) {
  const others = (domainMembers.get(domain) ?? []).filter((value) => value !== self);
  if (others.length === 0) return '';
  return ` — if genuinely distinct, add: "sharesDomainWith": [${others
    .map((value) => `"${value}"`)
    .join(', ')}]`;
}

for (const category of data.categories ?? []) {
  if (!category.key || !category.label || !category.description) {
    errors.push(
      `category missing key/label/description: ${JSON.stringify(category).slice(0, 60)}`,
    );
    continue;
  }
  if (!LANDSCAPE_PILLARS.has(category.key)) {
    errors.push(
      `unexpected top-level pillar '${category.key}' — /landscape has exactly tools, resources, and opportunities`,
    );
  }
  if (seenCategoryKeys.has(category.key)) {
    errors.push(`duplicate category key: ${category.key}`);
  }
  seenCategoryKeys.add(category.key);
  const groupKeys = new Set();
  for (const group of category.groups ?? []) {
    if (!group.key || !group.label || !group.description) {
      errors.push(`${category.key}: group missing key/label/description`);
      continue;
    }
    if (groupKeys.has(group.key)) {
      errors.push(`${category.key}: duplicate group key ${group.key}`);
    }
    groupKeys.add(group.key);
    // What its rows without a logo draw (src/lib/entryGlyph.ts).
    if (!GLYPH_NAMES.has(group.glyph)) {
      errors.push(
        `manifest: group ${category.key}/${group.key} needs a glyph, the icon its rows without a logo draw — ${closedSetHint(String(group.glyph ?? ''), GLYPH_NAMES, {source: 'src/css/shelf-glyphs.css'})}`,
      );
    }
  }
  if (groupKeys.size === 0) {
    errors.push(`${category.key}: needs at least one visible organising group`);
  }
  const seenSubKeys = new Set();
  for (const sub of category.subcategories ?? []) {
    if (!sub.key || !sub.label || !sub.group) {
      errors.push(`${category.key}: subcategory missing key/label/group`);
      continue;
    }
    const shelfFile = shelfFileOf(category.key, sub.key);
    if (sub.glyph !== undefined && !GLYPH_NAMES.has(sub.glyph)) {
      errors.push(`${shelfFile}: glyph ${closedSetHint(String(sub.glyph), GLYPH_NAMES, {source: 'src/css/shelf-glyphs.css'})}`);
    }
    if (!groupKeys.has(sub.group)) {
      errors.push(
        `${shelfFile}: group '${sub.group}' is not declared by the '${category.key}' pillar`,
      );
    }
    if (seenSubKeys.has(sub.key)) {
      errors.push(`${category.key}: duplicate subcategory key ${sub.key}`);
    }
    seenSubKeys.add(sub.key);
    // ---- landmark budget for this shelf ----
    // Counted over LIVE entries only: a shelf does not earn a second large
    // tile by keeping tombstones. See LANDMARK RULES above for why there is a
    // cap at all.
    {
      const live = (sub.items ?? []).filter((item) => item.status !== 'retired');
      const marked = live.filter((item) => typeof item.landmark === 'string');
      landmarkLiveTotal += live.length;
      landmarkTotal += marked.length;
      landmarkMaxPerShelf = Math.max(landmarkMaxPerShelf, marked.length);
      const cap = landmarkCapFor(live.length);
      if (marked.length > cap) {
        errors.push(
          `${shelfFile}: ${marked.length} landmarks on a shelf of ${live.length} live entries — the cap is ${cap} (landmarkCapFor: ceil(live/10) with a small-shelf floor, at most 6, or 8 on a shelf of ${LANDMARK_LARGE_SHELF}+ live rows). Landmarks are: ${marked
            .map((item) => item.id ?? item.permalink)
            .join(', ')}`,
        );
      }
    }
    for (const item of sub.items ?? []) {
      const where = shelfFile;
      const label = item.id || item.permalink;
      const doc = item.kind === 'hub' ? docByPermalink.get(item.permalink) : null;
      const lifecycleRetired =
        item.kind === 'hub' ? Boolean(doc?.retired) : item.lifecycle === 'retired';
      {
        // First row wins, except that a live row displaces a tombstone that
        // shares its id — that reuse is reported below, and resolving the
        // relationships against the tombstone would add a second, misleading
        // error to every edge that names the live row.
        const id = canonicalIdOf(item);
        if (id && (!rowIndex.has(id) || rowIndex.get(id).tombstone)) {
          rowIndex.set(id, {
            id,
            kind: item.kind,
            category: category.key,
            shelf: sub.key,
            where,
            item,
            homepage: item.kind === 'hub' ? doc?.source ?? null : item.homepage ?? null,
            tombstone: item.status === 'retired',
            lifecycleRetired,
          });
        }
      }
      checkLandmark(item, where, label, errors, lifecycleRetired);
      if (typeof item.landmark === 'string' && item.status !== 'retired') {
        // The Purpose line the card prints under the pick: the row's own
        // summary, or for a hub row its page's description.
        const summary = item.kind === 'hub' ? doc?.description : item.summary;
        const share = landmarkSummaryOverlap(item.landmark, summary);
        if (share >= LANDMARK_REPEAT_SHARE) landmarkRepeats.push(`${canonicalIdOf(item)} (${Math.round(share * 100)}%)`);
      }
      // ---- track (both kinds) ----
      // Checked for map-only rows only until 2026-09-18, so a typo on a hub
      // stub passed and the page rendered the row under "Not yet grouped".
      if (item.track !== undefined && !TRACKS.has(item.track)) {
        errors.push(
          `${where}: ${label} track '${item.track}' is not in the ` +
            `published vocabulary — a track a page cannot label is a group ` +
            `heading that reads "Not yet grouped". ` +
            closedSetHint(item.track, TRACKS, {
              source: 'TRACKS in scripts/validate-landscape.mjs',
            }),
        );
      }
      // ---- learning topics (both kinds; the axis is a property of the map) ----
      // Required on the Resources pillar. A learning entry with no topic is
      // not a cosmetic omission: it is reachable by scrolling and invisible to
      // every topic filter, which is the failure this repo keeps naming — the
      // promise ("filter by what you want to learn") passing its shape check
      // while being untrue for some entries.
      if (item.topics !== undefined) {
        if (!Array.isArray(item.topics) || item.topics.length === 0) {
          errors.push(`${where}: ${label} topics must be a non-empty array`);
        } else {
          const seenTopics = new Set();
          for (const topic of item.topics) {
            if (!TOPICS.has(topic)) {
              errors.push(
                `${where}: ${label} topic '${topic}' not in ${[...TOPICS].join('|')}`,
              );
            }
            if (seenTopics.has(topic)) {
              errors.push(`${where}: ${label} repeats topic '${topic}'`);
            }
            seenTopics.add(topic);
          }
          if (item.topics.length > 3) {
            errors.push(
              `${where}: ${label} carries ${item.topics.length} topics — at most 3, or the filter stops discriminating`,
            );
          }
        }
      } else if (item.status !== 'retired') {
        errors.push(
          `${where}: ${label} has no topics — it would render on the map but match no topic filter`,
        );
      }
      // Skills: optional, closed vocabulary, capped. Every value must name a
      // real page under docs/skills/, so a tag can never point at a
      // competence the site does not teach.
      if (item.skills !== undefined) {
        if (!Array.isArray(item.skills) || item.skills.length === 0) {
          errors.push(`${where}: ${label} skills must be a non-empty array`);
        } else {
          const seenSkills = new Set();
          for (const skill of item.skills) {
            // The message names the SET, not the folder. It used to say "is
            // not a page under docs/skills/", which sent a contributor to a
            // folder that was never read: the check is against SKILLS above,
            // and scripts/test-vocabulary-parity.mjs is what keeps the two
            // equal.
            if (!SKILLS.has(skill)) {
              errors.push(
                `${where}: ${label} skill '${skill}' is not in SKILLS (validate-landscape.mjs) — ` +
                  closedSetHint(skill, SKILLS, {limit: SKILLS.size}),
              );
            }
            if (seenSkills.has(skill)) {
              errors.push(`${where}: ${label} repeats skill '${skill}'`);
            }
            seenSkills.add(skill);
          }
          if (item.skills.length > 3) {
            errors.push(
              `${where}: ${label} carries ${item.skills.length} skills — at most 3`,
            );
          }
        }
      }
      if (item.deployment && !DEPLOYMENT.has(item.deployment)) {
        errors.push(
          `${where}: ${label} deployment '${item.deployment}' not in ${[...DEPLOYMENT].join('|')}`,
        );
      }
      if (item.inferenceLocation && !INFERENCE_LOCATION.has(item.inferenceLocation)) {
        errors.push(
          `${where}: ${label} inferenceLocation '${item.inferenceLocation}' not in ${[...INFERENCE_LOCATION].join('|')}`,
        );
      }
      if (item.adoption !== undefined) {
        const adoption = item.adoption;
        if (!adoption || typeof adoption !== 'object' || Array.isArray(adoption)) {
          errors.push(
            `${where}: ${label} adoption must be an object {signal, value, evidence}`,
          );
        } else {
          const extra = Object.keys(adoption).filter(
            (key) => !['signal', 'value', 'evidence'].includes(key),
          );
          if (extra.length > 0) {
            errors.push(
              `${where}: ${label} adoption has unexpected key(s) ${extra.join(', ')}`,
            );
          }
          if (!ADOPTION_FLOORS.has(adoption.signal)) {
            errors.push(
              `${where}: ${label} adoption.signal '${adoption.signal}' not in ${[...ADOPTION_FLOORS.keys()].join('|')}`,
            );
          } else if (!Number.isInteger(adoption.value)) {
            errors.push(
              `${where}: ${label} adoption.value must be an integer the reader can re-check, not ${JSON.stringify(adoption.value)}`,
            );
          } else if (adoption.value < ADOPTION_FLOORS.get(adoption.signal)) {
            errors.push(
              `${where}: ${label} adoption ${adoption.signal}=${adoption.value} is under the published floor of ${ADOPTION_FLOORS.get(adoption.signal)} — drop the field rather than lowering the bar`,
            );
          }
          if (!adoption.evidence?.url || !adoption.evidence?.checked) {
            errors.push(
              `${where}: ${label} adoption needs evidence {url, checked} — an unsourced number is exactly the ranking this site refuses`,
            );
          } else {
            if (!/^https:\/\//.test(adoption.evidence.url)) {
              errors.push(`${where}: ${label} adoption.evidence.url must be https`);
            }
            if (!ISO_DATE.test(adoption.evidence.checked)) {
              errors.push(
                `${where}: ${label} adoption.evidence.checked ${notADate(adoption.evidence.checked)}`,
              );
            }
          }
        }
      }
      // A vendor-run service cannot also keep everything on your machine.
      // This pairing is the one combination that is not merely unusual but
      // impossible, so it is worth rejecting rather than trusting.
      if (item.deployment === 'hosted' && item.inferenceLocation === 'on-device') {
        errors.push(
          `${where}: ${label} is 'hosted' but claims 'on-device' inference — a vendor-run service cannot keep the work on your machine`,
        );
      }
      // Scope, both kinds, required on the learning pillar for the same
      // reason topics are: an entry with none renders on the map and answers
      // no filter, and the reader cannot tell a course from a library.
      if (item.scope !== undefined) {
        if (!SCOPES.has(item.scope)) {
          errors.push(
            `${where}: ${label} scope '${item.scope}' not in ${[...SCOPES].join('|')}`,
          );
        }
        if (category.key !== LEVEL_PILLAR) {
          errors.push(
            `${where}: ${label} declares a scope outside the '${LEVEL_PILLAR}' pillar`,
          );
        }
        const shelfScope = STRUCTURED_LEARNING_SHELF_SCOPE.get(sub.key);
        // One named certification exam is an assessment, not a finishable
        // teaching course or a multi-course catalogue. Keep its true scope.
        const singleExam = sub.key === 'learning-platforms' && item.track === 'certification-exams' && item.scope === 'single';
        if (shelfScope && item.scope !== shelfScope && !singleExam && item.status !== 'retired') {
          errors.push(
            `${where}: ${label} scope '${item.scope}' belongs on the '${
              item.scope === 'single'
                ? 'single-lessons-and-material'
                : item.scope === 'course'
                  ? 'courses-you-can-finish'
                  : 'learning-platforms'
            }' shelf, not '${sub.key}'`,
          );
        }
      } else if (category.key === LEVEL_PILLAR && item.status !== 'retired') {
        errors.push(
          `${where}: ${label} is a learning entry with no scope — a reader cannot tell whether it is one course or a library`,
        );
      }
      // Level, map-only rows only. Hub rows inherit theirs from front matter,
      // so requiring it here would duplicate a curated fact and let the two
      // copies disagree.
      if (item.kind === 'map-only') {
        if (item.level !== undefined) {
          if (!MAP_ONLY_LEVELS.has(item.level)) {
            errors.push(
              `${where}: ${label} level '${item.level}' not in ${[...MAP_ONLY_LEVELS].join('|')}`,
            );
          }
          if (category.key !== LEVEL_PILLAR) {
            errors.push(
              `${where}: ${label} declares a level outside the '${LEVEL_PILLAR}' pillar — difficulty is a learning-material idea`,
            );
          }
        } else if (category.key === LEVEL_PILLAR && item.status !== 'retired') {
          errors.push(
            `${where}: ${label} is a learning entry with no level — it would render on the map but match no level filter`,
          );
        }
      } else if (item.level !== undefined) {
        errors.push(
          `${where}: hub item ${item.permalink} declares a level — that belongs in the page's front matter, not the map`,
        );
      }
      if (item.kind === 'hub') {
        hubCount += 1;
        const extra = Object.keys(item).filter((key) => !HUB_KEYS.has(key));
        if (extra.includes('madeBy')) {
          errors.push(
            `${where}: hub item ${item.permalink} declares madeBy — a hub row's publisher is its page's \`made_by\` front matter, the one source for it`,
          );
        }
        if (extra.length > 0) {
          errors.push(
            `${where}: hub item ${item.permalink} has unknown field(s) ` +
              `${extra.join(', ')} — display overrides belong in front matter. ` +
              closedSetHint(extra[0], HUB_KEYS, {
                source: 'HUB_KEYS in scripts/validate-landscape.mjs',
              }),
          );
        }
        if (item.links !== undefined) {
          if (
            typeof item.links !== 'object' ||
            item.links === null ||
            Array.isArray(item.links)
          ) {
            errors.push(
              `${where}: hub item ${item.permalink} links must be an object of kind → url`,
            );
          } else {
            const destinations = new Map();
            for (const [kind, url] of Object.entries(item.links)) {
              if (!LINK_KINDS.has(kind)) {
                errors.push(
                  `${where}: hub item ${item.permalink} link kind '${kind}' not in ${[...LINK_KINDS].join('|')}`,
                );
              }
              if (typeof url !== 'string' || !/^https:\/\//.test(url)) {
                errors.push(
                  `${where}: hub item ${item.permalink} links.${kind} must be an https URL`,
                );
              }
              if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(String(url))) {
                errors.push(
                  `${where}: hub item ${item.permalink} links.${kind} carries tracking or referral parameters`,
                );
              }
              const destination = normalizedDestination(url);
              if (destinations.has(destination)) {
                errors.push(
                  `${where}: hub item ${item.permalink} links.${kind} duplicates links.${destinations.get(destination)} — one destination cannot substantiate two labels`,
                );
              }
              destinations.set(destination, kind);
            }
          }
        }
        if (item.links && Object.keys(item.links).length > 0) {
          if (!item.linksChecked) {
            errors.push(
              `${where}: hub item ${item.permalink} publishes typed links but has no linksChecked date`,
            );
          } else if (!ISO_DATE.test(item.linksChecked)) {
            errors.push(
              `${where}: hub item ${item.permalink} linksChecked ${notADate(item.linksChecked)}`,
            );
          }
        } else if (item.linksChecked) {
          errors.push(
            `${where}: hub item ${item.permalink} has linksChecked but publishes no typed links`,
          );
        }
        if (seenPermalinks.has(item.permalink)) {
          errors.push(`${where}: ${item.permalink} is mapped twice (also ${seenPermalinks.get(item.permalink)})`);
        }
        seenPermalinks.set(item.permalink, where);
        if (!doc) {
          errors.push(`${where}: hub item ${item.permalink} has no docs file`);
        } else if (!doc.external) {
          errors.push(`${where}: ${item.permalink} is hub-authored (no source:) and does not belong on the field map`);
        }
        const slug = canonicalIdOf(item);
        if (seenIds.has(slug)) {
          errors.push(`id collision: '${slug}' (${where} and ${seenIds.get(slug)}) — logo slugs must be unique`);
        }
        seenIds.set(slug, where);
        // The registry binds hub slugs too. A page whose file name reuses a
        // retired id would inherit every old link and bookmark to that id —
        // the exact ambiguity the registry exists to rule out.
        if (retiredLandscape.has(slug)) {
          errors.push(
            `${where}: hub item ${item.permalink} is a live row and is also registered in data/retired-ids.json — ${retiredNote(slug)}. Either this page is new and must choose another slug (a retired id is never reused, so old links keep meaning one thing), or the page is staying and the registry entry is the mistake: data/retired-ids.json is only for ids that no longer exist`,
          );
        }
      } else if (item.kind === 'map-only') {
        if (item.status === 'retired') {
          // A tombstone: hidden everywhere, kept only so an audit ledger that
          // counted the row still adds up. Its reason lives in the registry,
          // which is the one place a contributor looks for why an id left —
          // a tombstone with no entry there is a removal nobody can explain.
          retiredCount += 1;
          if (item.id) {
            if (tombstoneIds.has(item.id)) {
              errors.push(`id collision: tombstone '${item.id}' (${where} and ${tombstoneIds.get(item.id)})`);
            }
            tombstoneIds.set(item.id, where);
            if (!retiredLandscape.has(item.id)) {
              errors.push(
                `${where}: tombstone '${item.id}' (status: "retired") has no entry in data/retired-ids.json — record its name and the reason it was retired there`,
              );
            }
          }
          continue;
        }
        mapOnlyCount += 1;
        for (const field of ['id', 'name', 'homepage', 'summary', 'cost', 'added']) {
          if (!item[field]) {
            errors.push(`${where}: map-only ${item.id ?? item.name ?? '?'} missing ${field}`);
          }
        }
        if (item.id && seenIds.has(item.id)) {
          errors.push(`id collision: '${item.id}' (${where} and ${seenIds.get(item.id)})`);
        }
        if (item.id) {
          seenIds.set(item.id, where);
          mapOnlyIds.add(item.id);
        }
        if (item.cost && !COSTS.has(item.cost)) {
          errors.push(`${where}: ${item.id} cost '${item.cost}' not in ${[...COSTS].join('|')}`);
        }
        if (item.lifecycle && !LIFECYCLES.has(item.lifecycle)) {
          errors.push(`${where}: ${item.id} lifecycle '${item.lifecycle}' not in ${[...LIFECYCLES].join('|')}`);
        }
        // A non-open lifecycle without a date or a note is a claim with no
        // evidence — exactly what this map refuses elsewhere.
        if (
          item.lifecycle &&
          item.lifecycle !== 'open' &&
          !item.lifecycleDate &&
          !item.lifecycleNote
        ) {
          errors.push(`${where}: ${item.id} is '${item.lifecycle}' but gives neither lifecycleDate nor lifecycleNote`);
        }
        // 'deadline' asserts that a fixed date exists. An entry that says so and
        // then names no date — no deadline fact, no lifecycleDate — tells a
        // reader "there is a deadline" and nothing they can act on. Measured
        // 2026-09-02: three entries, each with the date sitting in its own
        // lifecycleNote as prose. 'cohort' is deliberately exempt: "next round
        // unannounced" is an honest state and a note is the right carrier.
        if (
          item.lifecycle === 'deadline' &&
          !item.lifecycleDate &&
          !(item.facts ?? []).some((fact) => fact?.kind === 'deadline')
        ) {
          errors.push(
            `${where}: ${item.id} says lifecycle 'deadline' but records no date — add a deadline fact or lifecycleDate, or re-tense to 'check'`,
          );
        }
        if (item.lifecycleDate && !ISO_DATE.test(item.lifecycleDate)) {
          errors.push(`${where}: ${item.id} lifecycleDate ${notADate(item.lifecycleDate)}`);
        }
        if (item.lifecycle && item.lifecycle !== 'open') {
          if (
            !item.lifecycleEvidence?.url ||
            !item.lifecycleEvidence?.checked
          ) {
            errors.push(
              `${where}: ${item.id} publishes lifecycle '${item.lifecycle}' without lifecycleEvidence {url, checked}`,
            );
          }
        } else if (item.lifecycleEvidence) {
          errors.push(
            `${where}: ${item.id} has lifecycleEvidence but no non-open lifecycle claim`,
          );
        }
        if (item.lifecycleEvidence) {
          if (!/^https:\/\//.test(item.lifecycleEvidence.url)) {
            errors.push(`${where}: ${item.id} lifecycleEvidence.url must be https`);
          }
          if (!ISO_DATE.test(item.lifecycleEvidence.checked)) {
            errors.push(
              `${where}: ${item.id} lifecycleEvidence.checked ${notADate(item.lifecycleEvidence.checked)}`,
            );
          }
          if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(item.lifecycleEvidence.url)) {
            errors.push(`${where}: ${item.id} lifecycleEvidence.url carries tracking or referral parameters`);
          }
        }
        if (item.status && !STATUSES.has(item.status)) {
          errors.push(`${where}: ${item.id} status '${item.status}' invalid`);
        }

        // ---- optional multi-axis fields (all additive; absent is valid) ----

        for (const key of Object.keys(item)) {
          if (MAP_ONLY_KEYS.has(key)) continue;
          if (key === 'routeStart') {
            // Named specifically because the generic message would send an
            // author looking for a typo. routeStart is DERIVED by
            // plugins/materials-index.js from the shelf's intents block; it
            // decides where a list opens, so hand-setting it would be an
            // unreviewable promotion with no config line to read.
            errors.push(
              `${where}: ${item.id} sets 'routeStart' — that field is derived from this shelf's intents block. Add the id to the relevant group's "starts" instead.`,
            );
            continue;
          }
          errors.push(
            `${where}: ${item.id} has unknown field '${key}' — a misspelt ` +
              `field silently disables its gate. ` +
              closedSetHint(key, MAP_ONLY_KEYS, {
                source: 'MAP_ONLY_KEYS in scripts/validate-landscape.mjs',
              }),
          );
        }

        // Exact discovery metadata is optional, but never unproved. A map-only
        // row has no front matter or entry page from which the navigators can
        // inherit language and access facts, so every structured claim carries
        // the official URL and visit date that established it.
        if (item.languageCodes !== undefined) {
          // The two Opportunities shelves that teach: free & funded training,
          // and the bootcamps split off it on 2026-09-24 with its language
          // evidence intact.
          if (
            category.key !== 'resources' &&
            !(
              category.key === 'opportunities' &&
              (sub.key === 'sponsored-training' || sub.key === 'bootcamps-apprenticeships')
            )
          ) {
            errors.push(
              `${where}: ${item.id} declares learning language outside Resources or sponsored training`,
            );
          }
          if (!Array.isArray(item.languageCodes) || item.languageCodes.length === 0) {
            errors.push(`${where}: ${item.id} languageCodes must be a non-empty array`);
          } else {
            const seenLanguageCodes = new Set();
            for (const code of item.languageCodes) {
              if (typeof code !== 'string' || !LANGUAGE_CODES.has(code)) {
                errors.push(`${where}: ${item.id} language code '${code}' is not in src/data/languageLabels.json`);
              }
              if (seenLanguageCodes.has(code)) {
                errors.push(`${where}: ${item.id} repeats language code '${code}'`);
              }
              seenLanguageCodes.add(code);
            }
          }
          if (
            !item.languageEvidence ||
            typeof item.languageEvidence !== 'object' ||
            Array.isArray(item.languageEvidence)
          ) {
            errors.push(`${where}: ${item.id} languageCodes needs languageEvidence {url, checked}`);
          }
        } else if (item.languageEvidence !== undefined) {
          errors.push(`${where}: ${item.id} has languageEvidence but no languageCodes`);
        }
        if (
          item.languageEvidence !== undefined &&
          item.languageEvidence !== null &&
          typeof item.languageEvidence === 'object' &&
          !Array.isArray(item.languageEvidence)
        ) {
          const extra = Object.keys(item.languageEvidence).filter(
            (key) => !['url', 'checked'].includes(key),
          );
          if (extra.length > 0) {
            errors.push(`${where}: ${item.id} languageEvidence has unknown field(s) ${extra.join(', ')}`);
          }
          if (typeof item.languageEvidence.url !== 'string' || !/^https:\/\//.test(item.languageEvidence.url)) {
            errors.push(`${where}: ${item.id} languageEvidence.url must be https`);
          }
          if (!ISO_DATE.test(item.languageEvidence.checked)) {
            errors.push(
              `${where}: ${item.id} languageEvidence.checked ${notADate(item.languageEvidence.checked)}`,
            );
          }
          if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(String(item.languageEvidence.url))) {
            errors.push(`${where}: ${item.id} languageEvidence.url carries tracking or referral parameters`);
          }
        }

        // NAME LANGUAGE (2026-11-01). The page declares <html lang="en">, so a
        // screen reader reads "Hello 算法" with English phonetics unless the
        // non-Latin run is marked. src/lib/nameLanguage.ts settles most names
        // from the script or the country domain and never guesses; a name it
        // cannot settle — a mainland Chinese or Taiwanese provider on a generic
        // host, a kanji-only Japanese title, an Urdu name in Arabic script —
        // carries the language here, as a code from src/data/languageLabels.json.
        // It marks only the name's non-Latin runs, and
        // scripts/test-name-language.mjs fails when one would not take effect.
        // Until this date the 17 such rows were an EXPLICIT map keyed by row id
        // in that file, so renaming or removing one meant editing code.
        if (item.nameLanguage !== undefined) {
          if (typeof item.nameLanguage !== 'string' || !LANGUAGE_CODES.has(item.nameLanguage)) {
            errors.push(
              `${where}: ${item.id} nameLanguage ${JSON.stringify(item.nameLanguage)} is not a code in src/data/languageLabels.json — ` +
                closedSetHint(String(item.nameLanguage), LANGUAGE_CODES, {source: 'src/data/languageLabels.json'}),
            );
          }
        }

        // Required on Resources since 2026-09-24, when every live row had one:
        // "from a university", "from my government" and "not from a vendor"
        // are questions readers ask of learning material, and a filter that
        // silently drops unrecorded rows answers them wrongly. Optional on
        // Tools and Opportunities, where no reader question depends on it yet.
        if (
          category.key === 'resources' &&
          item.kind === 'map-only' &&
          item.status !== 'retired' &&
          item.madeBy === undefined
        ) {
          errors.push(
            `${where}: ${item.id} has no madeBy — every Resources row records who publishes it (the Published-by filter). Use the owner shown on the official page; the vocabulary is in plugins/lib/made-by.js`,
          );
        }
        if (item.madeBy !== undefined && !MADE_BY.has(item.madeBy)) {
          errors.push(
            `${where}: ${item.id} madeBy '${item.madeBy}' is not in the made_by vocabulary — ${closedSetHint(String(item.madeBy), MADE_BY, {source: 'plugins/lib/made-by.js'})}. The test is who can relicense or take the material down, as the official page shows it`,
          );
        }

        if (item.access !== undefined) {
          if (category.key !== 'opportunities') {
            errors.push(`${where}: ${item.id} declares access outside the opportunities pillar`);
          }
          if (typeof item.access !== 'object' || item.access === null || Array.isArray(item.access)) {
            errors.push(`${where}: ${item.id} access must be an object`);
          } else {
            const extra = Object.keys(item.access).filter(
              (key) => !['region', 'countries', 'excludedCountries', 'account', 'audience', 'url', 'checked'].includes(key),
            );
            if (extra.length > 0) {
              errors.push(`${where}: ${item.id} access has unknown field(s) ${extra.join(', ')}`);
            }
            if (
              typeof item.access.region !== 'string' ||
              item.access.region.trim().length < 3 ||
              item.access.region.length > 240
            ) {
              errors.push(`${where}: ${item.id} access.region must be a 3–240 character reader-facing scope`);
            }
            if (PLACEHOLDER_REGIONS.has(item.access.region)) placeholderRegions.push(item.id);
            if (!ACCESS_ACCOUNTS.has(item.access.account)) {
              errors.push(`${where}: ${item.id} access.account '${item.access.account}' not in ${[...ACCESS_ACCOUNTS].join('|')}`);
            }
            if (typeof item.access.url !== 'string' || !/^https:\/\//.test(item.access.url)) {
              errors.push(`${where}: ${item.id} access.url must be https`);
            }
            if (!ISO_DATE.test(item.access.checked)) {
              errors.push(`${where}: ${item.id} access.checked ${notADate(item.access.checked)}`);
            }
            if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(String(item.access.url))) {
              errors.push(`${where}: ${item.id} access.url carries tracking or referral parameters`);
            }
            for (const problem of excludedCountryProblems(item.access.excludedCountries, item.access.countries)) {
              errors.push(`${where}: ${item.id} access.excludedCountries ${problem}`);
            }
            if (item.access.countries !== undefined) {
              if (!Array.isArray(item.access.countries) || item.access.countries.length === 0) {
                errors.push(`${where}: ${item.id} access.countries must be a non-empty array when present`);
              } else {
                const seenCountries = new Set();
                for (const country of item.access.countries) {
                  const folded = typeof country === 'string'
                    ? country.toLocaleLowerCase('en')
                    : String(country);
                  if (
                    typeof country !== 'string' ||
                    country.length < 3 ||
                    !/^[\p{L}][\p{L}\p{M} .’'-]*$/u.test(country)
                  ) {
                    errors.push(`${where}: ${item.id} access country '${country}' is not a valid exact country name`);
                  }
                  if (/^(global|worldwide|international)$/i.test(String(country))) {
                    errors.push(`${where}: ${item.id} access country '${country}' is a scope, not an exact country`);
                  }
                  if (seenCountries.has(folded)) {
                    errors.push(`${where}: ${item.id} repeats access country '${country}'`);
                  }
                  seenCountries.add(folded);
                }
              }
            }
          }
          // Who can apply (2026-09-24): optional, closed, evidenced by the
          // block's own url and checked date. Absent means not recorded.
          if (item.access && typeof item.access === 'object' && item.access.audience !== undefined) {
            for (const problem of audienceProblems(item.access.audience)) {
              errors.push(`${where}: ${item.id} access.audience ${problem}`);
            }
          }
          if (!item.lifecycle) {
            errors.push(`${where}: ${item.id} structured access needs a lifecycle status`);
          }
        }

        // An unknown price must say what was looked at, otherwise 'unknown'
        // becomes a way to add entries without doing the work.
        if (item.cost === 'unknown' && !item.costNote) {
          errors.push(`${where}: ${item.id} cost is 'unknown' but gives no costNote saying what was checked`);
        }
        // A 'free' resource can still cost money to use: a course that is free
        // to read but whose notebooks need paid API credits is 'free' on the
        // card and a surprise in practice. Measured 2026-09-23: 71+ free rows
        // whose own facts name a paid key, credits or a card. costNote is the
        // one-line place to say so, and every card already prints it beside
        // the cost.
        if (item.costNote && item.cost !== 'unknown' && item.cost !== 'free') {
          errors.push(`${where}: ${item.id} has a costNote but cost is '${item.cost}' — costNote explains an unknown price, or what a free resource costs to run`);
        }
        if (item.costNote && item.cost === 'free' && item.costNote.length > 140) {
          errors.push(`${where}: ${item.id} costNote on a free row is ${item.costNote.length} characters — keep it to one line (140) beside the cost`);
        }

        if (item.openness && !OPENNESS.has(item.openness)) {
          errors.push(`${where}: ${item.id} openness '${item.openness}' not in ${[...OPENNESS].join('|')}`);
        }
        // Calling something open source is a claim, and this site does not
        // publish claims it cannot point at. A licence and a repository are
        // the two things that make the claim checkable.
        if (item.openness === 'open-source') {
          if (!item.license) {
            errors.push(`${where}: ${item.id} is 'open-source' with no license — name the SPDX id or use 'source-available'`);
          }
          if (!item.links?.repository) {
            errors.push(`${where}: ${item.id} is 'open-source' with no links.repository — the claim must be checkable`);
          }
        }
        if (item.license && !item.openness) {
          errors.push(`${where}: ${item.id} names a license but no openness — say which kind of open it is`);
        }
        if (item.license && !/^[A-Za-z0-9.+-]+( (OR|AND|WITH) [A-Za-z0-9.+-]+)*$/.test(item.license)) {
          errors.push(`${where}: ${item.id} license '${item.license}' is not an SPDX expression`);
        }

        if (item.modelOpenness && !MODEL_OPENNESS.has(item.modelOpenness)) {
          errors.push(`${where}: ${item.id} modelOpenness '${item.modelOpenness}' not in ${[...MODEL_OPENNESS].join('|')}`);
        }
        // 'open-source-ai' means the training code and data are open too. It is
        // a much stronger claim than downloadable weights and needs a source.
        if (item.modelOpenness === 'open-source-ai' && !item.links?.documentation) {
          errors.push(`${where}: ${item.id} claims 'open-source-ai' (training code and data open) with no links.documentation to show it`);
        }

        if (item.links !== undefined) {
          if (typeof item.links !== 'object' || Array.isArray(item.links)) {
            errors.push(`${where}: ${item.id} links must be an object of kind → url`);
          } else {
            const destinations = new Map();
            for (const [kind, url] of Object.entries(item.links)) {
              if (!LINK_KINDS.has(kind)) {
                errors.push(`${where}: ${item.id} link kind '${kind}' not in ${[...LINK_KINDS].join('|')}`);
              }
              if (typeof url !== 'string' || !/^https:\/\//.test(url)) {
                errors.push(`${where}: ${item.id} links.${kind} must be an https URL`);
              }
              if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(String(url))) {
                errors.push(`${where}: ${item.id} links.${kind} carries tracking or referral parameters`);
              }
              const destination = normalizedDestination(url);
              if (destinations.has(destination)) {
                errors.push(
                  `${where}: ${item.id} links.${kind} duplicates links.${destinations.get(destination)} — one destination cannot substantiate two labels`,
                );
              }
              destinations.set(destination, kind);
            }
          }
        }
        if (item.links && Object.keys(item.links).length > 0) {
          if (!item.linksChecked) {
            errors.push(
              `${where}: ${item.id} publishes typed links but has no linksChecked date`,
            );
          } else if (!ISO_DATE.test(item.linksChecked)) {
            errors.push(`${where}: ${item.id} linksChecked ${notADate(item.linksChecked)}`);
          }
        } else if (item.linksChecked) {
          errors.push(
            `${where}: ${item.id} has linksChecked but publishes no typed links`,
          );
        }
        if (item.facts !== undefined) {
          if (!Array.isArray(item.facts) || item.facts.length === 0) {
            errors.push(`${where}: ${item.id} facts must be a non-empty array`);
          } else {
            const factKinds = new Set();
            for (const fact of item.facts) {
              const extra = Object.keys(fact).filter(
                (key) => !['kind', 'value', 'url', 'checked'].includes(key),
              );
              if (extra.length > 0) {
                errors.push(
                  `${where}: ${item.id} fact has unknown field(s) ${extra.join(', ')}`,
                );
              }
              if (!FACT_KINDS.has(fact.kind)) {
                errors.push(
                  `${where}: ${item.id} fact kind '${fact.kind}' not in ${[...FACT_KINDS].join('|')}`,
                );
              }
              if (factKinds.has(fact.kind)) {
                errors.push(`${where}: ${item.id} repeats fact kind '${fact.kind}'`);
              }
              factKinds.add(fact.kind);
              if (
                typeof fact.value !== 'string' ||
                fact.value.length < 3 ||
                fact.value.length > 280
              ) {
                errors.push(
                  `${where}: ${item.id} fact '${fact.kind}' value must be 3–280 characters`,
                );
              }
              if (typeof fact.url !== 'string' || !/^https:\/\//.test(fact.url)) {
                errors.push(`${where}: ${item.id} fact '${fact.kind}' url must be https`);
              }
              if (!ISO_DATE.test(fact.checked)) {
                errors.push(`${where}: ${item.id} fact '${fact.kind}' checked ${notADate(fact.checked)}`);
              }
              if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(String(fact.url))) {
                errors.push(
                  `${where}: ${item.id} fact '${fact.kind}' url carries tracking or referral parameters`,
                );
              }
            }
          }
        }

        if (item.homepage && !/^https:\/\//.test(item.homepage)) {
          errors.push(`${where}: ${item.id} homepage must be https`);
        }
        if (item.summary && (item.summary.length < 30 || item.summary.length > 160)) {
          errors.push(`${where}: ${item.id} summary length ${item.summary.length} outside 30–160`);
        }
        if (item.summary && !/\.$/.test(item.summary.trim())) {
          errors.push(`${where}: ${item.id} summary must end with a period`);
        }
        const meritLanguage = meritLanguageIn(item.summary);
        if (meritLanguage) {
          errors.push(
            `${where}: ${item.id} summary uses merit language '${meritLanguage}' — describe identity and function without ranking or marketing`,
          );
        }
        if (item.added && !ISO_DATE.test(item.added)) {
          errors.push(`${where}: ${item.id} added ${notADate(item.added)}`);
        }
        if (!item.costEvidence || !item.costEvidence.url || !item.costEvidence.checked) {
          errors.push(`${where}: ${item.id} needs costEvidence {url, checked} — the official page a human read`);
        } else if (!ISO_DATE.test(item.costEvidence.checked)) {
          errors.push(`${where}: ${item.id} costEvidence.checked ${notADate(item.costEvidence.checked)}`);
        }
        if (item.id && retiredLandscape.has(item.id)) {
          // Both exits, because this check cannot tell them apart: it fires
          // while iterating LIVE shelf items, so "is it still a live row?" is
          // true by construction. "Choose another id" alone was dangerous
          // advice for the second case — renaming a staying row breaks every
          // bookmark, works edge, route start and logo slug pointing at it.
          errors.push(
            `${where}: ${item.id} is a live row and is also registered in data/retired-ids.json — ${retiredNote(item.id)}. Either this row is new and must choose another id (a retired id is never reused, so old links keep meaning one thing), or this row is staying and the registry entry is the mistake: data/retired-ids.json is only for ids that no longer exist, and a staying row names its successor with \`replacedBy\` on the row itself (lifecycle must be 'retired')`,
          );
        }
        const declarations = sharesDomainDeclarations(
          item.sharesDomainWith,
          where,
          item.id,
        );
        const domain = item.homepage ? identityOf(item.homepage) : null;
        const record = {
          id: item.id,
          where,
          domain,
          declarations,
        };
        mapOnlyRecords.push(record);
        if (domain) {
          const others = mapOnlyDomains.get(domain) ?? [];
          for (const other of others) {
            // Two map-only items on one domain are legal only as a written
            // declaration in either direction. Check every pair instead of
            // retaining only the most recently seen card.
            const declared =
              declarations.includes(`map-only:${other.id}`) ||
              other.declarations.includes(`map-only:${item.id}`);
            if (declared) {
              verboseNotes.push(
                `landscape — '${item.id}' and '${other.id}' declare distinct products on ${domain}`,
              );
            } else {
              errors.push(
                `${where}: ${item.id} duplicates map-only domain ${domain} (${other.id})${sharesDomainHint(
                  domain,
                  `map-only:${item.id}`,
                )}`,
              );
            }
          }
          others.push(record);
          mapOnlyDomains.set(domain, others);
        }
      } else {
        errors.push(
          `${where}: item with unknown kind '${item.kind}' — ` +
            closedSetHint(item.kind, ['hub', 'map-only'], {}),
        );
      }
    }
  }
}

for (const pillar of LANDSCAPE_PILLARS) {
  if (!seenCategoryKeys.has(pillar)) {
    errors.push(`missing required top-level pillar '${pillar}'`);
  }
}
if (seenCategoryKeys.size !== LANDSCAPE_PILLARS.size) {
  errors.push(
    `/landscape must expose exactly ${LANDSCAPE_PILLARS.size} pillars, found ${seenCategoryKeys.size}`,
  );
}

// -------------------------------------------------- completeness hub -> map
const unmapped = docEntries.filter(
  (e) => e.external && !seenPermalinks.has(e.permalink) && !COMPLETENESS_EXEMPT.has(e.permalink),
);
for (const entry of unmapped) {
  errors.push(`unmapped external entry: ${entry.permalink} — every catalog entry appears on the map exactly once`);
}
if (printMissing && unmapped.length > 0) {
  console.log('--- ready-to-paste hub stubs ---');
  for (const entry of unmapped) {
    console.log(`        {"kind": "hub", "permalink": "${entry.permalink}"},`);
  }
}

// ------------------------------------------- identity: domain collision map
const hubDomains = new Map();
for (const entry of docEntries) {
  if (entry.external && entry.sourceDomain) {
    const entries = hubDomains.get(entry.sourceDomain) ?? [];
    entries.push(entry.permalink);
    hubDomains.set(entry.sourceDomain, entries);
  }
}
for (const [domain, records] of mapOnlyDomains) {
  for (const record of records) {
    for (const hubPermalink of hubDomains.get(domain) ?? []) {
      // A same-domain listing is legal ONLY as a written declaration: the
      // map-only item names every hub entry it deliberately coexists with.
      if (record.declarations.includes(hubPermalink)) {
        verboseNotes.push(
          `landscape — '${record.id}' declares it is a distinct product beside ${hubPermalink} (same domain ${domain})`,
        );
      } else {
        errors.push(
          `map-only '${record.id}' shares domain ${domain} with hub entry ${hubPermalink} — if it now has a page, switch it to kind: hub${sharesDomainHint(
            domain,
            `map-only:${record.id}`,
          )}`,
        );
      }
    }
  }
}

// Declarations are foreign keys, not comments. A typo must fail rather than
// silently suppressing an identity collision.
//
// And the failure should say which kind of unknown it is. A target that was
// retired or renamed needs a different fix (point at its replacement, or drop
// the declaration) from one that is a typo (did you mean …), and the message
// used to be identical for both.
function unknownTargetHint(registryId, value, candidates, source) {
  return ` — ${retiredNote(registryId) ?? closedSetHint(value, candidates, {source})}`;
}
for (const record of mapOnlyRecords) {
  for (const target of record.declarations) {
    if (target.startsWith('map-only:')) {
      const targetId = target.slice('map-only:'.length);
      if (targetId === record.id) {
        errors.push(`${record.where}: ${record.id} sharesDomainWith cannot name itself`);
      } else if (!mapOnlyIds.has(targetId)) {
        errors.push(
          `${record.where}: ${record.id} has unknown sharesDomainWith target '${target}'` +
            unknownTargetHint(targetId, targetId, mapOnlyIds, 'the live map-only ids'),
        );
      }
    } else if (target.startsWith('/docs/')) {
      if (!seenPermalinks.has(target)) {
        const slug = target.split('/').filter(Boolean).pop() ?? '';
        errors.push(
          `${record.where}: ${record.id} has unknown sharesDomainWith target '${target}'` +
            unknownTargetHint(slug, target, seenPermalinks.keys(), 'the mapped hub permalinks'),
        );
      }
    } else {
      errors.push(
        `${record.where}: ${record.id} sharesDomainWith target '${target}' must be map-only:<id> or a mapped /docs/ permalink`,
      );
    }
  }
}

// ------------------------------------------------ relationships between rows
//
// `about`, `replacedBy`, and the registry's own `replacedBy`. Each is ONE
// authored edge, stored on the side that is hand-edited anyway; every reverse
// direction — a tool's "Learn it:" and "Evidence:" lines, "Replaced by" in a
// lifecycle line, an old bookmark forwarded to its successor — is derived at
// build time. A derived display is only as true as the edge it derives from,
// so each edge is a foreign key here: it must name a row that exists, that a
// reader can use today, and that is the kind of row the field is about.

/** A row a reader can use today: neither a tombstone (hidden everywhere) nor
 * lifecycle-retired (drawn, but closed). */
function isLiveRow(record) {
  return Boolean(record) && !record.tombstone && !record.lifecycleRetired;
}
const liveRowIds = [...rowIndex.values()].filter(isLiveRow).map((record) => record.id);
const liveToolIds = [...rowIndex.values()]
  .filter((record) => isLiveRow(record) && record.category === 'tools')
  .map((record) => record.id);

/** Every URL that identifies a row: its homepage (a hub row's `source:`) and
 * its typed links. */
function rowUrls(record) {
  const urls = [];
  if (record.homepage) {
    urls.push({field: record.kind === 'hub' ? 'source' : 'homepage', url: record.homepage});
  }
  const links = record.item.links;
  if (links && typeof links === 'object' && !Array.isArray(links)) {
    for (const [kind, url] of Object.entries(links)) {
      if (typeof url === 'string') urls.push({field: `links.${kind}`, url});
    }
  }
  return urls;
}

// ---- about: which TOOLS a Resources row is specifically about ----
//
// A course that teaches Claude Code, a book about it, a third-party guide, a
// study that measured it. The editorial rule is "same product generation, not
// same brand": a guide to the current CLI is about that row; a vendor's general
// AI course is not about every product the vendor sells.
const ABOUT_MAX = 3;
const ABOUT_RULE = 'same product generation, not same brand';
// A help forum answers "where do I get help", and the tool's own
// links.community already carries that answer. An `about` edge from a forum
// would be a second, weaker route to the same place.
const ABOUT_FORBIDDEN_SHELVES = new Set(['forums-qa']);
// On the research shelf only a study of how developers use a tool, or a field
// report from using one, is ABOUT that tool. A leaderboard naming forty agents
// is about none of them in particular.
const ABOUT_RESEARCH_SHELF = 'research-benchmarks';
const ABOUT_RESEARCH_TRACKS = new Set(['developer-studies', 'field-reports']);
let aboutEdges = 0;
for (const record of rowIndex.values()) {
  const value = record.item.about;
  if (value === undefined) continue;
  const at = `${record.where}: ${record.id}`;
  if (record.category !== 'resources') {
    errors.push(
      `${at} declares about outside the Resources pillar — about says which tool a course, book, guide or study is specifically about`,
    );
    continue;
  }
  if (record.tombstone) {
    errors.push(`${at} is a tombstone and declares about — a row that renders nowhere cannot route a reader anywhere`);
    continue;
  }
  if (ABOUT_FORBIDDEN_SHELVES.has(record.shelf)) {
    errors.push(
      `${at} is a help forum and declares about — a forum answers "where do I get help", which the tool's own links.community already carries`,
    );
    continue;
  }
  if (record.shelf === ABOUT_RESEARCH_SHELF && !ABOUT_RESEARCH_TRACKS.has(record.item.track)) {
    // A row on this shelf may have no track at all (eleven live ones did on
    // 2026-09-18: aicrowd, arc-prize, …), and interpolating the missing value
    // printed "has track 'undefined'", which reads like a track named
    // undefined rather than a missing one.
    const track = record.item.track;
    const hasTrack = typeof track === 'string' && track !== '';
    errors.push(
      `${at} ${hasTrack ? `has track '${track}'` : 'has no track'} and declares about — on the research shelf only ${[...ABOUT_RESEARCH_TRACKS].join(' or ')} rows may: a leaderboard naming many agents is not about one tool`,
    );
    continue;
  }
  if (!Array.isArray(value) || value.length === 0 || value.length > ABOUT_MAX) {
    errors.push(
      `${at} about must be an array of 1-${ABOUT_MAX} Tools row ids — the tools this is specifically about (${ABOUT_RULE})`,
    );
    continue;
  }
  const sourceIdentity = record.homepage ? accountIdentity(record.homepage) : null;
  const seen = new Set();
  for (const target of value) {
    if (typeof target !== 'string' || target === '') {
      errors.push(`${at} about entries must be non-empty row ids`);
      continue;
    }
    if (seen.has(target)) {
      errors.push(`${at} repeats about '${target}'`);
      continue;
    }
    seen.add(target);
    if (target === record.id) {
      errors.push(`${at} about cannot name itself`);
      continue;
    }
    const other = rowIndex.get(target);
    if (!other || other.tombstone) {
      errors.push(
        `${at} about '${target}' is not a live row` +
          unknownTargetHint(target, target, liveToolIds, 'the live Tools row ids'),
      );
      continue;
    }
    if (other.category !== 'tools') {
      errors.push(
        `${at} about '${target}' is a row in ${other.where}, not in the Tools pillar — about names the tool a resource teaches or measures (${ABOUT_RULE})`,
      );
      continue;
    }
    if (other.lifecycleRetired) {
      errors.push(
        `${at} about '${target}' is lifecycle 'retired' — name the tool a reader can use today` +
          (typeof other.item.replacedBy === 'string' ? ` ('${other.item.replacedBy}' replaces it)` : ''),
      );
      continue;
    }
    // The resource IS the tool's own page when its homepage is one of the
    // tool's identities. The card already links it by its type (Docs,
    // Repository …), and a "Learn it:" line pointing back at the same page is
    // the tool's documentation wearing a resource's name.
    if (sourceIdentity) {
      const shared = rowUrls(other).find((entry) => accountIdentity(entry.url) === sourceIdentity);
      if (shared) {
        errors.push(
          `${at} about '${target}': this row's homepage is ${target}'s own ${shared.field} (${shared.url}) — the typed link already carries it, so drop the edge (${ABOUT_RULE})`,
        );
        continue;
      }
    }
    aboutEdges += 1;
  }
}

// ---- replacedBy on a row: the live successor of a lifecycle-retired row ----
let replacedByEdges = 0;
for (const record of rowIndex.values()) {
  const value = record.item.replacedBy;
  if (value === undefined) continue;
  const at = `${record.where}: ${record.id}`;
  if (record.tombstone) {
    errors.push(
      `${at} is a tombstone and declares replacedBy — a removed row's successor belongs in data/retired-ids.json`,
    );
    continue;
  }
  if (!record.lifecycleRetired) {
    errors.push(
      `${at} declares replacedBy but is not lifecycle 'retired' — a row a reader can still use has no replacement`,
    );
    continue;
  }
  if (typeof value !== 'string' || value === '') {
    errors.push(`${at} replacedBy must be one live row id`);
    continue;
  }
  if (value === record.id) {
    errors.push(`${at} replacedBy cannot name itself`);
    continue;
  }
  const other = rowIndex.get(value);
  if (!isLiveRow(other)) {
    errors.push(
      `${at} replacedBy '${value}' is not a live row` +
        (other && !other.tombstone
          ? ` — it is lifecycle 'retired' too; name the row a reader can use today`
          : unknownTargetHint(value, value, liveRowIds, 'the live row ids')),
    );
    continue;
  }
  replacedByEdges += 1;
}

// ---- the registry's replacedBy, and tombstones reused by live rows ----
for (const [id, entry] of retiredLandscape) {
  if (typeof entry?.replacedBy !== 'string' || entry.replacedBy === '') continue;
  const at = `data/retired-ids.json: landscape.${id}`;
  if (entry.replacedBy === id) {
    errors.push(`${at}: replacedBy cannot name the retired id itself`);
    continue;
  }
  const other = rowIndex.get(entry.replacedBy);
  if (!isLiveRow(other)) {
    errors.push(
      `${at}: replacedBy '${entry.replacedBy}' is not a live row` +
        (other && !other.tombstone
          ? ` — it is lifecycle 'retired'; forward old links to a row a reader can use today`
          : retiredLandscape.has(entry.replacedBy)
            ? ` — it is itself retired; point at the end of the chain`
            : ` — ${closedSetHint(entry.replacedBy, liveRowIds, {source: 'the live row ids'})}`),
    );
  }
}
// ---- retired SHELF keys: never reused, and forwarded to a live shelf ----
//
// The pages forward an old key through plugins/lib/relationships.js
// (forwardMap): /learning?kind=<old>, /landscape#<pillar>-<old> and
// #shelf-group-<old>-<group>. forwardMap silently drops a chain that ends
// nowhere or loops, so the reason is said here, where it can be fixed.
{
  const liveShelves = new Set();
  const livePillarsByBareKey = new Map();
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      liveShelves.add(`${category.key}/${sub.key}`);
      livePillarsByBareKey.set(sub.key, [...(livePillarsByBareKey.get(sub.key) ?? []), category.key]);
    }
  }
  // Two registered keys that share a bare key would make ?kind=<bare> and
  // #shelf-group-<bare>-<g> forward to whichever entry the page read last.
  const retiredByBareKey = new Map();
  for (const key of retiredShelves.keys()) {
    const bare = key.split('/')[1] ?? '';
    retiredByBareKey.set(bare, [...(retiredByBareKey.get(bare) ?? []), key]);
  }
  for (const [bare, keys] of retiredByBareKey) {
    if (keys.length < 2) continue;
    errors.push(
      `data/retired-ids.json: shelves ${keys.join(' and ')} share the bare key '${bare}' — /learning?kind= and #shelf-group- carry the bare key, so an old link could forward to either. A bare shelf key is registered once, in one pillar`,
    );
  }
  for (const [key, entry] of retiredShelves) {
    const at = `data/retired-ids.json: shelves.${key}`;
    if (liveShelves.has(key)) {
      errors.push(
        `${at}: '${key}' is a live shelf and is also registered as retired — a retired shelf key is never reused, so an old /learning?kind= or #shelf-group- link keeps meaning one thing. Either the live shelf must choose another key, or the registry entry is the mistake`,
      );
      continue;
    }
    // The bare key is what three of the four surfaces carry (?kind=,
    // #shelf-group-, shelf-<key>.json), so a retired key that is live in
    // ANOTHER pillar would forward a live address.
    const bare = key.split('/')[1] ?? '';
    const elsewhere = livePillarsByBareKey.get(bare);
    if (elsewhere) {
      errors.push(
        `${at}: the bare key '${bare}' is live as ${elsewhere.map((pillar) => `${pillar}/${bare}`).join(', ')} — /learning?kind= and #shelf-group- carry the bare key, so it cannot be both retired and live`,
      );
      continue;
    }
    if (typeof entry.replacedBy !== 'string' || !RETIRED_SHELF_KEY.test(entry.replacedBy)) continue;
    const seen = new Set([key]);
    let next = entry.replacedBy;
    while (!liveShelves.has(next) && retiredShelves.has(next) && !seen.has(next)) {
      seen.add(next);
      next = retiredShelves.get(next)?.replacedBy;
      if (typeof next !== 'string') break;
    }
    if (typeof next === 'string' && liveShelves.has(next)) continue;
    errors.push(
      typeof next === 'string' && seen.has(next)
        ? `${at}: replacedBy loops (${[...seen, next].join(' -> ')}) — point the chain at a live shelf`
        : `${at}: replacedBy '${entry.replacedBy}' reaches no live shelf${
            typeof next === 'string' && next !== entry.replacedBy ? ` (the chain ends at '${next}')` : ''
          } — ${closedSetHint(String(next ?? entry.replacedBy), liveShelves, {source: 'the live shelves'})}`,
    );
  }
  notes.push(`landscape — shelves: ${liveShelves.size} live, ${retiredShelves.size} retired keys registered`);
}

// ---- retired GROUP keys: never reused, and forwarded inside their pillar ----
//
// /landscape?pillar=<pillar>&group=<key> and /landscape#<pillar>-<key> carry a
// group key. One that left is registered so nothing live takes its address:
// not a group, and not a shelf of the same pillar, whose id on /landscape is
// the same '<pillar>-<key>'. Its successor is a live group of the SAME pillar
// (the address carries the pillar, so it cannot forward across one).
{
  const liveGroups = new Set();
  const liveShelfIds = new Set();
  for (const category of data.categories ?? []) {
    for (const group of category.groups ?? []) liveGroups.add(`${category.key}/${group.key}`);
    for (const sub of category.subcategories ?? []) liveShelfIds.add(`${category.key}/${sub.key}`);
  }
  for (const [key, entry] of retiredGroups) {
    const at = `data/retired-ids.json: groups.${key}`;
    if (liveGroups.has(key)) {
      errors.push(
        `${at}: '${key}' is a live group and is also registered as retired — a retired group key is never reused, so an old /landscape?group= or #<pillar>-<group> link keeps meaning one thing. Either the live group must choose another key, or the registry entry is the mistake`,
      );
      continue;
    }
    if (liveShelfIds.has(key)) {
      errors.push(
        `${at}: '${key}' is a live shelf — /landscape gives a shelf and a group the same id (#${key.replace('/', '-')}), so a retired group key cannot also be a shelf key of its pillar`,
      );
      continue;
    }
    if (typeof entry.replacedBy !== 'string' || !RETIRED_SHELF_KEY.test(entry.replacedBy)) continue;
    const pillar = key.split('/')[0];
    const seen = new Set([key]);
    let next = entry.replacedBy;
    while (!liveGroups.has(next) && retiredGroups.has(next) && !seen.has(next)) {
      seen.add(next);
      next = retiredGroups.get(next)?.replacedBy;
      if (typeof next !== 'string') break;
    }
    if (typeof next === 'string' && liveGroups.has(next)) {
      if (next.split('/')[0] !== pillar) {
        errors.push(
          `${at}: replacedBy reaches '${next}', a group of another pillar — ?pillar=${pillar}&group= and #${pillar}- carry the pillar, so a group forwards inside its own`,
        );
      }
      continue;
    }
    errors.push(
      typeof next === 'string' && seen.has(next)
        ? `${at}: replacedBy loops (${[...seen, next].join(' -> ')}) — point the chain at a live group`
        : `${at}: replacedBy '${entry.replacedBy}' reaches no live group${
            typeof next === 'string' && next !== entry.replacedBy ? ` (the chain ends at '${next}')` : ''
          } — ${closedSetHint(String(next ?? entry.replacedBy), liveGroups, {source: 'the live groups'})}`,
    );
  }
  notes.push(`landscape — groups: ${liveGroups.size} live, ${retiredGroups.size} retired keys registered`);
}

// ---- every shelf is mounted by a docs page, checked BEFORE the build ----
//
// A shelf no docs page renders with <ShelfLandscape> has no evidence page, no
// #shelf-entry address and a null /learning permalink, and row-href quietly
// falls back to /landscape?q=. scripts/validate-build.mjs checks the built
// shelf-section-pages.json after the build; this asks the same question
// first, with the build's own rule (plugins/lib/shelf-mounts.js — an import
// counts only when it reaches a <ShelfLandscape> element), so a new or
// renamed shelf fails here instead of minutes into `npm run check`.
{
  const {shelfMountsIn} = require('../plugins/lib/shelf-mounts.js');
  const mounted = new Set();
  if (fs.existsSync(docsRoot)) {
    for (const rel of walkMarkdownFiles(docsRoot)) {
      for (const key of shelfMountsIn(fs.readFileSync(path.join(docsRoot, rel), 'utf8')).rendered) {
        mounted.add(key);
      }
    }
  }
  let shelves = 0;
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      shelves += 1;
      if (mounted.has(sub.key)) continue;
      errors.push(
        `${shelfFileOf(category.key, sub.key)}: shelf '${category.key}/${sub.key}' is mounted by no docs page — import shelf-${sub.key}.json in its section page and render it in <ShelfLandscape data={…}/> (without initialTopic), or its rows have no evidence page, no #shelf-entry address and no /learning permalink`,
      );
    }
  }
  notes.push(`landscape — shelves mounted by a docs page: ${[...mounted].length} keys for ${shelves} shelves`);
}

for (const [id, where] of tombstoneIds) {
  // A registered id is already reported, with its reason, by the registry
  // check in the item loop; this catches the reuse of an unregistered one.
  if (seenIds.has(id) && !retiredLandscape.has(id)) {
    errors.push(
      `id collision: '${id}' is a live row (${seenIds.get(id)}) and a tombstone (${where}) — a retired id is never reused`,
    );
  }
}

// ------------------------------------------------------------------- logos
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
} catch (error) {
  errors.push(`data/logos-manifest.json unreadable: ${error.message}`);
  manifest = {items: []};
}
const filesOnDisk = fs.existsSync(logosDir) ? fs.readdirSync(logosDir).filter((f) => !f.startsWith('.')) : [];
const filesInManifest = new Set();
const manifestSlugs = new Set();
for (const row of manifest.items ?? []) {
  for (const field of ['slug', 'file', 'source', 'fetchedAt', 'format']) {
    if (!row[field]) {
      errors.push(`logos-manifest: row ${row.slug ?? row.file ?? '?'} missing ${field}`);
    }
  }
  if (row.file) {
    if (filesInManifest.has(row.file)) {
      errors.push(`logos-manifest: ${row.file} listed twice`);
    }
    filesInManifest.add(row.file);
    const full = path.join(logosDir, row.file);
    if (!fs.existsSync(full)) {
      errors.push(`logos-manifest: ${row.file} has no file in static/logos/`);
    } else {
      const bytes = fs.statSync(full).size;
      const cap = row.file.endsWith('.svg') ? 20 * 1024 : 30 * 1024;
      if (bytes > cap) {
        errors.push(`static/logos/${row.file}: ${bytes} bytes exceeds the ${cap / 1024}KB cap — optimize or fall back to the letter tile`);
      }
      const bytes2 = fs.readFileSync(full);
      if (row.file.endsWith('.svg')) {
        const svg = bytes2.toString('utf8');
        // Bytes must actually BE an SVG. A WAF "Request Rejected" HTML page
        // was once committed as .svg and shipped as a broken <img>: it passed
        // the script check because it contained no scripts, and nothing asked
        // what it was.
        const head = svg.trimStart().toLowerCase();
        if (!head.startsWith('<svg') && !head.startsWith('<?xml')) {
          errors.push(`static/logos/${row.file}: not an SVG (an error page or HTML was saved) — delete it and let the tile fall back to its monogram`);
        }
        if (/<script|<foreignObject|href\s*=\s*["']https?:|url\(\s*["']?https?:/i.test(svg)) {
          errors.push(`static/logos/${row.file}: SVG contains scripts or external references — sanitize or replace`);
        }
      } else {
        const hex8 = bytes2.slice(0, 8).toString('hex');
        const isPng = hex8 === '89504e470d0a1a0a';
        const isJpg = bytes2[0] === 0xff && bytes2[1] === 0xd8;
        const isGif = bytes2.slice(0, 3).toString('ascii') === 'GIF';
        const isWebp =
          bytes2.slice(0, 4).toString('ascii') === 'RIFF' &&
          bytes2.slice(8, 12).toString('ascii') === 'WEBP';
        const isIco = bytes2.slice(0, 4).toString('hex') === '00000100';
        if (!isPng && !isJpg && !isGif && !isWebp && !isIco) {
          errors.push(`static/logos/${row.file}: not a recognizable image (an error page?) — delete it and let the tile fall back to its monogram`);
        }
      }
    }
  }
  if (row.slug) {
    if (manifestSlugs.has(row.slug)) {
      errors.push(`logos-manifest: slug '${row.slug}' listed twice`);
    }
    manifestSlugs.add(row.slug);
  }
  if (/^simple-icons@/.test(row.source ?? '')) {
    if (!/^simple-icons@16\.28\.0:[a-z0-9-]+ \(CC0\)$/.test(row.source)) {
      errors.push(`logos-manifest: ${row.slug} uses an unpinned or unexpected Simple Icons source '${row.source}'`);
    }
    if (!/^#[0-9A-F]{6}$/.test(row.brandColor ?? '')) {
      errors.push(`logos-manifest: ${row.slug} Simple Icons row needs uppercase brandColor`);
    }
  } else if (/^simple-icons:/.test(row.source ?? '')) {
    errors.push(`logos-manifest: ${row.slug} uses legacy unpinned Simple Icons source '${row.source}'`);
  }
  if (row.slug && !seenIds.has(row.slug)) {
    errors.push(`logos-manifest: slug '${row.slug}' matches no landscape item`);
  }
}

// One reviewed owner mark may serve several closely related catalogue rows.
// This is explicit data, never a same-host inference: platform favicons once
// put GitHub on unrelated repositories and Coursera on university courses.
let logoAliases;
try {
  logoAliases = JSON.parse(fs.readFileSync(logoAliasesFile, 'utf8'));
} catch (error) {
  errors.push(`data/logo-brand-aliases.json unreadable: ${error.message}`);
  logoAliases = {groups: []};
}
if (!ISO_DATE.test(logoAliases.checked ?? '')) {
  errors.push(`data/logo-brand-aliases.json: checked ${notADate(logoAliases.checked)}`);
}
const aliasedSlugs = new Set();
for (const [groupIndex, group] of (logoAliases.groups ?? []).entries()) {
  const where = `logo-brand-aliases: groups[${groupIndex}]`;
  if (!group?.brand || !group?.asset || !Array.isArray(group?.items)) {
    errors.push(`${where} must have brand, asset, and items`);
    continue;
  }
  if (!manifestSlugs.has(group.asset)) {
    errors.push(`${where}: asset '${group.asset}' has no logos-manifest row`);
  }
  for (const slug of group.items) {
    if (typeof slug !== 'string' || slug.length === 0) {
      errors.push(`${where}: items must contain non-empty slugs`);
      continue;
    }
    if (!seenIds.has(slug)) {
      errors.push(`${where}: item '${slug}' matches no landscape item`);
    }
    if (manifestSlugs.has(slug)) {
      errors.push(`${where}: item '${slug}' already has an exact logo; remove the alias`);
    }
    if (aliasedSlugs.has(slug)) {
      errors.push(`${where}: item '${slug}' occurs in more than one alias group`);
    }
    aliasedSlugs.add(slug);
  }
}
for (const file of filesOnDisk) {
  if (!filesInManifest.has(file)) {
    errors.push(`static/logos/${file} has no manifest row — the manifest is the review record; add the row or delete the file`);
  }
}

// ------------------------------------------------------------------ report
if (verbose) {
  for (const note of verboseNotes) {
    console.log(note);
  }
}
notes.push(
  `landscape — ${hubCount} hub-backed + ${mapOnlyCount} map-only tiles (${retiredCount} retired tombstones), ${seenCategoryKeys.size} categories`,
);
notes.push(
  `landscape — relationships: ${aboutEdges} about, ${replacedByEdges} replacedBy; ${retiredLandscape.size} retired ids registered`,
);
// A share, not a count: the ceiling has to move with the map, or a page that
// grows by 500 entries quietly gets a stricter rule than the one it was
// written under.
{
  const share = landmarkLiveTotal === 0 ? 0 : landmarkTotal / landmarkLiveTotal;
  if (share > LANDMARK_TOTAL_SHARE) {
    errors.push(
      `landscape — ${landmarkTotal} landmarks is ${(share * 100).toFixed(1)}% of ${landmarkLiveTotal} live entries; the ceiling is ${LANDMARK_TOTAL_SHARE * 100}%. A map where one tile in twenty is large has no reference points, only a busier mosaic.`,
    );
  }
  notes.push(
    `landscape — landmarks: ${landmarkTotal} of ${landmarkLiveTotal} (${(share * 100).toFixed(1)}%), max per shelf ${landmarkMaxPerShelf}`,
  );
  // Warn-only (see LANDMARK_REPEAT_SHARE): reread these, the build does not fail.
  if (landmarkRepeats.length > 0) {
    notes.push(
      `landscape — warning: ${landmarkRepeats.length} landmark(s) share ${LANDMARK_REPEAT_SHARE * 100}%+ of their content words with the row's summary, so the card says the same thing twice — say the fit, requirement or access fact instead: ${landmarkRepeats.join(', ')}`,
    );
  }
}
if (placeholderRegions.length > PLACEHOLDER_REGION_CEILING) {
  errors.push(
    `landscape — ${placeholderRegions.length} rows give access.region as a placeholder ("Provider-supported jurisdictions" or "No eligibility-country list is recorded here…"), over the ${PLACEHOLDER_REGION_CEILING} that predate this rule: write the provider's own words for where the offer applies, or say plainly that it publishes no country list. Rows: ${placeholderRegions.join(', ')}`,
  );
} else if (placeholderRegions.length > 0) {
  notes.push(
    `landscape — warning: ${placeholderRegions.length} row(s) still give a placeholder access.region; replace each from the provider's own words (then lower PLACEHOLDER_REGION_CEILING): ${placeholderRegions.join(', ')}`,
  );
}
notes.push(
  `landscape — logos: ${filesOnDisk.length} files, ${manifest.items?.length ?? 0} exact rows, ${aliasedSlugs.size} reviewed brand aliases, ${seenIds.size - manifestSlugs.size - aliasedSlugs.size} shelf-icon fallbacks`,
);
// ---- a grouped shelf may not grow a silent ungrouped tail ----
{
  const exemptionIds = new Set(Object.keys(trackExemptions));
  const usedExemptions = new Set();
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      const items = sub.items ?? [];
      if (items.length === 0) continue;
      const tracked = items.filter((item) => item.track).length;
      if (tracked / items.length < TRACKED_SHELF_SHARE) continue;
      for (const item of items) {
        if (item.track) continue;
        const id = canonicalIdOf(item);
        if (exemptionIds.has(id)) {
          usedExemptions.add(id);
          const reason = trackExemptions[id]?.reason ?? '';
          if (reason.trim().length < 20) {
            errors.push(
              `track-exemptions: ${id} is exempt with no usable reason — an exemption without one is just an untracked entry with paperwork`,
            );
          }
          // The reason was written about ONE shelf. Until 2026-09-24 the entry
          // named that shelf by its label, which nothing checked: 7 of 95
          // named a label that no longer existed and 1 a shelf the row had
          // left, so a moved row carried a reason about somewhere else. Keyed
          // by shelf key now, and a move makes the maintainer re-read it.
          const recorded = trackExemptions[id]?.shelf;
          if (recorded !== sub.key) {
            errors.push(
              `track-exemptions: ${id} is exempted on '${recorded ?? '(no shelf)'}' but now sits on '${sub.key}' (${shelfFileOf(category.key, sub.key)}) — re-read the reason for its new shelf, then set "shelf": "${sub.key}", or give the row a track`,
            );
          }
          continue;
        }
        errors.push(
          `${shelfFileOf(category.key, sub.key)}: ${id} has no track on a shelf that groups (${tracked}/${items.length} tracked) — classify it, or record why it cannot be classified in data/track-exemptions.json`,
        );
      }
    }
  }
  const shelfKeys = new Set(
    (data.categories ?? []).flatMap((category) => (category.subcategories ?? []).map((sub) => sub.key)),
  );
  for (const id of exemptionIds) {
    const recorded = trackExemptions[id]?.shelf;
    if (!shelfKeys.has(recorded)) {
      errors.push(
        `track-exemptions: ${id} names shelf '${recorded ?? ''}', which is not a shelf key — ${closedSetHint(String(recorded ?? ''), shelfKeys, {source: 'the manifest shelf keys'})}`,
      );
    }
    if (!usedExemptions.has(id)) {
      notes.push(
        `track-exemptions: ${id} is no longer needed — it now carries a track or has left its shelf; drop the entry`,
      );
    }
  }
}

// ---- the intents themselves: every clause known, every value in its set ----
//
// matchesPredicate ignores a clause it does not know, so a misspelt
// `topicAny` made its group claim EVERY row after it; and an empty list, or a
// value outside its vocabulary, made a group match nothing and render an empty
// heading. Neither broke anything visible until a reader looked.
const intentVocab = {
  tracks: TRACKS,
  topics: TOPICS,
  levels: MAP_ONLY_LEVELS,
  costs: COSTS,
};
for (const category of data.categories ?? []) {
  for (const sub of category.subcategories ?? []) {
    for (const group of sub.intents?.groups ?? []) {
      for (const problem of matchProblems(group.match, intentVocab)) {
        errors.push(`${shelfFileOf(category.key, sub.key)}: intents group '${group.key}' ${problem}`);
      }
    }
  }
}

// What the intents matcher sees for a row: the shelf row's own track and
// topics; its cost and level, which a hub row inherits from its page.
function intentItemOf(item) {
  if (item.kind === 'hub') {
    const doc = docByPermalink.get(item.permalink);
    return {
      id: canonicalIdOf(item),
      track: item.track ?? null,
      topics: item.topics ?? null,
      cost: doc?.cost ?? null,
      level: doc?.level ?? null,
    };
  }
  return {
    id: item.id,
    track: item.track ?? null,
    topics: item.topics ?? null,
    cost: item.cost ?? null,
    level: item.level ?? null,
  };
}
// A shelf whose intents are malformed is reported above; running the matcher
// over it would add a second, misleading message per row.
const intentsSound = (sub) =>
  (sub.intents?.groups ?? []).every((group) => matchProblems(group.match, intentVocab).length === 0);

// ---- a track that no group consumes is an undiscoverable row ----
//
// The check above asks whether a row HAS a track. It does not ask whether that
// track ROUTES anywhere, and on 2026-09-12 that gap cost real discoverability:
// ten rows moved onto courses-you-can-finish kept the subject tracks they
// arrived with (`ml-theory`, `llm-internals`, `building-on-models`,
// `prompting`), none of which appears in any group's `match`. All ten landed in
// the shelf's leftovers bucket, including EPFL CS-433 — the README's own worked
// example for the placement rule. Every gate stayed green:
// test-shelf-intents.mjs caps the remainder by SHARE, and 10 of 261 is 4%.
//
// Scoped to shelves that actually group by track. Where a shelf groups by
// `topicsAny` (university-class-materials), `track` is descriptive metadata and
// routes nothing, so demanding it match a group would be inventing a rule the
// data does not use.
//
// Together with the exemption check above the invariant is: every row on a
// grouped shelf is either routed by its track, or has no track and a written
// reason. Neither state is silent.
{
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      const groups = sub.intents?.groups ?? [];
      const consumed = new Set();
      for (const group of groups) {
        for (const track of group.match?.track ?? []) consumed.add(track);
      }
      if (consumed.size === 0) continue;
      for (const item of sub.items ?? []) {
        if (item.status === 'retired' || !item.track) continue;
        const id = canonicalIdOf(item);
        if (!consumed.has(item.track)) {
          errors.push(
            `${shelfFileOf(category.key, sub.key)}: ${id} carries track '${item.track}', which no group on this shelf routes — it renders in the leftovers bucket where nobody looks. Give it one of: ${[...consumed].sort().join(', ')}`,
          );
          continue;
        }
        // The track IS named, but a group can ask more than the track since
        // 2026-09-24 — a cost, a first-N-topics clause — and the page groups
        // by the whole predicate. Judged by the page's own matcher, so this
        // check and the shelf page cannot disagree.
        if (!intentsSound(sub)) continue;
        const intentItem = intentItemOf(item);
        if (intentKeyFor(intentItem, sub.intents) !== null) continue;
        const naming = (sub.intents.groups ?? [])
          .filter((group) => (group.match?.track ?? []).includes(item.track))
          .map((group) => group.key);
        errors.push(
          `${shelfFileOf(category.key, sub.key)}: ${id} carries track '${item.track}', which ${naming.map((key) => `'${key}'`).join(' and ')} route${naming.length === 1 ? 's' : ''}, but no group's other clauses hold for it (cost '${intentItem.cost ?? 'none'}', level '${intentItem.level ?? 'none'}', topics ${JSON.stringify(intentItem.topics ?? [])}) — it renders in the leftovers bucket. Widen a group, add one for it, or correct the row`,
        );
      }
    }
  }
}

// ROUTE STARTS NAME A LIVE ROW ON THEIR OWN SHELF — checked here, before the
// build. scripts/test-shelf-intents.mjs has always checked it, but only
// against the built shelf modules, so a move, merge or removal that stranded
// a start passed landscape:generate, this validator and a nine-minute build
// and failed afterwards. It happened on 2026-09-18: merging mem0 onto the
// agent-memory shelf left agent-application-frameworks' "memory and outputs"
// group starting at a row that was no longer there. The post-build test still
// owns the finer rule (the start lands in its own group); this half needs no
// build, so it runs where the edit is made.
{
  const shelfOfId = new Map();
  // A row the catalogue has WITHDRAWN (lifecycle 'retired') is still on its
  // shelf file, but it leaves /learning, the counts and the recommendations —
  // so it cannot be where a route starts. Kept in its own index rather than
  // just dropped from shelfOfId: without it the message below falls through
  // to "no live row has that id — was it renamed?" about a row sitting three
  // lines above in the same file.
  const withdrawnOnShelf = new Map();
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.status === 'retired') continue;
        const where = shelfFileOf(category.key, sub.key);
        if (item.lifecycle === 'retired') {
          withdrawnOnShelf.set(canonicalIdOf(item), {shelf: where, replacedBy: item.replacedBy ?? null});
          continue;
        }
        shelfOfId.set(canonicalIdOf(item), where);
      }
    }
  }
  for (const category of data.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      const here = shelfFileOf(category.key, sub.key);
      const rowsHere = new Map(
        (sub.items ?? [])
          .filter((item) => item.status !== 'retired')
          .map((item) => [canonicalIdOf(item), item]),
      );
      if (sub.overview !== undefined) {
        if (!Array.isArray(sub.overview) || sub.overview.length > 20 || sub.overview.some((id) => typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) {
          errors.push(`${here}: overview must be an ordered array of at most twenty row ids`);
        } else {
          if (new Set(sub.overview).size !== sub.overview.length) errors.push(`${here}: overview ids must be unique`);
          for (const id of sub.overview) {
            if (shelfOfId.get(id) !== here) errors.push(`${here}: overview '${id}' must be a live row on this shelf`);
          }
        }
      }
      for (const group of sub.intents?.groups ?? []) {
        for (const start of group.starts ?? []) {
          if (shelfOfId.get(start) === here) {
            // The finer half, which only the post-build test used to check: a
            // start opens ITS group, so the group's own predicate must place
            // it there. Same matcher as the page (plugins/lib/intent-match.js).
            if (intentsSound(sub)) {
              const actual = intentKeyFor(intentItemOf(rowsHere.get(start)), sub.intents);
              if (actual !== group.key) {
                errors.push(
                  `${here}: intents group '${group.key}' starts at '${start}', but the predicates place that row in '${actual ?? sub.intents.restLabel}' — a start opens its own group`,
                );
              }
            }
            continue;
          }
          const withdrawn = withdrawnOnShelf.get(start);
          const elsewhere = shelfOfId.get(start);
          const retired = retiredNote(start);
          const why = withdrawn
            ? `it is lifecycle 'retired'${withdrawn.replacedBy ? ` and names ${withdrawn.replacedBy} as its successor` : ''} — a route cannot start at a row the catalogue has withdrawn; start the group at a live row`
            : elsewhere
              ? `it now lives on ${elsewhere} — move the start there or pick another row from this shelf`
              : retired
                ? `${retired} — pick a live row from this shelf`
                : 'no live row has that id — was it renamed? `npm run landscape:find -- ' + start + '`';
          errors.push(`${here}: intents group '${group.key}' starts at '${start}', which is not a live row on this shelf: ${why}`);
        }
      }
    }
  }
}

for (const note of notes) {
  console.log(note);
}
if (errors.length > 0) {
  console.error(`Landscape validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}
console.log(
  'Landscape validation passed: schema, bidirectional completeness, domain identity, dispositions, and logo manifest sync.',
);
