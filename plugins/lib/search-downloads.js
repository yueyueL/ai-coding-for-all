const {IncompatibleSearchStagesError} = require('./search-stages');

// Shared by the worker and deterministic tests. Successful initial downloads
// survive cancellation of the much larger body stage. Failed promises never
// poison a context: the next attempt can fetch again without a page reload.
function createSearchDownloads(load, combine) {
  const initial = new Map();
  const complete = new Map();
  const refresh = new Set();
  function first(key) {
    if (!initial.has(key)) {
      const promise = Promise.resolve().then(() => load(key, false, undefined, refresh.has(key)));
      initial.set(key, promise);
      promise.catch(() => {
        if (initial.get(key) === promise) initial.delete(key);
      });
    }
    return initial.get(key);
  }
  function all(key, owner) {
    let entry = complete.get(key);
    if (!entry) {
      entry = {owners: new Set(), controller: new AbortController(), value: undefined, refresh: refresh.has(key)};
      entry.promise = first(key)
        .then((head) => load(key, true, entry.controller.signal, entry.refresh).then((body) => combine(head, body)))
        .then((value) => {
          entry.value = value;
          if (complete.get(key) === entry) refresh.delete(key);
          return value;
        });
      complete.set(key, entry);
      entry.promise.catch((error) => {
        if (complete.get(key) !== entry) return;
        complete.delete(key);
        if (error instanceof IncompatibleSearchStagesError) {
          // Keep ordinary body retries cheap. Only an incompatible pair must
          // retry both stages, bypassing an earlier HTTP-cache generation.
          initial.delete(key);
          refresh.add(key);
        }
      });
    }
    entry.owners.add(owner);
    return entry.promise;
  }
  return {
    first,
    all,
    current: (key) => complete.get(key)?.value ?? first(key),
    cancel(key, owner) {
      const entry = complete.get(key);
      if (!entry || entry.value) return;
      entry.owners.delete(owner);
      if (entry.owners.size === 0) {
        complete.delete(key);
        entry.controller.abort();
      }
    },
  };
}

module.exports = {createSearchDownloads};
