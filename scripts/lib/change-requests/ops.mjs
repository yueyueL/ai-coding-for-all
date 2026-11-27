import {createRequire} from 'node:module';
import {DATED_LIFECYCLES, EDITORIAL_KEYS, FACT_KINDS, HUB_FIELDS, ISO_DATE, LIFECYCLES, MAP_ONLY_FIELDS, QUOTE_MAX, REDIRECTED_FIELDS, ROW_ID, canonicalRow, checkedDateProblems, evidenceBlocks, getPath, guardedChange, isObject, needRow, noteEvidenceSite, pageBody, placeKey, readEvidence, sameValue, setFrontMatter, setPath, show, siteOf, stampBlock, urlProblems} from './core.mjs';
import {identityFindings} from './identity.mjs';
import {reviewToolIntake} from './intake.mjs';
import {FACT_MAX, rowRuleProblems} from './row-rules.mjs';

const HUB_LINK_KINDS = new Set(['documentation', 'repository', 'pricing', 'security', 'privacy', 'status', 'changelog', 'community']);

const require = createRequire(import.meta.url);
const {identityOf, accountIdentity} = require('../../../plugins/lib/url-identity.js');
const {AUDIENCE_VALUES, audienceProblems} = require('../../../plugins/lib/audience.js');

/** What validate-content would refuse in a hub page's front-matter value,
 * said at plan: a list only where the page keeps one (HUB_FIELDS `list`),
 * its items from that list's vocabulary; one string everywhere else. */
