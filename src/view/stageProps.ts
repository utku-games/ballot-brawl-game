/**
 * Places modelled set pieces from the shared asset store (utku-assets, pinned in store-assets.json) into an arena.
 * The store library opens once on first use; each prop file loads once and every placement is a copy sharing its
 * geometry and materials, added under one group marked shared so disposeArena leaves the store's data alone.
 * Loading is asynchronous: props appear a moment after the arena is built, and a missing store only logs, never breaks a match.
 * Each placed copy gets the worn, polished prop finish of propFinish.ts.
 */
import * as THREE from 'three';
import { openAssetLibrary, type AssetLibrary } from '@utku/engine';
import { finishProps, MappedSurfaces } from './propFinish';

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

async function place(group: THREE.Group, placements: readonly PropPlacement[], decorate: PropDecorator | null): Promise<void> {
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
  if (!group.userData[DISPOSED_FLAG]) group.add(holder);
}

/** Adds the placements to `group` once their files have loaded; `decorate` may restyle each copy. */
export function placeStoreProps(group: THREE.Group, placements: readonly PropPlacement[], decorate: PropDecorator | null): void {
  if (!storePropsAvailable() || placements.length === 0) return;
  void place(group, placements, decorate);
}

/** Replaces every material called `name` in a placed copy, marking the new one as the arena's to free. */
export function swapMaterial(root: THREE.Object3D, name: string, material: THREE.Material): void {
  material.userData[OWN_MATERIAL_FLAG] = true;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material.name === name) o.material = material;
  });
}
