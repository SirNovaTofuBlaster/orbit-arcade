import * as E from './engine.js';
import * as UI from './ui.js';
import { SHIP_KEYS, UNITS, MAP_W, MAP_H } from './data.js';
import { aiStep, thinkEvery } from './ai.js';
import { hostRoom, joinRoom } from '../../shared/net.js';

const PREFIX = 'nova-imperium-v1-';
const SAVE = 'ni-host-save';
const SOLO_SAVE = 'ni-solo-save';
// solo games never touch the network
const OFFLINE = { send() {}, drop() {}, close() {} };
const root = document.getElementById('app');
const modalRoot = document.getElementById('modal');
const params = new URLSearchParams(location.search);
const LOCAL = params.has('local');

const token = sessionStorage.getItem('oe-token') || (() => {
  const t = crypto.getRandomValues(new Uint32Array(4)).join('-');
  sessionStorage.setItem('oe-token', t); return t;
})();

const app = {
  mode: 'home', role: null, solo: false, aiNext: {},
  soloSetup: { ais: 3, level: 'normal', speed: 4, minutes: 60 }, code: null, me: null, view: null, net: null, busy: null, error: null,
  ui: { tab: 'galaxy', sel: null, planet: null, draft: { from: null, to: null, mission: 'attack', ships: {} }, qty: {}, now: Date.now(), seenReports: 0 },
  clockOffset: 0, lastRev: -1, pendingRender: false, tut: false,
  // host only
  state: null, tokens: {}, conns: new Map(), lastSeen: new Map(), lastBroadcast: 0, lastSave: 0,
  // client only
  lastHeard: 0, reconnecting: false,
};

const savedName = () => localStorage.getItem('oe-name') || '';
const nameInput = () => (document.getElementById('name')?.value || savedName()).trim();
const hostNow = () => {
  const v = app.view;
  if (v?.paused) return v.pausedAt;
  return Date.now() + app.clockOffset;
};
function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => A[b % A.length]).join('');
}
function inviteUrl() {
  const u = new URL(location.href); u.search = '';
  u.searchParams.set('room', app.code); if (LOCAL) u.searchParams.set('local', '1');
  return u.toString();
}

// ---------------- rendering ----------------

function editing() {
  const a = document.activeElement;
  return a && root.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT');
}

function render(force = false) {
  if (!force && editing()) { app.pendingRender = true; return; }
  app.pendingRender = false;
  app.ui.now = hostNow();
  const scrollY = window.scrollY;
  if (app.mode === 'home') {
    const saved = JSON.parse(localStorage.getItem(SAVE) || 'null');
    const solo = JSON.parse(localStorage.getItem(SOLO_SAVE) || 'null');
    root.innerHTML = UI.home({ name: savedName(), code: params.get('room') || '', saved: saved?.code, soloSaved: solo?.state?.phase === 'playing', solo: app.soloSetup, busy: app.busy, error: app.error, local: LOCAL });
  } else if (!app.view) {
    root.innerHTML = `<main class="center-page"><div class="panel">${app.reconnecting ? 'Reconnecting to the host…' : 'Connecting…'}</div></main>`;
  } else if (app.view.phase === 'lobby') {
    root.innerHTML = UI.lobby(app.view, app.me, app.role === 'host', app.code, inviteUrl());
  } else {
    if (app.ui.tab === 'reports') app.ui.seenReports = Math.max(app.ui.seenReports, ...app.view.reports.map((r) => r.t), 0);
    root.innerHTML = UI.game(app.view, app.me, app.role === 'host', app.solo ? null : app.code, app.ui)
      + (app.reconnecting ? '<div class="toast info">Connection lost — reconnecting…</div>' : '');
    if (!localStorage.getItem('ni-tut-seen') && !app.tut) { app.tut = true; localStorage.setItem('ni-tut-seen', '1'); }
  }
  modalRoot.innerHTML = app.tut ? UI.tutorial() : '';
  window.scrollTo(0, scrollY);
  live();
}

