/**
 * The Story menu flow: category, fighter, the ladder, each fight with its result, the rewarded continue and the end screen.
 * After every fight storyAfterFight decides between going on, offering the run's one rewarded continue (portal builds
 * with rewarded ads only) and ending the run; a declined, failed or missing ad ends it exactly like a normal loss.
 * The portal comes in through StoryPortal and the screens through StoryShell, so the flow is tested without a browser.
 */
import type { Rng } from '@utku/engine';
import { Sfx } from '../audio/sfxTable';
import { fightersIn } from '../roster/roster';
import type { Category } from '../roster/rosterTypes';
import { storyCard } from '../share/shareCards';
import { buildLadder } from '../story/ladder';
import { FRESH_OFFER, REWARDED_CONTINUE_LIVES, settleContinue, storyAfterFight, StoryStep, USED_OFFER, type ContinueOffer } from '../story/rewardedContinue';
import { recordFight, RunStatus, runScore, startRun, type StoryRun } from '../story/storyRun';
import type { Screen } from '../ui/screenKit';
import { adWaitScreen, continueGrantedScreen, continueOfferScreen } from '../ui/screens/continueScreens';
import { categoryScreen, fighterPickScreen } from '../ui/screens/pickScreens';
import { fightResultScreen, ladderScreen, storyEndScreen } from '../ui/screens/storyScreens';
import { ARENA_FOR_CATEGORY, ArenaKind } from '../view/arenaKinds';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome } from './matchSession';
import { recordBest, recordLeagueWin, type SaveData } from './saveData';
import { newlyUnlocked } from './unlocks';
import { storyMatchPlan } from './storyPlan';
import { AdResult } from '../portal/portalAdapter';

/** What the flow needs from the app shell. */
export interface StoryShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void): void;
  showTitle(): void;
  play(sfx: Sfx): void;
}

/** What the flow needs from the portal (PortalSession in the browser). */
export interface StoryPortal {
  /** True when this build offers rewarded ads. */
  readonly rewardedAds: boolean;
  /** Shows a rewarded ad; resolves with whether the reward was earned. */
  rewardedAd(): Promise<AdResult>;
  /** A portal celebration for a won run. */
  celebrate(): void;
}

export class StoryFlow {
  private run: StoryRun | null = null;
  private attempt = 0;
  private offer: ContinueOffer = FRESH_OFFER;

  constructor(private readonly shell: StoryShell, private readonly save: SaveData, private readonly rng: Rng, private readonly portal: StoryPortal) {}

  /** The current run, for tests and diagnostics. */
  get current(): Readonly<StoryRun> | null { return this.run; }

  /** Opens the category picker. */
  open(): void {
    this.shell.show((p) => categoryScreen(p, this.save.best, (c) => this.pick(c), () => this.shell.showTitle()), ArenaKind.Museum);
  }

  /** Starts a run with fighterId (null: a random one) in category, at the ladder. */
  begin(category: Category, fighterId: string | null): void {
    const fighters = fightersIn(category).filter((f) => !f.boss);
    const pick = fighterId ?? fighters[Math.floor(this.rng() * fighters.length)].id;
    this.run = startRun(category, pick, buildLadder(category, pick, this.rng));
    this.attempt = 0;
    this.offer = FRESH_OFFER;
    this.showLadder();
  }

  /** Records a finished fight and shows what comes next. */
  fightEnded(outcome: Readonly<MatchOutcome>): void {
    const run = this.run;
    if (!run) return;
    const won = outcome.winner === 0;
    const next = recordFight(run, { won, damageTaken: outcome.playerTeamDamage });
    this.run = next;
    this.attempt = won ? 0 : this.attempt + 1;
    const step = storyAfterFight(next, this.offer, this.portal.rewardedAds);
    if (step === StoryStep.End) return this.showEnd(next);
    if (step === StoryStep.OfferContinue) return this.shell.showOverlay((p) => continueOfferScreen(p, REWARDED_CONTINUE_LIVES, {
      onDecline: () => this.declineContinue(),
      onWatch: () => void this.acceptContinue(),
    }));
    this.shell.showOverlay((p) => fightResultScreen(p, won, outcome.playerTeamDamage, next.continuesLeft,
      () => (won ? this.showLadder() : this.playFight()), () => this.shell.showTitle()));
  }

  /** The player turned the continue down: the run ends as a normal loss. */
  declineContinue(): void {
    const run = this.run;
    if (!run) return;
    this.offer = USED_OFFER;
    this.showEnd(run);
  }

  /** The player chose the ad: the run gets its extra life when the ad is rewarded, else ends as a normal loss. */
  async acceptContinue(): Promise<void> {
    const run = this.run;
    if (!run || this.offer.used) return;
    this.offer = USED_OFFER;
    this.shell.showOverlay((p) => adWaitScreen(p));
    const result = await this.portal.rewardedAd();
    if (this.run !== run) return;
    const settled = settleContinue(run, result === AdResult.Rewarded);
    this.run = settled.run;
    this.offer = settled.offer;
    if (settled.run.status !== RunStatus.Fighting) return this.showEnd(settled.run);
    this.shell.play(Sfx.PowerUp);
    this.shell.showOverlay((p) => continueGrantedScreen(p, REWARDED_CONTINUE_LIVES, () => this.playFight(), () => this.shell.showTitle()));
  }

  private pick(category: Category): void {
    const fighters = fightersIn(category).filter((f) => !f.boss);
    this.shell.show((p) => fighterPickScreen(p, { title: 'Pick your fighter', fighters, allowRandom: true, lockReason: () => null },
      (id) => this.begin(category, id), () => this.open()), ARENA_FOR_CATEGORY[category]);
  }

  private showLadder(): void {
    const run = this.run;
    if (!run) return this.shell.showTitle();
    this.shell.show((p) => ladderScreen(p, run, () => this.playFight(), () => this.shell.showTitle()), ARENA_FOR_CATEGORY[run.category]);
  }

  private playFight(): void {
    const run = this.run;
    if (!run) return;
    this.shell.startMatch(storyMatchPlan(run, this.attempt), (o) => this.fightEnded(o));
  }

  private showEnd(run: StoryRun): void {
    const won = run.status === RunStatus.Won;
    const unlocked = won ? newlyUnlocked(run.category, this.save) : null;
    if (won) recordLeagueWin(this.save, run.category);
    const newBest = recordBest(this.save, run.category, run.fighterId, runScore(run));
    if (won) {
      this.shell.play(Sfx.Victory);
      this.portal.celebrate();
    }
    const card = storyCard(run.category, run.fighterId, won, runScore(run).rank);
    const info = { won, newBest, unlocked: unlocked?.name ?? null, card };
    this.shell.show((p) => storyEndScreen(p, run, info, () => this.shell.showTitle()), ARENA_FOR_CATEGORY[run.category]);
  }
}
