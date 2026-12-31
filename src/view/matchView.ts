/**
 * The 3D side of a match: builds the arena and one FighterView per fighter, renders interpolated states,
 * draws thrown projectiles, and turns fight events into effects (sparks, impact stars, skid dust, head wobble,
 * camera shake, quake shockwaves and rush trails) and directed camera shots (cameraDirector.ts: the intro close-ups,
 * the super push-in and the winners' orbit).
 * It owns nothing of the simulation; the match session feeds it states and events every frame.
 * Floor rings take each team's colour and shape from the shared team markers; flashes, shake and zoom are scaled by the
 * match's motion effects (the Reduced motion setting).
 */
import * as THREE from 'three';
import type { MotionEffects } from '../core/motionEffects';
import { teamMarker } from '../core/teamMarkers';
import type { SceneRenderer } from './sceneRenderer';
import { ActionKind, MatchPhase, type FightEvent, type FighterState, type MatchState } from '../fight/fightTypes';
import { isAlive } from '../fight/matchQueries';
import { familyOf, FINISHERS, isActiveFrame, MoveFamily, MoveKind } from '../fight/moves';
import { creditFor, toneOf } from '../roster/credits';
import { fighterById } from '../roster/roster';
import { FinisherStyle } from '../roster/signatureTypes';
import { ARENA_STYLES, type ArenaKind } from './arenaKinds';
import { buildArena, disposeArena, type ArenaScene } from './arenaModels';
import { DirectorCues, scaleShot, type FloorPoint } from './cameraDirector';
import { CameraRig } from './cameraRig';
import type { ScreenInsets } from './screenInsets';
import { faceTexture } from './faceTextures';
import { FighterView } from './fighterView';
import { BurstKind, HitEffects } from './hitEffects';
import { SparkStars } from './sparkStars';
import { CHEST_HEIGHT, CROWD_DISTANCE, starHeight, starRadius } from './starPlacement';
import { Mood } from './poseLogic';
import { ProjectileView } from './projectileView';
import { ExtrasView } from './extrasView';
import { HAZARD_SOURCE } from '../fight/hazards';
import { useArenaEnvironment } from './renderLook';
import { contactShadeScale } from './contactStrength';
import { spreadCards } from './cardSpread';
import { fightFocus } from './crowdMotion';
import type { PlayerMarker } from './playerMarker';

/** Scratch vectors for the head-card spread. */
const screenRight = new THREE.Vector3();
const headPoint = new THREE.Vector3();
const HIT_HEIGHT = 1.4;
/** Impact stars are pulled back toward the hitter; their height and size come from starPlacement.ts. */
const STAR_PULLBACK = 0.3;
/** Star size by move family. */
const STAR_SIZE: Readonly<Record<MoveFamily, number>> = { [MoveFamily.Punch]: 1, [MoveFamily.Kick]: 1.2, [MoveFamily.Finisher]: 1.7, [MoveFamily.Item]: 1.1 };
const FLOOR_HEIGHT = 0.1;
/** A hit kicks dust up from the floor this far behind the defender's feet, meters, where it skids back. */
const SKID_BEHIND = 0.25;
/** Hit reactions by move family, so directional moves land like the punch or kick they grew from. */
const HIT_WOBBLE: Readonly<Record<MoveFamily, number>> = { [MoveFamily.Punch]: 4, [MoveFamily.Kick]: 6, [MoveFamily.Finisher]: 10, [MoveFamily.Item]: 6 };
const HIT_SHAKE: Readonly<Record<MoveFamily, number>> = { [MoveFamily.Punch]: 0.05, [MoveFamily.Kick]: 0.12, [MoveFamily.Finisher]: 0.45, [MoveFamily.Item]: 0.15 };
const HIT_BURST: Readonly<Record<MoveFamily, BurstKind>> = {
  [MoveFamily.Punch]: BurstKind.Punch, [MoveFamily.Kick]: BurstKind.Kick, [MoveFamily.Finisher]: BurstKind.Finisher,
  [MoveFamily.Item]: BurstKind.Kick,
};
const KO_SHAKE = 0.3;
/** How much a landed hit and a knockout excite the crowd. */
const HIT_CHEER = 0.35;
const KO_CHEER = 1;
const QUAKE_SHAKE = 0.5;
/** Ambient light never drops below this, so fighters stay faintly visible in a blackout. */
const MIN_AMBIENT = 0.15;
/** Normal light level, restored when the match ends. */
const FULL_LIGHT = 1;
/** A rush drops a dust puff every this many ticks. */
const TRAIL_EVERY = 3;

export class MatchView {
  private readonly arena: ArenaScene;
  private readonly fighters = new Map<string, FighterView>();
  private readonly effects: HitEffects;
  private readonly stars: SparkStars;
  private readonly camera: CameraRig;
  private readonly projectiles: ProjectileView;
  private readonly extras: ExtrasView;
  /** Fighters hit by a finisher during the tick being handled, so their knockout can launch them. */
  private readonly finisherTargets = new Set<string>();
  private readonly cues = new DirectorCues();
  private time = 0;
  private firstFrame = true;

