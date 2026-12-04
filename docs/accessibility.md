# Accessibility

What Ballot Brawl supports for players who use a keyboard, a gamepad or a screen reader, or who are sensitive to
motion or cannot tell some colours apart, and what is still missing. The fight itself is a 3D canvas; this page is
about the menus, the HUD and the fight's visual effects.

## Menus with a keyboard or gamepad

| Action | Keyboard | Gamepad |
|---|---|---|
| Move focus | Arrow keys (Tab and Shift+Tab also work) | D-pad or left stick (repeats while held) |
| Press the focused control | Enter or Space | A or X |
| Back (Back, Resume, Cancel) | Escape | B |

- Every menu screen, including the pause menu, the Training menu and move list, result screens and the online lobby,
  can be operated this way. The focused control has a white ring.
- Arrows move spatially: in the fighter, league and rivalry grids up and down move by row and left and right by
  column. When nothing lies in that direction, focus moves to the next or previous control and wraps around.
- A screen opens with focus on its first control. Coming back to a screen (for example the Brawl setup after picking a
  fighter, or the title after leaving a mode) puts focus back on the control you left, until the next match starts.
- Confirm and Back are ignored for a moment after a screen opens, so mashing buttons at a knockout skips nothing.
- Escape and B only go back on screens with a safe Back control (lists, setup screens, pause); they never quit a
  Story run or leave an online room.

## Screen readers

- Screens are named regions; overlays over a fight (pause, results) are modal dialogs. Each is named by its heading.
- Choice rows (team size, CPU difficulty, items and hazards, arena, online mode) are named groups whose buttons report
  pressed or not pressed. The Sound and Reduced motion toggles report their state.
- Fighter, league and rivalry cards have full labels (a fighter's name, nickname and stats; a locked fighter's reason),
  and short buttons such as -, + and P2/CPU say what they change.
- A polite live region announces each new screen with its key status (a result's score, the lobby's waiting note and
  seats), every picked option ("Arena: The Rooftop"), changed settings and how a share went.

## Reduced motion

The title screen's **Reduced motion** button is saved with the other settings. Until it is pressed it follows the
device's "reduce motion" preference (`prefers-reduced-motion`). With reduced motion:

- the white hit flash on fighters is much fainter;
- screen shake and the finisher zoom are off;
- there is no slow motion after a finisher, and the slow-motion knockout replay is skipped;
- the HUD's zooming banner fades instead, and menu buttons no longer lift on focus.

The fight's timing and results are the same either way.

## Team markers

Each side has a colour, a shape and a letter: A blue circle, B red square, C cyan triangle, D gold diamond. The shape
is the floor ring under every fighter, and the HUD rows and the Brawl and Party setup show a badge with the shape and
letter. HUD rows of fighters controlled by a player also show a P1 or P2 tag.

The four colours are checked by a unit test (`src/core/colourVision.test.ts`): simulated for typical vision,
protanopia, deuteranopia and tritanopia, every pair stays at least 25 CIELAB units apart.

## Known gaps

- The fight cannot be played with a screen reader.
- A gamepad cannot type a room code (there is no on-screen keyboard); hosting works.
- The replay and Training bars shown over a running fight are reached by mouse, touch or Tab, not by the gamepad
  (the pause menu offers the same actions in Training).
- Gamepad B is the taunt button, so the keyboard's taunt key (H) also goes back in menus.
- Locked fighters cannot take focus, so keyboard users do not hear why they are locked (screen reader browsing does).
- The floating arrow over a player's fighter differs between P1 and P2 by colour only.
- Reduced motion leaves the hit sparks and the flying knockout arc as they are.
- Not yet tried with a real screen reader or gamepad.
