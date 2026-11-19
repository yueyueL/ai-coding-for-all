// Small shared URL contract. Keep this separate from the decoder so reading
// the download-size manifest does not pull the index codec into page scripts.
const FORMAT = 2;
const SEARCH_SIZES_FILE = 'search-download-sizes-v2.json';
const SEARCH_STAGES_FILE = 'search-download-stages-v2.json';
const LEGACY_SEARCH_SIZES_FILE = 'search-download-sizes.json';
const LEGACY_SEARCH_STAGES_FILE = 'search-download-stages.json';

function transportFilename(indexFilename, body = false, format = FORMAT) {
  if (!/^search-index(?:-[\w-]+)?\.json$/.test(indexFilename)) {
    throw new Error(`Invalid search index filename: ${indexFilename}`);
  }
  if (format !== 1 && format !== FORMAT) throw new Error('Unsupported search transport format');
  const prefix = `search-transport${body ? '-body' : ''}${format === 1 ? '' : '-v2'}`;
  return indexFilename.replace(/^search-index/, prefix);
}

function searchAssetQuery(indexUrl, cacheStamp) {
  if (typeof cacheStamp !== 'string' || !/^[a-f0-9]{16}$/.test(cacheStamp)) {
    throw new Error('Invalid search transport cache stamp');
  }
  const params = new URLSearchParams(indexUrl.includes('?') ? indexUrl.slice(indexUrl.indexOf('?') + 1) : '');
  params.set('transport', cacheStamp);
  return `?${params.toString()}`;
}

module.exports = {FORMAT, SEARCH_SIZES_FILE, SEARCH_STAGES_FILE, LEGACY_SEARCH_SIZES_FILE, LEGACY_SEARCH_STAGES_FILE, transportFilename, searchAssetQuery};
