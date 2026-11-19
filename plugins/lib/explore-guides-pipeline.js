// AREA GUIDES — the pipeline strip: "How these parts fit together".
//
// An area whose system the Hub's own route already lays out as a line of
// stages shows that line inside its guide's Parts step, with the map groups
// that fill each stage. Today one area has one: RAG & retrieval, whose route
// (docs/learn/retrieval-and-grounded-generation) opens with
//
//   source → permission → version → extract → chunk → index → retrieve →
//   generate → cite → review
//
// The strip is generic by registry: data/explore/sections/pipelines.json
// lists figures, each for one area (`topic`), and a guide shows the figure of
// its own area when there is one. No order is invented here. A figure's stage
// names must equal the tokens of the one ```text line of arrows on its doc,
// so an edit to that page fails the build until the section follows it.
//
// (Moved here on 2026-09-29 from the /explore/how-it-fits view, which the
// 20-route decision removed. Its second figure, the coding-agent session, was
// dropped with it: it bound a chapter's headings, not the stages of a
// mechanism.)
//
// Each stage binds zero or more PARTS: a reader question on a shelf
// ('<shelf>/<group key>'), a fallback track line ('<shelf>/<track>', for the
// shelves that have no questions) or a docs page that is a map of its own (a
// chooser for models). A stage with no part is a decision or a practice, not
// a product, and says so in one authored line (`note`, drawn from the doc's
// own wording) — the lesson, not a gap. A note may also say what a stage's
// parts do not: the vector stores that answer a query are filed under index,
// so retrieve says so rather than let its one web-search group pass for the
// mechanism. Parts are shown in the order listed (the route's own advice:
// start with the database you have), never by size.
//
// Counts are the model's: beside each part's link the number that link's
// heading prints (groupRow / questionHandoff: catalogueCount). The groups of
// the area that no stage binds are listed after the strip (`unplaced`), so
// the strip never passes for the whole area.
//
// A stage may bind a group that is not the area's own part: one whose home is
// another area (the web-search group is mainly AI agents'), or one no single
// area is the main subject of (the landing's "shared by several areas"). Each
// says so beside its link, and `tally` counts them for the strip's caption —
// "11 groups on its stages: 6 of its own 7 parts, 3 mainly about other areas,
// 2 shared by several" — so a reader counting the area's parts gets one
// answer (judged 2026-09-29: 7 in the heading, 12 in the figure, 23 with the
// shared list). The guide leaves every bound group out of its "more parts"
// list (`boundIds`), so no group is listed twice.
//
// Pure, like lib/explore-model.js: no disk, no clock, no localeCompare.

'use strict';

const {groupRow} = require('./explore-model.js');
const {plainLanguageProblems} = require('./explore-words.js');

const SECTION = 'pipelines';
const FIGURE_KEYS = ['key', 'topic', 'title', 'doc', 'docNoun', 'stages'];
const STAGE_KEYS = ['stage', 'section', 'parts', 'note'];
const PART_KEYS = ['question', 'trackLine', 'page'];
/** An authored stage note is one short line. */
const NOTE_MAX = 140;
/** Example names beside each group in the strip. */
const EXAMPLES = 2;

const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);
const own = (object) => Object.keys(object).filter((key) => !key.startsWith('_'));

