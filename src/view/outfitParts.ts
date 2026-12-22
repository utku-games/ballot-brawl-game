/**
 * Turns an outfit into the colours of the base body (torso, sleeves, trousers) and the extra costume parts on top.
 * Every outfit has its own small builder; sizes come from the body dimensions so a coat fits a tall and a short build.
 * Long garments hang from the hip point so the legs keep animating underneath and kicks still poke out.
 * Each outfit also names its sculpted-kit cut; flat details the sculpted torso already carries (shirt fronts, lapels,
 * stripes) are listed apart so the rig drops them when the kit is loaded and keeps them on the primitive fallback.
 */
import { Outfit } from '../roster/lookTypes';
import { torsoFrontZ, type BodyDims } from './buildShapes';
import { FootStyle, TorsoStyle, type KitCostume } from './kitPlan';
import { Anchor, BLACK, ColorSlot, DENIM, GOLD, part, Shape, SILVER, WHITE, type Paint, type PartSpec } from './partSpec';

export interface OutfitLayout {
  torso: Paint;
  sleeves: Paint;
  pants: Paint;
  parts: PartSpec[];
  /** Flat details the sculpted kit torso already models; drawn only on the primitive fallback body. */
  detail: PartSpec[];
  kit: KitCostume;
}

function costume(style: TorsoStyle, feet: FootStyle, shirt: Paint): KitCostume {
  return { style, feet, sport: false, shirt };
}

/** Thickness of flat cloth pieces such as lapels and shirt fronts. */
const CLOTH = 0.012;
/** Gap that keeps a surface piece just in front of the body so it never flickers into it. */
const LIFT = 0.006;
/** The top of every skirt sits this far above the hip point, inside the torso. */
const SKIRT_TUCK = 0.05;
/** Skirts stop this far above the floor. */
const SKIRT_HEM = 0.03;
/** Distance from the torso top down to where a shirt front starts. */
const THROAT = 0.04;
const FUR = 0xd8ccb0;
const LEATHER_PANTS = 0x22262e;

function front(d: Readonly<BodyDims>, y: number): number {
  return torsoFrontZ(d, y) + LIFT;
}

/** Shirt front between the lapels; an open collar is wider and shorter so it does not read as a tie. */
function shirt(d: Readonly<BodyDims>, color: Paint, open: boolean): PartSpec {
  const height = d.torsoHeight * (open ? 0.36 : 0.5);
  const y = d.torsoHeight - THROAT - height / 2;
  return part({ shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, front(d, y) - LIFT / 2], size: [d.torsoWidth * (open ? 0.34 : 0.2), height, CLOTH], color });
}

function lapels(d: Readonly<BodyDims>, color: Paint): PartSpec[] {
  const y = d.torsoHeight * 0.62;
  return [-1, 1].map((side) => part({
    shape: Shape.Box, anchor: Anchor.Torso, position: [side * d.torsoWidth * 0.13, y, front(d, y)],
    size: [d.torsoWidth * 0.12, d.torsoHeight * 0.55, CLOTH], rotation: [0, 0, side * 0.3], color,
  }));
}

/** A skirt hanging from the hips: lengthFraction of the leg length, flaring to flare times the torso width. */
/** Shorts reach this share of the leg; each leg's tube is this many leg radii wide; the waistband height, meters. */
const SHORTS_LENGTH = 0.32;
const SHORTS_FLARE = 1.18;
const WAISTBAND = 0.08;
/** The waistband stays inside the hips' width, so it reads as a band and not a drum. */
const WAIST_WIDTH = 0.9;
/** The robe drops to the shins and flares only a little, so it reads as a garment and not a skirt. */
const ROBE_LENGTH = 0.85;
const ROBE_FLARE = 1.12;

function skirt(d: Readonly<BodyDims>, lengthFraction: number, flare: number, color: Paint): PartSpec {
  const height = Math.min(d.legLength * lengthFraction, d.legLength - SKIRT_HEM) + SKIRT_TUCK;
  const hips = Math.max(d.torsoWidth, (d.hipWidth + d.legRadius * 2) * 2);
  return part({
    shape: Shape.Cone, anchor: Anchor.Body, position: [0, SKIRT_TUCK - height / 2, 0],
    size: [hips * flare, height, hips * 0.95], color,
  });
}

