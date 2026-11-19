# Playbook: restructure — rename, move, merge, remove

Use this when a record's identity or place changes. Each case is one operation in a change request. The tool rewrites every reference the repository knows about (`npm run hub -- model` lists them) and refuses while anything else still names the old id. Old links and bookmarks keep working through `data/retired-ids.json`.

These operations are for a person, or an agent a person directs. The tool refuses them from an unattended agent (`actor.kind: "agent"`): leave the task for a person with what you found.

| What happened | Request | What the tool does for you |
| --- | --- | --- |
| A product or course was renamed | `{"op": "rename", "id": "x", "name": "New Name", "reason": "…"}` | Sets the name to "New Name (formerly Old Name)" (`"formerName": false` drops the old one). Rewrites every `/landscape?q=` link to the new name. On a hub row, it changes the page title. |
| Its id should change too | `{"op": "rename", "id": "x", "to": "y", "reason": "…"}` | Changes the id, and registers `x → y` so `#landscape-entry-x` bookmarks still land. Follows it in `about`, `works`, `covers`, route starts, organization lists, logo files (renaming the file), track exemptions, refusals, page links and test fixtures. |
| It belongs on another shelf | `{"op": "move", "id": "x", "to": "resources/guides-cookbooks", "track": "…", "reason": "…"}` | Moves the row and sets the new shelf's track. Drops it from the old shelf's route starts. Re-points `#shelf-entry-x` links to the page that shows the new shelf. |
| Two records are the same thing | `{"op": "merge", "id": "old", "into": "kept", "reason": "…"}` | Deletes `old`, registers `old → kept`, and moves every reference to `kept`, page links and fixtures included. Carry over any facts worth keeping first, with an `update` or `fact` operation on `kept`. |
| It should not be in the catalogue | `{"op": "remove", "id": "x", "reason": "…", "replacedBy": "y"?, "redirectTo": "/docs/…"?}` (a hub row needs `redirectTo` for its page) | Deletes the row and its logo, registers the id, and drops its relationships. It names each page sentence, test or brand logo group that needs a person's decision, and refuses until that is in the same request or commit. `replacedBy` only sets where old bookmarks forward. |
| A reviewed removal was mistaken | `{"op": "restore", "id": "x", "shelf": "tools/…", "fromRevision": "<40-character revision>", "expectRetired": {…}, "row": {…}, "reason": "…", "evidence": […], "assessment": {…}}` | Human-directed only. Reads the original map-only row from the canonical shelf at that fixed revision; requires the same id/name/homepage/added date and the exact registry entry without a successor. The corrected row passes ordinary add/intake checks; original logo metadata/file is restored without overwriting concurrent data. Does not restore relationships, Featured or starting points. Replaying identical restored content is a no-op. |
| It ended but still has reference value | `{"op": "lifecycle", "id": "x", "to": "retired", "replacedBy": "y"?, "note": "…", "evidence": {…}}` | Keeps the row on the map with a badge, takes it out of Featured and route starts, and keeps every link. |

## Shelves and groups

The catalogue's own structure changes the same way where a change request can carry it, and by hand in one file where it cannot.

| What happened | Request | What the tool does for you |
| --- | --- | --- |
| A shelf needs a clearer name | `{"op": "update", "shelf": "tools/agent-memory", "set": {"label": "Memory for agents you build"}, "expect": {"label": "Agent memory"}, "reason": "…"}` (`hub new update --shelf <pillar>/<shelf> --label`) | Sets the label. The key, the file, `/learning?kind=`, `/landscape#<pillar>-<key>` and every `#shelf-…` address stay, so nothing is retired or forwarded. `plan` lists every other place that still prints the old label — docs page titles, `sidebar_label`s and `_category_.json` labels that mirror the shelf, label tables in `src/`, tests and fixtures — by file and line, and does not refuse. A label is copied as text, so read each line: rename the ones that mean this shelf, in the same change. |
| A shelf belongs in another group | `{"op": "update", "shelf": "opportunities/fellowships-mentorships", "set": {"group": "funding-participation"}, "expect": {"group": "programmes-pathways"}, "reason": "…"}` (`--group`) | Sets the group, which must already be a group of the same pillar. `plan` names each table keyed by group (`plugins/lib/dated-windows.js`, `plugins/lib/navigator-need.js`, `data/explore/registry.json`) so you can check what now answers for the shelf, and says when `manifest.json` lists the shelf apart from its new neighbours. |