  constructor(private readonly view: SceneRenderer, state: Readonly<MatchState>, arena: ArenaKind, private readonly motion: Readonly<MotionEffects>) {
    useArenaEnvironment(view, ARENA_STYLES[arena].environment);
    this.arena = buildArena(arena);
    view.scene.add(this.arena.group);
    for (const f of state.fighters) {
      const def = fighterById(f.fighterId);
      const fv = new FighterView(def, toneOf(def.id), faceTexture(def.id), creditFor(def.id), teamMarker(f.team), f.profile.sizeScale);
      (fv.rig.shadow.material as THREE.MeshBasicMaterial).opacity = contactShadeScale(arena);
      this.fighters.set(f.slotId, fv);
      view.scene.add(fv.rig.root);
    }
    this.effects = new HitEffects(view.scene);
    this.stars = new SparkStars(view.scene);
    this.extras = new ExtrasView(view.scene);
    this.projectiles = new ProjectileView(view.scene, new Map(state.fighters.map((f) => [f.slotId, fighterById(f.fighterId)])));
    this.camera = new CameraRig(view.camera);
  }

  /** Screen areas covered by the HUD and touch buttons; the camera keeps the fighters out of them. */
  setInsets(insets: Readonly<ScreenInsets>): void {
    this.camera.setInsets(insets);
  }

  /** Sets the arena light level (0 dark .. 1 normal) for the Blackout twist. */
  setLight(level: number): void {
    this.view.setLightLevels(level, Math.max(level, MIN_AMBIENT), 0);
  }

  /** Clears every fighter's end-of-match mood, before a replay shows the fight again. */
  clearMoods(): void {
    for (const fv of this.fighters.values()) fv.setMood(Mood.None);
    this.cues.clearEnding();
  }

  /** Turns every fighter's intro gesture on for an intro of `seconds`, with a close-up on each fighter, or off. */
  setIntro(on: boolean, seconds: number): void {
    for (const fv of this.fighters.values()) fv.setIntro(on);
    if (on) this.cues.cueIntro(this.time, seconds, [...this.fighters.keys()]);
    else this.cues.endIntro();
  }

  /** Marks player-controlled fighters with a floor marker of the player's colour and shape. */
  setMarkers(markers: ReadonlyMap<string, Readonly<PlayerMarker>>): void {
    for (const [slot, fv] of this.fighters) fv.setMarker(markers.get(slot) ?? null);
  }

  /** Nudges stacked head cards apart across the screen so a clinch still shows two faces. */
  private spreadHeads(cameraQuat: THREE.Quaternion): void {
    const views = [...this.fighters.values()];
    screenRight.set(1, 0, 0).applyQuaternion(cameraQuat);
    const across = views.map((v) => v.rig.head.getWorldPosition(headPoint).dot(screenRight));
    spreadCards(across).forEach((dx, i) => views[i].setCardNudge(dx));
  }

  render(prev: Readonly<MatchState>, cur: Readonly<MatchState>, alpha: number, time: number, dt: number): void {
    const living = cur.fighters.filter(isAlive);
    const framed = cur.phase === MatchPhase.Over || living.length === 0 ? cur.fighters : living;
    const positions = new Map<string, FloorPoint>(cur.fighters.map((f) => [f.slotId, { x: f.x, z: f.z }]));
    this.camera.direct(scaleShot(this.cues.shotAt(time, positions), this.motion.zoom));
    this.camera.update(framed, dt, this.firstFrame);
    const cameraQuat = this.view.camera.quaternion;
    cur.fighters.forEach((f, i) => this.fighters.get(f.slotId)?.update(prev.fighters[i] ?? f, f, alpha, time, dt, cameraQuat));
    this.spreadHeads(cameraQuat);
    this.firstFrame = false;
    this.effects.update(dt);
    this.stars.update(dt, cameraQuat);
    this.projectiles.update(prev.projectiles, cur.projectiles, alpha, time);
    this.extras.update(cur.items, cur.hazards, time);
    this.arena.animate(time, fightFocus(framed));
    this.time = time;
    this.view.render(dt);
  }

  handleEvents(events: readonly FightEvent[], state: Readonly<MatchState>): void {
    const bySlot = new Map(state.fighters.map((f) => [f.slotId, f]));
    this.finisherTargets.clear();
    for (const e of events) if (e.kind === 'hit' && e.move === MoveKind.Finisher) this.finisherTargets.add(e.target);
    for (const e of events) this.handleEvent(e, bySlot);
    for (const f of state.fighters) this.styleEffects(f);
  }

