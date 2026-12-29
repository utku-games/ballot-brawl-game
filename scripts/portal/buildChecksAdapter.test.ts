/**
 * Checks that the CrazyGames adapter marker in buildChecks.ts ignores three's WebGPU requestAdapter call.
 * An itch build whose bundle contains navigator.gpu.requestAdapter must not be reported as bundling the CrazyGames adapter.
 * A bundle with the real adapter shape (the CrazyGames global and a requestAd( call) is still detected on the CrazyGames target.
 */
import { describe, expect, it } from 'vitest';
import { buildProblems, type BuildOutput } from './buildChecks.ts';

const FONT_FILE = 'assets/bungee-latin-400-normal-abc123.woff2';

function outputWith(scripts: string[]): BuildOutput {
  return { files: ['index.html', 'sw.js', FONT_FILE], indexHtml: '<html></html>', scripts };
}

describe('adapter markers', () => {
  it('does not report the CrazyGames adapter for three WebGPU requestAdapter code on itch', () => {
    const problems = buildProblems('itch', outputWith(['navigator.gpu.requestAdapter(); const CrazyGames = 1;']));
    expect(problems.filter((p) => p.includes('adapter'))).toEqual([]);
  });

  it('reports the adapter as missing on CrazyGames when only requestAdapter is present', () => {
    const problems = buildProblems('crazygames', outputWith(['navigator.gpu.requestAdapter()']));
    expect(problems.some((p) => p.includes('adapter') && p.includes('missing'))).toBe(true);
  });

  it('detects the real adapter shape on CrazyGames', () => {
    const problems = buildProblems('crazygames', outputWith(['window.CrazyGames.SDK.ad.requestAd("midgame")']));
    expect(problems.some((p) => p.includes('adapter') && p.includes('missing'))).toBe(false);
  });
});
