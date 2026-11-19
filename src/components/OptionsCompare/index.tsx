import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import EntryName from '@site/src/components/EntryName';
import {revealRow} from '@site/src/lib/revealRow';
import MDXTable from '@site/src/theme/MDXComponents/Table';
import sectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import {useHerePath} from '@site/src/components/StartHere';
import {
  compareTable,
  requireRow,
  type TemplateShelf,
} from '@site/src/lib/pageTemplates';
import styles from './styles.module.css';

/** Longest cell, in characters, that still reads as a table cell. Past this a
 * row of options is a wall of narrow columns of prose — measured on three
 * fellowships, a 7-column table 1,150px tall at 1440 — so the block draws one
 * card per option instead, side by side where there is room. */
const TABLE_CELL_MAX = 60;

/**
 * HOW THE OPTIONS DIFFER — a few named entries side by side, from the record.
 *
 * The chooser tables on the overview pages compare KINDS of thing in the
 * editor's words ("provider-linked agent vs local-model agent"), and those
 * stay Markdown tables. This block compares ENTRIES: the three programmes a
 * page actually recommends, on cost, level and the dated facts the catalogue
 * holds for them (who can take it, what it asks, what you get, the deadline).
 * The values come from the rows, so the table cannot disagree with the cards
 * on the shelf below it, and a value the catalogue does not hold says "Not
 * recorded" rather than going blank.
 *
 * USAGE, in a docs page that already imports its shelf module:
 *
 *   ## How the options differ
 *
 *   <OptionsCompare
 *     data={fellowshipsShelf}
 *     ids={['outreachy', 'mlh-fellowship', 'google-summer-of-code']}
 *   />
 *
 * - data: the shelf module(s) the page passes to <ShelfLandscape>.
 * - ids: two to six row ids, in the order to show them. An id that is not on
 *   `data` fails the build.
 * - columns (optional): which columns to draw between Cost and Checked, by
 *   key: account, intake, runs, model, level, eligibility, region,
 *   commitment, prerequisite, benefit, deadline, application, license,
 *   software-openness, model-openness. Default: every column at least two of
 *   the named entries record, in the order a reader decides, at most five
 *   (src/lib/pageTemplates.ts). An unknown key fails the build.
 * - label (optional): the table's accessible name. Default "How the options
 *   differ"; write the visible heading yourself, in Markdown, so it is in the
 *   page's contents.
 *
 * Short values (cost, "Local software", a date) render through the same
 * table component as Markdown tables, with the same phone behaviour: one
 * labelled block per option below 40rem. When any value is a sentence — the
 * dated facts usually are — it renders one card per option instead, the same
 * labels in the same order in each, side by side where the column allows.
 */
export default function OptionsCompare({
  data,
  ids,
  columns,
  label = 'How the options differ',
}: {
  data: TemplateShelf | readonly TemplateShelf[];
  ids: readonly string[];
  columns?: readonly string[];
  label?: string;
}): ReactNode {
  const here = useHerePath();
  const shelves: readonly TemplateShelf[] = Array.isArray(data)
    ? (data as readonly TemplateShelf[])
    : [data as TemplateShelf];
  if (ids.length < 2 || ids.length > 6) {
    throw new Error(`OptionsCompare: name two to six entries in ids (got ${ids.length}).`);
  }
  const found = ids.map((id) => requireRow('OptionsCompare', shelves, id));
  const table = compareTable(
    found.map(({row}) => row),
    columns,
  );
  const pages = sectionPages as Record<string, string>;
  const nameOf = (index: number) => {
    const {row, shelf} = found[index]!;
    const guide = row.onSite?.[0]?.permalink;
    const target = guide ?? (pages[shelf.key] === here ? `#shelf-entry-${row.id}` : undefined);
    const name = (
      <EntryName name={row.name} homepage={row.officialUrl ?? undefined} id={row.id} />
    );
    if (!target) return name;
    return (
      <Link to={target} onClick={guide ? undefined : revealRow(row.id)}>
        {name}
      </Link>
    );
  };
  const notRecorded = <span className={styles.notRecorded}>Not recorded</span>;
  const prose = table.rows.some(({cells}) =>
    cells.some((value) => (value ?? '').length > TABLE_CELL_MAX),
  );

  if (prose) {
    return (
      <ul className={styles.cards} aria-label={label} data-options-compare="cards">
        {table.rows.map(({row, cells}, index) => (
          <li key={row.id} className={styles.card}>
            <p className={styles.name}>{nameOf(index)}</p>
            <dl className={styles.facts}>
              {cells.map((value, column) => (
                <div key={table.columns[column]!.key} className={styles.fact}>
                  <dt>{table.columns[column]!.label}</dt>
                  <dd>{value ?? notRecorded}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div data-options-compare="table">
      <MDXTable aria-label={label}>
        <thead>
          <tr>
            <th>Option</th>
            {table.columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map(({row, cells}, index) => (
            <tr key={row.id}>
              <td>{nameOf(index)}</td>
              {cells.map((value, column) => (
                <td key={table.columns[column]!.key}>{value ?? notRecorded}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </MDXTable>
    </div>
  );
}
