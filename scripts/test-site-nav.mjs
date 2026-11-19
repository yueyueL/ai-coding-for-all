// CHECK — the navigation model every surface reads (src/data/siteNav.ts).
//
// The header, the phone drawer, the footer, the no-script menu, the tab rows
// and the breadcrumbs are all built from that one file, so its rules are
// tested here once, against the module itself and the repository's own
// pages: the seven subjects, where each is lit, which row and crumbs a page
// gets, and that every route it names is a page that exists.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import explorePages from '../plugins/explore-pages.js';
import {
  FOOTER_COLUMNS,
  SHORTCUTS,
  START_LINE,
  SUBJECTS,
  carriedHref,
  leadingCrumbs,
  litRegex,
  subjectOf,
  tabRowFor,
} from '../src/data/siteNav.ts';

const root = process.cwd();
const BASE = '/ai-coding-for-all/';
let passed = 0;
function check(name, run) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}

const words = (label) => label.split(/\s+/).length;
const allTabs = SUBJECTS.flatMap((subject) => subject.tabs.map((tab) => ({subject, tab})));

check('seven subjects, in the header order, one front door each', () => {
  assert.deepEqual(
    SUBJECTS.map((subject) => [subject.label, subject.to]),
    [
      ['Start here', '/docs/start-here/paths/the-full-path'],
      ['Tools', '/docs/tools'],
      ['Learn', '/learning'],
      ['People', '/people'],
      ['Opportunities', '/opportunity-navigator'],
      ['Explore', '/explore'],
      ['Landscape', '/landscape'],
    ],
  );
  assert.equal(new Set(SUBJECTS.map((subject) => subject.id)).size, 7);
});

check('a row has at most six tabs, the first is the front door, and no label is longer than three words', () => {
  for (const subject of SUBJECTS) {
    assert.ok(words(subject.label) <= 3, subject.label);
    assert.ok(subject.tabs.length <= 6, `${subject.label}: ${subject.tabs.length} tabs`);
    if (subject.tabs.length > 0) assert.equal(subject.tabs[0].to, subject.to, `${subject.label}: the first tab is its front door`);
    assert.equal(new Set(subject.tabs.map((tab) => tab.id)).size, subject.tabs.length, `${subject.label}: tab ids`);
    assert.equal(new Set(subject.tabs.map((tab) => tab.label)).size, subject.tabs.length, `${subject.label}: tab labels`);
    for (const tab of subject.tabs) assert.ok(words(tab.label) <= 3, `${subject.label} › ${tab.label}`);
  }
  assert.deepEqual(SUBJECTS.find((subject) => subject.id === 'landscape').tabs, [], 'the Landscape has its own view switch');
});

check('the rows are the decided ones', () => {
  const rows = Object.fromEntries(SUBJECTS.map((subject) => [subject.label, subject.tabs.map((tab) => `${tab.label} → ${tab.to}`)]));
  assert.deepEqual(rows, {
    'Start here': [
      'Guided path → /docs/start-here/paths/the-full-path',
      'Tutorials → /docs/tutorials',
      'Skills → /docs/skills',
      'Handbook → /docs/handbook',
      'Glossary → /docs/start-here/glossary',
      'Help → /docs/help',
    ],
    Tools: ['Choose a tool → /docs/tools', 'All tools → /landscape?pillar=tools', 'By maker → /made-by'],
    Learn: [
      'Learning map → /learning',
      'Courses → /docs/learn/courses',
      'In your language → /language-navigator',
      'By your situation → /docs/learn/collections',
      'Guides → /docs/learn',
    ],
    People: ['People to follow → /people', 'Communities → /docs/opportunities/communities', 'Forums & Q&A → /docs/learn/forums-qa'],
    Opportunities: ['Navigator → /opportunity-navigator', 'Closing soon → /closing-soon', 'Guides → /docs/opportunities'],
    Explore: ['The field → /explore', 'Organizations → /made-by', 'What’s new → /new', 'Updates → /updates'],
    Landscape: [],
  });
});

// One row per page the site has: every Markdown page under docs/ at its
// route, the site's own pages, and addresses that must light nothing.
function docsRoutes(dir = path.join(root, 'docs'), prefix = '/docs') {
  const out = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) out.push(...docsRoutes(path.join(dir, entry.name), `${prefix}/${entry.name}`));
    else if (/\.mdx?$/.test(entry.name)) {
      const name = entry.name.replace(/\.mdx?$/, '');
      out.push(name === 'index' ? prefix : `${prefix}/${name}`);
    }
  }
  return out;
}
const DOCS = docsRoutes();
const SITE_PAGES = [
  '/learning', '/language-navigator', '/people', '/opportunity-navigator', '/opportunity-navigator/for/students',
  '/closing-soon', '/explore', '/explore/ai-agents', '/explore/security', '/made-by', '/made-by/github', '/new',
  '/updates', '/updates/2026/10/17/free-ai-coding-october', '/updates/tags', '/materials', '/docs/tags',
  '/docs/tags/newcomer', '/landscape',
];
const UNOWNED = ['/', '/search', '/docs', '/learn', '/learnings', '/explorer', '/peoples', '/new-things', '/landscapes'];

