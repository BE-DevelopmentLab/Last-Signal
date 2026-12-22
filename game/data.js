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
// How patrols think. Times in minutes, distances in metres. alert runs from 0 to 100 over the whole valley
const ENEMY = {
  up: { seen: 6, kill: 5, lost: 15, post: 20 }, // what raises alert: seeing you, each soldier lost, a patrol wiped out, a post burned
  calm: 14, // alert lost in a quiet day
  block0: 20, // alert from which a second patrol closes the road ahead of you
  dogs: 45, // alert from which one patrol has a tracking dog, and they walk as fast by night as by day
  allOut: 70, // alert from which a raid brings all three patrols, not two
  dogStay: 1440,
  rest: [20, 90], // at each stop of a round
  weak: 3, // a patrol smaller than this goes back for replacements
  missed: [120, 240], // before the others look for a patrol that stopped answering
  deaf: 2, // how much slower orders arrive with every listening post burned
  block: [180, 300],
  blockReach: 3500,
  spread: 2, // how far a search after a chase widens, against where it starts
  recall: 5760, // how long they remember where they saw you
  wait: 0.35, // chance, each time a patrol sets out, that it lies in wait where you were seen twice
  // tracks
  step: 90, // between marks
  tidy: 300, // your people leave none this close to camp
  fade: 480, // how long tracks can be followed
  eye: 45,
  nose: 130, // how close a patrol, or its dog, must pass
  notice: 0.12, // chance a minute of seeing tracks they are standing on
  slip: 0.025, // chance at each mark of losing them
  water: 0.75, // the same where you crossed water
  again: 180, // before the same patrol follows tracks again
  climb: 0.08, // chance that the next stop is a hilltop, where repeaters stand
  // raids
  plan: 0.65, // share of TUNE.raidDelay before they start to gather
  gather: 850, // how far from camp they form up
  hold: [60, 110], // how long they wait there
  lookout: 0.03, // chance a minute that someone at camp sees them
  // reprisals
  blame: 2600, // the nearest town this close to an attack pays for it
  sweepAfter: [120, 300],
  sweep: [240, 400],
  sweepTrust: 15,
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
  shock: [2.6, 4.2], // seconds before soldiers caught in an ambush shoot back
  shockGuns: [0.65, 0.11], // that time is multiplied by the first number, plus the second for each of you shooting: more guns, longer shock
  spring: 65, // an ambush opens fire by itself when they are this close
  aim: { calm: 0.95, hot: 4.8, trained: 0.9, green: 1.4 }, // how wide your people shoot by themselves: before and after the enemy shoots back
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
// ammo: the round it fires, from AMMO below. range: how far your people will shoot by themselves; the bullet itself flies on
const GUNS = {
  ar15: { ammo: 'r556', range: 150, cd: 0.14, mag: 30, reload: 2.2, spread: 0.026, auto: true },
  ak: { ammo: 'r762', range: 145, cd: 0.15, mag: 30, reload: 2.4, spread: 0.022, auto: true },
  rifle: { ammo: 'r3006', range: 190, cd: 1.2, mag: 5, reload: 2.8, spread: 0.007 },
  shotgun: { ammo: 'b00', pellets: 9, range: 62, cd: 0.8, mag: 5, reload: 3, spread: 0.07 },
  pistol: { ammo: 'p9', range: 85, cd: 0.26, mag: 12, reload: 1.6, spread: 0.028 },
  foe: { ammo: 'r762', range: 155, cd: 0.7, mag: 30, reload: 2.4, spread: 0.063 },
};
// The armies. lv: the NIJ level of their body armor, from NIJ below. power: what one soldier is worth against strength() in sim.js
const TROOPS = {
  coalition: { name: 'coalition', lv: 4, power: 1.5, look: 'foe' },
  un: { name: 'UN', lv: 3, power: 1.6, look: 'un' }, // none in the valley yet: give a patrol army: 'un'
  police: { name: 'police', lv: 2, power: 1.1, look: 'foe' }, // none in the valley yet either
};
// ambush: how much more a group is worth when it shoots first from hiding. good and even: strength against theirs
const ODDS = { ambush: 2.2, good: 1.3, even: 0.85, words: { good: 'Good odds', even: 'Even odds', bad: 'Bad odds' } };
// What a dead soldier may be carrying, as chances. vestMin: the least a vest must have left to be worth taking. vest, vestLv: what one from the camp store is like
const LOOT = { ammo: 0.5, meds: 0.3, food: 0.4, uni: 0.5, vestMin: 30, vest: 70, vestLv: 4 };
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
// ---- Ballistics ----
const BODY = { scale: 7.2, reach: 450, dress: 5, spill: 25 }; // scale: people and vehicles are drawn this much larger than life. reach: metres a bullet is followed for.
// dress: seconds to dress a wound oneself, standing still. spill: soldiers who would bleed out within this many seconds are lost to a patrol that pulls back
// One entry for each round. gr: bullet weight in grains. fps: speed at the muzzle. bc: G1 ballistic coefficient. zero: metres at which the sights
// are true: 100 for rifles and 25 for pistols (Brad). sight: metres from bore to sights. cls: the armor level needed to stop it (2 handgun and shot, 3 rifle, 4 .30-06, 5 nothing stops it). crack: how hard it is on a ceramic plate
const AMMO = {
  r3006: { name: '.30-06', gr: 150, fps: 2910, bc: 0.319, zero: 100, sight: 0.038, cls: 4, crack: 1 },
  r308: { name: '.308', gr: 150, fps: 2900, bc: 0.398, zero: 100, sight: 0.038, cls: 3, crack: 1 },
  r556: { name: '5.56', gr: 55, fps: 3240, bc: 0.243, zero: 100, sight: 0.065, cls: 3, crack: 1 },
  r762: { name: '7.62x39', gr: 123, fps: 2350, bc: 0.275, zero: 100, sight: 0.05, cls: 3, crack: 1 },
  r54: { name: '7.62x54R', gr: 180, fps: 2579, bc: 0.506, zero: 100, sight: 0.038, cls: 3, crack: 1 },
  bmg: { name: '.50 BMG', gr: 660, fps: 2950, bc: 0.701, zero: 100, sight: 0.065, cls: 5, crack: 1 },
  p9: { name: '9mm', gr: 124, fps: 1165, bc: 0.165, zero: 25, sight: 0.015, cls: 2, crack: 0.15 },
  b00: { name: '00 buckshot', gr: 53.8, fps: 1325, bc: 0.047, zero: 25, sight: 0.015, cls: 2, crack: 0.15 },
};
// Body armor by NIJ level. A plate covers the chest, front and back only; soft armor wraps round. joules: how much it can soak up before it is beaten
const NIJ = {
  2: { name: 'Level II soft vest', short: 'II', plate: false, joules: 6000 },
  3: { name: 'Level III ceramic plates', short: 'III', plate: true, joules: 10000 },
  4: { name: 'Level IV ceramic plates', short: 'IV', plate: true, joules: 12000 },
};
// What a hit does. hurt: hp lost for each square root of a joule. bleed: hp a second for each hp of damage, until someone dresses it
const WOUND = {
  head: { name: 'head', fatal: true },
  heart: { name: 'heart', fatal: true },
  chest: { name: 'chest', hurt: 1.25, bleed: 0.022 },
  belly: { name: 'stomach', hurt: 1.1, bleed: 0.014 },
  arm: { name: 'arm', hurt: 0.45, limb: true },
  leg: { name: 'leg', hurt: 0.6, limb: true },
  blunt: 0.11, // hurt through armor that held
  limbFloor: 15, // hits to arms and legs alone never take anyone below this
};
// The share of its speed a bullet keeps after going through. 0 stops it
const COVER = {
  // heavy is .50 BMG. Only thick trees, sandbags, brick and steel stop it (Brad)
  door: { heavy: 0.98, rifle: 0.88, small: 0.7 }, // car doors, glass and seats
  wood: { heavy: 0.95, rifle: 0.8, small: 0.5 }, // both walls of a frame house or barn
  tree: { heavy: 0.8, rifle: 0, small: 0 }, // a trunk up to THICK
  engine: { heavy: 0.5, rifle: 0, small: 0 },
  hard: { heavy: 0, rifle: 0, small: 0 }, // thick trees, sandbags, brick, stone and steel
};
const THICK = 1.4; // trunk radius in map metres from which a tree is thick: 40 cm through at life size
const BAGS = { r: 47, from: 1.02, to: 3.35, top: 0.5 }; // the sandbags round a listening post, as drawn by postSite: an arc, and its height in real metres
const AIM = { chest: 1.27, head: 1.6 }; // height in metres that people aim at
// How far out people are when they judge the distance, as a share of it. The drop they allow for is wrong by as much
const JUDGE = { scout: 0.05, soldier: 0.06, other: 0.14, green: 0.24, foe: 0.1 };
