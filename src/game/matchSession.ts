/**
 * Runs one match in the browser: fixed-step simulation, player and CPU control, rendering, HUD, sound and announcements.
 * It shows a short intro with every fighter's gesture, plays the fight with slow motion after finishers, replays a
 * knockout in slow motion, then reports the outcome.
 * Pausing stops the clock offline; online, the host streams the fight through a MatchNet to its guests, whose controls
 * drive their own fighters (the CPU takes over a guest that drops out), and each guest shows the streamed fight.
 * Local matches are recorded for a shareable replay; a replay session takes its inputs from the recording instead of
 * controllers and can run faster or slower through its speed; a mode with its own rules (Training) wraps each tick.
 * Slow motion, the knockout replay and the view's flashes and shake follow the match's motion effects (Reduced motion);
 * with Subtitles on, each special and finisher call-out also shows as a caption naming the fighter.
 */
import type { MotionEffects } from '../core/motionEffects';
import { FixedStepClock } from '@utku/engine';
import type { SceneRenderer } from '../view/sceneRenderer';
import { METER_MAX, TICK_SECONDS } from '../fight/fightConstants';
import { EndReason, MatchPhase, type FighterInput, type MatchState, type TeamIndex } from '../fight/fightTypes';
import { isAlive } from '../fight/matchQueries';
import { createMatch } from '../fight/matchSetup';
import { stepMatch } from '../fight/matchStep';
import { PlayerId, type ControlFrame } from '../input/controlFrame';
import { PendingFrames } from './pendingFrames';
import { CaptionView } from '../ui/captionView';
import { calloutFor } from './callouts';
import { captionTexts, NO_CAPTIONS, pushCaption, tickCaptions, type CaptionQueue } from './subtitleQueue';
import type { Twist } from '../rivalry/rivalryTypes';
import { blackoutLight } from '../rivalry/twists';
import { musicIntensity } from '../audio/musicMood';
import { ARENA_TRACKS } from '../audio/songs';
import type { GameAudio } from '../audio/gameAudio';
import { Hud, type PlayerMark } from '../ui/hud';
import { SuperFlash } from '../ui/superFlash';
import { teamMarker } from '../core/teamMarkers';
import { PLAYER_COLORS } from '../ui/theme';
import { MarkerShape, type PlayerMarker } from '../view/playerMarker';
import type { TouchControls } from '../ui/touchControls';
import { MatchView } from '../view/matchView';
import { screenInsets } from '../view/screenInsets';
import { framesBySlot, playerSlots, updateAssignment } from './controlAssignment';
import { NetRole, type MatchNet } from './matchNet';
import type { MatchRules } from './matchRules';
import { buildMatchSetup, cpuLevels, initialAssignment, playerSlotMap, type MatchPlan } from './matchPlan';
import { pushCapped, REPLAY_SPEED, REPLAY_TICKS, replayIndex } from './replayBuffer';
import { LiveInputs } from './replay/liveInputs';
import type { ReplayInputs } from './replay/replayInputs';
import { ReplayRecorder } from './replay/replayRecorder';
import type { ReplayLog } from './replay/replayTypes';

export interface MatchOutcome {
  winner: TeamIndex | null;
  /** Damage taken by the human team (team 0) this match. */
  playerTeamDamage: number;
  final: MatchState;
  /** The recording of a local match for a shareable replay; null online and when watching a replay. */
  replay: ReplayLog | null;
}

export interface SessionDeps {
  renderer: SceneRenderer;
  hudParent: HTMLElement;
  audio: GameAudio;
  touch: TouchControls | null;
  /** The connection for an online duel, or null for a local match. */
  net: MatchNet | null;
  /** The recorded inputs when watching a replay, or null for a fight played live. */
  replay: ReplayInputs | null;
  /** Rules that wrap every tick (Training), or null for the normal simulation step; such a match is not recorded. */
  rules: MatchRules | null;
  /** Strength of flashes, shake, slow motion and the knockout replay (full or reduced motion). */
  motion: Readonly<MotionEffects>;
  /** True while the Subtitles setting is on; read on every call-out, so a change in the pause menu counts at once. */
  subtitles: () => boolean;
}

