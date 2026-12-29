/**
 * Tests for the draw tally arithmetic: triangles per primitive mode, instancing, and per-frame averages.
 * The prototype wrapping itself needs a WebGL2 context and is exercised by the review captures instead.
 * Pure arithmetic with no browser.
 */
import { describe, expect, it } from 'vitest';
import { addFrame, countDraw, perFrame, trianglesOf, type DrawTally } from './drawTally.ts';

const TRIANGLES = 0x0004;
const STRIP = 0x0005;
const FAN = 0x0006;
const LINES = 0x0001;

describe('draw tally', () => {
  it('adds whole frames as the renderer reports them', () => {
    const tally = { calls: 0, triangles: 0 };
    addFrame(tally, { drawCalls: 40, triangles: 9000 });
    addFrame(tally, { drawCalls: 60, triangles: 11000 });
    expect(perFrame(tally, 2)).toEqual({ drawCalls: 50, triangles: 10000, frames: 2 });
  });

  it('counts a third of the indices as triangles, times the instances', () => {
    expect(trianglesOf(TRIANGLES, 36, 1)).toBe(12);
    expect(trianglesOf(TRIANGLES, 36, 10)).toBe(120);
  });

  it('counts strips and fans as vertices minus two', () => {
    expect(trianglesOf(STRIP, 6, 1)).toBe(4);
    expect(trianglesOf(FAN, 2, 1)).toBe(0);
  });

  it('counts lines as calls without triangles', () => {
    const tally: DrawTally = { calls: 0, triangles: 0 };
    countDraw(tally, LINES, 100, 1);
    countDraw(tally, TRIANGLES, 3, 2);
    expect(tally).toEqual({ calls: 2, triangles: 2 });
  });

  it('averages per frame and survives zero frames', () => {
    expect(perFrame({ calls: 90, triangles: 3001 }, 30)).toEqual({ drawCalls: 3, triangles: 100, frames: 30 });
    expect(perFrame({ calls: 5, triangles: 5 }, 0)).toEqual({ drawCalls: 5, triangles: 5, frames: 0 });
  });
});
