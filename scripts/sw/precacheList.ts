/**
 * Builds the service worker's precache list from the files of a production build: the hashed bundle output,
 * index.html and every public file (manifest, icons and face images).
 * Each entry carries a content revision, and the list's version is the FNV-1a hash of all entries, so any change to
 * any cached file gives a new version and a new cache, while an identical build keeps the old one.
 * The module is pure (no file access): the build plugin reads the files and computes the revisions.
 */
import { SERVICE_WORKER_FILE, type PrecacheManifest } from '../../src/offline/offlinePaths.ts';

/** One file to precache: its path relative to the build root and a digest of its contents. */
export interface PrecacheEntry {
  readonly url: string;
  readonly revision: string;
}

const SOURCE_MAP_SUFFIX = '.map';
const HIDDEN_PREFIX = '.';
const PATH_SEPARATOR = '/';
const WINDOWS_SEPARATOR = /\\/g;
const LEADING_SLASHES = /^(\.\/|\/)+/;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HEX_RADIX = 16;
const VERSION_DIGITS = 8;
const FIELD_SEPARATOR = ' ';
const ENTRY_SEPARATOR = '\n';

/** A build path with forward slashes and no leading "./" or "/". */
export function normalizePath(path: string): string {
  return path.replace(WINDOWS_SEPARATOR, PATH_SEPARATOR).replace(LEADING_SLASHES, '');
}

/** False for source maps, the service worker itself and anything in a hidden folder (such as .vite). */
export function isPrecacheable(path: string): boolean {
  const clean = normalizePath(path);
  if (clean.length === 0 || clean === SERVICE_WORKER_FILE || clean.endsWith(SOURCE_MAP_SUFFIX)) return false;
  return !clean.split(PATH_SEPARATOR).some((segment) => segment.startsWith(HIDDEN_PREFIX));
}

/** The sorted, de-duplicated paths to precache from the bundle's files and the public folder's files. */
export function buildPrecacheList(bundleFiles: readonly string[], publicFiles: readonly string[]): string[] {
  const all = [...bundleFiles, ...publicFiles].map(normalizePath).filter(isPrecacheable);
  return [...new Set(all)].sort();
}

/** The 32-bit FNV-1a hash of text. */
function fnv1a(text: string): number {
  let hash = FNV_OFFSET;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/** The build-specific version: a hash of every entry's path and revision, independent of their order. */
export function precacheVersion(entries: readonly PrecacheEntry[]): string {
  const lines = entries.map((e) => `${normalizePath(e.url)}${FIELD_SEPARATOR}${e.revision}`).sort();
  return fnv1a(lines.join(ENTRY_SEPARATOR)).toString(HEX_RADIX).padStart(VERSION_DIGITS, '0');
}

/** The manifest for the worker: the precacheable entries' paths and the version over exactly those entries. */
export function buildManifest(entries: readonly PrecacheEntry[]): PrecacheManifest {
  const kept = entries.filter((e) => isPrecacheable(e.url));
  return { version: precacheVersion(kept), urls: buildPrecacheList(kept.map((e) => e.url), []) };
}
