import { create } from './view.js';
import { Sim, crew, GUNS, LADDER, STRIKES, WORKS, CLASSES, workCost, upPrice, UPS } from './sim.js';
import { Mirror, pack, slim, trim } from './sync.js';
import { Room, clean } from './room.js';
import { patch } from './patch.js';
import { RAMP_WAVE } from './yard.js';
import { Intel } from './intel.js';
import * as pc from './panel.js';
import * as pickr from './select.js';

const $ = (id) => document.getElementById(id), view = $('view'), KEYS = Object.keys(CLASSES), ASK = new URLSearchParams(location.search), LOCAL = ASK.has('local'), PHONE = ASK.has('phone') || matchMedia('(pointer: coarse)').matches; // phones and tablets: bigger buttons and a shop that slides out
document.documentElement.classList.toggle('phone', PHONE); document.body.classList.toggle('pc', !PHONE); const intel = new Intel();
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: carry on */ } };
const token = (() => { try { let t = sessionStorage.getItem('oe-token'); if (!t) { t = crypto.getRandomValues(new Uint32Array(4)).join('-'); sessionStorage.setItem('oe-token', t); } return t; } catch { return crypto.getRandomValues(new Uint32Array(4)).join('-'); } })();
const usd = (n) => '$' + Math.floor(n).toLocaleString('en-US'), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// skill pictures
const ICON = { taunt: 'M4 10v4h4l7 4V6l-7 4zM18 9a4 4 0 010 6', slam: 'M12 3v9M8 8l4 4 4-4M4 17h16M6 21h12', wall: 'M4 7h16v10H4zM4 12h16M10 7v5M15 12v5', circle: 'M12 7v10M7 12h10M12 3a9 9 0 100 18 9 9 0 000-18', revive: 'M3 12h4l3-6 4 12 3-6h4', rush: 'M5 6l6 6-6 6M12 6l6 6-6 6', overdrive: 'M13 3L5 13h6l-1 8 9-11h-6z', headshots: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 7a5 5 0 100 10 5 5 0 000-10z', turret: 'M5 20h14M12 20v-6M6 8h9v6H6zM15 11h6', grenade: 'M12 8a6 6 0 100 12 6 6 0 000-12zM10 8V4h5M15 4l3 3', molotov: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 3-6 1 1 1 2 2 2 1-2 0-4 1-7z', chain: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', bot: 'M5 20h14M12 20v-5M5 9h10v6H5zM15 10h6M15 14h6', repair: 'M14 6a4 4 0 015 5l-9 9-4-4 9-9M14 6l3 3', coil: 'M8 20h8M12 20v-4M7 16h10M8 12h8M9 8h6M12 8V3', kill: 'M12 4a7 7 0 00-4 13v3h8v-3a7 7 0 00-4-13zM9.500 11h.1M14.500 11h.1', mark: 'M12 21l-6-9 6-9 6 9z', flash: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3', wave: 'M5 19C9 15 9 9 5 5M11 20c5-5 5-11 0-16M17 20c4-5 4-11 0-16', whirl: 'M12 12a3 3 0 11-3-3M12 12a7 7 0 107 7M12 12a5 5 0 105-5', rage: 'M12 20s-8-5-8-11a4 4 0 018-2 4 4 0 018 2c0 6-8 11-8 11z', cryo: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9', acid: 'M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z', serum: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8', shop: 'M4 5h2l2 10h10l2-7H7M9 19.500h.1M17 19.500h.1' }, icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k] || ICON.mark}"></path></svg>`;
const tool = (d) => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;

const app = { at: 'menu', k: KEYS.includes(read('bu-class')) ? read('bu-class') : 'gunner', name: read('oe-name') || '', code: '', busy: '', ask: (ASK.get('room') || '').toUpperCase().slice(0, 5), error: '', wait: '', no3d: false, strike: null, moved: false, news: [], best: +read('bu-best') || 0, shop: 'guns', open: false, peak: 1, peakAt: -1 };
let z = null, sim = null, room = null, out = [], strikes = [], seed = 0; const held = new Map(), owed = new Map();
const online = () => !!room, boss = () => !room || room.host, mine = () => sim?.you, named = (k) => room?.s?.players.find((p) => p.k === k && p.on)?.name;

