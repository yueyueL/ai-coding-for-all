/**
 * The one tile family of the three maps — /landscape, /learning and every
 * shelf page — decided on 2026-09-24 (scratchpad p2 DECISIONS, "Map design
 * decision", Direction A with the judge's changes), and /people since
 * 2026-09-25, which draws its own round plate (mapPlateClass), leads its fact
 * slot with a platform (mapLanguageChip) and asks for a pick's reason to run
 * the tile's width (mapTileClass's `wideReason`).
 *
 * WHAT IS SHARED HERE, AND WHAT IS NOT. Each page keeps its own native
 * <details>/<summary> wrapper, its own data-* markers (data-landscape-id,
 * data-learn-id), its own hash handling and card placement: those carry
 * contracts other code and the build gates read, and they differ for real
 * reasons (a deferred evidence card on the map, the evidence home on a shelf
 * page). What is shared is everything a reader SEES as the same thing:
 *
 *   - the tile face: a logo plate, the full name (wrapping, never a one-line
 *     ellipsis), one fact slot, and — for a Featured entry only — its
 *     reason; while a search or filter is active, a summary line under the
 *     name, so two look-alike rows can be told apart without opening them
 *     on /learning and /people the facts
 *     are one quiet line of words under the name (`factLine`, 2026-10-25);
 *   - the grid: even column counts set by the CONTAINER's width (4 / 2 / 1),
 *     picks first in the DOM and no `dense` packing, so the order on screen is
 *     the order a keyboard walks;
 *   - the phone fold: picks plus the first six rows, then a server-rendered
 *     "Show k more" disclosure that works without JavaScript;
 *   - the group bands and sub-group headings;
 *   - the card anatomy: name, what-line, fact strip, primary Open + Guide +
 *     Evidence, summary, why it is a pick, facts, other maps, similar;
 *   - since 2026-10-16, a pick's reason as its summary's description
 *     (`whyId`), which the Icons view (./show.tsx) relies on.
 *
 * "Show: Names · Icons only" and the icon name tag are ./show.tsx, which the
 * three maps import directly. Re-exported from here, they rode along in every
 * shelf page and /explore page that uses a MapTile helper: 47 route chunks,
 * for a switch none of them draws. It added 2.3 KB gzip to the university
 * courses page alone, which pushed it over its 250 KiB chunk ceiling in
 * validate-build (measured 2026-10-17).
 *
 * Nothing here decides WHICH rows are picks or how a shelf splits: that is
 * data (`landmark`, `intents`), read by the pages.
 */
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import {closesChipText, recordedDateText} from '@site/plugins/lib/day-words';
import {cohortChipText, cohortDay, type DateMeans} from '@site/src/lib/dayWords';
import CostLabel, {costClass} from '@site/src/components/CostLabel';
import {FOLD_PHONE, FOLD_PHONE_MAX_WIDTH, FOLD_WIDE, foldAtLeast} from '@site/plugins/lib/fold-rule';
import {versionChurnOnly} from '@site/src/lib/landscapeFilter';
import styles from './styles.module.css';

const ENDONYMS = languageEndonyms as Record<string, string>;
const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;

/** How many ordinary rows a list shows on a phone before its fold. Picks are
 * always shown; they are few by rule (at most ~4 per group). */
export const MAP_FOLD_ROWS = 6;

/** Plain-text cost words — the same ones every map, filter and card prints. */
export const MAP_COST_TEXT: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

/** One chip in a tile's fact slot. `status` chips (a closing date, a retired
 * service) sit on the warning surface and come first. */
export type MapChip = {
  key: string;
  text: string;
  lang?: string;
  status?: boolean;
  /** English words before `text` that are NOT in `lang` ("Taught in" before
   * "Español"). Drawn only by the fact line (MapTileFace's `factLine`). */
  prefix?: string;
  /** ...and after it ("and 2 more"). */
  suffix?: string;
  /** A status chip whose date is still far off: drawn on the fact line in
   * the plain chip's border, body ink, no warning fill. Still first, still a
   * chip; only a near or passed date shouts. Fact line only, so /landscape's
   * chips never change. */
  calm?: boolean;
  /** The recorded cost key ("freemium") on a cost chip, so a page may draw
   * it as the site's cost token (a dot sorted by class, then the word)
   * rather than a pill. Shelf pages do, since 2026-11-11. */
  cost?: string;
};

function baseCode(code: string): string {
  return code.split('-')[0].toLowerCase();
}

/** The reader's own name for a language, and its English name. */
export function languageNames(code: string): {endonym: string; english: string} {
  const base = baseCode(code);
  const english = LANGUAGE_LABELS[code] ?? LANGUAGE_LABELS[base] ?? code;
  const endonym = ENDONYMS[code] ?? ENDONYMS[base] ?? english;
  return {endonym, english};
}

