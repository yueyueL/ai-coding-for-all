/**
 * /opportunity-navigator/for/<audience> — everything free or low-cost for one
 * group, by what you receive (discovery round, 2026-10-30; DESIGN.md
 * "Opportunity Navigator" 2). Registered by plugins/opportunity-pages.js with
 * its rows as route data, so the page is server-rendered: every offer and its
 * open state are in the HTML.
 *
 * The group owns the header: "For students", one plain sentence about how
 * this group claims offers, and how many there are. Then OfferBrowser: who
 * and where you are, "How it works for students" (the group's own guide
 * pages, its starting points, the kinds), the starts as rows, two optional
 * refinements, the kinds, and one link to the offers open to anyone.
 */
import {useCallback, useEffect, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import PageHeader, {PageFrame} from '@site/src/components/PageHeader';
import {readerToday} from '@site/src/lib/datePassed';
import {AUDIENCES, audienceStarts} from '@site/plugins/lib/opportunity-audiences';
import OfferBrowser, {audienceDoor} from '@site/src/components/OpportunityViews/OfferBrowser';
import {useRefine} from '@site/src/components/OpportunityViews/useRefine';
import {type Kind, type Offer, type ShelfGroups, type Start} from '@site/src/components/OpportunityViews/model';
import styles from '@site/src/components/OpportunityViews/styles.module.css';

export interface AudienceData {
  audience: string;
  rows: Offer[];
  /** The group's own guide pages (plugins/lib/opportunity-audiences.js AUDIENCE_GUIDES). */
  guides: {to: string; title: string}[];
  /** Other Navigator answers the group needs (students). */
  needs: string[];
  /** How many offers need no status: one link, not rows. */
  anyone: number;
  shelves: ShelfGroups;
  kinds: Kind[];
}

/** How each group claims offers, in one plain sentence (the shelves' own
 * notes, said as a person would). */
export function audienceNote(key: string): string {
  switch (key) {
    case 'students':
      return translate({
        id: 'oppNav.audience.note.students',
        message: 'There is no single student bundle: you claim each offer on its own, usually with a school email or proof that you are enrolled.',
      });
    case 'educators':
      return translate({
        id: 'oppNav.audience.note.educators',
        message: 'Most need a school email or proof that you teach; some are claimed by the school itself.',
      });
    case 'researchers':
      return translate({
        id: 'oppNav.audience.note.researchers',
        message: 'Most expect an academic or research affiliation, and many ask for a short project proposal.',
      });
    case 'oss-maintainers':
      return translate({
        id: 'oppNav.audience.note.ossMaintainers',
        message: 'Most are granted to the project, not to you: usually a public repository, an open license and active maintainers.',
      });
    case 'startups':
      return translate({
        id: 'oppNav.audience.note.startups',
        message: 'Who you are decides eligibility; the bill decides which program. Many need investor or partner backing.',
      });
    case 'nonprofits':
      return translate({
        id: 'oppNav.audience.note.nonprofits',
        message: 'For registered nonprofits and charities; some discount a paid plan rather than making it free.',
      });
    case 'anyone':
      return translate({
        id: 'oppNav.audience.note.anyone',
        message: 'No school, employer or project needed. Country, age and account limits still apply; each offer says which.',
      });
    case 'young-people':
      return translate({
        id: 'oppNav.audience.note.youngPeople',
        message: 'Made for school pupils or for an age range; each states its own.',
      });
    case 'recent-graduates':
      return translate({
        id: 'oppNav.audience.note.recentGraduates',
        message: 'Each sets its own window after you graduate.',
      });
    case 'women-and-gender-minorities':
      return translate({
        id: 'oppNav.audience.note.women',
        message: 'Each program says in its own words who it is for.',
      });
    case 'organisations':
      return translate({
        id: 'oppNav.audience.note.organisations',
        message: 'A registered company or institution applies, not a person.',
      });
    case 'public-servants':
      return translate({
        id: 'oppNav.audience.note.publicServants',
        message: 'For people who work for a government or public body; almost all are for one country.',
      });
    default:
      return '';
  }
}

export function audienceTitle(key: string): string {
  const audience = AUDIENCES.find((entry) => entry.key === key);
  return translate({id: `oppNav.audience.title.${key}`, message: audience?.title ?? key});
}

/** "for students", as "How it works for students" says it: the page's
 * title with its first letter lowered. */
function groupWords(key: string): string {
  const title = audienceTitle(key);
  return title.charAt(0).toLowerCase() + title.slice(1);
}

export {audienceDoor};

export default function OpportunityAudience({data}: {data: AudienceData}): ReactNode {
  const {refine, ready, update} = useRefine();
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const startsFor = useCallback(
    (rows: Offer[], options: {today: string | null; region: string}): Start[] =>
      audienceStarts(rows, data.audience, data.shelves, options) as Start[],
    [data.audience, data.shelves],
  );
  const title = audienceTitle(data.audience);
  return (
    <Layout
      title={translate({id: 'oppNav.audience.meta.title', message: '{title} — Opportunity Navigator'}, {title})}
      description={audienceNote(data.audience)}>
      <main className={styles.main}>
        <PageFrame>
          <PageHeader
            id="navigator-results"
            kicker={
              <Link to="/opportunity-navigator" className={styles.back}>
                <span aria-hidden="true">‹ </span>
                <Translate id="oppNav.back">All groups</Translate>
              </Link>
            }
            title={title}
            lead={audienceNote(data.audience)}
            meta={
              <p>
                <Translate id="oppNav.audience.meta.v2" values={{count: data.rows.length.toLocaleString('en-US')}}>
                  {'{count} offers, each checked on the provider’s own page.'}
                </Translate>
              </p>
            }
          />
          <OfferBrowser
            rows={data.rows}
            guide={data.audience === 'anyone' ? undefined : {group: groupWords(data.audience), guides: data.guides, needs: data.needs}}
            anyoneCount={data.anyone}
            kinds={data.kinds}
            audience={data.audience}
            startsFor={startsFor}
            refine={refine}
            update={update}
            ready={ready}
            today={today}
          />
          <p className={styles.afterList}>
            <Translate id="oppNav.audience.after">
              Every offer here is free or low-cost, and checked on the provider’s own page. Paid programs, ones marked
              “Cost unknown” and ones no longer offered are on the Landscape.
            </Translate>{' '}
            <Link to="/landscape#opportunities">
              <Translate id="oppNav.results.browseInventory">see every opportunity on the Landscape</Translate>
            </Link>
          </p>
        </PageFrame>
      </main>
    </Layout>
  );
}
