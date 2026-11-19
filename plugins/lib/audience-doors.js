// The Opportunities groups in the doors' order, with their words: the one
// list the Navigator's doors, its profile bar and Closing soon's group select
// read (review 2, 2026-11-12: Closing soon kept a hand-copied list in other
// words — "Educators", "Organisations", "Young people"). Kept apart from
// opportunity-audiences.js so a page can name the groups without loading
// the picks and the start rules.

/**
 * Every value of plugins/lib/audience.js, in the doors' order. `primary`
 * doors are drawn large on the landing; the others are one line under them.
 * `title` is the audience page's h1; `door` the landing's words.
 */
const AUDIENCES = [
  {key: 'students', door: 'Students', title: 'For students', primary: true},
  {key: 'educators', door: 'Teachers and educators', title: 'For teachers and educators', primary: true},
  {key: 'researchers', door: 'Researchers', title: 'For researchers', primary: true},
  {key: 'oss-maintainers', door: 'Open-source maintainers', title: 'For open-source maintainers', primary: true},
  {key: 'startups', door: 'Startups', title: 'For startups', primary: true},
  {key: 'nonprofits', door: 'Nonprofits', title: 'For nonprofits', primary: true},
  {key: 'anyone', door: 'None of these', title: 'Open to anyone', primary: true},
  {key: 'young-people', door: 'School pupils and young people', title: 'For school pupils and young people', primary: false},
  {key: 'recent-graduates', door: 'Recent graduates', title: 'For recent graduates', primary: false},
  {key: 'women-and-gender-minorities', door: 'Women and gender minorities', title: 'For women and gender minorities', primary: false},
  {key: 'organisations', door: 'Companies and institutions', title: 'For companies and institutions', primary: false},
  {key: 'public-servants', door: 'Public servants', title: 'For public servants', primary: false},
];

module.exports = {AUDIENCES};
