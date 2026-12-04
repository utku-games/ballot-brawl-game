/**
 * Share buttons for menu screens: one shares a result card with its image, one a challenge link and one a replay link.
 * The result button renders the card image as soon as it appears, so a tap can open the share sheet at once; a fight
 * too long for a replay link gets a disabled replay button that says so instead of a broken link.
 * After each attempt the button shows how it went (shared, link copied or failed), the menus' live region says so, and
 * the button can be pressed again. Builds whose target hides share links (portals) get no share buttons at all.
 */
import { TARGET } from '../portal/currentTarget';
import { prepareCardFile, shareCard, shareChallenge, SHARE_OUTCOME_LABEL, ShareOutcome } from '../share/shareAction';
import type { ShareCard } from '../share/shareCards';
import { ShareKind, type ShareTarget } from '../share/shareLink';
import { announce } from './liveRegion';
import { button } from './screenKit';

const SHARE_LABEL = 'Share';
const BUSY_LABEL = 'Sharing...';
const REPLAY_LABEL = 'Share replay';
const REPLAY_TOO_LONG_LABEL = 'Replay too long to share';
const REPLAY_INVITE = 'Watch my fight in Ballot Brawl.';

function wire(b: HTMLButtonElement, idle: string, run: () => Promise<ShareOutcome>): void {
  let busy = false;
  b.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    b.textContent = BUSY_LABEL;
    void run().then((outcome) => {
      busy = false;
      b.textContent = outcome === ShareOutcome.Cancelled ? idle : SHARE_OUTCOME_LABEL[outcome];
      if (outcome !== ShareOutcome.Cancelled) announce(SHARE_OUTCOME_LABEL[outcome]);
    });
  });
}

/** Adds a button that shares card, with its image where the device supports it; null where share links are hidden. */
export function shareResultButton(parent: HTMLElement, card: Readonly<ShareCard>): HTMLButtonElement | null {
  if (!TARGET.shareLinks) return null;
  let file: File | null = null;
  void prepareCardFile(card).then((f) => {
    file = f;
  });
  const b = button(parent, SHARE_LABEL, () => undefined);
  wire(b, SHARE_LABEL, () => shareCard(card, file));
  return b;
}

/** Adds a button labelled label that shares a link opening target, with an invitation text; null where share links are hidden. */
export function shareChallengeButton(parent: HTMLElement, label: string, text: string, target: Readonly<ShareTarget>): HTMLButtonElement | null {
  if (!TARGET.shareLinks) return null;
  const b = button(parent, label, () => undefined, 'small');
  wire(b, label, () => shareChallenge(text, target));
  return b;
}

/** Adds a button that shares a link replaying the fight; replay is the link's replay text, or null when it is too long. */
export function shareReplayButton(parent: HTMLElement, replay: string | null): HTMLButtonElement | null {
  if (!TARGET.shareLinks) return null;
  if (replay === null) {
    const b = button(parent, REPLAY_TOO_LONG_LABEL, () => undefined, 'small');
    b.disabled = true;
    return b;
  }
  return shareChallengeButton(parent, REPLAY_LABEL, REPLAY_INVITE, { kind: ShareKind.Replay, data: replay });
}
