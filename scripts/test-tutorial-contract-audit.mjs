import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  auditTutorialDirectory,
  auditTutorialSource,
  isRealTutorialPath,
  sideEffectSignals,
  splitMarkdown,
  validateDecisions,
} from './lib/tutorial-contract-audit.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const docsRoot = path.join(projectRoot, 'docs');
const cli = path.join(projectRoot, 'scripts', 'audit-tutorial-contracts.mjs');

function decisionMap(sourcePath, entries) {
  return validateDecisions(
    {
      version: 1,
      policy: 'Synthetic reviewed evidence used to exercise audit semantics safely.',
      reviews: entries,
    },
    new Set([sourcePath]),
  );
}

function walkMarkdown(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdown(fullPath);
    return /\.mdx?$/.test(entry.name) ? [fullPath] : [];
  });
}

function treeHash(directory) {
  const hash = crypto.createHash('sha256');
  for (const file of walkMarkdown(directory).sort()) {
    hash.update(path.relative(directory, file));
    hash.update('\0');
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex');
}

const completePath = 'tutorials/example/complete.md';
const complete = `---
tutorial_status: experimental
---

**Result:** a local result file you can open and inspect · **Prerequisites:** none

## 1. Create the practice file

\`\`\`bash
printf 'ok\\n' > result.txt
\`\`\`

**You should see:** the word ok in result.txt.

This activity keeps only result.txt as its intended artifact.

## If something goes wrong

Delete the practice file and repeat the command from a clean folder.

## What you learned

The result is observable.

## Next step

Open the inspected file and explain what produced it.
`;
const completeDecisions = decisionMap(completePath, [
  {
    path: completePath,
    facet: 'cleanupRisk',
    decision: 'not-applicable',
    evidence: ['This activity keeps only result.txt as its intended artifact.'],
    reason: 'The synthetic activity retains one declared practice artifact and has no detected external side effect.',
  },
]);
const completeAudit = auditTutorialSource(complete, completePath, completeDecisions);
for (const [facet, result] of Object.entries(completeAudit.facets)) {
  assert(
    ['present', 'not-applicable'].includes(result.status),
    `${facet} should have direct or reviewed evidence`,
  );
  assert(Number.isInteger(result.line), `${facet} evidence should name a line`);
}

const emptyMarkers = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:**

## What you need

## 1. Start

**You should see:**

## If something goes wrong

## Next step
`,
  'tutorials/example/empty.md',
);
assert.equal(emptyMarkers.facets.goal.status, 'missing');
assert.equal(emptyMarkers.facets.prerequisites.status, 'review');
assert.equal(emptyMarkers.facets.artifact.status, 'missing');
assert.equal(emptyMarkers.facets.successEvidence.status, 'review');
assert.equal(emptyMarkers.facets.recovery.status, 'review');
assert.equal(emptyMarkers.facets.nextStep.status, 'review');

const vague = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** learn how a model makes an answer · **Prerequisites:** none

**You should see:** looks good.

## If something goes wrong

Try again.

## Next step

Learn more.
`,
  'tutorials/example/vague.md',
);
assert.equal(vague.facets.artifact.status, 'missing');
assert.equal(vague.facets.successEvidence.status, 'review');
assert.equal(vague.facets.recovery.status, 'review');
assert.equal(vague.facets.nextStep.status, 'review');

const genericAssurance = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** a local practice file you can inspect · **Prerequisites:** none

**You should see:** the expected result appears.

## If something goes wrong

Please simply try it again.

## Next step

Please read another page now.
`,
  'tutorials/example/generic-assurance.md',
);
assert.equal(genericAssurance.facets.successEvidence.status, 'review');
assert.equal(genericAssurance.facets.recovery.status, 'review');
assert.equal(genericAssurance.facets.recovery.kind, 'recovery-section-generic');
assert.equal(genericAssurance.facets.nextStep.status, 'review');
assert.equal(genericAssurance.facets.nextStep.kind, 'next-step-section-generic');

const fencedSpoof = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** a runnable local file you can inspect · **Prerequisites:** none

\`\`\`md
**You should see:** a passing result.
## If something goes wrong
Delete it.
## Next step
Open it.
\`\`\`
`,
  'tutorials/example/fenced-spoof.md',
);
assert.equal(fencedSpoof.facets.successEvidence.status, 'missing');
assert.equal(fencedSpoof.facets.recovery.status, 'missing');
assert.equal(fencedSpoof.facets.nextStep.status, 'missing');

const outputAfterMarker = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** a runnable local test file · **Prerequisites:** none

**You should see:**

