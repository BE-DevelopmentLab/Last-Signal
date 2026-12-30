# How the enemy fights, for the Unreal version

What it should do is in the document "Last Signal: how the enemy thinks and fights". The browser game does not use these files, and no rule file in `game/` is changed.

| File              | What it does                                                                                                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `squads.js`       | North Korean squads: ammunition that runs out, bursts and saving rounds, taking magazines from the fallen, going round a side under a leader, panic without one, pulling back in halves, shouts. Numbers in `SQ`                        |
| `learn.js`        | The enemy learns your style: raids it hears about (hour, side, opening, target, way out), who tells it and when, what changes at the posts, and the signs of it. Numbers in `LO`, state in `G.lore` (saved)                             |
| `aims.js`         | The colonel's intent: find the camp, protect the road, cut you off from the towns, set a trap, sit tight. Chosen from what his people have seen, shown in radio orders, papers and signs. Numbers in `INTENT`, state in `G.aim` (saved) |
| `squads-hooks.js` | Puts the calls to them into copies of `fight.js`, `sim.js`, `hands.js` and `quiet.js`: `node squads-hooks.js <folder> --write`. It stops without writing if a line it looks for is not there exactly once                               |

Tests, without Unreal: `node tools/unreal/learn.test.js`, `node tools/unreal/aims.test.js`, and `node tools/unreal/squads.test.js 40` (all), or with part of a name (`rules` for the rules alone), and numbers to try as JSON after it.

## Putting it in

1. Run the hooks on the Unreal copy of the rules, and load `squads.js`, `learn.js` and `aims.js` after them, evaluated together with them.
2. Distances are for the browser game and are multiplied by `FOOT_K`. **They have not been tried at true scale**: run the fights there and look at `SQ` again.
3. Ammunition: `sqSpare`, `sqRounds`, `sqFull`, `sqEmpty`, `sqLoad` and `sqBorrow` are a stand-in. When `ammo.js` counts what soldiers carry, let these ask it, and drop `SQ.load`.
4. `F.shouts` holds `{ x, y, t, what }` for a voice at that place. The words shown come through `tell`.
5. `SQ.on` follows `TRUE_SCALE`; `false` gives the old fights exactly (`fight\prove_off.js` must still say PROVED).
6. The Unreal rules already have bursts, scatter and rates of fire of their own (Brad's ballistics), so `SQ.bursts` stays `false` there. Saving rounds (`SQ.saving`) has to be fitted to those bursts. All fight results so far are from the browser rules and must be measured again there, with the frame rate.
7. Squad state is on soldiers and on `p.fight`. `p.share` on a patrol is what is left of its ammunition; it is saved, and refilled only at the convoy's trucks or the truck stop (Brad). What the enemy has learned is in `G.lore`.

Guns (Brad, Dec 29, 2026): a patrol on foot has AKs, and an RPK or an SVD. The PKM is only at posts, other fixed positions, and with vehicles. The rules (`sqRoles`, `sqHelp`) decide who has which gun, the models thread only draws it.

8. A contact begins with one full magazine without a pause, also at the place where they last saw someone, then short bursts (Brad): `sqOpening` says whether a soldier is still in it. The pauses of the Unreal bursts must be skipped while it is true.

9. Told by the weapons thread (Dec 29, 2026): burst length and pause are decided only in `nextRound` (`rules-true\game\fight.js`, line 972 then; `shoot` calls it), numbers in `BURST` in `data.js`. Hook `sqOpening` and the slower bursts afterwards there. Its tracer turn changed `letFly`, `land`, `guardsNear` and `foesStep`, and soldiers stay in a fight out to 1,040 m, not 560: check the hooks on `spotRange` and the guards' walking spots, and `SQ.pull.far`. Compare fights won with and without the opening magazine, and tell Brad.

10. The ammunition rules now count soldiers' rounds (`work-ballistics`, commit 490e9ea, AMMUNITION.md; not in the project on Dec 29, 2026). Replace the stand-ins: `sqSpare` with `troopSpare(f)`, `sqRounds` with `troopRounds(f)`, `sqDry` with `troopDry(f)`, `sqFull` with `troopFullRounds(army, gun)`, `sqLoad` and `sqEmpty` with `troopReload(f)`, the handing over in `sqBorrow` with `troopPass(from, to, most)`, `p.share` with `troopShare(p)`, its refill with `troopRefill(p)`. Then drop `SQ.load` and `sqKeep`. When a patrol goes for more (`sqHome`, `sqAtTrucks`) stays here. That turn also changed `shoot`, `reload`, `loaded`, `keepRoles`, `gunPost`, `soldier`, `guardsNear`, `foesStep`, `inTheWay` and `flyOn`, so expect the hooks on `reload` and `soldier` to need new lines.

## Not in yet

- `learn.js`: a diversion as a habit (there is none on foot yet; it comes with the raid planning), sandbags and lamps to be drawn (`loReady('side')`, `loReady('hour')`), tripwires on the expected side, a scout ahead of the convoy, a runner you can stop on his way (today the lesson is lost if every witness dies before it is passed on).
- Two hidden men left behind by a beaten squad. A planted map or a fake radio order that misleads the colonel.
