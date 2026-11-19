---
title: "Call one model safely — baseline, boundary, and fallback"
sidebar_position: 2
description: "Run one bounded model-backed feature through local Ollama, Groq, or Google without exposing a key or trusting model JSON: timeout, size cap, local validation, fallback, receipt, and off switch included."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, architecture, evals]
last_checked: "2026-08-27"
---

> **Status: experimental.** The baseline and ten boundary tests were verified
> on macOS with Node 22.20.0. No live Ollama or hosted-provider call was
> available in the test workspace. Offline boundary verified; live-provider walkthroughs pending.

**Result:** one real, optional model sentence beside a fact ordinary code
owns—with a server-side key, minimized input, JSON output contract, 30-second
timeout, 64 KiB response cap, no retry, local validation, visible fallback,
metadata-only receipt, and one-line off switch · **Time:** 60–90 minutes ·
**Device:** computer with Node 22 or newer · **Cost:** free for the local
route; hosted routes use a changeable free tier ·
**Account:** none for local Ollama; free Groq or Google account for hosted ·
**Network:** none for the baseline and tests; local loopback for Ollama; internet
for a hosted call · **Prerequisites:** Git

This exercise extends the study-session tracker with one deliberately modest
feature:

> Given an already checked session count and goal, draft one short,
> non-directive encouragement.

The model does **not** calculate the count. It receives no name, study notes,
account record, or secret. Its sentence cannot change state or authorize an
action. If it fails, the person still sees a useful fact and fixed message.

**Phase — establish the boundary offline**

## 1. Get the three checked files

Create and enter a fresh folder named `bounded-model-call`, run `git init`,
then save:

