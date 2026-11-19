// The /people data split, and the evidence appendix that keeps its no-JS
// contract honest.
//
// WHY. Profiled on 2026-09-09 (390×844, 4× CPU, 1.6 Mbps): /people took 7,990
// ms to load and 89% of that was transfer. The page imported data/people.json
// whole — 496 KiB gzip, of which the `evidence` bodies were 270 KiB — and
// server-rendered every card body, 562 KiB gzip and 39,624 of the page's
// 48,808 elements, for evidence lists a reader opens one at a time. Nothing on
// the board paints from `evidence`. Free-text search needs its exact text,
// while an open card needs only the complete source list for that person.
//
// WHAT. Three outputs from one file, data/people.json:
//
//   1. people-slim.json — every person WITHOUT `evidence`. The page imports
//      this eagerly: the compact card and every filter need role, publishes,
//      links and topics, and nothing else.
//   2. people-search-words.json — a lossless dictionary of source-description
//      chunks, requested by text search only. Sixteen stable ID buckets carry
//      the complete {id: evidence[]} arrays; opening a card requests its one
//      bucket, then writes those bodies back onto the in-memory records. The
//      generated loader map keeps every import explicit and bounded. Search
//      does not depend on which card bodies a reader has already opened.
//   3. build/people/evidence/index.html — the appendix, written at postBuild the
//      way plugins/llms-txt.js writes llms.txt. One <section id="<id>"> per
//      person, alphabetical, with the same evidence list the card used to carry.
//      Every card on /people links to its section, so a reader WITHOUT
//      JavaScript still reaches every source: that link is the no-JS contract
//      now, and validate-build.mjs asserts both halves of it. Each section
//      also carries the rows only the OPEN card renders — the person's
//      topics, linked into the Landscape, their "Similar:" neighbours, linked
//      to their own sections here, and (since 2026-09-18) "On the Hub:", the
//      rows their `works` names — so a reader without JavaScript can
//      keep moving instead of dead-ending on the evidence. It is a plain
//      document — no React, no hydration; its one script is three lines that
//      replay the reader's stored theme before first paint — and deliberately
//      not a route, so it does not enter the sitemap (the ceiling there sits
//      at 543/543 on purpose) and cannot grow main.js.
//
// The labels the appendix prints (platform, purpose, region) are the page's
// own, read from src/lib/peopleFilter.ts through the same strip-types Node
// invocation scripts/test-people-filter.mjs uses, so there is one vocabulary.
// A hand copy here would drift the first time a platform is renamed.

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {buildPeopleEvidenceProjection, peopleEvidenceLoaders} = require('./lib/people-search-index');
const {datesInProse, formatDay} = require('./lib/day-words');

const APPENDIX_DIR = path.join('people', 'evidence');