/** Coat tails behind the legs, and optional side panels for a coat that hangs open. */
function tails(d: Readonly<BodyDims>, lengthFraction: number, sides: boolean, color: Paint): PartSpec[] {
  const length = d.legLength * lengthFraction + SKIRT_TUCK;
  const y = SKIRT_TUCK - length / 2;
  const back = part({ shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, -(d.legRadius + 0.035)], size: [d.torsoWidth * 0.85, length, 0.05], color });
  if (!sides) return [back];
  const side = (s: number): PartSpec => part({
    shape: Shape.Box, anchor: Anchor.Torso, position: [s * (d.torsoWidth / 2 - 0.03), y, 0], size: [0.05, length, d.torsoDepth * 0.9], color,
  });
  return [back, side(-1), side(1)];
}

function suit(d: Readonly<BodyDims>): OutfitLayout {
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.MainDark, parts: [],
    detail: [shirt(d, WHITE, false), ...lapels(d, ColorSlot.MainDark)], kit: costume(TorsoStyle.Suit, FootStyle.Shoe, WHITE),
  };
}

function trouserSuit(d: Readonly<BodyDims>): OutfitLayout {
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.MainDark, parts: [],
    detail: [shirt(d, ColorSlot.Accent, false), ...lapels(d, ColorSlot.MainDark)], kit: costume(TorsoStyle.Suit, FootStyle.Shoe, ColorSlot.Accent),
  };
}

function frockCoat(d: Readonly<BodyDims>): OutfitLayout {
  return { ...suit(d), parts: tails(d, 0.55, false, ColorSlot.Main), kit: costume(TorsoStyle.Suit, FootStyle.Boot, WHITE) };
}

function militaryCoat(d: Readonly<BodyDims>): OutfitLayout {
  const epaulettes = [-1, 1].map((s) => part({
    shape: Shape.Box, anchor: Anchor.Torso, position: [s * d.shoulderWidth * 0.95, d.torsoHeight - 0.03, 0], size: [0.17, 0.05, 0.15], color: ColorSlot.Accent,
  }));
  const y = d.torsoHeight * 0.5;
  const sash = part({
    shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, front(d, y) + LIFT], size: [0.08, d.torsoHeight * 1.05, CLOTH], rotation: [0, 0, 0.6], color: ColorSlot.Accent,
  });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: WHITE, parts: [...epaulettes, sash, ...tails(d, 0.5, true, ColorSlot.Main)],
    detail: [], kit: costume(TorsoStyle.Coat, FootStyle.Boot, WHITE),
  };
}

function toga(d: Readonly<BodyDims>): OutfitLayout {
  const y = d.torsoHeight * 0.6;
  const sash = part({
    shape: Shape.Box, anchor: Anchor.Torso, position: [-d.torsoWidth * 0.18, y, front(d, y)], size: [d.torsoWidth * 0.3, d.torsoHeight * 1.05, CLOTH * 2],
    rotation: [0, 0, -0.5], color: ColorSlot.Accent,
  });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Skin, pants: ColorSlot.Skin, parts: [skirt(d, 0.55, 1.2, ColorSlot.Main)],
    detail: [sash], kit: costume(TorsoStyle.Toga, FootStyle.Shoe, WHITE),
  };
}

function gown(d: Readonly<BodyDims>): OutfitLayout {
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.Main, parts: [skirt(d, 1, 1.7, ColorSlot.Main)],
    detail: [], kit: costume(TorsoStyle.Plain, FootStyle.Shoe, WHITE),
  };
}

