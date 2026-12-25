/**
 * Tests the Polling Station painters on exact pixels, with no renderer.
 * The booth panel has its frame, a paper notice near the top and grain that varies the plywood, and paints the same way
 * every time; the chalkboard has its frame and chalk tally marks along the bottom.
 * The shade helper moves a colour toward white or black by the given amount.
 */
import { describe, expect, it } from 'vitest';
import { FRAME_PX, PAPER, paintBoothPanel, paintTallyBoard, shade, type PanelSpec } from './hallPaint';

const BOOTH: PanelSpec = { width: 64, height: 96, seed: 3, base: 0x9a6a3e, frame: 0x5a3a20 };
const BOARD: PanelSpec = { width: 160, height: 32, seed: 5, base: 0x24342c, frame: 0x6a4626 };

function rgb(px: Uint8Array, width: number, x: number, y: number): number {
  const i = (y * width + x) * 4;
  return (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
}

describe('hall painters', () => {
  it('paints a framed, grained booth panel with a paper notice', () => {
    const px = paintBoothPanel(BOOTH);
    expect(rgb(px, BOOTH.width, 0, 50)).toBe(BOOTH.frame);
    expect(rgb(px, BOOTH.width, BOOTH.width / 2, 15)).toBe(PAPER);
    const middle = new Set<number>();
    for (let x = FRAME_PX; x < BOOTH.width - FRAME_PX; x += 1) middle.add(rgb(px, BOOTH.width, x, 50));
    expect(middle.size).toBeGreaterThan(4);
    expect(paintBoothPanel(BOOTH)).toEqual(px);
  });

  it('paints a framed chalkboard with tally marks', () => {
    const px = paintTallyBoard(BOARD);
    expect(rgb(px, BOARD.width, 10, 0)).toBe(BOARD.frame);
    const row = BOARD.height - FRAME_PX - 6;
    let chalk = 0;
    for (let x = 0; x < BOARD.width; x += 1) if (rgb(px, BOARD.width, x, row) === 0xd8dccf) chalk += 1;
    expect(chalk).toBeGreaterThan(20);
  });

  it('shades toward white and black', () => {
    expect(shade(0x808080, 1)).toBe(0xffffff);
    expect(shade(0x808080, -1)).toBe(0);
    expect(shade(0x808080, 0)).toBe(0x808080);
  });
});
