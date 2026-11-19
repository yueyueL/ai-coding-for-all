import type {ReactNode} from 'react';
import MDXTable from '@site/src/theme/MDXComponents/Table';
import {TOOL_KINDS} from '@site/src/data/toolKinds';

/**
 * "How the ways of working differ" on /docs/tools (2026-11-11): the seven
 * kinds of tool and what each can see and change, shown open. It was a
 * Markdown table folded shut ("Compare what seven kinds of tool can see and
 * change"), and the one place the field was explained; it is now the same
 * data module the tool pages' fact sheets quote (src/data/toolKinds.ts), so
 * the two cannot drift. Rendered through the site's Markdown table, which
 * scrolls in its own region and reads as one labelled block per kind on a
 * phone.
 */
export default function ToolKindsTable(): ReactNode {
  return (
    <div data-tool-kinds="">
    <MDXTable>
      <thead>
        <tr>
          <th>Way of working</th>
          <th>What it can see</th>
          <th>What it can change</th>
          <th>Where it runs</th>
          <th>You check</th>
          <th>Device you need</th>
        </tr>
      </thead>
      <tbody>
        {TOOL_KINDS.map((kind) => (
          <tr key={kind.key}>
            <td>{kind.label}</td>
            <td>{kind.see}</td>
            <td>{kind.change}</td>
            <td>{kind.where}</td>
            <td>{kind.check}</td>
            <td>{kind.device}</td>
          </tr>
        ))}
      </tbody>
    </MDXTable>
    </div>
  );
}
