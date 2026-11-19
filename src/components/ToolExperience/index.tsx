import {useEffect, useState, type ReactNode, type MouseEvent} from 'react';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import {MapPlate, mapStatusText} from '@site/src/components/MapTile';
import {datePassed, readerToday} from '@site/src/lib/datePassed';
import {recordedDateText} from '@site/plugins/lib/day-words';
import {COST_LABELS} from '@site/src/data/catalogLabels';
import languageLabels from '@site/src/data/languageLabels.json';
import EntryName from '@site/src/components/EntryName';
import {ToolPanel, ToolCompare, LanguageBar} from '@site/src/components/ToolPage';
import {PeopleIntro} from '@site/src/components/ToolPage/people';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
const LANGUAGE_NAMES: Record<string, string> = {...(languageLabels as Record<string, string>), ...(languageEndonyms as Record<string, string>)};
import {useToolExperience, type ConnectedItem, type ToolExperienceData} from './context';
import {splitEligibility} from './eligibility';
import styles from './styles.module.css';

/** Keep a native fold's context in the current history entry without moving
 * focus or scroll. Back from its destination then restores that same fold. */
function rememberFold(event: MouseEvent<HTMLElement>, id: string, parent = 'tool-experience'): void {
  const fold = event.currentTarget.parentElement;
  if (!(fold instanceof HTMLDetailsElement) || event.defaultPrevented) return;
  const url = new URL(window.location.href);
  if (!fold.open) url.hash = id;
  else {
    const target = document.getElementById(url.hash.slice(1));
    if (!target || !fold.contains(target)) return;
    url.hash = parent;
  }
  window.history.replaceState(window.history.state, '', url);
}
function Cost({value}: {value?: string}): ReactNode {
  return value ? <span className={styles.cost}>{COST_LABELS[value] ?? value}</span> : null;
}
function Item({item, description = true}: {item: ConnectedItem; description?: boolean}): ReactNode {
  return <li><Link to={item.href} className={styles.itemLink}>
    {item.kind === 'tool' ? <MapPlate name={item.label} logo={item.logo} /> : null}
    <span><EntryName name={item.label} id={item.id.replace(/^entry:/, '')} contentLanguage={item.languageCodes?.[0]} /></span></Link>
    {item.format === 'course' || item.level || item.cost || item.languageCodes?.length ? <div className={styles.itemFacts}>
      {item.format === 'course' ? <span>Course</span> : null}
      {item.level ? <span>{item.level[0]!.toUpperCase() + item.level.slice(1)}</span> : null}
      {item.cost ? <Cost value={item.cost} /> : null}
      {item.languageCodes?.length ? <span>Language: {item.languageCodes.map((code) => (languageLabels as Record<string, string>)[code] ?? code).join(', ')}</span> : null}
    </div> : null}
    {description && item.description ? <p>{item.description}</p> : null}
    {item.costNote ? <p className={styles.costNote}><strong>Access:</strong> {item.costNote}</p> : null}
    {item.statusNote ? <p className={styles.costNote}><strong>Source status:</strong> {item.statusNote}</p> : null}
  </li>;
}

const lowerFirst = (text: string) => /^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text;
/** The guide's own access heading, named as the guide names it. */
function ownAccessHeading(data: ToolExperienceData): string | null {
  if (!data.ownAccess) return null;
  return data.ownAccess.href.endsWith('#free-and-paid-boundaries') ? 'Free and paid boundaries' : 'Free and affordable access';
}
const ownAccessHash = (data: ToolExperienceData) => data.ownAccess ? `#${data.ownAccess.href.split('#')[1] ?? ''}` : '';

const eligibilityId = (item: ConnectedItem) => `tool-eligibility-${item.id.replace(/^entry:/, '')}`;
/** What a program's fold holds, by name ("More: who can apply, region, cost
 * and source notes"), like the learning fold's "More: 12 courses". */
function foldParts(item: ConnectedItem, rest: string, foldCost: boolean): string[] {
  return [
    ...(rest ? ['who can apply'] : []),
    ...(item.region ? ['region'] : []),
    ...(foldCost ? ['cost'] : []),
    ...(item.statusNote ? ['source notes'] : []),
  ];
}
const andList = (parts: string[]) => parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
/** On a phone (after hydration) a program's "Cost and access" note joins its
 * fold (2026-10-25, plan §7): three of Cursor's programs carry 3–4 phone
 * lines each, and the facts line above already says "Cost unknown" or
 * "Free". The server HTML, a reader without JavaScript and every wider
 * screen keep the note open, as before; Where next sits after the guide, so
 * the change happens out of view. */
