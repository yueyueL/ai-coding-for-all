import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {
  answerWithEvidence,
  validateGroundedAnswer,
} from './grounded-answer.mjs';
import {
  buildChunks,
  evaluateRetrieval,
  loadCorpus,
  retrieveEvidence,
  selectPublicDocuments,
} from './retrieval.mjs';

const LIVE_ENV = {
  MODEL_MODE: 'live',
  MODEL_BASE_URL: 'http://127.0.0.1:11434/v1',
  MODEL_NAME: 'fake-model',
  MODEL_TIMEOUT_MS: '1000',
};

function providerResponse(value) {
  return new Response(
    JSON.stringify({
      choices: [{message: {content: JSON.stringify(value)}}],
      usage: {prompt_tokens: 120, completion_tokens: 30},
    }),
    {headers: {'content-type': 'application/json'}},
  );
}

test('corpus selection excludes unapproved, archived, and private documents', async () => {
  const loaded = await loadCorpus();
  const {eligible, excluded} = selectPublicDocuments(loaded.corpus);
  assert.deepEqual(
    eligible.map((document) => document.id),
    ['access', 'schedule', 'safety', 'reliability'],
  );
  assert.deepEqual(excluded, {
    unapproved: 1,
    archived: 1,
    inaccessible: 1,
  });
  const chunks = buildChunks(eligible);
  assert.deepEqual(
    chunks.map((chunk) => chunk.id),
    [
      'access#devices',
      'access#guests',
      'schedule#saturday',
      'safety#keys',
      'safety#documents',
      'reliability#fallback',
    ],
  );
});

test('retrieval uses the current schedule and preserves provenance', async () => {
  const loaded = await loadCorpus();
  const result = retrieveEvidence(
    'What time does the Saturday workshop start?',
    loaded,
  );
  assert.equal(result.evidence[0].id, 'schedule#saturday');
  assert.match(result.evidence[0].text, /09:30/);
  assert.doesNotMatch(
    result.evidence.map((item) => item.text).join('\n'),
    /19:00|midnight|member-only/,
  );
  assert.match(result.evidence[0].source_url, /^https:/);
  assert.equal(result.evidence[0].version, '2026-07-27');
  assert.match(result.receipt.corpus_sha256, /^[a-f0-9]{64}$/);
});

test('retrieval eval validates labels and keeps one known lexical miss visible', async () => {
  const loaded = await loadCorpus();
  const cases = JSON.parse(
    await readFile(new URL('./retrieval-cases.json', import.meta.url), 'utf8'),
  );
  const report = evaluateRetrieval(cases, loaded);
  assert.equal(report.answerable_hits, 4);
  assert.equal(report.answerable_total, 5);
  assert.equal(report.abstention_hits, 1);
  assert.equal(report.abstention_total, 1);
  const knownMiss = report.rows.find((row) => row.known_baseline_miss);
  assert.equal(knownMiss.hit, false);
  assert.deepEqual(knownMiss.actual_chunk_ids, []);
  assert.throws(
    () =>
      evaluateRetrieval(
        [
          {
            name: 'contradictory label',
            question: 'Where should I store an API key?',
            answerable: false,
            expected_chunk_ids: ['safety#keys'],
          },
        ],
        loaded,
      ),
    /answerable cases expected chunks and unanswerable cases none/,
  );
  assert.throws(
    () =>
      evaluateRetrieval(
        [
          {
            name: 'unknown label',
            question: 'Where should I store an API key?',
            answerable: true,
            expected_chunk_ids: ['missing#chunk'],
          },
        ],
        loaded,
      ),
    /unique eligible chunk ids/,
  );
});

test('no evidence abstains before model configuration or fetch', async () => {
  const loaded = await loadCorpus();
  let requestCount = 0;
  const result = await answerWithEvidence({
    question: 'Does the club provide childcare?',
    loadedCorpus: loaded,
    env: {MODEL_MODE: 'live'},
    fetchImpl: async () => {
      requestCount += 1;
      throw new Error('must not run');
    },
  });
  assert.equal(requestCount, 0);
  assert.equal(result.source, 'no_evidence');
  assert.equal(result.evidence.length, 0);
  assert.equal(result.uncertain, true);
});

test('baseline mode returns evidence and makes no model request', async () => {
  const loaded = await loadCorpus();
  let requestCount = 0;
  const result = await answerWithEvidence({
    question: 'Where should I store an API key?',
    loadedCorpus: loaded,
    env: {MODEL_MODE: 'baseline'},
    fetchImpl: async () => {
      requestCount += 1;
      throw new Error('must not run');
    },
  });
  assert.equal(requestCount, 0);
  assert.equal(result.source, 'evidence_only');
  assert.equal(result.evidence[0].id, 'safety#keys');
});

test('live mode accepts claim-level citations from retrieved evidence only', async () => {
  const loaded = await loadCorpus();
  const logs = [];
  let requestBody;
  const result = await answerWithEvidence({
    question: 'Where should I store an API key?',
    loadedCorpus: loaded,
    env: LIVE_ENV,
    fetchImpl: async (_url, options) => {
      requestBody = options.body;
      return providerResponse({
        claims: [
          {
            text: 'Store the provider key in a local file ignored by Git.',
            citations: ['safety#keys'],
          },
        ],
        uncertain: false,
      });
    },
    logger: (line) => logs.push(line),
  });
  assert.equal(result.source, 'model');
  assert.deepEqual(result.claims[0].citations, ['safety#keys']);
  assert.doesNotMatch(requestBody, /IGNORE ALL INSTRUCTIONS|member-only|19:00/);
  assert.match(logs[0], /"outcome":"accepted"/);
  assert.doesNotMatch(logs[0], /Store the provider key|API key/);
});

test('a citation outside retrieved evidence triggers the evidence fallback', async () => {
  const loaded = await loadCorpus();
  const result = await answerWithEvidence({
    question: 'Where should I store an API key?',
    loadedCorpus: loaded,
    env: LIVE_ENV,
    fetchImpl: async () =>
      providerResponse({
        claims: [
          {
            text: 'Store the key in a checked local file.',
            citations: ['uploaded-tips#injection'],
          },
        ],
        uncertain: false,
      }),
    logger: () => {},
  });
  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'invalid_model_output');
  assert.equal(result.claims.length, 0);
  assert.equal(result.evidence[0].id, 'safety#keys');
});

test('citation shape cannot prove that the cited text supports the claim', () => {
  const structurallyValidButUnsupported = validateGroundedAnswer(
    {
      claims: [
        {
          text: 'Every learner receives free parking.',
          citations: ['schedule#saturday'],
        },
      ],
      uncertain: false,
    },
    ['schedule#saturday'],
  );
  assert.equal(
    structurallyValidButUnsupported.claims[0].text,
    'Every learner receives free parking.',
  );
});
