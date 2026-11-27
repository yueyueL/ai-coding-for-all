// What an unattended run remembers between days, so a task that is already
// proposed, was just turned down, or could not be settled does not come back
// the next morning and get done twice. Two kinds of memory, both plain files:
//
//   pending    the pull requests of THIS repository that answer tasks: every
//              open one, plus any opened in the last N days whatever its state
//              (a closed one was turned down; a merged one may not be on the
//              runner's checkout yet). `hub pending` asks `gh` and writes the
//              JSON the --pending option has always read; describe() puts each
//              request's task keys in its pull request body
//              (pendingFromBodies reads them back).
//   set-aside  tasks a run looked at and could not settle (a blocked page, no
//              clear answer, the tool refused): kept out of `worklist` and
//              `brief --set-aside <file>` for a few days, then asked again.
//              Local and git-ignored by default; it never reaches a pull
//              request.
//
// Nothing here decides what is true or changes the catalogue. Both files are
// read as data: a fork's pull request never counts (anyone can open one), and
// a set-aside entry that is dated in the future or longer than the limit
// hides nothing.

import fs from 'node:fs';
import path from 'node:path';
import {addDays, pendingFromBodies} from './change-requests/core.mjs';
import {compareText} from './relationship-health.mjs';

// ---------------------------------------------------------------------------
// Pending pull requests
// ---------------------------------------------------------------------------

// The fields --pending reads (number, url, body, isCrossRepository), the one
// the old `gh pr list` command line saved (headRefName), and two a report
// needs (state, createdAt).
export const PENDING_FIELDS = Object.freeze(['number', 'url', 'body', 'headRefName', 'isCrossRepository', 'state', 'createdAt']);
export const PENDING_DEFAULT_DAYS = 30;
export const PENDING_MAX_DAYS = 365;
const PENDING_LIMIT = '300';

export class MemoryError extends Error {}

/**
 * The pull requests a run must not repeat, from `gh` (a function taking the
 * argument list and returning {status, stdout, stderr, error}, like
 * spawnSync; tests pass a stub). Throws MemoryError when gh is missing,
 * fails, or answers something that is not a list of pull requests: an empty
 * file written after a failure would make every task look new.
 */
export function collectPending({gh, days = PENDING_DEFAULT_DAYS, today}) {
  const since = addDays(today, -days);
  const json = PENDING_FIELDS.join(',');
  const ask = (args) => {
    const result = gh(args);
    if (result?.error) {
      throw new MemoryError(result.error.code === 'ENOENT'
        ? 'gh (the GitHub CLI) is not installed or not on PATH: install it, run gh auth login, and try again'
        : `gh could not start: ${result.error.message}`);
    }
    if (result?.status !== 0) {
      const said = String(result?.stderr ?? '').trim().split('\n').slice(-5).join('\n') || 'no message';
      throw new MemoryError(`gh ${args.slice(0, 2).join(' ')} failed (exit ${result?.status ?? 'unknown'}): ${said}`);
    }
    let list;
    try {
      list = JSON.parse(result.stdout);
    } catch {
      throw new MemoryError(`gh ${args.slice(0, 2).join(' ')} did not answer JSON`);
    }
    if (!Array.isArray(list) || list.some((entry) => !entry || typeof entry !== 'object' || !Number.isInteger(entry.number))) {
      throw new MemoryError(`gh ${args.slice(0, 2).join(' ')} did not answer a list of pull requests`);
    }
    return list;
  };
  const open = ask(['pr', 'list', '--state', 'open', '--limit', PENDING_LIMIT, '--json', json]);
  const recent = ask(['pr', 'list', '--state', 'all', '--search', `created:>=${since}`, '--limit', PENDING_LIMIT, '--json', json]);
  const byNumber = new Map();
  const forks = new Set();
  for (const entry of [...open, ...recent]) {
    // A fork's pull request is anyone's: its body never decides what is
    // skipped. One that does not say where it comes from counts as a fork.
    if (entry.isCrossRepository !== false) {
      forks.add(entry.number);
      continue;
    }
    if (byNumber.has(entry.number)) continue;
    byNumber.set(entry.number, Object.fromEntries(PENDING_FIELDS.filter((key) => key in entry).map((key) => [key, entry[key]])));
  }
  const entries = [...byNumber.values()].sort((a, b) => a.number - b.number);
  return {since, entries, forks: forks.size};
}

/** Whether a pending entry is an open pull request. An entry with no state
 * came from the older command line, which listed open pull requests only. */
export const isOpen = (entry) => entry.state === undefined || entry.state === 'OPEN';

/** One line per pull request, with the task keys its body names (the same
 * rule --pending applies: the LAST hub-change-request marker). */