/** Floor marker shape of each local player; Player 2's differs from Player 1's by shape as well as colour. */
const PLAYER_MARKER_SHAPE: Readonly<Record<PlayerId, MarkerShape>> = { [PlayerId.One]: MarkerShape.Triangle, [PlayerId.Two]: MarkerShape.Diamond };
const MAX_CATCH_UP_STEPS = 5;
const INTRO_SECONDS = 2.2;
const OUTRO_SECONDS = 2.6;
/** Pause on the knockout before the replay starts. */
const KO_PAUSE_SECONDS = 0.9;
/** Impact freeze after a landed punch or kick, seconds: the whole fight holds for a beat so the hit reads (offline only). */
const HIT_FREEZE_SECONDS = 0.07;
/** Normal arena light, used outside the fight itself (intro, knockout outro, result screen). */
const FULL_LIGHT = 1;
/** Seconds between measurements of the screen areas the HUD and touch buttons cover. */
const INSETS_EVERY_SECONDS = 1;
const AWAY_BANNER = 'OPPONENT AWAY';
const BACK_BANNER = 'FIGHT!';
const PLAYERS: readonly PlayerId[] = [PlayerId.One, PlayerId.Two];
/** Online, only Player 1 plays on this device; every other human plays on their own. */
const ONLINE_LOCAL_PLAYERS: readonly PlayerId[] = [PlayerId.One];
/** Remote controls of a frame without simulation steps, or of a local match. */
const NO_REMOTE_FRAMES: ReadonlyMap<string, ControlFrame> = new Map();

export class MatchSession {
  private state: MatchState;
  private prev: MatchState;
  private readonly view: MatchView;
  private readonly hud: Hud;
  private readonly captions: CaptionView;
  private readonly superFlash: SuperFlash;
  private captionQueue: CaptionQueue = NO_CAPTIONS;
  private readonly clock = new FixedStepClock(TICK_SECONDS, MAX_CATCH_UP_STEPS);
  /** Records a local fight for sharing; null online and in a replay. */
  private readonly recorder: ReplayRecorder | null;
  private readonly live: LiveInputs;
  /** Local controls kept between ticks: a display faster than the tick rate polls frames that run no tick. */
  private readonly pending = new PendingFrames();
  private assignment: Map<PlayerId, string>;
  private time = 0;
  private slowmo = 0;
  /** Seconds of impact freeze left; the simulation clock does not advance while it runs. */
  private freeze = 0;
  private outro = -1;
  /** Recent states for the knockout replay, oldest first. */
  private history: MatchState[] = [];
  /** Seconds left before the replay starts, seconds into the replay (-1 when not replaying), last replayed index. */
  private replayWait = 0;
  private replayAt = -1;
  private replayShown = -1;
  private started = false;
  private readonly twist: Twist;
  private finished = false;
  /** True while an online fight is held because the other player's page is hidden. */
  private held = false;
  /** Seconds until the covered screen areas are measured again; 0 measures on the next frame. */
  private insetsIn = 0;
  /** Online: every human's slot and its marker colour, fixed for the match; null offline, where markers follow swaps. */
  private readonly onlineOwners: ReadonlyMap<string, PlayerId> | null;
  paused = false;
  /** Multiplier for the time each rendered frame advances the match (replay speed); 1 for live play. */
  speed = 1;

