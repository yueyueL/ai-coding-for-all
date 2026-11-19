// RELATIONSHIPS: one authored edge each, every other direction derived here,
// once, in Node.
//
// Three edges are authored, each on the side somebody edits anyway: `works` on
// a person in data/people.json (rows they author, host or lead), `about` on a
// resources row (the tools it is specifically about) and `replacedBy` on a
// retired row or a data/retired-ids.json entry. Their reverses — "By <person>"
// on the row, "Learn it:" and "Evidence:" on the tool, "On the Hub:" on the
// person — are computed here and never typed, so a renamed or removed row
// cannot leave a stale mention on the other side. There is no graph library
// and no second store: the arrays are small and capped, and
// plugins/materials-index.js stamps them onto the SAME item objects the
// /landscape module, the shelf modules and the learning projection all read,
// so the three surfaces cannot disagree about an edge.
//
// WHY A MODULE OF ITS OWN. Until 2026-09-18 this was ~270 lines inline in the
// plugin's contentLoaded, and nothing ran it on inputs where it had anything
// to do: the committed people file declared no `works` and the registry
// forwarded nothing, so every gate downstream passed with nothing to check.
// Moving `if (!isLive(...)) continue` below the inbound loop — which makes a
// tool card say "all 7 on the learning map" over a /learning page listing 6 —
// or dropping the uniqueness guard on a homepage match, left every test green.
// Here it is a pure function of its inputs, and scripts/test-relationships.mjs
// drives every rule with a fixture and a control on each side of it.
//
// Unresolvable ids are dropped, silently. That is deliberate: the validators
// (validate-people.mjs, validate-landscape.mjs) are where a dangling edge is an
// error with a fix in the message, and a build plugin that threw on one would
// take the whole site down over a typo.
//
// CommonJS so the build plugins can require it; ESM scripts load it with
// createRequire. Pure: it reads nothing from disk. resolveLinkTarget only does
// path arithmetic against the docsDir it is handed.
//
// ONE RULE, TWO READERS. The maintainer tools (`npm run landscape:find`'s
// card, `npm run doctor -- --relationships`) answer the same questions — who
// makes this row, what is it about, which guides link it — and until
// 2026-09-18 they answered them with a second implementation in
// scripts/lib/relationship-health.mjs. The two had already drifted: the tools
// still credited google-ai-studio-build with a mention the site had stopped
// showing (rule (c) below). So the derivations are exported here UNCAPPED —
// deriveAuthoredEdges, resolveDocPageLinks, rankInboundPages — and both
// deriveRelationships (which caps them for a card, through cardMentions) and
// relationship-health (which lists them in full for a maintainer) call them.
// scripts/test-relationships.mjs checks, on the real repository, that the
// tools' inputs and the plugin's give the same pairs.

const {isLive, isTombstone} = require('./row-state');
const {canonicalRowId, createRowHref, compareRowNames} = require('./row-href');
const {resolveLinkTarget} = require('./entity-gather');
const {accountIdentity} = require('./url-identity');

// How many of each list a card shows. The rest is a count ("+N more", "all N")
// so a popular row cannot grow a card without bound.
const BY_SHOWN = 4;
const ABOUT_SHOWN = 3;
const MENTIONS_SHOWN = 3;

/**
 * Every live row once, keyed by its canonical id, with what the derivations
 * need: the PROJECTED item (lifecycle, landmark, routeStart and scope as the
 * pages see them — a hub row's lifecycle is its page's access_status) and the
 * RAW source record (`about` and `replacedBy` are authored there and are not
 * projected onto the item).
 */
function indexRows(landscape, rawLandscape) {
  const rawRowById = new Map();
  for (const category of rawLandscape?.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (isTombstone(item)) continue;
        rawRowById.set(canonicalRowId(item), item);
      }
    }
  }
  const rowsById = new Map();
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        const raw = rawRowById.get(item.id) ?? null;
        rowsById.set(item.id, {
          kind: item.external ? 'map-only' : 'hub',
          id: item.id,
          name: item.name,
          permalink: item.external ? null : raw?.permalink ?? null,
          shelfKey: sub.key,
          shelfLabel: sub.label,
          categoryKey: category.key,
          item,
          raw,
        });
      }
    }
  }
  return rowsById;
}

