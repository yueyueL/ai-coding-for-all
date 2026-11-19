import {normalizeSearchText, relatedTokens, weightedTokens as buildWeightedTokens} from '../../plugins/lib/landscape-related.js';
import {datePassed} from './datePassed.ts';
import {isLive, DORMANT_NOTE, versionChurnOnly} from '../../plugins/lib/row-state.js';

/**
 * The /landscape text filter, extracted to a pure module so it can be TESTED.
 *
 * The function this replaces had never been executed by any script in the
 * repo, and it was broken in exactly the way a learner types: it matched the
 * query as ONE substring of name-or-summary, so every natural multi-word
 * phrase returned zero. Measured against all 978 live entries on 2026-08-03:
 *
 *     "free python course"        whole-string 0    tokenized  3
 *     "learn to code"             whole-string 0    tokenized 13
 *     "python for beginners"      whole-string 0    tokenized  1
 *     "prompt engineering course" whole-string 0    tokenized 20
 *
 * Single words worked, which is why nobody noticed: the failure lived only in
 * the phrasing a beginner uses. The site's own search benchmark could never
 * catch it either — its queries all target site routes, not landscape tiles.
 * scripts/test-landscape-filter.mjs now executes this module against the real
 * data on every `npm run check`, with those queries as controls.
 *
 * Matching rule: AND over whitespace tokens, each token a substring of the
 * haystack. Substring semantics give prefix matching for free ("intro"
 * matches "introduction"). The haystack is name + summary + shelf label +
 * topic labels, so "prompt engineering course" can match an entry whose
 * summary never says "course" but whose shelf is "Full courses" —
 * the shelf label is information the reader can see, so the filter may see it
 * too. Nothing here ranks; an entry either survives every token or does not.
 */

// Topic display labels. Single-sourced here (landscape.tsx imports them) so
// the test can build the exact haystack the page builds without importing a
// React component.
export const TOPIC_LABELS: Record<string, string> = {
  'ai-assisted-coding': 'Coding with AI',
  'prompt-engineering': 'Prompt engineering',
  'ai-agents': 'AI agents',
  'mcp-and-tools': 'MCP & tool integration',
  'llm-foundations': 'How LLMs work',
  'machine-learning': 'Machine learning',
  'model-customization': 'Model customization & post-training',
  'rag-and-data': 'RAG & retrieval',
  'ai-evaluation': 'Evaluation & benchmarks',
  'ai-safety-security': 'AI safety & security',
  'programming-foundations': 'Programming foundations',
  'web-development': 'Web development',
  'software-engineering-practice': 'Software engineering practice',
  'devops-deployment': 'Deployment & operations',
  'data-and-sql': 'Data & SQL',
  // Two topics, not one. See the note in validate-landscape.mjs: a single
  // "Accessibility" value answered two unrelated questions and served the
  // reader who most needed it worst.
  'coding-with-a-disability': 'Coding with a disability',
  'building-accessible-software': 'Building accessible software',
  'career-and-community': 'Career & community',
};

// Skill display labels: the docs/skills/ competences, as a reader would say
// them. Single-sourced here so /landscape and /learning offer one vocabulary
// for the same slugs — the select, the chip and the card all print these.
export const SKILL_LABELS: Record<string, string> = {
  'ai-assisted-code-review': 'AI-assisted code review',
  'asking-good-technical-questions': 'Asking good technical questions',
  'collaborating-with-ai-and-humans': 'Collaborating with AI and humans',
  'debugging-with-ai': 'Debugging with AI',
  'dependency-and-supply-chain-safety': 'Dependency and supply-chain safety',
  'designing-ai-boundaries': 'Designing AI boundaries',
  'evaluating-ai-outputs': 'Evaluating AI outputs',
  'git-and-version-control': 'Git and version control',
  'plan-before-you-build': 'Plan before you build',
  'prompting-and-context': 'Prompting and context',
  'studying-with-ai': 'Studying with AI',
  'testing-with-ai': 'Testing with AI',
  accessibility: 'Accessibility',
};

