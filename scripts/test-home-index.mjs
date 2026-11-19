// The homepage's index (plugins/lib/home-index.js), on fixtures and on the
// real files: which Featured logos a column shows, the counts it prints, and
// the People column as the People page's own module gives it.
//
//   node scripts/test-home-index.mjs      (npm run test:hub-time runs it)
//
// The rules under test are the ones a reader could ask about:
//   - a pillar's count is every row on its shelves, a group's the rows of its
//     shelves — the Landscape's own sums; its live count leaves out the rows
//     whose thing was withdrawn, as /learning does;
//   - the logos are Featured rows (`landmark`) with a logo, one from each
//     group in turn, in the map's order, a logo once, at most eight; never a
//     retired row; each links where the row's card is;
//   - the People column is the page's own lanes, order and marks.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const {HOME_MARKS, entryHref, featuredMarks, homePillars, shelfDoor, readHomePeople} = require('../plugins/lib/home-index.js');

const row = (id, extra = {}) => ({id, name: `Name ${id}`, external: true, ...extra});
const featured = (id, logo = `/logos/${id}.svg`, extra = {}) => row(id, {landmark: 'Why.', logo, ...extra});

const category = {
  key: 'tools',
  label: 'Tools',
  groups: [{key: 'g1', label: 'Group one'}, {key: 'g2', label: 'Group two'}, {key: 'g3', label: 'Group three'}],
  subcategories: [
    {key: 's1', label: 'Shelf one', group: 'g1', items: [row('plain'), featured('a1'), featured('a2'), featured('no-logo', null), featured('a3')]},
    {key: 's2', label: 'Shelf two', group: 'g2', items: [featured('b1'), featured('b-dup', '/logos/a1.svg'), featured('b2')]},
    {key: 's3', label: 'Shelf three', group: 'g1', items: [featured('a4', '/logos/a4.svg', {external: false, onSite: [{permalink: '/docs/tools/a4'}]})]},
    {key: 's4', label: 'Shelf four', group: 'g3', items: [featured('gone', '/logos/gone.svg', {lifecycle: 'retired'}), row('c-plain')]},
  ],
};
const sectionPages = {s1: '/docs/tools/one', s3: '/docs/tools/three'};

{
  const marks = featuredMarks(category, sectionPages);
  assert.deepEqual(
    marks.map((mark) => mark.id),
    ['a1', 'b1', 'a2', 'b2', 'a3', 'a4'],
    'one from each group in turn, in the map\'s order; a row with no logo, a logo already shown and a retired row are passed over',
  );
  assert.equal(marks.find((mark) => mark.id === 'a1').href, '/docs/tools/one#shelf-entry-a1', 'a map-only row on a shelf with a page: its card there');
  assert.equal(marks.find((mark) => mark.id === 'a4').href, '/docs/tools/a4', 'a row with its own page: that page');
  assert.equal(marks.find((mark) => mark.id === 'b1').href, '/landscape?q=Name%20b1#landscape-entry-b1', 'a row on a shelf with no page: its tile on the map');
  assert.deepEqual(Object.keys(marks[0]), ['id', 'name', 'logo', 'href'], 'only what the page draws');
  assert.deepEqual(featuredMarks(category, sectionPages, 3).map((mark) => mark.id), ['a1', 'b1', 'a2'], 'never more than the limit');
  assert.equal(HOME_MARKS, 8);
  assert.equal(entryHref(row('x'), 'nowhere', {}), '/landscape?q=Name%20x#landscape-entry-x');
}

{
  const [pillar] = homePillars({categories: [category]}, sectionPages);
  assert.equal(pillar.count, 11, 'a pillar is every row on its shelves');
  assert.deepEqual(
    pillar.groups,
    [{key: 'g1', label: 'Group one', count: 6}, {key: 'g2', label: 'Group two', count: 3}, {key: 'g3', label: 'Group three', count: 2}],
    'the manifest\'s groups in its order, each the rows of its shelves',
  );
  assert.equal(pillar.groups.reduce((sum, group) => sum + group.count, 0), pillar.count, 'the groups add up to the pillar');
  assert.equal(pillar.live, 10, 'what can be opened today: the withdrawn row is left out');
  assert.deepEqual(shelfDoor({categories: [category]}, sectionPages, 's1'), {label: 'Shelf one', count: 5, href: '/docs/tools/one'});
  assert.equal(shelfDoor({categories: [category]}, sectionPages, 's2'), null, 'a shelf with no page gets no door');
  assert.equal(shelfDoor({categories: [category]}, sectionPages, 'renamed'), null, 'nor does a shelf that is gone');
}

// The People column, against the real files and the page's own module.
{
  const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const {people} = JSON.parse(fs.readFileSync(path.join(siteDir, 'data', 'people.json'), 'utf8'));
  const column = readHomePeople(siteDir);
  assert.equal(column.count, people.length);
  assert.equal(column.purposes.reduce((sum, purpose) => sum + purpose.count, 0), people.length, 'everyone has one purpose');
  for (const purpose of column.purposes) {
    assert.ok(purpose.label && purpose.count > 0, `${purpose.key} has a label and people`);
    assert.equal(purpose.count, people.filter((person) => person.purpose === purpose.key).length);
  }
  assert.equal(column.faces.length, HOME_MARKS, 'eight faces');
  assert.equal(new Set(column.faces.map((face) => face.id)).size, column.faces.length, 'nobody twice');
  const byId = new Map(people.map((person) => [person.id, person]));
  for (const face of column.faces) {
    const person = byId.get(face.id);
    assert.ok(person?.startFor?.length, `${face.name} is a suggested starting point`);
    assert.equal(face.name, person.name);
    assert.equal(face.src, person.avatar ?? undefined, 'their reviewed avatar, or none');
    assert.ok(face.initials && Number.isInteger(face.hue), 'and always their monogram and hue, for when there is no picture');
  }
  // The first lane's people come first, by name, as /people introduces them.
  const firstLane = column.faces.map((face) => byId.get(face.id).startFor);
  const lane = firstLane[0].find((key) => firstLane.slice(0, 4).every((lanes) => lanes.includes(key)));
  assert.ok(lane, 'the first faces share the first lane');
  assert.deepEqual(readHomePeople(siteDir, 2).faces.map((face) => face.id), column.faces.slice(0, 2).map((face) => face.id), 'a shorter row is the start of the longer one');
}

console.log('home index: Featured marks, counts, shelf doors and the People column behave as stated.');