/**
 * {oldId: liveId} for one namespace of data/retired-ids.json. The pages consult
 * it ONLY in their hash handlers, after the id they were given matched
 * nothing: #landscape-entry-<old> then opens the successor instead of a page
 * that silently ignores the link. A chain (a -> b, b retired -> c) is followed
 * to its live end; a chain that ends nowhere, or loops, is left out; and an id
 * that is itself live is never forwarded, so a live row can never be shadowed
 * by a stale registry entry.
 */
function forwardMap(registry, exists) {
  const out = {};
  for (const oldId of Object.keys(registry ?? {}).sort()) {
    // `seen` is what makes a cycle (a -> b -> a) terminate instead of hanging
    // the build; scripts/test-relationships.mjs runs one under a timeout.
    const seen = new Set([oldId]);
    let next = registry[oldId]?.replacedBy ?? null;
    while (next && !exists(next) && !seen.has(next)) {
      seen.add(next);
      next = registry[next]?.replacedBy ?? null;
    }
    if (next && exists(next) && !exists(oldId)) out[oldId] = next;
  }
  return out;
}

const normaliseName = (value) => value.trim().replace(/\s+/g, ' ').toLowerCase();
const only = (ids) => (ids && ids.length === 1 ? ids[0] : null);
const byCodeUnits = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * A docs page's title as a relationship line names it.
 *
 * Section pages are titled "<Section>: overview" so the sidebar and the
 * browser tab can tell the overview apart from the pages under it. In a
 * sentence that suffix is noise, and next to the label's own colon it was
 * worse: on 2026-09-18 every MCP card that the section page linked read
 * "Mentioned in: MCP servers & registries: overview". Only a trailing
 * ": overview", in any case, is dropped; "An overview of X", or a colon
 * elsewhere in the title, is the author's wording and stays. A title that is
 * nothing but the suffix is kept whole rather than printed as an empty link.
 */
function pageLabel(title) {
  const label = String(title ?? '').replace(/\s*:\s*overview\s*$/i, '');
  return label.trim() ? label : String(title ?? '');
}

/**
 * The three AUTHORED edges and their reverses, in full — nothing capped, only
 * ids. deriveRelationships turns these into what a card shows; the maintainer
 * tools read them as they are.
 *
 * @param rowsById  from indexRows.
 * @param people  data/people.json `people`.
 * @returns {
 *   replacedBy: Map<rowId, rowId>        a live row's `replacedBy`, resolved;
 *   aboutRows: Map<rowId, rowId[]>       a resource's `about`, forward;
 *   about: Map<toolId, {learn, evidence}> the reverse, LIVE resources only,
 *                                         each side a rowId[] in display order;
 *   byRow: Map<rowId, {id, name}[]>      people.works reversed, name order;
 *   worksByPerson: Map<personId, rowId[]> people.works resolved, in the
 *                                         person's own order, people in name
 *                                         order.
 * }
 */
function deriveAuthoredEdges(rowsById, people) {
  // `replacedBy` on a lifecycle-retired row. The successor must be another row
  // still on the map: itself, an unknown id and a tombstone are not one.
  const replacedBy = new Map();
  for (const row of rowsById.values()) {
    const target = row.raw?.replacedBy ? rowsById.get(row.raw.replacedBy) : null;
    if (target && target !== row) replacedBy.set(row.id, target.id);
  }

  // `about`: a resource names the tools it is specifically about. Forward,
  // every resource that declares it, withdrawn or not. Reverse, only LIVE
  // resources (row-state.js): the link a tool card ends in is /learning,
  // which does not list a withdrawn course, and a number that disagrees with
  // the page it opens is worse than none. A study on the research shelf is
  // `evidence`; anything else is `learn`.
  const aboutRows = new Map();
  const inbound = new Map();
  for (const row of rowsById.values()) {
    if (row.categoryKey !== 'resources') continue;
    const targets = [...new Set(row.raw?.about ?? [])]
      .map((id) => rowsById.get(id))
      .filter((target) => target && target !== row && target.categoryKey === 'tools');
    if (targets.length === 0) continue;
    aboutRows.set(row.id, targets.map((target) => target.id));
    if (!isLive(row.item)) continue;
    const side = row.shelfKey === 'research-benchmarks' ? 'evidence' : 'learn';
    for (const target of targets) {
      const slot = inbound.get(target.id) ?? {learn: [], evidence: []};
      slot[side].push(row);
      inbound.set(target.id, slot);
    }
  }
  // Which show first: a Featured row, then a shelf's own named start,
  // then a whole course over a single lesson, then the name. Every key is an
  // authored or derived fact about the resource, none is a score, and the
  // last one is the engine-independent name order the pages use.
  const inboundOrder = (a, b) =>
    Number(Boolean(b.item.landmark)) - Number(Boolean(a.item.landmark)) ||
    Number(Boolean(b.item.routeStart)) - Number(Boolean(a.item.routeStart)) ||
    Number(b.item.scope === 'course') - Number(a.item.scope === 'course') ||
    compareRowNames(a.name, b.name);
  const about = new Map();
  for (const [id, slot] of inbound) {
    about.set(id, {
      learn: [...slot.learn].sort(inboundOrder).map((row) => row.id),
      evidence: [...slot.evidence].sort(inboundOrder).map((row) => row.id),
    });
  }

  // `works`: rows a person authors, hosts or leads. Deduplicated, and only ids
  // that name a live row; people in the pages' name order, each person's rows
  // in their OWN order (scripts/validate-build.mjs pairs each appendix link
  // with the id it came from by position).
  const byRow = new Map();
  const worksByPerson = new Map();
  for (const person of [...(people ?? [])].sort((a, b) => compareRowNames(a.name, b.name))) {
    const rows = [...new Set(person.works ?? [])]
      .map((id) => rowsById.get(id))
      .filter(Boolean);
    if (rows.length === 0) continue;
    worksByPerson.set(person.id, rows.map((row) => row.id));
    for (const row of rows) {
      const list = byRow.get(row.id) ?? [];
      list.push({id: person.id, name: person.name});
      byRow.set(row.id, list);
    }
  }

  return {replacedBy, aboutRows, about, byRow, worksByPerson};
}

