/**
 * Tests for the pure focus order rules: linear steps, spatial moves in a grid and a column, wrap rules and restoring.
 * Grids move by row and column; a move with nothing in that direction falls back to the next or previous control,
 * wrapping at the ends, which is also all that happens when the page has no layout.
 * Restoring focus prefers the same name, then the same position.
 */
import { describe, expect, it } from 'vitest';
import { NavDirection, nextFocus, NO_FOCUS, restoreIndex, type NavBox } from './focusNav';

const CELL = 100;
const GAP = 10;

/** A rows x cols grid of equal boxes in reading order. */
function grid(rows: number, cols: number): NavBox[] {
  const boxes: NavBox[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) boxes.push({ x: c * (CELL + GAP), y: r * (CELL + GAP), width: CELL, height: CELL });
  }
  return boxes;
}

/** A vertical menu column of n buttons. */
function column(n: number): NavBox[] {
  return Array.from({ length: n }, (_, i) => ({ x: 0, y: i * (CELL / 2 + GAP), width: CELL * 3, height: CELL / 2 }));
}

/** Controls without layout, as in a hidden page or jsdom. */
function unlaid(n: number): NavBox[] {
  return Array.from({ length: n }, () => ({ x: 0, y: 0, width: 0, height: 0 }));
}

describe('nextFocus: linear', () => {
  it('returns NO_FOCUS without controls', () => {
    expect(nextFocus([], 0, NavDirection.Down)).toBe(NO_FOCUS);
  });

  it.each(Object.values(NavDirection))('focuses the first control when none is focused (%s)', (dir) => {
    expect(nextFocus(grid(2, 2), NO_FOCUS, dir)).toBe(0);
    expect(nextFocus(grid(2, 2), 9, dir)).toBe(0);
  });

  it('steps Next and Previous in order, wrapping at both ends', () => {
    const boxes = grid(2, 3);
    expect(nextFocus(boxes, 0, NavDirection.Next)).toBe(1);
    expect(nextFocus(boxes, 5, NavDirection.Next)).toBe(0);
    expect(nextFocus(boxes, 0, NavDirection.Previous)).toBe(5);
  });

  it('falls back to order when there is no layout, so every control is reachable', () => {
    const boxes = unlaid(4);
    const seen = new Set<number>();
    let at = 0;
    for (let i = 0; i < boxes.length; i += 1) {
      seen.add(at);
      at = nextFocus(boxes, at, NavDirection.Down);
    }
    expect(seen.size).toBe(boxes.length);
    expect(at).toBe(0);
    expect(nextFocus(boxes, 0, NavDirection.Up)).toBe(3);
    expect(nextFocus(boxes, 2, NavDirection.Left)).toBe(1);
  });
});

describe('nextFocus: spatial', () => {
  const boxes = grid(3, 4);

  it('moves right and left within a row', () => {
    expect(nextFocus(boxes, 5, NavDirection.Right)).toBe(6);
    expect(nextFocus(boxes, 5, NavDirection.Left)).toBe(4);
  });

  it('moves down and up by a whole row, keeping the column', () => {
    expect(nextFocus(boxes, 1, NavDirection.Down)).toBe(5);
    expect(nextFocus(boxes, 9, NavDirection.Up)).toBe(5);
  });

  it('wraps a row end to the next row start and a row start to the previous row end', () => {
    expect(nextFocus(boxes, 3, NavDirection.Right)).toBe(4);
    expect(nextFocus(boxes, 4, NavDirection.Left)).toBe(3);
  });

  it('wraps from the last row to the first and from the first to the last', () => {
    expect(nextFocus(boxes, 11, NavDirection.Down)).toBe(0);
    expect(nextFocus(boxes, 0, NavDirection.Up)).toBe(11);
  });

  it('goes from a short last row down to a Back button below the grid', () => {
    const withBack = [...grid(2, 4).slice(0, 6), { x: 0, y: 2 * (CELL + GAP), width: CELL, height: CELL / 2 }];
    expect(nextFocus(withBack, 5, NavDirection.Down)).toBe(6);
    expect(nextFocus(withBack, 1, NavDirection.Down)).toBe(5);
  });

  it('moves through a menu column with up and down, and right and left step in order', () => {
    const col = column(4);
    expect(nextFocus(col, 1, NavDirection.Down)).toBe(2);
    expect(nextFocus(col, 1, NavDirection.Up)).toBe(0);
    expect(nextFocus(col, 1, NavDirection.Right)).toBe(2);
    expect(nextFocus(col, 1, NavDirection.Left)).toBe(0);
  });

  it('reaches a row of small buttons under a column at the nearest one', () => {
    const col = column(2);
    const rowY = 2 * (CELL / 2 + GAP);
    const row = [0, 1, 2].map((i) => ({ x: i * (CELL + GAP), y: rowY, width: CELL, height: CELL / 2 }));
    expect(nextFocus([...col, ...row], 1, NavDirection.Down)).toBe(3);
    expect(nextFocus([...col, ...row], 2, NavDirection.Up)).toBe(1);
    expect(nextFocus([...col, ...row], 4, NavDirection.Up)).toBe(1);
  });
});

describe('restoreIndex', () => {
  it('finds the remembered control by name', () => {
    expect(restoreIndex(['Story', 'Brawl', 'Credits'], { key: 'Brawl', index: 0 })).toBe(1);
  });

  it('prefers the same-named control nearest the old position', () => {
    expect(restoreIndex(['Back', 'X', 'Back', 'Y', 'Back'], { key: 'Back', index: 3 })).toBe(2);
  });

  it('falls back to the old position, clamped, when the name is gone', () => {
    expect(restoreIndex(['A', 'B', 'C'], { key: 'gone', index: 1 })).toBe(1);
    expect(restoreIndex(['A', 'B'], { key: 'gone', index: 7 })).toBe(1);
    expect(restoreIndex(['A', 'B'], { key: 'gone', index: -3 })).toBe(0);
  });

  it('returns NO_FOCUS for a screen without controls', () => {
    expect(restoreIndex([], { key: 'A', index: 0 })).toBe(NO_FOCUS);
  });
});
