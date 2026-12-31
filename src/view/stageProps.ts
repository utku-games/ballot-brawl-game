/**
 * Places modelled set pieces from the shared asset store (utku-assets, pinned in store-assets.json) into an arena.
 * The store library opens once on first use; each prop file loads once and every placement is a copy sharing its
 * geometry and materials, added under one group marked shared so disposeArena leaves the store's data alone.
 * Loading is asynchronous: props appear a moment after the arena is built, and a missing store only logs, never breaks a match.
 * Each placed copy gets the worn, polished prop finish of propFinish.ts; on the ultra tier the props also get soft
 * contact shade on the floor (propContact.ts), one instanced draw owned and freed by the arena.
 */
import * as THREE from 'three';
import { ContactShadows, openAssetLibrary, type AssetLibrary } from '@utku/engine';
import { finishProps, MappedSurfaces } from './propFinish';
import { footprintBlobs, footprintGround, type PropFootprint } from './propContact';
import { activeLookTier } from './renderLook';

/** Where `npm run assets:fetch` puts the store files under the public folder. */
export const STORE_FOLDER = 'utku_assets';
/** Name of the group holding an arena's store props. */
export const STORE_PROPS_GROUP = 'store_props';
/** userData flag on objects whose geometry and materials belong to the store library, not to the arena. */
export const SHARED_FLAG = 'storeShared';
/** userData flag on a material an arena made for a store prop (a screen picture), which the arena still frees. */
export const OWN_MATERIAL_FLAG = 'arenaOwned';
/** userData flag disposeArena sets, so props that finish loading after a match ends are not added. */
export const DISPOSED_FLAG = 'arenaDisposed';

/** One prop: a store id, a floor position in meters and a turn about the vertical axis in radians. */
export interface PropPlacement {
  id: string;
  x: number;
  y: number;
  z: number;
  turn: number;
}

/** Changes a freshly placed copy (for example swaps a material); called once per placement. */
export type PropDecorator = (id: string, root: THREE.Object3D, index: number) => void;

/** Name of the contact shade mesh under an arena's store props. */
export const PROP_SHADE_NAME = 'prop_contact_shade';
/** The shade's colour: the deep plum of the ink outlines, so it sits with the palette instead of greying the floor. */
const PROP_SHADE_COLOR = 0x1a1220;
/** Height of the arena floor the props stand on, where a blob holds no footprint. */
const FLOOR_Y = 0;

/** Store props leave no material out of the finish beyond the pictures and screens it skips itself. */
const NO_SKIP: ReadonlySet<THREE.Material> = new Set();

let library: Promise<AssetLibrary> | null = null;

/** The shared store library, opened on first use. */
export function storeLibrary(): Promise<AssetLibrary> {
  library ??= openAssetLibrary({ baseUrl: `${import.meta.env.BASE_URL}${STORE_FOLDER}` });
  return library;
}

/** Store props need a browser page; headless tests build arenas without them and fall back to simple shapes. */
export function storePropsAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.fetch === 'function' && !import.meta.env.VITEST;
}

async function place(group: THREE.Group, placements: readonly PropPlacement[], decorate: PropDecorator | null, shadeScale: number): Promise<void> {
  const lib = await storeLibrary();
  const holder = new THREE.Group();
  holder.name = STORE_PROPS_GROUP;
  holder.userData[SHARED_FLAG] = true;
  for (const [index, p] of placements.entries()) {
    const model = await lib.loadModel(p.id);
    if (!model) continue;
    model.root.position.set(p.x, p.y, p.z);
    model.root.rotation.y = p.turn;
    model.root.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
    decorate?.(p.id, model.root, index);
    finishProps(model.root, NO_SKIP, MappedSurfaces.Finish);
    holder.add(model.root);
  }
  if (group.userData[DISPOSED_FLAG]) return;
  if (activeLookTier() === 'ultra') addPropShade(group, holder, shadeScale);
  group.add(holder);
}

/** The floor footprint of each placed copy in the holder's coordinates, which are the arena's: call before parenting it. */
function footprints(holder: THREE.Group): PropFootprint[] {
  const box = new THREE.Box3();
  holder.updateMatrixWorld(true);
  return holder.children.map((root) => {
    box.setFromObject(root);
    return { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, baseY: box.min.y };
  });
}

/**
 * Adds one instanced set of contact blobs under the placed props to the arena group, which frees it with the arena;
 * `shadeScale` is the arena's contact shade scale (contactStrength.ts), lower on dark floors.
 */
function addPropShade(group: THREE.Group, holder: THREE.Group, shadeScale: number): void {
  const feet = footprints(holder);
  const blobs = feet.flatMap(footprintBlobs).map((b) => ({ ...b, strength: b.strength * shadeScale }));
  if (blobs.length === 0) return;
  const shade = new ContactShadows(blobs, 0, (x, z) => footprintGround(feet, x, z, FLOOR_Y), PROP_SHADE_COLOR);
  shade.mesh.name = PROP_SHADE_NAME;
  group.add(shade.mesh);
}

/**
 * Adds the placements to `group` once their files have loaded; `decorate` may restyle each copy, and `shadeScale`
 * (the arena's contactShadeScale) sets how dark the ultra tier's contact shade under them gets.
 */
export function placeStoreProps(group: THREE.Group, placements: readonly PropPlacement[], decorate: PropDecorator | null, shadeScale: number): void {
  if (!storePropsAvailable() || placements.length === 0) return;
  void place(group, placements, decorate, shadeScale);
}

/** Replaces every material called `name` in a placed copy, marking the new one as the arena's to free. */
export function swapMaterial(root: THREE.Object3D, name: string, material: THREE.Material): void {
  material.userData[OWN_MATERIAL_FLAG] = true;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material.name === name) o.material = material;
  });
}
