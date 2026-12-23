import * as M from './match.js';
import * as UI from './ui.js';
import { createArena, createGarage, POWER_COL } from './scene.js';
import { POWERS } from './sim.js';
import { Feed, Pilot, Ghost, tidy } from './wire.js';
import { Input } from './input.js';
import * as Snd from './sound.js';
import { patch } from './patch.js';
import { hostRoom, joinRoom } from '../../shared/net.js';

const PREFIX = 'rustbowl-v1-', SAVE = 'rb-host-save', SOLO = 'rb-solo-save', SNAP = 0.05;
const OFFLINE = { send() {}, drop() {}, close() {}, backlog: () => 0 };
const $ = (id) => document.getElementById(id), root = $('app'), tagBox = $('tags'), arenaEl = $('arena'), garageEl = $('garage');
const params = new URLSearchParams(location.search), LOCAL = params.has('local');
const token = sessionStorage.getItem('oe-token') || (() => { const t = crypto.getRandomValues(new Uint32Array(4)).join('-'); sessionStorage.setItem('oe-token', t); return t; })();
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: play on without a save */ } };
const coarse = matchMedia('(pointer: coarse)');

const app = {
  mode: 'home', role: null, solo: false, me: null, net: null, busy: null, error: null, help: false, s: null, offset: 0, code: null,
  tokens: {}, conns: new Map(), lastSeen: new Map(), pilots: new Map(), held: new Map(), sim: null, feed: null, sinceSnap: 0,   // host
  ghost: null, useNow: false, lastHeard: 0, reconnecting: false,                                                               // friend
  raceId: null, view: 0, notes: [], bigHit: null, no3d: false,
};
let arena = null, workshop = null;
const input = new Input(arenaEl, (x, y, near) => arena.aim(x, y, near), () => Snd.wake());
const savedName = () => { try { return localStorage.getItem('oe-name') || ''; } catch { return ''; } }, nameInput = () => ($('name')?.value ?? savedName()).trim();
const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => A[b % A.length]).join(''); };
const homeUrl = () => location.pathname + (LOCAL ? '?local=1' : ''), inviteUrl = () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', app.code); if (LOCAL) u.searchParams.set('local', '1'); return u.toString(); };
const now = () => Date.now() + app.offset, isHost = () => app.role === 'host', racing = () => app.s?.phase === 'race', theSim = () => (isHost() ? app.sim : app.ghost?.sim);
const myCar = () => theSim()?.cars.findIndex((c) => c.who === app.me) ?? -1;

// ---------------- screens ----------------

