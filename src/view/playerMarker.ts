/**
 * The marker under a player-controlled fighter: its colour and its shape, a triangle point for Player 1 and a diamond
 * point for Player 2, so the two players' markers differ by shape as well as colour.
 * Maps each shape to the shared geometry that draws it.
 * Pure data; fighterView.ts applies it to the marker mesh.
 */
import type { SharedPart } from './bobbleheadParts';

export enum MarkerShape {
  Triangle = 'triangle',
  Diamond = 'diamond',
}

export interface PlayerMarker {
  /** 0xRRGGBB. */
  color: number;
  shape: MarkerShape;
}

/** The shared geometry of each marker shape. */
export const MARKER_PART: Readonly<Record<MarkerShape, SharedPart>> = {
  [MarkerShape.Triangle]: 'marker',
  [MarkerShape.Diamond]: 'markerTwo',
};