/**
 * What an authored link says about rows, read once for every caller:
 *
 *   entryId  the id in a #landscape-entry-<id> or #shelf-entry-<id> fragment
 *            on any link, percent-decoded; null when it does not decode;
 *            undefined when the link has no such fragment;
 *   entryKind  which of the two it was, 'landscape' or 'shelf'; undefined
 *            when the link has no such fragment. The two behave differently
 *            — a shelf anchor is scoped to the page that mounts the shelf —
 *            so a caller that reports on them has to tell them apart without
 *            parsing the fragment a second time;
 *   map      for a /landscape link, {query, params}: its ?q= ('' when
 *            absent) and the name of every parameter it sets; null for any
 *            other link.
 *
 * resolveDocPageLinks reads links through this, and so does the doctor's
 * map-link heuristic (entityLikeQueryLinks in
 * scripts/lib/relationship-health.mjs), so the two cannot read one link two
 * ways.
 */
function readRowLink(target) {
  const hashAt = target.indexOf('#');
  const entry = (hashAt >= 0 ? target.slice(hashAt + 1) : '').match(/^(landscape|shelf)-entry-(.+)$/);
  let entryId;
  let entryKind;
  if (entry) {
    entryKind = entry[1];
    try {
      entryId = decodeURIComponent(entry[2]);
    } catch {
      entryId = null;
    }
  }
  const beforeHash = hashAt >= 0 ? target.slice(0, hashAt) : target;
  const mapQuery = beforeHash.match(/^(?:pathname:\/\/)?\/landscape\/?\?(.*)$/);
  if (!mapQuery) return {entryId, entryKind, map: null};
  const params = new URLSearchParams(mapQuery[1]);
  return {entryId, entryKind, map: {query: params.get('q') ?? '', params: [...params.keys()]}};
}

/**
 * Which docs page an authored link points AT, by the same resolution
 * resolveDocPageLinks uses for a link to a hub page: the permalink for an
 * internal link, and null for anything else (external, mailto, a bare
 * fragment — that one means the page the link is written on).
 *
 * Exported so a maintainer tool can ask where a `<page>#shelf-entry-<id>`
 * link lands without resolving docs links a second way.
 */
function linkDestination({fromFile, target, docsDir}) {
  const resolved = resolveLinkTarget(fromFile, target, docsDir);
  return resolved.kind === 'internal' ? resolved.permalink : null;
}

/**
 * The link an author writes to ONE row on /landscape (CONTRIBUTING.md, "Add
 * a tool"): a query the reader can read, and the fragment the `fragment`
 * rule credits. Parentheses are percent-encoded because entity-gather's link
 * reader ends a markdown destination at the first ')', fragment and all.
 */
