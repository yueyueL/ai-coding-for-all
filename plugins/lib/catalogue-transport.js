// Lossless route-only transport. The readable generated projections remain
// the audit inputs; both SSR and the browser restore this exact JSON tree
// before any filter, card or module-scope index reads it. No content is lazy.
const FORMAT = 1;
const DATE_FIELDS = ['factsChecked', 'linksChecked', 'accessChecked', 'languageChecked'];
const URL_FIELDS = ['costEvidenceUrl', 'languageEvidenceUrl', 'accessEvidenceUrl'];
const URL_REFERENCES = ['officialUrl', 'primarySourceUrl'];
const EMPTY_ARRAY_FIELDS = ['facts', 'onSite'];

function fail(message) {
  throw new Error(`Invalid catalogue transport: ${message}`);
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function set(target, key, value) {
  // Authored/future keys such as __proto__ remain data, never assignments to
  // Object.prototype. Non-integer aliases also preserve object key order.
  if (key === '__proto__') Object.defineProperty(target, key, {value, enumerable: true, configurable: true, writable: true});
  else target[key] = value;
}

function mapJson(value, keyFor) {
  if (Array.isArray(value)) return value.map((entry) => mapJson(entry, keyFor));
  if (object(value)) {
    const result = {};
    for (const [key, entry] of Object.entries(value)) set(result, keyFor(key), mapJson(entry, keyFor));
    return result;
  }
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))) return value;
  return fail('non-JSON value');
}

function rowsFor(data, kind) {
  if (!object(data)) return fail('missing data object');
  if (kind === 'learning') {
    if (!Array.isArray(data.shelves) || !Array.isArray(data.items)) return fail('missing learning rows');
    return data.items;
  }
  if (!Array.isArray(data.categories)) return fail('missing landscape categories');
  return data.categories.flatMap((category) => {
    if (!object(category) || !Array.isArray(category.subcategories)) return fail('missing shelves');
    return category.subcategories.flatMap((shelf) => {
      if (!object(shelf) || !Array.isArray(shelf.items)) return fail('missing shelf rows');
      return shelf.items;
    });
  });
}

function checkRow(row) {
  if (!object(row) || typeof row.id !== 'string') fail('missing row ID');
}

function encodeLandscapeRow(row) {
  checkRow(row);
  for (const field of EMPTY_ARRAY_FIELDS) {
    if (row[field] === 0) fail(`reserved array marker in ${row.id}`);
    if (Array.isArray(row[field]) && row[field].length === 0) row[field] = 0;
  }
  for (const field of DATE_FIELDS) {
    if (row[field] === true) fail(`reserved date marker in ${row.id}`);
    if (typeof row[field] === 'string' && row[field] === row.lastChecked) row[field] = true;
  }
  if (typeof row.logo === 'string') {
    if (row.logo.startsWith('.')) fail(`reserved logo marker in ${row.id}`);
    const prefix = `/logos/${row.id}`;
    if (row.logo.startsWith(`${prefix}.`)) row.logo = row.logo.slice(prefix.length);
  }
  for (const field of URL_FIELDS) {
    const url = row[field];
    if (typeof url === 'number' || Array.isArray(url)) fail(`reserved URL marker in ${row.id}`);
    if (typeof url !== 'string') continue;
    const reference = URL_REFERENCES.findIndex((key) => row[key] === url);
    if (reference >= 0) row[field] = reference;
    else {
      const link = Object.keys(row.links ?? {}).find((key) => row.links[key] === url);
      if (link !== undefined) row[field] = ['links', link];
    }
  }
}

