import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {meritWordsInGuide} from './lib/guide-merit-words.mjs';

import {
  isRealTutorialPath,
  tutorialStepContractErrors,
} from './lib/tutorial-teaching-contract.mjs';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const tagsFile = path.join(docsRoot, 'tags.yml');
const guidedPathFile = path.join(projectRoot, 'src/data/guidedPath.json');
const fullPathFile = path.join(
  docsRoot,
  'start-here/paths/the-full-path.md',
);
const tutorialRoot = path.join(docsRoot, 'tutorials');
const skillsRoot = path.join(docsRoot, 'skills');
const researchRoot = path.join(docsRoot, 'learn/research-evidence');
const languageLabelsFile = path.join(
  projectRoot,
  'src/data/languageLabels.json',
);

const LEVELS = new Set(['newcomer', 'intermediate', 'advanced']);
const COSTS = new Set([
  'free',
  'free-tier',
  'freemium',
  'student',
  'paid',
  'unknown',
]);
const MATURITIES = new Set(['established', 'experimental']);
const TUTORIAL_STATUSES = new Set(['established', 'experimental']);
const STUDY_DESIGNS = new Set([
  'randomized-trial',
  'field-experiment',
  'deployment-study',
  'benchmark',
]);
const PUBLICATION_STATUSES = new Set(['peer-reviewed', 'preprint']);
const LANGUAGE_CODES = new Set(
  Object.keys(JSON.parse(fs.readFileSync(languageLabelsFile, 'utf8'))),
);

// Added 2026-07-25 so a reader can browse by what they will actually be doing
// and by who made the thing. Both start OPTIONAL on purpose: making them
// required before the 221-entry backfill lands would fail the build on the first
// commit of the backfill itself. Flip REQUIRE_BROWSE_AXES to true once
// `format:` and `made_by:` are present on every entry — the count check below
// prints how far off that is, so the switch is evidence-based rather than hopeful.
// `unknown` is a first-class evidence state for an externally described
// program whose official page does not establish how it is delivered. It has
// no browse tag: absence of evidence must not put an entry into a made-up
// activity route.
const FORMATS = new Set([
  'video',
  'reading',
  'interactive',
  'mixed',
  'unknown',
]);
// Extended 2026-08-04 from 4 values, on the faceted-restructure plan the
// maintainer chose. 'community' had become a 48-page attic holding Karpathy,
// freeCodeCamp, W3C and Reddit at once, and 'vendor' hid the difference
// between a company selling the tool it teaches and a company whose business
// IS the teaching. The printed decision test for every page: WHO CAN LEGALLY
// RELICENSE OR TAKE THE MATERIAL DOWN? A person -> individual; a charity,
// foundation or consortium -> nonprofit; a maintainer collective under open
// governance -> open-project; a company -> product-company when its business
// is the tools/models the material concerns (incl. corporate CSR programs),
// commercial-publisher when its business is the content itself. The audit
// fired immediately: Fireship was filed as 'vendor' (it is one person) and
// Accessibility Insights as 'community' (it is Microsoft).
//
// The list itself lives in plugins/lib/made-by.js since 2026-09-24, shared
// with scripts/validate-landscape.mjs (map-only rows carry the same facet as
// `madeBy`) and the maps' filters, so the two spellings cannot drift apart.
const MADE_BY = new Set(createRequire(import.meta.url)('../plugins/lib/made-by.js').MADE_BY_VALUES);
// Who can apply, for `access_audience` on an opportunity page — the list a
// map-only row's access.audience uses too (plugins/lib/audience.js).
const {audienceProblems} = createRequire(import.meta.url)('../plugins/lib/audience.js');
const {excludedCountryProblems} = createRequire(import.meta.url)('../plugins/lib/access-countries.js');
const REQUIRE_BROWSE_AXES = true;
const GUIDED_STAGE_COUNT = 5;
const GUIDED_ITEM_COUNT = 10;
const GUIDED_CORE_WORD_CEILING = 18_000;
const GUIDED_CONTRACT_FIELDS = [
  'result',
  'prerequisites',
  'time',
  'device',
  'costAccount',
  'artifact',
  'passGate',
  'recovery',
  'safety',
  'nextDependency',
];

// Each field value must also appear as a tag, or the value is invisible to
// /materials and the tag pages — the whole point of adding it. `mixed` is the
// exception: it means "genuinely both", so it deliberately has no tag rather
// than a route nobody would click.
const FORMAT_TAGS = {video: 'video', reading: 'reading', interactive: 'interactive'};
const MADE_BY_TAGS = {
  university: 'by-university',
  government: 'by-government',
  'product-company': 'by-product-company',
  'commercial-publisher': 'by-commercial-publisher',
  nonprofit: 'by-nonprofit',
  'open-project': 'by-open-project',
  individual: 'by-individual',
};

// A description becomes the page's <meta name="description"> and its
// /materials card text. The shape check ("ends with a period") is satisfied by
// a single character, so a truncated or placeholder value ships silently.
// The shortest real description in the corpus is 78 characters.
const MIN_DESCRIPTION_LENGTH = 40;

// Access metadata is what the Opportunity Navigator filters on. It used to be
// required only inside opportunities/free-training/ (25 of 92 entries), while
// 59 more carried it voluntarily with nothing guarding them. The exempt
// entries are prose guides rather than programs — the same list
// scripts/freshness-report.mjs uses; keep the two in sync by hand, since both
// scripts are deliberately dependency-free.
// eligibility-routes (added 2026-08-20) is a coverage list over already
// verified catalogue entries, not a programme with one region or status.
const ACCESS_EXEMPT_FOLDERS = new Set(['smart-budget', 'eligibility-routes']);
const ACCESS_EXEMPT_FILES = new Set([
  'watchlist.md',
  // A prose guide that lives in students/ beside the programs it unlocks;
  // it is not itself a program, so it has no region/status/deadline.
  'verify-your-student-status.md',
  // Same shape, added 2026-08-14: a prose guide to national supercomputing
  // centres, sitting in cloud-compute/ beside the commercial free tiers. Each
  // centre it names is its own map entry with its own region and status; the
  // guide explains the category and the affiliation gate, so a single
  // access_region for "the world's national HPC centres" would be a fiction.
  'public-national-computing.md',
]);

// Two files claiming the same sidebar_position build fine — Docusaurus breaks
// the tie by filename — so the sidebar order silently stops reflecting
// authored intent and renaming a file reorders it with no diff that says so.
// Four groups had already drifted this way when this check was written. They
// are listed here so the check could go live immediately instead of waiting on
// a content pass; the list only ever shrinks, and the script says so when an
// entry becomes unnecessary.
// Emptied 2026-08-04: the last three colliding pairs were given distinct
// positions (zeste-de-savoir 30->33, code-first-girls 23->34,
// conference-travel-grants 15->14). New collisions are errors, not entries.
const ACCEPTED_POSITION_COLLISIONS = new Set([]);

// Folders knowingly left out of GROUP_ORDER/GROUP_LABELS. Empty, and meant to
// stay that way: docs/start-here/paths/ used to render on /materials under a
// humanized "Paths" heading while its sidebar label read "Starting routes",
// which is exactly the drift this check exists to prevent — it survived only
// because the check used to iterate GROUP_ORDER's own keys. Add an entry here only to unblock a check that would
// otherwise have to wait on a fix elsewhere, and delete it as soon as the fix
// lands; the script says so when that happens.
const ACCEPTED_UNGROUPED_FOLDERS = new Set();

// Notes are not failures: they tell the maintainer that an accepted-gap entry
// above has been fixed and its line can be deleted, so the lists cannot rot
// into permanent exemptions.
const notes = [];

// Frontmatter keys whose value spilled onto an indented continuation line.
// Kept off the returned object (non-enumerable symbol) so the ordinary
// "is this field present" loops are unaffected.
const CONTINUATIONS = Symbol('continuation lines');

function walkMarkdownFiles(directory) {
  const files = [];
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(fullPath));
    } else if (/\.mdx?$/.test(item.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function unquote(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

function parseValue(rawValue) {
  const value = rawValue.trim();
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    return inner ? inner.split(',').map((item) => unquote(item.trim())) : [];
  }
  return unquote(value);
}

function parseFrontmatter(source) {
  // A UTF-8 BOM defeats the /^---/ anchor, and the resulting "missing YAML
  // front matter" sends a contributor hunting for a block they can see in
  // their editor.
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }

  const frontmatter = {};
  const continuations = new Map();
  let lastKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) {
      continue;
    }
    if (/^\s/.test(line)) {
      // This reader only understands single-line scalars and inline lists —
      // the same subset plugins/materials-index.js reads at build time, which
      // is the property that makes the validator and the site agree. Remember
      // which key an indented line belonged to so the error can name the real
      // problem instead of reporting the field as missing.
      if (lastKey !== null && !continuations.has(lastKey)) {
        continuations.set(lastKey, /^\s+-\s/.test(line) ? 'sequence' : 'scalar');
      }
      continue;
    }
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) {
      lastKey = field[1];
      frontmatter[field[1]] = parseValue(field[2]);
    } else {
      lastKey = null;
    }
  }
  Object.defineProperty(frontmatter, CONTINUATIONS, {value: continuations});
  return frontmatter;
}

// Reports a required field that is absent or empty, naming the real cause when
// the value was written in a shape this reader cannot see.
function reportMissingField(file, frontmatter, field, missingMessage) {
  const continuation = frontmatter[CONTINUATIONS]?.get(field);
  if (continuation === 'sequence') {
    report(
      file,
      `'${field}' must be written inline as [a, b, c]; block-style YAML lists are not read by this validator or by plugins/materials-index.js`,
    );
  } else if (continuation === 'scalar') {
    report(
      file,
      `'${field}' must be a single-line value; multi-line YAML scalars are not read by this validator or by plugins/materials-index.js`,
    );
  } else {
    report(file, missingMessage);
  }
}

function declaredTags() {
  const tags = new Set();
  for (const line of fs.readFileSync(tagsFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([a-z0-9-]+):\s*$/);
    if (match) {
      tags.add(match[1]);
    }
  }
  return tags;
}

// Tomorrow rather than today: the maintainer, a contributor, and CI can sit in
// timezones up to 26 hours apart, and dating an entry "today" in UTC+13 must
// not fail on a UTC runner. Anything beyond that is a typo (a mistyped
// "2062-07-24" passes the shape check and then hides the entry from the
// staleness report forever, because that report only looks backwards).
function latestPlausibleCheckDate() {
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidUtcTimestamp(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)
  ) {
    return false;
  }
  const date = new Date(value);
  return (
    !Number.isNaN(date.valueOf()) &&
    date.toISOString().replace('.000Z', 'Z') === value
  );
}

const knownTags = declaredTags();
const errors = [];
let materialCount = 0;
let externalCount = 0;
// Backfill progress for the two browse axes, so the decision to make them
// required is made against a number rather than a hunch. Flipped to required on
// 2026-07-25 at 223/223; the counters stay so the same evidence is available if a
// future field is ever added the same way.
let formatCount = 0;
let madeByCount = 0;

