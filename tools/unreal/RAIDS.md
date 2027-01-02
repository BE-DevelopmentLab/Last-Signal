# Planned raids for the Unreal game

Brad's joint raids (Dec 29, 2026): a meeting with the leaders of one or more groups over the topographic map, a job for each part, routes, times and code words, and leaders who follow the plan by their character. The browser game does not load any of this.

| File                                                                           | What it is                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `raidplan.js`                                                                  | The rules. Loaded after all rule files, in the same scope: it wraps `groupStep`, `groupsTick`, `groupCheck`, `groupQuit` and `groupOrder`, and changes no rule file. State is `G.plan`; numbers are in `PLAN` at the top                                                                                                                                                                                                            |
| `planhud.js`                                                                   | The screen, as a flat list for `ALSFightHUD::DrawHUD`: `planOpen(at)`, `planShut()`, `planIsOpen()`, `planHud(W, H)`, `planMouse(what, x, y)`, `planKey(c)`. Loaded after `raidplan.js`                                                                                                                                                                                                                                             |
| `raidblock.js`                                                                 | How a blocking force stops trucks, part `stop`: `fire`, `tree`, `car` or `charge` (numbers in `BLOCK`). The column of trucks you meet on foot (`F.col`, numbers in `COLUMN`), cutting trees (`G.cut`, numbers in `FELL`), felled trunks as cover, trees and wrecks that shut a road until soldiers drag them aside. `engineHarm` in it is a stand-in, used only where the weapons work has none                                     |
| `blocks.js`                                                                    | Explosives in blocks: `blocksPick(1)` or `(-1)` changes how many are stacked (`F.blocks`), `blocksSay()` says what so many do here, a placed charge has `n`. Numbers in `BLOCKS`                                                                                                                                                                                                                                                    |
| `remain.js`                                                                    | The dead stay on the map (`G.bodies`) for three days, patrols find them and carry them away. Numbers in `REMAIN`                                                                                                                                                                                                                                                                                                                    |
| `raidfoot.js`                                                                  | The raid while you are there on foot: people of the other parts stand in their places, go in on the word and fight beside you, nine on foot in all. Loaded after `raidplan.js`. It wraps `fStep`, `fEnter`, `fLeave`, `drop`, `endGroup`, `burden` and `moreSoldiers`; borrowed people are in `F.lent` and join `t.people` only inside a step. `footWords()` gives the code words and marks to show on foot. Numbers are in `RFOOT` |
| `raidplan.test.js`, `raidblock.test.js`, `planhud.test.js`, `raidfoot.test.js` | `node <file>`: the rules, and the screen by mouse and keys. `node planhud.test.js <repo> <folder>` also writes what the screen shows                                                                                                                                                                                                                                                                                                |
| `raidplan.many.js`                                                             | `node raidplan.many.js 200 1`: raids with everything chosen by chance. Nothing may break, and each has to come to an end                                                                                                                                                                                                                                                                                                            |

## Putting it in

1. Load after the rule files, in this order: `raidplan.js`, `raidblock.js`, `blocks.js`, `remain.js`, `planhud.js`, `raidfoot.js`. Then add their names to the list that `prove_off.js` leaves out.
2. A button "Plan a raid" on the map and in the menu of a group: `planOpen()`. While `planIsOpen()`: paint `planHud(W, H)` in place of the map, pass on the mouse (`wheel` with the step as `y`) and Escape, 1 to 8 (`menu.js`), and stop the clock of the map.
3. Open it by itself when `G.plan.st` becomes `meeting`, `offer` or `after`. While it is `set` or `run`, the map needs a button that opens it, because the code words are on it.
4. On foot: show `footWords()` while it gives something, and a key for each word that calls `planWord(w)`. Borrowed people have `m.lent`; they need a figure like any volunteer, and none of them can be played.
5. `G.plan.true` is what the leaders really mean to do. No screen may read it.
6. On foot, two keys for `blocksPick`, and `blocksSay()` on the screen while a charge can be placed. The deeds `chop` and `drop` come through F like the others.
7. Draw: felled trees (`G.cut` with `down`; where it lies is `aside` or the stump, a tree that is falling has `fall`), stumps, wrecks (`G.wrecks`), and bodies with `lain` flat at once, with no fall. A tree in `G.cut` with `down` must no longer be drawn standing.
8. The engine in the weapons work (goes in after this): `engineHarm(ammo, v)`, `engineHit(tr, share)`, `engineState(tr)`, `driverDown(tr, dead)`, `tr.eng`, `tr.stopped`, `tr.driver`, `p.rigs`. Once `engineHit` exists the stand-in is silent. A truck it stops is `dead` and has no owner, and its soldiers still get out. Still to join up then: a truck stopped or destroyed by a charge has to leave `p.rigs`.

