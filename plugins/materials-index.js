// Build-time index of every doc entry, emitted as route-imported generated
// modules. Reads frontmatter straight from docs/, which is the single
// source of truth now that the site is English-only (the sw and zh-Hans
// locale trees were removed 2026-07-25; this used to prefer a translated file
// when one existed).
// Each consumer imports only the module it needs, so the landscape no longer
// sits in Docusaurus global data and therefore in the shared bundle on every
// route. The pages still render complete HTML during the production build.

const fs = require('fs');
const path = require('path');
const {isLive, isTombstone} = require('./lib/row-state');
const {countByLanguage} = require('./lib/language-key');
const {extractMarkdownLinks} = require('./lib/entity-gather');
const {deriveRelationships, indexRows, resolveDocPageLinks} = require('./lib/relationships');
const {buildDocPageLinks} = require('./lib/doc-page-links');
const {shelfMountsIn} = require('./lib/shelf-mounts');
const {ACCOUNT_WORDS} = require('./lib/account-words');
const {readExploreVocab} = require('./lib/explore-vocab');
const {homePillars, shelfDoor, readHomePeople} = require('./lib/home-index');
const {buildLandscapeSearchIndex} = require('./lib/landscape-search-index');
const {officialLearningIds} = require('./lib/learning-query-metadata');
const {encodeCatalogueTransport} = require('./lib/catalogue-transport');
const {buildAtlasLayout} = require('./lib/plate-layout');
// The lifecycles whose date is the window (a deadline, a closing service) or
// its start (a cohort): the ones /closing-soon lists.
const {DATED_LIFECYCLES, isoDay} = require('./lib/window-dates');
const {cohortDateMeans, newestChange, noteFor} = require('./lib/dated-windows');
const {recordAge} = require('./lib/tool-experience');

// Minimal frontmatter reader: only the scalar keys the index needs.
// Docs on this site keep frontmatter simple (see CONTRIBUTING.md), so a
// YAML dependency is not worth the weight.
function readFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const result = {};
  if (!match) {
    return result;
  }
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(
      /^(title|description|level|cost|cost_source|language|language_codes|source|homepage|format|made_by|sidebar_position|last_checked|access_region|access_region_source|access_countries|access_excluded_countries|access_audience|access_status|access_account|access_account_source|access_deadline|access_deadline_source):\s*(.+)\s*$/,
    );
    if (!kv) {
      continue;
    }
    let value = kv[2].trim();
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