// numbers that move between state updates
function live() {
  const now = hostNow(); app.ui.now = now;
  const v = app.view;
  const me = v?.players?.find((p) => p.id === app.me);
  if (me?.res && v.phase === 'playing') {
    const r = E.rates(v, app.me); const S = v.rules.speed;
    const dt = v.paused ? 0 : Math.max(0, now - me.last);
    for (const el of document.querySelectorAll('[data-res]')) {
      const k = el.dataset.res; el.textContent = Math.floor(me.res[k] + r[k] * S * dt / 60000).toLocaleString('en-GB');
    }
  }
  for (const el of document.querySelectorAll('[data-cd]')) el.textContent = UI.fmt(Number(el.dataset.cd) - now);
  for (const el of document.querySelectorAll('[data-up]')) el.textContent = UI.fmt(now - Number(el.dataset.up));
  for (const el of document.querySelectorAll('[data-bar]')) {
    const s = Number(el.dataset.s); const e = Number(el.dataset.e);
    el.style.width = `${Math.max(0, Math.min(100, ((now - s) / Math.max(1, e - s)) * 100))}%`;
  }
  for (const el of document.querySelectorAll('[data-fleet]')) {
    const d = el.dataset; const t = Math.max(0, Math.min(1, (now - d.t1) / Math.max(1, d.t2 - d.t1)));
    el.style.left = `${((+d.x1 + (d.x2 - d.x1) * t) / MAP_W) * 100}%`;
    el.style.top = `${((+d.y1 + (d.y2 - d.y1) * t) / MAP_H) * 100}%`;
  }
}
setInterval(live, 250);

let toastTimer;
function toast(msg, info = false) {
  document.querySelector('.toast[data-t]')?.remove();
  const el = document.createElement('div');
  el.className = `toast${info ? ' info' : ''}`; el.dataset.t = '1'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 3500);
}

function setView(v) {
  const first = !app.view || app.view.phase !== v.phase;
  app.view = v;
  if (v.phase === 'playing' && first) {
    const mine = v.planets.filter((p) => p.owner === app.me);
    app.ui.sel = mine[0]?.id ?? null; app.ui.planet = mine[0]?.id ?? null;
  }
  if (v.rev !== app.lastRev || first) { app.lastRev = v.rev; render(); }
}

// ---------------- solo ----------------

function startSolo(resume) {
  const name = nameInput() || 'Commander';
  localStorage.setItem('oe-name', name);
  app.solo = true; app.role = 'host'; app.mode = 'room'; app.net = OFFLINE; app.code = 'SOLO'; app.error = null;
  const saved = resume ? JSON.parse(localStorage.getItem(SOLO_SAVE) || 'null') : null;
  if (saved) {
    app.state = saved.state; app.me = saved.hostPid;
    if (app.state.phase === 'playing' && !app.state.paused) E.shiftTimes(app.state, Date.now() - saved.savedAt);
    if (app.state.phase === 'playing' && app.state.paused) E.resume(app.state, Date.now());
    app.state.rev++;
  } else {
    const o = app.soloSetup;
    app.state = E.newLobby(); app.me = 'you';
    E.addPlayer(app.state, app.me, name);
    for (let i = 0; i < o.ais; i++) E.addAI(app.state, o.level);
    E.setRules(app.state, { speed: o.speed, minutes: o.minutes });
    E.startGame(app.state, Date.now());
  }
  app.tokens = {};
  history.replaceState(null, '', location.pathname + (LOCAL ? '?local=1' : ''));
  publish(true);
}

// ---------------- host ----------------

async function startHost(resume) {
  const name = nameInput();
  if (!name && !resume) { app.error = 'Type your name first.'; render(true); return; }
  if (name) localStorage.setItem('oe-name', name);
  app.busy = 'host'; app.error = null; render(true);
  const saved = resume ? JSON.parse(localStorage.getItem(SAVE) || 'null') : null;
  let code = saved?.code || newCode();
  let net;
  for (let tries = 0; ; tries++) {
    try { net = await hostRoom(code, LOCAL, { onOpen: hostOpen, onData: hostData, onClose: hostClose }, PREFIX); break; } catch (e) {
      if (resume && tries < 6) { await new Promise((r) => setTimeout(r, 4000)); continue; }
      if (!resume && tries < 3) { code = newCode(); continue; }
      app.busy = null; app.error = e.message; render(true); return;
    }
  }
  app.net = net; app.code = code; app.role = 'host'; app.mode = 'room'; app.busy = null;
  if (saved) {
    app.state = saved.state; app.tokens = saved.tokens; app.me = saved.hostPid;
    if (app.state.phase === 'playing' && !app.state.paused) E.shiftTimes(app.state, Date.now() - saved.savedAt);
    for (const p of app.state.players) p.online = p.id === app.me;
    app.state.rev++;
  } else {
    app.state = E.newLobby();
    app.me = `p${Date.now().toString(36)}`;
    app.tokens = { [token]: app.me };
    E.addPlayer(app.state, app.me, name);
  }
  history.replaceState(null, '', inviteUrl());
  publish(true);
}