function frontMatterValueProblems(field, rule, value) {
  if (!rule.list) {
    if (Array.isArray(value)) return [`${field} takes one value, not a list`];
    return typeof value === 'string' ? [] : [`${field} must be a string`];
  }
  if (!Array.isArray(value) || value.length === 0) {
    return [`${field} must list at least one ${rule.list} — [${rule.list === 'audience' ? 'students, educators' : 'Kenya, Nigeria'}]; to remove the field, name it in unset`];
  }
  if (rule.list === 'audience') return audienceProblems(value).map((problem) => `${field}: ${problem}`);
  // validate-content's exact-country rule, word for word.
  const problems = [];
  const seen = new Set();
  for (const country of value) {
    if (typeof country !== 'string' || country.length < 3 || !/^[\p{L}][\p{L}\p{M} .’'-]*$/u.test(country)) {
      problems.push(`${field}: invalid exact country name ${JSON.stringify(country)}`);
    } else if (/^(global|worldwide|international)$/i.test(country)) {
      problems.push(`${field}: '${country}' is a scope, not an exact country — keep it in access_region`);
    } else if (seen.has(country.toLocaleLowerCase('en'))) {
      problems.push(`${field}: '${country}' is listed twice`);
    }
    if (typeof country === 'string') seen.add(country.toLocaleLowerCase('en'));
  }
  return problems;
}

export function opAdd(op, ws, ctx, out) {
  const shelf = ws.shelves.get(op.shelf);
  if (!shelf) {
    out.errors.push(`shelf '${op.shelf}' does not exist — name it as '<pillar>/<key>' (npm run hub -- fields lists them)`);
    return;
  }
  if (!isObject(op.row)) {
    out.errors.push('row must be the new record');
    return;
  }
  const row = structuredClone(op.row);
  row.kind ??= 'map-only';
  if (row.kind !== 'map-only') {
    out.errors.push("only map-only rows are added here — a hub row needs its docs page written first, by hand");
    return;
  }
  out.target = row.id;
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id)) {
    out.errors.push('row.id must be lower-case kebab-case');
    return;
  }
  for (const key of Object.keys(row)) {
    if (EDITORIAL_KEYS.has(key) && ctx.agent) out.errors.push(`an unattended agent may not set ${key}: Featured is an editorial judgement`);
    if (['status', 'replacedBy'].includes(key)) out.errors.push(`a new row cannot carry ${key}`);
  }
  if (Array.isArray(row.access?.audience) && row.access.audience.includes('anyone')) out.flags.add('eligibility');
  const proposedAdded = Object.hasOwn(op.row, 'added');
  row.added ??= ctx.today;
  if (ISO_DATE.test(row.added) && row.added > ctx.today) out.errors.push(`row.added ${row.added} is in the future`);

  // Already here? The same id with the same record is a repeat run.
  const existing = ws.rows.get(row.id);
  if (existing) {
    const mine = {...row};
    const theirs = {...existing.item};
    // A fact's quote stays in the proposal and is never written.
    if (Array.isArray(mine.facts)) mine.facts = mine.facts.map((fact) => (isObject(fact) ? Object.fromEntries(Object.entries(fact).filter(([key]) => key !== 'quote')) : fact));
    // A repeat run of a request that left `added` or the shared-domain list
    // to this module compares what it actually wrote.
    if (!proposedAdded) {
      delete mine.added;
      delete theirs.added;
    }
    if (mine.sharesDomainWith === 'auto') {
      delete mine.sharesDomainWith;
      delete theirs.sharesDomainWith;
    }
    if (existing.shelf === shelf && sameValue(mine, theirs)) {
      out.status = 'already';
      return;
    }
    out.errors.push(`id '${row.id}' is already a row on ${existing.shelf.pillar}/${existing.shelf.key} with different content — this is a duplicate, or an update`);
    return;
  }
  for (const problem of urlProblems(row.homepage)) out.errors.push(`row.homepage ${problem}`);
  for (const [kind, url] of Object.entries(isObject(row.links) ? row.links : {})) {
    for (const problem of urlProblems(url)) out.errors.push(`row.links.${kind} ${problem}`);
  }
  if (shelf.pillar === 'tools') reviewToolIntake(op, row, ws, ctx, out);
  // The one-row rules validate-landscape applies (repeated fact kinds,
  // lengths, costNote, region, open-source), said before apply has to roll a
  // whole request back over one of them. update, fact and verify meet the
  // same rules after every operation has run (row-rules.mjs, engine.mjs).
  out.errors.push(...rowRuleProblems(row, 'row.'));
  const acknowledged = new Map((op.notDuplicateOf ?? []).map((entry) => [entry.id, entry.reason]));
  // A course about ChatGPT matches ChatGPT by name; the tool it is about is
  // its subject, not a duplicate of it.
  for (const target of Array.isArray(row.about) ? row.about : []) acknowledged.set(target, 'the tool this row is about');
  const identity = identityFindings(ws, {id: row.id, name: row.name, homepage: row.homepage}, ctx, acknowledged);
  out.errors.push(...identity.errors);
  out.warnings.push(...identity.warnings);

  // The shared-domain declaration the validator requires, computed by the
  // same identity rule (plugins/lib/url-identity.js) when asked for.
  const members = identity.sameSite;
  if (row.sharesDomainWith === 'auto') {
    if (members.length === 0) delete row.sharesDomainWith;
    else {
      row.sharesDomainWith = members.length === 1 ? members[0] : members;
      out.flags.add('identity');
    }
  } else if (members.length && row.sharesDomainWith === undefined) {
    out.errors.push(`homepage shares ${identityOf(row.homepage)} with ${members.join(', ')} — if this is a distinct product set "sharesDomainWith": "auto"`);
  }

  // Evidence: every dated block the row carries, and (from an unattended agent) a quote for
  // each page it cites.
  const urls = new Set();
  for (const {where, block} of evidenceBlocks(row)) {
    for (const problem of urlProblems(block.url)) out.errors.push(`row.${where}.url ${problem}`);
    checkedDateProblems(block.checked, ctx, out, `row.${where}.checked`);
    urls.add(block.url);
  }
  if (!row.costEvidence) out.errors.push('row.costEvidence {url, checked} is required — the official page that settles the cost');
  // Each fact is its own claim, so from an unattended agent each carries its
  // own `quote` from the page it cites; --fetch checks it like any other, and
  // it stays in the proposal (canonicalRow writes kind, value, url and
  // checked). One unrelated quote once stood behind an invented fact
  // (2026-11-19).
  const facts = Array.isArray(row.facts) ? row.facts : [];
  facts.forEach((fact, index) => {
    if (!isObject(fact)) return;
    if (typeof fact.quote === 'string' && fact.quote.length > QUOTE_MAX) out.errors.push(`row.facts[${index}].quote is over ${QUOTE_MAX} characters`);
    if (ctx.agent && (typeof fact.quote !== 'string' || fact.quote.trim().length < 12)) {
      out.errors.push(`row.facts[${index}] (${fact.kind}) needs its own quote from an unattended agent: the words on ${fact.url} that say what this fact says, as facts[${index}].quote`);
    }
  });
  const quoted = new Set([...(op.evidence ?? []).map((entry) => entry?.url), ...facts.filter((fact) => isObject(fact) && typeof fact.quote === 'string').map((fact) => fact.url)]);
  for (const entry of op.evidence ?? []) {
    if (!isObject(entry)) continue;
    for (const problem of urlProblems(entry.url)) out.errors.push(`evidence url ${problem}`);
    if (typeof entry.quote === 'string' && entry.quote.length > QUOTE_MAX) out.errors.push(`a quote is over ${QUOTE_MAX} characters`);
  }
  if (ctx.agent) {
    for (const url of urls) if (!quoted.has(url)) out.errors.push(`no quote for ${url} — an unattended agent quotes every page it cites`);
  }
  const homeSite = siteOf(row.homepage);
  for (const url of urls) {
    if (homeSite && siteOf(url) !== homeSite) {
      out.warnings.push(`evidence ${url} is not on the homepage's site (${homeSite}) — confirm it is the provider's own page`);
      out.flags.add('new-evidence-site');
    }
  }

  out.flags.add('new-record');
  if (row.access) out.flags.add('eligibility');
  const placed = canonicalRow(row);
  shelf.shelf.items.push(placed);
  ws.rows.set(row.id, {id: row.id, item: placed, shelf});
  out.changes.push({file: shelf.rel, target: row.id, field: '(new row)', to: `${placed.name} — ${placed.summary}`});
  out.status = 'apply';
}

// ---- update ------------------------------------------------------------------

