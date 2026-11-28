---
title: Claude
sidebar_position: 3
description: A chat assistant for code generation, file analysis, and multi-step technical tasks, with a free plan that needs no payment details.
level: newcomer
language: English (works with prompts in many languages)
cost: freemium
access: Visit claude.ai and continue with an email address or Google sign-in; new accounts need a phone number that can receive text messages from a supported location, and the free plan does not require payment information. Free and paid plans are both limited to people physically located in a supported location (checked 2026-10-22). The consumer terms set a minimum age of 18, or the local minimum age of consent if that is higher.
source: "https://claude.ai/"
tags: [newcomer, freemium, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Anthropic-supported countries and regions; sign-up also needs a phone number that can receive texts from a supported location"
access_region_source: "https://www.anthropic.com/legal/supported-regions"
access_status: open
access_account: free
last_checked: "2026-10-22"
---

Claude is a conversational assistant for writing, research, code generation,
data work, file analysis, and structured projects. Official access includes
web, iOS, Android, and desktop applications.

This page covers chat. [Claude Code](tools/terminal-agents/claude-code.md) is a
separate agent for working in a project; developer API access is separate too.

## Why it's here

Use it to ask about code you can safely share, compare two approaches, or
work through an explanation. The [first-conversation task](tutorials/first-steps/your-first-conversation-with-an-ai.md)
above gives you a page to run and change, with a no-account route if access
prevents the live chat.

For an explanation-only practice question, the existing
[prompting worked example](skills/prompting-and-context.md#worked-example)
provides a short faulty function, the expected result and three checks.
Compare Claude's reply with those checks rather than its confidence.

## How to access it

1. Go to [claude.ai](https://claude.ai/) and continue with an email address or
   Google sign-in.
2. Verify a phone number that can receive text messages from a supported
   location (VoIP, app-generated, and landline numbers are not accepted).
3. Use the free plan with no payment information. Like the paid plans, it is
   only for people physically located in a
   [supported location](https://www.anthropic.com/legal/supported-regions)
   ([sign-up help](https://support.claude.com/en/articles/8325609-how-do-i-sign-up-for-the-pro-plan),
   checked 2026-10-22).

**Before signing up:** you must be at least 18, or the higher local consent age.

<details>
<summary>Age and signup evidence</summary>

**Age:** Anthropic's consumer terms state you "must be at least 18 years old or
the minimum age required to consent to use the Services in your location,
whichever is higher" in its
[consumer terms](https://www.anthropic.com/legal/consumer-terms)
(checked 2026-10-22). Do not enter a false age.

</details>

## Lower-risk starter configuration

- Start on the free plan — no payment details are required to learn.
- Open **Settings → Privacy** and turn off **Help Improve our AI models**,
  following the [official setting instructions](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings).
  Incognito is another option. These choices still have retention, feedback
  and safety-review exceptions; use non-sensitive practice material.
- With the new Claude experience, [Incognito uses the previous chat experience](https://support.claude.com/en/articles/12260368-use-incognito-chats)
  and cannot create files or run code. Ask for HTML text, then use the linked
  lesson's external browser route to run your page.
- Never paste real passwords, API keys, or customer data into a chat.
- Treat generated code as a draft to test and review, not a finished answer.

## Free and affordable access

- The free plan has limited usage; the pricing page still lists a plan named
  "Free" (checked 2026-10-22).

<details>
<summary>Paid prices, usage limits and verification notes</summary>

- The main paid plan is listed at $20/month billed monthly, or $17/month billed
  annually, with a higher tier from $100/month (pricing page, checked
  2026-10-22; prices vary by region and tax). The page shows no last-updated
  date, so treat any figure as approximate.
- Usage caps apply even on paid individual plans — the pricing page says plainly:
  "Usage limits apply. Prices shown don't include applicable tax. Price and plans
  are subject to change at Anthropic's discretion."
- **Verification note:** claude.ai itself still returns HTTP 403 to our
  automated checks (last tried 2026-10-22). The sign-up and phone-verification
  details above were instead re-verified the same day from the maker's own
  help-centre articles on phone verification and sign-up and its
  supported-regions page, and the prices from its pricing page — all of which
  we could reach.
- A comparable official consumer-user count was not published.

</details>

### Targeted programs

<details>
<summary>Educator, open-source, research and organization programs</summary>

Check the program that matches your situation before buying an individual
plan. Each of our cards keeps the official application, eligibility and latest
recorded evidence together.

- **US K-12 educator:** [Claude for Teachers](opportunities/educators.md#shelf-entry-anthropic-claude-for-teachers)
  offers a free year to verified educators who sign up by June 30, 2027.
- **Open-source contributor:** [Claude for Open Source](opportunities/memberships/index.md#shelf-entry-anthropic-claude-for-open-source)
  awards approved applicants six months of Claude Ultra; acceptance is required.
- **Research group:** [Claude Team for scientists](opportunities/credits/index.md#shelf-entry-anthropic-claude-team-research-labs)
  has a limited, verification-gated 12-month promotion. Check its card and
  renewal conditions before entering payment details.
- **Nonprofit or school:** [Claude for Nonprofits](opportunities/memberships/index.md#shelf-entry-anthropic-claude-for-nonprofits)
  offers discounted organization seats after verification; this is paid
  access, not a personal free plan.

The teacher and scientist routes were checked against Anthropic's program
pages on 2026-10-22, and the open-source route on 2026-11-19. They include
Claude Code, while an ordinary Claude Free account does not.

</details>

## Good to know

Generated code needs testing and review like any other assistant's output.

<details>
<summary>Training, retention and feedback exceptions</summary>

- **Training and retention.** The consumer terms say Anthropic "may
  use Materials to provide, maintain, and improve the Services and to develop
  other products and services, including training our models, **unless you opt
  out** of training through your account settings" in its
  [consumer terms](https://www.anthropic.com/legal/consumer-terms)
  (checked 2026-10-22). Model improvement and chat deletion are separate. The
  [data-retention article](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data)
  says data allowed for training may be kept in de-identified form for up to
  five years. Deleting a conversation removes it from history and schedules
  backend deletion within 30 days, subject to published exceptions; turning
  off model improvement does not itself delete saved chats. It stops future
  model training, not runs already started or models already trained
  ([setting details](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings),
  checked 2026-10-20). Turn the setting off in Privacy settings. Two things survive opting out — material you send as feedback, and
  anything flagged for safety review. Incognito chats are not used for training
  and are normally retained for 30 days. Do not treat 30 days as a universal
  maximum.
- In the new Claude experience, [Incognito chats](https://support.claude.com/en/articles/12260368-use-incognito-chats)
  cannot create files or run code. Use the first-conversation lesson's external
  browser route to run your page. Default Incognito retention is 30 days;
  organization-specific rules can differ (checked 2026-10-20).

</details>

## Related

- Category overview: [chat assistants](tools/chat-assistants/index.md)
- Agent: [Claude Code](tools/terminal-agents/claude-code.md) — the same
  maker's terminal agent, for when you want it to edit files and run commands
  instead of chatting; the free plan does not include it.
- From your own code: [Anthropic API](opportunities/model-apis/anthropic-api.md)
  — separately metered developer usage. Free, Pro and Enterprise do not
  include the
  [monthly API credit](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans)
  that Max, Ultra and Team plans include; claiming it requires linking a
  Console organization (checked 2026-11-28).
- Handbook: [verify everything](handbook/practice/verify-everything.md)
- Skill: [prompting and context](skills/prompting-and-context.md)
- Setup: [your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md)
- Budget: [understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
