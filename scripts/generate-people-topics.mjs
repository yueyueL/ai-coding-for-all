// Two tiny derived files that let /people and /landscape point at each other
// with real numbers instead of bare labels.
//
//   src/data/peopleTopics.json        topics that have at least one person
//   src/data/topicResourceCounts.json how many catalogue entries each topic has
//
// /landscape offers "People publishing about this" beside its topic filter.
// Without this list the link is offered for every topic, including ones with
// nobody behind them — and on 2026-09-03 that was exactly the case for
// coding-with-a-disability, the topic where landing on an empty page costs
// the reader the most.
//
// This is derived, not authored: eighteen slugs at most. The alternative was
// importing data/people.json into the landscape bundle to count in the
// browser, which would ship ~190 KB to every reader of the site's heaviest
// page to decide whether to render one link.
//
// scripts/validate-people.mjs recomputes this and fails if it has drifted, so
// a stale file cannot quietly restore the dead link.
//
//   node scripts/generate-people-topics.mjs
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

// Which rows count, from the one module that says what "retired" means
// (plugins/lib/row-state.js). The counts below are unchanged by the move: the
// catalogue's count skips tombstones as it always did, and the learning map's
// skips anything not live, exactly as its two hand-typed comparisons did.
const {isLive, isTombstone} = createRequire(import.meta.url)('../plugins/lib/row-state.js');
// The one script-side copy of the language key; see plugins/lib/language-key.js.
export const {languageGroupKey} = createRequire(import.meta.url)('../plugins/lib/language-key.js');

const projectRoot = process.cwd();
const outFile = path.join(projectRoot, 'src', 'data', 'peopleTopics.json');
const countsFile = path.join(projectRoot, 'src', 'data', 'topicResourceCounts.json');

/** How many catalogue entries carry each topic. Eighteen integers, so the
 * people page can say "AI agents · 242 resources" without importing the
 * 3141-entry catalogue into its bundle. */
