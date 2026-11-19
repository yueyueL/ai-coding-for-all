// How the Hub's records point at each other — measured, never decided.
//
// PURE FUNCTIONS ONLY. Nothing in this file reads the disk, the clock or the
// network: every function takes the records it reasons about and returns plain
// data. The callers (scripts/doctor.mjs, scripts/find-landscape.mjs) do the
// reading. That split is the point, not tidiness: scripts/test-doctor.mjs feeds
// these functions hand-built fixtures with a defect planted in them and asserts
// the defect is reported — and feeds the neighbouring healthy shape and asserts
// it is NOT. A relationship detector that has only ever seen the real data
// cannot tell "no findings" from "not looking".
//
// Vocabulary, fixed by the connections design (2026-09-18):
//
//   canonical row id   map-only `id`; for a kind:"hub" row the last segment of
//                      its permalink — what #landscape-entry-<id>, intents
//                      `starts` and the logo files already use.
//   tombstone          status "retired": kept for the audit ledger, rendered
//                      nowhere, never a relationship target.
//   retired            lifecycle "retired" (hub: access_status retired): still
//                      rendered, but no longer something to start on.
//   person ids         a SEPARATE namespace. Six people share an id with a row;
//                      anything that puts both in one list says `person:<id>`.
//
// Every edge here is either AUTHORED once on the side that is hand-edited
// anyway (people.works, a resource's `about`, `replacedBy`) or DERIVED from
// authored docs links. Nothing is inferred from names in prose: catalogue
// names include ordinary words (Anything, ReadMe, Void, Marker), and the
// mention index measured 178 prose "hits" for ReadMe alone.

import {createRequire} from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
// One definition of "the same place" for a URL. See that file for why the
// query string is part of an account's identity.
const {accountIdentity} = require('../../plugins/lib/url-identity.js');
// The same authored-link reader the /made-by entity pages use, so a link that
// counts there counts here. It skips code fences, inline code, MDX comments
// and image links.
const {extractMarkdownLinks} = require('../../plugins/lib/entity-gather.js');
// The row identity the build uses, so a hub row here has the id its
// #landscape-entry-<id> anchor has there.
const rowHref = require('../../plugins/lib/row-href.js');
// THE RELATIONSHIP RULES THEMSELVES — who makes a row, what a resource is
// about, what replaced what, which docs pages link a row — are the build's,
// imported, not restated. Until 2026-09-18 this file carried its own copy of
// every one, and the copy had already drifted: it credited
// google-ai-studio-build with a "mention" that was the google-ai-studio hub
// page linking its own product, which the site had stopped showing. A
// maintainer checking a card against the site would have been told the site
// was wrong. What stays here is the part the build does not need: turning the
// source files into the inputs the build hands those rules
// (relationshipInputs), and the health lists and coverage matrix below.
// scripts/test-relationships.mjs checks, on the real repository, that these
// inputs give the same pairs as the plugin's.
const relationships = require('../../plugins/lib/relationships.js');

// The build resolves a relative docs link with path arithmetic against the
// docs directory it is handed (entity-gather's resolveLinkTarget), never the
// disk. A virtual root keeps these functions independent of where the repo
// lives.
const VIRTUAL_DOCS_ROOT = path.join(path.sep, '__hub_docs__');

/** Codepoint order. Never localeCompare: this output is diffed between
 * machines, and a collation-dependent order makes a report "change" when
 * nothing did. */
