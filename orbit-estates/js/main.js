import * as E from './engine.js';
import * as UI from './ui.js';
import { view } from './view.js';
import { hostRoom, joinRoom } from '../../shared/net.js';

const root = document.getElementById('app');
const modalRoot = document.getElementById('modal');
const params = new URLSearchParams(location.search);
const LOCAL = params.has('local');

// sessionStorage: one identity per tab, so several tabs can play in local test mode
const token = sessionStorage.getItem('oe-token') || (() => {
  const t = crypto.getRandomValues(new Uint32Array(4)).join('-');
  sessionStorage.setItem('oe-token', t); return t;
})();

const app = {
  mode: 'home', role: null, code: null, me: null, state: null, net: null,
  ui: { selected: null, clockOffset: 0 }, trade: null, busy: null, error: null,
  // host only
  tokens: {}, conns: new Map(), lastSeen: new Map(),
  // client only
  lastHeard: 0, reconnecting: false,
};

const savedName = () => localStorage.getItem('oe-name') || '';
const nameInput = () => (document.getElementById('name')?.value || savedName()).trim();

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

function render() {
  if (app.mode === 'home') {
    const saved = JSON.parse(localStorage.getItem('oe-host-save') || 'null');
    root.innerHTML = UI.home({
      name: savedName(), code: params.get('room') || '', saved: saved?.code, busy: app.busy, error: app.error, local: LOCAL, other: view.other(new URLSearchParams(location.search)),
    });
  } else if (!app.state) {
    root.innerHTML = `<main class="center-page"><div class="okbox">${app.reconnecting ? 'Reconnecting to the host…' : 'Connecting…'}</div></main>`;
  } else if (app.state.phase === 'lobby') {
    root.innerHTML = UI.lobby(app.state, app.me, app.role === 'host', app.code, inviteUrl());
  } else {
    root.innerHTML = view.game(app)
      + (app.reconnecting ? '<div class="toast info">Connection lost — reconnecting…</div>' : '');
  }
  if (app.trade && app.state?.phase === 'playing') modalRoot.innerHTML = UI.tradeModal(app.state, app.me, app.trade);
  else modalRoot.innerHTML = '';
  view.after(app);
}
view.refresh = render;

let toastTimer;
function toast(msg, info = false) {
  document.querySelector('.toast[data-t]')?.remove();
  const el = document.createElement('div');
  el.className = `toast${info ? ' info' : ''}`; el.dataset.t = '1'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 3500);
}

// live auction countdown without re-rendering everything
setInterval(() => {
  const el = document.querySelector('[data-auction-timer]');
  const au = app.state?.auction;
  if (el && au) {
    const left = Math.max(0, Math.ceil((au.endsAt - (Date.now() + app.ui.clockOffset)) / 1000));
    el.textContent = `0:${String(left).padStart(2, '0')}`;
  }
}, 250);

// ---------------- host ----------------

async function startHost(resume) {
  const name = nameInput();
  if (!name && !resume) { app.error = 'Type your name first.'; render(); return; }
  if (name) localStorage.setItem('oe-name', name);
  app.busy = resume ? 'host' : 'host'; app.error = null; render();
  const saved = resume ? JSON.parse(localStorage.getItem('oe-host-save') || 'null') : null;
  let code = saved?.code || newCode();
  let net;
  for (let tries = 0; ; tries++) {
    try {
      net = await hostRoom(code, LOCAL, { onOpen: hostOpen, onData: hostData, onClose: hostClose }, 'orbit-estates-v1-');
      break;
    } catch (e) {
      if (resume && tries < 6) { await new Promise((r) => setTimeout(r, 4000)); continue; } // the old room ID can take a moment to free up
      if (!resume && tries < 3) { code = newCode(); continue; }
      app.busy = null; app.error = e.message; render(); return;
    }
  }
  app.net = net; app.code = code; app.role = 'host'; app.mode = 'room'; app.busy = null;
  if (saved) {
    app.state = saved.state; app.tokens = saved.tokens; app.me = saved.hostPid;
    for (const p of app.state.players) p.online = p.id === app.me;
  } else {
    app.state = E.newLobby(name);
    app.me = `p${Date.now().toString(36)}`;
    app.tokens = { [token]: app.me };
    E.addPlayer(app.state, app.me, name);
  }
  history.replaceState(null, '', inviteUrl());
  saveHost(); render();
}

