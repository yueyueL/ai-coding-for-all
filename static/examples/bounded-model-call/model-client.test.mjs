import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  ConfigurationError,
  loadConfiguration,
  runEncouragement,
} from './model-client.mjs';

const FAKE_BASE_URL = 'http://127.0.0.1:11434/v1';

function liveEnv(overrides = {}) {
  return {
    MODEL_MODE: 'live',
    MODEL_BASE_URL: FAKE_BASE_URL,
    MODEL_NAME: 'fake-model',
    MODEL_TIMEOUT_MS: '1000',
    ...overrides,
  };
}

function providerJson(encouragement, usage) {
  return JSON.stringify({
    choices: [
      {
        message: {
          content:
            typeof encouragement === 'string'
              ? JSON.stringify({encouragement})
              : encouragement,
        },
      },
    ],
    usage,
  });
}

function jsonResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {'content-type': 'application/json'},
  });
}

test('baseline mode makes no network request', async () => {
  let requestCount = 0;
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: {MODEL_MODE: 'baseline'},
    fetchImpl: async () => {
      requestCount += 1;
      throw new Error('must not run');
    },
  });

  assert.equal(requestCount, 0);
  assert.equal(result.fact, 'You recorded 3 of 4 sessions.');
  assert.equal(result.source, 'baseline');
});

test('accepts one checked field and records only a metadata receipt', async () => {
  const logs = [];
  const requests = [];
  const secret = 'not-a-real-secret';
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv({MODEL_API_KEY: secret}),
    fetchImpl: async (url, options) => {
      requests.push({url: String(url), options});
      return jsonResponse(
        providerJson('Nice work making time to learn.', {
          prompt_tokens: 41,
          completion_tokens: 9,
        }),
      );
    },
    logger: (line) => logs.push(line),
  });

  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    'http://127.0.0.1:11434/v1/chat/completions',
  );
  assert.equal(requests[0].options.method, 'POST');
  assert.equal(requests[0].options.headers.authorization, `Bearer ${secret}`);
  assert.equal(result.source, 'model');
  assert.equal(result.encouragement, 'Nice work making time to learn.');
  assert.equal(logs.length, 1);
  assert.doesNotMatch(logs[0], new RegExp(secret));
  assert.doesNotMatch(logs[0], /Nice work|sessions/);
  assert.match(logs[0], /"outcome":"accepted"/);
  assert.match(logs[0], /"input_tokens":41/);
  assert.match(logs[0], /"output_tokens":9/);
});

test('invalid model JSON uses the deterministic fallback', async () => {
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv(),
    fetchImpl: async () =>
      jsonResponse(
        JSON.stringify({
          choices: [{message: {content: 'not JSON'}}],
        }),
      ),
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'invalid_model_json');
  assert.match(result.encouragement, /Decide what fits you next/);
});

test('a plausible-shaped output with an invented count is rejected', async () => {
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv(),
    fetchImpl: async () =>
      jsonResponse(providerJson('You completed 9 sessions—keep going!')),
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'invalid_model_output');
});

test('HTTP 429 uses the baseline without retrying', async () => {
  let requestCount = 0;
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv(),
    fetchImpl: async () => {
      requestCount += 1;
      return jsonResponse('{"error":"rate limited"}', 429);
    },
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'http_429');
  assert.equal(requestCount, 1);
});

test('timeout uses the baseline', async () => {
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv({MODEL_TIMEOUT_MS: '100'}),
    fetchImpl: async (_url, options) =>
      new Promise((_resolve, reject) => {
        const keepAlive = setTimeout(
          () => reject(new Error('timeout signal did not fire')),
          1000,
        );
        options.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(keepAlive);
            reject(options.signal.reason);
          },
          {once: true},
        );
      }),
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'timeout');
});

test('oversized response uses the baseline', async () => {
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv(),
    fetchImpl: async () =>
      jsonResponse(
        providerJson(JSON.stringify({encouragement: 'x'.repeat(70_000)})),
      ),
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'response_too_large');
});

test('unexpected content type uses the baseline', async () => {
  const result = await runEncouragement({
    sessions: 3,
    goal: 4,
    env: liveEnv(),
    fetchImpl: async () =>
      new Response('<html>not the model API</html>', {
        headers: {'content-type': 'text/html'},
      }),
    logger: () => {},
  });

  assert.equal(result.source, 'fallback');
  assert.equal(result.fallbackReason, 'unexpected_content_type');
});

test('unsafe or incomplete live configuration stops before fetch', () => {
  assert.throws(
    () =>
      loadConfiguration({
        MODEL_MODE: 'live',
        MODEL_BASE_URL: 'http://example.com/v1',
        MODEL_NAME: 'model',
        MODEL_API_KEY: 'secret',
      }),
    ConfigurationError,
  );
  assert.throws(
    () =>
      loadConfiguration({
        MODEL_MODE: 'live',
        MODEL_BASE_URL: 'https://example.com/v1',
        MODEL_NAME: 'model',
      }),
    /MODEL_API_KEY is required/,
  );
});

test('an unexpected programming error is not disguised as provider failure', async () => {
  await assert.rejects(
    () =>
      runEncouragement({
        sessions: 3,
        goal: 4,
        env: liveEnv(),
        fetchImpl: async () => {
          throw new RangeError('seeded internal bug');
        },
        logger: () => {},
      }),
    /seeded internal bug/,
  );
});
