/**
 * The desktop app's packaging plan: the pinned Electron and packager versions, the app's package.json and the
 * electron-packager arguments for one platform and architecture.
 * The build is unsigned: signing and notarising need the owner's certificates, so the plan never passes signing options.
 * Pure: buildDesktop.ts runs the build, copies the files and calls the packager with these values.
 */

/** Electron and @electron/packager versions the app is built with (fetched by npm exec when the script runs). */
export const ELECTRON_VERSION = '45.8.2';
export const PACKAGER_VERSION = '20.3.1';
/** The app's name on disk and in the packaged folder. */
export const APP_NAME = 'BallotBrawl';
/** Where the staged app and the packaged apps go, under the repository. */
export const STAGE_DIR = 'dist-desktop/stage';
export const OUT_DIR = 'dist-desktop';
/** The staged app's folder for the game's built files, which main.cjs serves. */
export const GAME_FOLDER = 'game';
export const MAIN_FILE = 'main.cjs';

/** Platforms and architectures the packager builds for. */
export const PLATFORMS = ['darwin', 'win32', 'linux'] as const;
export const ARCHES = ['x64', 'arm64'] as const;
export type DesktopPlatform = (typeof PLATFORMS)[number];
export type DesktopArch = (typeof ARCHES)[number];

/** Raised for a platform or architecture the packager does not build. */
export class DesktopPlanError extends Error {}

export interface AppPackage {
  name: string;
  productName: string;
  version: string;
  main: string;
  private: true;
}

/** The staged app's package.json. */
export function appPackage(version: string): AppPackage {
  return { name: APP_NAME.toLowerCase(), productName: APP_NAME, version, main: MAIN_FILE, private: true };
}

/** A platform name, checked; throws DesktopPlanError for anything else. */
export function platformOf(raw: string): DesktopPlatform {
  if ((PLATFORMS as readonly string[]).includes(raw)) return raw as DesktopPlatform;
  throw new DesktopPlanError(`No desktop build for platform ${raw}`);
}

/** An architecture name, checked; throws DesktopPlanError for anything else. */
export function archOf(raw: string): DesktopArch {
  if ((ARCHES as readonly string[]).includes(raw)) return raw as DesktopArch;
  throw new DesktopPlanError(`No desktop build for architecture ${raw}`);
}

/** The npm exec arguments that run the packager on the staged app, unsigned. */
export function packagerArgs(platform: DesktopPlatform, arch: DesktopArch): string[] {
  return [
    'exec', '--yes', `--package=@electron/packager@${PACKAGER_VERSION}`, '--', 'electron-packager', STAGE_DIR, APP_NAME,
    `--platform=${platform}`, `--arch=${arch}`, `--electron-version=${ELECTRON_VERSION}`, `--out=${OUT_DIR}`, '--overwrite',
  ];
}

/** The folder the packager writes for a platform and architecture. */
export function packagedDir(platform: DesktopPlatform, arch: DesktopArch): string {
  return `${OUT_DIR}/${APP_NAME}-${platform}-${arch}`;
}
