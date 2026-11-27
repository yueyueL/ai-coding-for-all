// The Opportunity Navigator's offers and audience pages (discovery round,
// 2026-10-30): plugins/lib/opportunity-offers.js, plugins/lib/opportunity-audiences.js
// and the sitemap contract of plugins/opportunity-pages.js.
//
//   node scripts/test-opportunity-pages.mjs
//
// Fixtures first (no build needed), then — when .docusaurus holds a build's
// materials-index output — every projected offer against its own record:
// each sentence a reader sees is a record's words, each "Related tool guide"
// a tool guide that links the offer, each start a Featured row or a shelf's
// own, and no general tool on a group page (terms round, 2026-10-31).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const root = process.cwd();
const offersLib = require(path.join(root, 'plugins/lib/opportunity-offers.js'));
const audiencesLib = require(path.join(root, 'plugins/lib/opportunity-audiences.js'));
const {AUDIENCE_VALUES} = require(path.join(root, 'plugins/lib/audience.js'));
const {canSuggest, isAssistiveInputRoute, NEED_VALUES} = require(path.join(root, 'plugins/lib/navigator-need.js'));
const {startFitsCountry, regionExcludesQuery, foldRegion} = require(path.join(root, 'plugins/lib/access-countries.js'));
const plugin = require(path.join(root, 'plugins/opportunity-pages.js'));

const {KIND_KEYS, KIND_FOR_SHELF, KIND_FOR_TRACK, limitKinds, isClassified, guidesByOffer, makersByRow} = offersLib;
const {AUDIENCES, HOME_QUESTIONS, AUDIENCE_PICK_ORDER, GENERAL_TOOLS, isGeneralTool, audienceRows, audienceStarts, groupByKind, kindOrder, doorFor, AUDIENCE_GUIDES, guideLabel} = audiencesLib;

// ------------------------------------------------------------ fixtures

// Every audience value has a door and a page, in one order.
assert.deepEqual([...AUDIENCES.map((a) => a.key)].sort(), [...AUDIENCE_VALUES].sort(), 'every audience value has a door');
assert.deepEqual(plugin.ROUTES.map((r) => r.path), AUDIENCES.map((a) => `/opportunity-navigator/for/${a.key}`));

// The Navigator's scope: free or low-cost, settled, not retired.
const access = (over = {}) => ({region: '', countries: [], audience: [], status: 'open', account: 'free', deadline: null, ...over});
assert.equal(isClassified({cost: 'free', access: access()}), true);
for (const cost of ['paid', 'unknown', null]) assert.equal(isClassified({cost, access: access()}), false, `${cost} is out of scope`);
assert.equal(isClassified({cost: 'free', access: null}), false);
assert.equal(isClassified({cost: 'free', access: access({status: 'retired'})}), false);

// Limits: what flags "Limits apply", and what must not.
const facts = (eligibility, region) => ({...(eligibility ? {eligibility: {text: eligibility}} : {}), ...(region ? {region: {text: region}} : {})});
assert.deepEqual(limitKinds(access({excludedCountries: ['Cuba']}), {}, null), ['excluded']);
assert.deepEqual(limitKinds(access(), facts('You must be at least 18 and enrolled.'), null), ['age']);
assert.deepEqual(limitKinds(access(), facts('Global except legally restricted jurisdictions (18+; local work authorization).'), null), ['age', 'country']);
assert.deepEqual(limitKinds(access({region: 'Worldwide except the Greater China region.'}), {}, null), ['country']);
assert.deepEqual(limitKinds(access(), facts('Selection is invitation-only despite the linked application.'), null), ['invite']);
assert.deepEqual(limitKinds(access(), facts('Currently enrolled at a participating university.'), null), ['institutions']);
assert.deepEqual(limitKinds(access(), facts('Membership is only open to undergraduate CS students in the US and Canada.'), null), ['only']);
assert.deepEqual(limitKinds(access(), {}, 'Verify with GitHub Education. You must be at least 13.'), ['age'], 'an authored page’s access sentence counts');
for (const text of ['Requires macOS 14+ and Xcode.', 'Over 15+ providers are listed.', 'No published age or country rule.', 'Open to everyone with a free account.']) {
  assert.deepEqual(limitKinds(access(), facts(text), null), [], `"${text}" states no limit`);
}

