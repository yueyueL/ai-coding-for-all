import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {
  findGuidedPathPosition,
  guidedPathPassGate,
} from '@site/src/data/guidedPath';
import styles from './styles.module.css';
import {useGuidedPathState} from './useGuidedPathState';

interface GuidedPathProgressProps {
  docId: string;
}

function CompletionControl({docId}: {docId: string}): ReactNode {
  const {state, ready, saved, mark} = useGuidedPathState(docId);
  const checked = state.completedDocIds.includes(docId);
  const passGate = guidedPathPassGate(docId);
  const descriptionId = `guided-completion-${docId.replaceAll('/', '-')}`;
  return (
    <div className={styles.completion}>
      <label>
        <input
          type="checkbox"
          disabled={!ready}
          checked={checked}
          onChange={(event) => mark(docId, event.target.checked)}
          aria-describedby={descriptionId}
        />
        {/* The newcomer's first screen of the path (reader walk, 2026-10-16):
            it read "I have the artifact and passed this activity's check"
            before a word of the step. Same rule, plain words: tick it when
            the step's check passes, not when the page has been read. */}
        <Translate id="guidedPath.markComplete.v2">
          I’ve done this step and passed its check
        </Translate>
      </label>
      {passGate && (
        <span id={descriptionId}>
          <Translate id="guidedPath.markCheck" values={{check: passGate}}>
            {'The check: {check}'}
          </Translate>
        </span>
      )}
      {ready && saved === false && (
        <small>
          <Translate id="guidedPath.markNotSaved">Not saved in this browser.</Translate>
        </small>
      )}
      <noscript>
        <small>
          <Translate id="guidedPath.markNeedsScript.v2">
            Without JavaScript this box can’t be ticked, but the step and its check still work.
          </Translate>
        </small>
      </noscript>
    </div>
  );
}

/**
 * A guided-path step's place on the path (round 2, 2026-10-27; SITE-REVIEW.md
 * item 7). A reader who reached "Verify everything" from a skill met the
 * path's machinery before the lesson: "OPTIONAL BRANCH · STAGE 3 OF 5 · STEP 1
 * OF 2", Previous, View this stage, Next and a checkbox, in a box. Now:
 *
 *   start  one quiet line above the lesson — where this step sits, the
 *          stage's name, and a link to that stage on the path;
 *   end    after the lesson, where its check is: "I've done this step and
 *          passed its check", with the check itself.
 *
 * Previous and Next stay where a docs reader looks for them, in the pager
 * (DocItem/Paginator renders the guided route there, browser and computer
 * lanes and the optional branch included).
 */
export default function GuidedPathProgress({
  docId,
  placement = 'start',
}: GuidedPathProgressProps & {placement?: 'start' | 'end'}): ReactNode {
  const position = findGuidedPathPosition(docId);
  if (!position) {
    return null;
  }
  if (placement === 'end') {
    return (
      <aside
        className={`${styles.end} guided-path-progress`}
        aria-label={translate({id: 'guidedPath.endLabel', message: 'Your progress on the guided path'})}
        data-guided-progress="end">
        <CompletionControl docId={docId} />
      </aside>
    );
  }

  const stageUrl = `/docs/start-here/paths/the-full-path#stage-${position.stageNumber}`;
  const values = {
    stage: position.stageNumber,
    stages: position.stageCount,
    step: position.stepNumber,
    steps: position.stepCount,
  };
  const progressLabel = translate(
    {
      id: position.isOptionalStage
        ? 'guidedPath.optionalAriaLabel'
        : 'guidedPath.ariaLabel',
      message: position.isOptionalStage
        ? 'Optional branch, guided path stage {stage} of {stages}, step {step} of {steps}'
        : 'Guided path, stage {stage} of {stages}, step {step} of {steps}',
    },
    values,
  );

  return (
    <aside
      className={`${styles.line} guided-path-progress`}
      aria-label={progressLabel}
      data-guided-progress="start">
      <p>
        <span>
          {position.isOptionalStage ? (
            <Translate id="guidedPath.optionalPosition" values={values}>
              {'Optional branch · Stage {stage} of {stages} · Step {step} of {steps}'}
            </Translate>
          ) : (
            <Translate id="guidedPath.position" values={values}>
              {'Guided path · Stage {stage} of {stages} · Step {step} of {steps}'}
            </Translate>
          )}
        </span>
        <span aria-hidden="true"> · </span>
        <span className={styles.stageTitle}>
          <Translate
            id={`guidedPath.stage.${position.stage.id}`}
            description="Title of a stage in the guided AI-coding path">
            {position.stage.shortTitle}
          </Translate>
        </span>
        <span aria-hidden="true"> · </span>
        <Link to={stageUrl}>
          <Translate id="guidedPath.viewStage">View this stage</Translate>
        </Link>
      </p>
    </aside>
  );
}
