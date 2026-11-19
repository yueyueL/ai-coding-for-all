// A recorded day, read and printed the same way everywhere — the part of the
// date rules a card face needs, and nothing that counts days.
//
// WHY A FILE OF ITS OWN (measured 2026-10-17). The map tiles, the shelf cards,
// /landscape and every entry page's header print a closing date, and the code
// that prints it is bundled into dozens of route chunks: ShelfLandscape alone
// is inlined into each docs page that mounts a shelf, and ResourceMeta rides
// in DocItem, which every docs page loads. When they imported window-dates.js
// — CommonJS, so webpack ships the whole file wherever one function of it is
// named — 60 chunks grew by ~1.4 KiB gzip each for day arithmetic, week
// groups and counts that only /closing-soon, /new, the Opportunity Navigator
// and the homepage strip use, and /docs/learn/university-ai-coding-courses
// crossed validate-build's 250 KiB route-chunk ceiling by 90 bytes. A reader
// on prepaid data pays for every one of those bytes. So this file holds only
// what a face prints; window-dates.js re-exports it and adds the rest.
//
// The rules both files keep are written out in window-dates.js: nothing reads
// a clock (today is always an argument), nothing uses Intl or toLocale* (the
// server and the browser must print the same words, or React reports
// hydration error #418), and the day is UTC.
//
// CommonJS, like row-state.js, so the build plugins require it and TypeScript
// under src/ imports it as '@site/plugins/lib/day-words' (allowJs).

const ISO_DAY = /^\s*(\d{4})-(\d{2})-(\d{2})(?![\d])/;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The lifecycles whose date IS the window: a deadline closes on it, a
 * closing service shuts on it. A cohort's date may be its start, so a passed
 * cohort date is "passed", never "closed" (datePassed's rule). */
const CLOSES_ON_DATE = new Set(['deadline', 'closing']);

/**
 * The YYYY-MM-DD a value begins with, or null. A hub page's access_deadline is
 * prose that starts with its date ("2026-11-03 at 12:00 CET — the Restack and
 * CodeSupply funds"), and a map row's lifecycleDate is the date alone; both
 * read here. An impossible day ("2026-02-30") is null, not a rolled-over date.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
function isoDay(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DAY.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const back = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (back.getUTCMonth() !== Number(m) - 1 || back.getUTCDate() !== Number(d)) return null;
  return `${y}-${m}-${d}`;
}

/** Year, month (0-11), day and weekday (0 is Sunday) of a YYYY-MM-DD, in UTC. */
function dayParts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return {year: y, month: m - 1, day: d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay()};
}

/**
 * A day in words, day before month so no reader has to guess which number is
 * which (10/20 and 20/10 are both somebody's normal): "20 Oct 2026",
 * "Tue 20 Oct" (`weekday`, no `year`), "Tuesday 20 October 2026" (`long`).
 *
 * @param {string} iso
 * @param {{year?: boolean, weekday?: boolean, long?: boolean}} [options]
 */
function formatDay(iso, {year = true, weekday = false, long = false} = {}) {
  const p = dayParts(iso);
  const words = [
    weekday ? (long ? WEEKDAYS_LONG : WEEKDAYS_SHORT)[p.weekday] : null,
    String(p.day),
    (long ? MONTHS_LONG : MONTHS_SHORT)[p.month],
    year ? String(p.year) : null,
  ];
  return words.filter(Boolean).join(' ');
}

/**
 * Whether a date needs its year printed for this reader: always when today is
 * not known (the server, a reader without JavaScript — "20 Oct" could be any
 * year to someone reading in 2027), and otherwise only outside the reader's
 * own year.
 */
function needsYear(iso, today) {
  return today === null || today === undefined || iso.slice(0, 4) !== today.slice(0, 4);
}

/**
 * The words on a tile's status chip for a dated window: "Closes 20 Oct 2026"
 * before the reader's clock is known, "Closes 20 Oct" in the reader's own
 * year. Null for anything else, so the caller keeps its own wording (a cohort
 * date may be a start, so "Cohort intake" stays as it was). Not the passed
 * case: the caller marks that as it always has ("Date passed").
 *
 * @param {{lifecycle?: string | null, lifecycleDate?: string | null}} item
 * @param {string | null} [today]
 */
function closesChipText(item, today = null) {
  if (!item.lifecycle || !CLOSES_ON_DATE.has(item.lifecycle)) return null;
  const date = isoDay(item.lifecycleDate);
  if (!date) return null;
  return `Closes ${formatDay(date, {year: needsYear(date, today)})}`;
}

/**
 * A recorded date for a card's lifecycle line: the day in words, then the
 * record's own words after it, punctuation kept — "2026-11-03 at 12:00 CET
 * (noon)" → "3 Nov 2026 at 12:00 CET (noon)", "2026-10-01; no time zone is
 * published" → "1 Oct 2026; no time zone is published". A record that does
 * not start with a date is returned as written.
 */
function recordedDateText(value) {
  const date = isoDay(value);
  if (!date) return typeof value === 'string' ? value : '';
  return `${formatDay(date)}${String(value).trim().slice(10)}`;
}

/**
 * A recorded deadline as words: the date, then whatever the record says after
 * it. "2026-11-03 at 12:00 CET (noon) — the Restack and CodeSupply funds" →
 * {date: '2026-11-03', day: '3 Nov 2026', rest: 'at 12:00 CET (noon) — the
 * Restack and CodeSupply funds'}. A record that does not start with a date
 * ("No window is open…") has no date and keeps its words in `rest`.
 */
