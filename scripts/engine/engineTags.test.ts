/**
 * Tests for the engine pin gap: parsing the dependency spec and git ls-remote output, ordering by semantic version and
 * formatting the report line.
 * Versions must sort numerically (v0.10.0 after v0.9.0), and annotated tags must count once while non-release tags
 * are ignored. Every malformed pin or empty tag list must raise EngineVersionError.
 */
import { describe, expect, it } from 'vitest';
import {
  compareVersions, engineGap, EngineVersionError, formatGap, formatTag, parseTag, pinnedVersion, releaseTags, repoUrl,
  type SemVer,
} from './engineTags.ts';

const SPEC = 'github:utku-games/utku-engine#v0.17.0';
const v = (major: number, minor: number, patch: number): SemVer => ({ major, minor, patch });

/** ls-remote output with an annotated tag (listed twice), lightweight tags, a pre-release and a non-tag ref. */
const LS_REMOTE = [
  '04e7d4b67850f490a5e4319a4fec7443a71135e7\trefs/tags/v0.6.0',
  'c52c8b65bd34ddce1644271707c83d692ca7c8f5\trefs/tags/v0.6.0^{}',
  'd86b2d2edfec03488d0dd863151b619a423d3c56\trefs/tags/v0.9.0',
  '1111111111111111111111111111111111111111\trefs/tags/v0.10.0',
  '2222222222222222222222222222222222222222\trefs/tags/v0.10.1',
  '3333333333333333333333333333333333333333\trefs/tags/v0.11.0-rc.1',
  '4444444444444444444444444444444444444444\trefs/tags/nightly',
  '5555555555555555555555555555555555555555\trefs/heads/v9.9.9',
  '',
].join('\n');

describe('parseTag and formatTag', () => {
  it('reads release tags and writes them back', () => {
    expect(parseTag('v0.17.0')).toEqual(v(0, 17, 0));
    expect(parseTag('v12.3.45')).toEqual(v(12, 3, 45));
    expect(formatTag(v(0, 17, 0))).toBe('v0.17.0');
  });

  it('rejects anything that is not vX.Y.Z', () => {
    for (const tag of ['0.17.0', 'v0.17', 'v0.17.0-rc.1', 'v0.17.0+build', 'vx.y.z', '', ' v0.17.0']) {
      expect(parseTag(tag)).toBeNull();
    }
  });
});

describe('compareVersions', () => {
  it('orders numerically by major, minor and patch', () => {
    expect(compareVersions(v(0, 10, 0), v(0, 9, 0))).toBeGreaterThan(0);
    expect(compareVersions(v(0, 9, 9), v(1, 0, 0))).toBeLessThan(0);
    expect(compareVersions(v(0, 16, 0), v(0, 16, 1))).toBeLessThan(0);
    expect(compareVersions(v(0, 6, 0), v(0, 6, 0))).toBe(0);
  });
});

describe('pinnedVersion and repoUrl', () => {
  it('reads the pinned release and the clone URL', () => {
    expect(pinnedVersion(SPEC)).toEqual(v(0, 17, 0));
    expect(repoUrl(SPEC)).toBe('https://github.com/utku-games/utku-engine.git');
  });

  it('raises EngineVersionError for every malformed spec', () => {
    const bad = [
      '^0.17.0', 'git+ssh://git@github.com/utku-games/utku-engine.git#v0.17.0', 'github:utku-games/utku-engine',
      'github:utku-games/utku-engine#', 'github:utku-games/utku-engine#main', 'github:utku-games/utku-engine#v1#v2',
      'github:utku-engine#v0.17.0', 'github:#v0.17.0', '',
    ];
    for (const spec of bad) expect(() => pinnedVersion(spec), spec).toThrow(EngineVersionError);
    expect(() => repoUrl('^0.17.0')).toThrow(EngineVersionError);
  });
});

describe('releaseTags', () => {
  it('keeps each release tag once, oldest first, and ignores the rest', () => {
    expect(releaseTags(LS_REMOTE)).toEqual([v(0, 6, 0), v(0, 9, 0), v(0, 10, 0), v(0, 10, 1)]);
  });

  it('returns nothing for empty or unrelated output', () => {
    expect(releaseTags('')).toEqual([]);
    expect(releaseTags('garbage\nmore garbage')).toEqual([]);
  });
});

describe('engineGap and formatGap', () => {
  it('lists every newer release when the pin is behind', () => {
    const gap = engineGap(v(0, 9, 0), releaseTags(LS_REMOTE));
    expect(gap.latest).toEqual(v(0, 10, 1));
    expect(gap.newer).toEqual([v(0, 10, 0), v(0, 10, 1)]);
    expect(formatGap(gap)).toBe('@utku/engine v0.9.0 is 2 release(s) behind v0.10.1: v0.10.0, v0.10.1');
  });

  it('reports up to date at the newest release, and when pinned ahead of the remote', () => {
    const current = engineGap(v(0, 10, 1), releaseTags(LS_REMOTE));
    expect(current.newer).toEqual([]);
    expect(formatGap(current)).toBe('@utku/engine v0.10.1 is the latest release');
    expect(engineGap(v(1, 0, 0), [v(0, 6, 0)]).latest).toEqual(v(1, 0, 0));
  });

  it('sorts unsorted input and raises EngineVersionError without releases', () => {
    expect(engineGap(v(0, 6, 0), [v(0, 10, 0), v(0, 7, 0)]).newer).toEqual([v(0, 7, 0), v(0, 10, 0)]);
    expect(() => engineGap(v(0, 6, 0), [])).toThrow(EngineVersionError);
  });
});