check(`one subject per page, and the navbar's rule agrees with it on ${DOCS.length} docs pages and the site's own`, () => {
  const regexes = SUBJECTS.map((subject) => [subject, new RegExp(litRegex(subject.id, BASE))]);
  for (const route of [...DOCS, ...SITE_PAGES, ...UNOWNED]) {
    const owner = subjectOf(route);
    for (const variant of [route, `${route === '/' ? '' : route}/`]) {
      const lit = regexes.filter(([, regex]) => regex.test(`${BASE.slice(0, -1)}${variant}`)).map(([subject]) => subject.id);
      assert.deepEqual(lit, owner ? [owner.id] : [], `${variant}: lit ${JSON.stringify(lit)}, owner ${owner?.id ?? 'none'}`);
    }
    if (UNOWNED.includes(route)) assert.equal(owner, null, `${route} sits in no subject`);
    else assert.ok(owner, `${route} sits in a subject`);
  }
});

check('every docs section sits in a subject, so every docs page has a first crumb', () => {
  const sections = fs.readdirSync(path.join(root, 'docs'), {withFileTypes: true}).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.ok(sections.length >= 8);
  for (const section of sections) assert.ok(subjectOf(`/docs/${section}/any-page`), `docs/${section} is in no subject (src/data/siteNav.ts owns)`);
  for (const route of DOCS) {
    if (tabRowFor(route)) continue;
    assert.ok(leadingCrumbs(route).length >= 1, `${route} has neither a tab row nor a leading crumb`);
  }
});

check('the lit rule is the decided one', () => {
  const lit = (route) => subjectOf(route)?.label ?? null;
  for (const [route, label] of [
    ['/docs/start-here/glossary', 'Start here'],
    ['/docs/start-here/how-we-verify', 'Start here'],
    ['/docs/tutorials/first-steps', 'Start here'],
    ['/docs/skills', 'Start here'],
    ['/docs/handbook', 'Start here'],
    ['/docs/help/report-a-problem', 'Start here'],
    ['/docs/tools/editors/cursor', 'Tools'],
    ['/learning', 'Learn'],
    ['/docs/learn', 'Learn'],
    ['/docs/learn/courses/coding-foundations', 'Learn'],
    ['/docs/learn/collections', 'Learn'],
    ['/language-navigator', 'Learn'],
    ['/docs/learn/forums-qa', 'People'],
    ['/docs/learn/forums-qa/stack-overflow', 'People'],
    ['/docs/learn/forums-qa-extra', 'Learn'],
    ['/people', 'People'],
    ['/docs/opportunities/communities', 'People'],
    ['/docs/opportunities/communities/any', 'People'],
    ['/docs/opportunities', 'Opportunities'],
    ['/docs/opportunities/model-apis/groq', 'Opportunities'],
    ['/opportunity-navigator/for/students', 'Opportunities'],
    ['/closing-soon', 'Opportunities'],
    ['/explore/ai-agents', 'Explore'],
    ['/made-by/github', 'Explore'],
    ['/new', 'Explore'],
    ['/updates/2026/10/17/free-ai-coding-october', 'Explore'],
    ['/materials', 'Explore'],
    ['/landscape', 'Landscape'],
    ['/landscape?pillar=tools', 'Landscape'],
    ['/', null],
    ['/search', null],
  ]) {
    assert.equal(lit(route), label, route);
  }
});

