/**
 * Draws a crowd from the spectator kit: on WebGL, bodies in one batched mesh per paint role (every body shape shares it, one multi-draw call each),
 * heads, hair and hats in one instanced mesh per node and role, so dozens of varied people in many body shapes cost about a dozen draw calls;
 * on the opt-in WebGPU renderer, which has no multi-draw, bodies stay one instanced mesh per body node and role.
 * Each spectator is coloured from their seat (jacket, trousers or hat, skin, hair), wears a body, head and hair style chosen by their look,
 * and switches between their calm and their arms-up body as crowdMotion.ts says, so people throw their arms up on big hits.
 * Every frame they bob, sway, lean in and turn their heads toward the fight; the crowd has no ink outline and softer shading than the fighters,
 * so it reads as real people behind the cartoon brawlers rather than more toys.
 */
import * as THREE from 'three';
import type { Seat } from './crowdLayout';
import { nextExcitement, spectatorPose, type FloorFocus, type SpectatorPose } from './crowdMotion';
import { spectatorBody } from './spectatorBodies';
import { HairStyle } from './spectatorLooks';
import { SpectatorNode, SpectatorRole, type SpectatorKit } from './spectatorKit';
import { CROWD_KIT_BANDS } from './surfaceLooks';
import { createFighterMaterial } from './toonMaterials';
import { liftDark, luminance } from './inkFloor';
import { nodePorts } from './nodePorts';

const WHITE = 0xffffff;
/** Linear luminance crowd colours never fall below: a little above the fighters' ink floor, so a dark-suited crowd stays
 * readable as people while the fighters, with their full range, keep the strongest contrast. */
const CROWD_FLOOR = 0.16;
/** Eyes, mouths and shoes. */
const SHADE_COLOR = 0x1a1410;
/** Heads (with their hair and hats) drawn at this share of the kit's size: near everyday proportions, a touch large
 * so faces read from the fight camera, while the crowd still reads as people behind the bobblehead fighters. */
export const CROWD_HEAD_SCALE = 0.88;
/** Faces are drawn in the spectator's own skin darkened to this share: dark enough that eyes and mouth read from the
 * fight camera, still a soft feature line instead of black dots. */
export const FACE_SHADE = 0.3;
/** Linear luminance floor for eyes, brows and mouths: far under CROWD_FLOOR, which would lift every feature to the
 * same grey as the darkest skins and wash features out on dim stages such as the Chamber. */
export const FACE_FEATURE_FLOOR = 0.05;
/** On the darkest skins (at or near CROWD_FLOOR once lifted: the two darkest tones), face features floor at this share of the
 * skin's lifted luminance instead: at FACE_FEATURE_FLOOR, eyes and brows merged into one dark band there, which read
 * as sunglasses from the fight camera. Still under half the skin, so features keep reading. */
export const DARK_SKIN_FEATURE_SHARE = 0.45;
/** Skins whose own linear luminance is under this sit at or near CROWD_FLOOR and count as dark for their features;
 * the next tone up is near 0.31, well clear. */
const DARK_SKIN_LUMINANCE = 0.2;
const HAIR_NODES: Readonly<Record<HairStyle, SpectatorNode>> = {
  [HairStyle.Short]: SpectatorNode.HairShort,
  [HairStyle.Long]: SpectatorNode.HairLong,
  [HairStyle.Hat]: SpectatorNode.Hat,
};
/** Hair and hat nodes, which ride on the head like it. */
const HEAD_NODES: ReadonlySet<SpectatorNode> = new Set([SpectatorNode.Head, ...Object.values(HAIR_NODES)]);

/** One instanced head, hair or hat mesh: its kit node and which seats it draws. */
interface HeadLayer {
  node: SpectatorNode;
  mesh: THREE.InstancedMesh;
  seats: number[];
}

/** One instanced body mesh (WebGPU path): a body node's surface for one role, drawn for every seat that may wear that body. */
interface InstancedBodyLayer {
  node: SpectatorNode;
  mesh: THREE.InstancedMesh;
  seats: number[];
}

/** Scale of an instanced body that is not shown this frame: collapsed to a point, so it draws nothing. */
const HIDDEN = new THREE.Vector3(0, 0, 0);

/** True where bodies batch into one multi-draw call per role: WebGL, not the node-material (WebGPU) renderer. */
export function batchesBodies(): boolean {
  return nodePorts() === null;
}

/** One batched body mesh for a paint role: the geometry id of each body node that has the role, and the body each seat shows. */
interface BodyLayer {
  role: SpectatorRole;
  mesh: THREE.BatchedMesh;
  geometries: ReadonlyMap<SpectatorNode, number>;
  /** Per seat (one instance each, instance id = seat index): the body node it currently shows, or null while hidden. */
  shown: (SpectatorNode | null)[];
}

/** The body a spectator wears with their arms up (`cheering`) or down. */
export function bodyFor(seat: Readonly<Seat>, cheering: boolean): SpectatorNode {
  return spectatorBody(seat.standing, cheering, seat.look.body);
}

