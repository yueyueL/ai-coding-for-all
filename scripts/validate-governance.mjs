import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {swayamCatalogueAccessProblems} from './lib/standing-catalogue-access.mjs';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const blogRoot = path.join(projectRoot, 'blog');
const pagesRoot = path.join(projectRoot, 'src/pages');
const scriptsRoot = path.join(projectRoot, 'scripts');
const errors = [];
const notes = [];
const advisories = [];
// Counts alone would let a future edit replace a hard fixture with easier
// entries while CI stayed green. These hashes pin the reviewed route,
// disposition, and manual-task corpora; a deliberate migration updates both
// the human-readable fixture and its reviewed hash.
// Reviewed 2026-08-29 after Communities moved to its canonical Opportunities
// pillar. Four cases retain the same personas, questions, and closure
// criteria; only their route prefix changed from /docs/learn to
// /docs/opportunities.
const FIXED_DECISION_SHA256 =
  'a9517ebfabf69eac33d1b62d3e8fa7dab41984c2d37a6ea74fc55bf7cab42341';
const FIXED_CANDIDATE_DISPOSITION_SHA256 =
  '5224b983cc33e6ba98962ae29506efa563294ed12347e17455aaeacd0e3ff827';
// Updated 2026-08-26 for a deliberate migration: Cursor's page slug dropped
// the plan name (cursor-hobby -> cursor) and Windsurf renamed to Devin
// Desktop (windsurf -> devin-desktop), taking the map from 15 canonical
// removals to 17.
// Migration 2026-09-23: 17 → 20 routes, adding the retired Gemini CLI first
// session (its unpaid-key route stopped being confirmable on 2026-06-18) and
// the two Updates posts deleted that day because their headlines stopped
// being true (Cursor's free student year; Gemini 2.0 Flash free to try).
const FIXED_REDIRECT_SHA256 =
  'adba6d734c56b66aa7156bc32bb80d19e874455c9851fba59df32b3739be137a';

// Historical corpus ratchets remain useful reference points, but the current
// maintainer policy makes total documentation pages, authored surfaces, words
// and bytes advisory telemetry: comprehensive, useful content may grow past
// them. Guided-path shape/size constraints below remain strict because they
// protect one intentionally bounded learner journey rather than total corpus
// growth.
const BUDGETS = Object.freeze({
  // Raised 2026-08-03 (407 -> 411) on the maintainer's explicit follow-up to
  // the two answer pages: more of them, not only those two, for readers in
  // different roles and at different levels. Three more intent pages, one
  // per unserved role found by walking
  // the section as a stuck learner, a course-finisher, and a working
  // developer: when-you-are-stuck, after-your-first-course,
  // for-working-developers. All built from verified entries; no new claims.
  // Raised 2026-08-05 (411 -> 415) for eight canonical opportunity pages
  // produced by the commissioned audit. Four fit inside the previous
  // headroom; four require this explicit bump. These are not alternate
  // choosers or prose-only wrappers: each page is the canonical home for a
  // distinct, independently verified application route with materially
  // different eligibility and benefits (student credits, OSS maintainer
  // support, ambassador/community support, hackathon support, a faculty
  // fellowship, a PhD fellowship, student security tooling, and a campus
  // ambassador programme). Collapsing them into organization-level pages
  // would hide the country, status, deadline, cost, and benefit distinctions
  // the audit was commissioned to surface. The audit continuation record
  // names every addition and the verification evidence behind it.
  // Raised 2026-08-10 (415 -> 427) for the first publication batch from the
  // completed 195-country opportunity sweep. These twelve pages are not
  // alternate choosers or organization-level duplicates: each is a distinct,
  // independently verified national application route with its own country,
  // eligibility, deadline/status, funding boundary, and primary evidence.
  // Keeping them as map-only cards would hide the exact application details
  // the commissioned global audit exists to preserve. Rejected and blocked
  // sweep leads remain unpublished.
  // Raised 2026-08-10 (427 -> 436) for C014's nine independently
  // reverified national application and training routes. Three broader or
  // less learner-actionable identities stayed map-only, so this exact delta
  // buys only routes whose eligibility, cost, account and action details
  // would otherwise be hidden. No blocked or invalidated lead is published.
  documentationPages: 436,
  // 418 as of 2026-07-28: +1 for src/pages/landscape.tsx, the /landscape
  // field reference — the one declared field-wide surface (its map-only
  // tiles link externally and add zero documentation pages). The ratchet
  // exists to make this bump a written decision, which this is.
  // Same 2026-08-05 decision, surface side: 421 -> 427. The baseline had two
  // surfaces of headroom, so eight new canonical docs require six more slots.
  // Ratchet this measured ceiling back down when consolidation removes pages.
  // Same country-publication decision, surface side: 427 -> 439. No blog or
  // custom-page allowance moved; the delta is exactly the twelve canonical
  // opportunity pages argued above.
  // Same C014 publication decision, surface side: 439 -> 448. The delta
  // is exactly the nine canonical docs above; blog/custom-page budgets did
  // not move and no spare page slot is created.
  authoredSurfaces: 448,
  // Raised 2026-08-03 (332_884 -> 334_500) for two pages the maintainer asked
  // for by name after reviewing /docs/learn: one naming the key learning
  // platforms (DeepLearning.AI, Coursera), one listing AI-coding courses from
  // top universities.
  // learn/where-to-learn.md and learn/university-ai-coding-courses.md are
  // those two answers — intent pages built from entries already verified, no
  // new external claims. The section's nine genre folders were demoted behind
  // them, which cost no words at all.
  // 2026-08-04 — RAISED FOR THE COMMISSIONED FULL-ECOSYSTEM AUDIT:
  // 337_500 -> 362_000, and the byte figure below with it.
  //
  // The maintainer commissioned a systematic audit of all 979 external
  // entities across eight opportunity categories, explicitly putting
  // completeness, accuracy and usefulness ahead of speed and cost, and asking
  // it not to stop after a few examples. That is
  // a decision to grow the corpus on purpose, so per-wave skirmishing with
  // this ratchet would be theatre rather than governance.
  //
  // What the growth is: dated, quoted, officially-sourced access facts added
  // to entries that ALREADY EXIST — free browser compute (CS50.dev), ECTS
  // credit for free MOOCs, PSF cash grants of $1,500-$2,000 for events, the
  // Git project's contributor travel reimbursement, a $1,000 award anyone can
  // nominate for. Page count does not move; this is not the sprawl the budget
  // was built to stop.
  //
  // The discipline that stays: nothing is published without independent
  // verification (a third of raw findings fail it), negatives and blocked
  // URLs are recorded rather than hidden, and the audit kept a per-entity,
  // per-category coverage ledger (a working file, not in this repository).
  //
  // WHEN THE AUDIT COMPLETES, RATCHET BACK DOWN to the measured figure and
  // restore per-wave argument. This headroom is for the audit, not a new
  // normal. Its position was kept in that working file too: before
  // ratcheting, re-measure against the current corpus.
  // Raised 2026-08-10 (362_000 -> 363_000) with the same twelve country
  // routes. The measured corpus is 362,396 words: the increase buys bounded
  // eligibility, deadline, access, cost and evidence sections, not prose
  // wrappers or duplicate navigation. Ratchet to the measured completion
  // figure when the commissioned audit reaches zero queue and zero unresolved
  // discovery URLs.
  // Raised 2026-08-10 (363_000 -> 369_000) for the same C014 routes. The
  // detached replay measures 368,781 words; the 219-word margin is only
  // serialization/newline tolerance, not authorization for another page.
  documentationWords: 369_000,
  // Raised 2026-08-02 from 2_240_555, and this comment is the written decision
  // the ratchet exists to force.
  //
  // Three mermaid diagrams were added: a course chooser (docs/learn/courses/),
  // a publish-checklist flow (handbook/practice/whose-code-is-it...), and the
  // four access shapes (docs/opportunities/). They cost 1,506 bytes and almost
  // no WORDS — 330,927 against a 332,884 word budget that did not move. That
  // asymmetry is the whole reason the byte figure tripped and the word figure
  // did not: most of those bytes are accDescr, the long prose description that
  // makes each diagram usable by a screen reader. A budget that punished
  // accessibility text would be the wrong budget.
  //
  // Deliberately tight: ~1.9KB of headroom, roughly two more diagrams. The next
  // batch has to be argued for too, which is the point — the maintainer's
  // instruction was that we cannot only ever add.
  //
  // Raised again 2026-08-03 (2_244_000 -> 2_246_500) for exactly one diagram:
  // the Resources front door (docs/learn/index.md), the page 456 entries sit
  // behind, which had no visual and which two review lenses picked
  // independently. As before, most of the cost is the accDescr sentence that
  // makes it usable by a screen reader. The persona writing pass in the same
  // window REMOVED more prose than these bytes add (its diffs are net
  // deletions of hedges and filler), so the corpus is not simply growing —
  // it is trading filler for structure. Headroom after this bump: ~2.4KB,
  // one more diagram. Argue for the next one here.
  // Raised 2026-08-03 again (2_246_500 -> 2_248_000) for the sixth and last
  // diagram of this pass: the autonomy dial on the-tool-landscape.md — the
  // brief's one remaining AGREED item, a 1-D ordering with a co-varying
  // "what you check" line, which is the one shape a table cannot carry. That
  // closes the diagram list; there is no seventh queued. The next byte growth
  // has no standing justification and must argue from scratch.
  // Same decision, byte side: 2_248_000 -> 2_262_000 for the same two
  // requested pages (~10.7 KB together). The "argue from scratch" note below
  // the previous bump anticipated exactly this: the argument is a direct
  // maintainer request, described above.
  //
  // 2026-08-04: the constant does NOT move, and this note exists because the
  // comment above declared the diagram list closed. Four diagrams were added
  // (where-data-lives, add-a-small-sqlite-database, back-up-and-restore-sqlite,
  // the-full-path) inside existing headroom: 2,269,879 -> 2,276,419 of
  // 2,282,000. They were not chosen by taste. Two agents searched the whole
  // corpus for pages where a diagram carries what prose cannot; five candidates
  // rated strong were drafted; each draft then faced an adversarial judge with
  // instructions to REJECT anything that merely re-renders a list — the exact
  // failure that got two diagrams deleted the previous evening. One was
  // rejected on those grounds (an MCP sequence whose every element was already
  // printed within ten lines of the anchor), and three of the four survivors
  // needed factual corrections before they were fit to publish, including one
  // accDescr that contradicted the page it sat on. Headroom left: ~5.5KB.
  //
  // 2026-08-03 evening: the learn/index diagram argued in above was REMOVED,
  // hours later, on the maintainer's third bloat complaint (not concise, too
  // much content, repetitive) — an audit showed the front door routing the same reader four
  // times in one scroll, and the diagram (self-labelled "the same door, as
  // one picture") linked nothing the table beside it did not. Same fate as
  // the tools.html chooser mermaid, whose absence validate-build now pins.
  // The bytes it frees stay as headroom; the ceiling is unchanged.
  // 2026-08-04, raised 2_282_000 -> 2_292_000, and this is the argument the
  // ratchet demands.
  //
  // The maintainer's instruction was explicit and is the reason for the
  // growth: miss no opportunity, chance or learning support worth
  // recording. A per-item sweep of the
  // makers' own sites found 205 offers this catalog was not recording, and
  // the first verified batch is the densest access content the site has ever
  // carried: Kiro's free student year (and the eleven universities it is
  // actually limited to), Cline's open-source grant programme (paid in
  // credits, not cash), Claude for Teachers including Claude Code for US K-12
  // educators, $100 of Codex credits for US/Canada students, Trae's country
  // list covering fifty African and all South Asian countries, and JetBrains'
  // split global/mainland-China services.
  //
  // Why this is not the sprawl the budget exists to stop: none of it is a new
  // page, a new chooser, or a re-rendering of an existing list — the page
  // count does not move. It is dated, quoted, officially-sourced fact added to
  // entries that already existed and were silently incomplete. A budget that
  // blocked THIS would be protecting byte count at the cost of the site's
  // actual promise.
  //
  // The ratchet still bites: ~6.8KB of headroom after this wave, and the
  // remaining waves (learning platforms, model APIs, then country, government
  // and institution programmes) will exceed it. Each must argue here again
  // rather than inheriting this justification, and the trade to look at first
  // is trimming prose from entries this sweep proves are padded.
  // 2026-08-04, second rise the same day: 2_292_000 -> 2_296_000, for the
  // ecosystem half of the sweep (fellowships, funders, conference support)
  // after the tool half.
  //
  // The note above said the next wave must argue again AND that trimming is
  // the first thing to try, so that is what happened: 443 bytes of real
  // redundancy were removed first (Zed stating the no-account fact twice,
  // Cursor's course description restating its own quote, and verbose passages
  // in the Kiro, Devin and Claude Corps entries), which covered most of the
  // overage before this bump was written.
  //
  // What the remaining bytes buy: the Linux Foundation Travel Fund, CNCF's
  // Dan Kohn scholarships with their 13 September and 4 October deadlines,
  // KDE e.V.'s up-to-100% travel reimbursement, MLH's Web3 track with a
  // 31 August deadline, and Claude Corps — a fully-funded $85,000 12-month
  // fellowship that requires no degree and no prior coding. For a site whose
  // readers are often blocked by money rather than ability, dated routes into
  // paid work and funded travel are the highest-value content it can carry.
  //
  // Still no new pages: every one of these landed on an entry or shelf index
  // that already existed. ~3.9KB headroom. The country, government and
  // institution waves come next and will exceed it; trim first, then argue
  // here again.
  // Raised 2026-08-10 (2_450_000 -> 2_500_000) for those same twelve pages.
  // The measured corpus is 2,493,718 bytes. This is deliberately a narrow
  // allowance and does not pre-authorize later country proposals; each later
  // publication batch must independently clear the collision and evidence
  // gates and account for any further measured growth.
  // Raised 2026-08-10 (2_500_000 -> 2_550_000) for C014. The detached
  // replay measures 2,548,333 bytes, leaving 1,667 bytes rather than
  // pre-authorizing another country route.
  documentationBytes: 2_550_000,
  guidedStages: 5,
  guidedItems: 10,
  guidedWords: 18_000,
});

