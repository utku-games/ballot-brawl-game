// @vitest-environment jsdom
/**
 * Tests for The Trading Floor's set and screens, built under jsdom with a recording fake 2D canvas: the boards draw
 * their title, symbols and candles, the ticker repeats along the wall, every set piece stands outside the fighting floor
 * and every paper slip lies flat on the floor.
 * The animation scrolls the ticker, other arenas animate nothing, and disposal frees the screens.
 * Bounds are measured on the built scene graph, so a moved piece that lands on the floor fails here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { ArenaKind } from './arenaKinds';
import { buildArena, disposeArena } from './arenaModels';
import { installFakeCanvas, type CanvasRecord } from './fakeCanvas';
import { candleSeries, tickerEntries, TICKER_SYMBOLS } from './marketData';
import { aspectOf, boardTexture, listTexture, monitorTexture, tickerTexture } from './marketTextures';
import { LYING_SLIPS_NAME } from './tradingFloorSet';

/** Pieces may touch the floor's edge line; this much overlap is allowed. */
/** Paper slips rest flat on the floor, no higher than this in metres. */
const SLIP_REST_HEIGHT = 0.03;
const EDGE_TOLERANCE = 0.05;

let canvas: { record: CanvasRecord; restore: () => void };
beforeEach(() => { canvas = installFakeCanvas(); });
afterEach(() => { canvas.restore(); });

/** Meshes whose material shows a canvas screen. */
/** The Rooftop's facade cards glow through an emissive map too, but they are painted once and never change. */
const STATIC_GLOW = 'facade_card';

function screens(group: THREE.Group): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.name !== STATIC_GLOW && (o.material as THREE.MeshStandardMaterial).emissiveMap) out.push(o);
  });
  return out;
}

describe('market textures', () => {
  it('draws the board title, index and one body per candle', () => {
    const candles = candleSeries(1, 12);
    const t = boardTexture({ title: 'BALLOT EXCHANGE', symbol: 'BRWL', value: '1', changePercent: -2 }, candles);
    expect(canvas.record.texts).toEqual(expect.arrayContaining(['BALLOT EXCHANGE', 'BRWL 1', '-2.0%']));
    expect(canvas.record.fills).toBeGreaterThanOrEqual(candles.length);
    expect(aspectOf(t)).toBeGreaterThan(1);
  });

  it('makes a repeating ticker with every symbol and a list with its heading', () => {
    const ticker = tickerTexture(tickerEntries(2));
    expect(ticker.wrapS).toBe(THREE.RepeatWrapping);
    for (const symbol of TICKER_SYMBOLS) expect(canvas.record.texts).toContain(symbol);
    listTexture('MOVERS', tickerEntries(3));
    expect(canvas.record.texts).toContain('MOVERS');
    expect(monitorTexture(candleSeries(4, 8))).toBeInstanceOf(THREE.CanvasTexture);
  });
});

describe('The Trading Floor set', () => {
  it('keeps every piece off the fighting floor and every paper slip lying on the floor', () => {
    const scene = buildArena(ArenaKind.TradingFloor);
    scene.animate(0, null);
    scene.group.updateMatrixWorld(true);
    const floorBox = new THREE.Box3(new THREE.Vector3(-ARENA_HALF_WIDTH, 0.03, -ARENA_HALF_DEPTH), new THREE.Vector3(ARENA_HALF_WIDTH, 50, ARENA_HALF_DEPTH));
    floorBox.expandByScalar(-EDGE_TOLERANCE);
    const intruders: string[] = [];
    scene.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (new THREE.Box3().setFromObject(o).intersectsBox(floorBox)) intruders.push(`${o.geometry.type} at ${o.position.toArray().map((v) => v.toFixed(2)).join(',')}`);
    });
    expect(intruders).toEqual([]);
    const slips = scene.group.getObjectByName(LYING_SLIPS_NAME) as THREE.Mesh;
    expect(slips).toBeInstanceOf(THREE.Mesh);
    slips.geometry.computeBoundingBox();
    expect((slips.geometry.boundingBox as THREE.Box3).max.y).toBeLessThan(SLIP_REST_HEIGHT);
    disposeArena(scene.group);
  });

  it('scrolls the ticker over time', () => {
    const scene = buildArena(ArenaKind.TradingFloor);
    const ticker = screens(scene.group).map((m) => (m.material as THREE.MeshStandardMaterial).emissiveMap).find((t) => t?.wrapS === THREE.RepeatWrapping);
    scene.animate(1, null);
    const offset = ticker?.offset.x;
    scene.animate(2, null);
    expect(ticker?.offset.x).not.toBe(offset);
    disposeArena(scene.group);
  });

  it('frees its screen textures when disposed', () => {
    const scene = buildArena(ArenaKind.TradingFloor);
    const maps = screens(scene.group).map((m) => (m.material as THREE.MeshStandardMaterial).emissiveMap as THREE.Texture);
    const spies = maps.map((t) => vi.spyOn(t, 'dispose'));
    expect(maps.length).toBeGreaterThan(3);
    disposeArena(scene.group);
    for (const spy of spies) expect(spy).toHaveBeenCalled();
  });

  it('leaves the other arenas still', () => {
    for (const kind of [ArenaKind.Parliament, ArenaKind.Museum, ArenaKind.Studio, ArenaKind.Rooftop]) {
      const scene = buildArena(kind);
      const before = JSON.stringify(scene.group.toJSON().object);
      scene.animate(5, null);
      expect(JSON.stringify(scene.group.toJSON().object)).toBe(before);
      expect(screens(scene.group)).toEqual([]);
      disposeArena(scene.group);
    }
  });
});
