/**
 * The tool page's fact sheet (2026-11-11, whole-site round, tools §4.6).
 *
 * The first screen of a tool page answers five questions in a fixed order:
 * what it is good for, what it costs and where the free route is, what it
 * needs (an account; a country and an age), where it runs, and what it can
 * see and change. Until now these were a line of eight icons and words, an
 * amber "Who can use it" box under it, and a landmark sentence in the right
 * column — so "Freemium" never said what was free, and what the tool could
 * touch was only on /docs/tools, folded shut. One definition list now holds
 * them, a row per question:
 *
 *   Good for     the row's reviewed `recommendedFor`
 *   Cost         the cost word and its plain gloss; the free routes (the
 *                Access tab) and the official prices page, when recorded
 *   Account      `access_account`
 *   Where and age  the region and the age, quoted from the record
 *                (plugins/lib/tool-limits.js), the region's list linked
 *   Runs         where the software runs, and where the AI runs
 *   Can see      what its kind of tool can see; Can change, what it can
 *                change (src/data/toolKinds.ts), "as a chat assistant"
 *   Level        the level, the language, and a status that is not "open"
 *
 * A row with no recorded value is not drawn: the sheet never prints "Not
 * recorded" in a first screen (the Compare tab does, where an absence is
 * a difference). Every value is a front-matter field, a reviewed catalogue
 * field or the kinds table; nothing here is written for one tool.
 *
 * The first paid price is not a recorded field yet. The Cost row links the
 * provider's own prices page beside the cost word until it is (NOTES:
 * "For the content track").
 */
import type {ReactNode} from 'react';
import {ACCOUNT_TEXT, DEPLOYMENT_TEXT, INFERENCE_TEXT} from '@site/src/lib/atlasNavigator';
import {COST_LABELS as COST_GLOSS} from '@site/src/lib/learningFilter';
import {useEntryFacts, type ResourceMetaProps} from '@site/src/components/ResourceMeta';
import {toolLimits} from '@site/src/components/ToolExperience/eligibility';
import type {ToolExperienceData} from '@site/src/components/ToolExperience/context';
import CostLabel from '@site/src/components/CostLabel';
import {kindForTrack} from '@site/src/data/toolKinds';
import Glyph, {type GlyphName} from './icons';
import {limitGlyph} from './limitGlyph';
import styles from './styles.module.css';

export type ToolEntry = ResourceMetaProps & {maturity?: string; costSource?: string};

interface SheetRow {
  key: string;
  term: string;
  glyph: GlyphName;
  value: ReactNode;
}

/** "Prices on chatgpt.com" — the host names the page a reader will land on. */
function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** A record's text with each ISO date kept on one line: "(checked 2026-
 * 10-22)" broke at the date's hyphen. */
export function keepDates(text: string): ReactNode {
  const parts = text.split(/(\d{4}-\d{2}-\d{2})/);
  return parts.length === 1 ? text : parts.map((part, index) => (index % 2 ? <span key={index} className={styles.nowrap}>{part}</span> : part));
}

/** Whether the page has an Access tab (the guide's own free-access section,
 * programs connected to the tool, or the record's access sentences). */
export function hasAccessTab(entry: ResourceMetaProps, data: ToolExperienceData): boolean {
  return Boolean(data.ownAccess || data.offers.length || entry.access || entry.accessRegion || entry.accessDeadline);
}

