/**
 * Tests the move list over the whole roster: every fighter gets basics, four kit moves, the signature special with its
 * mechanic and the finisher, and each listed attack is the one the simulation performs for that input.
 * Inputs are printed for the active control scheme (keyboard, gamepad and touch through resolveDevice).
 * Pure: matches are built with the real match plan and stepped with stepMatch.
 */
import { describe, expect, it } from 'vitest';
import { METER_MAX } from '../../fight/fightConstants';
import { IDLE_INPUT, type FighterInput, type MatchState } from '../../fight/fightTypes';
import { createMatch } from '../../fight/matchSetup';
import { stepMatch } from '../../fight/matchStep';
import { MoveKind } from '../../fight/moveTypes';
import { buttonLabels } from '../../input/buttonLabels';
import { ControlScheme, InputDevice, resolveDevice } from '../../input/controlScheme';
import { ROSTER } from '../../roster/roster';
import { signatureSpecialOf } from '../../roster/signatureSpecials';
import { buildMatchSetup } from '../matchPlan';
import { MoveSection, moveListFor, type MoveEntry } from './moveList';
import { FINISHER_TEXT, SPECIAL_TEXT } from './moveText';
import { trainingPlan } from './trainingPlan';

/** Player and dummy this far either side of the centre, so every move can start at once. */
const HALF_GAP = 1;
const SCHEMES: readonly ControlScheme[] = [ControlScheme.Keyboard, ControlScheme.Gamepad, ControlScheme.Touch];

function rowsOf(fighterId: string, device: InputDevice, section: MoveSection): MoveEntry[] {
  return moveListFor(fighterId, device).sections.find((s) => s.section === section)?.rows ?? [];
}

/** A Training match for the fighter with both fighters close, the player facing +x. */
function closeMatch(fighterId: string): MatchState {
  const state = createMatch(buildMatchSetup(trainingPlan(fighterId, 0)));
  state.fighters[0].x = -HALF_GAP;
  state.fighters[1].x = HALF_GAP;
  return state;
}

/** The move the player swings on the first tick with this input. */
function swungMove(state: MatchState, input: Partial<FighterInput>): MoveKind | null {
  const next = stepMatch(state, [{ ...IDLE_INPUT, ...input }, IDLE_INPUT]);
  const swing = next.events.find((e) => e.kind === 'swing' && e.attacker === state.fighters[0].slotId);
  return swing?.kind === 'swing' ? swing.move : null;
}

/** Stick input for the kit rows, in list order: toward + punch, away + punch, toward + kick, away + kick. */
const KIT_INPUTS: readonly Partial<FighterInput>[] = [
  { moveX: 1, punch: true }, { moveX: -1, punch: true }, { moveX: 1, kick: true }, { moveX: -1, kick: true },
];

describe('move list', () => {
  it.each(ROSTER.map((f) => f.id))('lists a complete move list for %s', (id) => {
    const list = moveListFor(id, InputDevice.Keyboard);
    expect(list.sections.map((s) => s.section)).toEqual([MoveSection.Basics, MoveSection.Kit, MoveSection.Special, MoveSection.Finisher]);
    for (const section of list.sections) {
      for (const row of section.rows) {
        expect(row.name.length).toBeGreaterThan(0);
        expect(row.input.length).toBeGreaterThan(0);
        expect(row.detail.length).toBeGreaterThan(0);
      }
    }
    expect(rowsOf(id, InputDevice.Keyboard, MoveSection.Basics)).toHaveLength(4);
    expect(rowsOf(id, InputDevice.Keyboard, MoveSection.Kit)).toHaveLength(4);
  });

  it.each(ROSTER.map((f) => f.id))('lists the moves the simulation performs for %s', (id) => {
    const kit = rowsOf(id, InputDevice.Keyboard, MoveSection.Kit);
    KIT_INPUTS.forEach((input, i) => expect(swungMove(closeMatch(id), input)).toBe(kit[i].move));
    const [punch, kick] = rowsOf(id, InputDevice.Keyboard, MoveSection.Basics);
    expect(swungMove(closeMatch(id), { punch: true })).toBe(punch.move);
    expect(swungMove(closeMatch(id), { kick: true })).toBe(kick.move);
    const [special] = rowsOf(id, InputDevice.Keyboard, MoveSection.Special);
    expect(swungMove(closeMatch(id), { special: true })).toBe(special.move);
    const full = closeMatch(id);
    full.fighters[0].meter = METER_MAX;
    const [finisher] = rowsOf(id, InputDevice.Keyboard, MoveSection.Finisher);
    expect(swungMove(full, { special: true })).toBe(finisher.move);
    expect(finisher.move).toBe(MoveKind.Finisher);
  });

  it.each(ROSTER.map((f) => f.id))('names and explains the signature special and finisher of %s', (id) => {
    const def = ROSTER.find((f) => f.id === id);
    const signature = signatureSpecialOf(id);
    const [special] = rowsOf(id, InputDevice.Gamepad, MoveSection.Special);
    expect(special.name).toContain(signature.name);
    expect(special.detail).toContain(SPECIAL_TEXT[signature.move]);
    const [finisher] = rowsOf(id, InputDevice.Gamepad, MoveSection.Finisher);
    expect(finisher.name).toBe(def?.finisher);
    expect(finisher.detail).toBe(def ? FINISHER_TEXT[def.signature.style] : '');
  });

  it.each(SCHEMES)('prints the inputs of the %s scheme', (scheme) => {
    const device = resolveDevice(scheme, false, null);
    const labels = buttonLabels(device);
    for (const f of ROSTER) {
      const [punch, kick, defend, taunt] = rowsOf(f.id, device, MoveSection.Basics);
      expect([punch.input, kick.input, taunt.input]).toEqual([labels.punch, labels.kick, labels.taunt]);
      expect(defend.input).toContain(labels.defend);
      const kit = rowsOf(f.id, device, MoveSection.Kit).map((r) => r.input);
      expect(kit).toEqual([
        `${labels.move} toward + ${labels.punch}`, `${labels.move} away + ${labels.punch}`,
        `${labels.move} toward + ${labels.kick}`, `${labels.move} away + ${labels.kick}`,
      ]);
      expect(rowsOf(f.id, device, MoveSection.Special)[0].input).toBe(labels.special);
      expect(rowsOf(f.id, device, MoveSection.Finisher)[0].input).toContain(labels.special);
    }
  });

  it('prints keyboard and gamepad buttons differently', () => {
    const id = ROSTER[0].id;
    expect(rowsOf(id, InputDevice.Keyboard, MoveSection.Kit)[0].input).toBe('WASD toward + J');
    expect(rowsOf(id, InputDevice.Gamepad, MoveSection.Kit)[0].input).toBe('Stick toward + X');
    expect(rowsOf(id, InputDevice.Gamepad, MoveSection.Finisher)[0].input).toBe('Full meter + Y');
  });
});
