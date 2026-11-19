import fs from 'node:fs';
import path from 'node:path';
import {loadModel} from '../find-landscape.mjs';

const DEPTHS = new Set(['catalogue', 'official-source', 'unresolved-source']);
const DECISIONS = new Set(['keep-directory', 'keep-highlight', 'updated', 'reclassified', 'retired', 'removed', 'needs-verification']);
const changed = new Set(['updated', 'reclassified', 'retired', 'removed']);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const openQuestions = (entry) => Array.isArray(entry.issues) && entry.issues.some(text);
const escaped = (value) => String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ');

/** Read-only accountability: no discovery score and no factual auto-fixes. */
export function reviewCoverage(root, date, {model = loadModel(root)} = {}) {
  const directory = path.join(root, 'maintenance', 'reviews', date);
  const baseline = JSON.parse(fs.readFileSync(path.join(directory, 'baseline.json'), 'utf8'));
  const current = new Map(model.rows.map((row) => [row.id, row]));
  const original = new Map(baseline.rows.map((row) => [row.id, row]));
  const errors = [];
  const recentSince = baseline.recentSince;
  if (typeof recentSince !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(recentSince) || recentSince > date) errors.push('baseline needs a recentSince date at or before the review');
  if (original.size !== baseline.rows.length) errors.push('baseline repeats an id');
  const entries = new Map();
  const shelfNotes = new Map();
  const requestFiles = new Set();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source/manifest.json'), 'utf8'));
  for (const pillar of manifest.categories) {
    const file = path.join(directory, `${pillar.key}.json`);
    if (!fs.existsSync(file)) continue;
    const ledger = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (ledger.date !== date || ledger.pillar !== pillar.key) errors.push(`${pillar.key}: wrong review date or pillar`);
    for (const request of ledger.requestFiles ?? []) requestFiles.add(request);
    for (const shelf of ledger.shelves ?? []) {
      const key = shelf.key.includes('/') ? shelf.key : `${pillar.key}/${shelf.key}`;
      if (text(shelf.review) && !/^(?:not yet screened|not yet reviewed|not reviewed)/i.test(shelf.review)) shelfNotes.set(key, shelf.review);
    }
    for (const entry of ledger.entries ?? []) {
      if (entries.has(entry.id)) {errors.push(`duplicate review: ${entry.id}`); continue;}
      if (!original.has(entry.id) && !current.has(entry.id)) errors.push(`unknown review id: ${entry.id}`);
      if (!DEPTHS.has(entry.depth) || !DECISIONS.has(entry.decision) || !text(entry.reason)) {
        errors.push(`${entry.id}: needs valid depth, decision and a concrete reason`); continue;
      }
      if (['official-source', 'unresolved-source'].includes(entry.depth) && (!Array.isArray(entry.sources) || !entry.sources.length || entry.sources.some((source) => {
        try {return !['http:', 'https:'].includes(new URL(source.url).protocol) || source.checked !== date;}
        catch {return true;}
      }))) {errors.push(`${entry.id}: source review needs dated official URLs`); continue;}
      if (entry.depth === 'unresolved-source' && (!Array.isArray(entry.issues) || !entry.issues.length || entry.issues.some((issue) => !text(issue)))) {
        errors.push(`${entry.id}: unresolved source review needs concrete open questions`); continue;
      }
      entries.set(entry.id, entry);
    }
  }
  for (const request of requestFiles) {
    if (!request.startsWith('maintenance/requests/') || !fs.existsSync(path.join(root, request))) errors.push(`missing applied request: ${request}`);
  }
  const target = new Set([...original.keys(), ...current.keys()]);
  const missing = [...target].filter((id) => !entries.has(id));
  const priority = [...target].filter((id) => {
    const before = original.get(id);
    const now = current.get(id);
    return before?.featured || before?.starts?.length || (recentSince && (before?.added ?? '') >= recentSince) || now?.item?.landmark || now?.starts?.length;
  });
  const priorityPending = priority.filter((id) => !entries.has(id) || entries.get(id).depth === 'catalogue');
  const priorityUnresolved = priority.filter((id) => entries.get(id)?.depth === 'unresolved-source');
  const shelves = manifest.categories.flatMap((pillar) => pillar.subcategories.map((file) => {
    const shelf = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source', file), 'utf8'));
    const key = `${pillar.key}/${shelf.key}`;
    const ids = new Set([...model.rows.filter((row) => row.placement === key).map((row) => row.id), ...baseline.rows.filter((row) => row.shelf === key && !current.has(row.id)).map((row) => row.id)]);
    const reviews = [...ids].flatMap((id) => entries.has(id) ? [entries.get(id)] : []);
    const decisions = Object.fromEntries([...DECISIONS].map((decision) => [decision, reviews.filter((entry) => entry.decision === decision).length]));
    const unresolved = reviews.filter((entry) => entry.depth === 'unresolved-source' || entry.decision === 'needs-verification' || openQuestions(entry));
    return {key, label: shelf.label, initial: baseline.rows.filter((row) => row.shelf === key).length, current: model.rows.filter((row) => row.placement === key).length,
      screened: reviews.length, verified: reviews.filter((entry) => entry.depth === 'official-source').length,
      changed: reviews.filter((entry) => changed.has(entry.decision)).length, unresolved, decisions, review: shelfNotes.get(key) ?? null};
  }));
  const missingShelves = shelves.filter((shelf) => !shelf.review).map((shelf) => shelf.key);
  return {date, recentSince, baselineCommit: baseline.commit, initial: original.size, current: current.size, target: target.size, screened: entries.size,
    verified: [...entries.values()].filter((entry) => entry.depth === 'official-source').length,
    unresolved: [...entries.values()].filter((entry) => entry.depth === 'unresolved-source' || entry.decision === 'needs-verification' || openQuestions(entry)),
    complete: !errors.length && !missing.length && !missingShelves.length,
    priority: {total: priority.length, pending: priorityPending, unresolved: priorityUnresolved, verified: priority.length - priorityPending.length - priorityUnresolved.length},
    errors, missing, missingShelves, shelves, requestFiles: [...requestFiles].sort()};
}

