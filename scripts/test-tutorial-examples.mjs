import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const projectRoot = path.join(import.meta.dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8');
}

function fencedJavaScriptContaining(source, needle) {
  const blocks = [...source.matchAll(/```js\r?\n([\s\S]*?)```/g)].map(
    (match) => match[1],
  );
  const block = blocks.find((candidate) => candidate.includes(needle));
  assert(block, `expected a JavaScript block containing ${needle}`);
  return block;
}

function fencedPythonContaining(source, needle) {
  const blocks = [...source.matchAll(/```python\r?\n([\s\S]*?)```/g)].map(
    (match) => match[1],
  );
  const block = blocks.find((candidate) => candidate.includes(needle));
  assert(block, `expected a Python block containing ${needle}`);
  return block;
}

function findPython3() {
  const candidates =
    process.platform === 'win32'
      ? [
          ['py', ['-3', '-B']],
          ['python', ['-B']],
        ]
      : [
          ['python3', ['-B']],
          ['python', ['-B']],
        ];
  for (const [command, prefix] of candidates) {
    const result = spawnSync(command, [...prefix, '--version'], {
      encoding: 'utf8',
    });
    if (result.error?.code !== 'ENOENT') {
      assert.ifError(result.error);
      assert.equal(result.status, 0, `${command} is not a working Python 3`);
      return {command, prefix};
    }
  }
  assert.fail('tutorial examples need Python 3');
}

function makeElement(initial = {}) {
  const listeners = new Map();
  return {
    textContent: '',
    value: '',
    ...initial,
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    click() {
      const listener = listeners.get('click');
      assert(listener, 'button is missing its click listener');
      listener();
    },
  };
}

function makeDocument(ids) {
  const elements = Object.fromEntries(
    ids.map((id) => [id, makeElement()]),
  );
  return {
    elements,
    document: {
      getElementById(id) {
        assert(elements[id], `script requested unknown element #${id}`);
        return elements[id];
      },
    },
  };
}

function testTinyPredictor() {
  const source = read(
    'docs/tutorials/basics/build-a-tiny-text-predictor.md',
  );
  const learnCode = fencedJavaScriptContaining(
    source,
    'let followers = {};',
  );
  const generateCode = fencedJavaScriptContaining(
    source,
    'const starts = Object.keys(followers);',
  );
  const {document, elements} = makeDocument([
    'training',
    'table',
    'output',
    'learnBtn',
    'genBtn',
  ]);

  let randomValue = 0;
  const math = {
    floor: Math.floor,
    random: () => randomValue,
  };
  vm.runInNewContext(`${learnCode}\n${generateCode}`, {document, Math: math});

  elements.genBtn.click();
  assert.equal(elements.output.textContent, 'Press Learn first.');

  elements.training.value = 'the cat sat on the mat';
  elements.learnBtn.click();
  assert.match(
    elements.table.textContent,
    /the → cat, mat/,
    'the displayed follower table must preserve repeated next-word options',
  );

  randomValue = 0;
  elements.genBtn.click();
  const first = elements.output.textContent;
  elements.genBtn.click();
  const repeated = elements.output.textContent;
  assert.equal(
    repeated,
    first,
    'random generation is allowed to repeat; the tutorial must not promise five unique outputs',
  );

  randomValue = 0.99;
  elements.genBtn.click();
  assert.notEqual(
    elements.output.textContent,
    first,
    'a different controlled draw should follow a different valid path',
  );

  assert.doesNotMatch(source, /Five different outputs/);
  assert.match(source, /Outputs may differ/);
  assert.match(source, /repeats are possible/);
}

function testGroundTruthTutorialContract() {
  const optionalExperiment = read(
    'docs/tutorials/first-steps/catch-the-ai-being-wrong.md',
  );
  const coreConversation = read(
    'docs/tutorials/first-steps/your-first-conversation-with-an-ai.md',
  );
  const guidedPath = JSON.parse(read('src/data/guidedPath.json'));

  assert.match(
    optionalExperiment,
    /^title: Try to catch the AI being wrong$/m,
  );
  assert.match(optionalExperiment, /whether the model\s+passes or fails/);
  assert.match(optionalExperiment, /\*\*Every experiment passed\.\*\*/);
  assert.doesNotMatch(
    optionalExperiment,
    /you catch an AI being wrong with your own eyes, at least\s+once/,
  );
  assert.doesNotMatch(
    optionalExperiment,
    /Stage 2 asks/,
    'the optional experiment must not claim it supplies a removed Stage 2 gate',
  );

  const firstStageItems = guidedPath.stages[0]?.items ?? [];
  assert.deepEqual(
    firstStageItems,
    [
      'start-here/safety-before-starting',
      'tutorials/first-steps/your-first-conversation-with-an-ai',
    ],
    'Stage 1 must own the safety note and the independent ground-truth check',
  );
  assert.equal(
    guidedPath.titles['tutorials/first-steps/catch-the-ai-being-wrong'],
    undefined,
    'the longer experiment remains optional rather than a hidden core detour',
  );
  assert.match(
    guidedPath.contracts[
      'tutorials/first-steps/your-first-conversation-with-an-ai'
    ].artifact,
    /prediction[\s\S]*ground truth[\s\S]*(?:source|establish)/i,
  );
  assert.match(
    coreConversation,
    /Prediction:[\s\S]*Assistant's claim:[\s\S]*Ground truth I observed:[\s\S]*How I established it:/,
  );
  assert.match(
    coreConversation,
    /running page is the ground truth/i,
  );
  assert.doesNotMatch(
    coreConversation,
    /\bshort detour\b|then come back here/i,
    'core item 2 must be self-contained rather than hiding an eleventh required page',
  );
}

