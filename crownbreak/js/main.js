import * as E from './engine.js';
import * as UI from './ui.js';
import { aiStep, runs } from './ai.js';
import { Battle } from './battle.js';
import { WALLS } from './data.js';
import { hostRoom, joinRoom } from '../../shared/net.js';

const PREFIX = 'crownbreak-v1-'; const SAVE = 'cb-host-save'; const SOLO = 'cb-solo-save';
const OFFLINE = { send() {}, drop() {}, close() {} };   // solo sieges never touch the network
const root = document.getElementById('app'); const modalRoot = document.getElementById('modal');
const params = new URLSearchParams(location.search); const LOCAL = params.has('local');
const token = sessionStorage.getItem('oe-token') || (() => { const t = crypto.getRandomValues(new Uint32Array(4)).join('-'); sessionStorage.setItem('oe-token', t); return t; })();
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: play on without a save */ } };

const app = {
  mode: 'home', role: null, solo: false, code: null, me: null, view: null, net: null, busy: null, error: null, help: false,
  ui: { tab: 'siege', cls: null, sel: null, fallen: null }, offset: 0,
  state: null, tokens: {}, conns: new Map(), lastSeen: new Map(), lastSend: 0, lastSave: 0, aiNext: {},   // host only
  lastHeard: 0, reconnecting: false, lastHere: 0,
};
const battle = new Battle();
const savedName = () => localStorage.getItem('oe-name') || '';
const nameInput = () => (document.getElementById('name')?.value ?? savedName()).trim();
const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => A[b % A.length]).join(''); };
const inviteUrl = () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', app.code); if (LOCAL) u.searchParams.set('local', '1'); return u.toString(); };
const homeUrl = () => location.pathname + (LOCAL ? '?local=1' : '');
// the game clock between updates
const gameT = () => { const v = app.view; if (!v || v.phase !== 'playing' || v.paused) return v?.t ?? 0; return v.t + Math.max(0, Math.min(5, (Date.now() + app.offset - v.last) / 1000 * v.rules.speed)); };

// ---------------- rendering: patch the page in place, so a button never vanishes under a click ----------------

function patch(el, html) {
  const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content);
}
function kids(a, b) {
  const x = [...a.childNodes]; const y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) a.appendChild(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) a.replaceChild(n, o);
    else if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; } else if (o.nodeType === 1 && !(o.hasAttribute('data-keep') && n.hasAttribute('data-keep'))) {
      for (const at of [...o.attributes]) if (!n.hasAttribute(at.name)) o.removeAttribute(at.name);
      for (const at of n.attributes) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
      if (o.nodeName === 'INPUT') continueInput(o, n); else if (o.nodeName === 'SELECT') { if (document.activeElement !== o) { kids(o, n); o.value = [...n.options].find((q) => q.defaultSelected)?.value ?? o.value; } } else kids(o, n);
    }
  });
  for (let i = x.length - 1; i >= y.length; i--) x[i].remove();
}
function continueInput(o, n) { if (document.activeElement !== o && !o.value) o.value = n.value; }

function render() {
  const v = app.view;
  if (app.mode === 'home') {
    const saved = load(SAVE); const solo = load(SOLO);
    patch(root, UI.home({ name: savedName(), code: params.get('room') || '', saved: saved?.code, soloSaved: solo?.state?.phase === 'playing', busy: app.busy, error: app.error }));
  } else if (!v) patch(root, `<main class="wrap"><div class="panel">${app.reconnecting ? 'Reconnecting to the host…' : 'Connecting…'}</div></main>`);
  else if (v.phase === 'lobby') patch(root, UI.lobby(v, app.me, app.role === 'host', app.solo ? null : app.code, inviteUrl(), app.ui.sel));
  else {
    if (!E.player(v, app.me)) return;
    patch(root, `${UI.game(v, app.me, app.role === 'host', app.solo ? null : app.code, app.ui, gameT())}${app.reconnecting ? '<div class="toast info">Connection lost. Reconnecting…</div>' : ''}`);
    const c = document.getElementById('field'); if (c) { battle.attach(c); battle.set(v); }
  }
  const p = v && v.phase !== 'lobby' && E.player(v, app.me);
  const modal = app.help ? UI.help() : app.mode === 'home' || !p ? '' : v.phase === 'over' ? (Date.now() > (app.overAt || 0) ? UI.over(v, app.role === 'host', app.solo) : '') : p.back ? UI.welcomeBack(v, p) : '';
  const had = modalRoot.childElementCount; patch(modalRoot, modal);
  if (!had && modal) modalRoot.querySelector('button')?.focus({ preventScroll: true });
}
setInterval(() => { if (app.view && app.view.phase !== 'lobby') render(); }, 1000);

