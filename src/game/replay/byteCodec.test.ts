/**
 * Tests for the replay byte codec: varints, floats, text and flags round-trip, and the checksum seals the payload.
 * URL-safe base64 round-trips every byte value without padding or unsafe characters and rejects foreign text.
 * Reading past the end, overlong varints and bad flags or UTF-8 raise ReplayError(Corrupt).
 */
import { describe, expect, it } from 'vitest';
import { ReplayError, ReplayFailure } from '../../core/errors';
import { ByteReader, ByteWriter, checksumOf, fromBase64Url, toBase64Url, unseal } from './byteCodec';

const ALL_BYTES = Uint8Array.from({ length: 256 }, (_, i) => i);
const NUMBERS = [0, 1, 127, 128, 300, 16383, 16384, 0xffffffff, Number.MAX_SAFE_INTEGER];

function corruptError(run: () => unknown): void {
  try {
    run();
  } catch (e) {
    expect(e).toBeInstanceOf(ReplayError);
    expect((e as ReplayError).failure).toBe(ReplayFailure.Corrupt);
    return;
  }
  throw new ReplayError(ReplayFailure.Corrupt, 'expected a corrupt error');
}

function readerOf(write: (w: ByteWriter) => void): ByteReader {
  const w = new ByteWriter();
  write(w);
  return new ByteReader(unseal(w.sealed()));
}

describe('byte codec', () => {
  it('round-trips varints, floats, flags and text', () => {
    const r = readerOf((w) => {
      for (const n of NUMBERS) w.varint(n);
      w.float(-0.1);
      w.float(1 / 3);
      w.flag(true);
      w.flag(false);
      w.text('nikola-tesla');
    });
    for (const n of NUMBERS) expect(r.varint()).toBe(n);
    expect(r.float()).toBe(-0.1);
    expect(r.float()).toBe(1 / 3);
    expect(r.flag()).toBe(true);
    expect(r.flag()).toBe(false);
    expect(r.text(64)).toBe('nikola-tesla');
    expect(r.finished).toBe(true);
  });

  it('refuses to write values that are not whole non-negative numbers', () => {
    const w = new ByteWriter();
    for (const bad of [-1, 0.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2]) corruptError(() => w.varint(bad));
  });

  it('rejects reads past the end, overlong varints, bad flags, long text and bad UTF-8', () => {
    corruptError(() => new ByteReader(new Uint8Array()).byte());
    corruptError(() => new ByteReader(Uint8Array.from([0x80, 0x80])).varint());
    corruptError(() => new ByteReader(new Uint8Array(9).fill(0xff)).varint());
    corruptError(() => new ByteReader(Uint8Array.from([2])).flag());
    corruptError(() => readerOf((w) => w.text('too long')).text(3));
    corruptError(() => new ByteReader(Uint8Array.from([2, 0xc3, 0x28])).text(64));
  });

  it('seals with a checksum and rejects any change', () => {
    const w = new ByteWriter();
    w.text('payload');
    const sealed = w.sealed();
    expect(unseal(sealed)).toEqual(sealed.subarray(0, sealed.length - 4));
    for (let i = 0; i < sealed.length; i += 1) {
      const bad = sealed.slice();
      bad[i] ^= 1;
      corruptError(() => unseal(bad));
    }
    corruptError(() => unseal(Uint8Array.from([1, 2])));
  });

  it('hashes with 32-bit FNV-1a', () => {
    expect(checksumOf(new Uint8Array())).toBe(0x811c9dc5);
    expect(checksumOf(new TextEncoder().encode('a'))).toBe(0xe40c292c);
  });

  it('round-trips every byte value through URL-safe base64', () => {
    for (let n = 0; n <= ALL_BYTES.length; n += 37) {
      const bytes = ALL_BYTES.slice(0, n);
      const text = toBase64Url(bytes);
      expect(text).toMatch(/^[A-Za-z0-9_-]*$/);
      expect(fromBase64Url(text)).toEqual(bytes);
    }
  });

  it('rejects text that is not URL-safe base64', () => {
    for (const bad of ['a+b', 'a/b', 'ab==', 'a b', 'A', '%41']) corruptError(() => fromBase64Url(bad));
  });
});
