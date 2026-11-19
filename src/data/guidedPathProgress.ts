import guidedPathData from './guidedPath.json' with {type: 'json'};

export const GUIDED_PATH_PROGRESS_VERSION = 1;
export const GUIDED_PATH_PROGRESS_KEY = 'ai4se-guided-path-progress-v1';

export interface GuidedPathProgressState {
  version: 1;
  completedDocIds: string[];
  resumeDocId?: string;
}

export const GUIDED_PATH_DOC_IDS = guidedPathData.stages.flatMap(
  (stage) => stage.items,
);
export const GUIDED_PATH_CORE_DOC_IDS = guidedPathData.stages
  .filter((stage) => stage.optional !== true)
  .flatMap((stage) => stage.items);
export const GUIDED_PATH_OPTIONAL_DOC_IDS = guidedPathData.stages
  .filter((stage) => stage.optional === true)
  .flatMap((stage) => stage.items);

const knownIds = new Set(GUIDED_PATH_DOC_IDS);
const coreIds = new Set(GUIDED_PATH_CORE_DOC_IDS);

export function emptyGuidedPathProgress(): GuidedPathProgressState {
  return {version: GUIDED_PATH_PROGRESS_VERSION, completedDocIds: []};
}

export function parseGuidedPathProgress(
  raw: string | null,
): GuidedPathProgressState {
  if (raw === null) return emptyGuidedPathProgress();
  try {
    const value = JSON.parse(raw) as {
      version?: unknown;
      completedDocIds?: unknown;
      resumeDocId?: unknown;
    };
    if (
      value.version !== GUIDED_PATH_PROGRESS_VERSION ||
      !Array.isArray(value.completedDocIds)
    ) {
      return emptyGuidedPathProgress();
    }
    const completedDocIds = [
      ...new Set(
        value.completedDocIds.filter(
          (id): id is string => typeof id === 'string' && knownIds.has(id),
        ),
      ),
    ];
    const resumeDocId =
      typeof value.resumeDocId === 'string' && knownIds.has(value.resumeDocId)
        ? value.resumeDocId
        : undefined;
    return {
      version: GUIDED_PATH_PROGRESS_VERSION,
      completedDocIds,
      ...(resumeDocId ? {resumeDocId} : {}),
    };
  } catch {
    return emptyGuidedPathProgress();
  }
}

export function markGuidedPathDoc(
  state: GuidedPathProgressState,
  docId: string,
  completed: boolean,
): GuidedPathProgressState {
  if (!knownIds.has(docId)) return state;
  const next = new Set(state.completedDocIds);
  if (completed) next.add(docId);
  else next.delete(docId);
  const completedDocIds = GUIDED_PATH_DOC_IDS.filter((id) => next.has(id));
  const branchWasStarted = GUIDED_PATH_OPTIONAL_DOC_IDS.some((id) => next.has(id));
  const resumeDocId =
    state.resumeDocId && !next.has(state.resumeDocId)
      ? state.resumeDocId
      : GUIDED_PATH_CORE_DOC_IDS.find((id) => !next.has(id)) ??
        (branchWasStarted
          ? GUIDED_PATH_OPTIONAL_DOC_IDS.find((id) => !next.has(id))
          : undefined);
  return {
    version: GUIDED_PATH_PROGRESS_VERSION,
    completedDocIds,
    ...(resumeDocId ? {resumeDocId} : {}),
  };
}

export function withGuidedPathResume(
  state: GuidedPathProgressState,
  docId: string,
): GuidedPathProgressState {
  if (!knownIds.has(docId) || state.completedDocIds.includes(docId)) {
    return state;
  }
  return {...state, resumeDocId: docId};
}

export function nextGuidedPathDocId(
  state: GuidedPathProgressState,
): string | undefined {
  const nextCore = GUIDED_PATH_CORE_DOC_IDS.find(
    (id) => !state.completedDocIds.includes(id),
  );
  if (
    state.resumeDocId &&
    !state.completedDocIds.includes(state.resumeDocId) &&
    (coreIds.has(state.resumeDocId) || nextCore === undefined)
  ) {
    return state.resumeDocId;
  }
  return nextCore;
}
