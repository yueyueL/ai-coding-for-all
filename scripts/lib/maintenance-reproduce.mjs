// Is this pull request exactly what its change request produces?
//
// `hub reproduce` rebuilds the change from the request alone, on the commit it
// was proposed against and with THAT commit's own tool, and compares the
// result with the pull request's head, tree for tree. A hand edit beside the
// request, a generated file out of step, a file the request never touches:
// each makes the trees differ. Proven by hand on 2026-11-22, then written
// down here:
//
//   1. a temporary detached git worktree at <base> (removed afterwards,
//      whatever happens), with the current checkout's node_modules linked in;
//   2. the request copied to maintenance/requests/<id>.json there;
//   3. <base>'s own `node scripts/hub.mjs apply <request> [--fetch] --today
//      <day> --receipt <file>` (the day defaults to the request id's date);
//   4. data/, docs/, src/data/, the request and every file the receipt says
//      apply wrote are staged, and `git write-tree` is compared with
//      <head>^{tree}.
//
// The current checkout is never written. Nothing from <head> runs: its tree
// is only compared, and the request is read by <base>'s tool, which treats
// every request as untrusted.
//
// Even a reproduced change can need a person's eye, so the receipt is read
// for what review must not miss: every flag (a price, a new record, an
// identity change…), every quote the checker did not confirm, and every
// changed field that holds an address a reader follows. Exit 0 only when the
// change reproduced and none of those is present.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {childEnv, ISO_DATE, REQUEST_ID} from './change-requests/core.mjs';
import {FLAG_WORDS} from './change-requests/describe.mjs';
import {quotesOf} from './change-requests/evidence.mjs';

// What `apply` writes and its generators regenerate, always staged; the
// receipt adds anything else it wrote (a logo, a fixture).
export const STAGED_DIRECTORIES = Object.freeze(['data', 'docs', 'src/data']);
// A field that holds an address a reader follows: its name says url,
// homepage or links, or it is a hub page's source (its homepage) or a
// `*_source` (the page a fact cites). A date stamp beside one
// (linksChecked, costEvidence.checked) is not an address.
const ADDRESS_FIELD = /url|homepage|links|source$/i;
const DATE_STAMP = /checked$/i;
const APPLY_TIMEOUT_MS = 20 * 60 * 1000;

const git = (cwd, args) => spawnSync('git', args, {cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: childEnv()});

/** What review must not miss in an applied change, from its receipt. */
export function attentionItems(receipt, request) {
  const items = [];
  for (const flag of Array.isArray(receipt?.flags) ? receipt.flags : []) {
    items.push({kind: 'flag', flag, text: `${flag}: ${FLAG_WORDS[flag] ?? 'flagged by the change interface'}`});
  }
  // Without --fetch nothing compared a quote with its page.
  const quotes = Array.isArray(receipt?.quotes)
    ? receipt.quotes
    : quotesOf(Array.isArray(request?.operations) ? request : {operations: []}).map((pair) => ({...pair, status: 'not checked'}));
  for (const quote of quotes) {
    if (quote?.status === 'confirmed') continue;
    items.push({kind: 'quote', status: String(quote?.status), url: quote?.url ?? null, quote: quote?.quote ?? null,
      text: `quote ${quote?.status}${quote?.http ? ` (${quote.http})` : ''}: ${quote?.url} — ${JSON.stringify(String(quote?.quote ?? '')).slice(0, 200)}`});
  }
  for (const outcome of Array.isArray(receipt?.outcomes) ? receipt.outcomes : []) {
    for (const change of Array.isArray(outcome?.changes) ? outcome.changes : []) {
      const field = String(change?.field ?? '');
      if (!ADDRESS_FIELD.test(field) || DATE_STAMP.test(field)) continue;
      const show = (value) => (value === undefined ? '(none)' : JSON.stringify(value));
      items.push({kind: 'address', file: change.file, target: change.target ?? null, field, from: change.from ?? null, to: change.to ?? null,
        text: `address changed: ${change.file} · ${change.target ?? ''} · ${field}: ${show(change.from)} → ${show(change.to)}`.slice(0, 400)});
    }
  }
  if (receipt?.status === 'noop') items.push({kind: 'noop', text: 'apply found nothing to do on the base commit: the request was already applied there'});
  return items;
}

