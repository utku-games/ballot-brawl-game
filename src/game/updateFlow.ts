/**
 * Offers a waiting new version of the game: it feeds the update prompt state machine with the service worker's news
 * and with whether a match runs, shows or hides the banner to match, and switches versions on the player's choice.
 * The banner never appears during a match, replay or Training session, so a reload can never interrupt one.
 * The service worker side comes in through UpdateSource, so the flow is tested without a browser worker.
 */
import { INITIAL_UPDATE_STATE, promptVisible, shouldReload, stepUpdate, UpdateEvent, type UpdateState } from '../offline/updatePrompt';
import { showUpdateBanner } from '../ui/updateBanner';

/** Where new versions come from (the service worker registration in the browser). */
export interface UpdateSource {
  /** Starts watching; onReady runs whenever a new version waits. */
  start(onReady: () => void): void;
  /** Switches to the waiting version, which reloads the page. */
  apply(): void;
}

export class UpdateFlow {
  private state: Readonly<UpdateState> = INITIAL_UPDATE_STATE;
  private banner: HTMLElement | null = null;

  constructor(private readonly parent: HTMLElement, private readonly source: UpdateSource) {}

  /** Starts watching for new versions. */
  start(): void {
    this.source.start(() => this.dispatch(UpdateEvent.Found));
  }

  /** Called every frame with whether a match session runs. */
  frame(inMatch: boolean): void {
    if (inMatch !== this.state.inMatch) this.dispatch(inMatch ? UpdateEvent.MatchStarted : UpdateEvent.MatchEnded);
  }

  /** True while the banner is on screen (for tests and diagnostics). */
  get visible(): boolean {
    return this.banner !== null;
  }

  private dispatch(event: UpdateEvent): void {
    const before = shouldReload(this.state);
    this.state = stepUpdate(this.state, event);
    this.render();
    if (!before && shouldReload(this.state)) this.source.apply();
  }

  private render(): void {
    const show = promptVisible(this.state);
    if (show && !this.banner) {
      this.banner = showUpdateBanner(this.parent, {
        onReload: () => this.dispatch(UpdateEvent.Accept),
        onLater: () => this.dispatch(UpdateEvent.Dismiss),
      });
    } else if (!show && this.banner) {
      this.banner.remove();
      this.banner = null;
    }
  }
}