Both are human-directed only, one field per operation, and name the current value in `expect`.

By hand, in `data/landscape-source/manifest.json`: a new group (key, label, description and a `glyph` from `src/css/shelf-glyphs.css`), a group's label or description, the order of groups, and the order of shelves (`subcategories`). Then `npm run landscape:generate`. A group key is a public address (`/landscape?pillar=<pillar>&group=<key>`, `/landscape#<pillar>-<key>`): keep it when you relabel a group, and when one must go, register `"<pillar>/<old key>"` under `groups` in `data/retired-ids.json` with `name`, `reason`, `removed` and `replacedBy: "<pillar>/<live key>"`. `validate:landscape` refuses a live group or shelf that reuses a registered key and a `replacedBy` that reaches no live group of the same pillar.

## People and organizations

A **person** is changed the same way, naming `person` instead of `id`: `add`, `update`, `verify`, `remove`. An **organization** page (`/made-by/<slug>`) takes `update` with `organization`. Its members follow from homepage domains and brand names, so adding a row on the organization's site adds it to the page.

When a listed person asks to be removed, often through the private reporting form, a person makes the change (or an agent a person directs) with `remove` and `person`. Write the reason in neutral words, for example "Removed from the directory; not to be re-added without the maintainers." Never say who asked, why, or anything from their message. Keep that request out of `maintenance/requests/` and write the pull request body yourself, as `AGENTS.md` step 5 says. The retired id stays in `data/retired-ids.json`, which is what stops a later `add` from listing them again, and the old record stays in git history. A picture removed on request is also held in `data/people-avatars/do-not-assign.txt` with a neutral comment, so the next avatar run does not assign it again.

## Pages

A page moves, is renamed or is removed the same way:

| What happened | Request | What the tool does for you |
| --- | --- | --- |
| A page moves or gets a clearer file name | `{"op": "move-page", "page": "docs/tools/editors/x.md", "to": "docs/tools/agents/x.md", "reason": "…"}` | Writes it at the new path and deletes the old file. Forwards the old URL in `data/redirects.json`, and repoints any redirect that led to it. Rewrites every link to it in its own form (`/docs/…`, a content-root path, a relative path, a JSX `to=`) and makes the page's own relative links content-root paths. Follows it in the site config, Explore's words, shared-domain declarations and test fixtures. A hub row whose page it is follows, and a new file name renames the row's id as well. |
| A page is folded into another | `{"op": "remove-page", "page": "docs/…", "redirectTo": "/docs/…", "reason": "…"}` | Deletes it, forwards its URL, points links at the destination and lists each sentence to re-read. A row's page goes with the row: `remove` with `redirectTo`. |

The sidebar is generated from the folders, so a moved page appears in its new place on its own. A brand-new folder must also be registered in `src/pages/materials.tsx`; `validate:content` says so, and the change rolls back until it is.

Still by hand (CONTRIBUTING.md): changing a shelf's key, or merging or splitting a shelf (register the old key under `shelves` in `data/retired-ids.json`); the manifest edits above; and renaming a person's id.

## Before you submit

Restoration corrects the removal of the same product; it is not permission to reuse a retired id for an unrelated project. Run `new restore --id … --shelf …`, `duplicates`, and `fields`; quote current official documentation for the corrected role and include a new inclusion assessment. An ordinary `add` still refuses retired ids. If the original row had shared brand-logo membership, review that separately rather than copying an entire historical brand group over newer metadata.

`fromRevision` must be a commit in this repository's own history, which begins with its first public commit. A row removed before then cannot be restored this way: a person decides whether it comes back, as a new `add` under a new id.

1. `npm run hub -- plan <file>`. Read every change and warning it lists: page links rewritten, tests that pin the row, logo groups.
2. `npm run hub -- apply <file>`. It regenerates, validates and rolls back on failure.
3. `npm run check` runs the full gate, including the post-build deep-link check that reads every rewritten link.
