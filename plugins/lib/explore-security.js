// THE SECURITY BOARD — /explore/security, projected from the explore model.
//
// One row per habit that the handbook's security chapter
// (docs/handbook/practice/security-basics-for-ai-coding.md) teaches, in the
// chapter's own order, then a last row, "Across every habit", in five
// columns:
//
//   understand  the chapter's section, the glossary terms and the rungs of
//               /docs/learn/use-coding-agents-safely that explain the habit;
//   check       the tool questions and track lines that check or contain it;
//   evidence    benchmarks, studies, incident reports and standards;
//   practise    wargames and labs;
//   involved    contests, bounties, fellowships and grants.
//
// The authored input is data/explore/sections/securityRows.json (its _about
// and _binding notes say what a binding is). This file checks it against the
// live data (securityRowsProblems), resolves it into cells (deriveSecurityRows,
// kept at model.sections.securityRows), and turns that into the route module
// (projectSecurity). Heading text, rung numbers and leads, question wording,
// glossary headings and every count are read from the docs and the model at
// build: the section names keys, never text or numbers.
//
// PLACEMENT. Every live entry on a security shelf or track (registry.security,
// model.security.rowIds) lands in exactly one cell, or is left off by the one
// rule the section names (leftOff). Bindings are resolved in board order —
// row by row, column by column, then the across row, then leftOff — and an
// entry already placed is never placed again. A binding may take a line
// whole, only some of its tracks, only the entries whose own area (first
// topic) is the security topic (own), or only the entries the row's term
// matches (a carve, and only when the term is verified). The across row comes
// after the habits and takes what they left. An entry on a security shelf
// that no binding takes is a problem, so a new shelf group on a security shelf
// fails the build until someone says where it goes; and leftOff can only drop
// what an own rule refused, never pick rows by hand.
//
// TWO SCOPES. 'placed' (the default) is the entries above. 'topic' is, for an
// opportunity or evidence line, its live entries whose own area is the
// security topic but that sit on no security shelf or track: the grants and
// studies the chapter cites, which the placement alone would miss. A mere tag
// is not enough (it let a family-planning challenge in as security funding).
// They are extras, never counted with the placed entries.
//
// HAND-OFFS. Every group a cell shows is a link to its heading on its shelf
// page, and the number in that link is questionHandoff(line).count — what the
// heading lists (every row that is not a tombstone). The cell names that
// group's entries for this habit: its first three when the cell holds the
// whole group (the link opens the rest), or every one when it holds a share.
//
// NAMES AT BUILD. The board names only what the model's nameableAtBuild
// allows, as every guide does: a window that ends on a date less than
// NAMED_DATED_MIN_DAYS after the build (or with no day to judge by) is never
// named — not among the first three, and not behind a share's "N more",
// which a reader without JavaScript would see after the date has passed. It
// stays in every count and on the group's page; a share, which otherwise
// names every entry, says how many it leaves there (heldBack).
//
// PURE, like the model: no disk, no clock, no localeCompare.

'use strict';

const {
  termListProblems,
  matchTerms,
  reduceInline,
  parseHeadings,
  questionHandoff,
  landscapeHandoff,
  peopleHandoff,
  nameableAtBuild,
} = require('./explore-model.js');

