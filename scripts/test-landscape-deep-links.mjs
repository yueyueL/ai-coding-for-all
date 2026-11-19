// CHECK — every `/landscape?q=` deep link in docs/ and blog/ still finds
// something, executed through the filter the page itself runs.
//
// Prose links a reader to the map with a pre-filled query: "([map](/landscape
// ?q=CMU%2015-113))". Nothing had ever run those queries. They are written by
// hand against an entry name, and the entry name is edited by a different
// process (audits rename entries; the reader-facing name for a hub item is the
// page's own front-matter title, so a title edit silently rewrites the
// haystack). When the two drift apart the link does not 404 and no link
// checker notices — the reader lands on /landscape, sees "10 of 1414 shown —
// closest related entries fill the remaining results", and nothing on screen
// marks which tile was meant. That is the whole failure: a dead deep link is
// invisible to every other gate in this repo, including the build.
//
// Found on 2026-08-13, first run: `?q=UC Berkeley LLM Agents MOOC` matched 0
// of 1414. The entry is "Berkeley RDI LLM Agents MOOCs (2024–2025 archives)";
// its haystack carries berkeley/llm/agents/mooc but never the token "uc", and
// the filter is AND-over-tokens, so one stray word answers with nothing.
//
// THE THRESHOLD, AND WHY IT IS ONLY ZERO.
// Zero literal matches is unambiguously broken: the author aimed at an entry
// and the query reaches none, so the reader is shown related guesses instead
// of the thing the sentence promised. Everything above zero is a judgement
// call this script must not make. A large result set is not a defect — a link
// may legitimately point at a whole shelf, and `?q=accessibility` returning
// eighty entries would be correct. Measured after the 2026-08-13 fixes, the
// largest count among all 46 links is 3, so an upper bound of, say, 25 would
// pass today and would fire the first time somebody writes a correct
// category-wide link. This repo's rule is that a checker which fires on
// something correct is worse than no checker, so there is no upper gate: every
// count is PRINTED, ascending, and a person reads the drift.
//
// Two further failures are gated because they are equally unambiguous, not
// because instances exist today: a query whose percent-encoding does not
// decode, and an empty `?q=`, which filters nothing and makes the deep link a
// plain link to /landscape.
//
// WHICH DATA. The reader-facing haystack is the GENERATED landscape, because
// for hub items the plugin substitutes the docs page title and description for
// the name and summary in data/landscape.json. The difference is real and
// large: `?q=Building AI` matched 46 in the source file and 54 in the
// generated one. This script used to fall back to the source file when no
// build existed, on the strength of a 2026-08-13 measurement that both gave
// the same zero / non-zero verdicts. That stopped being true: on 2026-09-18,
// without .docusaurus/, two correct links to hub rows (Capacita GOV.BR,
// Project SPARTA) failed as zero-match, because a hub stub in the source has
// no name at all. So it now does what test-entry-findability does — refuse
// without a build, and refuse a build that no longer describes the catalogue —
// rather than answer from a corpus the reader never sees.
//
// Facet params (`&cost=`) would narrow further; no link carries any today, so
// the printed count is the text filter's answer alone.
//
//   node --experimental-strip-types scripts/test-landscape-deep-links.mjs
//   (run after `npm run build`; it refuses without one)

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {itemHaystack, matchesQuery} from '../src/lib/landscapeFilter.ts';

const require = createRequire(import.meta.url);
const {isTombstone} = require('../plugins/lib/row-state.js');
const {canonicalRowId} = require('../plugins/lib/row-href.js');

const projectRoot = process.cwd();
const generatedLandscape = path.join(
  projectRoot,
  '.docusaurus',
  'materials-index',
  'default',
  'landscape.json',
);
const sourceLandscape = path.join(projectRoot, 'data', 'landscape.json');
if (!fs.existsSync(generatedLandscape)) {
  console.error(
    'landscape deep links: .docusaurus/materials-index/default/landscape.json is missing — ' +
      'run npm run build first. Refusing to match against data/landscape.json instead: a hub ' +
      'row there has no name or summary (the plugin takes both from its docs page), so every ' +
      'correct link to one would fail as matching nothing.',
  );
  process.exit(1);
}
const dataFile = generatedLandscape;
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

