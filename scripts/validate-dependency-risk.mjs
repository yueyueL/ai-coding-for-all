// Advisory dependency check. Kept out of `npm run check`: registry uptime is
// not source correctness and must not make deployments intermittent. Run this
// explicitly and let Dependabot propose compatible updates.

import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const severities = ['info', 'low', 'moderate', 'high', 'critical'];
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;

// A registry failure can also be valid JSON. Validate the complete fields used
// by the policy before interpreting absent data as a clean dependency audit.
export function validateAuditResult(result) {
  if (result.error) throw new Error('npm audit could not start');
  if (result.signal) throw new Error('npm audit was terminated by a signal');
  if (result.status !== 0 && result.status !== 1) throw new Error('npm audit did not complete successfully');
  let report;
  try { report = JSON.parse(result.stdout); }
  catch { throw new Error('npm audit did not return valid JSON'); }
  if (!record(report) || Object.hasOwn(report, 'error')) throw new Error('npm audit returned an error response');
  if (report.auditReportVersion !== 2 || !record(report.vulnerabilities)
      || !record(report.metadata) || !record(report.metadata.vulnerabilities)) {
    throw new Error('npm audit returned an incomplete report');
  }
  const vulnerabilities = report.vulnerabilities;
  const counts = report.metadata.vulnerabilities;
  if (![...severities, 'total'].every((key) => count(counts[key]))
      || counts.total !== severities.reduce((sum, key) => sum + counts[key], 0)
      || counts.total !== Object.keys(vulnerabilities).length) {
    throw new Error('npm audit returned inconsistent vulnerability counts');
  }
  const observedCounts = Object.fromEntries(severities.map((key) => [key, 0]));
  const evidenced = new Set();
  for (const [name, vulnerability] of Object.entries(vulnerabilities)) {
    if (!record(vulnerability) || vulnerability.name !== name
        || !severities.includes(vulnerability.severity)
        || !Array.isArray(vulnerability.via) || vulnerability.via.length === 0) {
      throw new Error('npm audit returned an incomplete vulnerability');
    }
    observedCounts[vulnerability.severity]++;
    for (const via of vulnerability.via) {
      if (typeof via === 'string' && via.length > 0 && Object.hasOwn(vulnerabilities, via)) continue;
      if (!record(via) || !Number.isSafeInteger(via.source) || via.source <= 0
          || !severities.includes(via.severity)
          || severities.indexOf(via.severity) > severities.indexOf(vulnerability.severity)) {
        throw new Error('npm audit returned an invalid advisory reference');
      }
      evidenced.add(name);
    }
  }
  // Transitive dependency cycles are valid only if they still lead to an
  // actual advisory; a cycle alone is not evidence of a completed report.
  let previousSize;
  do {
    previousSize = evidenced.size;
    for (const [name, vulnerability] of Object.entries(vulnerabilities)) {
      if (vulnerability.via.some((via) => typeof via === 'string' && evidenced.has(via))) evidenced.add(name);
    }
  } while (evidenced.size !== previousSize);
  if (severities.some((key) => counts[key] !== observedCounts[key])
      || evidenced.size !== counts.total) {
    throw new Error('npm audit returned inconsistent vulnerability details');
  }
  if (result.status === 1 && counts.total === 0) throw new Error('npm audit failed without reporting vulnerable dependencies');
  return report;
}

// Advisories assessed and accepted, with the reason. An entry here is a
// judgement that the code path does not reach a reader of the built site — NOT
// that the advisory is wrong. Re-check any of these the moment its package
// appears in build/assets/js.
//
//   1138808, 1138809  image-size, high, DoS via infinite loops in the ICNS and
//     JXL/HEIF parsers. Reached only through @docusaurus/mdx-loader, which
//     measures images at BUILD time from files in this repository. Verified
//     2026-09-07: not present in the built bundle.
//
//   1158521, 1158524, 1158527, 1158530  fast-uri, high, host confusion and
//     SSRF through URI normalisation. Reached only through
//     ajv -> schema-utils -> webpack-dev-server, which validates webpack config
//     schemas while `npm start` is running locally. Verified 2026-09-07: not
//     present in the built bundle.
//
//   1158506, 1158507  qs, moderate, array-limit bypass and DoS via a
//     controllable isBuffer. Reached only through
//     express -> body-parser -> webpack-dev-server, i.e. request parsing in the
//     local development server. Verified 2026-09-07 that the LIBRARY is not
//     bundled: a loose grep for "qs" hits 36 built files, but none contains
//     node_modules/qs, allowPrototypes, arrayLimit or parseArrays — those are
//     two minified letters, not the package.
//
// Keep these accepted source IDs tied to their dated assessments above, not
// to a blanket claim about every dependency or version. New advisory sources
// and critical dependency records still fail this check. Dependabot can
// propose compatible updates without treating registry uptime as a build gate.
const allowedAdvisories = new Set([
  1138808, 1138809,
  1158521, 1158524, 1158527, 1158530,
  1158506, 1158507,
]);
export function runDependencyAudit() {
  let report;
  try {
    report = validateAuditResult(spawnSync('npm', ['audit', '--json'], {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    }));
  } catch (error) {
    console.error(`dependency audit failed: ${error.message}`);
    return 1;
  }
  const observedAdvisories = new Set();
  for (const vulnerability of Object.values(report.vulnerabilities)) {
    for (const via of vulnerability.via) {
      if (typeof via === 'object') observedAdvisories.add(via.source);
    }
  }
  const unexpected = [...observedAdvisories].filter(
    (source) => !allowedAdvisories.has(source),
  );
  const missing = [...allowedAdvisories].filter(
    (source) => !observedAdvisories.has(source),
  );
  const counts = report.metadata.vulnerabilities;

  console.log(
    `dependency audit — ${counts.total} vulnerable dependencies: `
      + `${counts.critical} critical, ${counts.high} high, `
      + `${counts.moderate} moderate`,
  );
  if (unexpected.length > 0 || counts.critical > 0) {
    console.error(`unexpected advisory source(s): ${unexpected.join(', ') || 'critical severity'}`);
    return 1;
  }
  if (missing.length > 0) {
    console.log(`note: accepted upstream advisory source(s) no longer present: ${missing.join(', ')}`);
  }
  console.log(
    'No unexpected advisory sources or critical dependencies were reported. '
      + 'Read the accepted-source list above for its dated assessments.',
  );
  return 0;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  process.exitCode = runDependencyAudit();
}
