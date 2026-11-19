import {selectLandscapeQuery} from './landscapeFilter.ts';

type QueryRecord = Parameters<typeof selectLandscapeQuery>[0][number];
export type SectionRecord = QueryRecord & {pillar: string; group: string};
export type LandscapeSection = {pillar: string; group: string};
type Category = {
  key: string;
  label: string;
  groups: {key: string; label: string}[];
  subcategories: {key: string; group: string; items: {id: string}[]}[];
};

/** Section keys come from the catalogue, never a parallel taxonomy. */
export function readLandscapeSection(
  categories: readonly Category[],
  pillar: string | null,
  group: string | null,
  hash = '',
): LandscapeSection {
  const category = categories.find((entry) => entry.key === pillar);
  if (!category) return {pillar: 'all', group: 'all'};
  let selectedGroup = category.groups.some((entry) => entry.key === group) ? group! : 'all';
  // An explicit native anchor must remain reachable. Heal only conflicting
  // section choices; keep the reader's other filters and integration params.
  let target: {pillar: string; group?: string} | undefined;
  let anchor = hash.slice(1);
  try {anchor = decodeURIComponent(anchor);} catch { /* An invalid hash is not a section. */ }
  for (const candidate of categories) {
    if (anchor === candidate.key) target = {pillar: candidate.key};
    const namedGroup = candidate.groups.find((entry) => anchor === `${candidate.key}-${entry.key}`);
    if (namedGroup) target = {pillar: candidate.key, group: namedGroup.key};
    for (const shelf of candidate.subcategories) {
      if (anchor === `${candidate.key}-${shelf.key}` ||
          (anchor.startsWith('landscape-entry-') && shelf.items.some((item) => item.id === anchor.slice('landscape-entry-'.length)))) {
        target = {pillar: candidate.key, group: shelf.group};
      }
    }
  }
  if (target && target.pillar !== category.key) return {pillar: 'all', group: 'all'};
  if (target && selectedGroup !== 'all' && target.group !== selectedGroup) selectedGroup = 'all';
  return {pillar: category.key, group: selectedGroup};
}

export function inLandscapeSection(
  section: LandscapeSection,
  pillar: string,
  group: string,
): boolean {
  return (section.pillar === 'all' || section.pillar === pillar) &&
    (section.group === 'all' || section.group === group);
}

/** Restrict BEFORE bounded related fill, so it cannot fill a course request
 * with tools and then disappear when those tools are hidden afterward. */
export function selectLandscapeSection(
  records: SectionRecord[],
  query: string,
  section: LandscapeSection,
) {
  return selectLandscapeQuery(records.filter((record) =>
    inLandscapeSection(section, record.pillar, record.group)), query);
}

/** Counts describe what choosing an option will actually show, using the
 * same literal AND / bounded recovery rules as the map, within other filters. */
export function landscapeSectionOptions(
  categories: readonly Category[],
  records: SectionRecord[],
  query: string,
  pillar: string,
) {
  const count = (section: LandscapeSection) => selectLandscapeSection(records, query, section).keys.size;
  return {
    all: count({pillar: 'all', group: 'all'}),
    pillars: categories.map((category) => ({key: category.key, label: category.label, count: count({pillar: category.key, group: 'all'})})),
    groups: (categories.find((category) => category.key === pillar)?.groups ?? [])
      .map((group) => ({key: group.key, label: group.label, count: count({pillar, group: group.key})})),
  };
}