check('a page gets its subject\'s row with the right tab current; a deeper docs page gets none', () => {
  const row = (route) => {
    const found = tabRowFor(route);
    return found ? `${found.subject.label} | ${found.current?.label ?? '—'}` : null;
  };
  for (const [route, expected] of [
    ['/learning', 'Learn | Learning map'],
    ['/learning/', 'Learn | Learning map'],
    ['/language-navigator', 'Learn | In your language'],
    ['/docs/learn', 'Learn | Guides'],
    ['/docs/learn/courses', 'Learn | Courses'],
    ['/docs/learn/collections', 'Learn | By your situation'],
    ['/docs/learn/forums-qa', 'People | Forums & Q&A'],
    ['/docs/opportunities/communities', 'People | Communities'],
    ['/people', 'People | People to follow'],
    ['/opportunity-navigator', 'Opportunities | Navigator'],
    ['/opportunity-navigator/for/students', 'Opportunities | Navigator'],
    ['/closing-soon', 'Opportunities | Closing soon'],
    ['/docs/opportunities', 'Opportunities | Guides'],
    ['/explore', 'Explore | The field'],
    ['/explore/ai-agents', 'Explore | The field'],
    ['/explore/security', 'Explore | The field'],
    ['/made-by', 'Explore | Organizations'],
    ['/made-by/github', 'Explore | Organizations'],
    ['/new', 'Explore | What’s new'],
    ['/updates', 'Explore | Updates'],
    ['/materials', 'Explore | —'],
    ['/docs/tools', 'Tools | Choose a tool'],
    ['/docs/tutorials', 'Start here | Tutorials'],
    ['/docs/skills', 'Start here | Skills'],
    ['/docs/handbook', 'Start here | Handbook'],
    ['/docs/help', 'Start here | Help'],
    ['/docs/start-here/glossary', 'Start here | Glossary'],
    ['/docs/start-here/paths/the-full-path', 'Start here | Guided path'],
    ['/docs/tools/editors/cursor', null],
    ['/docs/learn/courses/coding-foundations', null],
    ['/docs/tutorials/first-steps', null],
    ['/docs/start-here/how-we-verify', null],
    ['/docs/tags/newcomer', null],
    ['/landscape', null],
    ['/', null],
    ['/search', null],
  ]) {
    assert.equal(row(route), expected, route);
  }
});

check('a docs page opens with its subject, to the subject\'s front door; Start here names the section next', () => {
  const trail = (route) => leadingCrumbs(route).map((crumb) => `${crumb.label} → ${crumb.to}`);
  assert.deepEqual(trail('/docs/learn/courses/coding-foundations/harvard-cs50x'), ['Learn → /learning']);
  assert.deepEqual(trail('/docs/opportunities/model-apis/groq'), ['Opportunities → /opportunity-navigator']);
  assert.deepEqual(trail('/docs/tools/editors/cursor'), ['Tools → /docs/tools']);
  assert.deepEqual(trail('/docs/start-here/how-we-verify'), ['Start here → /docs/start-here/paths/the-full-path']);
  assert.deepEqual(trail('/docs/tutorials/first-steps/x'), ['Start here → /docs/start-here/paths/the-full-path', 'Tutorials → /docs/tutorials']);
  assert.deepEqual(trail('/docs/help/report-a-problem'), ['Start here → /docs/start-here/paths/the-full-path', 'Help → /docs/help']);
  assert.deepEqual(trail('/docs/opportunities/communities/x'), ['People → /people']);
  assert.deepEqual(trail('/docs/learn/forums-qa/x'), ['People → /people']);
  // A front door is not its own parent.
  assert.deepEqual(trail('/docs/tools'), []);
  assert.deepEqual(trail('/docs/start-here/paths/the-full-path'), []);
  assert.deepEqual(trail('/docs/tutorials'), ['Start here → /docs/start-here/paths/the-full-path']);
});

check('the footer is the header\'s subjects in its order, then the project; the drawer has six shortcuts', () => {
  assert.deepEqual(FOOTER_COLUMNS.map((column) => column.title), ['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore & project']);
  assert.deepEqual(
    FOOTER_COLUMNS.map((column) => column.links.map((link) => link.label)),
    [
      ['Guided path', 'Tutorials', 'Skills', 'Handbook', 'Glossary', 'Help'],
      ['Choose a tool', 'All tools', 'Companies & organizations'],
      ['Learning map', 'Courses', 'Learn in your language', 'By your situation', 'Learning guides'],
      ['People to follow', 'Communities', 'Forums & Q&A'],
      ['Opportunity Navigator', 'Closing soon', 'Opportunity guides'],
      ['Explore the field', 'Landscape', 'What’s new', 'Updates', 'RSS feed', 'Our pages by tag', 'How we verify', 'Report a problem', 'Suggest a resource'],
    ],
  );
  // The first five columns are their rows: same routes, same order.
  for (const [index, subject] of SUBJECTS.slice(0, 5).entries()) {
    assert.deepEqual(FOOTER_COLUMNS[index].links.map((link) => link.to), subject.tabs.map((tab) => tab.to), subject.label);
  }
  const labels = FOOTER_COLUMNS.flatMap((column) => column.links.map((link) => link.label));
  assert.equal(new Set(labels).size, labels.length, 'no footer label names two places');
  assert.deepEqual(SHORTCUTS.map((link) => link.label), ['Tutorials', 'Communities', 'Learn in your language', 'Closing soon', 'What’s new', 'Help']);
  for (const link of SHORTCUTS) assert.ok(allTabs.some(({tab}) => tab.to === link.to), `${link.label} is a tab somewhere`);
  assert.equal(START_LINE, 'New to coding? The free guided path');
});

