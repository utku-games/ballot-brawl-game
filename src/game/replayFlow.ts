/**
 * The replay viewer flow: decodes a ?replay= link, plays the recorded fight through a match session and drives its bar.
 * Play/pause pauses the session, speed scales its time and restart starts a fresh session from the same recording;
 * the end screen notes when the replayed fight ended differently from the recorded one (another game version).
 * A link that cannot be decoded opens an error screen with the player-facing reason instead of the title.
 */
import type { Screen } from '../ui/screenKit';
import { replayBar, replayEndScreen, replayErrorScreen, type ReplayBar } from '../ui/screens/replayScreens';
import { ArenaKind } from '../view/arenaKinds';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome, MatchSession } from './matchSession';
import { decodeReplay } from './replay/replayCodec';
import {
  nextSpeed, playLabel, restarted, speedLabel, speedOf, START_CONTROLS, togglePlaying, type ReplayControlState,
} from './replay/replayControls';
import { ReplayInputs } from './replay/replayInputs';
import { DIVERGED_TEXT, replayErrorText } from './replay/replayText';
import type { ReplayLog } from './replay/replayTypes';
import { hashState } from './replay/stateHash';

/** Intro banner of a replayed fight. */
const REPLAY_BANNER = 'REPLAY';
/** Backdrop arena behind the error screen. */
const ERROR_ARENA = ArenaKind.Parliament;

/** What the flow needs from the app shell. */
export interface ReplayShell {
  /** Where the replay bar is placed. */
  container: HTMLElement;
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  /** Starts a session that takes its inputs from replay, and returns it. */
  startReplay(plan: MatchPlan, replay: ReplayInputs, onEnd: (o: MatchOutcome) => void): MatchSession;
  showTitle(): void;
}

export class ReplayFlow {
  private bar: ReplayBar | null = null;
  private session: MatchSession | null = null;
  private controls: ReplayControlState = START_CONTROLS;

  constructor(private readonly shell: ReplayShell) {}

  /** Opens the replay in a link's text, or explains why it cannot be played. */
  open(data: string): void {
    let log: ReplayLog;
    try {
      log = decodeReplay(data);
    } catch (e) {
      this.shell.show((p) => replayErrorScreen(p, replayErrorText(e), () => this.shell.showTitle()), ERROR_ARENA);
      return;
    }
    this.controls = START_CONTROLS;
    this.play(log);
  }

  /** Removes the bar; the shell calls this whenever the current session ends or is replaced. */
  close(): void {
    this.bar?.root.remove();
    this.bar = null;
    this.session = null;
  }

  private play(log: Readonly<ReplayLog>): void {
    const plan = { ...log.plan, banner: REPLAY_BANNER };
    const session = this.shell.startReplay(plan, new ReplayInputs(log), (o) => this.finish(log, o));
    this.session = session;
    this.bar = replayBar(this.shell.container, {
      onPlay: () => this.update(togglePlaying(this.controls)),
      onSpeed: () => this.update(nextSpeed(this.controls)),
      onRestart: () => {
        this.controls = restarted(this.controls);
        this.play(log);
      },
      onExit: () => this.shell.showTitle(),
    });
    this.update(this.controls);
  }

  private update(next: Readonly<ReplayControlState>): void {
    this.controls = next;
    this.bar?.setLabels(playLabel(next), speedLabel(next));
    if (!this.session) return;
    this.session.speed = speedOf(next);
    if (next.playing) this.session.resume();
    else this.session.paused = true;
  }

  private finish(log: Readonly<ReplayLog>, outcome: Readonly<MatchOutcome>): void {
    this.bar?.root.remove();
    this.bar = null;
    const note = hashState(outcome.final) === log.finalHash ? null : DIVERGED_TEXT;
    this.shell.showOverlay((p) => replayEndScreen(p, note, {
      onAgain: () => {
        this.controls = restarted(this.controls);
        this.play(log);
      },
      onMenu: () => this.shell.showTitle(),
    }));
  }
}
