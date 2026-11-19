// Progressive discovery is another projection of the existing Explore model.
// It owns no catalogue, taxonomy or journeys: placement, glossary links,
// authored learning relationships and the docs' actual mentions make its edges.
// Pure and deterministic; the caller passes the same build inputs as Explore.

'use strict';

const {nameableAtBuild, orderEntries, termMatchNames, wholeWords, reduceInline} = require('./explore-model');
const {activityFacts, frontMatterField} = require('./explore-activities');
const {eligibilityWords} = require('./explore-words');
const {resolveLinkTarget} = require('./entity-gather');
const {parseExploreWordConfig} = require('./explore-word-config');
const {datesInProse} = require('./day-words');

const uniq = (items) => [...new Set(items.filter(Boolean))];
const byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const plain = (text, limit = 220) => {
  const value = reduceInline(String(text ?? '')).replace(/\s+/g, ' ').trim();
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 1).replace(/\s+\S*$/, '').replace(/[,:;–—\s]+$/, '')}…`;
};
const humanise = (key) => String(key ?? '').replace(/[-_]/g, ' ').replace(/^./, (char) => char.toUpperCase());
const NOT_RECORDED = 'Who can apply is not recorded';

/**
 * Who can apply, as an opportunity's own card on /explore says it (round 3
 * refinement): the maps' few words for the record's lists (its groups, the
 * countries it names, "No status needed": eligibilityWords on those lists
 * alone), then the record's own words in full — its access region as the
 * Opportunity Navigator prints it, else its eligibility fact. One line in a
 * list, so lists keep eligibilityWords' line (node.who); the card has room.
 * Before this, 40 of 202 cards ended mid-clause (Microsoft Copilot Bounty
 * lost "and current or recent Microsoft employees"), and 75 named only a
 * group ("For researchers") where the record names the institutions or the
 * countries. `record` alone is what the Navigator labels "Who and where".
 * @returns {{who?: string, whoRecord?: string}}
 */
function cardWho(row) {
  const few = eligibilityWords({audience: row.audience, countries: row.countries}).filter((part) => part !== NOT_RECORDED);
  const record = plain(row.region, Infinity) || plain(row.eligibility, Infinity);
  if (!few.length && !record) return {who: NOT_RECORDED};
  return {...(few.length ? {who: few.join(' · ')} : {}), ...(record ? {whoRecord: record} : {})};
}

/**
 * A Featured row, as its card says it: the reason in the record's words,
 * the day it was last judged when the row carries it (landmarkReviewed), and
 * for a tool or a course its own region in full, as the Navigator's pick
 * prints it ("Who and where"); an opportunity's card says who can apply just
 * above its pick.
 */
function pickFor(row, source) {
  const reviewed = row.landmarkReviewed ?? source?.landmarkReviewed;
  const where = row.pillar === 'opportunities' ? '' : plain(source?.access?.region, Infinity);
  return {
    recommendedFor: plain(row.recommendedFor, Infinity),
    ...(typeof reviewed === 'string' && /^\d{4}-\d{2}-\d{2}/.test(reviewed) ? {reviewed: reviewed.slice(0, 10)} : {}),
    ...(where ? {where} : {}),
  };
}
const baseHref = (href) => String(href ?? '').split('#')[0];
const kindFor = (row) => row.pillar === 'tools' ? 'tool' : row.pillar === 'opportunities' ? 'opportunity' : 'resource';
const bodyOf = (source) => String(source ?? '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
const oneSentence = (text) => {
  const value = plain(text);
  for (const match of value.matchAll(/[.!?]\s+(?=[A-Z])/g)) {
    // Country initials and ordinary abbreviations are not sentence ends.
    // Otherwise “Verification-gated U.S. K-12…” loses the actual audience.
    const before = value.slice(0, match.index + 1);
    if (/(?:\b[A-Z]\.){2,}$|\b(?:e\.g|i\.e|etc|vs|approx)\.$/i.test(before)) continue;
    return before;
  }
  return value;
};

/**
 * @param model buildExploreModel's result (never mutated).
 * @param options.landscape the generated catalogue, for existing short prose
 *   and authored learn/evidence/about/mentionedIn links only. Facts never ship.
 * @param options.docPageLinks the existing, uncapped docs → row mention index.
 * @param options.labels the original {topics, tracks} label vocabularies.
 * @param options.people the existing People map records; never shipped whole.
 * @param options.docSource build-only source reader for authored tutorial facts
 *   and product access text.
 * @param options.wordConfig owner-authored opening Tools/Ideas/Goals and More.
 * @param options.entities /made-by's reviewed membership, with canonical ids.
 * @param options.exploreLinks registered route destinations for existing views.
 * @param options.allEntries optional full projection for maintainer inspection;
 *   the page keeps a useful representative sample and links the full inventory.
 * @returns {{roots: string[], nodes: Object<string, Object>}}
 */
function projectDiscovery(model, {landscape = null, docPageLinks = [], labels = {}, allEntries = false, people = [], docSource = () => null, wordConfig = null, exploreLinks = {}, entities = [], completeTools = false, docIndexPages = []} = {}) {
  const configured = wordConfig?.words ? wordConfig : parseExploreWordConfig(wordConfig);
  const nodes = {};
  const topicLabel = (key) => labels.topics?.[key] ?? humanise(key);
  // The opening discovery view avoids windows too close to name safely.
  // A full document projection must still resolve an authored program link;
  // its canonical status and eligibility are displayed in the tool guide.
  const eligible = orderEntries(model.rows.filter((row) => row.live && (allEntries || nameableAtBuild(model, row))));
  const eligibleById = new Map(eligible.map((row) => [row.id, row]));
  const indexPages = new Set(docIndexPages);
  const sourceById = new Map();
  for (const category of landscape?.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) if (eligibleById.has(item.id)) sourceById.set(item.id, item);
    }
  }
  // The catalogue remains the complete inventory. The discovery canvas keeps
  // every taxonomy node, then samples its existing editorial starts. Familiar
  // names are a small presentation layer over these same canonical nodes.
  const selected = new Set(eligible.filter((row) => row.pick).map((row) => row.id));
  const select = (id) => { if (eligibleById.has(id)) selected.add(id); };
  for (const line of [...model.questions, ...model.restLines, ...model.trackLines]) {
    const named = uniq([...(line.starts ?? []), ...line.rowIds]).filter((id) => eligibleById.has(id));
    named.slice(0, 1).forEach(select);
  }
  for (const shelf of model.shelves) eligible.filter((row) => row.shelf === shelf.key).slice(0, 1).forEach((row) => select(row.id));
  for (const topic of model.topicKeys) {
    (model.topics[topic].start?.rowIds ?? []).slice(0, 3).forEach(select);
    for (const pillar of model.pillars) {
      const row = eligible.find((row) => row.pillar === pillar && row.topics.includes(topic));
      if (row) select(row.id);
    }
  }
  for (const page of docPageLinks.filter((page) => page.section === 'tutorial' && !page.mountsShelf)) {
    (page.rowIds ?? []).forEach(select);
  }
  const eligibleForHref = new Map(eligible.map((row) => [row.href, row.id]));
  const rowForLink = (link) => eligibleForHref.get(link.href ?? link.permalink) ?? String(link.href ?? '').match(/#(?:shelf|landscape)-entry-(.+)$/)?.[1];
  // A resource's authored `about` edge is stronger than sharing a topic.
  // The catalogue's reverse `learn` preview is intentionally capped at three;
  // keep the complete live relationship here before selecting Explore nodes.
  const learningByTool = new Map();
  const evidenceRows = new Set(model.evidence.rowIds);
  for (const row of eligible.filter((row) => row.pillar === 'resources' && !evidenceRows.has(row.id))) {
    for (const target of sourceById.get(row.id)?.aboutRows ?? []) {
      if (!learningByTool.has(target.id)) learningByTool.set(target.id, []);
      learningByTool.get(target.id).push(row.id);
    }
  }
  // A tool's typed documentation link can already name a catalogue guide.
  // Canonical validation forbids adding a duplicate `about` edge for it.
  const learningByUrl = new Map();
  const sourceUrl = (url) => typeof url === 'string' ? url.replace(/\/$/, '') : '';
  for (const row of eligible.filter((row) => row.pillar === 'resources' && !evidenceRows.has(row.id))) {
    const url = sourceUrl(sourceById.get(row.id)?.primarySourceUrl ?? sourceById.get(row.id)?.officialUrl);
    if (!url) continue;
    if (!learningByUrl.has(url)) learningByUrl.set(url, []);
    learningByUrl.get(url).push(row.id);
  }
  const learningFor = (row) => uniq([
    ...(sourceById.get(row.id)?.learn ?? []).map(rowForLink),
    ...(learningByTool.get(row.id) ?? []),
    ...['documentation', 'tutorial'].flatMap((kind) => learningByUrl.get(sourceUrl(sourceById.get(row.id)?.links?.[kind])) ?? []),
  ]).filter((id) => eligibleById.get(id)?.pillar === 'resources' && !evidenceRows.has(id));
  for (const word of configured.words) {
    if (word.node.startsWith('entry:')) {
      const id = word.node.slice(6);
      if (!eligibleById.has(id)) throw new Error(`explore-words: ${word.label} names unavailable catalogue entry ${word.node}`);
      select(id);
    }
  }
  // An entry with a search alias is on the canvas, so the find box reaches it.
  for (const id of Object.keys(configured.aliases ?? {}).filter((node) => node.startsWith('entry:'))) {
    if (!eligibleById.has(id.slice(6))) throw new Error(`explore-words: aliases name unavailable catalogue entry ${id}`);
    select(id.slice(6));
  }
  // Every reviewed organization member is on the canvas, so an organization's
  // node can list everything it makes (2026-10-22; it used to keep one way in,
  // and Google showed 8 of its 49 members).
  for (const entity of entities) for (const id of entity.members) select(id);
  // /explore only (completeTools): every tool with its own Hub guide, and
  // every chat assistant, so a panel's Similar tools and the find box reach
  // them (2026-10-22: Grok, Kimi and 14 guided tools had no node). The tool
  // guides' own projection keeps its sample.
  if (completeTools) {
    for (const row of eligible.filter((row) => row.pillar === 'tools' && (row.shelf === 'general-assistants' || (row.href && !row.href.includes('#'))))) select(row.id);
  }
  // Follow the existing authored "learn it" and evidence relationships once.
  // This preserves useful tool → material paths without copying a catalogue.
  for (const id of [...selected]) {
    const source = sourceById.get(id);
    for (const field of ['learn', 'evidence', 'about']) {
      for (const link of (source?.[field] ?? [])) select(rowForLink(link));
    }
    if (eligibleById.get(id)?.pillar === 'tools') learningFor(eligibleById.get(id)).forEach(select);
  }
  // Keep the learning and research named by each area's existing authored
  // route. Shelf-hosting catalogues are not ordered topic routes, and must
  // not clone their inventory into this compact projection.
  const topicRoutes = new Set(model.topicKeys.map((key) => baseHref(model.topics[key].route)));
  for (const page of docPageLinks) if (topicRoutes.has(page.permalink) && !page.mountsShelf) {
    for (const id of page.rowIds ?? []) if (eligibleById.get(id)?.pillar === 'resources') select(id);
  }
  // Keep opportunities explicitly linked from a selected Hub tool page.
  // This is the same uncapped docs→row relationship index used elsewhere.
  for (const page of docPageLinks) {
    const owner = eligible.find((row) => row.href === page.permalink);
    if (owner?.pillar === 'tools' && selected.has(owner.id)) {
      for (const id of page.rowIds ?? []) if (eligibleById.get(id)?.pillar === 'opportunities') select(id);
    }
  }
  const rows = allEntries ? eligible : eligible.filter((row) => selected.has(row.id));
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const add = (id, label, kind, description, options = {}) => {
    const topic = options.topic ?? null;
    nodes[id] = {
      id, label, kind, wordKind: kind === 'tool' ? 'tool' : ['resource', 'opportunity', 'tutorial', 'guide'].includes(kind) ? 'goal' : 'idea', description: plain(description),
      ...(options.href ? {href: options.href} : {}),
      ...(topic ? {topic} : {}),
      children: [], related: [], resources: [],
      ...(options.cost ? {cost: options.cost} : {}),
      ...(options.costNote ? {costNote: plain(options.costNote, Infinity)} : {}),
      ...(options.logo ? {logo: options.logo} : {}),
    };
    return nodes[id];
  };
  const entryId = (row) => `entry:${typeof row === 'string' ? row : row.id}`;
  const topicId = (topic) => `topic:${topic}`;
  const shelfId = (shelf) => `shelf:${typeof shelf === 'string' ? shelf : shelf.key}`;
  const groupId = (pillar, group) => `group:${pillar}/${group}`;
  const lineId = (line) => `route:${typeof line === 'string' ? line : line.id}`;
  const rowsInTopic = new Map(model.topicKeys.map((topic) => [topic, rows.filter((row) => row.topics.includes(topic))]));
  const rowsInShelf = new Map(model.shelves.map((shelf) => [shelf.key, rows.filter((row) => row.shelf === shelf.key)]));
  const lines = [...model.questions, ...model.restLines, ...model.trackLines].filter((line) => line.rowIds.some((id) => rowById.has(id)));
  const linesInShelf = new Map(model.shelves.map((shelf) => [shelf.key, lines.filter((line) => line.shelf === shelf.key)]));
  const lineForRow = new Map();
  for (const line of lines) for (const id of line.rowIds) if (rowById.has(id)) lineForRow.set(id, line);

  for (const topic of model.topicKeys) {
    const value = model.topics[topic];
    add(topicId(topic), topicLabel(topic), 'topic', value.meaning?.text ?? `Explore the Hub's tools, learning and opportunities for ${topicLabel(topic)}.`, {topic, href: `/explore/${topic}`});
  }
  for (const pillar of model.pillars) {
    const label = model.labels.pillars[pillar] ?? humanise(pillar);
    add(`pillar:${pillar}`, label, 'pillar', pillar === 'opportunities'
      ? 'Explore credits, training, fellowships, funding and ways to participate. Check the linked listing for eligibility and current dates.'
      : pillar === 'resources'
        ? 'Find tutorials, courses, practical guides, research evidence and places to keep learning.'
        : 'Discover AI assistants, coding tools, model infrastructure and software engineering tools.', {href: `/landscape#${pillar}`});
  }
  for (const group of model.groups ?? []) {
    const members = rows.filter((row) => row.pillar === group.pillar && row.group === group.key);
    if (!members.length) continue;
    add(groupId(group.pillar, group.key), group.label ?? model.labels.groups[`${group.pillar}/${group.key}`] ?? humanise(group.key), 'category', `Explore ${members[0].pillar === 'tools' ? 'tools' : members[0].pillar === 'resources' ? 'learning resources' : 'opportunities'} across related shelves.`, {topic: members[0].topics[0], href: `/landscape#${group.pillar}-${group.key}`});
  }
  for (const shelf of model.shelves) {
    const members = rowsInShelf.get(shelf.key);
    if (!members.length) continue;
    add(shelfId(shelf), shelf.label ?? model.labels.shelves[shelf.key] ?? humanise(shelf.key), 'category', `Explore ${shelf.label ?? humanise(shelf.key)} by purpose, then open an entry or follow a related idea.`, {topic: members[0].topics[0], href: shelf.sectionPage ? `${shelf.sectionPage}#shelf-${shelf.key}` : `/landscape#${shelf.pillar}`});
  }
  for (const line of lines) {
    const members = line.rowIds.map((id) => rowById.get(id)).filter(Boolean);
    // A list with no track, question or label is the rest of its shelf: named
    // after the shelf ("Personal bots", or "Other personal bots" beside
    // tracked lists), not "More to explore".
    const shelfLabel = model.labels.shelves[line.shelf] ?? humanise(line.shelf);
    const wholeShelf = members.length === (rowsInShelf.get(line.shelf) ?? []).length;
    const label = line.question ?? line.label ?? labels.tracks?.[line.track] ?? (line.track ? humanise(line.track) : wholeShelf ? shelfLabel : `Other ${shelfLabel.charAt(0).toLowerCase()}${shelfLabel.slice(1)}`);
    add(lineId(line), label, 'category', `Explore ${model.labels.shelves[line.shelf] ?? humanise(line.shelf)} for this purpose.`, {topic: line.home ?? members[0]?.topics[0], href: line.anchor ?? nodes[shelfId(line.shelf)]?.href});
  }

  const nodeForHref = new Map();
  for (const row of rows) {
    const source = sourceById.get(row.id);
    const summary = source?.summary ?? row.recommendedFor ?? row.landmark ?? `${kindFor(row) === 'tool' ? 'A tool' : kindFor(row) === 'opportunity' ? 'An opportunity' : 'A learning resource'} on the ${model.labels.shelves[row.shelf] ?? humanise(row.shelf)} shelf.`;
    add(entryId(row), row.name, kindFor(row), summary, {topic: row.topics[0], href: row.href ?? `/landscape?q=${encodeURIComponent(row.name)}#landscape-entry-${row.id}`, cost: row.cost, costNote: source?.costNote, logo: row.logo});
    const node = nodes[entryId(row)];
    if (row.pillar === 'resources' && source?.level) node.level = source.level;
    // For the word's own card only (round 3; the detail chunk, never the
    // index: INDEX_FIELDS leaves them out, withCardFacts copies them): who
    // can apply to an opportunity, in the words every map uses (node.who,
    // for lists such as an organization's Ways in) and as the card says it
    // whole (cardWho); and a Featured row's reason, quoted from its record
    // (convention 9: a pick is a row with a landmark and a recommendedFor
    // line; no count or popularity decides it).
    if (row.pillar === 'opportunities') {
      node.who = eligibilityWords(row).join(' · ');
      node.cardWho = cardWho(row);
    }
    if (row.landmark && row.recommendedFor) node.pick = pickFor(row, source);
    if (source?.scope) node.format = source.scope;
    if (source?.languageCodes?.length) node.languageCodes = source.languageCodes;
    nodeForHref.set(row.href, entryId(row));
  }

  // A canonical docs page is the same entity as its catalogue entry. The
  // remaining docs are real learning destinations, not a second copy of it.
  const pageByHref = new Map();
  const catalogueHref = new Set(eligible.map((row) => row.href));
  const docs = [...docPageLinks].sort((a, b) => byText(a.permalink, b.permalink));
  const mentionsByRow = new Map();
  for (const page of docs) {
    pageByHref.set(page.permalink, page);
    if (page.mountsShelf) continue;
    if (catalogueHref.has(page.permalink) && !nodeForHref.has(page.permalink)) continue;
    const linked = (page.rowIds ?? []).map((id) => rowById.get(id)).filter(Boolean);
    const topicFrequency = new Map();
    for (const row of linked) for (const topic of row.topics) topicFrequency.set(topic, (topicFrequency.get(topic) ?? 0) + 1);
    const topics = [...topicFrequency].sort((a, b) => b[1] - a[1] || model.topicKeys.indexOf(a[0]) - model.topicKeys.indexOf(b[0])).map(([key]) => key);
    const id = nodeForHref.get(page.permalink) ?? `doc:${page.permalink}`;
    if (!nodes[id]) add(id, page.title, page.section === 'tutorial' ? 'tutorial' : 'guide', page.description ?? `Read ${page.title} on the Hub.`, {href: page.permalink, topic: topics[0]});
    nodeForHref.set(page.permalink, id);
    if (id.startsWith('doc:')) nodes[id].related = uniq([...topics.slice(0, 3).map(topicId), ...linked.slice(0, 5).map(entryId)]);
    for (const row of linked) {
      if (!mentionsByRow.has(row.id)) mentionsByRow.set(row.id, []);
      if (id !== entryId(row)) mentionsByRow.get(row.id).push(id);
    }
  }
  // Some explicitly recorded mentions link a docs page outside the supplied
  // index (e.g. reduced fixtures). Preserve those authored destinations too.
  for (const row of rows) {
    const source = sourceById.get(row.id);
    for (const page of source?.mentionedIn ?? []) {
      if (!page.permalink || nodeForHref.has(page.permalink)) continue;
      const id = `doc:${page.permalink}`;
      add(id, page.title ?? page.permalink.split('/').pop(), page.permalink.includes('/tutorials/') ? 'tutorial' : 'guide', pageByHref.get(page.permalink)?.description ?? `Read the Hub's guide mentioning ${row.name}.`, {href: page.permalink, topic: row.topics[0]});
      nodes[id].related = [entryId(row), ...row.topics.slice(0, 2).map(topicId)];
      nodeForHref.set(page.permalink, id);
    }
  }

  // The security board is an existing Explore page rather than a docs
  // catalogue entry. Reuse its registered route, including the established
  // fallback when this projection is built without that optional view.
  if (configured.words.some((word) => word.node === 'doc:/explore/security')) {
    const topic = model.security.topic;
    add('doc:/explore/security', 'Security board', 'guide', model.topics[topic]?.meaning?.text ?? 'Explore safer ways to build software with AI.', {href: exploreLinks.security ?? '/explore/security', topic});
    nodes['doc:/explore/security'].related = [topicId(topic)].filter((id) => nodes[id]);
  }

  const resolveHref = (href) => {
    if (nodeForHref.has(href)) return nodeForHref.get(href);
    const entry = String(href ?? '').match(/#(?:shelf|landscape)-entry-(.+)$/)?.[1];
    if (entry && nodes[entryId(entry)]) return entryId(entry);
    if (nodeForHref.has(baseHref(href))) return nodeForHref.get(baseHref(href));
    const shelf = model.shelves.find((shelf) => shelf.sectionPage && baseHref(href) === shelf.sectionPage);
    if (shelf && nodes[shelfId(shelf)]) return shelfId(shelf);
    return null;
  };

  const termMatches = new Map();
  for (const term of model.glossary) {
    const id = `term:${term.anchor}`;
    add(id, term.heading, 'concept', term.definition ?? term.firstSentence, {href: `${model.glossaryPermalink}#${term.anchor}`});
    nodeForHref.set(nodes[id].href, id);
    const aliases = termMatchNames(term.heading);
    const pattern = wholeWords(aliases, {caseless: true});
    const matched = pattern ? rows.filter((row) => pattern.test(`${row.name} ${sourceById.get(row.id)?.summary ?? ''} ${model.labels.shelves[row.shelf] ?? ''}`)) : [];
    termMatches.set(id, matched);
    const frequencies = new Map();
    for (const row of matched) for (const topic of row.topics) frequencies.set(topic, (frequencies.get(topic) ?? 0) + 1);
    const topics = [...frequencies].sort((a, b) => b[1] - a[1] || model.topicKeys.indexOf(a[0]) - model.topicKeys.indexOf(b[0])).slice(0, 3).map(([topic]) => topic);
    const ownTopic = model.topicKeys.find((topic) => model.topics[topic].areaTerm === term.anchor);
    if (ownTopic) topics.unshift(ownTopic);
    if (topics[0]) {
      nodes[id].topic = topics[0];
    }
    nodes[id].related = uniq(topics.map(topicId));
  }
  // Resolve glossary cross-links after every term exists, so forward links
  // work exactly like backward ones.
  for (const term of model.glossary) {
    const node = nodes[`term:${term.anchor}`];
    const linked = term.internalLinks.map((link) => resolveHref(link.href)).filter(Boolean);
    node.children = uniq([...linked, ...termMatches.get(node.id).slice(0, 12).map(entryId)]).filter((id) => id !== node.id);
    node.related = uniq([...node.related, ...linked]).filter((id) => id !== node.id).slice(0, 8);
    if (!node.related.length) node.related = model.topicKeys.slice(0, 2).map(topicId);
  }

  const resourcesFor = (ids, omit = null, limit = 5) => uniq(ids).filter((id) => id !== omit && nodes[id]?.href).slice(0, limit).map((id) => {
    const node = nodes[id];
    return {id, name: node.label, href: node.href, kind: node.kind, ...(node.cost ? {cost: node.cost} : {}), ...(node.logo ? {logo: node.logo} : {})};
  });
  const balancedRows = (pool, limit = 6) => {
    const byPillar = model.pillars.map((pillar) => pool.filter((row) => row.pillar === pillar));
    const out = [];
    for (let index = 0; out.length < limit && byPillar.some((part) => part[index]); index += 1) {
      for (const part of byPillar) if (part[index] && out.length < limit) out.push(part[index]);
    }
    return out;
  };
  const topicTutorials = (topic) => docs.filter((page) => page.section === 'tutorial' && !page.mountsShelf && (page.rowIds ?? []).some((id) => rowById.get(id)?.topics.includes(topic))).map((page) => nodeForHref.get(page.permalink)).filter(Boolean);
  const relatedDocsFor = (row) => uniq([
    ...(sourceById.get(row.id)?.mentionedIn ?? []).map((page) => resolveHref(page.permalink)),
    ...(mentionsByRow.get(row.id) ?? []),
  ]).sort((a, b) => Number(nodes[b]?.kind === 'tutorial') - Number(nodes[a]?.kind === 'tutorial'));
  const directEntryLinks = (row) => {
    const source = sourceById.get(row.id);
    return uniq(['learn', 'evidence', 'about'].flatMap((field) => (source?.[field] ?? []).map((link) => resolveHref(link.href ?? link.permalink))));
  };

  for (const row of rows) {
    const node = nodes[entryId(row)];
    const line = lineForRow.get(row.id);
    const explicit = uniq([...relatedDocsFor(row), ...directEntryLinks(row)]).filter((id) => id !== node.id && nodes[id]?.href);
    const peers = (line?.rowIds ?? rowsInShelf.get(row.shelf).map((item) => item.id)).filter((id) => id !== row.id && rowById.has(id)).slice(0, 2).map(entryId);
    node.related = uniq([...explicit.slice(0, 3), ...row.topics.slice(0, 2).map(topicId), line ? lineId(line) : shelfId(row.shelf), ...peers]).filter((id) => id !== node.id).slice(0, 8);
    const pool = rowsInTopic.get(row.topics[0]) ?? [];
    const tutorial = topicTutorials(row.topics[0]).find((id) => id !== node.id);
    const learning = pool.find((item) => item.pillar === 'resources' && item.id !== row.id && (item.pick || item.start));
    const opportunity = pool.find((item) => item.pillar === 'opportunities' && item.id !== row.id);
    // Actual authored links take precedence over broad topic suggestions.
    // A shared topic alone never promises that a product grants access to an
    // opportunity; retain that weaker relationship for the UI to label.
    const suggestions = explicit.length < 3 ? [tutorial, opportunity && entryId(opportunity), learning && entryId(learning)] : [];
    node.resources = resourcesFor([...explicit.slice(0, 4), ...suggestions], node.id, 5).map((resource) => ({
      ...resource, relation: explicit.includes(resource.id) ? 'linked' : 'shared-topic',
    }));
  }

  for (const shelf of model.shelves) {
    const node = nodes[shelfId(shelf)];
    if (!node) continue;
    const members = rowsInShelf.get(shelf.key);
    node.children = uniq([...(linesInShelf.get(shelf.key) ?? []).map(lineId), ...members.slice(0, 10).map(entryId)]);
    node.related = uniq([groupId(shelf.pillar, shelf.group), `pillar:${shelf.pillar}`, ...members.flatMap((row) => row.topics).map(topicId)]).filter((id) => nodes[id]).slice(0, 6);
    node.resources = resourcesFor(members.slice(0, 3).map(entryId));
  }
  for (const line of lines) {
    const node = nodes[lineId(line)];
    const members = line.rowIds.map((id) => rowById.get(id)).filter(Boolean);
    node.children = members.map(entryId);
    node.related = uniq([shelfId(line.shelf), ...(line.home ? [topicId(line.home)] : []), ...(line.alsoIn ?? []).map(topicId)]);
    node.resources = resourcesFor(members.slice(0, 3).map(entryId));
  }
  for (const group of model.groups ?? []) {
    const node = nodes[groupId(group.pillar, group.key)];
    if (!node) continue;
    const members = model.shelves.filter((shelf) => shelf.pillar === group.pillar && shelf.group === group.key && nodes[shelfId(shelf)]);
    node.children = members.map(shelfId);
    node.related = uniq([`pillar:${group.pillar}`, ...members.flatMap((shelf) => nodes[shelfId(shelf)].related.filter((id) => id.startsWith('topic:')))]).slice(0, 6);
    node.resources = resourcesFor(rows.filter((row) => row.pillar === group.pillar && row.group === group.key).slice(0, 3).map(entryId));
  }
  for (const pillar of model.pillars) {
    const node = nodes[`pillar:${pillar}`];
    node.children = (model.groups ?? []).filter((group) => group.pillar === pillar && nodes[groupId(pillar, group.key)]).map((group) => groupId(pillar, group.key));
    if (pillar === 'resources') node.children.unshift(...docs.filter((page) => page.section === 'tutorial' && !page.mountsShelf).slice(0, 4).map((page) => nodeForHref.get(page.permalink)));
    node.related = model.pillars.filter((key) => key !== pillar).map((key) => `pillar:${key}`);
    node.resources = resourcesFor(rows.filter((row) => row.pillar === pillar).slice(0, 3).map(entryId));
  }
  for (const topic of model.topicKeys) {
    const node = nodes[topicId(topic)];
    const members = rowsInTopic.get(topic);
    const relevantShelves = model.shelves.map((shelf, order) => ({shelf, order, members: members.filter((row) => row.shelf === shelf.key)})).filter((part) => part.members.length);
    relevantShelves.sort((a, b) => Number(b.members[0].topics[0] === topic) - Number(a.members[0].topics[0] === topic) || b.members.length - a.members.length || a.order - b.order);
    const shelves = [];
    // Each pillar gets a way in before any busy tool shelf takes the space.
    for (const pillar of model.pillars) shelves.push(...relevantShelves.filter((part) => part.shelf.pillar === pillar).slice(0, 3));
    const concepts = model.glossary.filter((term) => nodes[`term:${term.anchor}`].topic === topic).slice(0, 5).map((term) => `term:${term.anchor}`);
    node.children = uniq([...concepts, ...shelves.map((part) => shelfId(part.shelf)), ...balancedRows(members, 9).map(entryId)]);
    const neighbours = [...model.tagEdges, ...model.guideEdges].filter((edge) => edge.a === topic || edge.b === topic).map((edge) => topicId(edge.a === topic ? edge.b : edge.a));
    node.related = uniq([...neighbours, ...model.pillars.map((pillar) => `pillar:${pillar}`)]).slice(0, 8);
    node.resources = resourcesFor([...topicTutorials(topic).slice(0, 2), ...balancedRows(members, 6).map(entryId)], null, 5);
  }
  for (const term of model.glossary) {
    const node = nodes[`term:${term.anchor}`];
    node.resources = resourcesFor(node.children.filter((id) => !['topic', 'category', 'concept', 'pillar'].includes(nodes[id]?.kind)), node.id, 3);
  }
  for (const node of Object.values(nodes)) {
    node.children = uniq(node.children).filter((id) => nodes[id] && id !== node.id);
    node.related = uniq(node.related).filter((id) => nodes[id] && id !== node.id && !node.children.includes(id));
    if (!node.children.length && !node.related.length) node.related = model.pillars.map((pillar) => `pillar:${pillar}`).filter((id) => id !== node.id);
  }

  // A word card is a small view of existing authored evidence. Its sections
  // contain node ids, so a tutorial, offer, idea or person stays in the same
  // discovery interaction instead of sending a reader down a dead end.
  const termByNode = new Map(model.glossary.map((term) => [`term:${term.anchor}`, term]));
  const sourceFor = (node) => {
    // An anchored term owns its definition and links, not every connection
    // elsewhere on the glossary page. These links were already resolved by
    // the shared glossary parser from this term's own section.
    if (node.id.startsWith('term:')) {
      const term = termByNode.get(node.id);
      return term ? `${term.definition ?? term.firstSentence}\n${term.internalLinks.map((link) => `[${link.text}](${link.href})`).join('\n')}` : '';
    }
    // A shelf anchor is not a product page: its links describe the whole
    // shelf, not each of the entries mounted on it. Map-only entries use
    // their own authored relationships and access evidence instead.
    const source = node.id.startsWith('entry:') ? sourceById.get(node.id.slice(6)) : null;
    return source?.external ? '' : docSource(baseHref(node.href)) ?? '';
  };
  const linkedNodes = (node) => {
    const source = sourceFor(node);
    // A section's index.md resolves its relative links from its own folder.
    const fromFile = indexPages.has(baseHref(node.href)) ? `${baseHref(node.href)}/index.md` : `${baseHref(node.href)}.md`;
    return uniq([...source.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].map((match) => {
      const href = match[1].split(/\s+["']/)[0];
      if (href.startsWith('/people#person-')) return `person:${href.split('#person-')[1]}`;
      if (href.startsWith('#')) return resolveHref(`${baseHref(node.href)}${href}`);
      const target = resolveLinkTarget(fromFile, href, '/docs');
      // The shared document resolver intentionally returns the page without
      // its fragment. A shelf page contains many different entries: retain
      // the authored fragment so the connection identifies the actual item.
      const fragment = href.includes('#') ? href.slice(href.indexOf('#')) : '';
      return target.kind === 'internal' ? resolveHref(`${target.permalink}${fragment}`) : resolveHref(href);
    }));
  };
  const factsByNode = new Map(Object.values(nodes).filter((node) => node.kind === 'tutorial').map((node) => [node.id, activityFacts(sourceFor(node))]));
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const personNode = (id) => {
    const person = peopleById.get(id.replace(/^person:/, ''));
    if (!person) return null;
    if (!nodes[id]) {
      add(id, person.name, 'person', person.publishes ? datesInProse(person.publishes) : person.role, {href: `/people#person-${person.id}`, topic: person.topics?.[0]});
      nodes[id].related = uniq([...(person.works ?? []).map(entryId), ...(person.topics ?? []).map(topicId)]).filter((target) => nodes[target]).slice(0, 8);
      if (!nodes[id].related.length) nodes[id].related = model.topicKeys.slice(0, 2).map(topicId);
    }
    return id;
  };
  // Organizations reuse /made-by's reviewed membership; every member is
  // selected above. Reciprocal edges make tools a way into institutions as
  // well as institutions a way into products and learning. An organization
  // with no /made-by page (Explore's own registry) names its own href.
  const organizations = [];
  for (const entity of entities) {
    const members = entity.members.map(entryId).filter((id) => nodes[id]);
    if (!members.length) continue;
    const id = `organization:${entity.slug}`;
    const node = add(id, entity.name, 'organization', `Products and resources grouped under ${entity.name} in the Hub.`, {href: entity.href ?? `/made-by/${entity.slug}`});
    node.wordKind = 'organization';
    // The maker's own name where the page title names more ("Anthropic",
    // not "Anthropic and Claude"), for a tool guide's "Made by".
    if (entity.maker) node.maker = entity.maker;
    node.children = uniq([entity.start && members.includes(entryId(entity.start)) && entryId(entity.start), ...members]);
    node.related = uniq(members.map((member) => nodes[member].topic && topicId(nodes[member].topic))).slice(0, 8);
    node.card = {};
    organizations.push(id);
  }

  const mappings = configured.words.map((word) => {
    const node = Object.hasOwn(nodes, word.node) ? nodes[word.node] : null;
    if (!node) throw new Error(`explore-words: ${word.label} names unknown Hub node ${word.node}`);
    if (node.label !== word.label) {
      node.aliases = uniq([...(node.aliases ?? []), node.label]);
      // The page's own title, for lists outside the cloud: a tool guide
      // names "Run your first local coding model with Ollama", not its
      // cloud word "Run AI on your laptop".
      node.title = node.title ?? node.label;
    }
    node.label = word.label;
    if (word.kind) node.wordKind = word.kind;
    if (word.weight) node.wordWeight = word.weight;
    return {label: word.label, id: node.id, status: 'found'};
  });
  // Other names people search for (the word file's `aliases`).
  for (const [id, names] of Object.entries(configured.aliases ?? {})) {
    if (!Object.hasOwn(nodes, id)) throw new Error(`explore-words: aliases name unknown Hub node ${id}`);
    nodes[id].aliases = uniq([...(nodes[id].aliases ?? []), ...names]);
  }
  const configuredByLabel = new Map(mappings.map((word) => [word.label, word.id]));
  const starters = Object.fromEntries(Object.entries(configured.starters).map(([kind, words]) => [kind, words.map((word) => word.node)]));
  const starterTools = starters.tool.filter((id) => nodes[id].kind === 'tool');
  const tools = rows.filter((row) => row.pillar === 'tools');
  const concepts = model.glossary.map((term) => ({id: `term:${term.anchor}`, pattern: wholeWords(termMatchNames(term.heading), {caseless: true})}));
  for (const node of [...Object.values(nodes)]) {
    const row = rowById.get(node.id.replace(/^entry:/, ''));
    const source = ['category', 'pillar'].includes(node.kind) ? '' : sourceFor(node);
    const linked = source ? linkedNodes(node) : [];
    const related = uniq([...linked, ...node.children, ...node.related, ...node.resources.map((resource) => resource.id)]).filter((id) => nodes[id] && id !== node.id);
    node.description = oneSentence(node.description);
    const card = {};
    if (node.kind === 'topic') {
      const route = baseHref(model.topics[node.topic]?.route);
      const page = docPageLinks.find((page) => page.permalink === route && !page.mountsShelf);
      const routeId = resolveHref(route);
      // The route's prose orders practice before advanced study. Its joined
      // row-id index establishes coverage, but is not a teaching sequence.
      const authored = page && nodes[routeId] ? linkedNodes(nodes[routeId]) : [];
      const learning = uniq([routeId, ...authored]).filter((id) => nodes[id] && id !== node.id
        && !evidenceRows.has(id.replace(/^entry:/, '')) && ['guide', 'tutorial', 'resource'].includes(nodes[id].kind));
      if (learning.length) card.learning = learning;
    }
    if (node.kind === 'tool' && row) {
      // Keep learning separate from the short related-word preview. Otherwise
      // generic docs mentions can crowd an actual tool-specific course out.
      const learning = uniq([
        ...learningFor(row).map(entryId),
        ...linked.filter((id) => nodes[id]?.kind === 'tutorial' ||
          (nodes[id]?.kind === 'resource' && /^\/docs\/learn\/(?:courses|external-guides|documentation)(?:\/|#|$)/.test(nodes[id].href))),
      ]).filter((id) => nodes[id] && id !== node.id && !evidenceRows.has(id.replace(/^entry:/, '')));
      // Teaching format and prerequisites determine the first learning route.
      // Keep all languages; explicitly translated materials remain labelled.
      const learningPriority = (id) => {
        const material = sourceById.get(id.replace(/^entry:/, ''));
        return [material?.scope === 'course' ? 0 : 1,
          material?.languageCodes?.length && !material.languageCodes.includes('en') ? 1 : 0,
          {newcomer: 0, intermediate: 1, advanced: 2}[material?.level] ?? 1,
          ['free', 'open-source'].includes(material?.cost) ? 0 : 1,
          material?.madeBy === 'product-company' ? 0 : 1];
      };
      learning.sort((a, b) => {
        const left = learningPriority(a), right = learningPriority(b);
        return left.map((value, index) => value - right[index]).find((value) => value !== 0) ?? 0;
      });
      if (learning.length) card.learning = learning;
    }
    const firstCandidates = row ? uniq([...linked, ...(card.learning ?? []), ...(sourceById.get(row.id)?.mentionedIn ?? []).map((page) => resolveHref(page.permalink)), ...(mentionsByRow.get(row.id) ?? [])]) : node.kind === 'topic' ? uniq([...(card.learning ?? []), ...related]) : related;
    // An area's first step is its guide's own "Do this first"
    // (areaChapters.json doFirst), and only that, so the map's dossier, the
    // word's lanes and the guide name one activity (review 2026-11-12: ten
    // areas named two). A page the index holds is that word; a heading
    // activity (a section of a page) travels as its own link and facts. An
    // area whose guide names none has none here either. Any other word: the
    // first tutorial its connections name that states its time and device.
    const chapters = model.sections?.areaChapters?.areas;
    const areaKey = node.id.replace(/^topic:/, '');
    if (node.kind === 'topic' && chapters && Object.hasOwn(chapters, areaKey)) {
      // The section as the projections read it ({href, title, time, device},
      // explore-chapters.js), or as authored ("<page>" or {page, section,
      // facts}) where a caller passes the raw file.
      const value = chapters[areaKey]?.doFirst ?? null;
      const authoredHref = typeof value === 'string' ? value : value?.href ?? (value?.page ? `${value.page}${value.section ? `#${value.section}` : ''}` : null);
      const authoredFacts = typeof value === 'string' ? factsByNode.get(nodeForHref.get(value) ?? `doc:${value}`) ?? (docSource(value) ? activityFacts(docSource(value)) : null) : value?.facts ?? value;
      const chapterFirst = authoredHref ? {
        href: authoredHref,
        title: value?.title ?? nodes[nodeForHref.get(authoredHref) ?? `doc:${authoredHref}`]?.label ?? authoredHref,
        time: authoredFacts?.time ?? null,
        device: authoredFacts?.device ?? null,
      } : null;
      if (chapterFirst) {
        const [path, section] = chapterFirst.href.split('#');
        const page = path.replace(/\/$/, '');
        const pageNode = section ? null : [nodeForHref.get(page), `doc:${page}`].find((id) => id && nodes[id]);
        card.first = pageNode
          ? {id: pageNode, time: chapterFirst.time, device: chapterFirst.device}
          : {href: chapterFirst.href, title: chapterFirst.title, time: chapterFirst.time, device: chapterFirst.device};
      }
    } else {
      const first = firstCandidates.find((id) => nodes[id]?.kind === 'tutorial' && factsByNode.get(id)?.time && factsByNode.get(id)?.device);
      if (first) {
        const facts = factsByNode.get(first);
        card.first = {id: first, time: facts.time, device: facts.device};
      }
    }
    // A concrete listing's activity or access route needs an authored link.
    // A shared topic supports broad discovery, but cannot establish that a
    // course uses an activity or an offer provides access to a given item.
    const accessCandidates = row
      ? uniq([...linked, ...node.resources.filter((resource) => resource.relation === 'linked').map((resource) => resource.id)])
      : related;
    // The compact word card is a preview, not the complete tool guide.
    // Keep EVERY explicitly authored opportunity for document-local views,
    // including paid/unknown-cost community programs. A link is a related
    // opportunity, not evidence of free access to this product.
    if (node.kind === 'tool') {
      card.opportunities = accessCandidates.filter((id) => nodes[id]?.kind === 'opportunity').sort((a, b) => {
        const targeted = (id) => ['student', 'educator', 'grant', 'open-source'].includes(nodes[id]?.cost);
        return Number(rowById.get(a.slice(6))?.shelf === 'model-api-access') - Number(rowById.get(b.slice(6))?.shelf === 'model-api-access') || Number(targeted(b)) - Number(targeted(a));
      });
    }
    const allOffers = accessCandidates.filter((id) => nodes[id]?.kind === 'opportunity' && ['free', 'free-tier', 'freemium', 'student', 'educator', 'grant', 'open-source'].includes(nodes[id].cost)).map((id) => {
      const offer = nodes[id];
      const offerRow = rowById.get(id.replace(/^entry:/, ''));
      return {id, eligibility: plain(frontMatterField(sourceFor(offer), 'access') ?? eligibilityWords(offerRow).join(' · '), Infinity)};
    }).filter((offer) => offer.eligibility && offer.eligibility !== 'Who can apply is not recorded');
    const offers = allOffers.slice(0, 2);
    // A product's own free route is evidence too. Give the existing access
    // section its own card so it can be opened like any other connected word.
    const access = frontMatterField(source, 'access');
    if (node.kind === 'tool' && access && /## Free and affordable access/.test(source) && ['free', 'free-tier', 'freemium', 'open-source'].includes(node.cost)) {
      const id = `access:${row?.id ?? node.id.replace(/[^a-z0-9-]/gi, '-')}`;
      const free = add(id, `${node.label} access`, 'opportunity', access, {href: `${baseHref(node.href)}#free-and-affordable-access`, topic: node.topic, cost: node.cost});
      free.related = [node.id, ...offers.map((offer) => offer.id)];
      free.card = {};
      free.description = oneSentence(access);
      offers.unshift({id, eligibility: plain(access, Infinity)});
      allOffers.unshift({id, eligibility: plain(access, Infinity)});
    }
    if (offers.length) card.access = offers.slice(0, 2);
    // Explore lists every offer with its eligibility; the tool guides keep
    // their two-offer preview above.
    if (allOffers.length) card.accessOffers = allOffers;
    if (node.kind === 'tool' && row) {
      const sharesTopic = (item) => item.id !== row.id && item.topics.some((topic) => row.topics.includes(topic));
      const sameShelf = tools.filter((item) => item.shelf === row.shelf && sharesTopic(item)).map(entryId);
      const acrossShelves = starterTools.filter((id) => {
        const other = rowById.get(id.replace(/^entry:/, ''));
        return other && other.shelf !== row.shelf && sharesTopic(other);
      });
      card.similar = uniq([
        ...linked.filter((id) => nodes[id]?.kind === 'tool').slice(0, 1),
        ...sameShelf.slice(0, 1), ...acrossShelves.slice(0, 2),
        ...sameShelf.slice(1),
      ]).filter((id) => id !== node.id).slice(0, 5);
    }
    const ideaLinks = ['topic', 'concept', 'tool'].includes(node.kind) ? related.filter((id) => nodes[id].kind === 'concept' || nodes[id].kind === 'topic') : [];
    const mentionedIdeas = concepts.filter(({pattern}) => pattern?.test(bodyOf(source))).map(({id}) => id);
    const ideas = uniq([...linked.filter((id) => nodes[id]?.kind === 'concept'), ...mentionedIdeas, ...ideaLinks]).filter((id) => id !== node.id).slice(0, 4);
    if (ideas.length) card.ideas = ideas;
    const namedPeople = linked.filter((id) => id.startsWith('person:')).map(personNode).filter(Boolean);
    // The existing area guide already gives a reviewed reason for these
    // people. Reuse those picks when the tool page names nobody itself;
    // merely mentioning a product in a person's evidence is not enough.
    if (!namedPeople.length && node.topic && (node.kind === 'topic' || (node.kind === 'tool' && sourceById.get(row?.id)?.external === false))) {
      for (const person of model.topics[node.topic]?.people.picks.slice(0, 2) ?? []) namedPeople.push(personNode(`person:${person.id}`));
    }
    const follows = uniq(namedPeople).filter((id) => id && id !== node.id).slice(0, 3);
    if (follows.length) card.people = follows;
    node.card = card;
  }
  // Person nodes introduced by the previous loop also have a normal card.
  for (const node of Object.values(nodes)) if (!node.card) {
    node.description = oneSentence(node.description);
    node.card = {ideas: node.related.filter((id) => nodes[id]?.wordKind === 'idea').slice(0, 4)};
  }

  for (const id of organizations) for (const member of nodes[id].children) {
    const card = nodes[member].card;
    card.organizations = uniq([...(card.organizations ?? []), id]);
  }

  // Curated connections are first in a card. The initial Tools/Ideas/Goals
  // vocabulary stays YAML-owned; contextual words follow the Hub graph and
  // organization words follow the existing reviewed collections.
  for (const word of configured.words) {
    if (word.related.length) nodes[word.node].card.curated = word.related.map((label) => configuredByLabel.get(label));
  }
  // Eligibility is needed in connected tool previews, not duplicated on
  // every opportunity node in the broader discovery transport.
  for (const id of uniq(Object.values(nodes).flatMap((node) => node.card?.opportunities ?? []))) {
    if (rowById.has(id.replace(/^entry:/, ''))) nodes[id].eligibility = eligibilityWords(rowById.get(id.slice(6))).join(' · ');
  }
  const roots = Object.values(starters).flat();
  const more = configured.more.map((word) => word.node);
  // Resource objects were only an intermediate relationship view. Cards
  // refer to canonical node ids, so repeating names, hrefs and logos here
  // would ship a second copy of the same content.
  for (const node of Object.values(nodes)) delete node.resources;
  return {roots, nodes, starters, featured: configured.featured.map((word) => word.node), more, mappings, organizations};
}

/**
 * The card-only facts projectDiscovery puts on a node — who can apply
 * (cardWho) and a Featured row — copied onto that node's detail, the
 * chunk a reader loads when the word opens (plugins/explore-details.js);
 * and, on an organization's Ways in, who can apply to each, in the line an
 * opportunity's lists use (node.who). connectDiscovery copies only the
 * fields it names, so plugins/lib/explore-discovery-input.js passes its
 * details through here; the index never carries any of it.
 * @returns the same details, for chaining
 */
function withCardFacts(discovery, details) {
  for (const [id, detail] of Object.entries(details)) {
    const node = discovery.nodes[id];
    if (!node) continue;
    if (node.cardWho) Object.assign(detail, node.cardWho);
    if (node.pick) detail.pick = node.pick;
    if (!id.startsWith('organization:')) continue;
    for (const group of detail.groups ?? []) {
      if (group.type !== 'ways-in') continue;
      const notes = Object.fromEntries(group.items.filter((item) => discovery.nodes[item]?.who).map((item) => [item, discovery.nodes[item].who]));
      if (Object.keys(notes).length) group.notes = {...notes, ...group.notes};
    }
  }
  return details;
}

module.exports = {projectDiscovery, withCardFacts};
