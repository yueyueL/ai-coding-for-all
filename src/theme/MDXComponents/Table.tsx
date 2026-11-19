import {
  Children,
  cloneElement,
  createElement,
  isValidElement,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import {translate} from '@docusaurus/Translate';

function cleanHeadingText(heading: Element): string {
  return (heading.textContent ?? '').replace(/\u200b/g, '').trim();
}

function tableContext(wrapper: HTMLElement, table: HTMLTableElement): string {
  const explicitLabel = table.getAttribute('aria-label');
  if (explicitLabel) {
    return explicitLabel;
  }

  const caption = table.querySelector('caption')?.textContent?.trim();
  if (caption) {
    return caption;
  }

  const scope = wrapper.closest('article') ?? document;
  let precedingHeading = '';
  for (const heading of scope.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    if (
      heading.compareDocumentPosition(wrapper) &
      Node.DOCUMENT_POSITION_FOLLOWING
    ) {
      precedingHeading = cleanHeadingText(heading);
    }
  }

  return (
    precedingHeading ||
    document.querySelector('h1')?.textContent?.trim() ||
    document.title
  );
}

type AnyElement = ReactElement<{children?: ReactNode; [key: string]: unknown}>;

function elementsOf(node: ReactNode): AnyElement[] {
  return Children.toArray(node).filter(isValidElement) as AnyElement[];
}

/** The visible text of a React subtree, as the server will render it. */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) {
    return textOf((node as AnyElement).props.children);
  }
  return '';
}

/** The header row's labels, one per column. Empty when there is no <thead>. */
function headerLabels(children: ReactNode): string[] {
  const head = elementsOf(children).find((element) => element.type === 'thead');
  const row = head ? elementsOf(head.props.children).find((element) => element.type === 'tr') : undefined;
  if (!row) return [];
  return elementsOf(row.props.children).map((cell) =>
    textOf(cell.props.children).replace(/\s+/g, ' ').trim(),
  );
}

/** A column whose values are all this short stacks with each value BESIDE
 * its label ("Cost  Free"); any longer and the whole column goes under its
 * label and keeps the full width of the phone. Decided per column, not per
 * cell, so every row of one table reads the same way. */
const INLINE_VALUE_MAX = 32;
const INLINE_LABEL_MAX = 20;

/** For each column, whether it stacks inline (see INLINE_VALUE_MAX). */
function inlineColumns(children: ReactNode, labels: string[]): boolean[] {
  const longest = labels.map(() => 0);
  for (const section of elementsOf(children)) {
    if (section.type !== 'tbody') continue;
    for (const row of elementsOf(section.props.children)) {
      elementsOf(row.props.children).forEach((cell, column) => {
        const length = textOf(cell.props.children).trim().length;
        longest[column] = Math.max(longest[column] ?? 0, length);
      });
    }
  }
  return labels.map(
    (label, column) =>
      column > 0 && label.length <= INLINE_LABEL_MAX && (longest[column] ?? 0) <= INLINE_VALUE_MAX,
  );
}

/**
 * The same table, marked up so it can stack on a narrow screen and still read
 * as a table to assistive technology.
 *
 * - The first cell of each body row becomes a row header (`th scope="row"`):
 *   on every table this site stacks, column 1 is what the row is about — the
 *   need, the programme, the machine — and a screen reader moving across a
 *   row then announces it with each cell.
 * - Every other body cell carries its column's header text as `data-label`,
 *   which the stacked layout draws above the value (custom.css). Drawn with
 *   CSS alt text set to "", so a screen reader that already announces the
 *   column header does not hear it twice.
 * - Explicit table roles. Safari drops table semantics from elements whose
 *   `display` is changed, and the stacked layout changes all of them; the
 *   roles are what the elements already are, restated so they survive.
 *
 * Done here, during render, rather than by a script after load: the stacked
 * layout is a container query, so it has to be right in the server HTML for a
 * reader without JavaScript, and a render-time transform is identical on the
 * server and in hydration.
 */
