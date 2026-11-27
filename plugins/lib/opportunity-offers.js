'use strict';

// The Opportunity Navigator's offers: one row per free or low-cost route, with
// the words a reader decides on — what you get, who qualifies, how to apply,
// where, when, the limits — each in the record's own words with the page it
// came from and the day it was checked (discovery round, 2026-10-30).
//
// NOTHING HERE IS WRITTEN BY HAND. Every sentence is a record's: a map row's
// sourced `facts[]` (data/landscape-source, joined into landscape-facts.json),
// or an authored page's `description` and front-matter `access`. Every link is
// the catalogue's: the row's official URL, the tool guides that already list
// the offer (reversed), the organization page whose reviewed membership holds
// it. The only editorial tables are KIND_FOR_SHELF / KIND_FOR_TRACK below,
// which say where a row sits by what it gives, and they are site words over
// the shelves' own grouping — not a judgement of any row.
//
// Pure CommonJS: plugins/opportunity-pages.js runs it at build time and
// scripts/test-opportunity-pages.mjs runs it on fixtures and on the build's
// own data.

const {needFor, rowId} = require('./navigator-need');
const {AGE_LIMIT, eligibilitySentences} = require('./tool-limits');

/**
 * The Navigator's own scope (CLASSIFIED in the page until 2026-10-30): a
 * settled free or low-cost route. Plain paid, unknown-cost and retired rows
 * stay on /landscape, whose job is coverage rather than access.
 */
function isClassified(entry) {
  return (
    entry.access !== null &&
    entry.access !== undefined &&
    entry.cost !== null &&
    entry.cost !== undefined &&
    entry.cost !== 'paid' &&
    entry.cost !== 'unknown' &&
    entry.access.status !== 'retired'
  );
}

/**
 * What a reader receives, in the order a newcomer asks for it. The label is
 * the site's; which row sits where is its shelf's and its track's.
 */
const KINDS = [
  {key: 'tools', label: 'Tools and plans'},
  {key: 'compute', label: 'Cloud and computing'},
  {key: 'models', label: 'Model and API access'},
  {key: 'learning', label: 'Courses and training'},
  {key: 'experience', label: 'Internships and placements'},
  {key: 'compete', label: 'Competitions and hackathons'},
  {key: 'money', label: 'Funding'},
  {key: 'people', label: 'Communities and campus roles'},
];
const KIND_KEYS = KINDS.map((kind) => kind.key);

/** A shelf whose rows all give one kind of thing. */
const KIND_FOR_SHELF = {
  'developer-memberships': 'tools',
  'cloud-compute-gpu': 'compute',
  'research-computing': 'compute',
  'model-api-access': 'models',
  'sponsored-training': 'learning',
  'bootcamps-apprenticeships': 'learning',
  'funding-grants': 'money',
  'fellowships-mentorships': 'experience',
  'competitions-hackathons': 'compete',
  'communities-networks': 'people',
};

/**
 * Shelves that group by who you are, so what you get is the row's track.
 * scripts/test-opportunity-pages.mjs fails when one of these shelves gains a
 * track this table does not name, so a new kind of student offer is placed
 * by a person, not by a fallback.
 */
const KIND_FOR_TRACK = {
  'student-programmes': {
    'student-tool-plans': 'tools',
    'cloud-credits': 'compute',
    'student-course-access': 'learning',
    'campus-ambassador-roles': 'people',
  },
  'educator-programmes': {
    'classroom-tool-plans': 'tools',
    'school-and-institution-programmes': 'tools',
    'educator-training-and-roles': 'learning',
  },
  'startup-research-credits': {
    'cloud-credits': 'compute',
    'data-platform-credits': 'compute',
    'accelerator-programmes': 'compute',
    'model-api-credits': 'models',
    'research-model-access': 'models',
    'research-tool-plans': 'tools',
    'product-credits': 'tools',
    'nonprofit-product-credits': 'tools',
  },
  // One funding track is compute, whatever the funder calls it.
  'funding-grants': {'compute-and-credits': 'compute'},
};

/** Tools pages: hosting, data and local models are computing; the rest are tools. */
const KIND_FOR_TOOL_FOLDER = {
  'hosting-deployment': 'compute',
  'backend-data': 'compute',
  'local-models': 'compute',
};

