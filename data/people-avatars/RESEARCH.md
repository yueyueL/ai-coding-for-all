# People Landscape avatars

The prototype decision (keep local files, refuse X/YouTube hotlinks, circle in
the existing mark slot) is still the policy. **The directory is now fully
populated.** The visual audit is `contact-sheet.html`, which
`npm run avatars:sheet` builds locally.

---

Research and prototype, 2026-09-03. Answers the ten deliverable headings in
order. Every tested URL is real; temporary, signed, private, login-only, or
unstable URLs were rejected.

## 1. Critique of the current monogram design

The current tile is a 1.6rem coloured circle of initials, the name, and a
short platform mark (`YT`, `GH`, `X`, `Bili`). That design is doing three jobs
well:

- It is dense. Hundreds of people fit on one board without turning into
  portrait cards.
- It is honest. Initials are generated from the name, so they cannot rot, they
  cannot misidentify, and they cost nothing on a slow connection.
- It is even. Andrej Karpathy and an under-10k maintainer get the same visual
  weight. The page already refuses to rank people; a photograph next to one
  name and initials next to another *does* rank them by how famous their face
  is, unless the fallback is designed to look like the same object.

What it does poorly is recognition. `AK` next to “Andrej Karpathy” is
redundant for anyone who already knows the name, and useless for anyone who
knows the face from YouTube or X but not the spelling. CJK monograms (`阮`,
`李`) are better, because the family name *is* the recognition token, but a
Latin initial pair is a weak scan target: the hue wash is the only thing that
distinguishes one `J*` from another, and the hues are a hash, not a meaning.

The platform text marks (`YT`, `GH`) are more useful than they look. They
answer “where do I follow this person?” without opening the tile, which is
the second question the board exists for. They are also the part of the tile
that is currently harder to parse at a glance than a small brand glyph would
be — but see §6 and the platform-icon note at the end.

The no-photo rationale in `peopleFilter.ts` was not wrong. It named three
real failure modes: likeness (a face is not a product logo), URL rot, and
JS-off cost. A prototype that ignores those is not an improvement.

## 2. Whether real avatars are worth adding

**Not yet, not at scale. Yes, for a reviewed sample.**

On the 30-person prototype, a real avatar next to a well-known name is
clearly easier to recognise than `AK` / `SW` / `HL`. Karpathy, Simon
Willison, Chip Huyen, Hung-yi Lee, Tibo Sottiaux, Matt Pocock, Addy Osmani
are faces (or, for Julia Evans, a star) that people already have. That is
the point of the page.

The same 30 also show why this must not be rolled out blindly:

- Several official GitHub avatars are *not* faces: Julia Evans’s star,
  Clémentine Fourrier’s orange, 苏剑林’s parent-and-child silhouette,
  jojoldu’s bear. They are still the person’s chosen mark and they scan
  better than initials, but they are not “a photo of the person”.
- A full-body GitHub photo (tried, then dropped: Birgitta Böckeler) and a
  landscape illustration (Ahsen Khaliq) collapse to a coloured blob at
  26 pixels. Official is not the same as usable.
- A Snoopy drawing (Awni Hannun’s GitHub) is a third-party character. We
  did not ship it.
- X-only and YouTube-only people often have *no* source we are willing to
  use. Tibo is the exception that proves the rule: his X image is the one
  followers would recognise, and we still refused it. We used
  `github.com/tibo-openai` instead, which happens to be a photograph of him.
  The next Tibo may not have that.

Verdict: ship the compact local-avatar path for the sample. Keep the
monogram as the default and as the fallback. Do not populate the other ~492
people until a maintainer is looking at each file the way landscape logos
are looked at.

## 3. Recommended image-source priority

Improved from the example in the brief. GitHub moves above personal sites
because it is the only source with a documented, unauthenticated, square,
stable embedding URL. Personal-site “avatars” in this set were almost always
`og:image` banners or absent. X and YouTube drop off the allowed list.

1. **An explicitly supplied local file** (`avatarSource: local`). The person
   sent it, or a maintainer has their say-so. Highest trust, rarest.
2. **GitHub profile avatar** via the official public embedding URL
   `https://github.com/{username}.png?size=80`. Person-controlled, square,
   designed to be shown at small sizes, no API key, no signed query string.
   Reject identicons (the generated geometric default) and third-party
   copyrighted characters.
3. **Hugging Face user avatar** from the public Hub profile
   (`cdn-avatars.huggingface.co` URL published on the person’s own Hub
   page). Same shape of claim as GitHub: they uploaded it to the platform
   they publish on. Prefer GitHub when both exist, so one person has one
   picture.
