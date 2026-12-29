/**
 * Tests the backend choice: WebGPU only where the browser has it and the build supports it, WebGL2 in every other case.
 * The `?renderer=` parameter forces a backend, but never one that cannot run, so a capture cannot end on a blank canvas.
 * The shipped build supports WebGPU, so WebGPU is the default wherever the browser offers it.
 */
import { describe, expect, it } from 'vitest';
import { chooseBackend, WEBGPU_BUILT } from './rendererBackend';

describe('chooseBackend', () => {
  it('uses WebGPU when the browser has it and the build supports it', () => {
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'webgpu-available' });
  });

  it('falls back to WebGL2 when the browser has no WebGPU', () => {
    expect(chooseBackend({ param: null, hasWebGpu: false, webGpuBuilt: true })).toEqual({ backend: 'webgl2', reason: 'webgpu-unavailable' });
  });

  it('stays on WebGL2 while the build does not support WebGPU', () => {
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-not-built' });
  });

  it('lets ?renderer=webgl force WebGL2 even where WebGPU runs', () => {
    expect(chooseBackend({ param: 'webgl', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgl2', reason: 'forced-by-param' });
    expect(chooseBackend({ param: ' WebGL2 ', hasWebGpu: true, webGpuBuilt: true }).backend).toBe('webgl2');
  });

  it('honours ?renderer=webgpu only when WebGPU can run', () => {
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'forced-by-param' });
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: false, webGpuBuilt: true })).toEqual({ backend: 'webgl2', reason: 'webgpu-unavailable' });
    expect(chooseBackend({ param: 'webgpu', hasWebGpu: true, webGpuBuilt: false })).toEqual({ backend: 'webgl2', reason: 'webgpu-not-built' });
  });

  it('ignores an unknown parameter value', () => {
    expect(chooseBackend({ param: 'vulkan', hasWebGpu: true, webGpuBuilt: true })).toEqual({ backend: 'webgpu', reason: 'webgpu-available' });
  });

  it('returns a frozen choice', () => {
    expect(Object.isFrozen(chooseBackend({ param: null, hasWebGpu: false, webGpuBuilt: false }))).toBe(true);
  });

  it('ships with WebGPU on, so it is the default where the browser has it', () => {
    expect(WEBGPU_BUILT).toBe(true);
    expect(chooseBackend({ param: null, hasWebGpu: true, webGpuBuilt: WEBGPU_BUILT }).backend).toBe('webgpu');
  });
});
