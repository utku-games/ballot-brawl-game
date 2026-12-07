/**
 * Tests for the index.html rewrite per build target: the web site's and itch.io's pages are untouched, the page loads
 * no Google Fonts, and CrazyGames and Poki get their SDK script in the head, before the game's module script.
 * A page without a head cannot take an SDK script and is rejected.
 * The real index.html is used, so a change to it that breaks the rewrite fails here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CRAZYGAMES_SDK_URL, POKI_SDK_URL, PortalTarget, TARGET_CONFIGS } from '../../src/portal/portalTargets.ts';
import { portalHtml, PortalHtmlError, sdkScriptTag } from './portalHtml.ts';

const INDEX = readFileSync(join(import.meta.dirname, '..', '..', 'index.html'), 'utf8');
const FONTS = 'fonts.googleapis.com';

describe('portalHtml', () => {
  it('loads no web fonts', () => {
    expect(INDEX).not.toContain(FONTS);
  });

  it('leaves the web site and itch.io pages unchanged', () => {
    expect(portalHtml(INDEX, TARGET_CONFIGS[PortalTarget.Web])).toBe(INDEX);
    expect(portalHtml(INDEX, TARGET_CONFIGS[PortalTarget.Itch])).toBe(INDEX);
  });

  it.each([[PortalTarget.CrazyGames, CRAZYGAMES_SDK_URL], [PortalTarget.Poki, POKI_SDK_URL]])('adds the SDK for %s', (target, url) => {
    const html = portalHtml(INDEX, TARGET_CONFIGS[target]);
    expect(html).not.toContain(FONTS);
    const tag = html.indexOf(sdkScriptTag(url));
    expect(tag).toBeGreaterThan(0);
    expect(tag).toBeLessThan(html.indexOf('</head>'));
    expect(tag).toBeLessThan(html.indexOf('type="module"'));
    expect(html.match(/<script src=/g)).toHaveLength(1);
  });

  it('rejects a page without a head when an SDK must go in', () => {
    expect(() => portalHtml('<body></body>', TARGET_CONFIGS[PortalTarget.Poki])).toThrow(PortalHtmlError);
  });
});
