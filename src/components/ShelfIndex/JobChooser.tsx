import {Children, cloneElement, isValidElement, type ReactElement, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import sectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import summaries from '@generated/materials-index/default/shelf-summaries.json';
import guidedTools from '@generated/tool-experiences/default/guided-tools-index.json';
import {MapPlate} from '@site/src/components/MapTile';
import styles from './JobChooser.module.css';

/**
 * "Pick the job" on a pillar landing (round 2, 2026-10-27; SITE-REVIEW.md
 * item 8): the reader's job is the link, and each guide is named once.
 *
 * /docs/tools listed fourteen cards in which the job was 12px grey text and
 * the link was the guide's name — so the reader scanned the grey for their
 * job, then clicked a category, and three guides appeared two or three times
 * (Editors ×2, Coding agents ×2, Review, test & secure ×3). GitHub Docs'
 * product landings do it the other way round: the task is the link.
 *
 * Here each guide is a row, once — its name, the work surface the table
 * records for it, and how many tools its page lists (counted at build from
 * the shelves it hosts: plugins/materials-index.js, retired rows excluded) —
 * and its jobs are the links, each to the guide or the section of it that
 * answers that job, with the table's "cheapest start" under it.
 *
 * The Markdown table stays the only source of jobs, guides and access facts
 * (as GuideChooser's comment says it should): this reads the table it wraps
 * and groups its rows by the page each links to. Counts are coverage, not a
 * ranking; the order is the table's.
 *
 * 2026-11-11 (tools §4.6): each guide row ends with the tools it has a guide
 * for, as logo and name links (the guided-tool list the tool pages are built
 * from), so the index is one click from any guide and shows real tools on
 * its first screen. The fold that repeated the rows as a table ("Compare
 * setup and cost for every route") is gone: it said the same thing twice.
 */

type El = ReactElement<{children?: ReactNode; href?: string; className?: string}>;
const elements = (children: ReactNode): El[] => Children.toArray(children).filter(isValidElement) as El[];

/** The page a link opens, without its section or the site's base path:
 * "/docs/tools/editors" (an MDX link arrives resolved, base path included). */
function pageOf(href: string, base: string): string {
  const path = href.split('#')[0]!.replace(/\/$/, '');
  return base && path.startsWith(`${base}/`) ? path.slice(base.length) : path;
}

/** The first link element inside a table cell. */
function linkIn(node: ReactNode): El | null {
  for (const child of elements(node)) {
    if (child.props.href) return child;
    const inner = linkIn(child.props.children);
    if (inner) return inner;
  }
  return null;
}

/** Entries the shelves a page hosts hold today (null when it hosts none). */
function countFor(page: string): number | null {
  let total = 0;
  let found = false;
  for (const [key, path] of Object.entries(sectionPages)) {
    if (path.replace(/\/$/, '') !== page) continue;
    const summary = summaries[key];
    if (summary && typeof summary.count === 'number') {
      total += summary.count;
      found = true;
    }
  }
  return found ? total : null;
}

interface Job {
  link: El;
  job: ReactNode;
  start: ReactNode;
}

interface Guide {
  page: string;
  name: ReactNode;
  href: string;
  where: ReactNode;
  jobs: Job[];
}

export default function JobChooser({children, noun = 'tools'}: {children: ReactNode; noun?: string}): ReactNode {
  const base = useDocusaurusContext().siteConfig.baseUrl.replace(/\/$/, '');
  const table = elements(children).find((child) =>
    elements(child.props.children).some((section) => section.type === 'tbody'),
  );
  const body = table && elements(table.props.children).find((section) => section.type === 'tbody');
  const rows = body ? elements(body.props.children).filter((row) => row.type === 'tr') : [];
  const guides: Guide[] = [];
  for (const row of rows) {
    const cells = elements(row.props.children);
    const link = linkIn(cells[1]?.props.children);
    if (!link?.props.href) continue;
    const page = pageOf(link.props.href, base);
    let guide = guides.find((candidate) => candidate.page === page);
    if (!guide) {
      guide = {page, name: link.props.children, href: page, where: cells[2]?.props.children, jobs: []};
      guides.push(guide);
    }
    guide.jobs.push({link, job: cells[0]?.props.children, start: cells[3]?.props.children});
  }
  if (!guides.length) return children;
  return (
    <div className={styles.chooser} data-job-chooser="">
      <ul className={styles.guides}>
        {guides.map((guide) => {
          const count = countFor(guide.page);
          const tools = guidedTools.filter((tool) => tool.href.startsWith(`${guide.page}/`));
          return (
            <li key={guide.page} className={styles.guide}>
              <div className={styles.about}>
                <Link to={guide.href} className={styles.name}>
                  {guide.name}
                </Link>
                <p className={styles.meta}>
                  {count !== null ? (
                    <span className={styles.count}>{`${count.toLocaleString('en-US')} ${noun}`}</span>
                  ) : null}
                  {guide.where ? <span className={styles.where}>{guide.where}</span> : null}
                </p>
              </div>
              <ul className={styles.jobs}>
                {guide.jobs.map((job, index) => (
                  <li key={index} className={styles.job}>
                    {/* The row's own link, to the guide or its section, with
                        the job as its words. */}
                    {cloneElement(job.link, {className: styles.jobLink, children: job.job})}
                    {job.start ? (
                      <p className={styles.start}>
                        <span className={styles.startLabel}>Cheapest start:</span> {job.start}
                      </p>
                    ) : null}
                  </li>
                ))}
                {tools.length ? (
                  <li className={styles.tools}>
                    <span className={styles.toolsLabel}>Guides:</span>
                    <ul aria-label={`Tool guides in ${typeof guide.name === 'string' ? guide.name : 'this category'}`}>
                      {tools.map((tool) => (
                        <li key={tool.id}>
                          <Link to={tool.href} className={styles.tool}>
                            <MapPlate logo={tool.logo ?? null} name={tool.label} />
                            <span>{tool.label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : null}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
