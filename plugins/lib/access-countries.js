// Country names shared by the reader filters and metadata validators.
// Existing folding, aliases and labels are moved unchanged from opportunityFilters.

// Short forms should behave like the country or territory a person meant, not like a
// two-letter substring. The canonical values match the names used in
// `access_countries`.
const COUNTRY_ALIASES = {
  america: 'united states',
  brasil: 'brazil',
  britain: 'united kingdom',
  czechia: 'czech republic',
  'congo kinshasa': 'democratic republic of the congo',
  cyprus: 'republic of cyprus',
  dominican: 'dominican republic',
  drc: 'democratic republic of the congo',
  'dr congo': 'democratic republic of the congo',
  'estados unidos': 'united states',
  'ivory coast': 'cote d ivoire',
  'porto rico': 'puerto rico',
  'reino unido': 'united kingdom',
  'republica dominicana': 'dominican republic',
  turkiye: 'turkey',
  korea: 'south korea',
  'republic of korea': 'south korea',
  russia: 'russian federation',
  uae: 'united arab emirates',
  uk: 'united kingdom',
  us: 'united states',
  usa: 'united states',
  'united states of america': 'united states',
  'viet nam': 'vietnam',
};

// Stable reader-facing labels for alias groups. Most provider country names
// can be displayed exactly as published; aliases need one shared label so two
// spellings do not become two filter options for the same eligibility claim.
const COUNTRY_LABELS = {
  brazil: 'Brazil',
  'cote d ivoire': 'Côte d’Ivoire',
  'czech republic': 'Czech Republic',
  'democratic republic of the congo': 'Democratic Republic of the Congo',
  'dominican republic': 'Dominican Republic',
  'puerto rico': 'Puerto Rico',
  'republic of cyprus': 'Cyprus',
  'russian federation': 'Russian Federation',
  'south korea': 'South Korea',
  turkey: 'Turkey',
  'united arab emirates': 'United Arab Emirates',
  'united kingdom': 'United Kingdom',
  'united states': 'United States',
  vietnam: 'Vietnam',
};

