/**
 * Vite build plugin that writes the offline service worker (sw.js) next to the production build.
 * After the bundle is rendered it lists every output file and every public file with a content digest, turns them into
 * the precache manifest (precacheList.ts) and bundles src/offline/serviceWorker.ts on its own with the
 * manifest injected, so each build gets a worker that knows exactly that build's files and version.
 * It applies to `vite build` only, so `npm run dev` serves no service worker.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build, type Plugin, type ResolvedConfig, type Rolldown } from 'vite';
import { INDEX_FILE, SERVICE_WORKER_FILE, type PrecacheManifest } from '../../src/offline/offlinePaths.ts';
import { buildManifest, type PrecacheEntry } from './precacheList.ts';

/** The service worker's source, relative to the project root. */
export const WORKER_ENTRY = 'src/offline/serviceWorker.ts';
/** The global the worker reads its manifest from (declared in serviceWorker.ts). */
const MANIFEST_GLOBAL = '__PRECACHE_MANIFEST__';
const PLUGIN_NAME = 'ballot-brawl-service-worker';
const WORKER_BUNDLE_NAME = 'BallotBrawlWorker';
const DIGEST_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
/** Hex digits of the digest kept as a file's revision; plenty to tell two versions of a file apart. */
const REVISION_DIGITS = 16;

/** The service worker cannot be built: no index.html to fall back to, or the worker bundle produced no script. */
export class ServiceWorkerBuildError extends Error {}

/** The first hex digits of the SHA-256 of content. */
function revisionOf(content: string | Uint8Array): string {
  return createHash(DIGEST_ALGORITHM).update(content).digest(DIGEST_ENCODING).slice(0, REVISION_DIGITS);
}

/** Every file under dir (recursively), relative to it; none when the folder is disabled or missing. */
function publicEntries(dir: string): PrecacheEntry[] {
  if (!dir) return [];
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile());
  return files.map((d) => {
    const path = join(d.parentPath, d.name);
    return { url: relative(dir, path), revision: revisionOf(readFileSync(path)) };
  });
}

/** The rendered bundle's files with digests of their code or source. */
function bundleEntries(bundle: Rolldown.OutputBundle): PrecacheEntry[] {
  return Object.values(bundle).map((file) => ({
    url: file.fileName,
    revision: revisionOf(file.type === 'chunk' ? file.code : file.source),
  }));
}

/** The entry chunk's code from a nested build's result; ServiceWorkerBuildError when there is none. */
function entryCode(result: Awaited<ReturnType<typeof build>>): string {
  const outputs = Array.isArray(result) ? result : [result];
  for (const output of outputs) {
    if (!('output' in output)) continue;
    const entry = output.output.find((file) => file.type === 'chunk' && file.isEntry);
    if (entry && entry.type === 'chunk') return entry.code;
  }
  throw new ServiceWorkerBuildError(`Bundling ${WORKER_ENTRY} produced no script`);
}

/** Bundles the worker as one classic script with manifest injected, without writing anything. */
async function bundleWorker(root: string, manifest: PrecacheManifest): Promise<string> {
  const result = await build({
    configFile: false,
    root,
    logLevel: 'warn',
    publicDir: false,
    define: { [MANIFEST_GLOBAL]: JSON.stringify(manifest) },
    build: {
      write: false,
      copyPublicDir: false,
      emptyOutDir: false,
      lib: { entry: resolve(root, WORKER_ENTRY), formats: ['iife'], name: WORKER_BUNDLE_NAME, fileName: () => SERVICE_WORKER_FILE },
    },
  });
  return entryCode(result);
}

/** The plugin: adds sw.js, with this build's precache manifest, to the build output. */
export function serviceWorkerPlugin(): Plugin {
  let config: ResolvedConfig | null = null;
  return {
    name: PLUGIN_NAME,
    apply: 'build',
    enforce: 'post',
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        if (!config) throw new ServiceWorkerBuildError('The build configuration was not resolved');
        const manifest = buildManifest([...bundleEntries(bundle), ...publicEntries(config.publicDir)]);
        if (!manifest.urls.includes(INDEX_FILE)) throw new ServiceWorkerBuildError(`The build has no ${INDEX_FILE} to precache`);
        this.emitFile({ type: 'asset', fileName: SERVICE_WORKER_FILE, source: await bundleWorker(config.root, manifest) });
      },
    },
  };
}