/** A long robe: a straight, barely flared drop to the shins with a front opening and a hem band in the accent colour. */
function robe(d: Readonly<BodyDims>): OutfitLayout {
  const belt = part({ shape: Shape.Cylinder, anchor: Anchor.Torso, position: [0, 0.08, 0], size: [d.torsoWidth * 1.04, 0.06, d.torsoDepth * 1.1], color: ColorSlot.Accent });
  const drop = skirt(d, ROBE_LENGTH, ROBE_FLARE, ColorSlot.Main);
  const height = drop.size[1];
  const opening = part({
    shape: Shape.Box, anchor: Anchor.Body, position: [0, SKIRT_TUCK - height / 2, drop.size[2] / 2 * 0.92], size: [0.09, height * 0.98, CLOTH * 2], color: ColorSlot.Accent,
  });
  const hem = part({
    shape: Shape.Cylinder, anchor: Anchor.Body, position: [0, SKIRT_TUCK - height + 0.03, 0], size: [drop.size[0] * 1.02, 0.06, drop.size[2] * 1.02], color: ColorSlot.Accent,
  });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.Main, parts: [belt, drop, opening, hem],
    detail: [], kit: costume(TorsoStyle.Plain, FootStyle.Shoe, WHITE),
  };
}

function doublet(d: Readonly<BodyDims>): OutfitLayout {
  const puffs = [-1, 1].map((s) => part({
    shape: Shape.Sphere, anchor: Anchor.Torso, position: [s * d.shoulderWidth, d.torsoHeight - 0.08, 0], size: [0.22, 0.2, 0.22], color: ColorSlot.Main,
  }));
  const buttons = [0.35, 0.5, 0.65].map((f) => part({
    shape: Shape.Sphere, anchor: Anchor.Torso, position: [0, d.torsoHeight * f, front(d, d.torsoHeight * f)], size: [0.04, 0.04, 0.04], color: GOLD,
  }));
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.MainDark, parts: [...puffs, skirt(d, 0.18, 1.15, ColorSlot.Main)],
    detail: buttons, kit: costume(TorsoStyle.Coat, FootStyle.Boot, WHITE),
  };
}

function labCoat(d: Readonly<BodyDims>): OutfitLayout {
  return {
    torso: WHITE, sleeves: WHITE, pants: ColorSlot.MainDark, parts: tails(d, 0.5, true, WHITE),
    detail: [shirt(d, ColorSlot.Main, false)], kit: costume(TorsoStyle.Coat, FootStyle.Shoe, ColorSlot.Main),
  };
}

function parka(d: Readonly<BodyDims>): OutfitLayout {
  const ruff = part({
    shape: Shape.Torus, anchor: Anchor.Torso, position: [0, d.torsoHeight - 0.02, 0], size: [d.torsoWidth * 0.75, 0.1, d.torsoDepth], rotation: [Math.PI / 2, 0, 0], color: FUR,
  });
  const y = d.torsoHeight * 0.5;
  const zip = part({ shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, front(d, y)], size: [0.02, d.torsoHeight * 0.85, CLOTH], color: ColorSlot.MainDark });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: DENIM, parts: [ruff, skirt(d, 0.3, 1.15, ColorSlot.Main)],
    detail: [zip], kit: costume(TorsoStyle.Coat, FootStyle.Boot, ColorSlot.MainDark),
  };
}

function turtleneck(d: Readonly<BodyDims>): OutfitLayout {
  const roll = part({ shape: Shape.Cylinder, anchor: Anchor.Torso, position: [0, d.torsoHeight - 0.02, 0], size: [0.3, 0.12, 0.3], color: ColorSlot.Main });
  return { torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: DENIM, parts: [roll], detail: [], kit: costume(TorsoStyle.Plain, FootStyle.Shoe, WHITE) };
}

function hoodie(d: Readonly<BodyDims>): OutfitLayout {
  const hood = part({ shape: Shape.Sphere, anchor: Anchor.Torso, position: [0, d.torsoHeight, -d.torsoDepth * 0.3], size: [d.torsoWidth * 0.6, 0.22, d.torsoDepth * 0.45], color: ColorSlot.Main });
  const y = d.torsoHeight * 0.3;
  const pocket = part({ shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, front(d, y)], size: [d.torsoWidth * 0.5, d.torsoHeight * 0.22, CLOTH], color: ColorSlot.MainDark });
  const strings = [-1, 1].map((s) => {
    const sy = d.torsoHeight * 0.75;
    return part({ shape: Shape.Box, anchor: Anchor.Torso, position: [s * 0.05, sy, front(d, sy)], size: [0.015, 0.16, CLOTH], color: WHITE });
  });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: DENIM, parts: [hood, pocket, ...strings],
    detail: [], kit: costume(TorsoStyle.Plain, FootStyle.Trainer, WHITE),
  };
}

