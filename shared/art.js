// Artwork: line icons (24×24 stroke paths), player badges and the logo.

export const BADGES = {
  comet: { name: 'Comet', d: 'M15 9a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM3 3l8.5 8.5M7.5 3l6 6M3 7.5l6 6' },
  rocket: { name: 'Rocket', d: 'M12 2c3 2.2 5 6 5 10l-2 4H9l-2-4c0-4 2-7.8 5-10zM12 8.5a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 1 0 0-3.2zM9 16l-3 2.5V14M15 16l3 2.5V14M10.5 19.5h3' },
  ufo: { name: 'Saucer', d: 'M3 14c0-2 4-3.2 9-3.2s9 1.2 9 3.2-4 3.2-9 3.2-9-1.2-9-3.2zM8 11.2C8 8 9.8 6 12 6s4 2 4 5.2M7 17l-1.5 3M17 17l1.5 3M12 17.2V21' },
  satellite: { name: 'Satellite', d: 'M9 9l6 6M7.5 4.5l4 4-3 3-4-4zM16.5 13.5l4 4-3 3-4-4zM10.5 10.5l3 3M15.5 3.5a5 5 0 0 1 5 5M15.5 6.5a2 2 0 0 1 2 2' },
  helmet: { name: 'Astronaut', d: 'M12 3a8 8 0 0 0-8 8v5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5a8 8 0 0 0-8-8zM7.5 10h9v3.5a2.5 2.5 0 0 1-2.5 2.5h-4a2.5 2.5 0 0 1-2.5-2.5zM12 19v2' },
  moon: { name: 'Moon', d: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.2 6.2 0 0 0 10 10zM16 4.5v3M14.5 6h3' },
  alien: { name: 'Alien', d: 'M12 3c4 0 7 3 7 7.2 0 4.8-4 10.8-7 10.8S5 15 5 10.2C5 6 8 3 12 3zM8 11c1.6 0 3 1.2 3 3-1.8 0-3-1.2-3-3zM16 11c-1.6 0-3 1.2-3 3 1.8 0 3-1.2 3-3zM10.5 17.5h3' },
  planet: { name: 'Planet', d: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM5.5 15.8C3.4 17.4 2.6 18.8 3.2 19.6c1.2 1.6 6.6-.4 12-4.4s8.8-8.6 7.6-10.2c-.6-.8-2.2-.5-4.3.6' },
};

export const DISTRICTS = {
  brown: { name: 'Scrapyard', icon: '#b07a5b', d: 'M14.5 5.5a4 4 0 0 0-5.3 5.3L3.5 16.5l3 3 5.7-5.7a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.3-.7-.7-2.3z' },
  lblue: { name: 'Hydroponics', icon: '#7cc7e8', d: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11zM12 20v-6M12 14c-1.8 0-3-1-3-2.8 1.8 0 3 1 3 2.8zM12 16c1.8 0 3-1 3-2.8-1.8 0-3 1-3 2.8z' },
  pink: { name: 'Neon Quarter', icon: '#e879b9', d: 'M12 4l1.8 4.6L18.5 10l-4.7 1.4L12 16l-1.8-4.6L5.5 10l4.7-1.4zM18 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM5 15.5v3M3.5 17h3' },
  orange: { name: 'Freight Yards', icon: '#f29a4a', d: 'M3 7.5l9-4 9 4-9 4-9-4zM3 7.5v9l9 4 9-4v-9M12 11.5v9M7.5 5.5l9 4' },
  red: { name: 'Sunward Side', icon: '#e5534b', d: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8' },
  yellow: { name: 'Gold Belt', icon: '#f2cc4a', d: 'M7 4h10l4 5.5L12 21 3 9.5zM3 9.5h18M9.5 4L8 9.5 12 21l4-11.5L14.5 4' },
  green: { name: 'Biodomes', icon: '#4caf7a', d: 'M3 19h18M4.5 19a7.5 7.5 0 0 1 15 0M12 19v-6M12 13c-2 0-3.2-1.2-3.2-3.2 2 0 3.2 1.2 3.2 3.2zM12 15c2 0 3.2-1.2 3.2-3.2-2 0-3.2 1.2-3.2 3.2z' },
  dblue: { name: 'Command Deck', icon: '#6f8ff0', d: 'M12 3l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16l-5.1 2.8L8 13 3.7 9l5.8-.7z' },
};

const SIGNAL = 'M12 13v8M8.5 21h7M12 11a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3zM8.6 8.6a5 5 0 0 0 0 7M15.4 8.6a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8';
const CARGO = 'M4 10.5a8 8 0 0 1 16 0zM4 10.5l5.5 5.5M20 10.5L14.5 16M12 10.5V16M8.5 16h7v5h-7zM8.5 18.5h7';

export const SPECIAL = {
  launch: { color: '#4fd1c5', d: BADGES.rocket.d },
  airlock: { color: '#f0a08c', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM9.5 8.5v7M12 7.5v9M14.5 8.5v7' },
  lounge: { color: '#f2cc4a', d: BADGES.planet.d },
  breach: { color: '#e5534b', d: 'M12 3l9.5 17h-19zM12 9.5v5M12 17.2v.3' },
  signal: { color: '#c39bff', d: SIGNAL },
  cargo: { color: '#7cc7e8', d: CARGO },
  dock: { color: '#e6ecf5', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 3v5M12 16v5M3 12h5M16 12h5' },
  reactor: { color: '#f2cc4a', d: 'M13 2L4.5 13.5H11L10 22l8.5-11.5H12z' },
  oxygen: { color: '#7cc7e8', d: 'M8.5 6a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM17 13a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM16 3.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4z' },
  tax: { color: '#b6c2d6', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM8.5 12h7M12 6.5v2M12 15.5v2' },
};

export function tileArt(tile) {
  if (tile.set) return { color: DISTRICTS[tile.set].icon, d: DISTRICTS[tile.set].d };
  if (tile.type === 'utility') return tile.name === 'Reactor' ? SPECIAL.reactor : SPECIAL.oxygen;
  return SPECIAL[tile.type] || SPECIAL.tax;
}

export function icon(d, { size = 24, color = 'currentColor', width = 1.8, cls = '', label = '' } = {}) {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${a11y}><path d="${d}"/></svg>`;
}

export function badge(p, size = 40, ring = '') {
  const b = BADGES[p.badge] || BADGES.comet;
  const inner = Math.round(size * 0.6);
  return `<span class="badge" style="width:${size}px;height:${size}px;background:${p.color};${ring ? `box-shadow:0 0 0 2px var(--panel),0 0 0 4px ${ring}` : ''}" title="${b.name}">${icon(b.d, { size: inner, color: '#0e1420', width: 2 })}</span>`;
}

export function logoMark(size = 120) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true">
  <g transform="rotate(-18 100 104)"><path d="M8 104 A92 26 0 0 1 192 104" fill="none" stroke="#f2cc4a" stroke-width="7" stroke-linecap="round"/></g>
  <circle cx="100" cy="104" r="56" fill="#4fd1c5"/>
  <path d="M52 84 Q100 74 148 84" fill="none" stroke="#2f9e93" stroke-width="7" stroke-linecap="round"/>
  <path d="M45 108 Q100 98 155 108" fill="none" stroke="#2f9e93" stroke-width="5" stroke-linecap="round"/>
  <path d="M56 130 Q100 122 144 130" fill="none" stroke="#2f9e93" stroke-width="6" stroke-linecap="round"/>
  <circle cx="80" cy="66" r="7" fill="#8be6dc"/>
  <g transform="rotate(-18 100 104)"><path d="M8 104 A92 26 0 0 0 192 104" fill="none" stroke="#f2cc4a" stroke-width="7" stroke-linecap="round"/><rect x="176" y="112" width="18" height="12" rx="3" fill="#e6ecf5"/></g>
</svg>`;
}

export function smallMark(size = 32) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 17 A14 5 0 0 1 30 15" fill="none" stroke="#f2cc4a" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="16" r="8.5" fill="#4fd1c5"/><path d="M8.4 13 Q16 11.5 23.6 13" fill="none" stroke="#2f9e93" stroke-width="1.6" stroke-linecap="round"/><path d="M2 17 A14 5 0 0 0 30 15" fill="none" stroke="#f2cc4a" stroke-width="2" stroke-linecap="round"/></svg>`;
}

export const wordmark = (big = 52) => `<span class="wordmark"><span style="font-size:${big}px">ORBIT</span><span class="est" style="font-size:${Math.round(big * 0.44)}px;letter-spacing:${Math.round(big * 0.2)}px">ESTATES</span></span>`;

// Rendered planets (see tools/render_space.py). One per district, plus corners and docks.
const SET_IMG = { brown: 'scrapyard', lblue: 'hydroponics', pink: 'neon', orange: 'freight', red: 'sunward', yellow: 'gold', green: 'biodomes', dblue: 'command' };
const TYPE_IMG = { launch: 'launch', airlock: 'airlock', lounge: 'lounge', breach: 'breach', dock: 'dock' };
export function tileImg(tile) {
  const k = tile.set ? SET_IMG[tile.set] : TYPE_IMG[tile.type];
  return k ? { src: new URL(`./img/${k}.webp`, import.meta.url).href, ringed: k === 'freight' || k === 'lounge', key: k } : null;
}
export const NEBULA = new URL('./img/nebula.webp', import.meta.url).href;
export const planetImg = (k) => new URL(`./img/${k}.webp`, import.meta.url).href;
export const LOUNGE_IMG = new URL('./img/lounge.webp', import.meta.url).href;
