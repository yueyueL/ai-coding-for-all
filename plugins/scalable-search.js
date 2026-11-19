const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {encodeSearchTransport, transportFilename} = require('./lib/search-transport');
const {FORMAT, SEARCH_SIZES_FILE, SEARCH_STAGES_FILE, LEGACY_SEARCH_SIZES_FILE, LEGACY_SEARCH_STAGES_FILE} = require('./lib/search-transport-names');
const {searchTransportStamp} = require('./lib/search-transport-stamp');
const {searchBodyDocument} = require('./lib/search-body-prose');
const {cjkBigrams} = require('./lib/search-cjk');
const {KIND_CODES, kindForRow, kindForUrl, factForRow, personLine, searchKindContext} = require('./lib/search-kinds');
const {glossaryTerms, addGlossaryDefinitions} = require('./lib/search-glossary');

const lunr = require('lunr');
// A tombstone (status "retired") is on no reader-facing surface; a
// lifecycle-retired row is, with its lifecycle line, so search keeps it. See
// the consumer matrix in plugins/lib/row-state.js.
const {isTombstone} = require('./lib/row-state');
const searchLocal = require('@easyops-cn/docusaurus-search-local');
const {buildIndex} = require(
  '@easyops-cn/docusaurus-search-local/dist/server/server/utils/buildIndex.js',
);

// Trim punctuation off a token's edges without deleting the token.
//
// lunr's own trimmer is `s.replace(/^\W+/, '').replace(/\W+$/, '')`, and JS
// `\W` means "not [A-Za-z0-9_]" — every letter outside the ASCII range counts
// as punctuation to it. So the shipped trimmer does this:
//
//     Andre'                -> andre'      (fine)
//     André                -> andr        the accent is eaten
//     Ángel                -> ngel        the first letter is eaten
//     Özkaya               -> zkaya       the first letter is eaten
//     Kılıç                -> kıl         the last letter is eaten
//     宝玉                  -> ''          the whole name disappears
//
// A name is only trimmed at its EDGES, which is why Münch and Böckeler
// survive and André and Ángel do not: the accent has to be first or last to
// be destroyed. Every wholly non-Latin name collapses to the empty string and
// lands in one giant posting list — which is exactly the term
// trimMatchPositions has to filter out below.
//
// HOW MUCH THIS ACTUALLY COSTS, measured rather than assumed. 206 of 998 names
// carry a non-ASCII character; the trimmer alters 160 of them. But the shipped
// worker also queries at editDistance 1, which rescues most damaged LATIN
// names on its own: against an index built with lunr's own trimmer, "ángel"
// still returns Miguel Ángel Durán, and so do "andré" and "özkaya". So the
// real damage is concentrated in the scripts fuzzy matching cannot reach.
// Typing the non-ASCII word of one's own name: 147 people unreachable before
// this trimmer, 13 after — 134 rescued, of which exactly ONE (Esad Kılıç, where
// the dotless ı puts it beyond edit distance 1) is accented Latin.
//
// This replacement does the same job with Unicode letter/number classes, so
// it strips real punctuation and keeps real letters. On ASCII input it is
// identical to lunr's: "hello," "(paren)" "--dash--" "x_y" "C++" ".NET"
// "don't" "3.14" "e.g." all trim byte-for-byte the same way.
//
// INDEX SIDE ONLY, and that is enough. lunr keeps two pipelines: `pipeline`
// runs when a document is indexed, `searchPipeline` when a query is parsed,
// and only the search pipeline is serialised into the index file. The search
// pipeline is the stemmer alone -- it never trimmed -- so the browser already
// sends untrimmed query terms and no client change is needed. Verified by
// sweeping all 1,755 terms the old index held: none returns fewer results.
// \p{M} (combining marks) belongs in the keep-set, not just letters and
// digits. Thai writes tone marks and vowel signs as separate combining
// characters, so เอกนรินทร์ ends in U+0E4C and a letters-only rule shaves it
// off — the same class of bug one script further along. Arabic diacritics,
// Devanagari matras, Hebrew niqqud and any decomposed (NFD) Latin accent are
// all marks too. ASCII has no marks, so this changes nothing for English.
const unicodeTrimmer = function unicodeTrimmer(token) {
  return token.update((value) =>
    value.replace(/^[^\p{L}\p{N}\p{M}_]+/u, '').replace(/[^\p{L}\p{N}\p{M}_]+$/u, ''),
  );
};
lunr.Pipeline.registerFunction(unicodeTrimmer, 'unicodeTrimmer');
// `lunr()` reads lunr.trimmer when it builds each index, so assigning here
// covers both this plugin and scripts/test-search-benchmark.mjs, which builds
// the index through the same buildIndex().
lunr.trimmer = unicodeTrimmer;

// The navbar searches the reader's current pillar first, so opening search
// does not require downloading the complete corpus. The /search page keeps an
// "Everywhere" option backed by the complete root index.
const SEARCH_CONTEXTS = Object.freeze([
  {label: 'Start here', path: 'docs/start-here'},
  {label: 'Handbook', path: 'docs/handbook'},
  {label: 'Tutorials', path: 'docs/tutorials'},
  {label: 'Skills', path: 'docs/skills'},
  {label: 'Tools', path: 'docs/tools'},
  {label: 'Learning resources', path: 'docs/learn'},
  {label: 'Opportunities', path: 'docs/opportunities'},
  {label: 'Help & contribute', path: 'docs/help'},
]);