function decodeLandscapeRow(row) {
  checkRow(row);
  for (const field of EMPTY_ARRAY_FIELDS) {
    if (row[field] === 0) row[field] = [];
    else if (field in row && !Array.isArray(row[field]) && row[field] !== null) fail(`bad ${field}`);
  }
  for (const field of DATE_FIELDS) {
    if (row[field] === true) {
      if (typeof row.lastChecked !== 'string') fail('missing date reference');
      row[field] = row.lastChecked;
    } else if (field in row && typeof row[field] !== 'string' && row[field] !== null) fail(`bad ${field}`);
  }
  if (typeof row.logo === 'string' && row.logo.startsWith('.')) row.logo = `/logos/${row.id}${row.logo}`;
  for (const field of URL_FIELDS) {
    const marker = row[field];
    if (typeof marker === 'number') {
      if (!Number.isInteger(marker) || marker < 0 || marker >= URL_REFERENCES.length ||
          typeof row[URL_REFERENCES[marker]] !== 'string') fail('bad URL reference');
      row[field] = row[URL_REFERENCES[marker]];
    } else if (Array.isArray(marker)) {
      if (marker.length !== 2 || marker[0] !== 'links' || typeof marker[1] !== 'string' ||
          !object(row.links) || !Object.hasOwn(row.links, marker[1]) || typeof row.links[marker[1]] !== 'string') fail('bad typed URL reference');
      row[field] = row.links[marker[1]];
    } else if (field in row && typeof marker !== 'string' && marker !== null) fail(`bad ${field}`);
  }
}

function encodeCatalogueTransport(input, kind) {
  if (kind !== 'landscape' && kind !== 'learning') fail('unknown kind');
  const data = mapJson(input, (key) => key);
  const rows = rowsFor(data, kind);
  const anchors = new Map();
  for (const row of rows) {
    checkRow(row);
    if (kind === 'landscape') encodeLandscapeRow(row);
    else {
      if (row.permalink === 0) fail('reserved permalink marker');
      const suffix = `#shelf-entry-${row.id}`;
      if (typeof row.permalink === 'string' && typeof row.shelf === 'string' && row.permalink.endsWith(suffix)) {
        const prefix = row.permalink.slice(0, -suffix.length);
        if (!anchors.has(row.shelf)) anchors.set(row.shelf, prefix);
        if (anchors.get(row.shelf) === prefix) row.permalink = 0;
      }
    }
  }
  const keys = [];
  const positions = new Map();
  const packed = mapJson(data, (key) => {
    if (!positions.has(key)) { positions.set(key, keys.length); keys.push(key); }
    return `k${positions.get(key).toString(36)}`;
  });
  return {format: FORMAT, kind, keys, ...(kind === 'learning' ? {anchors: Object.fromEntries(anchors)} : {}), data: packed};
}

function decodeCatalogueTransport(transport, expectedKind) {
  if (!object(transport) || transport.format !== FORMAT) fail('unknown format');
  const {kind, keys} = transport;
  if ((kind !== 'landscape' && kind !== 'learning') || kind !== expectedKind) fail('unexpected kind');
  const fields = ['format', 'kind', 'keys', 'data', ...(kind === 'learning' ? ['anchors'] : [])];
  if (Object.keys(transport).sort().join(',') !== fields.sort().join(',')) fail('unexpected envelope fields');
  if (!Array.isArray(keys) || keys.some((key) => typeof key !== 'string') || new Set(keys).size !== keys.length) fail('invalid key dictionary');
  const aliases = new Map(keys.map((key, index) => [`k${index.toString(36)}`, key]));
  const data = mapJson(transport.data, (alias) => {
    const key = aliases.get(alias);
    if (key === undefined) return fail('unknown key alias');
    return key;
  });
  if (kind === 'learning' && (!object(transport.anchors) || Object.values(transport.anchors).some((prefix) => typeof prefix !== 'string'))) fail('invalid shelf anchors');
  for (const row of rowsFor(data, kind)) {
    checkRow(row);
    if (kind === 'landscape') decodeLandscapeRow(row);
    else if (row.permalink === 0) {
      if (typeof row.shelf !== 'string' || !Object.hasOwn(transport.anchors, row.shelf)) fail('missing shelf anchor');
      row.permalink = `${transport.anchors[row.shelf]}#shelf-entry-${row.id}`;
    } else if ('permalink' in row && typeof row.permalink !== 'string' && row.permalink !== null) fail('bad permalink');
  }
  return data;
}

module.exports = {FORMAT, encodeCatalogueTransport, decodeCatalogueTransport};