function report(file, message) {
  errors.push(`${path.relative(projectRoot, file)}: ${message}`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function headingTexts(source, level) {
  const prose = source.replace(/```[\s\S]*?```/g, '');
  const marker = '#'.repeat(level);
  return [...prose.matchAll(new RegExp(`^${marker} (.+)$`, 'gm'))].map(
    (match) => match[1].trim(),
  );
}

function sectionAfterHeading(source, headingText) {
  const prose = source.replace(/```[\s\S]*?```/g, '');
  const match = prose.match(
    new RegExp(`^#{2,3} ${escapeRegExp(headingText)}\\s*$`, 'm'),
  );
  if (!match) {
    return null;
  }
  const rest = prose.slice(match.index + match[0].length);
  const next = rest.search(/^#{1,3} /m);
  return (next === -1 ? rest : rest.slice(0, next)).trim();
}

function localIndexSlugs(markdown) {
  return [
    ...markdown.matchAll(/\]\(\.\/([a-z0-9-]+)\/index\.md\)/g),
  ].map((match) => match[1]);
}

function sameList(actual, expected) {
  return (
    actual.length === expected.length &&
    actual.every((item, index) => item === expected[index])
  );
}

function formatList(items) {
  return items.length === 0 ? '(none)' : items.join(', ');
}

// The handbook chapter lists interaction patterns; the tools page lists
// category guides. Those are two legitimate pages, but the enumerations had
// already drifted (evals-observability existed as a shelf while the chapter
// never named it; the chapter has a tenth kind, notebooks, with no tools/
// shelf). Extract both lists and fail when either changes without the
// expected crosswalk being updated.
// CONTRIBUTING.md is the schema a contributor reads. The code is the schema
// they are judged by. They had already drifted: the table published `made_by`
// as `university | vendor | community | government` while the code has allowed
// seven other values since 2026-08-04 — so anyone following our own written
// instructions got their page rejected for a value we told them to use, and
// five keys in daily use appeared nowhere in the table at all.
//
// Restating a schema in prose is worth doing; leaving the restatement
// unchecked is what made it false. This does not verify the descriptions —
// only that every key and every enum value the code enforces is at least
// named where a contributor is told to look.
// A code fence tagged with a language the site cannot highlight renders as
// flat grey text, and says so nowhere. 85 ```bash blocks did exactly that,
// because prism-react-renderer bundles 53 grammars and bash is not one of
// them and `additionalLanguages` had never been set.
//
// The vocabulary is COMPUTED, not listed: the grammars actually bundled, plus
// whatever docusaurus.config.ts loads, plus mermaid (served by
// theme-mermaid, not Prism). A hand-kept list would drift from what the site
// loads, which is the whole defect. Scraping the config as text has
// precedent in validate-governance.mjs and validate-build.mjs.
function validateCodeFenceLanguages() {
  let bundled;
  try {
    bundled = Object.keys(
      createRequire(import.meta.url)('prism-react-renderer').Prism.languages,
    );
  } catch {
    report(
      path.join(projectRoot, 'package.json'),
      'prism-react-renderer could not be read, so fence languages went unchecked — that is a silent pass, not a pass',
    );
    return;
  }
  const configFile = path.join(projectRoot, 'docusaurus.config.ts');
  const config = fs.readFileSync(configFile, 'utf8');
  const additional = config.match(/additionalLanguages:\s*\[([^\]]*)\]/);
  if (!additional) {
    report(
      configFile,
      'themeConfig.prism.additionalLanguages is missing — bash and the other unbundled grammars stop highlighting silently',
    );
  }
  const allowed = new Set([
    ...bundled,
    ...[...(additional?.[1] ?? '').matchAll(/'([a-z0-9+-]+)'/g)].map((m) => m[1]),
    // Rendered by @docusaurus/theme-mermaid, not by Prism.
    'mermaid',
  ]);

  let fences = 0;
  for (const file of walkMarkdownFiles(docsRoot)) {
    fs.readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        const fence = line.match(/^```([a-zA-Z][a-zA-Z0-9+-]*)/);
        if (!fence) return;
        fences += 1;
        if (!allowed.has(fence[1])) {
          report(
            file,
            `line ${index + 1}: code fence language '${fence[1]}' is not bundled and not in additionalLanguages — the block will render unhighlighted, with no warning`,
          );
        }
      });
  }
  if (fences === 0) {
    report(
      configFile,
      'no code fence was found in docs/ at all — the parser has stopped matching, so this check passes vacuously',
    );
  }
}

function validateContributingMatchesSchema() {
  const file = path.join(projectRoot, 'CONTRIBUTING.md');
  if (!fs.existsSync(file)) {
    report(file, 'CONTRIBUTING.md is missing — it publishes the front-matter contract');
    return;
  }
  const text = fs.readFileSync(file, 'utf8');
  for (const key of KNOWN_FRONTMATTER_KEYS) {
    if (!text.includes(`\`${key}\``)) {
      report(
        file,
        `front-matter key '${key}' is enforced by this script but appears nowhere in CONTRIBUTING.md — a contributor cannot follow a rule they are not told`,
      );
    }
  }
  for (const [name, values] of [
    ['made_by', MADE_BY],
    ['cost', COSTS],
    ['level', LEVELS],
    ['format', FORMATS],
    ['maturity', MATURITIES],
    ['study_design', STUDY_DESIGNS],
    ['publication_status', PUBLICATION_STATUSES],
  ]) {
    // CONTRIBUTING has more than one table, and more than one row can open
    // with the same field name — `cost` appears both in the evidence-rules
    // table and in the front-matter table. The row that publishes the
    // vocabulary is whichever one names the most of it, so score them rather
    // than taking the first.
    const rows = text
      .split('\n')
      .filter((line) => line.startsWith(`| \`${name}\` |`));
    if (rows.length === 0) {
      report(file, `CONTRIBUTING.md has no table row for '${name}'`);
      continue;
    }
    const row = rows.reduce((best, candidate) => {
      const score = (line) =>
        [...values].filter((value) => line.includes(`\`${value}\``)).length;
      return score(candidate) > score(best) ? candidate : best;
    });
    for (const value of values) {
      if (!row.includes(`\`${value}\``)) {
        report(
          file,
          `CONTRIBUTING.md's '${name}' row omits the allowed value '${value}'`,
        );
      }
    }
    // The other direction: a value the table offers but the code rejects is
    // worse than an omission, because a contributor will actually use it.
    for (const offered of row.match(/\`[a-z][a-z-]*\`/g) ?? []) {
      const value = offered.slice(1, -1);
      if (value !== name && !values.has(value)) {
        report(
          file,
          `CONTRIBUTING.md's '${name}' row offers '${value}', which this script rejects`,
        );
      }
    }
  }
}