function scenes() {
  if (arena || app.no3d) return; try { workshop = createGarage(garageEl); arena = createArena(arenaEl); } catch (e) { console.warn(e); app.no3d = true; app.mode = 'home'; app.s = null; app.net?.close(); app.error = null; }
}
function render() {
  const s = app.s, sim = theSim(), arenaOn = !!s && ['race', 'results', 'over'].includes(s.phase) && !!sim, shopOn = !!s && ['lobby', 'garage'].includes(s.phase);
  document.body.className = `${app.mode === 'home' ? 'home' : 'live'}${coarse.matches || document.body.classList.contains('touch') ? ' touch' : ''}`; arenaEl.hidden = !arenaOn; garageEl.hidden = !shopOn; tagBox.hidden = !(arenaOn && racing());
  const mine = sim?.cars[myCar()], driving = racing() && mine && !mine.out; input.on = driving; const touch = document.body.classList.contains('touch') && driving; $('touch').hidden = !touch; const it = driving && mine.item; $('fire').hidden = !it; if (it) { $('fire').textContent = POWERS[it].name; $('fire').style.background = POWER_COL[it]; }
  const left = s ? Math.max(0, Math.ceil((s.until - now()) / 1000)) : 0; let html;
  if (app.mode === 'home') html = UI.home({ name: savedName(), code: params.get('room') || '', saved: load(SAVE)?.code, solo: !!load(SOLO), busy: app.busy, error: app.error, no3d: app.no3d });
  else if (!s || !M.driver(s, app.me)) html = UI.waiting(app.reconnecting ? 'Reconnecting to the host…' : 'Connecting…');
  else if (s.phase === 'lobby') html = UI.lobby(s, app.me, isHost(), app.solo, app.solo ? '' : inviteUrl());
  else if (s.phase === 'garage') html = UI.garage(s, app.me, app.solo, left);
  else if (!sim) html = UI.waiting('Getting the arena ready…');
  else { const t = Date.now(); app.notes = app.notes.filter((n) => n.until > t); html = UI.hud({ s, sim, me: myCar(), watching: sim.cars[app.view]?.name, feed: app.notes, big: racing() ? bigText(sim) : '', muted: Snd.isMuted(), lag: !isHost() && app.ghost?.lag > 24 }) + (s.phase === 'results' ? UI.results(s, app.me, isHost(), app.solo, left) : s.phase === 'over' ? UI.over(s, app.me, isHost()) : ''); }
  patch(root, html + (app.help && s ? UI.help() : '') + (app.reconnecting && s ? '<div class="toast info">Connection lost. Reconnecting…</div>' : ''));
  if (shopOn && workshop) { const d = M.driver(s, app.me); if (d) workshop.show(M.look(d)); const p = root.querySelector('.side')?.getBoundingClientRect(), u = root.querySelector('.under')?.getBoundingClientRect(); if (p) workshop.insets(p.left > 40 ? { r: innerWidth - p.left, b: u?.height ? u.height + 10 : 0, t: 40 } : { r: 0, b: innerHeight - p.top, t: 50 }); }
}
function bigText(sim) {
  const t = sim.t, me = sim.cars[myCar()]; if (t < 0) return `${Math.min(3, Math.ceil(-t))}<small>${me ? 'You\'re the one in the middle' : ''}</small>`; if (t < 0.9) return 'Smash!';
  if (me?.out && t - (app.outAt || 0) < 2.2) return 'Wrecked'; const alive = sim.cars.filter((c) => !c.out); if (alive.length === 1 && alive[0] === me) return 'Last one running'; return sim.left <= 0 ? 'Time!' : '';
}
setInterval(() => { if (app.s) render(); }, 160);
let toastTimer;
function toast(msg, info = false) { document.querySelector('body > .toast')?.remove(); const el = document.createElement('div'); el.className = `toast${info ? ' info' : ''}`; el.setAttribute('role', 'status'); el.textContent = msg; document.body.append(el); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 3500); }
const say = (text) => { app.notes.push({ text, until: Date.now() + 4200 }); if (app.notes.length > 4) app.notes.shift(); };

// ---------------- what just happened in the arena ----------------

function happened(events, sim) {
  if (!events.length) return; arena?.events(events); const me = myCar(), at = sim.cars[app.view] || sim.cars[0], name = (i) => (i === me ? 'you' : sim.cars[i]?.name || 'Someone'), up = (t) => t[0].toUpperCase() + t.slice(1);
  for (const e of events) {
    const c = e.x === undefined ? sim.cars[e.car] : e; Snd.play(e, at && c ? Math.max(0, 1 - Math.hypot(c.x - at.x, c.z - at.z) / 48) : 0);
    if (e.type === 'wreck') { say(e.by === null || e.by === undefined ? `${up(name(e.car))} blew up` : `${up(name(e.by))} wrecked ${name(e.car)}${e.by === me ? ' +500' : ''}`); if (e.car === me) { app.outAt = sim.t; } } else if (e.type === 'points' && e.car === me && e.n >= 80) say(`Big hit +${e.n}`);
  }
}
const tagEls = [];
function tags(sim) {
  const w = innerWidth, h = innerHeight; sim.cars.forEach((c, i) => {
    let el = tagEls[i]; if (!el) { el = document.createElement('div'); tagBox.append(el); tagEls[i] = el; } const show = c.human && !c.out; if (!show) { el.style.display = 'none'; return; }
    const [x, y] = arena.screen(i), t = c.who === app.me ? 'You' : c.name; if (el.textContent !== t) el.textContent = t; el.style.background = c.colour; el.style.color = UI.ink(c.colour); el.style.display = x < -40 || y < 0 || x > w + 40 || y > h ? 'none' : ''; el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }); for (let i = sim.cars.length; i < tagEls.length; i++) tagEls[i].style.display = 'none';
}
function camera(sim) { // my car while it runs, then whoever is most worth watching
  const me = myCar(); if (me >= 0 && (!sim.cars[me].out || sim.t - (app.outAt ?? 0) < 2.4)) app.view = me; else if (!sim.cars[app.view] || sim.cars[app.view].out || app.view === me) { const live = sim.cars.filter((c) => !c.out).sort((a, b) => (b.human - a.human) || b.score - a.score)[0]; if (live) app.view = live.id; } arena.watch(app.view);
}

// ---------------- the frame ----------------

