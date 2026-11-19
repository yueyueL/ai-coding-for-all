// Query execution remains the @easyops-cn/docusaurus-search-local 0.55.3
// worker algorithm, with one refinement for Han text (refineCjkQueries, see
// plugins/lib/search-cjk.js). Transport/cache and document lookup have also
// changed: lossless initial/body downloads, retryable failures and indexed ID
// lookup; and `glossary` hands the search boxes the definitions the index
// carries, so a term's meaning can be shown before the results.
import * as Comlink from 'comlink';
import lunr from 'lunr';
import {searchIndexUrl, language} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/proxiedGeneratedConstants';
import {tokenize} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/tokenize';
import {smartQueries} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/smartQueries';
import {sortSearchResults} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/sortSearchResults';
import {processTreeStatusOfSearchResults} from '@easyops-cn/docusaurus-search-local/dist/client/client/utils/processTreeStatusOfSearchResults';
import {decodeSearchTransport} from '../../plugins/lib/search-transport';
import {transportFilename, searchAssetQuery} from '../../plugins/lib/search-transport-names';
import transportStamp from '@generated/@easyops-cn/docusaurus-search-local/default/search-transport-stamp.json';
import {createSearchDownloads} from '../../plugins/lib/search-downloads';
import {combineSearchStages} from '../../plugins/lib/search-stages';
import {refineCjkQueries} from '../../plugins/lib/search-cjk';

function wrap(partitions, offset) {
  const zhDictionary = new Set();
  const wrappedIndexes = partitions.map(({documents, index}, type) => {
    for (const [term] of index.invertedIndex) {
      if (/\p{Unified_Ideograph}/u.test(term[0])) zhDictionary.add(term);
    }
    return {type: type + offset, documents, byId: new Map(documents.map((doc) => [String(doc.i), doc])), index: lunr.Index.load(index)};
  });
  return {wrappedIndexes, zhDictionary: [...zhDictionary]};
}

const downloads = createSearchDownloads(async (key, body, signal, refresh) => {
  const [baseUrl, context] = JSON.parse(key);
  const index = searchIndexUrl.replace('{dir}', context ? `-${context.replace(/\//g, '-')}` : '').split('?')[0];
  const url = new URL(`${baseUrl}${transportFilename(index, body)}${searchAssetQuery(searchIndexUrl, transportStamp.cacheStamp)}`, location.origin);
  if (url.origin !== location.origin) throw new Error('Unexpected version url');
  const response = await fetch(url, {signal, ...(refresh ? {cache: 'reload'} : {})});
  if (!response.ok) throw new Error(`Search download failed (${response.status})`);
  return wrap(decodeSearchTransport(await response.json()), body ? 4 : 0);
}, combineSearchStages);

// A Han word is read whole or not at all (plugins/lib/search-cjk.js); the
// fallback is upstream's own for a query no dictionary word matches.
function queriesFor(rawTokens, zhDictionary) {
  return refineCjkQueries(smartQueries(rawTokens, zhDictionary), rawTokens, [{
    tokens: rawTokens,
    term: rawTokens.map((value) => ({
      value,
      presence: lunr.Query.presence.REQUIRED,
      wildcard: lunr.Query.wildcard.LEADING | lunr.Query.wildcard.TRAILING,
    })),
  }]);
}

function runQuery(index, term) {
  return index.query((query) => {
    for (const item of term) {
      query.term(item.value, {
        wildcard: item.wildcard,
        presence: item.presence,
        ...(item.editDistance ? {editDistance: item.editDistance} : null),
      });
    }
  });
}

class SearchWorker {
  async fetchIndexes(baseUrl, context) {
    await downloads.first(JSON.stringify([baseUrl, context]));
  }
  async fetchCompleteIndexes(baseUrl, context, owner) {
    await downloads.all(JSON.stringify([baseUrl, context]), owner);
  }
  cancelDownload(baseUrl, context, owner) {
    downloads.cancel(JSON.stringify([baseUrl, context]), owner);
  }
  // The glossary's terms with their definitions: the heading records the
  // plugin gave a `d` (addGlossaryDefinitions, plugins/lib/search-glossary.js). A
  // few kilobytes, already in the downloaded initial stage.
  async glossary(baseUrl, context) {
    const {wrappedIndexes} = await downloads.current(JSON.stringify([baseUrl, context]));
    const headings = wrappedIndexes.find((part) => part.type === 1);
    return (headings?.documents ?? []).filter((doc) => doc.d).map(({t, u, h, d}) => ({t, u, h, d}));
  }
  async search(baseUrl, context, input, limit) {
    const rawTokens = tokenize(input, language);
    if (rawTokens.length === 0) return [];
    const {wrappedIndexes, zhDictionary} = await downloads.current(JSON.stringify([baseUrl, context]));
    const queries = queriesFor(rawTokens, zhDictionary);
    const results = [];
    search: for (const {term, tokens} of queries) {
      for (const {byId, index, type} of wrappedIndexes) {
        results.push(...runQuery(index, term)
          .slice(0, limit)
          .filter((result) => !results.some((item) => String(item.document.i) === result.ref))
          .slice(0, limit - results.length)
          .map((result) => {
            const document = byId.get(result.ref);
            return {document, type, page: type !== 0 && wrappedIndexes[0].byId.get(String(document.p)), metadata: result.matchData.metadata, tokens, score: result.score};
          }));
        if (results.length >= limit) break search;
      }
    }
    sortSearchResults(results);
    processTreeStatusOfSearchResults(results);
    return results;
  }
  // Every document the same queries match, with no limit, for the results
  // page's kind counts and filters: `search` stops at its limit (the ranked
  // first hundred), and a count taken from that list read as a total when it
  // was not (review, 2026-11-12: "Opportunities 4" for "agent" while nine
  // offers carry the word). Unranked and unsorted; the page appends what the
  // ranked list does not already hold. A Set, not search's linear scan, as a
  // short word matches thousands of documents.
  async searchAll(baseUrl, context, input) {
    const rawTokens = tokenize(input, language);
    if (rawTokens.length === 0) return [];
    const {wrappedIndexes, zhDictionary} = await downloads.current(JSON.stringify([baseUrl, context]));
    const seen = new Set();
    const results = [];
    for (const {term, tokens} of queriesFor(rawTokens, zhDictionary)) {
      for (const {byId, index, type} of wrappedIndexes) {
        for (const result of runQuery(index, term)) {
          if (seen.has(result.ref)) continue;
          seen.add(result.ref);
          const document = byId.get(result.ref);
          results.push({document, type, page: type !== 0 && wrappedIndexes[0].byId.get(String(document.p)), metadata: result.matchData.metadata, tokens, score: result.score});
        }
      }
    }
    return results;
  }
}

Comlink.expose(SearchWorker);
