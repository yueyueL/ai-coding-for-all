// One run on the pinned base. No credentials, writes to the runner only.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';

const tmp = process.env.RUNNER_TEMP;
const input = JSON.parse(readFileSync(new URL('./requests.json', import.meta.url)));
const out = join(tmp, 'review-output');
mkdirSync(out);
const run = (cmd, args) => execFileSync(cmd, args, {encoding: 'utf8', maxBuffer: 64*1024*1024, stdio: ['ignore','pipe','pipe']});
const hub = (...args) => run('node', ['scripts/hub.mjs', ...args]);
const memory = ['--pending', join(tmp,'pending.json')];
const git = (...args) => run('git', args);
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const requests = [];
hub('model');
hub('worklist', ...memory);
for (const r of input) {
  try {
    for (const task of r.tasks || []) hub('brief', task, ...memory);
    for (const op of r.operations) {
      if (op.op !== 'add') continue;
      const scan = JSON.parse(hub('duplicates','--name',op.row.name,'--url',op.row.homepage,...memory));
      console.log('Duplicates', r.id, scan.verdict, JSON.stringify([scan.errors,scan.warnings]).slice(0,600));
      if (scan.verdict === 'PRESENT') throw Error('Already present');
      hub('fields',op.shelf);
    }
    const path = join(tmp, r.id+'.json');
    save(path,r);
    hub('plan',path,'--fetch',...memory);
    console.log('Planned',r.id);
    requests.push(r);
  } catch (e) {
    console.log('Deferred', r.id, JSON.stringify([e.stdout?.slice(-1100),e.stderr?.slice(-500),e.message.slice(0,220)]));
  }
}
const group = {version: 1, id:'2026-12-12-learning-and-access', title:'Update learning resources, application windows and developer access', actor:input[0].actor,
  rationale:'Check time-sensitive opportunities first and add learning resources with provider-documented access. Each included record passed its own source and duplicate checks before planning this batch.',
  tasks:[],operations:[]};
for (const r of requests) {
  if (group.operations.length+r.operations.length>25) {console.log('Outside batch limit',r.id);continue;}
  group.tasks.push(...(r.tasks||[]));
  group.operations.push(...r.operations);
}
if (group.tasks.length===0) delete group.tasks;
assert(group.operations.length);
const rel = 'maintenance/requests/'+group.id+'.json';
save(rel,group);
const receipt = join(out,'receipt.json');
try {
  hub('plan',rel,'--fetch',...memory);
  hub('apply',rel,'--fetch',...memory,'--receipt',receipt);
  run('npm',['run','-s','readme:landscape']);
} catch (e) {
  console.log('Refusal',JSON.stringify([e.stdout?.slice(-5000),e.stderr?.slice(-1500)]));
  throw Error('Combined request could not pass the repository checks');
}
const proof = JSON.parse(readFileSync(receipt));
assert.equal(proof.status, 'applied');
const paths = git('diff','--name-only').trim().split('\n').filter(Boolean);
assert(paths.length);
for (const path of paths) {
  assert((proof.files.includes(path) && /^(data|docs|src\/data)\//.test(path)) || path === 'README.md',path);
  assert(!path.includes('..'));
}
const patch = git('diff','--no-color','--no-ext-diff','--unified=2','--',...paths);
writeFileSync(join(out,'review.patch'),patch);
save(join(out,'request.json'),group);
const result = JSON.stringify({patch,request:readFileSync(rel,'utf8'),body:proof.body,files:Object.fromEntries([...paths,rel].map(path=>[path,git('hash-object','--',path).trim()]))});
console.log('Result size',result.length);
for (let start=0;start<result.length;start+=3000) console.log('REVIEW_PART',start,JSON.stringify(result.slice(start,start+3000)));
console.log('End review',group.operations.length,paths.length);
