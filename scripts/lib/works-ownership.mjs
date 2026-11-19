// Whether one of a person's URLs shows that they make a catalogue row: the
// checkable half of `works` in data/people.json.
//
// WHY THIS IS ITS OWN MODULE. The first version (2026-09-18) lived inside
// scripts/validate-people.mjs as two private functions, and a review of it the
// same day found that it accepted what its own error message promised to
// refuse. Its rules were "the same owner on github.com" and "the same
// registrable domain", and both are true of an employee:
//
//   - a commit list inside an org repository
//     (github.com/microsoft/agent-framework/commits?author=victordibia) made
//     its author the owner of every Microsoft repository, Playwright included;
//     one pull request to github.com/NVIDIA-NeMo/NeMo did the same for NeMo
//     Guardrails, a sibling repository;
//   - an author page on a vendor's blog (blog.jetbrains.com/author/…,
//     blog.cloudflare.com/author/…) made its author the owner of every product
//     on the vendor's domain, and a profile on a community site
//     (viblo.asia/u/…) made its owner the owner of the whole site.
//
// Measured against the real directory, 205 people could claim at least one
// row, and the one employer negative control passed only because nvidia.com
// happened to be on a list. So the rules below read what KIND of page the
// person's URL is, not only whose namespace it sits in. The same measurement
// under them gave 149 (2026-09-18); the claims they dropped were author,
// creator, speaker and team pages and commits to sibling repositories. They
// are exported so scripts/test-works-ownership.mjs can pin each one on those
// real cases without running the validator.
//
// The rules, all asymmetric: the row's URL (homepage, links.repository, or a
// hub page's `source:`) on one side, the person's link or evidence URL on the
// other.
//
//   same-page        the same account or page (accountIdentity, as everywhere
//                    else in this repo).
//   account-page     the person's URL IS an account page — github.com/<owner>,
//                    github.com/orgs/<owner>, huggingface.co/<owner>,
//                    x.com/<handle>, youtube.com/@<handle> (or one of the
//                    channel's tabs), medium.com/@<name> — and the row sits
//                    under that owner. The account page, and nothing deeper,
//                    because on a code host a deeper page can be somebody
//                    else's repository that the person merely contributed to.
//   same-repository  on a code host, a page inside one repository (a commit
//                    list, a pull request, a contributors page) shows work on
//                    THAT repository, so it matches a row whose repository is
//                    the same owner/repo — never a sibling. Not every page
//                    inside a repository is work on it: an issue, a
//                    discussion, the stargazers, watchers, forks or network
//                    of a repository are open to anyone with an account, so
//                    they show that the person was there, not that they made
//                    it (repoOf).
//   same-subdomain   on a platform that gives each owner a subdomain
//                    (cameronrwolfe.substack.com, goyoki.hatenablog.com), any
//                    page on the same subdomain. That holds where one
//                    subdomain is one writer (a blog platform: substack, the
//                    Hatena family) or one project (a deploy host:
//                    <site>.netlify.app, <project>.readthedocs.io).
//   same-project     where a subdomain is instead an ACCOUNT holding many
//                    projects, a path segment each — the Pages and docs hosts
//                    in PROJECT_IN_PATH (github.io, gitlab.io, gitbook.io,
//                    notion.site) — a page below the root is one project's
//                    page, and matches a row only under the same
//                    <subdomain>/<first segment>. Only the bare subdomain root
//                    owns the whole subdomain (as same-subdomain), the way
//                    github.com/<owner> owns every repository under it. Split
//                    out on 2026-09-18, when a review found
//                    microsoft.github.io/AI-For-Beginners/ owning
//                    microsoft.github.io/language-server-protocol/ and
//                    microsoft.github.io/code-with-engineering-playbook/ —
//                    the sibling-repository mistake again, one host over.
//                    Nothing in the URL tells a user's subdomain from an
//                    org's, so karpathy.github.io/neuralnets/ owns no more of
//                    karpathy.github.io than the Microsoft project does of
//                    microsoft.github.io; the root karpathy.github.io/ does.
//                    Measured on the real directory the same day, this rule
//                    and the issue rule above left 149 people and 183
//                    claimable (person, row) pairs; the one pair that moved
//                    was this mistake — atcold.github.io/NYU-DLFL25U, a 2025
//                    course, claiming the 2021 one at
//                    atcold.github.io/NYU-DLSP21 — which now passes only
//                    through github.com/Atcold.
//   own-site         the person's URL is the ROOT of an ordinary site (not a
//                    platform, not shared, not a university or government):
//                    that is their own site. It owns every page on the same
//                    host, and the site's apex when the row is exactly that
//                    apex (blog.pragmaticengineer.com owns
//                    pragmaticengineer.com; zh.d2l.ai owns d2l.ai). An author,
//                    profile, creator or speaker page is by construction a sign
//                    of a site with many authors, so it owns nothing but itself.
//                    And a root never owns a SIBLING subdomain: a domain lends
//                    subdomains to other projects — timm.fast.ai is Ross
//                    Wightman's library, hosted on fast.ai — so www.fast.ai
//                    does not make Jeremy Howard its author.
//
// It cannot prove authorship; nothing mechanical can. What it does is make an
// unsupported edge fail, and the fix it asks for is evidence, not a waiver.
// Passing it is necessary, not sufficient: martinfowler.com carries Birgitta
// Böckeler's articles, and its root still passes own-site for Martin Fowler,
// so whoever writes a `works` edge still has to read the byline.
// It is a heuristic without a public-suffix list, and it errs towards refusing:
// a genuine author whose only evidence is an author page gets asked for a
// better page, which is cheap; a wrong byline that gets through is printed on
// the row's card.
//
// Pure functions: no file reads.
import {createRequire} from 'node:module';

