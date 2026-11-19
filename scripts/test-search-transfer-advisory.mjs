import assert from 'node:assert/strict';
import {searchTransferAdvisory} from './lib/search-transfer-advisory.mjs';

// A large readable/compatibility artifact must not create a warning about a
// smaller current browser download, or hide a large staged transfer.
const measurement = {label: 'Everywhere', filename: 'search-index.json', wireSize: 2086 * 1024, legacySize: 2814 * 1024, advisoryThreshold: 2200 * 1024};
assert.equal(searchTransferAdvisory(measurement), null);
assert.equal(searchTransferAdvisory({...measurement, wireSize: measurement.advisoryThreshold}), null);
assert.match(searchTransferAdvisory({...measurement, wireSize: 2300 * 1024, legacySize: 100 * 1024}), /2300 KiB gzip for initial \+ full-text stages exceeds its 2200 KiB/);
assert.equal(searchTransferAdvisory({label: 'Learning', filename: 'search-index-docs-learn.json', wireSize: 405 * 1024, legacySize: 550 * 1024, advisoryThreshold: 512 * 1024}), null);
assert.throws(() => searchTransferAdvisory({...measurement, wireSize: NaN}), /Invalid search transfer/);
console.log('Search transfer advisories measure current staged downloads independently of legacy JSON size.');
