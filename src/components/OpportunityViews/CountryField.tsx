/**
 * The reader's country — ONE control for the Navigator, the audience pages
 * and Closing soon (whole-site round, 2026-11-11). A text field with the
 * canonical names as suggestions (a native <input list>, so a phone shows its
 * own picker and a keyboard types freely), which accepts the names people use
 * ("UK", "Türkiye", "中国", "Deutschland"; plugins/lib/access-countries.js
 * resolveCountry). Text that is not a country — half-typed or unknown —
 * filters nothing, and the line under the field says so.
 *
 * Before, the Navigator's free-text field filtered on anything ("Offers that
 * list Zzzland come first"), and Closing soon had a select of the 56
 * countries its rows happened to name: no India, no Colombia.
 */
import {useEffect, useState, type ReactNode} from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import {COUNTRY_NAMES, resolveCountry} from '@site/plugins/lib/access-countries';
import styles from './styles.module.css';

/** The datalist, once per page (every field on it points here). */
export const COUNTRY_LIST_ID = 'hub-country-names';

export interface CountryCounts {
  /** Rows that name the country. */
  names: number;
  /** Rows that state no country limit (kept). */
  unstated: number;
  /** Rows that name other places only, or exclude it (hidden unless shown). */
  other: number;
}

export default function CountryField({
  id,
  value,
  onChange,
  ready,
  counts,
  showOther,
  onToggleOther,
  label,
  noun,
  knownNote,
}: {
  id: string;
  /** The text as the reader typed it (it lives in the address). */
  value: string;
  onChange: (text: string) => void;
  ready: boolean;
  /** How the rows stand against a recognised country; null before one. */
  counts: CountryCounts | null;
  showOther?: boolean;
  onToggleOther?: () => void;
  label?: ReactNode;
  /** "offers", "dates": what the counts count. */
  noun?: 'offers' | 'dates';
  /** What a recognised country does here, where nothing is counted. */
  knownNote?: (country: string) => ReactNode;
}): ReactNode {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const typed = draft.trim();
  const country = resolveCountry(typed);
  // Still typing a name the list has ("Ind" on the way to India): not yet a
  // country, and not an error either. "We have no country called “Ind”"
  // answered the third keystroke (review 2026-11-19).
  const partial = typed !== '' && !country && COUNTRY_NAMES.some((name) => name.toLowerCase().startsWith(typed.toLowerCase()));
  const hintId = `${id}-hint`;
  const dates = noun === 'dates';
  return (
    <div className={styles.countryField} data-country-field="">
      <label htmlFor={id} className={styles.countryLabel}>
        {label ?? <Translate id="oppNav.country.label">Your country</Translate>}
      </label>
      <div className={styles.countryInputRow}>
        <input
          id={id}
          type="text"
          list={COUNTRY_LIST_ID}
          inputMode="search"
          autoComplete="country-name"
          spellCheck={false}
          value={draft}
          disabled={!ready}
          placeholder={translate({id: 'oppNav.country.placeholder', message: 'Any country'})}
          aria-describedby={hintId}
          aria-invalid={typed !== '' && !country && !partial ? true : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            onChange(event.target.value);
          }}
        />
        {typed !== '' ? (
          <button
            type="button"
            className={styles.countryClear}
            disabled={!ready}
            onClick={() => {
              setDraft('');
              onChange('');
            }}>
            <Translate id="oppNav.country.clear">Clear</Translate>
          </button>
        ) : null}
      </div>
      <datalist id={COUNTRY_LIST_ID}>
        {COUNTRY_NAMES.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <p id={hintId} className={styles.countryHint} data-country-hint={typed === '' ? 'empty' : country ? 'known' : partial ? 'partial' : 'unknown'}>
        {typed === '' ? (
          dates ? (
            <Translate id="oppNav.country.hintEmptyDates">
              Optional. Hides dates for other places only; ones that state no country limit stay.
            </Translate>
          ) : (
            <Translate id="oppNav.country.hintEmpty">
              Optional. Hides offers for other places only; offers that state no country limit stay.
            </Translate>
          )
        ) : partial ? (
          <Translate id="oppNav.country.partial">
            Keep typing, or pick a name from the list. Nothing is filtered yet.
          </Translate>
        ) : !country ? (
          <Translate id="oppNav.country.unknown" values={{text: typed}}>
            {'We have no country called “{text}”, so nothing is filtered. Pick a name from the list.'}
          </Translate>
        ) : knownNote && !counts ? (
          knownNote(country)
        ) : counts ? (
          <>
            <Translate
              id="oppNav.country.counts"
              values={{country, names: counts.names, unstated: counts.unstated}}>
              {'{names} name {country}; {unstated} state no country limit.'}
            </Translate>{' '}
            {counts.other > 0 ? (
              <>
                {showOther ? (
                  counts.other === 1 ? (
                    <Translate id="oppNav.country.otherShown.one">1 for other places only is shown, marked.</Translate>
                  ) : (
                    <Translate id="oppNav.country.otherShown" values={{other: counts.other}}>
                      {'{other} for other places only are shown, marked.'}
                    </Translate>
                  )
                ) : counts.other === 1 ? (
                  <Translate id="oppNav.country.otherHidden.one">1 for other places only is hidden.</Translate>
                ) : (
                  <Translate id="oppNav.country.otherHidden" values={{other: counts.other}}>
                    {'{other} for other places only are hidden.'}
                  </Translate>
                )}{' '}
                {onToggleOther ? (
                  <button type="button" className={styles.linkButton} onClick={onToggleOther} data-show-other="">
                    {showOther ? (
                      <Translate id="oppNav.refine.hideExcluded">Hide them</Translate>
                    ) : (
                      <Translate id="oppNav.refine.showExcluded">Show them, marked</Translate>
                    )}
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
      </p>
    </div>
  );
}
