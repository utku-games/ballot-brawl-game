/**
 * The game's top-level state machine: title, story (category, fighter, ladder, fights, ending), rivalry battles, brawl
 * and party setup and matches, pause and credits; Audio settings run through AudioSettingsFlow, online duels through
 * OnlineFlow, the Daily Challenge through DailyFlow, shared replays through ReplayFlow and Training (with the move list, also offered by the pause menu) through TrainingFlow.
 * It owns the current screen or match session, the menu backdrop and the save data, and routes each frame to whichever is active.
 * Menus are navigable by mouse, touch, keyboard and gamepad through the MenuNavigator; touch fight buttons appear only
 * during matches, and the Reduced motion setting (default from the system) tones down each match's effects.
 */
import { ControlsPresenter } from '../ui/controlsPresenter';
import { nextScheme, resolveDevice, type ControlScheme } from '../input/controlScheme';
import { createRng, MusicIntensity, type GameRenderer, type Rng } from '@utku/engine';
import type { GameAudio } from '../audio/gameAudio';
import { Sfx } from '../audio/sfxTable';
import { MENU_TRACK } from '../audio/songs';
import { EMPTY_FRAME, PlayerId, type ControlFrame } from '../input/controlFrame';
import type { InputHub } from '../input/inputHub';
import { Difficulty } from '../ai/aiProfile';
import { RIVALRIES } from '../rivalry/rivalries';
import type { Rivalry } from '../rivalry/rivalryTypes';
import { BRAWL_ORDER, fighterById, fightersIn } from '../roster/roster';
import type { Category } from '../roster/rosterTypes';
import { brawlCard, rivalryCard, storyCard, type ShareCard } from '../share/shareCards';
import { ShareKind, type ShareTarget } from '../share/shareLink';
import { buildLadder } from '../story/ladder';
import { recordFight, RunStatus, runScore, startRun, type StoryRun } from '../story/storyRun';
import { MenuNavigator } from '../ui/menuNavigator';
import { setReducedMotionClass } from '../ui/a11yStyles';
import { motionEffects } from '../core/motionEffects';
import { DEFAULT_MOTION, isReducedMotion, REDUCED_MOTION_QUERY, toggleMotion } from './motionSetting';
import type { Screen } from '../ui/screenKit';
import { brawlSetupScreen } from '../ui/screens/brawlSetupScreen';
import { brawlResultScreen, creditsScreen, fullscreenHelpScreen, pauseScreen } from '../ui/screens/miscScreens';
import { enterFullscreen, isFullscreen, isInstalledApp } from '../ui/fullscreen';
import { partySetupScreen } from '../ui/screens/partyScreens';
import { trophiesScreen } from '../ui/screens/trophiesScreen';
import { categoryScreen, fighterPickScreen } from '../ui/screens/pickScreens';
import { rivalryListScreen, rivalryResultScreen, rivalrySideScreen } from '../ui/screens/rivalryScreens';
import { fightResultScreen, ladderScreen, storyEndScreen } from '../ui/screens/storyScreens';
import { titleScreen } from '../ui/screens/titleScreen';
import type { TouchControls } from '../ui/touchControls';
import { ARENA_FOR_CATEGORY, ArenaKind } from '../view/arenaKinds';
import { MenuBackdrop } from '../view/menuBackdrop';
import { defaultBrawl, defaultParty, RANDOM_FIGHTER, setFighter, toMatchPlan, type BrawlConfig } from './brawlConfig';
import type { MatchNet } from './matchNet';
import { playerOneFighter, usesPlayerTwo, type MatchPlan } from './matchPlan';
import type { MatchRules } from './matchRules';
import { MatchSession, type MatchOutcome } from './matchSession';
import { OnlineFlow } from './onlineFlow';
import { DailyFlow } from './dailyFlow';
import { ReplayFlow } from './replayFlow';
import { TrainingFlow } from './trainingFlow';
import { AudioSettingsFlow } from './audioSettingsFlow';
import { shareableReplay } from './replay/replayCodec';
import type { ReplayInputs } from './replay/replayInputs';
import { utcDateKey } from '../daily/dailyChallenge';
import { rivalryMatchPlan, RivalrySide } from './rivalryPlan';
import { loadSave, recordBest, recordLeagueWin, recordRivalryWin, storeSave } from './saveData';
import { lockReason, newlyUnlocked } from './unlocks';
import { storyMatchPlan } from './storyPlan';

