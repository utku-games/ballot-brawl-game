/**
 * Colour-vision checks for the team palette: simulates protanopia, deuteranopia and tritanopia and measures how far
 * apart two colours stay, as a CIE76 distance in CIELAB.
 * Simulation uses the Machado, Oliveira and Fernandes (2009) matrices at full severity, applied in linear sRGB.
 * Pure maths with no rendering, so the palette's distinctness is a unit test rather than a judgement call.
 */

export enum ColourVision {
  Typical = 'typical',
  Protanopia = 'protanopia',
  Deuteranopia = 'deuteranopia',
  Tritanopia = 'tritanopia',
}

type Matrix = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
type Triple = readonly [number, number, number];

const SIMULATION: Readonly<Record<ColourVision, Matrix>> = {
  [ColourVision.Typical]: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [ColourVision.Protanopia]: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  [ColourVision.Deuteranopia]: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  [ColourVision.Tritanopia]: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** Every simulated vision type, typical first. */
export const COLOUR_VISIONS: readonly ColourVision[] = [ColourVision.Typical, ColourVision.Protanopia, ColourVision.Deuteranopia, ColourVision.Tritanopia];

/** Smallest CIE76 distance at which two team colours count as clearly different (about twice a just-noticeable step). */
export const DISTINCT_DELTA_E = 25;

const BYTE = 255;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
/** sRGB transfer function constants. */
const SRGB_KNEE = 0.04045;
const SRGB_LINEAR_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
/** Linear sRGB to CIE XYZ (D65). */
const TO_XYZ: Matrix = [[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]];
const WHITE_X = 0.95047;
const WHITE_Z = 1.08883;
/** CIELAB constants (epsilon, kappa and the L, a, b scales). */
const LAB_EPSILON = 216 / 24389;
const LAB_KAPPA = 24389 / 27;
const LAB_L_SCALE = 116;
const LAB_L_OFFSET = 16;
const LAB_A_SCALE = 500;
const LAB_B_SCALE = 200;

function toLinear(channel: number): number {
  const c = channel / BYTE;
  return c <= SRGB_KNEE ? c / SRGB_LINEAR_SLOPE : ((c + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA;
}

function apply(m: Matrix, v: Triple): Triple {
  const row = (r: Triple): number => r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
  return [row(m[0]), row(m[1]), row(m[2])];
}

function clampUnit(v: Triple): Triple {
  return [Math.min(1, Math.max(0, v[0])), Math.min(1, Math.max(0, v[1])), Math.min(1, Math.max(0, v[2]))];
}

function labF(t: number): number {
  return t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + LAB_L_OFFSET) / LAB_L_SCALE;
}

/** The colour 0xRRGGBB as seen with the given vision, in CIELAB. */
export function simulatedLab(hex: number, vision: ColourVision): Triple {
  const rgb: Triple = [toLinear((hex >> RED_SHIFT) & BYTE), toLinear((hex >> GREEN_SHIFT) & BYTE), toLinear(hex & BYTE)];
  const [x, y, z] = apply(TO_XYZ, clampUnit(apply(SIMULATION[vision], rgb)));
  const fx = labF(x / WHITE_X);
  const fy = labF(y);
  const fz = labF(z / WHITE_Z);
  return [LAB_L_SCALE * fy - LAB_L_OFFSET, LAB_A_SCALE * (fx - fy), LAB_B_SCALE * (fy - fz)];
}

/** CIE76 distance between two colours as seen with the given vision. */
export function colourDistance(a: number, b: number, vision: ColourVision): number {
  const la = simulatedLab(a, vision);
  const lb = simulatedLab(b, vision);
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]);
}

/** The smallest distance between any two colours of the palette with the given vision (Infinity below two colours). */
export function minPaletteDistance(palette: readonly number[], vision: ColourVision): number {
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < palette.length; i += 1) {
    for (let j = i + 1; j < palette.length; j += 1) min = Math.min(min, colourDistance(palette[i], palette[j], vision));
  }
  return min;
}
