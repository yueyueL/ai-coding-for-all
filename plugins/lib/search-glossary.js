// The glossary's definitions, carried in the search index so a term's meaning
// can lead its results.
//
// WHY (visitor journeys, 2026-11-11): "what is an agent" listed eight
// products named Agent-something, and Enter opened the first, a Python
// framework. The site had the answer — the glossary defines Agent, MCP, Vibe
// coding and ninety more in a sentence or two — and search never offered it.
//
// WHAT. Each term on the glossary page is a level-three heading, so the index
// already holds one heading record per term and, under it, the definition's
// text. This gives each term's heading record a display-only `d`: the
// definition's first sentences, about 220 characters at most. The section
// headings around the terms ("Why the words matter") get none, because the
// terms are read from the page's own `### ` lines. A few kilobytes; not
// indexed (buildIndex indexes `t` alone), so no ranking moves.

const fs = require('node:fs');
const path = require('node:path');

const GLOSSARY_ROUTE = 'docs/start-here/glossary';
const DEFINITION_MAX_CHARS = 220;

/** The term headings, exactly as the page writes them. */
function glossaryTerms(siteDir) {
  const file = path.join(siteDir, 'docs', 'start-here', 'glossary.md');
  if (!fs.existsSync(file)) return new Set();
  const terms = fs.readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => /^###\s+\S/.test(line))
    .map((line) => line.replace(/^###\s+/, '').replace(/\s*\{#[^}]+\}\s*$/, '').replace(/[*_`]/g, '').trim());
  return new Set(terms);
}

/** Whole sentences up to the limit; one long sentence is cut at a word. */
function shortDefinition(text) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  const sentences = clean.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? [clean];
  let out = '';
  for (const sentence of sentences) {
    const next = `${out} ${sentence.trim()}`.trim();
    if (next.length > DEFINITION_MAX_CHARS) break;
    out = next;
  }
  if (out) return out;
  const cut = clean.slice(0, DEFINITION_MAX_CHARS);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:—-]+$/, '')}…`;
}

/** Give the glossary's term headings in `documents` their definitions. */
function addGlossaryDefinitions(documents, baseUrl, terms) {
  if (terms.size === 0) return 0;
  const url = path.posix.join(baseUrl, GLOSSARY_ROUTE);
  const textByHash = new Map();
  for (const document of documents[4] ?? []) {
    if (document.u === url && document.h && !textByHash.has(document.h)) textByHash.set(document.h, document.t);
  }
  let added = 0;
  documents[1] = (documents[1] ?? []).map((document) => {
    if (document.u !== url || !terms.has(document.t)) return document;
    const text = textByHash.get(document.h);
    if (!text) return document;
    added += 1;
    return {...document, d: shortDefinition(text)};
  });
  return added;
}

module.exports = {GLOSSARY_ROUTE, glossaryTerms, shortDefinition, addGlossaryDefinitions};
