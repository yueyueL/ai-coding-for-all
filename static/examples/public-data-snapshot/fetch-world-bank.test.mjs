import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  buildSnapshot,
  validateWorldBankPayload,
  writeSnapshot,
} from './fetch-world-bank.mjs';

const validPayload = [
  {
    page: 1,
    pages: 1,
    total: 3,
    sourceid: '2',
    lastupdated: '2026-07-13',
  },
  [
    {
      indicator: {id: 'SP.POP.TOTL', value: 'Population, total'},
      country: {id: 'GH', value: 'Ghana'},
      countryiso3code: 'GHA',
      date: '2022',
      value: 33_149_152,
    },
    {
      indicator: {id: 'SP.POP.TOTL', value: 'Population, total'},
      country: {id: 'BR', value: 'Brazil'},
      countryiso3code: 'BRA',
      date: '2022',
      value: null,
    },
    {
      indicator: {id: 'SP.POP.TOTL', value: 'Population, total'},
      country: {id: 'IN', value: 'India'},
      countryiso3code: 'IND',
      date: '2022',
      value: 1_425_423_212,
    },
  ],
];

const validated = validateWorldBankPayload(validPayload);
assert.deepEqual(
  validated.records.map((record) => record.country),
  ['Brazil', 'Ghana', 'India'],
  'records should be sorted for a stable, reviewable diff',
);
assert.equal(
  validated.records[0].population,
  null,
  'missing values must remain missing rather than silently becoming zero',
);

const snapshot = buildSnapshot(validPayload, '2026-07-27T00:00:00Z');
assert.equal(snapshot.data_receipt.retrieved_at, '2026-07-27T00:00:00.000Z');
assert.equal(snapshot.data_receipt.source_last_updated, '2026-07-13');
assert.equal(
  snapshot.data_receipt.license.name,
  'Creative Commons Attribution 4.0',
);
assert.match(snapshot.data_receipt.license.terms, /worldbank\.org/);
assert.match(snapshot.data_receipt.privacy, /no person-level records/i);

const badCountry = structuredClone(validPayload);
badCountry[1][0].country = {};
assert.throws(
  () => validateWorldBankPayload(badCountry),
  /country must be a non-empty string/,
);

const wrongIndicator = structuredClone(validPayload);
wrongIndicator[1][0].indicator.id = 'NY.GDP.MKTP.CD';
assert.throws(
  () => validateWorldBankPayload(wrongIndicator),
  /wrong indicator/,
);

const wrongYear = structuredClone(validPayload);
wrongYear[1][0].date = '2021';
assert.throws(
  () => validateWorldBankPayload(wrongYear),
  /year is outside the requested scope/,
);

const duplicateCountry = structuredClone(validPayload);
duplicateCountry[1][0].countryiso3code = 'BRA';
assert.throws(
  () => validateWorldBankPayload(duplicateCountry),
  /exactly one record for each requested country/,
);

const fractionalPopulation = structuredClone(validPayload);
fractionalPopulation[1][0].value = 3.5;
assert.throws(
  () => validateWorldBankPayload(fractionalPopulation),
  /non-negative integer or null/,
);

assert.throws(
  () => validateWorldBankPayload({message: 'upstream error'}),
  /expected \[metadata, records\]/,
);

const tempDirectory = await mkdtemp(
  path.join(os.tmpdir(), 'public-data-snapshot-'),
);
try {
  const outputPath = path.join(tempDirectory, 'snapshot.json');
  const fakeFetch = async () =>
    new Response(JSON.stringify(validPayload), {
      status: 200,
      headers: {'content-type': 'application/json'},
    });
  await writeSnapshot({
    fetchImpl: fakeFetch,
    outputPath,
    retrievedAt: '2026-07-27T00:00:00Z',
  });
  const saved = JSON.parse(await readFile(outputPath, 'utf8'));
  assert.equal(saved.records.length, 3);
  assert.equal(saved.records[0].country, 'Brazil');

  const htmlFetch = async () =>
    new Response('<h1>Not JSON</h1>', {
      status: 200,
      headers: {'content-type': 'text/html'},
    });
  await assert.rejects(
    writeSnapshot({
      fetchImpl: htmlFetch,
      outputPath,
    }),
    /expected JSON/,
  );
  assert.equal(
    JSON.parse(await readFile(outputPath, 'utf8')).records.length,
    3,
    'a rejected response must leave the last good snapshot intact',
  );

  const oversizedFetch = async () =>
    new Response(`"${'x'.repeat(1_000_001)}"`, {
      status: 200,
      headers: {'content-type': 'application/json'},
    });
  await assert.rejects(
    writeSnapshot({
      fetchImpl: oversizedFetch,
      outputPath,
    }),
    /one-megabyte safety limit/,
  );
} finally {
  await rm(tempDirectory, {recursive: true});
}

console.log(
  'Public-data snapshot tests passed: exact scope, missing values, receipt, stable ordering, streaming size cap, safe write, and rejection preservation.',
);
