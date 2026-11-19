import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {CONDITIONAL_VALIDATORS, GENERATORS, RequestError, SNAPSHOT_DIRECTORIES, VALIDATORS, childEnv, context, isRetiredRow, openWorkspace, requestShapeProblems, urlProblems} from './core.mjs';
import {MAX_QUOTES, quotesOf} from './evidence.mjs';
import {HANDLERS} from './ops.mjs';
import {LIFECYCLE_HANDLERS} from './lifecycle.mjs';
import {ORGANIZATION_HANDLERS, PERSON_HANDLERS} from './people.mjs';
import {PAGE_HANDLERS} from './pages.mjs';
import {updateShelf} from './shelves.mjs';
import {updateExploreSection} from './explore-sections.mjs';
import {opRestore} from './restoration.mjs';
import {requestRuleChecks, rowRulesBefore} from './row-rules.mjs';

// Where apply may write: the canonical homes and the side files operations
// rewrite (test fixtures, Explore words and the site's navigation name
// records and pages), inside the repository. A path a request built
// (`docs/../../x.md`, 2026-11-19) is refused before anything is written.
export const WRITABLE = Object.freeze([
  'data/', 'docs/', 'src/data/', 'static/', 'maintenance/', 'blog/', 'scripts/fixtures/',
  'design/explore/explore-words.yml', 'docusaurus.config.ts',
]);

export function writePathProblem(root, rel) {
  if (typeof rel !== 'string' || rel === '' || rel.includes('\\') || rel.includes('\0') || path.isAbsolute(rel)) {
    return `${JSON.stringify(rel)} is absolute or malformed, so outside the repository's own paths — refused, nothing written`;
  }
  const inside = path.resolve(root, rel).startsWith(`${path.resolve(root)}${path.sep}`);
  if (path.posix.normalize(rel) !== rel || !inside) return `${rel} resolves outside the repository — refused, nothing written`;
  if (!WRITABLE.some((place) => (place.endsWith('/') ? rel.startsWith(place) : rel === place))) {
    return `${rel} is outside the files a change request may write (${WRITABLE.join(', ')}) — refused, nothing written`;
  }
  return null;
}

/** Every path a plan would write, move or delete that apply must refuse. */
function writePathProblems(root, files, binary) {
  const rels = [...files.map((file) => file.rel), ...binary.flatMap((move) => [move.from, move.to].filter((rel) => rel !== undefined))];
  return [...new Set(rels.map((rel) => writePathProblem(root, rel)).filter(Boolean))];
}

export function crossChecks(ws, outcomes) {
  const errors = [];
  for (const outcome of outcomes) {
    if (outcome.op !== 'lifecycle' || outcome.status !== 'apply' || outcome.to !== 'retired') continue;
    const retiredId = outcome.target;
    for (const row of ws.rows.values()) {
      if (row.item.status === 'retired' || isRetiredRow(ws, row)) continue;
      if ((row.item.about ?? []).includes(retiredId)) {
        errors.push(`'${row.id}' is still about '${retiredId}', which this request retires — add a disconnect (and a connect to its successor) to the same request`);
      }
    }
  }
  return errors;
}

/**
 * Resolve a request against `root` without writing anything. Returns the
 * outcome of every operation and the file edits applying it would make.
 */
/** The handler for one operation: people and organizations name their
 * target with `person` / `organization`; everything else is a landscape row. */
function handlerFor(op) {
  if (op.op === 'update' && op.exploreSection !== undefined) return updateExploreSection;
  if (op.op === 'restore') return opRestore;
  if (op.op === 'update' && op.shelf !== undefined) return updateShelf;
  // connect / disconnect name a person for relation 'works' but are row
  // operations (ops.mjs): sent to the person handlers, no request could add
  // a works edge to an existing person (2026-11-01).
  if (op.op === 'connect' || op.op === 'disconnect') return HANDLERS[op.op];
  if (op.person !== undefined) return PERSON_HANDLERS[op.op];
  if (op.organization !== undefined) return ORGANIZATION_HANDLERS[op.op];
  return HANDLERS[op.op] ?? LIFECYCLE_HANDLERS[op.op] ?? PAGE_HANDLERS[op.op];
}