const LITE = () => PHONE && read('bu-lite') === '1'; // off unless someone's phone struggles
const ULTRA = () => !PHONE && read('bu-ultra') === '1'; // on only if someone with a strong graphics card asks for it
let frames = 0, since = 0, meter = null; const count = () => { if (!ULTRA()) return; const t = performance.now(); frames++; if (!since) since = t; if (t - since < 1000) return; if (!meter) { meter = document.createElement('div'); meter.style.cssText = 'position:absolute;left:10px;bottom:8px;font:600 12px/1 system-ui,sans-serif;color:#fff;opacity:.55;pointer-events:none;z-index:3'; meter.setAttribute('aria-hidden', 'true'); view.parentElement.append(meter); } meter.textContent = Math.round(frames * 1000 / (t - since)) + ' fps'; frames = 0; since = t; };

// ---------- starting ----------
function build(n, then) { // let the message paint before the heavy work
  app.at = 'play'; app.wait = 'Building the city'; app.strike = null; app.open = false; app.news = []; sim = null; intel.reset(); app.intel = false; seed = n; awake(); draw();
  setTimeout(() => { try { if (!z) { z = create(view, { seed: n, lite: LITE(), ultra: ULTRA(), phone: PHONE, onEvent: heard, onFrame: (q) => { count(); follow(q); } }); z.look(36); z.start(); } else z.load(n); } catch (e) { console.error(e); app.no3d = true; app.wait = ''; return draw(); } z.aim(null); then(); app.wait = ''; draw(); view.focus({ preventScroll: true }); }, 60);
}
function begin() {
  const n = 1 + Math.floor(Math.random() * 1e9), humans = online() ? room.s.players.filter((p) => p.on).map((p) => p.k) : [app.k], team = crew(humans); out = []; strikes = []; owed.clear(); if (online()) { room.team = team; room.phase('play'); room.net.broadcast({ t: 'start', seed: n, team, strikes: [] }); }
  build(n, () => { sim = new Sim({ home: z.g.city.home, block: z.block, floor: z.floor, humans, team }); if (LITE()) sim.most = 240; else if (ULTRA() && !online()) sim.most = 1500; sim.you = sim.men.find((m) => m.k === (online() ? room.who(room.me).k : app.k)); z.attach(sim); });
}
function follower(m) { build(m.seed, () => { sim = new Mirror(z.g.city.home, z.floor, m.team); sim.few = LITE(); sim.you = sim.men.find((q) => q.k === room.who(room.me)?.k); z.attach(sim); for (const [k] of m.strikes) sim.used[k] = (sim.used[k] || 0) + 1; const old = m.strikes.filter((q, i) => q[0] === 'moon' || i >= m.strikes.length - 14); for (const q of old) z.past(...q); if (old.length) z.run(5); }); }
function quit(why = '') { room?.leave(); room = null; sim = null; app.at = 'menu'; app.error = why; app.busy = ''; app.strike = null; z?.pause(); draw(); }
function makeRoom() {
  const r = new Room({ local: LOCAL, token }); r.onRoom = () => { if (r !== room) return; if (r.s.phase === 'lobby' && app.at !== 'lobby') { app.at = 'lobby'; sim = null; z?.pause(); } const me = r.who(r.me); if (me) app.k = me.k; draw(); }; r.onEnd = (why) => r === room && quit(why);
  r.onHost = (m) => { if (r !== room) return; if (m.t === 'start') follower(m); else if (m.t === 's' && sim?.remote) sim.take(m.s, m.e); };
  r.onInput = (p, m) => { const man = sim?.men?.find((q) => q.k === p.k); if (man && r.s.phase === 'play') act(man, m); };
  r.onGone = (p) => { const m = sim?.men?.find((q) => q.k === p.k); if (m) { m.bot = true; say(`${p.name} left`, true); } };
  r.onJoin = (p, c) => { const m = sim?.men?.find((q) => q.k === p.k); if (m) m.bot = false; r.net.send(c, { t: 'start', seed, team: sim.team, strikes }); say(`${p.name} joined`); }; return r;
}
async function net(how) {
  app.name = clean($('name')?.value || app.name || 'Player'); write('oe-name', app.name); app.error = ''; const code = ($('code')?.value || '').trim().toUpperCase(); if (how === 'join' && code.length !== 5) { app.error = 'The code has 5 letters.'; return draw(); }
  app.busy = how; draw(); const r = room = makeRoom(); try { if (how === 'host') await r.open(app.name, app.k); else await r.join(code, app.name, app.k); app.busy = ''; if (app.at === 'menu') app.at = 'lobby'; draw(); } catch (e) { if (room === r) quit(e?.message || "Couldn't connect. Try again."); }
}

