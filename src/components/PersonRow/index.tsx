/**
 * One row for a person, everywhere (2026-11-11).
 *
 * WHAT A ROW IS. A face (40px, round; initials in the person's own script
 * where there is no picture), the name as the directory writes it with its
 * own script marked, one quiet word for the kind of person, the languages
 * they publish in by their own names and the region, one line saying who
 * they are — or, where an editor chose them, the editor's reason in its
 * place — a mark for each other account, and the one place to follow them as
 * a small real link in the site's follow verbs ("Read lucumr.pocoo.org",
 * "Watch on YouTube"). Rows share the list's hairlines; no row has a border
 * of its own.
 *
 * PRESSING A ROW opens it in place: where to follow them, what they publish,
 * their work on the record with a source for each item, what they made that
 * this site lists, the tools their work covers, their topics, people whose
 * work overlaps, the date the entry was checked and its permanent link. On a
 * phone the same body is the maps' bottom sheet (MobileMapSheet), with the
 * person's name in its header and the follow button first.
 *
 * WITHOUT JAVASCRIPT a row is a native <details>: it opens, and says what
 * the person publishes and where the full record is. Everything past that
 * renders only in the open row, so a list of a thousand people stays a list.
 *
 * NOT A RANKING. Every row is the same size; nothing here orders anyone.
 *
 * `PersonRowCompact` is the same line without the body, for other pages: the
 * name links to the person's row on /people.
 */