let last = 0, slow = 0, frames = 0, beeped = 9;
function frame(t) {
  requestAnimationFrame(frame); const gap = Math.min(0.25, (t - last) / 1000 || 0); last = t; const s = app.s; if (!s || !arena) return;
  if (s.phase === 'lobby' || s.phase === 'garage') { workshop.draw(Math.min(gap, 0.05)); Snd.motor(null, false); return; }
  const sim = theSim(); if (!sim) return; const press = input.read(arena.screen(myCar(), 0.6)), go = racing();
  if (go) {
    if (isHost()) hostStep(gap, press); else { app.useNow ||= input.takeUse(); app.useNow = app.ghost.advance(gap, press, app.useNow); const out = app.ghost.flush(); if (out.length) app.net?.send({ t: 'in', id: app.raceId, q: out }); happened(app.ghost.events.splice(0), sim); }
    const n = Math.ceil(-sim.t); if (n !== beeped && n <= 3 && n >= 0 && sim.t < 0.5) { beeped = n; Snd.beep(n === 0); } camera(sim);
  }
  arena.draw(Math.min(gap, 0.05), go && app.view === myCar() ? press : null); if (go) tags(sim); Snd.motor(sim.cars[myCar()], go);
  if (++frames > 40) { slow = slow * 0.95 + gap * 0.05; if (slow > 0.04 && arena.slower()) { slow = 0; frames = 0; } }
}

// ---------------- running the game (solo and host) ----------------

function hostStep(dt, press) {
  const sim = app.sim; if (!sim) return; const mine = sim.cars.find((c) => c.who === app.me);
  sim.advance(dt, () => { if (mine && !mine.bot) { mine.in = press || { t: 0, s: 0, hb: false }; if (input.takeUse()) sim.use(mine); } for (const [pid, p] of app.pilots) { const c = sim.cars.find((q) => q.who === pid); if (c && !c.bot) p.tick(sim, c); } });
  const ev = sim.events.splice(0); app.feed.note(ev); happened(ev, sim); app.sinceSnap += dt;
  if (app.sinceSnap >= SNAP) { app.sinceSnap %= SNAP; const m = app.feed.take(); if (app.conns.size) for (const [c, pid] of app.conns) sendSnap(c, pid, m); }
  if (M.finished(sim)) { M.settle(app.s, sim, Date.now()); publish(); }
}
function sendSnap(c, pid, m) {
  let h = app.held.get(c); if (app.net.backlog?.(c) > 60000) { // their connection is choking: skip positions, but never lose an event
    if (!h) app.held.set(c, h = { ev: [], props: new Map(), items: null }); h.ev.push(...m.ev); for (const p of m.props) h.props.set(p[0], p); if (m.items) h.items = m.items; return;
  }
  const o = { t: 'snap', id: app.raceId, m, ack: app.pilots.get(pid)?.ack || 0 }; if (h) { app.held.delete(c); for (const p of m.props) h.props.set(p[0], p); o.m = { ...m, ev: [...h.ev, ...m.ev], props: [...h.props.values()], items: m.items || h.items || undefined }; } app.net.send(c, o);
}
function beginRace() {
  app.sim = M.race(app.s); app.raceId = app.s.raceId; app.feed = new Feed(app.sim); app.sinceSnap = 0; app.held.clear(); app.pilots.clear(); for (const c of app.sim.cars) if (c.human && c.who !== app.me) app.pilots.set(c.who, new Pilot());
  publish(); const w = app.feed.whole(); for (const c of app.conns.keys()) app.net.send(c, { t: 'race', id: app.raceId, w }); openArena(app.sim, null);
}
function openArena(sim, off) { app.notes = []; app.outAt = undefined; beeped = 9; app.view = Math.max(0, myCar()); input.clear(); input.takeUse(); app.useNow = false; arena.load(sim, app.view, off); arenaEl.hidden = false; arenaEl.focus({ preventScroll: true }); render(); }
// timers for the garage and results. A worker keeps time when the host looks at another tab, where normal timers crawl
function hostClock() {
  const s = app.s; if (!isHost() || !s) return; const t = Date.now();
  if (s.phase === 'garage' && (M.allReady(s) || (!app.solo && t >= s.until))) beginRace(); else if (s.phase === 'results' && !app.solo && t >= s.until) { M.next(s, t); publish(); }
  for (const [c, seen] of app.lastSeen) if (t - seen > 15000) { app.net.drop(c); hostClose(c); }
}
let lastTick = performance.now(), n = 0;
function tick() { const t = performance.now(), gap = (t - lastTick) / 1000; lastTick = t; if (++n % 8 === 0) hostClock(); if (document.hidden && isHost() && !app.solo && racing()) hostStep(Math.min(gap, 0.25), null); }
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),30)'], { type: 'text/javascript' }))); w.onmessage = tick; } catch { setInterval(tick, 30); }

