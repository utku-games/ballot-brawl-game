/**
 * Decides whether the page registers the offline service worker.
 * It registers only in production builds (never under `npm run dev`, where a cache would hide code changes), only on
 * secure contexts (HTTPS or localhost, which browsers require) and only where the browser supports service workers.
 * The module is pure: the registration adapter passes in what it reads from the build and the browser.
 */

/** What the guard looks at. */
export interface RegistrationEnvironment {
  /** Vite's import.meta.env.PROD. */
  readonly production: boolean;
  /** window.isSecureContext. */
  readonly secureContext: boolean;
  /** True when navigator.serviceWorker exists. */
  readonly supported: boolean;
}

/** True when the service worker should be registered. */
export function shouldRegister(env: Readonly<RegistrationEnvironment>): boolean {
  return env.production && env.secureContext && env.supported;
}