// Who / Where / When tokens (whole-site round, 2026-11-11): short facts from
// the same record, never a new claim. Where:
const {whereToken, cardFact, studentKind} = offersLib;
assert.deepEqual(whereToken(access({countries: ['Türkiye']})), {kind: 'one', country: 'Türkiye'});
assert.deepEqual(whereToken(access({countries: ['Kenya', 'Ghana']})), {kind: 'some', count: 2, countries: ['Kenya', 'Ghana']});
assert.deepEqual(whereToken(access({region: 'Global'})), {kind: 'worldwide', limits: false});
assert.deepEqual(whereToken(access({region: 'Global, except applicants from Cuba, Iran and Syria.'})), {kind: 'worldwide', limits: true});
assert.deepEqual(whereToken(access({region: 'No eligibility-country list is recorded here; check the official page.'})), {kind: 'no-list'});
assert.deepEqual(whereToken(access({region: 'Provider-supported jurisdictions'})), {kind: 'no-list'});
assert.deepEqual(whereToken(access({region: 'Saudi Arabia'})), {kind: 'named', countries: ['Saudi Arabia']});
assert.deepEqual(whereToken(access({region: 'Staff, students and researchers of member institutions.'})), {kind: 'terms'});
// Review 2 (2026-11-12): a Where token never names a place the record does
// not limit the offer to, nor a fraction of its scope; it is read the way
// countryFit reads places; a country keeps the record's spelling.
for (const [region, want] of [
  ['Organisations or individuals with resource constraints; The Engine Room states it works with a wide array of organisations "usually within Latin America and sub-Saharan Africa".', {kind: 'terms'}],
  ["Students at the 174 universities on Kiro's list, in the Americas, Europe, Asia, Australia and New Zealand. The terms set no residency rule; no listed school is in Africa or South Asia.", {kind: 'terms'}],
  ['Primarily EU countries plus the UK, Serbia and Armenia; work authorisation must fit the project.', {kind: 'terms'}],
  ["Students from junior high to graduate school (post-secondary schools on Japan's education-ministry lists) and overseas university students with proof of enrollment; taught and assessed in Japanese.", {kind: 'terms'}],
  ['Regions where commercial Oracle Cloud Infrastructure is available; the US$300 credit is limited to select countries', {kind: 'terms'}],
  ["South Africa's national HPC centre; free for academic and public non-commercial public-interest use.", {kind: 'named', countries: ['South Africa']}],
  ['Students enrolled in an associate or bachelor’s programme in Türkiye, with an academic supervisor.', {kind: 'named', countries: ['Türkiye']}],
  // "Africa" is a bloc; South Africa, in any case, and the Central African
  // Republic are countries (BLOC_WORDS, rewritten without a lookbehind for
  // Safari before 16.4).
  ['Universities in south africa.', {kind: 'named', countries: ['South Africa']}],
  ['Students in the Central African Republic.', {kind: 'named', countries: ['Central African Republic']}],
  ['Students across Africa.', {kind: 'terms'}],
]) assert.deepEqual(whereToken(access({region})), want, region);
// A payment card only where the record says; silence is not "no card".
assert.equal(cardFact(['No credit card required: verified students get $100.']), 'not-required');
assert.equal(cardFact(['Includes starter credits and requires a valid payment method.']), 'required');
assert.equal(cardFact(['The checked pages do not state whether a payment method is needed up front.']), null);
assert.equal(cardFact(['A free tier with 1,000 requests a day.']), null);
// "Student offer" splits only where the record's words say which.
assert.equal(studentKind('student', 'Mistral Pro at $5.99 a month for verified students.'), 'discount');
assert.equal(studentKind('student', 'A 50% discount on the annual Premium subscription.'), 'discount');
assert.equal(studentKind('student', 'Twelve months of Tower Pro at no cost.'), 'free');
assert.equal(studentKind('student', 'The Student plan has the same usage limits as Pro.'), null);
assert.equal(studentKind('free', 'Free for everyone.'), null);

