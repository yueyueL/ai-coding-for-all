// A throwaway copy of this repository for tests that must run the real
// generators and validators against changed data without touching the
// checkout: every tracked and untracked-but-not-ignored file, node_modules
// linked, committed as one `base` commit so a test can revert to it.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const IDENTITY = ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid'];

export function copyRepository(projectRoot, prefix = 'hub-copy-') {
  // realpath: on macOS os.tmpdir() is behind a symlink, and a script's "was I
  // run directly?" guard compares argv[1] with its own resolved path.
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  const root = path.join(scratch, 'repo');
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {cwd: projectRoot})
    .toString('utf8').split('\0').filter(Boolean);
  for (const rel of listed) {
    const from = path.join(projectRoot, rel);
    if (!fs.existsSync(from) || fs.lstatSync(from).isDirectory()) continue;
    const to = path.join(root, rel);
    fs.mkdirSync(path.dirname(to), {recursive: true});
    fs.copyFileSync(from, to);
  }
  fs.symlinkSync(path.join(projectRoot, 'node_modules'), path.join(root, 'node_modules'), 'dir');
  const git = (...args) => execFileSync('git', [...IDENTITY, ...args], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  return {scratch, root, git, cleanup: () => fs.rmSync(scratch, {recursive: true, force: true})};
}
