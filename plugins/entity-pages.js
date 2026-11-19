// Generated /made-by pages. One scoped JSON module per entity — never the
// 8 MB landscape payload. Catalogue rows are the materials-index join
// (frontmatter walk + byPermalink), filtered here; that join is not rewritten.
//
// Routes live at /made-by and /made-by/<slug>, not under /docs/, because
// MAX_DOC_DEPTH = 3 filters on /docs/ and would bind immediately.

const fs = require('fs');
const path = require('path');
const {normalizeUrl} = require('@docusaurus/utils');
const {buildEntityPages} = require('./lib/entity-gather.js');
const {introducePeople} = require('./lib/tool-experience.js');
const {compareRowNames} = require('./lib/row-href.js');
const {toolLimits} = require('./lib/tool-limits.js');
const yaml = require('js-yaml');

const omitNulls = (_key, value) => (value === null ? undefined : value);

function readJoinedLandscape(generatedFilesDir) {
  const landscapeFile = path.join(
    generatedFilesDir,
    'materials-index',
    'default',
    'landscape.json',
  );
  const sectionPagesFile = path.join(
    generatedFilesDir,
    'materials-index',
    'default',
    'shelf-section-pages.json',
  );
  // A map-only row's facts are kept out of the joined landscape; the page
  // needs only the eligibility words in them, for "who can apply".
  const factsFile = path.join(
    generatedFilesDir,
    'materials-index',
    'default',
    'landscape-facts.json',
  );
  if (!fs.existsSync(landscapeFile) || !fs.existsSync(sectionPagesFile)) {
    throw new Error(
      'entity-pages: materials-index has not written landscape.json yet. ' +
        "Register this plugin after './plugins/materials-index.js' and " +
        'gather in allContentLoaded, after every contentLoaded() finishes.',
    );
  }
  return {
    joinedLandscape: JSON.parse(fs.readFileSync(landscapeFile, 'utf8')),
    sectionPageForShelf: JSON.parse(fs.readFileSync(sectionPagesFile, 'utf8')),
    facts: fs.existsSync(factsFile)
      ? JSON.parse(fs.readFileSync(factsFile, 'utf8'))
      : null,
  };
}

/**
 * The organization pages' presentation layer (2026-10-26, the GitHub
 * organization page): an avatar and one sentence per row. Both are reviewed
 * data, joined here so entity-gather stays the one place that decides what
 * belongs to an organization.
 *
 * - avatar: the owner logo that data/logo-brand-aliases.json records for the
 *   organization's own brand group ("Human-reviewed reuse of an existing
 *   owner logo"), by the registry's brandGroups or, failing that, a group
 *   named exactly as the organization. Never inferred from a hostname.
 * - summary: each listed row's catalogue summary, verbatim.
 */
function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function avatarFor(entity, registry, aliases, manifest) {
  const record = registry?.entities?.find((row) => row.slug === entity.slug);
  const brands = [...(record?.brandGroups ?? []), entity.name];
  const files = new Map((manifest?.items ?? []).map((item) => [item.slug, item.file]));
  for (const brand of brands) {
    const group = aliases?.groups?.find((row) => row.brand === brand);
    const file = group && files.get(group.asset);
    if (file) return `/logos/${file}`;
  }
  return null;
}

/**
 * The people who teach an organization's tools (2026-10-26 refinement,
 * fix 4; CONCEPTS.md: "the people who teach its tools"): everyone whose
 * recorded work covers one of its listed tools (data/people.json `covers`,
 * validated against each person's evidence), five introduced by name, role
 * and language by introducePeople's stated rule (makers, then the editors'
 * choices, then others; one per language first, newest dated work first —
 * never a ranking),
 * and the per-tool counts that open the People map filtered.
 */
function peopleFor(entity, roster) {
  const tools = (entity.tools ?? []).flatMap((group) => group.rows);
  const ids = new Set(tools.map((row) => row.id));
  const covering = roster.filter((person) => person.covers?.some((id) => ids.has(id)));
  if (!covering.length) return null;
  return {
    count: covering.length,
    people: introducePeople(covering, {makers: roster.filter((person) => person.works?.some((id) => ids.has(id)))}),
    byTool: tools
      .map((row) => ({id: row.id, name: row.name, count: covering.filter((person) => person.covers.includes(row.id)).length}))
      .filter((row) => row.count)
      .map((row) => ({...row, href: `/people?tool=${encodeURIComponent(row.id)}`})),
  };
}

