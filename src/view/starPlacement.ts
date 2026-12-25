/**
 * Where an impact star sits and how big it is: a compact star at chest height, sized by the move family, shrunk when
 * another star is still live close by (two hits at once in a team fight), and always kept below the face cards.
 * Every face card's bottom edge stands above FACE_FLOOR, so a star whose top stays under it can never cover a face.
 * Pure: family scale and crowding in, world radius and centre height out; matchView.ts pops the star there.
 */

/** Height no face card reaches down to, meters: the lowest card bottom on the roster less a margin for the hit wobble. */
export const FACE_FLOOR = 0.9;
/** Star radius at the peak of its pop for a punch, meters; kicks and finishers scale it by family. */
export const BASE_RADIUS = 0.34;
/** Largest star radius of any family, meters, so even a finisher's star stays a compact flash. */
export const MAX_RADIUS = 0.42;
/** Radius share a star keeps when another live star is this close, so two hits at once never hide a fighter's body. */
export const CROWDED_SCALE = 0.6;
export const CROWD_DISTANCE = 1.2;
/** Height the star aims for, meters: the body just under the shortest face card, where the blow lands on the torso. */
export const CHEST_HEIGHT = 0.56;

/** The world radius of a star for a move family's scale; `crowded` when another live star is within CROWD_DISTANCE. */
export function starRadius(familyScale: number, crowded: boolean): number {
  return Math.min(MAX_RADIUS, BASE_RADIUS * familyScale) * (crowded ? CROWDED_SCALE : 1);
}

/** The centre height of a star of `radius`: chest height, lowered when needed so its top stays under the face cards. */
export function starHeight(radius: number): number {
  return Math.max(radius, Math.min(CHEST_HEIGHT, FACE_FLOOR - radius));
}
