/**
 * The field map on /explore's stage (2026-11-11): the eighteen areas in two
 * columns beside the words, every area a link, its authored connections
 * drawn only for the area pointed at, focused or chosen, and one dossier per
 * area for the stage's card.
 *
 * Every state is an address. Each area on the map is an in-page link to its
 * own dossier (/explore#<area>), so without scripting choosing an area makes
 * its dossier the :target and CSS shows it in the card's place, its lines
 * lit. With scripting the stage (src/components/ExploreDiscovery) owns the
 * one selection: an area is the word `topic:<area>` in the address
 * (?node=…), `#<area>` is still accepted, and `data-sel` on the field pane
 * says which area is chosen, so the same rules light it.
 *
 * Geometry is the projection's compact layout (plugins/explore-views/
 * _field.js): every number a share of the map's own box, so one drawing fills
 * a tall pane or a short one and the card's thumbnail. On a phone the areas
 * flow as a two-column grid of short tiles and no line is drawn (the
 * dossier says every connection in words).
 *
 * The lighting is CSS generated from the connection list (fieldCss), keyed on
 * `data-sel` (scripted) or `:target` (not), so it behaves the same either way.
 * The words and the map light each other: pointing at a word lights the
 * areas the site places it in (its `data-areas`), and pointing at an area
 * quiets the words it does not hold.
 */
