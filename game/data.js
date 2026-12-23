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
// Channels, listening and tricks on the air. Times in minutes unless it says otherwise
const ONAIR = {
  search: 20, // seconds on a new channel that give each enemy post a 63% chance of stumbling on it
  book: 4, // how many future keys the key list holds
  listen: 360, // how long someone told to listen stays at it
  earErr: 1.4, // how much rougher a bearing is from a handheld than from camp
  cross: 14, // degrees apart two bearings must be to give a place
  downFor: 2880, // how long your people assume a burned post stays deaf
  decoy: { life: 2880, every: [150, 330], sec: [20, 45], place: 25, found: 0.03 }, // found: chance a minute that soldiers standing next to it notice
  acted: 2, // how many times you can use what you read to hurt them before they change codes
  rekey: [120, 420],
  escape: 0.35, // chance that a captured person gets away instead of being made to talk
  baited: 0.75, // chance that they use someone who talked to call you
  callAfter: [120, 480],
  callFor: 240, // how long the caller stays on the channel
  slip: 0.25, // chance that someone who really got away forgets the safe word until asked
  wait: 1440, // how long they wait at the meeting place before walking home alone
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
  shockGuns: [0.52, 0.13], // that time is multiplied by the first number, plus the second for each of you shooting: more guns, longer shock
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
  m4: { ammo: 'r556', range: 150, cd: 0.13, mag: 30, reload: 2.2, spread: 0.024, auto: true },
  rpk: { ammo: 'r762', range: 160, cd: 0.12, mag: 75, reload: 4, spread: 0.03, auto: true, slow: 0.9, pins: true },
  pkm: { ammo: 'r54', range: 170, cd: 0.1, mag: 100, reload: 7, spread: 0.04, auto: true, slow: 0.8, pins: true },
  m249: { ammo: 'r556', range: 160, cd: 0.08, mag: 100, reload: 6, spread: 0.034, auto: true, slow: 0.85, pins: true },
  m110: { ammo: 'r308', range: 220, cd: 0.4, mag: 20, reload: 2.5, spread: 0.007 },
  svd: { ammo: 'r54', range: 230, cd: 0.5, mag: 10, reload: 2.8, spread: 0.008 },
};
// The same guns in soldiers' hands: how fast and how well they shoot with them. slow: walking speed with it. tripod: comes on a truck and is fired from beside it. Nobody can carry it off. pins: rounds passing close spoil the other side's aim
const FOE_GUNS = {
  ak: { range: 155, cd: 0.7, spread: 0.063 },
  m4: { range: 160, cd: 0.7, spread: 0.06 },
  rpk: { range: 170, cd: 0.32, spread: 0.085 },
  pkm: { range: 190, cd: 0.28, mag: 60, spread: 0.08 },
  svd: { range: 240, cd: 2.4, spread: 0.034 },
  m249: { range: 175, cd: 0.28, mag: 80, spread: 0.08 },
  m110: { range: 235, cd: 2.1, spread: 0.032 },
  dshk: { ammo: 'bmg', range: 260, cd: 0.45, mag: 50, reload: 8, spread: 0.06, pins: true, tripod: true },
  m2: { ammo: 'bmg', range: 260, cd: 0.4, mag: 100, reload: 8, spread: 0.055, pins: true, tripod: true },
  shotgun: { cd: 1.5, spread: 0.09 },
  pistol: { cd: 0.9, spread: 0.07 },
};
for (const k in FOE_GUNS) FOE_GUNS[k] = { ...GUNS[k], ...FOE_GUNS[k] };
// What soldiers do. gun: what they carry, unless their army has another. power: against an ordinary soldier. want: how many metres closer they seem when your people choose whom to shoot
// stand: how far off they keep. mark: the word over their head once you are close enough to tell
const ROLES = {
  rifle: { name: 'rifleman', gun: 'ak', power: 1, want: 0 },
  radio: { name: 'radio operator', gun: 'ak', power: 1, want: 60, mark: 'radio' },
  leader: { name: 'squad leader', gun: 'ak', side: 'pistol', power: 1.1, want: 35, mark: 'leader' },
  gunner: { name: 'machine gunner', gun: 'pkm', power: 1.6, want: 45, stand: 110, mark: 'machine gun' },
  rpk: { name: 'light machine gunner', gun: 'rpk', power: 1.4, want: 45, stand: 95, mark: 'machine gun' },
  heavy: { name: 'heavy machine gunner', gun: 'dshk', power: 2, want: 50, mark: 'heavy gun' }, // only in a patrol with a truck
  marksman: { name: 'marksman', gun: 'svd', power: 1.4, want: 20, stand: 150, mark: 'marksman' },
  medic: { name: 'medic', gun: 'ak', power: 1, want: 10, mark: 'medic' },
  riot: { name: 'officer with a shotgun', gun: 'shotgun', power: 1, want: 0 }, // police
};
// leaderless: seconds a squad hesitates when its leader falls. quit: the share left when a squad pulls back, with a leader and without. dress: seconds a medic needs for a wound
const SQUAD = { leaderless: [0.8, 1.8], quit: [0.34, 0.4], dress: 4, eyes: 1.2, setUp: 4 }; // eyes: how much further a marksman sees. setUp: seconds to get a tripod gun ready
// The armies. squad: who a patrol is made of, in order; one is picked for each patrol from its special list. A patrol with a truck also has a heavy gunner. lv: the NIJ level of their body armor, from NIJ below. power: what one soldier is worth against strength() in sim.js
const TROOPS = {
  coalition: {
    name: 'coalition',
    lv: 4,
    power: 1.5,
    look: 'foe',
    squad: ['radio', 'rifle', 'leader', 'special', 'rifle', 'medic', 'rifle', 'rifle'],
    special: ['gunner', 'rpk', 'marksman'],
  },
  un: {
    name: 'UN',
    lv: 3,
    power: 1.6,
    look: 'un',
    guns: { ak: 'm4', pkm: 'm249', svd: 'm110', dshk: 'm2' },
    squad: ['radio', 'rifle', 'leader', 'special', 'rifle', 'medic', 'rifle', 'rifle'],
    special: ['gunner', 'marksman'],
  }, // none in the valley yet: give a patrol army: 'un'
  police: {
    name: 'police',
    lv: 2,
    power: 1.1,
    look: 'police',
    guns: { ak: 'pistol' },
    squad: ['radio', 'riot', 'leader', 'rifle', 'riot', 'rifle'],
    special: ['riot'],
  }, // none in the valley yet either
};
// ambush: how much more a group is worth when it shoots first from hiding. good and even: strength against theirs
const ODDS = { ambush: 2.2, good: 1.3, even: 0.85, words: { good: 'Good odds', even: 'Even odds', bad: 'Bad odds' } };
// What a dead soldier may be carrying, as chances. Their weapon is always there. kit: medicine on a medic. vestMin: the least a vest must have left to be worth taking. vest, vestLv: what one from the camp store is like
const LOOT = { ammo: 0.5, meds: 0.2, kit: 2, food: 0.4, uni: 0.5, vestMin: 30, vest: 70, vestLv: 4 };
const GEAR = {
  vest: { name: 'plate vest', many: 'plate vests', load: 2 },
  uni: { name: 'uniform', many: 'uniforms', load: 1 },
  ak: { name: 'AK rifle', many: 'AK rifles', load: 1 },
  m4: { name: 'M4', many: 'M4s', load: 1 },
  rpk: { name: 'RPK', many: 'RPKs', load: 2 },
  pkm: { name: 'PKM', many: 'PKMs', load: 4 },
  m249: { name: 'M249', many: 'M249s', load: 3 },
  m110: { name: 'M110', many: 'M110s', load: 1 },
  svd: { name: 'SVD Dragunov', many: 'SVD Dragunovs', load: 1 },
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
    id: 'jude',
    name: 'Jude Ashby',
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
  ak: { name: 'AK rifle', fire: 1.2, noise: 2600, rounds: 60, use: 25 },
  m4: { name: 'M4', fire: 1.6, noise: 2600, rounds: 90, use: 30 },
  rpk: { name: 'RPK machine gun', fire: 1.7, noise: 2800, rounds: 150, use: 50 },
  pkm: { name: 'PKM machine gun', fire: 2, noise: 3200, rounds: 100, use: 60 },
  m249: { name: 'M249 machine gun', fire: 1.9, noise: 2800, rounds: 200, use: 60 },
  m110: { name: 'M110 scoped rifle', fire: 1.5, noise: 2900, rounds: 40, use: 8 },
  svd: { name: 'SVD Dragunov', fire: 1.5, noise: 3000, rounds: 30, use: 8 },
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
// Living in the woods. One food feeds one person for one day, and weighs as much as one battery, medicine or part
const SUPPLY = {
  kit: { food: 1, batt: 0, meds: 0, ammo: 0 }, // what a group packs unless told otherwise. food is days for each person
  ample: 99,
  reach: 150, // metres; how close a cache has to be for people to live off it
  swap: 3, // percent left when a flat radio battery is changed
  warn: 0.5, // days left when they call for more
  weak: 0.12, // speed lost for each day without food, up to four
  collapse: 4, // days without food before someone is as good as wounded
  looted: 0.12, // chance a day that someone else goes through a place and takes half
  work: { forage: 300, stash: 20, fetch: 15, resupply: 15 }, // minutes
  look: 90, // minutes spent looking for someone who is not where they were
  // food for each person in five hours; left: what the same ground gives next time, area: how far that goes, back: minutes to recover
  forage: { scout: 4, other: 1.6, open: 0.4, night: 0.4, left: 0.4, area: 600, back: 5760 },
  found: { near: 70, rate: 0.004 }, // how close a patrol must pass a cache, and the chance a minute that it is found
  // without a fire people eat more and heal slower at night; with one, patrols notice the camp from further away
  cold: { eat: 1.25, heal: 0.5, glow: 1.6 },
  solar: { day: 1, sky: [0.25, 1] }, // batteries on a clear day, and what the weather leaves of it
  cells: 2, // batteries rebuilt at a time
  // the beat-up military set, in percent. wear a day by power setting; below low it loses loss decibels
  set: { start: 70, low: 30, loss: 6, fixed: 80, wear: { lo: 7, hi: 10, top: 16 } },
};
const BUILDS = {
  set: { name: 'Repair the military set', parts: 4, batt: 0, text: 'Brings back its 20 W setting. Reaches much further, and so does the risk.' },
  mast: { name: 'Raised antenna', parts: 4, batt: 0, text: 'Lifts the camp antenna to 10 m. Reaches further both ways.' },
  yagi: { name: 'Directional antenna', parts: 3, batt: 0, text: 'Pushes signal one way and hides it from the others. Sharper bearings.' },
  repeater: { name: 'Repeater', parts: 6, batt: 2, text: 'Carry it to high ground and it links everyone who can reach it.' },
  decoy: {
    name: 'Decoy transmitter',
    parts: 3,
    batt: 1,
    text: 'Leave it far from camp. For two days it sends noise that sounds like us, and draws patrols to it.',
  },
  ham: { name: 'Repair a ham handheld', parts: 5, batt: 1, text: 'One more radio for a team or a settlement.' },
  service: { name: 'Service the military set', parts: 1, batt: 0, time: 60, text: 'It wears out as it is used. Neglect it and it reaches less, then dies.' },
  cells: { name: 'Rebuild batteries', parts: 3, batt: 0, text: 'Two good batteries out of dead ones.' },
  stove: { name: 'Hidden stove', parts: 3, batt: 0, text: 'Warm nights with no light and little smoke. Has to be left behind if the camp moves.' },
  solar: { name: 'Solar panel', parts: 5, batt: 0, text: 'Up to one battery a day, less under cloud.' },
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
