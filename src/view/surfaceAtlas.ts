/**
 * Lays the store's painted surface atlases (brawl-surface-atlas from utku-assets) onto an arena's floor and back wall once they load.
 * The atlas loads once, and each arena cuts its own tile out of a sheet into a repeating texture that replaces the procedural floor pattern.
 * The back wall alone gets a painted copy of the wall material, so the arena owns and frees both textures while the store keeps its sheets.
 */
import * as THREE from 'three';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import type { ArenaKind, ArenaStyle } from './arenaKinds';
import { WALL_HEIGHT, WALL_WIDTH, type ArenaMaterials } from './arenaKit';
import { DISPOSED_FLAG, storeLibrary, storePropsAvailable } from './stageProps';
import { FLOOR_TILES, WALL_TILES, WALL_TILE_METERS, tileRect, tileRepeat } from './surfaceTiles';

/** Store id of the atlas, pinned in store-assets.json, and the names of its two cards. */
export const SURFACE_ATLAS_ID = 'brawl-surface-atlas';
const FLOOR_CARD = 'floor_atlas';
const WALL_CARD = 'wall_atlas';
/** Name of the back wall's mesh, which arenaModels.ts sets. */
export const BACK_WALL = 'back_wall';
/** Keeps the painted lines crisp at the low camera angle. */
const ANISOTROPY = 8;

/** The two sheets as drawable images. */
interface Sheets {
  floor: CanvasImageSource;
  wall: CanvasImageSource;
}

let loading: Promise<Sheets | null> | null = null;

function cardImage(root: THREE.Object3D, name: string): CanvasImageSource | null {
  const card = root.getObjectByName(name);
  if (!(card instanceof THREE.Mesh) || Array.isArray(card.material)) return null;
  const map = (card.material as THREE.MeshStandardMaterial).map;
  return (map?.image as CanvasImageSource | undefined) ?? null;
}

function loadSheets(): Promise<Sheets | null> {
  loading ??= storeLibrary()
    .then((lib) => lib.loadModel(SURFACE_ATLAS_ID))
    .then((model) => {
      if (!model) return null;
      const floor = cardImage(model.root, FLOOR_CARD);
      const wall = cardImage(model.root, WALL_CARD);
      return floor && wall ? { floor, wall } : null;
    })
    .catch((error: unknown) => {
      console.warn('surface atlas not loaded', error);
      return null;
    });
  return loading;
}

/** A repeating texture of tile `index` cut from `sheet`, repeated `repeat` times across its surface. */
function tileTexture(sheet: CanvasImageSource, index: number, repeat: [number, number]): THREE.Texture {
  const rect = tileRect(index);
  const canvas = document.createElement('canvas');
  canvas.width = rect.size;
  canvas.height = rect.size;
  canvas.getContext('2d')?.drawImage(sheet, rect.x, rect.y, rect.size, rect.size, 0, 0, rect.size, rect.size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = ANISOTROPY;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paint(group: THREE.Group, materials: ArenaMaterials, style: ArenaStyle, kind: ArenaKind, sheets: Sheets): void {
  if (group.userData[DISPOSED_FLAG]) return;
  const floor = materials.floor as THREE.MeshStandardMaterial;
  floor.map?.dispose();
  floor.map = tileTexture(sheets.floor, FLOOR_TILES[style.floorPattern], tileRepeat(ARENA_HALF_WIDTH * 2, ARENA_HALF_DEPTH * 2, style.floorTile));
  floor.needsUpdate = true;
  const wallTile = WALL_TILES[kind];
  const wall = group.getObjectByName(BACK_WALL);
  if (wallTile === undefined || !(wall instanceof THREE.Mesh)) return;
  const painted = (materials.wall as THREE.MeshStandardMaterial).clone();
  painted.map = tileTexture(sheets.wall, wallTile, tileRepeat(WALL_WIDTH, WALL_HEIGHT, WALL_TILE_METERS));
  wall.material = painted;
}

/** Paints the arena's floor and back wall from the atlas once it has loaded; without a store the procedural floor stays. */
export function paintArenaSurfaces(group: THREE.Group, materials: ArenaMaterials, style: ArenaStyle, kind: ArenaKind): void {
  if (!storePropsAvailable()) return;
  void loadSheets().then((sheets) => { if (sheets) paint(group, materials, style, kind, sheets); });
}
