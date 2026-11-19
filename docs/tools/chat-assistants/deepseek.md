---
title: DeepSeek
sidebar_position: 5
description: A free hosted chat assistant with search and file reading; prompts and account data follow DeepSeek's China-based service and privacy terms.
level: newcomer
language: English (works with prompts in many languages)
cost: free
access: Use the official web service or app and sign in with email or a supported third-party account. The consumer app is free with no ads or in-app purchases; API use is a separate paid service.
source: "https://chat.deepseek.com/"
tags: [newcomer, free, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Provider-supported jurisdictions; export, sanctions, app-store and local service restrictions apply"
access_region_source: "https://cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html"
access_status: open
access_account: free
last_checked: "2026-10-22"
---

DeepSeek is an official hosted chatbot for general questions, coding help,
web search, file upload and text extraction. Chat history can synchronize
across the web and mobile apps.

## Choose the right DeepSeek route

| What you want to do | Start here | What you are getting |
| --- | --- | --- |
| Ask about code in a browser or phone app | This chat guide | The hosted consumer service and its account/data rules |
| Call a model from your own application | [DeepSeek API](opportunities/model-apis/deepseek-api.md) | Separately metered developer access; free chat does not fund it |
| Download weights and run a model yourself | [DeepSeek model-family card](tools/ai-stack/models.md#shelf-entry-deepseek-model) | The publisher's model and licence evidence; you supply compatible hardware and a runner |

The shared name does not make those three routes interchangeable. If keeping
code off a hosted service is your priority, start with the
[local-model overview](tools/local-models/index.md) before choosing a download.

## How to access it

1. Open [chat.deepseek.com](https://chat.deepseek.com/) or use the
   [official app links](https://www.deepseek.com/en/download/).
2. Sign in using email or a supported Google or Apple account.
3. Keep to the official DeepSeek domains and app-store publisher; lookalike
   sites may proxy prompts or credentials through unrelated services.

## Try one small coding task

[Change code you didn't write](tutorials/basics/change-code-you-didnt-write.md)
uses a tiny web page: understand it, request one visible change, then check
the result. Its stated time is about 30 minutes on a phone or computer, with
a separate no-account route. Use DeepSeek as the **explainer** and run the
page through the tutorial's browser/save instructions; this does not assume
the chatbot can execute or host your project.

Keep the original working page, ask about one confusing line first, and
compare the generated change with your requested result. If the assistant
is unavailable, the same lesson works through its no-account route or another
[chat assistant](tools/chat-assistants/index.md).

## Cost and capability boundary

- The official consumer app is free. DeepSeek's
  [download page](https://www.deepseek.com/en/download/) says you can chat
  with its models for free, and its app-store listings show no ads or in-app
  purchases (checked 2026-10-22).
- This benefit covers chat. It does not include developer API balance,
  reusable cloud compute, GPU capacity, a coding workspace, or paid
  third-party tools.
- Search and file reading can help explain code, but DeepSeek does not publish
  a guarantee that every answer, citation, generated file or service feature
  will be correct or continuously available.

## Data and account boundary

- DeepSeek's privacy policy covers account details, prompts, uploads, chat
  history, device information, logs and approximate location. It says service
  data may be processed on servers in China and used to operate, develop and
  improve the service and its models (checked 2026-10-22).
- Do not send proprietary source code, secrets, personal records or regulated
  data unless your organization has approved the provider and processing
  terms.
- Users below the applicable adult age need guardian consent under the current
  [terms](https://cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html)
  (checked 2026-10-22). Export and sanctions rules can also restrict access.
- You retain rights in your inputs and receive any provider-held rights in
  outputs, but outputs may be inaccurate, non-unique, or require human review.

## Related

- Continue learning: [Prompting and context](skills/prompting-and-context.md)
  and [Verify everything](handbook/practice/verify-everything.md)
- Compare account and device routes: [ChatGPT](./chatgpt.md) · [Gemini](./gemini.md)
- [Chat assistants overview](/docs/tools/chat-assistants/)
- [Security basics for AI coding](/docs/handbook/practice/security-basics-for-ai-coding)
- [DeepSeek API](/docs/opportunities/model-apis/deepseek-api)
