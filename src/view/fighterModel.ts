/**
 * Assembles one bobblehead fighter: a body sized by the fighter's build, their outfit, neckwear, hat and hand prop,
 * and the photo sticker head.
 * It returns the pivots the animator drives (hips, torso, shoulders, head), the head card, the dizzy stars and the
 * fighter's own materials, which all flash on hits.
 * Costume shapes come from the pure part lists; hands and neck use the photo's measured skin tone, and the parts are then
 * merged into a few meshes (fighterMerge.ts) so each fighter costs a handful of draw calls.
 */
import * as THREE from 'three';
import type { FaceCredit } from '../roster/credits';
import type { FighterDef } from '../roster/rosterTypes';
import { TeamShape } from '../core/teamMarkers';
import { bodyGeometry, partGeometry, ringGeometry, type BodyPart } from './bobbleheadParts';
import { bodyDims, NECK_HEIGHT, torsoPivotHeight, type BodyDims } from './buildShapes';
import { HEAD_CARD_SIZE, HEAD_GRID, HeadCard } from './headCard';
import { headwearHeight, headwearParts } from './headwearParts';
import { neckwearParts } from './neckwearParts';
import { outfitLayout, type OutfitLayout } from './outfitParts';
import { suitCutDress } from './suitCuts';
import { mergeBody } from './fighterMerge';
import { fighterKit, type FighterKit } from './fighterKit';
import { addInkHull } from './inkHull';
import { addKitPiece } from './kitBody';
import { KitNode, kitPieces, rolePaints, SHADE_DARKEN, SHOE_COLOR, type KitPieces, type RolePaints } from './kitPlan';
import { attachParts, MaterialSet } from './outfitMeshes';
import { Anchor, ColorSlot, type Paint } from './partSpec';
import { skirtFold } from './poseLogic';
import { handY, propParts } from './propParts';
import { headFrame } from './silhouette';
import type { FighterMaterial } from './toonMaterials';

export interface FighterRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  card: HeadCard;
  stars: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  /** Centre of the right hand, where held items go. */
  grip: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  ring: THREE.Mesh;
  /** The player marker: a flat arrowhead on the floor in front of the fighter, kept on the camera side. */
  marker: THREE.Mesh;
  /** Soft contact shadow disc on the floor. */
  shadow: THREE.Mesh;
  /** Hip-height group holding skirts, folded flat when the fighter lies down. */
  skirt: THREE.Group;
  /** Hem radius of the widest skirt, 0 without one. */
  skirtRadius: number;
  materials: MaterialSet;
  flashMaterials: FighterMaterial[];
  /** Merged geometry only this fighter uses, freed with it. */
  ownGeometry: THREE.BufferGeometry[];
  ringMaterial: THREE.MeshBasicMaterial;
  markerMaterial: THREE.MeshBasicMaterial;
}

const RING_OPACITY = 0.6;
const RING_HEIGHT = 0.01;
/** The player marker lies on the floor this far in front of the fighter (toward the camera), meters. */
export const MARKER_FRONT = 0.78;
/** The marker and the shadow sit just above the ring and the floor, so they never z-fight. */
const MARKER_LIFT = 0.02;
const SHADOW_LIFT = 0.005;
/**
 * The contact shadow draws after the hit sparks and dust (the engine's particle pools draw at 4 and 5), so a hit's
 * glow at a fighter's feet cannot wash out the shadow that seats them; it stays depth-tested, so feet still cover it.
 */
const SHADOW_RENDER_ORDER = 6;
const SHOULDER_DROP = 0.1;
const HIP_GAP = 0.02;
const SHOE_LIFT = 0.05;
const SHOE_FORWARD = 0.05;
/** Height of the card centre above the neck pivot, as a fraction of the card size: the chin rests on the neck socket. */
const CARD_LIFT = 0.4;
const NECK_LIFT = 0.02;
/** The card sits just in front of the neck socket, so it reads as seated on it and the neck never pokes through the face. */
const CARD_FORWARD = 0.1;
const STAR_COUNT = 3;
const STAR_RADIUS = 0.32;
const STAR_HEIGHT = 0.5;
const STAR_COLOR = 0xffd23a;

interface Kit {
  def: FighterDef;
  dims: BodyDims;
  materials: MaterialSet;
  /** The sculpted kit with this fighter's pieces, or null for the primitive body. */
  sculpt: { kit: FighterKit; pieces: KitPieces; layout: OutfitLayout; shade: number } | null;
}

