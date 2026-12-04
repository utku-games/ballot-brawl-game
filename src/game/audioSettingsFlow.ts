/**
 * The Audio settings flow: applies the saved volumes, mute and Subtitles to GameAudio, and opens the Audio screen.
 * Every change on the screen (or the title's quick Sound toggle) is saved at once and heard at once.
 * The screen opens as a page from the title, or as a dialog over a paused fight; Back returns to where it came from.
 */
import type { GameAudio } from '../audio/gameAudio';
import { parseVolume, VOLUME_RANGE } from '../audio/volumeModel';
import type { Screen } from '../ui/screenKit';
import { audioScreen } from '../ui/screens/audioScreen';
import type { ArenaKind } from '../view/arenaKinds';
import { audioLevels, DEFAULT_AUDIO, type AudioSettings } from './audioSetting';
import { storeSave, type SaveData } from './saveData';

/** How the flow shows its screen: as a page (keeping the backdrop when arena is null) or as a dialog over a fight. */
export interface AudioSettingsHost {
  show: (make: (parent: HTMLElement) => Screen, arena: ArenaKind | null) => void;
  showOverlay: (make: (parent: HTMLElement) => Screen) => void;
}

/** Arena behind the Audio page: null keeps the backdrop of the screen it was opened from. */
const KEEP_BACKDROP = null;

export class AudioSettingsFlow {
  constructor(private readonly save: SaveData, private readonly audio: GameAudio, private readonly host: AudioSettingsHost) {
    this.apply();
  }

  /** True when fights show subtitle captions; read live, so a change in the pause menu counts at once. */
  get subtitles(): boolean {
    return this.settings().subtitles;
  }

  /** Flips the master mute (the title's Sound toggle), saves it and returns whether sound is now muted. */
  toggleMute(): boolean {
    this.save.muted = !this.save.muted;
    this.commit();
    return this.save.muted;
  }

  /** Opens the Audio screen: a dialog over a paused fight when overlay is true, else a page; onBack leaves it. */
  open(overlay: boolean, onBack: () => void): void {
    const s = this.settings();
    const make = (parent: HTMLElement): Screen => audioScreen(parent, {
      muted: this.save.muted, music: s.music, effects: s.effects, range: VOLUME_RANGE, subtitles: s.subtitles,
    }, {
      onToggleMute: () => this.toggleMute(),
      onMusic: (v) => this.change({ music: parseVolume(v, this.settings().music) }).music,
      onEffects: (v) => this.change({ effects: parseVolume(v, this.settings().effects) }).effects,
      onToggleSubtitles: () => this.change({ subtitles: !this.settings().subtitles }).subtitles,
      onBack,
    }, overlay);
    if (overlay) this.host.showOverlay(make);
    else this.host.show(make, KEEP_BACKDROP);
  }

  private settings(): AudioSettings {
    return this.save.audio ?? DEFAULT_AUDIO;
  }

  private change(update: Partial<AudioSettings>): AudioSettings {
    this.save.audio = { ...this.settings(), ...update };
    this.commit();
    return this.save.audio;
  }

  private commit(): void {
    storeSave(this.save);
    this.apply();
  }

  private apply(): void {
    this.audio.setLevels(audioLevels(this.settings(), this.save.muted));
  }
}
