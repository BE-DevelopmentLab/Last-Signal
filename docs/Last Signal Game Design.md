# Last Signal: game design document

Dec 22, 2026 · @Brad

## Overview

**You can only command what your radio can reach, and anyone may be listening.** Last Signal is a guerrilla survival game of recon, evasion, sabotage and espionage, set in an occupied United States. You build a hidden camp, a community and a resistance force. The goal is to gather intelligence good enough to convince the last US military forces to fight, and to get it to them.

It should feel like a thinking game with a fun side: real codes, realistic radios and hard choices about who to trust.

**What the game is built on**

- **Information is the main resource.** The map shows what has been reported to you, not what is true.

- **Every transmission is a trade.** Talking gives you control and gives the enemy a chance to hear, locate and read you.

- **Codes are real.** The player builds them, and the enemy runs an actual code breaker against them.

- **Trust is earned.** Every group has good and bad people, and the game never says which is which.

- **People matter.** Survivors have names, skills, loyalties and secrets, and death is permanent.

**Status:** the design is agreed in outline and nothing playable exists yet. A test version of the code breaker works (see Codes and ciphers). Numbers in this document are starting values to tune, unless marked as test results.

## Setting and factions

It is October 25, 2030. The war began in early 2027 and ended eight months ago, on February 25, 2030, when what was left of the government surrendered under UN supervision. The fighters in the Rockies never accepted it. Chinese, Russian and North Korean forces occupy the major cities, partly under the guise of UN peacekeepers. You are the unseen leader of six people near Flag Pond, Tennessee, with a damaged military radio and a rumor: a US carrier group and its Marines are sailing for Virginia Beach or North Carolina. Raleigh is in Russian hands, and Asheville is rumored to have fallen to the Chinese. North Korean troops patrol the valley for the Chinese command there.

The game uses real-world locations. The radio came from a National Guard unit that wrecked and left it behind. The six are one family: Brad, Derek and Rachel are siblings, married to Emily, Amanda and Jake. Emily grew up above Flag Pond and Derek has hunted there for years, so both know people in Flag Pond and Asheville.

The family was prepared. They already owned a cabin in the woods, which came from Emily's family, and the game starts there. If they have to abandon it, they live in a camp.

The story opens 36 hours before the blackout in early 2027, in Valley Township, Pennsylvania. This opening is the canon the rest of the story follows. The player chooses one of the six. The television shows Russian forces taking Kyiv when a one-word message, "waterfall", comes in the family's group chat: the word they agreed on, meaning "get to the cabin". The player packs a ruck and drives away. It then skips to October 24, 2030, for a deer hunt that becomes a scouting trip, and ends with a radio message about the carrier group. The game begins the next morning.