export function opUpdate(op, ws, ctx, out) {
  const row = needRow(ws, op.id, out);
  out.target = op.id;
  if (!row) return;
  const set = isObject(op.set) ? op.set : {};
  const unset = Array.isArray(op.unset) ? op.unset : [];
  for (const [field, value] of Object.entries(set)) {
    // JSON has no undefined, so a null here would be written as null.
    if (value === null) out.errors.push(`set.${field} is null — to remove a field, name it in unset: ["${field}"]`);
  }
  if (Object.keys(set).length === 0 && unset.length === 0) {
    out.errors.push('update needs set {field: value} or unset [field]');
    return;
  }
  if (row.item.kind === 'hub') return updateHub(op, row, set, unset, ws, ctx, out);

  const fields = [...Object.keys(set), ...unset];
  let evidence = null;
  const needsEvidence = fields.some((field) => {
    const rule = MAP_ONLY_FIELDS.get(field.startsWith('links.') ? 'links' : field);
    return field.startsWith('links.') || rule?.evidence || ctx.agent;
  });
  if (needsEvidence) evidence = readEvidence(op, ctx, out);
  if (evidence) noteEvidenceSite(evidence.url, row.item, null, out);

  const stamped = new Set();
  const plannedChanges = [];
  for (const field of fields) {
    const removing = !Object.hasOwn(set, field);
    if (REDIRECTED_FIELDS.has(field)) {
      out.errors.push(`${field}: ${REDIRECTED_FIELDS.get(field)}`);
      continue;
    }
    const isLink = /^links\.[a-z]+$/.test(field);
    const rule = isLink ? {evidence: 'linksChecked'} : MAP_ONLY_FIELDS.get(field);
    if (!rule) {
      out.errors.push(`${field} is not a field update may set (see MAP_ONLY_FIELDS in scripts/lib/change-requests/core.mjs)`);
      continue;
    }
    if (rule.human && ctx.agent) {
      out.errors.push(`an unattended agent may not change ${field}: ${rule.why}`);
      continue;
    }
    if (rule.flag) out.flags.add(rule.flag);
    // validate-landscape's https rule, said at plan: a javascript: or data:
    // homepage once reached apply.
    if ((field === 'homepage' || isLink) && !removing) {
      for (const problem of urlProblems(set[field])) out.errors.push(`${field} ${problem}`);
    }
    if (field === 'access.audience' && Array.isArray(set[field]) && set[field].includes('anyone')) {
      out.warnings.push("audience 'anyone' says there is no status gate at all — the quote must say so; a missing audience is never 'anyone'");
    }
    if (field === 'access.audience' && Array.isArray(set[field])) {
      const unknown = set[field].filter((value) => !AUDIENCE_VALUES.includes(value));
      if (unknown.length) out.errors.push(`access.audience: ${unknown.join(', ')} not in ${AUDIENCE_VALUES.join(', ')}`);
    }
    const current = getPath(row.item, field);
    const wanted = removing ? undefined : set[field];
    const verdict = guardedChange(field, current, wanted, op, out);
    if (verdict !== 'apply') continue;
    plannedChanges.push({field, current, wanted});
    if (rule.evidence) stamped.add(rule.evidence);
  }
  if (out.errors.length) return;
  if (plannedChanges.length === 0) {
    out.status = 'already';
    return;
  }
  for (const {field, current, wanted} of plannedChanges) {
    if (field.startsWith('links.')) {
      if (!isObject(row.item.links)) placeKey(row.item, 'links', {});
      if (wanted === undefined) delete row.item.links[field.slice(6)];
      else row.item.links[field.slice(6)] = wanted;
      if (Object.keys(row.item.links).length === 0) {
        delete row.item.links;
        delete row.item.linksChecked;
      }
    } else {
      setPath(row.item, field, wanted);
    }
    out.changes.push({file: row.shelf.rel, target: row.id, field, from: current, to: wanted});
  }
  for (const where of stamped) {
    if (where === 'linksChecked' && !row.item.links) continue;
    stampBlock(row.item, where, evidence, out, (field, from, to) => out.changes.push({file: row.shelf.rel, target: row.id, field, from, to}));
  }
  out.status = out.errors.length ? 'error' : 'apply';
}

