import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {readableGeneratedDiagramText, searchBodyText, searchBodyDocument} = require(
  process.env.SEARCH_BODY_PROSE_UNDER_TEST || '../plugins/lib/search-body-prose',
);
const {parseSearchPage} = require('../plugins/lib/search-html-adapter');

const wrapper = '<div class="mermaid-noscript alert alert--secondary margin-bottom--md"><p><strong>Files &amp; boundaries · 文件</strong> — Keep&nbsp;this description, including &lt;button&gt; and “quotes”.</p><details><summary>Show the diagram as text</summary><pre>flowchart TD\naccTitle: Files &amp; boundaries\naccDescr: Keep this description\n A --&gt; B</pre></details></div>';
const readable = 'Files & boundaries · 文件 — Keep\u00a0this description, including <button> and “quotes”.';
const before = 'Authored <button>, <p>, <div onclick> and </p> before.  ';
const after = '  After: <button type="button"> and <p> examples are useful.';
assert.equal(readableGeneratedDiagramText(before + wrapper + after), before + readable + after,
  'only the generated wrapper changes; outside authored HTML-like prose is byte-exact');
assert.equal(readableGeneratedDiagramText(wrapper + ' between ' + wrapper), readable + ' between ' + readable);
assert.equal(readableGeneratedDiagramText(before + after), before + after);
for (const unfamiliar of [
  wrapper.replace('mermaid-noscript alert alert--secondary margin-bottom--md', 'authored-example'),
  wrapper.replace('margin-bottom--md', 'future-class'),
  wrapper.replace('<strong>', '<em>').replace('</strong>', '</em>'),
  wrapper.replace('<details>', '<aside>').replace('</details>', '</aside>'),
  wrapper.replace('</div>', ''),
  wrapper.replace('</details>', '</details><p>Extra authored text</p>'),
]) assert.equal(readableGeneratedDiagramText(unfamiliar), unfamiliar, 'unrecognized/malformed markup remains prose, rather than being silently sanitized');

const document = {i: 17, t: before + wrapper + after, s: 'Authored heading', u: '/docs/example', h: '#section', p: 7, custom: ['retain', 3]};
for (const partition of [0, 1, 2, 3]) assert.strictEqual(searchBodyDocument(document, partition, 50), document,
  'title/headings/descriptions/keywords are untouched, including their metadata');
assert.deepEqual(searchBodyDocument(document, 4), {...document, t: before + readable + after});
assert.equal(searchBodyText(wrapper + ' A final helpful sentence.', 1800), readable + ' A final helpful sentence.',
  'normalization must happen before the root cap spends its budget on raw diagram source');
const longSource = wrapper.replace(' A --&gt; B', ' A --&gt; B'.repeat(400));
assert.equal(searchBodyText(longSource + ' Still-readable ending.', 1800), readable + ' Still-readable ending.');
assert.equal(searchBodyText('word '.repeat(500), 1800).length <= 1800, true, 'the existing root cap remains enforced');

// The upstream parser deliberately sees noscript children as raw text.
// Selecting only the control's parent works; broad noscript exclusion would
// discard the useful diagram title/description that the helper preserves.
const note = '<p class="hint_test">Filters need JavaScript. Everything below is still listed, with its sources and dates.</p>';
const html = '<html><head><meta name="description" content="Keep the description"><meta name="keywords" content="one,two"></head><body><article><header><h1>Keep the title</h1></header><p>Keep authored &lt;button&gt;.</p><noscript data-search-control="">' + note + '</noscript><noscript>' + wrapper + '</noscript><h2 id="next">Next<a class="hash-link" href="#next">#</a></h2><p>Keep the next section.</p></article></body></html>';
const raw = parseSearchPage(html, 'docs', '/docs/example', {ignoreCssSelectors: ['pre']});
const parsed = parseSearchPage(html, 'docs', '/docs/example', {ignoreCssSelectors: ['pre', 'noscript[data-search-control]']});
assert.deepEqual({...parsed, sections: []}, {...raw, sections: []}, 'title/description/keywords/breadcrumb metadata stay exact');
assert.deepEqual(parsed.sections.map(({content, ...metadata}) => metadata), raw.sections.map(({content, ...metadata}) => metadata),
  'section identity and headings stay exact');
assert.ok(raw.sections[0].content.includes(note), 'fixture proves descendant pre exclusion cannot reach raw noscript markup');
assert.ok(!parsed.sections[0].content.includes('Filters need JavaScript'));
assert.ok(parsed.sections[0].content.includes('mermaid-noscript'), 'the control selector must not remove diagram fallbacks');
assert.equal(readableGeneratedDiagramText(parsed.sections[0].content), 'Keep authored <button>. ' + readable);
assert.deepEqual(parsed.sections.slice(1), raw.sections.slice(1), 'unrelated authored sections stay byte-exact');
console.log('Search body prose passed: exact generated wrapper, Unicode/entities, authored HTML controls, body-only scope, pre-cap order and control-only noscript exclusion.');
