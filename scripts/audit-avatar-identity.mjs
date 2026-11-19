// CHECK — is the face on a tile actually that person?
//
// The avatar pipeline verifies provenance (an allowed source, a real URL, a
// local file, a size cap). It cannot verify IDENTITY, and identity is the
// failure that matters: a wrong face beside a name is worse than no face,
// because the page states it as fact.
//
// On 2026-09-04 three of them were wrong — luca-rossi, paulo-silveira and
// tom-yeh — each a common name matched to a GitHub account belonging to
// somebody else entirely ("ML Researcher, Paris"; "Financial Security
// Operations Analyst II"; an account whose only site is quire.io). Nothing
// caught them, because every provenance rule passed: real accounts, real
// official URLs, real files of the right size. Only the person was wrong.
//
// So a GitHub-sourced avatar must be one of two things:
//   1. self-corroborating — links.github names the same handle, or
//   2. recorded in data/people-avatars/identity-exceptions.tsv with the
//      evidence that ties that account to this person.
//
// A name match is not evidence and is not accepted as a reason.
//
//   node scripts/audit-avatar-identity.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const people = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'data', 'people.json'), 'utf8'),
).people;
// The avatar records live in data/people-avatars/, beside the other hand-kept
// data and out of the published tree (see "the asset side" below).
const ledgerFile = path.join(
  projectRoot, 'data', 'people-avatars', 'identity-exceptions.tsv',
);