// A build that predates the catalogue answers for rows that are gone and
// cannot see rows that were added — and the fragment rule below asks about
// exactly one row by id. Compared by id set, not mtime, for the reason
// test-entry-findability gives: the tooling rewrites these files
// byte-identically all the time, and a timestamp would hard-red a correct tree.
{
  const idSet = (parsed) => {
    const ids = [];
    for (const category of parsed.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (isTombstone(item)) continue;
          ids.push(canonicalRowId(item));
        }
      }
    }
    return ids.sort().join('\n');
  };
  const built = idSet(data);
  const source = idSet(JSON.parse(fs.readFileSync(sourceLandscape, 'utf8')));
  if (built !== source) {
    const countOf = (joined) => (joined === '' ? 0 : joined.split('\n').length);
    console.error(
      `landscape deep links: the generated landscape does not describe the current catalogue — ` +
        `.docusaurus has ${countOf(built)} entries, data/landscape.json has ${countOf(source)}. ` +
        `Run npm run build.`,
    );
    process.exit(1);
  }
}

// Same construction the page performs: shelf label rides along in the
// haystack, retired entries are not rendered and so must not be matchable.
const haystacks = [];
const names = [];
// id -> index into the two arrays above, for the fragment rule below.
const indexById = new Map();
for (const category of data.categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      if (isTombstone(item)) continue;
      indexById.set(item.id, haystacks.length);
      haystacks.push(itemHaystack(item, sub.label));
      names.push(item.name ?? item.id ?? item.permalink ?? '(unnamed)');
    }
  }
}

function markdownFiles(dir, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) markdownFiles(full, found);
    else if (/\.mdx?$/.test(entry.name)) found.push(full);
  }
  return found;
}

// Stops at '&' so facet params stay out of the text query, exactly as the page
// reads them. Parentheses INSIDE the query are kept: markdown balances them, so
// `?q=Teaching Computational Thinking (University of Canterbury)` reaches the
// reader whole, and a regex that stopped at the first ')' tested a prefix — it
// would keep passing after a rename that only changed the parenthesised half,
// which is the commonest shape of name in this catalogue.
//
// Stops at '#' as well, since 2026-09-18: the house form for a link to one row
// is now `/landscape?q=<Name>#landscape-entry-<id>` (the fragment is what
// plugins/lib/relationships.js reads for "Mentioned in:"), and the browser never
// sends a fragment as part of the query. Read through it, the query became
// "<Name>#landscape-entry-<id>" and matched nothing.
const DEEP_LINK =
  /\/landscape\?q=([^)\s"'<>&#]*(?:\([^)]*\)[^)\s"'<>&#]*)*)/g;

// The WHOLE file, not line by line. This prose is hard-wrapped near 80 columns,
// so a link's [label] frequently sits on the line above its (url) — and a
// line-by-line scan recovered an empty label for those, which the word-boundary
// check below treats exactly like a deliberate skip. Twelve real product labels
// were silently outside that check until this was measured.
const LABEL_BEFORE = /\[([^\]]{1,200})\]\($/s;
const links = [];
for (const file of [
  ...markdownFiles(path.join(projectRoot, 'docs')),
  ...markdownFiles(path.join(projectRoot, 'blog')),
]) {
  const relative = path.relative(projectRoot, file);
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(DEEP_LINK)) {
    const before = text.slice(0, match.index);
    // Newlines inside a label are wrapping, not structure; collapse them so the
    // label reads as the reader sees it.
    const label = (LABEL_BEFORE.exec(before)?.[1] ?? '').replace(/\s+/g, ' ').trim();
    const line = before.split('\n').length;
    // The rest of the same URL, up to where markdown or HTML ends it: facet
    // params, then the fragment, if any. Read separately because DEEP_LINK
    // stops at '&' and '#' on purpose.
    const rest = /^[^\s)"'<>]*/.exec(text.slice(match.index + match[0].length))[0];
    const hashAt = rest.indexOf('#');
    const fragment = hashAt >= 0 ? rest.slice(hashAt + 1) : '';
    links.push({file: relative, line, raw: match[1], label, fragment});
  }
}

const errors = [];
const where = (link) => `${link.file}:${link.line}`;

