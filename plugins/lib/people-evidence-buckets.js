// Shared by the build and browser. Stable canonical IDs keep a person's full
// source list in the same small chunk when another person is added or edited.
const PEOPLE_EVIDENCE_BUCKETS = 16;
function peopleEvidenceBucket(id) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  return hash % PEOPLE_EVIDENCE_BUCKETS;
}
module.exports = {PEOPLE_EVIDENCE_BUCKETS, peopleEvidenceBucket};
