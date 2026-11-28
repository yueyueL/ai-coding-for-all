// Selectors that make Chrome restyle the whole document.
//
// WHY. A selector like `html:has([data-people-list-head]) main :focus` hangs
// its subject on a :has() or on [data-has-hydrated] on <html> (or <body>).
// Chrome records, for each class, attribute and :has() a rule names left of
// its subject, which descendants to restyle when that changes; a subject with
// no class, id, attribute or tag (a bare :focus, :focus:not(...), *) leaves it
// nothing to narrow by, so the answer becomes "every element under <html>".
// Docusaurus flips <html data-has-hydrated> once on every page, and once a
// :has() on <html> has been matched, any change to something any :has()
// argument names (a tile's details[open], a class, a style) walks up to it.
// On /landscape that was ~58,000 elements per change, on /people ~33,000
// (final review, 2026-11-28). Key such a rule on the page's own wrapper class
// instead: src/pages/landscape.module.css.
//
// HOW. The built stylesheet, read as text: every style rule's selectors, at
// any depth of @media/@supports/@container/@layer, split into compounds. A
// selector is reported when a compound left of its subject carries :has( or
// [data-has-hydrated (however <html> is spelled), and the subject keeps no class,
// id, attribute or tag once every (...) argument is set aside (:not() narrows
// nothing; an :is()/:where() counts only when each of its arguments would).

const GROUPING_AT_RULES = new Set(['media', 'supports', 'container', 'layer', 'document', 'scope', 'starting-style']);

function skipString(text, at) {
  const quote = text[at];
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === quote) return i;
  }
  return text.length - 1;
}

function skipBlock(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\\') i += 1;
    else if (ch === '"' || ch === "'") i = skipString(text, i);
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return text.length;
}

/** Every style rule's selector list (its prelude), in source order. */
export function styleRulePreludes(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const preludes = [];
  const walk = (start) => {
    let prelude = '';
    let i = start;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') {
        prelude += text.slice(i, i + 2);
        i += 2;
      } else if (ch === '"' || ch === "'") {
        const end = skipString(text, i);
        prelude += text.slice(i, end + 1);
        i = end + 1;
      } else if (ch === '{') {
        const head = prelude.trim();
        prelude = '';
        const atRule = head.startsWith('@') ? (head.slice(1).match(/^[-\w]+/)?.[0] ?? '').toLowerCase() : null;
        if (atRule === null) {
          preludes.push(head);
          i = skipBlock(text, i);
        } else if (GROUPING_AT_RULES.has(atRule)) {
          i = walk(i + 1);
        } else {
          // @font-face, @keyframes, @property, @page...: no selectors inside.
          i = skipBlock(text, i);
        }
      } else if (ch === '}') {
        return i + 1;
      } else if (ch === ';') {
        // A statement at-rule (@import, @layer a, b;) ends here.
        prelude = '';
        i += 1;
      } else {
        prelude += ch;
        i += 1;
      }
    }
    return i;
  };
  walk(0);
  return preludes;
}

// Splits `text` where `cut(text, i)` returns a length, outside (), [] and
// strings.
function splitTopLevel(text, cut) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\\') {
      current += text.slice(i, i + 2);
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const end = skipString(text, i);
      current += text.slice(i, end + 1);
      i = end;
      continue;
    }
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    const length = depth === 0 ? cut(text, i) : 0;
    if (length > 0) {
      parts.push(current);
      current = '';
      i += length - 1;
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

export const selectorList = (prelude) => splitTopLevel(prelude, (text, i) => (text[i] === ',' ? 1 : 0));

/** A complex selector's compounds, left to right, without combinators. */
export const compounds = (selector) => splitTopLevel(selector, (text, i) => (/[\s>+~]/.test(text[i]) ? 1 : 0));

// The compound with every (...) argument set aside, and the arguments of its
// :is()/:where() pseudo-classes.
function strip(compound) {
  let kept = '';
  const logical = [];
  let depth = 0;
  let open = -1;
  for (let i = 0; i < compound.length; i += 1) {
    const ch = compound[i];
    if (ch === '\\') {
      if (depth === 0) kept += compound.slice(i, i + 2);
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const end = skipString(compound, i);
      if (depth === 0) kept += compound.slice(i, end + 1);
      i = end;
      continue;
    }
    if (ch === '(') {
      if (depth === 0) open = i;
      depth += 1;
      continue;
    }
    if (ch === ')') {
      depth -= 1;
      if (depth === 0 && /:(?:is|where|matches|any)$/i.test(kept)) logical.push(compound.slice(open + 1, i));
      continue;
    }
    if (depth === 0) kept += ch;
  }
  return {kept, logical};
}

/** Whether the compound names a class, id, attribute or tag Chrome can key on. */
export function keyedCompound(compound) {
  const {kept, logical} = strip(compound);
  // A tag (or ns|tag), then any class, id or attribute outside a pseudo's name.
  if (/^(?:[-\w]+\|)?-?[_a-zA-Z\\][-\w\\]*/.test(kept) && !kept.startsWith('*')) return true;
  if (/[.#[]/.test(kept.replace(/::?[-\w]+/g, ''))) return true;
  return logical.some((args) => selectorList(args).every((arg) => keyedCompound(compounds(arg).at(-1) ?? '')));
}

// Any compound left of the subject that carries :has() or [data-has-hydrated],
// however <html> is spelled: html, :root, a class or attribute Docusaurus puts
// on <html> (.docs-doc-page, [data-theme]), or inside :is()/:where(). Keyed
// only on the tag at first, it missed `.docs-doc-page:has(.x) :focus` and
// `:is(html:has(.x)) :focus` (review, 2026-11-28).
const anchoredOnRoot = (compound) => /:has\(|\[data-has-hydrated/i.test(compound);

/**
 * The selectors in `css` whose subject Chrome cannot narrow, behind a :has()
 * or [data-has-hydrated] on <html>/<body>, and how many selectors were read.
 */
export function wholeDocumentRestyleSelectors(css) {
  const found = [];
  let read = 0;
  for (const prelude of styleRulePreludes(css)) {
    for (const selector of selectorList(prelude)) {
      read += 1;
      const parts = compounds(selector);
      if (parts.length > 1 && parts.slice(0, -1).some(anchoredOnRoot) && !keyedCompound(parts.at(-1))) {
        found.push(selector);
      }
    }
  }
  return {found, read};
}
