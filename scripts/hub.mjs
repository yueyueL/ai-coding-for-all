#!/usr/bin/env node

// The maintenance front door: one command for every content job, the same
// for a person and for any AI agent (whatever runs it, whenever it runs).
//
//   npm run hub -- help
//   npm run hub -- model                          the content model: records, relationships, where ids are named
//   npm run hub -- worklist [--area verify|connect|discover] [--kind K] [--json] [--limit N] [--set-aside F]
//                                                 what is worth doing next, most urgent first. Priority 1 (passed
//                                                 and closing dates, dead links) keeps its date order; within
//                                                 priorities 2-4 a focus task (maintenance/focus.json: the shelves
//                                                 central to AI-assisted development, and Learning rows on coding
//                                                 with AI) comes first, and stale evidence on a focus shelf is
//                                                 priority 2. --json marks each task "focus" and lists the tasks
//                                                 --set-aside kept out under "setAside", apart from "skipped" (--pending)
//   npm run hub -- brief [<task key>] [--area A] [--next N] [--json] [--set-aside F]
//                                                 everything one task needs, for whoever picks it up
//   npm run hub -- find <id | name | URL>         who is this, and what points at it
//   npm run hub -- duplicates --name "…" --url …  is this already here? PRESENT / POSSIBLE / NOT_FOUND
//   npm run hub -- fields [<pillar>/<shelf>]      the shelves, and what a row on one needs
//   npm run hub -- new <operation> [--id …] [--shelf … [--overview | --label | --group]] [--explore-section securityRows] [--actor agent]
//                                                 a change-request skeleton to fill in (--actor agent for an unattended run)
//   npm run hub -- plan <request.json> [--fetch]  what it would change; writes nothing
//   npm run hub -- apply <request.json> [--fetch] [--check] [--receipt out.json]
//                                                 write, regenerate, validate — or roll back; the receipt's
//                                                 `body` is the pull request body
//   npm run hub -- describe <request.json> [--fetch]  the pull request body, before apply (after apply,
//                                                 use the receipt's `body`: the request is then already applied)
//   npm run hub -- review-coverage <date> [--write] [--check]  coverage and unresolved review cases
//   ---- daily runs: any agent or person, any scheduler, no duplicated work ----
//   npm run hub -- pending [--days N] [--out F]   the pull requests a run must not repeat, via gh: every open one from
//                                                 this repository, plus any opened in the last N days (default 30,
//                                                 at most 365) whatever its state; forks left out, one entry per
//                                                 pull request ({number, url, body, headRefName, isCrossRepository,
//                                                 state, createdAt}). Prints the JSON, or writes it to F for
//                                                 --pending F. If gh is missing or fails: exit 1, nothing written
//   npm run hub -- set-aside <task key> --reason page-blocked|no-clear-answer|tool-refused|left-for-a-person|unexpected-change|other
//                    [--note "one sentence"] [--days N] [--file F]
//                                                 a task this run could not settle: worklist, brief and report
//                                                 --set-aside F leave it out for N days (default 14, at most 90),
//                                                 then ask it again. Setting a key aside again replaces its entry
//   npm run hub -- set-aside --list [--json] [--file F]    every entry: active until when, or over
//   npm run hub -- set-aside --clear <task key> [--file F] bring a task back now (exit 1 if it had no entry)
//                                                 F defaults to maintenance/.set-aside.json, which git ignores; an
//                                                 entry dated in the future hides nothing
//   npm run hub -- report [--pending F] [--set-aside F] [--site <URL of build-info.json>] [--json]
//                                                 a short Markdown status for a daily report, the same for the same
//                                                 files and day: open tasks by area and kind (and how many each
//                                                 file kept out), the time-sensitive tasks (deadline-passed,
//                                                 closing-soon, date-passed), open proposals with their task keys,
//                                                 the tasks set aside, and whether the live build's sha is
//                                                 git rev-parse origin/main ("could not read" when it cannot tell)
//   npm run hub -- reproduce <request.json> --base <commit> --head <commit> [--fetch] [--today YYYY-MM-DD] [--json]
//                                                 is a pull request exactly what its request produces? Rebuilds the
//                                                 change on <base> with <base>'s own tool (a temporary worktree,
//                                                 removed afterwards; apply --today defaults to the request id's
//                                                 date) and compares the tree with <head>'s: REPRODUCED or
//                                                 DIFFERENT (with git diff --stat), plus every flag, every quote
//                                                 not confirmed (all of them without --fetch) and every changed
//                                                 url, homepage, links or source field. Exit 0 only when
//                                                 reproduced with none of those; 1 otherwise; 2 a usage error
//   Also: --pending F (worklist, brief, report, duplicates, plan, apply) skips what a pull request from this
//   repository already proposes: npm run hub -- pending --out F writes it (a file saved by hand with gh pr list
//   --state open --limit 300 --json number,url,body,headRefName,isCrossRepository works too; an entry from a
//   fork is ignored: anyone can open one);
//   --today YYYY-MM-DD (worklist, brief, report, pending, set-aside, plan, describe, apply) judges as of that day,
//   e.g. a historical example.
//
// A change request is JSON (maintenance/change-request.schema.json; examples
// in maintenance/examples/; operations add, update, fact, lifecycle, connect,
// disconnect, verify, watch, rename, move, merge, remove — on rows, and on
// people and organizations). maintenance/README.md is the guide. This file
// only parses arguments and prints; the rules live in
// scripts/lib/change-requests/, the worklist in scripts/lib/maintenance-worklist.mjs,
// and the daily-run commands in scripts/lib/maintenance-{memory,report,reproduce}.mjs.
//
// EXIT CODES: 0 done (or nothing to do); 1 refused or rolled back — nothing
// was written (reproduce: not reproduced, or something needs review
// attention; pending: gh is missing or failed); 2 a usage error.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  apply,
  attentionLines,
  childEnv,
  confirmQuotes,
  describe,
  identityFindings,
  identityVerdict,
  localToday,
  OPERATIONS,
  openWorkspace,
  pendingFromBodies,
  plan,
  withQuoteResults,
} from './lib/change-requests/index.mjs';
import {FOCUS_FILE, TASK_KINDS, shelfFields, skeleton, worklist} from './lib/maintenance-worklist.mjs';
import {briefFor, renderBrief} from './lib/maintenance-brief.mjs';
import {contentModel, renderContentModel} from './lib/content-model.mjs';
import {reviewCoverage, renderReviewCoverage} from './lib/review-coverage.mjs';
import {
  DEFAULT_SET_ASIDE_FILE,
  MemoryError,
  PENDING_DEFAULT_DAYS,
  PENDING_MAX_DAYS,
  SET_ASIDE_DEFAULT_DAYS,
  SET_ASIDE_MAX_DAYS,
  SET_ASIDE_REASONS,
  activeSetAside,
  addSetAside,
  clearSetAside,
  collectPending,
  isOpen,
  readSetAside,
  setAsideUntil,
  taskKeyProblem,
  writeSetAside,
} from './lib/maintenance-memory.mjs';
import {buildReport, renderReport} from './lib/maintenance-report.mjs';
import {renderReproduce, reproduce} from './lib/maintenance-reproduce.mjs';

