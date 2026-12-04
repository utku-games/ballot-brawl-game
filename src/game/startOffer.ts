/**
 * The host's pending start offer: the match it proposed and which guests have yet to answer.
 * A guest accepts from the lobby screen (and begins at once) or declines while choosing a fighter; the host begins once
 * every guest accepted, and on a decline or a guest dropping out it withdraws the offer from those who already began.
 * Pure bookkeeping over seat numbers, so the handshake rules are tested without a network.
 */

/** What the host does after an answer. */
export enum OfferOutcome {
  /** Some guests have not answered yet. */
  Wait = 'wait',
  /** Everyone accepted: begin the offered match. */
  Begin = 'begin',
  /** Someone declined or dropped: withdraw the offer from the guests who accepted. */
  Withdraw = 'withdraw',
}

export class StartOffer<T> {
  private readonly waiting: Set<number>;
  private readonly accepted: number[] = [];

  /** info is the offered match; seats are the guests who must answer. */
  constructor(readonly info: T, seats: Iterable<number>) {
    this.waiting = new Set(seats);
  }

  /** Records seat's answer; answers from seats that were not asked, or answered already, change nothing. */
  answer(seat: number, accepted: boolean): OfferOutcome {
    if (!this.waiting.delete(seat)) return OfferOutcome.Wait;
    if (!accepted) return OfferOutcome.Withdraw;
    this.accepted.push(seat);
    return this.waiting.size === 0 ? OfferOutcome.Begin : OfferOutcome.Wait;
  }

  /** A guest left the room: an offer still waiting on it is withdrawn. */
  dropped(seat: number): OfferOutcome {
    return this.answer(seat, false);
  }

  /** Guests that accepted, and so already began the offered match. */
  acceptedSeats(): number[] {
    return [...this.accepted];
  }
}