/** Media query that is true on phones and tablets, where the keyboard hint is pointless. */
const COARSE_POINTER = '(pointer: coarse)';
/** Range of random seeds for rivalry fights and the Training dummy. */
const RIVALRY_SEED_RANGE = 1_000_000;
/** What an online match sees while its pause menu is open: no buttons held, since the fight goes on. */
const IDLE_FRAMES: Readonly<Record<PlayerId, ControlFrame>> = { [PlayerId.One]: EMPTY_FRAME, [PlayerId.Two]: EMPTY_FRAME };

/** The share card for a finished Brawl or Party match, built from the plan's fighters and the winning side. */
function resultCard(plan: Readonly<MatchPlan>, outcome: Readonly<MatchOutcome>, party: boolean): ShareCard {
  const ids = (team: readonly { fighterId: string }[]): string[] => team.map((s) => s.fighterId);
  const winners = outcome.winner === null ? [] : ids(plan.teams[outcome.winner]);
  return brawlCard(plan.teams.flatMap(ids), winners, party);
}

export interface AppDeps {
  container: HTMLElement;
  renderer: GameRenderer;
  hub: InputHub;
  audio: GameAudio;
  touch: TouchControls | null;
}

export class GameApp {
  private screen: Screen | null = null;
  private overlay: Screen | null = null;
  private session: MatchSession | null = null;
  private readonly backdrop: MenuBackdrop;
  private readonly save = loadSave();
  private readonly rng: Rng = createRng(Date.now());
  private brawl: BrawlConfig = defaultBrawl(ArenaKind.Parliament);
  private party: BrawlConfig = defaultParty(ArenaKind.Rooftop);
  private run: StoryRun | null = null;
  private rivalryDifficulty = Difficulty.Normal;
  private attempt = 0;
  /** Keyboard and gamepad control of the top menu screen. */
  private readonly nav: MenuNavigator;
  private readonly online: OnlineFlow;
  private readonly daily: DailyFlow;
  private readonly replays: ReplayFlow;
  private readonly training: TrainingFlow;
  private readonly audioSettings: AudioSettingsFlow;
  /** Shows the touch buttons or a key legend during matches, per the Controls setting. */
  private readonly controls: ControlsPresenter;

  constructor(private readonly deps: AppDeps) {
    this.backdrop = new MenuBackdrop(deps.renderer);
    this.audioSettings = new AudioSettingsFlow(this.save, deps.audio, { show: (make, arena) => this.show(make, arena), showOverlay: (make) => this.showOverlay(make) });
    this.nav = new MenuNavigator(() => deps.audio.play(Sfx.MenuMove));
    setReducedMotionClass(this.reducedMotion());
    this.controls = new ControlsPresenter(deps.container, deps.touch?.root ?? null, window.matchMedia(COARSE_POINTER).matches);
    this.online = new OnlineFlow({
      show: (make, arena) => this.show(make, arena),
      showOverlay: (make) => this.showOverlay(make),
      startMatch: (plan, onEnd, net, onQuit) => void this.launchMatch(plan, onEnd, net, onQuit, null, null),
      pickFighter: (onPick, onBack) => this.pickOnlineFighter(onPick, onBack),
      showTitle: () => this.showTitle(),
    }, this.rng);
    this.daily = new DailyFlow({
      show: (make, arena) => this.show(make, arena),
      showOverlay: (make) => this.showOverlay(make),
      startMatch: (plan, onEnd) => this.startMatch(plan, onEnd),
      showTitle: () => this.showTitle(),
      cheer: () => this.deps.audio.play(Sfx.Victory),
      today: () => utcDateKey(new Date()),
    });
    this.replays = new ReplayFlow({
      container: deps.container,
      show: (make, arena) => this.show(make, arena),
      showOverlay: (make) => this.showOverlay(make),
      startReplay: (plan, replay, onEnd) => this.launchMatch(plan, onEnd, null, () => this.showTitle(), replay, null),
      showTitle: () => this.showTitle(),
    });
    this.training = new TrainingFlow({
      container: deps.container,
      showOverlay: (make) => this.showOverlay(make),
      startTraining: (plan, rules, onPause) => this.launchMatch(plan, () => this.showTitle(), null, () => this.showTitle(), null, { rules, onPause }),
      resume: () => this.resume(),
      showTitle: () => this.showTitle(),
      pickFighter: (onPick, onBack) => this.pickOnlineFighter(onPick, onBack),
      device: () => resolveDevice(this.save.controls, window.matchMedia(COARSE_POINTER).matches, deps.hub.lastDevice),
      seed: () => Math.floor(this.rng() * RIVALRY_SEED_RANGE),
    });
    window.addEventListener('keydown', (e) => this.nav.key(e, this.menuRoot()));
    window.addEventListener('pagehide', () => this.online.disconnect());
    document.addEventListener('visibilitychange', () => this.online.setHidden(document.hidden));
  }