/** The columns after "understand", in board order. */
const COLUMNS = ['check', 'evidence', 'practise', 'involved'];
const SCOPES = ['placed', 'topic'];
/** How many entries a group names before the rest (the spec allows three). */
const NAMED_PER_PIECE = 3;
/** How many groups a cell shows before the rest go behind a disclosure. */
const OPEN_PIECES_PER_CELL = 3;
/** The across row's address on the page (and the old footer's). */
const ACROSS_ID = 'across-every-habit';
const ROW_KEYS = ['headingAnchor', 'glossary', 'rungs', 'alsoSee', 'term', ...COLUMNS];
const BINDING_KEYS = ['line', 'scope', 'tracks', 'carve', 'own'];
const SECTION_KEYS = ['chapter', 'route', 'filed', 'rows', 'across', 'leftOff'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);
const own = (object) => Object.keys(object ?? {}).filter((key) => !key.startsWith('_'));
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function stripFrontMatter(source) {
  return String(source).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** A page's front-matter title, as the page prints it. */
function frontMatterTitle(source) {
  const match = String(source ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const line = match?.[1].split(/\r?\n/).find((entry) => /^title:\s*/.test(entry));
  if (!line) return null;
  return line.replace(/^title:\s*/, '').replace(/^(["'])(.*)\1\s*$/, '$2').trim() || null;
}

/**
 * The numbered rungs of a route page: every top-level '1. **Lead** …' item
 * under the heading `headingId`, up to the next heading of the same depth or
 * higher. Each lead is its bold opening, reduced to text, without the colon or
 * full stop that ends it.
 *
 * @returns [{number, lead}] in page order, or null when the heading is absent.
 */
function parseRungs(source, headingId) {
  const headings = parseHeadings(source);
  const at = headings.findIndex((heading) => heading.id === headingId);
  if (at < 0) return null;
  const start = headings[at];
  const end = headings.slice(at + 1).find((heading) => heading.depth <= start.depth);
  const lines = stripFrontMatter(source).split(/\r?\n/).slice(start.line + 1, end ? end.line : undefined);
  // A top-level item starts at column 0 with its number; its bold lead may
  // wrap onto the next lines, so each item is read as one run of text.
  const items = [];
  for (const line of lines) {
    if (/^\d+\.\s/.test(line)) items.push(line);
    else if (items.length > 0) items[items.length - 1] += `\n${line}`;
  }
  const rungs = [];
  for (const item of items) {
    const match = item.match(/^(\d+)\.\s+\*\*([\s\S]+?)\*\*/);
    if (!match) continue;
    rungs.push({number: Number(match[1]), lead: reduceInline(match[2]).replace(/\s*[:.]\s*$/, '')});
  }
  return rungs;
}

/** The one rung whose lead starts with `quote` (case and a trailing colon or
 * full stop aside), or an explanation of why there is not exactly one. */
function findRung(rungs, quote) {
  const want = String(quote).toLowerCase().replace(/\s*[:.]\s*$/, '');
  const hits = rungs.filter((rung) => rung.lead.toLowerCase().startsWith(want));
  if (hits.length === 1) return {rung: hits[0]};
  return {problem: hits.length === 0 ? 'matches no rung' : `matches ${hits.length} rungs`};
}

/** Every line a binding may name, by id: questions, fallback track lines and
 * rest lines, each with its live rows in entry order. */
function lineIndex(model) {
  const index = new Map();
  for (const q of model.questions) index.set(q.id, {kind: 'question', line: q});
  for (const line of model.trackLines) index.set(line.id, {kind: 'track', line});
  for (const line of model.restLines) index.set(line.id, {kind: 'rest', line});
  return index;
}

/** Whether a row's own area — its first topic, as Start with reads it — is
 * the security topic. */
const ownArea = (row, topic) => row.topics[0] === topic;

/** The rows a binding's line offers in its scope, before carving: live, in
 * entry order, only the named tracks when it names some, only the rows whose
 * own area is the security topic for scope 'topic' or own. */
function poolOf(binding, {lines, rowById, placedIds, topic}) {
  const entry = lines.get(binding.line);
  if (!entry) return [];
  const scope = binding.scope ?? 'placed';
  const tracks = binding.tracks ? new Set(binding.tracks) : null;
  return entry.line.rowIds.filter((id) => {
    const row = rowById.get(id);
    if (!row) return false;
    if (tracks && !tracks.has(row.track)) return false;
    if (scope === 'topic') return !placedIds.has(id) && ownArea(row, topic);
    return placedIds.has(id) && (!binding.own || ownArea(row, topic));
  });
}

/** Board order: every binding with where it sits — `part` is 'row' (a habit,
 * rowIndex set), 'across' (the last row) or 'leftOff'. */
function bindingsInOrder(data) {
  const out = [];
  (Array.isArray(data.rows) ? data.rows : []).forEach((row, rowIndex) => {
    for (const column of COLUMNS) {
      (Array.isArray(row?.[column]) ? row[column] : []).forEach((binding, index) => out.push({binding, part: 'row', rowIndex, column, index, row}));
    }
  });
  for (const column of COLUMNS) {
    (Array.isArray(data.across?.[column]) ? data.across[column] : []).forEach((binding, index) =>
      out.push({binding, part: 'across', rowIndex: null, column, index, row: null}),
    );
  }
  (Array.isArray(data.leftOff?.lines) ? data.leftOff.lines : []).forEach((binding, index) =>
    out.push({binding, part: 'leftOff', rowIndex: null, column: null, index, row: null}),
  );
  return out;
}

/** Where a binding sits, as a problem message names it. */
const whereOf = ({part, rowIndex, column, index}) =>
  part === 'row' ? `rows[${rowIndex}].${column}` : part === 'across' ? `across.${column}` : `leftOff.lines[${index}]`;

/**
 * Resolve every binding into its piece, in board order, so an entry is placed
 * once. `matched[rowIndex]` is the Set of row ids the row's term matches (empty
 * when the term is missing or unverified).
 *
 * @returns {pieces: [{…where, pool: [id]}], taken: Set}
 */
function place(data, context, matched) {
  const taken = new Set();
  const pieces = [];
  for (const where of bindingsInOrder(data)) {
    let pool = poolOf(where.binding, context);
    if (where.binding.carve) {
      const hits = matched[where.rowIndex] ?? new Set();
      pool = pool.filter((id) => hits.has(id));
    }
    pool = pool.filter((id) => !taken.has(id));
    for (const id of pool) taken.add(id);
    pieces.push({...where, pool});
  }
  return {pieces, taken};
}

/** The lookups placement needs, from the model. */
function placementContext(model) {
  return {
    lines: lineIndex(model),
    rowById: new Map(model.rows.map((row) => [row.id, row])),
    placedIds: new Set(model.security.rowIds),
    topic: model.security.topic,
  };
}

/** Each row's term matches (verified terms only), by row index. */
function termMatches(data, context) {
  return (Array.isArray(data.rows) ? data.rows : []).map((row) => {
    if (!row?.term || row.term.verified !== true) return new Set();
    const [result] = matchTerms([row.term], context);
    return new Set(result?.rowIds ?? []);
  });
}

// ---------------------------------------------------------------------------
// check

/**
 * Every problem with data/explore/sections/securityRows.json; [] when clean.
 * Registered as the view's registry check (plugins/explore-views/security.js).
 */
function securityRowsProblems(data, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(data)) return ['the section must be an object'];
  const {model, known} = context;
  for (const key of own(data)) if (!SECTION_KEYS.includes(key)) say(`unknown key '${key}' (it reads ${SECTION_KEYS.join(', ')})`);

  // The chapter and its H2s.
  const chapterIds = context.headingIds(data.chapter);
  if (!known.docPages.has(data.chapter)) say(`chapter '${data.chapter}' is not a docs page`);
  else if (!chapterIds) say(`chapter '${data.chapter}' was not read: list it in the view's docPages`);
  const h2 = (model.docHeadings[data.chapter] ?? []).filter((heading) => heading.depth === 2);
  const h2Order = new Map(h2.map((heading, index) => [heading.id, index]));

  // The route and its rungs.
  const route = data.route ?? {};
  let rungs = null;
  if (!known.docPages.has(route.page)) say(`route.page '${route.page}' is not a docs page`);
  else {
    const source = context.docSource(route.page);
    if (!source) say(`route.page '${route.page}' was not read: list it in the view's docPages`);
    else {
      rungs = parseRungs(source, route.heading);
      if (!rungs) say(`route.heading '${route.heading}' is not a heading of ${route.page}`);
      else if (rungs.length === 0) say(`${route.page}#${route.heading} holds no numbered '1. **…**' rungs`);
      else if (rungs.some((rung, index) => rung.number !== index + 1)) say(`${route.page}#${route.heading}: its rungs are not numbered 1..${rungs.length} in order`);
    }
  }

  // Where the defences for the tools you work in are filed.
  const lines = lineIndex(model);
  const placedIds = new Set(model.security.rowIds);
  const filed = data.filed ?? {};
  for (const key of own(filed)) if (!['pillar', 'group', 'lines'].includes(key)) say(`filed has an unknown key '${key}'`);
  if (!known.pillars.has(filed.pillar)) say(`filed.pillar '${filed.pillar}' is not a pillar`);
  const pillarGroups = new Set((model.groups ?? []).filter((group) => group.pillar === filed.pillar).map((group) => group.key));
  if (!pillarGroups.has(filed.group)) say(`filed.group '${filed.group}' is not a group of pillar '${filed.pillar}'`);
  else {
    // The sentence says the group's defences are filed on the security
    // shelves, not beside each tool: true only while it holds none itself.
    const inGroup = model.rows.filter((row) => row.group === filed.group && placedIds.has(row.id)).length;
    if (inGroup > 0) say(`filed.group '${filed.group}' holds ${inGroup} security-placed entr${inGroup === 1 ? 'y' : 'ies'} itself, so its defences are not only filed elsewhere; drop filed or name another group`);
  }
  if (!Array.isArray(filed.lines) || filed.lines.length === 0) say('filed.lines must be a non-empty list of lines');
  for (const line of Array.isArray(filed.lines) ? filed.lines : []) if (!lines.has(line)) say(`filed.lines names '${line}', which is not a question, track or rest line`);

  // Rows.
  if (!Array.isArray(data.rows) || data.rows.length === 0) {
    say('rows must be a non-empty list');
    return problems;
  }
  const seenAnchors = new Set();
  let lastOrder = -1;
  const terms = [];
  data.rows.forEach((row, index) => {
    const name = `rows[${index}] (${row?.headingAnchor})`;
    if (!notes(row)) {
      say(`${name} must be an object`);
      return;
    }
    for (const key of own(row)) if (!ROW_KEYS.includes(key)) say(`${name} has an unknown key '${key}'`);
    if (row.headingAnchor === ACROSS_ID) say(`${name}: '${ACROSS_ID}' is the across row's address`);
    if (!h2Order.has(row.headingAnchor)) say(`${name}: '${row.headingAnchor}' is not an H2 of ${data.chapter}`);
    else {
      if (h2Order.get(row.headingAnchor) <= lastOrder) say(`${name}: rows must follow the chapter's own order`);
      lastOrder = h2Order.get(row.headingAnchor);
    }
    if (seenAnchors.has(row.headingAnchor)) say(`${name} is listed twice`);
    seenAnchors.add(row.headingAnchor);
    for (const anchor of row.glossary ?? []) if (!known.glossaryAnchors.has(anchor)) say(`${name}: glossary '${anchor}' is not a glossary term anchor`);
    for (const quote of row.rungs ?? []) {
      if (!rungs) continue;
      const found = findRung(rungs, quote);
      if (found.problem) say(`${name}: rung '${quote}' ${found.problem} of ${route.page}#${route.heading}`);
    }
    if (row.alsoSee !== undefined && !Array.isArray(row.alsoSee)) say(`${name}.alsoSee must be a list of lines`);
    if (row.term !== undefined) {
      problems.push(...termListProblems([row.term], context).map((message) => `${name}: ${message}`));
      if (row.term?.verified === true && !DATE.test(row.term.verifiedOn ?? '')) say(`${name}: a verified term needs verifiedOn: 'YYYY-MM-DD', the day its matches were read`);
      terms.push(row.term);
    }
    for (const column of COLUMNS) {
      if (!Array.isArray(row[column])) say(`${name}.${column} must be a list (empty for none)`);
    }
  });
  const termKeys = terms.map((term) => term?.key).filter(Boolean);
  if (new Set(termKeys).size !== termKeys.length) say('two rows use the same term key');

  // The across row and leftOff.
  if (!notes(data.across)) say('across must be an object with the four columns');
  else {
    for (const key of own(data.across)) if (!COLUMNS.includes(key)) say(`across has an unknown key '${key}' (it reads ${COLUMNS.join(', ')})`);
    for (const column of COLUMNS) if (!Array.isArray(data.across[column])) say(`across.${column} must be a list (empty for none)`);
  }
  if (data.leftOff !== undefined) {
    if (!notes(data.leftOff) || !Array.isArray(data.leftOff.lines)) say('leftOff must be {lines: [{line}]}');
    else for (const key of own(data.leftOff)) if (key !== 'lines') say(`leftOff has an unknown key '${key}'`);
  }

  // Bindings.
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const wholeOnce = new Map();
  const tracksSeen = new Map();
  const carved = new Set();
  const acrossOwn = new Set();
  const lineRows = new Map();
  for (const where of bindingsInOrder(data)) {
    const {binding, part, rowIndex, row} = where;
    const at = whereOf(where);
    if (!notes(binding)) {
      say(`${at}: a binding must be an object`);
      continue;
    }
    for (const key of own(binding)) if (!BINDING_KEYS.includes(key)) say(`${at}: binding has an unknown key '${key}'`);
    const entry = lines.get(binding.line);
    if (!entry) {
      say(`${at}: '${binding.line}' is not a question, track or rest line`);
      continue;
    }
    if (part === 'leftOff') {
      if (own(binding).some((key) => key !== 'line')) say(`${at}: a leftOff line names only its line; it takes what the own rule of the across row refused`);
      continue;
    }
    if (part === 'row') lineRows.set(binding.line, [...(lineRows.get(binding.line) ?? []), data.rows[rowIndex].headingAnchor]);
    const scope = binding.scope ?? 'placed';
    if (!SCOPES.includes(scope)) say(`${at}: scope '${binding.scope}' is not one of ${SCOPES.join(', ')}`);
    const slot = `${binding.line}|${scope}`;
    if (binding.own !== undefined) {
      if (binding.own !== true) say(`${at}: own is true or absent`);
      else if (scope === 'topic') say(`${at}: '${binding.line}' sets own with scope 'topic', which already takes only entries whose own area is the security topic`);
      else if (part === 'across') acrossOwn.add(binding.line);
    }
    if (binding.carve !== undefined && binding.carve !== true) say(`${at}: carve is true or absent`);
    if (binding.carve) {
      if (part === 'across') say(`${at}: '${binding.line}' cannot carve; the across row takes what the habits left`);
      else if (!row.term) say(`${at}: '${binding.line}' carves, but the row has no term`);
      carved.add(slot);
    }
    if (binding.tracks !== undefined) {
      const lineTracks = new Set(entry.line.rowIds.map((id) => rowById.get(id)?.track));
      if (!Array.isArray(binding.tracks) || binding.tracks.length === 0) say(`${at}: tracks must be a non-empty list`);
      for (const track of Array.isArray(binding.tracks) ? binding.tracks : []) {
        if (!lineTracks.has(track)) say(`${at}: '${binding.line}' holds no track '${track}'`);
        const seen = tracksSeen.get(slot) ?? new Set();
        if (seen.has(track)) say(`${at}: track '${track}' of '${binding.line}' is bound twice`);
        seen.add(track);
        tracksSeen.set(slot, seen);
      }
    }
    if (!binding.carve && binding.tracks === undefined) {
      if (wholeOnce.has(slot)) say(`${at}: '${binding.line}' (${scope}) is bound whole twice (also ${wholeOnce.get(slot)})`);
      wholeOnce.set(slot, part === 'across' ? 'across' : at);
    }
  }
  for (const [slot, at] of wholeOnce) {
    if (at !== 'across' && (carved.has(slot) || tracksSeen.has(slot))) {
      say(`${at}: '${slot.split('|')[0]}' is bound whole in a row and also split; bind a split line's remainder in the across row`);
    }
  }
  for (const binding of Array.isArray(data.leftOff?.lines) ? data.leftOff.lines : []) {
    if (lines.has(binding?.line) && !acrossOwn.has(binding.line)) {
      say(`leftOff names '${binding.line}', which the across row does not bind with own true; leftOff drops only what that rule refused`);
    }
  }

  // alsoSee: a pointer to a group another habit holds.
  data.rows.forEach((row, index) => {
    for (const line of Array.isArray(row?.alsoSee) ? row.alsoSee : []) {
      const held = lineRows.get(line) ?? [];
      if (!lines.has(line)) say(`rows[${index}].alsoSee names '${line}', which is not a question, track or rest line`);
      else if (held.length === 0) say(`rows[${index}].alsoSee names '${line}', which no habit row binds`);
      else if (held.includes(row.headingAnchor)) say(`rows[${index}].alsoSee names '${line}', which this row binds itself`);
    }
  });

  // Completeness: run the placement.
  const placement = placementContext(model);
  const {pieces, taken} = place(data, placement, termMatches(data, context));
  const missing = model.security.rowIds.filter((id) => !taken.has(id));
  if (missing.length > 0) {
    const where = new Map();
    for (const id of missing) {
      const row = placement.rowById.get(id);
      const line = row.question ? `${row.shelf}/${row.question}` : `${row.shelf}/track:${row.track}`;
      where.set(line, (where.get(line) ?? 0) + 1);
    }
    say(
      `${missing.length} security-placed entr${missing.length === 1 ? 'y sits' : 'ies sit'} in no cell and is not left off by a rule: ` +
        [...where.entries()].sort((a, b) => byCodeUnit(a[0], b[0])).map(([line, count]) => `${line} (${count})`).join(', ') +
        ' — bind the line in a row, or its remainder in the across row',
    );
  }
  for (const piece of pieces) {
    if (piece.binding.carve || piece.pool.length > 0 || !lines.has(piece.binding.line)) continue;
    const at = whereOf(piece);
    if (piece.part === 'leftOff') say(`${at}: '${piece.binding.line}' leaves nothing off; remove it`);
    else if (piece.part === 'row' || !carved.has(`${piece.binding.line}|${piece.binding.scope ?? 'placed'}`)) {
      say(`${at}: '${piece.binding.line}' (${piece.binding.scope ?? 'placed'}) binds no entries`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// derive

/**
 * The resolved board, kept at model.sections.securityRows: every row with its
 * heading, glossary terms, rungs, pointers and pieces, the across row, what is
 * left off, where the defences for the tools you work in are filed, and where
 * each placed entry went (placement: {rowId: pieceKey}) for the view's tests.
 */
function deriveSecurityRows(data, context) {
  const {model} = context;
  const placement = placementContext(model);
  const matched = termMatches(data, context);
  const {pieces} = place(data, placement, matched);
  const h2 = new Map((model.docHeadings[data.chapter] ?? []).filter((heading) => heading.depth === 2).map((heading) => [heading.id, heading]));
  const glossary = new Map(model.glossary.map((term) => [term.anchor, term]));
  const rungs = parseRungs(context.docSource(data.route.page), data.route.heading);
  const pieceKey = (piece) =>
    piece.part === 'row'
      ? `${data.rows[piece.rowIndex].headingAnchor}:${piece.column}:${piece.index}`
      : piece.part === 'across'
        ? `${ACROSS_ID}:${piece.column}:${piece.index}`
        : `left-off:${piece.index}`;
  const resolved = pieces.map((piece) => ({
    key: pieceKey(piece),
    part: piece.part,
    row: piece.part === 'row' ? data.rows[piece.rowIndex].headingAnchor : piece.part === 'across' ? ACROSS_ID : null,
    column: piece.column,
    line: piece.binding.line,
    scope: piece.binding.scope ?? 'placed',
    tracks: piece.binding.tracks ? [...piece.binding.tracks] : null,
    carved: Boolean(piece.binding.carve),
    own: Boolean(piece.binding.own),
    rowIds: piece.pool,
  }));
  const placementOf = {};
  for (const piece of resolved) for (const id of piece.rowIds) placementOf[id] = piece.key;
  const cellsOf = (rowId) =>
    Object.fromEntries(COLUMNS.map((column) => [column, resolved.filter((piece) => piece.row === rowId && piece.column === column)]));
  // Which habit row (and column, and piece) holds a line first: where a
  // pointer lands.
  const home = new Map();
  for (const piece of resolved) if (piece.part === 'row' && !home.has(piece.line)) home.set(piece.line, {row: piece.row, column: piece.column, key: piece.key});
  return {
    chapter: {
      href: data.chapter,
      title: frontMatterTitle(context.docSource(data.chapter)),
    },
    route: {
      page: data.route.page,
      href: `${data.route.page}#${data.route.heading}`,
      title: frontMatterTitle(context.docSource(data.route.page)),
      rungCount: rungs.length,
    },
    filed: {
      pillar: data.filed.pillar,
      group: data.filed.group,
      lines: data.filed.lines.map((line) => ({line, row: home.get(line)?.row ?? ACROSS_ID, key: home.get(line)?.key ?? null})),
    },
    rows: data.rows.map((row, rowIndex) => ({
      id: row.headingAnchor,
      heading: h2.get(row.headingAnchor).text,
      href: `${data.chapter}#${row.headingAnchor}`,
      glossary: (row.glossary ?? []).map((anchor) => ({anchor, heading: glossary.get(anchor).heading})),
      rungs: (row.rungs ?? []).map((quote) => findRung(rungs, quote).rung),
      alsoSee: (row.alsoSee ?? []).map((line) => ({line, ...home.get(line)})),
      term: row.term ? {key: row.term.key, verified: row.term.verified === true, verifiedOn: row.term.verifiedOn ?? null} : null,
      termMatches: matched[rowIndex].size,
      cells: cellsOf(row.headingAnchor),
    })),
    across: {id: ACROSS_ID, cells: cellsOf(ACROSS_ID)},
    leftOff: resolved.filter((piece) => piece.part === 'leftOff'),
    placement: placementOf,
  };
}

// ---------------------------------------------------------------------------
// project

/**
 * A row as the page names it: enough to link it, plus, for an opportunity,
 * its window — 'standing' (open with no date that ends it:
 * model.opportunities.standingLifecycles), 'dated' (ends on its date, which
 * only the reader's clock can judge: DeadlineNote) or 'other' (a cohort, a
 * status to check) — and whether its card holds an access record, so the
 * page says "check eligibility" and never that it is open to the reader.
 */
function stubOf(row, windows) {
  // Its cost as recorded, on every named row: the board named about 200
  // tools, labs and programs with none (explore judge D4) while it invites
  // beginners in ("New to this?"), and every guide prints one.
  const stub = {id: row.id, name: row.name, href: row.href, cost: row.cost ?? null};
  if (row.pillar === 'opportunities') {
    stub.lifecycle = row.lifecycle;
    if (row.lifecycleDate) stub.lifecycleDate = row.lifecycleDate;
    stub.window = windows.standing.has(row.lifecycle) ? 'standing' : windows.dated.has(row.lifecycle) ? 'dated' : 'other';
    if (row.accessKind !== 'none') stub.access = true;
  }
  return stub;
}

/** What a line is called, as the page labels it: its question, its track (the
 * page labels it from TRACK_LABELS) or its rest label. */
function lineWords(kind, line) {
  if (kind === 'question') return {question: line.question};
  if (kind === 'track') return {track: line.track};
  return {label: line.label};
}

/** One group of a cell, as the page renders it: the link to the group's
 * heading with that heading's own count, then the group's entries for this
 * habit — the first three when the cell holds the whole group (the link opens
 * the rest), every one when it holds a share (three, then the rest behind a
 * disclosure: nowhere else lists that share) — each only if a page may name
 * it at build (nameableAtBuild; see NAMES AT BUILD above). */
function projectPiece(piece, {lines, rowById, windows, model, anchors}) {
  const {kind, line} = lines.get(piece.line);
  const handoff = questionHandoff(line);
  // A share: one habit's part of the group, some of its tracks, the entries
  // an own rule kept, the topic extras, or the live rows of a group that also
  // lists retired ones.
  const share = piece.carved || Boolean(piece.tracks) || piece.own || piece.scope === 'topic' || piece.rowIds.length !== handoff.count;
  // A window that closes within two weeks of the build, or has no day, is
  // never named (nameableAtBuild): it stays in the count and on the group's
  // page, and a share says how many it leaves there.
  const ids = piece.rowIds.filter((id) => nameableAtBuild(model, rowById.get(id)));
  const named = ids.slice(0, NAMED_PER_PIECE).map((id) => stubOf(rowById.get(id), windows));
  const more = share ? ids.slice(NAMED_PER_PIECE).map((id) => stubOf(rowById.get(id), windows)) : [];
  return {
    key: piece.key,
    // This group's address on the board, when a pointer on the page lands
    // on it (pointerAnchor), else null.
    anchor: anchors.get(piece.key) ?? null,
    line: piece.line,
    ...lineWords(kind, line),
    scope: piece.scope,
    share,
    count: piece.rowIds.length,
    entries: named,
    more,
    moreCount: more.length,
    // A share's entries not named at this build (closing before namedFrom,
    // passed, or with no day): the page says how many, and that the group's
    // page lists them. 0 for a whole group, whose link opens the rest anyway.
    heldBack: share ? piece.rowIds.length - ids.length : 0,
    // The heading's own link and count (questionHandoff): a question's or a
    // rest line's group, or a track line's own group where its shelf page
    // renders one — else its shelf's heading, under which the track's own
    // heading prints this count, so the track travels with the link.
    handoff: {href: handoff.href, count: handoff.count, ...(kind === 'track' ? {track: line.track} : {})},
  };
}

/**
 * A group's address on this page, for the one piece a pointer ("Also see",
 * or the sentence on where defences are filed) lands on: the habit row's
 * address, then the line as the shelf page's own #shelf-group-<shelf>-<group>
 * reads it. It sits on the group, inside the row's content, so a browser
 * that opens a closed <details> around the fragment it scrolls to (the HTML
 * ancestor-details reveal: Chromium, with or without JavaScript) shows the
 * group; the page's own effect opens it everywhere else.
 */
function pointerAnchor(rowId, line) {
  return `${rowId}--${String(line).replace('/track:', '/').replace('/', '-')}`;
}

/** A cell's groups in the board's order: the groups the Hub places on its
 * security shelves and tracks first, then the extras from other shelves whose
 * own area is security (scope 'topic'), each part in binding order — the
 * same rule for every column, so a grant or study from elsewhere never leads
 * a cell the security shelves also fill. */
function placedFirst(pieces) {
  return [...pieces.filter((piece) => piece.scope !== 'topic'), ...pieces.filter((piece) => piece.scope === 'topic')];
}

/** A row's cells: each column's groups, the first ones open and the rest
 * behind a disclosure, and how many entries the column holds for the habit —
 * the numbers a phone reader sees on the row before opening it — and which
 * columns hold nothing for it (a phone says so once, for the row). */
function projectCells(cells, context) {
  const out = {};
  const counts = {};
  for (const column of COLUMNS) {
    const pieces = placedFirst(cells[column].filter((piece) => piece.rowIds.length > 0)).map((piece) => projectPiece(piece, context));
    const hidden = pieces.slice(OPEN_PIECES_PER_CELL);
    out[column] = {shown: pieces.slice(0, OPEN_PIECES_PER_CELL), hidden, hiddenCount: hidden.length};
    counts[column] = pieces.reduce((sum, piece) => sum + piece.count, 0);
  }
  return {cells: out, columnCounts: counts, emptyColumns: COLUMNS.filter((column) => out[column].shown.length === 0)};
}

/**
 * The route module for /explore/security.
 *
 * @param section      model.sections.securityRows (deriveSecurityRows)
 * @param model        the explore model
 * (the plugin adds exploreLinks to the module itself)
 */
function projectSecurity(section, model) {
  if (!section) throw new Error('explore-security: model.sections.securityRows is missing (its check failed or the section file is absent)');
  const topic = model.security.topic;
  // Every piece a pointer lands on, and its address (pointerAnchor). A line
  // no habit row holds is pointed at by the across row's heading instead.
  const anchors = new Map();
  const pointed = [
    ...section.filed.lines,
    ...section.rows.flatMap((row) => row.alsoSee.filter((pointer) => pointer.key)),
  ];
  for (const {line, row, key} of pointed) if (key) anchors.set(key, pointerAnchor(row, line));
  const targetOf = ({line, row, key}) => `#${key ? anchors.get(key) : row}`;
  const context = {
    model,
    anchors,
    lines: lineIndex(model),
    rowById: new Map(model.rows.map((row) => [row.id, row])),
    windows: {
      standing: new Set(model.opportunities.standingLifecycles),
      dated: new Set(model.opportunities.datedLifecycles),
    },
  };
  const headingOf = new Map(section.rows.map((row) => [row.id, row.heading]));
  const leftOff = section.leftOff.flatMap((piece) => piece.rowIds).map((id) => {
    const row = context.rowById.get(id);
    return {id: row.id, name: row.name, href: row.href, track: row.track};
  });
  const people = model.topics[topic].people;
  return {
    topic,
    totals: {
      // ONE COUNT BASIS: the catalogue's security-placed entries (retired
      // ones included, as the shelf pages list them), the retired ones among
      // them (on their shelf pages only), and the ones an own rule left off.
      placed: model.security.count,
      retired: model.security.count - model.security.live,
      leftOff: leftOff.length,
      // The area's own total: what /landscape?topic= shows (424).
      landscape: (({href, count}) => ({href, count}))(landscapeHandoff(model, topic)),
    },
    // The first day a named window may end on (asOf + NAMED_DATED_MIN_DAYS):
    // what the page says a held-back entry closes before.
    namedFrom: model.opportunities.nameableFrom,
    chapter: section.chapter,
    route: {href: section.route.href, title: section.route.title, rungCount: section.route.rungCount},
    // A pointer's target is the group it names, inside its row (targetOf).
    filed: section.filed.lines.map((pointer) => {
      const {kind, line: found} = context.lines.get(pointer.line);
      return {line: pointer.line, ...lineWords(kind, found), row: pointer.row, target: targetOf(pointer)};
    }),
    rows: section.rows.map((row) => ({
      id: row.id,
      heading: row.heading,
      href: row.href,
      glossary: row.glossary,
      rungs: row.rungs,
      alsoSee: row.alsoSee.map((pointer) => {
        const {kind, line: found} = context.lines.get(pointer.line);
        return {line: pointer.line, ...lineWords(kind, found), column: pointer.column, row: pointer.row, target: targetOf(pointer), heading: headingOf.get(pointer.row)};
      }),
      ...projectCells(row.cells, context),
    })),
    across: {id: section.across.id, ...projectCells(section.across.cells, context)},
    leftOff,
    people: {
      // With the face /people draws and the one place to follow them (2026-10-17:
      // the board named people as plain text).
      picks: people.picks.map(({id, name, href, tier, reason, avatar, platform}) => ({id, name, href, tier, reason, avatar, platform})),
      all: (({href, count}) => ({href, count}))(peopleHandoff(model, topic)),
    },
  };
}

module.exports = {
  COLUMNS,
  SCOPES,
  NAMED_PER_PIECE,
  OPEN_PIECES_PER_CELL,
  ACROSS_ID,
  parseRungs,
  findRung,
  frontMatterTitle,
  pointerAnchor,
  placedFirst,
  securityRowsProblems,
  deriveSecurityRows,
  projectSecurity,
};
