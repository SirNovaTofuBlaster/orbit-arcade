import { create } from './view.js';
import { Sim, crew, GUNS, LADDER, STRIKES, WORKS, CLASSES, workCost, upPrice, UPS } from './sim.js';
import { Mirror, pack, slim, trim } from './sync.js';
import { Room, clean } from './room.js';
import { patch } from './patch.js';

const $ = (id) => document.getElementById(id), view = $('view'), KEYS = Object.keys(CLASSES), ASK = new URLSearchParams(location.search), LOCAL = ASK.has('local'), PHONE = ASK.has('phone') || matchMedia('(pointer: coarse)').matches; // phones and tablets: bigger buttons and a shop that slides out
document.documentElement.classList.toggle('phone', PHONE);
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: carry on */ } };
const token = (() => { try { let t = sessionStorage.getItem('oe-token'); if (!t) { t = crypto.getRandomValues(new Uint32Array(4)).join('-'); sessionStorage.setItem('oe-token', t); } return t; } catch { return crypto.getRandomValues(new Uint32Array(4)).join('-'); } })();
const usd = (n) => '$' + Math.floor(n).toLocaleString('en-US'), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const tool = (d) => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;

const app = { at: 'menu', k: KEYS.includes(read('bu-class')) ? read('bu-class') : 'gunner', name: read('oe-name') || '', code: '', busy: '', error: '', wait: '', no3d: false, strike: null, moved: false, news: [], best: +read('bu-best') || 0, shop: 'guns', open: false };
let z = null, sim = null, room = null, out = [], strikes = [], seed = 0; const held = new Map(), owed = new Map();
const online = () => !!room, boss = () => !room || room.host, mine = () => sim?.you, named = (k) => room?.s?.players.find((p) => p.k === k && p.on)?.name;

const LITE = () => PHONE && read('bu-lite') === '1'; // off unless someone's phone struggles

// ---------- starting ----------
function build(n, then) { // let the message paint before the heavy work
  app.at = 'play'; app.wait = 'Building the city'; app.strike = null; app.open = false; app.news = []; sim = null; seed = n; awake(); draw();
  setTimeout(() => { try { if (!z) { z = create(view, { seed: n, lite: LITE(), phone: PHONE, onEvent: heard, onFrame: follow }); z.look(36); z.start(); } else z.load(n); } catch (e) { console.error(e); app.no3d = true; app.wait = ''; return draw(); } z.aim(null); then(); app.wait = ''; draw(); view.focus({ preventScroll: true }); }, 60);
}
function begin() {
  const n = 1 + Math.floor(Math.random() * 1e9), humans = online() ? room.s.players.filter((p) => p.on).map((p) => p.k) : [app.k], team = crew(humans); out = []; strikes = []; owed.clear(); if (online()) { room.team = team; room.phase('play'); room.net.broadcast({ t: 'start', seed: n, team, strikes: [] }); }
  build(n, () => { sim = new Sim({ home: z.g.city.home, block: z.block, floor: z.floor, humans, team }); if (LITE()) sim.most = 240; sim.you = sim.men.find((m) => m.k === (online() ? room.who(room.me).k : app.k)); z.attach(sim); });
}
function follower(m) { build(m.seed, () => { sim = new Mirror(z.g.city.home, z.floor, m.team); sim.few = LITE(); sim.you = sim.men.find((q) => q.k === room.who(room.me)?.k); z.attach(sim); const old = m.strikes.slice(-14); for (const [k, x, y] of old) z.g.fire(k, x, y, 0, { size: 1, power: 1, extra: 0 }); if (old.length) z.run(5); }); }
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
  if (a.t === 'move') { if (num(a.x) && num(a.z)) sim.move(m, a.x, a.z); } else if (a.t === 'skill') { if ([0, 1, 2].includes(a.i)) sim.skill(m, a.i); } else if (a.t === 'buy') { if (Object.hasOwn(GUNS, a.k)) sim.buy(m, a.k); } else if (a.t === 'up') sim.upgrade(m); else if (a.t === 'build') sim.build(a.k); else if (a.t === 'send') { if (sim.rest > 0 || sim.queue.length < 900) sim.send(); }
  else if (a.t === 'strike' && num(a.x) && num(a.z)) { const L = z.g.city.half, c = (v) => Math.max(-L, Math.min(L, v)); sim.strike(a.k, c(a.x), c(a.z)); }
}
function go(a) { if (!sim || sim.over) return; if (sim.remote) { room.net.send(a); if (a.t === 'move') { const m = mine(); m.tx = Math.max(-5.75, Math.min(5.75, a.x)); m.tz = Math.max(-4.25, Math.min(4.25, a.z)); } } else act(mine(), a); }

