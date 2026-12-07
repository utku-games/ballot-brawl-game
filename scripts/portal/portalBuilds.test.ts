/**
 * Builds the game for every target into temporary folders and checks each output with buildChecks.ts.
 * Portals must get index.html with relative paths, no service worker (no sw.js and no registration code), their own SDK
 * script and adapter only, and no Google Fonts on CrazyGames and Poki; the web site build keeps sw.js and no SDK.
 * The target comes from PORTAL_TARGET as in `npm run build:<portal>`, so the real Vite config is exercised.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { build } from 'vite';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { ALL_TARGETS, PORTAL_TARGET_ENV, type PortalTarget } from '../../src/portal/portalTargets.ts';
import { buildProblems, type BuildOutput } from './buildChecks.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const BUILD_TIMEOUT_MS = 120_000;
const dirs: string[] = [];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split('\\').join('/'));
}

async function buildFor(target: PortalTarget): Promise<BuildOutput> {
  const outDir = mkdtempSync(join(tmpdir(), `ballot-brawl-${target}-`));
  dirs.push(outDir);
  process.env[PORTAL_TARGET_ENV] = target;
  await build({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const files = listFiles(outDir);
  const read = (p: string): string => readFileSync(join(outDir, p), 'utf8');
  return { files, indexHtml: read('index.html'), scripts: files.filter((f) => f.endsWith('.js')).map(read) };
}

afterEach(() => {
  delete process.env[PORTAL_TARGET_ENV];
});

afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

describe('build output per target', () => {
  it.each(ALL_TARGETS)('builds %s as its target requires', async (target) => {
    expect(buildProblems(target, await buildFor(target))).toEqual([]);
  }, BUILD_TIMEOUT_MS);
});

describe('buildProblems', () => {
  it('catches a portal build with a worker, absolute paths, web fonts, no bundled font and the wrong SDK', () => {
    const bad: BuildOutput = {
      files: ['index.html', 'sw.js'],
      indexHtml: '<link href="https://fonts.googleapis.com/x"><script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script><script src="/assets/a.js">',
      scripts: ['navigator.serviceWorker.register("sw.js")'],
    };
    expect(buildProblems('crazygames', bad)).toHaveLength(8);
  });
});
