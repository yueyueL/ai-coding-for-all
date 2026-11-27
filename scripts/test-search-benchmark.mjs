import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';

const require = createRequire(import.meta.url);
const lunr = require('lunr');
const {buildIndex} = require(
  '@easyops-cn/docusaurus-search-local/dist/server/server/utils/buildIndex.js',
);
const {
  SEMANTIC_SEARCH_ALIASES,
  SYNTHETIC_SEARCH_PAGES,
  ROW_SEARCH_NAMES,
  indexedTitle,
} = require('../plugins/scalable-search.js');
const SEARCH_MATCH_LIMIT = 100;
const FUZZY_MATCHING_DISTANCE = 1;
const TITLE_PARTITION = 0;
const RELAXED_QUERY_MAX_TOKENS = 6;
const RELAXED_RESULTS_PER_TOKEN = 20;
const RELAXED_ADDITIONAL_PAGE_LIMIT = 10;
const RECIPROCAL_RANK_FUSION_K = 20;
const STRICT_QUERY_RRF_WEIGHT = 2;
const BARE_IDENTITY_MAX_TOKENS = 2;
const TITLE_COVERAGE_WEIGHT = 0.6;
const CATALOG_NAME_QUALIFIERS = new Set([
  'ai', 'app', 'apps', 'application', 'applications', 'bot', 'bots',
  'chatbot', 'chatbots',
  'api', 'apis', 'model', 'models',
  'platform', 'platforms', 'assistant', 'assistants', 'service', 'services',
  'site', 'software', 'tool', 'tools', 'website',
]);
const RELAXED_QUERY_STOP_WORDS = new Set([
  'a',
  'after',
  'an',
  'and',
  'anything',
  'are',
  'as',
  'at',
  'available',
  'avoid',
  'be',
  'before',
  'begin',
  'by',
  'can',
  'choose',
  'completing',
  'details',
  'do',
  'does',
  'entirely',
  'find',
  'follow',
  'for',
  'from',
  'get',
  'give',
  'happened',
  'help',
  'how',
  'i',
  'in',
  'into',
  'inside',
  'install',
  'is',
  'it',
  'just',
  'legally',
  'me',
  'my',
  'need',
  'of',
  'often',
  'on',
  'or',
  'put',
  'saved',
  'should',
  'simple',
  'start',
  'take',
  'that',
  'the',
  'this',
  'today',
  'to',
  'use',
  'using',
  'want',
  'what',
  'when',
  'where',
  'which',
  'who',
  'with',
  'without',
  'works',
  'written',
]);
const INDEX_OPTIONS = Object.freeze({
  language: ['en'],
  removeDefaultStopWordFilter: [],
  removeDefaultStemmer: false,
});
// Keep "50 fixed queries" meaningful: changing an expected route or replacing
// a hard query requires an explicit reviewed benchmark migration. On
// 2026-08-11, the payment-card navigation axis and its dedicated page were
// deliberately retired. The affected queries were independently reviewed and
// rewritten around durable cost, quota, eligibility, and signup intent; the
// replacement corpora and reduced semantic map are pinned below. The search
// algorithm itself did not change. Reviewed again 2026-08-29 after the
// Communities pages moved from Resources to their already-declared canonical
// Opportunities pillar: only expected route prefixes and the owning route of
// She Code Africa's existing aliases changed; the independent queries,
// thresholds, alias vocabulary, and search algorithm remain frozen.
const FIXED_BENCHMARK_SHA256 =
  '346c27f0bded731158093711b59532d91eeb16191376370d82e5ea5411fd3b73';
const FIXED_DEVELOPMENT_SHA256 =
  '27536c96237e1921decec9b99dec13c021a2e2fd417da17c30e8521ddb81c974';
const FIXED_BLIND_HOLDOUT_SHA256 =
  '472791610fc5968e4f1da338035727ae670b584d5e58ba505379e57cf5f6b394';
const FIXED_BLIND2_HOLDOUT_SHA256 =
  '9b0d5c0bee9da96df4f3d18bd3cbe6e8a44821b1b59a6567b494b00f7ed5a5db';
// Blind3, frozen 2026-08-01. The holdout Blind2's own rationale said was still
// required: authored by three reviewers who never opened the alias map, AFTER
// that map was changed, so it is genuine post-freeze acceptance evidence.
// Target predeclared before the first run. Never tune an alias against it.
const FIXED_BLIND3_HOLDOUT_SHA256 =
  '699af191ea17250343b045b42a6f4070e4116ee52e9b43aa74f102a1f10362ce';
const FIXED_BLIND4_HOLDOUT_SHA256 =
  '0c8b0fabc641e2d9bdeeac99e90f1ef185054f8b130e59ce5b731b370466985b';
// Replaced 2026-08-01, with Blind3 as the required evidence: 8 pages that had
// NO aliases at all gained them (including both navigators, which the search
// index did not contain), and 5 over-long phrases were cut to concept words.
// Updated 2026-08-19: seven /made-by routes added to SYNTHETIC_SEARCH_PAGES
// with empty alias lists so the pages are findable by their authored titles.
// Updated again 2026-08-20: the aws synthetic title was renamed to 'Amazon and
// AWS — everything on this site' to match the registry entity name (its cluster
// includes the Amazon Science Nova AI Challenge). Title-only; still no aliases.
// Updated 2026-08-20: eleven more /made-by organisation routes added to
// SYNTHETIC_SEARCH_PAGES with empty alias lists. No ranking aliases were
// added; the frozen corpora are unchanged.
// Updated 2026-09-07, two structural changes and neither of them tuning:
//   - /made-by/mongodb REMOVED. It named a route that does not exist:
//     data/entities.json holds 16 organisations and mongodb is not one of
//     them, and build/made-by/ has 16 files and no mongodb.html. Searching
//     "mongodb" was being offered a result that 404s. Nothing checked that a
//     synthetic route resolves to a built page; something does now.
//   - /learning ADDED, the new third map. Unlike /landscape and /people it
//     has no catalogue or people rows pointing at it, so without a synthetic
//     document the only route to it is the navbar. Three concept-word
//     aliases, all within the one-to-four rule.
// Measured before and after on this build: fixed benchmark 49/50 top five and
// 50/50 top ten, development paraphrases 35/35 and 35/35 — identical. The
// frozen corpora contain no /learning expectation and could not, so these
// aliases cannot have moved them.
//
// 2026-09-07, second change:
//   - /people ADDED. The note beside /learning claimed "/landscape and
//     /people already reach readers through the catalogue and people rows".
//     That was reasoning, and measurement disagreed with half of it: those
//     derived rows are one document per ENTRY (/people?q=<name>), so they
//     match a person's NAME and nothing else. "people", "who to follow" and
//     "creators to follow" each returned the People map nowhere in the
//     results. /landscape really is reachable that way — readers arrive by
//     typing a tool's name — but /people was not reachable as a page at all.
//     Three concept-word aliases, within the one-to-four rule.
// This is a page that was ABSENT, not an alias that was tuned, and the
// difference is checkable: the whole benchmark output — all six corpora,
// every ranking line — is byte-for-byte identical with and without the
// registration. The only line that changed was this gate's own complaint.
//
// 2026-09-29: the 20 /explore pages ADDED — the field overview ('Explore the
// field'), the security board and one guide per area ('<area label> — area
// guide'). Generated routes, like /made-by, so the docs index never saw them:
// searching "RAG" or "security board" offered no /explore page at all. Title
// only, each exactly the built page's own title (scripts/validate-build.mjs
// compares them), and NO aliases: nothing here was written against a query.
// Measured before and after on the same build inputs: every corpus's top-five
// and top-ten totals are identical (fixed 50/50 and 50/50, development 35/35
// and 35/35, Blind1 26 and 30/35, Blind2 19 and 19/30, Blind3 26 and 31/42,
// Blind4 19 and 19/30, and both ablations). Unlike the /people and /learning
// registrations the full output is not byte-identical: 20 more title
// documents shift lunr's term statistics, and four single ranks moved by one
// place without crossing a five or ten boundary (Blind1 "which coding
// assistant can I open on the web…" 8 -> 7; Blind1 "security utilities to
// inspect dependencies…" 2 -> 3; Blind4 "Before AI edits my files…" 1 -> 2;
// ablation "what learn after guided path" 50 -> 53, unfound either way). No
// /explore page is among the results that moved them. In the browser:
// "security board" finds the board first, "RAG" finds the RAG guide fourth,
// "AI agents" the agents guide twelfth and "MCP" the MCP guide 29th, behind
// the products named "… MCP"; the full area names ("MCP tool integration",
// "RAG retrieval") find their guides first.
//
// 2026-09-29, second change: ALIASES on 10 of those pages, all of one kind —
// another name the area goes by that its guide's title does not carry: an
// expansion (Model Context Protocol, large language models, AI-assisted
// coding, agentic AI, context engineering), an abbreviation (ML, a11y,
// DevOps) or the usual other word (fine-tuning, screen reader, voice coding).
// Each is one to four concept words, none copies or nearly copies a corpus
// query (validateAliasIndependence), and none was written against a query in
// any frozen corpus. The verification of /explore found that an area's own
// names did not find its guide: "Model Context Protocol", "ML" and "screen
// reader" returned no /explore page at all. Eight first-draft aliases were
// dropped again, measured in the navbar dropdown (whose ranking is the
// upstream theme's lunr order): each alias lengthens the title a search
// scores, and "RAG" fell from 3rd to 7th, "SQL" from 5th to 7th and "web
// development" from 1st to 2nd until they went.
// Evidence: all six frozen corpora and both ablations — every ranking line —
// are byte-for-byte identical before and after (the full output diffed; the
// only differing lines were this gate's own complaints about the two hashes).
// The exact-name promotion added the same day is AREA_GUIDE_NAMES, below.
//
// 2026-10-17: /closing-soon and /new ADDED (plugins/time-pages.js) — every
// dated window on the map soonest first, and what the catalogue added lately.
// Generated routes, like /made-by and /explore, so no docs page indexes them
// and searching "closing soon" offered neither. Title only, each exactly the
// built page's own title ('Closing soon', 'Recently added'), and NO aliases.
// Measured on one build with and without the two title documents (the
// build's search-index.json, and a copy with those two removed from the
// title partition, which the benchmark rebuilds from its documents): the
// whole output — all six corpora and the alias ablations, every ranking
// line — is byte-for-byte identical (fixed 50/50 and 50/50, development 35/35 and
// 35/35, Blind1 26 and 30/35, Blind2 19 and 19/30, Blind3 26 and 31/42,
// Blind4 19 and 19/30), and the only other line either run printed was this
// gate's own complaint about the hash.
//
// 2026-10-17, second change: three TITLES follow their pages' renames, the
// voice pass's "one name for each thing" — /made-by 'Organisations this site
// describes' -> 'Companies & organizations' (the page's title and the
// footer's), /people 'People landscape' -> 'People map', and /learning 'The
// learning landscape — what can I learn from?' -> 'The Learning map — what
// can I learn from?'. No route added or removed, and no alias touched.
// Measured on two builds of the same tree, before and after the three
// titles: the whole output — all six corpora and the alias ablations, every
// ranking line — is byte-for-byte identical (fixed 50/50 and 50/50,
// development 35/35 and 35/35, Blind1 26 and 30/35, Blind2 19 and 19/30,
// Blind3 26 and 31/42, Blind4 19 and 19/30), and the only differing line was
// this gate's own complaint about the hash.
//
// CHANGED 2026-11-01 (words and aliases): the map MOVED, unchanged, from
// plugins/scalable-search.js to data/search-aliases.json, grouped there with
// each group's reasons (the code comments above its entries) as a `note`. The
// plugin reads it into the same two exports in the same order and shapes, so
// this hash, which is of their content and never of a source file, is the
// same value: no alias, title or route moved, and the notes are outside it.
// Measured on one tree: the build's search-index.json and transport files are
// byte-identical before and after, and this benchmark's whole output is too.
//
// CHANGED 2026-11-11, WITHDRAWN 2026-11-12 (aliases, other languages). A
// group at the end of data/search-aliases.json (通义千问 and 千问 on the Qwen
// Code guide, "becas" on the scholarships overview, "docentes" and
// "profesores" on teach-with-this-site), and on 2026-11-12 a first `rows`
// group (通义千问 and 千问 on the Qwen row, 通义灵码 on Qoder CN). Evidence,
// in order:
//   - scripts/fixtures/search-aliases-holdout-2026-11-11.json, 14 cases
//     written by the alias author (not independent): ONE-SHOT 5/14 against a
//     predeclared 9/14, missed. A review on 2026-11-12 objected to the hash
//     being replaced on that result, rightly.
//   - scripts/fixtures/search-aliases-holdout-2026-11-12.json, 18 cases
//     written blind by a session that never saw the aliases, target 12/18
//     declared in the commit before any run (eaf622d7), with the rule that a
//     miss takes both groups out. ONE-SHOT on the served build of 6f6fdc55:
//     10/18, missed. The cases the groups reached (docentes, becas, 通义千问
//     ×2, 通义灵码) passed; the misses were words no group covered.
// So both groups are out, and this hash is again the 59951c58 value: the
// map is byte-for-byte what it was before 2026-11-11 in every hashed field
// (only the file's comment, which is not hashed, now also describes `rows`).
// The withdrawn groups are kept for the owner's decision in
// audits/evidence/2026-11-11-whole-site/build/search/round-1/.
// The `rows` part itself stays (plugins/scalable-search.js reads and checks
// it; this digest includes it only when it is non-empty, so an empty one
// leaves the digest as it was).
//
// CHANGED 2026-11-28 (aliases, from a first-visit review of the live site,
// ux-2). Plain queries reached paid tools or machine-learning courses before
// the guides that answer them: "learn python" led with three machine-learning
// courses and never returned a beginner Python course, and "free coding
// agent" put Claude Code (Paid) third and the Coding agents guide outside
// the first 200. Added "learn python", "learn to program" and "first
// programming course" to /docs/learn/courses/coding-foundations (a new group
// at the end of `docs`), and "free coding agent" and "free AI coding agent"
// to /docs/tools/terminal-agents's existing line (a route is listed once).
// Each is one to four concept words checked against its page, and none
// copies a corpus query (validateAliasIndependence).
// Evidence: this benchmark's whole output, run with --simulate on one built
// index (2026-11-27) before and after, differs in one ranking line besides
// this gate's complaints: the non-gating Blind2 query "Let me try one AI
// coding task before I sign up for a course" moved from 15th to 16th of 23,
// outside the top ten either way. The fixed benchmark (49/50, 50/50), the
// development paraphrases (35/35, 35/35), Blind1, Blind3, Blind4 and both
// ablations are byte-for-byte identical. On the same index, simulated: "free
// coding agent" and "free AI coding agent" put the Coding agents guide 1st
// (absent before); "learn to program" puts Coding foundations 6th and "learn
// python" 8th (both absent before). These review queries are development
// data, not a holdout, and no new blind holdout has been run: the owner
// decides whether that is required before merging. To withdraw, delete the
// group and the two phrases and restore 'd8b5518d…de1167'.
const FIXED_SEMANTIC_MAP_SHA256 =
  '03a37f6b892b855b3b48dd799c8680d22e92c33f5f91f164f9fb11ece555ce83';