/** Codes a row is published in that are not English, first-seen order. */
export function nonEnglishCodes(codes: readonly string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const code of codes ?? []) {
    const base = baseCode(code);
    if (base === 'en' || seen.has(base)) continue;
    seen.add(base);
    out.push(code);
  }
  return out;
}

/**
 * The fact slot: the fact that VARIES on this map, so the slot says something.
 *
 *   tools          cost, always — it is what separates two editors;
 *   everything     cost only when it is not Free (most learning material and
 *   else           most programmes are), plus a language tag, in the
 *                  language's own name and marked with `lang`, when the row is
 *                  published in something other than English.
 *
 * A status chip (lifecycle, a passed date) leads when the caller has one; the
 * caller decides it, because each map already words it.
 */
export function mapFactChips({
  pillar,
  cost,
  languageCodes,
  status,
}: {
  pillar: string;
  cost?: string | null;
  languageCodes?: readonly string[] | null;
  status?: string | null;
}): MapChip[] {
  const chips: MapChip[] = [];
  if (status) chips.push({key: 'status', text: status, status: true});
  const costKey = cost ?? 'unknown';
  if (pillar === 'tools' || costKey !== 'free') {
    chips.push({key: 'cost', text: MAP_COST_TEXT[costKey] ?? costKey, cost: costKey});
  }
  if (pillar !== 'tools') {
    const language = mapLanguageChip(languageCodes);
    if (language) chips.push(language);
  }
  return chips;
}

/**
 * The language tag of a fact slot, or null when the row is English only: the
 * language's own name, lang-marked, for one other language; "N languages" for
 * several. Shared by mapFactChips and by /people, whose fact slot leads with a
 * platform instead of a cost.
 */
export function mapLanguageChip(languageCodes: readonly string[] | null | undefined): MapChip | null {
  const others = nonEnglishCodes(languageCodes);
  if (others.length === 1) {
    // The language's own name, marked so a screen reader voices it in that
    // language — 한국어, not "Korean".
    return {key: 'lang', text: languageNames(others[0]).endonym, lang: others[0]};
  }
  if (others.length > 1) {
    // Not "العربية +19": which language happens to be listed first says
    // nothing, and an RTL name beside a number reorders into "19+ العربية".
    // The card lists them all.
    const english = (languageCodes ?? []).some((code) => baseCode(code) === 'en') ? 1 : 0;
    return {key: 'lang', text: `${others.length + english} languages`};
  }
  return null;
}

// The chip's words: short, because they share a line with the name, and a
// description rather than an order ("Check status" read as a button). The
// card prints the full sentence (a date, a note, the source) under the same
// words. 'check' is "Status unclear", not "No date announced": the record
// asks for its status to be checked at the source, and for an archived
// repository or an unpublished limit that is not about a date.
const LIFECYCLE_TEXT: Record<string, string> = {
  closing: 'Closing',
  retired: 'Retired',
  cohort: 'Starts on set dates',
  deadline: 'Has a deadline',
  check: 'Status unclear',
};

// A 'check' note describing the project rather than its version churn is
// src/lib/landscapeFilter.ts DORMANT_NOTE (versionChurnOnly), shared with the
// previews' availability rule since 2026-11-04.

/**
 * The status chip, in the words every map uses: a passed date, or a lifecycle
 * that is not "open". On a TOOL a 'check' status mostly flagged version churn
 * on healthy products, so it shows only when the note says the project itself
 * is dormant; on resources and opportunities it always shows — a closed call
 * with no next date, a frozen archive — which is what a reader planning
 * around one needs.
 *
 * A deadline or closing date with a day says the day — "Closes 20 Oct" — not
 * "Has a deadline", which made a reader open the card to learn the one fact
 * the chip existed for (the Commonwealth Master's date sat below the fold of
 * its open card on a phone, 2026-10-16). With `today` (the reader's UTC day,
 * after mount) the year is dropped inside the reader's own year, which makes
 * the chip no wider than the old words; without it — the server, no
 * JavaScript — the year is printed, because "20 Oct" could be any year.
 *
 * A cohort with a day says what the day is, in the Opportunity Navigator's
 * words (src/lib/dayWords.ts): "Apply by 1 Dec", "Starts 30 Nov", "Cohort
 * date 30 Nov", and "Closed 1 Nov 2026" once it has passed — on the reader's
 * clock after mount, and before it only when the build found the day behind
 * the catalogue's last update. Until 2026-11-12 every cohort said "Starts on
 * set dates", Code the Dream eleven days after its applications closed. Only
 * where the caller hands over the build's reading (`cohort`: the row's
 * cohortMeans and cohortPassed, plugins/materials-index.js), as /landscape
 * and the shelf pages do; a cohort without a day keeps the generic words.
 */
