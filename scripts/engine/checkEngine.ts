/**
 * Prints how far the engine pin in package.json is behind the engine repository's newest release tag (`npm run engine:check`).
 * It reads the `@utku/engine` dependency spec, lists the repository's tags with `git ls-remote --tags` (which needs read
 * access to the private engine repository) and prints the gap that engineTags.ts computes.
 * It is the thin file-system and process adapter over that pure module; it never changes the pin.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_PACKAGE, EngineVersionError, engineGap, formatGap, pinnedVersion, releaseTags, repoUrl } from './engineTags.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const PACKAGE_FILE = 'package.json';
const TEXT_ENCODING = 'utf8';
const GIT = 'git';
const LS_REMOTE_TAGS = ['ls-remote', '--tags'];

/** The engine's dependency spec from package.json; EngineVersionError when it is missing. */
function engineSpec(): string {
  const manifest = JSON.parse(readFileSync(join(ROOT, PACKAGE_FILE), TEXT_ENCODING)) as { dependencies?: Record<string, string> };
  const spec = manifest.dependencies?.[ENGINE_PACKAGE];
  if (!spec) throw new EngineVersionError(`${PACKAGE_FILE} has no ${ENGINE_PACKAGE} dependency`);
  return spec;
}

const spec = engineSpec();
const output = execFileSync(GIT, [...LS_REMOTE_TAGS, repoUrl(spec)], { encoding: TEXT_ENCODING });
console.log(formatGap(engineGap(pinnedVersion(spec), releaseTags(output))));
