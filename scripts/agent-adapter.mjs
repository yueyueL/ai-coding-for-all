#!/usr/bin/env node

// An OPTIONAL adapter for models that cannot open this repository — a model
// behind an HTTP API, run from CI or a scheduler. It is one way in, not the
// way: a coding agent with the repository checked out (Claude Code, Codex, a
// person's editor) needs none of this; it reads AGENTS.md and runs
// `npm run hub` itself.
//
// One run: worklist tasks in, change-request FILES out. It never writes to
// data/, docs/ or git. `npm run hub -- apply` decides what a proposal may
// change, in a separate step, without the model's key.
//
//   node scripts/agent-adapter.mjs --area verify                dry run: writes the requests it would send
//   node scripts/agent-adapter.mjs --area verify --live         call the model
//   node scripts/agent-adapter.mjs --area verify --fixture recorded.json
//                                                               replay recorded answers (tests)
//
//   --provider xai                  a preset (below); or any OpenAI-compatible
//   --endpoint URL --key-env NAME   Responses API with --model and, if its
//                                   web search tool is named differently,
//                                   --web-search-tool TYPE
//   --model ID     default: the preset's $<MODEL_ENV>, else its default
//   --limit N      tasks this run (default 3); --out DIR (default agent-proposals/)
//   --pending FILE open pull request bodies (gh pr list --json number,url,body,isCrossRepository;
//                  an entry from a fork is ignored),
//                  so a task an open proposal already answers is not asked again
//   --today YYYY-MM-DD
//
// The model gets the task brief (scripts/lib/maintenance-brief.mjs: the task,
// the record, the shelf's fields, maintenance/rules.md and the area's
// playbook), the provider's web search, and three READ-ONLY lookups —
// check_duplicates, shelf_fields, find_record. It must answer in a fixed JSON
// envelope with a change request inside. Whatever it says, this script
// overwrites the request's actor (always an unattended agent), id and tasks
// before writing the file: a model cannot claim to be a person, and a page
// that tells it to cannot either.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  identityFindings,
  identityVerdict,
  localToday,
  openWorkspace,
  pendingFromBodies,
  requestShapeProblems,
} from './lib/change-requests/index.mjs';
import {briefFor, readGuidance, recordFor} from './lib/maintenance-brief.mjs';
import {shelfFields, worklist} from './lib/maintenance-worklist.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AREAS = ['verify', 'connect', 'discover'];
const MAX_TURNS = 8;

// Presets are conveniences, not dependencies. xAI: endpoint, tool name and
// default model from docs.x.ai, read 2026-10-31. `strictSchema`: this schema
// is known to be accepted under that endpoint's strict structured outputs
// (test-agent-adapter holds it to xAI's subset). Any other endpoint gets
// strict: false: OpenAI-style strict mode wants every property in `required`
// and refuses oneOf, lengths and formats, and the adapter checks the answer's
// shape itself (sanitize, then hub plan).
export const PROVIDERS = Object.freeze({
  xai: {endpoint: 'https://api.x.ai/v1/responses', keyEnv: 'XAI_API_KEY', modelEnv: 'XAI_MODEL', defaultModel: 'grok-4.7', webSearchTool: 'web_search', strictSchema: true},
});

function option(args, name, fallback = null) {
  const at = args.indexOf(name);
  return at === -1 ? fallback : args[at + 1] ?? fallback;
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}

/** The envelope the model must answer in, with the change-request schema inside. */
export function resultSchema() {
  const request = JSON.parse(fs.readFileSync(path.join(root, 'maintenance', 'change-request.schema.json'), 'utf8'));
  // Field-name patterns guard the request schema for editors and validators.
  // xAI's strict structured outputs accept no patterns, and hub plan refuses
  // the same names whatever the model sends, so the model's copy leaves them out.
  const withoutNamePatterns = (node) => (Array.isArray(node) ? node.map(withoutNamePatterns)
    : node && typeof node === 'object' ? Object.fromEntries(Object.entries(node).filter(([key]) => key !== 'propertyNames').map(([key, value]) => [key, withoutNamePatterns(value)]))
      : node);
  const {$schema, $id, title, description, $defs: {fieldName, ...allDefs}, ...rest} = request;
  const requestBody = withoutNamePatterns(rest);
  const $defs = withoutNamePatterns(allDefs);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['outcome', 'reason'],
    properties: {
      outcome: {enum: ['propose', 'needs-human', 'skip'], description: 'propose: `request` holds the change. needs-human: the official page could not settle it (blocked, sign-in, contradictory) — say why in reason. skip: the task does not apply.'},
      reason: {type: 'string', description: 'One or two sentences for the reviewer.'},
      sources: {type: 'array', items: {type: 'string'}, description: 'Every official URL read.'},
      request: requestBody,
    },
    $defs,
  };
}