4. **A photo on a page they control** — personal site, university faculty
   page, conference speaker page — *if* it is clearly the identity image
   (faculty portrait, author photo), not an `og:image` banner, not a
   favicon, not a photo from a blog post. Crop to a square headshot before
   commit. Hung-yi Lee’s NTU page is the working example.
5. **Bluesky public AT Protocol avatar**, only when 2–4 are missing. The
   AppView CDN URL is CID-addressed and public by design. Still a cache of
   a likeness; treat it like GitHub, not like a hotlink.
6. **The existing coloured monogram.** This is the default, not a last
   resort we are ashamed of. It is also the automatic fallback when a
   committed file 404s.

X/Twitter, YouTube, LinkedIn, Gravatar-via-unavatar, Google Images, and
fan-page copies are not on this list. See §4 and §9.

## 4. Copyright, privacy, technical considerations

The brief asked not to assume that a public profile image may be downloaded
and redistributed. That assumption is refused here. The tension with this
site’s landscape policy (“zero runtime external requests”, human-reviewed
local files) is real, and the prototype picks a side rather than pretending
both constraints are already satisfied.

**Hotlinking the official public avatar.** GitHub’s `github.com/{user}.png`
is *designed* for this and would always be current. It would also put a
runtime network dependency on every `/people` load, send readers’ IP
addresses to GitHub, break in countries where GitHub is slow or blocked,
and, with JavaScript off, download every in-HTML image a no-JS reader
scrolls into. At 30 images that is tolerable; at 522 it is the failure mode
the original monogram comment described. X and YouTube hotlinks are worse:
`pbs.twimg.com` paths contain a content hash that changes when the user
changes their picture, and YouTube `yt3.ggpht.com` URLs are not a public
embedding API. **Not used.**

**Caching / downloading into the repository.** This is redistribution of a
likeness. We do it only for a reviewed sample, only from a profile the
person or their publishing platform serves as their identity, only as an
80-pixel thumbnail, with the source URL recorded on the same person record,
and with a documented takedown: delete the file and the four fields. The
files are **not** covered by this repository’s license (same stance as
`data/logos-manifest.json`). GitHub’s own impersonation policy forbids
copying an avatar *to pretend to be that person*; identifying them in a
directory that links to their profiles is the opposite of that. Hugging Face
and Bluesky similarly license user content to the platform, not to us; we
are not claiming a licence, we are making a small nominative copy and will
remove it on request. **This is the prototype’s choice**, matching the
landscape logo loop: maintainer fetches, human reviews, commit file +
record, build stays network-free.

**An API-provided avatar.** GitHub’s REST `avatar_url` and
`github.com/{user}.png` are the same CDN. Hugging Face’s public user
overview returns `avatarUrl`. Bluesky’s public AppView returns `avatar`.
Using those APIs *at build time* is still a download. Using them *at page
load* is hotlinking. We used GitHub’s embedding URL as the *source* of a
maintainer fetch, not as a runtime `src`. We did not add API keys or a
fetch step to `npm run build`.

**An image from the person’s own site.** Highest legitimacy when it is
clearly their identity photo. In this sample, most personal sites had no
such image: Karpathy’s site has no portrait, Alex Albert’s has none, Logan
Kilpatrick’s has none, `og:image` values were social banners (already
refused for landscape logos). Hung-yi Lee’s faculty page
(`images/hyl.jpg`) is the exception, and even that was a 768×512 speaking
photo that had to be cropped to a headshot before it worked at 26 pixels.
**Used when GitHub is missing and the photo is actually a portrait.**

**Keeping the monogram.** Still the right answer for anyone without a
source on the list above, for anyone whose official avatar is unscannable
at 26 pixels, and for anyone whose only picture lives on X, YouTube, or
LinkedIn. Tibo would have been a monogram if `github.com/tibo-openai` had
not existed.

Privacy: we do not use login-only pages (LinkedIn), we do not scrape, and
we do not infer a GitHub user from a display name. Tibo’s GitHub was found
by searching his full name against a public GitHub profile titled
“Thibault Sottiaux”, not by guessing. It is recorded as the avatar source
and is **not** added as a `links.github` (that would be a different, higher
bar: a place we tell readers to follow him).

## 5. Proposed data schema

One canonical entry in `data/people.json`. Four optional fields, all present
or all absent:

| field | meaning |
| --- | --- |
| `avatar` | Local path `/people-avatars/{id}.png` or `.jpg`. The only thing the page reads. |
| `avatarSource` | Closed set: `github` \| `huggingface` \| `bluesky` \| `site` \| `local`. |
| `avatarSourceUrl` | The official https URL the file was taken from. |
| `avatarChecked` | ISO date the file was reviewed. Separate from `checked` because a bio can be current while a picture is a year old. |

`avatarChecked` is the one field that could have been dropped (`checked`
already exists). It stayed because landscape logos already distinguish
`fetchedAt` from the rest of the entry, and because an avatar can rot
without the rest of the card being stale.

What we did not add: a sidecar manifest (that would be a second place to
edit), a runtime URL, a list of candidate sources, or an auto-derived
GitHub username.

## 6. Proposed visual design

**Circular avatars in the existing 1.6rem mark slot.** Not rounded-square,
not a new card.

- Names stay the main information. The mark is 26×26 CSS pixels, `flex: 0 0
  auto`, with `width`/`height` attributes so a late image cannot shift the
  name.
- Circles match the current monogram, so a board that is 30 photos and 492
  initials still looks like one landscape. Rounded-square would make people
  look like `/landscape` product tiles, which this page is deliberately
  not.
- `object-fit: cover` handles GitHub squares and the cropped faculty
  photo. A 1px border keeps a pale photo visible on a pale tile, in both
  themes.
- `loading="lazy"` and `decoding="async"`. Native lazy-load works without
  JavaScript in current browsers; a no-JS reader who never scrolls past
  the first groups does not download the rest.
- `onError` → `personMarkForRender(person, failedSrc)` → the same
  monogram. Same pattern as landscape logos.
- The mark is `aria-hidden`. The name next to it is the accessible name.
  Alt text on 30 decorative faces would be 30 copies of the name.

Platform text marks (`YT`, `GH`, `X`, `Bili`) stay. Official brand icons
were considered separately (see the last section). They are not clearly
better once YouTube, Bilibili, Zhihu, Qiita, and “Blog” all have to look
like one system, and they add trademark work this prototype does not need.

## 7. Results from the 20–30-person prototype

30 existing people, spanning the requested cohorts. Full URL log in
`avatar-sources.md`.

| cohort | in the sample |
| --- | --- |
| Named in the brief | Andrej Karpathy (GitHub photo), Hung-yi Lee (NTU faculty photo), Tibo Sottiaux (GitHub photo; X rejected) |
| X-first creators | Karpathy, Tibo, Boris Cherny, Matt Pocock, Jeremy Howard, Geoffrey Huntley |
| YouTubers | Hung-yi Lee, Dave Ebbelaar, Cole Medin, HylaruCoder, Teddy Lee, Kalebu Gwalugano, 同济子豪兄 |
| GitHub maintainers | Simon Willison, Georgi Gerganov, Anthony Fu, Goos Kim, Kazuhiro Sera, Daniel Roe |
| Bloggers | Chip Huyen, Julia Evans, 阮一峰, Addy Osmani, jojoldu |
| Researchers | 苏剑林, Clémentine Fourrier |
| Product people | Tibo, Boris Cherny, Nathan Sobo |
| Chinese / Japanese / Korean / non-English | Hung-yi Lee, 阮一峰, Anthony Fu, HylaruCoder, Teddy Lee, Goos Kim, Kazuhiro Sera, 苏剑林, Mu Li, 同济子豪兄, jojoldu, Kalebu (Swahili + English) |

Visual comparison (desktop and a 390px viewport, plus the contact sheet in
this directory):

- **Monograms only.** Even, fast, forgettable. `AK` and `SW` do not pull
  the eye to the person you already know.
- **Real avatars only (the 30).** Recognition jumps for the well-known
  faces. The board does *not* become portrait cards. The star / orange /
  bear / silhouette marks are slightly noisier than initials but still
  read as “this person’s chosen badge”.
- **Mixed (what we shipped).** This is the honest page: 30 people have a
  face or a badge, everyone else has initials in the same circle. It does
  not look broken. It does look unfinished if you expect every row to have
  a photo — which is a reason not to pretend the other 492 are just
  waiting for a crawler.

Dropped after looking at the pixels, not after looking at the URL:
Birgitta Böckeler (full-body in a field), Ahsen Khaliq (landscape
illustration), Awni Hannun (Snoopy). Official, and still wrong at 26
pixels.

## 8. Performance implications at 300–600 people

The sample is ~90 KB of images (30 files, 1.7–14 KB each, 80×80). GitHub
Pages will serve them over HTTP/2 next to the rest of the static site. Lazy
load means a first viewport of ~20 tiles might fetch ~6 sample images if
those people happen to sit near the top of the alphabet in the first group.