\`\`\`text
PASS 3/3
\`\`\`

## If something goes wrong

Restore the supplied known-good file and run the test again.

## Next step

Add one failing case and predict its exact output first.
`,
  'tutorials/example/output.md',
);
assert.equal(outputAfterMarker.facets.successEvidence.status, 'present');
assert.equal(outputAfterMarker.facets.successEvidence.kind, 'observable-checkpoint-with-output');

const emptyTable = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** a runnable local test file · **Prerequisites:** none

| Check | Expected |
| --- | --- |

## If something goes wrong

Restore the supplied known-good file and run the test again.

## Next step

Add one failing case and predict its exact output first.
`,
  'tutorials/example/table.md',
);
assert.equal(emptyTable.facets.successEvidence.status, 'review');
assert.equal(emptyTable.facets.successEvidence.kind, 'empty-check-table');

const earlyCheckpoint = auditTutorialSource(
  `---
tutorial_status: experimental
---

**Result:** a tested local program file · **Prerequisites:** none

## 1. Create a folder

**You should see:** an empty folder before you start.

## 2. Build the program

Write and run the complete program here.

## If something goes wrong

Restore the supplied known-good program and run it again.

## Next step

Add one failing test and predict its exact output first.
`,
  'tutorials/example/early.md',
);
assert.equal(earlyCheckpoint.facets.successEvidence.status, 'review');
assert.equal(earlyCheckpoint.facets.successEvidence.kind, 'early-observable-checkpoint');

const naturalPath = 'tutorials/example/natural.md';
const naturalSource = `---
tutorial_status: experimental
---

**Result:** a changed local program file you can inspect · **Prerequisites:** none

Run the new version. Confirm two things: your change happened, AND nothing else broke.

## If something goes wrong

Restore the supplied known-good program and run it again.

## Next step

Record the accepted diff and the command that proved it.
`;
const naturalDecisions = decisionMap(naturalPath, [
  {
    path: naturalPath,
    facet: 'successEvidence',
    decision: 'present',
    evidence: [
      'Run the new version. Confirm two things: your change happened, AND nothing else broke.',
    ],
    reason: 'The natural-language checkpoint couples an executed action to an observable change and regression invariant.',
  },
]);
const naturalAudit = auditTutorialSource(naturalSource, naturalPath, naturalDecisions);
assert.equal(naturalAudit.facets.successEvidence.status, 'present');
assert.equal(naturalAudit.facets.successEvidence.kind, 'reviewed-prose');

const virtualWorld = splitMarkdown(`\`\`\`js
world.files.writeFile('greet.js', 'ok');
function writeFile(name, value) { world.files[name] = value; }
\`\`\``);
assert.deepEqual(sideEffectSignals(virtualWorld), []);

const outputOnly = splitMarkdown(`\`\`\`text
git push succeeded
npm install complete
\`\`\`

Do not open a pull request.`);
assert.deepEqual(sideEffectSignals(outputOnly), []);

const publicActionFalsePositives = splitMarkdown(`Create a folder named public-data-snapshot.

[Publish with GitHub Pages](./publish-with-github-pages.md) is a separate tutorial.`);
assert.deepEqual(sideEffectSignals(publicActionFalsePositives), []);

const publicActions = splitMarkdown(`## Turn on Pages

Open the pull request after checking the diff.

Publish it with the documented route, then submit on the official site.`);
assert.deepEqual(sideEffectSignals(publicActions), ['public-action']);

const destructive = splitMarkdown(`\`\`\`bash
truncate -s 0 important.db
\`\`\``);
assert.deepEqual(sideEffectSignals(destructive), ['filesystem-or-repository']);

const sideEffectMatrix = splitMarkdown(`\`\`\`js
localStorage.setItem('key', 'value');
require('node:http').createServer(() => {}).listen(3000);
const value = process.env.MODEL_API_KEY;
\`\`\`

\`\`\`bash
git push origin topic
\`\`\`

Ask consent before the feedback session.`);
assert.deepEqual(sideEffectSignals(sideEffectMatrix), [
  'browser-storage',
  'local-server',
  'credential-or-network',
  'public-action',
  'human-participation',
]);

const recurring = splitMarkdown(`GitHub Actions runs this scheduled workflow.

\`\`\`yaml
on:
  schedule:
    - cron: "17 8 * * *"
\`\`\``);
assert.deepEqual(sideEffectSignals(recurring), ['recurring-automation']);

