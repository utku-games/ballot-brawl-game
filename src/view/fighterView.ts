/**
 * Drives one fighter's model each frame: interpolated position, heading, procedural pose, head wobble, hit flash and
 * the photo head's facial expression.
 * The simulation state is read only; between ticks the position is blended so motion stays smooth above 60 Hz,
 * and the photo head always turns to face the camera so every face stays readable, even lying on the floor.
 * Hits squash the head, flash the body and make the face wince; knockouts close the eyes and circle stars overhead;
 * the match result makes winners grin and cheer and the losing side slump; big knockouts launch the fighter into the air;
 * a held item shows in the right hand, and a punch or kick stretches its limb at the hit (strikeStretch.ts).
 */
import * as THREE from 'three';
import { dampAngle, dampValue } from '@utku/engine';
import { ActionKind, type FighterState, type ItemKind } from '../fight/fightTypes';
import type { TeamMarker } from '../core/teamMarkers';
import type { FaceCredit } from '../roster/credits';
import type { FighterDef } from '../roster/rosterTypes';
import type { FinisherStyle, Gesture } from '../roster/signatureTypes';
import type { Expression } from './faceWarp';
import { partGeometry } from './bobbleheadParts';
import { buildFighterRig, MARKER_FRONT, setFall, type FighterRig } from './fighterModel';
import { MARKER_PART, type PlayerMarker } from './playerMarker';
import { kickSpring, RESTING_SPRING, stepSpring, type SpringState } from './headSpring';
import { computePose, launchArc, Mood, ringOutDrop, type Pose } from './poseLogic';
import { itemParts } from './extraParts';
import { limbStretch } from './strikeStretch';
import { attachParts, fixedColorMaterials, type MaterialSet } from './outfitMeshes';
import { Anchor } from './partSpec';

const TURN_RATE = 18;
const FLASH_DECAY = 6;
/** Hit flash: a warm white added at this strength at most, so the costume's colour and cloth still show through it. */
const FLASH_COLOR = new THREE.Color(0xfff0d8);
const FLASH_STRENGTH = 0.38;
/** Marker pulse: angular speed (radians per second) and size swing. */
const MARKER_SPIN = 3;
const MARKER_PULSE = 0.12;
const STEP_WOBBLE = 0.02;
const KO_RING_OPACITY = 0.15;
const RING_OPACITY = 0.85;
/** Seconds a wince lasts after a hit, and how fast expressions blend. */
const WINCE_SECONDS = 0.5;
const EXPRESSION_RATE = 10;
/** Expression strengths for the dizzy guard break and the sad face of the losing side. */
const DIZZY_KO = 0.6;
const LOSE_HURT = 0.45;
const SQUASH = 0.16;
const STAR_SPIN = 4;
/** Held items are drawn smaller than floor items so they fit the hand. */
const HELD_SCALE = 0.7;
/** A rung-out fighter is hidden once this far below the platform, meters. */
const RING_OUT_HIDE_DEPTH = 25;

const parentWorld = new THREE.Quaternion();
const wobble = new THREE.Quaternion();
const wobbleEuler = new THREE.Euler();

export class FighterView {
  readonly rig: FighterRig;
  private spring: SpringState = { ...RESTING_SPRING };
  private flash = 0;
  private heading = 0;
  private wince = 0;
  private expression: Expression = { hurt: 0, happy: 0, ko: 0 };
  private koStart = -1;
  private mood = Mood.None;
  private intro = false;
  private readonly style: FinisherStyle;
  private readonly gesture: Gesture;
  private launchStart = -1;
  private ringOutStart = -1;
  private held: { kind: ItemKind; group: THREE.Group; materials: MaterialSet } | null = null;

  /** team gives the floor ring's colour and shape. */
  constructor(def: FighterDef, tone: number, face: THREE.Texture, credit: FaceCredit, team: Readonly<TeamMarker>, sizeScale: number) {
    this.rig = buildFighterRig(def, tone, face, credit, team.hex, team.shape);
    this.style = def.signature.style;
    this.gesture = def.signature.gesture;
    this.rig.root.scale.setScalar(sizeScale);
  }