const NAVIGATION_SECTION_TITLES = new Set([
  'Further reading',
  'Next',
  'Next step',
  'Related',
  'Related learning',
  'See also',
]);

// The root "Everywhere" index is the expensive fallback; navbar searches use
// the complete per-section shards. Keep unusually long body sections useful
// for discovery without copying several thousand characters from one heading
// into the global download. Titles, descriptions and headings stay complete,
// and section shards retain the full body. The limit is measured against the
// frozen search benchmark rather than treated as a prose-writing constraint.
//
// MEASURED 2026-10-17: what the root index could lose with the benchmark
// byte-identical. It is 2,692 KiB gzip, and 2,034 KiB of that is the body
// partition (657 KiB stored text, 554 KiB field vectors, 821 KiB postings).
// Nothing inside it can go without moving a ranking or breaking a snippet:
// the stored text has no whitespace runs to collapse; dropping each body
// row's `u` saves 19 KiB and the worker and both search boxes read it; the
// postings already keep one position per term (trimMatchPositions), and the
// excerpt is built from that one; the vectors are already rounded to three
// places by lunr. The real cut is a SECOND, lighter file for the navbar on
// routes outside the docs: the root index without its body partition is 659
// KiB (titles alone 424 KiB), about 3.4 s instead of 13.5 s at 1.6 Mbps, and
// /search and this benchmark would keep reading this file, unchanged. It is
// not done, because it changes what the dropdown can find — a phrase that is
// only in a page's text would stop suggesting anything — and no frozen
// corpus measures the dropdown. Measure the dropdown's recall on the frozen
// corpora with and without bodies first; the dropdown already sends Enter on
// "No results" to /search, which would carry the rest.
const GLOBAL_BODY_DOCUMENT_MAX_CHARS = 1800;

// The search vocabulary is data: data/search-aliases.json, read by this
// plugin since 2026-11-01 (until then SEMANTIC_SEARCH_ALIASES and
// SYNTHETIC_SEARCH_PAGES were written out here). That file's `comment` says
// what each part is and why it is frozen; each group's `note` says when and
// why its routes were added.
//
//   docs   a docs page's path → phrases that do not naturally occur in its
//          title: a controlled vocabulary, not stored learner questions. The
//          display document keeps its authored title; only the generated
//          Lunr title field receives these terms.
//   pages  a page the upstream docs index does not see (a React page or a
//          generated route), as one title document in the complete index;
//          it stays out of the pillar shards, as no docs pillar owns it.
//   rows   a map-only catalogue row's id → the names it goes by in another
//          language or before a rename, that its name does not carry
//          (none at present: the first group was withdrawn on 2026-11-12
//          when its blind holdout missed). Index side only, like docs;
//          a row with its own page takes aliases under docs instead.
//
// Read once, when this module loads, so scripts/test-search-benchmark.mjs and
// scripts/validate-build.mjs, which import it, see exactly what the build
// indexed. The two exports keep the shapes the code held (a route → aliases
// object, a [{route, title, aliases}] list, both in the file's order), so
// the benchmark's FIXED_SEMANTIC_MAP_SHA256 hashes the same content from its
// new home, and a note can be edited without touching that freeze.
const SEARCH_ALIASES_FILE = 'data/search-aliases.json';

/** The file's two maps, checked: a malformed entry fails the build, naming
 * it, rather than quietly indexing less. */