  constructor(plan: MatchPlan, private readonly deps: SessionDeps, private readonly onEnd: (o: MatchOutcome) => void, private readonly onPause: () => void) {
    this.state = createMatch(buildMatchSetup(plan));
    this.twist = plan.twist;
    this.prev = this.state;
    this.recorder = deps.net || deps.replay || deps.rules ? null : new ReplayRecorder(plan);
    this.live = new LiveInputs(cpuLevels(plan), plan.seed, this.recorder);
    this.assignment = initialAssignment(plan);
    this.onlineOwners = deps.net ? playerSlotMap(plan) : null;
    this.view = new MatchView(deps.renderer, this.state, plan.arena, deps.motion);
    this.hud = new Hud(deps.hudParent, this.state);
    this.captions = new CaptionView(this.hud.root);
    this.superFlash = new SuperFlash(this.hud.root, deps.motion.flash);
    this.refreshMarkers();
    this.view.setIntro(true, INTRO_SECONDS);
    deps.audio.playTrack(ARENA_TRACKS[plan.arena]);
    this.hud.announce(plan.banner ?? 'READY?', plan.banner !== null, false);
  }

  private refreshMarkers(): void {
    const markers = new Map<string, PlayerMarker>();
    const css = new Map<string, PlayerMark>();
    const owners = this.onlineOwners ?? new Map([...this.assignment].map(([player, slot]) => [slot, player]));
    for (const [slot, player] of owners) {
      markers.set(slot, { color: PLAYER_COLORS[player].hex, shape: PLAYER_MARKER_SHAPE[player] });
      css.set(slot, PLAYER_COLORS[player]);
    }
    this.view.setMarkers(markers);
    this.hud.setPlayers(css);
  }

  /**
   * One input per fighter: local players' frames (online only Player 1, since guests play on their own devices), then
   * the guests' remote frames by slot, then the CPU for everyone else. Presses count only on the frame's first step.
   * A replay ignores the controllers and reads the recording.
   */
  private inputsFor(frames: Readonly<Record<PlayerId, ControlFrame>>, remote: ReadonlyMap<string, ControlFrame>, first: boolean): FighterInput[] {
    if (this.deps.replay) return this.deps.replay.inputs(this.state);
    const bySlot = framesBySlot(this.assignment, frames, this.online ? ONLINE_LOCAL_PLAYERS : PLAYERS, remote);
    return this.live.inputs(this.state, bySlot, first);
  }

  private updateAssignments(frames: Readonly<Record<PlayerId, ControlFrame>>): void {
    let changed = false;
    for (const player of PLAYERS) {
      const before = this.assignment.get(player);
      this.assignment = updateAssignment(this.assignment, this.state.fighters, player, frames[player].swap);
      if (this.assignment.get(player) !== before) changed = true;
    }
    if (changed) this.refreshMarkers();
  }

  /** Flashes the screen edge in the colour of the team whose fighter just started a super. */
  private flashSuper(state: Readonly<MatchState>, attacker: string): void {
    const f = state.fighters.find((x) => x.slotId === attacker);
    if (f) this.superFlash.play(teamMarker(f.team).css);
  }

  private announceEvents(state: Readonly<MatchState>): void {
    const ringOut = state.events.some((e) => e.kind === 'ringOut');
    for (const e of state.events) {
      if (e.kind === 'swing' && e.move === 'finisher') this.flashSuper(state, e.attacker);
      const callout = calloutFor(state, e);
      if (callout) {
        this.hud.announce(callout.banner, true, false);
        if (this.deps.subtitles()) this.captionQueue = pushCaption(this.captionQueue, callout.caption);
      } else if (e.kind === 'hit' && e.move === 'finisher') {
        this.slowmo = this.deps.motion.slowMotionSeconds;
      } else if (e.kind === 'hit' && !this.deps.net) {
        this.freeze = HIT_FREEZE_SECONDS;
      } else if (e.kind === 'tauntDone' && playerSlots(this.assignment).has(e.fighter) && e.meter > 0) {
        this.hud.announce('+POWER', true, false);
      } else if (e.kind === 'ringOut') {
        this.hud.announce('RING OUT!', false, false);
      } else if (e.kind === 'matchOver') {
        this.hud.announce(e.reason === EndReason.KnockOut ? (ringOut ? 'RING OUT!' : 'K.O.!') : 'TIME!', false, true);
        this.outro = OUTRO_SECONDS;
        if (e.reason === EndReason.KnockOut && this.deps.motion.knockoutReplay) this.replayWait = KO_PAUSE_SECONDS;
      }
    }
  }

