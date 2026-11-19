// CHECK 7 — guided-path dependency truth.
//
// docs/start-here/paths/the-full-path.md ends every activity with a
// `**Next dependency:**` line telling the learner what they carry into the
// next one. scripts/validate-content.mjs guards that machinery by counting
// `**Artifact:**` markers (:538-546) and by requiring ten non-empty contract
// fields in src/data/guidedPath.json (:611-621). Both are shape checks. Under
// them the path could promise "bring the running page to item 3" while item 3
// never mentions a running page — and four of the nine hand-offs did exactly
// that. A learner who did the work as instructed arrives holding an artifact
// the next page has never heard of.
//
// The assertion, per hand-off declared in scripts/fixtures/guided-handoffs.json:
//
//   1. the producing activity really carries a `**Next dependency:**` line
//   2. that line still matches `declaredPattern` — the key noun of what is
//      carried, so rewording is free and changing what moves is not
//   3. the CONSUMING activity's own markdown matches `consumedPattern`
//      — the artifact by name, the capability by name, or a link back to the
//      producing activity, which is a real way to pick the thread up
//
// A hand-off that carries a SKILL rather than an object is expressible and
// passes honestly: set `kind: "skill"` and write a `skillNote` saying what the
// learner can now do. The consuming activity still has to reference that
// capability, so `skill` is not an escape hatch — it costs a sentence and it
// is still measured.
//
// GATES.

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const fullPathFile = path.join(docsRoot, 'start-here/paths/the-full-path.md');
const fixturePath = path.join(
  projectRoot,
  'scripts/fixtures/guided-handoffs.json',
);

const errors = [];
const notes = [];

function fail(message) {
  errors.push(message);
}

function finish() {
  for (const note of notes) {
    console.log(`guided hand-offs — ${note}`);
  }
  if (errors.length > 0) {
    console.error(
      `Guided-path hand-off validation failed with ${errors.length} error(s) — the path promises a hand-off the next activity does not know about:`,
    );
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }
  console.log(
    'Guided-path hand-off validation passed: every declared dependency is referenced by the activity that is said to consume it.',
  );
  process.exit(0);
}

let fixture;
try {
  fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
} catch (error) {
  console.error(
    `Guided-path hand-off validation failed: scripts/fixtures/guided-handoffs.json is unreadable (${error.message})`,
  );
  process.exit(1);
}

if (!fs.existsSync(fullPathFile)) {
  console.error(
    'Guided-path hand-off validation failed: docs/start-here/paths/the-full-path.md is missing.',
  );
  process.exit(1);
}

const source = fs.readFileSync(fullPathFile, 'utf8');
const lines = source.split(/\r?\n/);

// Parse `#### N. [Title](relative/path.md)` headings, then the
// `**Next dependency:**` bullet that belongs to each — the bullet wraps across
// lines, so continuation lines are joined until the next bullet or blank line.
const items = new Map();
let current = null;
for (let index = 0; index < lines.length; index += 1) {
  const heading = lines[index].match(
    /^####\s+(\d+)\.\s+\[([^\]]+)\]\(([^)\s]+)[^)]*\)/,
  );
  if (heading) {
    current = {
      number: Number(heading[1]),
      title: heading[2],
      target: heading[3],
      line: index + 1,
      dependency: null,
      dependencyLine: null,
    };
    items.set(current.number, current);
    continue;
  }
  if (!current) {
    continue;
  }
  const dependency = lines[index].match(/^-\s+\*\*Next dependency:\*\*\s*(.*)$/);
  if (dependency) {
    const parts = [dependency[1]];
    let cursor = index + 1;
    while (
      cursor < lines.length &&
      lines[cursor].trim() !== '' &&
      !/^\s*-\s+\*\*/.test(lines[cursor]) &&
      !/^#{1,6}\s/.test(lines[cursor])
    ) {
      parts.push(lines[cursor].trim());
      cursor += 1;
    }
    current.dependency = parts.join(' ').replace(/\s+/g, ' ').trim();
    current.dependencyLine = index + 1;
  }
}

