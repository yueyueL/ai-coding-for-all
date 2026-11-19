// People balance: measured and reported, never a gate.
//
// WHY THIS IS NOT IN THE VALIDATOR ANY MORE. Until 2026-09-18
// scripts/validate-people.mjs failed when one kind of person passed a share
// ceiling, when research passed a fifth of the directory, when too few people
// published in a language other than English, and when a purpose or person
// type had nobody behind it. Each of those is a judgement about WHO the
// directory lists, and that belongs to whoever curates it. A validator that
// fails on an editorial judgement has two possible futures: it blocks an
// honest addition, or its ceiling gets moved to fit the data. The second had
// already happened — MAX_CATEGORY_SHARE below was set "just clear of today's
// measurement" once the drift it was written to stop had occurred. A number
// that moves to fit the data is a report, so it is reported: `npm run doctor`
// prints these as warnings, with the measurement beside the line.
//
// What stays a hard gate in validate-people.mjs is what the page depends on:
// the newcomer lane floors and caps. A lane the chooser offers must have
// somebody behind it, whatever anyone thinks of the balance.
//
// Pure functions over the people array — no file reads, no process exit — so
// doctor and the schema test call them directly rather than running a script.

// WHY a reader follows someone. Split out of the old single `category`, which
// mixed why-you-follow, what-they-talk-about and what-kind-of-person into one
// field. Topics already carry the "what", while `purpose` and `personType`
// preserve the other two questions without expanding one overloaded taxonomy.
//
// These two vocabularies live here, not in validate-people.mjs, because the
// balance is measured over them: "only 3 of 4 purposes are used" needs the 4,
// and doctor must count against the same set the validator enforces. The
// validator imports them from this file.
export const PURPOSES = new Map([
  ['keep-up', 'Keep up with new things'],
  ['learn', 'Learn & understand'],
  ['build', 'Build & experiment'],
  ['applied-research', 'Research you can use'],
]);

// WHAT KIND of person. Six, deliberately: a seventh should replace one.
export const PERSON_TYPES = new Map([
  ['builder', 'Working engineers'],
  ['maintainer', 'Open-source maintainers'],
  ['educator', 'Teachers & full-time creators'],
  ['writer', 'Journalists & analysts'],
  ['founder', 'Founders & company leads'],
  ['researcher', 'Researchers & academics'],
]);

// A directory of people carries a bias risk the catalogue of tools does not:
// left alone it fills with whoever is already easy to find, which means one
// language, one country and one kind of job. These ceilings are judgements, not
// measurements.
//
// DEAD FOR ITS WHOLE LIFE UNTIL 2026-09-17: declared, documented at length as
// protection, and never read by anything. The drift it was written to catch had
// already happened and nothing said so — `educator` reached 36.8% of 1,010,
// past the 34% its author chose. The 0.38 below is therefore NOT the 34% that
// was intended; it is a ceiling the directory is already pressing against.
// Bringing educator down is a decision about who the directory lists, which is
// exactly why this is now a warning rather than a failure.
export const MAX_CATEGORY_SHARE = 0.38;
/**
 * And a specific ceiling on research.
 *
 * The first version of this landscape opened on "Research & frontier ideas"
 * with three professors, and the maintainer's response was that the page read
 * as "AI4SE people = mostly professors", which is not what it is for. The
 * general share ceiling above would not have caught that: research was only
 * 13% of the set. What made it dominate was ORDER, not share — but a research
 * group that grows past a fifth of the landscape would dominate on share too,
 * so this is the second half of that fix. The first half is CATEGORY_ORDER in
 * src/lib/peopleFilter.ts, which puts research last.
 */
export const MAX_RESEARCH_SHARE = 0.2;
export const MIN_NON_ENGLISH_SHARE = 0.1;
export const MIN_REGIONS_USED = 4;
// Not carried over: MIN_CATEGORIES_USED (6). It sat beside the ceilings in the
// validator and was never read by anything — the same dead-constant failure
// described above — and "every purpose and person type is used" below is the
// check it was standing in for.

