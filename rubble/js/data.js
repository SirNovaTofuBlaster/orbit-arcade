// Every weapon, what it needs first, and the upgrades that help all of them.
// kind says how it behaves (see blast.js). R: how far away a brick wall still just breaks.
const w = (id, name, science, cost, col, row, needs, extra, o) => ({ id, name, science, cost, col, row, needs, extra, size: 1, ...o });
export const AGES = ['Siege', 'Gunpowder', 'Air power', 'High tech', 'Nuclear', 'Space', 'Beyond'];
export const LIST = [
  w('trebuchet', 'Trebuchet', '', 0, 0, 0, [], 'Heavier stone', { kind: 'shot', r: 1.9, mass: 7.5, tough: 9, stone: true }),
  w('greek', 'Greek fire', 'Alchemy', 32000, 0, 1, ['trebuchet'], 'Burns longer', { kind: 'fire', R: 4, area: 9 }),
  w('cannon', 'Cannon', 'Metallurgy', 45000, 0, 2, ['trebuchet'], 'Keeps rolling', { kind: 'shot', r: 0.85, mass: 6, tough: 8, speed: 78 }),
  w('boulder', 'Rolling boulder', 'Quarrying', 80000, 0, 3, ['cannon'], 'Rolls longer', { kind: 'roller', r: 4.2, pace: 26, secs: 8 }),
  w('broadside', 'Broadside', 'Shipbuilding', 120000, 1, 2, ['cannon'], 'More guns', { kind: 'broadside', r: 0.8, mass: 6, tough: 8, speed: 78, n: 5, gap: 5 }),
  w('mortar', 'Mortar', 'Gunpowder shells', 110000, 1, 1, ['cannon', 'greek'], 'Extra shell', { kind: 'drop', R: 7, time: 1.5, loft: 60, size: 0.5 }),
  w('howitzer', 'Howitzer', 'Rifled barrels', 150000, 1, 0, ['mortar'], 'Extra shell', { kind: 'drop', R: 11, time: 1.1, loft: 40, size: 0.7 }),
  w('rockets', 'Rocket barrage', 'Rocketry', 200000, 1, 3, ['broadside'], 'More rockets', { kind: 'salvo', R: 6.5, n: 14, more: 4, spread: 21, size: 0.45 }),
  w('blockbuster', 'Blockbuster', 'Flight', 240000, 2, 0, ['howitzer'], 'Extra bomb', { kind: 'drop', R: 27, time: 1.7, loft: 90, size: 1.3, plumb: true }),
  w('carpet', 'Carpet bombing', 'Bombers', 300000, 2, 1, ['blockbuster'], 'More bombs', { kind: 'carpet', R: 10, n: 11, more: 3, gap: 11, size: 0.8 }),
  w('quake', 'Earthquake bomb', 'Seismology', 380000, 2, 2, ['carpet'], 'Aftershocks', { kind: 'quake', R: 44, size: 1.5 }),
  w('napalm', 'Napalm', 'Petrochemistry', 330000, 3, 0, ['blockbuster'], 'Longer line', { kind: 'napalm', R: 6, n: 9, more: 3, gap: 12, size: 0.6 }),
  w('cluster', 'Cluster bomb', 'Fuses', 300000, 2, 3, ['rockets'], 'More bomblets', { kind: 'cluster', R: 4.6, n: 34, more: 10, spread: 32, size: 1.1 }),
  w('cruise', 'Cruise missile', 'Guidance', 350000, 3, 3, ['cluster'], 'Another missile', { kind: 'cruise', R: 23, size: 1 }),
  w('fuelair', 'Fuel-air bomb', 'Chemistry', 500000, 3, 1, ['quake', 'cluster'], 'Hotter cloud', { kind: 'cloud', R: 38, size: 1.3 }),
  w('railgun', 'Railgun', 'Electromagnetism', 450000, 3, 2, ['quake'], 'Extra slug', { kind: 'rail', bore: 2.3 }),
  w('atomic', 'Atomic bomb', 'Fission', 1000000, 4, 1, ['fuelair', 'cruise'], 'Second shockwave', { kind: 'nuke', R: 100, time: 2.1, loft: 130, size: 1.7, plumb: true }),
  w('hydrogen', 'Hydrogen bomb', 'Fusion', 1800000, 4, 0, ['atomic'], 'Second shockwave', { kind: 'nuke', R: 150, time: 2.3, loft: 190, size: 2.4, plumb: true }),
  w('mirv', 'Split warhead', 'Miniature warheads', 2000000, 4, 2, ['atomic'], 'Extra warhead', { kind: 'mirv', R: 46, n: 5, spread: 95 }),
  w('volcano', 'Volcano', 'Deep drilling', 2100000, 4, 3, ['mirv'], 'Erupts longer', { kind: 'volcano', R: 13, spread: 95, secs: 9 }),
  w('rods', 'Rods from orbit', 'Rocket science', 1600000, 5, 1, ['atomic'], 'More rods', { kind: 'rods', R: 24, n: 5, more: 2, gap: 34 }),
  w('laser', 'Orbital laser', 'Space flight', 2200000, 5, 0, ['hydrogen'], 'Another beam', { kind: 'laser', width: 9, secs: 8, pace: 50 }),
  w('tornado', 'Weather machine', 'Climate control', 2200000, 5, 2, ['rods'], 'Lasts longer', { kind: 'twister', reach: 23, secs: 12 }),
  w('tsunami', 'Tsunami', 'Tide control', 2600000, 5, 3, ['tornado'], 'Travels further', { kind: 'wave', wide: 80, run: 270, high: 23, pace: 40 }),
  w('asteroid', 'Asteroid strike', 'Orbital mechanics', 3200000, 6, 0, ['laser', 'rods'], 'Breaks into pieces', { kind: 'rock', R: 135 }),
  w('antimatter', 'Antimatter bomb', 'Particle physics', 4200000, 6, 1, ['asteroid', 'tornado'], 'Chain reaction', { kind: 'anti', R: 125 }),
  w('moon', 'The Moon', 'Moving the Moon', 5200000, 6, 2, ['antimatter'], 'Aftershocks', { kind: 'moon', R: 175 }),
  w('blackhole', 'Black hole', 'Gravity', 7500000, 6, 3, ['moon'], 'Bigger finish', { kind: 'hole', R: 190, secs: 10 }),
];
export const ARMS = Object.fromEntries(LIST.map((q) => [q.id, q]));
export const PERKS = [
  { id: 'map', name: '+1 jackpot', cost: 40000 },
  { id: 'domino', name: '+15% for collapses', cost: 50000 },
  { id: 'cover', name: 'Higher minimum pay', cost: 15000 },
];
// what the levels do to a weapon in flight
export const mods = (up = [0, 0, 0]) => ({ size: 1 + up[0] * 0.1, power: 1 + up[1] * 0.3, extra: up[2] });
