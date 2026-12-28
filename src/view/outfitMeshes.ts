/**
 * Turns pure costume part specs into Three.js meshes on the fighter rig, and owns each fighter's materials.
 * Primitive geometry is shared by every fighter at unit size and scaled per part; banded toon materials on the one fighter ramp are cached
 * per fighter by bands and colour, never shared across fighters, so a hit flash only lights up the fighter that was hit.
 * A part naming a rig point that does not exist raises RigBuildError instead of silently disappearing.
 */
import * as THREE from 'three';
import { RigBuildError } from '../core/errors';
import { Build, Headwear, Neckwear, Outfit, Prop, SuitCut } from '../roster/lookTypes';
import type { FighterLook } from '../roster/rosterTypes';
import { Anchor, ColorSlot, Shape, type Paint, type PartSpec } from './partSpec';
import { FIGHTER_BANDS, type ToonBands } from './surfaceLooks';
import { addCostumePaint } from './costumePaint';
import { createFighterMaterial, type FighterMaterial } from './toonMaterials';

/** Trousers are the main colour darkened by this factor. */
export const PANTS_DARKEN = 0.7;
const SEGMENTS = 14;
const WHITE = 0xffffff;
const RATIO_STEPS = 100;
/** Colour slots that are costume cloth, so the merge paints the cloth tile onto them. */
const CLOTH_SLOTS: ReadonlySet<Paint> = new Set<Paint>([ColorSlot.Main, ColorSlot.MainDark, ColorSlot.Accent]);

export class MaterialSet {
  private readonly byColor = new Map<string, FighterMaterial>();
  private readonly bandsByMaterial = new Map<FighterMaterial, Readonly<ToonBands>>();
  private readonly painted = new Map<string, FighterMaterial>();
  private readonly cloth = new Set<FighterMaterial>();
  private readonly slots: Readonly<Record<Exclude<ColorSlot, ColorSlot.Fixed>, number>>;

  constructor(look: Readonly<FighterLook>, tone: number) {
    this.slots = {
      [ColorSlot.Main]: look.suitColor,
      [ColorSlot.MainDark]: new THREE.Color(look.suitColor).multiplyScalar(PANTS_DARKEN).getHex(),
      [ColorSlot.Accent]: look.accentColor,
      [ColorSlot.Skin]: tone,
      [ColorSlot.Hair]: look.hairColor,
    };
  }

  /** The toon material for a colour slot or fixed colour, on the fighter ramp, created on first use. */
  get(paint: Paint): FighterMaterial {
    const color = typeof paint === 'number' ? paint : paint === ColorSlot.Fixed ? 0 : this.slots[paint];
    const bands = FIGHTER_BANDS;
    const key = `${bands.steps}:${bands.shadowLevel}:${color}`;
    let m = this.byColor.get(key);
    if (!m) {
      m = createFighterMaterial(color, bands);
      this.byColor.set(key, m);
      this.bandsByMaterial.set(m, bands);
    }
    if (CLOTH_SLOTS.has(paint)) this.cloth.add(m);
    return m;
  }

  /** The material for a paint that is costume cloth whatever its slot (a kit's white shirt front, say). */
  getCloth(paint: Paint): FighterMaterial {
    const m = this.get(paint);
    this.cloth.add(m);
    return m;
  }

  /** True for a material that carries costume cloth, which the merged body paints with the cloth tile. */
  isCloth(material: FighterMaterial): boolean {
    return this.cloth.has(material);
  }

  /** True for a costume material this set made (not a merged, vertex-painted one). */
  owns(material: THREE.Material): boolean {
    return this.bandsByMaterial.has(material as FighterMaterial);
  }

  /** The bands a material of this set was made with. */
  bandsOf(material: FighterMaterial): Readonly<ToonBands> {
    const bands = this.bandsByMaterial.get(material);
    if (!bands) throw new RigBuildError('Material does not belong to this fighter');
    return bands;
  }

