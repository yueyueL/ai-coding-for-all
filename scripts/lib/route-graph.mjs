// Click-distance measurement over the BUILT site.
//
// Why this exists at all: `audits/decision-journeys-2026-07-27.md` recorded a
// 40/40 navigation benchmark as prose. Every homepage label it measured was
// later deleted, two one-navigation routes vanished, and `npm run check`
// stayed green because nothing in the repo ever opened `build/`. Route claims
// have to be executed against rendered HTML or they decay silently.
//
// Deliberately dependency-free (no cheerio, no jsdom) like every other script
// in this folder. The built HTML is MINIFIED, so attributes are frequently
// unquoted — every attribute match here has to accept `href=/foo` as well as
// `href="/foo"`.
//
// Two link conventions are exposed on purpose, because reporting only one is
// how the branching metric got overstated by 2.3x:
//
//   main       every link inside <main> in the DOM
//   mainAtRest only links a reader is OFFERED without interacting — i.e.
//              excluding anything inside a <details> that has no `open`
//              attribute, except that element's own <summary>
//
// `/materials` alone renders 42 closed <details> hiding 363 of its 417 links.
// The DOM convention counts all of them; a reader at rest is offered eight
// summary rows. Both numbers are true; only reporting both is honest.

import fs from 'node:fs';
import path from 'node:path';