const snapshot = () => ({ code: app.code, s: app.s, tokens: app.tokens, me: app.me });
function publish() {
  const s = app.s; if (s.phase === 'lobby' && app.solo) localStorage.removeItem(SOLO); else if (s.phase === 'over') localStorage.removeItem(app.solo ? SOLO : SAVE); else store(app.solo ? SOLO : SAVE, snapshot());
  for (const c of app.conns.keys()) app.net.send(c, { t: 'state', s, now: Date.now() }); render();
}
function reopen(saved) { app.s = saved.s; app.tokens = saved.tokens; app.me = saved.me; const s = app.s; if (s.phase === 'race') { s.phase = 'garage'; } s.until = Date.now() + (s.phase === 'garage' ? M.GARAGE_MS : M.RESULTS_MS); if (s.phase === 'results') M.next(s, Date.now()); for (const d of M.people(s)) { d.online = d.id === app.me; d.ready = false; } }
function startSolo(again) {
  localStorage.setItem('oe-name', nameInput() || savedName() || 'Driver'); scenes(); if (app.no3d) { render(); return; } Snd.wake(); Object.assign(app, { solo: true, role: 'host', mode: 'room', net: OFFLINE, code: null, error: null }); const saved = again && load(SOLO);
  if (saved) reopen(saved); else { app.s = M.newLobby(); app.me = 'you'; M.addPlayer(app.s, app.me, savedName()); } history.replaceState(null, '', homeUrl()); publish(); firstHelp();
}
async function startHost(again) {
  const name = nameInput(); if (!name && !again) { app.error = 'Type your name first.'; render(); return; } if (name) localStorage.setItem('oe-name', name); scenes(); if (app.no3d) { render(); return; } Snd.wake(); app.busy = 'host'; app.error = null; render();
  const saved = again ? load(SAVE) : null; let code = saved?.code || newCode(), net;
  for (let tries = 0; ; tries++) {
    try { net = await hostRoom(code, LOCAL, { onOpen: (c) => app.lastSeen.set(c, Date.now()), onData: hostData, onClose: hostClose }, PREFIX); break; } catch (e) { if (again && tries < 6) { await new Promise((r) => setTimeout(r, 4000)); continue; } if (!again && tries < 3) { code = newCode(); continue; } app.busy = null; app.error = e.message; render(); return; }
  }
  Object.assign(app, { net, code, role: 'host', mode: 'room', busy: null }); if (saved) reopen(saved); else { app.s = M.newLobby(); app.me = `p${Date.now().toString(36)}`; app.tokens = { [token]: app.me }; M.addPlayer(app.s, app.me, name); } app.s.code = code; history.replaceState(null, '', inviteUrl()); publish(); firstHelp();
}
const firstHelp = () => { if (!load('rb-help')) { app.help = true; store('rb-help', 1); render(); } };