let toastTimer;
function toast(msg, info = false) {
  document.querySelector('.toast[data-t]')?.remove(); const el = document.createElement('div');
  el.className = `toast${info ? ' info' : ''}`; el.dataset.t = '1'; el.setAttribute('role', 'status'); el.textContent = msg; document.body.appendChild(el);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 3500);
}
function setView(v) {
  const o = app.view; app.view = v;
  if (v.phase === 'playing' && o?.phase !== 'playing') { app.ui = { tab: 'siege', cls: null, sel: null, fallen: null }; scrollTo(0, 0); if (!localStorage.getItem('cb-help')) { app.help = true; localStorage.setItem('cb-help', '1'); } }
  if (o?.phase === 'playing' && v.breaches.length > o.breaches.length) { app.ui.fallen = `${WALLS[v.breaches.length - 1].name} has fallen!`; if (v.phase === 'over') app.ui.fallen = 'The king is dead!'; clearTimeout(app.fallT); app.fallT = setTimeout(() => { app.ui.fallen = null; render(); }, 4500); }
  if (o?.phase === 'playing' && v.phase === 'over') { app.ui.tab = 'siege'; app.overAt = Date.now() + (v.result.win ? 3500 : 1200); setTimeout(render, v.result.win ? 3600 : 1300); }
  render();
}

// ---------------- solo and host ----------------

const snapshot = () => ({ code: app.code, state: app.state, tokens: app.tokens, hostPid: app.me, savedAt: Date.now() });
function startSolo(again) {
  localStorage.setItem('oe-name', nameInput() || 'Commander');
  Object.assign(app, { solo: true, role: 'host', mode: 'room', net: OFFLINE, code: null, error: null, tokens: {} });
  const saved = again && load(SOLO);
  if (saved) { app.state = saved.state; app.me = saved.hostPid; const now = Date.now(); if (app.state.paused) E.resume(app.state, now); else E.reopen(app.state, now, saved.savedAt); } else {
    app.state = E.newLobby(); app.me = 'you'; E.addPlayer(app.state, app.me, savedName());
    for (let i = 0; i < 3; i++) E.addAlly(app.state);
  }
  history.replaceState(null, '', homeUrl()); publish();
}
async function startHost(again) {
  const name = nameInput(); if (!name && !again) { app.error = 'Type your name first.'; render(); return; }
  if (name) localStorage.setItem('oe-name', name);
  app.busy = 'host'; app.error = null; render();
  const saved = again ? load(SAVE) : null; let code = saved?.code || newCode(); let net;
  for (let tries = 0; ; tries++) {
    try { net = await hostRoom(code, LOCAL, { onOpen: (c) => app.lastSeen.set(c, Date.now()), onData: hostData, onClose: hostClose }, PREFIX); break; } catch (e) {
      if (again && tries < 6) { await new Promise((r) => setTimeout(r, 4000)); continue; }
      if (!again && tries < 3) { code = newCode(); continue; }
      app.busy = null; app.error = e.message; render(); return;
    }
  }
  Object.assign(app, { net, code, role: 'host', mode: 'room', busy: null });
  if (saved) {
    app.state = saved.state; app.tokens = saved.tokens; app.me = saved.hostPid;
    if (app.state.phase === 'playing') E.reopen(app.state, Date.now(), saved.savedAt);
    for (const p of app.state.players) if (!p.ai) p.online = p.id === app.me;
  } else { app.state = E.newLobby(); app.me = `p${Date.now().toString(36)}`; app.tokens = { [token]: app.me }; E.addPlayer(app.state, app.me, name); }
  history.replaceState(null, '', inviteUrl()); publish();
}

