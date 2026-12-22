/**
 * Accessibility styles shared by the menus and the HUD: the focus ring, the visually hidden live region, the team
 * badges (a shape and a letter next to the team colour) and the reduced-motion overrides.
 * Reduced motion is a class on the document root, switched by setReducedMotionClass from the player's setting.
 * The ring shows on keyboard focus and whenever the arrows or a gamepad moved focus (the nav-focus root class).
 */
import { TeamShape } from '../core/teamMarkers';
import { injectStyle } from './injectStyle';
import { THEME } from './theme';

/** Root class while the player navigates menus with arrows or a gamepad, so the focused control shows its ring. */
export const NAV_FOCUS_CLASS = 'nav-focus';
/** Root class while Reduced motion is in effect. */
export const REDUCED_MOTION_CLASS = 'reduced-motion';
/** Class of content kept for screen readers but not drawn. */
export const VISUALLY_HIDDEN_CLASS = 'visually-hidden';
const STYLE_ID = 'a11y';

const SHAPE_CLIP: Readonly<Record<TeamShape, string>> = {
  [TeamShape.Circle]: 'circle(50%)',
  [TeamShape.Square]: 'inset(6%)',
  [TeamShape.Triangle]: 'polygon(50% 0, 100% 100%, 0 100%)',
  [TeamShape.Diamond]: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
};

const BADGE_CSS = Object.values(TeamShape).map((shape) => `.team-badge.${shape} { clip-path: ${SHAPE_CLIP[shape]}; }`).join('\n');

export const A11Y_CSS = `
.menu-btn:focus-visible, .${NAV_FOCUS_CLASS} .menu-btn:focus, .${NAV_FOCUS_CLASS} .menu-slider:focus, .screen input:focus-visible, .screen a:focus-visible {
  outline: 3px solid ${THEME.ink}; outline-offset: 3px; box-shadow: 0 0 0 6px rgba(0,0,0,0.75); }
.${VISUALLY_HIDDEN_CLASS} { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.team-badge { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 1.6em; height: 1.6em;
  background: var(--team); color: #10101e; font: 800 0.75em/1 ${THEME.bodyFont}; }
.team-badge.triangle { padding-top: 0.35em; box-sizing: border-box; }
${BADGE_CSS}
.player-tag { font: 800 0.7em/1 ${THEME.bodyFont}; padding: 1px 4px; margin-right: 4px; border-radius: 4px; background: var(--player); color: #10101e; }
.${REDUCED_MOTION_CLASS} .hud-banner.show { animation: hud-banner-fade 1.4s linear forwards; }
.${REDUCED_MOTION_CLASS} .hud-ready.on, .${REDUCED_MOTION_CLASS} .hud-ko.warn { animation: none; }
.${REDUCED_MOTION_CLASS} .hud-caption { animation: none; }
.${REDUCED_MOTION_CLASS} .menu-btn:hover, .${REDUCED_MOTION_CLASS} .menu-btn:focus-visible { transform: none; }
.${REDUCED_MOTION_CLASS} .rung.current { transform: none; }
.${REDUCED_MOTION_CLASS} .hud-fill { transition: none; }
@keyframes hud-banner-fade { 0% { opacity: 0; } 10% { opacity: 1; } 85% { opacity: 1; } 100% { opacity: 0; } }
`;

/** Adds the accessibility stylesheet once. */
export function injectA11yStyle(): void {
  injectStyle(STYLE_ID, A11Y_CSS);
}

/** Turns the reduced-motion root class on or off. */
export function setReducedMotionClass(reduced: boolean): void {
  injectA11yStyle();
  document.documentElement.classList.toggle(REDUCED_MOTION_CLASS, reduced);
}
