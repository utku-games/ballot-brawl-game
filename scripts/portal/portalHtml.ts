/**
 * Rewrites the game's index.html for one build target: drops the Google Fonts links where external requests are not
 * allowed and injects the portal SDK's script tag where the target has one.
 * The SDK tag is a classic script at the end of the head, so it runs before the game's deferred module script.
 * The module is pure (text in, text out); the Vite plugin in portalPlugin.ts applies it to every build.
 */
import type { TargetConfig } from '../../src/portal/portalTargets.ts';

/** Any link tag (preconnect or stylesheet) pointing at Google Fonts, with its line's indentation and line break. */
const GOOGLE_FONTS_LINK = /[ \t]*<link\b[^>]*https:\/\/fonts\.googleapis\.com[^>]*>[ \t]*\r?\n?/gi;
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
  const withFonts = config.webFonts ? html : html.replace(GOOGLE_FONTS_LINK, '');
  if (config.sdkScript === null) return withFonts;
  const at = withFonts.indexOf(HEAD_END);
  if (at < 0) throw new PortalHtmlError(`index.html has no ${HEAD_END} for the SDK script`);
  return `${withFonts.slice(0, at)}${sdkScriptTag(config.sdkScript)}${LINE_BREAK}${withFonts.slice(at)}`;
}
