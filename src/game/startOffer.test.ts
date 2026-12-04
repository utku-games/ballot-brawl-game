/**
 * Tests for the host's start offer: the match begins only once every guest accepted.
 * A decline or a guest dropping out withdraws the offer, naming the guests that already began so they can be told.
 * Answers from seats that were not asked, or repeated answers, change nothing.
 */
import { describe, expect, it } from 'vitest';
import { OfferOutcome, StartOffer } from './startOffer';

const INFO = 'match';

describe('start offer', () => {
  it('begins when every guest accepted', () => {
    const offer = new StartOffer(INFO, [1, 2, 3]);
    expect(offer.answer(2, true)).toBe(OfferOutcome.Wait);
    expect(offer.answer(1, true)).toBe(OfferOutcome.Wait);
    expect(offer.answer(3, true)).toBe(OfferOutcome.Begin);
    expect(offer.info).toBe(INFO);
  });

  it('withdraws on a decline and names who already began', () => {
    const offer = new StartOffer(INFO, [1, 2, 3]);
    offer.answer(1, true);
    offer.answer(3, true);
    expect(offer.answer(2, false)).toBe(OfferOutcome.Withdraw);
    expect(offer.acceptedSeats()).toEqual([1, 3]);
  });

  it('withdraws when a guest that has not answered drops out', () => {
    const offer = new StartOffer(INFO, [1, 2]);
    offer.answer(1, true);
    expect(offer.dropped(2)).toBe(OfferOutcome.Withdraw);
  });

  it('keeps waiting when a guest that already accepted drops out', () => {
    const offer = new StartOffer(INFO, [1, 2]);
    offer.answer(1, true);
    expect(offer.dropped(1)).toBe(OfferOutcome.Wait);
    expect(offer.answer(2, true)).toBe(OfferOutcome.Begin);
  });

  it('ignores stray and repeated answers', () => {
    const offer = new StartOffer(INFO, [1]);
    expect(offer.answer(5, false)).toBe(OfferOutcome.Wait);
    expect(offer.answer(1, true)).toBe(OfferOutcome.Begin);
    expect(offer.answer(1, false)).toBe(OfferOutcome.Wait);
  });
});