const FIXED_RELAXED_SEARCH_ALGORITHM_SHA256 =
  // Reviewed migration, 2026-09-07: exact catalogue names may outrank fuzzy
  // prose only when every extra query word is a bounded entity qualifier (for
  // example, `grok bot`). Literal multi-token intent and all frozen corpora
  // stay intact.
  //
  // Reviewed migration, 2026-09-10 — two defects, both ours, both fixed.
  //
  // THE REVIEW. (1) The fusion loop discarded every catalogue entry a relaxed
  // token matched unless the token was the entry's exact name. Every page this
  // site WRITES is in English, so a non-Latin token can only ever be matched by
  // a catalogue entry — the guard removed the only documents that could have
  // matched. `编程 智能体` returned ZERO while `编程` and `智能体` each returned
  // 2. The guard now exempts a token with letters and no Latin script; it still
  // applies in full to every Latin token, which is the flooding case it was
  // written for. (2) Both fold sites called `.normalize('NFKD')` and stripped
  // `\p{Mark}`. NFKD decomposes a Hangul syllable into Jamo and separates Kana
  // voiced marks, and no indexed document is stored that way, so `AI 코딩`
  // returned 6 English rows. Worse, stripping `\p{Mark}` treats the Japanese
  // voiced sound marks as accents: `コード` (code) folded to `コート` (coat).
  // `foldForMatching` now decomposes, strips only the Combining Diacritical
  // Marks block, and recomposes with NFC.
  //
  // THE EVIDENCE THAT ENGLISH IS UNTOUCHED. The whole benchmark output — all
  // six frozen corpora, all 222 queries, every ranking line — is byte-for-byte
  // identical before and after, the same standard the semantic-map migration
  // above held itself to. Verified by diffing two full runs; the only differing
  // line was this gate's own complaint.
  //
  // THE NEW BLIND HOLDOUT. scripts/fixtures/search-multilingual-holdout.json,
  // 28 cases across Han, Kana, Hangul, Arabic, Cyrillic and accented Latin,
  // authored after the fixes were frozen and before any of them was run,
  // expectations derived from the datasets rather than from result pages,
  // target 22/28 declared in the file before the first run. One-shot result:
  // 28/28 top ten, 27/28 top one. Run it with
  // `node scripts/test-search-multilingual.mjs <baseUrl>` against a served
  // build. The 28-query corpus in the session scratchpad is DEVELOPMENT data —
  // the fixes were iterated against it three times — and is disjoint from this.
  //
  // Reviewed migration, 2026-09-13 — title-aware ranking. The defect was
  // ORDERING, not recall.
  //
  // THE REVIEW. Ranking fused a strict-phrase pass with a per-token pass, and
  // neither could tell a word in a page's TITLE from the same word repeated in
  // its body. An exact-name boost existed but `isExactLandscapeName` covers
  // only catalogue entries, so no document page could ever earn one. Measured
  // against a served build: "evaluate coding agents" and "how do I evaluate a
  // coding agent" both put "Retrieval and grounded generation: learn RAG
  // without the magic" first, on six occurrences of "agent" and five of
  // "evaluation"; "how do I use coding agents safely" ranked "Understanding
  // coding agents" above the page titled "Use coding agents safely"; and
  // "Codex" put OpenAI Codex Ambassadors and OpenAI Codex for Students above
  // OpenAI Codex CLI.
  //
  // THE CHANGE, three parts. (1) `titleCoverage` — the share of the query's
  // SIGNIFICANT tokens a page's own title carries — lifts the fused score
  // multiplicatively (TITLE_COVERAGE_WEIGHT 0.6) rather than jumping a page to
  // the front, so a decisively better match still wins and a generic title
  // holding one query word cannot leap over it. (2) `identityTier` answers a
  // bare name (<= 2 tokens) with the thing itself before a programme about it:
  // /docs/opportunities/ sorts after other destinations when both carry the
  // whole name. This is query relevance, not a quality ranking — the
  // opportunities stay in the results, immediately below, and nothing is
  // product-specific. (3) One-token queries never entered the fusion at all
  // (`tokens.length < 2` returns the index order), so `rankIdentityFirst`
  // applies the same tier to that path; it is the only place a one-word
  // product name can be ranked.
  //
  // SIGNIFICANT tokens, and why. Latin tokens under three characters and
  // non-Latin under two earn no title credit. Without that floor "AI" — two
  // characters, and in a great many titles here — credited every English
  // "AI ..." page and knocked the Kana match for "AI エージェント" from first to
  // fourth. The locked-in multilingual regression set caught it, which is what
  // it is for.
  //
  // THE EVIDENCE. Gating fixed benchmark 50/50 top five and 50/50 top ten,
  // IMPROVED from 49/50 top five; development paraphrases 35/35 and 35/35,
  // unchanged; multilingual holdout 28/28 top ten and 28/28 top one, improved
  // from 27/28, with all five locked-in fixes intact. No expected destination
  // in any fixture was edited. The four post-hoc regression queries are
  // recorded in audits/2026-09-13-search-relevance-diagnosis.md and are
  // explicitly NOT a blind holdout — they were written after observing the
  // defect. Protected identity cases re-measured in a browser and unchanged:
  // Claude Code, Cursor, MCP Inspector, Andrej Karpathy, Simon Willison, AI
  // code review, free Python course; and Claude, Gemini and GitHub Copilot
  // each now lead with the product rather than a programme.
  //
  // A BUG THIS INTRODUCED AND THE CONTROLS CAUGHT. The first version divided
  // hits by `tokens.length` unguarded, and `validateFusionControls` calls
  // `rankFusedPages` with no tokens — 0/0 is NaN, the comparator returned NaN
  // and the sort went arbitrary. Coverage is computed through
  // `titleCoverageFor`, which returns 0 when there is nothing significant to
  // divide by.
  //
  // THE REPLICA. Before this migration the benchmark ranked URLs only and had
  // no titles, so a title signal could not have been measured here at all.
  // `pageTitlesFromResults` reads the same canonical document production reads
  // and threads a url -> title map into `rankFusedPages`. The replica was not
  // worked around.
  //
  // Reviewed migration, 2026-09-14 — a bare acronym is a QUESTION, not a name.
  //
  // THE REVIEW. `identityTier` above assumes a one-word query is somebody's
  // name, which is right for "Cursor" and wrong for "MCP". Measured against the
  // built index: "MCP" returned twelve products in a row — Playwright MCP, MCP
  // Inspector, MCP Conformance, MCP-Universe, Chrome DevTools MCP — and put
  // /docs/tools/mcp-servers, the page that opens by saying what an MCP server
  // is, at rank 14 of 69. "what is MCP" was identical, because the stop-word
  // list reduces it to the same single token. The same shape held for "agents"
  // (five products merely ending in "Agent"; the explainer at 9), "LLM" (the
  // explainer at 62 of 87), "evals" (29 of 57) and "RAG" (4 of 68).
  //
  // THE CHANGE. `CONCEPT_DESTINATIONS`, eight hand-written rows mapping a bare
  // token to the page on this site that explains it, applied ONLY on the
  // one-token path and ONLY when the query has exactly one significant token.
  // It can promote a page the index already returned and can do nothing else:
  // it never adds a result, never removes one, and moves exactly one row. Two
  // tokens never reach it, so "Playwright MCP" and "MCP servers" are outside
  // it by construction. There is no weight in it to tune; a number appearing
  // in this map would mean the answer should have been a better index instead.
  //
  // THE EVIDENCE. All six frozen corpora — 222 queries, every ranking line —
  // byte-for-byte identical before and after; the only differing line was this
  // gate's own complaint about the hash. None of those corpora asks a bare
  // acronym, which is why the defect survived them and why the concept queries
  // are recorded in audits/2026-09-14-concept-search.md as DEVELOPMENT data
  // rather than being smuggled in as a holdout. Negative controls re-measured
  // and identical to three places: Playwright MCP, MCP Inspector, MCP servers,
  // agent skills, LLM CLI, Cursor, Codex, Claude Code.
  //
  // WHAT KEEPS IT HONEST. `validateFrozenSearchArchitecture` refuses to pass if
  // the replica below disagrees with production, and refuses to pass if any
  // route in the map has stopped being a page. That second check is the one
  // that matters over time: a renamed destination would not fail, it would
  // quietly stop promoting, and the map would still look like it worked.
  //
  // Reviewed migration, 2026-09-29 — an area's name reaches its area guide.
  //
  // THE REVIEW. The 18 /explore area guides are registered as "<area> — area
  // guide", and the verification of /explore found that typing an area's
  // name did not reach them. Measured on the served build (/search, every
  // result): "MCP" put the MCP guide 29th of 72, behind products named
  // "… MCP"; "AI agents" 12th; "machine learning" 24th; "Evaluation" 12th;
  // "Coding with AI" 8th; "accessibility" 36th; "agents" 62nd; "evals" 54th.
  //
  // THE CHANGE. `AREA_GUIDE_NAMES`: each area's label, and the short name or
  // abbreviation it goes by (MCP, Model Context Protocol, ML, RAG, Evaluation,
  // Evals, Agents, AI safety, Model customization, AI-assisted coding,
  // Accessibility), with its guide; and the security board by its name. The
  // same fences as CONCEPT_DESTINATIONS: it fires only when the WHOLE query,
  // read by relaxedQueryTokens, is one of those names read the same way (one
  // more word and nothing moves); it only promotes a page the index already
  // returned; it moves one row; and a concept destination keeps first place,
  // so a bare acronym gets its explainer, then its area's guide. On the
  // one-token path the concept tier becomes -2 and the guide -1 (the same
  // order as before for every query without a guide); on the fused path the
  // guide moves to the top of the ranked pages. No weight, nothing learned.
  //
  // THE EVIDENCE. All six frozen corpora and both ablations — every ranking
  // line — byte-for-byte identical before and after (the full output diffed;
  // the only differing lines were this gate's complaints about the hashes).
  // No frozen query is an area's bare name, so, as on 2026-09-14, the area
  // queries are development data, not a holdout. After, on the served build:
  // "AI agents", "machine learning", "Evaluation", "Coding with AI", "AI
  // coding", "ML", "Model Context Protocol", "accessibility", "prompt
  // engineering" and "security board" put their guide or the board 1st;
  // "MCP", "RAG", "agents" and "evals" 2nd, under their explainer. No area
  // query lost a place, on /search or in the navbar dropdown. Negative
  // controls, top three on the served build before and after, identical:
  // Playwright MCP, MCP Inspector, MCP servers, agent skills, LLM CLI, Cursor,
  // Codex, Claude Code, AI agents for data, machine learning course, RAG
  // tutorial, evaluation harness. The replica's own controls are in
  // validateFusionControls (a third word moves nothing; a bare acronym keeps
  // its explainer first).
  //
  // WHAT KEEPS IT HONEST. validateFrozenSearchArchitecture refuses a replica
  // that disagrees with production, a route that is not a registered /explore
  // page, and a registered guide whose title names its area in a way the map
  // does not — a renamed area fails here instead of quietly not promoting.
  //
  // Reviewed migration, 2026-10-19 — exact catalogue names and queries must
  // use the SAME normalizer. Fresh independent development journeys found
  // that an exact offer with "for" in its name lost to a different offer:
  // query tokens dropped the stopword, while stored-name tokens retained it.
  // searchNameTokens now owns both sides' fold, stopword, short-token and
  // deduplication rules. Only queries receive the six-token cost cap; applying
  // it to a long stored name would falsely promote its short prefix. Existing
  // bounded qualifiers, match fences, weights and vocabulary are unchanged.
  // The replica uses the same helper and has confusing-offer, unrelated-extra
  // and long-prefix negative controls. Frozen fixture bytes remain unchanged.
  // Fresh acceptance was split before diagnostics and remains sealed until
  // implementation freeze; its provenance and results belong in the phase audit.
  // Reviewed migration, 2026-10-28: relaxed Latin queries previously dropped
  // every directory record, including names corroborated by several query
  // terms. Admit a name only with at least two significant title terms and
  // all but at most one significant query term. Existing exact identity,
  // non-Latin recovery, ranking weights and ten-additional-page bound remain.
  // Mirrors production's helper; synthetic controls fence generic one-term
  // names, two-term coincidences in a larger question, and AI-only credit.
  // No aliases, existing corpora, expectations or thresholds were changed.
  //
  // Reviewed migration, 2026-11-28 — an audience word in CONCEPT_DESTINATIONS.
  // A first-visit review found that "student", one of the homepage's own
  // example searches, opened on single-provider offers (Cloudflare for
  // Students, v0, Morph…) and put the guide "What can student status
  // unlock?" 65th of 166 on the served site: identityTier places every
  // /docs/opportunities/ page, the guide included, below catalogue cards
  // whose names carry the word. Two rows, 'student' and 'students' ->
  // /docs/opportunities/students, under the same four fences (fence 4 now
  // admits a word for who is asking, when its page is the guide written for
  // that reader). Two words never reach the map, so "student offers" is
  // unchanged (the guide 5th). Evidence: the whole benchmark output, run with
  // --simulate on one built index before and after, is byte-for-byte
  // identical apart from the alias change recorded beside
  // FIXED_SEMANTIC_MAP_SHA256 (no corpus asks a bare audience word). On that
  // index "student" and "students" now put the guide 1st. New controls: the
  // replica's audience-row order in validateFusionControls, and a check on
  // the built index beside the Grok checks.
  '4440e488d764355189b5d69ccfa21b15c250482342fb2e985e9ff13dd0ad35e6';

