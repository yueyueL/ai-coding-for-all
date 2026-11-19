import type {ReactNode} from 'react';
import {useMemo} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useBaseUrlUtils} from '@docusaurus/useBaseUrl';
import {
  PageMetadata,
  HtmlClassNameProvider,
  ThemeClassNames,
  usePluralForm,
} from '@docusaurus/theme-common';
import Translate, {translate} from '@docusaurus/Translate';
import SearchMetadata from '@theme/SearchMetadata';
import Unlisted from '@theme/ContentVisibility/Unlisted';
import Heading from '@theme/Heading';
import {LEVEL_LABELS, COST_LABELS} from '@site/src/components/ResourceMeta';
import {
  compareSections,
  SECTION_LABELS,
  type MaterialEntry,
} from '@site/src/data/materials';
import rawEntries from '@generated/materials-index/default/entries.json';
import styles from './styles.module.css';

const entries = rawEntries as MaterialEntry[];

/*
 * Why this page is swizzled.
 *
 * The default tag page is one flat alphabetical list of titles. On this site the
 * most likely click from /materials — "Free" — landed on 259 of them, a third of
 * which were the hub's own essays sitting indistinguishably among
 * source-checked external entries, with none of the level, cost or kind
 * information the frontmatter already carries. A reader could not tell what
 * they were looking at or where to start.
 *
 * So: group by shelf, and label every row with what kind of thing it is plus its
 * level and cost. The data all exists in the build-time catalog index; nothing
 * new is collected. Titles stay links to the same pages, and the tag
 * description, "View all tags" link and unlisted banner are kept from the
 * original so nothing regresses.
 */

interface TagDoc {
  id: string;
  title: string;
  description?: string;
  permalink: string;
}

interface Props {
  tag: {
    label: string;
    description?: string;
    allTagsPath: string;
    count: number;
    unlisted?: boolean;
    items: TagDoc[];
  };
}

// "314 pages tagged “Free”", not the theme's "314 docs tagged with "Free"":
// "docs" is the framework's word for a page, and readers call them pages.
function useNDocsTaggedPlural() {
  const {selectMessage} = usePluralForm();
  return (count: number) =>
    selectMessage(
      count,
      translate(
        {
          id: 'tagPage.title.nPagesTagged',
          message: 'One page tagged|{count} pages tagged',
        },
        {count: count.toLocaleString('en-US')},
      ),
    );
}

function usePageTitle(props: Props) {
  const nDocsTaggedPlural = useNDocsTaggedPlural();
  return translate(
    {
      id: 'tagPage.title',
      message: '{nDocsTagged} “{tagName}”',
    },
    {nDocsTagged: nDocsTaggedPlural(props.tag.count), tagName: props.tag.label},
  );
}

/**
 * Look up catalog metadata for a tag page's document.
 *
 * The index stores permalinks without the site's baseUrl while the tag page's
 * items carry it, so the map is keyed on the index permalink passed through
 * withBaseUrl rather than by trimming a prefix off the other side.
 */
function useEntryLookup(): Map<string, MaterialEntry> {
  const {withBaseUrl} = useBaseUrlUtils();
  return useMemo(
    () =>
      new Map(
        entries.map((entry) => [withBaseUrl(entry.permalink), entry]),
      ),
    [withBaseUrl],
  );
}

function Badges({entry}: {entry: MaterialEntry | undefined}): ReactNode {
  // A page with no catalog metadata renders no badges rather than empty ones —
  // landing pages and a handful of guides legitimately have none.
  if (entry === undefined) {
    return null;
  }
  const level = entry.level === null ? undefined : LEVEL_LABELS[entry.level];
  const cost = entry.cost === null ? undefined : COST_LABELS[entry.cost];
  return (
    <p className={styles.badges}>
      {/* The distinction the flat list hid: did we write this, or did we check
          the sources for something made elsewhere? Neither label rates it. */}
      <span className={clsx(styles.badge, styles.kind)}>
        {entry.external ? (
          <Translate id="tagPage.kind.external.v2">
            From elsewhere, checked at the source
          </Translate>
        ) : (
          <Translate id="tagPage.kind.written">Written here</Translate>
        )}
      </span>
      {level !== undefined && (
        <span className={styles.badge}>{level()}</span>
      )}
      {cost !== undefined && <span className={styles.badge}>{cost()}</span>}
      {entry.lastChecked !== null && (
        <time
          className={styles.badge}
          dateTime={entry.lastChecked}>
          <Translate id="catalog.checked" values={{date: entry.lastChecked}}>
            {'Checked {date}'}
          </Translate>
        </time>
      )}
    </p>
  );
}

