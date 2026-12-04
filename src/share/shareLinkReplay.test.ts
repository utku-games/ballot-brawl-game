/**
 * Tests for replay share links: a replay target round-trips through shareUrl and parseShareTarget unchanged.
 * Replay text passes through parsing as-is, even when damaged, so the replay viewer can explain what is wrong.
 * Other link kinds keep their meaning and a rivalry link still takes precedence.
 */
import { describe, expect, it } from 'vitest';
import { parseShareTarget, shareUrl, ShareKind } from './shareLink';

const BASE = 'https://example.test/';
const DATA = 'AQ-_zz09';

describe('replay share links', () => {
  it('round-trips a replay link without escaping URL-safe base64', () => {
    const url = shareUrl(BASE, { kind: ShareKind.Replay, data: DATA });
    expect(url).toBe(`${BASE}?replay=${DATA}`);
    expect(parseShareTarget(new URL(url).search)).toEqual({ kind: ShareKind.Replay, data: DATA });
  });

  it('passes damaged replay text through for the viewer to explain', () => {
    expect(parseShareTarget('?replay=')).toEqual({ kind: ShareKind.Replay, data: '' });
    expect(parseShareTarget('?replay=%21%21')).toEqual({ kind: ShareKind.Replay, data: '!!' });
  });

  it('keeps rivalry links first', () => {
    expect(parseShareTarget(`?rivalry=currents&replay=${DATA}`)).toEqual({ kind: ShareKind.Rivalry, rivalryId: 'currents' });
  });
});