// "The same page" is decided once, in plugins/lib/url-identity.js; this module
// only adds what a page's SHAPE says about who owns it.
const require = createRequire(import.meta.url);
const {accountIdentity} = require('../../plugins/lib/url-identity.js');

// Code hosts: the owner is the first path segment and a repository is the
// second, so a page below the owner can be work on somebody else's project.
export const CODE_HOSTS = new Set(['github.com', 'gitlab.com', 'codeberg.org', 'huggingface.co']);
// Hosts that put the owner in the path. x.com has no repositories, so only
// the account-page rule applies there.
export const OWNER_IN_PATH = new Set([...CODE_HOSTS, 'x.com']);
// First path segments on those hosts that are site sections, not owners —
// huggingface.co/learn/nlp-course and huggingface.co/learn/agents-course are
// two courses, not one person's.
const NOT_AN_OWNER = new Set([
  'about', 'blog', 'collections', 'docs', 'enterprise', 'events', 'explore', 'features',
  'hashtag', 'help', 'home', 'i', 'intent', 'learn', 'login', 'marketplace', 'models',
  'papers', 'pricing', 'search', 'settings', 'share', 'tasks', 'topics', 'trending',
]);
// Sections whose SECOND segment is the owner (github.com/orgs/<owner>,
// huggingface.co/spaces/<owner>/<name>).
const OWNER_SECOND = new Set(['orgs', 'sponsors', 'spaces', 'datasets', 'users', 'groups']);
// Of those, the ones whose page IS the account (github.com/orgs/<owner>,
// gitlab.com/groups/<owner>). A sponsors page or a list of spaces is about the
// account; it is not the account.
const ACCOUNT_SECTIONS = new Set(['orgs', 'users', 'groups']);
// huggingface.co/spaces/<owner>/<name> is one repository; so is a dataset.
const HF_REPO_SECTIONS = new Set(['spaces', 'datasets']);
// youtube.com/@handle, /channel/<id>, /c/<name>, /user/<name>. A channel's
// tabs are the channel's own page; a video lives at /watch, outside the
// channel, so nothing under a channel is somebody else's work.
const YOUTUBE_KINDS = new Set(['channel', 'c', 'user']);
const YOUTUBE_TABS = new Set([
  'about', 'community', 'featured', 'playlists', 'podcasts', 'posts', 'releases', 'shorts',
  'streams', 'videos',
]);
// Registrable domains whose SUBDOMAINS belong to different owners. The Hatena
// family added 2026-09-18: five people in data/people.json each publish on
// their own hatenablog.com subdomain, and hatenadiary.jp and hatenablog.jp are
// the same service under other names.
export const OWNER_IN_SUBDOMAIN = new Set([
  'beehiiv.com', 'bearblog.dev', 'blogspot.com', 'ghost.io', 'github.io', 'gitbook.io',
  'gitlab.io', 'hashnode.dev', 'hateblo.jp', 'hatenablog.com', 'hatenablog.jp',
  'hatenadiary.com', 'hatenadiary.jp', 'hatenadiary.org', 'hf.space', 'medium.com',
  'netlify.app', 'notion.site', 'pages.dev', 'readthedocs.io', 'substack.com', 'tumblr.com',
  'vercel.app', 'wordpress.com',
]);
// Of those, the ones where the subdomain is an ACCOUNT holding many projects,
// one per first path segment: <owner>.github.io/<repo> and <owner>.gitlab.io/
// <project> are each repository's Pages site, <org>.gitbook.io/<space> one
// docs space, <workspace>.notion.site/<page> one page tree. Read like a blog,
// one project page there owns all the others (the same-project rule above).
// The rest of the list stays per subdomain on purpose: a blog platform's
// subdomain is one writer (substack, the Hatena family, medium, wordpress),
// and a deploy host's is one project (netlify.app, vercel.app, pages.dev,
// readthedocs.io, whose first segment is a language; hf.space, one Space).
export const PROJECT_IN_PATH = new Set(['github.io', 'gitbook.io', 'gitlab.io', 'notion.site']);
// Registrable domains where many unrelated people publish and no owner shape
// above can be read, so only the exact page counts. Social and video
// platforms, course and book platforms, preprint servers — and the largest
// multi-product vendors, because even the ROOT of an employer's developer
// site (listed as somebody's evidence) must not make every product on it
// theirs. Added 2026-09-18 from the platforms data/people.json already uses:
// note.com (9 people), buttondown.com (5, and its older buttondown.email),
// velog.io, t.me, sessionize.com and github.blog (3 each).
export const SHARED_DOMAINS = new Set([
  'amazon.com', 'apple.com', 'arxiv.org', 'bilibili.com', 'bsky.app', 'buttondown.com',
  'buttondown.email', 'codecademy.com', 'coursera.org', 'datacamp.com', 'deeplearning.ai',
  'dev.to', 'discord.com', 'discord.gg', 'doi.org', 'educative.io', 'edx.org', 'egghead.io',
  'facebook.com', 'fosstodon.org', 'freecodecamp.org', 'frontendmasters.com', 'github.blog',
  'google.com', 'habr.com', 'ibm.com', 'instagram.com', 'juejin.cn', 'kaggle.com',
  'khanacademy.org', 'leanpub.com', 'linkedin.com', 'manning.com', 'mastodon.social',
  'meta.com', 'microsoft.com', 'note.com', 'notion.so', 'npmjs.com', 'nvidia.com',
  'oreilly.com', 'pluralsight.com', 'pypi.org', 'qiita.com', 'reddit.com', 'sessionize.com',
  'slideshare.net', 'speakerdeck.com', 'spotify.com', 'stackoverflow.com', 't.me',
  'threads.net', 'tiktok.com', 'twitch.tv', 'udacity.com', 'udemy.com', 'velog.io',
  'youtu.be', 'zenn.dev', 'zhihu.com',
]);