export function resourceCountsByTopic(categories) {
  const counts = {};
  for (const category of categories) {
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (!item || isTombstone(item)) continue;
        for (const topic of new Set(item.topics ?? [])) {
          counts[topic] = (counts[topic] ?? 0) + 1;
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** How many entries in the RESOURCES pillar carry each topic — the learning
 * map's own count, which is not the same number as the catalogue's.
 * machine-learning is 1080 across the whole map and 607 in resources alone,
 * and offering the larger number beside a link into /learning would promise
 * more than that page holds. */
export function learningCountsByTopic(categories) {
  const counts = {};
  for (const category of categories) {
    if (category.key !== 'resources') continue;
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (!item || !isLive(item)) continue;
        for (const topic of new Set(item.topics ?? [])) {
          counts[topic] = (counts[topic] ?? 0) + 1;
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** How many people publish about each topic, for the Landscape's route into
 * /people. Same reason as the resource counts, in the other direction. */
// Which topics genuinely travel together in this catalogue.
//
// This is a measured statement about the data, never a recommendation: it says
// "these two labels appear on the same entry far more often than chance", which
// is orientation, not merit. Lift is co-occurrence divided by what independence
// would predict, so a big topic does not become everyone's neighbour simply by
// being big.
//
// The two thresholds are published here because a device that shows a
// relationship must be able to show none. Measured 2026-09-10 over 2,850 rows
// and 18 topics: the strongest pair is ai-agents + mcp-and-tools at lift 3.85
// on 110 rows, and the weakest that clears the count floor is
// llm-foundations + software-engineering-practice at 0.12 — which is
// ANTI-correlated and must never be offered as related. Everything between
// 0.12 and 1.5 is noise dressed as a route.
//
// The numbers live in plugins/lib/topic-pairs.js since 2026-09-29, because the
// /explore model (CommonJS, plugins/lib/explore-model.js) draws its tag edges
// from the same floor and must not carry a second copy. Re-exported here
// unchanged, so every import of them from this file keeps working.
export const {RELATED_TOPIC_MIN_LIFT, RELATED_TOPIC_MIN_ROWS, RELATED_TOPIC_MAX} =
  createRequire(import.meta.url)('../plugins/lib/topic-pairs.js');

export function relatedTopics(categories) {
  const rows = [];
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === 'object') {
      if (node.id && Array.isArray(node.topics)) rows.push([...new Set(node.topics)]);
      Object.values(node).forEach(walk);
    }
  };
  walk(categories);
  const total = new Map();
  const pairs = new Map();
  for (const topics of rows) {
    for (const topic of topics) total.set(topic, (total.get(topic) ?? 0) + 1);
    for (let i = 0; i < topics.length; i += 1) {
      for (let j = i + 1; j < topics.length; j += 1) {
        const key = [topics[i], topics[j]].sort().join('|');
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
  }
  const n = rows.length;
  const out = {};
  for (const [key, count] of pairs) {
    if (count < RELATED_TOPIC_MIN_ROWS) continue;
    const [a, b] = key.split('|');
    const expected = (total.get(a) * total.get(b)) / n;
    const lift = count / expected;
    if (lift < RELATED_TOPIC_MIN_LIFT) continue;
    (out[a] ??= []).push({key: b, rows: count, lift: Number(lift.toFixed(2))});
    (out[b] ??= []).push({key: a, rows: count, lift: Number(lift.toFixed(2))});
  }
  for (const key of Object.keys(out)) {
    out[key].sort((x, y) => y.lift - x.lift || (x.key < y.key ? -1 : 1));
    out[key] = out[key].slice(0, RELATED_TOPIC_MAX);
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function peopleCountsByTopic(people) {
  const counts = {};
  for (const person of people) {
    for (const topic of new Set(person.topics ?? [])) {
      counts[topic] = (counts[topic] ?? 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** How many people publish in each language, for /learning's "People who
 * publish in <language>" line. English counts too, so the file is complete,
 * but nothing links it. */
export function peopleCountsByLanguage(people) {
  const counts = {};
  for (const person of people) {
    for (const key of new Set((person.languages ?? ['en']).map(languageGroupKey))) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function topicsWithPeople(people) {
  const seen = new Set();
  for (const person of people) {
    for (const topic of person.topics ?? []) seen.add(topic);
  }
  return [...seen].sort();
}

// WRITE ONLY WHEN RUN DIRECTLY. scripts/validate-people.mjs imports
// topicsWithPeople from this module to check the committed file for drift.
// While this ran on import, that check regenerated the file it was about to
// compare against and passed a deliberately corrupted one — a validator that
// repairs what it is auditing reports success no matter what it is given.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const people = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'people.json'), 'utf8'),
  ).people;
  const topics = topicsWithPeople(people);
  if (topics.length === 0) {
    throw new Error('generate-people-topics: derived no topics, which cannot be right');
  }
  fs.writeFileSync(outFile, `${JSON.stringify(topics, null, 2)}\n`);
  console.log(`peopleTopics.json: ${topics.length} topics have at least one person`);

  const peopleCounts = peopleCountsByTopic(people);
  fs.writeFileSync(
    path.join(projectRoot, 'src', 'data', 'peopleCountsByTopic.json'),
    `${JSON.stringify(peopleCounts, null, 2)}\n`,
  );
  console.log(`peopleCountsByTopic.json: ${Object.keys(peopleCounts).length} topics`);

  const landscape = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
  );
  const counts = resourceCountsByTopic(landscape.categories);
  if (Object.keys(counts).length === 0) {
    throw new Error('generate-people-topics: derived no resource counts, which cannot be right');
  }
  fs.writeFileSync(countsFile, `${JSON.stringify(counts, null, 2)}\n`);
  console.log(
    `topicResourceCounts.json: ${Object.keys(counts).length} topics, ${Object.values(counts).reduce((a, b) => a + b, 0)} entry-topic pairs`,
  );

  const learningCounts = learningCountsByTopic(landscape.categories);
  if (Object.keys(learningCounts).length === 0) {
    throw new Error('generate-people-topics: derived no learning counts, which cannot be right');
  }
  fs.writeFileSync(
    path.join(projectRoot, 'src', 'data', 'topicLearningCounts.json'),
    `${JSON.stringify(learningCounts, null, 2)}\n`,
  );
  console.log(
    `topicLearningCounts.json: ${Object.keys(learningCounts).length} topics, ${Object.values(learningCounts).reduce((a, b) => a + b, 0)} entry-topic pairs`,
  );

  const peopleLanguages = peopleCountsByLanguage(people);
  fs.writeFileSync(
    path.join(projectRoot, 'src', 'data', 'peopleCountsByLanguage.json'),
    `${JSON.stringify(peopleLanguages, null, 2)}\n`,
  );
  console.log(`peopleCountsByLanguage.json: ${Object.keys(peopleLanguages).length} languages`);

  const related = relatedTopics(landscape.categories);
  fs.writeFileSync(
    path.join(projectRoot, 'src', 'data', 'relatedTopics.json'),
    `${JSON.stringify(related, null, 2)}\n`,
  );
  const relatedPairs = Object.values(related).reduce((sum, list) => sum + list.length, 0);
  console.log(
    `relatedTopics.json: ${Object.keys(related).length} of 18 topics have a neighbour above lift ${RELATED_TOPIC_MIN_LIFT} on ${RELATED_TOPIC_MIN_ROWS}+ rows (${relatedPairs} directed pairs)`,
  );
}