const projectRoot = process.cwd();
const searchPageFile = path.join(
  projectRoot,
  'src/theme/SearchPage/index.tsx',
);
const fixtureFile = path.join(
  projectRoot,
  'scripts/fixtures/search-benchmark.json',
);
const simulateOnly = process.argv.includes('--simulate');
const explicitIndexFile = process.argv
  .slice(2)
  .find((argument) => !argument.startsWith('--'));
const indexFile = path.resolve(
  projectRoot,
  explicitIndexFile ?? 'build/search-index.json',
);

function fail(message) {
  console.error(`Search benchmark fixture: ${message}`);
  process.exitCode = 1;
}

function validateFrozenSearchArchitecture() {
  const mapDigest = createHash('sha256')
    .update(
      JSON.stringify({
        aliases: Object.entries(SEMANTIC_SEARCH_ALIASES),
        synthetic: SYNTHETIC_SEARCH_PAGES,
        // Since 2026-11-12. Absent while there were none, so the digest of
        // the map before rows existed is unchanged by their arrival alone.
        ...(Object.keys(ROW_SEARCH_NAMES).length > 0 ? {rows: Object.entries(ROW_SEARCH_NAMES)} : {}),
      }),
    )
    .digest('hex');
  if (mapDigest !== FIXED_SEMANTIC_MAP_SHA256) {
    fail(
      'the frozen semantic concept map (data/search-aliases.json: its routes, titles and aliases) changed; require a new blind holdout before accepting a replacement hash',
    );
  }

  const searchPageSource = fs.readFileSync(searchPageFile, 'utf8');
  const algorithm = searchPageSource.match(
    /\/\* RELAXED_SEARCH_ALGORITHM_START \*\/([\s\S]*?)\/\* RELAXED_SEARCH_ALGORITHM_END \*\//,
  )?.[1];
  if (!algorithm) {
    fail('SearchPage relaxed-search algorithm markers are missing');
    return;
  }
  const algorithmDigest = createHash('sha256')
    .update(algorithm)
    .digest('hex');
  if (algorithmDigest !== FIXED_RELAXED_SEARCH_ALGORITHM_SHA256) {
    fail(
      'the frozen relaxed-search algorithm changed; require an explicit algorithm review and new blind holdout',
    );
  }
  for (const [name, value] of [
    ['RELAXED_QUERY_MAX_TOKENS', RELAXED_QUERY_MAX_TOKENS],
    ['RELAXED_RESULTS_PER_TOKEN', RELAXED_RESULTS_PER_TOKEN],
    ['RELAXED_ADDITIONAL_PAGE_LIMIT', RELAXED_ADDITIONAL_PAGE_LIMIT],
    ['RECIPROCAL_RANK_FUSION_K', RECIPROCAL_RANK_FUSION_K],
    ['STRICT_QUERY_RRF_WEIGHT', STRICT_QUERY_RRF_WEIGHT],
    ['BARE_IDENTITY_MAX_TOKENS', BARE_IDENTITY_MAX_TOKENS],
    ['TITLE_COVERAGE_WEIGHT', TITLE_COVERAGE_WEIGHT],
  ]) {
    if (!algorithm.includes(`const ${name} = ${value};`)) {
      fail(`production and benchmark disagree on ${name}`);
    }
  }
  const productionStopWords =
    algorithm
      .match(
        /const RELAXED_QUERY_STOP_WORDS = new Set\(\[([\s\S]*?)\]\);/,
      )?.[1]
      .match(/'([^']+)'/g)
      ?.map((token) => token.slice(1, -1)) ?? [];
  if (
    JSON.stringify(productionStopWords) !==
    JSON.stringify([...RELAXED_QUERY_STOP_WORDS])
  ) {
    fail('production and benchmark disagree on relaxed-query stop words');
  }

  // The concept map, held to the same two rules as everything else pinned
  // here: the replica above must match production exactly, and every route in
  // it must still be a page. The second half is the one that matters over
  // time — a promoted route that has been renamed does not fail loudly, it
  // just silently stops promoting, and the map would look like it was working.
  const productionConcepts =
    algorithm
      .match(/const CONCEPT_DESTINATIONS = new Map<string, string>\(\[([\s\S]*?)\]\);/)?.[1]
      .match(/\['([^']+)', '([^']+)'\]/g)
      ?.map((pair) => pair.match(/\['([^']+)', '([^']+)'\]/).slice(1, 3)) ?? [];
  if (
    JSON.stringify(productionConcepts) !==
    JSON.stringify([...CONCEPT_DESTINATIONS].map(([k, v]) => [k, v]))
  ) {
    fail('production and benchmark disagree on the concept destination map');
  }
  for (const [token, route] of CONCEPT_DESTINATIONS) {
    const base = path.join(projectRoot, route.replace(/^\/docs\//, 'docs/'));
    if (!fs.existsSync(`${base}.md`) && !fs.existsSync(path.join(base, 'index.md'))) {
      fail(
        `concept destination '${token}' points at ${route}, which is not a page — ` +
          'a renamed route makes the map quietly stop working',
      );
    }
  }

  // The area-name map, held to the same rules: production and replica agree;
  // every route is a registered /explore page (validate-build checks that
  // each registered route is built, under exactly its registered title); and
  // every area guide and the security board is named in it by the name its
  // registered title gives — so renaming an area without this map fails here
  // instead of quietly ending the promotion.
  const productionAreaGuides =
    algorithm
      .match(/const AREA_GUIDE_NAMES: ReadonlyArray<readonly \[string, string\]> = \[([\s\S]*?)\n\];/)?.[1]
      .match(/\['([^']+)', '([^']+)'\]/g)
      ?.map((pair) => pair.match(/\['([^']+)', '([^']+)'\]/).slice(1, 3)) ?? [];
  if (JSON.stringify(productionAreaGuides) !== JSON.stringify(AREA_GUIDE_NAMES)) {
    fail('production and benchmark disagree on the area-name map');
  }
  const registered = new Map(SYNTHETIC_SEARCH_PAGES.map((page) => [page.route, page.title]));
  for (const [name, route] of AREA_GUIDE_NAMES) {
    if (!route.startsWith('/explore/') || !registered.has(route)) {
      fail(`area name '${name}' points at ${route}, which is not a registered /explore page`);
    }
  }
  for (const [route, title] of registered) {
    if (!route.startsWith('/explore/')) continue;
    const named = title.replace(/ — area guide$/, '');
    if (!AREA_GUIDE_NAMES.some(([name, to]) => to === route && name === named)) {
      fail(`${route} ('${title}') is not in the area-name map under '${named}'`);
    }
  }
}

function validateNameScriptCoverage() {
  // A reader must be able to find a person by the correct spelling of their
  // name. That is not free: lunr's shipped trimmer is
  //
  //     s.replace(/^\W+/, '').replace(/\W+$/, '')
  //
  // and JS `\W` means "not [A-Za-z0-9_]", so it reads every letter outside
  // ASCII as punctuation and shaves it off the ends of a token. Ángel indexes
  // as "ngel", Kılıç as "kıl", and a name written wholly in Han, Hangul, Kana,
  // Arabic, Thai or Hebrew collapses to the empty string. plugins/scalable-search.js
  // installs a Unicode-aware replacement; this is the check that it is still
  // installed, and that it still behaves exactly like lunr's on ASCII.
  //
  // Asserted on the INDEX TERM SET rather than on search results on purpose.
  // If the reader's spelling is a term, every query path can reach it —
  // exact, trailing wildcard, leading wildcard, edit distance. If it is not a
  // term, no query path can. That makes the check independent of how the
  // worker happens to build queries this month.
  const NON_ASCII_LETTER = /[^\x00-\x7F]/;
  const people = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'people.json'), 'utf8'),
  ).people;

  // lunr's own trimmer, copied verbatim from lunr.js. Used ONLY as the
  // negative control below: a test that cannot fail when the fix is reverted
  // is not evidence of anything.
  const asciiTrimmer = (token) =>
    token.update((value) =>
      value.replace(/^\W+/, '').replace(/\W+$/, ''),
    );

  const installed = lunr.trimmer;
  if (installed.label !== 'unicodeTrimmer') {
    fail(
      `lunr.trimmer is '${installed.label}', not the Unicode-aware trimmer plugins/scalable-search.js installs; accented and non-Latin names will not be indexed`,
    );
    return;
  }

  // Same behaviour as lunr's on ASCII, so nothing about English search moves.
  for (const value of [
    'hello,', '"quoted"', '(paren)', 'a.b', '--dash--', 'x_y', 'C++',
    '.NET', "don't", '3.14', 'e.g.', 'api_gateway', '#hashtag', 'x86-64',
  ]) {
    const mine = String(installed(new lunr.Token(value.toLowerCase(), {})));
    const theirs = String(asciiTrimmer(new lunr.Token(value.toLowerCase(), {})));
    if (mine !== theirs) {
      fail(
        `the Unicode trimmer disagrees with lunr's on ASCII input ${JSON.stringify(value)}: ${JSON.stringify(mine)} vs ${JSON.stringify(theirs)}`,
      );
    }
  }

  const namesWithNonAscii = people
    .map((person) => person.name)
    .filter((name) => NON_ASCII_LETTER.test(name));
  if (namesWithNonAscii.length === 0) {
    return; // Nothing to protect; the directory is all-ASCII today.
  }

  const documents = [
    namesWithNonAscii.map((name, index) => ({i: index + 1, t: name, u: `/p${index}`})),
  ];
  const options = {
    language: ['en'],
    removeDefaultStopWordFilter: [],
    removeDefaultStemmer: false,
  };
  const termsOf = () =>
    new Set(
      JSON.parse(JSON.stringify(buildIndex(documents, options)))[0].index
        .invertedIndex.map(([term]) => term),
    );

  const withFix = termsOf();
  lunr.trimmer = asciiTrimmer;
  let withoutFix;
  try {
    withoutFix = termsOf();
  } finally {
    lunr.trimmer = installed;
  }

  const survives = (terms) =>
    [...terms].filter((term) => NON_ASCII_LETTER.test(term)).length;
  const kept = survives(withFix);
  const lost = survives(withoutFix);

  // Counting non-ASCII terms is not enough on its own, and this is not a
  // hypothetical: the first version of the trimmer kept letters and numbers
  // but not combining marks, which truncated เอกนรินทร์ to เอกนรินทร. The
  // count did not move — a truncated Thai term is still a non-ASCII term — so
  // only checking that each name's own spelling SURVIVES INTACT catches it.
  const nativeRun =
    /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Thai}\p{Script=Hebrew}\p{M}]{2,}/u;
  const truncated = [];
  for (const name of namesWithNonAscii) {
    const run = name.match(nativeRun)?.[0]?.toLowerCase();
    if (!run) continue;
    if (![...withFix].some((term) => term.includes(run))) truncated.push(name);
  }
  if (truncated.length > 0) {
    fail(
      `${truncated.length} name(s) are indexed but not by their own spelling, so the trimmer is dropping part of them: ${truncated.slice(0, 5).join('; ')}`,
    );
    return; // Do not also print the all-clear line under a failure.
  }
  if (kept === 0) {
    fail(
      `${namesWithNonAscii.length} people have a non-ASCII letter in their name and not one survived indexing`,
    );
  }
  // The negative control. If lunr's own trimmer also kept them, this test
  // proves nothing and should be deleted rather than trusted.
  if (lost >= kept) {
    fail(
      `negative control failed: lunr's ASCII trimmer kept ${lost} non-ASCII terms and the Unicode one kept ${kept}, so this check cannot detect a revert`,
    );
  }
  console.log(
    `Name scripts: ${kept} non-ASCII index terms across ${namesWithNonAscii.length} names, every native spelling intact (lunr's own trimmer keeps ${lost}).`,
  );
}

