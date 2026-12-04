/**
 * The Daily Challenge menu flow: today's briefing, the fight through the normal match plan, and the result screen.
 * It works out today's UTC date each time it opens or restarts, so after midnight the new challenge starts and the
 * old day's best no longer counts.
 * Scores are merged into the day's best and saved through the dailySave adapter, except for a fight that ends after
 * midnight, which is scored but not saved so it never overwrites the new day's best.
 */
import { bestToday, mergeDailyBest } from '../daily/dailyBest';
import { dailyChallenge } from '../daily/dailyChallenge';
import { dailyResultOf, dailyScore } from '../daily/dailyScore';
import type { DailyChallenge } from '../daily/dailyTypes';
import { dailyCard } from '../share/shareCards';
import type { Screen } from '../ui/screenKit';
import { dailyBriefScreen, dailyResultScreen } from '../ui/screens/dailyScreens';
import type { ArenaKind } from '../view/arenaKinds';
import { dailyMatchPlan } from './dailyPlan';
import { loadDailyRecord, storeDailyRecord } from './dailySave';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome } from './matchSession';
import { shareableReplay } from './replay/replayCodec';

/** What the flow needs from the app shell. */
export interface DailyShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void): void;
  showTitle(): void;
  /** Plays the victory sound. */
  cheer(): void;
  /** Today's UTC date as YYYY-MM-DD. */
  today(): string;
}

export class DailyFlow {
  constructor(private readonly shell: DailyShell) {}

  /** Shows today's briefing. */
  open(): void {
    const challenge = dailyChallenge(this.shell.today());
    const best = bestToday(loadDailyRecord(), challenge.date);
    this.shell.show((p) => dailyBriefScreen(p, challenge, best, {
      onFight: () => this.play(challenge),
      onBack: () => this.shell.showTitle(),
    }), challenge.arena);
  }

  private play(challenge: Readonly<DailyChallenge>): void {
    this.shell.startMatch(dailyMatchPlan(challenge), (o) => this.finish(challenge, o));
  }

  private finish(challenge: Readonly<DailyChallenge>, outcome: Readonly<MatchOutcome>): void {
    const result = dailyResultOf(outcome.final, outcome.winner);
    const score = dailyScore(result);
    const merged = mergeDailyBest(loadDailyRecord(), challenge.date, score, result.won);
    const stillToday = this.shell.today() === challenge.date;
    if (merged.improved && stillToday) storeDailyRecord(merged.record);
    if (result.won) this.shell.cheer();
    const info = { won: result.won, score, best: merged.record.score, improved: merged.improved, card: dailyCard(challenge, score, result.won), replay: shareableReplay(outcome.replay) };
    this.shell.showOverlay((p) => dailyResultScreen(p, info, {
      onAgain: () => this.again(challenge),
      onMenu: () => this.shell.showTitle(),
    }));
  }

  /** Fights today's challenge again, or opens the new day's briefing once the date has changed. */
  private again(challenge: Readonly<DailyChallenge>): void {
    if (this.shell.today() === challenge.date) this.play(challenge);
    else this.open();
  }
}
