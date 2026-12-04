/**
 * Reads whether the browser reports a network connection, for the online screens' "needs a connection" message.
 * navigator.onLine is false only when the device surely has no network; true can still mean a dead network, which
 * the link failures and connect deadlines then catch.
 * Outside a browser (tests, scripts) there is no such flag, and the device counts as online.
 */

/** True unless the browser says the device is offline. */
export function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}
