// Build-time /llms.txt (curated index), /llms-full.txt (ingest dump), and a
// Markdown twin next to every published documentation HTML route.
//
// All three are generated from Docusaurus-loaded metadata (titles,
// descriptions, permalinks) plus the canonical Landscape map. A hand-written
// copy in static/ would silently rot the first time a page is renamed; this
// site has already documented that failure mode.
//
// Catalogue cards are the size problem: ~2,800 Landscape entries with full
// evidence would dwarf the docs corpus. llms-full.txt inlines every published
// doc and Updates post, then summarises directory-only Landscape rows as
// name + one-line summary + official URL. It states that split in its first
// lines.
//
// Each published doc route /docs/foo/bar also writes docs/foo/bar.md into the
// build output (no frontmatter; H1 title + canonical URL + source body) so
// the per-page "Copy page as Markdown" control can fetch it. Generated
// handbook indexes have no Markdown source and get title + URL + description.

const fs = require('node:fs');
const path = require('node:path');
// llms-full lists what /landscape shows: every row but a tombstone. See the
// consumer matrix in plugins/lib/row-state.js.
const {isTombstone} = require('./lib/row-state');

const LLMS_TXT_SECTIONS = Object.freeze([
  'What this site is',
  'Start here',
  'Handbook',
  'Tutorials',
  'Skills',
  'Tools',
  'Resources',
  'Opportunities',
  'Help',
  'Landscape',
  'Optional',
]);

const CATALOGUE_SECTIONS = new Set(['tools', 'learn', 'opportunities']);

const SITE_DOC_IDS = Object.freeze([
  'start-here/how-to-use-this-site',
  'start-here/how-we-verify',
]);

