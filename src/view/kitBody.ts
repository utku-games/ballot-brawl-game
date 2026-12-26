/**
 * Hangs sculpted fighter-kit pieces on a rig's pivots, one mesh per painted surface of a piece.
 * Each surface takes the colour its role has for this fighter and is stretched to the fighter's build, so mergeBody
 * folds it into the skinned body like any other part.
 * Stretched geometry is cached per build and piece and shared by every fighter of that build, as primitive parts are.
 */
import * as THREE from 'three';
import type { Build } from '../roster/lookTypes';
import type { BodyDims } from './buildShapes';
import type { FighterKit } from './fighterKit';
import { KitRole, kitStretch, type KitNode, type RolePaints } from './kitPlan';
import type { MaterialSet } from './outfitMeshes';

interface Surface {
  geometry: THREE.BufferGeometry;
  role: KitRole;
}

/** Kit surfaces that are costume cloth and take the painted cloth tile. */
const CLOTH_ROLES: ReadonlySet<KitRole> = new Set([KitRole.Cloth, KitRole.Trim, KitRole.Accent, KitRole.Shirt]);

const stretched = new Map<FighterKit, Map<string, readonly Surface[]>>();

function surfaces(kit: FighterKit, node: KitNode, build: Build, dims: Readonly<BodyDims>): readonly Surface[] {
  let cache = stretched.get(kit);
  if (!cache) {
    cache = new Map();
    stretched.set(kit, cache);
  }
  const key = `${build}:${node}`;
  let found = cache.get(key);
  if (!found) {
    const [x, y, z] = kitStretch(node, dims);
    found = (kit.get(node) ?? []).map((s) => ({ geometry: s.geometry.clone().scale(x, y, z), role: s.role }));
    cache.set(key, found);
  }
  return found;
}

/** Where and how a piece hangs: its pivot, its offset from the pivot and the colours of its roles. */
export interface KitPlacement {
  node: KitNode;
  parent: THREE.Object3D;
  offset: readonly [number, number, number];
  paints: RolePaints;
}

/** Adds a piece's surfaces under `parent` as plain meshes in this fighter's costume materials. */
export function addKitPiece(kit: FighterKit, build: Build, dims: Readonly<BodyDims>, materials: MaterialSet, placement: Readonly<KitPlacement>): THREE.Mesh[] {
  return surfaces(kit, placement.node, build, dims).map((s) => {
    const paint = placement.paints[s.role];
    const mesh = new THREE.Mesh(s.geometry, CLOTH_ROLES.has(s.role) ? materials.getCloth(paint) : materials.get(paint));
    mesh.position.set(...placement.offset);
    mesh.castShadow = true;
    placement.parent.add(mesh);
    return mesh;
  });
}