/** Authored pages on no shelf, by their docs folder or slug. */
const KIND_FOR_FOLDER = {
  students: 'tools',
  educators: 'tools',
  'model-apis': 'models',
  'cloud-compute': 'compute',
  memberships: 'tools',
  'open-source-maintainers': 'tools',
  credits: 'compute',
  'free-training': 'learning',
  bootcamps: 'learning',
  'find-a-paid-tech-apprenticeship': 'learning',
  'funding-grants': 'money',
  'who-pays-for-a-postgraduate-degree': 'money',
  'fellowships-mentorships': 'experience',
  'competitions-hackathons': 'compete',
  communities: 'people',
};

/** What a row gives, from its shelf and track; never null. */
function kindFor(entry, item) {
  if (entry.section === 'learn') return 'learning';
  if (entry.section === 'tools') return KIND_FOR_TOOL_FOLDER[entry.group ?? ''] ?? 'tools';
  const shelf = entry.shelf ?? null;
  const track = item?.track ?? null;
  if (shelf && KIND_FOR_TRACK[shelf]?.[track]) return KIND_FOR_TRACK[shelf][track];
  if (shelf && KIND_FOR_SHELF[shelf]) return KIND_FOR_SHELF[shelf];
  const slug = entry.permalink.split('#')[0].split('/').filter(Boolean).pop();
  return KIND_FOR_FOLDER[entry.group ?? ''] ?? KIND_FOR_FOLDER[slug] ?? 'tools';
}

/**
 * The shelf's reader question a row answers: the first of its shelf's intent
 * groups whose tracks (and costs, when the group names them) include the
 * row's — the same match data/landscape-source's `intents.groups[].match`
 * states for the shelf page.
 */
function questionFor(entry, item, shelves) {
  const shelf = shelves[entry.shelf ?? ''];
  if (!shelf || !item?.track) return null;
  const group = shelf.groups.find(
    (candidate) =>
      (candidate.tracks ?? []).includes(item.track) && (!candidate.costs || candidate.costs.includes(entry.cost)),
  );
  return group ? {key: `${entry.shelf}/${group.key}`, text: group.question} : null;
}

/** The fact kinds a reader decides on, in the order the open row shows them. */
const FACT_KINDS = ['benefit', 'eligibility', 'application', 'region', 'deadline', 'commitment'];

function pickFacts(list) {
  const out = {};
  for (const fact of list ?? []) {
    if (!FACT_KINDS.includes(fact.kind) || out[fact.kind] || typeof fact.value !== 'string') continue;
    out[fact.kind] = {
      text: fact.value.trim(),
      ...(fact.url ? {url: fact.url} : {}),
      ...(fact.checked ? {checked: fact.checked} : {}),
    };
  }
  return out;
}

/** "Invitation only", a list of participating schools: who qualifies is a
 * named set, not a status. Measured on the 724 rows 2026-10-30. */
const INVITE_LIMIT = /\binvit(?:ation|e)[- ]only\b|\bby invitation\b/i;
const INSTITUTION_LIMIT =
  /\b(?:participating|listed|selected|partner|eligible) (?:universit(?:y|ies)|schools?|institutions?|colleges?|campuses)\b/i;
/** A place left out of a wide scope: "Worldwide except the Greater China
 * region", "Global except legally restricted jurisdictions", "not available
 * in …". */
const COUNTRY_EXCEPT = /\b(?:worldwide|global|all countries|anywhere)\b[^.;]{0,40}?\bexcept\b|\bnot (?:open|available) (?:to [a-z ]{1,30} )?in\b/i;
/** A group stated as the only one: "only open to undergraduate CS students
 * in the US and Canada", "only available to refugees". */
const ONLY_FOR = /\bonly (?:open|available) to\b/i;
/** "(18+; local work authorization)" — an age as a clause of its own, which
 * tool-limits' AGE_LIMIT leaves out on purpose ("15+ providers", "macOS
 * 14+"): only before a clause break, never before a word. */
const AGE_PLUS = /(?:^|[\s(])1[3-9]\+(?=[;,)]|\.?$)/;

/**
 * The limits a reader acts on before applying, as kinds, for the closed
 * row's "Limits apply": a recorded country exclusion, an age (tool-limits.js's
 * AGE_LIMIT, the tool header's test), a place cut out of a wide scope, an
 * invitation, a fixed list of institutions, or one group "only" — read from
 * the record's eligibility, its region and an
 * authored page's access sentence. The words themselves are shown when the
 * row opens; this only says that there are some, so a clamped line never
 * hides one (DESIGN.md, Opportunity Navigator 2).
 */
