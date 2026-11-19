// Fails when a committed logo cannot be SEEN on the map's white tile.
//
// WHY THIS EXISTS: fetch-logos.mjs says it in its own header — "the manifest
// checks that the file exists, never that it is visible" — and that gap has
// now cost real shipped defects twice. Four logos rendered as empty or
// featureless squares until a human built a contact sheet on white
// (llm-gateway-io, nand2tetris, openai-academy, vesuvius-challenge). On
// 2026-08-22 three MORE arrived in one batch — Linköping, Southampton and
// Unistra — each a PNG with ZERO opaque pixels, plus a Keio mark whose 4,096
// opaque pixels contained not one below luminance 200. All four would have
// shipped as blank tiles.
//
// The map's logo box is white in BOTH themes, so "visible" here means: enough
// pixels that are opaque AND dark enough to register against white.
//
// SCOPE, deliberately narrow. This decodes 8-bit non-interlaced PNGs, which
// is what the fetcher writes. Anything else — 16-bit, interlaced, or an SVG —
// is COUNTED AND SKIPPED, never guessed at. An imprecise check that fires on
// correct files is worse than no check: this repo has deleted two of those
// already. SVG visibility needs a rasteriser, which the build does not have
// and should not grow; the white-tile contact sheet remains the human step
// for those.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const projectRoot = process.cwd();
const logoDirectory = path.join(projectRoot, 'static', 'logos');

// "Visible on white" is DISTANCE FROM WHITE, not darkness.
//
// The first version of this check measured luminance and flagged fifteen
// files. Looking at all fifteen on a white tile showed eleven were perfectly
// visible and the metric was wrong: a saturated colour is bright AND
// unmistakable. Apart's green asterisk, Laboratoria's yellow block with a
// black glyph, Weights & Biases' yellow dots — all read instantly, all scored
// as "not dark". Shipping that check would have deleted a dozen good marks.
//
// A pixel registers against white when any channel sits meaningfully below
// 255, which is what `255 - min(r,g,b)` measures. Pure yellow scores 255;
// #f0f0f0 scores 15.
//
// Two ways to pass, because share alone punishes sparse line art. Detoxify is
// a thin green drawing: 300 visible pixels, 7.3% of its opaque area, and
// perfectly legible. 42 Irbid is a faint grey outline with 94. So a mark
// passes on a healthy SHARE of its area or on an absolute amount of ink.
const MINIMUM_VISIBLE_SHARE = 0.08;
const MINIMUM_VISIBLE_PIXELS = 250;
const WHITE_DISTANCE = 40;
const ALPHA_FLOOR = 40;

function inflate(buffer) {
  try {
    return zlib.inflateSync(buffer);
  } catch {
    return null;
  }
}

/** Decode an 8-bit, non-interlaced PNG to {width, height, pixels:RGBA}. */
function decodePng(buffer) {
  if (buffer.length < 8 || buffer.readUInt32BE(0) !== 0x89504e47) return null;
  let offset = 8;
  let header = null;
  let palette = null;
  let transparency = null;
  const dataChunks = [];
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + length;
    if (end > buffer.length) return null;
    if (type === 'IHDR') {
      header = {
        width: buffer.readUInt32BE(start),
        height: buffer.readUInt32BE(start + 4),
        depth: buffer[start + 8],
        colorType: buffer[start + 9],
        interlace: buffer[start + 12],
      };
    } else if (type === 'PLTE') {
      palette = buffer.subarray(start, end);
    } else if (type === 'tRNS') {
      transparency = buffer.subarray(start, end);
    } else if (type === 'IDAT') {
      dataChunks.push(buffer.subarray(start, end));
    } else if (type === 'IEND') {
      break;
    }
    offset = end + 4;
  }
  if (!header || header.depth !== 8 || header.interlace !== 0) return null;
  const channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[header.colorType];
  if (!channels) return null;
  const raw = inflate(Buffer.concat(dataChunks));
  if (!raw) return null;

  const {width, height} = header;
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) return null;
  const lines = Buffer.alloc(stride * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const source = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const line = lines.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x += 1) {
      const rawByte = source[x];
      const left = x >= channels ? line[x - channels] : 0;
      const up = previous[x];
      const upLeft = x >= channels ? previous[x - channels] : 0;
      let value;
      if (filter === 0) value = rawByte;
      else if (filter === 1) value = rawByte + left;
      else if (filter === 2) value = rawByte + up;
      else if (filter === 3) value = rawByte + ((left + up) >> 1);
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        value = rawByte + predictor;
      } else return null;
      line[x] = value & 0xff;
    }
    previous = line;
  }

  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const source = i * channels;
    const target = i * 4;
    if (header.colorType === 6) {
      pixels[target] = lines[source];
      pixels[target + 1] = lines[source + 1];
      pixels[target + 2] = lines[source + 2];
      pixels[target + 3] = lines[source + 3];
    } else if (header.colorType === 2) {
      pixels[target] = lines[source];
      pixels[target + 1] = lines[source + 1];
      pixels[target + 2] = lines[source + 2];
      pixels[target + 3] = 255;
    } else if (header.colorType === 0) {
      pixels[target] = lines[source];
      pixels[target + 1] = lines[source];
      pixels[target + 2] = lines[source];
      pixels[target + 3] = 255;
    } else if (header.colorType === 4) {
      pixels[target] = lines[source];
      pixels[target + 1] = lines[source];
      pixels[target + 2] = lines[source];
      pixels[target + 3] = lines[source + 1];
    } else if (header.colorType === 3) {
      const index = lines[source];
      if (!palette || index * 3 + 2 >= palette.length) return null;
      pixels[target] = palette[index * 3];
      pixels[target + 1] = palette[index * 3 + 1];
      pixels[target + 2] = palette[index * 3 + 2];
      pixels[target + 3] =
        transparency && index < transparency.length ? transparency[index] : 255;
    }
  }
  return {width, height, pixels};
}

