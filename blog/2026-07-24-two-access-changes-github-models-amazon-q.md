---
title: "Two access changes: GitHub Models retires July 30, Amazon Q Developer archived"
description: Two access routes are closing — GitHub Models fully retires July 30, and Amazon Q Developer has closed to new sign-ups ahead of a 2027 shutdown.
authors: hub
tags: [tools, models]
---

Two changes worth flagging for anyone whose setup depends on them: a free model playground is being switched off within the week, and a major vendor's AI coding assistant has stopped taking new users. Both are exactly the kind of access change this feed exists to record.

{/* truncate */}

**GitHub Models fully retires on July 30, 2026.** It closed to new customers on June 16, 2026, and on July 30 the whole service — the browser playground, the model catalog, the inference API, and the bring-your-own-key endpoints — shuts off for existing users too, per GitHub's own changelog. GitHub has scheduled brownouts on July 16 and July 23 as a warning. If you have any code calling its OpenAI-compatible API, that code stops working on the 30th.

**Update, 31 July 2026:** the retirement happened on schedule. We confirmed it
against GitHub's changelog that day and removed our entry, leaving a redirect
to [Google AI Studio](/docs/opportunities/model-apis/google-ai-studio) — a
documented free API route. The other verified routes are on
[Model APIs & free tiers](/docs/opportunities/model-apis/). GitHub's own suggested migrations are Microsoft Foundry and GitHub Copilot. Because the old API was OpenAI-compatible, pointing the same code at another OpenAI-compatible provider is usually a small change.

**Amazon Q Developer has closed to new sign-ups.** As of May 15, 2026, AWS stopped new Q Developer sign-ups — free tier and paid alike — with end-of-support for existing IDE plugins and subscriptions set for April 30, 2027. We've removed its catalog entry, and the old link now redirects to our Editors overview, because there is no longer a route in for a new learner.

AWS points people to [Kiro](/docs/tools/editors/kiro), its spec-driven agentic development tool, as the successor; that entry has the current free-tier details, so start there if you were relying on the AWS route.

Neither change closes the door on free AI-assisted coding — the free routes still exist, and both entries above link the working ones. But a resource list that keeps promising a door after it's locked is worse than no list, so we're recording these while they're fresh.
