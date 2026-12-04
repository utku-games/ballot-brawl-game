/**
 * Writes a standard ZIP archive (PKWARE APPNOTE: local headers, deflated data, central directory, end record) in memory.
 * Portals take HTML5 games as a zip with index.html at its root, and this avoids a dependency or a platform zip tool.
 * Entries get a fixed timestamp, so the same files always give the same bytes; the module does no file access.
 */
import { crc32, deflateRawSync } from 'node:zlib';

/** One file in the archive: its path inside the zip (forward slashes) and its contents. */
export interface ZipEntry {
  readonly path: string;
  readonly data: Uint8Array;
}

const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const END_RECORD_SIGNATURE = 0x06054b50;
const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_RECORD_SIZE = 22;
/** Version 2.0: deflate; the made-by byte 0 means MS-DOS attributes. */
const ZIP_VERSION = 20;
/** General purpose flag bit 11: file names are UTF-8 (itch.io asks for UTF-8 names). */
const UTF8_FLAG = 0x0800;
const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;
/** 1980-01-01 00:00:00 in MS-DOS date and time fields, the earliest a zip can say; fixed for reproducible archives. */
const DOS_DATE = (0 << 9) | (1 << 5) | 1;
const DOS_TIME = 0;
/** The classic format's 16-bit and 32-bit limits (no ZIP64). */
const MAX_ENTRIES = 0xffff;
const MAX_SIZE = 0xffffffff;

/** The archive cannot be written (too many or too large files for a classic zip, or a bad path). */
export class ZipArchiveError extends Error {}

interface Packed {
  readonly name: Uint8Array;
  readonly crc: number;
  readonly method: number;
  readonly body: Uint8Array;
  readonly size: number;
  readonly offset: number;
}

/** Deflates data unless that does not make it smaller (already compressed images), in which case it is stored. */
function pack(entry: Readonly<ZipEntry>, offset: number): Packed {
  if (entry.path === '' || entry.path.startsWith('/') || entry.path.includes('\\')) throw new ZipArchiveError(`Bad zip path "${entry.path}"`);
  if (entry.data.length > MAX_SIZE) throw new ZipArchiveError(`${entry.path} is too large for a zip`);
  const deflated = deflateRawSync(entry.data);
  const stored = deflated.length >= entry.data.length;
  return {
    name: new TextEncoder().encode(entry.path), crc: crc32(entry.data), method: stored ? METHOD_STORE : METHOD_DEFLATE,
    body: stored ? entry.data : deflated, size: entry.data.length, offset,
  };
}

/** The fields local and central headers share, from the version needed to the name length. */
function commonFields(view: DataView, at: number, p: Packed): void {
  view.setUint16(at, ZIP_VERSION, true);
  view.setUint16(at + 2, UTF8_FLAG, true);
  view.setUint16(at + 4, p.method, true);
  view.setUint16(at + 6, DOS_TIME, true);
  view.setUint16(at + 8, DOS_DATE, true);
  view.setUint32(at + 10, p.crc, true);
  view.setUint32(at + 14, p.body.length, true);
  view.setUint32(at + 18, p.size, true);
  view.setUint16(at + 22, p.name.length, true);
}

function localHeader(p: Packed): Uint8Array {
  const out = new Uint8Array(LOCAL_HEADER_SIZE + p.name.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, LOCAL_HEADER_SIGNATURE, true);
  commonFields(view, 4, p);
  out.set(p.name, LOCAL_HEADER_SIZE);
  return out;
}

function centralHeader(p: Packed): Uint8Array {
  const out = new Uint8Array(CENTRAL_HEADER_SIZE + p.name.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, CENTRAL_HEADER_SIGNATURE, true);
  view.setUint16(4, ZIP_VERSION, true);
  commonFields(view, 6, p);
  view.setUint32(42, p.offset, true);
  out.set(p.name, CENTRAL_HEADER_SIZE);
  return out;
}

function endRecord(count: number, directorySize: number, directoryOffset: number): Uint8Array {
  const out = new Uint8Array(END_RECORD_SIZE);
  const view = new DataView(out.buffer);
  view.setUint32(0, END_RECORD_SIGNATURE, true);
  view.setUint16(8, count, true);
  view.setUint16(10, count, true);
  view.setUint32(12, directorySize, true);
  view.setUint32(16, directoryOffset, true);
  return out;
}

/** The zip archive holding entries, in the given order. */
export function zipArchive(entries: readonly ZipEntry[]): Uint8Array {
  if (entries.length > MAX_ENTRIES) throw new ZipArchiveError(`${entries.length} files are too many for a zip`);
  const parts: Uint8Array[] = [];
  const packed: Packed[] = [];
  let offset = 0;
  for (const entry of entries) {
    const p = pack(entry, offset);
    const header = localHeader(p);
    parts.push(header, p.body);
    packed.push(p);
    offset += header.length + p.body.length;
  }
  const directory = packed.map(centralHeader);
  const directorySize = directory.reduce((sum, h) => sum + h.length, 0);
  if (offset + directorySize > MAX_SIZE) throw new ZipArchiveError('The archive is too large for a zip');
  return concat([...parts, ...directory, endRecord(packed.length, directorySize, offset)]);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
