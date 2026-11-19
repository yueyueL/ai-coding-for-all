const {loadSearchFragment} = require('./search-html-adapter');

// Coupled deliberately to src/theme/Mermaid's generated fallback. Body prose
// can contain authored literal <button> or <p> examples: never parse or strip
// the whole body as HTML. An unfamiliar wrapper is left unchanged for review.
const DIAGRAM_CLASS = 'mermaid-noscript alert alert--secondary margin-bottom--md';
const DIAGRAM_WRAPPER = /<div class="mermaid-noscript alert alert--secondary margin-bottom--md">[\s\S]*?<\/div>/g;

function readableGeneratedDiagramText(text) {
  if (typeof text !== 'string' || !text.includes('<div class="mermaid-noscript ')) return text;
  return text.replace(DIAGRAM_WRAPPER, (raw) => {
    const $ = loadSearchFragment(raw);
    const wrapper = $.root().children();
    const paragraph = wrapper.children('p');
    const source = wrapper.children('details');
    if (
      wrapper.length !== 1 || !wrapper.is('div') ||
      wrapper.attr('class') !== DIAGRAM_CLASS ||
      paragraph.length !== 1 || paragraph.children('strong').length !== 1 ||
      source.length !== 1 || source.children('summary').length !== 1 ||
      source.children('pre').length !== 1 ||
      wrapper.children().length !== 2
    ) return raw;
    // The paragraph holds the complete accessible title and description.
    // Its interior text/Unicode stays intact; only generated markup/source
    // disappears. Some HTML parsers implicitly close p before details.
    const readable = paragraph.clone();
    readable.find('details, pre').remove();
    return readable.text().trim();
  });
}

function compactBodyText(text, maxCharacters) {
  if (typeof text !== 'string' || text.length <= maxCharacters) {
    return text;
  }
  const window = text.slice(0, maxCharacters + 1);
  const sentenceEnds = [
    window.lastIndexOf('. '),
    window.lastIndexOf('? '),
    window.lastIndexOf('! '),
  ];
  const sentenceEnd = Math.max(...sentenceEnds);
  if (sentenceEnd >= maxCharacters * 0.65) {
    return window.slice(0, sentenceEnd + 1);
  }
  const wordEnd = window.lastIndexOf(' ');
  return window.slice(0, wordEnd > 0 ? wordEnd : maxCharacters).trimEnd();
}

function searchBodyText(text, maxCharacters) {
  const prose = readableGeneratedDiagramText(text);
  return maxCharacters === undefined ? prose : compactBodyText(prose, maxCharacters);
}

function searchBodyDocument(document, partitionIndex, maxCharacters) {
  if (partitionIndex !== 4) return document;
  const text = searchBodyText(document.t, maxCharacters);
  return text === document.t ? document : {...document, t: text};
}

module.exports = {DIAGRAM_CLASS, readableGeneratedDiagramText, compactBodyText, searchBodyText, searchBodyDocument};