function parseSearchAliases(data) {
  const fail = (message) => {
    throw new Error(`scalable-search: ${SEARCH_ALIASES_FILE} ${message}`);
  };
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isText = (value) => typeof value === 'string' && value.trim() !== '' && value === value.trim();
  const onlyFields = (value, fields, where) => {
    const unknown = Object.keys(value).filter((key) => !fields.includes(key));
    if (unknown.length > 0) fail(`${where} has unknown field(s) ${unknown.join(', ')} (it holds ${fields.join(', ')})`);
  };
  const aliasList = (value, where) => {
    if (!Array.isArray(value) || !value.every(isText)) fail(`${where}: aliases must be a list of trimmed, non-empty phrases`);
    if (new Set(value).size !== value.length) fail(`${where}: repeats an alias`);
    return Object.freeze([...value]);
  };
  if (!isObject(data)) fail('must be an object of comment, docs, pages and rows');
  onlyFields(data, ['comment', 'docs', 'pages', 'rows'], 'the file');
  if (!isText(data.comment)) fail('needs its comment');
  const seen = new Set();
  const groups = (section, read) => {
    if (!Array.isArray(data[section]) || data[section].length === 0) fail(`${section} must be a non-empty list of {note, routes} groups`);
    return data[section].flatMap((group, index) => {
      const where = `${section}[${index}]`;
      if (!isObject(group)) fail(`${where} must be {note, routes}`);
      onlyFields(group, ['note', 'routes'], where);
      if (!isText(group.note)) fail(`${where} needs a note: when and why its routes were added`);
      if (!isObject(group.routes) || Object.keys(group.routes).length === 0) fail(`${where}.routes must map at least one route`);
      return Object.entries(group.routes).map(([route, value]) => {
        if (!/^\/[^\s?#]*[^/\s?#]$/.test(route)) fail(`${where}: '${route}' is not a site path (a leading slash; no trailing slash, query or hash)`);
        if (seen.has(route)) fail(`${where}: '${route}' is listed twice`);
        seen.add(route);
        return read(route, value, `${where} '${route}'`);
      });
    });
  };
  const docs = groups('docs', (route, value, where) => {
    if (!route.startsWith('/docs/')) fail(`${where}: a docs route starts /docs/ (a page the docs index does not see goes under pages)`);
    const aliases = aliasList(value, where);
    if (aliases.length === 0) fail(`${where}: lists no aliases`);
    return [route, aliases];
  });
  const pages = groups('pages', (route, value, where) => {
    if (!isObject(value)) fail(`${where} must be {title, aliases}`);
    onlyFields(value, ['title', 'aliases'], where);
    if (!isText(value.title)) fail(`${where} needs its title, exactly the page's own`);
    return Object.freeze({route, title: value.title, aliases: aliasList(value.aliases, where)});
  });
  // rows: [{note, ids: {<row id>: [names]}}], optional. Whether each id is a
  // map-only row is checked where the catalogue is read
  // (addLandscapeEntryDocuments), as this file is read before it.
  const rows = {};
  if (data.rows !== undefined) {
    if (!Array.isArray(data.rows) || data.rows.length === 0) fail('rows must be a non-empty list of {note, ids} groups');
    data.rows.forEach((group, index) => {
      const where = `rows[${index}]`;
      if (!isObject(group)) fail(`${where} must be {note, ids}`);
      onlyFields(group, ['note', 'ids'], where);
      if (!isText(group.note)) fail(`${where} needs a note: when and why its names were added`);
      if (!isObject(group.ids) || Object.keys(group.ids).length === 0) fail(`${where}.ids must map at least one row id`);
      for (const [id, value] of Object.entries(group.ids)) {
        if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) fail(`${where}: '${id}' is not a row id`);
        if (Object.hasOwn(rows, id)) fail(`${where}: '${id}' is listed twice`);
        const names = aliasList(value, `${where} '${id}'`);
        if (names.length === 0) fail(`${where} '${id}': lists no names`);
        rows[id] = names;
      }
    });
  }
  return {aliases: Object.freeze(Object.fromEntries(docs)), pages: Object.freeze(pages), rows: Object.freeze(rows)};
}

function readSearchAliases(siteDir = path.join(__dirname, '..')) {
  const file = path.join(siteDir, SEARCH_ALIASES_FILE);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`scalable-search: cannot read ${SEARCH_ALIASES_FILE}: ${error.message}`);
  }
  return parseSearchAliases(data);
}

const {aliases: SEMANTIC_SEARCH_ALIASES, pages: SYNTHETIC_SEARCH_PAGES, rows: ROW_SEARCH_NAMES} = readSearchAliases();

function asArray(value) {
  return Array.isArray(value) ? value : [value];
}

function buildIndexOptions(options) {
  const language = asArray(options.language ?? 'en');
  let removeDefaultStopWordFilter = options.removeDefaultStopWordFilter ?? [];
  if (!Array.isArray(removeDefaultStopWordFilter)) {
    removeDefaultStopWordFilter = removeDefaultStopWordFilter ? ['en'] : [];
  }

  return {
    language,
    removeDefaultStopWordFilter,
    removeDefaultStemmer: options.removeDefaultStemmer ?? false,
  };
}