/**
 * The pinned picks (2026-10-27, owner: "prefer evidence-based,
 * editor-selected organization recommendations rather than arbitrary
 * popularity heuristics"). Until now Try was "the best-known tool not marked
 * Paid" — a reviewed pick, else the row with a measured adoption figure, else
 * one we wrote a guide for — and Learn "the best-known learning resource", so
 * AWS pinned Kiro for its adoption figure and OpenAI a program nobody chose.
 *
 * Now a pin is only ever a Featured row: a catalogue row of the
 * organization's own that carries our reviewed reason (`recommendedFor`,
 * with its `landmark` sentence), shipped with the pin as `reason`. Where the
 * editors picked nothing of a kind, there is no pin of that kind: no
 * popularity guess fills the gap. The access rules a pin has always had stay:
 *   Try       not marked "Paid"; none when "Start here" is itself a tool (two
 *             first steps side by side, refinement fix 7).
 *   Learn     the organization's own learning (not others' about its tools).
 *   Way in    open or dated; the ones free to take (not "Paid" or "Cost
 *             unknown") whose record names no countries, when there are any;
 *             each one's "Who can apply" is printed on the pin.
 * EVERY pick that passes those rules is shown (craft refinement, critique
 * fix 2): choosing one of several by name put garak before NeMo Guardrails
 * and Playwright before vscode.dev — the alphabet deciding, which is as
 * arbitrary as popularity. Within a kind they are listed newcomer level
 * first (the site is for newcomers; the level the editors recorded says who
 * it suits), then by name; that is an order, and nothing is dropped by it.
 * Never the "Start here" row, never a row whose status needs a caveat.
 * (The audience tiers the old Way in rule had — anyone, then no group — put
 * GitHub Sponsors, a payout program for maintainers, before the Student
 * Developer Pack.)
 */
const LEVEL_ORDER = {newcomer: 0, intermediate: 1, advanced: 2};

function editorPins(entity, catalogue) {
  const startId = entity.startHere?.slug ?? null;
  const reasonOf = (row) => catalogue.get(row.id)?.recommendedFor ?? null;
  const picked = (row) => row.id !== startId && !row.lifecycle && Boolean(catalogue.get(row.id)?.landmark || reasonOf(row));
  const levelOf = (row) => LEVEL_ORDER[catalogue.get(row.id)?.level] ?? 3;
  const byLevelThenName = (a, b) => levelOf(a) - levelOf(b) || compareRowNames(a.name, b.name) || (a.id < b.id ? -1 : 1);
  const withReason = (row) => {
    const reason = reasonOf(row);
    if (!reason) return row;
    const reviewed = reviewedDay(catalogue.get(row.id));
    return {...row, reason, ...(reviewed ? {reviewed} : {})};
  };
  const all = (rows) => [...rows].sort(byLevelThenName).map(withReason);

  const startIsTool = Boolean(entity.startHere?.permalink?.startsWith('/docs/tools/'));
  const tools = (entity.tools ?? []).flatMap((group) => group.rows).filter((row) => picked(row) && row.cost !== 'paid');
  const learning = (entity.learn?.groups ?? []).flatMap((group) => group.rows).filter(picked);
  const takeable = (entity.waysIn?.list ?? []).filter((row) => (row.state === 'open' || row.state === 'dated') && picked(row));
  const accessOf = (row) => catalogue.get(row.id)?.access ?? {};
  const listed = (value) => Array.isArray(value) && value.length > 0;
  const reachable = takeable.filter(
    (row) => row.cost && row.cost !== 'paid' && row.cost !== 'unknown' && !listed(accessOf(row).countries) && !listed(accessOf(row).excludedCountries),
  );
  return {
    tools: startIsTool ? [] : all(tools),
    learning: all(learning),
    waysIn: all(reachable.length ? reachable : takeable),
  };
}

/**
 * "Who can use it" for a Start here that is a tool guide (craft refinement,
 * critique fix 3): the same lines the guide's own header quotes, computed
 * by the same function from the same front matter at build, so the
 * organization page and the tool page cannot disagree. OpenAI's Start here
 * (ChatGPT) said nothing of "at least 13" or the supported countries; Cursor
 * and Ollama nothing of 18. Null for a Start here that is not a tool guide
 * or whose record states no limit.
 */