function validateToolKindCrosswalk() {
  const EXPECTED_HANDBOOK_KINDS = [
    'Chatbots in the browser',
    'Personal bots that keep working between conversations',
    'Autocomplete inside your editor',
    'AI-first editors',
    'Open-source agents in your editor',
    'Terminal agents',
    'Cloud agents that hand back a pull request',
    'Builders in the browser',
    'Local models',
    'Notebooks and access to compute',
    'Tools that check the work',
    'MCP servers and registries',
  ];
  // The guides in the order the chooser's 'Pick the job' section first links
  // them. 2026-09-24: 'codebase' and 'accessible-input' joined, so the two
  // shelves that used to open only inside the technical inventory have a
  // guide whose reader already has that job; the evals, hosting and backend
  // guides moved below the job table as "what comes next".
  const EXPECTED_CATALOGUE_SHELVES = [
    // 2026-11-11 (tools §4.6): in the order a newcomer walks — chat, editor,
    // agent, app builder, local, review — with personal bots after them; they
    // were second, ahead of editors and coding agents.
    'chat-assistants',
    'editors',
    'terminal-agents',
    'app-builders',
    'local-models',
    'quality',
    // 2026-10-18: continuing app/browser assistants have a separate guide
    // and handbook kind; their work need not end in a repository change.
    'personal-assistants',
    'codebase',
    'accessible-input',
    'mcp-servers',
    'evals-observability',
    'hosting-deployment',
    'backend-data',
  ];
  const CATALOGUE_ONLY_SHELVES = new Map([
    ['hosting-deployment', 'infrastructure, not an AI-tool kind'],
    ['backend-data', 'infrastructure, not an AI-tool kind'],
    ['ai-stack', 'the layer pages of the AI application stack overview, not a tool kind'],
  ]);
  const COUNT_WORDS = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
  };

  const chapterFile = path.join(
    docsRoot,
    'handbook/understand/the-tool-landscape.md',
  );
  const indexFile = path.join(docsRoot, 'tools/index.md');
  if (!fs.existsSync(chapterFile)) {
    report(chapterFile, 'tool-landscape chapter is missing');
    return;
  }
  if (!fs.existsSync(indexFile)) {
    report(indexFile, 'tools chooser is missing');
    return;
  }

  const chapter = fs.readFileSync(chapterFile, 'utf8');
  const toolsIndex = fs.readFileSync(indexFile, 'utf8');

  const allH2 = headingTexts(chapter, 2);
  const stop = allH2.findIndex((heading) => heading.startsWith('One dial'));
  if (stop === -1) {
    report(
      chapterFile,
      "missing the 'One dial behind the categories' heading that ends the kinds list",
    );
    return;
  }
  const kinds = allH2.slice(0, stop);
  if (!sameList(kinds, EXPECTED_HANDBOOK_KINDS)) {
    report(
      chapterFile,
      `handbook kinds drifted — expected [${formatList(
        EXPECTED_HANDBOOK_KINDS,
      )}] but found [${formatList(
        kinds,
      )}]. Update docs/tools/index.md and EXPECTED_HANDBOOK_KINDS together, or this becomes a second taxonomy`,
    );
  }

  // One enumeration, 2026-09-24. The chooser used to list its guides twice —
  // a "Choose this if" table plus "else" bullets, then a "Guide categories"
  // table — and this check compared the two. The page now has one job table
  // (with a short "what comes next" list under it) that is both the decision
  // and the catalogue, so there is no second list to drift from. What stays
  // pinned is the same: exactly these guides, in this order, each an
  // existing folder, each named by the Handbook chapter or exempted.
  const categoriesSection = sectionAfterHeading(toolsIndex, 'Pick the job');
  if (categoriesSection === null) {
    report(
      indexFile,
      "missing '## Pick the job' section — its job table is the catalogue enumeration this check reads",
    );
    return;
  }
  // A job can need the same guide twice (the coding-agents guide for an agent
  // on your computer and for a cloud agent); a guide counts once, at its first
  // link.
  const catalogue = [...new Set(localIndexSlugs(categoriesSection))];
  if (!sameList(catalogue, EXPECTED_CATALOGUE_SHELVES)) {
    report(
      indexFile,
      `Pick the job section drifted — expected [${formatList(
        EXPECTED_CATALOGUE_SHELVES,
      )}] but found [${formatList(
        catalogue,
      )}]. Update the handbook kinds and EXPECTED_CATALOGUE_SHELVES together`,
    );
  }

  const countMatch = toolsIndex.match(/The (\w+) guides on this page/i);
  if (!countMatch) {
    report(
      indexFile,
      "missing the 'The <number-word> guides on this page' count claim",
    );
  } else {
    const counted = COUNT_WORDS[countMatch[1].toLowerCase()];
    if (counted !== EXPECTED_CATALOGUE_SHELVES.length) {
      report(
        indexFile,
        `says '${countMatch[0]}' but the Pick the job section is pinned at ${EXPECTED_CATALOGUE_SHELVES.length} guides`,
      );
    }
  }

  // Anywhere else on the page, a link to a guide folder must still be one of
  // the catalogue guides — a Short answer or a caveat must not quietly point at
  // a guide the job table no longer lists.
  {
    const expectedSet = new Set(EXPECTED_CATALOGUE_SHELVES);
    const extra = [...new Set(localIndexSlugs(toolsIndex))].filter(
      (shelf) => !expectedSet.has(shelf),
    );
    if (extra.length > 0) {
      report(
        indexFile,
        `links guide folders the Pick the job section does not list — [${formatList(extra)}]`,
      );
    }
  }

  // The comparison the chooser promises: how the ways of working differ in
  // what they see, change and run. Without it the page is a list of links.
  if (sectionAfterHeading(toolsIndex, 'How the ways of working differ') === null) {
    report(
      indexFile,
      "missing '## How the ways of working differ' — the comparison of chat, editor, agent, cloud-agent and builder that the job table leaves out",
    );
  }

  const shelvesDir = path.join(docsRoot, 'tools');
  for (const shelf of fs.readdirSync(shelvesDir)) {
    if (!fs.statSync(path.join(shelvesDir, shelf)).isDirectory()) {
      continue;
    }
    if (CATALOGUE_ONLY_SHELVES.has(shelf)) {
      continue;
    }
    if (!chapter.includes(`tools/${shelf}/`)) {
      report(
        chapterFile,
        `the tools/${shelf} shelf exists but the tool-landscape chapter never links it — name the kind there or exempt the shelf with a reason in CATALOGUE_ONLY_SHELVES`,
      );
    }
  }

  for (const shelf of EXPECTED_CATALOGUE_SHELVES) {
    if (!fs.existsSync(path.join(shelvesDir, shelf, 'index.md'))) {
      report(
        indexFile,
        `Pick the job names tools/${shelf} but that folder has no index.md`,
      );
    }
  }

  if (!chapter.includes('opportunities/cloud-compute/')) {
    report(
      chapterFile,
      "the Notebooks kind must keep linking opportunities/cloud-compute/ — that is why it is not a tenth tools/ shelf",
    );
  }

  if (/```mermaid/.test(toolsIndex)) {
    report(
      indexFile,
      'the redundant wide tools Mermaid must be replaced by the readable decision sequence',
    );
  }
}

// how-to-use-this-site used to reprint the shelf map. It must stay a
// pointer. The path-scope heading below it is a load-bearing bookmark.
function validateHowToUseThisSitePointer() {
  const file = path.join(docsRoot, 'start-here/how-to-use-this-site.md');
  if (!fs.existsSync(file)) {
    report(file, 'how-to-use-this-site page is missing');
    return;
  }
  const source = fs.readFileSync(file, 'utf8');
  if (!/^## What this path does and does not teach\s*$/m.test(source)) {
    report(
      file,
      "load-bearing heading 'What this path does and does not teach' is missing — bookmarks use #what-this-path-does-and-does-not-teach",
    );
  }
  const organized = sectionAfterHeading(source, 'How the site is organized');
  if (organized === null) {
    report(file, "missing 'How the site is organized' pointer section");
    return;
  }
  if (/\|.+\|.+\|/.test(organized)) {
    report(
      file,
      "'How the site is organized' must stay a pointer to the pillar doors, not a third shelf table",
    );
  }
}

function findDocSource(docId) {
  return [
    path.join(docsRoot, `${docId}.md`),
    path.join(docsRoot, `${docId}.mdx`),
    path.join(docsRoot, docId, 'index.md'),
    path.join(docsRoot, docId, 'index.mdx'),
  ].find((candidate) => fs.existsSync(candidate));
}

function bodyWordCount(file) {
  const source = fs.readFileSync(file, 'utf8');
  const body = source.replace(
    /^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,
    '',
  );
  const words = body.trim().match(/\S+/g);
  return words?.length ?? 0;
}

function linkedDocId(target) {
  const withoutSuffix = target.split(/[?#]/, 1)[0];
  if (!/\.mdx?$/.test(withoutSuffix)) {
    return null;
  }
  const normalized = withoutSuffix.startsWith('/docs/')
    ? withoutSuffix.slice('/docs/'.length)
    : path.posix.normalize(
        path.posix.join(
          path.posix.dirname(
            path.relative(docsRoot, fullPathFile).split(path.sep).join('/'),
          ),
          withoutSuffix,
        ),
      );
  return normalized.replace(/\.mdx?$/, '').replace(/\/index$/, '');
}

// The sidebar is autogenerated from _category_.json, but /materials keeps its
// own hand-written GROUP_ORDER and GROUP_LABELS. Nothing reconciled the two,
// and by 2026-07-25 they had drifted six times — most visibly the whole
// backend-data category, which rendered last under a humanized "Backend data"
// while its category position put it mid-list. Every one of those shipped with
// CI green, so this check exists to make that class of drift impossible.
//
// It enforces PRESENCE only (the folder is ordered and has a label), never
// label wording: /materials chips are deliberately shorter than sidebar labels
// ("First steps" vs "First steps (no install)").
//
// 2026-07-25: the check used to iterate Object.keys(GROUP_ORDER) and skip any
// folder without a _category_.json, which left two silent escape hatches — a
// whole top-level section that GROUP_ORDER has no key for was never inspected
// at all, and neither was a folder that had not been given a category file.
// The first hatch was not hypothetical: docs/start-here/paths/ shipped through
// it. It now walks every top-level folder under docs/ and every subfolder,
// and cross-checks SECTION_ORDER too, because a section missing from there
// renders none of its entries while the page still claims to be complete.
function validateMaterialsGroups() {
  // GROUP_ORDER/GROUP_LABELS moved to src/data/catalogLabels.tsx on
  // 2026-07-28 when the /landscape hub strip became their renderer (the
  // /materials inventory retired in favor of the map); SECTION_ORDER lives in
  // src/data/materials.tsx since the tag pages started rendering the same
  // catalog data. All three files are read so this check keeps working across
  // those moves — and so that moving either list again fails loudly here
  // rather than silently disabling the check, which is the failure mode this
  // function exists to prevent.
  const materialsFile = path.join(projectRoot, 'src/pages/materials.tsx');
  const labelsFile = path.join(projectRoot, 'src/data/catalogLabels.tsx');
  const sharedFile = path.join(projectRoot, 'src/data/materials.tsx');
  if (!fs.existsSync(materialsFile)) {
    return;
  }
  const source = [materialsFile, labelsFile]
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');
  const sharedSource = fs.existsSync(sharedFile)
    ? fs.readFileSync(sharedFile, 'utf8')
    : '';

  const orderBlock = source.match(
    /(?:export )?const GROUP_ORDER:[^=]*=\s*\{([\s\S]*?)\n\};/,
  );
  const labelBlock = source.match(
    /(?:export )?const GROUP_LABELS:[^=]*=\s*\{([\s\S]*?)\n\};/,
  );
  const sectionOrderBlock = `${source}\n${sharedSource}`.match(
    /(?:export )?const SECTION_ORDER[^=]*=\s*\[([\s\S]*?)\n\];/,
  );
  if (!orderBlock || !labelBlock || !sectionOrderBlock) {
    report(
      materialsFile,
      'cannot locate SECTION_ORDER/GROUP_ORDER/GROUP_LABELS — update validateMaterialsGroups() if these were renamed',
    );
    return;
  }
  const renderedSections = new Set(
    [...sectionOrderBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]),
  );

  const order = {};
  for (const entry of orderBlock[1].matchAll(
    /([A-Za-z-]+|'[^']+'):\s*\[([\s\S]*?)\]/g,
  )) {
    const section = unquote(entry[1]);
    order[section] = [...entry[2].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  }
  const labels = new Set(
    [...labelBlock[1].matchAll(/(?:^|\n)\s*(?:'([^']+)'|([A-Za-z][\w-]*)):/g)].map(
      (m) => m[1] ?? m[2],
    ),
  );

  for (const sectionItem of fs.readdirSync(docsRoot, {withFileTypes: true})) {
    if (!sectionItem.isDirectory()) {
      continue;
    }
    const section = sectionItem.name;
    if (!renderedSections.has(section)) {
      report(
        materialsFile,
        `docs/${section}/ is a top-level docs section but is missing from SECTION_ORDER — /materials renders none of its entries while still counting them and claiming to be complete`,
      );
      continue;
    }
    const sectionDir = path.join(docsRoot, section);
    for (const item of fs.readdirSync(sectionDir, {withFileTypes: true})) {
      if (!item.isDirectory()) {
        continue;
      }
      const folder = `${section}/${item.name}`;
      const ordered = (order[section] ?? []).includes(item.name);
      const labeled = labels.has(item.name);
      if (ACCEPTED_UNGROUPED_FOLDERS.has(folder)) {
        if (ordered && labeled) {
          notes.push(
            `docs/${folder}/ now has GROUP_ORDER and GROUP_LABELS entries — delete it from ACCEPTED_UNGROUPED_FOLDERS in scripts/validate-content.mjs`,
          );
        }
        continue;
      }
      if (!ordered) {
        report(
          materialsFile,
          `docs/${folder}/ is a docs subfolder but is missing from GROUP_ORDER.${section} — it will render last with a humanized label on /materials`,
        );
      }
      if (!labeled) {
        report(
          materialsFile,
          `docs/${folder}/ has no GROUP_LABELS entry — /materials will humanize the folder name instead of using a translated label`,
        );
      }
    }
  }
}

function validateGuidedPath() {
  let guidedPath;
  try {
    guidedPath = JSON.parse(fs.readFileSync(guidedPathFile, 'utf8'));
  } catch (error) {
    report(guidedPathFile, `cannot parse guided-path data (${error.message})`);
    return;
  }

  const stages = guidedPath.stages;
  if (!Array.isArray(stages) || stages.length !== GUIDED_STAGE_COUNT) {
    report(
      guidedPathFile,
      `expected exactly ${GUIDED_STAGE_COUNT} guided-path stages`,
    );
    return;
  }

  const fullPathSource = fs.readFileSync(fullPathFile, 'utf8');
  const headings = [
    ...fullPathSource.matchAll(/^## Stage (\d+)\s*$/gm),
  ];
  if (headings.length !== stages.length) {
    report(
      fullPathFile,
      `expected ${stages.length} exact '## Stage N' headings, found ${headings.length}`,
    );
    return;
  }

  const seenStageIds = new Set();
  const seenDocIds = new Set();
  for (const [stageIndex, stage] of stages.entries()) {
    if (
      !stage ||
      typeof stage.id !== 'string' ||
      typeof stage.title !== 'string' ||
      !Array.isArray(stage.items) ||
      stage.items.length === 0 ||
      (stage.optional !== undefined && typeof stage.optional !== 'boolean')
    ) {
      report(
        guidedPathFile,
        `stage ${stageIndex + 1} needs a string id, title, non-empty items, and an optional boolean when present`,
      );
      continue;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(stage.id)) {
      report(guidedPathFile, `invalid stage id '${stage.id}'`);
    }
    if (seenStageIds.has(stage.id)) {
      report(guidedPathFile, `duplicate stage id '${stage.id}'`);
    }
    seenStageIds.add(stage.id);

    const heading = headings[stageIndex];
    const stageNumber = Number(heading[1]);
    if (stageNumber !== stageIndex + 1) {
      report(
        fullPathFile,
        `guided stages must be numbered in order; found Stage ${stageNumber} at position ${stageIndex + 1}`,
      );
    }

    const sectionStart = heading.index + heading[0].length;
    const sectionEnd =
      stageIndex + 1 < headings.length
        ? headings[stageIndex + 1].index
        : fullPathSource.indexOf('## After the core path', sectionStart);
    const section = fullPathSource.slice(
      sectionStart,
      sectionEnd === -1 ? undefined : sectionEnd,
    );
    if (
      stage.optional === true &&
      !/\boptional (?:depth )?branch\b/i.test(section)
    ) {
      report(
        fullPathFile,
        `optional Stage ${stageNumber} must visibly identify itself as an optional branch`,
      );
    }
    const displayedTitle =
      section.match(/^\s*###\s+(.+?)\s*$/m)?.[1] ??
      section.match(/^\s*\*\*([^*]+)\*\*/)?.[1];
    if (!displayedTitle) {
      report(
        fullPathFile,
        `Stage ${stageNumber} needs a visible stage title after its '## Stage ${stageNumber}' heading`,
      );
    } else if (displayedTitle !== stage.title) {
      // Existence was not enough. The aside's "View this stage" link goes to
      // #stage-N, so a reader clicked a name in one place and arrived at a
      // heading with another: Stage 5 was "Share and continue" in the data and
      // "Observe use and audit what you can honestly claim" here.
      report(
        fullPathFile,
        `Stage ${stageNumber} is headed '${displayedTitle}' but guidedPath.json calls it '${stage.title}' — a reader following the aside's link lands on a different name`,
      );
    }
    if (!stage.shortTitle) {
      report(
        fullPathFile,
        `Stage ${stageNumber} has no shortTitle in guidedPath.json — the aside and the overview have nothing to render`,
      );
    }

    // Every stage must end at an explicit completion gate. The exact sentence
    // may name the stage or the completed path, but it must remain a visible
    // bold "when" gate rather than an implied transition.
    const completionGate =
      stageIndex === stages.length - 1
        ? /\*\*(?:Pass Stage 5|Path complete) when(?::)?\*\*/i
        : new RegExp(
            `\\*\\*(?:Pass Stage ${stageNumber}|Move on) when(?::)?\\*\\*`,
            'i',
          );
    if (!completionGate.test(section)) {
      report(
        fullPathFile,
        `Stage ${stageNumber} is missing a visible bold completion gate`,
      );
    }

    // Every data item must expose an artifact in the learner-facing path. The
    // machine-readable contracts below validate the complete item contract;
    // this marker count prevents that data from becoming invisible prose.
    const artifactMarkers = [
      ...section.matchAll(/^(?:-\s*)?\*\*Artifact:\*\*/gm),
    ];
    if (artifactMarkers.length < stage.items.length) {
      report(
        fullPathFile,
        `Stage ${stageNumber} exposes ${artifactMarkers.length} artifact marker(s) for ${stage.items.length} guided item(s)`,
      );
    }

    // Deliberately one-directional: every doc in the guided data must appear
    // in the prose, in order, but a doc linked only from the prose is fine.
    // Path sections legitimately carry "see also" links that are not guided
    // steps, so enforcing the reverse would false-positive on correct writing.
    const linkedDocIds = [...section.matchAll(/\]\(([^)\s]+)[^)]*\)/g)]
      .map((match) => linkedDocId(match[1]))
      .filter(Boolean);

    let previousLinkIndex = -1;
    for (const docId of stage.items) {
      if (typeof docId !== 'string' || !/^[a-z0-9][a-z0-9/-]+$/.test(docId)) {
        report(guidedPathFile, `invalid document id '${docId}'`);
        continue;
      }
      if (seenDocIds.has(docId)) {
        report(guidedPathFile, `duplicate guided document id '${docId}'`);
      }
      seenDocIds.add(docId);

      if (!findDocSource(docId)) {
        report(guidedPathFile, `guided document '${docId}' does not exist`);
      }

      const linkIndex = linkedDocIds.indexOf(docId, previousLinkIndex + 1);
      if (linkIndex === -1) {
        report(
          fullPathFile,
          `Stage ${stageNumber} is missing '${docId}' in the guided data order`,
        );
      } else {
        previousLinkIndex = linkIndex;
      }
    }
  }

  if (seenDocIds.size !== GUIDED_ITEM_COUNT) {
    report(
      guidedPathFile,
      `expected exactly ${GUIDED_ITEM_COUNT} unique guided items, found ${seenDocIds.size}`,
    );
  }

  const contracts = guidedPath.contracts;
  if (
    typeof contracts !== 'object' ||
    contracts === null ||
    Array.isArray(contracts)
  ) {
    report(
      guidedPathFile,
      "'contracts' must map every guided document id to its item contract",
    );
  } else {
    for (const docId of seenDocIds) {
      const contract = contracts[docId];
      if (
        typeof contract !== 'object' ||
        contract === null ||
        Array.isArray(contract)
      ) {
        report(guidedPathFile, `guided item '${docId}' is missing its contract`);
        continue;
      }
      for (const field of GUIDED_CONTRACT_FIELDS) {
        if (
          typeof contract[field] !== 'string' ||
          contract[field].trim() === ''
        ) {
          report(
            guidedPathFile,
            `guided item '${docId}' contract needs non-empty '${field}'`,
          );
        }
      }
      const extraFields = Object.keys(contract).filter(
        (field) => !GUIDED_CONTRACT_FIELDS.includes(field),
      );
      if (extraFields.length > 0) {
        report(
          guidedPathFile,
          `guided item '${docId}' contract has unknown field(s): ${extraFields.join(', ')}`,
        );
      }
    }
    for (const docId of Object.keys(contracts)) {
      if (!seenDocIds.has(docId)) {
        report(
          guidedPathFile,
          `contract entry '${docId}' is not one of the ten guided items`,
        );
      }
    }
  }

  const coreWords = [...seenDocIds].reduce((total, docId) => {
    const file = findDocSource(docId);
    if (!file) {
      return total;
    }
    const source = fs.readFileSync(file, 'utf8');
    if (/\bshort detour\b|then come back here/i.test(source)) {
      report(
        file,
        'guided core item still requires a hidden detour; make the core result self-contained and keep extra pages optional',
      );
    }
    return total + bodyWordCount(file);
  }, 0);
  if (coreWords > GUIDED_CORE_WORD_CEILING) {
    report(
      guidedPathFile,
      `guided core exposes ${coreWords.toLocaleString('en-US')} body words; ceiling is ${GUIDED_CORE_WORD_CEILING.toLocaleString('en-US')}`,
    );
  }

  const titles = guidedPath.titles;
  if (typeof titles !== 'object' || titles === null || Array.isArray(titles)) {
    report(guidedPathFile, "'titles' must be an object mapping doc ids to display titles");
  } else {
    for (const docId of seenDocIds) {
      const title = titles[docId];
      if (typeof title !== 'string' || title.trim() === '') {
        report(guidedPathFile, `guided document '${docId}' is missing a display title`);
      }
    }
    for (const docId of Object.keys(titles)) {
      if (!seenDocIds.has(docId)) {
        report(guidedPathFile, `title entry '${docId}' is not in the guided path`);
      }
    }
  }

  if (!Array.isArray(guidedPath.computerOnlyDocIds)) {
    report(guidedPathFile, "'computerOnlyDocIds' must be an array");
  } else {
    const seenComputerOnlyIds = new Set();
    for (const docId of guidedPath.computerOnlyDocIds) {
      if (seenComputerOnlyIds.has(docId)) {
        report(guidedPathFile, `duplicate computer-only id '${docId}'`);
      }
      seenComputerOnlyIds.add(docId);
      if (!seenDocIds.has(docId)) {
        report(
          guidedPathFile,
          `computer-only document '${docId}' is not in the guided path`,
        );
      }
    }
  }

  const finalStage = stages.at(-1);
  const finalItem = finalStage?.items?.at(-1);
  if (
    typeof guidedPath.completionDocId !== 'string' ||
    guidedPath.completionDocId === ''
  ) {
    report(
      guidedPathFile,
      "'completionDocId' must name the final evidence audit",
    );
  } else if (guidedPath.completionDocId !== finalItem) {
    report(
      guidedPathFile,
      `'completionDocId' must be the final item of the final stage; expected '${finalItem ?? 'missing'}'`,
    );
  } else {
    const completionFile = findDocSource(guidedPath.completionDocId);
    if (completionFile) {
      const completionSource = fs.readFileSync(completionFile, 'utf8');
      for (
        let stageNumber = 1;
        stageNumber <= stages.length;
        stageNumber += 1
      ) {
        const heading = completionSource.match(
          new RegExp(`^### Stage ${stageNumber} (?:—|-)\\s*(.+?)\\s*$`, 'm'),
        );
        if (!heading) {
          report(
            completionFile,
            `final evidence audit is missing its Stage ${stageNumber} evidence section`,
          );
        } else {
          // The match is already being made; asserting the name costs nothing
          // and this file carried a THIRD spelling of Stages 4 and 5.
          const expected = stages[stageNumber - 1].shortTitle;
          if (heading[1] !== expected) {
            report(
              completionFile,
              `Stage ${stageNumber} is headed '${heading[1]}' here but '${expected}' in guidedPath.json — one stage, three names, was how this started`,
            );
          }
        }
      }
      for (const heading of [
        '## Complete when',
        '## Write the honest completion note',
      ]) {
        if (!completionSource.includes(heading)) {
          report(
            completionFile,
            `final evidence audit is missing '${heading}'`,
          );
        }
      }
      // The optional Stage 3 is recorded in one plain line on both pages
      // ("list whichever of the two you did, or write skipped"). Until
      // 2026-09-23 it was a three-state vocabulary (taken / partially taken /
      // branch not taken) that readers had to learn before reaching the work.
      const optionalStageLine = /list whichever of the two you did/i;
      if (
        optionalStageLine.test(fullPathSource) &&
        !optionalStageLine.test(completionSource)
      ) {
        report(
          completionFile,
          'the optional Stage 3 needs the same one-line record in the evidence audit as on the full path',
        );
      }
      const projectBrief = contracts?.['tutorials/projects/write-a-project-brief'];
      if (
        optionalStageLine.test(fullPathSource) &&
        !/\bnot required\b/i.test(projectBrief?.prerequisites ?? '')
      ) {
        report(
          guidedPathFile,
          'the project-brief contract must say the preceding optional verification activity helps but is not required',
        );
      }
    }
  }
}