// people-intro.json (2026-10-26, refined the same day after the design
// critique): ONE item from the record of each person the page introduces by
// hand (a newcomer lane's starting point or a Featured row), so the
// introductions at the top of /people can show a piece of their actual work —
// a post, a video, a lesson, a repository they made — without loading the 16
// evidence buckets. The item is quoted verbatim with its own source URL;
// nothing is rewritten.
//
// What qualifies. A record holds two kinds of item: pieces of work, and the
// reviewer's notes that prove identity, activity or affiliation (an archive,
// an index, a feed, a profile, a channel's video count, a star count "when
// read", an HTTP response, a "joined X" post). The first kind is what a
// newcomer can open and learn from; the second reads as an auditor's log on a
// card meant to introduce a person. So an item qualifies when
//   - its URL is not a listing (a site root, /archive, /writing, /videos, a
//     feed, a profile, an author-filtered commit list …) — a root URL is kept
//     only when its words describe one made thing (Jeremy Howard's free
//     course), never a blog, an archive or a site;
//   - its words are not a review note (they do not open with "HTTP", "Feed",
//     "Profile", "Blog index" …, nor read a count off a page "when read");
//   - it does not exist to prove a role or an authorship ("I've joined …",
//     "names her as its author", a licence file, a course storefront).
// Among those, a dated item (a date in its words or in its URL) comes first,
// then an undated one; inside each tier the record's own order decides, which
// is the order the editor wrote it in. A person with none gets no item, and
// the card is simply shorter.
//
// An editor can choose instead: `featuredEvidence` (an index into the
// person's `evidence`) overrides the rule for that person, when present.
// scripts/validate-people.mjs must accept the key before data can carry it.
const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?';
const DATED = new RegExp(
  `\\b\\d{1,2}\\s+${MONTH},?\\s+\\d{4}\\b|\\b${MONTH}\\s+\\d{1,2},?\\s+\\d{4}\\b|\\b${MONTH}\\s+\\d{4}\\b|\\b\\d{4}[-.]\\d{2}[-.]\\d{2}\\b`,
);
/** A dated path: /2025/6/12/…, /2026-07-12/…, /2026/02/18/…. */
const DATED_URL = /\/(?:19|20)\d{2}(?:[/-]\d{1,2}){1,2}(?:[/-]|$)/;
const REVIEW_NOTE =
  /^(?:HTTP\b|HEAD request|Header\b|Feed\b|RSS\b|Atom feed|YouTube oembed|Profile\b|Repo page\b|Videos tab\b|Channel\b|Meta description\b|Page embeds\b|About page\b|Bio\b|Site nav\b|Homepage\b|Faculty homepage|Author-filtered\b|GitHub profile|(?:His|Her|Their) (?:GitHub|own|profile|feed|blog|newsletter)|Hugging Face profile|Newsletter archive|Series index|Dated (?:archive|index)|Archive\b|The publication|Maven|Blog index|Writing index|Post index|Listing\b|Repository list|Contributors graph|Commit list|Team-authored|Zine shop|Instructor documentation homepage|(?:A|The) (?:dated )?(?:link )?blog\b|(?:A|The) dated (?:archive|index)|Personal timeline|\S+ index for\b)/i;
/** Inventory read off a page: "reports 4,976 stars when read", "173 videos". */
const INVENTORY =
  /\b(?:when read|fetched|read 20\d\d|reports? [\d,.]+k? (?:stars|forks)|[\d,.]+k? (?:videos|subscribers|categori[sz]ed posts|public repositories)\b|tag counts)/i;
/** An item that exists to prove a role or an authorship, not to show work. */
const PROOF =
  /(?:I'm joining|I've joined|confirming (?:his|her|their) (?:current )?role|as (?:its|the course's) (?:author|instructors?|founder)|names? \S+(?: \S+)? as (?:its|the) |as first author|gives the (?:package )?authors?|licen[cs]e file|Copyright \(c\)|giving 'Author\b)/i;
/** A URL that lists things rather than being one: a root, an index, a feed. */
function listingUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }
  const host = parsed.hostname.replace(/^www\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (parsed.search && /tab=|sort=|author=|channel_id=/.test(parsed.search)) return true;
  if (/(?:^|\/)(?:feed|rss|atom)(?:\.xml|\.atom)?$|\.(?:xml|atom)$/i.test(parsed.pathname)) return true;
  const last = (segments.at(-1) ?? '').toLowerCase();
  if (/^(?:about|bio|archive|archives|writing|blog|blog\.html|videos|publications|posts|newsletter|t|commits|contributors)$/.test(last)) return true;
  // A person's or channel's page on a platform: github.com/<who>,
  // x.com/<who>, youtube.com/@<who>, huggingface.co/<who>, a Bilibili space.
  if (/^(?:github\.com|x\.com|twitter\.com|huggingface\.co|speakerdeck\.com|bsky\.app)$/.test(host) && segments.length <= 1) return true;
  if (/(?:^|\.)youtube\.com$/.test(host) && (segments[0]?.startsWith('@') || segments[0] === 'feeds')) return true;
  if (/^space\.bilibili\.com$/.test(host)) return true;
  if (/^maven\.com$/.test(host)) return true;
  return false;
}
/** A root URL whose words describe one made thing, not a site. */
function rootIsWork(item) {
  return !/\b(?:site|homepage|home page|front page|blog|archive|index|page for the|newsletter|publication|platform)\b/i.test(
    item.shows.slice(0, 80),
  );
}

function workItem(item) {
  if (!item?.shows || !item.url) return false;
  if (REVIEW_NOTE.test(item.shows) || INVENTORY.test(item.shows) || PROOF.test(item.shows)) return false;
  let root = false;
  try {
    root = new URL(item.url).pathname.replace(/\/+$/, '') === '' && !new URL(item.url).search;
  } catch {
    return false;
  }
  if (root) return rootIsWork(item);
  return !listingUrl(item.url);
}