function tokenize(input) {
  return input.toLowerCase().match(/[^-\s]+/g) ?? [];
}

// Imported from the plugin, not reimplemented here. A second copy is how this
// check once failed for a reason that had nothing to do with search: the copy
// did not know about the aliases derived from data/people.json, so the
// rebuilt index differed from the built one and the report said the index was
// stale. The frozen-hash checks above still read the raw maps, which is the
// part that must not drift silently; the LOOKUP is behaviour, and behaviour
// belongs in one place.

function aliasEntries() {
  return [
    ...Object.entries(SEMANTIC_SEARCH_ALIASES).flatMap(([route, aliases]) =>
      aliases.map((alias) => ({route, alias})),
    ),
    ...SYNTHETIC_SEARCH_PAGES.flatMap((page) =>
      page.aliases.map((alias) => ({route: page.route, alias})),
    ),
    ...Object.entries(ROW_SEARCH_NAMES).flatMap(([id, names]) =>
      names.map((alias) => ({route: `row:${id}`, alias})),
    ),
  ];
}

// Kept identical to foldForMatching in src/theme/SearchPage/index.tsx. The
// sha256 pin on that block exists so a change there forces a human to sync this
// replica; this is that sync, made 2026-09-10.
function foldForMatching(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase();
}

// Mirrors isNonLatinToken in src/theme/SearchPage/index.tsx.
function isNonLatinToken(token) {
  return /\p{L}/u.test(token) && !/\p{Script=Latin}/u.test(token);
}

function overlapTokens(value) {
  return (
    foldForMatching(value).match(/[\p{L}\p{N}]+/gu) ?? []
  ).map((token) => lunr.stemmer(new lunr.Token(token)).toString());
}

function validateAliasIndependence(corpora) {
  const errors = [];
  const seenAliases = new Map();
  const corpusQueries = corpora.flatMap(({label, queries}) =>
    queries.map((entry) => ({label, query: entry.query})),
  );

  for (const {route, alias} of aliasEntries()) {
    const normalizedAlias = overlapTokens(alias);
    const normalizedAliasText = normalizedAlias.join(' ');
    if (normalizedAlias.length === 0 || normalizedAlias.length > 4) {
      errors.push(
        `${route}: semantic alias ${JSON.stringify(
          alias,
        )} must contain one to four concept words`,
      );
    }
    const previousRoute = seenAliases.get(normalizedAliasText);
    if (previousRoute && previousRoute !== route) {
      errors.push(
        `${route}: semantic alias ${JSON.stringify(
          alias,
        )} duplicates an alias owned by ${previousRoute}`,
      );
    }
    seenAliases.set(normalizedAliasText, route);

    for (const {label, query} of corpusQueries) {
      const normalizedQuery = overlapTokens(query);
      const normalizedQueryText = normalizedQuery.join(' ');
      if (normalizedAliasText === normalizedQueryText) {
        errors.push(
          `${route}: semantic alias exactly copies ${label} query ${JSON.stringify(
            query,
          )}`,
        );
        continue;
      }
      const querySet = new Set(normalizedQuery);
      const shared = new Set(
        normalizedAlias.filter((token) => querySet.has(token)),
      ).size;
      const queryCoverage =
        normalizedQuery.length === 0 ? 0 : shared / new Set(normalizedQuery).size;
      if (
        normalizedAlias.length >= 3 &&
        shared >= 3 &&
        queryCoverage >= 0.7
      ) {
        errors.push(
          `${route}: semantic alias ${JSON.stringify(
            alias,
          )} is a suspicious near-copy of ${label} query ${JSON.stringify(
            query,
          )}`,
        );
      }
    }
  }
  return errors;
}

