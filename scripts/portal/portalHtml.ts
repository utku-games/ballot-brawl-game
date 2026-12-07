/**
 * Rewrites the game's index.html for one build target: injects the portal SDK's script tag where the target has one.
 * The page loads no web fonts (the Bungee font is bundled as a build asset), so nothing else needs to change.
 * The SDK tag is a classic script at the end of the head, so it runs before the game's deferred module script.
 * The module is pure (text in, text out); the Vite plugin in portalPlugin.ts applies it to every build.
 */
import type { TargetConfig } from '../../src/portal/portalTargets.ts';

const HEAD_END = '</head>';
const LINE_BREAK = '\n';

/** Thrown when index.html cannot be rewritten (no head to put the SDK script in). */
export class PortalHtmlError extends Error {}

/** The script tag that loads the SDK at url. */
export function sdkScriptTag(url: string): string {
  return `<script src="${url}"></script>`;
}

/** index.html for the target described by config; the web site's page comes back unchanged. */
export function portalHtml(html: string, config: Readonly<TargetConfig>): string {
  if (config.sdkScript === null) return html;
  const at = html.indexOf(HEAD_END);
  if (at < 0) throw new PortalHtmlError(`index.html has no ${HEAD_END} for the SDK script`);
  return `${html.slice(0, at)}${sdkScriptTag(config.sdkScript)}${LINE_BREAK}${html.slice(at)}`;
}
