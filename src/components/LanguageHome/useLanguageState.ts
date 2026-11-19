import {useCallback, useEffect, useState} from 'react';
import {listenForHistoryNavigation, relativeUrl, updateQueryString} from '@site/src/data/navigatorUrlState';
import {readLanguageNavigatorLanguage} from '@site/src/lib/languageNavigator';
import {readAlso} from '@site/src/lib/languageHome';
import {CODES, KNOWN_CODES} from './data';

/**
 * The page's address, as it has always been read: `?language=<code>` (a known
 * language with nothing verified, Maltese, stays chosen; an unknown value
 * heals to the atlas), plus the optional `?also=<code>` the thin route's
 * "Keep going in" select writes (English when absent). Read after mount only,
 * so the server render and the first browser render are both the atlas.
 *
 * Choosing a language pushes a history entry (Back undoes it), moves the
 * keyboard to the language's heading (#language-results) and scrolls there;
 * an arrival with #language-results or #kind-<key> scrolls once the home is
 * drawn.
 */
export function useLanguageState() {
  const [language, setLanguage] = useState('any');
  const [also, setAlsoState] = useState('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => {
      const chosen = readLanguageNavigatorLanguage(window.location.search, CODES, KNOWN_CODES);
      setLanguage(chosen);
      setAlsoState(readAlso(window.location.search, chosen, CODES));
    };
    read();
    setReady(true);
    return listenForHistoryNavigation(window, read);
  }, []);

  // The canonical address: an unknown language or `also` is dropped.
  useEffect(() => {
    if (!ready) return;
    const query = updateQueryString(window.location.search, {
      language: {value: language, fallback: 'any'},
      also: {value: language === 'any' ? 'en' : also, fallback: 'en'},
    });
    window.history.replaceState(
      window.history.state,
      '',
      relativeUrl(window.location.pathname, query, window.location.hash),
    );
  }, [language, also, ready]);

  // An arrival with a fragment the home draws (#language-results, #kind-…).
  useEffect(() => {
    if (!ready) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || id === 'language-filter' || id === 'language-all') return;
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({block: 'start'}));
  }, [ready]);

  const choose = useCallback((code: string, focusTarget: string | null = 'language-results') => {
    const query = updateQueryString(window.location.search, {
      language: {value: code, fallback: 'any'},
    });
    window.history.pushState(window.history.state, '', relativeUrl(window.location.pathname, query, ''));
    setLanguage(code);
    setAlsoState((current) => (current === code ? 'en' : current));
    if (focusTarget) {
      window.requestAnimationFrame(() => {
        const target = document.getElementById(focusTarget);
        target?.scrollIntoView({block: 'start'});
        target?.focus({preventScroll: true});
      });
    }
  }, []);

  const setAlso = useCallback((code: string) => setAlsoState(code), []);

  return {language, also, ready, choose, setAlso};
}
