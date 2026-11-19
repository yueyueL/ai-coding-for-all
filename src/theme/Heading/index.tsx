/**
 * Heading — ejected from theme-classic (v3.10.2) to change one thing: the
 * section permalink no longer speaks or takes a Tab stop.
 *
 * WHAT UPSTREAM DOES. Every h2–h6 with an id gets a zero-width
 * <a class="hash-link" aria-label="Direct link to {heading}"> INSIDE the
 * heading. The link's label is part of the heading's accessible name, so a
 * screen reader jumping by heading heard "Short answer Direct link to Short
 * answer", and every heading added a Tab stop that is invisible until it is
 * focused. Measured 2026-10-16 in Chromium's accessibility tree: 461 docs
 * pages, every heading. When the heading's children are not a plain string
 * the label falls back to the raw id ("Direct link to
 * 1-safety-before-you-start").
 *
 * WHAT OTHERS DO (checked 2026-10-17):
 * - GOV.UK's Tech Docs Template puts its permalink icon inside the heading
 *   with aria-hidden="true" and tabindex="-1": a convenience for the pointer,
 *   neither announced nor a stop. That is what this file does.
 * - GitHub's rendered Markdown puts the link OUTSIDE the heading: a wrapper
 *   div, the heading, then a sibling link named "Permalink: {heading}". The
 *   name is clean, but it is still one Tab stop per heading, and a wrapper
 *   here would break Infima's `.markdown > h2` font sizes and spacing (and
 *   this site's own `.markdown > h2` rule in custom.css) on 461 pages.
 * - MDN makes the heading text the link: a clean name, but every heading
 *   becomes a link and a stop, and a heading that already holds a link (the
 *   full path's stage steps) cannot nest a second one.
 * - markdown-it-anchor's own comparison of these patterns calls the one
 *   upstream ships — a named link inside the heading — the one with the
 *   accessibility problems.
 *
 * HOW A READER STILL COPIES A SECTION LINK. A pointer reader hovers the
 * heading and the "#" appears, as before (right-click, copy link). A keyboard
 * or screen-reader reader uses "On this page": the desktop sidebar and the
 * phone's collapsible list every h2 and h3 as a real link named by the
 * heading, and following one puts the section's address in the address bar.
 * The /explore pages reason the same way for their own plain headings
 * (src/components/Explore/index.tsx, ExploreSection).
 *
 * Every id is unchanged and still collected for onBrokenAnchors.
 */
import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import {translate} from '@docusaurus/Translate';
import {useAnchorTargetClassName} from '@docusaurus/theme-common';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import type {Props} from '@theme/Heading';
import './styles.module.css';

export default function Heading({as: As, id, ...props}: Props): ReactNode {
  const brokenLinks = useBrokenLinks();
  const anchorTargetClassName = useAnchorTargetClassName(id);

  // H1 headings do not need an id because they don't appear in the TOC.
  if (As === 'h1' || !id) {
    return <As {...props} id={undefined} />;
  }

  brokenLinks.collectAnchor(id);

  // A tooltip only — the link is hidden from assistive technology — so it
  // says what the "#" is rather than repeating the heading (or its id).
  const title = translate({
    id: 'theme.common.headingLinkTitle.section',
    message: 'Link to this section',
    description: 'Tooltip on the "#" that links to a heading',
  });

  return (
    <As
      {...props}
      className={clsx('anchor', anchorTargetClassName, props.className)}
      id={id}>
      {props.children}
      <Link
        className="hash-link"
        to={`#${id}`}
        aria-hidden="true"
        tabIndex={-1}
        title={title}
        translate="no">
        &#8203;
      </Link>
    </As>
  );
}