function flatten(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTrailingSlash(value) {
  if (!value || value === '/') {
    return value || '/';
  }
  return value.replace(/\/+$/, '');
}

function absoluteUrl(siteConfig, permalink) {
  if (!permalink) {
    return siteConfig.url.replace(/\/$/, '') + stripTrailingSlash(siteConfig.baseUrl);
  }
  if (/^https?:\/\//i.test(permalink)) {
    return siteConfig.trailingSlash
      ? permalink
      : stripTrailingSlash(permalink);
  }
  const origin = siteConfig.url.replace(/\/$/, '');
  const base = siteConfig.baseUrl.startsWith('/')
    ? siteConfig.baseUrl
    : `/${siteConfig.baseUrl}`;
  let pathname = permalink.startsWith('/') ? permalink : `/${permalink}`;
  if (
    !pathname.startsWith(stripTrailingSlash(base)) &&
    pathname !== stripTrailingSlash(base)
  ) {
    pathname = `${stripTrailingSlash(base)}${pathname}`;
  }
  const href = `${origin}${pathname}`;
  if (siteConfig.trailingSlash) {
    return href.endsWith('/') ? href : `${href}/`;
  }
  if (/^https?:\/\/[^/]+\/$/.test(href)) {
    return href;
  }
  return stripTrailingSlash(href);
}

function listItem(title, url, description) {
  const note = flatten(description);
  const safeTitle = String(title || url).replace(/\[/g, '(').replace(/\]/g, ')');
  return note
    ? `- [${safeTitle}](${url}): ${note}`
    : `- [${safeTitle}](${url})`;
}

function compareByPermalink(a, b) {
  const pa = stripTrailingSlash(a.permalink || '') || '/';
  const pb = stripTrailingSlash(b.permalink || '') || '/';
  if (pa === pb) {
    return String(a.title || '').localeCompare(String(b.title || ''), 'en');
  }
  if (pb.startsWith(`${pa}/`)) {
    return -1;
  }
  if (pa.startsWith(`${pb}/`)) {
    return 1;
  }
  return pa.localeCompare(pb, 'en');
}

function resolveAliasedSource(siteDir, source) {
  if (!source) {
    return null;
  }
  if (source.startsWith('@site/')) {
    return path.join(siteDir, source.slice('@site/'.length));
  }
  return path.isAbsolute(source) ? source : path.join(siteDir, source);
}

function markdownBody(siteDir, source) {
  const filePath = resolveAliasedSource(siteDir, source);
  if (!filePath || !fs.existsSync(filePath)) {
    return '';
  }
  let text = fs.readFileSync(filePath, 'utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  text = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  text = text.replace(
    /^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*\r?\n/gm,
    '',
  );
  text = text.replace(/<[A-Z][A-Za-z0-9]*\b[\s\S]*?\/>/g, '');
  text = text.replace(
    /<([A-Z][A-Za-z0-9]*)\b[\s\S]*?<\/\1>/g,
    '',
  );
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function extractTranslateMessageNear(source, idPattern) {
  const idMatch = source.match(idPattern);
  if (!idMatch || idMatch.index === undefined) {
    return null;
  }
  const window = source.slice(idMatch.index, idMatch.index + 1200);
  const msg = window.match(/message:\s*(?:'([^']*)'|"([^"]*)")/);
  return msg ? flatten(msg[1] ?? msg[2]) : null;
}

function extractJsxPageMeta(sourceText) {
  return {
    title: extractTranslateMessageNear(
      sourceText,
      /id:\s*['"][^'"]*\.meta\.title['"]/,
    ),
    description: extractTranslateMessageNear(
      sourceText,
      /id:\s*['"][^'"]*\.meta\.description['"]/,
    ),
  };
}

function pluginByName(plugins, name) {
  return plugins.find((plugin) => plugin.name === name);
}

function isIndexDoc(doc) {
  return (
    String(doc.id || '').endsWith('/index') ||
    /\/index\.mdx?$/.test(String(doc.source || ''))
  );
}

function sectionOf(doc) {
  if (doc.section) {
    return doc.section;
  }
  const fromDir = String(doc.sourceDirName || '').split('/')[0];
  if (fromDir && fromDir !== '.') {
    return fromDir;
  }
  return String(doc.id || '')
    .replace(/^\//, '')
    .split('/')[0];
}

function hasExternalSource(doc) {
  const source = doc.frontMatter && doc.frontMatter.source;
  return typeof source === 'string' && source.trim() !== '';
}

function collectGeneratedIndexes(sidebars) {
  const collected = [];
  function walk(items) {
    if (!items) {
      return;
    }
    const list = Array.isArray(items) ? items : items.items;
    if (!Array.isArray(list)) {
      return;
    }
    for (const item of list) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      if (item.type === 'category') {
        if (
          item.link &&
          item.link.type === 'generated-index' &&
          item.link.permalink
        ) {
          collected.push({
            id: item.link.permalink,
            title: item.link.title || item.label,
            description: item.link.description || '',
            permalink: item.link.permalink,
            source: null,
            sourceDirName: 'handbook',
            section: 'handbook',
            sidebarPosition: item.position,
            generatedIndex: true,
            frontMatter: {},
          });
        }
        walk(item.items);
      }
    }
  }
  if (!sidebars || typeof sidebars !== 'object') {
    return collected;
  }
  for (const sidebar of Object.values(sidebars)) {
    walk(sidebar);
  }
  return collected;
}

function collectDocs(docsContent) {
  if (!docsContent || !Array.isArray(docsContent.loadedVersions)) {
    throw new Error(
      'llms-txt: docusaurus-plugin-content-docs did not expose loadedVersions',
    );
  }
  const docs = [];
  for (const version of docsContent.loadedVersions) {
    for (const doc of version.docs || []) {
      if (doc.draft || doc.unlisted) {
        continue;
      }
      docs.push(doc);
    }
    docs.push(...collectGeneratedIndexes(version.sidebars));
  }
  return docs;
}

function collectPosts(blogContent) {
  const posts = (blogContent && blogContent.blogPosts) || [];
  return posts.filter((post) => !post.metadata?.unlisted && !post.metadata?.draft);
}

function collectPages(pagesContent, siteDir, siteConfig) {
  const pages = [];
  for (const page of pagesContent || []) {
    if (!page || page.unlisted || page.draft) {
      continue;
    }
    const sourcePath = resolveAliasedSource(siteDir, page.source);
    let title = page.title || null;
    let description = page.description || null;
    if (page.type === 'jsx' && sourcePath && fs.existsSync(sourcePath)) {
      const meta = extractJsxPageMeta(fs.readFileSync(sourcePath, 'utf8'));
      title = title || meta.title;
      description = description || meta.description;
    }
    const isHome =
      stripTrailingSlash(page.permalink) ===
      stripTrailingSlash(siteConfig.baseUrl);
    pages.push({
      ...page,
      title: title || (isHome ? siteConfig.title : path.basename(page.source || page.permalink)),
      description: description || (isHome ? siteConfig.tagline : ''),
      isHome,
    });
  }
  return pages;
}

function loadLandscape(siteDir) {
  const file = path.join(siteDir, 'data', 'landscape.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const categories = [];
  let published = 0;
  let hub = 0;
  let directory = 0;
  for (const category of data.categories || []) {
    const subcategories = [];
    for (const sub of category.subcategories || []) {
      const items = (sub.items || []).filter(
        (item) => !isTombstone(item),
      );
      published += items.length;
      for (const item of items) {
        if (item.kind === 'hub') {
          hub += 1;
        } else {
          directory += 1;
        }
      }
      subcategories.push({
        key: sub.key,
        label: sub.label,
        items,
      });
    }
    categories.push({
      key: category.key,
      label: category.label,
      description: category.description || '',
      subcategories,
    });
  }
  return {categories, published, hub, directory};
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * The /explore pages (2026-09-29): the field overview, the security board and
 * one guide per area. They are generated by plugins/explore-pages.js, not the
 * pages plugin, so this reads the routes that plugin registered (its routes
 * manifest) and takes each page's title and description from the page itself,
 * as built. The overview comes first, then the other single pages, then the
 * area guides in area order. [] when the plugin built no page.
 */
function collectExplorePages(generatedFilesDir, outDir, siteConfig) {
  const manifestFile = path.join(
    generatedFilesDir,
    'explore-pages',
    'default',
    'routes-manifest.json',
  );
  if (!fs.existsSync(manifestFile)) {
    return [];
  }
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const views = manifest.views || [];
  // A view with one route is a page of its own; a view with many is a family
  // (the area guides), listed after the single pages.
  const single = views.filter((view) => (view.routes || []).length === 1).flatMap((view) => view.routes);
  const families = views.filter((view) => (view.routes || []).length > 1).flatMap((view) => view.routes);
  const ordered = [
    ...single.filter((route) => route === '/explore'),
    ...single.filter((route) => route !== '/explore'),
    ...families,
  ];
  const suffix = ` | ${siteConfig.title}`;
  return ordered.map((route) => {
    const rel = route.replace(/^\//, '');
    const file = [path.join(outDir, `${rel}.html`), path.join(outDir, rel, 'index.html')].find(
      (candidate) => fs.existsSync(candidate),
    );
    if (!file) {
      throw new Error(`llms-txt: explore-pages registered ${route}, but the build has no page for it`);
    }
    const html = fs.readFileSync(file, 'utf8');
    const title = decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? '');
    const description = decodeEntities(
      html.match(
        /<meta[^>]*\bname=(?:"description"|'description'|description)[^>]*\bcontent=(?:"([^"]*)"|'([^']*)')/,
      )?.slice(1).find((value) => value !== undefined) ?? '',
    );
    return {
      title: title.endsWith(suffix) ? title.slice(0, -suffix.length) : title,
      // As the pages plugin spells a permalink: under the baseUrl.
      permalink: `${stripTrailingSlash(siteConfig.baseUrl)}${route}`,
      description,
    };
  });
}

function docsIn(docs, section) {
  return docs.filter((doc) => sectionOf(doc) === section).sort(compareByPermalink);
}

function indexDocsFor(docs, section) {
  const rows = docsIn(docs, section);
  if (!CATALOGUE_SECTIONS.has(section)) {
    return rows;
  }
  return rows.filter((doc) => isIndexDoc(doc) || !hasExternalSource(doc));
}

function pageByRoute(pages, baseUrl, route) {
  const target = stripTrailingSlash(`${stripTrailingSlash(baseUrl)}${route}`);
  return pages.find(
    (page) => stripTrailingSlash(page.permalink) === target,
  );
}

function toLink(siteConfig, item) {
  return {
    title: item.title,
    url: absoluteUrl(siteConfig, item.permalink),
    description: flatten(item.description || ''),
  };
}

function renderDocTwin(title, url, body) {
  const heading = flatten(title) || url;
  const chunks = [`# ${heading}`, '', url];
  const text = String(body || '').trim();
  if (text) {
    chunks.push('', text);
  }
  return `${chunks.join('\n')}\n`;
}

function twinRelPath(siteConfig, permalink) {
  if (!permalink) {
    return null;
  }
  const href = stripTrailingSlash(absoluteUrl(siteConfig, permalink));
  const root = stripTrailingSlash(absoluteUrl(siteConfig, siteConfig.baseUrl));
  if (href !== root && !href.startsWith(`${root}/`)) {
    return null;
  }
  const rel = href === root ? '' : href.slice(root.length + 1);
  if (rel !== 'docs' && !rel.startsWith('docs/')) {
    return null;
  }
  return `${rel}.md`;
}

function writeDocMarkdownTwins({outDir, siteConfig, docs, siteDir}) {
  let count = 0;
  let bytes = 0;
  const seen = new Set();
  for (const doc of docs) {
    const rel = twinRelPath(siteConfig, doc.permalink);
    if (!rel) {
      continue;
    }
    if (seen.has(rel)) {
      throw new Error(`llms-txt: duplicate markdown twin path ${rel}`);
    }
    seen.add(rel);
    const url = absoluteUrl(siteConfig, doc.permalink);
    const body = doc.generatedIndex
      ? flatten(doc.description || '')
      : markdownBody(siteDir, doc.source);
    const text = renderDocTwin(doc.title, url, body);
    const dest = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, text, 'utf8');
    count += 1;
    bytes += Buffer.byteLength(text, 'utf8');
  }
  return {count, bytes};
}

function requireSection(heading, items) {
  if (items.length === 0) {
    throw new Error(
      `llms-txt: section "${heading}" produced no links — generator or content is wrong`,
    );
  }
  const body = items
    .map((item) => listItem(item.title, item.url, item.description))
    .join('\n');
  return `## ${heading}\n\n${body}`;
}

function renderIndex({siteConfig, docs, posts, pages, landscape, blog, explore = []}) {
  const home =
    pages.find((page) => page.isHome) || {
      title: siteConfig.title,
      permalink: siteConfig.baseUrl,
      description: siteConfig.tagline,
    };
  const landscapePage = pageByRoute(pages, siteConfig.baseUrl, '/landscape');
  const materialsPage = pageByRoute(pages, siteConfig.baseUrl, '/materials');
  const opportunityNav = pageByRoute(
    pages,
    siteConfig.baseUrl,
    '/opportunity-navigator',
  );
  const languageNav = pageByRoute(
    pages,
    siteConfig.baseUrl,
    '/language-navigator',
  );

  const siteDocs = SITE_DOC_IDS.map((id) =>
    docs.find((doc) => doc.id === id),
  ).filter(Boolean);

  const whatThisSiteIs = [
    toLink(siteConfig, home),
    ...siteDocs.map((doc) => toLink(siteConfig, doc)),
  ];

  const startHere = docsIn(docs, 'start-here').map((doc) =>
    toLink(siteConfig, doc),
  );
  const handbook = docsIn(docs, 'handbook').map((doc) =>
    toLink(siteConfig, doc),
  );
  const tutorials = docsIn(docs, 'tutorials').map((doc) =>
    toLink(siteConfig, doc),
  );
  const skills = docsIn(docs, 'skills').map((doc) => toLink(siteConfig, doc));
  const tools = indexDocsFor(docs, 'tools').map((doc) =>
    toLink(siteConfig, doc),
  );
  const resources = indexDocsFor(docs, 'learn').map((doc) =>
    toLink(siteConfig, doc),
  );
  const opportunities = indexDocsFor(docs, 'opportunities').map((doc) =>
    toLink(siteConfig, doc),
  );
  const help = docsIn(docs, 'help').map((doc) => toLink(siteConfig, doc));

  const toolsIndex = docs.find((doc) => doc.id === 'tools/index');
  const resourcesIndex = docs.find((doc) => doc.id === 'learn/index');
  const opportunitiesIndex = docs.find(
    (doc) => doc.id === 'opportunities/index',
  );
  const landscapeCategoryByKey = Object.fromEntries(
    landscape.categories.map((category) => [category.key, category]),
  );

  const landscapeLinks = [];
  if (landscapePage) {
    landscapeLinks.push(toLink(siteConfig, landscapePage));
  }
  if (toolsIndex) {
    landscapeLinks.push({
      title: toolsIndex.title,
      url: absoluteUrl(siteConfig, toolsIndex.permalink),
      description: flatten(
        `${landscapeCategoryByKey.tools?.description || toolsIndex.description} ${landscapeCategoryByKey.tools ? `(${landscapeCategoryByKey.tools.subcategories.reduce((n, sub) => n + sub.items.length, 0)} published Landscape entries.)` : ''}`,
      ),
    });
  }
  if (resourcesIndex) {
    landscapeLinks.push({
      title: resourcesIndex.title,
      url: absoluteUrl(siteConfig, resourcesIndex.permalink),
      description: flatten(
        `${landscapeCategoryByKey.resources?.description || resourcesIndex.description} ${landscapeCategoryByKey.resources ? `(${landscapeCategoryByKey.resources.subcategories.reduce((n, sub) => n + sub.items.length, 0)} published Landscape entries.)` : ''}`,
      ),
    });
  }
  if (opportunitiesIndex) {
    landscapeLinks.push({
      title: opportunitiesIndex.title,
      url: absoluteUrl(siteConfig, opportunitiesIndex.permalink),
      description: flatten(
        `${landscapeCategoryByKey.opportunities?.description || opportunitiesIndex.description} ${landscapeCategoryByKey.opportunities ? `(${landscapeCategoryByKey.opportunities.subcategories.reduce((n, sub) => n + sub.items.length, 0)} published Landscape entries.)` : ''}`,
      ),
    });
  }

  // The /explore pages sit with the Landscape: each is drawn from the same
  // catalogue, by area.
  for (const page of explore) {
    landscapeLinks.push(toLink(siteConfig, page));
  }

  const optional = [];
  if (materialsPage) {
    optional.push(toLink(siteConfig, materialsPage));
  }
  if (opportunityNav) {
    optional.push(toLink(siteConfig, opportunityNav));
  }
  if (languageNav) {
    optional.push(toLink(siteConfig, languageNav));
  }
  optional.push({
    title: blog.blogTitle || 'Updates',
    url: absoluteUrl(siteConfig, blog.blogBasePath || `${siteConfig.baseUrl}updates`),
    description: flatten(blog.blogDescription || ''),
  });
  for (const post of [...posts].sort(
    (a, b) =>
      new Date(b.metadata.date).getTime() - new Date(a.metadata.date).getTime(),
  )) {
    optional.push(toLink(siteConfig, post.metadata));
  }
  optional.push({
    title: `${siteConfig.title} — full text`,
    url: absoluteUrl(siteConfig, `${siteConfig.baseUrl}llms-full.txt`),
    description:
      'Fuller ingest: every published doc and Updates post, plus one-line Landscape directory summaries. The file states its own scope in its first lines.',
  });

  const indexUrl = absoluteUrl(siteConfig, `${siteConfig.baseUrl}llms.txt`);
  const fullUrl = absoluteUrl(siteConfig, `${siteConfig.baseUrl}llms-full.txt`);
  const landscapeUrl = landscapePage
    ? absoluteUrl(siteConfig, landscapePage.permalink)
    : absoluteUrl(siteConfig, `${siteConfig.baseUrl}landscape`);

  const details = [
    `This file is a curated index for language models, generated at build time from the site's documentation metadata (titles, descriptions, permalinks), page metadata, and the canonical Landscape map. It is not hand-written.`,
    `It lists starting routes, handbook chapters, tutorial and skill pages, tool/resource/opportunity shelves, the Landscape${explore.length > 0 ? ', and the Explore pages drawn from it (the field overview, the security board and one guide per area)' : ''}. It does not dump every catalogue card.`,
    `The fuller ingest is [${path.basename(fullUrl)}](${fullUrl}). That file states what it includes and what it deliberately omits.`,
    `The Landscape currently contains ${landscape.published} published entries (${landscape.hub} with a local explanatory page, ${landscape.directory} directory-only). Retired rows are excluded. Individual directory cards are summarised in llms-full.txt and shown with dated evidence on ${landscapeUrl}; they are not inlined here.`,
    `Each published documentation page also has a Markdown twin at the same path with a .md suffix, generated at build time from the page source.`,
    `The Optional section is secondary: skip it when a shorter context is enough.`,
  ].join('\n\n');

  return [
    `# ${siteConfig.title}`,
    '',
    `> ${flatten(siteConfig.tagline)}`,
    '',
    details,
    '',
    requireSection('What this site is', whatThisSiteIs),
    '',
    requireSection('Start here', startHere),
    '',
    requireSection('Handbook', handbook),
    '',
    requireSection('Tutorials', tutorials),
    '',
    requireSection('Skills', skills),
    '',
    requireSection('Tools', tools),
    '',
    requireSection('Resources', resources),
    '',
    requireSection('Opportunities', opportunities),
    '',
    requireSection('Help', help),
    '',
    requireSection('Landscape', landscapeLinks),
    '',
    requireSection('Optional', optional),
    '',
    `This index lives at ${indexUrl}.`,
    '',
  ].join('\n');
}

function renderFull({siteConfig, docs, posts, pages, landscape, siteDir, blog, explore = []}) {
  const indexUrl = absoluteUrl(siteConfig, `${siteConfig.baseUrl}llms.txt`);
  const fullUrl = absoluteUrl(siteConfig, `${siteConfig.baseUrl}llms-full.txt`);
  const landscapeUrl = absoluteUrl(siteConfig, `${siteConfig.baseUrl}landscape`);
  const home =
    pages.find((page) => page.isHome) || {
      title: siteConfig.title,
      permalink: siteConfig.baseUrl,
      description: siteConfig.tagline,
    };

  const publishedDocs = docs
    .filter((doc) => !doc.generatedIndex)
    .sort(compareByPermalink);
  const generatedIndexes = docs
    .filter((doc) => doc.generatedIndex)
    .sort(compareByPermalink);

  const parts = [];
  parts.push(`# ${siteConfig.title} — full text`);
  parts.push('');
  parts.push(
    `> Scope of this file, generated at site build from live documentation metadata and source Markdown plus the canonical Landscape map. A model that cannot see this block should not assume the file is complete.`,
  );
  parts.push('');
  parts.push('This file includes:');
  parts.push('');
  parts.push(
    `- The full Markdown body of every published documentation page (${publishedDocs.length} pages: start-here, handbook, tutorials, skills, tools, resources, opportunities, help).`,
  );
  parts.push(
    `- The full Markdown body of every Updates post (${posts.length} posts).`,
  );
  parts.push(
    `- One-line Landscape records (name, summary, official URL) for directory-only entries that do not have a local explanatory page (${landscape.directory} rows).`,
  );
  parts.push(
    `- Titles and descriptions of the site's React pages (home, Landscape, materials, navigators${explore.length > 0 ? ', and the generated Explore pages' : ''}) and of generated handbook category indexes, which have no Markdown source.`,
  );
  parts.push('');
  parts.push('This file deliberately omits:');
  parts.push('');
  parts.push(
    `- Dated evidence facts, typed official links, and other structured fields on Landscape cards. Those live on ${landscapeUrl}. Do not treat a one-line directory row as a checked claim.`,
  );
  parts.push(
    `- The ${landscape.hub} local explanatory pages' Landscape-only fields (they already appear above as full documentation pages).`,
  );
  parts.push('- Retired Landscape rows.');
  parts.push(
    '- HTML chrome, search indexes, logos, and repository files that are not published as site pages.',
  );
  parts.push(
    '- Per-page `.md` twins of HTML routes (those are published next to each documentation page for the copy-as-Markdown control; this file remains the single-file ingest).',
  );
  parts.push('');
  parts.push(
    `The curated index is ${indexUrl}. This dump is ${fullUrl}.`,
  );
  parts.push('');

  parts.push('## Site pages');
  parts.push('');
  for (const page of [home, ...pages.filter((page) => !page.isHome), ...explore].sort(
    compareByPermalink,
  )) {
    parts.push(`### ${page.title}`);
    parts.push('');
    parts.push(`Source: ${absoluteUrl(siteConfig, page.permalink)}`);
    parts.push('');
    if (page.description) {
      parts.push(page.description);
      parts.push('');
    }
  }

  if (generatedIndexes.length > 0) {
    parts.push('## Handbook category indexes');
    parts.push('');
    for (const doc of generatedIndexes) {
      parts.push(`### ${doc.title}`);
      parts.push('');
      parts.push(`Source: ${absoluteUrl(siteConfig, doc.permalink)}`);
      parts.push('');
      if (doc.description) {
        parts.push(flatten(doc.description));
        parts.push('');
      }
    }
  }

  const sectionOrder = [
    'start-here',
    'handbook',
    'tutorials',
    'skills',
    'tools',
    'learn',
    'opportunities',
    'help',
  ];
  const sectionHeading = {
    'start-here': 'Start here',
    handbook: 'Handbook',
    tutorials: 'Tutorials',
    skills: 'Skills',
    tools: 'Tools',
    learn: 'Resources',
    opportunities: 'Opportunities',
    help: 'Help',
  };

  const grouped = new Map();
  for (const doc of publishedDocs) {
    const section = sectionOf(doc);
    if (!grouped.has(section)) {
      grouped.set(section, []);
    }
    grouped.get(section).push(doc);
  }

  for (const section of sectionOrder) {
    const rows = grouped.get(section) || [];
    if (rows.length === 0) {
      continue;
    }
    parts.push(`## ${sectionHeading[section] || section}`);
    parts.push('');
    for (const doc of rows) {
      parts.push(`### ${doc.title}`);
      parts.push('');
      parts.push(`Source: ${absoluteUrl(siteConfig, doc.permalink)}`);
      parts.push('');
      const body = markdownBody(siteDir, doc.source);
      parts.push(body || flatten(doc.description || ''));
      parts.push('');
    }
  }

  const leftover = [...grouped.keys()].filter(
    (section) => !sectionOrder.includes(section),
  );
  if (leftover.length > 0) {
    parts.push('## Other documentation');
    parts.push('');
    for (const section of leftover.sort()) {
      for (const doc of grouped.get(section)) {
        parts.push(`### ${doc.title}`);
        parts.push('');
        parts.push(`Source: ${absoluteUrl(siteConfig, doc.permalink)}`);
        parts.push('');
        parts.push(markdownBody(siteDir, doc.source) || flatten(doc.description || ''));
        parts.push('');
      }
    }
  }

  parts.push(`## ${blog.blogTitle || 'Updates'}`);
  parts.push('');
  if (blog.blogDescription) {
    parts.push(flatten(blog.blogDescription));
    parts.push('');
  }
  const orderedPosts = [...posts].sort(
    (a, b) =>
      new Date(b.metadata.date).getTime() - new Date(a.metadata.date).getTime(),
  );
  for (const post of orderedPosts) {
    parts.push(`### ${post.metadata.title}`);
    parts.push('');
    parts.push(`Source: ${absoluteUrl(siteConfig, post.metadata.permalink)}`);
    const date = post.metadata.date
      ? new Date(post.metadata.date).toISOString().slice(0, 10)
      : null;
    if (date && date !== 'Invalid Date') {
      parts.push(`Date: ${date}`);
    }
    parts.push('');
    parts.push(
      markdownBody(siteDir, post.metadata.source) ||
        flatten(post.metadata.description || ''),
    );
    parts.push('');
  }

  parts.push('## Landscape directory (summaries only)');
  parts.push('');
  parts.push(
    `Directory-only Landscape entries: name, one-line summary, and official URL. These ${landscape.directory} rows are not local pages. Full dated evidence lives on ${landscapeUrl}. Local explanatory pages are already inlined in the documentation sections above and are not repeated here.`,
  );
  parts.push('');

  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      const directoryItems = sub.items.filter((item) => item.kind !== 'hub');
      if (directoryItems.length === 0) {
        continue;
      }
      parts.push(`### ${category.label} / ${sub.label}`);
      parts.push('');
      const lines = [...directoryItems]
        .sort((a, b) =>
          String(a.name || a.id || '').localeCompare(
            String(b.name || b.id || ''),
            'en',
          ),
        )
        .map((item) =>
          listItem(
            item.name || item.id,
            item.homepage || landscapeUrl,
            item.summary || '',
          ),
        );
      parts.push(lines.join('\n'));
      parts.push('');
    }
  }

  return parts.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

function llmsTxtPlugin(context) {
  return {
    name: 'llms-txt',
    async postBuild({outDir, siteConfig, plugins}) {
      const docsPlugin = pluginByName(plugins, 'docusaurus-plugin-content-docs');
      const blogPlugin = pluginByName(plugins, 'docusaurus-plugin-content-blog');
      const pagesPlugin = pluginByName(
        plugins,
        'docusaurus-plugin-content-pages',
      );
      if (!docsPlugin || !docsPlugin.content) {
        throw new Error(
          `llms-txt: docs plugin missing. Loaded: ${(plugins || [])
            .map((plugin) => plugin.name)
            .join(', ')}`,
        );
      }
      if (!blogPlugin || !blogPlugin.content) {
        throw new Error('llms-txt: blog plugin missing');
      }
      if (!pagesPlugin || !pagesPlugin.content) {
        throw new Error('llms-txt: pages plugin missing');
      }

      const docs = collectDocs(docsPlugin.content);
      const posts = collectPosts(blogPlugin.content);
      const pages = collectPages(
        pagesPlugin.content,
        context.siteDir,
        siteConfig,
      );
      const landscape = loadLandscape(context.siteDir);
      const explore = collectExplorePages(
        context.generatedFilesDir,
        outDir,
        siteConfig,
      );
      const blogTagsListPath = blogPlugin.content.blogTagsListPath;
      const blog = {
        blogTitle: blogPlugin.content.blogTitle,
        blogDescription: blogPlugin.content.blogDescription,
        blogBasePath: blogTagsListPath
          ? String(blogTagsListPath).replace(/\/tags\/?$/, '')
          : `${stripTrailingSlash(siteConfig.baseUrl)}/updates`,
      };

      const payload = {
        siteConfig,
        docs,
        posts,
        pages,
        landscape,
        siteDir: context.siteDir,
        blog,
        explore,
      };
      const indexText = renderIndex(payload);
      const fullText = renderFull(payload);

      fs.writeFileSync(path.join(outDir, 'llms.txt'), indexText, 'utf8');
      fs.writeFileSync(path.join(outDir, 'llms-full.txt'), fullText, 'utf8');

      const twins = writeDocMarkdownTwins({
        outDir,
        siteConfig,
        docs,
        siteDir: context.siteDir,
      });

      const indexBytes = Buffer.byteLength(indexText, 'utf8');
      const fullBytes = Buffer.byteLength(fullText, 'utf8');
      console.log(
        `[llms-txt] wrote llms.txt (${indexBytes} bytes, ~${Math.round(
          indexBytes / 4,
        )} tokens) and llms-full.txt (${fullBytes} bytes, ~${Math.round(
          fullBytes / 4,
        )} tokens)`,
      );
      console.log(
        `[llms-txt] wrote ${twins.count} doc markdown twins (${twins.bytes} bytes)`,
      );
    },
  };
}

llmsTxtPlugin.LLMS_TXT_SECTIONS = LLMS_TXT_SECTIONS;
llmsTxtPlugin.CATALOGUE_SECTIONS = CATALOGUE_SECTIONS;
llmsTxtPlugin.renderDocTwin = renderDocTwin;
llmsTxtPlugin.markdownBody = markdownBody;
llmsTxtPlugin.twinRelPath = twinRelPath;
llmsTxtPlugin.absoluteUrl = absoluteUrl;
llmsTxtPlugin.writeDocMarkdownTwins = writeDocMarkdownTwins;

module.exports = llmsTxtPlugin;
