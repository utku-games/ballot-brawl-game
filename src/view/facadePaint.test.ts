/**
 * Tests the facade painter on exact pixels: the wall is opaque in its body colour, floor bands and pilasters are drawn,
 * and lit panes appear in both the wall and the glow layer.
 * Unlit panes and the wall stay dark in the glow layer.
 * The same spec always paints the same pictures.
 */
import { describe, expect, it } from 'vitest';
import { paintFacade, windowLit, type FacadeSpec } from './facadePaint';

const SPEC: FacadeSpec = {
  width: 64, height: 32, seed: 3, body: 0x404040, line: 0x101010, lit: 0xffd080, unlit: 0x203040, litShare: 0.5,
  cellW: 8, cellH: 8, paneW: 4, paneH: 4, pilasterEvery: 4,
};

function rgb(px: Uint8Array, x: number, y: number): number {
  const i = (y * SPEC.width + x) * 4;
  return (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
}

describe('paintFacade', () => {
  it('paints an opaque wall with floor bands and pilasters', () => {
    const { color } = paintFacade(SPEC);
    for (let i = 3; i < color.length; i += 4) expect(color[i]).toBe(255);
    expect(rgb(color, 5, 0)).toBe(SPEC.line);
    expect(rgb(color, 0, 4)).toBe(SPEC.line);
    expect(rgb(color, 39, 4)).toBe(SPEC.body);
  });

  it('puts lit panes in the glow layer and leaves the rest black', () => {
    const { color, glow } = paintFacade(SPEC);
    let lit = 0;
    let unlit = 0;
    for (let cy = 0; cy < 4; cy += 1) {
      for (let cx = 0; cx < 8; cx += 1) {
        const x = cx * 8 + 3;
        const y = cy * 8 + 3;
        if (windowLit(SPEC, cx, cy)) {
          lit += 1;
          expect(rgb(color, x, y)).toBe(SPEC.lit);
          expect(rgb(glow, x, y)).toBe(SPEC.lit);
        } else {
          unlit += 1;
          expect(rgb(color, x, y)).toBe(SPEC.unlit);
          expect(rgb(glow, x, y)).toBe(0);
        }
      }
    }
    expect(lit).toBeGreaterThan(0);
    expect(unlit).toBeGreaterThan(0);
    expect(rgb(glow, 33, 1)).toBe(0);
  });

  it('paints the same pictures for the same spec', () => {
    const a = paintFacade(SPEC);
    const b = paintFacade(SPEC);
    expect(a.color).toEqual(b.color);
    expect(a.glow).toEqual(b.glow);
  });

  it('lights no pane at share 0 and every pane at share 1', () => {
    expect(windowLit({ ...SPEC, litShare: 0 }, 2, 1)).toBe(false);
    expect(windowLit({ ...SPEC, litShare: 1 }, 2, 1)).toBe(true);
  });
});
