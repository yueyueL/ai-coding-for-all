// A short status for a daily maintenance report, the same every time for the
// same inputs: first the tasks that cannot wait (passed and closing dates),
// then what the worklist holds (by area and kind, and what was kept out of
// it), the pull requests already open, the tasks set aside, and whether the
// live site serves main. It reads; it changes nothing.
//
// Everything that varies from run to run is an input: the day, the pending
// file, the set-aside file, the live build-info.json (fetched through
// `fetchImpl`) and the commit origin/main names (`mainSha`). So a test pins
// all of them, and two runs on one day with the same files print the same
// Markdown.

import {inert} from './change-requests/describe.mjs';
import {activeSetAside, isOpen, proposalsFrom} from './maintenance-memory.mjs';
// Code-point order, never the machine's locale: the same files give the same
// bytes everywhere.
import {compareText} from './relationship-health.mjs';

// Passed and closing dates: a reader acts on them within days.
export const TIME_SENSITIVE = Object.freeze(['deadline-passed', 'closing-soon', 'date-passed']);
const AREA_ORDER = ['verify', 'connect', 'discover'];
const FETCH_TIMEOUT_MS = 20000;

/** What the live build says it serves, against origin/main. Never empty:
 * any failure reads "could not read". */
export async function siteStatus(url, {fetchImpl, mainSha}) {
  let sha = null;
  let problem = null;
  try {
    const response = await fetchImpl(url, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow'});
    if (!response.ok) problem = `HTTP ${response.status}`;
    else {
      const info = JSON.parse(await response.text());
      if (typeof info?.sha === 'string' && /^[0-9a-f]{40}$/.test(info.sha)) sha = info.sha;
      else problem = 'it names no commit (sha)';
    }
  } catch (error) {
    problem = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timed out' : error instanceof SyntaxError ? 'it is not JSON' : String(error?.message ?? error);
  }
  const main = typeof mainSha === 'string' && /^[0-9a-f]{40}$/.test(mainSha) ? mainSha : null;
  if (!sha) return {url, sha: null, main, serving: null, text: `could not read ${url} (${problem})`};
  if (!main) return {url, sha, main: null, serving: null, text: `the live site serves ${sha.slice(0, 12)}; could not read origin/main to compare`};
  return sha === main
    ? {url, sha, main, serving: 'main', text: `the live site serves origin/main (${sha.slice(0, 12)})`}
    : {url, sha, main, serving: 'other', text: `the live site serves ${sha.slice(0, 12)}, not origin/main (${main.slice(0, 12)}, as last fetched): a deploy is pending or failed`};
}

/**
 * The report as data. `list` is a worklist result for area "all" (with the
 * pending and set-aside files already applied); `pending` and `setAside` are
 * the files' contents (or null when not given), with the names they were
 * read from.
 */
export async function buildReport({list, focusFile = null, pending = null, setAside = null, site = null, fetchImpl = null, mainSha = null}) {
  const areas = {};
  for (const task of list.tasks) {
    const area = (areas[task.area] ??= {total: 0, kinds: {}});
    area.total += 1;
    area.kinds[task.kind] = (area.kinds[task.kind] ?? 0) + 1;
  }
  const report = {
    today: list.today,
    worklist: {
      total: list.total,
      skipped: list.skipped,
      setAside: list.setAside?.length ?? 0,
      focus: list.tasks.filter((task) => task.focus).length,
      focusFile,
      areas: Object.fromEntries(Object.entries(areas)
        .sort(([a], [b]) => (AREA_ORDER.indexOf(a) - AREA_ORDER.indexOf(b)) || compareText(a, b))
        .map(([name, area]) => [name, {total: area.total, kinds: Object.fromEntries(Object.entries(area.kinds).sort(([a, x], [b, y]) => y - x || compareText(a, b)))}])),
    },
    timeSensitive: list.tasks.filter((task) => TIME_SENSITIVE.includes(task.kind))
      .map((task) => ({key: task.key, kind: task.kind, priority: task.priority, question: task.question})),
  };
  if (pending) {
    const proposals = proposalsFrom(pending.entries);
    const open = proposals.filter((entry) => isOpen(entry));
    report.proposals = {file: pending.file, open, closed: proposals.length - open.length};
  }
  if (setAside) {
    const matched = new Set((list.setAside ?? []).map((entry) => entry.key));
    report.setAside = {
      file: setAside.file,
      entries: [...activeSetAside(setAside.entries, list.today).values()]
        .map((entry) => ({...entry, inWorklist: matched.has(entry.key)}))
        .sort((a, b) => compareText(a.key, b.key)),
    };
  }
  if (site) report.site = await siteStatus(site, {fetchImpl, mainSha});
  return report;
}

const code = (text) => `\`${String(text).replace(/[`\r\n]/g, ' ')}\``;
const one = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const link = (url) => {
  try {
    return `<${new URL(url).href}>`;
  } catch {
    return code(url);
  }
};
const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** The report as Markdown. Text from a pull request body or a set-aside
 * note is made inert (no HTML, mention, link or closing keyword). */
