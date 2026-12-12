/**
 * /learning — the learning map.
 *
 * The third map. /landscape answers "what exists", /people answers "who should
 * I follow", and this answers "what can I learn from, and what should I open
 * for the kind of learning I need".
 *
 * It owns no data. Every row is a projection of a row in
 * data/landscape-source/resources/, emitted by plugins/materials-index.js as
 * learning-index.json; add, edit or retire a resource there and this map
 * follows with no second edit.
 *
 * Why it exists next to the shelf pages rather than instead of them: a shelf
 * page shows one shelf in full, and that is the right shape for reading a
 * shelf. It is the wrong shape for a question that crosses shelves, and the
 * learner's questions nearly all do. "Free, newcomer, in Spanish" is sixteen
 * resources across seven shelves; today that answer costs seven page visits,
 * the same three values typed into seven filter bars, and cannot be linked to.
 * Here it is one query and one URL.
 */
import React, {memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import FilterDrawer from '@site/src/components/FilterDrawer';
import PageHeader from '@site/src/components/PageHeader';
import WhereToLearn from '@site/src/components/WhereToLearn';
import {learningPlaces} from '@site/src/lib/learningPlaces';
import {
  type CardPlacement,
  FLAT_CARD_PLACEMENT,
  useCardPlacement,
} from '@site/src/lib/useCardPlacement';
import {useCardDismissal} from '@site/src/lib/useCardDismissal';
import {MapCardClose, useMobileMapSheet} from '@site/src/components/MobileMapSheet';
import {useTypingSettled} from '@site/src/lib/useTypingSettled';
// The 300-entry rule the Landscape's tiles follow: a search or filter that
// leaves this many or fewer is read as names, in either view.
import {DENSITY_LABELS_MAX} from '@site/src/lib/atlasNavigator';

/** Module scope, so the dismissal hook's effect does not re-register per render. */
const learningDetailsFor = (id: string) =>
  `details[data-learn-id="${CSS.escape(id)}"]`;
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import learningTransport from '@generated/materials-index/default/learning-transport.json';
import {decodeCatalogueTransport} from '@site/plugins/lib/catalogue-transport';
const rawIndex = decodeCatalogueTransport(learningTransport, 'learning');
import rawSectionPages from '@generated/materials-index/default/shelf-section-pages.json';
import EntryName from '@site/src/components/EntryName';
import {
  MapActions,
  MapCardHead,
  MapFactStrip,
  MapFilteringProvider,
  MapGroupBand,
  MapLinkLine,
  MapList,
  MapSubHead,
  MapTileFace,
  MapWhyPick,
  countText,
  focusFirstUnfolded,
  mapCellClass,
  mapFactChips,
  mapFoldAt,
  mapWideFoldAt,
  languageNames,
  nonEnglishCodes,
  type MapChip,
  mapLabelWords,
  mapStatusText,
  mapTileClass,
  mapTileLabel,
  MAP_COST_TEXT,
  unfoldFor,
} from '@site/src/components/MapTile';
// The Show switch and the icon name tag: the three maps' own, not MapTile's
// (index.tsx says why).
import {MapNameTag, MapShowToggle} from '@site/src/components/MapTile/show';
import {MadeBy} from '@site/src/components/MapTile/maker';
// {landscape: {oldId: liveId}} from data/retired-ids.json, derived by
// plugins/materials-index.js. Read only by the hash handler below.
import retiredAliases from '@generated/materials-index/default/retired-aliases.json';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import peopleCountsByTopic from '@site/src/data/peopleCountsByTopic.json';
// {languageKey: people} — derived by scripts/generate-people-topics.mjs with
// the topic counts, and drift-checked by validate-people like them.
import peopleCountsByLanguage from '@site/src/data/peopleCountsByLanguage.json';
import relatedTopics from '@site/src/data/relatedTopics.json';
import {SKILL_LABELS, TOPIC_LABELS, compareNamesForRender} from '@site/src/lib/landscapeFilter';
// The 18 topics are /explore's 18 areas; its six zones are how Explore groups
// and orders them, so the Topic select and the Topic axis use the same ones.
import exploreRegistry from '@site/data/explore/registry.json';
import {TOPIC_ROUTES} from '@site/src/lib/topicRoutes';
import {datePassed, readerToday} from '@site/src/lib/datePassed';
import {CLOSES_ON_DATE, isoDay, recordedDateText} from '@site/plugins/lib/day-words';
import {areaGuidePath} from '@site/plugins/lib/explore-paths';
import {bareShelfAliases} from '@site/src/lib/shelfAliases';
import {typedBeforeHydration} from '@site/src/lib/searchParams';
import {
  COST_CHIPS,
  COST_LABELS,
  COST_TERMS,
  SCOPE_LABELS,
  SCOPE_ORDER,
  COST_ORDER,
  EMPTY_LEARNING_QUERY,
  LEARNING_AXIS_LABELS,
  aboutLabel,
  LEVEL_LABELS,
  LEVEL_ORDER,
  MADE_BY_LABELS,
  MADE_BY_VALUES,
  NON_ENGLISH,
  languageGroupKey,
  foldLanguageTail,
  groupLearning,
  learningFacetCounts,
  learningSearchPool,
  learningSearchFromState,
  learningStateFromSearch,
  routeQuery,
  selectLearning,
  withLearningRoutes,
  learningLadders,
  learningArrivalNarrowed,
  learningArrivalScript,
} from '@site/src/lib/learningFilter';
import useIsBrowser from '@docusaurus/useIsBrowser';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {
  DirectionFork,
  PathAbout,
  PathTimeline,
  TopicLadder,
  useGuidedPathMarks,
} from '@site/src/components/LearningJourneys';
import {GUIDED_PATH_CORE_DOC_IDS, nextGuidedPathDocId} from '@site/src/data/guidedPathProgress';
import guidedPathData from '@site/src/data/guidedPath.json';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import type {
  FilterNotice,
  LearningAxis,
  LearningIndex,
  LearningItem,
  LearningQuery,
} from '@site/src/lib/learningFilter';
import styles from './learning.module.css';

/** /explore's zones: each a heading over some of the 18 areas, in reading
 * order (data/explore/registry.json; every topic is in exactly one zone, which
 * scripts/test-explore.mjs checks). */
const TOPIC_ZONES = (
  exploreRegistry as {zones: {list: Array<{key: string; label: string; topics: string[]}>}}
).zones.list;
const TOPIC_ORDER = TOPIC_ZONES.flatMap((zone) => zone.topics);

const INDEX = rawIndex as LearningIndex;
const ITEMS = INDEX.items;
const SHELVES = INDEX.shelves;
const SHELF_LABELS: Record<string, string> = Object.fromEntries(
  SHELVES.map((shelf) => [shelf.key, shelf.label]),
);
const PLACES = learningPlaces(INDEX);
// The Language axis, the language facet and a card's "Published in" line all
// key on languageGroupKey (learningFilter.ts): the base code with any script
// subtag kept, so pt-BR reads "Portuguese" while zh-Hans and zh-Hant stay
// "Chinese (Simplified)" and "Chinese (Traditional)". Those keys are spelled
// in the label file directly. The derived base labels below exist for a URL
// that names only a base the file does not spell (?language=zh matches both
// scripts and its chip must not read "zh"): a base with no label of its own
// borrows the first qualified label minus its qualifier — "Chinese
// (Simplified)" → "Chinese" — and a base that already has one keeps it.
const LANGUAGE_LABELS: Record<string, string> = (() => {
  const raw = rawLanguageLabels as Record<string, string>;
  const out: Record<string, string> = {...raw};
  for (const [code, label] of Object.entries(raw)) {
    const base = code.split('-')[0].toLowerCase();
    if (!out[base]) out[base] = label.replace(/\s*\([^)]*\)\s*$/, '');
  }
  return out;
})();
// Native names beside the English ones, in the Language select and in search:
// 'español' and '中文' found nothing here, while 'spanish' found 50 (measured
// 2026-09-23). A static file, not Intl.DisplayNames at render, so the server
// and the browser print the same text.
const ENDONYMS = languageEndonyms as Record<string, string>;
for (const item of ITEMS as LearningItem[]) {
  const words: string[] = [];
  for (const code of item.langs ?? []) {
    const group = languageGroupKey(code);
    words.push(LANGUAGE_LABELS[group] ?? '', ENDONYMS[code] ?? ENDONYMS[group] ?? '');
  }
  if (item.level === 'newcomer') words.push('beginner');
  if (words.length > 0) item.searchExtra = words.filter(Boolean).join(' ');
}
const withEndonym = (key: string, label: string): string =>
  ENDONYMS[key] && ENDONYMS[key] !== label ? `${label} · ${ENDONYMS[key]}` : label;
const PEOPLE_BY_TOPIC = peopleCountsByTopic as Record<string, number>;
const PEOPLE_BY_LANGUAGE = peopleCountsByLanguage as Record<string, number>;
const ROW_ALIASES = (retiredAliases as {landscape?: Record<string, string>}).landscape ?? {};
// ?kind= carries a bare shelf key, and a retired one forwards to its live
// successor (data/retired-ids.json `shelves`) — only within Resources, the one
// pillar this map lists. Resolved inside learningStateFromSearch, where the URL
// is read, so no render ever counts a dead key.
const KIND_ALIASES = bareShelfAliases(
  (retiredAliases as {shelves?: Record<string, string>}).shelves,
  'resources',
);
const LIVE_KINDS: ReadonlySet<string> = new Set(SHELVES.map((shelf) => shelf.key));

/** Short second lines for each Resources shelf. The shelf pages carry the full
 * description; this is only enough to tell two shelves apart while scanning. */
const SHELF_BLURBS: Record<string, string> = {
  'learning-platforms': 'Academies, online course platforms and catalogs you study on.',
  // Both blurbs say what the READER receives. The second used to say "published
  // by a university", which describes the publisher — and the publisher decides
  // nothing here: a university that publishes lectures, labs and solutions has
  // published a course, and it belongs on the shelf above.
  'courses-you-can-finish': 'An order to follow, and something to do.',
  'university-class-materials': 'Lectures and assignments from a real class, as it was taught.',
  'single-lessons-and-material': 'One lesson, talk or essay that stands on its own.',
  'guides-cookbooks': 'Written guides and recipes you follow while building.',
  'official-docs': 'The maker’s own docs, open in another tab.',
  'specifications-references': 'What others implement, comply with or cite.',
  'research-benchmarks': 'Papers, datasets and the scoreboards behind claims.',
  'practice-projects': 'Somewhere to actually type, not read.',
  'forums-qa': 'Where to ask when you’re stuck.',
  'blogs-newsletters': 'Writing that arrives regularly.',
  'video-podcasts': 'Watching and listening.',
  // Quoted like its neighbours, not for style: scripts/test-shelf-key-literals.mjs
  // finds a shelf key only as a quoted string, and a rename of this shelf must
  // not drop its blurb unnoticed.
  'books': 'Long-form, start to finish.',
};

// A language with fewer rows than this sits under its own <optgroup> in the
// Language select, so the long tail of one-row languages stops burying the
// handful that answer most readers. Every option stays; none is hidden.
const FEW_LANGUAGE_ROWS = 8;

/** The learner's own sentences, each a saved query. Counts come from the data
 * — a written-down number is the thing that goes stale. Deliberately NOT a
 * difficulty ladder: these are questions, in the order a learner tends to ask
 * them, not steps.
 *
 * Each label finishes the row's "I want to…", the way /people's chips finish
 * "Start with someone who helps you…" (2026-10-17). They used to repeat it
 * ("I want to… I want to build agents") or break it ("I want to… Not only
 * English"). */