function hostOpen(c) { app.lastSeen.set(c, Date.now()); }

function hostData(c, msg) {
  if (!msg || typeof msg !== 'object') return;
  app.lastSeen.set(c, Date.now());
  const s = app.state;
  if (msg.t === 'hello') {
    const tok = String(msg.token || '').slice(0, 80);
    let pid = app.tokens[tok];
    if (!pid) {
      if (s.phase !== 'lobby') { app.net.send(c, { t: 'reject', msg: 'This game has already started.' }); return; }
      if (s.players.length >= 4) { app.net.send(c, { t: 'reject', msg: 'This room is full (4 players).' }); return; }
      pid = `p${Math.random().toString(36).slice(2, 9)}`;
      app.tokens[tok] = pid;
      E.addPlayer(s, pid, String(msg.name || 'Player'));
    }
    for (const [cc, p] of app.conns) if (p === pid && cc !== c) { app.conns.delete(cc); app.net.drop(cc); }
    app.conns.set(c, pid);
    const pl = E.player(s, pid); if (pl) pl.online = true;
    s.rev++;
    app.net.send(c, { t: 'welcome', pid, code: app.code });
    publish(true);
  } else if (msg.t === 'act') {
    const pid = app.conns.get(c);
    if (pid) hostAct(pid, msg.action, (m) => app.net.send(c, { t: 'error', msg: m }));
  } else if (msg.t === 'ping') app.net.send(c, { t: 'pong' });
}

function hostClose(c) {
  const pid = app.conns.get(c);
  app.conns.delete(c); app.lastSeen.delete(c);
  if (pid && ![...app.conns.values()].includes(pid)) {
    const p = E.player(app.state, pid); if (p) { p.online = false; app.state.rev++; }
    publish(true);
  }
}

setInterval(() => {
  if (app.role !== 'host') return;
  const now = Date.now();
  for (const [c, t] of app.lastSeen) if (now - t > 15000) { app.net.drop(c); hostClose(c); }
}, 3000);

// the galaxy clock
setInterval(() => {
  if (app.role !== 'host' || !app.state || app.state.phase !== 'playing') return;
  const now = Date.now();
  let changed = E.tick(app.state, now);
  if (!app.state.paused && app.state.phase === 'playing') {
    for (const p of app.state.players) {
      if (!p.ai || p.out) continue;
      if ((app.aiNext[p.id] || 0) > now) continue;
      app.aiNext[p.id] = now + thinkEvery(app.state, p) * (0.8 + Math.random() * 0.4);
      const rev = app.state.rev;
      try { aiStep(app.state, p.id, now); } catch (e) { console.error('AI', e); }
      if (app.state.rev !== rev) changed = true;
    }
  }
  publish(changed || now - app.lastBroadcast > 5000);
}, 500);

