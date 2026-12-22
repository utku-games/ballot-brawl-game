/**
 * Stylesheet for the in-match arcade HUD: long mirrored health bars with lagging segments and team frames, square
 * portraits, outlined gradient timer digits over a KO badge, segmented corner power meters, the gold callout banner
 * ("FIGHT!", "K.O.!", finishers) and the subtitle captions.
 * Sizes use clamp() and safe-area insets so the HUD fits both phones and desktop screens.
 * Animations are pure CSS keyframes, so the HUD needs no per-frame script work for them.
 */
import { THEME } from './theme';

/** Tallest the bottom power panel gets (ready cue, meter and guard bars with their gaps), in CSS pixels. */
export const POWER_PANEL_MAX_PX = 48;
/** Space between the power panel and the captions above it, in CSS pixels. */
const CAPTION_GAP_PX = 12;
/** Height of a caption from the bottom safe area: above the power panel, so captions never cover it. */
export const CAPTION_BOTTOM_PX = POWER_PANEL_MAX_PX + CAPTION_GAP_PX;
/** Special-move callouts: dark outline and drop, and the light and deep ends of their gold gradient (art direction). */
const CALLOUT_INK = '#6a3a10';
const CALLOUT_TOP = '#fff3b0';
const CALLOUT_LOW = '#f08a1a';
/** Title gold of the callouts and timer (art direction palette). */
const TITLE_GOLD = '#ffd43a';
/** Lagging damage segment: a pale red that drains after the fill. */
const LAG = '#ffe0a0';
/** Power meter segments: one gap every this share of the bar. */
const SEGMENT = '12.5%';
/** Backing plate behind each team's HUD block, so busy set screens never run through the portraits and bars. */
const PLATE = 'rgba(14,12,30,0.78)';
const PLATE_EDGE = 'rgba(255,255,255,0.12)';