  /** Shakes the camera by amount, scaled by the motion setting. */
  private shake(amount: number): void {
    if (this.motion.shake > 0) this.camera.addShake(amount * this.motion.shake);
  }

  /** Per-tick finisher effects: the quake's floor shockwave and the dust a rush kicks up. */
  private styleEffects(f: Readonly<FighterState>): void {
    if (f.action.kind !== ActionKind.Attack || f.action.move !== MoveKind.Finisher) return;
    const style = f.profile.finisher;
    if (style === FinisherStyle.Quake && f.action.frame === FINISHERS[style].startup) {
      this.effects.burst(BurstKind.Shockwave, f.x, FLOOR_HEIGHT, f.z);
      this.shake(QUAKE_SHAKE);
    } else if (style === FinisherStyle.Rush && isActiveFrame(FINISHERS[style], f.action.frame) && f.action.frame % TRAIL_EVERY === 0) {
      this.effects.burst(BurstKind.Trail, f.x, FLOOR_HEIGHT, f.z);
    }
  }

  private handleEvent(e: FightEvent, bySlot: ReadonlyMap<string, FighterState>): void {
    if (e.kind === 'hit') {
      const attacker = bySlot.get(e.attacker);
      const target = bySlot.get(e.target);
      if (attacker && target) {
        const len = Math.hypot(target.x - attacker.x, target.z - attacker.z) || 1;
        const dx = (target.x - attacker.x) / len;
        const dz = (target.z - attacker.z) / len;
        this.fighters.get(e.target)?.hit(dx, dz, HIT_WOBBLE[familyOf(e.move)], this.motion.flash);
        const sx = e.x - dx * STAR_PULLBACK;
        const sz = e.z - dz * STAR_PULLBACK;
        const radius = starRadius(STAR_SIZE[familyOf(e.move)], this.stars.liveNear(sx, sz, CROWD_DISTANCE));
        this.stars.pop(sx, starHeight(radius), sz, teamMarker(attacker.team).hex, radius);
        this.effects.burst(BurstKind.Skid, target.x + dx * SKID_BEHIND, FLOOR_HEIGHT, target.z + dz * SKID_BEHIND);
      }
      this.effects.burst(HIT_BURST[familyOf(e.move)], e.x, CHEST_HEIGHT, e.z);
      this.shake(HIT_SHAKE[familyOf(e.move)]);
      this.arena.excite(HIT_CHEER);
    } else if (e.kind === 'block') {
      this.effects.burst(BurstKind.Block, e.x, HIT_HEIGHT, e.z);
    } else if (e.kind === 'guardBreak') {
      const t = bySlot.get(e.target);
      if (t) this.effects.burst(BurstKind.GuardBreak, t.x, HIT_HEIGHT, t.z);
    } else if (e.kind === 'swing' && e.move === MoveKind.Finisher) {
      this.cues.cueSuper(this.time, e.attacker);
    } else if (e.kind === 'matchOver') {
      const winners = [...bySlot.values()].filter((f) => e.winner !== null && f.team === e.winner).map((f) => f.slotId);
      if (winners.length > 0) this.cues.cueVictory(this.time, winners);
      for (const [slot, fv] of this.fighters) {
        const team = bySlot.get(slot)?.team;
        fv.setMood(e.winner === null ? Mood.Lose : team === e.winner ? Mood.Win : Mood.Lose);
      }
    } else if (e.kind === 'ko' || e.kind === 'knockdown') {
      const t = bySlot.get(e.target);
      if (t) this.effects.burst(BurstKind.Dust, t.x, FLOOR_HEIGHT, t.z);
      if (e.kind === 'ko') {
        this.shake(KO_SHAKE);
        this.arena.excite(KO_CHEER);
        if (e.by === HAZARD_SOURCE || this.finisherTargets.has(e.target)) this.fighters.get(e.target)?.launch(this.time);
      }
    } else if (e.kind === 'crash') {
      this.effects.burst(BurstKind.Shockwave, e.x, FLOOR_HEIGHT, e.z);
      this.shake(QUAKE_SHAKE);
      this.extras.land(e.x, e.z, this.time);
    } else if (e.kind === 'ringOut') {
      this.effects.burst(BurstKind.Dust, e.x, FLOOR_HEIGHT, e.z);
      this.shake(KO_SHAKE);
    } else if (e.kind === 'hazardHit') {
      this.effects.burst(BurstKind.Kick, e.x, HIT_HEIGHT, e.z);
    }
  }

  dispose(): void {
    this.view.scene.remove(this.arena.group);
    disposeArena(this.arena.group);
    for (const fv of this.fighters.values()) {
      this.view.scene.remove(fv.rig.root);
      fv.dispose();
    }
    this.effects.dispose();
    this.stars.dispose();
    this.projectiles.dispose();
    this.extras.dispose();
    this.setLight(FULL_LIGHT);
  }
}
