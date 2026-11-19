import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  listenForHistoryNavigation,
  readAllowedQueryValue,
  relativeUrl,
  updateQueryString,
} from '../src/data/navigatorUrlState.ts';
import {readView} from '../src/components/OpportunityViews/urlView.ts';

const projectRoot = process.cwd();

assert.equal(
  readAllowedQueryValue('?need=learn&foo=keep', 'need', [
    'any',
    'learn',
    'build',
  ]),
  'learn',
  'a valid deep-linked filter must initialize its control',
);
assert.equal(
  readAllowedQueryValue('?need=obsolete', 'need', ['any', 'learn', 'build']),
  null,
  'an invalid or stale value must degrade to the default',
);

const opportunityQuery = updateQueryString(
  '?foo=keep&card=never&need=learn',
  {
    status: {value: 'cohort', fallback: 'any'},
    account: {value: 'any', fallback: 'any'},
    need: {value: 'learn', fallback: 'any'},
    region: {value: 'Kenya', fallback: ''},
  },
  ['card'],
);
const opportunityParams = new URLSearchParams(opportunityQuery);
assert.equal(opportunityParams.get('foo'), 'keep');
assert.equal(opportunityParams.get('card'), null);
assert.equal(opportunityParams.get('status'), 'cohort');
assert.equal(opportunityParams.get('account'), null);
assert.equal(opportunityParams.get('need'), 'learn');
assert.equal(opportunityParams.get('region'), 'Kenya');
assert.equal(
  relativeUrl('/opportunity-navigator', opportunityQuery, '#navigator-results'),
  `/opportunity-navigator?${opportunityQuery}#navigator-results`,
  'serialization must preserve the page hash',
);

const languageQuery = updateQueryString('?foo=keep&language=ar', {
  language: {value: 'any', fallback: 'any'},
});
assert.equal(languageQuery, 'foo=keep');
assert.equal(
  relativeUrl('/language-navigator', languageQuery, '#results'),
  '/language-navigator?foo=keep#results',
);

let popstateListener = null;
let removedListener = null;
let reads = 0;
const historyTarget = {
  addEventListener(type, listener) {
    assert.equal(type, 'popstate');
    popstateListener = listener;
  },
  removeEventListener(type, listener) {
    assert.equal(type, 'popstate');
    removedListener = listener;
  },
};
const stopListening = listenForHistoryNavigation(historyTarget, () => {
  reads += 1;
});
assert.equal(typeof popstateListener, 'function');
popstateListener();
assert.equal(reads, 1, 'Back/Forward must trigger a fresh URL-state read');
stopListening();
assert.equal(
  removedListener,
  popstateListener,
  'unmount must remove the exact registered history listener',
);

// The Opportunity Navigator's addresses (discovery round, 2026-10-30).
// CHANGED: the page no longer keeps five answers in one form whose state it
// writes back from an effect; it opens on "Who are you?", and an address
// either names a group (its own page, /opportunity-navigator/for/<group>),
// a need (the need view) or nothing (the landing). Every link already in the
// wild keeps working, and keys the page does not own survive the redirect.
{
  assert.deepEqual(readView(''), {view: {kind: 'landing'}, redirect: null}, 'no answer is the landing');
  assert.deepEqual(
    readView('?audience=students&utm_source=x'),
    {view: {kind: 'landing'}, redirect: 'students?utm_source=x'},
    '?audience= opens that group page and keeps foreign keys',
  );
  assert.deepEqual(
    readView('?audience=researchers&need=money&status=start-now&region=Russia'),
    {view: {kind: 'landing'}, redirect: 'researchers?need=money&status=start-now&region=Russia'},
    'a group with other answers carries them to its page, which narrows by them',
  );
  assert.deepEqual(
    readView('?need=students&region=Kenya'),
    {view: {kind: 'landing'}, redirect: 'students?region=Kenya'},
    '?need=students (offers for students and teachers) opens the students page',
  );
  assert.deepEqual(readView('?need=support'), {view: {kind: 'need', need: 'support'}, redirect: null}, 'the old alias still opens a need view');
  assert.deepEqual(readView('?need=learn&card=x'), {view: {kind: 'need', need: 'learn'}, redirect: null});
  for (const query of ['?status=apply-now', '?status=cohort', '?status=start-now', '?account=no-application', '?status=apply-now&region=Kenya']) {
    assert.deepEqual(readView(query), {view: {kind: 'need', need: 'any'}, redirect: null}, `${query} alone opens every kind, refined`);
  }
  // CHANGED 2026-11-11 (whole-site round): a country alone is the reader's
  // profile, carried by the tab row; it keeps the landing, whose doors carry
  // it on (it opened the every-kind list).
  assert.deepEqual(readView('?region=Kenya'), {view: {kind: 'landing'}, redirect: null}, 'a country alone keeps the landing');
  assert.deepEqual(readView('?need=obsolete&audience=nobody'), {view: {kind: 'landing'}, redirect: null}, 'stale values degrade to the landing');
  assert.deepEqual(readView('?audience=any'), {view: {kind: 'landing'}, redirect: null}, '"prefer not to say" is the landing');
  assert.deepEqual(readView('?region=%20%20'), {view: {kind: 'landing'}, redirect: null}, 'a blank country is no answer');
}

// The Navigator's refinements (src/components/OpportunityViews/useRefine.ts)
// and the landing's need choice write with the router's own state, and both
// re-read the address on Back and Forward.
for (const relative of ['src/components/OpportunityViews/useRefine.ts', 'src/pages/opportunity-navigator.tsx']) {
  const source = fs.readFileSync(path.join(projectRoot, relative), 'utf8');
  assert(
    source.includes('window.history.state') && /listenForHistoryNavigation\(window, read\)/.test(source),
    `${relative} must preserve router state and resync on history traversal`,
  );
}
assert(
  /if \(url === `\$\{window\.location\.pathname\}/.test(
    fs.readFileSync(path.join(projectRoot, 'src/components/OpportunityViews/useRefine.ts'), 'utf8'),
  ),
  'useRefine must not write an address that has not changed',
);

// The language homes (2026-10-30) keep the address in one hook: it writes
// only after the first read (`ready`), with the router's own state, and
// re-reads on Back and Forward.
{
  const relative = 'src/components/LanguageHome/useLanguageState.ts';
  const source = fs.readFileSync(path.join(projectRoot, relative), 'utf8');
  assert(
    /if \(!ready\) return;\s*const query = updateQueryString/.test(source) &&
      source.includes('window.history.state') &&
      source.includes('listenForHistoryNavigation(window, read)'),
    `${relative} must guard URL writes, preserve router state, and resync on history traversal`,
  );
  assert(
    fs.readFileSync(path.join(projectRoot, 'src/pages/language-navigator.tsx'), 'utf8').includes('useLanguageState()'),
    'src/pages/language-navigator.tsx must read its address through useLanguageState',
  );
}

for (const relative of [
  'src/pages/landscape.tsx',
]) {
  const source = fs.readFileSync(path.join(projectRoot, relative), 'utf8');
  assert(
    source.includes('urlInitialized') &&
      source.includes('window.history.state') &&
      source.includes('if (!urlInitialized)') &&
      source.includes('listenForHistoryNavigation(window, readUrlState)'),
    `${relative} must guard URL writes, preserve router state, and resync on history traversal`,
  );
}

console.log('Navigator URL state checks passed.');