// Without a public-suffix list: the last two labels, or three when the
// second-to-last is a well-known second level under a two-letter country code
// (co.uk, ac.jp, edu.tw, com.br, in.th, go.jp, gob.mx).
const SECOND_LEVEL = new Set(['ac', 'co', 'com', 'edu', 'go', 'gob', 'gov', 'in', 'mil', 'ne', 'net', 'or', 'org']);
export function registrableDomain(host) {
  const labels = String(host).split('.');
  if (labels.length >= 3 && /^[a-z]{2}$/.test(labels.at(-1)) && SECOND_LEVEL.has(labels.at(-2))) {
    return labels.slice(-3).join('.');
  }
  return labels.slice(-2).join('.');
}

/** A university or a government: one domain hosts hundreds of people and
 * programmes, so no shape on it says who owns a page. Government joined
 * academia here on 2026-09-18, when 92 live map-only rows sat on .gov, gov.xx,
 * go.jp, gob.mx or gouv.fr hosts; the root of www.nist.gov owns no more of
 * NIST's work than a department's root does of its university's. */
export function isInstitutional(domain) {
  return (
    /\.(?:edu|gov|mil)$/.test(domain) ||
    /(?:^|\.)(?:ac|edu|go|gob|gouv|gov|mil)\.[a-z]{2}$/.test(domain)
  );
}

function parse(url) {
  if (typeof url !== 'string') return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  let host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'twitter.com') host = 'x.com';
  if (host === 'm.youtube.com') host = 'youtube.com';
  const segments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());
  return {host, domain: registrableDomain(host), segments};
}

