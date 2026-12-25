/**
 * Helpers for the menu accessibility tests: a simplified accessible-name computation and every menu screen built from
 * fixed sample data (title, audio, story with its rewarded continue, rivalry, daily, ranked, keys, brawl, party, online, replay, training, results, pause, credits).
 * Each builder takes a parent element and returns the built screen, so the tests can check names, roles and reachability.
 * Only test files import this module.
 */
import { createRng } from '@utku/engine';
import { Difficulty } from '../../ai/aiProfile';
import { dailyChallenge } from '../../daily/dailyChallenge';
import { defaultBrawl, defaultParty, togglePlayerTwo } from '../../game/brawlConfig';
import { ControlScheme } from '../../input/controlScheme';
import { OnlineMode } from '../../net/protocol';
import { applyResult, freshLadder, Tier } from '../../ranked/rankedLadder';
import { rankedFight } from '../../ranked/rankedMatch';
import { ladderView, rankedResultView } from '../../ranked/rankedView';
import { RIVALRIES } from '../../rivalry/rivalries';
import { fightersIn, ROSTER } from '../../roster/roster';
import { Category } from '../../roster/rosterTypes';
import { brawlCard } from '../../share/shareCards';
import { buildLadder } from '../../story/ladder';
import { startRun } from '../../story/storyRun';
import { ArenaKind } from '../../view/arenaKinds';
import type { Screen } from '../screenKit';
import { brawlSetupScreen } from './brawlSetupScreen';
import { adWaitScreen, continueGrantedScreen, continueOfferScreen } from './continueScreens';
import { dailyBriefScreen, dailyResultScreen } from './dailyScreens';
import { brawlResultScreen, creditsScreen, fullscreenHelpScreen, pauseScreen } from './miscScreens';
import { lobbyScreen, onlineMenuScreen, onlineResultScreen, statusScreen } from './onlineScreens';
import { partySetupScreen } from './partyScreens';
import { categoryScreen, fighterPickScreen } from './pickScreens';
import { rankedLadderScreen, rankedResultScreen } from './rankedScreens';
import { keysScreen } from './keysScreen';
import { defaultLayouts } from '../../input/keyRemap';
import { replayEndScreen, replayErrorScreen } from './replayScreens';
import { rivalryListScreen, rivalryResultScreen, rivalrySideScreen } from './rivalryScreens';
import { fightResultScreen, ladderScreen, storyEndScreen } from './storyScreens';
import { titleScreen, type TitleActions } from './titleScreen';
import { audioScreen, type AudioActions } from './audioScreen';
import { trainingOverlayScreen } from './trainingScreens';
import { trophiesScreen } from './trophiesScreen';

const SEED = 7;
const DATE = '2026-12-04';
const SEASON = '2026-12';
const noop = (): void => undefined;

/** Title actions that do nothing but report fixed settings. */
export const TITLE_ACTIONS: TitleActions = {
  onStory: noop, onRivalry: noop, onDaily: noop, onRanked: noop, onKeys: noop, onToggleInputDisplay: () => true, onToggleLeftHanded: () => true, onTraining: noop, onBrawl: noop, onParty: noop, onOnline: noop,
  onTrophies: noop, onCredits: noop, onToggleMute: () => true, onAudio: noop, onCycleControls: () => ControlScheme.Keyboard,
  onToggleMotion: () => true, onFullscreen: noop,
};

const ACTIONS3 = { onAgain: noop, onSetup: noop, onMenu: noop };
/** Sample Audio settings: sound on, music at 70%, effects at 100%, subtitles off. */
export const AUDIO_SETTINGS = { muted: false, music: 70, effects: 100, range: { min: 0, max: 100, step: 10 }, subtitles: false };
/** Audio actions that keep whatever value they are given. */
export const AUDIO_ACTIONS: AudioActions = {
  onToggleMute: () => true, onMusic: (v) => v, onEffects: (v) => v, onToggleSubtitles: () => true, onBack: noop,
};
const story = (): ReturnType<typeof startRun> => {
  const pick = fightersIn(Category.Politicians).filter((f) => !f.boss)[0].id;
  return startRun(Category.Politicians, pick, buildLadder(Category.Politicians, pick, createRng(SEED)));
};
const card = brawlCard([ROSTER[0].id, ROSTER[1].id], [ROSTER[0].id], false);

