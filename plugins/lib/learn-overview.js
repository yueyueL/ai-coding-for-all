// Projection for /docs/learn (see plugins/pillar-overviews.js).
//
// The page typed its picks, its subjects and its situations into Markdown,
// and each list went stale the day a row was added or a page moved. Now every
// number and every entry name it prints comes from here, at build time.
//
// ONE POPULATION. Every count is taken over learning-index.json: the live
// Resources rows and nothing else (materials-index drops withdrawn ones before
// it writes the file), which is exactly what /learning filters. Each count is
// made with /learning's own rule for the link printed beside it, so "All 262
// on the Learning map" opens a map that says 262. The rules are copied from
// src/lib/learningFilter.ts, which a CommonJS plugin cannot require; each copy
// below (matchesLanguage, matches) names the function it mirrors. A filtered
// /learning link needs JavaScript (the map reads its address after mount);
// the page says so in a <noscript> note (LearnScriptNote).
//
// ORDER IS STATED, NOT JUDGED. Lists are ordered by facts a reader can check
// (an editor's pick, a published usage number, level, cost, a shelf's named
// starting points, the name), never by a score, and the page's "How we chose"
// prints the same rules and the same limits (LIMITS) this file applies.
//
// Shelf keys are never typed here (scripts/test-shelf-key-literals.mjs): the
// shelves, their groups and their pages all come from the generated files.

const {MADE_BY_VALUES, MADE_BY_PHRASES} = require('./made-by');
const {languageGroupKey} = require('./language-key');

/** How many of each list the page shows before its "Show all" or its link.
 * The page's "How we chose" prints these, so the rule it states is the rule
 * applied. */
const LIMITS = {
  startHere: 6,
  perKind: 5,
  languages: 12,
};

const LEARNING = '/learning';
const NON_ENGLISH = 'non-en';
const ENGLISH = /^en(-|$)/i;

/** /learning's parameters in the order learningSearchFromState writes them
 * (QUERY_PARAMS in src/lib/learningFilter.ts), so a link here is the address
 * the map itself would show for the same filters. */
const PARAM_ORDER = ['q', 'kind', 'topic', 'level', 'cost', 'scope', 'language', 'skill', 'about', 'maker'];

function learningHref(query) {
  const params = PARAM_ORDER.filter((key) => query[key]).map((key) => `${key}=${encodeURIComponent(query[key])}`);
  return params.length > 0 ? `${LEARNING}?${params.join('&')}` : LEARNING;
}

/** matchesLanguage in src/lib/learningFilter.ts: `non-en` is any code that is
 * not English; any other value matches its own code and every code that
 * extends it (pt matches pt-BR, sr matches sr-Cyrl), whatever the case. */
function matchesLanguage(item, language) {
  const langs = item.langs ?? [];
  if (language === NON_ENGLISH) return langs.some((code) => !ENGLISH.test(code));
  const wanted = language.toLowerCase();
  return langs.some((code) => {
    const value = code.toLowerCase();
    return value === wanted || value.startsWith(`${wanted}-`);
  });
}

/** filterLearning in src/lib/learningFilter.ts, for the parameters this page
 * links with. */
function matches(item, query) {
  if (query.kind && item.shelf !== query.kind) return false;
  if (query.topic && !(item.topics ?? []).includes(query.topic)) return false;
  if (query.level && item.level !== query.level) return false;
  if (query.cost && item.cost !== query.cost) return false;
  if (query.maker && item.madeBy !== query.maker) return false;
  if (query.language && !matchesLanguage(item, query.language)) return false;
  return true;
}

/** A link into /learning and the number of rows it opens: {href, count}. */
function handoff(items, query) {
  return {href: learningHref(query), count: items.filter((item) => matches(item, query)).length};
}

/** compareNamesForRender in src/lib/landscapeFilter.ts: code units, not
 * collation, so Node and every browser agree; case folded first so "aider"
 * sits beside "Aider"; the raw string breaks a tie. */
