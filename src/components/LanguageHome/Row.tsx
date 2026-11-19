import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import CostLabel from '@site/src/components/CostLabel';
import EntryName from '@site/src/components/EntryName';
import type {MaterialEntry} from '@site/src/data/materials';
import {recordedDateText} from '@site/plugins/lib/window-dates';
import {LEVEL_LABELS} from '@site/src/lib/learningFilter';
import {joinNames, languageFact, type LanguageFact} from '@site/src/lib/languageHome';
import {count, KNOWN_NAMES, labelFor, MACHINE, SCHOOL} from './data';
import styles from './styles.module.css';

/** The map's words for a programme's intake (src/lib/pageTemplates.ts). */
export const INTAKE_TEXT: Record<string, ReactNode> = {
  open: <Translate id="languageNav.intake.open">Open any time</Translate>,
  cohort: <Translate id="languageNav.intake.cohort">Starts on set dates</Translate>,
  deadline: <Translate id="languageNav.intake.deadline">Has a deadline</Translate>,
  check: <Translate id="languageNav.intake.check">Status unclear</Translate>,
  closing: <Translate id="languageNav.intake.closing">Closing</Translate>,
};

export function rowId(entry: MaterialEntry): string | undefined {
  return entry.permalink.split('#').pop()?.replace('shelf-entry-', '') ?? undefined;
}

export function factFor(entry: MaterialEntry, code: string): LanguageFact {
  return languageFact(entry, code, labelFor, KNOWN_NAMES, MACHINE);
}

/** A row's language fact in words. A record's caveat is printed whole. */
export function FactText({fact}: {fact: LanguageFact}): ReactNode {
  const machine = fact.machine && fact.kind !== 'note' ? (
    <>
      {' · '}
      <Translate id="languageNav.fact.machine">machine-translated</Translate>
    </>
  ) : null;
  switch (fact.kind) {
    case 'note':
      return <span data-language-fact="note">{fact.text}</span>;
    case 'only':
      return (
        <span data-language-fact="only">
          <Translate id="languageNav.fact.only" values={{language: fact.language}}>
            {'{language} only'}
          </Translate>
          {machine}
        </span>
      );
    case 'also':
      return (
        <span data-language-fact="also">
          <Translate id="languageNav.fact.also" values={{languages: joinNames(fact.languages)}}>
            {'Also in {languages}'}
          </Translate>
          {machine}
        </span>
      );
    case 'many':
      return (
        <span data-language-fact="many">
          <Translate id="languageNav.fact.many" values={{count: count(fact.count)}}>
            {'One of {count} languages'}
          </Translate>
          {machine}
        </span>
      );
  }
}

/**
 * One listing in full: its name, what it is (the record's description), and
 * one muted line of facts — the cost as the site's CostLabel, the level,
 * "For school classrooms" when the learning index's track says so, the
 * language fact, a programme's intake, and the day we checked. A start says
 * what kind of start it is above the name; a suggested starting point (a
 * Featured row) quotes its "Recommended for" and the day it was reviewed.
 */
export function LanguageRow({
  entry,
  code,
  lead,
  pick = false,
  tag,
}: {
  entry: MaterialEntry;
  code: string;
  /** A short line above the name: what kind of start this is. */
  lead?: ReactNode;
  /** A Featured row: show its "Recommended for" and review date. */
  pick?: boolean;
  /** A language tag before the facts (a row from another language). */
  tag?: ReactNode;
}): ReactNode {
  const checked = entry.languageChecked ?? entry.lastChecked;
  const fact = factFor(entry, code);
  return (
    <li className={styles.row} data-language-row="">
      {lead ? <p className={styles.rowLead}>{lead}</p> : null}
      <Link to={entry.permalink} className={styles.rowName}>
        <EntryName
          name={entry.title}
          id={rowId(entry)}
          contentLanguage={entry.languages.find((other) => other !== 'en')}
        />
      </Link>
      {entry.description ? <p className={styles.rowText}>{entry.description}</p> : null}
      {pick && entry.recommendedFor ? (
        <p className={styles.rowFor} data-start-reason="">
          <strong>
            <Translate id="languageNav.row.recommendedFor">Recommended for:</Translate>
          </strong>{' '}
          {entry.recommendedFor}
        </p>
      ) : null}
      {fact.kind === 'note' ? (
        // The record's own language note, whole: it is the caveat a reader
        // needs ("English; every lecture is also dubbed into Spanish…").
        <p className={styles.rowNote} data-language-note="caveat">
          <span className={styles.rowNoteLabel}>
            <Translate id="languageNav.row.languageNote">Language:</Translate>
          </span>{' '}
          {fact.text}
          {fact.machine && !/machine/i.test(fact.text) ? (
            <>
              {' · '}
              <Translate id="languageNav.fact.machine">machine-translated</Translate>
            </>
          ) : null}
        </p>
      ) : null}
      <div className={styles.facts}>
        {tag}
        <CostLabel cost={entry.cost} />
        {entry.level && LEVEL_LABELS[entry.level] ? <span>{LEVEL_LABELS[entry.level]}</span> : null}
        {SCHOOL.has(entry.permalink) ? (
          <span className={styles.school} data-school="">
            <Translate id="languageNav.row.school">For school classrooms</Translate>
          </span>
        ) : null}
        {fact.kind === 'note' ? null : fact.kind === 'many' ? (
          // "One of 53 languages" opens to the record's own list, in place.
          <details className={styles.languageList} data-language-note="list">
            <summary>
              <FactText fact={fact} />
            </summary>
            <p>{fact.list}</p>
          </details>
        ) : (
          <FactText fact={fact} />
        )}
        {entry.access?.status && INTAKE_TEXT[entry.access.status] ? (
          <span>{INTAKE_TEXT[entry.access.status]}</span>
        ) : null}
        {pick && entry.landmarkReviewed ? (
          <time dateTime={entry.landmarkReviewed} data-start-reviewed="">
            <Translate id="languageNav.row.reviewed" values={{date: recordedDateText(entry.landmarkReviewed)}}>
              {'Reviewed {date}'}
            </Translate>
          </time>
        ) : null}
        {checked ? (
          <time dateTime={checked}>
            <Translate id="catalog.checked" values={{date: recordedDateText(checked)}}>
              {'Checked {date}'}
            </Translate>
          </time>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The rest of a kind as names, one line each, in a native <details>: the
 * shape stays visible, the wall of equal rows does not, and it works without
 * JavaScript and in find-in-page once open.
 */
export function NamesFold({
  entries,
  code,
  summary,
  id,
}: {
  entries: MaterialEntry[];
  code: string;
  summary: ReactNode;
  id?: string;
}): ReactNode {
  if (entries.length === 0) return null;
  return (
    <details className={styles.more} data-language-more="">
      <summary id={id}>{summary}</summary>
      <ul className={styles.moreList} role="list">
        {entries.map((entry) => (
          <li key={entry.permalink}>
            <Link to={entry.permalink} className={styles.moreName}>
              <EntryName
                name={entry.title}
                id={rowId(entry)}
                contentLanguage={entry.languages.find((other) => other !== 'en')}
              />
            </Link>
            <span className={styles.moreFacts}>
              <CostLabel cost={entry.cost} />
              {SCHOOL.has(entry.permalink) ? (
                <span>
                  <Translate id="languageNav.row.school">For school classrooms</Translate>
                </span>
              ) : null}
              <FactText fact={factFor(entry, code)} />
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