function limitKinds(access, facts, accessProse) {
  const kinds = [];
  if ((access.excludedCountries ?? []).length > 0) kinds.push('excluded');
  const texts = [facts.eligibility?.text, facts.region?.text, access.region, accessProse].filter(Boolean);
  const sentences = texts.flatMap((text) => eligibilitySentences(text));
  if (sentences.some((sentence) => AGE_LIMIT.test(sentence) || AGE_PLUS.test(sentence))) kinds.push('age');
  if (texts.some((text) => COUNTRY_EXCEPT.test(text))) kinds.push('country');
  if (texts.some((text) => INVITE_LIMIT.test(text))) kinds.push('invite');
  if (texts.some((text) => INSTITUTION_LIMIT.test(text))) kinds.push('institutions');
  if (texts.some((text) => ONLY_FOR.test(text))) kinds.push('only');
  return kinds;
}

/* ------------------------------------------------------------------------
 * Who / Where / When, as tokens (whole-site round, 2026-11-11). The closed
 * row printed the region sentence cut to one line: 685 of 747 rows ended in
 * "…" ("Students enrolled in an associate or bachelo…"), so a reader could
 * not see where an offer applies without opening it. These are short facts
 * projected from the same record — never new claims — and the full sentences
 * stay in the open row. Words are the page's (src/components/OpportunityViews):
 * this file says WHICH fact holds, so the build and every page agree.
 * ---------------------------------------------------------------------- */

const {whereToken} = require('./access-countries');
const {cohortDateMeans} = require('./dated-windows');

/** The record's words about a payment card, from every sentence it holds. */
const CARD_NOT_REQUIRED =
  /\bno (?:credit |payment )?card\b|\bwithout (?:a )?(?:credit )?card\b|\b(?:needs?|requires?) no (?:credit card|payment method|card|fee, commitment or credit card)\b|\bno (?:credit card|payment method|card)(?: or [a-z ]+)? (?:is |are )?(?:required|needed|requested)\b|\bno (?:payment or credit card|fee, commitment or credit card)\b|\bno (?:credit card|card) and no\b/i;
const CARD_REQUIRED =
  /\b(?:requires?|needs?|need) (?:a |an )?(?:valid |verified |qualifying )?(?:payment method|credit card)\b|\b(?:a )?valid payment method (?:is )?(?:required|is part of account setup)\b|\bpayment method is required\b|\badd a valid credit card\b|\ba credit card to create\b|\bmust have a valid payment method\b|\bkeep a valid payment method\b|\bsupplying billing information and a payment method\b/i;

/** 'not-required' or 'required' when the record says which; null when it is
 * silent (the page says "not stated", never a guess). A record that says
 * both (two plans) says nothing we can shorten. */
function cardFact(texts) {
  const text = texts.filter(Boolean).join(' ');
  const not = CARD_NOT_REQUIRED.test(text);
  const required = CARD_REQUIRED.test(text);
  if (not && !required) return 'not-required';
  if (required && !not) return 'required';
  return null;
}

/** A student offer that the record says is free, or a discount; null when it
 * says neither plainly ("Student offer" stays). */
const STUDENT_DISCOUNT = /\bdiscount|\d+ ?% off\b|\bhalf(?:-| )price\b|\bstudent[- ]rate\b|(?:US)?\$ ?\d[\d.,]* (?:a|per|\/) ?(?:month|year|mo)\b|\b\d[\d.,]* (?:yuan|euros?|pounds?|reais) (?:a|per) year\b|\binstead of\b/i;
const STUDENT_FREE = /\bfree\b|\bat no cost\b|\bno charge\b|\bcomplimentary\b|\bwaived\b|\bno-cost\b/i;
function studentKind(cost, text) {
  if (cost !== 'student' || !text) return null;
  if (STUDENT_DISCOUNT.test(text)) return 'discount';
  if (STUDENT_FREE.test(text)) return 'free';
  return null;
}

/** "https://education.github.com/pack" — the URL a reader applies at. */
function officialFor(entry, item) {
  const isPage = !entry.permalink.includes('#');
  if (isPage && entry.source) return entry.source;
  return item?.officialUrl ?? item?.primarySourceUrl ?? entry.source ?? entry.homepage ?? null;
}

/**
 * Index the joined landscape (materials-index's landscape.json) by id, and
 * the shelves' reader questions by shelf key.
 */
