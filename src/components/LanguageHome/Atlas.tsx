import {useEffect, useMemo, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import CostLabel from '@site/src/components/CostLabel';
import {browserSuggestion, findLanguages, foldLatin, KIND_KEYS, kindKeyOf, TIERS, type KindKey} from '@site/src/lib/languageHome';
import {
  CODES,
  count,
  countsFor,
  ENDONYMS,
  endonymFor,
  ENTRIES,
  KNOWN_CODES,
  LABELS,
  labelFor,
  peopleFor,
} from './data';
import {KIND_LABELS} from './labels';
import styles from './styles.module.css';

type Choose = (code: string) => void;

/** A real link to a language (it opens in a new tab and works without
 * scripts as an address); with scripts, it chooses in place. */
export function LanguageLink({
  code,
  choose,
  className,
  children,
}: {
  code: string;
  choose: Choose;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <a
      className={className}
      href={`?language=${encodeURIComponent(code)}#language-results`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        choose(code);
      }}>
      {children}
    </a>
  );
}

/** "Your browser is set to 日本語 (Japanese)." — after hydration only, a
 * suggestion, never a redirect and never in the server HTML. */
function BrowserLanguageHint({choose}: {choose: Choose}): ReactNode {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
    setCode(browserSuggestion(tags, CODES, KNOWN_CODES));
  }, []);
  if (!code) return null;
  const listings = countsFor(code).total;
  const people = peopleFor(code).total;
  const own = endonymFor(code);
  return (
    <p className={styles.hint} data-browser-suggestion="">
      <span>
        <Translate
          id="languageNav.hint.set"
          values={{
            language: (
              <bdi lang={code} key="own">
                {own}
              </bdi>
            ),
            english: own !== labelFor(code) ? ` (${labelFor(code)})` : '',
          }}>
          {'Your browser is set to {language}{english}.'}
        </Translate>
      </span>{' '}
      <LanguageLink code={code} choose={choose} className={styles.hintLink}>
        {listings > 0 ? (
          <Translate
            id="languageNav.hint.open"
            values={{
              language: labelFor(code),
              listings: count(listings),
              people: people > 0 ? `, ${count(people)} ${people === 1 ? 'person' : 'people'}` : '',
            }}>
            {'Open {language}: {listings} listings{people}'}
          </Translate>
        ) : (
          <Translate id="languageNav.hint.empty" values={{language: labelFor(code)}}>
            {'See what we have in {language}'}
          </Translate>
        )}
        <span aria-hidden="true">→</span>
      </LanguageLink>
    </p>
  );
}

/**
 * What choosing a language does, said where it is chosen and again on the
 * language's own page. "Choose your language" reads as a switch for the site,
 * and the one sentence saying our pages stay in English sat under all 93
 * languages and was gone once one was chosen (review 2026-11-19).
 */
export function SiteLanguageNote(): ReactNode {
  return (
    <p className={styles.siteNote} data-language-site-note="">
      <Translate id="languageNav.siteNote">
        This picks learning material in that language. Our own pages stay in English.
      </Translate>{' '}
      <Link to="/docs/learn/collections/learn-in-your-language#first-this-site-is-written-in-english">
        <Translate id="languageNav.siteNote.link">How to read them in your language</Translate>
      </Link>
    </p>
  );
}

const TIER_HEADINGS: Record<(typeof TIERS)[number]['key'], ReactNode> = {
  '100': <Translate id="languageNav.tier.100">100 or more listings</Translate>,
  '25': <Translate id="languageNav.tier.25">25 to 99 listings</Translate>,
  '8': <Translate id="languageNav.tier.8">8 to 24 listings</Translate>,
  '1': <Translate id="languageNav.tier.1">Fewer than 8 listings</Translate>,
};

/**
 * THE ATLAS (DESIGN.md, Language Navigator 1): every language in its own
 * name, in tiers by how much we have found — the Wikipedia portal's model:
 * you find yourself by the name you read, and the tier heading says how much
 * to expect before you open it. The two upper tiers show the English name and
 * the counts; the long tail is one dense line each, the English name kept for
 * screen readers. A find box narrows every tier (scripts only); a known
 * language with nothing verified yet is offered when typed, honestly.
 */