function hostOf(url) {
  try {
    return new URL(url).host.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

const percent = (part, whole) => Math.round((part / whole) * 100);

/** The counts every balance line is computed from. Deterministic: maps keep
 * first-seen order, and the host ranking breaks ties by that order too. */
export function measurePeopleBalance(people) {
  const rows = (people ?? []).filter((p) => p && typeof p === 'object');
  const byPurpose = new Map();
  const byType = new Map();
  for (const p of rows) {
    byPurpose.set(p.purpose, (byPurpose.get(p.purpose) ?? 0) + 1);
    byType.set(p.personType, (byType.get(p.personType) ?? 0) + 1);
  }
  const nonEnglish = rows.filter((p) => (p.languages ?? ['en']).some((l) => l !== 'en')).length;
  const regions = new Set(rows.map((p) => p.region).filter(Boolean));
  // A directory whose every entry shares a host is a list of one platform's
  // users, not of people.
  const hosts = new Map();
  for (const p of rows) {
    for (const url of Object.values(p.links ?? {})) {
      const host = hostOf(url);
      if (host) hosts.set(host, (hosts.get(host) ?? 0) + 1);
    }
  }
  const topHosts = [...hosts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {total: rows.length, byPurpose, byType, nonEnglish, regions, topHosts};
}

/** The demoted ceilings, as warning lines. Empty when nothing is past a line.
 * Same wording the validator used when these were errors, so a maintainer who
 * met one before recognises it. */
export function peopleBalanceWarnings(people) {
  const {total, byPurpose, byType, nonEnglish, regions} = measurePeopleBalance(people);
  if (total === 0) return [];
  const warnings = [];
  if (byPurpose.size < PURPOSES.size) {
    warnings.push(
      `balance: only ${byPurpose.size} of ${PURPOSES.size} purposes are used — an empty one is a heading with nothing behind it`,
    );
  }
  if (byType.size < PERSON_TYPES.size) {
    warnings.push(`balance: only ${byType.size} of ${PERSON_TYPES.size} person types are used`);
  }
  // The maintainer's complaint in one number: researchers must not be the face
  // of this landscape. Measured on the person-type axis, because that is the
  // axis that actually answers "what kind of people are these".
  const researchers = byType.get('researcher') ?? 0;
  if (researchers / total > MAX_RESEARCH_SHARE) {
    warnings.push(
      `balance: ${researchers} of ${total} people are researchers (${percent(researchers, total)}%), over the ${Math.round(
        MAX_RESEARCH_SHARE * 100,
      )}% ceiling — this landscape is for people whose public output a working developer reads`,
    );
  }
  // One kind of person must not become what this directory IS.
  for (const [type, count] of byType) {
    if (count / total > MAX_CATEGORY_SHARE) {
      warnings.push(
        `balance: ${count} of ${total} people are '${type}' (${percent(count, total)}%), over the ${Math.round(
          MAX_CATEGORY_SHARE * 100,
        )}% ceiling — no single kind of person should be what this directory is`,
      );
    }
  }
  if (nonEnglish / total < MIN_NON_ENGLISH_SHARE) {
    warnings.push(
      `balance: ${nonEnglish} of ${total} people publish in a language other than English (${percent(
        nonEnglish,
        total,
      )}%), below the ${Math.round(MIN_NON_ENGLISH_SHARE * 100)}% floor — this site exists for people who are not all reading in English`,
    );
  }
  if (regions.size < MIN_REGIONS_USED) {
    warnings.push(
      `balance: people are drawn from ${regions.size} region(s), below the floor of ${MIN_REGIONS_USED}`,
    );
  }
  return warnings;
}

/** The measurement itself, as the summary lines validate-people prints on a
 * passing run. Information, never a verdict. */
export function peopleBalanceNotes(people) {
  const {total, byPurpose, byType, nonEnglish, regions, topHosts} = measurePeopleBalance(people);
  if (total === 0) return [];
  return [
    `purposes ${[...byPurpose].map(([k, v]) => `${k} ${v}`).join(', ')}`,
    `person types ${[...byType].map(([k, v]) => `${k} ${v}`).join(', ')}`,
    `${total} people`,
    `${nonEnglish} publish in a language other than English; ${regions.size} regions represented`,
    `most common platforms: ${topHosts.map(([h, c]) => `${h} ${c}`).join(', ')}`,
  ];
}