function hostAct(pid, a, onError) {
  const s = app.state; const isHost = pid === s.hostId; const now = Date.now();
  try {
    switch (a?.type) {
      case 'setRule':
        if (!isHost) throw new E.RuleError('Only the host can change settings.');
        E.setRules(s, { [a.key]: a.value }); break;
      case 'setLook': E.setLook(s, pid, { badge: a.badge, color: a.color }); break;
      case 'start':
        if (!isHost) throw new E.RuleError('Only the host can start.');
        E.startGame(s, now); break;
      case 'addAI':
        if (!isHost || s.phase !== 'lobby') throw new E.RuleError('Only the host can add AI empires in the lobby.');
        E.addAI(s, a.level); break;
      case 'kick': {
        if (!isHost || s.phase !== 'lobby') throw new E.RuleError('Only the host can remove players in the lobby.');
        const target = String(a.id);
        E.removePlayer(s, target);
        for (const [tok, p] of Object.entries(app.tokens)) if (p === target) delete app.tokens[tok];
        for (const [c, p] of app.conns) if (p === target) { app.net.send(c, { t: 'reject', msg: 'The host removed you from the room.' }); app.conns.delete(c); setTimeout(() => app.net.drop(c), 300); }
        break;
      }
      case 'leaveLobby':
        if (s.phase === 'lobby' && !isHost) { E.removePlayer(s, pid); for (const [tok, p] of Object.entries(app.tokens)) if (p === pid) delete app.tokens[tok]; }
        break;
      case 'pauseGame': if (!isHost) throw new E.RuleError('Only the host can pause.'); E.pause(s, now); break;
      case 'resumeGame': if (!isHost) throw new E.RuleError('Only the host can resume.'); E.resume(s, now); break;
      case 'newGame': {
        if (!isHost || s.phase !== 'over') throw new E.RuleError('Only the host can reset after the game.');
        const fresh = E.newLobby(); fresh.rules = s.rules; fresh.hostId = s.hostId;
        fresh.players = s.players.map((p) => ({ ...p, out: false, research: null, techs: {}, spent: 0, mem: undefined }));
        fresh.rev = s.rev + 1; app.state = fresh; app.aiNext = {};
        if (app.solo) E.startGame(fresh, now);
        break;
      }
      default: E.apply(s, a, pid, now);
    }
  } catch (e) {
    if (e instanceof E.RuleError) { onError(e.message); return; }
    console.error(e); onError('Something went wrong with that order.'); return;
  }
  publish(true);
}

function publish(broadcast) {
  const s = app.state; if (!s) return;
  if (Date.now() - app.lastSave > 2000 || s.phase !== 'playing') {
    app.lastSave = Date.now();
    if (app.solo) localStorage.setItem(SOLO_SAVE, JSON.stringify({ state: s, hostPid: app.me, savedAt: Date.now() }));
    else localStorage.setItem(SAVE, JSON.stringify({ code: app.code, state: s, tokens: app.tokens, hostPid: app.me, savedAt: Date.now() }));
  }
  if (broadcast && !app.solo) {
    app.lastBroadcast = Date.now();
    for (const [c, pid] of app.conns) app.net.send(c, { t: 'state', view: E.view(s, pid), now: Date.now() });
  }
  app.clockOffset = 0;
  setView(E.view(s, app.me));
}

// ---------------- client ----------------

async function startClient(code, quiet = false) {
  const name = nameInput();
  if (!quiet) {
    if (!name) { app.error = 'Type your name first.'; render(true); return; }
    if (!/^[A-Z0-9]{4,6}$/.test(code)) { app.error = 'Room codes are 5 letters or numbers.'; render(true); return; }
    localStorage.setItem('oe-name', name);
    app.busy = 'join'; app.error = null; render(true);
  }
  try { app.net = await joinRoom(code, LOCAL, { onData: clientData, onClose: clientLost }, PREFIX); } catch (e) {
    if (quiet) throw e;
    app.busy = null; app.error = e.message; render(true); return;
  }
  app.code = code; app.role = 'client'; app.mode = 'room'; app.busy = null; app.lastHeard = Date.now();
  sessionStorage.setItem('ni-room', code);
  history.replaceState(null, '', inviteUrl());
  app.net.send({ t: 'hello', token, name });
  render(true);
}

function clientData(msg) {
  app.lastHeard = Date.now();
  if (msg.t === 'welcome') { app.me = msg.pid; app.reconnecting = false; } else if (msg.t === 'state') {
    app.clockOffset = msg.now - Date.now(); app.reconnecting = false;
    setView(msg.view);
  } else if (msg.t === 'error') toast(msg.msg);
  else if (msg.t === 'reject') {
    sessionStorage.removeItem('ni-room');
    app.net?.close(); app.net = null; app.mode = 'home'; app.role = null; app.view = null; app.error = msg.msg; render(true);
  }
}

