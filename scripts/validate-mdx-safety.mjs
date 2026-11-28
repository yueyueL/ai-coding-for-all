// Docs pages are MDX, so they are code. An `import` or `export` in a page
// runs in Node when Docusaurus builds it (in CI on a pull request, and in the
// deploy build after merge), and JSX such as <script>, onError={…} or
// href="javascript:…" is served to every reader on the aicodingforall.org
// origin, which the owner's other Pages sites share. Once the repository is
// public, a fork's pull request that reads like a typo fix in a guide could
// carry one such line through green CI. The hub cannot write one (its
// setFrontMatter refuses any change to a page body, and no operation creates
// pages), so the gap is hand-written docs changes (review 2026-11-28).
//
// This is a tripwire, not a sandbox: it refuses the constructs a page has no
// reason to use, and maintenance/playbooks/review.md asks a person to judge
// every new import, export, JSX element or {…} expression in docs/. Each page
// is parsed with @mdx-js/mdx, the parser @docusaurus/mdx-loader itself uses
// (installed with it), so code blocks and inline code, which are text, never
// trip it, and a line that merely starts with "export" inside a paragraph is
// not an export. Refused:
//
//   - an import from anything but @site/src/components/, @generated/,
//     @docusaurus/, @theme/, @site/data/ or @site/static/img/, or with a ".."
//     segment;
//   - any export;
//   - the elements script, iframe, frame, frameset, object, embed, applet,
//     portal, base, form, meta, link and style (lower case: <Link> is
//     Docusaurus's link);
//   - dangerouslySetInnerHTML, and on* event handler attributes;
//   - javascript:, vbscript: or data: in a link, an image, href, src, to and
//     the other URL attributes;
//   - expressions that name require, import(), import.meta, process,
//     globalThis, global, eval, Function, fetch, window, document, self, top,
//     parent, location, navigator, localStorage, sessionStorage,
//     XMLHttpRequest, WebSocket, setTimeout, setInterval, constructor or
//     __proto__.
//
// Before it reads the docs it proves it can still fail: every case in
// UNSAFE below must be refused with its rule, and SAFE, written the way the
// pages write their imports, components and comments, must pass.
//
//   node scripts/validate-mdx-safety.mjs

import fs from 'node:fs';
import path from 'node:path';
import {createProcessor} from '@mdx-js/mdx';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');