function splitRecordedDate(value) {
  const date = isoDay(value);
  if (!date) return {date: null, day: null, rest: typeof value === 'string' ? value.trim() : ''};
  const rest = String(value)
    .trim()
    .slice(10)
    .replace(/^\s*[;,:—–-]\s*/, '')
    .trim();
  return {date, day: formatDay(date), rest};
}

// ------------------------------------------------- days inside our own prose

// A month as the People records write it: "September", "Sep", "Sep.", "Sept".
const MONTH_WORD =
  'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
// Three shapes, each with what stands before it kept in group 1 (no
// lookbehind: Safari before 16.4 refuses the whole file at load):
//   2026-06-30            (not inside an address or a timestamp: "/blog/2026-07-12/", "2026-09-02T10:00")
//   October 11, 2025      ("Oct 11 2025", "Sep. 02 2026", "July 4th, 2025")
//   14 July 2025          ("01 Aug 2026", "28 July, 2026"; "1 Sep 2025" is already the house form)
const DAY_IN_PROSE = new RegExp(
  `(^|[^\\w/.-])(?:(\\d{4})-(\\d{2})-(\\d{2})(?![\\w/-]|:\\d)` +
    `|(${MONTH_WORD})\\.? (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})(?![\\w-])` +
    `|(\\d{1,2}) (${MONTH_WORD})\\.?,? (\\d{4})(?![\\w-]))`,
  'g',
);
// An opening mark and its closing one. Straight quotes close themselves.
const QUOTE_PAIRS = {'"': '"', "'": "'", '“': '”', '‘': '’', '«': '»', '「': '」', '『': '』', '《': '》', '【': '】'};
const OPENS_AFTER = /[\s([{—–\-:/="'“‘«「『《【]/;
const CLOSES_BEFORE = /[\s.,;:!?)\]}—–\-…"'”’»>/]/;
const WIDE_CLOSERS = new Set(['」', '』', '》', '】']);
// French typography spaces its guillemets from the words they quote
// ("« publié le 1 Sept. 2025 »", with a space, a no-break space or a narrow
// one): « may open before a space, and its » close after one.
const SPACED_OPENERS = new Set(['«']);

/** The [start, end) spans of `text` inside quotation marks. A mark opens
 * only where a quotation can start (after a space, a bracket, a dash or
 * another mark, before a letter) and closes only where one can end, so the
 * apostrophes in "Willison's" or "editors' picks" are never taken for
 * quotes; French guillemets may stand a space apart from their words. A
 * mark that never closes quotes nothing. */
function quotedSpans(text) {
  const spans = [];
  for (let i = 0; i < text.length; i += 1) {
    const closer = QUOTE_PAIRS[text[i]];
    const spaced = SPACED_OPENERS.has(text[i]);
    if (!closer || (i > 0 && !OPENS_AFTER.test(text[i - 1])) || !text[i + 1] || (!spaced && /\s/.test(text[i + 1]))) {
      continue;
    }
    for (let j = i + 1; j < text.length; j += 1) {
      if (text[j] !== closer) continue;
      const after = text[j + 1];
      if (
        WIDE_CLOSERS.has(closer) ||
        ((spaced || !/\s/.test(text[j - 1])) && (after === undefined || CLOSES_BEFORE.test(after)))
      ) {
        spans.push([i, j + 1]);
        i = j;
        break;
      }
    }
  }
  return spans;
}

const MONTH_OF = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Our own sentence with every whole date in it written the house way,
 * "1 Sep 2025": "Post dated 2026-07-12", "Dated October 11, 2025" and
 * "dated 14 July 2025" become "Post dated 12 Jul 2026", "Dated 11 Oct 2025"
 * and "dated 14 Jul 2025". Only at display time — the record keeps what its
 * editor wrote — and never inside quotation marks: a title or a sentence
 * quoted from a source stays exactly as quoted ("'Updates for May 3, 2026'").
 * A month without a day, a timestamp, a date inside an address and a
 * day that does not exist ("Sep 31, 2026") are left as written.
 *
 * @param {string} text
 * @returns {string}
 */
function datesInProse(text) {
  if (typeof text !== 'string' || !/\d{4}/.test(text)) return typeof text === 'string' ? text : '';
  let spans = null;
  return text.replace(DAY_IN_PROSE, (match, before, y1, m1, d1, mon2, d2, y2, d3, mon3, y3, offset) => {
    const [y, m, d] = y1
      ? [y1, m1, d1]
      : mon2
        ? [y2, pad2(MONTH_OF[mon2.slice(0, 3).toLowerCase()]), pad2(d2)]
        : [y3, pad2(MONTH_OF[mon3.slice(0, 3).toLowerCase()]), pad2(d3)];
    const iso = isoDay(`${y}-${m}-${d}`);
    if (!iso) return match;
    spans ??= quotedSpans(text);
    const at = offset + before.length;
    if (spans.some(([start, end]) => at > start && at < end)) return match;
    return `${before}${formatDay(iso)}`;
  });
}

module.exports = {
  CLOSES_ON_DATE,
  MONTHS_LONG,
  MONTHS_SHORT,
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
  closesChipText,
  datesInProse,
  dayParts,
  formatDay,
  isoDay,
  needsYear,
  recordedDateText,
  splitRecordedDate,
};
