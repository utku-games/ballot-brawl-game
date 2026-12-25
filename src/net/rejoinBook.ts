/**
 * The host's rejoin tickets: every guest seat in a match gets a secret token, and a guest whose link dropped mid-match
 * can claim its seat back once with that token while the same match is still running.
 * A ticket is claimable only after its seat dropped, a successful claim issues a fresh token, and ending the match
 * forgets every ticket, so an old token never reopens a later fight.
 * Pure bookkeeping: tokens come from the caller's Rng, so the rules are tested without a network.
 */
import type { Rng } from '@utku/engine';

/** Characters of a rejoin token. */
export const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** Characters in a rejoin token; about 71 bits, far past guessing within one match. */
export const TOKEN_LENGTH = 12;
/** A well-formed token: exactly TOKEN_LENGTH characters from TOKEN_ALPHABET. */
export const TOKEN_PATTERN = new RegExp(`^[A-Za-z0-9]{${TOKEN_LENGTH}}$`);

/** A fresh token drawn from rng. */
export function makeToken(rng: Rng): string {
  let out = '';
  for (let i = 0; i < TOKEN_LENGTH; i += 1) out += TOKEN_ALPHABET[Math.floor(rng() * TOKEN_ALPHABET.length)];
  return out;
}

interface Ticket {
  token: string;
  dropped: boolean;
}

export class RejoinBook {
  private readonly tickets = new Map<number, Ticket>();

  constructor(private readonly rng: Rng) {}

  /** Issues seat's ticket for the running match and returns its token. */
  issue(seat: number): string {
    const token = makeToken(this.rng);
    this.tickets.set(seat, { token, dropped: false });
    return token;
  }

  /** Records that seat's link dropped, so its ticket can now be claimed. */
  dropped(seat: number): void {
    const ticket = this.tickets.get(seat);
    if (ticket) ticket.dropped = true;
  }

  /** True when seat dropped and token is its ticket; the ticket is then spent (issue a new one for the new link). */
  claim(seat: number, token: string): boolean {
    const ticket = this.tickets.get(seat);
    if (!ticket || !ticket.dropped || ticket.token !== token) return false;
    this.tickets.delete(seat);
    return true;
  }

  /** True while some seat could still come back. */
  anyDropped(): boolean {
    return [...this.tickets.values()].some((t) => t.dropped);
  }

  /** The match ended or was abandoned: every ticket is void. */
  clear(): void {
    this.tickets.clear();
  }
}
