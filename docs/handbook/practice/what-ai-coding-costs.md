---
title: What does AI coding cost?
sidebar_position: 7
description: How AI coding is billed, why agent loops run up the meter, where the "free" cliffs and fake offers are, and how to cap what you spend before it surprises you.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

**Short answer:** the complete guided path costs $0. A real project may later
incur a subscription, usage charges, credits, hardware, or hosting. Do not pay
until you can name the concrete limit you hit.

This chapter explains paywalls, trials, quotas, and bills. It carries no
product prices on purpose: numbers move monthly, and every current figure
belongs in a dated catalog entry.

<span id="how-do-i-stay-at-zero"></span>

## Stay free

The reliable $0 route: start with a published free plan whose quota and stop
behavior you understand, know whether the allowance recurs or expires, and
save your work before any quota closes. That keeps your learning independent
of any one account or provider.

## Stretch free allowances

Use this order without evading provider limits:

1. **Start with a published $0 plan.** Confirm whether the product stops at its
   limit, asks you to upgrade, or enables usage billing. Compare the
   [tools catalog](tools/index.md) and [model API entries](opportunities/model-apis/index.md)
   for the route that matches your project.
2. **Identify the kind of free access.** A recurring allowance, one-time
   trial, expiring credit, student benefit, and open-source download have
   different cliffs.
3. **Read the current quota and expiry on the official page.** Write down what
   resets, when it resets, and what happens at the edge.
4. **Preserve work before the limit.** Keep source, prompts you need, the
   current step, and a provider-independent README. A half-finished chat is
   not a backup.
5. **Use another provider only under its real terms.** Multiple legitimate
   accounts across different services can provide resilience; duplicate,
   shared, false-identity, or limit-evasion accounts can violate terms.
6. **Use support you already qualify for.** Check
   [student offers](opportunities/students/index.md) and
   [library-funded access](opportunities/smart-budget/your-library-card-is-a-free-tier.md)
   before buying the same capability yourself. On opportunity pages,
   **Free** means no learner cost, not that enrollment is open today;
   **Check** means we could not confirm the current intake — read the
   dated entry and its [Landscape](/landscape) card before you apply.
7. **Before enabling paid usage, set available hard limits, alerts, and
   auto-recharge/renewal settings.** An alert reports spend; it does not
   necessarily stop spend. Confirm which control the provider actually offers.

Free plans change. Recheck the official plan, billing, privacy, age, and region
terms at the moment you sign up; a fresh price does not validate the other
claims.

## The three ways you get billed

Almost every AI coding tool charges in one of three shapes, and the surprises come from not knowing which one you are in:

- **Subscription.** A flat amount per month for a plan with some allowance built in. Predictable — you know the number in advance — but the allowance can run out before the month does, and then you are stuck or bumped to a higher plan.
- **Usage (pay per use).** You are billed for what you actually consume, measured in *tokens* — the chunks of text a model reads and writes, explained in [how AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md). No monthly floor, but no ceiling either unless you set one. This is where accidental charges live.
- **Credits.** You pre-load an amount (or receive a grant) and spend it down. A promotional credit usually has an expiry date; when the balance or the date runs out, the tap closes. Credits feel free until they aren't. Credit grants mostly go to a company, a lab or a funded project; [startup and research credits](opportunities/credits/index.md) lists them with what each asks of you.

Many products mix these — a subscription with usage-based overages, or credits on top of a free tier. The first question for any tool is simply: *which of these three am I in, and what happens when I hit the edge?*

## Why agents run up the meter

![One "fix the bug" request hides an AI robot running repeated read, edit, run, and check laps while a meter rises: one request can trigger many model calls.](/img/figures/costs--the-hidden-laps.webp)

Here is the thing that catches people out with usage billing: **one request is not one model call.** When you ask a chat assistant a question, that is roughly one call. But when you hand a task to an *agent* — a tool that plans, reads files, runs commands, checks the result, and tries again — it calls the model many times in a loop, feeding the growing conversation back in each time. See [understanding coding agents](handbook/grow/understanding-agents.md) for how that loop works.

Two things compound:

- **The loop repeats.** A single "fix this bug" might be ten or twenty model calls before the agent is satisfied.
- **The context grows.** Each step re-sends more of the conversation and more of your files, and you pay for those tokens every time. A long agent session on a big codebase can cost far more than the same question asked once in a chat.

None of this is a scam — it is the work getting done. But it means an agent left running on "keep going" can spend in an hour what you expected to last a week. Watch usage the first few times you run one.

Usage shows up in one of four places, and which ones you get depends on the tool:

- a **usage or billing page** in the provider's account dashboard
- a **cost or token readout inside the tool itself**, which some terminal agents print at the end of a session
- an **email or in-app alert** when you cross a threshold you set
- if you connected your own model key, the **provider's own dashboard**, which is the one view that covers every tool sharing that key

