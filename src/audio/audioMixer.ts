/**
 * Ballot Brawl's Web Audio mixing graph: a music bus and an effects bus, each with its own gain, into a compressor and master gain.
 * It composes the engine's exported MusicSequencer, playLayer and AUDIO_DEFAULTS, because the engine's SynthAudio only
 * exposes one master volume and so cannot set music and effects apart.
 * The audio context comes from a factory, so tests pass a fake context and a browser without Web Audio gets a silent mixer.
 */
import { AUDIO_DEFAULTS, MusicSequencer, playLayer, type MusicIntensity, type SfxLayer, type Song } from '@utku/engine';
import { SILENT_GAIN, type MixGains } from './volumeModel';

/** Gain of the master node; the sliders work on the two buses below it. */
const MASTER_GAIN = 1;
/** Context state in which sounds can be scheduled. */
const RUNNING_STATE = 'running';
/** Effects play at once, not after a delay. */
const NO_DELAY = 0;
const MAX_LAYER_VOLUME = 1;

/** The gain nodes of the graph: master, and the music and effects buses that feed it. */
export interface MixerBuses {
  master: GainNode;
  music: GainNode;
  effects: GainNode;
}

interface MixerGraph {
  ctx: AudioContext;
  buses: MixerBuses;
  sequencer: MusicSequencer;
}

/** Makes the audio context, or returns null where Web Audio is missing. */
export type AudioContextFactory = () => AudioContext | null;

type AudioContextClass = new () => AudioContext;

/** The browser's audio context (with the old WebKit name as a fallback), or null when it is missing or refuses to start. */
export function browserAudioContext(): AudioContext | null {
  const scope = globalThis as { AudioContext?: AudioContextClass; webkitAudioContext?: AudioContextClass };
  const Context = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Context) return null;
  try {
    return new Context();
  } catch {
    return null;
  }
}

function compressor(ctx: AudioContext): DynamicsCompressorNode {
  const node = ctx.createDynamicsCompressor();
  node.threshold.value = AUDIO_DEFAULTS.COMPRESSOR_THRESHOLD_DB;
  node.knee.value = AUDIO_DEFAULTS.COMPRESSOR_KNEE_DB;
  node.ratio.value = AUDIO_DEFAULTS.COMPRESSOR_RATIO;
  node.attack.value = AUDIO_DEFAULTS.COMPRESSOR_ATTACK_S;
  node.release.value = AUDIO_DEFAULTS.COMPRESSOR_RELEASE_S;
  return node;
}

function gainNode(ctx: AudioContext, gain: number, target: AudioNode): GainNode {
  const node = ctx.createGain();
  node.gain.value = gain;
  node.connect(target);
  return node;
}

function buildGraph(ctx: AudioContext): MixerGraph {
  const limiter = compressor(ctx);
  const master = gainNode(ctx, MASTER_GAIN, ctx.destination);
  limiter.connect(master);
  const music = gainNode(ctx, AUDIO_DEFAULTS.MUSIC_BUS_GAIN, limiter);
  const effects = gainNode(ctx, AUDIO_DEFAULTS.SFX_BUS_GAIN, limiter);
  return { ctx, buses: { master, music, effects }, sequencer: new MusicSequencer(ctx, music) };
}

export class AudioMixer {
  private readonly graph: MixerGraph | null;

  constructor(createContext: AudioContextFactory) {
    const ctx = createContext();
    this.graph = ctx ? buildGraph(ctx) : null;
  }

  /** The graph's gain nodes, or null without Web Audio (for diagnostics and tests). */
  get buses(): Readonly<MixerBuses> | null {
    return this.graph?.buses ?? null;
  }

  /** Resumes the context; call from a user gesture, as browsers require. A refused resume leaves the game silent. */
  async unlock(): Promise<void> {
    const ctx = this.graph?.ctx;
    if (!ctx || ctx.state === RUNNING_STATE) return;
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  /** Sets the music and effects bus gains (0..1 of each bus's base level), smoothly. */
  setGains(gains: Readonly<MixGains>): void {
    const graph = this.graph;
    if (!graph) return;
    const now = graph.ctx.currentTime;
    const smooth = AUDIO_DEFAULTS.PARAM_SMOOTH_SECONDS;
    graph.buses.music.gain.setTargetAtTime(AUDIO_DEFAULTS.MUSIC_BUS_GAIN * Math.max(SILENT_GAIN, gains.music), now, smooth);
    graph.buses.effects.gain.setTargetAtTime(AUDIO_DEFAULTS.SFX_BUS_GAIN * Math.max(SILENT_GAIN, gains.effects), now, smooth);
  }

  /** Plays a one-shot effect made of synth layers at volume (0..1) on the effects bus. */
  playLayers(layers: readonly SfxLayer[], volume: number): void {
    const graph = this.graph;
    if (!graph || graph.ctx.state !== RUNNING_STATE) return;
    const scale = Math.min(MAX_LAYER_VOLUME, Math.max(SILENT_GAIN, volume));
    for (const layer of layers) playLayer(graph.ctx, graph.buses.effects, { ...layer, gain: layer.gain * scale }, NO_DELAY);
  }

  /** Starts a song on the music bus at bpm, with musicTime (seconds since beat 0) as the current position. */
  startSong(song: Song, bpm: number, musicTime: number): void {
    this.graph?.sequencer.start(song, bpm, musicTime);
  }

  /** Sets the soundtrack intensity; the change lands on the next bar. */
  setIntensity(intensity: MusicIntensity): void {
    this.graph?.sequencer.setIntensity(intensity);
  }

  /** Keeps the music locked to the game's clock; call once per frame while music plays. */
  syncMusic(musicTime: number): void {
    this.graph?.sequencer.sync(musicTime);
  }
}
