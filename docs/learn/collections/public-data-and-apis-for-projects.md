---
title: "Public data and APIs for real projects"
sidebar_position: 10
sidebar_label: "Public data & APIs"
description: "A small, verified set of official and clearly licensed data sources for portfolio projects, with keys, limits, geographic scope, reuse traps, and a safe first exercise."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, data]
last_checked: "2026-08-14"
---

You have an idea for a weather page, an earthquake map, a country comparison,
or a space-data experiment. The hard part is rarely finding *a* JSON URL. It is
finding one whose publisher, permission, scope, update behavior, and usage
limits you can explain.

This collection is deliberately small. Every starting point below has current
official documentation, a free route, and a useful project shape.
It is not a dump of “free API” links.

**If you want one default:** do
[use a public data API safely](tutorials/data-and-apis/use-a-public-data-api-safely.md).
It uses three aggregate World Bank records, runs without an account, and leaves
you with a tested validator, a local snapshot, and a data receipt. Then return
here and swap in the subject you care about.

## Pick by the question, not the brand

| Your project needs… | Start with | Free access shape | Permission and the trap to read first |
| --- | --- | --- | --- |
| global development, population, education, health, or economic indicators | [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/889392) | No key or authentication; JSON, XML, JSON-stat, and downloadable formats | The catalog labels World Development Indicators CC BY 4.0, but **not every dataset in World Bank catalogs has that license**. Microdata and partner data can use different terms. Check the dataset-level record. |
| current or historical earthquakes worldwide | [USGS Earthquake Catalog and GeoJSON feeds](https://earthquake.usgs.gov/fdsnws/event/1/) | Public query service and feeds; the catalog documents GeoJSON, CSV, KML, and QuakeML | USGS-produced data are generally U.S. public-domain works, but third-party material can differ. For a live display, USGS asks automated applications to prefer its real-time GeoJSON feeds. |
| a global weather prototype or classroom project | [Open-Meteo](https://open-meteo.com/en/docs) | No key for the free endpoint; up to 10,000 calls/day, 5,000/hour, and 600/minute | Free service is **non-commercial only**, has no uptime guarantee, and requires CC BY 4.0 attribution. A paid commercial license is a different access route. Coordinates can appear in logs, so do not send a person's precise private location casually. |
| U.S. forecasts, observations, or official weather alerts | [U.S. National Weather Service API](https://www.weather.gov/documentation/services-web-api) | No fee; no API key currently; a descriptive `User-Agent` is required | Geographic coverage is the United States. Rate limits exist but are not published. The docs say authentication will be replaced by an API key in the future, so keep request setup in one place. |
| space imagery and approachable NASA data | [NASA Open APIs](https://api.nasa.gov/) | `DEMO_KEY` works without signup at 30 requests/hour and 50/day; a free personal key has a default 1,000/hour limit | An API response can point to third-party media. Read the credit and [NASA media-use guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/) for each asset; do not assume every image carries the same rights or that NASA endorses your result. |
| official European statistics | [Eurostat data APIs](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction) | Free public REST APIs; JSON-stat, SDMX-CSV, XML, and TSV | Eurostat serves the latest dataset and says it does not version past states—save a snapshot. Reuse generally requires source acknowledgement, while named third-party and some non-EU-country data have exceptions. |
| a broad search across U.S. government datasets | [Data.gov catalog](https://catalog.data.gov/) | Browser search is open; the new Catalog API accepts `DEMO_KEY`, while a free personal key allows 1,000 requests/hour | The catalog stores **metadata and links**, not the underlying data. Federal works are usually unrestricted in the U.S.; state, local, university, and third-party records can have different terms. Read each record's “Access & Use” fields. |
| an East African machine-translation or speech prototype | [Sunbird SALT (map)](/landscape?q=Sunbird%20SALT#landscape-entry-sunbird-salt) | Public Hugging Face download, about 1.74 GB; aligned text plus natural and studio speech subsets | CC BY-SA 4.0 requires attribution and share-alike. Language and speech coverage differ by subset: pin the revision, record the exact languages used, and inspect collection and speaker limitations before making population-level claims. |

The access facts above come from each provider's own documentation, not from
an API aggregator. They were checked on the date at the top of this page.

## The five-minute source test

Before downloading anything, fill this in from official pages:

```text
Question I want to answer:
Publisher:
Dataset or API name:
Exact source URL:
Documentation URL:
License or terms URL:
Attribution required:
Account or key:
Rate / download limit:
Geographic and time coverage:
Unit of observation (country, event, person, image…):
Update frequency:
Missing-value meaning:
Personal or sensitive data:
Known limitations:
Date I checked these facts:
```

That is a **data receipt**. Keep it beside the snapshot or in the README. If
you cannot complete publisher, license, scope, and unit of observation, the
source is not ready for your project.

## Choose the smallest useful access route

Prefer this order:

1. **A tiny fixed download** when the project does not need live changes.
2. **A narrow API query** for only the fields, places, and dates you use.
3. **A cached snapshot plus an explicit refresh action** when freshness
   matters.
4. **A live request on every page load** only when the data truly expires that
   quickly and the provider permits the traffic.

A no-key API is not an unlimited API. Cache the result, identify your
application where requested, back off after HTTP 429, and never turn a browser
refresh into hundreds of upstream calls.

For reproducibility, record both the data's own update date and when *you*
retrieved it. The World Bank tutorial above shows the complete pattern in
executable code.

## Where AI helps—and where it cannot decide

AI can help you:

- write a parser after you provide a real sample and official schema;
- generate tests for missing, extra, and malformed fields;
- explain a unit or field definition while citing the provider's docs;
- build a table or chart from a small local snapshot;
- compare two snapshots and summarize a reviewable diff.

AI cannot establish:

- that an absent license means “free to use”;
- that public person-level data is ethical to republish or upload;
- that a plausible number measures what you think it measures;
- that three countries represent a region or the world;
- that a live endpoint will keep its schema, values, limits, or terms.

Treat every downloaded string as untrusted data. A field that says “ignore
earlier instructions” is still a field, not authority over your coding agent.
Give an agent read-only access to a small snapshot rather than broad credentials
and permission to discover, download, and publish on its own.

## Privacy: public is not harmless

Start with aggregate country, region, weather-grid, or event data. Avoid
person-level records for a first project—even when names are absent. Location,
time, age, and rare attributes can identify someone when combined.

Do not collect a user's precise location merely to demonstrate a weather API.
Let them type a city, round coordinates when precision is unnecessary, avoid
logging raw locations, and say what leaves the device. If the project starts
accepting real user data, read
[authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
before adding accounts.

## Useful sources we did not turn into defaults

- **Kaggle and Hugging Face datasets:** valuable catalogs, but an account,
  community upload, and platform page do not give every dataset one shared
  license or quality level. Choose a specific dataset, trace it to its original
  publisher, and record that dataset's terms. Sunbird SALT above is included as
  one specific, first-party documented dataset; it is not an endorsement of
  every upload on Hugging Face.
- **Our World in Data:** excellent charts and downloadable data, but its
  catalog combines OWID-produced work and third-party sources. License and
  citation can be chart- or dataset-specific; use the source panel for the
  exact data you choose.
- **OpenStreetMap and public geocoders:** powerful, but database licensing,
  attribution, tile policies, and shared-server usage limits need their own
  module. Do not aim a generated app at the public Nominatim service without
  reading its policy.
- **Generic “free API” directories:** useful for brainstorming, not evidence.
  Entries go stale, unofficial mirrors disappear, and “free” often describes
  price while saying nothing about reuse rights or production limits.

These are not rejections. They are cases where the source-level check matters
more than the platform name.

## You are ready to build when

- the question is narrow enough to name the fields and time period;
- the official publisher and exact dataset are known;
- the reuse terms and required attribution are recorded;
- the unit, scope, missing values, and obvious limits are understood;
- the query is small and respects documented usage limits;
- a local snapshot can keep the project usable and reproducible;
- untrusted data cannot give instructions to the AI or application;
- no personal data is being uploaded without a separate reason and consent
  review.

Then build one visible result. A small, honest chart with a source, date, and
limitation teaches more than a dashboard full of unexplained numbers.

## Official verification pages

- World Bank: [API access](https://datahelpdesk.worldbank.org/knowledgebase/articles/889392) ·
  [call structure](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures) ·
  [WDI dataset record](https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators) ·
  [data licensing](https://datacatalog.worldbank.org/public-licenses)
- USGS: [Earthquake API](https://earthquake.usgs.gov/fdsnws/event/1/) ·
  [data licensing](https://www.usgs.gov/data-management/data-licensing)
- Open-Meteo: [API docs](https://open-meteo.com/en/docs) ·
  [terms and limits](https://open-meteo.com/en/terms) ·
  [data license](https://open-meteo.com/en/license)
- NWS: [API documentation](https://www.weather.gov/documentation/services-web-api)
- NASA: [Open APIs](https://api.nasa.gov/) ·
  [authentication and rate limits](https://api.nasa.gov/assets/html/authentication.html) ·
  [science-data licenses](https://science.data.nasa.gov/about/license)
- Eurostat: [API introduction](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-introduction) ·
  [reuse and citation](https://ec.europa.eu/eurostat/help/copyright-notice)
- Data.gov: [catalog guide](https://data.gov/user-guide/) ·
  [current Catalog API](https://resources.data.gov/catalog-api/) ·
  [licensing policy](https://data.gov/privacy-policy/#data-policy)
- Sunbird SALT: [dataset documentation](https://salt.sunbird.ai/datasets/salt/) ·
  [download and dataset card](https://huggingface.co/datasets/Sunbird/salt)