function validateTeachingContracts() {
  // The Tutorials overview makes a concrete promise: result, constraints,
  // recovery, learning summary and next action on every hub-written tutorial.
  // Validate the promise against every leaf page so a new tutorial cannot
  // silently become a long article with no executable contract.
  for (const file of walkMarkdownFiles(tutorialRoot).sort()) {
    const relativePath = path
      .relative(docsRoot, file)
      .split(path.sep)
      .join('/');
    if (!isRealTutorialPath(relativePath)) continue;

    const source = fs.readFileSync(file, 'utf8');
    const frontmatter = parseFrontmatter(source);
    const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
    const firstSection = body.search(/^## /m);
    const opening = firstSection === -1 ? body : body.slice(0, firstSection);
    const tutorialStatus = frontmatter?.tutorial_status;
    const hasExperimentalWarning =
      /^> \*\*Status: experimental(?:\s|[.—-])/m.test(opening);
    if (!TUTORIAL_STATUSES.has(tutorialStatus)) {
      report(
        file,
        `tutorial needs 'tutorial_status: established' or 'tutorial_status: experimental'`,
      );
    } else if (
      (tutorialStatus === 'experimental') !== hasExperimentalWarning
    ) {
      report(
        file,
        tutorialStatus === 'experimental'
          ? "experimental tutorial needs a visible '> **Status: experimental...**' warning before its first section"
          : "established tutorial still carries an experimental warning — update the status only after the missing walkthrough is complete",
      );
    }

    const describesIncompleteWalkthrough =
      /\b(?:testing incomplete|only (?:macOS|Windows|Linux|Android|iOS|ChromeOS) (?:was|were) tested|(?:not (?:yet )?(?:been )?walked through|untested here)|(?:walkthrough[^.\n]{0,80}\bpending|pending[^.\n]{0,80}\bwalkthrough))\b/i.test(
        source,
      );
    if (tutorialStatus === 'established' && describesIncompleteWalkthrough) {
      report(
        file,
        'established tutorial declares an incomplete walkthrough; mark it experimental until that route is completed',
      );
    }

    for (const label of ['Result', 'Time', 'Device', 'Cost', 'Account']) {
      if (!opening.includes(`**${label}:**`)) {
        report(
          file,
          `tutorial opening is missing the promised '**${label}:**' field`,
        );
      }
    }

    for (const message of tutorialStepContractErrors(source, relativePath)) {
      report(file, message);
    }

    const requiredSections = [
      {
        label: 'recovery',
        pattern: /^## If (?:something|this) goes wrong\s*$/m,
      },
      {label: 'learning summary', pattern: /^## What you learned\s*$/m},
      {
        label: 'next action',
        pattern: /^## (?:Choose your next step|Next step)\s*$/m,
      },
    ];
    let previousSectionIndex = -1;
    for (const section of requiredSections) {
      const match = section.pattern.exec(body);
      if (!match) {
        report(file, `tutorial is missing its ${section.label} section`);
      } else if (match.index < previousSectionIndex) {
        report(
          file,
          `tutorial ${section.label} appears before an earlier contract section`,
        );
      } else {
        previousSectionIndex = match.index;
      }
    }
  }

  // Skills promise a different loop: mechanism, worked example, drills with a
  // prediction-reveal, then self-check. Exact headings keep that progressive
  // structure legible without constraining the lesson's subject matter.
  for (const file of walkMarkdownFiles(skillsRoot).sort()) {
    if (/\/index\.mdx?$/.test(file.split(path.sep).join('/'))) {
      continue;
    }
    const source = fs.readFileSync(file, 'utf8');
    const sections = [
      '## Worked example',
      '## Practice',
      '## Check yourself',
    ];
    let previousSectionIndex = -1;
    for (const section of sections) {
      const sectionIndex = source.indexOf(section);
      if (sectionIndex === -1) {
        report(file, `skill page is missing '${section}'`);
      } else if (sectionIndex < previousSectionIndex) {
        report(file, `'${section}' appears before an earlier skill section`);
      } else {
        previousSectionIndex = sectionIndex;
      }
    }
    if (
      !source.includes('<summary>What you should have noticed</summary>')
    ) {
      report(
        file,
        "skill practice is missing a 'What you should have noticed' reveal",
      );
    }
  }
}

function validateResearchEvidence() {
  if (!fs.existsSync(researchRoot)) {
    report(
      researchRoot,
      'research-evidence shelf is missing — Resources promises primary study records',
    );
    return;
  }

  const indexFile = path.join(researchRoot, 'index.md');
  if (!fs.existsSync(indexFile)) {
    report(indexFile, 'research-evidence shelf is missing its index');
    return;
  }
  const indexSource = fs.readFileSync(indexFile, 'utf8');
  for (const heading of [
    '## Start from your question',
    '## Read one study in five passes',
    '## Why these studies',
    '## What is not here yet',
  ]) {
    if (!indexSource.includes(heading)) {
      report(indexFile, `research-evidence index is missing '${heading}'`);
    }
  }

  for (const file of walkMarkdownFiles(researchRoot).sort()) {
    if (/\/index\.mdx?$/.test(file.split(path.sep).join('/'))) {
      continue;
    }
    const source = fs.readFileSync(file, 'utf8');
    const frontmatter = parseFrontmatter(source);
    if (!frontmatter) {
      // The general frontmatter pass reports the same root cause later; avoid
      // producing five misleading research-field errors as well.
      continue;
    }

    const basename = path.basename(file).replace(/\.mdx?$/, '');
    const expectedLink = `learn/research-evidence/${basename}.md`;
    if (!indexSource.includes(expectedLink)) {
      report(
        indexFile,
        `research study '${basename}' is not linked from the comparison table`,
      );
    }

    if (!STUDY_DESIGNS.has(frontmatter.study_design)) {
      report(
        file,
        `research entry needs 'study_design' from: ${[
          ...STUDY_DESIGNS,
        ].join(', ')}`,
      );
    }
    if (!PUBLICATION_STATUSES.has(frontmatter.publication_status)) {
      report(
        file,
        `research entry needs 'publication_status: peer-reviewed' or 'publication_status: preprint'`,
      );
    }
    if (
      typeof frontmatter.study_population !== 'string' ||
      frontmatter.study_population.length < 30
    ) {
      report(
        file,
        "research entry needs a concrete one-line 'study_population' including its usable sample or test set",
      );
    }
    if (
      !Array.isArray(frontmatter.tags) ||
      !frontmatter.tags.includes('research')
    ) {
      report(file, "research entry tags must include 'research'");
    }

    const sections = [
      "## Why it's here",
      '## What it measured',
      '## What it found',
      '## What it cannot tell you',
      '## Read next',
    ];
    let previousSectionIndex = -1;
    for (const section of sections) {
      const sectionIndex = source.indexOf(section);
      if (sectionIndex === -1) {
        report(file, `research entry is missing '${section}'`);
      } else if (sectionIndex < previousSectionIndex) {
        report(file, `'${section}' appears before an earlier research section`);
      } else {
        previousSectionIndex = sectionIndex;
      }
    }
  }
}

validateGuidedPath();
validateMaterialsGroups();
validateTeachingContracts();
validateResearchEvidence();

const positionsByDirectory = new Map();
const latestCheckDate = latestPlausibleCheckDate();

// Closed key set for docs/ front matter. The same doctrine as MAP_ONLY_KEYS in
// validate-landscape.mjs, which the map has had since a typo'd 'lifecyle' was
// found to have silently disabled the lifecycle gate. It stopped at the docs/
// boundary, and the same class of defect was waiting here.
//
// REPRODUCED on 2026-08-31: renaming 'cost_source' to 'cost_sorce' on
// docs/learn/courses/ai-assisted-development/learn-claude-code.md passed BOTH
// validate-content.mjs and validate-build.mjs with exit 0, and the entry
// simply lost its typed cost evidence on the map. That happens because every
// optional evidence field is read as `if (frontmatter.X !== undefined)`, so a
// misspelling does not fail the check — it deletes the check. validate-build.mjs
// builds claimSourcesById from frontmatterValue('cost_source') and filters out
// the empty ones, so the typo removes the expectation and the assertion
// together.
//
// The genuinely unprotected keys are the ones with no required-field rule
// behind them: cost_source, access_region_source, access_account_source,
// access_deadline_source, access_deadline_utc, language_codes,
// access_countries, sidebar_label, and last_checked on pages with no access
// block. The study_*, tutorial_status, maturity, paid_reference and
// country_shelf_* families are already caught by required-field rules — this
// set is not what protects them, and should not be described as if it were.
//
// blog/ is deliberately out of scope: it has its own namespace (authors, slug,
// image) and one shared set would either fail every post or dilute this one
// into uselessness.
// Leaf pages that are catalogues rather than one resource, so they carry no
// level, cost, language or tags of their own (as index pages carry none).
// 2026-09-24: the technical inventory became the AI application stack overview
// and its shelves moved to four layer pages under tools/ai-stack/. Each lists
// several shelves, so none carries level, cost, language or tags of its own.
const CATALOGUE_PAGES = new Set([
  'tools/technical-inventory.md',
  'tools/ai-stack/models.md',
  'tools/ai-stack/building-blocks.md',
  'tools/ai-stack/train-and-adapt.md',
  'tools/ai-stack/write-and-run-code.md',
]);

const KNOWN_FRONTMATTER_KEYS = new Set([
  // Every page
  'title', 'sidebar_position', 'description', 'sidebar_label',
  // A page whose sections go below h3 lists them in "On this page" too
  'toc_max_heading_level',
  // Catalogue entry
  'level', 'cost', 'cost_source', 'cost_note', 'language', 'language_codes', 'tags',
  'format', 'made_by', 'maturity', 'source', 'homepage', 'last_checked',
  'paid_reference', 'tutorial_status',
  // Access and its evidence
  'access', 'access_region', 'access_region_source', 'access_status',
  'access_account', 'access_account_source', 'access_countries', 'access_excluded_countries',
  'access_deadline', 'access_deadline_source', 'access_deadline_utc',
  'access_audience',
  // Research evidence
  'study_design', 'study_population', 'publication_status',
  // Generated country tables
  'country_shelf', 'country_shelf_status', 'country_shelf_where',
  'country_shelf_what',
]);

for (const file of walkMarkdownFiles(docsRoot).sort()) {
  const source = fs.readFileSync(file, 'utf8');
  const frontmatter = parseFrontmatter(source);
  if (!frontmatter) {
    report(file, 'missing YAML front matter');
    continue;
  }

  // A sourced tool guide's own prose carries no merit words ("genuinely
  // free", "a real free tier", "one honest note": scripts/lib/
  // guide-merit-words.mjs). It states what the tool does and costs.
  if (path.relative(docsRoot, file).replace(/\\/g, '/').startsWith('tools/')) {
    for (const {line, word} of meritWordsInGuide(source)) {
      report(file, `guide prose line ${line} uses the merit word '${word}' — say what the tool does or costs instead`);
    }
  }

  for (const key of Object.keys(frontmatter)) {
    if (!KNOWN_FRONTMATTER_KEYS.has(key)) {
      report(
        file,
        `unknown front-matter key '${key}' — a misspelt key silently disables its gate. Add it to KNOWN_FRONTMATTER_KEYS and to the table in CONTRIBUTING.md if it is real.`,
      );
    }
  }

  for (const field of ['title', 'sidebar_position', 'description']) {
    if (frontmatter[field] === undefined || frontmatter[field] === '') {
      reportMissingField(
        file,
        frontmatter,
        field,
        `missing required '${field}' field`,
      );
    }
  }

  if (!Number.isInteger(Number(frontmatter.sidebar_position))) {
    report(file, "'sidebar_position' must be an integer");
  } else {
    const directory = path.dirname(file);
    if (!positionsByDirectory.has(directory)) {
      positionsByDirectory.set(directory, new Map());
    }
    const claimed = positionsByDirectory.get(directory);
    const position = Number(frontmatter.sidebar_position);
    if (!claimed.has(position)) {
      claimed.set(position, []);
    }
    claimed.get(position).push(path.basename(file));
  }

  if (typeof frontmatter.description === 'string') {
    if (!frontmatter.description.endsWith('.')) {
      report(file, "'description' must end with a period");
    }
    if (
      frontmatter.description !== '' &&
      frontmatter.description.length < MIN_DESCRIPTION_LENGTH
    ) {
      report(
        file,
        `'description' is only ${frontmatter.description.length} characters — it is the page's meta description and its /materials card text, so write at least ${MIN_DESCRIPTION_LENGTH}`,
      );
    }
  }

  // A page that catalogues hundreds of entries is not one material: a
  // page-level "Cost: Free" badge over the technical inventory described 376
  // entries, 96 of them not free, with one word.
  const isMaterial =
    !/^index\.mdx?$/.test(path.basename(file)) &&
    !CATALOGUE_PAGES.has(path.relative(docsRoot, file).split(path.sep).join('/'));
  if (!isMaterial) {
    continue;
  }
  materialCount += 1;

  for (const field of ['level', 'language', 'cost', 'tags']) {
    if (frontmatter[field] === undefined || frontmatter[field] === '') {
      reportMissingField(
        file,
        frontmatter,
        field,
        `material is missing '${field}'`,
      );
    }
  }

  if (frontmatter.level !== undefined && !LEVELS.has(frontmatter.level)) {
    report(file, `unknown level '${frontmatter.level}'`);
  }
  if (frontmatter.cost !== undefined && !COSTS.has(frontmatter.cost)) {
    report(file, `unknown cost '${frontmatter.cost}'`);
  }
  if (frontmatter.language_codes !== undefined) {
    if (!Array.isArray(frontmatter.language_codes)) {
      report(
        file,
        "'language_codes' must be a single-line inline list such as [en, es, pt-BR]",
      );
    } else if (frontmatter.language_codes.length === 0) {
      report(file, "'language_codes' must not be empty — omit it instead");
    } else {
      const seenLanguageCodes = new Set();
      for (const code of frontmatter.language_codes) {
        if (!LANGUAGE_CODES.has(code)) {
          report(
            file,
            `unknown language code '${code}' — add its BCP-47 code and reader-facing label to src/data/languageLabels.json first`,
          );
        }
        if (seenLanguageCodes.has(code)) {
          report(file, `duplicate language code '${code}'`);
        }
        seenLanguageCodes.add(code);
      }
      if (
        frontmatter.language === 'English' &&
        frontmatter.language_codes.some((code) => code !== 'en')
      ) {
        report(
          file,
          "'language_codes' claims non-English learning content but 'language' says only English",
        );
      }
    }
  }

  // Structured access metadata (feeds the Opportunity Navigator). Values
  // must restate facts already verified in the entry body — never add a
  // classification the prose does not support; 'check' is the honest
  // status when the intake cadence is not pinned down, while 'closing'
  // preserves a still-actionable entry through its dated shutdown.
  const ACCESS_ENUMS = {
    access_status: new Set([
      'open',
      'cohort',
      'deadline',
      'closing',
      'retired',
      'check',
    ]),
    access_account: new Set(['none', 'free', 'application', 'unknown']),
  };
  for (const [key, allowed] of Object.entries(ACCESS_ENUMS)) {
    const value = frontmatter[key];
    if (value !== undefined && !allowed.has(value)) {
      report(file, `unknown ${key} '${value}'`);
    }
  }
  for (const deprecatedKey of ['access_card', 'access_card_source']) {
    if (frontmatter[deprecatedKey] !== undefined) {
      report(
        file,
        `'${deprecatedKey}' was retired: describe any material billing condition in the prose and cost evidence instead`,
      );
    }
  }

  // country_shelf* fields feed the generated tables on
  // learn/collections/free-training-in-your-country.md (see
  // scripts/lib/country-shelf.mjs for why they are generated). The same
  // doctrine as access_*: cells must restate facts the entry body already
  // verifies, never add a new classification.
  const COUNTRY_SHELF_REGIONS = new Set([
    'global',
    'africa',
    'middle-east',
    'asia',
    'latin-america',
    'europe-north-america',
  ]);
  if (frontmatter.country_shelf !== undefined) {
    if (!COUNTRY_SHELF_REGIONS.has(frontmatter.country_shelf)) {
      report(file, `unknown country_shelf '${frontmatter.country_shelf}'`);
    }
    if (frontmatter.country_shelf_status === undefined) {
      report(file, 'country_shelf requires country_shelf_status');
    }
    if (
      frontmatter.country_shelf === 'global' &&
      frontmatter.country_shelf_what === undefined
    ) {
      report(file, "country_shelf 'global' requires country_shelf_what");
    }
    if (
      frontmatter.country_shelf !== 'global' &&
      frontmatter.country_shelf_where === undefined
    ) {
      report(file, 'a regional country_shelf requires country_shelf_where');
    }
  }
  const accessKeys = [
    'access_region',
    'access_status',
    'access_account',
  ];
  // What a free-to-read guide costs to run (an API key with paid credit, a
  // cloud account that needs a card), printed beside "Free" on /learning. The
  // same rule as a Landscape row's costNote (validate-landscape.mjs): only on
  // a free page, and one line.
  if (frontmatter.cost_note !== undefined) {
    if (frontmatter.cost !== 'free') {
      report(file, `cost_note explains what a free resource costs to run, but cost is '${frontmatter.cost}'`);
    } else if (String(frontmatter.cost_note).length > 140) {
      report(file, `cost_note is ${String(frontmatter.cost_note).length} characters — keep it to one line (140) beside the cost`);
    }
  }

  const hasAnyAccess =
    accessKeys.some((key) => frontmatter[key] !== undefined) ||
    frontmatter.access_countries !== undefined ||
    frontmatter.access_excluded_countries !== undefined ||
    frontmatter.access_deadline !== undefined ||
    frontmatter.access_deadline_utc !== undefined;
  const evidenceSourceFields = [
    ['cost_source', 'cost'],
    ['access_region_source', 'access_region'],
    ['access_account_source', 'access_account'],
    ['access_deadline_source', 'access_deadline'],
  ];
  for (const [sourceField, claimField] of evidenceSourceFields) {
    const evidenceUrl = frontmatter[sourceField];
    if (evidenceUrl === undefined) {
      continue;
    }
    if (frontmatter[claimField] === undefined) {
      report(file, `'${sourceField}' needs a '${claimField}' claim`);
    }
    if (
      typeof evidenceUrl !== 'string' ||
      !/^https:\/\//.test(evidenceUrl)
    ) {
      report(file, `'${sourceField}' must be an official https URL`);
    } else if (/[?&](utm_|ref=|aff|gclid|fbclid)/i.test(evidenceUrl)) {
      report(
        file,
        `'${sourceField}' must not carry tracking or referral parameters`,
      );
    }
  }
  const relativeDocPath = path
    .relative(docsRoot, file)
    .split(path.sep)
    .join('/');
  const isPaidReference = frontmatter.paid_reference === 'true';
  const isToolEntry = relativeDocPath.startsWith('tools/');
  if (
    frontmatter.paid_reference !== undefined &&
    frontmatter.paid_reference !== 'true'
  ) {
    report(file, "'paid_reference' only accepts the value true");
  }
  if (isToolEntry && frontmatter.cost === 'paid' && !isPaidReference) {
    report(
      file,
      "a paid tool needs 'paid_reference: true' — the catalog only admits paid tools as explicit comparison exceptions",
    );
  }
  if (isPaidReference) {
    if (!isToolEntry || frontmatter.cost !== 'paid') {
      report(
        file,
        "'paid_reference: true' is only valid for a paid entry under docs/tools/",
      );
    }
    if (!source.includes('## Why a paid reference is included')) {
      report(
        file,
        "a paid tool reference needs the heading '## Why a paid reference is included'",
      );
    }
    if (!/\*\*Free alternative:\*\*/.test(source)) {
      report(
        file,
        "a paid tool reference must name a plainly labeled '**Free alternative:**'",
      );
    }
  }
  const opportunityParts = relativeDocPath.startsWith('opportunities/')
    ? relativeDocPath.split('/')
    : null;
  const requiresAccess =
    opportunityParts !== null &&
    !ACCESS_EXEMPT_FOLDERS.has(opportunityParts[1]) &&
    !ACCESS_EXEMPT_FILES.has(path.basename(file));
  if (requiresAccess || hasAnyAccess) {
    for (const key of accessKeys) {
      if (frontmatter[key] === undefined || frontmatter[key] === '') {
        report(file, `access metadata is incomplete: missing '${key}'`);
      }
    }
    if (
      frontmatter.last_checked === undefined ||
      frontmatter.last_checked === ''
    ) {
      report(
        file,
        "access-dependent material is missing 'last_checked' — the Opportunity Navigator must show when its eligibility claims were verified",
      );
    }
  }
  if (frontmatter.access_deadline_utc !== undefined) {
    if (!isValidUtcTimestamp(frontmatter.access_deadline_utc)) {
      report(
        file,
        "'access_deadline_utc' must be an exact ISO 8601 UTC timestamp such as 2026-07-27T06:59:00Z",
      );
    }
    if (frontmatter.access_deadline === undefined) {
      report(
        file,
        "'access_deadline_utc' needs a reader-facing 'access_deadline' too",
      );
    }
  }
  // access_status: deadline is the claim that a fixed cutoff exists.
  // freshness-report.mjs only sees ISO calendar dates in access_deadline
  // (or an access_deadline_utc instant). Prose dates on a deadline-status
  // entry are therefore invisible to the passed-deadline gate — which is
  // how Malta's Part 1 date slipped. CONTRIBUTING.md already requires
  // access_deadline to begin with YYYY-MM-DD; enforce that here, and
  // accept access_deadline_utc as the other machine-readable form.
  // cohort/check may keep prose windows; those are not a claim that a
  // single cutoff is known.
  if (frontmatter.access_status === 'deadline') {
    const deadline =
      typeof frontmatter.access_deadline === 'string'
        ? frontmatter.access_deadline.trim()
        : '';
    if (!deadline) {
      report(file, "status 'deadline' without access_deadline");
    } else {
      const beginsIso = /^\d{4}-\d{2}-\d{2}/.test(deadline);
      const hasUtc = frontmatter.access_deadline_utc !== undefined;
      if (!beginsIso && !hasUtc) {
        report(
          file,
          "status 'deadline' needs access_deadline beginning with YYYY-MM-DD, or access_deadline_utc",
        );
      } else if (beginsIso && !isValidDate(deadline.slice(0, 10))) {
        report(
          file,
          `'access_deadline' begins with '${deadline.slice(0, 10)}' which is not a real calendar date`,
        );
      }
    }
  }
  // Who can apply (2026-09-24): optional, closed, only on an opportunity page
  // with an access block, whose sources are its evidence. Absent means not
  // recorded — never "anyone".
  if (frontmatter.access_audience !== undefined) {
    const relativeFile = path.relative(docsRoot, file).split(path.sep).join('/');
    if (!Array.isArray(frontmatter.access_audience)) {
      report(file, "'access_audience' must be a single-line inline list such as [students, educators]");
    } else {
      for (const problem of audienceProblems(frontmatter.access_audience)) {
        report(file, `'access_audience' ${problem}`);
      }
    }
    if (!relativeFile.startsWith('opportunities/')) {
      report(file, "'access_audience' says who can apply to an opportunity — it belongs on pages under docs/opportunities/");
    }
    if (frontmatter.access_region === undefined) {
      report(file, "'access_audience' needs the access block it qualifies (access_region, access_status, access_account)");
    }
  }
  // Explicit whole-route applicant-location bans; citizenship, institutional,
  // partial-feature and subnational restrictions remain in sourced prose.
  if (frontmatter.access_excluded_countries !== undefined) {
    for (const problem of excludedCountryProblems(frontmatter.access_excluded_countries, frontmatter.access_countries)) {
      report(file, `'access_excluded_countries' ${problem}`);
    }
    if (!frontmatter.access_region_source && !frontmatter.source) {
      report(file, "'access_excluded_countries' needs an official access_region_source or source");
    }
  }
  if (frontmatter.access_countries !== undefined) {
    if (!Array.isArray(frontmatter.access_countries)) {
      report(
        file,
        "'access_countries' must be a single-line inline list such as [Kenya, Nigeria]",
      );
    } else if (frontmatter.access_countries.length === 0) {
      report(file, "'access_countries' must not be empty — omit it instead");
    } else {
      const seenCountries = new Set();
      for (const country of frontmatter.access_countries) {
        const folded = country.toLocaleLowerCase('en');
        if (
          country.length < 3 ||
          !/^[\p{L}][\p{L}\p{M} .’'-]*$/u.test(country)
        ) {
          report(
            file,
            `invalid exact country name '${country}' in 'access_countries'`,
          );
        }
        if (/^(global|worldwide|international)$/i.test(country)) {
          report(
            file,
            `'${country}' is a scope, not an exact country — keep it in 'access_region'`,
          );
        }
        if (seenCountries.has(folded)) {
          report(file, `duplicate access country '${country}'`);
        }
        seenCountries.add(folded);
      }
    }
  }

  // `last_checked` is required for every external entry and every
  // access-dependent entry, but hub-written tutorials and guides may also carry
  // it after an end-to-end walk-through. Validate the promise wherever it
  // appears instead of checking only pages with a `source:` URL.
  if (
    frontmatter.last_checked !== undefined &&
    !isValidDate(frontmatter.last_checked)
  ) {
    report(file, "'last_checked' must be a real date in YYYY-MM-DD format");
  } else if (
    isValidDate(frontmatter.last_checked) &&
    frontmatter.last_checked > latestCheckDate
  ) {
    // Verification cannot have happened tomorrow. A future date also makes
    // the entry permanently invisible to the staleness report, which only
    // looks for dates older than its cutoff.
    report(
      file,
      `'last_checked' is in the future (${frontmatter.last_checked}) — an entry cannot have been verified after today`,
    );
  }

  if (frontmatter[CONTINUATIONS]?.has('tags')) {
    // Already reported precisely above; the value is unreadable, so the tag
    // cross-checks below would only add noise.
  } else if (frontmatter.tags !== undefined && !Array.isArray(frontmatter.tags)) {
    report(file, "'tags' must be an inline YAML list");
  } else if (Array.isArray(frontmatter.tags)) {
    const tags = frontmatter.tags;
    for (const tag of tags) {
      if (!knownTags.has(tag)) {
        report(file, `unknown tag '${tag}'`);
      }
    }
    if (!tags.includes(frontmatter.level)) {
      report(file, `tags must include level '${frontmatter.level}'`);
    }
    if (!tags.includes(frontmatter.cost)) {
      report(file, `tags must include cost '${frontmatter.cost}'`);
    }

    const levelTags = tags.filter((tag) => LEVELS.has(tag));
    if (levelTags.length !== 1) {
      report(file, `expected exactly one level tag, found ${levelTags.length}`);
    }

    const conflictingCosts = tags.filter(
      (tag) =>
        COSTS.has(tag) &&
        tag !== frontmatter.cost &&
        !(tag === 'student' && frontmatter.cost !== 'student'),
    );
    if (conflictingCosts.length > 0) {
      report(file, `conflicting cost tag(s): ${conflictingCosts.join(', ')}`);
    }
  }

  if (frontmatter.source) {
    externalCount += 1;
    for (const field of ['access', 'maturity', 'last_checked']) {
      if (frontmatter[field] === undefined || frontmatter[field] === '') {
        report(file, `external resource is missing '${field}'`);
      }
    }

    try {
      const sourceUrl = new URL(frontmatter.source);
      if (sourceUrl.protocol !== 'https:') {
        report(file, "'source' must use HTTPS");
      }
    } catch {
      report(file, "'source' must be a valid URL");
    }
  }

  // The product's own address, for an entry whose evidence `source` is a
  // help article about it: the page's main button opens it.
  if (frontmatter.homepage !== undefined) {
    if (!frontmatter.source) report(file, "'homepage' is only for an external resource with a 'source'");
    try {
      const homepageUrl = new URL(frontmatter.homepage);
      if (homepageUrl.protocol !== 'https:') report(file, "'homepage' must use HTTPS");
    } catch {
      report(file, "'homepage' must be a valid URL");
    }
  }

  if (frontmatter.source) {
    if (
      frontmatter.maturity !== undefined &&
      !MATURITIES.has(frontmatter.maturity)
    ) {
      report(file, `unknown maturity '${frontmatter.maturity}'`);
    }

    // Browse axes: format (what you will be doing) and made_by (who made it).
    // Each is validated three ways — the value is in the enum, the matching tag
    // is present, and no *other* value's tag is present. That last check is what
    // stops an entry claiming to be both video and reading, which would put it
    // in two mutually exclusive routes.
    for (const [field, enumSet, tagMap] of [
      ['format', FORMATS, FORMAT_TAGS],
      ['made_by', MADE_BY, MADE_BY_TAGS],
    ]) {
      const value = frontmatter[field];
      if (value === undefined) {
        if (REQUIRE_BROWSE_AXES) {
          report(file, `external resource is missing '${field}'`);
        }
        continue;
      }
      if (field === 'format') {
        formatCount += 1;
      } else {
        madeByCount += 1;
      }
      if (!enumSet.has(value)) {
        report(
          file,
          `unknown ${field} '${value}' — expected one of ${[...enumSet].join(', ')}`,
        );
        continue;
      }
      const expectedTag = tagMap[value];
      const tagList = Array.isArray(frontmatter.tags) ? frontmatter.tags : [];
      if (expectedTag !== undefined && !tagList.includes(expectedTag)) {
        report(
          file,
          `${field} is '${value}' but tags are missing '${expectedTag}' — without the tag the value cannot be browsed to`,
        );
      }
      for (const [otherValue, otherTag] of Object.entries(tagMap)) {
        if (otherValue !== value && tagList.includes(otherTag)) {
          report(
            file,
            `${field} is '${value}' but tags also carry '${otherTag}' — these routes are mutually exclusive`,
          );
        }
      }
    }
    // Staleness in the other direction is deliberately NOT a build error: a
    // date ageing past a threshold while nobody touches the repo must never
    // stop the site from publishing a correction. .github/workflows/freshness.yml
    // runs scripts/freshness-report.mjs weekly for that.
  }
}

// Sidebar positions are only meaningful within one directory.
for (const [directory, claimed] of [...positionsByDirectory].sort()) {
  const relativeDirectory = path
    .relative(projectRoot, directory)
    .split(path.sep)
    .join('/');
  for (const [position, files] of claimed) {
    const key = `${relativeDirectory}|${position}`;
    if (ACCEPTED_POSITION_COLLISIONS.has(key)) {
      if (files.length === 1) {
        notes.push(
          `${relativeDirectory} no longer has two files at sidebar_position ${position} — delete '${key}' from ACCEPTED_POSITION_COLLISIONS in scripts/validate-content.mjs`,
        );
      }
      continue;
    }
    if (files.length > 1) {
      errors.push(
        `${relativeDirectory}: sidebar_position ${position} is claimed by ${files.join(
          ', ',
        )} — the sidebar then orders them by filename, so renaming any of them silently reorders the section`,
      );
    }
  }
}

// Blog posts are not materials, but their description is what the RSS/Atom
// feed and the meta description carry, and nothing checked it: Docusaurus
// throws on unknown tags and authors and on an untruncated post, never on a
// missing description.
const blogRoot = path.join(projectRoot, 'blog');
let blogCount = 0;
if (fs.existsSync(blogRoot)) {
  for (const file of walkMarkdownFiles(blogRoot).sort()) {
    blogCount += 1;
    const frontmatter = parseFrontmatter(fs.readFileSync(file, 'utf8'));
    if (!frontmatter) {
      report(file, 'blog post is missing YAML front matter');
      continue;
    }
    for (const field of ['title', 'description']) {
      if (frontmatter[field] === undefined || frontmatter[field] === '') {
        reportMissingField(
          file,
          frontmatter,
          field,
          `blog post is missing '${field}'`,
        );
      }
    }
    if (typeof frontmatter.description === 'string') {
      if (
        frontmatter.description !== '' &&
        !frontmatter.description.endsWith('.')
      ) {
        report(file, "'description' must end with a period");
      }
      if (
        frontmatter.description !== '' &&
        frontmatter.description.length < MIN_DESCRIPTION_LENGTH
      ) {
        report(
          file,
          `'description' is only ${frontmatter.description.length} characters — it is the post's feed summary and meta description, so write at least ${MIN_DESCRIPTION_LENGTH}`,
        );
      }
    }
  }
}

for (const note of notes) {
  console.log(`note: ${note}`);
}

// An index that presents a complete shelf must actually expose every local
// entry on that shelf. Directory location is not shelf ownership: some older
// local pages live beside one overview while their catalogue row deliberately
// belongs to another generated shelf.
//
// WHY: this is the site's most repeated failure mode — a page promises a
// complete list and nothing checks that the list is complete. The orphan gate
// in test-click-distance only asks whether a page is reachable by SOME click,
// so an entry could sit in the sidebar and in search while the index that
// claims to enumerate the shelf silently omitted it. A focused chooser is not
// a local-page catalogue, so it is checked by the ordinary reachability gates
// instead. That distinction prevents this validator from forcing duplicated
// Markdown inventories back onto navigation pages. The former failure was
// exactly how the
// first generated-shelf build delisted kenya-east-africa, and how two pages
// moved on 2026-08-03 ended up listed only on the drawer they had left.
//
// The invariant was measured before it was enforced: at the time of writing
// the whole corpus had exactly two violations, both from that day's move, so
// this gate codifies a property the site already holds rather than declaring
// a new aspiration. Generated blocks count — they are part of the index text.
{
  const SHELF_INDEX_ROOTS = [
    'docs/learn',
    'docs/tools',
    'docs/opportunities',
    'docs/tutorials',
    'docs/handbook',
    'docs/skills',
    'docs/start-here',
  ];
  // Entries an index deliberately does not list, each with the reason. Keep
  // this list short and argued; an empty exemption is the healthy state.
  const SHELF_LISTING_EXEMPT = new Map([]);
  // An index may keep its promise by EMBEDDING the shelf instead of by
  // hand-listing it.
  //
  // The rule below scans the index's markdown for a link to each sibling entry
  // page, which is the right test for a page that lists entries in prose. It
  // is the wrong test for a page that renders <ShelfLandscape>: that component
  // emits `<Link to={item.onSite[0].permalink}>On this site: …</Link>` inside
  // every card, for every entry on the shelf, in the server-rendered HTML. So
  // the reader really can reach the page; only the markdown source is silent.
  //
  // Requiring both is what forced overview pages to carry a "Local entry
  // pages" table duplicating the embed directly above it — 73 such tables,
  // 531 rows. This resolves the embed to the shelf it actually renders and
  // asks whether the entry is on THAT shelf, so a page cannot pass by
  // embedding an unrelated one.
  const landscapeForShelves = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
  );
  const permalinksByShelf = new Map();
  for (const category of landscapeForShelves.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      permalinksByShelf.set(
        sub.key,
        new Set(
          (sub.items ?? [])
            .filter((item) => item.kind === 'hub' && item.permalink)
            .map((item) => item.permalink),
        ),
      );
    }
  }
  const embedsEntry = (indexText, permalink) => {
    if (!indexText.includes('<ShelfLandscape')) return false;
    for (const match of indexText.matchAll(/shelf-([a-z0-9-]+)\.json/g)) {
      if (permalinksByShelf.get(match[1])?.has(permalink)) return true;
    }
    return false;
  };
  // A local page can be catalogued by a generated shelf outside its filesystem
  // directory (for example, a historical opportunities/free-training page can
  // now belong to Resources > Learning platforms). Resolve every actual shelf
  // embed once so this gate checks reader exposure, not folder ancestry.
  const globallyEmbeddedPermalinks = new Set();
  for (const file of walkMarkdownFiles(docsRoot)) {
    const source = fs.readFileSync(file, 'utf8');
    if (!source.includes('<ShelfLandscape')) continue;
    for (const match of source.matchAll(/shelf-([a-z0-9-]+)\.json/g)) {
      for (const permalink of permalinksByShelf.get(match[1]) ?? []) {
        globallyEmbeddedPermalinks.add(permalink);
      }
    }
  }
  const ancestorEmbedsEntry = (dir, rootDir, permalink) => {
    let ancestor = path.dirname(dir);
    while (ancestor === rootDir || ancestor.startsWith(`${rootDir}${path.sep}`)) {
      const ancestorIndex = path.join(ancestor, 'index.md');
      if (
        fs.existsSync(ancestorIndex) &&
        embedsEntry(fs.readFileSync(ancestorIndex, 'utf8'), permalink)
      ) {
        return true;
      }
      if (ancestor === rootDir) break;
      ancestor = path.dirname(ancestor);
    }
    return false;
  };
  const walkShelves = (dir, rootDir = dir) => {
    let names;
    try {
      names = fs.readdirSync(dir, {withFileTypes: true});
    } catch {
      return;
    }
    const files = names.filter((e) => e.isFile() && e.name.endsWith('.md'));
    if (files.some((e) => e.name === 'index.md')) {
      const indexPath = path.join(dir, 'index.md');
      const indexText = fs.readFileSync(indexPath, 'utf8');
      const promisesInventory =
        indexText.includes('<ShelfLandscape') ||
        /^## The complete (?:shelf|shelves|inventory|list)\b/im.test(indexText);
      if (!promisesInventory) {
        for (const child of names.filter((e) => e.isDirectory())) {
          walkShelves(path.join(dir, child.name), rootDir);
        }
        return;
      }
      for (const entry of files) {
        if (entry.name === 'index.md') continue;
        const slug = entry.name.replace(/\.md$/, '');
        const relative = path
          .relative(projectRoot, path.join(dir, entry.name))
          .split(path.sep)
          .join('/');
        if (SHELF_LISTING_EXEMPT.has(relative)) continue;
        // Any link form: ./slug.md, folder/slug.md, /docs/.../slug, #anchor.
        //
        // The closing set includes BOTH quote characters. It used to accept
        // only `"`, so a route written as a JSX prop in this repo's own style
        // — href: '/docs/learn/where-to-learn' — read as unlinked, and the
        // check reported two pages missing from an index that links them in
        // the rendered HTML. A checker that only recognises one of two
        // interchangeable quote characters is measuring punctuation.
        const linked = new RegExp(
          `[/(]${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.md|\\)|#|"|'|\\s|$)`,
          'm',
        ).test(indexText);
        const permalink = `/docs/${path
          .relative(path.join(projectRoot, 'docs'), path.join(dir, entry.name))
          .split(path.sep)
          .join('/')
          .replace(/\.md$/, '')}`;
        if (
          !linked &&
          !embedsEntry(indexText, permalink) &&
          !ancestorEmbedsEntry(dir, rootDir, permalink) &&
          !globallyEmbeddedPermalinks.has(permalink)
        ) {
          errors.push(
            `${relative}: not linked from its directory index, an ancestor inventory, or the generated shelf that owns it (${path
              .relative(projectRoot, indexPath)
              .split(path.sep)
              .join(
                '/',
              )}) — a shelf inventory must expose it, or exempt it with a reason in SHELF_LISTING_EXEMPT`,
          );
        }
      }
    }
    for (const child of names.filter((e) => e.isDirectory())) {
      walkShelves(path.join(dir, child.name), rootDir);
    }
  };
  for (const root of SHELF_INDEX_ROOTS) {
    walkShelves(path.join(projectRoot, root));
  }
}

// Every mermaid fence must carry accTitle and accDescr.
//
// WHY THIS EXISTS: src/theme/Mermaid/index.tsx builds the no-JS fallback out
// of exactly these two lines, and its own comment said they were "present on
// every fence in this repo — validate-content enforces house style". They were
// present; nothing enforced it. That is this repo's recurring failure — a
// comment asserting a guarantee no code makes — and it mattered here because
// a fence without them renders as an EMPTY slot for a no-JS reader and gives a
// screen reader an unlabelled graphic. Measured before enforcing: all 16
// existing fences already comply, so this locks in a property rather than
// creating work.
{
  const checkFences = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        checkFences(full);
        continue;
      }
      if (!entry.name.endsWith('.md')) continue;
      const text = fs.readFileSync(full, 'utf8');
      const relative = path
        .relative(projectRoot, full)
        .split(path.sep)
        .join('/');
      for (const match of text.matchAll(/```mermaid\n([\s\S]*?)```/g)) {
        const body = match[1];
        const missing = ['accTitle', 'accDescr'].filter(
          (key) => !new RegExp(`^\\s*${key}\\s*:\\s*\\S`, 'm').test(body),
        );
        if (missing.length > 0) {
          errors.push(
            `${relative}: a mermaid diagram is missing ${missing.join(
              ' and ',
            )} — the no-JS fallback and screen-reader label are built from those lines, so a diagram without them is invisible to both`,
          );
        }
      }
    }
  };
  checkFences(path.join(projectRoot, 'docs'));
}

