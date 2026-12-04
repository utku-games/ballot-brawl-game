/**
 * The subtitle queue: which captions are on screen during a fight and for how long.
 * A new caption shows for CAPTION_SECONDS; the same caption again restarts its time instead of showing twice, and at
 * most MAX_CAPTIONS show at once, so a busy team fight drops the oldest first.
 * Pure and immutable, so the timing, de-duplication and limit are unit tested without a page.
 */

/** Seconds a caption stays on screen. */
export const CAPTION_SECONDS = 2.5;
/** Captions on screen at once, newest last. */
export const MAX_CAPTIONS = 2;

export interface Caption {
  text: string;
  secondsLeft: number;
}

export type CaptionQueue = readonly Readonly<Caption>[];

/** No captions showing. */
export const NO_CAPTIONS: CaptionQueue = [];

/** The queue with text shown as the newest caption for the full time, without duplicates and within the limit. */
export function pushCaption(queue: CaptionQueue, text: string): CaptionQueue {
  const others = queue.filter((c) => c.text !== text);
  return [...others, { text, secondsLeft: CAPTION_SECONDS }].slice(-MAX_CAPTIONS);
}

/** The queue dt seconds later, without the captions whose time ran out. */
export function tickCaptions(queue: CaptionQueue, dt: number): CaptionQueue {
  if (queue.length === 0) return queue;
  return queue.map((c) => ({ text: c.text, secondsLeft: c.secondsLeft - dt })).filter((c) => c.secondsLeft > 0);
}

/** The texts to draw, oldest first. */
export function captionTexts(queue: CaptionQueue): string[] {
  return queue.map((c) => c.text);
}
