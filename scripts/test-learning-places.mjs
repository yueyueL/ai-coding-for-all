import assert from 'node:assert/strict';
import fs from 'node:fs';
import {learningPlaces} from '../src/lib/learningPlaces.ts';

const free = {id: 'free-school', name: 'Free school', shelf: 'learning-platforms', topics: [], track: 'online-academies', cost: 'free'};
const paid = {...free, id: 'paid-school', name: 'Paid school', cost: 'paid', landmark: 'An existing pick'};
const university = {...free, id: 'university', name: 'University', madeBy: 'university', track: 'open-courseware'};
const intents = {restLabel: 'Other', groups: [
  {key: 'free-academies', question: 'Free academies', match: {track: ['online-academies'], cost: ['free']}, starts: ['free-school', 'paid-school']},
  {key: 'open-courseware', question: 'University materials', match: {track: ['open-courseware']}, starts: ['university']},
]};
const index = {shelves: [{key: 'learning-platforms', label: 'Places', intents}], items: [free, paid, university]};
const places = learningPlaces(index);
assert.deepEqual(places.find(p => p.key === 'free-academies').examples.map(i => i.id), ['free-school'], 'a starting-point mark cannot bypass the route cost rule');
assert.equal(places.find(p => p.key === 'free-academies').count, 1);
assert.deepEqual(places.find(p => p.key === 'universities').examples.map(i => i.id), ['university']);
assert.equal(places.find(p => p.key === 'universities').query.maker, 'university');
assert.ok(!places.some(p => p.key === 'product-academies'), 'do not invent categories or examples when an authored route is absent');
assert.ok(!places.some(p => p.key === 'ai-coding-classes'), 'no lead door without its shelf');
assert.equal(places.find(p => p.key === 'free-academies').noun, 'places');
// A source edit changes the projection without any provider list to update.
const changed = structuredClone(index);
changed.items[1].cost = 'free';
changed.shelves[0].intents.groups[0].starts.reverse();
const updated = learningPlaces(changed).find(p => p.key === 'free-academies');
assert.equal(updated.count, 2);
assert.deepEqual(updated.examples.map(i => i.id), ['paid-school', 'free-school']);
assert.deepEqual(learningPlaces({shelves: [], items: []}), []);

// The build-time projection, when present, must resolve every starting point
// and category to a real row/route; a shelf reorganization cannot leave a door
// pointing at a section that no longer exists.
const generated = '.docusaurus/materials-index/default/learning-index.json';
if (fs.existsSync(generated)) {
  const catalogue = JSON.parse(fs.readFileSync(generated, 'utf8'));
  const result = learningPlaces(catalogue);
  // The lead door (2026-11-20) and the six places.
  assert.equal(result.length, 7);
  const lead = result[0];
  assert.equal(lead.key, 'ai-coding-classes');
  assert.ok(lead.lead && result.slice(1).every((place) => !place.lead), 'one lead door, first');
  assert.equal(lead.noun, 'classes');
  assert.equal(lead.anchor, 'lroute-university-class-materials-ai-assisted-coding');
  // Its starting points are its route's own starts, in the shelf's order.
  const shelf = catalogue.shelves.find((candidate) => candidate.key === 'university-class-materials');
  const starts = shelf.intents.groups.find((group) => group.key === 'ai-assisted-coding').starts;
  assert.deepEqual(lead.examples.map((item) => item.id), starts.slice(0, 3));
  for (const place of result) {
    assert.ok(place.count > 0);
    for (const item of place.examples) {
      assert.ok(catalogue.items.some(row => row.id === item.id));
      assert.equal(item.shelf, place.query.shelf);
      if (place.query.maker) assert.equal(item.madeBy, place.query.maker);
    }
  }
}
console.log('Learning places: source-derived membership, costs, starts, missing routes and real catalogue passed.');
