import OriginalMDXComponents from '@theme-original/MDXComponents';
import type {MDXComponentsObject} from '@theme/MDXComponents';
import MDXTable from '@site/src/theme/MDXComponents/Table';
import GuideSlot from '@site/src/components/ToolPage/guideSlot';

/**
 * Adds two mappings the stock theme does not provide: markdown tables render
 * inside a focusable scroll region (see ./Table), and a tool guide's
 * sections carry the tab they belong in (GuideSlot, inserted at build time
 * by plugins/lib/tool-experience.js).
 */
const MDXComponents: MDXComponentsObject = {
  ...OriginalMDXComponents,
  table: MDXTable,
  GuideSlot,
};

export default MDXComponents;
