/**
 * Compares the engine tag pinned in package.json with the release tags of the engine repository and reports the gap.
 * It parses the `github:owner/repo#vX.Y.Z` dependency spec and the output of `git ls-remote --tags`, sorts the vX.Y.Z
 * release tags by semantic version and lists every release newer than the pin.
 * The module is pure: the checkEngine.ts adapter reads package.json, runs git and prints what this returns.
 */

/** The engine package's name in package.json. */
export const ENGINE_PACKAGE = '@utku/engine';
/** Prefix of a GitHub shorthand dependency spec. */
const GITHUB_SPEC_PREFIX = 'github:';
const GITHUB_URL_PREFIX = 'https://github.com/';
const GIT_URL_SUFFIX = '.git';
const REF_SEPARATOR = '#';
const TAG_REF_PREFIX = 'refs/tags/';
/** git ls-remote lists an annotated tag twice; the peeled line (the commit) ends in this suffix. */
const PEELED_SUFFIX = '^{}';
/** A release tag: v, then major.minor.patch with no pre-release or build part. */
const RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;
/** An owner/repo path on GitHub. */
const REPO_PATH = /^[\w.-]+\/[\w.-]+$/;

/** The pin or the remote tags cannot be read (not a GitHub spec, no tag, not a release tag, no releases). */
export class EngineVersionError extends Error {}

/** A release version. */
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

/** How far the pin is behind: the pinned and the newest release, and every release newer than the pin (oldest first). */
export interface EngineGap {
  readonly pinned: SemVer;
  readonly latest: SemVer;
  readonly newer: readonly SemVer[];
}

/** A dependency spec split into its repository path and its ref. */
interface GithubSpec {
  readonly repo: string;
  readonly ref: string;
}

/** Splits `github:owner/repo#ref`; EngineVersionError for any other form. */
function splitSpec(spec: string): GithubSpec {
  if (!spec.startsWith(GITHUB_SPEC_PREFIX)) throw new EngineVersionError(`Not a github: dependency spec: "${spec}"`);
  const [repo, ref, ...rest] = spec.slice(GITHUB_SPEC_PREFIX.length).split(REF_SEPARATOR);
  if (!REPO_PATH.test(repo) || rest.length > 0) throw new EngineVersionError(`Malformed github: dependency spec: "${spec}"`);
  if (!ref) throw new EngineVersionError(`The engine spec "${spec}" pins no tag`);
  return { repo, ref };
}

/** The version of a vX.Y.Z release tag, or null for any other tag name. */
export function parseTag(tag: string): SemVer | null {
  const match = RELEASE_TAG.exec(tag);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/** Formats a version back into its tag name. */
export function formatTag(version: Readonly<SemVer>): string {
  return `v${version.major}.${version.minor}.${version.patch}`;
}

/** Negative when a is older than b, zero when equal, positive when newer. */
export function compareVersions(a: Readonly<SemVer>, b: Readonly<SemVer>): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/** The pinned release of a `github:owner/repo#vX.Y.Z` spec; EngineVersionError when it pins no release tag. */
export function pinnedVersion(spec: string): SemVer {
  const { ref } = splitSpec(spec);
  const version = parseTag(ref);
  if (!version) throw new EngineVersionError(`The engine pin "${ref}" is not a vX.Y.Z release tag`);
  return version;
}

/** The HTTPS clone URL of the repository a `github:` spec names. */
export function repoUrl(spec: string): string {
  return `${GITHUB_URL_PREFIX}${splitSpec(spec).repo}${GIT_URL_SUFFIX}`;
}

/** Every distinct release tag in `git ls-remote --tags` output, oldest first; other tags and lines are ignored. */
export function releaseTags(lsRemoteOutput: string): SemVer[] {
  const seen = new Map<string, SemVer>();
  for (const line of lsRemoteOutput.split('\n')) {
    const ref = line.trim().split(/\s+/)[1] ?? '';
    if (!ref.startsWith(TAG_REF_PREFIX)) continue;
    const name = ref.slice(TAG_REF_PREFIX.length).replace(PEELED_SUFFIX, '');
    const version = parseTag(name);
    if (version) seen.set(name, version);
  }
  return [...seen.values()].sort(compareVersions);
}

/** The gap between the pin and the remote releases; EngineVersionError when there are no releases at all. */
export function engineGap(pinned: Readonly<SemVer>, releases: readonly SemVer[]): EngineGap {
  if (releases.length === 0) throw new EngineVersionError('The engine repository has no vX.Y.Z release tags');
  const sorted = [...releases].sort(compareVersions);
  const latest = sorted[sorted.length - 1];
  return {
    pinned,
    latest: compareVersions(latest, pinned) > 0 ? latest : pinned,
    newer: sorted.filter((v) => compareVersions(v, pinned) > 0),
  };
}

/** One line for the console: up to date, or how many releases behind and which. */
export function formatGap(gap: Readonly<EngineGap>): string {
  const pinned = formatTag(gap.pinned);
  if (gap.newer.length === 0) return `${ENGINE_PACKAGE} ${pinned} is the latest release`;
  const list = gap.newer.map(formatTag).join(', ');
  return `${ENGINE_PACKAGE} ${pinned} is ${gap.newer.length} release(s) behind ${formatTag(gap.latest)}: ${list}`;
}
