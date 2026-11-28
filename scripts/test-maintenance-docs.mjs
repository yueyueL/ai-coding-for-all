// The maintenance documents say only what the tools do.
//
// An agent follows AGENTS.md, maintenance/README.md, maintenance/rules.md,
// the playbooks and the shared skill to the letter, with no earlier
// conversation to fill a gap. A command that was renamed, an option that
// never existed or a link to a moved playbook sends it down a wrong path,
// and nothing else would notice. So, in every one of those files:
//
//   - every `npm run hub -- <command>` (and `hub <command>`) names a command
//     in `npm run hub -- help`, and every option written after it is one the
//     help lists for that command; a --reason or --area value is one the
//     tool accepts;
//   - every `npm run <script>` names a script in package.json;
//   - every relative link resolves to a file, and an #anchor to a heading in
//     it; every repository path written in code resolves;
//   - every playbook is linked from AGENTS.md, the entry point.
//
// And the help itself lists every command scripts/hub.mjs accepts. A few
// seconds; no network.
//
//   node scripts/test-maintenance-docs.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {SET_ASIDE_REASONS} from './lib/maintenance-memory.mjs';

const root = path.join(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const playbooks = fs.readdirSync(path.join(root, 'maintenance', 'playbooks')).filter((name) => name.endsWith('.md')).sort();
const DOCS = [
  'AGENTS.md',
  'maintenance/README.md',
  'maintenance/rules.md',
  ...playbooks.map((name) => `maintenance/playbooks/${name}`),
  '.claude/skills/hub-maintenance/SKILL.md',
];
let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
};

// ---- what the tools offer ------------------------------------------------------------

const help = spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), 'help'], {cwd: root, encoding: 'utf8'});
assert.equal(help.status, 0, help.stderr);
const helpLines = help.stdout.split('\n');
/** command -> the options its help lists: the synopsis of each of its lines
 * (up to the description column, plus an indented `[--option …]`
 * continuation), and the "Also:" notes that name it. An option a
 * description only mentions in passing ("writes it to F for --pending F")
 * is not the command's. */
const commands = new Map();
let current = null;
let alsoAt = helpLines.findIndex((line) => /^\s*Also:/.test(line));
if (alsoAt === -1) alsoAt = helpLines.length;
for (const line of helpLines.slice(0, alsoAt)) {
  const command = /^\s*npm run hub -- ([a-z][a-z-]*)(.*)$/.exec(line);
  const indent = /^\s*/.exec(line)[0].length;
  let synopsis = null;
  if (command) {
    current = command[1];
    if (!commands.has(current)) commands.set(current, new Set());
    synopsis = command[2].split(/\s{2,}/)[0];
  } else if (current && indent < 40 && line.trim().startsWith('[')) {
    synopsis = line.trim().split(/\s{2,}/)[0];
  } else if (indent < 40) {
    current = null; // a separator line
  }
  if (current && synopsis) for (const [option] of synopsis.matchAll(/--[a-z][a-z-]*/g)) commands.get(current).add(option);
}
const also = helpLines.slice(alsoAt).join(' ');
for (const match of also.matchAll(/(--[a-z][a-z-]*)[^()]*?\(([^)]*)\)/g)) {
  for (const name of match[2].split(',').map((item) => item.trim())) {
    if (commands.has(name)) commands.get(name).add(match[1]);
  }
}
const scripts = JSON.parse(read('package.json')).scripts;

// ---- what the documents say ----------------------------------------------------------

/** The code in a Markdown file: each line of a fenced block, and each inline
 * code span (which may run over a line break). */
