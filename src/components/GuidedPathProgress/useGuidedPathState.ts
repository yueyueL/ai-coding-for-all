import {useCallback, useEffect, useState} from 'react';
import {
  GUIDED_PATH_PROGRESS_KEY,
  emptyGuidedPathProgress,
  markGuidedPathDoc,
  parseGuidedPathProgress,
  withGuidedPathResume,
  type GuidedPathProgressState,
} from '@site/src/data/guidedPathProgress';

export function useGuidedPathState(currentDocId?: string) {
  const [state, setState] = useState<GuidedPathProgressState>(
    emptyGuidedPathProgress,
  );
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);

  const persist = useCallback((next: GuidedPathProgressState) => {
    try {
      window.localStorage.setItem(GUIDED_PATH_PROGRESS_KEY, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, []);

  useEffect(() => {
    let next: GuidedPathProgressState;
    try {
      next = parseGuidedPathProgress(
        window.localStorage.getItem(GUIDED_PATH_PROGRESS_KEY),
      );
      if (currentDocId) next = withGuidedPathResume(next, currentDocId);
      window.localStorage.setItem(GUIDED_PATH_PROGRESS_KEY, JSON.stringify(next));
      setSaved(true);
    } catch {
      next = currentDocId
        ? withGuidedPathResume(emptyGuidedPathProgress(), currentDocId)
        : emptyGuidedPathProgress();
      setSaved(false);
    }
    setState(next);
    setReady(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === GUIDED_PATH_PROGRESS_KEY) {
        setState(parseGuidedPathProgress(event.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [currentDocId]);

  const mark = useCallback(
    (docId: string, completed: boolean) => {
      setState((current) => {
        const next = markGuidedPathDoc(current, docId, completed);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const clear = useCallback(() => {
    const next = emptyGuidedPathProgress();
    setState(next);
    try {
      window.localStorage.removeItem(GUIDED_PATH_PROGRESS_KEY);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, []);

  return {state, ready, saved, mark, clear};
}
