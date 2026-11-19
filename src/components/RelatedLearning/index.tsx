import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

interface RelatedLearningProps {
  docId: string;
  tags?: string[];
}

interface LearningLink {
  to: string;
  label: ReactNode;
}

// The opportunity sections where the reader's next step is an application:
// a selection panel reads what they send. The honest-application workbook is
// written for exactly that — eligibility, capacity, evidence per claim, the
// programme's AI rules — and the other sections (credits, compute, free
// training, communities, student plans) mostly ask for a sign-up, not a case.
const APPLICATION_SECTIONS = new Set([
  'fellowships-mentorships',
  'competitions-hackathons',
  'funding-grants',
]);

/**
 * Gives every external resource a route back into the site's teaching
 * material. The mapping uses existing taxonomy and document location, so
 * contributors do not have to maintain another front-matter field.
 *
 * OPPORTUNITIES ARE NOT RESOURCES, and until 2026-09-18 this treated them as
 * if they were. A fellowship page got "Put this resource into a learning path"
 * pointing at the top of a long page, and one tagged `research` — MATS, the
 * TPU Research Cloud, two PhD fellowships — was told to "Put this study into
 * the evidence synthesis": a programme is not a study. An opportunity now gets
 * what a reader needs before applying to one: the learning-paths section on
 * public proof (its own heading, so the link lands on the paragraph that
 * answers the question), and for the sections that are applications, the
 * workbook for writing one honestly. Both targets are checked by the build's
 * broken-link and broken-anchor gates.
 */
export default function RelatedLearning({
  docId,
  tags = [],
}: RelatedLearningProps): ReactNode {
  const tagSet = new Set(tags);
  const links: LearningLink[] = [];
  // Free training is filed under Opportunities, but its pages are courses:
  // Per Scholas, CodeYourFuture, Coursera Financial Aid, a library's free
  // LinkedIn Learning — something to study, not something to apply to with a
  // case. The preparation branch below told those readers "This entry
  // describes an opportunity, not something to study", which is false for
  // them, and took away the learning-path link they had. So the section
  // keeps the course behaviour it had before 2026-09-18: the resource
  // wording, and "Put this resource into a learning path" whatever its tags,
  // as the old `|| docId.startsWith('opportunities/')` gave it.
  const freeTraining = docId.startsWith('opportunities/free-training/');
  const opportunity = docId.startsWith('opportunities/') && !freeTraining;

  if (opportunity) {
    links.push({
      to: '/docs/handbook/grow/learning-paths#public-proof-and-opportunity',
      label: (
        <Translate id="relatedLearning.link.opportunityPreparation.v2">
          Build public proof of what you can do
        </Translate>
      ),
    });
    if (APPLICATION_SECTIONS.has(docId.split('/')[1] ?? '')) {
      links.push({
        to: '/docs/tutorials/share/prepare-an-honest-opportunity-application',
        label: (
          <Translate id="relatedLearning.link.opportunityApplication">
            Prepare an honest application
          </Translate>
        ),
      });
    }
  }

  if (tagSet.has('prompting')) {
    links.push({
      to: '/docs/skills/prompting-and-context#advanced-context',
      label: (
        <Translate id="relatedLearning.link.prompting">
          Learn prompting and context
        </Translate>
      ),
    });
  }

  if ((tagSet.has('courses') || freeTraining) && !opportunity) {
    links.push({
      to: '/docs/handbook/grow/learning-paths',
      label: (
        <Translate id="relatedLearning.link.paths.v2">
          Fit this course into a learning path
        </Translate>
      ),
    });
  }

  if (tagSet.has('tools')) {
    links.push(
      {
        to: '/docs/handbook/understand/the-tool-landscape',
        label: (
          <Translate id="relatedLearning.link.tools">
            Understand the tool landscape
          </Translate>
        ),
      },
      {
        to: '/docs/handbook/practice/verify-everything',
        label: (
          <Translate id="relatedLearning.link.verify">
            Learn how to check AI-generated work
          </Translate>
        ),
      },
    );
  }

  // Studies only. A research FELLOWSHIP carries the same tag and is not a
  // study, so the evidence-synthesis links never reach an opportunity page.
  if (tagSet.has('research') && !opportunity) {
    links.push(
      {
        to: '/docs/handbook/understand/what-the-research-says',
        label: (
          <Translate id="relatedLearning.link.researchSynthesis.v2">
            See how this study fits with other research
          </Translate>
        ),
      },
      {
        to: '/docs/handbook/grow/making-sense-of-benchmarks',
        label: (
          <Translate id="relatedLearning.link.researchMethods.v2">
            Learn to question benchmark claims
          </Translate>
        ),
      },
    );
  }

  if (links.length === 0) {
    links.push({
      to: '/docs/handbook',
      label: (
        <Translate id="relatedLearning.link.handbook">
          Start with the Handbook
        </Translate>
      ),
    });
  }

  const uniqueLinks = links
    .filter(
      (link, index) => links.findIndex((item) => item.to === link.to) === index,
    )
    .slice(0, 2);

  return (
    <section
      className={`${styles.relatedLearning} related-learning`}
      aria-labelledby="related-learning">
      <Heading as="h2" id="related-learning">
        <Translate id="relatedLearning.heading.v2">Keep learning</Translate>
      </Heading>
      <p>
        {opportunity ? (
          <Translate id="relatedLearning.bodyOpportunity.v2">
            Before you apply, these free pages can help you prepare.
          </Translate>
        ) : (
          // Not "This entry helps you choose a resource": the block also ends
          // every tool page (Aider, Claude Code), where "resource" is another
          // pillar, and one of its links can be a Skills page, not the Handbook.
          <Translate id="relatedLearning.body.v2">
            These free guides explain where it fits and how to use it well.
          </Translate>
        )}
      </p>
      <ul>
        {uniqueLinks.map((link) => (
          <li key={link.to}>
            <Link to={link.to}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