  /** A white material for merged meshes that carry their colours per vertex, one per band setting. */
  vertexPainted(bands: Readonly<ToonBands>): FighterMaterial {
    const key = `${bands.steps}:${bands.shadowLevel}`;
    let m = this.painted.get(key);
    if (!m) {
      m = createFighterMaterial(WHITE, bands);
      m.vertexColors = true;
      addCostumePaint(m);
      this.painted.set(key, m);
    }
    return m;
  }

  forPart(p: Readonly<PartSpec>): FighterMaterial {
    return this.get(p.color === ColorSlot.Fixed ? p.fixedColor : p.color);
  }

  all(): FighterMaterial[] {
    return [...this.byColor.values(), ...this.painted.values()];
  }

  dispose(): void {
    for (const m of this.all()) m.dispose();
    this.byColor.clear();
    this.painted.clear();
    this.bandsByMaterial.clear();
    this.cloth.clear();
  }
}

const unitGeometry = new Map<string, THREE.BufferGeometry>();

function ratio(a: number, b: number): number {
  return Math.round((a / b) * RATIO_STEPS) / RATIO_STEPS;
}

function makeUnit(shape: Shape, r: number): THREE.BufferGeometry {
  switch (shape) {
    case Shape.Box: return new THREE.BoxGeometry(1, 1, 1);
    case Shape.Capsule: return new THREE.CapsuleGeometry(0.25, 0.5, 4, SEGMENTS);
    case Shape.Cylinder: return new THREE.CylinderGeometry(0.5, 0.5, 1, SEGMENTS);
    case Shape.Cone: return new THREE.CylinderGeometry(0.5 * r, 0.5, 1, SEGMENTS);
    case Shape.Sphere: return new THREE.SphereGeometry(0.5, SEGMENTS, SEGMENTS / 2 + 2);
    case Shape.Torus: return new THREE.TorusGeometry(0.5 - r / 2, r / 2, 8, SEGMENTS * 2);
  }
}

/** Shared unit geometry; cones and tori also depend on their top-to-bottom or tube-to-ring ratio. */
function geometryFor(p: Readonly<PartSpec>): THREE.BufferGeometry {
  const r = p.shape === Shape.Cone ? ratio(p.size[2], p.size[0]) : p.shape === Shape.Torus ? ratio(p.size[1], p.size[0]) : 1;
  const key = `${p.shape}:${r}`;
  let g = unitGeometry.get(key);
  if (!g) {
    g = makeUnit(p.shape, r);
    unitGeometry.set(key, g);
  }
  return g;
}

function applyScale(mesh: THREE.Mesh, p: Readonly<PartSpec>): void {
  const [x, y, z] = p.size;
  if (p.shape === Shape.Torus) mesh.scale.set(x, z, x);
  else if (p.shape === Shape.Cone) mesh.scale.set(x, y, x);
  else if (p.shape === Shape.Capsule) mesh.scale.set(x * 2, y, z * 2);
  else mesh.scale.set(x, y, z);
}

export function attachParts(parts: readonly PartSpec[], anchors: ReadonlyMap<Anchor, THREE.Object3D>, materials: MaterialSet): void {
  for (const p of parts) {
    const parent = anchors.get(p.anchor);
    if (!parent) throw new RigBuildError(`Costume part needs rig point ${p.anchor}, which this rig does not have`);
    const mesh = new THREE.Mesh(geometryFor(p), materials.forPart(p));
    mesh.position.set(...p.position);
    mesh.rotation.set(...p.rotation);
    applyScale(mesh, p);
    mesh.castShadow = true;
    parent.add(mesh);
  }
}

/** A look with no colours of its own, for objects such as items and anvils that only use fixed colours. */
const FIXED_ONLY_LOOK: Readonly<FighterLook> = {
  build: Build.Average, outfit: Outfit.Suit, neckwear: Neckwear.None, headwear: Headwear.None, prop: Prop.None, cut: SuitCut.Classic,
  suitColor: 0, accentColor: 0, skinColor: 0, hairColor: 0,
};

/** Materials for an object built only from fixed-colour parts. */
export function fixedColorMaterials(): MaterialSet {
  return new MaterialSet(FIXED_ONLY_LOOK, 0);
}