function hostOpen(connId) { app.lastSeen.set(connId, Date.now()); }

function hostData(connId, msg) {
  if (!msg || typeof msg !== 'object') return;
  app.lastSeen.set(connId, Date.now());
  const s = app.state;
  if (msg.t === 'hello') {
    const tok = String(msg.token || '').slice(0, 80);
    let pid = app.tokens[tok];
    if (!pid) {
      if (s.phase !== 'lobby') { app.net.send(connId, { t: 'reject', msg: 'This game has already started.' }); return; }
      if (s.players.length >= 4) { app.net.send(connId, { t: 'reject', msg: 'This room is full (4 players).' }); return; }
      pid = `p${Math.random().toString(36).slice(2, 9)}`;
      app.tokens[tok] = pid;
      E.addPlayer(s, pid, String(msg.name || 'Player'));
    }
    for (const [c, p] of app.conns) if (p === pid && c !== connId) { app.conns.delete(c); app.net.drop(c); }
    app.conns.set(connId, pid);
    const pl = E.player(s, pid); if (pl) pl.online = true;
    app.net.send(connId, { t: 'welcome', pid, code: app.code });
    publish();
  } else if (msg.t === 'act') {
    const pid = app.conns.get(connId);
    if (pid) hostAct(pid, msg.action, (err) => app.net.send(connId, { t: 'error', msg: err }));
  } else if (msg.t === 'ping') {
    app.net.send(connId, { t: 'pong' });
  }
}

function hostClose(connId) {
  const pid = app.conns.get(connId);
  app.conns.delete(connId); app.lastSeen.delete(connId);
  if (pid && ![...app.conns.values()].includes(pid)) {
    const p = E.player(app.state, pid); if (p) p.online = false;
    publish();
  }
}

// drop connections that went quiet (WebRTC can take a long time to notice)
setInterval(() => {
  if (app.role !== 'host') return;
  const now = Date.now();
  for (const [c, t] of app.lastSeen) if (now - t > 15000) { app.net.drop(c); hostClose(c); }
}, 3000);

// host clock: closes auctions when their timer runs out
setInterval(() => {
  if (app.role !== 'host' || !app.state?.auction) return;
  if (Date.now() >= app.state.auction.endsAt) {
    try { E.apply(app.state, { type: 'auctionTick' }, 'host-system'); } catch (e) { console.warn(e); }
    publish();
  }
}, 300);

function hostAct(pid, action, onError) {
  const s = app.state; const isHostPlayer = pid === s.hostId;
  try {
    switch (action?.type) {
      case 'setRule': {
        if (!isHostPlayer || s.phase !== 'lobby') throw new E.RuleError('Only the host can change rules.');
        const { key, value } = action;
        if (key === 'startCash') s.rules.startCash = [1000, 1500, 2000, 2500].includes(Number(value)) ? Number(value) : 1500;
        else if (['jackpot', 'doubleLaunch', 'auctions'].includes(key)) s.rules[key] = !!value;
        break;
      }
      case 'start':
        if (!isHostPlayer) throw new E.RuleError('Only the host can start.');
        E.startGame(s);
        break;
      case 'kick': {
        if (!isHostPlayer || s.phase !== 'lobby') throw new E.RuleError('Only the host can remove players in the lobby.');
        const target = String(action.id);
        E.removePlayer(s, target);
        for (const [tok, p] of Object.entries(app.tokens)) if (p === target) delete app.tokens[tok];
        for (const [c, p] of app.conns) if (p === target) { app.net.send(c, { t: 'reject', msg: 'The host removed you from the room.' }); app.conns.delete(c); setTimeout(() => app.net.drop(c), 300); }
        break;
      }
      case 'setLook':
        E.setLook(s, pid, { badge: action.badge, color: action.color });
        break;
      case 'leaveLobby':
        if (s.phase === 'lobby' && !isHostPlayer) {
          E.removePlayer(s, pid);
          for (const [tok, p] of Object.entries(app.tokens)) if (p === pid) delete app.tokens[tok];
        }
        break;
      case 'newGame':
        if (!isHostPlayer || s.phase !== 'over') throw new E.RuleError('Only the host can reset after the game ends.');
        s.phase = 'lobby'; s.turn = null; s.auction = null; s.trades = []; s.winner = null; s.log = [];
        for (const p of s.players) Object.assign(p, { cash: 0, bankrupt: false, inJail: false, passes: 0, pos: 0 });
        break;
      default:
        E.apply(s, action, pid);
    }
  } catch (e) {
    if (e instanceof E.RuleError) { onError(e.message); return; }
    console.error(e); onError('Something went wrong with that move.'); return;
  }
  publish();
}

