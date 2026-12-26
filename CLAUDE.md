# Working on Last Signal

A browser game: plain scripts, three.js r128, no build step. Open `game/index.html`.

- Work on a branch, keep it to one mechanic, and merge `main` into it before you push. Several people's threads change these files at once.
- Run `npx prettier --write` on the files you touch (settings are in `package.json`), so that changes stay easy to merge.
- Balance numbers live in `game/data.js`. Rules live in `sim.js` and `fight.js` and never touch the screen, so they can be tested without a browser.
- The player sees only what their people know. Keep what is true (`G.teams`, `G.patrols`, `G.posts`) apart from what is believed (`rep`, `G.known`, `G.claims`).
- Everything on screen is drawn in code or built by our own scripts in Blender (`art/blender`, 5.3): run `blender -b --factory-startup -P art/blender/pickup.py -- <folder> <state>` (kept, worn or junk; the same for `sedan.py`; kept or hit for `truck.py`; kept for `f150.py`; `fleet.py -- <folder> <name> <state>` for the bus, van, semi, boxtrailer and tractor (worn) and the atv, untruck and apc (kept); `car.py` is what they share; for buildings `farmhouse.py -- <folder> <name> <state>`, lived or boarded, and `suburb.py` (the intro's neighborhood), `town.py`, `barns.py`, `cabin.py` (the family's, whole and burned: `cabin` and `cabinburned`, without a state), `services.py`, `posts.py` (the enemy's) and `yard.py` (yards, fields, roadsides and creeks) and `extras.py` (the repeater, signs of the resistance and of the enemy, the ledge above the gap, the watcher's hide) the same way, with the names at the top of each and `house.py` shared; the school is run as boarded; `trees.py -- <folder>` makes all the woods at once) or `... -P art/blender/people.py -- <folder> <name>` for each person in its `WHO` list (`scout`, `bradwar`, `emilywar`, `jakewar`, `amandawar` and `rachelwar` are the six in the gear they find, dressed by `scout.py` and `family.py`; `derek`, `brad` and the rest are the same people in their own clothes; the faces of both are in `face.py`), then `node art/blender/pack.js <folder>` (add names to change only those models). Add `?plain` to the page address to see the code-drawn versions. `art/models` holds the full-quality files for Unreal. Do not add downloaded pictures or models without asking Brad.
- Sounds may be recordings (Brad, Dec 24, 2026), but only ones marked CC0, because the repository is public. List each one in `tools/sound/cut.py`.
- Recorded human motion is allowed (Brad, Dec 24, 2026: "use realistic human motion capture"), but only from sources that let anyone pass it on. List each one in `tools/mocap/CREDITS.md`.
- Names shared by shaders are global: a new uniform must not reuse a name from `LU`, `RL.peek` or `GR`.
- The live page is the Claude artifact "Last Signal". Update that one; never make a second.

## Which file