const contradictionPath = 'tutorials/example/contradiction.md';
const contradictionSource = `---
tutorial_status: experimental
---

**Result:** a local database file you can inspect · **Prerequisites:** none

This activity changes nothing outside its intended note.

\`\`\`bash
truncate -s 0 important.db
\`\`\`
`;
const contradictionDecision = decisionMap(contradictionPath, [
  {
    path: contradictionPath,
    facet: 'cleanupRisk',
    decision: 'not-applicable',
    evidence: ['This activity changes nothing outside its intended note.'],
    reason: 'The synthetic review claims the activity has no durable side effect for the contradiction control.',
  },
]);
const contradiction = auditTutorialSource(
  contradictionSource,
  contradictionPath,
  contradictionDecision,
);
assert.equal(contradiction.facets.cleanupRisk.status, 'review');
assert.equal(contradiction.facets.cleanupRisk.kind, 'contradictory-not-applicable');

const stalePath = 'tutorials/example/stale.md';
const staleSource = `---
tutorial_status: experimental
---

**Result:** a local note file you can inspect · **Prerequisites:** none

Visible learner evidence appears here.
`;
const staleDecision = decisionMap(stalePath, [
  {
    path: stalePath,
    facet: 'cleanupRisk',
    decision: 'not-applicable',
    evidence: ['Evidence that no longer exists in the current tutorial.'],
    reason: 'The synthetic review intentionally points at stale text to exercise review fallback.',
  },
]);
assert.equal(
  auditTutorialSource(staleSource, stalePath, staleDecision).facets.cleanupRisk.kind,
  'stale-reviewed-evidence',
);

const ambiguousPath = 'tutorials/example/ambiguous.md';
const repeated = 'This repeated learner-facing sentence is deliberately ambiguous.';
const ambiguousSource = `---
tutorial_status: experimental
---

**Result:** a local note file you can inspect · **Prerequisites:** none

${repeated}

${repeated}
`;
const ambiguousDecision = decisionMap(ambiguousPath, [
  {
    path: ambiguousPath,
    facet: 'cleanupRisk',
    decision: 'not-applicable',
    evidence: [repeated],
    reason: 'The synthetic review intentionally repeats one snippet to exercise ambiguity handling.',
  },
]);
assert.equal(
  auditTutorialSource(ambiguousSource, ambiguousPath, ambiguousDecision).facets
    .cleanupRisk.kind,
  'ambiguous-reviewed-evidence',
);

const hiddenPath = 'tutorials/example/hidden.md';
const hiddenSnippet = 'Hidden reviewed evidence must never authorize a decision.';
const hiddenSource = `---
tutorial_status: experimental
---

**Result:** a local note file you can inspect · **Prerequisites:** none

<!-- ${hiddenSnippet} -->

\`\`\`md
${hiddenSnippet}
\`\`\`
`;
const hiddenDecision = decisionMap(hiddenPath, [
  {
    path: hiddenPath,
    facet: 'cleanupRisk',
    decision: 'not-applicable',
    evidence: [hiddenSnippet],
    reason: 'The synthetic decision confirms hidden or fenced snippets cannot authorize a semantic review.',
  },
]);
assert.equal(
  auditTutorialSource(hiddenSource, hiddenPath, hiddenDecision).facets.cleanupRisk.kind,
  'stale-reviewed-evidence',
);

assert.throws(
  () =>
    validateDecisions(
      {
        version: 1,
        policy: 'Malformed orphan decision used by the synthetic negative control.',
        reviews: [
          {
            path: 'tutorials/example/orphan.md',
            facet: 'cleanupRisk',
            decision: 'not-applicable',
            evidence: ['A sufficiently specific but orphaned evidence snippet.'],
            reason: 'This entry intentionally names a path outside the real tutorial set.',
          },
        ],
      },
      new Set([naturalPath]),
    ),
  /unknown real tutorial/,
);
assert.throws(
  () =>
    validateDecisions(
      {
        version: 1,
        policy: 'Malformed duplicate decision used by the synthetic negative control.',
        reviews: [
          {
            path: naturalPath,
            facet: 'successEvidence',
            decision: 'present',
            evidence: ['A first sufficiently specific evidence sentence.'],
            reason: 'This first entry intentionally collides with the second review entry.',
          },
          {
            path: naturalPath,
            facet: 'successEvidence',
            decision: 'present',
            evidence: ['A second sufficiently specific evidence sentence.'],
            reason: 'This second entry intentionally collides with the first review entry.',
          },
        ],
      },
      new Set([naturalPath]),
    ),
  /duplicates/,
);
assert.throws(
  () =>
    validateDecisions(
      {
        version: 1,
        policy: 'Malformed facet decision used by the synthetic negative control.',
        reviews: [
          {
            path: naturalPath,
            facet: 'goal',
            decision: 'not-applicable',
            evidence: ['A sufficiently specific evidence sentence for this invalid decision.'],
            reason: 'Goal evidence is intrinsic to a real tutorial and cannot be not applicable.',
          },
        ],
      },
      new Set([naturalPath]),
    ),
  /allowed only for cleanupRisk/,
);

