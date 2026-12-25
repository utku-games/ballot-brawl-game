/**
 * Training screens: the bar shown over a Training fight (status line, combo trial line and a Moves button) and
 * the overlay that shows either the Training menu or a fighter's move list with its buttons.
 * The overlay is also used from the pause menu of other modes to show the move list on its own.
 * Thin DOM layer: the game's training presenter decides the texts and buttons; these functions only draw them.
 */
import { make } from '@utku/engine';
import { injectStyle } from '../injectStyle';
import { button, focusFirst, markBack, openScreen, type Screen } from '../screenKit';
import { THEME } from '../theme';

const TRAINING_CSS = `
.training-bar { position: fixed; left: 50%; transform: translateX(-50%); top: calc(max(8px, env(safe-area-inset-top)) + 64px);
  display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 8px; align-items: center; max-width: 94vw; padding: 5px 10px; border-radius: 14px;
  background: rgba(10,8,30,0.72); font: 600 13px/1.3 ${THEME.bodyFont}; color: ${THEME.ink}; }
.training-bar .training-tag { font-family: ${THEME.font}; color: ${THEME.gold}; }
.training-bar .training-trial { flex-basis: 100%; text-align: center; color: ${THEME.gold}; }
.training-bar .training-trial.cleared { color: ${THEME.ink}; }
.move-list { display: flex; flex-direction: column; gap: 10px; width: min(680px, 94vw); }
.move-list h3 { margin: 0; font-family: ${THEME.font}; color: ${THEME.gold}; font-size: 16px; }
.move-row { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(110px, auto); gap: 2px 12px; padding: 6px 10px;
  border-radius: 10px; background: ${THEME.panel}; border: 1px solid ${THEME.panelEdge}; text-align: left; }
.move-row .move-name { font-weight: 700; }
.move-row .move-input { color: ${THEME.gold}; font-weight: 700; text-align: right; }
.move-row .move-detail { grid-column: 1 / -1; color: ${THEME.inkSoft}; font-size: 13px; }
@media (max-height: 500px) { .training-bar { top: calc(max(4px, env(safe-area-inset-top)) + 44px); font-size: 11px; } }
`;
const TRAINING_TAG = 'TRAINING';

export interface MoveRowView {
  name: string;
  input: string;
  detail: string;
}

export interface MoveSectionView {
  title: string;
  rows: readonly MoveRowView[];
}

export interface MoveListView {
  fighterName: string;
  sections: readonly MoveSectionView[];
}

export interface OverlayButton {
  label: string;
  primary: boolean;
  /** True for the button Escape or gamepad B presses (Back, Resume). */
  back: boolean;
  onClick: () => void;
}

export interface TrainingBar extends Screen {
  /** Shows the bar's status line (dummy mode, combo readout and pause hint). */
  setText(text: string): void;
  /** Shows the combo trial line; cleared marks a trial just cleared. */
  setTrial(text: string, cleared: boolean): void;
}

/** The bar over a Training fight; onMoves opens the move list (mouse and touch). */
export function trainingBar(parent: HTMLElement, movesLabel: string, onMoves: () => void): TrainingBar {
  injectStyle('training', TRAINING_CSS);
  const root = make('div', 'training-bar', null, parent);
  make('span', 'training-tag', TRAINING_TAG, root);
  const text = make('span', '', '', root);
  button(root, movesLabel, onMoves, 'small');
  const trial = make('span', 'training-trial', '', root);
  return {
    root,
    setText(line: string): void {
      if (text.textContent !== line) text.textContent = line;
    },
    setTrial(line: string, cleared: boolean): void {
      if (trial.textContent !== line) trial.textContent = line;
      trial.classList.toggle('cleared', cleared);
    },
  };
}

function moveList(parent: HTMLElement, list: Readonly<MoveListView>): void {
  const root = make('div', 'move-list', null, parent);
  for (const section of list.sections) {
    make('h3', '', section.title, root);
    for (const row of section.rows) {
      const line = make('div', 'move-row', null, root);
      make('span', 'move-name', row.name, line);
      make('span', 'move-input', row.input, line);
      make('span', 'move-detail', row.detail, line);
    }
  }
}

/** The Training menu (list null) or a move list, with the buttons below it; the first button takes focus. */
export function trainingOverlayScreen(parent: HTMLElement, heading: string, list: Readonly<MoveListView> | null, buttons: readonly OverlayButton[]): Screen {
  injectStyle('training', TRAINING_CSS);
  const root = openScreen(parent, true);
  make('h2', '', heading, root);
  const col = make('div', 'menu-col', null, root);
  for (const b of buttons) {
    const el = button(col, b.label, b.onClick, b.primary ? 'primary' : '');
    if (b.back) markBack(el);
  }
  if (list) moveList(root, list);
  focusFirst(root);
  return { root };
}
