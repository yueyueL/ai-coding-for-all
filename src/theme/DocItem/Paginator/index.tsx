import React, {type ReactNode} from 'react';
import Paginator from '@theme-original/DocItem/Paginator';
import type PaginatorType from '@theme/DocItem/Paginator';
import type {WrapperProps} from '@docusaurus/types';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {useActiveVersion, useDoc, useDocsVersion, useSidebarBreadcrumbs} from '@docusaurus/plugin-content-docs/client';
import {useToolExperience} from '@site/src/components/ToolExperience/context';
import {findGuidedPathPosition, guidedDocTitle} from '@site/src/data/guidedPath';

type Props = WrapperProps<typeof PaginatorType>;

function docUrl(docId: string): string {
  return `/docs/${docId}`;
}

function CardText({docId, children}: {docId: string; children: ReactNode}) {
  const title = guidedDocTitle(docId);
  return (
    <>
      <div className="pagination-nav__sublabel">{children}</div>
      <div className="pagination-nav__label">{title ?? ''}</div>
    </>
  );
}

/**
 * On guided-path pages the default sidebar-order paginator can point
 * somewhere the five-stage core does not go. To keep exactly one
 * authoritative next-step system per page, guided pages render the
 * guided previous/next in the bottom paginator slot, and only
 * non-guided pages keep the default sidebar paginator. The data model retains
 * distinct browser/computer links and can expose an optional branch beside a
 * core continuation. Translation ids are shared with GuidedPathProgress.
 * scripts/validate-build.mjs checks the rendered result.
 */
/**
 * A course or opportunity entry (a page with a `source`, not a connected tool
 * guide) ends with one way back to its shelf instead of Previous and Next
 * (round 2, 2026-10-27; SITE-REVIEW.md item 4). The sidebar's order among
 * entries is not a ranking, and "Previous « DeepLearning.AI courses · Next
 * Microsoft AI Agents for Beginners" read as one; the shelf page lists every
 * entry with its facts, which is where a reader comparing them should go.
 */
function ShelfReturn(): ReactNode | null {
  const crumbs = useSidebarBreadcrumbs();
  const parent = crumbs?.at(-2);
  // The shelf's page by its own title, where that differs from its sidebar
  // name (refinement, critique fix 10): "More in Student offers &
  // internships" opened a page headed "What can student status unlock?",
  // and a reader could not tell they had arrived. The name says where; the
  // title, as the link's label, says what opens.
  const version = useActiveVersion(undefined);
  const target = parent?.href ? version?.docs.find((doc) => doc.path.replace(/\/$/, '') === parent.href!.replace(/\/$/, '')) : undefined;
  // Read from the version's map, not useDocById, which throws on a miss.
  const docs = useDocsVersion().docs as Record<string, {title?: string} | undefined>;
  const title = target ? docs[target.id]?.title : undefined;
  if (!parent?.href) return null;
  const retitled = Boolean(title) && title !== parent.label;
  return (
    <nav
      className="pagination-nav"
      aria-label={translate({id: 'entry.shelfReturn.label', message: 'More like this'})}
      data-entry-shelf-return="">
      <div className="pagination-nav__item">
        <Link className="pagination-nav__link" to={parent.href}>
          <div className="pagination-nav__sublabel">
            {retitled ? (
              <Translate id="entry.shelfReturn.sublabelNamed" values={{shelf: parent.label}}>
                {'More in {shelf}'}
              </Translate>
            ) : (
              <Translate id="entry.shelfReturn.sublabel">More in</Translate>
            )}
          </div>
          <div className="pagination-nav__label">{retitled ? title : parent.label}</div>
        </Link>
      </div>
    </nav>
  );
}