  /** Opens the title, or what a shared link points at when target is not null. */
  start(target: Readonly<ShareTarget> | null): void {
    if (!target) return this.showTitle();
    if (target.kind === ShareKind.Join) return void this.online.join(target.code);
    if (target.kind === ShareKind.Daily) return this.daily.open();
    if (target.kind === ShareKind.Replay) return this.replays.open(target.data);
    if (target.kind === ShareKind.Duel) {
      this.brawl = setFighter(setFighter(defaultBrawl(this.brawl.arena), 0, 0, target.left), 1, 0, target.right);
      return this.showBrawlSetup();
    }
    const rivalry = RIVALRIES.find((r) => r.id === target.rivalryId);
    if (rivalry) this.showRivalrySides(rivalry);
    else this.showTitle();
  }

  // ---- frame routing ----

  /** True while a match, replay or Training session runs, paused or not (the update prompt waits for it to end). */
  get inMatch(): boolean { return this.session !== null; }

  frame(dt: number): void {
    const frames = this.deps.hub.poll();
    this.controls.update(this.save.controls, this.deps.hub.lastDevice);
    if (this.session && !this.overlay) this.session.frame(dt, frames);
    else if (this.session?.online) this.session.frame(dt, IDLE_FRAMES);
    else if (this.session) this.session.frame(0, frames);
    else this.backdrop.render(dt);
    this.nav.frame(dt, frames[PlayerId.One], this.menuRoot());
    this.deps.audio.update();
  }

  private menuRoot(): HTMLElement | null {
    return this.overlay?.root ?? (this.session ? null : this.screen?.root ?? null);
  }

  // ---- screen plumbing ----

  private show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void {
    this.closeOverlay();
    this.nav.leave(this.screen?.root ?? null);
    this.screen?.root.remove();
    this.endSession();
    if (arena) this.backdrop.show(arena);
    this.screen = make(this.deps.container);
    this.nav.enter(this.screen.root);
    this.deps.audio.play(Sfx.MenuSelect);
    this.deps.audio.playTrack(MENU_TRACK);
    this.deps.audio.setIntensity(MusicIntensity.Drive);
  }

  private showOverlay(make: (parent: HTMLElement) => Screen): void {
    this.closeOverlay();
    this.overlay = make(this.deps.container);
    this.nav.enter(this.overlay.root);
  }

  private closeOverlay(): void {
    this.nav.leave(this.overlay?.root ?? null);
    this.overlay?.root.remove();
    this.overlay = null;
  }

  private endSession(): void {
    this.replays.close();
    this.training.close();
    this.session?.dispose();
    this.session = null;
    this.controls.setInMatch(false, false);
  }