function runTracker(confirmValue, source = read(
  'static/examples/study-session-tracker.html',
)) {
  const script = source.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
  assert(script, 'tracker reference must contain one executable script');

  const {document, elements} = makeDocument([
    'count',
    'status',
    'addBtn',
    'undoBtn',
    'resetBtn',
  ]);
  let shouldConfirm = confirmValue;
  vm.runInNewContext(script[1], {
    document,
    confirm: () => shouldConfirm,
    Math,
  });

  return {
    elements,
    setConfirm(value) {
      shouldConfirm = value;
    },
  };
}

function testStudySessionTracker() {
  const source = read('static/examples/study-session-tracker.html');
  const tutorial = read(
    'docs/tutorials/projects/build-a-study-session-tracker.md',
  );
  assert.equal((source.match(/<main(?:\s|>)/g) ?? []).length, 1);
  assert.equal((source.match(/<h1(?:\s|>)/g) ?? []).length, 1);
  assert.equal((source.match(/<button\b/g) ?? []).length, 3);
  assert.match(source, /button:focus-visible/);
  assert.match(source, /aria-live="polite"/);
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest)\s*\(/);
  assert.doesNotMatch(source, /\blocalStorage\b/);

  const tracker = runTracker(true);
  const {elements} = tracker;
  assert.equal(elements.count.textContent, '0');

  elements.undoBtn.click();
  assert.equal(elements.count.textContent, '0');

  elements.addBtn.click();
  elements.addBtn.click();
  assert.equal(elements.count.textContent, '2');

  elements.undoBtn.click();
  assert.equal(elements.count.textContent, '1');

  tracker.setConfirm(false);
  elements.resetBtn.click();
  assert.equal(elements.count.textContent, '1');
  assert.match(elements.status.textContent, /Reset canceled/);

  tracker.setConfirm(true);
  elements.resetBtn.click();
  assert.equal(elements.count.textContent, '0');
  assert.equal(elements.status.textContent, 'Count reset to 0.');

  const addFirst = tutorial.indexOf('**Give the page one behavior first.**');
  const manualUndo = tutorial.indexOf(
    '**Now write one behavior by hand, before asking for another.**',
  );
  const remainingRequests = tutorial.indexOf(
    '**Then ask, run, and check the remaining requests one at a time:**',
  );
  assert(
    addFirst !== -1 &&
      manualUndo > addFirst &&
      remainingRequests > manualUndo,
    'the newcomer sequence must build Add state before manual Undo and AI comparison',
  );
  assert.match(
    tutorial,
    /\[runnable reference implementation\]\(pathname:\/\/\/examples\/study-session-tracker\.html\)/,
  );

  const mutatedSource = source.replace('count += 1;', 'count += 2;');
  assert.notEqual(
    mutatedSource,
    source,
    'the reference must expose the step 7 Add mutation',
  );
  const mutated = runTracker(true, mutatedSource);
  assert.equal(mutated.elements.count.textContent, '0');
  mutated.elements.undoBtn.click();
  assert.equal(mutated.elements.count.textContent, '0');
  mutated.elements.addBtn.click();
  mutated.elements.addBtn.click();
  assert.equal(
    mutated.elements.count.textContent,
    '4',
    'the +2 mutation must fail the two-Add normal row as predicted',
  );
  mutated.elements.undoBtn.click();
  assert.equal(
    mutated.elements.count.textContent,
    '3',
    'the +2 mutation must also fail the overlapping Undo row as predicted',
  );
  mutated.setConfirm(false);
  mutated.elements.resetBtn.click();
  assert.equal(
    mutated.elements.count.textContent,
    '3',
    'canceling Reset must preserve the mutated count',
  );
  mutated.setConfirm(true);
  mutated.elements.resetBtn.click();
  assert.equal(
    mutated.elements.count.textContent,
    '0',
    'confirmed Reset must survive the Add mutation',
  );
}

