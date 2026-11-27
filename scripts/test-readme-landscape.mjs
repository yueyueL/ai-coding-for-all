// The README's landscape section (scripts/lib/readme-landscape.mjs): what it
// draws, counts, orders and escapes, on a catalogue made for the purpose.
// `npm run readme:landscape:check` holds the real README to the real records.
import assert from 'node:assert/strict';
import {END, START, buildModel, generatedSpan, missingLogos, renderSection, spliceReadme, summarize} from './lib/readme-landscape.mjs';

const landscape = {
  categories: [{
    key: 'tools',
    label: 'Tools',
    groups: [{key: 'work', label: 'Work & play'}, {key: 'empty', label: 'Nothing current'}],
    subcategories: [
      {key: 'chat', label: 'Chat [assistants]', group: 'work', items: [
        {kind: 'map-only', id: 'zed-ai', name: 'zed ai', added: '2026-01-02', homepage: 'javascript:alert(1)'},
        {kind: 'map-only', id: 'alpha', name: 'Alpha "Quoted" & <Co>', homepage: 'https://alpha.example/?a=1&b="2"'},
        {kind: 'map-only', id: 'beta-course-1', name: 'Beta course one', homepage: 'https://beta.example/one'},
        {kind: 'map-only', id: 'beta-course-2', name: 'Another Beta course', homepage: 'https://beta.example/two'},
        {kind: 'map-only', id: 'no-art', name: 'No art'},
        {kind: 'map-only', id: 'lost-file', name: 'Lost file'},
        {kind: 'map-only', id: 'gone', name: 'Gone', status: 'retired'},
        {kind: 'map-only', id: 'old', name: 'Old product', lifecycle: 'retired'},
        {kind: 'hub', permalink: '/docs/tools/guide-tool'},
      ]},
      {key: 'single', label: 'Single', group: 'work', items: [{kind: 'map-only', id: 'only', name: 'Only one', homepage: 'https://only.example'}]},
      {key: 'quiet', label: 'Quiet', group: 'empty', items: [{kind: 'map-only', id: 'old-2', name: 'Old two', lifecycle: 'retired'}]},
    ],
  }],
};
const catalogue = {
  landscape,
  logoRows: [
    {slug: 'zed-ai', file: 'zed-ai.png'},
    {slug: 'alpha', file: 'alpha.svg'},
    {slug: 'beta', file: 'beta.png'},
    {slug: 'lost-file', file: 'lost-file.png'},
    {slug: 'old', file: 'old.png'},
    {slug: 'guide-tool', file: 'guide-tool.png'},
    {slug: 'only', file: 'only.png'},
  ],
  aliasGroups: [{brand: 'Beta', asset: 'beta', items: ['beta-course-1', 'beta-course-2']}],
  logoFiles: new Set(['zed-ai.png', 'alpha.svg', 'beta.png', 'old.png', 'guide-tool.png', 'only.png']),
  registry: {},
  pages: new Map([['/docs/tools/guide-tool', {title: 'Guide tool', lastChecked: '2026-03-04', official: 'https://guide.example/'}]]),
  siteUrl: 'https://example.org/site/',
};

const model = buildModel(catalogue);
const [tools] = model.pillars;
const [work] = tools.groups;
const [chat, single] = work.shelves;

// Current entries only: the tombstone and the retired product are not
// counted or drawn, and a group with nothing current is left out.
assert.deepEqual(tools.groups.map((group) => group.key), ['work'], 'a group with no current entry is left out');
assert.equal(chat.count, 7, 'seven current entries on the shelf');
assert.equal(tools.count, 8);
assert.ok(!chat.icons.some((icon) => icon.name === 'Old product'), 'a retired product is not drawn');
// No art, and art whose file is not on disk: counted, not drawn.
assert.equal(chat.withoutLogo, 2);
// Every entry with a logo has its own, even where two share one file (a
// provider's courses), each linked to its own official site.
assert.equal(chat.icons.length, 5, 'zed-ai, alpha, two Beta courses and the hub page');
assert.deepEqual(chat.icons.filter((icon) => icon.file === 'beta.png').map((icon) => icon.url), ['https://beta.example/two', 'https://beta.example/one']);
// A–Z by name, whatever the case: Alpha, Another Beta course, Beta course one, Guide tool, zed ai.
assert.deepEqual(chat.icons.map((icon) => icon.name), ['Alpha "Quoted" & <Co>', 'Another Beta course', 'Beta course one', 'Guide tool', 'zed ai']);
// A hub page opens what its card's Open button opens; an address that is not
// http or https is not a link.
assert.equal(chat.icons.find((icon) => icon.name === 'Guide tool').url, 'https://guide.example/');
assert.equal(chat.icons.find((icon) => icon.name === 'zed ai').url, null);
// The newest date the records carry: the hub page's check, after the row's added date.
assert.equal(model.updated, '2026-03-04');
assert.deepEqual(summarize(model), {entries: 8, logos: 6, linked: 5, shelves: 2});