function resolveActivity(item) {
  const clean = item.target.split(/[?#]/)[0];
  const candidate = path.resolve(path.dirname(fullPathFile), clean);
  return fs.existsSync(candidate) ? candidate : null;
}

const handoffs = Array.isArray(fixture.handoffs) ? fixture.handoffs : [];
if (handoffs.length !== items.size) {
  fail(
    `the fixture declares ${handoffs.length} hand-off(s) but the-full-path.md renders ${items.size} activity item(s) — every activity must declare what it hands on`,
  );
}

let artifactCount = 0;
let skillCount = 0;

for (const handoff of handoffs) {
  const producer = items.get(handoff.from);
  if (!producer) {
    fail(`fixture declares a hand-off from item ${handoff.from}, which the-full-path.md does not render`);
    continue;
  }
  if (typeof handoff.carries !== 'string' || handoff.carries.trim().length < 15) {
    fail(
      `hand-off ${handoff.from} needs a written 'carries' naming what moves — an unnamed dependency is the defect this check exists for`,
    );
  }
  if (producer.dependency === null) {
    fail(
      `item ${handoff.from} ("${producer.title}") has no '**Next dependency:**' line at all (heading at the-full-path.md:${producer.line})`,
    );
    continue;
  }

  let declared;
  try {
    declared = new RegExp(handoff.declaredPattern, 'i');
  } catch (error) {
    fail(`hand-off ${handoff.from} has an invalid declaredPattern: ${error.message}`);
    continue;
  }
  if (!declared.test(producer.dependency)) {
    fail(
      `the-full-path.md:${producer.dependencyLine}: item ${handoff.from}'s dependency now reads "${producer.dependency}", which no longer names ${handoff.carries} (/${handoff.declaredPattern}/). Update scripts/fixtures/guided-handoffs.json in the same commit as the rewrite.`,
    );
    continue;
  }

  if (handoff.kind === 'terminal') {
    if (handoff.to !== null) {
      fail(`hand-off ${handoff.from} is terminal, so 'to' must be null`);
    }
    if (items.has(handoff.from + 1)) {
      fail(
        `hand-off ${handoff.from} is declared terminal but item ${handoff.from + 1} exists — the path did not end where the fixture says it does`,
      );
    }
    continue;
  }

  if (handoff.kind !== 'artifact' && handoff.kind !== 'skill') {
    fail(
      `hand-off ${handoff.from} has unknown kind '${handoff.kind}' (expected artifact, skill, or terminal)`,
    );
    continue;
  }
  if (handoff.kind === 'skill') {
    skillCount += 1;
    if (
      typeof handoff.skillNote !== 'string' ||
      handoff.skillNote.trim().length < 40
    ) {
      fail(
        `hand-off ${handoff.from} is declared a skill hand-off but carries no written skillNote saying what the learner can now do. A skill hand-off is honest; an undocumented one is a way of not answering.`,
      );
      continue;
    }
  } else {
    artifactCount += 1;
  }

  const consumer = items.get(handoff.to);
  if (!consumer) {
    fail(
      `hand-off ${handoff.from} points at item ${handoff.to}, which the-full-path.md does not render`,
    );
    continue;
  }
  const consumerFile = resolveActivity(consumer);
  if (!consumerFile) {
    fail(
      `item ${consumer.number} ("${consumer.title}") links '${consumer.target}', which does not exist`,
    );
    continue;
  }

  let consumed;
  try {
    consumed = new RegExp(handoff.consumedPattern, 'i');
  } catch (error) {
    fail(`hand-off ${handoff.from} has an invalid consumedPattern: ${error.message}`);
    continue;
  }
  const consumerSource = fs.readFileSync(consumerFile, 'utf8');
  if (!consumed.test(consumerSource)) {
    fail(
      `item ${handoff.from} tells the learner to carry ${handoff.carries} into item ${handoff.to}, but ${path.relative(
        projectRoot,
        consumerFile,
      )} contains no reference to it (/${handoff.consumedPattern}/i). Either the consuming activity must pick the thread up, or the dependency line must be rewritten to describe what is really carried forward.`,
    );
  }
}

notes.push(
  `${items.size} guided activities parsed; ${artifactCount} artifact hand-off(s) and ${skillCount} skill hand-off(s) executed against the consuming activity's own file`,
);

finish();
