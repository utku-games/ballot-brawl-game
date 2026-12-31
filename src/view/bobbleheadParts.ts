/**
 * Shared geometry for the bobblehead fighters: limbs, torso, neck, hands and shoes per build, plus marker, stars and
 * the round floor ring, solid for team A and dashed for the other teams.
 * The photo head itself is a per-fighter card (headCard.ts) because its vertices animate expressions.
 * Body geometry is built once per build and reused by every fighter of that build; only materials differ per fighter.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TeamShape } from '../core/teamMarkers';
import type { Build } from '../roster/lookTypes';
import type { BodyDims } from './buildShapes';
import { blobAlpha, blobRingShares } from './blobShade';

const CAPSULE_SEGMENTS = 6;
const RADIAL_SEGMENTS = 10;
const HAND_SCALE = 1.5;

export type BodyPart = 'limb' | 'leg' | 'torso' | 'neck' | 'hand' | 'shoe';
export type SharedPart = 'star' | 'marker' | 'markerTwo' | 'shadow';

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

/**
 * The player marker: a small flat arrowhead lying on the floor in front of the ring, pointing at the fighter, meters.
 * Player 1's is a triangle and Player 2's a diamond (a four-sided point), so the two never differ by colour alone.
 */
const MARKER_RADIUS = 0.1;
const MARKER_LENGTH = 0.2;
/** Height kept of the arrowhead's thickness, so it lies flat. */
const MARKER_FLATTEN = 0.3;
/** Sides of Player 1's (triangle) and Player 2's (diamond) marker point. */
const MARKER_SIDES_ONE = 3;
const MARKER_SIDES_TWO = 4;
/** The soft contact shadow disc under each fighter, meters and segments. */
const SHADOW_RADIUS = 0.72;
const SHADOW_SEGMENTS = 24;

/** RGBA per vertex, and XYZ per position. */
const RGBA = 4;
const XYZ = 3;

/**
 * A flat disc on the floor in rings round a centre vertex, whose vertex alphas follow blobAlpha (blobShade.ts): a firm
 * core under the feet that eases out to a clear rim, for a soft contact shadow.
 */
function softDisc(): THREE.BufferGeometry {
  const shares = [0, ...blobRingShares()];
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  positions.push(0, 0, 0);
  colors.push(0, 0, 0, blobAlpha(0));
  for (const share of shares.slice(1)) {
    for (let k = 0; k < SHADOW_SEGMENTS; k += 1) {
      const a = (k / SHADOW_SEGMENTS) * Math.PI * 2;
      positions.push(Math.cos(a) * share * SHADOW_RADIUS, 0, -Math.sin(a) * share * SHADOW_RADIUS);
      colors.push(0, 0, 0, blobAlpha(share));
    }
  }
  const ringStart = (r: number): number => 1 + (r - 1) * SHADOW_SEGMENTS;
  for (let k = 0; k < SHADOW_SEGMENTS; k += 1) index.push(0, ringStart(1) + k, ringStart(1) + ((k + 1) % SHADOW_SEGMENTS));
  for (let r = 2; r < shares.length; r += 1) {
    for (let k = 0; k < SHADOW_SEGMENTS; k += 1) {
      const next = (k + 1) % SHADOW_SEGMENTS;
      const inA = ringStart(r - 1) + k;
      const inB = ringStart(r - 1) + next;
      const outA = ringStart(r) + k;
      const outB = ringStart(r) + next;
      index.push(inA, outA, outB, inA, outB, inB);
    }
  }
  const disc = new THREE.BufferGeometry();
  disc.setAttribute('position', new THREE.Float32BufferAttribute(positions, XYZ));
  disc.setAttribute('color', new THREE.Float32BufferAttribute(colors, RGBA));
  disc.setIndex(index);
  return disc;
}

let shared: Record<SharedPart, THREE.BufferGeometry> | null = null;

export function partGeometry(name: SharedPart): THREE.BufferGeometry {
  shared ??= {
    star: new THREE.OctahedronGeometry(0.07),
    marker: new THREE.ConeGeometry(MARKER_RADIUS, MARKER_LENGTH, MARKER_SIDES_ONE).rotateX(-Math.PI / 2).scale(1, MARKER_FLATTEN, 1),
    markerTwo: new THREE.ConeGeometry(MARKER_RADIUS, MARKER_LENGTH, MARKER_SIDES_TWO).rotateX(-Math.PI / 2).scale(1, MARKER_FLATTEN, 1),
    shadow: softDisc(),
  };
  return shared[name];
}

/**
 * Every floor ring is round, so all teams read as the same kind of marker. The team's shape is coded by how the ring is
 * broken: team A's circle is solid, and the others split into a distinct number of dashes, so no team relies on colour.
 */
const RING_INNER = 0.47;
const RING_OUTER = 0.55;
const RING_SEGMENTS = 48;
/** Share of each dash period that is drawn; the rest is the gap. */
const DASH_FILL = 0.72;
const FULL_TURN = Math.PI * 2;
/** Dash count per team shape; 1 means a solid ring. */
export const RING_DASHES: Readonly<Record<TeamShape, number>> = {
  [TeamShape.Circle]: 1,
  [TeamShape.Square]: 4,
  [TeamShape.Triangle]: 3,
  [TeamShape.Diamond]: 2,
};

export interface RingArc {
  start: number;
  length: number;
}

/** The drawn arcs of a ring with the given dash count, in radians; one dash is the whole turn. */
export function ringDashArcs(dashes: number): RingArc[] {
  if (dashes <= 1) return [{ start: 0, length: FULL_TURN }];
  const period = FULL_TURN / dashes;
  const length = period * DASH_FILL;
  return Array.from({ length: dashes }, (_, i) => ({ start: i * period + (period - length) / 2, length }));
}

const rings = new Map<TeamShape, THREE.BufferGeometry>();

/** The flat round floor ring, solid or dashed by team shape, built once per shape and shared. */
export function ringGeometry(shape: TeamShape): THREE.BufferGeometry {
  let ring = rings.get(shape);
  if (!ring) {
    const arcs = ringDashArcs(RING_DASHES[shape]);
    const parts = arcs.map((a) => new THREE.RingGeometry(RING_INNER, RING_OUTER,
      Math.max(2, Math.round((RING_SEGMENTS * a.length) / FULL_TURN)), 1, a.start, a.length).rotateX(-Math.PI / 2));
    ring = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    rings.set(shape, ring);
  }
  return ring;
}