function hostData(c, msg) {
  if (!msg || typeof msg !== 'object') return;
  const s = app.state; const now = Date.now(); app.lastSeen.set(c, now);
  if (msg.t === 'hello') {
    const tok = String(msg.token || '').slice(0, 80); let pid = app.tokens[tok]; const deny = (m) => app.net.send(c, { t: 'reject', msg: m });
    if (!pid || !E.player(s, pid)) {
      if (s.phase === 'lobby') { if (s.players.length >= 4) { deny('This war band is full (4 players).'); return; } pid = `p${Math.random().toString(36).slice(2, 9)}`; E.addPlayer(s, pid, String(msg.name || 'Player')); } else {
        // latecomers can take over an AI ally
        const ally = s.phase === 'playing' && s.players.find((p) => p.ai); if (!ally) { deny('This siege has already started.'); return; }
        E.takeSeat(s, ally.id, String(msg.name || 'Player'), now); pid = ally.id;
      }
      app.tokens[tok] = pid;
    }
    for (const [cc, p] of app.conns) if (p === pid && cc !== c) { app.conns.delete(cc); app.net.drop(cc); }
    app.conns.set(c, pid); const p = E.player(s, pid); p.online = true; p.left = false; s.rev++; E.hello(s, pid, now);
    app.net.send(c, { t: 'welcome', pid, code: app.code }); publish();
  } else if (msg.t === 'act') { const pid = app.conns.get(c); if (pid) hostAct(pid, msg.action, (m) => app.net.send(c, { t: 'error', msg: m })); } else if (msg.t === 'ping') app.net.send(c, { t: 'pong' });
}
function hostClose(c) {
  const pid = app.conns.get(c); app.conns.delete(c); app.lastSeen.delete(c);
  if (pid && ![...app.conns.values()].includes(pid)) { const p = E.player(app.state, pid); if (p) { p.online = false; app.state.rev++; } publish(); }
}
setInterval(() => { if (app.role !== 'host') return; for (const [c, t] of app.lastSeen) if (Date.now() - t > 15000) { app.net.drop(c); hostClose(c); } }, 3000);

// the siege clock
setInterval(() => {
  const s = app.state; if (app.role !== 'host' || s?.phase !== 'playing') return;
  const now = Date.now(); let changed = E.tick(s, now);
  if (!s.paused) for (const p of s.players) if (runs(p) && s.t >= (app.aiNext[p.id] || 0)) { app.aiNext[p.id] = s.t + 8 + Math.random() * 6; const r = s.rev; try { aiStep(s, p); } catch (e) { console.error('AI', e); } changed ||= r !== s.rev; }
  if (changed || now - app.lastSend > 1000) publish();
}, 250);

