/**
 * People who cover a tool, introduced as people (2026-10-26 refinement,
 * fix 4). The first build showed ten 32px faces with the names only in alt
 * text; one face was a photograph of a building and one a drawing, so the
 * row read as decoration. Here each person has a name in their own script,
 * the role people.json records for them and the languages they publish in;
 * the face (or, without a reviewed avatar, the People map's own monogram)
 * stays beside the name. Shared by the tool page and the organization page.
 *
 * Who is shown is decided at build time (plugins/lib/tool-experience.js
 * introducePeople), by one stated rule the sentence under the list says:
 * the tool's makers, then Featured people and suggested starting points,
 * then others; within each, one per language first and the latest dated
 * work first. Not a ranking.
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {personHue, personInitials} from '@site/src/lib/peopleFilter';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import languageLabels from '@site/src/data/languageLabels.json';
import styles from './styles.module.css';

const ENDONYMS: Record<string, string> = {...(languageLabels as Record<string, string>), ...(languageEndonyms as Record<string, string>)};

export interface IntroducedPerson {
  id: string;
  name: string;
  role: string;
  languages: string[];
  avatar?: string;
  href: string;
}

function Mark({person}: {person: IntroducedPerson}): ReactNode {
  const src = useBaseUrl(person.avatar ?? '/');
  if (person.avatar) {
    return <img className={styles.personMark} src={src} alt="" width={36} height={36} loading="lazy" decoding="async" />;
  }
  return (
    <span
      className={`${styles.personMark} ${styles.personMono}`}
      aria-hidden="true"
      style={{['--person-mark-bg' as string]: `hsl(${personHue(person.id)} 70% 50% / 0.20)`}}>
      {personInitials(person.name)}
    </span>
  );
}

/** Up to three languages by their own names, then how many more. */
function Languages({codes}: {codes: string[]}): ReactNode {
  const shown = codes.slice(0, 3);
  return (
    <span className={styles.personLangs}>
      {shown.map((code, index) => (
        <span key={code} lang={code}>
          {index ? ' · ' : ''}
          {ENDONYMS[code] ?? code}
        </span>
      ))}
      {codes.length > 3 ? ` · ${codes.length - 3} more` : null}
    </span>
  );
}

export function PeopleIntro({
  people,
  count,
  subject,
  more,
}: {
  people: IntroducedPerson[];
  count: number;
  /** "ChatGPT", "OpenAI's tools": what their work covers. */
  subject: string;
  more?: ReactNode;
}): ReactNode {
  return (
    <>
      <ul className={styles.people}>
        {people.map((person) => (
          <li key={person.id} className={styles.person}>
            <Mark person={person} />
            <div className={styles.personText}>
              <Link to={person.href} className={styles.personName}>
                {person.name}
              </Link>
              <span className={styles.personRole}>{person.role}</span>
              <Languages codes={person.languages} />
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.peopleNote}>
        {people.length < count
          ? `${people.length} of the ${count} people whose work covers ${subject}: who made it, then Featured people and suggested starting points, then others; one per language first, latest dated work first.`
          : `Who made it, then Featured people and suggested starting points, then others; one per language first, latest dated work first.`}
      </p>
      {more}
    </>
  );
}
