/**
 * Pure focus order rules for the menus: where focus goes on an arrow, Tab-like step or gamepad move, and which control
 * gets focus back when a screen is shown again.
 * Arrows move spatially between the controls' boxes (so a fighter grid moves by row and column); when nothing lies in
 * that direction, or the boxes have no layout, they fall back to the next or previous control in order, wrapping around.
 * The DOM layer (menuFocus.ts) measures the boxes and applies the chosen index.
 */

export enum NavDirection {
  Up = 'up',
  Down = 'down',
  Left = 'left',
  Right = 'right',
  Next = 'next',
  Previous = 'previous',
}

/** A control's box on screen, in CSS pixels. */
export interface NavBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What is remembered of a screen's focused control: its key (accessible name) and position. */
export interface SavedFocus {
  key: string;
  index: number;
}

/** Index meaning "no control". */
export const NO_FOCUS = -1;
/** Pixels of overlap still counted as lying beyond an edge (rounding in layouts). */
const EDGE_TOLERANCE = 1;
/** How much a sideways offset counts against a candidate compared to distance along the direction. */
const CROSS_WEIGHT = 2;

function wrap(index: number, length: number): number {
  return (index + length) % length;
}

function centre(b: Readonly<NavBox>): { x: number; y: number } {
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Distance along the direction (null when the candidate does not lie beyond the current box's edge) and across it. */
function offsets(from: Readonly<NavBox>, to: Readonly<NavBox>, dir: NavDirection): { along: number; across: number } | null {
  const a = centre(from);
  const b = centre(to);
  if (dir === NavDirection.Down && to.y >= from.y + from.height - EDGE_TOLERANCE) return { along: to.y - (from.y + from.height), across: Math.abs(b.x - a.x) };
  if (dir === NavDirection.Up && to.y + to.height <= from.y + EDGE_TOLERANCE) return { along: from.y - (to.y + to.height), across: Math.abs(b.x - a.x) };
  if (dir === NavDirection.Right && to.x >= from.x + from.width - EDGE_TOLERANCE) return { along: to.x - (from.x + from.width), across: Math.abs(b.y - a.y) };
  if (dir === NavDirection.Left && to.x + to.width <= from.x + EDGE_TOLERANCE) return { along: from.x - (to.x + to.width), across: Math.abs(b.y - a.y) };
  return null;
}

function linearStep(dir: NavDirection): number {
  return dir === NavDirection.Up || dir === NavDirection.Left || dir === NavDirection.Previous ? -1 : 1;
}

function hasLayout(b: Readonly<NavBox>): boolean {
  return b.width > 0 && b.height > 0;
}

/**
 * The control to focus after moving from current in the given direction; NO_FOCUS when there are none.
 * With nothing focused yet (current out of range) the first control is chosen.
 */
export function nextFocus(boxes: readonly Readonly<NavBox>[], current: number, dir: NavDirection): number {
  if (boxes.length === 0) return NO_FOCUS;
  if (current < 0 || current >= boxes.length) return 0;
  const from = boxes[current];
  let best = NO_FOCUS;
  let bestScore = Number.POSITIVE_INFINITY;
  if (dir !== NavDirection.Next && dir !== NavDirection.Previous && hasLayout(from)) {
    boxes.forEach((box, i) => {
      const o = i === current || !hasLayout(box) ? null : offsets(from, box, dir);
      if (!o) return;
      const score = Math.max(0, o.along) + CROSS_WEIGHT * o.across;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
  }
  return best === NO_FOCUS ? wrap(current + linearStep(dir), boxes.length) : best;
}

/**
 * The control to focus when a screen is shown again: the one with the saved key (the nearest to the saved position if
 * several share it), else the one at the saved position (clamped), else NO_FOCUS when the screen has no controls.
 */
export function restoreIndex(keys: readonly string[], saved: Readonly<SavedFocus>): number {
  if (keys.length === 0) return NO_FOCUS;
  let best = NO_FOCUS;
  keys.forEach((key, i) => {
    if (key === saved.key && (best === NO_FOCUS || Math.abs(i - saved.index) < Math.abs(best - saved.index))) best = i;
  });
  return best !== NO_FOCUS ? best : Math.min(Math.max(0, saved.index), keys.length - 1);
}