const ALLOWED_IMPORT_ROOTS = ['@site/src/components/', '@generated/', '@docusaurus/', '@theme/', '@site/data/', '@site/static/img/'];
const FORBIDDEN_ELEMENTS = new Set(['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'portal', 'base', 'form', 'meta', 'link', 'style']);
const URL_ATTRIBUTES = new Set(['href', 'src', 'srcSet', 'to', 'action', 'formAction', 'poster', 'xlinkHref', 'xlink:href', 'background', 'cite', 'ping']);
const FORBIDDEN_NAMES = new Set([
  'require', 'process', 'globalThis', 'global', 'eval', 'Function', 'fetch', 'window', 'document', 'self', 'top',
  'parent', 'location', 'navigator', 'localStorage', 'sessionStorage', 'XMLHttpRequest', 'WebSocket', 'setTimeout',
  'setInterval', 'constructor', '__proto__', 'dangerouslySetInnerHTML',
]);

/** What a browser reads as the scheme: control characters and spaces at the
 * ends stripped, tabs and newlines removed anywhere, any case. */
function unsafeScheme(url) {
  const cleaned = String(url).replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '').replace(/[\t\n\r]/g, '').toLowerCase();
  return /^(?:javascript|vbscript|data):/.exec(cleaned)?.[0] ?? null;
}

const isIntrinsic = (name) => typeof name === 'string' && /^[a-z]/.test(name) && !name.includes('.');
const eventHandler = (name, intrinsic) => /^on[A-Z]/.test(name) || (intrinsic && /^on/i.test(name));

const processor = createProcessor({format: 'mdx'});

/**
 * Every refused construct in one page's MDX, as {line, rule, message}.
 * Front matter is blanked first (Docusaurus strips it before MDX reads the
 * page), keeping line numbers.
 */
export function mdxSafetyProblems(source) {
  const text = String(source).replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, (block) => block.replace(/[^\n]/g, ''));
  const problems = [];
  const report = (node, rule, message) => problems.push({line: node?.position?.start?.line ?? node?.loc?.start?.line ?? 0, rule, message});
  let tree;
  try {
    tree = processor.parse(text);
  } catch (error) {
    // The build would refuse it too; say so here rather than pass it.
    return [{line: error.line ?? error.place?.line ?? 0, rule: 'parse', message: `not valid MDX: ${error.reason ?? error.message}`}];
  }

  // A JavaScript tree from an import, an export or an expression. `at` is
  // the MDX node it came from, for the line number; `url` when the tree is
  // the value of a URL attribute, where a data: string is refused too.
  const walkEstree = (estree, at, {url = false} = {}) => {
    const visit = (node, parent) => {
      if (Array.isArray(node)) {
        for (const child of node) visit(child, parent);
        return;
      }
      if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
      const where = node.loc ? {position: {start: {line: node.loc.start.line}}} : at;
      switch (node.type) {
        case 'ImportDeclaration': {
          const from = String(node.source?.value ?? '');
          if (!ALLOWED_IMPORT_ROOTS.some((root) => from.startsWith(root)) || from.split('/').includes('..')) {
            report(where, 'import', `import from '${from}': a page imports only from ${ALLOWED_IMPORT_ROOTS.join(', ')}`);
          }
          break;
        }
        case 'ExportNamedDeclaration':
        case 'ExportDefaultDeclaration':
        case 'ExportAllDeclaration':
          report(where, 'export', 'export in a page: an MDX export is code that runs when the page builds and loads');
          break;
        case 'ImportExpression':
          report(where, 'expression', 'import() in a page');
          break;
        case 'MetaProperty':
          report(where, 'expression', 'import.meta in a page');
          break;
        case 'Identifier':
          if (FORBIDDEN_NAMES.has(node.name)) report(where, 'expression', `'${node.name}' in a page's code`);
          break;
        case 'Literal':
          if (typeof node.value === 'string') {
            if (node.value === 'constructor' || node.value === '__proto__') report(where, 'expression', `'${node.value}' in a page's code`);
            const scheme = unsafeScheme(node.value);
            if (scheme && (scheme !== 'data:' || url)) report(where, 'url', `a ${scheme} string in a page's code`);
          }
          break;
        case 'TemplateElement': {
          const cooked = node.value?.cooked ?? '';
          if (cooked === 'constructor' || cooked === '__proto__') report(where, 'expression', `'${cooked}' in a page's code`);
          const scheme = unsafeScheme(cooked);
          if (scheme && (scheme !== 'data:' || url)) report(where, 'url', `a ${scheme} string in a page's code`);
          break;
        }
        case 'JSXOpeningElement': {
          const name = node.name?.type === 'JSXIdentifier' ? node.name.name : null;
          if (name && FORBIDDEN_ELEMENTS.has(name)) report(where, 'element', `<${name}> in a page`);
          if (node.name?.type === 'JSXMemberExpression') {
            let object = node.name.object;
            while (object?.type === 'JSXMemberExpression') object = object.object;
            if (object?.type === 'JSXIdentifier' && FORBIDDEN_NAMES.has(object.name)) report(where, 'expression', `'${object.name}' in a page's code`);
          }
          for (const attribute of node.attributes ?? []) {
            if (attribute.type !== 'JSXAttribute') continue;
            const attributeName = attribute.name?.type === 'JSXNamespacedName'
              ? `${attribute.name.namespace.name}:${attribute.name.name.name}`
              : attribute.name?.name;
            if (attributeName === 'dangerouslySetInnerHTML') report(where, 'inner-html', 'dangerouslySetInnerHTML in a page');
            else if (attributeName && eventHandler(attributeName, isIntrinsic(name))) report(where, 'handler', `${attributeName} in a page: an event handler is code`);
            const value = attribute.value?.type === 'JSXExpressionContainer' ? attribute.value.expression : attribute.value;
            if (URL_ATTRIBUTES.has(attributeName) && value?.type === 'Literal' && typeof value.value === 'string' && unsafeScheme(value.value)) {
              report(where, 'url', `${attributeName}="${unsafeScheme(value.value)}…" in a page`);
            }
          }
          break;
        }
        default:
          break;
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === 'loc' || key === 'range' || key === 'comments' || key === 'position') continue;
        if (value && typeof value === 'object') visit(value, node);
      }
    };
    visit(estree?.body ?? [], null);
  };

  const walk = (node) => {
    switch (node.type) {
      case 'mdxjsEsm':
        walkEstree(node.data?.estree, node);
        break;
      case 'mdxFlowExpression':
      case 'mdxTextExpression':
        walkEstree(node.data?.estree, node);
        break;
      case 'mdxJsxFlowElement':
      case 'mdxJsxTextElement': {
        const name = node.name ?? '';
        const intrinsic = isIntrinsic(name);
        if (intrinsic && FORBIDDEN_ELEMENTS.has(name)) report(node, 'element', `<${name}> in a page`);
        if (name.includes('.') && FORBIDDEN_NAMES.has(name.split('.')[0])) report(node, 'expression', `'${name.split('.')[0]}' in a page's code`);
        for (const attribute of node.attributes ?? []) {
          if (attribute.type === 'mdxJsxExpressionAttribute') {
            walkEstree(attribute.data?.estree, node);
            continue;
          }
          if (attribute.name === 'dangerouslySetInnerHTML') report(node, 'inner-html', 'dangerouslySetInnerHTML in a page');
          else if (eventHandler(attribute.name, intrinsic)) report(node, 'handler', `${attribute.name} in a page: an event handler is code`);
          if (attribute.value && typeof attribute.value === 'object') {
            walkEstree(attribute.value.data?.estree, node, {url: URL_ATTRIBUTES.has(attribute.name)});
          } else if (typeof attribute.value === 'string' && URL_ATTRIBUTES.has(attribute.name) && unsafeScheme(attribute.value)) {
            report(node, 'url', `${attribute.name}="${unsafeScheme(attribute.value)}…" in a page`);
          }
        }
        break;
      }
      case 'link':
      case 'image':
      case 'definition':
        if (unsafeScheme(node.url ?? '')) report(node, 'url', `a ${node.type} to ${unsafeScheme(node.url)}… in a page`);
        break;
      default:
        break;
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(tree);
  const seen = new Set();
  return problems.filter((problem) => {
    const key = `${problem.line} ${problem.rule} ${problem.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ---- the tripwire can still fail ---------------------------------------------

/** Each refused construct alone, with the rule it must trip. */
export const UNSAFE = [
  ['import', "import fs from 'node:fs'"],
  ['import', "import evil from './evil.js'"],
  ['import', "import up from '@site/src/components/../../scripts/hub.mjs'"],
  ['import', "import pkg from '@site/package.json'"],
  ['export', "export const x = 1"],
  ['export', "export default function Page() { return null }"],
  ['export', "export * from '@site/src/components/Icon'"],
  ['element', '<script>alert(1)</script>'],
  ['element', '<iframe src="https://example.org/" />'],
  ['element', '<object data="https://example.org/x.swf" />'],
  ['element', '<embed src="https://example.org/x.swf" />'],
  ['element', '<base href="https://example.org/" />'],
  ['element', '<form action="https://example.org/collect">Name</form>'],
  ['element', '<meta httpEquiv="refresh" content="0;url=https://example.org/" />'],
  ['element', '<link rel="stylesheet" href="https://example.org/x.css" />'],
  ['element', '<style>{"body{display:none}"}</style>'],
  ['element', 'A sentence with <script>alert(1)</script> inside.'],
  ['element', '{<script>alert(1)</script>}'],
  ['inner-html', '<div dangerouslySetInnerHTML={{__html: "<img src=x>"}} />'],
  ['handler', '<img src="/img/x.png" alt="" onError={() => 1} />'],
  ['handler', '<span onclick="alert(1)">hi</span>'],
  ['handler', '<Link to="/docs" onClick={() => 1}>docs</Link>'],
  ['url', '<a href="javascript:alert(1)">x</a>'],
  ['url', '<a href=" JavaScript:alert(1)">x</a>'],
  ['url', '<Link to="vbscript:msgbox(1)">x</Link>'],
  ['url', '<img src="data:image/svg+xml,<svg onload=alert(1)>" alt="" />'],
  ['url', "<a href={'javascript:alert(1)'}>x</a>"],
  ['url', "<img src={'data:image/svg+xml,x'} alt=\"\" />"],
  ['url', "{<a href={'data:text/html,x'}>x</a>}"],
  ['url', '[click](javascript:alert(1))'],
  ['url', '![x](data:image/png;base64,AAAA)'],
  ['url', '[x]: javascript:alert(1)\n\nSee [x].'],
  ['expression', "{require('node:child_process')}"],
  ['expression', "{import('node:fs')}"],
  ['expression', '{process.env.SECRET}'],
  ['expression', '{globalThis.alert(1)}'],
  ['expression', '{eval("1")}'],
  ['expression', '{Function("return 1")()}'],
  ['expression', "{fetch('https://example.org/')}"],
  ['expression', '{window.location}'],
  ['expression', '{document.cookie}'],
  ['expression', "{[].map['constructor']('return 1')()}"],
  ['expression', '<ShelfLandscape data={window.x} />'],
  ['expression', '<Icon {...{onClick: globalThis.alert}} />'],
];

/** Written the way the pages write them: none of it may trip. */
export const SAFE = [
  "import ShelfLandscape from '@site/src/components/ShelfLandscape';",
  "import shelf from '@generated/materials-index/default/shelf-courses-you-can-finish.json';",
  "import Link from '@docusaurus/Link';",
  "import watchlist from '@site/data/watchlist.json';",
  "import draft480 from '@site/static/img/figures/first-conversation--draft-and-check-480.webp';",
  '',
  '<ShelfLandscape data={shelf} intro={<>Courses you can finish.</>} />',
  '',
  '{/* A maintainer\'s note, in a comment. */}',
  '',
  '<ul>{watchlist.items.map((item) => (<li key={item.name}>{item.name}</li>))}</ul>',
  '',
  '<img src={draft480} alt="A draft and its check" width="480" height="270" loading="lazy" />',
  '',
  '<details><summary>More</summary>A [link](https://example.org/) and [another page](/docs/start-here).</details>',
  '',
  'Keep an',
  'export of anything you would be sad to lose.',
  '',
  '```html',
  '<script>alert("a code sample is text")</script>',
  '```',
  '',
  'Inline `<iframe src="javascript:x">` and `{process.env}` are text too.',
].join('\n');

function negativeControl() {
  const failures = [];
  for (const [rule, mdx] of UNSAFE) {
    const found = mdxSafetyProblems(`---\ntitle: Fixture\n---\n\n${mdx}\n`);
    if (!found.some((problem) => problem.rule === rule)) {
      failures.push(`'${mdx}' should trip '${rule}', but ${found.length ? `tripped ${found.map((p) => p.rule).join(', ')}` : 'passed'}`);
    }
  }
  const safe = mdxSafetyProblems(`---\ntitle: Fixture\n---\n\n${SAFE}\n`);
  for (const problem of safe) failures.push(`the safe sample tripped '${problem.rule}' on line ${problem.line}: ${problem.message}`);
  return failures;
}

function docsFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true})
    .flatMap((entry) => {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) return docsFiles(full);
      return /\.mdx?$/.test(entry.name) ? [full] : [];
    })
    .sort();
}

function main() {
  const control = negativeControl();
  if (control.length) {
    console.error(`MDX safety: the tripwire can no longer fail as it should (${control.length}):`);
    for (const failure of control) console.error(`- ${failure}`);
    process.exitCode = 1;
    return;
  }
  const files = docsFiles(docsRoot);
  const errors = [];
  for (const file of files) {
    const rel = path.relative(projectRoot, file);
    for (const problem of mdxSafetyProblems(fs.readFileSync(file, 'utf8'))) {
      errors.push(`${rel}:${problem.line}: ${problem.rule} — ${problem.message}`);
    }
  }
  if (errors.length) {
    console.error(`MDX safety failed with ${errors.length} error(s). Docs pages are code; see the top of scripts/validate-mdx-safety.mjs:`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`MDX safety passed: ${files.length} docs pages; ${UNSAFE.length} unsafe fixtures refused and the safe sample passed.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