function leatherJacket(d: Readonly<BodyDims>): OutfitLayout {
  const y = d.torsoHeight * 0.5;
  const zip = part({ shape: Shape.Box, anchor: Anchor.Torso, position: [d.torsoWidth * 0.08, y, front(d, y)], size: [0.015, d.torsoHeight * 0.8, CLOTH], color: SILVER });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: LEATHER_PANTS, parts: [zip],
    detail: [shirt(d, BLACK, false), ...lapels(d, ColorSlot.Main)], kit: costume(TorsoStyle.Suit, FootStyle.Boot, BLACK),
  };
}

function casual(d: Readonly<BodyDims>): OutfitLayout {
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: DENIM, parts: [],
    detail: [shirt(d, ColorSlot.Accent, true), ...lapels(d, ColorSlot.MainDark)], kit: costume(TorsoStyle.Suit, FootStyle.Trainer, ColorSlot.Accent),
  };
}

/** Split-leg shorts: a short tube on each thigh that swings with the leg, under a waistband, so they never read as a skirt. */
function shorts(d: Readonly<BodyDims>): PartSpec[] {
  const length = d.legLength * SHORTS_LENGTH;
  const tube = d.legRadius * SHORTS_FLARE * 2;
  const leg = (anchor: Anchor): PartSpec => part({
    shape: Shape.Cylinder, anchor, position: [0, SKIRT_TUCK - length / 2, 0], size: [tube, length, tube], color: ColorSlot.MainDark,
  });
  const hips = (d.hipWidth + d.legRadius) * 2 * WAIST_WIDTH;
  const band = part({
    shape: Shape.Cylinder, anchor: Anchor.Body, position: [0, SKIRT_TUCK - WAISTBAND / 2, 0], size: [hips, WAISTBAND, d.torsoDepth * 0.85], color: ColorSlot.MainDark,
  });
  return [band, leg(Anchor.LegL), leg(Anchor.LegR)];
}

/** Sports kit: shirt in the main colour with an accent stripe and number panel, shorts, bare legs below the knee. */
function jersey(d: Readonly<BodyDims>): OutfitLayout {
  const y = d.torsoHeight * 0.55;
  const stripe = part({ shape: Shape.Box, anchor: Anchor.Torso, position: [0, y, front(d, y)], size: [d.torsoWidth * 0.9, 0.06, CLOTH], color: ColorSlot.Accent });
  return {
    torso: ColorSlot.Main, sleeves: ColorSlot.Main, pants: ColorSlot.Skin, parts: shorts(d),
    detail: [stripe], kit: { style: TorsoStyle.Sport, feet: FootStyle.Trainer, sport: true, shirt: WHITE },
  };
}

/** No clothes: body, arms and legs all in the fur (hair) colour. */
function fur(): OutfitLayout {
  return { torso: ColorSlot.Hair, sleeves: ColorSlot.Hair, pants: ColorSlot.Hair, parts: [], detail: [], kit: costume(TorsoStyle.Plain, FootStyle.Shoe, ColorSlot.Hair) };
}

const BUILDERS: Readonly<Record<Outfit, (d: Readonly<BodyDims>) => OutfitLayout>> = {
  [Outfit.Suit]: suit,
  [Outfit.TrouserSuit]: trouserSuit,
  [Outfit.FrockCoat]: frockCoat,
  [Outfit.MilitaryCoat]: militaryCoat,
  [Outfit.Toga]: toga,
  [Outfit.Gown]: gown,
  [Outfit.Doublet]: doublet,
  [Outfit.Robe]: robe,
  [Outfit.LabCoat]: labCoat,
  [Outfit.Parka]: parka,
  [Outfit.Turtleneck]: turtleneck,
  [Outfit.Hoodie]: hoodie,
  [Outfit.LeatherJacket]: leatherJacket,
  [Outfit.Casual]: casual,
  [Outfit.Jersey]: jersey,
  [Outfit.Fur]: fur,
};

export function outfitLayout(outfit: Outfit, dims: Readonly<BodyDims>): OutfitLayout {
  return BUILDERS[outfit](dims);
}
