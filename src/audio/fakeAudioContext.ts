/**
 * A fake Web Audio context for audio tests: it creates recording nodes whose connections and gain values can be inspected.
 * It implements only what the mixer and the engine's playLayer and MusicSequencer call, with no sound and no timing.
 * Only test files import this module.
 */

const FAKE_SAMPLE_RATE = 48000;
const RUNNING = 'running';

/** An AudioParam stand-in that keeps the last value it was set or ramped to. */
export class FakeParam {
  value = 0;

  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }

  linearRampToValueAtTime(v: number): this {
    this.value = v;
    return this;
  }

  exponentialRampToValueAtTime(v: number): this {
    this.value = v;
    return this;
  }

  setTargetAtTime(v: number): this {
    this.value = v;
    return this;
  }

  cancelScheduledValues(): this {
    return this;
  }
}

/** A node stand-in: every parameter a gain, oscillator, filter, compressor or buffer source has, plus its outputs. */
export class FakeNode {
  readonly outputs: FakeNode[] = [];
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly detune = new FakeParam();
  readonly Q = new FakeParam();
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
  type = '';
  buffer: unknown = null;
  loop = false;

  constructor(readonly kind: string) {}

  connect(target: FakeNode): FakeNode {
    this.outputs.push(target);
    return target;
  }

  disconnect(): void {
    this.outputs.length = 0;
  }

  start(): void {}

  stop(): void {}

  /** True when this node's signal reaches target through its connections. */
  reaches(target: FakeNode): boolean {
    return this === target || this.outputs.some((n) => n.reaches(target));
  }
}

/** The fake context: records every node it creates, in order. */
export class FakeAudioContext {
  readonly nodes: FakeNode[] = [];
  readonly destination = new FakeNode('destination');
  readonly sampleRate = FAKE_SAMPLE_RATE;
  readonly outputLatency = 0;
  readonly baseLatency = 0;
  currentTime = 0;
  state: string = RUNNING;
  resumed = 0;

  private add(kind: string): FakeNode {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }

  createGain(): FakeNode {
    return this.add('gain');
  }

  createOscillator(): FakeNode {
    return this.add('oscillator');
  }

  createBiquadFilter(): FakeNode {
    return this.add('filter');
  }

  createDynamicsCompressor(): FakeNode {
    return this.add('compressor');
  }

  createBufferSource(): FakeNode {
    return this.add('bufferSource');
  }

  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    return { getChannelData: () => new Float32Array(length) };
  }

  async resume(): Promise<void> {
    this.resumed += 1;
    this.state = RUNNING;
  }

  /** Sound sources (oscillators and noise) created so far. */
  sources(): FakeNode[] {
    return this.nodes.filter((n) => n.kind === 'oscillator' || n.kind === 'bufferSource');
  }
}

/** The fake as the AudioContext type the mixer expects. */
export function asAudioContext(fake: FakeAudioContext): AudioContext {
  return fake as unknown as AudioContext;
}