export function updateHub(op, row, set, unset, ws, ctx, out) {
  const page = ws.pageOf(row);
  if (!page) {
    out.errors.push(`hub row '${row.id}' has no page at ${row.item.permalink}`);
    return;
  }
  const evidence = readEvidence(op, ctx, out);
  if (evidence) noteEvidenceSite(evidence.url, row.item, page, out);
  let text = ws.pageText(page);
  const fm = page.fm;
  const planned = [];
  const editorial = [];
  const links = [];
  for (const field of [...Object.keys(set), ...unset]) {
    // Typed product links belong to the shelf record even when the rest of
    // the product is backed by a docs page. They use the same stale-write
    // guards and evidence requirements as links on map-only records.
    const linkKind = field.startsWith('links.') ? field.slice(6) : null;
    if (HUB_LINK_KINDS.has(linkKind)) {
      const wanted = Object.hasOwn(set, field) ? set[field] : undefined;
      if (wanted !== undefined) for (const problem of urlProblems(wanted)) out.errors.push(`${field} ${problem}`);
      const current = getPath(row.item, field);
      if (guardedChange(field, current, wanted, op, out) === 'apply') links.push({field, current, wanted});
      continue;
    }
    // Featured lives on the shelf row for hub rows too, not on the page.
    if (EDITORIAL_KEYS.has(field)) {
      out.flags.add('editorial');
      if (ctx.agent) {
        out.errors.push(`an unattended agent may not change ${field}: Featured is an editorial judgement`);
        continue;
      }
      const wanted = Object.hasOwn(set, field) ? set[field] : undefined;
      if (guardedChange(field, row.item[field], wanted, op, out) === 'apply') editorial.push({field, current: row.item[field], wanted});
      continue;
    }
    const rule = HUB_FIELDS.get(field);
    if (!rule) {
      out.errors.push(`${field}: on a hub row, update names one of its page's front-matter keys: ${[...HUB_FIELDS.keys()].join(', ')} (status and deadline: op 'lifecycle'; last_checked: op 'verify')`);
      continue;
    }
    if (rule.human && ctx.agent) {
      out.errors.push(`an unattended agent may not change ${field}: ${rule.why}`);
      continue;
    }
    if (rule.flag) out.flags.add(rule.flag);
    const wanted = Object.hasOwn(set, field) ? set[field] : undefined;
    if (wanted !== undefined) {
      const problems = frontMatterValueProblems(field, rule, wanted);
      if (problems.length) {
        out.errors.push(...problems);
        continue;
      }
    }
    if (field === 'source') {
      for (const problem of urlProblems(wanted)) out.errors.push(`source ${problem}`);
    }
    const verdict = guardedChange(field, fm[field], wanted, op, out);
    if (verdict === 'apply') planned.push({field, rule, current: fm[field], wanted});
  }
  if (links.length && evidence && row.item.linksChecked > evidence.checked) {
    out.errors.push(`linksChecked was checked ${row.item.linksChecked}, later than this evidence (${evidence.checked}) — a newer check exists`);
  }
  if (out.errors.length) return;
  if (planned.length === 0 && editorial.length === 0 && links.length === 0) {
    out.status = 'already';
    return;
  }
  for (const {field, current, wanted} of editorial) {
    if (wanted === undefined) delete row.item[field];
    else placeKey(row.item, field, wanted);
    out.changes.push({file: row.shelf.rel, target: row.id, field, from: current, to: wanted});
  }
  for (const {field, current, wanted} of links) {
    if (!isObject(row.item.links)) placeKey(row.item, 'links', {});
    const kind = field.slice(6);
    if (wanted === undefined) delete row.item.links[kind];
    else row.item.links[kind] = wanted;
    out.changes.push({file: row.shelf.rel, target: row.id, field, from: current, to: wanted});
  }
  if (links.length) {
    if (!Object.keys(row.item.links).length) {
      delete row.item.links;
      delete row.item.linksChecked;
    } else {
      stampBlock(row.item, 'linksChecked', evidence, out, (field, from, to) => out.changes.push({file: row.shelf.rel, target: row.id, field, from, to}));
    }
  }
  if (planned.length === 0) {
    out.status = 'apply';
    return;
  }
  for (const {field, rule, current, wanted} of planned) {
    text = setFrontMatter(text, field, wanted ?? null);
    out.changes.push({file: page.rel, target: row.id, field: `front matter ${field}`, from: current, to: wanted});
    if (field === 'cost' && Array.isArray(fm.tags) && typeof current === 'string' && fm.tags.includes(current)) {
      // CONTRIBUTING.md: the tag matching `cost` is mandatory.
      const tags = fm.tags.map((tag) => (tag === current ? wanted : tag));
      text = setFrontMatter(text, 'tags', tags);
      out.changes.push({file: page.rel, target: row.id, field: 'front matter tags', from: fm.tags, to: tags});
    }
    if (rule.source && evidence) {
      const wantedSource = evidence.url === fm.source ? null : evidence.url;
      if ((fm[rule.source] ?? null) !== wantedSource) {
        text = setFrontMatter(text, rule.source, wantedSource, {after: field});
        out.changes.push({file: page.rel, target: row.id, field: `front matter ${rule.source}`, from: fm[rule.source], to: wantedSource ?? undefined});
      }
    }
    if (typeof current === 'string' && current.length >= 4 && pageBody(text).includes(current)) {
      out.warnings.push(`${page.rel}: the page body still says '${current}' — re-read the prose; front matter is not the whole page`);
    }
  }
  out.warnings.push(`${page.rel}: last_checked is unchanged — it means the whole page was re-read; use op 'verify' when it was`);
  ws.setPageText(page, text);
  out.status = 'apply';
}

// ---- fact --------------------------------------------------------------------