This chapter names no tools, so it cannot tell you which of the four *your* tool offers — the dated entries do. Look at the [model API entries](opportunities/model-apis/index.md) for usage views and spend caps on the provider side, and at the [tools catalog](tools/index.md) for what an individual tool exposes. Find that screen once, before you need it; hunting for it while a bill is running is the wrong time.

## Where the "free" cliffs are

"Free" is rarely one thing. It helps to know which kind you are standing on:

- **A trial** is free once, then ends. Check whether it stops or converts to a
  paid subscription, and record any cancellation date when you begin.
- **A recurring allowance** resets — so many messages a day, or a monthly quota.
  This is the sustainable kind you can build a $0 habit around; the
  [stay-free procedure](#stay-free) is about living here well.
- **A promotional credit** is a fixed pot that expires — gone on a date you may have forgotten.

The cliff is the moment one of these ends and you did not notice. The fix is boring and effective: know which kind each tool gave you, and know its edge before you rely on it.

## How to not get surprised

You can cap spending before it happens:

- **Prefer a hard balance or hard stop to open-ended postpaid usage.** Loading
  credits you can spend down can be safer when service stops at zero. Check
  whether auto-recharge is enabled; otherwise prepaid usage can quietly become
  postpaid usage with extra steps.
- **Set a spend limit if the tool offers one.** Many usage-billed services let you set a hard monthly cap. Set it low at first; you can raise it. Whether a given tool has one, and where, is recorded in its [catalog entry](tools/index.md) or its [model API entry](opportunities/model-apis/index.md) rather than here.
- **Bring your own key for visibility.** When a tool lets you plug in your own model API key, the usage shows up in *one* dashboard you control, with its own limit, instead of hidden inside each tool's billing. Guard that key — [protect an API key](tutorials/basics/protect-an-api-key.md) shows how, because a leaked key is someone else spending your money.
- **Turn off auto-renew you don't want.** Do it the day you subscribe, while you remember, not the day before it renews.

## Fake "free," and how to spot it

Because "free" is such a strong word, it is also bait. A few patterns show up again and again:

- **Sponsored-wording traps.** A search ad or "top pick" list that reads like a recommendation is often paid placement. The wording sounds like advice; it is an advertisement. Judge the offer, not the ranking.
- **Lookalike sites.** Copies of a popular tool's brand on a slightly-wrong domain, routing your prompts — and sometimes your password — through someone else's servers. This is a real, documented risk, not a hypothetical: our [DeepSeek](tools/chat-assistants/deepseek.md) entry warns about exactly this. Reach tools through their official site, never through a link in an ad or a message.
- **Trial-gated "free" apps.** An app advertised as free that turns out to need
  a subscription or paid unlock to do anything useful. "Free to download" is
  not "free to use."

When an offer leans hard on the word *free*, slow down and find the catch — it
may be an expiry, a restricted capability, an automatic renewal, or your data.

## When paying is worth it

Paying is not failure, and it is not proof of seriousness. Write the concrete
failure first:

| What happened | Try before paying | What a paid route would need to fix |
| --- | --- | --- |
| A recurring chat quota interrupts real work | Preserve context and use a second permitted provider or wait for reset | A larger recurring allowance that covers the measured sessions |
| An editor/agent quota repeatedly stops a verified workflow | Narrow tasks; compare a BYO-key route only if its API has a suitable budget and terms | Enough agent allowance with visible usage controls |
| A hard task remains wrong | Improve the brief, context, examples, and verification; try a different permitted free model | Demonstrably better results on your own test cases, not reputation alone |
| “I feel that serious learners should subscribe” | Return to the project and identify the missing capability | Nothing; marketing pressure is not a technical limit |

Then apply four rules:

- **Pay for the measured bottleneck**, not a famous brand.
- **Test one billing period before an annual commitment.** Record the
  cancellation/renewal date and preserve an export path.
- **Set a stop condition:** the quota, capability, or time saved that would
  justify renewal.
- **Re-test free alternatives periodically.** Plans and projects both change.

The full guided path remains $0. Payment belongs to a project decision after
free no longer fits, not to permission to learn.

## Where the numbers actually live

This chapter deliberately names no prices, quotas, or plans, because they change. When you need the real figures — with the date we last checked them — go to the dated entries:

- [Model APIs](opportunities/model-apis/index.md) — the usage-billed and free-tier model providers, each with current terms.
- [Library-funded access](opportunities/smart-budget/your-library-card-is-a-free-tier.md)
  and [student offers](opportunities/students/index.md) can cover capabilities
  that would otherwise be paid.
- [The tools catalog](tools/index.md) — each tool's free route and cheapest paid step.

## Go deeper

- [Where your code goes](handbook/practice/where-your-code-goes.md) — the privacy cost that rides alongside the money one.
- [Security basics for AI-assisted coding](handbook/practice/security-basics-for-ai-coding.md) — keeping the keys that spend your money safe.

**Next in the handbook:** [Whose code is it? Licensing and attribution](handbook/practice/whose-code-is-it-licensing-and-attribution.md) — the other thing you owe before you publish.
