import React, {useEffect, useRef, type ReactNode} from 'react';
import clsx from 'clsx';
import {ThemeClassNames} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import Heading from '@theme/Heading';
import MDXContent from '@theme/MDXContent';
import type {Props} from '@theme/DocItem/Content';
import GuidedPathProgress from '@site/src/components/GuidedPathProgress';
import ResourceMeta from '@site/src/components/ResourceMeta';
import RelatedLearning from '@site/src/components/RelatedLearning';
import CopyPageActions from '@site/src/components/CopyPageActions';
import AreaGuideBacklink from '@site/src/components/AreaGuideBacklink';
import ToolExperience from '@site/src/components/ToolExperience';
import {ToolAbout, ToolAccessNotes, ToolGuideFoot, ToolHeader, ToolPanel, ToolRail, ToolTabs, ToolTry, ToolLanguageNote, guideHas, hasAccessNotes} from '@site/src/components/ToolPage';
import {GuideSlotContext} from '@site/src/components/ToolPage/guideSlot';
import toolStyles from '@site/src/components/ToolPage/styles.module.css';
import {useToolExperience} from '@site/src/components/ToolExperience/context';
import styles from './styles.module.css';

/**
 * Ejected from theme-classic (v3.10) with four additions: an entry header
 * after the title, a Copy-page control beside the title, relevant Handbook
 * links after external resource entries, and, on the page an area's
 * /explore guide names as its route, one line back to that guide
 * (AreaGuideBacklink, 2026-09-29). The h1 remains first in the
 * screen-reader order. The Copy-page control is position:absolute so it does
 * not push the article down for a no-JS reader.
 *
 * The entry header (ResourceMeta) answers cost, access and source before the
 * body, in one block: facts, the sentences behind them, then the official
 * page and the date access was checked. It used to be split, with provenance
 * and the access paragraph after the body — 54-81% of the way down a phone
 * page. See ResourceMeta for the measurement and the reasoning.
 *
 * It sits INSIDE the <header>, under the subtitle and before the phone's
 * row of page controls ("On this page" and "Ask an AI"): the facts are part
 * of saying what the page is. On a hub-written page it is a one-line byline
 * (level, and a tutorial's experimental mark), not a box: see ResourceMeta.
 */

/**
 Title can be declared inside md content or declared through
 front matter and added manually. To make both cases consistent,
 the added title is added under the same div.markdown block
 See https://github.com/facebook/docusaurus/pull/4882#issuecomment-853021120

 We render a "synthetic title" if:
 - user doesn't ask to hide it with front matter
 - the markdown content does not already contain a top-level h1 heading
*/
function useSyntheticTitle(): string | null {
  const {metadata, frontMatter, contentTitle} = useDoc();
  const shouldRender =
    !frontMatter.hide_title && typeof contentTitle === 'undefined';
  if (!shouldRender) {
    return null;
  }
  return metadata.title;
}

type EntryFrontMatter = {
  /* Shown to the reader as a subtitle, not only to search engines. All 451
     docs pages author one — a median of 139 characters saying what the page is
     for — and every one of them used to be invisible on the page it described.
     Read from frontMatter, never metadata.description: the latter falls back
     to an excerpt of the body, which would print the first paragraph twice. */
  description?: string;
  level?: string;
  cost?: string;
  cost_note?: string;
  cost_source?: string;
  paid_reference?: boolean;
  language?: string;
  access?: string;
  source?: string;
  homepage?: string;
  maturity?: string;
  tutorial_status?: string;
  last_checked?: string;
  study_design?: string;
  publication_status?: string;
  study_population?: string;
  made_by?: string;
  access_account?: string;
  access_status?: string;
  access_region?: string;
  access_region_source?: string;
  access_deadline?: string;
  access_audience?: string[];
  tags?: string[];
};

function entryProps(entry: EntryFrontMatter) {
  return {
    level: entry.level ?? '',
    cost: entry.cost,
    costNote: entry.cost_note,
    paidReference: entry.paid_reference,
    language: entry.language,
    access: entry.access,
    source: entry.source,
    homepage: entry.homepage,
    maturity: entry.maturity,
    tutorialStatus: entry.tutorial_status,
    last_checked: entry.last_checked,
    studyDesign: entry.study_design,
    publicationStatus: entry.publication_status,
    studyPopulation: entry.study_population,
    madeBy: entry.made_by,
    accessAccount: entry.access_account,
    accessStatus: entry.access_status,
    accessRegion: entry.access_region,
    // Tool pages only: the header's region line and the Access tab link the
    // list the region names (EntryHeader below does not pass it).
    accessRegionSource: entry.access_region_source,
    accessDeadline: entry.access_deadline,
    // The tool page's Cost row links the prices page it was read from when
    // the catalogue row records no pricing link.
    costSource: entry.cost_source,
  };
}