function ownerOfParsed({host, domain, segments}) {
  const [first, second] = segments;
  if (host === 'youtube.com') {
    if (first?.startsWith('@')) return `youtube.com/${first}`;
    if (YOUTUBE_KINDS.has(first) && second) return `youtube.com/${first}/${second}`;
    return null;
  }
  // music.youtube.com, studio.youtube.com: a service, not a channel.
  if (domain === 'youtube.com') return null;
  if (host === 'medium.com') return first?.startsWith('@') ? `medium.com/${first}` : null;
  if (OWNER_IN_PATH.has(host)) {
    if (!first || NOT_AN_OWNER.has(first)) return null;
    if (OWNER_SECOND.has(first)) return second ? `${host}/${second}` : null;
    return `${host}/${first}`;
  }
  // gist.github.com, api.github.com, discuss.huggingface.co: exact page only.
  if (OWNER_IN_PATH.has(domain)) return null;
  if (OWNER_IN_SUBDOMAIN.has(domain)) return host === domain ? null : host;
  if (SHARED_DOMAINS.has(domain) || isInstitutional(domain)) return null;
  return domain;
}

/** Whose namespace a URL sits in, as far as its shape says — or null when the
 * shape says nothing (a platform's own pages, a shared or institutional host).
 * This is the ROW side: a row at github.com/karthink/gptel sits under
 * github.com/karthink. It does not say the person who cites the URL owns it;
 * accountOf and repoOf say what a person's URL can claim. */
export function ownerOf(url) {
  const at = parse(url);
  return at ? ownerOfParsed(at) : null;
}

/** The owner, when the URL is that owner's own account page and nothing
 * deeper; else null. The PERSON side of the account-page rule. */
export function accountOf(url) {
  const at = parse(url);
  if (!at) return null;
  const {host, segments} = at;
  const [first, second, third] = segments;
  if (host === 'youtube.com') {
    if (first?.startsWith('@') && (segments.length === 1 || (segments.length === 2 && YOUTUBE_TABS.has(second)))) {
      return `youtube.com/${first}`;
    }
    if (
      YOUTUBE_KINDS.has(first) &&
      second &&
      (segments.length === 2 || (segments.length === 3 && YOUTUBE_TABS.has(third)))
    ) {
      return `youtube.com/${first}/${second}`;
    }
    return null;
  }
  if (host === 'medium.com') {
    return segments.length === 1 && first.startsWith('@') ? `medium.com/${first}` : null;
  }
  if (OWNER_IN_PATH.has(host)) {
    if (segments.length === 1 && !NOT_AN_OWNER.has(first) && !OWNER_SECOND.has(first)) return `${host}/${first}`;
    if (segments.length === 2 && ACCOUNT_SECTIONS.has(first)) return `${host}/${second}`;
  }
  return null;
}

// A repository's pages that anyone with an account can appear on, or that list
// other people: an issue or a discussion is opened by whoever likes, and the
// stargazers, watchers, forks and network of a repository are its audience.
// So on the PERSON side they show no work on the repository (repoOf), where a
// commit list, a pull request, the graphs, a release or a file (tree/blob)
// do. Added 2026-09-18 by the review that split same-project out:
// github.com/<org>/<repo>/issues/1 passed same-repository for anyone who had
// ever filed a bug there. GitLab's own spellings (work_items is its new
// issues, starrers its stargazers) are here for the same pages, and so is
// Forgejo's (Codeberg's) `stars`. What stays accepted on purpose: /pulls and
// /graphs also list other people, but the query that would name the person
// (?q=author:x) is not read, so refusing them would refuse the real commit and
// release pages the accepted edges use.
const NOT_WORK_ON_A_REPOSITORY = new Set([
  'discussions', 'forks', 'issues', 'network', 'stargazers', 'starrers', 'stars', 'watchers', 'work_items',
]);

/** Which repository a URL sits in, as far as its shape says — the ROW side,
 * where a row at github.com/owner/repo/discussions is still that
 * repository's. { repo: host/owner/repo, page: the segment after the
 * repository path, or undefined for the repository itself } or null. GitLab
 * nests groups, so its project path runs up to the `-` that separates it from
 * the project's own pages (gitlab.com/group/sub/project/-/merge_requests/3). */
