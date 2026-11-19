/**
 * The reader's refinements in the address, as the Navigator has always kept
 * them (?region=, ?status=start-now|apply-now|cohort, ?account=no-application,
 * ?need=): a view can be bookmarked or sent, and any page can link straight
 * into one. Read after mount (the build reads no URL and no clock; the first
 * paint is the unrefined page a reader without JavaScript also gets), kept in
 * step with Back and Forward, and written back by the site's contract
 * (src/data/navigatorUrlState.ts): typing the country replaces, choosing
 * pushes. Keys this file does not own survive every write.
 */
import {useCallback, useEffect, useRef, useState} from 'react';
import {NEED_FILTER_VALUES, type NeedFilter} from '@site/src/data/opportunityFilters';
import {
  listenForHistoryNavigation,
  readAllowedQueryValue,
  relativeUrl,
  updateQueryString,
} from '@site/src/data/navigatorUrlState';
import {NO_REFINE, STATUS_VALUES, type Refine, type StatusFilter} from './model';

function readRefine(search: string): Refine {
  return {
    region: new URLSearchParams(search).get('region') ?? '',
    status: readAllowedQueryValue(search, 'status', STATUS_VALUES) ?? 'any',
    noApplication: new URLSearchParams(search).get('account') === 'no-application',
    need: readAllowedQueryValue(search, 'need', NEED_FILTER_VALUES) ?? 'any',
    showExcluded: false,
  };
}

/** The query keys a refinement owns, written with their defaults omitted. */
export function refineQuery(search: string, refine: Refine): string {
  return updateQueryString(
    search,
    {
      region: {value: refine.region.trim(), fallback: ''},
      status: {value: refine.status, fallback: 'any'},
      account: {value: refine.noApplication ? 'no-application' : 'any', fallback: 'any'},
      need: {value: refine.need, fallback: 'any'},
    },
    // `card` was a former filter axis; stale bookmarks canonicalise.
    ['card'],
  );
}

export function useRefine(): {
  refine: Refine;
  ready: boolean;
  update: (next: Partial<Refine>, mode?: 'push' | 'replace') => void;
} {
  const [refine, setRefine] = useState<Refine>(NO_REFINE);
  const [ready, setReady] = useState(false);
  const current = useRef<Refine>(NO_REFINE);
  useEffect(() => {
    const read = () => {
      const next = {...readRefine(window.location.search), showExcluded: current.current.showExcluded};
      current.current = next;
      setRefine(next);
    };
    read();
    setReady(true);
    return listenForHistoryNavigation(window, read);
  }, []);
  const update = useCallback((patch: Partial<Refine>, mode: 'push' | 'replace' = 'push') => {
    const next = {...current.current, ...patch};
    current.current = next;
    setRefine(next);
    const query = refineQuery(window.location.search, next);
    const url = relativeUrl(window.location.pathname, query, window.location.hash);
    if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
    if (mode === 'push') window.history.pushState(window.history.state, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }, []);
  return {refine, ready, update};
}

export type {NeedFilter, StatusFilter};
