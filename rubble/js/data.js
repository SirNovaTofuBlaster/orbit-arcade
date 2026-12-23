// Every weapon, what it needs first, and the upgrades that help all of them.
// kind says how it behaves (see blast.js). R: how far away a brick wall still just breaks. view: how much map to show.
const w = (id, name, science, cost, col, row, needs, extra, text, o) => ({ id, name, science, cost, col, row, needs, extra, text, size: 1, ...o });
export const AGES = ['Siege', 'Gunpowder', 'Air power', 'High tech', 'Nuclear', 'Space', 'Beyond'];
export const LIST = [
  w('trebuchet', 'Trebuchet', '', 0, 0, 0, [], 'Heavier stone', 'Lobs a boulder. Good at knocking over one tall building.', { kind: 'shot', view: 95, r: 1.9, mass: 7.5, tough: 9, stone: true }),
  w('greek', 'Greek fire', 'Alchemy', 32000, 0, 1, ['trebuchet'], 'Burns longer', 'A pot of burning oil. The fire spreads from building to building.', { kind: 'fire', R: 4, area: 9, view: 95 }),
  w('cannon', 'Cannon', 'Metallurgy', 45000, 0, 2, ['trebuchet'], 'Keeps rolling', 'A flat iron ball. In one side of a building and out of the other.', { kind: 'shot', view: 95, r: 0.85, mass: 6, tough: 8, speed: 78 }),
  w('broadside', 'Broadside', 'Shipbuilding', 120000, 1, 2, ['cannon'], 'More guns', 'Five cannons fired one after another along the street.', { kind: 'broadside', view: 105, r: 0.8, mass: 6, tough: 8, speed: 78, n: 5, gap: 5 }),
  w('mortar', 'Mortar', 'Gunpowder shells', 110000, 1, 1, ['cannon', 'greek'], 'Extra shell', 'Your first real explosion. Drops in from above, so nothing hides behind a tower.', { kind: 'drop', R: 7, view: 80, time: 1.5, loft: 60, size: 0.5 }),
  w('howitzer', 'Howitzer', 'Rifled barrels', 150000, 1, 0, ['mortar'], 'Extra shell', 'A bigger shell that takes the bottom out of an office block.', { kind: 'drop', R: 11, view: 95, time: 1.1, loft: 40, size: 0.7 }),
  w('rockets', 'Rocket barrage', 'Rocketry', 200000, 1, 3, ['broadside'], 'More rockets', 'Fourteen rockets spread over a whole block.', { kind: 'salvo', R: 6.5, n: 14, more: 4, spread: 21, view: 125, size: 0.45 }),
  w('blockbuster', 'Blockbuster', 'Flight', 240000, 2, 0, ['howitzer'], 'Extra bomb', 'One heavy bomb from a plane. Named for what it does.', { kind: 'drop', R: 27, view: 145, time: 1.7, loft: 90, size: 1.3, plumb: true }),
  w('carpet', 'Carpet bombing', 'Bombers', 300000, 2, 1, ['blockbuster'], 'More bombs', 'A line of bombs right across the city.', { kind: 'carpet', R: 10, n: 11, more: 3, gap: 11, view: 170, size: 0.8 }),
  w('quake', 'Earthquake bomb', 'Seismology', 380000, 2, 2, ['carpet'], 'Aftershocks', 'Goes off deep underground. Everything above it falls over.', { kind: 'quake', R: 44, view: 160, size: 1.5 }),
  w('cluster', 'Cluster bomb', 'Fuses', 300000, 2, 3, ['rockets'], 'More bomblets', 'Splits open in the air and rains small bombs.', { kind: 'cluster', R: 4.6, n: 34, more: 10, spread: 32, view: 135, size: 1.1 }),
  w('cruise', 'Cruise missile', 'Guidance', 350000, 3, 3, ['cluster'], 'Another missile', 'Follows your pointer all the way in. Best for picking off a jackpot.', { kind: 'cruise', R: 23, view: 170, size: 1 }),
  w('fuelair', 'Fuel-air bomb', 'Chemistry', 500000, 3, 1, ['quake', 'cluster'], 'Hotter cloud', 'Fills the streets with vapour, then lights it.', { kind: 'cloud', R: 38, view: 190, size: 1.3 }),
  w('atomic', 'Atomic bomb', 'Fission', 800000, 4, 1, ['fuelair', 'cruise'], 'Second shockwave', 'Flash, shockwave, mushroom cloud. Most of the centre goes.', { kind: 'nuke', R: 100, view: 420, time: 2.1, loft: 130, size: 1.7, plumb: true }),
  w('hydrogen', 'Hydrogen bomb', 'Fusion', 1200000, 4, 0, ['atomic'], 'Second shockwave', 'Set off by an atomic bomb. Hardly anything is left standing.', { kind: 'nuke', R: 150, view: 560, time: 2.3, loft: 190, size: 2.4, plumb: true }),
  w('rods', 'Rods from orbit', 'Rocket science', 1100000, 5, 1, ['atomic'], 'More rods', 'Tungsten poles dropped from space. No explosive, just speed.', { kind: 'rods', R: 24, n: 5, more: 2, gap: 34, view: 210 }),
  w('laser', 'Orbital laser', 'Space flight', 1400000, 5, 0, ['hydrogen'], 'Another beam', 'A beam from orbit. It burns wherever you point, so draw with it.', { kind: 'laser', view: 200, width: 9, secs: 8, pace: 50 }),
  w('tornado', 'Weather machine', 'Climate control', 1300000, 5, 2, ['rods'], 'Lasts longer', 'A tornado that goes where you point.', { kind: 'twister', view: 190, reach: 23, secs: 12 }),
  w('asteroid', 'Asteroid strike', 'Orbital mechanics', 2000000, 6, 0, ['laser', 'rods'], 'Breaks into pieces', 'Drags a rock out of the sky and leaves a crater you could see from space.', { kind: 'rock', R: 135, view: 470 }),
  w('antimatter', 'Antimatter bomb', 'Particle physics', 2600000, 6, 1, ['asteroid', 'tornado'], 'Chain reaction', 'A few grams. Whatever it touches stops existing.', { kind: 'anti', R: 125, view: 470 }),
  w('blackhole', 'Black hole', 'Gravity', 4000000, 6, 2, ['antimatter'], 'Bigger finish', 'Tears the city off the ground, swallows it, then goes bang.', { kind: 'hole', R: 190, view: 470, secs: 10 }),
];
export const ARMS = Object.fromEntries(LIST.map((q) => [q.id, q]));
export const PERKS = [
  { id: 'map', name: 'Treasure map', what: 'One more jackpot in every city.', cost: 40000 },
  { id: 'domino', name: 'Domino effect', what: 'Falling buildings pay 15% more.', cost: 50000 },
  { id: 'cover', name: 'Insurance', what: 'Raises the least a city can pay you.', cost: 15000 },
];
// what the levels do to a weapon in flight
export const mods = (up = [0, 0, 0]) => ({ size: 1 + up[0] * 0.1, power: 1 + up[1] * 0.3, extra: up[2] });
