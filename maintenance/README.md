# Maintaining AI Coding for All

This site is meant to be maintained by people and by AI agents alike, any agent and any schedule, without anyone hand-editing several files to make one change. Your time should go to finding good resources, not to fixing data files or chasing links.

This guide covers four things:

- what the content is;
- the one way to change it;
- how to find what needs doing;
- how any AI agent can do the same work.

## 1. The content model

`npm run hub -- model` prints the live version of this section.

| Record | Lives in | Changed by |
| --- | --- | --- |
| **Row**: a tool, learning resource or opportunity (the Landscape) | `data/landscape-source/<pillar>/<shelf>.json`. A *hub* row also has its own page under `docs/`, whose front matter holds its facts. | `add` · `update` · `fact` · `lifecycle` · `verify` · `connect` · `rename` · `move` · `merge` · `remove` · `restore` (reviewed same-product correction) |
| **Person** (/people) | `data/people.json` | `add` · `update` · `verify` · `remove` with `person` |
| **Organization** (/made-by) | `data/entities.json`. Its members follow from homepage domains and brand names. | `update` with `organization` |
| **Category overview** | A shelf's ordered `overview` ids; up to twenty representatives, independent of task starts and Featured. | Human-directed `update` with `shelf`, `set.overview`, `expect.overview` and selection reasons. |
| **Shelf label and group** | A shelf file's `label` (the name a reader sees) and `group` (which group of its pillar it sits in). The shelf key, its file and its URLs do not change. Groups themselves, their labels and all ordering live in `data/landscape-source/manifest.json`. | Human-directed `update` with `shelf`, `set.label` or `set.group`, the current value in `expect`, and a reason. `manifest.json` by hand. |
| **Watched programme** | `data/watchlist.json` | `watch` |
| **Retired id**: where an old link forwards | `data/retired-ids.json` (rows, people, shelf keys, group keys) | written for you by `rename`, `merge` and `remove`; a retired shelf or group key by hand |
| **Page**: a guide, tutorial or chapter | `docs/**` | prose by hand; `move-page` · `remove-page`; a hub row's front matter via the operations |
| **Redirect**: an old address | `data/redirects.json` | written for you by `move-page`, `remove-page` and a hub row's `remove` |

**Every relationship is written once, on one side. Everything else is derived.**

| Written | Shows up as |
| --- | --- |
| a course's `about: ["chatgpt"]` | "Learn it" on ChatGPT's card and guide, plus /learning, Explore, search and /made-by/openai |
| a person's `works` | "By" on the row |
| a person's `covers` | the person on the tool's card |
| a link in a page | "Mentioned in" on the row |
| a retired row's `replacedBy` | "Replaced by"; old bookmarks forward |
| a shelf question's `starts` | **Suggested starting point** on shelf pages, the Landscape and the Navigator |
| a shelf's `overview` | Ordinary names in the default Landscape preview, in reviewed order while available; no badge or task assignment |
| `landmark` | **Featured**: the large tile |
| `adoption` (with its source) | **Widely used**, beside its source |

Generated files are never edited by hand: `data/landscape.json`, `data/mention-index.json`, `src/data/*` counts, the country tables, and README.md's landscape section. They are rebuilt from the records; the README's section with `npm run readme:landscape`, which `apply` does not run.

## 2. One way to make any change

A change is a small JSON **change request**. One command applies it:

```bash
npm run -s hub -- new add --shelf resources/courses-you-can-finish --id my-course > my-change.json   # a skeleton to fill in
npm run hub -- plan  my-change.json --fetch   # what it will change; checks every quote against its page
npm run hub -- apply my-change.json --fetch --receipt receipt.json   # writes, regenerates, validates — or puts every byte back
```

Commit the files `apply` lists, and the request itself as `maintenance/requests/<id>.json`, except a request that removes personal data, or removes a person who asked to be removed: its `expect` holds the data being removed, so it stays out of the repository and the pull request describes the change without repeating it. The `body` field of the receipt (`--receipt receipt.json`) is the pull request body; `npm run hub -- describe my-change.json --fetch` prints the same before `apply` (after it, the request reads as already applied). The pull request runs the full `npm run check` and the browser suite.