// The simulation has to add EVERY piece of index-side vocabulary production
// adds, or the "built index does not match the current semantic alias map" gate
// stops distinguishing a stale build from a deliberate indexing change. Before
// 2026-09-10 it modelled only the aliases; cjkRuns happened to leave these
// all-English corpora's ranks untouched, so the omission was invisible until
// asciiFolds moved them. Since 2026-11-11 it calls the plugin's own
// indexedTitle (aliases, CJK runs, ASCII folds and Han bigrams), so the two
// can no longer drift. `includeAliases: false` is the ablation arm and must
// keep ablating only the aliases, so the rest always applies.
function rebuildTitlePartition(rawPartitions, includeAliases) {
  const displayDocuments = rawPartitions[TITLE_PARTITION].documents;
  const indexDocuments = displayDocuments.map((document) => {
    const t = indexedTitle(document, {includeAliases});
    return t === document.t ? document : {...document, t};
  });
  const rebuiltTitle = JSON.parse(
    JSON.stringify(buildIndex([indexDocuments], INDEX_OPTIONS)[0]),
  );
  rebuiltTitle.documents = displayDocuments;
  return [
    rebuiltTitle,
    ...rawPartitions.slice(TITLE_PARTITION + 1),
  ];
}

function termQueries(terms, editDistance, maybeTyping = false) {
  return terms
    .filter(
      (term) =>
        !maybeTyping ||
        (term.length > 0 && term[term.length - 1].maybeTyping),
    )
    .flatMap((term) => {
      const query = {
        tokens: term.map((item) => item.value),
        terms: term.map((item) => ({
          value: item.value,
          presence: lunr.Query.presence.REQUIRED,
          wildcard:
            maybeTyping && item.maybeTyping
            ? lunr.Query.wildcard.TRAILING
            : lunr.Query.wildcard.NONE,
          editDistance:
            editDistance > 0 && item.value.length > editDistance
              ? editDistance
              : undefined,
        })),
      };
      return editDistance > 0 &&
        query.terms.every((item) => item.editDistance === undefined)
        ? []
        : [query];
    });
}

// This is the English-only shape of the installed search plugin's
// smartQueries() routine: exact and as-you-type queries, then the same with
// one-character fuzziness, with stop-word and one-missing-term fallbacks.
function smartQueriesForEnglish(input) {
  const tokens = tokenize(input)
    .slice(0, 12)
    .map((value, index, values) => ({
      value,
      maybeTyping: index === values.length - 1,
    }));
  if (tokens.length === 0) {
    return [];
  }

  const filtered = tokens.filter((token) =>
    lunr.stopWordFilter(token.value),
  );
  const primaryTerms = [tokens];
  if (filtered.length > 0 && filtered.length < tokens.length) {
    primaryTerms.push(filtered);
  }
  const fallbackTerms = [];
  if (filtered.length > 2) {
    for (let index = filtered.length - 1; index >= 0; index -= 1) {
      fallbackTerms.push([
        ...filtered.slice(0, index),
        ...filtered.slice(index + 1),
      ]);
    }
  }

  const distanceMatrix = (terms) =>
    Array.from(
      {length: FUZZY_MATCHING_DISTANCE + 1},
      (_, editDistance) => [
        ...termQueries(terms, editDistance),
        ...termQueries(terms, editDistance, true),
      ],
    ).flat();
  return [...distanceMatrix(primaryTerms), ...distanceMatrix(fallbackTerms)];
}

function productionSearchResults(
  rawPartitions,
  input,
  limit = SEARCH_MATCH_LIMIT,
) {
  const partitions = rawPartitions.map((partition, type) => ({
    type,
    documents: partition.documents,
    index: lunr.Index.load(partition.index),
  }));
  const titleDocuments = partitions[TITLE_PARTITION]?.documents ?? [];
  const results = [];

  search: for (const queryVariant of smartQueriesForEnglish(input)) {
    for (const partition of partitions) {
      const matches = partition.index
        .query((query) => {
          for (const item of queryVariant.terms) {
            query.term(item.value, {
              wildcard: item.wildcard,
              presence: item.presence,
              ...(item.editDistance
                ? {editDistance: item.editDistance}
                : null),
            });
          }
        })
        .slice(0, limit)
        .filter(
          (match) =>
            !results.some(
              (result) => result.document.i.toString() === match.ref,
            ),
        )
        .slice(0, limit - results.length);

      for (const match of matches) {
        const document = partition.documents.find(
          (candidate) => candidate.i.toString() === match.ref,
        );
        if (!document) {
          continue;
        }
        results.push({
          document,
          type: partition.type,
          page:
            partition.type === TITLE_PARTITION
              ? undefined
              : titleDocuments.find(
                  (candidate) => candidate.i === document.p,
                ),
          score: match.score,
          tokens: queryVariant.tokens,
        });
      }
      if (results.length >= limit) {
        break search;
      }
    }
  }

  results.forEach((result, index) => {
    result.index = index;
  });
  // Mirror sortSearchResults(): section matches follow their title when that
  // title also matched, while otherwise preserving the worker's insertion
  // order across index partitions and query fallbacks.
  results.sort((a, b) => {
    let aPageIndex =
      [1, 2, 4].includes(a.type) && a.page
        ? results.findIndex((item) => item.document === a.page)
        : a.index;
    let bPageIndex =
      [1, 2, 4].includes(b.type) && b.page
        ? results.findIndex((item) => item.document === b.page)
        : b.index;
    if (aPageIndex === -1) {
      aPageIndex = a.index;
    }
    if (bPageIndex === -1) {
      bPageIndex = b.index;
    }
    if (aPageIndex === bPageIndex) {
      const titleDifference =
        (b.type === TITLE_PARTITION ? 1 : 0) -
        (a.type === TITLE_PARTITION ? 1 : 0);
      return titleDifference === 0 ? a.index - b.index : titleDifference;
    }
    return aPageIndex - bPageIndex;
  });

  return results;
}

function canonicalPageUrl(result) {
  return (
    result.type === TITLE_PARTITION
      ? result.document
      : (result.page ?? result.document)
  ).u;
}