export function useFactRows(entry: ToolEntry, data: ToolExperienceData): SheetRow[] {
  const {facts} = useEntryFacts(entry);
  const about = data.about;
  const cat = about?.facts ?? {};
  const fact = (key: string) => facts.find((item) => item.key === key);
  const rows: SheetRow[] = [];

  if (cat.goodFor) rows.push({key: 'good-for', term: 'Good for', glyph: 'check', value: cat.goodFor});

  const cost = entry.cost;
  if (cost) {
    const gloss = COST_GLOSS[cost];
    const word = fact('cost')?.detail;
    const prices = about?.links.find((link) => link.kind === 'pricing')?.url ?? entry.costSource;
    const free = hasAccessTab(entry, data) && cost !== 'free';
    const role = fact('role');
    rows.push({
      key: 'cost',
      term: 'Cost',
      glyph: 'tag',
      value: (
        <>
          <span className={styles.costLine}>
            <CostLabel cost={cost}>{word}</CostLabel>
            {/* The gloss says what the word means ("Freemium": free to
                start, pay for more); a word that says it already has none. */}
            {gloss && word && gloss !== String(word) ? <span className={styles.gloss}>{gloss}</span> : null}
          </span>
          {role ? <span className={styles.factNote}>{role.term}: {role.detail}</span> : null}
          {free || prices ? (
            <span className={styles.factLinks}>
              {free ? <a href="#tool-access" data-fact-free="">Free routes</a> : null}
              {prices ? (
                <a href={prices} data-fact-prices="">
                  Prices on {host(prices)}
                  <Glyph name="external" className={styles.inlineGlyph} />
                </a>
              ) : null}
            </span>
          ) : null}
        </>
      ),
    });
  }

  const account = entry.accessAccount ? fact('account')?.detail : cat.account ? ACCOUNT_TEXT[cat.account] : null;
  if (account) rows.push({key: 'account', term: 'Account', glyph: 'person', value: account});

  const limits = toolLimits({access: entry.access, region: entry.accessRegion});
  if (limits.length) {
    rows.push({
      key: 'where',
      term: 'Where and age',
      glyph: 'globe',
      value: (
        <>
          <ul className={styles.limitsList}>
            {limits.map((limit) => (
              <li key={limit.text} data-limit={limit.kind}>
                <Glyph name={limitGlyph(limit)} className={styles.glyph} />
                <span>
                  {keepDates(limit.text)}
                  {limit.kind === 'region' && entry.accessRegionSource ? (
                    <>
                      {' '}
                      <a href={entry.accessRegionSource} className={styles.limitSource} data-limit-source="">
                        List on {host(entry.accessRegionSource)}
                        <Glyph name="external" className={styles.inlineGlyph} />
                      </a>
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <span className={styles.factLinks}>
            <a href="#tool-access">Full access terms</a>
          </span>
        </>
      ),
    });
  }

  const runs = [cat.deployment ? DEPLOYMENT_TEXT[cat.deployment] : null, cat.inference ? INFERENCE_TEXT[cat.inference] : null].filter(Boolean).join(' · ');
  if (runs) rows.push({key: 'runs', term: 'Runs', glyph: cat.deployment === 'local' ? 'device' : 'cloud', value: runs});

  const kind = kindForTrack(about?.track);
  if (kind) {
    const as = <span className={styles.factAs}>as {kind.as}</span>;
    rows.push({key: 'see', term: 'Can see', glyph: 'eye', value: <>{kind.see} {as}</>});
    rows.push({key: 'change', term: 'Can change', glyph: 'pencil', value: <>{kind.change} {as}</>});
  }

  const level = fact('level')?.detail;
  const language = fact('language')?.detail;
  const intake = entry.accessStatus && entry.accessStatus !== 'open' ? fact('intake')?.detail : null;
  if (level || language || intake) {
    rows.push({
      key: 'level',
      term: 'Level',
      glyph: 'level',
      value: (
        <>
          {[level, language].filter(Boolean).map((part, index) => (
            <span key={index}>
              {index ? ' · ' : null}
              {part}
            </span>
          ))}
          {intake ? <span className={styles.factNote}>{intake}</span> : null}
        </>
      ),
    });
  }
  return rows;
}

/**
 * The sheet itself: a two-column definition list on a laptop, read down the
 * first column and then the second (the source order), one column on a
 * phone. The Where row keeps the old box's selector (`data-tool-limits`) and
 * its quoted lines (`data-limit`), so a limit is still found where it was.
 */
export function FactSheet({entry, data}: {entry: ToolEntry; data: ToolExperienceData}): ReactNode {
  const rows = useFactRows(entry, data);
  if (!rows.length) return null;
  return (
    // The wrapper is the container the two-column rule measures (the header
    // itself cannot be one: it would contain "Ask an AI" and its menu).
    <div className={styles.sheetWrap}>
      <dl
        className={`${styles.sheet} resource-meta`}
        data-tool-facts=""
        data-entry-header=""
        style={{['--sheet-rows' as string]: Math.ceil(rows.length / 2)}}>
        {rows.map((row) => (
          <div key={row.key} className={styles.sheetRow} data-fact={row.key} data-tool-limits={row.key === 'where' ? '' : undefined}>
            <dt>
              <Glyph name={row.glyph} className={styles.glyph} />
              <span>{row.term}</span>
            </dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The provider's own pages, under the sheet: what a reader checks next. */
const LINK_LABELS: Record<string, string> = {
  documentation: 'Documentation',
  pricing: 'Pricing',
  privacy: 'Privacy',
  changelog: 'Changelog',
  repository: 'Repository',
};
export function OfficialLinks({data}: {data: ToolExperienceData}): ReactNode {
  const links = data.about?.links ?? [];
  if (!links.length) return null;
  return (
    <ul className={`${styles.officialLinks} resource-meta`} aria-label="Official pages" data-tool-links="">
      {links.map((link) => (
        <li key={link.kind}>
          <a href={link.url}>
            {LINK_LABELS[link.kind] ?? link.kind}
            <Glyph name="external" className={styles.inlineGlyph} />
          </a>
        </li>
      ))}
    </ul>
  );
}