| Mechanic | Files |
|---|---|
| The story intro, which is also the tutorial; cut scenes; the first lessons on the map | `intro.js`: `playFilm(shots, next)` plays any scene (camera, people, subtitles, choices). In order: `pickHero` (who you are, `HERO`), `PHONE_CALL`, `atHome` (packing and driving), `BRIDGE`, `hunt`, `nightRadio`, `FINALE`, then `GUIDE`, the map lessons (`G.guide`). `UI.intro` is on until the real game begins, and nothing is saved then |
| The waterfall scene: the living room, the news on the television, the family's chat | `waterfall.js` (layers, the broadcast in `drawNews`, the phone in `drawPhone`, the words in `CHAT`); pictures in `waterfall-data.js`, made by `art/blender/waterfall.py`, `phonehand.py` and `kyiv.py`, then `node art/blender/waterfall-pack.js <folder>`. `?plain` or a missing file gives the 3D stand-in in `home.js` |
| The jobs and roles of the six, Rachel's lessons | `PEOPLE`, `SKILL` and `LESSON` in `data.js`, `knows` in `sim.js`, `school.js`, `lessonPanel` in `ui.js` |
| The neighborhood in Valley Township where the intro begins: street, houses, storeroom, garage, the phone in the hand | `home.js`. While `STAGE` is set, `world.js` answers for that ground instead of the valley; `enterHome` and `leaveHome` swap the walls over. The house's inside is `INSIDE.ranch`, what can be packed only there is `HOME_GEAR`, both in `data.js` |
| How each gun shoots (table and curve on the Kit screen) | `kitShoots` in `kitview.js`, all of it worked out from `ballistics.js` |
| The demo (`?demo`): the whole truth on the map, what the enemy just did, staying with a patrol | `watch.js`, called from `view.js`, `ui.js` and `field.js` through `revealed()`. It must never change the game or call `R()` |
| The firing range (a tab of the demo) | `range.js` (rules: it puts the game aside in `F.range` and gives it back), `rangeview.js` (the field, targets, panel), numbers in `RANGE` in `data.js`. A new weapon goes in `RANGE.list` too, and needs a recording (`gun_` and its name) |
| Radio, codes, the enemy listening | `sim.js`, `solver.js`, `tent.js`, radio room in `ui.js`, numbers in `ONAIR` in `data.js` |
| People, towns, supplies, tasks | `sim.js`, `data.js` |
| Reaching people: radio, runner, wait, cell phone | `pace.js`, numbers in `PACE` in `data.js` |
| Written reports when a team comes home | `reports.js`, `tripList` in `ui.js` |
| What a search found (popup and report) | `find` on what `observe` in `sim.js` records; `S.onFind` in `field.js` for the group led on foot, `drawLog` in `ui.js` for the map, `sumHaul` in `fight.js` for bodies |
| Food, batteries, caches, foraging, camp upkeep | `supplies.js`, numbers in `SUPPLY` in `data.js` |
| What each person carries: magazines, pockets, rucks, weight and pace, placing and picking up the decoy | `kit.js`, numbers in `CARRY` and `WEAPONS` in `data.js`; the Kit screen in `kitview.js` |
| The gear each of the six finds and wears (Derek's recon suit) | `takeSuits`, `wearSuit` in `kit.js`, `kitSuit` in `kitview.js`, what and where in `SUITS` in `data.js`. `G.suits` says where each one is |
| Town needs and trust, volunteers, informers, morale, the UN, deputies, the resistance's favors | `folk.js`, numbers in `FOLK` in `data.js` |
| Townspeople and those at camp on foot: their day, talk among themselves, talking with you | `neighbors.js` (rules), `neighborsview.js` (arms, tools, words over their heads, the talk panel), numbers and words in `DAILY` and `TALK` in `data.js` |
| A townsperson hit by a bullet or a charge, neighbors with guns for or against you | `crossfire.js`, numbers in `FOLK.shot` in `data.js` |
| The five objectives, finding the resistance, overwatch at the gap | `goals.js`, numbers in `GOALS` in `data.js` |
| Bullets, armor, cover, wounds | `ballistics.js` (flight and hits), numbers in `data.js` |
| Recoil: how far each gun lifts the sights, how long they take to come back, how hard it throws the shooter back | `recoilOf` in `ballistics.js` (from the round and the weight of the gun, `lb` in `WEAPONS`), numbers in `RECOIL` in `data.js`; the view in `fieldCam` in `field.js`; the body and the gun in `kickOf` and `holdGun` in `moves.js` |
| Patrols, tracks, raids, reprisals | "How the enemy thinks" in `sim.js`, numbers in `ENEMY` in `data.js` |
| The family's cabin where the game begins: what it gives, building on to it, leaving, losing and moving back, windows and trenches to fight from, the hidden way out, and the words (`homeWords` turns camp and tent into cabin and radio room) | `cabin.js` (rules), `cabinview.js` (yard, what was built, smoke and fire, the ruin), its rooms in `rooms.js`, its radio room in `tent.js`, numbers in `CABIN`, builds with `cabin: true` in `BUILDS`, the plan in `INSIDE.cabin`, all in `data.js`. `G.cabin.st` is true, `G.known.cabin` is believed. While they live there `G.camp` is its yard |
| A raid on the camp fought on foot: the choice, packing the radio and stores, the fallback, how it ends | `raid.js` (rules), `raidCard` in `ui.js`, `raidLine` and `raidSpot` in `field.js`, numbers in `RAID` in `data.js`. How raids are planned stays in `sim.js` |
| People taken by the enemy: where they are held, rescue, the 48 hours, the large force | `captive.js`, numbers in `RESCUE` in `data.js`; `drop` in `sim.js` is where someone is taken |
| Quiet kills (knife, bodies found), suppressors, the bow and arrows, second weapons | `quiet.js` (rules), `quietview.js` (how they look), numbers in `QUIET` in `data.js` |
| Taking a soldier down from the front by hand (leg trip, hip throw; it can fail) | `tackleNear`, `tackleOdds`, `tackleStart`, `tackleStep` in `quiet.js`, offered by `handsNear` in `hands.js`, numbers in `QUIET.tackle` in `data.js`; how it looks is `TAKE` in `moves.js` and `FALL.by.throw` in `dying.js` |
| Getting over walls, barriers, fences and car hoods | `climb.js` (rules, called from `walk` in `fight.js`), numbers in `OVER` in `data.js`. Fences that stop nobody are in `HURDLES`, filled in `places.js` |
| How climbing, the knife takedown, a lowered weapon and a weapon that kicks look | `moves.js` (`moveStep`, called from `putPerson` after `gait.js`): poses as lists of moments, `strikePose` puts a figure in one. The body let down is `layDown` in `dying.js`. It must never change the game or call `R()` |
| Weather: rain, fog, wind, cold nights, what someone reads in the sky; people getting cold and wet; everything rain and fog do to sight, sound, tracks and pace | `weather.js` (rules: worked out from `G.seed` and the time, so nothing is saved and `R()` is never called), `weatherview.js` (rain, the fog in the valley, gray light, lightning; called from `renderScene`), the loops in `hear.js`, numbers in `SKY` in `data.js`. `?weather=storm` (rain, fog, cloudy, clear, cold) holds one kind. Anything new that sees or hears far off multiplies by `clearAir(a, b)` or `quieter()` |
| Brush, hiding, noise, being chased, how good a look or a report is | `stealth.js`, numbers in `STEALTH` in `data.js` |
| Moving and fighting on foot | `fight.js` (rules, and `bullet`, which flies where `F.aim` is), `field.js` (the view behind the shoulder, free aim, scope and binoculars, mouse), numbers in `FIELD` in `data.js` |
| Sights: which gun has which (`sightOf`; an AR-15 or M4 keeps the one of two it came with), the three scopes and the holographic sight, power, the view over the shoulder instead | `sightOf`, `sightFor` in `kit.js`; `scopes.js` (drawn in mils to the makers' sheets), `SCOPES`, and `scope` or `sights` in `GUNS`, in `data.js`; `fieldZoom`, `sights` and `sightWindow` in `field.js` |
| Semi or full auto (the M4's switch, J) | `autoOf`, `flipMode` in `fight.js`, `auto` and `select` in `GUNS` in `data.js` |
| On foot: going into and searching buildings, searching people, prisoners, charges, sabotage, driving | `hands.js` (rules), `rooms.js` (the insides, labels), numbers and the plan of each inside in `HANDS`, `CHARGE`, `VEHICLES`, `THINGS` and `INSIDE` in `data.js` |
| The lie of the land: heights, creeks, roads | `valley.js` (made by `tools/valley/make.py` from US Geological Survey data), `world.js` |
| Where places and buildings stand | `PLACE_DEFS`, `LAYOUT` and `STRUCT` in `data.js`, `BUILT` in `world.js` |
| The commander map, the list of people, the order bar, picked paths | `ui.js` (`drawLeft`, `orderBar`, `AIMS`, `choices`), `view.js`, `findPath` in `world.js` |
| Ground, woods, grass, water | `land.js`, `textures.js` |
| Buildings, camp, vehicles, enemy posts | `build.js`, `places.js` (each building, roads, truck stop, overlook) |
| People's looks | `people.js` |
| How people move on foot: recorded walks and gestures, planted feet, weight, kneeling, standing ready with the weapon up (`GAIT.ready`) | `gait.js` (`moveBody`, called from `putPerson` in `field.js`), settings in `GAIT` there; `mocap-data.js` (the recordings; never edit it: `python3 -I tools/mocap/cut.py <folder>` fetches, cuts and writes it, see `tools/mocap/CREDITS.md`). It must never change the game or call `R()`. Figures are shared: `restPose(g)` puts one back as it was built. Hands on tools: `atWork` in `neighborsview.js` |
| Cloth that swings: long coats, scarves, washing | `cloth.js`: who wears what in `GARB`, settings in `DRAPE` |
| Weapons as they are drawn, and the sights on them | `guns.js`: `GUN_MAKE` (each built from real measurements), `GUN_SIGHT`, `makeGun(weapon, sight)`. The gun in a Blender figure only shows where the hands go |
| Muzzle flash and the light it throws, smoke, the path of a round, what it does where it lands, holes, empty cases, blood, and blood on the wall or tree behind | `shotfx.js`, from what `shoot` in `fight.js` puts in `F.shots`; numbers in `SHOTS` in `data.js`; the light is in `lamps` in `field.js`. Every path starts at the drawn barrel (`muzzleOf`) and ends where `bullet` says (`landing`). It must never change the game or call `R()` |
| How people fall when shot, blown over or run down; getting up again; a jerk when hit | `dying.js`: a body of points and joints, `FALL.by` for each kind of wound, which comes from `hitBy` on whoever was hit. A round pushes nobody over (`SHOTS.shove`). Only a picture, like `shotfx.js` |
| Sound | `sounds-rec.js` (the recordings; never edit it: `python3 -I tools/sound/cut.py <folder>` fetches them from freesound.org, cuts them and writes it and `tools/sound/CREDITS.md`), `sounds.js` (made-up sounds, heard until the recordings arrive), `hear.js` (when, how loud and from where; it must never change the game or call `R()`), numbers in `SOUND` in `data.js`; Morse and static are `beep` in `ui.js`. Connect anything new to `soundOut()`, not to the loudspeaker |
| Light, speed, graphics levels | `look.js` |
| Models made in Blender | `models.js` (loads them), `models-data.js` (people), `models-cars.js`, `models-buildings.js`, `models-trees.js` and `models-scout.js` and `models-family.js` (the six in the gear they find; `warGear` in `models.js`), `models-fleet.js` (the less common vehicles) (fetched after the title appears), all made by a script. `building()` in `build.js` places a building, `art/blender` (how each is built) |

## Tests

`npm install` once, then:

- `node tests/ballistics.test.js`, `node tests/cabin.test.js`, `node tests/captive.test.js`, `node tests/climb.test.js`, `node tests/enemy.test.js`, `node tests/folk.test.js`, `node tests/goals.test.js`, `node tests/hands.test.js`, `node tests/kit.test.js`, `node tests/neighbors.test.js`, `node tests/pace.test.js`, `node tests/quiet.test.js`, `node tests/radio.test.js`, `node tests/range.test.js`, `node tests/raid.test.js 12`, `node tests/reports.test.js`, `node tests/school.test.js`, `node tests/sights.test.js`, `node tests/sounds.test.js`, `node tests/stealth.test.js`, `node tests/supplies.test.js`, `node tests/fight.test.js 40`, `node tests/world.test.js`, `node tests/weather.test.js` (the others have fair weather, set in `load.js` and `env.js`), `node tests/save.test.js`, `sh tests/bots.sh 16`: rules only, fast
- `node tests/browser.test.js shots`, `node tests/views.test.js shots`, `node tests/combat.test.js shots`, `node tests/radioroom.test.js shots`, `node tests/folk-page.test.js shots`, `node tests/goals-page.test.js shots`, `node tests/hands-page.test.js shots`, `node tests/supplies-page.test.js shots`, `node tests/stealth-page.test.js shots`, `node tests/kit-page.test.js shots`, `node tests/quiet-page.test.js shots`, `node tests/raid-page.test.js shots`, `node tests/neighbors-page.test.js shots`, `node tests/captive-page.test.js shots`, `node tests/smooth.test.js` (nothing jumps on foot): click through the real page
- `node tests/cabin-page.test.js shots`: the cabin, its rooms, a raid from its windows, the ruin, and tents after it (`PART=1` or `PART=2` for half)
- `node tests/home-page.test.js shots`: the start of the intro, from choosing who you are to driving away. `node tests/intro-page.test.js shots`: the rest of it
- `node tests/weather-page.test.js shots`: rain, fog and cold in the real page, and what they cost to draw
- `node tests/watch-page.test.js shots`: the demo, and that watching changes nothing
- `node tests/shots-page.test.js shots`: the path of a round starts at the barrel and ends where it landed, recoil by gun, the light of the flame, blood on the wall behind, and every kind of fall comes to rest on the ground near where they stood
- `node tests/range-page.test.js shots`: every weapon on the firing range, and that the game comes back untouched
- `node tests/reports-page.test.js shots`: a report in the radio tent
- `node tests/look.test.js shots flagpond,night`: pictures of places, with the triangles and draw calls each costs
- `node tests/aim.test.js shots`: rounds land where the cross is, near and at 420 m, what is said to be in the way, the wheel, shoulders and scopes, that nothing turns the view by itself, and the real mouse. The page holds the mouse on foot: other tests forbid that in `env.js`, because a browser without a screen floods itself
- `node tests/sound-page.test.js shots`: what is heard on foot, and a scene saved as a .wav. `node tests/sounds.test.js <folder>` saves every sound by itself
- `node tests/gait-page.test.js`: feet that do not slide, slopes, hands on tools, weight, cloth, and what it costs
- `node tests/climb-page.test.js shots`: getting over a barrier, sneaking, and the knife from grab to letting the body down
- `node tests/orders-page.test.js shots`: the order bar and picked paths, in the real page
