/**
 * Maintainer tool: resolve, fetch, and normalise People Landscape avatars.
 *
 * NEVER part of `npm run build` or `npm run check`. The page consumes only
 * committed files; this script is the human-run loop that produces them.
 *
 *   node scripts/fetch-people-avatars.mjs
 *   node scripts/fetch-people-avatars.mjs --only simon-willison
 *   node scripts/fetch-people-avatars.mjs --dry-run
 *
 * Identity rule: auto-assign only from a profile URL already on the person
 * record (or a GitHub user discovered from that person's own pages). Uncertain
 * candidates are logged, not stored.
 */
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const py = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fetch-people-avatars.py');
const result = spawnSync('python3', [py, ...process.argv.slice(2)], {stdio: 'inherit'});
process.exit(result.status ?? 1);
