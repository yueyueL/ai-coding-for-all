import assert from 'node:assert/strict';
import {mapOverviewOrder, mapListOrder, previewAvailable} from '../src/lib/landscapeFilter.ts';

const rows = [
  {id: 'wrapper', name: 'A niche wrapper', routeStart: true},
  {id: 'core', name: 'Z practical agent'},
  {id: 'alternative', name: 'M alternative'},
  {id: 'featured', name: 'Featured reference', landmark: 'Reviewed reason'},
  {id: 'closed', name: 'Closed offer', lifecycle: 'closed'},
];
const selected = ['core', 'alternative', 'closed'];
assert.deepEqual(mapOverviewOrder(rows, selected).map((r) => r.id), ['featured', 'core', 'alternative', 'closed', 'wrapper']);
assert.deepEqual(mapOverviewOrder(rows, selected).filter((r) => selected.includes(r.id) && previewAvailable(r)).map((r) => r.id), ['core', 'alternative'], 'closed selection leaves a shorter preview, no unreviewed backfill');
assert.equal(mapListOrder(rows, (r) => r.id === 'wrapper').find((r) => !r.landmark).id, 'wrapper', 'an explicit task still recommends its own start');
const imported = {id: 'new-wrapper', name: 'A newly imported wrapper', routeStart: true};
assert.deepEqual(mapOverviewOrder([...rows, imported], selected).slice(0, 3).map((r) => r.id), ['featured', 'core', 'alternative'], 'import and task selection cannot displace category representatives');
assert.deepEqual(mapOverviewOrder(rows, selected).map((r) => r.id).sort(), rows.map((r) => r.id).sort(), 'every directory row survives');
assert.deepEqual(mapOverviewOrder(rows, []).slice(1).map((r) => r.id), ['wrapper', 'closed', 'alternative', 'core'], 'full directory uses names without routeStart ranking');
console.log('Landscape overview ordering: independent task/Featured/overview signals, no import promotion and complete directory passed.');
