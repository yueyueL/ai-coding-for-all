// Inventory audit for the landscape — REPORT ONLY, never edits content.
//
// Reads data/landscape.json plus the docs entries it references, and reports
// every integrity problem it can establish mechanically. It deliberately does
// NOT correct anything: an uncertain factual correction made by a script is
// how a catalogue starts lying confidently. Findings go to
// research/overnight/ for a human to act on.
//
//   node scripts/audit-landscape-inventory.mjs            human report + CSV
//   node scripts/audit-landscape-inventory.mjs --json     machine output only
//
// Checks, grouped by what they can prove:
//
//   IDENTITY   duplicate ids · duplicate canonical URLs · alias collisions ·
//              company-homepage-instead-of-product-page · product-family vs
//              product-instance confusion
//   EVIDENCE   missing cost evidence · stale checked dates · future dates ·
//              lifecycle claims with no date or note · reviewed-status claims
//              with no hub page
//   CONSISTENCY card vs entry front matter · card vs the update log ·
//              category fit signals
//   PROSE      description length · marketing vocabulary · truncation ·
//              missing summaries
//
// Everything it reports is a SIGNAL, not a verdict. Each finding carries the
// evidence it was derived from so a human can disagree cheaply.

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const blogRoot = path.join(projectRoot, 'blog');
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const jsonOnly = process.argv.includes('--json');

// LOCAL date, not UTC. A `checked:` date in this repo means "the day a human
// read the page", recorded in that human's own calendar. toISOString() answers
// in UTC, so for a maintainer anywhere east of Greenwich the audit spent the
// first hours of every local day insisting their correct date was "in the
// future" — observed 2026-08-01 in UTC+8, where UTC still read 2026-07-31.
// A false error a maintainer learns to ignore costs more than it catches.
const TODAY =
  process.env.AUDIT_TODAY ??
  (() => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  })();
const STALE_DAYS = 180;

// Words that describe how good something is rather than what it does. The site
// verifies access and cost; it does not rank quality, so its own prose must not
// either. "best practices" is exempt when it is part of a product's title.
const MARKETING = [
  'best-in-class', 'best in class', 'cutting-edge', 'cutting edge', 'seamless',
  'powerful', 'revolutionary', 'game-changing', 'blazing', 'blazingly',
  'effortless', 'magical', 'world-class', 'state-of-the-art', 'unmatched',
  'industry-leading', 'industry leading', 'next-generation', 'supercharge',
  'unlock', 'delightful', 'beautifully', 'simply the', 'lightning-fast',
  'lightning fast', 'robust', 'comprehensive solution', 'leading', 'flagship',
  'easiest', 'famous', 'most generous', 'generous', 'huge', 'popular',
  'strong', 'great for', 'good place', 'better answers', 'industry-standard',
];

// Domains that are a company front door. A tile pointing here tells a learner
// nothing about which product it means.
const COMPANY_ROOT = /^https:\/\/(www\.)?[^/]+\/?$/;

const findings = [];
// Entries where a deeper official link (docs, pricing, repo) would help a
// reader more than the bare domain. Not faults — work.
const worklist = [];
function finding(severity, kind, subject, detail, evidence) {
  findings.push({severity, kind, subject, detail, evidence});
}

function frontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!match) return out;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.+)\s*$/);
    if (kv) out[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function daysBetween(a, b) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
}

// These two exact live routes are addressable product/application surfaces
// rather than decorative anchors. Dynamous is a hash-routed SPA (the
// equivalent clean path returns 404); AI Engineer's visible partner-events
// application links to this named section. Keep the exception URL-specific so
// a typo or arbitrary `#foo` on either reviewed ID still collapses to the root
// and is reported as a duplicate.
const ADDRESSABLE_FRAGMENT_URLS = new Map([
  [
    'dynamous-ai-native-engineering-workshop',
    'https://dynamous.ai/#/ai-native-engineering-org-replay',
  ],
  [
    'ai-engineer-2027-partner-event-organizers',
    'https://www.ai.engineer/#partner-events',
  ],
]);

function normalizeUrl(url, id) {
  try {
    const u = new URL(url);
    // Tracking parameters carry no meaning and defeat duplicate detection.
    for (const p of [...u.searchParams.keys()]) {
      if (/^(utm_|ref|referrer|source|fbclid|gclid|mc_)/i.test(p)) {
        u.searchParams.delete(p);
      }
    }
    if (u.href !== ADDRESSABLE_FRAGMENT_URLS.get(id)) u.hash = '';
    let s = u.toString();
    if (s.endsWith('/')) s = s.slice(0, -1);
    return s.toLowerCase().replace('://www.', '://');
  } catch {
    return url;
  }
}