function pageUrlsFromResults(results) {
  const seen = new Set();
  const urls = [];
  for (const result of results) {
    const url = canonicalPageUrl(result);
    if (!seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  }
  return urls;
}


// ── Title-aware ranking, mirrored from src/theme/SearchPage/index.tsx ────────
// This replica exists so the benchmark scores what production does. Before
// 2026-09-13 it ranked URLs only and had no titles at all, so a title signal
// could not be measured here; `pageTitlesFromResults` below is the plumbing
// that fixed that, and it reads the same documents production reads.

/**
 * Tokens specific enough for a title to mean anything by carrying them.
 *
 * "AI" is two characters and sits in a great many titles on this site; letting
 * it earn title credit lifted every English "AI …" page and knocked the Kana
 * match for "AI エージェント" from first to fourth — caught by the locked-in
 * multilingual fixes, which is exactly what they are for. Non-Latin tokens keep
 * a floor of two, because most Chinese and Japanese search terms really are two
 * characters.
 */
function significantTokens(tokens) {
  return tokens.filter((token) =>
    isNonLatinToken(token) ? token.length >= 2 : token.length >= 3,
  );
}

function titleWordsFor(title) {
  return foldForMatching(title ?? '').match(/[\p{L}\p{N}]+/gu) ?? [];
}

function titleTokenHits(titleWords, tokens) {
  const words = new Set(titleWords);
  let hits = 0;
  for (const token of tokens) {
    if (words.has(token)) {
      hits += 1;
      continue;
    }
    if (
      token.length >= 5 &&
      titleWords.some((word) => word.startsWith(token.slice(0, 5)))
    ) {
      hits += 1;
    }
  }
  return hits;
}

function corroboratedCatalogName(title, tokens) {
  const significant = significantTokens(tokens).filter((token) => !CATALOG_NAME_QUALIFIERS.has(token));
  return titleTokenHits(titleWordsFor(title), significant) >= Math.max(2, significant.length - 1);
}

function isBareIdentityQuery(tokens) {
  return tokens.length > 0 && tokens.length <= BARE_IDENTITY_MAX_TOKENS;
}

function titleCoverageFor(titleWords, tokens) {
  const significant = significantTokens(tokens);
  return significant.length
    ? titleTokenHits(titleWords, significant) / significant.length
    : 0;
}

function isProgrammeDestination(destination) {
  return destination.split('?', 1)[0].includes('/docs/opportunities/');
}

function identityTier(destination, titleWords, tokens) {
  if (!isBareIdentityQuery(tokens)) return 2;
  const significant = significantTokens(tokens);
  if (significant.length === 0) return 2;
  if (titleTokenHits(titleWords, significant) < significant.length) return 2;
  return isProgrammeDestination(destination) ? 1 : 0;
}

/** url -> page title, read from the same canonical document production uses. */
function pageTitlesFromResults(results, into = new Map()) {
  for (const result of results) {
    const document =
      result.type === TITLE_PARTITION
        ? result.document
        : (result.page ?? result.document);
    if (!into.has(document.u)) into.set(document.u, document.t ?? '');
  }
  return into;
}

function searchNameTokens(input) {
  const tokens =
    foldForMatching(input).match(/[\p{L}\p{N}]+/gu) ?? [];
  return [
    ...new Set(
      tokens.filter(
        (token) =>
          !RELAXED_QUERY_STOP_WORDS.has(token) &&
          (token.length > 1 || /^\d+$/.test(token)),
      ),
    ),
  ];
}

function relaxedQueryTokens(input) {
  return searchNameTokens(input).slice(0, RELAXED_QUERY_MAX_TOKENS);
}

const searchResultCaches = new WeakMap();

function cachedProductionSearchResults(rawPartitions, input, limit) {
  let cache = searchResultCaches.get(rawPartitions);
  if (!cache) {
    cache = new Map();
    searchResultCaches.set(rawPartitions, cache);
  }
  const key = `${limit}\u0000${input}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      productionSearchResults(rawPartitions, input, limit),
    );
  }
  return cache.get(key);
}

function compareCodePoints(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isLandscapeEntryDestination(destination) {
  const [pathname, query = ''] = destination.split('?', 2);
  return (
    pathname?.replace(/\/$/, '').endsWith('/landscape') === true &&
    new URLSearchParams(query).has('q')
  );
}

function normalizedWords(value) {
  return (
    foldForMatching(value).match(/[\p{L}\p{N}]+/gu) ?? []
  ).join(' ');
}

function isExactLandscapeName(destination, tokens) {
  if (!isLandscapeEntryDestination(destination) || tokens.length === 0) {
    return false;
  }
  const [, query = ''] = destination.split('?', 2);
  const name = new URLSearchParams(query).get('q');
  if (name === null) return false;
  const nameTokens = searchNameTokens(name);
  if (nameTokens.length === 0 || nameTokens.length > tokens.length) {
    return false;
  }
  for (let start = 0; start <= tokens.length - nameTokens.length; start += 1) {
    if (
      nameTokens.every((token, index) => tokens[start + index] === token) &&
      tokens
        .filter((_token, index) => index < start || index >= start + nameTokens.length)
        .every((token) => CATALOG_NAME_QUALIFIERS.has(token))
    ) {
      return true;
    }
  }
  return false;
}

function rankFusedPages(
  strictPageUrls,
  tokenPageUrlsByToken,
  tokens = [],
  titles = new Map(),
) {
  const titleWordsOf = (url) => titleWordsFor(titles.get(url));
  const strictPageSet = new Set(strictPageUrls);
  const fused = new Map(
    strictPageUrls.map((url, index) => {
      const strictRank = index + 1;
      return [
        url,
        {
          score:
            STRICT_QUERY_RRF_WEIGHT /
            (RECIPROCAL_RANK_FUSION_K + strictRank),
          exactLandscapeName: isExactLandscapeName(url, tokens),
          titleCoverage: titleCoverageFor(titleWordsOf(url), tokens),
          identity: identityTier(url, titleWordsOf(url), tokens),
          strictRank,
          bestTokenRank: Number.POSITIVE_INFINITY,
          firstTokenIndex: Number.POSITIVE_INFINITY,
        },
      ];
    }),
  );

  for (const [tokenIndex, pageUrls] of tokenPageUrlsByToken.entries()) {
    for (const [index, url] of [...new Set(pageUrls)].entries()) {
      const exactLandscapeName = isExactLandscapeName(url, tokens);
      if (
        isLandscapeEntryDestination(url) &&
        !exactLandscapeName &&
        !isNonLatinToken(tokens[tokenIndex] ?? '') &&
        !corroboratedCatalogName(titles.get(url), tokens)
      ) {
        continue;
      }
      const pageRank = index + 1;
      const score = 1 / (RECIPROCAL_RANK_FUSION_K + pageRank);
      const existing = fused.get(url);
      if (existing) {
        existing.score += score;
        existing.exactLandscapeName ||= exactLandscapeName;
        existing.bestTokenRank = Math.min(
          existing.bestTokenRank,
          pageRank,
        );
        existing.firstTokenIndex = Math.min(
          existing.firstTokenIndex,
          tokenIndex,
        );
      } else {
        fused.set(url, {
          score,
          exactLandscapeName,
          titleCoverage: titleCoverageFor(titleWordsOf(url), tokens),
          identity: identityTier(url, titleWordsOf(url), tokens),
          strictRank: Number.POSITIVE_INFINITY,
          bestTokenRank: pageRank,
          firstTokenIndex: tokenIndex,
        });
      }
    }
  }

  const rankOf = (entry) =>
    entry.score * (1 + TITLE_COVERAGE_WEIGHT * entry.titleCoverage);
  const rankedPages = [...fused.entries()].sort(
    ([urlA, a], [urlB, b]) =>
      a.identity - b.identity ||
      Number(b.exactLandscapeName) - Number(a.exactLandscapeName) ||
      rankOf(b) - rankOf(a) ||
      a.strictRank - b.strictRank ||
      a.bestTokenRank - b.bestTokenRank ||
      a.firstTokenIndex - b.firstTokenIndex ||
      compareCodePoints(urlA, urlB),
  );
  const guide = areaGuideFor(tokens);
  const guideAt = guide
    ? rankedPages.findIndex(([url]) => isConceptDestination(url, guide))
    : -1;
  if (guideAt > 0) rankedPages.unshift(...rankedPages.splice(guideAt, 1));
  let additionalPages = 0;
  return rankedPages.flatMap(([url]) => {
    if (strictPageSet.has(url)) {
      return [url];
    }
    additionalPages += 1;
    return additionalPages <= RELAXED_ADDITIONAL_PAGE_LIMIT ? [url] : [];
  });
}

function validateFusionControls() {
  const catalog = (name) => `/ai-coding-for-all/landscape?q=${encodeURIComponent(name)}`;
  for (const [title, terms, expected] of [
    ['Cedar Research Credits', ['research', 'credits', 'nonprofits'], true],
    ['Cedar Credits', ['research', 'credits', 'nonprofits'], false],
    ['Cedar Research Credits', ['research', 'credits', 'nonprofits', 'students'], false],
    ['Cedar AI Credits', ['ai', 'credits', 'nonprofits'], false],
    ['Cedar Coding Assistant', ['coding', 'assistant', 'terminal'], false],
    ['Cedar Terminal Coding Tool', ['coding', 'assistant', 'terminal'], true],
    ['Cedar Research Credits', ['research'], false],
  ]) {
    if (corroboratedCatalogName(title, terms) !== expected) {
      fail(`catalogue corroboration must use several significant name terms: ${title} / ${terms.join(' ')}`);
    }
  }
  const corroborated = catalog('Cedar Research Credits');
  const generic = catalog('Cedar Credits');
  const catalogueRecovery = rankFusedPages([], [[generic, corroborated], [generic, corroborated], []],
    ['research', 'credits', 'nonprofits'], new Map([[corroborated, 'Cedar Research Credits'], [generic, 'Cedar Credits']]));
  if (!catalogueRecovery.includes(corroborated) || catalogueRecovery.includes(generic)) {
    fail('relaxed catalogue recovery must admit corroborated names and exclude one-term names');
  }
  const nameCases = [
    ['exact stopword name', 'Atlas for Students Starter', 'Atlas for Students Starter', true],
    ['distinct shorter offer', 'Atlas for Students', 'Atlas for Students Starter', false],
    ['bounded qualifier', 'Atlas for Students Starter', 'Atlas for Students Starter bot', true],
    ['unrelated extra intent', 'Atlas for Students Starter', 'Atlas for Students Starter pricing', false],
    ['long-name prefix collision', 'Atlas for Students Starter Advanced Computing Summer Learning Curriculum', 'Atlas for Students Starter Advanced Computing Summer', false],
  ];
  for (const [label, name, query, expected] of nameCases) {
    if (isExactLandscapeName(catalog(name), relaxedQueryTokens(query)) !== expected) {
      fail(`${label}: canonical name normalization or exact-match boundary changed`);
    }
  }

  const assertOrder = (label, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      fail(
        `${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
      );
    }
  };

  assertOrder(
    'corroborating token evidence can promote a strict page',
    rankFusedPages(['/strong', '/corroborated', '/weak'], [
      ['/corroborated'],
      ['/corroborated'],
    ]),
    ['/corroborated', '/strong', '/weak'],
  );

  const strictPages = Array.from({length: 12}, (_, index) => `/strict-${index}`);
  const withTokenOnly = rankFusedPages(strictPages, [
    ['/token-only'],
    ['/token-only'],
  ]);
  if (
    withTokenOnly[1] !== '/token-only' ||
    strictPages.some((url) => !withTokenOnly.includes(url))
  ) {
    fail('token-only evidence must rank without removing any strict page');
  }

  assertOrder(
    'duplicate section matches count once per canonical page',
    rankFusedPages(['/strict'], [['/candidate', '/candidate']]),
    rankFusedPages(['/strict'], [['/candidate']]),
  );

  const landscapeControl = rankFusedPages(
    ['/landscape?q=Termux', '/strict'],
    [['/landscape?q=Other', '/token-only']],
    ['termux'],
  );
  if (
    !landscapeControl.includes('/landscape?q=Termux') ||
    landscapeControl.includes('/landscape?q=Other')
  ) {
    fail(
      'strict landscape-name hits must survive while token-only catalogue titles stay out of relaxed fusion',
    );
  }

  assertOrder(
    'a named catalogue entry outranks fuzzy prose for a descriptor query',
    rankFusedPages(
      ['/groq', '/both-grow'],
      [['/landscape?q=Grok']],
      ['grok', 'bot'],
    ),
    ['/landscape?q=Grok', '/groq', '/both-grow'],
  );

  assertOrder(
    'equal fusion evidence uses a deterministic URL tie-break',
    rankFusedPages([], [
      ['/b', '/a'],
      ['/a', '/b'],
    ]),
    ['/a', '/b'],
  );

  const bounded = rankFusedPages(
    ['/strict'],
    [Array.from({length: 20}, (_, index) => `/extra-${index}`)],
  );
  if (bounded.length !== 1 + RELAXED_ADDITIONAL_PAGE_LIMIT) {
    fail('relaxed fusion must add no more than ten token-only pages');
  }

  // The area-name map: the whole query must be the name; one more word and
  // nothing moves; a concept destination keeps its first place.
  assertOrder(
    'an area\'s whole name puts its guide first',
    rankFusedPages(['/landscape?q=Agents CLI', '/a', '/explore/ai-agents'], [[], []], ['ai', 'agents']),
    ['/explore/ai-agents', '/landscape?q=Agents CLI', '/a'],
  );
  assertOrder(
    'one more word and the guide keeps its place',
    rankFusedPages(['/a', '/explore/ai-agents'], [[], [], []], ['ai', 'agents', 'data']),
    ['/a', '/explore/ai-agents'],
  );
  assertOrder(
    'a bare acronym: its explainer first, then its area\'s guide, then the products',
    rankIdentityFirstUrls(
      ['/landscape?q=Playwright MCP', '/explore/mcp-and-tools', '/docs/tools/mcp-servers'],
      ['mcp'],
      new Map([
        ['/landscape?q=Playwright MCP', 'Playwright MCP'],
        ['/explore/mcp-and-tools', 'MCP & tool integration — area guide'],
        ['/docs/tools/mcp-servers', 'MCP servers'],
      ]),
    ),
    ['/docs/tools/mcp-servers', '/explore/mcp-and-tools', '/landscape?q=Playwright MCP'],
  );
  // The audience row (2026-11-28): a bare "student" asks what student status
  // gets you, so the guide written for students goes first, and the offers
  // named for students follow in the order identityTier gives them.
  assertOrder(
    'a bare audience word puts the guide written for that reader first',
    rankIdentityFirstUrls(
      ['/docs/opportunities/an-offer-for-students', '/landscape?q=v0 for Students', '/docs/opportunities/students'],
      ['student'],
      new Map([
        ['/docs/opportunities/an-offer-for-students', 'An offer for Students'],
        ['/landscape?q=v0 for Students', 'v0 for Students'],
        ['/docs/opportunities/students', 'What can student status unlock?'],
      ]),
    ),
    ['/docs/opportunities/students', '/landscape?q=v0 for Students', '/docs/opportunities/an-offer-for-students'],
  );
}

/**
 * The URL-list twin of `rankIdentityFirst` in the production page. Sorting the
 * urls is equivalent to sorting the results there, because grouping keeps
 * first-appearance order on both sides.
 */
// Hand-synced replica of CONCEPT_DESTINATIONS in src/theme/SearchPage/index.tsx.
// validateFrozenSearchArchitecture below refuses to pass if the two disagree,
// so this copy cannot drift away from the one the reader actually gets.
const CONCEPT_DESTINATIONS = new Map([
  ['mcp', '/docs/tools/mcp-servers'],
  ['rag', '/docs/learn/retrieval-and-grounded-generation'],
  ['agent', '/docs/handbook/grow/understanding-agents'],
  ['agents', '/docs/handbook/grow/understanding-agents'],
  ['llm', '/docs/handbook/understand/how-ai-coding-models-actually-work'],
  ['llms', '/docs/handbook/understand/how-ai-coding-models-actually-work'],
  ['eval', '/docs/skills/evaluating-ai-outputs'],
  ['evals', '/docs/skills/evaluating-ai-outputs'],
  ['student', '/docs/opportunities/students'],
  ['students', '/docs/opportunities/students'],
]);

