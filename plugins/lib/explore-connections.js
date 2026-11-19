// What a reader can open from each Explore node, and why.
//
// projectDiscovery (explore-discovery.js) decides which nodes exist and what
// their cards hold; the tool guides read those cards too, so this module never
// changes them. It runs after the projection and gives every node:
//
//   what      what it is, in one sentence (never a placeholder);
//   maker     who makes it: a reviewed organization, the person who made it,
//             or the publisher named by its official site;
//   official  its official link, from the catalogue;
//   groups    related items, each group ONE relation (Made by, Similar tools,
//             Courses for this, Ways in, Gives access to, Ideas behind it…),
//             at most 8 per group, best first;
//   page      the canonical page its "Open full page" link goes to, and a
//             label that names it;
//   ring      the next ring of words for the re-centered cloud.
//
// A relation comes only from authored data: catalogue placement, the
// resource → tool `about` edges, links a page actually makes, the glossary's
// own links, reviewed organization membership and People `works`. Text that
// merely mentions a word is not a relation (that is how ChatGPT's "Ideas
// behind it" once held HTML). A link that cannot be given a relation is
// dropped. When a node's own relations are thin, it is filled from its maker
// and its group, and those groups say so ("From Meta", "Other chat
// assistants").
//
// Pure and deterministic: the same inputs always give the same output.
'use strict';

const {uncaptioned} = require('./explore-relations');
const {resolveLinkTarget} = require('./entity-gather');
const {datesInProse} = require('./day-words');
// A person's line as /people prints it: what they publish, its dates in day
// words (datesInProse, display only), else their role.
const personLine = (person) => (person?.publishes ? datesInProse(person.publishes) : person?.role ?? null);

const MAX_PER_GROUP = 8;
const RING = 12;
const MIN_RELATED = 3;