  /** Shows the player marker in the given colour and shape, or hides it for CPU fighters. */
  setMarker(mark: Readonly<PlayerMarker> | null): void {
    this.rig.marker.visible = mark !== null;
    if (mark === null) return;
    this.rig.markerMaterial.color.setHex(mark.color);
    this.rig.marker.geometry = partGeometry(MARKER_PART[mark.shape]);
  }

  /** Shifts the head card sideways across the screen (meters), to keep it from stacking on a neighbour's. */
  setCardNudge(dx: number): void {
    this.rig.card.mesh.position.x = dx;
  }

  /** Sends the fighter flying from a big knockout, starting now. */
  launch(time: number): void {
    this.launchStart = time;
  }

  /** Shows the item in the right hand, or nothing. */
  private showHeld(kind: ItemKind | null): void {
    if ((this.held?.kind ?? null) === kind) return;
    if (this.held) {
      this.rig.grip.remove(this.held.group);
      this.held.materials.dispose();
      this.held = null;
    }
    if (!kind) return;
    const group = new THREE.Group();
    group.scale.setScalar(HELD_SCALE);
    const materials = fixedColorMaterials();
    attachParts(itemParts(kind), new Map([[Anchor.Projectile, group]]), materials);
    this.rig.grip.add(group);
    this.held = { kind, group, materials };
  }

  /** Sets the end-of-match mood (win, lose or none). */
  setMood(mood: Mood): void {
    this.mood = mood;
    if (mood !== Mood.None) this.rig.marker.visible = false;
  }

  /** Turns the match-intro gesture on or off. */
  setIntro(on: boolean): void {
    this.intro = on;
  }

  /** Reacts to being hit from direction (dirX, dirZ) in world space; flash is the body flash's strength (1 full). */
  hit(dirX: number, dirZ: number, strength: number, flash: number): void {
    const cos = Math.cos(-this.heading);
    const sin = Math.sin(-this.heading);
    const localX = dirX * cos + dirZ * sin;
    const localZ = -dirX * sin + dirZ * cos;
    this.spring = kickSpring(this.spring, -localX * strength, localZ * strength);
    this.flash = flash;
    this.wince = WINCE_SECONDS;
  }

  /** Turns the head card to face the camera in world space, then adds the wobble and tilt on top. */
  private faceCamera(cameraQuat: THREE.Quaternion, tilt: number): void {
    const head = this.rig.head;
    this.rig.root.updateMatrixWorld(true);
    head.parent?.getWorldQuaternion(parentWorld);
    wobble.setFromEuler(wobbleEuler.set(this.spring.z, 0, this.spring.x + tilt));
    head.quaternion.copy(parentWorld.invert()).multiply(cameraQuat).multiply(wobble);
  }

  update(prev: Readonly<FighterState>, cur: Readonly<FighterState>, alpha: number, time: number, dt: number, cameraQuat: THREE.Quaternion): void {
    const root = this.rig.root;
    root.position.set(prev.x + (cur.x - prev.x) * alpha, 0, prev.z + (cur.z - prev.z) * alpha);
    this.heading = dampAngle(this.heading, Math.atan2(cur.facingX, cur.facingZ), TURN_RATE, dt);
    root.rotation.y = this.heading;
    this.rig.ring.rotation.y = -this.heading;
    const knockedOut = cur.action.kind === ActionKind.KnockedOut;
    if (knockedOut && this.koStart < 0) this.koStart = time;
    if (!knockedOut) {
      this.koStart = -1;
      this.launchStart = -1;
    }
    if (cur.ringedOut && this.ringOutStart < 0) this.ringOutStart = time;
    if (!cur.ringedOut) this.ringOutStart = -1;
    const flight = launchArc(this.launchStart < 0 ? -1 : time - this.launchStart);
    const drop = ringOutDrop(this.ringOutStart < 0 ? -1 : time - this.ringOutStart);
    root.position.y = flight.height - drop.depth;
    root.rotation.z = flight.spin + drop.spin;
    root.visible = drop.depth < RING_OUT_HIDE_DEPTH;
    this.showHeld(cur.holding);
    const pose = computePose({
      kind: cur.action.kind, frame: cur.action.frame, duration: cur.action.duration, move: cur.action.move,
      moving: cur.moving, time, mood: knockedOut ? Mood.None : this.mood, koSeconds: knockedOut ? time - this.koStart : -1,
      style: this.style, gesture: this.gesture, intro: this.intro,
    });
    this.applyPose(pose);
    const reach = limbStretch({ kind: cur.action.kind, move: cur.action.move, frame: cur.action.frame, style: this.style });
    this.rig.armR.scale.y = reach.armR;
    this.rig.legR.scale.y = reach.legR;
    if (cur.moving) this.spring = kickSpring(this.spring, Math.sin(time * 11) * STEP_WOBBLE, 0);
    this.spring = stepSpring(this.spring, dt);
    this.faceCamera(cameraQuat, pose.tilt);
    this.updateFace(cur, knockedOut, time, dt);
    this.updateFlash(dt);
    this.placeMarker(time);
    this.rig.ringMaterial.opacity = pose.fall >= 1 && knockedOut ? KO_RING_OPACITY : RING_OPACITY;
  }