// Large JSON goes to a pipe (`worklist --json | jq`); process.exit() would cut
// it at the pipe buffer, so commands set the exit code and return.
const exit = (code) => {
  process.exitCode = code;
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The help is this file's opening comment, from its first line to the first
// empty comment line after the command list. A fixed line range used to cut
// it short: `help` stopped at `plan` and never showed apply, describe or
// review-coverage, the commands an agent needs to finish a change.
function helpText() {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  const commands = lines.findIndex((line) => line.startsWith('//   npm run hub'));
  const end = lines.findIndex((line, index) => index > commands && line.trim() === '//');
  return lines.slice(2, end === -1 ? undefined : end).map((line) => line.replace(/^\/\/ ?/, '')).join('\n');
}

function usage(message) {
  if (message) console.error(`hub: ${message}\n`);
  console.error(helpText());
  process.exit(2);
}

function option(args, name, fallback = null) {
  const at = args.indexOf(name);
  if (at === -1) return fallback;
  const value = args[at + 1];
  if (value === undefined || value.startsWith('--')) usage(`${name} needs a value`);
  return value;
}

function readRequest(file) {
  if (!file) usage('name the change-request file');
  try {
    return JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  } catch (error) {
    console.error(`hub: cannot read ${file}: ${error.message}`);
    process.exit(1);
  }
}

/** scripts/hubmatch.py as a function; null when Python is not available. */
function hubmatch() {
  const probe = spawnSync('python3', ['--version'], {encoding: 'utf8', env: childEnv()});
  if (probe.status !== 0) {
    // Said out loud: without it the duplicate check searches fewer planes and
    // can answer NOT_FOUND for a record hubmatch would have found.
    console.error('hub: warning: python3 is not available, so scripts/hubmatch.py did not run; the duplicate check is partial. Install Python 3 and run it again before adding anything.');
    return null;
  }
  return (query) => {
    const result = spawnSync('python3', [path.join(root, 'scripts', 'hubmatch.py'), '--json', JSON.stringify(query)], {cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: childEnv()});
    if (result.status !== 0) return null;
    try {
      return JSON.parse(result.stdout);
    } catch {
      return null;
    }
  };
}

/** Tests only: HUB_FETCH_FIXTURE names a JSON map of URL -> page HTML, so
 * the quote check (and report --site) can be exercised without the network. */
function fixtureFetch() {
  const file = process.env.HUB_FETCH_FIXTURE;
  if (!file) return null;
  const pages = JSON.parse(fs.readFileSync(file, 'utf8'));
  return async (url) => (Object.hasOwn(pages, url) ? new Response(pages[url], {status: 200}) : new Response('not found', {status: 404}));
}

/** The --pending file's entries from this repository: a fork's pull request
 * is anyone's, and its body never decides what is skipped. */
function pendingEntries(file) {
  const entries = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  if (!Array.isArray(entries)) throw new Error(`${file} is not a list of pull requests (npm run hub -- pending --out ${file} writes one)`);
  return entries.filter((entry) => entry && typeof entry === 'object' && entry.isCrossRepository !== true);
}

const pendingFrom = (entries) => pendingFromBodies(entries.map((entry) => ({where: entry.url ?? `#${entry.number}`, body: entry.body})));

function pendingOption(args) {
  const file = option(args, '--pending');
  if (!file) return undefined;
  try {
    return pendingFrom(pendingEntries(file));
  } catch (error) {
    // One line, not a stack trace: the run that forgot `hub pending` needs to
    // know which file and how to write it.
    console.error(`hub: --pending ${file}: ${error.code === 'ENOENT' ? 'no such file' : error.message} (npm run hub -- pending --out ${file} writes it)`);
    process.exit(2);
  }
}

/** The --set-aside file and its entries (none when the option is not given;
 * a file that does not exist yet has none). */
function setAsideOption(args) {
  const file = option(args, '--set-aside');
  if (!file) return {file: null, entries: []};
  try {
    return {file, entries: readSetAside(path.resolve(file)).entries};
  } catch (error) {
    if (!(error instanceof MemoryError)) throw error;
    console.error(`hub: ${error.message}`);
    process.exit(1);
  }
}

/** --today, checked: a date that is not YYYY-MM-DD is a usage error. */
function dayOption(args) {
  const day = option(args, '--today');
  if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day)) usage('--today must be YYYY-MM-DD');
  return day;
}

