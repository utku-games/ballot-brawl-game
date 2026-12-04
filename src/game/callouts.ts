/**
 * Announcer call-outs for fight events: the banner text and the subtitle caption for a fired finisher or signature special.
 * The banner shows the move's name as before; the caption adds who fired it ("Donald Trump: Huge Rally!").
 * Pure rules over the match state and roster data, shared by the HUD banner and the Subtitles setting.
 */
import { MoveKind } from '../fight/moves';
import type { FightEvent, MatchState } from '../fight/fightTypes';
import { fighterById } from '../roster/roster';
import { signatureSpecialOf } from '../roster/signatureSpecials';

/** Ends every call-out, as the announcer shouts it. */
const EXCLAMATION = '!';
/** Between the fighter's name and the move in a caption. */
const CAPTION_SEPARATOR = ': ';

/** What the announcer says for an event: the banner text and the matching subtitle caption. */
export interface Callout {
  banner: string;
  caption: string;
}

/** Adds an exclamation mark unless the name already ends with one. */
export function exclaim(name: string): string {
  return name.endsWith(EXCLAMATION) ? name : `${name}${EXCLAMATION}`;
}

/** The call-out for an event: a finisher swing or a fighter's own signature special; null for every other event. */
export function calloutFor(state: Readonly<MatchState>, event: Readonly<FightEvent>): Callout | null {
  if (event.kind !== 'swing') return null;
  const fighter = state.fighters.find((f) => f.slotId === event.attacker);
  if (!fighter) return null;
  const def = fighterById(fighter.fighterId);
  let banner: string;
  if (event.move === MoveKind.Finisher) banner = `${def.finisher}${EXCLAMATION}`;
  else if (fighter.profile.special === event.move) banner = exclaim(signatureSpecialOf(fighter.fighterId).name);
  else return null;
  return { banner, caption: `${def.name}${CAPTION_SEPARATOR}${banner}` };
}
