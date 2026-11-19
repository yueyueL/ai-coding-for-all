import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import Heading from '@theme/Heading';
import guidedPathData from '@site/src/data/guidedPath.json';
import {
  GUIDED_PATH_CORE_DOC_IDS,
  GUIDED_PATH_OPTIONAL_DOC_IDS,
  nextGuidedPathDocId,
} from '@site/src/data/guidedPathProgress';
import {useGuidedPathState} from '@site/src/components/GuidedPathProgress/useGuidedPathState';
import {PATH_FACTS, PATH_HOURS, PathTimeline} from '@site/src/components/LearningJourneys';
import Glyph from '@site/src/components/ToolPage/icons';
import CostLabel from '@site/src/components/CostLabel';
import styles from './styles.module.css';

/** A phone, in the stroke style of the tool pages' glyphs
 * (ToolPage/icons.tsx): its "device" is a monitor, which beside "works on a
 * phone" said the opposite. */
function PhoneGlyph(): ReactNode {
  return (
    <svg className={styles.glyph} viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="4.25" y="1.75" width="7.5" height="12.5" rx="1.5" />
      <path d="M7.25 11.75h1.5" />
    </svg>
  );
}

/**
 * The full path's overview: the journey the Learning map promises (round 2,
 * 2026-10-27; SITE-REVIEW.md item 7).
 *
 * /learning draws this path as a five-stage timeline — each step with its
 * time and what it leaves you with — beside "About this path" and one Start
 * button. A reader who followed that button's "How the path works" arrived
 * here at a grey panel of checkboxes in a two-column grid, a progress bar at
 * zero and a count ("0 of 8 steps marked done"): the same path, drawn as a
 * form. It is now the same drawing (PathTimeline, one source), with the
 * path's scale and its one action as a line above it — a band, not a
 * sidebar, because the docs column is half the width of /learning's and the
 * timeline needs it.
 *
 * Marks: a step is ticked at the end of its own page, where its check is
 * (GuidedPathProgress); here the timeline shows them, as /learning does —
 * a check in the node of a step and of a finished stage, "You are here" on
 * the stage of the next step. Nothing is ticked from a list of titles.
 *
 * The server renders the start (it cannot see this browser's marks); the
 * marks and "Continue" arrive after hydration.
 */
export default function GuidedPathOverview(): ReactNode {
  const titles = guidedPathData.titles as Record<string, string>;
  const {state, ready, saved, clear} = useGuidedPathState();
  const complete = new Set(state.completedDocIds);
  const coreCompleted = GUIDED_PATH_CORE_DOC_IDS.filter((id) => complete.has(id)).length;
  const optionalCompleted = GUIDED_PATH_OPTIONAL_DOC_IDS.filter((id) => complete.has(id)).length;
  const resumeDocId = nextGuidedPathDocId(state);
  // "Resume next activity" greeted a first visit with 0 of 8 done (reader
  // walk, 2026-10-16): nothing had been started. Nothing marked and nothing
  // visited is a start; anything else picks up where the reader left off.
  const started = state.completedDocIds.length > 0 || state.resumeDocId !== undefined;

  return (
    <section className={styles.overview} aria-labelledby="guided-overview-title" data-guided-path-overview>
      <Heading as="h2" id="guided-overview-title" className={styles.title}>
        <Translate id="guidedPath.overview.title.v2">The five stages at a glance</Translate>
      </Heading>
      <div className={styles.band}>
        <ul className={styles.facts}>
          {PATH_HOURS ? (
            <li>
              <Glyph name="clock" className={styles.glyph} />
              {`About ${PATH_HOURS[0]}–${PATH_HOURS[1]} hours of listed activity`}
            </li>
          ) : null}
          <li>
            <Glyph name="list" className={styles.glyph} />
            {`${PATH_FACTS.coreSteps} core and ${PATH_FACTS.optionalSteps} optional steps`}
          </li>
          {PATH_FACTS.free ? (
            <li data-path-cost="">
              {/* The site's one cost mark (convention 5, CostLabel): the
                  word after a green dot, not a tag glyph (critique fix 10). */}
              <CostLabel cost="free">Free, every step</CostLabel>
            </li>
          ) : null}
          {PATH_FACTS.phone ? (
            <li>
              <PhoneGlyph />
              Every step works on a phone
            </li>
          ) : null}
        </ul>
        {resumeDocId && (
          <Link className={`button button--primary ${styles.resume}`} to={`/docs/${resumeDocId}`}>
            {started ? (
              <Translate id="guidedPath.overview.continue" values={{title: titles[resumeDocId]}}>
                {'Continue: {title}'}
              </Translate>
            ) : (
              <Translate id="guidedPath.overview.start" values={{title: titles[resumeDocId]}}>
                {'Start: {title}'}
              </Translate>
            )}
            <span aria-hidden="true"> →</span>
          </Link>
        )}
      </div>
      {/* Only once this browser holds a mark: a count of zero is not news. */}
      {ready && started ? (
        <p className={styles.count} aria-live="polite">
          <Translate
            id="guidedPath.overview.count.v2"
            values={{done: coreCompleted, total: GUIDED_PATH_CORE_DOC_IDS.length}}>
            {'{done} of {total} steps marked done'}
          </Translate>
          {' · '}
          <Translate
            id="guidedPath.overview.optionalCount.v2"
            values={{done: optionalCompleted, total: GUIDED_PATH_OPTIONAL_DOC_IDS.length}}>
            {'{done} of {total} optional'}
          </Translate>
        </p>
      ) : null}
      <div className={styles.rail}>
        <PathTimeline
          mode="view"
          complete={complete}
          ready={ready}
          currentDocId={resumeDocId}
          hereLabel={started ? 'You are here' : 'Start here'}
          stageHeading="p"
        />
      </div>
      <div className={styles.storageNote}>
        <p>
          {ready && saved === false ? (
            <Translate id="guidedPath.overview.notSaved">
              Progress is not being saved in this browser. The links and path still work.
            </Translate>
          ) : (
            <Translate id="guidedPath.overview.localOnly.v2">
              Tick a step at the end of its page, once its check passes. Marks stay only in this browser: they are
              not an account, credential, or proof of completion.
            </Translate>
          )}
        </p>
        {ready && state.completedDocIds.length > 0 && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              if (
                window.confirm(
                  translate({
                    id: 'guidedPath.overview.clearConfirm',
                    message: 'Clear all saved guided-path marks in this browser?',
                  }),
                )
              ) {
                clear();
              }
            }}>
            <Translate id="guidedPath.overview.clear">Clear saved progress</Translate>
          </button>
        )}
        <noscript>
          <Translate id="guidedPath.overview.noScript.v2">
            Without JavaScript the whole path and every step still work; check marks are turned off and are not saved.
          </Translate>
        </noscript>
      </div>
    </section>
  );
}
