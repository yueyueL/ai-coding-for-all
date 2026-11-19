import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {apply, localToday, openWorkspace, plan, sameValue, snapshot} from './lib/change-requests/index.mjs';
import {copyRepository} from './lib/repo-copy.mjs';

const copy = copyRepository(path.join(import.meta.dirname, '..'), 'hub-restore-');
try {
  const {root, git} = copy;
  const today = localToday();
  const ws = openWorkspace(root);
  const manifest = ws.json('data/logos-manifest.json');
  const overrides = ws.json('data/logo-overrides.json');
  const simple = ws.json('data/logo-simple-icons-aliases.json').aliases;
  const brands = ws.json('data/logo-brand-aliases.json').groups;
  const request = (op, kind = 'human') => ({version: 1, id: 'test-same-product-restoration', title: 'Restore an erroneously removed utility', actor: {kind, name: 'test'}, operations: [op]});
  let row, removePlan;
  for (const candidate of ws.rows.values()) {
    if (candidate.shelf.pillar !== 'tools' || candidate.item.kind !== 'map-only' || candidate.item.landmark || !manifest.items.some((logo) => logo.slug === candidate.id)) continue;
    if (overrides[candidate.id] || simple[candidate.id] || brands.some((group) => group.asset === candidate.id || group.items.includes(candidate.id))) continue;
    const attempted = plan(request({op: 'remove', id: candidate.id, reason: 'Test mistaken removal of a documented supporting utility.'}), root);
    if (attempted.ok) {row = candidate; removePlan = attempted; break;}
  }
  assert.ok(row, 'a removable unfeatured map-only tool with an independent logo exists');
  const original = structuredClone(row.item);
  const originalLogo = manifest.items.find((logo) => logo.slug === row.id);
  const logoPath = path.join(root, 'static/logos', originalLogo.file);
  const originalBytes = fs.readFileSync(logoPath);
  const revision = git('rev-parse', 'HEAD').trim();
  const removed = apply(removePlan, root, {validate: false});
  assert.equal(removed.status, 'applied');
  assert.equal(fs.existsSync(logoPath), false);
  const expectRetired = JSON.parse(fs.readFileSync(path.join(root, 'data/retired-ids.json'))).landscape[row.id];
  const evidence = {url: original.homepage, checked: today, quote: 'The documented scripting workflow supports repeatable development tasks.'};
  const op = {
    op: 'restore', id: row.id, shelf: `${row.shelf.pillar}/${row.shelf.key}`, fromRevision: revision, expectRetired,
    row: {...original, summary: 'A local supporting utility with a documented scripting workflow for repeatable development tasks.'},
    reason: 'Correct a mistaken scope removal after reading the official scripting and installation documentation.', evidence: [evidence],
    assessment: {kind: 'supporting-utility', useCase: 'Developers automate the documented asset-processing task in a local workflow.', support: 'The provider supplies setup documentation and scripting examples; this is not a future maintenance guarantee.', comparedWith: [], distinction: 'The documented asset pipeline is distinct from a general coding assistant or a hosted model service.', inclusion: 'Keep its concrete developer workflow in the complete directory, without Featured or a starting-route assignment.', evidence: [evidence]},
  };
  const prepared = plan(request(op), root);
  assert.equal(prepared.ok, true, prepared.errors.join('\n'));
  assert.ok(prepared.binary.some((file) => file.op === 'restore' && file.to === `static/logos/${originalLogo.file}`));
  const refused = (mutate, pattern, kind = 'human') => {
    const altered = structuredClone(op);
    mutate(altered);
    const result = plan(request(altered, kind), root);
    assert.equal(result.ok, false);
    assert.equal(result.files.length, 0);
    assert.equal(result.binary.length, 0);
    assert.match(result.errors.join('\n'), pattern);
  };
  refused(() => {}, /human-directed/, 'agent');
  refused((x) => {x.fromRevision = 'HEAD';}, /40-character/);
  refused((x) => {x.fromRevision = '0'.repeat(40);}, /cannot read the original/);
  refused((x) => {x.shelf = '../outside';}, /canonical shelf/);
  refused((x) => {x.sourcePath = '/etc/passwd';}, /unknown restore field/);
  refused((x) => {x.id = 'unrelated-product'; x.row.id = x.id;}, /original map-only/);
  refused((x) => {x.row.homepage = 'https://unrelated.example.org/';}, /original homepage/);
  refused((x) => {x.row.name = 'A different product';}, /original name/);
  refused((x) => {x.row.added = today; if (x.row.added === original.added) x.row.added = '2000-01-01';}, /original added/);
  refused((x) => {x.expectRetired.reason += ' stale';}, /exactly match/);
  refused((x) => {x.expectRetired.replacedBy = 'successor';}, /successor/);
  refused((x) => {delete x.evidence;}, /dated official evidence/);
  refused((x) => {delete x.assessment;}, /assessment/);
  refused((x) => {x.row.landmark = true;}, /does not grant/);
  const ordinaryAdd = {...op, op: 'add'};
  assert.equal(plan(request(ordinaryAdd), root).ok, false, 'ordinary add still refuses a retired identity');

  const before = snapshot(root);
  const crashed = apply(prepared, root, {validate: false, failAfterWrite: true});
  assert.equal(crashed.status, 'rolled-back');
  assert.equal(fs.existsSync(logoPath), false, 'rollback removes the restored binary');
  assert.ok(sameValue([...snapshot(root)].map(([file, bytes]) => [file, bytes.toString('base64')]), [...before].map(([file, bytes]) => [file, bytes.toString('base64')])), 'a crash preserves the complete pre-restoration snapshot');
  assert.equal(apply(prepared, root, {validate: false}).status, 'applied');
  assert.deepEqual(fs.readFileSync(logoPath), originalBytes, 'the original logo bytes are restored');
  const replay = plan(request(op), root);
  assert.equal(replay.ok, true, replay.errors.join('\n'));
  assert.equal(replay.outcomes[0].status, 'already');
  assert.equal(replay.files.length, 0);
  refused((x) => {x.row.summary = 'A different live record must never be overwritten by replaying a historical restoration.';}, /live id already exists/);
  const restoredWs = openWorkspace(root);
  assert.equal(restoredWs.registry.landscape.has(row.id), false);
  assert.equal(restoredWs.rows.get(row.id).item.added, original.added);
  assert.equal(restoredWs.rows.get(row.id).item.landmark, undefined);
  console.log('Record restoration tests passed: fixed-revision identity, exact registry guard, intake/evidence, unchanged add refusal, binary restoration/rollback and strict replay, with 15 refusal controls.');
} finally { copy.cleanup(); }