function hostData(c, msg) {
  if (!msg || typeof msg !== 'object') return; const s = app.s, t = Date.now(); app.lastSeen.set(c, t);
  if (msg.t === 'in') { const pid = app.conns.get(c); if (pid && msg.id === app.raceId && Array.isArray(msg.q)) app.pilots.get(pid)?.push(msg.q.slice(0, 60)); return; }
  if (msg.t === 'ping') { app.net.send(c, { t: 'pong' }); return; }
  if (msg.t === 'act') { const pid = app.conns.get(c); if (pid) hostAct(pid, msg.a, (m) => app.net.send(c, { t: 'error', msg: m })); return; }
  if (msg.t !== 'hello') return;
  const tok = String(msg.token || '').slice(0, 80); let pid = app.tokens[tok];
  if (!pid || !M.driver(s, pid)) { try { if (s.phase === 'over') throw new M.RuleError('That game has just finished. Try again in a moment.'); pid = `p${Math.random().toString(36).slice(2, 9)}`; M.addPlayer(s, pid, msg.name); app.tokens[tok] = pid; } catch (e) { app.net.send(c, { t: 'reject', msg: e instanceof M.RuleError ? e.message : 'Could not join.' }); return; } }
  for (const [cc, p] of app.conns) if (p === pid && cc !== c) { app.conns.delete(cc); app.net.drop(cc); }
  app.conns.set(c, pid); app.held.delete(c); const d = M.driver(s, pid); d.online = true; s.rev++; app.net.send(c, { t: 'welcome', me: pid, code: app.code }); publish();
  if (racing()) { const car = app.sim.cars.find((q) => q.who === pid); if (car) { car.bot = false; car.gone = false; app.pilots.set(pid, new Pilot()); } app.net.send(c, { t: 'race', id: app.raceId, w: app.feed.whole() }); }
}
function standIn(pid) { const car = racing() && app.sim?.cars.find((q) => q.who === pid); if (car) { car.bot = true; car.gone = true; } }
function hostClose(c) { const pid = app.conns.get(c); app.conns.delete(c); app.lastSeen.delete(c); app.held.delete(c); if (pid && ![...app.conns.values()].includes(pid)) { const d = M.driver(app.s, pid); if (d) { d.online = false; app.s.rev++; } standIn(pid); publish(); } }
const forget = (pid) => { for (const [t, p] of Object.entries(app.tokens)) if (p === pid) delete app.tokens[t]; };
function hostAct(pid, a, fail) {
  const s = app.s, host = pid === s.hostId, t = Date.now(), only = () => { if (!host) throw new M.RuleError('Only the host can do that.'); };
  try {
    switch (a?.type) {
      case 'look': M.setLook(s, pid, { body: a.body, paint: a.paint }); break; case 'buy': M.buy(s, pid, String(a.part)); break; case 'sell': M.sell(s, pid, String(a.part)); break; case 'ready': M.setReady(s, pid, a.on); break;
      case 'rule': only(); M.setRule(s, a.key, a.value); break; case 'start': only(); M.start(s, t); break; case 'next': only(); M.next(s, t); break; case 'again': only(); M.again(s); break;
      case 'kick': { only(); const id = String(a.id); if (id === pid) return; M.removePlayer(s, id); forget(id); for (const [c, p] of app.conns) if (p === id) { app.net.send(c, { t: 'reject', msg: 'The host removed you from the room.' }); app.conns.delete(c); setTimeout(() => app.net.drop(c), 300); } break; }
      case 'quit': if (host) return; forget(pid); standIn(pid); if (s.phase === 'lobby') M.removePlayer(s, pid); else { const d = M.driver(s, pid); if (d) { d.bot = true; d.ready = true; } } break;
      default: return;
    }
  } catch (e) { if (e instanceof M.RuleError) fail(e.message); else { console.error(e); fail('Something went wrong.'); } return; }
  publish(); if (a.type === 'ready' && M.allReady(s) && s.phase === 'garage') beginRace();
}

// ---------------- joining ----------------

async function startClient(code, quiet = false) {
  const name = nameInput() || savedName();
  if (!quiet) { if (!name) { app.error = 'Type your name first.'; render(); return; } if (!/^[A-Z0-9]{4,6}$/.test(code)) { app.error = 'Room codes are 5 letters or numbers.'; render(); return; } localStorage.setItem('oe-name', name); app.busy = 'join'; app.error = null; render(); Snd.wake(); }
  scenes(); if (app.no3d) { app.busy = null; render(); return; }
  try { app.net = await joinRoom(code, LOCAL, { onData: clientData, onClose: clientLost }, PREFIX); } catch (e) { if (quiet) throw e; app.busy = null; app.error = e.message; render(); return; }
  Object.assign(app, { code, role: 'client', mode: 'room', busy: null, lastHeard: Date.now() }); sessionStorage.setItem('rb-room', code); history.replaceState(null, '', inviteUrl()); app.net.send({ t: 'hello', token, name }); render(); if (!quiet) firstHelp();
}
function clientData(msg) {
  app.lastHeard = Date.now();
  if (msg.t === 'snap') { if (app.ghost && msg.id === app.raceId) app.ghost.apply(msg.m, msg.ack); } else if (msg.t === 'welcome') { app.me = msg.me; app.reconnecting = false; } else if (msg.t === 'state') { app.offset = msg.now - Date.now(); app.reconnecting = false; app.s = msg.s; render(); } else if (msg.t === 'race') {
    app.raceId = msg.id; const cars = app.s.race.map(({ id, ...c }) => ({ ...c, who: id })); app.ghost = new Ghost(cars, cars.findIndex((c) => c.who === app.me), msg.w); openArena(app.ghost.sim, app.ghost.off); if (msg.w.history.length) arena.replay(msg.w.history); if (app.ghost.car?.out) app.outAt = -9;
  } else if (msg.t === 'error') toast(msg.msg); else if (msg.t === 'reject') { sessionStorage.removeItem('rb-room'); app.net?.close(); Object.assign(app, { net: null, mode: 'home', role: null, s: null, ghost: null, error: msg.msg, help: false }); render(); }
}
function clientLost() {
  if (app.role !== 'client' || app.reconnecting || app.mode === 'home') return; app.reconnecting = true; render();
  const retry = async () => { if (app.role !== 'client' || app.mode === 'home') return; try { app.net?.close(); } catch { /* already gone */ } try { await startClient(app.code, true); } catch { setTimeout(retry, 3000); } }; setTimeout(retry, 1500);
}
setInterval(() => { if (app.role !== 'client' || !app.net) return; app.net.send({ t: 'ping' }); if (!app.reconnecting && Date.now() - app.lastHeard > 12000) clientLost(); }, 3000);