function walkLandingPages(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkLandingPages(fullPath));
    } else if (/^index\.mdx?$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function landingPageUrls(siteDir, baseUrl) {
  const docsDir = path.join(siteDir, 'docs');
  const urls = new Set(
    walkLandingPages(docsDir).map((file) => {
      const directory = path.dirname(path.relative(docsDir, file));
      const route = path.posix.join(
        baseUrl,
        'docs',
        directory.split(path.sep).join('/'),
      );
      return route.startsWith('/') ? route : `/${route}`;
    }),
  );
  // These generated catalog routes are also link maps. Their entries already
  // receive one canonical name-only search record from data/landscape.json;
  // indexing every rendered card body again duplicates both hits and transfer.
  for (const route of ['catalog', 'catalog/tools', 'catalog/resources', 'catalog/opportunities']) {
    urls.add(path.posix.join(baseUrl, route));
  }
  return urls;
}

function catalogProjectionUrls(baseUrl) {
  return new Set(
    ['catalog', 'catalog/tools', 'catalog/resources', 'catalog/opportunities'].map(
      (route) => path.posix.join(baseUrl, route),
    ),
  );
}

function trimMatchPositions(index) {
  // Lunr ranking does not use stored match positions. The client needs one
  // coordinate to build a useful excerpt and highlight a real match, but
  // retaining every repeated occurrence adds substantial transfer weight.
  index.invertedIndex = index.invertedIndex.filter(([term]) => term !== '');
  for (const [, posting] of index.invertedIndex) {
    for (const [field, documents] of Object.entries(posting)) {
      if (field === '_index') {
        continue;
      }
      for (const metadata of Object.values(documents)) {
        if (metadata.position?.length > 1) {
          metadata.position = [metadata.position[0]];
        }
      }
    }
  }
}

function addSyntheticTitleDocuments(documents, baseUrl) {
  const titleDocuments = documents[0];
  const knownUrls = new Set(titleDocuments.map((document) => document.u));
  let nextId =
    Math.max(
      0,
      ...documents
        .flat()
        .map((document) => Number(document.i))
        .filter(Number.isFinite),
    ) + 1;

  for (const page of SYNTHETIC_SEARCH_PAGES) {
    const url = path.posix.join(baseUrl, page.route);
    if (knownUrls.has(url)) {
      continue;
    }
    titleDocuments.push({
      i: nextId,
      t: page.title,
      u: url,
      b: [],
    });
    nextId += 1;
    knownUrls.add(url);
  }
}

// Landscape catalogue entries, indexed at last. Before 2026-08-03 a reader
// could not find "Termux" by typing Termux: 660 of 729 map-only entries
// appeared in no search shard, because only docs pages were ever indexed.
//
// This is a MECHANICAL DERIVATION from data/landscape.json — name, summary,
// shelf — with no hand-written vocabulary anywhere. That distinction is what
// keeps it outside the frozen semantic map (aliases + synthetic pages): the
// freeze exists to stop alias tuning, and there is nothing here to tune. The
// destination is /landscape?q=<name>, which the landscape page already reads
// on mount and applies as a filter, so a search hit lands on the map already
// narrowed to the entry.
//
// Root index only: the navbar's per-section contexts stay docs-scoped, and
// the "Everywhere" search gains the catalogue.
function addLandscapeEntryDocuments(documents, baseUrl, siteDir) {
  const landscapeFile = path.join(siteDir, 'data', 'landscape.json');
  if (!fs.existsSync(landscapeFile)) {
    throw new Error(
      `scalable-search: canonical landscape input is missing: ${landscapeFile}`,
    );
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
  } catch (error) {
    throw new Error(
      `scalable-search: cannot parse canonical landscape input ${landscapeFile}: ${error.message}`,
    );
  }
  if (!Array.isArray(data.categories)) {
    throw new Error(
      `scalable-search: canonical landscape input has no categories array: ${landscapeFile}`,
    );
  }
  const titleDocuments = documents[0];
  const knownUrls = new Set(titleDocuments.map((document) => document.u));
  const {languageNames} = searchKindContext(siteDir);
  let nextId =
    Math.max(
      0,
      ...documents
        .flat()
        .map((document) => Number(document.i))
        .filter(Number.isFinite),
    ) + 1;
  const named = new Set();
  for (const category of data.categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (item.kind !== 'map-only' || isTombstone(item)) {
          continue;
        }
        if (Object.hasOwn(ROW_SEARCH_NAMES, item.id)) named.add(item.id);
        const url =
          path.posix.join(baseUrl, 'landscape') +
          `?q=${encodeURIComponent(item.name)}`;
        if (knownUrls.has(url)) {
          continue;
        }
        // Title + shelf breadcrumb only. The first version also indexed each
        // summary as a prose document, and the root index went to 109% of its
        // gzip budget — a budget that exists for exactly this site's readers,
        // who are on metered connections. Names are what search must never
        // miss (16/57 -> 57/57 with titles alone); situation-language matching
        // is the landscape filter's job, where summaries are already searched
        // without shipping an index of them.
        // Keep the ranked page identity stable while taking a named result
        // straight to its canonical card. Both search surfaces already carry
        // heading fragments separately from the page's URL.
        // `k` and `l`: what kind of thing it is and its one quiet fact, for
        // display only (plugins/lib/search-kinds.js).
        const fact = factForRow(category.key, item, languageNames);
        titleDocuments.push({i: nextId, t: item.name, u: url,
          h: `#landscape-entry-${item.id}`, b: [sub.label],
          k: kindForRow(category.key, sub.key), ...(fact ? {l: fact} : {})});
        knownUrls.add(url);
        nextId += 1;
      }
    }
  }
  // A name for a row that is not on the map (renamed, removed, or a row
  // with its own page) would index nothing, quietly.
  const stray = Object.keys(ROW_SEARCH_NAMES).filter((id) => !named.has(id));
  if (stray.length > 0) {
    throw new Error(
      `scalable-search: ${SEARCH_ALIASES_FILE} rows name ${stray.join(', ')}, which ${stray.length === 1 ? 'is' : 'are'} not a listed map-only catalogue row`,
    );
  }
}