  /** Keeps the floor marker on the camera side of the fighter whatever way it faces, pulsing gently. */
  private placeMarker(time: number): void {
    const heading = this.rig.root.rotation.y;
    this.rig.marker.position.x = -MARKER_FRONT * Math.sin(heading);
    this.rig.marker.position.z = MARKER_FRONT * Math.cos(heading);
    this.rig.marker.rotation.y = -heading;
    this.rig.marker.scale.setScalar(1 + MARKER_PULSE * Math.sin(time * MARKER_SPIN));
  }

  private applyPose(pose: Readonly<Pose>): void {
    this.rig.armL.rotation.x = -pose.armL;
    this.rig.armR.rotation.x = -pose.armR;
    this.rig.legL.rotation.x = -pose.legL;
    this.rig.legR.rotation.x = -pose.legR;
    this.rig.torso.rotation.x = pose.lean;
    setFall(this.rig, pose.fall);
    this.rig.body.rotation.x += pose.flip;
    this.rig.body.rotation.y = pose.spin;
    this.rig.body.position.y = pose.bob;
  }

  private updateFace(cur: Readonly<FighterState>, knockedOut: boolean, time: number, dt: number): void {
    this.wince = Math.max(0, this.wince - dt);
    const dizzy = cur.action.kind === ActionKind.GuardBroken;
    const winning = this.mood === Mood.Win && !knockedOut;
    const losing = this.mood === Mood.Lose && !knockedOut;
    const target: Expression = {
      hurt: Math.max(this.wince / WINCE_SECONDS, losing ? LOSE_HURT : 0, cur.action.kind === ActionKind.Hitstun ? 1 : 0),
      happy: winning ? 1 : 0,
      ko: knockedOut ? 1 : dizzy ? DIZZY_KO : 0,
    };
    this.expression = {
      hurt: dampValue(this.expression.hurt, target.hurt, EXPRESSION_RATE, dt),
      happy: dampValue(this.expression.happy, target.happy, EXPRESSION_RATE, dt),
      ko: dampValue(this.expression.ko, target.ko, EXPRESSION_RATE, dt),
    };
    this.rig.card.setExpression(this.expression);
    const squash = (this.wince / WINCE_SECONDS) * SQUASH;
    this.rig.card.mesh.scale.set(1 + squash, 1 - squash, 1);
    this.rig.stars.visible = knockedOut || dizzy;
    this.rig.stars.rotation.y = time * STAR_SPIN;
  }

  private updateFlash(dt: number): void {
    this.flash = Math.max(0, this.flash - FLASH_DECAY * dt);
    for (const m of this.rig.flashMaterials) m.emissive.copy(FLASH_COLOR).multiplyScalar(this.flash * FLASH_STRENGTH);
  }

  /** Frees the head card and this fighter's own materials; shared geometry stays for other fighters. */
  dispose(): void {
    this.showHeld(null);
    this.rig.card.dispose();
    this.rig.materials.dispose();
    for (const g of this.rig.ownGeometry) g.dispose();
  }
}
