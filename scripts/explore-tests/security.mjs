// The security board's own checks (/explore/security), run by
// scripts/test-explore.mjs with the view's module already built twice.
//
//   npm run test:explore                     every check
//   node scripts/test-explore.mjs --verbose  also print every entry each
//                                            verified term carved, to re-read
//                                            them by hand (see _verified in
//                                            data/explore/sections/securityRows.json)
//
// No shelf, track or group key is typed here (the shelf-key literal gate
// scans this file): every key is read from the section file or the model.

import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);

export default function securityBoardChecks({check, assert, model, input, explore, root, view, modules}) {
  const lib = require(path.join(root, 'plugins', 'lib', 'explore-security.js'));
  const board = JSON.parse(modules['explore-security.json']);
  const derived = model.sections.securityRows;
  const sectionFile = path.join(root, 'data', 'explore', 'sections', 'securityRows.json');
  const section = JSON.parse(fs.readFileSync(sectionFile, 'utf8'));
  const topic = model.security.topic;
  const placed = new Set(model.security.rowIds);
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const cellPieces = [...derived.rows, derived.across].flatMap((row) => lib.COLUMNS.flatMap((column) => row.cells[column]));
  const allPieces = [...cellPieces, ...derived.leftOff];
  const lineById = new Map([...model.questions, ...model.trackLines, ...model.restLines].map((line) => [line.id, line]));
  const summaries = new Map();
  for (const category of input.landscape.categories) {
    for (const sub of category.subcategories) for (const item of sub.items) summaries.set(item.id, item.summary ?? '');
  }
  const context = explore.sectionContext(model, input.vocab, {
    docPageLinks: input.docPageLinks,
    summaryOf: (id) => summaries.get(id) ?? '',
    docSource: (permalink) => (permalink === input.glossaryPermalink ? input.glossaryMd : input.docSources[permalink] ?? null),
  });
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const boardRows = [...board.rows, board.across];
  const shipped = boardRows.flatMap((row) => lib.COLUMNS.flatMap((column) => [...row.cells[column].shown, ...row.cells[column].hidden]));
  const ownArea = (id) => rowById.get(id).topics[0] === topic;

  // --- completeness ---------------------------------------------------------

  check('every security-placed live entry sits in exactly one cell, or is left off by the own rule', () => {
    const seen = new Map();
    for (const piece of allPieces) {
      for (const id of piece.rowIds) {
        assert.ok(!seen.has(id), `${id} is in ${seen.get(id)} and ${piece.key}`);
        seen.set(id, piece.key);
      }
    }
    for (const id of placed) assert.ok(seen.has(id), `${id} is security-placed but in no cell and not left off`);
    const placedPieces = allPieces.filter((piece) => piece.scope === 'placed');
    assert.equal(placedPieces.reduce((sum, piece) => sum + piece.rowIds.length, 0), model.security.live, 'the board accounts for every live security entry');
    for (const piece of placedPieces) for (const id of piece.rowIds) assert.ok(placed.has(id), `${id} in ${piece.key} is not security-placed`);
    assert.equal(Object.keys(derived.placement).filter((id) => placed.has(id)).length, placed.size);
  });

  check('selection: an extra (scope topic) is an entry whose own area is security, off the security shelves; an own piece keeps only those', () => {
    for (const piece of cellPieces.filter((p) => p.scope === 'topic')) {
      for (const id of piece.rowIds) {
        const row = rowById.get(id);
        assert.ok(row.live && !placed.has(id) && ownArea(id), `${id} in ${piece.key} is not an extra whose own area is ${topic}`);
      }
    }
    // The rule removed what the judges found off-topic, and nothing else: an
    // entry that merely carries the tag among its later topics is no extra.
    const tagOnly = [];
    for (const piece of cellPieces.filter((p) => p.scope === 'topic')) {
      for (const id of lineById.get(piece.line).rowIds) {
        const row = rowById.get(id);
        if (!placed.has(id) && row.topics.includes(topic) && !ownArea(id)) tagOnly.push(id);
      }
    }
    assert.ok(tagOnly.length > 0, 'the topic lines hold tag-only entries, which the rule must keep off');
    for (const id of tagOnly) assert.ok(!(id in derived.placement), `${id} carries the tag only as a later topic, so it is not on the board`);
    for (const piece of cellPieces.filter((p) => p.own)) for (const id of piece.rowIds) assert.ok(ownArea(id), `${id} in ${piece.key} (own)`);
  });

  check('left off: exactly the placed entries of a leftOff line that its across own rule refused, each named on the page', () => {
    const leftLines = section.leftOff.lines.map((binding) => binding.line);
    const ids = derived.leftOff.flatMap((piece) => piece.rowIds);
    assert.ok(ids.length > 0);
    for (const id of ids) {
      const row = rowById.get(id);
      assert.ok(placed.has(id) && !ownArea(id), `${id} is left off, so it is placed and its own area is not ${topic}`);
      assert.ok(leftLines.some((line) => lineById.get(line).rowIds.includes(id)), `${id} is on no leftOff line`);
      assert.ok(row.live);
    }
    assert.deepEqual(board.leftOff.map((entry) => entry.id), ids, 'the page names every entry it leaves off');
    assert.equal(board.totals.leftOff, ids.length);
  });

  check('no line is bound whole twice, and a split line splits into disjoint pieces', () => {
    const whole = new Map();
    for (const piece of cellPieces) {
      if (piece.carved || piece.tracks) continue;
      const slot = `${piece.line}|${piece.scope}`;
      assert.ok(!whole.has(slot), `${slot} is bound whole in ${whole.get(slot)} and ${piece.key}`);
      whole.set(slot, piece.key);
      const split = cellPieces.some((other) => other !== piece && other.line === piece.line && other.scope === piece.scope);
      if (split) assert.equal(piece.part, 'across', `${piece.key}: a split line's whole binding must be the across row's remainder`);
    }
  });

  check('a cell shows at most three groups, in binding order, and hides the rest behind a disclosure; its count is its groups\' entries', () => {
    for (const row of boardRows) {
      const source = row.id === lib.ACROSS_ID ? derived.across : derived.rows.find((r) => r.id === row.id);
      for (const column of lib.COLUMNS) {
        const cell = row.cells[column];
        assert.ok(cell.shown.length <= lib.OPEN_PIECES_PER_CELL, `${row.id}.${column}`);
        assert.equal(cell.hiddenCount, cell.hidden.length);
        if (cell.hidden.length > 0) assert.equal(cell.shown.length, lib.OPEN_PIECES_PER_CELL);
        const order = source.cells[column].filter((piece) => piece.rowIds.length > 0);
        assert.deepEqual([...cell.shown, ...cell.hidden].map((piece) => piece.key), order.map((piece) => piece.key));
        assert.equal(row.columnCounts[column], order.reduce((sum, piece) => sum + piece.rowIds.length, 0), `${row.id}.${column}: the count a phone reader sees on the row`);
      }
    }
    assert.equal(board.across.id, lib.ACROSS_ID);
    assert.equal(board.across.columnCounts.check, 0, 'every tool sits in one habit');
  });

  check('each group names its entries for the habit: the first three of a whole group, or every one of a share, in entry order — never a window closing within two weeks of the build, which a share counts as held back', () => {
    const byKey = new Map(cellPieces.map((piece) => [piece.key, piece]));
    assert.equal(shipped.length, cellPieces.filter((piece) => piece.rowIds.length > 0).length, 'every non-empty piece ships, and no empty one');
    const nameable = (id) => explore.nameableAtBuild(model, rowById.get(id));
    for (const piece of shipped) {
      const source = byKey.get(piece.key);
      assert.equal(piece.count, source.rowIds.length, `${piece.key}: the count holds every entry, named or not`);
      assert.ok(piece.entries.length <= lib.NAMED_PER_PIECE, piece.key);
      const named = [...piece.entries, ...piece.more].map((entry) => entry.id);
      // Entry order, and only what a page may name at build
      // (nameableAtBuild): no window that closes before the page is read,
      // neither first nor behind "N more".
      const order = source.rowIds.filter(nameable);
      if (piece.share) {
        assert.deepEqual(named, order, `${piece.key} holds a share of its group, so it names every entry it may, in entry order`);
        assert.equal(piece.heldBack, source.rowIds.length - order.length, `${piece.key}: says how many it leaves to the group's page`);
      } else {
        assert.equal(explore.questionHandoff(lineById.get(piece.line)).count, source.rowIds.length, `${piece.key}: the group link lists exactly this set`);
        assert.deepEqual(named, order.slice(0, lib.NAMED_PER_PIECE), `${piece.key} names its first entries and its link opens the rest`);
        assert.equal(piece.heldBack, 0, `${piece.key}: a whole group's link opens everything it does not name`);
      }
      assert.equal(piece.moreCount, piece.more.length);
      assert.equal(named.length + piece.heldBack + (piece.share ? 0 : source.rowIds.length - named.length), source.rowIds.length, `${piece.key}: every entry is named, held back or behind the link`);
      for (const entry of [...piece.entries, ...piece.more]) assert.equal(entry.href, rowById.get(entry.id).href);
    }
    assert.equal(board.namedFrom, model.opportunities.nameableFrom, 'the page says the first day a named window may end on');
  });

  check('names at build: the board names no dated window closing before asOf + NAMED_DATED_MIN_DAYS, as the guides do — and holds back the one the judges found (a share\'s "N more" named one 2 days out)', () => {
    const shippedIds = shipped.flatMap((piece) => [...piece.entries, ...piece.more]).map((entry) => entry.id);
    const early = shippedIds.filter((id) => !explore.nameableAtBuild(model, rowById.get(id)));
    assert.deepEqual(early, [], 'no named entry closes before the page is read, or has no day');
    // The same board a month earlier or later: the names move, the counts do not.
    const later = lib.projectSecurity(derived, {...model, asOf: explore.addDays(model.asOf, 30), opportunities: {...model.opportunities, nameableFrom: explore.addDays(model.opportunities.nameableFrom, 30)}});
    const countsOf = (mod) => JSON.stringify([...mod.rows, mod.across].map((row) => row.columnCounts));
    assert.equal(countsOf(later), countsOf(board), 'which windows are named never changes a count');
    const dated = model.rows.filter((row) => placed.has(row.id) && model.opportunities.datedLifecycles.includes(row.lifecycle));
    const tooClose = dated.filter((row) => !explore.nameableAtBuild(model, row));
    const held = shipped.reduce((sum, piece) => sum + piece.heldBack, 0);
    console.log(`test-explore: security board — names at build from ${board.namedFrom}: ${tooClose.length} placed dated window(s) too close to name (${tooClose.map((row) => `${row.name} ${row.lifecycleDate}`).join('; ') || 'none'}); ${held} held back in shares`);
  });

  check('plain headings: no heading on the board carries a Docusaurus hash link (a zero-width tab stop WebKit reads as "… Direct link to …"), the shared ExploreSection included, and every id is collected', () => {
    const strip = (source) => source.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const component = strip(fs.readFileSync(path.join(root, view.component.replace(/^@site\//, ''), 'index.tsx'), 'utf8'));
    const shared = strip(fs.readFileSync(path.join(root, 'src', 'components', 'Explore', 'index.tsx'), 'utf8'));
    assert.doesNotMatch(component, /<Heading\s+as="h[2-6]"/, '@theme/Heading adds a hash link to every h2–h6 with an id');
    const section = shared.slice(shared.indexOf('export function ExploreSection('), shared.indexOf('export function ExploreSection(') + 600);
    assert.ok(section.length > 0 && component.includes('<ExploreSection'), 'the board\'s h2s are the shared ExploreSection');
    assert.doesNotMatch(section, /<Heading\b/, 'ExploreSection is a plain h2, not @theme/Heading');
    assert.match(section, /<h2 id=\{id\}/, 'ExploreSection: a plain h2 with the id');
    assert.match(section, /useBrokenLinks\(\)\.collectAnchor\(id\)/, 'ExploreSection: its id is collected for onBrokenAnchors');
    assert.doesNotMatch(shared, /<Heading\s+as="h[2-6]"\s+id=/, 'no shared primitive gives an h2–h6 with an id to @theme/Heading');
  });

  // --- the chapter, the route, the glossary: read, not retyped -------------

  const chapterSource = input.docSources[section.chapter];
  check('each row is an H2 of the security chapter, in its order, with the heading text read from it', () => {
    const h2 = explore.parseHeadings(chapterSource).filter((heading) => heading.depth === 2);
    const order = h2.map((heading) => heading.id);
    assert.deepEqual(board.rows.map((row) => row.id), section.rows.map((row) => row.headingAnchor));
    let last = -1;
    for (const row of board.rows) {
      const at = order.indexOf(row.id);
      assert.ok(at > last, `${row.id} is out of the chapter's order`);
      last = at;
      assert.equal(row.heading, h2[at].text);
      assert.equal(row.href, `${section.chapter}#${row.id}`);
    }
    assert.equal(board.rows.length, 8, 'the spec names eight habits; a new H2 in the chapter is a decision, not an accident');
    assert.ok(!order.includes(lib.ACROSS_ID), 'the across row\'s address is no heading of the chapter');
    assert.equal(board.chapter.title, lib.frontMatterTitle(chapterSource));
  });

  check('the chapter and the route each link the board once, near the top', () => {
    for (const page of [section.chapter, section.route.page]) {
      const source = input.docSources[page];
      const links = source.match(/\]\(\/explore\/security\)/g) ?? [];
      assert.equal(links.length, 1, `${page} links /explore/security once`);
      const firstHeading = source.search(/^## /m);
      assert.ok(source.indexOf('](/explore/security)') < firstHeading, `${page}: the link sits above the first section`);
    }
  });

  check('rungs are parsed from the route page: numbered in order, multi-line bold leads joined, nested lists ignored', () => {
    const rungs = lib.parseRungs(input.docSources[section.route.page], section.route.heading);
    assert.equal(board.route.rungCount, rungs.length);
    assert.equal(board.route.rungCount, 12);
    assert.deepEqual(rungs.map((rung) => rung.number), rungs.map((_, index) => index + 1));
    for (const row of board.rows) for (const rung of row.rungs) assert.deepEqual(rungs[rung.number - 1], rung);
    const fixture = '---\ntitle: X\n---\n\n## Steps\n\n1. **Do one:** thing.\n   - **Not a rung:** nested.\n2. **Wrapped\n   lead.** More.\n3. No bold here.\n\n## After\n\n4. **Outside:** no.\n';
    assert.deepEqual(lib.parseRungs(fixture, 'steps'), [{number: 1, lead: 'Do one'}, {number: 2, lead: 'Wrapped lead'}]);
    assert.equal(lib.parseRungs(fixture, 'missing'), null);
    assert.deepEqual(lib.findRung([{number: 1, lead: 'Do one'}, {number: 2, lead: 'Do two'}], 'do one:'), {rung: {number: 1, lead: 'Do one'}});
    assert.equal(lib.findRung([{number: 1, lead: 'Do one'}, {number: 2, lead: 'Do two'}], 'Do').problem, 'matches 2 rungs');
    assert.equal(lib.findRung([], 'Do').problem, 'matches no rung');
    assert.equal(lib.frontMatterTitle('---\ntitle: "Quoted: yes"\n---\nBody'), 'Quoted: yes');
  });

  check('glossary chips name real glossary terms, with the heading the glossary prints', () => {
    const terms = new Map(model.glossary.map((term) => [term.anchor, term.heading]));
    for (const row of board.rows) for (const term of row.glossary) assert.equal(term.heading, terms.get(term.anchor), term.anchor);
  });

  // --- the numbers beside links are the destinations' ----------------------

  check('every group is a link to its heading with that heading\'s own count (questionHandoff), never the cell\'s', () => {
    for (const piece of shipped) {
      const {population, ...want} = explore.questionHandoff(lineById.get(piece.line));
      assert.deepEqual(piece.handoff, want, piece.key);
      assert.ok(piece.handoff.count >= piece.count || piece.scope === 'topic', `${piece.key}: a cell holds no more than its group`);
    }
    assert.deepEqual(board.totals.landscape, {href: `/landscape?topic=${topic}`, count: model.topics[topic].counts.catalogue});
    assert.equal(board.totals.landscape.count, model.security.topicTagged, 'ONE COUNT BASIS: the tagged total the board prints is /landscape\'s');
    assert.deepEqual(board.people.all, (({href, count}) => ({href, count}))(explore.peopleHandoff(model, topic)));
  });

  check('the header prints the model\'s own totals, on the catalogue basis', () => {
    assert.deepEqual(board.totals, {
      placed: model.security.count,
      retired: model.security.count - model.security.live,
      leftOff: derived.leftOff.reduce((sum, piece) => sum + piece.rowIds.length, 0),
      landscape: board.totals.landscape,
    });
  });

  // A pointer lands on the GROUP it names, inside its row's content — never
  // on the row, whose <details> a browser would leave closed without
  // JavaScript (the judged defect: "Also see Guardrail frameworks" opened
  // nothing). The one piece a pointer lands on carries the address.
  const shippedIn = (row, column) => [...row.cells[column].shown, ...row.cells[column].hidden];
  const pieceAt = (anchor) => {
    const hits = boardRows.flatMap((row) => lib.COLUMNS.flatMap((column) => shippedIn(row, column).filter((piece) => piece.anchor === anchor).map((piece) => ({row, column, piece}))));
    assert.equal(hits.length, 1, `#${anchor} is on exactly one group of the board`);
    return hits[0];
  };

  check('where defences are filed: a group of the pillar that holds none itself, and each named group linked to that group, in the row that holds it', () => {
    const inGroup = model.rows.filter((row) => row.group === section.filed.group && placed.has(row.id));
    assert.deepEqual(inGroup, [], 'the sentence says these defences are filed on the security shelves, not beside each tool');
    assert.deepEqual(board.filed.map((entry) => entry.line), section.filed.lines);
    for (const entry of board.filed) {
      const row = board.rows.find((r) => r.id === entry.row);
      assert.ok(row, `${entry.line} sits in the habit row ${entry.row}`);
      assert.equal(entry.target, `#${lib.pointerAnchor(entry.row, entry.line)}`);
      const hit = pieceAt(entry.target.slice(1));
      assert.equal(hit.row, row, `${entry.line} → ${entry.target} lands in ${entry.row}`);
      assert.equal(hit.piece.line, entry.line, `${entry.target} is the group ${entry.line}`);
    }
  });

  check('also see: a habit points to a group another habit holds, landing on that group in the column that holds it', () => {
    const pointers = board.rows.flatMap((row) => row.alsoSee.map((pointer) => ({row, pointer})));
    assert.ok(pointers.length > 0, 'the prompt-injection row points to the guardrails');
    for (const {row, pointer} of pointers) {
      const target = board.rows.find((r) => r.id === pointer.row);
      assert.ok(target && target !== row, `${row.id} → ${pointer.row}`);
      assert.equal(pointer.heading, target.heading);
      assert.equal(pointer.target, `#${lib.pointerAnchor(pointer.row, pointer.line)}`);
      const hit = pieceAt(pointer.target.slice(1));
      assert.deepEqual([hit.row.id, hit.column, hit.piece.line], [target.id, pointer.column, pointer.line], `${row.id} → ${pointer.target}`);
    }
  });

  check('group addresses: only a group a pointer lands on has one, each unique on the page and none a row\'s', () => {
    const pointedAt = new Set([...board.filed, ...board.rows.flatMap((row) => row.alsoSee)].map((pointer) => pointer.target.slice(1)));
    const anchors = shipped.map((piece) => piece.anchor).filter(Boolean);
    assert.deepEqual([...new Set(anchors)].sort(), [...pointedAt].sort(), 'every pointer target, and nothing else');
    assert.equal(new Set(anchors).size, anchors.length);
    for (const anchor of anchors) assert.ok(!boardRows.some((row) => row.id === anchor), `${anchor} is a row's address`);
    assert.equal(lib.pointerAnchor('a-row', 'a-shelf/track:a-track'), 'a-row--a-shelf-a-track', 'a track line reads as the shelf page\'s own group id');
    assert.equal(lib.pointerAnchor('a-row', 'a-shelf/a-question'), 'a-row--a-shelf-a-question');
  });

  check('a cell leads with what the security shelves hold: every placed group before any extra from another shelf', () => {
    for (const row of boardRows) {
      for (const column of lib.COLUMNS) {
        const scopes = shippedIn(row, column).map((piece) => piece.scope);
        const firstExtra = scopes.indexOf('topic');
        if (firstExtra >= 0) assert.ok(!scopes.slice(firstExtra).includes('placed'), `${row.id}.${column}: ${scopes.join(', ')}`);
      }
    }
    // The rule, not the section's order: a binding list that puts an extra
    // first still ships placed groups first.
    const pieces = [{key: 'x', scope: 'topic'}, {key: 'y', scope: 'placed'}, {key: 'z', scope: 'topic'}, {key: 'w', scope: 'placed'}];
    assert.deepEqual(lib.placedFirst(pieces).map((piece) => piece.key), ['y', 'w', 'x', 'z']);
  });

  check('empty columns: each row lists the columns that hold nothing for it, which a phone says once for the row', () => {
    for (const row of boardRows) {
      assert.deepEqual(row.emptyColumns, lib.COLUMNS.filter((column) => row.cells[column].shown.length === 0), row.id);
      for (const column of row.emptyColumns) assert.equal(row.columnCounts[column], 0, `${row.id}.${column}`);
    }
    assert.ok(board.across.emptyColumns.includes('check'), 'every tool sits in one habit');
  });

  check('opportunities carry their window for the page to mark, and nothing claims an opening for the reader', () => {
    const text = modules['explore-security.json'];
    assert.doesNotMatch(text, /open to you|open now/i);
    for (const entry of shipped.flatMap((piece) => [...piece.entries, ...piece.more])) {
      const row = rowById.get(entry.id);
      if (row.pillar !== 'opportunities') {
        assert.equal(entry.lifecycle, undefined);
        continue;
      }
      assert.equal(entry.lifecycle, row.lifecycle);
      assert.equal(entry.lifecycleDate, row.lifecycleDate ?? undefined);
      assert.equal(Boolean(entry.access), row.accessKind !== 'none');
      const window = model.opportunities.standingLifecycles.includes(row.lifecycle)
        ? 'standing'
        : model.opportunities.datedLifecycles.includes(row.lifecycle)
          ? 'dated'
          : 'other';
      assert.equal(entry.window, window, `${entry.id}: a dated window is never standing`);
    }
  });

  check('people: only the ones the model names with a reason, and the count link to everyone tagged', () => {
    const picks = model.topics[topic].people.picks;
    assert.deepEqual(board.people.picks.map((person) => person.id), picks.map((person) => person.id));
    for (const person of board.people.picks) assert.ok(person.reason, `${person.id} is named with a reason`);
  });

  // --- the checker refuses what it should ----------------------------------

  check('the section check is clean on the real data, and refuses each broken binding', () => {
    assert.deepEqual(lib.securityRowsProblems(section, context), []);
    const refuses = (mutate, pattern) => {
      const data = clone(section);
      mutate(data);
      const problems = lib.securityRowsProblems(data, context);
      assert.ok(problems.some((message) => pattern.test(message)), `expected ${pattern}, got ${JSON.stringify(problems)}`);
    };
    const acrossBindings = lib.COLUMNS.flatMap((column) => section.across[column].map((binding) => ({column, binding})));
    const acrossWhole = acrossBindings.find(({binding}) => !binding.scope && !binding.own && !section.rows.some((row) => lib.COLUMNS.some((column) => row[column].some((b) => b.line === binding.line))));
    refuses((data) => {
      data.across[acrossWhole.column] = data.across[acrossWhole.column].filter((binding) => binding.line !== acrossWhole.binding.line);
    }, /security-placed entr(y|ies) sits? in no cell/);
    refuses((data) => data.rows.reverse(), /chapter's own order/);
    refuses((data) => data.rows[0].check.push({line: 'no-such-shelf/no-such-question'}), /is not a question, track or rest line/);
    refuses((data) => data.rows[0].check.push({...data.rows[0].check[0]}), /bound whole twice/);
    refuses((data) => data.across.evidence.push({line: data.across.evidence[0].line, carve: true}), /cannot carve/);
    refuses((data) => {
      delete data.rows[0].term;
    }, /carves, but the row has no term/);
    refuses((data) => {
      data.rows[0].headingAnchor = 'practice-the-six-reflexes-typo';
    }, /is not an H2/);
    refuses((data) => {
      data.rows[0].rungs = ['A rung nobody wrote'];
    }, /matches no rung/);
    refuses((data) => {
      data.rows[0].glossary = ['not-a-term'];
    }, /is not a glossary term anchor/);
    refuses((data) => {
      data.rows[0].term.verifiedOn = undefined;
    }, /verifiedOn/);
    refuses((data) => {
      data.rows[0].term.fixtures.neg.push(data.rows[0].term.fixtures.pos[0]);
    }, /negative fixture matches/);
    refuses((data) => {
      data.filed.group = 'no-such-group';
    }, /is not a group of pillar/);
    // A group that holds security entries itself cannot be the one whose
    // defences are "filed elsewhere".
    const holding = model.groups.find((group) => group.pillar === section.filed.pillar && model.rows.some((row) => row.group === group.key && placed.has(row.id)));
    refuses((data) => {
      data.filed.group = holding.key;
    }, /holds \d+ security-placed entr/);
    // leftOff drops only what an own rule refused: never a line bound whole.
    refuses((data) => {
      data.leftOff.lines.push({line: acrossWhole.binding.line});
    }, /does not bind with own true/);
    refuses((data) => {
      for (const column of lib.COLUMNS) for (const binding of data.across[column]) delete binding.own;
    }, /does not bind with own true/);
    refuses((data) => {
      data.leftOff.lines = [];
    }, /sits? in no cell and is not left off/);
    refuses((data) => {
      const binding = data.rows.flatMap((row) => lib.COLUMNS.flatMap((column) => row[column])).find((b) => b.scope === 'topic');
      binding.own = true;
    }, /sets own with scope 'topic'/);
    refuses((data) => {
      const at = data.rows.findIndex((row) => row.alsoSee);
      data.rows[at].alsoSee = [data.rows[at].check[0].line];
    }, /which this row binds itself/);
  });

  check('an unverified term carves nothing: its entries fall to later rows or the across row, and the board stays complete', () => {
    const at = section.rows.findIndex((row) => lib.COLUMNS.some((column) => row[column].some((binding) => binding.carve)));
    const data = clone(section);
    data.rows[at].term.verified = false;
    assert.deepEqual(lib.securityRowsProblems(data, context), []);
    const again = lib.deriveSecurityRows(data, context);
    for (const column of lib.COLUMNS) {
      for (const piece of again.rows[at].cells[column]) if (piece.carved) assert.equal(piece.rowIds.length, 0, piece.key);
    }
    const covered = new Set(Object.keys(again.placement));
    for (const id of placed) assert.ok(covered.has(id), id);
  });

  // --- what the kill criterion measures, printed ---------------------------

  const filled = board.rows.map((row) => lib.COLUMNS.filter((column) => row.cells[column].shown.length > 0).length);
  const thin = board.rows.filter((_, index) => filled[index] < 2).map((row) => row.id);
  const bare = section.rows.map((row) => lib.COLUMNS.filter((column) => row[column].some((binding) => !binding.carve)).length);
  const inRows = cellPieces.filter((p) => p.part === 'row' && p.scope === 'placed').reduce((sum, p) => sum + p.rowIds.length, 0);
  const inAcross = cellPieces.filter((p) => p.part === 'across' && p.scope === 'placed').reduce((sum, p) => sum + p.rowIds.length, 0);
  console.log(
    `test-explore: security board — ${model.security.live} placed live entries (${model.security.count} in the catalogue): ${inRows} in the eight rows, ${inAcross} across every habit, ${board.totals.leftOff} left off (own area elsewhere); ` +
      `non-empty columns besides Understand per row: ${filled.join(' ')} (${thin.length} row(s) under 2${thin.length ? `: ${thin.join(', ')}` : ''}); ` +
      `without the verified carves it would be ${bare.join(' ')} (${bare.filter((n) => n < 2).length} under 2); module ${(Buffer.byteLength(modules['explore-security.json']) / 1024).toFixed(1)} KiB raw.`,
  );
  if (process.argv.includes('--verbose')) {
    for (const piece of cellPieces.filter((p) => p.carved && p.rowIds.length > 0)) {
      console.log(`  ${piece.key} (${piece.line}, ${piece.scope}):`);
      for (const id of piece.rowIds) console.log(`    ${rowById.get(id).name} — ${summaries.get(id)}`);
    }
  }
  assert.ok(view, 'the view is loaded');
}
