import {createHash} from 'node:crypto';
import {readFile, stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const MAX_CORPUS_BYTES = 256 * 1024;
const MAX_DOCUMENTS = 100;
const MAX_SECTION_CHARACTERS = 4000;
const DEFAULT_TOP_K = 3;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'if',
  'in',
  'is',
  'it',
  'may',
  'of',
  'on',
  'or',
  'provide',
  'should',
  'the',
  'to',
  'what',
  'when',
  'where',
  'which',
  'with',
  'you',
  'your',
]);

export class CorpusError extends Error {}

function assertExactKeys(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CorpusError(`${label} must be an object.`);
  }
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new CorpusError(`${label} has unexpected or missing fields.`);
  }
}

function assertShortString(value, label, maximum = 500) {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    value.length > maximum ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)
  ) {
    throw new CorpusError(`${label} must be a non-empty, bounded string.`);
  }
}

export function validateCorpus(value) {
  assertExactKeys(value, ['corpus_receipt', 'documents'], 'corpus');
  assertExactKeys(
    value.corpus_receipt,
    ['name', 'version', 'purpose', 'publisher', 'license', 'limitations'],
    'corpus_receipt',
  );
  for (const key of Object.keys(value.corpus_receipt)) {
    assertShortString(
      value.corpus_receipt[key],
      `corpus_receipt.${key}`,
      1000,
    );
  }
  if (
    !Array.isArray(value.documents) ||
    value.documents.length === 0 ||
    value.documents.length > MAX_DOCUMENTS
  ) {
    throw new CorpusError(
      `documents must contain from 1 to ${MAX_DOCUMENTS} items.`,
    );
  }

  const documentIds = new Set();
  const chunkIds = new Set();
  for (const document of value.documents) {
    assertExactKeys(
      document,
      [
        'id',
        'title',
        'source_url',
        'version',
        'status',
        'access',
        'approved',
        'license',
        'sections',
      ],
      'document',
    );
    if (!ID_PATTERN.test(document.id) || documentIds.has(document.id)) {
      throw new CorpusError(`invalid or duplicate document id: ${document.id}`);
    }
    documentIds.add(document.id);
    assertShortString(document.title, `${document.id}.title`);
    assertShortString(document.source_url, `${document.id}.source_url`, 1000);
    let sourceUrl;
    try {
      sourceUrl = new URL(document.source_url);
    } catch {
      throw new CorpusError(`${document.id}.source_url must be a URL.`);
    }
    if (sourceUrl.protocol !== 'https:') {
      throw new CorpusError(`${document.id}.source_url must use HTTPS.`);
    }
    assertShortString(document.version, `${document.id}.version`);
    assertShortString(document.license, `${document.id}.license`);
    if (!['current', 'archived'].includes(document.status)) {
      throw new CorpusError(`${document.id}.status is invalid.`);
    }
    if (!['public', 'members'].includes(document.access)) {
      throw new CorpusError(`${document.id}.access is invalid.`);
    }
    if (typeof document.approved !== 'boolean') {
      throw new CorpusError(`${document.id}.approved must be boolean.`);
    }
    if (!Array.isArray(document.sections) || document.sections.length === 0) {
      throw new CorpusError(`${document.id}.sections must not be empty.`);
    }
    for (const section of document.sections) {
      assertExactKeys(section, ['id', 'heading', 'text'], 'section');
      const chunkId = `${document.id}#${section.id}`;
      if (!ID_PATTERN.test(section.id) || chunkIds.has(chunkId)) {
        throw new CorpusError(`invalid or duplicate chunk id: ${chunkId}`);
      }
      chunkIds.add(chunkId);
      assertShortString(section.heading, `${chunkId}.heading`);
      assertShortString(
        section.text,
        `${chunkId}.text`,
        MAX_SECTION_CHARACTERS,
      );
    }
  }
  return value;
}

export async function loadCorpus(
  source = new URL('./workshop-corpus.json', import.meta.url),
) {
  const fileStats = await stat(source);
  if (!fileStats.isFile() || fileStats.size > MAX_CORPUS_BYTES) {
    throw new CorpusError(
      `corpus must be a file no larger than ${MAX_CORPUS_BYTES} bytes.`,
    );
  }
  const raw = await readFile(source, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CorpusError('corpus must contain valid JSON.');
  }
  return {
    corpus: validateCorpus(parsed),
    sha256: createHash('sha256').update(raw).digest('hex'),
    bytes: Buffer.byteLength(raw),
  };
}

export function selectPublicDocuments(corpus) {
  const eligible = [];
  const excluded = {unapproved: 0, archived: 0, inaccessible: 0};
  for (const document of corpus.documents) {
    if (!document.approved) {
      excluded.unapproved += 1;
    } else if (document.status !== 'current') {
      excluded.archived += 1;
    } else if (document.access !== 'public') {
      excluded.inaccessible += 1;
    } else {
      eligible.push(document);
    }
  }
  return {eligible, excluded};
}

