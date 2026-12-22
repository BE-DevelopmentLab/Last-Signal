// Every name and starting number in one place, so they can be changed before launch.
const FACTION = {
  // the design calls for renameable factions: change them here
  name: 'North Korean',
  short: 'NK',
  adj: 'North Korean',
  patrol: ['JADE', 'IRON', 'PINE'],
};
const TUNE = {
  days: 10,
  linkHours: 96,
  minPerSec: 2.4, // one game day lasts 10 real minutes at 1x
  walk: 67, // metres a minute on a road (4 km/h)
  voiceRate: 60,
  morseRate: 100,
  plainRate: 700, // letters a minute
  foodPerPerson: 1,
  startFood: 20,
  startBatt: 9,
  startParts: 3,
  startMeds: 2,
  startAmmo: 4,
  followers: 4, // how many volunteers each of your six can lead (a soldier leads two more)
  campSee: 115, // how close a patrol must pass to notice the camp
  raidDelay: [360, 600], // minutes between being found and the raid
  react: [20, 60], // minutes before a patrol moves on a radio fix
  breakDelay: [90, 300], // analyst backlog before a solved code is put to use
  solveEvery: 120, // how often the enemy works on its pile
  claimRadius: 420,
};
// Going with a team in third person. Distances in map metres; people are drawn larger than life so they read against the hills
const FIELD = {
  maxPeople: 6,
  anyTime: false, // anyTime: true lets you join a team you have no radio contact with
  minPerSec: 0.2,
  fightPerSec: 0.05, // game minutes a second on foot and in a fight. Searching and watching run at map speed
  scale: 0.5,
  dist: 92,
  distMin: 50,
  distMax: 460,
  reconMax: 420,
  recon: { dist: 300, pitch: 0.62 },
  pitch: 1.03,
  pitchMin: 0.3,
  pitchMax: 1.35,
  fov: 40,
  walk: 13.5,
  lead: 0.25, // metres a second; how far the view leans toward where you aim. recon: how far the view can leave the person, and the far view on B
  shock: [2.2, 3.8], // seconds before soldiers caught in an ambush shoot back
  ambushDmg: 1.5, // what your shots do more while they are off guard in an ambush
  spring: 65, // an ambush opens fire by itself when they are this close
  aim: { calm: 1.1, hot: 4.5, trained: 0.7, green: 1.4 }, // how wide your people shoot by themselves: before and after the enemy shoots back
  runHard: 3.4, // how much wider soldiers shoot at someone running
  standOff: [95, 60, 78], // how close each third of a squad comes. Their rifles reach further than a shotgun or a pistol
  carry: 0.75, // speed of someone carrying a person who is down
  scatter: 1.6, // seconds soldiers caught in an ambush spend getting to cover before they shoot back
  slip: [1.3, 0.75], // how well soldiers keep sight of people breaking away, in the open and in the woods (1.7 otherwise)
  leash: 150, // how far from where the fight began they will chase you. They fear a second ambush
  chase: 0.95, // how fast soldiers in armor move in a fight, against your walk of 1 and run of 1.5
  pinned: 1.6, // seconds a soldier keeps their head down after a near miss
  callAfter: [9, 14], // seconds into a fight before their radio operator gets a call for help out
  helpAfter: [35, 55], // seconds from that call until more soldiers arrive
  helpSize: [4, 6],
  helpTruck: 0.7, // chance that they come in a truck, where a road is close
  strip: 3, // seconds to search one body
  see: [185, 72], // how far a soldier spots you in the open and in the woods, before stealth, light and night
  downTime: 40,
  foeFire: 5, // downTime: seconds to reach someone who is down. foeFire: how many soldiers shoot at once
};
// Shooting on foot. spread in radians, cd and reload in seconds, range in metres
// pen: the share of its damage that gets through a plate
const GUNS = {
  ar15: { pen: 0.45, dmg: 40, range: 150, cd: 0.14, mag: 30, reload: 2.2, spread: 0.026, auto: true },
  ak: { pen: 0.45, dmg: 42, range: 145, cd: 0.15, mag: 30, reload: 2.4, spread: 0.022, auto: true },
  rifle: { pen: 0.5, dmg: 95, range: 190, cd: 1.2, mag: 5, reload: 2.8, spread: 0.007 },
  shotgun: { pen: 0.15, dmg: 17, pellets: 8, range: 62, cd: 0.8, mag: 5, reload: 3, spread: 0.1 },
  pistol: { pen: 0.15, dmg: 34, range: 85, cd: 0.26, mag: 12, reload: 1.6, spread: 0.036 },
  foe: { pen: 0.4, dmg: 26, range: 155, cd: 0.7, mag: 30, reload: 2.4, spread: 0.024 },
};
// Body armor, kept simple. Where a bullet lands: head, a plate, or an arm or leg. A plate wears out as it is hit
const ARMOR = { head: 0.1, plate: 0.6, headDmg: 2.4, limbDmg: 0.7, wear: 0.4, found: 70 }; // found: what is left in a vest taken from a body
// The armies. armor: how much their plates can take. power: what one soldier is worth against strength() in sim.js
const TROOPS = {
  coalition: { name: 'coalition', armor: 100, power: 1.5, look: 'foe' },
  un: { name: 'UN', armor: 120, power: 1.6, look: 'un' }, // none in the valley yet: give a patrol army: 'un'
};
// ambush: how much more a group is worth when it shoots first from hiding. good and even: strength against theirs
const ODDS = { ambush: 2.2, good: 1.3, even: 0.85, words: { good: 'Good odds', even: 'Even odds', bad: 'Bad odds' } };
// What a dead soldier may be carrying, as chances
const LOOT = { ammo: 0.5, meds: 0.3, food: 0.4, uni: 0.5, vestMin: 30 };
const GEAR = {
  vest: { name: 'plate vest', many: 'plate vests', load: 2 },
  uni: { name: 'uniform', many: 'uniforms', load: 1 },
  ak: { name: 'captured rifle', many: 'captured rifles', load: 1 },
  ar15: { name: 'AR-15', many: 'AR-15s', load: 1 },
  rifle: { name: 'hunting rifle', many: 'hunting rifles', load: 1 },
  shotgun: { name: 'shotgun', many: 'shotguns', load: 1 },
  pistol: { name: 'pistol', many: 'pistols', load: 0 },
};
// A captured truck. load: how much more the group can carry. range: metres of fuel. seen: easier to spot
const TRUCK = { load: 40, range: 30000, seen: 1.7, stay: 600 }; // stay: minutes before an abandoned one is towed away
// What the team does with its weapons when you are not firing for them, and how it moves
const RULES = {
  stealth: { name: 'Stealth', gait: 'hidden', text: 'Slow and low. Nobody fires unless they are seen.' },
  attack: { name: 'Attack', gait: 'careful', text: 'Fire at any soldier in range.' },
  ambush: { name: 'Ambush', gait: 'hidden', text: 'Lie still and hold fire until you shoot or they are close. Then everyone fires at once.' },
};
const RADIO = {
  // MHz, dBm
  frs: { name: 'FRS handheld', mhz: 462.6, hi: 33, lo: 27, rx: -114, drain: 0.8 },
  ham: { name: 'Ham handheld', mhz: 146.5, hi: 37, lo: 27, rx: -119, drain: 1.2 },
  camp: { name: 'Beat-up military set', top: 43 }, // the 20 W setting works only once it is repaired
  scanner: { name: 'Scanner', mhz: 153, rx: -119, drain: 0.6 },
};
const LP_RX = -125,
  LP_ANT = 9,
  ENEMY_TX = 40;