// ---------- what happened ----------
function say(text, bad) { app.news.push({ text, bad, until: Date.now() + 4200 }); }
function heard(e, s) {
  if (online() && boss()) { const o = slim(e, s); o.t = Math.round(s.t * 100) / 100; out.push(o); if (e.type === 'strike') strikes.push([e.k, e.x, e.z]); }
  if (e.type === 'clear') { say(`Wave ${e.n} cleared  +${usd(e.bonus)}`); if (e.n > app.best) write('bu-best', app.best = e.n); } else if (e.type === 'down') say(`${named(e.m.k) || e.m.name} is down`, true); else if (e.type === 'strike' && online()) say(STRIKES[e.k].name); else if (e.type === 'built') say(`${WORKS[e.k].name} built`); else if (e.type === 'over') draw();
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
const wide = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});

// ---------- mouse, fingers and keys ----------
// two fingers: pinch to zoom, twist to turn, slide to look around
let grip = null; const pair = () => { const [a, b] = [...held.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x) }; };
function pinch() { const n = pair(), o = grip; grip = n; if (!o) return; z.zoom(Math.max(0.8, Math.min(1.25, o.d / n.d))); const t = Math.atan2(Math.sin(n.a - o.a), Math.cos(n.a - o.a)); if (Math.abs(t) < 0.5) z.turn(t); z.pan(n.x - o.x, n.y - o.y); }
view.addEventListener('pointerdown', (e) => { if (!sim) return; view.setPointerCapture(e.pointerId); held.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, far: false }); if (held.size > 1) { for (const p of held.values()) p.far = true; grip = null; if (app.strike) z.aim(null); } else if (app.strike) { const [x, y] = z.at(e.clientX, e.clientY); z.aim(app.strike, x, y); } });
view.addEventListener('pointermove', (e) => { if (!sim) return; const touch = e.pointerType === 'touch'; if (held.size > 1) { const p = held.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; if (held.size === 2) pinch(); } return; } if (app.strike) { const [x, y] = z.at(e.clientX, e.clientY); z.aim(app.strike, x, y); } const p = held.get(e.pointerId); if (!p) return; if (touch && app.strike) return; if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > (touch ? 12 : 7)) p.far = true; if (p.far) { if (p.b === 2 || e.shiftKey) z.turn((p.x - e.clientX) * 0.008); else z.pan(e.clientX - p.x, e.clientY - p.y); } p.x = e.clientX; p.y = e.clientY; });
view.addEventListener('pointerup', (e) => { const p = held.get(e.pointerId); held.delete(e.pointerId); grip = null; if (!p || p.far || p.b !== 0 || !sim) return; const [x, y] = z.at(e.clientX, e.clientY); if (app.strike) { go({ t: 'strike', k: app.strike, x, z: y }); lay(null); return; } go({ t: 'move', x: x - sim.hx, z: y - sim.hz }); app.moved = true; draw(); });
view.addEventListener('pointercancel', (e) => { held.delete(e.pointerId); grip = null; }); view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { e.preventDefault(); z?.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });
function lay(k) { app.strike = k; z?.aim(null); view.classList.toggle('aim', !!k); draw(); }
const down = new Set(), WALK = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
addEventListener('keydown', (e) => {
  if (app.at !== 'play' || !sim || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(), i = '123'.indexOf(k); if (WALK[k]) { down.add(k); walk(); } else if (i >= 0 && k) { if (!e.repeat) go({ t: 'skill', i }); } else if (k === 'escape' && app.strike) lay(null); else if (k === 'q') z.turn(-0.2); else if (k === 'e') z.turn(0.2); else if (k === '+' || k === '=') z.zoom(0.85); else if (k === '-') z.zoom(1.18); else return; e.preventDefault();
});
addEventListener('keyup', (e) => { if (down.delete(e.key.toLowerCase()) && !down.size && mine()) go({ t: 'move', x: mine().x, z: mine().z }); }); addEventListener('blur', () => down.clear());
function walk() { const m = mine(); if (!m || !down.size) return; let x = 0, y = 0; for (const k of down) { x += WALK[k][0]; y += WALK[k][1]; } const l = Math.hypot(x, y); if (!l) return; const a = z.g.view.az, n = 1.5 / l; go({ t: 'move', x: m.x + (x * Math.cos(a) + y * Math.sin(a)) * n, z: m.z + (-x * Math.sin(a) + y * Math.cos(a)) * n }); app.moved = true; }
setInterval(walk, 90);

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'pick') { if (room) room.choose(v); else { app.k = v; } write('bu-class', v); } else if (a === 'solo') { app.name = clean($('name')?.value || app.name); app.error = ''; begin(); if (z) z.start(); } else if (a === 'host' || a === 'join') net(a); else if (a === 'start' || a === 'again') { if (boss()) begin(); z?.start(); } else if (a === 'lobby') { if (room) room.phase('lobby'); else quit(); } else if (a === 'leave') quit();
  else if (a === 'drawer') app.open = !app.open; else if (a === 'full') wide(); else if (a === 'lite') { write('bu-lite', LITE() ? '0' : '1'); if (z) location.reload(); } else if (a === 'shop') { app.shop = v; if (app.strike) lay(null); } else if (a === 'send') go({ t: 'send' }); else if (a === 'skill') go({ t: 'skill', i: +v }); else if (a === 'buy') go({ t: 'buy', k: v }); else if (a === 'up') go({ t: 'up' }); else if (a === 'build') go({ t: 'build', k: v }); else if (a === 'strike') { app.open = false; lay(app.strike === v ? null : v); } else if (a === 'zoom') z?.zoom(+v); else if (a === 'turn') z?.turn(Math.PI / 4); else if (a === 'home') z?.ease(36);
  if (!PHONE && app.at === 'play' && a !== 'strike' && a !== 'shop' && sim && e.detail) view.focus({ preventScroll: true }); draw();
});
document.addEventListener('submit', (e) => { e.preventDefault(); net('join'); });

