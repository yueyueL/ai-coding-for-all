// The published thresholds for "these two topics travel together" — one copy.
//
// scripts/generate-people-topics.mjs uses them to write src/data/relatedTopics.json
// (the /learning "related topics" line), and plugins/lib/explore-model.js uses
// the same two numbers as the floor of every tag edge the /explore pages draw.
// They lived in the script until 2026-09-29; the explore model is CommonJS and
// pure, so it cannot import an ES module synchronously, and a second copy of
// "1.5" and "15" would be the first thing to drift. The script re-exports them
// from here, so every existing import of them keeps working.
//
// Why these values, and why they are published at all, is written beside
// relatedTopics() in scripts/generate-people-topics.mjs: a device that shows a
// relationship must be able to show none.

/** Lift (observed ÷ expected under independence) a pair must reach. */
const RELATED_TOPIC_MIN_LIFT = 1.5;
/** Rows a pair must share before its lift means anything. */
const RELATED_TOPIC_MIN_ROWS = 15;
/** How many neighbours /learning names per topic. */
const RELATED_TOPIC_MAX = 2;

module.exports = {RELATED_TOPIC_MIN_LIFT, RELATED_TOPIC_MIN_ROWS, RELATED_TOPIC_MAX};