function usePhoneFold(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 600px)');
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}
function ProgramWindow({item}: {item: ConnectedItem}): ReactNode {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const passed = datePassed(item, today);
  let status = mapStatusText({pillar: 'opportunities', lifecycle: item.lifecycle, lifecycleDate: item.lifecycleDate, passed, today});
  const date = status?.startsWith('Closes ') || !item.lifecycleDate ? null : recordedDateText(item.lifecycleDate);
  // A bare "Closing" in body ink read as "closing soon" for ChatGPT for
  // Teachers, whose record gives no end day (free through June 2028; round 3
  // review, fix 4). Say that no date is recorded.
  if (status === 'Closing' && !item.lifecycleDate) status = 'Closing, no end date recorded';
  return status || date ? <span data-tool-program-window data-date-passed={passed ? 'true' : undefined}>{status}{status && date ? ' · ' : null}{date}</span> : null;
}
/**
 * One program: its name, then what a reader decides on, all in view at every
 * width (owner, round 3): free or paid and any closing date on the facts
 * line, then who can apply — the eligibility's first sentence, verbatim,
 * and the first later sentence that states an age or an exclusive limit
 * ("You must be at least 13…", "Students cannot apply."; eligibility.ts).
 * Only the long prose folds: the rest of the eligibility (continued with
 * "…"), the region, the program status note and, on a phone, the cost note.
 * Until round 3 "Who can apply" itself was folded, so a phone reader could
 * not see "at least 18" or "U.S. K-12 teachers" without opening it.
 * The `#tool-eligibility-*` anchor stays: on the fold when there is one
 * (Back reopens it), otherwise on the "Who can apply" line.
 */
function Opportunity({item, parent = 'tool-access'}: {item: ConnectedItem; parent?: string}): ReactNode {
  const foldCost = usePhoneFold() && Boolean(item.costNote);
  const costNote = item.costNote ? <p className={styles.costNote}><strong>Cost and access:</strong> {item.costNote}</p> : null;
  const {head, rest, more} = item.eligibility ? splitEligibility(item.eligibility) : {head: '', rest: '', more: false};
  const parts = foldParts(item, rest, foldCost);
  const id = eligibilityId(item);
  return <li data-tool-opportunity={item.id}>
    <Link to={item.href} className={styles.itemLink}><span>{item.label}</span></Link>
    <div className={styles.itemFacts}><Cost value={item.cost} />{item.lifecycle || item.lifecycleDate ? <ProgramWindow item={item} /> : null}{item.checked ? <span>Checked {recordedDateText(item.checked)}</span> : null}</div>
    {item.description ? <p>{item.description}</p> : null}
    {head ? <p id={parts.length ? undefined : id} data-tool-who><strong>Who can apply:</strong> {head}{more ? '\u00a0…' : null}</p> : null}
    {foldCost ? null : costNote}
    {parts.length ? <details className={styles.eligibility} id={id}><summary onClick={(event) => rememberFold(event, id, parent)}>More: {andList(parts)}</summary>
      {rest ? <p>… {rest}</p> : null}{item.region ? <p><strong>Where:</strong> {item.region}</p> : null}
      {foldCost ? costNote : null}
      {item.statusNote ? <p className={styles.costNote}><strong>Program status:</strong> {item.statusNote}</p> : null}</details> : null}
  </li>;
}

/**
 * The connections, as the tool page's Learn, Access and Compare panels
 * (2026-10-26, the repository-page design: src/components/ToolPage). Until
 * then they were one "Where next" appendix after the guide (2.7 phone screens
 * on ChatGPT), and before that a panel between the fact box and the guide.
 * Each panel keeps the ids its group had (#tool-learn, #tool-courses,
 * #tool-access, #tool-programs, #tool-related, #tool-research and every
 * #tool-eligibility-*), so old links open the right tab at the right row.
 * Each destination appears once; no area-level fallback people (TOOL-8).
 */