function conceptDestinationFor(tokens) {
  const significant = significantTokens(tokens);
  if (significant.length !== 1) return null;
  return CONCEPT_DESTINATIONS.get(significant[0]) ?? null;
}

function isConceptDestination(destination, route) {
  return destination.split('?', 1)[0].replace(/\/$/, '').endsWith(route);
}

// Hand-synced replica of AREA_GUIDE_NAMES in src/theme/SearchPage/index.tsx.
// validateFrozenSearchArchitecture refuses to pass if the two disagree, if a
// route is not a registered /explore page, or if a row that names an area by
// its label no longer spells the label the way src/lib/landscapeFilter.ts
// does (a renamed area would otherwise quietly stop promoting its guide).
const AREA_GUIDE_NAMES = [
  ['Coding with AI', '/explore/ai-assisted-coding'],
  ['AI-assisted coding', '/explore/ai-assisted-coding'],
  ['Prompt engineering', '/explore/prompt-engineering'],
  ['AI agents', '/explore/ai-agents'],
  ['Agents', '/explore/ai-agents'],
  ['MCP & tool integration', '/explore/mcp-and-tools'],
  ['MCP', '/explore/mcp-and-tools'],
  ['Model Context Protocol', '/explore/mcp-and-tools'],
  ['How LLMs work', '/explore/llm-foundations'],
  ['Machine learning', '/explore/machine-learning'],
  ['ML', '/explore/machine-learning'],
  ['Model customization & post-training', '/explore/model-customization'],
  ['Model customization', '/explore/model-customization'],
  ['RAG & retrieval', '/explore/rag-and-data'],
  ['RAG', '/explore/rag-and-data'],
  ['Evaluation & benchmarks', '/explore/ai-evaluation'],
  ['Evaluation', '/explore/ai-evaluation'],
  ['Evals', '/explore/ai-evaluation'],
  ['AI safety & security', '/explore/ai-safety-security'],
  ['AI safety', '/explore/ai-safety-security'],
  ['Programming foundations', '/explore/programming-foundations'],
  ['Web development', '/explore/web-development'],
  ['Software engineering practice', '/explore/software-engineering-practice'],
  ['Deployment & operations', '/explore/devops-deployment'],
  ['Data & SQL', '/explore/data-and-sql'],
  ['Coding with a disability', '/explore/coding-with-a-disability'],
  ['Building accessible software', '/explore/building-accessible-software'],
  ['Accessibility', '/explore/building-accessible-software'],
  ['Career & community', '/explore/career-and-community'],
  ['Security board', '/explore/security'],
];

function areaGuideFor(tokens) {
  const query = tokens.join(' ');
  if (!query) return null;
  for (const [name, route] of AREA_GUIDE_NAMES) {
    if (relaxedQueryTokens(name).join(' ') === query) return route;
  }
  return null;
}

function rankIdentityFirstUrls(urls, tokens, titles) {
  if (!isBareIdentityQuery(tokens)) return urls;
  const concept = conceptDestinationFor(tokens);
  const guide = areaGuideFor(tokens);
  const tier = new Map(
    urls.map((url) => [
      url,
      concept && isConceptDestination(url, concept)
        ? -2
        : guide && isConceptDestination(url, guide)
          ? -1
          : identityTier(url, titleWordsFor(titles.get(url)), tokens),
    ]),
  );
  return [...urls].sort((a, b) => tier.get(a) - tier.get(b));
}

function productionPageResults(rawPartitions, input) {
  const strictResults = cachedProductionSearchResults(
    rawPartitions,
    input,
    SEARCH_MATCH_LIMIT,
  );
  const strictPageUrls = pageUrlsFromResults(strictResults);
  const titles = pageTitlesFromResults(strictResults);
  const tokens = relaxedQueryTokens(input);
  if (tokens.length < 2) {
    return rankIdentityFirstUrls(strictPageUrls, tokens, titles);
  }
  const tokenResults = tokens.map((token) =>
    cachedProductionSearchResults(
      rawPartitions,
      token,
      RELAXED_RESULTS_PER_TOKEN,
    ),
  );
  for (const results of tokenResults) pageTitlesFromResults(results, titles);
  const tokenPageUrlsByToken = tokenResults.map((results) =>
    pageUrlsFromResults(results),
  );
  return rankFusedPages(strictPageUrls, tokenPageUrlsByToken, tokens, titles);
}

function corpusDigest(queries) {
  return createHash('sha256')
    .update(
      JSON.stringify(
        queries.map(({query, expected}) => [query, expected]),
      ),
    )
    .digest('hex');
}

function scoreCorpus(partitions, queries) {
  const rows = queries.map(({query, expected}) => {
    const pageUrls = productionPageResults(partitions, query);
    const resultIndex = pageUrls.findIndex((url) =>
      expected.some((route) => url.endsWith(route)),
    );
    const bestRank = resultIndex === -1 ? null : resultIndex + 1;
    return {
      query,
      expected,
      bestRank,
      pageCount: pageUrls.length,
      passTop5: bestRank !== null && bestRank <= 5,
      passTop10: bestRank !== null && bestRank <= 10,
    };
  });
  return {
    rows,
    top5: rows.filter((row) => row.passTop5).length,
    top10: rows.filter((row) => row.passTop10).length,
  };
}

function printScore(indexLabel, corpusLabel, score) {
  console.log(
    `${indexLabel} — ${corpusLabel}: ${score.top5}/${score.rows.length} top five; ${score.top10}/${score.rows.length} top ten.`,
  );
  for (const row of score.rows.filter((candidate) => !candidate.passTop5)) {
    console.log(
      `- rank ${row.bestRank ?? 'not found'} of ${row.pageCount}: ${JSON.stringify(
        row.query,
      )} → ${row.expected.join(' or ')}`,
    );
  }
}

function printEveryRank(indexLabel, corpusLabel, score) {
  console.log(`${indexLabel} — ${corpusLabel}: every frozen rank`);
  for (const [index, row] of score.rows.entries()) {
    console.log(
      `${index + 1}. rank ${row.bestRank ?? 'not found'} of ${
        row.pageCount
      }: ${JSON.stringify(row.query)} → ${row.expected.join(' or ')}`,
    );
  }
}

function validateQueryCorpus(label, queries, expectedLength, expectedDigest) {
  if (!Array.isArray(queries) || queries.length !== expectedLength) {
    fail(
      `${label} must contain exactly ${expectedLength} fixed queries, found ${
        queries?.length ?? 0
      }`,
    );
    return false;
  }
  if (corpusDigest(queries) !== expectedDigest) {
    fail(
      `${label} query/expected-route corpus changed; update it only with an explicit benchmark migration and independent review`,
    );
    return false;
  }
  const uniqueQueries = new Set(queries.map((entry) => entry.query));
  if (uniqueQueries.size !== queries.length) {
    fail(`${label} query strings must be unique`);
    return false;
  }
  let valid = true;
  for (const entry of queries) {
    if (
      typeof entry.query !== 'string' ||
      entry.query.trim() === '' ||
      !Array.isArray(entry.expected) ||
      entry.expected.length === 0 ||
      entry.expected.some(
        (route) =>
          typeof route !== 'string' ||
          !route.startsWith('/') ||
          route.includes('#'),
      )
    ) {
      fail(
        `${label} entry ${JSON.stringify(
          entry.query,
        )} needs a question and one or more canonical page routes`,
      );
      valid = false;
    }
  }
  return valid;
}

function ranks(score) {
  return score.rows.map((row) => row.bestRank);
}

function meets(score, minimumTop5, minimumTop10) {
  return score.top5 >= minimumTop5 && score.top10 >= minimumTop10;
}

function validateThreshold(label, score, minimumTop5, minimumTop10) {
  if (!meets(score, minimumTop5, minimumTop10)) {
    fail(
      `${label} requires >=${minimumTop5}/${score.rows.length} top five and >=${minimumTop10}/${score.rows.length} top ten`,
    );
  }
}

validateFrozenSearchArchitecture();
validateFusionControls();
validateNameScriptCoverage();