// A cost label in an overview table must match the landscape record it was
// verified against.
//
// WHY THIS EXISTS: docs/start-here/how-we-verify.md promises "Cost labels mean
// what they say", and an overview table is where most readers meet a tool that
// has no page here — the row links to the vendor, so nothing on the page can be
// cross-checked against anything. Four rows had already drifted away from their
// own record when this check was written: SonarQube and TruffleHog were labelled
// Free-tier against a freemium record, Applitools Freemium against a paid one,
// and Google AI Studio Build free-tier against a record whose cost is `unknown`
// precisely because Build mode publishes no single price. Every one of those
// shipped with the whole gate suite green.
//
// Only `map-only` landscape items carry name + cost; a `hub` item's cost lives
// in its local entry's front matter, so rows pointing at a local page are out of
// scope here by construction.
//
// PRECISION: measured over all of docs/ before enforcing — 150 rows sit in a
// table with a cost column, 28 of them name a landscape entry exactly, and 24
// of those 28 already agreed. The check therefore reports exactly the four known
// defects and nothing else. Three rules keep it that way: the first cell must
// match a record name EXACTLY (a near-miss is not this check's business), the
// cost cell must be exactly one label from the shared vocabulary (a prose cell
// like "~Ksh 174,000-200,000" states no label to contradict), and a name that
// two records disagree about is skipped rather than guessed at.
{
  const landscapeFile = path.join(projectRoot, 'data/landscape.json');
  // The shared cost vocabulary, in every spelling the tables actually use:
  // src/data/catalogLabels.tsx renders these labels, and the site writes them
  // either as prose ("Free tier") or as the raw enum value ("free-tier").
  const COST_LABEL_VALUES = new Map([
    ['free', 'free'],
    ['free tier', 'free-tier'],
    ['free-tier', 'free-tier'],
    ['freemium', 'freemium'],
    ['student', 'student'],
    ['student offer', 'student'],
    ['paid', 'paid'],
    ['unknown', 'unknown'],
    ['cost unknown', 'unknown'],
  ]);
  const landscape = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
  const recordedCost = new Map();
  // The Checked column beside it, gated the same way: a date in it must be one
  // the row's own record recorded. The column is the only freshness signal a
  // reader gets before clicking a card, and nothing read it, so a cell could
  // name any date at all with every gate green.
  //
  // PRECISION: measured over all of docs/ before enforcing — 172 rows sit in a
  // table with a Checked column across 8 pages, 166 of them carry a
  // landscape-entry id that resolves, and 164 of those already name a date
  // their record carries, so the check reports exactly the two known defects.
  // The accepted set is costEvidence.checked, every facts[].checked,
  // linksChecked, lifecycleEvidence.checked, languageEvidence.checked and
  // added. `added` is in the set only to avoid a 29-row data pass: no cited
  // record actually lacks a check date (147 of 147 carry costEvidence.checked),
  // so accepting it is a deliberate loosening, not a fallback for a real case.
  // lifecycleDate and the dates inside deadline facts are deliberately NOT in
  // the set: they are event dates, and a Checked column that could cite a
  // registration deadline would claim verification that never happened.
  //
  // A re-check that rewrites a record's dates makes every docs cell citing the
  // old date fail here; that is not a bug. nvidia-teaching-kits now carries
  // 2026-08-27 on costEvidence and on all four of its facts with no trace of
  // the 2026-08-08 that docs/opportunities/educators.md claimed, which is how
  // that defect was made, and 26 of the 166 rows are supported today only by a
  // check field a re-check would overwrite, so expect this and fix the cell.
  //
  // The row is resolved by the id already in the link, not by name: the id is
  // unambiguous, and a hub row carries no name in data/landscape.json.
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  const recordedDates = new Map();
  for (const category of landscape.categories ?? []) {
    for (const subcategory of category.subcategories ?? []) {
      for (const item of subcategory.items ?? []) {
        if (item.id) {
          recordedDates.set(
            item.id,
            new Set(
              [
                item.costEvidence?.checked,
                item.linksChecked,
                item.lifecycleEvidence?.checked,
                item.languageEvidence?.checked,
                item.added,
                ...(item.facts ?? []).map((fact) => fact.checked),
              ].filter((date) => typeof date === 'string' && isoDate.test(date)),
            ),
          );
        }
        if (!item.name || !item.cost) continue;
        const seen = recordedCost.get(item.name);
        // Two records under one name that disagree: unresolvable here, so the
        // name is retired from the check rather than decided by file order.
        recordedCost.set(item.name, seen === undefined || seen === item.cost ? item.cost : null);
      }
    }
  }
  // Link syntax, bold and code marks are presentation; the cell's text is the
  // claim. Everything else is left alone so a decorated cell simply fails to
  // match a record name instead of matching the wrong one.
  const cellText = (cell) =>
    cell
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*`]/g, '')
      .trim();
  const checkCostRows = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        checkCostRows(full);
        continue;
      }
      if (!entry.name.endsWith('.md')) continue;
      let inFence = false;
      let header = null;
      let costIndex = -1;
      let checkedIndex = -1;
      for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
        if (/^\s*```/.test(line)) {
          inFence = !inFence;
          continue;
        }
        if (inFence) continue;
        const trimmed = line.trim();
        if (!trimmed.startsWith('|')) {
          header = null;
          costIndex = -1;
          checkedIndex = -1;
          continue;
        }
        const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|');
        if (/^\|?[\s:|-]+\|?$/.test(trimmed) && trimmed.includes('-')) {
          // The delimiter row: the line above it was the header, so this is
          // where a cost column becomes known. "Cost", "Cost label" and
          // "Cost on 2026-07-24" are all in use.
          costIndex = header
            ? header.findIndex((cell) => /^cost\b/i.test(cellText(cell)))
            : -1;
          checkedIndex = header
            ? header.findIndex((cell) => /^checked\b/i.test(cellText(cell)))
            : -1;
          header = null;
          continue;
        }
        if (costIndex < 0 && checkedIndex < 0) {
          header = cells;
          continue;
        }
        const name = cellText(cells[0] ?? '');
        if (costIndex >= 0) {
          const record = recordedCost.get(name);
          const declared = COST_LABEL_VALUES.get(
            cellText(cells[costIndex] ?? '').toLowerCase(),
          );
          if (record && declared && declared !== record) {
            report(
              full,
              `table row '${name}' declares cost '${cellText(
                cells[costIndex],
              )}' but its landscape record says '${record}' — a cost label must match the record it was verified against (data/landscape.json), or the record must be re-checked and changed first`,
            );
          }
        }
        if (checkedIndex >= 0) {
          // Silent when the cell is not a bare date, when the id resolves to
          // nothing, and when the record recorded no date at all.
          const claimed = cellText(cells[checkedIndex] ?? '');
          const id = (cells[0] ?? '').match(/#landscape-entry-([a-z0-9-]+)\)/)?.[1];
          const dates = id ? recordedDates.get(id) : undefined;
          if (isoDate.test(claimed) && dates && dates.size > 0 && !dates.has(claimed)) {
            report(
              full,
              `table row '${name}' says it was checked ${claimed}, but its landscape record carries no check on that date (${[
                ...dates,
              ]
                .sort()
                .join(', ')}) — update the cell to a date the record actually recorded, or re-check the row and record the new date first`,
            );
          }
        }
      }
    }
  };
  checkCostRows(docsRoot);
}

