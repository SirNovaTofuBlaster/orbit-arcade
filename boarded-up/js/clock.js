// what time of day, season and weather each wave has. Only the wave and the number of the city go in, so friends always agree without sending anything.
// Four waves of day and four of night; a new season every eight waves
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'], HOURS = ['day', 'day', 'day', 'evening', 'night', 'night', 'night', 'dawn'];
const SKY = { spring: ['clear', 'rain', 'haze', 'rain', 'storm', 'clear'], summer: ['clear', 'clear', 'haze', 'storm', 'clear'], autumn: ['fog', 'rain', 'haze', 'fog', 'storm', 'clear'], winter: ['snow', 'snow', 'fog', 'snow', 'blizzard', 'clear'] };
const chance = (n, k) => { let a = (n * 2654435761 + k * 40503) >>> 0; a = Math.imul(a ^ (a >>> 15), 2246822519); a = Math.imul(a ^ (a >>> 13), 3266489917); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
export const hour = (w) => HOURS[(Math.max(1, w) - 1) % 8], season = (w) => SEASONS[Math.floor((Math.max(1, w) - 1) / 8) % 4], dark = (w) => hour(w) === 'night';
// it holds for two waves. The first ones are always clear, and winter always opens with snow
export const sky = (seed, w) => { const s = season(w), l = SKY[s], i = Math.floor((Math.max(1, w) - 1) / 2); return i < 1 ? 'clear' : i % 16 === 12 ? 'snow' : l[Math.floor(chance(i + (seed % 9973) * 13, 5) * l.length)]; };
// what it does to the fight: more runners in the dark, less to see in fog, slow going in snow
const FELT = { fog: [0.85, 1, 1], storm: [0.93, 1, 1], snow: [1, 0.9, 0.95], blizzard: [0.88, 0.84, 0.92] };
export const felt = (seed, w) => { const [sight, dead, crew] = FELT[sky(seed, w)] || [1, 1, 1]; return { sight, dead, crew, runners: dark(w) ? 1.45 : 1 }; };
