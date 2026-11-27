---
title: Cursor
sidebar_position: 3
description: A code editor with agentic multi-file editing and a limited free plan, now sold as part of The X Subscription.
level: intermediate
language: English interface; official documentation also in Simplified Chinese (cursor.com/cn/docs), Japanese and Spanish
language_codes: [en, zh-Hans, ja, es]
cost: freemium
access: "Download Cursor only from cursor.com and start on the Free plan: limited agent and Chat requests, with no third-party models. Cursor is now sold as part of The X Subscription; Plus at $8/month runs only Cursor's own Grok and Composer models, and Claude, GPT or Gemini need Premium at $30/month plus usage billed at API list price (checked 2026-10-22). Cursor's terms require users to be at least 18, or the local age of majority if that is higher. The terms bar use in US-embargoed countries or territories (checked 2026-10-22)."
cost_source: "https://cursor.com/pricing"
source: "https://cursor.com/"
tags: [intermediate, freemium, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: free
access_account_source: "https://cursor.com/pricing"
access_region: "Provider-supported jurisdictions under Anysphere Terms of Service and applicable export laws"
access_region_source: "https://cursor.com/terms-of-service"
access_status: open
last_checked: "2026-10-22"
---

Cursor is a standalone AI-first code editor (a VS Code fork) with tab
autocomplete, an in-editor chat and agent, and multi-file agentic edits. You
install it as its own desktop app rather than as a plugin.

## Why it's here

The free plan lets you try the AI-editor workflow — where the agent does more
of the work — before deciding whether it's worth a subscription. It includes
no third-party models such as Claude or GPT, so it is a trial of the editor,
not of those models inside it.

## How to access it

1. Download Cursor from the [official site](https://cursor.com) rather than any
   third-party "discount account" seller.
2. Sign in and stay on the Free plan. You must be at least 18, or the age of
   majority where you live if that is higher, and the terms bar use in
   US-embargoed countries or territories
   ([terms of service](https://cursor.com/terms-of-service), checked
   2026-10-22).

## Lower-risk starter configuration

- Stay on Free while learning; wait for the weekly reset if its allowance runs
  out. Paying is not necessary to finish the linked no-account exercise.
- Work in a disposable copy or a fresh branch. Keep the original for recovery.
- **Choose the editor's data setting.** In Cursor Settings, open **General**
  and enable **Privacy Mode** if you do not want your code used for model
  training. Prompts and code context still leave your computer; published
  retention exceptions apply. Read the [privacy controls](https://cursor.com/help/security-and-privacy/privacy)
  and [data-use terms](https://cursor.com/data-use), checked 2026-10-20.
- **Limit reads separately from commands.** In Cursor 3.23+, open **Settings →
  Agents → Approvals & Execution → Read Access** and choose **Workspace** to
  require approval for outside-workspace reads unless allowed. The default is
  **System**, which permits outside reads. Check the
  [Read Allowlist and exceptions](https://cursor.com/docs/agent/security/run-modes#read-access)
  before using another project's files (checked 2026-10-20).
- Review the actual diff before running or keeping a change. Agent edits save
  to disk while it works; a later acceptance action is not a write boundary
  ([official security guidance](https://cursor.com/docs/agent/security), checked
  2026-10-20).
- Don't paste secrets or private client code into chat.

<details>
<summary>Command controls and the sandbox's limits</summary>

- **Pick the run mode deliberately, and learn its name.** The "ask me before
  every action" setting was deprecated in Cursor 3.5, so a new install does not
  offer it (checked 2026-09-20).
  [Where the dials actually are](handbook/practice/security-basics-for-ai-coding.md#where-the-dials-actually-are)
  names the current modes and links Cursor's Run Modes and `sandbox.json`
  pages. Read Access does not apply in **Run Everything** mode.
- **Read settings and network settings have different jobs.** Cursor's
  [sandbox reference](https://cursor.com/docs/reference/sandbox#protected-paths)
  says `~/.ssh` remains readable in the default **System** read mode. With
  **Workspace** selected, sandboxed commands can read only `known_hosts`
  from that directory. Certificate stores and other essential system/tool
  paths remain available (checked 2026-10-20).
- Do not rely on a default network-deny rule alone to keep credentials safe.
  The default network mode adds built-in package/tool domains, and allowlisted
  or Auto-review-approved calls can run outside the sandbox. Check the actual
  [run and network settings](https://cursor.com/docs/agent/security/run-modes#network-access)
  and use a practice environment without real credentials.
  [What to keep out](handbook/understand/how-tools-see-your-codebase.md#what-to-keep-out)
  explains the boundary and a decoy-key check.

</details>

## Try one small change

Use the existing [click-counter exercise](tutorials/basics/change-code-you-didnt-write.md#1-meet-the-code)
on a computer. Its page and checks work without an account; the Cursor steps
need sign-in and remaining AI allowance. Setup labels below were checked in
official docs on 2026-10-20; a current signed-in app walkthrough is pending.

1. Keep an untouched copy of the counter. Save a working copy as `index.html`
   in a new folder and open it in a browser. On click 5, check for
   `Nice! 5 taps. Keep going!`.
2. In Cursor, use **File → Open Folder**. Open Agent with **Cmd+I** on macOS or
   **Ctrl+I** on Windows/Linux. Press **Shift+Tab** in the agent input to turn
   on **Plan Mode**, then ask:

   ```text
   Read index.html. Do not edit files or run commands.
   Which expression controls the every-fifth-click message?
   Explain what I should see after clicks 1, 3 and 5.
   ```

   Compare the answer with your file and running page. The prompt states your
   scope; the selected mode and permissions control what the agent can do.
3. When you are ready to allow editing, leave Plan Mode. Ask for only the
   tutorial's fifth-to-third-click change. Cursor saves edits as it works:
   inspect the diff, and restore your untouched copy if other behavior changes.
4. Reload and check clicks 1, 2 and 5 show the ordinary count; clicks 3 and 6
   show the special message. Reload again and check the count starts at zero.

The [official quickstart](https://cursor.com/docs/get-started/quickstart)
documents those controls. For a larger task, use
[Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md):
its task-card and checking method transfers; its shown editor route is
Copilot and remains experimental. If you cannot sign in or reach a limit,
complete the counter's no-account route instead.

## Free learning from the maker

Cursor publishes [Cursor Learn](learn/courses/index.md#shelf-entry-cursor-learn), a 13-chapter course free to read in the
browser with no account and no subscription. It says it "will teach you about
how to use AI to be more effective as a programmer" and is "not a course to
teach about machine learning or how to train your own models, but instead a
course focused on developers writing software using AI models and tools."
Useful even without Cursor: the page states "these patterns apply to any AI
model or product." Chapters cover how models work, tokens, context, agents,
debugging and code review (checked 2026-10-22).

For an existing Expo or React Native project, use the
[Expo AI agents guide](learn/documentation/index.md#shelf-entry-expo-ai-agents-docs)
for framework-specific context and setup. It distinguishes Cursor's manual
Skills/MCP setup from the official plugins for Claude Code and Codex; it does
not include a Cursor subscription.

## Free and affordable access

- **Free:** the pricing page lists "Limited agent requests" and "Limited Chat
  requests", and its comparison table marks cloud agents, Bugbot code review
  and third-party models as not included; the models and pricing docs add
  "Plus and Free don't include third-party models". Cursor publishes no fixed
  number for the allowance, so this entry does not invent one; treat it as
  limited and subject to change. Cursor's
  [plans help page](https://cursor.com/help/account-and-billing/pricing) says
  Free includes Agent, Chat and Tab completions with Cursor's own Grok and
  Composer models (checked 2026-10-22).

- Note: there is no active free student plan. Cursor's students page says only:
  "Anyone can get started with Cursor for free. To upgrade your access, look out
  for promotions at our on-campus and online events starting this fall"
  (checked 2026-10-22). The earlier free student-year offer ended in June 2026
  (re-checked 2026-08-06).

### Community and event routes

These involve participation or selection, rather than a student discount code.
The official pages were reopened on 2026-10-22; the linked Hub cards keep their
evidence and application details together.

- **Attend an event:** [Cursor's community calendar](https://cursor.com/community)
  lists local meetups and workshops. Its FAQ mentions attendee credits;
  check the particular event's location and registration before travelling.
- **Help other developers:** [Cursor Ambassadors](opportunities/communities/index.md#shelf-entry-cursor-ambassadors)
  accepts applications from adults aged 18+, with regular community work
  expected and limited places.
- **Lead a university club:** [Cursor Campus Leads](opportunities/students/index.md#shelf-entry-cursor-campus-leads)
  expects about five hours a week. The current route is an interest list;
  the page says applications reopen in January without naming a year.
- **Organize a hackathon or workshop:** [request Cursor support](opportunities/funding-grants/index.md#shelf-entry-cursor-hackathon-workshop-support).
  Credits are discretionary; criteria and amounts are not published.

<details>
<summary>Paid plans, shared usage and third-party model charges</summary>

- **Cursor is now sold as part of The X Subscription.** On October 12, 2026 a
  [Cursor staff post on its forum](https://forum.cursor.com/t/introducing-the-x-subscription/174450)
  announced one plan that "brings together
  Grok, Grok Bot, Cursor, and X Premium", and the pricing page now says
  "Subscriptions are only sold directly through X Subscription Corp." It lists
  Free ($0), **Plus at $8/month**, Premium at $30, Super at $100 and Ultra at
  $200 a month, with Teams from "$30+/user/month" and Enterprise on custom
  pricing; the docs add yearly prices from $80 for Plus. One usage pool is
  shared across Cursor and the Grok apps and refreshes weekly (checked
  2026-10-22).
- **The cheapest paid plan cannot use Claude or GPT.** Of Plus, the pricing
  page says "Only Grok models are available on this plan"; the docs list its
  models as Grok 4.7, 4.6 and 4.5 plus Composer 2.5, with no cloud agents,
  Bugbot or your own API keys. Third-party models such as Claude, GPT and
  Gemini start at Premium, and even there they sit outside the included
  pool: they are billed at API list price from prepaid credit, from the
  first request.
  Premium also adds cloud agents and automations, Bugbot code review and code
  hosting. Set a spending cap before you pay for a third-party model.

</details>

<details>
<summary>Older plans and regional pricing history</summary>

- **Already on an older plan?** Cursor's docs list Hobby, Start, Pro, Pro+,
  Ultra and the Teams Standard and Premium seats as legacy plans that continue
  for existing customers. The forum post says "your included third-party
  usage continues until you switch", and staff added that the previous Cursor
  Ultra plan "is no longer available for new signups".
- **A regional price we previously recorded has gone.** At our 2026-08-06 check
  the pricing page carried a separate **Start** plan for developers in India at
  ₹649/month, tax inclusive. Re-checked on 2026-08-15, the page lists no
  India-specific or other regional pricing at all. If you were counting on that
  route, check the
  [models and pricing documentation](https://cursor.com/docs/models-and-pricing)
  and your own checkout page before assuming a local price exists — a plan
  disappearing from a public page is exactly the kind of change this site
  exists to catch. Cursor's docs now list Start among the legacy plans that
  continue for existing customers, and the new plans list no country-specific
  price (checked 2026-10-22).

</details>

## Good to know

- Paid plans run on one weekly usage pool shared with the Grok apps, so Grok
  use leaves less for coding, and consumption can be unpredictable on large
  codebases; when a limit is reached, wait for the weekly reset rather than
  buying top-offs just to finish a learning exercise.
- You're adopting a separate editor, not a plugin for the one you already use.

<details>
<summary>Ownership and subscription history</summary>

- Cursor's maker, Anysphere, [announced on 14 August 2026](https://cursor.com/blog/joining-spacex)
  that "Cursor has officially been acquired by SpaceX". The product continues
  and the post makes no commitment about pricing or data handling either way.
  Ownership is worth knowing before you standardise a team on any editor,
  because it is what decides the roadmap you are betting on. In October 2026
  Cursor's plans moved into The X Subscription, sold by X Subscription Corp.

</details>

## Does it work?

The one study on this site whose participants mostly used Cursor points the
other way from the marketing.
[Early-2025 AI on experienced maintainers](learn/research-evidence/metr-developer-productivity-rct.md)
is a randomized trial in which AI-allowed tasks took 19% longer, and its own
page records that when AI was allowed "they mainly used Cursor with Claude 3.5
or 3.7 Sonnet". Read it with its own limits: 16 experienced maintainers on
mature repositories they knew well, and 2025-era models rather than today's
agent. METR's February 2026 update estimated speedups with newer tools (−18%
for returning developers, −4% for new ones), but both confidence intervals
cross zero, and METR calls its new data "an unreliable signal of the current
productivity effect of AI tools". No study here has measured Cursor's
current agent, and a leaderboard score is not
a substitute — [making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
says how much a score can carry.

## Related

- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- New to AI editors: [AI coding tools chooser](tools/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Habit to build: [Verify everything](handbook/practice/verify-everything.md)
- Save money: [Stretch free allowances](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances)