const uniq = (items) => [...new Set(items.filter(Boolean))];
const baseHref = (href) => String(href ?? '').split('#')[0];
const lowerFirst = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
};
// On a code host the account is the publisher (github.com/karthink), not the
// host. The host's own pages (github.com/features/copilot) are the host's, and
// on Hugging Face the account follows `spaces` or `datasets`.
const CODE_HOSTS = {
  'github.com': new Set(['features', 'sponsors', 'solutions', 'enterprise', 'education', 'marketplace', 'topics', 'collections', 'pricing', 'about', 'security', 'readme', 'events', 'customer-stories', 'resources', 'site', 'team', 'mobile', 'copilot']),
  'gitlab.com': new Set(['explore', 'help', 'users']),
  'codeberg.org': new Set(['explore']),
  'huggingface.co': new Set(['docs', 'learn', 'blog', 'pricing', 'models', 'tasks', 'posts', 'papers']),
};
// A paper's host publishes it; its authors made it. Shown as "Published at".
const PUBLICATION_HOSTS = new Set(['arxiv.org', 'aclanthology.org', 'dl.acm.org', 'openreview.net', 'pubsonline.informs.org', 'ojs.aaai.org', 'usenix.org', 'joss.theoj.org', 'ieeexplore.ieee.org', 'link.springer.com']);
const publisherOf = (url) => {
  const host = hostOf(url);
  if (host === 'youtube.com') {
    const handle = new URL(url).pathname.split('/').filter(Boolean)[0];
    return handle?.startsWith('@') ? `${host}/${handle}` : host;
  }
  if (!CODE_HOSTS[host]) return host;
  const path = new URL(url).pathname.split('/').filter(Boolean);
  const account = host === 'huggingface.co' && ['spaces', 'datasets'].includes(path[0]) ? path[1] : path[0];
  return account && !CODE_HOSTS[host].has(account) ? `${host}/${account}` : host;
};
const PLACEHOLDER = [
  /^Products and resources grouped under .+ in the Hub\.$/,
  /^Explore .+ by purpose, then open an entry or follow a related idea\.$/,
  /^Read .+ on the Hub\.$/,
];
const isPlaceholder = (text) => !text || PLACEHOLDER.some((pattern) => pattern.test(text.trim()));
const MADE_BY_WORDS = {
  'product-company': 'a company', university: 'a university', individual: 'an individual',
  'open-project': 'an open-source project', nonprofit: 'a nonprofit', government: 'a government body',
  'commercial-publisher': 'a publisher',
};
// The first sentence of authored text. A sentence ends at . ! or ? before a
// capital, not at initials or "e.g.". A short opening question ("Stuck
// mid-task?") or a title that ends in one ("Writes the Tidy First?
// Substack…") runs on to the next sentence end.
const readable = (text, limit = 300) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  const ends = [...value.matchAll(/[.!?](?=\s+[A-Z“"‘(]|$)/g)].map((match) => match.index + 1)
    .filter((end) => !/(?:\b[A-Z]\.){2,}$|\b(?:e\.g|i\.e|etc|vs|approx)\.$/i.test(value.slice(0, end)));
  let end = ends[0] ?? value.length;
  // A short opener ("Stuck mid-task?", "Open weights are not open source.")
  // says too little alone.
  if (end < 45 && ends[1] && ends[1] <= limit) end = ends[1];
  const sentence = value.slice(0, end);
  return sentence.length <= limit ? sentence : `${sentence.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`;
};
const firstSentence = (text, limit = 220) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  const match = value.match(/^(.+?[.!?])(?:\s|$)/);
  const sentence = match ? match[1] : value;
  return sentence.length <= limit ? sentence : `${sentence.slice(0, limit - 1).replace(/\s+\S*$/, '')}…`;
};

/**
 * @param discovery projectDiscovery's result (read, never mutated).
 * @param context.model       buildExploreModel's result.
 * @param context.landscape   the generated catalogue (summary, officialUrl, madeBy, aboutRows).
 * @param context.entities    reviewed organizations [{slug, name, members, start, summary?, officialUrl?, href?}].
 * @param context.people      People map records.
 * @param context.docPageLinks docs page index [{permalink, title, rowIds, section, mountsShelf}].
 * @param context.docSource   build-only markdown reader by permalink.
 * @param context.wordConfig  the parsed Explore word file (curated related words).
 * @returns {{details: Object<string, Object>}}
 */
function connectDiscovery(discovery, {model, landscape, entities = [], people = [], docPageLinks = [], docSource = () => '', wordConfig = null, routeHints = {}, docIndexPages = []} = {}) {
  const nodes = discovery.nodes;
  const has = (id) => Boolean(id) && Object.hasOwn(nodes, id);
  const rowOf = new Map(model.rows.map((row) => [row.id, row]));
  const sourceOf = new Map();
  for (const category of landscape?.categories ?? []) {
    for (const shelf of category.subcategories ?? []) for (const item of shelf.items ?? []) sourceOf.set(item.id, item);
  }
  const rowIdOf = (id) => (id.startsWith('entry:') ? id.slice(6) : null);
  const shelfOf = new Map(model.shelves.map((shelf) => [shelf.key, shelf]));
  const pageTitle = new Map(docPageLinks.map((page) => [page.permalink, page.title]));
  const pageDescription = new Map(docPageLinks.map((page) => [page.permalink, page.description]));
  // The Landscape's own sentence for each group of shelves.
  const groupDescription = new Map((landscape?.categories ?? []).flatMap((category) => (category.groups ?? []).map((g) => [`group:${category.key}/${g.key}`, g.description])));
  const idForHref = new Map();
  for (const node of Object.values(nodes)) if (node.href && !idForHref.has(node.href)) idForHref.set(node.href, node.id);
  const idForBase = new Map();
  for (const node of Object.values(nodes)) if (node.href && !node.href.includes('#') && !idForBase.has(node.href)) idForBase.set(node.href, node.id);
  const indexPages = new Set(docIndexPages);
  // A page that holds exactly one shelf stands for that shelf in links.
  const shelfForPage = new Map();
  for (const shelf of model.shelves) if (shelf.sectionPage && has(`shelf:${shelf.key}`)) shelfForPage.set(shelf.sectionPage, shelfForPage.has(shelf.sectionPage) ? null : `shelf:${shelf.key}`);

  // Who makes what: reviewed organizations first, then the person whose
  // People record lists the row as their work.
  const orgOfRow = new Map();
  const orgById = new Map();
  for (const entity of entities) {
    const id = `organization:${entity.slug}`;
    orgById.set(id, entity);
    for (const member of entity.members ?? []) if (!orgOfRow.has(member)) orgOfRow.set(member, id);
  }
  const personOfRow = new Map();
  const peopleById = new Map(people.map((person) => [person.id, person]));
  for (const person of people) for (const work of person.works ?? []) if (!personOfRow.has(work)) personOfRow.set(work, `person:${person.id}`);

  // Best first: what the cloud names, editorial picks and route starts, rows
  // with their own guide, then the catalogue's own order. Never popularity.
  const configured = new Set((wordConfig?.words ?? []).map((word) => word.node));
  // Authored "Used with" pairs from the word file, read both ways.
  const nodeOfLabel = new Map((wordConfig?.words ?? []).map((word) => [word.label, word.node]));
  const usedWith = new Map();
  for (const word of wordConfig?.words ?? []) {
    for (const label of word.with ?? []) {
      const other = nodeOfLabel.get(label);
      if (!other) continue;
      for (const [a, b] of [[word.node, other], [other, word.node]]) {
        if (!usedWith.has(a)) usedWith.set(a, []);
        usedWith.get(a).push(b);
      }
    }
  }
  const score = (id, makerId) => {
    const row = rowOf.get(rowIdOf(id) ?? '');
    const node = nodes[id];
    const languages = row?.languageCodes ?? [];
    return [
      makerId && orgOfRow.get(row?.id) === makerId ? 0 : 1,
      // Closing, retired or needing a re-check: after everything open.
      ['closing', 'retired', 'check'].includes(sourceOf.get(row?.id)?.lifecycle) ? 1 : 0,
      configured.has(id) ? 0 : 1,
      !languages.length || languages.includes('en') ? 0 : 1,
      row?.pick || row?.landmark ? 0 : 1,
      row?.level === 'newcomer' ? 0 : row?.level === 'intermediate' ? 1 : 2,
      ['free', 'free-tier', 'freemium', 'open-source', 'student'].includes(node?.cost) ? 0 : 1,
      row?.start ? 0 : 1,
      node?.href && !node.href.includes('#') ? 0 : 1,
      row?.catalogueRank ?? 9999,
    ];
  };
  const rank = (ids, makerId = null) => uniq(ids).filter(has).map((id) => [score(id, makerId), id]).sort((a, b) => {
    for (let i = 0; i < a[0].length; i++) if (a[0][i] !== b[0][i]) return a[0][i] - b[0][i];
    return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0;
  }).map(([, id]) => id);
  const kindOf = (id) => nodes[id]?.kind;
  const isEntryKind = (id, kinds) => id.startsWith('entry:') && kinds.includes(kindOf(id));

  // Every link a page really makes, resolved to a node the way the projection
  // resolves them: Hub pages, shelf rows, glossary anchors and People cards.
  const resolve = (href) => idForHref.get(href) ?? (href.includes('#') ? null : idForBase.get(href) ?? shelfForPage.get(href)) ?? null;
  const linkedIds = (pageHref) => {
    const base = baseHref(pageHref);
    const source = String(docSource(base) ?? '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
    const out = [];
    for (const match of source.matchAll(/\[[^\]]*\]\(([^)\s]+)/g)) {
      const href = match[1];
      if (href.startsWith('/people#person-')) { out.push(`person:${href.slice('/people#person-'.length)}`); continue; }
      if (href.startsWith('#')) { out.push(resolve(`${base}${href}`)); continue; }
      const target = resolveLinkTarget(indexPages.has(base) ? `${base}/index.md` : `${base}.md`, href, '/docs');
      if (target.kind !== 'internal') continue;
      const fragment = href.includes('#') ? href.slice(href.indexOf('#')) : '';
      out.push(resolve(`${target.permalink}${fragment}`) ?? resolve(target.permalink));
    }
    return uniq(out).filter((other) => has(other) && other !== idForBase.get(base));
  };
  const linksIn = (href) => linkedIds(href).filter((other) => nodes[other].kind === 'concept');
  const glossaryOrder = (model.glossary ?? []).map((term) => `term:${term.anchor}`);
  const termLinks = new Map();
  for (const term of model.glossary ?? []) {
    const ids = uniq((term.internalLinks ?? []).map((link) => {
      const target = link.href ?? '';
      const anchor = target.match(/glossary(?:\.md)?#([a-z0-9-]+)/) ?? (target.startsWith('#') ? [null, target.slice(1)] : null);
      if (anchor && has(`term:${anchor[1]}`)) return `term:${anchor[1]}`;
      return idForHref.get(target) ?? idForBase.get(baseHref(target)) ?? null;
    })).filter((id) => id !== `term:${term.anchor}`);
    termLinks.set(`term:${term.anchor}`, ids);
  }
  // Reverse edges, filled while walking every node once.
  const toolsUsingIdea = new Map();
  const accessFor = new Map();
  const reverse = (map, key, value) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  };
  const ideasOf = new Map();
  const namedIn = new Map();
  // Hub pages whose own text links a glossary entry: where the idea comes up.
  const pagesLinking = new Map();
  for (const node of Object.values(nodes)) {
    if (!node.id.startsWith('entry:') && !node.id.startsWith('doc:')) continue;
    // Ideas: the page's own glossary links, the glossary linking back to it,
    // and the words the owner related to it in the word file.
    const curated = (node.card?.curated ?? []).filter((id) => kindOf(id) === 'concept');
    const linked = node.href && !node.href.includes('#') ? linksIn(node.href) : [];
    const back = [...termLinks].filter(([, targets]) => targets.includes(node.id)).map(([term]) => term);
    const ideas = uniq([...curated, ...linked, ...back]).filter((id) => kindOf(id) === 'concept');
    ideasOf.set(node.id, ideas);
    if (node.id.startsWith('doc:')) for (const idea of linked) reverse(pagesLinking, idea, node.id);
    if (kindOf(node.id) === 'tool') for (const idea of ideas) reverse(toolsUsingIdea, idea, node.id);
    // People a page names: a tool's own guide, or any Hub page that links
    // their People card.
    if (node.href && !node.href.includes('#')) for (const person of linkedIds(node.href).filter((other) => other.startsWith('person:'))) reverse(namedIn, person, node.id);
    // An offer gives access to a tool only when the tool's guide lists it as
    // free or affordable access, with who can apply. A guide merely linking
    // an offer is not access (the OpenAI API is not a way into ChatGPT).
    for (const offer of (node.card?.accessOffers ?? node.card?.access ?? []).map((item) => item.id)) {
      if (kindOf(node.id) === 'tool' && has(offer)) reverse(accessFor, offer, node.id);
    }
  }
  // The owner's related words, read back from the other side too, except
  // tool to tool: "related" is not "similar", so those stay one way.
  const curatedBack = new Map();
  for (const node of Object.values(nodes)) {
    for (const other of node.card?.curated ?? []) {
      if (!has(other) || other === node.id || (kindOf(other) === 'tool' && kindOf(node.id) === 'tool')) continue;
      reverse(curatedBack, other, node.id);
    }
  }
  const coursesAbout = new Map();
  for (const node of Object.values(nodes)) {
    if (kindOf(node.id) !== 'resource') continue;
    for (const target of sourceOf.get(rowIdOf(node.id))?.aboutRows ?? []) if (has(`entry:${target.id}`)) reverse(coursesAbout, `entry:${target.id}`, node.id);
  }
  const lineOfRow = new Map();
  for (const line of [...model.questions, ...model.restLines, ...model.trackLines]) {
    for (const id of line.rowIds ?? []) if (!lineOfRow.has(id)) lineOfRow.set(id, line);
  }
  const routeId = (line) => (line && has(`route:${line.id}`) ? `route:${line.id}` : null);
  const lineById = new Map([...model.questions, ...model.restLines, ...model.trackLines].map((line) => [line.id, line]));
  const isResearch = (other) => rowOf.get(rowIdOf(other) ?? '')?.shelf === 'research-benchmarks';
  const membersOf = (id) => (nodes[id]?.children ?? []).filter(has);

  // Who makes a row: its reviewed organization when the row's own maker kind
  // agrees (a guide the catalogue says an open project made is not Ollama's,
  // though /made-by lists it under Ollama by its source), the person
  // whose People record lists it, or else what the catalogue knows, the kind
  // of maker and where it publishes.
  const makerOfRow = (row, source) => {
    const org = orgOfRow.get(row.id);
    const person = personOfRow.get(row.id);
    if (org && has(org) && (!source?.madeBy || source.madeBy === 'product-company')) return {id: org, name: nodes[org].label};
    if (person && has(person)) return {id: person, name: nodes[person].label};
    const url = source?.officialUrl ?? source?.primarySourceUrl;
    if (!url) return null;
    return {name: publisherOf(url), type: PUBLICATION_HOSTS.has(hostOf(url)) ? null : MADE_BY_WORDS[source.madeBy] ?? null, site: true};
  };
  const lineLabel = (line) => (routeId(line) ? nodes[routeId(line)].label : null);
  // An organization's items for a "From <maker>" section: its reviewed start
  // first, then its tools, learning and ways in taken in turn, each ranked
  // (open, newcomer and free first), so a newcomer meets what they can use.
  const fromMaker = (orgId, keep) => {
    const start = orgById.get(orgId)?.start ? `entry:${orgById.get(orgId).start}` : null;
    const members = membersOf(orgId).filter(keep);
    const lists = ['tools', 'resources', 'opportunities'].map((pillar) => rank(members.filter((other) => rowOf.get(rowIdOf(other) ?? '')?.pillar === pillar && other !== start)));
    const out = start && members.includes(start) ? [start] : [];
    for (let at = 0; lists.some((list) => at < list.length); at++) for (const list of lists) if (at < list.length) out.push(list[at]);
    return uniq(out);
  };
  // Rows of the same list that share the row's main subject are similar; the
  // rest only share the list.
  const sameSubject = (row, other) => Boolean(row?.topics?.[0]) && rowOf.get(rowIdOf(other) ?? '')?.topics?.[0] === row.topics[0];
  const details = {};
  for (const node of Object.values(nodes)) {
    const id = node.id;
    const rowId = rowIdOf(id);
    const row = rowId ? rowOf.get(rowId) : null;
    const source = rowId ? sourceOf.get(rowId) : null;
    const groups = [];
    let borrowedFirst = null;
    const order = (ids) => uniq(ids).filter((item) => has(item) && item !== id);

    // Maker.
    let maker = row ? makerOfRow(row, source) : null;
    let official = source?.officialUrl ?? source?.primarySourceUrl ?? (orgById.get(id)?.officialUrl) ?? (id.startsWith('person:') ? personLink(peopleById.get(id.slice(7))) : null) ?? null;

    // The panel's "Try this first" (its own, or one borrowed below) is shown
    // once, above the sections, never again inside one.
    // A tutorial is the activity itself: its "first" link was its next step.
    let firstId = node.kind === 'tutorial' ? null : node.card?.first?.id ?? null;
    // `lead` keeps authored relations (the owner's related words) first.
    // Each item is listed once: a section skips what an earlier one (made
    // first, so stronger: maker, used with, similar…) already lists.
    const group = (type, title, ids, {lead = [], ...extra} = {}) => {
      const placed = new Set(groups.flatMap((g) => g.items));
      const items = uniq([...lead.filter(has), ...rank(ids, maker?.id ?? null)]).filter((item) => item !== id && item !== firstId && !placed.has(item));
      if (items.length) groups.push({type, title, items: items.slice(0, MAX_PER_GROUP), ...(items.length > MAX_PER_GROUP ? {total: items.length} : {}), ...extra});
    };
    // What it is: from the fullest authored text, not the cloud's shortened
    // one-liner. A catalogue summary cut to fit ("…") gives way to its Hub
    // page's own description.
    const pageText = node.href && !node.href.includes('#') ? pageDescription.get(node.href) : null;
    let what = readable(
      source?.summary && !/…$/.test(source.summary) ? source.summary
        : pageText ?? source?.summary
        ?? (id.startsWith('person:') ? personLine(peopleById.get(id.slice(7))) : null)
        ?? node.description,
    );
    if (id.startsWith('organization:')) what = orgById.get(id)?.what ?? (orgById.get(id)?.summary ? firstSentence(orgById.get(id).summary) : what);
    if (isPlaceholder(what) && id.startsWith('shelf:')) {
      // A page that holds only this shelf already says what it is.
      const shelf = shelfOf.get(id.slice(6));
      const alone = shelf?.sectionPage && model.shelves.filter((other) => other.sectionPage === shelf.sectionPage).length === 1;
      what = (alone && pageDescription.get(shelf.sectionPage)) || shelfSentence(node, shelf, nodes);
    }
    if (id.startsWith('route:') && (isPlaceholder(what) || /^Explore .+ for this purpose\.$/.test(what))) what = routeHints[id.slice(6)] ?? shelfSentence(node, null, nodes);
    if (id.startsWith('group:') && (isPlaceholder(what) || /^Explore .+ across related shelves\.$/.test(what))) what = groupDescription.get(id) ?? what;

    const kind = node.kind;
    // The owner's related words (the word file) are authored relations; each
    // joins the group its target's kind belongs to.
    const curated = (node.card?.curated ?? []).filter((other) => has(other) && other !== id);
    const curatedOf = (...kinds) => curated.filter((other) => kinds.includes(kindOf(other)));
    if (id.startsWith('entry:') && kind === 'tool') {
      if (maker?.id) group('made-by', 'Made by', [maker.id]);
      const line = lineOfRow.get(row?.id);
      const sameLine = (line?.rowIds ?? []).map((rid) => `entry:${rid}`);
      const sameShelf = model.rows.filter((other) => other.shelf === row?.shelf).map((other) => `entry:${other.id}`);
      const authoredTools = (node.card?.curated ?? []).filter((other) => kindOf(other) === 'tool');
      // A tool with no courses or ideas of its own borrows the ones its peers
      // share — two or more of them, so they are general to the kind of tool —
      // and says so. Never ways in: another product's offer is not access.
      const peerTools = sameLine.filter((other) => kindOf(other) === 'tool' && other !== id);
      // Shared across makers: two tools from one company sharing that
      // company's own course does not make the course general.
      const shared = (pick) => {
        const makers = new Map();
        for (const peer of peerTools) {
          const who = orgOfRow.get(peer.slice(6)) ?? peer;
          for (const item of pick(peer)) {
            if (!makers.has(item)) makers.set(item, new Set());
            makers.get(item).add(who);
          }
        }
        return [...makers].filter(([item, who]) => who.size >= 2 && !orgOfRow.get(item.slice(6))).map(([item]) => item);
      };
      const label = lowerFirst(shelfOf.get(row?.shelf)?.label ?? 'tools like it');
      // The same for a first activity: one that peers from different makers
      // all start with works for this kind of tool. Chosen before the
      // sections, so none of them repeats it.
      if (!node.card?.first) {
        const firsts = shared((peer) => (nodes[peer].card?.first?.id ? [nodes[peer].card.first.id] : []));
        const peer = peerTools.find((other) => nodes[other].card?.first?.id === firsts[0]);
        if (peer) {
          borrowedFirst = {...nodes[peer].card.first, from: label};
          firstId = borrowedFirst.id;
        }
      }
      group('used-with', 'Used with', usedWith.get(id) ?? []);
      // Similar tools do the same job: the same list, and the owner's related
      // tools or tools its guide links only when they sit on the same shelf.
      // Others the owner related are typed below (From <maker>, Related tools).
      const shelfOfEntry = (other) => rowOf.get(rowIdOf(other) ?? '')?.shelf;
      const pageLinks = node.href && !node.href.includes('#') ? linkedIds(node.href) : [];
      const pageTools = pageLinks.filter((other) => kindOf(other) === 'tool');
      const sameShelfTools = uniq([...authoredTools, ...pageTools]).filter((other) => shelfOfEntry(other) === row?.shelf);
      group('similar', 'Similar tools', sameLine.filter((other) => kindOf(other) === 'tool'), {lead: sameShelfTools});
      // Learning about this tool, in the teaching order the tool guide uses
      // (course, newcomer and free first), with material whose own `about`
      // names it ahead. Its documentation and studies of it are their own
      // sections.
      const aboutThis = coursesAbout.get(id) ?? [];
      const teaching = order([...(node.card?.learning ?? []).filter((other) => aboutThis.includes(other)), ...(node.card?.learning ?? []), ...rank(aboutThis, maker?.id ?? null)]).filter((other) => ['resource', 'tutorial', 'guide'].includes(kindOf(other)));
      const isDocs = (other) => shelfOfEntry(other) === 'official-docs';
      group('courses', 'Courses for this', [], {lead: teaching.filter((other) => !isResearch(other) && !isDocs(other))});
      group('docs', 'Documentation', [], {lead: teaching.filter(isDocs)});
      group('research', 'Research about it', teaching.filter(isResearch));
      // Ways in are the free and affordable routes its guide lists, with who
      // can apply: its own access section first, then the offers in the
      // guide's order. Other offers the guide links are only that.
      const accessOffers = (node.card?.accessOffers ?? node.card?.access ?? []).filter((item) => kindOf(item.id) === 'opportunity');
      const ways = accessOffers.map((item) => item.id);
      const notes = Object.fromEntries(accessOffers.filter((item) => item.eligibility).map((item) => [item.id, unescapeQuotes(item.eligibility)]));
      group('ways-in', 'Ways in', [], {lead: ways, ...(Object.keys(notes).length ? {notes} : {})});
      group('ideas', 'Ideas behind it', ideasOf.get(id) ?? []);
      group('learn-more', 'Read next', pageLinks.filter((other) => kindOf(other) === 'guide'), {lead: curatedOf('guide', 'category', 'topic')});
      group('related-offers', 'Offers its guide links to', [], {lead: (node.card?.opportunities ?? []).filter((other) => !ways.includes(other))});
      group('people', 'People who cover it', (node.card?.people ?? []).filter((other) => personLinksTo(peopleById.get(other.slice(7)), node, docSource)));
      if (!groups.some((g) => g.type === 'courses')) group('courses', `Learning for ${label}`, shared((peer) => [...(nodes[peer].card?.learning ?? []), ...(coursesAbout.get(peer) ?? [])]).filter((other) => ['resource', 'tutorial', 'guide'].includes(kindOf(other)) && !isResearch(other)), {fill: true});
      if (!groups.some((g) => g.type === 'ideas')) group('ideas', `Ideas behind ${label}`, shared((peer) => ideasOf.get(peer) ?? []), {fill: true});
      if (maker?.id) {
        const others = fromMaker(maker.id, (other) => other !== id && other !== firstId && !groups.some((g) => g.items.includes(other)));
        if (others.length) groups.push({type: 'from-maker', title: `From ${maker.name}`, items: others.slice(0, MAX_PER_GROUP), ...(others.length > MAX_PER_GROUP ? {total: others.length} : {})});
      }
      group('related-tools', 'Related tools', pageTools.filter((other) => !(maker?.id && orgOfRow.get(rowIdOf(other)) === maker.id)));
      if (node.topic && has(`topic:${node.topic}`)) group('part-of', 'Part of', order([routeId(line), `topic:${node.topic}`]));
      fill(groups, {id, firstId, maker, sameShelf, shelfLabel: shelfOf.get(row?.shelf)?.label, nodes, rank, has, orgMembers: maker?.id ? membersOf(maker.id) : []});
    } else if (id.startsWith('entry:') && kind === 'resource') {
      if (maker?.id) group('made-by', 'Made by', [maker.id]);
      const about = (source?.aboutRows ?? []).map((target) => `entry:${target.id}`);
      // Named for what the item is: a course, a tool's documentation, a study.
      const teaches = source?.scope === 'course' ? 'Course for' : row?.shelf === 'official-docs' ? 'Documentation for' : isResearch(id) ? 'Research on' : 'Learning for';
      group('teaches', teaches, order(about));
      const line = lineOfRow.get(row?.id);
      const onLine = order((line?.rowIds ?? []).map((rid) => `entry:${rid}`)).filter((other) => kindOf(other) === 'resource');
      group('similar', source?.scope === 'course' ? 'Similar courses' : 'Similar learning', onLine.filter((other) => sameSubject(row, other)));
      if (countItems(groups) < MIN_RELATED && lineLabel(line)) group('same-list', `Also on “${lineLabel(line)}”`, onLine);
      group('ideas', 'Ideas behind it', ideasOf.get(id) ?? []);
      if (node.topic && has(`topic:${node.topic}`)) group('part-of', 'Part of', order([routeId(line), `topic:${node.topic}`]));
      const sameShelf = model.rows.filter((other) => other.shelf === row?.shelf).map((other) => `entry:${other.id}`);
      fill(groups, {id, firstId, maker, sameShelf, shelfLabel: shelfOf.get(row?.shelf)?.label, nodes, rank, has, orgMembers: maker?.id ? membersOf(maker.id) : []});
    } else if (id.startsWith('entry:') && kind === 'opportunity') {
      if (maker?.id) group('made-by', 'Made by', [maker.id]);
      group('gives-access', 'Gives access to', order(accessFor.get(id) ?? []));
      const line = lineOfRow.get(row?.id);
      const onLine = order((line?.rowIds ?? []).map((rid) => `entry:${rid}`)).filter((other) => kindOf(other) === 'opportunity');
      group('similar', 'Similar opportunities', onLine.filter((other) => sameSubject(row, other)));
      if (countItems(groups) < MIN_RELATED && lineLabel(line)) group('same-list', `Also on “${lineLabel(line)}”`, onLine);
      if (node.topic && has(`topic:${node.topic}`)) group('part-of', 'Part of', order([routeId(line), `topic:${node.topic}`]));
      const sameShelf = model.rows.filter((other) => other.shelf === row?.shelf).map((other) => `entry:${other.id}`);
      fill(groups, {id, firstId, maker, sameShelf, shelfLabel: shelfOf.get(row?.shelf)?.label, nodes, rank, has, orgMembers: maker?.id ? membersOf(maker.id) : []});
    } else if (id.startsWith('organization:')) {
      const allMembers = (orgById.get(id)?.members ?? []).map((member) => `entry:${member}`);
      const members = allMembers.filter(has);
      const start = orgById.get(id)?.start ? `entry:${orgById.get(id).start}` : null;
      const pillarOf = (member) => rowOf.get(member.slice(6))?.pillar;
      const lead = (ids) => (start && ids.includes(start) ? [start, ...ids.filter((other) => other !== start)] : ids);
      // The count is every reviewed member, as /made-by lists them, including
      // dated offers Explore does not name yet.
      for (const [type, title, keep] of [
        ['tools', 'Tools', (member) => pillarOf(member) === 'tools'],
        ['learn', 'Learn', (member) => pillarOf(member) === 'resources' && !isResearch(member)],
        ['research', 'Research', (member) => pillarOf(member) === 'resources' && isResearch(member)],
        ['ways-in', 'Ways in', (member) => pillarOf(member) === 'opportunities'],
      ]) {
        const ids = lead(rank(members.filter(keep)));
        const total = allMembers.filter(keep).length;
        if (ids.length) groups.push({type, title, items: ids.slice(0, MAX_PER_GROUP), ...(total > Math.min(ids.length, MAX_PER_GROUP) ? {total} : {})});
      }
    } else if (id.startsWith('term:')) {
      const linked = termLinks.get(id) ?? [];
      group('related-ideas', 'Related ideas', linked.filter((other) => kindOf(other) === 'concept'), {lead: curatedOf('concept')});
      // Tools that use the idea: tools whose own pages link it, the glossary
      // linking them, the owner's related words, and tools authored as used
      // with it (Claude Code and Codex with Git).
      group('used-by', 'Tools that use it', order([...(toolsUsingIdea.get(id) ?? []), ...linked.filter((other) => kindOf(other) === 'tool'), ...(usedWith.get(id) ?? []).filter((other) => kindOf(other) === 'tool')]), {lead: curatedOf('tool')});
      // The page named for the word first ("Vibe coding: what it is…").
      const learnLinks = linked.filter((other) => ['resource', 'tutorial', 'guide'].includes(kindOf(other)));
      const named = learnLinks.filter((other) => (nodes[other].title ?? nodes[other].label).toLowerCase().includes(node.label.toLowerCase()));
      group('learn-more', 'Learn more', learnLinks, {lead: [...named, ...curatedOf('resource', 'tutorial', 'guide', 'category', 'topic')]});
      group('used-in', 'Where it comes up', (pagesLinking.get(id) ?? []).filter((other) => ['tutorial', 'guide'].includes(kindOf(other))));
      // An area claims a term only when the term names the area; otherwise the
      // area is inferred from rows that mention it, so it is only related.
      const topic = node.topic && has(`topic:${node.topic}`) ? `topic:${node.topic}` : null;
      if (topic && model.topics[node.topic]?.areaTerm === id.slice(5)) group('part-of', 'Part of', [topic]);
      else if (topic) group('related-areas', 'Related areas', [topic]);
      if (countItems(groups) < MIN_RELATED && node.topic && has(`topic:${node.topic}`)) {
        // Other ideas from the same area, nearest in the glossary first.
        const at = glossaryOrder.indexOf(id);
        const distance = (other) => Math.abs(glossaryOrder.indexOf(other) - at);
        const peers = Object.values(nodes).filter((other) => other.kind === 'concept' && other.topic === node.topic && other.id !== id && !groups.some((g) => g.items.includes(other.id))).map((other) => other.id);
        const items = peers.sort((a, b) => distance(a) - distance(b) || (a < b ? -1 : 1)).slice(0, MAX_PER_GROUP);
        if (items.length) groups.push({type: 'same-area', title: `Other ideas in ${nodes[`topic:${node.topic}`].label}`, items, fill: true});
      }
      if (countItems(groups) < MIN_RELATED) {
        // The glossary's own order is authored: its neighbours are the
        // nearest relation a term without links has.
        const at = glossaryOrder.indexOf(id);
        const near = at === -1 ? [] : [1, 2, 3].flatMap((step) => [glossaryOrder[at - step], glossaryOrder[at + step]]);
        const items = near.filter((other) => has(other) && !groups.some((g) => g.items.includes(other)));
        if (items.length) groups.push({type: 'same-group', title: 'Nearby in the glossary', items, fill: true});
      }
    } else if (id.startsWith('topic:')) {
      const children = membersOf(id);
      group('start', 'Start here', order([...(node.card?.first?.id ? [node.card.first.id] : []), ...(node.card?.learning ?? []).slice(0, 3)]));
      group('tools', 'Tools', children.filter((other) => kindOf(other) === 'tool'));
      group('learn', 'Learn', order([...children, ...(node.card?.learning ?? [])]).filter((other) => ['resource', 'tutorial'].includes(kindOf(other))));
      group('ways-in', 'Ways in', order([...children, ...(node.card?.opportunities ?? []), ...(node.card?.access ?? []).map((item) => item.id)]).filter((other) => kindOf(other) === 'opportunity'));
      const topic = model.topics[id.slice(6)];
      const routeIdeas = topic?.route ? linksIn(topic.route) : [];
      group('ideas', 'Key ideas', routeIdeas, {lead: [topic?.areaTerm ? `term:${topic.areaTerm}` : null].filter(Boolean)});
      group('people', 'People to follow', node.card?.people ?? []);
      group('related-areas', 'Related areas', node.related.filter((other) => kindOf(other) === 'topic'));
    } else if (['category', 'pillar'].includes(kind)) {
      const children = membersOf(id);
      if (id.startsWith('pillar:')) {
        group('start', 'Start here', children.filter((other) => other.startsWith('doc:')));
        group('in-group', 'Groups', children.filter((other) => !other.startsWith('doc:')));
      } else {
        // The real size of the list on its page, which can be longer than
        // the items the cloud names.
        const listed = id.startsWith('route:') ? (lineById.get(id.slice(6))?.rowIds ?? []).filter((rid) => rowOf.get(rid)?.live).length
          : id.startsWith('shelf:') ? model.rows.filter((other) => other.shelf === id.slice(6) && other.live).length : 0;
        group('in-group', 'In this group', children);
        const inGroup = groups.find((g) => g.type === 'in-group');
        if (inGroup && listed > inGroup.items.length) inGroup.total = Math.max(inGroup.total ?? 0, listed);
        group('part-of', 'Part of', node.related.filter((other) => kindOf(other) === 'category' && !children.includes(other)));
      }
      group('related-areas', 'Related areas', node.related.filter((other) => kindOf(other) === 'topic'));
    } else if (id.startsWith('person:')) {
      const person = peopleById.get(id.slice(7));
      group('their-work', 'Their work', (person?.works ?? []).map((work) => `entry:${work}`));
      group('named-in', 'Named in', namedIn.get(id) ?? []);
      group('related-areas', 'Topics they cover', (person?.topics ?? []).map((topic) => `topic:${topic}`));
    } else if (id.startsWith('doc:')) {
      // In the order the page itself links them: the author's order, not the
      // cloud's (generic help pages used to outrank a page's specific links).
      const linked = order([...linkedIds(node.href), ...(node.related ?? []), ...(node.children ?? [])]);
      const inPage = (...kinds) => linked.filter((other) => kinds.includes(kindOf(other)));
      group('uses', node.kind === 'tutorial' ? 'Tools it uses' : 'Tools it covers', [], {lead: [...curatedOf('tool'), ...inPage('tool')]});
      group('learn-more', 'Read next', [], {lead: inPage('resource', 'guide', 'tutorial')});
      group('ways-in', 'Ways in', [], {lead: inPage('opportunity')});
      group('ideas', 'Ideas behind it', [], {lead: uniq([...inPage('concept'), ...(ideasOf.get(id) ?? [])])});
      group('people', 'People it names', [], {lead: inPage('person')});
      group('lists', 'Lists it points to', [], {lead: inPage('category')});
      // Part of: the pages above it in the site's own folders, then its
      // pillar unless a folder already carries the pillar's name.
      const ancestors = [];
      for (let path = baseHref(node.href).replace(/\/[^/]+$/, ''); path.split('/').length > 2; path = path.replace(/\/[^/]+$/, '')) ancestors.push(idForBase.get(path));
      const pillar = node.href.startsWith('/docs/tools') ? 'pillar:tools' : node.href.startsWith('/docs/learn') ? 'pillar:resources' : node.href.startsWith('/docs/opportunities') ? 'pillar:opportunities' : null;
      const ancestorLabels = new Set(ancestors.filter(has).map((other) => nodes[other].label));
      group('part-of', 'Part of', [], {lead: order([...ancestors, pillar && !ancestorLabels.has(nodes[pillar]?.label) ? pillar : null])});
      // The areas of the rows it links: related, not a place in the site.
      group('related-areas', 'Related areas', linked.filter((other) => kindOf(other) === 'topic'));
      if (countItems(groups) < MIN_RELATED) {
        // Pages in the same folder are one authored section of the site.
        const folder = baseHref(node.href).replace(/\/[^/]+$/, '');
        const siblings = Object.values(nodes).filter((other) => other.id.startsWith('doc:') && other.id !== id && baseHref(other.href).replace(/\/[^/]+$/, '') === folder).map((other) => other.id);
        const items = rank(siblings).filter((other) => other !== firstId && !groups.some((g) => g.items.includes(other))).slice(0, MAX_PER_GROUP);
        if (items.length) groups.push({type: 'same-group', title: `Other pages in ${pageTitle.get(folder) ?? 'this section'}`, items, fill: true});
      }
    } else if (id.startsWith('access:')) {
      const tools = node.related.filter((other) => kindOf(other) === 'tool');
      // Its own line is the first step ("Open ChatGPT from a supported
      // country."); say first what the section is.
      if (tools[0]) what = `How to get ${nodes[tools[0]].label} free or for less. ${what}`;
      group('gives-access', 'Gives access to', tools);
      group('ways-in', 'Other ways in', node.related.filter((other) => kindOf(other) === 'opportunity'));
      const toolMaker = tools.map((tool) => orgOfRow.get(tool.slice(6))).find((org) => has(org));
      // A tool's own free and affordable access is offered by the tool's
      // maker, at the tool's official site.
      const toolRow = rowOf.get(rowIdOf(tools[0] ?? '') ?? '');
      if (toolRow) {
        maker = makerOfRow(toolRow, sourceOf.get(toolRow.id));
        official = sourceOf.get(toolRow.id)?.officialUrl ?? sourceOf.get(toolRow.id)?.primarySourceUrl ?? null;
      }
      if (maker?.id) group('made-by', 'Made by', [maker.id]);
      // The access section belongs where its tool does.
      const toolNode = nodes[tools[0]];
      if (toolNode) group('part-of', 'Part of', order([routeId(lineOfRow.get(tools[0].slice(6))), toolNode.topic ? `topic:${toolNode.topic}` : null]));
      if (countItems(groups) < MIN_RELATED && toolMaker) {
        const items = rank(membersOf(toolMaker)).filter((other) => !groups.some((g) => g.items.includes(other)) && other !== id).slice(0, MAX_PER_GROUP);
        if (items.length) groups.push({type: 'from-maker', title: `From ${nodes[toolMaker].label}`, items, fill: true});
      }
    }

    // Every word the owner related to this one, and every word that names this
    // one as related, appears, typed by what it is and where it sits: a
    // related word is an authored relation, and dropping it would lose it.
    // Related is not similar: a tool on another shelf is From its maker or a
    // Related tool; an offer on an idea's panel is where to try it, not a way in.
    const sameMakerAs = (other) => maker?.id && orgOfRow.get(rowIdOf(other) ?? '') === maker.id;
    for (const other of uniq([...curated, ...(curatedBack.get(id) ?? [])])) {
      if (other === firstId || other === id || !has(other) || groups.some((g) => g.items.includes(other))) continue;
      const otherKind = kindOf(other);
      const type = otherKind === 'organization' ? 'made-by-related'
        : otherKind === 'concept' ? (kind === 'concept' ? 'related-ideas' : 'ideas')
        : otherKind === 'opportunity' ? (kind === 'concept' ? 'try-it' : 'ways-in')
        : otherKind === 'tool' ? (kind === 'tool' ? (rowOf.get(rowIdOf(other) ?? '')?.shelf === row?.shelf ? 'similar' : sameMakerAs(other) ? 'from-maker' : 'related-tools')
          : kind === 'concept' ? 'used-by' : groups.some((g) => g.type === 'tools') ? 'tools' : 'uses')
        : otherKind === 'topic' && kind !== 'tool' ? 'related-areas'
        : 'learn-more';
      const title = {'made-by-related': 'Makers', ideas: 'Ideas behind it', 'related-ideas': 'Related ideas', 'try-it': 'Where to try it', 'ways-in': 'Ways in', tools: 'Tools', similar: 'Similar tools', 'from-maker': `From ${maker?.name}`, 'related-tools': 'Related tools', 'used-by': 'Tools that use it', uses: 'Tools for this', 'related-areas': 'Related areas', 'learn-more': kind === 'concept' ? 'Learn more' : 'Read next'}[type];
      const existing = groups.find((g) => g.type === type);
      if (existing) {
        // An authored word displaces the last item that was not authored.
        if (existing.items.length >= MAX_PER_GROUP) {
          const drop = [...existing.items].reverse().find((item) => !curated.includes(item));
          if (drop) existing.items.splice(existing.items.lastIndexOf(drop), 1);
        }
        if (existing.items.length < MAX_PER_GROUP) existing.items.unshift(other);
      } else groups.push({type, title, items: [other]});
    }
    // An area's heading activity (a section of a page, explore-discovery.js)
    // is not a word: it travels as its own link, title and facts.
    const first = kind === 'tutorial' ? null
      : node.card?.first?.id ? (has(node.card.first.id) ? node.card.first : borrowedFirst && has(borrowedFirst.id) ? borrowedFirst : null)
      : node.card?.first?.href ? node.card.first
      : borrowedFirst && has(borrowedFirst.id) ? borrowedFirst : null;
    details[id] = {
      what: isPlaceholder(what) ? '' : what,
      ...(maker ? {maker} : {}),
      ...(official ? {official, officialLabel: publisherOf(official)} : {}),
      ...(node.costNote ? {costNote: unescapeQuotes(node.costNote)} : {}),
      ...(first ? {first} : {}),
      groups,
      page: pageFor(node, {orgById, pageTitle, official}),
    };
  }
  // Last resort for a node still under the minimum: nodes of the same kind
  // in the same authored grouping, labelled as such. Access sections compare
  // with other access sections on the same shelf; people with people who
  // cover the same area.
  const KIND_PLURAL = {tool: 'tools', resource: 'learning', opportunity: 'opportunities', concept: 'ideas', person: 'people', guide: 'guides', tutorial: 'tutorials'};
  for (const [id, detail] of Object.entries(details)) {
    // Related items are the sections' items; the first activity is shown too,
    // so no fill repeats it.
    const shown = new Set([id, detail.first?.id, ...detail.groups.flatMap((g) => g.items)].filter(Boolean));
    if (countItems(detail.groups) >= MIN_RELATED) continue;
    const node = nodes[id];
    let peers = [];
    let title = '';
    if (id.startsWith('access:')) {
      const tool = node.related.find((other) => kindOf(other) === 'tool');
      const shelf = rowOf.get(tool?.slice(6))?.shelf;
      peers = Object.values(nodes).filter((other) => other.id.startsWith('access:') && other.id !== id && rowOf.get(other.related.find((r) => kindOf(r) === 'tool')?.slice(6))?.shelf === shelf).map((other) => other.id);
      title = `Other free and affordable access on ${shelfOf.get(shelf)?.label ?? 'this shelf'}`;
      if (countItems(detail.groups) + peers.filter((other) => !shown.has(other)).length < MIN_RELATED) {
        // A single-tool shelf: the tool's own similar tools are the comparison.
        const toolGroups = details[tool]?.groups ?? [];
        const similar = [...(toolGroups.find((g) => g.type === 'similar')?.items ?? []), ...toolGroups.filter((g) => g.type === 'same-group').flatMap((g) => g.items)];
        const items = uniq(similar).filter((other) => !shown.has(other) && kindOf(other) === 'tool').slice(0, MAX_PER_GROUP);
        if (items.length) { detail.groups.push({type: 'similar', title: `Similar to ${nodes[tool].label}`, items}); items.forEach((other) => shown.add(other)); }
      }
    } else if (id.startsWith('doc:') && !node.topic) {
      const section = baseHref(node.href).split('/').slice(0, 3).join('/');
      peers = Object.values(nodes).filter((other) => other.id.startsWith('doc:') && other.id !== id && baseHref(other.href).startsWith(`${section}/`)).map((other) => other.id);
      title = `More guides in ${pageTitle.get(section) ?? 'this section'}`;
    } else if (node.topic && has(`topic:${node.topic}`)) {
      peers = Object.values(nodes).filter((other) => other.kind === node.kind && other.topic === node.topic && other.id !== id).map((other) => other.id);
      title = `More ${KIND_PLURAL[node.kind] ?? 'like this'} in ${nodes[`topic:${node.topic}`].label}`;
    }
    const items = rank(peers).filter((other) => !shown.has(other)).slice(0, MAX_PER_GROUP);
    if (items.length) detail.groups.push({type: 'same-group', title, items, fill: true});
  }
  // The next ring: words two steps away, most often reached first.
  for (const [id, detail] of Object.entries(details)) {
    const near = new Set([id, detail.first?.id, ...detail.groups.flatMap((g) => g.items)].filter(Boolean));
    const counts = new Map();
    const best = new Map();
    const research = isResearch(id);
    for (const neighbour of near) {
      if (neighbour === id || (!research && isResearch(neighbour))) continue;
      for (const g of details[neighbour]?.groups ?? []) {
        g.items.forEach((far, at) => {
          if (near.has(far) || (!research && isResearch(far))) return;
          counts.set(far, (counts.get(far) ?? 0) + 1);
          best.set(far, Math.min(best.get(far) ?? Infinity, at));
        });
      }
    }
    // Most often reached first; then the one its neighbours list earliest.
    detail.ring = [...counts].sort((a, b) => b[1] - a[1] || best.get(a[0]) - best.get(b[0]) || (a[0] < b[0] ? -1 : 1)).slice(0, RING).map(([far]) => far);
  }
  // Every kind of connection says how it relates on the page's lanes.
  const missing = uncaptioned(details);
  if (missing.length) throw new Error(`explore-connections: no caption in plugins/lib/explore-relations.js for ${missing.join(', ')}`);
  return {details};
}

const countItems = (groups) => new Set(groups.flatMap((g) => g.items)).size;
// Authored access notes quote with \" in their source.
const unescapeQuotes = (text) => String(text ?? '').replace(/\\"/g, '"');

/** When a node's own relations are thin, fill from its maker and its group. */
function fill(groups, {id, firstId = null, maker, sameShelf, shelfLabel, nodes, rank, orgMembers}) {
  if (countItems(groups) >= MIN_RELATED) return;
  const shown = new Set([id, firstId, ...groups.flatMap((g) => g.items)]);
  if (maker?.id && orgMembers.length) {
    const items = rank(orgMembers).filter((other) => !shown.has(other)).slice(0, MAX_PER_GROUP);
    if (items.length) {
      groups.push({type: 'from-maker', title: `From ${maker.name}`, items, fill: true});
      items.forEach((item) => shown.add(item));
    }
  }
  if (countItems(groups) >= MIN_RELATED) return;
  const peers = rank(sameShelf).filter((other) => !shown.has(other) && nodes[other]).slice(0, MAX_PER_GROUP);
  if (peers.length) groups.push({type: 'same-group', title: `Other ${lowerFirst(shelfLabel ?? 'items in this group')}`, items: peers, fill: true});
}

function shelfSentence(node, shelf, nodes) {
  const members = (node.children ?? []).filter((id) => nodes[id]?.id?.startsWith('entry:')).map((id) => nodes[id].label);
  if (!members.length) return node.description;
  const names = members.slice(0, 3).join(', ');
  return `${shelf?.label ?? node.label}, such as ${names}${members.length > 3 ? ', and more' : ''}.`;
}

function personLink(person) {
  if (!person?.links) return null;
  return person.links.site ?? person.links.blog ?? Object.values(person.links)[0] ?? null;
}

/** A person belongs on a tool's card only when the tool's own page links them. */
function personLinksTo(person, node, docSource) {
  if (!person) return false;
  return String(docSource(baseHref(node.href)) ?? '').includes(`/people#person-${person.id}`);
}

function pageFor(node, {orgById, pageTitle, official}) {
  const href = node.href ?? '';
  const base = baseHref(href);
  const title = (pageTitle.get(base) ?? '').replace(/: overview$/, '');
  if (node.id.startsWith('organization:')) {
    const entity = orgById.get(node.id);
    if (entity?.hubPage === false && official) return {href: official, label: `Visit ${node.label}'s official site`, external: true};
    return {href, label: `Everything from ${node.label} on its organization page`};
  }
  if (node.id.startsWith('term:')) return {href, label: 'Read the glossary entry'};
  if (node.id.startsWith('topic:')) return {href, label: `Open the ${node.label} area guide`};
  if (node.id.startsWith('person:')) return {href, label: `Open ${node.label} in People to follow`};
  if (node.id.startsWith('pillar:') || node.id.startsWith('group:')) return {href, label: `Open ${node.label} on the Landscape`};
  if (node.id.startsWith('shelf:') || node.id.startsWith('route:')) return {href, label: title ? `See the list on ${title}` : 'See the full list'};
  if (node.id.startsWith('access:')) return {href, label: 'Read the free and affordable access section'};
  if (node.id.startsWith('entry:')) {
    if (!href.includes('#')) return {href, label: node.kind === 'tool' && href.startsWith('/docs/tools/') ? `Open the ${node.title ?? node.label} guide` : `Open the ${node.title ?? node.label} page`};
    return {href, label: title ? `See ${node.label} in the ${title} list` : `See ${node.label} in its list`};
  }
  return {href, label: `Open “${node.title ?? title ?? node.label}”`};
}

module.exports = {connectDiscovery, MAX_PER_GROUP, MIN_RELATED};