export function mapStatusText({
  pillar,
  lifecycle,
  lifecycleNote,
  lifecycleDate,
  passed = false,
  today = null,
  cohort = null,
}: {
  pillar: string;
  lifecycle?: string | null;
  lifecycleNote?: string | null;
  lifecycleDate?: string | null;
  passed?: boolean;
  today?: string | null;
  /** The build's reading of a cohort's day: what its note says the day is
   * (the row's cohortMeans) and whether it was behind the catalogue's last
   * update (cohortPassed). */
  cohort?: {means?: DateMeans | null; passedAtBuild?: boolean | null} | null;
}): string | null {
  if (passed) return 'Date passed';
  if (!lifecycle || lifecycle === 'open') return null;
  if (versionChurnOnly({lifecycle, lifecycleNote}, pillar)) {
    return null;
  }
  const day = cohort ? cohortDay({lifecycle, lifecycleDate, ...cohort}, today) : null;
  if (day) return cohortChipText(day, today);
  return closesChipText({lifecycle, lifecycleDate}, today) ?? LIFECYCLE_TEXT[lifecycle] ?? null;
}

/**
 * The words of a tile's accessible name after the name itself: status, the
 * cost (always — a screen reader cannot see the "Free unless marked" rule),
 * and the languages by their English names, since an aria-label is read in
 * the page's language.
 */
export function mapLabelWords({
  status,
  cost,
  languageCodes,
}: {
  status?: string | null;
  cost?: string | null;
  languageCodes?: readonly string[] | null;
}): string[] {
  const words: string[] = [];
  if (status) words.push(status);
  words.push(MAP_COST_TEXT[cost ?? 'unknown'] ?? cost ?? 'Cost unknown');
  const languages = mapLanguageWords(languageCodes);
  if (languages) words.push(languages);
  return words;
}

/** The non-English languages of a row by their English names, for an
 * accessible name ("Korean", "Hindi, Tamil and 2 more languages"), or null. */
export function mapLanguageWords(languageCodes: readonly string[] | null | undefined): string | null {
  const others = nonEnglishCodes(languageCodes);
  if (others.length === 0) return null;
  const names = others.slice(0, 3).map((code) => languageNames(code).english);
  return others.length > 3
    ? `${names.join(', ')} and ${others.length - 3} more languages`
    : names.join(', ');
}

/**
 * The tile's accessible name, the Landscape's pattern on every map:
 * "ChatGPT, Freemium, featured, expand for sources and links".
 * CHANGED 2026-10-31 (terms round): "featured" was "recommended pick"; the
 * site's word for an editorial highlight is Featured everywhere.
 * The reason and the summary line stay OUT of it: they are read in browse
 * mode, and putting prose in every tab stop is what made B's list tiring.
 */
export function mapTileLabel(
  name: string,
  words: readonly (string | null | undefined | false)[],
  pick: boolean,
  tail = 'expand for sources and links',
): string {
  return [name, ...words, pick ? 'featured' : null, tail].filter(Boolean).join(', ');
}

/** The order inside a list on every map: src/lib/landscapeFilter.ts
 * mapListOrder (pure, so scripts/test-landscape-filter.mjs runs it). */
export {mapListOrder as mapOrder} from '@site/src/lib/landscapeFilter';

function monogramFor(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0 && !/^(the|a|an|of|for|and|with|your)$/i.test(word));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] ?? name).slice(0, 2).toUpperCase();
}

/**
 * A logo on the light plate; without one, the row's shelf icon, or a
 * two-letter monogram where no shelf is known. The plate is light in BOTH
 * themes — most marks are drawn for a white background — with a border that
 * reads against the dark page; this is the Landscape's 2026-08-28 fix, now
 * on every map (about 12% of /learning's logos vanished in dark mode).
 * `data-logo-state` is what scripts/validate-build.mjs counts on /landscape:
 * "image", or "monogram" for every plate without one (icon or letters).
 */