export function renderReport(report) {
  const w = report.worklist;
  const lines = [`# Maintenance status, ${report.today}`, ''];
  // What was kept out, said only for a file that was given: with no pending
  // file, "0 already proposed" would claim a check that never ran.
  const kept = [];
  if (report.proposals) kept.push(`${w.skipped} already proposed in a pull request`);
  if (report.setAside) kept.push(`${w.setAside} set aside`);
  lines.push(`${plural(w.total, 'open task')}${kept.length ? `; ${kept.join('; ')}` : ''}.${w.focusFile ? ` ${w.focus} of the open tasks are in focus (${w.focusFile}).` : ''}`);
  // What cannot wait comes first.
  lines.push('', `## Time-sensitive (${report.timeSensitive.length})`, '');
  if (report.timeSensitive.length) for (const task of report.timeSensitive) lines.push(`- ${code(task.key)}: ${one(task.question)}`);
  else lines.push('None: no passed or closing date.');
  lines.push('', '## Open tasks by area and kind', '', '| Area | Kind | Open |', '| --- | --- | ---: |');
  for (const [area, entry] of Object.entries(w.areas)) {
    for (const [kind, count] of Object.entries(entry.kinds)) lines.push(`| ${area} | ${kind} | ${count} |`);
    lines.push(`| ${area} | **all** | **${entry.total}** |`);
  }
  if (report.proposals) {
    lines.push('', `## Open proposals (${report.proposals.open.length}, from ${code(report.proposals.file)})`, '');
    if (report.proposals.open.length) {
      for (const entry of report.proposals.open) {
        lines.push(`- #${entry.number ?? '?'} ${entry.url ? link(entry.url) : ''}: ${entry.tasks.length ? entry.tasks.map(code).join(', ') : 'no task named'}`);
      }
    } else {
      lines.push('None.');
    }
    if (report.proposals.closed) lines.push('', `${plural(report.proposals.closed, 'recently closed or merged pull request')} also ${report.proposals.closed === 1 ? 'keeps its tasks' : 'keep their tasks'} out of the worklist.`);
  }
  if (report.setAside) {
    lines.push('', `## Set aside (${report.setAside.entries.length}, from ${code(report.setAside.file)})`, '');
    if (report.setAside.entries.length) {
      for (const entry of report.setAside.entries) {
        lines.push(`- ${code(entry.key)}: ${entry.reason}, until ${entry.until}${entry.inWorklist ? '' : ' (no longer in the worklist)'}${entry.note ? `. ${one(entry.note)}` : ''}`);
      }
    } else {
      lines.push('None.');
    }
  }
  if (report.site) lines.push('', '## Live site', '', `- ${report.site.text}.`);
  return `${inert(lines.join('\n'))}\n`;
}