const ENVELOPE = `## How to answer

You cannot run commands here. Use the lookups instead of the npm commands the playbook names: check_duplicates for \`hub duplicates\`, shelf_fields for \`hub fields\`, find_record for \`hub find\`. Answer with one JSON object: outcome "propose" with the change request in \`request\` (actor kind "agent"), or "needs-human" / "skip" with the reason. A person reviews every proposal; you publish nothing.`;

function instructions(area) {
  const {rules, playbook} = readGuidance(root, area);
  return `${rules}\n\n${playbook}\n\n${ENVELOPE}`;
}

/** The read-only lookups the model may call. Each returns plain JSON. */
function lookups(ws, pending, fields) {
  return {
    check_duplicates({name = null, url = null, id = null}) {
      const found = identityFindings(ws, {id, name, homepage: url}, {pending});
      return {verdict: identityVerdict(found), errors: found.errors, warnings: found.warnings, sameSite: found.sameSite};
    },
    shelf_fields({shelf}) {
      return fields(shelf);
    },
    find_record({id}) {
      return recordFor(ws, id) ?? {error: `no row has id '${id}'`};
    },
  };
}

const FUNCTION_TOOLS = [
  {type: 'function', name: 'check_duplicates', description: 'Is a candidate already in the catalogue? Pass its name and official URL. PRESENT means do not add it; POSSIBLE means read every listed record before concluding it is new.',
    parameters: {type: 'object', additionalProperties: false, required: ['name', 'url'], properties: {name: {type: 'string'}, url: {type: 'string'}, id: {type: 'string'}}}},
  {type: 'function', name: 'shelf_fields', description: "A shelf's required fields, closed vocabularies, tracks and an exemplar row. Call before writing an add.",
    parameters: {type: 'object', additionalProperties: false, required: ['shelf'], properties: {shelf: {type: 'string', description: "'<pillar>/<key>'"}}}},
  {type: 'function', name: 'find_record', description: 'The current record for a row id, exactly as stored.',
    parameters: {type: 'object', additionalProperties: false, required: ['id'], properties: {id: {type: 'string'}}}},
];

/** What the model is sent for one task (also what a dry run writes). */
export function requestBody({task, ws, model, today, webSearchTool = 'web_search', strict = false}) {
  const brief = briefFor(root, ws, task, {today});
  return {
    model,
    instructions: instructions(task.area),
    input: JSON.stringify({today, task: brief.task, record: brief.record, fieldReference: brief.fieldReference}, null, 2),
    tools: [{type: webSearchTool}, ...FUNCTION_TOOLS],
    text: {format: {type: 'json_schema', name: 'hub_change_result', schema: resultSchema(), strict}},
    max_output_tokens: 16000,
  };
}

