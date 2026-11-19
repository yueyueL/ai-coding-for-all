# People Landscape avatars

Reviewed 80-pixel WebP thumbnails for `/people` live in
`static/people-avatars/`. The colored monogram is the last-resort fallback,
not the default. This folder holds the maintainer records behind them, kept
out of `static/` because Docusaurus publishes everything there as it is. On
2026-10-16 these notes, the contact sheet and the fetch report were all
served under `/people-avatars/` on the live site, linked from nowhere; they
moved here the next day, and `npm run audit:avatars` now refuses anything but
an image in `static/people-avatars/`.

- One image per person with an official identity, named `{id}.webp`, matching
  `data/people.json`.
- Fetched by a maintainer (`node scripts/fetch-people-avatars.mjs`) from a
  profile the person or their publishing platform controls. Never from Google
  Images, scrapers, fan pages, X, or YouTube.
- The images remain copyright of their owners. They are **not** covered by
  this repository's license. A removal request is honored by deleting the
  file and the four `avatar*` fields on that person, and holding the id in
  `do-not-assign.txt` with a neutral comment so the next run does not assign
  it again; the tile falls back to the monogram. Ask in an issue, or
  privately through the repository's private reporting form, as
  [Report a problem](../../docs/help/report-a-problem.md#where-to-send-it)
  describes (start the title with "Listing").

What is here:

- `identity-exceptions.tsv` — why a GitHub account is that person when they
  do not list it themselves; read by `npm run audit:avatars`.
- `blocked-sources.txt` and `do-not-assign.txt` — image URLs never to use
  again, and people held on the monogram; read by the fetch script.
- `qa-reversions.txt` — the reverts a review decided, and why.
- `RESEARCH.md` — the research behind the policy.

Two files are generated locally and never committed (see `.gitignore`):
`fetch-results.json`, the fetch script's run report, and `contact-sheet.html`,
the visual audit that `npm run avatars:sheet` builds. Open the contact sheet
from your checkout.
