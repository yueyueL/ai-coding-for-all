// CHECK — view 'guides' (/explore/<topic>, one open chapter per area since
// 2026-10-17; plugins/lib/explore-guides.js says what each part holds).
//
// Run by scripts/test-explore.mjs (VIEW TESTS), with every module already
// built twice and compared byte for byte. What is checked here:
//   1. the rules, on fixtures: clip, percent, windowDate, freeFirst; the
//      areaGuides section checker (unknown topic or anchor, too many terms, a
//      repeat, the area's own term, a kept skill the rule no longer proposes,
//      a parts guide that names nothing or says a statistics word, a route
//      judged partial against a page it no longer points to); the activity
//      fact reader (a tutorial's line, the paths' list form, a page with no
//      time, heads cut where the page starts explaining and never reworded);
//      and the areaChapters checker (every problem it names, on the real
//      section changed one way at a time);
//   2. every module: one per topic, within 20 KiB gzip, no row summary, no
//      "open to you"; the guide's address is the one /landscape and /learning
//      link; the route page links back;
//   3. what the area is and why it matters: the area's own sentence, the
//      chapter's gist and why, its source a real page, no digit in either;
//   4. start: the area's ordered route ('part' exactly where judged), and
//      "Do this first", whose time, device, cost and account are the page's
//      own fact line, read again here from the page;
//   5. tools: every group a tools group of the area (its own part or one it
//      shares), each once, none a pipeline stage already holds; a newcomer's
//      order — the groups holding a pick or a Featured entry of the area
//      first in shelf order, then those with a suggested starting point in
//      it, then the rest, own before shared; each group's link and count
//      its heading's; each named tool one of the group's own, with its logo
//      and cost label as its record has them; the first few in full, the
//      rest by name;
//   6. learn: the Hub's explaining pages by the page rule; each level's count
//      what /learning shows, its names mainly about the area, free first, a
//      single non-English language after the rest and tagged; the skills a
//      person kept; research hand-offs per evidence shelf;
//   7. people: named only with a reason, in the model's order, each with the
//      photo /people draws (a file that exists) and where to follow them;
//   8. ways in: the model's names at build (standing first, dated only two
//      weeks or more after the build), each saying who can apply in the
//      words its own record gives;
//   9. how it connects: every area the model joins this one to, in its
//      order, then the authored extras, each with its sentence and source;
//      the next stop one of them; the landing's tile says the same sentences;
//  10. sections: a section shows exactly when it holds something, under the
//      addresses the 2026-09-29 guides used for the same answers;
//  11. the pipeline strip (the RAG route's line of stages);
//  12. with a fresh build: every shown section an h2 with its id, no heading
//      inside a <summary>, no digit in any h1 or h2 (counts live in links),
//      every logo and face beside a printed name, under the element budget.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';

/** The richest guide's element budget, in tags of its built HTML: under
 * 1,200 since 2026-09-29 (then 1,146 on AI agents, the Parts step alone 362).
 * The open chapter of 2026-10-17 shows every section with no tap and is
 * 938 tags on AI agents, so the budget holds as it was.
 *
 * Split in two on 2026-10-27, with the guide's own share unchanged. The
 * budget was set when the site frame (head, navbar, footer) was 187 tags;
 * round 2 grew the frame by design on every page (the Browse menu's groups
 * and one-line descriptions, +48; the footer's sitemap groups, +17), and
 * AI agents reached 1,232 with its <main> at 970. So the guide's <main> keeps
 * the 1,013 it always had (1,200 − 187), and the frame gets its own budget,
 * so that growth is caught too instead of being charged to one guide. */
const MAX_ELEMENTS = 1200;
const FRAME_AT_BUDGET = 187;
const MAX_MAIN_ELEMENTS = MAX_ELEMENTS - FRAME_AT_BUDGET;
const MAX_FRAME_ELEMENTS = 280;