/**
 * Which shelf a document belongs to.
 *
 * Normally the catalog index knows, but the index deliberately skips landing
 * pages and one of those carries tags, so fall back to reading the section out
 * of the permalink. Without this the Handbook's own landing page turned up under
 * "Elsewhere" on every tag it appears on. Anything neither route can place still
 * renders, in a final group, so a tag page cannot silently drop a page.
 */
function sectionFromPermalink(permalink: string): string {
  const match = permalink.match(/\/docs\/([^/]+)/);
  return match === null ? '' : match[1];
}

function TagDocList({docs}: {docs: TagDoc[]}): ReactNode {
  const lookup = useEntryLookup();
  const {selectMessage} = usePluralForm();
  const groups = new Map<string, TagDoc[]>();
  for (const doc of docs) {
    const section =
      lookup.get(doc.permalink)?.section ?? sectionFromPermalink(doc.permalink);
    const bucket = groups.get(section);
    if (bucket === undefined) {
      groups.set(section, [doc]);
    } else {
      bucket.push(doc);
    }
  }
  const ordered = [...groups.keys()].sort(compareSections);

  return (
    <>
      {ordered.map((section) => {
        const docsInSection = groups.get(section)!;
        return (
          <section key={section} className={styles.group}>
            <Heading as="h2" className={styles.groupHeading}>
              {SECTION_LABELS[section] ?? (
                <Translate id="tagPage.section.other">Elsewhere</Translate>
              )}{' '}
              {/* "1 page", not "1 pages": a section often holds one. */}
              <span className={styles.groupCount}>
                {selectMessage(
                  docsInSection.length,
                  translate(
                    {id: 'tagPage.section.count.v2', message: '1 page|{count} pages'},
                    {count: docsInSection.length},
                  ),
                )}
              </span>
            </Heading>
            <ul className={styles.docList} role="list">
              {docsInSection.map((doc) => (
                <li key={doc.id} className={styles.doc}>
                  <Link className={styles.docTitle} to={doc.permalink}>
                    {doc.title}
                  </Link>
                  <Badges entry={lookup.get(doc.permalink)} />
                  {doc.description && (
                    <p className={styles.docDescription}>{doc.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function DocTagDocListPageMetadata({
  title,
  tag,
}: Props & {title: string}): ReactNode {
  return (
    <>
      <PageMetadata title={title} description={tag.description} />
      <SearchMetadata tag="doc_tag_doc_list" />
    </>
  );
}

function DocTagDocListPageContent({
  tag,
  title,
}: Props & {title: string}): ReactNode {
  return (
    <HtmlClassNameProvider
      className={clsx(ThemeClassNames.page.docsTagDocListPage)}>
      <div className="container margin-vert--lg">
        <div className="row">
          <main className="col col--8 col--offset-2">
            {tag.unlisted && <Unlisted />}
            <header className={styles.header}>
              <Heading as="h1">{title}</Heading>
              {tag.description && <p>{tag.description}</p>}
              <p className={styles.headerHint}>
                <Translate id="tagPage.grouped.hint.v2">
                  Grouped by section, because a tag reaches across the whole
                  site. “Written here” means we wrote it. “From elsewhere”
                  means someone else made it and we traced its claims to
                  official sources — not that we rate it or went through it end
                  to end. A checked date says when we read those sources.
                </Translate>{' '}
                <Link to="/materials">
                  <Translate id="tagPage.browseAll">
                    Browse everything by level, cost, or kind
                  </Translate>
                </Link>
                {' · '}
                <Link href={tag.allTagsPath}>
                  <Translate id="theme.tags.tagsPageLink">
                    View all tags
                  </Translate>
                </Link>
              </p>
            </header>
            <TagDocList docs={tag.items} />
          </main>
        </div>
      </div>
    </HtmlClassNameProvider>
  );
}

export default function DocTagDocListPage(props: Props): ReactNode {
  const title = usePageTitle(props);
  return (
    <>
      <DocTagDocListPageMetadata {...props} title={title} />
      <DocTagDocListPageContent {...props} title={title} />
    </>
  );
}
