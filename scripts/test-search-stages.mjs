import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {combineSearchStages, IncompatibleSearchStagesError} = require('../plugins/lib/search-stages');
const {createSearchDownloads} = require(process.env.SEARCH_DOWNLOADS_UNDER_TEST || '../plugins/lib/search-downloads');
const wrap = (documents, type) => ({type, documents, byId: new Map(documents.map(doc => [String(doc.i), doc]))});
const head = (swapped = false) => ({
  wrappedIndexes: [
    wrap([{i: 1, u: swapped ? '/b' : '/a', t: 'First page'}, {i: 2, u: swapped ? '/a' : '/b', t: 'Second page'}], 0),
    wrap([], 1), wrap([], 2), wrap([], 3),
  ],
  zhDictionary: ['甲', '乙'],
});
const body = () => ({wrappedIndexes: [wrap([{i: 3, p: 1, u: '/a', t: 'First page prose'}, {i: 4, p: 2, u: '/b', t: 'Second page prose'}], 4)], zhDictionary: ['乙', '丙']});
const initial = head(), complete = body();
assert.deepEqual(combineSearchStages(initial, complete), {
  wrappedIndexes: [...initial.wrappedIndexes, ...complete.wrappedIndexes], zhDictionary: ['甲', '乙', '丙'],
}, 'coherent inputs preserve the existing complete result inputs and dictionary order');
assert.throws(() => combineSearchStages(head(true), complete), IncompatibleSearchStagesError,
  'valid body IDs must not attach prose to a different page URL');
const missing = body(); missing.wrappedIndexes[0].documents[0].p = 99;
assert.throws(() => combineSearchStages(initial, missing), IncompatibleSearchStagesError,
  'a body cannot silently fall back to displaying its whole prose as a page title');
assert.throws(() => combineSearchStages({...initial, wrappedIndexes: initial.wrappedIndexes.slice(0, 3)}, complete), IncompatibleSearchStagesError);
assert.throws(() => combineSearchStages(initial, {...complete, wrappedIndexes: []}), IncompatibleSearchStagesError);
assert.deepEqual(combineSearchStages(initial, {wrappedIndexes: [wrap([], 4)], zhDictionary: []}).wrappedIndexes,
  [...initial.wrappedIndexes, wrap([], 4)], 'a legitimately empty body remains a valid complete context');

const loads = [];
let initials = 0;
const retry = createSearchDownloads(async (_key, isBody, _signal, refresh) => {
  loads.push({isBody, refresh});
  return isBody ? body() : head(++initials === 1);
}, combineSearchStages);
await assert.rejects(retry.all('same', 'navbar'), IncompatibleSearchStagesError);
const recovered = await retry.all('same', 'page');
assert.equal(recovered.wrappedIndexes[0].byId.get('1').u, '/a');
assert.deepEqual(loads, [
  {isBody: false, refresh: false}, {isBody: true, refresh: false},
  {isBody: false, refresh: true}, {isBody: true, refresh: true},
], 'an incompatible pair retries both stages with explicit HTTP-cache refresh');
assert.strictEqual(await retry.current('same'), recovered, 'the coherent result is then reused');
assert.equal(loads.length, 4);

let bodyAttempts = 0;
const ordinaryLoads = [];
const ordinary = createSearchDownloads(async (_key, isBody, _signal, refresh) => {
  ordinaryLoads.push({isBody, refresh});
  if (isBody && ++bodyAttempts === 1) throw new Error('temporary network failure');
  return isBody ? body() : head();
}, combineSearchStages);
await assert.rejects(ordinary.all('same', 'navbar'), /temporary network failure/);
await ordinary.all('same', 'navbar');
assert.deepEqual(ordinaryLoads, [
  {isBody: false, refresh: false}, {isBody: true, refresh: false}, {isBody: true, refresh: false},
], 'ordinary body failures preserve the already useful initial cache');

let releaseOld, startOld;
const oldStarted = new Promise(resolve => {startOld = resolve;});
let attempts = 0;
const racingLoads = [];
const racing = createSearchDownloads(async (_key, isBody, _signal, refresh) => {
  racingLoads.push({isBody, refresh});
  if (!isBody) return head();
  if (++attempts > 1) return body();
  startOld();
  return await new Promise(resolve => {releaseOld = resolve;});
}, combineSearchStages);
const stale = racing.all('same', 'old');
await oldStarted;
racing.cancel('same', 'old');
const current = await racing.all('same', 'new');
const foreign = body(); foreign.wrappedIndexes[0].documents[0].p = 99;
releaseOld(foreign);
await assert.rejects(stale, IncompatibleSearchStagesError);
assert.strictEqual(await racing.current('same'), current,
  'a canceled earlier mismatch cannot invalidate newer coherent work');
await racing.first('same');
assert.equal(racingLoads.length, 3, 'stale failure does not force another initial download');

let releaseInitial, startedInitial;
const initialStarted = new Promise(resolve => {startedInitial = resolve;});
const pendingLoads = [];
const pending = createSearchDownloads(async (_key, isBody, signal, refresh) => {
  pendingLoads.push({isBody, refresh, aborted: signal?.aborted ?? false});
  if (!isBody) {
    startedInitial();
    return await new Promise(resolve => {releaseInitial = resolve;});
  }
  if (signal.aborted) throw new DOMException('Canceled', 'AbortError');
  return body();
}, combineSearchStages);
const canceledBeforeInitial = pending.all('same', 'old');
await initialStarted;
pending.cancel('same', 'old');
const afterCancellation = pending.all('same', 'new');
releaseInitial(head());
await assert.rejects(canceledBeforeInitial, {name: 'AbortError'});
const afterPending = await afterCancellation;
assert.strictEqual(await pending.current('same'), afterPending);
assert.deepEqual(pendingLoads, [
  {isBody: false, refresh: false, aborted: false},
  {isBody: true, refresh: false, aborted: true},
  {isBody: true, refresh: false, aborted: false},
], 'cancellation before the initial response preserves its shared download and isolates the aborted body');

let refreshedInitials = 0;
const refreshLoads = [];
const refreshFailure = createSearchDownloads(async (_key, isBody, _signal, refresh) => {
  refreshLoads.push({isBody, refresh});
  if (isBody) return body();
  if (++refreshedInitials === 2) throw new Error('refreshed initial unavailable');
  return head(refreshedInitials === 1);
}, combineSearchStages);
await assert.rejects(refreshFailure.all('same', 'navbar'), IncompatibleSearchStagesError);
await assert.rejects(refreshFailure.all('same', 'navbar'), /refreshed initial unavailable/);
const afterRefreshFailure = await refreshFailure.all('same', 'navbar');
assert.equal(afterRefreshFailure.wrappedIndexes[0].byId.get('1').u, '/a');
assert.deepEqual(refreshLoads, [
  {isBody: false, refresh: false}, {isBody: true, refresh: false},
  {isBody: false, refresh: true},
  {isBody: false, refresh: true}, {isBody: true, refresh: true},
], 'a failed refreshed initial stays retryable and both successful stages still bypass stale HTTP cache');
console.log('Search stages passed: canonical parent identity, phase shapes, coherent reuse, two-stage refresh, refresh failure, ordinary cheap retry and canceled-work isolation.');
