// Who can apply to an opportunity — the one vocabulary, for every reader of it.
//
// The eligibility gate decides whether a row is any use to a reader, and until
// 2026-09-24 nothing let a reader filter by it: Model APIs and Cloud & compute
// are sorted by what you get, Student programmes by who you are, and the
// Opportunity Navigator asked need, status, account and region, never "who are
// you?" (opp-access audit). So a row may record who can apply, as a closed,
// multi-valued list: inside a map-only row's `access` block (`audience`), and
// as `access_audience` in a hub opportunity page's front matter. Both
// validators and the Navigator read THIS list.
//
// THE TEST for each value is the row's own eligibility evidence — the official
// page the access block already cites: who does the provider say may apply?
// Record every group it names; record `anyone` only when the page states no
// status gate at all (a region, an age of majority or a free account is not a
// status gate — those live in `region`, the page and `account`). `anyone`
// stands alone. An EMPTY value means "not recorded", never "anyone", which is
// the mistake the removed access_card facet taught (commit 7ab27e95).
//
// Deliberately about a dozen values: a gate a reader can check about
// themselves, not a demographic survey. Programmes FOR a group that anyone may
// still join (a women-led community that welcomes all) are `anyone`.

/** In the order the Navigator asks: the reader with no affiliation first. */
const AUDIENCE_VALUES = [
  'anyone',
  'students',
  'young-people',
  'recent-graduates',
  'educators',
  'researchers',
  'startups',
  'organisations',
  'nonprofits',
  'oss-maintainers',
  'women-and-gender-minorities',
  'public-servants',
];

/**
 * What each value admits, for a maintainer choosing it; the Navigator's own
 * option text is the reader's side of the same sentence.
 */
const AUDIENCE_DEFINITIONS = {
  anyone: 'no status gate: an individual can apply as they are (region, age of majority and a free account are recorded elsewhere)',
  students: 'currently enrolled at a college or university, usually with proof of enrolment',
  'young-people': 'an age limit (under 18, 25, 30…) or current school enrolment below university',
  'recent-graduates': 'within a stated number of years of graduating, or early-career programmes that say so',
  educators: 'teachers, lecturers and others who teach a class',
  researchers: 'an academic or research affiliation: a PI, faculty, a research student or a lab',
  startups: 'an early-stage company, sometimes with investor or partner backing',
  organisations: 'a registered company or institution applies as an entity (not a startup programme)',
  nonprofits: 'a registered nonprofit, charity or civil-society organisation',
  'oss-maintainers': 'a maintainer applying for an open-source project',
  'women-and-gender-minorities': 'women, and trans and non-binary people, as the programme defines its eligibility',
  'public-servants': 'employees of a government or public body',
};

/** The Navigator's "Who are you?" options, in the reader's words. */
const AUDIENCE_READER_LABELS = {
  anyone: 'None of these: no school, employer or other status',
  students: 'A student at a college or university',
  'young-people': 'A young person or school pupil',
  'recent-graduates': 'A recent graduate, early in my career',
  educators: 'A teacher or educator',
  researchers: 'A researcher or academic',
  startups: 'Building a startup',
  organisations: 'Applying for a company or institution',
  nonprofits: 'Working for a nonprofit',
  'oss-maintainers': 'Maintaining an open-source project',
  'women-and-gender-minorities': 'A woman or gender minority',
  'public-servants': 'A public servant',
};

/**
 * The same groups in a few words, for a list where they follow "Who can
 * apply:" — the words the Opportunity Navigator's results print beside it
 * (AUDIENCE_SHORT_LABELS there, which wraps them for translation).
 */
const AUDIENCE_SHORT_WORDS = {
  anyone: 'anyone, no status needed',
  students: 'students',
  'young-people': 'young people',
  'recent-graduates': 'recent graduates',
  educators: 'educators',
  researchers: 'researchers',
  startups: 'startups',
  organisations: 'organisations',
  nonprofits: 'nonprofits',
  'oss-maintainers': 'open-source maintainers',
  'women-and-gender-minorities': 'women and gender minorities',
  'public-servants': 'public servants',
};

/**
 * What is wrong with one recorded audience list, as messages; [] when nothing
 * is. Shared so the shelf-row and front-matter validators say the same thing.
 */
function audienceProblems(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return ['must be a non-empty list of who can apply — omit it when the evidence does not say'];
  }
  const problems = [];
  const seen = new Set();
  for (const value of list) {
    if (typeof value !== 'string' || !AUDIENCE_VALUES.includes(value)) {
      problems.push(`names '${value}', which is not one of ${AUDIENCE_VALUES.join(', ')}`);
    }
    if (seen.has(value)) problems.push(`repeats '${value}'`);
    seen.add(value);
  }
  if (seen.has('anyone') && list.length > 1) {
    problems.push("combines 'anyone' with another group — 'anyone' means no status gate, so it stands alone");
  }
  return problems;
}

module.exports = {
  AUDIENCE_VALUES,
  AUDIENCE_DEFINITIONS,
  AUDIENCE_READER_LABELS,
  AUDIENCE_SHORT_WORDS,
  audienceProblems,
};