export function LanguageAtlas({choose}: {choose: Choose}): ReactNode {
  const [query, setQuery] = useState('');
  const visible = useMemo(
    () => new Set(findLanguages(query, CODES, (code) => [labelFor(code), ENDONYMS[code] ?? ''])),
    [query],
  );
  // A known language we have nothing in (Maltese), offered only when typed.
  const unlisted = useMemo(() => {
    const q = foldLatin(query.trim());
    if (q.length < 3) return [];
    return Object.keys(LABELS).filter(
      (code) =>
        !CODES.includes(code) &&
        !/^en(-|$)/.test(code) &&
        [code, LABELS[code], ENDONYMS[code] ?? ''].some((name) => foldLatin(name).includes(q)),
    );
  }, [query]);
  const shown = CODES.filter((code) => visible.has(code)).length;
  return (
    <section aria-labelledby="language-filter" className={styles.atlas} data-language-atlas="">
      <h2 id="language-filter" tabIndex={-1} className={styles.atlasTitle}>
        <Translate id="languageNav.atlas.heading">Choose your language</Translate>
      </h2>
      <SiteLanguageNote />
      <BrowserLanguageHint choose={choose} />
      <div className={styles.find} data-language-find="">
        <label htmlFor="language-find">
          <Translate id="languageNav.atlas.find">Find a language</Translate>
        </label>
        <input
          id="language-find"
          type="search"
          value={query}
          placeholder={translate({id: 'languageNav.atlas.findPlaceholder', message: 'Español, 日本語, Irish…'})}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className={styles.findStatus} role="status" aria-live="polite">
          {query.trim()
            ? translate(
                {id: 'languageNav.atlas.findStatus', message: '{shown} of {total} languages'},
                {shown: count(shown), total: count(CODES.length)},
              )
            : ''}
        </p>
      </div>
      {unlisted.map((code) => (
        <p key={code} className={styles.unlisted}>
          <LanguageLink code={code} choose={choose}>
            <bdi lang={code}>{endonymFor(code)}</bdi>
            {endonymFor(code) !== labelFor(code) ? ` (${labelFor(code)})` : ''}
          </LanguageLink>
          <Translate id="languageNav.atlas.unlisted">: nothing verified in it yet.</Translate>
        </p>
      ))}
      {TIERS.map((tier) => {
        const codes = CODES.filter((code) => {
          const total = countsFor(code).total;
          return total >= tier.min && total <= tier.max && visible.has(code);
        });
        if (codes.length === 0) return null;
        const large = tier.key === '100' || tier.key === '25';
        return (
          <section key={tier.key} className={styles.tier} data-tier={tier.key} aria-labelledby={`tier-${tier.key}`}>
            <h3 id={`tier-${tier.key}`} className={styles.tierTitle}>
              {TIER_HEADINGS[tier.key]}{' '}
              <span className={styles.tierCount}>
                {codes.length === 1 ? (
                  <Translate id="languageNav.tier.one">1 language</Translate>
                ) : (
                  <Translate id="languageNav.tier.many" values={{count: count(codes.length)}}>
                    {'{count} languages'}
                  </Translate>
                )}
              </span>
            </h3>
            <ul className={large ? styles.tierGrid : styles.tierDense} data-size={tier.key} role="list">
              {codes.map((code) => {
                const own = endonymFor(code);
                const english = labelFor(code);
                const listings = countsFor(code).total;
                const people = peopleFor(code).total;
                return (
                  <li key={code}>
                    <LanguageLink code={code} choose={choose} className={styles.lang}>
                      <span className={styles.langName} lang={code}>
                        {own}
                      </span>
                      {own !== english ? (
                        <span className={large ? styles.langEnglish : styles.srOnly}>
                          <span className={styles.srOnly}>, </span>
                          {english}
                        </span>
                      ) : null}
                      <span className={styles.langCounts}>
                        <span className={styles.srOnly}>: </span>
                        {large ? (
                          <>
                            <span className={styles.nowrap}>
                              <Translate id="languageNav.atlas.listings" values={{count: count(listings)}}>
                                {'{count} listings'}
                              </Translate>
                            </span>
                            {people > 0 ? (
                              <>
                                {' · '}
                                <span className={styles.nowrap}>
                                  {people === 1 ? (
                                    <Translate id="languageNav.atlas.person">1 person</Translate>
                                  ) : (
                                    <Translate id="languageNav.atlas.people" values={{count: count(people)}}>
                                      {'{count} people'}
                                    </Translate>
                                  )}
                                </span>
                              </>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {count(listings)}
                            <span className={styles.srOnly}> {listings === 1 ? 'listing' : 'listings'}</span>
                          </>
                        )}
                      </span>
                    </LanguageLink>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {shown === 0 && unlisted.length === 0 ? (
        <p className={styles.unlisted}>
          <Translate id="languageNav.atlas.none" values={{query: query.trim()}}>
            {'No language we know matches “{query}”. Try its English name or its own name.'}
          </Translate>
        </p>
      ) : null}
    </section>
  );
}

/**
 * Everything in other languages, by kind of help, with each listing's
 * languages: the page a reader gets without JavaScript (open before
 * hydration), and the complete list for anyone after it. validate-build
 * checks every language-indexed page is in this server HTML.
 */
export function FullCatalogue({open}: {open: boolean}): ReactNode {
  return (
    <details className={styles.catalogue} open={open} data-language-catalogue="">
      <summary id="language-all">
        <Translate id="languageNav.catalogue.summary" values={{count: count(ENTRIES.length)}}>
          {'Browse everything in other languages, by kind of help ({count})'}
        </Translate>
      </summary>
      {(KIND_KEYS as KindKey[]).map((kind) => {
        const rows = ENTRIES.filter((entry) => kindKeyOf(entry) === kind);
        if (rows.length === 0) return null;
        return (
          <section key={kind} aria-labelledby={`catalogue-${kind}`}>
            <h3 id={`catalogue-${kind}`} className={styles.catalogueHeading}>
              {KIND_LABELS[kind]} <span className={styles.kindCount}>{count(rows.length)}</span>
            </h3>
            <ul className={styles.moreList} role="list">
              {rows.map((entry) => {
                const others = entry.languages.filter((code) => code !== 'en');
                return (
                  <li key={entry.permalink}>
                    <Link to={entry.permalink} className={styles.moreName}>
                      {entry.title}
                    </Link>
                    <span className={styles.moreFacts}>
                      <CostLabel cost={entry.cost} />
                      <span>
                        {others.length > 6 ? (
                          <Translate id="languageNav.catalogue.many" values={{count: count(entry.languages.length)}}>
                            {'{count} languages'}
                          </Translate>
                        ) : (
                          entry.languages.map(labelFor).join(', ')
                        )}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </details>
  );
}
