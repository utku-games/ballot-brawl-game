/**
 * Browser adapter for the look tier: reads `?look=`, whether the primary pointer is coarse and the session's drawing
 * backend, picks the tier once and publishes the choice on `window.ballotLook` for the review captures.
 * The decision itself is the pure chooseLookTier in core/lookTier.ts; this file only does the page reads and window writes.
 * Call it after createSessionRenderer, so a WebGPURenderer session that fell back to WebGL keeps the classic look.
 */
import { chooseLookTier, LOOK_PARAM, type LookChoice, type LookTier } from '../core/lookTier';
import { sessionDrawingBackend, sessionFellBack } from './sessionBackend';

/** The media query that marks phones and tablets, which keep the classic look. */
const COARSE_POINTER_QUERY = '(pointer: coarse)';

/** The window field the review page reads. */
interface LookWindow extends Window {
  ballotLook?: LookChoice;
}

/** Picks and publishes this session's look tier. */
export function pickSessionLook(): LookTier {
  const picked = chooseLookTier({
    param: new URLSearchParams(window.location.search).get(LOOK_PARAM),
    coarsePointer: window.matchMedia(COARSE_POINTER_QUERY).matches,
    backend: sessionDrawingBackend(),
    fellBack: sessionFellBack(),
  });
  (window as LookWindow).ballotLook = picked;
  return picked.tier;
}
