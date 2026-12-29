/**
 * Browser entry point of Ballot Brawl: creates the renderer, input hub, audio and touch controls, then starts the game app.
 * Audio is unlocked on the first tap or key press, as browsers require; the first touch also asks for full screen where
 * the browser allows it, and the canvas follows window resizes.
 * It is the only module that touches the page at startup, including reading and clearing a shared link's query, and it
 * starts the offline service worker's update flow (web site production builds only), told each frame whether a match runs.
 * It also starts the build target's portal session (no SDK on the web site), reports loading and tells it each frame
 * whether a match is in play. The Bungee title font is bundled from @fontsource/bungee (SIL Open Font Licence).
 */
import '@fontsource/bungee/400.css';
import { InputDevice } from './input/controlScheme';
import { AudioMixer, browserAudioContext } from './audio/audioMixer';
import { GameAudio } from './audio/gameAudio';
import { PlatformError } from './core/errors';
import { GameApp } from './game/gameApp';
import { UpdateFlow } from './game/updateFlow';
import { InputHub } from './input/inputHub';
import { ServiceWorkerUpdates } from './offline/swRegistration';
import { adapterForTarget } from './portal/adapterForTarget';
import { SERVICE_WORKER_BUILD, TARGET } from './portal/currentTarget';
import { PortalSession } from './portal/portalSession';
import { parseShareTarget } from './share/shareLink';
import { canGoFullscreen, enterFullscreen } from './ui/fullscreen';
import { preventPageScroll } from './ui/pageScroll';
import { TouchControls } from './ui/touchControls';
import { applyRenderLook } from './view/renderLook';
import { loadFighterKit } from './view/fighterKit';
import { loadSpectatorKit } from './view/spectatorKit';
import { createSessionRenderer } from './view/sessionBackend';
import { pickSessionLook } from './view/lookSession';

const APP_ELEMENT_ID = 'app';
const MS_PER_SECOND = 1000;
const MAX_FRAME_SECONDS = 0.1;

const container = document.getElementById(APP_ELEMENT_ID);
if (!container) throw new PlatformError(`Missing #${APP_ELEMENT_ID} element`);
/** WebGPU where the browser has it, WebGL2 otherwise or with ?renderer=webgl (docs/webgpu-port.md). */
const renderer = await createSessionRenderer(container);
applyRenderLook(renderer, pickSessionLook());
/** Fighters are built at match start; the sculpted kit loads meanwhile and they fall back to primitives without it. */
void loadFighterKit();
void loadSpectatorKit();
const hub = new InputHub(window);
const audio = new GameAudio(new AudioMixer(browserAudioContext));
const portal = new PortalSession(adapterForTarget(), TARGET.rewardedAds, (muted) => audio.setPortalMute(muted));
await portal.start();
if (TARGET.preventPageScroll) preventPageScroll(window);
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

const app = new GameApp({ container, renderer, hub, audio, touch, portal });
const shared = TARGET.shareLinks ? parseShareTarget(location.search) : null;
if (TARGET.shareLinks && location.search) history.replaceState(null, '', location.pathname);
app.start(shared);
const updates = SERVICE_WORKER_BUILD ? new UpdateFlow(container, new ServiceWorkerUpdates()) : null;
updates?.start();
let last = performance.now();
const frame = (now: number): void => {
  app.frame(Math.min(MAX_FRAME_SECONDS, (now - last) / MS_PER_SECOND));
  updates?.frame(app.inMatch);
  portal.frame(app.inPlay);
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame((now) => {
  portal.loaded();
  frame(now);
});
