/**
 * Pure rules for what the menus' polite live region says when a screen appears or is drawn again.
 * A new screen announces its heading and its status lines (a result's score, the lobby's waiting note); a redrawn screen
 * with the same heading announces only a changed status, so re-rendering after every choice does not repeat itself.
 * Choices announce themselves as "group: option" through choiceAnnouncement.
 */

/** What a screen shows a screen reader user first: its heading and its status lines joined. */
export interface ScreenSummary {
  heading: string;
  status: string;
}

const SEPARATOR = '. ';

/** The text to announce for the next screen, or null when nothing new would be said. */
export function screenAnnouncement(previous: Readonly<ScreenSummary> | null, next: Readonly<ScreenSummary>): string | null {
  if (previous === null || previous.heading !== next.heading) {
    const text = [next.heading, next.status].filter((part) => part.length > 0).join(SEPARATOR);
    return text.length > 0 ? text : null;
  }
  return next.status !== previous.status && next.status.length > 0 ? next.status : null;
}

/** The announcement after picking an option of a labelled group, for example "Arena: The Rooftop". */
export function choiceAnnouncement(group: string, option: string): string {
  return `${group}: ${option}`;
}
