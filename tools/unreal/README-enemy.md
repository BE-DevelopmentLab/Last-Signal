# How the enemy fights, for the Unreal version

What it should do is in the document "Last Signal: how the enemy thinks and fights". The browser game does not use these files, and no rule file in `game/` is changed.

| File | What it does |
|---|---|
| `squads.js` | North Korean squads: ammunition that runs out, bursts and saving rounds, taking magazines from the fallen, going round a side under a leader, panic without one, pulling back in halves, shouts. Numbers in `SQ` |
| `squads-hooks.js` | Puts the calls to it into copies of `fight.js` and `sim.js`: `node squads-hooks.js <folder> --write`. It stops without writing if a line it looks for is not there exactly once |

Test, without Unreal: `node tools/unreal/squads.test.js 40` (all), or with part of a name (`rules` for the rules alone), and numbers to try as JSON after it.

## Putting it in

1. Run the hooks on the Unreal copy of the rules, and load `squads.js` after them, evaluated together with them.
2. Distances are for the browser game and are multiplied by `FOOT_K`. **They have not been tried at true scale**: run the fights there and look at `SQ` again.
3. Ammunition: `sqSpare`, `sqRounds`, `sqFull`, `sqEmpty`, `sqLoad` and `sqBorrow` are a stand-in. When `ammo.js` counts what soldiers carry, let these ask it, and drop `SQ.load`.
4. `F.shouts` holds `{ x, y, t, what }` for a voice at that place. The words shown come through `tell`.
5. `SQ.on = false` gives the old fights exactly.