  private startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void): void {
    this.launchMatch(plan, onEnd, null, () => this.showTitle(), null, null);
  }

  /** Starts a match session; replay is the recording to play back (null: played live), training its rules and pause handler (null: normal rules and pause menu). */
  private launchMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void, net: MatchNet | null, onQuit: () => void, replay: ReplayInputs | null,
    training: { rules: MatchRules; onPause: () => void } | null): MatchSession {
    this.closeOverlay();
    this.screen?.root.remove();
    this.screen = null;
    this.endSession();
    this.backdrop.hide();
    this.nav.reset();
    this.deps.hub.flush();
    this.controls.setInMatch(replay === null, net === null && usesPlayerTwo(plan));
    const deps = { renderer: this.deps.renderer, hudParent: this.deps.container, audio: this.deps.audio, touch: this.deps.touch, net, replay, rules: training?.rules ?? null,
      motion: motionEffects(this.reducedMotion()), subtitles: () => this.audioSettings.subtitles };
    const session = new MatchSession(plan, deps, (o) => {
      this.controls.setInMatch(false, false);
      onEnd(o);
    }, training?.onPause ?? (() => this.showPause(plan, onQuit)));
    this.session = session;
    return session;
  }

  /** The pause menu, with Player 1's move list when Player 1 has a fighter. */
  private showPause(plan: MatchPlan, onQuit: () => void): void {
    const fighter = playerOneFighter(plan);
    const onMoves = fighter ? () => this.training.showMoveList(fighter, () => this.showPause(plan, onQuit)) : null;
    const onAudio = () => this.audioSettings.open(true, () => this.showPause(plan, onQuit));
    this.showOverlay((p) => pauseScreen(p, () => this.resume(), onQuit, onMoves, onAudio));
  }

  private resume(): void {
    this.closeOverlay();
    this.deps.hub.flush();
    this.session?.resume();
  }

  // ---- title and credits ----

  private showTitle(): void {
    this.run = null;
    const touch = window.matchMedia(COARSE_POINTER).matches;
    this.show((p) => titleScreen(p, {
      onStory: () => this.showCategories(),
      onRivalry: () => this.showRivalries(),
      onDaily: () => this.daily.open(),
      onTraining: () => this.training.open(),
      onBrawl: () => this.showBrawlSetup(),
      onParty: () => this.showPartySetup(),
      onOnline: () => this.online.open(null),
      onCredits: () => this.show((q) => creditsScreen(q, () => this.showTitle()), null),
      onTrophies: () => this.show((q) => trophiesScreen(q, this.save, () => this.showTitle()), ArenaKind.Museum),
      onToggleMute: () => this.audioSettings.toggleMute(),
      onAudio: () => this.audioSettings.open(false, () => this.showTitle()),
      onCycleControls: () => this.cycleControls(),
      onToggleMotion: () => this.toggleMotion(),
      onFullscreen: () => void this.goFullscreen(),
    }, { muted: this.save.muted, controls: this.save.controls, reducedMotion: this.reducedMotion(), touch,
      offerFullscreen: touch && !isFullscreen() && !isInstalledApp() }), ArenaKind.Parliament);
  }

  /** Goes full screen where the browser can, otherwise explains how (Add to Home Screen on iPhone). */
  private async goFullscreen(): Promise<void> {
    if (await enterFullscreen()) return this.showTitle();
    this.show((q) => fullscreenHelpScreen(q, () => this.showTitle()), null);
  }

  /** Moves the Controls setting to the next scheme, saves it and returns it. */
  private cycleControls(): ControlScheme {
    this.save.controls = nextScheme(this.save.controls);
    storeSave(this.save);
    return this.save.controls;
  }

  /** True when match effects and menu animations are reduced: the saved choice, else the system preference. */
  private reducedMotion(): boolean {
    return isReducedMotion(this.save.motion ?? DEFAULT_MOTION, window.matchMedia(REDUCED_MOTION_QUERY).matches);
  }

  /** Flips the Reduced motion setting, saves it and returns whether motion is now reduced. */
  private toggleMotion(): boolean {
    this.save.motion = toggleMotion(this.save.motion ?? DEFAULT_MOTION, window.matchMedia(REDUCED_MOTION_QUERY).matches);
    storeSave(this.save);
    setReducedMotionClass(this.reducedMotion());
    return this.reducedMotion();
  }

  // ---- story ----

  private showCategories(): void {
    this.show((p) => categoryScreen(p, this.save.best, (c) => this.showStoryPick(c), () => this.showTitle()), ArenaKind.Museum);
  }

  private showStoryPick(category: Category): void {
    const fighters = fightersIn(category).filter((f) => !f.boss);
    this.show((p) => fighterPickScreen(p, { title: 'Pick your fighter', fighters, allowRandom: true, lockReason: () => null }, (id) => {
      const pick = id ?? fighters[Math.floor(this.rng() * fighters.length)].id;
      this.run = startRun(category, pick, buildLadder(category, pick, this.rng));
      this.attempt = 0;
      this.showLadder();
    }, () => this.showCategories()), ARENA_FOR_CATEGORY[category]);
  }

  private showLadder(): void {
    const run = this.run;
    if (!run) return this.showTitle();
    this.show((p) => ladderScreen(p, run, () => this.playStoryFight(), () => this.showTitle()), ARENA_FOR_CATEGORY[run.category]);
  }

  private playStoryFight(): void {
    const run = this.run;
    if (!run) return;
    this.startMatch(storyMatchPlan(run, this.attempt), (o) => this.onStoryFightEnd(o));
  }

  private onStoryFightEnd(outcome: MatchOutcome): void {
    const run = this.run;
    if (!run) return;
    const won = outcome.winner === 0;
    this.run = recordFight(run, { won, damageTaken: outcome.playerTeamDamage });
    this.attempt = won ? 0 : this.attempt + 1;
    const next = this.run;
    if (next.status !== RunStatus.Fighting) return this.showStoryEnd(next);
    this.showOverlay((p) => fightResultScreen(p, won, outcome.playerTeamDamage, next.continuesLeft,
      () => (won ? this.showLadder() : this.playStoryFight()), () => this.showTitle()));
  }

  private showStoryEnd(run: StoryRun): void {
    const won = run.status === RunStatus.Won;
    const unlocked = won ? newlyUnlocked(run.category, this.save) : null;
    if (won) recordLeagueWin(this.save, run.category);
    const newBest = recordBest(this.save, run.category, run.fighterId, runScore(run));
    if (won) this.deps.audio.play(Sfx.Victory);
    const card = storyCard(run.category, run.fighterId, won, runScore(run).rank);
    const info = { won, newBest, unlocked: unlocked?.name ?? null, card };
    this.show((p) => storyEndScreen(p, run, info, () => this.showTitle()), ARENA_FOR_CATEGORY[run.category]);
  }

  // ---- rivalry battles ----

  private showRivalries(): void {
    this.show((p) => rivalryListScreen(p, this.save.rivalriesWon, (r) => this.showRivalrySides(r), () => this.showTitle()), ArenaKind.Studio);
  }

  private showRivalrySides(r: Rivalry): void {
    this.show((p) => rivalrySideScreen(p, r, this.rivalryDifficulty, {
      onFight: (side) => this.playRivalry(r, side),
      onDifficulty: (d) => {
        this.rivalryDifficulty = d;
        this.showRivalrySides(r);
      },
      onBack: () => this.showRivalries(),
    }), r.arena);
  }

  private playRivalry(r: Rivalry, side: RivalrySide): void {
    const plan = rivalryMatchPlan(r, side, this.rivalryDifficulty, Math.floor(this.rng() * RIVALRY_SEED_RANGE));
    this.startMatch(plan, (o) => {
      const won = o.winner === 0;
      if (won) {
        recordRivalryWin(this.save, r.id);
        this.deps.audio.play(Sfx.Victory);
      }
      const card = rivalryCard(r, side === RivalrySide.Left ? r.left : r.right, won);
      this.showOverlay((p) => rivalryResultScreen(p, won, card, shareableReplay(o.replay), {
        onAgain: () => this.playRivalry(r, side),
        onList: () => this.showRivalries(),
        onMenu: () => this.showTitle(),
      }));
    });
  }

  // ---- brawl ----

  private showBrawlSetup(): void {
    this.show((p) => brawlSetupScreen(p, this.brawl, {
      onChange: (c) => {
        this.brawl = c;
        this.showBrawlSetup();
      },
      onPickFighter: (team, index) => this.pickBrawlFighter(team, index),
      onStart: () => this.startBrawl(toMatchPlan(this.brawl, this.rng)),
      onBack: () => this.showTitle(),
    }), this.brawl.arena);
  }

  private pickBrawlFighter(team: 0 | 1, index: number): void {
    const fighters = BRAWL_ORDER.flatMap((c) => fightersIn(c));
    this.show((p) => fighterPickScreen(p, { title: 'Choose a fighter', fighters, allowRandom: true, lockReason: (def) => lockReason(def, this.save) }, (id) => {
      this.brawl = setFighter(this.brawl, team, index, id ?? RANDOM_FIGHTER);
      this.showBrawlSetup();
    }, () => this.showBrawlSetup()), this.brawl.arena);
  }

  private startBrawl(plan: MatchPlan): void {
    this.startMatch(plan, (o) => {
      const card = resultCard(plan, o, false);
      const duel = plan.teams.every((t) => t.length === 1);
      const team = o.winner === 0 ? 'LEFT TEAM WINS!' : 'RIGHT TEAM WINS!';
      const title = o.winner === null ? 'DRAW!' : duel ? card.subtitle.toUpperCase() : team;
      this.showOverlay((p) => brawlResultScreen(p, title, card, shareableReplay(o.replay), {
        onAgain: () => this.startBrawl({ ...plan, seed: plan.seed + 1 }),
        onSetup: () => this.showBrawlSetup(),
        onMenu: () => this.showTitle(),
      }));
    });
  }

  // ---- party ----

  private showPartySetup(): void {
    this.show((p) => partySetupScreen(p, this.party, {
      onChange: (c) => {
        this.party = c;
        this.showPartySetup();
      },
      onPickFighter: (side) => this.pickPartyFighter(side),
      onStart: () => this.startParty(toMatchPlan(this.party, this.rng)),
      onBack: () => this.showTitle(),
    }), this.party.arena);
  }

  private pickPartyFighter(side: number): void {
    const fighters = BRAWL_ORDER.flatMap((c) => fightersIn(c));
    this.show((p) => fighterPickScreen(p, { title: 'Choose a fighter', fighters, allowRandom: true, lockReason: (def) => lockReason(def, this.save) }, (id) => {
      this.party = setFighter(this.party, side, 0, id ?? RANDOM_FIGHTER);
      this.showPartySetup();
    }, () => this.showPartySetup()), this.party.arena);
  }

  // ---- online ----

  private pickOnlineFighter(onPick: (fighterId: string) => void, onBack: () => void): void {
    const fighters = BRAWL_ORDER.flatMap((c) => fightersIn(c));
    const open = fighters.filter((f) => lockReason(f, this.save) === null);
    this.show((p) => fighterPickScreen(p, { title: 'Choose your fighter', fighters, allowRandom: true, lockReason: (def) => lockReason(def, this.save) }, (id) => {
      onPick(id ?? open[Math.floor(this.rng() * open.length)].id);
    }, onBack), ArenaKind.Rooftop);
  }

  private startParty(plan: MatchPlan): void {
    this.startMatch(plan, (o) => {
      const winner = o.winner === null ? null : o.final.fighters.find((f) => f.team === o.winner);
      const title = winner ? `${fighterById(winner.fighterId).name.toUpperCase()} WINS!` : 'DRAW!';
      this.showOverlay((p) => brawlResultScreen(p, title, resultCard(plan, o, true), shareableReplay(o.replay), {
        onAgain: () => this.startParty({ ...plan, seed: plan.seed + 1 }),
        onSetup: () => this.showPartySetup(),
        onMenu: () => this.showTitle(),
      }));
    });
  }
}
