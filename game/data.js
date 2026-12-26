// Every name and starting number in one place, so they can be changed before launch.
const FACTION = {
  // the design calls for renameable factions: change them here
  name: 'North Korean',
  short: 'NK',
  adj: 'North Korean',
  patrol: ['JADE', 'IRON', 'PINE', 'OPAL'], // one based at the bridge, two at the listening posts, one at the truck stop
};
// The story opens on October 25, 2030. At Flag Pond the sun is then up from 07:50 to 18:43 daylight time, with half an hour of twilight on either side
const DATE = { y: 2030, m: 9, d: 25 }; // m counts from 0
const SUN = { first: 7.4, last: 19.15, noon: 13.27, lat: 36, decl: -12.3 }; // first and last light and noon, in hours. decl: how far south the sun stands
const TUNE = {
  minPerSec: 2.4, // one game day lasts 10 real minutes at 1x
  walk: 67, // metres a minute on a road (4 km/h): soldiers, and what cars and trucks are measured against
  ours: 77, // the same for your own people, who go a little quicker (4.6 km/h)
  voiceRate: 60,
  morseRate: 100,
  plainRate: 700, // letters a minute
  foodPerPerson: 1,
  startFood: 15,
  startBatt: 9,
  startParts: 3,
  startMeds: 2,
  startAmmo: 8,
  followers: 4, // how many volunteers each of your six can lead (a soldier leads two more)
  campSee: 115, // how close a patrol must pass to notice the camp
  raidDelay: [360, 600], // minutes between being found and the raid
  react: [20, 60], // minutes before a patrol moves on a radio fix
  breakDelay: [90, 300], // analyst backlog before a solved code is put to use
  solveEvery: 120, // how often the enemy works on its pile
  claimRadius: 420,
};
// Seeing, hiding, being chased and reports. Distances in map metres
const STEALTH = {
  brush: { lie: 0.4, crawl: 0.6, stand: 0.88, screen: 0.1 }, // in thick brush, how far off you can be seen, as a share: lying still, moving low, upright. screen: taken off for each patch of brush in front of someone who is low
  mapBrush: 0.6, // the same for a group that stops in thick brush, on the map
  hear: { fast: 80, careful: 28, hidden: 9, drive: 170 }, // how far off a standing soldier hears someone moving
  nose: 60, // how close a dog smells you, however well you are hidden
  near: 9, // nobody is hidden closer than this
  // when a patrol half notices something. Seconds
  wary: 0.4, // how sure they must be, 1 being certain, before they stop and look
  slow: 0.1, // how fast they become certain at the very edge of what they can see. It was 0.18
  heard: 0.7, // how sure noise alone can make them
  look: [10, 15],
  lookMost: 28,
  bored: 18,
  vague: 11, // how far off they may be about the place
  line: 19, // metres between soldiers searching in a line
  // being chased on the map
  run: [0.008, 0.02], // chance a minute that they lose people who just keep running, out of their sight: in the open, and added in thick woods
  guess: 100, // how far out they are when they guess where you went
  empty: 0.14, // chance a minute that they give up when they reach that place and you are lying hidden near it
  house: 0.1, // chance a minute of losing them while hidden among friends
  houseReach: 2600,
  houseBlame: 0.35, // chance that soldiers come back and search that town
  cover: { mins: 25, reach: 450, left: 0.25 }, // covering tracks: how long it takes, how far back it reaches, how much is left to find
  // what a look is worth
  farthest: 1500,
  sure: 0.72, // how good a look must be to count soldiers exactly
  miscount: 1, // how far out a count can be, at worst, as a share of them
  letter: [0.62, 0.36], // average view needed for a report graded A, and B
  together: 4320, // minutes within which two sources count as saying the same thing
  old: [2880, 5760], // ages at which a report's number gets one worse
};
// The weather: weather.js. It is late October at 700 to 1,600 metres in the Appalachians. Hours, °F, and shares from 0 to 1. None of the numbers are from Brad
const SKY = {
  first: [18, 50], // hours from midnight of the first day until the first rain
  dry: [26, 72], // and from one rain to the next
  lasts: [3, 11],
  hard: [0.4, 1], // how hard it comes down at its worst
  before: 5, // hours that clouds come in ahead of it
  haze: 0.75, // the most cloud on a dry day
  // some fronts bring snow. odds: for the first front, the second and so on, the last one for all after it. deep: hours of the heaviest snow until it is ankle-deep, as deep as it gets
  // stays: hours until most of it has melted again, in the valley and on the crests. low, high: those two in metres above the sea
  snow: { odds: [0, 0.6, 0.6, 0.5], deep: 5, stays: [26, 80], low: 720, high: 1250, cold: 28, night: 0.5 }, // cold: °F while it falls. night: how much less of it melts in the dark
  dries: 7, // hours until wet ground is mostly dry
  // chance of fog in the morning, after a dry day and after rain. top: how high it reaches, in metres above the sea. The cabin stands at 922, Flag Pond at 698, the ledge above the gap at 1217
  fog: { dry: 0.25, damp: 0.7, top: [840, 990], edge: 70 },
  temp: { mean: 47, off: 5, fall: 0.3, front: 8, swing: 11, rain: 38, floor: 700, lapse: 1.1 }, // fall: a day. front: how much colder behind the rain. lapse: for each 100 m up
  // what it does, at its worst
  sight: { rain: 0.3, snow: 0.4, fog: 0.3 }, // rain, snow: how much shorter anyone sees while it falls. fog: the share that is left
  quiet: 0.5, // how much less far steps, shots and voices carry in heavy rain
  hush: [0.35, 0.15], // and in heavy snow, and over snow that lies
  nose: 0.5, // and how much worse a dog smells
  mud: 0.12, // how much slower everyone walks
  wade: 0.2, // and in ankle-deep snow, away from roads. On roads half of that
  plain: 1, // how much plainer boot prints are in ankle-deep snow
  fills: 0.02, // how fast heavy snow covers prints, a minute
  soft: 0.3, // how much plainer boot prints are in wet ground once the rain has stopped
  wash: 0.027, // how fast heavy rain takes prints away, a minute
  gone: 0.08,
  shade: 0.75, // what clouds take from a solar panel
  forage: 0.35, // and heavy rain from hunting and gathering
  buried: 0.45, // and ankle-deep snow
  indoors: 0.5, // from this much rain or snow neighbors stay in
  lose: { rain: 0.01, snow: 0.015, fog: 0.03 }, // chance a minute, added, that soldiers lose people out of their sight
  // people outdoors get cold: from 0 to 100, faster the colder it feels
  cold: {
    under: 42, // °F, as it feels, below which someone gets colder
    rate: 0.55, // for each degree, an hour
    wet: 18, // how many degrees colder it feels when soaked
    moving: 12, // and warmer on the move
    indoors: 9, // and under a roof without a fire
    roof: 14, // how close to a building they must stop to be in it, in metres
    leaves: 0.6, // how much of the rain comes through thick woods
    soaks: 1.2, // hours of heavy rain until they are wet through
    flakes: 0.3, // how much of that heavy snow does
    dries: 6,
    most: 55, // as cold as anyone gets in dry clothes
    back: 5, // how much they get back in a mild hour
    warms: 25, // and by a stove
    from: 30, // it starts to slow them here
    cost: 0.2, // how much of their strength is gone at 100. Half of that goes from their pace
    say: 50, // they call for shelter
    night: 33, // a night worth a warning
  },
  ahead: 14, // hours that a look at the sky is good for
  news: {
    rain: 'It has begun to rain. Steps carry less far, and tracks wash out.',
    'heavy rain': 'It is raining hard. Nobody hears or sees far, and nobody stays dry.',
    fog: 'Fog lies in the low ground. Down there nobody sees far, soldiers included.',
    snow: 'It has begun to snow. While it falls it covers your tracks. Once it stops, every step shows.',
    'heavy snow': 'It is snowing hard. Nobody sees far, and prints fill in within the hour.',
    clears: 'It has stopped snowing. From now on anyone who crosses open ground leaves a trail a child could follow.',
    stops: 'The rain has stopped. The ground is soft, and boots leave plain prints.',
  },
  // ?weather=rain in the address holds one kind, for a look at it
  force: {
    clear: { snow: 0, lie: 0, crest: 0, rain: 0, cloud: 0.1, fog: 0, wind: 0.2, wet: 0 },
    cloudy: { snow: 0, lie: 0, crest: 0, rain: 0, cloud: 1, fog: 0, wind: 0.4, wet: 0 },
    rain: { snow: 0, lie: 0, crest: 0, rain: 0.5, cloud: 1, fog: 0, wind: 0.4, wet: 1 },
    storm: { snow: 0, lie: 0, crest: 0, rain: 1, cloud: 1, fog: 0, wind: 0.8, wet: 1 },
    fog: { snow: 0, lie: 0, crest: 0, rain: 0, cloud: 0.3, fog: 1, wind: 0.05, wet: 0.4, top: 990 },
    cold: { snow: 0, lie: 0, crest: 0, rain: 0, cloud: 0.05, fog: 0, wind: 0.3, wet: 0 },
    snow: { snow: 0.8, lie: 0.75, crest: 1, rain: 0, cloud: 1, fog: 0, wind: 0.35, wet: 0, temp: 28 },
    white: { snow: 0, lie: 0.9, crest: 1, rain: 0, cloud: 0.1, fog: 0, wind: 0.2, wet: 0, temp: 30 }, // the morning after
  },
};
// Killing without a sound: quiet.js. Distances in map metres, times in real seconds. None of the numbers are from Brad
const QUIET = {
  // which suppressor goes on which weapon. Shotguns and machine guns take none
  fits: { ar15: 'canr', m4: 'canr', ak: 'canr', rifle: 'canr', m110: 'canr', svd: 'canr', pistol: 'canp' },
  // sure: soldiers this close know it for a shot. hint: this close they stop and come to look. far: how far off it is heard on the map, against noise in WEAPONS.
  // flash: how far off the shot gives you away to someone looking (190 for other guns). fall: how close another soldier must be to hear the one who was hit go down
  canr: { sure: 90, hint: 210, far: 700, flash: 110, fall: 22, heat: 8 },
  canp: { sure: 30, hint: 90, far: 200, flash: 60, fall: 22, heat: 2 },
  bow: { sure: 0, hint: 18, far: 0, flash: 0, fall: 18, heat: 0 },
  // from behind. behind: how far round from where they look you must be, in radians. secs: how long it takes, and for a scout or a soldier
  knife: { reach: 9, behind: 1.7, secs: 1.9, skilled: 1.2, fall: 13, gap: 1.9, lay: 1.7 }, // gap: how close behind them. lay: seconds to let the body down and get up, which only shows
  // from the front, with bare hands, on a soldier who has seen you. reach: how close. secs: how long it takes. odds: the chance for an ordinary person,
  // skilled: more for a scout or a soldier, busy: more when they are reloading, in shock, pinned or looking away by more than flank radians, hurt:
  // less when you are wounded, and again with a bad arm. breaks: how far through they tear loose when it fails. blow: what that costs you. stun: seconds
  // you cannot shoot after it. shove: how far you are thrown back. noise: how close other soldiers hear the struggle. fall: as for the knife, once
  // they are down. gap: how close you stand
  // from the front, with a hatchet or an axe, on a soldier who has seen you: it kills. reach: how close. secs: the whole swing. lands: how far through
  // it the blade arrives, or is caught. odds: the chance for an ordinary person. gap: how close you stand. The rest is as for bare hands, in tackle
  hatchet: { reach: 10, secs: 1, lands: 0.55, odds: 0.6, gap: 3.6, noise: 45, fall: 30 },
  fellaxe: { reach: 13, secs: 1.5, lands: 0.6, odds: 0.72, gap: 5, noise: 45, fall: 30 },
  blades: { hatchet: 1, fellaxe: 1 }, // by the woodpile at the beginning
  tackle: {
    reach: 10,
    secs: 1.7,
    odds: 0.5,
    skilled: 0.2,
    busy: 0.2,
    hurt: 0.2,
    flank: 1,
    least: 0.15,
    most: 0.9,
    breaks: 0.55,
    blow: 18,
    stun: 1.6,
    shove: 5,
    noise: 45,
    fall: 30,
    gap: 3.2,
  },
  steps: 0.6, // someone walking hears this much of that
  looks: { day: 170, night: 60, wide: 1.1 }, // how far off, and how far to either side, a soldier sees another one fall
  missed: [18, 35], // before the others notice that someone is gone
  later: [30, 90], // the same in minutes of the game, when you have left by then
  body: { day: 60, night: 24, brush: 0.3 }, // how far off a body is found. brush: the share of it left in thick brush
  keen: 60, // how long they see more after finding one
  land: 26, // how close a round or an arrow must land for them to look there
  arrow: { keep: 0.65, reach: 7 }, // the chance that an arrow can be used again, and how close you must come to pick it up
  second: ['bow', 'pistol'], // what can be carried beside another weapon
  swap: 1.3,
  pins: [45, 60, 75, 90], // the distances marked under the cross when aiming a bow
  start: { bow: 1, arrows: 3 }, // in the camp's stores
  stock: { FARM: { bow: 1, arrows: 2 }, CONVOY: { canr: 1 } },
};
// What you hear on foot (hear.js). It follows the rules above: your own steps are as loud here as soldiers find them
const SOUND = {
  all: 1.3, // how loud everything is
  low: 0.35, // the quieter setting
  speed: 1715, // sound, in map metres a second (343 real metres, 5 to the metre)
  most: 30, // sounds at once
  behind: 0.6, // how much of the high end is left of what is behind you
  wall: 0.5, // how loud something is through a wall
  // vol: how loud next to you. reach: how far off it dies away, in map metres
  steps: { vol: 0.5, reach: 135, run: 1.35, stride: 5.7 }, // soldiers and townspeople. run: how much further running carries
  ours: { vol: 0.62, reach: 70, full: 100 }, // full: loudest when soldiers would hear you from this far
  brush: { vol: 0.5, reach: 110 },
  talk: { vol: 0.32, reach: 230, every: [7, 20] }, // soldiers on the move, in seconds of real time between words
  shout: { vol: 0.6, reach: 620, every: [4, 9] },
  neighbor: { vol: 0.3, reach: 130 },
  bark: { vol: 0.65, reach: 1000, every: [2.5, 7] },
  pant: { vol: 0.3, reach: 95 },
  // recorded shots: how loud each is next to you, how far they carry before they are only a mutter, and how much comes back off the hills
  guns: {
    reach: 1500,
    echo: 0.4,
    pistol: 0.55,
    shotgun: 0.75,
    lever: 0.75,
    ar15: 0.6,
    m4: 0.6,
    ak: 0.65,
    rifle: 0.95,
    m110: 0.75,
    svd: 0.8,
    rpk: 0.75,
    pkm: 0.8,
    m249: 0.7,
    dshk: 1,
    m2: 1,
  },
  boom: { vol: 1.1, reach: 6000 },
  nade: { vol: 0.9, reach: 4200, rate: 1.35 }, // a hand grenade: the same bang, shorter and higher
  fizz: { vol: 0.4, reach: 260 }, // smoke pouring out
  drag: { vol: 0.35, reach: 60 },
  whip: { vol: 0.5, near: 14 }, // near: how close a round must pass
  reload: { vol: 0.35, reach: 90 },
  worked: 0.35, // seconds from a shot to the pump or the bolt
  loop: 8, // seconds a recorded wind, creek or engine runs before it starts over: LOOP in tools/sound/cut.py
  bow: { vol: 0.4, reach: 60 },
  thud: { vol: 0.4, reach: 190, late: true },
  can: { vol: 0.32, reach: 330 }, // a shot through a suppressor
  fall: { vol: 0.5, reach: 200 },
  work: { vol: 0.5, reach: 420 }, // splitting wood, mending a fence
  engine: { vol: 0.5, reach: 1100, idle: 0.35 },
  genset: { vol: 0.28, reach: 520 },
  drone: { vol: 0.5, reach: 900 },
  // all round you
  wind: 0.11,
  rustle: 0.075,
  creek: { vol: 0.24, reach: 330 },
  crickets: 0.05,
  rain: 0.2, // in the worst of it
  thunder: 0.5,
  fire: { vol: 0.2, reach: 170 },
  call: { vol: 0.13, every: [10, 34] }, // crows and chickadees by day, owls by night
  spooked: 45, // seconds that birds and crickets stay silent after a shot or an explosion
  inside: 0.3, // how much of the outdoors comes through the walls
  map: 0.4, // and how much is heard over the map
};
// The five objectives of this map. Places are ids from PLACE_DEFS. Times in minutes, distances in metres
const GOALS = {
  town: 'FLAGPOND',
  stop: 'TRUCKSTOP',
  gap: 'GAP',
  hours: 72, // of overwatch that must be reported to camp, in all
  check: 360, // between calls from whoever is watching
  pack: { food: 4, batt: 2 }, // the least that people sent from camp to keep watch take along: days of food each, and batteries
  near: 1600, // how close to the gap a repeater counts
  repLife: 7200, // how long a repeater runs on one battery
  smash: 0.012, // chance a minute that soldiers standing by a hidden repeater notice it
  hungry: 0.5, // how much of the time someone unfed really watches
  ridge: { day: 0.2, most: 0.6 }, // chance a day that a patrol is sent to walk the ridge: this much more for each day in the same hide, up to most
  caught: { within: 140, chance: 0.6 }, // a patrol this close when it sees a watcher takes each person there, this often
  notice: 0.012, // chance a minute that a sentry spots someone close by
  search: 180, // how long looking for signs takes
  find: 0.65, // chance that it turns one up
  locals: { who: ['emily', 'derek'], find: 0.25, trust: 10, talk: 0.3 }, // they know people here (Brad). More signs, more trust at the first meeting, and talk is multiplied by this
  enough: 2, // signs, or trust, before someone in town says where the resistance meets
  trust: 40,
  talk: 0.15, // chance, by day, that someone tells the soldiers who was asking
  // what each of the resistance's SIGNS in world.js looks like to someone who finds it
  signs: {
    CHALK: 'A chalk mark on the tobacco barn, low down and fresh. Someone redraws it.',
    CACHE: 'A cache behind a farmhouse: tins, bandages and a box of rifle rounds, all dusted off.',
    ANTENNA: 'A wire antenna behind a trailer, covered and painted to match. Somebody here is listening.',
  },
};
// The people of the valley. Times in minutes, chances from 0 to 1, trust and mood from 0 to 100. The rules are in folk.js
const FOLK = {
  town: {
    ask: 0.25, // chance each morning that a town which knows you needs something
    wait: 4320, // how long it waits for it
    met: 30, // extra trust for bringing all of it
    failed: 8, // trust lost for leaving a town waiting
    fade: 2, // trust lost each day that nobody visits, after fadeAfter, down to fadeTo
    fadeAfter: 5760,
    fadeTo: 40,
    wary: 20, // under this somebody tells the soldiers about you, with chance talk each morning you are there
    talk: 0.2,
    friendly: 50, // from this a town warns you of soldiers within eyes metres, at most once every quiet minutes
    eyes: 900,
    quiet: 1440,
    lost: 6, // for each of its volunteers killed or taken
  },
  // hunter: 1 food a day. mechanic: 1 part every other day at camp. nurse: wounds heal faster. veteran: fights like a trained soldier. farmhand: packs better, so 2 more rows in any pack
  trades: ['hunter', 'mechanic', 'nurse', 'veteran', 'farmhand', 'farmhand', 'neighbor', 'neighbor'],
  nurse: 1.4,
  farmhand: 2,
  // Someone from a town hit by a bullet or a charge. What it does is what Brad asked for; how much is not from Brad
  shot: {
    dies: 60, // damage from which a hit kills them. Head and heart always do
    forgiven: 25, // a town your people shot at stays against you until its trust is back up to this
    amends: 0.25, // the share of the usual trust that gifts win from it until then
    grief: 25, // mood lost by its volunteers
    tell: 240, // minutes between one word to the soldiers and the next, when your people are about
    word: [15, 50], // minutes before soldiers set out
    eyes: 320, // how close to the town a group is seen on the map
    knows: 90, // and on foot, by anyone outdoors
    theirs: 25, // trust won when soldiers do it, at most once a day
    join: 2, // and people ready to volunteer
    hush: 14400, // and minutes in which nobody there informs on you
    guns: 3, // how many come out with guns, on either side
    come: [7, 13], // seconds before they do
    rest: 240, // seconds before they come at you again
    join_: 260, // how far off soldiers may be for those on your side to go after them
  },
  informer: {
    sent: [0.2, 0.1, 0.04], // chance that a volunteer was sent by the enemy, from a town that is listening, friendly, or with you. Never two at once
    night: 0.5, // chance each night at camp that they leave word
    camp: 3, // how many times before that word is where the camp is
    away: 0.2, // chance each night away that they leave a trail
    sign: 0.6, // chance that somebody notices them gone
    alarm: 0.03, // the same for someone who only could not sleep
    read: 0.75, // how often a long talk gives the right impression
    confess: 0.45, // chance each morning under guard
    wronged: 15, // trust their town loses in you if they were loyal
  },
  mood: { start: 65, back: 3, rest: 2, hungry: 7, wound: 4, dead: -16, taken: -10, quit: 12, floor: 0.75 }, // floor: the least someone at breaking point is worth
  car: 7, // times walking speed
  look: 0.35, // how far the UN and the deputies spot people, against a patrol
  among: 0.3, // and the same for people standing about in a town, or watching from hiding
  un: {
    men: 4,
    first: [1, 2], // days before the first visit
    every: [2, 3.5],
    stay: 330,
    wait: 2160, // how long your people wait for the truck
    sway: 4,
    food: [4, 2], // for the group, and for each person in it
    meds: 2,
    // Anyone unarmed and without gear is fed, unless one of these is so (Brad)
    distrust: 10, // a town that knows you and trusts you less than this points you out
    taken: { gear: 0.35, known: 0.5 }, // chance that someone is taken out of the line for carrying gear, or for being notorious. Otherwise they are turned away
    killed: 18, // trust lost in every town
  },
  // How well the soldiers know each of your people, from 0 to 100
  fame: {
    known: 50, // from here someone is notorious
    seen: 8, // each time a patrol, the UN or a deputy reports them
    kill: 4, // for each soldier put down by the group they were in
    law: 25, // for each deputy or UN soldier
    named: 20, // for all of the six when someone is made to talk
    fade: 3, // a day
    friend: 0.5, // how much of it is on the UN's list once a deputy is on your side
  },
  shed: 10, // minutes to hide weapons and gear, or to collect them
  plain: 0.6, // how far off people with no weapons or gear are picked out by day, unless they are notorious
  police: {
    badge: 0.5, // how much less often they arrest someone out of a group with Brad in it, who was a cop
    friend: 0.35, // chance that each pair of deputies is on your side. Most work with the UN (Brad)
    day: [7, 19],
    first: [1, 2.5], // days before each pair's first round
    every: [0.8, 2.4], // days between rounds
    round: ['FLAGPOND', 'HIGGINS', 'FLAGPOND', 'RICECREEK', 'RICEBEND', 'RICECREEK'],
    stay: [50, 130],
    wait: 2000,
    shy: 0.3, // chance that one who is against you drives on first and reports later
    word: 0.85, // how often towns are right about them
    arrest: 0.55,
    tip: 0.7, // chance that a friend hears of an order in time
    killed: 10,
    killedFriend: 25,
  },
  deputies: ['Deputy Yates', 'Deputy Holcomb'],
  // The resistance in Flag Pond, once you have met them. cost: what each favor adds to their risk
  cell: {
    members: 4,
    cost: { spread: 30, eyes: 25, join: 15, shelter: 20 },
    calm: 6, // risk that fades each day
    caught: 0.35, // chance each morning, at a risk of 100, that one of them is taken
    turn: 0.5, // chance that whoever is taken gives up the rest
    rest: 2880, // between favors
    eyes: 4320,
    shelter: 1440,
    trust: 9, // in Flag Pond, each of the three days they talk to their neighbors
    spot: 0.45, // chance of noticing that they have been taken before walking in
    spotLocal: 0.85,
  },
  // asked of a voice on the radio: what a local says, and a guess
  local: [
    ['Old Mrs. Tipton, till her hip went. Then nobody.', 'The Johnson family, I think. It was a long time ago.'],
    ['Never was run. You left money in the coffee can.', 'A company from the city owned it.'],
    ['Buck did. He would sell you bait and a biscuit out of the same case.', 'Some old man. Everybody called him Pop.'],
  ],
  localTrue: 0.85,
  localLiar: 0.2,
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
// The plan for reaching people: radio, then a runner, then waiting, and the cell phone in an emergency. Times in minutes
const PACE = {
  wait: 120, // how long someone cut off, with nothing left to do, lies up before starting home (Brad)
  sweep: { left: 0.25, speed: 0.8 }, // brushing out tracks all the way home: how much is left to find, and how much slower they walk
  meet: 200, // metres within which a runner on the way notices them
  phone: {
    within: 120, // soldiers are at the place within this long (Brad)
    leave: [5, 40], // before the patrol sets out, if it has time to spare
    rush: 2, // how much faster than a walk they go when it is far
    giveUp: 360, // with every patrol busy for this much longer, nobody comes
    r: 500, // metres around it that they search
    heat: 35,
    alert: 5,
    line: 15, // how long they stay on the line for orders
  },
};
// How patrols think. Times in minutes, distances in metres. alert runs from 0 to 100 over the whole valley
const ENEMY = {
  up: { seen: 6, kill: 5, lost: 15, post: 20 }, // what raises alert: seeing you, each soldier lost, a patrol wiped out, a post burned
  calm: 14, // alert lost in a quiet day
  block0: 20, // alert from which a second patrol closes the road ahead of you
  dogs: 45, // alert from which one patrol has a tracking dog, and they walk as fast by night as by day
  allOut: 70, // alert from which a raid brings three patrols, not two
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
// The enemy as alert rises: the officer who learns when you call, then the jamming of your radio, then a small drone. The rules are in drone.js and jam.js.
// None of the numbers are from Brad. Times in minutes, distances in map metres (5 to the metre you see on foot)
const DRONE = {
  from: 40, // alert from which they fly it
  stock: 2, // how many they have
  again: 2880, // before one that was lost is replaced
  every: [120, 300], // between two flights
  air: 45, // what its battery lasts
  reach: 4500, // how far from its listening post it goes
  speed: 330, // on its way
  slow: 130, // looking round, or staying over somebody
  high: 150, // above the ground
  rain: 0.12, // it stays down in more rain or snow, fog and wind than this
  fog: 0.3,
  wind: 0.7,
  see: 390, // how far to the side it makes out somebody who walks in the open
  trees: [0.12, 0.5], // how wooded a place is when the first leaves close overhead, and when nothing shows
  trunk: 15, // on foot, a tree this close hides most of you
  leaf: 0.35, // what is left of the distance under one tree
  still: 0.55, // the same for somebody who stands, and who lies flat
  flat: 0.35,
  uniform: 0.3, // in their uniforms your people look like soldiers
  truck: 1.3,
  sure: 1.2, // how fast it becomes sure of you, a minute, right overhead
  forget: 0.5,
  lose: 4, // out of its sight for this long, it goes back to searching
  round: 420, // how wide it searches about a place
  heard: 780, // how far off people hear it
  duck: 300, // how far your people run for trees by themselves
  up: 3, // alert, when it finds you
  lost: 6, // and when you shoot it down
  heat: 12,
  send: { reach: 4500, after: [1, 4], every: 3, r: 130 }, // the patrol it calls, and how often it tells them where you are now
  shot: { near: 260, chance: 0.06, ammo: 6, size: 1.5, search: [4, 12] }, // people told to fight shoot at it: the chance a minute. size: how close a round must pass, on foot
  wreck: { lasts: 1440, parts: 2, batt: 1, secs: 4 },
};
const JAM = {
  from: 30, // alert
  first: [60, 240], // after they get there
  every: [480, 1080], // quiet between two
  lasts: [240, 480],
  used: 30, // seconds of talk on a channel they have found before it is worth drowning
  channel: 30, // how much stronger your signal has to be on that channel, in dB. A clear line of sight has 10 to 25 to spare
  area: [6, 20], // the same on every channel, at the edge of the place and in the middle
  r: 1900,
  recent: 1440, // how old a trace of you may be
  move: 60, // how long people cut off by it wait before they turn to the next key on their list
  guess: 1500, // how wide your people take it to be
  fades: 600, // how long you believe in it without hearing it
};
const HOURS = {
  from: 20, // alert
  keeps: 5760, // how far back anyone looks
  days: 3, // calls about the same hour on this many different days
  share: 0.3, // and at least this much of all your calls, or there is no habit to see
  wide: 30, // minutes either side of the hour
  gap: 10, // calls closer together than this count as one
  forget: 2880, // without a call at that hour, he gives it up
  ears: 5, // how much faster the posts find your channel when they expect you
  sharp: 0.6, // how far off their bearings are then
  react: [4, 12], // how soon a patrol goes
  early: 50, // how long before the hour a patrol is sent to where you were heard last
};
// A raid on the camp fought on foot: raid.js. Distances in map metres, times in real seconds unless it says otherwise
const RAID = {
  notice: [520, 400], // how far off they are when the camp sees them, by day and by night
  same: 420, // a raid is on the camp only if it still stands this close to where they think it is
  flank: [0, 1.9, -1.6], // the way each squad comes in, in radians from the first
  rush: 1.8, // how much faster than a patrol they come once you are on foot
  wide: 280, // how far out the squads on the sides turn in
  tent: [26, -11], // where the radio tent stands at camp, see campBuild() in build.js, which is drawn at 0.8 on foot
  reach: 45, // how close to it people must be to pack
  packSet: 72, // for one person to take the military radio down and get it onto a back. Six people take a sixth of that
  armful: 7, // the same for each thing from the stores
  load: 5, // how much each person who goes ahead takes
  camp: 60, // the camp is theirs when one of them is this close to the middle, none of yours is
  hold: 12, // and it stays so this long
  clear: 450, // how far from the camp you are away with the radio, with nobody on your heels
  fall: [900, 1150], // how far off the fallback is when you have not chosen one
  far: 2500, // and the furthest you can choose
  again: [500, 900], // minutes until they come back to a camp that held
};
// The family's cabin: cabin.js. Lengths in the lists of places are real metres from the middle of the house, across and to the front, as in INSIDE.
// Other distances are map metres, and times are minutes. That there is a cabin, that it came from Emily's family and that losing it means living in a
// camp is Brad's; the numbers are not
const CABIN = {
  behind: 52, // how far its middle stands behind the middle of the yard
  near: 130, // a move that ends this close to it goes to it
  clear: 80, // no big trees this close to it
  // living in it
  glow: 1.5, // smoke by day, light by night and the track up to it: patrols notice it from this much further than a camp
  heal: 1.3, // wounds close this much faster in a bed
  garden: 1, // food a day from the garden, the hens and the woods round it, while someone is there
  bench: 0.75, // the workshop takes this share of the time
  spoil: 0.05, // the share of its food a camp loses each day, for want of a cellar
  leaves: { food: 0.35, batt: 0.3, parts: 0.3 }, // what stays in the cellar when they move out
  // what a raid finds
  walls: 1.1, // how much stronger log walls make whoever is in them, when one comparison of strength decides
  strength: { trench: 0.12, shutters: 0.1, wires: 0.06, lookout: 0.06 }, // and what each thing built there adds to that
  again: 1.5, // a raid that failed against it takes this much longer to come back
  lookout: { notice: 1.35, sees: 900, every: 20, up: 9, at: [-18, 13], tall: 6.5, wide: 2.6 }, // at: where its tree stands; tall and wide in real metres
  infirmary: 1.4,
  sack: 4, // what each person gets out by the hidden way
  post: 0.4, // the chance that soldiers move in instead of burning it
  burns: [180, 1440], // minutes that it burns, and that it smokes
  settle: 90, // minutes after that until they have
  guards: [5, 3], // at least this many, and up to this many more less one
  seen: [330, 110], // from how far your people see what has become of it, by day and by night
  // on foot
  rest: 7, // how close to a sill or a bank someone has to kneel to shoot over it
  shift: 2.5, // seconds between looks for a better window, for whoever has nobody to shoot at
  duck: 1.2, // after a shot, how long the head of someone kneeling at a sill still shows
  dark: [1.6, 2.6], // how much wider soldiers shoot at a head in a dark window or over a bank, and at one behind shutters
  slit: 0.8, // how wide a window is once it has shutters, in real metres
  digIn: 2, // how many take the trenches when a raid begins, if there are any
  radio: [-5.9, -2], // the desk with the military set
  stool: 0.79, // how far in front of it its stool stands
  stand: [-1, -0.6], // where the one you lead stands when a raid begins
  // where the others stand, and which way they look, in radians from the front. In front of each window
  posts: [
    [-4.4, 3.5, 0],
    [-1.5, 3.5, 0],
    [1.3, 3.5, 0],
    [3.6, 3.5, 0],
    [-5.3, -3.5, 3.14],
    [3.6, -3.5, 3.14],
    [-5.8, 1, -1.57],
    [5.8, 1, 1.57],
  ],
  hatch: [3.5, -1.8],
  hatchReach: 11,
  crawl: 70, // how close to the hatch people have to be to follow
  exits: [
    [-3, -32],
    [8, -32],
    [-14, -30],
    [18, -28],
  ],
  // banks of earth and logs in front of the trenches: [across, front, turn]
  trench: {
    long: 5.5,
    thick: 0.9,
    high: 0.85,
    at: [
      [-11.5, 13, -0.5],
      [0, 18.5, 0],
      [11.5, 13, 0.5],
      [-13, -2, -1.57],
      [13, -4, 1.57],
    ],
  },
  // what is left when it has burned: [across, front, width, depth, height, what it is made of]
  ruin: [
    [-4, 4.1, 5, 0.35, 0.7, 'log'],
    [4.6, 4.1, 3.8, 0.35, 1.05, 'log'],
    [-6.3, -0.5, 0.35, 7, 0.9, 'log'],
    [6.3, 1, 0.35, 5, 0.6, 'log'],
    [-1.5, -4.1, 7, 0.35, 1.1, 'log'],
    [-1.75, -3.95, 1.5, 1, 5.6, 'hard'],
  ],
};
// People the enemy has taken: captive.js. The 48 hours and the large force are Brad's; the other numbers are not
const RESCUE = {
  hours: 48, // to get them out before they are lost, and before they give away the camp
  walk: 55, // metres a minute, for the soldiers who take them away
  word: [120, 360], // minutes after they are locked up before you hear where, if nobody has found out by then
  warn: 12, // hours left when you are reminded
  hurt: 1440, // how badly off they are once out, in minutes to heal
  force: { patrols: 4, squad: 8 }, // the large force: up to this many patrols, each brought up to this many soldiers
  takes: 25, // minutes to get in and out when it is done by order, after dark
  // the chance that it works
  odds: { base: 0.3, report: 0.3, soldier: 0.15, scout: 0.1, each: 0.03, most: 0.2, guard: 0.03 },
  off: 22, // on foot: how far from the middle of the place they sit
  see: [260, 110], // from how far your people make them out, by day and by night
  cut: 4, // seconds to cut them loose
};
// Family moments: talks by the stove or the fire, arguments over risky orders, grief, and a husband or wife who begs to go on the rescue. The rules are
// in family.js. Brad asked for these four kinds; every number and every word here is not from Brad. Times in minutes, mood from 0 to 100.
// In the words {a} is who speaks first and {b} the other one, or the one it is about; {he} {him} {his} are {b}, and {kin} is what {b} is to {a}
const KIN = {
  couples: [
    ['brad', 'emily'],
    ['derek', 'amanda'],
    ['jake', 'rachel'],
  ],
  blood: ['derek', 'brad', 'rachel'], // brothers and sister
  women: ['emily', 'amanda', 'rachel'],
  fire: {
    hours: [19, 23], // when people sit up
    first: 600, // before the first talk
    gap: [1440, 2880], // between one and the next: when something has happened, and when nothing has
    lasts: 180, // how long they sit there if you do not come
    tries: 2, // how many evenings they try
  },
  argue: {
    gap: 1440, // between one argument and the next
    worn: 30, // mood under which somebody is too worn out to be sent
    fresh: 480, // how old a sighting of soldiers may be, and how close to where one person is sent alone after dark
    near: 700,
    go: -7, // for whoever is overruled
    along: 4,
    off: [4, -3], // for whoever asked, and for the one who has to stay
    back: 6, // for both, when they come home whole
    hurt: -5, // for the one who warned you, when they come home hurt
    worst: -9, // and when they do not come home
    jobs: ['sabotage', 'truck', 'jplans', 'jcar', 'jcatch', 'jquiet', 'jtruck', 'jbook'], // orders that people argue about however fit they are
  },
  plea: {
    yes: 6,
    no: -10,
    wait: [-3, 480], // and when they ask again
    last: 16, // hours left when someone who was refused asks once more
    keep: 900, // how long you have to let them go once you know where, after you said yes
    broken: -14,
    together: 15, // for both, when it was the husband or wife who came
    others: 7, // and when it was somebody else
    lost: [-6, -14], // for the one left behind, when you let them try, and when you did not
    odds: 0.08, // a rescue goes better with someone who will not turn back
    hurt: 0.25, // and costs more if it fails
  },
  grief: {
    after: 30, // before anyone says anything
    mourn: [7200, 4320], // how long a husband or wife, and a brother or sister, do not get over it by themselves
    bye: 8,
    stop: 180, // what the workshop loses while everyone stands at the marker
    rest: [2880, 14, -14], // two days at home, and what it does if you keep to it, or do not
    work: -8,
    later: 4320, // and three days on
    at: [1, -9.6], // where the markers stand behind the cabin, in metres across and to the front, and how far apart
    apart: 1.8,
  },
  // what someone in mourning says when you talk to them at camp
  mourning: ['Not now. Please.', 'I keep listening for the door.', 'I am still here. That is all I can tell you.', 'Give me something to do with my hands.'],
  // on: only after something happened, and before the ones without it. whole: only with all six there. from: not before this day. Each is heard once in a game.
  // ask: what you say, what it does in words, who answers and how, and what it does: all and pair are mood, food is days of food
  talks: {
    cabin: {
      who: ['emily', 'brad'],
      lines: [
        [0, 'My grandfather cut these logs. He used to say the stove had to be fed before anybody else was.'],
        [1, 'He would not like what we keep under the floor.'],
        [0, 'He would ask why we did not bring more.'],
      ],
      ask: [
        ['Ask about her grandfather', 'They stay up a while', [0, 'He was wrong about almost everything, and never once about weather.'], { pair: 5 }],
        ['Send everyone to bed', 'It is a long day tomorrow', [1, 'You heard. I will bank the fire.'], { all: 2 }],
      ],
    },
    raid: {
      on: 1,
      whole: 1,
      who: ['rachel', 'jake'],
      lines: [
        [0, 'I counted the shots. I did not mean to. I got to sixty and then I was only counting us.'],
        [1, 'And?'],
        [0, 'All here. I counted twice.'],
      ],
      ask: [
        [
          'Open the good jar of peaches',
          'Two days of food, and everyone eats together',
          [1, 'If this is what it takes to get peaches, I want it noted that I object.'],
          { food: 2, all: 7 },
        ],
        ['Set a double watch', 'They may come back tonight', [0, 'I will take the first one. I would not sleep anyway.'], { all: 1 }],
      ],
    },
    tents: {
      on: 1,
      who: ['emily', 'brad'],
      lines: [
        [0, 'There was a pencil mark on the kitchen door for every summer I was a child. I never took a picture of it.'],
        [1, 'We got out, Em. All of that was wood.'],
        [0, 'I know what it was.'],
      ],
      ask: [
        ['Promise her we will go back', 'She will hold on to it', [0, 'Do not say it to be kind. Say it if you mean it.'], { pair: 6 }],
        ['Tell her this is home now', 'Everyone has to hear it', [0, 'Then somebody had better fix that tent pole.'], { all: 3 }],
      ],
    },
    freed: {
      on: 1,
      lines: [
        [0, 'They kept asking about you. All of you, by name. I told them you were dead.'],
        [1, 'And did they believe it?'],
        [0, 'I nearly did.'],
      ],
      ask: [
        ['Let {a} tell all of it', 'It is hard to hear, and better out', [1, 'We are listening. Take as long as you need.'], { pair: 8, all: -1 }],
        ['Let {a} sleep', 'There is time for it later', [1, 'Come on. The bed by the wall is warm.'], { pair: 5 }],
      ],
    },
    hunger: {
      on: 1,
      who: ['amanda', 'rachel'],
      lines: [
        [0, 'I have worked it out three ways, and the shelf comes up short in all of them.'],
        [1, 'I used to tell my class nobody goes hungry in this country.'],
        [0, 'You believed it. That is not the same as lying.'],
      ],
      ask: [
        ['Say how much is left, to the last can', 'No secrets, even bad ones', [0, 'Good. I would rather be scared of a number than of a shelf.'], { all: 4 }],
        ['Say it will be all right', 'It is only a small lie', [1, 'You sound like me in front of the class.'], { pair: -2, all: 1 }],
      ],
    },
    hurt: {
      on: 1,
      lines: [
        [0, 'Hold still. You are worse than the drunks on a Saturday night.'],
        [1, 'It does not hurt.'],
        [0, 'That is what they said, too.'],
      ],
      ask: [
        ['Tell {b} to stay off it', '{b} hears that you mean it', [1, 'Two days. Then I am going mad, and I am taking you with me.'], { pair: 5 }],
        ['Ask when {b} can walk', 'There is work waiting', [0, 'When I say so. Ask me again and it will be a day longer.'], { pair: -3, all: 1 }],
      ],
    },
    fight: {
      on: 1,
      lines: [
        [0, 'One of them had a letter on him. I cannot read it. I keep thinking that I should be able to read it.'],
        [1, 'Put it in the stove.'],
        [0, 'I tried. It is still in my pocket.'],
      ],
      ask: [
        ['Sit with {a} for a while', 'Nobody has to say anything', [0, 'Thank you for not telling me it was them or us. I know it was.'], { pair: 6 }],
        ['Say it was them or us', 'It is true, and it does not help much', [0, 'I know. I know that.'], { pair: 1, all: 1 }],
      ],
    },
    suit: {
      on: 1,
      who: ['amanda', 'derek'],
      lines: [
        [0, 'I married a man, and now I live with a bush.'],
        [1, 'You walked right past me by the woodpile.'],
        [0, 'I walked past a bush. I say good morning to some of them now, to be safe.'],
      ],
      ask: [
        ['Laugh with them', 'It has been a while', [1, 'I am married to a woman who beats me at everything. Let me have this one.'], { all: 5 }],
        ['Ask if it keeps him warm', 'He has thought about it', [1, 'It keeps me alive. Warm is what the stove is for.'], { pair: 4 }],
      ],
    },
    contact: {
      on: 1,
      who: ['derek', 'emily'],
      lines: [
        [0, 'They looked at me like I had come up out of the ground.'],
        [1, 'You did. We all did. They thought this place was empty.'],
        [0, 'She gave me an egg, Em. One egg, in a cloth. She has nothing, and she gave me an egg.'],
      ],
      ask: [
        ['Send something back to them', "A day's food, and they will hear of it", [1, 'I will wrap it. In the same cloth.'], { food: 1, all: 4, trust: 4 }],
        ['Keep it to ourselves', 'We need every bite', [0, 'Then I am the one who has to look at her next time.'], { pair: -2 }],
      ],
    },
    friends: {
      on: 1,
      who: ['brad', 'derek'],
      lines: [
        [0, 'So there are others. All this time I thought we were the last fools in the county.'],
        [1, 'They are frightened, Brad. One of them could not hold his cup.'],
        [0, 'Good. Those are the ones who are careful.'],
      ],
      ask: [
        ['Drink to them', 'A quiet evening, and a good one', [1, 'To the other fools.'], { all: 5 }],
        ['Warn them not to talk of it', 'What nobody knows, nobody can tell', [0, 'Agreed. Not even among ourselves, outside.'], { all: 1 }],
      ],
    },
    lesson: {
      on: 1,
      who: ['rachel'],
      lines: [
        [0, 'You held the pencil wrong all week. I did not say so.'],
        [1, 'You said so four times.'],
        [0, 'I said it kindly four times.'],
      ],
      ask: [
        ['Ask who is next', 'She has a list', [0, 'Everyone. Nobody leaves this family without passing.'], { all: 4 }],
        ['Thank her', 'Nobody has, yet', [0, 'Oh. Well. Do your homework.'], { pair: 6 }],
      ],
    },
    colonel: {
      on: 1,
      who: ['amanda', 'brad'],
      lines: [
        [0, 'It was easier before he had a name. He was only a call sign that woke me up at night.'],
        [1, 'A name is good. You can find a man who has a name.'],
        [0, 'That is what he says about us.'],
      ],
      ask: [
        ['Say he will not find us', 'They want to believe it', [0, 'He is careful, and so am I. We will see which of us gets bored.'], { all: 3 }],
        ['Say she is right', 'And that is why we are quiet', [1, 'Then we stay quiet. And we learn where he sleeps.'], { pair: 4 }],
      ],
    },
    guilt: {
      on: 1,
      who: ['emily', 'brad'],
      lines: [
        [0, 'I have cut bullets out of people. I never wondered before if it was one of ours.'],
        [1, 'Nobody meant it.'],
        [0, 'Nobody down there will care what we meant.'],
      ],
      ask: [
        ['Say we will make it right', 'It will cost food, and time', [1, 'Then I am the one who carries it down there.'], { all: 4 }],
        ['Say it is done', 'Nobody answers', [0, 'It is not done. Go to bed.'], { all: -4 }],
      ],
    },
    rain: {
      who: ['jake', 'derek'],
      lines: [
        [0, 'Listen to that. Twenty years I fixed roofs for beer, and I never once sat under one and thought about it.'],
        [1, 'They will not be out in this.'],
        [0, 'They will. They have a sergeant.'],
      ],
      ask: [
        ['Let the fire burn high', 'Dry socks for everyone', [1, 'Now I can feel my feet. I am not sure I wanted to.'], { all: 4 }],
        ['Ask what the roof needs', 'He has a list', [0, 'Tin, nails, and somebody to hold the ladder who is not Derek.'], { pair: 4 }],
      ],
    },
    fleet: {
      from: 4,
      who: ['jake', 'amanda'],
      lines: [
        [0, 'Say they come. Marines on the beach, flags, all of it. What do you do the first morning?'],
        [1, 'Read a newspaper. A whole one, with a crossword nobody died to bring me.'],
        [0, 'I want to fix a car that has nothing wrong with it but the radio.'],
      ],
      ask: [
        ['Say what you would do', 'It is a good evening for it', [1, 'That is a terrible plan. I love it.'], { all: 5 }],
        ['Say they have to hear us first', 'It is true', [0, 'Then I had better go and look at that antenna.'], { all: 1 }],
      ],
    },
    school: {
      from: 5,
      who: ['rachel', 'jake'],
      lines: [
        [0, 'It is a school day. I woke up and thought I was late.'],
        [1, 'You were up at four. You reorganized the seeds.'],
        [0, 'By the alphabet. It took eleven minutes, and then I was not late for anything.'],
      ],
      ask: [
        [
          'Ask about her class',
          'She remembers every name',
          [0, 'There was a boy who ate chalk. I think about him more than I think about the President.'],
          { pair: 6 },
        ],
        ['Ask her to teach us something', 'Tonight, by the fire', [0, 'Sit up straight, then. All of you. Yes, you too.'], { all: 4 }],
      ],
    },
    brothers: {
      from: 7,
      who: ['derek', 'brad'],
      lines: [
        [0, 'You still talk in your sleep. The same word, over and over.'],
        [1, 'What word?'],
        [0, 'It is a name. I never asked whose. I figured you would say.'],
      ],
      ask: [
        ['Leave the two of them alone', 'It is not for you', [1, 'He carried the radio. He was nineteen. Sit down, I will tell you.'], { pair: 9 }],
        ['Stay and listen', 'He says less, and everyone hears it', [1, 'Someone I knew in the Army. He would have liked it here.'], { all: 3 }],
      ],
    },
    photo: {
      from: 9,
      whole: 1,
      who: ['amanda', 'derek'],
      lines: [
        [0, 'I left the wedding pictures on the piano. I packed four pounds of batteries, and I left those.'],
        [1, 'I remember it fine. You were an hour late, and it rained on the cake.'],
        [0, 'It was twenty minutes.'],
      ],
      ask: [
        ['Ask who was there', 'All of them were', [1, 'Everyone in this room. Jake danced. We do not speak of it.'], { all: 5 }],
        ['Say we will get them back', 'She knows better', [0, 'No. But thank you. I have the man who was in them.'], { pair: 5 }],
      ],
    },
  },
  // over risky orders. why: hurt, worn, alone or danger
  argument: {
    hurt: [
      [0, 'You are sending {b} out? {He} is still bleeding through the bandage.'],
      [1, 'I can walk.'],
      [0, 'I did not ask you. I am asking whoever gave the order.'],
    ],
    worn: [
      [0, 'Look at {him}. {He} has not finished a meal or a sentence in days, and you want {him} out there?'],
      [1, 'I am fine.'],
      [0, 'You put your boots on the wrong feet this morning.'],
    ],
    alone: [
      [0, 'Alone, in the dark, and there were soldiers down there today. Whose idea was that?'],
      [1, 'One is quieter than two.'],
      [0, 'One is one. If something happens, who is going to tell us?'],
    ],
    danger: [
      [0, 'No. Send somebody else, or send nobody. That is my {kin}.'],
      [1, 'Somebody has to do it.'],
      [0, 'Somebody always has to. Why does it always have to be you?'],
    ],
    go: [0, 'Then I have said what I had to say. If {he} does not come back, I will say it again.'],
    along: [0, 'Fine. Then I am going too. I would rather be out there than standing at the window.'],
    off: [1, 'We could have done it. Next time let me finish a sentence before you say no for me.'],
  },
  begging: {
    emily: 'I sew up everyone in this family. I have never asked for anything. I am asking now. Let me go and get him.',
    brad: 'I took an oath to bring other people home. She is my wife. Do not tell me to sit here.',
    amanda: 'I have read everything they sent today, twice. Not one word says he is dead. So he is not. Let me go.',
    derek: 'I can track a deer for two days in the rain. You think I cannot find my wife? Say yes. Please.',
    rachel: 'I have been calm all day. I am a teacher, I can be calm in a fire. I am finished being calm. Send me.',
    jake: 'I cannot fix this from here. Everything else I can fix from here. Please. She would come for me.',
    where: 'We do not even know where they have {him}.',
    then: 'We will. And when we do, I want to be the one who goes.',
    know: 'They have {him} at {place}. There are {hours} hours left.',
    hurt: 'You are hurt yourself.',
    walk: 'I can stand up. That is all it takes.',
    again: 'You said no. There are {hours} hours left, and I am asking again. After that I will not have anything to ask you for.',
    seen: 'You said to wait. I have waited. Is it time?',
    yes: 'Thank you. I will not do anything stupid. I will bring {him} home.',
    wait: 'I can wait. I am counting, though. You should know that I am counting.',
    no: 'You had better be right. I hope you are. I hope you never have to stand here and be me.',
  },
  mourners: {
    couple: [
      [0, 'I set out a cup for {him} this morning. I did it without thinking. Then I did not know how to put it back.'],
      [1, 'Then leave it out.'],
      [0, 'I heard what you all said when you thought I was asleep. I am not going to break. I just cannot find my hands.'],
    ],
    blood: [
      [0, 'I taught {him} how to cross a creek without getting wet. {He} always got wet.'],
      [1, 'I know. We all heard about it, every time.'],
      [0, 'I would give anything to hear {him} complain about it.'],
    ],
    away: [0, 'They are saying Asheville. Nobody comes back from Asheville. So do not tell me {he} is alive, unless you know it.'],
    alone: [0, 'It is very quiet with only us here.'],
    bye: [0, 'There is nothing to bury. But there ought to be a place to stand.'],
    time: [0, 'Two days. All right. I will be some use to you after that.'],
    work: [0, 'Fine. Give me something heavy to carry.'],
  },
  table: {
    lines: [
      [0, 'I wore {his} coat today. It still has a list in the pocket. Nails, lamp oil, something I cannot read.'],
      [0, 'I am going to get the nails.'],
    ],
    ask: [
      ['Sit down beside {a}', 'Until the fire is low', [0, 'You do not have to say anything. Nobody has the right thing to say.'], { pair: 7 }],
      ['Leave {a} the evening', 'Some of it has to be done alone', [0, 'Good night.'], { pair: 3 }],
    ],
  },
};
// Going with a team in third person. Distances in map metres; people are drawn larger than life so they read against the hills
const FIELD = {
  nvg: 200, // how far off night vision goggles show a soldier
  maxPeople: 6,
  anyTime: false, // anyTime: true lets you join a team you have no radio contact with
  minPerSec: 0.2,
  fightPerSec: 0.05, // game minutes a second on foot and in a fight. Searching and watching run at map speed
  scale: 0.5,
  steep: 0.4, // how much slopes, brush and water slow people on foot. The real valley is a third steeper than the first one, and at 1 soldiers creep into an ambush too slowly for it to work
  // the view from behind: how far back, how high above the eyes and how far to the right, in map metres. aim: the same with the gun up
  dist: 14.5,
  distMin: 5, // the wheel moves it between these, walking or standing, indoors or out. Walls only bring it closer
  distMax: 26,
  // the head stays under the cross and to one side of it, so that nothing hides what lies ahead. low: how much more above the eyes when crouching
  wallIn: 0.45, // metres: how far off the outer walls the view stays while they are inside
  easeIn: [18, 45], // inside: how quickly the spot over the shoulder moves over, and how fast the view comes closer, in map units a second
  nearIn: 5.5, // how close the ceiling may push it
  over: { up: 2.2, side: 2.8, low: 0.8 },
  gunUp: { dist: 9.5, up: 2, side: 3.1 },
  car: { dist: 55, up: 14, zoom: [0.75, 1.5] }, // zoom: how much of that the wheel takes off or adds
  eyes: [7.9, 4.6], // how high the eyes are, standing and low
  pitch: 0.06, // how far down they look at the start, in radians
  pitchMax: 1.05, // up and down
  turn: 0.0022, // radians for each dot the mouse moves
  turnMost: [14, 1.1], // the mouse turns the view at most this many radians a second, and this many at once after a rest
  fov: 58,
  fovAim: [32, 22, 46], // with the gun up and no scope: at first, and the least and most the wheel gives
  glass: [7, 2.4, 16], // and through binoculars
  held: 0.45, // how wide shots go with the gun up, and fired from the hip
  hip: 1.6,
  meet: 560, // how close soldiers must be to be people you can hit, instead of a patrol on the map
  walk: 13.5, // soldiers
  ours: 15.5, // your own people. Running and sneaking go up and down with it
  backward: 0.7, // share of that speed when stepping straight back with your eyes on the target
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
  chase: 0.95, // how fast soldiers in armor move in a fight, as a share of their walk. You walk at 1.15 of it and run at 1.72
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
// Getting over low things on foot (climb.js). In metres and seconds
const OVER = {
  top: 1.35, // the highest they get over
  wide: 1.3, // and the thickest
  wideCar: 2.3, // they slide across a hood
  cars: {
    sedan: [
      [1.2, 2.6, 0.98],
      [-2.7, -1.8, 1.02],
    ],
    pickup: [[1.3, 2.6, 1.08]],
  }, // from where to where on a car (its front is +), and how high it is there
  square: 0.62, // how straight at it they must go: 1 is square on
  stride: 0.2, // running, they take off this many seconds before it
  push: 0.35, // walking, they start over after leaning on it this long
  reach: 4, // map units from it at which Space works
  land: { run: 4, walk: 1.2 }, // map units beyond it where they come down
  drop: 1.4, // the ground on the far side may be this much higher or lower
  secs: { run: 0.62, walk: 1.15, slide: 0.25 },
};
// Rifle scopes, with their least and most power and the one they start at. The reticles are in scopes.js, and GUNS says which gun has which
const SCOPES = {
  holo: { name: 'Holographic sight', short: 'holographic sight', power: [1, 1], start: 1, window: true }, // a red ring and dot in a square window
  pr1: { name: '1-6x scope, PR1-MIL', short: '1-6x scope', power: [1, 6], start: 2 },
  cmr: { name: '2-10x scope, CMR-MIL', short: '2-10x scope', power: [2, 10], start: 4 },
  pr2: { name: '3-18x scope, PR2-MIL', short: '3-18x scope', power: [3.6, 18], start: 8 },
};
// Shooting on foot. spread in radians, cd and reload in seconds, range in metres
// scope: the one that is always on it, from SCOPES. sights: comes with any one of these (Brad). Without either it has iron sights. select: can be set to one shot at a time (J)
// pace: how much slower your people fire it by themselves, 1.35 if not given
// ammo: the round it fires, from AMMO below. range: how far your people will shoot by themselves; the bullet itself flies on
const GUNS = {
  ar15: { ammo: 'r556', sights: ['holo', 'pr1'], range: 150, cd: 0.14, mag: 30, reload: 2.2, spread: 0.026, pace: 3 },
  ak: { ammo: 'r762', range: 145, cd: 0.15, mag: 30, reload: 2.4, spread: 0.022, auto: true },
  rifle: { ammo: 'r3006', scope: 'cmr', range: 190, cd: 1.2, mag: 5, reload: 2.8, spread: 0.007 },
  shotgun: { ammo: 'b00', pellets: 9, range: 62, cd: 0.8, mag: 5, reload: 3, spread: 0.07 },
  lever: { ammo: 'm44', range: 110, cd: 0.75, mag: 10, reload: 4.2, spread: 0.014 },
  pistol: { ammo: 'p9', range: 85, cd: 0.26, mag: 15, reload: 1.6, spread: 0.028, pace: 2 },
  m4: { ammo: 'r556', sights: ['holo', 'pr1'], range: 150, cd: 0.13, mag: 30, reload: 2.2, spread: 0.024, auto: true, select: true, pace: 3 },
  rpk: { ammo: 'r762', range: 160, cd: 0.12, mag: 75, reload: 4, spread: 0.03, auto: true, slow: 0.9, pins: true },
  pkm: { ammo: 'r54', range: 170, cd: 0.1, mag: 100, reload: 7, spread: 0.04, auto: true, slow: 0.8, pins: true },
  m249: { ammo: 'r556', range: 160, cd: 0.08, mag: 100, reload: 6, spread: 0.034, auto: true, slow: 0.85, pins: true },
  m110: { ammo: 'r308', scope: 'pr2', range: 220, cd: 0.4, mag: 20, reload: 2.5, spread: 0.007 },
  svd: { ammo: 'r54', scope: 'pr2', range: 230, cd: 0.5, mag: 10, reload: 2.8, spread: 0.008 },
  bow: { ammo: 'arrow', range: 75, cd: 0.4, mag: 1, reload: 1.8, spread: 0.014 }, // reload: taking the next arrow and drawing it
  none: { ammo: 'p9', range: 1, cd: 1, mag: 0, reload: 1, spread: 0 },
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
  rifle: { cd: 2, spread: 0.045 },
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
  neighbor: { name: 'neighbor with a gun', gun: 'rifle', power: 1, want: 0, mark: 'neighbor' }, // from a town that is against you
  looter: { name: 'looter', gun: 'shotgun', power: 1, want: 0, mark: 'looter' }, // these three belong to nobody: living.js
  lootrifle: { name: 'looter with a rifle', gun: 'rifle', power: 1, want: 10, mark: 'looter' },
  lootpistol: { name: 'looter with a pistol', gun: 'pistol', power: 1, want: 0, mark: 'looter' },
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
  town: { name: 'armed neighbors', lv: 2, power: 0.7, look: 'volunteer', squad: ['neighbor'], special: ['neighbor'] }, // no armor. See crossfire.js
  looters: { name: 'looters', lv: 2, power: 0.75, look: 'volunteer', squad: ['lootrifle', 'looter', 'lootpistol', 'looter'], special: ['looter'] }, // nor these
};
// ambush: how much more a group is worth when it shoots first from hiding. good and even: strength against theirs
const ODDS = { ambush: 2.2, good: 1.3, even: 0.85, words: { good: 'Good odds', even: 'Even odds', bad: 'Bad odds' } };
// What a dead soldier may be carrying, as chances. canr, canp: a suppressor on a marksman, and on a squad leader. Their weapon is always there. kit: medicine on a medic. vestMin: the least a vest must have left to be worth taking. vest, vestLv: what one from the camp store is like
const LOOT = {
  nade: 0.2,
  smoke: 0.1,
  ammo: 0.5,
  meds: 0.2,
  kit: 2,
  food: 0.4,
  uni: 0.5,
  canr: 0.35,
  canp: 0.2,
  vestMin: 30,
  vest: 70,
  vestLv: 4,
  // what they wear that is worth taking (WEARS), by army and by what a soldier does. all: anyone in that army
  worn: {
    coalition: { all: { helmet: 0.3, ruck: 0.12 }, marksman: { leafhood: 0.6, nvg: 0.25 }, leader: { nvg: 0.25 }, medic: { aidbag: 0.6 } },
    un: { all: { unhelmet: 0.5, nvg: 0.2, ruck: 0.12 }, leader: { nvg: 0.5 }, medic: { aidbag: 1 } },
    police: { all: { dutybelt: 0.6 }, riot: { helmet: 0.4 }, leader: { aidbag: 0.4 } },
  },
};
const GEAR = {
  vest: { name: 'plate vest', many: 'plate vests', size: [4, 4] },
  uni: { name: 'uniform', many: 'uniforms', size: [3, 3] },
  ak: { name: 'AK rifle', many: 'AK rifles', size: [6, 2] },
  m4: { name: 'M4', many: 'M4s', size: [6, 2] },
  rpk: { name: 'RPK', many: 'RPKs', size: [7, 2] },
  pkm: { name: 'PKM', many: 'PKMs', size: [8, 3] },
  m249: { name: 'M249', many: 'M249s', size: [7, 3] },
  m110: { name: 'M110', many: 'M110s', size: [7, 2] },
  svd: { name: 'SVD Dragunov', many: 'SVD Dragunovs', size: [8, 2] },
  ar15: { name: 'AR-15', many: 'AR-15s', size: [6, 2] },
  rifle: { name: 'hunting rifle', many: 'hunting rifles', size: [6, 2] },
  shotgun: { name: 'shotgun', many: 'shotguns', size: [6, 2] },
  lever: { name: 'lever action rifle', many: 'lever action rifles', size: [6, 2] },
  pistol: { name: 'pistol', many: 'pistols', size: [2, 1] },
  bow: { name: 'hunting bow', many: 'hunting bows', size: [6, 2] },
  soft: { name: 'soft vest', many: 'soft vests', size: [3, 3] }, // the police wear these: level II, light, no pouches
  arrows: { name: 'bundle of arrows', many: 'bundles of arrows', size: [3, 1] }, // ammunition for the bow, six to a bundle
  canr: { name: 'rifle suppressor', many: 'rifle suppressors', size: [2, 1] }, // see QUIET
  canp: { name: 'pistol suppressor', many: 'pistol suppressors', size: [1, 1] },
  charge: { name: 'explosive charge', many: 'explosive charges', size: [3, 2] }, // placed on foot, see CHARGE
  nade: { name: 'hand grenade', many: 'hand grenades', size: [1, 1] }, // this and the next two: see AMBUSH
  smoke: { name: 'smoke grenade', many: 'smoke grenades', size: [1, 2] },
  trip: { name: 'tripwire', many: 'tripwires', size: [1, 1] },
  carbatt: { name: 'car battery', many: 'car batteries', size: [2, 2] }, // starts a car that has stood too long, or charges radio batteries at camp: CARRY.car
  hatchet: { name: 'hatchet', many: 'hatchets', size: [1, 2] }, // this and the next: hand to hand, see QUIET.hatchet
  fellaxe: { name: 'axe', many: 'axes', size: [1, 4] },
};
// A captured truck. range: metres of fuel. seen: easier to spot
const TRUCK = { range: 30000, seen: 1.7, stay: 600 }; // stay: minutes before an abandoned one is towed away
// What people do with their hands on foot: doors, drawers, prisoners, charges and driving. The rules are in hands.js.
// Times in seconds, distances in map metres. handy: how much faster a mechanic or a soldier cuts wires and sets charges
const HANDS = {
  reach: 9, // from the edge of a thing
  door: 14,
  pry: 5, // to get the boards off a door
  look: 2.6, // to go through a cupboard
  frisk: 3,
  body: { reach: 14, again: 0.5 }, // how close to a body to go through it, and seconds to open one you have been through. The first look is FIELD.strip
  sab: 6,
  start: 9, // to get a car going that has stood for months
  handy: 0.6,
  mechanic: 0.3, // the same for a mechanic with a car, and no battery is needed
  home: 5, // trust lost with a town for each thing taken from someone's home
  rude: 3, // and for searching someone who had nothing to hide
  found: 0.6, // chance that a cupboard in an empty house holds anything
  lived: 0.75, // the same in a home people live in
  papers: 0.6, // chance that a desk of theirs, or a soldier who gave up, tells you something
  hush: 14400, // minutes a town's informer stays quiet once found out
  yield: 0.55, // chance that a hurt or lone soldier gives up when the rest pull back
  told: [60, 180], // minutes before soldiers come looking, once a prisoner has been found
  noWheels: 0.2, // share of their help that has to walk, for each army truck put out of action
};
// Medicine used on foot (heal.js)
const HEAL = {
  secs: 4, // to use it, standing still
  medic: 0.5, // the same for a medic
  hp: 50, // health it gives back, of 100
  below: 95, // nobody needs it above this
  reach: 14, // how close a teammate has to be
  eased: 90, // health a treated wound leaves someone with, the next time they are led on foot (60 without medicine)
};
// On foot, F acts on what the view points at (gazeKey in hands.js)
const GAZE = {
  off: 0.28, // how far beside a thing you may look and still mean it, in radians
  down: 0.5, // looking over the top of something low counts only this much
  foe: 1.1, // the same as off for a soldier within arm's reach
  past: 26, // how far beyond the person you lead it reaches
};
const CHARGE = {
  set: 6, // to place one
  wire: 450, // how far off it can still be set off
  safe: 48, // nobody of yours may be closer than this
  kill: 34, // everyone nearer than this is dead, unless brick or stone is in between
  hurt: 95, // and nobody further off is hurt
  wreck: 34, // for vehicles
  hear: 700,
};
// Planned ambushes (ambush.js): tripwires, charges on a timer, grenades, smoke, and bodies dragged out of sight. Distances on foot, 5 to the metre. None of
// the numbers are from Brad
const AMBUSH = {
  start: { trip: 1, smoke: 1 }, // in the stores at the beginning
  stock: { CONVOY: { nade: 2, smoke: 2 } }, // the National Guard wreck
  // half: from the middle of the wire to each end. set: seconds to put it up. find: the chance that a squad sees it in time, by day and by night, more when
  // they are looking for you or have a dog, and brush: the share of that left in thick brush. see: how close they are when they do
  wire: { half: 13, set: 7, see: 26, find: { day: 0.3, night: 0.12, keen: 0.2, dog: 0.15, brush: 0.5, fight: 0.3 } },
  timers: [30, 120, 600], // seconds on foot
  rate: 5, // of those seconds go by in a minute on the map, as when you walk
  // range: how far it is thrown. fly: map metres a second. fuse: seconds after it lands. off: how far it lands from the aim, as a share of the throw.
  // kill, hurt: as in CHARGE. dmg: in the middle. vest, low: the share of that left through a vest, and lying down. wall: behind a wall, by what it is made of
  // safe: you do not throw one closer than this to your own. hear: squads this close know of you, far: patrols this close are sent
  nade: {
    range: 95,
    fly: 60,
    fuse: 1.7,
    off: 0.05,
    kill: 22,
    hurt: 62,
    dmg: 190,
    vest: 0.6,
    low: 0.6,
    wall: { hard: 0.08, log: 0.12, car: 0.3, other: 0.45 },
    safe: 40,
    hear: 330,
    far: 1500,
    secs: 1.2,
  },
  // r: how far the cloud reaches once it has grown for that many seconds. near: closer than this people still see each other in it. hint: squads this close come to look
  smoke: { range: 95, r: 36, grow: 3.5, lasts: 45, fades: 8, near: 11, hint: 240 },
  // soldiers with grenades: how many carry one, how long into a fight they wait, seconds between two from one squad, from how far, and at people who stay put.
  // dodge: the chance that a soldier runs from one of yours
  foe: {
    has: { leader: 0.5, rifle: 0.25 },
    after: 8,
    every: [14, 24],
    range: [34, 92],
    still: 4,
    chance: 0.35,
    off: 0.16,
    fuse: 3.2,
    own: 40,
    dodge: 0.6,
    warn: 75,
  },
  // a squad that lost someone to a trap: how close one of you must be for them to know it, and how long they see more
  shaken: { near: 110, keen: 60 },
  // the same traps while you are not there: how close a patrol passes, how many it costs them, how far off it is heard
  map: { reach: 22, toll: { charge: [2, 4], nade: [1, 2] }, hear: 3500, rest: 80 },
  // moving a body. pace: your speed. gap: how far behind you it is. cover: how thick the brush must be to hide it, and hid: how far off it is found then, as a share
  drag: { reach: 9, secs: 0.8, pace: 0.45, gap: 3.6, cover: 0.45, hid: 0.12 },
  chase: { mins: 7, lose: 0.3, seen: 0.12 }, // smoke thrown by people chased on the map: how long it helps, the chance each minute to get away, and how far they are seen
};
// The people you meet on foot in the towns and at camp: neighbors.js. Distances are on foot (5 to the metre), times in real seconds unless it says otherwise
const DAILY = {
  walk: [5.6, 7.4], // how fast they go about
  run: 17,
  out: 0.9, // hours after first light by which everyone is up, and before last light when they start for home: there is a curfew
  near: 520, // only towns this close to you are played out
  area: 370, // how far round the middle of a town they go
  visit: 0.24, // chance that the next thing someone does is go and talk to somebody
  inside: 0.1, // and that they go indoors for a while
  scared: [45, 90], // how long they stay in after shots or an explosion
  hear: 700,
  soldiers: 300, // with soldiers this close nobody talks, to you or to each other
  greet: 24,
  reach: 13, // how close you have to be to talk
  // secs: how long it takes. often: against the others. doing: how it reads after their name
  jobs: {
    chop: { secs: [22, 45], often: 1.4, doing: 'splitting wood' },
    hang: { secs: [20, 40], often: 1, doing: 'hanging out washing' },
    hoe: { secs: [25, 50], often: 1.4, doing: 'working the garden' },
    sweep: { secs: [15, 30], often: 0.9, doing: 'sweeping up' },
    mend: { secs: [20, 40], often: 1.1, doing: 'mending a fence' },
    sit: { secs: [20, 50], often: 0.8, doing: 'sitting down for a minute' },
    water: { secs: [8, 14], often: 1.2, doing: 'fetching water' },
    pour: { secs: [4, 6], often: 0, doing: 'carrying water' },
    read: { secs: [10, 18], often: 1, doing: 'reading the notices' },
    queue: { secs: [25, 60], often: 1.3, doing: 'waiting in the ration line' },
    grave: { secs: [14, 28], often: 0.6, doing: 'at the graves' },
    stand: { secs: [10, 25], often: 0.6, doing: 'watching the road' },
    chat: { secs: [60, 60], often: 0, doing: 'talking' },
    home: { secs: [15, 35], often: 0, doing: 'going home' },
    // at camp
    clean: { secs: [30, 60], often: 1.2, doing: 'cleaning a weapon' },
    cook: { secs: [20, 45], often: 1.1, doing: 'seeing to the fire' },
    guard: { secs: [25, 60], often: 1.2, doing: 'keeping watch' },
    radio: { secs: [900, 900], often: 0, doing: 'on the radio' },
  },
};
// Talking with a neighbor. Times in minutes of the game, trust from 0 to 100
const TALK = {
  again: 1200, // before they have anything new to say about the same thing
  kind: 1, // trust won by asking after someone
  most: 3, // and the most of it in one town in a day
  tells: [0.35, 0.75, 1], // chance that they say what they saw, when wary, listening or friendly
  knows: 2600, // how far from town they hear about patrols
  off: 130, // how far out they are about where
  right: 0.65, // how often they are right about who among them talks to the soldiers
  informs: 0.35, // chance that the one who does sends word after talking with you
  overhear: 65, // how close you have to be to catch what two of them say
  news: 0.3, // chance that they are talking about soldiers
  names: {
    m: [
      'Carl Tipton',
      'Dewey Riddle',
      'Amos Hensley',
      'Ray Shelton',
      'Lonnie Metcalf',
      'Virgil Rice',
      'Earl Higgins',
      'Tom Ledford',
      'Clyde Honeycutt',
      'Harley Sams',
      'Boyd Edwards',
      'Luther Norris',
      'Gene Foster',
      'Roscoe Ball',
      'Wade Buckner',
      'Ennis Gentry',
      'Floyd Hughes',
      'Dale Ramsey',
    ],
    w: [
      'Ida Tipton',
      'Opal Riddle',
      'June Hensley',
      'Mae Shelton',
      'Nell Metcalf',
      'Ruby Rice',
      'Dora Higgins',
      'Pearl Ledford',
      'Edna Honeycutt',
      'Viola Sams',
      'Faye Edwards',
      'Hazel Norris',
      'Lorene Foster',
      'Bonnie Ball',
      'Willa Buckner',
      'Della Gentry',
    ],
  },
  greet: {
    cold: ['We do not want trouble.', 'Keep moving, please.', 'You are not from here.', 'I have nothing for you.'],
    armed: ['Put that away before somebody sees it.', 'Not with guns. Not here.', 'If they see you with that, we all pay.'],
    warm: ['Morning.', 'Mind how you go.', 'You are the ones from up the ridge.', 'Quiet today, so far.'],
    friend: ['Good to see you.', 'Bless you for coming.', 'We were just talking about you.', 'Come in off the road when you can.'],
    scared: ['Get down!', 'Inside, inside!', 'Not here!'],
    wronged: ['That is them! That is them!', 'Murderers! Get out!', 'They are back! Get the guns!'],
    hush: ['Not now. They are close.', 'Soldiers. Keep walking.', 'Do not look at me. Go.'],
  },
  life: [
    'My boy went off with the Guard the first winter. I still set a plate.',
    'We had forty head before the war. The army ate them.',
    'I drove for the mill until there was no mill.',
    'The well holds, and the roof mostly does. That makes us rich these days.',
    'They took my truck at the state line and gave me a receipt for it. A receipt.',
    'My mother is ninety and says this is her third hard time. She is not impressed.',
    'I taught half the children here to read. Now I teach them to stay off the road.',
    'Beans, then beans, then potatoes. Ask me again at Christmas.',
    'I was a lineman. I look at those dead poles every day.',
    'We buried my brother in August. No doctor, only a tooth.',
    'I keep bees. Nobody has thought to put bees on the ration card.',
    'It is the quiet I cannot get used to. There used to be trucks on the interstate all night.',
  ],
  shy: ['I do not talk about that. Not to strangers.', 'I have not seen anything. That is how I am still here.', 'Ask somebody else.'],
  told: ['That is all I know. Come by tomorrow.', 'Same as I told you.', 'Nothing new since we talked.'],
  // what two of them say to each other, turn about
  small: [
    ['Did you get flour?', 'Half a bag. Weevils in it.', 'Sift it twice.', 'I sift it three times.'],
    ['Your chimney was smoking late.', 'The baby is cold.', 'I have a quilt I can spare.', 'I would be grateful.'],
    ['How is the knee?', 'It says rain by night.', 'It said that yesterday.', 'It was early.'],
    ['They have changed the ration cards again.', 'What color now?', 'Blue.', 'Same bread, I expect.'],
    ['I saw a deer behind the church.', 'And?', 'And nothing. I had a rake.'],
    ['Can you look at my pump?', 'After I finish the wood.', 'I will bring you some beans.', 'Then I will look at it now.'],
    ['Heard from your sister?', 'Not since the summer.', 'No mail is not bad news.', 'It is not good news either.'],
    ['You are putting up enough for winter?', 'Nobody is.', 'We should share a smokehouse.', 'If we had anything to smoke.'],
    ['The preacher wants to ring the bell on Sunday.', 'They will count that as a signal.', 'He knows.', 'Then I will come.'],
    ['Curfew at dusk, they say.', 'And who tells the cows?', 'You do. Quietly.'],
  ],
  wary: ['Hush. Somebody is listening.', 'Later.'],
  // what your own people say at camp: worst thing first
  camp: {
    wound: ['It aches, but it is closing.', 'I can walk. Do not ask me to run.', 'Change the dressing tonight and I will be fine.'],
    low: ['I do not know how much more of this I have in me.', 'I keep thinking about the ones we lost.', 'Some days I would give it all up for a hot bath.'],
    fair: ['I am all right. Tired.', 'Cold feet, warm coffee. It evens out.', 'We do what is in front of us.'],
    good: ['We are getting somewhere. I can feel it.', 'Say the word and I will go.', 'I slept six hours. I feel like a king.'],
  },
};
// Things that can be driven. load: how much more the group can carry, in squares. speed: against an army truck. off: the share of it left off the road
const VEHICLES = {
  truck: { name: 'army truck', load: 240, seats: 8, speed: 1, off: 0.45, turn: 1.1, l: 36, w: 10.6 },
  pickup: { name: 'pickup', load: 120, seats: 6, speed: 1.2, off: 0.5, turn: 1.6, l: 29, w: 10.6 },
  sedan: { name: 'car', load: 48, seats: 5, speed: 1.3, off: 0.25, turn: 1.7, l: 29, w: 10.6 },
  van: { name: 'van', load: 144, seats: 6, speed: 1.1, off: 0.25, turn: 1.4, l: 30, w: 10.5 },
  bus: { name: 'school bus', load: 180, seats: 20, speed: 0.8, off: 0.2, turn: 0.9, l: 56, w: 12.6 },
  tractor: { name: 'tractor', load: 24, seats: 2, speed: 0.4, off: 0.8, turn: 1.6, l: 18, w: 10.5 },
  f150: { name: 'F-150', load: 120, seats: 5, speed: 1.35, off: 0.55, turn: 1.6, l: 31, w: 10.8 },
  atv: { name: 'four-wheeler', load: 24, seats: 2, speed: 0.9, off: 0.75, turn: 2.2, l: 10.5, w: 6 },
};
// What stands inside. [width, depth, height] in metres, what it is called when it can be searched, and low if people see over it
const THINGS = {
  cupboard: { size: [1.5, 0.5, 2], name: 'cupboard' },
  shelves: { size: [2, 0.5, 2], name: 'shelves' },
  chest: { size: [1.1, 0.5, 1], name: 'drawers', low: 1 },
  bed: { size: [1.4, 2, 0.55], name: 'bed', low: 1 },
  desk: { size: [1.5, 0.7, 0.8], name: 'desk', low: 1 },
  table: { size: [1.5, 0.9, 0.78], name: 'table', low: 1 },
  bench: { size: [2.2, 0.7, 0.95], name: 'workbench', low: 1 },
  crate: { size: [1.1, 1, 0.9], name: 'crate', low: 1 },
  locker: { size: [1.2, 0.5, 1.9], name: 'lockers' },
  safe: { size: [0.7, 0.6, 1.1], name: 'strongbox', low: 1 },
  bales: { size: [1.7, 1, 1.3], name: 'hay bales', low: 1 },
  stove: { size: [0.8, 0.65, 0.95], low: 1 },
  pew: { size: [2.5, 0.5, 0.95], low: 1 },
  sofa: { size: [2.2, 0.95, 0.85], low: 1 },
  tv: { size: [1.8, 0.45, 1.35], low: 1 },
  fridge: { size: [0.85, 0.75, 1.8] },
  counter: { size: [2.2, 0.65, 0.92], low: 1 },
  rack: { size: [1.7, 0.55, 1.85], name: 'gun cabinet' },
  woodstove: { size: [0.95, 0.75, 1], low: 1 },
  radio: { size: [1.7, 0.75, 0.8], low: 1 }, // the desk with the military set on it
};
// The insides. All in metres from the middle, across and to the front, as in STRUCT. door: how far across the front door is, and its width.
// rooms: inner walls as [which way they run apart, where, middle of the gap, width of the gap]. 'v' is a wall right across, 'u' one from front to back
// spots: things to search, as [thing, across, front, quarter turns]. more: things that only stand there
const INSIDE = {
  farmA: {
    door: [0, 1.4],
    rooms: [['v', -0.2, -0.2, 1.5]],
    spots: [
      ['cupboard', -3.3, 1.9, 1],
      ['table', 2.2, 2.3, 0],
      ['chest', 2.6, -3.5, 0],
      ['bed', -2.7, -2.6, 0],
    ],
    more: [['stove', 3.2, 0.5, 3]],
  },
  farmB: {
    door: [0, 1.4],
    rooms: [['u', 1.7, 0.2, 1.5]],
    spots: [
      ['cupboard', -2.6, -3.25, 0],
      ['table', -2.4, 1.5, 0],
      ['chest', 4.5, 1.9, 3],
      ['bed', 3.7, -2.4, 0],
    ],
    more: [['stove', -4.4, 0, 1]],
  },
  trailer: {
    door: [-1.2, 1.3],
    rooms: [['u', 2.6, 0.4, 1.3]],
    spots: [
      ['cupboard', -4.6, -1.65, 0],
      ['table', -5, 1.2, 0],
      ['chest', 4.1, -1.65, 0],
      ['bed', 5.9, -0.8, 1],
    ],
    more: [['stove', -2.9, -1.6, 0]],
  },
  school: {
    door: [0, 2],
    rooms: [
      ['u', -3.4, 2.6, 2],
      ['u', 3.4, 2.6, 2],
    ],
    spots: [
      ['desk', -8.6, -5.4, 0],
      ['shelves', -13.4, 0, 1],
      ['desk', 8.6, -5.4, 0],
      ['shelves', 13.4, 0, 3],
      ['locker', -2.8, -2, 1],
      ['cupboard', 1, -6.5, 0],
    ],
    more: [
      ['table', -10.6, -2, 0],
      ['table', -6.6, -2, 0],
      ['table', -10.6, 1.4, 0],
      ['table', -6.6, 1.4, 0],
      ['table', 10.6, -2, 0],
      ['table', 6.6, -2, 0],
      ['table', 10.6, 1.4, 0],
      ['table', 6.6, 1.4, 0],
    ],
  },
  store: {
    door: [0, 2],
    rooms: [],
    spots: [
      ['shelves', -2.6, -1, 1],
      ['shelves', 2.6, -1, 1],
      ['desk', -3.4, 3.8, 0],
      ['shelves', -2.4, -6.1, 0],
      ['cupboard', 2.6, -6.1, 0],
    ],
    more: [
      ['shelves', -2.6, 1.2, 1],
      ['shelves', 2.6, 1.2, 1],
      ['crate', 4.6, 4.6, 0],
    ],
  },
  church: {
    door: [0, 2],
    rooms: [],
    spots: [
      ['table', 0, -5.2, 0],
      ['cupboard', -3.2, -7, 0],
      ['chest', 3.2, -7, 0],
    ],
    more: [
      ['pew', -2.3, 3.4, 0],
      ['pew', 2.3, 3.4, 0],
      ['pew', -2.3, 1.2, 0],
      ['pew', 2.3, 1.2, 0],
      ['pew', -2.3, -1, 0],
      ['pew', 2.3, -1, 0],
    ],
  },
  tobacco: {
    door: [0.3, 1.9],
    rooms: [],
    spots: [
      ['crate', -3.5, -4, 0],
      ['bales', 3, -4.3, 0],
      ['shelves', -4.2, 1, 1],
    ],
    more: [['bales', 3.4, 0.5, 1]],
  },
  redbarn: {
    door: [0, 3.4],
    rooms: [],
    spots: [
      ['bench', -4.8, -1, 1],
      ['crate', 4.3, -6.6, 0],
      ['bales', -3.6, -6.8, 0],
    ],
    more: [
      ['bales', 4.6, 2.6, 1],
      ['bales', 4.6, 0.6, 1],
      ['crate', -4.6, 4.5, 0],
    ],
  },
  post: {
    door: [0, 1.5],
    rooms: [['v', -1, 0, 1.5]],
    spots: [
      ['desk', -2.3, 1.4, 0],
      ['locker', 3.6, 1.8, 3],
      ['safe', 3.2, -4.5, 0],
      ['shelves', -3.6, -3, 1],
    ],
    papers: ['desk', 'safe'],
  },
  clinic: {
    door: [0, 2],
    rooms: [['v', 0.4, 0, 1.8]],
    spots: [
      ['desk', 3.6, 4.4, 0],
      ['cupboard', -5.6, 4, 1],
      ['cupboard', -3.6, -7.6, 0],
      ['shelves', 5.6, -3.6, 3],
      ['chest', 2.6, -7.6, 0],
    ],
    more: [
      ['bed', -4.9, -3, 0],
      ['bed', -2.2, -3, 0],
    ],
  },
  garage: {
    door: [2.6, 1.5],
    rooms: [['u', 1.1, 0.2, 2]],
    spots: [
      ['bench', -3.6, -4.5, 0],
      ['shelves', -5.6, 0.4, 1],
      ['desk', 4, -3, 0],
      ['locker', 5.6, 1.4, 3],
    ],
    more: [['crate', -4.8, 3.6, 0]],
  },
  station: {
    door: [3.3, 1.5],
    rooms: [['u', 1.3, 0.4, 2]],
    spots: [
      ['locker', -6.6, 0, 1],
      ['locker', -6.6, 3.4, 1],
      ['shelves', -3, -7.1, 0],
      ['cupboard', 4, -7.1, 0],
      ['desk', 5, -2, 0],
    ],
  },
  hamshack: {
    door: [-0.8, 1.3],
    rooms: [],
    spots: [
      ['desk', 0.7, -2.5, 0],
      ['shelves', 1.9, 0.2, 3],
      ['chest', -1.6, -2.6, 0],
    ],
  },
  shed: {
    door: [0, 1.5],
    rooms: [],
    spots: [
      ['bench', -0.4, -2.5, 0],
      ['crate', 2.2, -0.4, 0],
      ['shelves', -2.6, 0.4, 1],
    ],
  },
  weigh: {
    door: [3.4, 1.5],
    rooms: [['u', 1.2, 0.3, 1.6]],
    spots: [
      ['desk', 4.4, -1.9, 0],
      ['locker', 6.6, 1, 3],
      ['desk', -3.4, -1.2, 0],
      ['safe', -6.4, -2.9, 0],
    ],
    papers: ['desk', 'safe'],
  },
  // the family's cabin: the radio room and workshop, the main room with the stove, and the bunk room. back: a second door, at the back.
  // gaps: its windows are holes in the walls that people see, shoot and climb through, with a sill this high in metres
  cabin: {
    door: [0, 1.3],
    back: [1.7, 1.1],
    gaps: 0.95,
    rooms: [
      ['u', -2.4, -0.6, 1.4],
      ['u', 2.6, -0.6, 1.4],
    ],
    spots: [],
    more: [
      ['radio', -5.9, -2, 1],
      ['shelves', -3.45, -3.9, 0],
      ['bench', -2.85, 2.5, 3],
      ['rack', -6.1, 3.2, 1],
      ['woodstove', -1.75, -3.6, 0],
      ['cupboard', 0.1, -3.95, 0],
      ['table', -1.5, 1.4, 1],
      ['counter', 2.2, 2.2, 3],
      ['bed', 5.4, -3.2, 3],
      ['bed', 5.4, -1.1, 3],
      ['bed', 5.4, 2.9, 3],
      ['chest', 2.9, 1.9, 1],
    ],
    panes: [
      ['front', -4.4, 1.1],
      ['front', -1.5, 1.1],
      ['front', 1.3, 1.1],
      ['front', 3.6, 1.1],
      ['back', -5.3, 1.1],
      ['back', 3.6, 1.1],
      ['left', 1, 1.1],
      ['right', 1, 1.1],
    ],
  },
  // the house of the intro, from the bedroom through the storeroom to the garage. open: other openings in the front. panes: windows, as [wall, middle, width]
  ranch: {
    door: [-3, 1],
    open: [[8.5, 4.9]],
    paint: '#cfc9ba',
    rooms: [
      ['u', -7, 1.5, 1.3],
      ['u', 0.5, -2.2, 1.3],
      ['u', 5, -2.2, 1.3],
    ],
    spots: [],
    more: [
      ['bed', -10.4, -3, 0],
      ['chest', -11.5, 1.4, 1],
      ['cupboard', -8.6, 4.1, 2],
      ['tv', -4.6, -4.1, 0],
      ['sofa', -4.6, 0.6, 2],
      ['table', -5.8, 3.4, 0],
      ['counter', -1.5, -4.05, 0],
      ['fridge', 0, -3.95, 0],
      ['shelves', 1.7, 4.1, 2],
      ['shelves', 3.9, 4.1, 2],
      ['rack', 4.6, 0.9, 3],
      ['bench', 0.95, 1.1, 1],
      ['crate', 3.9, -3.8, 0],
      ['shelves', 1.8, -4.1, 0],
      ['bench', 11.5, -0.6, 3],
      ['shelves', 6.4, -4.1, 0],
      ['shelves', 10.6, -4.1, 0],
    ],
    panes: [
      ['front', -10.4, 1],
      ['front', -8.4, 1],
      ['front', -5.6, 1.9],
      ['front', -0.6, 1],
      ['front', 2.7, 1],
      ['back', -7.5, 1],
      ['back', -10, 1],
      ['back', 3, 1],
    ],
  },
};
// What turns up in places with no stock of their own, as [thing, weight]
const FINDS = {
  empty: [
    ['food', 45],
    ['parts', 20],
    ['batt', 14],
    ['meds', 10],
    ['ammo', 11],
  ],
  lived: [
    ['food', 70],
    ['batt', 12],
    ['meds', 12],
    ['ammo', 6],
  ],
  shed: [
    ['parts', 60],
    ['food', 12],
    ['batt', 16],
    ['ammo', 12],
    ['carbatt', 8],
  ],
  army: [
    ['ammo', 40],
    ['meds', 18],
    ['food', 20],
    ['batt', 14],
    ['charge', 8],
    ['nade', 6],
    ['smoke', 6],
    ['canp', 5],
    ['canr', 4],
    ['helmet', 5],
    ['aidbag', 4],
    ['nvg', 2],
  ],
};
// What the team does with its weapons when you are not firing for them, and how it moves
const RULES = {
  stealth: { name: 'Stealth', gait: 'hidden', text: 'Slow and low. Nobody fires unless they are seen.' },
  patrol: { name: 'Patrol', gait: 'careful', text: 'Walk upright and alert. Hold fire until a fight starts, then shoot back.' },
  attack: { name: 'Attack', gait: 'careful', text: 'Fire at any soldier in range.' },
  ambush: { name: 'Ambush', gait: 'hidden', text: 'Lie still and hold fire until you shoot or they are close. Then everyone fires at once.' },
};
const RADIO = {
  voice: 120, // this close to the cabin or the camp people hear you without a radio (Brad)
  pass: 2500, // how far someone with a ham handheld looks for walkie-talkies to pass an order on to
  weak: 8, // dB in hand below which the screen calls a signal weak
  // MHz, dBm
  frs: { name: 'FRS handheld', mhz: 462.6, hi: 33, lo: 27, rx: -114, drain: 0.8 },
  ham: { name: 'Ham handheld', mhz: 146.5, hi: 37, lo: 27, rx: -119, drain: 1.2 },
  camp: { name: 'Beat-up military set', top: 43, ear: 6 }, // the 20 W setting works only once it is repaired. ear: how much better it hears then, in dB, or nobody with a handheld could answer from further out
  scanner: { name: 'Scanner', mhz: 153, rx: -119, drain: 0.6 },
};
const LP_RX = -125,
  LP_ANT = 9,
  ENEMY_TX = 40;
const PEOPLE = [
  // skill: their job. roles: what they can do, see SKILL. Rachel can learn more and teach them (school.js)
  {
    id: 'emily',
    name: 'Emily Marsh',
    skill: 'medic',
    roles: ['medic'],
    weapon: 'pistol',
    kit: 'Trauma bag',
    wears: 'Quilted vest over a gray-blue jacket, dark trousers',
    bio: 'Emergency room nurse, married to Brad. Grew up in these hills, and has people in Flag Pond and Asheville.',
  },
  {
    id: 'brad',
    name: 'Brad Marsh',
    skill: 'police officer',
    roles: ['soldier'],
    weapon: 'ar15',
    kit: 'Field dressing, wire cutters',
    wears: 'Cap, olive jacket, scarf, jeans',
    bio: '38. A cop, and 10th Mountain before that, with two tours in Afghanistan. Brother of Derek and Rachel, married to Emily. Sleeps badly.',
  },
  {
    id: 'derek',
    name: 'Derek Marsh',
    skill: 'scout',
    roles: ['scout'],
    weapon: 'rifle',
    kit: 'Binoculars, snares',
    wears: 'Camouflage hunting jacket, jeans, brimmed hat',
    bio: 'Brother of Brad and Rachel, married to Amanda. Has hunted these ridges every fall for years, and has friends in Flag Pond and Asheville.',
  },
  {
    id: 'amanda',
    name: 'Amanda Marsh',
    skill: 'cryptographer',
    roles: ['cryptographer'],
    weapon: 'rifle',
    kit: 'Notebooks, code wheel',
    wears: 'Wool cap, wine-red wool coat, scarf, brown trousers',
    bio: 'Married to Derek. Does crosswords in pen, and has never met a code she could leave alone.',
  },
  {
    id: 'jake',
    name: 'Jake Ashby',
    skill: 'mechanic',
    roles: ['mechanic'],
    weapon: 'lever',
    kit: 'Tool roll, wire, tape',
    wears: 'Wool cap, canvas work coat, jeans, tool belt',
    bio: 'Married to Rachel. If it has an engine or an antenna, he can bring it back.',
  },
  {
    id: 'rachel',
    name: 'Rachel Ashby',
    skill: 'teacher',
    roles: ['radio operator'],
    weapon: 'pistol',
    kit: 'Wire antenna, Morse key',
    wears: 'Blue hooded jacket, headset, spectacles, tan trousers',
    bio: 'Sister of Brad and Derek, married to Jake. Taught school. Learns anything, and can teach it to anyone. Runs the radio.',
  },
];
// What people can wear beside armor, a ruck and a uniform. Brad, Dec 25, 2026: "gear that can be found and or worn by any player. Its up to the player to
// decide who gets what and what suits each role best." So each is ordinary gear (it goes into GEAR below) with a use of its own. The numbers are Claude's.
// slot: one thing in each. short: what it does, for the list to choose from. size: squares when packed. lb: pounds. model: the figure in Blender that wears it. leaves: with the hood and cape of leaves, and the face covered
// hide: how far off someone is seen, as a share: [lying or standing still, moving]. Clothes and a hood both count. grid: squares of its own, for what they carry. aid: how much faster they dress wounds.
// handy: the share of the time that charges, wires and wrecking take. eyes: how much further they make things out on the map. gain: dB on the group's radio
// night: they see in the dark. hard: a helmet, which stops handguns, buckshot and splinters
const WEARS = {
  ghillie: {
    slot: 'suit',
    name: 'ghillie suit',
    many: 'ghillie suits',
    size: [4, 3],
    lb: 8,
    model: 'scout',
    leaves: true,
    wears: 'Ghillie suit: netting full of dead leaves and grass over camouflage, with a hood',
    short: 'hides best',
    does: 'Harder to see than in anything else, above all lying still, but not in snow. It has its own hood, so a leaf hood adds nothing',
    hide: [0.55, 0.8],
    hint: 'Deer hunters around the orchard and the sawmill sat out whole days without being seen.',
  },
  recon: {
    slot: 'suit',
    name: 'recon suit',
    many: 'recon suits',
    size: [3, 3],
    lb: 5,
    model: 'scout',
    wears: 'Camouflage jacket and trousers, carrier, knee pads',
    short: 'hides',
    does: 'Harder to see, moving or still. Goes with a leaf hood',
    hide: [0.86, 0.88],
    hint: 'The Guard had scouts with the convoy that was wrecked. Their gear may still be in the trucks.',
  },
  patrol: {
    slot: 'suit',
    name: 'set of patrol gear',
    many: 'sets of patrol gear',
    size: [3, 3],
    lb: 5,
    model: 'bradwar',
    wears: 'Field cap, headset, olive jacket, carrier, camouflage trousers',
    short: '8 more squares',
    does: 'Pouches of its own, 8 squares',
    grid: [4, 2],
    hint: 'A Guard unit slept at the old school, and left in a hurry.',
  },
  medgear: {
    slot: 'suit',
    name: 'set of medic’s gear',
    many: 'sets of medic’s gear',
    size: [3, 3],
    lb: 5,
    model: 'emilywar',
    wears: 'Gray-blue jacket, carrier with bandage pouches, blue gloves',
    short: 'dresses wounds faster',
    does: 'Dresses wounds half again as fast',
    aid: 1.5,
    hint: 'The ambulance crew at the fire station had carriers for bad calls.',
  },
  mechgear: {
    slot: 'suit',
    name: 'set of mechanic’s gear',
    many: 'sets of mechanic’s gear',
    size: [3, 3],
    lb: 6,
    model: 'jakewar',
    wears: 'Wool cap, goggles, canvas work coat, black carrier, tool belt, knee pads',
    short: 'faster sabotage',
    does: 'Charges, wires and wrecking take a third less time',
    handy: 0.67,
    hint: 'Tate fixed trucks for the Guard, and was paid in whatever they had.',
  },
  mapgear: {
    slot: 'suit',
    name: 'set of map reader’s gear',
    many: 'sets of map reader’s gear',
    size: [3, 3],
    lb: 4,
    model: 'amandawar',
    wears: 'Wool cap, headset, scarf, wine-red jacket, carrier with a map case',
    short: 'sees further',
    does: 'Sees patrols from further off on the map, and counts them better',
    eyes: 1.15,
    hint: 'Somebody watched the valley from the fire tower, night and day, with maps and a headset.',
  },
  radiogear: {
    slot: 'suit',
    name: 'set of radio operator’s gear',
    many: 'sets of radio operator’s gear',
    size: [3, 3],
    lb: 5,
    model: 'rachelwar',
    wears: 'Blue hooded jacket, headset, carrier with two radios',
    short: 'radio reaches further',
    does: 'A longer antenna: the group’s radio reaches further, for the enemy’s ears too',
    gain: 3,
    hint: 'Whoever ran the ham shack also went out with radios on their chest.',
  },
  helmet: {
    slot: 'head',
    name: 'helmet',
    many: 'helmets',
    size: [2, 2],
    lb: 3,
    wears: 'a helmet',
    short: 'stops pistol rounds',
    does: 'Stops one pistol round or buckshot to the head, and some grenade splinters. No rifle round',
    hard: 0.7,
  },
  unhelmet: {
    slot: 'head',
    name: 'blue helmet',
    many: 'blue helmets',
    size: [2, 2],
    lb: 3,
    wears: 'a peacekeeper’s blue helmet',
    short: 'stops pistol rounds, easy to see',
    does: 'Stops the same as any helmet, but blue is easier to see',
    hard: 0.7,
    hide: [1.1, 1.1],
  },
  leafhood: {
    slot: 'over',
    name: 'leaf hood',
    many: 'leaf hoods',
    size: [2, 2],
    lb: 2,
    wears: 'a leaf hood and cape, with a face mask',
    short: 'hides',
    does: 'Harder to see, above all while still, but not in snow. Goes over any clothes and any helmet',
    hide: [0.8, 0.92],
    hint: 'Miller hunted turkeys behind the farm, and the store sold to hunters. Enemy marksmen wear leaf hoods too.',
  },
  nvg: {
    slot: 'eyes',
    name: 'night vision goggles',
    many: 'night vision goggles',
    size: [2, 1],
    lb: 1,
    wears: 'night vision goggles',
    short: 'sees in the dark',
    does: 'Sees soldiers in the dark, without a light that gives you away',
    night: true,
  },
  aidbag: {
    slot: 'belt',
    name: 'aid pouch',
    many: 'aid pouches',
    size: [2, 2],
    lb: 2,
    wears: 'an aid pouch',
    short: 'dresses wounds faster',
    does: 'Dresses wounds a quarter faster',
    aid: 1.25,
  },
  dutybelt: {
    slot: 'belt',
    name: 'duty belt',
    many: 'duty belts',
    size: [2, 2],
    lb: 2,
    wears: 'a duty belt',
    short: '4 more squares',
    does: 'Pouches of its own, 4 squares',
    grid: [2, 2],
  },
  // Brad, Dec 25, 2026: "The ruck would be like a 9x9 grid of squares", "a backpack would only be a 4x6 grid". The other two are Claude's
  ruck: {
    slot: 'back',
    name: 'ruck',
    many: 'rucks',
    size: [3, 3],
    lb: 6,
    wears: 'a ruck',
    short: '9 by 9 squares',
    does: 'The biggest there is, 81 squares',
    grid: [9, 9],
    hint: 'Soldiers carry them. The Guard left some in the convoy and at the old school.',
  },
  hikepack: {
    slot: 'back',
    name: 'hiking pack',
    many: 'hiking packs',
    size: [3, 3],
    lb: 4,
    wears: 'a hiking pack',
    short: '6 by 8 squares',
    does: 'Tall and light, 48 squares',
    grid: [6, 8],
    hint: 'The store sold them to people who walked the trail, and hunters used them too.',
  },
  backpack: {
    slot: 'back',
    name: 'backpack',
    many: 'backpacks',
    size: [2, 3],
    lb: 2,
    wears: 'a backpack',
    short: '4 by 6 squares',
    does: 'Everyone has one, 24 squares',
    grid: [4, 6],
  },
  satchel: {
    slot: 'back',
    name: 'shoulder bag',
    many: 'shoulder bags',
    size: [2, 2],
    lb: 1,
    wears: 'a shoulder bag',
    short: '4 by 3 squares',
    does: 'Small, and weighs next to nothing, 12 squares',
    grid: [4, 3],
  },
};
const WEAR_SLOTS = { suit: 'Clothes', over: 'Hood', head: 'Head', eyes: 'Eyes', belt: 'Belt', back: 'Pack' };
// Where some of it waits. The rest is on the enemy: see LOOT.worn
const WEAR_AT = {
  CONVOY: { recon: 1, leafhood: 1, helmet: 1 },
  ORCHARD: { ghillie: 1 },
  SAWMILL: { ghillie: 1 },
  FARM: { leafhood: 1 },
  STORE: { leafhood: 1 },
  SCHOOL: { patrol: 1, helmet: 1 },
  CLINIC: { aidbag: 1 },
  STATION: { medgear: 1, aidbag: 1 },
  GARAGE: { mechgear: 1 },
  TOWER: { mapgear: 1, nvg: 1 },
  HAMSHACK: { radiogear: 1 },
};
// Packs that wait somewhere. Apart from the rest, because games saved before Dec 26, 2026 get these too
const PACK_AT = {
  CONVOY: { ruck: 2 },
  SCHOOL: { ruck: 1, satchel: 1 },
  STORE: { hikepack: 1 },
  ORCHARD: { hikepack: 1 },
  STATION: { backpack: 1 },
  GARAGE: { carbatt: 2 },
  QUARRY: { carbatt: 1 },
};
const PACK_START = { brad: 'ruck', derek: 'ruck' }; // everyone else begins with a backpack
for (const k in WEARS) GEAR[k] = { name: WEARS[k].name, many: WEARS[k].many, size: WEARS[k].size };
// fire: strength in a fight. noise: how far away a patrol will hear it, in metres. use: rounds spent in a fight on the map
// rounds: what someone usually carries. per: rounds in one magazine, box, drum or belt, whose name is in pack. lb: weight in pounds
const WEAPONS = {
  ar15: { name: 'AR-15', fire: 1.6, noise: 2600, rounds: 90, use: 30, per: 30, pack: ['magazine', 'magazines'], lb: 7 },
  ak: { name: 'AK rifle', fire: 1.2, noise: 2600, rounds: 60, use: 25, per: 30, pack: ['magazine', 'magazines'], lb: 8 },
  m4: { name: 'M4', fire: 1.6, noise: 2600, rounds: 90, use: 30, per: 30, pack: ['magazine', 'magazines'], lb: 7 },
  rpk: { name: 'RPK machine gun', fire: 1.7, noise: 2800, rounds: 150, use: 50, per: 75, pack: ['drum', 'drums'], lb: 11 },
  pkm: { name: 'PKM machine gun', fire: 2, noise: 3200, rounds: 100, use: 60, per: 100, pack: ['belt', 'belts'], lb: 17 },
  m249: { name: 'M249 machine gun', fire: 1.9, noise: 2800, rounds: 200, use: 60, per: 100, pack: ['belt', 'belts'], lb: 17 },
  m110: { name: 'M110 scoped rifle', fire: 1.5, noise: 2900, rounds: 40, use: 8, per: 20, pack: ['magazine', 'magazines'], lb: 15 },
  svd: { name: 'SVD Dragunov', fire: 1.5, noise: 3000, rounds: 30, use: 8, per: 10, pack: ['magazine', 'magazines'], lb: 10 },
  rifle: { name: 'Hunting rifle', fire: 1, noise: 3000, rounds: 20, use: 6, per: 20, pack: ['box', 'boxes'], lb: 8 },
  shotgun: { name: 'Shotgun', fire: 1.1, noise: 2200, rounds: 20, use: 6, per: 20, pack: ['box', 'boxes'], lb: 7 },
  lever: { name: 'Lever action rifle', fire: 1.1, noise: 2300, rounds: 20, use: 6, per: 20, pack: ['box', 'boxes'], lb: 7 },
  pistol: { name: 'Pistol', fire: 0.55, noise: 1300, rounds: 30, use: 12, per: 15, pack: ['magazine', 'magazines'], lb: 2 },
  bow: { name: 'Hunting bow', fire: 0.5, noise: 0, rounds: 12, use: 3, per: 6, pack: ['bundle', 'bundles'], lb: 4 },
  none: { name: 'Unarmed', fire: 0, noise: 0, rounds: 0, use: 0, per: 0, lb: 0 },
};
// What people can carry, in squares. Everything has a size, [wide, high], and can be turned. Brad, Dec 25, 2026: "ammo would be 1 square, but a magazine
// for an M4 would be 2 squares, a radio battery 1 square but a car battery would be 4 squares". The other sizes are Claude's.
// What they usually carry for their gun is on the belt and takes no squares. Packs and pouches that are worn have their grid in WEARS, and gear its size in GEAR
const CARRY = {
  pockets: [4, 2],
  vest: [3, 2], // three pouches for a rifle magazine each
  size: {
    food: [2, 2],
    batt: [1, 1],
    meds: [1, 2],
    parts: [2, 2],
    ammo: [1, 1],
    rep: [3, 4],
    decoy: [3, 3],
    ham: [1, 2],
    frs: [1, 2],
    scanner: [2, 2],
    found: [1, 2],
    foundf: [1, 2],
  },
  mags: { pistol: [1, 1], rpk: [2, 2], pkm: [2, 2], m249: [2, 2], rifle: [1, 1], shotgun: [1, 1], lever: [1, 1], bow: [3, 1] }, // one magazine or box, by gun
  mag: [1, 2], // and for any other
  car: 4, // radio batteries that a car battery charges, once it is at camp
  lb: {
    food: 2,
    batt: 3,
    meds: 2,
    parts: 4,
    ammo: 1,
    rep: 12,
    decoy: 8,
    ham: 1,
    frs: 0.5,
    scanner: 1,
    found: 1,
    vest: 18,
    soft: 5,
    uni: 4,
    foundf: 0.5,
    charge: 8,
    carbatt: 35,
    arrows: 0.5,
    canr: 1,
    canp: 0.5,
    nade: 1,
    smoke: 1,
    trip: 1,
    hatchet: 3,
    fellaxe: 5,
  },
  easy: 30, // pounds that slow nobody down
  slow: 0.007, // share of their pace lost for each pound above that
  most: 0.4, // and the most they lose
  takeUp: 10, // minutes to pick up a decoy or a repeater
};
// What else stands in the storeroom of the intro, beside what the game itself uses: [name, size, pounds, what whoever packs it says]
const HOME_GEAR = {
  sleeping: ['Sleeping bag', [3, 3], 4, 'It gets cold up there.'],
  tentbag: ['Tent', [4, 2], 5, 'A roof, wherever we stop.'],
  tarpbag: ['Tarp', [2, 2], 2, 'Half a tent, at half the weight.'],
  stove: ['Camp stove', [2, 2], 2, 'Hot food, with hardly any smoke.'],
  filter: ['Water filter', [1, 2], 1, 'Any creek is drinking water with this. Best pound in here.'],
  water: ['Two gallons of water', [3, 2], 17, 'Seventeen pounds. There is water where we are going.'],
  cans: ['Box of canned food', [3, 3], 15, 'A lot to eat, and a lot to carry.'],
  coat: ['Winter coat', [3, 2], 3, 'I will want this at three in the morning.'],
  rope: ['Rope', [2, 2], 4, 'Somebody always needs rope.'],
  axe: ['Hatchet', [1, 3], 3, 'Firewood, and more besides.'],
  maps: ['Paper maps', [1, 2], 1, 'A phone is no map without a signal.'],
  crank: ['Hand-crank radio', [2, 1], 2, 'It hears the news, and needs no socket.'],
  laptop: ['Laptop', [3, 2], 5, 'If this is what I think it is, there will be nowhere to plug it in.'],
  album: ['Photo album', [2, 3], 4, 'I know. But I will not get these back.'],
};
// How people cross the ground. speed and seen are multipliers
const TRAVEL = {
  fast: { name: 'Fast', text: 'Roads and open ground. Quick and easy to spot.', speed: 1.25, seen: 1.4, word: 'FAST' },
  // called careful in orders and saved games
  careful: { name: 'Patrol', text: 'Normal, alert walking, by the easiest way.', speed: 1, seen: 1, word: '' },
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
  // the jobs whose name is not a role
  'police officer': 'Steadier in a fight and at sabotage. Deputies think twice before arresting one of their own',
  teacher: 'Can learn any role, and teach it to the others. Sends Morse from the tent; strings a wire antenna when stopped, which reaches further',
  // the roles
  scout: 'Sees further, is harder to see, and files better reports',
  soldier: 'Steadier in a fight and at sabotage',
  mechanic: 'Fixes radios and vehicles twice as fast, and better. Builds with fewer parts; good at sabotage',
  medic: 'Treats wounds in the field and heals people faster',
  'radio operator': 'Sends Morse from the tent; strings a wire antenna when stopped, which reaches further',
  cryptographer: 'Tests your codes and works on intercepts faster',
};
// What Rachel learns and teaches at camp, in hours of lessons. They are held by day, and go at half speed while either of them has the radio
const LESSON = { learn: 10, books: 20, teach: 20, most: 2, day: [7, 22], busy: 0.5 }; // books: when nobody at camp can show her. most: roles for anyone but her
const ROLE_DOES = { scout: 'scouting', soldier: 'fighting', mechanic: 'repairs', medic: 'medicine', 'radio operator': 'the radio', cryptographer: 'codes' };
// Where everything stands, in metres east (x) and south (y) of the map's north-west corner. The towns other than Flag Pond are invented
const PLACE_DEFS = [
  { id: 'FLAGPOND', name: 'Flag Pond', kind: 'town', x: 3560, y: 2080, n: 11, church: true },
  { id: 'RICEBEND', name: 'Rice Bend', kind: 'town', x: 3710, y: 6800, n: 9 },
  { id: 'RICECREEK', name: 'Rice Creek', kind: 'town', x: 2950, y: 5040, n: 5, church: true },
  { id: 'HIGGINS', name: 'Higgins Creek', kind: 'town', x: 5630, y: 4550, n: 4 },
  { id: 'BRIDGE', name: 'Sams Creek Bridge', kind: 'checkpoint', x: 4130, y: 4420, n: 2 },
  { id: 'TRUCKSTOP', name: 'I-26 Truck Stop', kind: 'checkpoint', x: 3440, y: 8620, n: 2 },
  { id: 'GAP', name: 'Sams Gap', kind: 'sight', x: 3270, y: 9020, n: 0 },
  { id: 'OVERLOOK', name: 'Sams Gap Overlook', kind: 'sight', x: 3650, y: 8170, n: 0 },
  { id: 'SCHOOL', name: 'Old School', kind: 'loot', x: 3690, y: 1720, n: 1, loot: { food: 7, batt: 1, parts: 1 } },
  { id: 'CLINIC', name: 'Valley Clinic', kind: 'loot', x: 4110, y: 5880, n: 1, loot: { meds: 5, batt: 1 } },
  { id: 'STORE', name: 'Country Store', kind: 'loot', x: 3660, y: 2200, n: 1, loot: { food: 10, batt: 3, ammo: 4 } },
  { id: 'GARAGE', name: 'Tate Garage', kind: 'loot', x: 4210, y: 4760, n: 1, loot: { parts: 6, batt: 2 } },
  { id: 'HAMSHACK', name: 'Ham Shack', kind: 'loot', x: 2480, y: 4490, n: 1, loot: { parts: 4, batt: 2, ham: 1, scanner: 1 } },
  { id: 'FARM', name: 'Miller Farm', kind: 'loot', x: 1520, y: 6060, n: 2, loot: { food: 9, parts: 1, ammo: 2 } },
  { id: 'ORCHARD', name: 'Orchard', kind: 'loot', x: 2820, y: 4090, n: 1, loot: { food: 8 } },
  { id: 'SAWMILL', name: 'Sawmill', kind: 'loot', x: 2250, y: 2740, n: 2, loot: { parts: 5, food: 1 } },
  { id: 'QUARRY', name: 'Quarry', kind: 'loot', x: 5570, y: 5750, n: 1, loot: { parts: 3, batt: 2 } },
  { id: 'STATION', name: 'Fire Station', kind: 'loot', x: 3840, y: 6400, n: 1, loot: { meds: 2, batt: 3, frs: 1, food: 3 } },
  { id: 'CONVOY', name: 'Wrecked Convoy', kind: 'loot', x: 4960, y: 3960, n: 0, loot: { batt: 4, parts: 3, food: 3, meds: 1, ammo: 8 } },
  { id: 'TOWER', name: 'Fire Tower', kind: 'peak', x: 1960, y: 3780, n: 0, loot: { parts: 2, batt: 1 } },
  { id: 'GAPHILL', name: 'Gap Hill', kind: 'peak', x: 3460, y: 8960, n: 0, snap: 0 },
  { id: 'LOOKOUT', name: 'Lookout Ledge', kind: 'hide', x: 2940, y: 8760, n: 0 }, // deep woods. Sees the gap and the truck stop from outside the distance at which soldiers spot anyone in cover
  { id: 'EASTTOP', name: 'Big Bald', kind: 'peak', x: 9620, y: 4980, n: 0 },
];
// Hilltops where the enemy may listen: one of the first two, and one of the last two
const LP_SPOTS = [
  { x: 5600, y: 1800 },
  { x: 3000, y: 1380 },
  { x: 4700, y: 6800 },
  { x: 1200, y: 6200 },
];
// Buildings. w, d and h are real metres: width along the front, depth, and height to the top. LIFE turns them into the size they are drawn,
// to match people on foot. look: how the stand-in is drawn until art/blender has a model of the same name. m: what its walls are, for bullets
const LIFE = 5;
const STRUCT = {
  farmA: { w: 7.5, d: 8, h: 6, porch: 2, look: 'house' },
  farmB: { w: 10, d: 7.5, h: 6.5, porch: 2, look: 'house' },
  trailer: { w: 14, d: 4.3, h: 3.8, porch: 1.2, look: 'trailer' },
  ranch: { w: 24, d: 9, h: 5, look: 'house' }, // these three only in the intro
  colonial: { w: 18.6, d: 8.4, h: 8, look: 'house' },
  cape: { w: 12, d: 8, h: 6.5, look: 'house' },
  school: { w: 28, d: 14, h: 8, porch: 2, look: 'brick', m: 'hard' },
  store: { w: 11, d: 13, h: 6, porch: 2.5, look: 'store' },
  pumps: { w: 4, d: 1.2, h: 2, look: 'pumps', m: 'car' },
  church: { w: 8.5, d: 15, h: 15, porch: 1.5, look: 'church' },
  cemetery: { w: 14, d: 10, h: 0, look: 'cemetery', open: true },
  tobacco: { w: 9.5, d: 11, h: 10, look: 'tobacco' },
  redbarn: { w: 11, d: 16, h: 9.5, look: 'barn' },
  silo: { w: 4.5, d: 4.5, h: 12, look: 'silo', m: 'hard' },
  post: { w: 8, d: 10, h: 5, look: 'brick', m: 'hard' },
  clinic: { w: 12, d: 16, h: 5, look: 'brick', m: 'hard' },
  garage: { w: 12, d: 10, h: 5.5, look: 'bays', m: 'hard' },
  station: { w: 14, d: 15, h: 7, look: 'bays', m: 'hard' },
  sawmill: { w: 10, d: 24, h: 6.5, look: 'sawmill', open: true },
  hamshack: { w: 4.5, d: 6, h: 3.6, look: 'shed' },
  hammast: { w: 1, d: 1, h: 12, look: 'hammast', open: true },
  shed: { w: 6, d: 6, h: 4, look: 'shed' },
  weigh: { w: 14, d: 7, h: 4.5, look: 'brick', m: 'hard' },
  shelter: { w: 6, d: 4, h: 3.2, look: 'shelter' },
  cabin: { w: 13, d: 8.5, h: 6.1, porch: 2.4, look: 'logs', m: 'log' }, // the family's own: CABIN and cabin.js
};
// What stands at each place. The first building faces the nearest road, back from the spot on the map (back: metres further); the others are [name, metres to its right, metres behind]
// homes: how the houses of a town are mixed. They line its roads
const LAYOUT = {
  FLAGPOND: { homes: ['church', 'post', 'tobacco', 'farmA', 'trailer', 'farmB', 'farmA', 'farmB', 'trailer', 'farmA', 'farmB', 'farmA', 'trailer', 'farmB'] },
  RICEBEND: { homes: ['farmB', 'farmA', 'trailer', 'farmA', 'tobacco', 'farmB', 'trailer', 'farmA', 'farmB', 'trailer'] },
  RICECREEK: { homes: ['church', 'farmA', 'farmB', 'tobacco', 'farmA', 'trailer', 'farmB'] },
  HIGGINS: { homes: ['trailer', 'farmA', 'trailer', 'shed'] },
  BRIDGE: { main: 'shed' },
  TRUCKSTOP: { main: 'weigh', back: 11 },
  SCHOOL: { main: 'school' },
  CLINIC: { main: 'clinic' },
  STORE: { main: 'store', back: 4, with: [['pumps', 0, -13]] },
  GARAGE: { main: 'garage' },
  HAMSHACK: { main: 'hamshack', with: [['hammast', 6, 0]] },
  FARM: {
    main: 'farmB',
    with: [
      ['redbarn', 19, 8],
      ['silo', 29, 2],
      ['tobacco', -20, 9],
    ],
  },
  ORCHARD: { main: 'farmA', with: [['tobacco', 19, 6]] },
  SAWMILL: { main: 'sawmill', with: [['shed', 14, 4]] },
  QUARRY: { main: 'shed' },
  STATION: { main: 'station' },
};
// Where the six live when the game begins. The cabin stands behind this spot, which is its yard, and later camps have it in their middle
const CAMP_AT = { x: 1840, y: 5000 };
const BALD = 1560; // metres above the sea where the woods give way to grass
const CONTACT_DEFS = [
  { id: 'MERCER', voice: 'Mercer', who: 'a man with a slow drawl', place: 'FLAGPOND', freq: 146.52 },
  { id: 'DOC', voice: 'Doc Abel', who: 'an older woman, precise', place: 'RICEBEND', freq: 146.55 },
  { id: 'WREN', voice: 'Wren', who: 'young, talks fast', place: 'QUARRY', freq: 147.09 },
];
// Costs in parts and batteries
// Living in the woods. One food feeds one person for one day, and weighs as much as one battery, medicine or part
const SUPPLY = {
  kit: { food: 1, batt: 0, meds: 0 }, // what each person packs unless told otherwise. food is days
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
  solar: { day: 1, sky: [0.55, 1] }, // batteries on a clear day, and what thin cloud leaves of it. Rain clouds: SKY.shade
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
  charge: { name: 'Explosive charge', parts: 3, batt: 1, text: 'Carry it on foot, place it, get clear and set it off. For trucks, posts and people.' },
  trip: {
    name: 'Tripwire',
    parts: 2,
    batt: 0,
    time: 60,
    text: 'Goes across a path with a hand grenade or a charge on the end. Soldiers set it off, or find it. Your own people know where it is.',
  },
  smoke: { name: 'Smoke grenade', parts: 2, batt: 0, time: 90, text: 'Thrown on foot. Nobody sees through the cloud, so it covers people who break away.' },
  arrows: { name: 'Bundle of arrows', parts: 1, batt: 0, time: 60, text: 'Six arrows for a bow. Those that do not break can be picked up again.' },
  canp: { name: 'Pistol suppressor', parts: 2, batt: 0, text: 'Fitted on the Kit screen. Soldiers have to be close to hear the shot.' },
  canr: { name: 'Rifle suppressor', parts: 4, batt: 0, text: 'Fitted on the Kit screen. The shot carries a quarter as far, but it is not silent.' },
  bow: {
    name: 'Hunting bow',
    parts: 3,
    batt: 0,
    text: 'Silent, slow and short. An arrow does not go through a plate: aim at the head, or shoot from the side.',
  },
  ham: { name: 'Repair a ham handheld', parts: 5, batt: 1, text: 'One more radio for a team or a settlement.' },
  service: { name: 'Service the military set', parts: 1, batt: 0, time: 60, text: 'It wears out as it is used. Neglect it and it reaches less, then dies.' },
  cells: { name: 'Rebuild batteries', parts: 3, batt: 0, text: 'Two good batteries out of dead ones.' },
  stove: { name: 'Hidden stove', parts: 3, batt: 0, text: 'Warm nights with no light and little smoke. Has to be left behind if the camp moves.' },
  solar: { name: 'Solar panel', parts: 5, batt: 0, text: 'Up to one battery a day, less under cloud.' },
  // only at the cabin, and they stay there: cabin.js
  trench: {
    name: 'Trenches in the yard',
    cabin: true,
    parts: 1,
    batt: 0,
    time: 600,
    text: 'Banks of earth and logs to fight from. The house is harder to take.',
  },
  shutters: {
    name: 'Heavy shutters',
    cabin: true,
    parts: 3,
    batt: 0,
    time: 240,
    text: 'Leave a slit to shoot through. Nobody climbs in by a window.',
  },
  wires: {
    name: 'Warning wires',
    cabin: true,
    parts: 2,
    batt: 0,
    time: 180,
    text: 'Cans on a line round the clearing. Raiders are heard as early by night as by day.',
  },
  lookout: {
    name: 'Lookout post',
    cabin: true,
    parts: 4,
    batt: 0,
    time: 480,
    text: 'A platform in a tree. Shows patrols that pass by day, and gives more warning of a raid.',
  },
  infirmary: {
    name: 'Infirmary corner',
    cabin: true,
    parts: 2,
    batt: 0,
    time: 240,
    text: 'A clean bed, boiled sheets and good light. Wounds heal faster still.',
  },
  tunnel: {
    name: 'Hidden way out',
    cabin: true,
    parts: 5,
    batt: 0,
    time: 1080,
    text: 'A crawl from under the bunk room to the woods behind. If the cabin falls, everyone can still get out with the radio.',
  },
};
// The colour beside each name in the lists
const SHIRT = {
  scout: '#4f7a3a',
  'police officer': '#5a5f3c',
  mechanic: '#c98a1e',
  medic: '#e9e6dc',
  teacher: '#2f6fa8',
  cryptographer: '#7a4f91',
  volunteer: '#8b8578',
  foe: '#7e2f28',
};
// ---- Ballistics ----
const BODY = { scale: 7.2, reach: 600, dress: 5, spill: 25 }; // scale: people and vehicles are drawn this much larger than life. reach: metres a bullet is followed for.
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
  m44: { name: '.44 Magnum', gr: 240, fps: 1760, bc: 0.205, zero: 100, sight: 0.02, cls: 3, crack: 0.5 }, // out of a rifle's barrel: too fast for a soft vest, and stopped by any plate
  p9: { name: '9mm', gr: 124, fps: 1165, bc: 0.165, zero: 25, sight: 0.015, cls: 2, crack: 0.15 },
  arrow: { name: 'arrow', gr: 420, fps: 280, bc: 0.075, zero: 30, sight: 0.1, cls: 3, crack: 0, cut: 7, stuck: true }, // cut: a broad head does this much more harm than a bullet with as little force. stuck: it goes through nothing
  b00: { name: '00 buckshot', gr: 53.8, fps: 1325, bc: 0.047, zero: 25, sight: 0.015, cls: 2, crack: 0.15 },
};
// How shots look (shotfx.js, dying.js). lit: seconds the flame lights what is round it. reach: how far, in map units, for an ordinary rifle.
// day, night: how bright. mist: how big the burst is where a round goes into someone. spray: how many drops fly on behind them, and how far, in
// map units, something must be behind them to be stained. shove: how much of the push of a round shows when they fall
const SHOTS = { lit: 0.07, reach: 75, day: 0.85, night: 2.6, mist: 1, spray: 10, stain: 42, shove: 0.4 };
// Recoil (recoilOf in ballistics.js). heat: joules a kilogram of powder gives the bullet. gas: the speed, in m/s, at which the powder gas leaves.
// tripod: pounds a gun on a tripod weighs with it. settle: times a second the sights come back from a light gun, and heavy: joules into the shoulder at
// which that takes twice as long. climb: radians the sights rise for each m/s the gun comes back at. back: the share of the climb that comes back by
// itself. The rest you bring down yourself
const RECOIL = { heat: 1.15e6, gas: 1200, tripod: 130, settle: 8, heavy: 9, climb: 0.0046, back: 0.6, side: 0.7 };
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
  door: { heavy: 0.98, rifle: 0.88, small: 0.7, arrow: 0 }, // car doors, glass and seats
  wood: { heavy: 0.95, rifle: 0.8, small: 0.5, arrow: 0 }, // both walls of a frame house or barn
  log: { heavy: 0.8, rifle: 0, small: 0, arrow: 0 }, // a wall of whole logs, as good as a tree
  board: { heavy: 0.97, rifle: 0.9, small: 0.7, arrow: 0 }, // one wall of a house, a door or furniture, once you are inside
  tree: { heavy: 0.8, rifle: 0, small: 0, arrow: 0 }, // a trunk up to THICK
  engine: { heavy: 0.5, rifle: 0, small: 0, arrow: 0 },
  hard: { heavy: 0, rifle: 0, small: 0, arrow: 0 }, // thick trees, sandbags, brick, stone and steel
};
const THICK = 1.4; // trunk radius in map metres from which a tree is thick: 40 cm through at life size
const BAGS = { r: 47, from: 1.02, to: 3.35, top: 0.5 }; // the sandbags round a listening post, as drawn by postSite: an arc, and its height in real metres
const AIM = { chest: 1.27, head: 1.6 }; // height in metres that people aim at
// How far out people are when they judge the distance, as a share of it. The drop they allow for is wrong by as much
const JUDGE = { scout: 0.05, soldier: 0.06, other: 0.14, green: 0.24, foe: 0.1 };
// The firing range of the demo: range.js. Distances in metres on foot, as everywhere in a fight. None of this is part of the game
const RANGE = {
  at: { x: 9400, y: 9500 }, // an empty corner of the valley, made flat while the range is open. The targets are to the north
  who: 'brad', // who shoots. The game's spread and pace are the same for all of them
  // each distance has a soldier to shoot at and a paper target beside it. man, paper: how far to the right of the middle they stand
  rows: [
    { d: 25, man: -21, paper: -11 },
    { d: 50, man: -13, paper: -5 },
    { d: 100, man: -2, paper: 5 },
    { d: 200, man: 15, paper: 22 },
    { d: 300, man: 44, paper: 54 },
    { d: 400, man: 87, paper: 100 },
    { d: 500, man: 144, paper: 160 },
  ],
  // soldiers with something in front of them. x: how far to the right. m: what it is made of, as in COVER; 'tree' is a trunk of radius r
  cover: {
    d: 60,
    back: 9,
    list: [
      { x: 30, m: 'wood', name: 'Wood wall' },
      { x: 43, m: 'tree', r: 1, name: 'Small tree' },
      { x: 54, m: 'tree', r: 1.9, name: 'Big tree' },
      { x: 67, m: 'hard', name: 'Brick wall' },
      { x: 92, m: 'car', name: 'Car' },
    ],
  },
  end: 560, // the bank of earth that stops everything
  side: [-75, 215], // and the ones on either side
  paper: 1.2, // width and height of a paper target, in real metres. Its middle is as high as a chest
  up: 3, // seconds before a target that fell stands up again
  mend: 12, // and before one that was only hurt is as good as new
  mags: 4, // magazines always left
  charges: 9,
  holes: 200, // the most shown on one paper
  // the enemy's tripod guns, which nobody can carry in the game. Fired by one person here, with about half the spread soldiers get from them
  heavy: {
    dshk: {
      gun: { cd: 0.1, spread: 0.03, auto: true, slow: 0.5 },
      as: { name: 'DShK heavy machine gun', noise: 3600, per: 50, pack: ['belt', 'belts'], lb: 75 },
    },
    m2: {
      gun: { cd: 0.11, spread: 0.028, auto: true, slow: 0.5 },
      as: { name: 'M2 heavy machine gun', noise: 3600, per: 100, pack: ['belt', 'belts'], lb: 84 },
    },
  },
  // the order they are listed in
  list: ['pistol', 'shotgun', 'lever', 'bow', 'ar15', 'm4', 'ak', 'rifle', 'm110', 'svd', 'rpk', 'm249', 'pkm', 'dshk', 'm2'],
};
// The three on the other side who are known by name, and the jobs people ask of you. Rules in named.js, the page in namedview.js.
// Brad decided on an officer, a soldier who robs homes and a corrupt peacekeeper. The names and everything else here are suggestions.
// What is heard may be wrong. right: how often each kind of source has it right. Two that agree, or your own eyes, settle a thing
const NAMED = {
  right: { town: 0.75, prisoner: 0.85, papers: 0.95, friends: 0.9 },
  hear: 0.3, // chance each morning that a town you live in, or that has a radio, tells you something
  ask: { mins: 90, tells: [0.55, 0.9], talk: 0.15 }, // asking on purpose: the chance of an answer, from a wary town to one that is with you, and that a wary one talks about it
  line: 0.4, // chance that people in the aid line talk about the captain
  see: [450, 220], // from how far they are known by sight, by day and by night
  waits: 4320, // the longest your people lie in wait for somebody
  spot: 260, // how close an order must be to its place on the map
  people: {
    ri: {
      title: 'The officer who signs as Seventeen',
      name: 'Colonel Ri Tae-gwang',
      short: 'Colonel Ri',
      was: 'Commands the Korean forces in the valley',
      rumor: 'Every order to the soldiers here is signed with a number, Seventeen. Nobody says the name.',
      topics: ['look', 'name', 'stay', 'trip'],
      guards: 4, // with him in the car and at each stop
    },
    pak: {
      title: 'The soldier with the rings',
      name: 'Corporal Pak Jong-min',
      short: 'Corporal Pak',
      was: 'Robs homes as he likes',
      rumor: 'One of the soldiers takes what he wants from people’s homes, and wears their wedding rings.',
      topics: ['look', 'name', 'patrol', 'town', 'stash'],
    },
    voss: {
      title: 'The crooked peacekeeper',
      name: 'Captain Adrian Voss',
      short: 'Captain Voss',
      was: 'Runs the UN aid truck',
      rumor: 'The UN aid truck leaves the border full and gets here half empty. Somebody is selling the rest.',
      topics: ['look', 'name', 'sells', 'deal'],
    },
  },
  topic: {
    look: 'Looks',
    name: 'Name',
    stay: 'Sleeps',
    trip: 'Travels',
    patrol: 'Patrol',
    town: 'Robs homes in',
    stash: 'Hides it',
    sells: 'Sells',
    deal: 'Meets buyers',
  },
  // [what is so, or one of them picked for each game, and what is wrongly said]
  look: {
    ri: ['Walks with a cane', 'Never without black gloves', 'Tall, with a scar through one eyebrow', 'Grey hair, and a coat to his ankles'],
    pak: ['A burn on the back of one hand', 'A chipped front tooth', 'Very young, with a shaved head', 'Whistles when he walks'],
    voss: ['A red beard', 'Clean boots, whatever the weather', 'A gold watch over his sleeve', 'Smokes small cigars'],
  },
  name: {
    ri: ['Colonel Ri Tae-gwang', 'Colonel Ryu Tae-hwan', 'General Ri Gwang-su'],
    pak: ['Corporal Pak Jong-min', 'Corporal Paek Jong-su', 'Sergeant Pak Sang-min'],
    voss: ['Captain Adrian Voss', 'Captain Andrew Foss', 'Major Adrian Vos'],
  },
  sells: ['Medicine, and the names people give for aid', 'Medicine. He never gives the soldiers a name'],
  stay: ['TRUCKSTOP', 'BRIDGE', 'STATION', 'SCHOOL'],
  trips: { to: ['BRIDGE', 'STATION', 'SCHOOL', 'CLINIC'], hours: [9, 12, 15, 18], every: 3, stay: 150 }, // days between, and minutes he stays
  robs: { towns: ['FLAGPOND', 'RICEBEND', 'RICECREEK'], chance: 0.35, usual: 0.75, hour: 14 }, // each day, and how often it is his usual town
  stash: { at: ['FARM', 'ORCHARD', 'SAWMILL', 'QUARRY', 'GARAGE'], hours: [21, 23], every: 2 },
  deal: { at: ['CLINIC', 'GARAGE', 'STATION', 'ORCHARD'], hours: [19, 22] }, // on the evening of each day the UN comes
  plans: {
    mins: 40,
    odds: { base: 0.3, report: 0.2, scout: 0.15, away: 0.15, each: 0.06, book: 0.15 }, // each: for everyone past the second. book: easier at the post office
    near: 60, // on foot, how close to the building they have to stand
    missed: 0.25, // chance that he sees his papers have been gone through
  },
  car: { near: 350, late: 2880, slow: 2, new: 2880 }, // after his death: minutes that orders take longer, how many times as long, and until the next one comes
  next: { name: 'Major Choe Yong-su', calm: 0.5, up: 20 }, // who comes after him: how fast alert falls then, and what it rises by
  grab: { base: 0.65, strong: 0.15, each: 0.05, most: 0.9 }, // taking the corporal alone. strong: a soldier or a police officer
  revenge: 0.6, // chance that his patrol takes his death out on the town he robbed
  turned: { found: 0.06, next: 0.5 }, // a day, and when the next officer arrives: he is found out
  loot: { trust: 30, other: 12 }, // for bringing it to those it was taken from, or to somebody else
  buy: { for: { batt: 1, ammo: 2 }, meds: 2, food: 3, lots: 3, sold: 0.3, fame: 12, waits: 5760 }, // waits: they wait this long for him, because the UN does not come every day
  ledger: 40,
  expose: { trust: 8, fame: 15, food: 1.5 }, // food: how much more aid there is under an honest officer
  squeeze: { ends: 0.06, fame: 15 },
  jobs: {
    first: [3, 4], // days before a town first asks
    every: [2, 4],
    trust: 35,
    due: 4320,
    list: ['truck', 'family', 'book'],
    truck: { to: ['BRIDGE', 'STATION', 'CLINIC'], hours: [10, 14, 17], guards: 3, trust: 12 },
    family: { n: [2, 3], mins: 20, pace: 0.8, trust: 15, run: 0.35 }, // run: chance that they are lost when a patrol gives chase
    book: { mins: 30, trust: 8 },
  },
};

// Resistance groups: people of a town who act on their own by your orders. The rules are in groups.js. Times in minutes, distances in map metres,
// chances from 0 to 1. Brad's: never more than eight in a group, two or three possible leaders, orders by radio or runner, and that a group without
// one of the six is less reliable and more likely to be found. Every number is Claude's
const GROUPS = {
  most: 8, // people in a group, its leader among them (Brad)
  least: 3,
  raised: 2, // groups you can raise in one valley
  trust: 50, // what a town must think of you before it stands behind one
  cost: 8, // trust each member costs
  talk: 90, // how long asking takes
  muster: 45, // and gathering them, once you have named the leader
  offers: [2, 3], // how many could lead (Brad)
  word: 0.75, // how often what the neighbors say about someone is so
  skill: [0.3, 0.9], // what a leader is worth, which nobody tells you. 1 is as good as one of the six
  near: 250, // how close one of the six must be to take command, bring news or pass on an order
  net: 5, // minutes between looks at whether camp can hear them
  call: 60, // minutes between the short calls a group makes while it is out and in contact. The enemy can hear them
  seen: 1.3, // how much further off soldiers pick out a group on its own than a team of yours
  caught: 0.14, // chance for each of them when soldiers see the group and it scatters
  taken: 0.4, // how many of those are taken alive
  watch: { mins: 240, off: 0.5 }, // off: how often a poor leader's count of soldiers is wrong, at skill 0
  raid: { base: 0.2, skill: 0.35, watched: 0.2, each: 0.03, guard: 0.03, risk: [0.3, 0.85], haul: { food: [3, 7], ammo: [2, 5], meds: [0, 2], batt: [0, 2] } },
  // big: a road with army trucks all day (I-26). small: any other road. come: chance an hour that something worth stopping comes by
  convoy: {
    wait: 480,
    road: 160,
    big: { come: 0.45, guards: [4, 8] },
    small: { come: 0.1, guards: [2, 4] },
    haul: { food: [6, 12], ammo: [3, 6], meds: [1, 3], batt: [1, 3] },
    risk: [0.4, 0.8],
  },
  foot: 3, // how many more than FIELD.maxPeople can be on foot when one of the six leads a group
  // What the neighbors say. [when it is so, when it is not]. The first two are about how good a leader someone is, the rest about what they are like
  says: {
    able: [
      ['Hunted these ridges for thirty years, and never came home empty.', 'Has not been past the county line with a rifle.'],
      ['Was a sergeant in the Guard before the war.', 'Talks about the army, but nobody remembers them going.'],
      ['Ran the volunteer fire company. People did what they said.', 'Could not get four people to mend a fence together.'],
      ['Walked two families over the mountain in the first winter, and lost nobody.', 'Got lost on Higgins Ridge with a map in their hand.'],
    ],
    careful: 'Never took a risk they did not have to.',
    hothead: 'Quick to anger. Lost a brother at the bridge, and wants it paid for.',
    proud: 'Never once said they were wrong, not in forty years.',
    steady: 'Does what was agreed. No more, and no less.',
  },
};
// The living valley: deer, dogs, hunting, and the people met between towns. The rules are in living.js.
// Distances in map metres, times in minutes, unless it says otherwise. None of the numbers are from Brad
const WILDS = {
  deer: {
    cell: 900, // the woods are divided into squares this wide, and each may have one herd
    stay: 180, // then they are somewhere else
    chance: { day: 0.26, dusk: 0.5, night: 0.34 }, // that a square has one. dusk: also at dawn
    n: [1, 4],
    buck: 0.35, // chance that one of them has antlers
    clear: { town: 420, place: 260, road: 90, camp: 420 }, // how far they keep from people
    near: 150, // how close a group on the map must pass to startle them
    rate: { fast: 0.5, careful: 0.17, hidden: 0.04, drive: 0.6 }, // chance a minute, right beside them
    tell: 750, // a patrol this close may see them run
    come: 0.35, // and this is the chance that it wonders why
    warn: 900, // your people see deer running from soldiers this far off
    off: 170, // how far out the patrol is about where you were
    rest: 45, // before the same group can startle others
    // on foot. How far off they notice someone, by how that person moves; look: how much further off they lift their heads
    foot: { fast: 175, careful: 105, hidden: 48, still: 40 },
    look: 1.45,
    think: [0.5, 1.4], // seconds between seeing you and running
    run: 50, // a second
    see: 420, // how far off they are drawn
    shot: 700, // a shot sends off all of them within this
    hits: { half: 2.7, wide: 0.9, low: 2.3, top: 5.6 }, // the body, side on and end on, and from which height to which
    note: 330, // a patrol this close sees them go
    noteCome: 0.75,
  },
  hunt: {
    work: 210,
    // chance to get a deer: with anyone who has a gun, with a scout, for each further hunter (two at most)
    base: 0.36,
    scout: 0.24,
    each: 0.07,
    bow: 0.6, // with a bow the chance is this much of it, but nobody hears
    night: 0.35,
    open: 0.35, // in open country instead of in the woods
    rain: 0.4, // rain, or snow while it falls, takes this much of the chance
    trail: 0.3, // snow that lies shows where they went
    herd: 0.25, // added when deer really are close by
    food: [6, 9],
    dress: 7, // seconds on foot
    heat: 10,
    come: [6, 20], // minutes until a patrol that heard the shot is sent
    heard: 0.7, // chance that one is, for a single shot
    least: 250, // from a town or a place
  },
  dogs: {
    homes: { FLAGPOND: 2, RICEBEND: 2, RICECREEK: 1, HIGGINS: 1, FARM: 1 },
    names: { FLAGPOND: ['Biscuit', 'Duke'], RICEBEND: ['Sadie', 'Copper'], RICECREEK: ['Bo'], HIGGINS: ['Belle'], FARM: ['Rusty'] },
    near: 270, // on the map: how close a group comes before they bark
    rate: { fast: 0.95, careful: 0.6, hidden: 0.3, drive: 1 }, // chance each time a group comes in, by night
    day: 0.45, // by day strangers are common, and people take less notice
    know: 50, // trust from which the dogs of a town know you
    hear: 850, // a patrol this close hears it
    come: 0.28,
    again: 240,
    warn: 480, // soldiers this close to a town where you are set them off
    fed: 4320, // how long a dog remembers who fed it
    // on foot
    foot: { fast: 150, careful: 95, hidden: 42, still: 30 },
    dark: 1.25,
    bark: [0.5, 1.6], // seconds between barks
    note: 330, // soldiers this close turn to look
    noteCome: 0.35, // chance, every three seconds of barking
    walk: 9,
    run: 34,
    feed: 1.5, // seconds
  },
  bands: {
    meet: 260, // on the map, when there is a clear view
    foot: 330, // from here on they are people on foot
    pace: 48, // metres a minute
    first: { refugees: [500, 1300], looters: [1500, 3000] },
    every: { refugees: [700, 1700], looters: [1800, 3600] },
    most: 4, // about at the same time
    known: 720, // how long what was reported stays on the map
    wait: 240, // before the same group meets the same people again
    talk: 26, // on foot
    out: { n: [2, 4], kids: [0, 2] }, // a family on the road. The children walk with them and nothing can hit them
    news: 2600, // soldiers they may have passed
    off: 260,
    feed: 2, // days of food
    trust: { feed: 7, point: 3, shot: -12 },
    stays: 0.5, // chance that someone who was helped takes up with the town they reach
    sells: { feed: 0.04, point: 0.12, pass: 0.06, slip: 0 }, // chance that one of them tells soldiers where you were
    tail: 0.12, // chance that soldiers are following them
    tailed: 380,
  },
  looters: {
    n: [2, 4],
    stay: [150, 420], // at each place they go through
    keep: 0.5, // of what they find there is left
    cache: 70, // they find a cache this close to their way
    lives: 4320, // before they leave the valley
    sees: { fast: 0.85, careful: 0.5, hidden: 0.18, drive: 1 }, // chance that they have seen you as well
    scare: { base: 0.28, each: 0.32, most: 0.9 }, // holding them up: chance that they give in when you are as strong as they are, and added for each time stronger
    pay: 2, // days of food
    away: { base: 0.65, hidden: 0.15 }, // slipping off when they have seen you
    loot: { food: [1, 4], ammo: [0, 2], meds: [0, 1], batt: [0, 1] },
    thanks: 6, // trust in the closest town, when they are finished
    thanksReach: 3500,
    risk: { won: 0.35, lost: 0.7 },
    shot: 0.1, // of that risk is death, and this is a wound
    wound: 0.6,
  },
  kids: {
    of: 4, // one child for this many people in a town, three at most
    most: 3,
    out: [8.5, 17.2], // hours
    from: 16, // how far from their own door they play
    walk: 7,
    run: 21,
    shy: 95, // armed strangers this close send them in
    soldiers: 420,
    in: [50, 120], // seconds
  },
};