function indexLandscape(landscape) {
  const items = new Map();
  const shelves = {};
  for (const category of landscape?.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      const groups = (shelf.intents?.groups ?? []).map((group) => ({
        key: group.key,
        question: group.question,
        hint: group.hint ?? null,
        tracks: group.match?.track ?? [],
        costs: group.match?.cost ?? null,
        starts: group.starts ?? [],
      }));
      if (category.key === 'opportunities') shelves[shelf.key] = {label: shelf.label, note: shelf.intents?.note ?? null, groups};
      for (const item of shelf.items ?? []) if (item.id && !items.has(item.id)) items.set(item.id, {...item, shelf: shelf.key});
    }
  }
  return {items, shelves};
}

/**
 * The tool guides that list each offer, reversed: offer id → guides, from the
 * modules plugins/lib/tool-experience.js builds for every tool guide (the
 * guide's own `offers`, authored links on its page). The guide's `learning`
 * is the count of tutorials, courses and guides it links. The page says
 * "Related tool guide" (terms round, 2026-10-31; it said "Used with"): the
 * relationship recorded is that the guide links the offer — as an access
 * route, or as an alternative (the Hugging Face Spaces guide links Kaggle
 * Notebooks for training) — not that the two are used together, and the
 * offer's benefit may differ from the tool's own plan.
 */
function guidesByOffer(toolGuideModules) {
  const out = new Map();
  for (const module of toolGuideModules ?? []) {
    const guide = module?.data ?? module;
    if (!guide?.href) continue;
    for (const offer of guide.offers ?? []) {
      const id = String(offer.id ?? '').replace(/^entry:/, '');
      if (!id) continue;
      const list = out.get(id) ?? [];
      if (!list.some((item) => item.href === guide.href)) {
        list.push({label: guide.label, href: guide.href, learning: (guide.learning ?? []).length});
      }
      out.set(id, list);
    }
  }
  return out;
}

/**
 * The organization whose reviewed /made-by membership holds a row: the
 * Explore model's organization nodes (their `children`, the same list
 * /made-by renders). A row two organizations hold names neither.
 */
