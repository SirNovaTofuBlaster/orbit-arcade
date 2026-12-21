// Nova Imperium game data: map, planet types, buildings, research, ships and defences.
// Times are in seconds at game speed 1. Production is per minute.

export const MAP_W = 1500;
export const MAP_H = 1100;

// planet types: image key, label, production multipliers
export const PLANET_TYPES = {
  capital: { img: 'hydroponics', label: 'Homeworld', min: 1, cr: 1, en: 1 },
  rocky: { img: 'scrapyard', label: 'Rocky world', min: 1.3, cr: 1, en: 1 },
  desert: { img: 'gold', label: 'Desert world', min: 1.2, cr: 1.1, en: 1 },
  city: { img: 'neon', label: 'City world', min: 0.8, cr: 1.5, en: 1 },
  volcanic: { img: 'sunward', label: 'Volcanic world', min: 1.2, cr: 1, en: 1.2 },
  gas: { img: 'freight', label: 'Gas giant', min: 0.7, cr: 1, en: 1.5 },
  ice: { img: 'command', label: 'Ice world', min: 1, cr: 1.1, en: 1.2 },
  jungle: { img: 'biodomes', label: 'Jungle world', min: 1, cr: 1.2, en: 1 },
  ocean: { img: 'hydroponics', label: 'Ocean world', min: 0.9, cr: 1.3, en: 1 },
  moon: { img: 'airlock', label: 'Barren moon', min: 1.1, cr: 1, en: 1 },
  icegiant: { img: 'lounge', label: 'Ice giant', min: 0.8, cr: 1, en: 1.4 },
};

// Capitals for each player slot (used in this order) and the neutral planets.
export const CAPITALS = [
  { name: 'Thal', x: 170, y: 160, img: 'hydroponics' },
  { name: 'Senna', x: 1330, y: 940, img: 'biodomes' },
  { name: 'Ishka', x: 1330, y: 160, img: 'command' },
  { name: 'Brann', x: 170, y: 940, img: 'sunward' },
];
export const NEUTRALS = [
  ['Orin', 95, 308, 'rocky'], ['Rhee', 362, 233, 'volcanic'], ['Kessa', 260, 354, 'jungle'], ['Vael', 1207, 793, 'icegiant'],
  ['Tir', 1154, 993, 'city'], ['Ost', 1392, 721, 'ice'], ['Ulm', 1337, 373, 'moon'], ['Draxis', 1086, 121, 'desert'],
  ['Halcyon', 1126, 274, 'gas'], ['Morrow', 386, 994, 'ocean'], ['Quell', 189, 727, 'desert'], ['Zeph', 300, 809, 'gas'],
  ['Pell', 1015, 646, 'ocean'], ['Avo', 858, 512, 'rocky'], ['Corda', 714, 714, 'volcanic'], ['Ix', 950, 1033, 'jungle'],
  ['Lumen', 100, 517, 'icegiant'], ['Nadir', 601, 915, 'city'], ['Bryn', 817, 926, 'ice'], ['Calyx', 448, 472, 'moon'],
  ['Dorne', 871, 324, 'city'], ['Esk', 572, 619, 'ice'], ['Fennic', 603, 457, 'moon'], ['Gale', 532, 120, 'desert'],
  ['Hesper', 535, 326, 'gas'], ['Iolan', 788, 212, 'ocean'], ['Jask', 422, 741, 'rocky'], ['Kora', 1212, 535, 'volcanic'],
  ['Lyss', 958, 845, 'jungle'], ['Mirren', 304, 529, 'icegiant'], ['Noct', 967, 208, 'volcanic'], ['Oberon', 846, 749, 'jungle'],
  ['Prax', 1005, 482, 'icegiant'], ['Quorra', 715, 557, 'city'], ['Riven', 735, 73, 'ice'], ['Sorrel', 681, 330, 'moon'],
  ['Tamsin', 72, 798, 'desert'], ['Umbra', 887, 80, 'gas'], ['Vesk', 300, 72, 'ocean'], ['Wyn', 1381, 558, 'rocky'],
  ['Xera', 694, 1026, 'gas'], ['Yorrow', 1092, 868, 'ocean'], ['Zarn', 1177, 401, 'rocky'], ['Astra', 564, 770, 'volcanic'],
];

export const BUILDINGS = {
  mine: { name: 'Mineral Mine', desc: 'Produces minerals. Uses energy.', min: 60, cr: 15, f: 1.5 },
  hub: { name: 'Trade Hub', desc: 'Produces credits. Uses energy.', min: 48, cr: 24, f: 1.5 },
  fusion: { name: 'Fusion Plant', desc: 'Produces the energy your mines and hubs need.', min: 75, cr: 30, f: 1.5 },
  lab: { name: 'Research Lab', desc: 'Unlocks and speeds up research.', min: 200, cr: 400, f: 2 },
  shipyard: { name: 'Shipyard', desc: 'Builds ships and defences, faster at higher levels.', min: 400, cr: 200, f: 2 },
};
export const BUILDING_KEYS = Object.keys(BUILDINGS);