## Worth knowing

- A game saved while on foot does not hold the bodies of that place: they go into `G.bodies` on leaving.

- On the map screen the camp radio seldom reaches a post. The word then goes out from one of the six who is there, and from part to part. If nobody of ours can be heard, whoever leads the assault starts it.
- `a.was` is the job that was agreed when a part has left it for another. The screen shows that one.
- On foot everything has been tried at the browser's scale only. With `TRUE_SCALE` on, run `raidfoot.test.js` against the copy on the Legion before anything else.
- All numbers are Claude's choices, not tuned by Brad.

## The rest of the resistance (version 1.31)

Brad's word, Jan 1, 2027. Three parts that come after the raids:

| File | What it is |
|---|---|
| `ridge.js` | The group in the hills across from the cabin. True is `G.hills`; what camp believes is `G.known.ridge` (a circle that shrinks with each sign). Once met it is an ordinary group with `ridge: true`. It is asked, not ordered (`ridgeRefuse`), and one of the six can live with it (task `hstay`). Numbers in `RIDGE` |
| `fate.js` | A group whose commander falls carries on, breaks up or goes silent (`fateOdds`); a silent one calls days later (`G.hail`); a captured group goes on answering (`g.turned`). Numbers in `FATE` |
| `grouphud.js` | The page of the groups, in the same flat list as `planhud.js`: `groupOpen(id)`, `groupShut()`, `groupIsOpen()`, `groupHud(W, H)`, `groupMouse`, `groupKey`, and `groupCallsYou()`, which has words when something waits for an answer there |
| `fate.test.js`, `fate.many.js` | The rules and the page by mouse; whole weeks with everything pressed by chance, saved and loaded on the way |

1. Load after the others: `ridge.js`, `fate.js`, then `grouphud.js` after `planhud.js`. Add them to the list that `prove_off.js` leaves out. `RIDGE.on` and `FATE.on` switch the two off.
2. Two small changes belong to this: in `raidplan.js`, `meetGoing` lets a captured group stay "asked" (`g.over && !g.turned`); in `planhud.js`, three lists use `G.groups` in place of `liveGroups()`, because a group that is no more must not vanish from the map before camp knows.
3. A button "Groups" on the map, which shows `groupCallsYou()` while it has words, and opens the page by itself when `G.hail` appears. While it is open, the clock of the map stands still.
4. No screen may read `g.silent`, `g.turned`, `G.hail.real`, `G.hail.knows` or `G.hills`.
5. Not there yet: the hideout on foot. Someone who walks up to it is spoken to, and sees nobody.
6. Of the game's own tests, two in `groups.test.js` fail by design with these files loaded: a group that loses its leader may break up instead of going home, and one that soldiers hit hard may be rounded up.

### Groups that come to the cabin (Brad, Jan 1, 2027, 9:25 PM Eastern)

`visit.js`, loaded after `fate.js` and before `grouphud.js`, which from this version on needs it. A group that trusts you sends its leader and one more to the cabin by day, to ask for a look at a place or for help with a raid (`G.visit`, numbers in `VISIT`, `VISIT.on` switches it off). The groups page shows them under "In the yard", and `groupCallsYou()` has words. A yes to a raid sets everyone down at the planning table at once, so the screen has to open it (`G.plan.st` is `meeting`). On foot the two stand in the yard: they are in `campFolk()` with `guest: true`, have no work to do, and can be talked with by the usual keys (`talkChoices`). Test: `node visit.test.js`.
