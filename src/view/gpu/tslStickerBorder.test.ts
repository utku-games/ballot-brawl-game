/**
 * Tests how the TSL sticker border attaches to a head card's standard node material: a colour node that reads the photo
 * map once per ring sample plus the centre, holds the paper colour, keeps the material colour as a tint, and applies once.
 * A material without the photo in its map is refused.
 * They need no GPU; the border itself is compared on GPU captures.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { InvalidStateError } from '../../core/errors';
import type { StickerBorder } from '../stickerBorder';
import { addGpuStickerBorder } from './tslStickerBorder';
import { nodesUnder, valuesHeld } from './nodeGraph';

const BORDER: StickerBorder = { color: 0xf7f2e6, width: 0.032, samples: 12 };

function photoCard(): MeshStandardNodeMaterial {
  return new MeshStandardNodeMaterial({ map: new THREE.Texture(), alphaTest: 0.5 });
}

describe('TSL sticker border', () => {
  it('reads the photo at the centre and on every ring sample, and holds the paper colour', () => {
    const material = photoCard();
    const paper = new THREE.Color(BORDER.color);
    addGpuStickerBorder(material, BORDER, paper);
    const color = material.colorNode as Node;
    expect(color).not.toBeNull();
    const reads = valuesHeld(color).filter((v) => v === material.map);
    expect(new Set(nodesUnder(color).filter((n) => (n as Node & { isTextureNode?: boolean }).isTextureNode)).size).toBe(BORDER.samples + 1);
    expect(reads.length).toBeGreaterThan(0);
    expect(valuesHeld(color)).toContain(paper);
  });

  it('applies once and leaves alpha testing to the material', () => {
    const material = photoCard();
    addGpuStickerBorder(material, BORDER, new THREE.Color(BORDER.color));
    const first = material.colorNode;
    addGpuStickerBorder(material, BORDER, new THREE.Color(BORDER.color));
    expect(material.colorNode).toBe(first);
    expect(material.alphaTest).toBe(0.5);
    expect(material.opacityNode).toBeNull();
  });

  it('refuses a material with no photo map', () => {
    expect(() => addGpuStickerBorder(new MeshStandardNodeMaterial(), BORDER, new THREE.Color())).toThrow(InvalidStateError);
  });
});