// ------------------------------------------------------------------- inputs
const data = JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (/\.mdx?$/.test(e.name)) out.push(path.relative(base, p));
  }
  return out;
}

const docByPermalink = new Map();
for (const rel of walk(docsRoot)) {
  if (path.basename(rel).startsWith('index.')) continue;
  const fm = frontmatter(fs.readFileSync(path.join(docsRoot, rel), 'utf8'));
  const permalink = `/docs/${rel.replace(/\.mdx?$/, '').split(path.sep).join('/')}`;
  docByPermalink.set(permalink, {rel, fm});
}

// The update log is the site's own record of what changed. A card that
// contradicts it is the highest-value contradiction available.
const updates = [];
if (fs.existsSync(blogRoot)) {
  for (const f of fs.readdirSync(blogRoot)) {
    if (!/\.mdx?$/.test(f)) continue;
    updates.push({file: `blog/${f}`, text: fs.readFileSync(path.join(blogRoot, f), 'utf8')});
  }
}

// -------------------------------------------------------------------- items
const items = [];
let retired = 0;
for (const category of data.categories) {
  for (const sub of category.subcategories) {
    for (const raw of sub.items) {
      if (raw.status === 'retired') {
        retired += 1;
        continue;
      }
      items.push({...raw, category: category.key, subcategory: sub.key});
    }
  }
}

const byId = new Map();
const byUrl = new Map();
const byUrlId = new Map();
const byUrlHomepage = new Map();
const byName = new Map();
const sharesDomainById = new Map();

function sameHomepage(a, b) {
  if (!a || !b) return false;
  const strip = (url) => url.replace(/\/$/, '').toLowerCase();
  return strip(a) === strip(b);
}

function sharesDomainTargetIds(item) {
  const raw = item.sharesDomainWith;
  if (!raw) return [];
  const targets = Array.isArray(raw) ? raw : [raw];
  return targets.map((target) => {
    if (target.startsWith('map-only:')) return target.slice('map-only:'.length);
    if (target.startsWith('/docs/')) return target.split('/').pop();
    return target;
  });
}

// Entries that legitimately share a canonical URL with another entry, each with
// the reason. This list must stay SHORT and specific: the default answer to a
// duplicate URL is that a product got listed twice, and on 2026-07-31 that is
// exactly what "LlamaIndex docs" turned out to be — the same page as the
// LlamaIndex tool entry, since developers.llamaindex.ai/ redirects to LlamaParse
// and there is no separate framework-docs URL. That entry was removed rather
// than declared. Nothing goes here that can be fixed by fixing the data.
const DECLARED_SAME_URL = new Set([
  // A distinct build surface inside AI Studio (prompt-driven full-stack app
  // creation, export and deploy) that Google publishes no public deep link
  // for: aistudio.google.com/apps redirects to a Google sign-in. Checked
  // 2026-07-31. It is a different offering from the model playground the hub
  // page covers, so it is one product with no addressable URL of its own —
  // not the same product twice.
  'google-ai-studio-build',
]);

// Every name on the map, longest first. Used to stop a SHORT name claiming a
// sentence that is about a LONGER-named product: adding a tile called "GitHub"
// made `\bGitHub\b` match "GitHub Models retires July 30" in the update log and
// report that GitHub had shut down. Longest match wins, so the sentence is
// attributed to "GitHub Models" — the retired product — and not to its host.
const everyName = [...new Set(
  items
    .map((item) =>
      item.kind === 'hub'
        ? docByPermalink.get(item.permalink)?.fm.title ?? null
        : item.name,
    )
    .filter(Boolean),
)].sort((a, b) => b.length - a.length);