function hostAct(pid, a, fail) {
  const s = app.state; const host = pid === s.hostId; const now = Date.now(); const only = (m) => { if (!host) throw new E.RuleError(m); };
  try {
    switch (a?.type) {
      case 'rule': only('Only the host can change settings.'); E.setRules(s, { [a.key]: a.value }); break;
      case 'cls': { const id = String(a.id ?? pid); if (id !== pid && !(host && E.player(s, id)?.ai)) throw new E.RuleError('You can only pick your own class.'); E.setClass(s, id, Number(a.i)); break; }
      case 'ally': only('Only the host can add allies.'); E.addAlly(s); break;
      case 'start': only('Only the host can begin.'); app.aiNext = {}; E.startGame(s, now); break;
      case 'kick': {
        only('Only the host can remove players.'); const id = String(a.id); if (id === pid) return; E.removePlayer(s, id);
        for (const [t, p] of Object.entries(app.tokens)) if (p === id) delete app.tokens[t];
        for (const [c, p] of app.conns) if (p === id) { app.net.send(c, { t: 'reject', msg: 'The host removed you from the room.' }); app.conns.delete(c); setTimeout(() => app.net.drop(c), 300); }
        break;
      }
      case 'quit': if (host) break; if (s.phase === 'lobby') { E.removePlayer(s, pid); for (const [t, p] of Object.entries(app.tokens)) if (p === pid) delete app.tokens[t]; } else E.leave(s, pid); break;
      case 'pauseGame': only('Only the host can pause.'); E.pause(s, now); break;
      case 'resumeGame': only('Only the host can resume.'); E.resume(s, now); break;
      case 'again': {
        only('Only the host can start again.'); if (s.phase !== 'over') break;
        const f = E.newLobby(); f.rules = s.rules; f.hostId = s.hostId; f.rev = s.rev + 1; f.players = s.players.filter((p) => p.ai || p.online).map(({ id, name, cls, ai, online }) => ({ id, name, cls, ai, online })); app.state = f; break;
      }
      default: E.apply(s, a, pid, now);
    }
  } catch (e) { if (e instanceof E.RuleError) fail(e.message); else { console.error(e); fail('Something went wrong with that order.'); } return; }
  publish();
}
function publish() {
  const s = app.state; if (!s) return; const now = Date.now(); app.lastSend = now;
  if (now - app.lastSave > 3000 || s.phase !== 'playing') { app.lastSave = now; store(app.solo ? SOLO : SAVE, snapshot()); }
  const view = structuredClone(s);
  for (const c of app.conns.keys()) app.net.send(c, { t: 'state', view, now });
  app.offset = 0; setView(view);
}

// ---------------- client ----------------

async function startClient(code, quiet = false) {
  const name = nameInput() || savedName();
  if (!quiet) {
    if (!name) { app.error = 'Type your name first.'; render(); return; }
    if (!/^[A-Z0-9]{4,6}$/.test(code)) { app.error = 'Room codes are 5 letters or numbers.'; render(); return; }
    localStorage.setItem('oe-name', name); app.busy = 'join'; app.error = null; render();
  }
  try { app.net = await joinRoom(code, LOCAL, { onData: clientData, onClose: clientLost }, PREFIX); } catch (e) { if (quiet) throw e; app.busy = null; app.error = e.message; render(); return; }
  Object.assign(app, { code, role: 'client', mode: 'room', busy: null, lastHeard: Date.now() });
  sessionStorage.setItem('cb-room', code); history.replaceState(null, '', inviteUrl());
  app.net.send({ t: 'hello', token, name }); render();
}
function clientData(msg) {
  app.lastHeard = Date.now();
  if (msg.t === 'welcome') { app.me = msg.pid; app.reconnecting = false; } else if (msg.t === 'state') { app.offset = msg.now - Date.now(); app.reconnecting = false; setView(msg.view); } else if (msg.t === 'error') toast(msg.msg);
  else if (msg.t === 'reject') { sessionStorage.removeItem('cb-room'); app.net?.close(); Object.assign(app, { net: null, mode: 'home', role: null, view: null, error: msg.msg }); render(); }
}
function clientLost() {
  if (app.role !== 'client' || app.reconnecting || app.mode === 'home') return;
  app.reconnecting = true; render();
  const retry = async () => { if (app.role !== 'client' || app.mode === 'home') return; try { app.net?.close(); } catch { /* already gone */ } try { await startClient(app.code, true); } catch { setTimeout(retry, 3000); } };
  setTimeout(retry, 1500);
}
setInterval(() => { if (app.role !== 'client' || !app.net) return; app.net.send({ t: 'ping' }); if (!app.reconnecting && Date.now() - app.lastHeard > 15000) clientLost(); }, 4000);

// ---------------- actions ----------------