export function MapPlate({
  logo,
  name,
  pick = false,
  glyph = null,
  size: sizeOverride,
}: {
  logo?: string | null;
  name: string;
  pick?: boolean;
  /** What a row without a logo draws: its shelf's icon (src/lib/entryGlyph.ts,
   * owner's brief 2026-10-31), painted by src/css/shelf-glyphs.css from the
   * attribute alone, so a plate costs no extra element. An empty plate left
   * holes in the map and an empty ring on Featured rows; grey letters beside
   * logos read as broken images (brief 2026-10-30). Letters remain only
   * where no shelf is known. */
  glyph?: string | null;
  /** The intrinsic size the img reports (CSS sizes the plate). */
  size?: number;
}): ReactNode {
  const src = useBaseUrl(logo ?? '/');
  const [failed, setFailed] = useState<string | null>(null);
  const size = sizeOverride ?? (pick ? 32 : 28);
  if (logo && failed !== logo) {
    return (
      <img
        className={pick ? `${styles.plate} ${styles.platePick}` : styles.plate}
        data-logo-state="image"
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        // A logo is decoration beside a name, and on a phone the Icons view
        // puts hundreds inside the lazy-load distance at once: they raced the
        // map's own scripts for the link and made /people usable 5 s later
        // (weight judge W2). Low priority lets the scripts go first.
        fetchPriority="low"
        aria-hidden="true"
        onError={() => setFailed(logo)}
      />
    );
  }
  if (glyph) {
    return (
      <span
        className={pick ? `${styles.plate} ${styles.plateGlyph} ${styles.platePick}` : `${styles.plate} ${styles.plateGlyph}`}
        data-logo-state="monogram"
        data-plate-glyph={glyph}
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className={pick ? `${styles.plate} ${styles.monogram} ${styles.platePick}` : `${styles.plate} ${styles.monogram}`}
      data-logo-state="monogram"
      aria-hidden="true">
      {monogramFor(name)}
    </span>
  );
}

/**
 * The plate's class names, for a map that draws its own plate in the same box
 * (People: a reviewed photo or the person's own monogram). They carry the
 * size, the border, the grid placement and a pick's larger step; the caller
 * adds only what differs.
 */
export function mapPlateClass(pick: boolean, monogram: boolean): string {
  return [styles.plate, monogram ? styles.monogram : '', pick ? styles.platePick : '']
    .filter(Boolean)
    .join(' ');
}

/**
 * Whether the map around these tiles is searched or filtered. Only a tile's
 * summary line reads it.
 *
 * WHY NOT A PROP. The line appears on every tile the moment a search starts.
 * As a prop (`line={filtering ? summary : null}`) that changed every memoized
 * tile's props on the first keystroke, so all of them re-rendered their whole
 * card: measured 2026-09-24 at 4x CPU on a 390px phone, the first character
 * typed cost 2.1 s of script on /landscape and 1.6 s on /learning, against
 * 0.5 s and 0.2 s before the tile family.
 *
 * WHY NOT A PLAIN CONTEXT VALUE. A changed context value makes React walk
 * every fiber under the provider looking for readers — the whole catalogue,
 * closed cards included: 0.35 s of that first keystroke on /learning. So the
 * context carries a STORE that never changes, and each line subscribes to it
 * (useSyncExternalStore): a change re-renders exactly the lines, by a direct
 * path, and nothing walks the tree.
 *
 * The store is published from a passive effect, so the board's own commit —
 * the rows a filter keeps, the phone fold opening — paints first and the
 * lines follow in the next task, rather than one long task holding both.
 * On the server and during hydration there is no line (getServerSnapshot),
 * which is what a reader without JavaScript gets too.
 */
type FilteringStore = {
  get: () => boolean;
  set: (value: boolean) => void;
  subscribe: (listener: () => void) => () => void;
};

function createFilteringStore(): FilteringStore {
  let value = false;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (next === value) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const MapFilteringContext = createContext<FilteringStore | null>(null);
const serverFiltering = () => false;
const noSubscription = () => () => {};

/** Wrap a board: its tiles show their summary lines while `filtering`. */
export function MapFilteringProvider({
  filtering,
  children,
}: {
  filtering: boolean;
  children: ReactNode;
}): ReactNode {
  const [store] = useState(createFilteringStore);
  useEffect(() => {
    store.set(filtering);
  }, [store, filtering]);
  return <MapFilteringContext.Provider value={store}>{children}</MapFilteringContext.Provider>;
}

function MapTileLine({text}: {text: string}): ReactNode {
  const store = useContext(MapFilteringContext);
  const filtering = useSyncExternalStore(
    store ? store.subscribe : noSubscription,
    store ? store.get : serverFiltering,
    serverFiltering,
  );
  return filtering ? <span className={styles.line}>{text}</span> : null;
}

/**
 * Everything inside a tile's <summary>, in DOM order: plate, name, fact slot,
 * reason (picks), summary line (while filtering). A grid, not nested boxes, so
 * a tile costs two or three elements beyond its plate.
 */

export function MapTileFace({
  logo,
  glyph = null,
  plate,
  name,
  nameNode,
  chips,
  why,
  whyId,
  line,
  pick,
  factLine = false,
  factTrail = false,
}: {
  logo?: string | null;
  /** The row's shelf icon, drawn when it has no logo (MapPlate). */
  glyph?: string | null;
  /** A plate the map draws itself, in place of MapPlate — built on
   * mapPlateClass so it sits in the same box. `logo` is ignored then. */
  plate?: ReactNode;
  name: string;
  /** The name as rendered — EntryName with its lang-marked runs. */
  nameNode: ReactNode;
  chips: readonly MapChip[];
  /** A pick's authored reason. Ignored on an ordinary tile. */
  why?: string | null;
  /** The reason's id, which the page's <summary> names in aria-describedby:
   * the reason stays out of the tab stop's NAME (mapTileLabel says why) and
   * is its description instead, read after it — and still there in the Icons
   * view, which does not draw it. */
  whyId?: string;
  /** The summary, shown under the name while a search or filter is on
   * (MapFilteringProvider). Pass it always: it is what keeps the prop stable. */
  line?: string | null;
  pick: boolean;
  /** Draw the facts as ONE quiet line under the name ("Newcomer · Paid ·
   * Taught in Español") instead of chips beside it; a status chip ("Closes
   * 19 Dec") stays a chip, leading that line (polish round 3). /learning and /people since
   * 2026-10-25: the chips stacked two high took the name's width (and cut
   * 3-line names short), and on /people every row repeated "Blog or
   * newsletter" in a pill. Off for /landscape and the shelf pages. */
  factLine?: boolean;
  /** With `factLine`: the line FOLLOWS the name on the name's own last line
   * where it fits ("Agentic AI  Intermediate · Free, paid extras"), and
   * wraps under it, whole, only where it does not — a GitHub list row's
   * title and its labels. /learning since polish round 4: the line under
   * every name took /learning from 49 to 57 desktop screens (1,961 tiles);
   * this gives back that length without going back to pills. The name and
   * the line share one text block (.head), so the name is no longer clamped
   * to three lines: it prints in full. /people keeps the line under the name. */
  factTrail?: boolean;
}): ReactNode {
  // data-map-fact: what the Icons view's name tag reads (./show.tsx), so a
  // tile drawn as an icon still says "Paid" and "Türkçe" when pointed at.
  const lined = factLine ? chips.filter((item) => !item.status) : [];
  // With a fact line, a status chip ("Closes 30 Jun 2027", "Status unclear")
  // leads that line instead of sitting beside the name: still a chip, still
  // the first fact read, but the name keeps the tile's width. Beside it, it
  // squeezed names into three lines and cut some ("…(Tamkang…"), polish
  // round 3. Without a fact line (/landscape, the shelves) nothing moves.
  const statused = factLine ? chips.filter((item) => item.status) : [];
  const chipped = factLine ? [] : chips;
  const trail = factLine && factTrail;
  // A trailing line shares the name's row, so the reason stays on row 2.
  const after = !trail && lined.length + statused.length > 0 ? ` ${styles.afterFacts}` : '';
  const chip = (item: MapChip) => (
    <span
      key={item.key}
      className={
        item.status
          ? `${styles.fact} ${styles.factStatus}${factLine && item.calm ? ` ${styles.factCalm}` : ''}`
          : styles.fact
      }
      lang={item.lang}
      data-cost-class={item.cost ? costClass(item.cost) : undefined}
      data-map-fact="">
      {item.text}
    </span>
  );
  const nameSpan = (
    <span className={styles.name} data-map-name="">
      {nameNode}
    </span>
  );
  const factLineNode =
    lined.length + statused.length > 0 ? (
      <span className={styles.factLine}>
        {statused.map((item) => (
          <Fragment key={item.key}>
            {chip(item)}{' '}
          </Fragment>
        ))}
        {/* The separator is real text, so copy, find-in-page, reader mode
            and an unstyled page read "Newcomer · Free" and not
            "NewcomerFree"; aria-hidden, and outside the [data-map-fact]
            words, so nothing extra is voiced and the Icons tag reads each
            fact whole. The no-break space before the dot: the line may
            wrap after a dot, never before one. data-fact names the fact,
            so the level can be drawn in the name's ink (the CSS). */}
        {lined.map((item, index) => (
          <Fragment key={item.key}>
            {index > 0 ? (
              <span aria-hidden="true">
                {'\u00a0· '}
              </span>
            ) : null}
            {item.prefix || item.suffix ? (
              <span className={styles.factWord} data-map-fact="" data-fact={item.key}>
                {item.prefix ? `${item.prefix} ` : null}
                <span lang={item.lang}>{item.text}</span>
                {item.suffix ? ` ${item.suffix}` : null}
              </span>
            ) : (
              <span className={styles.factWord} lang={item.lang} data-map-fact="" data-fact={item.key}>
                {item.text}
              </span>
            )}
          </Fragment>
        ))}
      </span>
    ) : null;
  return (
    <>
      {plate ?? <MapPlate logo={logo} name={name} pick={pick} glyph={glyph} />}
      {trail ? (
        // One text block: the name, a real space (so copied text reads
        // "Agentic AI Intermediate", not "Agentic AIIntermediate"), then the
        // line as one unbreakable box that takes the name's last line where
        // it fits and the next line, whole, where it does not.
        <span className={styles.head}>
          {nameSpan}
          {factLineNode ? <> {factLineNode}</> : null}
        </span>
      ) : (
        <>
          {nameSpan}
          {chipped.length === 1 ? (
            chip(chipped[0])
          ) : chipped.length > 1 ? (
            <span className={styles.facts}>{chipped.map(chip)}</span>
          ) : null}
          {factLineNode}
        </>
      )}
      {pick && why ? (
        <span className={`${styles.why}${after}`} id={whyId}>
          {why}
        </span>
      ) : null}
      {/* Not on a pick: its reason already says what it is, and a fourth
          line would turn "slightly larger" into a panel. */}
      {line && !pick ? <MapTileLine text={line} /> : null}
    </>
  );
}

/** The class names a tile's parts take, for callers that wrap them.
 *
 * `wideReason`: on a list with two or more tracks, a pick's reason runs the
 * whole width under its fact slot, and the slot's chips sit side by side on
 * the name's line. People asks for it: its reasons run to 130 characters
 * against the ~90 this tile was sized for, and beside a stacked pair of chips
 * (a platform and a language) nine of its 55 reasons lost their last words at
 * 1,120px (measured 2026-09-25; none with this). Off for every other map, so
 * nothing there moves. */
export function mapTileClass(pick: boolean, wideReason = false): string {
  if (!pick) return styles.tile;
  return wideReason
    ? `${styles.tile} ${styles.tilePick} ${styles.tileWideReason}`
    : `${styles.tile} ${styles.tilePick}`;
}

export function mapCellClass(pick: boolean, extra: boolean, wideExtra = false): string {
  return [styles.cell, pick ? styles.cellPick : '', extra ? styles.fx : '', wideExtra ? styles.fxWide : '']
    .filter(Boolean)
    .join(' ');
}

/** Ordinary rows a wide screen shows before its fold, on a map that opts in
 * (/learning): three rows of a four-column grid. */
export const MAP_WIDE_FOLD_ROWS = 12;

/**
 * Where a list folds on a WIDE screen, for a map that opts in: every pick,
 * then MAP_WIDE_FOLD_ROWS ordinary rows, and only when the fold would hide
 * at least the wide minimum (plugins/lib/fold-rule.js). /learning drew every
 * one of its ~2,000 tiles on a desktop (48,000px); a group now opens with its
 * Featured entries and three rows, and "Show N more" holds the rest. Always
 * at or after the phone's fold point, so a wide fold implies a phone fold.
 */
export function mapWideFoldAt<T extends {landmark?: string | null}>(
  items: readonly T[],
  filtering: boolean,
  isPick: (item: T) => boolean = (item) => Boolean(item.landmark),
): number {
  if (filtering) return items.length;
  let picks = 0;
  while (picks < items.length && isPick(items[picks]!)) picks += 1;
  return foldAtLeast(items.length, Math.min(items.length, picks + MAP_WIDE_FOLD_ROWS), FOLD_WIDE.minHidden);
}

/**
 * Where a list folds on a phone: every pick, then MAP_FOLD_ROWS ordinary rows.
 * Returns the number of leading items that stay visible; the list must already
 * be ordered picks-first. Nothing folds while filtering — the reader has
 * narrowed, and wants to see what survived — and nothing folds when the fold
 * would hide fewer than the phone's minimum (plugins/lib/fold-rule.js): "Show 2
 * more" costs a tap to save two rows.
 */
export function mapFoldAt<T extends {landmark?: string | null}>(
  items: readonly T[],
  filtering: boolean,
  /** What makes a row a pick on this map; `landmark` unless the map says
   * otherwise (People also enlarges a newcomer lane's starting points). */
  isPick: (item: T) => boolean = (item) => Boolean(item.landmark),
): number {
  if (filtering) return items.length;
  let picks = 0;
  while (picks < items.length && isPick(items[picks]!)) picks += 1;
  return foldAtLeast(items.length, Math.min(items.length, picks + MAP_FOLD_ROWS), FOLD_PHONE.minHidden);
}

/**
 * A tile list: the container that sets the column count, the grid, and the
 * phone fold after it. `children` are the cells, already in order.
 */
export function MapList({
  children,
  total,
  hidden,
  wideHidden = 0,
  label,
  showAll = false,
  onUnfold,
  preview,
}: {
  children: ReactNode;
  /** Rows in the list. The fold prints it only with `showAll` ("Show 84
   * more" says what pressing it does); callers still pass it. */
  total: number;
  /** Rows past the phone fold (0: no fold). */
  hidden: number;
  /** Rows past the wide fold, for a map that opts in (mapWideFoldAt; 0: a
   * wide screen shows every row, as before). Never more than `hidden`. */
  wideHidden?: number;
  /** What the rows are, for the fold's words: "rows", "courses". */
  label?: string;
  /** The fold says "Show all 94" instead of "Show 84 more" — People's phone
   * list, which folds every group at the same six rows. */
  showAll?: boolean;
  /** Called after the fold opens (the page moves focus to the first row). */
  onUnfold?: (scope: HTMLElement) => void;
  /** Decoration drawn in the closed fold before its words — People's row of
   * faces (2026-10-26), where a topic's list folds at every width. Hidden
   * from assistive technology; the words say what the button does. */
  preview?: ReactNode;
}): ReactNode {
  return (
    <div className={styles.scope} data-map-fold-scope="">
      <ul className={styles.grid} role="list">
        {children}
      </ul>
      {hidden > 0 ? (
        <details
          className={styles.fold}
          data-map-fold=""
          data-wide-fold={wideHidden > 0 ? '' : undefined}
          onToggle={(event) => {
            const fold = event.currentTarget;
            if (!fold.open) return;
            // Only when the READER opened it. A #fragment arrival opens the
            // fold from script (unfoldFor) and has its own card to focus;
            // moving focus here would pull it out of that card.
            if (!fold.contains(document.activeElement)) return;
            const scope = fold.parentElement as HTMLElement | null;
            if (scope && onUnfold) onUnfold(scope);
          }}>
          <summary className={styles.foldSummary}>
            {preview ? (
              <span className={`${styles.foldClosed} ${styles.foldPreview}`} aria-hidden="true">
                {preview}
              </span>
            ) : null}
            {/* What pressing it does: "Show 84 more", where it read "Show
                all 94 (84 more)". */}
            {showAll ? (
              <span className={styles.foldClosed}>
                {`Show all ${total.toLocaleString('en-US')}${label ? ` ${label}` : ''}`}
              </span>
            ) : wideHidden > 0 && wideHidden !== hidden ? (
              // The phone and the wide screen hide different numbers; each
              // prints its own (CSS shows one).
              <>
                <span className={`${styles.foldClosed} ${styles.foldPhoneWords}`}>
                  {`Show ${hidden.toLocaleString('en-US')} more${label ? ` ${label}` : ''}`}
                </span>
                <span className={`${styles.foldClosed} ${styles.foldWideWords}`}>
                  {`Show ${wideHidden.toLocaleString('en-US')} more${label ? ` ${label}` : ''}`}
                </span>
              </>
            ) : (
              <span className={styles.foldClosed}>
                {`Show ${hidden.toLocaleString('en-US')} more${label ? ` ${label}` : ''}`}
              </span>
            )}
            <span className={styles.foldOpen}>Show fewer</span>
          </summary>
        </details>
      ) : null}
    </div>
  );
}

/** Focus the first row the fold revealed, without scrolling: the rows appear
 * where the button was, and a keyboard reader continues from there. */
export function focusFirstUnfolded(scope: HTMLElement): void {
  const wide = !window.matchMedia(`(max-width: ${FOLD_PHONE_MAX_WIDTH}px)`).matches;
  const first =
    (wide ? scope.querySelector<HTMLElement>(`.${styles.fxWide} summary`) : null) ??
    scope.querySelector<HTMLElement>(`.${styles.fx} summary`);
  first?.focus({preventScroll: true});
}

/** Open the fold that hides `target`, if any — for a #fragment arrival. */
export function unfoldFor(target: Element): void {
  const scope = target.closest('[data-map-fold-scope]');
  const fold = scope?.querySelector<HTMLDetailsElement>(':scope > details[data-map-fold]');
  if (fold) fold.open = true;
}

/** "12 of 255" while filtering, "255" otherwise. */
export function countText(shown: number, total: number, filtering: boolean): string {
  return filtering && shown !== total
    ? `${shown.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`
    : total.toLocaleString('en-US');
}

/** An intent sub-group heading: the shelf's own question, a count and its
 * one-line hint. Same words on the map and on the shelf page. */
export function MapSubHead({
  as: Tag = 'h5',
  title,
  count,
  hint,
  id,
}: {
  as?: 'h3' | 'h4' | 'h5';
  title: string;
  count: string;
  hint?: string | null;
  id?: string;
}): ReactNode {
  return (
    <div className={styles.subHead}>
      <Tag className={styles.subTitle} id={id}>
        {title} <span className={styles.count}>{count}</span>
      </Tag>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
    </div>
  );
}

/**
 * A group band: a surface band with a 3px pillar accent on top, the title
 * linking to the group's overview page when it has one (UIM-8), a count and
 * one line of blurb.
 *
 * `look="heading"` (round 3, People only): the same heading, count and blurb
 * over a hairline, with no fill and no accent rule — Primer's Subhead. The
 * People directory stacks eighteen groups of faces, and eighteen grey boxes
 * with a blue rule read as a stack of boxes (one every ~149px at 1440); its
 * groups are rows of faces, so a heading is enough to start one. The
 * Landscape's and Learning's bands are unchanged.
 */
export function MapGroupBand({
  as: Tag = 'h3',
  id,
  title,
  href,
  count,
  blurb,
  accent,
  look = 'band',
}: {
  as?: 'h2' | 'h3';
  id?: string;
  title: string;
  href?: string | null;
  count: string;
  blurb?: ReactNode;
  /** The pillar accent colour (a CSS value). */
  accent?: string;
  /** 'band' (the maps' surface band) or 'heading' (a heading over a hairline). */
  look?: 'band' | 'heading';
}): ReactNode {
  return (
    <div
      className={look === 'heading' ? `${styles.band} ${styles.bandHeading}` : styles.band}
      data-band-look={look}
      style={accent ? ({['--map-accent' as string]: accent} as CSSProperties) : undefined}>
      <Tag className={styles.bandTitle} id={id}>
        {href ? <Link to={href}>{title}</Link> : title}{' '}
        <span className={styles.count}>{count}</span>
      </Tag>
      {blurb ? <p className={styles.blurb}>{blurb}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ card */

export type MapLink = {href: string; label: ReactNode; external?: boolean};

/** The head of every card: the name, then what it is. */
export function MapCardHead({name, what}: {name: ReactNode; what?: ReactNode}): ReactNode {
  return (
    <>
      <p className={styles.cardName} data-map-card-title="">{name}</p>
      {what ? <p className={styles.cardWhat}>{what}</p> : null}
    </>
  );
}

/** Cost · account · language · level, in one line of plain words — one text
 * node, because /landscape serializes a card for each of 3,244 tiles and the
 * page has an element budget (tests/e2e/landscape-filters.spec.ts).
 *
 * `cost` (round 3, convention 5): the cost word as the site's CostLabel — the
 * word after a dot that sorts it free / with a condition / paid / unknown, as
 * the organization pages, entries and tool pages print it — then its note and
 * the other facts as one text node. A card that is not open in the server
 * HTML (Landscape's closed deferred cards, priced by that budget) passes no
 * `cost` and keeps the plain line. */
export function MapFactStrip({
  facts,
  cost,
}: {
  facts: readonly (string | null | undefined | false)[];
  cost?: {key: string | null | undefined; words: string; note?: string | null};
}): ReactNode {
  const shown = facts.filter(Boolean);
  if (!cost) {
    if (shown.length === 0) return null;
    return <p className={styles.cardFacts}>{shown.join(' · ')}</p>;
  }
  const rest = (cost.note ? ` — ${cost.note}` : '') + (shown.length > 0 ? ` · ${shown.join(' · ')}` : '');
  return (
    <p className={styles.cardFacts} data-map-cost="">
      <CostLabel cost={cost.key ?? 'unknown'}>{cost.words}</CostLabel>
      {rest}
    </p>
  );
}

/**
 * The actions: ONE primary button (the thing itself), then this site's guide
 * and the evidence. `data-primary-link` is what the no-JavaScript test and
 * the deferred-card contract look for.
 */
export function MapActions({
  open,
  guide,
  evidence,
}: {
  open?: MapLink | null;
  guide?: MapLink | null;
  evidence?: MapLink | null;
}): ReactNode {
  if (!open && !guide && !evidence) return null;
  return (
    <p className={styles.cardActions}>
      {open ? (
        <a className={`${styles.btn} ${styles.btnPrimary}`} href={open.href} data-primary-link="">
          {open.label}
        </a>
      ) : null}
      {guide ? (
        <Link className={styles.btn} to={guide.href} data-guide-link="">
          {guide.label}
        </Link>
      ) : null}
      {evidence ? (
        evidence.external ? (
          <a className={styles.btn} href={evidence.href}>
            {evidence.label}
          </a>
        ) : (
          <Link className={styles.btn} to={evidence.href}>
            {evidence.label}
          </Link>
        )
      ) : null}
    </p>
  );
}

/** Why a pick is a pick — picks only, and never a repeat of the summary.
 * `reviewed` is the record's `landmarkReviewed`: the day an editor judged the
 * reason, printed on its own line as the Navigators print it one click
 * earlier (convention 9, round 4). */
export function MapWhyPick({
  reason,
  recommendedFor,
  reviewed,
  label = 'Why we feature it:',
}: {
  reason: ReactNode;
  recommendedFor?: string | null;
  reviewed?: string | null;
  label?: ReactNode;
}): ReactNode {
  return (
    <div className={styles.cardWhy}>
      <p>
        <strong>{label}</strong> {reason}
      </p>
      {recommendedFor ? (
        <p>
          <strong>Recommended for:</strong> {recommendedFor}
        </p>
      ) : null}
      {reviewed ? (
        <p data-pick-reviewed="">
          Reviewed <time dateTime={reviewed}>{recordedDateText(reviewed)}</time>
        </p>
      ) : null}
    </div>
  );
}

/** A labelled line of links: "On other maps: …", "Also in this group: …". */
export function MapLinkLine({
  label,
  links,
}: {
  label: ReactNode;
  links: readonly MapLink[];
}): ReactNode {
  if (links.length === 0) return null;
  return (
    <p className={styles.cardLine}>
      <strong>{label}</strong>{' '}
      {links.map((link, index) => (
        <Fragment key={`${link.href}-${index}`}>
          {index > 0 ? ' · ' : ''}
          {link.external ? <a href={link.href}>{link.label}</a> : <Link to={link.href}>{link.label}</Link>}
        </Fragment>
      ))}
    </p>
  );
}
