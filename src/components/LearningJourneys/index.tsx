/**
 * Learning journeys (2026-10-26): the guided layer of /learning and the stage
 * overview of the full path.
 *
 * GitHub's timeline, used for what it means. The full path is drawn as one
 * rail of five stages, each with its two steps, the time each takes and what
 * it leaves you with (the step contracts in src/data/guidedPath.json). On
 * /learning the rail does not stop at Stage 5: it forks into the five
 * long-term directions, the way a branch leaves main — the guide's own
 * "after the core, choose one" (docs/handbook/grow/learning-paths.md). Under
 * it, TopicLadder draws each topic's three levels as rungs.
 *
 * Everything is in the server HTML and works without JavaScript: steps and
 * directions are links, the evidence lines are native <details>, and the
 * ladder's topic switch is a radio group that CSS alone reads (see
 * TopicLadder). Scripts only add this browser's check marks.
 */
import React, {type ReactNode, useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import guidedPathData from '@site/src/data/guidedPath.json';
import EntryName from '@site/src/components/EntryName';
import {MapPlate} from '@site/src/components/MapTile';
import {TOPIC_LABELS} from '@site/src/lib/landscapeFilter';
import {LEVEL_LABELS, type LearningItem, type LearningLadder} from '@site/src/lib/learningFilter';
import {TOPIC_ROUTES} from '@site/src/lib/topicRoutes';
import {areaGuidePath} from '@site/plugins/lib/explore-paths';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import {
  GUIDED_PATH_PROGRESS_KEY,
  emptyGuidedPathProgress,
  parseGuidedPathProgress,
  type GuidedPathProgressState,
} from '@site/src/data/guidedPathProgress';
import {DEFAULT_DIRECTION_ID, DIRECTIONS_DOC, LEARNING_DIRECTIONS} from './directions';
import styles from './styles.module.css';

const TITLES = guidedPathData.titles as Record<string, string>;
const CONTRACTS = guidedPathData.contracts as Record<
  string,
  {result: string; time: string; device: string; costAccount: string; passGate: string}
>;
const STAGES = guidedPathData.stages as ReadonlyArray<{
  id: string;
  title: string;
  shortTitle: string;
  optional?: boolean;
  items: string[];
}>;

/** Derived from the step contracts, never typed: true only while EVERY step
 * says so, so a step that starts to need a computer or a payment turns the
 * claim off by itself. */
const ALL_STEPS = STAGES.flatMap((stage) => stage.items);
export const PATH_FACTS = {
  coreSteps: STAGES.filter((stage) => !stage.optional).flatMap((stage) => stage.items).length,
  optionalSteps: STAGES.filter((stage) => stage.optional).flatMap((stage) => stage.items).length,
  stages: STAGES.length,
  free: ALL_STEPS.every((id) => /^free\b/i.test(CONTRACTS[id]?.costAccount ?? '')),
  phone: ALL_STEPS.every((id) => /phone/i.test(CONTRACTS[id]?.device ?? '')),
};

/** A step's listed time as minutes, from its contract ("30–40 minutes",
 * "10 minutes"); null when it is written any other way, so a stage whose
 * time cannot be added up shows none rather than a wrong sum. */
function stepMinutes(id: string): [number, number] | null {
  const match = /^(\d+)(?:\s*[–-]\s*(\d+))?\s*minutes$/.exec(CONTRACTS[id]?.time ?? '');
  return match ? [Number(match[1]), Number(match[2] ?? match[1])] : null;
}

function sumMinutes(ids: readonly string[]): [number, number] | null {
  let low = 0;
  let high = 0;
  for (const id of ids) {
    const minutes = stepMinutes(id);
    if (!minutes) return null;
    low += minutes[0];
    high += minutes[1];
  }
  return [low, high];
}

/** Each stage's listed time, added up from its steps' contracts. */
export const STAGE_MINUTES: ReadonlyArray<[number, number] | null> = STAGES.map((stage) =>
  sumMinutes(stage.items),
);

/** "40–50 min": kept in minutes even past an hour, the unit every step's
 * own time is written in, so a stage's sum reads against its steps. */
export function formatMinutes([low, high]: [number, number]): string {
  return low === high ? `${low} min` : `${low}–${high} min`;
}

/** The whole path's listed time in whole hours, rounded OUT ("about 5–7
 * hours"): the same figure the full path's page writes from the same ten
 * step times. Null if any step's time cannot be read. */
export const PATH_HOURS: [number, number] | null = (() => {
  const total = sumMinutes(ALL_STEPS);
  return total ? [Math.floor(total[0] / 60), Math.ceil(total[1] / 60)] : null;
})();

// Octicons (MIT): check-16 and git-branch-16, drawn at 16px.
function CheckGlyph(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"
      />
    </svg>
  );
}