// Case- and accent-insensitive, so "cote d'ivoire" finds "Côte d'Ivoire".
// The combining-marks range is used instead of \p{Diacritic}: Unicode property
// escapes are a parse-time syntax error on older phone browsers, which would
// take the whole page down rather than one filter.
/** @param {string} value @returns {string} */
function foldRegion(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'./_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @param {string} value @returns {string} */
function canonicalCountry(value) {
  const folded = foldRegion(value);
  return COUNTRY_ALIASES[folded] ?? folded;
}

/** @param {string} value @returns {string} */
function canonicalCountryLabel(value) {
  const canonical = canonicalCountry(value);
  return COUNTRY_LABELS[canonical] ?? value.trim();
}

/** @param {string} a @param {string} b @returns {boolean} */
function countryNamesEqual(a, b) {
  return canonicalCountry(a) === canonicalCountry(b);
}

/** Explicit whole-route applicant-location bans only; never parse scope prose.
 * @param {{excludedCountries?: readonly string[] | null}} access
 * @param {string} foldedQuery
 * @returns {boolean}
 */
function regionExcludesQuery(access, foldedQuery) {
  if (foldedQuery === '') return false;
  const query = canonicalCountry(foldedQuery);
  return (access.excludedCountries ?? []).some(country => canonicalCountry(country) === query);
}

/** Optional negative list, using the same aliases as reader matching.
 * Positive-country validation remains unchanged; only contradictions are new.
 * @param {unknown} excluded
 * @param {unknown} included
 * @returns {string[]}
 */
function excludedCountryProblems(excluded, included = []) {
  if (excluded === undefined) return [];
  if (!Array.isArray(excluded) || excluded.length === 0) return ['must be a non-empty list of exact applicant-location countries'];
  // This validator runs in Node. Keep Unicode property escapes out of regex
  // literals: browsers importing the country matcher must still parse it on
  // older phones, even though they never execute this validation function.
  const exactCountry = new RegExp("^[\\p{L}][\\p{L}\\p{M} .’'-]*$", 'u');
  const problems = [], seen = new Set();
  for (const country of excluded) {
    if (typeof country !== 'string' || country.length < 3 || !exactCountry.test(country)) {
      problems.push(`contains invalid exact country '${String(country)}'`);
      continue;
    }
    if (/^(global|worldwide|international)$/i.test(country)) problems.push(`contains scope '${country}', not an exact country`);
    const key = canonicalCountry(country);
    if (seen.has(key)) problems.push(`repeats country '${country}' (including aliases)`);
    seen.add(key);
    if (Array.isArray(included) && included.some(value => typeof value === 'string' && canonicalCountry(value) === key)) problems.push(`both includes and excludes '${country}'`);
  }
  return problems;
}

// Region prose that says anyone may join. Deliberately narrower than
// regionIsBroad (src/data/opportunityFilters.ts), which keeps vague routes
// ("varies", "participating countries") in a country search so they are not
// hidden. That is the wrong test for "no country limit": it let a
// Bulgaria-only course through on the words "no country restriction", and
// rejected "Civil society worldwide". Moved here from opportunityFilters.ts
// on 2026-10-27 so the Navigator, /docs/opportunities
// (plugins/lib/opportunities-overview.js) and every "Who can apply" line
// (eligibilityWords, plugins/lib/explore-words.js) apply one test.
const OPEN_TO_ANYONE =
  /worldwide|anyone|anywhere|any citizenship|not restricted by geograph|no (?:stated |published |project-specific |course-specific |geographic )?(?:country|nationality|residence|geographic)[\w -]{0,20}(?:restriction|gate|rule)/i;

// "Global" counts only as the region's SCOPE: its first word, alone or
// followed by a full stop, a parenthesis, a semicolon, a colon or a dash —
// "Global", "Global.", "Global (enrolled students)", "Global; German platform
// …", "Global — PhD students at accredited institutions in any country".
// Never the word inside other prose (round 3 editorial review, E1): Liberapay
// passed as having no country limit on "Supported countries and currencies are
// listed on Liberapay's Global page", and so did "No blanket global
// entitlement", "rather than global" and "Cloudflare global serverless GPU
// network". Nor a scope with a limit straight after it: "Global, except
// applicants from Cuba, Iran…", "Global except legally restricted
// jurisdictions", "Global, subject to export controls".
const GLOBAL_SCOPE = /^global(?:$|\s*[.;:(\u2014\u2013-])/i;

/**
 * Whether a route has no country limit: no country list, no exclusions, and
 * a region that says so — "Global" as its scope, or words such as
 * "worldwide", "anywhere", "no country restriction". Geography only: it says
 * nothing about WHO may apply (a plan for enrolled students can be global).
 * @param {{region?: string | null, countries?: readonly string[] | null, excludedCountries?: readonly string[] | null}} access
 * @returns {boolean}
 */
function openToAnyone(access) {
  const region = typeof access.region === 'string' ? access.region.trim() : '';
  return (
    (access.excludedCountries ?? []).length === 0 &&
    (access.countries ?? []).length === 0 &&
    (GLOBAL_SCOPE.test(region) || OPEN_TO_ANYONE.test(region))
  );
}

/**
 * Whether the region's prose names the country the reader entered, in any
 * spelling the aliases know ("Russia", "Russian Federation"). Whole words
 * only, so "Niger" is not found in "Nigeria".
 * @param {string | null | undefined} region
 * @param {string} foldedQuery
 */
function regionProseNames(region, foldedQuery) {
  if (typeof region !== 'string' || foldedQuery === '') return false;
  const text = ` ${foldRegion(region).replace(/[^a-z0-9]+/g, ' ')} `;
  const canonical = canonicalCountry(foldedQuery);
  const spellings = new Set([foldedQuery, canonical]);
  for (const [alias, name] of Object.entries(COUNTRY_ALIASES)) if (name === canonical) spellings.add(alias);
  return [...spellings].some((spelling) => text.includes(` ${spelling.replace(/[^a-z0-9]+/g, ' ').trim()} `));
}

/**
 * Whether a route may be SUGGESTED as a place to start to a reader who
 * entered a country (`foldedQuery`, foldRegion of their words). Stricter
 * than the list's own country fit (matchesRegion keeps a route whose region
 * is broad or vague, "OpenAI-supported countries and territories", so it is
 * not hidden): a start must list that country in its `countries`, or have no
 * country limit at all (openToAnyone) and not name the country in its
 * region's words.
 *
 * WHY (round 3 critique, 2026-10-27, fix 1). With a country entered, the
 * Navigator's "Where to start" named routes the reader's country may not
 * reach: `?need=credits&region=China` led with Claude for Startups, whose
 * own "Who and where" beside it says the terms exclude applicants in China
 * (the exclusion is prose; the record has no `excludedCountries`), and
 * `?need=tools&region=Iran` with ChatGPT, Claude and Gemini ("supported
 * countries"). A route like that stays in the list, under "Wider programs
 * that may include you"; it is not where we suggest starting.
 * @param {{region?: string | null, countries?: readonly string[] | null, excludedCountries?: readonly string[] | null}} access
 * @param {string} foldedQuery
 * @returns {boolean}
 */
function startFitsCountry(access, foldedQuery) {
  if (foldedQuery === '') return true;
  if (regionExcludesQuery(access, foldedQuery)) return false;
  const query = canonicalCountry(foldedQuery);
  if ((access.countries ?? []).some((country) => canonicalCountry(country) === query)) return true;
  return openToAnyone(access) && !regionProseNames(access.region, foldedQuery);
}

/* ------------------------------------------------------------------------
 * The reader's country (whole-site round, 2026-11-11). One control on the
 * Navigator, the audience pages and Closing soon, over ONE list of names, and
 * one three-way answer per row. Before this the Navigator took free text
 * ("Zzzland" and "Colom" both filtered) and hid every row whose region prose
 * did not name the country (Google Colab and Kaggle disappeared for India),
 * while Closing soon offered a select of the 56 countries its rows happened
 * to name (no India, no Colombia).
 * ---------------------------------------------------------------------- */

// The canonical names: data/regions.json, the list the country guide and its
// validator already use, plus the few places rows name that it does not
// (they are named as exclusions or as small territories).
const REGIONS = require('../../data/regions.json');
const EXTRA_COUNTRIES = ['North Korea', 'Aruba', 'Curaçao', 'Sint Maarten', 'Andorra', 'Greenland', 'Western Sahara'];

// A reader may type their country as they call it. Keys are folded below, so
// they are written as people write them. Only names, never a guess.
const LOCAL_NAMES = {
  '中国': 'china', '中國': 'china', '中华人民共和国': 'china', 'zhongguo': 'china',
  '台灣': 'taiwan', '臺灣': 'taiwan', '台湾': 'taiwan', '香港': 'hong kong', '澳門': 'macau', '澳门': 'macau',
  '日本': 'japan', 'nippon': 'japan', 'nihon': 'japan',
  '한국': 'south korea', '대한민국': 'south korea', '조선': 'north korea',
  'भारत': 'india', 'bharat': 'india', 'ভারত': 'india',
  'বাংলাদেশ': 'bangladesh', 'پاکستان': 'pakistan', 'नेपाल': 'nepal', 'ශ්‍රී ලංකාව': 'sri lanka', 'இலங்கை': 'sri lanka',
  'ไทย': 'thailand', 'ประเทศไทย': 'thailand', 'việt nam': 'vietnam', 'pilipinas': 'philippines',
  'россия': 'russian federation', 'україна': 'ukraine', 'беларусь': 'belarus', 'қазақстан': 'kazakhstan', 'oʻzbekiston': 'uzbekistan', 'ozbekiston': 'uzbekistan',
  'ελλάδα': 'greece', 'ellada': 'greece', 'türkiye': 'turkey',
  'مصر': 'egypt', 'السعودية': 'saudi arabia', 'المغرب': 'morocco', 'الجزائر': 'algeria', 'تونس': 'tunisia', 'الأردن': 'jordan', 'العراق': 'iraq', 'ایران': 'iran', 'إيران': 'iran', 'ישראל': 'israel',
  'deutschland': 'germany', 'espana': 'spain', 'italia': 'italy', 'nederland': 'netherlands', 'belgie': 'belgium', 'belgique': 'belgium',
  'osterreich': 'austria', 'schweiz': 'switzerland', 'suisse': 'switzerland', 'svizzera': 'switzerland', 'sverige': 'sweden', 'norge': 'norway',
  'danmark': 'denmark', 'suomi': 'finland', 'polska': 'poland', 'cesko': 'czech republic', 'magyarorszag': 'hungary', 'romania': 'romania',
  'hrvatska': 'croatia', 'srbija': 'serbia', 'србија': 'serbia', 'eire': 'ireland', 'eesti': 'estonia', 'latvija': 'latvia', 'lietuva': 'lithuania',
  'perú': 'peru', 'méxico': 'mexico', 'turkiye cumhuriyeti': 'turkey', 'congo republic': 'republic of the congo', 'korea dpr': 'north korea',
};

/** Every country a reader can choose, by its label, in folded order. */
const COUNTRY_NAMES = (() => {
  const byKey = new Map();
  for (const name of [...Object.values(REGIONS.regions).flatMap((region) => region.countries), ...EXTRA_COUNTRIES]) {
    const key = canonicalCountry(name);
    if (!byKey.has(key)) byKey.set(key, COUNTRY_LABELS[key] ?? name);
  }
  return [...byKey.values()].sort((a, b) => (foldRegion(a) < foldRegion(b) ? -1 : foldRegion(a) > foldRegion(b) ? 1 : 0));
})();

const LOCAL_KEYS = Object.fromEntries(Object.entries(LOCAL_NAMES).map(([name, canonical]) => [foldRegion(name), canonical]));
const KNOWN = new Map(COUNTRY_NAMES.map((label) => [canonicalCountry(label), label]));

/**
 * What the reader typed, as one of COUNTRY_NAMES, or null: "india", "India ",
 * "Türkiye", "UK" and "中国" are countries; "Colom" (half-typed) and "Zzzland"
 * are not, and a page filters nothing on them and says so.
 * @param {string | null | undefined} text
 * @returns {string | null}
 */
function resolveCountry(text) {
  if (typeof text !== 'string') return null;
  const folded = foldRegion(text);
  if (folded === '') return null;
  const key = LOCAL_KEYS[folded] ?? canonicalCountry(folded);
  return KNOWN.get(key) ?? null;
}

// The 27 member states, for the one region rows name as their limit ("an EU
// Member State or a Horizon Europe associated country").
const EU_MEMBERS = new Set(
  ['austria', 'belgium', 'bulgaria', 'croatia', 'republic of cyprus', 'czech republic', 'denmark', 'estonia', 'finland', 'france', 'germany', 'greece', 'hungary', 'ireland', 'italy', 'latvia', 'lithuania', 'luxembourg', 'malta', 'netherlands', 'poland', 'portugal', 'romania', 'slovakia', 'slovenia', 'spain', 'sweden'],
);
const EU_LIMIT = /\b(?:EU|European Union) (?:member state|countr)|\bestablished in an EU\b/i;

// A region that states it publishes no country list ("No eligibility-country
// list is recorded here", "Provider-supported jurisdictions", "publishes no
// finite signup-country list"): it names no limit we can read.
const NO_COUNTRY_LIST =
  /\bno (?:finite |complete |public |simple |exhaustive |blanket )?(?:eligib\w*[- ]|signup[- ]|applicant[- ]|residence[- ]|participating[- ])*countr|publish(?:es)? no\b[^.;]{0,60}\bcountr|country (?:eligibility )?list is (?:not )?(?:recorded|published)|-supported (?:jurisdictions|countries)|\bno\b[^.;]{0,25}\bcountry (?:rule|list|restriction|limit)/i;
// "Supported countries", "supported markets": a list exists but is the
// provider's, not ours — no limit we can read for the country filter (the
// Where token says "See terms" for it).
const SUPPORTED_PLACES = /\bsupported (?:countries|regions|markets)\b/i;

/**
 * Whether a region defers to a country list the provider keeps and we do not
 * ("Google-supported countries and territories", "Provider-supported
 * jurisdictions"): such a row is 'unstated' for a country it does not name,
 * and a page that keeps it as a suggested start says that its page decides,
 * not that it has no limit (review round 1, 2026-11-12).
 * @param {{region?: string | null}} access
 */
function defersToProviderList(access) {
  const region = typeof access.region === 'string' ? access.region : '';
  return SUPPORTED_PLACES.test(region) || /-supported (?:jurisdictions|countries|regions|locations)\b/i.test(region);
}
// Words that make a region wider than the places it names: "Citizens of any
// country except Türkiye", "applicants of all nationalities", "in or outside
// Japan", "the 183 countries in the programme", "minus a published exclusion
// list covering Argentina…". A row that says so is not "other places only".
const WIDER_THAN_NAMED =
  /\bany (?:country|individual|nationality|one|meetup member)\b|\ball (?:nationalities|countries)\b|\bopen to all\b|\ball over the world\b|\bregardless of\b|\bworldwide\b|\bglobal(?:ly)?\b|\binternational\b|\boverseas\b|\boutside\b|\b\d+ countries\b|\bcountries (?:and|or) (?:regions|territories)\b|\bexcept\b|\bminus\b|\bexclu|\bsanction|\beligib\w* (?:country|countries)\b|\blist\b|\bpartner countries\b|\bdiplomatic relations\b|\bjurisdiction|\bregions where\b|\bwide (?:range|array|variety)\b|\bbar(?:s|red)? access\b/i;
// A named place said as an exception: "except Türkiye", "not available in".
const NAMED_AS_EXCEPTION = /\bexcept\b|\bexclud|\bnot (?:open|available|eligible)\b|\bnot on (?:it|the list)\b|\bunavailable\b|\bbar(?:s|red)?\b|\bminus\b|sanction/i;

// Words that name an authority or a product, not a place a reader lives in,
// dropped before a region is read for places (review round 1, 2026-11-12):
// "US sanctions law", "EU/US sanctions and export rules", "US-embargoed",
// "U.S.-sanctioned countries", the provider about itself ("as a US
// organisation"), and products named after a place ("Azure Germany
// sovereign products"). Read as places, they hid SPAR, the Copilot bounty and
// JetBrains' licences from US readers and the Azure free account from Germany.
const AUTHORITY_WORDS =
  /\b(?:EU|US|U\.S\.|UK|UN)(?:\s*\/\s*(?:EU|US|UK|UN))*(?:-|\s)(?=(?:sanction|embargo|export|trade)\w*)|\bas an? (?:US|U\.S\.|EU|UK) (?=organi[sz]ation|company|nonprofit|charity|entity)|\bAzure (?:China|Germany|Government)\b/g;
/** @param {string} region */
function placeWords(region) {
  return region
    .replace(AUTHORITY_WORDS, '')
    .replace(/\bU\.S\.(?:A\.)?/g, 'US')
    // A currency is not a place ("the US$300 credit").
    .replace(/\b(?:US|U\.S\.|A|C|NZ|HK|S)\$/g, '$')
    // "Latin America" is not the United States ("america" is its alias).
    .replace(/\b(Latin|South|Central) America\b/g, '$1-Americas');
}
// A clause: a sentence, or the part after a semicolon, a colon or "but" — a
// dot after a capital ("U.S.") is not a break. Each break is marked, then the
// text is split at the marks: a dot keeps the character before it, which a
// lookbehind would have read instead, and this file reaches the browser,
// where Safari before 16.4 refuses a whole file that holds one
// (plugins/lib/day-words.js keeps the same rule).
function clauses(region) {
  return region
    .replace(/(^|[^A-Z])\.(?=\s|$)/g, '$1\u0000')
    .replace(/[;:](?=\s|$)|\s\bbut\b\s/g, '\u0000')
    .split('\u0000');
}

/**
 * Whether a clause that names the country names it as an exception: an
 * exception word before it in the clause ("except Türkiye", "a published
 * exclusion list covering … China", "this offer excludes …"), or one after it
 * unless the place is where people are NOT ("students living outside the US
 * are not eligible" names the US as where the programme is). The exception
 * governs its own clause only: "Educational institutions are excluded" in
 * another sentence leaves "US organisations … apply" a place it serves.
 * @param {string} clause @param {string} folded
 */
function namedAsException(clause, folded) {
  const text = ` ${foldRegion(clause).replace(/[^a-z0-9]+/g, ' ')} `;
  const canonical = canonicalCountry(folded);
  const spellings = [folded, canonical, ...Object.keys(COUNTRY_ALIASES).filter((alias) => COUNTRY_ALIASES[alias] === canonical)];
  let at = -1;
  for (const spelling of spellings) {
    const found = text.indexOf(` ${spelling.replace(/[^a-z0-9]+/g, ' ').trim()} `);
    if (found >= 0 && (at < 0 || found < at)) at = found;
  }
  if (at < 0) return false;
  if (NAMED_AS_EXCEPTION.test(text.slice(0, at))) return true;
  return NAMED_AS_EXCEPTION.test(text.slice(at)) && !/\boutside (?:of )?(?:the )?$/.test(text.slice(0, at + 1));
}

/**
 * One row against the reader's country, in three states a reader can act on:
 *   'names'    — the row names that country (its provider list, or its words
 *                name it as a place it serves);
 *   'unstated' — the row states no country limit we can read: worldwide, no
 *                list published, or words wider than any place they name;
 *   'other'    — the row names other places only, or names that country as
 *                excluded.
 * Only 'other' is hidden by default. "Worldwide except sanctioned countries"
 * is 'unstated' for Colombia and 'other' for Iran; a programme for Chinese
 * universities is 'other' for Colombia. Never "open to you": only the
 * provider's page can say who may apply.
 * @param {{region?: string | null, countries?: readonly string[] | null, excludedCountries?: readonly string[] | null}} access
 * @param {string} country  a resolved country (resolveCountry) or ''
 * @returns {'names' | 'unstated' | 'other'}
 */
function countryFit(access, country) {
  if (!country) return 'unstated';
  const key = canonicalCountry(country);
  const folded = foldRegion(country);
  if ((access.excludedCountries ?? []).some((name) => canonicalCountry(name) === key)) return 'other';
  const listed = access.countries ?? [];
  if (listed.length > 0) return listed.some((name) => canonicalCountry(name) === key) ? 'names' : 'other';
  const region = placeWords(typeof access.region === 'string' ? access.region : '');
  const naming = clauses(region).filter((clause) => regionProseNames(clause, folded));
  if (naming.length > 0) return naming.some((clause) => namedAsException(clause, folded)) ? 'other' : 'names';
  if (EU_LIMIT.test(region) && !WIDER_THAN_NAMED.test(region.replace(EU_LIMIT, ''))) return EU_MEMBERS.has(key) ? 'names' : 'other';
  if (openToAnyone(access) || NO_COUNTRY_LIST.test(region) || SUPPORTED_PLACES.test(region) || WIDER_THAN_NAMED.test(region)) return 'unstated';
  const namesElsewhere = COUNTRY_NAMES.some((name) => canonicalCountry(name) !== key && regionProseNames(region, foldRegion(name)));
  return namesElsewhere ? 'other' : 'unstated';
}

/* ------------------------------------------------------------------------
 * Where, as one short token (whole-site round, 2026-11-11): the Navigator's
 * rows and Closing soon's windows say "Kenya only", "12 countries",
 * "Worldwide" where they printed the region sentence cut to one line. Here,
 * beside the country rules, so both projections share one reading.
 * ---------------------------------------------------------------------- */

/** A region that admits everyone, possibly with exceptions. */
const WIDE_SCOPE = /\b(?:worldwide|global(?:ly)?|anywhere|any country|all countries|all nationalities|all over the world)\b/i;
/** Exceptions inside a wide scope ("Global, except applicants from Cuba…"). */
const SCOPE_EXCEPTIONS = /\bexcept\b|\bexclu|\bsanction|\bnot (?:open|available)\b|\bminus\b|\bnot on (?:it|the list)\b|\bsupported (?:countries|markets|regions)\b/i;

/**
 * Where an offer applies, as one short fact:
 *   {kind: 'one', country}            the provider's list names one country
 *   {kind: 'some', count, countries}  it names several
 *   {kind: 'worldwide', limits}       no country limit, or a wide scope with
 *                                     exceptions (limits: true)
 *   {kind: 'named', countries}        the region's words name these places
 *   {kind: 'no-list'}                 the provider publishes no country list
 *   {kind: 'terms'}                   anything else: read the sentence
 */
function whereToken(access) {
  const countries = access.countries ?? [];
  const excluded = access.excludedCountries ?? [];
  const region = typeof access.region === 'string' ? access.region.trim() : '';
  if (countries.length === 1) return {kind: 'one', country: countries[0]};
  if (countries.length > 1) return {kind: 'some', count: countries.length, countries};
  if (openToAnyone(access)) return {kind: 'worldwide', limits: false};
  if (WIDE_SCOPE.test(region)) return {kind: 'worldwide', limits: excluded.length > 0 || SCOPE_EXCEPTIONS.test(region)};
  if (NO_COUNTRY_LIST.test(region)) return {kind: 'no-list'};
  if (excluded.length > 0) return {kind: 'terms'};
  // Read as places the way countryFit reads them (review 2, 2026-11-12:
  // "usually within Latin America and sub-Saharan Africa" said "United
  // States", "the US$300 credit" said "United States"). A region wider than
  // the places it names ("overseas university students", "any individual
  // regardless of residency", "the 183 countries in the programme"), or one
  // that also names a continent or bloc ("Primarily EU countries plus the UK,
  // Serbia and Armenia"; "in the Americas, Europe, Asia, Australia and New
  // Zealand"), is not those places: read the sentence.
  const places = placeWords(region);
  if (WIDER_THAN_NAMED.test(places) || BLOC_WORDS.test(joinSouthAfrica(places))) return {kind: 'terms'};
  const named = COUNTRY_NAMES.filter((name) => regionProseNames(places, foldRegion(name)));
  // A place named as an exception is not where the offer applies.
  if (named.length > 0 && named.length <= 3 && !SCOPE_EXCEPTIONS.test(region)) {
    return {kind: 'named', countries: named.map((name) => proseSpelling(region, name))};
  }
  return {kind: 'terms'};
}

/** Continents, blocs and areas a region can name beside a country. Test it on
 * joinSouthAfrica(text): "South Africa" and "South African" name a country. */
const BLOC_WORDS =
  /\b(?:EU|European Union|Europe|European|EEA|Africa|African(?! Republic)|Asia|Asian|Americas|Latin-Americas|South-Americas|Central-Americas|North America|Middle East|MENA|Oceania|Pacific|Caribbean|Nordic|Balkans?|Scandinavia|Australasia|Commonwealth|ASEAN|Gulf)\b/i;
/** "South Africa" and "South-African" glued with "_", so BLOC_WORDS finds no
 * word boundary before "Africa" there and nothing else in the text changes.
 * A lookbehind in BLOC_WORDS would say this in one pattern, and Safari before
 * 16.4 refuses a whole file that holds one (see clauses above). */
function joinSouthAfrica(text) {
  return text.replace(/(South)[ -](?=Africa)/gi, '$1_');
}

/** The spelling a region uses for a country we label otherwise ("Türkiye"
 * beside our "Turkey"): the record's own word. */
const PROSE_SPELLINGS = ['Türkiye', 'Czechia', 'Viet Nam', 'Côte d’Ivoire', "Côte d'Ivoire"];
function proseSpelling(region, name) {
  const key = canonicalCountry(name);
  const found = PROSE_SPELLINGS.find((spelling) => canonicalCountry(spelling) === key && region.normalize('NFC').includes(spelling));
  return found ?? name;
}

module.exports = {
  foldRegion,
  canonicalCountry,
  canonicalCountryLabel,
  countryNamesEqual,
  regionExcludesQuery,
  excludedCountryProblems,
  openToAnyone,
  regionProseNames,
  startFitsCountry,
  COUNTRY_NAMES,
  resolveCountry,
  countryFit,
  defersToProviderList,
  whereToken,
};
