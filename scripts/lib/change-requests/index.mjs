// The one write path for content changes: a JSON change request in, edits to
// the canonical files out, and nothing else.
//
// WHY THIS EXISTS. Every fact on the Hub already has one hand-edited home
// (CONTRIBUTING.md, "Where the truth lives") and every reverse link is
// derived. What did not exist was one way to make a change that a person and
// any AI agent, from any provider, would make the SAME way. Adding one course
// meant knowing the shelf file, the key order, the evidence fields, `about`,
// the shared-domain declaration, the retired-id registry, four generators and
// eight validators; renaming or removing one meant finding and editing every
// file that named it. A change is now written as data
// (maintenance/change-request.schema.json) and this module is the only thing
// that turns it into file edits:
//
//   - it writes canonical homes only — shelf rows, people, organizations, a
//     hub page's front matter, the registries and side files that name a
//     record — never a generated file;
//   - a rename, move or removal rewrites every reference it knows
//     (references.mjs) and refuses while anything else still names the record;
//   - every overwrite must name the value it replaces (`expect`), so a stale
//     proposal cannot silently undo a newer, hand-verified fact;
//   - an evidence date never moves backwards, and never past today;
//   - an unattended agent quotes every page it relies on and may not touch
//     editorial judgement (Featured);
//   - running the same request twice changes nothing the second time.
//
// It never decides what is TRUE. It decides whether a proposal is well formed,
// whether it collides with what is already here, and whether the existing
// validators accept the result; a person reviews the pull request.
//
// The modules, each small enough to read in one sitting:
//   core.mjs        vocabulary, helpers, front matter, the workspace (files in memory)
//   identity.mjs    "is this already here?" — every duplicate check
//   ops.mjs         record operations: add, update, fact, lifecycle, connect, verify, watch
//   lifecycle.mjs   structural operations: rename, move, remove (and merge = remove + replacedBy)
//   people.mjs      people and organizations
//   references.mjs  every place one record names another, and how to rewrite it
//   engine.mjs      plan (resolve, write nothing) and apply (write, regenerate, validate, roll back)
//   row-rules.mjs   the validators' one-row and claim-date rules, said at plan for every operation
//   evidence.mjs    fetch each quoted page and look for the quote
//   describe.mjs    the pull request body a reviewer reads

export {
  CHANGE_REQUEST_VERSION, MAX_OPERATIONS, AGENT_EVIDENCE_WINDOW_DAYS, OPERATIONS, ROW_KEY_ORDER, VALIDATORS, RequestError,
  addDays, canonicalRow, childEnv, evidenceBlocks, localToday, openWorkspace, pendingFromBodies, placeKey,
  requestShapeProblems, sameValue, setFrontMatter, siteOf, urlProblems,
} from './core.mjs';
export {identityFindings, identityVerdict, similarNames} from './identity.mjs';
export {apply, changedFiles, plan, restore, snapshot} from './engine.mjs';
export {confirmQuotes, normalizeForQuote, pageText, quoteFound, quotesOf, withQuoteResults} from './evidence.mjs';
export {attentionLines, describe} from './describe.mjs';