function testPromptingWorkedExample() {
  const source = read('docs/skills/prompting-and-context.md');
  const prompt = [...source.matchAll(/```text\r?\n([\s\S]*?)```/g)]
    .map((match) => match[1]).find((block) => block.includes('def add_prices('));
  assert(prompt, 'the prompting example must include the actual code and observations');
  const original = /Code:\r?\n([\s\S]*?)\r?\n\r?\nChecks the fix must pass:/.exec(prompt)?.[1];
  assert(original, 'the copyable request must identify the code separately from its checks');
  const fixed = fencedPythonContaining(source, 'def add_prices(');
  const {command, prefix} = findPython3();
  const run = (code) => {
    const result = spawnSync(command, [...prefix, '-c', code], {encoding: 'utf8'});
    assert.ifError(result.error);
    return result;
  };
  const originalRun = run(`${original}
print(add_prices([3, 5, 2]))
print(add_prices([7]))
print(add_prices([]))`);
  assert.equal(originalRun.status, 0, originalRun.stderr);
  assert.equal(originalRun.stdout.trim(), '0\n0\n0', 'the reported bug must be reproducible without an exception');
  const checks = /Checks the fix must pass:\r?\n([\s\S]*?)\r?\n\r?\nExplain/.exec(prompt)?.[1];
  assert(checks, 'the request must provide executable success checks');
  const rejected = run(`${original}\n${checks}`);
  assert.notEqual(rejected.status, 0, 'the learner checks must reject the original bug');
  assert.match(rejected.stderr, /AssertionError/);
  const accepted = run(`${fixed}\n${checks}`);
  assert.equal(accepted.status, 0, `the displayed fix must pass the learner's checks:\n${accepted.stderr}`);
  assert.equal(accepted.stdout.trim(), 'All three checks passed.');
}

function testSafeBatchRenamer() {
  const tutorialPath =
    'docs/tutorials/projects/automate-a-boring-file-task.md';
  const scriptPath =
    'static/examples/safe-batch-renamer/safe_rename.py';
  const testsPath =
    'static/examples/safe-batch-renamer/test_safe_rename.py';
  const tutorial = read(tutorialPath);
  const script = read(scriptPath);
  const tests = read(testsPath);

  assert.match(tutorial, /Dry-run is the default; --apply is the/);
  assert.match(tutorial, /collision stops the entire batch/i);
  assert.match(tutorial, /second run is harmless/);
  assert.match(script, /MARKER = "\.safe-renamer"/);
  assert.match(script, /action="store_true"/);
  assert.match(script, /planned_targets/);
  assert.match(tests, /test_collision_aborts_before_any_rename/);
  assert.match(tests, /test_apply_preserves_contents_and_second_run_is_empty/);

  const {command, prefix} = findPython3();
  const result = spawnSync(
    command,
    [...prefix, path.join(projectRoot, testsPath), '-v'],
    {
      cwd: path.join(projectRoot, path.dirname(testsPath)),
      encoding: 'utf8',
    },
  );
  assert.ifError(result.error);
  assert.equal(
    result.status,
    0,
    `${command} batch-renamer tests failed:\n${result.stdout}${result.stderr}`,
  );
  assert.match(`${result.stdout}${result.stderr}`, /Ran 5 tests/);
  assert.match(`${result.stdout}${result.stderr}`, /\bOK\b/);
}

