/**
 * Builds the game for one portal (`node scripts/portal/buildPortal.ts itch|crazygames|poki`) and zips it for upload.
 * It runs the Vite build with PORTAL_TARGET set, checks the output (buildChecks.ts) and the portal's size limits
 * (sizeReport.ts), writes dist-portal/ballot-brawl-<target>-<version>.zip with index.html at its root and prints the report.
 * It is the thin file-system adapter over those pure modules; it never uploads anything.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build } from 'vite';
import { INDEX_FILE } from '../../src/offline/offlinePaths.ts';
import { PORTAL_TARGET_ENV, PortalTarget } from '../../src/portal/portalTargets.ts';
import { buildProblems } from './buildChecks.ts';
import { outDirFor, PORTAL_OUT_ROOT, PortalBuildError, targetFromEnv } from './portalPlugin.ts';
import { checkSizes, formatReport, PORTAL_LIMITS, type BuildFile } from './sizeReport.ts';
import { zipArchive } from './zipArchive.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const PACKAGE_FILE = 'package.json';
const ZIP_PREFIX = 'ballot-brawl';
const SCRIPT_SUFFIX = '.js';
const TEXT_ENCODING = 'utf8';
/** The target argument's position in process.argv (after node and the script). */
const TARGET_ARG = 2;

/** Every file under dir, relative to it, with forward slashes, sorted. */
function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split('\\').join('/'))
    .sort();
}

/** The game's version from package.json. */
function gameVersion(): string {
  return (JSON.parse(readFileSync(join(ROOT, PACKAGE_FILE), TEXT_ENCODING)) as { version: string }).version;
}

/** Builds target, checks it, zips it and returns the report lines; PortalBuildError on any problem. */
async function buildPortal(target: PortalTarget): Promise<string[]> {
  if (target === PortalTarget.Web) throw new PortalBuildError('The web site builds with `npm run build`; name a portal');
  process.env[PORTAL_TARGET_ENV] = target;
  await build({ root: ROOT, logLevel: 'warn' });
  const dir = join(ROOT, outDirFor(target));
  const paths = listFiles(dir);
  const read = (p: string): string => readFileSync(join(dir, p), TEXT_ENCODING);
  const output = { files: paths, indexHtml: read(INDEX_FILE), scripts: paths.filter((p) => p.endsWith(SCRIPT_SUFFIX)).map(read) };
  const problems = buildProblems(target, output);
  if (problems.length > 0) throw new PortalBuildError(`The ${target} build is wrong: ${problems.join('; ')}`);
  const files: BuildFile[] = paths.map((p) => ({ path: p, bytes: statSync(join(dir, p)).size }));
  const check = checkSizes(files, PORTAL_LIMITS[target]);
  const zip = zipArchive(paths.map((p) => ({ path: p, data: readFileSync(join(dir, p)) })));
  const zipPath = join(ROOT, PORTAL_OUT_ROOT, `${ZIP_PREFIX}-${target}-${gameVersion()}.zip`);
  mkdirSync(join(ROOT, PORTAL_OUT_ROOT), { recursive: true });
  writeFileSync(zipPath, zip);
  const report = [...formatReport(target, check, zip.length), `  zip: ${relative(ROOT, zipPath)}`];
  if (check.violations.length > 0) throw new PortalBuildError(report.join('\n'));
  return report;
}

const lines = await buildPortal(targetFromEnv(process.argv[TARGET_ARG]));
console.log(lines.join('\n'));
