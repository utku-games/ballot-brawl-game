/**
 * Tests for the portal size check: the documented limits are applied per portal (file count, total, per file, path
 * length and CrazyGames' initial download), and a build within them has no violations.
 * The report lists totals and the largest files, and notes when CrazyGames' mobile home page limit is exceeded.
 * Sizes are made up, so the tests need no build.
 */
import { describe, expect, it } from 'vitest';
import { PortalTarget } from '../../src/portal/portalTargets.ts';
import { checkSizes, CRAZYGAMES_MOBILE_INITIAL_BYTES, formatReport, LARGEST_LISTED, PORTAL_LIMITS, type BuildFile } from './sizeReport.ts';

const MB = 1024 * 1024;
const small = (n: number): BuildFile[] => Array.from({ length: n }, (_, i) => ({ path: `f${i}.js`, bytes: 10 }));

describe('checkSizes', () => {
  it('passes a small build everywhere', () => {
    for (const t of Object.values(PortalTarget)) expect(checkSizes(small(10), PORTAL_LIMITS[t]).violations).toEqual([]);
  });

  it('flags too many files for itch.io and CrazyGames', () => {
    expect(checkSizes(small(1001), PORTAL_LIMITS[PortalTarget.Itch]).violations).toHaveLength(1);
    expect(checkSizes(small(1001), PORTAL_LIMITS[PortalTarget.CrazyGames]).violations).toEqual([]);
    expect(checkSizes(small(1501), PORTAL_LIMITS[PortalTarget.CrazyGames]).violations).toHaveLength(1);
  });

  it('flags itch.io file size and path length, and the CrazyGames initial download', () => {
    const itch = checkSizes([{ path: `${'a'.repeat(241)}`, bytes: 201 * MB }], PORTAL_LIMITS[PortalTarget.Itch]);
    expect(itch.violations).toHaveLength(2);
    const cg = checkSizes([{ path: 'big.js', bytes: 51 * MB }], PORTAL_LIMITS[PortalTarget.CrazyGames]);
    expect(cg.violations).toHaveLength(1);
  });

  it('lists the largest files first', () => {
    const files = [...small(10), { path: 'vendor.js', bytes: 5 * MB }];
    const check = checkSizes(files, PORTAL_LIMITS[PortalTarget.Poki]);
    expect(check.largest).toHaveLength(LARGEST_LISTED);
    expect(check.largest[0].path).toBe('vendor.js');
    expect(check.totalBytes).toBe(5 * MB + 100);
  });
});

describe('formatReport', () => {
  it('prints totals and the CrazyGames mobile note', () => {
    const check = checkSizes([{ path: 'a.js', bytes: CRAZYGAMES_MOBILE_INITIAL_BYTES + 1 }], PORTAL_LIMITS[PortalTarget.CrazyGames]);
    const lines = formatReport(PortalTarget.CrazyGames, check, MB);
    expect(lines[0]).toContain('crazygames: 1 files');
    expect(lines.some((l) => l.includes('mobile home page'))).toBe(true);
  });
});
