/**
 * Vite configuration for Ballot Brawl: serves index.html and bundles the TypeScript game from src.
 * Vitest reuses this file and runs the colocated *.test.ts files under src and scripts, with v8 coverage floors.
 * three.js and the engine ship as a separate vendor chunk so a game update does not re-download them; the
 * PORTAL_TARGET environment variable picks the build target (scripts/portal/portalPlugin.ts): the default web site
 * build also gets the offline service worker sw.js, while portal builds get relative paths and their SDK instead.
 */
import { defineConfig } from 'vitest/config';
import { PORTAL_TARGET_ENV } from './src/portal/portalTargets.ts';
import { targetFromEnv, viteSettingsFor } from './scripts/portal/portalPlugin.ts';

const DEV_SERVER_PORT = 5175;
/** three.js and the engine go in one long-lived vendor chunk; PeerJS stays in its own chunk, loaded only for online play. */
const VENDOR_CHUNK = { name: 'vendor', test: /node_modules[\\/](three|@utku)[\\/]/ };
/** three.js alone is about 700 kB minified, so the vendor chunk exceeds Vite's 500 kB warning; limit in kB. */
const CHUNK_SIZE_WARNING_KB = 900;
/**
 * Coverage floors in percent, set just below the totals measured on 2026-12-07 over every src and scripts module
 * (statements 74.19, branches 69.14, functions 70.22, lines 75.81); raise them as tests are added, never lower them.
 */
const COVERAGE_THRESHOLDS = { statements: 73, branches: 68, functions: 69, lines: 75 };
/** Coverage counts every source module, not only the ones a test happens to load. */
const COVERAGE_INCLUDE = ['src/**/*.ts', 'scripts/**/*.ts'];
const COVERAGE_EXCLUDE = ['**/*.test.ts'];
/** Only the totals are printed; the per-file table runs to hundreds of lines. */
const COVERAGE_REPORTERS = ['text-summary'];
/** The build target's name; unset means the direct web site. */
const PORTAL_TARGET_NAME: string | undefined = process.env[PORTAL_TARGET_ENV];

const target = viteSettingsFor(targetFromEnv(PORTAL_TARGET_NAME));

export default defineConfig({
  base: target.base,
  define: target.define,
  plugins: target.plugins,
  server: { port: DEV_SERVER_PORT, host: true },
  build: {
    outDir: target.outDir,
    chunkSizeWarningLimit: CHUNK_SIZE_WARNING_KB,
    rolldownOptions: { output: { codeSplitting: { groups: [VENDOR_CHUNK] } } },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: { provider: 'v8', include: COVERAGE_INCLUDE, exclude: COVERAGE_EXCLUDE, reporter: COVERAGE_REPORTERS, thresholds: COVERAGE_THRESHOLDS },
  },
});
