/**
 * Shared geometry for the bobblehead fighters: limbs, torso, neck, hands and shoes per build, plus marker, stars and
 * the floor ring in each team's shape (circle, square, triangle or diamond).
 * The photo head itself is a per-fighter card (headCard.ts) because its vertices animate expressions.
 * Body geometry is built once per build and reused by every fighter of that build; only materials differ per fighter.
 */
import * as THREE from 'three';
import { TeamShape } from '../core/teamMarkers';
import type { Build } from '../roster/lookTypes';
import type { BodyDims } from './buildShapes';

const CAPSULE_SEGMENTS = 6;
const RADIAL_SEGMENTS = 10;
const HAND_SCALE = 1.5;

export type BodyPart = 'limb' | 'leg' | 'torso' | 'neck' | 'hand' | 'shoe';
export type SharedPart = 'star' | 'marker' | 'shadow';

function buildBody(d: Readonly<BodyDims>): Record<BodyPart, THREE.BufferGeometry> {
  const limb = new THREE.CapsuleGeometry(d.limbRadius, d.armLength - d.limbRadius * 2, CAPSULE_SEGMENTS, RADIAL_SEGMENTS);
  limb.translate(0, -d.armLength / 2, 0);
  const leg = new THREE.CapsuleGeometry(d.legRadius, d.legLength - d.legRadius * 2, CAPSULE_SEGMENTS, RADIAL_SEGMENTS);
  leg.translate(0, -d.legLength / 2, 0);
  const torso = new THREE.CapsuleGeometry(d.torsoDepth / 2, d.torsoHeight - d.torsoDepth, CAPSULE_SEGMENTS, RADIAL_SEGMENTS);
  torso.scale(d.torsoWidth / d.torsoDepth, 1, 1);
  torso.translate(0, d.torsoHeight / 2, 0);
  return {
    limb,
    leg,
    torso,
    neck: new THREE.CylinderGeometry(0.09, 0.11, 0.22, RADIAL_SEGMENTS),
    hand: new THREE.SphereGeometry(d.limbRadius * HAND_SCALE, RADIAL_SEGMENTS, 8),
    shoe: new THREE.BoxGeometry(0.16, 0.1, 0.28),
  };
}

const bodies = new Map<Build, Record<BodyPart, THREE.BufferGeometry>>();

/** Body geometry for one build, built on first use and shared by every fighter of that build. */
export function bodyGeometry(build: Build, dims: Readonly<BodyDims>, name: BodyPart): THREE.BufferGeometry {
  let set = bodies.get(build);
  if (!set) {
    set = buildBody(dims);
    bodies.set(build, set);
  }
  return set[name];
}

/** The player marker: a small flat arrowhead lying on the floor in front of the ring, pointing at the fighter, meters. */
const MARKER_RADIUS = 0.1;
const MARKER_LENGTH = 0.2;
/** Height kept of the arrowhead's thickness, so it lies flat. */
const MARKER_FLATTEN = 0.3;
/** The soft contact shadow disc under each fighter, meters and segments. */
const SHADOW_RADIUS = 0.62;
const SHADOW_SEGMENTS = 24;

/** Darkness at the shadow disc's centre; it fades to nothing at the rim. */
const SHADOW_CORE_ALPHA = 0.5;
/** RGBA per vertex. */
const RGBA = 4;

/** A flat disc on the floor whose vertex alpha fades from the centre to the rim, for a soft blob shadow. */
function softDisc(): THREE.BufferGeometry {
  const disc = new THREE.CircleGeometry(SHADOW_RADIUS, SHADOW_SEGMENTS).rotateX(-Math.PI / 2);
  const count = disc.getAttribute('position').count;
  const colors = new Float32Array(count * RGBA);
  for (let i = 0; i < count; i += 1) colors[i * RGBA + RGBA - 1] = i === 0 ? SHADOW_CORE_ALPHA : 0;
  disc.setAttribute('color', new THREE.BufferAttribute(colors, RGBA));
  return disc;
}

let shared: Record<SharedPart, THREE.BufferGeometry> | null = null;

export function partGeometry(name: SharedPart): THREE.BufferGeometry {
  shared ??= {
    star: new THREE.OctahedronGeometry(0.07),
    marker: new THREE.ConeGeometry(MARKER_RADIUS, MARKER_LENGTH, 3).rotateX(-Math.PI / 2).scale(1, MARKER_FLATTEN, 1),
    shadow: softDisc(),
  };
  return shared[name];
}

/** Floor ring outline per team shape: polygon sides, start angle and a size factor so each shape reads at a similar size. */
interface RingOutline {
  sides: number;
  start: number;
  scale: number;
}

const RING_INNER = 0.47;
const RING_OUTER = 0.55;
const RING_OUTLINES: Readonly<Record<TeamShape, RingOutline>> = {
  [TeamShape.Circle]: { sides: 32, start: 0, scale: 1 },
  [TeamShape.Square]: { sides: 4, start: Math.PI / 4, scale: 1.15 },
  [TeamShape.Triangle]: { sides: 3, start: Math.PI / 2, scale: 1.3 },
  [TeamShape.Diamond]: { sides: 4, start: 0, scale: 1.2 },
};
const rings = new Map<TeamShape, THREE.BufferGeometry>();

/** The flat floor ring in a team's shape, built once per shape and shared. */
export function ringGeometry(shape: TeamShape): THREE.BufferGeometry {
  let ring = rings.get(shape);
  if (!ring) {
    const o = RING_OUTLINES[shape];
    ring = new THREE.RingGeometry(RING_INNER * o.scale, RING_OUTER * o.scale, o.sides, 1, o.start).rotateX(-Math.PI / 2);
    rings.set(shape, ring);
  }
  return ring;
}