export function compareText(left, right) {
  const a = String(left);
  const b = String(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A hub row's permalink slug, a map-only row's `id`: plugins/lib/row-href.js,
 * the definition the build keys every relationship on. */
export function canonicalRowId(item) {
  if (!item || typeof item !== 'object') return null;
  return rowHref.canonicalRowId(item);
}

/** "Anthropic  Academy" and "anthropic academy" name the same row — for
 * landscape:find's SEARCH, which also folds compatibility forms (NFKC). The
 * `/landscape?q=` mention rule does not use this: it is the build's
 * (plugins/lib/relationships.js), so the card names the pages the site does. */
export function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Docs pages
// ---------------------------------------------------------------------------

/** The small scalar / inline-list front-matter subset this repo writes (the
 * same reader freshness-report.mjs and plugins/materials-index.js use). */
export function readFrontmatter(source) {
  const match = String(source).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const result = {};
  if (!match) return result;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.+?)\s*$/);
    if (!kv) continue;
    let value = kv[2];
    if (value.startsWith('[') && value.endsWith(']')) {
      const inner = value.slice(1, -1).trim();
      result[kv[1]] =
        inner === ''
          ? []
          : inner
              .split(',')
              .map((item) => item.trim().replace(/^["']|["']$/g, ''))
              .filter(Boolean);
      continue;
    }
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[kv[1]] = value;
  }
  return result;
}

/** docs/tools/editors/index.md -> /docs/tools/editors, as Docusaurus routes it. */
export function permalinkForDocRel(rel) {
  const withinDocs = String(rel).replace(/^docs\//, '').replace(/\.mdx?$/, '');
  if (withinDocs === 'index') return '/docs';
  return `/docs/${withinDocs.replace(/\/index$/, '')}`;
}

/**
 * files: [{rel: 'docs/…/x.md', source}] -> pages with their front matter and
 * permalink. `rel` is repo-relative with forward slashes.
 */
export function buildPages(files) {
  return files
    .map(({rel, source}) => {
      const fm = readFrontmatter(source);
      const withinDocs = rel.replace(/^docs\//, '');
      return {
        rel,
        permalink: permalinkForDocRel(rel),
        // A missing OR empty title falls back to the file name, as
        // plugins/materials-index.js does: a page's title is what "Mentioned
        // in:" prints, and the two must print the same one.
        title:
          typeof fm.title === 'string' && fm.title
            ? fm.title
            : path.posix.basename(rel).replace(/\.mdx?$/, ''),
        fm,
        tags: Array.isArray(fm.tags) ? fm.tags : [],
        section: withinDocs.split('/')[0],
        isIndex: /(^|\/)index\.mdx?$/.test(rel),
        source,
      };
    })
    .sort((a, b) => compareText(a.rel, b.rel));
}

/**
 * Which shelves a page RENDERS, resolved through its import bindings — the
 * rule plugins/materials-index.js uses to pick a shelf's section page. A page
 * that imports a shelf only to count it does not mount it (that mistake once
 * produced 219 broken anchors), and a page that seeds a topic is a worse
 * landing place than one that shows the whole shelf.
 */
export function shelvesMountedBy(source) {
  const shelfForBinding = new Map();
  for (const match of String(source).matchAll(
    /import\s+([A-Za-z_$][\w$]*)\s+from\s+['"][^'"]*shelf-([a-z0-9-]+)\.json['"]/g,
  )) {
    shelfForBinding.set(match[1], match[2]);
  }
  const rendered = new Set();
  const seeded = new Set();
  for (const element of String(source).matchAll(/<ShelfLandscape\b[\s\S]*?\/>/g)) {
    const seedsTopic = /\binitialTopic\s*=/.test(element[0]);
    for (const [binding, shelfKey] of shelfForBinding) {
      if (new RegExp(`\\b${binding}\\b`).test(element[0])) {
        rendered.add(shelfKey);
        if (seedsTopic) seeded.add(shelfKey);
      }
    }
  }
  return {rendered, seeded};
}

/** shelf key -> the page a deep link for that shelf lands on. */
export function sectionPagesFor(pages) {
  const home = new Map();
  const rank = new Map();
  for (const page of pages) {
    const {rendered, seeded} = shelvesMountedBy(page.source);
    const depth = page.permalink.split('/').filter(Boolean).length;
    for (const shelfKey of rendered) {
      const isSeeded = seeded.has(shelfKey);
      const held = rank.get(shelfKey);
      const better =
        !held ||
        (held.seeded && !isSeeded) ||
        (held.seeded === isSeeded && depth < held.depth) ||
        (held.seeded === isSeeded && depth === held.depth && compareText(page.permalink, home.get(shelfKey)) < 0);
      if (better) {
        home.set(shelfKey, page.permalink);
        rank.set(shelfKey, {seeded: isSeeded, depth});
      }
    }
  }
  return home;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/**
 * Flatten the landscape into rows the rest of this file reasons about. A hub
 * row takes its name and destination from its own page, because that is what
 * the card shows: 277 hub rows carry no `name` in data at all, and a search
 * that ignores the page title reports Claude Code as absent.
 */
export function buildRows(landscape, {pagesByPermalink = new Map()} = {}) {
  const rows = [];
  for (const category of landscape?.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      const starts = new Map();
      for (const group of shelf.intents?.groups ?? []) {
        for (const id of group.starts ?? []) {
          const list = starts.get(id) ?? [];
          list.push(group.key ?? group.question ?? '');
          starts.set(id, list);
        }
      }
      for (const item of shelf.items ?? []) {
        const id = canonicalRowId(item);
        if (!id) continue;
        const page = item.kind === 'hub' ? pagesByPermalink.get(item.permalink) ?? null : null;
        const tombstone = item.status === 'retired';
        const retired =
          item.lifecycle === 'retired' || (page ? page.fm.access_status === 'retired' : false);
        rows.push({
          id,
          kind: item.kind,
          pillar: category.key,
          shelf: shelf.key,
          shelfLabel: shelf.label ?? shelf.key,
          placement: `${category.key}/${shelf.key}`,
          shelfFile: `data/landscape-source/${category.key}/${shelf.key}.json`,
          name: item.kind === 'hub' ? page?.title ?? null : item.name ?? null,
          homepage: item.kind === 'hub' ? page?.fm.source ?? null : item.homepage ?? null,
          permalink: item.permalink ?? null,
          page,
          state: tombstone ? 'tombstone' : retired ? 'retired' : 'live',
          starts: starts.get(id) ?? [],
          item,
        });
      }
    }
  }
  return rows;
}

/** data/retired-ids.json -> two id maps. Absent file, absent maps. */
export function registryMaps(doc) {
  const read = (block) =>
    new Map(
      Object.entries(block && typeof block === 'object' && !Array.isArray(block) ? block : {})
        .filter(([, value]) => value && typeof value === 'object')
        .sort(([a], [b]) => compareText(a, b)),
    );
  return {landscape: read(doc?.landscape), people: read(doc?.people)};
}

// ---------------------------------------------------------------------------
// The build's relationship rules, fed from the source files
// ---------------------------------------------------------------------------

/**
 * rows (buildRows) and pages (buildPages) in the shape
 * plugins/materials-index.js hands plugins/lib/relationships.js:
 *
 *   landscape     the PROJECTED rows: tombstones dropped, a hub row named by
 *                 its page title and identified by its page's `source:`, its
 *                 lifecycle its page's access_status — projected only when
 *                 the page also has access_region, exactly as the plugin
 *                 builds `entry.access` — and `routeStart` set where a shelf's
 *                 intents name the row as a start;
 *   rawLandscape  the rows as authored (`about` and `replacedBy` live there);
 *   docPages      every docs page with the shelves it renders whole and the
 *                 raw targets of its authored links;
 *   docsDir       a virtual docs root the page files sit under.
 *
 * Everything the relationship rules read passes through here, so this is
 * the only place the tools can disagree with the site — which is why
 * scripts/test-relationships.mjs compares its output with the plugin's real
 * inputs, field by field, before it compares any pairs.
 */
export function relationshipInputs({rows, pages = []}) {
  const categories = [];
  const rawCategories = [];
  const shelfFor = new Map();
  for (const row of rows) {
    let shelf = shelfFor.get(row.placement);
    if (!shelf) {
      let category = categories.find((entry) => entry.key === row.pillar);
      let rawCategory = rawCategories.find((entry) => entry.key === row.pillar);
      if (!category) {
        category = {key: row.pillar, subcategories: []};
        rawCategory = {key: row.pillar, subcategories: []};
        categories.push(category);
        rawCategories.push(rawCategory);
      }
      shelf = {projected: {key: row.shelf, items: []}, raw: {key: row.shelf, items: []}};
      category.subcategories.push(shelf.projected);
      rawCategory.subcategories.push(shelf.raw);
      shelfFor.set(row.placement, shelf);
    }
    shelf.raw.items.push(row.item);
    if (row.state === 'tombstone') continue;
    const hub = row.kind === 'hub';
    const fm = row.page?.fm ?? {};
    shelf.projected.items.push({
      id: row.id,
      // A hub row whose page is missing has no name; the plugin would have
      // refused to build. An empty name matches no ?q= (an empty query is no
      // query), so the report still runs on a tree the build would reject.
      name: row.name ?? '',
      external: !hub,
      ...(hub
        ? {primarySourceUrl: fm.source || null}
        : {officialUrl: row.item.homepage}),
      lifecycle: hub ? (fm.access_region ? fm.access_status || null : null) : row.item.lifecycle || null,
      landmark: row.item.landmark || null,
      scope: row.item.scope || null,
      ...(row.starts.length > 0 ? {routeStart: true} : {}),
    });
  }
  return {
    landscape: {categories},
    rawLandscape: {categories: rawCategories},
    docPages: pages.map((page) => ({
      permalink: page.permalink,
      title: page.title,
      file: path.join(VIRTUAL_DOCS_ROOT, ...page.rel.replace(/^docs\//, '').split('/')),
      mounts: shelvesMountedBy(page.source).rendered,
      links: extractMarkdownLinks(page.source).map((link) => String(link.target ?? '')),
    })),
    docsDir: VIRTUAL_DOCS_ROOT,
  };
}

/** The build's row index over relationshipInputs. */
function indexRowsOf(inputs) {
  return relationships.indexRows(inputs.landscape, inputs.rawLandscape);
}

/**
 * Resolve every authored link on every page to the rows it points at, by the
 * build's rules (plugins/lib/relationships.js, resolveDocPageLinks):
 *
 *   fragment  #landscape-entry-<id> or #shelf-entry-<id>;
 *   query     /landscape?q=<query> whose query is exactly ONE row's name;
 *   homepage  an external link to exactly one row's own primary URL — a
 *             map-only homepage or a hub page's `source:`; a URL two rows
 *             share credits neither;
 *   page      an internal link to a hub row's own page.
 *
 * Returns rowsByPage (permalink -> Set of row ids), linkedFrom (row id ->
 * Set of permalinks) and linkTargets (row id -> permalink -> [{rule, target}],
 * the raw link text and which rule above resolved it). A page never counts as
 * linking its own row in these three. `inbound` is the build's ranking of the
 * same links (rankInboundPages), which deriveMentions reads.
 *
 * linkTargets exists for the removal preflight (find-landscape --refs). A
 * relative link to a hub page (`[Kiro](tools/editors/kiro.md)`) or a
 * `/landscape?q=<Name>` link carries neither the row id nor the permalink, so
 * no fixed-string grep finds it, and removing the row breaks it all the same.
 * The preflight needs the raw text to point at the line.
 */
export function resolveDocLinks({rows, pages}) {
  const inputs = relationshipInputs({rows, pages});
  const rowsById = indexRowsOf(inputs);
  const pageLinks = relationships.resolveDocPageLinks({
    rowsById,
    docPages: inputs.docPages,
    docsDir: inputs.docsDir,
  });
  const ownRow = new Map(
    [...rowsById.values()].filter((row) => row.kind === 'hub').map((row) => [row.permalink, row.id]),
  );

  const rowsByPage = new Map();
  const linkedFrom = new Map();
  const linkTargets = new Map();
  for (const page of pageLinks) {
    // A page is not a mention of itself.
    const ids = new Set([...page.links.keys()].filter((id) => id !== ownRow.get(page.permalink)));
    rowsByPage.set(page.permalink, ids);
    for (const id of ids) {
      const set = linkedFrom.get(id) ?? new Set();
      set.add(page.permalink);
      linkedFrom.set(id, set);
      const targets = linkTargets.get(id) ?? new Map();
      targets.set(page.permalink, page.links.get(id));
      linkTargets.set(id, targets);
    }
  }
  // The links the two mention rules DROP, and why. A page that mounts the
  // row's shelf lists every row on it and mentions none of them, and a hub
  // row's own page links itself — so a correct link from the section page and
  // no link at all both leave "docs pages linking it: 0" on the card. That is
  // the worst possible feedback for the one relationship a maintainer authors
  // by hand (the Add recipe's step 3), so find-landscape prints this beside
  // the count. Keyed row id -> [{permalink, reason}].
  const excluded = new Map();
  for (const page of pageLinks) {
    for (const id of page.links.keys()) {
      const row = rowsById.get(id);
      const reason = page.mounts.has(row.shelfKey)
        ? "mounts this row's shelf"
        : row.kind === 'hub' && row.permalink === page.permalink
          ? "is this row's own page"
          : null;
      if (!reason) continue;
      excluded.set(id, [...(excluded.get(id) ?? []), {permalink: page.permalink, reason}]);
    }
  }

  return {
    rowsByPage,
    linkedFrom,
    linkTargets,
    excluded,
    inbound: relationships.rankInboundPages(rowsById, pageLinks),
  };
}

/**
 * row id -> [{permalink, title}] of the docs pages that link it, most
 * specific first — the build's rankInboundPages, uncapped (callers cap for
 * display). For a map-only row this IS its "Mentioned in:" list, of which a
 * card shows the first three; for a hub row, which is never "mentioned", it
 * is who links its guide. A page that mounts the row's shelf is left out, and
 * so is a hub row's own page.
 */
export function deriveMentions({rows, pages, links = null}) {
  const inbound = links?.inbound ?? resolveDocLinks({rows, pages}).inbound;
  return new Map(
    [...inbound].map(([id, list]) => [id, list.map(({permalink, title}) => ({permalink, title}))]),
  );
}

// ---------------------------------------------------------------------------
// Authored edges
// ---------------------------------------------------------------------------

/**
 * The authored edges and their derived reverses, uncapped — the build's
 * deriveAuthoredEdges and forwardMap, read as ids:
 *
 *   by         row id -> [person id]       from people[].works, name order
 *   aboutOut   row id -> [tool row id]     from a resource's `about`
 *   aboutIn    tool id -> [{id, relation}]  relation 'learn' | 'evidence';
 *                                           LIVE resources only (what
 *                                           /learning?about= lists), learn
 *                                           then evidence, each in card order
 *   replacedBy row id -> row id            a live row's `replacedBy`, and an
 *                                           old id in the registry forwarded
 *                                           to its live end (chains followed,
 *                                           cycles and live ids never)
 *
 * A tombstone's successor comes from the registry only: the validator
 * rejects `replacedBy` on a tombstone row, and the build never reads one.
 *
 * Unresolvable targets are dropped here, not reported: the validators own
 * foreign-key errors, and a health report that re-reported them would be the
 * gate saying the same thing twice.
 */
export function deriveEdges({rows, people = [], registry = null}) {
  const rowsById = indexRowsOf(relationshipInputs({rows}));
  const shared = relationships.deriveAuthoredEdges(rowsById, people);
  const by = new Map([...shared.byRow].map(([id, list]) => [id, list.map((person) => person.id)]));
  const aboutOut = new Map([...shared.aboutRows].map(([id, targets]) => [id, [...targets]]));
  const aboutIn = new Map(
    [...shared.about].map(([id, sides]) => [
      id,
      [
        ...sides.learn.map((source) => ({id: source, relation: 'learn'})),
        ...sides.evidence.map((source) => ({id: source, relation: 'evidence'})),
      ],
    ]),
  );
  const replacedBy = new Map(shared.replacedBy);
  const landscapeRegistry =
    registry?.landscape instanceof Map ? Object.fromEntries(registry.landscape) : registry?.landscape ?? {};
  for (const [oldId, liveId] of Object.entries(
    relationships.forwardMap(landscapeRegistry, (id) => rowsById.has(id)),
  )) {
    replacedBy.set(oldId, liveId);
  }
  return {by, aboutOut, aboutIn, replacedBy};
}

// ---------------------------------------------------------------------------
// Relationship health: the standing worklists
//
// None of these ever reaches zero, and none of them should. Each lists places
// where an edge COULD be authored; most candidates are rightly left alone (a
// person linking a conference they spoke at does not make it theirs). They
// exist so the few real gaps are findable, not so the number goes down.
// ---------------------------------------------------------------------------

/** The URLs a person asserts as their own. */
function personUrls(person) {
  return [
    ...Object.values(person?.links ?? {}),
    ...(person?.evidence ?? []).map((entry) => entry?.url),
  ].filter((url) => typeof url === 'string' && url.length > 0);
}

/**
 * People who link a catalogue row's own homepage (or a hub row's source) but
 * do not list it in `works`. Exact accountIdentity only — the same account or
 * page, never "same host": sharing github.com with a project is not authoring
 * it, and that looser rule is exactly how employer products end up bylined.
 *
 * Each pair carries `refused`: the data/refused-works.json entry when
 * somebody has already read it and said no, null when nobody has. The
 * refusals are passed IN — this module reads no disk — and doctor loads them
 * in loadHubModel.
 */
export function peopleLinkingRowsWithoutWorks({rows, people = [], refusedWorks = []}) {
  const byHomepage = new Map();
  for (const row of rows) {
    if (row.state === 'tombstone' || !row.homepage) continue;
    const key = accountIdentity(row.homepage);
    byHomepage.set(key, [...(byHomepage.get(key) ?? []), row]);
  }
  const out = [];
  for (const person of people) {
    const declared = new Set(Array.isArray(person?.works) ? person.works : []);
    const seen = new Set();
    for (const url of personUrls(person)) {
      for (const row of byHomepage.get(accountIdentity(url)) ?? []) {
        if (declared.has(row.id) || seen.has(row.id)) continue;
        seen.add(row.id);
        out.push({
          person: person.id,
          personName: person.name,
          row: row.id,
          rowName: row.name,
          url,
          refused:
            refusedWorks.find((entry) => entry.person === person.id && entry.row === row.id) ?? null,
        });
      }
    }
  }
  return out.sort((a, b) => compareText(a.person, b.person) || compareText(a.row, b.row));
}

/**
 * Landmark tools a reader cannot learn from inside the Hub: no guide page of
 * our own, no resource declaring it is about the tool, and no documentation
 * link on the row. A landmark is where we tell a newcomer to start; one with
 * no learning path is a recommendation that ends at a product homepage.
 */
export function landmarkToolsWithoutLearnPath({rows, edges}) {
  return rows
    .filter(
      (row) =>
        row.pillar === 'tools' &&
        row.state === 'live' &&
        typeof row.item.landmark === 'string' &&
        row.kind !== 'hub' &&
        !(edges.aboutIn.get(row.id)?.length > 0) &&
        !row.item.links?.documentation,
    )
    .map((row) => ({id: row.id, name: row.name, shelfFile: row.shelfFile}))
    .sort((a, b) => compareText(a.id, b.id));
}

/**
 * A Resources-pillar guide page that links a Tools-pillar row, where nothing
 * points back: the resource declares no `about` for it and, when the tool has
 * a page of its own, that page does not link the guide. Most such pairs are a
 * passing mention and should stay one-way; the ones that are not are an
 * `about` edge nobody has written down.
 *
 * `shownOnCard` says the tool's card already answers the reader: a map-only
 * row derives its "Mentioned in:" line from this same link, so when the guide
 * survives cardMentions the card names it. A Tools-pillar row can never
 * declare `about` (validate-landscape refuses it outside Resources), so
 * nothing is dropped before the cap and only the cap can hide the page. Those
 * pairs stay on the list — it finds unwritten `about` edges, and "Mentioned
 * in" is not one — but they are not where a reader is left with nothing.
 */
export function oneWayLearnToolPairs({rows, links, edges}) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const out = [];
  for (const resource of rows) {
    if (resource.pillar !== 'resources' || resource.kind !== 'hub' || resource.state === 'tombstone') continue;
    const linked = links.rowsByPage.get(resource.permalink) ?? new Set();
    const declared = new Set(edges.aboutOut.get(resource.id) ?? []);
    for (const toolId of linked) {
      const tool = byId.get(toolId);
      if (!tool || tool.pillar !== 'tools' || tool.state === 'tombstone') continue;
      if (declared.has(toolId)) continue;
      const back =
        tool.kind === 'hub' && links.rowsByPage.get(tool.permalink)?.has(resource.id);
      if (back) continue;
      // The build's own display rule, called, not copied: a Tools-pillar row
      // never declares `about` (validate-landscape refuses it outside
      // Resources), so the hrefs cardMentions would drop are empty here.
      const shownOnCard =
        tool.kind === 'map-only' &&
        relationships
          .cardMentions(links.inbound?.get(toolId) ?? [], new Set())
          .some((page) => page.permalink === resource.permalink);
      out.push({resource: resource.id, resourcePage: resource.permalink, tool: toolId, shownOnCard});
    }
  }
  return out.sort((a, b) => compareText(a.resource, b.resource) || compareText(a.tool, b.tool));
}

/** Entry pages no other docs page links to, from data/mention-index.json. */
export function zeroInboundEntryPages(mentionIndex) {
  const entries = mentionIndex?.entries ?? {};
  return Object.values(entries)
    .filter((entry) => Array.isArray(entry?.inboundDocLinks) && entry.inboundDocLinks.length === 0)
    .map((entry) => ({permalink: entry.permalink, title: entry.title}))
    .sort((a, b) => compareText(a.permalink, b.permalink));
}

// ---------------------------------------------------------------------------
// Map links that name one row and open none
//
// The house form for a link to one row is `/landscape?q=<Name>#landscape-
// entry-<id>` (CONTRIBUTING.md, "Add a tool"): the fragment opens the card and
// is what "Mentioned in:" credits. A bare `?q=` counts only when the query IS
// one row's name, exactly. On 2026-09-19, 33 of the 34 bare `?q=` links in
// docs/ were written to reach one row and reached none: 7 because the link
// reader stops at the first ')' ("Jane Street Immersion Program (JSIP"), 1
// because the query dropped the name's '?', 1 because it named an entry
// folded into another on 2026-09-09, the rest because the author narrowed the
// query with summary words ("Operation Code veterans") or shortened the name
// ("Project SPARTA"). The reader landed on a filtered map with no card open,
// and the card said it was mentioned nowhere. No gate sees this — the query
// matches something, so test-landscape-deep-links passes it — and none
// should: a `?q=` that shows several rows is a legitimate link.
//
// So this is a HEURISTIC, printed by doctor and never failed on. It reports a
// bare `?q=` link only when its text or its query points at exactly ONE row
// by one of the signals below, and stays quiet when either points at several
// (`?q=EuroHPC` over two EuroHPC rows is a search), when the text says it is
// a search, or when the link also sets a facet. Everything is by NAME: summary
// words are what an intentional search is made of, so they prove nothing.
// ---------------------------------------------------------------------------

// Link text that tells the reader a list is coming. Writing it is also how an
// author says "this one is a search" and keeps it out of the report.
const SEARCH_TEXT = /\b(?:search(?:es|ed|ing)?|browse|browsing|filter(?:ed|ing)?|every|all|results?|list of)\b/i;
// "<Name> (map)" and "<Name> on Landscape" point at the map; they are not part
// of the name. docs/learn/collections/learn-in-your-language.md uses the first.
const MAP_SUFFIX = /\s*(?:\((?:map|on the map)\)|\bon (?:the )?(?:landscape|map))\s*$/i;

/**
 * A name reduced to its words: case, Latin accents (the map's own search
 * folds exactly these; see src/lib/landscapeFilter.ts), a possessive 's, and
 * every run of punctuation or space. "OpenClassrooms — Objectif IA" and
 * "OpenClassrooms Objectif IA" fold to the same string; so do
 * "Program (JSIP" and "Program (JSIP)", which is the point.
 */
export function foldRowName(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/['\u2019]s\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Every word of `needle`, in order, among `hay`'s words (gaps allowed). */
function wordsInOrder(needle, hay) {
  let at = 0;
  for (const word of hay) if (at < needle.length && word === needle[at]) at += 1;
  return at === needle.length;
}

/**
 * Whether a phrase is specific enough that finding it inside one name means
 * that row. Four words or more (a title: "The end of the curl bug-bounty");
 * two or three written as a name ("Project SPARTA", "Koding Kecerdasan
 * Artifisial": every word of four letters or more capitalised, a digit or a
 * non-Latin script); or one word that looks like a product rather than an
 * English word: a digit ("Breeze2"), two capitals ("COARE", "EuroHPC") or a
 * non-Latin script. A reader's search is short and lower case ("code
 * review", "free GPU", "red teaming" each sit in exactly one row's name on
 * 2026-09-19, and none of them means that row), and a lone "Haskell" or
 * "Llama" is a topic, so neither counts.
 */
function specificEnough(raw, words) {
  const text = String(raw ?? '').trim();
  const written = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const nameLike = (word) =>
    /\p{N}/u.test(word) || /^\p{Lu}/u.test(word) || /[^\p{Script=Latin}]/u.test(word);
  if (words.length >= 4) return true;
  if (words.length >= 2) return written.every((word) => word.length < 4 || nameLike(word));
  if (words.length !== 1 || words[0].length < 3) return false;
  return (
    /\p{N}/u.test(text) ||
    /\p{Lu}[\s\S]*\p{Lu}/u.test(text) ||
    /[^\p{Script=Latin}\p{N}\p{P}\p{Z}]/u.test(text)
  );
}

/**
 * The link's full destination as markdown reads it, found in `source` at or
 * after `from`: balanced parentheses included, which entity-gather's
 * extractMarkdownLinks cuts off. `at` is the index of its opening '('.
 */
function destinationAt(source, target, from) {
  // The copy of this target, not of a longer one it is a prefix of
  // (`?q=AWS` inside `?q=AWS%20Academy`).
  let at = source.indexOf(`(${target}`, from);
  while (at >= 0 && !/^(?:$|[\s)"'>])/.test(source.slice(at + 1 + target.length, at + 2 + target.length))) {
    at = source.indexOf(`(${target}`, at + 1);
  }
  if (at < 0) return {at: source.indexOf(target, from), destination: target};
  let depth = 0;
  let end = at + 1;
  for (; end < source.length; end += 1) {
    const ch = source[end];
    if (/\s/.test(ch)) break;
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      if (depth === 0) break;
      depth -= 1;
    }
  }
  return {at, destination: source.slice(at + 1, end)};
}

const KEY_SEPARATOR = '\u0000';

/**
 * Bare `/landscape?q=` links that read as a link to ONE row and resolve to
 * none by the build's rules (plugins/lib/relationships.js). Signals, each
 * tried on the link text (less a "(map)" suffix) and on the query:
 *
 *   name     it folds (foldRowName) to exactly one row's name. The build
 *            wants an exact match, so this is the near miss: a dropped '?',
 *            a dash, a ')' the link reader cut off;
 *   retired  it folds to the name data/retired-ids.json records for an id
 *            that now forwards to a live row: prose that outlived a merge;
 *   words    its words appear, in order, in exactly one row's name, and it
 *            is specificEnough ("Project SPARTA", "TWIML AI Podcast").
 *
 * "Operation Code veterans" is caught by its text, "[Operation Code]": the
 * query alone is summary words, which prove nothing (see above). A text or
 * query that folds to a name two rows share, or whose words sit in several
 * names, is a search and contributes nothing. A link is reported
 * when the signals name at least one row. `candidates` lists them all (two
 * means the text and the query disagree: read it) and `fix` is the rewritten
 * href when there is exactly one.
 *
 * @param rows  buildRows.
 * @param pages  buildPages.
 * @param registry  registryMaps, or null.
 * @returns [{page, rel, line, text, target, query, truncated, candidates:
 *   [{id, name, reasons}], fix}], by file then line. `target` is the whole
 *   destination as the page renders it; `truncated` says the link reader saw
 *   less of it than that.
 */
export function entityLikeQueryLinks({rows, pages = [], registry = null}) {
  const inputs = relationshipInputs({rows, pages});
  const rowsById = indexRowsOf(inputs);
  // What the build resolved, by the build's own rules, never restated here.
  const resolved = new Set();
  for (const page of relationships.resolveDocPageLinks({
    rowsById,
    docPages: inputs.docPages,
    docsDir: inputs.docsDir,
  })) {
    for (const hits of page.links.values()) {
      for (const hit of hits) resolved.add(`${page.permalink}${KEY_SEPARATOR}${hit.target}`);
    }
  }

  const named = [...rowsById.values()]
    .map((row) => {
      const folded = foldRowName(row.name);
      return {id: row.id, name: row.name, folded, words: folded ? folded.split(' ') : []};
    })
    .filter((row) => row.folded);
  const byFolded = new Map();
  for (const row of named) byFolded.set(row.folded, [...(byFolded.get(row.folded) ?? []), row]);

  const landscapeRegistry =
    registry?.landscape instanceof Map ? Object.fromEntries(registry.landscape) : registry?.landscape ?? {};
  const forwards = relationships.forwardMap(landscapeRegistry, (id) => rowsById.has(id));
  const retiredByFolded = new Map();
  for (const [oldId, entry] of Object.entries(landscapeRegistry)) {
    const folded = foldRowName(entry?.name);
    if (folded && forwards[oldId] && !byFolded.has(folded)) {
      retiredByFolded.set(folded, {oldId, id: forwards[oldId]});
    }
  }

  const out = [];
  for (const page of pages) {
    // Where to look for the next copy of each target: the reader returns
    // inline links in source order, but not interleaved with other kinds.
    const nextFrom = new Map();
    for (const link of extractMarkdownLinks(page.source)) {
      const target = String(link.target ?? '').trim();
      // Read by the build's own reader, so this and "Mentioned in:" cannot
      // disagree about what a link says.
      const read = relationships.readRowLink(target);
      if (!read.map) continue;
      const located = destinationAt(page.source, target, nextFrom.get(target) ?? 0);
      if (located.at >= 0) nextFrom.set(target, located.at + 1);
      // A fragment names the row itself; test-landscape-deep-links checks
      // that it is real and that the query keeps it.
      if (read.entryId !== undefined) continue;
      if (resolved.has(`${page.permalink}${KEY_SEPARATOR}${target}`)) continue;
      // The page renders the whole destination, so judge that: a ')' the
      // reader cut off, or a fragment after it the build never saw.
      const {query, params} = relationships.readRowLink(located.destination).map ?? read.map;
      // An empty query is the deep-links gate's; a facet makes it a filter.
      if (!query.trim() || params.some((key) => key !== 'q')) continue;
      const text = String(link.text ?? '').replace(/\s+/g, ' ').trim();
      if (SEARCH_TEXT.test(text)) continue;

      const reasons = new Map();
      const add = (id, reason) => reasons.set(id, [...(reasons.get(id) ?? []), reason]);
      const textName = text.replace(MAP_SUFFIX, '');
      for (const [side, raw] of [['text', textName], ['query', query]]) {
        const folded = foldRowName(raw);
        if (!folded) continue;
        // A name two rows share falls through to `words`, which finds both
        // and so reports neither.
        const same = byFolded.get(folded) ?? [];
        if (same.length === 1) {
          add(
            same[0].id,
            side === 'text' ? 'the link text is its name' : 'the query is its name but for case or punctuation',
          );
          continue;
        }
        const retired = retiredByFolded.get(folded);
        if (retired) {
          add(retired.id, `the ${side} names ${retired.oldId}, which data/retired-ids.json forwards here`);
          continue;
        }
        const words = folded.split(' ');
        if (!specificEnough(raw, words)) continue;
        const within = named.filter((row) => wordsInOrder(words, row.words));
        if (within.length === 1) add(within[0].id, `every word of the ${side} is in its name`);
      }
      if (reasons.size === 0) continue;

      const ids = [...reasons.keys()].sort(compareText);
      out.push({
        page: page.permalink,
        rel: page.rel,
        line: located.at >= 0 ? page.source.slice(0, located.at).split('\n').length : null,
        text,
        target: located.destination,
        query,
        truncated: located.destination !== target,
        candidates: ids.map((id) => ({id, name: rowsById.get(id).name, reasons: reasons.get(id)})),
        // A name the registry folded away is a PROSE problem: pointing a link
        // labelled with the merged entry's name at its successor is the
        // outcome the educators.md fix rejected, so no href is offered.
        retired:
          ids.length === 1 &&
          (reasons.get(ids[0]) ?? []).every((reason) => reason.includes('retired-ids.json')),
        fix: ids.length === 1 ? relationships.authoredEntryHref(query, ids[0]) : null,
      });
    }
  }
  return out.sort((a, b) => compareText(a.rel, b.rel) || (a.line ?? 0) - (b.line ?? 0));
}

/**
 * Docs links that name a row by anchor and would not open it. Two forms, in
 * the order of what else sees them:
 *
 *   shelf      the row's card on the page that MOUNTS its shelf. NOTHING
 *     else checks this form: test:landscape-deep-links passes such a link to
 *     an id that exists nowhere without a word, and only `npx docusaurus
 *     build` (minutes) fails on it. The anchor is scoped to the mounting
 *     page, so it also dies silently the day the row moves shelf — the case
 *     the "Move a row to another shelf" recipe warns about.
 *   landscape  the map permalink. This one IS checked after a build, by
 *     scripts/test-landscape-deep-links.mjs, and is repeated here in that
 *     test's own sentence only so the answer costs seconds instead of a build
 *     plus the test.
 *
 * Every rule it applies is the build's: plugins/lib/relationships.js reads
 * the link and resolves its destination, and plugins/lib/row-href.js spells
 * the anchor. Computed from the generated snapshot and the docs sources, with
 * no build and no network.
 *
 * @param rows  buildRows.
 * @param pages  buildPages.
 * @param registry  registryMaps, or null — used to name the successor of a
 *   retired id.
 * @returns [{form, id, rel, line, message}], `shelf` findings first.
 */
export function docsRowAnchorProblems({rows, pages = [], registry = null}) {
  const inputs = relationshipInputs({rows, pages});
  const mountsByPermalink = new Map(inputs.docPages.map((page) => [page.permalink, page.mounts]));
  const fileByRel = new Map(pages.map((page, index) => [page.rel, inputs.docPages[index].file]));
  const live = new Map();
  for (const row of rows) if (row.state !== 'tombstone') live.set(row.id, row);
  const sectionPage = sectionPagesFor(pages);
  const retired =
    registry?.landscape instanceof Map
      ? registry.landscape
      : new Map(Object.entries(registry?.landscape ?? {}));

  const out = [];
  for (const page of pages) {
    const nextFrom = new Map();
    for (const link of extractMarkdownLinks(page.source)) {
      const target = String(link.target ?? '').trim();
      const read = relationships.readRowLink(target);
      if (!read.entryId) continue;
      const form = read.entryKind;
      const id = read.entryId;
      const located = destinationAt(page.source, target, nextFrom.get(target) ?? 0);
      if (located.at >= 0) nextFrom.set(target, located.at + 1);
      const line = located.at >= 0 ? page.source.slice(0, located.at).split('\n').length : null;
      const where = `${page.rel}${line ? `:${line}` : ''}`;
      const row = live.get(id);
      if (!row) {
        const registered = retired.get(id);
        // The sentence test-landscape-deep-links prints for the same defect,
        // verbatim, so the fast answer and the post-build one cannot describe
        // one anchor two ways.
        out.push({
          form,
          id,
          rel: page.rel,
          line,
          message:
            `${where} '${rowHref.entryAnchor(form, id)}' names no row on the map` +
            (registered
              ? ` — it was retired (${registered.reason ?? 'no reason recorded'})${
                  registered.replacedBy ? `; link ${rowHref.entryAnchor(form, registered.replacedBy)} instead` : ''
                }`
              : ' — check the id with `npm run landscape:find`'),
        });
        continue;
      }
      if (form !== 'shelf') continue;
      const permalink = target.startsWith('#')
        ? page.permalink
        : relationships.linkDestination({
            fromFile: fileByRel.get(page.rel),
            target,
            docsDir: inputs.docsDir,
          });
      const mounts = permalink ? mountsByPermalink.get(permalink) : null;
      if (mounts && mounts.has(row.shelf)) continue;
      const home = sectionPage.get(row.shelf) ?? null;
      out.push({
        form,
        id,
        rel: page.rel,
        line,
        message:
          `${where} links ${rowHref.entryAnchor(form, id)} on ${permalink ?? target}, but ${id} now sits on ${row.shelf}, ` +
          `which that page does not mount — link ${home ? `${home}${rowHref.entryAnchor(form, id)}` : 'the page that mounts that shelf'}`,
      });
    }
  }
  return out.sort(
    (a, b) =>
      (a.form === b.form ? 0 : a.form === 'shelf' ? -1 : 1) ||
      compareText(a.rel, b.rel) ||
      (a.line ?? 0) - (b.line ?? 0),
  );
}

// ---------------------------------------------------------------------------
// Coverage matrix
// ---------------------------------------------------------------------------

// The research shelf: its rows are evidence about tools, not learning material.
const EVIDENCE_SHELF = 'resources/research-benchmarks';

// The five subjects this Hub most exists to cover, as the design names them.
// A row belongs to a cluster if it sits on one of the named shelves, OR
// carries every named topic, OR carries one of the named skills.
export const CLUSTERS = Object.freeze([
  {
    key: 'coding-agents',
    label: 'Coding agents',
    topicsAll: ['ai-assisted-coding', 'ai-agents'],
    shelves: [
      'tools/terminal-desktop-agents',
      'tools/remote-background-agents',
      'tools/ai-native-editors',
      'tools/editor-assistants',
    ],
    skills: [],
    keywords: /\bcoding agents?\b|\bagentic coding\b|\bsteer a coding agent\b/i,
  },
  {
    key: 'mcp',
    label: 'MCP',
    topicsAll: ['mcp-and-tools'],
    shelves: [],
    skills: [],
    keywords: /\bMCP\b|model context protocol/i,
  },
  {
    key: 'ai-code-review',
    label: 'AI code review',
    topicsAll: [],
    shelves: ['tools/code-review'],
    skills: ['ai-assisted-code-review'],
    keywords: /\bcode review\b/i,
  },
  {
    key: 'agent-evaluation',
    label: 'Agent evaluation',
    topicsAll: ['ai-evaluation'],
    shelves: ['tools/evaluation', 'tools/ai-red-team-evaluation', 'resources/research-benchmarks'],
    skills: [],
    keywords: /\bevals?\b|\bbenchmarks?\b/i,
  },
  {
    key: 'ai-software-security',
    label: 'AI software security',
    topicsAll: ['ai-safety-security'],
    shelves: [
      'tools/security-supply-chain',
      'tools/ai-application-safety-guardrails',
      'tools/agent-sandboxes-code-execution',
      'tools/ai-red-team-evaluation',
    ],
    skills: [],
    keywords: /\bsecurity\b|\bsecrets?\b|\bapi key\b|prompt injection|supply[- ]chain/i,
  },
]);

// APPROXIMATE crosswalks from docs pages to matrix rows. Tutorials, handbook
// and skills pages carry docs TAGS (a different vocabulary from row topics)
// and no topics at all, so a page joins a row of the matrix when it links a
// row in that set, or through these hand-kept tables, or (clusters only) when
// its title names the subject. Good enough to see an empty cell; not good
// enough to argue about a count of 7 versus 8.
export const TAG_CROSSWALK = Object.freeze({
  evals: ['ai-evaluation', 'agent-evaluation'],
  retrieval: ['rag-and-data'],
  data: ['data-and-sql'],
  prompting: ['prompt-engineering'],
  accessibility: ['building-accessible-software'],
  careers: ['career-and-community'],
  architecture: ['software-engineering-practice'],
});

export const SKILL_PAGE_CROSSWALK = Object.freeze({
  'ai-assisted-code-review': ['ai-code-review'],
  'dependency-and-supply-chain-safety': ['ai-software-security', 'ai-safety-security'],
  'designing-ai-boundaries': ['ai-software-security', 'ai-safety-security'],
  'evaluating-ai-outputs': ['agent-evaluation', 'ai-evaluation'],
  'prompting-and-context': ['prompt-engineering'],
  'testing-with-ai': ['software-engineering-practice'],
  'git-and-version-control': ['software-engineering-practice'],
  accessibility: ['building-accessible-software'],
});

const SECURITY_CLUSTER = CLUSTERS.find((cluster) => cluster.key === 'ai-software-security');

function inCluster(row, cluster) {
  const topics = row.item.topics ?? [];
  const skills = row.item.skills ?? [];
  return (
    cluster.shelves.includes(row.placement) ||
    (cluster.topicsAll.length > 0 && cluster.topicsAll.every((topic) => topics.includes(topic))) ||
    cluster.skills.some((skill) => skills.includes(skill))
  );
}

function pageInSet(page, spec, memberIds, links) {
  const linked = links.rowsByPage.get(page.permalink) ?? new Set();
  for (const id of linked) if (memberIds.has(id)) return true;
  for (const tag of page.tags) if ((TAG_CROSSWALK[tag] ?? []).includes(spec.key)) return true;
  if (page.section === 'skills') {
    const skill = page.rel.replace(/^docs\/skills\//, '').replace(/\.mdx?$/, '');
    if ((SKILL_PAGE_CROSSWALK[skill] ?? []).includes(spec.key)) return true;
  }
  if (spec.keywords && spec.keywords.test(page.title)) return true;
  return false;
}

function rate(numerator, denominator) {
  if (denominator === 0) return '—';
  return `${numerator}/${denominator} (${Math.round((numerator / denominator) * 100)}%)`;
}

/**
 * One row per cluster and per topic. Counts LIVE rows only (what a reader can
 * start on today). `connected` is the share of the set's tools with at least
 * one inbound edge a reader could follow: our own guide page, a resource that
 * is about it (learn / evidence), a person who makes it (by), or a docs page
 * that mentions it.
 */
export function coverageMatrix({rows, people = [], pages, links, mentions, edges, topics = []}) {
  const liveRows = rows.filter((row) => row.state === 'live');
  const tutorials = pages.filter((page) => page.section === 'tutorials' && !page.isIndex);
  const handbook = pages.filter(
    (page) => (page.section === 'handbook' || page.section === 'skills') && !page.isIndex,
  );
  const securityIds = new Set(liveRows.filter((row) => inCluster(row, SECURITY_CLUSTER)).map((row) => row.id));
  const worksByPerson = new Map(
    people.map((person) => [person.id, new Set(Array.isArray(person.works) ? person.works : [])]),
  );

  const specs = [
    ...CLUSTERS.map((cluster) => ({...cluster, kind: 'cluster', member: (row) => inCluster(row, cluster)})),
    ...topics.map(({key, label}) => ({
      key,
      label: label ?? key,
      kind: 'topic',
      topicsAll: [key],
      keywords: null,
      member: (row) => (row.item.topics ?? []).includes(key),
    })),
  ];

  return specs.map((spec) => {
    const members = liveRows.filter(spec.member);
    const memberIds = new Set(members.map((row) => row.id));
    const tools = members.filter((row) => row.pillar === 'tools');
    const connected = tools.filter(
      (row) =>
        row.kind === 'hub' ||
        (edges.aboutIn.get(row.id)?.length ?? 0) > 0 ||
        (edges.by.get(row.id)?.length ?? 0) > 0 ||
        (mentions.get(row.id)?.length ?? 0) > 0,
    );
    const peopleCount = people.filter((person) => {
      const personTopics = person.topics ?? [];
      const byTopic =
        spec.topicsAll.length > 0 && spec.topicsAll.every((topic) => personTopics.includes(topic));
      const byWorks = [...(worksByPerson.get(person.id) ?? [])].some((id) => memberIds.has(id));
      return byTopic || byWorks;
    }).length;
    return {
      key: spec.key,
      label: spec.label,
      kind: spec.kind,
      tools: tools.length,
      recommendedTools: tools.filter((row) => typeof row.item.recommendedFor === 'string').length,
      learningResources: members.filter(
        (row) => row.pillar === 'resources' && row.placement !== EVIDENCE_SHELF,
      ).length,
      hubTutorials: tutorials.filter((page) => pageInSet(page, spec, memberIds, links)).length,
      handbookSkills: handbook.filter((page) => pageInSet(page, spec, memberIds, links)).length,
      people: peopleCount,
      securityMaterial: members.filter((row) => securityIds.has(row.id)).length,
      evaluationEvidence: members.filter((row) => row.placement === EVIDENCE_SHELF).length,
      opportunities: members.filter((row) => row.pillar === 'opportunities').length,
      connectedTools: connected.length,
      connectionRate: rate(connected.length, tools.length),
    };
  });
}

const MATRIX_COLUMNS = [
  ['tools', 'tools'],
  ['recommendedTools', 'rec'],
  ['learningResources', 'learn'],
  ['hubTutorials', 'tut'],
  ['handbookSkills', 'hb/sk'],
  ['people', 'people'],
  ['securityMaterial', 'sec'],
  ['evaluationEvidence', 'evid'],
  ['opportunities', 'opps'],
  ['connectionRate', 'connected tools'],
];

/** Fixed-width text rendering; the same input always gives the same bytes. */
export function renderCoverageMatrix(matrix) {
  const labelWidth = Math.max(5, ...matrix.map((row) => row.label.length)) + 2;
  const widths = MATRIX_COLUMNS.map(([key, header]) =>
    Math.max(header.length, ...matrix.map((row) => String(row[key]).length)),
  );
  const line = (label, cells) =>
    `${label.padEnd(labelWidth)}${cells.map((cell, index) => String(cell).padStart(widths[index] + 2)).join('')}`;
  const out = [line('', MATRIX_COLUMNS.map(([, header]) => header))];
  let kind = null;
  for (const row of matrix) {
    if (row.kind !== kind) {
      kind = row.kind;
      out.push(kind === 'cluster' ? '-- clusters' : '-- topics');
    }
    out.push(line(row.label, MATRIX_COLUMNS.map(([key]) => row[key])));
  }
  return out;
}
