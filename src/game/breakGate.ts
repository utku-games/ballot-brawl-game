/**
 * Decides when a commercial break runs before a local match: never before the first match of a visit, before every
 * later one (the portal session then spaces the ads and the portal may still show none), and never twice at once.
 * While a break runs, further start requests (a double tap on Rematch) are dropped, so one tap starts one match.
 * The gate holds no portal or DOM code: the caller passes the match start and the break as functions.
 */

/** Starts the match. */
export type MatchStart = () => void;
/** Shows a commercial break; resolves when the game may go on (a rejection counts as no break). */
export type BreakRunner = () => Promise<void>;

export class BreakGate {
  private matches = 0;
  private pending = false;

  /** True while a break is running. */
  get breaking(): boolean {
    return this.pending;
  }

  /** Starts a match, after a break unless it is the visit's first; ignored while a break runs. */
  async run(start: MatchStart, showBreak: BreakRunner): Promise<void> {
    if (this.pending) return;
    if (this.matches > 0) {
      this.pending = true;
      try {
        await showBreak();
      } catch {
        /** A failed break is the same as no break: the player still gets the match. */
      } finally {
        this.pending = false;
      }
    }
    this.matches += 1;
    start();
  }
}
