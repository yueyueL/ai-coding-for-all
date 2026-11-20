import React from 'react';
import Heading from '@theme/Heading';
import Link from '@docusaurus/Link';
import {learningSearchFromState, type LearningQuery} from '@site/src/lib/learningFilter';
import type {LearningPlace} from '@site/src/lib/learningPlaces';
import {MapPlate} from '@site/src/components/MapTile';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import styles from './styles.module.css';

/**
 * Where to learn: the lead door, then six kinds of place, each an open card
 * with its suggested starting points (the shelf's own authored starts and
 * Featured rows, at most three) and one link to the whole category.
 *
 * ADDED 2026-11-20: the lead door, university classes on coding with AI,
 * across the whole row above the six, so the first screen of /learning names
 * classes on this site's own subject (src/lib/learningPlaces.ts).
 *
 * CHANGED 2026-11-04: these were six closed disclosures, so the first thing
 * /learning showed was six titles and counts and no actual place; a reader
 * had to open each box to see that "Universities" meant MIT OpenCourseWare.
 * The cards now show their starting points at every width. Everything is
 * still plain server HTML: links, no JavaScript needed.
 */
export default function WhereToLearn({places, onBrowse, onOpenEntry}: {
  places: LearningPlace[];
  onBrowse: (query: LearningQuery, anchor: string, event: React.MouseEvent) => void;
  onOpenEntry: (id: string) => void;
}): React.ReactElement {
  return (
    <section className={styles.section} id="where-to-learn" aria-labelledby="where-to-learn-title">
      <Heading as="h2" id="where-to-learn-title" className={styles.title} tabIndex={-1}>
        Where to learn
      </Heading>
      <p className={styles.lead}>Places to study, practise or ask questions, each with a few starting points from our catalogue.</p>
      <ul className={styles.places} role="list">
        {places.map((place) => {
          return (
            <li
              key={place.key}
              className={place.lead ? `${styles.place} ${styles.leadPlace}` : styles.place}
              data-learning-place={place.key}
              data-lead={place.lead ? '' : undefined}>
              <h3 className={styles.name} id={`where-${place.key}`}>{place.label}</h3>
              <p className={styles.hint}>{place.hint}</p>
              {place.examples.length ? (
                <ul className={styles.examples} aria-label={`Starting points: ${place.label}`}>
                  {place.examples.map((item) => (
                    <li key={item.id}>
                      <a href={`#learn-${item.id}`} onClick={() => onOpenEntry(item.id)}>
                        <MapPlate logo={item.logo} name={item.name} glyph={glyphForShelf(item.shelf)} size={20} />
                        <span className={styles.exampleName}>{item.name}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Link
                className={styles.browse}
                to={`/learning${learningSearchFromState(place.query, 'shelf')}#${place.anchor}`}
                aria-describedby={`where-${place.key}`}
                onClick={(event) => onBrowse(place.query, place.anchor, event)}>
                Browse all {place.count.toLocaleString('en-US')} {place.noun} <span aria-hidden="true">→</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        Need access to tools or help paying for study?{' '}
        <Link to="/opportunity-navigator/for/students">Student offers</Link>{' · '}
        <Link to="/docs/opportunities">Training, credits & funding</Link>{' · '}
        {/* A learner who wants a certificate had no way from here to the
            guide that says which are free (review 2026-11-19). */}
        <Link to="/docs/learn/collections/proof-of-learning">Which certificates are free?</Link>
      </p>
    </section>
  );
}
