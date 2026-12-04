/**
 * Tests for the subtitle caption view: it draws the given captions in order and keeps the element of a caption that stays.
 * It sits in its own area of the HUD above the power bars, away from the health panels.
 * Reduced motion turns the caption slide-in off through the shared accessibility styles.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { A11Y_CSS, REDUCED_MOTION_CLASS } from './a11yStyles';
import { CaptionView } from './captionView';
import { CAPTION_BOTTOM_PX, HUD_CSS, POWER_PANEL_MAX_PX } from './hudStyles';

afterEach(() => {
  document.body.innerHTML = '';
});

function hudRoot(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'hud';
  for (const cls of ['hud-top', 'hud-power']) root.appendChild(document.createElement('div')).className = cls;
  document.body.appendChild(root);
  return root;
}

describe('CaptionView', () => {
  it('draws captions oldest first and clears them', () => {
    const view = new CaptionView(hudRoot());
    view.render(['A: Huge Rally!', 'B: Mic Drop!']);
    expect([...view.root.children].map((c) => c.textContent)).toEqual(['A: Huge Rally!', 'B: Mic Drop!']);
    view.render([]);
    expect(view.root.children).toHaveLength(0);
  });

  it('keeps the element of a caption that is still showing', () => {
    const view = new CaptionView(hudRoot());
    view.render(['one', 'two']);
    const two = view.root.children[1];
    view.render(['two', 'three']);
    expect(view.root.children[0]).toBe(two);
  });

  it('lives in its own HUD area, not inside the health or power panels', () => {
    const hud = hudRoot();
    const view = new CaptionView(hud);
    expect(view.root.parentElement).toBe(hud);
    expect(view.root.closest('.hud-top, .hud-power')).toBeNull();
    expect(CAPTION_BOTTOM_PX).toBeGreaterThan(POWER_PANEL_MAX_PX);
    expect(HUD_CSS).toContain(`.hud-captions { position: absolute;`);
    expect(HUD_CSS).toContain(`+ ${CAPTION_BOTTOM_PX}px)`);
  });

  it('has no slide-in under Reduced motion', () => {
    expect(A11Y_CSS).toContain(`.${REDUCED_MOTION_CLASS} .hud-caption { animation: none; }`);
  });

  it('removes itself on dispose', () => {
    const hud = hudRoot();
    const view = new CaptionView(hud);
    view.dispose();
    expect(hud.querySelector('.hud-captions')).toBeNull();
  });
});