async function post(endpoint, body, apiKey) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {'content-type': 'application/json', authorization: `Bearer ${apiKey}`},
      body: JSON.stringify(body),
    });
    if (response.ok) return response.json();
    // A rate limit or a server error: back off and retry.
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt));
      continue;
    }
    throw new Error(`${new URL(endpoint).host} ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
}

/** The Responses API loop: the model may call the read-only lookups; each is
 * answered and the conversation continues until it gives its final JSON. */
async function ask(endpoint, body, apiKey, handlers) {
  let current = body;
  const citations = new Set();
  let usage = null;
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const response = await post(endpoint, current, apiKey);
    usage = response.usage ?? usage;
    for (const url of response.citations ?? []) citations.add(typeof url === 'string' ? url : url.url);
    const calls = (response.output ?? []).filter((item) => item.type === 'function_call');
    if (calls.length) {
      current = {
        model: body.model,
        previous_response_id: response.id,
        tools: body.tools,
        text: body.text,
        max_output_tokens: body.max_output_tokens,
        input: calls.map((call) => {
          let output;
          try {
            const handler = handlers[call.name];
            output = handler ? handler(JSON.parse(call.arguments || '{}')) : {error: `no lookup named ${call.name}`};
          } catch (error) {
            output = {error: error.message};
          }
          return {type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(output)};
        }),
      };
      continue;
    }
    const message = (response.output ?? []).find((item) => item.type === 'message');
    const block = message?.content?.find((part) => part.type === 'output_text');
    for (const annotation of block?.annotations ?? []) if (annotation.url) citations.add(annotation.url);
    if (!block?.text) throw new Error('the model returned no text');
    return {text: block.text, citations: [...citations], usage};
  }
  throw new Error(`no final answer after ${MAX_TURNS} turns`);
}

// The operations each area's playbook asks for (maintenance/playbooks/).
// Anything else in an answer, such as a rename, a removal or a page move from
// a verify task, is a model that drifted or a page that told it to: the
// answer is recorded as invalid and never written.
export const AREA_OPERATIONS = Object.freeze({
  verify: Object.freeze(['verify', 'lifecycle', 'fact', 'update']),
  connect: Object.freeze(['connect', 'disconnect', 'fact']),
  discover: Object.freeze(['add', 'watch']),
});
// A watched programme that has launched is added from its verify task.
const TASK_KIND_OPERATIONS = Object.freeze({'watch-due': Object.freeze(['add'])});

export function allowedOperations(area, task) {
  return [...(AREA_OPERATIONS[area] ?? []), ...(TASK_KIND_OPERATIONS[task?.kind] ?? [])];
}

/** Take the model's answer and make it safe to hand to `hub apply`. */
export function sanitize(answer, {area, task, model, runner, today}) {
  const result = typeof answer === 'string' ? JSON.parse(answer) : answer;
  if (!result || typeof result !== 'object') throw new Error('answer is not a JSON object');
  // The outcome is one of three words, whatever the model wrote: it is
  // printed to the run's log and summary (a forged one once carried a
  // Markdown heading and a link there, 2026-11-19).
  if (result.outcome !== 'propose') return {outcome: ['needs-human', 'skip'].includes(result.outcome) ? result.outcome : 'invalid', reason: typeof result.reason === 'string' ? result.reason : '', sources: result.sources ?? [], request: null, problems: []};
  const request = {...result.request};
  // Never the model's to choose.
  request.version = 1;
  request.id = `${today}-${area}-${slug(task.key)}`.slice(0, 80).replace(/-$/, '');
  request.actor = {kind: 'agent', name: runner, model};
  request.tasks = [task.key];
  request.title = typeof request.title === 'string' && request.title.length >= 8 ? request.title.slice(0, 120) : `${area}: ${task.name ?? task.key}`.slice(0, 120);
  delete request.$schema;
  const allowed = allowedOperations(area, task);
  const outOfScope = (Array.isArray(request.operations) ? request.operations : []).flatMap((op, index) => (
    allowed.includes(op?.op) ? [] : [`operations[${index}].op '${op?.op}' is not one a ${area} task may propose (${allowed.join(', ')})`]));
  return {outcome: 'propose', reason: result.reason ?? '', sources: result.sources ?? [], request, problems: [...requestShapeProblems(request), ...outOfScope]};
}

async function main(args) {
  const area = option(args, '--area');
  if (!AREAS.includes(area)) {
    console.error(`agent-adapter: --area must be one of ${AREAS.join(', ')}`);
    process.exitCode = 2;
    return;
  }
  const preset = PROVIDERS[option(args, '--provider', 'xai')];
  const endpoint = option(args, '--endpoint') ?? preset?.endpoint;
  const keyEnv = option(args, '--key-env') ?? preset?.keyEnv;
  // `||`, not `??`: the workflow passes `inputs.model || vars.XAI_MODEL`, which
  // is '' when both are blank, and '' must fall through to the default model.
  const model = option(args, '--model') || (preset?.modelEnv && process.env[preset.modelEnv]) || preset?.defaultModel;
  const webSearchTool = option(args, '--web-search-tool') ?? preset?.webSearchTool ?? 'web_search';
  // Strict structured outputs only at a preset's own endpoint (see PROVIDERS).
  const strict = Boolean(preset?.strictSchema) && endpoint === preset.endpoint;
  const out = path.resolve(option(args, '--out', 'agent-proposals'));
  const today = option(args, '--today') ?? localToday();
  const live = args.includes('--live');
  // A live run asks the model about 1 to 10 tasks, whatever the flag says: an
  // overflowing number once read as 1e20, every task (2026-11-19). A dry or
  // fixture run calls no model and may reach further.
  const asked = Math.max(1, Number.parseInt(option(args, '--limit', '3'), 10) || 3);
  const limit = live ? Math.min(10, asked) : asked;
  const fixtureFile = option(args, '--fixture');
  if (!endpoint || !model) {
    console.error('agent-adapter: name a --provider preset, or --endpoint, --key-env and --model');
    process.exitCode = 2;
    return;
  }
  const apiKey = keyEnv ? process.env[keyEnv] : undefined;
  if (live && !apiKey) {
    console.error(`agent-adapter: --live needs ${keyEnv} (a secret in CI)`);
    process.exitCode = 2;
    return;
  }
  const pendingFile = option(args, '--pending');
  const pending = pendingFile
    // A fork's pull request is anyone's: its body never decides what is skipped.
    ? pendingFromBodies(JSON.parse(fs.readFileSync(pendingFile, 'utf8')).filter((pr) => pr?.isCrossRepository !== true).map((pr) => ({where: pr.url ?? `#${pr.number}`, body: pr.body})))
    : undefined;
  const fixture = fixtureFile ? JSON.parse(fs.readFileSync(fixtureFile, 'utf8')) : null;
  const ws = openWorkspace(root);
  const fieldsCache = new Map();
  const fields = (shelf) => {
    if (!fieldsCache.has(shelf)) fieldsCache.set(shelf, shelfFields(root, shelf));
    return fieldsCache.get(shelf);
  };
  // "Has it passed?" is asked of the real clock unless --today pins it; `today`
  // here is only the date a proposal's evidence will carry.
  const list = worklist(root, {area, today: option(args, '--today') ?? undefined, pending});
  const tasks = list.tasks.filter((task) => task.suggested).slice(0, limit);
  const runner = `${new URL(endpoint).host} adapter`;
  fs.mkdirSync(out, {recursive: true});
  const summary = {area, today, model, endpoint, mode: live ? 'live' : fixture ? 'fixture' : 'dry-run', available: list.tasks.length, skippedAsPending: list.skipped, results: []};
  for (const task of tasks) {
    const body = requestBody({task, ws, model, today, webSearchTool, strict});
    const base = `${today}-${area}-${slug(task.key)}`;
    if (!live && !fixture) {
      fs.writeFileSync(path.join(out, `${base}.prompt.json`), `${JSON.stringify(body, null, 2)}\n`);
      summary.results.push({task: task.key, outcome: 'dry-run', file: `${base}.prompt.json`});
      continue;
    }
    try {
      const answer = fixture
        ? {text: fixture[task.key] ?? JSON.stringify({outcome: 'skip', reason: 'no recorded answer for this task'}), citations: [], usage: null}
        : await ask(endpoint, body, apiKey, lookups(ws, pending, fields));
      const result = sanitize(answer.text, {area, task, model, runner, today});
      const entry = {task: task.key, outcome: result.outcome, reason: result.reason, sources: result.sources, citations: answer.citations, usage: answer.usage};
      if (result.request) {
        if (result.problems.length) {
          entry.outcome = 'invalid';
          entry.problems = result.problems;
        } else {
          const file = `${result.request.id}.json`;
          fs.writeFileSync(path.join(out, file), `${JSON.stringify(result.request, null, 2)}\n`);
          entry.file = file;
        }
      }
      summary.results.push(entry);
    } catch (error) {
      summary.results.push({task: task.key, outcome: 'error', reason: error.message});
    }
  }
  fs.writeFileSync(path.join(out, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`agent-adapter ${area} (${summary.mode}, ${model} via ${new URL(endpoint).host}): ${tasks.length} of ${list.tasks.length} task(s)`);
  // The model's reason is printed as one JSON string, so no line of it starts
  // a workflow command (::error::, ::add-mask::) in a CI log.
  for (const result of summary.results) console.log(`  [${result.outcome}] ${result.task}${result.file ? ` → ${result.file}` : ''}${result.reason ? ` — ${JSON.stringify(String(result.reason))}` : ''}`);
}

const invokedDirectly = process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.stack ?? error.message);
    process.exitCode = 1;
  });
}
