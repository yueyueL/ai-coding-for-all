import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import rawTagCounts from '@generated/materials-index/default/tag-counts.json';
// Derived, never typed by hand. This sentence used to say "six pages" and the
// registry had grown to 16 without anyone noticing, because prose carrying a
// count has no gate that can check it. 532 bytes gzip buys a number that
// cannot go stale.
import entityIndex from '@generated/entity-pages/default/entity-index.json';
import styles from './materials.module.css';

const tagCounts = rawTagCounts as Record<string, number>;
// How many tags our pages carry, for the header's facts line: derived from
// the same counts the links use, so it cannot drift either.
const tagTotal = Object.keys(tagCounts).length;

interface LinkItem {
  to: string;
  label: ReactNode;
}

/**
 * Pull the tag slug back out of a browse link, so a count comes from the link
 * itself rather than from a parallel list that would drift out of sync.
 */
function tagSlug(to: string): string | null {
  const match = to.match(/^\/docs\/tags\/([^/?#]+)$/);
  return match === null ? null : match[1];
}

function FacetLinks({items}: {items: LinkItem[]}): ReactNode {
  // Counts let the reader see how big a slice is before committing to a click.
  // "Free" leading to 259 items was a cliff largely because nothing said so
  // beforehand; the number also tells you the shape of the catalog as you browse.
  return (
    <ul className={styles.linkGroup} role="list">
      {items.map((item) => {
        const slug = tagSlug(item.to);
        const count = slug === null ? undefined : tagCounts[slug];
        return (
          <li key={item.to}>
            <Link to={item.to}>
              <span>{item.label}</span>
              <span className={styles.facetMeta}>
                {count !== undefined && (
                  <span className={styles.facetCount}>
                    <Translate id="materials.facet.count" values={{count}}>
                      {'{count} pages'}
                    </Translate>
                  </span>
                )}
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BrowseByFit(): ReactNode {
  const levels: LinkItem[] = [
    {
      to: '/docs/tags/newcomer',
      label: <Translate id="resourceMeta.level.newcomer">Newcomer</Translate>,
    },
    {
      to: '/docs/tags/intermediate',
      label: (
        <Translate id="resourceMeta.level.intermediate">Intermediate</Translate>
      ),
    },
    {
      to: '/docs/tags/advanced',
      label: <Translate id="resourceMeta.level.advanced">Advanced</Translate>,
    },
  ];
  const costs: LinkItem[] = [
    {
      to: '/docs/tags/free',
      label: <Translate id="resourceMeta.cost.free">Free</Translate>,
    },
    {
      to: '/docs/tags/free-tier',
      label: <Translate id="resourceMeta.cost.freeTier">Free tier</Translate>,
    },
    {
      to: '/docs/tags/freemium',
      label: <Translate id="resourceMeta.cost.freemium">Freemium</Translate>,
    },
    {
      to: '/docs/tags/student',
      label: (
        <Translate id="resourceMeta.cost.student">Student offer</Translate>
      ),
    },
    {
      to: '/docs/tags/paid',
      label: <Translate id="resourceMeta.cost.paid">Paid</Translate>,
    },
    {
      to: '/docs/tags/unknown',
      label: (
        <Translate id="resourceMeta.cost.unknown">Cost unknown</Translate>
      ),
    },
  ];

  // Format and provenance, added 2026-07-25. Both are real tags rather than
  // curated pages, which is deliberate: FacetLinks derives a count from any
  // /docs/tags/<slug> link, so a tag route reports its own size and cannot
  // drift from the catalog. Five hand-written "Made by" columns across the site
  // demonstrated the alternative.
  const formats: LinkItem[] = [
    {
      to: '/docs/learn/collections/hands-on-activities',
      label: (
        <Translate id="materials.format.activities">
          Choose one hands-on activity
        </Translate>
      ),
    },
    {
      to: '/docs/tags/video',
      label: <Translate id="materials.format.video">Watch it</Translate>,
    },
    {
      to: '/docs/tags/reading',
      label: <Translate id="materials.format.reading">Read it</Translate>,
    },
    {
      to: '/docs/tags/interactive',
      label: (
        <Translate id="materials.format.interactive">
          Do it — exercises, notebooks, tools
        </Translate>
      ),
    },
  ];
  const provenance: LinkItem[] = [
    {
      to: '/docs/tags/by-university',
      label: (
        <Translate id="materials.provenance.university">
          A university
        </Translate>
      ),
    },
    {
      to: '/docs/tags/university-courses',
      label: (
        <Translate id="materials.provenance.universityCourses">
          University courses you can start without admission
        </Translate>
      ),
    },
    {
      to: '/docs/tags/by-government',
      label: (
        <Translate id="materials.provenance.government">
          A government program
        </Translate>
      ),
    },
    // The WHERE axis, honest since 2026-08-04. The old two rows here were
    // 'by-community' (48 pages: Karpathy, freeCodeCamp, W3C and Reddit in one
    // drawer) and 'by-vendor' (a tool company and a course company were the
    // same thing). Five rows now say what a reader actually distinguishes.
    {
      to: '/docs/tags/by-product-company',
      label: (
        <Translate id="materials.provenance.productCompany">
          A company, about its own tools
        </Translate>
      ),
    },
    {
      to: '/docs/tags/by-commercial-publisher',
      label: (
        <Translate id="materials.provenance.commercialPublisher">
          A commercial course or content publisher
        </Translate>
      ),
    },
    {
      to: '/docs/tags/by-nonprofit',
      label: (
        <Translate id="materials.provenance.nonprofit">
          A nonprofit or foundation
        </Translate>
      ),
    },
    {
      to: '/docs/tags/by-open-project',
      label: (
        <Translate id="materials.provenance.openProject">
          An open-source or volunteer project
        </Translate>
      ),
    },
    {
      to: '/docs/tags/by-individual',
      label: (
        <Translate id="materials.provenance.individual">
          An individual creator
        </Translate>
      ),
    },
  ];

  return (
    <section className={styles.section} aria-labelledby="browse-by-fit">
      <Heading as="h2" id="browse-by-fit">
        <Translate id="materials.fit.heading">Browse by fit</Translate>
      </Heading>
      <p className={styles.sectionIntro}>
        <Translate id="materials.fit.intro">
          Start from your experience or budget. For a device, connection,
          language or age barrier, use
        </Translate>{' '}
        <Link to="/docs/learn/collections">
          <Translate id="materials.fit.constraints">the guides by situation</Translate>
        </Link>
        .
      </p>
      <div className={styles.facetGrid}>
        <div>
          <Heading as="h3">
            <Translate id="home.levels.heading">Find your level</Translate>
          </Heading>
          <p className={styles.facetHint}>
            <Translate id="materials.levels.intro">
              Each level says what a page assumes. Newcomer pages need no coding
              background; advanced ones are for working developers.
            </Translate>
          </p>
          <FacetLinks items={levels} />
        </div>
        <div>
          <Heading as="h3">
            <Translate id="materials.cost.heading">Browse by cost</Translate>
          </Heading>
          <p className={styles.facetHint}>
            <Translate id="materials.cost.intro">
              Choose what fits your budget. A page about something that isn’t
              free explains the cheapest legitimate way in.
            </Translate>
          </p>
          <FacetLinks items={costs} />
        </div>
        <div>
          <Heading as="h3">
            <Translate id="materials.format.heading">
              Browse by what you’ll be doing
            </Translate>
          </Heading>
          <p className={styles.facetHint}>
            <Translate id="materials.format.intro">
              Some people learn by watching, some by reading, some only by
              doing. None of those is the beginner option.
            </Translate>
          </p>
          <FacetLinks items={formats} />
        </div>
        <div>
          <Heading as="h3">
            <Translate id="materials.provenance.heading">
              Browse by who made it
            </Translate>
          </Heading>
          <div>
            <p className={styles.facetHint}>
              <Translate id="materials.provenance.intro">
                Who made something shapes its point of view. This label names the
                publisher, not whether the resource is free, paid, independent,
                or better than alternatives. A company guide can be the best
                account of its own product and still omit rivals.
              </Translate>
            </p>
            <p className={styles.facetHint}>
              <Link to="/made-by">Companies &amp; organizations</Link>
              {' — '}
              {entityIndex.entities.length} pages, one per organization, with
              what we list from it, the guides that mention it and its official
              links.
            </p>
          </div>
          <FacetLinks items={provenance} />
        </div>
      </div>
    </section>
  );
}

function BrowseByTopic(): ReactNode {
  const topics: LinkItem[] = [
    {
      to: '/docs/tags/courses',
      label: <Translate id="materials.topic.courses">Courses</Translate>,
    },
    {
      to: '/docs/tags/tools',
      label: <Translate id="materials.topic.tools">Tools</Translate>,
    },
    {
      to: '/docs/tags/guides',
      label: <Translate id="materials.topic.guides">Guides</Translate>,
    },
    {
      to: '/docs/tags/research',
      label: (
        <Translate id="materials.topic.research">Research &amp; evidence</Translate>
      ),
    },
    {
      to: '/docs/tags/evals',
      label: (
        <Translate id="materials.topic.evals">
          AI evals &amp; observability
        </Translate>
      ),
    },
    {
      to: '/docs/tags/architecture',
      label: (
        <Translate id="materials.topic.architecture">
          AI product architecture
        </Translate>
      ),
    },
    {
      to: '/docs/tags/retrieval',
      label: (
        <Translate id="materials.topic.retrieval">
          Retrieval &amp; grounded answers
        </Translate>
      ),
    },
    {
      to: '/docs/tags/data',
      label: (
        <Translate id="materials.topic.data">Project data &amp; APIs</Translate>
      ),
    },
    {
      to: '/docs/tags/documentation',
      label: (
        <Translate id="materials.topic.documentation">Documentation</Translate>
      ),
    },
    {
      to: '/docs/tags/practice',
      label: <Translate id="materials.topic.practice">Practice platforms</Translate>,
    },
    {
      to: '/docs/tags/forums',
      label: <Translate id="materials.topic.forums">Forums &amp; Q&amp;A</Translate>,
    },
    {
      to: '/docs/tags/media',
      label: (
        <Translate id="materials.topic.media">Books, video, podcasts &amp; newsletters</Translate>
      ),
    },
    {
      to: '/docs/tags/prompting',
      label: <Translate id="materials.topic.prompting">Prompting</Translate>,
    },
    {
      to: '/docs/tags/credits',
      label: (
        <Translate id="materials.topic.credits">Cloud &amp; AI credits</Translate>
      ),
    },
    {
      to: '/docs/tags/scholarships',
      label: (
        <Translate id="materials.topic.scholarships">
          Scholarships &amp; aid
        </Translate>
      ),
    },
    {
      to: '/docs/tags/internships',
      label: (
        <Translate id="materials.topic.internships">
          Internships &amp; programs
        </Translate>
      ),
    },
    {
      to: '/docs/tags/careers',
      label: <Translate id="materials.topic.careers">Careers &amp; study</Translate>,
    },
    {
      to: '/docs/tags/low-bandwidth',
      label: (
        <Translate id="materials.topic.lowBandwidth">Low bandwidth</Translate>
      ),
    },
    {
      to: '/docs/tags/community',
      label: <Translate id="materials.topic.community">Community</Translate>,
    },
    {
      to: '/docs/tags/francophone-mena',
      label: (
        <Translate id="materials.topic.francophoneMena">
          French &amp; Arabic learning
        </Translate>
      ),
    },
    {
      to: '/docs/tags/inclusion',
      label: (
        <Translate id="materials.topic.inclusion">
          Women &amp; underrepresented groups
        </Translate>
      ),
    },
    {
      to: '/docs/tags/ai-free-tier',
      label: (
        <Translate id="materials.topic.aiFreeTier">
          AI tool free tiers
        </Translate>
      ),
    },
    {
      to: '/docs/tags/accessibility',
      label: (
        <Translate id="materials.topic.accessibility">
          Accessibility
        </Translate>
      ),
    },
  ];

  return (
    <section className={styles.section} aria-labelledby="browse-by-topic">
      <Heading as="h2" id="browse-by-topic">
        <Translate id="materials.topics.heading">
          Browse by material type or need
        </Translate>
      </Heading>
      <p className={styles.sectionIntro}>
        <Translate id="materials.topics.intro">
          These use the same topic labels everywhere on the site, so each one
          can find matches in more than one section.
        </Translate>
      </p>
      <ul className={styles.chipList} role="list">
        {topics.map((topic) => {
          const slug = tagSlug(topic.to);
          const count = slug === null ? undefined : tagCounts[slug];
          return (
            <li key={topic.to}>
              <Link to={topic.to}>
                {topic.label}
                {count !== undefined && (
                  <span className={styles.chipCount}>
                    <Translate id="materials.facet.count" values={{count}}>
                      {'{count} pages'}
                    </Translate>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Subfolder display order per section; folders not listed here are appended
// alphabetically with a humanized name, so new folders still render.
export default function Materials(): ReactNode {
  // Trimmed 2026-09-23 to the one job no other page does: browsing the pages
  // THIS site wrote by level, cost, format, publisher and topic. It used to
  // open with the homepage's search box and five question rows (copied, by
  // its own comment, from the homepage), a "whole field" section still
  // describing solid and dashed tiles, and a constraint list that
  // /docs/learn/collections owns — under an "All materials" title that
  // promised the catalogue it does not hold.
  return (
    <Layout
      title={translate({
        id: 'materials.meta.title',
        message: 'Browse our pages by tag',
      })}
      description={translate({
        id: 'materials.meta.description',
        message:
          'Every guide, tutorial and lesson we wrote, by level, cost, format, publisher and topic.',
      })}>
      <main className={styles.main}>
        {/* The site's own header on its page frame (round 3, convention 1;
            it was a grey band with a 48px clamp h1 and a muted lead). */}
        <PageFrame>
          <PageHeader
            title={<Translate id="materials.title.v2">Browse our pages by tag</Translate>}
            lead={
              <>
                <Translate id="materials.intro.v2">
                  Every guide, tutorial and lesson we wrote, by level, cost,
                  format, publisher and topic. For tools, courses, programs and
                  people from elsewhere, use
                </Translate>{' '}
                <Link to="/landscape">
                  <Translate id="materials.intro.landscape">the Landscape</Translate>
                </Link>
                ,{' '}
                <Link to="/learning">
                  <Translate id="materials.intro.learning">the Learning map</Translate>
                </Link>{' '}
                <Translate id="materials.intro.and">or</Translate>{' '}
                <Link to="/people">
                  <Translate id="materials.intro.people">People to follow</Translate>
                </Link>
                .
              </>
            }
            meta={
              <p>
                <Translate id="materials.facts" values={{count: tagTotal}}>
                  {'{count} tags across our pages. A page can carry several, so the counts overlap.'}
                </Translate>{' '}
                <Link to="/docs/tags">
                  <Translate id="materials.facts.allTags">All tags</Translate>
                </Link>
              </p>
            }
          />
          <div className={styles.content}>
            <BrowseByFit />
            <BrowseByTopic />
          </div>
        </PageFrame>
      </main>
    </Layout>
  );
}