/** Colour of one spectator's surface for a role on a node; null keeps the layer's own material colour. */
function roleColor(seat: Readonly<Seat>, role: SpectatorRole, node: SpectatorNode): number | null {
  if (role === SpectatorRole.Shade) return node === SpectatorNode.Head ? faceShade(seat.skin) : null;
  switch (role) {
    case SpectatorRole.Cloth: return seat.suit;
    case SpectatorRole.Trim: return seat.look.pants;
    case SpectatorRole.Skin: return seat.skin;
    case SpectatorRole.Hair: return seat.look.hairColor;
    case SpectatorRole.Shirt: return seat.look.shirt;
    default: return null;
  }
}

/** The crowd material for a role: tinted per spectator, except shade (eyes, mouths, shoes) on bodies, hair and hats. */
function crowdMaterial(role: SpectatorRole, node: SpectatorNode): THREE.Material {
  const tinted = role !== SpectatorRole.Shade || node === SpectatorNode.Head;
  return createFighterMaterial(tinted ? WHITE : SHADE_COLOR, CROWD_KIT_BANDS);
}

/** Writes spectator `seat`'s colour for `role` on `node` into `out`, lifted off black; false when the material keeps its own. */
function tint(seat: Readonly<Seat>, role: SpectatorRole, node: SpectatorNode, out: THREE.Color): boolean {
  const hex = roleColor(seat, role, node);
  if (hex === null) return false;
  out.setHex(hex);
  const [r, g, b] = liftDark([out.r, out.g, out.b], floorFor(role, node, seat.skin));
  out.setRGB(r, g, b);
  return true;
}

/** The luminance floor for a surface on a spectator of `skin`: face features keep their darkness, softened on the
 * darkest skins so eyes and brows do not merge; everything else stays off black. */
export function floorFor(role: SpectatorRole, node: SpectatorNode, skin: number): number {
  if (role !== SpectatorRole.Shade || node !== SpectatorNode.Head) return CROWD_FLOOR;
  return skinLuminance(skin) < DARK_SKIN_LUMINANCE ? CROWD_FLOOR * DARK_SKIN_FEATURE_SHARE : FACE_FEATURE_FLOOR;
}

/** Linear luminance of an sRGB hex skin tone. */
function skinLuminance(skin: number): number {
  const c = new THREE.Color().setHex(skin);
  return luminance([c.r, c.g, c.b]);
}

/** The skin darkened to FACE_SHADE, for eyes and mouth. */
export function faceShade(skin: number): number {
  const scale = (shift: number): number => Math.round(((skin >> shift) & 0xff) * FACE_SHADE) << shift;
  return scale(16) | scale(8) | scale(0);
}

/** Every node a spectator may show: their calm and arms-up bodies (habitual cheerers rest their arms too), the head and their hair or hat. */
export function nodesOf(seat: Readonly<Seat>): SpectatorNode[] {
  return [...new Set([bodyFor(seat, false), bodyFor(seat, true), SpectatorNode.Head, HAIR_NODES[seat.look.hair]])];
}

export class KitCrowd {
  readonly group = new THREE.Group();
  private readonly heads: HeadLayer[] = [];
  private readonly bodies: BodyLayer[] = [];
  private readonly instancedBodies: InstancedBodyLayer[] = [];
  private excitement = 0;
  private boost = 0;
  private last = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly body = new THREE.Quaternion();
  private readonly tilt = new THREE.Quaternion();
  private readonly headTurn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly scale = new THREE.Vector3();
  private readonly position = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly vertical = new THREE.Vector3(0, 1, 0);

  /** `batched` false keeps one instanced mesh per body node and role (the WebGPU renderer's path). */
  constructor(kit: SpectatorKit, private readonly seats: readonly Seat[], batched: boolean = batchesBodies()) {
    this.group.name = 'crowd';
    const users = new Map<SpectatorNode, number[]>();
    seats.forEach((seat, i) => { for (const node of nodesOf(seat)) users.set(node, [...(users.get(node) ?? []), i]); });
    const bodyNodes = [...users.keys()].filter((node) => !HEAD_NODES.has(node));
    for (const [node, list] of users) {
      if (batched && !HEAD_NODES.has(node)) continue;
      for (const [role, geometry] of kit.get(node) ?? []) this.addInstancedLayer(node, role, geometry, list);
    }
    if (batched) for (const role of Object.values(SpectatorRole)) this.addBodyLayer(kit, role, bodyNodes);
    this.animate(0, null);
  }

  /** An instanced mesh of one node's surface for `role`, one instance per seat in `list`. */
  private addInstancedLayer(node: SpectatorNode, role: SpectatorRole, geometry: THREE.BufferGeometry, list: number[]): void {
    const mesh = new THREE.InstancedMesh(geometry, crowdMaterial(role, node), list.length);
    mesh.name = `crowd_${node}_${role}`;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const color = new THREE.Color();
    list.forEach((seat, i) => {
      if (tint(this.seats[seat]!, role, node, color)) mesh.setColorAt(i, color);
    });
    (HEAD_NODES.has(node) ? this.heads : this.instancedBodies).push({ node, mesh, seats: list });
    this.group.add(mesh);
  }

