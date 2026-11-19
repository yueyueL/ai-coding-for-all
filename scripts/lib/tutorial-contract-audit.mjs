import fs from 'node:fs';
import path from 'node:path';

import {isRealTutorialPath} from './tutorial-teaching-contract.mjs';

const FACETS = [
  'goal',
  'prerequisites',
  'artifact',
  'successEvidence',
  'recovery',
  'nextStep',
  'cleanupRisk',
];
const REVIEWABLE_FACETS = new Set(FACETS);
const OUTPUT_FENCE_LANGUAGES = new Set([
  'console',
  'json',
  'output',
  'plaintext',
  'shell-session',
  'text',
]);
const NON_EXECUTABLE_FENCE_LANGUAGES = new Set([
  'console',
  'diff',
  'json',
  'markdown',
  'md',
  'mermaid',
  'output',
  'plaintext',
  'shell-session',
  'text',
]);

function stripHtmlComments(line, state) {
  let output = '';
  let cursor = 0;
  while (cursor < line.length) {
    if (state.inComment) {
      const end = line.indexOf('-->', cursor);
      if (end === -1) return output;
      state.inComment = false;
      cursor = end + 3;
      continue;
    }
    const start = line.indexOf('<!--', cursor);
    if (start === -1) return output + line.slice(cursor);
    output += line.slice(cursor, start);
    state.inComment = true;
    cursor = start + 4;
  }
  return output;
}