export const HUD_CSS = `
.hud { position: fixed; inset: 0; pointer-events: none; font-family: ${THEME.bodyFont}; color: ${THEME.ink};
  padding: max(8px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) 0 max(10px, env(safe-area-inset-left)); }
.hud-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.hud-team { display: flex; flex-direction: column; gap: 4px; width: clamp(150px, 40vw, 520px); padding: 5px 8px;
  background: ${PLATE}; border: 1px solid ${PLATE_EDGE}; border-radius: 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.45); }
.hud-team.right { align-items: flex-end; }
.hud-row { display: flex; align-items: center; gap: 6px; width: 100%; }
.hud-team.right .hud-row { flex-direction: row-reverse; }
.hud-face { width: clamp(30px, 5.4vw, 52px); height: clamp(30px, 5.4vw, 52px); border-radius: 4px; object-fit: cover;
  border: 3px solid var(--team); background: #222; flex: none; box-shadow: 0 2px 0 #000, 0 0 0 1px #000; }
.hud-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.hud-name { order: 2; font-family: ${THEME.font}; font-size: clamp(10px, 1.6vw, 15px); white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; text-shadow: 0 2px 0 #000, 0 0 3px #000; letter-spacing: 0.02em; }
.hud-team.right .hud-name { text-align: right; }
.hud-bar { position: relative; height: clamp(10px, 2vw, 20px); background: rgba(20,18,43,0.85); border: 2px solid var(--team, ${THEME.panelEdge});
  box-shadow: 0 0 0 2px #000, 0 3px 0 2px rgba(0,0,0,0.5); transform: skewX(-14deg); overflow: hidden; }
.hud-team.right .hud-bar { transform: skewX(14deg) scaleX(-1); }
.hud-fill, .hud-lag { position: absolute; inset: 0; transform-origin: left; }
.hud-fill { background: linear-gradient(180deg, #b8ffb0 0%, ${THEME.health} 45%, #1f9a48 100%); transition: transform 120ms linear; }
.hud-lag { background: ${LAG}; transition: transform 500ms ease-in 350ms; }
.hud-fill.low { background: linear-gradient(180deg, #ffc0a0 0%, ${THEME.healthLow} 45%, #a8241a 100%); }
.hud-row.down { opacity: 0.35; filter: grayscale(1); }
.hud.compact .hud-team { gap: 2px; }
.hud.compact .hud-face { width: clamp(20px, 3.6vw, 34px); height: clamp(20px, 3.6vw, 34px); }
.hud.compact .hud-name { font-size: clamp(9px, 1.3vw, 12px); }
.hud.compact .hud-bar { height: clamp(6px, 1.2vw, 11px); }
.hud-row.player .hud-face { box-shadow: 0 0 0 3px var(--player), 0 2px 0 3px #000; }
.hud-centre { display: flex; flex-direction: column; align-items: center; flex: none; }
.hud-timer { font-family: ${THEME.font}; font-size: clamp(30px, 6vw, 60px); line-height: 1; min-width: 2.2em; text-align: center;
  color: transparent; -webkit-text-stroke: 2px ${CALLOUT_INK}; background: linear-gradient(180deg, ${CALLOUT_TOP} 0%, ${TITLE_GOLD} 55%, ${CALLOUT_LOW} 100%);
  -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 3px 0 ${CALLOUT_INK}) drop-shadow(0 0 2px #000); }
.hud-ko { font-family: ${THEME.font}; font-size: clamp(11px, 1.8vw, 16px); padding: 1px 10px; margin-top: 2px; color: #fff;
  background: #b0182a; border: 2px solid #000; transform: skewX(-12deg); box-shadow: 0 2px 0 #000; }
.hud-ko.warn { animation: hud-ko 0.4s steps(2, jump-none) infinite; }
.hud-power { position: absolute; left: max(12px, env(safe-area-inset-left)); bottom: max(10px, env(safe-area-inset-bottom));
  width: clamp(150px, 26vw, 320px); display: flex; flex-direction: column; gap: 3px; align-items: flex-start; }
.hud-power.rival { left: auto; right: max(12px, env(safe-area-inset-right)); align-items: flex-end; }
.hud-power.rival .hud-bar { transform: skewX(14deg) scaleX(-1); }
.hud-power .hud-bar { width: 100%; --team: ${TITLE_GOLD}; }
.hud-power .meter .hud-fill { background: linear-gradient(180deg, #fff3b0 0%, ${THEME.meter} 50%, #c07a10 100%); }
.hud-power .meter::after { content: ''; position: absolute; inset: 0;
  background: repeating-linear-gradient(90deg, transparent 0 calc(${SEGMENT} - 3px), #000 calc(${SEGMENT} - 3px) ${SEGMENT}); }
.hud-power .guard .hud-fill { background: ${THEME.guard}; }
.hud-power .hud-bar.guard { height: 6px; --team: ${THEME.guard}; }
.hud-ready { font-family: ${THEME.font}; font-size: 13px; color: ${THEME.gold}; text-shadow: 0 0 8px ${THEME.gold}, 0 2px 0 #000; visibility: hidden; }
.hud-ready.on { visibility: visible; animation: hud-pulse 0.6s ease-in-out infinite alternate; }
.hud-banner { position: absolute; left: 0; right: 0; top: 32%; text-align: center; font-family: ${THEME.font};
  font-size: clamp(40px, 11vw, 124px); color: transparent; -webkit-text-stroke: 4px ${CALLOUT_INK};
  background: linear-gradient(180deg, ${CALLOUT_TOP} 0%, ${TITLE_GOLD} 55%, ${CALLOUT_LOW} 100%); -webkit-background-clip: text; background-clip: text;
  filter: drop-shadow(0 7px 0 ${CALLOUT_INK}) drop-shadow(0 0 3px #000); opacity: 0; }
.hud-banner.small { top: 15%; font-size: clamp(22px, 5.5vw, 56px); -webkit-text-stroke: 3px ${CALLOUT_INK};
  filter: drop-shadow(0 5px 0 ${CALLOUT_INK}); }
.hud-banner.small.show { animation: hud-callout 1.4s ease-out forwards; }
.hud-banner.show { animation: hud-callout 1.4s ease-out forwards; }
.hud-banner.hold { opacity: 1; animation: none; }
@media (pointer: coarse) { .hud-power.rival { display: none; } }
.hud-captions { position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(max(10px, env(safe-area-inset-bottom)) + ${CAPTION_BOTTOM_PX}px);
  width: min(640px, 64vw); display: flex; flex-direction: column; align-items: center; gap: 4px; }
.hud-caption { font-size: clamp(13px, 2.2vw, 18px); font-weight: 800; text-align: center; padding: 3px 10px; border-radius: 8px;
  background: rgba(0,0,0,0.68); border: 1px solid ${THEME.panelEdge}; text-shadow: 0 1px 2px #000; animation: hud-caption-in 0.25s ease-out; }
@media (max-height: 500px) and (orientation: landscape) {
  .hud { padding-top: max(4px, env(safe-area-inset-top)); } .hud-team { gap: 2px; width: clamp(130px, 28vw, 300px); }
  .hud-face { width: 22px; height: 22px; } .hud-name { font-size: 10px; } .hud-bar { height: 6px; } .hud-timer { font-size: 24px; }
  .hud-power { width: clamp(130px, 22vw, 240px); } .hud-ready { font-size: 11px; } }
@keyframes hud-callout { 0% { opacity: 0; transform: scale(2.2); } 12% { opacity: 1; transform: scale(0.9); } 20% { transform: scale(1.06); } 28% { transform: scale(1); } 80% { opacity: 1; } 100% { opacity: 0; transform: scale(0.95); } }
@keyframes hud-caption-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes hud-ko { 0% { background: #b0182a; } 100% { background: ${TITLE_GOLD}; color: #000; } }
@keyframes hud-pulse { from { opacity: 0.55; } to { opacity: 1; } }
`;