- [model-client.mjs](pathname:///examples/bounded-model-call/model-client.mjs) —
  the dependency-free client and boundary;
- [model-client.test.mjs](pathname:///examples/bounded-model-call/model-client.test.mjs) —
  ten offline tests using fake provider responses;
- [example.env](pathname:///examples/bounded-model-call/example.env) — safe
  configuration with no key and baseline mode on.

Open all three before running them.

## 2. Run the useful result with no model

In the folder, run:

```bash
node model-client.mjs 3 4
```

Expected:

```text
You recorded 3 of 4 sessions.
You made time to learn. Decide what fits you next.
Source: baseline
```

No account, key, model, or network was involved. In `runEncouragement()`,
`MODEL_MODE` defaults to `baseline` and returns before `fetch()`. That is both
the starting point and the off switch.

Now predict the two facts that should remain true when a model is added:

1. `You recorded 3 of 4 sessions.` must still come from checked numbers and
   ordinary code.
2. Removing or losing the model must not remove that useful result.

If your own feature has no useful non-model path, write down why the model is
the product rather than an optional enhancement. It then needs a stronger
reliability plan than this tutorial.

## 3. Test the boundary without calling a provider

Run:

```bash
node --test model-client.test.mjs
```

The final counts should be 10 tests, 10 passes, and no failures. Node's
reporter may prefix the summary with `#` or `ℹ`; on Node 22.20.0 it printed:

```text
ℹ tests 10
ℹ pass 10
ℹ fail 0
```

The tests inject standard `Response` objects, so they need no port, network,
key, or tokens. Read their names as a compact threat model:

| Case | Expected behavior |
| --- | --- |
| Baseline mode | Zero network requests |
| Valid provider response | Accept exactly one checked string |
| Model emits non-JSON | Use the fixed fallback |
| Model invents a count | Reject it even though the JSON shape is valid |
| Provider returns HTTP 429 | Make one request, never retry, use fallback |
| Request reaches timeout | Abort and use fallback |
| Response exceeds 64 KiB | Stop reading and use fallback |
| Endpoint returns HTML | Reject the content type and use fallback |
| External HTTP or missing hosted key | Stop before `fetch()` |
| Unexpected internal exception | Surface the bug instead of mislabeling it as provider failure |

The invented-count test is the important one. Structured output can prove
shape; it cannot prove meaning. Google's structured-output guidance makes the
same distinction: application code must still validate values. Here, a local
rule forbids digits in the optional sentence, while the trustworthy numeric
fact stays outside the model.

**Phase — inspect and configure one live route**

## 4. Trace one request end to end

Read `requestEncouragement()` from top to bottom:

```mermaid
flowchart TD
accTitle: The bounded model request and its distinct failure paths
accDescr: Checked integers enter either baseline or live mode. Baseline mode returns ordinary code without a request. Live mode validates configuration, makes one bounded request, checks the response envelope, then validates the model value locally. Expected provider, network, format, or model-value failures produce a visible deterministic fallback and receipt. Invalid configuration and unexpected programming faults stop visibly instead of being mislabeled as model failures.
    I["Checked integers<br/>owned by ordinary code"] --> M{"MODEL_MODE"}
    M -- baseline --> B["Deterministic fact<br/>and fixed message"]
    M -- live --> C{"HTTPS or loopback,<br/>model, key, timeout"}
    C -- invalid --> E["Stop with a visible<br/>configuration error"]
    C -- valid --> R["One minimized JSON request<br/>timeout + 64 KiB cap + no retry"]
    R --> P{"Network, HTTP, content type,<br/>and provider envelope valid?"}
    P -- expected failure --> F["Metadata receipt + visible<br/>deterministic fallback"]
    P -- valid --> J{"Model JSON has exactly one<br/>allowed, locally checked value?"}
    J -- no --> F
    J -- yes --> O["Metadata receipt + fact<br/>and optional model sentence"]
    R -. unexpected code fault .-> X["Surface the bug;<br/>do not call it a provider failure"]
```

The request uses the common OpenAI-compatible chat shape rather than a vendor
package. Ollama, Groq, and Google each document a compatible endpoint, so the
same readable code can teach the boundary across three access realities.
Compatibility is not identity: providers support different models and
features, and may change them. This example deliberately uses only the small
shared surface.

Notice what is absent:

- no browser code—the key exists only in this Node process;
- no prompt or output in logs;
- no automatic retry that could multiply cost or load;
- no tool call, file write, permission decision, or state change;
- no claim that JSON mode makes the sentence correct;
- no framework hiding where data crosses the network.

The receipt records endpoint origin, model ID, accepted/fallback outcome,
duration, and token counts if supplied. That is enough to measure reliability,
latency, and approximate cost without keeping the learner's text.

## 5. Protect configuration before adding a key

Copy the safe example:

```bash
cp example.env .env
```

On Windows Command Prompt:

```batch
copy example.env .env
```

Add this exact line to `.gitignore`:

```ignore
.env
```

Then verify:

```bash
git check-ignore -v .env
```

You should see the matching `.gitignore` rule. If the command prints nothing,
fix the ignore rule before adding a hosted key. Keep `example.env` in version
control because it contains names and safe defaults, never a credential.

If a real key has already entered a commit, ignoring the file is not enough.
Revoke the key at the provider, create a replacement, and follow
[protect an API key](../basics/protect-an-api-key.md).

## 6. Choose one live route

Start with only one. Free-tier availability, model IDs, and terms move, so
use the linked official model page instead of copying an old ID from a blog.
The two hosted routes below require users to be **18 or older**. Route A has
no provider account, but Ollama's [terms of service](https://ollama.com/terms)
also say "You must be at least 18 years old to use our services" (checked
2026-10-22). If you are under 18, skip the live call in step 7. The failure
test in step 8 calls no model service, so you can still run it after setting
`MODEL_MODE=live`.

### Route A — local Ollama, no account

First complete [run your first local model](../setup/ollama-first-local-model.md)
and pull the small model used there. Keep this in `.env`:

```ini
MODEL_MODE=live
MODEL_BASE_URL=http://127.0.0.1:11434/v1
MODEL_NAME=qwen2.5-coder:0.5b
MODEL_API_KEY=
MODEL_TIMEOUT_MS=30000
```

Ollama's official OpenAI-compatibility page documents
`http://localhost:11434/v1/`; a client may require an API-key field, but
Ollama ignores its value. This example sends no authorization header when the
local key is blank. A cold model may need time to load, which is why the
learning default is 30 seconds rather than the much tighter budget a warmed
production service might use.

### Route B — hosted Groq free tier

If you are 18 or older and the service is available in your jurisdiction,
create a key through the maintained [Groq entry](opportunities/model-apis/groq.md),
then use:

```ini
MODEL_MODE=live
MODEL_BASE_URL=https://api.groq.com/openai/v1
MODEL_NAME=PASTE_A_CURRENT_GROQ_MODEL_ID
MODEL_API_KEY=PASTE_YOUR_KEY_HERE
MODEL_TIMEOUT_MS=30000
```

Choose a currently supported chat model from Groq's official
[model list](https://console.groq.com/docs/models). Its compatibility
reference documents this base URL and JSON Object Mode. Groq notes that strict
schema conformance is model-dependent, which is another reason the local
validator remains mandatory.

### Route C — hosted Google AI Studio free tier

If you are 18 or older and Google lists your location as supported, create a
key through the maintained
[Google AI Studio entry](opportunities/model-apis/google-ai-studio.md), then:

```ini
MODEL_MODE=live
MODEL_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
MODEL_NAME=PASTE_A_CURRENT_GEMINI_MODEL_ID
MODEL_API_KEY=PASTE_YOUR_KEY_HERE
MODEL_TIMEOUT_MS=30000
```

Choose a current model from Google's official
[Gemini models page](https://ai.google.dev/gemini-api/docs/models).
Google documents the OpenAI-compatible base URL above. Its free-tier pricing
page says submitted content may be used to improve products, so do not replace
these two anonymous counts with private, confidential, or regulated data.

For any hosted route, inspect current free limits and data terms in the
[model API catalog](opportunities/model-apis/index.md) before relying on it.
A free allowance today is not a permanent guarantee or a privacy promise.

**Phase — exercise success, failure, and shutdown**

## 7. Make one real call

Run:

```bash
node --env-file=.env model-client.mjs 3 4
```

On success, the sentence can vary, but the shape should be:

```text
{"model_call":{"mode":"live","endpoint":"…","model":"…","outcome":"accepted","duration_ms":…,"input_tokens":…,"output_tokens":…}}
You recorded 3 of 4 sessions.
AN OPTIONAL SHORT SENTENCE
Source: model
```

The receipt appears on the error stream and the visible result on standard
output, so an operator can route them separately. Some providers do not return
token counts in the same form; their absence is honest.

Do not keep refreshing until you like the wording. That is hidden
cherry-picking and spends requests. Record the first output, ask:

- Does it obey the one-sentence contract?
- Does it make a factual or behavioral claim the app cannot know?
- Is it meaningfully more useful than the fixed baseline?
- Would you be comfortable showing it without a person pre-approving it?

One pleasant result is not evidence that the model has earned its place.

## 8. Force the unhappy path

Temporarily replace only the base URL in `.env`:

```ini
MODEL_BASE_URL=http://127.0.0.1:1/v1
```

Run the same command. Port 1 should have no model service, so the result should
end like this:

```text
You recorded 3 of 4 sessions.
You made time to learn. Decide what fits you next.
Source: fallback
Model unavailable (network_error); baseline shown.
```

The exact receipt duration can differ. The important evidence is that the
person still gets the deterministic fact, the failure is visible, and there
was no retry.

Restore the real base URL. If port 1 unexpectedly has a service on your
machine, choose another known-unused loopback port; do not point the failure
test at somebody else's server.

## 9. Prove the off switch

Set:

```ini
MODEL_MODE=baseline
```

Run again:

```bash
node --env-file=.env model-client.mjs 3 4
```

You should get `Source: baseline` and no receipt, because no request began.
The first automated test proves the same property with a fake `fetch()` that
would fail the test if called.

This is more than a development flag. An off switch lets a real system respond
to a provider incident, exhausted allowance, policy change, quality regression,
or privacy concern without losing its core job.

**Phase — transfer the method**

## 10. Transfer the pattern carefully

Replace one element at a time:

1. Keep the baseline and failure path.
2. Change the bounded task and minimum input.
3. Change the output contract and local validator together.
4. Add representative normal, edge, adversarial, and refusal cases.
5. Define a latency and cost budget before raising limits.
6. Only then compare providers or models.

Do not copy the encouragement validator into a medical summary, hiring tool,
content moderator, financial feature, or action-taking agent. Those tasks have
different harms, evidence requirements, human review, and often legal duties.
A reusable *method* is not a reusable *safety policy*.

This script is also not a production multi-user backend. Before serving other
people, add:

- **Authentication and a deletion/retention policy:**
  [sign-in is not permission](handbook/practice/authentication-privacy-and-consent.md#sign-in-is-not-permission)
  and
  [what a deletion request actually means](handbook/practice/authentication-privacy-and-consent.md#what-a-deletion-request-actually-means).
- **A spending cap:**
  [how to not get surprised](handbook/practice/what-ai-coding-costs.md#how-to-not-get-surprised),
  and the hard-spending-cap check in
  [hosting and deployment](tools/hosting-deployment/index.md).
- **Abuse handling and task-specific policy checks:**
  [if you build apps on top of an AI model](handbook/practice/security-basics-for-ai-coding.md#if-you-build-apps-on-top-of-an-ai-model).
- **Monitored fallback rates:** the receipts above are the raw data;
  [observability tools](tools/evals-observability/index.md#observability)
  collect them over time.
- **Provider-term review:** each provider's dated
  [model API entry](opportunities/model-apis/index.md).

You also need per-user and global quotas and concurrency control; those are
not covered here. Keep important permissions and actions in deterministic code.

## If something goes wrong

- **`Configuration error: MODEL_NAME is required`:** replace the placeholder
  with an exact current model ID. Do not guess one.
- **`Configuration error: MODEL_API_KEY is required`:** a hosted endpoint
  needs a key. Put it in ignored `.env`, not the source file.
- **`Configuration error` about HTTPS:** external plain HTTP is rejected.
  HTTPS is mandatory; only loopback development endpoints may use HTTP.
- **`http_401` or `http_403`:** check the key, account, model access, and
  provider region. Do not print the key while debugging.
- **`http_404`:** verify both the provider's documented compatible base URL
  and current model ID. A retired model is not fixed by retrying.
- **`http_429`:** the free allowance or rate limit was reached. Stop. Keep the
  fallback, inspect the provider console, and retry later—not in a loop.
- **`timeout`:** a local model may still be loading, or a hosted service may
  be slow. Check once, measure, and choose a justified cap; never remove the
  timeout.
- **`invalid_model_json` or `invalid_model_output`:** the boundary worked.
  Inspect the behavior with non-sensitive test inputs. Do not weaken the
  validator just to turn the receipt green.
- **`response_too_large`:** reject it. A one-sentence task never needs more
  than 64 KiB.
- **Tests pass but the live call fails:** the tests prove your client behavior,
  not the provider account, network, availability, or current model catalog.
  Diagnose those as separate boundaries.

## Reflect without AI

1. Which output remains trustworthy when the model contradicts it, and why?
2. Why does valid JSON fail to prove a sentence is appropriate?
3. What private data did this task avoid sending?
4. What does “no retry” protect?
5. Which receipt fields help operations, and why are prompt and output absent?
6. What evidence would make you remove this model feature?

<details>
  <summary>What a strong answer names</summary>

- **On which line survives** — A strong answer names the fact line `You recorded
  3 of 4 sessions.` as the value `buildBaseline()` computes from the two checked
  integers, and explains that the model only ever receives those counts and
  returns one `encouragement` string, so it has no path to reach the number it
  might contradict. *Thin:* “The baseline is trustworthy because no AI touched
  it” — no account of which code owns the number.
- **On shape versus meaning** — A strong answer separates the two checks:
  `response_format: {type: 'json_object'}` and the single-key `encouragement`
  test prove shape, while the invented-count case shows a perfectly shaped
  object can still assert a number nobody verified, which is why
  `validateEncouragement()` runs afterward on digits, links, and the
  80-character cap. *Thin:* “Models can hallucinate, so JSON is not enough” —
  true, but names no check.
- **On what was withheld** — A strong answer names exactly what the user message
  carries — `task`, `sessions`, `goal` — against what was left out (name, study
  notes, account record, free text), and notes the receipt keeps metadata only,
  which matters most on Route C where Google's free tier may use submitted
  content. *Thin:* “Nothing personal was sent” — without naming the two integers
  that were.
- **On the no-retry rule** — A strong answer names what a retry loop would
  multiply — the `http_429` free allowance, load on the provider, and a wait
  already capped at 30 seconds by `MODEL_TIMEOUT_MS` — and adds that one attempt
  keeps the failure honest as `Source: fallback` rather than buried under quiet
  re-attempts. *Thin:* “It saves money” — cost only, silent on load, latency,
  and visibility.
- **On the receipt's fields** — A strong answer pairs each field with the
  question it answers — `outcome` (`accepted` versus `fallback:network_error`)
  gives a reliability rate, `duration_ms` a latency budget,
  `input_tokens`/`output_tokens` an approximate cost, `endpoint` and `model` the
  route — and says prompt and output are absent because logging them would store
  the learner's text and undo the minimized input. *Thin:* “The receipt helps
  with debugging” — no field named, no reason for the omission.
- **On evidence to remove it** — A strong answer commits to something readable
  off the receipts and a threshold set before the decision — a fallback rate, a
  `duration_ms` ceiling, repeated `invalid_model_output` rejections — and states
  what the sentence would have to beat, namely the fixed baseline string, with
  `MODEL_MODE=baseline` as the one-line exit. *Thin:* “I would remove it if it
  stopped being useful” — no measure, no threshold chosen in advance.

</details>

## What you learned

You kept the product outside the model: working baseline, minimal input,
server-side key, bounded request, local output checks, time and byte limits,
metadata receipt, visible fallback, and a tested off switch.

The deeper lesson is architectural: a model response is untrusted input from
a variable external dependency. Useful systems decide locally what it may
influence and remain honest when it is unavailable.

## Next step

Keep the model off until you can say what “better than the baseline” means.
If the feature must use project documents or policies, first
[ground one answer in checked evidence](./ground-one-answer-in-evidence.md):
retrieve before generating, expose a known miss, abstain on a corpus gap, and
test citations and access boundaries. Then
[build a tiny eval](../projects/build-a-tiny-eval.md) to learn graders, trials
and grader checks. Its fake model is an agent, not this call, so swapping in a
real provider needs a prompt and output parsing this site does not yet teach;
for real-provider trials use the
[evals tools](tools/evals-observability/index.md). For this feature, you can
already measure reliability. The receipt goes to the error stream, so collect
it with `2>>`:

```bash
for i in 1 2 3; do node --env-file=.env model-client.mjs 3 4 2>>receipts.log; done
```

Count `accepted` against `fallback:*` in `receipts.log`. That tells you how
often a call succeeds and passes the validator, not whether the sentence is
good. Do not jump from one successful call to an autonomous agent.

## Primary sources

Checked 2026-07-27:

- Ollama, [OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)
  — local base URL, chat-completions endpoint, JSON mode, and ignored client
  key.
- Groq, [OpenAI compatibility](https://console.groq.com/docs/openai) and
  [structured outputs](https://console.groq.com/docs/structured-outputs) —
  hosted base URL, JSON Object Mode, and model-dependent strict conformance.
- Google, [OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai)
  and [structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
  — hosted base URL and the requirement to validate structured values in
  application code.
- Node.js, [command-line options](https://nodejs.org/api/cli.html#--env-filefile)
  — built-in `.env` loading used by the run command.
