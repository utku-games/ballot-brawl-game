/**
 * Dresses the Rooftop's buildings so they read as a city at dusk instead of plain box faces: painted facades with lit
 * windows on the terrace front and on the inner faces of the side buildings, piers along the terrace parapet and a
 * festoon of warm bulbs strung over the terrace crowd.
 * Piers, bulbs and wire are each merged into one mesh, so the whole dressing costs six draw calls.
 * Geometry sizes come from the set's own layout, passed in as a RooftopFrame, so the dressing follows the set if it moves.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaMaterials } from './arenaKit';
import type { FacadeSpec } from './facadePaint';
import { facadeCard } from './stagePaint';

/** Where the set's buildings stand, meters. */
export interface RooftopFrame {
  terraceTop: number;
  terraceFrontZ: number;
  terraceHalfWidth: number;
  /** Height of the parapet on the terrace's front edge. */
  parapet: number;
  sideTop: number;
  sideInnerX: number;
  sideBackZ: number;
  sideFrontZ: number;
}

const HALF = 2;
/** How far each facade card sits proud of its wall, so it never flickers into it, and how far down it reaches. */
const FACADE_LIFT = 0.02;
const FACADE_DROP = 9;
/** Dusk facades: violet wall, darker bands and frames, warm lit panes, blue unlit glass. */
const TERRACE_FACADE: FacadeSpec = {
  width: 512, height: 256, seed: 13, body: 0x3a3050, line: 0x1e1830, lit: 0xffcf7a, unlit: 0x2a3a5e, litShare: 0.42,
  cellW: 16, cellH: 24, paneW: 9, paneH: 13, pilasterEvery: 4,
};
const SIDE_FACADE: FacadeSpec = { ...TERRACE_FACADE, seed: 29, litShare: 0.3, width: 512, height: 256 };
/** Parapet piers: spacing, size and how far above the parapet they rise. */
const PIER_SPACING = 2.25;
const PIER_W = 0.32;
const PIER_D = 0.4;
const PIER_RISE = 0.16;
/** The festoon: its height over the terrace at the poles, its sag at mid-span, bulb spacing and size, and how many swags. */
const FESTOON_HEIGHT = 2.3;
const FESTOON_SAG = 0.55;
const FESTOON_BACK = 1.1;
const BULB_SPACING = 0.55;
const BULB_RADIUS = 0.075;
const SWAGS = 3;
const WIRE = 0.018;
const POLE = 0.07;
const WIRE_COLOR = 0x14101c;
const WIRE_ROUGHNESS = 0.8;
/** Bulb sphere segments: low, since a bulb is a few pixels on screen. */
const BULB_WIDTH_SEGMENTS = 6;
const BULB_HEIGHT_SEGMENTS = 4;
/** Piers stand this far forward of the parapet's back face, and the last pier is kept despite rounding. */
const PIER_INSET = 0.05;
const EPSILON = 1e-6;
/** A parabola through 0 and 1 peaks at 1/4, so this scale makes its peak 1. */
const PARABOLA_PEAK = 4;

function facades(group: THREE.Group, f: Readonly<RooftopFrame>): void {
  const terrace = facadeCard(TERRACE_FACADE, f.terraceHalfWidth * HALF, FACADE_DROP);
  terrace.position.set(0, f.terraceTop - FACADE_DROP / HALF, f.terraceFrontZ + FACADE_LIFT);
  group.add(terrace);
  const depth = f.sideFrontZ - f.sideBackZ;
  for (const side of [-1, 1]) {
    const card = facadeCard({ ...SIDE_FACADE, seed: SIDE_FACADE.seed + side }, depth, FACADE_DROP);
    card.rotation.y = -side * Math.PI / HALF;
    card.position.set(side * (f.sideInnerX - FACADE_LIFT), f.sideTop - FACADE_DROP / HALF, (f.sideFrontZ + f.sideBackZ) / HALF);
    group.add(card);
  }
}

function piers(group: THREE.Group, f: Readonly<RooftopFrame>, m: ArenaMaterials): void {
  const parts: THREE.BufferGeometry[] = [];
  const height = f.parapet + PIER_RISE;
  for (let x = -f.terraceHalfWidth; x <= f.terraceHalfWidth + EPSILON; x += PIER_SPACING) {
    const g = new THREE.BoxGeometry(PIER_W, height, PIER_D);
    g.translate(x, f.terraceTop + height / HALF, f.terraceFrontZ - PIER_D / HALF + PIER_INSET);
    parts.push(g);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), m.wall);
  mesh.name = 'parapet_piers';
  for (const g of parts) g.dispose();
  group.add(mesh);
}

/** Height of the festoon wire above the terrace top at x, sagging between poles. */
export function festoonHeight(x: number, halfWidth: number): number {
  const span = (halfWidth * HALF) / SWAGS;
  const t = ((x + halfWidth) % span) / span;
  return FESTOON_HEIGHT - FESTOON_SAG * PARABOLA_PEAK * t * (1 - t);
}

function festoon(group: THREE.Group, f: Readonly<RooftopFrame>, m: ArenaMaterials): void {
  const z = f.terraceFrontZ - FESTOON_BACK;
  const bulbs: THREE.BufferGeometry[] = [];
  const wire: THREE.BufferGeometry[] = [];
  const count = Math.floor((f.terraceHalfWidth * HALF) / BULB_SPACING);
  let prev: THREE.Vector3 | null = null;
  for (let i = 0; i <= count; i += 1) {
    const x = -f.terraceHalfWidth + i * BULB_SPACING;
    const p = new THREE.Vector3(x, f.terraceTop + festoonHeight(x, f.terraceHalfWidth), z);
    const bulb = new THREE.SphereGeometry(BULB_RADIUS, BULB_WIDTH_SEGMENTS, BULB_HEIGHT_SEGMENTS);
    bulb.translate(p.x, p.y - BULB_RADIUS, p.z);
    bulbs.push(bulb);
    if (prev) {
      const length = prev.distanceTo(p);
      const seg = new THREE.BoxGeometry(length, WIRE, WIRE);
      seg.rotateZ(Math.atan2(p.y - prev.y, p.x - prev.x));
      seg.translate((p.x + prev.x) / HALF, (p.y + prev.y) / HALF, z);
      wire.push(seg);
    }
    prev = p;
  }
  const span = (f.terraceHalfWidth * HALF) / SWAGS;
  for (let i = 0; i <= SWAGS; i += 1) {
    const pole = new THREE.BoxGeometry(POLE, FESTOON_HEIGHT, POLE);
    pole.translate(-f.terraceHalfWidth + i * span, f.terraceTop + FESTOON_HEIGHT / HALF, z);
    wire.push(pole);
  }
  const lights = new THREE.Mesh(mergeGeometries(bulbs), m.lamp);
  lights.name = 'festoon_bulbs';
  const wireMaterial = new THREE.MeshStandardMaterial({ color: WIRE_COLOR, roughness: WIRE_ROUGHNESS });
  const strung = new THREE.Mesh(mergeGeometries(wire), wireMaterial);
  strung.name = 'festoon_wire';
  for (const g of [...bulbs, ...wire]) g.dispose();
  group.add(lights, strung);
}

/** Adds the facades, parapet piers and festoon to the Rooftop's group. */
export function dressRooftop(group: THREE.Group, frame: Readonly<RooftopFrame>, m: ArenaMaterials): void {
  facades(group, frame);
  piers(group, frame, m);
  festoon(group, frame, m);
}