import type {CSSProperties, ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import EntryName from '@site/src/components/EntryName';
import Icon from '@site/src/components/Icon';
import {areaLabel, countOf, type ExploreLinks} from '@site/src/components/Explore';
import {AreaIcon} from '@site/src/components/Explore/icons';
import styles from './styles.module.css';

interface Pick {
  id: string;
  name: string;
  /** Where the area's guide links the tool (its page, or its shelf). */
  href?: string | null;
}

/** A cloud word an area's dossier offers (plugins/explore-views/outline.js). */
interface AreaWord {
  id: string;
  label: string;
  kind: string;
  /** The word's own Hub page, for a reader without scripting. */
  href: string | null;
}

export interface FieldArea {
  gist: string | null;
  picks: Pick[];
  meaning?: string | null;
  doFirst?: {href: string; title: string; time: string | null; computer?: true} | null;
  /** The cloud words placed in this area: at most two tools, then ideas,
   * then goals (plugins/explore-views/outline.js). */
  words?: AreaWord[];
  /** The area's own word in the cloud. */
  cloud?: string | null;
}

export interface FieldConnection {
  a: string;
  b: string;
  text: string;
  source: string;
}

/** The compact layout (plugins/explore-views/_field.js): tops and heights
 * are percentages of the map's height, a column is `colWidth`% wide, and
 * the lines are drawn in a 100-wide box `height` units tall. */
export interface FieldGeometry {
  height: number;
  viewBox: string;
  colWidth: number;
  tile: number;
  zones: Array<{key: string; col: number; top: number; height: number; areas: string[]}>;
  /** Each area's column, top and height, as shares of the map's box. */
  nodes: Record<string, {col: number; top: number; h: number}>;
  edges: Array<{a: string; b: string; d: string}>;
  order: string[];
}

export interface FieldZone {
  key: string;
  label: string;
  areas: string[];
  hue: number;
}

/** The map's "begin here" cue: the areas the page's first way in suggests,
 * in that door's own words (the projection's `begin`). */
export interface FieldBegin {
  door: string;
  chip: string;
  areas: string[];
}

/** One connection seen from an area: the other area and the sentence. */
export interface Near {
  other: string;
  text: string;
}

/** The pairs that name `topic`, from the one list the page ships (in its
 * order), so each sentence travels once. */
export function nearOf(topic: string, connections: FieldConnection[]): Near[] {
  return connections.flatMap((pair) =>
    pair.a === topic ? [{other: pair.b, text: pair.text}] : pair.b === topic ? [{other: pair.a, text: pair.text}] : [],
  );
}

/**
 * The lighting, one block per area K:
 *   chosen   — `[data-sel=K]` (scripted) or K's dossier is the :target (not):
 *              K's dossier shows, K is filled, the areas it connects to are
 *              outlined, its lines drawn in blue;
 *   pointed  — K's tile is hovered or focused: its lines and neighbours are
 *              previewed, and the cloud's words it does not hold quieten.
 * And for every word in the cloud placed in K, pointed at or focused: K is
 * outlined on the map. Topic keys are lower-case ids: nothing needs escaping.
 */
export function fieldCss(topics: string[], connections: FieldConnection[]): string {
  const chosen = (key: string) => `[data-field]:is([data-sel="${key}"],:not([data-sel]):has([data-dossier="${key}"]:target))`;
  const pointed = (key: string) => `[data-field]:has([data-node="${key}"]:is(:hover,:focus-visible))`;
  const nodes = (keys: string[]) => keys.map((key) => `a[data-node="${key}"]`).join(',');
  const blocks = topics.map((key) => {
    const near = nearOf(key, connections).map((pair) => pair.other);
    const c = chosen(key);
    const p = pointed(key);
    return [
      `${c} [data-dossier="${key}"]{display:var(--dossier-display,block)}`,
      `${c} a[data-node="${key}"]{--node-ring:var(--field-chosen-ring);--node-bg:var(--field-chosen-bg);--node-ink:var(--field-chosen-ink);--node-icon:var(--field-chosen-ink)}`,
      `${c} [data-thumb-node="${key}"]{--thumb-fill:var(--field-chosen-bg);--thumb-ring:var(--field-chosen-ring)}`,
      near.length ? `${c} :is(${nodes(near)}){--node-ring:var(--field-near-ring);--node-ink:var(--field-ink)}` : '',
      near.length ? `${c} :is(${near.map((other) => `[data-thumb-node="${other}"]`).join(',')}){--thumb-ring:var(--field-near-ring)}` : '',
      `${c} path[data-ends~="${key}"]{--edge:var(--field-chosen-ring);--edge-w:2;opacity:1}`,
      `${p} path[data-ends~="${key}"]{--edge:var(--field-point-edge);opacity:1}`,
      near.length ? `${p} :is(${nodes(near)}){--node-ring:var(--field-near-ring)}` : '',
    ].join('');
  });
  // Pointing at one sentence in a dossier thickens its own line.
  const pairBlocks = connections.map(
    ({a, b}) =>
      `[data-field]:has(:is([data-dossier="${a}"] [data-rel="${b}"],[data-dossier="${b}"] [data-rel="${a}"]):is(:hover,:focus-within)) path[data-ends="${a} ${b}"]{--edge-w:3}`,
  );
  // A word in the cloud, pointed at or focused: the areas it is placed in
  // light up. And the other way: an area pointed at quiets the words it does
  // not hold (the stage is the common ancestor, `data-explore`).
  const wordBlocks = topics.map(
    (key) =>
      `[data-explore]:has(a[data-areas~="${key}"]:is(:hover,:focus-visible)) [data-field] a[data-node="${key}"]{--node-ring:var(--field-near-ring);--node-bg:var(--field-near-bg)}` +
      `[data-explore]:has([data-field] a[data-node="${key}"]:is(:hover,:focus-visible)) #discovery-words a[data-discovery-node]:not([data-areas~="${key}"]){opacity:var(--word-quiet)}`,
  );
  return [...blocks, ...pairBlocks, ...wordBlocks].join('\n');
}

/** The variables that place an area, a zone or the map. */
function place(vars: Record<string, string | number>): CSSProperties {
  return vars as CSSProperties;
}

/** Where a word opens: in the cloud, once scripting runs; before that (or
 * without it), on the word's own Hub page. */
function wordHref(id: string, href: string | null, ready: boolean): string {
  const inCloud = `/explore?node=${encodeURIComponent(id)}`;
  return ready ? inCloud : href ?? inCloud;
}

function ZoneHeading({zone, style}: {zone: FieldZone; style: CSSProperties}): ReactNode {
  useBrokenLinks().collectAnchor(`zone-${zone.key}`);
  return (
    <h3 id={`zone-${zone.key}`} className={styles.zoneLabel} style={style}>
      {zone.label}
    </h3>
  );
}

/**
 * The eighteen areas as two columns of tiles. A tile is an in-page link to
 * its dossier; the stage turns a click into the one selection. `lit` marks
 * the areas the open word sits in, `begin` the first way in's areas.
 */
export function StageMap({
  zones,
  geometry,
  begin,
  lit,
  chosen,
}: {
  zones: FieldZone[];
  geometry: FieldGeometry;
  begin: FieldBegin | null;
  lit: string[];
  chosen: string | null;
}): ReactNode {
  const zoneByKey = Object.fromEntries(zones.map((zone) => [zone.key, zone]));
  const left = (col: number) => (col === 0 ? 0 : 100 - geometry.colWidth);
  return (
    <div className={styles.map} style={place({'--col-w': `${geometry.colWidth}%`, '--tile-h': `${geometry.tile}%`})}>
      <svg className={styles.edges} viewBox={geometry.viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {geometry.edges.map((edge) => (
          <path key={`${edge.a}--${edge.b}`} d={edge.d} data-ends={`${edge.a} ${edge.b}`} className={styles.edge} />
        ))}
      </svg>
      {geometry.zones.map((box) => {
        const zone = zoneByKey[box.key];
        if (!zone) return null;
        return (
          <section key={zone.key} className={styles.zone} data-zh={zone.hue} aria-labelledby={`zone-${zone.key}`}>
            <ZoneHeading zone={zone} style={place({'--x': `${left(box.col)}%`, '--y': `${box.top}%`})} />
            <ul className={styles.nodes}>
              {box.areas.map((topic) => {
                const node = geometry.nodes[topic];
                const isBegin = begin ? begin.areas.includes(topic) : false;
                return (
                  <li key={topic} className={styles.nodeItem} style={place({'--x': `${left(node.col)}%`, '--y': `${node.top}%`, '--tile-h': `${node.h}%`})}>
                    <a
                      href={`#${topic}`}
                      className={styles.node}
                      data-node={topic}
                      data-go={topic}
                      data-begin={isBegin ? '' : undefined}
                      data-lit={lit.includes(topic) ? '' : undefined}
                      aria-describedby={isBegin ? 'field-begin' : undefined}
                      aria-current={chosen === topic ? 'true' : undefined}>
                      <AreaIcon topic={topic} size={16} className={styles.nodeIcon} />
                      {/* A name never breaks at its own hyphen. */}
                      <span className={styles.nodeName}>{areaLabel(topic).replace('-', '‑')}</span>
                      {isBegin ? <span className={styles.beginMark} aria-hidden="true" /> : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** The map's one mark, said once in the pane's head (2026-11-12: at the
 * shorter column's foot it sat on the last tile once two-line names took
 * their room). The tiles it marks point to it. */
export function BeginKey({begin}: {begin: FieldBegin | null}): ReactNode {
  if (!begin) return null;
  return (
    <p id="field-begin" className={styles.beginKey}>
      <span className={styles.beginMark} aria-hidden="true" />
      <span>
        Where <a href={`#${begin.door}`}>“{begin.chip}”</a> begins
      </span>
    </p>
  );
}

/**
 * The map drawn small at the top of the stage's card: where the open word
 * (or the chosen area) sits, without leaving the card. For the eye only; its
 * button says what pressing it does.
 */
export function MapThumb({geometry, lit}: {geometry: FieldGeometry; lit: string[]}): ReactNode {
  const x = (col: number) => (col === 0 ? 0 : 100 - geometry.colWidth);
  return (
    <svg className={styles.thumb} viewBox={geometry.viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {geometry.edges.map((edge) => (
        <path key={`${edge.a}--${edge.b}`} d={edge.d} data-ends={`${edge.a} ${edge.b}`} className={styles.edge} />
      ))}
      {Object.entries(geometry.nodes).map(([key, node]) => (
        <rect
          key={key}
          data-thumb-node={key}
          data-lit={lit.includes(key) ? '' : undefined}
          className={styles.thumbNode}
          x={x(node.col)}
          y={((node.top + node.h * 0.08) / 100) * geometry.height}
          width={geometry.colWidth}
          height={((node.h * 0.84) / 100) * geometry.height}
          rx={1.2}
        />
      ))}
    </svg>
  );
}

/**
 * One area's dossier: the stage's card when the area is chosen. What it is,
 * its guide (the view's one filled button), one thing to do first, the tools
 * its guide shows first, and every connection with its sentence, each other
 * area a link that walks the map to it.
 */
export function Dossier({
  topic,
  zone,
  area,
  near,
  links,
  ready,
  back = null,
  chosen = false,
}: {
  topic: string;
  zone: FieldZone;
  area: FieldArea;
  near: Near[];
  links: ExploreLinks;
  /** Scripting runs: words open in the cloud, not on their own pages. */
  ready: boolean;
  /** The stage's way back one selection, beside the name (a phone's
   * summary shows it; the stage's trail carries it on a wider screen). */
  back?: ReactNode;
  /** The stage's one selection: its guide link is the card's page link. */
  chosen?: boolean;
}): ReactNode {
  useBrokenLinks().collectAnchor(topic);
  useBrokenLinks().collectAnchor(`${topic}-connects`);
  const name = areaLabel(topic);
  return (
    <article id={topic} className={styles.dossier} data-dossier={topic} data-zh={zone.hue} aria-labelledby={`${topic}-name`}>
      <div className={styles.dossierHead} data-dossier-head="">
        <p className={styles.dossierZone} data-dossier-zone="">
          {zone.label}
          {/* Without scripting, the way out of a :target; with it, the
              trail's Back and Escape step back. */}
          <a href="#discovery" className={styles.close} data-clear="" aria-label={`Close ${name}`}>
            <Icon name="close" size={16} />
          </a>
        </p>
        <div className={styles.dossierTitleRow}>
          {/* The card's title, as a word's card names its word. */}
          <h2 id={`${topic}-name`} className={styles.dossierName} tabIndex={-1}>
            <span className={styles.dossierIcon}>
              <AreaIcon topic={topic} size={20} />
            </span>
            {name}
          </h2>
          {back}
        </div>
        <p id={`${topic}-meaning`} className={styles.dossierMeaning} data-dossier-meaning="">{area.meaning ?? area.gist}</p>
        <Link to={links.area[topic]} className={styles.openGuide} data-discovery-page={chosen ? '' : undefined}>
          <span>
            Open the <span className={styles.srOnly}>{name} </span>guide
          </span>
          <Icon name="arrow-right" size={16} />
        </Link>
      </div>
      <div className={styles.dossierBody} data-dossier-body="">
        {area.doFirst || area.picks.length > 0 ? (
          <dl className={styles.facts}>
            {area.doFirst ? (
              <div className={styles.fact}>
                <dt>Do this first</dt>
                <dd>
                  <Link to={area.doFirst.href}>{area.doFirst.title}</Link>
                  {area.doFirst.time ? <span className={styles.factNote}> · {area.doFirst.time}</span> : null}
                  {area.doFirst.computer ? <span className={styles.factNote} data-do-first-computer=""> · needs a computer</span> : null}
                </dd>
              </div>
            ) : null}
            {area.picks.length > 0 ? (
              <div className={styles.fact}>
                <dt>Tools to try</dt>
                <dd>
                  {area.picks.map((pick, index) => (
                    <span key={pick.id}>
                      {index > 0 ? <span aria-hidden="true"> · </span> : null}
                      {pick.href ? (
                        <Link to={pick.href}>
                          <EntryName name={pick.name} id={pick.id} />
                        </Link>
                      ) : (
                        <EntryName name={pick.name} id={pick.id} />
                      )}
                    </span>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {!ready && (area.words ?? []).length > 0 ? (
          <p className={styles.dossierWords}>
            <span className={styles.factLabel}>Words: </span>
            {(area.words ?? []).map((word, index) => (
              <span key={word.id}>
                {index > 0 ? <span aria-hidden="true"> · </span> : null}
                <Link to={wordHref(word.id, word.href, ready)} data-word={word.id}>
                  {word.label}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
        {near.length > 0 ? (
          <section id={`${topic}-connects`} className={styles.nearBlock} data-near-of={topic} aria-labelledby={`${topic}-connects-head`}>
            <h3 id={`${topic}-connects-head`} className={styles.nearHead}>
              Connects to {countOf(near.length, 'area', 'areas')}
            </h3>
            <ul className={styles.near}>
              {near.map((pair) => (
                <li key={pair.other} className={styles.nearItem} data-rel={pair.other}>
                  <a href={`#${pair.other}`} className={styles.nearName} data-go={pair.other}>
                    <AreaIcon topic={pair.other} size={16} /> {areaLabel(pair.other)}
                  </a>
                  <p className={styles.nearText}>{pair.text}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </article>
  );
}

export {styles as fieldStyles};