export function renderReviewCoverage(report) {
  const lines = [`# Landscape coverage — ${report.date}`, '', `Status: **${report.complete ? 'screening complete' : 'in progress'}**. ${report.screened}/${report.target} current/baseline records have individual decisions; ${report.verified} have deeper official-source reviews. ${report.unresolved.length} cases remain unresolved.`, '',
    'Screening reads the catalogue record and its role, access, relationships and prominence. It does not mean every provider page was checked again or every project was installed. Source review is counted separately. Unresolved cases are not certifications or evidence of closure.', '',
    `Priority source work (baseline/current Featured, suggested starts and additions since ${report.recentSince}): ${report.priority.verified}/${report.priority.total} source reviewed; ${report.priority.unresolved.length} explicitly unresolved; **${report.priority.pending.length} not yet deeply reviewed**. These are investigation priorities, not quality scores or a public ranking.`, '',
    `Baseline: \`${report.baselineCommit}\` (${report.initial} records). Current inventory: ${report.current}. Historical ledgers live in [maintenance/reviews](../maintenance/reviews/README.md).`, '',
    '| Category | Initial | Current | Screened | Source reviewed | Changed | Unresolved |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |'];
  for (const shelf of report.shelves) lines.push(`| ${escaped(shelf.key)} — ${escaped(shelf.label)} | ${shelf.initial} | ${shelf.current} | ${shelf.screened} | ${shelf.verified} | ${shelf.changed} | ${shelf.unresolved.length} |`);
  lines.push('', '## Category decisions', '');
  for (const shelf of report.shelves) {
    lines.push(`### ${shelf.label}`, '', shelf.review ?? '**Not yet reviewed.**', '', `Dispositions: ${Object.entries(shelf.decisions).filter(([, n]) => n).map(([key, n]) => `${key}: ${n}`).join('; ') || 'none yet'}.`, '');
  }
  lines.push('## Unresolved cases', '');
  for (const entry of report.unresolved) lines.push(`- \`${entry.id}\` (${entry.depth}): ${escaped(entry.reason)}${entry.issues?.length ? ` Questions: ${entry.issues.map(escaped).join('; ')}` : ''}`);
  if (!report.unresolved.length) lines.push('None recorded so far; unreviewed entries are not counted as resolved.');
  lines.push('', '## Applied requests', '');
  for (const file of report.requestFiles) lines.push(`- [${file.split('/').at(-1)}](../${file})`);
  lines.push('', '## Remaining coverage', '', `${report.missing.length} records and ${report.missingShelves.length} category reviews remain.`);
  if (report.missing.length) lines.push('', 'Use `--json` for the exact unscreened ids. The category table shows their distribution.');
  if (report.priority.pending.length) lines.push('', `Priority source backlog: ${report.priority.pending.map((id) => `\`${id}\``).join(', ')}.`);
  if (report.errors.length) lines.push('', 'Coverage errors:', '', ...report.errors.map((error) => `- ${escaped(error)}`));
  lines.push('', 'Regenerate: `npm run hub -- review-coverage ' + report.date + ' --write`. Gate: add `--check`.', '');
  return lines.join('\n');
}
