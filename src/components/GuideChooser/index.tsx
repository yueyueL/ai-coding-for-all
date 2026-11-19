import {Children, isValidElement, type ReactElement, type ReactNode} from 'react';
import styles from './styles.module.css';

type ElementWithChildren = ReactElement<{children?: ReactNode}>;
const elements = (children: ReactNode): ElementWithChildren[] =>
  Children.toArray(children).filter(isValidElement) as ElementWithChildren[];

export function GuideComparison({children, label}: {children: ReactNode; label: string}): ReactNode {
  return <details className={styles.comparison}>
    <summary>{label}</summary>
    {children}
  </details>;
}

/** A short route list projected from the authored comparison table below it.
 * The Markdown remains the only source of jobs, destinations and access facts.
 * No second shortlist or browser-only catalogue is needed. */
export default function GuideChooser({children}: {children: ReactNode}): ReactNode {
  const table = elements(children).find((child) =>
    elements(child.props.children).some((section) => section.type === 'tbody'),
  );
  const body = table && elements(table.props.children).find((section) => section.type === 'tbody');
  const rows = body ? elements(body.props.children).filter((row) => row.type === 'tr') : [];
  if (!rows.length) return children;
  return <div className={styles.chooser} data-guide-chooser>
    <ul className={styles.choices}>
      {rows.map((row, index) => {
        const cells = elements(row.props.children);
        return <li key={index}>
          <span className={styles.job}>{cells[0]?.props.children}</span>
          <div className={styles.destination}>{cells[1]?.props.children}</div>
        </li>;
      })}
    </ul>
    <GuideComparison label="Compare setup and cost for every route">{children}</GuideComparison>
  </div>;
}