/** Hangs a sculpted piece on a pivot; `cloth` and `trim` colour its cloth and its cuffs, collars or lapels. */
function sculpted(kit: Readonly<Kit>, node: KitNode, parent: THREE.Object3D, offset: readonly [number, number, number], cloth: Paint, trim: Paint): void {
  if (!kit.sculpt) return;
  const paints: RolePaints = rolePaints({ cloth, trim, shirt: kit.sculpt.layout.kit.shirt, shade: kit.sculpt.shade });
  addKitPiece(kit.sculpt.kit, kit.def.look.build, kit.dims, kit.materials, { node, parent, offset, paints });
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function pivot(parent: THREE.Object3D, x: number, y: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  parent.add(g);
  return g;
}

function bodyPart(kit: Readonly<Kit>, name: BodyPart, paint: Paint, parent: THREE.Object3D): THREE.Mesh {
  return mesh(bodyGeometry(kit.def.look.build, kit.dims, name), kit.materials.get(paint), parent);
}

function buildStars(parent: THREE.Object3D, lift: number): THREE.Group {
  const stars = new THREE.Group();
  stars.position.y = HEAD_CARD_SIZE * (CARD_LIFT + STAR_HEIGHT) + lift;
  const material = new THREE.MeshBasicMaterial({ color: STAR_COLOR });
  for (let i = 0; i < STAR_COUNT; i += 1) {
    const a = (i / STAR_COUNT) * Math.PI * 2;
    const star = new THREE.Mesh(partGeometry('star'), material);
    star.position.set(Math.cos(a) * STAR_RADIUS, 0, Math.sin(a) * STAR_RADIUS);
    stars.add(star);
  }
  stars.visible = false;
  parent.add(stars);
  return stars;
}

function buildHead(kit: Readonly<Kit>, torso: THREE.Group, face: THREE.Texture, credit: FaceCredit): { head: THREE.Group; card: HeadCard; stars: THREE.Group } {
  const head = pivot(torso, 0, kit.dims.torsoHeight + NECK_HEIGHT);
  if (kit.sculpt) sculpted(kit, KitNode.Neck, head, [0, 0, 0], ColorSlot.Skin, ColorSlot.Skin);
  else bodyPart(kit, 'neck', ColorSlot.Skin, head).position.y = NECK_LIFT;
  const card = new HeadCard(face, credit.landmarks, credit.silhouette);
  card.mesh.position.set(0, HEAD_CARD_SIZE * CARD_LIFT, CARD_FORWARD);
  head.add(card.mesh);
  const frame = headFrame(credit.silhouette, credit.landmarks, HEAD_GRID, HEAD_CARD_SIZE);
  attachParts(headwearParts(kit.def.look.headwear, frame), new Map([[Anchor.Card, card.mesh]]), kit.materials);
  return { head, card, stars: buildStars(head, headwearHeight(kit.def.look.headwear)) };
}

function buildLeg(kit: Readonly<Kit>, body: THREE.Group, side: number, pants: Paint): THREE.Group {
  const hip = pivot(body, side * (kit.dims.hipWidth / 2 + HIP_GAP), kit.dims.legLength);
  if (kit.sculpt) {
    sculpted(kit, kit.sculpt.pieces.leg, hip, [0, 0, 0], pants, pants);
    sculpted(kit, kit.sculpt.pieces.foot, hip, [0, -kit.dims.legLength, 0], pants, pants);
    return hip;
  }
  bodyPart(kit, 'leg', pants, hip);
  bodyPart(kit, 'shoe', SHOE_COLOR, hip).position.set(0, -kit.dims.legLength + SHOE_LIFT, SHOE_FORWARD);
  return hip;
}

function buildArm(kit: Readonly<Kit>, torso: THREE.Group, side: number, sleeves: Paint, hand: boolean): { shoulder: THREE.Group; grip: THREE.Group } {
  const shoulder = pivot(torso, side * kit.dims.shoulderWidth, kit.dims.torsoHeight - SHOULDER_DROP);
  const grip = pivot(shoulder, 0, handY(kit.dims));
  if (kit.sculpt) {
    sculpted(kit, kit.sculpt.pieces.arm, shoulder, [0, 0, 0], sleeves, sleeves);
    if (hand) sculpted(kit, KitNode.Fist, grip, [0, -kit.dims.armLength - handY(kit.dims), 0], ColorSlot.Skin, ColorSlot.Skin);
    return { shoulder, grip };
  }
  bodyPart(kit, 'limb', sleeves, shoulder);
  if (hand) bodyPart(kit, 'hand', ColorSlot.Skin, grip);
  return { shoulder, grip };
}

function buildRingAndMarker(root: THREE.Group, teamColor: number, ringShape: TeamShape): Pick<FighterRig, 'ring' | 'marker' | 'ringMaterial' | 'markerMaterial' | 'shadow'> {
  const shadow = new THREE.Mesh(partGeometry('shadow'), new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, depthWrite: false }));
  shadow.position.y = SHADOW_LIFT;
  shadow.renderOrder = SHADOW_RENDER_ORDER;
  root.add(shadow);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: RING_OPACITY });
  const ring = new THREE.Mesh(ringGeometry(ringShape), ringMaterial);
  ring.position.y = RING_HEIGHT;
  root.add(ring);
  const markerMaterial = new THREE.MeshBasicMaterial({ color: teamColor });
  const marker = new THREE.Mesh(partGeometry('marker'), markerMaterial);
  marker.position.set(0, MARKER_LIFT, MARKER_FRONT);
  marker.visible = false;
  root.add(marker);
  return { ring, marker, ringMaterial, markerMaterial, shadow };
}

