/**
 * Tests for the spectator face fill: the shader patch adds the fill after the emissive chunk and declares its uniform.
 * A shader without the chunk is left as it is, and a patched material keeps an earlier onBeforeCompile hook and gets its own cache key.
 * The material test uses a real three.js toon material with a fake shader object, without a renderer.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addFaceFill, FACE_FILL, withFaceFill } from './crowdFaceFill';

const SHADER = 'void main() {\n\t#include <emissivemap_fragment>\n}';

describe('withFaceFill', () => {
  it('adds the fill after the emissive chunk and declares the uniform', () => {
    const out = withFaceFill(SHADER);
    expect(out.startsWith('uniform float faceFill;')).toBe(true);
    expect(out.indexOf('totalEmissiveRadiance += diffuseColor.rgb * faceFill;')).toBeGreaterThan(out.indexOf('#include <emissivemap_fragment>'));
  });

  it('leaves a shader without the chunk alone', () => {
    expect(withFaceFill('void main() {}')).toBe('void main() {}');
  });
});

describe('addFaceFill', () => {
  it('keeps an earlier hook, sets the uniform and changes the cache key', () => {
    const material = new THREE.MeshToonMaterial();
    let earlier = false;
    material.onBeforeCompile = () => { earlier = true; };
    const plainKey = material.customProgramCacheKey();
    addFaceFill(material);
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, fragmentShader: SHADER, vertexShader: '' } as unknown as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(earlier).toBe(true);
    expect(shader.uniforms.faceFill!.value).toBe(FACE_FILL);
    expect(shader.fragmentShader).toContain('faceFill');
    expect(material.customProgramCacheKey()).not.toBe(plainKey);
  });
});
