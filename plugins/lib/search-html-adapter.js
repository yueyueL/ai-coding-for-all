// Server-side adapter for the parser already installed by the pinned local
// search plugin. Resolve through that package, rather than accidentally using
// Docusaurus's different hoisted Cheerio version or adding another parser.
const {createRequire} = require('node:module');
const searchRequire = createRequire(
  require.resolve('@easyops-cn/docusaurus-search-local/package.json'),
);
const {load} = searchRequire('cheerio');
const {parse} = searchRequire('./dist/server/server/utils/parse.js');

function loadSearchFragment(html) {
  return load(html, {scriptingEnabled: false}, false);
}

module.exports = {loadSearchFragment, loadSearchDocument: (html) => load(html), parseSearchPage: parse};
