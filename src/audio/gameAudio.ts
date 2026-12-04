/**
 * Ballot Brawl's audio front end: plays named sound effects, maps fight events to sounds and plays the soundtrack
 * (a menu theme and one song per arena whose intensity follows the fight) through the AudioMixer.
 * Music and effects have their own volume from the Audio settings, and the master mute silences both.
 * The audio context is unlocked on the first user gesture, as browsers require; synthesis stays in the engine.
 */
import type { MusicIntensity } from '@utku/engine';
import type { Track } from './songs';
import type { FightEvent } from '../fight/fightTypes';
import { familyOf, MoveFamily, MoveKind } from '../fight/moves';
import type { AudioMixer } from './audioMixer';
import { Sfx, SFX } from './sfxTable';
import { DEFAULT_EFFECTS_VOLUME, DEFAULT_MUSIC_VOLUME, mixGains, SILENT_GAIN, type AudioLevels, type MixGains } from './volumeModel';

const SFX_VOLUME = 0.8;

/** Hit sounds by move family, so every directional move sounds like the punch or kick it grew from. */
const HIT_SOUND: Readonly<Record<MoveFamily, Sfx>> = {
  [MoveFamily.Punch]: Sfx.Punch,
  [MoveFamily.Kick]: Sfx.Kick,
  [MoveFamily.Finisher]: Sfx.FinisherHit,
  [MoveFamily.Item]: Sfx.Kick,
};

const MS_PER_SECOND = 1000;
/** Levels until the game applies the saved ones: both volumes at their defaults, not muted. */
const START_LEVELS: Readonly<AudioLevels> = { music: DEFAULT_MUSIC_VOLUME, effects: DEFAULT_EFFECTS_VOLUME, muted: false };

export class GameAudio {
  private gains: MixGains = mixGains(START_LEVELS);
  private track: Readonly<Track> | null = null;
  private trackStart = 0;

  constructor(private readonly mixer: AudioMixer) {
    this.mixer.setGains(this.gains);
  }

  /** Applies the music and effects volumes and the master mute. */
  setLevels(levels: Readonly<AudioLevels>): void {
    this.gains = mixGains(levels);
    this.mixer.setGains(this.gains);
  }

  /** Starts a track from its beginning unless it is already playing. */
  playTrack(track: Readonly<Track>): void {
    if (this.track === track) return;
    this.track = track;
    this.trackStart = performance.now();
    this.mixer.startSong(track.song, track.bpm, 0);
  }

  setIntensity(intensity: MusicIntensity): void {
    this.mixer.setIntensity(intensity);
  }

  /** Keeps the music on its beat; call once per frame. */
  update(): void {
    if (this.track) this.mixer.syncMusic((performance.now() - this.trackStart) / MS_PER_SECOND);
  }

  unlock(): void {
    void this.mixer.unlock();
  }

  /** Plays a sound effect on the effects bus; nothing is scheduled while effects are silent. */
  play(sfx: Sfx): void {
    if (this.gains.effects > SILENT_GAIN) this.mixer.playLayers(SFX[sfx], SFX_VOLUME);
  }

  playEvents(events: readonly FightEvent[]): void {
    for (const e of events) {
      if (e.kind === 'swing') this.play(e.move === MoveKind.Finisher ? Sfx.FinisherCharge : Sfx.Swing);
      else if (e.kind === 'hit') this.play(HIT_SOUND[familyOf(e.move)]);
      else if (e.kind === 'block') this.play(Sfx.Block);
      else if (e.kind === 'guardBreak') this.play(Sfx.GuardBreak);
      else if (e.kind === 'ko') this.play(Sfx.Knockout);
      else if (e.kind === 'matchOver') this.play(Sfx.Bell);
      else if (e.kind === 'throw') this.play(Sfx.Throw);
      else if (e.kind === 'taunt') this.play(Sfx.Taunt);
      else if (e.kind === 'tauntDone') this.play(Sfx.PowerUp);
    }
  }
}