function namedByALongerEntry(sentence, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 1. A longer entry name that CONTAINS this one and also appears here. Cheap
  //    and exact, but only works while that product is still on the map.
  if (
    everyName.some(
      (other) =>
        other.length > name.length &&
        other.toLowerCase().includes(name.toLowerCase()) &&
        new RegExp(
          `\\b${other.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
          'i',
        ).test(sentence),
    )
  ) {
    return true;
  }
  // 2. The retired product is usually GONE from the map — that is what the
  //    update log is announcing — so rule 1 cannot see it. "GitHub Models"
  //    was deleted when it retired, leaving `\bGitHub\b` free to match the
  //    sentence about its retirement. So: if a Capitalised word follows the
  //    match, the sentence is naming a longer product than this entry, and
  //    this entry is not what closed.
  return new RegExp(`\\b${escaped}\\s+[A-Z][a-zA-Z0-9]`).test(sentence);
}

for (const item of items) {
  const where = `${item.category}/${item.subcategory}`;
  const isHub = item.kind === 'hub';
  const id = isHub ? item.permalink.split('/').pop() : item.id;
  const doc = isHub ? docByPermalink.get(item.permalink) : null;
  const name = isHub ? doc?.fm.title ?? id : item.name;
  const url = isHub ? doc?.fm.source : item.homepage;
  const summary = isHub ? doc?.fm.description : item.summary;
  const checked = isHub ? doc?.fm.last_checked : item.costEvidence?.checked;
  const cost = isHub ? doc?.fm.cost : item.cost;
  const lifecycle = isHub ? doc?.fm.access_status : item.lifecycle;

  // ---------------------------------------------------------- IDENTITY
  if (byId.has(id)) {
    finding('error', 'duplicate-id', id,
      `id appears twice`, `${where} and ${byId.get(id)}`);
  }
  byId.set(id, where);
  const domainShares = sharesDomainTargetIds(item);
  sharesDomainById.set(id, domainShares);

  if (url) {
    const canon = normalizeUrl(url, id);
    // Declaring EITHER side clears the pair. Which of two entries the audit
    // happens to reach second is an artefact of shelf order, and a declaration
    // that only works when written on the second one is a trap for whoever
    // adds the next pair.
    const earlier = byUrlId.get(canon);
    const declaredDistinct =
      earlier &&
      sameHomepage(url, byUrlHomepage.get(canon)) &&
      (domainShares.includes(earlier) ||
        (sharesDomainById.get(earlier) ?? []).includes(id));
    if (
      byUrl.has(canon) &&
      !DECLARED_SAME_URL.has(id) &&
      !DECLARED_SAME_URL.has(earlier) &&
      !declaredDistinct
    ) {
      finding('error', 'duplicate-url', id,
        `canonical URL is already used by another entry — same product listed twice?`,
        `${canon} · also ${byUrl.get(canon)}`);
    }
    byUrl.set(canon, `${id} (${where})`);
    byUrlId.set(canon, id);
    if (!byUrlHomepage.has(canon)) byUrlHomepage.set(canon, url);

    if (COMPANY_ROOT.test(url) && !isHub) {
      // Not a defect — for a single-product company the root IS the product
      // page, and spot-checking showed that is the usual case here. It is
      // recorded as an ENRICHMENT worklist instead of a finding, so the
      // findings list stays things-possibly-wrong and keeps its credibility.
      worklist.push({id, where, url, name: name ?? id});
    }
    if (/[?&](utm_|ref=|source=)/i.test(url)) {
      finding('error', 'tracking-params', id, `URL carries tracking parameters`, url);
    }
  } else {
    finding('error', 'no-url', id, `no official URL at all`, where);
  }

  if (name) {
    const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (byName.has(key) && byName.get(key) !== id) {
      finding('warn', 'name-collision', id,
        `normalised name matches another entry — two tiles a reader cannot tell apart`,
        `${name} · also ${byName.get(key)}`);
    }
    byName.set(key, id);
  }

  // A "product family vs instance" check lived here and was removed after
  // scoring 0 useful hits out of 42: it flagged poe, kimi, tabnine, meta-ai
  // and kilo, every one of which is the actual product name. Distinguishing
  // "Meta AI, the assistant" from "Meta AI, the org" needs judgement this
  // script does not have, so it makes no claim rather than a wrong one.

  if (!isHub && item.status === 'reviewed') {
    finding('error', 'unsupported-reviewed', id,
      `claims reviewed status but has no hub page — reviewed must mean a page exists`, where);
  }
  if (!checked) {
    finding('error', 'no-check-date', id, `no last-checked date`, where);
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checked)) {
      finding('error', 'bad-date', id, `check date is not YYYY-MM-DD`, checked);
    } else if (Date.parse(checked) > Date.parse(TODAY)) {
      finding('error', 'future-date', id, `check date is in the future`, `${checked} > ${TODAY}`);
    } else if (daysBetween(TODAY, checked) > STALE_DAYS) {
      finding('warn', 'stale-check', id,
        `last checked ${daysBetween(TODAY, checked)} days ago (threshold ${STALE_DAYS})`, checked);
    }
  }
  if (!cost) {
    finding('error', 'no-cost', id, `no cost value — absence must never read as free`, where);
  }
  if (lifecycle && lifecycle !== 'open' && !isHub) {
    if (!item.lifecycleDate && !item.lifecycleNote) {
      finding('error', 'lifecycle-no-evidence', id,
        `lifecycle '${lifecycle}' with neither a date nor a note`, where);
    }
  }

  // ------------------------------------------------------- CONSISTENCY
  if (isHub && !doc) {
    finding('error', 'dangling-hub-ref', id, `hub reference resolves to no docs file`, item.permalink);
  }
  if (isHub && doc && !doc.fm.source) {
    finding('warn', 'hub-no-source', id, `hub entry on the landscape has no source: URL`, doc.rel);
  }
  // Contradiction against the update log: the log says removed/retired/closed
  // while the map still lists it as an ordinary option.
  if (name) {
    for (const u of updates) {
      const near = u.text.match(new RegExp(`[^.]{0,180}\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[^.]{0,180}\\.`, 'i'));
      if (!near) continue;
      const sentence = near[0].replace(/\s+/g, ' ');
      // A sentence can name a closure elsewhere in the same breath as saying
      // this product is fine ("X is still free … Y shut down"). Require the
      // closure language AND the absence of a still-available statement.
      const saysClosed = /\b(retired|removed|shut down|shutting down|closed to new|discontinued|no longer available)\b/i.test(sentence);
      const saysOpen = /\b(still (free|available|open|works)|remains (free|available|open))\b/i.test(sentence);
      if (saysClosed && !saysOpen && !namedByALongerEntry(sentence, name)) {
        if (!lifecycle || lifecycle === 'open') {
          finding('error', 'contradicts-update-log', id,
            `the update log describes a closure but this tile carries no lifecycle status`,
            `${u.file}: “${sentence.trim().slice(0, 190)}”`);
        }
      }
    }
  }

  // -------------------------------------------------------------- PROSE
  if (!summary) {
    finding('error', 'no-summary', id, `no description`, where);
  } else {
    const words = summary.trim().split(/\s+/).length;
    if (words < 12) finding('warn', 'summary-short', id, `${words} words — too thin to say what it is and what it is for`, summary);
    // A summary can be long enough and still stop mid-thought, but the
    // terminal-word version of this check does not work and this is the second
    // time it has been tried. English sentences legitimately end on a stranded
    // preposition — "how open-source projects stay healthy and get paid for.",
    // "stake NMR only if you want to." — and a licence name ends on one too
    // ("published on Zenodo under CC BY."). Three false positives in eight
    // flags is the same ratio that got the first version deleted. What remains
    // is the half that is exact.
    if ((summary.match(/\(/g) ?? []).length !== (summary.match(/\)/g) ?? []).length) {
      finding('warn', 'summary-truncated', id, `unbalanced parenthesis — the sentence was cut`, summary);
    }
    if (words > 45) finding('warn', 'summary-long', id, `${words} words`, summary.slice(0, 90) + '…');
    // Only a MISSING terminator proves truncation. The first run flagged
    // "…and hosting built in." and "…whichever side you started on." because
    // it stripped the full stop first and then saw a function word; both are
    // complete sentences. A linter that cries wolf gets muted.
    const trimmed = summary.trim();
    if (!/[.!?…]$/.test(trimmed)) {
      finding('error', 'summary-unterminated', id,
        `description has no terminal punctuation — truncated?`, trimmed.slice(-60));
    }
    // The same rule, for the OTHER field a reader reads on the card. It was
    // missing, and on 2026-08-01 seven costNotes were found cut at exactly 200
    // characters, mid-word, by a `[:200]` in the script that wrote them — one
    // of them a shutdown warning severed at "the final shutdown date sepa".
    // Every checker here passed them, because none of them looked.
    const note = (item.costNote ?? '').trim();
    if (note && !/[.!?…]$/.test(note)) {
      finding('error', 'costnote-unterminated', id,
        `cost note has no terminal punctuation — truncated?`, note.slice(-60));
    }
    if (/…$|\.\.\.$/.test(summary.trim())) {
      finding('warn', 'summary-elided', id, `description ends in an ellipsis`, summary.slice(-60));
    }
    // "no powerful computer needed" is a constraint statement, not a boast.
    // Only flag a marketing word when it is NOT negated in front.
    const hits = MARKETING.filter((w) => {
      const re = new RegExp(`(\\b(no|not|without|never)\\s+(\\w+\\s+){0,2})?\\b${w}\\b`, 'i');
      const m = summary.match(re);
      if (!m) return false;
      if (m[1]) return false; // negated: describes a requirement
      if (w === 'best in class' && /best practices/i.test(summary)) return false;
      return true;
    });
    if (hits.length) {
      finding('warn', 'marketing-language', id,
        `marketing vocabulary: ${hits.join(', ')} — this site describes function, not merit`, summary.slice(0, 120));
    }
    // "open source" implying free hosted use, and "open weights" implying open-source AI.
    // Only ONE openness check survives, and only in the form it can prove.
    //
    // The first run had two: "mentions open source and free together" (20 hits)
    // and "open source" co-occurring with "model" (8 hits). Both were reading
    // co-occurrence as a claim. Every one of the 8 was wrong — cline, aider,
    // goose, opencode and openhands ARE open-source tools, and the word "model"
    // came from a separate bring-your-own-key clause. The vague check is gone
    // rather than tuned: a signal a human must dismiss 20 times teaches them to
    // dismiss the 21st, which is the one that mattered.
    //
    // What remains is checkable by adjacency: "open source" directly modifying
    // a model noun. Open weights are not open-source AI unless the training
    // code and data are open too, so that phrasing is a real overclaim.
    // The 0-2 word gap has to hold a MODIFIER, not a conjunction. Salvatore
    // Sanfilippo's blog is described as covering "systems programming, open
    // source and using LLMs to write software" — a list of three subjects,
    // which this read as the phrase "open source ... LLMs" and reported as an
    // openness overclaim. A gap containing and/or/with/using breaks the
    // modifier relationship, so it is not the claim this check is looking for.
    const openness = summary.match(
      /\bopen[- ]?(?:source|sourced)\s+((?:\w+\s+){0,2})(?:model|models|llm|llms|weights)\b/i,
    );
    const gapIsModifier =
      openness && !/\b(?:and|or|nor|but|plus|with|using|for|to|via)\b/i.test(openness[1]);
    if (gapIsModifier) {
      finding('warn', 'model-openness-overclaim', id,
        `calls a model "open source" — open weights are not open-source AI unless training code and data are open too`,
        summary.slice(0, 140));
    }
  }
}

// ------------------------------------------------------------------ output
const bySeverity = {error: 0, warn: 0, info: 0};
for (const f of findings) bySeverity[f.severity] += 1;
const byKind = {};
for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;

if (jsonOnly) {
  console.log(JSON.stringify({date: TODAY, total: items.length, retired, bySeverity, byKind, findings}, null, 2));
} else {
  const outDir = path.join(projectRoot, 'research', 'overnight');
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'inventory-audit.json'),
    JSON.stringify({date: TODAY, total: items.length, retired, bySeverity, byKind, findings}, null, 2) + '\n');
  const csv = ['severity,kind,subject,detail,evidence'];
  for (const f of findings) {
    csv.push([f.severity, f.kind, f.subject, f.detail, f.evidence]
      .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  }
  fs.writeFileSync(path.join(outDir, 'inventory-audit.csv'), csv.join('\n') + '\n');

  const wl = ['id,category,name,current_url,deeper_link_to_find'];
  for (const w of worklist.sort((a, b) => a.where.localeCompare(b.where) || a.id.localeCompare(b.id))) {
    wl.push([w.id, w.where, w.name, w.url, ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
  }
  fs.writeFileSync(path.join(outDir, 'link-enrichment-worklist.csv'), wl.join('\n') + '\n');

  console.log(`inventory audit — ${items.length} active landscape entries, ${retired} retired tombstone(s), ${findings.length} findings`);
  console.log(`  errors ${bySeverity.error} · warnings ${bySeverity.warn} · info ${bySeverity.info}`);
  for (const [kind, n] of Object.entries(byKind).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${kind}`);
  }
  console.log(`\n  ${worklist.length} entries on the link-enrichment worklist (not faults — work)`);
  console.log('\nwrote research/overnight/inventory-audit.{json,csv} + link-enrichment-worklist.csv');
  console.log('report only — nothing in docs/ or data/ was edited');
}