// The reader's country: one list of names, local names accepted, unknown
// text resolves to nothing (and filters nothing).
const {resolveCountry, countryFit, COUNTRY_NAMES} = require(path.join(root, 'plugins/lib/access-countries.js'));
assert(COUNTRY_NAMES.length > 190 && COUNTRY_NAMES.includes('India') && COUNTRY_NAMES.includes('Colombia'));
for (const [text, country] of [['india', 'India'], [' India ', 'India'], ['UK', 'United Kingdom'], ['Türkiye', 'Turkey'], ['中国', 'China'], ['Deutschland', 'Germany'], ['한국', 'South Korea'], ['Brasil', 'Brazil']]) {
  assert.equal(resolveCountry(text), country, `"${text}" is ${country}`);
}
for (const text of ['Colom', 'Zzzland', '', 'Europe']) assert.equal(resolveCountry(text), null, `"${text}" is not a country`);
// Three states. "Names other places only" is the only one hidden.
const fit = (over, country) => countryFit(access(over), country);
assert.equal(fit({countries: ['India']}, 'India'), 'names');
assert.equal(fit({countries: ['Kenya']}, 'India'), 'other', 'a list without the country');
assert.equal(fit({region: 'Global', excludedCountries: ['Cuba']}, 'Cuba'), 'other');
assert.equal(fit({region: 'Provider-supported jurisdictions'}, 'India'), 'unstated', 'Google Colab stays for India');
assert.equal(fit({region: 'Researchers worldwide are encouraged, except sanctioned people and Cuba, Iran, Syria.'}, 'Colombia'), 'unstated', 'worldwide except sanctioned stays');
assert.equal(fit({region: 'Researchers worldwide are encouraged, except sanctioned people and Cuba, Iran, Syria.'}, 'Iran'), 'other');
assert.equal(fit({region: "South Africa's national HPC centre; free for academic use."}, 'Colombia'), 'other', 'a country programme for elsewhere');
assert.equal(fit({region: 'Citizens of any country except Türkiye.'}, 'India'), 'unstated');
assert.equal(fit({region: 'Citizens of any country except Türkiye.'}, 'Turkey'), 'other');
assert.equal(fit({region: 'Researchers and organisations established in an EU Member State.'}, 'Germany'), 'names');
assert.equal(fit({region: 'Researchers and organisations established in an EU Member State.'}, 'India'), 'other');
assert.equal(fit({region: 'Students of member institutions.'}, 'India'), 'unstated');
// An authority or a product is not a place (review round 1, 2026-11-12):
// these rows, worldwide but for sanctions, were hidden from US readers, and
// the Azure free account from Germany and China.
for (const [region, country, want] of [
  ['Fully virtual with no country or residency requirement; as a US organisation SPAR must comply with US sanctions law, which may affect applicants in comprehensively sanctioned countries or regions.', 'United States', 'unstated'],
  ['Offered globally: US organisations with listed 501(c) designations apply via TechSoup; organisations elsewhere apply through a TechSoup Global partner NGO. Educational institutions are excluded.', 'United States', 'names'],
  ['No blanket global entitlement: age, service availability and EU/US sanctions and export rules apply.', 'United States', 'unstated'],
  ['No blanket global route: application country, age, service availability and EU/US sanctions apply.', 'United States', 'unstated'],
  ['The rules say the contest is open to all subject to their terms: contestants must be at the age of majority where they live and may not be resident in a US-embargoed or sanctioned country, and must attend in Cork.', 'United States', 'unstated'],
  ['Researchers must be of the age of majority in their jurisdiction and must not be on a US sanctions list or in a country on that list (Cuba, Iran, North Korea, Crimea, Sudan and Syria are named).', 'United States', 'unstated'],
  ['Researchers must be of the age of majority in their jurisdiction and must not be on a US sanctions list or in a country on that list (Cuba, Iran, North Korea, Crimea, Sudan and Syria are named).', 'Iran', 'other'],
  ["Researchers aged 14 or older (minors need a guardian's permission), except residents of US-sanctioned countries and current or recent Microsoft employees.", 'United States', 'unstated'],
  ['Azure is commercially available in 140 countries and regions, but this offer excludes Azure Government, Azure China and Azure Germany sovereign products.', 'Germany', 'unstated'],
  ['Azure is commercially available in 140 countries and regions, but this offer excludes Azure Government, Azure China and Azure Germany sovereign products.', 'China', 'unstated'],
  ['Hosted compute is for educational and research users with a U.S. affiliation or a U.S. collaborator.', 'United States', 'names'],
  ['Organisations usually within Latin America and sub-Saharan Africa.', 'United States', 'unstated'],
  // "Overseas university students" admits readers outside Japan (review 2:
  // UTokyo GCI was hidden from every non-Japan reader).
  ["Students from junior high to graduate school (post-secondary schools on Japan's education-ministry lists) and overseas university students with proof of enrollment.", 'India', 'unstated'],
  ["Students from junior high to graduate school (post-secondary schools on Japan's education-ministry lists) and overseas university students with proof of enrollment.", 'Japan', 'names'],
  ['Regions where commercial Oracle Cloud Infrastructure is available; the US$300 credit is limited to select countries', 'United States', 'unstated'],
  // ...and the exclusions stay exclusions.
  ['Most countries where AWS billing is available, minus a published exclusion list covering Argentina, Brazil, China, Cuba, France and sanctioned regions.', 'China', 'other'],
  ['Citizens of any country except Türkiye (former Turkish citizens are also excluded); the scheme places them at a university in Türkiye.', 'Turkey', 'other'],
  ['Worldwide for qualifying institutions, except China, where GitLab directs applicants to JiHu.', 'China', 'other'],
  ['Worldwide for qualifying institutions, except China, where GitLab directs applicants to JiHu.', 'India', 'unstated'],
  ['Residents of Cuba, Iran and Syria are not eligible.', 'Iran', 'other'],
  ['Schools in the United States. International students living outside the US are not eligible.', 'United States', 'names'],
  // A clause ends at a sentence, a semicolon, a colon or "but", never at a
  // dot after a capital (the clause split, rewritten without a lookbehind
  // for Safari before 16.4).
  ['Not open to people in Washington D.C. or Canada.', 'Canada', 'other'],
  ['Open to residents of Kenya. Not available in Canada.', 'Kenya', 'names'],
  ['Residents of Kenya may apply but residents of Canada are not eligible.', 'Kenya', 'names'],
  ['Residents of Kenya may apply but residents of Canada are not eligible.', 'Canada', 'other'],
]) assert.equal(fit({region}, country), want, `${country}: ${region}`);

