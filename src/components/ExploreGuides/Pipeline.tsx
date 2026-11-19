/**
 * "How it works": the pipeline strip of an area whose system one of the
 * Hub's own routes lays out as a line of stages (today RAG & retrieval),
 * the body of the guide's "How it works" section (whose h2 carries the old
 * strip's address, #how-it-fits). Projected by plugins/lib/explore-guides-
 * pipeline.js and rendered verbatim: each stage is a row of an ordered list —
 * its number, its name (an h3 linking the route's section), one line saying
 * what it is, and the groups of tools that fill it, each a link to its group
 * with that group's own count and a few tools, each with its cost label. A stage with no group is a
 * decision or a practice, and says so. The connector down the left is CSS
 * only, with no arrowheads: a line of stages is the order data moves, not a
 * list of requirements. The figure's tally of whose groups the stages hold
 * moved to "How we chose" with every other rule (2026-10-17).
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import EntryName from '@site/src/components/EntryName';
import {CostTag, GroupRowLink, areaLabel, countOf, type GroupRowData} from '@site/src/components/Explore';
import styles from './styles.module.css';

interface GroupPart extends GroupRowData {
  /** Each tool with its own cost label (groupRow's examples). */
  examples: Array<GroupRowData['examples'][number] & {cost?: string | null}>;
  kind: 'question' | 'track';
  /** The area the group is mainly about, when that is another. */
  home: string | null;
  /** No single area is its main subject. */
  shared?: boolean;
}

interface PagePart {
  kind: 'page';
  href: string;
  title: string;
}

export interface PipelineStage {
  position: number;
  token: string;
  name: string;
  href: string;
  note: string | null;
  state: 'parts' | 'page' | 'practice';
  parts: Array<GroupPart | PagePart>;
}

export interface PipelineData {
  key: string;
  title: string;
  doc: string;
  docTitle: string;
  docNoun: string;
  stages: PipelineStage[];
  unplaced: GroupRowData[];
  /** What the stages hold: groups in all, the area's own (of ownTotal), those
   * mainly about other areas (and which), and those shared by several. */
  tally: {groups: number; own: number; ownTotal: number; others: number; otherAreas: string[]; shared: number};
}

/** A stage filled by tools keeps the default (filled) marker; a page or a
 * practice gets a hollow one. */
const STATE_CLASS: Record<PipelineStage['state'], string> = {
  parts: '',
  page: styles.stagePage ?? '',
  practice: styles.stagePractice ?? '',
};

function Part({part}: {part: GroupPart | PagePart}): ReactNode {
  if (part.kind === 'page') {
    return (
      <li>
        Chosen on a page of its own:{' '}
        <Link to={part.href} className={styles.pageLink}>
          {part.title}
          <span aria-hidden="true"> →</span>
        </Link>
      </li>
    );
  }
  // The group's link with its heading's count, then its tools, each with the
  // cost label its own record carries (2026-10-17: "which RAG tools are
  // free?" had no answer on the strip that names them).
  return (
    <li>
      <GroupRowLink row={part} examples={false} />
      {part.examples.length > 0 ? (
        <span className={styles.stageTools}>
          {' · '}
          {part.examples.map((entry, index) => (
            // The comma right after the cost label, not before the next
            // name: before it, it stood apart from the label's pill
            // ("Docling Free , MarkItDown").
            <span key={entry.id} className={styles.stageTool}>
              <EntryName name={entry.name} id={entry.id} /> <CostTag cost={entry.cost} />
              {index < part.examples.length - 1 ? ', ' : null}
            </span>
          ))}
        </span>
      ) : null}
      {part.home ? <span className={styles.home}> · mostly {areaLabel(part.home)}</span> : null}
      {part.shared ? <span className={styles.home}> · shared by several areas</span> : null}
    </li>
  );
}

export default function Pipeline({pipeline, area}: {pipeline: PipelineData; area: string}): ReactNode {
  return (
    <div className={styles.pipeline}>
      <p className={styles.pipelineLead}>
        {pipeline.title}, in the order data moves through it, as our {pipeline.docNoun}{' '}
        <Link to={pipeline.doc}>{pipeline.docTitle}</Link> lays it out: {countOf(pipeline.stages.length, 'stage', 'stages')}.
        Where a stage has tools, each is named with its cost; some stages are a practice, not a product.
      </p>
      <ol className={styles.stages}>
        {pipeline.stages.map((stage) => (
          <li key={stage.position} className={`${styles.stage} ${STATE_CLASS[stage.state]}`.trim()}>
            <h3 className={styles.stageName}>
              <span className={styles.stageNumber}>{stage.position}</span>{' '}
              <Link to={stage.href} className={styles.stageLink}>
                {stage.name}
              </Link>
            </h3>
            <div className={styles.stageBody}>
              {stage.state === 'practice' ? (
                <p className={styles.stageNote}>
                  <span className={styles.practiceTag}>A practice, not a product</span> {stage.note}
                </p>
              ) : (
                <>
                  {stage.note ? <p className={styles.stageNote}>{stage.note}</p> : null}
                  <ul className={styles.stagePartList}>
                    {stage.parts.map((part) => (
                      <Part key={part.kind === 'page' ? part.href : part.id} part={part} />
                    ))}
                  </ul>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      {pipeline.unplaced.length > 0 ? (
        <p className={styles.subLead}>
          The rest of {areaLabel(area)}&rsquo;s tools, on no stage of this line, are under{' '}
          <a href="#parts">Tools to try</a>.
        </p>
      ) : null}
    </div>
  );
}
