import assert from 'node:assert/strict';
import {
  landscapePanelOpen,
  toggledLandscapePanelOpen,
} from '../src/data/landscapeInteractions.ts';

assert.equal(
  landscapePanelOpen(null, false, undefined),
  false,
  'SSR/unknown viewport markup must start collapsed',
);
assert.equal(
  landscapePanelOpen(true, true, undefined),
  true,
  'a filtered mobile panel may open by default',
);
const collapsedFilteredPanel = toggledLandscapePanelOpen(true, undefined);
assert.equal(collapsedFilteredPanel, false);
assert.equal(
  landscapePanelOpen(true, true, collapsedFilteredPanel),
  false,
  'an explicit mobile toggle must override the filtered default',
);
const reopenedFilteredPanel = toggledLandscapePanelOpen(
  true,
  collapsedFilteredPanel,
);
assert.equal(reopenedFilteredPanel, true);
assert.equal(landscapePanelOpen(true, true, reopenedFilteredPanel), true);
assert.equal(
  landscapePanelOpen(false, false, false),
  true,
  'desktop CSS and state must continue to expose every panel',
);

console.log('Landscape interaction checks passed.');