export default function PaginatorWrapper(props: Props): ReactNode {
  const {metadata, frontMatter} = useDoc();
  const tool = useToolExperience();
  const position = findGuidedPathPosition(metadata.id);
  if (!position) {
    const entry = Boolean((frontMatter as {source?: string}).source) && !tool;
    return entry ? <ShelfReturn /> : <Paginator {...props} />;
  }

  const hasDifferentBrowserPrevious =
    position.browserPreviousDocId !== undefined &&
    position.browserPreviousDocId !== position.previousDocId;
  const hasDifferentBrowserNext =
    position.browserNextDocId !== undefined &&
    position.browserNextDocId !== position.nextDocId;
  const nextPosition = position.nextDocId
    ? findGuidedPathPosition(position.nextDocId)
    : undefined;
  const returnsToCore =
    position.isOptionalStage && nextPosition?.isOptionalStage === false;
  const continuesCore =
    !position.isOptionalStage && position.optionalBranchDocId !== undefined;

  return (
    <nav
      className="pagination-nav"
      aria-label={translate({
        id: 'guidedPath.paginatorNavigation',
        message: 'Guided path, previous and next',
      })}>
      <div className="pagination-nav__item">
        {position.previousDocId && !hasDifferentBrowserPrevious && (
          <Link
            className="pagination-nav__link pagination-nav__link--prev"
            to={docUrl(position.previousDocId)}>
            <CardText docId={position.previousDocId}>
              <Translate id="guidedPath.previous">Previous step</Translate>
            </CardText>
          </Link>
        )}
        {hasDifferentBrowserPrevious && (
          <>
            <Link
              className="pagination-nav__link pagination-nav__link--prev"
              to={docUrl(position.browserPreviousDocId!)}>
              <CardText docId={position.browserPreviousDocId!}>
                <Translate id="guidedPath.browserPrevious.v2">
                  Previous (phone or browser)
                </Translate>
              </CardText>
            </Link>
            <Link
              className="pagination-nav__link pagination-nav__link--prev margin-top--sm"
              to={docUrl(position.previousDocId!)}>
              <CardText docId={position.previousDocId!}>
                <Translate id="guidedPath.computerPrevious.v2">
                  Previous (on a computer)
                </Translate>
              </CardText>
            </Link>
          </>
        )}
      </div>
      <div className="pagination-nav__item pagination-nav__item--next">
        {position.nextDocId && !hasDifferentBrowserNext && (
          <Link
            className="pagination-nav__link pagination-nav__link--next"
            to={docUrl(position.nextDocId)}>
            <CardText docId={position.nextDocId}>
              {continuesCore ? (
                <Translate id="guidedPath.continueCore.v2">Continue the main path</Translate>
              ) : returnsToCore ? (
                <Translate id="guidedPath.returnCore.v2">Back to the main path</Translate>
              ) : position.isOptionalStage ? (
                <Translate id="guidedPath.nextOptional">Next optional step</Translate>
              ) : (
                <Translate id="guidedPath.next">Next step</Translate>
              )}
            </CardText>
          </Link>
        )}
        {hasDifferentBrowserNext && (
          <>
            <Link
              className="pagination-nav__link pagination-nav__link--next"
              to={docUrl(position.browserNextDocId!)}>
              <CardText docId={position.browserNextDocId!}>
                <Translate id="guidedPath.browserNext.v2">
                  Next (phone or browser)
                </Translate>
              </CardText>
            </Link>
            <Link
              className="pagination-nav__link pagination-nav__link--next margin-top--sm"
              to={docUrl(position.nextDocId!)}>
              <CardText docId={position.nextDocId!}>
                <Translate id="guidedPath.computerNext.v2">Next (on a computer)</Translate>
              </CardText>
            </Link>
          </>
        )}
        {position.optionalBranchDocId && (
          <Link
            className="pagination-nav__link pagination-nav__link--next margin-top--sm"
            to={docUrl(position.optionalBranchDocId)}>
            <CardText docId={position.optionalBranchDocId}>
              <Translate id="guidedPath.optionalDepthNext">Go deeper (optional)</Translate>
            </CardText>
          </Link>
        )}
      </div>
    </nav>
  );
}