// Kind tables: every kind named is a kind; the track tables only for shelves
// that group by who you are.
for (const kind of [...Object.values(KIND_FOR_SHELF), ...Object.values(KIND_FOR_TRACK).flatMap((t) => Object.values(t))]) {
  assert(KIND_KEYS.includes(kind), `${kind} is one of the kinds`);
}

// Reversing the tool guides: an offer listed by two guides gets both, once.
const guides = guidesByOffer([
  {data: {label: 'GitHub Copilot', href: '/docs/tools/editors/github-copilot', learning: [1, 2, 3], offers: [{id: 'entry:pack'}, {id: 'entry:pack'}]}},
  {data: {label: 'Copilot CLI', href: '/docs/tools/terminal-agents/github-copilot-cli', learning: [], offers: [{id: 'entry:pack'}]}},
  null,
]);
assert.deepEqual(guides.get('pack'), [
  {label: 'GitHub Copilot', href: '/docs/tools/editors/github-copilot', learning: 3},
  {label: 'Copilot CLI', href: '/docs/tools/terminal-agents/github-copilot-cli', learning: 0},
]);
// A row two organizations hold names neither (as /made-by's own registry).
const makers = makersByRow([
  {href: '/made-by/github', label: 'GitHub', children: ['entry:pack', 'entry:both']},
  {href: '/made-by/microsoft', label: 'Microsoft', children: ['entry:both', 'entry:azure']},
]);
assert.deepEqual(makers.get('pack'), {slug: 'github', label: 'GitHub'});
assert.equal(makers.has('both'), false);

// The union rule and the starts, on a small shelf.
const shelves = {
  'student-programmes': {groups: [
    {key: 'tool-plans', question: 'Free versions of tools I already use', starts: ['github-student-developer-pack', 'jb']},
    {key: 'compute', question: 'Cloud or compute credit for coursework', starts: ['azure']},
  ]},
  'funding-grants': {groups: [{key: 'phd', question: 'Fund a PhD', starts: ['phd']}]},
};
const offer = (id, over = {}) => ({id, title: id, permalink: `/x#shelf-entry-${id}`, section: 'opportunities', shelf: 'student-programmes', kind: 'tools', flags: [], access: access(), ...over});
const rows = [
  offer('github-student-developer-pack', {access: access({audience: ['students'], region: 'Global (enrolled students)'}), question: {key: 'student-programmes/tool-plans', text: 'Free versions of tools I already use'}, pick: {reason: 'Students who can verify enrollment'}}),
  offer('jb', {access: access({audience: ['students']}), question: {key: 'student-programmes/tool-plans', text: 'Free versions of tools I already use'}}),
  offer('azure', {kind: 'compute', access: access({audience: ['students'], region: 'Global', excludedCountries: ['Cuba']}), question: {key: 'student-programmes/compute', text: 'Cloud or compute credit for coursework'}}),
  offer('closed', {kind: 'compute', access: access({audience: ['students'], status: 'check'}), question: {key: 'student-programmes/compute', text: 'Cloud or compute credit for coursework'}}),
  offer('phd', {kind: 'money', shelf: 'funding-grants', access: access(), question: {key: 'funding-grants/phd', text: 'Fund a PhD'}}),
  offer('colab', {kind: 'compute', access: access({audience: ['anyone']})}),
  offer('other', {kind: 'people', access: access({audience: ['anyone']})}),
];
assert.deepEqual(audienceRows(rows, 'students').map((o) => o.id), ['github-student-developer-pack', 'jb', 'azure', 'closed'], 'students: rows that name them');
assert.deepEqual(audienceRows(rows, 'researchers').map((o) => o.id), ['phd'], 'researchers: a home question claims a row that names no one');
// "How it works for <group>": guide titles as link words, and every group
// the table names is a real group (2026-11-11; it replaced the appended
// "Open to anyone, too" rows).
assert.equal(guideLabel('Verify your student status (it unlocks a lot)'), 'Verify your student status');
assert.equal(guideLabel('Credits for startups & research labs: overview'), 'Credits for startups & research labs');
for (const key of Object.keys(AUDIENCE_GUIDES)) assert(AUDIENCES.some((a) => a.key === key), `AUDIENCE_GUIDES: ${key} is no audience`);
const starts = audienceStarts(audienceRows(rows, 'students'), 'students', shelves);
assert.deepEqual(starts.map((s) => [s.offer.id, s.reason.kind]), [['github-student-developer-pack', 'pick'], ['azure', 'question']], 'a pick, then the next question’s own start; a question a pick answers is not asked twice');
assert.equal(starts[1].reason.text, 'Cloud or compute credit for coursework', 'a shelf start says the question in its own words');
assert.deepEqual(
  audienceStarts(audienceRows(rows, 'students'), 'students', shelves, {region: foldRegion('Cuba')}).map((s) => s.offer.id),
  ['github-student-developer-pack'],
  'a country the start excludes removes it, and nothing is put in its place by rank',
);
assert(audienceStarts(audienceRows(rows, 'students'), 'students', shelves).every((s) => s.offer.id !== 'closed'), 'status unclear is never a start');

