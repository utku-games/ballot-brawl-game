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
/**
 * The WebGPU part of three.js (its webgpu and tsl builds and the node addons the engine's WebGPU path imports) and the
 * engine's WebGPU entry, loaded with src/view/gpu/gpuSession.ts only when a session draws with WebGPURenderer.
 */
const WEBGPU_MODULES = new RegExp([
  String.raw`node_modules[\\/]three[\\/]build[\\/]three\.(webgpu|tsl)`,
  String.raw`node_modules[\\/]three[\\/]examples[\\/]jsm[\\/](tsl[\\/]|lights[\\/]Sun(LightNode|ShadowNode)|objects[\\/]SkyMesh)`,
  String.raw`node_modules[\\/]@utku[\\/]engine[\\/]dist[\\/]webgpu`,
].join('|'));
/** Modules of three.js and the engine; the vendor chunks below split them by WEBGPU_MODULES. */
const THREE_OR_ENGINE = /node_modules[\\/](three|@utku)[\\/]/;
/**
 * three.js core and the engine go in one long-lived vendor chunk; PeerJS stays in its own chunk, loaded only for online
 * play. The vendor chunk takes its modules first (higher priority), so three's shared core stays in it rather than
 * being pulled into the WebGPU chunk, which would make that chunk load eagerly.
 */
const VENDOR_CHUNK = { name: 'vendor', test: (id: string): boolean => THREE_OR_ENGINE.test(id) && !WEBGPU_MODULES.test(id), priority: 2 };
/** three's WebGPU build and the engine's WebGPU entry: their own chunk, fetched by WebGPU sessions only. */
const GPU_VENDOR_CHUNK = { name: 'vendor-webgpu', test: WEBGPU_MODULES, priority: 1 };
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
    rolldownOptions: { output: { codeSplitting: { groups: [VENDOR_CHUNK, GPU_VENDOR_CHUNK] } } },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: { provider: 'v8', include: COVERAGE_INCLUDE, exclude: COVERAGE_EXCLUDE, reporter: COVERAGE_REPORTERS, thresholds: COVERAGE_THRESHOLDS },
  },
});
