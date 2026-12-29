/**
 * Checks a finished build's output against its target: index.html at the root, relative paths, no service worker,
 * the portal SDK script only where the target has one, no Google Fonts and the bundled Bungee font present.
 * The build script refuses to zip a build with problems, and the build-output test runs the same checks per target.
 * The module is pure: callers pass the file list and the text of index.html and of the JavaScript bundles.
 */
import { INDEX_FILE, SERVICE_WORKER_FILE } from '../../src/offline/offlinePaths.ts';
import { CRAZYGAMES_SDK_URL, POKI_SDK_URL, ROOT_BASE, TARGET_CONFIGS, type PortalTarget } from '../../src/portal/portalTargets.ts';
import { sdkScriptTag } from './portalHtml.ts';

/** An src or href attribute that starts at the domain root ("/x", not "//cdn" or "./x"). */
const ROOT_PATH_ATTRIBUTE = /\b(?:src|href)="\/(?!\/)/;
const GOOGLE_FONTS_HOST = 'fonts.googleapis.com';
/** The bundled title font's woff2 file, as Vite names it (hashed, under assets/). */
const BUNDLED_FONT_FILE = /(^|\/)bungee-latin-400-normal-[\w-]+\.woff2$/;
/** Calls that only the service worker registration code makes. */
const REGISTRATION_CALL = 'serviceWorker.register';
/**
 * Code only each SDK adapter contains: the SDK global it reads and a call only that SDK has. The CrazyGames call is
 * matched with its bracket, since three's WebGPU renderer calls navigator.gpu.requestAdapter.
 */
const ADAPTER_MARKERS: Readonly<Record<string, readonly string[]>> = {
  [CRAZYGAMES_SDK_URL]: ['CrazyGames', 'requestAd('],
  [POKI_SDK_URL]: ['PokiSDK', 'rewardedBreak'],
};

/** What a build produced. */
export interface BuildOutput {
  /** Every file, relative to the build root, with forward slashes. */
  readonly files: readonly string[];
  readonly indexHtml: string;
  /** The text of every .js file. */
  readonly scripts: readonly string[];
}

/** One sentence per thing wrong with output for target; empty when it is right. */
export function buildProblems(target: PortalTarget, output: Readonly<BuildOutput>): string[] {
  const config = TARGET_CONFIGS[target];
  const problems: string[] = [];
  const code = output.scripts.join('\n');
  if (!output.files.includes(INDEX_FILE)) problems.push(`no ${INDEX_FILE} at the root`);
  if (config.serviceWorker !== output.files.includes(SERVICE_WORKER_FILE)) problems.push(`${SERVICE_WORKER_FILE} is ${config.serviceWorker ? 'missing' : 'present'}`);
  if (!config.serviceWorker && code.includes(REGISTRATION_CALL)) problems.push('the bundle still registers a service worker');
  if (config.base !== ROOT_BASE && ROOT_PATH_ATTRIBUTE.test(output.indexHtml)) problems.push(`${INDEX_FILE} uses a root-absolute path`);
  if (output.indexHtml.includes(GOOGLE_FONTS_HOST)) problems.push(`${INDEX_FILE} loads Google Fonts`);
  if (!output.files.some((f) => BUNDLED_FONT_FILE.test(f))) problems.push('the bundled Bungee font is missing');
  for (const [url, markers] of Object.entries(ADAPTER_MARKERS)) {
    const wanted = config.sdkScript === url;
    if (output.indexHtml.includes(sdkScriptTag(url)) !== wanted) problems.push(`the SDK script ${url} is ${wanted ? 'missing' : 'present'}`);
    if (markers.every((m) => code.includes(m)) !== wanted) problems.push(`the adapter for ${url} is ${wanted ? 'missing' : 'bundled'}`);
  }
  return problems;
}