/** The full name of the commit or tree `name` resolves to in `root`, or null. */
function resolve(root, name, type) {
  if (typeof name !== 'string' || name === '' || name.startsWith('-')) return null;
  const result = git(root, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${name}^{${type}}`]);
  return result.status === 0 ? result.stdout.trim() : null;
}

function readReceipt(file) {
  try {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  } catch {
    return null;
  }
}

/**
 * Rebuild `requestFile` on `base` and compare it with `head`. Returns
 * {usage} for a usage error; otherwise {verdict, reproduced, attention, exit,
 * …}. The worktree is removed before this returns, whatever happened.
 */
export function reproduce({root, requestFile, base, head, fetch = false, today = null, log = () => {}}) {
  if (today !== null && !ISO_DATE.test(today)) return {usage: '--today must be YYYY-MM-DD'};
  const baseSha = resolve(root, base, 'commit');
  if (!baseSha) return {usage: `--base ${base} is not a commit here (fetch it first)`};
  const headSha = resolve(root, head, 'commit');
  if (!headSha) return {usage: `--head ${head} is not a commit here (fetch it first)`};
  let raw;
  let request;
  try {
    raw = fs.readFileSync(path.resolve(requestFile));
    request = JSON.parse(raw.toString('utf8'));
  } catch (error) {
    return {usage: `cannot read ${requestFile}: ${error.message}`};
  }
  const modules = path.join(root, 'node_modules');
  if (!fs.existsSync(modules)) return {usage: 'this checkout has no node_modules: run npm ci first'};

  const result = {base: baseSha, head: headSha, id: null, today: null, fetch, attention: []};
  const finish = (value) => {
    Object.assign(result, value);
    result.verdict = result.reproduced ? 'REPRODUCED' : 'DIFFERENT';
    result.exit = result.reproduced && result.attention.length === 0 ? 0 : 1;
    return result;
  };
  const id = request?.id;
  // The id names a file in the worktree: a request id, never a path.
  if (typeof id !== 'string' || !REQUEST_ID.test(id) || id.length > 80) {
    return finish({reproduced: false, reason: 'the request has no valid id (lower-case kebab-case, at most 80 characters), so it names no maintenance/requests/<id>.json'});
  }
  const day = today ?? (ISO_DATE.test(id.slice(0, 10)) ? id.slice(0, 10) : null);
  if (!day) return {usage: `the request id '${id}' does not start with a date: pass --today YYYY-MM-DD`};
  Object.assign(result, {id, today: day});

  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hub-reproduce-')));
  const tree = path.join(scratch, 'tree');
  const receiptFile = path.join(scratch, 'receipt.json');
  // With a listener, Ctrl-C no longer ends this process mid-step: the
  // running git or apply stops, its step fails, and `finally` removes the
  // worktree.
  const onSignal = () => {};
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  try {
    log(`worktree at ${baseSha.slice(0, 12)}`);
    const added = git(root, ['worktree', 'add', '--detach', '--quiet', tree, baseSha]);
    if (added.status !== 0) return finish({reproduced: false, reason: `git worktree add failed: ${added.stderr.trim() || `exit ${added.status ?? added.signal}`}`});
    fs.symlinkSync(modules, path.join(tree, 'node_modules'), 'dir');
    const requestRel = `maintenance/requests/${id}.json`;
    fs.mkdirSync(path.join(tree, 'maintenance', 'requests'), {recursive: true});
    fs.writeFileSync(path.join(tree, requestRel), raw);
    log(`apply ${requestRel}${fetch ? ' --fetch' : ''} --today ${day}`);
    const applied = spawnSync(process.execPath, ['scripts/hub.mjs', 'apply', requestRel, ...(fetch ? ['--fetch'] : []), '--today', day, '--receipt', receiptFile], {cwd: tree, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: APPLY_TIMEOUT_MS, env: childEnv()});
    const output = `${applied.stdout ?? ''}${applied.stderr ?? ''}`.trim();
    const receipt = readReceipt(receiptFile);
    result.apply = {exit: applied.status, status: receipt?.status ?? (applied.status === 0 ? 'applied' : 'refused'), files: Array.isArray(receipt?.files) ? receipt.files : [], output: output.split('\n').slice(-30).join('\n')};
    result.flags = receipt?.flags ?? [];
    result.warnings = receipt?.warnings ?? [];
    if (receipt) result.attention = attentionItems(receipt, request);
    if (applied.status !== 0) {
      const why = applied.error ? `could not run (${applied.error.message})` : applied.signal ? `was stopped by ${applied.signal}` : `exited ${applied.status} (${result.apply.status})`;
      return finish({reproduced: false, reason: `apply ${why} on the base commit, so nothing was rebuilt`});
    }
    // Every file the receipt names, beside the directories: a change may
    // write elsewhere (a logo, a test fixture). A path that is gone is
    // staged only if the base tracked it (its deletion).
    const written = result.apply.files.filter((rel) => typeof rel === 'string' && rel !== '' && !rel.startsWith('/') && !rel.split('/').includes('..'));
    const tracked = new Set(written.length ? git(tree, ['--literal-pathspecs', 'ls-files', '-z', '--', ...written]).stdout.split('\0').filter(Boolean) : []);
    const paths = [...new Set([
      ...STAGED_DIRECTORIES.filter((rel) => fs.existsSync(path.join(tree, rel))),
      requestRel,
      ...written.filter((rel) => fs.existsSync(path.join(tree, rel)) || tracked.has(rel)),
    ])];
    const staged = git(tree, ['--literal-pathspecs', 'add', '--', ...paths]);
    if (staged.status !== 0) return finish({reproduced: false, reason: `git add failed: ${staged.stderr.trim()}`});
    const built = git(tree, ['write-tree']).stdout.trim();
    const headTree = resolve(root, headSha, 'tree');
    Object.assign(result, {tree: built, headTree});
    if (built !== '' && built === headTree) return finish({reproduced: true});
    result.stat = git(tree, ['diff', '--cached', '--stat=160', headSha]).stdout.trimEnd();
    result.differences = git(tree, ['diff', '--cached', '--name-status', '--no-renames', headSha]).stdout.trim().split('\n').filter(Boolean);
    return finish({reproduced: false, reason: `the rebuilt tree ${built.slice(0, 12)} is not the head's tree ${String(headTree).slice(0, 12)}`});
  } finally {
    const removed = git(root, ['worktree', 'remove', '--force', '--force', tree]);
    if (removed.status !== 0 && fs.existsSync(tree)) {
      result.cleanup = [`git worktree remove failed (${removed.stderr.trim()}); remove ${tree} and its git worktree entry by hand`];
    }
    fs.rmSync(scratch, {recursive: true, force: true});
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
}

export function renderReproduce(result) {
  const short = (sha) => String(sha ?? '').slice(0, 12);
  const lines = [`${result.verdict}: ${result.id ?? '(no id)'} rebuilt on ${short(result.base)} and compared with ${short(result.head)}${result.today ? ` (as of ${result.today}; quotes ${result.fetch ? 'fetched' : 'not fetched'})` : ''}`];
  if (result.reason) lines.push(`  ${result.reason}`);
  if (result.apply) {
    lines.push(`  apply: exit ${result.apply.exit ?? 'none'} (${result.apply.status})${result.apply.files.length ? `, wrote ${result.apply.files.join(', ')}` : ''}`);
    if (result.apply.exit !== 0) lines.push(...result.apply.output.split('\n').map((line) => `    ${line}`));
  }
  if (result.stat) lines.push('  git diff --cached --stat <head> (head → rebuilt):', ...result.stat.split('\n').map((line) => `    ${line}`));
  if (result.attention.length) {
    lines.push(`  review attention (${result.attention.length}):`);
    for (const item of result.attention) lines.push(`    - ${item.text}`);
  } else if (result.reproduced) {
    lines.push('  review attention: none (no flag, every quote confirmed, no address changed)');
  }
  for (const warning of result.warnings ?? []) lines.push(`  note: ${warning}`);
  for (const line of result.cleanup ?? []) lines.push(`  WARNING: ${line}`);
  lines.push(result.exit === 0
    ? '  exit 0: reproduced, and nothing needs review attention'
    : `  exit 1: ${result.reproduced ? 'reproduced, but a person must look at the items above' : 'not reproduced'}`);
  return lines.join('\n');
}
