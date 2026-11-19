---
title: "Package hallucinations in code-generating LLMs"
sidebar_position: 33
description: A peer-reviewed study measures fabricated Python and JavaScript package recommendations across 16 models and tests several mitigations.
level: advanced
language: English
cost: free
access: "Read the paper, prepublication copy, presentation, and citation free on the USENIX page without an account."
source: "https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen"
format: reading
made_by: university
tags: [advanced, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-26"
study_design: benchmark
publication_status: peer-reviewed
study_population: "576,000 generated Python and JavaScript code samples from 16 commercial and open-source models."
---

An invented package name becomes a security problem when someone registers
that name and waits for a developer to install it.

## Why it's here

This is a direct bridge from a familiar model failure—fabricating plausible
details—to a real software supply-chain attack surface. It also tests
mitigations rather than only counting failures.

## What it measured

Researchers generated 576,000 Python and JavaScript samples with 16 models,
identified package recommendations that did not exist in the relevant
registries, measured whether names repeated, and evaluated mitigation methods
including retrieval, fine-tuning, and self-correction.

## What it found

The study reports average hallucinated-package rates of at least 5.2% for the
commercial models and 21.7% for the open-source models it tested, producing
205,474 unique fabricated names. Some invented names recurred, creating the
condition an attacker could exploit. Mitigations reduced hallucinations but
introduced tradeoffs; none turned generated install commands into evidence.

## What it cannot tell you

The model set reflects the study period, not every current model. A fabricated
name is an exposure, not proof that malware was installed, and the researchers
deliberately did not publish packages under invented names. Python and
JavaScript do not represent every ecosystem.

## Read next

Practice the repository and publisher checks in
[dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md).
Once the manual check is familiar,
[GuardDog](/landscape?q=GuardDog#landscape-entry-guarddog) scans a named
registry package for malicious behaviour and metadata locally, before you
install it — a check on what a registered name does, not on whether it is the
package you meant. Then read
[InjecAgent](learn/research-evidence/injecagent.md) for risks created when a
model can act on untrusted content.