function codeOf(text) {
  const pieces = [];
  // A fence may be indented (a block inside a list item).
  const prose = text.replace(/^[ \t]*(```|~~~)[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm, (whole, fence, body) => {
    pieces.push(...body.split('\n'));
    return whole.replace(/[^\n]/g, ' ');
  });
  for (const match of prose.matchAll(/`([^`]+)`/g)) pieces.push(match[1].replace(/\s+/g, ' '));
  return {pieces, prose: prose.replace(/`[^`]+`/g, (span) => span.replace(/[^\n]/g, ' '))};
}

/** Every hub command written in `piece`, with the options after it. */
function hubCalls(piece) {
  const calls = [];
  const full = /npm run (?:-s |--silent )?hub -- ([a-z][a-z-]*)(.*)$/;
  const short = /^hub ([a-z][a-z-]*)(.*)$/;
  const match = full.exec(piece) ?? short.exec(piece.trim());
  if (!match) return calls;
  // A comment, a pipe or a redirection ends the command's own arguments.
  const rest = match[2].split(/\s#|\s\|\s|\s>\s|\s&&\s|;\s/)[0];
  calls.push({command: match[1], rest, options: [...rest.matchAll(/(?:^|[\s[])(--[a-z][a-z-]*)/g)].map((found) => found[1])});
  return calls;
}

function headingSlugs(text) {
  const slugs = new Set();
  const seen = new Map();
  for (const match of codeOf(text).prose.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = match[1].replace(/<[^>]+>/g, '').toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    slugs.add(count ? `${base}-${count}` : base);
  }
  return slugs;
}

const slugsOf = new Map();
const slugs = (rel) => {
  if (!slugsOf.has(rel)) slugsOf.set(rel, headingSlugs(read(rel)));
  return slugsOf.get(rel);
};

/** Every problem in `docs` ([{rel, text}]): hub commands, options and values,
 * npm scripts, links and anchors, and paths written in code. `calls` counts
 * the hub commands read, so a parser that finds nothing cannot pass. */
function problemsIn(docs) {
  const problems = [];
  let calls = 0;
  for (const {rel: docRel, text} of docs) {
    const {pieces, prose} = codeOf(text);
    for (const piece of pieces) {
      for (const call of hubCalls(piece)) {
        calls += 1;
        const options = commands.get(call.command);
        if (!options) {
          problems.push(`${docRel}: 'hub ${call.command}' is not a command in npm run hub -- help (in: ${piece.trim()})`);
          continue;
        }
        for (const option of call.options) {
          if (!options.has(option)) problems.push(`${docRel}: '${option}' is not an option of hub ${call.command} in npm run hub -- help (in: ${piece.trim()})`);
        }
        const value = (name) => new RegExp(`${name}\\s+([^\\s\\]]+)`).exec(call.rest)?.[1];
        const reason = value('--reason');
        if (reason && !reason.startsWith('<') && !SET_ASIDE_REASONS.includes(reason)) problems.push(`${docRel}: --reason ${reason} is not one of ${SET_ASIDE_REASONS.join(', ')}`);
        const area = value('--area');
        if (area && !area.startsWith('<') && !area.split('|').every((name) => ['verify', 'connect', 'discover'].includes(name))) problems.push(`${docRel}: --area ${area} is not verify, connect or discover`);
      }
      for (const match of piece.matchAll(/npm run (?:-s |--silent )?([a-z][a-z0-9:-]*)/g)) {
        if (match[1] !== 'hub' && !Object.hasOwn(scripts, match[1])) problems.push(`${docRel}: npm run ${match[1]} is not a script in package.json`);
      }
      for (const match of piece.matchAll(/(?:^|[\s(])((?:\.github|\.claude|maintenance|scripts|data|docs|src|plugins|tests|playbooks)\/[A-Za-z0-9._/-]+\.(?:md|json|mjs|js|cjs|ts|tsx|yml|yaml|py))(?=$|[\s),;:])/g)) {
        const named = match[1];
        if (![root, path.join(root, path.dirname(docRel))].some((base) => fs.existsSync(path.join(base, named)))) problems.push(`${docRel}: ${named} does not exist`);
      }
    }
    for (const match of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1];
      if (/^(?:[a-z]+:|\/\/)/i.test(target)) continue;
      const [file, anchor] = target.split('#');
      const rel = file ? path.posix.normalize(path.posix.join(path.posix.dirname(docRel), file)) : docRel;
      if (file && !fs.existsSync(path.join(root, rel))) {
        problems.push(`${docRel}: the link ${target} names ${rel}, which does not exist`);
        continue;
      }
      const headings = rel === docRel ? headingSlugs(text) : rel.endsWith('.md') ? slugs(rel) : null;
      if (anchor && headings && !headings.has(anchor)) problems.push(`${docRel}: the link ${target} names no heading of ${rel}`);
    }
  }
  return {problems, calls};
}

const docs = DOCS.map((rel) => ({rel, text: read(rel)}));

check('the help lists every command scripts/hub.mjs accepts', () => {
  const accepted = [...read('scripts/hub.mjs').matchAll(/command === '([a-z][a-z-]*)'/g)].map((match) => match[1]);
  assert.ok(accepted.length >= 15, 'the command dispatch was found');
  for (const command of new Set(accepted)) assert.ok(commands.has(command), `hub accepts '${command}' but npm run hub -- help does not list it`);
  for (const command of ['worklist', 'brief', 'plan', 'apply', 'pending', 'set-aside', 'report', 'reproduce']) {
    assert.ok(commands.has(command), `the help parser found ${command}`);
  }
  assert.ok(commands.get('worklist').has('--pending') && commands.get('report').has('--today'), 'the "Also:" options reach the commands they name');
});

check('each kind of defect is reported, and the healthy form beside it is not', () => {
  const planted = (text) => problemsIn([{rel: 'maintenance/playbooks/planted.md', text}]).problems;
  const healthy = [
    '# Planted', '', '## A heading, with punctuation', '',
    'Run `npm run hub -- worklist --area verify --pending pending.json --set-aside set-aside.json --limit 20` and `hub reproduce`.', '',
    '1. In a list:', '   ```bash', '   npm run hub -- set-aside <task key> --reason page-blocked --file set-aside.json', '   git ls-remote --exit-code --heads origin agent/<id>', '   ```', '',
    'See [verify](verify.md), [the guide](../README.md#turning-on-automated-maintenance), [above](#a-heading-with-punctuation), `maintenance/focus.json` and `npm run validate:sources`.',
  ].join('\n');
  assert.deepEqual(planted(healthy), []);
  const cases = [
    ['`npm run hub -- frobnicate`', /'hub frobnicate' is not a command/],
    ['`hub frobnicate --now`', /'hub frobnicate' is not a command/],
    ['`npm run hub -- worklist --areas verify`', /'--areas' is not an option of hub worklist/],
    ['```\nnpm run hub -- pending --pending pending.json\n```', /'--pending' is not an option of hub pending/],
    ['   ```bash\n   npm run hub -- report --out report.md\n   ```', /'--out' is not an option of hub report/],
    ['`npm run hub -- set-aside verify:x --reason bored`', /--reason bored is not one of/],
    ['`npm run hub -- worklist --area fix`', /--area fix is not verify, connect or discover/],
    ['`npm run no-such-script`', /npm run no-such-script is not a script in package\.json/],
    ['[a playbook](no-such-playbook.md)', /the link no-such-playbook\.md names maintenance\/playbooks\/no-such-playbook\.md, which does not exist/],
    ['[a section](verify.md#no-such-heading)', /the link verify\.md#no-such-heading names no heading of maintenance\/playbooks\/verify\.md/],
    ['`maintenance/playbooks/no-such.md`', /maintenance\/playbooks\/no-such\.md does not exist/],
  ];
  for (const [text, pattern] of cases) {
    const found = planted(text);
    assert.equal(found.length, 1, `${text}: ${found.join('; ') || 'nothing reported'}`);
    assert.match(found[0], pattern);
  }
});

check('the documents name only commands, options, scripts, links and paths that exist', () => {
  const {problems, calls} = problemsIn(docs);
  assert.ok(calls > 50, `the documents' hub commands were found (${calls})`);
  assert.deepEqual(problems, [], `\n${problems.join('\n')}`);
});

check('every playbook is linked from AGENTS.md, the entry point', () => {
  const agents = codeOf(read('AGENTS.md')).prose;
  const missing = playbooks.filter((name) => !agents.includes(`(maintenance/playbooks/${name})`));
  assert.deepEqual(missing, [], `AGENTS.md does not link: ${missing.join(', ')}`);
});

console.log(`Maintenance documents tests passed (${passed}): ${DOCS.length} files; hub commands and options against hub help, npm scripts, links and anchors, paths, planted defects, and every playbook reachable from AGENTS.md.`);