const ROUTES: Array<{label: string; query: Partial<LearningQuery>}> = [
  {label: 'learn to program from zero', query: {level: 'newcomer', topic: 'programming-foundations'}},
  {label: 'code with AI tools', query: {topic: 'ai-assisted-coding'}},
  {label: 'build agents', query: {topic: 'ai-agents'}},
  {label: 'understand how models work', query: {topic: 'llm-foundations'}},
  {label: 'practice, not just read', query: {shelf: 'practice-projects'}},
  // No 'I want it fully free' chip (removed 2026-09-23): it matched 1,340 of
  // 1,575 rows, so it narrowed almost nothing, and "free to read" is not
  // "free to run". The Cost select and each card's cost line answer it.
  {label: 'take a course I can finish', query: {shelf: 'courses-you-can-finish'}},
  // The largest learning shelf had no route of its own until 2026-09-12, so a
  // reader after a term of real lecture notes could reach it only by knowing
  // the shelf existed. It is deliberately worded as what the shelf HOLDS —
  // a real class's lectures — rather than "university courses", because the thing
  // that separates it from the route above is not the publisher but what was
  // published: slides, recordings and assignment briefs released as they were
  // taught, with no order to work through and often nothing to hand in.
  {label: 'follow a real class', query: {shelf: 'university-class-materials'}},
  // The single-lessons shelf, not scope 'single': that scope also holds 43
  // books and 90 papers, so "something short" returned 800-page textbooks.
  {label: 'take one lesson, not a course', query: {shelf: 'single-lessons-and-material'}},
  {label: 'learn in another language', query: {language: NON_ENGLISH}},
  // Named for what the topic holds: benchmarks, evals and the ML courses that
  // teach evaluation, not a guide to judging a chatbot's answer (that is the
  // skill page the topic line links).
  {label: 'understand evals & benchmarks', query: {topic: 'ai-evaluation'}},
  // The topic's own label; about half its rows are safety, ethics and
  // governance rather than security practice.
  {label: 'learn AI safety & security', query: {topic: 'ai-safety-security'}},
];

/** "1,592", never "1592": every count this page prints, beside the
 * "1,855" its lead already writes. */
const n = (value: number): string => value.toLocaleString('en-US');

const RELATED = relatedTopics as Record<string, {key: string; rows: number; lift: number}[]>;

const AXES = Object.keys(LEARNING_AXIS_LABELS) as LearningAxis[];

/** Each topic's three levels, for "What to learn next" (learningLadders says
 * what is named on a rung and why). Once, at module load, like the index. */
const LADDERS = learningLadders(ITEMS, TOPIC_ORDER, SHELF_LABELS);
/** The ladder opens on the subject this site is about; any other is one press
 * away, and a reader who arrives with ?topic= sees that one. */
const LADDER_DEFAULT = 'ai-assisted-coding';
const PATH_TITLES = guidedPathData.titles as Record<string, string>;
/** The arrival test as an inline script, built once. */
const ARRIVAL_SCRIPT = learningArrivalScript();

/** The overview page each shelf's section lives on — the group heading links
 * there (UIM-8). Scanned from the docs at build time; nothing typed here. */
const SECTION_PAGE = rawSectionPages as Record<string, string>;

/** One resource. Closed <details> in the server HTML, so every row and its
 * links are readable with scripting off.
 *
 * The tile face and the card anatomy are the maps' shared family
 * (src/components/MapTile): the plate, the full name, the fact slot (cost only
 * when it is not Free, a language tag when it is not English), and for a
 * Featured row its reason. The card is the SAME floating quick card the
 * Landscape and /people open, with the same placement loop — see
 * src/lib/useCardPlacement.ts. The chrome lives on `.card`, so a reader
 * without scripting gets a card that looks like a card, in flow, with its row
 * widened; the floating variant is added only once `scripted` is true.
 *
 * memo(): /landscape's pattern. Every prop is stable for a closed tile (the
 * setter from useState, FLAT_CARD_PLACEMENT, a null `similar`), so a keystroke
 * or a card open re-renders the tiles that changed, not all 1,575 — measured
 * 2026-09-23 at 4x CPU, a keystroke here took 1.4-1.6 s and a card open about
 * 1 s before memo, against ~0.3 s on /landscape with twice the entries.
 */

/**
 * Clear and "Clear all" render only while a filter is set, so pressing one
 * unmounts it and keyboard focus fell to <body> — outside the phone drawer's
 * focus trap, with a screen reader announcing nothing. Hand focus to the first
 * control in the same dialog or filter bar instead, or to the search box when
 * the button sat outside both.
 */
function keepFocusAfterClear(button: HTMLElement, fallbackId: string): void {
  const scope = button.closest<HTMLElement>('[role="dialog"], [data-learning-filter-bar]');
  requestAnimationFrame(() => {
    const target =
      scope?.querySelector<HTMLElement>('input, select') ?? document.getElementById(fallbackId);
    target?.focus();
  });
}

const languageList = (codes: readonly string[] | undefined): string | null => {
  const labels = (codes ?? [])
    .map((code) => LANGUAGE_LABELS[languageGroupKey(code)] ?? code)
    .filter((label, index, all) => all.indexOf(label) === index);
  return labels.length > 0 ? `In ${labels.join(', ')}` : null;
};

/**
 * A dated row's line on its card, in the Landscape card's words: "Closes 19
 * Dec 2026", "Starts on set dates — 29 Nov 2026", and once a deadline is
 * behind the reader, "Date passed 28 Sep 2026 — check the official page for
 * the next round. Our earlier note: …" (the note was written before the date,
 * in its present tense). Above the Open button, so the button is never the
 * first thing a reader meets about a window that has closed.
 */
/** Whether a row's closing day (the date its chip prints, "Closes 30 Jun
 * 2027") is more than 30 days after the reader's day, or the reader's day
 * is not known yet. Only for the lifecycles whose date IS the close, as
 * datePassed. */