function splitMarkdown(source) {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const proseLines = Array(rawLines.length).fill('');
  const codeLines = Array(rawLines.length).fill('');
  const logicalBlocks = [];
  const commentState = {inComment: false};
  const frontmatterEnd =
    rawLines[0] === '---'
      ? rawLines.findIndex((line, index) => index > 0 && line === '---')
      : -1;
  let fence = null;
  let proseBlock = null;

  const flushProse = () => {
    if (proseBlock?.text.trim()) {
      logicalBlocks.push({...proseBlock, text: proseBlock.text.trim()});
    }
    proseBlock = null;
  };
  const flushFence = () => {
    if (!fence) return;
    logicalBlocks.push({
      type: 'code',
      line: fence.line,
      info: fence.info,
      text: fence.lines.join('\n').trim(),
    });
    fence = null;
  };

  for (let index = 0; index < rawLines.length; index += 1) {
    if (index <= frontmatterEnd) continue;
    const raw = rawLines[index];
    const marker = raw.match(/^\s*(```+|~~~+)(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence.marker) {
        flushFence();
      } else {
        codeLines[index] = raw;
        fence.lines.push(raw);
      }
      continue;
    }
    if (marker) {
      flushProse();
      fence = {
        marker: marker[1][0],
        line: index + 1,
        info: marker[2].trim().split(/\s+/)[0].toLowerCase(),
        lines: [],
      };
      continue;
    }

    const line = stripHtmlComments(raw, commentState);
    proseLines[index] = line;
    if (!line.trim()) {
      flushProse();
      continue;
    }
    if (/^#{1,6}\s/.test(line)) {
      flushProse();
      logicalBlocks.push({type: 'heading', line: index + 1, text: line.trim()});
      continue;
    }
    const startsListItem = /^\s*(?:[-*+] |\d+\. )/.test(line);
    if (!proseBlock || startsListItem) {
      flushProse();
      proseBlock = {type: 'prose', line: index + 1, text: line.trim()};
    } else {
      proseBlock.text += ` ${line.trim()}`;
    }
  }
  flushProse();
  flushFence();

  return {
    rawLines,
    proseLines,
    codeLines,
    logicalBlocks,
    blocks: logicalBlocks.filter((block) => block.type !== 'code'),
  };
}

function excerpt(value, maximum = 150) {
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact.length <= maximum
    ? compact
    : `${compact.slice(0, maximum - 1).trimEnd()}…`;
}

function wordTokens(value) {
  return (
    value
      .replace(/\[[^\]]*\]\([^)]*\)/g, (match) => match.slice(1, match.indexOf(']')))
      .replace(/[`*_>#|]/g, ' ')
      .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []
  );
}

function isSubstantive(value, minimumWords = 3) {
  return wordTokens(value).length >= minimumWords;
}

function evidence(kind, line, value, extra = {}) {
  return {status: 'present', kind, line, excerpt: excerpt(value), ...extra};
}

function missing(reason, extra = {}) {
  return {status: 'missing', reason, ...extra};
}

function review(reason, extra = {}) {
  return {status: 'review', reason, ...extra};
}

function findOpeningField(markdown, label) {
  const firstH2 = markdown.logicalBlocks.findIndex(
    (block) => block.type === 'heading' && /^##\s/.test(block.text),
  );
  const opening = markdown.logicalBlocks.slice(0, firstH2 === -1 ? undefined : firstH2);
  const labelPattern = new RegExp(`\\*\\*${label}:\\*\\*`, 'i');
  for (const block of opening) {
    if (block.type !== 'prose') continue;
    const labelMatch = labelPattern.exec(block.text);
    if (!labelMatch) continue;
    const labelLine = markdown.proseLines.findIndex((line) => labelPattern.test(line));
    const remainder = block.text.slice(labelMatch.index + labelMatch[0].length);
    const value = remainder
      .split(/\s*·\s*\*\*(?:Result|Time|Device|Cost|Account|Network|Prerequisites?):\*\*/i)[0]
      .trim();
    return {line: labelLine === -1 ? block.line : labelLine + 1, value};
  }
  return null;
}

function nextContentBlock(markdown, block, minimumWords = 4) {
  const index = markdown.logicalBlocks.indexOf(block);
  const next = markdown.logicalBlocks[index + 1];
  if (!next || next.type === 'heading') return null;
  if (next.type === 'code') {
    if (!OUTPUT_FENCE_LANGUAGES.has(next.info) || !next.text.trim()) return null;
    return next;
  }
  return isSubstantive(next.text, minimumWords) ? next : null;
}

function isGenericSectionContent(kind, block) {
  if (block.type === 'code') return false;
  const compact = block.text
    .replace(/[`*_>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (kind === 'recovery-section') {
    return /^(?:please\s+)?(?:simply\s+)?(?:try|retry|repeat)(?:\s+(?:it|this|the step))?(?:\s+again)?[.!]?$/i.test(
      compact,
    );
  }
  if (kind === 'next-step-section') {
    return /^(?:please\s+)?(?:read|open|visit)(?:\s+(?:another|the next))?\s+(?:page|tutorial|guide)(?:\s+now)?[.!]?$/i.test(
      compact,
    );
  }
  return false;
}

function findSection(markdown, pattern, kind) {
  for (const block of markdown.logicalBlocks) {
    if (block.type !== 'heading' || !pattern.test(block.text)) continue;
    const content = nextContentBlock(markdown, block, 4);
    if (!content) return review(`${kind} heading has no substantive content`, {
      kind: `${kind}-empty`,
      line: block.line,
      excerpt: excerpt(block.text),
    });
    if (isGenericSectionContent(kind, content)) {
      return review(`${kind} content is generic rather than actionable`, {
        kind: `${kind}-generic`,
        line: block.line,
        excerpt: excerpt(`${block.text} ${content.text}`),
      });
    }
    return evidence(kind, block.line, `${block.text} ${content.text}`);
  }
  return null;
}

function findSuccessEvidence(markdown) {
  const markerPattern = /\*\*You should (?:see|have):\*\*/i;
  const observablePattern = /(?:`[^`]+`|"[^"]+"|'[^']+'|\b(?:array|branch|button|check|commit|database|diff|error|file|folder|heading|JSON|line|list|log|message|number|output|page|PASS|FAIL|repository|row|server|status|table|text|URL|version|word)\b|\d)/i;
  const candidates = [];
  let markerReview = null;
  for (const block of markdown.logicalBlocks) {
    if (block.type !== 'prose') continue;
    const match = markerPattern.exec(block.text);
    if (!match) continue;
    const trailing = block.text.slice(match.index + match[0].length).trim();
    if (isSubstantive(trailing, 2) && observablePattern.test(trailing)) {
      candidates.push(evidence('observable-checkpoint', block.line, block.text));
      continue;
    }
    const content = nextContentBlock(markdown, block);
    if (
      content &&
      (content.type === 'code' || observablePattern.test(content.text))
    ) {
      candidates.push(
        evidence(
          'observable-checkpoint-with-output',
          block.line,
          `${block.text} ${content.text}`,
        ),
      );
      continue;
    }
    markerReview = review('observable checkpoint label has no specific expected result', {
      kind: 'empty-observable-checkpoint',
      line: block.line,
      excerpt: excerpt(block.text),
    });
  }

  const checkTable = markdown.proseLines.findIndex((line) =>
    /^\|\s*(?:Check|Case|Test|Criterion|What to check|Expected)\b/i.test(line),
  );
  if (checkTable !== -1) {
    const following = markdown.proseLines.slice(checkTable + 1);
    const separator = following.findIndex((line) => /^\|?\s*:?-{3,}/.test(line));
    const dataRow =
      separator === -1
        ? -1
        : following.findIndex(
            (line, index) =>
              index > separator && /^\|/.test(line) && isSubstantive(line, 3),
          );
    if (dataRow !== -1) {
      candidates.push(
        evidence(
          'check-table',
          checkTable + 1,
          `${markdown.proseLines[checkTable]} ${following[dataRow]}`,
        ),
      );
    } else {
      markerReview ??= review('check table has no substantive data row', {
        kind: 'empty-check-table',
        line: checkTable + 1,
        excerpt: excerpt(markdown.proseLines[checkTable]),
      });
    }
  }

  const completion = findSection(
    markdown,
    /^##\s+(?:Complete when|Prove (?:it|the result)|Verify (?:it|the result))\s*$/i,
    'completion-section',
  );
  if (completion?.status === 'present') candidates.push(completion);
  else if (completion?.status === 'review') markerReview ??= completion;

  if (candidates.length === 0) return markerReview;
  const selected = candidates.sort((left, right) => left.line - right.line).at(-1);
  const laterBuildStep = markdown.logicalBlocks.find(
    (block) =>
      block.type === 'heading' &&
      block.line > selected.line &&
      /^##\s+\d+\./.test(block.text),
  );
  if (candidates.length === 1 && laterBuildStep) {
    return review('the only detected checkpoint precedes a later numbered build step', {
      kind: 'early-observable-checkpoint',
      line: selected.line,
      excerpt: selected.excerpt,
    });
  }
  return selected;
}

function directEvidence(markdown) {
  const resultField = findOpeningField(markdown, 'Result');
  const openingPrerequisite = findOpeningField(markdown, 'Prerequisites?');
  const prerequisiteSection = openingPrerequisite
    ? null
    : findSection(markdown, /^##\s+What you need\s*$/i, 'what-you-need-section');

  const goal =
    resultField && isSubstantive(resultField.value, 4)
      ? evidence('opening-result', resultField.line, resultField.value)
      : null;
  const prerequisites = openingPrerequisite
    ? openingPrerequisite.value.toLowerCase() === 'none' ||
      isSubstantive(openingPrerequisite.value, 1)
      ? evidence(
          'opening-prerequisites',
          openingPrerequisite.line,
          openingPrerequisite.value,
        )
      : review('opening prerequisite marker has no substantive value', {
          kind: 'empty-opening-prerequisites',
          line: openingPrerequisite.line,
          excerpt: '**Prerequisites:**',
        })
    : prerequisiteSection;
  const artifactPattern = /\b(?:agent|API|backup|check|conversation|database|diff|file|folder|harness|history|note|output|page|packet|pipeline|portfolio|program|project|pull request|README|record|repository|restore|script|sentence|server|site|snapshot|table|tool|URL|version|workflow|workbook)\b/i;
  const artifact =
    resultField && isSubstantive(resultField.value, 3) && artifactPattern.test(resultField.value)
      ? evidence('inspectable-opening-result', resultField.line, resultField.value)
      : null;

  return {
    goal,
    prerequisites,
    artifact,
    successEvidence: findSuccessEvidence(markdown),
    recovery: findSection(
      markdown,
      /^##\s+If (?:something|this) goes wrong\s*$/i,
      'recovery-section',
    ),
    nextStep: findSection(
      markdown,
      /^##\s+(?:Choose your next step|Next step)\s*$/i,
      'next-step-section',
    ),
  };
}

function sideEffectSignals(markdown) {
  const code = markdown.logicalBlocks
    .filter(
      (block) =>
        block.type === 'code' && !NON_EXECUTABLE_FENCE_LANGUAGES.has(block.info),
    )
    .map((block) => block.text)
    .join('\n');
  const prose = markdown.proseLines.join('\n');
  const signals = [];
  const realFs = /(?:node:fs|require\(["']fs["']\)|from ["'](?:node:)?fs["']|from pathlib import Path)/.test(code);
  if (
    /\b(?:rm|rmdir|del|Remove-Item|truncate|shred|git\s+(?:reset|restore|clean)|DROP TABLE|TRUNCATE TABLE)\b/i.test(code) ||
    /\b(?:mkdir|touch|cp|mv|git\s+(?:add|commit|stash|revert))\b/i.test(code) ||
    /\b(?:INSERT INTO|UPDATE\s+\w+|DELETE FROM)\b/i.test(code) ||
    (realFs && /\b(?:unlink|rmSync|rm\s*\(|rename|renameSync|writeFile|writeFileSync|write_text|copyFile)\b/.test(code))
  ) signals.push('filesystem-or-repository');
  if (/\blocalStorage\.(?:setItem|removeItem|clear)\b/.test(code)) signals.push('browser-storage');
  if (/\.listen\s*\(|createServer\s*\(/.test(code)) signals.push('local-server');
  if (/\b(?:MODEL_API_KEY|[A-Z][A-Z0-9_]*_API_KEY|Authorization|fetch\s*\(|https?\.request)\b/.test(code)) {
    signals.push('credential-or-network');
  }
  if (/\b(?:npm install|pip install|curl\s+[^\n]*-[^-]*[oO]|wget|ollama pull)\b/i.test(code)) {
    signals.push('install-or-download');
  }
  const publicActionPatterns = [
    /\b(?:create|merge|open)\b.{0,40}\bpull request\b/i,
    /\b(?:enable|turn on)\b.{0,40}\b(?:GitHub\s+)?Pages\b/i,
    /\bpublish\s+(?:it|(?:a|the|this|your)\s+(?:page|site|portfolio|project))\b/i,
    /\bsubmit\b.{0,40}\b(?:application|official form|official site)\b/i,
  ];
  const affirmativePublicAction = markdown.blocks.some((block) => {
    const match = publicActionPatterns
      .map((pattern) => pattern.exec(block.text))
      .find(Boolean);
    if (!match) return false;
    const prefix = block.text.slice(0, match.index);
    return !/(?:do not|don't|never|without)\b[^.!?]{0,50}$/i.test(prefix);
  });
  if (/\b(?:git push|gh pr create)\b/i.test(code) || affirmativePublicAction) {
    signals.push('public-action');
  }
  if (/\b(?:feedback session|invite (?:them|a person)|ask consent|interview a person)\b/i.test(prose)) {
    signals.push('human-participation');
  }
  if (
    /^\s*(?:schedule:|[-*]?\s*cron:)\s*/m.test(code) &&
    /\b(?:GitHub Actions|scheduled? workflow|workflow_dispatch)\b/i.test(prose)
  ) {
    signals.push('recurring-automation');
  }
  return [...new Set(signals)];
}

function validateDecisions(decisionFile, tutorialPaths) {
  if (
    !decisionFile ||
    decisionFile.version !== 1 ||
    typeof decisionFile.policy !== 'string' ||
    decisionFile.policy.trim().length < 20 ||
    !Array.isArray(decisionFile.reviews)
  ) {
    throw new Error('tutorial contract decisions need version 1, a policy, and a reviews array');
  }
  const seen = new Set();
  for (const [index, entry] of decisionFile.reviews.entries()) {
    const where = `reviews[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`${where} must be an object`);
    }
    if (!tutorialPaths.has(entry.path)) {
      throw new Error(`${where} names unknown real tutorial '${entry.path}'`);
    }
    if (!REVIEWABLE_FACETS.has(entry.facet)) {
      throw new Error(`${where} has unknown facet '${entry.facet}'`);
    }
    if (!['present', 'not-applicable'].includes(entry.decision)) {
      throw new Error(`${where} has invalid decision '${entry.decision}'`);
    }
    if (entry.decision === 'not-applicable' && entry.facet !== 'cleanupRisk') {
      throw new Error(`${where}: not-applicable is allowed only for cleanupRisk`);
    }
    if (
      !Array.isArray(entry.evidence) ||
      entry.evidence.length === 0 ||
      entry.evidence.some(
        (snippet) => typeof snippet !== 'string' || snippet.trim().length < 12,
      )
    ) {
      throw new Error(`${where} needs one or more specific evidence snippets`);
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < 20) {
      throw new Error(`${where} needs a substantive reason`);
    }
    const key = `${entry.path}\u0000${entry.facet}`;
    if (seen.has(key)) throw new Error(`${where} duplicates ${entry.path}/${entry.facet}`);
    seen.add(key);
  }
  return new Map(
    decisionFile.reviews.map((entry) => [`${entry.path}\u0000${entry.facet}`, entry]),
  );
}

function applyReviewedDecision(facet, direct, entry, markdown, signals) {
  if (!entry) return direct;
  if (direct.status === 'present') {
    return review('reviewed decision is obsolete because direct structured evidence now exists', {
      kind: direct.kind,
      line: direct.line,
      excerpt: direct.excerpt,
    });
  }
  const source = markdown.proseLines.join('\n');
  const locations = [];
  for (const snippet of entry.evidence) {
    let occurrence = 0;
    let offset = 0;
    let firstIndex = -1;
    while ((offset = source.indexOf(snippet, offset)) !== -1) {
      if (firstIndex === -1) firstIndex = offset;
      occurrence += 1;
      offset += snippet.length;
    }
    locations.push({snippet, occurrence, index: firstIndex});
  }
  const stale = locations.find((location) => location.occurrence === 0);
  const ambiguous = locations.find((location) => location.occurrence > 1);
  if (stale || ambiguous) {
    return review(
      stale
        ? 'reviewed evidence is stale: exact snippet no longer exists'
        : 'reviewed evidence is ambiguous: exact snippet occurs more than once',
      {kind: stale ? 'stale-reviewed-evidence' : 'ambiguous-reviewed-evidence'},
    );
  }
  const index = Math.min(...locations.map((location) => location.index));
  const line = (source.slice(0, index).match(/\n/g) ?? []).length + 1;
  if (entry.decision === 'not-applicable' && signals.length > 0) {
    return review(
      `cleanup was marked not applicable but side-effect signals remain: ${signals.join(', ')}`,
      {
        kind: 'contradictory-not-applicable',
        line,
        excerpt: excerpt(entry.evidence[0]),
        triggers: signals,
      },
    );
  }
  return {
    status: entry.decision,
    kind: 'reviewed-prose',
    line,
    excerpt: excerpt(entry.evidence.join(' … ')),
    evidence: locations.map((location) => ({
      line: (source.slice(0, location.index).match(/\n/g) ?? []).length + 1,
      excerpt: excerpt(location.snippet),
    })),
    reason: entry.reason,
    ...(facet === 'cleanupRisk' ? {triggers: signals} : {}),
  };
}

export function auditTutorialSource(source, relativePath, decisions = new Map()) {
  const markdown = splitMarkdown(source);
  const direct = directEvidence(markdown);
  const signals = sideEffectSignals(markdown);
  const initial = {
    goal:
      direct.goal ??
      missing("opening does not declare a substantive '**Result:**' goal"),
    prerequisites:
      direct.prerequisites ??
      missing("no explicit prerequisite evidence was found; 'none' should be stated when appropriate"),
    artifact:
      direct.artifact ??
      missing('the Result field does not clearly name a runnable or inspectable artifact'),
    successEvidence:
      direct.successEvidence ??
      missing('no explicit observable checkpoint or reviewed semantic evidence was found'),
    recovery:
      direct.recovery ?? missing("no substantive 'If something/this goes wrong' section"),
    nextStep:
      direct.nextStep ?? missing("no substantive 'Next step' or 'Choose your next step' section"),
    cleanupRisk:
      signals.length > 0
        ? missing(`side-effect signals (${signals.join(', ')}) need reviewed cleanup/risk evidence`, {
            triggers: signals,
          })
        : review(
            'no strong side-effect signal was detected; reviewed semantic evidence must establish a boundary or justified not-applicable decision',
          ),
  };
  const facets = Object.fromEntries(
    FACETS.map((facet) => [
      facet,
      applyReviewedDecision(
        facet,
        initial[facet],
        decisions.get(`${relativePath}\u0000${facet}`),
        markdown,
        signals,
      ),
    ]),
  );
  const tutorialStatus =
    source.match(/^tutorial_status:\s*(established|experimental)\s*$/m)?.[1] ??
    'missing';
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  const wordCount = body.match(/\S+/g)?.length ?? 0;
  const counts = Object.fromEntries(
    ['present', 'review', 'missing', 'not-applicable'].map((status) => [
      status,
      Object.values(facets).filter((facet) => facet.status === status).length,
    ]),
  );
  return {
    path: relativePath,
    tutorialStatus,
    wordCount,
    sideEffectSignals: signals,
    counts,
    facets,
  };
}

function walkMarkdownFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdownFiles(fullPath);
    return /\.mdx?$/.test(entry.name) ? [fullPath] : [];
  });
}

export function auditTutorialDirectory(
  docsRoot,
  decisionPath = path.join(
    process.cwd(),
    'scripts/fixtures/tutorial-contract-decisions.json',
  ),
) {
  const allMarkdown = walkMarkdownFiles(path.join(docsRoot, 'tutorials')).sort();
  const sources = allMarkdown.map((file) => ({
    file,
    path: path.relative(docsRoot, file).split(path.sep).join('/'),
    source: fs.readFileSync(file, 'utf8'),
  }));
  const real = sources.filter((entry) => isRealTutorialPath(entry.path));
  const decisionFile = JSON.parse(fs.readFileSync(decisionPath, 'utf8'));
  const decisions = validateDecisions(
    decisionFile,
    new Set(real.map((entry) => entry.path)),
  );
  const tutorials = real.map((entry) =>
    auditTutorialSource(entry.source, entry.path, decisions),
  );
  const facetCounts = Object.fromEntries(
    FACETS.map((facet) => [
      facet,
      Object.fromEntries(
        ['present', 'review', 'missing', 'not-applicable'].map((status) => [
          status,
          tutorials.filter((tutorial) => tutorial.facets[facet].status === status)
            .length,
        ]),
      ),
    ]),
  );
  return {
    generatedAt: null,
    tutorialCount: tutorials.length,
    excludedCount: sources.length - real.length,
    totalWordCount: tutorials.reduce((sum, tutorial) => sum + tutorial.wordCount, 0),
    facetCounts,
    tutorials,
    excluded: sources
      .filter((entry) => !isRealTutorialPath(entry.path))
      .map((entry) => entry.path),
  };
}

export {
  FACETS,
  isRealTutorialPath,
  sideEffectSignals,
  splitMarkdown,
  validateDecisions,
};