function authoredEntryHref(query, id) {
  const encoded = encodeURIComponent(query).replace(/\(/g, '%28').replace(/\)/g, '%29');
  return `/landscape?q=${encoded}#landscape-entry-${encodeURIComponent(id)}`;
}

/**
 * Which rows each docs page LINKS, by the rules "Mentioned in:" counts:
 *
 *   fragment  a #landscape-entry-<id> or #shelf-entry-<id> fragment — the
 *             author named the row. A fragment naming no live row credits
 *             nobody (and is not re-read by the rules below);
 *   query     /landscape?q=<name> whose query IS one row's name, and only one;
 *   homepage  an external link to exactly one row's own primary URL — the
 *             same account, not the same host (accountIdentity, not
 *             identityOf);
 *   page      a link to a hub row's own page.
 *
 * Rule (c), `homepage`, indexes HUB rows' primary sources beside map-only
 * homepages. It used to count map-only homepages alone, so a URL that is the
 * homepage of both a hub row and a map-only row looked unique and was
 * credited to the map-only one: https://aistudio.google.com is the source of
 * the hub page google-ai-studio AND the homepage of google-ai-studio-build,
 * and the hub page's own "[Google AI Studio](https://aistudio.google.com/)"
 * made the Build card claim a mention that was a link to a different
 * product. A URL shared with a hub row is now ambiguous and credits nobody; a
 * URL that is ONLY a hub row's source resolves to that row, which can never
 * be "mentioned" (it has its own page) but does count toward how list-like
 * the linking page is, exactly like a link to the hub page itself.
 *
 * The rule names are part of the contract: `npm run landscape:find --refs`
 * treats a `homepage` link as one that survives the row's removal and the
 * other three as links that break.
 *
 * @returns [{permalink, title, mounts: Set<shelfKey>, links: Map<rowId,
 *   [{rule, target}]>}] — one per page, in docPages order; `links` keeps the
 *   trimmed raw target of every link that resolved, so a caller can point at
 *   the line. `links.size` is how many distinct rows the page links.
 */
function resolveDocPageLinks({rowsById, docPages, docsDir}) {
  const idsByName = new Map();
  const idsByIdentity = new Map();
  const hubIdByPermalink = new Map();
  for (const row of rowsById.values()) {
    const nameKey = normaliseName(row.name);
    idsByName.set(nameKey, [...(idsByName.get(nameKey) ?? []), row.id]);
    if (row.kind === 'hub') hubIdByPermalink.set(row.permalink, row.id);
    const ownUrl = row.kind === 'hub' ? row.item.primarySourceUrl : row.item.officialUrl;
    if (ownUrl) {
      const identity = accountIdentity(ownUrl);
      idsByIdentity.set(identity, [...(idsByIdentity.get(identity) ?? []), row.id]);
    }
  }
  const rowForLink = (target, file) => {
    const link = readRowLink(target);
    if (link.entryId !== undefined) {
      return link.entryId !== null && rowsById.has(link.entryId) ? {id: link.entryId, rule: 'fragment'} : null;
    }
    if (link.map) {
      const id = link.map.query ? only(idsByName.get(normaliseName(link.map.query))) : null;
      return id ? {id, rule: 'query'} : null;
    }
    if (/^https?:\/\//i.test(target)) {
      const id = only(idsByIdentity.get(accountIdentity(target)));
      return id ? {id, rule: 'homepage'} : null;
    }
    // A link to a hub row's own page is not a mention (the row HAS a page) but
    // it is a row this page links, so it counts toward how list-like the page
    // is.
    const resolved = resolveLinkTarget(file, target, docsDir);
    const id = resolved.kind === 'internal' ? hubIdByPermalink.get(resolved.permalink) : null;
    return id ? {id, rule: 'page'} : null;
  };
  return (docPages ?? []).map((page) => {
    const links = new Map();
    for (const rawTarget of page.links ?? []) {
      const target = rawTarget.trim();
      const hit = rowForLink(target, page.file);
      if (hit) links.set(hit.id, [...(links.get(hit.id) ?? []), {rule: hit.rule, target}]);
    }
    return {permalink: page.permalink, title: page.title, mounts: new Set(page.mounts ?? []), links};
  });
}

