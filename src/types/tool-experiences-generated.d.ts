// plugins/tool-experiences.js: every guided tool in one small list
// (plugins/lib/tool-experience.js guidedToolList), loaded on demand by the
// tool page's "Choose tools to compare" and imported by the category pages'
// "Tools with a guide" tables.
declare module '@generated/tool-experiences/default/guided-tools.json' {
  import type {CatalogueFacts} from '@site/src/components/ToolExperience/context';
  const tools: {
    id: string;
    label: string;
    href: string;
    logo?: string;
    track?: string;
    shelf?: string;
    facts: CatalogueFacts;
  }[];
  export default tools;
}

// The slim index of the same list (name, page, logo, four facts), imported
// at build time by GuidedToolsTable, JobChooser and the organization pages.
declare module '@generated/tool-experiences/default/guided-tools-index.json' {
  const tools: {
    id: string;
    label: string;
    href: string;
    logo?: string;
    cost?: string;
    account?: string;
    deployment?: string;
    inference?: string;
    goodFor?: string;
  }[];
  export default tools;
}
