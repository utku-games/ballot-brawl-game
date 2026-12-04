/**
 * Tests for the service worker registration guard.
 * The worker registers only in a production build on a secure context in a browser that supports service workers,
 * so `npm run dev` (not production) never gets one.
 * The guard is pure, so the tests pass plain environment flags.
 */
import { describe, expect, it } from 'vitest';
import { shouldRegister } from './registrationGuard';

describe('shouldRegister', () => {
  it('registers in production on a secure context with support', () => {
    expect(shouldRegister({ production: true, secureContext: true, supported: true })).toBe(true);
  });

  it('never registers in dev, on insecure pages or without support', () => {
    expect(shouldRegister({ production: false, secureContext: true, supported: true })).toBe(false);
    expect(shouldRegister({ production: true, secureContext: false, supported: true })).toBe(false);
    expect(shouldRegister({ production: true, secureContext: true, supported: false })).toBe(false);
  });
});