  /** True for an online duel, which never stops for the pause menu. */
  get online(): boolean {
    return this.deps.net !== null;
  }

  /** True while watching a shared replay, whose inputs are not the local player's. */
  get watchingReplay(): boolean {
    return this.deps.replay !== null;
  }

  private apply(next: MatchState): void {
    this.prev = this.state;
    this.state = next;
    this.history = pushCapped(this.history, next, REPLAY_TICKS);
    this.view.handleEvents(next.events, next);
    this.deps.audio.playEvents(next.events);
    this.announceEvents(next);
  }

  /** Shows or clears the away banner when the other player's page hides or returns; true while it is hidden. */
  private holdForAway(net: MatchNet | null): boolean {
    const away = net?.peerAway ?? false;
    if (away !== this.held) {
      this.held = away;
      this.hud.announce(away ? AWAY_BANNER : BACK_BANNER, false, away);
    }
    return away;
  }

  private simulate(dt: number, polled: Readonly<Record<PlayerId, ControlFrame>>): number {
    if (this.holdForAway(this.deps.net) && this.deps.net?.role === NetRole.Host) return 1;
    if (this.freeze > 0 && !this.deps.net) {
      /** Presses made during the freeze are kept and land on the next step, like any frame between two ticks. */
      this.pending.push(polled);
      this.freeze -= dt;
      return 1;
    }
    const scale = this.slowMotionScale();
    this.slowmo = Math.max(0, this.slowmo - dt);
    const plan = this.clock.advance(dt * scale);
    const net = this.deps.net;
    if (net?.role === NetRole.Guest) {
      net.sendFrame(polled[PlayerId.One]);
      for (const s of net.takeStates(plan.steps)) this.apply(s);
      return plan.alpha;
    }
    this.pending.push(polled);
    if (plan.steps === 0) return plan.alpha;
    const frames = this.pending.take();
    const remote = net ? net.takeRemoteFrames() : NO_REMOTE_FRAMES;
    for (let i = 0; i < plan.steps && this.state.phase === MatchPhase.Fighting; i += 1) {
      if (i === 0 && !net && !this.deps.replay) this.updateAssignments(frames);
      const inputs = this.inputsFor(frames, remote, i === 0);
      this.apply(this.deps.rules ? this.deps.rules.step(this.state, inputs) : stepMatch(this.state, inputs));
      net?.publish(this.state);
    }
    return plan.alpha;
  }

  /** The time scale right now: the motion setting's slow-motion scale while slow motion runs, else 1. */
  private slowMotionScale(): number {
    return this.slowmo > 0 ? this.deps.motion.slowMotionScale : 1;
  }

  /** Tells the camera which screen areas the HUD and touch buttons cover, once a second (they move on resize). */
  private measureInsets(dt: number): void {
    this.insetsIn -= dt;
    if (this.insetsIn > 0) return;
    this.insetsIn = INSETS_EVERY_SECONDS;
    const controls = this.deps.touch?.coveredRect() ?? null;
    this.view.setInsets(screenInsets(window.innerWidth, window.innerHeight, this.hud.bottomEdge(), this.hud.floorEdge(), controls));
  }