function introRecord(person) {
  const evidence = person.evidence ?? [];
  if (Number.isInteger(person.featuredEvidence) && evidence[person.featuredEvidence]) {
    const item = evidence[person.featuredEvidence];
    return {shows: item.shows, url: item.url};
  }
  const work = evidence.filter(workItem);
  const dated = work.find((item) => DATED.test(item.shows) || DATED_URL.test(item.url));
  const chosen = dated ?? work[0];
  return chosen ? {shows: chosen.shows, url: chosen.url} : null;
}

/** {id: {shows, url}} for everyone the page introduces by hand. */
function peopleIntroRecords(people) {
  const out = {};
  for (const person of people) {
    if (!(person.startFor?.length || person.landmark)) continue;
    const record = introRecord(person);
    if (record) out[person.id] = record;
  }
  return out;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** A day the house way, "3 Sep 2026", in a <time> carrying the ISO day; a
 * value that is not a day prints as it is. */
function dayHtml(value) {
  const day = String(value ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? `<time datetime="${escapeHtml(day)}">${escapeHtml(formatDay(day))}</time>`
    : escapeHtml(day);
}

function readPeople(siteDir) {
  const file = path.join(siteDir, 'data', 'people.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * The date the directory says it was reviewed: the newest `checked` on any
 * record, derived here rather than read from a top-level field.
 *
 * The file used to carry its own top-level `checked`, typed by hand, and on
 * 2026-09-18 it said 2026-09-10 while 355 of 995 records had been re-checked
 * since. A hand-kept summary of dates the records already hold is a second
 * copy that goes stale first; that field is being removed from the data. A
 * record's own date is only written when that record's evidence is re-read,
 * so the maximum is a date somebody actually checked something — it never
 * moves on its own. ISO dates compare correctly as strings.
 */
function reviewedOn(data) {
  let newest = '';
  for (const person of data.people) {
    if (typeof person.checked === 'string' && person.checked > newest) {
      newest = person.checked;
    }
  }
  return newest;
}

/**
 * {personId: [{id, name, href}]}, as plugins/materials-index.js resolved each
 * person's `works` — read from that plugin's generated output rather than
 * resolved a second time here, so the appendix and the open card on /people
 * cannot send a reader to different places for the same row. Absent (an
 * older .docusaurus, or a people file with no `works` yet) reads as nobody.
 */
function readWorks(generatedFilesDir) {
  const file = path.join(generatedFilesDir, 'materials-index', 'default', 'people-works.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

/** {personId: [{id, name, href}]}: each person's `covers`, the tools their
 * recorded work is about, as plugins/materials-index.js resolved them for the
 * open card (people-covers.json). Absent reads as nobody, as above. */
function readCovers(generatedFilesDir) {
  const file = path.join(generatedFilesDir, 'materials-index', 'default', 'people-covers.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

/**
 * The page's own vocabulary and its own display order, produced by the page's
 * own module. Runs peopleFilter.ts under Node's type stripping, which is what
 * the repo's unit tests already require of the runtime.
 */
function readVocabulary(siteDir) {
  const source = `
    import {pathToFileURL} from 'node:url';
    const lib = await import(pathToFileURL(${JSON.stringify(
      path.join(siteDir, 'src', 'lib', 'peopleFilter.ts'),
    )}).href);
    const {TOPIC_LABELS} = await import(pathToFileURL(${JSON.stringify(
      path.join(siteDir, 'src', 'lib', 'landscapeFilter.ts'),
    )}).href);
    const fs = await import('node:fs');
    const data = JSON.parse(fs.readFileSync(${JSON.stringify(
      path.join(siteDir, 'data', 'people.json'),
    )}, 'utf8'));
    // A–Z as the People page files them (2026-11-11): a name in another
    // script by its romanisation, so every section has a letter, and the
    // appendix reads in the page's own order (comparePeopleAZ).
    const sorted = [...data.people].sort(lib.comparePeopleAZ);
    const order = sorted.map((person) => person.id);
    const letters = Object.fromEntries(sorted.map((person) => [person.id, lib.personLetter(person.name)]));
    // The card's own neighbours, from the card's own function, over the SAME
    // array the page passes it: people.tsx reads people-slim.json, which this
    // plugin derives from data.people without reordering, and relatedPeople
    // breaks score ties by position in that array. Any other order here would
    // print a different third neighbour than the open card shows.
    const related = {};
    for (const person of data.people) {
      // Default limit, exactly as PersonTile calls it: relatedPeople(person, all).
      related[person.id] = lib.relatedPeople(person, data.people).map((other) => other.id);
    }
    // Each link's name as the card prints it (linkLabel): a platform by its
    // name, a blog, newsletter or site by its address.
    const linkLabels = {};
    for (const person of data.people) {
      linkLabels[person.id] = Object.fromEntries(
        Object.entries(person.links).map(([kind, href]) => [kind, lib.linkLabel(kind, href)]),
      );
    }
    process.stdout.write(JSON.stringify({
      LINK_ORDER: lib.LINK_ORDER,
      PERSON_TYPE_SINGULAR: lib.PERSON_TYPE_SINGULAR,
      REGION_LABELS: lib.REGION_LABELS,
      TOPIC_LABELS,
      linkLabels,
      related,
      order,
      letters,
    }));
  `;
  const out = execFileSync(
    process.execPath,
    [
      '--experimental-strip-types',
      '--disable-warning=ExperimentalWarning',
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
      '--input-type=module',
      '-e',
      source,
    ],
    {cwd: siteDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']},
  );
  return JSON.parse(out);
}

/**
 * The site's dark palette, read from the one place it is defined.
 *
 * WHY THIS EXISTS. The appendix is a static file: it links the built site
 * stylesheet but nothing ever sets `data-theme` on its <html>, so every rule
 * the site keeps under `[data-theme='dark']` stayed dark-side-of-the-moon and
 * a reader who left a dark /people by a card link landed on white. Measured
 * 2026-09-09 under prefers-color-scheme: dark — body background
 * rgb(255,255,255).
 *
 * Parsed rather than copied, for the same reason the labels above are: a hand
 * copy drifts the first time a token is renamed, and it drifts SILENTLY,
 * because a stale custom property just falls back to its light value. Throws
 * if the block cannot be found, so the failure is a red build and not a white
 * page.
 */
function readDarkTokens(siteDir) {
  const file = path.join(siteDir, 'src', 'css', 'custom.css');
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const match = css.match(/\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/);
  const declarations = (match ? match[1] : '')
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => declaration.startsWith('--'));
  if (declarations.length === 0) {
    throw new Error(
      'people-evidence: no [data-theme="dark"] custom properties in src/css/custom.css — ' +
        'the appendix cannot honour dark mode without them',
    );
  }
  return declarations.map((declaration) => `${declaration};`).join(' ');
}

/**
 * The key the site's own theme toggle writes, read from the site's own output.
 *
 * NOT "theme". Docusaurus namespaces its storage slots, so the real key is
 * `theme-<hash of the site url>` — `theme-ef3` on 2026-09-09 — and a hand-typed
 * "theme" here reads a slot nothing ever writes. That failure is silent: the
 * appendix simply falls back to the system preference and a reader who chose
 * light on a dark machine keeps landing on dark. Caught by the e2e check, which
 * compares the appendix against /people rather than against a literal.
 *
 * Taken from a built page rather than recomputed, because the hash is
 * Docusaurus's business and only the emitted script says what it settled on.
 */
function readThemeStorageKey(outDir) {
  const probe = path.join(outDir, 'people.html');
  const html = fs.existsSync(probe) ? fs.readFileSync(probe, 'utf8') : '';
  const match = html.match(/localStorage\.getItem\(["'](theme[^"']*)["']\)/);
  if (!match) {
    throw new Error(
      `people-evidence: no localStorage theme key in ${probe} — the appendix cannot ` +
        'honour a stored theme choice without the key the site actually writes',
    );
  }
  return match[1];
}

function builtStylesheet(outDir, baseUrl) {
  const dir = path.join(outDir, 'assets', 'css');
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((file) => /^styles\.[a-f0-9]+\.css$/.test(file));
  if (files.length !== 1) return null;
  return `${baseUrl}assets/css/${files[0]}`;
}

// How many sections above each letter heading are never skipped by
// content-visibility. Measured 2026-11-12: with none, a letter jump landed
// 500-1,000px low at 1440×900 and 2,000-2,600px low at 390; with three it was
// exact at 900px tall but up to 480px low at 1920×1300; with six it was exact
// at 390, 768, 1440 and 1920 wide.
const EDGE_SECTIONS = 6;
// The sections just before a letter heading, by :has(), so the markup stays
// the `<section class="person" id="…">` validate-build.mjs reads.
const EDGE_SELECTOR = Array.from(
  {length: EDGE_SECTIONS},
  (_, back) => `section.person:has(${'+ * '.repeat(back)}+ h2.letter)`,
).join(', ');

// Small, and written for the document it styles. The site stylesheet supplies
// the tokens (--hub-*, --ifm-*) and the type; this only lays the sections out.
const APPENDIX_CSS = `
  body { margin: 0; font-family: var(--ifm-font-family-base, system-ui, sans-serif); color: var(--ifm-font-color-base, #1f2328); background: var(--hub-page-bg, #fff); line-height: 1.5; }
  .skip { position: absolute; left: -100vw; top: 0; padding: 0.5rem 1rem; background: var(--hub-page-bg, #fff); }
  .skip:focus { left: 0; z-index: 10; }
  main { max-width: 52rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; }
  header p.eyebrow { margin: 0 0 0.25rem; font-size: var(--hub-type-meta, 0.8125rem); text-transform: uppercase; letter-spacing: 0.04em; color: var(--hub-muted-text, #59636e); }
  h1 { font-size: var(--hub-type-title, 1.75rem); font-weight: var(--hub-weight-strong, 600); margin: 0 0 0.5rem; }
  .lede { margin: 0 0 0.5rem; font-size: var(--hub-type-lead, 1.125rem); }
  .summary, .checked, .role { color: var(--hub-muted-text, #59636e); font-size: var(--hub-type-small, 0.875rem); }
  .summary { margin: 0 0 1rem; }
  /* The letter index: one row of letters, each to the first person filed
     under it; it wraps on a phone. */
  nav.letters { display: flex; flex-wrap: wrap; gap: 0.25rem; margin: 0 0 2rem; padding: 0; }
  nav.letters a { display: inline-grid; place-items: center; min-width: 2rem; height: 2rem; border: 1px solid var(--hub-border, #d1d9e0); border-radius: var(--hub-radius-sm, 6px); font-variant-numeric: tabular-nums; text-decoration: none; }
  nav.letters a:hover { background: var(--hub-surface, #f6f8fa); text-decoration: underline; }
  h2.letter { position: sticky; top: 0; z-index: 1; margin: 1.5rem 0 0; padding: 0.5rem 0; background: var(--hub-page-bg, #fff); border-bottom: 1px solid var(--hub-border, #d1d9e0); font-size: var(--hub-type-body, 1rem); font-weight: var(--hub-weight-strong, 600); }
  /* 1,122 sections: the browser lays out only those near the screen (about
     0.5 s sooner to first paint on a throttled phone). The last few before
     each letter are always laid out, so a letter jump lands on its letter:
     otherwise they render after the jump, at their real heights rather than
     the estimate, and push the letter a screen or more down. */
  section.person { padding: 1rem 0; border-top: 1px solid var(--hub-border-muted, #e7ebef); content-visibility: auto; contain-intrinsic-size: auto 22rem; }
  ${EDGE_SELECTOR} { content-visibility: visible; }
  h2.letter + section.person { border-top: 0; }
  section.person h3 { font-size: var(--hub-type-subsection, 1.25rem); font-weight: var(--hub-weight-strong, 600); margin: 0 0 0.15rem; }
  section.person h3 .kind { color: var(--hub-muted-text, #59636e); font-size: var(--hub-type-micro, 0.75rem); font-weight: var(--hub-weight-regular, 400); white-space: nowrap; }
  section.person h3 a { color: inherit; }
  section.person h4 { font-size: var(--hub-type-small, 0.875rem); font-weight: var(--hub-weight-strong, 600); margin: 0.75rem 0 0.25rem; }
  @media (pointer: coarse) { nav.letters a { min-width: 44px; height: 44px; } }
  section.person p { margin: 0.25rem 0; }
  .note { padding-left: 0.5rem; border-left: 3px solid var(--ifm-color-warning-dark, #9a6700); color: var(--hub-muted-text, #59636e); font-size: var(--hub-type-small, 0.875rem); }
  ul.links { display: flex; flex-wrap: wrap; gap: 0.3rem; list-style: none; margin: 0.4rem 0 0; padding: 0; }
  ul.links a { display: inline-block; padding: 0.12rem 0.5rem; border: 1px solid var(--hub-border, #d1d9e0); border-radius: var(--hub-radius-sm, 6px); text-decoration: none; font-size: var(--hub-type-small, 0.875rem); }
  ul.links a.primary { border-color: var(--ifm-color-primary, #0969da); font-weight: var(--hub-weight-strong, 600); }
  ul.evidence { margin: 0; padding-left: 1.2rem; }
  ul.evidence li { margin-bottom: 0.3rem; }
  /* The lead word ("Topics:", "Similar:") is muted by colouring the whole
     line and letting the links keep --ifm-link-color, rather than by wrapping
     each lead in a span: 1,992 spans across the page bought nothing a
     stylesheet could not say. */
  .topics, .related, .works { font-size: var(--hub-type-small, 0.875rem); color: var(--hub-muted-text, #59636e); }
  .back { margin-top: 0.5rem; font-size: var(--hub-type-small, 0.875rem); }
`;

/**
 * Dark without JavaScript, and the reader's own choice with it.
 *
 * The @media block is the one that matters: it is what a reader with
 * scripting off gets, and it is guarded `:not([data-theme="light"])` so the
 * stored choice below can still overrule the system preference. The script is
 * the smaller half — it only replays localStorage, the key the site's own
 * theme toggle writes, before first paint. Inline and try/catch'd: an external
 * file would flash, and storage throws outright in some privacy modes.
 */
function themeHead(darkTokens, themeKey) {
  return [
    '<meta name="color-scheme" content="light dark">',
    `<style>@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${darkTokens} } }</style>`,
    `<script>try{var t=localStorage.getItem(${JSON.stringify(themeKey)});` +
      'if(t==="dark"||t==="light")document.documentElement.dataset.theme=t;}catch(e){}</script>',
  ].join('\n');
}

function renderAppendix({
  data,
  vocab,
  siteConfig,
  stylesheet,
  languageLabels,
  darkTokens,
  themeKey,
  works,
  covers = {},
}) {
  const {baseUrl, url} = siteConfig;
  const byId = new Map(data.people.map((person) => [person.id, person]));
  const canonical = `${url.replace(/\/$/, '')}${baseUrl}${APPENDIX_DIR.split(path.sep).join('/')}/`;
  const peoplePage = `${baseUrl}people`;
  const reviewed = reviewedOn(data);

  let previousLetter = '';
  const sections = vocab.order.map((id) => {
    const person = byId.get(id);
    // The kind of person, in the singular tag a row on /people prints beside
    // the name ("Teacher or creator", not the group "Teachers & …").
    const kind = vocab.PERSON_TYPE_SINGULAR[person.personType] ?? person.personType;
    const role =
      person.org && !person.role.toLowerCase().includes(person.org.toLowerCase())
        ? `${person.role} · ${person.org}`
        : person.role;
    const links = vocab.LINK_ORDER.filter((key) => person.links[key])
      .map(
        (key) =>
          `<li><a${key === person.primaryPlatform ? ' class="primary"' : ''} href="${escapeHtml(
            person.links[key],
          )}" rel="noopener nofollow">${escapeHtml(vocab.linkLabels[person.id]?.[key] ?? key)}</a></li>`,
      )
      .join('');
    // Our own descriptions of the sources, their dates the house way ("3 Sep
    // 2026"), as the People page prints them; anything quoted stays quoted.
    const evidence = person.evidence
      .map(
        (item) =>
          `<li>${escapeHtml(datesInProse(item.shows))} <a href="${escapeHtml(
            item.url,
          )}" rel="noopener nofollow">source</a></li>`,
      )
      .join('');
    const languages =
      person.languages && person.languages.some((code) => code !== 'en')
        ? ` · publishes in ${person.languages.map((code) => languageLabels[code] ?? code).join(', ')}`
        : '';
    const region = person.region ? ` · ${vocab.REGION_LABELS[person.region] ?? person.region}` : '';
    // The two rows the open card carries that the compact card cannot: the
    // topics crossing into the Landscape, and the neighbours. With JavaScript
    // off there is no open card, so without these the appendix was the only
    // page such a reader could reach and it was a dead end.
    const topics = person.topics
      .map(
        (topic) =>
          `<a href="${baseUrl}landscape?topic=${escapeHtml(topic)}">${escapeHtml(
            vocab.TOPIC_LABELS[topic] ?? topic,
          )}</a>`,
      )
      .join(', ');
    // Anchors INSIDE this document. On the board these point at tiles a filter
    // may have hidden; here every section is always present, so the jump lands.
    // "On this site:" — the rows this person makes, from their own `works`,
    // resolved by plugins/materials-index.js (people-works.json) to the same
    // destination every other surface links a row to. Only when there are any:
    // unlike "Similar:", an empty line here would say nothing true.
    // Each link is preceded by the shelf it sits on ("Full courses:
    // …"), as on the card, so a reader knows what a link opens before they
    // follow it. The links stay in `works` order: validate-build pairs them
    // with their ids by position.
    const onHub = (works[person.id] ?? [])
      .map(
        (row) =>
          `${row.kind ? `${escapeHtml(row.kind)}: ` : ''}<a href="${escapeHtml(
            `${baseUrl}${row.href.replace(/^\//, '')}`,
          )}">${escapeHtml(row.name)}</a>${row.pick ? ' (featured)' : ''}`,
      )
      .join('; ');
    // "Tools they cover:" — the open card's line, each tool linking its guide
    // (the card's chip narrows the board instead, which needs JavaScript).
    const tools = (covers[person.id] ?? [])
      .map((tool) => `<a href="${escapeHtml(`${baseUrl}${tool.href.replace(/^\//, '')}`)}">${escapeHtml(tool.name)}</a>`)
      .join(', ');
    const similar = (vocab.related[person.id] ?? [])
      .map((otherId) => byId.get(otherId))
      .filter(Boolean)
      .map((other) => `<a href="#${escapeHtml(other.id)}">${escapeHtml(other.name)}</a>`)
      .join(', ');
    const letter = vocab.letters[person.id];
    const opensLetter = letter !== previousLetter;
    previousLetter = letter;
    return [
      opensLetter
        ? `<h2 class="letter" id="letter-${letter === '#' ? 'other' : escapeHtml(letter)}">${
            letter === '#' ? '# <span class="role">names without a Latin spelling</span>' : escapeHtml(letter)
          }</h2>`
        : '',
      `<section class="person" id="${escapeHtml(person.id)}">`,
      `<h3><a href="${peoplePage}#person-${escapeHtml(person.id)}">${escapeHtml(person.name)}</a>${
        kind ? ` <span class="kind">${escapeHtml(kind)}</span>` : ''
      }</h3>`,
      `<p class="role">${escapeHtml(role)}</p>`,
      `<p>${escapeHtml(datesInProse(person.publishes))}</p>`,
      person.note ? `<p class="note">${escapeHtml(person.note)}</p>` : '',
      `<ul class="links" aria-label="Where ${escapeHtml(person.name)} publishes">${links}</ul>`,
      onHub ? `<p class="works">On this site: ${onHub}</p>` : '',
      `<p class="topics">Topics: ${topics || 'none recorded'}</p>`,
      tools ? `<p class="topics">Tools they cover: ${tools}</p>` : '',
      `<h4>Why this person is listed</h4>`,
      `<ul class="evidence">${evidence}</ul>`,
      `<p class="checked">Checked ${dayHtml(person.checked)}${escapeHtml(languages)}${escapeHtml(region)}</p>`,
      `<p class="related">Similar: ${similar || 'none'}</p>`,
      `<p class="back"><a href="${peoplePage}#person-${escapeHtml(person.id)}">Back to this person on People to follow</a></p>`,
      `</section>`,
    ].join('\n');
  });

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Why each person is listed — People to follow</title>',
    '<meta name="description" content="The evidence behind every entry on People to follow: what each person publishes, where, and the public pages that show it, with the date each was checked.">',
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    stylesheet ? `<link rel="stylesheet" href="${escapeHtml(stylesheet)}">` : '',
    `<style>${APPENDIX_CSS}</style>`,
    themeHead(darkTokens, themeKey),
    '</head>',
    '<body>',
    '<a class="skip" href="#__docusaurus_skipToContent_fallback">Skip to main content</a>',
    '<main id="__docusaurus_skipToContent_fallback">',
    '<header>',
    `<p class="eyebrow"><a href="${peoplePage}">People to follow</a></p>`,
    '<h1>Why each person is listed</h1>',
    `<p class="lede">The evidence behind every entry on <a href="${peoplePage}">People to follow</a>: for each person, what they publish, where, and the public pages that show it, with the date we last checked. This is the same record each entry opens to; it lives here so it can be read and linked to without JavaScript.</p>`,
    `<p class="summary">${data.people.length.toLocaleString('en-US')} people${
      reviewed ? ` · reviewed ${dayHtml(reviewed)}` : ''
    }</p>`,
    `<nav class="letters" aria-label="Jump to a letter">${[...new Set(vocab.order.map((id) => vocab.letters[id]))]
      .map((letter) => `<a href="#letter-${letter === '#' ? 'other' : escapeHtml(letter)}">${escapeHtml(letter)}</a>`)
      .join('')}</nav>`,
    '</header>',
    ...sections,
    '</main>',
    '</body>',
    '</html>',
  ]
    .filter(Boolean)
    .join('\n');
}

module.exports = function peopleEvidencePlugin(context) {
  const {siteDir} = context;
  return {
    name: 'people-evidence',
    getPathsToWatch() {
      return [path.join(siteDir, 'data', 'people.json')];
    },
    async loadContent() {
      const data = readPeople(siteDir);
      // `publishes` STAYS in the eager payload. It was split out on 2026-09-10
      // for a measured 42% of this page's gzip, and the split was reverted the
      // same day because it broke a contract this repo tests: a person card must
      // name, explain, link and cite WITHOUT JavaScript
      // (tests/e2e/no-javascript.spec.ts asserts a `publishes_` element over 20
      // characters on sampled cards, and tests/e2e/people.spec.ts spells the
      // shape out — "name, role, what they publish, every public link").
      //
      // The trade was not available. The 42% was measured on people.html, which
      // IS the server-rendered markup a no-JS reader receives, so the saving and
      // the contract are the same bytes. Keeping the sentence in the markup while
      // dropping it from the client module is not a way out either: React
      // hydrates from that module and would render a different card.
      //
      // Two things I had believed made the split safe were wrong, and both are
      // worth leaving here. The card is a native <details>, so it DOES open
      // without JavaScript — "none of it is visible at load" is not "nobody can
      // see it". And the appendix carrying the same sentence makes it reachable
      // in one more click, which is not the same as present.
      const people = data.people.map((person) => {
        const {evidence, ...rest} = person;
        return rest;
      });
      return {
        // `checked` is the derived review date (reviewedOn), not the file's
        // own top-level field, which is on its way out of the data.
        slim: {checked: reviewedOn(data), people},
        intro: peopleIntroRecords(data.people),
        ...buildPeopleEvidenceProjection(data.people),
      };
    },
    async contentLoaded({content, actions}) {
      await Promise.all([
        actions.createData('people-slim.json', JSON.stringify(content.slim)),
        actions.createData('people-search-words.json', JSON.stringify(content.search)),
        actions.createData('people-intro.json', JSON.stringify(content.intro)),
        actions.createData('people-evidence-loaders.js', peopleEvidenceLoaders()),
        ...content.buckets.map((bucket, index) =>
          actions.createData(`people-evidence-${index}.json`, JSON.stringify(bucket)),
        ),
      ]);
    },
    async postBuild({outDir, siteConfig}) {
      const data = readPeople(siteDir);
      const vocab = readVocabulary(siteDir);
      const languageLabels = JSON.parse(
        fs.readFileSync(path.join(siteDir, 'src', 'data', 'languageLabels.json'), 'utf8'),
      );
      const html = renderAppendix({
        data,
        vocab,
        siteConfig,
        stylesheet: builtStylesheet(outDir, siteConfig.baseUrl),
        languageLabels,
        darkTokens: readDarkTokens(siteDir),
        themeKey: readThemeStorageKey(outDir),
        works: readWorks(context.generatedFilesDir),
        covers: readCovers(context.generatedFilesDir),
      });
      const dir = path.join(outDir, APPENDIX_DIR);
      fs.mkdirSync(dir, {recursive: true});
      fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    },
  };
};

module.exports.peopleIntroRecords = peopleIntroRecords;
