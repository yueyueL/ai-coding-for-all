// Makes the deployed revision verifiable from outside.
//
// WHY. Until this existed there was no way to ask the live site which commit it
// was serving. On 2026-09-13 the only way to find out that Pages was one merge
// behind main was to fetch /landscape, grep it for a date string that a recent
// commit had changed, and reason backwards. That is content-sniffing, and it
// only works while you happen to know a marker — it cannot answer "is the thing
// I just tested the thing that is live?" in general.
//
// WHAT. Two outputs, deliberately different in kind:
//
//   1. /build-info.json — the machine-readable one. scripts/smoke-deployment.mjs
//      reads it after a deploy and refuses to pass unless the SHA matches the
//      revision the workflow just built.
//   2. <meta name="build-sha"> on every page — so the answer is reachable from
//      whatever page a reader is complaining about, without them knowing that a
//      JSON file exists.
//
// The meta tag carries the SHA and NOT the timestamp, on purpose: the SHA is a
// function of the commit, so two builds of the same commit still produce
// byte-identical HTML. Only build-info.json carries builtAt, where a changing
// value costs nothing. Putting a clock in every page would make every rebuild
// differ from the last and quietly defeat any byte comparison between builds.
//
// The SHA comes from GITHUB_SHA in CI and from git locally. A build with
// neither — an unpacked tarball, say — still succeeds and reports "unknown"
// rather than failing the build; a missing identifier is a smoke-test failure,
// not a build failure.

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

function resolveSha(siteDir) {
  // CI knows the answer without shelling out, and knows it for the merge commit
  // actually being deployed rather than whatever the runner's checkout resolves.
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: siteDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function resolveRef(siteDir) {
  if (process.env.GITHUB_REF_NAME) return process.env.GITHUB_REF_NAME;
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: siteDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function buildInfoPlugin(context) {
  const sha = resolveSha(context.siteDir);
  const shortSha = sha ? sha.slice(0, 7) : 'unknown';

  return {
    name: 'build-info',

    injectHtmlTags() {
      return {
        headTags: [
          {
            tagName: 'meta',
            attributes: {name: 'build-sha', content: shortSha},
          },
        ],
      };
    },

    async postBuild({outDir}) {
      const info = {
        sha: sha ?? 'unknown',
        shortSha,
        ref: resolveRef(context.siteDir) ?? 'unknown',
        builtAt: new Date().toISOString(),
      };
      fs.writeFileSync(
        path.join(outDir, 'build-info.json'),
        `${JSON.stringify(info, null, 2)}\n`,
        'utf8',
      );
      console.log(`build-info: ${info.shortSha} (${info.ref}) built ${info.builtAt}`);
    },
  };
}

module.exports = buildInfoPlugin;
