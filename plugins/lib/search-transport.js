// A lossless wire representation of the single-field Lunr indexes we build.
// Documents and terms stay verbatim. Only integer references/positions and
// Lunr's already-rounded three-decimal scores are delta/varint encoded.
// No vocabulary, ranking, match position, source or display text is removed.
// Shared by the Node producer, build validator and browser worker.
const {FORMAT, transportFilename} = require('./search-transport-names');

function integer(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid search transport integer: ${value}`);
  }
  return value;
}

function writeInteger(bytes, value) {
  integer(value);
  while (value > 127) {
    bytes.push((value % 128) | 128);
    value = Math.floor(value / 128);
  }
  bytes.push(value);
}

function encodeBytes(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.slice(offset, offset + 16384));
  }
  return btoa(binary);
}

function reader(encoded) {
  if (typeof encoded !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new Error('Invalid search transport bytes');
  }
  const bytes = atob(encoded);
  if (btoa(bytes) !== encoded) throw new Error('Noncanonical search transport bytes');
  let offset = 0;
  return {
    remaining: () => bytes.length - offset,
    read() {
      let value = 0;
      let multiplier = 1;
      let byte;
      let count = 0;
      do {
        if (offset >= bytes.length || multiplier > 2 ** 49) {
          throw new Error('Truncated or oversized search transport integer');
        }
        byte = bytes.charCodeAt(offset++);
        count++;
        value += (byte & 127) * multiplier;
        multiplier *= 128;
      } while (byte & 128);
      if (count > 1 && byte === 0) throw new Error('Noncanonical search transport integer');
      return integer(value);
    },
  };
}

function encodeLegacyIndex(index) {
  if (JSON.stringify(index.fields) !== '["t"]') {
    throw new Error('Search transport requires the existing single t field');
  }
  const vectors = [];
  for (const [reference, values] of index.fieldVectors) {
    const match = /^t\/(\d+)$/.exec(reference);
    if (!match || values.length % 2) throw new Error('Invalid search field vector');
    writeInteger(vectors, Number(match[1]));
    writeInteger(vectors, values.length / 2);
    let previousTerm = 0;
    for (let i = 0; i < values.length; i += 2) {
      writeInteger(vectors, values[i] - previousTerm);
      previousTerm = values[i];
      const score = Math.round(values[i + 1] * 1000);
      if (score / 1000 !== values[i + 1]) {
        throw new Error('Search score exceeds Lunr three-decimal precision');
      }
      writeInteger(vectors, score);
    }
  }
  const postings = [];
  const terms = [];
  for (const [term, posting] of index.invertedIndex) {
    if (Object.keys(posting).some((key) => key !== '_index' && key !== 't')) {
      throw new Error('Unexpected search posting field');
    }
    terms.push(term);
    writeInteger(postings, posting._index);
    const documents = Object.entries(posting.t);
    writeInteger(postings, documents.length);
    let previousReference = 0;
    for (const [reference, metadata] of documents) {
      if (!/^\d+$/.test(reference) || Object.keys(metadata).join(',') !== 'position' || metadata.position.length !== 1 || metadata.position[0].length !== 2) {
        throw new Error('Search transport expects one retained match position');
      }
      writeInteger(postings, Number(reference) - previousReference);
      previousReference = Number(reference);
      for (const value of metadata.position[0]) writeInteger(postings, value);
    }
  }
  return {
    version: index.version,
    pipeline: index.pipeline,
    terms,
    vectors: encodeBytes(vectors),
    postings: encodeBytes(postings),
  };
}

function decodeLegacyIndex(encoded) {
  keys(encoded, ['version', 'pipeline', 'terms', 'vectors', 'postings'], 'legacy encoded search index');
  validateTerms(encoded.terms);
  const vectors = reader(encoded.vectors);
  const fieldVectors = [];
  const references = new Set();
  while (vectors.remaining()) {
    const reference = `t/${vectors.read()}`;
    if (references.has(reference)) throw new Error('Duplicate search vector reference');
    references.add(reference);
    const count = vectors.read();
    if (count > vectors.remaining() / 2) throw new Error('Invalid search vector length');
    const values = [];
    let term = 0;
    for (let i = 0; i < count; i++) {
      const delta = vectors.read();
      if (i && !delta) throw new Error('Search vector terms must increase');
      term = integer(term + delta);
      values.push(term, vectors.read() / 1000);
    }
    fieldVectors.push([reference, values]);
  }
  const postings = reader(encoded.postings);
  const indexes = new Set();
  const invertedIndex = encoded.terms.map((term) => {
    const index = postings.read();
    if (indexes.has(index)) throw new Error('Duplicate search term index');
    indexes.add(index);
    const count = postings.read();
    if (count > postings.remaining() / 3) throw new Error('Invalid search posting length');
    const documents = {};
    let reference = 0;
    for (let i = 0; i < count; i++) {
      const delta = postings.read();
      if (i && !delta) throw new Error('Duplicate search posting reference');
      reference = integer(reference + delta);
      documents[reference] = {position: [[postings.read(), postings.read()]]};
    }
    return [term, {_index: index, t: documents}];
  });
  if (postings.remaining()) throw new Error('Unexpected trailing search postings');
  return {version: encoded.version, fields: ['t'], fieldVectors, invertedIndex, pipeline: encoded.pipeline};
}

function keys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== [...expected].sort().join(',')) {
    throw new Error(`Unexpected ${label} fields`);
  }
}

function validateTerms(terms) {
  if (!Array.isArray(terms) || terms.some((term) => typeof term !== 'string') || new Set(terms).size !== terms.length) {
    throw new Error('Invalid or duplicate search terms');
  }
}

function reference(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)$/.test(value)) throw new Error('Invalid search reference');
  return integer(Number(value));
}

// Each incidence used to appear twice: once in a document's score vector and
// once in a term's position postings. Store it once, retaining both values.
// A zero position marker preserves vector dimensions whose posting was trimmed
// (notably the empty term). They still contribute to the original vector norm.
function encodeIndex(index) {
  keys(index, ['version', 'fields', 'fieldVectors', 'invertedIndex', 'pipeline'], 'search index');
  if (JSON.stringify(index.fields) !== '["t"]') throw new Error('Search transport requires the existing single t field');
  if (!Array.isArray(index.fieldVectors) || !Array.isArray(index.invertedIndex)) throw new Error('Invalid search index arrays');
  const termIndexes = [];
  const incidences = [];
  const terms = [];
  const byIndex = new Map();
  let postingCount = 0;
  for (const pair of index.invertedIndex) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new Error('Invalid search term pair');
    const [term, posting] = pair;
    keys(posting, ['_index', 't'], 'search posting');
    integer(posting._index);
    if (byIndex.has(posting._index)) throw new Error('Duplicate search term index');
    if (!posting.t || typeof posting.t !== 'object' || Array.isArray(posting.t)) throw new Error('Invalid search posting documents');
    for (const [doc, metadata] of Object.entries(posting.t)) {
      reference(doc);
      keys(metadata, ['position'], 'search match position');
      if (!Array.isArray(metadata.position) || metadata.position.length !== 1 || !Array.isArray(metadata.position[0]) || metadata.position[0].length !== 2) throw new Error('Search transport expects one retained match position');
      metadata.position[0].forEach(integer);
      postingCount++;
    }
    terms.push(term);
    writeInteger(termIndexes, posting._index);
    byIndex.set(posting._index, posting);
  }
  validateTerms(terms);
  const documents = new Set();
  let matched = 0;
  let incidenceCount = 0;
  for (const vector of index.fieldVectors) {
    if (!Array.isArray(vector) || vector.length !== 2) throw new Error('Invalid search field vector');
    const [ref, values] = vector;
    const match = typeof ref === 'string' && /^t\/(0|[1-9]\d*)$/.exec(ref);
    if (!match || !Array.isArray(values) || values.length % 2) throw new Error('Invalid search field vector');
    const doc = reference(match[1]);
    if (documents.has(doc)) throw new Error('Duplicate search vector reference');
    documents.add(doc);
    writeInteger(incidences, doc);
    writeInteger(incidences, values.length / 2);
    let previous = 0;
    for (let i = 0; i < values.length; i += 2) {
      incidenceCount++;
      const term = integer(values[i]);
      if (i && term <= previous) throw new Error('Search vector terms must increase');
      writeInteger(incidences, term - previous);
      previous = term;
      const score = Math.round(values[i + 1] * 1000);
      if (typeof values[i + 1] !== 'number' || score / 1000 !== values[i + 1]) throw new Error('Search score exceeds Lunr three-decimal precision');
      writeInteger(incidences, score);
      const posting = byIndex.get(term);
      const position = posting?.t[doc]?.position[0];
      if (posting && !position) throw new Error('Mismatched search incidence graph');
      writeInteger(incidences, position ? integer(position[0] + 1) : 0);
      if (position) { writeInteger(incidences, position[1]); matched++; }
    }
  }
  if (matched !== postingCount) throw new Error('Mismatched search incidence graph');
  return {version: index.version, pipeline: index.pipeline, terms, counts: [documents.size, incidenceCount, matched], termIndexes: encodeBytes(termIndexes), incidences: encodeBytes(incidences)};
}

function decodeIndex(encoded) {
  keys(encoded, ['version', 'pipeline', 'terms', 'counts', 'termIndexes', 'incidences'], 'encoded search index');
  validateTerms(encoded.terms);
  if (!Array.isArray(encoded.counts) || encoded.counts.length !== 3) throw new Error('Invalid search incidence counts');
  encoded.counts.forEach(integer);
  const ids = reader(encoded.termIndexes);
  const rows = reader(encoded.incidences);
  const byIndex = new Map();
  const invertedIndex = encoded.terms.map((term) => {
    const id = ids.read();
    if (byIndex.has(id)) throw new Error('Duplicate search term index');
    const posting = {_index: id, t: {}};
    byIndex.set(id, posting);
    return [term, posting];
  });
  if (ids.remaining()) throw new Error('Unexpected trailing search term indexes');
  const fieldVectors = [];
  const documents = new Set();
  let incidenceCount = 0;
  let matched = 0;
  while (rows.remaining()) {
    const doc = rows.read();
    if (documents.has(doc)) throw new Error('Duplicate search vector reference');
    documents.add(doc);
    const count = rows.read();
    if (count > rows.remaining() / 3) throw new Error('Invalid search incidence length');
    const values = [];
    let term = 0;
    for (let i = 0; i < count; i++) {
      incidenceCount++;
      const delta = rows.read();
      if (i && !delta) throw new Error('Search vector terms must increase');
      term = integer(term + delta);
      const scaledScore = rows.read();
      const score = scaledScore / 1000;
      if (Math.round(score * 1000) !== scaledScore) throw new Error('Unrepresentable search score precision');
      const start = rows.read();
      const posting = byIndex.get(term);
      if (Boolean(start) !== Boolean(posting)) throw new Error('Mismatched search incidence graph');
      values.push(term, score);
      if (start) { posting.t[doc] = {position: [[start - 1, rows.read()]]}; matched++; }
    }
    fieldVectors.push([`t/${doc}`, values]);
  }
  if (documents.size !== encoded.counts[0] || incidenceCount !== encoded.counts[1] || matched !== encoded.counts[2]) throw new Error('Mismatched search incidence counts');
  return {version: encoded.version, fields: ['t'], fieldVectors, invertedIndex, pipeline: encoded.pipeline};
}

function encodeSearchTransport(partitions, format = FORMAT) {
  if (format !== 1 && format !== FORMAT) throw new Error('Unsupported search transport format');
  return {format, partitions: partitions.map(({documents, index}) => ({documents, index: format === 1 ? encodeLegacyIndex(index) : encodeIndex(index)}))};
}

function decodeSearchTransport(value) {
  if ((value?.format !== 1 && value?.format !== FORMAT) || !Array.isArray(value.partitions)) throw new Error('Unsupported search transport format');
  keys(value, ['format', 'partitions'], 'search transport');
  return value.partitions.map((partition) => {
    keys(partition, ['documents', 'index'], 'search partition');
    if (!Array.isArray(partition.documents)) throw new Error('Invalid search documents');
    return {documents: partition.documents, index: value.format === 1 ? decodeLegacyIndex(partition.index) : decodeIndex(partition.index)};
  });
}

module.exports = {FORMAT, encodeSearchTransport, decodeSearchTransport, transportFilename};
