import {rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const DATA_URL =
  'https://api.worldbank.org/v2/country/BRA%3BGHA%3BIND/indicator/SP.POP.TOTL?format=json&date=2022&per_page=100&source=2';

const MAX_RESPONSE_BYTES = 1_000_000;
const EXPECTED_INDICATOR = 'SP.POP.TOTL';
const EXPECTED_YEAR = '2022';
const EXPECTED_COUNTRY_CODES = new Set(['BRA', 'GHA', 'IND']);

function fail(message) {
  throw new Error(`World Bank response rejected: ${message}`);
}

function nonEmptyString(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    fail(`${label} must be a non-empty string`);
  }
  return value;
}

export function validateWorldBankPayload(payload) {
  if (!Array.isArray(payload) || payload.length !== 2) {
    fail('expected [metadata, records]');
  }

  const [metadata, rows] = payload;
  if (
    metadata === null ||
    typeof metadata !== 'object' ||
    Array.isArray(metadata)
  ) {
    fail('metadata must be an object');
  }
  if (!Array.isArray(rows)) {
    fail('records must be an array');
  }
  if (metadata.pages !== 1) {
    fail('the narrow query unexpectedly spans more than one page');
  }
  if (
    metadata.sourceid !== '2' ||
    metadata.total !== EXPECTED_COUNTRY_CODES.size
  ) {
    fail('metadata does not match the requested source and scope');
  }
  const sourceUpdateDate = new Date(`${metadata.lastupdated}T00:00:00Z`);
  if (
    typeof metadata.lastupdated !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(metadata.lastupdated) ||
    Number.isNaN(sourceUpdateDate.valueOf()) ||
    sourceUpdateDate.toISOString().slice(0, 10) !== metadata.lastupdated
  ) {
    fail('metadata lastupdated must be a YYYY-MM-DD date');
  }

  const records = rows.map((row, index) => {
    const label = `record ${index + 1}`;
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      fail(`${label} must be an object`);
    }
    if (row.indicator?.id !== EXPECTED_INDICATOR) {
      fail(`${label} has the wrong indicator`);
    }

    const country = nonEmptyString(row.country?.value, `${label} country`);
    const countryCode = nonEmptyString(
      row.countryiso3code,
      `${label} country code`,
    );
    const year = nonEmptyString(row.date, `${label} year`);
    if (!/^[A-Z]{3}$/.test(countryCode)) {
      fail(`${label} country code must contain three capital letters`);
    }
    if (!EXPECTED_COUNTRY_CODES.has(countryCode)) {
      fail(`${label} country code is outside the requested scope`);
    }
    if (year !== EXPECTED_YEAR) {
      fail(`${label} year is outside the requested scope`);
    }
    if (
      row.value !== null &&
      (!Number.isInteger(row.value) || row.value < 0)
    ) {
      fail(`${label} population must be a non-negative integer or null`);
    }

    return {
      country,
      country_code: countryCode,
      year,
      population: row.value,
    };
  });

  if (records.length === 0) {
    fail('the result contained no records');
  }
  const returnedCodes = new Set(records.map((record) => record.country_code));
  if (
    records.length !== EXPECTED_COUNTRY_CODES.size ||
    returnedCodes.size !== EXPECTED_COUNTRY_CODES.size
  ) {
    fail('expected exactly one record for each requested country');
  }

  records.sort((a, b) => a.country.localeCompare(b.country));
  return {metadata, records};
}

export function buildSnapshot(payload, retrievedAt = new Date().toISOString()) {
  const {metadata, records} = validateWorldBankPayload(payload);
  if (
    typeof retrievedAt !== 'string' ||
    Number.isNaN(Date.parse(retrievedAt))
  ) {
    throw new Error('retrievedAt must be an ISO date-time string');
  }

  return {
    data_receipt: {
      provider: 'World Bank',
      dataset: 'World Development Indicators',
      indicator: {
        id: EXPECTED_INDICATOR,
        name: 'Population, total',
      },
      source_url: DATA_URL,
      dataset_page:
        'https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators',
      documentation:
        'https://datahelpdesk.worldbank.org/knowledgebase/articles/889392',
      license: {
        name: 'Creative Commons Attribution 4.0',
        url: 'https://creativecommons.org/licenses/by/4.0/',
        terms:
          'https://datacatalog.worldbank.org/public-licenses',
      },
      citation:
        'World Bank. World Development Indicators [dataset], indicator SP.POP.TOTL.',
      retrieved_at: new Date(retrievedAt).toISOString(),
      source_last_updated: metadata.lastupdated,
      scope: 'Brazil, Ghana, and India; calendar year 2022',
      privacy:
        'Aggregate country-level totals; no person-level records are requested.',
      limitations: [
        'A population estimate is not a census of every person.',
        'Values may be revised after this snapshot is retrieved.',
        'Country totals hide differences within each country.',
      ],
    },
    records,
  };
}

async function readLimitedText(response) {
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
      throw new Error('response is larger than the one-megabyte safety limit');
    }
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let receivedBytes = 0;

  while (true) {
    const {done, value} = await reader.read();
    if (done) {
      break;
    }
    receivedBytes += value.byteLength;
    if (receivedBytes > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('response is larger than the one-megabyte safety limit');
    }
    chunks.push(decoder.decode(value, {stream: true}));
  }
  chunks.push(decoder.decode());
  return chunks.join('');
}

async function fetchJson(fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(DATA_URL, {
    headers: {accept: 'application/json'},
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`request failed with HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('json')) {
    throw new Error(`expected JSON, received ${contentType || 'no content type'}`);
  }

  const declaredLength = Number(response.headers.get('content-length'));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_RESPONSE_BYTES
  ) {
    throw new Error('response is larger than the one-megabyte safety limit');
  }

  const text = await readLimitedText(response);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('response body is not valid JSON');
  }
}

export async function writeSnapshot({
  fetchImpl = globalThis.fetch,
  outputPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    'world-bank-population-2022.json',
  ),
  retrievedAt,
} = {}) {
  const payload = await fetchJson(fetchImpl);
  const snapshot = buildSnapshot(payload, retrievedAt);
  const temporaryPath = `${outputPath}.tmp-${process.pid}`;
  await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, {
    flag: 'wx',
  });
  await rename(temporaryPath, outputPath);
  return {outputPath, snapshot};
}

async function main() {
  const {outputPath, snapshot} = await writeSnapshot();
  const rows = snapshot.records
    .map((record) => `${record.country}: ${record.population ?? 'missing'}`)
    .join('\n');
  console.log(`Saved ${snapshot.records.length} checked records to ${outputPath}`);
  console.log(rows);
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (invokedPath === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