// ---------- what's on the page ----------
function top() {
  if (app.at !== 'play' || !sim) return `<h1>BOARDED UP</h1><a href="../">All games</a>${app.best && app.at === 'menu' ? `<div class="cash" style="font-size:28px">Best: wave ${app.best}</div>` : ''}`; const left = sim.remote ? sim.zombies.filter((q) => !q.dead).length + sim.left : sim.zombies.filter((q) => !q.dead).length + sim.queue.length, rest = sim.rest > 0;
  return `<h1>BOARDED UP</h1><div class="big wave">Wave ${Math.max(rest ? sim.wave + 1 : sim.wave, 1)}</div><div class="left">${rest ? 'in ' + Math.ceil(sim.rest) : left + ' left'}</div><button class="red" data-a="send" ${sim.over ? 'disabled' : ''}>${rest ? 'Start wave' : PHONE ? 'Next wave' : 'Send next wave'}</button><button class="line" data-a="leave">Leave</button><div class="big cash" aria-label="Your money">${usd(mine()?.cash || 0)}</div>`;
}
function menu() {
  const inRoom = app.at === 'lobby' && room?.s, me = inRoom ? room.who(room.me)?.k : app.k;
  const cards = KEYS.map((k) => { const c = CLASSES[k], p = inRoom && room.s.players.find((q) => q.k === k), who = p ? (p.id === room.me ? 'You' : p.name) : inRoom ? '' : k === me ? 'You' : ''; return `<button data-a="pick" data-v="${k}" style="--c:${c.colour}" aria-pressed="${k === me}" ${p && p.id !== room.me ? 'disabled' : ''}><img src="img/${k}.webp" alt=""><span class="t"><span class="n big"><span>${c.name}</span>${who ? `<span>${esc(who)}</span>` : ''}</span><p class="s">${c.skills.map((s) => s[1]).join(', ')}</p>${c.passive.map((t) => `<p>${t}</p>`).join('')}</span></button>`; }).join('');
  const bar = inRoom ? `<div class="bar"><span>Code</span><span class="big room">${esc(room.s.code)}</span><span class="gap"></span>${room.host ? '<button class="red" data-a="start">Start</button>' : '<span>Waiting for the host</span>'}<button class="line" data-a="leave">Leave</button></div>`
    : `<form class="bar"><button type="button" class="red" data-a="solo" ${app.busy ? 'disabled' : ''}>Play solo</button><span class="gap"></span><input id="name" aria-label="Your name" placeholder="Your name" maxlength="16" autocomplete="off" value="${esc(app.name)}"><button type="button" class="line" data-a="host" ${app.busy ? 'disabled' : ''}>${app.busy === 'host' ? 'Opening' : 'Host'}</button><input id="code" class="code" aria-label="Room code" placeholder="Code" maxlength="5" autocomplete="off"><button type="submit" class="line" ${app.busy ? 'disabled' : ''}>${app.busy === 'join' ? 'Joining' : 'Join'}</button></form>`;
  return `<div class="crew">${cards}</div>${bar}${app.error ? `<p class="oops" role="alert">${esc(app.error)}</p>` : ''}${PHONE && !inRoom ? `<div class="bar" style="order:0"><button class="line" data-a="lite" aria-pressed="${LITE()}">Lighter graphics: ${LITE() ? 'on' : 'off'}</button><span style="color:var(--soft)">Online, let someone on a computer host.</span></div>` : ''}${inRoom && room.s.players.length < 4 ? '<p style="color:var(--soft)">The computer plays the empty spots.</p>' : ''}`;
}
function hud() {
  if (app.no3d) return '<div class="cover"><p style="max-width:420px">3D is switched off in this browser. Turn on hardware acceleration.</p></div>'; if (app.wait || !sim) return `<div class="cover big" role="status">${app.wait}</div>`;
  const you = mine(), hurt = sim.men.find((m) => m.down && m !== you), hint = app.strike ? (PHONE ? 'Tap where it lands' : 'Click where it lands') : you.down ? 'You are down' : hurt ? `Stand by ${esc(named(hurt.k) || hurt.name)} to revive` : !app.moved ? PHONE ? 'Tap to move. Stand at a window to board it up.' : 'Click to move, or WASD. Stand at a window to board it up.' : '';
  const party = sim.men.map((m) => { const k = m.hp / m.max; return `<div class="dark" ${m === you ? `style="border-color:${m.colour}"` : ''}><div class="r"><span>${esc(m === you ? 'You' : named(m.k) || m.name)}</span><small>${m.down ? 'Down' : ''}</small></div><div class="hp"><i style="width:${Math.max(0, Math.round(k * 100))}%;background:${k < 0.35 ? '#e5503f' : m.colour}"></i></div><small>${m.fix >= 0 ? 'Boarding up' : GUNS[m.gun].name + (m.level ? ' +' + m.level : '')}</small></div>`; }).join('');
  const skills = you.skills.map(([, name, cd], i) => `<button class="dark" data-a="skill" data-v="${i}" style="--c:${you.colour}" ${you.cd[i] > 0 || you.down ? 'disabled' : ''}><i style="height:${Math.round(you.cd[i] / cd * 100)}%"></i>${PHONE ? '' : `<span class="big">${i + 1}</span>`}<span>${name}</span></button>`).join('');
  const lost = !sim.over ? '' : `<div class="cover lost"><div><h2>OVERRUN</h2><p>Wave ${sim.wave}, ${sim.kills} kills</p><div class="bar">${boss() ? `<button class="red" data-a="again">Again</button><button class="line" data-a="lobby">Change survivors</button>` : '<span>Waiting for the host</span>'}</div></div></div>`;
  const huge = sim.zombies.filter((q) => q.kind === 'goliath' && !q.dead), big = huge.length ? `<div class="boss"><span class="big">Goliath${huge.length > 1 ? ' ×' + huge.length : ''}</span><div class="hp"><i style="width:${Math.max(1, Math.round(huge.reduce((a, q) => a + q.hp / q.max, 0) / huge.length * 100))}%;background:#ff5a2a"></i></div></div>` : '<div hidden></div>';
  return `${big}<div class="news" role="status">${app.news.slice(-4).map((n) => `<div class="${n.bad ? 'bad' : ''}">${esc(n.text)}</div>`).join('')}</div>${hint ? `<div class="note dark">${hint}</div>` : '<div hidden></div>'}
    <div class="tools">${PHONE ? '<button class="dark shopb big" data-a="drawer">Shop</button>' : ''}<button class="dark" data-a="zoom" data-v="0.78" aria-label="Zoom in">${tool('M10 4v12M4 10h12')}</button><button class="dark" data-a="zoom" data-v="1.28" aria-label="Zoom out">${tool('M4 10h12')}</button><button class="dark" data-a="turn" aria-label="Turn the view">${tool('M16 10a6 6 0 1 1-2-4.500M14.500 2v4h-4')}</button><button class="dark" data-a="home" aria-label="Back to the house">${tool('M3 10l7-6 7 6M5 9v7h10V9')}</button></div>
    <div class="low"><div class="party">${party}</div><div class="skills">${skills}</div></div>${lost}`;
}
function side() {
  if (!sim || app.wait) return ''; const m = mine(), at = app.shop, tab = (id, name) => `<button data-a="shop" data-v="${id}" aria-pressed="${at === id}">${name}</button>`;
  const guns = () => { const l = m.level, c = upPrice(l), full = l >= UPS; return `<div class="shop">${LADDER.map((k, i) => { const w = GUNS[k], own = m.own >> i & 1, on = m.gun === k; return `<button data-a="buy" data-v="${k}" aria-pressed="${on}" class="${own && !on ? 'own' : ''}" ${on || (!own && m.cash < w.cost) ? 'disabled' : ''}><span>${w.name}</span><b>${on ? 'In hand' : own ? 'Owned' : usd(w.cost)}</b></button>`; }).join('')}<button class="up" data-a="up" ${full || m.cash < c ? 'disabled' : ''}><span>Damage +25%</span><span class="row"><b>${full ? 'Full' : usd(c)}</b><span>${l}/${UPS}</span></span></button></div>`; };
  const house = () => Object.entries(WORKS).map(([k, w]) => { const l = sim.works[k], c = workCost(k, l, sim.cut); return `<button data-a="build" data-v="${k}" ${l > 2 || sim.pot < c ? 'disabled' : ''}><span>${w.name}</span><span class="row"><b>${l > 2 ? 'Full' : usd(c)}</b><span class="lv" role="img" aria-label="Level ${l} of 3">${[0, 1, 2].map((i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</span></span></button>`; }).join('');
  const bombs = () => Object.entries(STRIKES).map(([k, s]) => `<button data-a="strike" data-v="${k}" class="${app.strike === k ? 'on' : ''}" ${sim.pot < s.cost ? 'disabled' : ''}><span>${s.name}</span><b>${usd(s.cost)}</b></button>`).join('');
  return `<div>${PHONE ? `<div class="grab"><button class="line" data-a="leave">Leave</button>${document.fullscreenEnabled ? `<button class="line" data-a="full">${document.fullscreenElement ? 'Exit full screen' : 'Full screen'}</button>` : ''}<button class="line" data-a="drawer">Close</button></div>` : ''}<div class="tabs" role="group" aria-label="Shop">${tab('guns', 'Guns')}${tab('house', 'House')}${tab('strikes', 'Strikes')}</div><section data-k="${at}"><h2><span>${at === 'guns' ? 'Your money' : 'Team pot'}</span><span>${usd(at === 'guns' ? m.cash : sim.pot)}</span></h2>${at === 'guns' ? guns() : `<div class="shop">${at === 'house' ? house() : bombs()}</div>`}</section></div>`;
}
function draw() { const play = app.at === 'play'; $('menu').hidden = play; $('game').hidden = !play; document.body.classList.toggle('play', play); $('side').classList.toggle('open', app.open); if (!play && lock) rest(); patch($('top'), top()); if (play) { patch($('hud'), hud()); patch($('side'), side()); } else patch($('menu'), menu()); }
function follow() { // names above your friends
  const box = $('tags'); if (!sim || !online()) { if (box.children.length) box.textContent = ''; return; } const who = sim.men.filter((m) => m !== mine() && named(m.k)); patch(box, who.map((m) => `<div style="color:${m.colour}">${esc(named(m.k))}</div>`).join('')); who.forEach((m, i) => { const d = box.children[i], [x, y] = z.screen(sim.hx + m.x, 2.9, sim.hz + m.z); if (d) d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; });
}
setInterval(() => { app.news = app.news.filter((n) => n.until > Date.now()); if (app.at === 'play') draw(); }, 140);
addEventListener('pagehide', () => room?.leave()); if (LOCAL) window.bu = { get z() { return z; }, get sim() { return sim; }, app, get room() { return room; }, draw }; draw();