import {memo, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import EntryName from '@site/src/components/EntryName';
import {datesInProse, formatDay, isoDay} from '@site/plugins/lib/window-dates';
import {TOPIC_LABELS} from '@site/src/lib/landscapeFilter';
import {
  LINK_ORDER,
  PERSON_TYPE_SINGULAR,
  REGION_LABELS,
  bidiRuns,
  laneLabelsFor,
  linkLabel,
  orgSuffix,
  personOtherLanguage,
  platformFactText,
  type Person,
  type PlatformKey,
  type SearchSnippet,
} from '@site/src/lib/peopleFilter';
import PersonFace from './Face';
import glyphs from './glyphs.module.css';
import styles from './styles.module.css';

export {default as PersonFace} from './Face';

/** A catalogue row this person made, with the shelf it is on. */
export type PersonWork = {id: string; name: string; href: string; kind?: string; pick?: boolean};
/** A tool this person's recorded work covers, with its guide on this site. */
export type PersonTool = {id: string; name: string; href: string};

const WRITING = new Set(['blog', 'newsletter', 'site']);
const WATCH = new Set(['youtube', 'bilibili', 'twitch']);
/** The longest address a row's follow link prints whole ("Read
 * lucumr.pocoo.org"). A longer one would be cut off, and the primary action
 * is never cut off: it reads "Read the blog", and the open row, where the link
 * may wrap, prints the address. */
export const FOLLOW_ADDRESS_MAX = 20;
const WRITING_NOUN: Record<string, string> = {blog: 'the blog', newsletter: 'the newsletter', site: 'their site'};

/** The verb for the one place to follow someone, from where it is. `full`
 * prints a writing address whatever its length. */
export function followText(kind: string, url: string, full = false): string {
  const label = linkLabel(kind, url);
  if (WRITING.has(kind)) return `Read ${full || label.length <= FOLLOW_ADDRESS_MAX ? label : WRITING_NOUN[kind]}`;
  if (WATCH.has(kind)) return `Watch on ${label}`;
  if (kind === 'podcast') return 'Listen to the podcast';
  if (kind === 'talks') return 'Watch the talks';
  return `Follow on ${label}`;
}

/** The languages someone publishes in, each in its own name ("日本語"). */
export function languageNames(
  person: Pick<Person, 'languages'>,
  endonyms: Record<string, string>,
  labels: Record<string, string>,
): Array<{code: string; name: string}> {
  const seen = new Set<string>();
  const out: Array<{code: string; name: string}> = [];
  for (const code of person.languages ?? ['en']) {
    const base = code.split('-')[0]!;
    const name = endonyms[code] ?? endonyms[base] ?? labels[code] ?? labels[base] ?? code;
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({code, name});
  }
  return out;
}

/** A sentence with each right-to-left title or name isolated, so an Arabic
 * or Persian title and the date after it keep their order inside the English
 * sentence (bidiRuns says why). Words unchanged. */
export function BidiText({text}: {text: string}): React.ReactElement {
  const runs = bidiRuns(text);
  if (runs.length === 1 && !runs[0]!.rtl) return <>{text}</>;
  return (
    <>
      {runs.map((run, index) =>
        run.rtl ? (
          // eslint-disable-next-line react/no-array-index-key
          <bdi key={index} dir="rtl">
            {run.text}
          </bdi>
        ) : (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{run.text}</span>
        ),
      )}
    </>
  );
}

/** The mark of a place someone publishes (glyphs.module.css). Decorative:
 * the link or label it sits in names the place. */
export function PlatformGlyph({kind, className}: {kind: string; className?: string}): React.ReactElement {
  return <span className={`${glyphs.glyph} ${className ?? ''}`} data-glyph={kind} aria-hidden="true" />;
}

/** A person's links, the place to follow them first. */
function linkKinds(person: Pick<Person, 'links' | 'primaryPlatform'>): PlatformKey[] {
  return [person.primaryPlatform, ...LINK_ORDER.filter((key) => key !== person.primaryPlatform)].filter(
    (key) => person.links[key],
  );
}

/** The one place to follow someone, as a small real link. `whose` adds the
 * name for a screen reader, after the visible words (WCAG 2.5.3): the link
 * sits beside the name it belongs to, and "Watch on YouTube" alone is said
 * once per row. */
function FollowLink({
  person,
  className,
  whose = true,
  full = false,
}: {
  person: Pick<Person, 'name' | 'links' | 'primaryPlatform'>;
  className: string;
  whose?: boolean;
  full?: boolean;
}): ReactNode {
  const url = person.links[person.primaryPlatform];
  if (!url) return null;
  return (
    <a className={className} href={url} rel="noopener nofollow" target="_blank" data-primary-link={person.primaryPlatform}>
      <span className={styles.followWords}>{followText(person.primaryPlatform, url, full)}</span>
      <span className={styles.srOnly}>{whose ? ` — ${person.name}` : ''} (opens in a new tab)</span>
    </a>
  );
}

/** Language and region, the line a reader decides "can I follow them" on. The
 * platform leads it where the row has no follow link of its own (a phone). */
function Facts({
  person,
  endonyms,
  languageLabels,
}: {
  person: Person;
  endonyms: Record<string, string>;
  languageLabels: Record<string, string>;
}): React.ReactElement {
  const languages = languageNames(person, endonyms, languageLabels);
  const region = person.region ? REGION_LABELS[person.region] ?? person.region : null;
  return (
    <span className={styles.facts}>
      <span className={styles.factPlatform} data-map-fact="">
        {platformFactText(person.primaryPlatform)}
      </span>
      {languages.map((language) => (
        <span key={language.code} lang={language.code} data-map-fact="" data-row-language="">
          {language.name}
        </span>
      ))}
      {region ? <span className={styles.factRegion}>{region}</span> : null}
    </span>
  );
}

/** Why a search kept this person, with the matched words marked; a match
 * inside a word marks the whole word, quietly (SnippetPart.partial). */
function Snippet({snippet}: {snippet: SearchSnippet}): React.ReactElement {
  const lead = {
    role: null,
    publishes: 'Publishes: ',
    topics: 'Topics: ',
    links: 'Links: ',
    sources: snippet.words ? 'Their sources mention: ' : 'In their sources: ',
  }[snippet.where];
  return (
    <span className={styles.line} data-row-snippet={snippet.where}>
      {lead ? <span className={styles.lineLead}>{lead}</span> : null}
      {snippet.parts.map((part, index) =>
        part.mark ? (
          // eslint-disable-next-line react/no-array-index-key
          <mark key={index} data-partial={part.partial ? '' : undefined}>
            {part.text}
          </mark>
        ) : (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{part.text}</span>
        ),
      )}
    </span>
  );
}

export type PersonRowProps = {
  person: Person;
  /** The site's base URL without its trailing slash, resolved once by the page. */
  base: string;
  endonyms: Record<string, string>;
  languageLabels: Record<string, string>;
  /** What identifies this row among the page's rows: a person shown twice
   * (a starting point, then under their letter) is two rows. */
  rowKey: string;
  /** The row's DOM id. One row per person carries `person-<id>`. */
  anchorId?: string;
  /** The editor's reason, printed whole in place of the role. */
  reason?: string | null;
  /** While a search is on: why this person matched, when the name does not say. */
  snippet?: SearchSnippet | null;
  open: boolean;
  onToggle: (rowKey: string, personId: string) => void;
  /** Load the face at once: a row on the first screen. */
  eager?: boolean;
  /** The pieces only an open row prints. */
  works?: PersonWork[];
  covers?: PersonTool[];
  similar?: Person[];
  topicCounts?: Record<string, number>;
  /** True once the deferred sources have merged; passed to the open row only. */
  evidenceReady?: boolean;
  evidenceFailed?: boolean;
  retryEvidence?: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  /** Everyone who covers this tool. */
  onFollowTool?: (toolId: string) => void;
  /** Open another person's row (a "Similar" link). */
  onOpenPerson?: (personId: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** The person's section of the evidence page: the permanent link. */
  evidenceHref: string;
};

/**
 * memo(): a keystroke or a row opening would otherwise re-render every row
 * on the page. Every prop is stable for a closed row; the open-only props are
 * passed to the open row alone.
 */
const PersonRow = memo(function PersonRow({
  person,
  base,
  endonyms,
  languageLabels,
  rowKey,
  anchorId,
  reason,
  snippet,
  open,
  onToggle,
  eager = false,
  works = [],
  covers = [],
  similar = [],
  topicCounts = {},
  evidenceFailed = false,
  retryEvidence,
  onFollowTool,
  onOpenPerson,
  evidenceHref,
}: PersonRowProps): React.ReactElement {
  const name = <EntryName name={person.name} contentLanguage={personOtherLanguage(person)} />;
  const kinds = linkKinds(person);
  const others = kinds.filter((key) => key !== person.primaryPlatform);
  const lanes = laneLabelsFor(person);
  // The editor's reason the head line prints (a search match takes its
  // place); the open row does not print it a second time.
  const headReason = snippet ? null : reason;
  const region = person.region ? REGION_LABELS[person.region] ?? person.region : null;
  return (
    <li className={styles.item} data-person-row="" data-open={open ? '' : undefined}>
      <details
        className={styles.row}
        id={anchorId}
        data-person-id={person.id}
        data-row-key={rowKey}
        open={open}>
        <summary
          className={styles.head}
          onClick={(event) => {
            // With JavaScript, one row open at a time and the page owns which.
            // Without it this never runs and the native toggle is complete.
            event.preventDefault();
            onToggle(rowKey, person.id);
          }}>
          <span className={styles.faceSlot} data-row-face="">
            <PersonFace person={person} base={base} size={40} eager={eager} />
          </span>
          <span className={styles.who}>
            <span className={styles.name} data-map-name="">
              {name}
            </span>{' '}
            <span className={styles.kind}>{PERSON_TYPE_SINGULAR[person.personType] ?? person.personType}</span>
          </span>
          <Facts person={person} endonyms={endonyms} languageLabels={languageLabels} />
          {snippet ? (
            <Snippet snippet={snippet} />
          ) : reason ? (
            <span className={`${styles.line} ${styles.reason}`} data-row-reason="">
              {reason}
            </span>
          ) : (
            <span className={styles.line} data-row-role="">
              {person.role}
              {orgSuffix(person)}
            </span>
          )}
          <span className={styles.chevron} aria-hidden="true" />
        </summary>

        {/* The body. `tabIndex` so the sheet and Escape can hold focus on it. */}
        <div className={styles.body} data-person-body="" tabIndex={-1}>
          {open ? (
            // The phone sheet's header: whose sheet this is, and the way out.
            <div className={styles.sheetHead} data-map-sheet-controls="">
              <span className={styles.sheetName} data-map-card-title="">
                {name}
              </span>
              <button type="button" data-map-sheet-close="" onClick={() => onToggle(rowKey, person.id)}>
                Close <span aria-hidden="true">×</span>
              </button>
            </div>
          ) : null}
          {open ? (
            <ul className={styles.links} aria-label={`Where ${person.name} publishes`}>
              {kinds.map((key) => (
                <li key={key}>
                  {key === person.primaryPlatform ? (
                    <FollowLink person={person} className={styles.followMain} whose={false} full />
                  ) : (
                    <a className={styles.linkChip} href={person.links[key]} rel="noopener nofollow" target="_blank">
                      <PlatformGlyph kind={key} />
                      {linkLabel(key, person.links[key] ?? '')}
                      <span className={styles.srOnly}> (opens in a new tab)</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <div className={styles.bodyGrid}>
            <div className={styles.bodyMain}>
              {/* The role, where the row printed the editor's reason or a
                  search match in its place. */}
              {open && (reason || snippet) ? (
                <p className={styles.bodyRole}>
                  {person.role}
                  {orgSuffix(person)}
                </p>
              ) : null}
              {person.publishes ? (
                <p className={styles.publishes}>
                  <BidiText text={datesInProse(person.publishes)} />
                </p>
              ) : null}
              {person.note ? <p className={styles.note}>{person.note}</p> : null}
              {open && person.landmark ? (
                <p className={styles.claim} data-row-claim="featured">
                  <strong>Featured{person.recommendedFor ? ' · recommended for:' : ''}</strong>
                  {person.recommendedFor ? ` ${person.recommendedFor}.` : ''}
                  {headReason?.includes(person.landmark) ? null : <> {person.landmark}</>}
                  {person.landmarkReviewed && isoDay(person.landmarkReviewed) ? (
                    <span className={styles.claimDate} data-pick-reviewed="">
                      {' '}Reviewed <time dateTime={person.landmarkReviewed}>{formatDay(person.landmarkReviewed)}</time>
                    </span>
                  ) : null}
                </p>
              ) : null}
              {open && person.startWhy ? (
                <p className={styles.claim} data-row-claim="start">
                  <strong>Suggested starting point for:</strong> {lanes.length > 0 ? `${lanes.join(' · ')}.` : ''}
                  {headReason === person.startWhy ? null : <> {person.startWhy}</>}
                </p>
              ) : null}
              {open ? (
                <section
                  className={styles.record}
                  aria-label={`${person.name} on the record`}
                  data-person-record=""
                  tabIndex={-1}>
                  <p className={styles.label}>On the record</p>
                  {person.evidence ? (
                    <ul className={styles.evidenceList}>
                      {person.evidence.map((item) => (
                        <li key={item.url}>
                          {/* Our description of the source: its dates read the
                              house way; anything it quotes stays as quoted. */}
                          <BidiText text={datesInProse(item.shows)} />{' '}
                          <a href={item.url} rel="noopener nofollow" target="_blank">
                            source
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.loading} role="status">
                      {evidenceFailed ? (
                        <>
                          Sources did not load.{' '}
                          <button type="button" className={styles.retry} onClick={retryEvidence}>
                            Retry loading sources
                          </button>
                        </>
                      ) : (
                        'Loading sources…'
                      )}
                    </p>
                  )}
                </section>
              ) : (
                <p className={styles.evidenceLink}>
                  <a href={evidenceHref}>Why this person is listed</a>
                </p>
              )}
            </div>

            {open ? (
              <div className={styles.bodyAside}>
                {works.length > 0 ? (
                  <div className={styles.block}>
                    <p className={styles.label}>On this site</p>
                    <ul className={styles.plainList}>
                      {works.map((row) => (
                        <li key={row.id}>
                          <Link to={row.href}>{row.name}</Link>
                          {row.kind || row.pick ? (
                            <span className={styles.quiet}>
                              {' '}· {[row.kind, row.pick ? 'Featured' : null].filter(Boolean).join(' · ')}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {covers.length > 0 ? (
                  <div className={styles.block}>
                    <p className={styles.label} id={`covers-${rowKey}`}>Tools covered</p>
                    <ul className={styles.chips} aria-labelledby={`covers-${rowKey}`}>
                      {covers.map((tool) => (
                        <li key={tool.id}>
                          <button
                            type="button"
                            className={styles.chip}
                            aria-label={`Everyone who covers ${tool.name}`}
                            onClick={() => onFollowTool?.(tool.id)}>
                            {tool.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div className={styles.block}>
                  <p className={styles.label} id={`topics-${rowKey}`}>Topics, on the Learning map</p>
                  <ul className={styles.chips} aria-labelledby={`topics-${rowKey}`}>
                    {person.topics.map((topic) => (
                      <li key={topic}>
                        <Link className={styles.chip} to={`/learning?topic=${topic}`}>
                          {TOPIC_LABELS[topic] ?? topic}
                          {/* Things to learn from, not people: the rail
                              counts people for the same topic name. */}
                          {topicCounts[topic] ? (
                            <span className={styles.chipCount}>{topicCounts[topic].toLocaleString('en-US')} to learn from</span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                {similar.length > 0 ? (
                  <p className={styles.similar}>
                    <span className={styles.label}>Similar</span>{' '}
                    {similar.map((other, index) => (
                      <span key={other.id}>
                        {index > 0 ? ', ' : ''}
                        <a href={`#person-${other.id}`} onClick={(event) => onOpenPerson?.(other.id, event)}>
                          {other.name}
                        </a>
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          {open ? (
            <p className={styles.checked}>
              Checked{' '}
              {isoDay(person.checked) ? (
                <time dateTime={person.checked}>{formatDay(person.checked)}</time>
              ) : (
                person.checked
              )}
              {region ? ` · ${region}` : ''}
              {' · '}
              <a href={evidenceHref}>permanent link</a>
            </p>
          ) : null}
        </div>
      </details>

      {/* Beside the name, outside the <summary> (a link inside a disclosure's
          button is a button in a button): the other accounts as marks, then
          the one place to follow them. Hidden while the row is open — its
          body starts with the same links, named — and on a phone, where the
          sheet carries them. The server prints them for everyone, so every
          public link works without JavaScript. */}
      <div className={styles.actions} data-row-actions="">
        {others.map((key) => (
          <a
            key={key}
            className={styles.mark}
            href={person.links[key]}
            rel="noopener nofollow"
            target="_blank"
            title={linkLabel(key, person.links[key] ?? '')}
            aria-label={`${linkLabel(key, person.links[key] ?? '')} — ${person.name} (opens in a new tab)`}>
            <PlatformGlyph kind={key} />
          </a>
        ))}
        <FollowLink person={person} className={styles.follow} />
      </div>
    </li>
  );
});

export default PersonRow;

/**
 * The compact row, for other pages: the same face, name, role, language and
 * follow link, with no body. The name links to the person's row on /people,
 * which opens there.
 */
export function PersonRowCompact({
  person,
  base,
  endonyms,
  languageLabels,
  reason,
}: Pick<PersonRowProps, 'person' | 'base' | 'endonyms' | 'languageLabels' | 'reason'>): React.ReactElement {
  return (
    <li className={`${styles.item} ${styles.compact}`} data-person-row="compact">
      <div className={styles.head}>
        <span className={styles.faceSlot}>
          <PersonFace person={person} base={base} size={40} />
        </span>
        <span className={styles.who}>
          <Link className={styles.nameLink} to={`/people#person-${person.id}`}>
            <EntryName name={person.name} contentLanguage={personOtherLanguage(person)} />
          </Link>{' '}
          <span className={styles.kind}>{PERSON_TYPE_SINGULAR[person.personType] ?? person.personType}</span>
        </span>
        <Facts person={person} endonyms={endonyms} languageLabels={languageLabels} />
        <span className={`${styles.line} ${reason ? styles.reason : ''}`}>
          {reason ?? (
            <>
              {person.role}
              {orgSuffix(person)}
            </>
          )}
        </span>
      </div>
      <div className={styles.actions}>
        <FollowLink person={person} className={styles.follow} />
      </div>
    </li>
  );
}