// Routes the site builds that are not a Markdown page or a file in src/pages.
const PLUGIN_ROUTES = new Set(['/explore', '/made-by', '/new', '/closing-soon', '/updates', '/opportunity-navigator']);
check('every route the navigation names is a page the repository builds, and none is a redirect', () => {
  const redirects = JSON.parse(fs.readFileSync(path.join(root, 'data/redirects.json'), 'utf8')).redirects;
  const redirected = new Set(redirects.flatMap((entry) => (Array.isArray(entry.from) ? entry.from : [entry.from])));
  const exists = (route) => {
    const bare = route.split(/[?#]/)[0];
    if (PLUGIN_ROUTES.has(bare)) return true;
    if (bare.startsWith('/docs/')) return DOCS.includes(bare);
    return ['.tsx', '.mdx', '.md'].some((ext) => fs.existsSync(path.join(root, 'src/pages', `${bare.slice(1)}${ext}`)));
  };
  const routes = [
    ...SUBJECTS.map((subject) => subject.to),
    ...allTabs.map(({tab}) => tab.to),
    ...SHORTCUTS.map((link) => link.to),
    ...FOOTER_COLUMNS.flatMap((column) => column.links.filter((link) => !link.file).map((link) => link.to)),
  ];
  for (const route of new Set(routes)) {
    assert.ok(exists(route), `${route} is not a page`);
    assert.ok(!redirected.has(route.split(/[?#]/)[0]), `${route} is a redirect (data/redirects.json): link the live page`);
  }
  // With a build present, the same against the built files.
  const build = path.join(root, 'build');
  if (fs.existsSync(path.join(build, 'index.html'))) {
    for (const route of new Set(routes)) {
      const bare = route.split(/[?#]/)[0].slice(1);
      const file = [path.join(build, `${bare}.html`), path.join(build, bare, 'index.html')].find((candidate) => fs.existsSync(candidate));
      assert.ok(file, `${route}: no built page`);
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /http-equiv=["']?refresh/i, `${route}: the built page is a redirect stub`);
    }
  }
});

check('the site config and the components read this file; none spells the menu itself', () => {
  const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
  assert.match(config, /from '\.\/src\/data\/siteNav'/);
  assert.match(config, /SUBJECTS\.map\(/, 'the bar is the subjects');
  assert.match(config, /FOOTER_COLUMNS\.map\(/, 'the footer is the columns');
  assert.doesNotMatch(config, /type: 'dropdown'/, 'no dropdown in the bar');
  for (const file of [
    'src/components/PillarNav/index.tsx',
    'src/components/NoScriptNavigation/index.tsx',
    'src/theme/Navbar/MobileSidebar/PrimaryMenu/index.tsx',
    'src/theme/DocBreadcrumbs/index.tsx',
  ]) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(text, /@site\/src\/data\/siteNav/, `${file} reads the nav data`);
    const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    for (const label of ['Learning map', 'Opportunity Navigator', 'Closing soon', 'Communities', 'Tutorials']) {
      assert.ok(!code.includes(`>${label}<`) && !code.includes(`'${label}'`), `${file} hard-codes "${label}"`);
    }
  }
});

check("each /explore view's own footer door is in the footer under the view's own label", () => {
  const placed = new Map(FOOTER_COLUMNS.flatMap((column) => column.links.map((link) => [link.to, link.label])));
  assert.ok(explorePages.FOOTER_LINKS.length >= 1);
  for (const door of explorePages.FOOTER_LINKS) {
    assert.equal(placed.get(door.to), door.label, `${door.to}: plugins/explore-views names it "${door.label}"`);
  }
});

check('the Opportunities tabs carry the country and the group between the views', () => {
  const tabs = new Map(SUBJECTS.find((subject) => subject.id === 'opportunities').tabs.map((tab) => [tab.id, tab]));
  const [navigator, closing, guides] = ['navigator', 'closing', 'guides'].map((id) => tabs.get(id));
  // A group page's group and country go to Closing soon...
  assert.equal(carriedHref(closing, '/opportunity-navigator/for/students', '?region=Kenya'), '/closing-soon?country=Kenya&for=students');
  // ...while the Navigator's own tab still leads up to its landing.
  assert.equal(carriedHref(navigator, '/opportunity-navigator/for/students', '?region=Kenya'), '/opportunity-navigator?region=Kenya');
  // Closing soon's group opens the group's page.
  assert.equal(carriedHref(navigator, '/closing-soon', '?for=students&country=India'), '/opportunity-navigator/for/students?region=India');
  // "anyone" and a malformed key are not groups; the Guides tab carries nothing.
  assert.equal(carriedHref(closing, '/opportunity-navigator/for/anyone', ''), '/closing-soon');
  assert.equal(carriedHref(navigator, '/closing-soon', '?for=../x'), '/opportunity-navigator');
  assert.equal(carriedHref(guides, '/closing-soon', '?for=students&country=India'), '/docs/opportunities');
});

console.log(`Site navigation tests passed (${passed}).`);
