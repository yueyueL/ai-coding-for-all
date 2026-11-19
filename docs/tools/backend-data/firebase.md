---
title: Firebase
sidebar_position: 6
description: "Google's app backend — database, sign-in, and hosting — on a no-cost plan that needs no payment method."
level: newcomer
language: English
cost: free-tier
access: "Create a project on the no-cost Spark plan; the pricing page states 'No payment method needed'. Spark includes daily quotas for Firestore, a Realtime Database allowance, hosting, and 50,000 monthly active users for the common sign-in methods. Phone sign-in is listed as not applicable on Spark, and some products require the pay-as-you-go Blaze plan."
homepage: "https://firebase.google.com/"
source: "https://firebase.google.com/pricing"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Global; you choose a data location per product"
access_status: open
access_account: free
last_checked: "2026-09-20"
---

Firebase is Google's bundle of app services: a document database (Firestore or
the older Realtime Database), user sign-in, file storage, and hosting, all
reachable from one client library. It suits mobile and web apps where you would
rather not run a server at all.

## Why it's here

The no-cost Spark plan is one of the few backends that needs no payment method
on file at all, which makes it a safe place to learn what sign-in, permissions,
and stored data actually involve. Its data model is not SQL, so treat it as a
different skill rather than a substitute for the Postgres and SQLite entries
here.

## How to access it

1. Create a Firebase project and keep it on the Spark plan.
2. Choose Firestore or the Realtime Database deliberately — different data
   models, different quotas.
3. Write security rules before you add data: deny everything, then allow the
   smallest thing your app needs.
4. Add sign-in with one of the included methods.
5. Use the local emulator suite while you experiment, so practice runs do not
   spend quota or touch live records.

## Free and affordable access

Checked on the pricing page 2026-09-20. Spark is described as "No-cost" with
"No payment method needed":

- Firestore: "1 GiB total" stored, "50K reads/day", "20K writes/day",
  "20K deletes/day", "10 GiB/month" network egress.
- Realtime Database: "100" simultaneous connections, "1 GB" stored,
  "10 GB/month" downloads. Hosting: "10 GB" storage, "360 MB/day" transfer.
- Authentication: "50K MAUs" for the ordinary sign-in methods. Phone sign-in is
  shown as "Not applicable" on Spark.
- The paid step is Blaze, "Pay as you go", which keeps the "No-cost usage from
  Spark plan included" and unlocks more services.

## Good to know

- **Firebase is not Firebase Studio.** The backend platform described here is a
  different product from the browser IDE at firebase.studio, which Google is
  shutting down — see its dated card on the
  [app builders](tools/app-builders/index.md#shelf-entry-firebase-studio)
  shelf. Old tutorials mix the names.
- Spark has no payment method attached, so a quota is a stop sign, not a bill.
  Moving to Blaze changes that: usage then costs money, so set a budget alert
  the same day you upgrade and remember alerts are not hard caps.
- The Firebase config values in your web app are not secrets. Security rules
  are what protect the data. Test them with a second account trying to read the
  first account's records.
- Firestore counts every document read against the daily quota (on Spark
  nothing is billed — it is counted), so a screen that loads a whole collection
  to show five items burns the day's allowance fast.
- **Nothing pauses for idleness here**, so there is no keep-warm job to write.
  The quotas above are daily and reset daily; a project you ignore for a month
  is exactly where you left it.
- **The export you would expect is not on the free plan.** Firestore's
  [export and import docs](https://firebase.google.com/docs/firestore/manage-data/export-import)
  state: "Only Google Cloud projects with billing enabled can use the export and
  import functionality", with a note that "Firebase projects must be on the
  Blaze plan to use the managed export and import service". So
  `gcloud firestore export gs://[BUCKET_NAME] --database=[DATABASE]` — the
  documented command — is unavailable to you while you are on Spark. On the free
  plan your export is a script you write yourself that reads each collection
  through the SDK and writes JSON, and every document it reads counts against
  the daily read quota. Write it early, on a small dataset.
- The data model and client libraries are Google-specific; between that and the
  export gate above, moving away is a rewrite, not an export. That is the price
  of the no-payment-method convenience, and it is worth knowing on day one
  rather than in month six.
- **An agent can reach the project through Firebase's MCP server.**
  `npx -y firebase-tools@latest mcp` lets Claude Code, Cursor, VS Code Copilot
  and other MCP clients manage Authentication users, read, add, update and
  delete Cloud Firestore documents, and read your Firestore and Storage
  security rules. It runs with the same credentials that authorize your
  Firebase CLI, so point it at a test project and pass `--only` to expose just
  the feature groups you need
  ([Firebase MCP server docs](https://firebase.google.com/docs/ai-assistance/mcp-server),
  read on 2026-09-25).

## Related

- Overview: [Databases & sign-in](tools/backend-data/index.md)
- Handbook: [Authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
- Builders that ship apps: [App builders](tools/app-builders/index.md)
- Start smaller: [Add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
