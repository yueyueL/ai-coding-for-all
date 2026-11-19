// The one set of options the /explore discovery graph is projected with.
// The /explore route (plugins/explore-views/outline.js) and its on-demand
// details (plugins/explore-details.js) both call projectDiscovery with these,
// so the index a reader downloads and the details it opens are the same graph.
'use strict';

const {projectDiscovery, withCardFacts} = require('./explore-discovery');
const {connectDiscovery} = require('./explore-connections');
const {firstSentence} = require('./explore-model');
const {versionChurnOnly} = require('./row-state');

function discoveryOptions(input, exploreLinks = {}) {
  return {
    landscape: input.landscape,
    docPageLinks: input.docPageLinks,
    docSource: (href) => input.docSources?.[href] ?? null,
    people: input.people,
    wordConfig: input.wordConfig,
    entities: input.entities,
    exploreLinks,
    labels: {topics: input.vocab?.topicLabels, tracks: input.vocab?.trackLabels},
    // /explore lists every guided tool and chat assistant (the tool guides'
    // own projection keeps its sample).
    completeTools: true,
    docIndexPages: input.docIndexPages ?? [],
  };
}

/**
 * The discovery graph, once per model, for the /explore route's index
 * (plugins/explore-views/outline.js), so a view that asks twice does not
 * project it twice. Each node's panel ships from plugins/explore-details.js,
 * and the homepage's start words from plugins/explore-pages.js, both
 * projected with the same options (projectDiscoveryWithDetails).
 */
const discoveryMemo = new WeakMap();
function discoveryOf(model, input, exploreLinks = {}) {
  if (!discoveryMemo.has(model)) discoveryMemo.set(model, projectDiscovery(model, discoveryOptions(input, exploreLinks)));
  return discoveryMemo.get(model);
}

/** The kinds the homepage draws, each in the cloud's shape and colour
 * (src/pages/index.module.css `.word[data-word-kind]`). */
const START_WORD_KINDS = ['tool', 'idea', 'goal', 'organization'];
/** The size a word with no prominence is drawn at: the cloud's own fallback
 * (ExploreDiscovery's `data-weight`), so the homepage's four sizes are the
 * cloud's. tests/e2e/site-frame.spec.ts compares the two rendered clouds. */
const wordWeight = (node) => node.wordWeight ?? (node.kind === 'topic' ? 3 : 2);

/**
 * The homepage's "Start with a word you know" (src/pages/index.tsx): every
 * word the cloud opens with (the word file's `featured`), in the cloud's
 * order, each with the node it opens, the kind and weight the cloud draws it
 * with, and what it is in one sentence — the first sentence of the card that
 * word opens (`details[id].what`, plugins/lib/explore-connections.js), which
 * is never a placeholder, so an organization or a shelf has one too. So the
 * word file is the one place these are chosen: a word added to `featured`
 * joins the homepage, one taken out leaves it.
 *
 * Until 2026-11-11 this was the ten words of prominence 4 and 5 only; the
 * homepage's hero now draws the whole opening cloud.
 *
 * A start word must be of a kind the homepage has a shape for, and there must
 * be words.
 * @returns {{label: string, node: string, kind: 'tool' | 'idea' | 'goal' | 'organization', weight: number, what: string}[]}
 */
function homeStartWords(discovery, details = {}) {
  const words = (discovery.featured ?? [])
    .map((id) => discovery.nodes[id])
    .filter(Boolean)
    .map((node) => ({
      label: node.label,
      node: node.id,
      kind: node.wordKind,
      weight: wordWeight(node),
      what: firstSentence(details[node.id]?.what ?? ''),
    }));
  for (const word of words) {
    if (!START_WORD_KINDS.includes(word.kind)) {
      throw new Error(
        `explore-words: ${word.label} (${word.node}) is a featured word, so it is a homepage start word, ` +
          `but it is drawn as ${JSON.stringify(word.kind)} and the homepage draws only ${START_WORD_KINDS.join(', ')}: give it one of those kinds in design/explore/explore-words.yml, or add the shape to src/pages/index.module.css and START_WORD_KINDS`,
      );
    }
  }
  if (words.length === 0) {
    throw new Error('explore-words: no featured word, so the homepage would have no start words');
  }
  return words;
}

/** What the route ships for each node: enough to draw words and search.
 * `title` is an item's own name where a cloud word renames it, for lists. */
