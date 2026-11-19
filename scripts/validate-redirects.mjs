import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const buildRoot = path.join(projectRoot, 'build');
const fixturePath = path.join(
  projectRoot,
  'scripts/fixtures/redirect-contract.json',
);
const errors = [];
const REDIRECT_STUB = /http-equiv=["']?refresh/i;

function report(message) {
  errors.push(message);
}

function decodeHtml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&#x3D;', '=')
    .replaceAll('&#61;', '=');
}

function buildCandidates(route) {
  const parsed = new URL(route, 'https://fixture.invalid');
  const relative = parsed.pathname.replace(/^\/+|\/+$/g, '');
  if (relative === '') {
    return [path.join(buildRoot, 'index.html')];
  }
  if (relative.endsWith('.html')) {
    return [
      path.join(buildRoot, relative),
      path.join(buildRoot, `${relative}.html`),
      path.join(buildRoot, relative, 'index.html'),
    ];
  }
  return [
    path.join(buildRoot, `${relative}.html`),
    path.join(buildRoot, relative, 'index.html'),
  ];
}

function existingBuildFile(route, {redirect = null} = {}) {
  return buildCandidates(route).find((candidate) => {
    if (!fs.existsSync(candidate)) {
      return false;
    }
    if (redirect === null) {
      return true;
    }
    return REDIRECT_STUB.test(fs.readFileSync(candidate, 'utf8')) === redirect;
  });
}

function extractRedirect(source) {
  const meta = source.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*?url=([^"']+)["']/i,
  );
  const canonical =
    source.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
    ) ??
    source.match(
      /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i,
    );
  return {
    meta: meta ? decodeHtml(meta[1]) : null,
    canonical: canonical ? decodeHtml(canonical[1]) : null,
  };
}

function expectedUrl(baseUrl, target) {
  const parsed = new URL(target, 'https://fixture.invalid');
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

function localRouteFromTarget(target, baseUrl) {
  const parsed = new URL(target, 'https://fixture.invalid');
  if (parsed.origin !== 'https://fixture.invalid') {
    return null;
  }
  const basePath = new URL(
    baseUrl,
    'https://fixture.invalid',
  ).pathname.replace(/\/+$/, '');
  if (!parsed.pathname.startsWith(`${basePath}/`) && parsed.pathname !== basePath) {
    return null;
  }
  const routePath = parsed.pathname.slice(basePath.length) || '/';
  return `${routePath}${parsed.search}${parsed.hash}`;
}

function validateLiveTarget(target, baseUrl, owner) {
  const route = localRouteFromTarget(target, baseUrl);
  if (route === null) {
    return;
  }
  const liveFile = existingBuildFile(route, {redirect: false});
  if (!liveFile) {
    const chained = existingBuildFile(route, {redirect: true});
    report(
      `${owner}: target '${target}' ${
        chained ? 'is another redirect (chain)' : 'has no live build output'
      }`,
    );
    return;
  }
  const parsed = new URL(route, 'https://fixture.invalid');
  if (parsed.hash) {
    const source = fs.readFileSync(liveFile, 'utf8');
    const anchor = parsed.hash.slice(1);
    const renderedIds = new Set(
      [...source.matchAll(/\sid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)].map(
        (match) => match[1] ?? match[2] ?? match[3],
      ),
    );
    if (!renderedIds.has(anchor)) {
      report(
        `${owner}: target anchor '${parsed.hash}' is missing from ${path.relative(
          buildRoot,
          liveFile,
        )}`,
      );
    }
  }
}

if (!fs.existsSync(buildRoot)) {
  report('build/: build output is missing');
} else if (!fs.existsSync(fixturePath)) {
  report('scripts/fixtures/redirect-contract.json: fixture is missing');
} else {
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const baseUrl = fixture.baseUrl;
  const contractedOldRoutes = new Set();
  let checked = 0;

  // Both kinds: the 17 canonical merges, and the short URLs a reader guesses.
  // The second list lives under its own key because validate-governance asserts
  // the size of the first, but both are redirects and both must resolve.
  for (const contract of [
    ...fixture.routes,
    ...(fixture.guessedShortUrls ?? []),
  ]) {
    const expected = expectedUrl(baseUrl, contract.to);
    for (const oldRoute of [contract.from, ...(contract.aliases ?? [])]) {
      contractedOldRoutes.add(oldRoute);
      checked += 1;
      const stub = existingBuildFile(oldRoute, {redirect: true});
      if (!stub) {
        report(`${oldRoute}: direct redirect stub is missing`);
        continue;
      }
      const source = fs.readFileSync(stub, 'utf8');
      const redirect = extractRedirect(source);
      if (redirect.meta !== expected || redirect.canonical !== expected) {
        report(
          `${path.relative(
            buildRoot,
            stub,
          )}: expected direct meta/canonical target '${expected}', found meta=${JSON.stringify(
            redirect.meta,
          )} canonical=${JSON.stringify(redirect.canonical)}`,
        );
      }
      validateLiveTarget(expected, baseUrl, path.relative(buildRoot, stub));
    }
  }

  // Every same-site redirect—not only the 13 merge contracts—must terminate at
  // a live page in one hop. This catches an older alias that still points to a
  // newly removed canonical route.
  const htmlFiles = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.html')) {
        htmlFiles.push(fullPath);
      }
    }
  };
  walk(buildRoot);

  const oldPaths = new Set(
    [...contractedOldRoutes].map(
      (route) => new URL(route, 'https://fixture.invalid').pathname,
    ),
  );
  const basePath = new URL(baseUrl, 'https://fixture.invalid').pathname.replace(
    /\/+$/,
    '',
  );
  for (const file of htmlFiles) {
    const source = fs.readFileSync(file, 'utf8');
    const relative = path.relative(buildRoot, file).split(path.sep).join('/');
    if (REDIRECT_STUB.test(source)) {
      const target = extractRedirect(source).meta;
      if (target) {
        validateLiveTarget(target, baseUrl, relative);
      }
      continue;
    }
    const removedLinks = new Set();
    for (const match of source.matchAll(
      /\shref=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi,
    )) {
      const href = decodeHtml(match[1] ?? match[2] ?? match[3]);
      const parsed = new URL(href, 'https://fixture.invalid');
      if (parsed.origin !== 'https://fixture.invalid') {
        continue;
      }
      const pathname = parsed.pathname.startsWith(`${basePath}/`)
        ? parsed.pathname.slice(basePath.length)
        : parsed.pathname;
      if (oldPaths.has(pathname)) {
        removedLinks.add(pathname);
      }
    }
    for (const removedLink of removedLinks) {
      report(
        `${relative}: rendered canonical content links to removed route '${removedLink}'`,
      );
    }
  }

  if (errors.length === 0) {
    console.log(
      `Redirect validation passed: ${fixture.routes.length} canonical removals + ${(fixture.guessedShortUrls ?? []).length} guessed short URLs / ${checked} routes resolve directly to live targets and anchors; all same-site redirect stubs are one hop.`,
    );
  }
}

if (errors.length > 0) {
  console.error(`Redirect validation failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
}
