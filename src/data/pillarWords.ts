/**
 * What the homepage calls each catalogue pillar: its index's column titles
 * and the "Tools › Chat assistants" line under each recent addition
 * (src/pages/index.tsx, src/components/HubPulse). One map, so the two cannot
 * drift (review round 1, 2026-11-11: HubPulse had its own copy). Resources
 * are "Learning", the word the header and /learning use.
 */
export const PILLAR_WORDS: Record<string, string> = {
  tools: 'Tools',
  resources: 'Learning',
  opportunities: 'Opportunities',
};