// ---------------- buttons ----------------

function act(a) { if (isHost()) hostAct(app.me, a, (m) => toast(m)); else app.net?.send({ t: 'act', a }); }
function leave(dest = homeUrl()) {
  const busy = app.s && !['lobby', 'over'].includes(app.s.phase); if (busy && !app.solo && !confirm(isHost() ? 'You are the host, so leaving stops the game for everyone. You can resume it later from this browser. Leave?' : 'Leave the game? A computer driver will take your car.')) return;
  if (isHost()) { if (!busy) localStorage.removeItem(app.solo ? SOLO : SAVE); } else act({ type: 'quit' }); sessionStorage.removeItem('rb-room'); app.left = true; setTimeout(() => { app.net?.close(); location.href = dest; }, app.solo ? 0 : 250);
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; const d = el.dataset; Snd.wake();
  switch (d.act) {
    case 'solo': startSolo(false); break; case 'soloResume': startSolo(true); break; case 'host': startHost(false); break; case 'resume': startHost(true); break;
    case 'join': startClient(($('code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')); break;
    case 'copy': navigator.clipboard?.writeText(d.url).then(() => toast('Invite link copied.', true), () => toast(d.url, true)); break;
    case 'leave': leave(); break; case 'arcade': leave('../'); break; case 'help': app.help = true; render(); break; case 'helpClose': app.help = false; render(); break; case 'helpBg': if (ev.target === el) { app.help = false; render(); } break;
    case 'look': act({ type: 'look', body: d.body === undefined ? undefined : Number(d.body), paint: d.paint === undefined ? undefined : Number(d.paint) }); break;
    case 'buy': case 'sell': act({ type: d.act, part: d.part }); break; case 'ready': act({ type: 'ready', on: !M.driver(app.s, app.me)?.ready }); break;
    case 'start': case 'next': case 'again': act({ type: d.act }); break; case 'kick': act({ type: 'kick', id: d.id }); break;
    case 'use': input.use = true; arenaEl.focus(); break; case 'mute': Snd.setMuted(!Snd.isMuted()); render(); arenaEl.focus(); break; default:
  }
});
document.addEventListener('change', (ev) => { const k = ev.target.dataset?.rule; if (k) act({ type: 'rule', key: k, value: ev.target.value }); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'code') document.querySelector('[data-act=join]')?.click(); if (ev.key === 'Escape' && app.help) { app.help = false; render(); } });
{ let x = null; garageEl.style.touchAction = 'none'; garageEl.addEventListener('pointerdown', (e) => { x = e.clientX; garageEl.setPointerCapture(e.pointerId); if (workshop) workshop.held = true; }); garageEl.addEventListener('pointermove', (e) => { if (x !== null) { workshop?.spin((e.clientX - x) * 0.01); x = e.clientX; } }); for (const k of ['pointerup', 'pointercancel']) garageEl.addEventListener(k, () => { x = null; if (workshop) workshop.held = false; }); }
addEventListener('beforeunload', (ev) => { if (app.left || !isHost() || app.solo || !app.s || ['lobby', 'over'].includes(app.s.phase)) return; ev.preventDefault(); ev.returnValue = ''; });

{ const c = document.createElement('canvas'); if (!c.getContext('webgl2')) app.no3d = true; }
render(); requestAnimationFrame(frame);
const rejoin = sessionStorage.getItem('rb-room');
if (rejoin && savedName() && !app.no3d) startClient(rejoin, true).catch(() => { sessionStorage.removeItem('rb-room'); app.mode = 'home'; app.role = null; render(); });
if (LOCAL) window.rust = { app, M, get arena() { return arena; }, input, tidy };   // for tests with ?local=1
