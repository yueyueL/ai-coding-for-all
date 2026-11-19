/**
 * The five long-term directions, as docs/handbook/grow/learning-paths.md
 * writes them: its "Choose by the capability you want" table (the capability,
 * the direction, the first next action) and each section's first sentence of
 * "Evidence of progress".
 *
 * QUOTED, NOT WRITTEN. Every string below is the page's own text with its
 * Markdown links reduced to their words; tests/e2e/learning.spec.ts reads the
 * page and fails if one of them is no longer on it, so an edit there cannot
 * leave /learning saying something the guide no longer says.
 */
export interface LearningDirection {
  /** The section's anchor on the guide, and the key here. */
  id: string;
  name: string;
  /** "I want to become better at..." — the table's first column. */
  capability: string;
  firstAction: string;
  /** The first sentence of the section's "Evidence of progress". */
  evidence: string;
}

export const DIRECTIONS_DOC = '/docs/handbook/grow/learning-paths';

export const LEARNING_DIRECTIONS: readonly LearningDirection[] = [
  {
    id: 'software-foundations',
    name: 'Software foundations',
    capability: 'Reading, changing, and designing software without depending on AI',
    firstAction: 'Choose one structured coding course',
    evidence:
      'you can change an unfamiliar small program, predict what a change will do before running it, explain the result, and recover from a mistake without asking AI to rewrite everything.',
  },
  {
    id: 'connected-software',
    name: 'Connected software',
    capability: 'Making a project keep its data and talk to a server',
    firstAction: "Save your project's data in the browser",
    evidence:
      'your project keeps its data across a refresh and you know on which device that promise holds; your own server refuses bad requests without crashing; and you can say why validation must live on the server even when the page also checks.',
  },
  {
    id: 'ai-assisted-engineering',
    name: 'AI-assisted engineering',
    capability: 'Using AI and coding agents in serious engineering work',
    firstAction: 'Repeat one bounded project with tests and Git',
    evidence:
      'before an agent starts, you can state its scope, permissions, and proof of completion; afterward, you can explain every accepted change and restore the previous state.',
  },
  {
    id: 'model-internals',
    name: 'Model internals',
    capability: 'Understanding and building the models themselves',
    firstAction: 'Rebuild the tiny predictor, then start Zero to Hero',
    evidence:
      'you can implement and debug a small model, explain what its tensors represent, compare its output with a baseline, and describe what an experiment did not prove.',
  },
  {
    id: 'public-proof-and-opportunity',
    name: 'Public proof and opportunity',
    capability: 'Turning projects into visible evidence and relationships',
    firstAction: 'Improve and share the project you already finished',
    evidence:
      'another person can open your work, understand the problem, reproduce the main result, see what you verified, and contact you about a specific contribution.',
  },
];

/** The guide's own default, for a reader no direction pulls yet. */
export const DEFAULT_DIRECTION_ID = 'connected-software';
