/**
 * The session's node-material ports: the TSL versions of the game's material patches, installed once at startup when the
 * session draws with WebGPURenderer, and absent on the WebGL renderer, where the GLSL patches run as before.
 * Material builders (toon materials, ink hulls, costume paint, prop finish, head cards, hit effects) ask here which path
 * to take. The TSL code and three/webgpu stay in the lazily loaded src/view/gpu chunk, so WebGL sessions never fetch it.
 */
import type * as THREE from 'three';
import type { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, MeshToonNodeMaterial } from 'three/webgpu';
import type { ParticleViewFactory, RimLight } from '@utku/engine';
import type { StickerBorder } from './stickerBorder';

/** A standard or physical node material, the two kinds the prop finish and head cards draw with. */
export type StandardNodeMaterial = MeshStandardNodeMaterial | MeshPhysicalNodeMaterial;

/** Everything the material builders need on the node path; gpu/gpuSession.ts builds the one implementation. */
export interface NodePorts {
  /** A toon node material in one colour on the given gradient map. */
  toonMaterial(color: number, gradientMap: THREE.Texture): MeshToonNodeMaterial;
  /** A standard node material from classic material parameters. */
  standardMaterial(parameters: THREE.MeshStandardMaterialParameters): MeshStandardNodeMaterial;
  /** The node twin of a standard or physical material, made once per source and shared like the source. */
  standardTwin(source: THREE.MeshStandardMaterial): StandardNodeMaterial;
  /** Adds the engine's fresnel rim light (addGpuRimLight). */
  addRimLight(material: MeshToonNodeMaterial | StandardNodeMaterial, rim: Readonly<RimLight>): void;
  /** The fighters' shared ink hull material. */
  hullMaterial(): THREE.Material;
  /** The crowd's shared ink hull material. */
  crowdHullMaterial(): THREE.Material;
  /** The painted costume cloth on a vertex-painted fighter material. */
  addCostumePaint(material: MeshToonNodeMaterial): void;
  /** The used prop finish: grime, rubbed tops, polish streaks and drawn edges. */
  addPropFinish(material: StandardNodeMaterial): void;
  /** The paper sticker border round a head card's photo. */
  addStickerBorder(material: MeshStandardNodeMaterial, border: Readonly<StickerBorder>, paper: THREE.Color): void;
  /** How the engine's particle pools draw on WebGPURenderer (gpuParticleView). */
  particleView: ParticleViewFactory;
}

/** Null until a WebGPURenderer session installs its ports; WebGL sessions keep it null. */
let installed: NodePorts | null = null;

/** Installs the node ports for this session; call before any material is built. */
export function installNodePorts(ports: NodePorts): void {
  installed = ports;
}

/** Removes the installed ports (tests, and a session that falls back to the WebGL renderer). */
export function clearNodePorts(): void {
  installed = null;
}

/** The node ports when this session draws with node materials, else null. */
export function nodePorts(): NodePorts | null {
  return installed;
}

/** True for a node material (MeshToonNodeMaterial and the like), which ignores onBeforeCompile patches. */
export function isNodeMaterial(material: THREE.Material): boolean {
  return (material as THREE.Material & { isNodeMaterial?: boolean }).isNodeMaterial === true;
}