// Grouping: one list up to eight rows, split by question above, "Other routes" last.
const many = Array.from({length: 9}, (_, i) => offer(`t${i}`, {question: i < 5 ? {key: 'a/q1', text: 'Q1'} : i < 8 ? {key: 'a/q2', text: 'Q2'} : null}));
const grouped = groupByKind([...many, rows[2]], ['tools', 'compute']);
assert.deepEqual(grouped.map((g) => [g.kind, g.rows.length, g.groups.map((q) => q.key)]), [['tools', 9, ['a/q1', 'a/q2', '']], ['compute', 1, ['']]]);

// GENERAL TOOLS (terms round, 2026-10-31; the owner: "Missing audience
// evidence is not evidence of universal eligibility. Keep general tools
// separate from specific opportunities and eligibility-based programmes").
// A tool page's own free plan records no group: it is never on a group page
// (not even "anyone", and not by a reviewed pick or a home question), and a
// kind that holds any lists them as their own group, last, at every size.
const chat = offer('chat', {section: 'tools', shelf: 'general-assistants', kind: 'tools', access: access({region: 'Supported countries'}), pick: {reason: 'A first question'}, question: {key: 'student-programmes/tool-plans', text: 'Free versions of tools I already use'}});
assert.equal(isGeneralTool(chat), true);
assert.equal(isGeneralTool(rows[0]), false);
for (const audience of AUDIENCES.map((a) => a.key)) {
  assert(!audienceRows([...rows, chat], audience).includes(chat), `${audience}: a general tool is never on a group page`);
}
assert.deepEqual(
  groupByKind([...many, chat], ['tools']).map((g) => g.groups.map((q) => [q.key, q.rows.length])),
  [[['a/q1', 5], ['a/q2', 3], ['', 1], [GENERAL_TOOLS, 1]]],
  'general tools are their own group, after the programs’ questions',
);
assert.deepEqual(
  groupByKind([rows[0], chat], ['tools']).map((g) => [g.rows.map((o) => o.id), g.groups.map((q) => q.key)]),
  [[['github-student-developer-pack', 'chat'], ['', GENERAL_TOOLS]]],
  'a short kind still keeps its general tools apart',
);
assert.deepEqual(groupByKind([chat], ['tools'])[0].groups.map((q) => q.key), [GENERAL_TOOLS], 'only general tools: one general group');
// "Open to anyone" is a recorded `anyone`, never a reviewed pick alone: a
// Featured row listed for the anyone page but recorded for no group stays off.
{
  const order = AUDIENCE_PICK_ORDER.anyone;
  const unrecorded = offer(order[0], {access: access({region: 'Global'}), pick: {reason: 'Anyone curious'}});
  assert(!audienceRows([unrecorded], 'anyone').includes(unrecorded), 'a pick with no recorded audience is not "open to anyone"');
  const recorded = offer(order[0], {access: access({audience: ['anyone']}), pick: {reason: 'Anyone curious'}});
  assert(audienceRows([recorded], 'anyone').includes(recorded), 'a pick recorded `anyone` is on the anyone page');
}
assert.deepEqual(kindOrder('researchers', KIND_KEYS, rows).slice(0, 1), ['money'], 'a group’s own questions decide which kinds come first');