export function opFact(op, ws, ctx, out) {
  const row = needRow(ws, op.id, out);
  out.target = op.id;
  if (!row) return;
  if (row.item.kind !== 'map-only') {
    out.errors.push('a hub row keeps its facts in its page prose — edit the page');
    return;
  }
  if (!FACT_KINDS.has(op.kind)) {
    out.errors.push(`kind must be one of ${[...FACT_KINDS].join(', ')}`);
    return;
  }
  if (op.value !== null && (typeof op.value !== 'string' || op.value.trim().length < 12)) {
    out.errors.push('value must be the fact as a full sentence (or null to remove the fact)');
  } else if (typeof op.value === 'string' && op.value.length > FACT_MAX) {
    out.errors.push(`value is ${op.value.length} characters; validate-landscape allows ${FACT_MAX} — say less, or split it into another kind`);
  }
  if (op.expect !== null && op.expect !== undefined && typeof op.expect !== 'string') {
    out.errors.push('expect must be the current fact text, or null to add a new fact');
  }
  const evidence = readEvidence(op, ctx, out);
  if (out.errors.length) return;
  noteEvidenceSite(evidence.url, row.item, null, out);
  if (['eligibility', 'region'].includes(op.kind)) out.flags.add('eligibility');
  if (op.kind === 'deadline') out.flags.add('lifecycle');
  if (op.kind === 'benefit') out.flags.add('benefit');
  const facts = row.item.facts ?? [];
  const sameKind = facts.filter((fact) => fact.kind === op.kind);
  if (op.value !== null && sameKind.some((fact) => fact.value === op.value)) {
    out.status = 'already';
    return;
  }
  if (op.expect === null || op.expect === undefined) {
    if (op.value === null) {
      out.errors.push('nothing to do: expect and value are both null');
      return;
    }
    // validate-landscape: one fact per kind on a row.
    if (sameKind.length) {
      out.errors.push(`already has a ${op.kind} fact — replace it: expect ${show(sameKind[0].value)}`);
      return;
    }
    facts.push({kind: op.kind, value: op.value, url: evidence.url, checked: evidence.checked});
    placeKey(row.item, 'facts', facts);
    out.changes.push({file: row.shelf.rel, target: row.id, field: `facts (${op.kind})`, to: op.value});
    out.status = 'apply';
    return;
  }
  const index = facts.findIndex((fact) => fact.kind === op.kind && fact.value === op.expect);
  if (index === -1) {
    if (op.value === null && !sameKind.some((fact) => fact.value === op.expect)) {
      out.status = 'already';
      return;
    }
    out.errors.push(`no ${op.kind} fact reads exactly ${show(op.expect)} — it changed since this proposal was written (current: ${sameKind.map((fact) => show(fact.value)).join(' | ') || 'none'})`);
    return;
  }
  if (facts[index].checked > evidence.checked) {
    out.errors.push(`that fact was checked ${facts[index].checked}, later than this evidence (${evidence.checked})`);
    return;
  }
  if (op.value === null) {
    if (typeof op.reason !== 'string' || op.reason.length < 12) {
      out.errors.push('removing a fact needs a reason');
      return;
    }
    facts.splice(index, 1);
    out.changes.push({file: row.shelf.rel, target: row.id, field: `facts (${op.kind})`, from: op.expect, to: undefined});
  } else {
    facts[index] = {kind: op.kind, value: op.value, url: evidence.url, checked: evidence.checked};
    out.changes.push({file: row.shelf.rel, target: row.id, field: `facts (${op.kind})`, from: op.expect, to: op.value});
  }
  out.status = 'apply';
}

// ---- lifecycle -----------------------------------------------------------------

export function opLifecycle(op, ws, ctx, out) {
  const row = needRow(ws, op.id, out);
  out.target = op.id;
  if (!row) return;
  if (!LIFECYCLES.has(op.to)) {
    out.errors.push(`to must be one of ${[...LIFECYCLES].join(', ')}`);
    return;
  }
  out.flags.add('lifecycle');
  const evidence = readEvidence(op, ctx, out);
  if (DATED_LIFECYCLES.has(op.to) && !(typeof op.date === 'string' && ISO_DATE.test(op.date))) {
    out.errors.push(`to '${op.to}' needs date: the LAST day anyone can still submit (YYYY-MM-DD)`);
  }
  if (!DATED_LIFECYCLES.has(op.to) && op.date !== undefined && op.to !== 'cohort') {
    out.errors.push(`to '${op.to}' carries no date — a passed window is 'check' with the date removed`);
  }
  if (DATED_LIFECYCLES.has(op.to) && typeof op.date === 'string' && op.date < ctx.today) {
    out.errors.push(`date ${op.date} has already passed — a passed window is 'check', not '${op.to}'`);
  }
  if (op.to !== 'open' && (typeof op.note !== 'string' || op.note.trim().length < 12)) {
    out.errors.push(`to '${op.to}' needs note: what a reader finds today, in the present tense`);
  }
  if (op.replacedBy !== undefined && op.to !== 'retired') out.errors.push('replacedBy is only for to: retired');
  if (op.replacedBy !== undefined) {
    const successor = needRow(ws, op.replacedBy, out, {live: true});
    if (successor && successor.id === row.id) out.errors.push('a row cannot replace itself');
  }
  if (out.errors.length) return;
  // Retiring takes a row's Featured mark, suggested starts, overview slot and
  // Navigator picks with it (retireExtras), and reopening never puts them
  // back: an agent's retire-then-reopen once stripped them from a row that
  // stayed open (2026-11-19). They are a person's choices, and so is retiring
  // a row that carries one.
  if (ctx.agent && op.to === 'retired') {
    const signals = editorialSignals(row, ws);
    if (signals.length) {
      out.errors.push(`an unattended agent may not retire a row that carries an editorial choice (${signals.join(', ')}): retiring removes it — leave it for a person with what you found`);
      return;
    }
  }
  if (evidence) noteEvidenceSite(evidence.url, row.item, ws.pageOf(row), out);
  if (row.item.kind === 'hub') return lifecycleHub(op, row, evidence, ws, ctx, out);

  const item = row.item;
  const wanted = {
    lifecycle: op.to,
    lifecycleDate: DATED_LIFECYCLES.has(op.to) || (op.to === 'cohort' && op.date) ? op.date : undefined,
    lifecycleNote: op.note ?? undefined,
    replacedBy: op.replacedBy,
  };
  const unchanged = Object.entries(wanted).every(([key, value]) => sameValue(item[key], value));
  if (unchanged && (op.to === 'open' ? !item.lifecycleEvidence : item.lifecycleEvidence?.checked >= evidence.checked)) {
    out.status = 'already';
    return;
  }
  if (isObject(op.expect) && Object.hasOwn(op.expect, 'lifecycle') && op.expect.lifecycle !== item.lifecycle) {
    out.errors.push(`expected lifecycle ${show(op.expect.lifecycle)}, found ${show(item.lifecycle)} — it changed since this proposal was written`);
    return;
  }
  if (item.lifecycleEvidence?.checked > evidence.checked) {
    out.errors.push(`lifecycleEvidence was checked ${item.lifecycleEvidence.checked}, later than this evidence`);
    return;
  }
  for (const [key, value] of Object.entries(wanted)) {
    if (sameValue(item[key], value)) continue;
    out.changes.push({file: row.shelf.rel, target: row.id, field: key, from: item[key], to: value});
    if (value === undefined) delete item[key];
    else placeKey(item, key, value);
  }
  if (op.to === 'open') {
    // validate-landscape: lifecycleEvidence backs a non-open claim, and an
    // open row has none to back. The page read today stays in the request.
    if (item.lifecycleEvidence) {
      out.changes.push({file: row.shelf.rel, target: row.id, field: 'lifecycleEvidence', from: item.lifecycleEvidence, to: undefined});
      delete item.lifecycleEvidence;
    }
  } else {
    stampBlock(item, 'lifecycleEvidence', evidence, out, (field, from, to) => out.changes.push({file: row.shelf.rel, target: row.id, field, from, to}));
  }
  if (op.to === 'retired') retireExtras(row, ws, out);
  out.status = 'apply';
}