function publish() {
  saveHost();
  app.net?.broadcast({ t: 'state', state: app.state, now: Date.now() });
  render();
}

function saveHost() {
  if (app.role !== 'host') return;
  localStorage.setItem('oe-host-save', JSON.stringify({ code: app.code, state: app.state, tokens: app.tokens, hostPid: app.me }));
}

// ---------------- client ----------------

async function startClient(code, quiet = false) {
  const name = nameInput();
  if (!quiet) {
    if (!name) { app.error = 'Type your name first.'; render(); return; }
    if (!/^[A-Z0-9]{4,6}$/.test(code)) { app.error = 'Room codes are 5 letters or numbers.'; render(); return; }
    localStorage.setItem('oe-name', name);
    app.busy = 'join'; app.error = null; render();
  }
  try {
    app.net = await joinRoom(code, LOCAL, { onData: clientData, onClose: clientLost }, 'orbit-estates-v1-');
  } catch (e) {
    if (quiet) throw e;
    app.busy = null; app.error = e.message; render(); return;
  }
  app.code = code; app.role = 'client'; app.mode = 'room'; app.busy = null; app.lastHeard = Date.now();
  sessionStorage.setItem('oe-room', code);
  history.replaceState(null, '', inviteUrl());
  app.net.send({ t: 'hello', token, name });
  render();
}

function clientData(msg) {
  app.lastHeard = Date.now();
  if (msg.t === 'welcome') { app.me = msg.pid; app.reconnecting = false; }
  else if (msg.t === 'state') {
    app.state = msg.state; app.ui.clockOffset = msg.now - Date.now(); app.reconnecting = false;
    if (app.trade && !E.player(app.state, app.trade.to)) app.trade = null;
    render();
  } else if (msg.t === 'error') toast(msg.msg);
  else if (msg.t === 'reject') {
    sessionStorage.removeItem('oe-room');
    app.net?.close(); app.net = null; app.mode = 'home'; app.role = null; app.state = null; app.error = msg.msg; render();
  }
}