function measure(pixels) {
  let opaque = 0;
  let visible = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < ALPHA_FLOOR) continue;
    opaque += 1;
    const lowest = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (255 - lowest >= WHITE_DISTANCE) visible += 1;
  }
  return {opaque, visible, share: opaque === 0 ? 0 : visible / opaque};
}

// A file can only be measured if it is what it says it is.
//
// THIS IS HOW 36 MARKS HID FROM THIS CHECK. fetch-logos.mjs already warns that
// saving ICO bytes under a .png name "broke image tooling and made the
// manifest's format field false", and normalizeRasterToPng exists to stop it —
// yet 36 committed files were ICO, JPEG or WebP wearing a .png extension, all
// 36 declaring format "png" in the manifest. The decoder above silently
// skipped every one, so they were counted as "not decodable" rather than
// "never verified". One of them, ai-native-dev, turned out to be 2,597 opaque
// pixels of pure white — an invisible mark that had shipped.
//
// So mismatched bytes are now an ERROR, not a skip. Being unmeasurable must
// never again be quieter than failing.
const MAGIC = [
  [Buffer.from('89504e470d0a1a0a', 'hex'), 'png'],
  [Buffer.from('ffd8ff', 'hex'), 'jpeg'],
  [Buffer.from('474946383961', 'hex'), 'gif'],
  [Buffer.from('00000100', 'hex'), 'ico'],
  [Buffer.from('52494646', 'hex'), 'riff/webp'],
];

function sniff(head) {
  for (const [magic, name] of MAGIC) {
    if (head.subarray(0, magic.length).equals(magic)) return name;
  }
  return 'unknown';
}

if (!fs.existsSync(logoDirectory)) {
  console.log('logo visibility: no static/logos directory, nothing to check');
  process.exit(0);
}

const errors = [];
let checked = 0;
let skipped = 0;
const files = fs.readdirSync(logoDirectory).sort();
for (const file of files) {
  if (!file.toLowerCase().endsWith('.png')) {
    skipped += 1;
    continue;
  }
  const bytes = fs.readFileSync(path.join(logoDirectory, file));
  const actual = sniff(bytes.subarray(0, 8));
  if (actual !== 'png') {
    errors.push(
      `static/logos/${file}: named .png but the bytes are ${actual} — convert it to real PNG (sips -s format png), or this file silently escapes every visibility measurement below`,
    );
    continue;
  }
  const decoded = decodePng(bytes);
  if (!decoded) {
    skipped += 1;
    continue;
  }
  checked += 1;
  const {opaque, visible, share} = measure(decoded.pixels);
  if (opaque === 0) {
    errors.push(
      `static/logos/${file}: every pixel is transparent — it renders as an empty square on the white logo tile`,
    );
  } else if (share < MINIMUM_VISIBLE_SHARE && visible < MINIMUM_VISIBLE_PIXELS) {
    errors.push(
      `static/logos/${file}: only ${visible} of ${opaque} opaque pixels differ from white (${(share * 100).toFixed(1)}%) — under both the ${MINIMUM_VISIBLE_SHARE * 100}% share floor and the ${MINIMUM_VISIBLE_PIXELS}-pixel ink floor, so it will not read as a mark`,
    );
  }
}

console.log(
  `logo visibility — ${checked} PNGs measured against white, ${skipped} skipped (SVG or an encoding this reader does not decode)`,
);
if (errors.length > 0) {
  console.error(`Logo visibility failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(
  'Logo visibility passed: every decodable mark has pixels dark enough to see against white.',
);
