/**
 * Browser entry point of Ballot Brawl: creates the renderer, input hub, audio and touch controls, then starts the game app.
 * Audio is unlocked on the first tap or key press, as browsers require; the first touch also asks for full screen where
 * the browser allows it, and the canvas follows window resizes.
 * It is the only module that touches the page at startup, including reading and clearing a shared link's query, and it
 * starts the offline service worker's update flow (production builds only), told each frame whether a match runs.
 */
import { InputDevice } from './input/controlScheme';
import { createGameRenderer } from '@utku/engine';
import { AudioMixer, browserAudioContext } from './audio/audioMixer';
import { GameAudio } from './audio/gameAudio';
import { PlatformError } from './core/errors';
import { GameApp } from './game/gameApp';
import { UpdateFlow } from './game/updateFlow';
import { InputHub } from './input/inputHub';
import { ServiceWorkerUpdates } from './offline/swRegistration';
import { parseShareTarget } from './share/shareLink';
import { canGoFullscreen, enterFullscreen } from './ui/fullscreen';
import { TouchControls } from './ui/touchControls';
import { applyRenderLook } from './view/renderLook';

const APP_ELEMENT_ID = 'app';
const MS_PER_SECOND = 1000;
const MAX_FRAME_SECONDS = 0.1;

const container = document.getElementById(APP_ELEMENT_ID);
if (!container) throw new PlatformError(`Missing #${APP_ELEMENT_ID} element`);
const renderer = createGameRenderer(container);
applyRenderLook(renderer);
const hub = new InputHub(window);
const audio = new GameAudio(new AudioMixer(browserAudioContext));
const touch = new TouchControls(container);
hub.setTouch(touch);
const unlock = (): void => audio.unlock();
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);
window.addEventListener('resize', () => renderer.resize());
const TOUCH_POINTER = 'touch';
/** Any touch on the page counts as using touch, so Auto controls can bring back hidden on-screen buttons. */
window.addEventListener('pointerdown', (e: PointerEvent) => {
  if (e.pointerType === TOUCH_POINTER) hub.noteDevice(InputDevice.Touch);
});
const firstTouch = (e: PointerEvent): void => {
  if (e.pointerType !== TOUCH_POINTER) return;
  window.removeEventListener('pointerup', firstTouch);
  if (canGoFullscreen()) void enterFullscreen();
};
window.addEventListener('pointerup', firstTouch);

const app = new GameApp({ container, renderer, hub, audio, touch });
const shared = parseShareTarget(location.search);
if (location.search) history.replaceState(null, '', location.pathname);
app.start(shared);
const updates = new UpdateFlow(container, new ServiceWorkerUpdates());
updates.start();
let last = performance.now();
const frame = (now: number): void => {
  app.frame(Math.min(MAX_FRAME_SECONDS, (now - last) / MS_PER_SECOND));
  updates.frame(app.inMatch);
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
