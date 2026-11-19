'use strict';

// A document-local view of Explore's existing connections. No catalogue,
// eligibility, recommendations or tool descriptions are authored here.
const crypto = require('node:crypto');
const path = require('node:path');
const {frontMatterField, activityFacts} = require('./explore-activities');
const {ageLimits} = require('./tool-limits');
const {datesInProse} = require('./day-words');

/** The age a tool guide's own record states (`access`, beside its
 * `access_region`), quoted by tool-limits.js: what the tool header's "Who
 * can use it" says, for the Compare table's age row (craft refinement,
 * 2026-10-27, critique fix 9). Empty when the guide's record states none. */
function recordAge(source) {
  const head = String(source ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!head) return [];
  let front;
  try {
    front = require('js-yaml').load(head[1]) ?? {};
  } catch {
    return [];
  }
  return ageLimits({access: typeof front.access === 'string' ? front.access : '', region: typeof front.access_region === 'string' ? front.access_region : ''});
}

/**
 * What the tool page's About rail and Compare table read from the catalogue
 * row (2026-10-26, the repository-page design). Every value is a reviewed
 * catalogue field, copied, never written here: where it runs, where the AI
 * runs, the account it needs, the region in the provider's terms, the level,
 * who it is for, and the adoption figure only together with its evidence.
 */
function catalogueFacts(source) {
  if (!source) return {};
  const adoption = source.adoption?.evidence?.url && Number.isFinite(source.adoption.value)
    ? {signal: source.adoption.signal, value: source.adoption.value, url: source.adoption.evidence.url, checked: source.adoption.evidence.checked ?? null}
    : null;
  return {
    ...(source.cost ? {cost: source.cost} : {}),
    ...(source.access?.account ? {account: source.access.account} : {}),
    ...(source.access?.region ? {region: source.access.region} : {}),
    ...(source.deployment ? {deployment: source.deployment} : {}),
    ...(source.inferenceLocation && source.inferenceLocation !== 'n/a' ? {inference: source.inferenceLocation} : {}),
    ...(source.level ? {level: source.level} : {}),
    ...(source.recommendedFor ? {goodFor: source.recommendedFor} : {}),
    ...(adoption ? {adoption} : {}),
  };
}

/** Strip code fences, so a "## " inside an example is not a heading. */
function withoutFences(markdown) {
  return markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '');
}

/**
 * The guided task's own steps, as its page names them, for the tool page's
 * "Try it" preview: the tutorial contract numbers its step headings
 * ("## 3. Plan one small change"), so those are read with the heading id
 * the page itself gets (the same slugger, run over every heading in order,
 * so a repeated heading gets the same "-1" suffix). A page that numbers its
 * steps as a bold-led list instead ("1. **Ask it to explain something.**")
 * gives that list's leads, linked to the page. Fewer than three: no preview.
 */