export function tokenize(text) {
  const tokens =
    text
      .normalize('NFKC')
      .toLocaleLowerCase('en')
      .match(/[\p{L}\p{N}][\p{L}\p{N}._-]*/gu) ?? [];
  return tokens.filter(
    (token) => token.length >= 2 && !STOP_WORDS.has(token),
  );
}

export function buildChunks(documents) {
  return documents.flatMap((document) =>
    document.sections.map((section) => {
      const id = `${document.id}#${section.id}`;
      const searchText = `${document.title} ${section.heading} ${section.text}`;
      return {
        id,
        document_id: document.id,
        title: document.title,
        heading: section.heading,
        text: section.text,
        source_url: document.source_url,
        version: document.version,
        license: document.license,
        tokens: tokenize(searchText),
      };
    }),
  );
}

function termFrequency(tokens) {
  const counts = new Map();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return counts;
}

export function rankChunks(question, chunks, topK = DEFAULT_TOP_K) {
  if (typeof question !== 'string' || question.trim().length === 0) {
    throw new CorpusError('question must not be empty.');
  }
  if (question.length > 300 || /[\r\n\x00-\x1f\x7f]/.test(question)) {
    throw new CorpusError('question must be one line and at most 300 characters.');
  }
  if (!Number.isSafeInteger(topK) || topK < 1 || topK > 10) {
    throw new CorpusError('topK must be a whole number from 1 to 10.');
  }
  const queryTerms = [...new Set(tokenize(question))];
  if (queryTerms.length === 0 || chunks.length === 0) {
    return {query_terms: queryTerms, results: []};
  }

  const frequencies = chunks.map((chunk) => termFrequency(chunk.tokens));
  const averageLength =
    chunks.reduce((sum, chunk) => sum + chunk.tokens.length, 0) / chunks.length;
  const documentFrequency = new Map();
  for (const term of queryTerms) {
    documentFrequency.set(
      term,
      frequencies.filter((frequency) => frequency.has(term)).length,
    );
  }

  const k1 = 1.2;
  const b = 0.75;
  const scored = chunks.map((chunk, index) => {
    let score = 0;
    let matchedTerms = 0;
    for (const term of queryTerms) {
      const frequency = frequencies[index].get(term) ?? 0;
      if (frequency === 0) continue;
      matchedTerms += 1;
      const df = documentFrequency.get(term);
      const inverseDocumentFrequency = Math.log(
        1 + (chunks.length - df + 0.5) / (df + 0.5),
      );
      const lengthAdjustment =
        frequency +
        k1 * (1 - b + b * (chunk.tokens.length / averageLength));
      score +=
        inverseDocumentFrequency *
        ((frequency * (k1 + 1)) / lengthAdjustment);
    }
    return {
      ...chunk,
      score,
      matched_terms: matchedTerms,
      query_coverage: matchedTerms / queryTerms.length,
    };
  });

  const results = scored
    .filter((chunk) => chunk.score > 0 && chunk.query_coverage >= 0.5)
    .sort(
      (left, right) =>
        right.score - left.score || left.id.localeCompare(right.id),
    )
    .slice(0, topK)
    .map(({tokens, ...chunk}) => ({
      ...chunk,
      score: Number(chunk.score.toFixed(4)),
      query_coverage: Number(chunk.query_coverage.toFixed(4)),
    }));
  return {query_terms: queryTerms, results};
}

export function retrieveEvidence(question, loadedCorpus, topK = DEFAULT_TOP_K) {
  const {eligible, excluded} = selectPublicDocuments(loadedCorpus.corpus);
  const chunks = buildChunks(eligible);
  const ranked = rankChunks(question, chunks, topK);
  return {
    question,
    query_terms: ranked.query_terms,
    evidence: ranked.results,
    receipt: {
      corpus: loadedCorpus.corpus.corpus_receipt.name,
      corpus_version: loadedCorpus.corpus.corpus_receipt.version,
      corpus_sha256: loadedCorpus.sha256,
      corpus_bytes: loadedCorpus.bytes,
      eligible_documents: eligible.length,
      excluded_documents: excluded,
      candidate_chunks: chunks.length,
      top_k: topK,
    },
  };
}

