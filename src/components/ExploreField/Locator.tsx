/**
 * An area guide's locator (2026-10-26): where the area sits among the others,
 * in the guide's header.
 *
 *   - The /explore field map drawn small: this area filled, the areas it
 *     connects to outlined, its lines in blue, every other area a faint bar.
 *     The drawing is one link back to the map with this area chosen
 *     (/explore#<area>), where each line is explained.
 *   - Under it, the areas it connects to, by name, each a link to its own
 *     guide (the guide's "How it connects" list, in its order): a reader can
 *     step sideways without scrolling to the end.
 *
 * On a phone the drawing is left out (too small to read) and the names stay,
 * as one line under the guide's title, led by the zone the area sits in (the
 * guide's kicker names it on a wider screen; on a phone the subject's tab row
 * takes that line's place).
 *
 * The drawing is decorative (aria-hidden): the link's words say what it does.
 * Numbers are the projection's (plugins/explore-views/_field.js locatorOf):
 * the same geometry the landing draws, in its own units.
 */
import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {areaLabel} from '@site/src/components/Explore';
import Icon from '@site/src/components/Icon';
import styles from './locator.module.css';

export interface LocatorData {
  viewBox: string;
  zones: Array<{key: string; hue: number; box: [number, number, number, number]}>;
  nodes: Array<{key: string; box: [number, number, number]; role: 'self' | 'near' | null}>;
  edges: Array<{d: string; lit: boolean}>;
  near: number;
}

/** A label's height in the map's units (its rows are 54 apart). */
const NODE_H = 30;

export default function Locator({
  topic,
  locator,
  href,
  near,
  zone,
}: {
  topic: string;
  locator: LocatorData;
  /** The map, with this area chosen. */
  href: string;
  /** The areas this one connects to, in the guide's order, each with its
   * guide's address. */
  near: Array<{other: string; href: string}>;
  /** The zone's name, at the head of the names line on a phone only. */
  zone?: string;
}): ReactNode {
  const name = areaLabel(topic);
  return (
    <nav className={styles.locator} data-locator-box="" aria-label={`Where ${name} sits in the field`}>
      <Link to={href} className={styles.mapLink} data-locator="">
        <svg className={styles.map} viewBox={locator.viewBox} aria-hidden="true" focusable="false">
          {locator.zones.map((z) => (
            <rect key={z.key} className={styles.zone} data-zh={z.hue} x={z.box[0]} y={z.box[1]} width={z.box[2]} height={z.box[3]} rx={14} />
          ))}
          {locator.edges.map((edge) => (edge.lit ? null : <path key={edge.d} className={styles.edge} d={edge.d} />))}
          {locator.edges.map((edge) => (edge.lit ? <path key={edge.d} className={`${styles.edge} ${styles.lit}`} d={edge.d} /> : null))}
          {locator.nodes.map((node) => (
            <rect
              key={node.key}
              className={styles.node}
              data-role={node.role ?? undefined}
              x={node.box[0]}
              y={node.box[1] - NODE_H / 2}
              width={node.box[2]}
              height={NODE_H}
              rx={7}
            />
          ))}
        </svg>
        <span className={styles.see}>
          See it in the field <Icon name="arrow-right" size={16} />
        </span>
      </Link>
      {near.length > 0 || zone ? (
        <p className={styles.near}>
          {zone ? (
            <span className={styles.zoneName}>
              {zone}
              {near.length > 0 ? <span aria-hidden="true" className={styles.sep}> · </span> : null}
            </span>
          ) : null}
          {near.length > 0 ? <span className={styles.nearLabel}>Connects to </span> : null}
          {near.map((item, index) => (
            <span key={item.other} className={styles.nearItem}>
              {index > 0 ? <span aria-hidden="true" className={styles.sep}> · </span> : null}
              <Link to={item.href}>{areaLabel(item.other)}</Link>
            </span>
          ))}
        </p>
      ) : null}
    </nav>
  );
}