function EntryHeader({entry}: {entry: EntryFrontMatter}): ReactNode {
  const tool = useToolExperience();
  const {metadata} = useDoc();
  if (!entry.level) return null;
  return (
    <ResourceMeta
      level={entry.level}
      cost={entry.cost}
      costNote={entry.cost_note}
      paidReference={entry.paid_reference}
      language={entry.language}
      access={entry.access}
      source={entry.source}
      homepage={entry.homepage}
      maturity={entry.maturity}
      tutorialStatus={entry.tutorial_status}
      last_checked={entry.last_checked}
      studyDesign={entry.study_design}
      publicationStatus={entry.publication_status}
      studyPopulation={entry.study_population}
      madeBy={entry.made_by}
      maker={tool?.makers?.[0]}
      accessAccount={entry.access_account}
      accessStatus={entry.access_status}
      accessRegion={entry.access_region}
      accessDeadline={entry.access_deadline}
      accessAudience={entry.access_audience}
      // An opportunity's decision block says who can apply and where, in
      // Closing soon's words; a course's says who can use it.
      opportunity={metadata.id.startsWith('opportunities/')}
    />
  );
}

export default function DocItemContent({children, mobileToc}: Props): ReactNode {
  const syntheticTitle = useSyntheticTitle();
  const {frontMatter, metadata} = useDoc();
  const entry = frontMatter as EntryFrontMatter;
  const toolData = useToolExperience();

  // The phone's two page controls share one row (2026-10-25, DOC-1/DOCS-2):
  // "On this page" takes the width, "Ask an AI" sits at its end. They were
  // two stacked full rows, 150px between the subtitle and the first sentence
  // at 390px. On a laptop the outline is the right rail and the Ask control
  // keeps its absolute place in the title's corner, so this row is empty.
  // At large text sizes the pair wraps onto two rows (167px at 390px with
  // 200% text), and a sticky two-row band would hold about 40% of the screen
  // while reading. The row says when it has wrapped, and then stays in flow
  // (styles.module.css); the outline scrolls away with the title, as it does
  // without JavaScript. Only an observer can tell: em media queries do not
  // follow every way a reader enlarges text.
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = controls.current;
    if (!row || typeof ResizeObserver === 'undefined') return undefined;
    const check = (): void => {
      const [first, last] = [row.firstElementChild, row.lastElementChild];
      const wrapped = !!first && !!last && first !== last &&
        (last as HTMLElement).offsetTop > (first as HTMLElement).offsetTop + 2;
      if (wrapped) row.setAttribute('data-wrapped', '');
      else row.removeAttribute('data-wrapped');
    };
    const observer = new ResizeObserver(check);
    observer.observe(row);
    check();
    return () => observer.disconnect();
  }, []);

  const pageControls = (
    <div ref={controls} className={styles.pageControls} data-doc-page-controls="">
      {mobileToc}
      <CopyPageActions permalink={metadata.permalink} />
    </div>
  );

  // A tool guide's right column stays in view beside the guide only while the
  // window can hold it whole (2026-11-19). It used to stay put at any height
  // and scroll inside itself: on an ordinary laptop window (1280×800) that
  // hid its last block under an orphan "About" heading on 15 of the 61 guides,
  // ChatGPT, Claude and Gemini among them, and with the pointer resting over
  // the column the wheel moved the page 120px and then nothing (Chrome on
  // every guide, Safari wherever the column overflowed). A column taller than
  // the window now scrolls away with the page, like the guide beside it. Only
  // a measurement can tell: its height depends on the tool.
  const toolSide = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const column = toolSide.current;
    if (!column || typeof ResizeObserver === 'undefined') return undefined;
    const check = (): void => {
      // `top` is the place it would stay at (ToolPage/styles.module.css).
      const top = parseFloat(getComputedStyle(column).top) || 0;
      if (column.offsetHeight > 0 && column.offsetHeight <= window.innerHeight - top - 16) column.setAttribute('data-fits', '');
      else column.removeAttribute('data-fits');
    };
    const observer = new ResizeObserver(check);
    observer.observe(column);
    window.addEventListener('resize', check);
    check();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);

  // A connected tool guide is laid out as a repository page (2026-10-26,
  // src/components/ToolPage): the header with the deciding facts, tabs over
  // the guide and its connections, and a right column (Try it first, About,
  // languages, people). The guide itself stays the Markdown body, unchanged;
  // only its frame differs from every other doc. The right column comes
  // after the panels in the source, so the keyboard and a screen reader
  // reach the tabs and the guide before it (refinement fix 2); on a laptop
  // it still sits to the right of the guide, from the first screen down.
  if (toolData && syntheticTitle) {
    const props = {...entryProps(entry), maker: toolData.makers?.[0]};
    const notes = hasAccessNotes(props);
    // The guide, once per panel: each renders only its own sections
    // (GuideSlot; plugins/lib/tool-guide-slots.js says which is which).
    const guide = (slot: string) =>
      guideHas(toolData, slot) ? (
        <GuideSlotContext.Provider value={slot}>
          <MDXContent>{children}</MDXContent>
        </GuideSlotContext.Provider>
      ) : undefined;
    return (
      <div className={toolStyles.repo} data-tool-page="" data-tool-experience={toolData.id}>
        <ToolHeader
          title={syntheticTitle}
          description={entry.description}
          entry={props}
          data={toolData}
          ask={<CopyPageActions permalink={metadata.permalink} />}
        />
        <div className={toolStyles.main}>
          <ToolTabs data={toolData} accessNotes={notes} />
          <ToolPanel id="tool-guide" label={`${syntheticTitle}: overview`} generated={false} className={clsx(ThemeClassNames.docs.docMarkdown, 'markdown', toolStyles.readme)}>
            <GuideSlotContext.Provider value={toolData.guideSlots ? 'overview' : null}>
              <MDXContent>{children}</MDXContent>
            </GuideSlotContext.Provider>
            <AreaGuideBacklink permalink={metadata.permalink} />
            <ToolGuideFoot data={toolData} />
          </ToolPanel>
          <ToolTry data={toolData} guide={guide('start')} />
          <ToolExperience
            accessNotes={notes ? <ToolAccessNotes entry={props} /> : null}
            languageNote={<ToolLanguageNote entry={props} />}
            guide={{learn: guide('learn'), access: guide('access'), compare: guide('compare')}}
          />
        </div>
        <div ref={toolSide} className={toolStyles.side} data-tool-side="">
          <ToolRail data={toolData} />
          <ToolAbout data={toolData} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        ThemeClassNames.docs.docMarkdown,
        'markdown',
        styles.body,
      )}>
      {/* When a page writes its own h1 in Markdown there is no header above
          this point, and first is where the controls have to stay. */}
      {syntheticTitle ? null : pageControls}
      {syntheticTitle ? (
        <header className={styles.titleRow}>
          <Heading as="h1">{syntheticTitle}</Heading>
          {/* The subtitle lives inside the header so the title and its second
              line stay together. */}
          {entry.description && (
            <p className={styles.subtitle}>{entry.description}</p>
          )}
          <EntryHeader entry={entry} />
        </header>
      ) : null}
      {/* The phone's "On this page". Layout used to render this above the
          breadcrumbs' sibling h1, so the contents arrived before the title.
          It belongs here: after the reader knows what page they are on. */}
      {syntheticTitle ? pageControls : null}
      {syntheticTitle ? null : <EntryHeader entry={entry} />}
      <GuidedPathProgress docId={metadata.id} />
      <MDXContent>{children}</MDXContent>
      {/* A guided step's tick, after the lesson, where its check is. */}
      <GuidedPathProgress docId={metadata.id} placement="end" />
      {/* The page a guide at /explore/<topic> names as the Hub's page for its
          area links back to it (TOPIC_ROUTES; nothing on any other page). */}
      <AreaGuideBacklink permalink={metadata.permalink} />
      {/* A connected tool guide (the branch above) carries the Handbook pair
          in its rail; every other sourced entry keeps its Keep-learning box. */}
      {entry.source && !toolData && (
        <RelatedLearning docId={metadata.id} tags={entry.tags} />
      )}
    </div>
  );
}