// People landscape entries, indexed for the same reason the catalogue is: a
// reader who has heard a name and wants to know whether this site covers them
// could not find out by typing it. /people carried ZERO documents in the root
// index, so all 312 people were invisible to search while every catalogue
// entry was findable.
//
// Like addLandscapeEntryDocuments, this is a MECHANICAL DERIVATION from
// data/people.json — the person's name and nothing else — so it sits outside
// the frozen semantic map. There is no hand-written vocabulary here and so
// nothing to tune against a benchmark. The destination is
// /people?q=<name>, which the people page reads on mount and applies as a
// filter, so a hit lands on the landscape already narrowed to that person.
// The parameter is `q`, matching the landscape's; `search` is the name of the
// state field, NOT of the URL parameter, and pointing at it silently produces
// links that land on an unfiltered page.
//
// Names only, for the reason the catalogue documents give: the root index has
// a gzip budget, "publishes" prose is already searched by the page's own
// filter, and names are what search must never miss. A person whose name also
// names a catalogue entry correctly gets both records — one leads to their
// profile, one to their materials — and the breadcrumb tells them apart.
function addPeopleDocuments(documents, baseUrl, siteDir) {
  const peopleFile = path.join(siteDir, 'data', 'people.json');
  if (!fs.existsSync(peopleFile)) {
    throw new Error(
      `scalable-search: canonical people input is missing: ${peopleFile}`,
    );
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(peopleFile, 'utf8'));
  } catch (error) {
    throw new Error(
      `scalable-search: cannot parse canonical people input ${peopleFile}: ${error.message}`,
    );
  }
  if (!Array.isArray(data.people)) {
    throw new Error(
      `scalable-search: canonical people input has no people array: ${peopleFile}`,
    );
  }
  const titleDocuments = documents[0];
  const knownUrls = new Set(titleDocuments.map((document) => document.u));
  let nextId =
    Math.max(
      0,
      ...documents
        .flat()
        .map((document) => Number(document.i))
        .filter(Number.isFinite),
    ) + 1;
  let added = 0;
  for (const person of data.people) {
    if (typeof person?.name !== 'string' || !person.name.trim()) {
      throw new Error(
        `scalable-search: a person in ${peopleFile} has no usable name`,
      );
    }
    const url =
      path.posix.join(baseUrl, 'people') +
      `?q=${encodeURIComponent(person.name)}`;
    if (knownUrls.has(url)) {
      continue;
    }
    // Their role as the one line under the name, display only.
    titleDocuments.push({i: nextId, t: person.name, u: url, b: ['People'],
      k: KIND_CODES.person, d: personLine(person.role)});
    knownUrls.add(url);
    nextId += 1;
    added += 1;
  }
  if (added === 0) {
    // A silent zero here looks exactly like a working derivation. It is not.
    throw new Error(
      `scalable-search: derived no people documents from ${peopleFile}`,
    );
  }
}

// Aliases DERIVED from the data rather than authored. Deliberately outside the
// frozen semantic map: that hash exists to stop the hand-written vocabulary
// drifting unnoticed, and a value computed from data/people.json would make it
// change every time somebody adds a person.
//
// Computed LAZILY FROM THE FILE, not accumulated while the documents are
// built. The benchmark in scripts/test-search-benchmark.mjs rebuilds the index
// from this module and compares it against the one the build wrote; anything
// that exists only as a side effect of postBuild is absent when the benchmark
// imports the module, and the two indexes then disagree for a reason that has
// nothing to do with search. Same file in, same aliases out, in both.
let peopleAliasesByQuery = null;

function peopleAliases() {
  if (peopleAliasesByQuery) {
    return peopleAliasesByQuery;
  }
  peopleAliasesByQuery = new Map();
  const peopleFile = path.join(__dirname, '..', 'data', 'people.json');
  if (!fs.existsSync(peopleFile)) {
    return peopleAliasesByQuery;
  }
  const data = JSON.parse(fs.readFileSync(peopleFile, 'utf8'));
  for (const person of data.people ?? []) {
    if (typeof person?.name !== 'string') continue;
    const handles = handlesFromLinks(person.links);
    if (handles.length > 0) {
      peopleAliasesByQuery.set(encodeURIComponent(person.name), handles);
    }
  }
  return peopleAliasesByQuery;
}

/** The handle a person is actually known by on a platform.
 *
 * WHY: the index carries a person's NAME and nothing else, and 450 of 935
 * people have a handle that is not contained in their name — Aarohi Singla
 * publishes as CodeWithAarohi, Adam Argyle as argyleink. A reader who has
 * only ever seen the handle could not find the person at all.
 *
 * It also does something for the names lunr cannot index. `language` is
 * ['en'], so the ASCII trimmer reduces 李宏毅 and コード to the empty token and
 * those rows are unfindable by their own name. Their handle is Latin, so the
 * handle is the one route in. That is a mitigation, not a fix — a real fix
 * needs a CJK tokenizer on both the index and the query worker — and
 * scripts/test-search-benchmark.mjs now counts how many rows are in that
 * position so the gap is a number rather than a silence. */
