// The string literals of a JavaScript/TypeScript source, comments skipped.
//
// Written for scripts/test-shelf-key-literals.mjs, which must find every place
// the code names a shelf by its key — a quoted 'forums-qa' in a Set, a map key,
// a comparison — and must NOT be fooled by the same word in a comment, a URL
// inside a string, a quote inside a regular expression (materials-index.js has
// /^["']|["']$/g, which a naive quote scan reads as the start of a string and
// then swallows the next real literal), or an apostrophe in JSX text ("don't"
// between two tags is prose, not the start of a string). No dependency: a small
// scanner that knows strings, template literals (interpolations are scanned as
// code), comments, the usual regex-literal heuristic and — with `jsx` — JSX
// elements, whose attribute strings are literals and whose text is not.

const EXPRESSION_STARTERS = new Set([
  '', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^',
  'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', '=>',
]);

/**
 * @param {string} source
 * @param {{jsx?: boolean}} [options] `jsx` for .tsx/.jsx files.
 * @returns {{value: string, line: number, quote: string}[]} every '…', "…"
 *   and interpolation-free `…` literal, with the 1-based line it starts on.
 */
export function stringLiterals(source, {jsx = false} = {}) {
  const out = [];
  const n = source.length;
  let i = 0;
  let line = 1;
  // The last significant token, which decides whether '/' is a regex and
  // whether '<' opens a JSX element.
  let last = '';

  const step = () => {
    if (source[i] === '\n') line += 1;
    i += 1;
  };

  const readQuoted = (quote) => {
    const startLine = line;
    let value = '';
    i += 1;
    while (i < n && source[i] !== quote) {
      if (source[i] === '\\') {
        value += source[i];
        step();
      }
      if (source[i] === '\n' && quote !== '`') break; // unterminated: stop at the line
      value += source[i] ?? '';
      step();
    }
    i += 1;
    out.push({value, line: startLine, quote});
    last = 'str';
  };

  const readTemplate = () => {
    const startLine = line;
    let value = '';
    let interpolated = false;
    i += 1;
    while (i < n && source[i] !== '`') {
      if (source[i] === '\\') {
        value += source[i];
        step();
        value += source[i] ?? '';
        step();
        continue;
      }
      if (source[i] === '$' && source[i + 1] === '{') {
        interpolated = true;
        i += 2;
        scanCode(true);
        continue;
      }
      value += source[i];
      step();
    }
    i += 1;
    if (!interpolated) out.push({value, line: startLine, quote: '`'});
    last = 'str';
  };

  const readRegex = () => {
    let inClass = false;
    i += 1;
    while (i < n && source[i] !== '\n') {
      const char = source[i];
      if (char === '\\') {
        i += 2;
        continue;
      }
      if (char === '[') inClass = true;
      else if (char === ']') inClass = false;
      else if (char === '/' && !inClass) {
        i += 1;
        while (i < n && /[a-z]/i.test(source[i])) i += 1;
        break;
      }
      i += 1;
    }
    last = 'regex';
  };

  const skipSpace = () => {
    while (i < n && /\s/.test(source[i])) step();
  };

  // <Tag attr="literal" attr={code} {...spread}>text {code} <Child/></Tag>
  const readJsxElement = () => {
    i += 1; // '<'
    skipSpace();
    if (source[i] === '>') {
      i += 1; // fragment <>
    } else {
      while (i < n && /[A-Za-z0-9_$.:-]/.test(source[i])) i += 1; // tag name
      // attributes
      for (;;) {
        skipSpace();
        if (i >= n) return;
        if (source[i] === '/' && source[i + 1] === '>') {
          i += 2;
          last = 'jsx';
          return;
        }
        if (source[i] === '>') {
          i += 1;
          break;
        }
        if (source[i] === '{') {
          i += 1;
          scanCode(true);
          continue;
        }
        if (source[i] === '"' || source[i] === "'") {
          readQuoted(source[i]);
          continue;
        }
        step(); // attribute name characters, '='
      }
    }
    // children
    while (i < n) {
      if (source[i] === '<' && source[i + 1] === '/') {
        while (i < n && source[i] !== '>') step();
        i += 1;
        last = 'jsx';
        return;
      }
      if (source[i] === '<') {
        readJsxElement();
        continue;
      }
      if (source[i] === '{') {
        i += 1;
        scanCode(true);
        continue;
      }
      step(); // text: prose, never a literal
    }
  };

  // Code until the end of input, or — inside `${…}`, a JSX `{…}` — the brace
  // that closes it.
  function scanCode(untilBrace) {
    let depth = 0;
    while (i < n) {
      const char = source[i];
      const next = source[i + 1];
      if (/\s/.test(char)) {
        step();
        continue;
      }
      if (char === '/' && next === '/') {
        while (i < n && source[i] !== '\n') i += 1;
        continue;
      }
      if (char === '/' && next === '*') {
        i += 2;
        while (i < n && !(source[i] === '*' && source[i + 1] === '/')) step();
        i += 2;
        continue;
      }
      if (char === "'" || char === '"') {
        readQuoted(char);
        continue;
      }
      if (char === '`') {
        readTemplate();
        continue;
      }
      if (char === '/' && EXPRESSION_STARTERS.has(last)) {
        readRegex();
        continue;
      }
      if (
        jsx &&
        char === '<' &&
        EXPRESSION_STARTERS.has(last) &&
        (next === '>' || /[A-Za-z]/.test(next ?? ''))
      ) {
        readJsxElement();
        continue;
      }
      if (untilBrace) {
        if (char === '{') depth += 1;
        if (char === '}') {
          if (depth === 0) {
            i += 1;
            last = '}';
            return;
          }
          depth -= 1;
        }
      }
      if (/[A-Za-z0-9_$]/.test(char)) {
        let word = '';
        while (i < n && /[A-Za-z0-9_$]/.test(source[i])) word += source[i++];
        last = word;
        continue;
      }
      if (char === '=' && next === '>') {
        i += 2;
        last = '=>';
        continue;
      }
      last = char;
      i += 1;
    }
  }

  scanCode(false);
  return out;
}
