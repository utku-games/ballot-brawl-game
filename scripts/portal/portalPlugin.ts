/**
 * Turns a build target into Vite settings: the base path, the output folder, the `__PORTAL_TARGET__` define and the plugins.
 * The direct web site keeps its old settings (root base path, dist/, the offline service worker), while every portal
 * build gets relative paths, its own folder under dist-portal/, no service worker and its rewritten index.html.
 * vite.config.ts reads the target from the PORTAL_TARGET environment variable through targetFromEnv.
 */
import type { Plugin, PluginOption } from 'vite';
import { parsePortalTarget, PortalTarget, TARGET_CONFIGS, type TargetConfig } from '../../src/portal/portalTargets.ts';
import { serviceWorkerPlugin } from '../sw/serviceWorkerPlugin.ts';
import { portalHtml } from './portalHtml.ts';

/** The web site's output folder (Vite's default). */
export const WEB_OUT_DIR = 'dist';
/** The folder holding one sub-folder per portal build plus the zips. */
export const PORTAL_OUT_ROOT = 'dist-portal';
/** The name Vite's define replaces with the target's name. */
const TARGET_DEFINE = '__PORTAL_TARGET__';
/** The name Vite's define replaces with the target's serviceWorker switch. */
const SERVICE_WORKER_DEFINE = '__PORTAL_SERVICE_WORKER__';
const PLUGIN_NAME = 'ballot-brawl-portal-html';

/** The build target is unknown, or a portal build went wrong (missing files, a limit exceeded). */
export class PortalBuildError extends Error {}

/** The target named by raw (PORTAL_TARGET's value); the web site when unset; PortalBuildError when unknown. */
export function targetFromEnv(raw: string | undefined): PortalTarget {
  const target = parsePortalTarget(raw);
  if (target === null) throw new PortalBuildError(`Unknown build target "${raw}"; use one of ${Object.values(PortalTarget).join(', ')}`);
  return target;
}

/** The output folder of target's build, relative to the project root. */
export function outDirFor(target: PortalTarget): string {
  return target === PortalTarget.Web ? WEB_OUT_DIR : `${PORTAL_OUT_ROOT}/${target}`;
}

/** The plugin that rewrites index.html for config's target (before Vite adds its own tags). */
export function portalHtmlPlugin(config: Readonly<TargetConfig>): Plugin {
  return {
    name: PLUGIN_NAME,
    transformIndexHtml: { order: 'pre', handler: (html) => portalHtml(html, config) },
  };
}

/** The Vite settings that depend on the target. */
export interface TargetViteSettings {
  readonly base: string;
  readonly outDir: string;
  readonly define: Record<string, string>;
  readonly plugins: PluginOption[];
}

/** Everything target changes in the Vite config (the defines are read by src/portal/currentTarget.ts). */
export function viteSettingsFor(target: PortalTarget): TargetViteSettings {
  const config = TARGET_CONFIGS[target];
  const plugins: PluginOption[] = [portalHtmlPlugin(config)];
  if (config.serviceWorker) plugins.push(serviceWorkerPlugin());
  const define = { [TARGET_DEFINE]: JSON.stringify(target), [SERVICE_WORKER_DEFINE]: JSON.stringify(config.serviceWorker) };
  return { base: config.base, outDir: outDirFor(target), define, plugins };
}