const errors = [];
const ledger = new Map();
if (fs.existsSync(ledgerFile)) {
  for (const line of fs.readFileSync(ledgerFile, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [id, handle, reason] = line.split('\t');
    if (!id || !handle || !reason) {
      errors.push(`identity-exceptions.tsv: malformed row ${JSON.stringify(line.slice(0, 60))}`);
      continue;
    }
    ledger.set(id, {handle, reason: reason.trim()});
  }
} else {
  errors.push('identity-exceptions.tsv is missing');
}

const handleOf = (url) => (/^https:\/\/github\.com\/([^/?#.]+)/.exec(url ?? '') ?? [])[1];

let selfCorroborating = 0;
const seen = new Set();
for (const person of people) {
  if (person.avatarSource !== 'github') continue;
  const sourceHandle = handleOf(person.avatarSourceUrl);
  if (!sourceHandle) {
    errors.push(`${person.id}: avatarSource is github but avatarSourceUrl is not a github.com profile URL`);
    continue;
  }
  const ownHandle = handleOf(person.links?.github);
  if (ownHandle && ownHandle.toLowerCase() === sourceHandle.toLowerCase()) {
    selfCorroborating += 1;
    continue;
  }
  const row = ledger.get(person.id);
  if (!row) {
    errors.push(
      `${person.id}: avatar comes from github.com/${sourceHandle}, which this person does not list.` +
        ` Record why that account is them in identity-exceptions.tsv, or revert to the monogram.`,
    );
    continue;
  }
  seen.add(person.id);
  if (row.handle.toLowerCase() !== sourceHandle.toLowerCase()) {
    errors.push(
      `${person.id}: identity-exceptions.tsv records handle '${row.handle}' but the avatar comes from '${sourceHandle}'`,
    );
  }
  if (row.reason.length < 40 || /^unreviewed$/i.test(row.reason)) {
    errors.push(`${person.id}: identity-exceptions.tsv reason is not real evidence: ${JSON.stringify(row.reason)}`);
  }
  if (/^(?:name|handle) match(?:es)?\.?$/i.test(row.reason)) {
    errors.push(`${person.id}: "the name matches" is what produced the three wrong faces; record something else`);
  }
}

// A stale row is a row nobody reads. If a person went back to the monogram or
// gained a links.github, the exception must go with them.
for (const id of ledger.keys()) {
  if (!seen.has(id)) {
    errors.push(`identity-exceptions.tsv: '${id}' no longer needs an exception — remove the row`);
  }
}

// -- the asset side ----------------------------------------------------------
//
// Provenance and identity can both be right while the files are wrong. These
// are the failures that survive a correct pipeline: the same picture assigned
// to two people (one of them is not that person), a file nothing points at, a
// non-square source that the CSS circle then crops through someone's face.
const avatarDir = path.join(projectRoot, 'static', 'people-avatars');
const AVATAR_PX = 80;
// Raised 1 MB -> 1.6 MB on 2026-09-05. The directory went 522 -> 936 people
// while the per-file cost did not move: 772 avatars at ~1.4 KB each. The cap
// exists to catch a file that should have been a thumbnail, not to cap how
// many people the page may hold, and every individual file is still checked
// against the 30 KB limit in validate-people.mjs.
const TOTAL_BYTES_CAP = 1.6 * 1024 * 1024;

/** Width/height from a WebP header. Returns null for a container we cannot
 * read, which is reported rather than skipped — a silent skip is how 36 logos
 * once hid behind a false extension. */
function webpSize(buffer) {
  if (buffer.length < 30 || buffer.subarray(0, 4).toString('ascii') !== 'RIFF') return null;
  if (buffer.subarray(8, 12).toString('ascii') !== 'WEBP') return null;
  const chunk = buffer.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8 ') {
    const i = buffer.indexOf(Buffer.from([0x9d, 0x01, 0x2a]));
    if (i < 0) return null;
    return {w: buffer.readUInt16LE(i + 3) & 0x3fff, h: buffer.readUInt16LE(i + 5) & 0x3fff};
  }
  if (chunk === 'VP8L') {
    const n = buffer.readUInt32LE(21);
    return {w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1};
  }
  if (chunk === 'VP8X') {
    return {
      w: (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)) + 1,
      h: (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)) + 1,
    };
  }
  return null;
}

const referenced = new Map();
for (const person of people) {
  if (person.avatar) referenced.set(path.basename(person.avatar), person);
}
const IMAGE_FILE = /\.(webp|png|jpg)$/;
const inAvatarDir = fs.existsSync(avatarDir) ? fs.readdirSync(avatarDir) : [];
const onDisk = inAvatarDir.filter((f) => IMAGE_FILE.test(f));

// Docusaurus copies static/ to the live site as it is, so a note kept beside
// the images is a public page. On 2026-10-16 ten were: the contact sheet
// (367 KB), the fetch run report, the research and coverage notes and the
// ledgers, all served under /people-avatars/ and linked from nowhere. The
// records belong in data/people-avatars/; this directory holds images only.
// .DS_Store is the one exception: macOS writes it into any folder a maintainer
// opens in Finder, and .gitignore keeps it out of every commit.
for (const file of inAvatarDir.filter((f) => !IMAGE_FILE.test(f) && f !== '.DS_Store')) {
  errors.push(
    `static/people-avatars/${file} is not an avatar image, and everything in static/ is published to the live site — ` +
      'keep maintainer records in data/people-avatars/',
  );
}

for (const file of onDisk) {
  if (!referenced.has(file)) {
    errors.push(`static/people-avatars/${file} is not referenced by anyone — delete it or wire it up`);
  }
}

const byHash = new Map();
let totalBytes = 0;
for (const [file, person] of referenced) {
  const full = path.join(avatarDir, file);
  if (!fs.existsSync(full)) continue; // validate-people.mjs already reports this
  const buffer = fs.readFileSync(full);
  totalBytes += buffer.length;
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const already = byHash.get(hash);
  if (already) {
    errors.push(
      `${person.id} and ${already} have byte-identical avatars — at most one of them is that person`,
    );
  } else {
    byHash.set(hash, person.id);
  }
  if (file.endsWith('.webp')) {
    const size = webpSize(buffer);
    if (!size) {
      errors.push(`${person.id}: avatar is named .webp but its header cannot be read`);
    } else if (size.w !== size.h) {
      errors.push(`${person.id}: avatar is ${size.w}x${size.h}; the tile crops to a circle, so it must be square`);
    } else if (size.w < AVATAR_PX) {
      errors.push(`${person.id}: avatar is ${size.w}px, below the ${AVATAR_PX}px the tile renders at on a 2x screen`);
    }
  }
}
if (totalBytes > TOTAL_BYTES_CAP) {
  errors.push(
    `avatars total ${(totalBytes / 1024).toFixed(1)} KB, over the ${TOTAL_BYTES_CAP / 1024} KB budget`,
  );
}

if (errors.length > 0) {
  console.error(`Avatar audit failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(
  `Avatar audit passed: ${selfCorroborating} self-corroborating, ${seen.size} recorded with evidence; ` +
    `${referenced.size} files, no duplicates or orphans, ${(totalBytes / 1024).toFixed(1)} KB total.`,
);
