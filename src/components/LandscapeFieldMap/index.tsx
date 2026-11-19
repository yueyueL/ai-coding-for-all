import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Translate, {translate} from '@docusaurus/Translate';
import PillarMark from '@site/src/components/PillarMark';
import styles from './styles.module.css';

/**
 * THE FIELD MAP: the Landscape's first screen (whole-site round, 2026-11-11;
 * audit/landscape.md, "Atlas plates" A). The three pillars side by side under
 * their colour rules, each divided into its areas as cells whose sizes follow
 * what they hold, so the shape of the field is read before a single name:
 * which parts are large, which are small, what sits beside what. A cell is
 * one link to its area, with its name, its count and the logos of its
 * Featured entries.
 *
 * It replaces "What's on the map", a table of contents of sixty shelf names
 * that pushed the first entry a screen and a half down. The shelf names are
 * in the rail beside the map and in the phone's Contents sheet.
 *
 * GEOMETRY IS DATA. The proportions (`layout`) are written at build time by
 * plugins/lib/plate-layout.js from entry counts, square-root scaled so the
 * largest area does not squeeze the smallest out of sight; every cell prints
 * its real count. Nothing is measured in the browser.
 *
 * ON A PHONE the pillars are three tabs and one pillar's areas show at a
 * time, so the first entries start on the first screen. The tabs are the
 * pillars' own links: without JavaScript every pillar's areas are listed and
 * a tab goes to its pillar; with it, a press on another pillar shows that
 * pillar's areas, and a press on the chosen one goes to it. Then, and only
 * then, each tab says so to assistive technology: it is expanded when its
 * areas are the ones listed (aria-expanded, aria-controls), so "Resources,
 * link, collapsed" tells a screen-reader user what a press will do.
 */

export type FieldArea = {
  key: string;
  anchor: string;
  label: string;
  count: number;
  logos: readonly {id: string; name: string; logo: string}[];
};

export type FieldPillar = {
  key: string;
  label: string;
  count: number;
  areas: readonly FieldArea[];
};

export type FieldLayout = readonly {
  key: string;
  weight: number;
  rows: readonly {weight: number; cells: readonly {key: string; weight: number}[]}[];
}[];

/** Where the pillars are tabs; the stylesheet's phone breakpoint. */
const PHONE = '(max-width: 700px)';

const areasId = (titleId: string, pillar: string) => `${titleId}-${pillar}`;

function FieldLogo({logo}: {logo: string}): ReactNode {
  const src = useBaseUrl(logo);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      className={styles.logo}
      src={src}
      alt=""
      width={20}
      height={20}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default function LandscapeFieldMap({
  pillars,
  layout,
  titleId = 'landscape-contents-title',
}: {
  pillars: readonly FieldPillar[];
  layout: FieldLayout;
  titleId?: string;
}): ReactNode {
  // The pillar whose areas a phone shows. The first on the server and before
  // hydration, so nothing moves when scripts start.
  const [chosen, setChosen] = useState(pillars[0]?.key ?? '');
  // Whether the heads are tabs right now (a phone, with scripts): only then
  // do they carry a state. Set after mount, so the server HTML is plain links.
  const [tabs, setTabs] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setTabs(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const weights = new Map(layout.map((pillar) => [pillar.key, pillar]));
  const bandStyle = {
    '--field-columns': pillars.map((pillar) => `minmax(0, ${weights.get(pillar.key)?.weight ?? 1}fr)`).join(' '),
  } as CSSProperties;
  return (
    // The wrapper is the band's size container: the band lays itself out by
    // the room it has in text sizes (rem), so 200% text gets the two-row
    // layout a narrow window gets, not three columns of broken words.
    <div className={styles.wrap}>
    <div className={styles.field} style={bandStyle} data-landscape-field="">
      <h2 id={titleId} className={styles.title}>
        <Translate id="landscape.fieldMap.title">What’s on the map</Translate>
      </h2>
      {/* The build gate's "Map sections" navigation: one link per pillar. */}
      <nav className={styles.heads} aria-label={translate({id: 'landscape.fieldMap.sections', message: 'Map sections'})}>
        {pillars.map((pillar) => (
          <a
            key={pillar.key}
            className={styles.head}
            href={`#${pillar.key}`}
            data-pillar={pillar.key}
            data-chosen={chosen === pillar.key ? '' : undefined}
            aria-expanded={tabs ? chosen === pillar.key : undefined}
            aria-controls={tabs ? areasId(titleId, pillar.key) : undefined}
            onClick={(event) => {
              // Only where the pillars are tabs (a phone), and only for a
              // pillar that is not showing yet: the press shows its areas.
              if (chosen === pillar.key || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              if (!window.matchMedia(PHONE).matches) return;
              event.preventDefault();
              setChosen(pillar.key);
            }}>
            <PillarMark pillar={pillar.key} className={styles.icon} />
            <span className={styles.headName}>{pillar.label}</span>
            <span className={styles.headCount}>{pillar.count.toLocaleString('en-US')}</span>
          </a>
        ))}
      </nav>
      {pillars.map((pillar) => {
        const areas = new Map(pillar.areas.map((area) => [area.key, area]));
        const rows = weights.get(pillar.key)?.rows ?? [
          {weight: 1, cells: pillar.areas.map((area) => ({key: area.key, weight: 1}))},
        ];
        return (
          <nav
            key={pillar.key}
            id={areasId(titleId, pillar.key)}
            className={styles.areas}
            aria-label={translate({id: 'landscape.fieldMap.areas', message: '{pillar}: areas'}, {pillar: pillar.label})}
            data-pillar={pillar.key}
            data-chosen={chosen === pillar.key ? '' : undefined}>
            {rows.map((row, index) => (
              <div key={index} className={styles.row} style={{flexGrow: row.weight}}>
                {row.cells.map((cell) => {
                  const area = areas.get(cell.key);
                  if (!area) return null;
                  return (
                    <a key={area.key} className={styles.cell} href={`#${area.anchor}`} style={{flexGrow: cell.weight}}>
                      <span className={styles.cellText}>
                        <span className={styles.cellName}>{area.label}</span>{' '}
                        <span className={styles.cellCount}>{area.count.toLocaleString('en-US')}</span>
                      </span>
                      {area.logos.length > 0 ? (
                        <span className={styles.logos} aria-hidden="true">
                          {area.logos.map((item) => (
                            <FieldLogo key={item.id} logo={item.logo} />
                          ))}
                        </span>
                      ) : null}
                    </a>
                  );
                })}
              </div>
            ))}
          </nav>
        );
      })}
    </div>
    </div>
  );
}