function stackable(children: ReactNode, labels: string[]): ReactNode {
  const inline = inlineColumns(children, labels);
  return Children.map(children, (section) => {
    if (!isValidElement(section)) return section;
    const group = section as AnyElement;
    if (group.type !== 'thead' && group.type !== 'tbody') return section;
    const isHead = group.type === 'thead';
    const rows = Children.map(group.props.children, (row) => {
      if (!isValidElement(row) || (row as AnyElement).type !== 'tr') return row;
      const tr = row as AnyElement;
      let column = -1;
      const cells = Children.map(tr.props.children, (cell) => {
        if (!isValidElement(cell)) return cell;
        const element = cell as AnyElement;
        column += 1;
        if (isHead) {
          return cloneElement(element, {role: 'columnheader'});
        }
        if (column === 0 && element.type === 'td') {
          const {children: content, ...rest} = element.props;
          return createElement('th', {...rest, scope: 'row', role: 'rowheader'}, content as ReactNode);
        }
        const label = labels[column];
        return cloneElement(element, {
          role: 'cell',
          ...(label ? {'data-label': label} : {}),
          ...(inline[column] ? {'data-inline': ''} : {}),
        });
      });
      return cloneElement(tr, {role: 'row'}, cells);
    });
    return cloneElement(group, {role: 'rowgroup'}, rows);
  });
}

/**
 * Markdown tables carry the hub's comparison content ("typical cost shape",
 * "free tier limits"), and on a phone they are wider than the screen. They
 * used to be their own scroll container, which meant the clipped columns were
 * reachable by touch or mouse but not by keyboard (WCAG 2.1.1 Keyboard).
 *
 * Only a genuinely overflowing wrapper becomes a focusable, named region.
 * ResizeObserver keeps that decision correct across viewport, zoom, and
 * content changes. Its accessible name comes from the table label, caption, or
 * nearest preceding heading instead of repeating a generic "table" landmark.
 *
 * The same measurement drives a visible cue. `role`, `tabIndex` and
 * `aria-label` serve keyboard and screen-reader readers and are invisible to
 * everyone else: on a phone a sighted reader saw a table whose last column
 * stopped at the screen edge, with no scrollbar (mobile overlay scrollbars
 * appear only during a scroll). One muted line, only while the overflow is
 * real, and hidden from assistive technology because the region's accessible
 * name already says the same thing.
 *
 * STACKING (2026-09-24). A table of three or more columns now stacks into one
 * labelled block per row when its column is narrow (custom.css, a container
 * query on .hub-table-scroll). Measured before: all 20 chooser tables on the
 * overview pages ("Your situation | Start with | Why") were 454-492px wide in a
 * 328-358px phone column, so the column that carries the decision sat behind a
 * sideways scroll. Stacked, nothing scrolls, so the overflow region above is
 * simply never entered. A page that needs the scrolling grid back — a real
 * data table read down its columns — wraps it in `<div className="hub-table-keep">`.
 */
export default function MDXTable(props: ComponentProps<'table'>): ReactNode {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [context, setContext] = useState('');
  const [columns, setColumns] = useState(0);

  const labels = headerLabels(props.children);
  const stack = labels.length >= 3;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const table = tableRef.current;
    if (!wrapper || !table) {
      return;
    }

    const measure = () => {
      setOverflow(wrapper.scrollWidth > wrapper.clientWidth + 1);
      setContext(tableContext(wrapper, table));
      setColumns(table.querySelector('tr')?.children.length ?? 0);
    };
    measure();

    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    resizeObserver?.observe(wrapper);
    resizeObserver?.observe(table);
    window.addEventListener('resize', measure);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <>
      {overflow && columns > 1 && (
        <p className="hub-table-scroll-hint" aria-hidden="true">
          {translate(
            {
              id: 'theme.table.scrollHint',
              message: 'Scroll sideways to see all {count} columns.',
              description:
                'Visible cue above a table that is wider than the screen',
            },
            {count: columns},
          )}
        </p>
      )}
      <div
        ref={wrapperRef}
        className="hub-table-scroll"
        role={overflow ? 'region' : undefined}
        tabIndex={overflow ? 0 : undefined}
        aria-label={
          overflow
            ? translate(
                {
                  id: 'theme.table.scrollableLabel',
                  message: 'Scrollable table: {context}',
                  description:
                    'Accessible name of an overflowing table scroll region',
                },
                {context},
              )
            : undefined
        }>
        {stack ? (
          <table
            {...props}
            ref={tableRef}
            role="table"
            className={['hub-table-stack', props.className].filter(Boolean).join(' ')}
            data-columns={labels.length > 3 ? 'many' : '3'}>
            {stackable(props.children, labels)}
          </table>
        ) : (
          <table {...props} ref={tableRef} />
        )}
      </div>
    </>
  );
}
