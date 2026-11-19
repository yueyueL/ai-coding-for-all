const NON_STEP_SHAPED_TUTORIALS = new Set([
  'tutorials/first-steps/catch-the-ai-being-wrong.md',
  'tutorials/first-steps/save-and-run-your-first-page.md',
  'tutorials/first-steps/your-first-conversation-with-an-ai.md',
]);

// These Markdown files live inside the tutorial tree because learners need
// them beside the activities, but they are not themselves walkthroughs. Keep
// this classification shared by the hard content validator and the advisory
// contract audit so the two tools never silently count different corpora.
const TUTORIAL_SUPPORT_FILES = new Set([
  'tutorials/projects/example-evidence-packet.md',
]);

export function isRealTutorialPath(relativePath) {
  return (
    /^tutorials\/.+\.mdx?$/.test(relativePath) &&
    !/\/index\.mdx?$/.test(relativePath) &&
    !TUTORIAL_SUPPORT_FILES.has(relativePath)
  );
}

/**
 * Check the tutorial overview's numbered-step promise without guessing which
 * prose paragraphs are "important". Step-shaped leaves must expose a stable,
 * sequential progress ladder in the page TOC; the three branching activities
 * above are deliberately not step-shaped. Legacy output labels are rejected
 * because they hide the checkpoint instead of using the two scanning labels.
 */
export function tutorialStepContractErrors(source, relativePath) {
  const errors = [];

  if (/^#{2,3} Steps\s*$/m.test(source)) {
    errors.push(
      "tutorial buries its progress ladder under one 'Steps' heading; promote each ordered item to '## N. Verb phrase'",
    );
  }

  if (/Expected (?:evidence|answer|diff|program output|meaning|summary):/i.test(source)) {
    errors.push(
      "tutorial uses a legacy success label; use '**You should see:**' or '**You should have:**'",
    );
  }

  const numberedHeadings = [...source.matchAll(/^## (\d+)\.\s+(.+\S)\s*$/gm)].map(
    (match) => ({number: Number(match[1]), title: match[2]}),
  );
  if (NON_STEP_SHAPED_TUTORIALS.has(relativePath)) {
    return errors;
  }

  if (numberedHeadings.length === 0) {
    errors.push(
      "step-shaped tutorial needs sequential '## 1. Verb phrase' headings",
    );
    return errors;
  }

  const firstNumber = numberedHeadings[0].number === 0 ? 0 : 1;
  for (let index = 0; index < numberedHeadings.length; index += 1) {
    const expected = firstNumber + index;
    const heading = numberedHeadings[index];
    if (heading.number !== expected) {
      errors.push(
        `numbered step headings must be sequential; expected ${expected}, found ${heading.number}`,
      );
      break;
    }
    if (!/[\p{L}\p{N}]/u.test(heading.title)) {
      errors.push(`step ${expected} needs a descriptive heading`);
      break;
    }
  }

  return errors;
}

export {NON_STEP_SHAPED_TUTORIALS, TUTORIAL_SUPPORT_FILES};