// A ShelfLandscape intro may not hand-type the size of its own shelf.
//
// WHY THIS EXISTS: the component renders the true count, from the generated
// shelf data, three lines below its intro. When 23 intros also carried a
// hand-typed "— N entries", later content waves moved the real number and
// left the prose behind: 14 of the 23 ended up contradicting the generated
// line on the same screen — "18 entries" above a rendered "25 entries".
// `npm run check` was green through all of it, because every gate here reads
// the SHAPE of a promise and none read its truth.
//
// A hand-maintained count is a claim about data that nothing verifies, so
// the rule is not "keep them in sync" — it is that the prose does not get to
// state it. The component already does, correctly, for free.
{
  const shelfIntroCount =
    /intro=\{<p>[^]{0,400}?[\d,]{2,}\s+(?:entr(?:y|ies)|items?|tools?|courses?|records?)\b/g;
  const walkDocs = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDocs(full);
        continue;
      }
      if (!entry.name.endsWith('.md') && !entry.name.endsWith('.mdx')) {
        continue;
      }
      const contents = fs.readFileSync(full, 'utf8');
      if (!contents.includes('intro={<p>')) {
        continue;
      }
      // Over the WHOLE file, not line by line: `intro={<p>` and the count can
      // sit on different lines once the JSX is wrapped, which defeated the
      // per-line version entirely.
      for (const match of contents.matchAll(shelfIntroCount)) {
        errors.push(
          `${path.relative(projectRoot, full)}: a ShelfLandscape intro states its own count — "${match[0]
            .replace(/\s+/g, ' ')
            .slice(0, 90)}". Delete the number: the component renders the real one from the generated shelf, and a hand-typed copy goes stale silently.`,
        );
      }
    }
  };
  walkDocs(docsRoot);
}

validateToolKindCrosswalk();
validateContributingMatchesSchema();
validateCodeFenceLanguages();
validateHowToUseThisSitePointer();

if (errors.length > 0) {
  console.error(`Content validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Content validation passed: ${materialCount} materials, ${externalCount} external resources, ${blogCount} blog posts.`,
  );
  if (!REQUIRE_BROWSE_AXES) {
    const pct = (n) =>
      externalCount === 0 ? 0 : Math.round((n / externalCount) * 100);
    console.log(
      `browse-axis backfill: format ${formatCount}/${externalCount} (${pct(
        formatCount,
      )}%), made_by ${madeByCount}/${externalCount} (${pct(
        madeByCount,
      )}%) — set REQUIRE_BROWSE_AXES = true in this script once both reach 100%`,
    );
  }
}
