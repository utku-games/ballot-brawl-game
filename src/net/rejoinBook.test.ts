/**
 * Tests for the host's rejoin tickets.
 * A seat can be claimed back only after it dropped, only with its own token and only once; a claim needs a new ticket.
 * Clearing at the end of a match voids every ticket, and tokens have the documented length and alphabet.
 */
import { describe, expect, it } from 'vitest';
import { makeToken, RejoinBook, TOKEN_LENGTH, TOKEN_PATTERN } from './rejoinBook';

function counter(): () => number {
  let i = 0;
  return () => ((i += 7) % 61) / 61;
}

describe('rejoin tickets', () => {
  it('makes well-formed tokens', () => {
    const token = makeToken(counter());
    expect(token).toHaveLength(TOKEN_LENGTH);
    expect(TOKEN_PATTERN.test(token)).toBe(true);
  });

  it('lets a dropped seat back in once with its token', () => {
    const book = new RejoinBook(counter());
    const token = book.issue(2);
    expect(book.claim(2, token)).toBe(false);
    book.dropped(2);
    expect(book.anyDropped()).toBe(true);
    expect(book.claim(2, 'wrongwrong12')).toBe(false);
    expect(book.claim(1, token)).toBe(false);
    expect(book.claim(2, token)).toBe(true);
    expect(book.claim(2, token)).toBe(false);
    expect(book.anyDropped()).toBe(false);
  });

  it('voids every ticket when the match ends', () => {
    const book = new RejoinBook(counter());
    const token = book.issue(3);
    book.dropped(3);
    book.clear();
    expect(book.claim(3, token)).toBe(false);
  });

  it('ignores a drop for a seat without a ticket', () => {
    const book = new RejoinBook(counter());
    book.dropped(4);
    expect(book.anyDropped()).toBe(false);
  });
});
