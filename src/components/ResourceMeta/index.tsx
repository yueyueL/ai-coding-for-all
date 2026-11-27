import React, {useEffect, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import entityMakers from '@generated/entity-pages/default/entity-makers.json';
import {MADE_BY_LABELS, MADE_BY_PHRASES} from '@site/plugins/lib/made-by';
import CostLabel from '@site/src/components/CostLabel';
import Glyph, {type GlyphName} from '@site/src/components/ToolPage/icons';
import {entryWho} from './who';
import {datePassed, readerToday} from '@site/src/lib/datePassed';
import {formatDay, recordedDateText, splitRecordedDate} from '@site/plugins/lib/day-words';
import styles from './styles.module.css';

export interface ResourceMetaProps {
  level: string;
  practiceAction?: ReactNode;
  cost?: string;
  /** Front matter `cost_note`: what the cost label means in practice. */
  costNote?: string;
  paidReference?: boolean;
  language?: string;
  access?: string;
  source?: string;
  /** Front matter `homepage`: the thing itself, when `source` (the evidence)
   * is a help article about it. The main button opens it. */
  homepage?: string;
  maturity?: string;
  tutorialStatus?: string;
  last_checked?: string;
  studyDesign?: string;
  publicationStatus?: string;
  studyPopulation?: string;
  /** Front matter `made_by` (plugins/lib/made-by.js vocabulary). */
  madeBy?: string;
  /** The reviewed maker from /made-by, when the page knows it (tool guides:
   * ToolExperience `makers`). Printed instead of the `madeBy` class, so the
   * fact names OpenAI rather than "A product company" (TOOL-7, 2026-10-25). */
  maker?: {label: string; href: string};
  /** Front matter `access_account`: none | free | application. */
  accessAccount?: string;
  /** Front matter `access_status`: open | cohort | deadline | check. */
  accessStatus?: string;
  /** Front matter `access_region`: where it can be used, in the provider's terms. */
  accessRegion?: string;
  /** Front matter `access_region_source`: the page that lists where (a
   * provider's supported-countries page or its terms). Linked beside the
   * region where it is given (tool pages, 2026-10-27). */
  accessRegionSource?: string;
  /** Front matter `access_deadline`, as written (a date or a dated sentence). */
  accessDeadline?: string;
  /** Front matter `access_audience`: who can apply (plugins/lib/audience.js). */
  accessAudience?: string[];
  /** An opportunity (under /docs/opportunities): its decision block says who
   * can apply and where, as Closing soon does; elsewhere "Who can use it". */
  opportunity?: boolean;
}

// Exported so the tag-page badges reuse the same wording a reader has already
// met on the entry itself. A second copy would drift.
export const LEVEL_LABELS: Record<string, () => string> = {
  newcomer: () =>
    translate({id: 'resourceMeta.level.newcomer', message: 'Newcomer'}),
  intermediate: () =>
    translate({id: 'resourceMeta.level.intermediate', message: 'Intermediate'}),
  advanced: () =>
    translate({id: 'resourceMeta.level.advanced', message: 'Advanced'}),
};

// Only the non-default value is printed (see the component note): 235 of 277
// entry pages said "Maturity: Established", which told a reader nothing.
const MATURITY_LABELS: Record<string, () => string> = {
  experimental: () =>
    translate({
      id: 'resourceMeta.maturity.experimental',
      message: 'New & fast-moving',
    }),
};

const TUTORIAL_STATUS_LABELS: Record<string, () => string> = {
  established: () =>
    translate({
      id: 'resourceMeta.tutorialStatus.established',
      message: 'Established',
    }),
  experimental: () =>
    translate({
      id: 'resourceMeta.tutorialStatus.experimental',
      message: 'Experimental — testing incomplete',
    }),
};

const STUDY_DESIGN_LABELS: Record<string, () => string> = {
  'randomized-trial': () =>
    translate({
      id: 'resourceMeta.studyDesign.randomizedTrial',
      message: 'Randomized trial',
    }),
  'field-experiment': () =>
    translate({
      id: 'resourceMeta.studyDesign.fieldExperiment',
      message: 'Randomized field experiment',
    }),
  'deployment-study': () =>
    translate({
      id: 'resourceMeta.studyDesign.deploymentStudy',
      message: 'Classroom deployment study',
    }),
  benchmark: () =>
    translate({
      id: 'resourceMeta.studyDesign.benchmark',
      message: 'Benchmark experiment',
    }),
};

const PUBLICATION_STATUS_LABELS: Record<string, () => string> = {
  'peer-reviewed': () =>
    translate({
      id: 'resourceMeta.publicationStatus.peerReviewed',
      message: 'Peer-reviewed',
    }),
  preprint: () =>
    translate({
      id: 'resourceMeta.publicationStatus.preprint',
      message: 'Preprint — not peer-reviewed',
    }),
};

export const COST_LABELS: Record<string, () => string> = {
  free: () => translate({id: 'resourceMeta.cost.free', message: 'Free'}),
  'free-tier': () =>
    translate({id: 'resourceMeta.cost.freeTier', message: 'Free tier'}),
  freemium: () =>
    translate({id: 'resourceMeta.cost.freemium', message: 'Freemium'}),
  student: () =>
    translate({id: 'resourceMeta.cost.student', message: 'Student offer'}),
  paid: () => translate({id: 'resourceMeta.cost.paid', message: 'Paid'}),
  unknown: () =>
    translate({id: 'resourceMeta.cost.unknown', message: 'Cost unknown'}),
};

// The words every card and the Opportunity Navigator use for the same field
// (plugins/lib/account-words.js), so a reader who met "Free account" on a
// card meets it again here. Typed out, not imported: translate() needs its
// message written in place.
const ACCOUNT_LABELS: Record<string, () => string> = {
  none: () =>
    translate({id: 'resourceMeta.account.none', message: 'No account needed'}),
  free: () =>
    translate({id: 'resourceMeta.account.free', message: 'Free account'}),
  application: () =>
    translate({
      id: 'resourceMeta.account.application',
      message: 'Sign-up or application needed',
    }),
};

// The map's words for access_status: its Availability filter and the chips
// on every tile ("Starts on set dates", "Status unclear"). Until 2026-10-17
// this header said "Intake: Recurring cohorts" over a tile saying "Starts on
// set dates", and ordered a check ("Check current intake") where the tile
// describes one.
const STATUS_LABELS: Record<string, () => string> = {
  open: () => translate({id: 'resourceMeta.status.open', message: 'Open any time'}),
  cohort: () =>
    translate({id: 'resourceMeta.status.cohort', message: 'Starts on set dates'}),
  deadline: () =>
    translate({id: 'resourceMeta.status.deadline', message: 'Has a deadline'}),
  check: () =>
    translate({
      id: 'resourceMeta.status.check',
      message: 'Status unclear',
    }),
};

function sourceHost(source: string): string {
  try {
    return new URL(source).hostname.replace(/^www\./, '');
  } catch {
    return source;
  }
}

/**
 * The language as a fact that fits a fact row, and whether that cut anything.
 *
 * `language` is free text. For 90% of entries it is a word or two ("English",
 * "German and English"); for the rest it is a sentence — AWS Educate's is 140
 * characters — and a sentence in a row of one-word facts is what made the old
 * badge strip unreadable. The row takes the first clause; the whole sentence
 * is printed under "Language details", so nothing the author wrote is lost.
 */
export function shortLanguage(language: string): {short: string; cut: boolean} {
  const text = language.trim();
  if (text.length <= 40) return {short: text, cut: false};
  const match = /;|\s\(|\s—\s|,\s(?=with\b|including\b|plus\b|while\b)/.exec(text);
  if (!match || match.index < 2) return {short: text, cut: false};
  return {short: text.slice(0, match.index).trim(), cut: true};
}

/**
 * The `access` sentence with its `backtick` spans set as code.
 *
 * Front matter is plain text, but five entries (Aider, OpenCode, OpenAI Codex
 * CLI, Inspect AI and Phoenix, 2026-10-16) write the command a reader types in
 * Markdown backticks, and the page printed the backticks: "The documented
 * install is `python -m pip install aider-install`". Set as code, the command
 * reads as something to type, in the monospace the rest of the page uses for
 * commands. Nothing else is parsed: an unpaired backtick stays a character.
 * `access` is the only front-matter field that carries backticks today, so it
 * is the only one read this way; the others still print what they hold.
 */
function withInlineCode(text: string): ReactNode {
  const parts = text.split(/`([^`]+)`/);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    index % 2 === 1 ? <code key={index}>{part}</code> : part,
  );
}

type Fact = {key: string; term: ReactNode; detail: ReactNode; wide?: boolean};

/**
 * The organization whose /made-by page lists this page as its own (its
 * tools, learning, ways in and Start here: plugins/entity-pages.js
 * makersByPage), so "Made by" names it and links back (craft refinement,
 * critique fix 4): AWS Free Tier, the Microsoft course and four other Start
 * here pages said "Made by: A product company" although /made-by had just
 * sent the reader there by name. From the route, which the server and the
 * first client render share.
 */
export function useListedMaker(madeBy?: string): {label: string; href: string} | undefined {
  const {pathname} = useLocation();
  const {siteConfig} = useDocusaurusContext();
  // The page's own class decides first, as on the map cards (MapTile/maker):
  // every registry organization is a company, and Ollama's page lists our
  // own guide "Choosing an open coding model" (made_by: open-project).
  if (madeBy !== 'product-company') return undefined;
  const base = siteConfig.baseUrl.replace(/\/$/, '');
  const path = (pathname.startsWith(base) ? pathname.slice(base.length) : pathname).replace(/\/$/, '');
  const slug = (entityMakers.pages as Record<string, string>)[path];
  // The maker's own name ("Anthropic") where the page title says more.
  const name = slug ? (entityMakers as {makers?: Record<string, string>}).makers?.[slug] ?? (entityMakers.orgs as Record<string, string>)[slug] : undefined;
  return slug && name ? {label: name, href: `/made-by/${slug}`} : undefined;
}

/**
 * The entry header: what a reader acts on, directly under the title.
 *
 * Rendered by the DocItem/Content theme wrapper, inside the page header, for
 * every doc whose front matter has a `level`. Three parts, in the order of
 * the map cards (fact strip, then the primary action, then the prose):
 *
 *   1. FACTS — short, comparable values: cost, account, intake, level,
 *      language, who made it. One row on a laptop, two columns on a phone.
 *   2. SOURCE — for an entry with a `source`: the official page as the one
 *      primary action, with the date access was checked and a link to what
 *      that date covers. Before the sentences, not after them: an access
 *      paragraph runs to 1,136 characters, and after it the official link
 *      fell below the first phone screen on Claude Code and AWS Educate.
 *   3. DETAILS — the sentences the facts cannot hold: what the cost means in
 *      practice (`cost_note`), how to get it (`access`), where it applies,
 *      the deadline, the language in full.
 *
 * WHY AT THE TOP (2026-09-24). This used to be split: badges above the body,
 * provenance and the access paragraph after it, on the reasoning that the
 * provenance should follow the claim. Measured on a 390px phone, that put the
 * official link, the check date and the price 54-81% of the way down the page
 * (CS50x at 2,640 of 4,443px; Claude Code at 8,279 of 10,181), while the top
 * of the page said "Maturity: Established". A reader arriving from search asks
 * "what does it cost, can I use it, where is it" before anything else, so the
 * answers now come first, once. Nothing is printed twice: the access
 * paragraph moved rather than being copied.
 *
 * WHAT CHANGED IN THE VALUES. Level and cost are plain facts, not outline
 * buttons — the tag links they carried are in the tag list at the foot of the
 * page. "Maturity: Established" (235 of 277 entries) is no longer printed;
 * "New & fast-moving" still is, because it is the one value that changes what
 * a reader should expect.
 *
 * SEARCH. The facts and the source row sit inside `.resource-meta`, which the
 * search index ignores (docusaurus.config.ts) — the same labels on 400 pages
 * are noise. The details are outside it and stay searchable, as the access
 * paragraph always was.
 */
export type EntryFact = Fact;

/**
 * The entry's facts and details, as the fact box prints them: shared with the
 * repository-style tool page (src/components/ToolPage), whose About rail sets
 * the same facts as icon rows (2026-10-26). One computation, so the words,
 * the hub-written omissions and the reader-clock deadline rule cannot drift.
 */
export function useEntryFacts({
  practiceAction,
  level,
  cost,
  costNote,
  paidReference,
  language,
  access,
  source,
  homepage,
  maturity,
  tutorialStatus,
  last_checked,
  studyDesign,
  publicationStatus,
  studyPopulation,
  madeBy,
  maker,
  accessAccount,
  accessStatus,
  accessRegion,
  accessRegionSource,
  accessDeadline,
}: ResourceMetaProps): {facts: Fact[]; details: Fact[]; deadlinePassed: boolean; deadlineDay: string | null; hubWritten: boolean} {
  const listedMaker = useListedMaker(madeBy);
  const namedMaker = maker ?? listedMaker;
  const lang = language ? shortLanguage(language) : null;
  // A deadline is judged on the READER's clock, after mount — the rule the
  // map tiles, shelf cards and the Opportunity Navigator already follow
  // (src/lib/datePassed.ts). This page is built once and read for weeks: on
  // 2026-10-16 four entry pages (Oracle ONE, SENACYT Panama, Digital Solution
  // Turkmenistan, the Russian AI Junior Contest) showed a passed deadline
  // beside a primary "Open …" button as if it were current, while the map
  // already marked the same rows "Date passed". `today` is null on the server
  // and in the first client render, so hydration agrees and a reader without
  // JavaScript sees the deadline with the day it was recorded.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  // "2026-10-05 — ONE AI for Business registration …": the day, and the
  // record's own words after it.
  const {date: deadlineDay, rest: deadlineWords} = splitRecordedDate(accessDeadline);
  // The recorded words and the region go with the day, so a deadline the
  // page dates Anywhere on Earth gets datePassed's extra day, as on
  // /closing-soon; the bare day alone could never say so.
  const deadlinePassed = datePassed(
    {lifecycle: accessStatus, lifecycleDate: deadlineDay, lifecycleNote: accessDeadline, access: {region: accessRegion}},
    today,
  );

  // A hub-written page (no `source`: Handbook, Skills, Tutorials, Start here,
  // Help) is the Hub's own free English text, so "Cost: Free" and "Language:
  // English" are true of all of them — 126 of 129 on 2026-10-24 — and told a
  // reader nothing (DOCS-2, DOC-1). Those two are left out there; any other
  // value (a cost, another language) still prints. Entries with a source keep
  // every fact: there the cost and language are the thing being described.
  const hubWritten = !source;
  const facts: Fact[] = [];
  if (cost && !(hubWritten && cost === 'free')) {
    facts.push({
      key: 'cost',
      term: <Translate id="resourceMeta.label.cost">Cost</Translate>,
      detail: COST_LABELS[cost]?.() ?? cost,
    });
  }
  if (paidReference) {
    facts.push({
      key: 'role',
      term: <Translate id="resourceMeta.label.listedAs">Listed as</Translate>,
      detail: (
        <Translate id="resourceMeta.catalogRole.paidReference.v2">
          Paid reference — a free alternative is below
        </Translate>
      ),
      wide: true,
    });
  }
  if (accessAccount && ACCOUNT_LABELS[accessAccount]) {
    facts.push({
      key: 'account',
      term: <Translate id="resourceMeta.label.account">Account</Translate>,
      detail: ACCOUNT_LABELS[accessAccount]!(),
    });
  }
  if (accessStatus && STATUS_LABELS[accessStatus]) {
    facts.push({
      key: 'intake',
      term: <Translate id="resourceMeta.label.availability">Availability</Translate>,
      detail: deadlinePassed
        ? translate({id: 'resourceMeta.status.datePassed', message: 'Date passed'})
        : STATUS_LABELS[accessStatus]!(),
    });
  }
  facts.push({
    key: 'level',
    term: <Translate id="resourceMeta.label.level">Level</Translate>,
    detail: LEVEL_LABELS[level]?.() ?? level,
  });
  if (lang && !(hubWritten && lang.short === 'English' && !lang.cut)) {
    facts.push({
      key: 'language',
      term: <Translate id="resourceMeta.label.language">Language</Translate>,
      detail: lang.short,
    });
  }
  if (namedMaker) {
    facts.push({
      key: 'made-by',
      term: <Translate id="resourceMeta.label.madeBy">Made by</Translate>,
      detail: <Link to={namedMaker.href} data-entry-maker>{namedMaker.label}</Link>,
    });
  } else if (madeBy && (MADE_BY_LABELS as Record<string, string>)[madeBy]) {
    facts.push({
      key: 'made-by',
      term: <Translate id="resourceMeta.label.madeBy">Made by</Translate>,
      detail: (MADE_BY_LABELS as Record<string, string>)[madeBy],
    });
  }
  if (maturity && MATURITY_LABELS[maturity]) {
    facts.push({
      key: 'maturity',
      term: <Translate id="resourceMeta.label.maturity">Maturity</Translate>,
      detail: MATURITY_LABELS[maturity]!(),
    });
  }
  // Both statuses stay in the rendered metadata: validate-build.mjs pins
  // "Tutorial status" with "Established" / "Experimental — testing incomplete".
  if (tutorialStatus) {
    facts.push({
      key: 'tutorial',
      term: (
        <Translate id="resourceMeta.label.tutorialStatus">Tutorial status</Translate>
      ),
      detail: TUTORIAL_STATUS_LABELS[tutorialStatus]?.() ?? tutorialStatus,
    });
  }
  if (studyDesign) {
    facts.push({
      key: 'design',
      term: (
        <Translate id="resourceMeta.label.studyDesign.v2">Study design</Translate>
      ),
      detail: STUDY_DESIGN_LABELS[studyDesign]?.() ?? studyDesign,
    });
  }
  if (publicationStatus) {
    facts.push({
      key: 'publication',
      term: (
        <Translate id="resourceMeta.label.publicationStatus">Publication</Translate>
      ),
      detail:
        PUBLICATION_STATUS_LABELS[publicationStatus]?.() ?? publicationStatus,
    });
  }
  if (!source && last_checked) {
    facts.push({
      key: 'checked',
      term: <Translate id="resourceMeta.label.lastChecked">Last checked</Translate>,
      // Day-month-year words, as every opportunity surface prints a date
      // (round 2, OPP-8); the ISO date stays in dateTime.
      detail: <time dateTime={last_checked}>{recordedDateText(last_checked)}</time>,
    });
  }

  const details: Fact[] = [];
  if (studyPopulation) {
    details.push({
      key: 'population',
      term: (
        <Translate id="resourceMeta.label.studyPopulation">
          Population or test set
        </Translate>
      ),
      detail: studyPopulation,
    });
  }
  if (costNote) {
    details.push({
      key: 'cost-note',
      term: <Translate id="resourceMeta.label.costNote">What it costs</Translate>,
      detail: costNote,
    });
  }
  if (access) {
    details.push({
      key: 'access',
      // "Affordably" over a free offer read as if it cost something
      // (review 2026-11-19).
      term: source || cost === 'free' ? (
        <Translate id="resourceMeta.label.howToGetIt">How to get it</Translate>
      ) : (
        <Translate id="resourceMeta.label.access">How to get it affordably</Translate>
      ),
      detail: withInlineCode(access),
    });
  }
  if (accessRegion) {
    details.push({
      key: 'region',
      term: <Translate id="resourceMeta.label.region">Where</Translate>,
      // The list the region names, where the record gives it, so a reader
      // can check their own country (tool pages, 2026-10-27).
      detail: accessRegionSource ? (
        <>
          {accessRegion}{' '}
          <a href={accessRegionSource} data-region-source="">
            <Translate id="resourceMeta.source" values={{host: sourceHost(accessRegionSource)}}>
              {'Source: {host}'}
            </Translate>
            <span aria-hidden="true"> ↗</span>
          </a>
        </>
      ) : (
        accessRegion
      ),
    });
  }
  if (accessDeadline) {
    details.push({
      key: 'deadline',
      term: <Translate id="resourceMeta.label.deadline">Deadline</Translate>,
      // Passed: the day first, then what the record said about the window,
      // quiet — the notice above the "Open …" button already says what to do.
      detail: deadlinePassed ? (
        <>
          <strong>
            <Translate
              id="resourceMeta.deadline.passedOn"
              values={{date: formatDay(deadlineDay!)}}>
              {'Passed — {date}.'}
            </Translate>
          </strong>
          {deadlineWords ? (
            <span className={styles.recorded}>
              {' '}
              <Translate id="resourceMeta.deadline.recordedThen" values={{words: deadlineWords}}>
                {'As recorded before then: {words}'}
              </Translate>
            </span>
          ) : null}
        </>
      ) : (
        <>
          {recordedDateText(accessDeadline)}
          {/* The day a person read it, so a reader without JavaScript — or
              one reading long after — can judge a date the page cannot. */}
          {deadlineDay && last_checked ? (
            <span className={styles.recorded}>
              {' '}
              <Translate
                id="resourceMeta.deadline.asRecorded"
                values={{date: formatDay(last_checked)}}>
                {'(as recorded on {date})'}
              </Translate>
            </span>
          ) : null}
        </>
      ),
    });
  }
  if (lang?.cut) {
    details.push({
      key: 'language-details',
      term: (
        <Translate id="resourceMeta.label.languageDetails">Language details</Translate>
      ),
      detail: language,
    });
  }

  return {facts, details, deadlinePassed, deadlineDay: deadlineDay ?? null, hubWritten};
}

/**
 * The official page as the one primary action, the date access was checked
 * and what that date covers. Shared by the fact box and the tool page header.
 */
export function OfficialSource({source, homepage, last_checked, className, part = 'both'}: {source: string; homepage?: string; last_checked?: string; className?: string; part?: 'both' | 'button' | 'checked'}): ReactNode {
  // The tool page sets the two halves apart (2026-10-26): the button with the
  // page's other action at the end of the name's row, the check line under
  // the facts it dates. Every other entry keeps them together.
  return (
    <div className={`${styles.sourceRow} resource-meta${className ? ` ${className}` : ''}`}>
      {/* The thing itself when the page records it, and the evidence
          beside the check date: Gemini's button read "Open
          support.google.com" and opened a help article, the last step of
          the free path (newcomer judge S3). */}
      {part === 'checked' ? null : (
      <Link
        className={`button button--primary ${styles.open}`}
        href={homepage ?? source}
        data-entry-official>
        <Translate
          id="resourceMeta.openOfficial"
          values={{host: sourceHost(homepage ?? source)}}>
          {'Open {host}'}
        </Translate>
        <span aria-hidden="true"> ↗</span>
      </Link>
      )}
      {part === 'button' ? null : (
      <p className={styles.checked}>
        {homepage && homepage !== source ? (
          <>
            <a href={source} data-entry-source>
              <Translate id="resourceMeta.source" values={{host: sourceHost(source)}}>
                {'Source: {host}'}
              </Translate>
            </a>
            {' · '}
          </>
        ) : null}
        {last_checked ? (
          <>
            <Translate id="resourceMeta.scope.checked">Access checked</Translate>{' '}
            <time dateTime={last_checked}>{recordedDateText(last_checked)}</time>
          </>
        ) : (
          <Translate id="resourceMeta.scope.noDate">
            Check date not recorded
          </Translate>
        )}
        {' · '}
        {/* Convention 6: "what we check" opens the method page at the
            section that says what the check date covers — what we re-read
            that day, "Checked" vs "Access checked", what an old date means
            (round 3: #check-dates, which replaced the promise's bullet). */}
        <Link to="/docs/start-here/how-we-verify#check-dates">
          <Translate id="resourceMeta.scope.whatWeCheck">what we check</Translate>
        </Link>
      </p>
      )}
    </div>
  );
}

export default function ResourceMeta(props: ResourceMetaProps): ReactNode {
  const {practiceAction, source, homepage, last_checked} = props;
  const {facts, details, deadlinePassed, deadlineDay, hubWritten} = useEntryFacts(props);
  // What is left on a hub-written page is a level and perhaps a check date
  // (a tutorial's experimental mark is said by its body): a byline, not a
  // record. It is set as one quiet line under the subtitle instead of a
  // bordered box, so the lesson starts sooner (on a 390px phone the box was
  // 230px before the first sentence).
  const BYLINE_FACTS = new Set(['level', 'maturity', 'tutorial', 'checked']);
  if (
    hubWritten &&
    details.length === 0 &&
    !deadlinePassed &&
    facts.every((fact) => BYLINE_FACTS.has(fact.key))
  ) {
    return (
      <div className={styles.byline} data-entry-header data-entry-byline="">
        <dl className={`${styles.bylineFacts} resource-meta`}>
          {/* The tutorial status stays in the byline: validate-build.mjs
              requires it in the rendered metadata. */}
          {facts.map((fact) => (
            <div key={fact.key} className={styles.bylineFact} data-fact={fact.key}>
              <dt className={styles.bylineTerm}>{fact.term}</dt>
              <dd className={styles.bylineValue}>{fact.detail}</dd>
            </div>
          ))}
        </dl>
        {practiceAction}
      </div>
    );
  }

  // Every other entry (round 2, 2026-10-27): the sibling of the tool page's
  // repository header, simpler and without tabs (SITE-REVIEW.md item 4).
  // Under the title and its sentence, in the order a reader decides:
  //   1. the facts as one line of icons and words, the maker named and
  //      linked where an organization page lists the entry;
  //   2. who can apply and where — the record's own sentences, moved out of
  //      "How to get it", not repeated (./who.ts);
  //   3. the one action, "Open <host>", with the day access was checked and
  //      what that covers beside it;
  //   4. the rest of the record: what it costs in practice, how to get it,
  //      the deadline, the language in full.
  // It replaced a grey box of label/value cells in which "Made by" fell to a
  // row of its own, the Open button sat inside the box and the age or region
  // limit was the box's last line.
  const who = entryWho({
    access: props.access,
    region: props.accessRegion,
    audience: props.accessAudience,
    opportunity: Boolean(props.opportunity),
  });
  // On a phone the facts are two columns (styles: @container ≤34rem). When
  // the facts after the maker are odd in number, the maker takes the half
  // row beside the cost instead of a row of its own, so the grid does not
  // end on a lone fact (round 3, the tool header's rule).
  const pairMaker = facts.filter((fact) => fact.key !== 'made-by' && fact.key !== 'role').length % 2 === 1;
  const record = details.flatMap((fact) => {
    if (fact.key === 'access') {
      return who.access ? [{...fact, detail: withInlineCode(who.access)}] : [];
    }
    if (fact.key === 'region' && who.regionShown) return [];
    return [fact];
  });
  return (
    <div className={styles.entry} data-entry-header>
      <dl className={`${styles.line} resource-meta`} data-entry-facts="">
        {/* The maker first, as the owner comes first on a tool page ("OpenAI
            / ChatGPT"): the thread from an organization page is the first
            thing a reader checks, and a long line now wraps at its end, on
            the language, not on "Made by" alone. */}
        {[...facts.filter((fact) => fact.key === 'made-by'), ...facts.filter((fact) => fact.key !== 'made-by')].map((fact) => (
          <div key={fact.key} className={styles.lineFact} data-fact={fact.key} data-pair={fact.key === 'made-by' && pairMaker ? '' : undefined}>
            <dt>
              {fact.key === 'cost' ? null : <Glyph name={LINE_GLYPHS[fact.key] ?? 'tag'} className={styles.glyph} />}
              <span className={styles.lineTerm}>{fact.term}</span>
            </dt>
            <dd>{lineValue(fact, props)}</dd>
          </div>
        ))}
      </dl>
      {who.rows.length ? (
        <section className={styles.who} aria-labelledby="entry-who-title" data-entry-who="">
          <h2 id="entry-who-title" className={`${styles.whoTitle} resource-meta`}>
            {who.title}
          </h2>
          <ul className={styles.whoList}>
            {who.rows.map((row) => (
              <li key={`${row.kind}:${row.text}`} data-who={row.kind}>
                <Glyph name={row.kind === 'where' ? 'globe' : 'person'} className={styles.glyph} />
                <span>{withInlineCode(row.text)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {deadlinePassed ? (
        // Above the "Open …" button, so the button is never the first thing
        // a reader meets about a window that has closed.
        <p className={styles.passedNotice} data-entry-date-passed="">
          <strong>
            <Translate id="resourceMeta.passedNotice.lead" values={{date: formatDay(deadlineDay!)}}>
              {'The deadline recorded here, {date}, has passed.'}
            </Translate>
          </strong>{' '}
          <Translate id="resourceMeta.passedNotice.next">
            The official page says whether a new round is open.
          </Translate>{' '}
          <Link to="/closing-soon">
            <Translate id="resourceMeta.passedNotice.closingSoon">See what closes soon</Translate>
          </Link>
          .
        </p>
      ) : null}
      {source ? <OfficialSource source={source} homepage={homepage} last_checked={last_checked} className={styles.action} /> : null}
      {practiceAction}
      {record.length > 0 && (
        <dl className={styles.details}>
          {record.map((fact) => (
            <div key={fact.key} className={styles.detailRow}>
              <dt className={styles.term}>{fact.term}</dt>
              <dd className={styles.detailText}>{fact.detail}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** The facts line's icons: the tool header's, for the same facts. */
const LINE_GLYPHS: Record<string, GlyphName> = {
  role: 'tag',
  account: 'person',
  intake: 'calendar',
  level: 'level',
  language: 'comment',
  'made-by': 'org',
  maturity: 'pulse',
  tutorial: 'check',
  design: 'book',
  publication: 'book',
  checked: 'clock',
};

/**
 * A fact as the line prints it. The term is there for screen readers; where
 * the value needs its word to read on its own ("Intermediate level", "Made
 * by Hugging Face") the word is shown and hidden from them, so they hear
 * "Level, Intermediate", not "Level, Intermediate level". The cost is the
 * site's one cost label (src/components/CostLabel): the word after a dot.
 * A maker class is said in the sentence's own words — "Made by a
 * nonprofit", never "Made by A nonprofit".
 */
function lineValue(fact: Fact, props: ResourceMetaProps): ReactNode {
  if (fact.key === 'cost') {
    return <CostLabel cost={props.cost}>{fact.detail}</CostLabel>;
  }
  if (fact.key === 'level') {
    return (
      <>
        {fact.detail}
        <span aria-hidden="true"> level</span>
      </>
    );
  }
  if (fact.key === 'made-by') {
    const phrase = typeof fact.detail === 'string' && props.madeBy
      ? (MADE_BY_PHRASES as Record<string, string>)[props.madeBy] ?? fact.detail
      : fact.detail;
    return (
      <>
        <span aria-hidden="true">Made by </span>
        {phrase}
      </>
    );
  }
  return fact.detail;
}