function handlesFromLinks(links) {
  const out = [];
  const generic = new Set([
    'watch', 'channel', 'user', 'c', 'in', 'company', 'profile', 'about',
    'index.html', 'feed', 'rss.xml', 'blog', 'posts', 'podcast', '',
  ]);
  for (const url of Object.values(links ?? {})) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = (segments[segments.length - 1] ?? '').replace(/^@/, '');
    if (last && !generic.has(last.toLowerCase()) && /[a-z0-9]/i.test(last)) {
      out.push(last);
    }
    // A handle is often the subdomain instead: someone.substack.com.
    const host = parsed.hostname.replace(/^www\./, '').split('.');
    if (host.length > 2 && !['api', 'docs', 'blog', 'en'].includes(host[0])) {
      out.push(host[0]);
    }
  }
  return [...new Set(out)].slice(0, 4);
}

function aliasesForUrl(url) {
  const configured = Object.entries(SEMANTIC_SEARCH_ALIASES).find(
    ([route]) => url.endsWith(route),
  )?.[1];
  const synthetic = SYNTHETIC_SEARCH_PAGES.find((page) =>
    url.endsWith(page.route),
  )?.aliases;
  const person = url.match(/\/people\?q=(.+)$/);
  const derived = person ? peopleAliases().get(person[1]) : undefined;
  return [...(configured ?? []), ...(synthetic ?? []), ...(derived ?? [])];
}

function compactSearchIndex(
  file,
  landingUrls,
  indexOptions,
  {baseUrl, catalogUrls, includeSyntheticPages, siteDir},
) {
  const partitions = JSON.parse(fs.readFileSync(file, 'utf8'));
  const descriptionByPageId = new Map(
    (partitions[2]?.documents ?? []).map((document) => [
      document.i,
      document.t,
    ]),
  );
  const documents = partitions.map((partition, partitionIndex) =>
    partition.documents.filter((document) => {
      const isCatalogProjection = catalogUrls.has(document.u);
      const isNavigationSection = NAVIGATION_SECTION_TITLES.has(
        document.s?.trim() ?? document.t?.trim(),
      );

      // Preserve each catalog route's authored page title and description,
      // but omit its generated group/card headings and prose. Individual
      // identities remain findable through addLandscapeEntryDocuments below.
      if (
        isCatalogProjection &&
        (partitionIndex === 1 || partitionIndex === 4)
      ) {
        return false;
      }

      // Partition 1 contains headings; partition 4 contains section prose.
      // Remove repeated manual-navigation sections from both.
      if (
        (partitionIndex === 1 || partitionIndex === 4) &&
        isNavigationSection
      ) {
        return false;
      }

      // Some generated pages repeat their meta description verbatim as the
      // first body block. The description partition already indexes the exact
      // same terms for the same page, so retaining the body copy adds another
      // result and posting list without making a single query more findable.
      if (
        partitionIndex === 4 &&
        document.t === descriptionByPageId.get(document.p)
      ) {
        return false;
      }

      // Landing pages are maps of links to detailed entries. Their title,
      // description and headings stay searchable; indexing the link-list prose
      // again makes those overview pages compete with the actual entries.
      return partitionIndex !== 4 || !landingUrls.has(document.u);
    }).map((document) => searchBodyDocument(
      document,
      partitionIndex,
      includeSyntheticPages ? GLOBAL_BODY_DOCUMENT_MAX_CHARS : undefined,
    )),
  );

  if (includeSyntheticPages) {
    addSyntheticTitleDocuments(documents, baseUrl);
    addLandscapeEntryDocuments(documents, baseUrl, siteDir);
    addPeopleDocuments(documents, baseUrl, siteDir);
  }

  // Give every page-title document its page's description, for DISPLAY only.
  //
  // A page that matches only on its title used to render as a bare name: the
  // link, "In X › Y", "Best match: Page title", and nothing else. Measured
  // across the six frozen benchmark corpora, 101 of 190 resolvable winning
  // rows rendered with no summary line and 90 of those were in the top five —
  // so the commonest thing a reader saw on the results page was a name with
  // no sentence under it. The description was already in the same downloaded
  // file, one partition away.
  //
  // This costs +25.2 KiB gzip on the root index (about 1.07%) and adds zero
  // posting lists: buildIndex declares only ref 'i' and field 't', so 'd' is
  // never tokenised or searched. See the advisory-threshold note in
  // validate-build.mjs.
  //
  // Catalogue entry summaries are deliberately NOT added here — see the
  // comment above about transfer bytes for metered readers. That trade was
  // measured and rejected twice, and a display-only field spends the same
  // bytes.
  documents[0] = documents[0].map((document) => {
    const description = descriptionByPageId.get(document.i);
    return description ? {...document, d: description} : document;
  });

  // What each title record IS, for display (plugins/lib/search-kinds.js):
  // the catalogue and people records carry it already; every page gets it
  // from its address here. The glossary's terms get their definitions.
  const kindContext = searchKindContext(siteDir);
  documents[0] = documents[0].map((document) =>
    document.k ? document : {...document, k: kindForUrl(document.u, baseUrl, kindContext)},
  );
  addGlossaryDefinitions(documents, baseUrl, glossaryTerms(siteDir));

  const indexDocuments = documents.map((partition, partitionIndex) =>
    partition.map((document) => {
      if (partitionIndex !== 0) {
        return document;
      }
      const t = indexedTitle(document);
      return t === document.t ? document : {...document, t};
    }),
  );
  const rebuilt = JSON.parse(
    JSON.stringify(buildIndex(indexDocuments, indexOptions)),
  );
  for (const [partitionIndex, partition] of rebuilt.entries()) {
    // The generated index contains the aliases, but result rendering must use
    // the original authored title rather than the indexing-only vocabulary.
    partition.documents = documents[partitionIndex];
    trimMatchPositions(partition.index);
  }
  fs.writeFileSync(file, JSON.stringify(rebuilt), 'utf8');
}

