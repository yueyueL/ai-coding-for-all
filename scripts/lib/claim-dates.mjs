// The rule `npm run validate:claim-dates` gates on, as functions: a page's
// front-matter `last_checked` may not be newer than the newest dated
// verification claim written in its prose. scripts/validate-claim-dates.mjs
// explains the rule and its scope; the change-request planner
// (scripts/lib/change-requests/row-rules.mjs) asks the same question of the
// pages a request edits, so `plan` refuses what `apply` would roll back.

// "at our 2026-07-25 check" and "at our 2026-07-25 re-check".
const AT_OUR_CHECK = /at our (20\d{2}-\d{2}-\d{2}) (?:re-)?check/gi;
// A short parenthetical: "(checked 2026-07-25)", "(all checked 2026-07-25)",
// "(as of 2026-07-25)", "(verified 2026-07-25)", "(2026-07-25)".
const PARENTHETICAL = /\(([^()]{0,120})\)/g;
const DATE = /20\d{2}-\d{2}-\d{2}/g;

export function splitFrontmatter(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }
  return {frontmatter: match[1], body: text.slice(match[0].length)};
}

export function stripCode(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^(?: {4}|\t).*$/gm, ' ')
    .replace(/`[^`\n]*`/g, ' ');
}

// Every date this returns is a claim about when THIS SITE looked at a source.
export function verificationDates(text) {
  const found = new Map();
  for (const match of text.matchAll(AT_OUR_CHECK)) {
    found.set(match[1], `"at our ${match[1]} check"`);
  }
  for (const match of text.matchAll(PARENTHETICAL)) {
    const inner = match[1];
    // A date inside a link target is a citation, not a check we performed.
    if (/https?:\/\//.test(inner)) {
      continue;
    }
    for (const date of inner.matchAll(DATE)) {
      found.set(
        date[0],
        `"(${inner.replace(/\s+/g, ' ').trim().slice(0, 60)})"`,
      );
    }
  }
  return found;
}

/**
 * One page's dates: null when it has no front matter or no `last_checked`;
 * otherwise {stamp, dates, newest, claim, stale}. `stale` is the failure:
 * the newest dated claim in the prose is older than the stamp.
 */
export function claimDates(source) {
  const parts = splitFrontmatter(source);
  if (!parts) {
    return null;
  }
  const stampMatch = parts.frontmatter.match(
    /^last_checked:\s*["']?(20\d{2}-\d{2}-\d{2})["']?\s*$/m,
  );
  if (!stampMatch) {
    return null;
  }
  const stamp = stampMatch[1];
  // The `access:` front-matter field renders as visible prose on the page and
  // routinely carries "at our DATE check", so it counts as body text here.
  const accessMatch = parts.frontmatter.match(/^access:\s*(.*)$/m);
  const text = `${stripCode(parts.body)}\n${accessMatch ? accessMatch[1] : ''}`;
  const dates = verificationDates(text);
  const newest = dates.size > 0 ? [...dates.keys()].sort().pop() : null;
  return {
    stamp,
    dates,
    newest,
    claim: newest ? dates.get(newest) : null,
    stale: newest !== null && newest < stamp,
  };
}

/** The validator's sentence for a stale page, or null. */
export function claimDateProblem(relative, source) {
  const page = claimDates(source);
  if (!page?.stale) {
    return null;
  }
  return `${relative}: front matter says last_checked: ${page.stamp}, but the newest dated verification claim on the page is ${page.newest} — ${page.claim}. Either re-verify and re-date the claims, or move last_checked back to ${page.newest}.`;
}
