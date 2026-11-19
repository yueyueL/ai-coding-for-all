import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import {ThemeClassNames, useWindowSize} from '@docusaurus/theme-common';
import {useLocalPathname} from '@docusaurus/theme-common/internal';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import DocItemPaginator from '@theme/DocItem/Paginator';
import DocVersionBanner from '@theme/DocVersionBanner';
import DocVersionBadge from '@theme/DocVersionBadge';
import DocItemFooter from '@theme/DocItem/Footer';
import DocItemTOCMobile from '@theme/DocItem/TOC/Mobile';
import TOC from '@theme/TOC';
import {useToolExperience} from '@site/src/components/ToolExperience/context';
import {useListedMaker} from '@site/src/components/ResourceMeta';
import {tabRowFor} from '@site/src/data/siteNav';
import DocItemContent from '@theme/DocItem/Content';
import DocBreadcrumbs from '@site/src/theme/DocBreadcrumbs';
import ContentVisibility from '@theme/ContentVisibility';
import type {Props} from '@theme/DocItem/Layout';
import styles from './styles.module.css';

/**
 * Ejected from theme-classic (v3.10) to move ONE element.
 *
 * Upstream renders the collapsible "On this page" between the breadcrumbs and
 * the content, so on a phone a reader meets a table of contents before the
 * title of the page it belongs to — a control offering to jump to sections of
 * something not yet named. Measured on /docs/learn/courses at 390px: the
 * summary sat at y=127 and the h1 at y=190.
 *
 * The contents belong after the title and the sentence under it, which is
 * where every documentation site that has thought about this puts them. Those
 * two live inside DocItem/Content's <header>, so Layout hands the element down
 * and Content places it. Content falls back to rendering it first when a page
 * writes its own h1 in Markdown and there is no header to follow — 3 of 451
 * pages on 2026-08-31.
 *
 * Everything else here is upstream and should be re-diffed on a Docusaurus
 * upgrade.
 */
function useDocTOC() {
  const {frontMatter, toc} = useDoc();
  const tool = useToolExperience();
  const windowSize = useWindowSize();
  // A connected tool guide is a repository page (src/components/ToolPage):
  // its right column is the About rail, and the guide's outline is the
  // Outline menu at the end of its tab row, so there is no TOC column and no
  // phone "On this page" row.
  const hidden = frontMatter.hide_table_of_contents || Boolean(tool);
  const canRender = !hidden && toc.length > 0;
  const mobile = canRender ? <DocItemTOCMobile /> : undefined;
  const desktop =
    canRender && (windowSize === 'desktop' || windowSize === 'ssr') ? (
      <TOC
        toc={toc}
        minHeadingLevel={frontMatter.toc_min_heading_level}
        maxHeadingLevel={frontMatter.toc_max_heading_level}
        className={ThemeClassNames.docs.docTocDesktop}
      />
    ) : undefined;
  return {hidden, mobile, desktop};
}

export default function DocItemLayout({children}: Props): ReactNode {
  const docTOC = useDocTOC();
  const {metadata, frontMatter} = useDoc();
  // A connected tool guide whose fact box names its reviewed maker ("Made by
  // OpenAI", linking /made-by/openai) drops the class tag pill ("Made by a
  // product company") from its footer tags: the two disagreed in precision
  // (TOOL-12). Guides without a named maker keep the pill, their only link
  // to the class's tag page.
  //
  // Round 2 (2026-10-27): the same for every entry an organization page lists
  // as its own (useListedMaker, the entry header's "Made by GitHub"): GitHub
  // Skills and the Student Developer Pack named GitHub in the header and
  // "Made by a product company" in the tags under it.
  const tool = useToolExperience();
  const listedMaker = useListedMaker((frontMatter as {made_by?: string}).made_by);
  const namedMaker = Boolean(tool?.makers?.length) || Boolean(listedMaker);
  const hasTabRow = tabRowFor(useLocalPathname()) !== null;
  return (
    <div className={clsx('row', hasTabRow && styles.underTabRow)}>
      <div className={clsx('col', !docTOC.hidden && styles.docItemCol, tool && styles.toolCol)}>
        <ContentVisibility metadata={metadata} />
        <DocVersionBanner />
        <div className={styles.docItemContainer}>
          <article className={namedMaker ? styles.namedMaker : undefined}>
            {/* A section's index opens under its subject's tab row (Tools:
                Choose a tool · All tools · By maker; src/theme/Layout draws
                it). The row says where the page sits, so the trail is not
                drawn there; it stays in the page's BreadcrumbList data. */}
            <DocBreadcrumbs dataOnly={hasTabRow} />
            <DocVersionBadge />
            <DocItemContent mobileToc={docTOC.mobile}>{children}</DocItemContent>
            <DocItemFooter />
          </article>
          <DocItemPaginator />
        </div>
      </div>
      {docTOC.desktop && <div className="col col--3">{docTOC.desktop}</div>}
    </div>
  );
}
