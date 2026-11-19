import {useEffect, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {helpRequest, kindKeyOf, startsFor} from '@site/src/lib/languageHome';
import {CODES, ENGLISH_PICKS, labelFor, optionName, peopleFor, rankedFor} from './data';
import {LanguageRow} from './Row';
import {PersonLine} from './People';
import styles from './styles.module.css';

/** Our own first tutorial: English, beginner, on a phone or a computer. */
const FIRST_STEP = '/docs/tutorials/first-steps/your-first-conversation-with-an-ai';

/** The request, with a Copy button once scripts run (a button that cannot
 * copy without them is not drawn in the server HTML). */
export function PromptBlock({language}: {language: string}): ReactNode {
  const text = helpRequest(labelFor(language));
  const [canCopy, setCanCopy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCanCopy(typeof navigator !== 'undefined' && Boolean(navigator.clipboard)), []);
  return (
    <div className={styles.prompt} data-language-prompt="">
      <p className={styles.promptText}>{text}</p>
      {canCopy ? (
        <button
          type="button"
          className={styles.copy}
          onClick={() => {
            navigator.clipboard.writeText(text).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}>
          {copied ? (
            <Translate id="languageNav.keep.copied">Copied</Translate>
          ) : (
            <Translate id="languageNav.keep.copy">Copy</Translate>
          )}
        </button>
      ) : null}
      <span className={styles.srOnly} role="status" aria-live="polite">
        {copied ? translate({id: 'languageNav.keep.copiedStatus', message: 'Request copied'}) : ''}
      </span>
    </div>
  );
}

/**
 * KEEP GOING IN another language the reader reads, with help in their own
 * (DESIGN.md, Language Navigator 6). For a language where we found little or
 * nothing, or only editions of resources offered in many languages. English
 * by default: our own first tutorial, the editors' English newcomer course
 * pick with who it is for, and a request any AI chat tool can follow — said
 * plainly to be help with a lesson, not a verified translation. A reader who
 * also reads Spanish (a Catalan reader) can choose it: that language's own
 * starts take English's place (`?also=es`).
 */
export function KeepGoing({
  code,
  also,
  setAlso,
  choose,
}: {
  code: string;
  also: string;
  setAlso: (code: string) => void;
  choose: (code: string) => void;
}): ReactNode {
  const language = labelFor(code);
  const alsoName = also === 'en' ? 'English' : labelFor(also);
  const englishCourse = ENGLISH_PICKS.find((entry) => kindKeyOf(entry) === 'course') ?? null;
  const other = also === 'en' ? null : startsFor(rankedFor(also), also, peopleFor(also).list);
  return (
    <section className={styles.keepGoing} aria-labelledby="language-keep-going" data-language-bridge="">
      <div className={styles.keepHead}>
        <h3 id="language-keep-going" className={styles.keepTitle}>
          <Translate id="languageNav.keep.heading" values={{also: alsoName, language}}>
            {'Keep going in {also}, with help in {language}'}
          </Translate>
        </h3>
        <div className={styles.alsoField} data-language-also="">
          <label htmlFor="language-also-select">
            <Translate id="languageNav.keep.alsoLabel.v2">Another language you read</Translate>
          </label>
          <select
            id="language-also-select"
            value={also}
            onChange={(event) => setAlso(event.target.value)}>
            <option value="en">English</option>
            {CODES.filter((other) => other !== code).map((other) => (
              <option key={other} value={other}>
                {optionName(other)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className={styles.keepLead}>
        {also === 'en' ? (
          <Translate id="languageNav.keep.leadEnglish" values={{language}}>
            {'These are in English: our own first tutorial and the course our editors suggest to newcomers, with a request you can give any AI chat tool so it explains each step in {language}.'}
          </Translate>
        ) : (
          <Translate id="languageNav.keep.leadOther" values={{also: alsoName, language}}>
            {'If you also read {also}: where we suggest beginning in it, with a request you can give any AI chat tool so it explains each step in {language}.'}
          </Translate>
        )}
      </p>
      <ol className={styles.steps}>
        {also === 'en' ? (
          <>
            <li className={styles.step}>
              <p className={styles.rowLead}>
                <Translate id="languageNav.keep.ours">Our own first tutorial · English · beginner · phone or computer</Translate>
              </p>
              <Link to={FIRST_STEP} className={styles.rowName}>
                <Translate id="languageNav.keep.firstStep">Your first conversation with an AI</Translate>
              </Link>
            </li>
            {englishCourse ? (
              <li className={styles.step}>
                <ul role="list" className={styles.rows}>
                  <LanguageRow
                    entry={englishCourse}
                    code="en"
                    pick
                    lead={<Translate id="languageNav.keep.englishPick">Suggested starting point for newcomers · English</Translate>}
                  />
                </ul>
              </li>
            ) : null}
          </>
        ) : (
          <li className={styles.step}>
            {other && other.picks.length + other.people.length + (other.course ? 1 : 0) > 0 ? (
              <>
                {other.picks.length > 0 ? (
                  <ul role="list" className={styles.rows}>
                    {other.picks.map((entry) => (
                      <LanguageRow
                        key={entry.permalink}
                        entry={entry}
                        code={also}
                        pick
                        lead={
                          <Translate id="languageNav.begin.pickLead" values={{language: alsoName}}>
                            {'Suggested starting point · made in {language}'}
                          </Translate>
                        }
                      />
                    ))}
                  </ul>
                ) : null}
                {other.people.length > 0 ? (
                  <div className={styles.keepPeople}>
                    <p className={styles.rowLead}>
                      <Translate id="languageNav.begin.peopleTeach" values={{language: labelFor(peopleFor(also).key)}}>
                        {'People who teach in {language}'}
                      </Translate>
                    </p>
                    <ul role="list" className={styles.beginPeople}>
                      {other.people.map((person) => (
                        <PersonLine key={person.id} person={person} />
                      ))}
                    </ul>
                  </div>
                ) : null}
                {other.course ? (
                  <ul role="list" className={`${styles.rows} ${styles.keepCourse}`}>
                    <LanguageRow
                      entry={other.course}
                      code={also}
                      lead={
                        <Translate id="languageNav.begin.courseLead">
                          A course to try first · chosen by level, cost and language, not by quality
                        </Translate>
                      }
                    />
                  </ul>
                ) : null}
              </>
            ) : (
              <p>
                <Translate id="languageNav.keep.otherNone" values={{also: alsoName}}>
                  {'We have no suggested starting point in {also} yet.'}
                </Translate>
              </p>
            )}
            <a
              className={styles.inline}
              href={`?language=${encodeURIComponent(also)}#language-results`}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                choose(also);
              }}>
              <Translate id="languageNav.keep.openOther" values={{also: alsoName}}>
                {'Everything we found in {also}'}
              </Translate>
              <span aria-hidden="true">→</span>
            </a>
          </li>
        )}
        <li className={styles.step}>
          <p className={styles.rowLead}>
            <Translate id="languageNav.keep.askLead" values={{language}}>
              {'Ask for each step in {language}'}
            </Translate>
          </p>
          <PromptBlock language={code} />
          <p className={styles.caveat} data-language-caveat="">
            <Translate id="languageNav.keep.caveat" values={{also: alsoName, language}}>
              {'This is help with a lesson in {also}, not a verified translation. How well a tool explains in {language} varies; check each answer against the lesson.'}
            </Translate>{' '}
            <Link to="/docs/skills/prompting-and-context#ask-in-your-own-language">
              <Translate id="languageNav.keep.howToAsk">How to ask in your own language</Translate>
            </Link>
          </p>
        </li>
      </ol>
    </section>
  );
}
