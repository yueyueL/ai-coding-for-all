# Landscape source

Edit these shelf files, not `data/landscape.json`.

- `manifest.json` owns the three pillars, their groups, and shelf order.
- `tools/`, `resources/`, and `opportunities/` contain one JSON file per
  visible shelf.
- `kind: "hub"` points to an explanatory page already on this site.
- `kind: "map-only"` is a concise directory entry with its own evidence.
- Exact map-only learning-language and opportunity-access metadata is optional
  but evidence-bearing: on Resources or the two Opportunities shelves that teach
  (`sponsored-training` and `bootcamps-apprenticeships`) use `languageCodes`
  with `languageEvidence`, or (only in
  Opportunities) `access {region, countries, account, audience, url, checked}`
  with a `lifecycle`. These fields make directory-only routes available to the
  Language and Opportunity Navigators, and render as dated evidence rows on
  the entry's Landscape card.
- `nameLanguage` (optional, map-only, right after `name`) is the language the
  NAME is written in, as a code from `src/data/languageLabels.json`, for a
  non-Latin name that `src/lib/nameLanguage.ts` cannot settle from its script
  or its country domain: a mainland Chinese or Taiwanese provider on a generic
  host (`"zh-Hans"`, `"zh-Hant"`), a kanji-only Japanese title (`"ja"`), an
  Urdu name in Arabic script (`"ur"`). It marks only the name's non-Latin
  runs, so a screen reader announces them in that language. Leave it out when
  the name is Latin or the rules already settle it: `npm run
  test:name-language` fails when a recorded one would not take effect.
- `access.audience` (optional) is who may apply, as the block's own evidence
  states it, from the closed list in `plugins/lib/audience.js` (`anyone`,
  `students`, `young-people`, `recent-graduates`, `educators`, `researchers`,
  `startups`, `organisations`, `nonprofits`, `oss-maintainers`,
  `women-and-gender-minorities`, `public-servants`). `anyone` means no status
  gate and stands alone. Leave it out rather than guess: absent means "not
  recorded", and the Navigator's "Who are you?" question never shows such a
  row as a match.
- Treat `access.region` as reader eligibility evidence. Do not put a provider,
  sponsor, office, server, or cloud-region country there unless the official
  page also establishes that readers in that country can use or apply. Put
  provenance or infrastructure location in `facts` instead.
- `access.excludedCountries` (or `access_excluded_countries` on an authored
  page) is optional provider-confirmed whole-route applicant-location exclusion
  evidence. It uses the same access URL/date. Record only explicit location or
  residence bans, never inferred complements of a supported-country list.
  Citizenship, institution location, affiliation, subnational, payment-only and
  partial-feature restrictions stay in sourced prose. The Navigator and Closing
  soon omit these routes for the excluded location, while empty-query browsing
  keeps them. A global route with exclusions is not an unrestricted default
  recommendation. Positive and excluded country lists cannot contradict each
  other, including through the existing country aliases.
- `access.countries` is the only source for the navigator's exact “Names your
  country” group, and for the region tables of
  `docs/learn/collections/free-training-in-your-country.md` (each country is
  placed by `data/regions.json`; an unlisted country fails the generator).
  Include only provider-confirmed eligible countries or territories;
  exclusions and merely named locations belong in facts or scope prose, never
  in that list.

## A shelf key is a public address

A shelf's `key` appears in reader URLs — `/learning?kind=<key>`,
`/landscape#<pillar>-<key>` and `#shelf-group-<key>-<group>` — so renaming,
merging or splitting one away is treated like renaming a row id. Register the
old key in `data/retired-ids.json` under `shelves`, keyed `"<pillar>/<old>"`,
with `name` (the old label), `reason`, `removed` and `replacedBy:
"<pillar>/<new>"` (for a split, the half that kept the promise). Entries are
never deleted. `validate:landscape` refuses a live shelf that reuses a
registered key and a `replacedBy` that reaches no live shelf, and the pages
forward the old address: `/learning` maps `?kind=` to the new key, `/landscape`
moves `#<pillar>-<old>` to `#<pillar>-<new>`, and a section page moves
`#shelf-group-<old>-<g>` to the same group on the new shelf (or to its filter
bar when that group is gone). Renaming only the `label` changes no address.