const results = new Map();
for (const link of links) {
  let query;
  try {
    query = decodeURIComponent(link.raw).replace(/\+/g, ' ').trim();
  } catch {
    errors.push(
      `${where(link)}: '?q=${link.raw}' is not valid percent-encoding, so the ` +
        `page cannot read the query at all`,
    );
    continue;
  }
  if (query === '') {
    errors.push(
      `${where(link)}: '?q=' is empty — the link filters nothing and is a ` +
        `plain link to /landscape; drop the parameter or name the entry`,
    );
    continue;
  }
  if (!results.has(query)) {
    const matched = [];
    haystacks.forEach((haystack, index) => {
      if (matchesQuery(haystack, query)) matched.push(names[index]);
    });
    results.set(query, {matched, links: []});
  }
  results.get(query).links.push(link);
}

for (const [query, {matched, links: queryLinks}] of results) {
  if (matched.length > 0) continue;
  errors.push(
    `${queryLinks.map(where).join(', ')}: '?q=${query}' matches 0 of ` +
      `${haystacks.length} entries — the reader gets related guesses, not the ` +
      `entry the sentence promised; use words that appear in the entry's name ` +
      `or summary (\`npm run landscape:find\` finds them)`,
  );
}

// THE FRAGMENT'S ROW MUST SURVIVE THE QUERY.
//
// Added 2026-09-18 with the house form for a link to one row,
// `/landscape?q=<Name>#landscape-entry-<id>`. The two halves are read by
// different things and nothing compared them: the build's broken-anchor check
// sees only the fragment, against the UNFILTERED server-rendered map, so any
// real id passes; the zero-match rule above sees only the query, so any query
// matching anything passes; and "Mentioned in:" (plugins/lib/relationships.js)
// trusts the fragment. `[garak](/landscape?q=GuardDog#landscape-entry-garak)`
// passed all three, credited the page to garak, and sent the reader to a map
// filtered to GuardDog where the garak tile is not rendered — the deep-link
// effect finds no target, and garak is no retired alias, so nothing opens.
//
// So: a `#landscape-entry-<id>` on a `?q=` link must name a row that exists,
// and that row's own haystack must match the query. Other fragments are left
// alone — they do not name a row.
const retiredFile = path.join(projectRoot, 'data', 'retired-ids.json');
const retiredLandscape = fs.existsSync(retiredFile)
  ? JSON.parse(fs.readFileSync(retiredFile, 'utf8')).landscape ?? {}
  : {};
