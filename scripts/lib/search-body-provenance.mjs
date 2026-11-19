import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {loadSearchDocument, loadSearchFragment, parseSearchPage} = require('../../plugins/lib/search-html-adapter');
const {DIAGRAM_CLASS, readableGeneratedDiagramText, searchBodyText} = require('../../plugins/lib/search-body-prose');

const AUTHORED_CONTROLS = [
  ['/docs/skills/accessibility', '#why-this-is-an-ai-era-skill', ['<div>']],
  ['/docs/skills/accessibility', '#the-core-moves', ['<button>', '<a>', '<div onclick>']],
  ['/docs/skills/accessibility', '#worked-example', ['<div>']],
  ['/docs/tutorials/projects/build-a-study-session-tracker', '#6-test-from-the-spec-not-from-the-code', ['<button>', '<div>']],
  ['/docs/tutorials/setup/vscode-copilot-free-first-session', '#5-request-a-suggestion-not-an-uncontrolled-rewrite', ['<p>', '</p>']],
];

function filesBelow(folder, extension) {
  return fs.readdirSync(folder, {withFileTypes: true}).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? filesBelow(file, extension) : file.endsWith(extension) ? [file] : [];
  });
}

function configuredIgnoreSelectors(siteDir) {
  const source = fs.readFileSync(path.join(siteDir, 'docusaurus.config.ts'), 'utf8');
  const literal = /ignoreCssSelectors:\s*(\[[\s\S]*?\n\s*\])/.exec(source)?.[1];
  if (!literal) throw new Error('Cannot find the configured Search ignore-selector literal');
  // Evaluate this bounded literal only, never the app configuration/plugin.
  const selectors = vm.runInNewContext(literal, Object.create(null), {timeout: 1000});
  if (!Array.isArray(selectors) || !selectors.every((item) => typeof item === 'string')) {
    throw new Error('Search ignore selectors must remain a literal list of strings');
  }
  return Array.from(selectors);
}

export function auditSearchBodyProvenance({buildRoot, siteDir, contexts, maxCharacters}) {
  const issues = [];
  const report = {indexes: 0, bodyRecords: 0, matchedBodies: 0, diagrams: 0, authoredControls: 0, nativeControls: 0};
  const ignoreCssSelectors = configuredIgnoreSelectors(siteDir);
  if (!ignoreCssSelectors.includes('noscript[data-search-control]')) issues.push('Search must exclude only the marked control noscript parent');
  const pages = new Map();
  const parsedPage = (url) => {
    if (pages.has(url)) return pages.get(url);
    const pathname = new URL(url, 'https://hub.invalid').pathname;
    const start = pathname.indexOf('/docs');
    if (start < 0 || !/^\/docs(?:\/|$)/.test(pathname.slice(start))) return null;
    const relative = decodeURIComponent(pathname.slice(start + 1));
    const file = [path.join(buildRoot, relative + '.html'), path.join(buildRoot, relative, 'index.html')].find(fs.existsSync);
    if (!file) throw new Error(`Search source HTML is missing for ${url}`);
    const parsed = parseSearchPage(fs.readFileSync(file, 'utf8'), 'docs', url, {ignoreCssSelectors});
    pages.set(url, parsed);
    return parsed;
  };
  const indexed = [];
  for (const context of ['', ...contexts.map((entry) => entry.path)]) {
    const file = `search-index${context ? '-' + context.replace(/\//g, '-') : ''}.json`;
    const partitions = JSON.parse(fs.readFileSync(path.join(buildRoot, file), 'utf8'));
    const titleById = new Map(partitions[0].documents.map((document) => [document.i, document]));
    const body = partitions[4]?.documents ?? [];
    report.indexes++;
    for (const document of body) {
      report.bodyRecords++;
      const page = parsedPage(document.u);
      if (!page) {issues.push(`${file}: body ${document.i} has no authored source page`);continue;}
      const section = page.sections.find((entry) => entry.hash === document.h && entry.title === document.s);
      const title = titleById.get(document.p);
      if (!section || !title || title.u !== document.u || title.t !== page.pageTitle || !Number.isInteger(document.i)) {
        issues.push(`${file}: body ${document.i} changed its source/heading/parent identity`);continue;
      }
      const expected = searchBodyText(section.content, context ? undefined : maxCharacters);
      if (document.t !== expected) issues.push(`${file}: body ${document.i} differs from exact normalized authored section ${document.u}${document.h}`);
      else report.matchedBodies++;
      if (document.t.includes('<div class="mermaid-noscript ') || /<p class="[^"]*">Filters need JavaScript\./.test(document.t)) {
        issues.push(`${file}: body ${document.i} still contains generated fallback markup`);
      }
    }
    indexed.push({context, body});
  }
  const rootBody = indexed.find((entry) => entry.context === '').body;
  for (const [route, hash, tokens] of AUTHORED_CONTROLS) {
    const document = rootBody.find((entry) => entry.u.endsWith(route) && entry.h === hash);
    if (!document || !tokens.every((token) => document.t.includes(token))) issues.push(`Authored inline-code explanation changed: ${route}${hash}`);
    else report.authoredControls++;
  }

  // Actual fallback HTML is still the no-JS reader's complete source. Read
  // it independently of the index, including diagrams on link-list pages.
  for (const file of filesBelow(path.join(buildRoot, 'docs'), '.html')) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('mermaid-noscript') && !html.includes('Filters need JavaScript. Everything below is still listed')) continue;
    const $ = loadSearchDocument(html);
    $('article noscript').each((_i, node) => {
      const raw = $(node).text();
      if (raw.includes('Filters need JavaScript. Everything below is still listed')) {
        report.nativeControls++;
        if ($(node).attr('data-search-control') === undefined || !raw.includes('sources and dates.')) issues.push(`${file}: native shelf control note or its exact marker is missing`);
      }
      if (!raw.includes(`class="${DIAGRAM_CLASS}"`)) return;
      report.diagrams++;
      const fragment = loadSearchFragment(raw);
      const wrapper = fragment(`div[class="${DIAGRAM_CLASS}"]`);
      const source = wrapper.children('details').children('pre').text();
      const title = /^\s*accTitle:\s*(.+)$/m.exec(source)?.[1]?.trim();
      const description = /^\s*accDescr:\s*(.+)$/m.exec(source)?.[1]?.trim();
      const expected = `${title} — ${description}`;
      if (!title || !description || readableGeneratedDiagramText(raw) !== expected || !wrapper.find('details > summary').text().includes('Show the diagram as text')) {
        issues.push(`${file}: complete no-script diagram title/description/source no longer agree`);
      }
    });
  }
  const sourceDiagrams = filesBelow(path.join(siteDir, 'docs'), '.md').reduce((count, file) => count + (fs.readFileSync(file, 'utf8').match(/^```mermaid\s*$/gm)?.length ?? 0), 0);
  if (report.diagrams !== sourceDiagrams) issues.push(`No-script diagram census differs: ${report.diagrams} emitted / ${sourceDiagrams} authored`);
  if (report.authoredControls !== 5) issues.push('All five authored inline-HTML control records must remain readable');
  return {issues, ...report};
}
