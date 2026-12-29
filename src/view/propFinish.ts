/**
 * Gives the stage props a used finish: grime that gathers near the floor, rubbed and polished tops, and glossy wear streaks.
 * It patches each standard material once, in world space, so every bench, desk, railing and store prop gets it without textures or extra draw calls.
 * Floors, walls, painted cards, screens and see-through overlays are left alone; propFinishTakes is the pure test of which materials qualify.
 * Finished meshes also get drawn edges from propEdges.ts: light worn outer corners and thin ink in inner creases.
 */
import * as THREE from 'three';
import { chainShaderPatch } from '@utku/engine';
import { BARY_ATTRIBUTE, CREASE_ATTRIBUTE, tagCreases } from './propEdges';
import { isNodeMaterial, nodePorts, type NodePorts } from './nodePorts';

/** Grime darkens surfaces within this height of the floor, in metres, by up to this share. */
export const GRIME_HEIGHT = 0.7;
export const GRIME_AMOUNT = 0.36;
/** Upward faces (tops of desks, benches and railings) are rubbed lighter by this share and polished glossier. */
export const TOP_LIFT = 0.22;
/** Roughness is multiplied by this inside a polished streak, but never falls below the floor value. */
export const POLISH_ROUGHNESS = 0.45;
export const MIN_ROUGHNESS = 0.22;
/** Polish streak frequency per metre: long along the x axis (the length of benches and desks), like rubbed varnish. */
export const STREAK_FREQ = 1.3;
export const STREAK_STRETCH = 5;
/** Height of the floor top all arenas share, metres. */
export const FLOOR_Y = 0;
/** userData flag on a material that already has the finish. */
export const FINISH_FLAG = 'propFinish';
const PATCH_KEY = 'ballot-prop-finish-v3';
/** Drawn edges: outer corners get a light worn edge, inner creases a thin ink line, both in screen pixels. */
export const EDGE_LIGHT_PX = 3.2;
export const EDGE_INK_PX = 2;
/** A worn edge lifts the surface colour by this gain plus a flat paint-white amount. */
export const EDGE_LIGHT_GAIN = 1.6;
export const EDGE_LIGHT_ADD = 0.1;
/** An ink crease keeps this share of the surface colour: a darker tone of the same paint, not black. */
export const EDGE_INK_SHADE = 0.42;
/** Drawn edges fade out between these camera distances in metres, so far props stay painted, not wired. */
export const EDGE_FADE_NEAR = 40;
export const EDGE_FADE_FAR = 70;

const VERTEX_HEAD = `varying vec3 vPropWorld;\nvarying vec3 vPropNormal;\nattribute vec3 ${CREASE_ATTRIBUTE};\nattribute vec3 ${BARY_ATTRIBUTE};\nvarying vec3 vPropCrease;\nvarying vec3 vPropBary;\n`;
const VERTEX_BODY = `#include <project_vertex>
{
  vPropCrease = ${CREASE_ATTRIBUTE};
  vPropBary = ${BARY_ATTRIBUTE};
  vec4 propPos = vec4(transformed, 1.0);
  vec3 propNormal = objectNormal;
#ifdef USE_INSTANCING
  propPos = instanceMatrix * propPos;
  propNormal = mat3(instanceMatrix) * propNormal;
#endif
  vPropWorld = (modelMatrix * propPos).xyz;
  vPropNormal = normalize(mat3(modelMatrix) * propNormal);
}
`;

const NOISE_GLSL = `
float prop_hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float prop_noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(prop_hash(i), prop_hash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(prop_hash(i + vec3(0.0, 1.0, 0.0)), prop_hash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(prop_hash(i + vec3(0.0, 0.0, 1.0)), prop_hash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(prop_hash(i + vec3(0.0, 1.0, 1.0)), prop_hash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
`;

const f = (v: number): string => v.toFixed(3);
const FRAGMENT_HEAD = `varying vec3 vPropWorld;\nvarying vec3 vPropNormal;\nvarying vec3 vPropCrease;\nvarying vec3 vPropBary;\n${NOISE_GLSL}`;
const EDGE_GLSL = `
{
  vec3 edgePx = vPropBary / max(fwidth(vPropBary), vec3(1e-4));
  vec3 isConvex = step(0.5, vPropCrease) * (1.0 - step(1.5, vPropCrease));
  vec3 isConcave = step(1.5, vPropCrease);
  vec3 light = (1.0 - smoothstep(${f(EDGE_LIGHT_PX - 0.5)}, ${f(EDGE_LIGHT_PX + 0.5)}, edgePx)) * isConvex;
  vec3 ink = (1.0 - smoothstep(${f(EDGE_INK_PX - 0.5)}, ${f(EDGE_INK_PX + 0.5)}, edgePx)) * isConcave;
  float edgeFade = 1.0 - smoothstep(${f(EDGE_FADE_NEAR)}, ${f(EDGE_FADE_FAR)}, distance(cameraPosition, vPropWorld));
  float edgeLight = max(max(light.x, light.y), light.z) * edgeFade;
  float edgeInk = max(max(ink.x, ink.y), ink.z) * edgeFade;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${f(EDGE_INK_SHADE)}, edgeInk);
  diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * ${f(EDGE_LIGHT_GAIN)} + ${f(EDGE_LIGHT_ADD)}, vec3(1.0)), edgeLight);
}
`;
const COLOR_BODY = `#include <color_fragment>
float propTop = smoothstep(0.55, 0.9, normalize(vPropNormal).y);
float propStreak = smoothstep(0.45, 0.75, prop_noise(vPropWorld * vec3(${f(STREAK_FREQ)}, ${f(STREAK_FREQ * STREAK_STRETCH)}, ${f(STREAK_FREQ * STREAK_STRETCH)})));
{
  float grime = (1.0 - smoothstep(0.0, ${f(GRIME_HEIGHT)}, vPropWorld.y - ${f(FLOOR_Y)})) * (0.55 + 0.45 * prop_noise(vPropWorld * 3.0));
  diffuseColor.rgb *= (1.0 - ${f(GRIME_AMOUNT)} * grime) * (1.0 + ${f(TOP_LIFT)} * propTop);
}
${EDGE_GLSL}`;
const ROUGHNESS_BODY = `#include <roughnessmap_fragment>
roughnessFactor = max(${f(MIN_ROUGHNESS)}, roughnessFactor * mix(1.0, ${f(POLISH_ROUGHNESS)}, clamp(propStreak * (0.4 + 0.6 * propTop), 0.0, 1.0)));
`;