function BranchGlyph(): ReactNode {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M9.5 3.25a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.128a2.251 2.251 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.5 0v1.836A2.493 2.493 0 0 1 6 7h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25Zm-6 0a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Zm8.25-.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM4.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// The full path as a timeline.

export interface PathTimelineProps {
  /** 'view' shows this browser's marks; 'mark' lets the reader set them. */
  mode: 'view' | 'mark';
  complete: ReadonlySet<string>;
  ready: boolean;
  /** The step "Continue" points at; its stage is drawn as where you are. */
  currentDocId?: string;
  onMark?: (docId: string, done: boolean) => void;
  /** h3 where the stages are sections of the page (/learning); a plain line
   * where the page already has a heading for each stage (the full path). */
  stageHeading?: 'h3' | 'p';
  /** Draw the rail on past Stage 5, into the fork below it. */
  continues?: boolean;
  /** The words beside the current stage's node: "Start here" for a reader
   * with no marks, "You are here" once they have some. */
  hereLabel?: string;
}

export const PathTimeline = React.memo(function PathTimeline({
  mode,
  complete,
  ready,
  currentDocId,
  onMark,
  stageHeading = 'h3',
  continues = false,
  hereLabel,
}: PathTimelineProps): ReactNode {
  const StageName = stageHeading;
  return (
    <ol className={styles.timeline} data-continues={continues ? '' : undefined} data-mode={mode}>
      {STAGES.map((stage, stageIndex) => {
        const marked = stage.items.filter((id) => complete.has(id)).length;
        const done = ready && marked === stage.items.length;
        const here = Boolean(currentDocId && stage.items.includes(currentDocId)) && !done;
        const minutes = STAGE_MINUTES[stageIndex];
        return (
          <li
            key={stage.id}
            className={styles.stage}
            data-guided-stage={stage.id}
            data-optional={stage.optional ? '' : undefined}
            data-done={done ? '' : undefined}
            data-here={here ? '' : undefined}>
            <span className={styles.node} aria-hidden="true">
              {done ? <CheckGlyph /> : stageIndex + 1}
            </span>
            <div className={styles.stageHead}>
              <p className={styles.stageEyebrow}>
                {`Stage ${stageIndex + 1}`}
                {stage.optional ? <span className={styles.optionalTag}>Optional</span> : null}
                {here && hereLabel ? <span className={styles.hereTag}>{hereLabel}</span> : null}
              </p>
              <StageName className={styles.stageTitle}>
                <span className={styles.srOnly}>{`Stage ${stageIndex + 1}: `}</span>
                {stage.shortTitle}
              </StageName>
              {/* The stage's scale: its steps' listed times added up, and on
                  the path's own page how many of them this browser marked. */}
              <p className={styles.stageMeta}>
                {minutes ? (
                  <span>
                    <span className={styles.srOnly}>About </span>
                    {formatMinutes(minutes)}
                  </span>
                ) : null}
                {mode === 'mark' ? (
                  <span className={styles.stageCount}>{`${marked}/${stage.items.length} marked`}</span>
                ) : null}
              </p>
            </div>
            <ol className={styles.steps}>
              {stage.items.map((docId) => {
                const contract = CONTRACTS[docId];
                const title = TITLES[docId];
                const isDone = ready && complete.has(docId);
                return (
                  <li key={docId} className={styles.step} data-done={isDone ? '' : undefined}>
                    {mode === 'mark' ? (
                      // The label wraps the control alone and takes its tap
                      // size from CSS; the input's aria-label is its name.
                      <label className={styles.check}>
                        <input
                          id={`guided-overview-${docId.replaceAll('/', '-')}`}
                          type="checkbox"
                          disabled={!ready}
                          checked={complete.has(docId)}
                          onChange={(event) => onMark?.(docId, event.target.checked)}
                          aria-label={`${title}. Done when: ${contract.passGate}`}
                        />
                      </label>
                    ) : (
                      <span className={styles.dot} aria-hidden="true">
                        {isDone ? <CheckGlyph /> : null}
                      </span>
                    )}
                    <div className={styles.stepBody}>
                      <Link to={`/docs/${docId}`} className={styles.stepLink} data-guided-activity={docId}>
                        {title}
                      </Link>
                      {mode === 'view' && isDone ? <span className={styles.srOnly}> (marked done)</span> : null}
                      <span className={styles.stepTime}>{contract.time}</span>
                      <p className={styles.stepResult}>{contract.result}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
});

// ---------------------------------------------------------------------------
// About this path: the timeline's sidebar.

const CORE_STEP_COUNT = PATH_FACTS.coreSteps;

/**
 * The repository-sidebar pattern ("About"), for the path: its scale (the
 * listed time, added up from the ten step contracts), its promises (only
 * while every step keeps them, PATH_FACTS), the one action, and — once this
 * browser has marks — how far along it is. Sticky beside the timeline on a
 * wide screen; on a phone it comes first, so the action is on the first
 * screen.
 */
export function PathAbout({
  nextDocId,
  nextTitle,
  started,
  coreDone,
  ready,
  pathHref,
}: {
  nextDocId?: string;
  nextTitle?: string;
  started: boolean;
  coreDone: number;
  ready: boolean;
  pathHref: string;
}): ReactNode {
  return (
    <aside className={styles.about} aria-labelledby="path-about-title">
      <h3 id="path-about-title" className={styles.aboutTitle}>
        About this path
      </h3>
      <dl className={styles.facts}>
        {PATH_HOURS ? (
          <div className={styles.fact}>
            <dt>Time</dt>
            <dd>{`About ${PATH_HOURS[0]}–${PATH_HOURS[1]} hours of listed activity`}</dd>
          </div>
        ) : null}
        <div className={styles.fact}>
          <dt>Steps</dt>
          <dd>{`${PATH_FACTS.coreSteps} core and ${PATH_FACTS.optionalSteps} optional, in ${PATH_FACTS.stages} stages`}</dd>
        </div>
        {PATH_FACTS.free ? (
          <div className={styles.fact}>
            <dt>Cost</dt>
            <dd>Free, every step</dd>
          </div>
        ) : null}
        {PATH_FACTS.phone ? (
          <div className={styles.fact}>
            <dt>Device</dt>
            <dd>Every step works on a phone</dd>
          </div>
        ) : null}
      </dl>
      {ready && started ? (
        <div className={styles.aboutProgress}>
          <p>{`${coreDone} of ${CORE_STEP_COUNT} steps marked done in this browser`}</p>
          <progress max={CORE_STEP_COUNT} value={coreDone} aria-hidden="true" />
        </div>
      ) : null}
      {nextDocId && nextTitle ? (
        <Link className={styles.aboutStart} to={`/docs/${nextDocId}`}>
          {started ? 'Continue' : 'Start'}: {nextTitle}
          <span aria-hidden="true"> →</span>
        </Link>
      ) : null}
      <Link className={styles.aboutMore} to={pathHref}>
        How the path works
      </Link>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// After the core: the five directions, as branches off the rail.

/** Folds the directions on a phone before the first paint (the list is
 * open in the server HTML, so a reader without JavaScript has all five). */
const FORK_FOLD_QUERY = '(max-width: 699.98px)';
const FORK_FOLD_SCRIPT =
  `(function(){try{if(matchMedia('${FORK_FOLD_QUERY}').matches){` +
  `var d=document.getElementById('directions-list');if(d)d.removeAttribute('open')}}catch(e){}})();`;

/**
 * The five directions as branches off the rail, laid out the way the guide's
 * own table is: what you want to get better at, the direction, the first next
 * action — plus its "Evidence of progress", shown, not behind five identical
 * disclosures. Wide screens read them as rows of one list (GitHub's branch
 * list: a hairline from the rail into each); a phone gets the same rows,
 * folded into one native <details> so the catalogue is not five screens down.
 */
export const DirectionFork = React.memo(function DirectionFork({headingId}: {headingId: string}): ReactNode {
  const fallback = LEARNING_DIRECTIONS.find((direction) => direction.id === DEFAULT_DIRECTION_ID);
  const details = useRef<HTMLDetailsElement>(null);
  // After a client-side navigation the inline script never runs (React
  // inserts it as text), so the fold is applied here as well; idempotent.
  useEffect(() => {
    try {
      if (details.current && window.matchMedia(FORK_FOLD_QUERY).matches) details.current.open = false;
    } catch {
      // No matchMedia: stay open.
    }
  }, []);
  return (
    <div className={styles.fork}>
      <div className={styles.forkHead}>
        <span className={styles.forkNode} aria-hidden="true">
          <BranchGlyph />
        </span>
        <div>
          <h3 id={headingId} className={styles.forkTitle}>
            Then choose one direction
          </h3>
          <p className={styles.forkLead}>
            They take months, not days, and none guarantees a job. If two directions pull you,
            choose one for the next six weeks.
          </p>
        </div>
      </div>
      <details
        ref={details}
        id="directions-list"
        className={styles.forkDetails}
        open
        // The inline script below may close it before React hydrates.
        suppressHydrationWarning>
        <summary className={styles.forkSummary}>
          <span className={styles.forkSummaryShow}>Show the {LEARNING_DIRECTIONS.length} directions</span>
          <span className={styles.forkSummaryHide}>Hide the directions</span>
        </summary>
        <ol className={styles.branches} aria-labelledby={headingId}>
          {LEARNING_DIRECTIONS.map((direction) => (
            <li key={direction.id} className={styles.branch} data-direction={direction.id}>
              <div className={styles.branchWho}>
                <Link to={`${DIRECTIONS_DOC}#${direction.id}`} className={styles.branchName}>
                  {direction.name}
                </Link>
                <p className={styles.branchWant}>{direction.capability}</p>
              </div>
              <div className={styles.branchCell}>
                <span className={styles.branchLabel}>First next action</span>
                <p className={styles.branchFirst}>{direction.firstAction}</p>
              </div>
              <div className={styles.branchCell}>
                <span className={styles.branchLabel}>Evidence of progress</span>
                <p className={styles.branchEvidence}>
                  {direction.evidence.charAt(0).toUpperCase() + direction.evidence.slice(1)}
                </p>
              </div>
            </li>
          ))}
        </ol>
        {fallback ? (
          <p className={styles.forkFoot}>
            None pulls you yet? Choose{' '}
            <Link to={`${DIRECTIONS_DOC}#${fallback.id}`}>{fallback.name}</Link>: it continues the
            project you already have.
          </p>
        ) : null}
      </details>
      <script dangerouslySetInnerHTML={{__html: FORK_FOLD_SCRIPT}} />
    </div>
  );
});

// ---------------------------------------------------------------------------
// What to learn next: each topic's three levels.

function RungEntry({
  item,
  kind,
  onOpenEntry,
}: {
  item: LearningItem;
  kind: string;
  onOpenEntry?: (id: string, event: React.MouseEvent) => void;
}): ReactNode {
  const reason = item.recommendedFor ?? item.landmark;
  return (
    <li className={styles.entry} data-pick={item.landmark ? '' : undefined}>
      {/* The catalogue's own marker — a logo on its light plate, or its
          shelf's icon — so every name on a rung carries one. */}
      <span className={styles.entryPlate}>
        <MapPlate logo={item.logo} name={item.name} glyph={glyphForShelf(item.shelf)} />
      </span>
      <span className={styles.entryText}>
        <a
          href={`#learn-${item.id}`}
          className={styles.entryName}
          onClick={onOpenEntry ? (event) => onOpenEntry(item.id, event) : undefined}>
          <EntryName name={item.name} id={item.id} />
        </a>
        <span className={styles.entryKind}>
          {item.landmark ? 'Featured' : 'Suggested starting point'} · {kind}
        </span>
        {item.landmark && reason ? <span className={styles.entryReason}>{reason}</span> : null}
      </span>
    </li>
  );
}

export interface TopicLadderProps {
  ladders: readonly LearningLadder[];
  zones: ReadonlyArray<{key: string; label: string; topics: string[]}>;
  shelfLabels: Record<string, string>;
  defaultTopic: string;
  /** The rung's own address, for a reader without JavaScript or a new tab. */
  rungHref: (topic: string, level: string) => string;
  /** With JavaScript: open the catalogue below on that topic and level. */
  onOpenRung?: (topic: string, level: string, event: React.MouseEvent) => void;
  onOpenEntry?: (id: string, event: React.MouseEvent) => void;
  headingId: string;
}

const n = (value: number): string => value.toLocaleString('en-US');

/**
 * The topic switch is a radio group, and CSS alone shows the panel for the
 * checked one (:has(), with one generated rule per topic). So it works the
 * same with scripting off, arrow keys move between topics natively, and the
 * server HTML is already the drawn state: no panel appears or vanishes when
 * the page hydrates. A browser without :has() shows every panel, in order —
 * longer, never empty.
 */
export const TopicLadder = React.memo(function TopicLadder({
  ladders,
  zones,
  shelfLabels,
  defaultTopic,
  rungHref,
  onOpenRung,
  onOpenEntry,
  headingId,
}: TopicLadderProps): ReactNode {
  const byTopic = new Map(ladders.map((ladder) => [ladder.topic, ladder]));
  // Wide screens choose with the radio list, phones with a native select (one
  // line instead of eighteen): each width reads only its own control, and the
  // other is display:none, out of the accessibility tree.
  const radioRules = ladders
    .map(
      (ladder) =>
        `[data-ladder]:has(#ladder-pick-${ladder.topic}:checked) #ladder-${ladder.topic}{display:block}`,
    )
    .join('');
  const selectRules = ladders
    .map(
      (ladder) =>
        `[data-ladder]:has(#ladder-select option[value="${ladder.topic}"]:checked) #ladder-${ladder.topic}{display:block}`,
    )
    .join('');
  const css =
    `@media (min-width:700px){[data-ladder]:has(input[name="ladder-topic"]:checked) [data-ladder-panel]{display:none}${radioRules}}` +
    `@media (max-width:699.98px){[data-ladder]:has(#ladder-select option:checked) [data-ladder-panel]{display:none}${selectRules}}`;
  return (
    <div className={styles.ladder} data-ladder="">
      {/* Set as raw HTML, never as a text child: the build's HTML minifier
          rewrites inline CSS (`(width>=700px)`, merged selectors), so a text
          child no longer matches what the client renders and React throws
          #418 while hydrating (built-site hydration check, 2026-10-26).
          React does not compare dangerouslySetInnerHTML on hydration. */}
      <style dangerouslySetInnerHTML={{__html: css}} />
      <div className={styles.topicSelect}>
        <label htmlFor="ladder-select">Topic</label>
        <select id="ladder-select" defaultValue={defaultTopic}>
          {zones.map((zone) => {
            const topics = zone.topics.filter((topic) => byTopic.has(topic));
            return topics.length > 0 ? (
              <optgroup key={zone.key} label={zone.label}>
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {`${TOPIC_LABELS[topic] ?? topic} (${n(byTopic.get(topic)!.count)})`}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
      </div>
      <fieldset className={styles.topics}>
        <legend className={styles.srOnly}>Topic</legend>
        {zones.map((zone) => {
          const topics = zone.topics.filter((topic) => byTopic.has(topic));
          if (topics.length === 0) return null;
          return (
            <div key={zone.key} className={styles.zone}>
              <p className={styles.zoneLabel} aria-hidden="true">
                {zone.label}
              </p>
              {topics.map((topic) => (
                <label key={topic} className={styles.topic} htmlFor={`ladder-pick-${topic}`}>
                  <input
                    type="radio"
                    name="ladder-topic"
                    id={`ladder-pick-${topic}`}
                    value={topic}
                    defaultChecked={topic === defaultTopic}
                    className={styles.topicInput}
                  />
                  <span className={styles.topicName}>
                    <span className={styles.topicLabel}>{TOPIC_LABELS[topic] ?? topic}</span>
                    {/* What the topic holds, so a choice carries information. */}
                    <span className={styles.topicCount}>
                      {n(byTopic.get(topic)!.count)}
                      <span className={styles.srOnly}> entries</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          );
        })}
      </fieldset>
      <div className={styles.panels}>
        {ladders.map((ladder) => {
          const route = TOPIC_ROUTES[ladder.topic];
          const label = TOPIC_LABELS[ladder.topic] ?? ladder.topic;
          return (
            <section
              key={ladder.topic}
              id={`ladder-${ladder.topic}`}
              className={styles.panel}
              data-ladder-panel=""
              aria-labelledby={`ladder-title-${ladder.topic}`}>
              <div className={styles.panelHead}>
                <h3 id={`ladder-title-${ladder.topic}`} className={styles.panelTitle}>
                  {label}
                </h3>
                <p className={styles.panelLinks}>
                  {route ? (
                    <>
                      <span className={styles.panelLinkLabel}>Our guide:</span>{' '}
                      <Link to={route.to}>{route.label}</Link>
                      <span aria-hidden="true" className={styles.sep}>
                        {' · '}
                      </span>
                    </>
                  ) : null}
                  <Link to={areaGuidePath(ladder.topic)}>
                    See the whole area<span className={styles.srOnly}>: {label}</span>
                    <span aria-hidden="true"> →</span>
                  </Link>
                </p>
              </div>
              <ol className={styles.rungs}>
                {ladder.rungs.map((rung, rungIndex) => (
                  <li key={rung.level} className={styles.rung} data-empty={rung.count === 0 ? '' : undefined}>
                    {/* The path's own node, numbered: levels continue stages. */}
                    <span className={styles.rungNode} aria-hidden="true">
                      {rungIndex + 1}
                    </span>
                    <p className={styles.rungHead}>
                      <span className={styles.rungLevel}>{LEVEL_LABELS[rung.level] ?? rung.level}</span>
                      {rung.count > 0 ? (
                        <a
                          className={styles.rungCount}
                          href={rungHref(ladder.topic, rung.level)}
                          onClick={
                            onOpenRung ? (event) => onOpenRung(ladder.topic, rung.level, event) : undefined
                          }>
                          {`All ${n(rung.count)}`}
                          <span className={styles.srOnly}>
                            {` ${(LEVEL_LABELS[rung.level] ?? rung.level).toLowerCase()} entries on ${label}`}
                          </span>
                          <span aria-hidden="true"> →</span>
                        </a>
                      ) : null}
                    </p>
                    {rung.named.length > 0 ? (
                      <>
                        <ul className={styles.entries}>
                          {rung.named.map((item) => (
                            <RungEntry
                              key={item.id}
                              item={item}
                              kind={shelfLabels[item.shelf] ?? item.shelf}
                              onOpenEntry={onOpenEntry}
                            />
                          ))}
                        </ul>
                        {/* The cut, said: how many marked entries the few
                            above were chosen from (nothing to say when none
                            was left out). */}
                        {rung.marked > rung.named.length ? (
                          <p className={styles.rungMarked}>
                            {`${rung.named.length} of ${n(rung.marked)} featured entries and starting points here`}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className={styles.rungNone}>
                        {rung.count === 0
                          ? 'Nothing at this level yet.'
                          : 'Nothing featured or suggested as a starting point at this level yet — open the list.'}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
});

// ---------------------------------------------------------------------------
// The path in one line, for pages that point at it (/docs/learn).

/** The five stages as a strip of nodes on one rail, each linking to the
 * stage's first step. Horizontal where the column has room for it, a short
 * vertical list where it does not. */
export function PathStrip({label}: {label: string}): ReactNode {
  return (
    <nav className={styles.stripWrap} aria-label={label}>
      <ol className={styles.strip}>
        {STAGES.map((stage, stageIndex) => (
          <li key={stage.id} className={styles.stripStage} data-optional={stage.optional ? '' : undefined}>
            <span className={styles.stripNode} aria-hidden="true">
              {stageIndex + 1}
            </span>
            <Link to={`/docs/${stage.items[0]}`} className={styles.stripLink}>
              <span className={styles.srOnly}>{`Stage ${stageIndex + 1}: `}</span>
              {stage.shortTitle}
            </Link>
            {stage.optional ? <span className={styles.stripOptional}>optional</span> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * This browser's marks on the full path, READ ONLY. The path's own pages set
 * them (useGuidedPathState, which also writes the key on every visit); a page
 * that only shows them must not create the key for a reader who never opened
 * the path. Empty on the server and in the first client render.
 */
export function useGuidedPathMarks(): {state: GuidedPathProgressState; ready: boolean} {
  const [state, setState] = useState<GuidedPathProgressState>(emptyGuidedPathProgress);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setState(parseGuidedPathProgress(window.localStorage.getItem(GUIDED_PATH_PROGRESS_KEY)));
    } catch {
      // Storage blocked: the path still shows, with nothing marked.
    }
    setReady(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === GUIDED_PATH_PROGRESS_KEY) setState(parseGuidedPathProgress(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  return {state, ready};
}