// ---------- doing things: straight into the rules here, or as a message to the host ----------
const num = (v) => typeof v === 'number' && Number.isFinite(v);
function act(m, a) {
  if (a.t === 'move') { if (num(a.x) && num(a.z)) sim.move(m, a.x, a.z); } else if (a.t === 'skill') { if ([0, 1, 2].includes(a.i)) sim.skill(m, a.i); } else if (a.t === 'buy') { if (Object.hasOwn(GUNS, a.k)) sim.buy(m, a.k); } else if (a.t === 'up') sim.upgrade(m); else if (a.t === 'give') sim.give(m, pc.GIVE); else if (a.t === 'build') sim.build(a.k); else if (a.t === 'send') { if (sim.rest > 0 || sim.queue.length < 900) sim.send(); }
  else if (a.t === 'strike' && num(a.x) && num(a.z)) { const L = z.g.city.half, c = (v) => Math.max(-L, Math.min(L, v)); sim.strike(a.k, c(a.x), c(a.z), num(a.a) ? a.a : 0); }
}
function go(a) { if (!sim || sim.over) return; if (sim.remote) { room.net.send(a); if (a.t === 'move') { const m = mine(); m.tx = Math.max(-5.75, Math.min(5.75, a.x)); m.tz = Math.max(-4.25, Math.min(4.25, a.z)); } } else act(mine(), a); }

// ---------- what happened ----------
function say(text, bad) { app.news.push({ text, bad, until: Date.now() + 4200 }); }
function heard(e, s) {
  if (online() && boss()) { const o = slim(e, s); o.t = Math.round(s.t * 100) / 100; out.push(o); if (e.type === 'strike') strikes.push([e.k, e.x, e.z, e.a]); }
  if (e.type === 'strike' && s.remote) s.used[e.k] = (s.used[e.k] || 0) + 1;
  if (e.type === 'clear') { say(`Wave ${e.n} cleared  +${usd(e.bonus)}`); if (e.n > app.best) write('bu-best', app.best = e.n); } else if (e.type === 'down') say(`${named(e.m.k) || e.m.name} is down`, true); else if (e.type === 'strike' && online()) say(STRIKES[e.k].name); else if (e.type === 'built') say(`${WORKS[e.k].name} built`); else if (e.type === 'ramp') say('Zombies are climbing the bodies', true); else if (e.type === 'wave' && e.n === RAMP_WAVE) say('High piles of bodies can now be climbed', true); else if (e.type === 'over') draw();
}
// a timer that keeps going when the tab is in the background, so the host switching tabs doesn't freeze everyone
const clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); let last = performance.now();
clock.onmessage = () => {
  const now = performance.now(), gone = Math.min(1, (now - last) / 1000); last = now; if (!sim || app.at !== 'play') return; if (document.hidden && online()) z.run(gone);
  if (online() && boss() && !app.wait) { const e = trim(out), big = e.filter((q) => q.type === 'strike'); out = []; const s = pack(sim); for (const c of room.conns.keys()) { if (room.net.backlog?.(c) > 250000) { if (big.length) owed.set(c, [...(owed.get(c) || []), ...big]); continue; } const more = owed.get(c); owed.delete(c); room.net.send(c, { t: 's', s, e: more ? [...more, ...e] : e }); } }
};
document.addEventListener('visibilitychange', () => { if (!z || online() || app.at !== 'play') return; if (document.hidden) z.pause(); else z.start(); });