function repositoryOfParsed({host, segments}) {
  if (!CODE_HOSTS.has(host)) return null;
  const [first] = segments;
  if (!first || NOT_AN_OWNER.has(first)) return null;
  const strip = (name) => name.replace(/\.git$/, '');
  if (host === 'gitlab.com') {
    if (OWNER_SECOND.has(first)) return null;
    const end = segments.indexOf('-');
    const project = end === -1 ? segments : segments.slice(0, end);
    if (project.length < 2) return null;
    return {
      repo: `${host}/${project.slice(0, -1).join('/')}/${strip(project.at(-1))}`,
      page: end === -1 ? undefined : segments[end + 1],
    };
  }
  if (host === 'huggingface.co' && HF_REPO_SECTIONS.has(first)) {
    if (segments.length < 3) return null;
    return {repo: `${host}/${first}/${segments[1]}/${strip(segments[2])}`, page: segments[3]};
  }
  if (OWNER_SECOND.has(first)) return null;
  if (segments.length < 2) return null;
  return {repo: `${host}/${first}/${strip(segments[1])}`, page: segments[2]};
}

/** host/owner/repo when the person's URL is a page inside one repository on a
 * code host that shows work on it; else null. The PERSON side of the
 * same-repository rule: an issue, a discussion or a list of the repository's
 * audience (NOT_WORK_ON_A_REPOSITORY) is inside the repository and still
 * returns null. */
export function repoOf(url) {
  const at = parse(url);
  const found = at ? repositoryOfParsed(at) : null;
  if (!found || NOT_WORK_ON_A_REPOSITORY.has(found.page)) return null;
  return found.repo;
}

/** <subdomain>/<first segment> for a page below the root of an account's
 * subdomain on a Pages or docs host (PROJECT_IN_PATH); else null. The bare
 * root has no project: it is the account's, and owns all of them. */
function projectOfParsed({host, domain, segments}) {
  if (!PROJECT_IN_PATH.has(domain) || host === domain || segments.length === 0) return null;
  return `${host}/${segments[0]}`;
}

/** Which rule says the person's URL shows they make the row's URL — one of
 * 'same-page', 'account-page', 'same-repository', 'same-subdomain',
 * 'same-project', 'own-site' — or null. The order of the arguments matters: a
 * person's account page owns the repositories under it; a row that is an
 * account page is not owned by one of its repositories' pull requests, and a
 * Pages root is not owned by one of its projects. */
export function ownershipRule(rowUrl, personUrl) {
  if (typeof rowUrl !== 'string' || typeof personUrl !== 'string') return null;
  if (accountIdentity(rowUrl) === accountIdentity(personUrl)) return 'same-page';
  const row = parse(rowUrl);
  const person = parse(personUrl);
  if (!row || !person) return null;
  const account = accountOf(personUrl);
  if (account !== null && account === ownerOfParsed(row)) return 'account-page';
  const repo = repoOf(personUrl);
  if (repo !== null && repo === repositoryOfParsed(row)?.repo) return 'same-repository';
  if (OWNER_IN_SUBDOMAIN.has(person.domain) && person.host !== person.domain && person.host === row.host) {
    // On an account's Pages subdomain only the bare root speaks for the whole
    // subdomain; any deeper page speaks for its own project and nothing else.
    const project = projectOfParsed(person);
    if (project === null) return 'same-subdomain';
    if (project === projectOfParsed(row)) return 'same-project';
    return null;
  }
  // ownerOf returns the registrable domain only for an ordinary site — not a
  // platform, not a shared or institutional host — so this is "the root of
  // somebody's own site".
  if (person.segments.length === 0 && ownerOfParsed(person) === person.domain) {
    if (row.host === person.host) return 'own-site';
    if (row.domain === person.domain && row.host === row.domain && row.segments.length === 0) {
      return 'own-site';
    }
  }
  return null;
}

/** True when the person's URL shows they make the row's URL (rowUrl first). */
export function samePlace(rowUrl, personUrl) {
  return ownershipRule(rowUrl, personUrl) !== null;
}

/** The first (row URL, person URL) pair that passes, in the order given, with
 * the rule that passed it; null when none does. Deterministic, so a message
 * or a report built on it names the same pair on every run. */
export function ownershipMatch(rowUrls, personUrls) {
  for (const rowUrl of rowUrls ?? []) {
    for (const personUrl of personUrls ?? []) {
      const rule = ownershipRule(rowUrl, personUrl);
      if (rule !== null) return {rowUrl, personUrl, rule};
    }
  }
  return null;
}