export function validateRetrievalCases(cases, loadedCorpus) {
  if (!Array.isArray(cases) || cases.length === 0 || cases.length > 100) {
    throw new CorpusError('retrieval cases must contain from 1 to 100 items.');
  }
  const {eligible} = selectPublicDocuments(loadedCorpus.corpus);
  const knownChunkIds = new Set(
    buildChunks(eligible).map((chunk) => chunk.id),
  );
  const names = new Set();

  for (const [index, testCase] of cases.entries()) {
    const label = `retrieval case ${index + 1}`;
    const expectedKeys = [
      'name',
      'question',
      'answerable',
      'expected_chunk_ids',
      ...(Object.hasOwn(testCase ?? {}, 'known_baseline_miss')
        ? ['known_baseline_miss']
        : []),
    ];
    assertExactKeys(testCase, expectedKeys, label);
    assertShortString(testCase.name, `${label}.name`, 100);
    if (names.has(testCase.name)) {
      throw new CorpusError(`${label}.name must be unique.`);
    }
    names.add(testCase.name);
    assertShortString(testCase.question, `${label}.question`, 300);
    if (/[\r\n]/.test(testCase.question)) {
      throw new CorpusError(`${label}.question must be one line.`);
    }
    if (typeof testCase.answerable !== 'boolean') {
      throw new CorpusError(`${label}.answerable must be boolean.`);
    }
    if (
      !Array.isArray(testCase.expected_chunk_ids) ||
      testCase.expected_chunk_ids.length > 10 ||
      new Set(testCase.expected_chunk_ids).size !==
        testCase.expected_chunk_ids.length ||
      testCase.expected_chunk_ids.some(
        (id) => typeof id !== 'string' || !knownChunkIds.has(id),
      )
    ) {
      throw new CorpusError(
        `${label}.expected_chunk_ids must be unique eligible chunk ids.`,
      );
    }
    if (
      testCase.answerable !== (testCase.expected_chunk_ids.length > 0)
    ) {
      throw new CorpusError(
        `${label} must give answerable cases expected chunks and unanswerable cases none.`,
      );
    }
    if (
      Object.hasOwn(testCase, 'known_baseline_miss') &&
      (typeof testCase.known_baseline_miss !== 'boolean' ||
        !testCase.answerable)
    ) {
      throw new CorpusError(
        `${label}.known_baseline_miss must be boolean and answerable.`,
      );
    }
  }
  return cases;
}

export function evaluateRetrieval(cases, loadedCorpus) {
  const checkedCases = validateRetrievalCases(cases, loadedCorpus);
  const rows = checkedCases.map((testCase) => {
    const retrieval = retrieveEvidence(testCase.question, loadedCorpus);
    const actualIds = retrieval.evidence.map((item) => item.id);
    const hit = testCase.answerable
      ? testCase.expected_chunk_ids.some((id) => actualIds.includes(id))
      : actualIds.length === 0;
    return {...testCase, actual_chunk_ids: actualIds, hit};
  });
  const answerable = rows.filter((row) => row.answerable);
  const unanswerable = rows.filter((row) => !row.answerable);
  return {
    rows,
    answerable_hits: answerable.filter((row) => row.hit).length,
    answerable_total: answerable.length,
    abstention_hits: unanswerable.filter((row) => row.hit).length,
    abstention_total: unanswerable.length,
  };
}

function printRetrieval(retrieval) {
  console.log(`Question: ${retrieval.question}`);
  console.log(
    `Receipt: ${retrieval.receipt.eligible_documents} eligible documents; ` +
      `${retrieval.receipt.candidate_chunks} candidate chunks; ` +
      `excluded ${JSON.stringify(retrieval.receipt.excluded_documents)}`,
  );
  if (retrieval.evidence.length === 0) {
    console.log('Decision: no checked evidence — abstain');
    return;
  }
  console.log('Decision: show evidence');
  for (const item of retrieval.evidence) {
    console.log(
      `\n[${item.id}] score=${item.score} ${item.title} > ${item.heading}`,
    );
    console.log(item.text);
    console.log(`Source: ${item.source_url} · version ${item.version}`);
  }
}

async function main() {
  const loadedCorpus = await loadCorpus();
  if (process.argv[2] === '--eval') {
    const cases = JSON.parse(
      await readFile(new URL('./retrieval-cases.json', import.meta.url), 'utf8'),
    );
    const report = evaluateRetrieval(cases, loadedCorpus);
    for (const row of report.rows) {
      console.log(
        `${row.hit ? 'PASS' : 'MISS'} ${row.name}: ` +
          `${row.actual_chunk_ids.join(', ') || 'no evidence'}`,
      );
    }
    console.log(
      `Answerable retrieval: ${report.answerable_hits}/${report.answerable_total}`,
    );
    console.log(
      `No-evidence abstention: ${report.abstention_hits}/${report.abstention_total}`,
    );
    return;
  }
  const question =
    process.argv.slice(2).join(' ') ||
    'What happens if the model is unavailable?';
  printRetrieval(retrieveEvidence(question, loadedCorpus));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
