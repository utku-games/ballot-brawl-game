/**
 * Tests the hard-edge finder behind the prop finish's drawn edges: box corners are convex, an inside corner is concave.
 * It checks that flat diagonals and gentle bends draw no line, and that tagging rewrites a geometry in place once.
 * Works on in-memory geometry only; no shaders are compiled.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BARY_ATTRIBUTE, CREASED_FLAG, CREASE_ANGLE_DEG, CREASE_ATTRIBUTE, Crease, barycentricCorners, creaseCodes, tagCreases } from './propEdges';

function flatPositions(geometry: THREE.BufferGeometry): Float32Array {
  return (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute('position').array as Float32Array;
}

function codesOf(codes: Float32Array): Set<number> {
  return new Set(Array.from(codes));
}

describe('creaseCodes', () => {
  it('marks every box edge convex and leaves face diagonals plain', () => {
    const codes = creaseCodes(flatPositions(new THREE.BoxGeometry(1, 1, 1)), CREASE_ANGLE_DEG);
    expect(codesOf(codes)).toEqual(new Set([Crease.None, Crease.Convex]));
    const convexEdges = Array.from(codes).filter((c) => c === Crease.Convex).length / 3;
    expect(convexEdges).toBe(24);
  });

  it('marks an inside corner concave', () => {
    const floor = [0, 0, 0, 1, 0, 0, 1, 0, -1];
    const wall = [0, 0, 0, 1, 1, 0, 1, 0, 0];
    const codes = creaseCodes([...floor, ...wall], CREASE_ANGLE_DEG);
    expect(codesOf(codes)).toContain(Crease.Concave);
    expect(codesOf(codes)).not.toContain(Crease.Convex);
  });

  it('draws nothing on a smooth sphere', () => {
    const codes = creaseCodes(flatPositions(new THREE.SphereGeometry(1, 32, 16)), CREASE_ANGLE_DEG);
    expect(codesOf(codes)).toEqual(new Set([Crease.None]));
  });
});

describe('tagCreases', () => {
  it('unindexes in place, adds the attributes and runs once', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    tagCreases(geometry);
    expect(geometry.index).toBeNull();
    expect(geometry.getAttribute(CREASE_ATTRIBUTE).count).toBe(36);
    expect(geometry.getAttribute(BARY_ATTRIBUTE).count).toBe(36);
    expect(geometry.userData[CREASED_FLAG]).toBe(true);
    const before = geometry.getAttribute(CREASE_ATTRIBUTE);
    tagCreases(geometry);
    expect(geometry.getAttribute(CREASE_ATTRIBUTE)).toBe(before);
  });

  it('gives each triangle the three barycentric corners', () => {
    expect(Array.from(barycentricCorners(1))).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });
});
