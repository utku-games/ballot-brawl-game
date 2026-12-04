/**
 * Byte-level building blocks of the replay link: a growing writer, a bounds-checked reader and URL-safe base64.
 * Whole numbers are written as LEB128 varints (7 bits per byte), other numbers as 8-byte floats, text as UTF-8 with
 * its length, and a 32-bit FNV-1a checksum guards the whole payload.
 * Every read past the end, malformed varint or bad character throws ReplayError(Corrupt); the module is pure.
 */
import { base64ToBytes, bytesToBase64 } from '@utku/engine';
import { ReplayError, ReplayFailure } from '../../core/errors';

const VARINT_BITS = 7;
const VARINT_LOW = 0x7f;
const VARINT_MORE = 0x80;
/** Largest whole number a varint holds here (keeps the arithmetic exact). */
const MAX_VARINT = Number.MAX_SAFE_INTEGER;
/** A safe integer needs at most this many 7-bit groups. */
const MAX_VARINT_BYTES = 8;
const FLOAT_BYTES = 8;
const CHECKSUM_BYTES = 4;
const BYTE_BITS = 8;
const BYTE_MASK = 0xff;
const FALSE_BYTE = 0;
const TRUE_BYTE = 1;
/** FNV-1a 32-bit offset basis and prime. */
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
/** Standard base64 characters that URL-safe base64 replaces, and its padding. */
const URL_UNSAFE = /[+/]/g;
const URL_SAFE = /[-_]/g;
const URL_SAFE_TEXT = /^[A-Za-z0-9_-]*$/;
const PADDING = /=+$/;
const PAD_CHAR = '=';
const BASE64_BLOCK = 4;
const TO_URL_SAFE: Readonly<Record<string, string>> = { '+': '-', '/': '_' };
const FROM_URL_SAFE: Readonly<Record<string, string>> = { '-': '+', _: '/' };

function corrupt(why: string): never {
  throw new ReplayError(ReplayFailure.Corrupt, `Replay data is damaged: ${why}`);
}

/** The 32-bit FNV-1a hash of bytes. */
export function checksumOf(bytes: Uint8Array): number {
  let hash = FNV_OFFSET;
  for (const b of bytes) hash = Math.imul(hash ^ b, FNV_PRIME) >>> 0;
  return hash >>> 0;
}

export class ByteWriter {
  private readonly bytes: number[] = [];

  /** Writes a whole number 0..MAX_VARINT. */
  varint(value: number): void {
    if (!Number.isSafeInteger(value) || value < 0) corrupt(`cannot write ${value} as a varint`);
    let rest = value;
    while (rest > VARINT_LOW) {
      this.bytes.push((rest % VARINT_MORE) | VARINT_MORE);
      rest = Math.floor(rest / VARINT_MORE);
    }
    this.bytes.push(rest);
  }

  flag(value: boolean): void {
    this.bytes.push(value ? TRUE_BYTE : FALSE_BYTE);
  }

  float(value: number): void {
    const view = new DataView(new ArrayBuffer(FLOAT_BYTES));
    view.setFloat64(0, value);
    for (let i = 0; i < FLOAT_BYTES; i += 1) this.bytes.push(view.getUint8(i));
  }

  text(value: string): void {
    const utf8 = new TextEncoder().encode(value);
    this.varint(utf8.length);
    for (const b of utf8) this.bytes.push(b);
  }

  /** The written bytes followed by their checksum. */
  sealed(): Uint8Array {
    const body = Uint8Array.from(this.bytes);
    const sum = checksumOf(body);
    const out = new Uint8Array(body.length + CHECKSUM_BYTES);
    out.set(body);
    for (let i = 0; i < CHECKSUM_BYTES; i += 1) out[body.length + i] = (sum >>> (BYTE_BITS * i)) & BYTE_MASK;
    return out;
  }
}

/** Splits sealed bytes into the body after checking its checksum. */
export function unseal(bytes: Uint8Array): Uint8Array {
  if (bytes.length < CHECKSUM_BYTES) corrupt('too short');
  const body = bytes.subarray(0, bytes.length - CHECKSUM_BYTES);
  let stored = 0;
  for (let i = 0; i < CHECKSUM_BYTES; i += 1) stored |= bytes[body.length + i] << (BYTE_BITS * i);
  if (stored >>> 0 !== checksumOf(body)) corrupt('checksum mismatch');
  return body;
}

export class ByteReader {
  private at = 0;

  constructor(private readonly bytes: Uint8Array) {}

  /** True once every byte has been read. */
  get finished(): boolean {
    return this.at >= this.bytes.length;
  }

  byte(): number {
    if (this.at >= this.bytes.length) corrupt('cut short');
    const b = this.bytes[this.at];
    this.at += 1;
    return b;
  }

  flag(): boolean {
    const b = this.byte();
    if (b !== FALSE_BYTE && b !== TRUE_BYTE) corrupt('bad flag');
    return b === TRUE_BYTE;
  }

  varint(): number {
    let value = 0;
    let scale = 1;
    for (let i = 0; i < MAX_VARINT_BYTES; i += 1) {
      const b = this.byte();
      value += (b & VARINT_LOW) * scale;
      if (value > MAX_VARINT) corrupt('number too large');
      if ((b & VARINT_MORE) === 0) return value;
      scale *= 1 << VARINT_BITS;
    }
    return corrupt('number too long');
  }

  float(): number {
    const view = new DataView(new ArrayBuffer(FLOAT_BYTES));
    for (let i = 0; i < FLOAT_BYTES; i += 1) view.setUint8(i, this.byte());
    return view.getFloat64(0);
  }

  /** Reads text of at most maxLength bytes. */
  text(maxLength: number): string {
    const length = this.varint();
    if (length > maxLength) corrupt('text too long');
    const utf8 = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) utf8[i] = this.byte();
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(utf8);
    } catch {
      return corrupt('bad text');
    }
  }
}

/** URL-safe base64 without padding. */
export function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(URL_UNSAFE, (c) => TO_URL_SAFE[c]).replace(PADDING, '');
}

/** Bytes of URL-safe base64 text; ReplayError(Corrupt) for any other text. */
export function fromBase64Url(text: string): Uint8Array {
  if (!URL_SAFE_TEXT.test(text)) corrupt('characters outside URL-safe base64');
  const standard = text.replace(URL_SAFE, (c) => FROM_URL_SAFE[c]);
  const padded = standard.padEnd(Math.ceil(standard.length / BASE64_BLOCK) * BASE64_BLOCK, PAD_CHAR);
  try {
    return base64ToBytes(padded);
  } catch {
    return corrupt('not base64');
  }
}