const section = renderSection(model);
assert.ok(section.startsWith(START) && section.endsWith(END), 'the section carries its markers');
assert.match(section, /\*\*8 entries\*\*, of which 8 tools \(catalogue updated 4 Mar 2026\)/);
assert.match(section, /<summary><b>Tools<\/b> · 8 entries<\/summary>/);
// A group's link ends in the group's own anchor, so the Landscape opens on it.
assert.match(section, /#### \[Work & play\]\(https:\/\/example\.org\/site\/landscape\?pillar=tools&group=work#tools-work\) · 8 entries/);
// A label's brackets cannot end its link; the link keeps the shelf's anchor.
assert.match(section, /\*\*\[Chat \\\[assistants\\\]\]\(https:\/\/example\.org\/site\/landscape\?pillar=tools&group=work#tools-chat\)\*\* · 7 entries, 2 without a logo/);
assert.match(section, /\*\*\[Single\]\([^)]+\)\*\* · 1 entry$/m, 'one entry, and no "without a logo" when every entry has one');
assert.ok(!section.includes('Quiet'), 'a shelf with nothing current is left out');
// Each logo is its own link to its official site; the address and the name
// are text in their attributes, never markup.
assert.match(section, /^<a href="https:\/\/alpha\.example\/\?a=1&amp;b=%222%22"><img src="static\/logos\/alpha\.svg" height="20" alt="Alpha &quot;Quoted&quot; &amp; &lt;Co&gt;"><\/a>$/m);
assert.match(section, /^<a href="https:\/\/beta\.example\/one"><img src="static\/logos\/beta\.png" height="20" alt="Beta course one"><\/a>$/m);
// No link where the address is not a web address: the logo alone.
assert.match(section, /^<img src="static\/logos\/zed-ai\.png" height="20" alt="zed ai">$/m);
assert.ok(!section.includes('javascript:'), 'an unsafe address never reaches the README');
assert.ok(!/<img[^>]*lost-file/.test(section), 'a logo whose file is missing is not drawn');
assert.ok(!section.includes('title="'), 'no title attributes: they took the README past GitHub\'s limit');
// A shelf's logos are one paragraph: no blank line between two of them.
const chatLines = section.slice(section.indexOf('#tools-chat)**')).split('\n').slice(2, 7);
assert.ok(chatLines.every((line) => /^(<a href=|<img )/.test(line)), 'the five logos follow one another, line by line');

// The README: replaced between its markers, refused without them.
const readme = `# Title\n\nBefore.\n\n${START}\nold\n${END}\n\nAfter.\n`;
const next = spliceReadme(readme, section);
assert.ok(next.startsWith('# Title\n\nBefore.\n\n') && next.endsWith('\n\nAfter.\n'));
assert.ok(next.includes(section) && !next.includes('\nold\n'));
assert.throws(() => spliceReadme('# No markers\n', section), /must hold/);
assert.throws(() => spliceReadme(`${readme}${START}\n`, section), /must hold/);
assert.deepEqual(generatedSpan(readme), [5, 7]);
assert.equal(generatedSpan('# none\n'), null);

// A logo the README draws that static/logos no longer has.
assert.deepEqual(missingLogos(next, catalogue.logoFiles), []);
assert.deepEqual(missingLogos(`${next}<img src="static/logos/renamed.png" height="20" alt="x" title="x">`, catalogue.logoFiles), ['renamed.png']);

// A shelf that names a group its pillar does not have is a broken record.
assert.throws(
  () => buildModel({...catalogue, landscape: {categories: [{...landscape.categories[0], subcategories: [{key: 'x', label: 'X', group: 'nowhere', items: []}]}]}}),
  /names group 'nowhere'/,
);

console.log('readme landscape: current entries only, every logo linked to its own official site (web addresses only), A–Z, counted without a logo, escaped, spliced between its markers.');
