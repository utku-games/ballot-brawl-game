/**
 * Browser adapter for the backend choice: reads `?renderer=` and `navigator.gpu`, picks the session's backend once and
 * publishes it on `window.ballotBackend`, so review captures record which renderer drew each shot.
 * The decision itself is the pure chooseBackend in core/rendererBackend.ts. This file only does the page reads and the
 * one window write.
 */
import { chooseBackend, RENDERER_PARAM, WEBGPU_BUILT, type BackendChoice } from '../core/rendererBackend';

/** The window field the review page reads. */
interface BackendWindow extends Window {
  ballotBackend?: BackendChoice;
}

/** Picks this session's backend from the page and publishes it; call before the renderer is created. */
export function pickSessionBackend(): BackendChoice {
  const choice = chooseBackend({
    param: new URLSearchParams(window.location.search).get(RENDERER_PARAM),
    hasWebGpu: 'gpu' in navigator,
    webGpuBuilt: WEBGPU_BUILT,
  });
  (window as BackendWindow).ballotBackend = choice;
  return choice;
}