function taskSteps(markdown) {
  if (!markdown) return [];
  const body = withoutFences(markdown.replace(/^---[\s\S]*?\n---\n/, ''));
  let createSlugger;
  try { ({createSlugger} = require('@docusaurus/utils')); } catch { createSlugger = null; }
  const slugger = createSlugger ? createSlugger() : null;
  const steps = [];
  const leads = [];
  let section = null;
  let expected = 1;
  let leadsDone = false;
  const lines = body.split('\n');
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const heading = line.match(/^(#{2,6})\s+(.+?)\s*$/);
    if (heading) {
      const explicit = heading[2].match(/\{#([^}]+)\}\s*$/)?.[1];
      const text = heading[2].replace(/\s*\{#[^}]+\}\s*$/, '');
      const plain = text.replace(/`([^`]*)`/g, '$1').replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
      const id = explicit ?? slugger?.slug(plain) ?? null;
      section = id;
      const step = heading[1] === '##' && plain.match(/^(\d+)\.\s+(.+)$/);
      if (step && id) steps.push({label: step[2], anchor: id});
      if (leads.length) leadsDone = true;
      continue;
    }
    // The first run of bold-led numbered items, 1, 2, 3… in one section.
    const item = !leadsDone && line.match(/^(\d+)\.\s+\*\*(.+?)\*\*(.*)$/);
    if (item) {
      if (Number(item[1]) !== expected) { if (leads.length) leadsDone = true; continue; }
      expected += 1;
      // The item's own words up to the next item or blank line, to find a
      // prompt it quotes right after its lead ("Ask it to explain something."
      // "Explain what happens when I type a web address…").
      let rest = item[3];
      for (let next = index + 1; next < lines.length && /^\s{2,}\S/.test(lines[next]); next++) rest += ` ${lines[next].trim()}`;
      const quote = rest.trim().match(/^["“]([^"”]{8,240})["”]/)?.[1];
      leads.push({label: item[2].replace(/[.:]$/, ''), ...(section ? {anchor: section} : {}), ...(quote ? {quote} : {})});
    }
  }
  if (steps.length >= 3) return steps.slice(0, 10);
  return leads.length >= 3 ? leads.slice(0, 10) : [];
}

const MONTH_NUMBER = {Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12};
/** A person's newest dated piece of evidence, as an ISO day ('' when none is
 * dated): the dates their own record gives, read the house way first
 * (datesInProse), so "2026-07-12", "July 12, 2026" and "12 Jul 2026" agree. */
function newestDay(person) {
  let newest = '';
  for (const item of person.evidence ?? []) {
    for (const match of datesInProse(String(item.shows ?? '')).matchAll(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g)) {
      const day = `${match[3]}-${String(MONTH_NUMBER[match[2]]).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
      if (day > newest) newest = day;
    }
  }
  return newest;
}
/** Quiet: no dated work in the year before the newest dated work of anyone
 * in the group (a date the data holds, so the build is repeatable). */
const QUIET_DAYS = 365;

/**
 * A few of the people whose recorded work covers a tool (or an
 * organization's tools), introduced by name, role and language. Who is
 * shown follows one stated rule (2026-11-11, DESIGN.md §4.3), never a
 * ranking, and the caption under the list says it:
 *
 * 1. its makers — people whose `works` include the tool;
 * 2. then the editors' choices among those who cover it: suggested starting
 *    points (`startFor`) and Featured people (`landmark`) — 1 and 2 together
 *    at most all but two places. Among them, one per first language before
 *    a second in any, the newest dated evidence first; an editor's choice
 *    who has been quiet comes after the active ones rather than vanishing
 *    (in name order they were an A–B slice: Armin, Birgitta, Blake of
 *    Claude Code's ten);
 * 3. then one person per language not yet shown, the one with the newest
 *    dated evidence, newest first, skipping anyone quiet for a year — so the
 *    few shown say how wide the community is and change as people publish.
 *
 * Name order breaks every tie. Every field is people.json's, verbatim.
 */
function introducePeople(people, {makers = [], limit = 5} = {}) {
  const byNameOrder = (a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id);
  const byName = [...people].sort(byNameOrder);
  const picked = [];
  const take = (person) => {
    if (picked.length < limit && !picked.includes(person)) picked.push(person);
  };
  // Makers and the editors' choices take at most all but two places, so
  // the last two always widen the languages a reader sees.
  const chosen = Math.max(1, limit - 2);
  for (const person of [...makers].sort(byNameOrder)) if (picked.length < chosen) take(person);
  const days = new Map(byName.map((person) => [person.id, newestDay(person)]));
  const latest = [...days.values()].reduce((max, day) => (day > max ? day : max), '');
  const cutoff = latest
    ? new Date(Date.parse(`${latest}T00:00:00Z`) - QUIET_DAYS * 86_400_000).toISOString().slice(0, 10)
    : '';
  const active = (person) => Boolean(days.get(person.id)) && days.get(person.id) >= cutoff;
  // Active before quiet, then the newest dated evidence; undated last.
  const byRecency = (a, b) => Number(active(b)) - Number(active(a))
    || (days.get(b.id) ?? '').localeCompare(days.get(a.id) ?? '') || byNameOrder(a, b);
  const editors = byName.filter((person) => person.startFor?.length || person.landmark).sort(byRecency);
  const spoken = new Set(picked.map((person) => person.languages?.[0] ?? 'en'));
  for (const person of editors) {
    const language = person.languages?.[0] ?? 'en';
    if (picked.length < chosen && !spoken.has(language)) {
      take(person);
      spoken.add(language);
    }
  }
  for (const person of editors) if (picked.length < chosen) take(person);
  // One per language: a language the chosen people already speak for waits
  // until every other has had its place.
  const shownLanguages = new Set(picked.map((person) => person.languages?.[0] ?? 'en'));
  const perLanguage = new Map();
  for (const person of byName) {
    const day = days.get(person.id);
    if (picked.includes(person) || !day || day < cutoff) continue;
    const language = person.languages?.[0] ?? 'en';
    if (shownLanguages.has(language)) continue;
    if (!perLanguage.has(language) || day > days.get(perLanguage.get(language).id)) perLanguage.set(language, person);
  }
  const recent = [...perLanguage.values()].sort((a, b) => days.get(b.id).localeCompare(days.get(a.id)) || byNameOrder(a, b));
  for (const person of recent) take(person);
  // Fewer languages than places: the newest of the rest, in the same way.
  for (const person of byName
    .filter((candidate) => !picked.includes(candidate) && days.get(candidate.id) >= cutoff && days.get(candidate.id))
    .sort((a, b) => days.get(b.id).localeCompare(days.get(a.id)) || byNameOrder(a, b))) take(person);
  return picked.map((person) => ({id: person.id, name: person.name, role: person.role, languages: person.languages ?? ['en'],
    ...(person.avatar ? {avatar: person.avatar} : {}), href: `/people#person-${person.id}`}));
}

function moduleForDoc(relative) {
  return `tool-experience-${crypto.createHash('sha256').update(relative.replace(/\\/g, '/')).digest('hex').slice(0, 20)}.json`;
}

function projectToolExperience(node, nodes, docSource = () => '', evidenceIds = new Set(), catalogue = new Map(), roster = []) {
  if (node?.kind !== 'tool' || !node.href?.startsWith('/docs/tools/') || node.href.includes('#')) return null;
  const card = node.card ?? {};
  const unique = (ids) => [...new Set(ids.filter(Boolean))].filter((id) => nodes[id]?.href && id !== node.id);
  const named = (id, learning = false) => {
    const item = nodes[id];
    const source = catalogue.get(id.replace(/^entry:/, ''));
    // A page relabeled as an Explore cloud word keeps its own title here;
    // a tool keeps the familiar name the cloud gives it ("Codex").
    return {id, label: item.kind === 'tool' ? item.label : item.title ?? item.label, href: item.href, kind: item.kind,
      ...(item.description ? {description: item.description} : {}),
      ...(item.cost ? {cost: item.cost} : {}), ...(item.logo ? {logo: item.logo} : {}),
      ...(learning === true && source?.scope ? {format: source.scope} : {}),
      ...(learning === true && source?.level ? {level: source.level} : {}),
      ...(learning === true && source?.languageCodes?.length ? {languageCodes: source.languageCodes} : {}),
      ...((learning === true || item.kind === 'opportunity') && source?.costNote ? {costNote: source.costNote} : {}),
      ...((learning === true || item.kind === 'opportunity') && source?.lifecycleNote ? {statusNote: source.lifecycleNote} : {}),
    };
  };
  const connected = unique([...(node.related ?? []), ...(card.curated ?? [])]);
  const guideSourceText = docSource(node.href);
  // The shared card projection verifies the guide's forward links and real
  // tutorial→tool mentions. Its first activity never comes from a topic fill.
  const firstNode = card.first && nodes[card.first.id];
  const activity = firstNode && activityFacts(docSource(firstNode.href));
  const first = firstNode ? {...named(firstNode.id), time: card.first.time, device: card.first.device,
    status: frontMatterField(docSource(firstNode.href), 'tutorial_status') || null,
    costText: activity?.cost || null, accountText: activity?.account || null,
    steps: taskSteps(docSource(firstNode.href)),
  } : null;
  // These are authored material-about-tool edges and real learning links in
  // its guide, not whatever happened to fit in a related-word preview.
  // Course scope is canonical metadata; it never implies provider affiliation.
  const learning = unique(card.learning ?? [])
    .filter((id) => ['resource', 'guide', 'tutorial'].includes(nodes[id].kind) && id !== first?.id && !evidenceIds.has(id))
    .sort((a, b) => Number(catalogue.get(b.replace(/^entry:/, ''))?.scope === 'course') - Number(catalogue.get(a.replace(/^entry:/, ''))?.scope === 'course'))
    .map((id, index) => {
      const item = named(id, true);
      // A complete list need not repeat every catalogue summary. Keep the
      // first choices rich and every remaining name, cost and access caveat.
      if (index >= 3) delete item.description;
      return item;
    });
  const materialIds = [...catalogue].filter(([, item]) => item.aboutRows?.some((target) => target.id === node.id.replace(/^entry:/, ''))).map(([id]) => `entry:${id}`);
  const materialCount = materialIds.length;
  // Document-local opportunities are uncapped authored links, not the word
  // card's cheap-access preview. Their benefits may differ from this tool's
  // access: the UI names them related opportunities, with their own terms.
  const offers = unique([...(card.opportunities ?? []), ...(card.access ?? []).map((item) => item.id)])
    .filter((id) => nodes[id].kind === 'opportunity' && !nodes[id].href.startsWith(`${node.href}#`)).map((id) => {
      const source = catalogue.get(id.replace(/^entry:/, ''));
      const eligibility = source?.facts?.find((fact) => fact.kind === 'eligibility');
      const item = named(id);
      delete item.logo; // Program rows do not display a product logo.
      // The canonical short summary can carry a paid-seat or renewal
      // boundary in its second sentence. A guide must retain that sentence,
      // rather than inheriting the compact word card's first-sentence cut.
      if (source?.summary) item.description = source.summary;
      return {...item,
        eligibility: eligibility?.value || source?.access?.eligibility || card.access?.find((offer) => offer.id === id)?.eligibility || frontMatterField(docSource(nodes[id].href), 'access') || null,
        ...(source?.access?.region ? {region: source.access.region} : {}),
        ...(source?.lifecycle && source.lifecycle !== 'open' ? {lifecycle: source.lifecycle} : {}),
        ...(source?.lifecycleDate ? {lifecycleDate: source.lifecycleDate} : {}),
        ...(eligibility?.checked || source?.accessChecked || source?.access?.checked ? {checked: eligibility?.checked || source.accessChecked || source.access.checked} : {}),
      };
    });
  const ownAccess = (card.access ?? []).map((item) => nodes[item.id]).find((item) => item?.href?.startsWith(`${node.href}#`))
    ?? (() => {
      const heading = docSource(node.href).match(/^## (Free and affordable access|Free and paid boundaries)\s*$/m)?.[1];
      return heading ? {label: `${node.label} access`, href: `${node.href}#${heading.toLowerCase().replaceAll(' ', '-')}`} : null;
    })();
  // The similar tools, and why each is here (2026-10-26 refinement, fix 8):
  // a reader could not tell why Copilot sat beside VS Code and Xcode but not
  // Cursor, while Cursor's page set Copilot beside Cursor. The hand-made
  // pairs are now read in both directions: a tool whose Explore word pairs it
  // with this one (design/explore/explore-words.yml `related`) is paired here
  // too. Order: this tool's own pairs, the pairs that name it, the tools this
  // guide links, then the model's similar tools. Each carries the edge that
  // put it here, copied from the model, never a judgement. (Every page that
  // merely lists a tool among its similar ones is not enough: ChatGPT is
  // named that way by 28 pages, Talon names VS Code.)
  const ownRow = node.id ? catalogue.get(node.id.replace(/^entry:/, '')) : undefined;
  const curatedTools = (card.curated ?? []).filter((id) => nodes[id]?.kind === 'tool');
  const similar = card.similar ?? [];
  const guideLinks = (id) => Boolean(nodes[id]?.href) && guideSourceText.includes(`](${nodes[id].href}`);
  const pairedBack = Object.values(nodes)
    .filter((other) => other.kind === 'tool' && other.id !== node.id && other.href && !other.href.includes('#') && (other.card?.curated ?? []).includes(node.id))
    .map((other) => other.id)
    .sort((a, b) => a.localeCompare(b));
  const sameKind = (id) => Boolean(ownRow?.track) && catalogue.get(id.replace(/^entry:/, ''))?.track === ownRow.track;
  const candidates = unique([
    ...curatedTools,
    ...pairedBack,
    ...similar.filter(guideLinks),
    ...similar,
  ]).filter((id) => nodes[id]?.kind === 'tool').slice(0, 4);
  const tools = candidates.map((id) => {
    // The Compare table sets no adoption figures side by side: the
    // neighbours' facts carry only what it compares.
    const row = catalogue.get(id.replace(/^entry:/, ''));
    const {adoption, ...facts} = catalogueFacts(row);
    const guided = nodes[id].href?.startsWith('/docs/tools/') && !nodes[id].href.includes('#');
    const age = guided ? recordAge(docSource(nodes[id].href)) : [];
    if (age.length) facts.age = age;
    // The comparison's last two rows (2026-11-11): the privacy terms as a
    // link, and the day the guide's access was checked.
    if (typeof row?.links?.privacy === 'string') facts.privacy = row.links.privacy;
    const checked = guided ? frontMatterField(docSource(nodes[id].href), 'last_checked') : null;
    if (checked) facts.checked = checked;
    const account = guided && !facts.account ? frontMatterField(docSource(nodes[id].href), 'access_account') : null;
    if (account) facts.account = account;
    const shared = (row?.topics ?? []).find((topic) => ownRow?.topics?.includes(topic));
    const via = curatedTools.includes(id) || pairedBack.includes(id) ? 'explore' : guideLinks(id) ? 'guide' : sameKind(id) ? 'kind' : 'topic';
    return {...named(id), facts,
      why: {via, ...(row?.track ? {track: row.track} : {}), ...(shared && nodes[`topic:${shared}`] ? {topic: nodes[`topic:${shared}`].label} : {})}};
  });
  const ideas = unique(card.ideas ?? []).slice(0, 4).map(named);
  const people = unique(card.people ?? []).slice(0, 3).map(named);
  // A guide that links nobody borrows its area guide's reviewed picks
  // (explore-discovery): 25 guides showed the same two "Coding with AI"
  // people on 2026-10-21. Name the area, so a pick for the whole field is
  // not presented as someone who explains this one product.
  const guideSource = docSource(node.href);
  const peopleArea = people.length && !people.some((item) => guideSource.includes(`/people#person-${item.id.replace(/^person:/, '')}`))
    ? nodes[`topic:${node.topic}`]?.label ?? null : null;
  const evidence = unique([...connected, ...materialIds]).filter((id) => evidenceIds.has(id)).slice(0, 3).map(named);
  const areas = connected.filter((id) => nodes[id].kind === 'topic').slice(0, 2).map(named);
  // The maker, from /made-by's reviewed membership (the Explore card's
  // "Organizations"), so a guide links everything else that company offers.
  const makers = unique(card.organizations ?? []).filter((id) => nodes[id].kind === 'organization').slice(0, 2)
    .map((id) => ({id, label: nodes[id].maker ?? named(id).label, href: nodes[id].href, kind: 'organization'}));
  if (!first && !learning.length && !offers.length && !tools.length && !ideas.length) return null;
  const own = catalogue.get(node.id.replace(/^entry:/, ''));
  // The About rail: the row's reviewed fields, its official links, and its
  // catalogue topics as the Explore areas that hold them.
  const linkKinds = ['documentation', 'pricing', 'privacy', 'changelog', 'repository'];
  const about = own ? {
    ...(own.logo ? {logo: own.logo} : {}),
    ...(own.track ? {track: own.track} : {}),
    ...(own.landmark ? {landmark: own.landmark} : {}),
    // The account the guide's own record states (`access_account`) when the
    // catalogue row carries none: 29 guides record it in front matter only.
    facts: {...catalogueFacts(own),
      ...(!own.access?.account && frontMatterField(guideSourceText, 'access_account') ? {account: frontMatterField(guideSourceText, 'access_account')} : {}),
      ...(recordAge(guideSourceText).length ? {age: recordAge(guideSourceText)} : {})},
    links: linkKinds.filter((kind) => typeof own.links?.[kind] === 'string').map((kind) => ({kind, url: own.links[kind]})),
    ...(own.linksChecked ? {linksChecked: own.linksChecked} : {}),
    topics: (own.topics ?? []).map((key) => nodes[`topic:${key}`]).filter((topic) => topic?.href)
      .map((topic) => ({id: topic.id, label: topic.label, href: topic.href})),
  } : null;
  // The people whose recorded public work covers this tool (data/people.json
  // `covers`, validated against their own evidence by validate-people.mjs):
  // People to follow lists them all at /people?tool=<id>. The rail shows a
  // few by introducePeople's stated rule (makers, then the editors' choices,
  // then one per language by newest dated work), never a ranking.
  const toolId = node.id.replace(/^entry:/, '');
  const covering = roster.filter((person) => person.covers?.includes(toolId));
  const coveredPeople = covering.length
    ? introducePeople(covering, {makers: roster.filter((person) => person.works?.includes(toolId))})
    : [];
  const coveredBy = coveredPeople.length ? {
    count: Math.max(covering.length, coveredPeople.length),
    href: `/people?tool=${encodeURIComponent(toolId)}`,
    people: coveredPeople,
  } : null;
  const checked = frontMatterField(guideSourceText, 'last_checked');
  return {id: node.id, label: node.label, href: node.href, cost: node.cost ?? null,
    ...(checked ? {checked} : {}),
    ...(about ? {about} : {}),
    ...(coveredBy ? {coveredBy} : {}),
    ...(catalogue.get(node.id.replace(/^entry:/, ''))?.level ? {level: catalogue.get(node.id.replace(/^entry:/, '')).level} : {}),
    first, learning, evidence, offers, tools, ideas, people, areas, makers,
    ...(peopleArea ? {peopleArea} : {}),
    ...(materialCount ? {learningAll: {href: `/learning?about=${encodeURIComponent(node.id.replace(/^entry:/, ''))}`, count: materialCount}} : {}),
    ...(ownAccess ? {ownAccess: {label: ownAccess.label, href: ownAccess.href}} : {}),
    discovery: `/explore?node=${encodeURIComponent(node.id)}#discovery`};
}

/**
 * Every guided tool in one small list (2026-11-11): what the tool page's
 * "Choose tools" adds to its comparison (loaded only when a reader opens
 * it), the category pages' "Tools with a guide" tables, /docs/tools's job
 * rows and the organization pages' logos. The same fields the Compare table
 * reads for a neighbour, so a tool reads alike wherever it is compared.
 */
function guidedToolList(modules, shelfOf = () => null) {
  return modules.filter((module) => module.data).map(({data}) => {
    const {adoption, ...facts} = data.about?.facts ?? {};
    const privacy = data.about?.links.find((link) => link.kind === 'privacy')?.url;
    return {id: data.id.replace(/^entry:/, ''), label: data.label, href: data.href,
      ...(data.about?.logo ? {logo: data.about.logo} : {}),
      ...(data.about?.track ? {track: data.about.track} : {}),
      ...(shelfOf(data.id) ? {shelf: shelfOf(data.id)} : {}),
      facts: {...facts, ...(privacy ? {privacy} : {}), ...(data.checked ? {checked: data.checked} : {})}};
  }).sort((a, b) => a.label.localeCompare(b.label, 'en'));
}

/** One tiny module per source file: a tool never imports the whole graph. */
function toolExperienceModules({discovery, docFiles, docSource, evidenceIds, catalogue = new Map(), people = []}) {
  const byHref = new Map(Object.values(discovery.nodes).filter((node) => node.kind === 'tool' && !node.href?.includes('#')).map((node) => [node.href, node]));
  return docFiles.map(({relative, href}) => ({module: moduleForDoc(relative), relative,
    data: projectToolExperience(byHref.get(href), discovery.nodes, docSource, evidenceIds, catalogue, people)}));
}

/** A JSON value as an ESTree expression, for an MDX export. */
function valueToEstree(value) {
  if (Array.isArray(value)) return {type: 'ArrayExpression', elements: value.map(valueToEstree)};
  if (value && typeof value === 'object') {
    return {type: 'ObjectExpression', properties: Object.entries(value).map(([key, item]) => ({
      type: 'Property', kind: 'init', method: false, shorthand: false, computed: false,
      key: {type: 'Literal', value: key, raw: JSON.stringify(key)}, value: valueToEstree(item)}))};
  }
  return {type: 'Literal', value, raw: JSON.stringify(value)};
}

function exportConst(name, value) {
  return {type: 'mdxjsEsm', value: `export const ${name} = ${JSON.stringify(value)};`, data: {estree: {
    type: 'Program', sourceType: 'module', body: [{type: 'ExportNamedDeclaration', specifiers: [], source: null,
      declaration: {type: 'VariableDeclaration', kind: 'const', declarations: [{type: 'VariableDeclarator',
        id: {type: 'Identifier', name}, init: valueToEstree(value)}]}}],
  }}};
}

/** A heading's words, as the guide's reader sees them. */
function headingText(node) {
  if (typeof node.value === 'string') return node.value;
  return (node.children ?? []).map(headingText).join('');
}

/**
 * The tool page's tabs by question (plugins/lib/tool-guide-slots.js): each
 * top-level run of the guide — the lead, then each H2 with what follows it —
 * is wrapped in <GuideSlot slot="…">, which renders only in its own tab's
 * panel (src/components/ToolPage/guideSlot.tsx, registered in
 * src/theme/MDXComponents). Imports and exports stay at the
 * top level. The headings' ids are Docusaurus's own (its heading plugin ran
 * before this one), exported as `toolGuideSlots` for the tab row and the
 * outline. A page with no tool data renders every slot in place, as before.
 */
function wrapGuideSlots(tree) {
  const {slotForHeading} = require('./tool-guide-slots');
  const out = [];
  const headings = [];
  let slot = 'overview';
  let group = null;
  for (const node of tree.children) {
    if (node.type === 'mdxjsEsm') {
      out.push(node);
      continue;
    }
    if (node.type === 'heading' && node.depth === 2) {
      slot = slotForHeading(headingText(node));
      const id = node.data?.hProperties?.id ?? node.data?.id;
      if (id) headings.push({id, slot});
    }
    if (!group || group.slot !== slot) {
      group = {slot, node: {type: 'mdxJsxFlowElement', name: 'GuideSlot', children: [],
        attributes: [{type: 'mdxJsxAttribute', name: 'slot', value: slot}]}};
      out.push(group.node);
    }
    group.node.children.push(node);
  }
  tree.children = out;
  const slots = [...new Set(out.filter((node) => node.type === 'mdxJsxFlowElement' && node.name === 'GuideSlot')
    .map((node) => node.attributes[0].value))];
  tree.children.unshift(exportConst('toolGuideSlots', {slots, headings}));
}

/** MDX exports an import, so webpack tracks fresh generated data in dev too. */
function remarkToolExperience({siteDir = process.cwd()} = {}) {
  return (tree, file) => {
    const relative = path.relative(path.join(siteDir, 'docs'), file.path).replace(/\\/g, '/');
    if (!relative.startsWith('tools/') || relative.split('/').some((part) => part.startsWith('_'))) return;
    // A tool guide's sections, slotted into the tabs; a category index is
    // not a tool page and keeps its one column.
    if (!/(^|\/)index\.mdx?$/.test(relative)) wrapGuideSlots(tree);
    const source = `@generated/tool-experiences/default/${moduleForDoc(relative)}`;
    tree.children.unshift({type: 'mdxjsEsm', value: `export {default as toolExperience} from ${JSON.stringify(source)};`, data: {estree: {
      type: 'Program', sourceType: 'module', body: [{type: 'ExportNamedDeclaration', declaration: null,
        specifiers: [{type: 'ExportSpecifier', local: {type: 'Identifier', name: 'default'}, exported: {type: 'Identifier', name: 'toolExperience'}}],
        source: {type: 'Literal', value: source, raw: JSON.stringify(source)},
      }],
    }}});
  };
}

module.exports = {guidedToolList, wrapGuideSlots, moduleForDoc, projectToolExperience, toolExperienceModules, remarkToolExperience, taskSteps, catalogueFacts, introducePeople, recordAge};
