// University coverage against a PINNED, DATED ranking — a discovery
// checklist, never a quality claim.
//
// WHY THIS EXISTS: the August 2026 course campaign added 262 university-named
// entries across 147 academic hosts and then described itself as "substantial
// coverage, but not a completed exhaustive audit". That sentence is true and
// useless: it cannot be re-run, it names no institution, and nobody can tell
// from it whether Tsinghua was reviewed and rejected or simply never opened.
// This turns the claim into something executable — for every institution on a
// frozen list, the catalogue either holds an entry or it does not, and the
// gaps are named.
//
// WHAT A RANKING IS FOR HERE: finding institutions that publish open teaching
// material. Nothing else. A school's position never becomes a badge, an order,
// or a reason to prefer its material, and this script deliberately never
// writes rank into the catalogue. The site's first rule is that it does not
// rate what it has not evaluated; a borrowed ranking is someone else's rating.
//
//   node scripts/audit-university-coverage.mjs
//   node scripts/audit-university-coverage.mjs --gaps     # just the misses
//   node scripts/audit-university-coverage.mjs --json
//
// NON-GATING. Coverage of an external list is not a release condition: the
// list changes for reasons that have nothing to do with this repository, and a
// gate that fails because someone else re-ranked their table would be noise.

import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const rankingFile = path.join(
  projectRoot,
  'scripts',
  'fixtures',
  'university-ranking.json',
);

if (!fs.existsSync(rankingFile)) {
  console.error(
    `missing ${path.relative(projectRoot, rankingFile)} — pin a dated ranking before auditing coverage`,
  );
  process.exit(1);
}

const ranking = JSON.parse(fs.readFileSync(rankingFile, 'utf8'));
const landscape = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
);

const items = [];
for (const category of landscape.categories) {
  for (const shelf of category.subcategories) {
    for (const item of shelf.items) {
      if (item.status === 'retired') continue;
      items.push({
        id: item.id ?? item.permalink,
        name: item.name ?? '',
        homepage: item.homepage ?? '',
        shelf: shelf.key,
      });
    }
  }
}

// Accent-folded, punctuation-free comparison. "Université de Montréal" and
// "Universite de Montreal" are the same institution, and a coverage report
// that says otherwise sends someone to add a duplicate.
function fold(value) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hostOf(url) {
  const match = /^https?:\/\/([^/]+)/i.exec(url);
  return match ? match[1].toLowerCase().replace(/^www\./, '') : '';
}

// Words that identify nothing on their own. Matching "University" against
// 262 university entries would report every institution as covered, which is
// exactly the kind of check that passes without ever having been true.
const STOPWORDS = new Set([
  'university', 'universite', 'universitat', 'universidad', 'universidade',
  'universiteit', 'universita', 'college', 'institute', 'institut', 'school',
  'of', 'the', 'de', 'du', 'da', 'di', 'del', 'della', 'and', 'et', 'für',
  'fur', 'technology', 'technical', 'science', 'sciences', 'national',
  'state', 'polytechnic', 'academy', 'center', 'centre', 'research',
]);

function identifyingTokens(name) {
  return fold(name)
    .split(' ')
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

const rows = [];
for (const institution of ranking.institutions) {
  const tokens = identifyingTokens(institution.name);
  const aliases = (institution.aliases ?? []).map(fold).filter(Boolean);
  const domains = (institution.domains ?? []).map((d) =>
    d.toLowerCase().replace(/^www\./, ''),
  );

  const matches = items.filter((item) => {
    const host = hostOf(item.homepage);
    if (domains.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return true;
    }
    const folded = fold(item.name);
    if (aliases.some((alias) => alias && folded.includes(alias))) return true;
    // Every identifying token must appear. One shared token ("Imperial" in
    // "Imperial College" and "Imperial Valley") is a coincidence, not a match.
    return tokens.length > 0 && tokens.every((token) => folded.includes(token));
  });

  rows.push({
    rank: institution.rank,
    name: institution.name,
    country: institution.country,
    covered: matches.length > 0,
    entries: matches.length,
    matchedBy: matches.slice(0, 3).map((item) => item.id),
  });
}

const covered = rows.filter((row) => row.covered);
const gaps = rows.filter((row) => !row.covered);

if (process.argv.includes('--json')) {
  console.log(
    JSON.stringify(
      {
        source: ranking.source,
        sourceUrl: ranking.sourceUrl,
        asOf: ranking.asOf,
        checked: ranking.checked,
        caveat: ranking.caveat,
        institutions: rows.length,
        covered: covered.length,
        gaps: gaps.length,
        rows,
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `University coverage — ${ranking.source}, as of ${ranking.asOf}, read ${ranking.checked}`,
  );
  console.log(`  ${ranking.sourceUrl}`);
  console.log(`  ${ranking.caveat}`);
  console.log('');
  console.log(
    `${covered.length}/${rows.length} listed institutions have at least one catalogue entry; ${gaps.length} have none.`,
  );
  if (!process.argv.includes('--gaps')) {
    console.log('');
    console.log('Covered:');
    for (const row of covered) {
      console.log(
        `  ${String(row.rank).padStart(3)}  ${row.name} (${row.country}) — ${row.entries} entr${row.entries === 1 ? 'y' : 'ies'}`,
      );
    }
  }
  console.log('');
  console.log('No entry yet — candidates to research, in list order:');
  for (const row of gaps) {
    console.log(`  ${String(row.rank).padStart(3)}  ${row.name} (${row.country})`);
  }
  console.log('');
  console.log(
    'A gap is not a defect. An institution belongs here only if it publishes teaching material a member of the public can open; several on any ranking do not.',
  );
}