const REDIRECT_STUB = /http-equiv=["']?refresh/i;

function readSitemapRoutes(buildRoot) {
  const sitemapPath = path.join(buildRoot, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    return null;
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    match[1].trim(),
  );
  if (locs.length === 0) {
    return null;
  }
  const pathnames = locs.map((loc) => new URL(loc).pathname);
  // The site root is the shortest pathname the sitemap emits; everything else
  // hangs off it. Deriving the base path this way keeps this file from
  // hard-coding a value that lives in docusaurus.config.ts, which this script
  // must never depend on for correctness.
  const basePath = pathnames.reduce((shortest, current) =>
    current.length < shortest.length ? current : shortest,
  ).replace(/\/$/, '');
  return {basePath, pathnames};
}

export function normalizeRoute(route) {
  let value = String(route).split('#')[0].split('?')[0];
  if (value.length > 1 && value.endsWith('/')) {
    value = value.slice(0, -1);
  }
  return value || '/';
}

// A Docusaurus route may build to `<route>/index.html` or `<route>.html`
// depending on the plugin that emitted it (`/materials` is the second form).
function resolveFile(buildRoot, route) {
  const normalized = normalizeRoute(route);
  const relative = normalized === '/' ? '' : normalized.slice(1);
  const candidates =
    relative === ''
      ? [path.join(buildRoot, 'index.html')]
      : [
          path.join(buildRoot, relative, 'index.html'),
          path.join(buildRoot, `${relative}.html`),
        ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function mainFragment(html) {
  const match = html.match(/<main[\s\S]*?<\/main>/);
  return match ? match[0] : '';
}

// Returns every href in `fragment`, paired with whether the reader is offered
// it at rest. See the header comment for what "at rest" means.
function scanHrefs(fragment) {
  const token =
    /<details\b([^>]*)>|<\/details>|<summary\b[^>]*>|<\/summary>|href=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  const stack = [];
  const found = [];
  for (const match of fragment.matchAll(token)) {
    const raw = match[0];
    if (/^<details/i.test(raw)) {
      stack.push({closed: !/\sopen(?:[\s=>]|$)/i.test(match[1] ?? ''), inSummary: false});
      continue;
    }
    if (/^<\/details/i.test(raw)) {
      stack.pop();
      continue;
    }
    if (/^<summary/i.test(raw)) {
      if (stack.length > 0) {
        stack[stack.length - 1].inSummary = true;
      }
      continue;
    }
    if (/^<\/summary/i.test(raw)) {
      if (stack.length > 0) {
        stack[stack.length - 1].inSummary = false;
      }
      continue;
    }
    const href = match[2] ?? match[3] ?? match[4];
    if (href === undefined) {
      continue;
    }
    // A link inside a closed <details> is hidden unless it sits in that
    // element's own <summary> — and a summary nested inside another closed
    // <details> is hidden too, hence `.some` over the whole ancestor stack.
    const hidden = stack.some((frame) => frame.closed && !frame.inSummary);
    found.push({href, atRest: !hidden});
  }
  return found;
}

// Anchor text with tags stripped and whitespace collapsed — what a reader
// actually sees. Used by the canonical-homepage check, which must fail when
// the wording changes, so it cannot look at hrefs alone. `label` is the
// anchor's aria-label, the name of a link drawn as a logo or a face (its
// image is decoration), and `attrs` its attribute names, so a check can tell
// a marked link (data-home-featured) from any other.
export function anchors(fragment) {
  return [...fragment.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((match) => {
    const attrs = match[1];
    const hrefMatch = attrs.match(/href=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = hrefMatch
      ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3])
      : null;
    const text = decodeEntities(
      match[2]
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    );
    const labelMatch = attrs.match(/\baria-label=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const label = labelMatch
      ? decodeEntities(labelMatch[1] ?? labelMatch[2] ?? labelMatch[3])
      : '';
    // Names only: quoted values are emptied first, so a word inside one is
    // never read as an attribute.
    const names = [...attrs.replace(/"[^"]*"|'[^']*'/g, '""').matchAll(/(?:^|\s)([a-zA-Z_:][-\w:.]*)(?==|\s|$)/g)].map((attr) => attr[1].toLowerCase());
    return {href, text, label, attrs: names};
  });
}

export function decodeEntities(value) {
  return value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&#x2F;', '/')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x3D;', '=')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&mdash;', '—')
    .replaceAll('&ndash;', '–')
    .replaceAll('&amp;', '&')
    // Docusaurus renders the "skip to content" anchor with a zero-width space
    // as its only child; leaving it in makes an empty label look non-empty.
    .replaceAll('&#8203;', '')
    .replaceAll('​', '')
    .trim();
}

export function loadSite(buildRoot) {
  const sitemap = readSitemapRoutes(buildRoot);
  if (!sitemap) {
    return null;
  }
  const {basePath, pathnames} = sitemap;
  const routes = [
    ...new Set(
      pathnames.map((pathname) =>
        normalizeRoute(pathname.slice(basePath.length) || '/'),
      ),
    ),
  ];
  const known = new Set(routes);
  const nonTagRoutes = routes.filter((route) => !route.includes('/tags/'));
  const fileCache = new Map();
  const linkCache = new Map();

  function routeForHref(href) {
    if (!href || href.startsWith('//')) return null;
    return href === basePath || href.startsWith(`${basePath}/`)
      ? normalizeRoute(href.slice(basePath.length))
      : null;
  }

  function fileFor(route) {
    const key = normalizeRoute(route);
    if (!fileCache.has(key)) {
      fileCache.set(key, resolveFile(buildRoot, key));
    }
    return fileCache.get(key);
  }

  function htmlFor(route) {
    const file = fileFor(route);
    return file ? fs.readFileSync(file, 'utf8') : null;
  }

  function isRedirectStub(route) {
    const html = htmlFor(route);
    return html === null ? false : REDIRECT_STUB.test(html);
  }

  // Split a page's internal links into the three buckets the diagnosis uses.
  // `chrome` is everything outside <main> (navbar, sidebar, footer, pagination)
  // and is deliberately kept separate: the "obvious route" graph is main-only.
  function linksOf(route) {
    const key = normalizeRoute(route);
    if (linkCache.has(key)) {
      return linkCache.get(key);
    }
    const html = htmlFor(key);
    if (html === null) {
      const empty = {main: [], mainAtRest: [], chrome: []};
      linkCache.set(key, empty);
      return empty;
    }
    const toInternal = (entries) => {
      const seen = new Map();
      for (const {href, atRest} of entries) {
        const target = routeForHref(href);
        if (target === null || !known.has(target)) {
          continue;
        }
        // A route reached at rest anywhere on the page counts as at rest.
        seen.set(target, (seen.get(target) ?? false) || atRest);
      }
      return seen;
    };
    const mainMap = toInternal(scanHrefs(mainFragment(html)));
    const allMap = toInternal(scanHrefs(html));
    const main = [...mainMap.keys()];
    const mainAtRest = [...mainMap.entries()]
      .filter(([, atRest]) => atRest)
      .map(([target]) => target);
    const chrome = [...allMap.keys()].filter((target) => !mainMap.has(target));
    const value = {main, mainAtRest, chrome};
    linkCache.set(key, value);
    return value;
  }

  // Breadth-first over the built site. `convention` selects which edges exist:
  //   content        main-only, DOM         (the published 63.7 figure)
  //   contentAtRest  main-only, offered     (what a reader is actually shown)
  //   any            main + chrome, DOM
  //   anyAtRest      main + chrome, offered
  function bfs(convention = 'content') {
    const useChrome = convention === 'any' || convention === 'anyAtRest';
    const atRest = convention.endsWith('AtRest');
    const dist = new Map([['/', 0]]);
    const parent = new Map();
    const queue = ['/'];
    while (queue.length > 0) {
      const current = queue.shift();
      const links = linksOf(current);
      const body = atRest ? links.mainAtRest : links.main;
      const next = useChrome ? [...body, ...links.chrome] : body;
      for (const target of next) {
        if (!dist.has(target)) {
          dist.set(target, dist.get(current) + 1);
          parent.set(target, current);
          queue.push(target);
        }
      }
    }
    return {dist, parent};
  }

  function pathTo(route, parent) {
    const trail = [];
    let cursor = normalizeRoute(route);
    const guard = new Set();
    while (cursor !== undefined && !guard.has(cursor)) {
      guard.add(cursor);
      trail.unshift(cursor);
      cursor = parent.get(cursor);
    }
    return trail;
  }

  return {
    routeForHref,
    buildRoot,
    routes,
    nonTagRoutes,
    known,
    fileFor,
    htmlFor,
    isRedirectStub,
    linksOf,
    bfs,
    pathTo,
    mainFragment,
  };
}

export function histogram(site, dist) {
  const counts = new Map();
  for (const route of site.nonTagRoutes) {
    const value = dist.get(route);
    const key = value === undefined ? 'unreachable' : String(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function formatHistogram(counts) {
  const numeric = [...counts.keys()]
    .filter((key) => key !== 'unreachable')
    .map(Number)
    .sort((a, b) => a - b);
  const rows = numeric.map((key) => `${key}: ${counts.get(String(key))}`);
  if (counts.has('unreachable')) {
    rows.push(`unreachable: ${counts.get('unreachable')}`);
  }
  return rows.join('  |  ');
}

export function median(values) {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

export function mean(values) {
  return values.length === 0
    ? 0
    : values.reduce((total, value) => total + value, 0) / values.length;
}

export const MISSING_BUILD_MESSAGE =
  'build/sitemap.xml is missing — run `npm run build` first. ' +
  'This check measures the rendered site on purpose; it cannot fall back to source.';
