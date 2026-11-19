import assert from 'node:assert/strict';
import {
  GUIDED_PATH_CORE_DOC_IDS,
  GUIDED_PATH_OPTIONAL_DOC_IDS,
  emptyGuidedPathProgress,
  markGuidedPathDoc,
  nextGuidedPathDocId,
  parseGuidedPathProgress,
  withGuidedPathResume,
} from '../src/data/guidedPathProgress.ts';

assert.equal(GUIDED_PATH_CORE_DOC_IDS.length, 8);
assert.equal(GUIDED_PATH_OPTIONAL_DOC_IDS.length, 2);
assert.deepEqual(parseGuidedPathProgress(null), emptyGuidedPathProgress());
assert.deepEqual(parseGuidedPathProgress('{bad json'), emptyGuidedPathProgress());
assert.deepEqual(
  parseGuidedPathProgress(JSON.stringify({version: 99, completedDocIds: []})),
  emptyGuidedPathProgress(),
);

const first = GUIDED_PATH_CORE_DOC_IDS[0];
const second = GUIDED_PATH_CORE_DOC_IDS[1];
let state = withGuidedPathResume(emptyGuidedPathProgress(), first);
assert.equal(nextGuidedPathDocId(state), first, 'visiting records resume but never completion');
assert.equal(state.completedDocIds.length, 0);
state = markGuidedPathDoc(state, first, true);
assert.deepEqual(state.completedDocIds, [first]);
assert.equal(nextGuidedPathDocId(state), second);

const optional = GUIDED_PATH_OPTIONAL_DOC_IDS[0];
state = withGuidedPathResume(state, optional);
assert.equal(
  nextGuidedPathDocId(state),
  second,
  'visiting optional depth must not replace the next incomplete core activity',
);
state = markGuidedPathDoc(state, optional, true);
assert(state.completedDocIds.includes(optional));
assert.equal(
  nextGuidedPathDocId(state),
  second,
  'optional depth must not block or replace the core route',
);

let coreComplete = emptyGuidedPathProgress();
for (const docId of GUIDED_PATH_CORE_DOC_IDS) {
  coreComplete = markGuidedPathDoc(coreComplete, docId, true);
}
coreComplete = withGuidedPathResume(coreComplete, GUIDED_PATH_OPTIONAL_DOC_IDS[1]);
assert.equal(
  nextGuidedPathDocId(coreComplete),
  GUIDED_PATH_OPTIONAL_DOC_IDS[1],
  'after core completion, a deliberately visited optional activity may resume',
);

let optionalSequence = emptyGuidedPathProgress();
for (const docId of GUIDED_PATH_CORE_DOC_IDS) {
  optionalSequence = markGuidedPathDoc(optionalSequence, docId, true);
}
optionalSequence = withGuidedPathResume(
  optionalSequence,
  GUIDED_PATH_OPTIONAL_DOC_IDS[0],
);
optionalSequence = markGuidedPathDoc(
  optionalSequence,
  GUIDED_PATH_OPTIONAL_DOC_IDS[0],
  true,
);
assert.equal(
  nextGuidedPathDocId(optionalSequence),
  GUIDED_PATH_OPTIONAL_DOC_IDS[1],
  'once the optional branch is deliberately started, completion advances within it',
);

const sanitized = parseGuidedPathProgress(
  JSON.stringify({
    version: 1,
    completedDocIds: [first, first, 'unknown'],
    resumeDocId: 'unknown',
  }),
);
assert.deepEqual(sanitized.completedDocIds, [first]);
assert.equal(sanitized.resumeDocId, undefined);
assert.equal(
  markGuidedPathDoc(state, 'unknown', true),
  state,
  'unknown IDs must not enter saved progress',
);

console.log('Guided-path progress checks passed.');