// The sitemap contract (validate-build, as time-pages').
const declared = plugin.ROUTES.map((r) => r.path);
const manifest = plugin.routesManifest();
assert.deepEqual(plugin.sitemapOpportunityProblems({manifest, sitemapPaths: declared}), {routes: declared, problems: []});
assert.match(plugin.sitemapOpportunityProblems({manifest: null, sitemapPaths: declared}).problems[0], /build before validating/);
assert.match(plugin.sitemapOpportunityProblems({manifest, sitemapPaths: declared.slice(1)}).problems[0], /sitemap\.xml is missing/);
assert.match(
  plugin.sitemapOpportunityProblems({manifest: {routes: manifest.routes.map((r) => ({...r, reason: 'short'}))}, sitemapPaths: declared}).problems[0],
  /no dated sitemap reason/,
);
// And the gate uses it: validate-build reads the manifest the plugin wrote,
// reports its problems, and raises the ceiling by exactly these routes.
{
  const validator = fs.readFileSync(path.join(root, 'scripts', 'validate-build.mjs'), 'utf8');
  assert.match(validator, /opportunityPages\.sitemapOpportunityProblems\(/);
  assert.match(validator, /path\.join\(projectRoot, '\.docusaurus', 'opportunity-pages', 'default', opportunityPages\.ROUTES_MANIFEST\)/);
  assert.match(validator, /for \(const problem of opportunitySitemap\.problems\) errors\.push/);
  assert.match(validator, /const SITEMAP_ROUTE_CEILING =[^;]*\+\s*opportunitySitemap\.routes\.length;/);
}

// --------------------------------------------- the build's own records

const generated = path.join(root, '.docusaurus', 'materials-index', 'default', 'opportunity-navigator-entries.json');
if (!fs.existsSync(generated)) {
  console.log('opportunity pages: fixtures passed; no .docusaurus build output, record checks skipped');
  process.exit(0);
}
const data = await plugin.buildOpportunityData(root, path.join(root, '.docusaurus'));
const navigatorRows = JSON.parse(fs.readFileSync(generated, 'utf8'));
const factsById = JSON.parse(fs.readFileSync(path.join(root, '.docusaurus', 'materials-index', 'default', 'landscape-facts.json'), 'utf8'));
const classified = navigatorRows.filter(isClassified);
// A map row's facts are in landscape-facts.json; an authored page's stay on
// its joined landscape row — the projection reads both, and so does this.
const itemFacts = new Map();
for (const category of JSON.parse(fs.readFileSync(path.join(root, '.docusaurus', 'materials-index', 'default', 'landscape.json'), 'utf8')).categories) {
  for (const shelf of category.subcategories) for (const item of shelf.items) if (item.id && !itemFacts.has(item.id)) itemFacts.set(item.id, item.facts ?? []);
}
assert.equal(data.offers.length, classified.length, 'one offer per free or low-cost navigator row');
assert.deepEqual(data.offers.map((o) => o.permalink), classified.map((r) => r.permalink), 'in the rows’ own order');

// Every word a reader sees is a record's.
const recordTexts = (o) => {
  const row = classified.find((r) => r.permalink === o.permalink);
  const own = (factsById[o.id] ?? itemFacts.get(o.id) ?? []).map((f) => f.value.trim());
  return {row, own};
};
let fromFacts = 0;
for (const o of data.offers) {
  const {row, own} = recordTexts(o);
  assert(o.get.text === row.description || own.includes(o.get.text), `${o.id}: what you get is the record's benefit or summary`);
  for (const key of ['who', 'how', 'whereText', 'whenText', 'limits']) {
    if (!o[key]) continue;
    const prose = key === 'who' && !o[key].url ? o[key].text : null;
    assert(own.includes(o[key].text) || prose !== null, `${o.id}: ${key} is a recorded fact`);
    if (o[key].url) fromFacts += 1;
  }
  assert.deepEqual(o.access.audience, row.access.audience ?? [], `${o.id}: who can apply is the record's`);
  assert.equal(o.access.region, row.access.region ?? '', `${o.id}: where is the record's`);
  assert(KIND_KEYS.includes(o.kind), `${o.id}: a kind`);
  if ((o.access.excludedCountries ?? []).length) assert(o.flags.includes('excluded'), `${o.id}: a country exclusion always flags`);
  if (!o.permalink.includes('#') && row.source) assert.equal(o.official, row.source, `${o.id}: an authored page's official link is its source`);
}
assert(fromFacts > 1000, 'most open-row words carry their source and checked day');

// Anywhere on Earth (2026-11-28): /closing-soon gave such a window one more
// day while the Navigator called it closed. Both now read the same test
// (scripts/lib/deadline-clock.mjs) on the same records; /closing-soon's
// windows are built here as time-pages builds them.
{
  const {statesAnywhereOnEarth} = await import(path.join(root, 'scripts', 'lib', 'deadline-clock.mjs'));
  const {datedWindows} = require(path.join(root, 'plugins/lib/dated-windows.js'));
  const materials = path.join(root, '.docusaurus', 'materials-index', 'default');
  const closingSoon = new Map(datedWindows({
    landscape: JSON.parse(fs.readFileSync(path.join(materials, 'landscape.json'), 'utf8')),
    sectionPages: JSON.parse(fs.readFileSync(path.join(materials, 'shelf-section-pages.json'), 'utf8')),
    facts: factsById,
    anywhereOnEarth: statesAnywhereOnEarth,
  }).map((window) => [window.id, Boolean(window.aoe)]));
  const dated = data.offers.filter((o) => closingSoon.has(o.id));
  assert(dated.length > 10, 'most dated offers are /closing-soon windows too');
  for (const o of dated) assert.equal(Boolean(o.aoe), closingSoon.get(o.id), `${o.id}: the Navigator and /closing-soon agree on Anywhere on Earth`);
  for (const o of data.offers) if (o.aoe) assert(/^\s*\d{4}-\d{2}-\d{2}/.test(o.access.deadline ?? ''), `${o.id}: only a dated window carries aoe`);
  for (const window of data.front.windows) {
    assert.equal(Boolean(window.aoe), Boolean(data.offers.find((o) => o.id === window.id)?.aoe), `${window.id}: the landing's window keeps the offer's aoe`);
  }
}

// Every track of a who-you-are shelf is placed by a person, not a fallback.
for (const [shelf, table] of Object.entries(KIND_FOR_TRACK)) {
  const file = path.join(root, 'data', 'landscape-source', 'opportunities', `${shelf}.json`);
  if (!fs.existsSync(file)) continue;
  const tracks = new Set(JSON.parse(fs.readFileSync(file, 'utf8')).items.map((item) => item.track).filter(Boolean));
  if (shelf === 'funding-grants') continue; // one track is computing; the rest are the shelf's money
  for (const track of tracks) assert(table[track], `${shelf} track '${track}' has a kind in KIND_FOR_TRACK`);
}
for (const shelf of fs.readdirSync(path.join(root, 'data', 'landscape-source', 'opportunities')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))) {
  assert(KIND_FOR_SHELF[shelf] || KIND_FOR_TRACK[shelf], `opportunities shelf '${shelf}' has a kind`);
}

