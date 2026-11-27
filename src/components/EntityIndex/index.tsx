import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Glyph from '@site/src/components/ToolPage/icons';
import {COST_WORDS, OrgAvatar} from '@site/src/components/EntityPage';
import {costClass} from '@site/src/components/CostLabel';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {compareNamesForRender} from '@site/src/lib/landscapeFilter';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import languageLabels from '@site/src/data/languageLabels.json';
import {recordedDateText} from '@site/plugins/lib/day-words';
// The organizations' own pages' module, so the list and each page share one
// header, one avatar and one measure (src/components/EntityPage).
import styles from '../EntityPage/styles.module.css';

interface EntityIndexRow {
  slug: string;
  name: string;
  path: string;
  identityLine: string;
  /** plugins/entity-pages.js: the registry summary, the reviewed owner logo,
   * how many of each kind we list, and the organization's own first step. */
  summary?: string;
  avatar?: string;
  counts?: {tools: number; learn: number; waysIn: number; others?: number};
  /** Its Start here, with our editors' reason (`recommendedFor`) when they
   * wrote one (plugins/entity-pages.js startReason). */
  startHere?: {title: string; permalink: string; reason?: string; reviewed?: string};
  costCounts?: {key: string; count: number}[];
  languages?: {top: {code: string; count: number}[]; more: number};
}

const LANGUAGE_NAMES: Record<string, string> = {...(languageLabels as Record<string, string>), ...(languageEndonyms as Record<string, string>)};

/** What its listings cost, as the organization page's bar, small: the
 * six words, coloured by CostLabel's four classes (round 3), and what the
 * bar counts — its own listings, not the courses by others about its tools
 * that "to learn from" includes (GitHub: 60, beside 13 + 47 + 16 = 76),
 * printed where the two differ. */
function MiniCost({rows, name, others}: {rows: {key: string; count: number}[]; name: string; others: number}): ReactNode {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (!total) return null;
  const words = rows.map((row) => `${COST_WORDS[row.key] ?? row.key} ${row.count}`).join(', ');
  const scope = `Counts its ${total} own ${total === 1 ? 'listing' : 'listings'}${others ? `, not the ${others} by others about its tools` : ''}`;
  return (
    <div className={styles.miniCost}>
      <span className={styles.miniLabel}>What they cost</span>
      <div className={styles.bar} role="img" aria-label={`What ${name}'s listings cost: ${words} (${scope})`}>
        {rows.map((row) => (
          <span key={row.key} className={styles.barPart} data-cost-class={costClass(row.key)} style={{flexGrow: row.count}} />
        ))}
      </div>
      <span className={styles.miniWords} aria-hidden="true">
        {words}
        {/* Only where the row's counts and the bar's differ (9 of 16 on
            2026-10-27): elsewhere they add up and the line would be noise
            on all sixteen rows. The bar's label always says it. */}
        {others ? (
          <span className={styles.miniScope} data-org-cost-scope="">
            {scope}.
          </span>
        ) : null}
      </span>
    </div>
  );
}

export interface EntityIndexData {
  entities: EntityIndexRow[];
}

