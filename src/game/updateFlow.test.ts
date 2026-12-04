/**
 * Tests for the update flow: a new version shows the banner on the menus, never during a match, and Reload switches
 * versions through the source while Later only hides the banner.
 * A fake update source stands in for the service worker registration, and the banner is real DOM in jsdom.
 * Frames are fed with whether a match runs, as main.ts does every animation frame.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { UPDATE_TITLE } from '../ui/updateBanner';
import { UpdateFlow, type UpdateSource } from './updateFlow';

/** A source whose new version arrives when found() is called; apply() calls are counted. */
function fakeSource(): UpdateSource & { found: () => void; applied: number } {
  let ready: () => void = () => undefined;
  const source = {
    applied: 0,
    start: (onReady: () => void) => { ready = onReady; },
    apply: () => { source.applied += 1; },
    found: () => ready(),
  };
  return source;
}

function bannerButton(label: string): HTMLButtonElement {
  const banner = document.querySelector(`[aria-label="${UPDATE_TITLE}"]`);
  const found = [...(banner?.querySelectorAll('button') ?? [])].find((b) => b.textContent === label);
  if (!found) throw new TypeError(`No ${label} button on the banner`);
  return found;
}

function setup(): { flow: UpdateFlow; source: ReturnType<typeof fakeSource> } {
  const source = fakeSource();
  const flow = new UpdateFlow(document.body, source);
  flow.start();
  return { flow, source };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('UpdateFlow', () => {
  it('shows the banner on the menus and switches versions on Reload', () => {
    const { flow, source } = setup();
    flow.frame(false);
    source.found();
    expect(flow.visible).toBe(true);
    bannerButton('Reload').click();
    expect(source.applied).toBe(1);
    expect(flow.visible).toBe(false);
  });

  it('waits for the match to end before showing the banner', () => {
    const { flow, source } = setup();
    flow.frame(true);
    source.found();
    expect(flow.visible).toBe(false);
    flow.frame(true);
    expect(flow.visible).toBe(false);
    flow.frame(false);
    expect(flow.visible).toBe(true);
    expect(source.applied).toBe(0);
  });

  it('hides the banner when a match starts, without switching versions', () => {
    const { flow, source } = setup();
    source.found();
    flow.frame(true);
    expect(flow.visible).toBe(false);
    expect(document.querySelector(`[aria-label="${UPDATE_TITLE}"]`)).toBeNull();
    expect(source.applied).toBe(0);
  });

  it('hides the banner on Later and keeps the current version', () => {
    const { flow, source } = setup();
    source.found();
    bannerButton('Later').click();
    expect(flow.visible).toBe(false);
    flow.frame(true);
    flow.frame(false);
    expect(flow.visible).toBe(false);
    expect(source.applied).toBe(0);
  });
});