/** Every menu screen, by name, built into a parent. */
export const SCREEN_BUILDERS: Readonly<Record<string, (parent: HTMLElement) => Screen>> = {
  title: (p) => titleScreen(p, TITLE_ACTIONS, { muted: false, controls: ControlScheme.Auto, reducedMotion: false, inputDisplay: false, leftHanded: false, keysHint: 'P1: WASD move.', touch: false, offerFullscreen: true }),
  category: (p) => categoryScreen(p, { [Category.Politicians]: { score: 900, rank: 'A' } }, noop, noop),
  fighterPick: (p) => fighterPickScreen(p, { title: 'Choose a fighter', fighters: ROSTER, allowRandom: true, lockReason: (d) => (d.boss ? 'Win the league' : null) }, noop, noop),
  ladder: (p) => ladderScreen(p, story(), noop, noop),
  fightResult: (p) => fightResultScreen(p, true, 12, 2, noop, noop),
  storyEnd: (p) => storyEndScreen(p, story(), { won: true, newBest: true, unlocked: 'Boss', card }, noop),
  continueOffer: (p) => continueOfferScreen(p, 1, { onDecline: noop, onWatch: noop }),
  adWait: (p) => adWaitScreen(p),
  continueGranted: (p) => continueGrantedScreen(p, 1, noop, noop),
  rivalryList: (p) => rivalryListScreen(p, [RIVALRIES[0].id], noop, noop),
  rivalrySide: (p) => rivalrySideScreen(p, RIVALRIES[0], Difficulty.Normal, { onFight: noop, onDifficulty: noop, onBack: noop }),
  rivalryResult: (p) => rivalryResultScreen(p, true, card, null, { onAgain: noop, onList: noop, onMenu: noop }),
  dailyBrief: (p) => dailyBriefScreen(p, dailyChallenge(DATE), null, { onFight: noop, onBack: noop }),
  dailyResult: (p) => dailyResultScreen(p, { won: true, score: 500, best: 500, improved: true, card, replay: 'abc' }, { onAgain: noop, onMenu: noop }),
  rankedLadder: (p) => rankedLadderScreen(p, ladderView(freshLadder(SEASON), rankedFight(SEASON, 0, Tier.Bronze, null)), { onFight: noop, onBack: noop }),
  rankedResult: (p) => rankedResultScreen(p, rankedResultView(applyResult(freshLadder(SEASON), true), true), { onAgain: noop, onLadder: noop, onMenu: noop }),
  keys: (p) => keysScreen(p, { layouts: defaultLayouts(), listening: null, message: '' }, { onPick: noop, onReset: noop, onBack: noop }),
  brawlSetup: (p) => brawlSetupScreen(p, togglePlayerTwo(defaultBrawl(ArenaKind.Parliament), 1, 0), { onChange: noop, onPickFighter: noop, onStart: noop, onBack: noop }),
  partySetup: (p) => partySetupScreen(p, defaultParty(ArenaKind.Rooftop), { onChange: noop, onPickFighter: noop, onStart: noop, onBack: noop }),
  brawlResult: (p) => brawlResultScreen(p, 'LEFT TEAM WINS!', card, 'abc', ACTIONS3),
  audio: (p) => audioScreen(p, AUDIO_SETTINGS, AUDIO_ACTIONS, false),
  audioOverlay: (p) => audioScreen(p, AUDIO_SETTINGS, AUDIO_ACTIONS, true),
  pause: (p) => pauseScreen(p, noop, noop, noop, noop),
  credits: (p) => creditsScreen(p, noop),
  fullscreenHelp: (p) => fullscreenHelpScreen(p, noop),
  trophies: (p) => trophiesScreen(p, { leaguesWon: [Category.Politicians], rivalriesWon: [] }, ['Season Nov 2026: Gold (Kingmaker)'], noop),
  onlineMenu: (p) => onlineMenuScreen(p, 'Connection lost', { onHost: noop, onQuick: noop, onJoin: noop, onRejoin: noop, onBack: noop }),
  onlineStatus: (p) => statusScreen(p, 'Connecting', 'Looking for the room...', 'Cancel', noop),
  lobby: (p) => lobbyScreen(p, {
    host: true, code: 'ABCD', mine: ROSTER[0].id, modeLabel: '1v1', canStart: false, waiting: 'Waiting for a guest', arena: ArenaKind.Rooftop, extras: true,
    sides: [[{ label: 'You', fighterId: ROSTER[0].id, human: true, here: true }], [{ label: 'Guest', fighterId: null, human: true, here: true }]],
    modes: [{ label: '1v1', mode: OnlineMode.Duel, sides: 2, on: true, allowed: true }, { label: '2v2', mode: OnlineMode.Teams, sides: 2, on: false, allowed: false }],
  }, { onPick: noop, onMode: noop, onArena: noop, onExtras: noop, onStart: noop, onLeave: noop }),
  onlineResult: (p) => onlineResultScreen(p, 'YOU WIN!', card, noop, noop),
  replayEnd: (p) => replayEndScreen(p, null, { onAgain: noop, onMenu: noop }),
  replayError: (p) => replayErrorScreen(p, 'This replay link is damaged.', noop),
  trainingMenu: (p) => trainingOverlayScreen(p, 'TRAINING', null, [
    { label: 'Resume', primary: true, back: true, onClick: noop }, { label: 'Quit to menu', primary: false, back: false, onClick: noop },
  ]),
};

/** Interactive elements of a screen: buttons, inputs, links and anything focusable by tabindex. */
export function interactiveElements(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input, select, textarea, a, [tabindex]')];
}

function textOf(el: Element): string {
  if (el instanceof HTMLImageElement) return el.alt;
  if (el.getAttribute('aria-hidden') === 'true') return '';
  return [...el.childNodes].map((n) => (n.nodeType === n.TEXT_NODE ? n.textContent ?? '' : n instanceof Element ? textOf(n) : '')).join(' ');
}

/** A simplified accessible name: aria-labelledby, aria-label, an input's placeholder, else the text and image alts inside. */
export function accessibleName(el: Element): string {
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) return labelledBy.split(' ').map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '').join(' ').trim();
  const label = el.getAttribute('aria-label');
  if (label) return label.trim();
  if (el instanceof HTMLInputElement && el.placeholder) return el.placeholder;
  return textOf(el).replace(/\s+/g, ' ').trim();
}
