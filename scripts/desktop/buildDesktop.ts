/**
 * Builds the unsigned desktop app (`npm run build:desktop [platform] [arch]`, this computer's by default).
 * It runs the desktop portal build, stages its files with main.cjs and a package.json, then packages the stage with
 * the pinned @electron/packager and Electron through npm exec, which fetches them on first use.
 * It is the thin process and file-system adapter over desktopPlan.ts; it never signs or uploads anything.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { outDirFor } from '../portal/portalPlugin.ts';
import { PortalTarget } from '../../src/portal/portalTargets.ts';
import { appPackage, archOf, GAME_FOLDER, MAIN_FILE, packagedDir, packagerArgs, platformOf, STAGE_DIR } from './desktopPlan.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const PACKAGE_FILE = 'package.json';
const TEXT_ENCODING = 'utf8';
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';
/** Positions of the optional platform and architecture arguments in process.argv. */
const PLATFORM_ARG = 2;
const ARCH_ARG = 3;
const JSON_INDENT = 2;

function run(args: readonly string[]): void {
  execFileSync(NPM, args, { cwd: ROOT, stdio: 'inherit' });
}

function stage(): void {
  const stageDir = join(ROOT, STAGE_DIR);
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });
  cpSync(join(ROOT, outDirFor(PortalTarget.Desktop)), join(stageDir, GAME_FOLDER), { recursive: true });
  cpSync(join(import.meta.dirname, MAIN_FILE), join(stageDir, MAIN_FILE));
  const version = (JSON.parse(readFileSync(join(ROOT, PACKAGE_FILE), TEXT_ENCODING)) as { version: string }).version;
  writeFileSync(join(stageDir, PACKAGE_FILE), JSON.stringify(appPackage(version), null, JSON_INDENT));
}

const platform = platformOf(process.argv[PLATFORM_ARG] ?? process.platform);
const arch = archOf(process.argv[ARCH_ARG] ?? process.arch);
run(['run', 'build:portal-desktop']);
stage();
run(packagerArgs(platform, arch));
console.log(`Unsigned desktop app: ${packagedDir(platform, arch)}`);
