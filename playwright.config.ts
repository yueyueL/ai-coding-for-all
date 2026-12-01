import {defineConfig} from '@playwright/test';

/**
 * End-to-end tests for the BUILT site.
 *
 * WHY THIS EXISTS: most of the repo's automated validation gates read static,
 * no-JavaScript HTML. Every JavaScript-behaviour defect found in August 2026
 * was found by a HUMAN driving a browser, never by a gate: the stale filter
 * count on /landscape, the Browse dropdown ignoring Escape, wide Mermaid
 * diagrams shrinking to ~4px labels, the pillar tabs wrapping at 360px. All
 * were fixed; nothing but this suite stops them coming back.
 *
 * The suite runs against `docusaurus serve` of the local build/ directory:
 * no network, no live site, deterministic. In CI, build first.
 *
 * HOUSE RULES for tests added here:
 * - Behaviour assertions only. No screenshot-diff tests: they fail on font
 *   rendering differences and train people to ignore CI.
 * - Every new test must be shown FAILING against a deliberately broken build
 *   before it is trusted (the repo's checkers have historically passed
 *   without ever having failed on anything). IMPORTANT: mutate the SOURCE
 *   and rebuild — editing build/*.html proves nothing, because React
 *   hydration reconstructs the page from the JS bundle and silently undoes
 *   the mutation. That false pass happened here on 2026-08-13.
 * - Keep each journey focused. CI runs the complete suite in four isolated
 *   single-worker shards and checks their exact test union on one built site.
 */
// The served build's port. 4173 unless E2E_PORT says otherwise, so two
// worktrees can run browser tests on one machine at the same time (each
// against its own build/) instead of one silently testing the other's bytes.
const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_URL = `http://127.0.0.1:${PORT}/ai-coding-for-all/`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  use: {
    baseURL: BASE_URL,
    // The reader's device is on UTC unless a test sets a zone of its own
    // (time-pages.spec.ts's Caracas reader). readerToday takes the earlier of
    // the device's date and UTC's, so the tests that pin the clock at 09:00
    // UTC (window-dates, time-pages) failed on a machine west of UTC−9, where
    // the browser inherited the host's zone and it was still the day before.
    timezoneId: 'UTC',
  },
  webServer: {
    command: `npx docusaurus serve --port ${PORT} --host 127.0.0.1 --no-open`,
    url: BASE_URL,
    // Locally this reuses a `docusaurus serve` you already have running, which
    // is the right convenience while iterating — and the wrong thing during a
    // release, because that server may be holding an older build/ than the one
    // you are assessing. `npm run check:release` therefore sets CI=1, which
    // turns this off and makes Playwright start its own server against the
    // build `npm run check` just produced, failing loudly if the port is occupied
    // rather than silently testing someone else's bytes.
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