/** Why this `?q=` link's #landscape-entry- fragment is wrong, or null. */
function fragmentProblem(fragment, query) {
  let id;
  try {
    id = decodeURIComponent(fragment.slice('landscape-entry-'.length));
  } catch {
    return `'#${fragment}' is not valid percent-encoding`;
  }
  const index = indexById.get(id);
  if (index === undefined) {
    const retired = Object.hasOwn(retiredLandscape, id) ? retiredLandscape[id] : null;
    return (
      `'#landscape-entry-${id}' names no row on the map` +
      (retired
        ? ` — it was retired (${retired.reason})${
            retired.replacedBy ? `; link #landscape-entry-${retired.replacedBy} instead` : ''
          }`
        : ' — check the id with `npm run landscape:find`')
    );
  }
  if (!matchesQuery(haystacks[index], query)) {
    return (
      `'?q=${query}' filters away the row its fragment names ` +
      `(#landscape-entry-${id}, ${JSON.stringify(names[index])}) — the reader lands on a map ` +
      `without that tile and nothing opens; make the query the row's name`
    );
  }
  return null;
}

// Controls on each side, every run, against the rows actually loaded: a row's
// own name keeps it (must not fire), another row's name that filters it away
// fires, and so does an id no row carries.
{
  const [controlId, controlIndex] = indexById.entries().next().value;
  const ownName = names[controlIndex];
  const otherIndex = names.findIndex((name) => !matchesQuery(haystacks[controlIndex], name));
  const cases = [
    [`landscape-entry-${encodeURIComponent(controlId)}`, ownName, false],
    [`landscape-entry-${encodeURIComponent(controlId)}`, names[otherIndex], true],
    ['landscape-entry-no-such-row-anywhere', ownName, true],
  ];
  for (const [fragment, query, fires] of cases) {
    if ((fragmentProblem(fragment, query) !== null) !== fires) {
      errors.push(
        `self-check: the fragment rule ${fires ? 'did not fire' : 'fired'} on ` +
          `?q=${query}#${fragment}`,
      );
    }
  }
}

let fragmentLinks = 0;
for (const [query, {links: queryLinks}] of results) {
  for (const link of queryLinks) {
    if (!link.fragment.startsWith('landscape-entry-')) continue;
    fragmentLinks += 1;
    const problem = fragmentProblem(link.fragment, query);
    if (problem) errors.push(`${where(link)}: ${problem}`);
  }
}

// A PRODUCT-SHAPED LABEL MUST SHARE A WORD WITH SOMETHING IT REACHES.
//
// Found 2026-08-29: twelve links reading "Acode" resolved to exactly one entry
// — MigraCode Barcelona — because the catalogue entry for Acode had been
// removed and "MigraCode" CONTAINS the letters "acode". Every existing gate
// passed: the query matched one entry, so the zero-match rule above was
// satisfied, and this script printed `"Acode" [12 links] → MigraCode
// Barcelona` and called it a pass. On the phone lane — the route for a reader
// with no computer — a row describing a "non-AI editor" opened the map
// filtered to a migrant coding school in Spain.
//
// WHY WORD BOUNDARIES, AND NOT SUBSTRINGS. A substring test is what created
// the bug and what hid it. Measured over all 356 deep links: comparing whole
// normalised strings flags 50 links, nearly all correct, because the label is
// often just "map"; comparing the QUERY flags 21, again mostly correct,
// because a good query may describe an entry rather than name it
// ("?q=shows step-by-step memory" → Python Tutor). Comparing WORDS of a
// product-shaped label flags exactly the twelve broken ones and nothing else.
//
// WHY ONLY SOME LABELS. Generic labels — "map", "Map card", "Landscape entry"
// — say nothing about the target and are skipped, or this fires on links that
// are right. That exclusion is the reason the rule is safe to gate; without it
// this check would be the "fires on something correct" mistake the threshold
// note above warns against.
const GENERIC_LABEL = /^(map|map card|landscape entry|entry|card|search|see|here|this)$/i;
const labelWords = (text) =>
  new Set(
    text
      .toLowerCase()
      .normalize('NFC')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 2),
  );

for (const [query, {matched, links: queryLinks}] of results) {
  if (matched.length === 0) continue;
  const matchWords = matched.map((name) => labelWords(name));
  for (const link of queryLinks) {
    const label = link.label.replace(/\s*\(map\)\s*$/i, '').trim();
    if (!label || label.length <= 3 || GENERIC_LABEL.test(label)) continue;
    const wanted = labelWords(label);
    if (wanted.size === 0) continue;
    const shares = matchWords.some((names) => {
      for (const word of wanted) if (names.has(word)) return true;
      return false;
    });
    if (shares) continue;
    errors.push(
      `${where(link)}: the link reads ${JSON.stringify(label)} but '?q=${query}' ` +
        `reaches ${matched.slice(0, 3).map((n) => JSON.stringify(n)).join(', ')}` +
        `${matched.length > 3 ? ` and ${matched.length - 3} more` : ''}, which share ` +
        `no word with it — the reader clicks a name and lands on something else. ` +
        `Usually the entry was removed and the query now matches an unrelated one ` +
        `by substring.`,
    );
  }
}

const ordered = [...results.entries()].sort(
  (a, b) => a[1].matched.length - b[1].matched.length || a[0].localeCompare(b[0]),
);
for (const [query, {matched, links: queryLinks}] of ordered) {
  const sample =
    matched.length > 0 && matched.length <= 3 ? `  → ${matched.join(' | ')}` : '';
  console.log(
    `  ${String(matched.length).padStart(4)}  ${JSON.stringify(query)}` +
      ` [${queryLinks.length} link${queryLinks.length === 1 ? '' : 's'}]${sample}`,
  );
}

if (errors.length > 0) {
  console.error(`Landscape deep links failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `\nLandscape deep links passed: ${links.length} link(s), ${results.size} ` +
      `unique quer${results.size === 1 ? 'y' : 'ies'}, every one matches at ` +
      `least one of ${haystacks.length} entries, and ${fragmentLinks} ` +
      `#landscape-entry- fragment(s) name a row their query keeps (source: ${path.relative(
        projectRoot,
        dataFile,
      )}).`,
  );
}