function farOff(
  item: {lifecycle?: string | null; lifecycleDate?: string | null},
  today: string | null,
): boolean {
  if (item.lifecycle !== 'deadline' && item.lifecycle !== 'closing') return false;
  const day = /^\d{4}-\d{2}-\d{2}/.exec(item.lifecycleDate ?? '')?.[0];
  if (!day) return false;
  if (today === null) return true;
  return (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000 > 30;
}

function LifecycleLine({item, passed}: {item: LearningItem; passed: boolean}): React.ReactElement | null {
  if (!item.lifecycleDate) return null;
  const day = isoDay(item.lifecycleDate);
  const closesOn = !passed && CLOSES_ON_DATE.has(item.lifecycle ?? '') && day !== null;
  const label = passed ? 'Date passed' : closesOn ? 'Closes' : item.lifecycle === 'cohort' ? 'Starts on set dates' : null;
  if (!label) return null;
  return (
    <p className={styles.cardLifecycle} data-learn-lifecycle="">
      <strong>{label}</strong>
      {closesOn || passed ? ' ' : ' — '}
      <time dateTime={day ?? undefined}>{recordedDateText(item.lifecycleDate)}</time>
      {passed ? (
        <>
          {' — '}
          {item.lifecycle === 'closing'
            ? 'the service may have shut down — check the official page.'
            : 'check the official page for the next round.'}
          {item.lifecycleNote ? <> Our earlier note: {item.lifecycleNote}</> : null}
        </>
      ) : item.lifecycleNote ? (
        <> — {item.lifecycleNote}</>
      ) : null}
    </p>
  );
}

/**
 * The language words on a tile's fact line, from the record's own list — we
 * count a language only when the lessons themselves are in it (About this
 * map), so every name printed here is a language the material is in.
 *
 *   one language, not English      "Taught in Español" on a course, "In
 *                                  Español" on anything else (a book, a forum
 *                                  and a docs site are not taught);
 *   English and one other          "English and Čeština" — never "Taught in
 *                                  Čeština", which would tell an English
 *                                  reader it is not in English (review
 *                                  2026-10-25); "Čeština and English" when
 *                                  the reader chose Čeština;
 *   several                        "3 languages" — or, when the reader has
 *                                  chosen one of them (the Language filter or
 *                                  the Language groups), "Español and 2 more",
 *                                  so a Spanish reader can tell a course taught
 *                                  in Spanish from one translated into many
 *                                  without opening either (audit LRN-4).
 *
 * English is never "the chosen language": in the English group a tile reads
 * as it does unfiltered. The language's name stays in its own language and
 * lang-marked; the words around it are English, outside the mark. `label` is
 * the same words with English names, for the tile's accessible name, so a
 * screen reader hears the distinction the face draws.
 */
function languageFact(
  item: LearningItem,
  chosen: string | null,
): {chip: MapChip; label: string} | null {
  const others = nonEnglishCodes(item.langs);
  if (others.length === 0) return null;
  const langs = item.langs ?? [];
  const hasEnglish = langs.some((code) => /^en(-|$)/i.test(code));
  // The chosen language, from the full list: `others` keeps one code per base
  // language, so zh-Hant would hide behind zh-Hans.
  const wanted = chosen && !/^en(-|$)/i.test(chosen) ? chosen.toLowerCase() : undefined;
  const match = wanted
    ? langs.find((code) => {
        const value = code.toLowerCase();
        return value === wanted || value.startsWith(`${wanted}-`) || languageGroupKey(code).toLowerCase() === wanted;
      })
    : undefined;
  if (others.length === 1) {
    const code = match ?? others[0];
    const names = languageNames(code);
    if (hasEnglish) {
      return match
        ? {chip: {key: 'lang', text: names.endonym, lang: code, suffix: 'and English'}, label: `${names.english} and English`}
        : {chip: {key: 'lang', prefix: 'English and', text: names.endonym, lang: code}, label: `English and ${names.english}`};
    }
    const prefix = item.scope === 'course' ? 'Taught in' : 'In';
    return {chip: {key: 'lang', prefix, text: names.endonym, lang: code}, label: `${prefix} ${names.english}`};
  }
  // The count every map prints ("51 languages"): English and one per base
  // language, as mapLanguageChip counts them.
  const total = others.length + (hasEnglish ? 1 : 0);
  if (match) {
    const names = languageNames(match);
    return {
      chip: {key: 'lang', text: names.endonym, lang: match, suffix: `and ${total - 1} more`},
      label: `${names.english} and ${total - 1} more languages`,
    };
  }
  return {chip: {key: 'lang', text: `${total} languages`}, label: `${total} languages`};
}

const ItemTile = memo(function ItemTile({
  item,
  open,
  setOpenId,
  scripted,
  placement,
  line,
  similar,
  similarLabel,
  today,
  language,
  showLevel,
}: {
  item: LearningItem;
  open: boolean;
  setOpenId: (id: string | null) => void;
  scripted: boolean;
  placement: CardPlacement;
  /** The summary under the name; shown only while a search or filter is on
   * (MapFilteringProvider), so this prop never changes. */
  line: string | null;
  /** Up to three neighbours on the same route — only for the open card. */
  similar: readonly LearningItem[] | null;
  /** What those neighbours are: "Also in this route:", "Also in this group:". */
  similarLabel: string;
  /** The reader's day, after mount — handed only to a dated row, so the one
   * re-render it causes touches a few dozen tiles, not the board. */
  today: string | null;
  /** The language the reader chose (filter or Language group) — handed only
   * to a row in several languages, the one whose words name it. */
  language: string | null;
  /** False where every tile around it is the same level (the Level groups, or
   * a Level filter): the band or the query already says it once. */
  showLevel: boolean;
}): React.ReactElement {
  const shelfLabel = SHELF_LABELS[item.shelf] ?? item.shelf;
  const pick = Boolean(item.landmark);
  const passed = datePassed(item, today);
  // The Landscape's chip for the same row: "Closes 19 Dec" before the date
  // (the year printed until the reader's clock is known), "Date passed"
  // after it.
  const status = mapStatusText({
    pillar: 'resources',
    lifecycle: item.lifecycle,
    lifecycleNote: item.lifecycleNote,
    lifecycleDate: item.lifecycleDate,
    passed,
    today,
  });
  // The maps' fact slot, with this page's learner words for the two costs
  // whose shared terms ("Free tier", "Freemium") do not say whether you can
  // study for free (COST_CHIPS; COST_LABELS in the accessible name below).
  //
  // Drawn as the fact line (MapTileFace's factLine), led by the level — the
  // "can I start here?" a reader scans for, which until 2026-10-25 only the
  // open card said (audit LRN-2) — then the cost when it is not free, then
  // the language in the record's words (languageFact).
  const level = showLevel && item.level ? LEVEL_LABELS[item.level] ?? item.level : null;
  const languageWords = languageFact(item, language);
  // A closing date more than 30 days off leads the line without the warning
  // fill (MapChip's `calm`): "Closes 30 Jun 2027" eight months away shouted
  // ahead of the level (inspect3 review, fix 7). Until the reader's clock is
  // known (the server, no JavaScript) a date is drawn calm too: the chip
  // prints it with its year either way.
  const calm = Boolean(status && !passed && farOff(item, today));
  const chips: MapChip[] = [
    ...mapFactChips({pillar: 'resources', cost: item.cost, languageCodes: null, status}).map((chip) =>
      chip.key === 'cost' && item.cost && COST_CHIPS[item.cost]
        ? {...chip, text: COST_CHIPS[item.cost]}
        : chip.status && calm
          ? {...chip, calm: true}
          : chip,
    ),
    ...(languageWords ? [languageWords.chip] : []),
  ];
  if (level) chips.splice(status ? 1 : 0, 0, {key: 'level', text: level});
  // Without its comma: the accessible name joins its parts with commas, and
  // "Free, with paid extras" would be heard as two facts, the first "Free".
  // The language in the face's own words (languageFact), by English names.
  const labelWords = mapLabelWords({status, cost: item.cost, languageCodes: null}).map((word) =>
    item.cost && COST_TERMS[item.cost] && word === MAP_COST_TEXT[item.cost]
      ? COST_LABELS[item.cost].replace(/,/g, '')
      : word,
  );
  // The level the tile prints, after the status: "Harvard CS50x, Newcomer,
  // Free, …".
  if (level) labelWords.splice(status ? 1 : 0, 0, level);
  if (languageWords) labelWords.push(languageWords.label);
  const contentLanguage = (item.langs ?? []).find((code) => !/^en(-|$)/i.test(code));
  const name = (
    <EntryName name={item.name} homepage={item.url} id={item.id} contentLanguage={contentLanguage} />
  );
  const costLabel = item.cost ? COST_LABELS[item.cost] ?? item.cost : 'Cost unknown';
  // "Made by Hugging Face" (linked to its /made-by page) where the row is a
  // product company's and the organization registry lists its page, as the entry page one click
  // on says; otherwise "Made by a university" (MapTile/maker.tsx).
  const maker = item.madeBy ? <MadeBy onSite={item.onSite} madeBy={item.madeBy} /> : null;
  const guide = item.onSite?.[0];
  return (
    <details
      className={styles.tile}
      id={`learn-${item.id}`}
      data-learn-id={item.id}
      open={open}
      onToggle={(event) => {
        if (event.currentTarget.open && !open) setOpenId(item.id);
        if (!event.currentTarget.open && open) setOpenId(null);
      }}>
      <summary
        className={mapTileClass(pick)}
        aria-label={mapTileLabel(item.name, labelWords, pick)}
        // A pick's reason, read after its name (MapTileFace's whyId). Not
        // `learn-…`: that prefix is a row's own address (#learn-<id>), which
        // the arrival code and the tests count rows by.
        aria-describedby={pick ? `why-learn-${item.id}` : undefined}
        onClick={(event) => {
          event.preventDefault();
          setOpenId(open ? null : item.id);
        }}>
        <MapTileFace
          logo={item.logo}
          glyph={glyphForShelf(item.shelf)}
          name={item.name}
          nameNode={name}
          chips={chips}
          why={item.landmark}
          whyId={`why-learn-${item.id}`}
          line={line}
          pick={pick}
          factLine
          factTrail
        />
      </summary>

      <div
        className={`${styles.card} ${scripted ? styles.cardFloat : ''} ${
          scripted && placement.above ? styles.cardAbove : ''
        }`}
        data-card-float={scripted ? '' : undefined}
        tabIndex={-1}
        style={
          scripted
            ? {
                marginInlineStart:
                  placement.shift === 0 ? undefined : `${placement.shift}px`,
                maxHeight:
                  placement.maxHeight === null ? undefined : `${placement.maxHeight}px`,
              }
            : undefined
        }>
        {/* One anatomy on the three maps: the name, what it is, the facts a
            reader decides on, ONE primary action, the summary, why it is a
            pick (picks only), then the quieter lines. */}
        {open && <MapCardClose close={() => setOpenId(null)} />}
        <MapCardHead
          name={name}
          what={
            <>
              {shelfLabel}
              {maker ? <>{' · '}{maker}</> : ''}
              {(item.by ?? []).length > 0 ? (
                <>
                  {' · by '}
                  {(item.by ?? []).map((person, index) => (
                    <React.Fragment key={person.id}>
                      {index > 0 ? ', ' : ''}
                      <Link to={`/people#person-${person.id}`}>{person.name}</Link>
                    </React.Fragment>
                  ))}
                  {item.byMore ? ` +${item.byMore} more` : ''}
                </>
              ) : null}
            </>
          }
        />
        {/* Level, cost and language — what kind of commitment this is. "Free"
            means free to read; when running it costs money the note says so
            beside the word it qualifies. */}
        <MapFactStrip
          // An open card prints the cost word as the site's CostLabel, as the
          // Landscape's does (round 3, convention 5); the server's closed
          // cards keep the plain line, one text node each.
          cost={open ? {key: item.cost, words: costLabel, note: item.costNote} : undefined}
          facts={[
            open ? null : costLabel + (item.costNote ? ` — ${item.costNote}` : ''),
            languageList(item.langs),
            item.level ? LEVEL_LABELS[item.level] ?? item.level : null,
          ]}
        />
        <LifecycleLine item={item} passed={passed} />
        <MapActions
          open={item.url ? {href: item.url, label: `Open ${item.name}`} : null}
          guide={guide ? {href: guide.permalink, label: 'Our guide'} : null}
          // The evidence lives once, on the shelf that owns this row. The map
          // links to it rather than copying it, so a corrected fact is
          // corrected everywhere.
          evidence={item.permalink ? {href: item.permalink, label: 'Evidence'} : null}
        />
        {item.summary ? <p className={styles.cardSummary}>{item.summary}</p> : null}
        {item.landmark ? (
          <MapWhyPick reason={item.landmark} recommendedFor={item.recommendedFor} />
        ) : null}
        {/* The tools this resource is specifically about — the forward half of
            the edge whose reverse is "Learn it:" on the tool's own card. */}
        {(item.aboutRows ?? []).length > 0 ? (
          <p className={styles.cardRelation}>
            About:{' '}
            {(item.aboutRows ?? []).map((row, index) => (
              <React.Fragment key={row.id}>
                {index > 0 ? ' · ' : ''}
                <Link to={row.href}>{row.name}</Link>
              </React.Fragment>
            ))}
          </p>
        ) : null}
        {/* The guides that link it, as the one line the Landscape and shelf
            cards print. */}
        {(item.mentionedIn ?? []).length > 0 ? (
          <p className={styles.cardRelation}>
            Mentioned in:{' '}
            {(item.mentionedIn ?? []).map((page, index) => (
              <React.Fragment key={page.permalink}>
                {index > 0 ? ' · ' : ''}
                <Link to={page.permalink}>{page.title}</Link>
              </React.Fragment>
            ))}
          </p>
        ) : null}
        {/* A LIST, not a paragraph: custom.css underlines `main p > a`, and a
            chip already has its border and pill. Same markup as /people. */}
        {(item.topics ?? []).length > 0 ? (
          <ul className={styles.cardTopics} aria-label={`Topics for ${item.name}`}>
            {(item.topics ?? []).map((topic) => (
              <li key={topic}>
                <Link className={styles.chipLink} to={`/learning?topic=${topic}`}>
                  {TOPIC_LABELS[topic] ?? topic}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {/* Only while open: 1,575 copies of a long address in the server
            HTML cost this page about 230 KiB for one link per reader, and a
            reader without JavaScript reaches the same row through Evidence,
            whose shelf card links the Landscape. */}
        {open ? (
          <MapLinkLine
            label="On other maps:"
            links={[
              {
                href: `/landscape?q=${encodeURIComponent(item.name)}#landscape-entry-${item.id}`,
                label: 'the Landscape',
              },
            ]}
          />
        ) : null}
        {/* What these are, said plainly (round 3): the first three other
            rows of the list this card sits in, in that list's order. It was
            labelled "Similar:", which claimed a likeness nobody measured —
            the Hugging Face LLM Course "resembled" Harvard CS50x. */}
        {similar && similar.length > 0 ? (
          <MapLinkLine
            label={similarLabel}
            links={similar.map((other) => ({href: `#learn-${other.id}`, label: other.name}))}
          />
        ) : null}
        {/* Last, and quiet — the same place and the same words /people uses at
            the foot of its evidence, and the day as every map prints it
            ("Checked 4 Aug 2026"; it said "Checked 2026-08-04"). */}
        {item.checked ? (
          <p className={styles.checked}>
            Checked <time dateTime={item.checked}>{recordedDateText(item.checked)}</time>
          </p>
        ) : null}
      </div>
    </details>
  );
});

/** A kind's single overview list: Featured entries, then the starting points
 * its shelf questions name (both in the questions' order), then everything
 * else by name. */
function overviewOrder(items: readonly LearningItem[]): LearningItem[] {
  const picks = items.filter((item) => item.landmark);
  const starts = items.filter((item) => !item.landmark && item.routeStart);
  const rest = items
    .filter((item) => !item.landmark && !item.routeStart)
    .sort((a, b) => compareNamesForRender(a.name, b.name));
  return [...picks, ...starts, ...rest];
}

/** One list of tiles: the grid, the cells in order, and the phone fold. */
function TileList({
  items,
  keyPrefix,
  openId,
  setOpenId,
  scripted,
  placement,
  filtering,
  similarFor,
  similarLabel,
  today,
  language,
  showLevel,
}: {
  items: readonly LearningItem[];
  keyPrefix: string;
  similarLabel: string;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  scripted: boolean;
  placement: CardPlacement;
  filtering: boolean;
  similarFor: (id: string, list: readonly LearningItem[]) => LearningItem[];
  today: string | null;
  language: string | null;
  showLevel: boolean;
}): React.ReactElement {
  const foldAt = mapFoldAt(items, filtering);
  // A wide screen folds too (since 2026-11-04): a group opens with its
  // Featured entries and three rows, where it used to draw every tile.
  const wideFoldAt = mapWideFoldAt(items, filtering);
  return (
    <MapList
      total={items.length}
      hidden={items.length - foldAt}
      wideHidden={items.length - wideFoldAt}
      onUnfold={focusFirstUnfolded}>
      {items.map((item, index) => (
        <li
          key={`${keyPrefix}-${item.id}`}
          className={mapCellClass(Boolean(item.landmark), index >= foldAt, index >= wideFoldAt)}
          data-map-pick={item.landmark ? '' : undefined}>
          <ItemTile
            item={item}
            open={openId === item.id}
            setOpenId={setOpenId}
            scripted={scripted}
            placement={openId === item.id ? placement : FLAT_CARD_PLACEMENT}
            line={item.summary ?? null}
            similar={openId === item.id ? similarFor(item.id, items) : null}
            similarLabel={similarLabel}
            today={item.lifecycleDate ? today : null}
            language={(item.langs?.length ?? 0) > 1 ? language : null}
            showLevel={showLevel}
          />
        </li>
      ))}
    </MapList>
  );
}

export default function LearningPage(): React.ReactElement {
  // Every row's #learn-<id>, registered once for the whole board rather than
  // per tile. A guide may now link one row here (the design names
  // /learning#learn-<id> as a row's address on this map), and Docusaurus's
  // broken-anchor check only knows an id it has been told about: without
  // this, the first authored #learn- link would fail the build even though
  // the tile is plainly in the HTML.
  const brokenLinks = useBrokenLinks();
  for (const item of ITEMS) brokenLinks.collectAnchor(`learn-${item.id}`);
  // MapGroupBand/MapSubHead own these native IDs; register them for the
  // build-time anchor checker just as the row addresses above are registered.
  for (const place of PLACES) brokenLinks.collectAnchor(place.anchor);
  // Each kind's task anchors: headings once a kind is chosen, landing points
  // in the overview's task line otherwise. Both render the same ids.
  for (const shelf of SHELVES) {
    if (!shelf.intents?.groups.length) continue;
    for (const group of shelf.intents.groups) brokenLinks.collectAnchor(`lroute-${shelf.key}-${group.key}`);
    brokenLinks.collectAnchor(`lroute-${shelf.key}-rest`);
  }
  const [query, setQuery] = useState<LearningQuery>(EMPTY_LEARNING_QUERY);
  // The starting-point chips no longer fold behind "N more ways in" on a
  // phone (2026-09-24): they sit in ONE row that scrolls sideways, by CSS, so
  // every chip is in the server HTML and on screen without a second tap, and
  // the fold's after-mount layout shift (CLS 0.06-0.07) is gone with it.
  const [axis, setAxis] = useState<LearningAxis>('shelf');
  // Emphasis holds on EVERY axis, since 2026-09-08.
  //
  // It used to be gated to the shelf axis, because it was drawn from
  // `routeStart` — a fact about a SHELF ("this shelf names it as a start for
  // one of its intent groups"), which says nothing about the subject, level or
  // language groups the same entry also lands in. Under Language that put
  // every enlarged tile in English; under Level it implied 42 entries had been
  // chosen as entry points for Intermediate.
  //
  // `landmark` is a judgement about the ENTRY, authored on it and carrying its
  // own sentence, so it is true wherever the entry appears. `routeStart` is
  // untouched and still routes ShelfRoutes and the choosers.
  const [openId, setOpenId] = useState<string | null>(null);
  // One flag for the whole board. The overlay exists only once JavaScript has
  // run, which is what keeps the no-JS claim honest: without it the card stays
  // in flow and its row widens, exactly as it did before this page had a
  // floating card at all.
  const [scripted, setScripted] = useState(false);
  useEffect(() => setScripted(true), []);
  // The reader's day, for a dated row's chip and card (datePassed). Null on
  // the server and in the first client render, so the HTML and hydration
  // agree and a reader without JavaScript sees the date with its year.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  // The same placement loop /people runs; /landscape shares the placement
  // maths but keeps its older per-tile effect.
  // A copied #learn-<id> link should reach the card, not stop at a closed row
  // three pixels under the filter bar. /landscape and /people both do this;
  // this page had no hash handling at all, so measured on 2026-09-18 a direct
  // deep link left the item closed, unfocused and sitting at y=76 beneath a
  // sticky bar that reached past it. Native :target still does the useful half
  // without JavaScript; this adds the open and the scroll after hydration.
  useEffect(() => {
    let frame: number | undefined;
    const applyHash = () => {
      const prefix = '#learn-';
      if (!window.location.hash.startsWith(prefix)) return;
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(prefix.length));
      } catch {
        return;
      }
      // An id the catalogue has retired, forwarded to what replaced it
      // (data/retired-ids.json). Consulted only after the id matched nothing,
      // so a live row can never be shadowed by an old alias.
      const listed = (candidate: string) => ITEMS.some((item) => item.id === candidate);
      if (!listed(id)) {
        // Only to a successor THIS page lists. The aliases resolve against
        // every row on /landscape, which includes tools and lifecycle-retired
        // resources — neither is on /learning. Healing the address to one of
        // those opened nothing and left the reader holding a link that was now
        // dead here too, so the address is rewritten only when the card it
        // names will open. Otherwise it is left exactly as it arrived.
        const successor = ROW_ALIASES[id];
        if (!successor || !listed(successor)) return;
        id = successor;
        // Heal the address too, so the link a reader copies next is the live
        // one. replaceState emits no hashchange, so this does not re-enter.
        window.history.replaceState(
          window.history.state,
          '',
          `${prefix}${encodeURIComponent(id)}`,
        );
      }
      setOpenId(id);
      frame = window.requestAnimationFrame(() => {
        const target = document.getElementById(`learn-${id}`);
        // A row past a phone fold has no box until its list unfolds.
        if (target) unfoldFor(target);
        target?.scrollIntoView({block: 'center'});
      });
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => {
      window.removeEventListener('hashchange', applyHash);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);
  // Escape, a press outside, or focus leaving the card. The same
  // implementation /landscape runs — see src/lib/useCardDismissal.ts.
  // This replaced a per-tile onKeyDown/onBlur pair carried by every one of
  // the tiles on this board, and which had no outside-press clause at all.
  const closeCard = useCallback(() => setOpenId(null), []);
  useMobileMapSheet({openId, close: closeCard, detailsFor: learningDetailsFor});
  useCardDismissal({
    openId,
    close: closeCard,
    detailsFor: learningDetailsFor,
    anyTileSummary: 'details[data-learn-id] > summary',
  });
  const placement = useCardPlacement({
    open: Boolean(openId),
    targetKey: openId,
    resolveTargets: () => {
      const tile = openId
        ? document.querySelector(`details[data-learn-id="${CSS.escape(openId)}"]`)
        : null;
      return {
        card: (tile?.querySelector(':scope > div') as HTMLElement | null) ?? null,
        summary: (tile?.querySelector(':scope > summary') as HTMLElement | null) ?? null,
      };
    },
    occlusionSelector: '[data-learning-filter-bar]',
    makeRoom: true,
  });
  const [moreOpen, setMoreOpen] = useState(false);
  // A ?kind= value that names no shelf, live or retired. Said in one line and
  // cleared, instead of the "0 of 1575 shown" board with a blank Kind select
  // that such a link used to open on (measured 2026-09-24). Gone at the next
  // filter change: it describes the link the reader arrived by, nothing else.
  const [unknownKind, setUnknownKind] = useState<string | null>(null);
  // A filter value from an old link that no longer exists (?level=varies).
  const [retiredValue, setRetiredValue] = useState<FilterNotice>(null);

  // THE GUIDED JOURNEYS (2026-10-26): the full path, its fork into the five
  // directions, and each topic's levels, above the catalogue. A reader who
  // arrives ASKING for the catalogue — a filter, an axis or a row's address
  // in the link — came for the list, so the journeys fold to one line for
  // them. Decided once, from the address the page was opened with: filtering
  // on the page later never folds or unfolds anything above the reader.
  //
  // The server cannot see the address, so an inline script (ARRIVAL_SCRIPT)
  // marks <html> before the first paint and the CSS folds from that; React
  // takes over once useIsBrowser turns true (false while hydrating, so the
  // first client render still matches the server HTML).
  const isBrowser = useIsBrowser();
  const learningHref = useBaseUrl('/learning');
  const arrivedNarrowed = useMemo(
    () => isBrowser && learningArrivalNarrowed(window.location.search, window.location.hash),
    [isBrowser],
  );
  const [journeysOpened, setJourneysOpened] = useState(false);
  const journeysFolded = arrivedNarrowed && !journeysOpened;
  const [placeTarget, setPlaceTarget] = useState<{
    anchor: string; search: string; focus: boolean;
  } | null>(null);
  useEffect(() => {
    if (!isBrowser) return undefined;
    document.documentElement.removeAttribute('data-learning-arrival');
    return () => document.documentElement.removeAttribute('data-learning-arrival');
  }, [isBrowser]);
  // This browser's marks on the path, read-only here (the path's own page
  // sets them). Nothing marked and nothing visited is a start.
  const {state: pathState, ready: pathReady} = useGuidedPathMarks();
  const pathComplete = useMemo(() => new Set(pathState.completedDocIds), [pathState]);
  const pathNext = nextGuidedPathDocId(pathState);
  const pathStarted = pathState.completedDocIds.length > 0 || pathState.resumeDocId !== undefined;
  const pathCoreDone = GUIDED_PATH_CORE_DOC_IDS.filter((id) => pathComplete.has(id)).length;

  // The URL is the state, and this keeps them agreed in BOTH directions.
  //
  // Reading it only once, on mount, is the version that looks right and is
  // not: the reader clicks a chip, presses Back, and the address bar returns
  // to the unfiltered URL while the board stays filtered — measured, 294 rows
  // still showing under an empty query string. So sync whenever the location
  // changes, and skip when the location already says what the state says,
  // which is what our own push looks like arriving back.
  //
  // Still an effect, never useState's initial value: the server renders with
  // no query string, and a first client render that disagrees with the server
  // HTML is a hydration error rather than a filter.
  useEffect(() => {
    const applyLocation = (arriving: boolean) => {
      const here = window.location.search ?? '';
      const read = learningStateFromSearch(here, {live: LIVE_KINDS, aliases: KIND_ALIASES});
      const {axis: axisFromUrl, kindNotice, filterNotice} = read;
      let fromUrl = read.query;
      // Text typed before the page hydrated is a search the reader asked for
      // (typedBeforeHydration says why); it goes in the address like any.
      const typed = arriving && !fromUrl.search ? typedBeforeHydration('learning-search') : '';
      if (typed.trim()) {
        fromUrl = {...fromUrl, search: typed};
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${learningSearchFromState(fromUrl, axisFromUrl)}${window.location.hash}`,
        );
      }
      setQuery(fromUrl);
      setAxis(axisFromUrl);
      if (arriving && /^#(?:lgrp|lroute)-/.test(window.location.hash)) {
        setPlaceTarget({anchor: window.location.hash.slice(1),
          search: learningSearchFromState(fromUrl, axisFromUrl), focus: false});
      }
      setUnknownKind(kindNotice?.kind === 'unknown' ? kindNotice.from : null);
      setRetiredValue(filterNotice);
      // Heal the address when the kind was forwarded or dropped, or a retired
      // value was mapped, so the link a reader copies next says what the board
      // shows. replaceState, not push: this is canonicalising the arrival, not
      // a step the reader took.
      if (kindNotice || filterNotice) {
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${learningSearchFromState(fromUrl, axisFromUrl)}${window.location.hash}`,
        );
      }
      // A deep link that lands with filters already applied should show them,
      // not hide them behind a disclosure the reader has to discover. Every
      // field below lives INSIDE the disclosure, so a shared link would
      // otherwise filter the board by something the reader cannot see.
      if (
        fromUrl.topic ||
        fromUrl.cost ||
        fromUrl.scope ||
        fromUrl.language ||
        fromUrl.skill ||
        fromUrl.maker
      ) {
        setMoreOpen(true);
      }
    };
    applyLocation(true);
    const onPopState = () => applyLocation(false);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const push = useCallback(
    (next: LearningQuery, nextAxis: LearningAxis, mode: 'push' | 'replace' = 'push') => {
      // The NATIVE History API, not the router's — which is what /landscape and
      // /people both use, and the difference is not stylistic. A router push is
      // a route navigation, and React Router restores scroll on one: measured
      // in a build at 1440px, changing a select on this page sent the reader
      // from y=1200 to y=0 on a board 2,382px tall, while the same action on
      // /landscape moved them 58px and on /people 35px. This page was the only
      // one of the three that threw you back to the top for filtering it.
      //
      // pushState emits no popstate, so the effect below listens for the real
      // one — a Back press — rather than watching the router's location.
      const search = learningSearchFromState(next, nextAxis);
      window.history[`${mode}State`](null, '', `${window.location.pathname}${search}`);
      setUnknownKind(null);
      setRetiredValue(null);
    },
    [],
  );

  const update = useCallback(
    (patch: Partial<LearningQuery>, mode: 'push' | 'replace' = 'push') => {
      // Computed outside setQuery deliberately: pushing history from inside a
      // state updater makes the navigation a side effect of a function React
      // is allowed to call twice.
      const next = {...query, ...patch};
      setPlaceTarget(null);
      setQuery(next);
      push(next, axis, mode);
    },
    [axis, push, query],
  );

  const replaceQuery = useCallback(
    (next: LearningQuery) => {
      setPlaceTarget(null);
      setQuery(next);
      push(next, axis);
    },
    [axis, push],
  );

  const updateAxis = useCallback(
    (next: LearningAxis) => {
      setPlaceTarget(null);
      setAxis(next);
      push(query, next);
    },
    [push, query],
  );

  // A rung's "All N" on the ladder: the catalogue below, on that topic and
  // level, with the reader taken to it. The href is the same address, for a
  // new tab or a reader without JavaScript.
  const openRung = useCallback(
    (topic: string, level: string, event: React.MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const next = {...EMPTY_LEARNING_QUERY, topic, level};
      setQuery(next);
      push(next, axis);
      if (topic) setMoreOpen(true);
      window.requestAnimationFrame(() => {
        const head = document.getElementById('learning-browse');
        head?.scrollIntoView({block: 'start'});
        head?.focus({preventScroll: true});
      });
    },
    [axis, push],
  );

  // The tiles and the facet counts follow a deferred copy of the query, as on
  // /landscape: the search box shows each letter at once and the board catches
  // up a frame later instead of blocking the keystroke. The selection itself
  // is cheap (about 8 ms for a search over 1,575 rows) and runs on the live
  // query, so the status line — a live region — announces the count for what
  // the reader just asked, not the one before it.
  const deferredQuery = useDeferredValue(query);
  const selectedNow = useMemo(
    () => selectLearning(ITEMS, query, SHELF_LABELS),
    [query],
  );
  const visible = useDeferredValue(selectedNow);
  // A name on the ladder is that row's #learn- address, which the hash
  // handler opens as its card. If the board is filtered and leaves the row
  // out, clear the filter first so the card it names is there to open.
  //
  // Stable across queries (refs, not dependencies), so the memoized ladder
  // is not redrawn — 18 panels, about 150 names — behind every keystroke.
  const selectedRef = useRef(selectedNow);
  selectedRef.current = selectedNow;
  const replaceRef = useRef(replaceQuery);
  replaceRef.current = replaceQuery;
  const openEntry = useCallback((id: string) => {
    if (!selectedRef.current.some((item) => item.id === id)) replaceRef.current(EMPTY_LEARNING_QUERY);
  }, []);
  const rungHref = useCallback(
    (topic: string, level: string) =>
      `${learningHref}${learningSearchFromState({...EMPTY_LEARNING_QUERY, topic, level}, 'shelf')}`,
    [learningHref],
  );
  // Keep the two shared filters without sending Learning-only fields to Landscape.
  const landscapeForTopic = (topic: string) => {
    const shared = {
      ...EMPTY_LEARNING_QUERY,
      topic,
      level: LEVEL_ORDER.includes(query.level) ? query.level : '',
      cost: COST_ORDER.includes(query.cost) ? query.cost : '',
    };
    return '/landscape' + learningSearchFromState(shared, 'shelf');
  };
  const openPlace = useCallback(
    (next: LearningQuery, anchor: string, event: React.MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      setQuery(next);
      setAxis('shelf');
      setMoreOpen(Boolean(next.maker));
      push(next, 'shelf');
      // Keep the actual route in the address, so copying this link reaches
      // the same category after reload, including without scripting.
      window.history.replaceState(null, '', `${window.location.pathname}${learningSearchFromState(next, 'shelf')}#${anchor}`);
      setPlaceTarget({anchor, search: learningSearchFromState(next, 'shelf'), focus: true});
    },
    [push],
  );
  // The tile board and its density deliberately lag the controls. Scrolling
  // in the click's first frame used the old, much taller catalogue, then lost
  // the destination when filtering finished. The same repair is needed on a
  // reloaded category URL, after the arrival journeys have folded.
  useEffect(() => {
    if (!isBrowser || !placeTarget || visible !== selectedNow || deferredQuery !== query ||
        learningSearchFromState(query, axis) !== placeTarget.search) return;
    const frame = window.requestAnimationFrame(() => {
      const head = document.getElementById(placeTarget.anchor);
      head?.scrollIntoView({block: 'start'});
      if (head && placeTarget.focus) {
        head.tabIndex = -1;
        head.focus({preventScroll: true});
      }
      // Rows above can still grow for a frame or two (their summary lines
      // arrive with the filtering store), which pushed the destination off
      // screen. Hold it in place for up to a second, the way /people lands,
      // and stop the moment the reader scrolls themselves.
      if (head) {
        const landed = head.getBoundingClientRect().top;
        const until = performance.now() + 1000;
        let reader = false;
        const stop = () => {
          reader = true;
        };
        for (const type of ['wheel', 'touchstart', 'keydown'] as const) {
          window.addEventListener(type, stop, {once: true, passive: true});
        }
        const hold = () => {
          if (reader || performance.now() > until || !head.isConnected) return;
          if (Math.abs(head.getBoundingClientRect().top - landed) > 2) head.scrollIntoView({block: 'start'});
          window.requestAnimationFrame(hold);
        };
        window.requestAnimationFrame(hold);
      }
      setPlaceTarget(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [axis, deferredQuery, isBrowser, placeTarget, query, selectedNow, visible]);
  // On the Language axis, languages with fewer than three rows fold into one
  // group at the end, each still under its own label; a language asked for by
  // name never folds. See foldLanguageTail for the rule and its measurements.
  //
  // On the Kind axis each shelf is split into its OWN routes — the questions
  // its shelf page and chooser ask, matched by the same function — instead of
  // one alphabetical run (withLearningRoutes). Same deferred input, same memo:
  // the split is a pass over rows the board already holds.
  const groups = useMemo(
    () =>
      withLearningRoutes(
        foldLanguageTail(
          groupLearning(visible, axis, SHELVES, LANGUAGE_LABELS, TOPIC_ORDER),
          axis,
          deferredQuery.language,
        ),
        axis,
        SHELVES,
      ),
    [visible, axis, deferredQuery.language],
  );

  // What each group and route holds UNFILTERED, on this axis, so a heading
  // can say "12 of 255" while a filter is on rather than a stale total or a
  // bare 12 (judge.md: group counts kept showing 255 under a 2-result search).
  // Recomputed only when the axis changes.
  const totals = useMemo(() => {
    const out = new Map<string, number>();
    const all = withLearningRoutes(
      foldLanguageTail(groupLearning(ITEMS, axis, SHELVES, LANGUAGE_LABELS, TOPIC_ORDER), axis, ''),
      axis,
      SHELVES,
    );
    for (const group of all) {
      out.set(group.key, group.items.length);
      for (const route of group.routes ?? []) out.set(`${group.key}/${route.key}`, route.items.length);
    }
    return out;
  }, [axis]);

  const dq = deferredQuery;
  // The free-text search runs ONCE per deferred query, and the eight facet
  // counts narrow its result with `search` cleared — the same numbers
  // (learningSearchPool says why), without rebuilding every row's haystack
  // eight times behind each keystroke. A change to a select reuses the pool.
  const searchPool = useMemo(
    () => learningSearchPool(ITEMS, dq.search, SHELF_LABELS),
    [dq.search],
  );
  const fq = useMemo(() => ({...dq, search: ''}), [dq]);
  const counts = {
    shelf: useMemo(() => learningFacetCounts(searchPool, fq, 'shelf', SHELF_LABELS), [searchPool, fq]),
    topic: useMemo(() => learningFacetCounts(searchPool, fq, 'topic', SHELF_LABELS), [searchPool, fq]),
    level: useMemo(() => learningFacetCounts(searchPool, fq, 'level', SHELF_LABELS), [searchPool, fq]),
    cost: useMemo(() => learningFacetCounts(searchPool, fq, 'cost', SHELF_LABELS), [searchPool, fq]),
    scope: useMemo(() => learningFacetCounts(searchPool, fq, 'scope', SHELF_LABELS), [searchPool, fq]),
    language: useMemo(() => learningFacetCounts(searchPool, fq, 'language', SHELF_LABELS), [searchPool, fq]),
    skill: useMemo(() => learningFacetCounts(searchPool, fq, 'skill', SHELF_LABELS), [searchPool, fq]),
    maker: useMemo(() => learningFacetCounts(searchPool, fq, 'maker', SHELF_LABELS), [searchPool, fq]),
  };

  // Sorted by the label a reader reads, then split once at FEW_LANGUAGE_ROWS.
  const languageOptions = useMemo(() => {
    const rows = [...counts.language.entries()]
      .filter(([key]) => key !== NON_ENGLISH && key !== 'en')
      .map(([key, count]) => ({key, count, label: LANGUAGE_LABELS[key] ?? key}));
    rows.sort((a, b) => (a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1));
    return {
      common: rows.filter((row) => row.count >= FEW_LANGUAGE_ROWS),
      few: rows.filter((row) => row.count < FEW_LANGUAGE_ROWS),
    };
  }, [counts.language]);

  const skillOptions = useMemo(() => {
    const rows = [...counts.skill.entries()].map(([key, count]) => ({
      key,
      count,
      label: SKILL_LABELS[key] ?? key.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()),
    }));
    rows.sort((a, b) => (a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1));
    return rows;
  }, [counts.skill]);

  const activeFilters = useMemo(() => {
    const out: Array<{key: keyof LearningQuery; label: string}> = [];
    if (query.search) out.push({key: 'search', label: `“${query.search}”`});
    if (query.shelf) out.push({key: 'shelf', label: SHELF_LABELS[query.shelf] ?? query.shelf});
    if (query.topic) out.push({key: 'topic', label: TOPIC_LABELS[query.topic] ?? query.topic});
    if (query.level) out.push({key: 'level', label: LEVEL_LABELS[query.level] ?? query.level});
    if (query.cost) out.push({key: 'cost', label: COST_LABELS[query.cost] ?? query.cost});
    if (query.scope) out.push({key: 'scope', label: SCOPE_LABELS[query.scope] ?? query.scope});
    if (query.language)
      out.push({
        key: 'language',
        label:
          query.language === NON_ENGLISH
            ? 'Not only English'
            : LANGUAGE_LABELS[query.language] ??
              LANGUAGE_LABELS[languageGroupKey(query.language)] ??
              query.language,
      });
    if (query.skill)
      out.push({key: 'skill', label: SKILL_LABELS[query.skill] ?? query.skill.replace(/-/g, ' ')});
    if (query.maker)
      out.push({
        key: 'maker',
        label: `Published by ${(
          MADE_BY_LABELS[query.maker as keyof typeof MADE_BY_LABELS] ?? query.maker
        ).replace(/^A/, 'a')}`,
      });
    // No control for this one: it arrives only from a link — the "all N" under
    // a tool's "Learn it:" line on the Landscape — so the chip is where it is
    // both named and removed.
    if (query.about) out.push({key: 'about', label: `About ${aboutLabel(ITEMS, query.about)}`});
    return out;
  }, [query]);

  const summary = useMemo(() => {
    const langs = new Set<string>();
    let withLanguage = 0;
    for (const item of ITEMS) {
      if ((item.langs ?? []).length > 0) withLanguage += 1;
      for (const code of item.langs ?? []) langs.add(languageGroupKey(code));
    }
    // Counted by the same key as the Language axis, so this number is the
    // number of groups a reader can browse there (two for Chinese, one for
    // Portuguese).
    // Report how many rows CARRY a language, not just how many languages
    // appear. "88 languages" beside "1,496 resources" reads as coverage; only
    // 404 rows have a published language recorded from the source itself, and
    // the number that tells a reader what the filter can actually do is that
    // one.
    return {
      total: ITEMS.length,
      shelves: SHELVES.length,
      languages: langs.size,
      withLanguage,
      // Publisher is recorded row by row, from the owner the official page
      // shows; the filter says how much of the board it can see.
      withMaker: ITEMS.filter((item) => item.madeBy).length,
    };
  }, []);

  // Which starting points the map offers: a route whose query matches
  // nothing at all is dropped rather than rendered as a dead zero. Decided
  // ONCE, on the whole map, so no chip comes or goes under a reader's filters.
  const offeredRoutes = useMemo(
    () =>
      ROUTES.filter(
        (route) =>
          selectLearning(ITEMS, {...EMPTY_LEARNING_QUERY, ...route.query}, SHELF_LABELS).length > 0,
      ),
    [],
  );
  // What each would give, in the reader's language and at their cost — the
  // two a press keeps (routeQuery) — so "code with AI tools 13" is what
  // pressing it shows under Spanish and Free. Recounted only when one of
  // those two changes: this used to recount all eleven routes over 1,575 rows
  // on every keystroke.
  const keptLanguage = query.language;
  const keptCost = query.cost;
  const routeCounts = useMemo(() => {
    const kept = {...EMPTY_LEARNING_QUERY, language: keptLanguage, cost: keptCost};
    return offeredRoutes.map((route) => ({
      ...route,
      count: selectLearning(ITEMS, routeQuery(kept, route.query, false), SHELF_LABELS).length,
    }));
  }, [offeredRoutes, keptLanguage, keptCost]);
  const liveRoutes = routeCounts.map((route) => ({
    ...route,
    active: Object.entries(route.query).every(
      ([key, value]) => query[key as keyof LearningQuery] === value,
    ),
  }));

  // While any search or filter is on, the board shows every row it kept (no
  // phone fold) and a summary line under each name. Read from the DEFERRED
  // query, the one the board is drawn from, so the two always agree.
  const filtering = Object.values(deferredQuery).some(Boolean);

  // ICONS OR NAMES, for "Show: Icons only" (src/components/MapTile/show.tsx):
  // icons while the board is unfiltered or a filter still leaves more than
  // DENSITY_LABELS_MAX — the Landscape's rule, the same constant — and the
  // named rows with their summary lines for a shorter list, where a reader is
  // choosing between few. From the deferred selection the board is drawn
  // from; a change the reader's typing caused waits for a pause in it, so the
  // tiles never change shape mid-word. Only the Icons view reads it (as the
  // board's data-density); Names looks the same either way.
  const typedAt = useRef(0);
  const density = useTypingSettled<'map' | 'labels'>(
    !filtering || visible.length > DENSITY_LABELS_MAX ? 'map' : 'labels',
    typedAt,
    query.search,
    'map',
  );

  // What the tiles' fact lines leave out or name, from the query the board
  // is drawn from: the level where every tile in view shares it, and the
  // language the reader chose ("any but English" is not one language).
  const showLevel = axis !== 'level' && !deferredQuery.level;
  const chosenLanguage =
    deferredQuery.language && deferredQuery.language !== NON_ENGLISH ? deferredQuery.language : null;

  // "Also in this route" on an open card: the other rows on its own route
  // (or group), picks and starts first — the order the list already has.
  // Three at most. Not a likeness: the label says only where they are.
  const similarFor = useCallback(
    (id: string, list: readonly LearningItem[]) =>
      list.filter((other) => other.id !== id).slice(0, 3),
    [],
  );

  // The picks policy, in the words the other two maps use. In "About this
  // map" at every width since 2026-10-16. The promise itself — never paid
  // for, nothing ranked — is said ONCE at each width: by the key line beside
  // "Browse by" where it shows, and here only where it does not (.phoneOnly,
  // the same 700px the key line is hidden under).
  const orderNote = (
    <>
      Bigger tiles are Featured: chosen by our editors, each with the reason.{' '}
      <span className={styles.phoneOnly}>Never paid for. Nothing here is ranked. </span>A tile
      shows its cost only when it isn’t free, and its language when it isn’t English.{' '}
      <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks">How we choose</Link>
    </>
  );

  return (
    <Layout
      title="Learning map"
      description="Courses, class materials, guides, references, practice, books, videos and writing about building software with AI. Filter them by topic, level, cost and language.">
      {/* The deferred flag the board is drawn from: each tile's summary line
          reads it, so the first keystroke does not re-render every tile. */}
      <MapFilteringProvider filtering={filtering}>
      <main className={styles.main} data-journeys-folded={journeysFolded ? '' : undefined}>
        {/* THE TOP OF THE PAGE, compacted 2026-10-16 the way /landscape's
            was on 2026-09-26: the title, one line of lead with the two
            sibling maps and "About this map" beside it. What a newcomer reads
            once — the longer lede, the counts behind the board and how picks
            and the order work — is in the disclosure at every width; it was
            five paragraphs above the board on a wide screen, and the first
            entry sat at y=773 at 1440. Every control below is unchanged.
            One name for the page everywhere, "the Learning map" (it was also
            "the learning landscape" and "the hub's shelves"). */}
        {/* The site's own header (src/components/PageHeader) in the map
            measure this <main> now is (round 2, SITE-REVIEW items 2, 16 and
            17): the same title size and left edge as the Landscape and the
            People map, with the maps' tighter spacing (.mapHeader). */}
        <PageHeader
          className={`${styles.header} ${styles.mapHeader}`}
          title="The Learning map"
          lead={
            <>
              Where to start, what to learn next, and {n(summary.total)} courses, lessons, books
              and places to practice to choose from.
            </>
          }
          meta={
            <>
              {/* One secondary action under the lead — the way past the
                  journeys, for a reader who came for the list (a plain anchor,
                  so it works without JavaScript) — and the page's notes. The
                  other two maps are in those notes and in every page's navbar;
                  beside the jump they hid it among links that leave the page
                  (refinement 2026-10-26, critique fix 7). */}
              <div className={styles.leadRow}>
                <a className={styles.jumpBrowse} href="#learning-browse" data-jump-browse="">
                  Browse all {n(summary.total)}
                  <span aria-hidden="true"> ↓</span>
                </a>
                <a className={styles.jumpBrowse} href="#where-to-learn">Where to learn</a>
                {/* Always in the HTML, hidden: the arrival mark on <html> shows it in
                    the first paint, and React keeps it from there. In the jump's
                    place on the lead's row (the jump is hidden while folded), so
                    a reader who arrived with a filter meets the catalogue a row
                    sooner on a phone (e2e-fix 2026-10-26: ?kind=books put the
                    first tile at 676px of an 844px screen). */}
                <p className={styles.journeysFolded} hidden={!journeysFolded || undefined}>
                  <span className={styles.journeysFoldedNote}>Showing what your link asked for.</span>{' '}
                  <button
                    type="button"
                    className={styles.journeysShow}
                    onClick={() => {
                      setJourneysOpened(true);
                      window.requestAnimationFrame(() => {
                        const head = document.getElementById('start-here-title');
                        head?.scrollIntoView({block: 'start'});
                        head?.focus({preventScroll: true});
                      });
                    }}>
                    New here? Show where to start
                  </button>
                </p>
                <details className={styles.about}>
                  <summary>About this map</summary>
                  <div className={styles.aboutBody}>
                    <p>
                      Find a free beginner course in your language, or something to practice rather
                      than read. Each kind also has a page of its own, under{' '}
                      <Link to="/docs/learn">Learning resources</Link>.{' '}
                      <Link to="/docs/start-here/glossary">New to the words here?</Link>
                    </p>
                    {/* Starts with the bare total and the noun: validate-build.mjs
                        reads the homepage's Learning count against it. */}
                    <p className={styles.summary}>
                      {n(summary.total)} things to learn from, in {summary.shelves} kinds. We know the
                      language of {n(summary.withLanguage)} of them: {summary.languages} languages in all.
                    </p>
                    <p className={styles.orderNote}>{orderNote}</p>
                    <p>
                      <strong>Show:</strong> Names, the default, lists every name. Icons only shows each
                      one as its logo or two letters, so several times as many fit on a screen. It loads
                      a picture for every icon on the screen at once — on a phone, a few hundred KB
                      more than Names before you scroll — and more as you scroll. To see an icon’s
                      name, with its cost and language as the Names view gives them, point at it or
                      move to it with the keyboard; tap it to open it. Names come
                      back when a search or filter leaves {DENSITY_LABELS_MAX} or fewer. This browser
                      remembers your choice, for this map only.
                    </p>
                    <p>
                      Looking for tools and opportunities too?{' '}
                      <Link to="/landscape">The Landscape</Link> ·{' '}
                      <Link to="/people">People to follow</Link>
                    </p>
                  </div>
                </details>
              </div>
            </>
          }
        />

        {/* Marks <html> before the first paint when the link asked for the
            catalogue; see `journeysFolded`. */}
        <script dangerouslySetInnerHTML={{__html: ARRIVAL_SCRIPT}} />
        <div className={styles.journeys} data-journeys="" hidden={journeysFolded || undefined}>
          <WhereToLearn places={PLACES} onBrowse={openPlace} onOpenEntry={openEntry} />
          <section className={styles.journey} id="start-here" aria-labelledby="start-here-title">
            <div className={styles.journeyHead}>
              <div className={styles.journeyIntro}>
                <p className={styles.kicker}>Start here</p>
                <Heading as="h2" id="start-here-title" className={styles.journeyTitle} tabIndex={-1}>
                  The full path: zero to a shared project
                </Heading>
                <p className={styles.journeyLead}>
                  From a safe first conversation to a built, checked, documented, and reviewed
                  project.
                </p>
              </div>
            </div>
            {/* GitHub's repository layout: the timeline is the page's main
                column and "About this path" its sidebar — the action, the
                path's scale and promises — sticky beside it on a wide
                screen, first on a phone. */}
            <div className={styles.pathLayout}>
              <PathAbout
                nextDocId={pathNext}
                nextTitle={pathNext ? PATH_TITLES[pathNext] : undefined}
                started={pathStarted}
                coreDone={pathCoreDone}
                ready={pathReady}
                pathHref="/docs/start-here/paths/the-full-path"
              />
              <div className={styles.pathMain}>
                <PathTimeline
                  mode="view"
                  complete={pathComplete}
                  ready={pathReady}
                  currentDocId={pathNext}
                  hereLabel={pathStarted ? 'You are here' : 'Start here'}
                  continues
                />
                <DirectionFork headingId="directions" />
              </div>
            </div>
          </section>

          <section className={styles.journey} id="next-by-topic" aria-labelledby="next-by-topic-title">
            <div className={styles.journeyHead}>
              <div className={styles.journeyIntro}>
                <p className={styles.kicker}>Already on your way</p>
                <Heading as="h2" id="next-by-topic-title" className={styles.journeyTitle}>
                  What to learn next, by topic
                </Heading>
                <p className={styles.journeyLead}>
                  Pick a topic, then move up one level at a time. Each level shows up to three
                  entries we feature or suggest as a starting point.
                </p>
              </div>
            </div>
            <TopicLadder
              ladders={LADDERS}
              zones={TOPIC_ZONES}
              shelfLabels={SHELF_LABELS}
              defaultTopic={LADDER_DEFAULT}
              rungHref={rungHref}
              onOpenRung={openRung}
              onOpenEntry={openEntry}
              headingId="next-by-topic-title"
            />
          </section>
        </div>

        <div className={styles.browseHead}>
          <Heading as="h2" id="learning-browse" className={styles.browseTitle} tabIndex={-1}>
            Everything to learn from
          </Heading>
          <p className={styles.browseLead}>
            Search, filter, or start from what you want to do.
          </p>
        </div>

        {/* THE PHONE'S "I WANT TO…" (round 3, convention 8: more than about
            six choices on a phone, prefer a select). The eleven sentences were
            one 2,406px row that scrolled sideways at 320–430, about 1.3 chips
            in view, and after a choice its label slid under the fade. On a
            phone with JavaScript this native select takes the row's place:
            every sentence with its count, one tap away, in 44px, the label
            above it and never inside a scroller. It drives the same state as
            the chips (routeQuery); "Choose…" clears a chosen one. The chips
            stay on wider screens, and on a phone without JavaScript, where
            this select could do nothing. learning.module.css (.routeSelect)
            swaps them before paint, as /people's Subject select does, so
            nothing moves at hydration. */}
        <div className={styles.routeSelect} data-route-select="">
          <label htmlFor="learning-route">I want to…</label>
          <select
            id="learning-route"
            value={liveRoutes.find((route) => route.active)?.label ?? ''}
            onChange={(event) => {
              const chosen = liveRoutes.find((route) => route.label === event.target.value);
              const current = liveRoutes.find((route) => route.active);
              if (chosen) replaceQuery(routeQuery(query, chosen.query, false));
              else if (current) replaceQuery(routeQuery(query, current.query, true));
            }}>
            <option value="">Choose…</option>
            {liveRoutes.map((route) => (
              <option key={route.label} value={route.label}>
                {route.label} ({n(route.count)})
              </option>
            ))}
          </select>
        </div>

        {/* The learner's own sentences. Every chip is in the server HTML and on
            screen. On a phone with JavaScript the select above stands in for
            them; without it they sit in one row that scrolls sideways. */}
        <nav
          className={styles.routes}
          aria-label="Starting points"
          onFocus={(event) =>
            // A sideways row: Tab moves focus to a chip half past the screen
            // edge, and the browser leaves it there with its focus ring cut
            // (inspect3 review, fix 4). Nearest is a no-op on a wide screen.
            event.target.scrollIntoView?.({block: 'nearest', inline: 'nearest'})
          }
          onScroll={(event) => {
            // Which edge fades (learning.module.css, .routes on a phone): an
            // attribute set straight on the row, so scrolling it re-renders
            // nothing. The server's row has none: the start, faded at the end.
            const row = event.currentTarget;
            const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
            row.dataset.scrolled = row.scrollLeft <= 2 ? 'start' : end ? 'end' : 'middle';
          }}>
          <span className={styles.routesLabel}>I want to…</span>
          {liveRoutes.map((route) => (
            <button
              key={route.label}
              type="button"
              className={route.active ? styles.routeChipOn : styles.routeChip}
              aria-pressed={route.active}
              onClick={() => replaceQuery(routeQuery(query, route.query, route.active))}>
              {route.label} <span className={styles.routeCount}>{n(route.count)}</span>
            </button>
          ))}
        </nav>

        <section
          className={styles.controls}
          data-learning-filter-bar
          aria-labelledby="learning-filters">
          <h2 id="learning-filters" className={styles.srOnly}>
            Filter the Learning map
          </h2>
          {/* On a phone everything but Search folds behind a counted "Filters"
              button and opens as a dialog; wide screens and the no-JS page get
              every control inline, as before. The drawer holds no state of its
              own: `update()` still owns the URL. See src/components/FilterDrawer. */}
          <FilterDrawer
            id="learning-filter-drawer"
            title="Filters"
            activeCount={activeFilters.filter((item) => item.key !== 'search').length}
            showLabel={`Show ${n(selectedNow.length)} of ${n(ITEMS.length)}`}
            status={
              // "All 1,855" until something is chosen, then "277 of 1,855":
              // "1855 of 1855 shown" reported the inventory, without the
              // separator the lead uses. From the live query, as the count is.
              <p
                className={`${styles.status} ${activeFilters.length > 0 ? styles.statusFiltered : ''}`}
                role="status"
                aria-live="polite"
                aria-atomic="true">
                {activeFilters.length === 0
                  ? `All ${n(ITEMS.length)}`
                  : `${n(selectedNow.length)} of ${n(ITEMS.length)}`}
              </p>
            }
            always={
              <div className={`${styles.field} ${styles.searchField}`}>
                <label htmlFor="learning-search">Search</label>
                <input
                  id="learning-search"
                  type="search"
                  value={query.search}
                  placeholder="Try “Python” or “agents”"
                  onChange={(event) => {
                    typedAt.current = Date.now();
                    update({search: event.target.value}, 'replace');
                  }}
                />
              </div>
            }>
            <div className={styles.field}>
              <label htmlFor="learning-kind">Kind of material</label>
              <select
                id="learning-kind"
                value={query.shelf}
                onChange={(event) => update({shelf: event.target.value})}>
                <option value="">Any kind of material</option>
                {SHELVES.filter(
                  (shelf) => (counts.shelf.get(shelf.key) ?? 0) > 0 || shelf.key === query.shelf,
                ).map((shelf) => (
                  <option key={shelf.key} value={shelf.key}>
                    {shelf.label} ({n(counts.shelf.get(shelf.key) ?? 0)})
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="learning-level">Level</label>
              <select
                id="learning-level"
                value={query.level}
                onChange={(event) => update({level: event.target.value})}>
                <option value="">Any level</option>
                {LEVEL_ORDER.filter(
                  (key) => (counts.level.get(key) ?? 0) > 0 || key === query.level,
                ).map((key) => (
                  <option key={key} value={key}>
                    {LEVEL_LABELS[key]} ({n(counts.level.get(key) ?? 0)})
                  </option>
                ))}
              </select>
            </div>
            {/* Only when something is set: it rendered enabled on an
                untouched page and did nothing. */}
            {activeFilters.length > 0 ? (
              <button
                className={styles.clear}
                type="button"
                onClick={(event) => {
                  keepFocusAfterClear(event.currentTarget, 'learning-search');
                  replaceQuery(EMPTY_LEARNING_QUERY);
                }}>
                Clear
              </button>
            ) : null}

          <details
            className={styles.more}
            open={moreOpen}
            onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
            <summary>More filters — topic, cost, size, language, skill, publisher</summary>
            <div className={styles.controlRow}>
              <div className={styles.field}>
                <label htmlFor="learning-topic">Topic</label>
                <select
                  id="learning-topic"
                  value={query.topic}
                  onChange={(event) => update({topic: event.target.value})}>
                  <option value="">Any topic</option>
                  {/* The 18 areas under /explore's six zone names, in its order. */}
                  {TOPIC_ZONES.map((zone) => {
                    const keys = zone.topics.filter(
                      (key) => (counts.topic.get(key) ?? 0) > 0 || key === query.topic,
                    );
                    return keys.length > 0 ? (
                      <optgroup key={zone.key} label={zone.label}>
                        {keys.map((key) => (
                          <option key={key} value={key}>
                            {TOPIC_LABELS[key] ?? key} ({n(counts.topic.get(key) ?? 0)})
                          </option>
                        ))}
                      </optgroup>
                    ) : null;
                  })}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="learning-cost">Cost</label>
                <select
                  id="learning-cost"
                  value={query.cost}
                  onChange={(event) => update({cost: event.target.value})}>
                  <option value="">Any cost</option>
                  {COST_ORDER.filter(
                    (key) => (counts.cost.get(key) ?? 0) > 0 || key === query.cost,
                  ).map((key) => (
                    <option key={key} value={key}>
                      {COST_LABELS[key]}
                      {COST_TERMS[key] ? ` — ${COST_TERMS[key]}` : ''} ({n(counts.cost.get(key) ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="learning-scope">Size</label>
                <select
                  id="learning-scope"
                  value={query.scope}
                  onChange={(event) => update({scope: event.target.value})}>
                  <option value="">Any size</option>
                  {SCOPE_ORDER.filter(
                    (key) => (counts.scope.get(key) ?? 0) > 0 || key === query.scope,
                  ).map((key) => (
                    <option key={key} value={key}>
                      {SCOPE_LABELS[key]} ({n(counts.scope.get(key) ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="learning-language">Language</label>
                <select
                  id="learning-language"
                  value={query.language}
                  onChange={(event) => update({language: event.target.value})}>
                  <option value="">Any language</option>
                  <option value={NON_ENGLISH}>
                    Not only English ({n(counts.language.get(NON_ENGLISH) ?? 0)})
                  </option>
                  {languageOptions.common.map((row) => (
                    <option key={row.key} value={row.key}>
                      {withEndonym(row.key, row.label)} ({n(row.count)})
                    </option>
                  ))}
                  {languageOptions.few.length > 0 ? (
                    <optgroup label="Fewer than 8">
                      {languageOptions.few.map((row) => (
                        <option key={row.key} value={row.key}>
                          {withEndonym(row.key, row.label)} ({n(row.count)})
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="learning-skill">Skill</label>
                <select
                  id="learning-skill"
                  value={query.skill}
                  onChange={(event) => update({skill: event.target.value})}>
                  <option value="">Any skill</option>
                  {skillOptions.map((row) => (
                    <option key={row.key} value={row.key}>
                      {row.label} ({n(row.count)})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="learning-maker">Published by</label>
                <select
                  id="learning-maker"
                  value={query.maker}
                  onChange={(event) => update({maker: event.target.value})}>
                  <option value="">Any publisher</option>
                  {MADE_BY_VALUES.filter(
                    (key) => (counts.maker.get(key) ?? 0) > 0 || key === query.maker,
                  ).map((key) => (
                    <option key={key} value={key}>
                      {MADE_BY_LABELS[key as keyof typeof MADE_BY_LABELS]} ({n(counts.maker.get(key) ?? 0)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {/* Language is recorded from published evidence, and most rows do
                not carry it. Saying so is the difference between a filter and
                a claim about the world. What an empty result means is said
                once, in the empty state, where it is needed. */}
            <p className={styles.moreNote}>
              We count a language only when the lessons themselves are in it, not just a translated
              menu, and a publisher only when the official page names one.
              {/* Said only while there is a gap: today every row records one. */}
              {summary.withMaker < summary.total
                ? ` So far we know who published ${n(summary.withMaker)} of the ${n(summary.total)}.`
                : null}
            </p>
          </details>
          </FilterDrawer>
          {/* What a reader without JavaScript can and cannot do here, as
              /landscape and the Opportunity Navigator already say. */}
          <noscript>
            <p className={styles.noscriptNote}>
              The filters and the Icons view need JavaScript. Without it, everything below is still
              listed by name, and each one still opens.
            </p>
          </noscript>
        </section>

        {unknownKind !== null ? (
          <p className={styles.kindNotice}>
            We don’t have a kind of material called “{unknownKind}”, so here is every kind.{' '}
            <Link to="/docs/learn">Learning resources</Link> lists them all.
          </p>
        ) : null}

        {retiredValue !== null ? (
          <p className={styles.kindNotice}>
            {retiredValue.field === 'level'
              ? `“${retiredValue.from.charAt(0).toUpperCase()}${retiredValue.from.slice(1)}” is no longer a level: each item now says the level where you can start with it, so here is every level.`
              : `“${retiredValue.from}” is no longer a value we use, so this filter is cleared.`}
          </p>
        ) : null}

        {activeFilters.length > 0 ? (
          <div className={styles.trail}>
            <span className={styles.trailLead}>Showing</span>
            {activeFilters.map((item) => (
              <button
                key={item.key}
                type="button"
                className={styles.trailChip}
                onClick={() => update({[item.key]: ''} as Partial<LearningQuery>)}>
                {item.label}
                <span aria-hidden="true"> {'×'}</span>
                <span className={styles.srOnly}>, remove this filter</span>
              </button>
            ))}
            <button
              type="button"
              className={styles.trailClear}
              onClick={() => {
                replaceQuery(EMPTY_LEARNING_QUERY);
                requestAnimationFrame(() => document.getElementById('learning-search')?.focus());
              }}>
              Clear all
            </button>
          </div>
        ) : null}

        {/* A topic asked for by name gets its route and its neighbours, on
            whatever axis the board is grouped by.

            /landscape's "Things to learn from on this" sends a reader here as
            ?topic=<key>, on the default Kind axis. Until 2026-09-18 that
            reader got a filtered list and nothing else: the ordered route the
            Landscape shows for the same topic (TOPIC_ROUTES) was not on this
            page at all, and the people and Landscape links existed only as
            per-group lines on the Topic axis, which a reader who arrived by
            link had not chosen. Both now follow the filter, not the axis. On
            the Topic axis the group for this topic repeats the second line
            further down; this one is the one a reader sees first. */}
        {query.topic && TOPIC_LABELS[query.topic] ? (
          <div className={styles.topicRoute}>
            {TOPIC_ROUTES[query.topic] ? (
              <p className={styles.topicRouteHint}>
                <Link to={TOPIC_ROUTES[query.topic].to}>{TOPIC_ROUTES[query.topic].label}</Link>
              </p>
            ) : null}
            {/* The area's guide (2026-09-29), one line under the route. */}
            <p className={styles.topicRouteGuide} data-area-guide-link>
              <Link to={areaGuidePath(query.topic)}>
                {`See the whole area: ${TOPIC_LABELS[query.topic]}`}
                <span aria-hidden="true">{' →'}</span>
              </Link>
            </p>
            <p className={styles.topicRouteNeighbours}>
              {TOPIC_LABELS[query.topic]}:{' '}
              {(PEOPLE_BY_TOPIC[query.topic] ?? 0) > 0 ? (
                <>
                  <Link to={`/people?topic=${encodeURIComponent(query.topic)}`}>
                    {n(PEOPLE_BY_TOPIC[query.topic])} people publishing about this
                  </Link>
                  {' · '}
                </>
              ) : null}
              <Link to={landscapeForTopic(query.topic)}>
                see it on the Landscape
              </Link>
            </p>
          </div>
        ) : null}
        {/* The language, kept across maps (2026-09-24). This linked a Spanish
            reader to plain /people, which dropped the language they had just
            chosen; /people links back here the same way. */}
        {query.language &&
        query.language !== NON_ENGLISH &&
        (PEOPLE_BY_LANGUAGE[languageGroupKey(query.language)] ?? 0) > 0 ? (
          <p className={styles.topicRouteNeighbours}>
            <Link to={`/people?language=${encodeURIComponent(languageGroupKey(query.language))}`}>
              People who publish in{' '}
              {ENDONYMS[languageGroupKey(query.language)] ??
                LANGUAGE_LABELS[languageGroupKey(query.language)] ??
                query.language}{' '}
              ({n(PEOPLE_BY_LANGUAGE[languageGroupKey(query.language)])}) {'→'}
            </Link>
          </p>
        ) : null}

        {/* THE KEY ROW: how the board is grouped, how its tiles are drawn,
            and the one line a reader needs to read it — what a larger tile
            means — on one row at 1440 (the full policy is in "About this
            map"). On a phone the grouping scrolls sideways, the switch takes
            its own line under it and the key line is in the disclosure. */}
        <div className={styles.keyRow}>
          <div className={styles.axisRow}>
            <span className={styles.axisLabel} id="learning-axis-label">
              Browse by
            </span>
            <div className={styles.axisGroup} role="group" aria-labelledby="learning-axis-label">
              {AXES.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={axis === key ? styles.axisOn : styles.axis}
                  aria-pressed={axis === key}
                  onClick={() => updateAxis(key)}>
                  {LEARNING_AXIS_LABELS[key]}
                </button>
              ))}
            </div>
          </div>
          <MapShowToggle map="learning" narrowed={density !== 'map'} className={styles.mapShow} />
          {/* The jump links, in reading order, so a reader does not scroll
              10,000px to reach the kind they came for — one line in this row
              since 2026-10-16: open, the thirteen links take the row's next
              line. Native, so it works without JavaScript; each group
              already carries its id. */}
          {axis === 'shelf' && groups.length > 1 ? (
            <details className={styles.jump}>
              <summary>Jump to a kind</summary>
              <nav className={styles.jumpLine} aria-label="Kinds of material">
                {groups.map((group, index) => (
                  <React.Fragment key={group.key}>
                    {index > 0 ? ' · ' : ''}
                    <a href={`#lgrp-${group.key}`}>
                      {group.label} {n(group.items.length)}
                    </a>
                  </React.Fragment>
                ))}
              </nav>
            </details>
          ) : null}
          <p className={styles.keyNote}>
            <span className={styles.keySwatch} aria-hidden="true" />
            <span>
              Bigger tiles: Featured by our editors, never paid for. Nothing here is ranked.{' '}
              <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks">How we choose</Link>
            </span>
          </p>
        </div>
        {/* An icon's full name in the lane under its row, while it is
            pointed at or focused (Icons only); hidden while a card is open. */}
        <MapNameTag tiles="details[data-learn-id] > summary" suspended={openId !== null} />

        {/* The live selection, as the status line uses, so the empty state
            and "0 of 1,855" appear together. What an empty result means — we
            record level, cost and language only where the source states
            them, so a gap may be ours — is said here, once, where it is
            needed. */}
        {selectedNow.length === 0 ? (
          <p className={styles.empty}>
            Nothing matches that yet. Try another word, or clear a filter. We record level, cost and
            language only where the source states them, so we may just not have checked.
            {query.search.trim() !== '' ? (
              <>
                {' '}
                You can also try “{query.search.trim()}” on{' '}
                <Link to={`/landscape?q=${encodeURIComponent(query.search.trim())}`}>the Landscape</Link>
                ,{' '}
                <Link to={`/people?q=${encodeURIComponent(query.search.trim())}`}>
                  People to follow
                </Link>{' '}
                or{' '}
                <Link to={`/search?q=${encodeURIComponent(query.search.trim())}`}>
                  the whole site
                </Link>
                , which catches small typos.
              </>
            ) : null}
          </p>
        ) : (
          <div
            className={styles.board}
            // Busy while the deferred board still shows the previous query's
            // tiles: the status line has the new count already.
            aria-busy={visible !== selectedNow || undefined}
            data-filtering={filtering ? '' : undefined}
            // What the Icons view's rules key on (MapTile/styles.module.css):
            // which map this board is, and whether it is narrowed to names.
            data-map-board="learning"
            data-density={density}>
            {groups.map((group) => {
              const peopleCount = axis === 'topic' ? PEOPLE_BY_TOPIC[group.key] ?? 0 : 0;
              const groupCount = countText(
                group.items.length,
                totals.get(group.key) ?? group.items.length,
                filtering,
              );
              const tileList = (
                items: readonly LearningItem[],
                keyPrefix: string,
                language: string | null,
                similarLabel: string,
              ) => (
                <TileList
                  items={items}
                  keyPrefix={keyPrefix}
                  similarLabel={similarLabel}
                  openId={openId}
                  setOpenId={setOpenId}
                  scripted={scripted}
                  placement={placement}
                  filtering={filtering}
                  similarFor={similarFor}
                  today={today}
                  language={language}
                  showLevel={showLevel}
                />
              );
              // The reader's language: the Language group they are reading,
              // or the one they filtered by ("any but English" names none).
              const groupLanguage =
                axis === 'language' && group.key !== 'unstated' ? group.key : chosenLanguage;
              if (group.parts) {
                // The language tail. One group like the others, with the same
                // band and the same count, but inside it every small language
                // is its own labelled row rather than its own group. The label
                // links to that language on its own, where it renders as a
                // normal group whatever its count.
                return (
                  <section
                    className={styles.group}
                    key={group.key}
                    aria-labelledby={`lgrp-${group.key}`}
                    data-language-tail="">
                    <MapGroupBand
                      as="h2"
                      id={`lgrp-${group.key}`}
                      title={group.label}
                      count={groupCount}
                      accent="var(--land-resources-accent)"
                      blurb={`${group.parts.length} languages, one row each. Pick a name to see just that language.`}
                    />
                    {group.parts.map((part) => (
                      <section
                        key={part.key}
                        className={styles.tailRow}
                        aria-labelledby={`ltail-${part.key}`}>
                        <Heading as="h3" className={styles.tailLabel} id={`ltail-${part.key}`}>
                          <Link
                            className={styles.tailLink}
                            to={`/learning?language=${part.key}&by=language`}
                            onClick={(event) => {
                              // Same-route Docusaurus navigation updates the
                              // address without emitting popstate. Apply the
                              // state here as well, while the href preserves a
                              // complete no-JS route.
                              event.preventDefault();
                              const next = {...EMPTY_LEARNING_QUERY, language: part.key};
                              setQuery(next);
                              setAxis('language');
                              push(next, 'language');
                            }}>
                            {part.label}
                          </Link>
                          <span className={styles.tailCount}>{part.items.length}</span>
                        </Heading>
                        {tileList(part.items, part.key, part.key, 'Also in this language:')}
                      </section>
                    ))}
                  </section>
                );
              }
              return (
                <section
                  className={styles.group}
                  key={group.key}
                  aria-labelledby={`lgrp-${group.key}`}>
                  <MapGroupBand
                    as="h2"
                    id={`lgrp-${group.key}`}
                    title={group.label}
                    // The kind's own overview page (UIM-8): the heading is the
                    // door to the page that explains the choice.
                    href={axis === 'shelf' ? SECTION_PAGE[group.key] : null}
                    count={groupCount}
                    accent="var(--land-resources-accent)"
                    blurb={
                      axis === 'shelf' && SHELF_BLURBS[group.key] ? (
                        SHELF_BLURBS[group.key]
                      ) : axis === 'topic' ? (
                        // The three maps reinforce each other from shared
                        // metadata, not from a hand-kept table of links: the
                        // topic key is the same vocabulary in all three.
                        <>
                          <Link to={`/people?topic=${group.key}`}>
                            {n(peopleCount)} people publishing about this
                          </Link>
                          {' · '}
                          <Link to={landscapeForTopic(group.key)}>see it on the Landscape</Link>
                          {/* Adjacency, not a recommendation: labels that land
                              on the same entry far more often than chance
                              (lift 1.5, 15 rows, at most two — published in
                              generate-people-topics.mjs). Ordered by lift,
                              never by size. */}
                          {RELATED[group.key]?.length ? (
                            <>
                              {' · '}
                              often paired with{' '}
                              {RELATED[group.key].map((neighbour, index) => (
                                <React.Fragment key={neighbour.key}>
                                  {index > 0 ? ' and ' : ''}
                                  <Link to={`/learning?topic=${neighbour.key}`}>
                                    {TOPIC_LABELS[neighbour.key] ?? neighbour.key}
                                  </Link>
                                </React.Fragment>
                              ))}
                            </>
                          ) : null}
                        </>
                      ) : null
                    }
                  />
                  {group.routes && !filtering ? (
                    // THE OVERVIEW (since 2026-11-04): unfiltered, a kind is
                    // ONE list — its Featured entries, then the starting
                    // points its own questions name, then the rest A to Z —
                    // folded by the shared rule. After it, its questions are
                    // one compact line of links that open the kind by task.
                    // Eighty task headings, some over one or two entries,
                    // made this page 48,000px on a desktop.
                    <>
                      {/* Where a task link lands without scripting: the
                          server cannot apply ?kind=, so it opens here. */}
                      {group.routes.map((route) => (
                        <span key={route.key} id={`lroute-${group.key}-${route.key}`} className={styles.routeAnchor} />
                      ))}
                      {tileList(overviewOrder(group.items), group.key, groupLanguage, 'Also in this group:')}
                      <p className={styles.taskLine} data-learning-tasks="">
                        <span className={styles.taskLineLabel}>By what you want to do:</span>{' '}
                        {group.routes.map((route, index) => {
                          const next = {...EMPTY_LEARNING_QUERY, shelf: group.key};
                          const anchor = `lroute-${group.key}-${route.key}`;
                          return (
                            <React.Fragment key={route.key}>
                              {index > 0 ? <span className={styles.taskSep} aria-hidden="true"> · </span> : null}
                              <Link
                                to={`/learning${learningSearchFromState(next, 'shelf')}#${anchor}`}
                                onClick={(event) => openPlace(next, anchor, event)}>
                                {route.question}
                              </Link>
                              <span className={styles.taskCount}> {n(route.items.length)}</span>
                            </React.Fragment>
                          );
                        })}
                      </p>
                    </>
                  ) : group.routes
                    ? // The shelf's own routes, in its declared order, each
                      // under its question with a count and its hint; the
                      // remainder last under the shelf's rest label. A pick
                      // keeps its larger tile INSIDE its route, never lifted
                      // into a strip of its own.
                      group.routes.map((route) => (
                        <section
                          key={route.key}
                          className={styles.route}
                          aria-labelledby={`lroute-${group.key}-${route.key}`}>
                          <MapSubHead
                            as="h3"
                            id={`lroute-${group.key}-${route.key}`}
                            title={route.question}
                            count={countText(
                              route.items.length,
                              totals.get(`${group.key}/${route.key}`) ?? route.items.length,
                              filtering,
                            )}
                            hint={route.hint}
                          />
                          {tileList(route.items, `${group.key}-${route.key}`, groupLanguage, 'Also in this route:')}
                        </section>
                      ))
                    : tileList(group.items, group.key, groupLanguage, 'Also in this group:')}
                </section>
              );
            })}
          </div>
        )}

        <section className={styles.footerNav} aria-labelledby="learning-elsewhere">
          <Heading as="h2" id="learning-elsewhere" className={styles.footerHead}>
            The other two maps
          </Heading>
          <p>
            <Link to="/landscape">The Landscape</Link> has everything we cover: tools and
            opportunities as well as things to learn from.{' '}
            <Link to="/people">People to follow</Link> shows who publishes on these subjects.
          </p>
        </section>
      </main>
      </MapFilteringProvider>
    </Layout>
  );
}