function clientLost() {
  if (app.role !== 'client' || app.reconnecting || app.mode === 'home') return;
  app.reconnecting = true; render();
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

function act(action) {
  if (app.role === 'host') hostAct(app.me, action, (m) => toast(m));
  else app.net?.send({ t: 'act', action });
}

function leave(dest = location.pathname + (LOCAL ? '?local=1' : '')) {
  if (app.role === 'host' && app.state?.phase === 'playing' && !confirm('You are the host. Leaving ends the game for everyone (you can resume it later from the home screen). Leave?')) return;
  if (app.role === 'host' && app.state?.phase !== 'playing') localStorage.removeItem('oe-host-save');
  if (app.role === 'client' && app.state?.phase === 'lobby') act({ type: 'leaveLobby' });
  sessionStorage.removeItem('oe-room');
  setTimeout(() => { app.net?.close(); location.href = dest; }, 150);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'closeTradeBg' && ev.target !== el) return;
  const tile = el.dataset.tile != null ? Number(el.dataset.tile) : undefined;
  switch (a) {
    case 'host': startHost(false); break;
    case 'resume': startHost(true); break;
    case 'join': startClient((document.getElementById('code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')); break;
    case 'copyLink':
      navigator.clipboard?.writeText(el.dataset.url).then(() => toast('Invite link copied.', true), () => toast(el.dataset.url, true));
      break;
    case 'leave': leave(); break;
    case 'arcade': leave('../'); break;
    case 'start': act({ type: 'start' }); break;
    case 'kick': act({ type: 'kick', id: el.dataset.id }); break;
    case 'newGame': act({ type: 'newGame' }); break;
    case 'pickBadge': act({ type: 'setLook', badge: el.dataset.badge }); break;
    case 'pickColor': act({ type: 'setLook', color: el.dataset.color }); break;
    case 'select': app.ui.selected = app.ui.selected === tile ? null : tile; render(); break;
    case 'roll': case 'buy': case 'decline': case 'endTurn': case 'payFine': case 'usePass': case 'auctionOut': case 'forceEndTurn':
      act({ type: a }); break;
    case 'bankrupt':
      if (confirm('Declare bankruptcy? You will be out of the game.')) act({ type: 'bankrupt' });
      break;
    case 'bid': act({ type: 'bid', amount: Number(el.dataset.amount) }); break;
    case 'build': case 'sell': case 'mortgage': case 'unmortgage': act({ type: a, tile }); break;
    case 'openTrade': app.trade = { to: el.dataset.id, give: { props: [], cash: 0 }, get: { props: [], cash: 0 } }; render(); break;
    case 'closeTrade': case 'closeTradeBg': app.trade = null; render(); break;
    case 'sendTrade':
      act({ type: 'proposeTrade', to: app.trade.to, give: app.trade.give, get: app.trade.get });
      app.trade = null; render(); break;
    case 'acceptTrade': act({ type: 'respondTrade', id: Number(el.dataset.id), accept: true }); break;
    case 'declineTrade': act({ type: 'respondTrade', id: Number(el.dataset.id), accept: false }); break;
    case 'cancelTrade': act({ type: 'cancelTrade', id: Number(el.dataset.id) }); break;
    case 'counterTrade': {
      const tr = app.state.trades.find((t) => t.id === Number(el.dataset.id));
      if (!tr) break;
      act({ type: 'respondTrade', id: tr.id, accept: false });
      app.trade = { to: tr.from, give: { ...tr.get, props: [...tr.get.props] }, get: { ...tr.give, props: [...tr.give.props] } };
      render(); break;
    }
    default:
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.rule) {
    act({ type: 'setRule', key: el.dataset.rule, value: el.type === 'checkbox' ? el.checked : el.value });
  } else if (el.dataset.trade && app.trade) {
    const side = app.trade[el.dataset.trade]; const i = Number(el.value);
    side.props = el.checked ? [...new Set([...side.props, i])] : side.props.filter((x) => x !== i);
  } else if (el.dataset.tradeCash && app.trade) {
    app.trade[el.dataset.tradeCash].cash = Math.max(0, Math.floor(Number(el.value) || 0));
  }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.tradeCash && app.trade) app.trade[el.dataset.tradeCash].cash = Math.max(0, Math.floor(Number(el.value) || 0));
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'code') document.querySelector('[data-act=join]')?.click();
  if (ev.key === 'Escape' && app.trade) { app.trade = null; render(); }
});

window.addEventListener('beforeunload', (ev) => {
  if (app.role === 'host' && app.state?.phase === 'playing') { ev.preventDefault(); ev.returnValue = ''; }
});

// ---------------- boot ----------------

render();
const rejoin = sessionStorage.getItem('oe-room');
if (rejoin && savedName()) {
  startClient(rejoin, true).catch(() => { sessionStorage.removeItem('oe-room'); app.mode = 'home'; render(); });
}
