import {AGENT_EVIDENCE_WINDOW_DAYS, isObject, show} from './core.mjs';
import {quotesOf} from './evidence.mjs';

// ---------------------------------------------------------------------------
// Describing: the pull request a reviewer reads
// ---------------------------------------------------------------------------

export const FLAG_WORDS = {
  'new-record': 'adds a record',
  'tool-intake': 'adds a tool: review practical value, maintenance, distinctiveness and inclusion separately from prominence',
  price: 'changes a price or cost note',
  eligibility: 'changes who may apply, where, or how',
  lifecycle: 'changes availability or a deadline',
  relationship: 'adds or removes a relationship',
  identity: 'touches identity (homepage, name or shared domain)',
  editorial: 'touches an editorial judgement (Featured)',
  adoption: 'changes a usage number',
  language: 'changes learning languages',
  benefit: 'changes what a reader gets',
  'new-evidence-site': 'cites a site the record did not cite before',
  'unconfirmed-evidence': 'has a quote the checker could not confirm',
  'search-benchmark': 'changes the frozen search alias map (review the benchmark holdout and its hash)',
  structural: 'renames, moves, merges or removes something (every reference rewritten; read the list)',
  'shelf-structure': 'changes a shelf\'s label or group (its key and URLs stay; read the places that still print the old label)',
  removal: 'removes a record or a page (its address forwards; read the sentences listed)',
};

// ---------------------------------------------------------------------------
// Request text in the body: a model, or a page it read, wrote it
// ---------------------------------------------------------------------------
//
// The title, rationale, notes, quotes and values come from the request. In
// the body they may not open an HTML comment (a second hub-change-request
// marker, or a comment that hides the changes from the reviewer), notify
// anyone with an @mention, or close an issue on merge with a closing keyword
// (2026-11-19). The real marker is written last, after this is applied.

