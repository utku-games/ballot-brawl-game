/**
 * Checks a portal build's files against that portal's documented upload limits and formats the size report.
 * The limits come from each portal's technical requirements (sources in docs/portals.md): file count, total size,
 * largest file, path length and, for CrazyGames, the initial download before the first gameplay event.
 * The module is pure: the build script lists the files and their sizes, and prints or rejects what this returns.
 */
import { PortalTarget } from '../../src/portal/portalTargets.ts';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;
const DECIMALS = 1;
/** Width of the size column in the list of largest files. */
const SIZE_COLUMN = 9;
/** How many of the largest files the report lists. */
export const LARGEST_LISTED = 5;

/** One file of a build: its path relative to the build root and its size in bytes. */
export interface BuildFile {
  readonly path: string;
  readonly bytes: number;
}

/** A portal's limits; null where the portal documents none. */
export interface PortalLimits {
  readonly maxFiles: number | null;
  readonly maxTotalBytes: number | null;
  readonly maxFileBytes: number | null;
  readonly maxPathLength: number | null;
  /** Initial download allowed before gameplay (the whole build here, as the game loads everything up front). */
  readonly maxInitialBytes: number | null;
}

const NO_LIMITS: PortalLimits = { maxFiles: null, maxTotalBytes: null, maxFileBytes: null, maxPathLength: null, maxInitialBytes: null };

/** https://itch.io/docs/creators/html5: 1,000 files, 500 MB extracted, 200 MB per file, 240-character paths. */
const ITCH_MAX_FILES = 1000;
const ITCH_MAX_TOTAL_MB = 500;
const ITCH_MAX_FILE_MB = 200;
const ITCH_MAX_PATH = 240;
/** https://docs.crazygames.com/requirements/technical/: 1,500 files, 250 MB total, 50 MB initial download (20 MB for the mobile home page). */
const CRAZYGAMES_MAX_FILES = 1500;
const CRAZYGAMES_MAX_TOTAL_MB = 250;
const CRAZYGAMES_MAX_INITIAL_MB = 50;
/** CrazyGames' initial download limit for the mobile home page, reported as a warning. */
export const CRAZYGAMES_MOBILE_INITIAL_BYTES = 20 * BYTES_PER_MB;

/** Every target's limits; Poki and the web site document no hard numbers (Poki asks for a small, fast-loading build). */
export const PORTAL_LIMITS: Readonly<Record<PortalTarget, PortalLimits>> = {
  [PortalTarget.Web]: NO_LIMITS,
  [PortalTarget.Itch]: {
    maxFiles: ITCH_MAX_FILES, maxTotalBytes: ITCH_MAX_TOTAL_MB * BYTES_PER_MB, maxFileBytes: ITCH_MAX_FILE_MB * BYTES_PER_MB,
    maxPathLength: ITCH_MAX_PATH, maxInitialBytes: null,
  },
  [PortalTarget.CrazyGames]: {
    maxFiles: CRAZYGAMES_MAX_FILES, maxTotalBytes: CRAZYGAMES_MAX_TOTAL_MB * BYTES_PER_MB, maxFileBytes: null,
    maxPathLength: null, maxInitialBytes: CRAZYGAMES_MAX_INITIAL_MB * BYTES_PER_MB,
  },
  [PortalTarget.Poki]: NO_LIMITS,
  [PortalTarget.Desktop]: NO_LIMITS,
};

/** A build's totals and the limits it breaks. */
export interface SizeCheck {
  readonly fileCount: number;
  readonly totalBytes: number;
  readonly largest: readonly BuildFile[];
  /** One sentence per broken limit; empty when the build fits. */
  readonly violations: readonly string[];
}

/** Bytes as megabytes with one decimal, for the report. */
export function formatMb(bytes: number): string {
  return `${(bytes / BYTES_PER_MB).toFixed(DECIMALS)} MB`;
}

function violations(files: readonly BuildFile[], total: number, limits: Readonly<PortalLimits>): string[] {
  const found: string[] = [];
  if (limits.maxFiles !== null && files.length > limits.maxFiles) found.push(`${files.length} files, over the limit of ${limits.maxFiles}`);
  if (limits.maxTotalBytes !== null && total > limits.maxTotalBytes) found.push(`${formatMb(total)} in total, over ${formatMb(limits.maxTotalBytes)}`);
  if (limits.maxInitialBytes !== null && total > limits.maxInitialBytes) found.push(`${formatMb(total)} initial download, over ${formatMb(limits.maxInitialBytes)}`);
  for (const f of files) {
    if (limits.maxFileBytes !== null && f.bytes > limits.maxFileBytes) found.push(`${f.path} is ${formatMb(f.bytes)}, over ${formatMb(limits.maxFileBytes)}`);
    if (limits.maxPathLength !== null && f.path.length > limits.maxPathLength) found.push(`${f.path} has a path over ${limits.maxPathLength} characters`);
  }
  return found;
}

/** Checks files against limits. */
export function checkSizes(files: readonly BuildFile[], limits: Readonly<PortalLimits>): SizeCheck {
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  const largest = [...files].sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path)).slice(0, LARGEST_LISTED);
  return { fileCount: files.length, totalBytes, largest, violations: violations(files, totalBytes, limits) };
}

/** The printed report: totals, the zip size, the largest files and any broken limits. */
export function formatReport(target: PortalTarget, check: Readonly<SizeCheck>, zipBytes: number): string[] {
  const lines = [
    `${target}: ${check.fileCount} files, ${formatMb(check.totalBytes)} unpacked, ${formatMb(zipBytes)} zipped`,
    ...check.largest.map((f) => `  ${formatMb(f.bytes).padStart(SIZE_COLUMN)}  ${f.path}`),
  ];
  if (target === PortalTarget.CrazyGames && check.totalBytes > CRAZYGAMES_MOBILE_INITIAL_BYTES) {
    lines.push(`  note: over ${formatMb(CRAZYGAMES_MOBILE_INITIAL_BYTES)}, so not eligible for the CrazyGames mobile home page`);
  }
  return [...lines, ...check.violations.map((v) => `  LIMIT: ${v}`)];
}
