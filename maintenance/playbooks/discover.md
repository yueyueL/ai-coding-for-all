# Playbook: discover — what verified, useful thing is missing?

For worklist tasks in the `discover` area (`npm run hub -- worklist --area discover`), and for anything you find yourself. Add one record per change, or nothing.

| kind | What to look for |
| --- | --- |
| `learning-gap` | A course, guide, tutorial or book **specifically about** the named tool: free or low-cost, from its maker, a university, a recognised educator or the tool's own docs, with an official page that states cost and access. Add it on the right Resources shelf (`shelf_fields` lists them) with `about: ["<tool id>"]`. That one field connects it everywhere. |
| `audience-gap` | An opportunity whose official terms name this group, such as student offers, research credits or compute, grants, fellowships, educator programmes or open-source maintainer plans. Record `access.audience` from the provider's words only. |
| `watch-due` | A watched programme that now accepts applicants. Add it on the matching Opportunities shelf. (The worklist lists these tasks in the `verify` area; [verify.md](verify.md) says what to do when it has not launched yet.) |

How to add:
1. Find the official page, read it, and run `npm run hub -- duplicates --name "…" --url …` (an adapter's `check_duplicates` lookup). Most "new" things are already here under another name; a POSSIBLE verdict means read every record it lists.
2. Run `npm run hub -- fields <pillar>/<shelf>` (`shelf_fields`). Fill every required field from the official page. Leave out what the page does not say; never guess.
3. **Name:** carry the institution or publisher, for example "Intro to X (University of Y)".
4. **Summary:** 30-160 characters, ending with a period. Say what it is and who it is for, with no praise.
5. **Cost:** use the shelf's words honestly. `free` means free forever. Use `free-tier` when a certificate, grading or higher limits cost money. Use `unknown` (with `costNote`) when the page does not settle it.
6. **Dated evidence:** `costEvidence`, every `facts[]` entry, `access` and `lifecycleEvidence` each carry the URL you read and today's date. `evidence` gives a quote for each URL, and each `facts[]` entry carries its own `quote`: the words on its page that say what that fact says. From an unattended agent, a fact without one is refused; the quote stays in the proposal and is not written to the row.
7. **Shared domain:** if the site already has other rows, set `"sharesDomainWith": "auto"`. The tool fills in the list and a reviewer checks it.
8. **Opportunities** need `lifecycle` and `access {region, account, url, checked}`. `lifecycleDate` (for `deadline`/`closing`) is the last day anyone can submit.
9. **Tools** need an `assessment` on the `add` operation, separate from `row`. Fill the skeleton's use case, kind, support, closest alternatives, distinction and inclusion reason. Read installation/usage docs and maintenance or release evidence; quote official pages with the day read. Record uncertainty rather than treating a recent commit, stars or a free license as proof of maturity. `hub describe` prints this review for the reviewer. See [Inclusion and prominence](../rules.md#inclusion-and-prominence).

For a research batch, first triage candidates by the concrete visitor needs they fill. Compare existing entries before accepting another option. Keep a disposition and reason for rejected and deferred findings as well as accepted ones. Apply each candidate's own review; do not convert a search result list into a catalogue batch. An accepted entry remains part of the complete searchable directory; choosing Featured or a suggested starting point requires a separate editorial decision.

Do not add:
- something the provider has discontinued;
- a page behind a sign-in you could not read;
- a third-party copy of someone else's course;
- a product feature rather than a product;
- anything whose only evidence is not the provider's own.

When unsure, leave it for a person with what you found. That costs a reviewer a minute; a wrong row costs a reader much more.
