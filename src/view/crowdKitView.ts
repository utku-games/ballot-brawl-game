/**
 * Draws a crowd from the spectator kit with one instanced mesh per kit node and paint role, so dozens of varied people cost about a dozen draw calls.
 * Each spectator is coloured from their seat (jacket, trousers or hat, skin, hair), wears a body, head and hair style chosen by their look,
 * and sits in both their calm and their arms-up body, showing whichever crowdMotion.ts says, so people throw their arms up on big hits.
 * Every frame they bob, sway, lean in and turn their heads toward the fight; the crowd has no ink outline and softer shading than the fighters,
 * so it reads as real people behind the cartoon brawlers rather than more toys.
 */
import * as THREE from 'three';
import type { Seat } from './crowdLayout';
import { nextExcitement, spectatorPose, type FloorFocus } from './crowdMotion';
import { spectatorBody } from './spectatorBodies';
import { HairStyle } from './spectatorLooks';
import { SpectatorNode, SpectatorRole, type SpectatorKit } from './spectatorKit';
import { CROWD_KIT_BANDS } from './surfaceLooks';
import { createFighterMaterial } from './toonMaterials';
import { liftDark } from './inkFloor';

const WHITE = 0xffffff;
/** Linear luminance crowd colours never fall below: a little above the fighters' ink floor, so a dark-suited crowd stays
 * readable as people while the fighters, with their full range, keep the strongest contrast. */
const CROWD_FLOOR = 0.16;
/** Eyes, mouths and shoes. */
const SHADE_COLOR = 0x1a1410;
/** Heads (with their hair and hats) drawn at this share of the kit's size: everyday proportions, so the crowd reads
 * as people behind the bobblehead fighters rather than more toys. */
export const CROWD_HEAD_SCALE = 0.8;
/** Faces are drawn in the spectator's own skin darkened to this share: dark enough that eyes and mouth read from the
 * fight camera, still a soft feature line instead of black dots. */
export const FACE_SHADE = 0.3;
const HAIR_NODES: Readonly<Record<HairStyle, SpectatorNode>> = {
  [HairStyle.Short]: SpectatorNode.HairShort,
  [HairStyle.Long]: SpectatorNode.HairLong,
  [HairStyle.Hat]: SpectatorNode.Hat,
};
/** Hair and hat nodes, which ride on the head like it. */
const HEAD_NODES: ReadonlySet<SpectatorNode> = new Set([SpectatorNode.Head, ...Object.values(HAIR_NODES)]);
/** Scale of a body instance that is not shown this frame: collapsed to a point, so it draws nothing. */
const HIDDEN = new THREE.Vector3(0, 0, 0);

/** One instanced mesh: its kit node, which seats it draws and whether it rides on the body or on the head. */
interface Layer {
  node: SpectatorNode;
  mesh: THREE.InstancedMesh;
  seats: number[];
  onHead: boolean;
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

/** The skin darkened to FACE_SHADE, for eyes and mouth. */
export function faceShade(skin: number): number {
  const scale = (shift: number): number => Math.round(((skin >> shift) & 0xff) * FACE_SHADE) << shift;
  return scale(16) | scale(8) | scale(0);
}

/** Every node a spectator may show: both bodies (one when they always cheer), the head and their hair or hat. */
export function nodesOf(seat: Readonly<Seat>): SpectatorNode[] {
  return [...new Set([bodyFor(seat, seat.look.cheer), bodyFor(seat, true), SpectatorNode.Head, HAIR_NODES[seat.look.hair]])];
}

export class KitCrowd {
  readonly group = new THREE.Group();
  private readonly layers: Layer[] = [];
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

  constructor(kit: SpectatorKit, private readonly seats: readonly Seat[]) {
    this.group.name = 'crowd';
    const users = new Map<SpectatorNode, number[]>();
    seats.forEach((seat, i) => { for (const node of nodesOf(seat)) users.set(node, [...(users.get(node) ?? []), i]); });
    for (const [node, list] of users) {
      for (const [role, geometry] of kit.get(node) ?? []) this.addLayer(node, role, geometry, list);
    }
    this.animate(0, null);
  }

  private addLayer(node: SpectatorNode, role: SpectatorRole, geometry: THREE.BufferGeometry, list: number[]): void {
    const shade = role === SpectatorRole.Shade;
    const tinted = !shade || node === SpectatorNode.Head;
    const material = createFighterMaterial(tinted ? WHITE : SHADE_COLOR, CROWD_KIT_BANDS);
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.name = `crowd_${node}_${role}`;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const color = new THREE.Color();
    list.forEach((seat, i) => {
      const hex = roleColor(this.seats[seat], role, node);
      if (hex === null) return;
      color.setHex(hex);
      const [r, g, b] = liftDark([color.r, color.g, color.b], CROWD_FLOOR);
      mesh.setColorAt(i, color.setRGB(r, g, b));
    });
    this.layers.push({ node, mesh, seats: list, onHead: HEAD_NODES.has(node) });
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
    for (const layer of this.layers) {
      layer.seats.forEach((index, i) => layer.mesh.setMatrixAt(i, this.placed(layer, index, poses[index])));
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The instance matrix of one spectator's surface on `layer`: on the swaying body, on the turning head, or hidden. */
  private placed(layer: Readonly<Layer>, index: number, pose: ReturnType<typeof spectatorPose>): THREE.Matrix4 {
    const seat = this.seats[index];
    this.tilt.setFromEuler(this.euler.set(pose.pitch, 0, pose.roll));
    this.body.setFromAxisAngle(this.vertical, seat.look.turn + pose.bodyTurn).multiply(this.tilt);
    this.position.set(pose.x, pose.y, pose.z);
    if (layer.onHead) {
      this.up.set(0, pose.neck, 0).applyQuaternion(this.body);
      this.position.add(this.up);
      this.scale.setScalar(CROWD_HEAD_SCALE);
      const rotation = this.headTurn.setFromAxisAngle(this.vertical, pose.headTurn).premultiply(this.body);
      return this.matrix.compose(this.position, rotation, this.scale);
    }
    if (layer.node !== bodyFor(seat, pose.cheering)) return this.matrix.compose(this.position, this.body, HIDDEN);
    this.scale.set(seat.look.build, seat.look.height, seat.look.build);
    return this.matrix.compose(this.position, this.body, this.scale);
  }
}