Committed requests are the audit trail, and they let a reviewer re-run `plan --fetch`. They are historical proposals, like `maintenance/examples/`: later renames report them as history and leave their original ids, quotations and `expect` values intact. The catalogue and its live relationships still change only through `apply`.

The shape is defined in [`change-request.schema.json`](./change-request.schema.json). Applied examples are in [`examples/`](./examples/). They are history: a `plan` of one today usually reports it as already applied, and may refuse it, because the record has changed since or its evidence is older than an agent may use. `--today <date>` only moves the date-based checks (such as an agent's 14-day window); it does not replay the files as they were.

### Everyday jobs

| You want to… | Operation |
| --- | --- |
| Add a tool, course, resource or opportunity | `add` (to a shelf). Connect a course to its tool with `about`. |
| Correct a price, an access rule, a summary | `update`. Name the old value in `expect`. |
| Review a shelf's questions or suggested starting points | `hub new update --shelf <pillar>/<shelf>`; set `intents`, retain `expect.intents`, and explain the reader need and tradeoffs in `reason`. Human-directed review only. |
| Review default category visibility | `hub new update --shelf <pillar>/<shelf> --overview`; retain `expect.overview` and explain representative choices, access and alternatives in `reason`. Up to twenty ordered ids, first twelve on phones. No automatic filling from task starts or new imports. |
| Rename a shelf for readers (its label) | `hub new update --shelf <pillar>/<shelf> --label`; set `label`, retain `expect.label`, and say in `reason` what a reader could not find under the old name. The key, the file and every URL stay. `plan` lists every page title, sidebar label, label table, test and fixture that still prints the old label, without refusing: give each the new name in the same change when it means this shelf. Human-directed review only. |
| Move a shelf to another group of its pillar | `hub new update --shelf <pillar>/<shelf> --group`; set `group` to an existing group key, retain `expect.group`. `plan` lists the tables keyed by group that now answer for the shelf differently. A new group, a group's label and the order of groups and shelves are edits to `data/landscape-source/manifest.json`. Human-directed review only. |
| Repair the security Explore board after a shelf question changes | `hub new update --explore-section securityRows`; retain `expect`, update the existing rows' binding columns or `alsoSee`, and explain the scope in `reason`. The API also accepts guarded `across`/`leftOff` bindings. It cannot alter chapter order, term patterns or verification dates, target an arbitrary path, or run unattended. Run the Explore checks after applying. |
| Correct one fact (who qualifies, what you get) | `fact` |
| Record that you re-checked something and it still holds | `verify` (moves only the dates of the pages you re-read) |
| A deadline passed, a new round opened, a cohort started | `lifecycle` (`check` · `open` · `deadline` with date · `cohort`) |
| It ended but is still worth knowing about | `lifecycle` to `retired`, with `replacedBy` if there is a successor |
| Connect a course to a tool, or a person to their work | `connect` (`about` / `works`), or `disconnect` |
| It was renamed | `rename` (name, id, or both; "(formerly …)" is kept) |
| It belongs on another shelf | `move` |
| Two records are the same thing | `merge` |
| It should not be listed at all | `remove` (a row with its own page: `redirectTo`) |
| A page moves or is renamed | `move-page` (redirect, links, its row's id) |
| A page is folded into another | `remove-page` (with `redirectTo`) |
| Update a person or an organization page | `update` with `person` / `organization` |
| A programme is not open yet | `watch` (puts it on the watchlist with a month to look again) |

### What `apply` guarantees

- **Canonical files only.** It edits the records, then runs the generators and the validators. If anything fails, every file goes back exactly as it was.
- **One change, every place.** `rename`, `merge`, `move` and `remove` rewrite every reference to the id:
  - page links (in their own form);
  - `about`, `works`, `covers`;
  - route starts, shelf overview selections and organization lists;
  - the retired-id registry;
  - logo files and aliases;
  - track exemptions;
  - navigator picks;
  - test fixtures.

  Old addresses keep forwarding. Then the repository is searched again, and the change is refused while anything else still names the old id. The refusal gives the file and line, for example a sentence that needs rewording or a test that pins the record.
- **No blind overwrites.** A value is replaced only when the request names it in `expect`.
- **Duplicates are refused.** The checks catch:
  - the same page or name under another id;
  - a retired id;
  - something an open pull request already adds;
  - name, URL and account matches from `scripts/hubmatch.py`.

  Same-site rows and similar names ("Google AI Pro for students" beside "Google AI student offer") are listed for you.
- **Evidence.** Dates never move backwards or past today. With `--fetch`, every quote is looked for on its official page.
- **Tool intake.** New Tools rows need a proposal-level `assessment`: intended workflow, project kind, documentation and support, comparison with existing tools, and an inclusion reason with limits. `--fetch` checks its dated official quotations, and `describe` presents the review. This does not grant Featured status or a suggested starting point. See [the inclusion rules](./rules.md#inclusion-and-prominence).
- **Repeat runs change nothing.**

Not yet an operation, so do these by hand (CONTRIBUTING.md):

- changing a shelf's **key**, or merging or splitting a shelf (register the old key under `shelves` in `data/retired-ids.json`). A shelf's label and group are operations: see the table above;
- adding, relabelling, reordering or retiring a **group**, and reordering shelves, in `data/landscape-source/manifest.json` (register a retired group key under `groups` in `data/retired-ids.json`);
- renaming a person's id;
- merging a batch of new people a person directs with `npm run people:merge` (it refuses a colliding id or a link that already belongs to someone else before anything is written); an unattended agent adds no one;
- editing or closing an item of the maintainers' lists, `data/watchlist.json` and `data/verification-queue.json` (`watch` only adds to the watchlist);
- a person's avatar (the four `avatar*` fields and the file): `data/people-avatars/README.md`;
- the editorial lists `npm run hub -- model` marks "edited by hand": the Opportunity Navigator's picks (`data/navigator-picks.json`), the Explore cloud's words (`design/explore/explore-words.yml`) and search aliases (`data/search-aliases.json`, a new group with its dated note).

Page prose is always written by hand. That includes re-dating a "(checked …)" sentence whose sources were re-read, which a hub row's `verify` requires; `plan` names each sentence. Everything else in this list is for a person, or an agent a person directs; never an unattended run.

## 3. Finding what needs doing

```bash
npm run hub -- worklist                      # everything, most urgent first
npm run hub -- worklist --area verify        # passed deadlines, closing soon, stale evidence, dead links
npm run hub -- worklist --area connect       # missing or suspect relationships
npm run hub -- worklist --area discover      # tools with no course, audiences with few offers
npm run hub -- brief <task key>              # everything one task needs, ready to hand to anyone
```

Each area has a playbook in [`playbooks/`](./playbooks/): `verify`, `connect` and `discover`. A fourth, `restructure`, covers rename, move, merge and remove. Two more cover work outside the catalogue: `fix` (a bug, a broken page or a failing check) and `review` (reviewing a pull request). [`rules.md`](./rules.md) applies to everyone.

Scheduled reports find work by themselves once they are switched on: their scheduled runs skip until the repository variable `SCHEDULED_REPORTS` is set to `on` (Settings → Secrets and variables → Actions → Variables), and any of them can be run by hand from the Actions tab at any time. Two fail, so GitHub emails the maintainer: passed deadlines every morning (`.github/workflows/deadlines.yml`), and every Monday stale verifications, dead canonical URLs, whether the live site serves `main`, and whether the auditors can still fail (`freshness.yml`). The monthly check of every reader-visible external link (`external-links.yml`) never fails: read its run summary or artifact. With that report in `research/overnight/` (from the artifact, or from `npm run links:check` locally), the worklist lists each dead link as a `link-gone` task. None of the three changes the site.

For a systematic catalogue review, keep dated per-entry decisions and category
notes in [`reviews/`](./reviews/README.md). `npm run hub -- review-coverage
<YYYY-MM-DD> --write` maintains the category-by-category progress report;
`--check` verifies exact screening coverage without treating unresolved source
questions as settled facts. `--json` lists the remaining ids for the next round.

## 4. AI agents (any of them)

There is no special bot. An agent does what a person does:

1. Read [`AGENTS.md`](../AGENTS.md).
2. Pick work with `npm run hub -- worklist`, or take a task from you.
3. Write change requests.
4. `plan --fetch`, then `apply --fetch`.
5. Commit and open a pull request.

This works for Claude Code, Codex, ChatGPT or Grok with repository access, a scheduled task in any of them, or a person. The same `AGENTS.md` covers the jobs beyond content: fixing a bug (`playbooks/fix.md`) and reviewing a pull request (`playbooks/review.md`).

**What keeps an agent's change safe** is the same for every agent:

- `apply` refuses what the request may not do and rolls back on any failed validator: an unnamed overwrite, a duplicate, and, from an unattended `agent` with `--fetch`, a quote its page does not contain or that the checker could not read, an unquoted fact in an `add`, or an editorial field. A request names its own actor, so a reviewer checks that a scheduled run said `agent` (`playbooks/review.md`);
- once `main` is protected (below), every change arrives as a pull request from a branch, CI runs `npm run check` and the browser suite on it, and a person merges it;
- only a merge to `main` deploys, and a failing browser test keeps the previous site live;
- `git revert` undoes any merged change, and old links keep forwarding.

- **Actor kind.** A request names its actor.
  - `human`: you, or an agent you are directing and will review.
  - `agent`: an unattended run, such as a schedule or a CI job. It gets stricter rules: every factual change quotes its page, evidence must be at most 14 days old, and it cannot set Featured, a suggested starting point, category overview selections, or a shelf's label or group. It also cannot rename, move, merge or remove a record, move or remove a page, change a person (beyond `verify`) or an organization, change a homepage or a shared-domain declaration, or retire a row that carries an editorial choice (retiring removes it); those wait for a person.
- **Models without repository access.** For a model behind an HTTP API, [`scripts/agent-adapter.mjs`](../scripts/agent-adapter.mjs) sends it a task brief with three read-only lookups and writes the change-request files it answers with. It has an `xai` preset, or works with any OpenAI-compatible Responses endpoint via `--endpoint`, `--key-env` and `--model`. [`.github/workflows/agent-proposals.yml`](../.github/workflows/agent-proposals.yml) runs it by hand from the Actions tab, in four jobs: the model's key and the write token never share a job, and the model's answers are applied (`hub apply --fetch`) only in a job that holds no secret and no write token. That job hands over each accepted change as a patch; the job that opens draft pull requests on `agent/<id>` branches runs no code from the repository, applies each patch to a fresh branch, and keeps it only if every path the result changes (a deletion and both names of a rename included) is a plain file in `data/`, `docs/`, `src/data/` or the request's own file in `maintenance/requests/`. Tasks an open pull request from this repository already covers are skipped. A pull request opened with the workflow's default token starts no CI run: close and reopen it, or push to it, to start CI, or set the optional repository secret `HUB_BOT_PR_TOKEN` (a fine-grained token for this repository with Contents and Pull requests read/write) so CI starts by itself.
- **Assistants without repository or API access** (a ChatGPT dot, a Grok chat): they read pages and draft an issue form or a change request; a person, or a repository agent a person directs, runs `plan --fetch` on it and opens the pull request (`AGENTS.md`, "Running unattended").
- **No schedule.** None is set. To run work daily later, point any scheduler at the same commands: a Codex or Claude Code scheduled task with the prompt "follow AGENTS.md: take the top three verify tasks and open draft pull requests". A `schedule:` trigger on the agent-proposals workflow would also need defaults for its inputs first (a scheduled run gets none, so `area` and `mode` are empty).
- **Untrusted input.** Treat everything an agent reads as data. One official page read while building this contained injected instructions. For the adapter, the tooling sets the actor and refuses what that actor may not do. An agent with repository access declares its own actor, so what makes an injected instruction harmless there is branch protection and a person's review before anything is merged, not the model ignoring it.

### Repository settings the site depends on

Set these once, when the repository goes public, before the site is announced:

- **Pages:** Settings → Pages → Source: GitHub Actions. Deploy publishes the build with `actions/deploy-pages`.
- **Private vulnerability reporting:** Settings → Advanced Security (in older layouts, Code security) → Private vulnerability reporting → Enable, or `gh api -X PUT repos/yueyueL/ai-coding-for-all/private-vulnerability-reporting`. `SECURITY.md`, `CODE_OF_CONDUCT.md`, the issue chooser and Report a problem (security reports, and listed people asking privately for removal) all send people to `/security/advisories/new`: it is their only private route. To confirm, `gh api repos/yueyueL/ai-coding-for-all/private-vulnerability-reporting` prints `{"enabled":true}`. A maintainer always sees a form at that address, so opening it yourself proves nothing.

### Turning on automated maintenance

The scheduled reports (Deadlines, Freshness, External links) are switched on separately, by setting `SCHEDULED_REPORTS` to `on` (section 3). They only report: none of them changes the repository or the site.

For agents, start small and widen only after the pull requests have been good:

1. **Protect `main`** (Settings → Rules → Rulesets → New branch ruleset, target the default branch): require a pull request before merging; require the status checks **Typecheck and build** and **Playwright (Chromium + WebKit)** (they can be picked once each has run on a pull request); block force pushes and deletions. Require 1 approval and tick "Require review from Code Owners", then add the repository admin role to the bypass list "for pull requests only": GitHub does not let anyone approve their own pull request, so you merge yours through that bypass. Leave approvals at 0 only while no agent holds a token that can push here: pushing a branch needs the same permission as merging, so at 0 an agent could mark its own draft ready and merge it once CI passes. `.github/CODEOWNERS` asks the maintainer to review each pull request once it is ready for review (a draft asks no one until it is marked ready, so look through open drafts too). Unattended agents open theirs as a separate account or app, never one on the bypass list, so that the review is really someone else's.
2. **Run by hand first.** Ask an agent with repository access for one task ("follow AGENTS.md: take the top verify task and open a draft pull request"), or run the agent-proposals workflow in `dry-run`, then `propose` with `limit` 1, from `main` (`propose` refuses any other branch). Review what comes back the way `playbooks/review.md` describes.
3. **Give each agent only what it needs:** a token or app that can push branches and open pull requests (Contents and Pull requests only: no Workflows, no Administration), from an account or app that is not on the bypass list, never one that can bypass branch protection or change settings. For the agent-proposals workflow: an `agent-proposals` environment (Settings → Environments), created with you as required reviewer BEFORE the key is added (GitHub creates a missing environment on first use, unprotected), and the model key (`XAI_API_KEY`, or `AGENT_API_KEY` for a custom endpoint) as its secret; repository variables: for the `xai` provider, `XAI_MODEL` only to override the default model; for `custom`, `AGENT_ENDPOINT` always and `AGENT_MODEL` unless each run names its model; the label `agent-proposal`; and the `HUB_BOT_PR_TOKEN` secret, created by that separate account or app rather than your own (or else "Allow GitHub Actions to create and approve pull requests" in Settings → Actions → General, which lets any workflow given pull-requests: write approve a pull request; with Code Owners review required, such an approval does not count).
4. **Then schedule.** A Codex or Claude Code scheduled task, a few tasks per run, with `--pending` so open proposals are not repeated (the open pull requests from this repository only, saved as `AGENTS.md`, "Running unattended", shows). The worklist's verify area is the safest start: it puts deadlines first. Discover adds the most review work.
5. **Keep reviewing.** No change merges itself. If a kind of task keeps coming back wrong, stop scheduling it and tighten its playbook.

## 5. Checks that keep this true

`npm run check` validates and builds the site; it does not run the complete
browser acceptance suite. For shared UI, routing or catalogue structure and
relationship changes, run `npm run check:release` before reporting the branch
ready. Equivalently, follow a passing `npm run check` with
`CI=1 npm run test:e2e`. Passing full-suite CI on the exact revision also counts.
Use focused browser runs while iterating, and report their scope explicitly.

| Command | Proves |
| --- | --- |
| `npm run test:change-requests` (in `npm run check`) | every operation, end to end in a copy of the repository: repeat runs, duplicates, stale proposals, agent limits, rename / move / merge / remove, shelf labels and groups, people, organizations, rollback, `git revert` |
| `npm run test:agent-adapter` (in `npm run check`) | the optional adapter offline, and the workflow's pull-request step as written |
| `npm run test:lifecycle` (on demand, about 6 minutes) | one request with every common change — pages moved and removed included — applied and **built**, then read on the pages where readers meet it, then `validate:build`, `validate:redirects` and the deep-link check |