/** The editorial choices a row carries, which retireExtras would remove. */
export function editorialSignals(row, ws) {
  const signals = [];
  if ([...EDITORIAL_KEYS].some((key) => Object.hasOwn(row.item, key))) signals.push('Featured');
  if (row.shelf.shelf.overview?.includes(row.id)) signals.push('a category overview slot');
  if ((row.shelf.shelf.intents?.groups ?? []).some((group) => Array.isArray(group.starts) && group.starts.includes(row.id))) signals.push('a suggested starting point');
  const picks = ws.exists('data/navigator-picks.json') ? ws.json('data/navigator-picks.json') : null;
  if (['needs', 'audiences'].some((block) => Object.values(picks?.[block] ?? {}).some((list) => Array.isArray(list) && list.includes(row.id)))) signals.push('an Opportunity Navigator pick');
  return signals;
}

/** What retiring a row takes with it, by the repo's own rules: a tombstone
 * cannot be Featured (validate-landscape), and neither a route nor the
 * Navigator's picks can start at a row the catalogue has withdrawn
 * (CONTRIBUTING.md, "Supersede"). The row itself, its id and every address
 * it answers to stay. */
export function retireExtras(row, ws, out) {
  const item = row.item;
  if (row.shelf.shelf.overview?.includes(row.id)) {
    const before = row.shelf.shelf.overview;
    row.shelf.shelf.overview = before.filter((id) => id !== row.id);
    out.changes.push({file: row.shelf.rel, target: row.id, field: 'overview', from: before, to: row.shelf.shelf.overview});
  }
  for (const key of EDITORIAL_KEYS) {
    if (Object.hasOwn(item, key)) {
      out.changes.push({file: row.shelf.rel, target: row.id, field: key, from: item[key], to: undefined});
      delete item[key];
    }
  }
  // The Navigator's editorial picks name Featured rows only.
  const picks = ws.exists('data/navigator-picks.json') ? ws.json('data/navigator-picks.json') : null;
  for (const block of ['needs', 'audiences']) {
    for (const [key, list] of Object.entries(picks?.[block] ?? {})) {
      if (!Array.isArray(list) || !list.includes(row.id)) continue;
      picks[block][key] = list.filter((id) => id !== row.id);
      out.changes.push({file: 'data/navigator-picks.json', target: row.id, field: `${block}.${key}`, from: list, to: picks[block][key]});
    }
  }
  for (const group of row.shelf.shelf.intents?.groups ?? []) {
    if (Array.isArray(group.starts) && group.starts.includes(row.id)) {
      const before = [...group.starts];
      group.starts = group.starts.filter((id) => id !== row.id);
      if (group.starts.length === 0) delete group.starts;
      out.changes.push({file: row.shelf.rel, target: row.id, field: `intents '${group.key}' starts`, from: before, to: group.starts});
    }
  }
}

/** Whether an ISO instant falls on calendar day `day` somewhere on Earth,
 * from 00:00 at UTC+14 to midnight at UTC-12. A deadline dated in the
 * provider's own zone keeps its instant though UTC has moved on: 23:59
 * Pacific on 2026-07-26 is 2026-07-27T06:59:00Z. */
function instantFallsOnDay(instant, day) {
  const at = Date.parse(String(instant));
  const midnight = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(at) || Number.isNaN(midnight)) return false;
  return at >= midnight - 14 * 3_600_000 && at < midnight + 36 * 3_600_000;
}

