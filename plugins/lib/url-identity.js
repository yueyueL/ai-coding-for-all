// What counts as "the same place" for a URL — written once.
//
// Two different questions, two functions, and they must not be confused:
//
//   identityOf(url)       Which PRODUCT or SITE does this point at? Host only,
//                         except on hosts where one domain carries many
//                         unrelated projects (github.com/vllm-project is not
//                         github.com/pcottle). Used by the landscape identity
//                         gate (sharesDomainWith) and the /made-by entities.
//
//   accountIdentity(url)  Which exact ACCOUNT or PAGE? Host + path + query,
//                         without scheme, `www.` or a trailing slash. The
//                         query string is part of the identity: course
//                         platforms route every course through one path
//                         (ocw.uc3m.es/course/view.php?id=…), and dropping it
//                         once reported five distinct UC3M courses as one.
//
// Until 2026-09-18 identityOf was copied by hand into validate-landscape.mjs,
// validate-entities.mjs and plugins/lib/entity-gather.js, and accountIdentity
// into doctor.mjs, validate-people.mjs and merge-people-candidates.mjs. The
// copies agreed; nothing made them keep agreeing. CommonJS so the build
// plugins can require it; ESM scripts load it with createRequire.

// Hosts where one domain carries many unrelated projects: identity there is
// domain + first path segment (github.com/vllm-project is not
// github.com/pcottle), and likewise for big-vendor umbrella domains whose
// products live under distinct top paths (aws.amazon.com/q vs /free).
const MULTI_TENANT_HOSTS = new Set([
  'github.com',
  'gitlab.com',
  'huggingface.co',
  'aws.amazon.com',
]);

function identityOf(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (MULTI_TENANT_HOSTS.has(host)) {
      const first = parsed.pathname.split('/').filter(Boolean)[0];
      return first ? `${host}/${first}` : host;
    }
    return host;
  } catch {
    return null;
  }
}

/** The identity a URL points at, as a browser resolves it. Two links that
 * differ only in scheme, `www.` or a trailing slash are the same place. */
function accountIdentity(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./i, '').toLowerCase()}${parsed.pathname
      .replace(/\/+$/, '')
      .toLowerCase()}${parsed.search.toLowerCase()}`;
  } catch {
    return String(url).replace(/\/+$/, '').toLowerCase();
  }
}

module.exports = {MULTI_TENANT_HOSTS, identityOf, accountIdentity};