// Index-side vocabulary. Hoisted to module scope and exported so that
// scripts/test-search-benchmark.mjs can apply exactly the same augmentation
// its simulation compares against the built index. When these lived inside
// the postBuild closure the benchmark modelled only the aliases, and its
// "built index does not match" gate could not tell a stale build from a
// deliberate indexing change.
// The shipped worker sends any query token containing a Han/Kana character
// to cutZhWords, which segments it against a dictionary built from the
// index's own CJK terms. That dictionary is matched from the FRONT, so a
// token whose first characters are Latin can never be reconstructed:
// searching "AI编程与智能体开发" — the exact title of an entry, and an exact
// index term — returned nothing, while the pure-Han "动手学深度学习" worked.
//
// 51 indexed terms are mixed like that, mostly Japanese and Chinese course
// titles: aiエンジニアリング実践, cs自学指南, ai编程与智能体开发. Indexing
// their pure-CJK runs as well adds 70 terms (+0.4%) and gives the segmenter
// something it can match. Index side only, the same shape as the aliases
// below, and display still uses the authored title.
//
// In one line: a CJK run glued to Latin is unreachable unless it is also its
// own term.
const cjkRuns = (text) => {
  const runs = String(text).match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]+/g) ?? [];
  const whole = new Set(String(text).split(/[\s\-]+/));
  return runs.filter((run) => run.length > 1 && !whole.has(run));
};

// The same argument as cjkRuns, for the other half of the world's names.
//
// Measured 2026-09-10 on the built index: `Jyväskylä` finds the University
// of Jyväskylä course, `Jyvaskyla` — what a reader on a US keyboard actually
// types — finds NOTHING. `École` finds 6 École Polytechnique courses,
// `Ecole` finds 2 unrelated rows. Where the ASCII spelling did work
// (`codigo` → `Código`) it worked only by lunr's edit-distance luck: one
// substitution is forgiven, two are not, so the fix cannot be left to it.
//
// So index the ASCII spelling alongside the authored one. The fold is only
// ADDED when it comes out pure ASCII, which is what makes this safe: Han,
// Kana and Hangul never fold to ASCII, so no CJK term can be replaced by a
// damaged form, and a name like `Kaynakları` (dotless ı does not decompose)
// is simply left alone rather than half-converted. Index side only —
// `partition.documents` is restored below, so display still shows the
// authored name with its accents.
const asciiFolds = (text) => {
  const folds = new Set();
  for (const token of String(text).split(/[^\p{L}\p{N}]+/u)) {
    if (!token || /^[\x00-\x7f]+$/.test(token)) continue;
    const folded = token
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC');
    if (folded !== token && /^[\x00-\x7f]+$/.test(folded)) folds.add(folded);
  }
  return [...folds];
};


// The text the title partition indexes for one record: the authored title,
// then its aliases and a catalogue row's other names (unless ablated), its CJK runs, its ASCII folds and the
// Han bigrams of all of those (plugins/lib/search-cjk.js: a Chinese word
// typed without spaces can only be found as a piece of a longer term).
// Exported, so scripts/test-search-benchmark.mjs rebuilds the partition with
// exactly this function rather than a copy of it.
function indexedTitle(document, {includeAliases = true} = {}) {
  const row = /^#landscape-entry-(.+)$/.exec(document.h ?? '')?.[1];
  const extra = [
    ...(includeAliases ? aliasesForUrl(document.u) : []),
    ...(includeAliases && row && Object.hasOwn(ROW_SEARCH_NAMES, row) ? ROW_SEARCH_NAMES[row] : []),
    ...cjkRuns(document.t),
    ...asciiFolds(document.t),
  ];
  const known = new Set([...String(document.t).split(/\s+/), ...extra]);
  extra.push(...cjkBigrams([document.t, ...extra].join(' ')).filter((piece) => !known.has(piece)));
  return extra.length === 0 ? document.t : `${document.t} ${extra.join(' ')}`;
}

