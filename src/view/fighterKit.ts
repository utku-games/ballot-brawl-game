/**
 * Holds the sculpted fighter kit (brawl-fighter-kit from utku-assets) and loads it once from the store.
 * Each node's surfaces are kept as plain geometry tagged with their paint role, in the node's own frame, whose origin
 * sits on the rig pivot the piece hangs from.
 * Until it has loaded, or where no store exists (tests, a missing fetch), fighters fall back to the primitive body.
 */
import * as THREE from 'three';
import { KitNode, KitRole } from './kitPlan';
import { storeLibrary, storePropsAvailable } from './stageProps';

/** Store id of the kit, pinned in store-assets.json. */
export const FIGHTER_KIT_ID = 'brawl-fighter-kit';

/** One surface of a kit node: geometry in the node's frame and the role its colour comes from. */
export interface KitSurface {
  geometry: THREE.BufferGeometry;
  role: KitRole;
}

export type FighterKit = ReadonlyMap<KitNode, readonly KitSurface[]>;

const NODES = new Set<string>(Object.values(KitNode));
const ROLES = new Set<string>(Object.values(KitRole));

let kit: FighterKit | null = null;
let loading: Promise<FighterKit | null> | null = null;

/** The loaded kit, or null while it loads or when there is none. */
export function fighterKit(): FighterKit | null {
  return kit;
}

/** Installs a kit directly (tests, or a page that built one); null returns fighters to the primitive body. */
export function useFighterKit(next: FighterKit | null): void {
  kit = next;
}

function nodeOf(object: THREE.Object3D, root: THREE.Object3D): THREE.Object3D | null {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (NODES.has(o.name)) return o;
  return null;
}

/** Splits a loaded kit model into surfaces per node, each moved into its node's frame. */
export function kitFromModel(root: THREE.Object3D): FighterKit {
  root.updateMatrixWorld(true);
  const found = new Map<KitNode, KitSurface[]>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const node = nodeOf(o, root);
    const role = o.material.name;
    if (!node || !ROLES.has(role)) return;
    const toNode = node.matrixWorld.clone().invert().multiply(o.matrixWorld);
    const geometry = o.geometry.clone().applyMatrix4(toNode);
    const list = found.get(node.name as KitNode) ?? [];
    list.push({ geometry, role: role as KitRole });
    found.set(node.name as KitNode, list);
  });
  return found;
}

/** Loads the kit once; resolves to it, or null when the store or the kit is missing (fighters then stay primitive). */
export function loadFighterKit(): Promise<FighterKit | null> {
  if (!storePropsAvailable()) return Promise.resolve(null);
  loading ??= storeLibrary()
    .then((lib) => lib.loadModel(FIGHTER_KIT_ID))
    .then((model) => {
      if (!model) return null;
      const built = kitFromModel(model.root);
      kit = Object.values(KitNode).every((n) => built.has(n)) ? built : null;
      return kit;
    })
    .catch((error: unknown) => {
      console.warn('fighter kit not loaded', error);
      return null;
    });
  return loading;
}