function compareNames(a, b) {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA !== lowerB) return lowerA < lowerB ? -1 : 1;
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareIds(a, b) {
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** An editor's pick: a row with an authored landmark or recommendedFor line
 * (the explore model's rule, plugins/lib/explore-model.js). */
const isPick = (item) => Boolean(item.landmark || item.recommendedFor);

const otherLanguages = (item) => (item.langs ?? []).filter((code) => !ENGLISH.test(code));

/** Taught or written only in languages other than English: its recorded
 * languages name none of English (the explore model's `nonEnglish`). */
const onlyOtherLanguages = (item) => (item.langs ?? []).length > 0 && otherLanguages(item).length === item.langs.length;

/** What the page needs to name and link a row, nothing to draw a card from.
 * The link is ours, so it works without JavaScript: the row's own page when
 * this site has written one, else its entry on its shelf's page. */
function entryOf(item, extra = {}) {
  const others = otherLanguages(item);
  return {
    id: item.id,
    name: item.name,
    href: item.onSite?.[0]?.permalink ?? item.permalink,
    logo: item.logo ?? null,
    // Its shelf, for the icon a row without a logo draws (src/lib/entryGlyph.ts).
    shelf: item.shelf ?? null,
    level: item.level ?? null,
    cost: item.cost ?? null,
    // The codes go only when a language tag will show (LanguageTag prints
    // nothing for an English-only row); `lang` marks the name's script, as
    // /learning marks it (its first code that is not English).
    langs: others.length > 0 ? item.langs : null,
    lang: others[0] ?? null,
    ...extra,
  };
}

/** The id Markdown gave the group's heading when the page typed it (the
 * slugger's rule: lower case, punctuation dropped, spaces to hyphens), so
 * "Courses & lessons" keeps #courses--lessons and old links still land. */
function headingId(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/** A relabelled group keeps the id readers already link to: the key is the
 * address, the label only a name. "Guides, references & evidence" became
 * "Guides, docs & research" on 2026-11-11. */
const GROUP_HEADING_IDS = {
  'reference-evidence': 'guides-references--evidence',
};

// ---------------------------------------------------------------------------
// The sections.

/**
 * Every kind of material, in the Landscape's groups. Each kind: its first
 * rows, Featured first (an editor's highlight), then widely used (a published
 * usage number in landscape.json's `adoption`, which learning-index.json does
 * not carry), then newcomer level, then free, then a starting point the
 * kind's own page names (routeStart), then by name.
 *
 * CHANGED 2026-10-31 (terms round): Featured and widely used were one tier
 * ("well-known"), which treated an editorial judgement and a usage number as
 * the same thing; the owner asked that they never be. They are two tiers now,
 * Featured first.
 */
function projectKinds({items, shelves, category, sectionPages, adopted}) {
  const tiers = (item) => [
    isPick(item) ? 0 : 1,
    adopted.has(item.id) ? 0 : 1,
    item.level === 'newcomer' ? 0 : 1,
    item.cost === 'free' ? 0 : 1,
    item.routeStart ? 0 : 1,
  ];
  const compare = (a, b) => {
    const ta = tiers(a);
    const tb = tiers(b);
    for (let index = 0; index < ta.length; index += 1) {
      if (ta[index] !== tb[index]) return ta[index] - tb[index];
    }
    return compareNames(a.name, b.name) || compareIds(a, b);
  };
  const pagesHosting = {};
  for (const page of Object.values(sectionPages)) pagesHosting[page] = (pagesHosting[page] ?? 0) + 1;

  const groupKeys = new Set(category.groups.map((group) => group.key));
  const stray = shelves.filter((shelf) => !groupKeys.has(shelf.group)).map((shelf) => shelf.key);
  if (stray.length > 0) {
    throw new Error(
      `learn-overview: ${stray.join(', ')} ${stray.length === 1 ? 'is' : 'are'} in no group of the ` +
        `'${category.key}' category, so /docs/learn would leave ${stray.length === 1 ? 'it' : 'them'} out.`,
    );
  }

  return category.groups
    .map((group) => ({
      key: group.key,
      id: GROUP_HEADING_IDS[group.key] ?? headingId(group.label),
      label: group.label,
      description: group.description ?? null,
      shelves: shelves
        .filter((shelf) => shelf.group === group.key)
        .map((shelf) => {
          const page = sectionPages[shelf.key];
          if (!page) {
            throw new Error(`learn-overview: shelf '${shelf.key}' has no page in shelf-section-pages.json.`);
          }
          const rows = items.filter((item) => item.shelf === shelf.key).sort(compare);
          const newcomerFree = handoff(items, {kind: shelf.key, level: 'newcomer', cost: 'free'});
          return {
            key: shelf.key,
            label: shelf.label,
            // A page that hosts several kinds takes the reader to this one.
            page: pagesHosting[page] > 1 ? `${page}#shelf-${shelf.key}` : page,
            all: handoff(items, {kind: shelf.key}),
            newcomerFree: newcomerFree.count > 0 ? newcomerFree : null,
            items: rows.slice(0, LIMITS.perKind).map((item) => entryOf(item)),
          };
        }),
    }))
    .filter((group) => group.shelves.length > 0);
}

/**
 * "Start here": the Featured rows that are newcomer level and free. Picks a
 * reader of this English page can read come first, then those taught only in
 * another language (the explore model's rule); in each of those two lists,
 * one pick of each kind in turn, in the page's order of kinds, so the first
 * few are not all courses; within a kind, its page's starting points, then by
 * name. LearnHowWeChose says the same in words.
 */
function projectStartHere({items, kinds}) {
  const kindOrder = kinds.flatMap((group) => group.shelves.map((shelf) => ({key: shelf.key, label: shelf.label})));
  const picks = items.filter((item) => isPick(item) && item.level === 'newcomer' && item.cost === 'free');
  const withinKind = (a, b) => (a.routeStart ? 0 : 1) - (b.routeStart ? 0 : 1) || compareNames(a.name, b.name) || compareIds(a, b);
  const inTurn = (rows) => {
    const queues = kindOrder.map((kind) => rows.filter((row) => row.shelf === kind.key).sort(withinKind));
    const out = [];
    for (let turn = 0; queues.some((queue) => turn < queue.length); turn += 1) {
      for (const queue of queues) if (turn < queue.length) out.push(queue[turn]);
    }
    return out;
  };
  const ordered = [...inTurn(picks.filter((item) => !onlyOtherLanguages(item))), ...inTurn(picks.filter(onlyOtherLanguages))];
  const labels = Object.fromEntries(kindOrder.map((kind) => [kind.key, kind.label]));
  // The page prints recommendedFor after "Recommended for:", so only that
  // line goes there. A pick with only a landmark (none today) sends it as
  // `why`, which the page prints under the maps' own label for a landmark.
  return ordered.map((item) =>
    entryOf(item, {
      kind: labels[item.shelf],
      ...(item.recommendedFor ? {recommendedFor: item.recommendedFor} : {why: item.landmark}),
    }),
  );
}

/** Every topic a row carries, with what /learning?topic= shows. The page
 * lists every topic in TOPIC_LABELS order, with its label, its ordered route
 * and its area guide, from the TypeScript modules this plugin cannot require;
 * a topic no row carries gets no count there, and still its guide. */
function projectTopics(items) {
  const keys = [...new Set(items.flatMap((item) => item.topics ?? []))].sort();
  return Object.fromEntries(keys.map((key) => [key, handoff(items, {topic: key})]));
}

/**
 * Our own guides by situation, from entries.json: the pages in docs/learn's
 * `collections` folder in their menu order, then the guides at the top of
 * docs/learn that are not a kind's own page (shelf-section-pages.json) — the
 * menu files both under "Guides by situation".
 */
function projectSituations({entries, sectionPages}) {
  const homes = new Set(Object.values(sectionPages));
  const learn = entries.filter((entry) => entry.section === 'learn');
  const byPosition = (a, b) =>
    (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) ||
    compareNames(a.title, b.title);
  const page = (entry) => ({title: entry.title, description: entry.description ?? null, href: entry.permalink});
  return {
    collections: learn.filter((entry) => entry.group === 'collections').sort(byPosition).map(page),
    guides: learn
      .filter((entry) => (entry.group ?? null) === null && !homes.has(entry.permalink))
      .sort(byPosition)
      .map(page),
  };
}

/**
 * Every language a row is recorded in, other than English, with the count
 * /learning?language=<key> shows. The keys are languageGroupKey's (a region
 * folds into its base, a script stays apart), but each is counted with the
 * map's matching rule, so `sr` counts its Cyrillic and Latin rows too, as the
 * link does. Most rows first, then by key. The page names each language with
 * MapTile's languageNames, the words every map uses.
 */
function projectLanguages(items) {
  const keys = new Set(items.flatMap((item) => otherLanguages(item).map(languageGroupKey)));
  const list = [...keys]
    .map((key) => ({key, ...handoff(items, {language: key})}))
    .filter((language) => language.count > 0)
    .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return {nonEnglish: handoff(items, {language: NON_ENGLISH}), list};
}

/** The map's own front doors: everything, for newcomers, free for newcomers,
 * by who published it (every made_by value with a row), not only English. */
function projectBrowse(items) {
  return {
    all: {href: LEARNING, count: items.length},
    newcomer: handoff(items, {level: 'newcomer'}),
    newcomerFree: handoff(items, {level: 'newcomer', cost: 'free'}),
    makers: MADE_BY_VALUES.map((value) => ({key: value, phrase: MADE_BY_PHRASES[value], ...handoff(items, {maker: value})})).filter(
      (maker) => maker.count > 0,
    ),
    nonEnglish: handoff(items, {language: NON_ENGLISH}),
  };
}

function projectLearnOverview({read}) {
  const index = read('learning-index.json');
  const landscape = read('landscape.json');
  const entries = read('entries.json');
  const sectionPages = read('shelf-section-pages.json');

  const items = index.items;
  const shelves = index.shelves;
  const shelfKeys = new Set(shelves.map((shelf) => shelf.key));
  // The pillar whose shelves /learning lists, found by its shelves rather
  // than by name.
  const category = landscape.categories.find((candidate) =>
    candidate.subcategories.some((sub) => shelfKeys.has(sub.key)),
  );
  if (!category) throw new Error('learn-overview: no landscape category holds the shelves of learning-index.json.');
  const adopted = new Set(
    category.subcategories.flatMap((sub) => sub.items.filter((item) => item.adoption).map((item) => item.id)),
  );

  const kinds = projectKinds({items, shelves, category, sectionPages, adopted});
  return {
    limits: LIMITS,
    startHere: projectStartHere({items, kinds}),
    kinds,
    topics: projectTopics(items),
    situations: projectSituations({entries, sectionPages}),
    languages: projectLanguages(items),
    browse: projectBrowse(items),
  };
}

module.exports = {projectLearnOverview, LIMITS};