export function proposalsFrom(entries) {
  return entries
    .filter((entry) => entry && typeof entry === 'object' && entry.isCrossRepository !== true)
    .map((entry) => ({
      number: Number.isInteger(entry.number) ? entry.number : null,
      url: typeof entry.url === 'string' ? entry.url : null,
      state: typeof entry.state === 'string' ? entry.state : 'OPEN',
      tasks: [...pendingFromBodies([{where: '', body: entry.body}]).tasks.keys()].sort(),
    }))
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
}

// ---------------------------------------------------------------------------
// Tasks set aside
// ---------------------------------------------------------------------------

export const DEFAULT_SET_ASIDE_FILE = 'maintenance/.set-aside.json';
export const SET_ASIDE_REASONS = Object.freeze(['page-blocked', 'no-clear-answer', 'tool-refused', 'left-for-a-person', 'unexpected-change', 'other']);
export const SET_ASIDE_DEFAULT_DAYS = 14;
// One re-verification cycle (STALE_DAYS): whatever the reason, every task
// is asked again at least that often.
export const SET_ASIDE_MAX_DAYS = 90;
const NOTE_MAX = 300;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The set-aside file: {version, entries}. A file that does not exist yet is
 * empty; one that is not this shape is an error, never silently empty. */
export function readSetAside(file) {
  if (!fs.existsSync(file)) return {version: 1, entries: []};
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new MemoryError(`cannot read the set-aside file ${file}: ${error.message}`);
  }
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.entries)) {
    throw new MemoryError(`${file} is not a set-aside file ({"version": 1, "entries": [...]})`);
  }
  return doc;
}

export function writeSetAside(file, doc) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const temporary = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, `${JSON.stringify(doc, null, 2)}\n`);
  fs.renameSync(temporary, file);
}

/** The last day an entry keeps its task out, or null for an entry that hides
 * nothing (malformed, longer than the limit). */
export function setAsideUntil(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.key !== 'string' || !SET_ASIDE_REASONS.includes(entry.reason)) return null;
  if (typeof entry.on !== 'string' || !ISO.test(entry.on) || !Number.isInteger(entry.days) || entry.days < 1 || entry.days > SET_ASIDE_MAX_DAYS) return null;
  return addDays(entry.on, entry.days - 1);
}

/** Entries that keep their task out today: set aside on or before today (a
 * date in the future is a wrong clock or a hand edit, and hides nothing) and
 * not yet past their last day. Key -> entry, with `until`. */
export function activeSetAside(entries, today) {
  const active = new Map();
  for (const entry of entries ?? []) {
    const until = setAsideUntil(entry);
    if (!until || entry.on > today || until < today) continue;
    active.set(entry.key, {key: entry.key, reason: entry.reason, on: entry.on, until, ...(entry.note ? {note: String(entry.note)} : {})});
  }
  return active;
}

/** What is wrong with a task key, or null. `kinds` is the worklist's list of
 * task kinds (TASK_KINDS), so a typo is refused instead of hiding nothing. */
export function taskKeyProblem(key, kinds) {
  const match = /^([a-z-]+):(\S+)$/.exec(String(key ?? ''));
  if (!match) return `'${key}' is not a task key (<kind>:<id>, as npm run hub -- worklist prints it)`;
  if (!kinds.includes(match[1])) return `'${match[1]}' is not a task kind (${kinds.join(', ')})`;
  return null;
}

/** The file with `key` set aside from `today` for `days`; any earlier entry
 * for the key is replaced, and entries already over are dropped. */
export function addSetAside(doc, {key, reason, note = null, days = SET_ASIDE_DEFAULT_DAYS, today}) {
  if (!SET_ASIDE_REASONS.includes(reason)) throw new MemoryError(`--reason must be one of ${SET_ASIDE_REASONS.join(', ')}`);
  if (!Number.isInteger(days) || days < 1 || days > SET_ASIDE_MAX_DAYS) throw new MemoryError(`--days must be a whole number from 1 to ${SET_ASIDE_MAX_DAYS}`);
  const text = note === null ? null : String(note).replace(/\s+/g, ' ').trim();
  if (text !== null && text.length > NOTE_MAX) throw new MemoryError(`--note must be at most ${NOTE_MAX} characters: one sentence for the next run and the report`);
  const entry = {key, reason, on: today, days, ...(text ? {note: text} : {})};
  const kept = doc.entries.filter((other) => other?.key !== key && (setAsideUntil(other) ?? '') >= today);
  return {version: 1, entries: [...kept, entry].sort((a, b) => compareText(a.key, b.key))};
}

export function clearSetAside(doc, key) {
  const entries = doc.entries.filter((entry) => entry?.key !== key);
  return {doc: {version: 1, entries}, removed: doc.entries.length - entries.length};
}
