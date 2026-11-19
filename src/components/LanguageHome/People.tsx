import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import useBaseUrl from '@docusaurus/useBaseUrl';
import PersonFace from '@site/src/components/PersonRow/Face';
import {laneLabelsFor, platformFactText, PERSON_TYPE_LABELS, type PlatformKey} from '@site/src/lib/peopleFilter';
import type {HomePerson} from '@site/src/lib/languageHome';
import {count, labelFor, peopleFor} from './data';
import styles from './styles.module.css';

/**
 * A person who publishes in the language, from the People map's record only:
 * their face, their name (to their People map entry), what they do, and —
 * when the People map names them a newcomer starting point — its reason and
 * lane. Never their reach.
 */
export function PersonLine({person, size = 40, language}: {person: HomePerson; size?: number; language?: string}): ReactNode {
  const base = useBaseUrl('/').replace(/\/$/, '');
  const lanes = laneLabelsFor(person);
  const start = Boolean(person.startFor?.length);
  return (
    <li className={styles.person} data-person={person.id}>
      <PersonFace person={person} base={base} size={size} />
      <div className={styles.personBody}>
        {/* With the language the page is in: closing the card then leaves
            the reader among the people who publish in it, not among all
            1,147 (review 2026-11-19). */}
        <Link to={`/people${language ? `?language=${encodeURIComponent(language)}` : ''}#person-${person.id}`} className={styles.personName}>
          {person.name}
        </Link>
        <p className={styles.personRole}>{start && person.startWhy ? person.startWhy : person.role}</p>
        <p className={styles.personFacts}>
          <span>{platformFactText(person.primaryPlatform as PlatformKey)}</span>
          {start && lanes.length > 0 ? (
            <span>
              <Translate id="languageNav.person.lane" values={{lanes: lanes.join(', ')}}>
                {'Starting point: {lanes}'}
              </Translate>
            </span>
          ) : (
            <span>{PERSON_TYPE_LABELS[person.personType] ?? person.personType}</span>
          )}
        </p>
      </div>
    </li>
  );
}

/** People who publish in the language, as the People map groups languages
 * (Português (Brasil) and (Portugal) are both "Portuguese" there: the data
 * does not say which variety a person speaks). */
export function PeopleSection({
  code,
  exclude = new Set<string>(),
  max = 6,
}: {
  code: string;
  /** People already drawn under "Where to begin". */
  exclude?: ReadonlySet<string>;
  /** How many faces to draw (fewer on a phone; the rest are a link away). */
  max?: number;
}): ReactNode {
  const people = peopleFor(code);
  if (people.total === 0) return null;
  const language = labelFor(people.key);
  const list = people.list.filter((person) => !exclude.has(person.id)).slice(0, max);
  return (
    <section id="kind-people" className={`${styles.kind} ${styles.kindWide}`} aria-labelledby="kind-people-h" data-language-people="">
      <h3 id="kind-people-h" className={styles.kindTitle}>
        <Translate id="languageNav.people.heading" values={{language}}>
          {'People who publish in {language}'}
        </Translate>{' '}
        <span className={styles.kindCount}>{count(people.total)}</span>
      </h3>
      {list.length > 0 ? (
        <ul role="list" className={styles.peopleGrid}>
          {list.map((person) => (
            <PersonLine key={person.id} person={person} language={people.key} />
          ))}
        </ul>
      ) : null}
      <p className={styles.toMap}>
        <Link to={`/people?language=${encodeURIComponent(people.key)}`}>
          {people.total > list.length + exclude.size ? (
            <Translate id="languageNav.people.all" values={{count: count(people.total)}}>
              {'All {count} in People to follow'}
            </Translate>
          ) : (
            <Translate id="languageNav.people.map">See them in People to follow</Translate>
          )}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>
  );
}