// Inline lists use the same deliberately small YAML subset as tags. Keep this
// separate from readTags because these values are fields in the catalog data,
// not taxonomy labels.
function readInlineList(value) {
  if (!value || !value.startsWith('[') || !value.endsWith(']')) {
    return [];
  }
  const inner = value.slice(1, -1).trim();
  if (inner === '') {
    return [];
  }
  return inner
    .split(',')
    .map((item) => item.trim().replace(/^["']|["']$/g, ''))
    .filter((item) => item !== '');
}

// Tags are always a single-line inline array in this repo (`tags: [a, b, c]`),
// which validate-content.mjs enforces, so a bracket split is enough and no YAML
// dependency is needed. Returns [] for a page with no tags.
function readTags(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return [];
  }
  const line = match[1].match(/^tags:\s*\[(.*)\]\s*$/m);
  if (!line) {
    return [];
  }
  return line[1]
    .split(',')
    .map((tag) => tag.trim().replace(/^["']|["']$/g, ''))
    .filter((tag) => tag !== '');
}

function walkMarkdownFiles(dir, base = dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(full, base));
    } else if (item.name.endsWith('.md') || item.name.endsWith('.mdx')) {
      files.push(path.relative(base, full));
    }
  }
  return files;
}

module.exports = function materialsIndexPlugin(context) {
  return {
    name: 'materials-index',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'docs', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'data', 'landscape.json'),
        // The two sides of the relationship edges derived below: `works` on a
        // person, and the registry that forwards a retired id to its successor.
        path.join(context.siteDir, 'data', 'people.json'),
        path.join(context.siteDir, 'data', 'retired-ids.json'),
        path.join(context.siteDir, 'data', 'logos-manifest.json'),
        path.join(context.siteDir, 'data', 'logo-brand-aliases.json'),
        path.join(context.siteDir, 'data', 'entities.json'),
        path.join(context.siteDir, 'src', 'data', 'languageLabels.json'),
        path.join(context.siteDir, 'static', 'logos', '**', '*'),
      ];
    },
    async contentLoaded({actions}) {
      const {siteDir} = context;
      const docsDir = path.join(siteDir, 'docs');

      const entries = [];
      // A tool guide's account and age as its own page states them (the tool
      // page's fact sheet and Compare tab read the same front matter through
      // plugins/lib/tool-experience.js), so a Tools shelf's compare dialog
      // prints the same rows for the same tools (review round 1: the dialog
      // had no "Age in its terms" row for ChatGPT, Claude or Gemini, and no
      // account for a guide that records one without a region). Kept beside
      // `entries`, not in it: entries.json ships elsewhere.
      const toolGuideFacts = new Map();
      // How many pages sit behind each tag, so the browse links on /materials
      // can say how big a slice is before the reader commits to a click — the
      // 259-item "Free" list was a cliff precisely because nothing said so.
      // Counted over every page including landing pages, because that is what a
      // /docs/tags/<tag> page lists; `entries` below still skips them.
      const tagCounts = {};
      for (const rel of walkMarkdownFiles(docsDir).sort()) {
        const source = fs.readFileSync(path.join(docsDir, rel), 'utf8');
        for (const tag of readTags(source)) {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        }
        // Section landing pages are navigation, not materials.
        if (path.basename(rel).startsWith('index.')) {
          continue;
        }
        const fm = readFrontmatter(source);
        const parts = rel.split(path.sep);
        if (parts[0] === 'tools') {
          const age = recordAge(source);
          toolGuideFacts.set(`/docs/${rel.replace(/\.mdx?$/, '').split(path.sep).join('/')}`, {
            ...(fm.access_account ? {accessAccount: fm.access_account} : {}),
            ...(age.length ? {age} : {}),
          });
        }
        entries.push({
          title: fm.title || path.basename(rel).replace(/\.mdx?$/, ''),
          description: fm.description || null,
          permalink: `/docs/${rel.replace(/\.mdx?$/, '').split(path.sep).join('/')}`,
          section: parts[0],
          group: parts.length > 2 ? parts[1] : null,
          level: fm.level || null,
          cost: fm.cost || null,
          language: fm.language || null,
          // Exact BCP-47 tags for languages in which the learning material is
          // actually available. This is deliberately separate from the prose
          // `language` label: “prompts work in many languages” does not mean
          // the course itself has been translated.
          languages: readInlineList(fm.language_codes),
          // The two browse axes added 2026-07-25: what you will be doing with
          // it, and who made it. Null until the backfill reaches an entry.
          format: fm.format || null,
          madeBy: fm.made_by || null,
          // A catalog row that says "vetted" without saying when asks the
          // reader to trust an invisible process. Ship the date (not the source
          // URL) so every discovery surface can show the evidence already
          // present on the entry page.
          lastChecked: fm.last_checked || null,
          languageChecked:
            readInlineList(fm.language_codes).length > 0
              ? fm.last_checked || null
              : null,
          // Whether this page describes something made elsewhere (it carries a
          // `source:` URL) or is something the hub wrote. /landscape also
          // needs the URL itself: every hub-backed card must expose both the
          // official source and its local explanatory page.
          external: Boolean(fm.source),
          source: fm.source || null,
          // The thing itself, when the evidence `source` is a help article
          // about it rather than the product: Gemini's source is a Google
          // support answer, and every "Open" said "support.google.com"
          // (newcomer judge S3, the last step of the free path). Optional:
          // without it, `source` stays the one address.
          homepage: fm.homepage || null,
          costSource: fm.cost_source || null,
          costNote: fm.cost_note || null,
          position: fm.sidebar_position ? Number(fm.sidebar_position) : null,
          access: fm.access_region
            ? {
                region: fm.access_region,
                regionSource: fm.access_region_source || null,
                // Exact country names are optional. They are most valuable for
                // multi-country programs whose reader-facing region summary
                // says only “47 countries”; the navigator can then name a real
                // country match without flattening all the eligibility caveats
                // into front matter.
                countries: readInlineList(fm.access_countries),
                excludedCountries: fm.access_excluded_countries ? readInlineList(fm.access_excluded_countries) : undefined,
                // Who can apply, from the closed list in
                // plugins/lib/audience.js; [] = not recorded, never "anyone".
                audience: readInlineList(fm.access_audience),
                status: fm.access_status || null,
                account: fm.access_account || null,
                accountSource: fm.access_account_source || null,
                deadline: fm.access_deadline || null,
                deadlineSource: fm.access_deadline_source || null,
              }
            : null,
          accessChecked: fm.access_region ? fm.last_checked || null : null,
        });
      }
      // The market map behind /landscape. data/landscape.json is the single
      // source of map truth (taxonomy + map-only items); 'hub' items are
      // permalink references that inherit every display field from the entry
      // walked above, so the map can never disagree with the page it points
      // at. The merge happens here, at build time, because the alternative —
      // the page joining two payloads at runtime — would ship the join logic
      // to every reader instead of running it once.
      // Shape and invariants are gated by scripts/validate-landscape.mjs;
      // this merge only THROWS on the one error that would otherwise ship a
      // broken tile: a hub reference to a page that does not exist.
      const landscapeFile = path.join(siteDir, 'data', 'landscape.json');
      const logosFile = path.join(siteDir, 'data', 'logos-manifest.json');
      const logoAliasesFile = path.join(
        siteDir,
        'data',
        'logo-brand-aliases.json',
      );
      const logosDir = path.join(siteDir, 'static', 'logos');
      const languageLabels = JSON.parse(
        fs.readFileSync(
          path.join(siteDir, 'src', 'data', 'languageLabels.json'),
          'utf8',
        ),
      );
      const landscapeData = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
      const logoRows = JSON.parse(fs.readFileSync(logosFile, 'utf8')).items;
      const logoBySlug = new Map(logoRows.map((row) => [row.slug, row]));
      const logoAliasData = JSON.parse(
        fs.readFileSync(logoAliasesFile, 'utf8'),
      );
      const logoAliasBySlug = new Map(
        logoAliasData.groups.flatMap((group) =>
          group.items.map((slug) => [slug, group.asset]),
        ),
      );
      const bySlugOnDisk = fs.existsSync(logosDir)
        ? new Set(fs.readdirSync(logosDir))
        : new Set();
      const byPermalink = new Map(entries.map((e) => [e.permalink, e]));

      function logoFor(slug) {
        // Exact product art wins. A reviewed owner-level alias is the only
        // fallback: same-host and fuzzy-name inference mislabelled hosted
        // courses and GitHub projects in earlier bulk runs.
        const resolvedSlug = logoBySlug.has(slug)
          ? slug
          : logoAliasBySlug.get(slug);
        const row = resolvedSlug ? logoBySlug.get(resolvedSlug) : null;
        // The manifest row names the file; the file must exist (the validator
        // enforces both directions — this lookup just refuses to emit a 404).
        return row && bySlugOnDisk.has(row.file) ? `/logos/${row.file}` : null;
      }

      // Cut at a sentence end if there is one in range, else at the last
      // whole word, and only then add an ellipsis. Never mid-word.
      function truncateAtBoundary(text, max) {
        if (text.length <= max) {
          return text;
        }
        const window = text.slice(0, max);
        const sentence = window.lastIndexOf('. ');
        if (sentence > max * 0.6) {
          return window.slice(0, sentence + 1);
        }
        const space = window.lastIndexOf(' ');
        return `${window.slice(0, space > 0 ? space : max).trimEnd()}…`;
      }

      function accessFactsFor(entry) {
        if (!entry.access || !entry.source || !entry.lastChecked) {
          return [];
        }
        const facts = [];
        const add = (kind, value, url = entry.source) => {
          if (value) {
            facts.push({
              kind,
              value,
              url,
              checked: entry.lastChecked,
            });
          }
        };
        add(
          'region',
          entry.access.region,
          entry.access.regionSource || entry.source,
        );
        // The card's own words for the same field (lib/account-words.js),
        // which its fact strip prints right above this fact.
        add(
          'application',
          ACCOUNT_WORDS[entry.access.account],
          entry.access.accountSource || entry.source,
        );
        add(
          'deadline',
          entry.access.deadline,
          entry.access.deadlineSource || entry.source,
        );
        return facts;
      }

      function declaredFactsFor(item) {
        const facts = [...(item.facts || [])];
        const checked = item.linksChecked || item.costEvidence?.checked;
        if (item.license && item.links?.repository && checked) {
          facts.push({
            kind: 'license',
            value: item.license,
            url: item.links.repository,
            checked,
          });
        }
        if (item.openness && checked) {
          facts.push({
            kind: 'software-openness',
            value: item.openness,
            url:
              item.links?.repository ||
              item.links?.documentation ||
              item.homepage,
            checked,
          });
        }
        if (item.modelOpenness && checked) {
          facts.push({
            kind: 'model-openness',
            value: item.modelOpenness,
            url:
              item.links?.documentation ||
              item.links?.repository ||
              item.homepage,
            checked,
          });
        }
        return facts;
      }

      // A row's recorded name language, by row id (see name-languages.json).
      const nameLanguages = {};
      for (const category of landscapeData.categories) {
        for (const sub of category.subcategories) {
          for (const item of sub.items) {
            if (typeof item.nameLanguage !== 'string') continue;
            const id = item.kind === 'hub' ? item.permalink.split('/').filter(Boolean).pop() : item.id;
            nameLanguages[id] = item.nameLanguage;
          }
        }
      }

      const landscape = {
        categories: landscapeData.categories.map((category) => ({
          key: category.key,
          label: category.label,
          description: category.description,
          groups: category.groups,
          subcategories: category.subcategories.map((sub) => ({
            key: sub.key,
            label: sub.label,
            group: sub.group,
            // Reader intents, authored in data/landscape-source/<pillar>/<shelf>.json.
            // A saved query over fields entries already carry, so a new entry
            // lands in the right group with no page edit. See src/lib/shelfIntents.ts.
            intents: sub.intents || null,
            overview: sub.overview || [],
            items: sub.items
              .filter((item) => !isTombstone(item))
              .map((item) => {
                if (item.kind === 'hub') {
                  const entry = byPermalink.get(item.permalink);
                  if (!entry) {
                    throw new Error(
                      `data/landscape.json: hub item ${item.permalink} has no docs entry`,
                    );
                  }
                  const slug = item.permalink.split('/').pop();
                  return {
                    id: slug,
                    name: entry.title,
                    // Truncated: the quick card shows one line, and this
                    // payload ships to every route.
                    // Sentence-aware: slicing at 160 chars ended summaries
                    // mid-word in the card and in the accessible description.
                    summary: entry.description
                      ? truncateAtBoundary(entry.description, 180)
                      : null,
                    primarySourceUrl: entry.source,
                    // The product's own address when the page records one, so
                    // a card's Open goes where the entry page's does; the
                    // source stays among its evidence links.
                    officialUrl: entry.homepage || undefined,
                    costEvidenceUrl: entry.costSource || entry.source,
                    external: false,
                    cost: entry.cost,
                    costNote: entry.costNote,
                    madeBy: entry.madeBy,
                    lastChecked: entry.lastChecked,
                    // Secondary typed links belong to the canonical
                    // landscape row and carry their own verification date.
                    // The front-matter source remains the primary evidence
                    // destination; neither side infers a link type from a URL.
                    linksChecked: item.links
                      ? item.linksChecked
                      : entry.lastChecked,
                    // Lifecycle is NOT the price. A service can be free and
                    // retired, or paid and closing tomorrow. The site already
                    // records this as access_status on entries; the map used
                    // to ignore it, so GitHub Models rendered as plain "Paid"
                    // while its own front matter said `closing` and it
                    // retires 2026-07-30.
                    lifecycle: entry.access ? entry.access.status : null,
                    lifecycleDate: entry.access ? entry.access.deadline : null,
                    lifecycleEvidence: null,
                    logo: logoFor(slug),
                    links: item.links || null,
                    // Learning topics: a map decision (see data/landscape.json),
                    // not a display fact inherited from the page.
                    topics: item.topics || null,
                    scope: item.scope || null,
                    skills: item.skills || null,
                    // What kind of thing this is within its shelf, so a
                    // section page can group instead of listing 75 tiles.
                    track: item.track || null,
                    // The authored sentence saying why this row is a reference
                    // point on the map. Its presence is what draws the tile
                    // larger; the sentence itself is the reason, shown on the
                    // card. Authored on the stub, gated by
                    // validate-landscape.mjs — see LANDMARK RULES there.
                    landmark: item.landmark || null,
                    recommendedFor: item.recommendedFor || null,
                    landmarkReviewed: item.landmarkReviewed || null,
                    // Difficulty, straight from the page's own front matter.
                    // Every learning entry page already carries a curated,
                    // gated `level`; until now the map dropped it, so the one
                    // question a beginner actually asks — "is this for me?" —
                    // had no answer on the page that is supposed to be the map.
                    level: entry.level || null,
                    languageCodes: entry.languages.length > 0
                      ? entry.languages
                      : null,
                    languageChecked: entry.languageChecked,
                    languageEvidenceUrl:
                      entry.languages.length > 0 ? entry.source : null,
                    access: entry.access
                      ? {
                          region: entry.access.region,
                          countries: entry.access.countries,
                          excludedCountries: entry.access.excludedCountries,
                          status: entry.access.status,
                          account: entry.access.account,
                          deadline: entry.access.deadline,
                          audience: entry.access.audience.length
                            ? entry.access.audience
                            : null,
                        }
                      : null,
                    accessChecked: entry.accessChecked,
                    accessEvidenceUrl: entry.access
                      ? entry.access.regionSource ||
                        entry.access.accountSource ||
                        entry.source
                      : null,
                    facts: accessFactsFor(entry),
                    deployment: item.deployment || null,
                    inferenceLocation: item.inferenceLocation || null,
                    adoption: item.adoption || null,
                    ...toolGuideFacts.get(item.permalink),
                    onSite: [{
                      permalink: item.permalink,
                      title: entry.title,
                    }],
                  };
                }
                return {
                  id: item.id,
                  name: item.name,
                  summary: item.summary,
                  officialUrl: item.homepage,
                  costEvidenceUrl: item.costEvidence
                    ? item.costEvidence.url
                    : null,
                  external: true,
                  cost: item.cost,
                  costNote: item.costNote || null,
                  // Who publishes it, from the same made_by vocabulary a hub
                  // page's front matter uses (plugins/lib/made-by.js). Optional
                  // on map-only rows since 2026-09-24; null until an editor
                  // records it, never guessed from the shelf or the name.
                  madeBy: item.madeBy || null,
                  lastChecked: item.costEvidence
                    ? item.costEvidence.checked
                    : null,
                  linksChecked: item.linksChecked || item.added,
                  lifecycle: item.lifecycle || null,
                  lifecycleDate: item.lifecycleDate || null,
                  lifecycleNote: item.lifecycleNote || null,
                  lifecycleEvidence: item.lifecycleEvidence || null,
                  // Evidence links (docs, pricing, repo…). validate-landscape
                  // already required them for some claims — 'open-source' needs
                  // links.repository — so 62 of them were in data/landscape.json
                  // and none reached a reader: the payload dropped the field and
                  // the page could not render what it never received. Kept on
                  // landscape-only tiles. Hub rows can now carry the same
                  // explicit, independently checked link vocabulary.
                  links: item.links || null,
                  topics: item.topics || null,
                  scope: item.scope || null,
                  skills: item.skills || null,
                  track: item.track || null,
                  landmark: item.landmark || null,
                  recommendedFor: item.recommendedFor || null,
                  landmarkReviewed: item.landmarkReviewed || null,
                  level: item.level || null,
                  languageCodes: item.languageCodes || null,
                  languageChecked: item.languageEvidence?.checked || null,
                  languageEvidenceUrl: item.languageEvidence?.url || null,
                  access: item.access
                    ? {
                        region: item.access.region,
                        countries: item.access.countries || [],
                        excludedCountries: item.access.excludedCountries || undefined,
                        status: item.lifecycle || 'check',
                        account: item.access.account,
                        deadline: item.lifecycleDate || null,
                        // Who can apply (plugins/lib/audience.js), optional:
                        // null — not recorded — until an editor reads it off
                        // the eligibility evidence this block already cites.
                        audience: item.access.audience || null,
                      }
                    : null,
                  accessChecked: item.access?.checked || null,
                  accessEvidenceUrl: item.access?.url || null,
                  facts: declaredFactsFor(item),
                  deployment: item.deployment || null,
                  inferenceLocation: item.inferenceLocation || null,
                  adoption: item.adoption || null,
                  logo: logoFor(item.id),
                  // A name match is not proof that a page is about this
                  // entity (Observable, Jupyter, and model/app names produced
                  // false matches). Map-only local references stay absent
                  // until they are explicitly curated.
                  onSite: [],
                };
              }),
          })),
        })),
      };

      // Homepage proof, not another runtime catalogue. Keep this small: the
      // homepage shows the catalogue's real shape and size, but importing the
      // full Landscape payload there would ship megabytes to readers who have
      // not opened the map. Its `index` (each pillar's groups and Featured
      // logos, and the People column) is added further down, once the
      // shelves' pages are known. Until 2026-11-11 it also carried counts for
      // three map cards the homepage no longer draws.
      const landscapeSummary = {
        total: landscape.categories.reduce(
          (sum, category) => sum + category.subcategories.reduce((rows, sub) => rows + sub.items.length, 0),
          0,
        ),
      };

      // One module per shelf, so a section page can host its own scoped
      // landscape without importing the whole map. /docs/learn/courses is the
      // motivating case: the courses shelf alone is 564 of 2,030 entries, and
      // a reader who wants courses should not download tools and compute
      // grants to filter them. Same records, same evidence, same shape as
      // /landscape — only the slice differs.
      // Which shelves have a section page hosting their full evidence.
      // Scanned from the docs themselves so it cannot drift: a page earns its
      // entry by importing that shelf's generated module. /landscape uses this
      // to move map-only evidence bodies off the whole-field map and link to
      // the section page instead, which is what keeps one document viable as
      // the catalogue grows.
      const sectionPageForShelf = {};
      // How good the page currently holding each shelf is: whether it seeds a
      // topic (bad — see below) and how deep its route is (shallower is
      // better). See the comment on the assignment below.
      const shelfPageRank = new Map();
      // Every docs page, with the shelves it mounts, for "Mentioned in:" below.
      // Collected on this walk because it is the one that already resolves
      // mounts correctly; a page that lists a whole shelf is not a mention of
      // any row on it.
      const docPages = [];
      {
        const docsDir = path.join(siteDir, 'docs');
        const walk = (dir) => {
          for (const name of fs.readdirSync(dir)) {
            const full = path.join(dir, name);
            if (fs.statSync(full).isDirectory()) { walk(full); continue; }
            if (!/\.mdx?$/.test(name)) continue;
            const permalink =
              '/docs/' +
              path
                .relative(docsDir, full)
                .replace(/\.mdx?$/, '')
                .split(path.sep)
                .join('/')
                .replace(/\/index$/, '');
            // A page earns a shelf by RENDERING it, not by mentioning it.
            //
            // This used to match the filename anywhere in the file, and that
            // was fine for as long as the only reason to import a shelf module
            // was to hand it to <ShelfLandscape>. It stopped being fine the
            // moment a landing page imported eleven shelves to print their
            // sizes in a chooser: /docs/learn claimed all eleven, and
            // /landscape then deep-linked every entry on them to a page whose
            // body does not contain a single one — 219 broken anchors from one
            // added import. So resolve the import bindings, and count only the
            // ones that reach a <ShelfLandscape>.
            const source = fs.readFileSync(full, 'utf8');
            // A page that seeds a topic is NOT where a deep link should land.
            //
            // `initialTopic` filters the shelf after hydration, so an entry
            // outside that topic is in the server HTML and gone from the page a
            // reader actually sees. Resolving a shelf to such a page sent every
            // deep link for the rest of the shelf to an anchor that vanishes on
            // load. Measured on 2026-09-07: 327 broken anchors — 169 from
            // /learning, 145 from /landscape, 13 from /language-navigator — all
            // of them courses pointing at /docs/learn/courses/ai-and-ml, which
            // seeds machine-learning. With JavaScript OFF they all worked,
            // which is why no static gate saw it.
            //
            // So collect both, and prefer a page that mounts the whole shelf.
            // The rule is plugins/lib/shelf-mounts.js, shared with the
            // pre-build mount check in scripts/validate-landscape.mjs.
            const {rendered, scoped} = shelfMountsIn(source);
            docPages.push({
              permalink,
              file: full,
              title: readFrontmatter(source).title || name.replace(/\.mdx?$/, ''),
              // Only doc-page-links.json below reads this (the /explore pages
              // quote a route page's own one-line description).
              description: readFrontmatter(source).description || null,
              mounts: rendered,
              // Raw targets of the page's AUTHORED links; "Mentioned in:"
              // reads nothing else from the page.
              links: extractMarkdownLinks(source).map((link) => link.target),
            });
            // Among the pages that mount a shelf whole, the shallowest one is
            // its home: /docs/learn/courses over /docs/learn/courses/career-
            // and-regional, which mounts the same data but is a sub-page about
            // something narrower. A deep link should land on the page whose
            // heading matches the shelf, not on a sibling that happens to
            // render it.
            const depth = permalink.split('/').filter(Boolean).length;
            for (const shelfKey of rendered) {
              const seeded = scoped.has(shelfKey);
              const held = sectionPageForShelf[shelfKey];
              if (!held) {
                sectionPageForShelf[shelfKey] = permalink;
                shelfPageRank.set(shelfKey, {seeded, depth});
                continue;
              }
              const current = shelfPageRank.get(shelfKey) ?? {seeded: false, depth: 0};
              const better =
                (current.seeded && !seeded) ||
                (current.seeded === seeded && depth < current.depth);
              if (better) {
                sectionPageForShelf[shelfKey] = permalink;
                shelfPageRank.set(shelfKey, {seeded, depth});
              }
            }
          }
        };
        if (fs.existsSync(docsDir)) walk(docsDir);
      }

      // `routeStart` is DERIVED here, never authored on an entry, and stamped
      // ONCE so the /landscape route module and the per-shelf section modules
      // cannot disagree about it.
      //
      // It records one thing: this shelf's intents block names the entry as a
      // place to start in one of its groups. That is a fact about this site's
      // routing — readable in the config, dateable with `git log -S` — and
      // deliberately not a claim about the world. "Widely used" is the claim
      // about the world, and it still requires a number the provider
      // published, with a date. validate-landscape.mjs rejects `routeStart` in
      // source so an author cannot quietly promote an entry by hand.
      for (const category of landscape.categories) {
        for (const sub of category.subcategories) {
          const startIds = new Set(
            (sub.intents?.groups ?? []).flatMap((group) => group.starts ?? []),
          );
          if (startIds.size === 0) continue;
          for (const item of sub.items) {
            if (startIds.has(item.id)) item.routeStart = true;
          }
        }
      }

      // RELATIONSHIPS — "By <person>", "Learn it:", "Evidence:", "Replaced by",
      // "Mentioned in:", "On the Hub:" and the old-bookmark forwards. Derived
      // by plugins/lib/relationships.js, a pure function of these inputs that
      // scripts/test-relationships.mjs drives with a fixture; see the note at
      // its top for the rules and why they live there rather than here. What
      // it returns is stamped onto the SAME item objects the /landscape
      // module, the shelf modules and the learning projection below all read,
      // so the three surfaces cannot disagree about an edge.
      //
      // The registry is read with an existence check: it is new on
      // 2026-09-18, and a checkout without it has nothing to forward, not a
      // broken build. The people file is required, as it is by the rest of
      // the site.
      const retiredFile = path.join(siteDir, 'data', 'retired-ids.json');
      const {rowFields, peopleWorks, peopleCovers, retiredAliases} = deriveRelationships({
        landscape,
        rawLandscape: landscapeData,
        people: JSON.parse(
          fs.readFileSync(path.join(siteDir, 'data', 'people.json'), 'utf8'),
        ).people,
        registry: fs.existsSync(retiredFile)
          ? JSON.parse(fs.readFileSync(retiredFile, 'utf8'))
          : {},
        docPages,
        docsDir,
        sectionPageForShelf,
      });
      for (const category of landscape.categories) {
        for (const sub of category.subcategories) {
          for (const item of sub.items) {
            const fields = rowFields.get(item.id);
            if (fields) Object.assign(item, fields);
          }
        }
      }

      const shelfModules = landscape.categories.flatMap((category) =>
        category.subcategories.map((sub) => ({
          key: sub.key,
          data: {
            key: sub.key,
            label: sub.label,
            categoryKey: category.key,
            categoryLabel: category.label,
            group: sub.group,
            intents: sub.intents || null,
            items: sub.items,
          },
        })),
      );

      // Authored entry pages already feed the Language and Opportunity
      // Navigators through `entries`. A directory-only row historically could
      // not participate even when its official evidence named an exact
      // language or country. Add only rows carrying the new structured,
      // evidence-gated fields; the rest remain honest unclassified cards.
      const navigatorGroupForShelf = {
        'model-api-access': 'model-apis',
        'cloud-compute-gpu': 'cloud-compute',
        'sponsored-training': 'free-training',
        // Split off sponsored-training on 2026-09-24; still training, so
        // the Navigator keeps answering these rows as 'learn'.
        'bootcamps-apprenticeships': 'free-training',
      };
      const mapNavigatorEntries = landscape.categories.flatMap((category) =>
        category.subcategories.flatMap((sub) =>
          sub.items
            .filter(
              (item) =>
                item.external &&
                ((item.languageCodes?.length ?? 0) > 0 || item.access),
            )
            .map((item) => ({
              title: item.name,
              description: item.summary || null,
              // Every entry has a tile on the map, so either destination
              // would work. The section page is preferred because it shows the
              // row in the company of its own shelf, with the filters that
              // narrow it — the map shows one tile among 2,700.
              // (This used to say the map held only guide-backed entries. That
              // was true for part of one day and is not the reason now.)
              permalink: sectionPageForShelf[sub.key]
                ? `${sectionPageForShelf[sub.key]}#shelf-entry-${item.id}`
                : `/landscape?q=${encodeURIComponent(item.name)}`,
              section: category.key === 'resources' ? 'learn' : category.key,
              group: navigatorGroupForShelf[sub.key] || sub.key,
              // What the row IS decides what it answers on the Navigator
              // ("What do you need?", plugins/lib/navigator-need.js).
              ...(category.key === 'opportunities'
                ? {shelf: sub.key, shelfGroup: sub.group}
                : {}),
              level: item.level || null,
              cost: item.cost || null,
              language: item.languageCodes?.length
                ? item.languageCodes
                    .map((code) => languageLabels[code] || code)
                    .join(', ')
                : null,
              languages: item.languageCodes || [],
              format: null,
              madeBy: item.madeBy || null,
              external: true,
              lastChecked: item.lastChecked || item.linksChecked || null,
              languageChecked: item.languageChecked || null,
              accessChecked: item.accessChecked || null,
              position: null,
              // The navigator's contract is a list: [] when who can apply is
              // not recorded, exactly as an authored page without
              // access_audience projects.
              access: item.access
                ? {...item.access, audience: item.access.audience || []}
                : null,
              // Where its pick, start and way-of-working notes are filed
              // (rowNotes below); dropped once they are added.
              notesKey: `row:${item.id}`,
            })),
        ),
      );
      // Sorted HERE, once, in Node — never again in the browser.
      //
      // WHY: /language-navigator used to sort this list by title on render.
      // Node bundles one ICU and Chromium bundles another, and the two order
      // CJK titles differently: at 213 multilingual entries, three rows moved
      // (Node put 极客时间 before 東京大学…, Chromium the reverse). The server
      // HTML and the browser's first render therefore disagreed, React 19
      // reported hydration error #418 on every load, and regenerated the
      // whole list client-side. A build-time order cannot disagree with
      // itself. Do not re-sort a projection of this array during render.
      // An authored Opportunities page answers "What do you need?" by the
      // shelf its landscape row sits on, not by its docs folder: a page kept
      // in students/ whose row moved to competitions follows the row.
      // A Tools page carries its shelf too (2026-10-17), for one question
      // its folder cannot answer: Cursorless lives in docs/tools/editors/
      // and its row on the voice, screen-reader and switch-input shelf, and
      // a tool built for one way of working is never the Navigator's pick
      // for everyone (isAssistiveInputRoute in src/data/opportunityFilters.ts).
      const hubShelf = new Map();
      for (const category of landscapeData.categories) {
        if (category.key !== 'opportunities' && category.key !== 'tools') continue;
        for (const sub of category.subcategories) {
          for (const item of sub.items) {
            if (item.kind === 'hub') hubShelf.set(item.permalink, {shelf: sub.key, shelfGroup: sub.group});
          }
        }
      }
      // WHERE TO START (2026-10-27). Every "start here" the Navigators show
      // comes from one function (suggestedStarts in
      // plugins/lib/navigator-need.js), and it reads three things a row's
      // landscape record holds and the navigator rows did not carry:
      //   - a Featured row: `landmark`, `recommendedFor` and
      //     `landmarkReviewed`, exactly as the record has them;
      //   - a shelf's suggested starting point: the group of its shelf's intents that
      //     names it in `starts`, that group's question, and its place in the
      //     map's order of starts (shelves, then groups, then starts);
      //   - `assistive`: the row is mainly about coding with a disability
      //     (its first topic), so it is never the one start for everyone.
      // Read from the raw data/landscape.json, where a hub row is keyed by
      // its permalink (as hubShelf above) and a map row by its id. Each field
      // is added only where it says something, so the projections grow by a
      // few hundred rows' worth, not by three nulls on every row.
      const rowNotes = new Map();
      const noteKey = (item) => (item.kind === 'hub' ? `page:${item.permalink}` : `row:${item.id}`);
      let startRank = 0;
      for (const category of landscapeData.categories) {
        for (const sub of category.subcategories) {
          const startOf = new Map();
          for (const group of sub.intents?.groups ?? []) {
            for (const id of group.starts ?? []) {
              if (!startOf.has(id)) {
                startOf.set(id, {group: `${sub.key}/${group.key}`, question: group.question, rank: startRank});
              }
              startRank += 1;
            }
          }
          for (const item of sub.items) {
            if (isTombstone(item)) continue;
            const id = item.kind === 'hub' ? item.permalink.split('/').pop() : item.id;
            const note = {};
            if (item.landmark && item.recommendedFor) {
              note.landmark = item.landmark;
              note.recommendedFor = item.recommendedFor;
              note.landmarkReviewed = item.landmarkReviewed || null;
            }
            if (startOf.has(id)) note.start = startOf.get(id);
            if ((item.topics ?? [])[0] === 'coding-with-a-disability') note.assistive = true;
            if (Object.keys(note).length > 0) rowNotes.set(noteKey(item), note);
          }
        }
      }
      const notesForPage = (permalink) => rowNotes.get(`page:${permalink}`) ?? {};
      const navigatorEntries = [
        ...entries.map((entry) =>
          entry.section === 'opportunities' || entry.section === 'tools'
            ? {
                ...entry,
                ...(hubShelf.get(entry.permalink) ?? {shelf: null, shelfGroup: null}),
                ...notesForPage(entry.permalink),
              }
            : {...entry, ...notesForPage(entry.permalink)},
        ),
        ...mapNavigatorEntries.map(({notesKey, ...entry}) => ({...entry, ...(rowNotes.get(notesKey) ?? {})})),
      ].sort((a, b) => a.title.localeCompare(b.title, 'en'));

      // The learning map at /learning asks one question across all twelve
      // resource shelves at once — "free, newcomer, in Spanish" spans six of
      // them — which no per-shelf view can answer. It is a PROJECTION, not a
      // catalogue: every row here is the same row the shelf pages render,
      // narrowed to the fields that map needs. Nothing is authored for it, so
      // adding, editing or retiring a resource in data/landscape-source
      // updates it with no second edit.
      //
      // Why a projection rather than importing the twelve shelf modules: they
      // total ~1.9 MB, most of it `facts` and `costNote` prose the map never
      // shows. This is under a quarter of that. The card links out to the
      // entry's own row on its shelf page for the evidence.
      const learningShelves = landscape.categories
        .filter((category) => category.key === 'resources')
        .flatMap((category) =>
          category.subcategories.map((sub) => ({
            key: sub.key,
            label: sub.label,
            group: sub.group,
            // The shelf's OWN routes — the questions its page and chooser
            // already ask — so /learning's Kind axis can split a 361-tile
            // wall into the same sub-groups instead of one alphabetical run
            // (res-structured audit P3, 2026-09-24). Only what the split
            // needs: no note, no href (a route that sends the reader to a
            // guide is a page decision, not a sub-group).
            intents: sub.intents
              ? {
                  restLabel: sub.intents.restLabel,
                  groups: (sub.intents.groups ?? []).map((group) => ({
                    key: group.key,
                    question: group.question,
                    hint: group.hint || null,
                    match: group.match,
                    starts: group.starts?.length ? group.starts : null,
                  })),
                }
              : null,
          })),
        );
      const officialLearning = officialLearningIds(landscape,
        JSON.parse(fs.readFileSync(path.join(siteDir, 'data', 'entities.json'), 'utf8')).entities);
      const learningItems = landscape.categories
        .filter((category) => category.key === 'resources')
        .flatMap((category) =>
          category.subcategories.flatMap((sub) =>
            sub.items
              .filter((item) => isLive(item))
              .map((item) => ({
                id: item.id,
                name: item.name,
                summary: item.summary,
                // A hub row's address is its page's `source`, projected as
                // primarySourceUrl, not officialUrl. Reading only officialUrl
                // left 113 rows with no link to the resource, 25 of them
                // Featured rows (CS50x, freeCodeCamp, fast.ai, the Odin
                // Project…), whose one link then sat in a small footer
                // 1,300-1,670px down their guide page. A hub guide under
                // /docs/tools is this site's own advice, whose `source` is
                // evidence, not a destination, so it keeps no Open link. The
                // guide's address is in onSite: a resource row's own
                // permalink is its shelf anchor, which never starts with
                // /docs/tools/ (the first version tested that, and
                // "Choosing an open coding model" opened ollama.com/library).
                url:
                  item.officialUrl ||
                  (item.external ||
                  (item.onSite ?? []).some((page) => String(page.permalink ?? '').startsWith('/docs/tools/'))
                    ? null
                    : item.primarySourceUrl || null),
                shelf: sub.key,
                topics: item.topics || [],
                level: item.level || null,
                cost: item.cost || null,
                // What a free-to-read resource costs to run, when it does
                // (paid API credits, a card for a cloud account). One line,
                // printed beside the cost label on the card.
                costNote: item.costNote || null,
                // What kind of thing it is within its shelf: the field most of
                // the shelves' routes match on, so the Kind axis can split a
                // shelf into its own route sub-groups (shelfIntents matcher).
                track: item.track || null,
                // Who publishes it — a hub row's front-matter made_by, a
                // map-only row's madeBy — for the "Published by" filter and so
                // "university" and "government" search by meaning rather than
                // by whichever shelf label happens to contain the word.
                madeBy: item.madeBy || null,
                ...(officialLearning.has(item.id) ? {official: true} : {}),
                langs: item.languageCodes || [],
                skills: item.skills || [],
                logo: item.logo || null,
                // This row's own guide, when it has one. Only a hub row does;
                // every map-only row carries an empty array, which shipped as
                // `"onSite":[]` on ~1,450 rows of a route chunk sitting close
                // to its ceiling, for a card that renders nothing from it.
                onSite: item.onSite?.length ? item.onSite : null,
                // The relationship fields derived above, projected
                // unchanged: who makes it, which tools it is about, and which
                // of our guides link it. The shelf modules carry the same
                // arrays on the same objects.
                by: item.by || null,
                byMore: item.byMore || null,
                aboutRows: item.aboutRows || null,
                // Left out until 2026-09-18, which broke the promise above:
                // the Hugging Face MCP Course read "Mentioned in: MCP
                // servers & registries" on /landscape and on its shelf page,
                // and nothing here, so a learner who arrived by /learning was
                // the one reader without the way back to the guide. Capped
                // at three per row upstream; only map-only rows carry it.
                mentionedIn: item.mentionedIn || null,
                lifecycle: item.lifecycle || null,
                // The day a dated window closes or a cohort starts, and what
                // it means, so a tile says "Closes 19 Dec" and later "Date
                // passed" as the Landscape's tile for the same row does, and
                // the card prints the date. Until 2026-10-17 this map said
                // only "Has a deadline", for Code in Place 19 days after it
                // closed (promises P2, visual D4). On dated rows only: a few
                // dozen of 1,855.
                lifecycleDate: DATED_LIFECYCLES.has(item.lifecycle) ? item.lifecycleDate || null : null,
                lifecycleNote: DATED_LIFECYCLES.has(item.lifecycle) ? item.lifecycleNote || null : null,
                checked: item.lastChecked || null,
                // The shelf's OWN answer to "where do I start for this
                // question", authored in its intents block and already used by
                // ShelfRoutes. Carried through so the map can draw those rows
                // a little larger without inventing a ranking of its own.
                // "A whole course, one lesson, or a place to browse" is the
                // question a learner asks before subject or level, and the
                // Landscape already records it on 3,149 of 3,151 resources.
                // Projected, not invented.
                scope: item.scope || null,
                routeStart: item.routeStart || null,
                // Why this entry is a reference point, authored on the row in
                // data/landscape-source. Separate from `routeStart` on
                // purpose: routing is a fact about a shelf's own intents
                // block, and a landmark is a judgement about the entry, so it
                // holds whichever axis the reader groups by.
                landmark: item.landmark || null,
                recommendedFor: item.recommendedFor || null,
                // Where this row lives on the shelf that owns it, so the map
                // can hand the reader to the evidence instead of copying it.
                permalink: sectionPageForShelf[sub.key]
                  ? `${sectionPageForShelf[sub.key]}#shelf-entry-${item.id}`
                  : null,
              })),
          ),
        );

      const omitNulls = (_key, value) => value === null ? undefined : value;

      // WHERE EVERY ROW LIVES NOW: {sectionPage: [ids]}, for the one moment a
      // page needs it — a #shelf-entry-<id> anchor that matched nothing.
      //
      // <page>#shelf-entry-<id> is keyed by PAGE, and it changes when a row's
      // shelf is mounted by another page: measured 2026-09-24,
      // /docs/learn/courses#shelf-entry-academia-portugal-digital (the row is
      // on learning-platforms, at /docs/learn/where-to-learn) found no target
      // and forwarded nowhere, while same-page retired forwarding and the
      // /docs/tools HashForward both worked. Nothing is authored: it is
      // derived from sectionPageForShelf, so it cannot go stale, and it
      // covers every future move whose destination another page mounts.
      //
      // Deferred, never route payload: ShelfLandscape and HashForward import
      // it (webpackChunkName "row-homes", DEFERRED_CHUNKS in validate-build)
      // only on a miss, so a normal visit fetches nothing. Grouped by page
      // because the page strings would otherwise repeat 3,244 times: ~84 KiB
      // raw, ~30 KiB gzip as measured in the mechanics audit. Tombstones are
      // on no page; a lifecycle-retired row still renders and is included.
      const rowHomes = {};
      for (const category of landscape.categories) {
        for (const sub of category.subcategories) {
          const home = sectionPageForShelf[sub.key];
          if (!home) continue;
          if (!rowHomes[home]) rowHomes[home] = [];
          for (const item of sub.items) rowHomes[home].push(item.id);
        }
      }
      const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
      const rowHomesSorted = Object.fromEntries(
        Object.keys(rowHomes)
          .sort(byCodeUnit)
          .map((home) => [home, [...new Set(rowHomes[home])].sort(byCodeUnit)]),
      );

      // What a cohort's date is, read once here as the Opportunities pages
      // read it (plugins/lib/dated-windows.js, the record's own note), and
      // whether it was already behind the catalogue's last update — so
      // /landscape and every shelf page say "Apply by 1 Dec", "Starts 30 Nov"
      // or "Closed 1 Nov 2026", where they said "Starts on set dates" of a
      // programme whose applications had closed (final review, 2026-11-12).
      // The catalogue's newest change day, never a build clock: a rebuild
      // with no data change writes the same bytes. On the item objects
      // themselves, so the shelf modules (same objects) carry it too; a
      // cohort without a day carries nothing and keeps the generic words.
      {
        const updated = newestChange({
          raw: JSON.parse(fs.readFileSync(landscapeFile, 'utf8')),
          landscape,
          registry: fs.existsSync(retiredFile) ? JSON.parse(fs.readFileSync(retiredFile, 'utf8')) : {},
        });
        for (const category of landscape.categories) {
          for (const sub of category.subcategories) {
            for (const item of sub.items) {
              const day = item.lifecycle === 'cohort' ? isoDay(item.lifecycleDate) : null;
              if (!day) continue;
              const means = cohortDateMeans(noteFor(item), day);
              if (means) item.cohortMeans = means;
              if (updated && day < updated) item.cohortPassed = true;
            }
          }
        }
      }

      // Label and live count per shelf, and nothing else.
      //
      // The two pillar landing pages (/docs/learn, /docs/opportunities) show a
      // chooser: one row per shelf, with the number of entries it holds. That
      // is the single most useful thing to know before clicking, and it is
      // counted here rather than typed so it cannot go stale.
      //
      // Counting it needed a count, but importing shelf-*.json to get one
      // shipped every summary, fact, topic and permalink of every item into
      // the reader's browser: 3.1 MB of JavaScript on /docs/learn and 2.4 MB
      // on /docs/opportunities, to render ten rows of a name, a number and a
      // sentence. Neither page renders any of those records — both say so:
      // "this page routes to them and carries no inventory of its own."
      //
      // The retired filter must stay identical to the one ShelfIndex used to
      // apply itself, or the numbers move — isLive, from row-state.js, which
      // on these projected rows (no tombstone reaches them) is exactly that.
      const shelfSummaries = Object.fromEntries(
        shelfModules.map((shelf) => [
          shelf.key,
          {
            key: shelf.key,
            label: shelf.data.label,
            count: shelf.data.items.filter((item) => isLive(item)).length,
          },
        ]),
      );

      // THE FACT PROSE IS THE PAYLOAD. Measured 2026-09-08 on the built
      // route chunk: the whole landscape module is 1,410 KiB gzip, and 789 KiB
      // of that is the text of `facts` — prose the map itself never displays
      // for these entries, because their cards defer to a section page.
      // In-page search needs only its token weights; Compare uses metadata.
      //
      // Stripping the STRUCTURE instead was measured and rejected: it saves
      // 8% (1,410 -> 1,291 KiB gzip), because gzip already collapses 3,147
      // repetitions of the same keys. Only the prose is incompressible.
      //
      // So deferred entries ship a count and a shared check date — all their
      // cards ever render — and their full facts remain a build-side artifact
      // for Explore, dated pages and projection checks. A smaller residual-token
      // index serves browser search. Compare uses only visible card metadata;
      // full evidence stays on the server-rendered section page, including
      // without JavaScript. This is a local build artifact, not an API.
      const landscapeFacts = {};
      // NOT a mutation of `landscape`. shelfModules above holds the SAME item
      // objects by reference (items: sub.items), and those become the section
      // pages that carry the deferred evidence — emptying facts in place would
      // delete the very copy this split relies on. Build a separate slim tree.
      const landscapeSlim = {
        categories: landscape.categories.map((category) => ({
          ...category,
          subcategories: category.subcategories.map((sub) => ({
            ...sub,
            // A guide's account and age are for its shelf's compare dialog
            // (toolGuideFacts above); /landscape's tree does not carry them.
            items: sub.items.map(({age: _age, accessAccount: _accessAccount, ...item}) => {
              const facts = item.facts || [];
              const deferred =
                item.external && sectionPageForShelf[sub.key] && facts.length > 0;
              if (!deferred) return item;
              landscapeFacts[item.id] = facts;
              const dates = [...new Set(facts.map((fact) => fact.checked))];
              return {
                ...item,
                facts: [],
                factsCount: facts.length,
                factsChecked: dates.length === 1 ? dates[0] : null,
              };
            }),
          })),
        })),
      };

      // The homepage's "Browse the catalogue" index (plugins/lib/home-index.js):
      // each pillar's groups with the Landscape's own counts and up to eight
      // Featured logos, and the People column. Here, not where the summary is
      // first made: a Featured row's page (`onSite`) and the shelves' section
      // pages are known only now. Still a few KB — the homepage imports this.
      landscapeSummary.index = {
        pillars: homePillars(landscape, sectionPageForShelf),
        people: readHomePeople(siteDir),
        communities: shelfDoor(landscape, sectionPageForShelf, 'communities-networks'),
        forums: shelfDoor(landscape, sectionPageForShelf, 'forums-qa'),
        organizations: JSON.parse(
          fs.readFileSync(path.join(siteDir, 'data', 'entities.json'), 'utf8'),
        ).entities.length,
      };

      // Reuse the vocabulary's existing TS bridge rather than retyping topic
      // labels. Residuals use exactly the browser matcher's weighted fields.
      const landscapeSearch = buildLandscapeSearchIndex(
        landscape, landscapeFacts, readExploreVocab(siteDir).topicLabels,
      );

      await Promise.all([
        actions.createData('entries.json', JSON.stringify(entries)),
        actions.createData(
          'shelf-section-pages.json',
          JSON.stringify(sectionPageForShelf),
        ),
        ...shelfModules.map((shelf) =>
          actions.createData(
            `shelf-${shelf.key}.json`,
            JSON.stringify(shelf.data, omitNulls),
          ),
        ),
        actions.createData(
          'navigator-entries.json',
          // Keep nulls here: the shared MaterialEntry contract deliberately
          // distinguishes an unclassified access route (`null`) from a
          // structured one, and navigator filters are written against that
          // explicit shape.
          JSON.stringify(navigatorEntries),
        ),
        // Each navigator ships only the rows it can ever show (2026-09-24:
        // both used to import all of navigator-entries.json, ~257 KiB gzip,
        // and crossed the route-chunk ceiling once access and language
        // records grew). Same rows, same shape; the filters are the pages'
        // own first filters, and test-navigator-projection holds them equal.
        actions.createData(
          'language-navigator-entries.json',
          JSON.stringify(
            navigatorEntries.filter((entry) =>
              entry.languages.some((code) => code !== 'en'),
            ),
          ),
        ),
        actions.createData(
          'opportunity-navigator-entries.json',
          JSON.stringify(
            navigatorEntries.filter(
              (entry) => entry.access !== null || entry.section === 'opportunities',
            ),
          ),
        ),
        actions.createData(
          'learning-index.json',
          JSON.stringify({shelves: learningShelves, items: learningItems}, omitNulls),
        ),
        actions.createData(
          'learning-transport.json',
          JSON.stringify(encodeCatalogueTransport(
            JSON.parse(JSON.stringify({shelves: learningShelves, items: learningItems}, omitNulls)),
            'learning',
          )),
        ),
        // {languageKey: entries} over exactly the rows /learning filters, so
        // /people's "Courses, videos and docs in <language> on the learning
        // landscape (n)" promises the number that page then shows. From the
        // projection rather than data/landscape.json: a hub row's languages
        // live in its page's front matter, which only this build reads.
        actions.createData(
          'learning-language-counts.json',
          JSON.stringify(countByLanguage(learningItems, (item) => item.langs)),
        ),
        actions.createData(
          'shelf-summaries.json',
          JSON.stringify(shelfSummaries),
        ),
        actions.createData('tag-counts.json', JSON.stringify(tagCounts)),
        actions.createData(
          'landscape-summary.json',
          JSON.stringify(landscapeSummary),
        ),
        // React already treats every nullable display field as optional. Do
        // not ship thousands of repeated `field:null` pairs in the route-only
        // module; omitting them changes neither filtering nor the complete SSR
        // evidence cards.
        actions.createData(
          'landscape.json',
          JSON.stringify(landscapeSlim, omitNulls),
        ),
        actions.createData(
          'landscape-transport.json',
          JSON.stringify(encodeCatalogueTransport(
            JSON.parse(JSON.stringify(landscapeSlim, omitNulls)),
            'landscape',
          )),
        ),
        // {tracks, field, plates}: the Landscape's layout, decided here from
        // entry counts (plugins/lib/plate-layout.js) — the field map's
        // proportions and where each shelf's box sits in its group's plate at
        // each width — so the browser measures nothing and nothing moves
        // when the page hydrates.
        actions.createData(
          'landscape-atlas.json',
          JSON.stringify(buildAtlasLayout(landscapeSlim)),
        ),
        actions.createData(
          'landscape-facts.json',
          JSON.stringify(landscapeFacts),
        ),
        actions.createData(
          'landscape-search-tokens.json',
          JSON.stringify(landscapeSearch),
        ),
        actions.createData('row-homes.json', JSON.stringify(rowHomesSorted)),
        // [{permalink, title, description, section, mountsShelf, rowIds}] for
        // every docs page: the rows it LINKS, uncapped, by the same rules as
        // "Mentioned in:" above (resolveDocPageLinks over the same docPages).
        // A build input for plugins/explore-pages.js only — no route imports
        // it. See plugins/lib/doc-page-links.js.
        actions.createData(
          'doc-page-links.json',
          JSON.stringify(
            buildDocPageLinks({
              docPages,
              pageLinks: resolveDocPageLinks({
                rowsById: indexRows(landscape, landscapeData),
                docPages,
                docsDir,
              }),
            }),
          ),
        ),
        // {personId: [{id, name, href}]} for the people who declare `works`,
        // and nobody else. /people imports it for the open card's "On the Hub:"
        // line; plugins/people-evidence.js reads the same file at postBuild for
        // the appendix, so the two cannot resolve an id differently.
        actions.createData('people-works.json', JSON.stringify(peopleWorks)),
        // {personId: [{id, name, href}]}: the tools each person's work covers
        // (`covers`), for the open card's "Tools they cover" and /people?tool=.
        actions.createData('people-covers.json', JSON.stringify(peopleCovers)),
        // {landscape: {oldId: liveId}, people: {oldId: liveId}, shelves:
        // {'<pillar>/<old>': '<pillar>/<live>'}} — read only by the hash
        // handlers and /learning's ?kind= reader; see the note where it is built.
        actions.createData('retired-aliases.json', JSON.stringify(retiredAliases)),
        // {rowId: BCP-47 code} for the rows that record the language their
        // NAME is written in (`nameLanguage`, data/landscape-source). Read by
        // src/components/EntryName, which every surface uses to draw a row's
        // name and which already receives the row id, so the field reaches
        // every surface without each projection carrying it. Tiny: the
        // handful of names src/lib/nameLanguage.ts cannot settle alone.
        actions.createData('name-languages.json', JSON.stringify(nameLanguages)),
        // {shelfKey: icon name}: what a row without a logo draws in its plate
        // (src/lib/entryGlyph.ts). A shelf's own `glyph`, else its group's in
        // the manifest, so a new shelf has one without a code edit;
        // validate-landscape keeps every name one src/css/shelf-glyphs.css draws.
        actions.createData(
          'shelf-glyphs.json',
          JSON.stringify(
            Object.fromEntries(
              landscapeData.categories.flatMap((category) =>
                category.subcategories.map((sub) => [
                  sub.key,
                  sub.glyph ?? category.groups.find((group) => group.key === sub.group)?.glyph ?? null,
                ]),
              ),
            ),
          ),
        ),
      ]);
    },
  };
};