const INDEX_FIELDS = ['id', 'label', 'title', 'kind', 'wordKind', 'wordWeight', 'description', 'href', 'logo', 'cost', 'level', 'format', 'languageCodes', 'aliases'];
// Placeholders the projection writes for groupings. The index leaves them
// out (a panel's details carry the real meaning): real sentences for all 377
// groupings would cost 14 KiB gzip here, the placeholders say nothing, and
// search should not match them.
const PLACEHOLDER = /^(Products and resources grouped under .+ in the Hub|Explore .+ by purpose, then open an entry or follow a related idea|Read .+ on the Hub|Explore .+ (for this purpose|across related shelves))\.$/;
// Statuses a reader should see before opening an item (open and cohort need none).
const WARN_LIFECYCLES = new Set(['closing', 'check', 'deadline', 'retired']);

/**
 * On a TOOL a `check` whose note only says its versions move quickly is
 * version churn on a healthy product (row-state.js versionChurnOnly, the
 * function the Landscape uses), and the index does not mark it "Check dates".
 */
function discoveryIndex(discovery, {buckets, landscape = null}) {
  const lifecycleOf = new Map();
  for (const category of landscape?.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) {
        if (WARN_LIFECYCLES.has(item.lifecycle) && !versionChurnOnly(item, category.key)) lifecycleOf.set(`entry:${item.id}`, item.lifecycle);
      }
    }
  }
  const inCloud = new Set([...(discovery.featured ?? []), ...Object.values(discovery.starters ?? {}).flat(), ...(discovery.more ?? [])]);
  const nodes = {};
  for (const [id, node] of Object.entries(discovery.nodes)) {
    const slim = {};
    for (const field of INDEX_FIELDS) {
      const value = node[field];
      if (value === undefined || value === null || (Array.isArray(value) && !value.length)) continue;
      slim[field] = value;
    }
    if (slim.title === slim.label) delete slim.title;
    // Empty, not absent: every node has a description string.
    if (PLACEHOLDER.test(slim.description ?? '')) slim.description = '';
    // Search finds an item by its reviewed maker's name ("anthropic" finds Claude).
    const makers = uniqStrings((node.card?.organizations ?? []).map((org) => discovery.nodes[org]?.label));
    if (makers.length && id.startsWith('entry:')) slim.makers = makers;
    if (inCloud.has(id)) slim.inCloud = true;
    // A cloud word's neighbours in the cloud (2026-11-11): the words the word
    // file relates to it (the browser reads them both ways round). Pointing
    // at a word keeps these bright and quiets the rest.
    if (inCloud.has(id)) {
      const near = uniqStrings(node.card?.curated ?? []).filter((other) => other !== id && inCloud.has(other));
      if (near.length) slim.near = near;
    }
    if (lifecycleOf.has(id)) slim.lifecycle = lifecycleOf.get(id);
    nodes[id] = slim;
  }
  return {version: discovery.version ?? 2, featured: discovery.featured, starters: discovery.starters, more: discovery.more, organizations: discovery.organizations, buckets, nodes};
}

/** Each shelf route's one-line hint, from the shelf files' `intents` blocks. */
function readRouteHints(siteDir) {
  const fs = require('node:fs');
  const path = require('node:path');
  const hints = {};
  const base = path.join(siteDir, 'data', 'landscape-source');
  for (const pillar of fs.readdirSync(base, {withFileTypes: true}).filter((entry) => entry.isDirectory())) {
    for (const file of fs.readdirSync(path.join(base, pillar.name)).filter((name) => name.endsWith('.json')).sort()) {
      const shelf = JSON.parse(fs.readFileSync(path.join(base, pillar.name, file), 'utf8'));
      for (const group of shelf.intents?.groups ?? []) if (group.hint) hints[`${shelf.key}/${group.key}`] = group.hint;
    }
  }
  return hints;
}

const uniqStrings = (values) => [...new Set(values.filter((value) => typeof value === 'string' && value))];

function projectDiscoveryWithDetails(model, input, exploreLinks = {}, {siteDir = process.cwd()} = {}) {
  const options = discoveryOptions(input, exploreLinks);
  const discovery = projectDiscovery(model, options);
  const {details} = connectDiscovery(discovery, {
    model, landscape: input.landscape, entities: input.entities, people: input.people,
    docPageLinks: input.docPageLinks, docSource: (href) => input.docSources?.[href] ?? '', wordConfig: input.wordConfig,
    routeHints: readRouteHints(siteDir), docIndexPages: input.docIndexPages ?? [],
  });
  // connectDiscovery copies only the fields it names; who can apply and an
  // Featured row ride on the nodes and reach the word's card through here.
  return {discovery, details: withCardFacts(discovery, details)};
}

module.exports = {discoveryOptions, discoveryOf, discoveryIndex, homeStartWords, START_WORD_KINDS, projectDiscoveryWithDetails, readRouteHints, INDEX_FIELDS};