// keep a phone's screen on while playing
let lock = null; async function awake() { if (!PHONE || lock || document.hidden || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (app.at !== 'play') rest(); } catch { lock = null; } }
function rest() { lock?.release().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && app.at === 'play') awake(); });
const FULL = () => !PHONE && read('bu-full') === '1', fill = () => { if (FULL() && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }; document.addEventListener('fullscreenchange', () => { if (!PHONE) document.body.classList.toggle('fs', !!document.fullscreenElement); draw(); });
const copyLink = async () => { try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}?room=${room.s.code}`); app.copied = true; draw(); setTimeout(() => { app.copied = false; draw(); }, 1800); } catch { /* the code is on screen anyway */ } };
const wide = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});

// ---------- mouse, fingers and keys ----------
// two fingers: pinch to zoom, twist to turn, slide to look around
let grip = null; const pair = () => { const [a, b] = [...held.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
function pinch() { const n = pair(), o = grip; grip = n; if (!o) return; z.zoom(Math.max(0.8, Math.min(1.25, o.d / n.d))); const t = Math.atan2(Math.sin(n.a - o.a), Math.cos(n.a - o.a)); if (Math.abs(t) < 0.5) z.turn(t); z.pan(n.x - o.x, n.y - o.y); }
view.addEventListener('pointerdown', (e) => { if (!sim) return; view.setPointerCapture(e.pointerId); held.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, far: false }); if (held.size > 1) { for (const p of held.values()) p.far = true; grip = null; } });
view.addEventListener('pointermove', (e) => { if (!sim) return; const touch = e.pointerType === 'touch'; if (held.size > 1) { const p = held.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; if (held.size === 2) pinch(); } return; } if (app.strike && !touch) z.sightTo(...z.at(e.clientX, e.clientY)); const p = held.get(e.pointerId); if (!p) return; if (touch && app.strike) { z.sightBy(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; return; } if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > (touch ? 12 : 7)) p.far = true; if (p.far) { if (p.b === 2 || e.shiftKey) z.turn((p.x - e.clientX) * 0.008); else z.pan(e.clientX - p.x, e.clientY - p.y); } p.x = e.clientX; p.y = e.clientY; });
view.addEventListener('pointerup', (e) => { const p = held.get(e.pointerId); held.delete(e.pointerId); grip = null; if (!p || p.far || p.b !== 0 || !sim) return; if (app.strike) { if (e.pointerType !== 'touch') { z.sightTo(...z.at(e.clientX, e.clientY)); fire(); } return; } const [x, y] = z.at(e.clientX, e.clientY); go({ t: 'move', x: x - sim.hx, z: y - sim.hz }); app.moved = true; draw(); });
view.addEventListener('pointercancel', (e) => { held.delete(e.pointerId); grip = null; }); view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { e.preventDefault(); z?.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });
function fire() { const t = z?.target(); if (!t || !app.strike) return; go({ t: 'strike', k: app.strike, x: t[0], z: t[1], a: t[2] }); lay(null); }
function lay(k) { app.strike = k; z?.aim(k); view.classList.toggle('aim', !!k); draw(); }
const down = new Set(), WALK = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
addEventListener('input', (e) => { if (e.target.id === 'name') app.name = e.target.value; });
addEventListener('keydown', (e) => { if (PHONE || app.at === 'play' || e.key !== 'Enter' || e.repeat || app.busy || e.target.id === 'code' || e.target.closest?.('button, a')) return; e.preventDefault(); document.querySelector('.go .gold:not(:disabled)')?.click(); });
addEventListener('keydown', (e) => {
  if (app.at !== 'play' || !sim || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(), i = '123'.includes(k) && k ? '123'.indexOf(k) : ['q', 'e', 'r'].indexOf(k); if (k === ' ') { if (e.target.closest?.('button') && e.target.matches(':focus-visible')) return; e.preventDefault(); if (!e.repeat && !sim.over) go({ t: 'send' }); return; } if (WALK[k]) { down.add(k); walk(); } else if (i >= 0) { if (!e.repeat) go({ t: 'skill', i }); } else if (k === 'escape' && app.strike) lay(null); else if (k === 'enter' && app.strike) fire(); else if (k === 'f') { if (!e.repeat && !PHONE) wide(); } else if (k === 'z') z.turn(-0.2); else if (k === 'c') z.turn(0.2); else if (k === '+' || k === '=') z.zoom(0.85); else if (k === '-') z.zoom(1.18); else return; e.preventDefault();
});
addEventListener('keyup', (e) => { if (down.delete(e.key.toLowerCase()) && !down.size && mine()) go({ t: 'move', x: mine().x, z: mine().z }); }); addEventListener('blur', () => down.clear());
function walk() { const m = mine(); if (!m || !down.size) return; let x = 0, y = 0; for (const k of down) { x += WALK[k][0]; y += WALK[k][1]; } const l = Math.hypot(x, y); if (!l) return; const a = z.g.view.az, n = 1.5 / l; go({ t: 'move', x: m.x + (x * Math.cos(a) + y * Math.sin(a)) * n, z: m.z + (-x * Math.sin(a) + y * Math.cos(a)) * n }); app.moved = true; }
setInterval(walk, 90);

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'pick') { if (room) room.choose(v); else { app.k = v; } write('bu-class', v); } else if (a === 'role') app.role = v; else if (a === 'fullpref') write('bu-full', FULL() ? '0' : '1'); else if (a === 'invite' || a === 'copy') copyLink(); else if (a === 'shut') document.body.classList.toggle('shut'); else if (a === 'solo') { fill(); app.name = clean($('name')?.value || app.name); app.error = ''; begin(); if (z) z.start(); } else if (a === 'host' || a === 'join') net(a); else if (a === 'start' || a === 'again') { fill(); if (boss()) begin(); z?.start(); } else if (a === 'lobby') { if (room) room.phase('lobby'); else quit(); } else if (a === 'leave') quit();
  else if (a === 'fire') fire(); else if (a === 'cancel') lay(null); else if (a === 'drawer') app.open = !app.open; else if (a === 'full') wide(); else if (a === 'lite') { write('bu-lite', LITE() ? '0' : '1'); if (z) location.reload(); } else if (a === 'ultra') { write('bu-ultra', ULTRA() ? '0' : '1'); if (z) location.reload(); } else if (a === 'shop') { app.shop = v; if (app.strike) lay(null); } else if (a === 'send') go({ t: 'send' }); else if (a === 'skill') go({ t: 'skill', i: +v }); else if (a === 'buy') go({ t: 'buy', k: v }); else if (a === 'up') go({ t: 'up' }); else if (a === 'build') go({ t: 'build', k: v }); else if (a === 'give') go({ t: 'give' }); else if (a === 'intel') app.intel = !app.intel; else if (a === 'keys') app.keys = !app.keys; else if (a === 'strike') { app.open = false; lay(app.strike === v ? null : v); } else if (a === 'zoom') z?.zoom(+v); else if (a === 'turn') z?.turn(Math.PI / 4); else if (a === 'home') z?.ease(36);
  if (!PHONE && app.at === 'play' && sim && e.detail) view.focus({ preventScroll: true }); draw();
});
document.addEventListener('submit', (e) => { e.preventDefault(); net('join'); });

// ---------- what's on the page ----------
const leftNow = () => sim.zombies.filter((q) => !q.dead).length + (sim.remote ? sim.left : sim.queue.length);
const peak = () => { const left = leftNow(); if (app.peakAt !== sim.wave || left > app.peak) { app.peakAt = sim.wave; app.peak = Math.max(1, left); } return left; };
function top() {
  if (app.at !== 'play' && !PHONE) return pickr.top({ app, esc, room: app.at === 'lobby' && room?.s ? room : null });
  if (app.at !== 'play' || !sim) return `<h1>Boarded Up</h1><a href="../">All games</a><span class="gap"></span>${app.best && app.at === 'menu' ? `<span class="soft">Best</span><b class="cash">Wave ${app.best}</b>` : ''}`;
  if (!PHONE && mine()) { peak(); return pc.top({ sim, you: mine(), intel: intel.now, app, left: leftNow() }); }
  return `<h1>Boarded Up</h1><span class="gap"></span><span class="soft">Your money</span><b class="cash">${usd(mine()?.cash || 0)}</b><span class="soft">Team</span><b class="cash">${usd(sim.pot)}</b><button class="line" data-a="leave">Leave</button>`;
}
function menu() {
  if (!PHONE) return pickr.select({ app, room: app.at === 'lobby' && room?.s ? room : null, esc, icon, ultra: ULTRA(), full: FULL() });
  const inRoom = app.at === 'lobby' && room?.s, me = inRoom ? room.who(room.me)?.k : app.k;
  const cards = KEYS.map((k) => { const c = CLASSES[k], p = inRoom && room.s.players.find((q) => q.k === k), who = p ? (p.id === room.me ? 'You' : p.name) : inRoom ? '' : k === me ? 'You' : ''; return `<button data-a="pick" data-v="${k}" style="--c:${c.colour}" aria-pressed="${k === me}" ${p && p.id !== room.me ? 'disabled' : ''}><img src="img/${k}.webp" alt=""><span class="t"><span class="n big"><span>${c.name}</span>${who ? `<span>${esc(who)}</span>` : ''}</span><p class="s">${c.skills.map((s) => s[1]).join(', ')}</p>${c.passive.map((t) => `<p>${t}</p>`).join('')}</span></button>`; }).join('');
  const bar = inRoom ? `<div class="bar"><span>Code</span><span class="big room">${esc(room.s.code)}</span><span class="gap"></span>${room.host ? '<button class="red" data-a="start">Start</button>' : '<span>Waiting for the host</span>'}<button class="line" data-a="leave">Leave</button></div>`
    : `<form class="bar"><button type="button" class="red" data-a="solo" ${app.busy ? 'disabled' : ''}>Play solo</button><span class="gap"></span><input id="name" aria-label="Your name" placeholder="Your name" maxlength="16" autocomplete="off" value="${esc(app.name)}"><button type="button" class="line" data-a="host" ${app.busy ? 'disabled' : ''}>${app.busy === 'host' ? 'Opening' : 'Host'}</button><input id="code" class="code" aria-label="Room code" placeholder="Code" maxlength="5" autocomplete="off"><button type="submit" class="line" ${app.busy ? 'disabled' : ''}>${app.busy === 'join' ? 'Joining' : 'Join'}</button></form>`;
  return `<div class="crew">${cards}</div>${bar}${app.error ? `<p class="oops" role="alert">${esc(app.error)}</p>` : ''}${PHONE && !inRoom ? `<div class="bar" data-k="lite"><button class="line" data-a="lite" aria-pressed="${LITE()}">Lighter graphics: ${LITE() ? 'on' : 'off'}</button><span class="soft">Online, let someone on a computer host.</span></div>` : ''}${!PHONE && !inRoom ? `<div class="bar" data-k="ultra"><button class="line" data-a="ultra" aria-pressed="${ULTRA()}">Ultra graphics: ${ULTRA() ? 'on' : 'off'}</button><span class="soft">Needs a strong graphics card.</span></div>` : ''}${inRoom && room.s.players.length < 4 ? '<p class="soft">The computer plays the empty spots.</p>' : ''}`;
}
const face = (m, big) => { const k = Math.max(0, m.hp / m.max), L = 289; return `<div class="face ${big ? 'me' : ''} ${m.down ? 'down' : ''}" role="img" aria-label="${esc(m === mine() ? 'You' : named(m.k) || m.name)}, ${m.down ? 'down' : Math.round(k * 100) + '% health'}"><img src="img/${m.k}.webp" alt=""><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"></circle><circle cx="50" cy="50" r="46" style="stroke:${k < 0.35 ? '#ff4a3d' : m.colour};stroke-dasharray:${(L * k).toFixed(0)} ${L}"></circle></svg>${m.down ? '<span>Down</span>' : ''}</div>`; };
function hud() {
  if (app.no3d) return '<div class="cover"><p style="max-width:420px">3D is switched off in this browser. Turn on hardware acceleration.</p></div>'; if (app.wait || !sim) return `<div class="cover big" role="status">${app.wait}</div>`;
  const you = mine(), hurt = sim.men.find((m) => m.down && m !== you), rest = sim.rest > 0, left = peak();
  const hint = app.strike ? (PHONE ? 'Drag anywhere to aim' : 'Click to fire, Esc to cancel') : you.down ? 'You are down' : hurt ? `Stand by ${esc(named(hurt.k) || hurt.name)} to revive` : !app.moved ? (PHONE ? 'Tap to move. Stand at a window to board it up.' : 'Click to move, or WASD. Stand at a window to board it up.') : '';
  const lost = !sim.over ? '' : `<div class="cover lost"><div><h2>Overrun</h2><p>Wave ${sim.wave}, ${sim.kills.toLocaleString('en-US')} kills</p><div class="bar">${boss() ? `<button class="red" data-a="again">Again</button><button class="line" data-a="lobby">Change survivors</button>` : '<span>Waiting for the host</span>'}</div></div></div>`;
  const huge = sim.zombies.filter((q) => q.kind === 'goliath' && !q.dead), big = huge.length ? `<div class="boss"><span class="big">Goliath${huge.length > 1 ? ' ×' + huge.length : ''}</span><div><i style="width:${Math.max(1, Math.round(huge.reduce((a, q) => a + q.hp / q.max, 0) / huge.length * 100))}%"></i></div></div>` : '<div hidden></div>';
  if (!PHONE) return pc.hud({ sim, you, app, intel: intel.now, az: z.g.view.az, named, esc, icon, hint, boss: big, news: app.news.slice(-3).map((n) => `<div class="glass ${n.bad ? 'bad' : ''}">${esc(n.text)}</div>`).join('') }) + lost;
  const next = `<button class="red" data-a="send" ${sim.over ? 'disabled' : ''}>${rest ? 'Start now' : 'Next wave'}</button>`, can = LADDER.some((k, i) => i > LADDER.indexOf(you.gun) && !(you.own >> i & 1) && you.cash >= GUNS[k].cost);
  const bottom = app.strike && PHONE ? `<div class="low" data-k="aim"><div class="glass what"><b class="big">${STRIKES[app.strike].name}</b><span class="soft">${usd(STRIKES[app.strike].cost)}, team has ${usd(sim.pot)}</span></div><div class="shoot"><button class="glass" data-a="cancel">Cancel</button><button class="red" data-a="fire">Fire</button></div></div>`
    : `<div class="low" data-k="play"><div class="party">${face(you, true)}<div class="mine"><b class="big">${esc(you.name)}</b><span>${you.fix >= 0 ? 'Boarding up' : GUNS[you.gun].name + (you.level ? ' +' + you.level : '')}</span></div>${sim.men.filter((m) => m !== you).map((m) => face(m)).join('')}</div><div class="skills">${you.skills.map(([id, name, cd], i) => { const k = you.cd[i] / cd; return `<button data-a="skill" data-v="${i}" ${k > 0 || you.down ? 'disabled' : ''} ${PHONE ? '' : `title="Key ${i + 1}"`}><span class="disc glass">${icon(id)}${k > 0 ? `<i style="background:conic-gradient(#000a ${Math.round(k * 360)}deg,transparent 0)"></i><b class="big">${Math.ceil(you.cd[i])}</b>` : ''}</span><span>${name}</span></button>`; }).join('')}</div></div>`;
  return `${big}<div class="wavebox"><b class="big">Wave ${Math.max(rest ? sim.wave + 1 : sim.wave, 1)}</b><div class="prog"><i style="width:${rest ? 0 : Math.round(left / app.peak * 100)}%"></i></div><span>${rest ? 'starts in ' + Math.ceil(sim.rest) : left.toLocaleString('en-US') + ' left'}</span>${intel.now ? `<span>House ${intel.now.total}%</span>` : ''}</div><div class="news" role="status">${app.news.slice(-3).map((n) => `<div class="glass ${n.bad ? 'bad' : ''}">${esc(n.text)}</div>`).join('')}</div>${hint ? `<div class="note glass">${hint}</div>` : '<div hidden></div>'}
    <div class="tr">${next}${PHONE ? `<div class="purse"><b class="big">${usd(you.cash)}</b><span>Team ${usd(sim.pot)}</span></div>` : ''}</div>
    <div class="tools">${PHONE ? `<button class="glass" data-a="drawer" aria-label="Shop">${icon('shop')}${can ? '<i class="dot"></i>' : ''}</button>` : ''}<div class="glass"><button data-a="zoom" data-v="0.78" aria-label="Zoom in">${tool('M10 4v12M4 10h12')}</button><button data-a="zoom" data-v="1.28" aria-label="Zoom out">${tool('M4 10h12')}</button><button data-a="turn" aria-label="Turn the view">${tool('M16 10a6 6 0 1 1-2-4.500M14.500 2v4h-4')}</button><button data-a="home" aria-label="Back to the house">${tool('M3 10l7-6 7 6M5 9v7h10V9')}</button></div></div>
    ${bottom}${lost}`;
}
function side() {
  if (!sim || app.wait) return ''; if (!PHONE) return pc.side({ sim, you: mine(), app }); const m = mine(), at = app.shop, tab = (id, name) => `<button data-a="shop" data-v="${id}" aria-pressed="${at === id}">${name}</button>`, row = (a, k, name, about, price, off, extra = '', cls = '') => `<button class="item ${cls} ${off ? 'off' : ''}" data-a="${a}" data-v="${k}" ${off ? 'disabled' : ''}><b>${name}</b><span class="price">${price}</span>${about ? `<span class="about">${about}</span>` : ''}${extra}</button>`;
  const pips = (l) => `<span class="lv" role="img" aria-label="Level ${l} of 3">${[0, 1, 2].map((i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</span>`, work = (out) => Object.entries(WORKS).filter(([, w]) => !!w.out === out).map(([k, w]) => { const l = sim.works[k], c = workCost(k, l, sim.cut); return row('build', k, w.name, w.about, l > 2 ? 'Full' : usd(c), l > 2 || sim.pot < c, pips(l)); }).join('');
  const guns = () => { const l = m.level, c = upPrice(l), full = l >= UPS; return `${row('up', '', 'More damage', `Every gun you use does 25% more. Level ${l} of ${UPS}.`, full ? 'Full' : usd(c), full || m.cash < c, '', 'wide')}<div class="two">${LADDER.map((k, i) => { const w = GUNS[k], own = m.own >> i & 1, on = m.gun === k; return row('buy', k, w.name, '', on ? 'In hand' : own ? 'Owned' : usd(w.cost), on || (!own && m.cash < w.cost), '', on ? 'on' : ''); }).join('')}</div>`; };
  return `<div>${PHONE ? `<div class="grab"><button class="line" data-a="leave">Leave</button>${document.fullscreenEnabled ? `<button class="line" data-a="full">${document.fullscreenElement ? 'Exit full screen' : 'Full screen'}</button>` : ''}<button class="line" data-a="drawer">Close</button></div>` : ''}<div class="tabs" role="group" aria-label="Shop">${tab('guns', 'Guns')}${tab('house', 'House')}${tab('strikes', 'Strikes')}</div><section data-k="${at}">${PHONE ? `<p class="soft pay">${at === 'guns' ? 'Your money ' + usd(m.cash) : 'Team money ' + usd(sim.pot)}</p>` : ''}${at === 'guns' ? guns() : at === 'house' ? `<h2>Inside</h2>${work(false)}<h2>Outside</h2>${work(true)}` : Object.entries(STRIKES).map(([k, q]) => row('strike', k, q.name, q.uses ? pc.uses(sim, k) : '', usd(q.cost), sim.pot < q.cost || pc.spent(sim, k), '', app.strike === k ? 'on' : '')).join('')}</section></div>`;
}
function draw() { const play = app.at === 'play'; $('menu').hidden = play; $('game').hidden = !play; document.body.classList.toggle('play', play); $('side').classList.toggle('open', app.open); if (!PHONE) $('side').hidden = !play || app.no3d; if (!play && lock) rest(); patch($('top'), top()); if (play) { patch($('hud'), hud()); patch($('side'), side()); } else patch($('menu'), menu()); }
function follow() { // names above your friends
  const box = $('tags'); if (!sim || !online()) { if (box.children.length) box.textContent = ''; return; } const who = sim.men.filter((m) => m !== mine() && named(m.k)); patch(box, who.map((m) => `<div style="color:${m.colour}">${esc(named(m.k))}</div>`).join('')); who.forEach((m, i) => { const d = box.children[i], [x, y] = z.screen(sim.hx + m.x, 2.9, sim.hz + m.z); if (d) d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; });
}
setInterval(() => { app.news = app.news.filter((n) => n.until > Date.now()); if (app.at === 'play') { if (sim && !app.wait) intel.feed(sim, performance.now() / 1000); draw(); } }, 140);
addEventListener('pagehide', () => room?.leave()); if (LOCAL) window.bu = { get z() { return z; }, get sim() { return sim; }, app, get room() { return room; }, draw }; draw();