function stripFrontMatter(source) {
  return String(source).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** A page's front-matter title (quotes removed), or null. */
function frontMatterTitle(source) {
  const block = String(source ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) return null;
  const line = block[1].match(/^title:\s*(.+?)\s*$/m);
  if (!line) return null;
  const raw = line[1];
  const quoted = raw.match(/^(["'])(.*)\1$/);
  return quoted ? quoted[2] : raw;
}

/**
 * Every ```text fence in a page whose body is ONE non-empty line joined by
 * '→', as its tokens: 'source → permission → review' → ['source',
 * 'permission', 'review']. A fence of several lines (a form to fill in) is
 * not a line of stages and is skipped.
 */
function textLines(source) {
  const lines = stripFrontMatter(source).split(/\r?\n/);
  const found = [];
  let fence = null;
  for (const line of lines) {
    const opener = line.match(/^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/);
    if (!fence && opener) {
      fence = {marker: opener[1][0], info: opener[2], body: []};
      continue;
    }
    if (fence && /^\s*(`{3,}|~{3,})\s*$/.test(line) && line.trim()[0] === fence.marker) {
      const body = fence.body.filter((text) => text.trim() !== '');
      if (fence.info === 'text' && body.length === 1 && body[0].includes('→')) {
        found.push(body[0].split('→').map((token) => token.trim()));
      }
      fence = null;
      continue;
    }
    if (fence) fence.body.push(line);
  }
  return found;
}

/** A stage token as a heading says it: 'retrieve' → 'Retrieve'. The page's
 * own token stays the stage's key; only the display is capitalised, in the
 * markup, so a screen reader hears a heading and not a lower-case word. */
function stageTitle(token) {
  const text = String(token);
  return text.length === 0 ? text : `${text[0].toUpperCase()}${text.slice(1)}`;
}

/** The docs pages a pipelines section reads: each figure's page and every
 * page part (the guides view's docPages; called with undefined when the file
 * is missing). */
function pipelineDocPages(data) {
  const pages = new Set();
  for (const figure of Array.isArray(data?.figures) ? data.figures : []) {
    if (typeof figure?.doc === 'string') pages.add(figure.doc);
    for (const stage of Array.isArray(figure?.stages) ? figure.stages : []) {
      for (const part of Array.isArray(stage?.parts) ? stage.parts : []) {
        if (typeof part?.page === 'string') pages.add(part.page);
      }
    }
  }
  return [...pages];
}

/**
 * Every problem with data/explore/sections/pipelines.json against the live
 * data and the docs text; [] when none.
 */
function pipelinesProblems(data, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  const {model, known} = context;
  if (!notes(data)) return ['the section must be an object: {figures: [...]}'];
  for (const key of own(data)) if (key !== 'figures') say(`unknown key '${key}' (it reads only figures)`);
  if (!Array.isArray(data.figures) || data.figures.length === 0) return [...problems, 'figures must be a non-empty list'];
  const questionById = new Map(model.questions.map((q) => [q.id, q]));
  const trackLineById = new Map(model.trackLines.map((line) => [line.id, line]));
  const seenFigures = new Set();
  const seenTopics = new Set();
  for (const figure of data.figures) {
    const name = JSON.stringify(figure?.key);
    if (!notes(figure) || typeof figure.key !== 'string' || !/^[a-z][a-z0-9-]*$/.test(figure.key)) {
      say(`figure ${name} needs a lower-case key`);
      continue;
    }
    if (seenFigures.has(figure.key)) say(`figure ${name} is listed twice`);
    seenFigures.add(figure.key);
    for (const key of own(figure)) if (!FIGURE_KEYS.includes(key)) say(`figure ${name}: unknown key '${key}'`);
    if (typeof figure.title !== 'string' || !figure.title.trim()) say(`figure ${name} needs a title`);
    if (typeof figure.docNoun !== 'string' || !figure.docNoun.trim()) say(`figure ${name} needs docNoun, what the guide calls its source ('route')`);
    if (!known.topics.has(figure.topic)) say(`figure ${name}: topic '${figure.topic}' is not a TOPIC_LABELS key (the area whose guide shows it)`);
    else if (seenTopics.has(figure.topic)) say(`figure ${name}: '${figure.topic}' already has a figure (a guide shows one)`);
    seenTopics.add(figure.topic);
    if (!known.docPages.has(figure.doc)) {
      say(`figure ${name}: doc '${figure.doc}' is not a docs page`);
      continue;
    }
    const source = context.docSource(figure.doc);
    if (source === null) {
      say(`figure ${name}: the source of ${figure.doc} was not read (list it in the view's docPages)`);
      continue;
    }
    const stages = Array.isArray(figure.stages) ? figure.stages : [];
    if (stages.length === 0) say(`figure ${name}: stages must be a non-empty list`);
    const found = textLines(source);
    const headingIds = context.headingIds(figure.doc) ?? new Set();
    if (found.length !== 1) {
      say(`figure ${name}: ${figure.doc} has ${found.length} one-line \`\`\`text fences joined by '→' (the figure reads exactly one)`);
    } else {
      const authored = stages.map((stage) => stage?.stage);
      if (JSON.stringify(authored) !== JSON.stringify(found[0])) {
        say(`figure ${name}: stage names [${authored.join(', ')}] differ from the line on ${figure.doc}: [${found[0].join(' → ')}]`);
      }
    }
    const seenParts = new Set();
    for (const [index, stage] of stages.entries()) {
      const where = `figure ${name} stage ${index + 1}`;
      if (!notes(stage)) {
        say(`${where} must be an object`);
        continue;
      }
      for (const key of own(stage)) if (!STAGE_KEYS.includes(key)) say(`${where}: unknown key '${key}'`);
      if (stage.section !== null && !headingIds.has(stage.section)) {
        say(`${where} '${stage.stage}': section '${stage.section}' is not a heading id on ${figure.doc} (null links the page's opening)`);
      }
      if (stage.note !== undefined) {
        if (typeof stage.note !== 'string' || !stage.note.trim()) say(`${where}: note must be a line of text`);
        else {
          if (stage.note.length > NOTE_MAX) say(`${where}: note is ${stage.note.length} characters; at most ${NOTE_MAX}`);
          for (const problem of plainLanguageProblems(stage.note)) say(`${where}: note says '${problem.match}' — ${problem.instead}`);
        }
      }
      const parts = stage.parts === undefined ? [] : stage.parts;
      if (!Array.isArray(parts)) say(`${where}: parts must be a list`);
      else if (parts.length === 0 && stage.note === undefined) say(`${where}: a stage with no parts is a decision or practice, and says what it is in a note`);
      for (const part of Array.isArray(parts) ? parts : []) {
        const keys = notes(part) ? own(part) : [];
        if (keys.length !== 1 || !PART_KEYS.includes(keys[0])) {
          say(`${where}: a part is exactly one of {question}, {trackLine} or {page}, got ${JSON.stringify(part)}`);
          continue;
        }
        const ref = `${keys[0]}:${part[keys[0]]}`;
        if (seenParts.has(ref)) say(`${where}: ${ref} is bound twice in this figure`);
        seenParts.add(ref);
        if (part.question !== undefined) {
          const q = questionById.get(part.question);
          if (!q) say(`${where}: question '${part.question}' is not a '<shelf>/<group>' reader question`);
          else if (q.count < 1 || !q.anchor) say(`${where}: question '${part.question}' has no live entries to show`);
        } else if (part.trackLine !== undefined) {
          const [shelf, track] = String(part.trackLine).split('/');
          const line = trackLineById.get(`${shelf}/track:${track}`);
          if (!line) say(`${where}: trackLine '${part.trackLine}' is not a '<shelf>/<track>' fallback line (a shelf with questions binds a question)`);
          else if (line.count < 1 || !line.anchor) say(`${where}: trackLine '${part.trackLine}' has no live entries to show`);
        } else if (!known.docPages.has(part.page)) {
          say(`${where}: page '${part.page}' is not a docs page`);
        } else if (!frontMatterTitle(context.docSource(part.page))) {
          say(`${where}: page '${part.page}' has no front-matter title to label it with (list it in docPages)`);
        }
      }
    }
  }
  return problems;
}

/**
 * The checked section, resolved: each figure with its page's title and each
 * stage's name, link, note and parts as model ids, keyed by the area whose
 * guide shows it. What projectPipeline reads (model.sections.pipelines).
 */
function derivePipelines(data, context) {
  const byTopic = {};
  for (const figure of data.figures) {
    const source = context.docSource(figure.doc);
    byTopic[figure.topic] = {
      key: figure.key,
      title: figure.title,
      doc: figure.doc,
      docTitle: frontMatterTitle(source),
      docNoun: figure.docNoun,
      stages: figure.stages.map((stage) => ({
        token: stage.stage,
        section: stage.section,
        href: stage.section ? `${figure.doc}#${stage.section}` : figure.doc,
        note: stage.note ?? null,
        parts: (stage.parts ?? []).map((part) => {
          if (part.question !== undefined) return {kind: 'question', id: part.question};
          if (part.trackLine !== undefined) {
            const [shelf, track] = part.trackLine.split('/');
            return {kind: 'track', id: `${shelf}/track:${track}`};
          }
          return {kind: 'page', href: part.page, title: frontMatterTitle(context.docSource(part.page))};
        }),
      })),
    };
  }
  return {byTopic};
}

/**
 * The strip one guide ships, or null when its area has none: each stage with
 * its position, display name, link, note and parts — a map group as groupRow
 * gives it (the link to its heading with that heading's count, and two
 * example names), with the area it mainly belongs to when that is another
 * (`home`), or `shared: true` when no single area is its main subject — the
 * area's own part groups no stage binds (`unplaced`), every group id a stage
 * binds (`boundIds`), and the `tally` the strip's caption says:
 * {groups, own, ownTotal, others, otherAreas, shared}.
 *
 * @param model     the /explore model
 * @param topic     the guide's area
 * @param pipelines model.sections.pipelines (derivePipelines)
 * @param partRows  the area's own part groups, as its Parts step lists them
 *                  (areaGroupRows(model, topic, 'parts')): the ones no stage
 *                  binds are `unplaced`, so the strip and the step agree
 */
function projectPipeline(model, topic, pipelines, partRows) {
  const figure = pipelines?.byTopic?.[topic];
  if (!figure) return null;
  const lineById = new Map([...model.questions, ...model.trackLines].map((line) => [line.id, line]));
  const bound = new Set();
  const tally = {groups: 0, own: 0, ownTotal: partRows.length, others: 0, otherAreas: [], shared: 0};
  const stages = figure.stages.map((stage, index) => {
    const parts = stage.parts.map((part) => {
      if (part.kind === 'page') return {kind: 'page', href: part.href, title: part.title};
      const line = lineById.get(part.id);
      bound.add(line.id);
      tally.groups += 1;
      if (line.home === topic) tally.own += 1;
      else if (line.home === null) tally.shared += 1;
      else {
        tally.others += 1;
        if (!tally.otherAreas.includes(line.home)) tally.otherAreas.push(line.home);
      }
      const {population, pillar, ...row} = groupRow(model, line, {examples: EXAMPLES});
      const out = {kind: part.kind, ...row, home: line.home === topic ? null : line.home};
      if (line.home === null) out.shared = true;
      return out;
    });
    return {
      position: index + 1,
      token: stage.token,
      name: stageTitle(stage.token),
      href: stage.href,
      note: stage.note,
      state: parts.some((part) => part.kind !== 'page') ? 'parts' : parts.length > 0 ? 'page' : 'practice',
      parts,
    };
  });
  const unplaced = partRows.filter((row) => !bound.has(row.id)).map(({population, pillar, inArea, ...row}) => ({...row, examples: row.examples.slice(0, EXAMPLES)}));
  return {
    key: figure.key,
    title: figure.title,
    doc: figure.doc,
    docTitle: figure.docTitle,
    docNoun: figure.docNoun,
    stages,
    unplaced,
    boundIds: [...bound],
    // otherAreas in TOPIC_LABELS order, as every list of areas is.
    tally: {...tally, otherAreas: model.topicKeys.filter((key) => tally.otherAreas.includes(key))},
  };
}

module.exports = {
  SECTION,
  NOTE_MAX,
  frontMatterTitle,
  textLines,
  stageTitle,
  pipelineDocPages,
  pipelinesProblems,
  derivePipelines,
  projectPipeline,
};