function wholeNumber(args, name, fallback, max) {
  const text = option(args, name, String(fallback));
  if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > max) usage(`${name} must be a whole number from 1 to ${max}`);
  return Number(text);
}

/** origin/main as this checkout last fetched it, or null. */
function originMain() {
  const result = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'origin/main^{commit}'], {cwd: root, encoding: 'utf8', env: childEnv()});
  return result.status === 0 ? result.stdout.trim() : null;
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const temporary = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, file);
}

function printPlan(planned) {
  const {request} = planned;
  console.log(`${request.id} — ${request.title}`);
  console.log(`  by ${request.actor?.kind ?? '?'}:${request.actor?.name ?? '?'} · ${planned.outcomes.length} operation(s) · today ${planned.today ?? '?'}`);
  for (const outcome of planned.outcomes) {
    console.log(`  [${outcome.status}] ${outcome.index} ${outcome.op} ${outcome.target ?? ''}`);
    for (const change of outcome.changes) {
      const from = change.from === undefined ? '' : ` ${JSON.stringify(change.from)} →`;
      const to = change.to === undefined ? ' (removed)' : ` ${JSON.stringify(change.to)}`;
      console.log(`      ${change.file} · ${change.field}:${from}${to}`.slice(0, 400));
    }
  }
  if (planned.flags.length) console.log(`  review attention: ${planned.flags.join(', ')}`);
  for (const line of attentionLines(planned)) console.log(`  review attention: ${line}`);
  for (const warning of planned.warnings) console.log(`  warning: ${warning}`);
  for (const error of planned.errors) console.log(`  ERROR: ${error}`);
  if (planned.ok) {
    console.log(planned.files.length
      ? `  would write: ${planned.files.map((file) => file.rel).join(', ')}`
      : '  nothing to do: every operation is already in the files');
  }
}

