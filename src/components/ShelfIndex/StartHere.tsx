import type {ReactNode} from 'react';
import styles from './StartHere.module.css';

/**
 * "Start here" on a pillar landing (refinement, 2026-10-27; entries-docs
 * critique fix 9): the page's short answer inside one card, as /docs/learn
 * already sets it (LearnStartHere), so the three pillar landings — Tools,
 * Learning resources, Opportunity guides — open the same way.
 *
 * /docs/tools opened with the striped Short answer callout, then two bold
 * lines and an intro paragraph, and its first job sat at the fold (y≈790 at
 * 1440; two screens down on a phone). The card holds the same authored
 * Markdown — the recommendation first, then the other ways in as quiet rows
 * under a hairline — and nothing is added to it. "## Short answer" stays
 * above it, so the anchor and the contents entry stay.
 *
 * Server-rendered Markdown children; nothing here needs JavaScript.
 */
export default function StartHere({children}: {children: ReactNode}): ReactNode {
  return (
    <div className={styles.card} data-start-here="">
      {/* A label, not a heading: "## Short answer" above already heads this
          section, and an h3 here was the one heading the page's "On this
          page" contents could not list (docs-chrome). */}
      <p className={styles.title}>Start here</p>
      <div className={styles.body}>{children}</div>
    </div>
  );
}