assert.equal(isRealTutorialPath('tutorials/basics/example.md'), true);
assert.equal(isRealTutorialPath('tutorials/basics/index.md'), false);
assert.equal(
  isRealTutorialPath('tutorials/projects/example-evidence-packet.md'),
  false,
);

const tutorialTree = path.join(docsRoot, 'tutorials');
const allPaths = walkMarkdown(tutorialTree)
  .map((file) => path.relative(docsRoot, file).split(path.sep).join('/'))
  .sort();
const expectedReal = allPaths.filter(isRealTutorialPath);
const expectedExcluded = allPaths.filter((entry) => !isRealTutorialPath(entry));
const beforeHash = treeHash(tutorialTree);
const report = auditTutorialDirectory(docsRoot);
const secondReport = auditTutorialDirectory(docsRoot);
assert.deepEqual(report, secondReport, 'the report must be byte-order deterministic');
assert.deepEqual(
  report.tutorials.map((tutorial) => tutorial.path),
  expectedReal,
);
assert.deepEqual(report.excluded, expectedExcluded);
assert.equal(report.tutorialCount, expectedReal.length);
assert.equal(report.excludedCount, expectedExcluded.length);
assert.equal(treeHash(tutorialTree), beforeHash, 'the audit must not change tutorial files');
const independentWords = expectedReal.reduce((total, relativePath) => {
  const source = fs.readFileSync(path.join(docsRoot, relativePath), 'utf8');
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  return total + (body.match(/\S+/g)?.length ?? 0);
}, 0);
assert.equal(report.totalWordCount, independentWords);

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tutorial-contract-audit-'));
try {
  const tempDocs = path.join(tempRoot, 'docs', 'tutorials', 'example');
  const tempFixtures = path.join(tempRoot, 'scripts', 'fixtures');
  fs.mkdirSync(tempDocs, {recursive: true});
  fs.mkdirSync(tempFixtures, {recursive: true});
  fs.writeFileSync(
    path.join(tempDocs, 'gap.md'),
    `---\ntutorial_status: experimental\n---\n\n**Result:** a file\n`,
  );
  fs.writeFileSync(
    path.join(tempFixtures, 'tutorial-contract-decisions.json'),
    JSON.stringify({
      version: 1,
      policy: 'Empty reviewed-decision fixture for the advisory CLI content-gap control.',
      reviews: [],
    }),
  );
  const advisory = spawnSync(process.execPath, [cli, '--json'], {
    cwd: tempRoot,
    encoding: 'utf8',
  });
  assert.equal(advisory.status, 0, advisory.stderr);
  const advisoryReport = JSON.parse(advisory.stdout);
  assert(
    Object.values(advisoryReport.tutorials[0].facets).some(
      (facet) => facet.status === 'missing' || facet.status === 'review',
    ),
  );

  fs.writeFileSync(
    path.join(tempFixtures, 'tutorial-contract-decisions.json'),
    '{not-json',
  );
  const malformedConfig = spawnSync(process.execPath, [cli, '--json'], {
    cwd: tempRoot,
    encoding: 'utf8',
  });
  assert.equal(malformedConfig.status, 1);
  assert.match(malformedConfig.stderr, /^audit:tutorial-contracts:/);
  assert.doesNotMatch(malformedConfig.stderr, /\n\s+at /);
} finally {
  fs.rmSync(tempRoot, {recursive: true, force: true});
}

const jsonRun = spawnSync(process.execPath, [cli, '--json'], {
  cwd: projectRoot,
  encoding: 'utf8',
});
const jsonRunAgain = spawnSync(process.execPath, [cli, '--json'], {
  cwd: projectRoot,
  encoding: 'utf8',
});
assert.equal(jsonRun.status, 0, jsonRun.stderr);
assert.equal(jsonRun.stdout, jsonRunAgain.stdout, 'JSON output must be deterministic');

const malformedArg = spawnSync(process.execPath, [cli, '--wat'], {
  cwd: projectRoot,
  encoding: 'utf8',
});
assert.equal(malformedArg.status, 1);
assert.match(malformedArg.stderr, /^audit:tutorial-contracts:/);
assert.doesNotMatch(malformedArg.stderr, /\n\s+at /);

console.log(
  `tutorial contract audit tests passed: ${report.tutorialCount} real tutorials, ${report.excludedCount} exclusions, structured/semantic evidence, side-effect controls, deterministic read-only CLI.`,
);
