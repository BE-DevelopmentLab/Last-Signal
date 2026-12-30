# Planned raids for the Unreal game

Brad's joint raids (Dec 29, 2026): a meeting with the leaders of one or more groups over the topographic map, a job for each part, routes, times and code words, and leaders who follow the plan by their character. The browser game does not load any of this.

| File | What it is |
|---|---|
| `raidplan.js` | The rules. Loaded after all rule files, in the same scope: it wraps `groupStep`, `groupsTick`, `groupCheck`, `groupQuit` and `groupOrder`, and changes no rule file. State is `G.plan`; numbers are in `PLAN` at the top |
| `planhud.js` | The screen, as a flat list for `ALSFightHUD::DrawHUD`: `planOpen(at)`, `planShut()`, `planIsOpen()`, `planHud(W, H)`, `planMouse(what, x, y)`, `planKey(c)`. Loaded after `raidplan.js` |
| `raidplan.test.js`, `planhud.test.js` | `node <file>`: the rules, and the screen by mouse and keys. `node planhud.test.js <repo> <folder>` also writes what the screen shows |
| `raidplan.many.js` | `node raidplan.many.js 200 1`: raids with everything chosen by chance. Nothing may break, and each has to come to an end |

## Putting it in

1. Load both files after the rule files, and add their names to the list that `prove_off.js` leaves out.
2. A button "Plan a raid" on the map and in the menu of a group: `planOpen()`. While `planIsOpen()`: paint `planHud(W, H)` in place of the map, pass on the mouse (`wheel` with the step as `y`) and Escape, 1 to 8 (`menu.js`), and stop the clock of the map.
3. Open it by itself when `G.plan.st` becomes `meeting`, `offer` or `after`. While it is `set` or `run`, the map needs a button that opens it, because the code words are on it.
4. `G.plan.true` is what the leaders really mean to do. No screen may read it.

## Worth knowing

- On the map screen the camp radio seldom reaches a post. The word then goes out from one of the six who is there, and from part to part. If nobody of ours can be heard, whoever leads the assault starts it.
- `a.was` is the job that was agreed when a part has left it for another. The screen shows that one.
- All numbers are Claude's choices, not tuned by Brad.
