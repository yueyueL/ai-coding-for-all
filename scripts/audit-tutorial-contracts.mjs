#!/usr/bin/env node

// Advisory by design: a gap is reported for maintainer review but does not
// fail CI. Operational failures (bad arguments, unreadable files) still exit
// non-zero so an empty report cannot masquerade as a successful audit.

import path from 'node:path';

import {auditTutorialDirectory, FACETS} from './lib/tutorial-contract-audit.mjs';

function parseOptions(args) {
  let json = false;
  let verbose = false;
  for (const arg of args) {
    if (arg === '--json' && !json) json = true;
    else if (arg === '--verbose' && !verbose) verbose = true;
    else throw new Error(`unknown or duplicate option '${arg}'`);
  }
  return {json, verbose};
}

function formatEvidence(facet) {
  if (facet.status === 'present') return `${facet.kind}@${facet.line}`;
  if (facet.status === 'review') {
    return facet.line
      ? `review:${facet.kind ?? 'semantic'}@${facet.line}`
      : `review:${facet.kind ?? 'semantic'}`;
  }
  if (facet.status === 'not-applicable') return 'n/a';
  return 'missing';
}

function printHuman(report, verbose) {
  const aggregate = {present: 0, review: 0, missing: 0, 'not-applicable': 0};
  for (const tutorial of report.tutorials) {
    for (const facet of Object.values(tutorial.facets)) aggregate[facet.status] += 1;
  }
  console.log(
    `tutorial contracts — ${report.tutorialCount} tutorials, ${report.excludedCount} indexes/supporting documents excluded, ${report.totalWordCount.toLocaleString('en-US')} body whitespace words`,
  );
  console.log(
    `evidence — ${aggregate.present} present, ${aggregate.review} needs review, ${aggregate.missing} missing, ${aggregate['not-applicable']} justified not applicable`,
  );

  for (const tutorial of report.tutorials) {
    const attention = Object.values(tutorial.facets).some(
      (facet) => facet.status === 'missing' || facet.status === 'review',
    );
    if (!verbose && !attention) continue;
    const cells = FACETS.map(
      (facet) => `${facet}=${formatEvidence(tutorial.facets[facet])}`,
    );
    console.log(`- ${tutorial.path} [${tutorial.tutorialStatus}] ${cells.join(' · ')}`);
    if (verbose) {
      for (const facetName of FACETS) {
        const facet = tutorial.facets[facetName];
        const detail = facet.excerpt ?? facet.reason;
        console.log(`    ${facetName}: ${facet.status} — ${detail}`);
      }
    }
  }
  console.log('advisory only — inspect missing/review rows; this command does not change files or fail on content gaps');
}

try {
  const options = parseOptions(process.argv.slice(2));
  const report = auditTutorialDirectory(path.join(process.cwd(), 'docs'));
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else printHuman(report, options.verbose);
} catch (error) {
  console.error(`audit:tutorial-contracts: ${error.message}`);
  process.exitCode = 1;
}
