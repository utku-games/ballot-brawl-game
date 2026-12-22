/**
 * Tests the sculpted-kit plan: each costume picks its torso cut, sporty limbs and feet.
 * Roles take the right colours, and pieces stretch with the build from the average build the kit is modelled at.
 * Pure data, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { Build } from '../roster/lookTypes';
import { AVERAGE, bodyDims } from './buildShapes';
import { FootStyle, KitNode, kitPieces, KitRole, kitStretch, rolePaints, SHOE_COLOR, TorsoStyle } from './kitPlan';
import { ColorSlot, WHITE } from './partSpec';

describe('kitPieces', () => {
  it('maps a costume to its torso, limbs and feet', () => {
    expect(kitPieces({ style: TorsoStyle.Suit, feet: FootStyle.Shoe, sport: false, shirt: WHITE }))
      .toEqual({ torso: KitNode.TorsoSuit, arm: KitNode.Arm, leg: KitNode.Leg, foot: KitNode.Shoe });
    expect(kitPieces({ style: TorsoStyle.Sport, feet: FootStyle.Trainer, sport: true, shirt: WHITE }))
      .toEqual({ torso: KitNode.TorsoSport, arm: KitNode.ArmSport, leg: KitNode.LegSport, foot: KitNode.Trainer });
  });
});

describe('rolePaints', () => {
  it('paints cloth, trim, shirt and fixed leather', () => {
    const paints = rolePaints({ cloth: ColorSlot.Main, trim: ColorSlot.MainDark, shirt: WHITE, shade: 0x553322 });
    expect(paints[KitRole.Cloth]).toBe(ColorSlot.Main);
    expect(paints[KitRole.Trim]).toBe(ColorSlot.MainDark);
    expect(paints[KitRole.Shirt]).toBe(WHITE);
    expect(paints[KitRole.Shade]).toBe(0x553322);
    expect(paints[KitRole.Shoe]).toBe(SHOE_COLOR);
  });

  it('paints a bare piece skin all over, cuffs included', () => {
    expect(rolePaints({ cloth: ColorSlot.Skin, trim: ColorSlot.MainDark, shirt: WHITE, shade: 0 })[KitRole.Trim]).toBe(ColorSlot.Skin);
  });
});

describe('kitStretch', () => {
  it('leaves the average build as modelled', () => {
    for (const node of Object.values(KitNode)) expect(kitStretch(node, AVERAGE)).toEqual([1, 1, 1]);
  });

  it('stretches torsos, arms and legs with the build and never the shoes', () => {
    const round = bodyDims(Build.Round);
    expect(kitStretch(KitNode.TorsoSuit, round)[0]).toBeGreaterThan(1);
    expect(kitStretch(KitNode.Leg, bodyDims(Build.Tall))[1]).toBeGreaterThan(1);
    expect(kitStretch(KitNode.Arm, bodyDims(Build.Short))[1]).toBeLessThan(1);
    expect(kitStretch(KitNode.Boot, round)).toEqual([1, 1, 1]);
  });
});
