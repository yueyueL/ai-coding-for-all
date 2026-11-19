import {AGE_LIMIT, COUNTRY_LIMIT} from '@site/src/components/ToolExperience/eligibility';
import type {GlyphName} from './icons';

/**
 * The mark beside a "Who can use it" line (round 3, 2026-10-27): the globe
 * for a place — the region, or a terms sentence that names places and no
 * age (GitHub Copilot's trade controls) — and the person for an age or a
 * use. Presentation only: which lines are shown is
 * plugins/lib/tool-limits.js's rule. Shared by the tool header and the
 * organization page's Start here card, which quote the same lines.
 */
export function limitGlyph(limit: {kind: 'region' | 'terms'; text: string}): GlyphName {
  return limit.kind === 'region' || (COUNTRY_LIMIT.test(limit.text) && !AGE_LIMIT.test(limit.text)) ? 'globe' : 'person';
}