So a clearer name is a change to the `label`, never to the key, and it is a
change request: `npm run hub -- new update --shelf <pillar>/<shelf> --label`
(human-directed; the current label goes in `expect`). `plan` lists every page
title, sidebar label, label table, test and fixture that still prints the old
label, so the copies are renamed in the same change. Moving a shelf to another
group of its pillar is the same operation with `--group`.

A group key is a public address too: `/landscape?pillar=<pillar>&group=<key>`
and `/landscape#<pillar>-<key>`. Groups, their labels, descriptions and glyphs,
the order of groups and the order of shelves are `manifest.json`'s, edited by
hand. Relabel a group freely; keep its key. If a group key must go, register
it in `data/retired-ids.json` under `groups`, keyed `"<pillar>/<old>"`, with
`name`, `reason`, `removed` and `replacedBy: "<pillar>/<live group>"`.
`validate:landscape` refuses a live group, or a shelf of the same pillar, that
reuses a registered key, and a `replacedBy` that reaches no live group of that
pillar.

Four more things fail loudly instead of silently, all before the build. The generator refuses a
key that repeats across pillars, equals a group key of its pillar, or is
reserved (`summaries`, `section-pages`, `filter`, or anything starting
`entry-` or `group-`). `npm run test:shelf-key-literals` lists every place the
code names a shelf by its key and the role it plays there
(`scripts/fixtures/shelf-key-literals.json`) — a rename that would switch a
role off fails there first. `validate:landscape` refuses a shelf that no docs
page renders in a `<ShelfLandscape>` (the build's own rule, in
`plugins/lib/shelf-mounts.js`), since such a shelf's rows have no evidence page
and no `#shelf-entry` address. And `data/track-exemptions.json` names each
exemption's shelf by key, checked against the row's current shelf, so a row
that moves has its reason re-read.

## Reader intents: what a group's `match` may ask