const REQUIRED_CASES = new Map([
  [
    1,
    {
      persona: 'First-year student seeking rigor',
      question: 'Which free university open course should I take?',
      route: '/docs/learn/courses',
      closure: 'fit',
    },
  ],
  [
    2,
    {
      persona: 'Complete beginner with no paid account',
      question: 'Which chat tool should I start with today?',
      route: '/docs/tools/chat-assistants',
      closure: 'fit',
    },
  ],
  [
    3,
    {
      persona: 'JavaScript learner with no paid account',
      question: 'How do I get a free API key?',
      route: '/docs/opportunities/model-apis',
      closure: 'fit',
    },
  ],
  [
    4,
    {
      persona: 'Learner sharing a family phone',
      question: 'I have only a phone—where do I start?',
      route: '/docs/start-here/paths/limited-device#phone-lane',
      closure: 'fit',
    },
  ],
  [
    5,
    {
      persona: 'Career changer who cannot pay',
      question: 'Which certificate is actually free and worth it?',
      route: '/docs/learn/collections/proof-of-learning',
      closure: 'partial-fit',
    },
  ],
]);

const CLOSURE_TYPES = new Set([
  'fit',
  'partial-fit',
  'no-verified-fit',
  'closed',
]);

function report(file, message) {
  const relative = path.isAbsolute(file)
    ? path.relative(projectRoot, file)
    : file;
  errors.push(`${relative}: ${message}`);
}

function advise(file, message) {
  const relative = path.isAbsolute(file)
    ? path.relative(projectRoot, file)
    : file;
  advisories.push(`${relative}: ${message}`);
}

function walkFiles(directory, accept) {
  if (!fs.existsSync(directory)) {
    return [];
  }
  const files = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath, accept));
    } else if (accept(fullPath)) {
      files.push(fullPath);
    }
  }
  return files;
}

function readJson(relativePath) {
  const file = path.join(projectRoot, relativePath);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    report(file, `cannot parse JSON (${error.message})`);
    return null;
  }
}

