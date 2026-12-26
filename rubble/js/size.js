// How big Ultra's machinery is. Boarded Up on a phone gets a pocket version: the same lights, puddles, shade and haze, worked out at sizes a phone's
// graphics chip can keep up without cooking. It's decided once, as the page loads, because the shaders are written with these numbers in them.
const ask = globalThis.location ? new URLSearchParams(location.search) : new Map(), box = (() => { try { return globalThis.localStorage; } catch { return null; } })(), phone = !!globalThis.location && (ask.has('phone') || !!globalThis.matchMedia?.('(pointer: coarse)').matches);
// if the page was killed while it was still starting up in Ultra, it was too much for this phone: next time it's back to normal
export const FELL = phone && box?.getItem('bu-try') === '1'; if (FELL) { box.setItem('bu-ultra', '0'); box.removeItem('bu-try'); }
export const POCKET = !!globalThis.location && location.pathname.includes('/boarded-up') && phone && box?.getItem('bu-ultra') === '1';
// spots: street lamps with real shadows. lm: the map of small lights. probes: the grid for light that bounces. ao, haze, walk: samples per pixel for corners, haze and reflections
export const SIZE = POCKET ? { spots: 2, lm: 512, probes: 64, rays: 6, lampMap: 768, hearthMap: 512, sun: 2048, rain: 2200, turf: 0.3, ao: 8, blur: 2, haze: 6, walk: 16, fine: 3, glare: 3, fogAt: 3, mirrorAt: 2, reach: 62, pixels: 9.6e5 }
  : { spots: 4, lm: 1024, probes: 96, rays: 14, lampMap: 1536, hearthMap: 1024, sun: 4096, rain: 7000, turf: 1, ao: 20, blur: 3, haze: 22, walk: 46, fine: 5, glare: 6, fogAt: 2, mirrorAt: 1, reach: 112, pixels: 0 };
