import assert from 'node:assert/strict';
import fs from 'node:fs';
import {swayamCatalogueAccessProblems} from './lib/standing-catalogue-access.mjs';

const source = fs.readFileSync(new URL('../docs/learn/courses/career-and-regional/swayam-nptel.md', import.meta.url), 'utf8');
assert.deepEqual(swayamCatalogueAccessProblems(source), [], 'the standing catalogue has actionable access distinctions');
const expiredIntake = 'The July2026 semester is closed. The12-week August2026 route has also ended.';
assert.ok(swayamCatalogueAccessProblems(expiredIntake).length >= 4, 'expired intake dates alone cannot describe the standing catalogue');
assert.ok(swayamCatalogueAccessProblems(source + '\naccess_countries: [India]\n').some((problem) => problem.includes('restrict')), 'negative control: India-only structured filtering contradicts international learning access');
const noExamBoundary = source.replace(/certificate exams require/gi, 'certificate route provides').replace(/optional certificate requires/gi, 'optional certificate provides');
assert.ok(swayamCatalogueAccessProblems(noExamBoundary).some((problem) => problem.includes('attendance')), 'negative control: omitting separate in-person certificate requirements fails');
console.log('Standing catalogue access tests passed: course-specific dates, international learning, separate certificate attendance, and stale-intake/country/attendance negative controls.');