export function plan(request, root, options = {}) {
  const shape = requestShapeProblems(request);
  if (shape.length) {
    return {request, ok: false, errors: shape, warnings: [], outcomes: [], files: [], flags: [], workspace: null};
  }
  const ws = options.workspace ?? openWorkspace(root);
  const ctx = context(request, options);
  const rulesBefore = rowRulesBefore(ws);
  const outcomes = request.operations.map((op, index) => {
    const out = {index, op: op.op, target: null, status: 'error', changes: [], warnings: [], errors: [], flags: new Set(), to: op.to};
    try {
      const handler = handlerFor(op);
      if (handler) handler(op, ws, ctx, out);
      else out.errors.push(`'${op.op}' does not apply to ${op.person !== undefined ? 'a person' : 'an organization'}`);
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      out.errors.push(error.message);
    }
    if (out.errors.length) out.status = 'error';
    return out;
  });
  // What the validators would refuse in the rows and pages the request
  // leaves behind: one operation can undo another's problem, so these run
  // once every operation has.
  const edited = ws.files();
  const unowned = requestRuleChecks(ws, outcomes, rulesBefore, edited);
  const cross = crossChecks(ws, outcomes);
  const errors = [
    ...outcomes.flatMap((o) => o.errors.map((message) => `operations[${o.index}] ${o.op}${o.target ? ` ${o.target}` : ''}: ${message}`)),
    ...unowned,
    ...cross,
    ...writePathProblems(root ?? ws.root, edited, ws.binary()),
    // Every page a quote names is one `--fetch` will request: an https URL
    // with no tracking parameters, whichever operation carries it.
    ...new Set(quotesOf(request).flatMap((pair) => urlProblems(pair.url).map((problem) => `operations[${pair.index}] quote url ${problem}`))),
    // Each quote is a search of its page; a request may ask for so many that
    // --fetch would run for a long time (2026-11-19).
    ...(quotesOf(request).length > MAX_QUOTES ? [`the request quotes ${quotesOf(request).length} passages; --fetch confirms at most ${MAX_QUOTES} in one request — split it into smaller requests`] : []),
  ];
  const warnings = outcomes.flatMap((o) => o.warnings.map((message) => `operations[${o.index}] ${o.op}${o.target ? ` ${o.target}` : ''}: ${message}`));
  const flags = [...new Set(outcomes.flatMap((o) => [...o.flags]))].sort();
  // `--today` moves the agent's 14-day evidence window and every "has it
  // passed?" check. Tests and history need it, so it is not refused; an
  // unattended agent's request judged as of another day says so in its body.
  const utcToday = new Date().toISOString().slice(0, 10);
  const judgedAs = ctx.agent && options.today !== undefined && options.today !== utcToday ? {today: options.today, utc: utcToday} : null;
  return {
    request,
    ok: errors.length === 0,
    errors,
    warnings,
    outcomes: outcomes.map((o) => ({...o, flags: [...o.flags].sort()})),
    files: errors.length ? [] : edited,
    binary: errors.length ? [] : ws.binary(),
    flags,
    today: ctx.today,
    judgedAs,
    workspace: ws,
  };
}

// ---------------------------------------------------------------------------
// Applying: write, regenerate, validate — or put every byte back
// ---------------------------------------------------------------------------

export function walk(root, rel, out) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return;
  // A file at the top (docusaurus.config.ts) is snapshotted as itself.
  if (fs.statSync(full).isFile()) {
    out.set(rel, fs.readFileSync(full));
    return;
  }
  for (const entry of fs.readdirSync(full, {withFileTypes: true})) {
    const child = path.posix.join(rel, entry.name);
    if (entry.isDirectory()) walk(root, child, out);
    else if (entry.isFile()) out.set(child, fs.readFileSync(path.join(root, child)));
  }
}

export function snapshot(root, directories = SNAPSHOT_DIRECTORIES) {
  const files = new Map();
  for (const directory of directories) walk(root, directory, files);
  return files;
}

/** Put the tree back exactly as `before` had it: rewrite what changed,
 * delete what appeared. Returns the files it touched. */
export function restore(root, before, directories = SNAPSHOT_DIRECTORIES) {
  const now = snapshot(root, directories);
  const touched = [];
  for (const [rel, bytes] of before) {
    const current = now.get(rel);
    if (!current || !current.equals(bytes)) {
      fs.mkdirSync(path.dirname(path.join(root, rel)), {recursive: true});
      fs.writeFileSync(path.join(root, rel), bytes);
      touched.push(rel);
    }
  }
  for (const rel of now.keys()) {
    if (!before.has(rel)) {
      fs.rmSync(path.join(root, rel));
      touched.push(rel);
    }
  }
  return touched;
}

export function changedFiles(before, after) {
  const changed = [];
  for (const [rel, bytes] of after) if (!before.get(rel)?.equals(bytes)) changed.push(rel);
  for (const rel of before.keys()) if (!after.has(rel)) changed.push(rel);
  return changed.sort();
}

export function writeAtomic(file, text) {
  const temporary = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, file);
}

export function runStep(root, command, env) {
  const started = Date.now();
  const result = spawnSync(command[0], command.slice(1), {cwd: root, encoding: 'utf8', env: childEnv(env), maxBuffer: 64 * 1024 * 1024});
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  return {
    name: command.join(' '),
    ok: result.status === 0,
    ms: Date.now() - started,
    output: output.split('\n').slice(-40).join('\n'),
  };
}

/**
 * Apply a plan to `root`. With `keep: false` (apply --check) the tree is put
 * back afterwards whatever happened. A failed write, generator or validator
 * always puts it back. Never throws with the tree half-written.
 */
