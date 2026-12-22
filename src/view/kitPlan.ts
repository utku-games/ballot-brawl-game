/**
 * Pure plan of a sculpted fighter: which pieces of the fighter kit (brawl-fighter-kit in utku-assets) a costume uses.
 * It also gives the colour each paint role of a piece takes and how far each piece stretches to fit a build.
 * The kit is modelled at the average build with materials named by role, so one kit dresses every fighter in their colours.
 */
import { AVERAGE, type BodyDims } from './buildShapes';
import { ColorSlot, type Paint } from './partSpec';

/** Node names of the kit's pieces; each node's origin sits on the rig pivot it hangs from. */
export enum KitNode {
  TorsoSuit = 'torso_suit',
  TorsoCoat = 'torso_coat',
  TorsoSport = 'torso_sport',
  TorsoToga = 'torso_toga',
  TorsoPlain = 'torso_plain',
  Arm = 'arm',
  ArmSport = 'arm_sport',
  Fist = 'fist',
  Leg = 'leg',
  LegSport = 'leg_sport',
  Shoe = 'shoe',
  Boot = 'boot',
  Trainer = 'trainer',
  Neck = 'neck',
}

/** Material names in the kit: what each surface of a piece is, not its colour. */
export enum KitRole {
  Cloth = 'cloth',
  Trim = 'trim',
  Accent = 'accent',
  Shirt = 'shirt',
  Skin = 'skin',
  Shade = 'shade',
  Shoe = 'shoe',
  Sole = 'sole',
}

/** Torso cut of a costume. */
export enum TorsoStyle {
  Suit = 'suit',
  Coat = 'coat',
  Sport = 'sport',
  Toga = 'toga',
  Plain = 'plain',
}

export enum FootStyle {
  Shoe = 'shoe',
  Boot = 'boot',
  Trainer = 'trainer',
}

/** What a costume asks of the kit: torso cut, feet, bare sporty limbs and the colour of its shirt front. */
export interface KitCostume {
  style: TorsoStyle;
  feet: FootStyle;
  sport: boolean;
  shirt: Paint;
}

/** The colours one piece is painted with; roles a piece lacks are ignored. */
export type RolePaints = Readonly<Record<KitRole, Paint>>;

const TORSO_NODES: Readonly<Record<TorsoStyle, KitNode>> = {
  [TorsoStyle.Suit]: KitNode.TorsoSuit,
  [TorsoStyle.Coat]: KitNode.TorsoCoat,
  [TorsoStyle.Sport]: KitNode.TorsoSport,
  [TorsoStyle.Toga]: KitNode.TorsoToga,
  [TorsoStyle.Plain]: KitNode.TorsoPlain,
};
const FOOT_NODES: Readonly<Record<FootStyle, KitNode>> = {
  [FootStyle.Shoe]: KitNode.Shoe,
  [FootStyle.Boot]: KitNode.Boot,
  [FootStyle.Trainer]: KitNode.Trainer,
};

/** Dark leather of shoes and boots, and their soles. */
export const SHOE_COLOR = 0x1a1410;
export const SOLE_COLOR = 0x0d0a08;
/** How much darker than the skin tone the neck's shade under the chin is. */
export const SHADE_DARKEN = 0.62;

/** The kit pieces of one fighter. */
export interface KitPieces {
  torso: KitNode;
  arm: KitNode;
  leg: KitNode;
  foot: KitNode;
}

export function kitPieces(costume: Readonly<KitCostume>): KitPieces {
  return {
    torso: TORSO_NODES[costume.style],
    arm: costume.sport ? KitNode.ArmSport : KitNode.Arm,
    leg: costume.sport ? KitNode.LegSport : KitNode.Leg,
    foot: FOOT_NODES[costume.feet],
  };
}

/** Inputs of the role colours of one piece: its own cloth, the costume's shirt and the skin's shade colour. */
export interface PaintInput {
  cloth: Paint;
  /** Lapels, collars, cuffs and hems; the cloth itself on limbs, so cuffs read by shape and outline. */
  trim: Paint;
  shirt: Paint;
  shade: number;
}

/** The colour of every role of a piece; a piece painted skin (bare arms, toga legs) is skin all over. */
export function rolePaints(input: Readonly<PaintInput>): RolePaints {
  const bare = input.cloth === ColorSlot.Skin;
  return {
    [KitRole.Cloth]: input.cloth,
    [KitRole.Trim]: bare ? ColorSlot.Skin : input.trim,
    [KitRole.Accent]: ColorSlot.Accent,
    [KitRole.Shirt]: input.shirt,
    [KitRole.Skin]: ColorSlot.Skin,
    [KitRole.Shade]: input.shade,
    [KitRole.Shoe]: SHOE_COLOR,
    [KitRole.Sole]: SOLE_COLOR,
  };
}

export type Stretch = readonly [number, number, number];

/** How far a piece stretches along x, y and z to fit a build, from the average build the kit is modelled at. */
export function kitStretch(node: KitNode, dims: Readonly<BodyDims>): Stretch {
  const limb = dims.limbRadius / AVERAGE.limbRadius;
  const legThick = dims.legRadius / AVERAGE.legRadius;
  switch (node) {
    case KitNode.TorsoSuit:
    case KitNode.TorsoCoat:
    case KitNode.TorsoSport:
    case KitNode.TorsoToga:
    case KitNode.TorsoPlain:
      return [dims.torsoWidth / AVERAGE.torsoWidth, dims.torsoHeight / AVERAGE.torsoHeight, dims.torsoDepth / AVERAGE.torsoDepth];
    case KitNode.Arm:
    case KitNode.ArmSport:
      return [limb, dims.armLength / AVERAGE.armLength, limb];
    case KitNode.Fist:
      return [limb, limb, limb];
    case KitNode.Leg:
    case KitNode.LegSport:
      return [legThick, dims.legLength / AVERAGE.legLength, legThick];
    default:
      return [1, 1, 1];
  }
}
