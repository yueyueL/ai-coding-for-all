import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {topicsRoutedTo} from '@site/src/lib/topicRoutes';
import {TOPIC_LABELS} from '@site/src/lib/landscapeFilter';
import {areaGuidePath} from '@site/plugins/lib/explore-paths';
import styles from './styles.module.css';

/**
 * The way back from an area's route page to the area's guide (2026-09-29).
 *
 * Each /explore/<topic> guide heads itself with "The Hub's page for this
 * area" (TOPIC_ROUTES), and until now none of those 17 pages linked back:
 * a reader who arrived on docs/learn/retrieval-and-grounded-generation from
 * anywhere else never learned that the whole of RAG & retrieval — its parts,
 * where to start, its people and neighbours — sits on one page. The
 * verification of /explore listed it as a defect still present.
 *
 * One line at the end of the article, derived from TOPIC_ROUTES
 * (topicsRoutedTo) and the guides' own address (areaGuidePath), for the doc
 * whose permalink a route names and for no other: nothing is written into the
 * 17 pages, so re-pointing a topic moves its line with it. It is rendered on
 * the server, so the build's broken-link check sees every link, and the
 * search index skips it (docusaurus.config.ts ignoreCssSelectors), as it skips
 * the other navigation blocks every page carries.
 *
 * One page is two areas' route: the handbook chapter on how AI coding models
 * work is How LLMs work's page, and one section of it is Model customization's.
 * It names both guides in the one line.
 */
export default function AreaGuideBacklink({permalink}: {permalink: string}): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const base = siteConfig.baseUrl;
  const path = permalink.startsWith(base) ? `/${permalink.slice(base.length)}` : permalink;
  const topics = topicsRoutedTo(path).filter((topic) => Object.hasOwn(TOPIC_LABELS, topic));
  if (topics.length === 0) return null;
  const arrow = <span aria-hidden="true">{' →'}</span>;
  if (topics.length === 1) {
    const topic = topics[0]!;
    return (
      <p className={`area-guide-link ${styles.line}`} data-area-guide-link>
        <Link to={areaGuidePath(topic)}>
          {`See the whole area on one page: ${TOPIC_LABELS[topic]}`}
          {arrow}
        </Link>
      </p>
    );
  }
  return (
    <p className={`area-guide-link ${styles.line}`} data-area-guide-link>
      See the whole area on one page:{' '}
      {topics.map((topic, at) => (
        <span key={topic}>
          {at > 0 ? ' or ' : null}
          <Link to={areaGuidePath(topic)}>
            {TOPIC_LABELS[topic]}
            {arrow}
          </Link>
        </span>
      ))}
    </p>
  );
}