function startLimits(siteDir, startHere) {
  const permalink = startHere?.permalink;
  if (!permalink?.startsWith('/docs/tools/') || permalink.includes('#')) return null;
  const stem = path.join(siteDir, permalink.replace(/^\//, ''));
  const file = [`${stem}.md`, `${stem}.mdx`, path.join(stem, 'index.md'), path.join(stem, 'index.mdx')].find((candidate) => fs.existsSync(candidate));
  if (!file) return null;
  const head = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!head) return null;
  const front = yaml.load(head[1]) ?? {};
  const limits = toolLimits({access: front.access, region: front.access_region});
  if (!limits.length) return null;
  const regionSource = limits.some((limit) => limit.kind === 'region') && typeof front.access_region_source === 'string' ? front.access_region_source : null;
  return {lines: limits, href: `${permalink}#tool-access`, ...(regionSource ? {regionSource} : {})};
}

/**
 * The editors' reason for the Start here row (round 3, 2026-10-27): its
 * catalogue row's `recommendedFor`, verbatim, when it has one — the same
 * words the Landscape and Learning print after "Recommended for:". Null when
 * the editors wrote none (the pin keeps its caveat alone).
 */
function startReason(startHere, catalogue) {
  if (!startHere?.slug) return null;
  const reason = catalogue.get(startHere.slug)?.recommendedFor;
  return typeof reason === 'string' && reason.trim() ? reason : null;
}

/**
 * The day our editors last reviewed a pick's reason — its record's
 * `landmarkReviewed`, as the Navigator and the opportunities overview print
 * it after "Recommended for: …" ("Reviewed 23 Sep 2026"). Shipped beside
 * every reason on an organization page and /made-by (round 3 refinement,
 * fix 4: the same pick said when it was reviewed one click away and not
 * here). Null when the record has no such day.
 */
function reviewedDay(item) {
  const day = item?.landmarkReviewed;
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** Every shelf row's `landmarkReviewed`, by its id and, for a guide's row
 * (`kind: "hub"`, which has none), by its page. */
function reviewedDays(siteDir) {
  const days = new Map();
  const root = path.join(siteDir, 'data', 'landscape-source');
  for (const pillar of ['tools', 'resources', 'opportunities']) {
    const dir = path.join(root, pillar);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
      for (const item of readJson(path.join(dir, file))?.items ?? []) {
        const day = item?.recommendedFor ? reviewedDay(item) : null;
        if (!day) continue;
        if (item.id) days.set(item.id, day);
        if (item.permalink) days.set(item.permalink, day);
      }
    }
  }
  return days;
}

/**
 * Which organization made each page an organization page lists as its own
 * (its tools, its own learning, its ways in and its Start here — never
 * "From others, about its tools"), for the entry header's "Made by"
 * (src/components/ResourceMeta, critique fix 4): AWS Free Tier, the
 * Microsoft course and four other Start here pages said "Made by: A product
 * company" with no way back to the organization page the reader came from.
 * Small (80 pages on 2026-10-27), imported only by the entry header.
 */
function makersByPage(entities) {
  const orgs = {};
  const pages = {};
  // The maker's own name where the page title names more than the maker:
  // "Made by Anthropic", not "Made by Anthropic and Claude" (Claude is a
  // product, not a co-maker). data/entities.json `maker`.
  const makers = {};
  for (const entity of entities) {
    orgs[entity.slug] = entity.name;
    if (entity.maker) makers[entity.slug] = entity.maker;
    const own = [
      ...(entity.tools ?? []).flatMap((group) => group.rows),
      ...(entity.learn?.groups ?? []).flatMap((group) => group.rows),
      ...(entity.waysIn?.list ?? []),
      ...(entity.waysIn?.closed ?? []),
      ...(entity.startHere ? [{href: entity.startHere.permalink}] : []),
    ];
    for (const row of own) {
      if (!row.href?.startsWith('/docs/') || row.href.includes('#')) continue;
      const key = row.href.replace(/\/$/, '');
      // A page two organizations both list names neither: we do not choose.
      pages[key] = key in pages && pages[key] !== entity.slug ? null : entity.slug;
    }
  }
  return {orgs, makers, pages: Object.fromEntries(Object.entries(pages).filter(([, slug]) => slug))};
}

function decorate(entity, summaries, avatar) {
  const withSummary = (row) => (row && summaries.get(row.id) ? {...row, summary: summaries.get(row.id)} : row);
  const groups = (list) => list.map((group) => ({...group, rows: group.rows.map(withSummary)}));
  return {
    ...entity,
    ...(avatar ? {avatar} : {}),
    start: Object.fromEntries(Object.entries(entity.start ?? {}).map(([key, row]) => [key, withSummary(row)])),
    tools: groups(entity.tools ?? []),
    learn: {...entity.learn, groups: groups(entity.learn?.groups ?? []), others: (entity.learn?.others ?? []).map(withSummary)},
    waysIn: {...entity.waysIn, list: (entity.waysIn?.list ?? []).map(withSummary), closed: (entity.waysIn?.closed ?? []).map(withSummary)},
  };
}

function learningLanguages(entity) {
  const rows = [...(entity.learn?.groups ?? []).flatMap((group) => group.rows), ...(entity.learn?.others ?? [])];
  const counts = new Map();
  for (const row of rows) for (const code of new Set(row.lang ?? [])) counts.set(code, (counts.get(code) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {top: sorted.slice(0, 3).map(([code, count]) => ({code, count})), more: Math.max(0, sorted.length - 3)};
}

const rowCount = (groups) => groups.reduce((sum, group) => sum + group.rows.length, 0);

module.exports = function entityPagesPlugin(context) {
  return {
    name: 'entity-pages',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'docs', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'data', 'landscape.json'),
        path.join(context.siteDir, 'data', 'entities.json'),
        path.join(context.siteDir, 'data', 'logo-brand-aliases.json'),
        path.join(context.siteDir, 'data', 'logos-manifest.json'),
        path.join(context.siteDir, 'data', 'people.json'),
        // Its dates count toward "our last update", which decides what Ways in
        // lists as open and what as closed (entity-sections.js dataUpdated).
        path.join(context.siteDir, 'data', 'retired-ids.json'),
        // The day each editors' reason was reviewed (reviewedDays).
        path.join(context.siteDir, 'data', 'landscape-source', '**', '*.json'),
      ];
    },
    async allContentLoaded({actions}) {
      const {createData, addRoute} = actions;
      const {joinedLandscape, sectionPageForShelf, facts} = readJoinedLandscape(
        context.generatedFilesDir,
      );
      const {entities, index, backlog} = buildEntityPages({
        siteDir: context.siteDir,
        joinedLandscape,
        sectionPageForShelf,
        facts,
      });

      const summaries = new Map(
        joinedLandscape.categories
          .flatMap((category) => category.subcategories)
          .flatMap((shelf) => shelf.items)
          .filter((item) => item.id && item.summary)
          .map((item) => [item.id, item.summary]),
      );
      const registry = readJson(path.join(context.siteDir, 'data', 'entities.json'));
      const aliases = readJson(path.join(context.siteDir, 'data', 'logo-brand-aliases.json'));
      const manifest = readJson(path.join(context.siteDir, 'data', 'logos-manifest.json'));
      const roster = readJson(path.join(context.siteDir, 'data', 'people.json'))?.people ?? [];
      const catalogue = new Map();
      for (const category of joinedLandscape.categories) {
        for (const shelf of category.subcategories) {
          for (const item of shelf.items) if (item.id && !catalogue.has(item.id)) catalogue.set(item.id, item);
        }
      }
      // The day each reason was reviewed is in the shelf files
      // (data/landscape-source, watched above), not in the joined rows
      // materials-index writes: added to the rows that have a reason. A
      // guide's row there is keyed by its page, the others by id.
      const reviewed = reviewedDays(context.siteDir);
      for (const [id, row] of catalogue) {
        if (!row.recommendedFor || row.landmarkReviewed) continue;
        const day = reviewed.get(id) ?? (row.onSite ?? []).map((page) => reviewed.get(page?.permalink)).find(Boolean);
        if (day) catalogue.set(id, {...row, landmarkReviewed: day});
      }
      const decorated = entities.map((entity) => {
        const page = decorate(entity, summaries, avatarFor(entity, registry, aliases, manifest));
        // entity-sections' popularity-ordered picks are replaced here by the
        // editors' (editorPins), from the same decorated rows; the old
        // `start` is not shipped.
        page.picks = editorPins(page, catalogue);
        delete page.start;
        const limits = startLimits(context.siteDir, page.startHere);
        if (limits) page.startHere = {...page.startHere, limits};
        // The Start here row's reason, when our editors wrote one (round 3,
        // convention 9: "Recommended for: …", the record's `recommendedFor`
        // verbatim; 6 of 16 on 2026-10-27). None is invented for the others:
        // they keep their caveat alone.
        const reason = startReason(page.startHere, catalogue);
        const reviewed = reason ? reviewedDay(catalogue.get(page.startHere.slug)) : null;
        if (reason) page.startHere = {...page.startHere, reason, ...(reviewed ? {reviewed} : {})};
        const people = peopleFor(page, roster);
        return people ? {...page, people} : page;
      });
      // The index row says what each organization is and offers: its
      // summary, its avatar, how many of each kind we list, its first step.
      const bySlug = new Map(decorated.map((entity) => [entity.slug, entity]));
      const enrichedIndex = {
        ...index,
        entities: index.entities.map((row) => {
          const entity = bySlug.get(row.slug);
          if (!entity) return row;
          return {
            ...row,
            ...(entity.summary ? {summary: entity.summary} : {}),
            ...(entity.avatar ? {avatar: entity.avatar} : {}),
            counts: {
              tools: rowCount(entity.tools),
              // Its own learning and others' about its tools, as the page's header counts them.
              learn: rowCount(entity.learn.groups) + entity.learn.others.length,
              waysIn: entity.waysIn.list.length,
              // "From others, about its tools", counted in `learn` but not in
              // the cost bar (costCounts covers the organization's own
              // listings): the row says so (round 3).
              others: entity.learn.others.length,
            },
            ...(entity.startHere
              ? {
                  startHere: {
                    title: entity.startHere.title,
                    permalink: entity.startHere.permalink,
                    ...(entity.startHere.reason ? {reason: entity.startHere.reason} : {}),
                    ...(entity.startHere.reviewed ? {reviewed: entity.startHere.reviewed} : {}),
                  },
                }
              : {}),
            // What the page's sidebar shows, small: what its listings cost,
            // and the languages its learning is taught in (top three).
            costCounts: entity.costCounts ?? [],
            languages: learningLanguages(entity),
            ...(entity.updated ? {updated: entity.updated} : {}),
          };
        }),
      };
      const indexModule = await createData(
        'entity-index.json',
        JSON.stringify(enrichedIndex, omitNulls),
      );
      addRoute({
        path: normalizeUrl([context.baseUrl, 'made-by']),
        component: '@site/src/components/EntityIndex',
        modules: {data: indexModule},
        exact: true,
      });

      for (const entity of decorated) {
        const stats = entity._stats;
        delete entity._stats;
        const dataModule = await createData(
          `entity-${entity.slug}.json`,
          JSON.stringify(entity, omitNulls),
        );
        addRoute({
          path: normalizeUrl([context.baseUrl, 'made-by', entity.slug]),
          component: '@site/src/components/EntityPage',
          modules: {data: dataModule},
          exact: true,
        });
        console.log(
          `entity-pages: /made-by/${entity.slug} — ${entity.entryCount} rows, ` +
            `${entity.hubCount} hub pages, ${stats.teaching} teaching, ` +
            `${stats.comparisons} comparisons, S1=${stats.s1} S2=${stats.s2} ` +
            `backlog=${stats.backlog}; ways in ${entity.waysIn.list.length} ` +
            `listed, ${entity.waysIn.closed.length} closed or ended`,
        );
      }

      await createData('entity-makers.json', JSON.stringify(makersByPage(decorated)));

      await createData(
        'entity-mention-backlog.json',
        JSON.stringify(backlog, omitNulls),
      );
      const backlogSize = backlog.entities.reduce(
        (sum, row) => sum + row.backlogCount,
        0,
      );
      console.log(
        `entity-pages: /made-by index + ${entities.length} entity routes; ` +
          `backlog artifact ${backlogSize} name-only docs.`,
      );
    },
  };
};
module.exports.editorPins = editorPins;
module.exports.startLimits = startLimits;
module.exports.startReason = startReason;
module.exports.reviewedDay = reviewedDay;
module.exports.makersByPage = makersByPage;
