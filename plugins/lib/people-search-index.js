const {normalizeSearchText} = require('./landscape-related');
const {PEOPLE_EVIDENCE_BUCKETS, peopleEvidenceBucket} = require('./people-evidence-buckets');

// Lossless for People's shared substring-AND matcher. This deliberately does
// NOT use Landscape's word tokenizer: punctuation and complete non-Latin runs
// are searchable here, and must survive. Each query token (or existing glued
// compound half) has no whitespace, so preserving every normalized whitespace
// chunk preserves every possible substring match regardless of word order.
function buildPeopleEvidenceProjection(people) {
  const sources = new Map();
  const vocabulary = new Set();
  const buckets = Array.from({length: PEOPLE_EVIDENCE_BUCKETS}, () => ({}));
  for (const person of people) {
    if (sources.has(person.id)) throw new Error(`Duplicate person ${person.id}`);
    const words = [...new Set(normalizeSearchText(person.evidence.map((item) => item.shows).join(' '))
      .split(/\s+/).filter(Boolean))];
    sources.set(person.id, words);
    for (const word of words) vocabulary.add(word);
    buckets[peopleEvidenceBucket(person.id)][person.id] = person.evidence;
  }
  const dictionary = [...vocabulary].sort();
  const positions = new Map(dictionary.map((word, index) => [word, index]));
  const rows = Object.fromEntries([...sources].map(([id, words]) => {
    let previous = 0;
    return [id, words.map((word) => positions.get(word)).sort((a, b) => a - b).map((position) => {
      const difference = position - previous;
      previous = position;
      return difference;
    })];
  }));
  return {search: {dictionary, rows}, buckets};
}

function peopleEvidenceLoaders() {
  return 'export default [\n' + Array.from({length: PEOPLE_EVIDENCE_BUCKETS}, (_, bucket) =>
    `  () => import(/* webpackChunkName: "people-evidence.${bucket}" */ "./people-evidence-${bucket}.json"),`,
  ).join('\n') + '\n];\n';
}
module.exports = {buildPeopleEvidenceProjection, peopleEvidenceLoaders};
