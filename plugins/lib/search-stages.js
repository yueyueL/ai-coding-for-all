class IncompatibleSearchStagesError extends Error {
  constructor() {
    super('Search stages do not describe the same pages');
    this.name = 'IncompatibleSearchStagesError';
  }
}

// Each body record refers to a title by its build-local ID. Valid wire files
// from different deployments can disagree on those IDs. Check their canonical
// URLs before exposing any complete results, rather than attaching another
// page's title or destination to an otherwise valid body match.
function combineSearchStages(head, body) {
  const initial = head.wrappedIndexes;
  const complete = body.wrappedIndexes;
  if (
    initial.length !== 4 || initial.some((part, index) => part.type !== index) ||
    complete.length !== 1 || complete[0].type !== 4
  ) throw new IncompatibleSearchStagesError();
  const titles = initial[0].byId;
  for (const document of complete[0].documents) {
    const page = titles.get(String(document.p));
    if (!page || page.u !== document.u) throw new IncompatibleSearchStagesError();
  }
  return {
    wrappedIndexes: [...initial, ...complete],
    zhDictionary: [...new Set([...head.zhDictionary, ...body.zhDictionary])],
  };
}

module.exports = {IncompatibleSearchStagesError, combineSearchStages};
