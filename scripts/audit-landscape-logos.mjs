// Account for every live /landscape icon without pretending every course,
// paper, or hosted repository has a publishable product mark.

import fs from 'node:fs';

const landscape = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
const manifest = JSON.parse(fs.readFileSync('data/logos-manifest.json', 'utf8'));
const aliasData = JSON.parse(fs.readFileSync('data/logo-brand-aliases.json', 'utf8'));
const overrides = JSON.parse(fs.readFileSync('data/logo-overrides.json', 'utf8'));
const monogramReviewData = JSON.parse(
  fs.readFileSync('data/logo-monogram-reviews.json', 'utf8'),
);
const simpleAliases = JSON.parse(
  fs.readFileSync('data/logo-simple-icons-aliases.json', 'utf8'),
).aliases;

const errors = [];
const exact = new Map();
for (const row of manifest.items) {
  if (exact.has(row.slug)) errors.push(`duplicate manifest slug: ${row.slug}`);
  exact.set(row.slug, row);
  // A successful fetch is not an identity review. Twelve independent
  // projects/courses carried GitHub's generic touch icon until the October
  // white-tile audit. Keep legitimate GitHub-owned programs through the
  // existing exact override ledger; never infer ownership from a repo host,
  // a product name, or a substring. The note records the human judgment.
  let githubHostIcon = false;
  try {
    const source = new URL(row.source);
    githubHostIcon = source.hostname === 'github.com'
      && ['/apple-touch-icon.png', '/favicon.ico'].includes(source.pathname);
  } catch { /* Simple Icons and reviewed manual sources are not URLs. */ }
  if (githubHostIcon && (overrides[row.slug]?.url !== row.source
    || typeof overrides[row.slug]?.note !== 'string'
    || !overrides[row.slug].note.trim())) {
    errors.push(`${row.slug}: GitHub host favicon needs an exact URL override and owner-brand review note; a hosting-platform icon is not a product logo`);
  }
}

// An SVG may open with an XML declaration and carry no other: one copied
// into the middle of the file (a logo wrapped whole inside a square frame)
// is an XML error, and no browser draws the file. The C2PA logo shipped that
// way, blank on every page that showed it, until 2026-11-19.
for (const row of manifest.items) {
  if (!row.file.endsWith('.svg') || !fs.existsSync(`static/logos/${row.file}`)) continue;
  const svg = fs.readFileSync(`static/logos/${row.file}`, 'utf8');
  const declarations = [...svg.matchAll(/<\?xml\b/g)].map((match) => match.index);
  if (declarations.length > 1 || (declarations.length === 1 && svg.slice(0, declarations[0]).trim() !== '')) {
    errors.push(`${row.slug}: static/logos/${row.file} has an XML declaration after its start, which makes the file unreadable`);
  }
}

const aliases = new Map();
for (const group of aliasData.groups) {
  if (!exact.has(group.asset)) errors.push(`${group.brand}: missing asset ${group.asset}`);
  for (const slug of group.items) {
    if (aliases.has(slug)) errors.push(`duplicate brand alias: ${slug}`);
    aliases.set(slug, {asset: group.asset, brand: group.brand});
  }
}

const reviewedMonograms = new Set(monogramReviewData.items);
if (reviewedMonograms.size !== monogramReviewData.items.length) {
  errors.push('duplicate item in data/logo-monogram-reviews.json');
}

const items = [];
for (const category of landscape.categories) {
  for (const shelf of category.subcategories) {
    for (const item of shelf.items) {
      if (item.status === 'retired') continue;
      const slug = item.kind === 'map-only'
        ? item.id
        : item.permalink.split('/').pop();
      items.push({slug, category: category.key, shelf: shelf.key});
    }
  }
}

const buckets = {
  exact: [],
  brandAlias: [],
  intentionalMonogram: [],
  unreviewedMonogram: [],
};
for (const item of items) {
  if (exact.has(item.slug)) {
    buckets.exact.push(item);
  } else if (aliases.has(item.slug)) {
    buckets.brandAlias.push({...item, ...aliases.get(item.slug)});
  } else if (overrides[item.slug]?.letter || reviewedMonograms.has(item.slug)) {
    buckets.intentionalMonogram.push(item);
  } else {
    buckets.unreviewedMonogram.push(item);
  }
}

