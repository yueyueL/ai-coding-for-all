---
title: Google AI Studio
sidebar_position: 2
description: "Google's browser playground and Gemini API key, free of charge within limits before paid use. For people 18 or older in countries Google supports; on the free tier, Google uses what you send to improve its products."
level: intermediate
language: English (prompts work in many languages)
cost: free-tier
access: "Age 18+ in a Google-supported region. Sign in with a Google account for the current unpaid AI Studio/API route. Unpaid-content, user-region, and app-user terms apply."
source: "https://aistudio.google.com"
tags: [intermediate, free-tier, credits, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Google-supported countries and territories"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-07-28"
---

## Short answer

Google AI Studio has three distinct modes. Choose the one that answers your
task:

| Need | Mode | What leaves the service |
| --- | --- | --- |
| Try a prompt and inspect a response | Playground | Copy/export what you need |
| Call Gemini from your own program | API key | Your source remains yours; prompts/responses go to the API under the selected unpaid/paid terms |
| Generate and edit a web or Android app | Build | Export ordinary source as ZIP, or push a web app to GitHub (not yet an Android app); deployment and connected services have separate terms |

Access evidence is not a quality judgment. A free route does not establish
accuracy, privacy for sensitive data, or that generated authorization rules
are safe.

## Before you sign in

- **Age:** Google's current
  [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms)
  require users to be **18 or older**. They also restrict API clients directed
  to or likely accessed by people under 18.
- **Region:** use is limited to Google's current
  [supported countries and territories](https://ai.google.dev/gemini-api/docs/available-regions).
  The terms add a separate rule for making API clients available in the EEA,
  Switzerland, or UK: only Paid Services may be used for that distribution.
- **Purpose:** the developer terms frame AI Studio and Gemini API as
  developer services for professional or business purposes, not the Gemini
  consumer chat app.
- **Data:** for Unpaid Services, Google says submitted content and responses
  may be used to improve products and may be read by human reviewers. Do not
  submit sensitive, confidential, or personal information. Paid-service data
  treatment is different, but still includes limited safety/security logging
  and other operational data; read the terms rather than reducing it to
  “private.”

If any hard gate fails, use a local model route or a recorded tutorial. Never
enter a false age or location.

## Prompt playground and API-key mode

1. Sign in at [Google AI Studio](https://aistudio.google.com/) and try an
   invented, non-sensitive prompt.
2. Create an API key only when you need your own code to call a model.
3. Follow Google's current
   [getting-started guide](https://ai.google.dev/gemini-api/docs/get-started)
   and keep `GEMINI_API_KEY` in an environment variable. The hub's
   [Protect an API key](../../tutorials/basics/protect-an-api-key.md)
   exercise uses a fake key first.
4. Make one bounded call and record input, expected output, actual output,
   quota view, and deletion/revocation route before building a product.

The [pricing page](https://ai.google.dev/gemini-api/docs/pricing) distinguishes
unpaid and paid model quotas. Model eligibility and actual rate limits vary;
check the current rate-limit page and your own AI Studio quota view. Enabling
billing is a separate paid decision, not a hidden requirement for the
documented unpaid route.

## Build and deploy

### Build mode and the Antigravity agent

Build mode turns a description into a live application and editable source.
Google's current [Build documentation](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)
says:

- web apps default to a React front end and include a Node.js server runtime;
- Android projects use Kotlin and Jetpack Compose;
- the Code tab exposes generated files for direct editing;
- source can be exported as a ZIP or pushed to GitHub, though the
  [Android docs](https://ai.google.dev/gemini-api/docs/aistudio-android) say
  "GitHub export is not yet available for Android projects" (checked
  2026-10-17);
- the **Antigravity Agent** harness powers Build mode's multi-file,
  project-context behavior.

That last point is the current relationship: Antigravity is not an old name
for Gemini CLI and Build mode is not a consumer “Login with Google” coding
allowance. It is an agentic builder inside AI Studio under the AI Studio/Gemini
developer-service gates above.

### A bounded Build workflow

1. Start with invented data and one small app. State what must **not** be added.
2. Inspect the Code tab after each change. Review packages, server routes,
   authentication, database rules, device permissions, and secret access.
3. Export ZIP or GitHub source as soon as the first slice works. Record how to
   run it outside AI Studio.
4. If the app uses Gemini, confirm the key remains server-side. An exported ZIP
   needs `GEMINI_API_KEY` configured in its new server environment.
5. Before sharing, test signed out, as the wrong user, at a quota boundary, and
   with one deliberate error. Generated setup is not proof that users are
   isolated from one another.

Build mode can connect Firebase, Google Workspace, packages, browser-device
permissions, and other services. Each connection adds its own permissions,
data path, eligibility, and billing terms. Approve them individually.

## Publishing from Build mode

Google's current
[deployment guide](https://ai.google.dev/gemini-api/docs/aistudio-deploying)
documents two different routes:

- **Starter Tier:** up to two full-stack services without setting up a Cloud
  project or billing account, when that tier is available.
- **Standard deployment:** a Google Cloud project with billing enabled.

The Starter Tier excludes accounts with an active **or prior** Google Cloud
billing account and enterprise accounts associated with Google Workspace,
Workspace for Education, or Google for Nonprofits. A university or NGO login
therefore may not qualify. If two apps already exist, the documented choices
are to unpublish one or move to paid service; if the starter tier is not
available, payment may be required.

Sharing consumes the creator's quota, and paid-model calls can create cost.
Do not treat a publish button as a budget cap. If a billing prompt appears,
stop and identify which deployment route and account you are using.

## Evidence scope

- **Access checked:** 2026-07-28 against Google terms, region, pricing, Build,
  and deployment documentation.
- **Verified:** 18+ rule; provider-region gate; unpaid-content treatment;
  Build's current web/Android and source-export descriptions; current
  Starter/Standard deployment split and exclusions.
- **Not evaluated here:** generated-code quality, accessibility, security,
  production readiness, or suitability for a specific learner/project.
- **Recheck:** before account creation, public deployment, adding billing, or
  connecting Firebase/Workspace/device permissions.

## Related

- [Google AI Studio on Landscape](/landscape?q=Google%20AI%20Studio#landscape-entry-google-ai-studio) — quota,
  region, and data-use fields with check date
- [Call one model safely](../../tutorials/model-backed-apps/call-one-model-safely.md)
- [App builders](../../tools/app-builders/index.md)
- [Verify everything](../../handbook/practice/verify-everything.md)
- [Where your code goes](../../handbook/practice/where-your-code-goes.md)
- [Understand free-tier and billing limits](../../handbook/practice/what-ai-coding-costs.md#stay-free)
