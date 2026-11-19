// CHECK 3 — answer-first coverage on every chooser page.
//
// `## Short answer` is the one device on this site that expresses an opinion,
// and the categories where it was applied are the categories that score 100%
// on the learner benchmark. It was on 22 of 44 docs/**/index.md pages, and it
// was missing exactly where a decision closes: 0 of 9 tutorial indexes, 4 of 5
// course sub-choosers, opportunities/cloud-compute. A learner arriving at
// docs/learn/courses is given a default; the four group pages they land on
// next give none. The page shape changed at the click where they commit.
//
// Nothing enforced it, so this asserts, for every docs/**/index.md:
//
//   1. the body carries a `## Short answer` section, and it is the FIRST `##`
//      heading — an answer below the fold is not an answer;
//   OR
//   2. the front matter declares `no_short_answer: <reason>` with a real
//      written reason. Some index pages are genuinely not choosers, and saying
//      so in the file is honest. Leaving it silent is not.
//
// Declaring both is an error: a page cannot simultaneously answer and excuse
// itself from answering.
//
// GATES. Reports the complete list rather than dying on the first failure,
// because it is expected to be closed page by page.

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const MIN_REASON_LENGTH = 30;

const errors = [];

function walkIndexFiles(directory) {
  const files = [];
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) {
      files.push(...walkIndexFiles(fullPath));
    } else if (/^index\.mdx?$/.test(item.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function splitFrontmatter(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return {frontmatter: '', body: text};
  }
  return {frontmatter: match[1], body: text.slice(match[0].length)};
}

function unquote(value) {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

const files = walkIndexFiles(docsRoot).sort();
const missing = [];
let answered = 0;
let excused = 0;

for (const file of files) {
  const relative = path.relative(projectRoot, file);
  const {frontmatter, body} = splitFrontmatter(fs.readFileSync(file, 'utf8'));
  // Fenced code can legally contain a `## Short answer` line; a heading inside
  // a fence is not a heading on the rendered page.
  const prose = body.replace(/```[\s\S]*?```/g, '');
  const headings = [...prose.matchAll(/^##\s+(.+?)\s*$/gm)].map(
    (match) => match[1],
  );
  const hasShortAnswer = headings.includes('Short answer');
  const excuseLine = frontmatter.match(/^no_short_answer:\s*(.*)$/m);
  const excuse = excuseLine ? unquote(excuseLine[1]) : null;

  if (hasShortAnswer && excuse !== null) {
    errors.push(
      `${relative}: declares no_short_answer but also renders '## Short answer' — remove the declaration`,
    );
    continue;
  }
  if (hasShortAnswer) {
    if (headings[0] !== 'Short answer') {
      errors.push(
        `${relative}: '## Short answer' is not the first section (the first is '## ${headings[0]}') — the answer must come before the catalog, not after it`,
      );
      continue;
    }
    answered += 1;
    continue;
  }
  if (excuse !== null) {
    if (excuse.length < MIN_REASON_LENGTH) {
      errors.push(
        `${relative}: no_short_answer needs a written reason of at least ${MIN_REASON_LENGTH} characters explaining why this index page closes no decision; found ${JSON.stringify(excuse)}`,
      );
      continue;
    }
    excused += 1;
    continue;
  }
  missing.push(relative);
}

if (missing.length > 0) {
  errors.push(
    `${missing.length} of ${files.length} docs index pages give the learner no default. Add '## Short answer' as the first section, or declare 'no_short_answer: <reason>' in front matter:\n    ` +
      missing.join('\n    '),
  );
}

console.log(
  `answer coverage — ${answered} answered / ${excused} declared non-chooser / ${missing.length} silent, of ${files.length} docs index pages`,
);

if (errors.length > 0) {
  console.error(`Answer-first coverage failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    'Answer-first coverage passed: every docs index page either answers first or says in writing why it does not.',
  );
}
