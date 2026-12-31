/**
 * Holds the spectator kit (brawl-spectator-kit from utku-assets) and loads it once from the store.
 * Each node's surfaces are merged per paint role into one geometry in the node's own frame, ready to instance:
 * seated and standing bodies (calm, arms folded, leaning on the knees, clapping, waving or cheering with one or both fists; average or heavy build; a long coat; jackets open over a shirt on some), a head with a simple face, two hair styles and a hat.
 * Until it has loaded, or where no store exists (tests, a missing fetch), crowds stay the primitive capsule crowd.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { storeLibrary, storePropsAvailable } from './stageProps';

/** Store id of the kit, pinned in store-assets.json. */
export const SPECTATOR_KIT_ID = 'brawl-spectator-kit';

export enum SpectatorNode {
  Seated = 'spectator_seated',
  SeatedCheer = 'spectator_seated_cheer',
  Standing = 'spectator_standing',
  StandingCheer = 'spectator_standing_cheer',
  Head = 'spectator_head',
  HairShort = 'spectator_hair_short',
  HairLong = 'spectator_hair_long',
  Hat = 'spectator_hat',
  SeatedBroad = 'spectator_seated_broad',
  SeatedClap = 'spectator_seated_clap',
  StandingBroad = 'spectator_standing_broad',
  StandingCoat = 'spectator_standing_coat',
  StandingClap = 'spectator_standing_clap',
  StandingPoint = 'spectator_standing_point',
  /** Kit 1.3.0 and later: arms folded, leaning on the knees, a seated one-armed cheer and a seated wave. */
  SeatedFolded = 'spectator_seated_folded',
  SeatedKnees = 'spectator_seated_knees',
  SeatedPoint = 'spectator_seated_point',
  SeatedWave = 'spectator_seated_wave',
}

export enum SpectatorRole {
  Cloth = 'cloth',
  Trim = 'trim',
  Skin = 'skin',
  Hair = 'hair',
  Shade = 'shade',
  /** The shirt under an open jacket (kit 1.2.0 and later). */
  Shirt = 'shirt',
}

/** One node's geometry per role, in the node's frame. */
export type SpectatorKit = ReadonlyMap<SpectatorNode, ReadonlyMap<SpectatorRole, THREE.BufferGeometry>>;

const NODES = new Set<string>(Object.values(SpectatorNode));
const ROLES = new Set<string>(Object.values(SpectatorRole));
/** Attributes kept for instancing; the kit carries no textures. */
const KEPT = ['position', 'normal'];

let kit: SpectatorKit | null = null;
let loading: Promise<SpectatorKit | null> | null = null;

/** The loaded kit, or null while it loads or when there is none. */
export function spectatorKit(): SpectatorKit | null {
  return kit;
}

/** Installs a kit directly (tests); null returns crowds to the capsule crowd. */
export function useSpectatorKit(next: SpectatorKit | null): void {
  kit = next;
}

function nodeOf(object: THREE.Object3D, root: THREE.Object3D): THREE.Object3D | null {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (NODES.has(o.name)) return o;
  return null;
}

function bare(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of KEPT) g.setAttribute(name, geometry.getAttribute(name));
  if (geometry.index) g.setIndex(geometry.index);
  return g.index ? g.toNonIndexed() : g;
}

/** Splits a loaded kit model into one merged geometry per node and role, each in its node's frame. */
export function spectatorKitFromModel(root: THREE.Object3D): SpectatorKit {
  root.updateMatrixWorld(true);
  const parts = new Map<SpectatorNode, Map<SpectatorRole, THREE.BufferGeometry[]>>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const node = nodeOf(o, root);
    const role = o.material.name;
    if (!node || !ROLES.has(role)) return;
    const toNode = node.matrixWorld.clone().invert().multiply(o.matrixWorld);
    const byRole = parts.get(node.name as SpectatorNode) ?? new Map<SpectatorRole, THREE.BufferGeometry[]>();
    byRole.set(role as SpectatorRole, [...(byRole.get(role as SpectatorRole) ?? []), bare(o.geometry).applyMatrix4(toNode)]);
    parts.set(node.name as SpectatorNode, byRole);
  });
  const merged = new Map<SpectatorNode, Map<SpectatorRole, THREE.BufferGeometry>>();
  for (const [node, byRole] of parts) {
    const out = new Map<SpectatorRole, THREE.BufferGeometry>();
    for (const [role, list] of byRole) {
      const g = mergeGeometries(list);
      if (g) out.set(role, g);
    }
    merged.set(node, out);
  }
  return merged;
}

/** Loads the kit once; resolves to it, or null when the store or the kit is missing. */
export function loadSpectatorKit(): Promise<SpectatorKit | null> {
  if (!storePropsAvailable()) return Promise.resolve(null);
  loading ??= storeLibrary()
    .then((lib) => lib.loadModel(SPECTATOR_KIT_ID))
    .then((model) => {
      if (!model) return null;
      const built = spectatorKitFromModel(model.root);
      kit = Object.values(SpectatorNode).every((n) => built.has(n)) ? built : null;
      return kit;
    })
    .catch((error: unknown) => {
      console.warn('spectator kit not loaded', error);
      return null;
    });
  return loading;
}