export function lifecycleHub(op, row, evidence, ws, ctx, out) {
  const page = ws.pageOf(row);
  const fm = page.fm;
  let text = ws.pageText(page);
  // access_deadline is the page's "When" line, a map row's lifecycleDate and
  // lifecycleNote in one field: the date for a dated lifecycle, otherwise the
  // request's note in words (validate-content allows prose but for
  // 'deadline'). Writing only dates here once deleted "Between rounds: …".
  const deadline = DATED_LIFECYCLES.has(op.to) ? op.date : null;
  const when = deadline ?? (op.note?.trim() || null);
  const sameStatus = fm.access_status === op.to;
  const current = typeof fm.access_deadline === 'string' ? fm.access_deadline : null;
  const sameWhen = deadline ? current?.slice(0, 10) === deadline : current === when;
  // access_deadline_utc is the exact instant beside that line, and no
  // operation writes it. One that does not fall on the deadline's day in any
  // time zone is an earlier round's, and with no date it describes nothing:
  // NLnet kept "2026-11-03T11:00:00Z" beside 2027-01-03, so the freshness
  // report called an open window passed, and re-applying the date was a
  // no-op that could not repair it (2026-11-28).
  const staleUtc = Boolean(fm.access_deadline_utc) && !(deadline && instantFallsOnDay(fm.access_deadline_utc, deadline));
  if (sameStatus && sameWhen && !staleUtc && (op.access === undefined || op.access === fm.access)) {
    out.status = 'already';
    return;
  }
  if (isObject(op.expect) && Object.hasOwn(op.expect, 'lifecycle') && op.expect.lifecycle !== fm.access_status) {
    out.errors.push(`expected access_status ${show(op.expect.lifecycle)}, found ${show(fm.access_status)}`);
    return;
  }
  text = setFrontMatter(text, 'access_status', op.to);
  out.changes.push({file: page.rel, target: row.id, field: 'front matter access_status', from: fm.access_status, to: op.to});
  if (!sameWhen) {
    text = setFrontMatter(text, 'access_deadline', when, {after: 'access_status'});
    out.changes.push({file: page.rel, target: row.id, field: 'front matter access_deadline', from: fm.access_deadline, to: when ?? undefined});
    const wantedSource = when && evidence.url !== fm.source ? evidence.url : null;
    if ((fm.access_deadline_source ?? null) !== wantedSource) {
      text = setFrontMatter(text, 'access_deadline_source', wantedSource, {after: 'access_deadline'});
    }
  }
  if (staleUtc) {
    text = setFrontMatter(text, 'access_deadline_utc', null);
    out.changes.push({file: page.rel, target: row.id, field: 'front matter access_deadline_utc', from: fm.access_deadline_utc, to: undefined});
  }
  if (typeof op.access === 'string') {
    text = setFrontMatter(text, 'access', op.access);
    out.changes.push({file: page.rel, target: row.id, field: 'front matter access', from: fm.access, to: op.access});
  } else {
    out.warnings.push(`${page.rel}: the page's access sentence and body are prose — pass access: "<new sentence>" or edit the page so it says what op.note says`);
  }
  if (op.to === 'retired') {
    if (op.replacedBy) {
      placeKey(row.item, 'replacedBy', op.replacedBy);
      out.changes.push({file: row.shelf.rel, target: row.id, field: 'replacedBy', to: op.replacedBy});
    }
    retireExtras(row, ws, out);
  }
  ws.setPageText(page, text);
  out.status = 'apply';
}

// ---- connect / disconnect ------------------------------------------------------

export function opConnect(op, ws, ctx, out, connect) {
  if (op.relation === 'about') {
    out.target = `${op.from} → ${op.to}`;
    const from = needRow(ws, op.from, out);
    const to = needRow(ws, op.to, out, {live: connect});
    if (!from || !to) return;
    out.flags.add('relationship');
    if (from.shelf.pillar !== 'resources') out.errors.push(`'${op.from}' is on ${from.shelf.pillar}; about is written on the Resources row that teaches or measures a tool`);
    if (to.shelf.pillar !== 'tools') out.errors.push(`'${op.to}' is on ${to.shelf.pillar}; about names a Tools row`);
    if (connect) readEvidence(op, ctx, out, {required: ctx.agent, stamp: false});
    else if (typeof op.reason !== 'string' || op.reason.length < 12) out.errors.push('disconnect needs a reason');
    if (out.errors.length) return;
    const about = Array.isArray(from.item.about) ? from.item.about : [];
    const has = about.includes(op.to);
    if (has === connect) {
      out.status = 'already';
      return;
    }
    const next = connect ? [...about, op.to] : about.filter((id) => id !== op.to);
    if (next.length > 3) {
      out.errors.push(`'${op.from}' would be about ${next.length} tools; at most 3 — about means specifically about`);
      return;
    }
    if (next.length) placeKey(from.item, 'about', next);
    else delete from.item.about;
    out.changes.push({file: from.shelf.rel, target: from.id, field: 'about', from: about.length ? about : undefined, to: next.length ? next : undefined});
    out.status = 'apply';
    return;
  }
  if (op.relation === 'works') {
    out.target = `${op.person} → ${op.row}`;
    const doc = ws.people();
    const person = doc.people.find((p) => p.id === op.person);
    if (!person) out.errors.push(`no person has id '${op.person}' — run npm run landscape:find -- person:${op.person}`);
    const row = needRow(ws, op.row, out);
    if (!person || !row) return;
    out.flags.add('relationship');
    if (connect) readEvidence(op, ctx, out, {required: ctx.agent, stamp: false});
    else if (typeof op.reason !== 'string' || op.reason.length < 12) out.errors.push('disconnect needs a reason');
    if (out.errors.length) return;
    const works = Array.isArray(person.works) ? person.works : [];
    const has = works.includes(op.row);
    if (has === connect) {
      out.status = 'already';
      return;
    }
    const next = connect ? [...works, op.row] : works.filter((id) => id !== op.row);
    if (next.length) person.works = next;
    else delete person.works;
    out.changes.push({file: 'data/people.json', target: person.id, field: 'works', from: works.length ? works : undefined, to: next.length ? next : undefined});
    out.warnings.push("works means the row's own source names this person as its author, host or lead — validate:people checks one of their links is the work's own page");
    out.status = 'apply';
    return;
  }
  out.errors.push("relation must be 'about' (a resource is specifically about a tool) or 'works' (a person made a row)");
}

// ---- verify ----------------------------------------------------------------------