/**
 * THE THIRD FOLD SITE, and the one that took longest to find.
 *
 * On 2026-09-10 two copies of this function were fixed in
 * src/theme/SearchPage/index.tsx and the commit said there were "both". There
 * were three, and this is the one that matters most: it backs `matchesQuery`
 * and `itemHaystack`, which are the search boxes on ALL THREE maps and on every
 * scoped shelf landscape — the surfaces that were being described as "correct"
 * throughout, because a correctly-spelled query still finds its row.
 *
 * What was actually broken is discrimination, not matching. Ending on NFKD and
 * stripping every `\p{Mark}` treats the Japanese voiced sound marks as accents,
 * and they are letters: measured over data/landscape.json, 26 of the 31 rows
 * carrying Kana were altered — `マナビDX` folded to `マナヒdx`, `データサイエンス`
 * to `テータサイエンス`, `paizaラーニング` to `paizaラーニンク`. `コード` (code) and
 * `コート` (coat) became the same string. Devanagari, Arabic and Thai collapse
 * the same way. Both sides of the comparison were damaged identically, which is
 * exactly why nothing looked wrong.
 *
 * So: decompose, strip ONLY the Combining Diacritical Marks block — which is
 * what Latin, Greek and Cyrillic accents decompose into and all this feature
 * was ever for — then recompose with NFC.
 */

export function itemHaystack(
  item: {
    name?: string | null;
    summary?: string | null;
    topics?: string[] | null;
    cost?: string | null;
    costNote?: string | null;
    level?: string | null;
    skills?: string[] | null;
    openness?: string | null;
    modelOpenness?: string | null;
    deployment?: string | null;
    inferenceLocation?: string | null;
    /** Words a page attached to the row at load time: /landscape adds its
     * languages' English names and endonyms and the people who make it
     * (2026-09-24). Absent on the generated data the scripts score, so
     * test:entry-findability and test:landscape-deep-links measure exactly
     * what they measured before; the page can only find MORE. */
    searchExtra?: string | null;
  },
  shelfLabel: string,
  /**
   * Anything else this surface lets a reader search on. The section pages add
   * the verified teaching languages, so "Spanish" finds a course the evidence
   * says is taught in Spanish.
   */
  extra: readonly string[] = [],
): string {
  return normalizeSearchText(
    [
      item.name ?? '',
      item.summary ?? '',
      shelfLabel,
      ...(item.topics ?? []).map((key) => TOPIC_LABELS[key] ?? key),
      // These are visible filters/card labels, just like the shelf and topic.
      // Keeping them only in related-result weights hid complete answers
      // behind the ten-result recovery limit (for example "free newcomer").
      item.cost ?? '',
      item.costNote ?? '',
      item.level ?? '',
      ...(item.skills ?? []).map((key) => SKILL_LABELS[key] ?? key),
      item.openness ?? '',
      item.modelOpenness ?? '',
      item.deployment ?? '',
      item.inferenceLocation ?? '',
      item.searchExtra ?? '',
      ...extra,
    ].join(' '),
  );
}

type RelatedItem = {
  id?: string | null;
  name?: string | null;
  summary?: string | null;
  topics?: string[] | null;
  skills?: string[] | null;
  cost?: string | null;
  costNote?: string | null;
  level?: string | null;
  scope?: string | null;
  openness?: string | null;
  modelOpenness?: string | null;
  deployment?: string | null;
  inferenceLocation?: string | null;
  facts?: Array<{value?: string | null}> | null;
  /** Already-normalized residual fact tokens from the deferred search index. */
  factTokens?: string[] | null;
  searchExtra?: string | null;
};

type RelatedRecord = {
  key: string;
  item: RelatedItem;
  shelfLabel: string;
};

// Literal AND matching remains the first answer. This vocabulary is used only
// for the bounded closest-match set that fills otherwise empty result places.
// Groups describe ordinary reader paraphrases, not product aliases, so the
// matcher remains useful as the catalogue changes.
// The build-time residual index uses this exact vocabulary and weighting too.
const weightedCache = new WeakMap<RelatedItem, {
  signature: unknown[];
  weights: Map<string, number>;
}>();

export function weightedTokens(item: RelatedItem, shelfLabel: string): Map<string, number> {
  // Catalogue metadata is immutable. Only deferred facts/tokens are replaced
  // after a fetch; include their references so hydration invalidates a cache.
  const signature = [shelfLabel, item.name, item.summary, item.topics, item.skills,
    item.cost, item.costNote, item.level, item.scope, item.openness,
    item.modelOpenness, item.deployment, item.inferenceLocation, item.facts, item.factTokens];
  const cached = weightedCache.get(item);
  if (cached && signature.every((value, index) => value === cached.signature[index])) return cached.weights;
  const weights = buildWeightedTokens(item, shelfLabel, TOPIC_LABELS);
  weightedCache.set(item, {signature, weights});
  return weights;
}

