// WHAT AN ACTIVITY ASKS OF YOU — read from the activity's own page.
//
// /explore names hands-on activities: "Do this first" on every area guide,
// and the landing's "I have an hour" and "Never coded" doors. A reader who
// has an hour, a phone and no card needs three facts before choosing one —
// how long it takes, what device it needs, and whether it asks for an account
// or money — and those facts must be the page's own words, never retyped
// here and never guessed. Every hub tutorial (and the paths and share pages
// written the same way) states them in one opening line of bold labels:
//
//   **Result:** … · **Time:** about 30 minutes · **Device:** any phone or
//   computer with a browser · **Cost:** no payment required · **Account:** …
//
// activityFacts reads that line from the page's markdown source at build, so
// when a tutorial's time changes the /explore pages say the new time with no
// edit, and a page that stops stating its time fails the build of the view
// that names it (the view's section check calls this and refuses null).
//
// SHORTENED, NEVER REWORDED. The line's values are written for the page they
// open, and some run on ("25–60 minutes, mostly download time"; "none — the
// 'model' is fake and needs no API key"). A card has room for the head of
// each, so each field keeps its text up to the first point where the page
// itself starts explaining: a time at its first comma, bracket or dash; a
// device, a cost and an account at a dash or bracket (an account keeps its
// "; a no-account route is at the end" clause, which is the part a reader
// who cannot sign up needs). Then markdown is reduced to text and the first
// letter capitalized. Nothing is added, and the words that remain are the
// page's, in its order.
//
// PURE: source text in, facts out; no disk, clock or locale.

'use strict';

const {reduceInline} = require('./explore-model.js');

/** The labels a fact line may hold, as the page writes them, and the key a
 * module ships each under. Others (Result, Prerequisites, Network, No agent?)
 * are read past. */
const FACT_LABELS = {Time: 'time', Device: 'device', Cost: 'cost', Account: 'account'};

/** Where each field's head ends: the first of these, if any. */
const HEAD_ENDS = {
  time: /,\s|\s\(|\s[—–]\s|;\s/,
  device: /\s\(|\s[—–]\s/,
  cost: /\s\(|\s[—–]\s|;\s/,
  account: /\s\(|\s[—–]\s/,
};

/** The longest head a card prints, at a word, with an ellipsis when cut: long
 * enough for "Most chat tools need a free account and an email address; rules
 * vary by country, and a worked no-account fallback is at the end of this
 * page" (139), the account line a reader who cannot sign up needs whole. */
const FACT_MAX = 150;

function stripFrontMatter(source) {
  return String(source ?? '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/** A front-matter field's value, unquoted, or null. */
function frontMatterField(source, field) {
  const match = String(source ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const line = match[1].split(/\r?\n/).find((entry) => entry.startsWith(`${field}:`));
  if (!line) return null;
  return line.slice(field.length + 1).trim().replace(/^(["'])(.*)\1$/, '$2').trim() || null;
}

/** `text` at most `max` characters, cut at a word, with an ellipsis. */
function clipAtWord(text, max = FACT_MAX) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.—–-]+$/, '')}…`;
}

/** The head of one field's value (HEAD_ENDS, and never past its first
 * sentence), as plain text without a closing full stop, first letter up. A
 * value written as a list item ("- **Cost:** $0. … - **Device:** …", the
 * paths' format) loses the next item's marker. */
function factHead(key, raw) {
  let text = reduceInline(raw)
    .replace(/\s*[·-]\s*$/, '')
    .trim();
  const sentence = text.search(/\.\s+(?=[A-Z])/);
  if (sentence > 0) text = text.slice(0, sentence);
  const end = text.search(HEAD_ENDS[key]);
  if (end > 0) text = text.slice(0, end);
  text = clipAtWord(text.replace(/[\s,;:.]+$/, ''));
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

/**
 * The facts a page states about itself as an activity, or null when it states
 * no time: {time, device, cost, account, status}. Each of device, cost and
 * account is null when the page does not state it; `status` is the page's
 * tutorial_status ('established' or 'experimental') when it has one.
 *
 * The line is the first paragraph of the body that holds a bold **Time:**
 * label; its fields are every **Label:** in it, each running to the next.
 */
function activityFacts(source) {
  const paragraphs = stripFrontMatter(source).split(/\r?\n\s*\r?\n/);
  const line = paragraphs.find((paragraph) => /\*\*Time:\*\*/.test(paragraph));
  if (!line) return null;
  const text = line.replace(/\s+/g, ' ').trim();
  const labels = [...text.matchAll(/\*\*([A-Z][A-Za-z ?]*):\*\*\s*/g)];
  const facts = {time: null, device: null, cost: null, account: null};
  labels.forEach((label, index) => {
    const key = FACT_LABELS[label[1]];
    if (!key || facts[key] !== null) return;
    const end = index + 1 < labels.length ? labels[index + 1].index : text.length;
    const head = factHead(key, text.slice(label.index + label[0].length, end));
    if (head) facts[key] = head;
  });
  if (!facts.time) return null;
  const status = frontMatterField(source, 'tutorial_status');
  return {...facts, status: status === 'established' || status === 'experimental' ? status : null};
}

/**
 * Whether an activity's own device line names a computer and no phone route:
 * "Computer", "Computer with Node.js installed", "A computer with a keyboard".
 * "Computer is comfortable; a phone works via an online editor" is not one,
 * nor is "Phone or computer". Conservative on purpose: the flag tells a
 * phone reader a task is not for them, so a line that mentions a phone at
 * all is left unflagged.
 * @param {string | null | undefined} device
 */
function needsComputer(device) {
  const text = String(device ?? '');
  return /^(?:a |your )?computer\b/i.test(text) && !/phone/i.test(text);
}

module.exports = {FACT_LABELS, HEAD_ENDS, FACT_MAX, activityFacts, factHead, frontMatterField, clipAtWord, needsComputer};