function Section({id, title, children}: {id: string; title: string; children: ReactNode}): ReactNode {
  useBrokenLinks().collectAnchor(id);
  return (
    <section className={styles.indexSection} aria-labelledby={id}>
      <h2 id={id} className={styles.listTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * /made-by as GitHub's list of organizations (2026-10-26): each one's
 * avatar, name and what it makes, then what we list from it and its own
 * first step. It used to be 16 cards that differed only in their numbers
 * (ORG-1) while every organization's summary went unshown. A to Z;
 * nothing is ranked. Each row, on a wide screen, is two columns: what it is,
 * and what we list from it (counts, first step, cost bar, languages).
 */
export default function EntityIndex({data}: {data: EntityIndexData}): ReactNode {
  // A to Z: the registry's order (OpenAI, Google, Microsoft … GitLab) read
  // as a ranking (refinement fix 10).
  // compareNamesForRender, not localeCompare: the same order in Node and in
  // every browser, so hydration keeps the server's list.
  const sorted = [...data.entities].sort((a, b) => compareNamesForRender(a.name, b.name));
  return (
    <Layout
      title="Companies & organizations"
      description={`Everything we list from ${data.entities.length} companies and organizations: their tools, courses and programs, our guides to them, and their official links.`}>
      <main className={styles.main}>
        {/* The site's own header on its page frame (round 3, convention 1):
            the h1 at x=104 at 1440, as /materials, its sibling under "More
            to browse" (it was at 152, on Infima's 1200px container). */}
        <PageFrame className={styles.page}>
          <PageHeader
            title="Companies & organizations"
            lead={
              <>
                Who made something shapes what it teaches and what it leaves out. A company guide can be the best
                account of its own product and still never mention a rival. These pages put everything we have
                checked about one organization in one place, so you can read its material knowing whose it is.
              </>
            }
            meta={
              <p>
                We cover {data.entities.length} of them so far, across tools, learning resources and opportunities.
                They are listed A to Z; the order says nothing about size or quality.
              </p>
            }
          />
          <Section id="entity-index-list" title="The organizations, A to Z">
            <ul className={styles.orgList}>
              {sorted.map((entity) => (
                <li key={entity.slug} className={styles.org}>
                  <OrgAvatar src={entity.avatar} name={entity.name} size="small" />
                  <div className={styles.orgText}>
                    {/* What it is and what we list from it, read together (GitHub's
                        organization list: name, description, then one meta line);
                        the right column is the cost bar and the languages. The
                        counts stood in that column before, four lines beside a
                        two-line summary, and left a hole under every summary. */}
                    <div className={styles.orgMain}>
                      <Link to={entity.path} className={styles.orgLink}>
                        {entity.name}
                      </Link>
                      {entity.summary ? <p className={styles.orgSummary}>{entity.summary}</p> : null}
                      {entity.counts ? (
                        <ul className={styles.meta} aria-label={`What we list from ${entity.name}`}>
                          <li>
                            <Glyph name="repo" className={styles.glyph} />
                            {plural(entity.counts.tools, 'tool', 'tools')}
                          </li>
                          <li>
                            <Glyph name="cap" className={styles.glyph} />
                            {entity.counts.learn} to learn from
                          </li>
                          <li>
                            <Glyph name="key" className={styles.glyph} />
                            {plural(entity.counts.waysIn, 'open way in', 'open ways in')}
                          </li>
                        </ul>
                      ) : (
                        <span className={styles.orgLine}>{entity.identityLine}</span>
                      )}
                      {entity.startHere ? (
                        <p className={styles.orgStart} data-org-start="">
                          <Glyph name="play" className={styles.glyph} />
                          <span>
                            Suggested starting point: <Link to={entity.startHere.permalink}>{entity.startHere.title}</Link>
                            {/* Our editors' reason, where they wrote one; one
                                muted line, never invented (convention 9). */}
                            {entity.startHere.reason ? (
                              <span className={styles.orgStartReason} data-org-start-reason="">
                                Recommended for: {entity.startHere.reason}
                              </span>
                            ) : null}
                            {entity.startHere.reason && entity.startHere.reviewed ? (
                              <span className={styles.orgStartReviewed} data-org-reviewed="">
                                Reviewed <time dateTime={entity.startHere.reviewed}>{recordedDateText(entity.startHere.reviewed)}</time>
                              </span>
                            ) : null}
                          </span>
                        </p>
                      ) : null}
                    </div>
                    <div className={styles.orgFacts}>
                    {entity.costCounts?.length ? <MiniCost rows={entity.costCounts} name={entity.name} others={entity.counts?.others ?? 0} /> : null}
                    {entity.languages && entity.languages.top.length > 1 ? (
                      <p className={styles.orgLangs}>
                        <span className={styles.miniLabel}>Its learning in</span>{' '}
                        {entity.languages.top.map((row, index) => (
                          <span key={row.code} lang={row.code}>
                            {index ? ', ' : ''}
                            {LANGUAGE_NAMES[row.code] ?? row.code}
                          </span>
                        ))}
                        {entity.languages.more ? ` and ${entity.languages.more} more` : null}
                      </p>
                    ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
          <Section id="entity-index-verify" title="How these pages are assembled">
            <p className={styles.prose}>
              We find what belongs on each page in two ways: links from our pages to its entries, and web addresses on
              the organization&apos;s own sites. So we may miss a page that only mentions an organization by name, but
              nothing is listed by guesswork. Each date is the day we read the source. The list is in alphabetical order
              and ranks nothing. Being listed here isn&apos;t a recommendation.{' '}
              <Link to="/docs/start-here/how-we-verify">How we verify what is here</Link>.
            </p>
          </Section>
          <Section id="entity-index-elsewhere" title="Looking for something else?">
            <p className={styles.prose}>
              Browse tools and resources on <Link to="/landscape">the Landscape</Link>, courses and guides on{' '}
              <Link to="/learning">the Learning map</Link>, and people who publish about this work in{' '}
              <Link to="/people">People to follow</Link>.
            </p>
          </Section>
        </PageFrame>
      </main>
    </Layout>
  );
}