/**
 * row id -> every docs page that links it, most specific first, uncapped.
 *
 * A page that MOUNTS the row's shelf lists every row on it and mentions none
 * of them, so it is left out; so is a hub row's own page (it links its own
 * source and fragment — that is the row, not a mention of it). The pages that
 * link fewest rows lead, because a guide that links three things says more
 * about each than a list of forty; then the permalink, compared as code
 * units, so the order is total. `rows` is that specificity: every distinct
 * row the page links, the page's own row included.
 *
 * "Mentioned in:" is this list for a MAP-ONLY row, capped (cardMentions). A
 * hub row is never "mentioned" — it has its own guide (`onSite`) — but the
 * maintainer tools list who links it, so it is derived here for every row.
 * `title` is already the label a line prints (pageLabel), so the card and
 * the tools name a page the same way.
 *
 * @returns Map<rowId, [{permalink, title, rows}]>, only rows with a page.
 */
function rankInboundPages(rowsById, pageLinks) {
  const inbound = new Map();
  for (const page of pageLinks) {
    for (const id of page.links.keys()) {
      const row = rowsById.get(id);
      if (page.mounts.has(row.shelfKey)) continue;
      if (row.kind === 'hub' && row.permalink === page.permalink) continue;
      const list = inbound.get(id) ?? [];
      list.push({permalink: page.permalink, title: pageLabel(page.title), rows: page.links.size});
      inbound.set(id, list);
    }
  }
  for (const list of inbound.values()) {
    list.sort((a, b) => a.rows - b.rows || byCodeUnits(a.permalink, b.permalink));
  }
  return inbound;
}

/**
 * What a map-only row's "Mentioned in:" line shows, from its ranked inbound
 * pages (rankInboundPages) and the hrefs its own "About:" line already prints.
 *
 * A page the card links under "About:" is not repeated under "Mentioned in:".
 * When a guide to a tool links a resource that is about that tool — the
 * Claude Code page linking a Claude Code course — both lines are true, and
 * both used to render: "About: Claude Code" and "Mentioned in: Claude Code",
 * one href twice on one card (eight rows on 2026-09-18). "About:" is the
 * stronger statement (authored on the row, not inferred from a link), so it
 * keeps the page. The drop happens BEFORE the cap, so a fourth page moves up
 * rather than the line shrinking to two.
 *
 * A card rule, not a fact about the docs: the uncapped list the maintainer
 * tools read (`npm run landscape:find`'s "docs pages linking it") still
 * lists the page, because it does link the row, and removing the row would
 * still break that link.
 *
 * @param pages  [{permalink, title, ...}] in rankInboundPages order.
 * @param aboutHrefs  Set of the hrefs on the row's `aboutRows`.
 * @returns [{permalink, title}], at most MENTIONS_SHOWN; empty when nothing
 *   is left.
 */
function cardMentions(pages, aboutHrefs) {
  const listed = (pages ?? []).filter((page) => !aboutHrefs.has(page.permalink));
  // A parent index next to its own child page says nothing the child does not
  // (measured 2026-09-23: 16 such pairs, e.g. 'Disability · Eligibility
  // routes', where the index itself says its entries 'are also listed on the
  // disability page'). Keep the more specific page, in the parent's rank: left
  // at its own rank, a child below the cap vanished along with its parent.
  const descendantOf = (page) =>
    listed.find(
      (other) => other !== page && other.permalink.startsWith(`${page.permalink}/`),
    );
  const kept = [];
  for (const page of listed) {
    let pick = page;
    for (let child = descendantOf(pick); child; child = descendantOf(pick)) pick = child;
    if (!kept.includes(pick)) kept.push(pick);
  }
  return kept
    .slice(0, MENTIONS_SHOWN)
    .map(({permalink, title}) => ({permalink, title}));
}

/**
 * @param input.landscape  the PROJECTED landscape, tombstones already dropped
 *   and `routeStart` already stamped: {categories: [{key, subcategories: [{key,
 *   items: [item]}]}]}, where item.id is the canonical id and item.external
 *   marks a map-only row.
 * @param input.rawLandscape  data/landscape.json as authored.
 * @param input.people  data/people.json `people`.
 * @param input.registry  data/retired-ids.json, or {} when absent.
 * @param input.docPages  [{permalink, title, file, mounts, links}] — every
 *   docs page, the shelf keys it renders whole (`mounts`), and the raw targets
 *   of its authored links (`links`, from entity-gather's extractMarkdownLinks).
 * @param input.docsDir  the absolute docs directory, for relative links.
 * @param input.sectionPageForShelf  {shelfKey: permalink}.
 * @returns {rowFields, peopleWorks, retiredAliases}
 *   rowFields: Map<rowId, fields> — only rows with something to say, fields in
 *   {replacedBy, aboutRows, learn, evidence, aboutCount, by, byMore,
 *   mentionedIn}, each absent rather than empty.
 *   peopleWorks: {personId: [{id, name, href, kind, pick?, own?}]} for people declaring `works`.
 *   retiredAliases: {landscape: {oldId: liveId}, people: {oldId: liveId},
 *   shelves: {'<pillar>/<old>': '<pillar>/<live>'}}.
 */