  /** One batched mesh holding every used body node's surface for `role`, one instance per seat; none when no body has the role. */
  private addBodyLayer(kit: SpectatorKit, role: SpectatorRole, nodes: readonly SpectatorNode[]): void {
    const parts = nodes.map((node) => [node, kit.get(node)?.get(role)] as const).filter((p): p is readonly [SpectatorNode, THREE.BufferGeometry] => p[1] !== undefined);
    if (parts.length === 0 || this.seats.length === 0) return;
    const vertices = parts.reduce((sum, [, g]) => sum + g.getAttribute('position').count, 0);
    const mesh = new THREE.BatchedMesh(this.seats.length, vertices, 0, crowdMaterial(role, nodes[0]!));
    mesh.name = `crowd_bodies_${role}`;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.perObjectFrustumCulled = false;
    mesh.sortObjects = false;
    const geometries = new Map<SpectatorNode, number>(parts.map(([node, g]) => [node, mesh.addGeometry(g)]));
    const first = geometries.values().next().value as number;
    const color = new THREE.Color();
    this.seats.forEach((seat, i) => {
      mesh.addInstance(first);
      mesh.setVisibleAt(i, false);
      if (tint(seat, role, nodes[0]!, color)) mesh.setColorAt(i, color);
    });
    this.bodies.push({ role, mesh, geometries, shown: this.seats.map(() => null) });
    this.group.add(mesh);
  }

  /** Raises the crowd's excitement (a hit about 0.3, a knockout 1). */
  excite(amount: number): void {
    this.boost += amount;
  }

  /** Moves everyone to `time`, watching the fight at `focus` (null: no fight to watch, heads only look around). */
  animate(time: number, focus: Readonly<FloorFocus> | null): void {
    const dt = Math.max(0, time - this.last);
    this.last = time;
    this.excitement = nextExcitement(this.excitement, dt, this.boost);
    this.boost = 0;
    const poses = this.seats.map((seat) => spectatorPose(seat, time, this.excitement, focus));
    for (const layer of this.heads) {
      layer.seats.forEach((index, i) => layer.mesh.setMatrixAt(i, this.headMatrix(index, poses[index]!)));
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const layer of this.instancedBodies) {
      layer.seats.forEach((index, i) => {
        const shown = layer.node === bodyFor(this.seats[index]!, poses[index]!.cheering);
        layer.mesh.setMatrixAt(i, shown ? this.bodyMatrix(index, poses[index]!) : this.matrix.compose(this.position, this.body, HIDDEN));
      });
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const layer of this.bodies) {
      this.seats.forEach((seat, i) => this.showBody(layer, i, bodyFor(seat, poses[i]!.cheering), poses[i]!));
    }
  }

  /** Puts seat `index` on body `node` in a batched layer, swapping its shape when the body changes and hiding it where the body lacks the layer's role. */
  private showBody(layer: BodyLayer, index: number, node: SpectatorNode, pose: Readonly<SpectatorPose>): void {
    const id = layer.geometries.get(node);
    const next = id === undefined ? null : node;
    if (next !== layer.shown[index]) {
      if (id !== undefined) layer.mesh.setGeometryIdAt(index, id);
      layer.mesh.setVisibleAt(index, next !== null);
      layer.shown[index] = next;
    }
    if (next !== null) layer.mesh.setMatrixAt(index, this.bodyMatrix(index, pose));
  }

  /** Sets this.body to the spectator's swaying, turned body rotation and this.position to their body origin. */
  private orient(index: number, pose: Readonly<SpectatorPose>): void {
    const seat = this.seats[index]!;
    this.tilt.setFromEuler(this.euler.set(pose.pitch, 0, pose.roll));
    this.body.setFromAxisAngle(this.vertical, seat.look.turn + pose.bodyTurn).multiply(this.tilt);
    this.position.set(pose.x, pose.y, pose.z);
  }

  /** The matrix of one spectator's body, scaled by their build and height. */
  private bodyMatrix(index: number, pose: Readonly<SpectatorPose>): THREE.Matrix4 {
    const seat = this.seats[index]!;
    this.orient(index, pose);
    this.scale.set(seat.look.build, seat.look.height, seat.look.build);
    return this.matrix.compose(this.position, this.body, this.scale);
  }

  /** The matrix of one spectator's head, hair or hat: on the neck of the swaying body, turned toward where they look. */
  private headMatrix(index: number, pose: Readonly<SpectatorPose>): THREE.Matrix4 {
    this.orient(index, pose);
    this.up.set(0, pose.neck, 0).applyQuaternion(this.body);
    this.position.add(this.up);
    this.scale.setScalar(CROWD_HEAD_SCALE);
    const rotation = this.headTurn.setFromAxisAngle(this.vertical, pose.headTurn).premultiply(this.body);
    return this.matrix.compose(this.position, rotation, this.scale);
  }
}
