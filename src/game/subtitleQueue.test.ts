/**
 * Tests for the subtitle queue: how long captions stay, de-duplication of a repeated caption and the on-screen limit.
 * A repeated caption restarts its time and moves to the newest place instead of showing twice.
 * Beyond MAX_CAPTIONS the oldest caption goes first.
 */
import { describe, expect, it } from 'vitest';
import { CAPTION_SECONDS, captionTexts, MAX_CAPTIONS, NO_CAPTIONS, pushCaption, tickCaptions } from './subtitleQueue';

const HALF = CAPTION_SECONDS / 2;

describe('subtitle queue', () => {
  it('shows a caption for CAPTION_SECONDS, then drops it', () => {
    let q = pushCaption(NO_CAPTIONS, 'A: Huge Rally!');
    q = tickCaptions(q, CAPTION_SECONDS - 0.01);
    expect(captionTexts(q)).toEqual(['A: Huge Rally!']);
    q = tickCaptions(q, 0.02);
    expect(captionTexts(q)).toEqual([]);
  });

  it('restarts a repeated caption instead of showing it twice', () => {
    let q = pushCaption(NO_CAPTIONS, 'one');
    q = pushCaption(q, 'two');
    q = tickCaptions(q, HALF);
    q = pushCaption(q, 'one');
    expect(captionTexts(q)).toEqual(['two', 'one']);
    q = tickCaptions(q, HALF + 0.01);
    expect(captionTexts(q)).toEqual(['one']);
  });

  it('keeps at most MAX_CAPTIONS, dropping the oldest', () => {
    let q = NO_CAPTIONS;
    for (const t of ['one', 'two', 'three']) q = pushCaption(q, t);
    expect(q).toHaveLength(MAX_CAPTIONS);
    expect(captionTexts(q)).toEqual(['two', 'three']);
  });

  it('leaves the input queue unchanged', () => {
    const q = pushCaption(NO_CAPTIONS, 'one');
    tickCaptions(q, CAPTION_SECONDS);
    pushCaption(q, 'two');
    expect(captionTexts(q)).toEqual(['one']);
    expect(q[0].secondsLeft).toBe(CAPTION_SECONDS);
  });
});