// The reviewed tables name what exists.
for (const [audience, keys] of Object.entries(HOME_QUESTIONS)) {
  assert(AUDIENCE_VALUES.includes(audience), `${audience} is an audience`);
  for (const key of keys) {
    const [shelf, group] = key.split('/');
    assert(data.shelves[shelf]?.groups.some((g) => g.key === group), `HOME_QUESTIONS.${audience}: ${key} is a shelf question`);
  }
}
// CHANGED 2026-11-01 (data out of code): the tables are data/navigator-picks.json,
// and a listed pick no longer has to have a current intake — that assertion
// made a closed round fail the build, so picks were taken out by hand and put
// back by hand. What no date can fix is still refused, more strictly than
// before: an id that is not one Featured offer, an id listed twice, an id on
// an audience that does not exist, a pick that is not on its group's page
// (which on "anyone" means a recorded `anyone`), a general tool, a pick made
// for one way of working. Whether it is SHOWN is checked on every page below:
// the pick starts are exactly the listed picks a reader can start today.
{
  const picksFile = JSON.parse(fs.readFileSync(path.join(root, 'data', 'navigator-picks.json'), 'utf8'));
  assert.deepEqual(AUDIENCE_PICK_ORDER, picksFile.audiences, 'the audience pages read their picks from data/navigator-picks.json');
  assert.deepEqual(HOME_QUESTIONS, picksFile.audienceQuestions, 'and their home questions');
}
for (const [audience, ids] of Object.entries(AUDIENCE_PICK_ORDER)) {
  assert(AUDIENCE_VALUES.includes(audience), `AUDIENCE_PICK_ORDER: ${audience} is an audience`);
  assert.equal(new Set(ids).size, ids.length, `AUDIENCE_PICK_ORDER.${audience} repeats an id`);
  const page = data.audiences.find((a) => a.route.key === audience);
  for (const id of ids) {
    const matches = data.offers.filter((x) => x.id === id);
    assert.equal(matches.length, 1, `AUDIENCE_PICK_ORDER.${audience}: ${id} is ${matches.length} free or low-cost offers, not one`);
    const [o] = matches;
    assert(o.pick, `AUDIENCE_PICK_ORDER.${audience}: ${id} is an editors' pick (landmark and Recommended for)`);
    assert(!isGeneralTool(o), `AUDIENCE_PICK_ORDER.${audience}: ${id} is a general tool, which is never on a group page`);
    assert(!isAssistiveInputRoute(o), `AUDIENCE_PICK_ORDER.${audience}: ${id} is made for one way of working, so it is never a start`);
    assert(page.rows.includes(o), `AUDIENCE_PICK_ORDER.${audience}: ${id} is not on the page${audience === 'anyone' ? ' (only a recorded `anyone` is)' : ''}`);
  }
}

// "Related tool guide" is exactly the guides that link the offer.
const {toolGuides} = plugin.readConnections(root, path.join(root, '.docusaurus'));
for (const o of data.offers) {
  const listing = toolGuides.filter((g) => (g.offers ?? []).some((x) => x.id === `entry:${o.id}`)).map((g) => g.href).sort();
  assert.deepEqual((o.tools ?? []).map((t) => t.href).sort(), listing, `${o.id}: related to exactly the tool guides that link it`);
}
assert(data.offers.filter((o) => o.tools).length >= 25, 'offers reach their tool guides');
assert.deepEqual(data.offers.find((o) => o.id === 'github-student-developer-pack')?.tools?.[0]?.label, 'GitHub Copilot', 'the Student Pack leads to Copilot');

