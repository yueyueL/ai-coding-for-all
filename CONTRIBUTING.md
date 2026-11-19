# Contributing

Thank you for helping make AI-assisted software development accessible to
more people. This guide covers everything you need to contribute. If this is
your first change here, skip ahead to
[Your first contribution](#your-first-contribution) — the smallest useful
change is re-verifying one entry that already exists. By
participating you agree to our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Maintainer's quick reference

**The change interface.** Every content job — adding, updating, verifying,
closing, retiring, connecting, renaming, moving, merging or removing a row,
and updating a person or an organization — is one command, the same for a
person and for any AI agent: write a JSON change request and
`npm run hub -- apply` it. It edits only the canonical files below,
regenerates the rest, rewrites every reference a rename or removal touches,
runs the validators and rolls back on any failure. `npm run hub -- model`
prints the content model and `npm run hub -- worklist` what needs doing;
[`maintenance/README.md`](./maintenance/README.md) is the guide and
[`AGENTS.md`](./AGENTS.md) the entry point for agents. The recipes below
explain what each field means and what each operation does, step by step —
which is also how to do the few jobs the interface does not cover (changing
a shelf's key, editing the groups and order in the manifest, renaming a
person's id, writing a page). A shelf's label and its group are operations:
`npm run hub -- new update --shelf <pillar>/<shelf> --label` or `--group`.

One recipe per job. Everything here is expanded further down; this is the
part you need open while you work.

**Where the truth lives.** Every fact has one hand-edited home, and so does
every relationship. Everything else is derived from them.

| Edited by hand | What it owns |
| --- | --- |
| `data/landscape-source/<pillar>/<shelf>.json` | every tool, resource and opportunity row; its topics, track and skills; `about` (this resource is specifically about that tool); `replacedBy` (a retired row's successor); `sharesDomainWith` |
| `data/people.json` | the People directory, and `works` (the catalogue rows a person authors, hosts or leads) |
| `docs/**/*.md` | the pages the site writes itself — and, through the links you write in them, every "Mentioned in" line on a card |
| `data/retired-ids.json` | every id that was removed, merged or renamed, why, and what replaced it; no live row or person may reuse one |
| `data/entities.json`, `data/logo-*.json`, `data/track-exemptions.json`, `data/watchlist.json` | /made-by clusters, logo decisions, track exemptions, programmes awaiting a next cycle |
| `design/explore/explore-words.yml` | the Explore cloud's words, their order, kinds and prominence — and the cloud in the homepage's hero ("Start with a word you know"), which is built from it: every `featured` word, in that order, each with the first sentence of the card it opens. Change the homepage words here, never in `src/pages/index.tsx`; `npm run validate:homepage` then asks you to update their lines in `scripts/fixtures/canonical-routes.json` |
| `data/search-aliases.json` | the other names search finds a docs page by, and the search results for pages no docs file indexes (the navigators, the maps, /made-by, /explore, /closing-soon, /new), each group with a dated `note` saying why. Frozen: `npm run test:search` hashes every route, title and alias (not the notes), so a change to them fails it until the hash is replaced with its evidence beside it — a new blind holdout for an alias, a before-and-after measurement for a title-only page, as the hash's history shows. A new /explore page needs its title here (`npm run validate:build` says so), and so does a new /made-by page to be found by search |

| Generated — never edit | Regenerate with |
| --- | --- |
| `data/landscape.json` | `npm run landscape:generate` |
| `src/data/peopleTopics.json`, `peopleCountsByTopic.json`, `topicResourceCounts.json`, `topicLearningCounts.json`, `relatedTopics.json` | `npm run people:topics` — after ANY people or landscape topic change, and before `validate:people` |
| `data/mention-index.json` | `npm run mention-index` |
| the country tables in `docs/learn/collections/free-training-in-your-country.md` | `node scripts/generate-learn-shelves.mjs` |
| the landscape section of `README.md` (between its `landscape-at-a-glance` markers): every current entry's logo, by shelf | `npm run readme:landscape` — `apply` does not rewrite `README.md`; `npm run check` fails only when it draws a logo that no longer exists, and otherwise says when it is behind |
| every card line a relationship produces ("By", "Our guide", "Learn it", "Evidence", "Mentioned in", "Replaced by", a person's "On the Hub"), /learning, search, llms.txt | `npm run build` |

Every row here is enforced by `npm run check` — a stale generated file fails
the gate, it does not wait for `npm run doctor`.

A relationship is written once, on one side, and the other direction is
derived: a person's `works` becomes "By" on the row, a resource's `about`
becomes "Learn it" or "Evidence" on the tool, a docs link to a row becomes
"Mentioned in" on it. Never write the reverse by hand. Editing a generated
file is the mistake this repo has made most often, and it always looks like
it worked; `npm run landscape:check` and `npm run doctor` both catch it.

**The jobs.** Each recipe is the whole job; the details are further down.
Where a recipe names an `npm run hub` operation, use the operation: its
numbered steps say what the operation does and checks, so you can review its
result. They are not a second way to make the change by hand
([`maintenance/README.md`](maintenance/README.md) §2 lists the few changes
that are still made by hand).

*Look something up.* `npm run landscape:find -- <id, name, old name or URL>`
prints the row's card: source file and line, placement, lifecycle,
recommendation, relationships in and out, the docs pages that link it,
evidence dates and every URL it appears at. `person:<id or name>` does the
same for a person. Exit 0 means one record matched; anything else is a
listing to read before you conclude something is absent.

*Add a tool, resource or opportunity.* (One operation: `add` — `npm run hub -- new add --shelf <pillar>/<shelf>`; it runs every check below.)
1. Search first: `npm run landscape:find -- <brand>` and
   `python3 scripts/hubmatch.py --name "<name>" --url <url>`. A retired-id
   registry hit means it was removed on purpose — read the reason before
   re-adding.
2. Add the row to its shelf file; `data/landscape-source/README.md` says which
   shelf and which fields. On a domain the catalogue already lists — a second
   arXiv paper, another DOI — the row must declare `sharesDomainWith` naming
   the others; do not type that list, `npm run validate:landscape` prints it
   ready to paste.
3. Connect it once: a course, book or guide specifically about a catalogued
   tool gets `about: ["<tool id>"]`; if someone in `data/people.json` makes it,
   add its id to their `works`; link it from the docs page whose question it
   answers as `/landscape?q=<Name>#landscape-entry-<id>`.
   `landscape:find` prints both forms a row answers to under `surfaces`. Prefer
   `/landscape?q=<Name>#landscape-entry-<id>`: it survives the row moving shelf,
   and the post-build deep-link check reads it, so a broken one is caught before
   release — but it breaks on a NAME change unless the old name stays in the new
   one ("New (formerly Old)"). `<section page>#shelf-entry-<id>` is scoped to the
   page that mounts that shelf, survives a rename, and breaks silently the day the
   row is reclassified: nothing but the full build looks at it.
4. `npm run landscape:generate && npm run people:topics && npm run validate:landscape && npm run validate:people`
   — and `npm run mention-index` too if the link you added in step 3 points at
   a hub page rather than a map row (`data/mention-index.json` indexes hub
   entries only; a `/landscape?q=…#landscape-entry-…` link never changes it).

*Add a person.* (One operation: `add` with `person`.)
1. Search: `npm run landscape:find -- person:<name>` and hubmatch.
2. One person: an `add` request with `person` (the hub puts the record in id
   order). A research wave: change requests of up to 25 `add` operations with
   `person` each. (`npm run people:merge -- rows.json`, then `--write`, is for
   a batch a person directs: maintenance/README.md, section 2.)
3. If their own blog, newsletter, podcast, course, book or project is a
   catalogue row, list its id in `works`. "Their own" means the row's own
   source names them as what made it — its author, creator, host or lead
   maintainer — alone or with the few co-creators it credits the same way.
   One name on an organisation's roster of hosts or contributors is not, and
   neither is heading the organisation that runs it (`npm run doctor --
   --relationships` prints the pairs already read and refused on those
   grounds). The ownership check needs one of their links or evidence URLs to
   be that thing's own page, repository, account or site; a product they
   merely work on belongs on /made-by, not in `works`.
4. Place them with the rules /people groups by, so a second maintainer would
   place them the same way. /people speaks one vocabulary: topic (the 18
   Explore areas, under Explore's zones), kind of person, platform, language
   and region.
   - **Purpose** (`purpose`) is what a reader gets; `alsoPurpose` only when
     the second is as strong as the first. It is recorded, and Explore counts
     it, but since 2026-10-22 /people shows it only to an old `?purpose=` link.
   - **Kind of person** (`personType`) is what they do for a living. The first
     rule that matches wins: `founder` — founded or runs the company whose
     product or direction they publish about (a vendor's product or developer
     relations staff are not founders); `maintainer` — the named creator or
     lead maintainer of an open-source project others depend on, which is a
     main subject of what they publish; `researcher` — holds a research post
     and publishes research; `writer` — reporting or analysis is the job
     (newsletter businesses, analysts, technical writers); `educator` —
     teaching or content is the job (course authors, channel owners,
     lecturers, developer relations); `builder` — builds software for a living
     and publishes on the side.
   - **Topics**: the first topic is the main subject. It decides the Topic
     group the person sits under; the Topic filter finds them under all four.
   - **Platform**: a blog, a newsletter and an own site are one platform on
     the page, "Blog or newsletter"; keep each address under its own link kind.
   - **Tools they cover** (`covers`): the catalogue tool ids their recorded
     work is about — a tutorial, review, walkthrough or build with it, not a
     passing mention. One of their evidence sentences (or `publishes`) must
     name the tool; the card links each to everyone who covers it.
   - **Region**: where they live, from a page that says so, or no region;
     `global` is refused.
   - **Evidence**: each `shows` is a full sentence about what the page shows.
     Never cut one to fit the 220 characters; shorten it and mark what you
     left out with `…`. A quotation or bracket left open fails the validator.
   - **Newcomer lanes** (`startFor`/`startWhy`): each lane is named after the
     filter it opens onto ("Start here for: Coding with AI"), so a start must
     carry that lane's topic, or for `open-source` be a maintainer
     (`START_LANES` in scripts/validate-people.mjs). The reason starts with
     what they publish, never an employer, title or vendor price.
   - **Someone whose output is not about AI** stays listed when their current,
     free-to-read output teaches a foundation a builder uses to write, check or
     run software (SQL and query plans, version control and the terminal,
     testing, accessibility, security), with a dated teaching item in the last
     12 months. Release notes, devlogs, commit streams and a single project's
     product blog do not count as teaching.
5. `npm run people:topics && npm run validate:people && npm run audit:avatars`

*Update a role, price, link or deadline.* (Operations: `update` with `expect`
for a field such as a price, a link or a person's `role`; `fact` for one fact;
`lifecycle` for a window that passed or moved; `verify`, with `person` for a
person, to re-date only the pages you re-read. See
maintenance/playbooks/verify.md.) They change the field and move only the
evidence date for the page you actually opened (`costEvidence.checked`,
`facts[].checked`, `lifecycleEvidence.checked`; a docs page's `last_checked`;
a person's `checked` only after re-reading their evidence). A window that
passed: `lifecycle` to `check` (on a docs page, `access_status: check`), with
no date and a present-tense note. Then `npm run landscape:diff`: it groups what changed
by meaning and counts rows whose only change is evidence dates separately, so
a reviewer can tell a re-check from a real change. `npm run doctor` lists the
windows closing in the next 7 and 14 days, with their time zone. A window
with more than one date — an abstract before a paper, an account or ID
registration before an application, an advance entry before a proposal —
puts the LAST date on which anyone can still submit in `lifecycleDate` (a
docs page: `access_deadline`), and names the earlier gate in `lifecycleNote`
and in the fact a reader will act on. The reason is the one in
`scripts/lib/deadline-clock.mjs`: being a day late costs a maintainer one
stale line, while being a day early tells a reader a funded route is
finished while its own page is still accepting applications. When the
earlier gate shuts the door for everyone — no new applicant can start — say
so in the note in the present tense, as `iclr-2027-call-for-papers` does,
rather than moving the date.

*Rename a project.* (One operation: `rename` for a row's name or id; `move-page` when a hub row's page path changes — it writes the redirect and follows the row's id. Each does all of the following and refuses while anything still names the old id; maintenance/playbooks/restructure.md.) A new name: edit `name` (a hub page: `title`) and keep the
old one visible while readers may still search it — "New (formerly Old)" in
the name or summary. Keeping it is not only courtesy: the post-build deep-link
check refuses a link whose text shares no word with the row it reaches, and the
old name in the new one is what keeps existing links legal.
A new id or page path: run `npm run landscape:find -- <old id> --refs` FIRST
and keep its list open. Run it again after the rename too — once the old id is
in `data/retired-ids.json` the command answers for it through the registry
(`npm run landscape:find -- aiverify-moonshot --refs` lists its registry entry
and any file still naming it), so the same command tells you what is left.
Then change the id, fix every file the list named, add the old id to
`data/retired-ids.json` with `replacedBy` the new one (`landscape:diff` asks for this when you forget), and
add a redirect in `data/redirects.json` for a moved page (`from` the old path,
`to` the new one, `note` why). A reader's old
`#landscape-entry-<id>` and `#person-<id>` bookmark forwards on its own, but a
link inside `docs/` must still be rewritten: the build's
`onBrokenAnchors: 'throw'` does not know about the registry, and it is the
only thing that will tell you. Verify with
`npm run landscape:generate && npm run people:topics && npm run mention-index && npm run validate:landscape && npm run validate:people && npm run audit:logos`
— the logo audit is the only thing that reads `data/logo-overrides.json` and
`data/logo-simple-icons-aliases.json`, both of which are keyed on the old id.

*Move a row to another shelf.* (One operation: `move`.) The id does not change, so nothing needs
retiring — but four things do. Move the item between the two shelf files and
give it a `track` from the NEW shelf's vocabulary (`validate:landscape` lists
the allowed ones and refuses a track no group routes). Move or drop its
`intents.starts` entry: a start naming a row that left the shelf is an error,
not a warning. Then `npm run landscape:find -- <id>` and read the `surfaces`
lines: a `#shelf-entry-<id>` anchor lives on whichever page mounts the shelf,
so a move between pages breaks every docs link using the old page — run
`npm run landscape:find -- <id> --refs` and fix them in the same change, or the
build will find them for you.
Last, if the row you are moving is a resource that carries `about`, the shelf
it sits on decides the word its citation gets on every tool card it points at:
"Evidence" on `research-benchmarks`, "Learn it" anywhere else
(`plugins/lib/relationships.js`). Six rows on that shelf carry `about` today;
if yours is one, check the new word is still true. A row with no `about` is
unaffected.

*Retire, supersede or remove.* (Operations: `lifecycle` to `retired` with `replacedBy`; `remove`.) These are different jobs:
- **Retire** — it existed and still has reference value: `lifecycle:
  "retired"` with `lifecycleEvidence`, and keep the row. It stays on
  /landscape and in search with a badge, and leaves /learning, the counts and
  the recommendations.
- **Supersede** — set `lifecycle: "retired"` with a re-read
  `lifecycleEvidence`, and add `replacedBy: "<successor id>"` **on the row
  itself**, not in `data/retired-ids.json` — the row is staying, so the
  registry would read it as a reused id. The schema allows `replacedBy` only
  on a lifecycle-retired row. Then take the id out of any
  `intents.groups[].starts` on its shelf: a route cannot start at a row the
  catalogue has withdrawn.
- **Remove** — it should not be in the catalogue at all. First
  `npm run landscape:find -- <id> --refs`: exit 1 lists everything still
  pointing at it (docs links, `works`, `about`, route starts, logos,
  fixtures, the entity cluster that claims it, and an id hard-coded in the
  repo's own code — read the `src:` and `code:` blocks in full; the assertions
  in `scripts/validate-build.mjs` print under `code:` and are the ones that
  bite). Fix those, delete the row, and add a registry
  entry with the reason and date so the next discovery wave does not add it
  back. Then run `npm run landscape:diff`: it is the only tool that asks for
  the redirect in `data/redirects.json` that a removed hub page needs, and the
  only one that checks the registry entry exists. Two things it still cannot
  see, because they name the row by neither
  id nor permalink: a result COUNT pinned to a query
  (`scripts/test-landscape-filter.mjs`, `scripts/test-search-benchmark.mjs`)
  and a `data/watchlist.json` or `data/verification-queue.json` item sharing
  the row's URL. `npm run check` catches the first; the second only goes
  stale.
- **Remove a person** — the same preflight with `person:<id>`. If their
  valuable resource is not catalogued, catalogue it first (person out,
  resource in). Delete the avatar and their ledger lines, and register the id.

*Merge two records that are the same thing.* (One operation: `merge` — references move to the survivor; carry facts over first with `fact`/`update`.) Keep the one readers search for;
move the facts and links worth keeping, with their original checked dates;
delete the other; register its id with `replacedBy` the survivor — nothing
enforces this and without it every `#landscape-entry-<old-id>` bookmark opens a
page with nothing on it; re-key or
delete its logo, alias and exemption entries (`--refs` lists them). Merge only
identity duplicates: two pages that answer different questions about one
topic stay separate and link each other.

*Verify before a PR.* While editing, the narrow commands above plus
`npm run landscape:diff` and `npm run doctor`. Immediately before committing,
`npm run check` (about 16 minutes; it deletes `build/` first), and
`npm run check:release` (check plus the browser suite, which is what deploy
runs) before a release. `npm run doctor -- --relationships`
prints the relationship-health lists and the coverage matrix — a worklist,
never a gate.

**Three commands, three different questions.**

- `npm run check:release` answers **may this ship?** It is `npm run check`,
  then the browser suite against the build that check just produced — exactly
  what `.github/workflows/deploy.yml` runs. Nothing else is a release check.
- `npm run check` is the **gate**: may this deploy? It is silent when it
  passes, it fails on anything untrue in the files, and nothing in it depends
  on today's date: a deadline passing is reported by the Deadlines workflow (daily
  once scheduled reports are on: `SCHEDULED_REPORTS`, maintenance/README.md) and
  shown as an advisory on a pull request, not by a red gate. It deletes `build/` first — so
  never run it while something else is serving this checkout. It does NOT run
  the browser suite: static HTML cannot show you that a card opens, that focus
  lands, or that a diagram is legible.
- `npm run doctor` is the **worklist**: what is worth my time? It never
  touches the network, it always exits 0, and every line it prints comes with
  the command that clears it. It exists because half the instruments in
  `scripts/` were run by nothing at all, and their findings were real.

**Never do these.** Each one has cost this repo a day.

- Do not run `git add -A` after a research pass without reading `git status`.
  It has swept in an agent's artifacts twice: two saved web pages at the
  repository root (`sp.html`, `yj.html`), and a person's row written straight
  into `data/people.json` by a verification agent. `npm run validate:build`
  now refuses a tracked `.html` at the root, but the habit is the real fix.
- Do not let a research pass write straight into `data/people.json`. On
  2026-09-07 a verification agent did exactly that and `git add -A` swept the
  row into a commit whose message did not mention it. Rows from a wave go
  through change requests (`add` with `person`), or, for a batch a person
  directs, `npm run people:merge`, which refuses a colliding id, a link that
  already belongs to somebody else, a language code this file does not use, and
  a `primaryPlatform` with no link behind it — all before anything is written.
- Do not hand-edit a generated file, and do not run `validate:landscape`
  before `landscape:generate` — the validator reads the generated snapshot, so
  a source edit followed by a green validator has validated nothing.
- Do not weaken a validator to make new data fit. Raise a ceiling only with
  the reason written beside it, the way `SITEMAP_ROUTE_CEILING` records each
  route it has ever admitted.
- Do not bump `last_checked` without opening the page. The date means someone
  read it, and `validate:claim-dates` compares it against the claims it stamps.
- Do not use `localeCompare` in anything that renders. It is not deterministic
  across engines and has shipped React hydration error #418 here twice.
- Do not add a ranking, a "top N", or a "best" — including by ordering. The
  order tiers in `src/lib/landscapeFilter.ts` record an ordering that was
  removed for exactly this reason.

## Ways to contribute

- **Add or update a resource entry** — a course, tool, guide, scholarship, program, or community.
- **Expand or correct the landscape** — add a field-relevant tool, learning
  resource, or opportunity even when it does not need a page of its own.
- **Add material in another language** — an entry for a course, guide, or program taught in a language other than English. (The site itself is English only; see Languages below.)
- **Fix accessibility** — alt text, contrast, keyboard navigation, heading structure.
- **Report broken links** or out-of-date information (prices and free tiers change often). The [issue forms](https://github.com/yueyueL/ai-coding-for-all/issues/new/choose) (defined in [`.github/ISSUE_TEMPLATE/`](./.github/ISSUE_TEMPLATE/)) collect what a maintainer needs; [`docs/help/report-a-problem.md`](./docs/help/report-a-problem.md) explains the six lines a useful report carries, and the route for readers without a GitHub account.

## Before you start

You need Node.js 22 or newer (`.nvmrc` pins the major version CI uses) and
Python 3.10 or newer. Python runs the executable automation-tutorial examples
and installs no packages.

```bash
npm install
npm start          # dev server at http://localhost:3000/ai-coding-for-all/
npm run check      # content, typecheck, tutorial examples, English build, inspection
npm run test:e2e   # browser behavior and responsive-layout acceptance tests
```

`npm run check` is exactly what the primary CI job runs. It executes the hub's JavaScript and
Python tutorial examples, then builds the English site with
`onBrokenLinks` and `onBrokenAnchors` set to `throw`, so a broken internal
link or anchor cannot be merged. Run the full command **immediately before
every commit** and record its real exit code; a partial check or a run followed
by more tracked edits does not satisfy this gate, because the check then no
longer covers exactly what you are committing.

Two things about that command nobody warns you of. It **starts by deleting
`build/`**, so anything serving that directory — a `docusaurus serve` you left
running, another terminal, another agent — makes it fail with a confusing
`rmdir ENOTEMPTY` that has nothing to do with your change. And it takes
several minutes. While you are still iterating, run the narrow check for what
you touched (`npm run validate:landscape` for a catalogue entry,
`npm run validate:content` for a page, `npm run typecheck` for TypeScript);
the full chain is a pre-commit gate, not an edit loop.

If links behave oddly after moving or adding files, run `npm run clear`
first; the bundler caches aggressively. Pull requests and Pages deployments also run `npm run test:e2e`
after building, because browser behavior cannot be established from static HTML
inspection alone.

## Your first contribution

The smallest useful change is re-verifying one entry that already exists, and
it teaches the whole workflow:

1. Pick a `stale-evidence` task: `npm run hub -- worklist --area verify`
   lists them after the deadlines, oldest evidence first. `npm run hub --
   brief <task key>` shows the record, the pages it cites and a starting
   change request.
2. Open each page the record cites and check the three claims that decay:
   the link still resolves, the cost still matches the provider's own
   pricing page, and the access route is still the real route in.
3. Write the change request: `verify` for the pages that still hold, quoting
   each one, and `update` or `fact` for whatever moved. Its `checked` date is
   the day you looked — never a page you did not read. That date is the
   promise the whole catalog rests on, and a bumped date nobody verified is
   worse than an old one. `npm run hub -- plan <file> --fetch`, then
   `npm run hub -- apply <file> --fetch --receipt receipt.json`.
4. Run the full `npm run check` immediately before committing, record its real
   exit code, then open a pull request with the files `apply` changed and the
   request (`maintenance/requests/<id>.json`). The receipt's `body` is the
   pull request body. A request that removes personal data is the exception:
   it stays out of the repository and you write the body yourself, without
   repeating what was removed (AGENTS.md, step 5).

## The re-verification rota

Re-verifying is not filler work — it is the main maintenance job, and right now
it is urgent for a structural reason. The catalog was built in one wave: at the
2026-07-26 check, 226 external entries existed and **198 shared the
`last_checked` date 2026-07-25**. Left alone, the dates stay bunched and
`npm run freshness` goes from almost nothing to an unactionable wall in a
single week. `npm run doctor` computes the current wall as weekly load against
this rota's pace, six weeks ahead — read it, not the snapshot above.

So the fix is a steady rota, and re-verifying **de-synchronises the dates as a
side effect**:

- **About 20 entries a week, oldest first.** At the snapshot above, that clears
  the catalog in roughly twelve weeks. Do not trust the snapshot forever:
  `npm run validate:content` prints the current external-entry count, and
  `npm run freshness -- --days N` finds the next batch as you lower `N`.
- **Order by consequence, not only by age.** Take the entries where being wrong
  costs a reader money or an opportunity first: anything under `model-apis/` or
  `cloud-compute/`, anything with paid-account setup, and anything with an
  `access_deadline`. An out-of-date `language` label can wait; a free tier that
  quietly started charging cannot. This is the same order as the `impact`
  dropdown in the stale-entry issue template.
- **`last_checked` is a promise, not a timestamp.** The rota is real
  re-verification. Never spread the dates by editing them — a bumped date nobody
  looked at is worse than an honestly old one.
- **A blocked fetch is not a dead programme.** Some vendors refuse scripted
  reads: at our 2026-09-19 check, `openai.com`, `help.openai.com` and
  `support.reddithelp.com` answered an automated fetch with HTTP 403, and
  `cloud.google.com/startup*`, `posthog.com/startups` and `render.com/startups`
  returned a JavaScript shell whose eligibility text never arrived. Open the
  page in a browser before you retire a row, delete a criterion or move a
  `checked` date — a 403 and an empty shell look exactly like a page that is
  gone.
- **Retiring or correcting beats adding.** If a program is gone, say so and move
  it to the watchlist with a `next_check`. The catalog's whole value is that the
  labels are true.

Adding a new local entry is the same work plus a new file. Read
[`docs/tools/editors/github-copilot.md`](./docs/tools/editors/github-copilot.md)
first — copying an exemplar is faster than working from the schema below.

## Landscape first

The ordered shelf files under
[`data/landscape-source/`](./data/landscape-source/) are the editable source of
truth for `/landscape`. `data/landscape.json` is a generated compatibility
snapshot for the build and validators; do not edit that large generated file by
hand. After changing one or more shelves, run `npm run landscape:generate` and
commit both the small source files and the generated snapshot. CI runs
`npm run landscape:check` and fails if they differ. Start with the relevant
shelf when adding or classifying anything in the AI coding field; do not make
an explanatory page first and then assume the map follows.
Use `npm run landscape:find -- <id>` to locate an item's authoritative shelf.
Before committing, `npm run landscape:diff -- --base=HEAD` reports additions,
removals, moves and identity-field changes from the shelf files; add `--json`
for machine-readable output or choose another revision with `--base=<git-ref>`.
Both helpers are read-only, and the diff also reports whether the generated
snapshot matches the current shelves.

Catalog and documentation size measurements are advisory telemetry, not
admission ceilings. A distinct, useful item that meets the evidence and
relevance rules below is not rejected merely because it adds a card, page,
search record, or transfer bytes. CI still reports those measurements so a
maintainer can spot accidental duplication or a performance regression, while
schema, identity, provenance, accessibility, navigation, and build-correctness
failures remain blocking.

The landscape has exactly three reader-facing pillars: **Tools**,
**Resources**, and **Opportunities**. Its visible groups and shelves are
independent of the repository's documentation folders.

There are two card paths:

- `kind: "map-only"` is the normal path for a field-relevant item that does
  not need local commentary. Give it a stable `id`, canonical `homepage`,
  original factual `summary`, honest `cost` (including `unknown` when an
  official source does not settle it), `added`, and `costEvidence` with the
  official URL and date checked. An `unknown` cost also needs `costNote`
  explaining what the official pages did not establish.
- `kind: "hub"` points to an existing external-entry permalink under
  `docs/tools/`, `docs/learn/`, or `docs/opportunities/`. The card inherits
  its display facts from that page's front matter. A local page is optional,
  and creating one does not make the item more important.

For either card path, add only typed links whose rendered contents were read
and whose label is accurate. Hub-card links belong on the `kind: "hub"` row;
their `linksChecked` date is independent of the local page's `last_checked`.
The accepted link keys are `documentation`,
`repository`, `pricing`, `security`, `privacy`, `status`, `changelog`, and
`community`; any non-empty `links` object needs `linksChecked`. Links must be
plain HTTPS URLs without affiliate, referral, or tracking parameters. The
accepted fact kinds are `eligibility`, `application`, `commitment`, `region`,
`deadline`, `benefit`, and `prerequisite`; **each fact** has its
own official `url` and `checked` date.

Map-only Resources and sponsored-training cards can also carry exact learning
language metadata when the official page supports it. `languageCodes` is a
non-empty list of the BCP-47 codes already
named in `src/data/languageLabels.json`; it requires
`languageEvidence: {url, checked}` and means the learning content itself exists
in those languages, not merely that an application form, site menu, or compute
service interface was translated. An
Opportunity card can carry
`access: {region, countries, account, audience, url, checked}`. `region` is the honest
reader-facing scope, `countries` is optional and contains only provider-named
exact countries, and `account` is `none`, `free`, `application`, or `unknown`, and `audience` is
optional: who may apply, from the same closed list as a hub page's
`access_audience` (see the access fields table below).
The same card must carry a `lifecycle` so the Opportunity Navigator does not
invent an intake status. These structured fields feed the Language and
Opportunity Navigators and render as dated evidence rows on the entry's
Landscape card; their evidence URLs do not replace the prose facts a reader
needs to understand caveats.

Which Featured rows the Opportunity Navigator suggests as starting points, for
each answer to "What do you need?" and on each "Who are you?" page, is an
editor's list of row ids in `data/navigator-picks.json` (with each list's
reasons in its `notes`). Leave a pick listed when its round closes: the page
shows it only while its record says a reader can start, so it comes back on
its own when the next round opens.

Every map-only Resources card must carry `madeBy`, and a Tools or
Opportunities card may: who publishes it, in
exactly the `made_by` vocabulary hub pages use (`university`, `government`,
`nonprofit`, `open-project`, `individual`, `product-company`,
`commercial-publisher`; the list lives in `plugins/lib/made-by.js`). Apply the
same test — who can relicense or take the material down, as the official page
shows the owner. On Tools and Opportunities, leave it out rather than guess;
on Resources, where it is required, find the owner (an about page, an imprint,
a paper's first-author affiliation) before adding the row. It feeds the
"Published by" filters on `/learning` and `/landscape`, the card's "Made by"
line and `/learning` search. A hub card never carries it: its page's
`made_by` is the one source.

Use `open`, `cohort`, `deadline`, `closing`, `retired`, or `check` for a
published lifecycle. Every non-open lifecycle needs official
`lifecycleEvidence`.
A section page may host a **scoped landscape** over its own shelf. Import
`@site/src/components/ShelfLandscape` and the generated
`shelf-<key>.json` module for that shelf only; `plugins/materials-index.js`
emits one per shelf so a page never downloads the whole map. The slice must be
the COMPLETE shelf — a curated subset would be the quality judgement this
project refuses — and evidence stays server-rendered inside a closed
`<details>` so it works without JavaScript.
`tests/e2e/shelf-landscape.spec.ts` pins both properties. `/landscape` remains
the canonical map; these are views onto it, not a second catalog.

**Section-page blocks.** A category page reads top to bottom as: the short
answer, the question chooser, how the options differ, the complete shelf, the
caveats. Four components carry that shape; each takes the shelf module the
page already imports, and none of them lets you type a fact the catalogue
already holds.

- `<ShelfRoutes data={shelf} />` — the question chooser, generated from the
  shelf's `intents`. Each route prints its question, hint, live count and
  "Suggested starting point(s)": the group's Featured rows if it has any,
  otherwise its authored `starts` (at most four names; never both). "Search and filter all
  N" counts every shelf the page's one filter bar searches. Nothing to author.
- `<StartHere data={shelf} entry="row-id" check={<>…</>}>` wraps the Short
  answer paragraph (keep the blank lines inside it so MDX reads Markdown).
  With `data` and `entry` it adds the entry's recorded cost, level, any
  non-English language and check date, and "Open <name>" to the official
  page; a wrong id fails the build. `check` is the one warning a reader must
  see before choosing (an impersonation warning, a key-handling rule) — it
  renders inside the block instead of in the caveats after the shelf. Leave
  `data`/`entry` out when the recommendation lives on another shelf: importing
  a second shelf module for one line ships its whole payload.
- `<OptionsCompare data={shelf} ids={['a', 'b', 'c']} />` — "how the options
  differ" for two to six named entries, from their records: cost, then the
  columns at least two of them record (account and intake, where it runs and
  where the model runs, level, who can take it, what you get, what it asks,
  the deadline), then the check date. `columns={['eligibility', 'deadline']}`
  chooses them instead. Missing values read "Not recorded". Write the heading
  (`## How the options differ`) yourself so it is in the page contents.
- Markdown chooser tables need nothing: any table of three or more columns
  stacks into one labelled block per row when its column is narrower than
  40rem (phones, and a 1024px laptop with the sidebar open), and stays a
  table otherwise. Keep column 1 the row's subject — it becomes the row
  header. A data table that must keep its scrolling grid goes inside
  `<div className="hub-table-keep">`.

Hub entry pages get their header from front matter alone — `cost`,
`cost_note`, `access`, `access_account`, `access_status`, `access_region`,
`access_deadline`, `language`, `level`, `made_by`, `source`, `last_checked` —
rendered under the title with the official link as the page's primary action.
Do not repeat those facts in the first paragraph.

Use `sharesDomainWith` only after confirming that cards on one official
domain are genuinely distinct products. Use one target string for one
relationship or an array for several; targets are either `map-only:<id>` or a
mapped `/docs/…` permalink. The validator checks every pair, rejects unknown
targets, and rejects silent identity collisions. If an official page is unclear, keep the fact or link absent or
write `unknown` where the schema permits it.

**Before you research a candidate, read the retired-id registry.**
`data/retired-ids.json` records every id that was excluded, removed, merged or
renamed, with the reason and what replaced it, and `landscape:find` and
hubmatch both read it. It is the reason several famous-looking gaps are not
gaps: Continue, Roo Code, Windsurf and Codeium all look absent and are all
retired or folded into a product that is already here. A contributor who
skipped the old version of this list spent most of an hour discovering those
one page at a time. If you exclude, remove, merge or rename something, add it
there with its reason — the validators refuse a live row or person that
reuses a registered id.

`node scripts/validate-landscape.mjs` (or `npm run validate:landscape`)
enforces the exact current vocabulary, identity rules, evidence fields, and
bidirectional coverage. Read that validator and a nearby card before editing
the JSON; do not invent new keys.

**Required on every map-only entry, and easy to miss:**

| Field | Rule |
| --- | --- |
| `id` | unique across the whole catalogue |
| `name` | required, and must carry the institution — the search index keys on it and silently drops duplicates, so "Introduction to AI" collides |
| `homepage` | https, canonical, no tracking parameters |
| `summary` | **30–160 characters**, ends with a period, no merit language |
| `cost` | closed vocabulary, `unknown` allowed; `unknown` additionally requires `costNote`; a `free` row may carry a one-line (140 characters or fewer) `costNote` saying what it costs to run (a paid API key, credits, a card) |
| `costEvidence` | `{url, checked}`, the official page and the date you read it |
| `added` | the date you added it |
| `topics` | **1–3 values from a closed 18-value vocabulary** — the list is in the validator |
| `track` | conditionally required: once most of a shelf carries one, new entries must too, or be listed with a written reason in `data/track-exemptions.json`. A track says what KIND of thing this is *within its shelf* — never how good it is, and never its topic |

Resources-pillar entries also need `scope` and `level`, and the `scope` value
must match the shelf: a `single` cannot sit on `courses-you-can-finish`.

**Vocabulary this project uses about itself.** A **pillar** is one of the three
reader-facing divisions — Tools, Resources, Opportunities. A **shelf** is one
JSON file under a pillar directory, holding the entries that answer the same
kind of question; `data/landscape-source/manifest.json` owns which shelves
exist and in what order. A **track** groups entries within one shelf.

## Adding a local explanatory entry

### Which site section

The documentation folders are site sections, not landscape pillars:

| Site section | Folder | What belongs there |
| --- | --- | --- |
| Start Here | `docs/start-here/` | Orientation, safety, and persona learning paths |
| Handbook | `docs/handbook/` | Durable concepts and safety principles |
| Tutorials | `docs/tutorials/` | Hub-written, tested, step-by-step activities |
| Skills | `docs/skills/` | Transferable practices, drills, and self-checks |
| Tools | `docs/tools/` | Software and infrastructure used to build, host, deploy, evaluate, or operate AI-assisted software |
| Resources | `docs/learn/` | Courses, research evidence, external guides, documentation, practice, forums, and media |
| Opportunities | `docs/opportunities/` | Access, training pathways, funding, programs, communities, and mentorship |
| Help | `docs/help/` | Troubleshooting and routes to human support |

Use a short kebab-case file name. For an external resource entry, use
[`docs/tools/editors/github-copilot.md`](./docs/tools/editors/github-copilot.md)
as the base exemplar and follow the schema and body structure below.
Hub-written tutorials and skills have different teaching templates and
should not be forced into the short external-entry shape.

A local entry in one of the three external-entry sections must also appear
exactly once in its `data/landscape-source/` shelf as a `kind: "hub"` card.
Regenerate `data/landscape.json`; the landscape validator then checks both
directions.

### Front-matter schema

Every entry starts with YAML front matter:

| Field | Required | Allowed values | Notes |
| --- | --- | --- | --- |
| `title` | yes | text | The resource name. |
| `sidebar_position` | yes | integer | Position within the site-section sidebar. |
| `sidebar_label` | when the title is too long for the rail | text | A shorter name for the sidebar only. The `title` stays the full one; this is the version a reader scans. |
| `toc_max_heading_level` | when the page's sections go below h3 | 4–6 | Lists the deeper headings in "On this page", so a keyboard reader can reach each one by its link (the full path's ten steps are h4). |
| `description` | yes | text | One-line plain-language summary, ends with a period. |
| `level` | yes | `newcomer` \| `intermediate` \| `advanced` | Exactly one. |
| `language` | yes | text | Human-readable language(s), e.g. `English` or `English + 20 other languages`. |
| `language_codes` | when exact non-English learning content is verified | inline BCP-47 list, e.g. `[en, es, pt-BR]` | Languages in which the lessons, course, or program itself exists. Do not count a translated menu, subtitles alone, or an AI tool merely accepting prompts in that language. Omit vague provider claims such as “multilingual” until an official source names the languages. |
| `cost` | yes | `free` \| `free-tier` \| `freemium` \| `student` \| `paid` \| `unknown` | Be honest — use `unknown` when the official source does not settle the cost. |
| `cost_source` | when `source` does not substantiate the cost claim | official HTTPS URL | The exact official pricing, billing, or programme page used for the landscape card's Cost fact. |
| `cost_note` | when a free-to-read page costs money to run (paid API credit, a card for a cloud account) | one line, 140 characters or fewer, `cost: free` only | Printed beside "Free" on the /learning card so free-to-read never reads as free-to-run. |
| `paid_reference` | paid entries under `docs/tools/` only | `true` | A narrow catalog exception for a category-defining tool with no free route. Its body must use `## Why a paid reference is included`, explain why omission would mislead, and name a free alternative. |
| `access` | yes for external resources | 1–3 sentences | The concrete route in: account, region, installation, and cheapest legitimate option. For a free resource, say how to open it and whether an account is needed. |
| `source` | yes for external resources | URL | The resource's canonical URL. Omit for guides we wrote ourselves. |
| `homepage` | when `source` is a help or FAQ page about the thing rather than the thing | HTTPS URL | The product itself. The entry's "Open …" button and its map card open it; `source` stays the evidence, linked beside the check date (Gemini's source is a Google support answer). |
| `format` | yes for external resources | `video` \| `reading` \| `interactive` \| `mixed` \| `unknown` | What the learner mainly does. Use `mixed` only when no single mode is honest, and `unknown` only when the official source does not say — not as a shortcut past checking. |
| `made_by` | yes for external resources | `university` \| `government` \| `nonprofit` \| `product-company` \| `commercial-publisher` \| `open-project` \| `individual` | Who is responsible for the resource. This is provenance, not an endorsement. Pick what the organisation *is*, not what the material is about: `product-company` makes and sells software, `commercial-publisher` sells the training itself, `open-project` is a community-run open-source project with no single owning company, `individual` is one named person. |
| `tags` | yes | see tag rules | `[<level>, <cost>, <topics...>]`. |
| `maturity` | yes for external resources | `established` \| `experimental` | `established` = widely adopted and stable; `experimental` = new or fast-changing (shown as "New & fast-moving"). Omit for guides we wrote ourselves. |
| `tutorial_status` | yes for hub-written tutorials | `established` \| `experimental` | `established` means every route the page claims was walked from a clean state on its stated device; `experimental` means the core mechanism ran but a named device or tool route still needs a walkthrough. |
| `last_checked` | yes for external resources | `YYYY-MM-DD` | The date someone last read the official site and confirmed the URL, cost, and access route (an agent's change request quotes each page). Update it whenever you re-verify. |
| `study_design` | yes under `docs/learn/research-evidence/` | `randomized-trial` \| `field-experiment` \| `deployment-study` \| `benchmark` | The mechanism that produced the evidence. Do not label an observational comparison as an experiment. |
| `publication_status` | yes under `docs/learn/research-evidence/` | `peer-reviewed` \| `preprint` | Verify this from the conference, journal, or paper record. A preprint that says “submitted” is still a preprint. |
| `study_population` | yes under `docs/learn/research-evidence/` | one-line text | State the people, tasks, or benchmark cases behind the result, including the usable sample size. |

Programs whose availability depends on a country, cohort, application, or
deadline also need structured access fields. These power the Opportunity
Navigator; do not hide the same facts only in prose.

| Field | Required for access-dependent programs | Allowed values | Notes |
| --- | --- | --- | --- |
| `access_region` | yes | plain text | Reader eligibility area. Name a country only when the official source establishes that readers there can use or apply; a provider, sponsor, office, server, or cloud region being there is not eligibility evidence. Write `Global` only when the official source confirms it. |
| `access_region_source` | when `source` does not substantiate the region claim | official HTTPS URL | The exact official page used for the card's Region fact. Do not point a jurisdiction claim at a generic app or homepage. |
| `access_countries` | when the provider publishes an exact list | inline country-or-territory list, e.g. `[Kenya, Nigeria]` | Exact reader-facing places used by the navigator. This explicit list is the only source of “Names your country” matches. Keep exclusions, infrastructure locations, and other caveats in `access_region` and the body; never add them to this list. Do not turn “global,” “international,” or an unnamed region into a place list. |
| `access_excluded_countries` | no — only explicit whole-route applicant-location bans | nonempty inline country-or-territory list | Officially excluded applicant locations, using the access source and check date; map-only equivalent: `access.excludedCountries`. Do not infer a complement of an inclusion list or encode citizenship, institution, affiliation, subnational, payment-only or partial-feature rules. Those remain in sourced prose. The list cannot contradict `access_countries`, including aliases. Excluded locations are omitted from country-filtered Navigator and Closing soon results; unfiltered browsing retains the route. |
| `access_audience` | no — only when the official source says who may apply; opportunity pages only | inline list from `anyone`, `students`, `young-people`, `recent-graduates`, `educators`, `researchers`, `startups`, `organisations`, `nonprofits`, `oss-maintainers`, `women-and-gender-minorities`, `public-servants` | Who can apply, as the provider states it (the list and each value's definition live in `plugins/lib/audience.js`). `anyone` means no status gate and stands alone; leave the field out rather than guess — absent means "not recorded", never "anyone". Feeds the Opportunity Navigator's "Who are you?" question, which the Navigator asks only once at least one route records an audience, and offers only the answers some route admits. A map-only row records the same list as `access.audience`. |
| `access_status` | yes | `open` \| `cohort` \| `deadline` \| `retired` \| `check` | Use `check` when the next window is not officially announced. |
| `access_account` | yes | `none` \| `free` \| `application` \| `unknown` | The smallest step required to enter. Use `unknown` when the official source does not settle it. |
| `access_account_source` | when `source` does not substantiate the account claim | official HTTPS URL | The exact official signup, eligibility, or access page used for the card's Access fact. |
| `access_deadline` | when fixed | plain text beginning with `YYYY-MM-DD` | The reader-facing official deadline. Add the published time and timezone when available; omit a guessed date. |
| `access_deadline_source` | when `source` does not substantiate the deadline claim | official HTTPS URL | The exact official application or announcement page used for the card's Deadline fact. |
| `access_deadline_utc` | when an exact cutoff time is published | ISO 8601 UTC, e.g. `2026-07-27T06:59:00Z` | Machine-readable instant used by the freshness report so a local calendar rollover does not close a still-open application. |

All entries in `docs/opportunities/free-training/` require these fields, even
when enrollment is continuously open.

### Country-table fields

These four feed the generated per-country tables on
`docs/learn/collections/free-training-in-your-country.md`. They are checked by
`node scripts/generate-learn-shelves.mjs --check`, which fails if the tables in
the page no longer match the front matter that produced them — so edit the
front matter and regenerate, never the table.

| Field | Required | Values | Notes |
| --- | --- | --- | --- |
| `country_shelf` | when the entry belongs in a country table | country name | The country the row files under. One country per entry. |
| `country_shelf_status` | with `country_shelf` | free text | What the reader would find today — `Open`, `Cohort`, or a sentence with the specific dates or gates. Write the caveat that matters, not a category. |
| `country_shelf_where` | with `country_shelf` | free text | Where the route runs: the institution, platform, or programme name. |
| `country_shelf_what` | when the row needs it | free text | What the learner actually gets, when the name does not make it obvious. |

### Tag rules

- The tag matching `level` and the tag matching `cost` are **mandatory**.
- Additionally include `student` when a student route exists, even if `cost` is something else.
- Topic tags (e.g. `tools`, `courses`, `prompting`) are optional — add any that fit.
- The full taxonomy lives in [`docs/tags.yml`](./docs/tags.yml). It is the
  **only** source of allowed tags: the build is configured with
  `onInlineTags: 'throw'`, so any tag not declared there **fails the build**.

### Body structure

External resource entries are normally 120–250 words total. They must take
their title from the front-matter
`title:` field and must **not** contain an inline `# H1` heading in the
body — this keeps the auto-rendered metadata card below the page title for
screen readers. One short intro paragraph (no `#` heading — the title
renders automatically), then these sections in order:

```markdown
## Why it's here

## How to get it affordably    <!-- required when not free; optional when free -->

## Good to know
```

Use `##` (h2) only; never skip heading levels.

A paid tool reference replaces `## Why it's here` with
`## Why a paid reference is included`. It must say that inclusion is not a
recommendation to pay and include a plainly labeled **Free alternative**.
Paid references are never prerequisites for the free guided path.

Research-evidence records use a stricter comparison shape instead:

```markdown
## Why it's here
## What it measured
## What it found
## What it cannot tell you
## Read next
```

The limitation section is required. An abstract's conclusion is not enough:
read the method and limitations, verify the publication status, and pair a
study with counter-evidence where the literature disagrees. Use the free full
paper as the access route; a paywalled abstract alone does not qualify.

### Style rules

- Plain, welcoming language a non-technical reader can follow; define jargon on first use.
- Short sentences. No hype. Honest about limits and costs. American spelling.
- **Vet before you author.** Every claim comes from the provider's own page, read while you write — not from memory, a search snippet, or another site's summary. That check is what `last_checked` records.
- Facts only. If you are unsure of a detail (price, limit, date, eligibility), write cautiously ("check the site for current details") instead of inventing specifics.
- **Never invent a quotation.** Quote only wording you fetched, and cite the page that actually carries it (Copilot Free's figures live on the billing page, not the plans page). Two fabricated quotes have been caught here, and one of them stated a tool's safety prompt more narrowly than the tool really does.
- Honest cost labeling: `free` means free forever with no payment, ever. If important features cost money, it is `freemium`, not free.
- Every external entry must document its concrete route in the `access` field. Every non-free entry must also explain the cheapest legitimate option in the "How to get it affordably" section.
- Descriptive link text — never "click here" or bare URLs.
- Handbook chapters and Skills stay durable: no dated prices or quota numbers there. Those figures belong in Tools and Opportunities entries, beside a `last_checked` date.

### Link and heading rules

These two break the build — or, worse, only the localized builds — rather
than merely reading badly, so they are worth stating on their own:

- **Internal links use bare content-root paths**: `skills/prompting-and-context.md`, not `/docs/skills/…` and not `../skills/…`. A relative link to a page that has, or may later gain, a translation breaks the localized builds; the site is English-only today, but bare paths are part of what keeps that locale removal reversible (see Languages below). Older files still contain `./sibling.md` and that is tolerated where it already works; new content uses bare paths. Do not convert links in bulk — fix one when it is broken or when you are editing that line anyway.
- **Never write a custom heading id.** `## Foo {#foo}` fails the build. Use plain `## Foo` and link to the anchor Docusaurus generates.

## Adding an Updates post

Updates posts live in `blog/` (published under `/updates` on the site).

- **File name:** `blog/YYYY-MM-DD-short-slug.md`.
- **Front matter:** `title`, `authors`, and `tags` at minimum.
- **Authors** must be declared in [`blog/authors.yml`](./blog/authors.yml) —
  inline authors fail the build (`onInlineAuthors: 'throw'`). Use the shared
  `hub` author or add yourself to `authors.yml` in the same PR.
- **Tags** must be declared in [`blog/tags.yml`](./blog/tags.yml) — note this
  is a separate, smaller taxonomy than the docs one. Unknown tags fail the build.
- **Truncate marker:** every post must contain `{/* truncate */}` on its own
  line after its opening paragraph. The build fails without it
  (`onUntruncatedBlogPosts: 'throw'`). Use exactly this MDX comment form —
  the HTML form `<!-- truncate -->` breaks the MDX build.

## Adding a hub-written tutorial

A tutorial promises "do these steps and observe this result." Use one of three
publication states; do not blur them:

- **Draft:** if nobody has executed the core steps end to end, it stays outside
  `docs/`. A plausible transcript is not enough.
- **Experimental:** the core mechanism and printed results have been executed,
  but at least one claimed device, operating system, provider, or current UI
  route still needs a clean-state walkthrough. Set
  `tutorial_status: experimental` and put a visible
  `> **Status: experimental...**` warning before the result line. Name exactly
  what ran and exactly what did not.
- **Established:** a maintainer walked every route the page claims from a clean
  state on its stated real device. Set `tutorial_status: established`. Do not
  remove the warning or change the field merely because the prose looks stable.

The validator requires a status on every tutorial and rejects an experimental
field without its warning, or an established field while the warning remains.

Tutorial maintainers can run `npm run audit:tutorial-contracts` for an
advisory evidence report covering goals, prerequisites, artifacts, observable
checks, recovery, next steps, and side-effect boundaries. Use `-- --verbose`
to see the cited line and excerpt for every facet. Content gaps are reported
without failing the command; malformed inputs and tool failures still fail.

- **No unexecuted core steps.** Experimental is permission to be precise about
  incomplete device coverage, not permission to publish code nobody ran.
- **Every printed output is real** — version strings, first-run messages, file paths, command output. Copy what your screen actually said; do not approximate it.
- **Walk the failure modes too.** Break one step on purpose (wrong folder, no network) and confirm the page's own recovery advice gets you out.
- **Check the prerequisite chain.** A named prerequisite must genuinely teach what the next page assumes; `fatal: not a git repository` at step 1 is the classic result of skipping this.
- **No screenshots and no pixel directions** ("the blue button, top right"). They go stale fastest and the next maintainer cannot re-verify them. Name what a control does instead.
- Record the operating system or browser, version, route, and date in the change
  that performs the walkthrough. If the tutorial carries `last_checked`, move
  it only after repeating the whole promise that date.

An honest empty slot beats a walkthrough that dies at step 4. If a draft
cannot be made true on your device, say so instead of shipping a hedged
version.

## Languages

This site is **English only**. It previously shipped partial Kiswahili and
Simplified Chinese locales under Docusaurus's fallback model, and the result was
backwards: the navigation pages were translated while most of the pages they
sent readers to were not. Maintaining it also cost a per-locale search index, a
translation-drift check, a Lunr-analyzer workaround, and a permanent review
queue.

**Do not add translated pages or an `i18n/` tree in a pull request.** If you
want to help non-English readers, the useful contributions are:

- **Entries for material written in another language.** These are first-class
  catalog content — see `docs/learn/collections/learn-in-your-language.md` and
  set the entry's `language:` field honestly.
- **Plainer English.** Shorter sentences, fewer idioms, and no
  culture-specific references help every reader, including machine translation.
- **Reporting where the browser-translation advice fails**, for example a page
  whose meaning breaks when translated.

If reinstating a locale is ever proposed, the removal was designed to be
reversible: the translations would be rewritten against the current pages,
`docs/` links already use the bare content-root paths a locale build requires,
and the reasoning to argue against is recorded in `README.md` and at the top of
`docusaurus.config.ts`.


## Accessibility checklist (every PR)

- [ ] All images have meaningful alt text (or empty `alt=""` if purely decorative).
- [ ] Heading levels are in order — no skipping from `##` to `####`.
- [ ] Link text is descriptive — never "click here" or a bare URL.
- [ ] Text and UI colors have sufficient contrast (WCAG AA) in light and dark mode.
- [ ] Any audio or video has captions or a transcript.
- [ ] Text drawn with `::before`/`::after` (tile names, stacked-table labels)
      was checked by eye in light AND dark: axe does not evaluate generated
      content, which is how 3,129 invisible dark-mode tile names once passed
      with 0 violations (`tests/e2e/dark-tile-names.spec.ts` measures them).

Two checks have **never been done** and no automated test replaces them: one
complete walk of the guided course with a desktop screen reader (NVDA, JAWS or
VoiceOver), and one with a phone screen reader (TalkBack or VoiceOver),
covering the editor/preview, code blocks, tables, status changes and dialogs.
If you can do either, record what you found in the pull request.

## Landscape admission and local curation

A landscape card is admitted when it has:

1. **Field relevance** — it materially maps AI-assisted software development
   or AI-application engineering as a tool, learning resource, or opportunity.
2. **A stable identity** — it represents a distinct product, program, or
   resource rather than a feature, duplicate alias, search result, or
   short-lived child listing.
3. **Official evidence** — every published cost, eligibility, lifecycle,
   licence, and access fact points to the first-party page read and the date it
   was checked.
4. **An honest cost** — use the current landscape vocabulary, including
   `unknown` when the official evidence does not settle the answer.
5. **Plain factual language** — no rankings, quality scores, copied vendor
   marketing, or implied endorsement.

Commercial or paid items can belong on the landscape. A free route is **not**
an admission requirement for this field reference.

A local explanatory or curated guide has an additional, narrower bar. It must
be safe and legitimate, plainly written, and document the cheapest legitimate
route when one exists. The `paid_reference` exception and its required free
alternative apply only to paid tool pages under `docs/tools/`; they do not
limit map-only landscape cards. Likewise, the hub's free-route constraints
govern its guided paths and curated local recommendations, not whether a
field-relevant item can appear in the reference map.

## PR process

1. Fork the repository and create a branch from `main`. A content change (adding, updating, verifying, connecting, renaming or removing an entry) is a change request applied with `npm run hub -- apply`; see [`maintenance/README.md`](./maintenance/README.md).
2. Make your change. Run the full `npm run check` immediately before each
   commit, make no tracked edits afterward, and record the command's actual
   exit code in the pull request.
3. Open a pull request. The [pull request template](./.github/pull_request_template.md) asks for what a review actually needs: what changed, the official source you verified against, and the date you checked.
4. CI runs the same `npm run check` — the build fails on broken links and anchors, undeclared tags or authors, and untruncated blog posts — and, in parallel, the browser suite against a fresh build of the same commit (`.github/workflows/e2e.yml`).
5. A maintainer reviews against the bar below.

### The review bar

A change is merged when all of this holds. Anything unclear becomes one
question, not a rejection:

- The full `npm run check` was the last tracked-work step before the commit,
  and its actual exit code is recorded.
- Every new or changed claim traces to the provider's own page, and `last_checked` reflects the day its cited pages were actually read.
- A landscape change meets the field-reference admission rules; a local entry
  also meets the narrower curation rules above. The accessibility checklist
  holds.
- Nothing was normalized in passing — link style, heading style, or copy outside the change. Drive-by sweeps are the most common reason a PR here gets sent back.

Small PRs are easier to review — one entry per PR is perfect.

## Logos on the landscape map

Files in `static/logos/` are fetched by `scripts/fetch-logos.mjs`, reviewed by
a human, and recorded in `data/logos-manifest.json` (the review record —
files and rows must match, and the build fails when they drift). Logos
identify the products they belong to (nominative use); they remain trademarks
of their owners and are not covered by this repository's license. If you own
a mark and want it removed, open an issue, or ask privately through the
repository's [private reporting form](https://github.com/yueyueL/ai-coding-for-all/security/advisories/new)
(only the maintainers can read it; GitHub labels it for security reports, so
start the title with "Logo"): the file and its manifest row are deleted, and
the tile falls back to its shelf icon.

**No logo is fine.** A row without one draws its shelf's icon — a cap for a
course, a key for credits and access — on every map, so never add a
look-alike, a favicon or a generic image to fill the plate. The icon is data:
each group in `data/landscape-source/manifest.json` names one as `glyph`, and a
shelf whose group's icon would be wrong names its own (`"glyph": "book"` on
`resources/books.json`). Both must be drawn in `src/css/shelf-glyphs.css`, one
rule per icon; `validate:landscape` lists the names, and a new shelf inherits
its group's.

Several catalogue entries can legitimately share an owner mark (for example,
GitLab Duo CLI and GitLab Duo). Record that reviewed relationship once in
`data/logo-brand-aliases.json`; do not copy the same image under a second file
name and do not infer aliases from a hostname. Run `npm run audit:logos` to see
exact assets, reviewed brand aliases, intentional shelf-icon fallbacks, and the
remaining items that still need human review.