/** Return at most `limit` closest IDs for a bounded related-result set. */
export function rankRelatedEntries(
  records: RelatedRecord[],
  query: string,
  limit = 10,
): string[] {
  const queryWords = relatedTokens(query);
  if (queryWords.length === 0) return [];
  const weighted = records.map((record) =>
    weightedTokens(record.item, record.shelfLabel),
  );
  const documentFrequency = new Map<string, number>();
  for (const word of queryWords) {
    documentFrequency.set(
      word,
      weighted.reduce((count, weights) => count + Number(weights.has(word)), 0),
    );
  }
  const inverseFrequency = (word: string) =>
    Math.log((records.length + 1) / ((documentFrequency.get(word) ?? 0) + 1)) + 1;
  const queryWeight = queryWords.reduce(
    (sum, word) => sum + inverseFrequency(word),
    0,
  );
  return records
    .map((record, index) => {
      const weights = weighted[index];
      const matched = queryWords.filter((word) => weights.has(word));
      // Rare reader terms such as a place, audience or distinctive benefit
      // carry more signal than catalogue-wide words such as "course". Field
      // weights still prefer a direct summary match over a buried fact.
      const score = matched.reduce(
        (sum, word) => sum + (weights.get(word) ?? 0) * inverseFrequency(word),
        0,
      ) / queryWeight;
      return {key: record.key, matched: matched.length, score, index};
    })
    .filter((result) => result.matched >= Math.min(2, queryWords.length))
    .sort((a, b) => b.matched - a.matched || b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((result) => result.key);
}

/** Select the entries the page should show for a text query.
 *
 * Literal matches remain authoritative. When they occupy fewer than
 * `relatedLimit` places, bounded related matches fill the empty places rather
 * than leaving a reader with one exact answer and hiding a second relevant
 * entry. The full catalogue remains in the server-rendered document; this is
 * only the client-side visibility decision.
 */
export function selectLandscapeQuery(
  records: RelatedRecord[],
  query: string,
  relatedLimit = 10,
): {keys: Set<string>; relatedUsed: boolean; strictCount: number} {
  const needle = query.trim();
  if (needle === '') {
    return {
      keys: new Set(records.map((record) => record.key)),
      relatedUsed: false,
      strictCount: records.length,
    };
  }
  const tokens = queryTokens(needle);
  // itemHaystack already applies the shared Unicode normalization. Do not
  // repeat that work, or normalize the same query once for every row, as
  // section counts repeat this selection over the catalogue.
  const strict = records.filter(({item, shelfLabel}) =>
    matchesNormalizedQuery(itemHaystack(item, shelfLabel), tokens),
  );
  const keys = new Set(strict.map((record) => record.key));
  if (strict.length >= relatedLimit) {
    return {keys, relatedUsed: false, strictCount: strict.length};
  }
  for (const key of rankRelatedEntries(records, needle, relatedLimit)) {
    if (keys.size >= relatedLimit) break;
    keys.add(key);
  }
  return {
    keys,
    relatedUsed: keys.size > strict.length,
    strictCount: strict.length,
  };
}

export function matchesQuery(haystack: string, query: string): boolean {
  // Look at the QUERY first. normalizeSearchText folds Unicode and case over
  // the whole haystack, and this used to
  // do that before noticing there was nothing to match. On /people's first
  // paint there is no search term and the board runs eight passes over 998
  // people, so that was ~8,000 normalisations of a ~300-character string to
  // return true. A CPU profile of hydration put 238ms in the \p{Mark} regex
  // alone.
  const tokens = queryTokens(query);
  if (tokens.length === 0) return true;
  return matchesNormalizedQuery(normalizeSearchText(haystack), tokens);
}

// Keep only the current query, rather than an unbounded history of reader
// input or a second copy of catalogue text. Public matchesQuery callers on
// the other maps benefit too; changing the query replaces the token list.
let lastQueryTokens: {query: string; tokens: readonly string[]} | undefined;
function queryTokens(query: string): readonly string[] {
  if (!lastQueryTokens || lastQueryTokens.query !== query) {
    lastQueryTokens = {query, tokens: normalizeSearchText(query).trim().split(/\s+/).filter(Boolean)};
  }
  return lastQueryTokens.tokens;
}

/** Internal only: both the haystack and tokens are already normalized. */
function matchesNormalizedQuery(haystack: string, tokens: readonly string[]): boolean {
  return tokens.every(
    (token) =>
      haystack.includes(token) ||
      matchesGluedCompound(haystack, token),
  );
}

/**
 * One split for a compound written without spaces.
 *
 * Chinese, Japanese and Korean do not put spaces between words, so a reader
 * types `编程智能体` where an English reader would type `coding agent`. Splitting
 * on whitespace gives one token, and no entry contains that exact run — measured
 * 2026-09-12, `编程智能体` and `智能体编程` both returned ZERO on every map, while
 * the spaced form `编程 智能体` found its entry. The reader meant the same thing
 * both times.
 *
 * So a spaceless token that matches nothing may split ONCE, and both halves must
 * be present. Three guards keep this from becoming a general loosening:
 *
 *  - It runs only after the plain containment test has already failed, so no
 *    query that works today can change.
 *  - Both halves must be at least two characters. A single Han character is a
 *    morpheme, not a word — `程` appears in half the corpus — and allowing it
 *    would match almost anything.
 *  - Latin tokens are excluded. They have spaces available, so a reader who
 *    meant two words typed two words, and splitting `sqlite` into `sql`+`ite`
 *    would be inventing a query nobody asked for.
 *
 * Measured against the whole catalogue: `编程智能体` and `智能体编程` each gain the
 * one entry that teaches it, and the invented compounds `量子编织`, `香蕉智能体` and
 * `编程香蕉` still return nothing. Cost is paid only by a query that already
 * failed: with no search term `matchesQuery` returns at the token check above,
 * so first paint is untouched.
 */
function matchesGluedCompound(normalizedHaystack: string, token: string): boolean {
  if (token.length < 4) return false;
  if (!/\p{L}/u.test(token) || /\p{Script=Latin}/u.test(token)) return false;
  for (let cut = 2; cut <= token.length - 2; cut += 1) {
    if (
      normalizedHaystack.includes(token.slice(0, cut)) &&
      normalizedHaystack.includes(token.slice(cut))
    ) {
      return true;
    }
  }
  return false;
}

type RenderOrderItem = {
  name: string;
  logo?: string | null;
  /**
   * Derived at build time from the shelf's `intents.groups[].starts`
   * (plugins/materials-index.js). Never authored on an entry —
   * validate-landscape.mjs rejects it in source.
   */
  routeStart?: boolean;
};

/**
 * Order two names identically in every JavaScript engine.
 *
 * `localeCompare(name, 'en')` does NOT do this, and the belief that it did
 * cost this repo the same bug twice. Passing a locale tag does not make two
 * engines agree; each brings its own ICU/CLDR collation data. Node orders
 * 极客时间 before 東京大学松尾・岩澤研究室…, and Chromium orders them the other
 * way round — so the server sent one order, the browser wanted another, and
 * React threw hydration error #418 and rebuilt the subtree for nothing.
 *
 * /language-navigator hit this on 2026-08-18 and was fixed by not sorting in
 * the browser at all. /landscape cannot do that: this comparator is shared by
 * the server render and the live filter, so it has to be deterministic
 * instead. It went red on 2026-08-22 when the UTokyo Matsuo-lab entries put
 * Japanese and Chinese names into the same tier for the first time — the
 * comparator had been wrong all along, waiting for a pair to disagree on.
 *
 * `<` on strings is code-unit comparison: spec-defined, no ICU involved, the
 * same everywhere. Lowercasing first keeps ordering human-friendly (`aider`
 * beside `Aider`, not all capitals first), and `toLowerCase` is
 * locale-independent Unicode case mapping rather than collation. The raw
 * string breaks ties so the order is total and stable.
 */
export function compareNamesForRender(a: string, b: string): number {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA !== lowerB) return lowerA < lowerB ? -1 : 1;
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Where a list opens. Not a rating, and not a claim about the world.
 *
 *   0  this site names it as a starting point on one of its routes
 *   1  a reviewed brand mark exists
 *   2  the rest
 *
 * WHAT IS DELIBERATELY GONE: `onSite`. Tier 0 used to mean "this site has
 * written a page about it", which floated 277 rows to the top of their
 * shelves — a small fraction of the courses, chosen by our writing schedule rather than
 * by anything about the courses. Whether we got round to writing a page is a
 * fact about us. The field is absent from `RenderOrderItem`, so TypeScript
 * now rejects putting it back.
 *
 * WHAT TIER 0 IS. Not "popular", not "best", not "measured" — those are
 * claims about the world, and this repo requires a published number and a
 * date for those (see `adoption` in validate-landscape.mjs). Tier 0 says only
 * that the maintainer named this entry as where to start in one intent group,
 * at most three per group, in a config file anyone can read. It is the same
 * kind of statement the "Short answer" paragraph on every overview page
 * already makes, and it is checkable inside the repo.
 *
 * Within a tier, names are ordered by `compareNamesForRender`, which is
 * engine-independent — see the note there. Logos before no-logo is a weaker
 * signal than it sounds: 43-94% of a shelf carries one, so it mostly settles
 * the tail rather than the head.
 *
 * ABOVE THESE TIERS, and deliberately not in this function: since 2026-09-08
 * /landscape partitions landmarks — entries carrying an authored `landmark`
 * sentence — to the head of each shelf before applying this comparator. That
 * partition lives in the page's `sorted` memo because it is a property of ONE
 * view (the whole-field map, where a 2x2 tile the reader is meant to find
 * would otherwise sit somewhere in the middle of 200 squares). The shelf
 * pages and every other consumer of this comparator are unchanged.
 */
export function renderOrderTier(item: RenderOrderItem): 0 | 1 | 2 {
  if (item.routeStart) return 0;
  if (item.logo) return 1;
  return 2;
}

export function compareRenderOrder(
  a: RenderOrderItem,
  b: RenderOrderItem,
): number {
  const diff = renderOrderTier(a) - renderOrderTier(b);
  if (diff !== 0) return diff;
  return compareNamesForRender(a.name, b.name);
}

/**
 * The "Published by" facet (2026-09-24): who publishes a row, from the made_by
 * vocabulary hub pages carry in front matter and map-only rows may carry as
 * `madeBy` (plugins/lib/made-by.js). 'all' means no narrowing; any other value
 * matches only rows recorded with it, so a row whose publisher nobody has
 * recorded yet is never counted as any publisher.
 */
export function madeByMatches(madeBy: string | null | undefined, filter: string): boolean {
  return filter === 'all' || madeBy === filter;
}

/** ?maker= as /landscape reads it: one of `allowed`, or 'all' for anything
 * else — a stale or hand-edited value degrades to the unfiltered map rather
 * than to a state no control can show. */
export function makerFromParam(value: string | null | undefined, allowed: readonly string[]): string {
  return value && allowed.includes(value) ? value : 'all';
}

/**
 * Task-oriented lists (/learning, shelf routes and Start here). The default
 * Landscape overview uses mapOverviewOrder instead, so a specialist task's
 * start does not become a category-wide recommendation:
 *
 *   0  a Featured row that this route also names as a start
 *   1  another Featured row
 *   2  a start this route names
 *   3  the rest
 *
 * by name within a tier, engine-independently (compareNamesForRender). The
 * logo tier of `compareRenderOrder` is gone from the maps: in a list of NAMES a
 * reader scans alphabetically, and "has a brand mark" split every list into
 * two A-to-Z runs for a reason that is a fact about the catalogue's assets.
 * `isStart` is the list's own starts (an intent group's `starts`); without it
 * the shelf-wide `routeStart` flag is used.
 */
export function mapListOrder<
  T extends {name: string; landmark?: string | null; routeStart?: boolean | null},
>(items: readonly T[], isStart?: (item: T) => boolean): T[] {
  const tier = (item: T) =>
    (item.landmark ? 0 : 2) + ((isStart ? isStart(item) : Boolean(item.routeStart)) ? 0 : 1);
  return [...items].sort((a, b) => tier(a) - tier(b) || compareNamesForRender(a.name, b.name));
}

/** Category overview order is independent of task recommendations. Featured
 * entries stay first; reviewed ordinary representatives follow in authored
 * order, then the full directory alphabetically. Adding a row or a task start
 * cannot select it for the overview. */
export function mapOverviewOrder<T extends {id: string; name: string; landmark?: string | null}>(
  items: readonly T[], overview: readonly string[],
): T[] {
  const position = new Map(overview.map((id, index) => [id, index]));
  return [...items].sort((a, b) => {
    if (Boolean(a.landmark) !== Boolean(b.landmark)) return a.landmark ? -1 : 1;
    if (!a.landmark) {
      const delta = (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity);
      if (delta) return delta;
    }
    return compareNamesForRender(a.name, b.name);
  });
}

/** The version-churn rule (a tool's `check` that only says its versions
 * move), written once in plugins/lib/row-state.js so the build plugins and
 * the pages share the function itself. */
export {DORMANT_NOTE, versionChurnOnly};

/** Rows a reader should meet last in a shelf's directory part: withdrawn,
 * closed, or a quiet `check` (on a tool, version churn alone does not count).
 * Dated windows are left in place, because the server cannot know today's
 * date and the order must not change after hydration. */
export function directoryLast(
  item: {status?: string | null; lifecycle?: string | null; lifecycleNote?: string | null},
  pillar: string | null,
): boolean {
  if (!isLive(item) || item.lifecycle === 'closed') return true;
  return item.lifecycle === 'check' && !versionChurnOnly(item, pillar);
}

/** Availability is independent of editorial significance. A cohort is a
 * schedule, not evidence of an open application window. Unknown status and
 * passed windows stay in the directory, without being suggested as a start.
 * Dated windows wait for the reader's clock; SSR never invents today's date.
 * `pillar` lets a tool's version-churn `check` count as available
 * (versionChurnOnly): until 2026-11-04 it hid Featured llama.cpp, pgvector,
 * garak and Termux, and OpenClaw, inside their shelves' folds. */
export function previewAvailable(
  item: {status?: string | null; lifecycle?: string | null; lifecycleDate?: string | null; lifecycleNote?: string | null},
  today: string | null = null,
  pillar: string | null = null,
): boolean {
  if (!isLive(item)) return false;
  if (versionChurnOnly(item, pillar)) return true;
  if (['closed', 'check', 'cohort'].includes(item.lifecycle ?? '')) return false;
  const dated = ['deadline', 'closing'].includes(item.lifecycle ?? '') && Boolean(item.lifecycleDate);
  return !dated || Boolean(today && !datePassed(item, today));
}

/* ------------------------------------------------ the Map (2026-10-31) */

/**
 * "FREE OR FREE PLAN" (`?cost=free-to-start`), the first option of the cost
 * select since the discovery round of 2026-10-30. A beginner who chooses
 * "Free" means "something I can start with for nothing", and the recorded
 * value `free` alone hid ChatGPT, Claude, Gemini and GitHub Copilot, whose
 * records say `freemium`. This is a GROUPING of three recorded values, never
 * a new claim about any row: every row it keeps still prints its own cost
 * word (Free, Free tier, Freemium). The single values stay selectable.
 */
export const FREE_TO_START = 'free-to-start';
export const FREE_TO_START_COSTS: readonly string[] = ['free', 'free-tier', 'freemium'];

/** The cost select's match, with the grouped value above. 'all' keeps all. */
export function costMatches(cost: string | null | undefined, filter: string): boolean {
  if (filter === 'all') return true;
  if (filter === FREE_TO_START) return FREE_TO_START_COSTS.includes(cost ?? '');
  return cost === filter;
}

/**
 * THE TWO TIERS of the Map, decided by data the site already publishes and
 * nothing else.
 *
 *   mark  FEATURED: an entry our editors highlight (the record's `landmark`,
 *         with `recommendedFor` and `landmarkReviewed` beside it). Drawn
 *         logo-forward, its name complete, ringed.
 *   name  everything else: a full-name row, its logo small when it has one.
 *
 * CHANGED 2026-10-31 (terms round; the owner's answer: "Editorial
 * significance and published usage numbers should not be treated as
 * equivalent… avoid making every highlighted item equally large"). Until
 * then a row with a published usage number and a logo was drawn as large as
 * a Featured one, so 87 rows were large for a number alone. Size now says
 * one thing, an editorial judgement with its reason. The two other signals
 * never change size:
 *   - WIDELY USED (isWidelyUsed): a sourced, dated usage number; said in
 *     words where the row's facts are (a Directory or search row, its card,
 *     its accessible name), always beside the number and its source.
 *   - SUGGESTED STARTING POINT: a shelf question's authored `starts`, said
 *     in that question's context (the card, the shelf routes, Start here).
 * "Has a logo" alone never promotes a row. 145 of 3,874 rows on 2026-10-31.
 */
export function isMark(item: {landmark?: string | null}): boolean {
  return Boolean(item.landmark);
}

/**
 * "WIDELY USED": the row carries a published usage number with its source
 * and the day we checked it (`adoption`; scripts/validate-landscape.mjs
 * refuses one under its signal's floor or without {url, checked}). The only
 * thing on the map that may be called widely used, and never a reason to
 * draw a row larger (isMark). Absence means "not measured", never "not used".
 */
export function isWidelyUsed(item: {adoption?: unknown}): boolean {
  const adoption = item.adoption as {value?: unknown; evidence?: {url?: unknown; checked?: unknown}} | null | undefined;
  return Boolean(
    adoption &&
      typeof adoption.value === 'number' &&
      typeof adoption.evidence?.url === 'string' &&
      typeof adoption.evidence?.checked === 'string',
  );
}

/** Partition an already ordered list into Featured marks and ordinary names,
 * preserving the caller's order. This chooses no recommendation policy. */
export function splitTiers<T extends {landmark?: string | null}>(
  items: readonly T[],
): {marks: T[]; names: T[]} {
  const marks: T[] = [];
  const names: T[] = [];
  for (const item of items) (isMark(item) ? marks : names).push(item);
  return {marks, names};
}

/**
 * "NAMES THAT MATCH": the rows whose NAME holds every word typed, best first —
 * the exact name, then a name that starts with it, then one with a word that
 * starts with it, then anywhere; shorter names first within each, then A to Z.
 * At most `max`. Relevance by the name only, so typing "colab" puts Google
 * Colab first rather than wherever map order left it (5.4 phone screens down
 * before this). No popularity, no invented ranking.
 */
export function nameMatches<T extends {name: string}>(items: readonly T[], query: string, max = 5): T[] {
  const needle = normalizeSearchText(query).trim().replace(/\s+/g, ' ');
  if ([...needle].length < 2) return [];
  const words = needle.split(' ');
  const escaped = needle.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const wordStart = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, 'u');
  const scored: {item: T; rank: number}[] = [];
  for (const item of items) {
    const name = normalizeSearchText(item.name);
    if (!words.every((word) => name.includes(word))) continue;
    const rank = name === needle ? 0 : name.startsWith(needle) ? 1 : wordStart.test(name) ? 2 : 3;
    scored.push({item, rank});
  }
  return scored
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.item.name.length - b.item.name.length ||
        compareNamesForRender(a.item.name, b.item.name),
    )
    .slice(0, max)
    .map((entry) => entry.item);
}