function clientLost() {
  if (app.role !== 'client' || app.reconnecting || app.mode === 'home') return;
  app.reconnecting = true; render(true);
  const retry = async () => {
    if (app.role !== 'client' || app.mode === 'home') return;
    try { app.net?.close(); } catch { /* ignore */ }
    try { await startClient(app.code, true); } catch { setTimeout(retry, 3000); }
  };
  setTimeout(retry, 1500);
}

setInterval(() => {
  if (app.role !== 'client' || !app.net) return;
  app.net.send({ t: 'ping' });
  if (!app.reconnecting && Date.now() - app.lastHeard > 15000) clientLost();
}, 4000);

// ---------------- actions ----------------

function act(a) {
  if (app.role === 'host') hostAct(app.me, a, (m) => toast(m));
  else app.net?.send({ t: 'act', action: a });
}

function leave(dest = location.pathname + (LOCAL ? '?local=1' : '')) {
  if (app.solo) {
    if (app.state.phase === 'playing') { E.pause(app.state, Date.now()); app.lastSave = 0; publish(false); } else localStorage.removeItem(SOLO_SAVE);
    location.href = dest; return;
  }
  if (app.role === 'host' && app.view?.phase === 'playing' && !confirm('You are the host. Leaving stops the galaxy for everyone (you can resume later from this browser). Leave?')) return;
  if (app.role === 'host' && app.view?.phase === 'playing') { E.pause(app.state, Date.now()); publish(true); }
  if (app.role === 'host' && app.view?.phase !== 'playing') localStorage.removeItem(SAVE);
  if (app.role === 'client' && app.view?.phase === 'lobby') act({ type: 'leaveLobby' });
  sessionStorage.removeItem('ni-room');
  setTimeout(() => { app.net?.close(); location.href = dest; }, 200);
}

function defaultMission(toId) {
  const t = E.planet(app.view, toId);
  if (!t) return 'attack';
  if (t.owner === app.me) return 'deploy';
  if (!t.owner) return 'colonize';
  return 'attack';
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act; const id = el.dataset.id != null ? Number(el.dataset.id) : undefined;
  if (a === 'closeTutBg' && ev.target !== el) return;
  const d = app.ui.draft;
  switch (a) {
    case 'host': startHost(false); break;
    case 'resume': startHost(true); break;
    case 'solo': startSolo(false); break;
    case 'soloResume': startSolo(true); break;
    case 'addAI': act({ type: 'addAI', level: el.dataset.level }); break;
    case 'join': startClient((document.getElementById('code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')); break;
    case 'copyLink': navigator.clipboard?.writeText(el.dataset.url).then(() => toast('Invite link copied.', true), () => toast(el.dataset.url, true)); break;
    case 'leave': leave(); break;
    case 'arcade': leave('../'); break;
    case 'tutorial': app.tut = true; render(true); break;
    case 'closeTut': case 'closeTutBg': app.tut = false; render(true); break;
    case 'start': case 'pauseGame': case 'resumeGame': case 'newGame': act({ type: a }); break;
    case 'kick': act({ type: 'kick', id: el.dataset.id }); break;
    case 'pickBadge': act({ type: 'setLook', badge: el.dataset.badge }); break;
    case 'pickColor': act({ type: 'setLook', color: el.dataset.color }); break;
    case 'tab': app.ui.tab = el.dataset.tab; render(true); break;
    case 'sel': app.ui.sel = id; render(true); break;
    case 'openPlanet': app.ui.planet = id; app.ui.tab = 'planet'; render(true); break;
    case 'pickPlanet': app.ui.planet = id; render(true); break;
    case 'sendFrom': d.from = id; d.ships = {}; app.ui.tab = 'fleets'; render(true); break;
    case 'sendTo': d.to = id; d.mission = defaultMission(id); app.ui.tab = 'fleets'; render(true); break;
    case 'quickSpy': {
      const from = app.view.planets.filter((p) => p.owner === app.me && p.ships?.scout)
        .sort((x, y) => E.distance(x, E.planet(app.view, id)) - E.distance(y, E.planet(app.view, id)))[0];
      if (!from) { toast('You have no scouts — build some in the shipyard.'); break; }
      act({ type: 'send', from: from.id, to: id, mission: 'spy', ships: { scout: Math.min(Number(el.dataset.n) || 1, from.ships.scout) } });
      break;
    }
    case 'build': act({ type: 'build', planet: id, key: el.dataset.key }); break;
    case 'cancelBuild': act({ type: 'cancelBuild', planet: id }); break;
    case 'research': act({ type: 'research', tech: el.dataset.tech }); break;
    case 'buildUnits': {
      const n = Number(document.querySelector(`[data-qty="${el.dataset.unit}"]`)?.value || app.ui.qty[el.dataset.unit] || 1);
      act({ type: 'units', planet: id, unit: el.dataset.unit, count: n }); break;
    }
    case 'allShip': d.ships[el.dataset.ship] = Number(el.dataset.n); render(true); break;
    case 'clearDraft': app.ui.draft = { from: d.from, to: null, mission: 'attack', ships: {} }; render(true); break;
    case 'sendFleet': {
      const from = d.from ?? app.view.planets.find((p) => p.owner === app.me)?.id;
      const ships = {};
      for (const k of SHIP_KEYS) if (d.ships[k] > 0) ships[k] = d.ships[k];
      if (d.to == null) { toast('Pick a target planet.'); break; }
      act({ type: 'send', from, to: d.to, mission: d.mission, ships });
      app.ui.draft = { from, to: null, mission: 'attack', ships: {} };
      render(true); break;
    }
    case 'recall': act({ type: 'recall', fleet: id }); break;
    default:
  }
});

