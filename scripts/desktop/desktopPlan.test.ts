/**
 * Tests the desktop packaging plan: the staged app's package.json, the packager arguments and the output folder.
 * The arguments pin both Electron and the packager and never ask for signing, which needs the owner's certificates.
 * Unknown platforms and architectures are refused with DesktopPlanError.
 */
import { describe, expect, it } from 'vitest';
import {
  APP_NAME, appPackage, archOf, DesktopPlanError, ELECTRON_VERSION, MAIN_FILE, packagedDir, packagerArgs, PACKAGER_VERSION, platformOf,
} from './desktopPlan.ts';

describe('desktop plan', () => {
  it('stages an app that starts at main.cjs', () => {
    expect(appPackage('0.35.0')).toEqual({ name: 'ballotbrawl', productName: APP_NAME, version: '0.35.0', main: MAIN_FILE, private: true });
  });

  it('pins Electron and the packager and builds unsigned', () => {
    const args = packagerArgs('darwin', 'arm64');
    expect(args).toContain(`--package=@electron/packager@${PACKAGER_VERSION}`);
    expect(args).toContain(`--electron-version=${ELECTRON_VERSION}`);
    expect(args.some((a) => a.includes('osx-sign') || a.includes('notarize'))).toBe(false);
    expect(packagedDir('darwin', 'arm64')).toBe(`dist-desktop/${APP_NAME}-darwin-arm64`);
  });

  it('refuses unknown platforms and architectures', () => {
    expect(platformOf('linux')).toBe('linux');
    expect(archOf('x64')).toBe('x64');
    expect(() => platformOf('beos')).toThrow(DesktopPlanError);
    expect(() => archOf('ia32')).toThrow(DesktopPlanError);
  });
});