async function planned(args) {
  const request = readRequest(args[1]);
  let result = plan(request, root, {
    today: option(args, '--today') ?? undefined,
    hubmatch: args.includes('--no-hubmatch') ? null : hubmatch(),
    pending: pendingOption(args),
  });
  if (args.includes('--fetch') && result.errors.length === 0) {
    // The test fixture is offline: no name is resolved for it.
    const fixture = fixtureFetch();
    result = withQuoteResults(result, await confirmQuotes(request, fixture ? {fetchImpl: fixture, lookup: null} : {}));
  }
  return result;
}

async function main(args) {
  const command = args[0];
  if (!command) usage();
  // Asked-for help is an answer, not a usage error: stdout and exit 0, so
  // `npm run hub -- help` does not end in an npm failure banner.
  if (command === 'help' || command === '--help' || command === '-h') {
    console.log(helpText());
    return exit(0);
  }

  if (command === 'find') {
    const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'find-landscape.mjs'), ...args.slice(1)], {stdio: 'inherit', cwd: root, env: childEnv()});
    return exit(result.status ?? 1);
  }

  if (command === 'review-coverage') {
    const date = args[1];
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) usage('review-coverage needs a YYYY-MM-DD review directory');
    const result = reviewCoverage(root, date);
    const report = renderReviewCoverage(result);
    if (args.includes('--write')) fs.writeFileSync(path.join(root, 'audits', `${date}-landscape-coverage.md`), report);
    console.log(args.includes('--json') ? JSON.stringify(result, null, 2) : report);
    return exit((args.includes('--check') && !result.complete) || (args.includes('--check-sources') && result.priority.pending.length > 0) ? 1 : 0);
  }

  if (command === 'reproduce') {
    const file = args[1] && !args[1].startsWith('--') ? args[1] : null;
    if (!file) usage('reproduce needs the change-request file');
    const base = option(args, '--base');
    const head = option(args, '--head');
    if (!base || !head) usage('reproduce needs --base <commit> and --head <commit>');
    const result = reproduce({
      root, requestFile: file, base, head, fetch: args.includes('--fetch'), today: dayOption(args),
      log: (line) => console.error(`hub reproduce: ${line}`),
    });
    if (result.usage) usage(result.usage);
    console.log(args.includes('--json') ? JSON.stringify(result, null, 2) : renderReproduce(result));
    return exit(result.exit);
  }

  if (command === 'pending') {
    const days = wholeNumber(args, '--days', PENDING_DEFAULT_DAYS, PENDING_MAX_DAYS);
    const today = dayOption(args) ?? localToday();
    const out = option(args, '--out');
    let found;
    try {
      found = collectPending({days, today, gh: (ghArgs) => spawnSync('gh', ghArgs, {cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: childEnv()})});
    } catch (error) {
      if (!(error instanceof MemoryError)) throw error;
      console.error(`hub: ${error.message}${out ? ` — ${out} was not written` : ''}`);
      return exit(1);
    }
    const open = found.entries.filter(isOpen).length;
    const text = `${JSON.stringify(found.entries, null, 2)}\n`;
    if (out) writeAtomic(path.resolve(out), text);
    else process.stdout.write(text);
    console.error(`hub: ${found.entries.length} pull request(s) from this repository: ${open} open, ${found.entries.length - open} opened since ${found.since} and closed or merged${found.forks ? `; ${found.forks} from forks left out` : ''}${out ? ` — saved to ${out} (pass --pending ${out})` : ''}`);
    return exit(0);
  }

  if (command === 'set-aside') {
    const named = option(args, '--file');
    const file = named ? path.resolve(named) : path.join(root, DEFAULT_SET_ASIDE_FILE);
    const shown = named ?? DEFAULT_SET_ASIDE_FILE;
    const today = dayOption(args) ?? localToday();
    let doc;
    try {
      doc = readSetAside(file);
    } catch (error) {
      if (!(error instanceof MemoryError)) throw error;
      console.error(`hub: ${error.message}`);
      return exit(1);
    }
    if (args.includes('--list')) {
      const active = activeSetAside(doc.entries, today);
      const entries = doc.entries.map((entry) => {
        const until = setAsideUntil(entry);
        const state = !until ? 'invalid (hides nothing)' : active.has(entry?.key) ? `active until ${until}` : entry.on > today ? 'dated in the future (hides nothing)' : `over since ${until}`;
        return {...entry, until, state};
      });
      if (args.includes('--json')) console.log(JSON.stringify({file: shown, today, entries}, null, 2));
      else {
        console.log(`set aside (${shown}, today ${today}): ${active.size} active of ${entries.length}`);
        for (const entry of entries) console.log(`  ${entry.key} — ${entry.reason}, ${entry.state}${entry.note ? `: ${entry.note}` : ''}`);
      }
      return exit(0);
    }
    const clear = option(args, '--clear');
    if (clear) {
      const {doc: next, removed} = clearSetAside(doc, clear);
      if (!removed) {
        console.error(`hub: ${clear} has no entry in ${shown}; nothing was written`);
        return exit(1);
      }
      writeSetAside(file, next);
      console.log(`cleared ${clear} from ${shown}: worklist and brief --set-aside ${shown} list it again`);
      return exit(0);
    }
    const key = args[1] && !args[1].startsWith('--') ? args[1] : null;
    if (!key) usage('set-aside needs a task key (npm run hub -- worklist prints them), --list or --clear <task key>');
    const problem = taskKeyProblem(key, TASK_KINDS);
    if (problem) usage(problem);
    const reason = option(args, '--reason');
    if (!SET_ASIDE_REASONS.includes(reason)) usage(`set-aside needs --reason ${SET_ASIDE_REASONS.join(' | ')}`);
    const days = wholeNumber(args, '--days', SET_ASIDE_DEFAULT_DAYS, SET_ASIDE_MAX_DAYS);
    let next;
    try {
      next = addSetAside(doc, {key, reason, note: option(args, '--note'), days, today});
    } catch (error) {
      if (!(error instanceof MemoryError)) throw error;
      usage(error.message);
    }
    writeSetAside(file, next);
    const entry = next.entries.find((other) => other.key === key);
    console.log(`set aside ${key} (${reason}) until ${setAsideUntil(entry)} in ${shown}: worklist, brief and report --set-aside ${shown} leave it out until then`);
    return exit(0);
  }

  if (command === 'report') {
    const today = dayOption(args) ?? undefined;
    const pendingFile = option(args, '--pending');
    const entries = pendingFile ? pendingEntries(pendingFile) : null;
    const aside = setAsideOption(args);
    const site = option(args, '--site');
    if (site !== null && !/^https?:\/\/\S+$/.test(site)) usage('--site needs the http(s) URL of build-info.json');
    const list = worklist(root, {area: 'all', today, pending: entries ? pendingFrom(entries) : undefined, setAside: aside.entries});
    const report = await buildReport({
      list,
      focusFile: fs.existsSync(path.join(root, FOCUS_FILE)) ? FOCUS_FILE : null,
      pending: entries ? {file: pendingFile, entries} : null,
      setAside: aside.file ? {file: aside.file, entries: aside.entries} : null,
      site,
      fetchImpl: fixtureFetch() ?? fetch,
      mainSha: site ? originMain() : null,
    });
    console.log(args.includes('--json') ? JSON.stringify(report, null, 2) : renderReport(report).trimEnd());
    return exit(0);
  }

  if (command === 'duplicates') {
    const name = option(args, '--name');
    const url = option(args, '--url');
    if (!name && !url) usage('duplicates needs --name and/or --url');
    const id = option(args, '--id');
    const found = identityFindings(openWorkspace(root), {id, name, homepage: url}, {hubmatch: hubmatch(), pending: pendingOption(args)});
    console.log(JSON.stringify({
      query: {id, name, url},
      verdict: identityVerdict(found),
      errors: found.errors,
      warnings: found.warnings,
      sameSite: found.sameSite,
    }, null, 2));
    return exit(0);
  }

  if (command === 'fields') {
    const fields = shelfFields(root, args[1] ?? null);
    console.log(JSON.stringify(fields, null, 2));
    return exit(fields?.error ? 1 : 0);
  }

  if (command === 'new') {
    const op = args[1];
    if (!OPERATIONS.includes(op)) usage(`new needs one of ${OPERATIONS.join(', ')}`);
    const shelf = option(args, '--shelf');
    // An unknown shelf is a usage error that names the listing, not a
    // TypeError from inside the skeleton.
    const known = shelf ? shelfFields(root, shelf) : null;
    if (known?.error) usage(known.error);
    let draft;
    try {
      draft = skeleton(root, op, {
        id: option(args, '--id'),
        shelf,
        overview: args.includes('--overview'),
        label: args.includes('--label'),
        group: args.includes('--group'),
        exploreSection: option(args, '--explore-section'),
        actor: option(args, '--actor', 'human'),
        name: option(args, '--name'),
      });
    } catch (error) {
      usage(error instanceof Error ? error.message : String(error));
    }
    console.log(JSON.stringify(draft, null, 2));
    return exit(0);
  }

  if (command === 'plan') {
    const result = await planned(args);
    if (args.includes('--json')) console.log(JSON.stringify({...result, workspace: undefined, files: result.files.map((f) => f.rel)}, null, 2));
    else printPlan(result);
    return exit(result.ok ? 0 : 1);
  }

  if (command === 'describe') {
    const result = await planned(args);
    console.log(describe(result));
    return exit(result.ok ? 0 : 1);
  }

  if (command === 'apply') {
    const result = await planned(args);
    printPlan(result);
    if (!result.ok) {
      console.log('refused: nothing was written');
      return exit(1);
    }
    const keep = !args.includes('--check');
    const applied = apply(result, root, {
      validate: !args.includes('--no-validate'),
      keep,
      log: (line) => console.log(`  ${line}`),
      failAfterWrite: process.env.HUB_TEST_FAIL_AFTER_WRITE === '1',
    });
    const receipt = option(args, '--receipt');
    if (receipt) {
      fs.writeFileSync(path.resolve(receipt), `${JSON.stringify({
        request: result.request, today: result.today, status: applied.status, flags: result.flags,
        outcomes: result.outcomes, warnings: result.warnings, quotes: result.quotes ?? null,
        steps: applied.steps, files: applied.files, body: describe(result, applied),
      }, null, 2)}\n`);
    }
    if (applied.status === 'noop') return exit(0);
    if (applied.status === 'refused') {
      for (const error of applied.errors) console.log(`  ERROR: ${error}`);
      return exit(1);
    }
    if (applied.status === 'rolled-back') {
      console.log(`rolled back: ${applied.failed.name} failed${applied.clean ? '; every file is as it was' : ' — AND THE RESTORE DID NOT MATCH; inspect git status'}`);
      console.log(applied.failed.output.split('\n').map((line) => `    ${line}`).join('\n'));
      return exit(1);
    }
    if (applied.status === 'checked') {
      console.log(`checked: every generator and validator passed; the tree was put back (${applied.clean ? 'clean' : 'NOT CLEAN — inspect git status'})`);
      return exit(applied.clean ? 0 : 1);
    }
    console.log(`applied: ${applied.files.length} file(s) — ${applied.files.join(', ')}`);
    console.log('next: npm run landscape:diff, read git diff; commit these files and the request (as maintenance/requests/<id>.json; not one that removes personal data, AGENTS.md step 5); the receipt\'s `body` is the pull request body; npm run check runs on the pull request');
    return exit(0);
  }

  if (command === 'model') {
    const model = contentModel(root);
    console.log(args.includes('--json') ? JSON.stringify(model, null, 2) : renderContentModel(model));
    return exit(0);
  }

  if (command === 'worklist' || command === 'brief') {
    const area = option(args, '--area', 'all');
    if (!['all', 'verify', 'connect', 'discover'].includes(area)) usage(`unknown area '${area}' (verify, connect, discover)`);
    const kind = option(args, '--kind');
    const today = option(args, '--today') ?? undefined;
    const pending = pendingOption(args);
    const aside = setAsideOption(args);
    const result = worklist(root, {area, today, pending, setAside: aside.entries});
    if (kind) result.tasks = result.tasks.filter((task) => task.kind === kind);
    if (command === 'brief') {
      const key = args[1] && !args[1].startsWith('--') ? args[1] : null;
      const chosen = key ? result.tasks.filter((task) => task.key === key) : result.tasks.slice(0, Number(option(args, '--next', '1')) || 1);
      if (key && !chosen.length) {
        // Say why a task the worklist knows is out, so a run does not take
        // "no open task" for "done".
        const held = result.setAside.find((entry) => entry.key === key);
        if (held) usage(`task '${key}' is set aside until ${held.until} (${held.reason}) in ${aside.file}; npm run hub -- set-aside --clear ${key} --file ${aside.file} brings it back`);
        if (pending?.tasks.has(key)) usage(`task '${key}' is already proposed in ${pending.tasks.get(key)}`);
        usage(`no open task '${key}' (npm run hub -- worklist lists them)`);
      }
      const ws = openWorkspace(root);
      const briefs = chosen.map((task) => briefFor(root, ws, task, {today: result.today}));
      console.log(args.includes('--json') ? JSON.stringify(briefs, null, 2) : briefs.map((brief) => renderBrief(root, brief)).join('\n\n======\n\n'));
      return exit(0);
    }
    const limit = Number(option(args, '--limit', '0')) || Infinity;
    const shown = {...result, tasks: result.tasks.slice(0, limit)};
    if (args.includes('--json')) {
      console.log(JSON.stringify(shown, null, 2));
    } else {
      console.log(`worklist (${area}${kind ? `, ${kind}` : ''}) — ${result.tasks.length} task(s)${shown.tasks.length < result.tasks.length ? `, first ${shown.tasks.length} shown` : ''}, today ${result.today}${result.skipped ? `; ${result.skipped} already proposed in a pull request` : ''}${result.setAside.length ? `; ${result.setAside.length} set aside` : ''}`);
      for (const [name, number] of Object.entries(result.counts)) console.log(`  ${name}: ${number}`);
      for (const task of shown.tasks.slice(0, 40)) console.log(`  [${task.priority}${task.focus ? ', focus' : ''}] ${task.key} — ${task.question}`);
      if (shown.tasks.length > 40) console.log(`  … ${shown.tasks.length - 40} more (--json for all)`);
      console.log('  npm run hub -- brief <task key> prints everything one task needs');
    }
    return exit(0);
  }

  usage(`unknown command '${command}'`);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.stack ?? error.message);
  return exit(1);
});