export default async function guidesChecks({check, assert, model, explore, modules, root, generated, input, view, useBuild}) {
  const load = async (file) => (await import(pathToFileURL(path.join(root, 'plugins', 'lib', file)).href)).default;
  const guides = await load('explore-guides.js');
  const chaptersLib = await load('explore-chapters.js');
  const activities = await load('explore-activities.js');
  const pipelineLib = await load('explore-guides-pipeline.js');
  const words = await load('explore-words.js');
  const {openToAnyone} = await load('access-countries.js');
  const {areaGuidePath} = await load('explore-paths.js');
  const {LIMITS, SHOWN, SECTIONS, OLD_ANCHORS, clip, percent, windowDate, freeFirst, skillCandidates, explainerPages, areaGuidesProblems, EXPLAINER_SECTIONS, EXPLAINER_FOCUS} = guides;
  const {FOLD_PHONE} = await load('fold-rule.js');
  // A chapter's list shows its first few and a "Show all N" tail only when
  // the tail hides enough (plugins/lib/fold-rule.js); otherwise it is whole.
  const foldsAt = (list, first, label) => {
    if (list.more.length === 0) return;
    assert.equal(list.shown.length, first, `${label}: the tail starts after ${first}`);
    assert.ok(list.more.length >= FOLD_PHONE.minHidden, `${label}: a tail of ${list.more.length} is too short to fold`);
  };
  const moduleOf = (key) => JSON.parse(modules[`explore-topic-${key}.json`]);
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const rowOf = (id) => rowById.get(id);
  const section = input.viewSections.areaGuides;
  const chapters = input.viewSections.areaChapters;
  const pipelines = input.viewSections.pipelines;
  const docSource = (permalink) => input.docSources[permalink] ?? (permalink === input.glossaryPermalink ? input.glossaryMd : null);
  const contextWith = (sources = {}) =>
    explore.sectionContext(model, input.vocab, {
      docPageLinks: input.docPageLinks,
      docSource: (permalink) => (Object.hasOwn(sources, permalink) ? sources[permalink] : docSource(permalink)),
    });
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const titleOf = new Map(input.docPageLinks.map((page) => [page.permalink, page.title]));
  const lineById = new Map([...model.questions, ...model.trackLines, ...model.restLines].map((line) => [line.id, line]));
  const keys = model.topicKeys;

  // --- 1. rules on fixtures ---------------------------------------------------
  check('clip: text at or under the limit is kept; longer text is cut at a word, with an ellipsis, within the limit', () => {
    assert.equal(clip('  short   line '), 'short line');
    const exact = 'x'.repeat(140);
    assert.equal(clip(exact), exact);
    const long = `${'word '.repeat(40)}end`;
    const cut = clip(long);
    assert.ok(cut.length <= 140, `${cut.length}`);
    assert.ok(cut.endsWith('…'));
    assert.ok(!cut.includes('wor…'), 'cut at a word boundary');
    assert.equal(clip('y'.repeat(200)).length, 140);
    assert.equal(clip('a, b, c', 5), 'a, b…');
  });
  check('percent, windowDate and freeFirst: free before paid, one non-English language after the rest within each, order kept', () => {
    assert.equal(percent(155, 206), 75);
    assert.equal(percent(1, 0), 0);
    assert.equal(windowDate('2026-10-05 — registration note'), '2026-10-05');
    assert.equal(windowDate(null), null);
    assert.equal(windowDate('rolling'), 'rolling');
    const rows = [
      {id: 'paid-en', cost: 'paid', nonEnglish: false},
      {id: 'free-ko', cost: 'free', nonEnglish: true},
      {id: 'free-en', cost: 'free', nonEnglish: false},
      {id: 'tier-de', cost: 'free-tier', nonEnglish: true},
      {id: 'free-en-2', cost: 'free', nonEnglish: false},
      {id: 'unknown-en', cost: 'unknown', nonEnglish: false},
    ];
    assert.deepEqual(freeFirst(rows).map((row) => row.id), ['free-en', 'free-en-2', 'free-ko', 'paid-en', 'unknown-en', 'tier-de']);
  });
  check('areaGuides checker: names every problem, and passes the real section', () => {
    const context = contextWith();
    assert.deepEqual(areaGuidesProblems(section, context), []);
    const clean = Object.fromEntries(keys.map((key) => [key, []]));
    assert.deepEqual(areaGuidesProblems({keyTerms: clean, skills: clean}, context), []);
    const areaTermTopic = keys.slice(3).find((key) => model.topics[key].areaTerm);
    const candidates = skillCandidates(model);
    const withSkills = keys.find((key) => candidates[key].size > 0);
    const notProposed = input.vocab.skillKeys.find((skill) => !candidates[withSkills].has(skill));
    const badTerms = {
      ...clean,
      'fx-not-a-topic': [],
      [keys[0]]: ['no-such-anchor', 'token', 'token'],
      [keys[1]]: ['token', 'prompt', 'model', 'git', 'diff', 'commit', 'branch'],
      [areaTermTopic]: [model.topics[areaTermTopic].areaTerm],
    };
    delete badTerms[keys[2]];
    const badSkills = {...clean, [withSkills]: [notProposed, 'no-such-skill', notProposed]};
    delete badSkills[keys[3]];
    const problems = areaGuidesProblems(
      {
        keyTerms: badTerms,
        skills: badSkills,
        partsGuide: {[keys[0]]: {page: '/docs/no-such-page', lead: 'Twice the chance of a match.'}, [keys[1]]: {page: '/docs/start-here/glossary'}},
        extra: 1,
      },
      context,
    ).join('\n');
    for (const needle of [
      "unknown key 'extra'",
      `keyTerms has no entry for '${keys[2]}'`,
      "'fx-not-a-topic', which is not",
      "'no-such-anchor', which is not a glossary",
      "lists 'token' twice",
      'lists 7 terms',
      "the area's own term",
      `skills has no entry for '${keys[3]}'`,
      `keeps '${notProposed}', which the rule no longer proposes`,
      "'no-such-skill', which is not a SKILL_LABELS key",
      `lists '${notProposed}' twice`,
      "'/docs/no-such-page', which is not a docs page",
      "lead says 'chance'",
      'needs a lead',
    ]) {
      assert.ok(problems.includes(needle), `missing: ${needle}\n${problems}`);
    }
  });
  check('areaGuides checker: routeParts names an area with a route, the page it was judged against, and a plain why', () => {
    const context = contextWith();
    const routes = input.vocab.topicRoutes;
    const routed = keys.filter((key) => routes[key]);
    const unrouted = keys.find((key) => !routes[key]);
    const [a, b, c, d] = routed;
    const base = {keyTerms: section.keyTerms, skills: section.skills};
    assert.deepEqual(areaGuidesProblems({...base, routeParts: {[a]: {page: routes[a], why: 'It answers one part of the area.'}}}, context), [], 'a clean entry');
    const bad = {
      [a]: {page: '/docs/somewhere-else', why: 'It answers one part.'},
      [b]: {page: routes[b]},
      [c]: {page: routes[c], why: 'Twice the chance of a match.', color: 'blue'},
      [d]: 'part',
      'fx-not-a-topic': {page: '/docs', why: 'x'},
    };
    if (unrouted) bad[unrouted] = {page: '/docs', why: 'It answers one part.'};
    const problems = areaGuidesProblems({...base, routeParts: bad}, context).join('\n');
    for (const needle of [
      `routeParts['${a}'] was judged against '/docs/somewhere-else', but TOPIC_ROUTES now points to '${routes[a]}'`,
      `routeParts['${b}'] needs a why`,
      `routeParts['${c}'] why says 'chance'`,
      `routeParts['${c}']: unknown key 'color'`,
      `routeParts['${d}'] must be {page, why}`,
      "routeParts names 'fx-not-a-topic', which is not a TOPIC_LABELS key",
      ...(unrouted ? [`routeParts['${unrouted}'] flags a route, but '${unrouted}' has no TOPIC_ROUTES page`] : []),
    ]) {
      assert.ok(problems.includes(needle), `missing: ${needle}\n${problems}`);
    }
  });
  check('activity facts: the fact line a page opens with, each value cut where the page starts explaining, never reworded', () => {
    const page = [
      '---',
      'title: A tutorial',
      'tutorial_status: experimental',
      '---',
      '',
      '> **Status: experimental.** A note before the line, with no time in it.',
      '',
      '**Result:** a thing you keep · **Time:** 60–90 minutes (plus days of',
      'waiting, which is normal) · **Device:** anything with a browser — or a phone ·',
      '**Cost:** free · **Account:** a free [GitHub](https://github.com) account',
      '',
      'Body text that mentions **Time:** again is never read.',
    ].join('\n');
    assert.deepEqual(activities.activityFacts(page), {
      time: '60–90 minutes',
      device: 'Anything with a browser',
      cost: 'Free',
      account: 'A free GitHub account',
      status: 'experimental',
    });
    // The paths' list form: one bold label per line item.
    const list = ['---', 'title: A path', '---', '', '- **Time:** about an hour', '- **Device:** a phone and a browser are enough. There is a computer route too.', '- **Cost:** $0. Nothing on this path asks for a card.'].join('\n');
    assert.deepEqual(activities.activityFacts(list), {time: 'About an hour', device: 'A phone and a browser are enough', cost: '$0', account: null, status: null});
    assert.equal(activities.activityFacts('---\ntitle: No line\n---\n\nJust prose, about 30 minutes of it.'), null, 'no bold Time label, no facts');
    assert.equal(activities.activityFacts('**Device:** phone · **Cost:** free'), null, 'a line with no time is not an activity');
    // A time keeps its head and drops the page's own explanation.
    assert.equal(activities.factHead('time', '25–60 minutes, mostly download time'), '25–60 minutes');
    assert.equal(activities.factHead('account', 'Most chat tools need a free account; a no-account route is at the end'), 'Most chat tools need a free account; a no-account route is at the end', 'an account keeps the clause a reader who cannot sign up needs');
    // On the real pages, every value is the page's own words.
    for (const permalink of Object.keys(input.docSources)) {
      const facts = activities.activityFacts(docSource(permalink));
      if (!facts) continue;
      const plain = words.plainLanguageProblems(Object.values(facts).filter(Boolean).join(' '));
      assert.deepEqual(plain, [], `${permalink}: a statistics word in its facts`);
      // The page as words: links as their text, no emphasis marks.
      const line = docSource(permalink)
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      for (const field of ['time', 'device', 'cost', 'account']) {
        if (!facts[field]) continue;
        const head = facts[field].replace(/…$/, '').toLowerCase();
        assert.ok(line.includes(head.slice(0, Math.min(head.length, 24))), `${permalink}: ${field} "${facts[field]}" is not the page's own words`);
      }
    }
  });
  check('areaChapters checker: passes the real section and names every problem, one change at a time', () => {
    const context = {...contextWith(), model};
    assert.deepEqual(chaptersLib.areaChaptersProblems(chapters, context), []);
    const broken = (change) => {
      const next = clone(chapters);
      change(next);
      return chaptersLib.areaChaptersProblems(next, context).join('\n');
    };
    const [first] = keys;
    const pairIds = Object.keys(chapters.connections).filter((id) => !id.startsWith('_'));
    const joined = chaptersLib.joinedPairs(model);
    assert.ok(joined.length > 0 && joined.every((id) => pairIds.includes(id)), 'every pair the model joins has a sentence');
    const extra = pairIds.find((id) => !joined.includes(id));
    assert.ok(extra, 'the section holds at least one pair beyond the model\'s edges');
    const cases = [
      [(s) => (s.colors = {}), "unknown key 'colors'"],
      [(s) => delete s.areas[first], `areas has no entry for '${first}'`],
      [(s) => (s.areas[first].gist = 'Has 3 parts'), 'gist holds a digit'],
      [(s) => (s.areas[first].gist = 'A gist that ends like a sentence.'), 'is a few words, not a sentence'],
      [(s) => (s.areas[first].gist = 'x'.repeat(chaptersLib.GIST.max + 1)), `a tile's gist is ${chaptersLib.GIST.min}–${chaptersLib.GIST.max}`],
      [(s) => (s.areas[first].why.text = 'One sentence here. And a second one after it, which makes two sentences.'), 'must be one sentence'],
      [(s) => (s.areas[first].why.text = 'It covers 300 tools and every one of them is a tool you could try today.'), 'holds a digit'],
      [(s) => (s.areas[first].why.text = 'It is twice what chance would give, which is a statistics word on a page.'), "says 'chance'"],
      [(s) => (s.areas[first].why.text = 'No full stop at the end of this sentence, which is long enough to pass'), 'must end with a full stop'],
      [(s) => (s.areas[first].why.source = 'https://example.com'), "must be a docs page ('/docs/…')"],
      [(s) => (s.areas[first].why.source = '/docs/no-such-page'), "'/docs/no-such-page' is not a docs page"],
      [(s) => (s.areas[first].why.source = '/docs/handbook/grow/understanding-agents#no-such-heading'), "'no-such-heading' is not a heading on that page"],
      [(s) => (s.areas[first].doFirst = '/docs/start-here/glossary'), 'states no time in its own fact line'],
      [(s) => (s.areas[first].doFirst = {page: '/docs/learn/collections/accessible-ai-coding', section: 'no-such-heading'}), "section 'no-such-heading' is not a heading"],
      [
        (s) => (s.areas[first].doFirst = {page: '/docs/learn/collections/accessible-ai-coding', section: 'a-five-minute-fit-check', facts: {time: 'About five minutes', device: 'Any', cost: 'Free'}}),
        'facts.device must be',
      ],
      [
        (s) => (s.areas[first].doFirst = {page: '/docs/learn/collections/accessible-ai-coding', section: 'a-five-minute-fit-check', facts: {time: 'Five minutes', device: 'A computer', cost: 'Free', account: 'None', level: 'Newcomer'}}),
        "facts has an unknown key 'level'",
      ],
      [(s) => (s.areas[first].next = first), 'next is the area itself'],
      [(s) => (s.areas[first].next = keys.find((other) => other !== first && !pairIds.includes(chaptersLib.pairId(first, other)))), 'is not one of its connections'],
      [(s) => delete s.connections[joined[0]], `connections has no sentence for '${joined[0]}', a pair the model joins`],
      [(s) => (s.connections[joined[0]].text = s.connections[joined[1]].text), 'repeats'],
      [(s) => (s.connections['zz-not-a-topic--ai-agents'] = {text: 'A sentence long enough to be checked as a sentence.', source: '/docs'}), 'is not two TOPIC_LABELS keys'],
      [
        (s) => {
          const [a, b] = extra.split('--');
          s.connections[`${b}--${a}`] = s.connections[extra];
          delete s.connections[extra];
        },
        'write the pair in code-unit order',
      ],
    ];
    for (const [change, needle] of cases) assert.ok(broken(change).includes(needle), `missing: ${needle}\n${broken(change)}`);
  });

  // --- 2. every module --------------------------------------------------------
  check('one module per topic, each within 20 KiB gzip, carrying no row summary and never "open to you"', () => {
    for (const key of keys) {
      const text = modules[`explore-topic-${key}.json`];
      assert.ok(text, `${key}: no module`);
      const gzip = zlib.gzipSync(text, {level: 9}).length;
      assert.ok(gzip <= 20 * 1024, `${key}: ${gzip} bytes gzip`);
      assert.ok(!/"summary"\s*:/.test(text), `${key}: a module carries a summary`);
      assert.ok(!/open to you/i.test(text), `${key}: "open to you"`);
    }
  });
  check('the address /landscape and /learning link as "See the whole area" (areaGuidePath) is the route this view registers, for every area', () => {
    assert.deepEqual(keys.map((key) => areaGuidePath(key)), view.routes(model).map((route) => route.path));
  });
  // The reverse link (2026-09-29): the page a guide names as "Read first"
  // links back to that guide, from src/theme/DocItem/Content
  // (AreaGuideBacklink), with the areas topicsRoutedTo derives from
  // TOPIC_ROUTES — the same map the guide's card reads (vocab.topicRoutes).
  const {TOPIC_ROUTES, topicsRoutedTo} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'topicRoutes.ts')).href);
  check('the reverse link: each page a guide names as "Read first" names that area back, only such pages do, and every area named has a guide', () => {
    const declared = new Set(view.routes(model).map((route) => route.path));
    assert.deepEqual(Object.fromEntries(Object.entries(TOPIC_ROUTES).map(([key, route]) => [key, route.to])), input.vocab.topicRoutes, 'the doc page and the guides read one map');
    for (const [key, to] of Object.entries(input.vocab.topicRoutes)) {
      const page = String(to).split('#')[0];
      assert.ok(topicsRoutedTo(page).includes(key), `${page} does not name ${key} back`);
      assert.ok(declared.has(areaGuidePath(key)), `${key}: its route page would link a guide this view does not register`);
      assert.ok(input.docPageLinks.some((doc) => doc.permalink === page), `${page}: a doc page, rendered through DocItem/Content`);
    }
    assert.deepEqual(topicsRoutedTo('/docs/handbook/understand/how-ai-coding-models-actually-work'), ['llm-foundations', 'model-customization'], 'a page two routes point at names both areas, the whole-page route first');
    assert.deepEqual(topicsRoutedTo('/docs/learn'), [], 'any other page names none');
    assert.deepEqual(topicsRoutedTo('/docs/skills/'), ['software-engineering-practice'], "an index doc's permalink ends in a slash; its page is the same");
    assert.deepEqual(topicsRoutedTo('/docs/skills/prompting-and-context#practice'), [], 'a path, never a hash');
  });
  if (useBuild) {
    check('built: each route page carries one line back to exactly the guides that name it, and no other doc page carries one', () => {
      const buildDir = path.join(root, 'build');
      const base = '/ai-coding-for-all/';
      const expected = new Map();
      for (const [key, to] of Object.entries(input.vocab.topicRoutes)) {
        const page = String(to).split('#')[0];
        expected.set(page, [...(expected.get(page) ?? []), key]);
      }
      // The minifier drops an optional </p>: the line ends at the </p> or at
      // its parent's </div>, whichever comes first.
      const lineOf = (html) => html.match(/<p[^>]*data-area-guide-link[^>]*>[\s\S]*?(?:<\/p>|<\/div>)/g) ?? [];
      let routePages = 0;
      for (const doc of input.docPageLinks) {
        const file = path.join(buildDir, `${doc.permalink.replace(/^\//, '')}.html`);
        const owners = expected.get(doc.permalink) ?? [];
        assert.ok(owners.length === 0 || fs.existsSync(file), `${doc.permalink}: a route page is built`);
        if (!fs.existsSync(file)) continue;
        const lines = lineOf(fs.readFileSync(file, 'utf8'));
        if (owners.length === 0) {
          assert.equal(lines.length, 0, `${doc.permalink}: a line back to a guide on a page no guide names`);
          continue;
        }
        assert.equal(lines.length, 1, `${doc.permalink}: one line back`);
        const hrefs = [...lines[0].matchAll(/href=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)].map((m) => m[1] ?? m[2] ?? m[3]);
        assert.deepEqual(hrefs, owners.map((key) => `${base.replace(/\/$/, '')}${areaGuidePath(key)}`), `${doc.permalink}: links its guides`);
        assert.match(lines[0], /See the whole area on one page:/);
        routePages += 1;
      }
      assert.equal(routePages, expected.size, 'every route page is a doc page and was checked');
    });
  }

  // --- 3. what it is, and why it matters ----------------------------------------
  check('what it is and why: the area\'s own sentence, the chapter\'s gist and why with a real source page, and no digit in either', () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      assert.deepEqual(guide.meaning, model.topics[key].meaning, `${key}: the area's own sentence (areaMeanings.json)`);
      const authored = chapters.areas[key];
      assert.equal(guide.gist, authored.gist, `${key}: gist`);
      if (authored.why) {
        assert.deepEqual({text: guide.why.text, source: guide.why.source}, {text: authored.why.text, source: authored.why.source}, `${key}: why`);
        assert.equal(guide.why.sourceTitle, titleOf.get(authored.why.source.split('#')[0]), `${key}: the source page's own title`);
      } else assert.equal(guide.why, null);
      for (const text of [guide.gist, guide.why?.text].filter(Boolean)) assert.doesNotMatch(text, /\d/, `${key}: "${text}" holds a digit`);
    }
  });

  // --- 4. start here, and do this first ------------------------------------------
  check("start here: the area's ordered route, 'part' exactly where a person judged it to cover one part, and none without a route", () => {
    const judged = section.routeParts ?? {};
    for (const key of keys) {
      const guide = moduleOf(key);
      const route = input.vocab.topicRoutes[key] ?? null;
      assert.equal(guide.route, route, key);
      assert.equal(guide.routeCovers, route ? (Object.hasOwn(judged, key) ? 'part' : 'whole') : null, key);
    }
    // The judged cases (2026-09-29): web development's route chooses an app
    // builder, career's says which certificates are free.
    assert.equal(moduleOf('web-development').routeCovers, 'part');
    assert.equal(moduleOf('career-and-community').routeCovers, 'part');
    assert.equal(moduleOf('rag-and-data').routeCovers, 'whole');
  });
  check('do this first: the activity the chapter names, with the time, device, cost and account its own page states, read again from the page', () => {
    let pages = 0;
    for (const key of keys) {
      const guide = moduleOf(key);
      const authored = chapters.areas[key].doFirst;
      if (authored === null) {
        assert.equal(guide.doFirst, null, `${key}: no activity named, none shown`);
        continue;
      }
      if (typeof authored === 'string') {
        const facts = activities.activityFacts(docSource(authored));
        assert.ok(facts, `${key}: ${authored} states its own time`);
        assert.deepEqual(guide.doFirst, {href: authored, title: titleOf.get(authored), ...facts}, `${key}: do this first is the page's own line`);
        pages += 1;
      } else {
        assert.equal(guide.doFirst.href, `${authored.page}#${authored.section}`);
        assert.equal(guide.doFirst.title, model.docHeadings[authored.page].find((heading) => heading.id === authored.section).text, `${key}: the heading's own words`);
      }
      assert.ok(guide.route || guide.doFirst, `${key}: a next step before anything else`);
    }
    assert.ok(pages >= 12, `only ${pages} areas name an activity with its own facts`);
  });

  // --- 5. tools to try ----------------------------------------------------------
  check('tools: every tools group of the area once, none a pipeline stage holds; in a newcomer\'s order: the groups holding a pick or a Featured entry of the area first (shelf order), then those whose suggested starting points sit in it, then the rest (own before shared)', () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      const staged = new Set((guide.pipeline?.stages ?? []).flatMap((stage) => stage.parts.filter((part) => part.kind !== 'page').map((part) => part.id)));
      const listed = [...guide.tools.shown, ...guide.tools.more];
      const ids = listed.map((group) => group.id);
      assert.equal(new Set(ids).size, ids.length, `${key}: a group listed twice`);
      assert.equal(guide.tools.total, listed.length);
      foldsAt(guide.tools, SHOWN.toolGroups, `${key}: tools`);
      const own = explore.areaGroupRows(model, key, 'parts').filter((part) => part.pillar === 'tools' && !staged.has(part.id)).map((part) => part.id);
      const shared = explore
        .inShelfOrder(model, [...model.questions, ...model.trackLines].filter((line) => line.alsoIn.includes(key) && guides.PART_KINDS.includes(line.kind) && !model.evidence.shelves.includes(line.shelf) && line.anchor && line.pillar === 'tools'))
        .map((line) => line.id)
        .filter((id) => !staged.has(id));
      assert.deepEqual([...ids].sort(), [...own, ...shared].sort(), `${key}: the area's tools groups, each once`);
      for (const id of ids) assert.ok(!staged.has(id), `${key}: ${id} is on a stage and listed again`);
      // A newcomer's order (2026-11-11), restated from the records: a group
      // whose tools hold one of the area's start picks or a Featured entry
      // placed in the area comes first, in the catalogue's shelf order (own
      // or shared alike); then a group whose suggested starting points sit in
      // the area; then the rest — these two own before shared, shelf order in
      // each.
      const picks = new Set(model.topics[key].start.rowIds);
      const rowOf = new Map(model.rows.map((row) => [row.id, row]));
      const placed = (id) => (rowOf.get(id)?.topics ?? []).includes(key);
      const rank = (id) => {
        const line = lineById.get(id);
        if ((line.rowIds ?? []).some((row) => picks.has(row) || (rowOf.get(row)?.landmark && placed(row)))) return 0;
        return (line.starts ?? []).some(placed) ? 1 : 2;
      };
      const shelfAt = new Map(explore.inShelfOrder(model, ids.map((id) => lineById.get(id))).map((line, at) => [line.id, at]));
      const bandOf = (id) => (own.includes(id) ? 0 : 1);
      const expected = [...ids].sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? shelfAt.get(a) - shelfAt.get(b) : bandOf(a) - bandOf(b) || (bandOf(a) === 0 ? own.indexOf(a) - own.indexOf(b) : shared.indexOf(a) - shared.indexOf(b))));
      assert.deepEqual(ids, expected, `${key}: picks and Featured first in shelf order, then suggested starting points, then the rest (own before shared)`);
    }
  });
  check("tools: each group links its heading with that heading's count; each tool named is one of the group's own, with its record's logo and cost label; the rest of the area's tools are the Landscape's count", () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      for (const group of [...guide.tools.shown, ...guide.tools.more]) {
        const handoff = explore.questionHandoff(lineById.get(group.id));
        assert.deepEqual({href: group.href, count: group.count}, {href: handoff.href, count: handoff.count}, `${key}: ${group.id}`);
      }
      for (const group of guide.tools.shown) {
        const line = lineById.get(group.id);
        assert.ok(group.examples.length >= 1 && group.examples.length <= LIMITS.examples, `${key}: ${group.id} names 1 to ${LIMITS.examples}`);
        for (const example of group.examples) {
          const row = rowOf(example.id);
          assert.ok(line.rowIds.includes(example.id) || (line.starts ?? []).includes(example.id), `${key}: ${example.id} is one of ${group.id}'s own`);
          assert.equal(example.logo, row.logo, `${key}: ${example.id}'s logo is its record's`);
          assert.equal(example.cost, row.cost, `${key}: ${example.id}'s cost is its record's`);
          if (example.logo) assert.ok(fs.existsSync(path.join(root, 'static', example.logo.replace(/^\//, ''))), `${key}: ${example.logo} is a file the site serves`);
        }
      }
      for (const group of guide.tools.more) assert.ok(!('examples' in group), `${key}: ${group.id} behind "Show all" ships no names`);
      assert.deepEqual(
        {href: guide.tools.all.href, count: guide.tools.all.count},
        {href: `/landscape?topic=${key}#tools`, count: model.topics[key].byPillar.catalogue.tools ?? 0},
        `${key}: the Landscape's tools for the area`,
      );
    }
  });

  // --- 6. learn it --------------------------------------------------------------
  const {EMPTY_LEARNING_QUERY, selectLearning} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'learningFilter.ts')).href);
  const learningIndex = JSON.parse(generated.text['learning-index.json']);
  const shelfLabels = Object.fromEntries(learningIndex.shelves.map((s) => [s.key, s.label]));
  const learningShows = (query) => selectLearning(learningIndex.items, {...EMPTY_LEARNING_QUERY, ...query}, shelfLabels).length;
  check("learn: the Hub's explaining pages by the page rule, fewest rows first; never a shelf page, an entry's page or the glossary", () => {
    const routeTargets = new Set(Object.values(input.vocab.topicRoutes).map((to) => String(to).split('#')[0]));
    const all = explainerPages(model, input.docPageLinks, routeTargets);
    const byPermalink = new Map(input.docPageLinks.map((page) => [page.permalink, page]));
    const names = new Set(model.rows.map((row) => row.name.toLowerCase()));
    for (const key of keys) {
      const guide = moduleOf(key);
      const shown = [...guide.learn.guides.shown, ...guide.learn.guides.more];
      assert.deepEqual(shown.map((p) => p.permalink), all[key].slice(0, LIMITS.explains).map((p) => p.permalink), `${key}: fewest rows first`);
      assert.equal(guide.learn.guides.total, shown.length);
      foldsAt(guide.learn.guides, SHOWN.guides, `${key}: guides`);
      for (const page of all[key]) {
        const source = byPermalink.get(page.permalink);
        assert.ok(EXPLAINER_SECTIONS.includes(source.section) || routeTargets.has(source.permalink), `${page.permalink}: a page to be read`);
        assert.ok(!source.mountsShelf, `${page.permalink} mounts a shelf`);
        assert.ok(!names.has(source.title.toLowerCase()), `${page.permalink} is one entry's page`);
        assert.notEqual(source.permalink, model.glossaryPermalink);
        const linked = source.rowIds.map(rowOf).filter((row) => row && row.live);
        const about = linked.filter((row) => row.topics.slice(0, 2).includes(key)).length;
        assert.ok(about >= 3 && EXPLAINER_FOCUS * about >= linked.length, `${key}: ${page.permalink} explains it`);
      }
    }
    const mcp = all['mcp-and-tools'].map((p) => p.permalink);
    assert.ok(mcp.includes('/docs/tools/mcp-servers') && mcp.some((p) => p.startsWith('/docs/tutorials/')), `MCP: ${mcp.join(', ')}`);
    assert.ok(all['coding-with-a-disability'].some((p) => p.permalink === '/docs/learn/collections/accessible-ai-coding'), 'the accessible-coding collection');
  });
  check('learn: each level is what /learning shows for it; its names are mainly about the area, free first and a single non-English language after the rest, each tagged with its languages', () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      assert.deepEqual(guide.learn.rungs.map((rung) => rung.level), model.levels.filter((level) => explore.learnRung(model, key, level).count > 0), `${key}: the levels that hold something, in order`);
      for (const rung of guide.learn.rungs) {
        const shown = explore.learnRung(model, key, rung.level);
        assert.equal(rung.count, learningShows({topic: key, level: rung.level}), `${key}/${rung.level}: /learning's count`);
        assert.equal(rung.href, `/learning?topic=${key}&level=${rung.level}`);
        assert.equal(rung.noneMainly, shown.noneMainly);
        assert.deepEqual(rung.entries.map((entry) => entry.id), freeFirst(shown.examples.map(rowOf)).slice(0, LIMITS.perRung).map((row) => row.id), `${key}/${rung.level}: free first`);
        const free = rung.entries.map((entry) => entry.cost === 'free');
        assert.ok(free.every((isFree, at) => isFree || !free.slice(at).some(Boolean)), `${key}/${rung.level}: a free one after one that is not`);
        for (const entry of rung.entries) {
          const row = rowOf(entry.id);
          assert.equal(row.topics[0], key, `${key}/${rung.level}: ${entry.id} is mainly about the area`);
          assert.deepEqual(entry.languageCodes ?? [], row.languageCodes, `${key}/${rung.level}: ${entry.id}'s languages`);
          assert.equal(entry.cost, row.cost);
        }
      }
      assert.deepEqual(guide.learn.all, explore.learningHandoff(model, key));
      assert.equal(guide.learn.all.count, learningShows({topic: key}));
      assert.deepEqual(guide.learn.research, model.evidence.shelves.map((shelf) => explore.learningHandoff(model, key, {shelf})).filter((h) => h.count > 0).map(({href, count}) => ({href, count})));
      assert.deepEqual(guide.learn.evidenceExamples.map((entry) => entry.id), model.topics[key].evidence.rowIds.slice(0, LIMITS.examples), `${key}: evidence samples retain the existing editorial order`);
      for (const entry of guide.learn.evidenceExamples) {
        const canonical = model.rows.find((row) => row.id === entry.id);
        assert.ok(model.evidence.shelves.includes(canonical.shelf), `${key}: a course must not be labelled research evidence`);
        assert.equal(entry.href, canonical.href);
        assert.equal(entry.track, canonical.track);
        assert.equal(entry.cost, canonical.cost);
      }
      for (const handoff of guide.learn.research) assert.equal(handoff.count, learningShows({topic: key, shelf: new URLSearchParams(handoff.href.split('?')[1]).get('kind')}));
    }
  });
  check('learn: the skills a person kept, each one the rule still proposes (first skill on 5 live tools and resources, lift 1.5 unrounded), in the kept order', () => {
    const pool = model.rows.filter((row) => row.live && row.pillar !== 'opportunities' && row.firstSkill);
    for (const key of keys) {
      const inArea = pool.filter((row) => row.topics.includes(key));
      const lift = (skill) => inArea.filter((row) => row.firstSkill === skill).length / inArea.length / (pool.filter((row) => row.firstSkill === skill).length / pool.length);
      const shown = moduleOf(key).learn.skills;
      assert.deepEqual(shown, section.skills[key].slice(0, LIMITS.skills), `${key}: every kept skill, in order`);
      for (const skill of shown) {
        const rows = inArea.filter((row) => row.firstSkill === skill).length;
        assert.ok(rows >= 5 && lift(skill) >= 1.5, `${key}/${skill}: the rule proposes it`);
      }
    }
  });

  // --- 7. people to follow ------------------------------------------------------
  const peopleById = new Map(input.people.map((person) => [person.id, person]));
  check('people: named only with a reason, in the model\'s order, each with the photo /people draws and where to follow them; the rest are the People map\'s count', () => {
    let faces = 0;
    for (const key of keys) {
      const guide = moduleOf(key);
      const picks = model.topics[key].people.picks.slice(0, LIMITS.people);
      const named = [...guide.people.shown, ...guide.people.more];
      assert.deepEqual(named.map((person) => person.id), picks.map((person) => person.id), `${key}: the model's order`);
      foldsAt(guide.people, SHOWN.people, `${key}: people`);
      for (const person of named) {
        const record = peopleById.get(person.id);
        assert.ok(person.reason && person.reason.length <= LIMITS.reason, `${key}: ${person.id} is named without a reason`);
        assert.equal(person.avatar, typeof record.avatar === 'string' && record.avatar ? record.avatar : null, `${key}: ${person.id}'s photo is the one /people draws`);
        if (person.avatar) {
          faces += 1;
          assert.ok(fs.existsSync(path.join(root, 'static', person.avatar.replace(/^\//, ''))), `${key}: ${person.avatar} is a file the site serves`);
        }
        assert.equal(person.platform, record.primaryPlatform ?? null, `${key}: ${person.id}'s platform`);
      }
      assert.equal(guide.people.placeSpecific, picks.filter((person) => person.placeSpecific).length);
      assert.deepEqual(guide.people.all, explore.peopleHandoff(model, key));
    }
    assert.ok(faces > 50, `only ${faces} named people show a face`);
  });

  // --- 8. ways in -----------------------------------------------------------------
  // Who can apply: the record's words (eligibilityWords), and for a way in
  // for a group, the region its record states, quoted whole minus its closing
  // full stop, as an organization page quotes it (round 4: "Claude for
  // Startups · Free · For startups" hid the record's exclusion list). Not
  // when the region says it is open to all or a country list says where.
  const whoCanApply = (row) => {
    const region = typeof row.region === 'string' ? row.region.trim() : '';
    const group = row.audience.some((value) => value !== 'anyone');
    return [...words.eligibilityWords(row), ...(region && row.countries.length === 0 && group && !openToAnyone({region}) ? [region.replace(/(?<![A-Z])\.$/, '')] : [])];
  };
  check('ways in: the model\'s names at build, standing first (the area\'s own first, paid last; the security area\'s placed ones first), dated ones two weeks or more after the build, each saying who can apply in its own record\'s words', () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      const topic = model.topics[key];
      const atBuild = explore.namedOpportunities(model, key, LIMITS.opportunitiesNamed);
      const named = [...guide.waysIn.shown, ...guide.waysIn.more];
      assert.deepEqual(named.map((entry) => entry.id), [...atBuild.standing, ...atBuild.dated.map((entry) => entry.id)], `${key}: the model's names at build`);
      const standing = topic.opportunities.standing;
      const paidLast = (ids) => [...ids.filter((id) => rowOf(id).cost !== 'paid'), ...ids.filter((id) => rowOf(id).cost === 'paid')];
      const ownThenPaidLast = (ids) => [...paidLast(ids.filter((id) => rowOf(id).topics[0] === key)), ...paidLast(ids.filter((id) => rowOf(id).topics[0] !== key))];
      const placed = new Set(model.security.rowIds);
      const placedFirst = key === model.security.topic;
      assert.equal(guide.waysIn.placedFirst, placedFirst);
      const order = placedFirst ? [...ownThenPaidLast(standing.filter((id) => placed.has(id))), ...ownThenPaidLast(standing.filter((id) => !placed.has(id)))] : ownThenPaidLast(standing);
      assert.deepEqual(atBuild.standing, order.slice(0, LIMITS.opportunitiesNamed), `${key}: standing order`);
      for (const entry of named) {
        const row = rowOf(entry.id);
        assert.equal(row.pillar, 'opportunities');
        assert.deepEqual(entry.who, whoCanApply(row), `${key}: ${entry.id} says who can apply in its record's words, a group's with its region`);
        assert.ok(entry.who.length > 0 && entry.who.every((phrase) => !/open to you/i.test(phrase)));
        assert.equal(entry.logo, row.logo);
        assert.equal(entry.cost, row.cost);
        if (entry.lifecycle) {
          assert.ok(model.opportunities.datedLifecycles.includes(entry.lifecycle), `${key}: ${entry.id} is not dated`);
          assert.ok(entry.lifecycleDate >= model.opportunities.nameableFrom, `${key}: ${entry.id} ends ${entry.lifecycleDate}, under two weeks after the build (${model.asOf})`);
        } else assert.ok(model.opportunities.standingLifecycles.includes(row.lifecycle), `${key}: ${entry.id} is not standing`);
      }
      assert.equal(guide.waysIn.heldBack, topic.opportunities.named.heldBack);
      assert.equal(guide.waysIn.namedFrom, model.opportunities.nameableFrom);
      assert.deepEqual(guide.waysIn.all, explore.opportunitiesHandoff(model, key));
    }
    // The original regression omitted a group's long geographic exclusions.
    // Select a currently available example: a closed startup cohort must not
    // remain recommended merely to keep this display control alive.
    const regional = keys.flatMap((key) => [...moduleOf(key).waysIn.shown, ...moduleOf(key).waysIn.more])
      .map((entry) => ({entry, row: rowOf(entry.id)}))
      .find(({row}) => row.countries.length === 0 && row.audience.some((group) => group !== 'anyone') && row.region?.length > 110 && !openToAnyone({region: row.region}));
    assert.ok(regional, 'a named group with a long geographic condition exercises the uncut access text');
    assert.equal(regional.entry.who.at(-1), regional.row.region.trim().replace(/(?<![A-Z])\.$/, ''), 'the whole region is retained, never cut at 110 characters');
  });
  check('ways in: who can apply, on fixtures — anyone, groups, a short and a long country list, and nothing recorded', () => {
    assert.deepEqual(words.eligibilityWords({audience: ['anyone']}), ['No status needed']);
    // "No status needed" (the Navigator's word since 2026-11-12; it was
    // "Anyone can apply", which claimed more than a record holds) says no
    // more than the record: when its region names a limit, the region's own
    // words follow it (round 3 editorial review, E3: /made-by/google told a
    // reader Colab was open to anyone, whose record says "Provider-supported
    // jurisdictions"). Bare only when the region says there is no country
    // limit, or records nothing.
    assert.deepEqual(
      words.eligibilityWords({audience: ['anyone'], region: 'Google-supported countries and territories'}),
      ['No status needed · Google-supported countries and territories'],
    );
    assert.deepEqual(
      words.eligibilityWords({audience: ['anyone'], region: 'Provider-supported jurisdictions (phone verification for GPU)'}),
      ['No status needed · Provider-supported jurisdictions (phone verification for GPU)'],
    );
    assert.deepEqual(words.eligibilityWords({audience: ['anyone'], region: 'Global'}), ['No status needed'], 'Global is no limit');
    assert.deepEqual(words.eligibilityWords({audience: ['anyone'], region: 'Worldwide, online.'}), ['No status needed']);
    assert.deepEqual(
      words.eligibilityWords({audience: ['anyone'], region: "Supported countries are listed on Liberapay's Global page. Recipients need a Stripe account."}),
      ["No status needed · Supported countries are listed on Liberapay's Global page"],
      'a page called Global is not a scope; the first sentence of the region follows',
    );
    assert.deepEqual(words.anyoneWords(null), 'No status needed');
    assert.deepEqual(words.eligibilityWords({audience: ['students', 'organisations']}), ['For students and organizations']);
    assert.deepEqual(words.eligibilityWords({audience: ['anyone'], countries: ['Kenya']}), ['Anyone in: Kenya']);
    assert.deepEqual(words.eligibilityWords({countries: ['Kenya', 'Ghana']}), ['Only in: Kenya and Ghana']);
    assert.deepEqual(words.eligibilityWords({countries: ['A', 'B', 'C', 'D', 'E']}), ['Only in: A, B, C and 2 more']);
    assert.deepEqual(words.eligibilityWords({audience: ['startups'], countries: ['United Kingdom']}), ['For startups', 'Only in: United Kingdom']);
    assert.deepEqual(words.eligibilityWords({}), ['Who can apply is not recorded']);
    for (const value of Object.keys(words.AUDIENCE_WORDS)) assert.doesNotMatch(words.AUDIENCE_WORDS[value], /organis|programme/, `${value}: American spelling`);
    // With empty lists the record's own words say it (explore judge D1: 342
    // opportunities said "not recorded" though their record says who may
    // apply): the region's first sentence, else the eligibility fact's.
    assert.deepEqual(
      words.eligibilityWords({region: 'Professionals with disabilities. The Academy page says background and location do not matter.'}),
      ['Professionals with disabilities'],
    );
    assert.deepEqual(
      words.eligibilityWords({eligibility: "'College and graduate students with disabilities in the United States are eligible.'"}),
      ['College and graduate students with disabilities in the United States are eligible'],
    );
    assert.deepEqual(
      words.eligibilityWords({region: 'Global', eligibility: 'Anyone over 18.'}),
      ['Global'],
      'the access region comes first',
    );
    assert.deepEqual(
      words.eligibilityWords({audience: ['young-people'], countries: ['Egypt'], region: 'Neurodivergent people in Egypt.'}),
      ['For young people', 'Only in: Egypt'],
      'the lists still speak first where they say anything',
    );
    const long = words.eligibilityWords({region: `${'word '.repeat(40)}end.`})[0];
    assert.ok(long.length <= words.RECORD_WORDS_MAX && long.endsWith('…'), `a long sentence is cut at a word: ${long}`);
  });

  // --- 9. how it connects, and a next stop ---------------------------------------
  const landing = modules['explore-outline.json'] ? JSON.parse(modules['explore-outline.json']) : null;
  check('connects: every area the model joins this one to, in its order, then the authored extras in TOPIC_LABELS order, each with its sentence, its source and the neighbor\'s guide; the next stop is one of them', () => {
    for (const key of keys) {
      const guide = moduleOf(key);
      const authoredIds = Object.keys(chapters.connections).filter((id) => !id.startsWith('_') && id.split('--').includes(key));
      const others = authoredIds.map((id) => id.split('--').find((end) => end !== key));
      const neighbors = explore.relationsOf(model, key).map((relation) => relation.other);
      for (const other of neighbors) assert.ok(others.includes(other), `${key} × ${other}: joined by the model, said in no sentence`);
      const expected = [...neighbors.filter((other) => others.includes(other)), ...keys.filter((other) => others.includes(other) && !neighbors.includes(other))];
      assert.deepEqual(guide.connects.map((connection) => connection.other), expected, `${key}: the model's order, then the extras`);
      for (const connection of guide.connects) {
        const authored = chapters.connections[chaptersLib.pairId(key, connection.other)];
        assert.deepEqual({text: connection.text, source: connection.source}, {text: authored.text, source: authored.source});
        assert.equal(connection.href, guide.exploreLinks.area[connection.other], `${key} × ${connection.other}: walks to that guide`);
        assert.doesNotMatch(connection.text, /\d/, `${key} × ${connection.other}: a relation is said, never counted`);
      }
      const next = chapters.areas[key].next;
      if (next) {
        assert.equal(guide.nextStop.other, next);
        assert.ok(guide.connects.some((connection) => connection.other === next), `${key}: the next stop is one of its connections`);
        assert.equal(guide.nextStop.why, chapters.areas[next].why.text, `${key}: the next stop says why that area matters, in its own chapter's words`);
      } else assert.equal(guide.nextStop, null);
      if (landing) {
        // The landing's readable list and this guide explain the same
        // relationships. Their presentation order serves each page.
        const landingPairs = [...landing.connections.shown, ...landing.connections.more].filter((pair) => pair.a === key || pair.b === key);
        const sorted = (pairs) => pairs.map((pair) => ({other: pair.other, text: pair.text})).sort((a, b) => a.other < b.other ? -1 : a.other > b.other ? 1 : 0);
        assert.deepEqual(sorted(landingPairs.map((pair) => ({other: pair.a === key ? pair.b : pair.a, text: pair.text}))), sorted(guide.connects), `${key}: the landing and the guide say the same connections`);
      }
    }
    assert.ok(landing, 'the landing module is built alongside the guides');
    // The audit's first gap (2026-10-16): MCP and security, explained
    // together by the agents chapter, joined by no line on the old map.
    assert.ok(moduleOf('mcp-and-tools').connects.some((connection) => connection.other === 'ai-safety-security'));
  });

  // --- 9b. the locator (2026-10-26) ------------------------------------------------
  // Since 2026-11-11 the landing's stage draws the compact layout of the
  // field and the guides' locator alone the wide one: both are the one
  // geometry (_field.js) of the landing's zones and connections, so the
  // locator is checked against the wide layout of exactly what the landing
  // ships, and against the landing's own pairs.
  const {fieldGeometry} = (await import(pathToFileURL(path.join(root, 'plugins', 'explore-views', '_field.js')).href)).default;
  check("locator: each guide's header draws the landing's own field — its zones and pairs, wide — with this area filled, exactly its connected areas outlined and exactly its lines lit", () => {
    assert.ok(landing?.field, 'the landing draws the field');
    const wide = fieldGeometry(landing.zones, [...landing.connections.shown, ...landing.connections.more]).wide;
    const landingLines = new Set(wide.edges.map((edge) => edge.d));
    const landingPairs = landing.field.edges.map((edge) => [edge.a, edge.b].sort().join('--')).sort();
    assert.deepEqual(wide.edges.map((edge) => [edge.a, edge.b].sort().join('--')).sort(), landingPairs, "the stage's map and the locator join the same pairs");
    for (const key of keys) {
      const {locator, connects} = moduleOf(key);
      assert.ok(locator, `${key}: a locator`);
      assert.equal(locator.viewBox, wide.viewBox, `${key}: the landing's field, drawn small`);
      assert.deepEqual(locator.edges.map((edge) => edge.d).sort(), [...landingLines].sort(), `${key}: the landing's lines, none invented`);
      const near = connects.map((connection) => connection.other).sort();
      assert.deepEqual(locator.nodes.filter((node) => node.role === 'near').map((node) => node.key).sort(), near, `${key}: its connected areas outlined`);
      assert.deepEqual(locator.nodes.filter((node) => node.role === 'self').map((node) => node.key), [key]);
      assert.equal(locator.near, near.length);
      const lit = wide.edges.filter((edge) => edge.a === key || edge.b === key).map((edge) => edge.d).sort();
      assert.deepEqual(locator.edges.filter((edge) => edge.lit).map((edge) => edge.d).sort(), lit, `${key}: its own lines lit`);
    }
  });

  // --- 10. sections ---------------------------------------------------------------
  check('sections: each shows exactly when it holds something, under the address the 2026-09-29 guides used for the same answer, and the old addresses within it stay', () => {
    assert.deepEqual(SECTIONS.map((s) => s.id), ['start', 'how-it-fits', 'parts', 'learn', 'key-words', 'people', 'opportunities', 'next', 'next-stop']);
    for (const key of keys) {
      const guide = moduleOf(key);
      const holds = {
        start: Boolean(guide.route || guide.doFirst),
        how: Boolean(guide.pipeline),
        tools: guide.tools.total > 0,
        learn: guide.learn.guides.total + guide.learn.rungs.length + guide.learn.byTopic.length + guide.learn.skills.length > 0,
        words: guide.words.total > 0,
        people: guide.people.total > 0 || guide.people.all.count > 0,
        waysIn: guide.waysIn.total > 0 || guide.waysIn.all.count > 0,
        connects: guide.connects.length > 0,
        nextStop: Boolean(guide.nextStop),
      };
      assert.deepEqual(guide.sections.map((s) => [s.key, s.display]), SECTIONS.map((s) => [s.key, holds[s.key] ? 'section' : 'none']), key);
      assert.deepEqual(guide.oldAnchors, Object.entries(OLD_ANCHORS).map(([id, within]) => ({id, within})));
      assert.ok(holds.start && holds.connects, `${key}: every chapter starts somewhere and connects somewhere`);
    }
  });

  // --- 11. the pipeline strip ---------------------------------------------------------
  const problemsOf = (sectionData, sources) => pipelineLib.pipelinesProblems(sectionData, contextWith(sources));
  check('pipeline: textLines reads the one-line ```text fence of arrows and nothing else; titles and stage names', () => {
    const page = ['---', 'title: "A page"', '---', '', '```text', 'a → b →  c', '```', '', '```text', 'Owner:', 'Purpose:', '```', '', '```mermaid', 'x → y', '```', '', '~~~text', 'p → q', '~~~', '', '```text', 'no arrows here', '```'].join('\n');
    assert.deepEqual(pipelineLib.textLines(page), [['a', 'b', 'c'], ['p', 'q']], 'a form, a mermaid fence and a line without arrows are not stage lines');
    assert.deepEqual(pipelineLib.textLines('no fences at all'), []);
    assert.equal(pipelineLib.frontMatterTitle('---\ntitle: "Models & where they run"\nsidebar_position: 1\n---\nBody'), 'Models & where they run');
    assert.equal(pipelineLib.frontMatterTitle('---\ntitle: Understanding coding agents\n---\n'), 'Understanding coding agents');
    assert.equal(pipelineLib.frontMatterTitle('# title: not front matter'), null);
    assert.equal(pipelineLib.stageTitle('retrieve'), 'Retrieve');
  });
  check('pipeline: the real section checks clean, one figure per area, and its pages are the ones the view reads', () => {
    assert.deepEqual(problemsOf(pipelines), []);
    assert.deepEqual(model.problems.filter((problem) => problem.includes('pipelines')), []);
    const pages = pipelineLib.pipelineDocPages(pipelines);
    for (const page of pages) assert.ok(view.docPages({pipelines}).includes(page) && model.docHeadings[page], `${page} was read`);
    assert.deepEqual(pipelineLib.pipelineDocPages(undefined), [], 'a missing section reads no pages');
    const topics = pipelines.figures.map((figure) => figure.topic);
    assert.equal(new Set(topics).size, topics.length);
    for (const key of keys) assert.equal(Boolean(moduleOf(key).pipeline), topics.includes(key), `${key}: shows its area's figure, and only that`);
  });
  check('pipeline: the check refuses a stage name that differs from the doc line, a line that is gone, and a bad binding', () => {
    const figure = pipelines.figures[0];
    const renamed = clone(pipelines);
    renamed.figures[0].stages[0].stage = `${renamed.figures[0].stages[0].stage}-renamed`;
    assert.match(problemsOf(renamed).join('\n'), /differ from the line on/);
    const reordered = clone(pipelines);
    const stages = reordered.figures[0].stages;
    [stages[0], stages[1]] = [stages[1], stages[0]];
    assert.match(problemsOf(reordered).join('\n'), /differ from the line on/);
    const page = docSource(figure.doc);
    const tokens = pipelineLib.textLines(page)[0];
    const edited = page.replace(tokens.join(' → '), [...tokens, 'deploy'].join(' → '));
    assert.notEqual(edited, page, 'the fixture edit reached the line');
    assert.match(problemsOf(pipelines, {[figure.doc]: edited}).join('\n'), /differ from the line on/, 'a stage added on the page fails until the section follows');
    assert.match(problemsOf(pipelines, {[figure.doc]: page.replace(tokens.join(' → '), 'a line with no arrows')}).join('\n'), /has 0 one-line/);
    const bound = (mutate) => {
      const next = clone(pipelines);
      mutate(next.figures[0].stages.find((stage) => (stage.parts ?? []).some((part) => part.question)));
      return problemsOf(next).join('\n');
    };
    assert.match(bound((stage) => stage.parts.push({question: 'no-such-shelf/no-such-group'})), /is not a '<shelf>\/<group>' reader question/);
    assert.match(bound((stage) => stage.parts.push({...stage.parts[0]})), /is bound twice in this figure/);
    assert.match(bound((stage) => stage.parts.push({trackLine: 'no-such-shelf/no-such-track'})), /is not a '<shelf>\/<track>' fallback line/);
    assert.match(bound((stage) => stage.parts.push({page: '/docs/no-such-page'})), /is not a docs page/);
    assert.match(bound((stage) => stage.parts.push({question: stage.parts[0].question, page: '/docs'})), /a part is exactly one of/);
    assert.match(bound((stage) => (stage.color = 'blue')), /unknown key 'color'/);
    assert.match(bound((stage) => (stage.note = 'Twice what chance would give.')), /note says 'chance'/);
    const silent = clone(pipelines);
    delete silent.figures[0].stages.find((stage) => !stage.parts).note;
    assert.match(problemsOf(silent).join('\n'), /says what it is in a note/);
    const badSection = clone(pipelines);
    badSection.figures[0].stages[0].section = 'no-such-heading';
    assert.match(problemsOf(badSection).join('\n'), /is not a heading id on/);
    const badTopic = clone(pipelines);
    badTopic.figures[0].topic = 'no-such-topic';
    assert.match(problemsOf(badTopic).join('\n'), /is not a TOPIC_LABELS key/);
    const twice = clone(pipelines);
    twice.figures.push({...clone(twice.figures[0]), key: 'again'});
    assert.match(problemsOf(twice).join('\n'), /already has a figure/);
  });
  check("pipeline: stage names are the doc's own line, in its order; every binding is a live group printing its heading's count; the area's other parts are pointed to, not repeated", () => {
    for (const figure of pipelines.figures) {
      const guide = moduleOf(figure.topic);
      const strip = guide.pipeline;
      const tokens = pipelineLib.textLines(docSource(figure.doc))[0];
      assert.deepEqual(strip.stages.map((stage) => stage.token), tokens);
      assert.deepEqual(strip.stages.map((stage) => stage.name), tokens.map(pipelineLib.stageTitle), 'capitalized in the markup');
      assert.deepEqual(strip.stages.map((stage) => stage.position), tokens.map((_, index) => index + 1));
      assert.equal(strip.docTitle, pipelineLib.frontMatterTitle(docSource(figure.doc)));
      let bound = 0;
      for (const stage of strip.stages) {
        const [page, id] = stage.href.split('#');
        assert.equal(page, figure.doc);
        if (id !== undefined) assert.ok(model.docHeadings[figure.doc].some((heading) => heading.id === id), `${stage.href} is a heading on the page`);
        const counted = stage.parts.filter((part) => part.kind !== 'page');
        assert.equal(stage.state, counted.length > 0 ? 'parts' : stage.parts.length > 0 ? 'page' : 'practice');
        if (stage.state === 'practice') assert.ok(stage.note, `${stage.token}: a practice says what it is`);
        if (counted.length > 0) bound += 1;
        for (const part of counted) {
          const line = lineById.get(part.id);
          assert.ok(line && line.count >= 1, `${part.id} has live rows`);
          assert.deepEqual({href: part.href, count: part.count}, (({href, count}) => ({href, count}))(explore.questionHandoff(line)), `${part.id}: its heading's count`);
          assert.equal(part.home, line.home === figure.topic ? null : line.home);
          assert.equal(Boolean(part.shared), line.home === null, `${part.id}: marked shared exactly when no area is its home`);
          // Each tool a stage names says its cost, its record's own label.
          for (const example of part.examples) assert.equal(example.cost, rowOf(example.id).cost, `${part.id}: ${example.id}'s cost is its record's`);
        }
      }
      assert.ok(bound >= 4, `${figure.key} binds ${bound} stage(s): the kill criterion is 4`);
      // Each group once on the page: a group a stage holds is not listed
      // again under "Tools to try".
      const staged = new Set(strip.stages.flatMap((s) => s.parts.filter((p) => p.kind !== 'page').map((p) => p.id)));
      for (const group of [...guide.tools.shown, ...guide.tools.more]) assert.ok(!staged.has(group.id), `${group.id} is on a stage and under Tools to try`);
      assert.ok(!('boundIds' in strip), 'the bound ids stay in the projection');
      const retrieve = strip.stages.find((stage) => stage.token === 'retrieve');
      if (retrieve) assert.match(retrieve.note ?? '', /index/, 'retrieve says the stores that search are filed under index');
    }
  });
  check('every chapter holds a next step and its connections; printed per area, so a data change that thins one shows', () => {
    const tally = keys.map((key) => {
      const guide = moduleOf(key);
      return `${key} ${guide.sections.filter((s) => s.display === 'section').length}/${guide.sections.length}${guide.doFirst ? '' : ' (no activity)'}`;
    });
    console.log(`test-explore: guides — sections shown per area: ${tally.join('; ')}`);
    for (const key of keys) assert.ok(moduleOf(key).sections.filter((s) => s.display === 'section').length >= 6, `${key}: a thin chapter`);
  });

  // --- 12. the built pages, when build/ is fresh ------------------------------------
  if (useBuild) {
    const buildDir = path.join(root, 'build');
    const read = (key) => {
      const file = path.join(buildDir, 'explore', `${key}.html`);
      const index = path.join(buildDir, 'explore', key, 'index.html');
      if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
      return fs.existsSync(index) ? fs.readFileSync(index, 'utf8') : null;
    };
    const mainOf = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
    check(`built: every shown section is an h2 with its own id, open (no summary over it), no heading sits inside a <summary>, the richest guide's <main> stays under ${MAX_MAIN_ELEMENTS} tags and its frame under ${MAX_FRAME_ELEMENTS}`, () => {
      let richest = {key: null, elements: 0};
      let frame = {key: null, elements: 0};
      for (const key of keys) {
        const html = read(key);
        assert.ok(html, `/explore/${key} is built`);
        const main = mainOf(html);
        const guide = moduleOf(key);
        for (const shown of guide.sections.filter((s) => s.display === 'section')) {
          assert.match(main, new RegExp(`<h2[^>]*\\sid=["']?${shown.id}(?=["'\\s>])`), `${key}: the ${shown.key} section is an h2 #${shown.id}`);
        }
        for (const anchor of guide.oldAnchors) assert.match(main, new RegExp(`\\sid=["']?${anchor.id}(?=["'\\s>])`), `${key}: the old address #${anchor.id} still lands`);
        for (const summary of main.match(/<summary[\s\S]*?<\/summary>/g) ?? []) assert.doesNotMatch(summary, /<h[1-6][\s>]/, `${key}: a heading inside a <summary>`);
        // A section is open: nothing but its "Show all" tails and "How we
        // chose" is folded.
        for (const summary of main.match(/<summary[\s\S]*?<\/summary>/g) ?? []) assert.match(text(summary), /^(Show all [\d,]+ .+|How we chose)$/, `${key}: a fold that is not a tail: ${text(summary)}`);
        const tags = (part) => (part.match(/<[a-zA-Z][a-zA-Z0-9-]*[\s>/]/g) ?? []).length;
        const elements = tags(main);
        const around = tags(html) - elements;
        if (elements > richest.elements) richest = {key, elements};
        if (around > frame.elements) frame = {key, elements: around};
      }
      assert.ok(richest.elements < MAX_MAIN_ELEMENTS, `${richest.key}: ${richest.elements} tags in its <main>, over the ${MAX_MAIN_ELEMENTS} budget`);
      assert.ok(frame.elements < MAX_FRAME_ELEMENTS, `${frame.key}: ${frame.elements} tags around its <main> (head, navbar, footer), over the ${MAX_FRAME_ELEMENTS} budget`);
      console.log(`test-explore: guides — the richest built guide is ${richest.key}, ${richest.elements} tags in its <main>; the frame is at most ${frame.elements} tags`);
    });
    check('built: no h1 or h2 on any guide holds a digit — a number lives in a link to all of something, never in a heading (2026-10-16, principle 1)', () => {
      for (const key of keys) {
        const main = mainOf(read(key));
        for (const heading of main.match(/<h[12][\s>][\s\S]*?<\/h[12]>/g) ?? []) assert.doesNotMatch(text(heading), /\d/, `${key}: "${text(heading)}"`);
      }
    });
    check('built: every logo and every face sits beside a printed name, in the same item, never alone', () => {
      let pictures = 0;
      for (const key of keys) {
        const main = mainOf(read(key));
        // A named item: an <li> holding a plate (logo image or monogram) or a
        // face, and a link with text. The build's minifier drops the optional
        // </li>, so an item runs to the next <li> or the end of its list.
        for (const item of main.split(/(?=<li\b)/).slice(1).map((chunk) => chunk.split(/<\/(?:ul|ol)>/)[0])) {
          const plate = /data-logo-state=|class=["']?face_/.test(item);
          if (!plate) continue;
          pictures += 1;
          const named = item.match(/<a\b[^>]*>([\s\S]*?)<\/a>/);
          assert.ok(named && text(named[1]).length > 1, `${key}: a picture with no name beside it: ${item.slice(0, 160)}`);
        }
        for (const image of main.match(/<img\b[^>]*>/g) ?? []) assert.match(image, /\salt=(""|''|(?=[\s>]))/, `${key}: an image beside its name is decorative (alt="")`);
      }
      assert.ok(pictures > 200, `only ${pictures} pictures checked across the guides`);
    });
  }
}