The full story, with what is decided and what is still open, is in the [Last Signal storyline](https://claude.ai/artifact/HkDNmUMLJgU31Vab6JCHAg).

The game starts with real-world coalitions because they are easier to organize. All faction names, flags and unit names live in one data file, so they can be changed before launch.

| Faction          | Role in the game                                                         | Good side                   | Bad side                                    |
|------------------|--------------------------------------------------------------------------|-----------------------------|---------------------------------------------|
| Russia           | Jamming and direction finding; artillery follows a location fix          | Deserters, informants       | Patrols and reprisals                       |
| China            | Drones, networked sensors, the best code breakers                        | Deserters, informants       | Fast, accurate response                     |
| North Korea      | Many troops, older radios, simpler codes; your first intelligence source | Deserters, informants       | Heavy foot patrols                          |
| UN forces        | Food and medical aid; works with the occupiers                           | Medicine, food              | Hands anyone in the resistance to the enemy |
| Police           | Work with UN forces                                                      | Some may help the resistance | Most side with the UN                      |
| Civilians        | Recruits, skills, shelter                                                | Doctors, mechanics, farmers | Looters and collaborators                   |
| Resistance cells | Allies and shared intelligence                                           | Fighters and safe houses    | Some are captured or compromised            |
| US remnants      | Navy, scattered units, militias                                          | Equipment, codes, training  | Rival commanders with their own aims        |

These are gameplay roles, not claims about real capabilities. The home countries of UN units stay fictional.

### Working out who to trust

The player judges a contact from evidence:

- What they say, and whether it matches other reports

- What they know that they shouldn’t, or don’t know that they should

- Whether they pass authentication

- What happens after you act on their information

- A change in how a known operator sounds or sends

## Campaign: the road to the carrier

The campaign crosses several regions: first the valley at Flag Pond, then toward Asheville, then close enough to the coast to contact the carrier group. It has five phases, and the intelligence gathered along the way decides the ending.

1.  **Survive.** Build the camp, find food and power, and get the first radio working.

2.  **Connect.** Set up relays, make contact with other groups, and start sorting friends from traps.

3.  **Resist.** Start cells in other towns, hit supply lines, place spies and read enemy traffic.

4.  **Prove it.** The Navy assumes you are an enemy trick. Find authentication codes and someone who can vouch for you.

5.  **Transmit.** Hold the station while the message goes out and every enemy in range closes in.

### Objectives for the first map: Flag Pond

1.  Make contact with Flag Pond.

2.  Determine if there is a resistance.

3.  Recon for an enemy presence in Flag Pond.

4.  Recon the truck stop at I-26.

5.  Set up a radio repeater near the gap, to keep continued overwatch of the I-26 gap and the truck stop.

Overwatch needs one of your people on location to watch; the repeater only passes their reports on. They must bring enough supplies or be resupplied, and they risk capture.

Completing the five objectives wins the map and opens the road to Asheville. There is no ten-day limit.

Flag Pond has a resistance, small and frightened. The enemy operator on the radio also claims to belong to it.

### What the carrier can do depends on you

| What you learned            | What it makes possible             |
|-----------------------------|------------------------------------|
| Air defense locations       | Airstrikes                         |
| A scouted beach and tides   | A landing                          |
| Enemy codes and schedules   | Surprise                           |
| Bad or planted intelligence | Pilots and landing forces are lost |

### Endings

The ending depends on whether you reach the fleet commander, and on the intelligence you give him.

- **Both cities:** Asheville and Raleigh are liberated.

- **One city:** only one of them is liberated.

- **Neither:** no city is liberated.

### The central tension

A wide network saves more people and gathers more intelligence, but is harder to defend and easier to infiltrate. A small network is safer, but may never reach the coast.

## Two screens: command map and radio room

The game is 3D with an isometric-style default camera that can rotate, tilt and zoom, as in Frontlines. Hills decide who can hear whom, and a fixed isometric view would hide the valleys behind them.

### Command map

- **Main view:** camp, teams, terrain and buildings in 3D, plus a flat map for planning relays.

- **Last known positions:** teams out of contact show as a fading marker with a time on it. Enemy markers go stale too.

- **Radio overlay:** your coverage, dead spots, and roughly how far your signal carries to enemy listeners.

### Radio room

The player enters by clicking the radio tent or pressing a key. The desk shows the equipment you own, so it starts with one battered radio and fills up.

- **Radio:** tune, set power, choose an antenna, and watch signals appear on the band.

- **Code desk:** build codebooks and keys, write messages, work on intercepted traffic.

- **Logbook:** who called, when, on which key, and whether they authenticated.

- **Wall map:** draw bearings to locate transmitters.

Time keeps running in the radio room, with a small map and alerts in the corner. Pause is always available.

### Every order is a transmission

Ordering a distant team to move sends a short message in your current code, and the enemy may hear it. Routine orders are encoded automatically so they never become busywork. The desk is for messages that matter: new contacts, suspicious voices, intercepts and the carrier.

| Way to give orders | Speed                      | Risk                                    |
|--------------------|----------------------------|-----------------------------------------|
| Radio              | Immediate, inside coverage | Can be heard, located and read          |
| Runner             | Slow                       | Can be caught carrying the message      |
| Standing orders    | Set before the team leaves | No changes once they are out of contact |
| Radio silence      | None until they return     | You don’t know what happened            |

### A typical day

- **Morning:** listen for traffic and partial messages.

- **Day:** scavenge, rescue, scout, and build or repair relays.

- **Night:** ration power between heat, lights and radio. HF conditions change after dark.

## Radios and transmissions

What you can do on the air depends on the radio you own or recover, its antenna, its power and the terrain. Ranges below are rough starting values.

| Radio                  | Band           | Power      | Typical range                    | Tradeoff                                          |
|------------------------|----------------|------------|----------------------------------|---------------------------------------------------|
| FRS handheld           | UHF            | Up to 2 W  | 0.5–2 mi                         | Found everywhere; anyone can listen               |
| GMRS radio             | UHF            | Up to 50 W | 1–5 mi handheld, 10–25 mi mobile | Can use repeaters; no privacy                     |
| CB                     | HF, 27 MHz     | 4 W AM     | 3–15 mi                          | Common in trucks; no privacy                      |
| Ham handheld           | VHF/UHF        | About 5 W  | 2–5 mi, far more from a peak     | Can use repeaters                                 |
| Mobile or base station | VHF/UHF        | 25–50 W    | 10–50 mi                         | Needs real power and an antenna                   |
| Military manpack       | VHF, 30–88 MHz | About 5 W  | 5–25 mi                          | Encrypted, frequency hopping; needs matching keys |
| HF station             | HF, 3–30 MHz   | 20–100 W   | Hundreds of miles or more        | Changes with time of day; large antenna           |
| Scanner                | Receive only   | None       | Depends on the sender            | Never gives you away; can’t read encryption       |

### How signals travel

- **VHF and UHF** need a mostly clear path, so ridges matter. VHF usually does better in woods and hills, UHF inside buildings.

- **Height beats power.** Radio horizon in miles is about 1.41 × (√h1 + √h2), with antenna heights in feet. Two people holding radios at 5 ft reach about 6 miles over flat ground. One of them 2,000 ft above the valley reaches about 66 miles, if nothing is in the way.

- **HF** bounces off the sky and is how you reach the carrier. Lower frequencies generally work at night and higher ones by day.

- **Repeaters** listen on one frequency and resend on another. They extend range enormously, but are fixed targets that anyone can monitor.

- **Weather and season** affect power and access: snow covers solar panels, storms damage antennas, winter closes passes.

### How messages are sent

| Method                     | Starting speed          | Notes                                                     |
|----------------------------|-------------------------|-----------------------------------------------------------|
| Voice, plain               | Fastest to understand   | Anyone can follow it; voices can be recognized            |
| Voice, coded letter groups | 60 letters a minute     | Slow, so more time on the air                             |
| Morse                      | 100 letters a minute    | Gets through when voice won’t; needs a trained operator   |
| Data burst                 | 1,000+ letters a minute | Very short on air; needs the right equipment at both ends |

### What happens when you transmit

1.  **Who hears it:** the game checks frequency, power, distance and terrain for every receiver, friend or enemy.

2.  **Bearing:** one enemy station that hears you gets a direction.

3.  **Fix:** two or more stations get a location. Longer transmissions make it more precise.

4.  **Copy:** the letters they received go into the pile for that key. Weak signals leave gaps.

5.  **Break:** the code breaker works on the pile (see Codes and ciphers).

6.  **Response:** a drone, a patrol, artillery or jamming. A clever enemy may do nothing and keep listening.

| Time on the air | Bearing error | Sideways error at 10 miles |
|-----------------|---------------|----------------------------|
| 5 seconds       | 10°           | 1.8 mi                     |
| 15 seconds      | 5°            | 0.9 mi                     |
| 60 seconds      | 2°            | 0.35 mi                    |

### Radio discipline

- Keep messages short and power low.

- Transmit away from camp, and never twice from the same spot.

- Change frequencies on a schedule both ends know.

- Use a directional antenna to point away from listeners.

- Avoid regular habits. A daily check-in at 0800 is a pattern the enemy can use even without reading it.

### Deception

- Run a decoy transmitter from an empty valley.

- Send false orders in a code you know is broken.

- Feed a suspected spy a unique story and watch who reacts.

- Expect the enemy to do the same to you.

## Codes and ciphers

The enemy runs a real code breaker, so an easy code breaks quickly because it is easy, not because of a dice roll. A test version already works.

### Test results

Each figure is the share of 20 radio-style messages where the solver recovered at least 90% of the letters. It was never given the key.

| Code the player builds                  | 15 letters | 25   | 40   | 60   | 100  | 150  | 250  | 400  |
|-----------------------------------------|------------|------|------|------|------|------|------|------|
| Every letter shifted by the same amount | 100%       | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| Keyword cipher, common English word     | 100%       | 100% | 100% | 100% | 100% | 100% | 100% | 100% |
| Keyword cipher, 6 random letters        | 0%         | 40%  | 100% | 100% | 100% | 100% | 100% | 100% |
| Letters rearranged in 8 columns         | 0%         | 25%  | 75%  | 90%  | 80%  | 80%  | 90%  | 95%  |
| Scrambled alphabet                      | 0%         | 5%   | 10%  | 50%  | 100% | 100% | 100% | 100% |
| Keyword cipher, 12 random letters       | 0%         | 0%   | 15%  | 65%  | 100% | 100% | 100% | 100% |
| One-time pad, used once                 | 0%         | 0%   | 0%   | 0%   | 0%   | 0%   | 0%   | 0%   |

Each attempt took under a quarter of a second.

**Limits of the test:** the sample is small and in English. The solver was told which type of cipher was used, and the common words came from its own list of about 8,000. Gaps from weak signals, codebook words and mixed ciphers are not tested yet.

### What this means for play

- **Volume kills codes.** What matters most is how many letters the enemy collects on one key, across all your messages.

- **Changing keys is as important as a clever cipher.** A 6-letter random key is fine for one short message and bad for a week.

- **The solver decides if a code breaks. The game clock decides when.** The time depends on each faction’s analysts, equipment and backlog.

### Tools the player builds

- **Codebook:** the player’s own words and groups, such as LANTERN for an enemy patrol. It shortens messages and still hides meaning if the cipher breaks.

- **Cipher and key:** choose the method and the key, and the game does the encoding. A strength estimate improves with a skilled cryptographer in camp.

- **Key schedule:** how often keys change and who carries them. Couriers can be caught.

- **One-time pads:** unbreakable, but pages run out and must be delivered by hand. Reusing a page makes it breakable.

- **Authentication table:** challenge and reply, to test who is on the other end.

- **Duress word:** a harmless-sounding word that means “I have been captured.”

### When things go wrong

- A captured operator or codebook may expose every message on that key, past and present.

- The enemy may hide the fact that it can read you. The signs are patrols that arrive too early and ambushes on routes you only discussed by radio.

- Changing every key costs time, couriers and contact with teams still using the old one.

### Breaking enemy codes

The player uses the same solver on intercepted traffic, or can choose to solve messages by hand. North Korean codes are the easiest starting point and Chinese codes the hardest. More intercepts, captured codebooks and known phrases all help. Acting on what you read too often tells the enemy its code is broken.

## Camp, community and resistance

A growing camp is stronger, hungrier, easier to spot and easier to infiltrate.

### Camp

| Building              | What it does                                                          |
|-----------------------|-----------------------------------------------------------------------|
| Shelter               | Houses people and keeps them warm in winter                           |
| Food store and garden | Feeds the camp; can spoil or be stolen                                |
| Infirmary             | Treats wounds and illness; uses medicine                              |
| Workshop              | Repairs radios, batteries, antennas and weapons                       |
| Radio room            | Communications, codes and intercepts                                  |
| Power                 | Batteries, solar and generators shared between heat, lights and radio |

**Staying hidden:** smoke, light, vehicle traffic and radio signals can all give the camp away. The player can move the camp, at a high cost.

### Scavenging

Teams search homes, stores, clinics, farms, police and fire stations, ham operators’ houses, radio towers and wrecked military vehicles. They look for food, fuel, medicine, parts, batteries, radios, codebooks and people. Enemy patrols, looters and other groups want the same places.

### People

- Each person has skills, loyalties and possibly a secret.

- Key skills: radio operator, cryptographer, medic, mechanic, farmer, scout, soldier, linguist.

- New arrivals bring abilities and mouths to feed. One of them may be reporting to the enemy.

- Trust and morale change with losses, hunger and the choices you make.

### Resistance cells

- Start cells in other towns through people you trust.

- Each cell knows only its own contacts, so one capture doesn’t expose everyone.

- Cells gather intelligence, hide people, move supplies and carry out missions.

- **Missions:** scavenging, sabotage, rescues, ambushes, stealing intelligence and planting false information.

- Successful attacks bring recruits and also reprisals against nearby towns.

## Guerrilla operations

Recon, escape and evasion, sabotage and espionage are the heart of the game. Your force can’t win a stand-up fight, so the best mission is one the enemy never traces back to you.

| Operation          | What the player does                                                      | What it earns                              | What can go wrong                  |
|--------------------|---------------------------------------------------------------------------|--------------------------------------------|------------------------------------|
| Recon              | Watch roads, bases and beaches from hiding; count units and log schedules | Intelligence reports, safe routes, targets | Tracks, drones, being seen leaving |
| Escape and evasion | Break contact, hide, lay false trails, use safe houses, bring people home | Survivors, and a camp that stays secret    | Leading the enemy back to camp     |
| Sabotage           | Hit fuel, power, rail, bridges, radar and listening posts                 | Slower enemy, gaps in coverage, recruits   | Reprisals, tighter security        |
| Espionage          | Recruit informants, place spies, steal codebooks, plant false stories     | Codes, plans, advance warning              | Double agents, burned contacts     |

### Combat is rare and costly

- Avoiding a patrol usually beats shooting at it.

- Gunfire draws reinforcements, and ammunition and medicine are scarce.

- When you do fight, it is a short ambush with a planned way out.

- A wounded person slows the whole team, so every fight is also an evasion problem.

### Escape and evasion

- **Heat:** each area has an alert level that rises with sightings, attacks and radio fixes, and falls with quiet time.

- **Being hunted:** patrols search outward from your last known position, with dogs, drones and roadblocks at higher heat.

- **Ways to lose them:** night, weather, woods, streams, splitting up, a decoy transmission, or waiting in a safe house.

- **Rally points:** agreed before a mission, so a scattered team can regroup without using the radio.

- **Capture:** a captured person can be rescued. Until then, assume the enemy will learn what they know.

### Convincing the military to fight

The remaining US forces won’t risk their last ships on a rumor. The player builds a case from intelligence, and command decides how much to commit.

- **Every report is graded** for how reliable the source is and how well other sources confirm it.

- **Confirmation takes work:** a scout’s sighting, a decoded message and an informant that agree are worth far more than any one alone.

- **Intelligence ages.** A radar site found three weeks ago may have moved.

- **Command asks for more:** it sends requests, such as confirming a harbor’s defenses, which become missions.

- **False reports cost trust,** including lies the enemy planted on you.

| Command’s confidence | What it will risk                                    |
|----------------------|------------------------------------------------------|
| None                 | Silence; it suspects a trap                          |
| Low                  | Short replies and test questions                     |
| Medium               | Supply drops, codes, a small special operations team |
| High                 | Airstrikes on confirmed targets                      |
| Full                 | The counteroffensive                                 |

## First playable

The first version is one valley over 10 days, built to answer one question: is it fun to fight with radios and information instead of firepower?

**Goal:** survive 10 days and link two settlements. The Flag Pond objectives above replace this.

**Included**

- One Appalachian valley in 3D, with a camp and six survivors

- Three radios: FRS handheld, ham handheld and scanner

- The radio room: tuning, code desk, logbook and wall map

- The code breaker running for the enemy

- Two enemy listening posts, and patrols that respond to a fix

- Scavenging for food, batteries and parts

- Three contacts, one of them lying; which one changes each game

- Recon: watch a target from hiding and file a graded report

- Escape and evasion: area heat, being hunted, rally points and losing pursuers

- One sabotage target: the generator at a listening post, which opens a gap in enemy coverage

**Left for later:** HF and the carrier, resistance cells, UN units, winter, full camp building, vehicles and large battles.

### Build order

1.  Terrain, camera, teams and movement

2.  Radio coverage, contact and last known positions

3.  Radio room, messages and codes

4.  Enemy listening, direction finding, code breaking and patrols

5.  Recon, heat, evasion and the sabotage target

6.  Scavenging, food and batteries

7.  Contacts, authentication and the liar

8.  Day and night, winning, losing and balance

### How we’ll know it works

- Players choose to stay silent some of the time, and feel tense about it.

- A lazy code gets punished in a way the player understands.

- Players can explain why they trusted or doubted a contact.

- Routine orders don’t feel like busywork.

## Technical plan

Build the first playable for the browser with three.js, then move to Unreal once it is fun. This is the path Frontlines took. Last Signal stays a separate project from Frontlines.

### What can be reused

| Source                        | Reusable part                                         | Use in Last Signal                |
|-------------------------------|-------------------------------------------------------|-----------------------------------|
| Frontlines browser game (v37) | 3D terrain, camera, route finding                     | Command map                       |
| Frontlines browser game (v37) | Line of sight over hills                              | Starting point for radio coverage |
| Frontlines browser game (v37) | Fog of war, wounded, morale, experience, recon drones | Reports, survivors, enemy drones  |
| Restart                       | Day and night, food, jobs, camp building              | Camp life                         |
| Frontlines Unreal project     | Soldier, weapon, vehicle and drone models             | Later Unreal version              |

Repositories: [Frontlines](https://github.com/BE-DevelopmentLab/frontlines) and [Restart](https://github.com/BE-DevelopmentLab/Restart-Civ).

### New systems

- Radio model: band, power, antenna, terrain, noise and who hears what

- Code desk, codebooks, key schedules and authentication

- Code breaker, rewritten in JavaScript and run in the background so the game doesn’t stutter

- Direction finding and enemy response

- Reported-information layer: what the player believes, kept separate from what is true

- Contacts with hidden loyalties and memory of what they were told

### How the code breaker works

It tries keys, scores each result by how much it looks like English, and keeps improving the best one. The score uses four-letter patterns learned from about 4.5 million letters of public domain books. For keyword ciphers it also tries a list of common words. The test version is written in C.

## Decisions and open questions

### Set by Brad

- Post-war, invaded United States, with enemy armies, UN forces and civilians, good and bad in each

- The war began in early 2027 and ended on February 25, 2030; the story opens on October 25, 2030

- The first valley is at Flag Pond, Tennessee, near Sams Gap, on a slightly bigger map

- The five objectives for the Flag Pond map, which replace linking two settlements within 10 days

- A small, frightened resistance in Flag Pond, which the enemy operator on the radio claims to belong to

- The campaign has several regions: the valley, toward Asheville, then near the coast

- The player is an unseen leader at camp, separate from the six

- Real-world locations

- The game starts at a cabin the family already owned, from Emily's family; "waterfall" meant "get to the cabin"; if it is lost, the family lives in a camp (Dec 24)

- The six are family. Emily is the medic (an ER nurse), Amanda the cryptographer, Jake the mechanic, Derek the scout, Brad a cop, Rachel a teacher who can learn and teach any role and is the main radio person (Dec 24)
- Emily and Derek know people in Flag Pond and Asheville; Brad is 38; the radio came from a wrecked National Guard unit

- China, Russia and North Korea are the invaders; North Korean troops hold the first valley for the Chinese in Asheville

- The war ended in a surrender under UN supervision, which the fighters in the Rockies never accepted

- The ending depends on reaching the fleet commander and on the intelligence given: Asheville and Raleigh are both liberated, or one is, or neither

- UN forces give aid but hand over the resistance; police work with them, and some may help the resistance

- Military vehicles are maintained; civilian vehicles come in different states of repair

- Survival, camp building, scavenging, community and a resistance force

- Radio discipline: friendly and enemy forces can both pick up broadcasts

- The goal is a message to the last US Navy carrier group

- Realistic radios, by type and band, owned or recovered

- Real player-built codes and an actual code-breaking algorithm

- Real coalitions to start, possibly changed before launch

- Top-down command like Frontlines, with a switch to a radio room

- Guerrilla-style survival built on recon, escape and evasion, sabotage and espionage

- The player’s intelligence is what gets the last US military forces to fight

- Combat is rare and costly; avoiding a patrol usually beats shooting at it

- The player chooses the cipher and key, the game encodes, and solving enemy messages by hand is optional

### Proposed, can still change

- 3D with an isometric-style default camera

- Time keeps running in the radio room

- Every radio order counts as a transmission

- How each of the three armies fights

- Browser first, then Unreal

- All starting numbers

- Area heat, graded intelligence reports and the military’s confidence levels

### Open questions

- [ ] How long should a game day last in real minutes?

- [ ] Is losing the camp the end of the game, or can survivors start again?

- [ ] Is Last Signal the final name? It hasn’t been checked against existing games.
