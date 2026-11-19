// A task brief: everything one worklist task needs, in one place, for
// whoever picks it up — a person, a coding agent with this repository open, or
// a model behind an API that cannot read files. `npm run hub -- brief` prints
// it as Markdown; scripts/agent-adapter.mjs sends the same content as JSON.
//
// The brief carries the record as it is now, the shelf's field reference when
// the task may add a row, the rules (maintenance/rules.md), the area's
// playbook and how to submit. Nothing in it is specific to a model, a
// provider or a schedule.

import fs from 'node:fs';
import path from 'node:path';
import {shelfFields} from './maintenance-worklist.mjs';

const fieldsCache = new Map();
function fieldsFor(root, shelf) {
  const key = `${root}\0${shelf}`;
  if (!fieldsCache.has(key)) fieldsCache.set(key, shelfFields(root, shelf));
  return fieldsCache.get(key);
}

/** The record a task is about, exactly as stored. */
export function recordFor(ws, id) {
  if (!id) return null;
  const row = ws.rows.get(id);
  if (!row) return null;
  const page = ws.pageOf(row);
  return {id: row.id, shelf: `${row.shelf.pillar}/${row.shelf.key}`, row: row.item, page: page ? {path: page.rel, frontMatter: page.fm} : null};
}

export function readGuidance(root, area) {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  return {rules: read('maintenance/rules.md'), playbook: read(`maintenance/playbooks/${area}.md`)};
}

export function briefFor(root, ws, task, {today}) {
  // A learning gap's shelf is the TOOL's shelf; the new resource goes on a
  // Resources shelf, so that shelf's field reference would mislead.
  const targetShelf = task.kind === 'learning-gap' ? null : task.shelf;
  const fieldReference = targetShelf && /^[a-z]+\/[a-z0-9-]+$/.test(targetShelf) && (task.area === 'discover' || task.suggested?.op === 'add')
    ? fieldsFor(root, targetShelf)
    : null;
  // A task with no skeleton is not a change request (a page nothing links to
  // needs a sentence on another page, which a person words).
  const submit = task.suggested
    ? [
      `Write a change request (schema: maintenance/change-request.schema.json; examples: maintenance/examples/). The task's \`suggested\` field is a starting skeleton. Put the task key in the request's \`tasks\` ("tasks": ["${task.key}"]) before you plan: the pull request body is written at apply, and other runs skip a task an open pull request names there.`
        + (task.kind === 'learning-gap' ? ' The new entry goes on a Resources shelf: npm run hub -- fields resources/<shelf> shows what a row there needs.' : ''),
      'npm run hub -- plan <file> --fetch   # what it changes; checks every quote against its page',
      'npm run hub -- apply <file> --fetch --receipt receipt.json   # writes, regenerates, validates, rolls back on failure',
      'Commit the files apply lists and the request itself, as maintenance/requests/<id>.json. The receipt\'s `body` field is the pull request body. Exception (AGENTS.md, step 5): a request that removes personal data stays out of the repository, and you write the body without repeating what was removed.',
    ]
    : [
      'No change request: this is a prose edit, and a person decides its wording. Leave it for them with what you found, or, when a person directs you, edit the page by hand and run npm run check.',
      'Only if you made the edit: open a pull request that names the task key.',
    ];
  return {
    today,
    task,
    record: recordFor(ws, task.id),
    fieldReference,
    submit,
  };
}

export function renderBrief(root, brief) {
  const {rules, playbook} = readGuidance(root, brief.task.area);
  const lines = [
    `# Task ${brief.task.key}`,
    '',
    brief.task.question,
    '',
    `Area: ${brief.task.area} · priority ${brief.task.priority} · today ${brief.today}`,
  ];
  if (brief.record) lines.push('', '## The record now', '', '```json', JSON.stringify(brief.record, null, 2), '```');
  if (brief.task.facts) lines.push('', '## What the worklist saw', '', '```json', JSON.stringify(brief.task.facts, null, 2), '```');
  if (brief.task.suggested) lines.push('', '## A starting skeleton', '', '```json', JSON.stringify(brief.task.suggested, null, 2), '```');
  if (brief.fieldReference) lines.push('', '## The shelf\'s field reference', '', '```json', JSON.stringify({...brief.fieldReference, exemplar: undefined}, null, 2), '```');
  lines.push('', '## How to submit', '', ...brief.submit.map((step, i) => `${i + 1}. ${step}`));
  lines.push('', '---', '', playbook.trim(), '', '---', '', rules.trim());
  return lines.join('\n');
}
