/**
 * A recording stand-in for the browser's 2D canvas context, for tests that run canvas-drawing code under jsdom.
 * jsdom has no canvas implementation, so installFakeCanvas makes getContext('2d') return this fake, which records
 * the text drawn and counts fills, and measures text as a fixed width per character.
 * Only tests import it; the game never does.
 */

/** Pixels per character the fake measures text at. */
export const FAKE_CHAR_WIDTH = 10;

/** What a fake context recorded. */
export interface CanvasRecord {
  readonly texts: string[];
  fills: number;
}

/** A 2D context with just the members the game's canvas code uses. */
function fakeContext(record: CanvasRecord): Partial<CanvasRenderingContext2D> {
  const noop = (): void => undefined;
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textBaseline: 'alphabetic',
    fillRect: () => { record.fills += 1; },
    fillText: (text: string) => { record.texts.push(text); },
    measureText: (text: string) => ({ width: text.length * FAKE_CHAR_WIDTH }) as TextMetrics,
    beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, stroke: noop,
    fill: () => { record.fills += 1; },
  };
}

/** Makes every canvas's getContext('2d') return a recording fake; returns the shared record and an undo function. */
export function installFakeCanvas(): { record: CanvasRecord; restore: () => void } {
  const record: CanvasRecord = { texts: [], fills: 0 };
  const proto = HTMLCanvasElement.prototype;
  const original = proto.getContext;
  const fake = (): CanvasRenderingContext2D => fakeContext(record) as CanvasRenderingContext2D;
  proto.getContext = fake as unknown as typeof proto.getContext;
  return { record, restore: () => { proto.getContext = original; } };
}