// What each index costs a reader to download, so the navbar and /search can
// say it while it loads ("Loading search (2.8 MB)…"). The index is written
// here, after the client bundle, so its size cannot be compiled into the
// page; src/lib/searchDownloadSize.ts fetches this file instead. Its name must
// not match the index pattern below, or the loop would compact it as an
// index. gzip at zlib's default level, which is what scripts/validate-build.mjs
// measures and checks each number against, and what GitHub Pages sends.
function searchIndexFile(searchPath) {
  return `search-index${searchPath ? `-${searchPath.replace(/\//g, '-')}` : ''}.json`;
}

function writeSearchSizes(outDir) {
  const manifests = new Map([1, FORMAT].map((format) => [format, {sizes: {}, stages: {}}]));
  for (const searchPath of ['', ...SEARCH_CONTEXTS.map((entry) => entry.path)]) {
    const file = path.join(outDir, searchIndexFile(searchPath));
    if (fs.existsSync(file)) {
      const partitions = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [format, {sizes, stages}] of manifests) {
        const initial = Buffer.from(JSON.stringify(encodeSearchTransport(partitions.slice(0, 4), format)));
        const body = Buffer.from(JSON.stringify(encodeSearchTransport(partitions.slice(4), format)));
        fs.writeFileSync(path.join(outDir, transportFilename(path.basename(file), false, format)), initial);
        fs.writeFileSync(path.join(outDir, transportFilename(path.basename(file), true, format)), body);
        stages[searchPath] = {initial: zlib.gzipSync(initial).length, body: zlib.gzipSync(body).length};
        sizes[searchPath] = stages[searchPath].initial + stages[searchPath].body;
      }
    }
  }
  // Old tabs still ask for the unversioned v1 files. Retain those exact
  // companions and their own measured manifests; new clients request v2 only.
  for (const [format, {sizes, stages}] of manifests) {
    fs.writeFileSync(path.join(outDir, format === 1 ? LEGACY_SEARCH_SIZES_FILE : SEARCH_SIZES_FILE), `${JSON.stringify(sizes)}\n`, 'utf8');
    fs.writeFileSync(path.join(outDir, format === 1 ? LEGACY_SEARCH_STAGES_FILE : SEARCH_STAGES_FILE), `${JSON.stringify(stages)}\n`, 'utf8');
  }
}

function scalableSearchPlugin(context, options) {
  const configuredOptions = {
    ...options,
    searchContextByPaths: SEARCH_CONTEXTS,
    useAllContextsWithNoSearchContext: true,
  };
  const plugin = searchLocal.default(context, configuredOptions);
  // Upstream writes its generated constants here before bundling. The extra
  // stamp covers canonical JSON and our codec without another runtime fetch.
  const generated = path.join(context.generatedFilesDir, plugin.name, 'default', 'search-transport-stamp.json');
  fs.mkdirSync(path.dirname(generated), {recursive: true});
  fs.writeFileSync(generated, JSON.stringify({cacheStamp: searchTransportStamp(context.siteDir)}));
  const upstreamPostBuild = plugin.postBuild;

  return {
    ...plugin,
    async postBuild(buildData) {
      await upstreamPostBuild(buildData);

      const landingUrls = landingPageUrls(context.siteDir, buildData.baseUrl);
      const catalogUrls = catalogProjectionUrls(buildData.baseUrl);
      const indexOptions = buildIndexOptions(configuredOptions);
      for (const entry of fs.readdirSync(buildData.outDir)) {
        if (/^search-index(?:-[\w-]+)?(?:-[a-f0-9]+)?\.json$/.test(entry)) {
          compactSearchIndex(
            path.join(buildData.outDir, entry),
            landingUrls,
            indexOptions,
            {
              baseUrl: buildData.baseUrl,
              catalogUrls,
              siteDir: context.siteDir,
              includeSyntheticPages:
                /^search-index(?:-[a-f0-9]+)?\.json$/.test(entry),
            },
          );
        }
      }
      writeSearchSizes(buildData.outDir);
    },
  };
}

scalableSearchPlugin.validateOptions = searchLocal.validateOptions;
scalableSearchPlugin.SEARCH_CONTEXTS = SEARCH_CONTEXTS;
scalableSearchPlugin.SEARCH_SIZES_FILE = SEARCH_SIZES_FILE;
scalableSearchPlugin.SEMANTIC_SEARCH_ALIASES =
  SEMANTIC_SEARCH_ALIASES;
scalableSearchPlugin.SYNTHETIC_SEARCH_PAGES = SYNTHETIC_SEARCH_PAGES;
scalableSearchPlugin.ROW_SEARCH_NAMES = ROW_SEARCH_NAMES;
// Where those two live, and the check they pass on the way in, for the tests
// (scripts/test-search-transport.mjs) and the cache stamp's inputs.
scalableSearchPlugin.SEARCH_ALIASES_FILE = SEARCH_ALIASES_FILE;
scalableSearchPlugin.parseSearchAliases = parseSearchAliases;
scalableSearchPlugin.GLOBAL_BODY_DOCUMENT_MAX_CHARS =
  GLOBAL_BODY_DOCUMENT_MAX_CHARS;
// Exported so the benchmark can use THIS function rather than keeping a second
// copy of it. It kept one, and the copy did not know about the aliases derived
// from data/people.json, so the benchmark's rebuilt index and the one the
// build wrote disagreed — a red that says "the index is stale" when nothing
// about the index is stale. One implementation, one answer.
scalableSearchPlugin.aliasesForUrl = aliasesForUrl;
scalableSearchPlugin.cjkRuns = cjkRuns;
scalableSearchPlugin.asciiFolds = asciiFolds;
scalableSearchPlugin.indexedTitle = indexedTitle;
scalableSearchPlugin.writeSearchTransports = writeSearchSizes;

module.exports = scalableSearchPlugin;