  /** Advances the session by one rendered frame of frameDt seconds, scaled by speed. */
  frame(frameDt: number, frames: Readonly<Record<PlayerId, ControlFrame>>): void {
    if (this.finished) return;
    const dt = frameDt * this.speed;
    this.measureInsets(dt);
    if (PLAYERS.some((p) => frames[p].pause) && !this.paused && this.outro < 0) {
      this.paused = true;
      this.onPause();
    }
    if (this.paused && !this.online) {
      this.view.render(this.prev, this.state, 1, this.time, 0);
      return;
    }
    this.time += dt;
    this.updateCaptions(dt);
    let alpha = 1;
    if (!this.started) {
      if (this.time >= INTRO_SECONDS) {
        this.started = true;
        this.view.setIntro(false, INTRO_SECONDS);
        this.hud.announce('FIGHT!', false, false);
      }
    } else if (this.state.phase === MatchPhase.Fighting) {
      alpha = this.simulate(dt, frames);
    } else if (this.stepOutro(dt, frames)) {
      this.view.setLight(FULL_LIGHT);
      return;
    } else {
      this.prev = this.state;
    }
    this.deps.audio.setIntensity(musicIntensity(this.state, this.started));
    const fighting = this.started && this.state.phase === MatchPhase.Fighting;
    this.view.setLight(fighting ? blackoutLight(this.twist, this.time) : FULL_LIGHT);
    this.view.render(this.prev, this.state, alpha, this.time, dt * this.slowMotionScale());
    this.updateHud(this.state);
  }

  /** Ages the subtitle captions by dt seconds and draws the ones still showing. */
  private updateCaptions(dt: number): void {
    this.captionQueue = tickCaptions(this.captionQueue, dt);
    this.captions.render(captionTexts(this.captionQueue));
  }

  /** After the match: the pause before the replay, the replay itself, then the outro. True when a replay frame was drawn. */
  private stepOutro(dt: number, frames: Readonly<Record<PlayerId, ControlFrame>>): boolean {
    if (this.replayWait > 0) {
      this.replayWait -= dt;
      if (this.replayWait <= 0 && this.history.length > 1) this.startReplay();
      return false;
    }
    if (this.replayAt >= 0) return this.stepReplay(dt, frames);
    this.outro -= dt;
    if (this.outro <= 0) this.finish();
    return false;
  }

  private startReplay(): void {
    this.replayAt = 0;
    this.replayShown = -1;
    this.view.clearMoods();
    this.hud.announce('REPLAY', true, true);
  }

  /** Plays the buffered fight back in slow motion; any attack button skips it. */
  private stepReplay(dt: number, frames: Readonly<Record<PlayerId, ControlFrame>>): boolean {
    this.replayAt += dt;
    const skip = PLAYERS.some((p) => frames[p].punch || frames[p].kick || frames[p].special);
    const index = replayIndex(this.replayAt, this.history.length);
    if (index < 0 || skip) {
      this.endReplay();
      return false;
    }
    for (let i = this.replayShown + 1; i <= index; i += 1) {
      this.view.handleEvents(this.history[i].events, this.history[i]);
      this.deps.audio.playEvents(this.history[i].events);
    }
    this.replayShown = index;
    const before = this.history[Math.max(0, index - 1)];
    this.view.render(before, this.history[index], 1, this.time, dt * REPLAY_SPEED);
    this.updateHud(this.history[index]);
    return true;
  }

  private endReplay(): void {
    this.replayAt = -1;
    const ending = this.state.events.filter((e) => e.kind === 'matchOver');
    this.view.handleEvents(ending, this.state);
    this.hud.announce('K.O.!', false, true);
  }

  /** Refreshes the HUD and touch buttons from a state: the live one, or the frame being replayed. */
  private updateHud(shown: Readonly<MatchState>): void {
    const focus = this.assignment.get(PlayerId.One) ?? null;
    this.hud.update(shown, focus);
    const f = shown.fighters.find((x) => x.slotId === focus);
    const mates = f ? shown.fighters.filter((x) => x.team === f.team && isAlive(x)).length : 0;
    this.deps.touch?.setState(!!f && f.meter >= METER_MAX, !!f && f.specialCooldown === 0, mates > 1);
  }

  private finish(): void {
    this.finished = true;
    const damage = this.state.fighters.filter((f) => f.team === 0).reduce((sum, f) => sum + f.damageTaken, 0);
    const replay = this.recorder?.finish(this.state) ?? null;
    this.onEnd({ winner: this.state.winner, playerTeamDamage: damage, final: this.state, replay });
  }

  resume(): void {
    this.paused = false;
  }

  dispose(): void {
    this.view.dispose();
    this.hud.dispose();
  }
}