export function opVerify(op, ws, ctx, out) {
  const row = needRow(ws, op.id, out);
  out.target = op.id;
  if (!row) return;
  checkedDateProblems(op.checked, ctx, out, 'checked');
  const urls = Array.isArray(op.urls) ? op.urls : [];
  if (urls.length === 0) out.errors.push('urls must list every page you re-read');
  for (const url of urls) for (const problem of urlProblems(url)) out.errors.push(`urls: ${problem}`);
  const quotes = new Map((op.quotes ?? []).filter(isObject).map((q) => [q.url, q.quote]));
  // A quote is from a page this verify re-read; --fetch requests each one,
  // so a quote naming any other address was a request to fetch it.
  const reread = new Set(urls.map((url) => accountIdentity(url)));
  (Array.isArray(op.quotes) ? op.quotes : []).forEach((entry, index) => {
    if (isObject(entry) && !reread.has(accountIdentity(String(entry.url)))) out.errors.push(`quotes[${index}].url must be one of the urls this verify re-read (${urls.join(', ')})`);
  });
  if (ctx.agent) {
    for (const url of urls) if (typeof quotes.get(url) !== 'string' || quotes.get(url).length < 12) out.errors.push(`no quote for ${url} — an unattended agent shows what the page still says`);
  }
  if (out.errors.length) return;
  const read = new Set(urls.map((url) => accountIdentity(url)));

  if (row.item.kind === 'hub') {
    const page = ws.pageOf(row);
    const fm = page.fm;
    const needed = ['source', 'cost_source', 'access_region_source', 'access_account_source', 'access_deadline_source']
      .map((key) => fm[key]).filter(Boolean);
    const missing = needed.filter((url) => !read.has(accountIdentity(url)));
    if (missing.length) {
      out.errors.push(`last_checked says the whole page was re-read; these pages it cites were not: ${missing.join(', ')}`);
      return;
    }
    if (typeof fm.last_checked === 'string' && fm.last_checked >= op.checked) {
      out.status = 'already';
      return;
    }
    ws.setPageText(page, setFrontMatter(ws.pageText(page), 'last_checked', op.checked));
    out.changes.push({file: page.rel, target: row.id, field: 'front matter last_checked', from: fm.last_checked, to: op.checked});
    out.warnings.push(`${page.rel}: re-read the body too — last_checked covers the URL, the cost and the access route`);
    out.status = 'apply';
    return;
  }

  let matched = 0;
  let moved = 0;
  for (const {where, block} of evidenceBlocks(row.item)) {
    if (!read.has(accountIdentity(block.url))) continue;
    matched += 1;
    if (block.checked >= op.checked) continue;
    out.changes.push({file: row.shelf.rel, target: row.id, field: `${where}.checked`, from: block.checked, to: op.checked});
    block.checked = op.checked;
    moved += 1;
  }
  const links = Object.values(row.item.links ?? {});
  if (links.length && links.every((url) => read.has(accountIdentity(url)))) {
    matched += 1;
    if (!(row.item.linksChecked >= op.checked)) {
      out.changes.push({file: row.shelf.rel, target: row.id, field: 'linksChecked', from: row.item.linksChecked, to: op.checked});
      row.item.linksChecked = op.checked;
      moved += 1;
    }
  }
  if (matched === 0) {
    out.errors.push(`none of these URLs is evidence on '${row.id}' — it cites ${evidenceBlocks(row.item).map(({block}) => block.url).filter((u, i, a) => a.indexOf(u) === i).join(', ')}`);
    return;
  }
  out.status = moved ? 'apply' : 'already';
}

// ---- watch -------------------------------------------------------------------------

export function opWatch(op, ws, ctx, out) {
  out.target = op.name;
  if (typeof op.name !== 'string' || op.name.length < 3) out.errors.push('name is required');
  for (const problem of urlProblems(op.url)) out.errors.push(`url ${problem}`);
  if (typeof op.next_check !== 'string' || !/^\d{4}-\d{2}$/.test(op.next_check)) out.errors.push('next_check must be YYYY-MM');
  else if (op.next_check < ctx.today.slice(0, 7)) out.errors.push(`next_check ${op.next_check} has already passed`);
  if (typeof op.note !== 'string' || op.note.length < 20) out.errors.push('note must say what was checked and what would make it catalogue-ready');
  if (out.errors.length) return;
  const list = ws.watchlist();
  const identity = accountIdentity(op.url);
  const existing = list.items.find((item) => accountIdentity(item.url) === identity);
  if (existing) {
    if (existing.next_check === op.next_check && existing.note === op.note) {
      out.status = 'already';
      return;
    }
    out.errors.push(`the watchlist already has ${existing.name} at this URL (next_check ${existing.next_check}) — update it by hand`);
    return;
  }
  list.items.push({name: op.name, url: op.url, next_check: op.next_check, note: op.note});
  out.changes.push({file: 'data/watchlist.json', target: op.name, field: '(new watchlist item)', to: `${op.next_check}: ${op.note}`});
  out.status = 'apply';
}

export const HANDLERS = {
  add: opAdd,
  update: opUpdate,
  fact: opFact,
  lifecycle: opLifecycle,
  connect: (op, ws, ctx, out) => opConnect(op, ws, ctx, out, true),
  disconnect: (op, ws, ctx, out) => opConnect(op, ws, ctx, out, false),
  verify: opVerify,
  watch: opWatch,
};

/** Checks that need every operation done first. */
