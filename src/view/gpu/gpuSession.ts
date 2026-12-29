/**
 * Starts a WebGPURenderer session: installs the game's node-material ports, then creates the engine's GPU game renderer.
 * It is the only module of the WebGPURenderer path, imported on demand by sessionBackend.ts, so three's WebGPU build and
 * these ports ship in their own chunk; it also reads the render stats the captures record (materials, programs, pipelines).
 * The renderer draws through WebGPU where the browser gives an adapter and through WebGPURenderer's WebGL2 backend otherwise.
 */
import type * as THREE from 'three';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, MeshToonNodeMaterial } from 'three/webgpu';
import { addGpuRimLight, createGpuGameRenderer, gpuParticleView, type GpuGameRenderer } from '@utku/engine/webgpu';
import { installNodePorts, type NodePorts, type StandardNodeMaterial } from '../nodePorts';
import { uniqueMaterials, type RenderStats } from '../renderStats';
import { addGpuCostumePaint } from './tslCostumePaint';
import { gpuCrowdHullMaterial, gpuHullMaterial } from './tslInkHull';
import { addGpuPropFinish } from './tslPropFinish';
import { addGpuStickerBorder } from './tslStickerBorder';

/** Own fields of a classic material that name the object itself, not its look, so its node twin keeps its own. */
const IDENTITY_FIELDS: ReadonlySet<string> = new Set(['uuid', 'id', 'type']);
const PHYSICAL_TYPE = 'MeshPhysicalMaterial';

const twins = new WeakMap<THREE.MeshStandardMaterial, StandardNodeMaterial>();

/**
 * The node twin of a standard or physical material: the same field copy WebGPURenderer makes when it converts a built-in
 * material, made once per source so meshes that shared the source share the twin.
 */
export function standardTwin(source: THREE.MeshStandardMaterial): StandardNodeMaterial {
  const known = twins.get(source);
  if (known) return known;
  const twin: StandardNodeMaterial = source.type === PHYSICAL_TYPE ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial();
  const from = source as unknown as Record<string, unknown>;
  const to = twin as unknown as Record<string, unknown>;
  for (const key in source) if (!IDENTITY_FIELDS.has(key)) to[key] = from[key];
  twin.needsUpdate = true;
  twins.set(source, twin);
  return twin;
}

/** The game's node ports, built from this folder's TSL patches and the engine's GPU helpers. */
export const GPU_NODE_PORTS: NodePorts = {
  toonMaterial: (color, gradientMap) => new MeshToonNodeMaterial({ color, gradientMap }),
  standardMaterial: (parameters) => new MeshStandardNodeMaterial(parameters),
  standardTwin,
  addRimLight: (material, rim) => {
    addGpuRimLight(material, rim);
  },
  hullMaterial: gpuHullMaterial,
  crowdHullMaterial: gpuCrowdHullMaterial,
  addCostumePaint: addGpuCostumePaint,
  addPropFinish: addGpuPropFinish,
  addStickerBorder: addGpuStickerBorder,
  particleView: gpuParticleView,
};

/** Installs the node ports and creates the renderer; `forceWebGL` picks WebGPURenderer's WebGL2 backend. */
export async function startGpuSession(container: HTMLElement, forceWebGL: boolean): Promise<GpuGameRenderer> {
  installNodePorts(GPU_NODE_PORTS);
  return createGpuGameRenderer(container, forceWebGL);
}

/** The parts of WebGPURenderer's private pipeline cache the stats read (three 0.187). */
interface PipelineCache {
  caches: Map<unknown, unknown>;
  programs: { vertex: Map<unknown, unknown>; fragment: Map<unknown, unknown> };
}

/** Distinct materials in the scene and the programs and render pipelines WebGPURenderer has compiled so far. */
export function gpuRenderStats(view: GpuGameRenderer): RenderStats {
  const cache = (view.renderer as unknown as { _pipelines: PipelineCache | null })._pipelines;
  return {
    materials: uniqueMaterials(view.scene),
    programs: cache ? cache.programs.vertex.size + cache.programs.fragment.size : 0,
    pipelines: cache ? cache.caches.size : 0,
  };
}