if (!fs.existsSync(fixtureFile)) {
  fail('scripts/fixtures/search-benchmark.json is missing');
} else if (!fs.existsSync(indexFile)) {
  fail(`${path.relative(projectRoot, indexFile)} is missing; build the site first`);
} else {
  const fixture = JSON.parse(fs.readFileSync(fixtureFile, 'utf8'));
  const benchmarkQueries = fixture.queries;
  const developmentQueries = fixture.development?.queries;
  const blindQueries = fixture.blind?.queries;
  const blind2Queries = fixture.blind2?.queries;
  const blind3Queries = fixture.blind3?.queries;
  const blind4Queries = fixture.blind4?.queries;
  const benchmarkValid = validateQueryCorpus(
    'fixed benchmark',
    benchmarkQueries,
    50,
    FIXED_BENCHMARK_SHA256,
  );
  const developmentValid = validateQueryCorpus(
    'reviewer-authored development corpus',
    developmentQueries,
    35,
    FIXED_DEVELOPMENT_SHA256,
  );
  const blindValid = validateQueryCorpus(
    'consumed Blind1 diagnostic',
    blindQueries,
    35,
    FIXED_BLIND_HOLDOUT_SHA256,
  );
  const blind2Valid = validateQueryCorpus(
    'post-freeze Blind2 holdout',
    blind2Queries,
    30,
    FIXED_BLIND2_HOLDOUT_SHA256,
  );
  const blind3Valid = validateQueryCorpus(
    'post-freeze Blind3 holdout',
    blind3Queries,
    42,
    FIXED_BLIND3_HOLDOUT_SHA256,
  );
  const blind4Valid = validateQueryCorpus(
    'post-fusion Blind4 holdout',
    blind4Queries,
    30,
    FIXED_BLIND4_HOLDOUT_SHA256,
  );
  if (
    !Number.isInteger(fixture.minimumTop5) ||
    !Number.isInteger(fixture.minimumTop10) ||
    fixture.minimumTop5 < 48 ||
    fixture.minimumTop10 !== 50
  ) {
    fail(
      'fixed benchmark thresholds must remain at least 48/50 top-five and exactly 50/50 top-ten',
    );
  }
  if (
    !Number.isInteger(fixture.development?.minimumTop5) ||
    !Number.isInteger(fixture.development?.minimumTop10) ||
    fixture.development.minimumTop5 < 30 ||
    fixture.development.minimumTop10 < 34
  ) {
    fail(
      'reviewer-authored development thresholds must remain at least 30/35 top-five and 34/35 top-ten',
    );
  }
  if (
    typeof fixture.development?.provenance !== 'string' ||
    !/development|not the final blind holdout/i.test(
      fixture.development.provenance,
    )
  ) {
    fail(
      'reviewer-authored paraphrases must be labelled as development data rather than a blind holdout',
    );
  }
  if (
    !Number.isInteger(fixture.blind?.minimumTop5) ||
    !Number.isInteger(fixture.blind?.minimumTop10) ||
    fixture.blind.minimumTop5 < 32 ||
    fixture.blind.minimumTop10 < 33
  ) {
    fail(
      'Blind1 original thresholds must remain at least 32/35 top-five and 33/35 top-ten',
    );
  }
  if (
    typeof fixture.blind?.provenance !== 'string' ||
    !/after[\s\S]*frozen|post-freeze/i.test(fixture.blind.provenance) ||
    !/exactly once|without tuning/i.test(fixture.blind.provenance)
  ) {
    fail(
      'blind holdout provenance must record post-freeze authorship and one-shot execution without tuning',
    );
  }
  if (
    !Number.isInteger(fixture.blind2?.minimumTop5) ||
    !Number.isInteger(fixture.blind2?.minimumTop10) ||
    fixture.blind2.minimumTop5 < 28 ||
    fixture.blind2.minimumTop10 < 29
  ) {
    fail(
      'Blind2 thresholds must remain at least 28/30 top-five and 29/30 top-ten',
    );
  }
  if (
    typeof fixture.blind2?.provenance !== 'string' ||
    !/invalid as post-freeze acceptance evidence/i.test(
      fixture.blind2.provenance,
    ) ||
    !/non-gating adversarial diagnostic/i.test(fixture.blind2.provenance)
  ) {
    fail(
      'Blind2 provenance must preserve that concurrent source changes invalidated it as acceptance evidence',
    );
  }

  if (
    typeof fixture.blind3?.provenance !== 'string' ||
    !/never tune|No alias may ever be tuned/i.test(
      `${fixture.blind3.provenance} ${fixture.blind3.rationale ?? ''}`,
    )
  ) {
    fail(
      'Blind3 provenance must preserve that no alias may be tuned against it',
    );
  }

  if (
    typeof fixture.blind4?.provenance !== 'string' ||
    !/before[^.]*first measurement|frozen before/i.test(
      fixture.blind4.provenance,
    ) ||
    !/never tune|do not tune/i.test(
      `${fixture.blind4.provenance} ${fixture.blind4.rationale ?? ''}`,
    ) ||
    fixture.blind4.minimumTop5 !== 24 ||
    fixture.blind4.minimumTop10 !== 27
  ) {
    fail(
      'Blind4 must preserve its pre-measurement freeze, non-tuning rule, and 24/30 + 27/30 diagnostic targets',
    );
  }

  if (
    benchmarkValid &&
    developmentValid &&
    blindValid &&
    blind2Valid &&
    blind3Valid &&
    blind4Valid
  ) {
    const allQueryStrings = [
      ...benchmarkQueries,
      ...developmentQueries,
      ...blindQueries,
      ...blind2Queries,
      ...blind3Queries,
      ...blind4Queries,
    ].map((entry) => entry.query);
    if (new Set(allQueryStrings).size !== allQueryStrings.length) {
      fail('fixed and development corpora must not repeat a query');
    }
    for (const error of validateAliasIndependence([
      {label: 'fixed benchmark', queries: benchmarkQueries},
      {
        label: 'reviewer-authored development corpus',
        queries: developmentQueries,
      },
      {
        label: 'consumed Blind1 diagnostic',
        queries: blindQueries,
      },
      {
        label: 'post-freeze Blind2 holdout',
        queries: blind2Queries,
      },
      {
        label: 'post-freeze Blind3 holdout',
        queries: blind3Queries,
      },
      {
        label: 'post-fusion Blind4 holdout',
        queries: blind4Queries,
      },
    ])) {
      fail(error);
    }

    const rawPartitions = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    // Renamed 2026-09-08: the catalogue entry "Grok" became "Grok (assistant)"
    // (content decision: disambiguate it from "Grok models" and "Grok Build").
    // The exact-name rule needs every token of the name in the query, so the
    // qualifier query is now `grok assistant bot`; the assertion is unchanged.
    const GROK_ENTRY = '/landscape?q=Grok%20(assistant)';
    const grokBotPages = productionPageResults(rawPartitions, 'grok assistant bot');
    if (!grokBotPages[0]?.endsWith(GROK_ENTRY)) {
      fail(
        `production search must rank exact catalog name Grok (assistant) first for "grok assistant bot"; got ${
          grokBotPages[0] ?? 'no result'
        }`,
      );
    }
    const plainGrokPages = productionPageResults(rawPartitions, 'grok');
    if (!plainGrokPages[0]?.endsWith(GROK_ENTRY)) {
      fail(
        `production search must keep Grok (assistant) first for the plain name "grok"; got ${
          plainGrokPages[0] ?? 'no result'
        }`,
      );
    }
    // Since 2026-11-28, the concept map's audience row: a bare "student"
    // opens on the guide written for students. Before, it opened on
    // single-provider offers with Student in their names and put the guide
    // 65th of 166 on the served site.
    const studentPages = productionPageResults(rawPartitions, 'student');
    if (!isConceptDestination(studentPages[0] ?? '', '/docs/opportunities/students')) {
      fail(
        `production search must put the student guide first for "student"; got ${
          studentPages[0] ?? 'no result'
        }`,
      );
    }
    const semanticPartitions = rebuildTitlePartition(rawPartitions, true);
    const ablationPartitions = rebuildTitlePartition(rawPartitions, false);
    const semanticBenchmark = scoreCorpus(
      semanticPartitions,
      benchmarkQueries,
    );
    const semanticDevelopment = scoreCorpus(
      semanticPartitions,
      developmentQueries,
    );
    const semanticBlind = scoreCorpus(semanticPartitions, blindQueries);
    const semanticBlind2 = scoreCorpus(semanticPartitions, blind2Queries);
    const semanticBlind3 = scoreCorpus(semanticPartitions, blind3Queries);
    const semanticBlind4 = scoreCorpus(semanticPartitions, blind4Queries);
    const ablationBenchmark = scoreCorpus(
      ablationPartitions,
      benchmarkQueries,
    );
    const ablationDevelopment = scoreCorpus(
      ablationPartitions,
      developmentQueries,
    );
    const ablationBlind3 = scoreCorpus(ablationPartitions, blind3Queries);
    const ablationBlind4 = scoreCorpus(ablationPartitions, blind4Queries);

    printScore('Semantic aliases', 'fixed benchmark', semanticBenchmark);
    printScore(
      'Semantic aliases',
      'development paraphrases',
      semanticDevelopment,
    );
    printScore('Semantic aliases', 'consumed Blind1 diagnostic', semanticBlind);
    printEveryRank(
      'Semantic aliases',
      'consumed Blind1 diagnostic',
      semanticBlind,
    );
    printScore('Semantic aliases', 'post-freeze Blind2 holdout', semanticBlind2);
    printEveryRank(
      'Semantic aliases',
      'post-freeze Blind2 holdout',
      semanticBlind2,
    );
    printScore('Semantic aliases', 'post-freeze Blind3 holdout', semanticBlind3);
    printEveryRank(
      'Semantic aliases',
      'post-freeze Blind3 holdout',
      semanticBlind3,
    );
    printScore('Semantic aliases', 'post-fusion Blind4 holdout', semanticBlind4);
    printEveryRank(
      'Semantic aliases',
      'post-fusion Blind4 holdout',
      semanticBlind4,
    );
    // Blind3 is NON-GATING, and the reason is the point of the whole exercise.
    // Its predeclared target (34/42 top five) was MISSED on the first run: 20/42.
    // The ablation printed below shows why that must not be "fixed" here — with
    // every alias removed Blind3 scores 20/42 as well, so the hand-written
    // vocabulary is worth zero top-five places on queries nobody tuned it
    // against, while being worth 20 places on the fixed benchmark. Gating on
    // this number would create exactly one incentive: tune against the holdout,
    // which destroys the only clean measurement here. So it prints, loudly, and
    // the fixture records the miss instead of the target being lowered to it.
    console.log(
      `Blind3 is non-gating BY DESIGN and its predeclared target was missed: got ` +
        `${semanticBlind3.top5}/42 top five, target >=${fixture.blind3.minimumTop5}. ` +
        `Do not tune aliases against it — see the rationale in the fixture.`,
    );
    printScore('Alias ablation', 'post-freeze Blind3 holdout', ablationBlind3);
    printScore('Alias ablation', 'post-fusion Blind4 holdout', ablationBlind4);
    printScore('Alias ablation', 'fixed benchmark', ablationBenchmark);
    printScore(
      'Alias ablation',
      'development paraphrases',
      ablationDevelopment,
    );

    validateThreshold(
      'semantic aliases on the fixed benchmark',
      semanticBenchmark,
      fixture.minimumTop5,
      fixture.minimumTop10,
    );
    validateThreshold(
      'semantic aliases on the development paraphrases',
      semanticDevelopment,
      fixture.development.minimumTop5,
      fixture.development.minimumTop10,
    );
    console.log(
      `Blind1 is non-gating after disclosure: original target >=${fixture.blind.minimumTop5}/35 top five and >=${fixture.blind.minimumTop10}/35 top ten.`,
    );
    console.log(
      `Blind2 is non-gating because concurrent source changes invalidated its freeze: original target >=${fixture.blind2.minimumTop5}/30 top five and >=${fixture.blind2.minimumTop10}/30 top ten.`,
    );
    console.log(
      `Blind4 is a frozen non-gating diagnostic: got ${semanticBlind4.top5}/30 top five and ` +
        `${semanticBlind4.top10}/30 top ten; predeclared target >=${fixture.blind4.minimumTop5}/30 and ` +
        `>=${fixture.blind4.minimumTop10}/30. Never tune against it.`,
    );
    if (
      semanticBenchmark.top5 < ablationBenchmark.top5 ||
      semanticBenchmark.top10 < ablationBenchmark.top10 ||
      semanticDevelopment.top5 < ablationDevelopment.top5 ||
      semanticDevelopment.top10 < ablationDevelopment.top10
    ) {
      fail('semantic aliases must not regress either corpus versus ablation');
    }

    if (!simulateOnly) {
      const productionBenchmark = scoreCorpus(rawPartitions, benchmarkQueries);
      const productionDevelopment = scoreCorpus(
        rawPartitions,
        developmentQueries,
      );
      const productionBlind = scoreCorpus(rawPartitions, blindQueries);
      const productionBlind2 = scoreCorpus(rawPartitions, blind2Queries);
      const productionBlind3 = scoreCorpus(rawPartitions, blind3Queries);
      const productionBlind4 = scoreCorpus(rawPartitions, blind4Queries);
      if (
        JSON.stringify(ranks(productionBenchmark)) !==
          JSON.stringify(ranks(semanticBenchmark)) ||
        JSON.stringify(ranks(productionDevelopment)) !==
          JSON.stringify(ranks(semanticDevelopment)) ||
        JSON.stringify(ranks(productionBlind)) !==
          JSON.stringify(ranks(semanticBlind)) ||
        JSON.stringify(ranks(productionBlind2)) !==
          JSON.stringify(ranks(semanticBlind2)) ||
        JSON.stringify(ranks(productionBlind3)) !==
          JSON.stringify(ranks(semanticBlind3)) ||
        JSON.stringify(ranks(productionBlind4)) !==
          JSON.stringify(ranks(semanticBlind4))
      ) {
        fail(
          'built search index does not match the current semantic alias map; rebuild before accepting benchmark results',
        );
      } else {
        console.log(
          'Production index matches the independently rebuilt semantic-alias ranking.',
        );
      }
    }
  }
}