const CLOSING = /\b(close[sd]?|fix(?:e[sd])?|resolve[sd]?)(\s*:?\s*)((?:[\w.-]+\/[\w.-]+)?#\d+|gh-\d+|https?:\/\/\S+)/gi;
// The body's own links, written by link(): left exactly as they are.
const AUTOLINK = /(<https?:\/\/[^\s<>]+>)/;

/** Text that renders as written and does nothing: no HTML, no Markdown image
 * or link, no mention and no closing reference. Applied to the whole readable
 * body, outside the body's own links. An unclosed <details> in a rationale
 * once folded the whole change table out of sight, and <table> and <img>
 * painted a fake one above it (2026-11-19); GitHub notifies for @name after
 * any non-word character, "/" and "@" included. Every & goes first, so no
 * character reference (&#64;, &commat;, &#35;) decodes into a mention or an
 * issue number. */
export function inert(text) {
  return String(text).split(AUTOLINK).map((part, index) => (index % 2 === 1 ? part : part
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/-->/g, '--&gt;')
    .replace(/\[/g, '\\[')
    .replace(/(^|[^\w])@(?=[A-Za-z0-9])/gm, '$1＠')
    .replace(CLOSING, '$1$2‹$3›'))).join('');
}

/** One line of request text: a table cell, a list item, a title. */
const one = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
/** A request's own paragraph (the rationale): its HTML comments removed,
 * one line, and no Markdown block (heading, quote, list) at its start. */
const paragraph = (text) => one(String(text).replace(/<!--[\s\S]*?-->/g, ' ')).replace(/^([#>*+|=-]|\d+[.)])/, '\\$1');
const code = (text) => `\`${one(text).replace(/`/g, "'")}\``;
const cell = (text) => code(text).replace(/\|/g, '\\|');
const link = (url) => {
  try {
    return `<${new URL(url).href}>`;
  } catch {
    return code(url);
  }
};

/** Review-attention lines beyond the flags: what the request waived. `hub
 * plan` prints them too. */
export function attentionLines(planned) {
  const lines = [];
  // Every notDuplicateOf waiver, from any actor: a person judged a match to
  // be a different offer, and the reviewer judges that judgement.
  (planned.request.operations ?? []).forEach((op, index) => {
    for (const entry of Array.isArray(op?.notDuplicateOf) ? op.notDuplicateOf : []) {
      lines.push(`${code(op.row?.id ?? op.id ?? `operations[${index}]`)} is declared not a duplicate of ${code(entry?.id)}: ${one(entry?.reason) || 'no reason given'}`);
    }
  });
  if (planned.judgedAs) {
    lines.push(`judged as of ${planned.judgedAs.today} (--today), not today's UTC date ${planned.judgedAs.utc}: the ${AGENT_EVIDENCE_WINDOW_DAYS}-day evidence window and every date check moved with it`);
  }
  // Without --fetch nothing compared an agent's quotes with their pages; each
  // quote's "not checked" mark is easy to read past.
  if (planned.request.actor?.kind === 'agent' && !planned.quotes && quotesOf(planned.request).length) {
    lines.push('quotes were not checked against their pages: re-run plan --fetch before relying on them');
  }
  return lines;
}

export function describe(planned, applied = null) {
  const request = planned.request;
  const actor = request.actor ?? {};
  const lines = [];
  lines.push(`**${one(request.title)}**`, '');
  lines.push(`Proposed by ${actor.kind === 'agent' ? `an unattended agent (${one(actor.name)})` : one(actor.name)}${actor.model ? ` (${one(actor.model)})` : ''} as change request ${code(request.id)}.`);
  if (request.rationale) lines.push('', paragraph(request.rationale));
  const attention = [...planned.flags.map((flag) => FLAG_WORDS[flag] ?? flag), ...attentionLines(planned)];
  if (attention.length) {
    lines.push('', '**Review attention:**');
    for (const line of attention) lines.push(`- ${line}`);
  }
  lines.push('', '| # | Operation | Record | Result |', '|---|---|---|---|');
  for (const outcome of planned.outcomes) lines.push(`| ${outcome.index} | ${outcome.op} | ${cell(outcome.target ?? '')} | ${outcome.status} |`);
  // A new row in full: the fields a reader acts on, not only its name and a
  // cut summary, so an invented cost, condition or fact is in plain sight.
  const newRows = request.operations.filter((op) => op.op === 'add' && isObject(op.row));
  if (newRows.length) {
    lines.push('', '**New records** (what a reader will see):', '');
    for (const {row, shelf} of newRows) {
      lines.push(`- ${code(row.id)} on ${code(shelf)}: **${one(row.name)}**, ${link(row.homepage)}`);
      lines.push(`  - **Summary:** ${one(row.summary)}`);
      lines.push(`  - **Cost:** ${one(row.cost)}${row.costNote ? ` (${one(row.costNote)})` : ''}`);
      if (row.level !== undefined || row.scope !== undefined) lines.push(`  - **Level:** ${one(row.level ?? 'none given')}${row.scope ? ` · **Scope:** ${one(row.scope)}` : ''}`);
      if (Array.isArray(row.about) && row.about.length) lines.push(`  - **About:** ${row.about.map(code).join(', ')}`);
      if (row.lifecycle) lines.push(`  - **Lifecycle:** ${one(row.lifecycle)}${row.lifecycleDate ? ` until ${one(row.lifecycleDate)}` : ''}${row.lifecycleNote ? ` (${one(row.lifecycleNote)})` : ''}`);
      if (isObject(row.access)) {
        const access = ['region', 'countries', 'excludedCountries', 'account', 'audience'].filter((key) => row.access[key] !== undefined);
        lines.push(`  - **Access:** ${access.map((key) => `${key} ${one([].concat(row.access[key]).join(', '))}`).join('; ') || 'none recorded'}`);
      }
      for (const fact of Array.isArray(row.facts) ? row.facts : []) lines.push(`  - **Fact (${one(fact?.kind)}):** ${one(fact?.value)}`);
    }
  }
  const toolReviews = request.operations.filter((op) => op.op === 'add' && op.row && op.assessment);
  if (toolReviews.length) {
    lines.push('', '**Tool inclusion review** (directory inclusion does not select prominence):', '');
    for (const op of toolReviews) {
      const review = op.assessment;
      lines.push(`- ${code(op.row.id)} — ${one(review.kind)}`);
      for (const [label, key] of [['Use case', 'useCase'], ['Support and maintenance', 'support'], ['Distinctiveness', 'distinction'], ['Inclusion and limits', 'inclusion']]) {
        lines.push(`  - **${label}:** ${one(review[key])}`);
      }
      lines.push(`  - **Compared with:** ${(Array.isArray(review.comparedWith) ? review.comparedWith : []).map(code).join(', ') || 'no close catalogue alternative (see distinctiveness)'}`);
    }
  }
  const changes = planned.outcomes.flatMap((outcome) => outcome.changes);
  if (changes.length) {
    lines.push('', '**What changes** (canonical files only; generated files follow from them):', '');
    for (const change of changes) {
      const from = change.from === undefined ? '' : ` from ${show(change.from)}`;
      const to = change.to === undefined ? ' (removed)' : ` to ${show(change.to)}`;
      lines.push(`- ${code(change.file)} · ${code(change.target)} · **${one(change.field)}**${from}${to}`);
    }
  }
  const quotes = planned.quotes ?? quotesOf(request).map((pair) => ({...pair, status: 'not checked'}));
  if (quotes.length) {
    lines.push('', '**Evidence** (quotes from the official pages read):', '');
    for (const quote of quotes) {
      const mark = quote.status === 'confirmed' ? '✅ found on the page' : quote.status === 'not checked' ? '◻️ not checked' : `⚠️ ${quote.status}`;
      lines.push(`- ${mark} — ${link(quote.url)}`, `  > ${one(quote.quote)}`);
    }
  }
  if (planned.warnings.length) {
    lines.push('', '**Warnings for the reviewer:**');
    for (const warning of planned.warnings) lines.push(`- ${one(warning)}`);
  }
  if (applied) {
    lines.push('', `**Checks run after applying:** ${applied.steps.map((step) => `${step.ok ? '✅' : '❌'} \`${step.name.replace(/^npm run -s /, '')}\``).join(' · ')}`);
    if (applied.files?.length) lines.push('', `Files written: ${applied.files.map(code).join(', ')}`);
  }
  if (request.tasks?.length) lines.push('', `Worklist task(s): ${request.tasks.map(code).join(', ')}`);
  const adds = request.operations.filter((op) => op.op === 'add');
  const machine = {
    id: request.id,
    tasks: request.tasks ?? [],
    ids: adds.map((op) => op.row?.id).filter(Boolean),
    homepages: adds.map((op) => op.row?.homepage).filter(Boolean),
    targets: [...new Set(planned.outcomes.map((o) => o.target).filter(Boolean))],
  };
  // Read back by pendingFromBodies(): what this open proposal already adds.
  // Last, and the only comment: everything above it is made inert first.
  return `${inert(lines.join('\n'))}\n\n<!-- hub-change-request ${JSON.stringify(machine).replace(/-->/g, '--\\u003e')} -->`;
}
