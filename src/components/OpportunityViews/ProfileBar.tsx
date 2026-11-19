/**
 * "For [group] in [country]": the reader's two answers, ONE bar on every
 * Opportunities view — the Navigator's landing, its audience and need views,
 * and Closing soon (review round 1, 2026-11-12; the landing had a country
 * field only, Closing soon a "Who you are" select and a "Your country" field
 * of its own). The tab row carries both answers between the views
 * (src/data/siteNav.ts `carry`, `carryGroup`).
 *
 * The group is a native select; what choosing does is the view's: the
 * Navigator opens the group's page, Closing soon narrows its dates. The
 * country is the one CountryField. Without JavaScript neither can do
 * anything, so the bar is not drawn (the landing's doors and the complete
 * lists are the no-script answers).
 */
import type {ReactNode} from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import {AUDIENCES} from '@site/plugins/lib/audience-doors';
import CountryField, {type CountryCounts} from './CountryField';
import styles from './styles.module.css';

export interface GroupOption {
  value: string;
  label: string;
}

export interface ProfileBarProps {
  group: {
    id: string;
    value: string;
    options: readonly GroupOption[];
    onChange: (value: string) => void;
  };
  country: {
    id: string;
    value: string;
    onChange: (text: string) => void;
    counts: CountryCounts | null;
    showOther?: boolean;
    onToggleOther?: () => void;
    noun?: 'offers' | 'dates';
    knownNote?: (country: string) => ReactNode;
  };
  ready: boolean;
}

/** The empty choice, said the same way on every view. */
export function anyGroupOption(): GroupOption {
  return {value: '', label: translate({id: 'oppNav.profile.anyGroup', message: 'Any group'})};
}

/** A group's name as the landing's doors say it ("Teachers and educators"). */
export function audienceDoor(key: string): string {
  const audience = AUDIENCES.find((entry) => entry.key === key);
  return translate({id: `oppNav.audience.door.${key}`, message: audience?.door ?? key});
}

/** The groups for the bar's select, in the doors' order and words; with
 * "Any group" first where no group is chosen yet (the landing, a need view,
 * Closing soon). `withoutAnyone` leaves out "None of these", which is a page
 * on the Navigator but no group a dated window names. */
export function navigatorGroups(withAny: boolean, {withoutAnyone = false} = {}): GroupOption[] {
  return [
    ...(withAny ? [anyGroupOption()] : []),
    ...AUDIENCES.filter((audience) => !(withoutAnyone && audience.key === 'anyone')).map((audience) => ({
      value: audience.key,
      label: audienceDoor(audience.key),
    })),
  ];
}

export default function ProfileBar({group, country, ready}: ProfileBarProps): ReactNode {
  return (
    <section
      className={styles.profile}
      aria-label={translate({id: 'oppNav.profile.label', message: 'Who and where you are'})}
      data-profile="">
      <noscript>
        <style>{`.${styles.profile}{display:none}`}</style>
      </noscript>
      <div className={styles.profileGroup}>
        <div className={styles.groupSwitch}>
          <label htmlFor={group.id}>
            <Translate id="oppNav.switch.label.v2">For</Translate>
            {/* "For" and "in" read as one sentence to the eye; alone they
                are a poor name for a field. */}
            <span className={styles.srOnly}>
              {' '}
              <Translate id="oppNav.profile.groupName">your group</Translate>
            </span>
          </label>
          <select id={group.id} value={group.value} disabled={!ready} onChange={(event) => group.onChange(event.target.value)}>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <CountryField
        id={country.id}
        value={country.value}
        ready={ready}
        counts={country.counts}
        showOther={country.showOther}
        onToggleOther={country.onToggleOther}
        onChange={country.onChange}
        noun={country.noun}
        knownNote={country.knownNote}
        label={
          <>
            <Translate id="oppNav.profile.in">in</Translate>
            <span className={styles.srOnly}>
              {' '}
              <Translate id="oppNav.profile.countryName">your country</Translate>
            </span>
          </>
        }
      />
    </section>
  );
}
