/**
 * Development-only lineup page: shows six of one category's twelve fighters side by side to check every costume.
 * The query string picks the category, which half of it (0 or 1) and a pose: idle, punch, ko, gesture (each fighter's
 * looping gesture), finisher (each fighter's finisher style at its first active frame) or move (any move kind frozen at
 * `frame`, for example ?pose=move&move=backflipKick&frame=12), all with match lighting.
 * It is served only by the dev server through lineup.html; production builds bundle index.html alone.
 */
import * as THREE from 'three';
import { createSessionRenderer } from '../view/sessionBackend';
import { pickSessionLook } from '../view/lookSession';
import { PlatformError } from '../core/errors';
import { creditFor, toneOf } from '../roster/credits';
import { fightersIn } from '../roster/roster';
import { Category } from '../roster/rosterTypes';
import { ARENA_FOR_CATEGORY, ARENA_STYLES } from '../view/arenaKinds';
import { buildArena } from '../view/arenaModels';
import { applyRenderLook, useArenaEnvironment } from '../view/renderLook';
import { faceTexture } from '../view/faceTextures';
import { buildFighterRig, setFall, type FighterRig } from '../view/fighterModel';
import { loadFighterKit } from '../view/fighterKit';
import { ActionKind } from '../fight/fightTypes';
import { FINISHERS, MoveKind } from '../fight/moves';
import type { FighterDef } from '../roster/rosterTypes';
import { gesturePose } from '../view/gesturePoses';
import { computePose, Mood, type Pose as JointPose } from '../view/poseLogic';
import { FIGHT_STANCE } from '../view/poseTypes';

const COLUMNS = 6;
const SPACING_X = 0.9;
/** Alternate figures stand this far back, so the tighter line reads as a group and wide costumes overlap cleanly, meters. */
const STAGGER_Z = 0.45;
/** A low camera close to the line, so the figures fill about half the frame height and the floor band stays short. */
const CAMERA_HEIGHT = 1.0;
const CAMERA_DISTANCE = 3.3;
const LOOK_HEIGHT = 1.0;
/** Idle lineup: every other figure holds its signature gesture this far in, and figures turn a little toward the middle. */
const GESTURE_HOLD_S = 0.6;
const TURN_IN = 0.22;
const TEAM_COLOR = 0x3a8dff;
const PUNCH_ARM = 1.45;
const MS_PER_SECOND = 1000;

enum Pose {
  Idle = 'idle',
  Punch = 'punch',
  Ko = 'ko',
  Gesture = 'gesture',
  Finisher = 'finisher',
  /** A chosen move (?move=) frozen at a chosen frame (?frame=). */
  Move = 'move',
}

/** The move and frame shown by the move view. */
interface MoveShot {
  move: MoveKind;
  frame: number;
}

/** Puts a computed joint pose on the rig, as FighterView does in a match. */
function setJoints(rig: FighterRig, p: Readonly<JointPose>): void {
  rig.armL.rotation.x = -p.armL;
  rig.armR.rotation.x = -p.armR;
  rig.legL.rotation.x = -p.legL;
  rig.legR.rotation.x = -p.legR;
  rig.torso.rotation.x = p.lean;
  setFall(rig, p.fall);
  rig.body.rotation.x += p.flip;
  rig.body.rotation.y = p.spin;
  rig.body.position.y = p.bob;
}

/** The animated pose for the gesture and finisher views, or null for the static ones. */
function livePose(def: FighterDef, pose: Pose, seconds: number, shot: Readonly<MoveShot>): JointPose | null {
  if (pose === Pose.Gesture) return gesturePose(def.signature.gesture, seconds);
  if (pose !== Pose.Finisher && pose !== Pose.Move) return null;
  const frame = pose === Pose.Move ? shot.frame : FINISHERS[def.signature.style].startup + 1;
  const move = pose === Pose.Move ? shot.move : MoveKind.Finisher;
  return computePose({
    kind: ActionKind.Attack, frame, duration: 0, move, moving: false, time: seconds, mood: Mood.None,
    koSeconds: -1, style: def.signature.style, gesture: def.signature.gesture, intro: false,
  });
}

function applyPose(rig: FighterRig, pose: Pose): void {
  if (pose === Pose.Punch) rig.armR.rotation.x = -PUNCH_ARM;
  if (pose === Pose.Ko) {
    setFall(rig, 1);
    rig.stars.visible = true;
  }
}

/** The idle lineup's stance for figure `index`: fighting stances, mirrored on alternate figures, between held signature gestures. */
function idleStance(def: FighterDef, index: number): JointPose {
  if (index % 2 === 1) return gesturePose(def.signature.gesture, GESTURE_HOLD_S);
  const stance = { ...FIGHT_STANCE };
  return index % 4 === 0 ? stance : { ...stance, armL: stance.armR, armR: stance.armL, legL: stance.legR, legR: stance.legL };
}

/** Turns a head card toward the camera, as the match view does every frame. */
function faceCamera(rig: FighterRig, cameraQuat: THREE.Quaternion): void {
  const parent = new THREE.Quaternion();
  rig.root.updateMatrixWorld(true);
  rig.head.parent?.getWorldQuaternion(parent);
  rig.head.quaternion.copy(parent.invert()).multiply(cameraQuat);
}

async function start(): Promise<void> {
  const container = document.getElementById('app');
  if (!container) throw new PlatformError('Missing #app element');
  const params = new URLSearchParams(window.location.search);
  const category = (params.get('category') as Category | null) ?? Category.Politicians;
  const pose = (params.get('pose') as Pose | null) ?? Pose.Idle;
  const half = Number(params.get('half') ?? '0');
  const shot: MoveShot = { move: (params.get('move') as MoveKind | null) ?? MoveKind.Punch, frame: Number(params.get('frame') ?? '0') };
  const view = await createSessionRenderer(container);
  const arena = ARENA_FOR_CATEGORY[category];
  applyRenderLook(view, pickSessionLook());
  useArenaEnvironment(view, ARENA_STYLES[arena].environment);
  view.scene.add(buildArena(arena).group);
  const defs = fightersIn(category).slice(half * COLUMNS, (half + 1) * COLUMNS);
  const rigs = fightersIn(category).slice(half * COLUMNS, (half + 1) * COLUMNS).map((def, i) => {
    const rig = buildFighterRig(def, toneOf(def.id), faceTexture(def.id), creditFor(def.id), TEAM_COLOR);
    rig.root.position.set((i - (COLUMNS - 1) / 2) * SPACING_X, 0, i % 2 === 1 ? -STAGGER_Z : 0);
    applyPose(rig, pose);
    if (pose === Pose.Idle) {
      setJoints(rig, idleStance(def, i));
      rig.root.rotation.y = -Math.sign(i - (COLUMNS - 1) / 2) * TURN_IN;
    }
    view.scene.add(rig.root);
    return rig;
  });
  view.camera.position.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE);
  view.camera.lookAt(0, LOOK_HEIGHT, 0);
  window.addEventListener('resize', () => view.resize());
  let last = performance.now();
  const startedAt = last;
  const frame = (now: number): void => {
    rigs.forEach((rig, i) => {
      const live = livePose(defs[i], pose, (now - startedAt) / MS_PER_SECOND, shot);
      if (live) setJoints(rig, live);
      faceCamera(rig, view.camera.quaternion);
    });
    view.render((now - last) / MS_PER_SECOND);
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void loadFighterKit().then(start);
