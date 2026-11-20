import {
  EMPTY_LEARNING_QUERY,
  selectLearning,
  splitLearningGroup,
  type LearningIndex,
  type LearningItem,
  type LearningQuery,
} from './learningFilter.ts';

/** Editorial doors into the catalogue, not a second list of providers. The
 * shelf's own routes supply membership, counts and starting points.
 *
 * The first is the lead door (2026-11-20): this site is about building
 * software with AI, and until then every door on /learning's first screen
 * was a general place (open courseware, academies, MOOCs, practice, forums).
 * It opens the university classes on AI-assisted coding, and its starting
 * points are that route's own starts, so the shelf decides which three. */
const DOORS = [
  {key: 'ai-coding-classes', label: 'University classes on coding with AI', hint: 'Slides, notes and often assignments from classes on using AI to write, test and maintain software. Most assume you can already program; nobody grades your work.', shelf: 'university-class-materials', route: 'ai-assisted-coding', noun: 'classes', lead: true},
  {key: 'universities', label: 'Universities & open courseware', hint: 'Open university catalogues, lectures and course materials. Access does not mean admission or credit.', shelf: 'learning-platforms', maker: 'university', starts: 'open-courseware'},
  {key: 'free-academies', label: 'Free coding academies', hint: 'Academies recorded as free through the end. Check each card for account and practical requirements.', shelf: 'learning-platforms', route: 'free-academies'},
  {key: 'product-academies', label: 'Official product academies', hint: 'Learn tools from their makers. Free lessons can still require paid software or API credits.', shelf: 'learning-platforms', route: 'product-academies'},
  {key: 'mooc-platforms', label: 'Online course platforms', hint: 'Courses from many institutions. Free access, certificates and academic credit have different terms.', shelf: 'learning-platforms', route: 'mooc-platforms'},
  {key: 'practice', label: 'Hands-on practice & projects', hint: 'Exercises with feedback, coding challenges and projects to build. Each card shows the starting level.', shelf: 'practice-projects', noun: 'resources'},
  {key: 'communities', label: 'Developer learning communities', hint: 'Search questions people have already answered, then ask a clear question of your own.', shelf: 'forums-qa', route: 'search-first'},
] as const;

export type LearningPlace = {
  key: string;
  label: string;
  hint: string;
  /** What "Browse all N …" counts: places, unless the door says otherwise. */
  noun: string;
  /** The lead door, drawn across the whole row. */
  lead: boolean;
  count: number;
  examples: LearningItem[];
  query: LearningQuery;
  anchor: string;
};

export function learningPlaces(index: LearningIndex): LearningPlace[] {
  const labels = Object.fromEntries(index.shelves.map((shelf) => [shelf.key, shelf.label]));
  return DOORS.flatMap((door) => {
    const shelf = index.shelves.find((candidate) => candidate.key === door.shelf);
    if (!shelf) return [];
    const query = {...EMPTY_LEARNING_QUERY, shelf: shelf.key,
      maker: 'maker' in door ? door.maker : ''};
    const pool = selectLearning(index.items, query, labels);
    const routes = shelf.intents ? splitLearningGroup(pool, shelf.intents) : [];
    const routeKey = 'route' in door ? door.route : undefined;
    const route = routeKey ? routes.find((candidate) => candidate.key === routeKey) : undefined;
    const items = routeKey ? route?.items ?? [] : pool;
    if (!items.length) return [];
    // Reuse authored starts in their declared order. No brand list is kept
    // here; editing a shelf's starts updates this section too.
    const startRoute = routeKey ?? ('starts' in door ? door.starts : undefined);
    const starts = shelf.intents?.groups
      .filter((group) => !startRoute || group.key === startRoute)
      .flatMap((group) => group.starts ?? []) ?? [];
    const position = new Map(starts.map((id, i) => [id, i]));
    const examples = items.filter((item) => position.has(item.id) || item.landmark)
      .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity))
      .slice(0, 3);
    return [{key: door.key, label: door.label, hint: door.hint,
      noun: 'noun' in door ? door.noun : 'places', lead: 'lead' in door && door.lead,
      count: items.length, examples, query,
      anchor: routeKey ? `lroute-${shelf.key}-${routeKey}` : `lgrp-${shelf.key}`}];
  });
}