/** The directories a rollback must cover: what the generators write, plus
 * the top two levels of anything this plan touches (static/logos, blog,
 * scripts/fixtures). */
function directoriesFor(planned) {
  const directories = new Set(SNAPSHOT_DIRECTORIES);
  const note = (rel) => {
    const parts = path.posix.normalize(rel).split('/');
    directories.add(parts.length > 2 ? parts.slice(0, 2).join('/') : parts[0]);
  };
  for (const file of planned.files) note(file.rel);
  for (const move of planned.binary ?? []) {
    if (move.from) note(move.from);
    if (move.to) note(move.to);
  }
  // A directory already covered by a parent is not walked twice.
  return [...directories].filter((dir, _, all) => !all.some((other) => other !== dir && dir.startsWith(`${other}/`))).sort();
}

export function apply(planned, root, {validate = true, keep = true, validators = VALIDATORS, log = () => {}, failAfterWrite = false} = {}) {
  if (!planned.ok) return {status: 'refused', errors: planned.errors, steps: [], files: []};
  if (planned.files.length === 0 && !(planned.binary ?? []).length) return {status: 'noop', steps: [], files: []};
  // Before any snapshot or write: rollback covers only the folders a plan
  // names, so a write outside them could never be put back.
  const unsafe = writePathProblems(root, planned.files, planned.binary ?? []);
  if (unsafe.length) return {status: 'refused', errors: unsafe, steps: [], files: []};
  const directories = directoriesFor(planned);
  const before = snapshot(root, directories);
  // Nothing may have changed on disk between planning and writing.
  for (const file of planned.files) {
    const disk = before.get(file.rel)?.toString('utf8') ?? (fs.existsSync(path.join(root, file.rel)) ? fs.readFileSync(path.join(root, file.rel), 'utf8') : null);
    if (disk !== file.before) {
      return {status: 'refused', errors: [`${file.rel} changed on disk after the plan was made — plan again`], steps: [], files: []};
    }
  }
  for (const move of planned.binary ?? []) {
    if (move.op === 'restore') {
      if (fs.existsSync(path.join(root, move.to))) return {status: 'refused', errors: [`${move.to} already exists`], steps: [], files: []};
      continue;
    }
    if (!fs.existsSync(path.join(root, move.from))) return {status: 'refused', errors: [`${move.from} is missing — plan again`], steps: [], files: []};
    if (move.to && fs.existsSync(path.join(root, move.to))) return {status: 'refused', errors: [`${move.to} already exists`], steps: [], files: []};
  }
  const steps = [];
  let failed = null;
  try {
    for (const file of planned.files) {
      const target = path.join(root, file.rel);
      if (file.after === null) fs.rmSync(target);
      else {
        fs.mkdirSync(path.dirname(target), {recursive: true});
        writeAtomic(target, file.after);
      }
    }
    for (const move of planned.binary ?? []) {
      if (move.op === 'restore') fs.writeFileSync(path.join(root, move.to), Buffer.from(move.base64, 'base64'), {flag: 'wx'});
      else if (move.op === 'delete') fs.rmSync(path.join(root, move.from));
      else fs.renameSync(path.join(root, move.from), path.join(root, move.to));
    }
    if (failAfterWrite) throw new Error('simulated failure after writing (test)');
    const touched = new Set(planned.files.map((file) => file.rel.startsWith('data/landscape-source/') ? 'shelves' : file.rel === 'data/people.json' ? 'people' : /^(docs|blog)\//.test(file.rel) ? 'docs' : 'other'));
    for (const generator of GENERATORS) {
      if (!generator.when.split('|').some((part) => touched.has(part))) continue;
      log(`generate: ${generator.run.join(' ')}`);
      const step = runStep(root, generator.run);
      steps.push(step);
      if (!step.ok) {
        failed = step;
        break;
      }
    }
    if (!failed && validate) {
      const paths = [...planned.files.map((file) => file.rel), ...(planned.binary ?? []).flatMap((move) => [move.from, move.to].filter(Boolean))];
      const extra = CONDITIONAL_VALIDATORS.filter(({when}) => paths.some((rel) => when.test(rel))).flatMap(({run}) => run);
      for (const name of [...validators, ...extra.filter((name) => !validators.includes(name))]) {
        log(`validate: ${name}`);
        const step = runStep(root, ['npm', 'run', '-s', name]);
        steps.push(step);
        if (!step.ok) {
          failed = step;
          break;
        }
      }
    }
  } catch (error) {
    failed = {name: 'write', ok: false, ms: 0, output: error.message};
  }
  const after = snapshot(root, directories);
  const files = changedFiles(before, after);
  if (failed || !keep) {
    const restored = restore(root, before, directories);
    const clean = changedFiles(before, snapshot(root, directories)).length === 0;
    return {status: failed ? 'rolled-back' : 'checked', failed, steps, files, restored, clean};
  }
  return {status: 'applied', steps, files};
}
