/**
 * Registers the offline service worker from the page, checks for a new version at start and whenever the page is
 * shown again, and reports when a new version is installed and waiting.
 * Applying the update posts the skip-waiting message to the waiting worker; the page reloads when the new worker takes
 * control, and only after this page asked for it, so another tab's update never reloads this one.
 * It is the thin browser adapter over registrationGuard; a failed registration only logs a warning, as the game runs without it.
 */
import { SERVICE_WORKER_FILE, SKIP_WAITING_MESSAGE } from './offlinePaths';
import { shouldRegister } from './registrationGuard';

const INSTALLED_STATE = 'installed';
const FAILURE_NOTE = 'Offline support is unavailable';
const VISIBLE_STATE: DocumentVisibilityState = 'visible';

/** True when navigator.serviceWorker exists (it is missing on insecure pages and in some private modes). */
function supported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export class ServiceWorkerUpdates {
  private waiting: ServiceWorker | null = null;
  private accepted = false;

  /** Registers the worker when the guard allows it; onReady runs whenever a new version waits for the player. */
  start(onReady: () => void): void {
    const env = { production: import.meta.env.PROD, secureContext: window.isSecureContext, supported: supported() };
    if (!shouldRegister(env)) return;
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}${SERVICE_WORKER_FILE}`, { scope: base })
      .then((registration) => this.watch(registration, onReady))
      .catch((e: unknown) => console.warn(FAILURE_NOTE, e));
  }

  /** Switches to the waiting version; the page reloads once it takes control. */
  apply(): void {
    if (!this.waiting) return;
    this.accepted = true;
    this.waiting.postMessage(SKIP_WAITING_MESSAGE);
  }

  private watch(registration: ServiceWorkerRegistration, onReady: () => void): void {
    const container = navigator.serviceWorker;
    container.addEventListener('controllerchange', () => {
      if (this.accepted) location.reload();
    });
    const found = (w: ServiceWorker): void => {
      this.waiting = w;
      onReady();
    };
    /** A worker still installing (the browser may have started the update before this page registered). */
    const track = (incoming: ServiceWorker | null): void => {
      incoming?.addEventListener('statechange', () => {
        if (incoming.state === INSTALLED_STATE && container.controller) found(incoming);
      });
    };
    if (registration.waiting && container.controller) found(registration.waiting);
    track(registration.installing);
    registration.addEventListener('updatefound', () => track(registration.installing));
    this.checkForUpdate(registration);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === VISIBLE_STATE) this.checkForUpdate(registration);
    });
  }

  /** Asks the server for a newer worker now (at start and whenever the page is shown again, as a home-screen app
   *  can stay open for days); a failed check, such as offline, is ignored. */
  private checkForUpdate(registration: ServiceWorkerRegistration): void {
    registration.update().catch(() => undefined);
  }
}
