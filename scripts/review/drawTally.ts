/**
 * Counts WebGL draw calls and triangles for the review captures without reaching into the game's renderer.
 * It wraps the draw functions of WebGL2RenderingContext, so every pass (shadow maps, outlines, the main pass) is included.
 * WebGPURenderer sessions add the renderer's own per-frame counters with addFrame instead, since WebGPU has no such context.
 * The tally arithmetic is pure; `installDrawTally` is the only part that touches the browser's prototypes.
 */

/** WebGL's TRIANGLES primitive mode; strips and fans are counted the same way, lines and points as zero triangles. */
const GL_TRIANGLES = 0x0004;
const GL_TRIANGLE_STRIP = 0x0005;
const GL_TRIANGLE_FAN = 0x0006;
const VERTICES_PER_TRIANGLE = 3;
const STRIP_OVERLAP = 2;

export interface DrawTally {
  calls: number;
  triangles: number;
}

/** Per-frame counts averaged over a run, rounded to whole numbers. */
export interface FrameCounters {
  drawCalls: number;
  triangles: number;
  frames: number;
}

/** Triangles drawn by one call with `count` vertices or indices, repeated `instances` times. */
export function trianglesOf(mode: number, count: number, instances: number): number {
  if (mode === GL_TRIANGLES) return Math.floor(count / VERTICES_PER_TRIANGLE) * instances;
  if (mode === GL_TRIANGLE_STRIP || mode === GL_TRIANGLE_FAN) return Math.max(0, count - STRIP_OVERLAP) * instances;
  return 0;
}

/** Adds one draw call to `tally`. */
export function countDraw(tally: DrawTally, mode: number, count: number, instances: number): void {
  tally.calls += 1;
  tally.triangles += trianglesOf(mode, count, instances);
}

/** Adds one whole frame's counters, as a renderer reports them, to `tally`. */
export function addFrame(tally: DrawTally, frame: Readonly<{ drawCalls: number; triangles: number }>): void {
  tally.calls += frame.drawCalls;
  tally.triangles += frame.triangles;
}

/** The average per frame of what `tally` collected over `frames` frames. */
export function perFrame(tally: Readonly<DrawTally>, frames: number): FrameCounters {
  const over = Math.max(1, frames);
  return { drawCalls: Math.round(tally.calls / over), triangles: Math.round(tally.triangles / over), frames };
}

/** Wraps the four WebGL2 draw functions so every call adds to `tally`; call once, before the game draws. */
export function installDrawTally(tally: DrawTally): void {
  const gl = WebGL2RenderingContext.prototype;
  const drawArrays = gl.drawArrays;
  const drawElements = gl.drawElements;
  const drawArraysInstanced = gl.drawArraysInstanced;
  const drawElementsInstanced = gl.drawElementsInstanced;
  gl.drawArrays = function (mode, first, count) {
    countDraw(tally, mode, count, 1);
    drawArrays.call(this, mode, first, count);
  };
  gl.drawElements = function (mode, count, type, offset) {
    countDraw(tally, mode, count, 1);
    drawElements.call(this, mode, count, type, offset);
  };
  gl.drawArraysInstanced = function (mode, first, count, instances) {
    countDraw(tally, mode, count, instances);
    drawArraysInstanced.call(this, mode, first, count, instances);
  };
  gl.drawElementsInstanced = function (mode, count, type, offset, instances) {
    countDraw(tally, mode, count, instances);
    drawElementsInstanced.call(this, mode, count, type, offset, instances);
  };
}
