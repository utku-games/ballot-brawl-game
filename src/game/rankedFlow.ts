/**
 * The Ranked menu flow: the season's ladder, a fighter pick, the fight against the tier's CPU, and the result screen.
 * Opening works out the current UTC month and rolls the stored ladder into it, so a new month turns the old season's
 * best tier into a saved reward before anything else is shown.
 * Results are applied and saved through the rankedSave adapter, except a fight that ends in a new season, which is not scored.
 */
import { applyResult, rollSeason, seasonOf, tierOf, type LadderState } from '../ranked/rankedLadder';
import { rankedFight } from '../ranked/rankedMatch';
import { ladderView, rankedResultView } from '../ranked/rankedView';
import type { Screen } from '../ui/screenKit';
import { rankedLadderScreen, rankedResultScreen } from '../ui/screens/rankedScreens';
import type { ArenaKind } from '../view/arenaKinds';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome } from './matchSession';
import { rankedMatchPlan } from './rankedPlan';
import { loadLadder, storeLadder } from './rankedSave';

/** The player's team in a Ranked fight. */
const PLAYER_TEAM = 0;

/** What the flow needs from the app shell. */
export interface RankedShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void): void;
  /** Shows the fighter picker. */
  pickFighter(onPick: (fighterId: string) => void, onBack: () => void): void;
  showTitle(): void;
  /** Plays the victory sound. */
  cheer(): void;
  /** Today's UTC date as YYYY-MM-DD. */
  today(): string;
}

/** The season's fight number: how many fights the ladder has seen this season. */
function fightNumber(state: Readonly<LadderState>): number {
  return state.wins + state.losses;
}

export class RankedFlow {
  constructor(private readonly shell: RankedShell) {}

  /** The stored ladder rolled into the current season (and saved when that changed it). */
  current(): LadderState {
    const season = seasonOf(this.shell.today());
    const stored = loadLadder(season);
    const rolled = rollSeason(stored, season);
    if (stored.season !== season) storeLadder(rolled);
    return rolled;
  }

  /** Shows the ladder of the current season. */
  open(): void {
    const state = this.current();
    const next = rankedFight(state.season, fightNumber(state), tierOf(state.points), null);
    this.shell.show((p) => rankedLadderScreen(p, ladderView(state, next), {
      onFight: () => this.shell.pickFighter((id) => this.play(id), () => this.open()),
      onBack: () => this.shell.showTitle(),
    }), next.arena);
  }

  private play(fighterId: string): void {
    const state = this.current();
    const fight = rankedFight(state.season, fightNumber(state), tierOf(state.points), fighterId);
    this.shell.startMatch(rankedMatchPlan(fighterId, fight), (o) => this.finish(state.season, fighterId, o));
  }

  private finish(season: string, fighterId: string, outcome: Readonly<MatchOutcome>): void {
    const won = outcome.winner === PLAYER_TEAM;
    const state = this.current();
    if (state.season !== season) {
      this.open();
      return;
    }
    const change = applyResult(state, won);
    storeLadder(change.state);
    if (won) this.shell.cheer();
    this.shell.showOverlay((p) => rankedResultScreen(p, rankedResultView(change, won), {
      onAgain: () => this.play(fighterId),
      onLadder: () => this.open(),
      onMenu: () => this.shell.showTitle(),
    }));
  }
}