/** Ring shape when a caller names none (the dev lineup scene and model tests). */
export const DEFAULT_RING_SHAPE = TeamShape.Circle;

/** The outfit layout with the fighter's suit cut applied: its extra pieces on top, its shirt and sleeve paint if it sets them. */
function dressedLayout(def: FighterDef, dims: Readonly<BodyDims>): OutfitLayout {
  const base = outfitLayout(def.look.outfit, dims);
  const cut = suitCutDress(def.look.outfit, def.look.cut, dims);
  return {
    ...base,
    sleeves: cut.sleeves ?? base.sleeves,
    parts: [...base.parts, ...cut.parts],
    kit: { ...base.kit, shirt: cut.shirt ?? base.kit.shirt },
  };
}

/** Builds a fighter; teamColor and ringShape style the floor ring that marks the fighter's team. */
export function buildFighterRig(def: FighterDef, tone: number, face: THREE.Texture, credit: FaceCredit, teamColor: number,
  ringShape: TeamShape = DEFAULT_RING_SHAPE): FighterRig {
  const dims = bodyDims(def.look.build);
  const layout = dressedLayout(def, dims);
  const loaded = fighterKit();
  const shade = new THREE.Color(tone).multiplyScalar(SHADE_DARKEN).getHex();
  const sculpt = loaded ? { kit: loaded, pieces: kitPieces(layout.kit), layout, shade } : null;
  const kit: Kit = { def, dims, materials: new MaterialSet(def.look, tone), sculpt };
  const prop = propParts(def.look.prop, dims);
  const root = new THREE.Group();
  const body = pivot(root, 0, 0);
  const legL = buildLeg(kit, body, -1, layout.pants);
  const legR = buildLeg(kit, body, 1, layout.pants);
  const torso = pivot(body, 0, torsoPivotHeight(dims));
  if (sculpt) sculpted(kit, sculpt.pieces.torso, torso, [0, 0, 0], layout.torso, ColorSlot.MainDark);
  else bodyPart(kit, 'torso', layout.torso, torso);
  const left = buildArm(kit, torso, -1, layout.sleeves, !prop.hidesHand);
  const right = buildArm(kit, torso, 1, layout.sleeves, !prop.hidesHand);
  const skirt = pivot(body, 0, dims.legLength);
  const anchors = new Map<Anchor, THREE.Object3D>([
    [Anchor.Body, skirt], [Anchor.Torso, torso], [Anchor.ArmL, left.shoulder], [Anchor.ArmR, right.shoulder],
    [Anchor.LegL, legL], [Anchor.LegR, legR], [Anchor.HandR, right.grip],
  ]);
  const parts = [...layout.parts, ...(sculpt ? [] : layout.detail), ...neckwearParts(def.look.neckwear, dims), ...prop.parts];
  attachParts(parts, anchors, kit.materials);
  const skirtRadius = Math.max(0, ...parts.filter((p) => p.anchor === Anchor.Body).map((p) => p.size[0] / 2));
  const { head, card, stars } = buildHead(kit, torso, face, credit);
  const marks = buildRingAndMarker(root, teamColor, ringShape);
  const merged = mergeBody(root, new Set([marks.ring, marks.marker, marks.shadow]), kit.materials);
  for (const m of merged.meshes) if (m instanceof THREE.SkinnedMesh) addInkHull(m);
  return {
    root, body, torso, head, card, stars, armL: left.shoulder, armR: right.shoulder, grip: right.grip, legL, legR,
    ...marks, skirt, skirtRadius, materials: kit.materials, flashMaterials: kit.materials.all(),
    ownGeometry: merged.geometries,
  };
}

/** Tips the body over (fall 0 standing, 1 flat on its back) and folds any skirt so it rests on the floor. */
export function setFall(rig: FighterRig, fall: number): void {
  rig.body.rotation.x = (-fall * Math.PI) / 2;
  const fold = skirtFold(fall, rig.skirtRadius);
  rig.skirt.scale.z = fold.scale;
  rig.skirt.position.z = fold.lift;
}