/**
 * The rows whose name IS what was typed, case and accents apart. A broad
 * answer (more matches than the results view holds) still opens with these:
 * "Claude Code" matches 113 rows that mention it, and the tool itself sat
 * third in map order, under the first screen (review 2026-11-19).
 */
export function exactNameMatches<T extends {name: string}>(items: readonly T[], query: string): T[] {
  const needle = normalizeSearchText(query).trim().replace(/\s+/g, ' ');
  if ([...needle].length < 2) return [];
  return items.filter((item) => normalizeSearchText(item.name).trim().replace(/\s+/g, ' ') === needle);
}

/** Words that say nothing about WHICH shelf a reader means: cost words are a
 * filter, and the rest are the glue of a phrase. */
const SHELF_QUERY_STOP = new Set([
  'free', 'the', 'and', 'for', 'with', 'my', 'your', 'a', 'an', 'of', 'to', 'in', 'on', 'ai', 'tool', 'tools',
  'best', 'good', 'how', 'what', 'where',
]);

/**
 * "SHELVES WITH THAT NAME": the shelves whose LABEL holds a word typed, in
 * the singular or the plural — "gpu" finds both GPU shelves, "notebook" the
 * Notebooks shelf, "editor" the three editor shelves. Words of three letters
 * or more, minus SHELF_QUERY_STOP. Most words matched first, then map order.
 * At most `max`. A category is something a reader names, and before this a
 * shelf could only be found by scrolling to it.
 */
export function shelfMatches<T extends {label: string}>(shelves: readonly T[], query: string, max = 4): T[] {
  const words = normalizeSearchText(query)
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => (word.length > 3 ? word.replace(/(?:es|s)$/, '') : word))
    .filter((word) => [...word].length >= 3 && !SHELF_QUERY_STOP.has(word));
  if (words.length === 0) return [];
  return shelves
    .map((shelf, index) => {
      const label = normalizeSearchText(shelf.label);
      return {shelf, index, hits: words.filter((word) => label.includes(word)).length};
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.index - b.index)
    .slice(0, max)
    .map((entry) => entry.shelf);
}
