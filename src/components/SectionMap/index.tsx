import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

/**
 * A section's map, as HTML (round 2, 2026-10-27; SITE-REVIEW.md items 9, 10).
 *
 * The Tutorials and Skills indexes opened with a Mermaid flowchart whose
 * boxes carried emoji (🌱 🔤 🛟 — the only emoji iconography on the site),
 * could not be tapped, and was cut off at the right edge on a phone and, on
 * Skills, at 1440 too ("fo…", "Collaborati…"). Under it a table repeated the
 * same names, with a column a reader did not need ("Status: Live" ×16, or
 * "10 model-boundary + 8 grounding tests pass").
 *
 * This draws the same relations as one list a reader can use: the main route
 * as a numbered rail (the guided path's timeline, in the Explore map's
 * hairline style), and what branches off a step beside it — with the words
 * the diagram put on its arrows ("give it memory", "for people") — every
 * name a link, each with its one line. A laptop sets the branches to the
 * right of their step; a phone sets them under it, indented, in reading
 * order. Nothing scrolls sideways, and it is all server HTML.
 *
 * Every word comes from the page that uses it (the diagram's labels and the
 * table's lines); nothing here is computed or ranked.
 */

export interface MapNode {
  title: string;
  href: string;
  /** One line: what you get, or the skill in a sentence. */
  line: ReactNode;
  /** A quiet fact under the line (a track's lessons). */
  note?: ReactNode;
}

export interface MapBranch {
  /** The words on the diagram's arrow: "give it memory". */
  edge?: string;
  node: MapNode;
  /** Where this branch leads on to, as a sentence ending ("Then: …"). */
  then?: {edge?: string; node: MapNode};
  /** A line about a second way in ("Also after Data & APIs"). */
  aside?: ReactNode;
}

export interface MapStep {
  node: MapNode;
  branches?: MapBranch[];
}

function NodeText({node, as = 'p'}: {node: MapNode; as?: 'p' | 'h3'}): ReactNode {
  const Title = as;
  return (
    <>
      <Title className={styles.title}>
        <Link to={node.href} className={styles.link}>
          {node.title}
        </Link>
      </Title>
      <p className={styles.line}>{node.line}</p>
      {node.note ? <p className={styles.note}>{node.note}</p> : null}
    </>
  );
}

function BranchGlyph(): ReactNode {
  // Octicons git-branch-16 (MIT), as the Learning map's directions use it.
  return (
    <svg className={styles.glyph} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M9.5 3.25a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.128a2.251 2.251 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.5 0v1.836A2.493 2.493 0 0 1 6 7h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25Zm-6 0a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Zm8.25-.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM4.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"
      />
    </svg>
  );
}

export default function SectionMap({
  label,
  steps,
  alongside,
  headingLevel = 'p',
}: {
  /** The map's name, for a screen reader (the diagram's accTitle). */
  label: string;
  steps: MapStep[];
  /** Things that apply at every step, set apart under the rail. */
  alongside?: {title: string; line?: ReactNode; nodes: (MapNode & {then?: {edge?: string; node: MapNode}})[]};
  headingLevel?: 'p' | 'h3';
}): ReactNode {
  return (
    <div className={styles.map} role="group" aria-label={label} data-section-map="">
      <ol className={styles.rail}>
        {steps.map((step, index) => (
          <li key={step.node.href} className={styles.step}>
            <span className={styles.node} aria-hidden="true">
              {index + 1}
            </span>
            <div className={styles.main}>
              <NodeText node={step.node} as={headingLevel} />
            </div>
            {step.branches?.length ? (
              <ul className={styles.branches}>
                {step.branches.map((branch) => (
                  <li key={branch.node.href} className={styles.branch}>
                    {branch.edge ? (
                      <p className={styles.edge}>
                        <BranchGlyph />
                        {branch.edge}
                      </p>
                    ) : null}
                    <NodeText node={branch.node} />
                    {branch.then ? (
                      <div className={styles.then}>
                        <p className={styles.edge}>
                          <span aria-hidden="true">↳ </span>
                          {branch.then.edge ?? 'Then'}
                        </p>
                        <NodeText node={branch.then.node} />
                      </div>
                    ) : null}
                    {branch.aside ? <p className={styles.aside}>{branch.aside}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ol>
      {alongside ? (
        <div className={styles.alongside}>
          <p className={styles.alongsideTitle}>{alongside.title}</p>
          {alongside.line ? <p className={styles.alongsideLine}>{alongside.line}</p> : null}
          <ul className={styles.alongsideList}>
            {alongside.nodes.map((node) => (
              <li key={node.href} className={styles.alongsideItem}>
                <NodeText node={node} />
                {node.then ? (
                  <div className={styles.then}>
                    <p className={styles.edge}>
                      <span aria-hidden="true">↳ </span>
                      {node.then.edge ?? 'Then'}
                    </p>
                    <NodeText node={node.then.node} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
