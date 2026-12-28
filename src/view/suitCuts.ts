/**
 * Turns a suit cut into the extra costume pieces and paint changes that set one suited fighter apart from another.
 * Each cut has a small builder of flat cloth pieces on the torso front (buttons, a waistcoat, a sash, a scarf, a rosette)
 * sized from the body dimensions, plus optional overrides for the shirt and sleeve paint.
 * Pure data like the outfit layouts, so every cut is unit-tested without a renderer; fighterModel.ts applies it.
 */
import { Outfit, SuitCut } from '../roster/lookTypes';
import { torsoFrontZ, type BodyDims } from './buildShapes';
import { Anchor, ColorSlot, GOLD, part, Shape, WHITE, type Paint, type PartSpec } from './partSpec';

/** What a cut changes on a suit-type outfit; a null paint keeps the outfit's own. */
export interface CutDress {
  parts: PartSpec[];
  shirt: Paint | null;
  sleeves: Paint | null;
}

/** Outfits a cut applies to: the tailored ones. */
export const CUT_OUTFITS: ReadonlySet<Outfit> = new Set([Outfit.Suit, Outfit.TrouserSuit, Outfit.FrockCoat]);

/** Gap in front of the torso surface, so a piece never flickers into it. */
const LIFT = 0.008;
/** Thickness of flat cloth pieces. */
const CLOTH = 0.014;
/** Distance below the torso top where the throat sits. */
const THROAT = 0.06;
/** A pale blue shirt for open collars. */
const PALE_SHIRT = 0xb8cce0;
const BUTTON = 0.05;
const KEEP: Omit<CutDress, 'parts'> = { shirt: null, sleeves: null };

function frontZ(d: Readonly<BodyDims>, y: number): number {
  return torsoFrontZ(d, y) + LIFT;
}

/** A flat box on the torso front centred at (x, y). */
function flat(d: Readonly<BodyDims>, x: number, y: number, w: number, h: number, color: Paint, tilt = 0): PartSpec {
  return part({ shape: Shape.Box, anchor: Anchor.Torso, position: [x, y, frontZ(d, y)], size: [w, h, CLOTH], rotation: [0, 0, tilt], color });
}

function button(d: Readonly<BodyDims>, x: number, y: number, color: Paint, size = BUTTON): PartSpec {
  return part({ shape: Shape.Sphere, anchor: Anchor.Torso, position: [x, y, frontZ(d, y) + CLOTH / 2], size: [size, size, size * 0.6], color });
}

/** Pocket square at the chest on the wearer's left (screen right when facing). */
function pocketSquare(d: Readonly<BodyDims>, color: Paint): PartSpec {
  const y = d.torsoHeight * 0.66;
  return flat(d, d.torsoWidth * 0.27, y, 0.07, 0.05, color, 0.2);
}

function doubleBreasted(d: Readonly<BodyDims>): CutDress {
  const rows = [0.24, 0.36, 0.48].map((f) => d.torsoHeight * f);
  const columns = [-1, 1].map((s) => s * d.torsoWidth * 0.11);
  const buttons = rows.flatMap((y) => columns.map((x) => button(d, x, y, GOLD)));
  return { ...KEEP, parts: [...buttons, pocketSquare(d, ColorSlot.Accent)] };
}

/** A waistcoat panel over the shirt front, with buttons and a gold watch chain across the belly. */
function waistcoat(d: Readonly<BodyDims>, color: Paint): PartSpec[] {
  const top = d.torsoHeight * 0.6;
  const bottom = d.torsoHeight * 0.12;
  const panel = flat(d, 0, (top + bottom) / 2, d.torsoWidth * 0.34, top - bottom, color);
  const buttons = [0.2, 0.3, 0.4, 0.5].map((f) => button(d, 0, d.torsoHeight * f, GOLD, BUTTON * 0.7));
  const chainY = d.torsoHeight * 0.27;
  const chain = [-1, 1].map((s) => flat(d, s * d.torsoWidth * 0.08, chainY, d.torsoWidth * 0.16, 0.014, GOLD, s * -0.25));
  return [panel, ...buttons, ...chain];
}

function threePiece(d: Readonly<BodyDims>): CutDress {
  return { ...KEEP, parts: waistcoat(d, ColorSlot.MainDark) };
}

function openCollar(d: Readonly<BodyDims>): CutDress {
  const y = d.torsoHeight - THROAT;
  const collar = [-1, 1].map((s) => flat(d, s * 0.06, y, 0.09, 0.06, PALE_SHIRT, s * 0.5));
  return { parts: collar, shirt: PALE_SHIRT, sleeves: null };
}