/** Which textured materials may take the finish: arena cards and pictures never do; modelled store props do. */
export enum MappedSurfaces {
  Skip = 'skip',
  Finish = 'finish',
}

/** Store prop materials that are pictures, not surfaces (the trading desk's screen), by name. */
const PICTURE_MATERIALS: ReadonlySet<string> = new Set(['screen']);

/** True for a material that should get the finish: an opaque standard surface that does not glow and is not a picture. */
export function propFinishTakes(material: THREE.Material, skip: ReadonlySet<THREE.Material>, mapped: MappedSurfaces): material is THREE.MeshStandardMaterial {
  if (!(material instanceof THREE.MeshStandardMaterial) || skip.has(material)) return false;
  if (material.transparent || PICTURE_MATERIALS.has(material.name)) return false;
  if (material.map && mapped === MappedSurfaces.Skip) return false;
  const glows = material.emissiveIntensity > 0 && material.emissive.getHex() !== 0;
  return !glows && material.userData[FINISH_FLAG] !== true;
}

/** Adds the finish to one standard material, once. */
export function addPropFinish(material: THREE.MeshStandardMaterial): void {
  material.userData[FINISH_FLAG] = true;
  chainShaderPatch(material, PATCH_KEY, (shader) => {
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <project_vertex>', VERTEX_BODY);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', COLOR_BODY)
      .replace('#include <roughnessmap_fragment>', ROUGHNESS_BODY);
  });
}

/** Thin slabs with a big footprint (floors, decks, carpets) and tall, wide walls are set surfaces, not props. */
export const SLAB_HEIGHT = 0.35;
export const SLAB_AREA = 6;
export const WALL_MIN_HEIGHT = 3;
export const WALL_MIN_WIDTH = 6;

/** True when a mesh of this world size (x, y, z in metres) is a floor or wall of the set rather than a prop. */
export function isSetSurface(size: Readonly<THREE.Vector3>): boolean {
  const slab = size.y < SLAB_HEIGHT && size.x * size.z > SLAB_AREA;
  const wall = size.y > WALL_MIN_HEIGHT && Math.max(size.x, size.z) > WALL_MIN_WIDTH;
  return slab || wall;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** The node twin of a finished material with the TSL finish (gpu/tslPropFinish.ts), made once and shared like the source. */
function finishedTwin(ports: NodePorts, material: THREE.MeshStandardMaterial): THREE.Material {
  const twin = ports.standardTwin(material);
  ports.addPropFinish(twin);
  return twin as unknown as THREE.Material;
}

/** Swaps every source material of a mesh for its finished node twin, where it has one. */
function useTwins(mesh: THREE.Mesh, twins: ReadonlyMap<THREE.Material, THREE.Material>): void {
  const swap = (m: THREE.Material): THREE.Material => twins.get(m) ?? m;
  mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
}

/**
 * Gives every qualifying material under `root` the finish. Materials in `skip`, and any material also drawn on a
 * floor or wall of the set, are left alone, since one material is shared by every mesh that uses it.
 * On WebGPURenderer each finished material is replaced on its meshes by a node twin carrying the TSL finish.
 */
export function finishProps(root: THREE.Object3D, skip: ReadonlySet<THREE.Material>, mapped: MappedSurfaces): void {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  const left = new Set(skip);
  const size = new THREE.Vector3();
  for (const mesh of meshes) {
    if (isSetSurface(new THREE.Box3().setFromObject(mesh).getSize(size))) for (const m of materialsOf(mesh)) left.add(m);
  }
  const ports = nodePorts();
  const twins = new Map<THREE.Material, THREE.Material>();
  for (const mesh of meshes) {
    let finished = false;
    for (const m of materialsOf(mesh)) {
      if (propFinishTakes(m, left, mapped)) {
        if (ports) m.userData[FINISH_FLAG] = true;
        else addPropFinish(m);
      }
      if (m.userData[FINISH_FLAG] !== true || left.has(m)) continue;
      finished = true;
      if (ports && m instanceof THREE.MeshStandardMaterial && !isNodeMaterial(m)) twins.set(m, finishedTwin(ports, m));
    }
    if (finished) tagCreases(mesh.geometry);
    if (ports) useTwins(mesh, twins);
  }
}