function deriveRelationships({
  landscape,
  rawLandscape,
  people,
  registry,
  docPages,
  docsDir,
  sectionPageForShelf,
}) {
  const rowsById = indexRows(landscape, rawLandscape);
  const rowHref = createRowHref(rowsById, sectionPageForShelf);
  const rowLink = (row) => ({name: row.name, href: rowHref(row.id)});
  const linkTo = (id) => rowLink(rowsById.get(id));
  const rowFields = new Map();
  const fieldsFor = (id) => {
    if (!rowFields.has(id)) rowFields.set(id, {});
    return rowFields.get(id);
  };
  const edges = deriveAuthoredEdges(rowsById, people);

  // "Replaced by <name>", rendered inside the lifecycle line, so the reader
  // who found the withdrawn thing is one click from what took its place.
  for (const [id, target] of edges.replacedBy) fieldsFor(id).replacedBy = linkTo(target);

  // `about`. Forward, the resource carries `aboutRows` (id, for the
  // /learning?about= filter, plus name and href). Reverse, the tool carries
  // the first three resources as `learn` — or `evidence`, for a study on the
  // research shelf — and `aboutCount` when there are more than it shows,
  // which is what the "all N" link to /learning?about=<id> counts. A
  // withdrawn resource keeps its own forward `aboutRows` (it is still drawn
  // on the map with its lifecycle line, and what it was about is still true
  // of it) but counts toward no tool's reverse; see deriveAuthoredEdges.
  for (const [id, targets] of edges.aboutRows) {
    fieldsFor(id).aboutRows = targets.map((target) => ({id: target, ...linkTo(target)}));
  }
  for (const [id, sides] of edges.about) {
    const fields = fieldsFor(id);
    let shown = 0;
    for (const side of ['learn', 'evidence']) {
      if (sides[side].length === 0) continue;
      fields[side] = sides[side].slice(0, ABOUT_SHOWN).map(linkTo);
      shown += fields[side].length;
    }
    const total = sides.learn.length + sides.evidence.length;
    if (total > shown) fields.aboutCount = total;
  }

  // `works`. Reverse, the row carries `by` — at most four names, with
  // `byMore` saying how many did not fit. Forward, the person's resolved rows
  // go out as their own small module for /people and the /people/evidence/
  // appendix, so neither has to import the catalogue to print one line.
  //
  // A row that IS one of the person's own platform links (their blog, their
  // channel) is marked `own`: on the /people card its chip repeats the
  // platform chip beside it and opens a card whose "By" line links straight
  // back, so the card hides it. Two kinds are never `own`, because the chip
  // carries what the platform chip does not: a hub row, which has this
  // site's own guide (Aider, 3Blue1Brown), and a match on the generic `site`
  // link, whose chip reads only "Own site" and so never names the work
  // (Crawl4AI, a book). Every row stays in this list: the no-JS appendix
  // lists every `works` row, in order, and validate-build pairs each appendix
  // link with its id by position.
  const peopleWorks = {};
  const personLinks = new Map(
    (people ?? []).map((person) => [
      person.id,
      new Map(
        Object.entries(person.links ?? {})
          .filter(([, url]) => url)
          .map(([platform, url]) => [accountIdentity(url), platform]),
      ),
    ]),
  );
  const rowUrls = (id) => {
    const item = rowsById.get(id)?.item ?? {};
    return [item.officialUrl, item.primarySourceUrl].filter(Boolean).map(accountIdentity);
  };
  for (const [personId, ids] of edges.worksByPerson) {
    const links = personLinks.get(personId) ?? new Map();
    peopleWorks[personId] = ids.map((id) => {
      const own =
        rowsById.get(id)?.item?.external === true &&
        rowUrls(id).some((url) => {
          const platform = links.get(url);
          return platform !== undefined && platform !== 'site';
        });
      // `kind` is the shelf the row sits on, so the card can say what a chip
      // opens ("Guides & cookbooks · llms.txt") rather than a bare name; and
      // `pick` marks a row the site recommends, which the card never hides as
      // `own` (a recommended thing is worth its chip even beside the link).
      const row = rowsById.get(id);
      const entry = {id, ...linkTo(id)};
      if (row?.shelfLabel) entry.kind = row.shelfLabel;
      if (row?.item?.landmark) entry.pick = true;
      if (own) entry.own = true;
      return entry;
    });
  }
  for (const [id, byPeople] of edges.byRow) {
    const fields = fieldsFor(id);
    fields.by = byPeople.slice(0, BY_SHOWN);
    if (byPeople.length > BY_SHOWN) fields.byMore = byPeople.length - BY_SHOWN;
  }

  // `covers` (2026-10-22): the tools a person's recorded work is about, as
  // scripts/validate-people.mjs gates them. Forward only, for /people's open
  // card ("Tools they cover") and its ?tool= view: {personId: [{id, name,
  // href}]}, in the person's own order, for the people who declare any. An id
  // with no live row names nothing and is left out, as with `works`.
  const peopleCovers = {};
  for (const person of people ?? []) {
    const ids = (person.covers ?? []).filter((id) => rowsById.has(id));
    if (ids.length > 0) peopleCovers[person.id] = ids.map((id) => ({id, ...linkTo(id)}));
  }

  // "Mentioned in:" — where a guide on this site links to a directory row.
  // `onSite` keeps meaning ONE thing, this row's own guide, and stays empty on
  // map-only rows: a name match is not proof a page is about a row. A LINK is,
  // so only authored links count (resolveDocPageLinks), ranked by how few
  // rows the linking page links (rankInboundPages), less any page the row's
  // own "About:" line already links (cardMentions).
  const inbound = rankInboundPages(
    rowsById,
    resolveDocPageLinks({rowsById, docPages, docsDir}),
  );
  for (const [id, pages] of inbound) {
    if (rowsById.get(id).kind !== 'map-only') continue;
    const aboutHrefs = new Set((edges.aboutRows.get(id) ?? []).map(rowHref));
    const shown = cardMentions(pages, aboutHrefs);
    if (shown.length > 0) fieldsFor(id).mentionedIn = shown;
  }

  // Old bookmarks, per namespace. People ids are a separate namespace from row
  // ids (six people share an id with a row), so each resolves against its own.
  //
  // Shelves are the third, keyed '<pillar>/<key>' on both sides, because a
  // shelf key is a public address too: /learning?kind=<key>,
  // /landscape#<pillar>-<key> and #shelf-group-<key>-<group>. The pages derive
  // the bare-key form they need (shelfAliases.ts); this stays the one place
  // the chain is followed and the live-key guard applied.
  const personIds = new Set((people ?? []).map((person) => person.id));
  const liveShelves = new Set(
    (landscape.categories ?? []).flatMap((category) =>
      (category.subcategories ?? []).map((sub) => `${category.key}/${sub.key}`),
    ),
  );
  const retiredAliases = {
    landscape: forwardMap(registry?.landscape, (id) => rowsById.has(id)),
    people: forwardMap(registry?.people, (id) => personIds.has(id)),
    shelves: forwardMap(registry?.shelves, (key) => liveShelves.has(key)),
  };
  // A genuine removal need not invent a successor product. Keep a readable
  // destination for old entry bookmarks even when there is nothing to forward
  // to; the directory can explain the recorded scope decision.
  retiredAliases.removed = Object.fromEntries(
    Object.entries(registry?.landscape ?? {})
      .filter(([id, entry]) => !rowsById.has(id) && !retiredAliases.landscape[id] && typeof entry.reason === 'string')
      .map(([id, entry]) => [id, {name: entry.name ?? id, reason: entry.reason}]),
  );

  return {rowFields, peopleWorks, peopleCovers, retiredAliases};
}

module.exports = {
  deriveRelationships,
  // The uncapped derivations, for scripts/lib/relationship-health.mjs.
  indexRows,
  deriveAuthoredEdges,
  resolveDocPageLinks,
  rankInboundPages,
  // How an authored link names a row, for the doctor's map-link heuristic.
  readRowLink,
  authoredEntryHref,
  linkDestination,
  // The two display rules, so a test can hold the site to them.
  cardMentions,
  pageLabel,
  forwardMap,
  BY_SHOWN,
  ABOUT_SHOWN,
  MENTIONS_SHOWN,
};