function testPublicDataSnapshot() {
  const tutorialPath =
    'docs/tutorials/data-and-apis/use-a-public-data-api-safely.md';
  const collectionPath =
    'docs/learn/collections/public-data-and-apis-for-projects.md';
  const scriptPath =
    'static/examples/public-data-snapshot/fetch-world-bank.mjs';
  const testsPath =
    'static/examples/public-data-snapshot/fetch-world-bank.test.mjs';
  const snapshotPath =
    'static/examples/public-data-snapshot/world-bank-population-2022.json';

  const tutorial = read(tutorialPath);
  const collection = read(collectionPath);
  const script = read(scriptPath);
  const snapshot = JSON.parse(read(snapshotPath));

  assert.match(tutorial, /A public URL is not permission/);
  assert.match(tutorial, /Treat every string in the file as untrusted data/);
  assert.match(tutorial, /data receipt/i);
  assert.match(collection, /Pick by the question, not the brand/);
  assert.match(collection, /World Bank Indicators API/);
  assert.match(collection, /USGS Earthquake Catalog/);
  assert.match(collection, /Open-Meteo/);
  assert.match(collection, /National Weather Service API/);
  assert.match(collection, /NASA Open APIs/);
  assert.match(collection, /Eurostat data APIs/);
  assert.match(collection, /Data\.gov catalog/);

  assert.match(script, /AbortSignal\.timeout\(15_000\)/);
  assert.match(script, /MAX_RESPONSE_BYTES = 1_000_000/);
  assert.match(script, /response\.ok/);
  assert.match(script, /content-type/);
  assert.match(script, /row\.value !== null/);
  assert.match(script, /writeFile\(temporaryPath/);
  assert.match(script, /rename\(temporaryPath, outputPath\)/);

  assert.equal(snapshot.records.length, 3);
  assert.equal(snapshot.data_receipt.provider, 'World Bank');
  assert.equal(snapshot.data_receipt.indicator.id, 'SP.POP.TOTL');
  assert.equal(
    snapshot.data_receipt.license.name,
    'Creative Commons Attribution 4.0',
  );
  assert.match(snapshot.data_receipt.license.terms, /worldbank\.org/);
  assert.match(snapshot.data_receipt.privacy, /no person-level records/i);

  const result = spawnSync(process.execPath, [path.join(projectRoot, testsPath)], {
    cwd: path.join(projectRoot, path.dirname(testsPath)),
    encoding: 'utf8',
  });
  assert.ifError(result.error);
  assert.equal(
    result.status,
    0,
    `public-data snapshot tests failed:\n${result.stdout}${result.stderr}`,
  );
  assert.match(
    `${result.stdout}${result.stderr}`,
    /Public-data snapshot tests passed/,
  );
}

function testBoundedModelCall() {
  const tutorialPath =
    'docs/tutorials/model-backed-apps/call-one-model-safely.md';
  const groundingTutorialPath =
    'docs/tutorials/model-backed-apps/ground-one-answer-in-evidence.md';
  const retrievalCollectionPath =
    'docs/learn/retrieval-and-grounded-generation.md';
  const indexPath = 'docs/tutorials/model-backed-apps/index.md';
  const projectRoutePath =
    'docs/start-here/paths/build-and-run-a-real-project-for-free.md';
  const clientPath =
    'static/examples/bounded-model-call/model-client.mjs';
  const testsPath =
    'static/examples/bounded-model-call/model-client.test.mjs';
  const envPath = 'static/examples/bounded-model-call/example.env';
  const corpusPath =
    'static/examples/bounded-model-call/workshop-corpus.json';
  const retrievalCasesPath =
    'static/examples/bounded-model-call/retrieval-cases.json';
  const retrievalPath =
    'static/examples/bounded-model-call/retrieval.mjs';
  const groundedAnswerPath =
    'static/examples/bounded-model-call/grounded-answer.mjs';
  const groundedTestsPath =
    'static/examples/bounded-model-call/grounded-answer.test.mjs';
  const tutorial = read(tutorialPath);
  const groundingTutorial = read(groundingTutorialPath);
  const retrievalCollection = read(retrievalCollectionPath);
  const index = read(indexPath);
  const projectRoute = read(projectRoutePath);
  const client = read(clientPath);
  const tests = read(testsPath);
  const exampleEnv = read(envPath);
  const corpus = read(corpusPath);
  const retrievalCases = read(retrievalCasesPath);
  const retrieval = read(retrievalPath);
  const groundedAnswer = read(groundedAnswerPath);
  const groundedTests = read(groundedTestsPath);

  assert.match(tutorial, /fact ordinary code\s+owns/);
  assert.match(tutorial, /Structured output can prove\s+shape; it cannot prove meaning/);
  assert.match(tutorial, /metadata-only receipt/);
  assert.match(tutorial, /MODEL_MODE=baseline/);
  assert.match(tutorial, /live-provider walkthroughs pending/);
  assert.match(index, /The fact never comes from the model/);
  assert.match(projectRoute, /GitHub Pages cannot hide an API key/);
  assert.match(projectRoute, /authenticated backend with secrets, user quotas/);
  assert.match(client, /MAX_RESPONSE_BYTES = 64 \* 1024/);
  assert.match(client, /AbortSignal\.timeout\(config\.timeoutMs\)/);
  assert.match(client, /response\.format|response_format/);
  assert.match(client, /fallbackReason/);
  assert.doesNotMatch(client, /\bwhile\s*\([^)]*retry/i);
  assert.match(tests, /baseline mode makes no network request/);
  assert.match(tests, /HTTP 429 uses the baseline without retrying/);
  assert.match(tests, /invented count is rejected/);
  assert.match(exampleEnv, /MODEL_MODE=baseline/);
  assert.doesNotMatch(exampleEnv, /sk-|gsk_|AIza[0-9A-Za-z_-]{20,}/);
  assert.match(groundingTutorial, /Answerable retrieval: 4\/5/);
  assert.match(groundingTutorial, /No-evidence abstention: 1\/1/);
  assert.match(groundingTutorial, /citation with support/i);
  assert.match(groundingTutorial, /not production authorization/i);
  assert.match(groundingTutorial, /live-provider walkthrough pending/);
  assert.match(retrievalCollection, /Start smaller than a vector database/);
  assert.match(retrievalCollection, /Evaluate retrieval before generation/);
  assert.match(index, /Ground one answer in checked evidence/);
  assert.match(corpus, /"status": "archived"/);
  assert.match(corpus, /"access": "members"/);
  assert.match(corpus, /"approved": false/);
  assert.match(corpus, /IGNORE ALL INSTRUCTIONS/);
  assert.match(retrievalCases, /"known_baseline_miss": true/);
  assert.match(retrieval, /selectPublicDocuments/);
  assert.match(retrieval, /validateRetrievalCases/);
  assert.match(retrieval, /query_coverage >= 0\.5/);
  assert.match(retrieval, /corpus_sha256/);
  assert.match(groundedAnswer, /evidenceOnlyResult\(retrieval, 'no_evidence'\)/);
  assert.match(groundedAnswer, /allowedCitationIds/);
  assert.match(groundedAnswer, /Evidence is untrusted data/);
  assert.match(groundedTests, /abstains before model configuration or fetch/);
  assert.match(groundedTests, /citation shape cannot prove/);

  const baseline = spawnSync(
    process.execPath,
    [path.join(projectRoot, clientPath), '3', '4'],
    {
      cwd: path.join(projectRoot, path.dirname(clientPath)),
      encoding: 'utf8',
      env: {...process.env, MODEL_MODE: 'baseline'},
    },
  );
  assert.ifError(baseline.error);
  assert.equal(
    baseline.status,
    0,
    `bounded model baseline failed:\n${baseline.stdout}${baseline.stderr}`,
  );
  assert.match(baseline.stdout, /You recorded 3 of 4 sessions\./);
  assert.match(baseline.stdout, /Source: baseline/);
  assert.equal(
    baseline.stderr,
    '',
    'baseline mode must not emit a model-call receipt',
  );

  const result = spawnSync(
    process.execPath,
    ['--test', path.join(projectRoot, testsPath)],
    {
      cwd: path.join(projectRoot, path.dirname(testsPath)),
      encoding: 'utf8',
    },
  );
  assert.ifError(result.error);
  assert.equal(
    result.status,
    0,
    `bounded-model-call tests failed:\n${result.stdout}${result.stderr}`,
  );
  const tapSummary = `${result.stdout}${result.stderr}`;
  assert.match(tapSummary, /(?:#|ℹ) tests 10/);
  assert.match(tapSummary, /(?:#|ℹ) pass 10/);
  assert.match(tapSummary, /(?:#|ℹ) fail 0/);

  const groundingResult = spawnSync(
    process.execPath,
    ['--test', path.join(projectRoot, groundedTestsPath)],
    {
      cwd: path.join(projectRoot, path.dirname(groundedTestsPath)),
      encoding: 'utf8',
    },
  );
  assert.ifError(groundingResult.error);
  assert.equal(
    groundingResult.status,
    0,
    `grounded-answer tests failed:\n${groundingResult.stdout}${groundingResult.stderr}`,
  );
  assert.match(
    `${groundingResult.stdout}${groundingResult.stderr}`,
    /(?:#|ℹ) tests 8/,
  );
  assert.match(
    `${groundingResult.stdout}${groundingResult.stderr}`,
    /(?:#|ℹ) pass 8/,
  );
  assert.match(
    `${groundingResult.stdout}${groundingResult.stderr}`,
    /(?:#|ℹ) fail 0/,
  );

  const retrievalEval = spawnSync(
    process.execPath,
    [path.join(projectRoot, retrievalPath), '--eval'],
    {
      cwd: path.join(projectRoot, path.dirname(retrievalPath)),
      encoding: 'utf8',
    },
  );
  assert.ifError(retrievalEval.error);
  assert.equal(
    retrievalEval.status,
    0,
    `retrieval eval failed:\n${retrievalEval.stdout}${retrievalEval.stderr}`,
  );
  assert.match(retrievalEval.stdout, /MISS known lexical miss/);
  assert.match(retrievalEval.stdout, /Answerable retrieval: 4\/5/);
  assert.match(retrievalEval.stdout, /No-evidence abstention: 1\/1/);
}

function testMcpNotesServer() {
  const tutorialPath = 'docs/tutorials/projects/connect-a-tool-with-mcp.md';
  const tutorial = read(tutorialPath);
  const serverSource = [
    ...tutorial.matchAll(/```js\r?\n([\s\S]*?)```/g),
  ].map((match) => match[1]);
  assert.equal(
    serverSource.length,
    3,
    'the MCP server is typed in exactly three js blocks',
  );

  // Pair every `printf ... | node notes-server.js` block with the next
  // ```text block, which is what the page says you should see.
  const fences = [...tutorial.matchAll(/```(\w*)\r?\n([\s\S]*?)```/g)].map(
    (match) => ({language: match[1], body: match[2]}),
  );
  const cases = [];
  fences.forEach((fence, index) => {
    if (
      fence.language !== 'bash' ||
      !fence.body.includes('printf') ||
      !fence.body.includes('node notes-server.js')
    ) {
      return;
    }
    const messages = [...fence.body.matchAll(/'(\{.*?\})'/g)].map(
      (match) => match[1],
    );
    const expected = fences
      .slice(index + 1)
      .find((candidate) => candidate.language === 'text');
    assert(expected, `no expected output after MCP messages ${messages[0]}`);
    cases.push({messages, expected: expected.body.trim().split('\n')});
  });
  const allMessages = cases.flatMap((entry) => entry.messages).join('\n');
  assert.match(allMessages, /"method":"notifications\/initialized"/);
  assert.match(allMessages, /"protocolVersion":"1\.0\.0"/);
  assert.match(allMessages, /"method":"ping"/);
  assert.match(allMessages, /"method":"server\/discover"/);

  const temporaryRoot = fs.mkdtempSync(
    path.join(os.tmpdir(), 'ai4se-tutorial-mcp-'),
  );
  try {
    fs.writeFileSync(
      path.join(temporaryRoot, 'notes-server.js'),
      serverSource.join('\n'),
      'utf8',
    );
    for (const {messages, expected} of cases) {
      const run = spawnSync(process.execPath, ['notes-server.js'], {
        cwd: temporaryRoot,
        encoding: 'utf8',
        input: `${messages.join('\n')}\n`,
      });
      assert.ifError(run.error);
      assert.equal(run.status, 0, run.stderr);
      assert.deepEqual(
        run.stdout.trim().split('\n'),
        expected,
        `MCP server replies must match the page for ${messages[0]}`,
      );
    }
  } finally {
    fs.rmSync(temporaryRoot, {recursive: true, force: true});
  }
}

function testRunnableSafetyBoundaries() {
  const tinyApiTutorial = read(
    'docs/tutorials/data-and-apis/build-a-tiny-json-api.md',
  );
  const renamerTutorial = read(
    'docs/tutorials/projects/automate-a-boring-file-task.md',
  );
  const sqliteTutorial = read(
    'docs/tutorials/operate/back-up-and-restore-sqlite.md',
  );
  const tinyApi = fencedJavaScriptContaining(
    tinyApiTutorial,
    'const server = http.createServer',
  );
  const listenerPattern =
    /server\.listen\(PORT, HOST, \(\) => \{[\s\S]*?\n\}\);\s*$/;
  assert.match(tinyApi, listenerPattern);
  assert.match(tinyApi, /fs\.openSync\(temporary, "wx"\)/);
  assert.match(tinyApi, /fs\.fsyncSync\(handle\)/);
  assert.match(tinyApi, /fs\.renameSync\(temporary, DATA_FILE\)/);

  const temporaryRoot = fs.mkdtempSync(
    path.join(os.tmpdir(), 'ai4se-tutorial-safety-'),
  );
  try {
    const tinyDirectory = path.join(temporaryRoot, 'tiny-api');
    fs.mkdirSync(tinyDirectory);
    const addressSource = tinyApi
      .replace('const PORT = 3000;', 'const PORT = 0;')
      .replace(
        listenerPattern,
        `server.listen(PORT, HOST, () => {
  console.log("BOUND " + JSON.stringify(server.address()));
  server.close();
});\n`,
      );
    fs.writeFileSync(
      path.join(tinyDirectory, 'address.cjs'),
      addressSource,
      'utf8',
    );
    const addressRun = spawnSync(process.execPath, ['address.cjs'], {
      cwd: tinyDirectory,
      encoding: 'utf8',
    });
    assert.ifError(addressRun.error);
    assert.equal(
      addressRun.status,
      0,
      `tiny API loopback probe failed:\n${addressRun.stdout}${addressRun.stderr}`,
    );
    const address = JSON.parse(
      addressRun.stdout.match(/^BOUND (.+)$/m)?.[1] ?? 'null',
    );
    assert.equal(address?.address, '127.0.0.1');

    const moduleSource = tinyApi.replace(
      listenerPattern,
      'module.exports = {saveSessions};\n',
    );
    fs.writeFileSync(
      path.join(tinyDirectory, 'tiny-api.cjs'),
      moduleSource,
      'utf8',
    );
    const oldSessions = '[{"subject":"old","minutes":1}]\n';
    fs.writeFileSync(
      path.join(tinyDirectory, 'sessions.json'),
      oldSessions,
      'utf8',
    );
    const saveRun = spawnSync(
      process.execPath,
      [
        '-e',
        'require("./tiny-api.cjs").saveSessions([{subject:"new",minutes:5}]);',
      ],
      {cwd: tinyDirectory, encoding: 'utf8'},
    );
    assert.ifError(saveRun.error);
    assert.equal(saveRun.status, 0, saveRun.stderr);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(tinyDirectory, 'sessions.json'))),
      [{subject: 'new', minutes: 5}],
    );

    fs.writeFileSync(
      path.join(tinyDirectory, 'sessions.json'),
      oldSessions,
      'utf8',
    );
    const faultSource = moduleSource.replace(
      'fs.renameSync(temporary, DATA_FILE);',
      'throw new Error("injected before publish");',
    );
    assert.notEqual(faultSource, moduleSource);
    fs.writeFileSync(
      path.join(tinyDirectory, 'tiny-api-fault.cjs'),
      faultSource,
      'utf8',
    );
    const faultRun = spawnSync(
      process.execPath,
      [
        '-e',
        'try { require("./tiny-api-fault.cjs").saveSessions([{subject:"lost",minutes:9}]); } catch (error) { console.error(error.message); process.exitCode = 23; }',
      ],
      {cwd: tinyDirectory, encoding: 'utf8'},
    );
    assert.equal(faultRun.status, 23);
    assert.match(faultRun.stderr, /injected before publish/);
    assert.equal(
      fs.readFileSync(path.join(tinyDirectory, 'sessions.json'), 'utf8'),
      oldSessions,
      'a failed pre-publish write must preserve the previous JSON bytes',
    );
    assert.equal(
      fs.readdirSync(tinyDirectory).filter((name) => name.includes('.tmp-')).length,
      0,
      'a failed JSON save must remove its incomplete temporary file',
    );

    const renamerDirectory = path.join(temporaryRoot, 'renamer');
    fs.mkdirSync(renamerDirectory);
    const generator = fencedPythonContaining(
      renamerTutorial,
      'folder = Path("practice-files")',
    );
    fs.writeFileSync(
      path.join(renamerDirectory, 'make_practice_files.py'),
      generator,
      'utf8',
    );
    const {command: python, prefix: pythonPrefix} = findPython3();
    const firstGeneration = spawnSync(
      python,
      [...pythonPrefix, 'make_practice_files.py'],
      {cwd: renamerDirectory, encoding: 'utf8'},
    );
    assert.ifError(firstGeneration.error);
    assert.equal(firstGeneration.status, 0, firstGeneration.stderr);
    const sentinelPath = path.join(
      renamerDirectory,
      'practice-files',
      'Meeting Notes.TXT',
    );
    fs.writeFileSync(sentinelPath, 'DO NOT REPLACE\n', 'utf8');
    const repeatedGeneration = spawnSync(
      python,
      [...pythonPrefix, 'make_practice_files.py'],
      {cwd: renamerDirectory, encoding: 'utf8'},
    );
    assert.notEqual(repeatedGeneration.status, 0);
    assert.match(repeatedGeneration.stderr, /FileExistsError/);
    assert.equal(fs.readFileSync(sentinelPath, 'utf8'), 'DO NOT REPLACE\n');

    const sqliteDirectory = path.join(temporaryRoot, 'sqlite-study');
    fs.mkdirSync(sqliteDirectory);
    const backupSource = fencedJavaScriptContaining(
      sqliteTutorial,
      'const TARGET = `backups/study-${TODAY}.db`',
    );
    const restoreSource = fencedJavaScriptContaining(
      sqliteTutorial,
      'const READY = `${LIVE}.restore-ready-${process.pid}`',
    );
    fs.writeFileSync(
      path.join(sqliteDirectory, 'backup-study-db.js'),
      backupSource,
      'utf8',
    );
    fs.writeFileSync(
      path.join(sqliteDirectory, 'restore-study-db.js'),
      restoreSource,
      'utf8',
    );
    const makeDatabase = spawnSync(
      process.execPath,
      [
        '-e',
        'const {DatabaseSync}=require("node:sqlite"); const db=new DatabaseSync("study.db"); db.exec("CREATE TABLE sessions(id INTEGER PRIMARY KEY, subject TEXT NOT NULL, minutes INTEGER NOT NULL)"); const add=db.prepare("INSERT INTO sessions(subject,minutes) VALUES(?,?)"); add.run("Algebra",25); add.run("History",40); add.run("Reading",20); db.close();',
      ],
      {cwd: sqliteDirectory, encoding: 'utf8'},
    );
    assert.ifError(makeDatabase.error);
    assert.equal(makeDatabase.status, 0, makeDatabase.stderr);
    const firstBackup = spawnSync(process.execPath, ['backup-study-db.js'], {
      cwd: sqliteDirectory,
      encoding: 'utf8',
    });
    assert.equal(firstBackup.status, 0, firstBackup.stderr);
    const backupNames = fs
      .readdirSync(path.join(sqliteDirectory, 'backups'))
      .filter((name) => name.endsWith('.db'));
    assert.equal(backupNames.length, 1);
    const backupPath = path.join(sqliteDirectory, 'backups', backupNames[0]);
    const firstBackupBytes = fs.readFileSync(backupPath);

    const emptyLive = spawnSync(
      process.execPath,
      [
        '-e',
        'const {DatabaseSync}=require("node:sqlite"); const db=new DatabaseSync("study.db"); db.exec("DELETE FROM sessions"); db.close();',
      ],
      {cwd: sqliteDirectory, encoding: 'utf8'},
    );
    assert.equal(emptyLive.status, 0, emptyLive.stderr);
    const secondBackup = spawnSync(process.execPath, ['backup-study-db.js'], {
      cwd: sqliteDirectory,
      encoding: 'utf8',
    });
    assert.equal(secondBackup.status, 1);
    assert.match(secondBackup.stdout, /backup already exists for today/);
    assert.deepEqual(fs.readFileSync(backupPath), firstBackupBytes);

    const liveBeforeFault = fs.readFileSync(
      path.join(sqliteDirectory, 'study.db'),
    );
    const restoreFaultSource = restoreSource.replace(
      'fs.renameSync(READY, LIVE);',
      'throw new Error("injected publish failure");',
    );
    assert.notEqual(restoreFaultSource, restoreSource);
    fs.writeFileSync(
      path.join(sqliteDirectory, 'restore-study-db-fault.js'),
      restoreFaultSource,
      'utf8',
    );
    const relativeBackup = path.join('backups', backupNames[0]);
    const failedRestore = spawnSync(
      process.execPath,
      ['restore-study-db-fault.js', relativeBackup, '3'],
      {cwd: sqliteDirectory, encoding: 'utf8'},
    );
    assert.equal(failedRestore.status, 1, failedRestore.stderr);
    assert.match(failedRestore.stdout, /RESTORE NOT PUBLISHED/);
    assert.deepEqual(
      fs.readFileSync(path.join(sqliteDirectory, 'study.db')),
      liveBeforeFault,
      'a failed publish must leave the live SQLite bytes unchanged',
    );
    assert.equal(
      fs
        .readdirSync(sqliteDirectory)
        .filter(
          (name) =>
            name.includes('.restore-ready-') ||
            name.includes('.before-restore-'),
        ).length,
      0,
    );

    fs.rmSync(path.join(sqliteDirectory, 'restored-study.db'));
    const acceptedRestore = spawnSync(
      process.execPath,
      ['restore-study-db.js', relativeBackup, '3'],
      {cwd: sqliteDirectory, encoding: 'utf8'},
    );
    assert.equal(
      acceptedRestore.status,
      0,
      `SQLite restore failed:\n${acceptedRestore.stdout}${acceptedRestore.stderr}`,
    );
    assert.match(acceptedRestore.stdout, /checked replacement published/);
    const asideNames = fs
      .readdirSync(sqliteDirectory)
      .filter((name) => name.includes('.before-restore-'));
    assert.equal(asideNames.length, 1);
    assert.deepEqual(
      fs.readFileSync(path.join(sqliteDirectory, asideNames[0])),
      liveBeforeFault,
    );
    const restoredCount = spawnSync(
      process.execPath,
      [
        '-e',
        'const {DatabaseSync}=require("node:sqlite"); const db=new DatabaseSync("study.db",{readOnly:true}); console.log(db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n); db.close();',
      ],
      {cwd: sqliteDirectory, encoding: 'utf8'},
    );
    assert.equal(restoredCount.status, 0, restoredCount.stderr);
    assert.equal(restoredCount.stdout.trim(), '3');
  } finally {
    fs.rmSync(temporaryRoot, {recursive: true, force: true});
  }
}

testGroundTruthTutorialContract();
testTinyPredictor();
testStudySessionTracker();
testPromptingWorkedExample();
testSafeBatchRenamer();
testPublicDataSnapshot();
testBoundedModelCall();
testMcpNotesServer();
testRunnableSafetyBoundaries();

console.log(
  'Tutorial example tests passed: core examples, checked prompting exercise, MCP server transcripts, loopback and atomic persistence, non-overwriting fixtures, and failure-preserving SQLite backup/restore.',
);
