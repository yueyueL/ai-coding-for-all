// Serves a built site on a spare port and runs the frozen multilingual holdout
// against it, then shuts the server down. Wired into `npm run check` so the one
// dimension the six English corpora cannot see is checked on every release.
//
// It uses its own port rather than 4174 because a measurement session often
// holds that one, and gzip-serve caches by path for the life of the process —
// a stale instance would silently serve an old page and pass.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';

const PORT = Number(process.env.MULTILINGUAL_HOLDOUT_PORT ?? 4188);
const DIR = process.env.GZIP_SERVE_DIR ?? 'build';
const BASE = `http://127.0.0.1:${PORT}/ai-coding-for-all`;

if (!fs.existsSync(`${DIR}/search-index.json`)) {
  console.error(
    `Multilingual holdout: ${DIR}/search-index.json is missing — run the build first.`,
  );
  process.exit(1);
}

const portIsOpen = async () =>
  new Promise((resolve) => {
    const socket = net
      .connect(PORT, '127.0.0.1')
      .on('connect', () => {
        socket.end();
        resolve(true);
      })
      .on('error', () => resolve(false));
  });

const waitForPort = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await portIsOpen()) return true;
    await new Promise((resolve) => {
      setTimeout(resolve, 250);
    });
  }
  return false;
};

// A gate that silently tests the wrong build is worse than no gate.
//
// Measured 2026-09-10: a stale server left on this port by an earlier
// measurement session was still serving an OLD build directory. `waitForPort`
// only asks whether SOMETHING is listening, so the run connected to it, tested
// a build without the fix under test, and reported a regression that did not
// exist. gzip-serve caches by path for its whole life, so it never notices the
// directory moved on either.
//
// Two guards. Refuse to start if the port is already taken — silence is not an
// option, because the reader of a green run cannot tell which build it saw. And
// once the server answers, prove it is serving OUR directory by comparing a
// byte range of a file only this build has.
const assertPortFree = async () => {
  if (await portIsOpen()) {
    console.error(
      `Multilingual holdout: port ${PORT} is already in use, so this run would` +
        ' test whatever that server happens to be serving rather than the build' +
        ' under test. Stop it, or set MULTILINGUAL_HOLDOUT_PORT to a free port.',
    );
    process.exit(1);
  }
};

const assertServingOurBuild = async () => {
  const local = fs.readFileSync(`${DIR}/search-index.json`);
  const probe = local.subarray(0, 96).toString('utf8');
  const response = await fetch(
    `http://127.0.0.1:${PORT}/ai-coding-for-all/search-index.json`,
  );
  const served = (await response.text()).slice(0, 96);
  if (served !== probe) {
    console.error(
      `Multilingual holdout: the server on port ${PORT} is not serving ${DIR}.` +
        ' Refusing to report a result measured against an unknown build.',
    );
    return false;
  }
  return true;
};

await assertPortFree();

const server = spawn('node', ['tests/tools/gzip-serve.cjs'], {
  env: {...process.env, GZIP_SERVE_PORT: String(PORT), GZIP_SERVE_DIR: DIR},
  stdio: 'ignore',
});

let code = 1;
try {
  if (!(await waitForPort())) {
    console.error(`Multilingual holdout: nothing listening on ${PORT}.`);
  } else if (!(await assertServingOurBuild())) {
    code = 1;
  } else {
    code = await new Promise((resolve) => {
      spawn('node', ['scripts/test-search-multilingual.mjs', BASE], {
        stdio: 'inherit',
      }).on('exit', (exitCode) => resolve(exitCode ?? 1));
    });
  }
} finally {
  server.kill('SIGKILL');
}
process.exit(code);