function makersByRow(organizationNodes) {
  const out = new Map();
  for (const node of organizationNodes ?? []) {
    const slug = String(node.href ?? '').match(/^\/made-by\/([^/#?]+)$/)?.[1];
    if (!slug) continue;
    for (const child of node.children ?? []) {
      const id = String(child).replace(/^entry:/, '');
      out.set(id, out.has(id) && out.get(id)?.slug !== slug ? null : {slug, label: node.maker ?? node.label});
    }
  }
  for (const [id, value] of out) if (value === null) out.delete(id);
  return out;
}

/**
 * One offer, from a navigator row and what the catalogue joins to it.
 *
 * @param entry  a row of opportunity-navigator-entries.json
 * @param ctx    {items, shelves, facts, guides, makers, docSource}
 */
function projectOffer(entry, ctx) {
  const id = rowId(entry);
  const isPage = !entry.permalink.includes('#');
  // A page's row id is its slug; its map row lists the page in `onSite`. An
  // id that names some other row is not that page's record.
  let item = ctx.items.get(id) ?? null;
  if (item && isPage && (item.onSite ?? []).length > 0 && !item.onSite.some((page) => (page.permalink ?? page) === entry.permalink)) {
    item = null;
  }
  const facts = pickFacts(ctx.facts[item?.id ?? ''] ?? item?.facts);
  const accessProse = isPage ? ctx.frontMatter(entry.permalink, 'access') : null;
  const access = {
    region: entry.access.region ?? '',
    countries: entry.access.countries ?? [],
    ...((entry.access.excludedCountries ?? []).length > 0 ? {excludedCountries: entry.access.excludedCountries} : {}),
    audience: entry.access.audience ?? [],
    status: entry.access.status ?? null,
    account: entry.access.account ?? null,
    deadline: entry.access.deadline ?? null,
  };
  const get = facts.benefit ?? {text: entry.description ?? item?.summary ?? ''};
  const who = facts.eligibility ?? (accessProse ? {text: accessProse} : null);
  const tools = ctx.guides.get(id) ?? (item ? ctx.guides.get(item.id) : undefined) ?? [];
  const maker = ctx.makers.get(id) ?? null;
  const contentLanguage = (entry.languages ?? []).find((code) => code !== 'en');
  const card = cardFact([get.text, facts.eligibility?.text, facts.application?.text, facts.commitment?.text, facts.region?.text, access.region, accessProse]);
  const student = studentKind(entry.cost, get.text);
  // A cohort's date says what it is only in its note (dated-windows).
  const means = access.status === 'cohort' && access.deadline
    ? cohortDateMeans(item?.lifecycleNote ?? facts.deadline?.text ?? accessProse, String(access.deadline).slice(0, 10))
    : null;
  // A dated window its own evidence dates Anywhere on Earth: the test and the
  // record /closing-soon read (dated-windows datedWindows), so the two pages
  // give it the same extra day.
  const aoe = item !== null && /^\s*\d{4}-\d{2}-\d{2}/.test(String(access.deadline ?? ''))
    && Boolean(ctx.anywhereOnEarth(item.facts?.length ? item : {...item, facts: ctx.facts[item.id] ?? []}));
  const offer = {
    id,
    title: entry.title,
    permalink: entry.permalink,
    section: entry.section,
    group: entry.group ?? null,
    shelf: entry.shelf ?? null,
    shelfGroup: entry.shelfGroup ?? null,
    level: entry.level ?? null,
    cost: entry.cost,
    ...(contentLanguage ? {lang: contentLanguage} : {}),
    access,
    checked: entry.accessChecked ?? entry.lastChecked ?? null,
    ...(item?.logo ? {logo: item.logo} : {}),
    official: officialFor(entry, item),
    kind: kindFor(entry, item),
    need: needFor(entry),
    question: questionFor(entry, item, ctx.shelves),
    get,
    ...(who ? {who} : {}),
    // Access prose is how to get it, not who qualifies (LFX: "Create an LFX
    // profile and apply to up to three programs per term").
    ...(who && !facts.eligibility ? {whoFrom: 'access'} : {}),
    ...(facts.application ? {how: facts.application} : {}),
    ...(facts.region ? {whereText: facts.region} : {}),
    ...(facts.deadline ? {whenText: facts.deadline} : {}),
    ...(facts.commitment ? {limits: facts.commitment} : {}),
    flags: limitKinds(access, facts, accessProse),
    where: whereToken(access),
    ...(means ? {dateMeans: means} : {}),
    ...(aoe ? {aoe: true} : {}),
    ...(card ? {card} : {}),
    ...(student ? {studentKind: student} : {}),
    ...(entry.landmark && entry.recommendedFor
      ? {pick: {reason: entry.recommendedFor, ...(entry.landmarkReviewed ? {reviewed: entry.landmarkReviewed} : {})}}
      : {}),
    ...(entry.start ? {start: entry.start} : {}),
    ...(entry.assistive ? {assistive: true} : {}),
    ...(tools.length > 0 ? {tools} : {}),
    ...(maker ? {maker} : {}),
  };
  return offer;
}

/**
 * Every offer, in the navigator rows' order.
 *
 * @param {{rows: object[], landscape: object, facts: Record<string, object[]>,
 *   toolGuides?: object[], organizations?: object[],
 *   frontMatter?: (permalink: string, field: string) => string | null,
 *   anywhereOnEarth?: (item: object) => boolean}} input  anywhereOnEarth is
 *   scripts/lib/deadline-clock.mjs's statesAnywhereOnEarth, passed in by the
 *   plugin as time-pages passes it to datedWindows
 */
function projectOffers({rows, landscape, facts = {}, toolGuides = [], organizations = [], frontMatter = () => null, anywhereOnEarth = () => false}) {
  const {items, shelves} = indexLandscape(landscape);
  const ctx = {items, shelves, facts, guides: guidesByOffer(toolGuides), makers: makersByRow(organizations), frontMatter, anywhereOnEarth};
  return {offers: rows.filter(isClassified).map((entry) => projectOffer(entry, ctx)), shelves};
}

/** The closed row's fields only, for the landing page's complete catalogue:
 * no open-state facts, which the need views load on demand. */
function slimOffer(offer) {
  const {who, how, whereText, whenText, limits, tools, maker, group, shelf, shelfGroup, question, ...rest} = offer;
  void who, how, whereText, whenText, limits, tools, maker, group, shelf, shelfGroup, question;
  return {...rest, get: {text: offer.get.text}};
}

module.exports = {
  KINDS,
  KIND_KEYS,
  KIND_FOR_SHELF,
  KIND_FOR_TRACK,
  KIND_FOR_TOOL_FOLDER,
  KIND_FOR_FOLDER,
  FACT_KINDS,
  INVITE_LIMIT,
  INSTITUTION_LIMIT,
  COUNTRY_EXCEPT,
  ONLY_FOR,
  AGE_PLUS,
  isClassified,
  whereToken,
  cardFact,
  studentKind,
  kindFor,
  questionFor,
  limitKinds,
  officialFor,
  indexLandscape,
  guidesByOffer,
  makersByRow,
  projectOffer,
  projectOffers,
  slimOffer,
};