const itemSlugs = new Set(items.map((item) => item.slug));
for (const slug of aliases.keys()) {
  if (!itemSlugs.has(slug)) errors.push(`stale brand alias: ${slug}`);
  if (exact.has(slug)) errors.push(`brand alias shadows exact logo: ${slug}`);
}
for (const slug of reviewedMonograms) {
  if (!itemSlugs.has(slug)) errors.push(`stale monogram review: ${slug}`);
  if (exact.has(slug)) errors.push(`monogram review shadows exact logo: ${slug}`);
  if (aliases.has(slug)) errors.push(`monogram review shadows brand alias: ${slug}`);
  if (overrides[slug]?.letter) {
    errors.push(`monogram review duplicates letter override: ${slug}`);
  }
}
// A key for a slug that is no longer on the map is not harmless clutter. It
// is a review decision about a product that is gone, waiting to attach itself
// to whatever row next reuses the slug — and a reused slug is rarely the same
// product (two whole tool shelves were removed on 2026-08-27, and 26 of their
// rows kept a Simple Icons mapping for three weeks after). Brand aliases and
// monogram reviews already failed on this. Overrides and Simple Icons aliases
// only printed an "Advisory" that `npm run doctor` scraped with a regex, so
// the 26 stale aliases and 5 stale overrides sat there unread. Since
// 2026-09-18 all four ledgers fail the same way: delete the key in the change
// that removes or renames the row.
const staleSimpleAliases = Object.keys(simpleAliases)
  .filter((slug) => !itemSlugs.has(slug))
  .sort();
for (const slug of staleSimpleAliases) {
  errors.push(
    `stale Simple Icons alias: ${slug} — no live map row has this slug; delete it from data/logo-simple-icons-aliases.json`,
  );
}
const staleOverrideKeys = Object.keys(overrides)
  .filter((slug) => !itemSlugs.has(slug))
  .sort();
for (const slug of staleOverrideKeys) {
  errors.push(
    `stale logo override: ${slug} — no live map row has this slug; delete it from data/logo-overrides.json`,
  );
}

const report = {
  checked: aliasData.checked,
  liveItems: items.length,
  exactAssets: buckets.exact.length,
  reviewedBrandAliases: buckets.brandAlias.length,
  intentionalMonograms: buckets.intentionalMonogram.length,
  reviewedNameFirstMonograms: reviewedMonograms.size,
  unreviewedMonograms: buckets.unreviewedMonogram.length,
  imageCoveragePercent: Number(
    (((buckets.exact.length + buckets.brandAlias.length) / items.length) * 100).toFixed(2),
  ),
  staleSimpleAliases,
  staleOverrideKeys,
  errors,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({...report, buckets}, null, 2));
} else {
  console.log(
    `Landscape logo audit: ${report.liveItems} live items — ${report.exactAssets} exact assets, ${report.reviewedBrandAliases} reviewed brand aliases, ${report.intentionalMonograms} intentional monograms, ${report.unreviewedMonograms} awaiting an own-brand asset (${report.imageCoveragePercent}% image coverage).`,
  );
  if (process.argv.includes('--details')) {
    console.log('\nAwaiting an own-brand asset:');
    for (const item of buckets.unreviewedMonogram) {
      console.log(`- ${item.slug} (${item.category}/${item.shelf})`);
    }
  }
}

// exitCode, never process.exit(), once --json has printed. When stdout is a
// pipe, macOS writes it asynchronously, and process.exit() ends the process
// with the rest still queued: the report (481 KB on 2026-09-18) was cut off
// at 64 KiB, so `npm run doctor` (which reads this JSON through a pipe) could
// never parse a failing audit and said "printed no report" instead of the
// error count. Setting the code and returning lets Node drain stdout first.
if (errors.length > 0) {
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
}
