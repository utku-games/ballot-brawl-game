/**
 * Tests for the quick-match search over public PeerJS ids.
 * An empty slot is hosted, a full or unreachable one moves the search on, a slot taken in a race is joined, and the
 * search gives up after the last slot or on a network failure.
 * Slot ids carry the protocol version so different game versions never meet.
 */
import { describe, expect, it } from 'vitest';
import { LinkFailure } from './linkFailure';
import { PROTOCOL_VERSION } from './protocol';
import { FIRST_QUICK_STEP, nextQuickStep, QUICK_SLOTS, QuickAction, quickPeerId } from './quickMatch';

describe('quick match', () => {
  it('names a slot per version', () => {
    expect(quickPeerId(2)).toContain(`v${PROTOCOL_VERSION}-2`);
    expect(quickPeerId(2, PROTOCOL_VERSION + 1)).not.toBe(quickPeerId(2));
  });

  it('hosts an empty slot', () => {
    expect(nextQuickStep(FIRST_QUICK_STEP, LinkFailure.RoomNotFound)).toEqual({ action: QuickAction.Host, slot: 0 });
  });

  it('moves on from a full or unreachable slot', () => {
    expect(nextQuickStep(FIRST_QUICK_STEP, 'full')).toEqual({ action: QuickAction.Join, slot: 1 });
    expect(nextQuickStep({ action: QuickAction.Join, slot: 1 }, LinkFailure.Unreachable)).toEqual({ action: QuickAction.Join, slot: 2 });
  });

  it('joins a slot someone claimed first', () => {
    expect(nextQuickStep({ action: QuickAction.Host, slot: 3 }, LinkFailure.CodeTaken)).toEqual({ action: QuickAction.Join, slot: 3 });
  });

  it('gives up after the last slot or on other failures', () => {
    expect(nextQuickStep({ action: QuickAction.Join, slot: QUICK_SLOTS - 1 }, 'full').action).toBe(QuickAction.GiveUp);
    expect(nextQuickStep(FIRST_QUICK_STEP, LinkFailure.Network).action).toBe(QuickAction.GiveUp);
    expect(nextQuickStep({ action: QuickAction.Host, slot: 0 }, LinkFailure.Network).action).toBe(QuickAction.GiveUp);
  });
});
