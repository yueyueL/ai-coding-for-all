'use strict';

/**
 * Which tab of a tool page each guide section belongs in (2026-11-11,
 * whole-site round, tools §4.6: "five questions").
 *
 * A tool page has five tabs, cut by the reader's question, with the ids it
 * always had: Overview (#tool-guide) · Start (#tool-try) · Learn
 * (#tool-learn) · Access (#tool-access) · Compare (#tool-related). Until
 * now the hand-written guide filled the first tab whole and the other four
 * were generated, so every question was answered twice: free access in the
 * guide's "Free and affordable access" and again under Access, learning in
 * "Learn it" and again under Learn, similar tools in "Related" and again in
 * Compare. This map slots each guide H2 into the tab that asks its question,
 * at build time (remarkToolExperience wraps each section; no guide is
 * rewritten), and the panel shows the guide's words first, then the records.
 *
 * The 62 guides use 30 different heading orders (census in the tools NOTES);
 * the headings below are every one in use on 2026-11-11 that is not an
 * overview question. A heading this map does not know stays in Overview, so
 * a new heading can never vanish; scripts/test-tool-experience.mjs lists the
 * guides' headings and fails when one is slotted outside the tab its words
 * name.
 */

/** Exact headings (case and punctuation as written in the guides). */
const EXACT = new Map([
  // Start: get it running, and run it safely the first time.
  ['How to access it', 'start'],
  ['Install or sign in', 'start'],
  ['Install and choose an interface', 'start'],
  ['Install and choose a surface', 'start'],
  ['Choose an interface', 'start'],
  ['Run the CLI', 'start'],
  ['Start safely', 'start'],
  ['Start with one local response', 'start'],
  ['Start with one local chat', 'start'],
  ['Start with a small practice folder', 'start'],
  ['Try one small coding task', 'start'],
  ['Try one small change', 'start'],
  ['Which model should I pull?', 'start'],
  ['The picks, by your machine\'s memory', 'start'],
  ['Lower-risk starter configuration', 'start'],
  ['Lower-risk first task', 'start'],
  ['Lower-risk first session', 'start'],
  ['Lower-risk setup', 'start'],
  ['Lower-risk workflow', 'start'],
  ['Safest first setup', 'start'],
  ['Use it safely', 'start'],
  ['Established voice setup', 'start'],
  ['Connecting a coding agent (MCP)', 'start'],
  // Learn: who teaches it, and what to learn next.
  ['Learn it', 'learn'],
  ['Free learning from the maker', 'learn'],
  ['What to learn next', 'learn'],
  ['Choose your next step', 'learn'],
  ['Who to follow', 'learn'],
  ['Learning and community', 'learn'],
  ['Learning and credentials', 'learn'],
  ['Learning, community, and employment', 'learn'],
  ['Learning and community boundary', 'learn'],
  // Access: what it costs, and every free or cheaper way in.
  ['Free and affordable access', 'access'],
  ['Free and paid boundaries', 'access'],
  ['Free, paid, and credit boundaries', 'access'],
  ['Access and cost', 'access'],
  ['Access, plans, and payment', 'access'],
  ['Cost, accounts, cards, and regions', 'access'],
  ['Current Free-plan boundary', 'access'],
  ['Current access boundaries', 'access'],
  ['Cost and capability boundary', 'access'],
  ['Does Copilot Free include the CLI?', 'access'],
  ['Eligibility, language, and region', 'access'],
  ['Regional payment options', 'access'],
  ['Separate educator and researcher offers', 'access'],
  ['A separate startup program', 'access'],
  ['A route that is not limited to listed universities', 'access'],
  ['Organization route', 'access'],
  ['The published limits currently conflict', 'access'],
  // Compare: what else does this job.
  ['Related', 'compare'],
]);

const SLOTS = ['overview', 'start', 'learn', 'access', 'compare'];

/** The tab a guide H2 belongs in; Overview when the map does not know it. */
function slotForHeading(text) {
  const heading = String(text ?? '').replace(/\s+/g, ' ').trim();
  return EXACT.get(heading) ?? 'overview';
}

module.exports = {slotForHeading, SLOTS, EXACT_HEADING_SLOTS: EXACT};
