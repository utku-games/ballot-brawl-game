/**
 * Turns the pure stage painters into scene pieces: a floor wear overlay laid just above an arena floor, and painted
 * skyline cards bent round the back of the Rooftop as open cylinder bands seen from inside.
 * Each piece owns one texture and one material, which disposeArena frees with the rest of the arena.
 * Overlays draw with depth offset and no depth writes, so they never flicker against the floor or hide the ink outline.
 */
import * as THREE from 'three';
import { paintFloorWear, wearSize, type WearSpec } from './floorWear';
import { paintSkyline, type SkylineSpec } from './skylinePaint';

/** Height of the wear overlay above the floor top, meters. */
const OVERLAY_LIFT = 0.004;
const OVERLAY_ROUGHNESS = 0.85;
const POLYGON_OFFSET = -2;
/** Keeps the painted lines crisp at the low camera angle. */
const ANISOTROPY = 8;
/** Pixels with less coverage than this are cut from the skyline card, so its edges stay hard like a painted cutout. */
const SKYLINE_CUTOFF = 0.5;
const SKYLINE_SEGMENTS = 48;
const RGBA = 4;

/** The painters write rows from the top; GPU data textures start at the bottom row, so rows are reversed here. */
function bottomUp(pixels: Uint8Array, width: number, height: number): Uint8Array {
  const row = width * RGBA;
  const out = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y += 1) out.set(pixels.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
  return out;
}

function dataTexture(pixels: Uint8Array, width: number, height: number): THREE.DataTexture {
  const texture = new THREE.DataTexture(bottomUp(pixels, width, height), width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = ANISOTROPY;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** The wear overlay for a floor centred on the origin with its top at `floorTop`. */
export function floorWearOverlay(spec: Readonly<WearSpec>, floorTop: number): THREE.Mesh {
  const { width, height } = wearSize(spec);
  const material = new THREE.MeshStandardMaterial({
    map: dataTexture(paintFloorWear(spec), width, height), transparent: true, depthWrite: false, roughness: OVERLAY_ROUGHNESS,
    polygonOffset: true, polygonOffsetFactor: POLYGON_OFFSET, polygonOffsetUnits: POLYGON_OFFSET,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.widthM, spec.depthM), material);
  mesh.name = 'floor_wear';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = floorTop + OVERLAY_LIFT;
  mesh.receiveShadow = true;
  return mesh;
}

/** Where a skyline card stands: a band of the given radius round the origin, spanning `arc` radians centred behind (-Z). */
export interface SkylineBand {
  radius: number;
  bottom: number;
  top: number;
  arc: number;
  /** How many times the painted card repeats round the band. */
  repeats: number;
}

/** A painted skyline card bent round the back of the scene; unlit, but faded by the arena's fog like real distance. */
export function skylineCard(spec: Readonly<SkylineSpec>, band: Readonly<SkylineBand>): THREE.Mesh {
  const texture = dataTexture(paintSkyline(spec), spec.width, spec.height);
  texture.wrapS = THREE.RepeatWrapping;
  /** Seen from inside the band the card would read mirrored, so it runs the other way round. */
  texture.repeat.set(-band.repeats, 1);
  const material = new THREE.MeshBasicMaterial({ map: texture, alphaTest: SKYLINE_CUTOFF, side: THREE.BackSide, fog: true });
  const height = band.top - band.bottom;
  const start = Math.PI - band.arc / 2;
  const geometry = new THREE.CylinderGeometry(band.radius, band.radius, height, SKYLINE_SEGMENTS, 1, true, start, band.arc);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'skyline_card';
  mesh.position.y = (band.top + band.bottom) / 2;
  return mesh;
}
