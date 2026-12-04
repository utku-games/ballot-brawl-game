/**
 * Builds the game for production into a temporary folder and checks the service worker the build step wrote.
 * Its precache list must name every built file (hashed assets, index.html, manifest, icons and every face image) and
 * its version must be the hash of exactly those files' contents, so each build gets its own cache.
 * The plugin must also apply to builds only, so `npm run dev` never serves a worker.
 */
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INDEX_FILE, SERVICE_WORKER_FILE } from '../../src/offline/offlinePaths.ts';
import { precacheVersion } from './precacheList.ts';
import { serviceWorkerPlugin } from './serviceWorkerPlugin.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const BUILD_TIMEOUT_MS = 120_000;
const REVISION_DIGITS = 16;
const FACES_DIR = join(ROOT, 'public', 'faces');

let outDir = '';
let files: string[] = [];
let worker = '';

/** Every file under dir, relative to it, with forward slashes. */
function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split('\\').join('/'));
}

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'ballot-brawl-build-'));
  await build({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  files = listFiles(outDir);
  worker = readFileSync(join(outDir, SERVICE_WORKER_FILE), 'utf8');
}, BUILD_TIMEOUT_MS);

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

describe('production build service worker', () => {
  it('precaches every built file, including index.html, the manifest, icons and all faces', () => {
    const cached = files.filter((f) => f !== SERVICE_WORKER_FILE && !f.endsWith('.map'));
    expect(cached).toContain(INDEX_FILE);
    expect(cached).toContain('manifest.webmanifest');
    expect(cached.some((f) => /^assets\/.+-[\w-]{8,}\.js$/.test(f))).toBe(true);
    for (const face of readdirSync(FACES_DIR)) expect(cached).toContain(`faces/${face}`);
    for (const file of cached) expect(worker, file).toContain(file);
  });

  it('carries the version of exactly this build', () => {
    const entries = files.filter((f) => f !== SERVICE_WORKER_FILE).map((url) => ({
      url,
      revision: createHash('sha256').update(readFileSync(join(outDir, url))).digest('hex').slice(0, REVISION_DIGITS),
    }));
    expect(worker).toContain(precacheVersion(entries));
  });

  it('applies to builds only', () => {
    expect(serviceWorkerPlugin().apply).toBe('build');
  });
});
