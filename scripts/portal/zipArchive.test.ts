/**
 * Tests for the in-memory zip writer by reading its archives back with a minimal central-directory reader.
 * Every entry must come back with its path and exact contents (deflated or stored), the archive must be the same
 * bytes for the same input, and impossible input (bad paths) must raise ZipArchiveError.
 * The system unzip tool also accepts the build's zips, checked by hand in the build report.
 */
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { zipArchive, ZipArchiveError, type ZipEntry } from './zipArchive.ts';

const END_RECORD_SIZE = 22;
const CENTRAL_SIGNATURE = 0x02014b50;
const METHOD_DEFLATE = 8;

/** Reads every entry's path and contents from a zip through its central directory. */
function readZip(zip: Uint8Array): ZipEntry[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - END_RECORD_SIZE;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    expect(view.getUint32(at, true)).toBe(CENTRAL_SIGNATURE);
    const method = view.getUint16(at + 10, true);
    const packed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const path = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength));
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const body = zip.subarray(dataStart, dataStart + packed);
    entries.push({ path, data: method === METHOD_DEFLATE ? new Uint8Array(inflateRawSync(body)) : body });
    at += 46 + nameLength;
  }
  return entries;
}

const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const ENTRIES: ZipEntry[] = [
  { path: 'index.html', data: text('<html>'.repeat(200)) },
  { path: 'assets/a.js', data: text('x') },
  { path: 'faces/über.webp', data: new Uint8Array([1, 2, 3, 250, 251]) },
  { path: 'empty.txt', data: new Uint8Array(0) },
];

describe('zipArchive', () => {
  it('round-trips every entry, compressed or stored', () => {
    const back = readZip(zipArchive(ENTRIES));
    expect(back.map((e) => e.path)).toEqual(ENTRIES.map((e) => e.path));
    back.forEach((e, i) => expect([...e.data]).toEqual([...ENTRIES[i].data]));
  });

  it('writes the same bytes for the same files', () => {
    expect(zipArchive(ENTRIES)).toEqual(zipArchive(ENTRIES));
  });

  it('rejects absolute, empty and backslash paths', () => {
    for (const path of ['/index.html', '', 'assets\\a.js']) expect(() => zipArchive([{ path, data: text('x') }])).toThrow(ZipArchiveError);
  });
});
