---
title: "Review, test & secure code: overview"
sidebar_position: 1
description: Tools that check your work — code review, tests and linters, accessibility audits, and security and dependency scanners — including where AI review helps and where it doesn't.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import codeReviewShelf from '@generated/materials-index/default/shelf-code-review.json';
import testingDebuggingPerformanceShelf from '@generated/materials-index/default/shelf-testing-debugging-performance.json';
import securitySupplyChainShelf from '@generated/materials-index/default/shelf-security-supply-chain.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

Writing code faster makes *checking* code matter more, not less. This
category collects tools that inspect what you (or an AI) built: AI code
review, tests and linters, accessibility and page audits, and security and
dependency scanning. To understand or reorganise a codebase rather than check
it, use [understand & maintain a codebase](tools/codebase/index.md).

If the software itself calls a model, keep these checks for its deterministic
code and add the separate
[AI evals & observability](tools/evals-observability/index.md) layer for
behavior that can vary across tasks and runs. An eval does not replace unit,
security, dependency, or accessibility tests.

## Short answer

**If you run one check today, run [Gitleaks](./gitleaks.md)**: it is free,
runs in your own repository, and catches secrets in files and
[Git](start-here/glossary.md#git) history.

<GuidedToolsTable />

A secret in Git history is the mistake that editing the code later cannot
undo. Its maintainer has declared Gitleaks feature complete
— security patches only, with new work moving to Betterleaks (README, read
2026-09-02) — so pin the release you verify, as its entry explains.

## What do you want to check?

Testing tools split by the kind of check, and security tools by the failure
they catch first. Code review tools are one group — AI reviewers for pull
requests, plus three tools around the review itself: a structural diff,
stacked pull requests, and linter findings posted on the changed lines — and
are listed in full below. Counts are live.

### Test and lint

<ShelfRoutes data={testingDebuggingPerformanceShelf} />

### Secure the code and what it depends on

<ShelfRoutes data={securitySupplyChainShelf} />

## Choose by the failure you need to catch

| Failure | Tool shape | What to verify |
| --- | --- | --- |
| Secret committed now or in history | [Secret scanner, local or on GitHub](#shelf-group-security-supply-chain-secrets) | History coverage, custom rules, and CI integration |
| Unsafe source pattern, or a running app that can be attacked | [Static rule scanner, or a scanner that tests the running app](#shelf-group-security-supply-chain-code) | Language support, local execution, rule provenance, and false positives; scan only an app you own |
| Vulnerable dependency or container | [Supply-chain scanner or update bot](#shelf-group-security-supply-chain-deps) | Offline database behavior, manifest coverage, fix evidence, and account requirement |
| Malicious or lookalike package that no advisory names yet | [Package behavior and metadata check](#shelf-group-security-supply-chain-deps) | What it reads (metadata, install scripts, source), where the scan runs, and the limit that a clean result cannot confirm it is the package you meant |
| Security bug in a CI workflow's configuration, or an unsigned release | [CI configuration linter, signing tool](#shelf-group-security-supply-chain-ci) | Which CI files it reads (GitHub Actions, Dependabot, pre-commit) and whether it runs on every workflow change |
| A coding agent, MCP server or sandbox that can reach more than you meant | Agent-setup audit | What it inspects (agent configuration, MCP servers, the sandbox from inside), and whether it sends anything to a hosted service |
| Inconsistent or sloppy code before review | [Linter and formatter](#shelf-group-testing-debugging-performance-scan) | Language support, a shared configuration, and whether it runs on every commit |
| A type error, such as a wrong argument or an unhandled empty value | [Type checker or static analyser](#shelf-group-testing-debugging-performance-scan) | Which language it reads, whether it accepts partly annotated code, and a baseline so only new errors fail |
| An API that crashes or drifts from its own schema | [API client with assertions, or a schema-driven test generator](#shelf-group-testing-debugging-performance-run) | Whether requests live as files in the repository, a command-line runner for CI, and OpenAPI or GraphQL support |
| Missing tests for existing behavior | [Mutation tester, property-based test, or test generator](#shelf-group-testing-debugging-performance-generate) | Supported language/interface and whether generated tests fail when behavior breaks |
| Pull-request reasoning and explanation | Review agent | Repository visibility, data handling, review limits, and human approval |
| Inaccessible rendered interface | [Accessibility page audit](#shelf-group-testing-debugging-performance-a11y) | Browser/platform coverage and the manual checks automation cannot replace |

## Choose something else if...

Use an accessibility route when the rendered UI is the question, a
supply-chain route before accepting an unfamiliar dependency, and
[AI evals & observability](tools/evals-observability/index.md) when the software
itself calls a model. To learn an unfamiliar codebase, or change it in one
reviewable sweep, use
[understand & maintain a codebase](tools/codebase/index.md).

## The complete shelf

<ShelfLandscape
  data={[
    codeReviewShelf,
    testingDebuggingPerformanceShelf,
    securitySupplyChainShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

AI makes specific mistakes — plausible-but-vulnerable code, and invented or
lookalike dependencies an attacker can register. No single tool catches all
of that, so the shelf is grouped by what each tool checks. Treat every price as
**verify**: hosted plans change often, while an open-source engine may still
need paid infrastructure or a separate service. The dated entry is the
canonical place for current plan and source evidence.

An AI reviewer is a second opinion, not a verdict. A durable free workflow is
layered, and every finding still needs human review.

## Build a layered check, not a product pile

1. Scan files and history for secrets before sharing or publishing.
2. Run the formatter, linter, type checker, and tests the project already has.
   If it has none yet, the shelf has checkers by language: the type checker
   [mypy](#shelf-entry-mypy) for Python, the static analyser
   [PHPStan](#shelf-entry-phpstan) for PHP, and
   [golangci-lint](#shelf-entry-golangci-lint), which runs Go linters from one
   configuration. For an API an agent built,
   [Schemathesis](#shelf-entry-schemathesis) generates property-based tests
   from its OpenAPI or GraphQL schema.
3. Check new dependencies for known vulnerabilities and inspect the project
   behind an unfamiliar package before installing it. The reusable habit is in
   [dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md).
4. Add static security rules for the languages and failure modes in the project.
5. Test the rendered interface with automated accessibility checks and a manual
   keyboard and screen-reader pass; automation cannot certify accessibility.
6. Use an AI review only after deterministic checks, and verify each finding.

Test tools that generate tests need their own test: deliberately change the
behavior and watch the generated test fail. A test that never fails is not
evidence, however convincing its prose looks.

### Using AI itself as the reviewer

You don't need a dedicated product to start: asking one AI to review
another's output catches real problems, and
[AI in code review](skills/ai-assisted-code-review.md) shows the workflow.
Remember the limit — an AI reviewer is a second draft opinion, not a
verdict. The checking habits in
[verify everything](handbook/practice/verify-everything.md) stay yours.

A solo developer can assemble a useful local checking path without buying a
hosted review plan. Private-repository, team, retention, and usage limits still
need to be checked on each entry.
