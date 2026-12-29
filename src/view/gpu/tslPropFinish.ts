/**
 * The used prop finish on WebGPURenderer: the TSL port of propFinish.ts's GLSL patch for standard and physical node materials.
 * In world space it darkens surfaces near the floor with noisy grime, lifts and polishes upward faces, lays glossy streaks
 * along x, and draws light worn outer corners and thin ink creases from the propEdges attributes, fading them with distance.
 * Every amount is propFinish.ts's constant and the hash noise is the same arithmetic, so a prop looks alike on both
 * renderers; vertex colours are folded in before the edges, in the order the GLSL applies them.
 */
import type { Node } from 'three/webgpu';
import {
  attribute, cameraPosition, clamp, distance, float, floor, fract, fwidth, materialColor, materialRoughness, max, min, mix,
  normalWorldGeometry, normalize, positionWorld, smoothstep, step, vec3, vec4, vertexColor,
} from 'three/tsl';
import { BARY_ATTRIBUTE, CREASE_ATTRIBUTE } from '../propEdges';
import {
  EDGE_FADE_FAR, EDGE_FADE_NEAR, EDGE_INK_PX, EDGE_INK_SHADE, EDGE_LIGHT_ADD, EDGE_LIGHT_GAIN, EDGE_LIGHT_PX, FINISH_FLAG,
  FLOOR_Y, GRIME_AMOUNT, GRIME_HEIGHT, MIN_ROUGHNESS, POLISH_ROUGHNESS, STREAK_FREQ, STREAK_STRETCH, TOP_LIFT,
} from '../propFinish';
import type { StandardNodeMaterial } from '../nodePorts';

/** Hash constants of prop_hash in the GLSL patch. */
const HASH_SCALE = 0.3183099;
const HASH_OFFSET: readonly [number, number, number] = [0.11, 0.17, 0.13];
const HASH_GAIN = 17;
/** Upward-face ramp, streak ramp and grime noise scale and mix, as in the GLSL patch. */
const TOP_FROM = 0.55;
const TOP_TO = 0.9;
const STREAK_FROM = 0.45;
const STREAK_TO = 0.75;
const GRIME_NOISE_SCALE = 3;
const GRIME_BASE = 0.55;
const GRIME_NOISE = 0.45;
const STREAK_TOP_BASE = 0.4;
const STREAK_TOP_GAIN = 0.6;
/** Crease codes from propEdges: 0 none, 1 convex, 2 concave, split at these levels. */
const CONVEX_FROM = 0.5;
const CONCAVE_FROM = 1.5;
/** Half the width of each edge's smooth step, in pixels, and the smallest derivative divided by. */
const EDGE_SOFT_PX = 0.5;
const MIN_DERIVATIVE = 1e-4;

const finished = new WeakSet<StandardNodeMaterial>();

/** prop_hash: a cheap value hash of a lattice point. */
function hash(p: Node<'vec3'>): Node<'float'> {
  const q = fract(p.mul(HASH_SCALE).add(vec3(...HASH_OFFSET))).mul(HASH_GAIN);
  return fract(q.x.mul(q.y).mul(q.z).mul(q.x.add(q.y).add(q.z)));
}

/** prop_noise: trilinear value noise over the hash lattice with a smooth fade. */
export function propNoise(x: Node<'vec3'>): Node<'float'> {
  const i = floor(x);
  const f0 = fract(x);
  const f = f0.mul(f0).mul(float(3).sub(f0.mul(2)));
  const at = (dx: number, dy: number, dz: number): Node<'float'> => hash(i.add(vec3(dx, dy, dz)));
  const a = mix(at(0, 0, 0), at(1, 0, 0), f.x);
  const b = mix(at(0, 1, 0), at(1, 1, 0), f.x);
  const c = mix(at(0, 0, 1), at(1, 0, 1), f.x);
  const d = mix(at(0, 1, 1), at(1, 1, 1), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}

/** Largest component of a vec3. */
function maxOf(v: Node<'vec3'>): Node<'float'> {
  return max(max(v.x, v.y), v.z);
}

/** The worn-edge and ink-crease weights at this fragment, faded with camera distance. */
function edgeWeights(): { light: Node<'float'>; ink: Node<'float'> } {
  const bary = attribute<'vec3'>(BARY_ATTRIBUTE, 'vec3');
  const crease = attribute<'vec3'>(CREASE_ATTRIBUTE, 'vec3');
  const edgePx = bary.div(max(fwidth(bary), vec3(MIN_DERIVATIVE)));
  const convex = step(CONVEX_FROM, crease).mul(float(1).sub(step(CONCAVE_FROM, crease)));
  const concave = step(CONCAVE_FROM, crease);
  const near = (px: number): Node<'vec3'> => float(1).sub(smoothstep(px - EDGE_SOFT_PX, px + EDGE_SOFT_PX, edgePx));
  const fade = float(1).sub(smoothstep(EDGE_FADE_NEAR, EDGE_FADE_FAR, distance(cameraPosition, positionWorld)));
  return { light: maxOf(near(EDGE_LIGHT_PX).mul(convex)).mul(fade), ink: maxOf(near(EDGE_INK_PX).mul(concave)).mul(fade) };
}

/** The material's colour before the finish, with its vertex colours folded in (the GLSL finish runs after them). */
function baseColor(material: StandardNodeMaterial): Node<'vec4'> {
  const previous = vec4((material.colorNode as Node<'vec4'> | null) ?? (materialColor as unknown as Node<'vec4'>));
  if (!material.vertexColors) return previous;
  material.vertexColors = false;
  return previous.mul(vertexColor());
}

/** Adds the finish to one standard or physical node material, once; its geometry needs the propEdges attributes. */
export function addGpuPropFinish(material: StandardNodeMaterial): void {
  if (finished.has(material)) return;
  finished.add(material);
  material.userData[FINISH_FLAG] = true;
  const world = positionWorld;
  const top = smoothstep(TOP_FROM, TOP_TO, normalize(normalWorldGeometry).y);
  const streakAt = world.mul(vec3(STREAK_FREQ, STREAK_FREQ * STREAK_STRETCH, STREAK_FREQ * STREAK_STRETCH));
  const streak = smoothstep(STREAK_FROM, STREAK_TO, propNoise(streakAt));
  const grimeNear = float(1).sub(smoothstep(0, GRIME_HEIGHT, world.y.sub(FLOOR_Y)));
  const grime = grimeNear.mul(propNoise(world.mul(GRIME_NOISE_SCALE)).mul(GRIME_NOISE).add(GRIME_BASE));
  const base = baseColor(material);
  const worn = base.rgb.mul(float(1).sub(grime.mul(GRIME_AMOUNT))).mul(top.mul(TOP_LIFT).add(1));
  const { light, ink } = edgeWeights();
  const inked = mix(worn, worn.mul(EDGE_INK_SHADE), ink);
  const lit = mix(inked, min(inked.mul(EDGE_LIGHT_GAIN).add(EDGE_LIGHT_ADD), vec3(1)), light);
  material.colorNode = vec4(lit, base.a);
  const polish = mix(float(1), float(POLISH_ROUGHNESS), clamp(streak.mul(top.mul(STREAK_TOP_GAIN).add(STREAK_TOP_BASE)), 0, 1));
  material.roughnessNode = max(MIN_ROUGHNESS, materialRoughness.mul(polish));
  material.needsUpdate = true;
}