// Every page: the union rule, a start is usable, and the doors count it.
const todayUtc = new Date().toISOString().slice(0, 10);
const hiddenPicks = [];
for (const {route, rows: pageRows, guides, anyone} of data.audiences) {
  const named = data.offers.filter((o) => o.access.audience.includes(route.key));
  for (const o of named) assert(pageRows.includes(o), `${route.key}: ${o.id} names the group, so it is on the page`);
  for (const o of pageRows) {
    const why = o.access.audience.includes(route.key) || (HOME_QUESTIONS[route.key] ?? []).includes(o.question?.key) || (AUDIENCE_PICK_ORDER[route.key] ?? []).includes(o.id);
    assert(why, `${route.key}: ${o.id} is on the page by the union rule`);
  }
  // The guide strip's pages exist with a title (guideTitle throws otherwise),
  // and the link to the anyone page counts that page.
  assert.equal(guides.length, (AUDIENCE_GUIDES[route.key]?.pages ?? []).length, `${route.key}: one title per guide page`);
  for (const g of guides) assert(g.title.length > 3 && !/overview$|\)$/.test(g.title), `${route.key}: ${g.to} reads “${g.title}”`);
  assert.equal(anyone, route.key === 'anyone' ? 0 : data.audiences.find((a) => a.route.key === 'anyone').rows.length, `${route.key}: the anyone link counts that page`);
  // No general tool on a group page, and "Open to anyone" only by record.
  for (const o of pageRows) assert(!isGeneralTool(o), `${route.key}: ${o.id} is a general tool on a group page`);
  if (route.key === 'anyone') {
    for (const o of pageRows) assert(o.access.audience.includes('anyone'), `anyone: ${o.id} is not recorded open to anyone`);
  }
  // CHANGED 2026-11-01 (data out of code): also for no day (the server
  // HTML) and today, and the pick starts must be exactly the listed picks a
  // reader can start, in the listed order: a closed pick is listed, not shown.
  for (const today of ['2026-10-30', null, todayUtc]) {
    const pageStarts = audienceStarts(pageRows, route.key, data.shelves, {today});
    assert(pageStarts.length <= 3);
    for (const {offer: o, reason} of pageStarts) {
      assert(canSuggest(o, today), `${route.key}: start ${o.id} has a current intake on ${today}`);
      if (reason.kind === 'pick') assert.equal(reason.text, o.pick.reason, `${route.key}: a pick's reason is its Recommended for`);
      else assert(Object.values(data.shelves).some((s) => s.groups.some((g) => g.question === reason.text && g.starts.includes(o.id))), `${route.key}: ${o.id} is the shelf's own start for “${reason.text}”`);
    }
    const listed = AUDIENCE_PICK_ORDER[route.key] ?? [];
    const current = listed.filter((id) => pageRows.some((o) => o.id === id && canSuggest(o, today)));
    assert.deepEqual(
      pageStarts.filter((start) => start.reason.kind === 'pick').map((start) => start.offer.id),
      current.slice(0, 3),
      `${route.key}, day ${today}: the pick starts are the listed picks a reader can start, in the listed order`,
    );
    for (const id of listed.filter((pick) => !current.includes(pick))) {
      assert(!pageStarts.some((start) => start.offer.id === id), `${route.key}, day ${today}: ${id} cannot be suggested, so it is listed but not shown`);
      if (today === todayUtc) hiddenPicks.push(`${route.key}:${id}`);
    }
  }
  for (const country of ['Kenya', 'Russia', 'Cuba', 'India']) {
    for (const {offer: o} of audienceStarts(pageRows, route.key, data.shelves, {region: foldRegion(country)})) {
      assert(!regionExcludesQuery(o.access, foldRegion(country)) && startFitsCountry(o.access, foldRegion(country)), `${route.key}: start ${o.id} fits ${country}`);
    }
  }
  const door = data.front.doors.find((d) => d.key === route.key);
  assert.equal(door.count, pageRows.length, `${route.key}: the door counts the page`);
  assert(door.named.length <= 3 && door.logos.every((l) => l.logo), `${route.key}: a door names at most three, with real logos only`);
}
const students = data.audiences.find((a) => a.route.key === 'students');
const researchers = data.audiences.find((a) => a.route.key === 'researchers');
assert(students.rows.some((o) => o.id === 'github-student-developer-pack'), 'the Student Pack is on the students page');
assert(researchers.rows.some((o) => o.kind === 'money'), 'researchers get funding (PhD and research awards record no audience)');
assert(researchers.rows.some((o) => o.id === 'nsf-access-allocations'), 'NSF ACCESS is on the researchers page');

// The landing: every need counted, windows dated and sorted, catalogue complete.
assert.deepEqual(data.front.needs.map((n) => n.need), NEED_VALUES);
assert.equal(data.front.catalogue.length, data.offers.length);
assert.deepEqual(data.front.windows.map((w) => w.date), [...data.front.windows.map((w) => w.date)].sort(), 'windows soonest first');
for (const need of plugin.NEED_MODULES) {
  const mod = data.needs.find((n) => n.need === need);
  assert(mod, `need module ${need}`);
}
assert.equal(data.needs.reduce((sum, n) => sum + n.rows.length, 0), data.offers.length, 'the need modules partition the offers');

console.log(
  `opportunity pages passed: ${data.offers.length} offers, ${fromFacts} sourced open-row facts, ` +
    `${data.offers.filter((o) => o.tools).length} linked from a tool guide, ${data.offers.filter((o) => o.flags.length).length} with limits flagged; ` +
    data.audiences.map((a) => `${a.route.key} ${a.rows.length}`).join(', ') +
    `; listed picks not shown on ${todayUtc} (cannot be suggested): ${hiddenPicks.join(', ') || 'none'}`,
);
