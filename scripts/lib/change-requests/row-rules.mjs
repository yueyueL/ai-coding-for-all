import {isObject} from './core.mjs';
import {claimDateProblem} from '../claim-dates.mjs';

// What validate-landscape and validate:claim-dates would refuse in the rows
// and pages a request leaves behind, said by `plan` so `apply` does not have
// to roll a whole request back over one of them.
//
// Until 2026-11-11 plan checked these row rules for `add` only. An `update`
// that left a 192-character summary, a costNote beside a new 'paid' cost or a
// 157-character Featured reason, and a `verify` that dated a hub page past
// the dated claims in its prose, all planned cleanly; apply refused 52 of 366
// requests that day over exactly these. The validators stay the authority:
// this repeats only their mechanical one-row rules, in their own numbers.

const SUMMARY_MIN = 30;
const SUMMARY_MAX = 160;
const LANDMARK_MIN = 40;
const LANDMARK_MAX = 132;
const FREE_COST_NOTE_MAX = 140;
const REGION_MIN = 3;
const REGION_MAX = 240;
// validate-landscape: a fact's value is 3-280 characters.
export const FACT_MAX = 280;

/** Each broken rule with the fields that can break it, so a problem found
 * after a request is charged to the operation that changed one of them. */
function rowRules(item, prefix) {
  const problems = [];
  const fail = (fields, message) => problems.push({fields, message: `${prefix}${message}`});
  // Featured: both kinds of row carry it on the shelf row (checkLandmark).
  if (typeof item.landmark === 'string') {
    const text = item.landmark.trim();
    if (text.length < LANDMARK_MIN || text.length > LANDMARK_MAX) {
      fail(['landmark'], `landmark is ${text.length} characters; it must be ${LANDMARK_MIN}-${LANDMARK_MAX}, one sentence a reader reads at a glance`);
    }
  }
  // The rest are map-only rules: a hub row's facts live in its page.
  if (item.kind === 'hub') return problems;
  // validate-landscape allows one fact per kind.
  const facts = Array.isArray(item.facts) ? item.facts : [];
  const kinds = facts.map((fact) => fact?.kind);
  for (const kind of new Set(kinds.filter((kind, i) => kinds.indexOf(kind) !== i))) {
    fail(['facts'], `facts repeats kind '${kind}' — one fact per kind; join them into one sentence`);
  }
  for (const fact of facts) {
    if (typeof fact?.value === 'string' && fact.value.length > FACT_MAX) {
      fail(['facts'], `facts '${fact.kind}' is ${fact.value.length} characters; validate-landscape allows ${FACT_MAX}`);
    }
  }
  if (item.costNote && item.cost !== 'unknown' && item.cost !== 'free') {
    fail(['cost', 'costNote'], `costNote is only for cost 'unknown' (what was checked) or 'free' (what it costs to run), not '${item.cost}' — put it in a fact`);
  }
  if (item.costNote && item.cost === 'free' && item.costNote.length > FREE_COST_NOTE_MAX) {
    fail(['cost', 'costNote'], `costNote on a free row is ${item.costNote.length} characters; keep it to one line (${FREE_COST_NOTE_MAX})`);
  }
  if (item.lifecycleEvidence && (!item.lifecycle || item.lifecycle === 'open')) {
    fail(['lifecycle', 'lifecycleEvidence'], 'lifecycleEvidence backs a non-open lifecycle only — drop it from an open row');
  }
  if (typeof item.summary === 'string' && (item.summary.length < SUMMARY_MIN || item.summary.length > SUMMARY_MAX)) {
    fail(['summary'], `summary is ${item.summary.length} characters; it must be ${SUMMARY_MIN}-${SUMMARY_MAX}`);
  }
  if (isObject(item.access)) {
    const region = item.access.region;
    if (typeof region !== 'string' || region.trim().length < REGION_MIN || region.length > REGION_MAX) {
      fail(['access.region'], `access.region is ${typeof region === 'string' ? `${region.length} characters` : 'missing'}; it must be a ${REGION_MIN}-${REGION_MAX} character scope`);
    }
  }
  // Calling something open source is a claim the row must let a reader check.
  if (item.openness === 'open-source') {
    if (!item.license) fail(['openness', 'license'], "openness 'open-source' needs a license — name the SPDX id, or use 'source-available'");
    if (!item.links?.repository) fail(['openness', 'links.repository'], "openness 'open-source' needs links.repository — the claim must be checkable");
  }
  return problems;
}

/** validate-landscape's one-row rules that a request can break, for one row
 * as it stands. `prefix` names where the row came from in the message
 * ('row.' for the row an `add` proposes). */
export function rowRuleProblems(item, prefix = '') {
  return rowRules(item, prefix).map((problem) => problem.message);
}

/** Every existing row's problems before a request runs, so plan reports
 * only what the request itself would break. */
export function rowRulesBefore(ws) {
  const before = new Map();
  for (const row of ws.rows.values()) before.set(row.id, new Set(rowRuleProblems(row.item)));
  return before;
}

/**
 * After every operation has run: the row rules on every row that already
 * existed, and the claim-date rule on every page the request edits. A new
 * problem goes to the last operation that changed the field behind it (else
 * the last that changed the row or page); an `add` checks its own row.
 * Returns the problems no operation can own.
 */
export function requestRuleChecks(ws, outcomes, before, files) {
  const unowned = [];
  const latestFirst = [...outcomes].reverse();
  const charge = (tests, message) => {
    for (const owns of tests) {
      const outcome = latestFirst.find((o) => o.changes.some(owns));
      if (outcome) {
        outcome.errors.push(message);
        outcome.status = 'error';
        return;
      }
    }
    unowned.push(message);
  };
  for (const row of ws.rows.values()) {
    const was = before.get(row.id);
    if (!was) continue;
    for (const {fields, message} of rowRules(row.item, '')) {
      if (was.has(message)) continue;
      const onRow = (change) => change.target === row.id;
      const onField = (change) => onRow(change) && fields.some((field) => change.field === field || String(change.field).startsWith(`${field} (`));
      charge([onField, onRow], `${message} (validate-landscape would refuse it)`);
    }
  }
  for (const file of files) {
    if (file.after === null || !/^docs\/.*\.mdx?$/.test(file.rel)) continue;
    const now = claimDateProblem(file.rel, file.after);
    if (!now || (file.before !== null && claimDateProblem(file.rel, file.before) === now)) continue;
    const onPage = (change) => change.file === file.rel;
    const onStamp = (change) => onPage(change) && change.field === 'front matter last_checked';
    charge([onStamp, onPage], `validate:claim-dates would refuse this — ${now} Those dates are page prose: re-date the claims you re-read by hand in the same change, or leave last_checked where it is.`);
  }
  return unowned;
}
