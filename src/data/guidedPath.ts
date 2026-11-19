import {translate} from '@docusaurus/Translate';
import guidedPathData from './guidedPath.json';

export interface GuidedPathStage {
  id: string;
  /**
   * The stage's full name, matching its heading on the-full-path.md exactly —
   * validate-content.mjs now asserts that equality rather than merely that a
   * heading exists.
   */
  title: string;
  /**
   * The name in the aside and the five-line overview, where the full one does
   * not fit. It must be a shortening of `title`, not a different claim: Stage
   * 5 used to read "Share and continue" here while its heading said "Observe
   * use and audit what you can honestly claim", so a reader clicked one name
   * and landed on another.
   */
  shortTitle: string;
  items: readonly string[];
  optional?: boolean;
}

/**
 * The ordered spine of the hub.
 *
 * scripts/validate-content.mjs verifies that this data stays aligned with
 * docs/start-here/paths/the-full-path.md. The progress panel rendered on each
 * listed page uses it to provide deterministic previous/next links, even when
 * the page also belongs to a topic sidebar.
 */
export const GUIDED_PATH_STAGES: readonly GuidedPathStage[] =
  guidedPathData.stages;

export function guidedPathPassGate(docId: string): string | undefined {
  return (guidedPathData.contracts as Record<string, {passGate?: string}>)[
    docId
  ]?.passGate;
}

// An intentionally empty JSON array otherwise narrows to never[], which makes
// Set.has reject ordinary doc IDs even though the runtime contract is string.
const COMPUTER_ONLY_DOC_IDS = new Set<string>(
  guidedPathData.computerOnlyDocIds,
);

const DOC_TITLES: Readonly<Record<string, string>> =
  (guidedPathData as {titles?: Record<string, string>}).titles ?? {};

/**
 * Short display title for a guided doc, for prev/next navigation.
 *
 * Wrapped in translate() even though the site is English-only since
 * 2026-07-25. It costs nothing with a single locale and returns the message
 * unchanged; the reason to keep it is that adding a locale back would
 * otherwise silently reintroduce the exact bug this replaced — a fully
 * translated page showing an English destination title beside a translated
 * "next step" sublabel. The id scheme matches the stage titles in
 * GuidedPathProgress (`guidedPath.stage.*`); both are computed ids, so
 * write-translations cannot extract them and any future locale must add them
 * by hand.
 */
export function guidedDocTitle(docId: string): string | undefined {
  const fallback = DOC_TITLES[docId];
  return fallback === undefined
    ? undefined
    : translate({
        id: `guidedPath.title.${docId}`,
        message: fallback,
        description: 'Short title of a guided-path page, used in prev/next',
      });
}

export interface GuidedPathPosition {
  stage: GuidedPathStage;
  stageNumber: number;
  stageCount: number;
  stepNumber: number;
  stepCount: number;
  isOptionalStage: boolean;
  previousDocId?: string;
  nextDocId?: string;
  optionalBranchDocId?: string;
  browserPreviousDocId?: string;
  browserNextDocId?: string;
}

export function findGuidedPathPosition(
  docId: string,
): GuidedPathPosition | undefined {
  const coreItems = GUIDED_PATH_STAGES.filter(
    (stage) => stage.optional !== true,
  ).flatMap((stage) => stage.items);

  for (const [stageIndex, stage] of GUIDED_PATH_STAGES.entries()) {
    const stepIndex = stage.items.indexOf(docId);
    if (stepIndex === -1) {
      continue;
    }

    const isOptionalStage = stage.optional === true;
    const precedingCoreItems = GUIDED_PATH_STAGES.slice(0, stageIndex)
      .filter((candidate) => candidate.optional !== true)
      .flatMap((candidate) => candidate.items);
    const followingCoreItems = GUIDED_PATH_STAGES.slice(stageIndex + 1)
      .filter((candidate) => candidate.optional !== true)
      .flatMap((candidate) => candidate.items);
    // Optional stages are a self-contained detour: enter from the previous
    // core item, move within the branch, then return to the following core
    // item. Core pages themselves never force that detour into their primary
    // next step.
    const primaryRouteItems = isOptionalStage
      ? [
          precedingCoreItems.at(-1),
          ...stage.items,
          followingCoreItems[0],
        ].filter((item): item is string => item !== undefined)
      : coreItems;
    const primaryIndex = primaryRouteItems.indexOf(docId);
    const browserItems = primaryRouteItems.filter(
      (item) => !COMPUTER_ONLY_DOC_IDS.has(item),
    );
    const browserIndex = browserItems.indexOf(docId);
    const nextStage = GUIDED_PATH_STAGES[stageIndex + 1];
    return {
      stage,
      stageNumber: stageIndex + 1,
      stageCount: GUIDED_PATH_STAGES.length,
      stepNumber: stepIndex + 1,
      stepCount: stage.items.length,
      isOptionalStage,
      previousDocId:
        primaryIndex > 0 ? primaryRouteItems[primaryIndex - 1] : undefined,
      nextDocId:
        primaryIndex < primaryRouteItems.length - 1
          ? primaryRouteItems[primaryIndex + 1]
          : undefined,
      optionalBranchDocId:
        !isOptionalStage &&
        stepIndex === stage.items.length - 1 &&
        nextStage?.optional === true
          ? nextStage.items[0]
          : undefined,
      browserPreviousDocId:
        browserIndex > 0 ? browserItems[browserIndex - 1] : undefined,
      browserNextDocId:
        browserIndex >= 0 && browserIndex < browserItems.length - 1
          ? browserItems[browserIndex + 1]
          : undefined,
    };
  }

  return undefined;
}