export const TECHS = {
  weapons: { name: 'Weapons', desc: '+10% attack for ships and defences per level.', min: 800, cr: 200, f: 2, lab: 2 },
  shields: { name: 'Shields', desc: '+10% shields per level.', min: 200, cr: 600, f: 2, lab: 2 },
  armour: { name: 'Armour', desc: '+10% hull strength per level.', min: 1000, cr: 0, f: 2, lab: 2 },
  drives: { name: 'Drives', desc: '+10% fleet speed per level.', min: 400, cr: 600, f: 2, lab: 1 },
  mining: { name: 'Mining', desc: '+10% minerals and credits per level.', min: 500, cr: 500, f: 2, lab: 1 },
  astro: { name: 'Astrophysics', desc: '+1 planet you can hold per level.', min: 4000, cr: 2000, f: 1.75, lab: 3 },
  logistics: { name: 'Construction Logistics', desc: 'Queue one more building upgrade per planet, per level.', min: 800, cr: 800, f: 2, lab: 1, max: 4 },
  nanite: { name: 'Nanite Construction', desc: 'Buildings finish 10% faster per level (up to 50%).', min: 2000, cr: 1500, f: 2, lab: 3, max: 5 },
  automation: { name: 'Shipyard Automation', desc: 'Ships and defences build 10% faster per level (up to 50%).', min: 1200, cr: 800, f: 2, lab: 2, max: 5 },
  energy: { name: 'Energy Technology', desc: 'Fusion Plants make 10% more energy per level.', min: 300, cr: 600, f: 2, lab: 1 },
  cargo: { name: 'Cargo Bays', desc: 'Ships carry 20% more loot home per level.', min: 600, cr: 400, f: 2, lab: 2 },
  fortification: { name: 'Fortification', desc: 'Defences get +15% hull and shields per level.', min: 1000, cr: 500, f: 2, lab: 2 },
  espionage: { name: 'Espionage', desc: "For each level you're ahead of a planet's owner, 15% of their defences' shots at your scouts miss.", min: 200, cr: 1000, f: 2, lab: 1 },
};
export const TECH_KEYS = Object.keys(TECHS);

// units: ships fly, defences stay put
export const UNITS = {
  scout: { name: 'Scout', kind: 'ship', desc: 'Spies on planets. Very fast.', min: 100, cr: 200, atk: 0, sh: 0, hull: 100, speed: 400, cargo: 0, req: { shipyard: 1 } },
  fighter: { name: 'Fighter', kind: 'ship', desc: 'Cheap, numerous attack craft.', min: 300, cr: 100, atk: 50, sh: 10, hull: 400, speed: 120, cargo: 50, req: { shipyard: 1 } },
  hauler: { name: 'Hauler', kind: 'ship', desc: 'Carries loot home after raids.', min: 600, cr: 300, atk: 5, sh: 10, hull: 1200, speed: 100, cargo: 5000, req: { shipyard: 2 } },
  frigate: { name: 'Frigate', kind: 'ship', desc: 'Strong all-round warship.', min: 2000, cr: 700, atk: 400, sh: 50, hull: 2700, speed: 150, cargo: 800, req: { shipyard: 3, drives: 2 } },
  carrier: { name: 'Troop Carrier', kind: 'ship', desc: 'Invades planets once their defences fall.', min: 1000, cr: 1000, atk: 0, sh: 25, hull: 2500, speed: 80, cargo: 0, req: { shipyard: 3 } },
  colony: { name: 'Colony Ship', kind: 'ship', desc: 'Settles an empty planet.', min: 3000, cr: 3000, atk: 50, sh: 100, hull: 3000, speed: 60, cargo: 0, req: { shipyard: 2 } },
  battleship: { name: 'Battleship', kind: 'ship', desc: 'Heavy capital ship.', min: 4500, cr: 1500, atk: 1000, sh: 200, hull: 6000, speed: 100, cargo: 1500, req: { shipyard: 5, weapons: 3, drives: 4 } },
  missile: { name: 'Missile Battery', kind: 'defence', desc: 'Cheap planetary defence.', min: 200, cr: 0, atk: 80, sh: 20, hull: 200, req: { shipyard: 1 } },
  laser: { name: 'Laser Turret', kind: 'defence', desc: 'Solid planetary defence.', min: 1500, cr: 500, atk: 250, sh: 100, hull: 800, req: { shipyard: 2, weapons: 2 } },
  railgun: { name: 'Rail Gun', kind: 'defence', desc: 'Heavy planetary defence.', min: 6000, cr: 2000, atk: 1100, sh: 200, hull: 3500, req: { shipyard: 4, weapons: 4 } },
};
export const UNIT_KEYS = Object.keys(UNITS);
export const SHIP_KEYS = UNIT_KEYS.filter((k) => UNITS[k].kind === 'ship');
export const DEF_KEYS = UNIT_KEYS.filter((k) => UNITS[k].kind === 'defence');

export const MISSIONS = {
  attack: { name: 'Attack', desc: 'Fight what is there and bring back loot.' },
  invade: { name: 'Invade', desc: 'Attack, then take the planet with Troop Carriers.' },
  spy: { name: 'Spy', desc: 'Scouts report buildings, fleet and defences.' },
  colonize: { name: 'Colonize', desc: 'A Colony Ship settles an empty planet.' },
  deploy: { name: 'Deploy', desc: 'Move ships to another of your planets.' },
};

export const PLAYER_COLORS = ['#6fd3ff', '#f29a4a', '#c39bff', '#f4f6fa', '#7cc7e8', '#e879b9', '#f2cc4a', '#4caf7a'];
export const AI_NAMES = ['Vex Dominion', 'Korr Hegemony', 'Sable Union', 'Ixari Swarm'];
export const BADGE_KEYS = ['comet', 'rocket', 'ufo', 'helmet', 'satellite', 'moon', 'alien', 'planet'];