function readIfPresent(relativePath) {
  const file = path.join(projectRoot, relativePath);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

function parseFrontmatter(source) {
  const block = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) {
    return {};
  }
  const fields = {};
  for (const line of block[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*?)\s*$/);
    if (field) {
      fields[field[1]] = field[2].replace(/^["']|["']$/g, '');
    }
  }
  return fields;
}

function stripFrontmatter(source) {
  return source.replace(
    /^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,
    '',
  );
}

function docSource(docId) {
  return [
    path.join(docsRoot, `${docId}.md`),
    path.join(docsRoot, `${docId}.mdx`),
    path.join(docsRoot, docId, 'index.md'),
    path.join(docsRoot, docId, 'index.mdx'),
  ].find((candidate) => fs.existsSync(candidate));
}

function routeSource(route) {
  const parsed = new URL(route, 'https://fixture.invalid');
  const routePath = parsed.pathname.replace(/\/+$/, '') || '/';
  if (routePath.startsWith('/docs/')) {
    return docSource(routePath.slice('/docs/'.length));
  }
  if (routePath === '/') {
    return [
      path.join(pagesRoot, 'index.tsx'),
      path.join(pagesRoot, 'index.jsx'),
      path.join(pagesRoot, 'index.mdx'),
    ].find((candidate) => fs.existsSync(candidate));
  }
  const pageId = routePath.slice(1);
  return [
    path.join(pagesRoot, `${pageId}.tsx`),
    path.join(pagesRoot, `${pageId}.jsx`),
    path.join(pagesRoot, `${pageId}.mdx`),
    path.join(pagesRoot, pageId, 'index.tsx'),
    path.join(pagesRoot, pageId, 'index.jsx'),
    path.join(pagesRoot, pageId, 'index.mdx'),
  ].find((candidate) => fs.existsSync(candidate));
}

function headingSlug(heading) {
  return heading
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function hasAnchor(file, anchor) {
  const source = fs.readFileSync(file, 'utf8');
  if (
    source.includes(`id="${anchor}"`) ||
    source.includes(`id='${anchor}'`) ||
    source.includes(`{#${anchor}}`) ||
    // MDX needs the braces escaped: `## Heading \{#id\}`.
    source.includes(`\\{#${anchor}\\}`)
  ) {
    return true;
  }
  for (const line of source.split(/\r?\n/)) {
    const heading = line.match(/^#{1,6}\s+(.+?)\s*$/);
    if (heading && headingSlug(heading[1]) === anchor) {
      return true;
    }
  }
  return false;
}

function validateRoute(route, owner) {
  const parsed = new URL(route, 'https://fixture.invalid');
  const source = routeSource(route);
  if (!source) {
    report(owner, `canonical route '${parsed.pathname}' has no source page`);
    return null;
  }
  if (parsed.hash && !hasAnchor(source, parsed.hash.slice(1))) {
    report(
      owner,
      `route '${route}' targets missing anchor '${parsed.hash}' in ${path.relative(
        projectRoot,
        source,
      )}`,
    );
  }
  return source;
}

function validateCorpusBudgets() {
  const docs = walkFiles(docsRoot, (file) => /\.mdx?$/.test(file));
  const blogs = walkFiles(blogRoot, (file) => /\.mdx?$/.test(file));
  const customPages = walkFiles(
    pagesRoot,
    (file) => /\.(?:[jt]sx|mdx?)$/.test(file) && !/\.d\.ts$/.test(file),
  );
  let words = 0;
  let bytes = 0;
  for (const file of docs) {
    const contents = fs.readFileSync(file);
    bytes += contents.length;
    words += contents.toString('utf8').match(/\S+/g)?.length ?? 0;
  }
  const authored = docs.length + blogs.length + customPages.length;

  if (docs.length > BUDGETS.documentationPages) {
    advise(
      'docs/',
      `${docs.length} documentation pages exceed the ${BUDGETS.documentationPages}-page advisory reference`,
    );
  }
  if (authored > BUDGETS.authoredSurfaces) {
    advise(
      '.',
      `${authored} authored surfaces (${docs.length} docs + ${blogs.length} blog + ${customPages.length} custom pages) exceed the ${BUDGETS.authoredSurfaces}-surface advisory reference`,
    );
  }
  if (words >= BUDGETS.documentationWords) {
    advise(
      'docs/',
      `${words.toLocaleString('en-US')} words meet or exceed the ${BUDGETS.documentationWords.toLocaleString('en-US')} advisory reference`,
    );
  }
  if (bytes >= BUDGETS.documentationBytes) {
    advise(
      'docs/',
      `${bytes.toLocaleString('en-US')} bytes meet or exceed the ${BUDGETS.documentationBytes.toLocaleString('en-US')} advisory reference`,
    );
  }
  notes.push(
    `corpus ${docs.length}/${BUDGETS.documentationPages} docs; ${authored}/${BUDGETS.authoredSurfaces} authored; ${words.toLocaleString('en-US')} words; ${bytes.toLocaleString('en-US')} bytes`,
  );
}

function validateGuidedBudget() {
  const file = path.join(projectRoot, 'src/data/guidedPath.json');
  const guided = readJson('src/data/guidedPath.json');
  if (!guided) {
    return;
  }
  if (
    !Array.isArray(guided.stages) ||
    guided.stages.length !== BUDGETS.guidedStages
  ) {
    report(
      file,
      `expected exactly ${BUDGETS.guidedStages} stages, found ${guided.stages?.length ?? 0}`,
    );
    return;
  }
  const ids = guided.stages.flatMap((stage) =>
    Array.isArray(stage.items) ? stage.items : [],
  );
  const unique = new Set(ids);
  if (ids.length !== BUDGETS.guidedItems || unique.size !== ids.length) {
    report(
      file,
      `expected exactly ${BUDGETS.guidedItems} unique items, found ${ids.length} entries / ${unique.size} unique`,
    );
  }
  let words = 0;
  for (const id of unique) {
    const source = docSource(id);
    if (!source) {
      report(file, `guided item '${id}' has no source document`);
      continue;
    }
    words += stripFrontmatter(fs.readFileSync(source, 'utf8')).match(/\S+/g)
      ?.length ?? 0;
    if (!guided.contracts?.[id]) {
      report(file, `guided item '${id}' has no machine-readable contract`);
    }
  }
  if (words > BUDGETS.guidedWords) {
    report(
      file,
      `${words.toLocaleString('en-US')} guided body words exceed the ${BUDGETS.guidedWords.toLocaleString('en-US')} ceiling`,
    );
  }
  notes.push(
    `guided path ${guided.stages.length} stages / ${unique.size} unique items / ${words.toLocaleString('en-US')} body words`,
  );
}

function validateRedirectSources() {
  const fixturePath = 'scripts/fixtures/redirect-contract.json';
  const fixture = readJson(fixturePath);
  if (!fixture) {
    return;
  }
  if (!Array.isArray(fixture.routes) || fixture.routes.length !== 20) {
    report(
      fixturePath,
      `expected exactly 20 canonical merge redirects, found ${fixture.routes?.length ?? 0}`,
    );
    return;
  }
  const redirectDigest = createHash('sha256')
    .update(
      JSON.stringify(
        fixture.routes.map(({from, to, aliases}) => [from, to, aliases]),
      ),
    )
    .digest('hex');
  if (redirectDigest !== FIXED_REDIRECT_SHA256) {
    report(
      fixturePath,
      'the frozen canonical/alias redirect map changed; update it only with an explicit migration review',
    );
  }
  const allOldRoutes = new Set();
  for (const entry of fixture.routes) {
    for (const oldRoute of [entry.from, ...(entry.aliases ?? [])]) {
      if (allOldRoutes.has(oldRoute)) {
        report(fixturePath, `duplicate old route '${oldRoute}'`);
      }
      allOldRoutes.add(oldRoute);
    }
    const oldDoc = entry.from.startsWith('/docs/')
      ? docSource(entry.from.slice('/docs/'.length))
      : null;
    if (oldDoc) {
      report(
        oldDoc,
        `merged canonical source still exists; it must redirect directly to '${entry.to}'`,
      );
    }
    validateRoute(entry.to, fixturePath);
  }
  notes.push(
    `redirect fixture ${fixture.routes.length} canonical removals / ${allOldRoutes.size} canonical and historical routes`,
  );
  validateRedirectData(fixture);
}

// The redirect list is data (2026-11-01): data/redirects.json, which
// docusaurus.config.ts hands to @docusaurus/plugin-client-redirects. Until
// then it was written inside the config, so a page move meant a code edit.
// Before the build: the file's shape is closed, no old path is listed twice
// or forwards to another listed old path (the build's one-hop rule, read off
// the data), every contracted merge is still in it, and the config reads it
// rather than listing redirects of its own. scripts/validate-redirects.mjs
// still proves every stub against the build.
function validateRedirectData(fixture) {
  const file = 'data/redirects.json';
  const data = readJson(file);
  if (!data) return;
  const topKeys = Object.keys(data).sort().join(',');
  if (topKeys !== 'comment,redirects' || typeof data.comment !== 'string' || !Array.isArray(data.redirects)) {
    report(file, `expected exactly {comment, redirects: [...]}, found {${topKeys}}`);
    return;
  }
  const isPath = (value) => typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
  const target = new Map();
  data.redirects.forEach((entry, index) => {
    const at = `redirects[${index}]`;
    const extra = Object.keys(entry ?? {}).filter((key) => !['from', 'to', 'note'].includes(key));
    if (extra.length > 0) report(file, `${at} has unknown field(s) ${extra.join(', ')} — allowed: from, to, note`);
    const froms = Array.isArray(entry?.from) ? entry.from : [entry?.from];
    if (froms.length === 0 || !froms.every(isPath)) report(file, `${at}.from must be a site path or a non-empty list of them`);
    if (!isPath(entry?.to)) report(file, `${at}.to must be a site path`);
    if (entry?.note !== undefined && (typeof entry.note !== 'string' || entry.note.trim() === '')) report(file, `${at}.note must be a sentence`);
    for (const from of froms.filter(isPath)) {
      if (target.has(from)) report(file, `'${from}' is redirected twice`);
      target.set(from, entry.to);
    }
  });
  for (const [from, to] of target) {
    const next = typeof to === 'string' ? new URL(to, 'https://fixture.invalid').pathname : null;
    if (next !== null && target.has(next)) {
      report(file, `'${from}' forwards to '${to}', which is itself redirected to '${target.get(next)}' — point it at the live page`);
    }
  }
  for (const contract of [...fixture.routes, ...(fixture.guessedShortUrls ?? [])]) {
    for (const from of [contract.from, ...(contract.aliases ?? [])]) {
      if (target.get(from) !== contract.to) {
        report(file, `'${from}' must forward to '${contract.to}' (scripts/fixtures/redirect-contract.json), found ${target.has(from) ? `'${target.get(from)}'` : 'no entry'}`);
      }
    }
  }
  const config = readIfPresent('docusaurus.config.ts') ?? '';
  if (!config.includes("from './data/redirects.json'") || /\bfrom:\s*['"`\[]/.test(config)) {
    report('docusaurus.config.ts', 'the client-redirects list is data/redirects.json: import it, and list no `from:` redirect in the config');
  }
  notes.push(`data/redirects.json ${data.redirects.length} entries / ${target.size} old paths`);
}

// This function replaces the single worst assertion in the repository:
//
//     if (fixture.maximumNavigations !== 2) {
//       report(fixturePath, 'maximumNavigations must remain 2');
//     }
//
// It asserted that a number was written in a file. It never opened build/,
// never followed a link and never measured a route, so the 105-case corpus
// could go on claiming a two-navigation guarantee while two one-navigation
// homepage routes were deleted and CI stayed green.
//
// The measurement itself lives in scripts/test-learner-routes.mjs, because it
// needs the built site and `npm run check` deletes build/ before this script
// runs. What can be asserted statically is asserted here: that a per-case
// navigation budget exists, that every case is in a named tier, that the five
// required questions are in the tight tier, that every demotion to the catalog
// tail is argued in writing — and, crucially, that the executable measurement
// is still wired into `npm run check`. Without that last assertion the budget
// could be kept green by simply not running the check that measures it, which
// is the same failure one level up.
function validateNavigationBudget(decisionFixture, decisionFixturePath) {
  const budgetPath = 'scripts/fixtures/route-budget.json';
  const budget = readJson(budgetPath);
  if (!budget) {
    return;
  }
  const tiers = budget.tiers ?? {};
  const curated = tiers.curated?.maximumNavigations;
  const catalog = tiers.catalog?.maximumNavigations;
  if (!Number.isInteger(curated) || !Number.isInteger(catalog)) {
    report(budgetPath, "tiers 'curated' and 'catalog' each need an integer maximumNavigations");
    return;
  }
  if (curated > catalog) {
    report(budgetPath, 'the curated navigation budget must be tighter than the catalog budget');
  }
  if (decisionFixture.maximumNavigations !== curated) {
    report(
      decisionFixturePath,
      `maximumNavigations (${decisionFixture.maximumNavigations}) must equal the curated tier budget (${curated}) declared in ${budgetPath}`,
    );
  }

  const caseTiers = budget.caseTiers ?? {};
  const missingTier = [];
  let catalogCases = 0;
  for (let id = 1; id <= 105; id += 1) {
    const tier = caseTiers[String(id)];
    if (tier === undefined) {
      missingTier.push(id);
      continue;
    }
    if (!Object.hasOwn(tiers, tier)) {
      report(budgetPath, `case ${id} names unknown tier '${tier}'`);
      continue;
    }
    if (tier === 'catalog') {
      catalogCases += 1;
      const rationale = budget.catalogRationale?.[String(id)];
      if (typeof rationale !== 'string' || rationale.trim().length < 40) {
        report(
          budgetPath,
          `case ${id} sits in the catalog tail with no written rationale — demoting a learner answer is a decision and must be argued, not silently permitted`,
        );
      }
    }
  }
  if (missingTier.length > 0) {
    report(
      budgetPath,
      `case(s) ${missingTier.join(', ')} have no navigation tier; every one of the 105 cases must declare curated or catalog`,
    );
  }
  for (const id of budget.requiredCuratedCaseIds ?? []) {
    if (caseTiers[String(id)] !== 'curated') {
      report(
        budgetPath,
        `required case ${id} must stay in the curated tier; the five required questions may never be demoted to the catalog tail`,
      );
    }
  }
  for (const id of decisionFixture.requiredCaseIds ?? []) {
    if (!(budget.requiredCuratedCaseIds ?? []).includes(id)) {
      report(budgetPath, `requiredCuratedCaseIds is missing required case ${id}`);
    }
  }

  // The anti-unwiring guard. A budget nobody executes is prose again.
  const packageJson = readJson('package.json');
  const checkScript = packageJson?.scripts?.check ?? '';
  for (const required of [
    'test:routes',
    'test:click-distance',
    'validate:homepage',
  ]) {
    if (!checkScript.includes(required)) {
      report(
        'package.json',
        `'npm run check' no longer runs '${required}'. The navigation budget in ${budgetPath} is only true if something measures it against build/.`,
      );
    }
  }

  notes.push(
    `navigation budget ${105 - catalogCases} curated (<=${curated}) / ${catalogCases} catalog (<=${catalog}) — measured against build/ by npm run test:routes`,
  );
}

function validateDecisionFixture() {
  const fixturePath = 'scripts/fixtures/learner-decisions.json';
  const fixture = readJson(fixturePath);
  if (!fixture) {
    return;
  }
  const cases = fixture.cases;
  if (!Array.isArray(cases) || cases.length !== 105) {
    report(fixturePath, `expected exactly 105 cases, found ${cases?.length ?? 0}`);
    return;
  }
  const decisionDigest = createHash('sha256')
    .update(
      JSON.stringify(
        cases.map(({id, persona, question, route, closure}) => [
          id,
          persona,
          question,
          route,
          closure,
        ]),
      ),
    )
    .digest('hex');
  if (decisionDigest !== FIXED_DECISION_SHA256) {
    report(
      fixturePath,
      'the fixed 105 persona/question/route/closure corpus changed; update it only with an explicit benchmark migration and review',
    );
  }
  if (
    fixture.version !== 2 ||
    typeof fixture.sourceBenchmark !== 'string' ||
    !/human journey audit/i.test(fixture.sourceBenchmark) ||
    fixture.sourcePersonaQuestionSha256 !==
      'f1aacd1b975d476de54ad69d4d709ef7b7042d24827a1cd7924e7bc34ca7298d'
  ) {
    report(
      fixturePath,
      'version 2 must name the source human journey audit and pin its persona/question corpus hash',
    );
  }
  if (
    typeof fixture.automationScope !== 'string' ||
    !/does not claim/i.test(fixture.automationScope) ||
    !/human/i.test(fixture.automationScope)
  ) {
    report(
      fixturePath,
      'automationScope must explicitly say structural automation does not replace human quality review',
    );
  }
  const ids = new Set();
  const negativeSources = new Map();
  for (const entry of cases) {
    if (!Number.isInteger(entry.id) || entry.id < 1 || entry.id > 105) {
      report(fixturePath, `invalid case id '${entry.id}'`);
      continue;
    }
    if (ids.has(entry.id)) {
      report(fixturePath, `duplicate case id ${entry.id}`);
    }
    ids.add(entry.id);
    if (typeof entry.persona !== 'string' || entry.persona.trim() === '') {
      report(
        fixturePath,
        `case ${entry.id} needs its original learner persona and constraints`,
      );
    }
    if (typeof entry.question !== 'string' || entry.question.trim() === '') {
      report(fixturePath, `case ${entry.id} needs its exact learner question`);
    }
    if (!CLOSURE_TYPES.has(entry.closure)) {
      report(
        fixturePath,
        `case ${entry.id} has invalid closure '${entry.closure}'`,
      );
    }
    const source = validateRoute(entry.route, fixturePath);
    if (source && ['no-verified-fit', 'closed'].includes(entry.closure)) {
      if (!negativeSources.has(source)) {
        negativeSources.set(source, []);
      }
      negativeSources.get(source).push(entry.id);
    }
  }
  for (let id = 1; id <= 105; id += 1) {
    if (!ids.has(id)) {
      report(fixturePath, `missing case id ${id}`);
    }
  }
  for (const [id, expected] of REQUIRED_CASES) {
    const entry = cases.find((candidate) => candidate.id === id);
    if (
      entry?.persona !== expected.persona ||
      entry?.question !== expected.question ||
      entry?.route !== expected.route ||
      entry?.closure !== expected.closure
    ) {
      report(
        fixturePath,
        `required case ${id} must remain exactly ${JSON.stringify(expected)}`,
      );
    }
    if (!fixture.requiredCaseIds?.includes(id)) {
      report(fixturePath, `requiredCaseIds is missing case ${id}`);
    }
  }
  if (
    !Array.isArray(fixture.requiredCaseIds) ||
    fixture.requiredCaseIds.length !== REQUIRED_CASES.size
  ) {
    report(fixturePath, 'requiredCaseIds must contain exactly cases 1–5');
  }
  validateNavigationBudget(fixture, fixturePath);

  const explicitNegative =
    /No verified fit|No current verified match|No durable [^.\n]*winner|No independently evidenced winner|no [^.\n]* verified (?:fit|route|match)|\bclosed\b/i;
  for (const [source, caseIds] of negativeSources) {
    if (!explicitNegative.test(fs.readFileSync(source, 'utf8'))) {
      report(
        source,
        `decision case(s) ${caseIds.join(
          ', ',
        )} require a visible explicit negative/closed result, not an unresolved catalog`,
      );
    }
  }
  notes.push(
    `decision fixture ${cases.length} structural routes; human 105-case quality review remains required`,
  );
}

function requirePattern(relativePath, pattern, message) {
  const source = readIfPresent(relativePath);
  if (source === null) {
    report(relativePath, 'required source file is missing');
  } else if (!pattern.test(source)) {
    report(relativePath, message);
  }
}

function banPattern(relativePath, pattern, message) {
  const source = readIfPresent(relativePath);
  if (source !== null && pattern.test(source)) {
    report(relativePath, message);
  }
}

function requireBefore(relativePath, gatePattern, actionPattern, message) {
  const source = readIfPresent(relativePath);
  if (source === null) {
    report(relativePath, 'required source file is missing');
    return;
  }
  const gate = source.search(gatePattern);
  const action = source.search(actionPattern);
  if (gate === -1 || action === -1 || gate > action) {
    report(relativePath, message);
  }
}

function validateHighRiskClaims() {
  const markdown = walkFiles(docsRoot, (file) => /\.mdx?$/.test(file));
  const corpus = markdown
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');
  if (/^## Safest beginner setup\s*$/im.test(corpus)) {
    report(
      'docs/',
      "the unsupported heading 'Safest beginner setup' remains; use a lower-risk configuration with residual risk",
    );
  }

  const staleGeminiPatterns = [
    /Choose \*\*Sign in with Google\*\*/i,
    /official personal free route/i,
    /recommended personal route/i,
    /\*\*Personal Google sign-in:\*\*/i,
    /free Google sign-in/i,
    /Gemini CLI remains open source and\s+supports Google sign-in/i,
    /Gemini CLI[^.\n]*1,000 model requests/i,
  ];
  for (const relativePath of [
    'docs/tools/terminal-agents/gemini-cli.md',
    'docs/tools/terminal-agents/index.md',
    'docs/tutorials/setup/index.md',
    'docs/learn/collections/accessible-ai-coding.md',
    'docs/tools/terminal-agents/claude-code.md',
  ]) {
    const source = readIfPresent(relativePath);
    if (
      source !== null &&
      staleGeminiPatterns.some((pattern) => pattern.test(source))
    ) {
      report(
        relativePath,
        'deprecated Gemini CLI consumer Google-login/free-personal route remains',
      );
    }
  }
  requirePattern(
    'docs/tools/terminal-agents/gemini-cli.md',
    /(?:2026-06-18|June 18, 2026)[\s\S]{0,500}(?:can no longer access|stopped|ended|removed)/i,
    'must state the dated end of Gemini CLI consumer Google-login access',
  );
  requirePattern(
    'docs/tools/terminal-agents/gemini-cli.md',
    /API key[\s\S]{0,500}(?:Standard|Enterprise)|(?:Standard|Enterprise)[\s\S]{0,500}API key/i,
    'must scope surviving Gemini CLI access to verified API-key or Standard/Enterprise routes',
  );
  requirePattern(
    'docs/tools/terminal-agents/index.md',
    /No hosted default has passed our current access walkthrough/i,
    'must render an explicit no-hosted-default result until a current walkthrough passes',
  );

  banPattern(
    'docs/opportunities/model-apis/openai-api.md',
    /thin free tier|start on the free tier automatically|standing (?:always-)?free tier/i,
    'standing-free OpenAI API wording remains',
  );
  requirePattern(
    'docs/opportunities/model-apis/openai-api.md',
    /prepaid[\s\S]{0,300}\$5|\$5[\s\S]{0,300}prepaid/i,
    'must describe ordinary new-account access as prepaid with the current $5 minimum',
  );
  requirePattern(
    'docs/opportunities/model-apis/openai-api.md',
    /no (?:dependable|standing|generally usable)[^.\n]*free/i,
    'must explicitly distinguish promotions/grants from a standing usable free inference tier',
  );

  for (const relativePath of [
    'docs/tutorials/model-backed-apps/index.md',
    'docs/tutorials/model-backed-apps/call-one-model-safely.md',
  ]) {
    requireBefore(
      relativePath,
      /(?:Groq|Gemini|hosted)[\s\S]{0,180}(?:18\+|18 or older)|(?:18\+|18 or older)[\s\S]{0,180}(?:Groq|Gemini|hosted)/i,
      /(?:Groq free tier|### Route B)/i,
      'the 18+ Gemini/Groq terms gate must appear before hosted-account instructions',
    );
  }

  banPattern(
    'docs/learn/collections/free-training-in-your-country.md',
    /Orange Coding Academy[\s\S]{0,120}18[–-]35|18[–-]35[\s\S]{0,120}Orange Coding Academy/i,
    'stale Orange Coding Academy 18–35 limit remains',
  );
  requirePattern(
    'docs/learn/collections/free-training-in-your-country.md',
    /Orange Coding Academy[\s\S]{0,180}18[–-]30|18[–-]30[\s\S]{0,180}Orange Coding Academy/i,
    'must use the verified Orange Coding Academy 18–30 range',
  );
  // Re-measured 2026-07-28 against https://vercel.com/docs/limits, and the pin
  // was inverted. That page's "Builds per hour (Hobby)" example reads "You are
  // able to build 100 Deployments every 3600 seconds (1 hour)", and its rate
  // table lists "Deployments per hour (Free) | 100 | 3600". The only 32 on the
  // page is "Disk Size (GB) | 32" and "Token creation per hour | 32" — neither
  // is a build limit. The previous rule banned the correct figure and required
  // a wrong one, so a corrected page could not pass. Pin the two limits that
  // are actually distinct (per hour vs per day) instead of a specific number
  // for both, so a future drift in either is visible without re-inverting.
  requirePattern(
    'docs/tools/hosting-deployment/vercel.md',
    /100 builds per hour[\s\S]{0,250}100 deployments per day|100 deployments per day[\s\S]{0,250}100 builds per hour/i,
    'must state the verified Hobby limits: 100 builds/hour and 100 deployments/day, kept separate',
  );
  banPattern(
    'docs/learn/courses/ai-and-ml/elements-of-ai.md',
    /completely free with no upsell/i,
    'Elements of AI still overstates both certificate routes as free',
  );
  requirePattern(
    'docs/learn/courses/ai-and-ml/elements-of-ai.md',
    /Introduction to AI[\s\S]{0,300}(?:free|\$0)[\s\S]{0,500}Building AI[\s\S]{0,200}€50|Building AI[\s\S]{0,200}€50[\s\S]{0,500}Introduction to AI[\s\S]{0,300}(?:free|\$0)/i,
    'must distinguish the free Introduction to AI certificate from the €50 Building AI shareable certificate',
  );
  banPattern(
    'docs/learn/courses/ai-and-ml/stanford-cs336-language-modeling-from-scratch.md',
    /^cost:\s*free\s*$/m,
    'Stanford CS336 must not be labelled fully free while its practical assignments require paid compute',
  );
  requirePattern(
    'docs/learn/courses/ai-and-ml/stanford-cs336-language-modeling-from-scratch.md',
    /^cost:\s*freemium\s*$/m,
    'Stanford CS336 must distinguish free learning materials from paid practical compute',
  );

  for (const [relativePath, banned, message] of [
    [
      'docs/start-here/is-using-ai-allowed-at-my-school.md',
      /safe almost everywhere/i,
      "unsupported 'safe almost everywhere' school-policy claim remains",
    ],
    [
      'docs/tools/quality/osv-scanner.md',
      /safe to run on any project/i,
      'OSV-Scanner reading files is still misrepresented as a universal privacy guarantee',
    ],
    [
      'docs/opportunities/funding-grants/open-collective.md',
      /5% Crowdfunding Fee/i,
      'stale Open Collective 5% crowdfunding-fee option remains',
    ],
    [
      'docs/opportunities/free-training/santander-open-academy.md',
      /gets your CV noticed/i,
      'unsupported Santander recruiter-outcome claim remains',
    ],
    [
      'docs/learn/courses/career-and-regional/ibm-skillsbuild.md',
      /carry real weight on a CV/i,
      'unsupported IBM credential employer-value claim remains',
    ],
    [
      'docs/learn/courses/career-and-regional/cisco-networking-academy.md',
      /recognized badges[\s\S]{0,100}trusted names?/i,
      'unsupported Cisco recognition/trust claim remains',
    ],
    [
      'docs/opportunities/model-apis/index.md',
      /Free tiers are rate-limited, not fake|usually plenty/i,
      'unsupported model-API free-tier value generalization remains',
    ],
  ]) {
    banPattern(relativePath, banned, message);
  }

  requirePattern(
    'docs/tools/quality/osv-scanner.md',
    /non-mutating by default[\s\S]{0,500}(?:network|API|offline|database)/i,
    'must distinguish non-mutation from network/privacy behavior',
  );
  requirePattern(
    'docs/opportunities/free-training/santander-open-academy.md',
    /minimum age|16\+|18\+/i,
    'must surface the course-specific minimum-age check',
  );

  for (const file of walkFiles(
    path.join(docsRoot, 'opportunities/model-apis'),
    (candidate) => /\.mdx?$/.test(candidate),
  )) {
    const source = fs.readFileSync(file, 'utf8');
    const frontmatter = parseFrontmatter(source);
    if (
      /^Global(?:\b|\s|\()/i.test(frontmatter.access_region ?? '') &&
      !['retired', 'closing'].includes(frontmatter.access_status)
    ) {
      report(
        file,
        "active model API uses 'Global' without provider-supported-country scope",
      );
    }
  }

  const swayamPath = 'docs/learn/courses/career-and-regional/swayam-nptel.md';
  const swayamSource = readIfPresent(swayamPath);
  if (swayamSource !== null) {
    for (const problem of swayamCatalogueAccessProblems(swayamSource)) report(swayamPath, problem);
  }
  banPattern(
    'docs/opportunities/fellowships-mentorships/anthropic-fellows-program.md',
    /(?:closes|closing)\s+2026-07-26/i,
    'passed Anthropic Fellows deadline remains in present/future tense',
  );
  requirePattern(
    'docs/opportunities/fellowships-mentorships/anthropic-fellows-program.md',
    /November 2026 cohort[\s\S]{0,80}\bclosed\b|\bclosed\b[\s\S]{0,80}November 2026 cohort/i,
    'must present the November 2026 Anthropic Fellows cohort as closed',
  );
}

function validatePromotedRows() {
  const fixturePath = 'scripts/fixtures/candidate-dispositions.json';
  const fixture = readJson(fixturePath);
  if (fixture) {
    const expectedCounts = {promote: 6, watch: 36, reject: 58};
    const dispositionDigest = createHash('sha256')
      .update(
        JSON.stringify(
          Object.keys(expectedCounts).map((disposition) => [
            disposition,
            fixture[disposition],
          ]),
        ),
      )
      .digest('hex');
    if (dispositionDigest !== FIXED_CANDIDATE_DISPOSITION_SHA256) {
      report(
        fixturePath,
        'the frozen 6/36/58 candidate ledger changed; update it only with an explicit disposition review',
      );
    }
    const seen = new Set();
    for (const [disposition, expectedCount] of Object.entries(expectedCounts)) {
      const ids = fixture[disposition];
      if (!Array.isArray(ids) || ids.length !== expectedCount) {
        report(
          fixturePath,
          `expected ${expectedCount} '${disposition}' candidates, found ${ids?.length ?? 0}`,
        );
        continue;
      }
      for (const id of ids) {
        if (!/^[CT]\d{2}$/.test(id)) {
          report(fixturePath, `invalid candidate id '${id}'`);
        } else if (seen.has(id)) {
          report(fixturePath, `candidate '${id}' has multiple dispositions`);
        }
        seen.add(id);
      }
    }
    for (const prefix of ['C', 'T']) {
      for (let number = 1; number <= 50; number += 1) {
        const id = `${prefix}${number.toString().padStart(2, '0')}`;
        if (!seen.has(id)) {
          report(fixturePath, `candidate '${id}' has no disposition`);
        }
      }
    }
    const expectedPromotions = ['C29', 'C49', 'T01', 'T02', 'T04', 'T18'];
    if (
      JSON.stringify([...(fixture.promote ?? [])].sort()) !==
      JSON.stringify(expectedPromotions.sort())
    ) {
      report(
        fixturePath,
        `promotions must remain exactly ${expectedPromotions.join(', ')}`,
      );
    }
    notes.push(
      `candidate dispositions ${fixture.promote?.length ?? 0} promote / ${
        fixture.watch?.length ?? 0
      } watch / ${fixture.reject?.length ?? 0} reject`,
    );
  }

  const expectations = [
    [
      'docs/learn/collections/accessible-ai-coding.md',
      /Learn Accessibility/i,
      'C29 Learn Accessibility',
    ],
    [
      'docs/learn/collections/accessible-ai-coding.md',
      /Section 508 Trusted Tester/i,
      'C49 Section 508 Trusted Tester',
    ],
    [
      'docs/learn/collections/proof-of-learning.md',
      /Section 508 Trusted Tester/i,
      'C49 proof comparison',
    ],
    [
      'docs/start-here/paths/limited-device.md',
      /\bAcode\b/i,
      'T01 Acode',
    ],
    [
      'docs/start-here/paths/limited-device.md',
      /\bSpck\b/i,
      'T02 Spck',
    ],
    [
      'docs/start-here/paths/limited-device.md',
      /\bTermux\b/i,
      'T04 Termux',
    ],
    [
      'docs/start-here/paths/limited-device.md',
      /\ba-Shell\b/i,
      'T18 a-Shell',
    ],
    [
      'data/landscape-source/resources/official-docs.json',
      /"id": "react-documentation"[\s\S]{0,500}"homepage": "https:\/\/react\.dev\/"/i,
      'official React documentation Landscape entry',
    ],
  ];
  for (const [relativePath, pattern, label] of expectations) {
    requirePattern(
      relativePath,
      pattern,
      `missing promoted existing-catalog row: ${label}`,
    );
  }
  const forbiddenBasenames = new Set([
    'learn-accessibility',
    'section-508-trusted-tester',
    'acode',
    'spck',
    'termux',
    'a-shell',
  ]);
  for (const file of walkFiles(
    docsRoot,
    (candidate) => /\.mdx?$/.test(candidate),
  )) {
    const basename = path.basename(file).replace(/\.mdx?$/, '');
    if (forbiddenBasenames.has(basename)) {
      report(file, 'promoted candidate must be a row, not a new detail page');
    }
  }
}

function validateSourceUiContracts() {
  // The homepage and navbar are no longer pinned by source strings here
  // (removed 2026-09-23). They fixed the old structure in place — five
  // question families, a CSS selector's text, the exact navbar labels — and
  // duplicated what scripts/validate-homepage-routes.mjs checks on the BUILT
  // page: every door's label and destination, the default route, and that each
  // required learner question closes within one click. That check tests what a
  // reader gets; this one tested how the file was spelled.

  const searchPage = readIfPresent('src/theme/SearchPage/index.tsx');
  if (
    searchPage === null ||
    !searchPage.includes('styles.errorRecovery') ||
    !searchPage.includes('to="/materials"') ||
    !searchPage.includes('to="/landscape"')
  ) {
    report(
      'src/theme/SearchPage/index.tsx',
      'a failed local search needs visible recovery links to materials and the landscape',
    );
  }

  // Since 2026-10-30 (discovery round) the Navigator is a landing, a page per
  // group and need views, built from plugins/opportunity-pages.js and drawn by
  // src/components/OpportunityViews; the same promises are read where they
  // now live.
  const opportunitySources = {
    offers: readIfPresent('plugins/lib/opportunity-offers.js'),
    audiences: readIfPresent('plugins/lib/opportunity-audiences.js'),
    need: readIfPresent('plugins/lib/navigator-need.js'),
    parts: readIfPresent('src/components/OpportunityViews/parts.tsx'),
    model: readIfPresent('src/components/OpportunityViews/model.ts'),
    page: readIfPresent('src/pages/opportunity-navigator.tsx'),
  };
  if (
    Object.values(opportunitySources).some((source) => source === null) ||
    // An unknown (or plain paid) cost never becomes an offer (isClassified).
    !opportunitySources.offers.includes("entry.cost !== 'unknown'") ||
    // Every row's facts start with the cost. CHANGED 2026-11-11 (one row
    // type): the facts line is RowFacts, which opens with OfferCost, the
    // recorded cost as CostLabel (a student offer split into free or
    // discount only where its record says).
    !/<p className=\{styles\.facts\} data-row-facts="">\s*<OfferCost offer=\{offer\} \/>/.test(opportunitySources.parts) ||
    !opportunitySources.parts.includes('return <CostLabel cost={offer.cost} />;') ||
    // "Account requirement unknown" until 2026-10-17: the same conservative
    // label, in the Landscape's words for that state.
    !opportunitySources.model.includes('Not stated if you need an account') ||
    // A start needs a current intake: group pages (audienceStarts) and need
    // views (suggestedStarts) both ask canSuggest, which asks
    // isRecommendationCandidate.
    !opportunitySources.need.includes('!isRecommendationCandidate(entry.access)') ||
    !opportunitySources.need.includes('(entry) => canSuggest(entry, today)') ||
    !opportunitySources.audiences.includes('canSuggest(offer, today)') ||
    !opportunitySources.page.includes('suggestedStarts(') ||
    // "Every route … needs a current-intake check before it can be a
    // next-step recommendation" until 2026-10-17; the same refusal, plainly.
    !opportunitySources.parts.includes('None of these has a confirmed next round, so we won’t pick one')
  ) {
    report(
      'src/pages/opportunity-navigator.tsx',
      'the free-or-low-cost navigator must exclude unknown costs, show cost, label access uncertainty conservatively, and never recommend an intake that still needs checking',
    );
  }

  const materials = readIfPresent('src/pages/materials.tsx');
  if (materials === null) {
    report('src/pages/materials.tsx', 'materials page source is missing');
  } else {
    // The question rows that mirrored the homepage were removed from this
    // page on 2026-09-23 (it repeats neither the homepage's routes nor its
    // search now); only its own job — browsing this site's pages by tag —
    // and its one door to the complete catalogue remain.
    // 2026-07-28 (revised same day): the map moved from this page to
    // /landscape, so materials must keep exactly one door to it.
    if (!materials.includes("to=\"/landscape\"") && !materials.includes("to='/landscape'")) {
      report(
        'src/pages/materials.tsx',
        'materials must link the /landscape map (its complete-catalog door)',
      );
    }
  }

  // Migrated 2026-08-03 when by-vendor/by-community retired with the made_by
  // 4->7 vocabulary (Plan A PR5). The old pinned strings were those two tags'
  // labels; the seven labels below are their reviewed successors. Same intent
  // as ever: each label names WHO publishes, and the regex keeps any label
  // from claiming to know whether something is being sold to you.
  const TAG_PROVENANCE_LABELS = [
    'label: Made by a university',
    'label: Government program',
    'label: Made by a product company',
    'label: Made by a commercial publisher',
    'label: Made by a nonprofit',
    'label: Made by an open project',
    'label: Made by an individual',
  ];
  const tagDefinitions = readIfPresent('docs/tags.yml');
  if (
    tagDefinitions === null ||
    TAG_PROVENANCE_LABELS.some((label) => !tagDefinitions.includes(label)) ||
    /No product behind it|nothing being sold behind it/.test(tagDefinitions)
  ) {
    report(
      'docs/tags.yml',
      'provenance tags must identify publishers without inferring whether they sell anything',
    );
  }

  // Migrated 2026-08-04 with the made_by 4->7 vocabulary change (the faceted
  // restructure the maintainer chose). The pinned strings were the reviewed
  // 2-row wording; the reviewed 7-row wording below keeps the rule's intent —
  // every label names a publisher RELATIONSHIP (who makes it, about what),
  // never a quality or trust claim. If a label here ever drifts toward
  // "trusted", "official partner", or any endorsement shape, that is the
  // regression this pin exists to stop.
  const PROVENANCE_LABELS = [
    'A university',
    'A government program',
    'A company, about its own tools',
    'A commercial course or content publisher',
    'A nonprofit or foundation',
    'An open-source or volunteer project',
    'An individual creator',
  ];
  if (
    materials === null ||
    PROVENANCE_LABELS.some((label) => !materials.includes(label))
  ) {
    report(
      'src/pages/materials.tsx',
      'materials provenance facets must identify publishers without making commercial-interest claims',
    );
  }

  // The /landscape MAP tile contract, carried over from the retired materials
  // map: per-tile descriptions in browse mode would rebuild the unreadable
  // row wall. (Narrowed 2026-09-23 to the mosaic; re-stated 2026-09-24 for
  // the one tile family; re-stated 2026-09-26 below for the three densities.)
  const landscapePage = readIfPresent('src/pages/landscape.tsx');
  if (landscapePage === null) {
    report('src/pages/landscape.tsx', 'landscape page source is missing');
  } else {
    // Re-stated 2026-09-26 for the map the owner asked back for. /landscape
    // draws its own tile face again (LandscapeTileFace: a logo and a name of
    // at most two lines, a pick larger with its reason) while /learning,
    // /people and the shelf pages keep the shared family
    // (src/components/MapTile). The contract is two invariants, and only two:
    //   1. NO DESCRIPTION WALL IN BROWSE DENSITY. On the map (`map`) a tile is
    //      its logo and its name; a summary line exists only while the map is
    //      narrowed (the density store says `labels` or `rows`), and a
    //      Directory row's facts only in `rows`.
    //   2. EVERY TILE HAS AN ACCESSIBLE NAME: its full name — the map can cut
    //      the visible one — plus "featured" for a Featured tile (mapTileLabel;
    //      it said "recommended pick" until the terms round of 2026-10-31).
    // How many words a tile prints, and at what size, is design, not contract:
    // tests/e2e/landscape-map-invariants.spec.ts measures the rendered result.
    const mapTile = readIfPresent('src/components/MapTile/index.tsx');
    if (!landscapePage.includes('<LandscapeTileFace')) {
      report(
        'src/pages/landscape.tsx',
        'landscape tiles must be drawn with LandscapeTileFace, the map tile whose words follow the density store',
      );
    }
    if (
      !/function TileLine\([\s\S]*?if \(density === 'map'\) return null;/.test(landscapePage) ||
      !/function TileFacts\([\s\S]*?if \(density !== 'rows'/.test(landscapePage)
    ) {
      report(
        'src/pages/landscape.tsx',
        "browse mode must not grow a description wall: a tile's summary line must render only while the map is narrowed, and a Directory row's facts only in rows",
      );
    }
    if (
      !landscapePage.includes('aria-label={accessibleName}') ||
      !/const accessibleName = mapTileLabel\(\s*item\.name,/.test(landscapePage)
    ) {
      report(
        'src/pages/landscape.tsx',
        'every landscape tile needs an accessible name built from its full name (mapTileLabel), which says "featured" for a Featured tile',
      );
    }
    // CHANGED 2026-10-31 (terms round): the word the name adds is the site's
    // word, "featured", and the Landscape passes the record's `landmark` as
    // the reason for it — the same row the map draws large (isMark). Pinned
    // here because size alone must never be the signal.
    if (!mapTile || !/pick \? 'featured' : null/.test(mapTile)) {
      report(
        'src/components/MapTile/index.tsx',
        'mapTileLabel must add "featured" for a Featured tile, so a screen reader hears what size shows',
      );
    }
    if (!/const accessibleName = mapTileLabel\([\s\S]*?\],\s*landmark,\s*\);/.test(landscapePage)) {
      report(
        'src/pages/landscape.tsx',
        "a landscape tile's accessible name must say featured exactly for a row with a landmark (the row isMark draws large)",
      );
    }
    // /people's form of invariant 1 (2026-10-26, design critique fix 5;
    // audits/2026-10-26-pages/notes/people.md, "Refinement"). Every People
    // tile prints what the person publishes, on every screen — the phone
    // list and every narrowed board already did, and the widest screen told a
    // reader the least ("Aaron Powell · Blog or newsletter" ×1,109). It is
    // not a wall because in browse mode no People tile is drawn until the
    // reader opens its topic: every list folds to its faces and "Show all N"
    // while nothing narrows the board. So the rule People must keep is the
    // fold: unfold the browse board and the lines become the wall again.
    const peoplePage = readIfPresent('src/pages/people.tsx');
    if (
      peoplePage !== null &&
      peoplePage.includes('<MapFilteringProvider filtering>') &&
      !/const foldAt = filtering \? people\.length : 0;/.test(peoplePage)
    ) {
      report(
        'src/pages/people.tsx',
        "people tiles print their summary line in browse mode only because each topic's list is folded until the reader opens it; keep the browse-mode fold (foldAt 0) or gate the line on filtering again",
      );
    }
    // The shared family's own rule, for the maps that still draw with it.
    if (
      mapTile === null ||
      !/return filtering \? <span className=\{styles\.line\}>/.test(mapTile)
    ) {
      report(
        'src/components/MapTile/index.tsx',
        "a tile's summary line must render only while a search or filter is on; browse-mode tiles stay name, fact and a pick's reason",
      );
    }
    if (
      !/className=\{styles\.tileDetails\}/.test(landscapePage) ||
      !/<summary/.test(landscapePage)
    ) {
      report(
        'src/pages/landscape.tsx',
        'tiles must use native details/summary so quick-card links work without JavaScript',
      );
    }
    if (!landscapePage.includes('aria-label={label}')) {
      report(
        'src/pages/landscape.tsx',
        'landscape pillar regions need direct mobile names',
      );
    }
    // Escape must close the quick card AND give focus back to the tile that
    // opened it, or a keyboard reader is dropped at the top of the document
    // with their place lost.
    //
    // This used to grep landscape.tsx for `summary?.focus()`, which stopped
    // meaning anything on 2026-09-18 when the three maps stopped keeping three
    // copies of the same dismissal code. The behaviour did not move away — it
    // moved INTO src/lib/useCardDismissal.ts, which all three maps now use. So
    // check both halves: that the page wires the hook, and that the hook still
    // does the thing. That is strictly more than the old grep, which could not
    // see whether the focus call was ever reached.
    const dismissal = readIfPresent('src/lib/useCardDismissal.ts');
    if (!landscapePage.includes('useCardDismissal({')) {
      report(
        'src/pages/landscape.tsx',
        'the quick card must use the shared dismissal hook, so Escape, an outside press and focus leaving all behave as they do on /learning and /people',
      );
    }
    if (
      !dismissal ||
      !dismissal.includes('window.requestAnimationFrame') ||
      !/summary as HTMLElement \| null\)\?\.focus\(\)/.test(dismissal)
    ) {
      report(
        'src/lib/useCardDismissal.ts',
        'Escape must return focus to the summary that opened the card',
      );
    }
    if (/target="_blank"/.test(landscapePage)) {
      report(
        'src/pages/landscape.tsx',
        'landscape links must stay in the current tab; opening a new browsing context would require opener hardening',
      );
    }
    // The disclosure is a popover under the one-row bar since 2026-11-11
    // (whole-site round), so its <details> carries a ref, its open state and
    // a toggle handler; the rule is unchanged: the five selects and their
    // labels live inside that one native disclosure.
    const advancedFilters = landscapePage.match(
      /<details\s[^<]*?className=\{styles\.advancedFilters\}([\s\S]*?)<\/details>/,
    )?.[1];
    if (
      !advancedFilters ||
      ![
        'landscape-skill',
        'landscape-level',
        'landscape-scope',
        'landscape-coverage',
        'landscape-lifecycle',
      ].every(
        (id) =>
          advancedFilters.includes(`id="${id}"`) &&
          advancedFilters.includes(`htmlFor="${id}"`),
      )
    ) {
      report(
        'src/pages/landscape.tsx',
        'the default landscape filter bar must keep skill, level, kind, coverage, and availability inside one native More filters disclosure with matching labels',
      );
    }
    if (
      landscapePage.includes('id="landscape-card"') ||
      landscapePage.includes('cardStateOf') ||
      landscapePage.includes('CARD_LABELS')
    ) {
      report(
        'src/pages/landscape.tsx',
        'the retired payment-card filter must not return to the landscape UI',
      );
    }
    if (
      !landscapePage.includes('urlInitialized') ||
      !landscapePage.includes('window.history.state')
    ) {
      report(
        'src/pages/landscape.tsx',
        'landscape URL state must wait for hydration and preserve Docusaurus router history state',
      );
    }
  }

  // Since 2026-10-30 (discovery round) both Navigators keep the address in a
  // hook. The Opportunity Navigator writes only from a reader's choice (no
  // effect writes it), and its refinement controls stay disabled until the
  // mount-time read; the Language Navigator's one write effect returns until
  // its read is done.
  const navigatorUrlSources = [
    {
      relative: 'src/components/OpportunityViews/useRefine.ts',
      holds: (source) =>
        source.includes('const update = useCallback(') &&
        source.includes('listenForHistoryNavigation(window, read)') &&
        source.includes('window.history.state'),
    },
    {
      relative: 'src/components/OpportunityViews/OfferBrowser.tsx',
      holds: (source) => source.includes('disabled={!ready}'),
    },
    {
      relative: 'src/pages/opportunity-navigator.tsx',
      holds: (source) =>
        source.includes('useRefine()') &&
        source.includes('listenForHistoryNavigation(window, read)') &&
        source.includes('window.history.state'),
    },
    {
      relative: 'src/components/LanguageHome/useLanguageState.ts',
      holds: (source) =>
        /if \(!ready\) return;\s*const query = updateQueryString/.test(source) &&
        source.includes('window.history.state'),
    },
    {
      relative: 'src/pages/language-navigator.tsx',
      holds: (source) => source.includes('useLanguageState()'),
    },
  ];
  for (const {relative, holds} of navigatorUrlSources) {
    const source = readIfPresent(relative);
    if (source === null || !holds(source)) {
      report(
        relative,
        'navigator URL writes must wait for the mount-time read and preserve Docusaurus router history state',
      );
    }
  }

  const sourceFiles = walkFiles(
    path.join(projectRoot, 'src'),
    (file) => /\.[jt]sx$/.test(file),
  );
  const searchFiles = sourceFiles.filter((file) => {
    const relative = path.relative(projectRoot, file);
    const source = fs.readFileSync(file, 'utf8');
    return /search/i.test(relative) && /result|context|query/i.test(source);
  });
  const searchUi = searchFiles
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');
  if (searchFiles.length === 0) {
    report('src/', 'no owned search-results UI source was found');
  } else {
    if (
      !/<label(?:\s|>)/.test(searchUi) ||
      !/(?:htmlFor|aria-labelledby)/.test(searchUi)
    ) {
      report(
        'src/',
        'search context selector needs a visible programmatic label',
      );
    }
    if (!/aria-live=["']polite["']|role=["']status["']/.test(searchUi)) {
      report('src/', 'search result changes need a polite live status region');
    }
    if (
      !/(?:INITIAL|VISIBLE|RESULT|PAGE)[A-Z_]*\s*=\s*10|slice\(\s*0\s*,\s*10\s*\)/.test(
        searchUi,
      )
    ) {
      report('src/', 'search must render at most ten canonical rows initially');
    }
    if (
      !/(?:canonical|group)[A-Za-z]*(?:Url|Page|Result)|new Map\(/i.test(
        searchUi,
      )
    ) {
      report(
        'src/',
        'search needs canonical-page grouping with subordinate section matches',
      );
    }
  }

  const table = readIfPresent('src/theme/MDXComponents/Table.tsx');
  if (table === null) {
    report('src/theme/MDXComponents/Table.tsx', 'markdown table wrapper is missing');
  } else {
    for (const token of [
      /scrollWidth/,
      /clientWidth/,
      /ResizeObserver/,
      /aria-label|aria-labelledby/,
    ]) {
      if (!token.test(table)) {
        report(
          'src/theme/MDXComponents/Table.tsx',
          'table wrapper needs measured overflow and a contextual accessible name',
        );
        break;
      }
    }
    if (
      /tabIndex=\{?0\}?/.test(table) &&
      !/tabIndex=\{[^}]*\?[^:]*0/.test(table)
    ) {
      report(
        'src/theme/MDXComponents/Table.tsx',
        'table wrapper is unconditionally tabbable; only measured overflow may enter the tab order',
      );
    }
  }

  const drawerFiles = sourceFiles.filter((file) =>
    /aria-modal|role=["']dialog["']/.test(fs.readFileSync(file, 'utf8')),
  );
  const drawer = drawerFiles
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');
  if (drawerFiles.length === 0) {
    report('src/', 'no modal mobile-drawer source was found');
  } else {
    for (const [pattern, description] of [
      [/role=["']dialog["']/, 'dialog role'],
      [/aria-modal\s*=/, 'aria-modal'],
      [/\binert\b/, 'background inerting'],
      [/(?:key|code)\s*===\s*["']Escape["']/, 'Escape close'],
      [/(?:previous|opener|trigger)[A-Za-z]*Focus|\.focus\(\)/, 'focus restoration'],
      [/(?:Tab|focusable|firstFocusable|lastFocusable)/, 'focus trapping'],
    ]) {
      if (!pattern.test(drawer)) {
        report('src/', `mobile drawer source is missing ${description}`);
      }
    }
  }

  const resourceMeta = readIfPresent('src/components/ResourceMeta/index.tsx');
  if (resourceMeta === null) {
    report('src/components/ResourceMeta/index.tsx', 'resource metadata UI is missing');
  } else {
    if (!/Source and access check|Access checked/i.test(resourceMeta)) {
      report(
        'src/components/ResourceMeta/index.tsx',
        'external evidence must visibly label its source/access check and date',
      );
    }
  }

  // 2026-08-19: the tool-landscape ↔ tools/index enumeration crosswalk
  // (both lists, the "nine" count claim, and the mermaid ban) now lives in
  // scripts/validate-content.mjs so a list change fails the content-facts
  // gate rather than only this UI-contract sweep.
}

function validateErrorSharingSafety() {
  // These are the canonical first-contact pages for people about to paste
  // debugging evidence into a chat or forum. Keep the concrete redaction
  // boundary here, rather than relying on a distant privacy page.
  const canonicalFiles = [
    'docs/help/index.md',
    'docs/skills/debugging-with-ai.md',
    'docs/skills/prompting-and-context.md',
    'docs/skills/asking-good-technical-questions.md',
    'docs/tutorials/basics/read-your-first-error-message.md',
  ];
  const redactionTerms = [
    'API keys',
    'tokens',
    'passwords',
    'personal data',
    'private file paths',
    'confidential code',
  ];
  for (const relativePath of canonicalFiles) {
    const source = readIfPresent(relativePath);
    if (source === null) {
      report(relativePath, 'canonical error-sharing safety page is missing');
    } else if (
      !redactionTerms.every((term) =>
        new RegExp(term.replaceAll(' ', '\\s+')).test(source),
      )
    ) {
      report(
        relativePath,
        'canonical error-sharing guidance must name the API-key, token, password, personal-data, private-path, and confidential-code redaction boundary',
      );
    }
  }
}

validateCorpusBudgets();
validateGuidedBudget();
validateRedirectSources();
validateDecisionFixture();
validateHighRiskClaims();
validatePromotedRows();
validateSourceUiContracts();
validateErrorSharingSafety();

for (const note of notes) {
  console.log(`governance — ${note}`);
}
for (const advisory of advisories) {
  console.warn(`governance advisory — ${advisory}`);
}

if (errors.length > 0) {
  console.error(`Governance validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    'Governance validation passed: corpus telemetry, guided-path constraints, redirect and 105-decision fixtures, evidence/lifecycle assertions, candidate rows, and static UI contracts.',
  );
}
