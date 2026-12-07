/**
 * The Brawl and Party menus and matches: the setup screens with their fighter pickers, starting the match, and the
 * result screen with Again, Setup and Menu. Each mode keeps its own setup between visits for the page's lifetime.
 * A shared duel link opens the Brawl setup with its two fighters already chosen (openDuel).
 * Moved out of GameApp, which reaches it through the BrawlShell callbacks; matches start through the shell, so they get
 * the same commercial breaks as every other local mode.
 */
import type { Rng } from '@utku/engine';
import { BRAWL_ORDER, fighterById, fightersIn } from '../roster/roster';
import { brawlCard, type ShareCard } from '../share/shareCards';
import type { Screen } from '../ui/screenKit';
import { brawlSetupScreen } from '../ui/screens/brawlSetupScreen';
import { brawlResultScreen } from '../ui/screens/miscScreens';
import { partySetupScreen } from '../ui/screens/partyScreens';
import { fighterPickScreen } from '../ui/screens/pickScreens';
import { ArenaKind } from '../view/arenaKinds';
import { defaultBrawl, defaultParty, RANDOM_FIGHTER, setFighter, toMatchPlan, type BrawlConfig } from './brawlConfig';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome } from './matchSession';
import { shareableReplay } from './replay/replayCodec';
import type { SaveData } from './saveData';
import { lockReason } from './unlocks';

/** The arenas each mode starts on. */
const BRAWL_ARENA = ArenaKind.Parliament;
const PARTY_ARENA = ArenaKind.Rooftop;
/** The first Brawl team (left) and the second (right). */
const LEFT_TEAM = 0;
const RIGHT_TEAM = 1;
const FIRST_SLOT = 0;

/** What the flow needs from the app. */
export interface BrawlShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void): void;
  showTitle(): void;
}

/** The share card for a finished Brawl or Party match, built from the plan's fighters and the winning side. */
function resultCard(plan: Readonly<MatchPlan>, outcome: Readonly<MatchOutcome>, party: boolean): ShareCard {
  const ids = (team: readonly { fighterId: string }[]): string[] => team.map((s) => s.fighterId);
  const winners = outcome.winner === null ? [] : ids(plan.teams[outcome.winner]);
  return brawlCard(plan.teams.flatMap(ids), winners, party);
}

export class BrawlFlow {
  private brawl: BrawlConfig = defaultBrawl(BRAWL_ARENA);
  private party: BrawlConfig = defaultParty(PARTY_ARENA);

  constructor(private readonly shell: BrawlShell, private readonly save: SaveData, private readonly rng: Rng) {}

  /** The Brawl setup with left and right as the two fighters of a one-on-one, from a shared duel link. */
  openDuel(left: string, right: string): void {
    this.brawl = setFighter(setFighter(defaultBrawl(this.brawl.arena), LEFT_TEAM, FIRST_SLOT, left), RIGHT_TEAM, FIRST_SLOT, right);
    this.openBrawl();
  }

  openBrawl(): void {
    this.shell.show((p) => brawlSetupScreen(p, this.brawl, {
      onChange: (c) => {
        this.brawl = c;
        this.openBrawl();
      },
      onPickFighter: (team, index) => this.pick(this.brawl.arena, (id) => {
        this.brawl = setFighter(this.brawl, team, index, id);
        this.openBrawl();
      }, () => this.openBrawl()),
      onStart: () => this.startBrawl(toMatchPlan(this.brawl, this.rng)),
      onBack: () => this.shell.showTitle(),
    }), this.brawl.arena);
  }

  openParty(): void {
    this.shell.show((p) => partySetupScreen(p, this.party, {
      onChange: (c) => {
        this.party = c;
        this.openParty();
      },
      onPickFighter: (side) => this.pick(this.party.arena, (id) => {
        this.party = setFighter(this.party, side, FIRST_SLOT, id);
        this.openParty();
      }, () => this.openParty()),
      onStart: () => this.startParty(toMatchPlan(this.party, this.rng)),
      onBack: () => this.shell.showTitle(),
    }), this.party.arena);
  }

  /** The fighter picker over arena; onPick gets the chosen id, or RANDOM_FIGHTER for Random. */
  private pick(arena: ArenaKind, onPick: (id: string) => void, onBack: () => void): void {
    const fighters = BRAWL_ORDER.flatMap((c) => fightersIn(c));
    this.shell.show((p) => fighterPickScreen(p, { title: 'Choose a fighter', fighters, allowRandom: true, lockReason: (def) => lockReason(def, this.save) },
      (id) => onPick(id ?? RANDOM_FIGHTER), onBack), arena);
  }

  private startBrawl(plan: MatchPlan): void {
    this.shell.startMatch(plan, (o) => {
      const card = resultCard(plan, o, false);
      const duel = plan.teams.every((t) => t.length === 1);
      const team = o.winner === LEFT_TEAM ? 'LEFT TEAM WINS!' : 'RIGHT TEAM WINS!';
      const title = o.winner === null ? 'DRAW!' : duel ? card.subtitle.toUpperCase() : team;
      this.shell.showOverlay((p) => brawlResultScreen(p, title, card, shareableReplay(o.replay), {
        onAgain: () => this.startBrawl({ ...plan, seed: plan.seed + 1 }),
        onSetup: () => this.openBrawl(),
        onMenu: () => this.shell.showTitle(),
      }));
    });
  }

  private startParty(plan: MatchPlan): void {
    this.shell.startMatch(plan, (o) => {
      const winner = o.winner === null ? null : o.final.fighters.find((f) => f.team === o.winner);
      const title = winner ? `${fighterById(winner.fighterId).name.toUpperCase()} WINS!` : 'DRAW!';
      this.shell.showOverlay((p) => brawlResultScreen(p, title, resultCard(plan, o, true), shareableReplay(o.replay), {
        onAgain: () => this.startParty({ ...plan, seed: plan.seed + 1 }),
        onSetup: () => this.openParty(),
        onMenu: () => this.shell.showTitle(),
      }));
    });
  }
}
