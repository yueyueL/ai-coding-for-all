import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import guided from '@generated/tool-experiences/default/guided-tools-index.json';
import CostLabel from '@site/src/components/CostLabel';
import {MapPlate} from '@site/src/components/MapTile';
import {ACCOUNT_TEXT, DEPLOYMENT_TEXT, INFERENCE_TEXT} from '@site/src/lib/atlasNavigator';
import styles from './styles.module.css';

/** The guided tools whose pages sit under a category page, in A–Z order. */
export function guidedToolsUnder(permalink: string): typeof guided {
  const folder = permalink.replace(/\/$/, '').replace(/^.*?(\/docs\/tools\/)/, '$1');
  return guided.filter((tool) => tool.href.startsWith(`${folder}/`));
}

/** "Online · AI on the company's servers": where it runs, in a cell's room. */
function runs(tool: (typeof guided)[number]): string | null {
  const parts = [tool.deployment ? DEPLOYMENT_TEXT[tool.deployment] : null, tool.inference ? INFERENCE_TEXT[tool.inference]?.replace(/^The AI/, 'AI') : null].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/**
 * "Tools with a guide" (2026-11-11, tools §4.6): right under a category
 * page's short answer, the tools this site has a guide for, as rows — logo
 * and name to the guide, then cost, account, where it runs and what it is a
 * good fit for — so the page names real tools on its first screen. The first
 * shelf tile sat 2 to 10 screens down. Built from the guided-tool list the
 * tool pages are built from (plugins/tool-experiences.js), never typed:
 * a guide added under the folder joins the table. Not a ranking: A to Z.
 * A row with no recorded value says so in the cell, as the Compare tab does.
 */
export default function GuidedToolsTable(): ReactNode {
  const {metadata} = useDoc();
  const tools = guidedToolsUnder(metadata.permalink);
  if (!tools.length) return null;
  return (
    <div className={styles.wrap} data-guided-tools="">
      <table className={styles.table}>
        <caption className={styles.caption}>
          Tools with a guide <span className={styles.count}>{tools.length}</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Cost</th>
            <th scope="col">Account</th>
            <th scope="col">Runs</th>
            <th scope="col">Good for</th>
          </tr>
        </thead>
        <tbody>
          {tools.map((tool) => (
            <tr key={tool.id}>
              <th scope="row">
                <Link to={tool.href} className={styles.name}>
                  <MapPlate logo={tool.logo ?? null} name={tool.label} />
                  <span>{tool.label}</span>
                </Link>
              </th>
              <td data-label="Cost">{tool.cost ? <CostLabel cost={tool.cost} /> : <span className={styles.none}>Not recorded</span>}</td>
              <td data-label="Account">{tool.account ? ACCOUNT_TEXT[tool.account] ?? tool.account : <span className={styles.none}>Not recorded</span>}</td>
              <td data-label="Runs">{runs(tool) ?? <span className={styles.none}>Not recorded</span>}</td>
              <td data-label="Good for">{tool.goodFor ?? <span className={styles.none}>Not recorded</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