function sash(d: Readonly<BodyDims>): CutDress {
  const y = d.torsoHeight * 0.48;
  const band = flat(d, 0, y, 0.11, d.torsoHeight * 1.05, ColorSlot.Accent, 0.62);
  const medal = part({ shape: Shape.Cylinder, anchor: Anchor.Torso, position: [d.torsoWidth * 0.14, d.torsoHeight * 0.3, frontZ(d, d.torsoHeight * 0.3) + CLOTH],
    size: [0.08, 0.02, 0.08], rotation: [Math.PI / 2, 0, 0], color: GOLD });
  return { ...KEEP, parts: [band, medal] };
}

/** A scarf: a roll round the neck and two long ends down the front, one longer than the other. */
function scarf(d: Readonly<BodyDims>): CutDress {
  const roll = part({ shape: Shape.Torus, anchor: Anchor.Torso, position: [0, d.torsoHeight - 0.03, 0.02],
    size: [d.torsoWidth * 0.62, 0.08, d.torsoDepth * 0.95], rotation: [Math.PI / 2, 0, 0], color: ColorSlot.Accent });
  const end = (side: number, share: number): PartSpec => {
    const length = d.torsoHeight * share;
    const y = d.torsoHeight - THROAT - length / 2;
    return flat(d, side * d.torsoWidth * 0.12, y, 0.1, length, ColorSlot.Accent);
  };
  return { ...KEEP, parts: [roll, end(-1, 0.7), end(1, 0.55)] };
}

/** Jacket off: white sleeves, a waistcoat in the suit colour and braces showing above it. */
function shirtsleeves(d: Readonly<BodyDims>): CutDress {
  const braces = [-1, 1].map((s) => flat(d, s * d.torsoWidth * 0.2, d.torsoHeight * 0.75, 0.035, d.torsoHeight * 0.32, ColorSlot.Accent));
  return { parts: [...waistcoat(d, ColorSlot.Main), ...braces], shirt: WHITE, sleeves: WHITE };
}

/** A big two-ring campaign rosette on the lapel with ribbon tails, and a white pocket square. */
function rosette(d: Readonly<BodyDims>): CutDress {
  const x = -d.torsoWidth * 0.2;
  const y = d.torsoHeight * 0.64;
  const z = frontZ(d, y) + CLOTH;
  const disc = (size: number, color: Paint, dz: number): PartSpec => part({
    shape: Shape.Cylinder, anchor: Anchor.Torso, position: [x, y, z + dz], size: [size, 0.02, size], rotation: [Math.PI / 2, 0, 0], color,
  });
  const tails = [-1, 1].map((s) => flat(d, x + s * 0.03, y - 0.12, 0.045, 0.14, ColorSlot.Accent, s * 0.25));
  return { ...KEEP, parts: [disc(0.21, ColorSlot.Accent, 0), disc(0.13, WHITE, 0.012), disc(0.065, ColorSlot.Accent, 0.024), ...tails, pocketSquare(d, WHITE)] };
}

/** A closed tunic: a standing collar band, a centre button row and four patch pockets. */
function mandarin(d: Readonly<BodyDims>): CutDress {
  const collar = part({ shape: Shape.Cylinder, anchor: Anchor.Torso, position: [0, d.torsoHeight - 0.02, 0],
    size: [d.torsoWidth * 0.5, 0.07, d.torsoDepth * 0.72], color: ColorSlot.Main });
  const buttons = [0.18, 0.3, 0.42, 0.54, 0.66, 0.78].map((f) => button(d, 0, d.torsoHeight * f, ColorSlot.MainDark, BUTTON * 0.7));
  const pockets = [0.62, 0.26].flatMap((f) => [-1, 1].map((s) => flat(d, s * d.torsoWidth * 0.2, d.torsoHeight * f, 0.12, 0.1, ColorSlot.MainDark)));
  return { parts: [collar, ...buttons, ...pockets], shirt: ColorSlot.Main, sleeves: null };
}

const BUILDERS: Readonly<Record<SuitCut, (d: Readonly<BodyDims>) => CutDress>> = {
  [SuitCut.Classic]: () => ({ ...KEEP, parts: [] }),
  [SuitCut.DoubleBreasted]: doubleBreasted,
  [SuitCut.ThreePiece]: threePiece,
  [SuitCut.OpenCollar]: openCollar,
  [SuitCut.Sash]: sash,
  [SuitCut.Scarf]: scarf,
  [SuitCut.Shirtsleeves]: shirtsleeves,
  [SuitCut.Rosette]: rosette,
  [SuitCut.Mandarin]: mandarin,
};

/** The dress a cut adds to an outfit; outfits that are not tailored get nothing. */
export function suitCutDress(outfit: Outfit, cut: SuitCut, dims: Readonly<BodyDims>): CutDress {
  if (!CUT_OUTFITS.has(outfit)) return { ...KEEP, parts: [] };
  return BUILDERS[cut](dims);
}