A shelf's `intents.groups` are saved queries, first match wins, and a
`match` may combine these clauses (all must hold): `track`, `level` and
`cost` (the row's value is one of a list); `topicsAny` and `topicsNone`
(any or none of a list of topics); and `topicsAnyFirst: {topics: [...], n}`
(one of the topics is among the row's FIRST `n` topics — what it is mainly
about, so order a row's topics by weight). Split a group by what finishing
costs with `cost` rather than inventing cost tracks. One matcher,
`plugins/lib/intent-match.js`, groups rows on the shelf page, in the chooser
and in both gates, so `validate:landscape` refuses an unknown clause or value,
a tracked row that no group's clauses admit, and a start its own group's
predicate places elsewhere — before the build.

## Before adding an entry, search by BRAND — not by URL

The duplicate check in `validate:landscape` keys on the homepage **host**, so it
catches `example.com` twice and misses the same offer listed under two
subdomains. That is not hypothetical: on 2026-08-20 NVIDIA's free hosted model
endpoints were added a second time as `build.nvidia.com` while
`nvidia-nim-free-tier` already described the same offer from
`developer.nvidia.com`. Nothing failed, because no host repeated.

So the URL check is not enough. Search the brand and read the hits first:

```sh
npm run landscape:find -- nvidia
```

A tightened mechanical gate was considered and rejected: grouping entries by
registrable domain produces 44 groups, and almost all are legitimately distinct
— every Apache project, every GitLab product, every `github.io` page. A gate
that fires mostly on correct rows teaches people to ignore it.

Two entries may share a brand. They may not describe the same offer twice.

Locate the authoritative shelf row for either kind without searching the
generated snapshot:

```sh
npm run landscape:find -- termux
npm run landscape:find -- elements-of-ai --json
```

After an edit, regenerate and verify the compatibility snapshot:

```sh
npm run landscape:generate
npm run landscape:check
```

The generator refuses orphan shelves, duplicate placements, and paths that do
not match their category and shelf keys. Repository-wide schema and identity
checks run later in `npm run validate:landscape` and `npm run check`.

See [CONTRIBUTING.md](../../CONTRIBUTING.md#landscape-first) for the evidence,
placement, retirement, and logo rules.

## Which pillar? Four rules for the seams

The three pillars are cut by offer shape: a Tool is a thing you use, a
Resource is a thing you study or look up, an Opportunity is a thing you
qualify for, apply to or join. Four seams between them kept leaking, so each
has a written rule (adopted 2026-11-11, from two independent reviews of the
taxonomy). Apply them before the shelf-level sections below.

1. **Product and offer.** A product is a Tools row. Its free tier, trial
   credit, student plan or grant is an Opportunities row. A paid product with
   no cheaper route is never an Opportunities row: a cloud that rents GPUs by
   the hour is on `hosted-inference-apis`, and a router with no free credit
   is on `model-gateways-routing`. The widely taught prepaid model APIs stay
   on `model-api-access` as the access half of their model's row, and their
   question says they are not free.
2. **A degree studied online is a course** with a credential track
   (`courses-you-can-finish`, `credential-programmes`), not an Opportunity.
   Money for a degree is a scholarship, on `funding-grants`.
3. **A platform limited to one country's residents goes on
   `sponsored-training`** (`public-learning-platforms`), where it can carry
   `access.countries` and appear in the country guide. Any other platform is
   Resources (`learning-platforms`), however national its publisher.
4. **Memory.** Memory for a coding agent you already run (Claude Code,
   Cursor, an MCP client) is `developer-memory` on `code-knowledge-maintenance`.
   Memory you build into your own application is `agent-memory`. A backend
   that serves both goes by what its own documentation leads with.

The same test settles a place to ask: a forum, chat server or mailing list
that anyone joins with a free account is a Resource (`forums-qa`); a
community with a membership step, a waitlist or an application is an
Opportunity (`communities-networks`).

## Which learning shelf does this go on?

Four questions, in order. Stop at the first one that answers. Rules 1 and 2
were decided 2026-09-12 after opening 37 boundary sources. Rule 3 was
replaced 2026-09-24: the old test ("an order AND something to do") was never
re-applied to the class shelf, and a 24-row sample found 15 class rows that
passed it and 13 course rows that failed it. 118 rows moved under the new one.

1. **Does it hold many separate things, each of which finishes on its own?**
   A platform, an academy, a MOOC portal, a university's OER index. The test is
   the *finish*: if each item ends separately — its own last lesson, its own
   badge — it is a catalogue. If the parts only end together, it is not.
   → `learning-platforms` ("Course platforms & academies"),
   `scope: catalog`.
2. **Is it one artifact?** One deck, one video, one notebook, one page, one
   essay, however many slides it runs and whatever its own title calls it. A
   single lesson may contain exercises and still be one lesson.
   → `single-lessons-and-material` ("Single lessons, talks & essays"),
   `scope: single`.
3. **Was it built for learners outside the room?** Yes if either holds:
   (a) the publisher offers it to anyone *as a course* — a MOOC, a self-paced
   or open curriculum, a public auditor route; or (b) an outsider can get
   something *checked* — an autograder, quizzes with feedback, a certificate,
   a reviewer, a cohort. Yes → `courses-you-can-finish`, `scope: course`.
4. **Otherwise it is a taught class's published material** — slides,
   recordings, notes, often the assignments — whether or not the assignments
   are posted. → `university-class-materials` ("University class
   materials", `scope: course`). Material that is neither a course nor a class goes to the shelf
   that fits its shape.

**Enrolment is not one of the four questions, and it never decides the shelf.**
Nor does the publisher: "from a university", "from my government" and "not
from a vendor" are answered by `madeBy`, a filter, never by a shelf or a
track. A university that runs a public auditor route with autograders has
published a course — Berkeley CS 188 stays on the courses shelf. A university
that posts a term's lectures, labs and past exams has published a class — EPFL
CS-433 sits on the class shelf with its labs recorded in the track
(`lectures-and-assignments`). A company that publishes one deck has published
a lesson.

**Tracks say what the thing is, never who made it.** On the courses shelf the
track is what the course asks of you (`self-paced-courses`, `project-paths`,
`short-courses`, `live-courses`, `credential-programmes`, `product-courses`,
`teacher-courses`). `product-courses` has one test: would the skill still be
useful if you never used this company's product? If not, it is a product
course; Microsoft's and Hugging Face's field-wide curricula are self-paced
courses. On the platforms shelf the track is what the place does
(`online-academies` teach their own courses, `product-academies` teach one
product, `mooc-platforms` host other institutions' courses,
`course-directories` point elsewhere, `open-courseware` archives past classes,
`young-learners-and-classrooms`, `teacher-kits`, `certification-exams`). On
the class shelf the track is what the class published
(`lectures-and-assignments`, `lectures-only`, `seminar-readings`); its routes
group by subject with `topicsAnyFirst`, so order a class's topics by weight.
On the single-lesson shelf, an argument or working method from a practitioner
is an `essays` row, not a written lesson.

**Every live map-only Resources row carries `madeBy`**, and
validate-landscape refuses one without it (seeded and made required on
2026-09-24; hub rows take their page's `made_by`). Apply the decision test in
`plugins/lib/made-by.js`: who can relicense or take the material down. A
taught class's material posted on a professor's course site is `university`;
a course a person publishes on their own site or channel is `individual`.

**One pillar per offer shape.** A platform or course anyone can open and study
on belongs here, on Resources. A programme with an intake, an eligibility
check or an application — a bootcamp you apply to, a national scheme gated by
citizenship — belongs on Opportunities. A degree is not on that list: one
studied online is a course (rule 2 under "Which pillar?" above).

Four facts a source can offer independently, so check only the ones you need and
write down only those: whether you can **enrol**, whether anything is **graded**,
whether a **certificate** exists, and whether the **materials** are readable.
"No public enrolment" never implies "you cannot study it". "Free enrolment"
never implies the materials are visible — if you could not see them, say so
("materials are not viewable before enrolment") rather than describing contents
you did not open.

The boundary cases, and what the rule does with them:

| case | answer | worked example |
| --- | --- | --- |
| no enrolment, an outsider can get work checked | course | Berkeley CS 188 — Projects 0–5 with autograders, public |
| a term's lectures, labs and exams, nothing checked for outsiders | class, `lectures-and-assignments` | EPFL CS-433 — thirteen labs and past exams with solutions |
| a class's slides or videos only | class, `lectures-only` | a lecture playlist with graded work behind a campus login |
| a seminar: an intro deck and a paper list | class, `seminar-readings` | Heidelberg's process-reward-models seminar |
| enrolment, thin materials | course, recorded honestly | sign-up is free; say the materials were not viewable |
| a catalogue of courses | count the finishes | six MOOCs with six badges = catalogue; five modules with one certificate = course |
| a syllabus with no materials | class material | CS229 — "Course documents are only shared with Stanford University affiliates" |

## What level does a learning row get?

`newcomer`, `intermediate` or `advanced`: the lowest level the material is
written for. Newcomer needs no coding or AI background; intermediate assumes
you already program or know the field's basics; advanced is for specialists.
A catalogue, platform, channel, blog or forum that spans levels gets the level
where a learner would **start** with it: newcomer only when it has a real
beginner on-ramp (beginner courses, a "start here", newcomer-friendly
answers), intermediate when its material assumes you code, advanced when it is
research-grade. `varies` was retired on 2026-10-22 (380 rows re-levelled); an
old `/learning?level=varies` link opens every level with a one-line note.

## Cost words a learner reads

The six `cost` values are shared with Tools and Opportunities. /learning prints
two of them in a learner's words, after the glossary's own definitions:
`free-tier` is "Free, with paid extras" (a genuinely usable free part; money
buys a certificate, grading, live help or higher limits) and `freemium` is
"Free to start, then paid" (only a sample, a first part or a trial is free).
Choose between them by that test, not by the product's own marketing word.

## Which work-surface shelf does this go on?

For the Tools shelves under "AI assistants & coding agents" and "Check & maintain code".
Decided 2026-09-24, when the agent shelves held skill packs, frameworks and a
general LLM client beside the agents, and the security shelf held nineteen
different tools under one heading.

**Agents: where does the work run when you hand it a task?** On your
machine — a terminal, a desktop app, an IDE you run — it goes on
`terminal-desktop-agents` ("Coding agents on your computer"). In the
provider's sandbox, handing back a branch or pull request, it goes on
`remote-background-agents` ("Cloud agents that hand back a pull request"),
split by where you start the task: an issue in the code host or tracker you
already use (`issue-to-pr-agents`), or the service's own workspace
(`cloud-agent-workspaces`). A product with both goes by the surface its row
describes first.

**Always-on personal agents:** a continuing assistant with memory, a persistent
workspace and app/browser actions belongs on `personal-bots` ("Always-on
personal agents") when its evidence establishes a software-work use such as
researching a project, creating tools or maintaining artifacts. A consumer
chat, a terminal coding product and a personal bot from the same provider are
different offers. Give each the shelf matching the product being described;
general lifestyle automation alone is not a reason for admission.

**Around an agent**, four questions in order:

1. Is it an agent you give a task to? → the agents track.
2. Does it install into an agent you already run and change how it behaves
   (skills, hooks, plugins)? → `agent-skills-and-plugins`.
3. Does it launch and supervise several agents? → `multi-agent-workspaces`.
4. Is it a library or harness for building your own agent, or a general LLM
   client? → a stack shelf (`agent-application-frameworks`,
   `model-gateways-routing`), not a work surface.

A prompt pack you read and copy is a Resource (guides & cookbooks); one that
installs into the agent is a Tool.

**Checks: which failure does it catch first?** Security tools are grouped by
it — a secret, an unsafe pattern in code (or in a running app), a vulnerable
or malicious package, a CI or infrastructure misconfiguration, an unsigned
artifact or unsafe model file, or your own coding-agent and MCP setup.
Testing tools are grouped by the kind of check: tests you write, the cases
they miss, consistency before review, page audits, a browser an agent drives,
speed, or a hosted service. `accessible-input` holds only tools a person uses
to operate a computer; tools that check a product's accessibility are page
audits on the testing shelf.

## What a larger tile means

A larger tile is **Featured**: one of the strongest options to use, learn
from or follow within its stated category, chosen by an editor. Quality,
reliability, reputation, popularity and practical fit may all inform the
judgement. The site says "Featured" for it everywhere (it said "editors'
pick" until 2026-10-31); the field names below did not change.

Three fields carry it, and a tile is drawn large when `landmark` is present
— and only then:

| field | what it holds |
| --- | --- |
| `landmark` | one sentence: why this is a strong choice |
| `recommendedFor` | a phrase: for whom, or for what task |
| `landmarkReviewed` | ISO date the editorial judgement was last made |

`landmarkReviewed` is deliberately not one of the `checked` dates. A price
verified today does not make a recommendation current, and conflating the two
is how a stale endorsement looks fresh.

**A recommendation must be scoped.** "A strong choice" with no "for" is the
puffery the rules exist to stop. A demanding course can be an excellent option
for its intended audience and a poor one for a beginner; both are true, and the
scope is what lets you say so.

**Two good things can both be recommended.** Overlap is not a reason to suppress
one. LangGraph and LlamaIndex can both be recommended without either having to
"represent" the category; so can Semgrep and CodeQL.

**What is still refused**, and why:

- *Unscoped superlatives* — "the best", "world-class", "must-read", "the
  ultimate". No scope makes those checkable, so they are advertising.
- *A number as the reason* — "used by 40M developers" answers a different
  question. Adoption numbers belong in `adoption`, with the source and date
  that prove them. Popularity may inform a recommendation; it may not be one.
- *A recommendation on a retired row.* A tombstone cannot be recommended.

**A requirement is a label, not a disqualifier.** A Featured row can be paid,
advanced, GPU-bound, account- or phone-gated, or open only in some countries
or to some applicants. When it is, the sentence says so ("paid book", "the GPU
compute to finish is on you", "18+ and English only", "for bodies in the EU or
associated countries"), so a reader who cannot meet it passes over it. An
excellent resource is not left at ordinary size only because it does not suit
a beginner without a payment card.

**How to write one.**

- The sentence says what the Purpose line under it does not: the fit, the
  requirement, and the cost or access fact that decides whether a reader can
  use it. If it could replace the summary, rewrite it (the validator warns
  when 60% or more of its content words are the summary's).
- `recommendedFor` names a reader and a job, such as "Python learners
  checking AI-written functions", not the category ("Python test
  automation"). At least five words; the validator refuses fewer.
- No fame, follower or popularity claims, and no number offered as the
  reason. A number that is a gate or a quota ("15 tasks a day", "$20 a
  month") is a fact, not a reason.
- On a shelf with intent groups, feature a row in a group that has none before
  featuring a second in a group that has one, and only where a clearly strong
  option exists — never a Featured row for its own sake. A group whose rows each
  serve one country or one language usually gets none: the reader's filter
  chooses there, not a Featured row.
- A Featured row tied to a date (an event, a cohort, an application window) is
  re-judged the day after it ends. `landmarkReviewed` is set only when the
  row's evidence was actually re-read, never as a restamp.

**Size says Featured, and nothing else.** Two other signals sit beside it
and never change a tile's size (owner's decision, 2026-10-31: editorial
significance and published usage numbers are not equivalent):

- **Widely used** is the `adoption` field: a published usage number over its
  signal's floor, with the page it comes from and the day we checked it
  (`validate-landscape.mjs` refuses one without both). The site prints the
  words "Widely used" only beside that number and its source — on the card,
  on a Directory or search row, and in the "Widely used" filter. No row is
  called widely used without it, and the number never draws a tile larger.
- **Suggested starting point** is a shelf question's authored `starts`
  (`intents.groups[].starts`): recommended for that question, and said in
  its context — the card ("Suggested starting point for “…”"), the shelf's
  route chooser, the Navigators' panels — never by size. A Featured row's
  `recommendedFor` makes it a suggested starting point for that reader too,
  which is how the Landscape's "Start here" view lists it.

**Ordinary size means not selected, not poor quality.** The caps are real —
per shelf `min(6, max(ceil(n/10), floor))`, where the floor is 3 on a shelf of
12 or more live rows, 2 on one of 6 to 11 and 1 below that, raised to at most
8 on a shelf of 150 or more live rows, where the two extra places go to
reader-question groups that have no Featured row (`landmarkCapFor` in
`scripts/validate-landscape.mjs`); and 5% of live entries overall — so being
left at ordinary size is often just the cap binding.

## Which access shelf does this go on?

Two Opportunities groups hold access. "Free model & compute access" is cut by
what you get: a model API, a cloud machine or GPU time, research computing.
"Plans for students, teachers, open source & startups" is cut by who you are
when you claim: the claim is the status. Inside a shelf, who may apply is
still recorded on the row (`access.audience`), not turned into more shelves.
Placement rules, adopted 2026-09-24; the two groups were one, "Credits &
access", until 2026-11-11:

- **Supercomputers & research computing** (`research-computing`): you get
  compute by submitting a project for review, and the applicant must belong to
  an academic, research or public body (national systems sometimes admit a
  registered in-country company). A sign-up-and-use route stays on
  **Free cloud, notebooks & GPU time** (`cloud-compute-gpu`) even if it names
  students. National systems are tracked by where you apply
  (`national-hpc-europe`, `-asia-pacific`, `-americas`, `-africa-middle-east`).
- **Student offers** (`student-programmes`): proof of current
  enrolment is the claim. Internships and early-career roles are placements,
  on Fellowships, internships & mentoring. Scholarships and funded places go
  to Scholarships, grants & funding, competitions to Competitions, whoever
  may apply.
- **For teachers & classrooms** (`educator-programmes`): a teacher or a
  school is the claim.
- **Free plans for open source & nonprofits** (`developer-memberships`): a free
  or cheaper plan of a product because the project is open source, the use is
  personal or non-commercial, the organisation is a nonprofit, or it is a
  developer sandbox. Membership of a society or foundation goes to
  Communities.
- **Credits for startups & research labs** (`startup-research-credits`): credit
  against a bill, grouped by who applies (startup, research lab, nonprofit),
  then by the bill. Compute for research goes to Supercomputers & research
  computing.

A group's question must be true of every row in it. When a card, an
application or an affiliation is needed by more than a third of a group's
rows, its hint says so.