function onField(el, commit) {
  const d = app.ui.draft;
  if (el.dataset.solo) { const v = el.value; app.soloSetup[el.dataset.solo] = el.dataset.solo === 'level' ? v : Number(v); return; }
  if (el.dataset.rule && commit) act({ type: 'setRule', key: el.dataset.rule, value: Number(el.value) });
  else if (el.dataset.draft) {
    const k = el.dataset.draft;
    if (k === 'mission') d.mission = el.value;
    else {
      d[k] = el.value === '' ? null : Number(el.value);
      if (k === 'to' && d.to != null) d.mission = defaultMission(d.to);
      if (k === 'from') d.ships = {};
    }
    if (commit) render(true);
  } else if (el.dataset.ship) d.ships[el.dataset.ship] = Math.max(0, Math.floor(Number(el.value) || 0));
  else if (el.dataset.qty) app.ui.qty[el.dataset.qty] = Math.max(1, Math.floor(Number(el.value) || 1));
}
document.addEventListener('input', (ev) => onField(ev.target, false));
document.addEventListener('change', (ev) => onField(ev.target, ev.target.tagName === 'SELECT'));
document.addEventListener('focusout', () => setTimeout(() => { if (app.pendingRender && !editing()) render(); }, 0));
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'code') document.querySelector('[data-act=join]')?.click();
  if (ev.key === 'Escape' && app.tut) { app.tut = false; render(true); }
});
window.addEventListener('beforeunload', (ev) => {
  if (app.solo && app.state?.phase === 'playing') {
    localStorage.setItem(SOLO_SAVE, JSON.stringify({ state: app.state, hostPid: app.me, savedAt: Date.now() }));
    return;
  }
  if (app.role === 'host' && app.view?.phase === 'playing') {
    localStorage.setItem(SAVE, JSON.stringify({ code: app.code, state: app.state, tokens: app.tokens, hostPid: app.me, savedAt: Date.now() }));
    ev.preventDefault(); ev.returnValue = '';
  }
});

// solo galaxies wait for you while the tab is hidden
document.addEventListener('visibilitychange', () => {
  if (!app.solo || !app.state || app.state.phase !== 'playing') return;
  if (document.hidden && !app.state.paused) { app.autoPaused = true; E.pause(app.state, Date.now()); app.lastSave = 0; publish(true); }
  else if (!document.hidden && app.autoPaused && app.state.paused) { app.autoPaused = false; E.resume(app.state, Date.now()); publish(true); }
});

// ---------------- boot ----------------

render(true);
if (params.get('tutorial') !== null) { app.tut = true; render(true); }
const rejoin = sessionStorage.getItem('ni-room');
if (rejoin && savedName()) startClient(rejoin, true).catch(() => { sessionStorage.removeItem('ni-room'); app.mode = 'home'; render(true); });
void UNITS;