function act(a) { if (app.role === 'host') hostAct(app.me, a, (m) => toast(m)); else app.net?.send({ t: 'act', action: a }); }
function leave(dest = homeUrl()) {
  const playing = app.view?.phase === 'playing';
  if (app.solo) { if (playing) { E.pause(app.state, Date.now()); store(SOLO, snapshot()); } else localStorage.removeItem(SOLO); app.left = true; location.href = dest; return; }
  if (playing && !confirm(app.role === 'host' ? 'You are the host, so leaving stops the siege for everyone. You can resume it later from this browser. Leave?' : 'Leave the siege? An AI will take over your camp. You can rejoin with the same code.')) return;
  if (app.role === 'host') { if (playing) { E.pause(app.state, Date.now()); publish(); store(SAVE, snapshot()); } else localStorage.removeItem(SAVE); } else act({ type: 'quit' });
  sessionStorage.removeItem('cb-room'); app.left = true; setTimeout(() => { app.net?.close(); location.href = dest; }, 250);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return; const d = el.dataset; const i = Number(d.i);
  switch (d.act) {
    case 'solo': startSolo(false); break; case 'soloResume': startSolo(true); break;
    case 'host': startHost(false); break; case 'resume': startHost(true); break;
    case 'join': startClient((document.getElementById('code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')); break;
    case 'copy': navigator.clipboard?.writeText(d.url).then(() => toast('Invite link copied.', true), () => toast(d.url, true)); break;
    case 'leave': leave(); break; case 'arcade': leave('../'); break;
    case 'help': app.help = true; render(); break; case 'helpClose': app.help = false; render(); break; case 'helpBg': if (ev.target === el) { app.help = false; render(); } break;
    case 'seat': app.ui.sel = d.id; render(); break;
    case 'cls': { const s = E.player(app.view, app.ui.sel); act({ type: 'cls', i, id: s && (s.id === app.me || (s.ai && app.role === 'host')) ? s.id : app.me }); break; }
    case 'ally': case 'start': case 'pauseGame': case 'resumeGame': case 'again': case 'answer': act({ type: d.act }); break;
    case 'kick': act({ type: 'kick', id: d.id }); break;
    case 'tab': app.ui.tab = d.tab; scrollTo(0, 0); render(); break;
    case 'view': app.ui.cls = i; render(); break;
    case 'send': act({ type: 'send', n: d.n }); break;
    case 'engine': act({ type: 'engine', n: Number(d.n) }); break;
    case 'build': act({ type: d.kind, i }); break;
    case 'learn': act({ type: 'learn', i }); break;
    case 'backSend': act({ type: 'send', n: 'all' }); break; case 'backClose': act({ type: 'seenBack' }); break;
    default:
  }
});
document.addEventListener('change', (ev) => { const k = ev.target.dataset?.rule; if (k) act({ type: 'rule', key: k, value: ev.target.value }); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'code') document.querySelector('[data-act=join]')?.click(); if (ev.key === 'Escape' && app.help) { app.help = false; render(); } });
// signs of life, so the host knows who is really there
for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) document.addEventListener(e, () => { const p = app.view?.phase === 'playing' && E.player(app.view, app.me); if (p && (p.away || Date.now() - app.lastHere > 20000)) { app.lastHere = Date.now(); act({ type: 'here' }); } }, { passive: true });

window.addEventListener('beforeunload', (ev) => {
  if (app.left || app.role !== 'host' || app.state?.phase !== 'playing') return;
  store(app.solo ? SOLO : SAVE, snapshot()); if (!app.solo) { ev.preventDefault(); ev.returnValue = ''; }
});
// solo sieges wait for you while the tab is hidden
document.addEventListener('visibilitychange', () => {
  const s = app.state; if (!app.solo || s?.phase !== 'playing') return;
  if (document.hidden && !s.paused) { app.autoPaused = true; E.pause(s, Date.now()); app.lastSave = 0; publish(); } else if (!document.hidden && app.autoPaused) { app.autoPaused = false; E.resume(s, Date.now()); publish(); }
});

render();
const rejoin = sessionStorage.getItem('cb-room');
if (rejoin && savedName()) startClient(rejoin, true).catch(() => { sessionStorage.removeItem('cb-room'); app.mode = 'home'; render(); });
if (LOCAL) window.crown = { app, E };   // for tests with ?local=1