export default function ToolExperience({accessNotes = null, languageNote = null, guide = {}}: {accessNotes?: ReactNode; languageNote?: ReactNode; guide?: {learn?: ReactNode; access?: ReactNode; compare?: ReactNode}} = {}): ReactNode {
  const data = useToolExperience();
  const brokenLinks = useBrokenLinks();
  const [language, setLanguage] = useState<string | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => setEnhanced(true), []);
  if (!data) return null;
  const people = data.peopleArea ? [] : data.people;
  const learn = Boolean(data.learning.length);
  const access = Boolean(data.ownAccess || data.offers.length || accessNotes);
  for (const id of [...(data.learning.length ? ['tool-courses'] : []), ...(data.offers.length > 3 ? ['tool-programs'] : []), ...(data.evidence.length ? ['tool-research'] : [])]) brokenLinks.collectAnchor(id);
  for (const item of data.offers) if (item.eligibility || item.region || item.statusNote) brokenLinks.collectAnchor(eligibilityId(item));
  const accessHeading = ownAccessHeading(data);
  const languages = [...new Set(data.learning.flatMap((item) => item.languageCodes ?? []))];
  const shownLearning = language ? data.learning.filter((item) => item.languageCodes?.includes(language)) : data.learning;
  // The map counts catalogue rows; this list can also hold a tutorial of
  // ours, so the link says whose count it is ("Learn 16" beside "All 15").
  const learningAll = data.learningAll ? <p className={styles.learningAll}><Link to={data.learningAll.href}>The {data.learningAll.count} catalogue resources about {data.label} on the Learning map</Link></p> : null;
  // Each panel: the guide's own sections for its question (slotted at build
  // time), then the records. The guide's access section is in the same
  // panel as the programs now, so they no longer point at each other.
  const accessGenerated = data.offers.length || accessNotes;
  return <>
    {learn || guide.learn || data.coveredBy?.people?.length ? <ToolPanel id="tool-learn" label={`Learn ${data.label}`} guide={guide.learn}>
      {learn ? <>
      <h2 className={styles.panelHeading}>Learn {data.label}</h2>
      <p className={styles.groupNote}>Courses, guides and tutorials that are about {data.label}, from its maker and from others. {data.first ? <>To use it first, start with the guided task under <a href="#tool-try">Start</a>.</> : null}</p>
      {enhanced && languages.length > 1 ? <div className={styles.filter} role="group" aria-label="Show learning in one language">
        <button type="button" aria-pressed={!language} onClick={() => setLanguage(null)}>All <span className={styles.count}>{data.learning.length}</span></button>
        {languages.map((code) => <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => setLanguage(code)}>
          {LANGUAGE_NAMES[code] ?? code} <span className={styles.count}>{data.learning.filter((item) => item.languageCodes?.includes(code)).length}</span></button>)}
      </div> : null}
      {languageNote}
      {/* The languages the learning is taught in, as GitHub's Languages bar;
          a language opens the list filtered (it was the rail's, 2026-10-26). */}
      {languages.length > 1 ? <LanguageBar items={data.learning} onPick={(code) => setLanguage(code)} /> : null}
      <ul id="tool-courses" className={styles.items} aria-live="polite">{shownLearning.map((item) => <Item key={item.id} item={item} />)}</ul>
      {learningAll}
      </> : null}
      {/* Who you learn it from (2026-11-11: from the rail, where 245 names
          stood beside a 700px panel). */}
      {data.coveredBy?.people?.length ? <div className={styles.group} data-tool-people="">
        <h3 id="tool-people">People who cover it <span className={styles.count}>{data.coveredBy.count}</span></h3>
        <PeopleIntro people={data.coveredBy.people} count={data.coveredBy.count} subject={data.label}
          more={<p className={styles.learningAll}><Link to={data.coveredBy.href}>{data.coveredBy.count > data.coveredBy.people.length ? `All ${data.coveredBy.count} in People to follow` : 'Open People to follow'}</Link></p>} />
      </div> : null}
    </ToolPanel> : null}
    {access || guide.access ? <ToolPanel id="tool-access" label={`Access to ${data.label}`} guide={guide.access}>
      {accessGenerated || (!guide.access && data.ownAccess) ? <>
      {/* Under the guide's own access section the records' heading names
          what they add: "Free and affordable access" followed by "Free
          access and programs" read as one heading twice (review round 1). */}
      <h2 className={styles.panelHeading}>{!guide.access ? 'Free access and programs' : accessNotes ? (data.offers.length ? 'Access terms and programs' : 'Access terms') : 'Programs'}</h2>
      {accessNotes}
      {data.offers.length ? <>{accessNotes ? <h3 className={styles.subHeading}>Programs</h3> : null}
        <p className={styles.groupNote}>Programs connected to {data.label}. Check which plan or service each one includes{accessHeading && !guide.access ? <>, and compare it with <a href={ownAccessHash(data)}>{lowerFirst(accessHeading)}</a> in the guide</> : null}.</p>
        <ul className={styles.items}>{data.offers.slice(0, 3).map((item) => <Opportunity key={item.id} item={item} />)}</ul>
        {data.offers.length > 3 ? <details className={styles.more}><summary onClick={(event) => rememberFold(event, 'tool-programs', 'tool-access')}>More related programs ({data.offers.length - 3})</summary><ul id="tool-programs" className={styles.items}>{data.offers.slice(3).map((item) => <Opportunity key={item.id} item={item} parent="tool-programs" />)}</ul></details> : null}
      </> : !data.ownAccess || guide.access ? null : <p className={styles.groupNote}>{data.label} has no separate program connected here. What it costs, and how to use it free or cheaply, is in <a href={ownAccessHash(data)}>{lowerFirst(accessHeading ?? 'Free and affordable access')}</a> in the guide.</p>}
      </> : null}
    </ToolPanel> : null}
    {data.tools.length || data.evidence.length || guide.compare ? <ToolPanel id="tool-related" label={`${data.label} compared`} guide={guide.compare} guideLast>
      {data.tools.length || data.evidence.length ? <>
      <h2 className={styles.panelHeading}>{data.tools.length ? `${data.label} and similar tools` : 'Research and evidence'}</h2>
      <ToolCompare data={data} />
      {people.length && !data.coveredBy ? <div className={styles.group}><h3>People and perspectives</h3><ul className={styles.items}>{people.map((item) => <Item key={item.id} item={item} />)}</ul></div> : null}
      {data.evidence.length ? <div className={styles.group}><h3 id="tool-research">Research and evidence</h3><ul className={styles.items}>{data.evidence.map((item) => <Item key={item.id} item={item} />)}</ul></div> : null}
      </> : null}
    </ToolPanel> : null}
  </>;
}
