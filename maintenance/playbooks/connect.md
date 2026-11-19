# Playbook: connect — can a reader find it, and is each link right?

For worklist tasks in the `connect` area (`npm run hub -- worklist --area connect`). Every relationship on the Hub is written once, on its canonical side, and the site derives the reverse. So:
- a course's `about` makes it appear as "Learn it" on the tool's card and guide, on /learning, in search and in Explore;
- a person's `works` makes them appear as "By" on the row.

You only ever write the forward side, with `connect` or `disconnect`.

| kind | What to do |
| --- | --- |
| `about-missing` | A resource's page links a tool. Use `connect` with `relation: "about"` only if the resource is **specifically about that tool**: the same product generation, not the same brand. A vendor's general AI course is not about every product it sells; a forum, a leaderboard or a catalogue of many courses is about none in particular. Quote the words on the resource's own page that make the tool its subject. Otherwise write no change and say why. |
| `about-by-name` | A resource's title names a tool. The same test applies. Titles mislead ("Three Easy Pieces" is not about a tool called Pieces), so read the resource's page before connecting. |
| `about-unnamed` | A resource declares it is about a tool, but its record never names that tool. Read the resource's page. If the tool really is its subject, add a `fact` that says so, quoting the page. If not (a brand mistaken for a product, or a passing mention), `disconnect` with the reason. |
| `works-missing` | A person links a row. Use `connect` with `relation: "works"` only if the row's own source names them as its author, creator, host or lead maintainer. Being one name on an organisation's roster, or heading the organisation, does not count. Quote the credit line. |
| `page-unlinked` | No other page links this page. Which page's question does it answer? The fix is a sentence with a link on that page: a prose edit, not a change request. Leave it for a person with the page and the sentence you would add, or make the edit when a person directs you. |

Use `disconnect` (with a `reason`) when an existing relationship is wrong: for example, a course connected to a tool it only mentions once.

Never connect a general tool to an eligibility-based programme just because they share a brand. ChatGPT, Claude and Gemini are general tools; a student offer for one of them is a separate programme with its own terms. The two are connected through the offer's own page, not by declaring the tool open to anyone.
