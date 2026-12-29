/**
 * The photo sticker head: a gently curved card carrying the cut-out face texture, warped live for expressions, with a
 * thin paper-white border drawn in its shader and a light rim, so it reads as a drawn sticker rather than a flat paste-on.
 * Only the grid cells inside the face silhouette (grown to make room for the border) are kept, so the card is a solid
 * head shape; the alpha test trims it to the smooth border edge and the ink outline pass draws the dark line round it.
 * Cards draw after the impact stars (which skip the depth test), so a star never covers a face; bodies still hide them.
 */
import * as THREE from 'three';
import type { FaceLandmarks } from '../roster/credits';
import { isNeutral, warpPoint, type Expression } from './faceWarp';
import { addRimLight, type RimLight } from '@utku/engine';
import { decodeSilhouette, dilate } from './silhouette';
import { addStickerBorder, type StickerBorder } from './stickerBorder';
import { nodePorts } from './nodePorts';

/** Card width and height in meters, and how far its edges curve back. */
export const HEAD_CARD_SIZE = 0.92;
/** Cells per side of the card grid; matches the face pipeline's silhouette grid. */
export const HEAD_GRID = 48;
const CARD_BEND = 0.28;
const ALPHA_CUTOFF = 0.5;
const SKIN_ROUGHNESS = 0.65;
/** The paper border: about 3.5 cm on a 1.1 m card, sampled on a 12-point ring. */
const BORDER: StickerBorder = { color: 0xf7f2e6, width: 0.032, samples: 12 };
/** Extra grid cells the card keeps past the face so the border has geometry to draw on (one cell is 1 / HEAD_GRID). */
const BORDER_CELLS = 2;
/** A soft light rim on the face so it separates from dark backdrops without looking pasted on. */
const FACE_RIM: RimLight = { color: 0xfff4e0, strength: 0.25, power: 3 };
/** Draw order of every head card: after the impact stars (sparkStars.ts STAR_RENDER_ORDER and the one above it). */
export const HEAD_CARD_RENDER_ORDER = 30;
/** Expression change below which the mesh is not rebuilt. */
const CHANGE_EPSILON = 0.004;

export class HeadCard {
  readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly base: Float32Array;
  private last: Expression = { hurt: 0, happy: 0, ko: 0 };

  constructor(face: THREE.Texture, private readonly landmarks: Readonly<FaceLandmarks>, silhouette: readonly string[]) {
    let cells = dilate(decodeSilhouette(silhouette, HEAD_GRID));
    for (let i = 0; i < BORDER_CELLS; i += 1) cells = dilate(cells);
    this.geometry = bentCard(cells);
    this.base = Float32Array.from(this.geometry.getAttribute('position').array as Float32Array);
    this.mesh = new THREE.Mesh(this.geometry, cardMaterial(face));
    this.mesh.castShadow = true;
    this.mesh.renderOrder = HEAD_CARD_RENDER_ORDER;
  }

  /** Warps the face toward an expression; cheap no-op when nothing changed. */
  setExpression(e: Readonly<Expression>): void {
    const moved = Math.abs(e.hurt - this.last.hurt) + Math.abs(e.happy - this.last.happy) + Math.abs(e.ko - this.last.ko);
    if (moved < CHANGE_EPSILON) return;
    this.last = { ...e };
    const pos = this.geometry.getAttribute('position');
    const arr = pos.array as Float32Array;
    if (isNeutral(e)) {
      arr.set(this.base);
    } else {
      for (let i = 0; i < pos.count; i += 1) {
        const bx = this.base[i * 3];
        const by = this.base[i * 3 + 1];
        const u = bx / HEAD_CARD_SIZE + 0.5;
        const y = 0.5 - by / HEAD_CARD_SIZE;
        const d = warpPoint(u, y, this.landmarks, e);
        arr[i * 3] = bx + d.du * HEAD_CARD_SIZE;
        arr[i * 3 + 1] = by - d.dy * HEAD_CARD_SIZE;
      }
    }
    pos.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/**
 * The card's photo material with the sticker border and the face rim: GLSL patches on WebGL, the TSL ports from the
 * session's node ports on WebGPURenderer. The photo texture and its settings are the same on both.
 */
function cardMaterial(face: THREE.Texture): THREE.Material {
  const parameters: THREE.MeshStandardMaterialParameters = {
    map: face, alphaTest: ALPHA_CUTOFF, side: THREE.DoubleSide, roughness: SKIN_ROUGHNESS,
  };
  const paper = new THREE.Color(BORDER.color);
  const ports = nodePorts();
  if (ports) {
    const node = ports.standardMaterial(parameters);
    ports.addStickerBorder(node, BORDER, paper);
    ports.addRimLight(node, FACE_RIM);
    return node as unknown as THREE.Material;
  }
  const material = new THREE.MeshStandardMaterial(parameters);
  addStickerBorder(material, BORDER, paper);
  addRimLight(material, FACE_RIM);
  return material;
}

/** A curved card grid keeping only the given cells, so the geometry itself has the head's shape. */
function bentCard(cells: readonly (readonly boolean[])[]): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(HEAD_CARD_SIZE, HEAD_CARD_SIZE, HEAD_GRID, HEAD_GRID);
  const stride = HEAD_GRID + 1;
  const index: number[] = [];
  for (let y = 0; y < HEAD_GRID; y += 1) {
    for (let x = 0; x < HEAD_GRID; x += 1) {
      if (!cells[y]?.[x]) continue;
      const a = y * stride + x;
      const b = a + stride;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geometry.setIndex(index);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const nx = pos.getX(i) / (HEAD_CARD_SIZE / 2);
    pos.setZ(i, -CARD_BEND * nx * nx * (HEAD_CARD_SIZE / 2));
  }
  geometry.computeVertexNormals();
  return geometry;
}
