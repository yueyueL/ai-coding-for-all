import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUDIENCE_FILTER_VALUES,
  AUDIENCE_READER_LABELS,
  AUDIENCE_VALUES,
  audienceRecorded,
  matchesAudience,
  canonicalCountry,
  canonicalCountryLabel,
  countryNamesEqual,
  foldRegion,
  isAssistiveInputRoute,
  isRecommendationCandidate,
  matchesNeed,
  matchesRegion,
  NEED_FILTER_VALUES,
  needForEntry,
  needRelevance,
  openToAnyone,
  partitionRegionMatches,
  rankOpportunityMatches,
  regionNamesQuery,
  startFitsCountry,
  suggestedStarts,
} from '../src/data/opportunityFilters.ts';
import {firstInStatedOrder, inStatedOrder, languagePicks, rankLanguageMatches} from '../src/data/recommendations.ts';
import {datePassed, readerToday} from '../src/lib/datePassed.ts';
import {STATUS_VALUES, deadlineDay, matchesStatus} from '../src/components/OpportunityViews/status.ts';
import {readSearchParams} from '../src/lib/searchParams.ts';
import {readAllowedQueryValue, updateQueryString} from '../src/data/navigatorUrlState.ts';
import {createRequire} from 'node:module';

function readInlineFrontmatterList(file, key) {
  const source = fs.readFileSync(file, 'utf8');
  const block = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert(block, `${file} must have front matter`);
  const field = block[1].match(new RegExp(`^${key}:\\s*\\[(.*)\\]\\s*$`, 'm'));
  assert(field, `${file} must have ${key}`);
  return field[1]
    .split(',')
    .map((value) => value.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

function walkMarkdownFiles(directory) {
  return fs
    .readdirSync(directory, {withFileTypes: true})
    .flatMap((entry) =>
      entry.isDirectory()
        ? walkMarkdownFiles(path.join(directory, entry.name))
        : /\.mdx?$/.test(entry.name)
          ? [path.join(directory, entry.name)]
          : [],
    );
}

function optionalInlineFrontmatterList(file, key) {
  const source = fs.readFileSync(file, 'utf8');
  const block = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) {
    return [];
  }
  const field = block[1].match(new RegExp(`^${key}:\\s*\\[(.*)\\]\\s*$`, 'm'));
  return field
    ? field[1]
        .split(',')
        .map((value) => value.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
    : [];
}

const projectRoot = path.join(import.meta.dirname, '..');
const restartCountries = readInlineFrontmatterList(
  path.join(
    projectRoot,
    'docs/opportunities/free-training/aws-restart.md',
  ),
  'access_countries',
);
assert.equal(
  restartCountries.length,
  47,
  'AWS re/Start must retain all 47 countries verified on its official directory',
);

const restartAccess = {
  region:
    '47 countries via local partners (10 Asia Pacific, 17 Europe, 12 Middle East and Africa, 6 Latin America, 2 North America)',
  countries: restartCountries,
};
assert(
  regionNamesQuery(restartAccess, foldRegion('Poland')),
  'Poland must be an exact AWS re/Start match, not only a broad maybe',
);
assert(
  matchesRegion(restartAccess, foldRegion('Poland')),
  'an exact country in a published list must survive country filtering',
);
assert(
  !regionNamesQuery(restartAccess, foldRegion('Atlantis')),
  'a made-up country must never be presented as an exact match',
);
assert(
  !regionNamesQuery(restartAccess, foldRegion('Niger')),
  'Niger must not be presented as an exact match for Nigeria',
);
assert(
  regionNamesQuery(restartAccess, foldRegion('Nigeria')),
  'Nigeria must remain an exact match in its published country list',
);
assert(
  matchesRegion(restartAccess, foldRegion('Atlantis')),
  'a multi-country route remains in the explicitly broader group for an unknown query',
);
assert(
  regionNamesQuery(restartAccess, foldRegion('UK')),
  'the UK alias must resolve to United Kingdom',
);
for (const [providerName, alias, label] of [
  ['Czech Republic', 'Czechia', 'Czech Republic'],
  ['United States', 'United States of America', 'United States'],
  ['Cyprus', 'Republic of Cyprus', 'Cyprus'],
]) {
  assert.equal(
    canonicalCountry(providerName),
    canonicalCountry(alias),
    `${providerName} and ${alias} must share one canonical filter value`,
  );
  assert(
    countryNamesEqual(providerName, alias),
    `${providerName} and ${alias} must compare as the same exact country`,
  );
  assert.equal(
    canonicalCountryLabel(alias),
    label,
    `${alias} must render under the shared ${label} label`,
  );
}
assert(
  regionNamesQuery(restartAccess, foldRegion('Türkiye')),
  'accented/current country naming must resolve to the catalog spelling Turkey',
);
assert(
  regionNamesQuery(
    {region: 'Czech research institutions', countries: ['Czechia']},
    foldRegion('Czech Republic'),
  ),
  'Czechia and Czech Republic must resolve to the same exact location',
);
for (const [query, providerName] of [
  ['UAE', 'United Arab Emirates'],
  ['Korea', 'Republic of Korea'],
  ['Russia', 'Russian Federation'],
  ['Viet Nam', 'Vietnam'],
]) {
  assert(
    regionNamesQuery(
      {region: 'Provider-backed exact route', countries: [providerName]},
      foldRegion(query),
    ),
    `${query} must resolve to the provider spelling ${providerName}`,
  );
}

const oneCountries = readInlineFrontmatterList(
  path.join(
    projectRoot,
    'docs/opportunities/free-training/oracle-next-education-one-with-alura-latam.md',
  ),
  'access_countries',
);
assert.equal(
  oneCountries.length,
  14,
  'Oracle ONE must retain all 14 locations named by its current partner FAQ, even while Oracle labels the list as 13',
);
const oneAccess = {
  region:
    '14 named Latin American locations (Oracle labels the list as 13; ages 18+)',
  countries: oneCountries,
};
assert(
  regionNamesQuery(oneAccess, foldRegion('República Dominicana')),
  'the Spanish name República Dominicana must find the Dominican Republic',
);
assert(
  regionNamesQuery(oneAccess, foldRegion('Brasil')),
  'the Portuguese name Brasil must find Brazil',
);

const orangeCountries = readInlineFrontmatterList(
  path.join(
    projectRoot,
    'docs/opportunities/free-training/orange-digital-center-network.md',
  ),
  'access_countries',
);
assert.equal(
  orangeCountries.length,
  26,
  'Orange Digital Center must retain the 24 countries and two territories mapped in Orange’s 2025 universal registration document',
);
const orangeAccess = {
  region:
    '24 countries across Africa, the Middle East, and Europe, plus Réunion and Mayotte; 65 centers; local offerings vary',
  countries: orangeCountries,
};
assert(
  regionNamesQuery(orangeAccess, foldRegion('Ivory Coast')),
  'the common English name Ivory Coast must find Côte d’Ivoire',
);
assert(
  regionNamesQuery(orangeAccess, foldRegion('Guinea Bissau')),
  'country matching must ignore punctuation such as the hyphen in Guinea-Bissau',
);
assert(
  regionNamesQuery(orangeAccess, foldRegion('Réunion')),
  'the official map’s separately named Réunion territory must remain an explicit match',
);
assert(
  !regionNamesQuery(orangeAccess, foldRegion('Ethiopia')),
  'an older Orange network location must not be presented as current when it is absent from the 2025 map',
);

const globalAccess = {region: 'Global', countries: []};
assert(
  matchesRegion(globalAccess, foldRegion('Atlantis')),
  'a confirmed global route must stay visible for any country query',
);
assert(
  !regionNamesQuery(globalAccess, foldRegion('Atlantis')),
  'a global route must not claim to name a made-up country',
);

const unpublishedListAccess = {
  region: 'No finite eligible-country list is published by the provider.',
  countries: [],
};
assert(
  matchesRegion(unpublishedListAccess, foldRegion('Kenya')),
  'a route without a finite published country list must remain a broad possibility',
);
assert(
  !regionNamesQuery(unpublishedListAccess, foldRegion('Kenya')),
  'an unpublished country list must never become exact Kenya evidence',
);

const internationalAccess = {
  region: 'United Kingdom, plus an open international route (sponsor-dependent)',
  countries: ['United Kingdom'],
};
assert(
  matchesRegion(internationalAccess, foldRegion('Kenya')),
  'a provider-confirmed international route must stay in the broader group',
);
assert(
  !regionNamesQuery(internationalAccess, foldRegion('Kenya')),
  'international availability without an exact list must not become an exact Kenya claim',
);

for (const [region, excludedCountry] of [
  ['Commercial cloud regions except China', 'China'],
  ['AI-credit overages are unavailable in Japan', 'Japan'],
  ['Service is hosted in Germany; applicant countries are not published', 'Germany'],
]) {
  assert(
    !regionNamesQuery({region, countries: []}, foldRegion(excludedCountry)),
    `${excludedCountry} appearing in exclusion or infrastructure prose must not become exact eligibility`,
  );
}

// Whole applicant-location exclusions precede both exact and broad matching.
// Keep institutional, passport and feature limitations in prose instead.
const restrictedGlobal = {
  region: 'Global with recorded applicant-location exclusions', countries: [],
  excludedCountries: ['United States', 'Russia', 'Côte d’Ivoire'], status: 'open', account: 'free',
};
for (const query of ['United States', 'USA', 'America', 'Russia', 'Russian Federation', 'Ivory Coast']) {
  assert(!matchesRegion(restrictedGlobal, foldRegion(query)), `explicit location exclusion must reject ${query}, including existing aliases`);
  assert(!regionNamesQuery(restrictedGlobal, foldRegion(query)));
}
assert(matchesRegion(restrictedGlobal, ''), 'restricted routes remain in empty-query browsing');
assert(matchesRegion(restrictedGlobal, foldRegion('Atlantis')), 'unrecorded locations remain broad possibilities');
assert(!regionNamesQuery(restrictedGlobal, foldRegion('Atlantis')));
assert(!openToAnyone(restrictedGlobal), 'global prose with exclusions is not universally eligible');
assert(!regionNamesQuery({...restrictedGlobal, countries: ['United States']}, foldRegion('USA')), 'contradictory data must fail closed');
assert.deepEqual(partitionRegionMatches([{id: 'restricted', access: restrictedGlobal}], foldRegion('USA')), {named: [], broad: []});
const restrictedCandidates = [recommendationEntry({access: restrictedGlobal})]
  .filter(entry => matchesRegion(entry.access, foldRegion('USA')))
  .filter(entry => isRecommendationCandidate(entry.access));
assert.equal(rankOpportunityMatches(restrictedCandidates, foldRegion('USA')).length, 0, 'excluded route cannot reach a country recommendation');
const institutionOffer = JSON.parse(fs.readFileSync('data/landscape-source/opportunities/student-programmes.json', 'utf8'))
  .items.find(item => item.id === 'google-ai-student-offer');
assert(institutionOffer, 'the canonical institution-based student offer exists');
assert.equal(institutionOffer.access.countries, undefined, 'two checked local pages do not establish a full inclusion list');
assert.equal(institutionOffer.access.excludedCountries, undefined, 'institution country is not applicant residence');
const institutionAccess = {...institutionOffer.access, countries: []};
assert(matchesRegion(institutionAccess, foldRegion('Canada')), 'Canada resident at an eligible institution elsewhere is not ruled out');
assert(!regionNamesQuery(institutionAccess, foldRegion('Canada')));
assert(!openToAnyone(institutionAccess));
assert(matchesRegion({region: 'Global; purchased-credit overages unavailable in Japan', countries: []}, foldRegion('Japan')), 'partial-feature prose is not a whole-route location ban');

const groupedRegions = partitionRegionMatches(
  [
    {id: 'exact', access: restartAccess},
    {id: 'broad', access: globalAccess},
  ],
  foldRegion('Poland'),
);
assert.deepEqual(
  groupedRegions.named.map(({id}) => id),
  ['exact'],
  'the named group must contain only provider-confirmed country matches',
);
assert.deepEqual(
  groupedRegions.broad.map(({id}) => id),
  ['broad'],
  'global possibilities must remain visible without becoming exact claims',
);
assert.deepEqual(
  partitionRegionMatches(
    [{id: 'unfiltered', access: globalAccess}],
    '',
  ).named,
  [],
  'without a country query the UI must not claim an exact-country group',
);

// "What do you need?" follows the shelf (plugins/lib/navigator-need.js).
// Pinned 2026-09-24 after the homepage door "I need free access" answered
// "APIs, compute" with Gitleaks and "funding or student support" with a
// digital-security helpline.
const opp = (shelf, extra = {}) => ({section: 'opportunities', group: shelf, shelf, ...extra});
assert.equal(needForEntry({section: 'opportunities', group: 'free-training', shelf: 'sponsored-training'}), 'learn');
assert.equal(needForEntry({section: 'learn', group: 'courses-you-can-finish'}), 'learn');
assert.equal(needForEntry({section: 'tools', group: 'hosting-deployment'}), 'build');
assert.equal(needForEntry({section: 'tools', group: 'backend-data'}), 'build');
assert.equal(needForEntry({section: 'tools', group: 'local-models'}), 'build', 'a local runtime runs a model');
for (const folder of ['editors', 'terminal-agents', 'chat-assistants', 'app-builders']) {
  assert.equal(
    needForEntry({section: 'tools', group: folder}),
    'tools',
    `a ${folder} page is a tool to use, never an answer to "call a model or run code"`,
  );
}
for (const folder of ['quality', 'evals-observability', null]) {
  assert.equal(
    needForEntry({section: 'tools', group: folder}),
    null,
    `a ${folder} page is not an access route: it answers no need and stays under "every kind"`,
  );
}
assert.equal(needForEntry(opp('model-api-access', {group: 'model-apis'})), 'build');
assert.equal(needForEntry(opp('cloud-compute-gpu', {group: 'cloud-compute'})), 'build');
assert.equal(needForEntry(opp('research-computing')), 'build');
assert.equal(needForEntry(opp('developer-memberships')), 'tools');
assert.equal(needForEntry(opp('student-programmes')), 'students');
assert.equal(needForEntry(opp('educator-programmes')), 'students');
assert.equal(needForEntry(opp('startup-research-credits')), 'credits');
assert.equal(needForEntry(opp('funding-grants')), 'money');
assert.equal(needForEntry(opp('fellowships-mentorships')), 'experience');
assert.equal(needForEntry(opp('competitions-hackathons')), 'experience');
assert.equal(needForEntry(opp('communities-networks')), 'people', 'a community is not "funding or student support"');
assert.equal(
  needForEntry({section: 'opportunities', group: 'students', shelf: 'competitions-hackathons'}),
  'experience',
  "an authored page follows its row's shelf, not its docs folder",
);
assert.equal(
  needForEntry({section: 'opportunities', group: 'some-new-shelf', shelf: 'some-new-shelf', shelfGroup: 'programmes-pathways'}),
  'learn',
  'a shelf split off free training answers "learn" before the table names it',
);
assert.equal(needForEntry({section: 'opportunities', group: 'students', shelf: null}), 'students', 'an unshelved page answers by its folder');
assert.equal(needForEntry({section: 'opportunities', group: null, shelf: null, permalink: '/docs/opportunities/educators'}), 'students');
assert.equal(needForEntry({section: 'opportunities', group: 'eligibility-routes', shelf: null, permalink: '/docs/opportunities/eligibility-routes/lgbtq'}), null);
// `support` is what older links carry; it now means credits, money or student offers.
assert.deepEqual(
  NEED_FILTER_VALUES,
  ['any', 'build', 'tools', 'learn', 'students', 'credits', 'money', 'experience', 'people', 'support'],
);
for (const shelf of ['startup-research-credits', 'funding-grants', 'student-programmes']) {
  assert.equal(matchesNeed(opp(shelf), 'support'), true, `${shelf} still answers an old need=support link`);
}
for (const shelf of ['communities-networks', 'developer-memberships', 'model-api-access']) {
  assert.equal(matchesNeed(opp(shelf), 'support'), false, `${shelf} no longer answers need=support`);
}
assert.equal(matchesNeed({section: 'tools', group: 'quality'}, 'build'), false);
assert.equal(matchesNeed({section: 'opportunities', group: 'eligibility-routes', shelf: null}, 'any'), true);
assert.equal(matchesNeed({section: 'opportunities', group: 'eligibility-routes', shelf: null}, 'money'), false);
assert.equal(
  isRecommendationCandidate({region: 'Global', countries: [], status: 'open'}),
  true,
  'a confirmed open intake can be recommended',
);
assert.equal(
  isRecommendationCandidate({region: 'Global', countries: [], status: 'check'}),
  false,
  'an intake that needs checking stays browseable but cannot be the short answer',
);
assert.equal(
  isRecommendationCandidate({
    region: 'Global',
    countries: [],
    status: 'closing',
  }),
  false,
  'a closing route stays browseable but cannot be the short answer',
);

function recommendationEntry(overrides) {
  return {
    title: 'Fixture',
    description: null,
    permalink: '/fixture',
    section: 'learn',
    group: 'courses',
    level: 'newcomer',
    cost: 'free',
    language: 'English',
    languages: ['en'],
    format: 'interactive',
    madeBy: 'university',
    external: true,
    lastChecked: '2026-07-27',
    position: null,
    access: null,
    ...overrides,
  };
}

const rankedStatuses = rankOpportunityMatches(
  ['closing', 'check', 'deadline', 'cohort', 'open'].map((status) =>
    recommendationEntry({
      title: status,
      permalink: `/${status}`,
      access: {
        region: 'Global',
        countries: [],
        status,
        account: 'application',
        deadline: null,
      },
    }),
  ),
  '',
).map((entry) => entry.access.status);
assert.deepEqual(
  rankedStatuses,
  ['open', 'cohort', 'deadline', 'check', 'closing'],
  'browse ranking must place closing after every established or check-needed route',
);

const languageRecommendationFixtures = [
  recommendationEntry({
    title: 'Advanced but interactive',
    permalink: '/advanced',
    level: 'advanced',
  }),
  recommendationEntry({
    title: 'Newcomer but free tier',
    permalink: '/free-tier',
    cost: 'free-tier',
  }),
  recommendationEntry({
    title: 'Newcomer free reading',
    permalink: '/reading',
    format: 'reading',
  }),
  recommendationEntry({
    title: 'Newcomer free interactive',
    permalink: '/interactive',
  }),
];
const rankedLanguageFixtures = rankLanguageMatches(
  languageRecommendationFixtures,
);
assert.equal(
  rankedLanguageFixtures[0].permalink,
  '/interactive',
  'language default must prefer verified newcomer + free + interactive access',
);
assert.equal(
  languageRecommendationFixtures[0].permalink,
  '/advanced',
  'ranking must not mutate the catalog order shared by other pages',
);

const exactRegionalProgram = recommendationEntry({
  title: 'Exact regional cohort',
  permalink: '/regional',
  section: 'opportunities',
  group: 'free-training',
  access: {
    region: 'Kenya',
    countries: ['Kenya'],
    status: 'cohort',
    account: 'application',
    deadline: null,
  },
});
const frictionlessGlobalProgram = recommendationEntry({
  title: 'Global self-paced program',
  permalink: '/global',
  section: 'opportunities',
  group: 'free-training',
  access: {
    region: 'Global',
    countries: [],
    status: 'open',
    account: 'none',
    deadline: null,
  },
});
assert.equal(
  rankOpportunityMatches(
    [frictionlessGlobalProgram, exactRegionalProgram],
    foldRegion('Kenya'),
  )[0].permalink,
  '/regional',
  'a published exact-country fit must outrank a merely global possibility',
);
assert.equal(
  rankOpportunityMatches(
    [exactRegionalProgram, frictionlessGlobalProgram],
    '',
  )[0].permalink,
  '/global',
  'without a country constraint, start-anytime and no-account access must win',
);

// "A free AI coding tool, plan or sandbox" (2026-10-17). The reader journeys
// of 2026-10-16 got "try this first: Cursorless", a structural-editing grammar
// for voice coding that needs Talon: its page sits in docs/tools/editors/, its
// map row on the voice, screen-reader and switch-input shelf, and it was the
// one tool route with no account, a free cost, start-anytime access and no
// country gate, so a ranking that measures only friction put it first. The
// next pick was documentation hosting on a developer programme.
{
  const access = (overrides = {}) => ({region: 'Global', countries: [], status: 'open', account: 'none', deadline: null, ...overrides});
  const voiceGrammar = recommendationEntry({
    title: 'A voice grammar',
    permalink: '/docs/tools/editors/voice',
    section: 'tools',
    group: 'editors',
    shelf: 'accessible-input',
    level: 'advanced',
    access: access(),
  });
  const docsPlan = recommendationEntry({
    title: 'A docs-hosting plan',
    permalink: '/docs/opportunities/plan',
    section: 'opportunities',
    group: 'developer-memberships',
    shelf: 'developer-memberships',
    access: access({account: 'free'}),
  });
  const terminalAgent = recommendationEntry({
    title: 'A terminal agent',
    permalink: '/docs/tools/terminal-agents/agent',
    section: 'tools',
    group: 'terminal-agents',
    shelf: 'terminal-desktop-agents',
    cost: 'free-tier',
    level: 'advanced',
    access: access({account: 'free'}),
  });
  assert.equal(isAssistiveInputRoute(voiceGrammar), true, 'by its landscape shelf, whatever docs folder its page sits in');
  assert.equal(isAssistiveInputRoute({group: 'accessible-input'}), true, "or a map-only row's shelf, which is its group");
  assert.equal(isAssistiveInputRoute(terminalAgent), false);
  assert.equal(needRelevance(docsPlan, 'tools'), 1, 'for the tools question a plan answers after a tool');
  assert.equal(needRelevance(terminalAgent, 'tools'), 0);
  assert.equal(needRelevance(docsPlan, 'money'), 0, 'only the tools question has two kinds of answer');
  const forTools = rankOpportunityMatches([docsPlan, terminalAgent, voiceGrammar], '', 'tools');
  assert.deepEqual(
    forTools.map((entry) => entry.title),
    ['A voice grammar', 'A terminal agent', 'A docs-hosting plan'],
    'a coding tool you use comes before a plan or sandbox; friction decides within each, so the voice tool stays listed',
  );
  assert.deepEqual(
    rankOpportunityMatches([docsPlan, terminalAgent, voiceGrammar], '').map((entry) => entry.title),
    ['A voice grammar', 'A docs-hosting plan', 'A terminal agent'],
    'with no need asked, the ranking is friction alone, as before',
  );
  // CHANGED 2026-10-27 (round 3): the page no longer picks from this order.
  // A start is an editors' pick, else a shelf's suggested start
  // (suggestedStarts); a tool built for one way of working is neither, even
  // when its shelf names it first for its question.
  const asStart = (entry, rank, group = 'accessible-input/voice') =>
    ({...entry, start: {group, question: `Question ${rank}`, rank}});
  const {tier, starts} = suggestedStarts(
    [asStart(voiceGrammar, 0), asStart(terminalAgent, 1, 'remote-background-agents/agents'), asStart(docsPlan, 2, 'developer-memberships/sandbox')],
    'tools',
  );
  assert.equal(tier, 'shelf');
  assert.deepEqual(
    starts.map((start) => start.entry.title),
    ['A terminal agent', 'A docs-hosting plan'],
    'the voice grammar stays in the list but is never a start for everyone',
  );
}

// WHERE TO START (round 3, 2026-10-27): one function for every opportunity
// "start here" (plugins/lib/navigator-need.js). Until this date the
// Navigator's overview, its answer box and /docs/opportunities took the first
// row of the list order with no country limit: PLLuM for "use or run an AI
// model", Liberapay (a donations platform) for "grants and scholarships",
// Aiven for Startups ("not open to unbacked teams") for "credits". Now: our
// editors' picks for the need, in NEED_PICK_ORDER; else a shelf's suggested
// start per question; else none. The real ids are checked against the built
// rows in scripts/test-navigator-projection.mjs.
{
  const open = (overrides = {}) => ({region: 'Provider-supported jurisdictions', countries: [], status: 'open', account: 'free', deadline: null, audience: ['anyone'], ...overrides});
  const pick = (slug, folder, recommendedFor, overrides = {}) => recommendationEntry({
    title: slug,
    permalink: `/docs/opportunities/${folder}/${slug}`,
    section: 'opportunities',
    group: folder,
    shelf: null,
    landmark: 'A reference point.',
    recommendedFor,
    landmarkReviewed: '2026-09-23',
    access: open(),
    ...overrides,
  });
  const studio = pick('google-ai-studio', 'model-apis', 'A free model API key');
  const colab = pick('google-colab', 'cloud-compute', 'Running ML notebooks on a GPU');
  const openrouter = pick('openrouter', 'model-apis', 'Many providers behind one key');
  const tieBreakWinner = recommendationEntry({
    title: 'A Polish model, open to anyone',
    permalink: '/docs/opportunities/model-apis/a-polish-model',
    section: 'opportunities',
    group: 'model-apis',
    access: open({region: 'Open to anyone — no country restriction', account: 'none'}),
  });
  const ranked = rankOpportunityMatches([colab, tieBreakWinner, openrouter, studio], '', 'build');
  assert.equal(ranked[0].title, 'A Polish model, open to anyone', 'the list order is unchanged: friction first');
  const build = suggestedStarts(ranked, 'build');
  assert.equal(build.tier, 'editors');
  assert.deepEqual(
    build.starts.map((start) => start.entry.title),
    ['google-ai-studio', 'openrouter', 'google-colab'],
    "the reviewed order, not the list's tie-break, and not the row that is merely open to anyone",
  );
  assert(build.starts.every((start) => start.question === null), "an editors' pick carries no shelf question");
  assert(!openToAnyone(studio.access), 'a pick does not have to be open everywhere: its Who and where says where');

  // Each condition, one at a time.
  const noStart = (rows, why, options) => assert.equal(suggestedStarts(rows, 'build', options).tier, null, why);
  noStart([{...studio, access: open({status: 'check'})}], '"Status unclear" is never a start');
  noStart([{...studio, access: open({status: 'closing'})}], 'a closing route is never a start');
  noStart([{...studio, assistive: true}], 'material made for one way of working is never the start for everyone');
  noStart([{...studio, recommendedFor: null}], 'a landmark without its "Recommended for" is not a pick');
  noStart([pick('a-pick-nobody-listed', 'model-apis', 'Someone')], 'only the reviewed list makes a pick a start for a need');
  noStart([{...studio, section: 'opportunities', group: 'communities', permalink: '/docs/opportunities/communities/google-ai-studio'}], 'a pick that no longer answers the need is not its start');
  noStart(
    [{...studio, access: open({status: 'deadline', deadline: '2026-10-20'})}],
    'a fixed deadline the reader’s day has passed is not a start',
    {today: '2026-10-27'},
  );
  assert.equal(
    suggestedStarts([{...studio, access: open({status: 'deadline', deadline: '2026-10-31'})}], 'build', {today: '2026-10-27'}).tier,
    'editors',
    'a deadline still ahead is',
  );
  assert.equal(suggestedStarts([studio, colab, openrouter], 'build', {limit: 2}).starts.length, 2, 'the limit holds');

  // Tier 2: a shelf's suggested start, the first for each question in the
  // map's order, with that question; only where no editors' pick fits.
  const credit = (id, group, rank, overrides = {}) => recommendationEntry({
    title: id,
    permalink: `/docs/opportunities/credits#shelf-entry-${id}`,
    section: 'opportunities',
    group: 'startup-research-credits',
    shelf: 'startup-research-credits',
    start: {group: `startup-research-credits/${group}`, question: `My startup needs ${group}`, rank},
    access: open({audience: ['startups'], region: 'Needs investor backing'}),
    ...overrides,
  });
  const credits = suggestedStarts(
    [credit('cloud-b', 'cloud', 3), credit('model-a', 'model', 1), credit('cloud-a', 'cloud', 2), credit('model-b', 'model', 4, {access: open({status: 'check'})})],
    'credits',
  );
  assert.equal(credits.tier, 'shelf');
  assert.deepEqual(
    credits.starts.map((start) => [start.entry.title, start.question]),
    [['model-a', 'My startup needs model'], ['cloud-a', 'My startup needs cloud']],
    'one per question, in the shelf order, each with its question',
  );
  assert.equal(suggestedStarts([credit('model-a', 'model', 1), studio], 'build').tier, 'editors', 'the shelf start answers another need');
  assert.deepEqual(suggestedStarts([tieBreakWinner], 'build'), {tier: null, starts: []}, 'otherwise none: no pick from the list order');

  // With no need chosen, one editors' pick per need, in the need order.
  const kaggle = pick('kaggle-competitions', 'competitions-hackathons', 'A first scored ML project', {access: open({region: 'Global (per-contest rules)', audience: []})});
  assert.deepEqual(
    suggestedStarts([kaggle, colab, studio], 'any').starts.map((start) => start.entry.title),
    ['google-ai-studio', 'kaggle-competitions'],
  );

  // A round its own record says is closed is not a start (round 3 critique,
  // fix 2): Outreachy was experience's second pick while its deadline line
  // read "Initial applications for the December 2026 cohort are closed".
  const closedRound = (deadline) => [{...studio, access: open({status: 'cohort', deadline})}];
  noStart(closedRound('Initial applications for the December 2026 cohort are closed. New applicants should join the announcements list.'), 'applications are closed');
  noStart(closedRound("The July 2026 window has closed. GitHub's documentation says applications open every July."), 'the window has closed');
  assert.equal(
    suggestedStarts(closedRound('Applications open every July for one month.'), 'build').tier,
    'editors',
    'a set round whose record says nothing is closed still is',
  );

  // With a country entered (round 3 critique, fix 1): a start lists that
  // country or has no country limit and does not name it. The list keeps a
  // "supported countries" route; the box does not suggest it.
  const global = pick('github-pages', 'model-apis', 'A first public link', {access: open({region: 'Global'})});
  const listsKenya = pick('openrouter', 'model-apis', 'Many providers behind one key', {access: open({region: 'Kenya and Uganda', countries: ['Kenya', 'Uganda']})});
  const kenya = foldRegion('Kenya');
  const supported = {...studio, access: open({region: 'Google-supported countries and territories'})};
  assert.deepEqual(
    suggestedStarts([supported, listsKenya, global], 'build', {region: kenya}).starts.map((start) => start.entry.title),
    ['openrouter', 'github-pages'],
    'a pick open in "supported countries" is not suggested to a reader in Kenya; one that lists Kenya and one open everywhere are',
  );
  assert(matchesRegion(supported.access, kenya), 'the list still keeps it, under the wider programs');
  noStart([supported], 'with no start that fits the country, none', {region: foldRegion('Iran')});
  noStart(
    [{...studio, access: open({region: 'No country eligibility list is published, but the official terms exclude applicants established or operating in Belarus, China, Cuba'})}],
    'an exclusion written only in prose keeps it out of the box',
    {region: foldRegion('China')},
  );
  assert(!startFitsCountry({region: 'Worldwide, except applicants in China', countries: []}, foldRegion('China')), 'open everywhere but naming the country');
  assert(startFitsCountry({region: 'Worldwide, except applicants in China', countries: []}, foldRegion('Japan')), 'naming another country');
  assert(startFitsCountry({region: 'Worldwide, except Niger', countries: []}, foldRegion('Nigeria')), 'whole words: Niger is not Nigeria');
  assert(!startFitsCountry({region: 'Worldwide except the Russian Federation', countries: []}, foldRegion('Russia')), 'every spelling the aliases know');
  assert(!startFitsCountry({region: 'Global', countries: [], excludedCountries: ['Cuba']}, foldRegion('Cuba')), 'an exclusion list');
  assert(startFitsCountry(studio.access, ''), 'no country entered: no country rule');

  // The shelf tier does not bring back an editors' pick that was read
  // against the need and left out of it (round 3 critique, fix 7): GitHub
  // Sponsors under "Money: grants and scholarships".
  const funding = (id, group, rank, overrides = {}) => recommendationEntry({
    title: id,
    permalink: `/docs/opportunities/funding-grants#shelf-entry-${id}`,
    section: 'opportunities',
    group: 'funding-grants',
    shelf: 'funding-grants',
    start: {group: `funding-grants/${group}`, question: `Fund ${group}`, rank},
    access: open({region: 'Global'}),
    ...overrides,
  });
  const sponsors = funding('github-sponsors', 'community', 1, {landmark: 'A reference point.', recommendedFor: 'Contributors who want users to fund their work'});
  assert.deepEqual(
    suggestedStarts([sponsors, funding('a-grant', 'compute', 2)], 'money').starts.map((start) => start.entry.title),
    ['a-grant'],
    "an editors' pick left out of this need's reviewed list is not its shelf start either",
  );
}

// The Language Navigator (round 3, E2): our editors' picks for a newcomer in
// the chosen language lead, the one in fewer languages first; otherwise the
// first in the stated order, never material made for one way of working.
{
  const row = (title, languages, overrides = {}) => recommendationEntry({title, permalink: `/fixture/${title}`, languages, ...overrides});
  const editors = {landmark: 'A reference point.', recommendedFor: 'Someone', landmarkReviewed: '2026-09-24'};
  const ranked = rankLanguageMatches([
    row('An English course dubbed into Spanish', ['en', 'es', 'pt'], editors),
    row('A Spanish course with an English translation', ['es', 'en'], editors),
    row('A Spanish video channel', ['es'], {...editors, cost: 'free-tier', group: 'video-podcasts', format: 'video'}),
    row('A curriculum translated into fifty', ['en', 'es', 'fr', 'de', 'ja'], editors),
    row('An intermediate Spanish pick', ['es'], {...editors, level: 'intermediate'}),
    row('A plain Spanish course', ['es']),
  ]);
  // Made in the language: its first-listed (original) language (round 3
  // critique, fix 6: Harvard CS50x, English with AI-dubbed lectures, was a
  // Spanish start under "one of at most three languages").
  assert.deepEqual(
    languagePicks(ranked, 'es').map((entry) => entry.title),
    ['A Spanish video channel', 'A Spanish course with an English translation'],
    'newcomer picks made in the language, the one only in it first; a dub, a translation into many and an intermediate pick are not',
  );
  assert.deepEqual(languagePicks(ranked, 'pt'), [], 'a dub is not a pick in that language either');
  assert.deepEqual(languagePicks(ranked, 'ko'), []);
  const screenReader = row('A course for screen-reader users', ['ja', 'en'], {assistive: true});
  const plain = row('A Japanese course', ['ja'], {cost: 'free-tier'});
  const order = rankLanguageMatches([plain, screenReader]);
  assert.equal(order[0].title, 'A course for screen-reader users', 'the stated order is unchanged');
  assert.equal(firstInStatedOrder(order).title, 'A Japanese course', 'but it is never the first for everyone');
  assert.deepEqual(languagePicks([{...screenReader, ...editors}], 'ja'), [], 'nor a pick for everyone');
  // The four shown under the starts skip them and material made for one
  // way of working, which stays in the fold (round 3 critique, fix 5).
  const second = row('A second Japanese course', ['ja'], {cost: 'freemium'});
  const pickRow = row('A Japanese pick', ['ja'], {...editors, cost: 'freemium', format: 'video'});
  const four = inStatedOrder(rankLanguageMatches([plain, screenReader, second, pickRow]), [pickRow], 4);
  assert.deepEqual(four.map((entry) => entry.title), ['A Japanese course', 'A second Japanese course']);
}

// The stated order's "written in your language" is the picks' test too: the
// first language the record lists (round 4, 2026-10-27). Harvard CS50x,
// English with AI-dubbed lectures ([en, es, pt]), was the one Portuguese
// start and sat above two courses made in Spanish. These rows carry the
// ranking fields of the records on 2026-10-27; none is an editors' pick.
{
  const row = (title, languages, overrides = {}) => recommendationEntry({title, permalink: `/fixture/${title}`, languages, format: null, ...overrides});
  const cs50x = row('Harvard CS50x', ['en', 'es', 'pt'], {group: 'courses', format: 'mixed'});
  const portugal = row('Academia Portugal Digital', ['pt', 'en'], {group: 'learning-platforms'});
  const sada = row('Smart Africa Digital Academy', ['en', 'fr', 'pt'], {group: 'learning-platforms'});
  const freeCodeCamp = row('freeCodeCamp in Spanish, Portuguese, and Chinese', ['es', 'pt-BR', 'zh-Hans'], {group: 'courses', format: 'interactive'});
  const platzi = row('Curso Gratis de Lovable (Platzi)', ['es'], {group: 'courses-you-can-finish'});
  const unesco = row('UNESCO ED-004', ['es'], {group: 'courses-you-can-finish'});
  const pt = rankLanguageMatches([cs50x, sada, portugal], 'pt');
  assert.equal(firstInStatedOrder(pt).title, 'Academia Portugal Digital', "Portuguese's first start is made in Portuguese, not a course dubbed into it");
  assert.deepEqual(pt.map((entry) => entry.title), ['Academia Portugal Digital', 'Harvard CS50x', 'Smart Africa Digital Academy']);
  assert.deepEqual(
    rankLanguageMatches([cs50x, unesco, platzi, freeCodeCamp], 'es').map((entry) => entry.title),
    ['freeCodeCamp in Spanish, Portuguese, and Chinese', 'Curso Gratis de Lovable (Platzi)', 'UNESCO ED-004', 'Harvard CS50x'],
    'freeCodeCamp lists es first and stays first; CS50x comes after the courses made in Spanish',
  );
  assert.equal(rankLanguageMatches([cs50x, portugal])[0].title, 'Harvard CS50x', 'with no language the order is unchanged');
}

const languageLabels = JSON.parse(
  fs.readFileSync(
    path.join(projectRoot, 'src/data/languageLabels.json'),
    'utf8',
  ),
);
const languageEntries = [];
const exactCountryCounts = new Map();
for (const file of walkMarkdownFiles(path.join(projectRoot, 'docs'))) {
  for (const country of optionalInlineFrontmatterList(
    file,
    'access_countries',
  )) {
    exactCountryCounts.set(country, (exactCountryCounts.get(country) ?? 0) + 1);
  }
  const codes = optionalInlineFrontmatterList(file, 'language_codes');
  if (codes.length === 0) {
    continue;
  }
  for (const code of codes) {
    assert(
      languageLabels[code],
      `${path.relative(projectRoot, file)} uses unlabelled language code ${code}`,
    );
  }
  languageEntries.push({file, codes});
}
assert(
  languageEntries.length >= 28,
  'the verified multilingual shelf unexpectedly lost indexed resources',
);
// Four since 2026-09-13. The fourth is microsoft/mcp-for-beginners, which
// carries translations/sw produced by the same CO-OP Translator GitHub Action
// as the two sibling "for Beginners" curricula already counted here — verified
// against the repository contents API that day: 55 translation directories,
// `sw` among them, and `es` structurally complete at the same 21 top-level
// entries as `en`. The number is raised because a route was genuinely added,
// not to make this pass; if it drops, a Kiswahili route has gone missing.
assert.equal(
  languageEntries.filter(({codes}) => codes.includes('sw')).length,
  4,
  'the four officially verified Microsoft Kiswahili routes must stay discoverable',
);
for (const country of ['Malaysia', 'Thailand', 'Sri Lanka']) {
  assert(
    (exactCountryCounts.get(country) ?? 0) >= 2,
    `${country} must retain an open regional platform beside AWS re/Start`,
  );
}
for (const [relativeFile, expectedCodes] of [
  [
    'docs/learn/courses/career-and-regional/rakyat-digital-malaysia.md',
    ['en', 'ms', 'ta'],
  ],
  [
    'docs/learn/courses/career-and-regional/thai-mooc.md',
    ['th'],
  ],
  [
    'docs/learn/courses/career-and-regional/dp-education-coding-school-sri-lanka.md',
    ['si'],
  ],
  [
    'docs/learn/courses/career-and-regional/ai-campus-germany.md',
    ['de', 'en'],
  ],
  [
    'docs/learn/courses/career-and-regional/openhpi.md',
    ['de', 'en'],
  ],
  [
    'docs/learn/courses/ai-and-ml/google-machine-learning-crash-course.md',
    [
      'en',
      'ar',
      'bn',
      'de',
      'es',
      'fa',
      'fr',
      'he',
      'hi',
      'id',
      'it',
      'ja',
      'ko',
      'pl',
      'pt-BR',
      'ru',
      'th',
      'tr',
      'uk',
      'vi',
      'zh-Hans',
      'zh-Hant',
    ],
  ],
  [
    'docs/learn/courses/coding-foundations/full-stack-open.md',
    ['en', 'fi', 'es', 'fr', 'pt-BR', 'zh-Hans'],
  ],
  [
    'docs/learn/courses/ai-assisted-development/prompt-engineering-guide.md',
    [
      'en',
      'ar',
      'ca',
      'de',
      'es',
      'fi',
      'fr',
      'it',
      'ja',
      'ko',
      'pt',
      'ru',
      'tr',
      'zh-Hans',
    ],
  ],
  [
    'docs/learn/documentation/mdn.md',
    ['en', 'de', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'ru', 'zh-Hans', 'zh-Hant'],
  ],
  [
    'docs/learn/documentation/pro-git.md',
    [
      'en',
      'az',
      'bg',
      'de',
      'el',
      'es',
      'fa',
      'fr',
      'ja',
      'ko',
      'nl',
      'ru',
      'sl',
      'sr-Cyrl',
      'sv',
      'tl',
      'tr',
      'uk',
      'zh-Hans',
    ],
  ],
]) {
  assert.deepEqual(
    optionalInlineFrontmatterList(
      path.join(projectRoot, relativeFile),
      'language_codes',
    ),
    expectedCodes,
    `${relativeFile} must retain its provider-verified language indexing`,
  );
}
// The OWASP LLM Top 10 page describes the 2026 edition, which is English only
// (verified 2026-09-24); its ten translations belong to the 2025 edition and
// are named in the prose, so the page must not index them as exact codes.
assert.deepEqual(
  optionalInlineFrontmatterList(
    path.join(projectRoot, 'docs/learn/external-guides/owasp-llm-top-10.md'),
    'language_codes',
  ),
  [],
  'docs/learn/external-guides/owasp-llm-top-10.md must not index the 2025 translations as codes of the 2026 edition',
);
for (const vagueFile of [
  'docs/opportunities/communities/pyladies.md',
  'docs/opportunities/free-training/gale-presents-udemy-through-your-library.md',
]) {
  assert.deepEqual(
    optionalInlineFrontmatterList(path.join(projectRoot, vagueFile), 'language_codes'),
    [],
    `${vagueFile} must not turn a provider's variable/vague language claim into exact filter data`,
  );
}

// "No country limit" (openToAnyone, plugins/lib/access-countries.js). The
// broad-region test it first used passed a Bulgaria-only course on the words
// "no country restriction" and rejected "worldwide" (measured 2026-09-23).
// Since 2026-10-27 "Global" counts only as the region's scope: Liberapay
// passed on the name of a page (round 3 editorial review, E1).
for (const [access, want, why] of [
  [{region: "Supported countries and currencies are listed on Liberapay's Global page; recipients need a Stripe or PayPal account.", countries: []}, false, 'a page called Global is not a scope'],
  [{region: 'No blanket global entitlement: age, service availability and EU/US sanctions and export rules apply.', countries: []}, false, '"global" inside a denial'],
  [{region: 'Eligibility is organization-, program- and machine-specific rather than global.', countries: []}, false, '"rather than global"'],
  [{region: 'Cloudflare global serverless GPU network; no Regional Services support', countries: []}, false, 'a network described as global'],
  [{region: 'Global, except applicants from Cuba, Iran, Syria, North Korea, Russia, Belarus or Ukraine.', countries: []}, false, 'a scope with an exception named after it'],
  [{region: 'Global except legally restricted jurisdictions (18+; local work authorization required)', countries: []}, false, 'the same, without the comma'],
  [{region: 'Global, subject to export controls, sanctions and technology-access restrictions.', countries: []}, false, 'a scope with its limits after it'],
  [{region: 'Global (enrolled students)', countries: []}, true, '"Global (…)" is the scope'],
  [{region: 'Global.', countries: []}, true, 'Global, as a sentence'],
  [{region: 'Global; German platform with German and English learning opportunities', countries: []}, true, 'Global, then a clause'],
  [{region: 'Global — PhD students at accredited institutions in any country', countries: []}, true, 'Global, then a dash'],
  [{region: 'Global', countries: [], excludedCountries: ['Russia']}, false, 'a recorded exclusion is a limit'],
  [{region: 'Bulgarian-language online course; no country restriction', countries: ['Bulgaria']}, false, 'a named country list is a limit, whatever the prose says'],
  [{region: 'Civil society worldwide.', countries: []}, true, 'worldwide is open to anyone'],
  [{region: 'Worldwide; eligibility is not restricted by geographic location', countries: []}, true, 'stated with no country'],
  [{region: 'Global', countries: []}, true, 'global'],
  [{region: 'Varies by participating country', countries: []}, false, 'vague is not open'],
  [{region: 'No project-specific country or residence gate is published', countries: []}, true, 'no country gate'],
]) {
  assert.equal(openToAnyone(access), want, `openToAnyone(${JSON.stringify(access.region)}): ${why}`);
}

// A passed date marks only rows whose date IS the window, and nothing before
// the reader's clock is known.
for (const [item, today, want] of [
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-20'}, '2026-09-23', true],
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-23'}, '2026-09-23', false],
  [{lifecycle: 'closing', lifecycleDate: '2026-01-01'}, '2026-09-23', true],
  [{lifecycle: 'cohort', lifecycleDate: '2026-01-01'}, '2026-09-23', false],
  [{lifecycle: 'deadline', lifecycleDate: '2026-01-01'}, null, false],
  [{lifecycle: 'deadline', lifecycleDate: null}, '2026-09-23', false],
  // Anywhere on Earth, in the record's own words: one more day, as on
  // /closing-soon. An entry page passes its access_deadline words and region
  // (ResourceMeta), so the day alone is not all it reads.
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-22', lifecycleNote: '2026-09-22 23:59 AoE'}, '2026-09-23', false],
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-22', lifecycleNote: '2026-09-22 23:59 AoE'}, '2026-09-24', true],
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-22', lifecycleNote: '2026-09-22', access: {region: 'Worldwide; deadlines are Anywhere on Earth'}}, '2026-09-23', false],
  [{lifecycle: 'deadline', lifecycleDate: '2026-09-22', lifecycleNote: '2026-09-22 23:59 CET', access: {region: 'Worldwide'}}, '2026-09-23', true],
]) {
  assert.equal(datePassed(item, today), want, `datePassed(${JSON.stringify(item)}, ${today})`);
}
assert.equal(readerToday(new Date('2026-09-23T23:30:00Z')), '2026-09-23', 'the reader date is ISO and UTC');

// "When can you start?" (matchesStatus): what each answer lists, for every
// kind of row, before the reader's clock is known (null) and on the day
// before, the day of and the day after a row's date. This pins the behaviour
// as it is on 2026-11-28; no test named it before. One open question for the
// owner: "Wait for a cohort" also lists deadline rows whose day has not
// passed, and undated ones. If it should list cohorts only, its column below
// changes on purpose.
{
  const DAY = '2026-12-03';
  const TODAYS = [null, '2026-12-02', DAY, '2026-12-04'];
  const access = (status, deadline = null) => ({region: '', countries: [], audience: [], status, account: null, deadline});
  const rows = {
    open: access('open'),
    check: access('check'),
    'cohort, undated': access('cohort'),
    'cohort, dated': access('cohort', DAY),
    'deadline, undated': access('deadline'),
    'deadline, dated': access('deadline', DAY),
    // A hub page's access_deadline: the day first, the record's words after.
    'deadline, dated with words': access('deadline', `${DAY} 17:00 UTC — the second round's registration`),
    'closing, dated': access('closing', DAY),
  };
  // Per filter, per row: the answer for each `today` in TODAYS.
  const T = true;
  const F = false;
  const want = {
    any: {open: [T, T, T, T], check: [T, T, T, T], 'cohort, undated': [T, T, T, T], 'cohort, dated': [T, T, T, T],
      'deadline, undated': [T, T, T, T], 'deadline, dated': [T, T, T, T], 'deadline, dated with words': [T, T, T, T], 'closing, dated': [T, T, T, T]},
    'start-now': {open: [T, T, T, T], check: [F, F, F, F], 'cohort, undated': [F, F, F, F], 'cohort, dated': [F, F, F, F],
      'deadline, undated': [F, F, F, F], 'deadline, dated': [F, F, F, F], 'deadline, dated with words': [F, F, F, F], 'closing, dated': [F, F, F, F]},
    // "Apply by a deadline": a published day still ahead (today included).
    'apply-now': {open: [F, F, F, F], check: [F, F, F, F], 'cohort, undated': [F, F, F, F], 'cohort, dated': [T, T, T, F],
      'deadline, undated': [F, F, F, F], 'deadline, dated': [T, T, T, F], 'deadline, dated with words': [T, T, T, F], 'closing, dated': [T, T, T, F]},
    // "Wait for a cohort": every cohort, and deadline rows not yet passed.
    cohort: {open: [F, F, F, F], check: [F, F, F, F], 'cohort, undated': [T, T, T, T], 'cohort, dated': [T, T, T, T],
      'deadline, undated': [T, T, T, T], 'deadline, dated': [T, T, T, F], 'deadline, dated with words': [T, T, T, F], 'closing, dated': [F, F, F, F]},
  };
  assert.deepEqual(Object.keys(want), [...STATUS_VALUES], 'every answer the select offers is in the table');
  for (const [filter, byRow] of Object.entries(want)) {
    assert.deepEqual(Object.keys(byRow), Object.keys(rows), `${filter}: every kind of row`);
    for (const [name, answers] of Object.entries(byRow)) {
      TODAYS.forEach((today, index) => {
        assert.equal(matchesStatus(rows[name], filter, today), answers[index], `matchesStatus(${name}, ${filter}, ${today})`);
      });
    }
  }
  assert.equal(deadlineDay(rows['deadline, dated with words']), DAY, 'the day a recorded deadline begins with');
  assert.equal(deadlineDay(access('deadline', 'Between rounds: no date yet')), null, 'words with no day');
}

// Anywhere on Earth (review 2026-11-28): /closing-soon kept such a window
// open a day past its date while "Apply by a deadline" dropped it. The
// row's `aoe` (plugins/lib/opportunity-offers.js, by the same test) now gives
// a deadline or a closing that day here too; a cohort's day may be its start
// and gets no grace on either page.
{
  const dated = (status) => ({region: '', countries: [], audience: [], status, account: null, deadline: '2026-12-03'});
  assert.equal(matchesStatus(dated('deadline'), 'apply-now', '2026-12-04', true), true, 'the day after an AoE date it is still open');
  assert.equal(matchesStatus(dated('deadline'), 'apply-now', '2026-12-04'), false, 'without AoE it closed on its date');
  assert.equal(matchesStatus(dated('deadline'), 'apply-now', '2026-12-05', true), false, 'two days after, closed either way');
  assert.equal(matchesStatus(dated('deadline'), 'apply-now', '2026-12-03', true), true, 'and on its date');
  assert.equal(matchesStatus(dated('deadline'), 'cohort', '2026-12-04', true), true, '"Wait for a cohort" keeps it as long');
  assert.equal(matchesStatus(dated('deadline'), 'cohort', '2026-12-05', true), false);
  assert.equal(matchesStatus(dated('closing'), 'apply-now', '2026-12-04', true), true, 'a closing service too');
  assert.equal(matchesStatus(dated('cohort'), 'apply-now', '2026-12-04', true), false, 'a cohort day gets no grace');
  assert.equal(matchesStatus(dated('open'), 'start-now', '2026-12-04', true), true, 'an open row is unchanged');
}

// The navbar search appends ?_highlight=… to a URL that already has ?q=, so
// every suggestion for a person or directory row opened on an empty filter
// ("0 of 992 shown") until readSearchParams read the second ? as &.
assert.equal(
  readSearchParams('?q=Andrej%20Karpathy?_highlight=karpathy').get('q'),
  'Andrej Karpathy',
  'a second ? starts another parameter',
);
assert.equal(readSearchParams('?q=a%3Fb').get('q'), 'a?b', 'an encoded ? stays in the value');
assert.equal(readSearchParams('').get('q'), null);

// "Who are you?" (2026-09-24). Who can apply, from plugins/lib/audience.js:
// a specific answer matches routes that name that group or `anyone`; a route
// that records nothing is shown only under 'any', never as a match.
{
  const shared = createRequire(import.meta.url)('../plugins/lib/audience.js');
  assert.deepEqual(AUDIENCE_VALUES, shared.AUDIENCE_VALUES, 'the Navigator reads the validators\' list');
  assert.deepEqual(AUDIENCE_FILTER_VALUES, ['any', ...shared.AUDIENCE_VALUES]);
  for (const value of AUDIENCE_VALUES) {
    assert.ok(AUDIENCE_READER_LABELS[value], `no reader label for '${value}'`);
    assert.ok(shared.AUDIENCE_DEFINITIONS[value], `no definition for '${value}'`);
  }
  assert.ok(AUDIENCE_VALUES.length >= 9 && AUDIENCE_VALUES.length <= 14, 'about a dozen values, not a survey');
  assert.equal(AUDIENCE_VALUES[0], 'anyone', 'the reader with no affiliation is asked about first');

  const route = (audience) => ({region: 'Global', countries: [], status: 'open', audience});
  const students = route(['students', 'educators']);
  const open = route(['anyone']);
  const unrecorded = route([]);
  const legacy = {region: 'Global', countries: [], status: 'open'};
  for (const access of [students, open, unrecorded, legacy]) {
    assert.equal(matchesAudience(access, 'any'), true, 'no preference narrows nothing');
  }
  assert.equal(matchesAudience(students, 'students'), true);
  assert.equal(matchesAudience(students, 'educators'), true, 'a route may admit several groups');
  assert.equal(matchesAudience(students, 'researchers'), false);
  assert.equal(matchesAudience(open, 'students'), true, 'a route open to anyone is open to a student');
  assert.equal(matchesAudience(open, 'anyone'), true);
  assert.equal(matchesAudience(students, 'anyone'), false, 'a student-only route is not open to a reader with no status');
  assert.equal(matchesAudience(unrecorded, 'students'), false, 'not recorded is never a match');
  assert.equal(matchesAudience(legacy, 'anyone'), false, 'an access block from before the field is not recorded either');
  assert.deepEqual([students, open, unrecorded, legacy].map(audienceRecorded), [true, true, false, false]);

  // The URL: ?audience=, closed — a stale value degrades to 'any' — and the
  // default is never written.
  assert.equal(readAllowedQueryValue('?audience=researchers', 'audience', AUDIENCE_FILTER_VALUES), 'researchers');
  assert.equal(readAllowedQueryValue('?audience=wizards', 'audience', AUDIENCE_FILTER_VALUES), null);
  for (const value of AUDIENCE_FILTER_VALUES) {
    const query = updateQueryString('?need=build', {audience: {value, fallback: 'any'}});
    assert.equal(
      readAllowedQueryValue(`?${query}`, 'audience', AUDIENCE_FILTER_VALUES) ?? 'any',
      value,
      `?audience=${value} did not round-trip`,
    );
    if (value === 'any') assert.equal(query, 'need=build', 'the default is not written');
  }

  // One rule for both validators: closed, non-empty, no repeats, `anyone` alone.
  const problems = shared.audienceProblems;
  assert.deepEqual(problems(['students', 'educators']), []);
  assert.deepEqual(problems(['anyone']), []);
  assert.match(problems([]).join(), /non-empty/);
  assert.match(problems('students').join(), /non-empty list/);
  assert.match(problems(['wizards']).join(), /names 'wizards'/);
  assert.match(problems(['students', 'students']).join(), /repeats 'students'/);
  assert.match(problems(['anyone', 'students']).join(), /stands alone/);
}

// THE PICKS ARE DATA (2026-11-01). Which Featured rows start each need and
// each "Who are you?" page, and which reader questions belong to each group,
// are data/navigator-picks.json: the list holds the editorial choice and the
// page decides what is current. Until this date the lists were constants in
// plugins/lib/navigator-need.js and opportunity-audiences.js, and a pick whose
// round closed was deleted by hand and put back by hand. Here, before any
// build: the file's shape is closed, every id is a live Featured row, every
// question names a shelf group; and, on fixtures, a listed pick that cannot
// be suggested today is listed but not shown, and comes back in its place.
// The built rows are held to the same lists in test-navigator-projection.mjs
// and test-opportunity-pages.mjs.
{
  const require = createRequire(import.meta.url);
  const needLib = require('../plugins/lib/navigator-need.js');
  const audienceLib = require('../plugins/lib/opportunity-audiences.js');
  const {AUDIENCE_VALUES: AUDIENCE_KEYS} = require('../plugins/lib/audience.js');
  const {isTombstone} = require('../plugins/lib/row-state.js');
  const file = JSON.parse(fs.readFileSync('data/navigator-picks.json', 'utf8'));
  assert.deepEqual(Object.keys(file).sort(), ['audienceQuestions', 'audiences', 'comment', 'needs', 'notes'], 'data/navigator-picks.json: a closed set of keys');
  assert.equal(typeof file.comment, 'string');
  assert.deepEqual(needLib.NEED_PICK_ORDER, file.needs, 'the need picks are the file\'s');
  assert.deepEqual(audienceLib.AUDIENCE_PICK_ORDER, file.audiences, 'the audience picks are the file\'s');
  assert.deepEqual(audienceLib.HOME_QUESTIONS, file.audienceQuestions, 'the home questions are the file\'s');
  assert.deepEqual(Object.keys(file.needs).sort(), [...needLib.NEED_VALUES].sort(), 'needs: one list per need, no other key');
  for (const table of ['audiences', 'audienceQuestions']) {
    for (const key of Object.keys(file[table])) assert(AUDIENCE_KEYS.includes(key), `${table}: '${key}' is not an audience (plugins/lib/audience.js)`);
  }
  const lists = [
    ...Object.entries(file.needs).map(([key, ids]) => [`needs.${key}`, ids]),
    ...Object.entries(file.audiences).map(([key, ids]) => [`audiences.${key}`, ids]),
    ...Object.entries(file.audienceQuestions).map(([key, ids]) => [`audienceQuestions.${key}`, ids]),
  ];
  for (const [where, ids] of lists) {
    assert(Array.isArray(ids) && ids.every((id) => typeof id === 'string' && id.length > 0), `${where}: a list of keys`);
    assert.equal(new Set(ids).size, ids.length, `${where} repeats a key`);
  }
  for (const [key, ids] of Object.entries(file.needs)) {
    assert(ids.length <= needLib.STARTS_SHOWN, `needs.${key}: ${ids.length} picks, more than the ${needLib.STARTS_SHOWN} a ?need= answer shows`);
  }
  assert.deepEqual(Object.keys(file.notes).sort(), ['audienceQuestions', 'audiences', 'needs']);
  for (const [table, allowed] of [['needs', needLib.NEED_VALUES], ['audiences', AUDIENCE_KEYS]]) {
    for (const [key, note] of Object.entries(file.notes[table])) {
      assert(key === 'all' || allowed.includes(key), `notes.${table}.${key}: not a ${table === 'needs' ? 'need' : 'audience'}`);
      assert(typeof note === 'string' && note.length > 0, `notes.${table}.${key}: a sentence`);
    }
  }
  assert(typeof file.notes.audienceQuestions === 'string' && file.notes.audienceQuestions.length > 0);

  // Every id a live Featured row; every question a shelf group.
  const landscape = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
  const featured = new Map();
  const live = new Set();
  const groupKeys = new Set();
  for (const category of landscape.categories) {
    for (const shelf of category.subcategories) {
      if (category.key === 'opportunities') for (const group of shelf.intents?.groups ?? []) groupKeys.add(`${shelf.key}/${group.key}`);
      for (const item of shelf.items) {
        if (isTombstone(item)) continue;
        const id = item.kind === 'hub' ? item.permalink.split('/').filter(Boolean).pop() : item.id;
        live.add(id);
        if (item.landmark && item.recommendedFor && item.lifecycle !== 'retired') featured.set(id, item);
      }
    }
  }
  for (const [where, ids] of lists.filter(([where]) => !where.startsWith('audienceQuestions.'))) {
    for (const id of ids) {
      assert(live.has(id), `${where}: '${id}' is not a row in data/landscape.json — renamed or removed? (npm run landscape:find -- ${id})`);
      assert(featured.has(id), `${where}: '${id}' is not a Featured row (a landmark and a "Recommended for", not retired)`);
    }
  }
  for (const [where, keys] of lists.filter(([where]) => where.startsWith('audienceQuestions.'))) {
    for (const key of keys) assert(groupKeys.has(key), `${where}: '${key}' is not an Opportunities shelf's intents group`);
  }

  // A listed pick that cannot be suggested today is listed, not shown; the
  // next listed pick moves up, and it comes back in its place when its
  // record says a reader can start. On whichever need lists two or more.
  const need = needLib.NEED_VALUES.find((value) => (file.needs[value] ?? []).length >= 2);
  assert(need, 'some need lists two picks');
  const shelf = Object.entries(needLib.NEED_FOR_SHELF).find(([, value]) => value === need)[0];
  const ids = file.needs[need];
  const listedBefore = JSON.stringify(needLib.NEED_PICK_ORDER);
  const open = (overrides = {}) => ({region: 'Global', countries: [], status: 'open', account: 'free', deadline: null, audience: ['anyone'], ...overrides});
  const listedRow = (id, access = open()) => recommendationEntry({
    title: id,
    permalink: `/docs/opportunities/${shelf}#shelf-entry-${id}`,
    section: 'opportunities',
    group: shelf,
    shelf,
    landmark: 'A reference point.',
    recommendedFor: `Readers who want ${id}`,
    landmarkReviewed: '2026-10-27',
    access,
  });
  const titles = (rows, options) => suggestedStarts(rows, need, options).starts.map((start) => start.entry.title);
  const shown = Math.min(ids.length, needLib.STARTS_SHOWN);
  assert.deepEqual(titles(ids.map((id) => listedRow(id))), ids.slice(0, shown), `${need}: every listed pick that can be suggested, in the listed order`);
  for (const [closed, why, options] of [
    [open({status: 'check'}), 'a status to check'],
    [open({status: 'closing'}), 'a closing route'],
    [open({status: 'cohort', deadline: 'Initial applications for the December 2026 cohort are closed. New applicants should join the announcements list.'}), 'a round its own record says is closed'],
    [open({status: 'deadline', deadline: '2026-10-01'}), 'a fixed deadline the reader’s day has passed', {today: '2026-10-27'}],
  ]) {
    const rows = ids.map((id, index) => listedRow(id, index === 0 ? closed : open()));
    assert.deepEqual(titles(rows, options), ids.slice(1, 1 + shown), `${need}: ${why} — the first pick is listed but not shown, and the next moves up`);
    assert.equal(
      suggestedStarts(rows, 'any', options).starts.find((start) => ids.includes(start.entry.title))?.entry.title,
      ids[1],
      `${need}: the overview opens with the first listed pick that can be suggested (${why})`,
    );
  }
  assert.deepEqual(
    titles(ids.map((id, index) => listedRow(id, index === 0 ? open({status: 'deadline', deadline: '2026-10-01'}) : open()))),
    ids.slice(0, shown),
    `${need}: with no day known, a dated pick is not ruled out`,
  );
  assert.deepEqual(
    titles(ids.map((id, index) => listedRow(id, index === 1 ? open({status: 'check'}) : open()))),
    ids.filter((_, index) => index !== 1).slice(0, shown),
    `${need}: a closed pick in the middle leaves the others in their order`,
  );
  assert.notEqual(
    suggestedStarts(ids.map((id) => listedRow(id, open({status: 'check'}))), need).tier,
    'editors',
    `${need}: when no listed pick can be suggested, none is shown`,
  );
  assert.equal(JSON.stringify(needLib.NEED_PICK_ORDER), listedBefore, 'showing or hiding a pick never edits the list');

  // The same on a "Who are you?" page, on whichever group lists two.
  const audience = Object.keys(file.audiences).find((key) => file.audiences[key].length >= 2);
  assert(audience, 'some group lists two picks');
  const groupIds = file.audiences[audience];
  const offer = (id, access = open()) => ({id, title: id, permalink: `/x#shelf-entry-${id}`, section: 'opportunities', kind: 'tools', flags: [], access, pick: {reason: `Readers who want ${id}`}});
  const pickStarts = (rows) => audienceLib.audienceStarts(rows, audience, {}).map((start) => start.offer.id);
  assert.deepEqual(pickStarts(groupIds.map((id) => offer(id))), groupIds.slice(0, 3), `${audience}: the listed picks, in order`);
  assert.deepEqual(
    pickStarts(groupIds.map((id, index) => offer(id, index === 0 ? open({status: 'check'}) : open()))),
    groupIds.slice(1, 4),
    `${audience}: a listed pick that cannot be suggested is not shown, and the next moves up`,
  );
}

console.log(
  'Discovery tests passed: exact countries, regional route depth, aliases, broad/global fallbacks, purpose groups, deterministic recommendations, verified language indexing, and who can apply.',
);
