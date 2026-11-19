import {pathToFileURL} from 'node:url';

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 60_000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const MAX_ENCOURAGEMENT_CHARACTERS = 80;

export class ConfigurationError extends Error {}

export class ModelBoundaryError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function parseWholeNumber(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new ConfigurationError(`${label} must be a whole number at least 0.`);
  }
  return number;
}

function parseTimeout(value) {
  if (value === undefined || value === '') {
    return DEFAULT_TIMEOUT_MS;
  }
  const timeoutMs = Number(value);
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 100 ||
    timeoutMs > MAX_TIMEOUT_MS
  ) {
    throw new ConfigurationError(
      `MODEL_TIMEOUT_MS must be a whole number from 100 to ${MAX_TIMEOUT_MS}.`,
    );
  }
  return timeoutMs;
}

function isLoopback(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname === '0:0:0:0:0:0:0:1' ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname)
  );
}

function parseBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigurationError('MODEL_BASE_URL must be a complete URL.');
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new ConfigurationError(
      'MODEL_BASE_URL must not contain credentials, a query, or a fragment.',
    );
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback(url.hostname))) {
    throw new ConfigurationError(
      'MODEL_BASE_URL must use HTTPS, except for a loopback address such as 127.0.0.1.',
    );
  }
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/`;
  return url;
}

export function loadConfiguration(env = process.env) {
  const mode = env.MODEL_MODE?.trim() || 'baseline';
  if (!['baseline', 'live'].includes(mode)) {
    throw new ConfigurationError('MODEL_MODE must be baseline or live.');
  }
  if (mode === 'baseline') {
    return {mode};
  }

  const model = env.MODEL_NAME?.trim();
  if (!model) {
    throw new ConfigurationError('MODEL_NAME is required in live mode.');
  }
  if (model.length > 200 || /[\r\n]/.test(model)) {
    throw new ConfigurationError('MODEL_NAME is not valid.');
  }

  const baseUrl = parseBaseUrl(env.MODEL_BASE_URL?.trim() || '');
  const apiKey = env.MODEL_API_KEY?.trim() || '';
  if (!isLoopback(baseUrl.hostname) && !apiKey) {
    throw new ConfigurationError(
      'MODEL_API_KEY is required for a non-local model endpoint.',
    );
  }

  return {
    mode,
    model,
    baseUrl,
    apiKey,
    timeoutMs: parseTimeout(env.MODEL_TIMEOUT_MS),
  };
}

export function buildBaseline(sessionsValue, goalValue) {
  const sessions = parseWholeNumber(sessionsValue, 'sessions');
  const goal = parseWholeNumber(goalValue, 'goal');
  if (goal === 0) {
    throw new ConfigurationError('goal must be at least 1.');
  }
  return {
    sessions,
    goal,
    fact: `You recorded ${sessions} of ${goal} sessions.`,
    encouragement: 'You made time to learn. Decide what fits you next.',
  };
}

function validateEncouragement(value) {
  if (typeof value !== 'string') {
    throw new ModelBoundaryError(
      'invalid_model_output',
      'encouragement must be a string',
    );
  }
  const text = value.trim();
  if (
    text.length === 0 ||
    text.length > MAX_ENCOURAGEMENT_CHARACTERS ||
    /[\r\n\x00-\x1f\x7f]/.test(text) ||
    /\d/.test(text) ||
    /https?:\/\/|www\./i.test(text)
  ) {
    throw new ModelBoundaryError(
      'invalid_model_output',
      'encouragement failed the local output rules',
    );
  }
  return text;
}

async function readJsonWithLimit(response) {
  const declaredLength = Number(response.headers.get('content-length'));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_RESPONSE_BYTES
  ) {
    throw new ModelBoundaryError(
      'response_too_large',
      'model response exceeded the byte limit',
    );
  }
  if (!response.body) {
    throw new ModelBoundaryError('empty_response', 'model response was empty');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let text = '';
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new ModelBoundaryError(
        'response_too_large',
        'model response exceeded the byte limit',
      );
    }
    text += decoder.decode(value, {stream: true});
  }
  text += decoder.decode();

  try {
    return JSON.parse(text);
  } catch {
    throw new ModelBoundaryError(
      'invalid_provider_json',
      'provider response was not valid JSON',
    );
  }
}

function parseProviderResponse(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new ModelBoundaryError(
      'unexpected_provider_shape',
      'provider response did not contain message content',
    );
  }

  let modelOutput;
  try {
    modelOutput = JSON.parse(content);
  } catch {
    throw new ModelBoundaryError(
      'invalid_model_json',
      'model output was not valid JSON',
    );
  }
  return {
    value: modelOutput,
    usage: payload.usage,
  };
}

export function modelCallReceipt(config, outcome, startedAt, usage) {
  const receipt = {
    mode: 'live',
    endpoint: config.baseUrl.origin,
    model: config.model,
    outcome,
    duration_ms: Date.now() - startedAt,
  };
  const inputTokens = usage?.prompt_tokens;
  const outputTokens = usage?.completion_tokens;
  if (Number.isSafeInteger(inputTokens) && inputTokens >= 0) {
    receipt.input_tokens = inputTokens;
  }
  if (Number.isSafeInteger(outputTokens) && outputTokens >= 0) {
    receipt.output_tokens = outputTokens;
  }
  return receipt;
}

export function classifyModelFailure(error) {
  if (error instanceof ModelBoundaryError) {
    return error.code;
  }
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return 'timeout';
  }
  if (error instanceof TypeError && /fetch failed/i.test(error.message)) {
    return 'network_error';
  }
  return null;
}

export async function requestJsonModel({
  config,
  messages,
  maxTokens,
  fetchImpl = fetch,
}) {
  if (config.mode !== 'live') {
    throw new ConfigurationError(
      'requestJsonModel requires live model configuration.',
    );
  }
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ConfigurationError('messages must be a non-empty array.');
  }
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1 || maxTokens > 2000) {
    throw new ConfigurationError(
      'maxTokens must be a whole number from 1 to 2000.',
    );
  }

  const endpoint = new URL('chat/completions', config.baseUrl);
  const headers = {'content-type': 'application/json'};
  if (config.apiKey) {
    headers.authorization = `Bearer ${config.apiKey}`;
  }
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(config.timeoutMs),
    body: JSON.stringify({
      model: config.model,
      messages,
      response_format: {type: 'json_object'},
      temperature: 0.2,
      max_tokens: maxTokens,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new ModelBoundaryError(
      `http_${response.status}`,
      `model endpoint returned HTTP ${response.status}`,
    );
  }
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ModelBoundaryError(
      'unexpected_content_type',
      'model endpoint did not return JSON',
    );
  }
  return parseProviderResponse(await readJsonWithLimit(response));
}

async function requestEncouragement(config, baseline, fetchImpl) {
  const result = await requestJsonModel({
    config,
    fetchImpl,
    maxTokens: 80,
    messages: [
      {
        role: 'system',
        content:
          'Return only JSON with exactly one field named encouragement. ' +
          'Write one supportive sentence of at most 80 characters. ' +
          'Do not include numbers, links, study instructions, or factual claims.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          task: 'Draft optional encouragement from these checked counts.',
          sessions: baseline.sessions,
          goal: baseline.goal,
        }),
      },
    ],
  });
  const keys =
    result.value &&
    typeof result.value === 'object' &&
    !Array.isArray(result.value)
      ? Object.keys(result.value)
      : [];
  if (keys.length !== 1 || keys[0] !== 'encouragement') {
    throw new ModelBoundaryError(
      'invalid_model_output',
      'model output had the wrong fields',
    );
  }
  return {
    encouragement: validateEncouragement(result.value.encouragement),
    usage: result.usage,
  };
}

export async function runEncouragement({
  sessions,
  goal,
  env = process.env,
  fetchImpl = fetch,
  logger = console.error,
} = {}) {
  const baseline = buildBaseline(sessions, goal);
  const config = loadConfiguration(env);
  if (config.mode === 'baseline') {
    return {...baseline, source: 'baseline'};
  }

  const startedAt = Date.now();
  try {
    const result = await requestEncouragement(config, baseline, fetchImpl);
    logger(
      JSON.stringify({
        model_call: modelCallReceipt(
          config,
          'accepted',
          startedAt,
          result.usage,
        ),
      }),
    );
    return {
      ...baseline,
      encouragement: result.encouragement,
      source: 'model',
    };
  } catch (error) {
    const reason = classifyModelFailure(error);
    if (reason === null) {
      throw error;
    }
    logger(
      JSON.stringify({
        model_call: modelCallReceipt(config, `fallback:${reason}`, startedAt),
      }),
    );
    return {...baseline, source: 'fallback', fallbackReason: reason};
  }
}

async function main() {
  const [sessions = '3', goal = '4'] = process.argv.slice(2);
  try {
    const result = await runEncouragement({sessions, goal});
    console.log(result.fact);
    console.log(result.encouragement);
    console.log(`Source: ${result.source}`);
    if (result.fallbackReason) {
      console.log(`Model unavailable (${result.fallbackReason}); baseline shown.`);
    }
  } catch (error) {
    if (error instanceof ConfigurationError) {
      console.error(`Configuration error: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
