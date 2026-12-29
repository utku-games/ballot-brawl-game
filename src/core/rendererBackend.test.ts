/**
 * Tests the backend choice: the classic WebGLRenderer by default and wherever WebGPU is missing, WebGPURenderer on
 * request (`?renderer=webgpu`, or `?renderer=fallback` for its WebGL2 backend), and by default only once WEBGPU_DEFAULT is on.
 * The `?renderer=` parameter forces a backend, but never one that cannot run, so a capture cannot end on a blank canvas.
 * The shipped build has the WebGPU ports built but not the default, after the 2026-12-30 frame-rate captures.
 */
import { describe, expect, it } from 'vitest';
import { chooseBackend, WEBGPU_BUILT, WEBGPU_DEFAULT, type BackendInputs } from './rendererBackend';

const SHIPPED: BackendInputs = { param: null, hasWebGpu: true, webGpuBuilt: true, webGpuDefault: false };
const DEFAULT_ON: BackendInputs = { ...SHIPPED, webGpuDefault: true };

describe('chooseBackend', () => {
  it('uses the classic renderer by default while WebGPU is not the default', () => {
    expect(chooseBackend(SHIPPED)).toEqual({ backend: 'webgl2', reason: 'classic-default' });
    expect(chooseBackend({ ...SHIPPED, hasWebGpu: false }).backend).toBe('webgl2');
  });

  it('uses WebGPU by default once it is the default and the browser has it', () => {
    expect(chooseBackend(DEFAULT_ON)).toEqual({ backend: 'webgpu', reason: 'webgpu-available' });
    expect(chooseBackend({ ...DEFAULT_ON, hasWebGpu: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-unavailable' });
  });

  it('honours ?renderer=webgpu where WebGPU runs', () => {
    expect(chooseBackend({ ...SHIPPED, param: 'webgpu' })).toEqual({ backend: 'webgpu', reason: 'forced-by-param' });
  });

  it('sends ?renderer=webgpu without navigator.gpu to the classic renderer, not the WebGL2 backend', () => {
    expect(chooseBackend({ ...SHIPPED, param: 'webgpu', hasWebGpu: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-unavailable' });
  });

  it('lets ?renderer=fallback force the WebGL2 backend of WebGPURenderer', () => {
    expect(chooseBackend({ ...SHIPPED, param: 'fallback' })).toEqual({ backend: 'webgl2-node', reason: 'forced-by-param' });
    expect(chooseBackend({ ...SHIPPED, param: 'fallback', hasWebGpu: false })).toEqual({ backend: 'webgl2-node', reason: 'forced-by-param' });
  });

  it('lets ?renderer=webgl force the classic renderer even when WebGPU is the default', () => {
    expect(chooseBackend({ ...DEFAULT_ON, param: 'webgl' })).toEqual({ backend: 'webgl2', reason: 'forced-by-param' });
    expect(chooseBackend({ ...DEFAULT_ON, param: ' WebGL2 ' }).backend).toBe('webgl2');
  });

  it('never uses WebGPURenderer in a build without it', () => {
    for (const param of [null, 'webgpu', 'fallback']) {
      expect(chooseBackend({ ...DEFAULT_ON, param, webGpuBuilt: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-not-built' });
    }
  });

  it('ignores an unknown parameter value and returns a frozen choice', () => {
    expect(chooseBackend({ ...SHIPPED, param: 'vulkan' }).backend).toBe('webgl2');
    expect(Object.isFrozen(chooseBackend(SHIPPED))).toBe(true);
  });

  it('ships with the WebGPU ports built but the classic renderer as the default', () => {
    expect([WEBGPU_BUILT, WEBGPU_DEFAULT]).toEqual([true, false]);
  });
});
