// @vitest-environment jsdom
/**
 * Tests for The Trading Floor's set and screens, built under jsdom with a recording fake 2D canvas: the boards draw
 * their title, symbols and candles, the ticker repeats along the wall, and every set piece except the falling paper
 * stands outside the fighting floor.
 * The animation scrolls the ticker and moves the paper, other arenas animate nothing, and disposal frees the screens.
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

/** Pieces may touch the floor's edge line; this much overlap is allowed. */
const EDGE_TOLERANCE = 0.05;

let canvas: { record: CanvasRecord; restore: () => void };
beforeEach(() => { canvas = installFakeCanvas(); });
afterEach(() => { canvas.restore(); });

/** Meshes whose material shows a canvas screen. */
function screens(group: THREE.Group): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial).emissiveMap) out.push(o);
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
  it('keeps every piece but the falling paper off the fighting floor', () => {
    const scene = buildArena(ArenaKind.TradingFloor);
    scene.animate(0);
    scene.group.updateMatrixWorld(true);
    const floorBox = new THREE.Box3(new THREE.Vector3(-ARENA_HALF_WIDTH, 0.03, -ARENA_HALF_DEPTH), new THREE.Vector3(ARENA_HALF_WIDTH, 50, ARENA_HALF_DEPTH));
    floorBox.expandByScalar(-EDGE_TOLERANCE);
    const falling = new Set<THREE.Object3D>();
    scene.group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry && o.position.y > 0.03) falling.add(o); });
    const intruders: string[] = [];
    scene.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || falling.has(o)) return;
      if (new THREE.Box3().setFromObject(o).intersectsBox(floorBox)) intruders.push(`${o.geometry.type} at ${o.position.toArray().map((v) => v.toFixed(2)).join(',')}`);
    });
    expect(intruders).toEqual([]);
    expect(falling.size).toBeGreaterThan(0);
    disposeArena(scene.group);
  });

  it('scrolls the ticker and moves the paper over time', () => {
    const scene = buildArena(ArenaKind.TradingFloor);
    const ticker = screens(scene.group).map((m) => (m.material as THREE.MeshStandardMaterial).emissiveMap).find((t) => t?.wrapS === THREE.RepeatWrapping);
    scene.animate(1);
    const offset = ticker?.offset.x;
    const before = new Map<THREE.Object3D, number>();
    scene.group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) before.set(o, o.position.y); });
    scene.animate(2);
    expect(ticker?.offset.x).not.toBe(offset);
    expect([...before].some(([o, y]) => o.position.y !== y)).toBe(true);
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
      scene.animate(5);
      expect(JSON.stringify(scene.group.toJSON().object)).toBe(before);
      expect(screens(scene.group)).toEqual([]);
      disposeArena(scene.group);
    }
  });
});