At 522 people, if every record had an 80px file:

- About 1.5–2 MB of image bytes, plus 522 requests for a no-JS reader who
  scrolls the whole board. Native `loading="lazy"` still downloads
  everything that enters the viewport; it does not make 522 images free.
- The HTML would carry 522 `<img>` tags. That is fine. The *bytes and
  requests* are not, on the slow connections this site claims to care
  about.
- Build time stays network-free only if the files are already committed.
  A crawler in `npm run build` is how the landscape logo rule got written
  in the first place.

So: the mechanism can scale; the *population* must not, until someone is
reviewing each file and we have a reason to believe the extra megabyte is
worth it. Thirty is a prototype. Five hundred is a different product.

## 9. Sources that should NOT be used

- Random Google Images, Bing, Pinterest, Getty “preview” files.
- Scraper / aggregator CDNs: unavatar.io, duckduckgo image proxy, GitHub
  README badge farms that rehost the picture.
- Fan pages, wikis, news articles, conference recap blogs, “AI influencer”
  round-ups. (A Wired article about Tibo is not his profile.)
- X/Twitter `pbs.twimg.com` profile images. Developer Agreement restricts
  redistributing hydrated user objects in a public GitHub repository; the
  URLs are content-hashed and go stale when the avatar changes; unofficial
  hotlinking is not the embedding API. Tibo’s X image
  `https://pbs.twimg.com/profile_images/2093807917833281537/2yBgpwVV_400x400.jpg`
  was inspected and **rejected**.
- YouTube channel avatars (`yt3.ggpht.com` / Data API thumbnails). API TOS
  requires using YouTube API Services, forbids retrieving API data by other
  means, and wants YouTube branding next to YouTube content. We have no
  API key and should not add one for 26-pixel faces. Hung-yi Lee’s channel
  was **not** used; his NTU faculty photo was.
- LinkedIn. Login wall.
- Signed, expiring, or `?jwt=` / `?token=` URLs (GitHub EMU private
  avatars, some conference CDNs).
- Gravatar URLs discovered through a third party rather than the person’s
  own site.
- Any image whose only evidence is “it looks like them”.

## 10. Concrete implementation recommendations

Shipped in this change, for the sample only:

1. Local files in `static/people-avatars/{id}.{png,jpg}`, 80px, under 30 KB.
2. Four optional fields on the one person record. Validator requires all
   four or none, https provenance, matching filename, file exists.
3. `personMark` / `personMarkForRender` in `peopleFilter.ts`. The page
   never infers an avatar from `links`.
4. Circular `<img width="26" height="26" loading="lazy">` in the existing
   mark slot, `onError` back to the monogram.
5. Platform identity stays as text marks. See below.

What a later maintainer should do to add one person: find an allowed
source, fetch the 80px (or crop a faculty photo to a headshot), put the
file next to the others, add the four fields, run
`node scripts/validate-people.mjs`. Do not write a crawler. Do not add X
or YouTube to `AVATAR_SOURCES` without a new legal read.

Takedown: delete `static/people-avatars/{id}.*` and the four fields. The
tile is a monogram again.

### Platform icons, separately from person avatars

The tile today: `[mark] Name  YT +3`. Replacing `YT` / `GH` / `Bili` with
official glyphs was tempting and is the wrong next step.

- Simple Icons is already in the landscape-logo *maintainer* loop (CC0
  SVGs, fetched by hand). Putting it on `/people` as a runtime dependency
  is a heavy icon-font in all but name, which the brief forbade.
- X, YouTube, and GitHub all have trademark rules about how their marks
  may be shown. A 11px glyph next to every name is exactly the kind of
  decoration those policies care about, and we would still need a text
  fallback for Zhihu, Qiita, Bilibili, “Blog”, “News”, “Talks”.
- A mixed system (icons for four platforms, text for the rest) is worse
  than the current all-text row.
- The person avatar, when present, already occupies the one graphic slot
  the tile can afford. A second graphic fights it.

Recommendation: **keep the text marks.** If they are revisited, the
acceptable form is four or five inline SVGs, `currentColor`, no npm
package, same 11px size, and only if every platform on `PLATFORM_ORDER`
gets one. That is a different change.

### The three original objections, addressed

| objection | what the prototype does |
| --- | --- |
| Likeness | Sample only; source recorded; takedown is one delete; files not under the repo licence. |
| URL rot | No hotlinks. A committed 80px file outlives `?v=4`. A 404 still becomes a monogram. |
| JS-off cost | 30 images, not 522. Native lazy-load. Build remains network-free. |