const PEOPLE = [
  { id: 'ruth', name: 'Ruth Calloway', skill: 'scout', weapon: 'rifle', kit: 'Binoculars, snares', bio: 'Hunting guide. Knows every hollow on the west side.' },
  { id: 'dean', name: 'Dean Marsh', skill: 'soldier', weapon: 'ar15', kit: 'Field dressing, wire cutters', bio: 'Infantry, two tours. Sleeps badly.' },
  { id: 'eli', name: 'Eli Stroud', skill: 'engineer', weapon: 'shotgun', kit: 'Tool roll, wire, tape', bio: 'Kept the county school buses running.' },
  { id: 'nora', name: 'Nora Voss', skill: 'medic', weapon: 'pistol', kit: 'Trauma bag', bio: 'Emergency room nurse from Roanoke.' },
  {
    id: 'june',
    name: 'June Ashby',
    skill: 'radio operator',
    weapon: 'pistol',
    kit: 'Wire antenna, Morse key',
    bio: 'Ham licence at eleven. Fast with a Morse key.',
  },
  { id: 'sam', name: 'Sam Okafor', skill: 'cryptographer', weapon: 'rifle', kit: 'Notebooks, code wheel', bio: 'Taught mathematics. Does crosswords in pen.' },
];
// fire: strength in a fight. noise: how far away a patrol will hear it, in metres
const WEAPONS = {
  ar15: { name: 'AR-15', fire: 1.6, noise: 2600, rounds: 90, use: 30 },
  ak: { name: 'Captured rifle', fire: 1.2, noise: 2600, rounds: 60, use: 25 },
  rifle: { name: 'Hunting rifle', fire: 1, noise: 3000, rounds: 24, use: 6 },
  shotgun: { name: 'Shotgun', fire: 1.1, noise: 2200, rounds: 20, use: 6 },
  pistol: { name: 'Pistol', fire: 0.55, noise: 1300, rounds: 30, use: 12 },
};
// How people cross the ground. speed and seen are multipliers
const TRAVEL = {
  fast: { name: 'Fast', text: 'Roads and open ground. Quick and easy to spot.', speed: 1.25, seen: 1.4, word: 'FAST' },
  careful: { name: 'Careful', text: 'The easiest way on foot.', speed: 1, seen: 1, word: '' },
  hidden: { name: 'Hidden', text: 'Keeps to the woods and off the roads. Slow, hard to see.', speed: 0.68, seen: 0.55, word: 'HIDDEN' },
  drive: { name: 'Truck', text: 'By road. Fast, loud and easy to spot.', speed: 5, seen: 1.7, word: '' },
};
const NAMES = [
  'Abel Pruitt',
  'Tess Mabry',
  'Cole Hatfield',
  'Lena Sizemore',
  'Otis Farley',
  'Marta Quinn',
  'Jesse Combs',
  'Ivy Landry',
  'Hank Dellinger',
  'Rosa Tackett',
  'Wes Mullins',
  'Clara Boggs',
  'Amos Reed',
  'Dottie Sykes',
  'Luis Ortega',
  'Faye Collier',
  'Grady Nance',
  'Hope Vance',
  'Virgil Stamper',
  'June Lee Ratliff',
  'Pete Kowalski',
  'Sadie Holt',
  'Ben Whitaker',
  'Nell Caudill',
  'Roy Estep',
  'Opal Justice',
];
const SKILL = {
  scout: 'Sees further, is harder to see, and files better reports',
  soldier: 'Steadier in a fight and at sabotage',
  engineer: 'Builds with fewer parts; good at sabotage',
  medic: 'Treats wounds in the field and heals people faster',
  'radio operator': 'Sends Morse from the tent; strings a wire antenna when stopped, which reaches further',
  cryptographer: 'Tests your codes and works on intercepts faster',
};
// dr: metres east (+) or west (-) of the river at that point
const PLACE_DEFS = [
  { id: 'HARLOW', name: 'Harlow', kind: 'town', y: 1150, dr: 430, n: 11, church: true },
  { id: 'PINEFORK', name: 'Pine Fork', kind: 'town', y: 6900, dr: -460, n: 9, church: false },
  { id: 'CUTLER', name: 'Cutler', kind: 'town', y: 5150, dr: -430, n: 5, church: true },
  { id: 'LAUREL', name: 'Laurel Camp', kind: 'town', y: 2900, dr: 1250, n: 4, church: false },
  { id: 'BRIDGE', name: 'Narrows Bridge', kind: 'checkpoint', y: 4180, dr: 90, n: 2 },
  { id: 'SCHOOL', name: 'County School', kind: 'loot', y: 2250, dr: 520, n: 1, loot: { food: 7, batt: 1, parts: 1 } },
  { id: 'CLINIC', name: 'Valley Clinic', kind: 'loot', y: 5700, dr: 420, n: 1, loot: { meds: 5, batt: 1 } },
  { id: 'STORE', name: 'Dollar Store', kind: 'loot', y: 3300, dr: 430, n: 1, loot: { food: 10, batt: 3, ammo: 2 } },
  { id: 'GARAGE', name: 'Tate Garage', kind: 'loot', y: 4950, dr: 380, n: 1, loot: { parts: 6, batt: 2 } },
  { id: 'HAMSHACK', name: 'Ham Shack', kind: 'loot', y: 2500, dr: -900, n: 1, loot: { parts: 4, batt: 2, ham: 1, scanner: 1 } },
  { id: 'FARM', name: 'Miller Farm', kind: 'loot', y: 3750, dr: -640, n: 2, loot: { food: 9, parts: 1, ammo: 1 } },
  { id: 'ORCHARD', name: 'Orchard', kind: 'loot', y: 5500, dr: -900, n: 1, loot: { food: 8 } },
  { id: 'SAWMILL', name: 'Sawmill', kind: 'loot', y: 1750, dr: -520, n: 2, loot: { parts: 5, food: 1 } },
  { id: 'QUARRY', name: 'Quarry', kind: 'loot', y: 6300, dr: 1000, n: 1, loot: { parts: 3, batt: 2 } },
  { id: 'STATION', name: 'Fire Station', kind: 'loot', y: 7300, dr: 480, n: 1, loot: { meds: 2, batt: 3, frs: 1, food: 3 } },
  { id: 'CONVOY', name: 'Wrecked Convoy', kind: 'loot', y: 4700, dr: 1150, n: 0, loot: { batt: 4, parts: 3, food: 3, meds: 1, ammo: 4 } },
  { id: 'TOWER', name: 'Fire Tower', kind: 'peak', y: 4150, dr: -1850, n: 0, loot: { parts: 2, batt: 1 } },
  { id: 'EASTTOP', name: 'Bald Knob', kind: 'peak', y: 4300, dr: 1900, n: 0 },
];
const LP_SPOTS = [
  { y: 2350, dr: 1650 },
  { y: 1500, dr: -1700 },
  { y: 5750, dr: 1650 },
  { y: 6000, dr: -1750 },
];
const CONTACT_DEFS = [
  { id: 'MERCER', voice: 'Mercer', who: 'a man with a slow drawl', place: 'HARLOW', freq: 146.52 },
  { id: 'DOC', voice: 'Doc Abel', who: 'an older woman, precise', place: 'PINEFORK', freq: 146.55 },
  { id: 'WREN', voice: 'Wren', who: 'young, talks fast', place: 'QUARRY', freq: 147.09 },
];
// Costs in parts and batteries
const BUILDS = {
  set: { name: 'Repair the military set', parts: 4, batt: 0, text: 'Brings back its 20 W setting. Reaches much further, and so does the risk.' },
  mast: { name: 'Raised antenna', parts: 4, batt: 0, text: 'Lifts the camp antenna to 10 m. Reaches further both ways.' },
  yagi: { name: 'Directional antenna', parts: 3, batt: 0, text: 'Pushes signal one way and hides it from the others. Sharper bearings.' },
  repeater: { name: 'Repeater', parts: 6, batt: 2, text: 'Carry it to high ground and it links everyone who can reach it.' },
  ham: { name: 'Repair a ham handheld', parts: 5, batt: 1, text: 'One more radio for a team or a settlement.' },
};
// The colour beside each name in the lists
const SHIRT = {
  scout: '#4f7a3a',
  soldier: '#5a5f3c',
  engineer: '#c98a1e',
  medic: '#e9e6dc',
  'radio operator': '#2f6fa8',
  cryptographer: '#7a4f91',
  volunteer: '#8b8578',
  foe: '#7e2f28',
};
