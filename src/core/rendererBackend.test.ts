/**
 * Tests the backend choice: WebGPURenderer for every player, on WebGPU where the browser has it and on its WebGL2
 * backend elsewhere, and the classic WebGLRenderer only for `?renderer=webgl` or a build without WebGPU support.
 * The `?renderer=` parameter forces a backend, but never one that cannot run, so a capture cannot end on a blank canvas.
 * The shipped build supports WebGPURenderer, so WebGPU is the default wherever the browser offers it.
 */
import { describe, expect, it } from 'vitest';
import { chooseBackend, WEBGPU_BUILT } from './rendererBackend';

describe('chooseBackend', () => {
  it('uses WebGPU when the browser has it and the build supports it', () => {
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'webgpu-available' });
  });

  it('keeps WebGPURenderer on its WebGL2 backend when the browser has no WebGPU', () => {
    expect(chooseBackend({ param: null, hasWebGpu: false, webGpuBuilt: true })).toEqual({ backend: 'webgl2-node', reason: 'webgpu-unavailable' });
  });

  it('uses the classic renderer while the build does not support WebGPURenderer', () => {
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-not-built' });
    expect(chooseBackend({ param: 'fallback', hasWebGpu: true, webGpuBuilt: false }).backend).toBe('webgl2');
  });

  it('lets ?renderer=webgl ask for the classic renderer even where WebGPU runs', () => {
    expect(chooseBackend({ param: 'webgl', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgl2', reason: 'forced-by-param' });
    expect(chooseBackend({ param: ' WebGL2 ', hasWebGpu: true, webGpuBuilt: true }).backend).toBe('webgl2');
  });

  it('lets ?renderer=fallback force the WebGL2 backend of WebGPURenderer', () => {
    expect(chooseBackend({ param: 'fallback', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgl2-node', reason: 'forced-by-param' });
  });

  it('honours ?renderer=webgpu only when WebGPU can run', () => {
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'forced-by-param' });
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: false, webGpuBuilt: true })).toEqual({ backend: 'webgl2-node', reason: 'webgpu-unavailable' });
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: true, webGpuBuilt: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-not-built' });
  });

  it('ignores an unknown parameter value', () => {
    expect(chooseBackend({ param: 'vulkan', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'webgpu-available' });
  });

  it('returns a frozen choice', () => {
    expect(Object.isFrozen(chooseBackend({ param: null, hasWebGpu: false, webGpuBuilt: false }))).toBe(true);
  });

  it('ships with WebGPURenderer on, so it is the default where the browser has WebGPU', () => {
    expect(WEBGPU_BUILT).toBe(true);
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: WEBGPU_BUILT }).backend).toBe('webgpu');
  });
});
