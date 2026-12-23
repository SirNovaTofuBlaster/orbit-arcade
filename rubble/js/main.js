import { create } from './blast.js';
import { AGES, ARMS, LIST, PERKS, mods } from './data.js';
import { ICONS } from './icons.js';
import * as K from './career.js';
import { Room, LADDERS } from './room.js';
import { patch } from './patch.js';

const $ = (id) => document.getElementById(id), view = $('view'), tagBox = $('tags'), SAVE = 'rubble-save-v1';
const params = new URLSearchParams(location.search), LOCAL = params.has('local');
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* blocked or full: play on without a save */ } };
const token = (() => { try { let t = sessionStorage.getItem('oe-token'); if (!t) { t = crypto.getRandomValues(new Uint32Array(4)).join('-'); sessionStorage.setItem('oe-token', t); } return t; } catch { return crypto.getRandomValues(new Uint32Array(4)).join('-'); } })();
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US'), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d, n = 36, w = 2.2) => `<svg width="${n}" height="${n}" viewBox="0 0 40 40" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;
const tool = (d) => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;

let save; try { save = K.tidy(JSON.parse(read(SAVE) || 'null')); } catch { save = K.fresh(); }
const store = () => write(SAVE, JSON.stringify(save));
const app = { tab: 'city', pick: null, busy: null, error: null, waiting: 'Building the city', no3d: false, reset: false };
// the city on screen. left: shots. sum: money from finished shots. bill: filled in once both shots have settled
const stage = { left: 2, sum: 0, jack: 0, hits: [], bill: null, used: false, feed: [], record: false, told: 0 };
let g = null, room = null, roundOn = null;
const duel = () => !!room?.s && room.s.phase !== 'lobby', key = () => (duel() ? room.s.weapon : save.key), level = () => (duel() ? mods() : mods(save.have[save.key]));
const cash = () => stage.sum + (g?.state.firing ? g.world.money : 0);

// ---------- playing a city ----------
function begin(seed, how) {
  app.waiting = 'Building the city'; draw();
  setTimeout(() => { // let the message paint before the heavy work
    try {
      if (!g) { g = create(view, { seed, how, onEvent: heard, onDone: settled, onFrame: follow }); g.start(); } else g.load(seed, how);
    } catch (e) { console.error(e); app.no3d = true; app.waiting = null; draw(); return; }
    Object.assign(stage, { left: 2, sum: 0, jack: 0, hits: [], bill: null, feed: [], record: false, told: 0 }); arm(); g.aim.on = false; app.waiting = null; patch(tagBox, g.city.spots.map((s) => `<div>${esc(s.name)} ${usd(s.pay)}</div>`).join('')); if (app.tab !== 'city') g.pause(); draw();
  }, 60);
}
const solo = () => begin(1 + Math.floor(Math.random() * 1e9), { spots: 4 + save.perk.map, domino: 1 + save.perk.domino * 0.15 });
function arm() { if (g) { g.aim.key = key(); g.aim.size = level().size; } }
function shoot() {
  if (!g || g.state.firing || stage.left < 1 || app.waiting || stage.bill) return; stage.left--; stage.used = true; g.fire(key(), g.aim.x, g.aim.z, g.aim.y || 0, level()); if (duel()) room.tell('live', stage.sum, stage.left); draw();
}
function heard(e) { if (e.type === 'jackpot') { stage.jack += e.pay; stage.hits.push(e.name); stage.feed.push({ text: `${e.name}! +${usd(e.pay)}`, until: Date.now() + 4500 }); draw(); } }
function settled() {
  stage.sum += g.world.money; const seen = g;
  if (stage.left > 0) { setTimeout(() => { if (g === seen && !g.state.firing && !stage.bill) { g.goal.lift = 0; g.goal.span = Math.min(g.goal.span, 260); } }, 900); draw(); return; }
  g.aim.on = false; const b = g.city.buildings, p = K.payout(save, { smashed: stage.sum - stage.jack, jackpots: stage.jack, down: b.filter((q) => q.left < q.count * 0.5).length, of: b.length });
  if (duel()) { p.earned -= p.top; p.top = 0; room.tell('done', p.earned, 0); } else { stage.record = K.bank(save, p); store(); } stage.bill = p; draw();
}
function follow() { // jackpot labels, and the live counter
  const w = view.clientWidth, h = view.clientHeight, kids = tagBox.children; for (let i = 0; i < kids.length; i++) { const s = g.city.spots[i], d = kids[i]; if (!s) continue; const [x, y] = g.screen(s.x, s.y + 8, s.z); d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; d.style.visibility = s.hit || g.state.firing || x < 0 || y < 20 || x > w || y > h ? 'hidden' : 'visible'; }
  const c = $('cash'); if (c) { const t = usd(cash()); if (c.textContent !== t) c.textContent = t; }
}
setInterval(() => {
  if (stage.feed.some((f) => Date.now() > f.until)) { stage.feed = stage.feed.filter((f) => Date.now() <= f.until); draw(); }
  if (duel() && room.s.phase === 'play' && g?.state.firing && Math.abs(cash() - stage.told) > 1500) { stage.told = cash(); room.tell('live', stage.told, stage.left); }
}, 400);

// ---------- pointer and keys ----------
const held = new Map(); const aimAt = (e) => { const [x, z, y] = g.pick(e.clientX, e.clientY); Object.assign(g.aim, { on: stage.left > 0 || g.state.firing, x, z, y }); };
view.addEventListener('pointerdown', (e) => { if (!g) return; view.setPointerCapture(e.pointerId); held.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, far: false }); });
view.addEventListener('pointermove', (e) => {
  if (!g) return; const p = held.get(e.pointerId); if (!p) return aimAt(e); if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) p.far = true;
  if (p.far) { if (p.b === 2 || e.shiftKey) g.turn((p.x - e.clientX) * 0.008); else g.pan(e.clientX - p.x, e.clientY - p.y); } p.x = e.clientX; p.y = e.clientY;
});
view.addEventListener('pointerup', (e) => { const p = held.get(e.pointerId); held.delete(e.pointerId); if (!p || p.far || p.b !== 0 || !g || g.state.firing) return; aimAt(e); shoot(); });
view.addEventListener('pointercancel', (e) => held.delete(e.pointerId));
view.addEventListener('pointerleave', () => { if (g && !g.state.firing) g.aim.on = false; });
view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { e.preventDefault(); g?.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientX, e.clientY); }, { passive: false });
view.addEventListener('keydown', (e) => {
  if (!g || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], a = g.view.az;
  if (d) { const n = g.view.span * 0.02, lim = g.city.half, x = g.aim.x + (d[0] * Math.cos(a) + d[1] * Math.sin(a)) * n, z = g.aim.z + (-d[0] * Math.sin(a) + d[1] * Math.cos(a)) * n; Object.assign(g.aim, { on: true, x: Math.max(-lim, Math.min(lim, x)), z: Math.max(-lim, Math.min(lim, z)), y: 0 }); if (!g.state.firing && Math.hypot(x - g.goal.x, z - g.goal.z) > g.view.span * 0.3) { g.goal.x = x; g.goal.z = z; } }
  else if (k === ' ') { if (!e.repeat) shoot(); } else if (k === 'q') g.turn(-0.2); else if (k === 'e') g.turn(0.2); else if (k === '+' || k === '=') g.zoom(0.85); else if (k === '-') g.zoom(1.18); else return; e.preventDefault();
});

// ---------- what's on the page ----------
function top() {
  const ready = !duel() && K.next(save).some((q) => q.cost <= save.money), tab = (id, name, dot) => `<button data-a="tab" data-v="${id}" ${app.tab === id ? 'aria-current="page"' : ''}>${name}${dot ? '<span class="dot" role="img" aria-label="You can afford something"></span>' : ''}</button>`;
  return `<h1 class="big">RUBBLE</h1><nav aria-label="Screens">${tab('city', 'City')}${tab('lab', 'Research', ready)}${tab('friends', 'Friends')}</nav><a href="../">All games</a><div class="money big" aria-label="Money">${usd(save.money)}</div>`;
}
function hud() {
  if (app.no3d) return '<div class="wait"><div style="font:600 18px Barlow,sans-serif;max-width:420px">Rubble needs 3D graphics, and this browser has them switched off. Turn on hardware acceleration in its settings, or try another browser.</div></div>';
  if (!g || app.waiting) return `<div class="wait big" role="status">${app.waiting || ''}</div>`; const n = stage.left, w = ARMS[key()], steer = ['cruise', 'twister', 'laser'].includes(w.kind);
  const title = duel() ? `Round ${room.s.round + 1} of ${room.s.rounds}` : `City ${save.cities + (stage.bill ? 0 : 1)}`;
  const hint = !stage.used ? 'Click a building to fire. Drag to move, right-drag to turn, scroll to zoom.' : g.state.firing && steer ? 'Steer it with your pointer.' : '';
  return `<div class="tl"><b>${g.city.theme.name}</b><div class="pips">${title}<i class="${n > 0 ? 'on' : ''}"></i><i class="${n > 1 ? 'on' : ''}"></i>${n === 2 ? '2 shots' : n ? '1 shot left' : 'No shots left'}</div></div>
    <div class="tr">Damage<div class="big" id="cash">${usd(cash())}</div></div><div class="feed" role="status">${stage.feed.slice(-4).map((f) => `<div>${esc(f.text)}</div>`).join('')}</div>
    <div class="tools"><button data-a="zoom" data-v="0.75" aria-label="Zoom in">${tool('M10 4v12M4 10h12')}</button><button data-a="zoom" data-v="1.33" aria-label="Zoom out">${tool('M4 10h12')}</button><button data-a="turn" aria-label="Turn the city">${tool('M16 10a6 6 0 1 1-2-4.5M14.5 2v4h-4')}</button></div>${hint ? `<div class="hint">${hint}</div>` : ''}`;
}
const verdict = (s) => (s >= 0.95 ? 'What city?' : s > 0.6 ? 'Wiped out' : s > 0.25 ? 'Flattened' : s > 0.05 ? 'Nice crater' : s > 0.01 ? 'A good dent' : 'A scratch');
const billRows = (p) => `<dt>Buildings and streets</dt><dd>${usd(p.smashed)}</dd>${g.city.spots.map((s) => `<dt class="${s.hit ? '' : 'miss'}">${esc(s.name)}</dt><dd class="${s.hit ? '' : 'miss'}">${s.hit ? usd(s.pay) : 'Missed'}</dd>`).join('')}<dt>${p.down.toLocaleString('en-US')} of ${p.of.toLocaleString('en-US')} buildings down</dt><dd>+${usd(p.bonus)}</dd>${p.clean ? `<dt>Clean sweep</dt><dd>+${usd(p.clean)}</dd>` : ''}${p.top ? `<dt>Insurance</dt><dd>+${usd(p.top)}</dd>` : ''}`;
function side() {
  if (duel()) return duelSide(); const p = stage.bill;
  if (p) {
    const n = K.next(save), can = n.filter((q) => q.cost <= save.money).pop(), goal = n[0];
    const tip = can ? `You can afford ${esc(can.science.toLowerCase())}, which unlocks the ${esc(can.name.toLowerCase())}.` : goal ? `${usd(goal.cost - save.money)} to go until ${esc(goal.science.toLowerCase())} and the ${esc(goal.name.toLowerCase())}.` : 'You have every weapon there is. Go nuts.';
    return `<div data-k="bill"><div class="bill"><h2 class="big">${verdict(p.share)}</h2><dl>${billRows(p)}</dl><div class="sum"><span>Earned</span><span class="big">${usd(p.earned)}</span></div>${stage.record ? '<b>Your best city yet.</b>' : ''}</div><div class="tip">${tip}</div>${can ? '<button class="line" data-a="tab" data-v="lab">Open research</button>' : ''}<button class="go" data-a="next">Next city</button></div>`;
  }
  const w = ARMS[save.key], shut = g?.state.firing;
  return `<div data-k="arms"><div class="arms" role="group" aria-label="Your weapons">${LIST.filter((q) => save.have[q.id]).reverse().map((q) => `<button data-a="arm" data-v="${q.id}" aria-pressed="${q.id === save.key}" ${shut ? 'disabled' : ''}>${svg(ICONS[q.id])}<span>${q.name}</span></button>`).join('')}</div><div class="about"><b>${w.name}</b><br>${w.text}</div></div>`;
}
const table = () => `<div class="rows">${room.table().map((p) => `<div class="row ${p.id === room.me ? 'me' : ''}"><span>${esc(p.name)}<small>${!p.on ? 'Left' : room.s.phase !== 'play' ? '' : p.done ? 'Finished' : p.left === 2 ? 'Aiming' : p.left ? '1 shot left' : 'Last shot'}</small></span><b class="n">${usd(room.total(p))}</b></div>`).join('')}</div>`;
function duelSide() {
  const s = room.s, w = ARMS[s.weapon], me = room.player(room.me), over = s.phase === 'over', all = room.allDone(), win = room.table()[0];
  return `<div data-k="duel"><div class="bill"><h2 class="big">${over ? (win.id === room.me ? 'You win' : `${esc(win.name)} wins`) : stage.bill ? verdict(stage.bill.share) : w.name}</h2>${over ? '' : stage.bill ? `<div class="sum"><span>This city</span><span class="big">${usd(stage.bill.earned)}</span></div>` : `<div>${w.text}</div>`}${table()}</div>
    ${over ? (room.host ? '<button class="go" data-a="again">Play again</button>' : '<div class="tip">The host can start another game.</div>') : room.host ? (all ? `<button class="go" data-a="advance">${s.round + 1 < s.rounds ? 'Next city' : 'Final scores'}</button>` : me.done ? '<div class="tip">Waiting for the others.</div><button class="line" data-a="advance">Go on without them</button>' : '') : me?.done ? `<div class="tip">${all ? 'Waiting for the host to go on.' : 'Waiting for the others.'}</div>` : ''}<button class="plain" data-a="leave">Leave the game</button></div>`;
}
const X = (q) => q.col * 187, Y = (q) => 34 + q.row * 97;
function lab() {
  const has = (id) => !!save.have[id], cur = ARMS[app.pick] || K.next(save)[0] || ARMS[save.key], own = save.have[cur.id], can = K.open(save, cur), short = cur.cost - save.money, lines = [];
  const bar = (x, y, w, h, on) => lines.push(`<i class="${on ? 'on' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`);
  for (const q of LIST) for (const id of q.needs) { const a = ARMS[id], on = has(id), ay = Y(a) + 35, qy = Y(q) + 35; if (a.col === q.col) { const up = q.row < a.row, x = X(q) + (Math.abs(q.row - a.row) > 1 ? 14 : 75), y0 = up ? Y(q) + 74 : Y(a) + 74, y1 = up ? Y(a) : Y(q); bar(x, y0, 4, y1 - y0, on); } else { const m = X(q) - 19; bar(X(a) + 154, ay, m - X(a) - 154 + 4, 4, on); if (ay !== qy) bar(m, Math.min(ay, qy), 4, Math.abs(ay - qy) + 4, on); bar(m, qy, 19, 4, on); } }
  const node = (q) => `<button data-a="pick" data-v="${q.id}" aria-pressed="${q === cur}" class="${has(q.id) ? 'own' : K.open(save, q) ? 'can' : ''}" style="left:${X(q)}px;top:${Y(q)}px"><b>${q.name}</b><span>${has(q.id) ? 'Yours' : usd(q.cost)}</span></button>`;
  const m = mods(own || undefined), r = (cur.kind === 'salvo' || cur.kind === 'cluster' ? cur.spread : cur.kind === 'fire' ? cur.area + 8 : cur.kind === 'twister' ? cur.reach : cur.kind === 'rods' ? 58 : cur.R || (cur.r || cur.width || 2) * 2.2) * m.size, wide = cur.kind === 'carpet' ? (cur.n + m.extra * cur.more - 1) * cur.gap / 2 + r : cur.kind === 'broadside' ? (cur.n + m.extra * 2 - 1) * cur.gap / 2 + 3 : cur.kind === 'laser' ? 130 : cur.kind === 'twister' ? 90 : r, rows = Array.from({ length: 16 }, (_, i) => -231 + 27 * (i + 1));
  const pip = (n) => `<span class="lv" role="img" aria-label="Level ${n} of 3">${[0, 1, 2].map((i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</span>`, away = cur.needs.filter((id) => !has(id)).map((id) => ARMS[id].name.toLowerCase()).join(' and the ');
  return `<div class="scroll"><div class="tree">${AGES.map((a, i) => `<h3 style="left:${i * 187}px">${a}</h3>`).join('')}${lines.join('')}${LIST.map(node).join('')}</div></div>
  <div class="under"><div class="card"><div class="pick"><div><h2 class="big">${cur.name}</h2><p>${cur.text}</p>${own ? `<button class="line" data-a="take" data-v="${cur.id}" ${duel() ? 'disabled' : ''}>${save.key === cur.id ? 'Chosen for the next shot' : 'Use this one'}</button>` : `<button class="go" data-a="research" data-v="${cur.id}" ${can && short <= 0 ? '' : 'disabled'}>${!can ? `Get the ${away} first` : short > 0 ? `${usd(short)} to go` : `Research ${cur.science.toLowerCase()}`}</button>`}</div>
    <div><svg viewBox="-260 -260 520 520" role="img" aria-label="How much of the city it covers"><rect x="-260" y="-260" width="520" height="520" fill="#4d5535"></rect><rect x="-231" y="-231" width="462" height="462" fill="#3b3e44"></rect><path d="${rows.map((v) => `M${v}-231v462M-231 ${v}h462`).join('')}" stroke="#6b7078" stroke-width="5"></path><rect x="${-wide}" y="${-r}" width="${wide * 2}" height="${r * 2}" rx="${r}" fill="#ff5a26" fill-opacity=".8" stroke="#ffd98a" stroke-width="5"></rect></svg><small>Reach, against a whole city</small></div></div></div>
    <div class="card"><h3>Upgrade the ${cur.name.toLowerCase()}</h3>${['Bigger reach', 'Hits harder', cur.extra].map((n, i) => { const l = own ? own[i] : 0, c = K.upCost(cur.id, l), full = l > 2; return `<button class="up" data-a="up" data-v="${cur.id}" data-i="${i}" ${!own || full || save.money < c ? 'disabled' : ''}><span><b>${cur.kind === 'laser' && !i ? 'Longer burn' : n}</b>${pip(l)}</span><em>${full ? 'Full' : own ? usd(c) : 'Locked'}</em></button>`; }).join('')}</div>
    <div class="card"><h3>Helps every weapon</h3>${PERKS.map((p) => { const l = save.perk[p.id], c = K.perkCost(p, l), full = l > 2; return `<button class="up" data-a="perk" data-v="${p.id}" ${full || save.money < c ? 'disabled' : ''}><span><b>${p.name}</b><span>${p.what}</span>${pip(l)}</span><em>${full ? 'Full' : usd(c)}</em></button>`; }).join('')}</div></div>
  <p style="margin-top:18px">${app.reset ? 'This wipes your money, weapons and upgrades. <button class="plain" data-a="wipe">Yes, start over</button><button class="plain" data-a="keep">Keep my save</button>' : `${save.cities ? `${save.cities} ${save.cities === 1 ? 'city' : 'cities'} flattened, ${usd(save.total)} earned, best city ${usd(save.best)}.` : 'Your progress saves in this browser.'} <button class="plain" data-a="reset">Start over</button>`}</p>`;
}
function friends() {
  const err = app.error ? `<p class="err" role="alert">${esc(app.error)}</p>` : '';
  if (!room?.s) return `<h2 class="big" style="font-size:44px">Same city, same weapon, most damage wins</h2>${err}<div class="two"><div class="card"><label>Your name<input id="name" maxlength="16" value="${esc(read('oe-name') || '')}" autocomplete="nickname"></label><button class="go" data-a="host" ${app.busy ? 'disabled' : ''}>${app.busy === 'host' ? 'Opening the room' : 'Host a game'}</button></div><div class="card"><label>Room code<input id="code" maxlength="5" value="${esc((params.get('room') || '').toUpperCase().slice(0, 5))}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="go" data-a="join" ${app.busy ? 'disabled' : ''}>${app.busy === 'join' ? 'Joining' : 'Join'}</button></div></div><p style="margin-top:16px;color:var(--soft)">Up to 4 players. Everyone plays at the same time on their own screen, with weapons the game hands out. Your own career isn't touched.</p>`;
  const s = room.s; if (s.phase !== 'lobby') return '<p>Your game is running on the City screen.</p><button class="plain" data-a="leave">Leave the game</button>';
  return `${err}<div class="two"><div class="card"><h3>Room code</h3><div class="code big">${s.code}</div><button class="line" data-a="copy">${app.copied ? 'Copied' : 'Copy invite link'}</button></div><div class="card"><h3>${s.players.length} of 4 players</h3><div class="rows">${s.players.map((p) => `<div class="row ${p.id === room.me ? 'me' : ''}">${esc(p.name)}<small>${p.id === 'p0' ? 'Host' : ''}</small></div>`).join('')}</div></div>
    <div class="card"><h3>Length</h3>${Object.entries(LADDERS).map(([k, l]) => `<button class="up" data-a="ladder" data-v="${k}" aria-pressed="${s.ladder === k}" ${room.host ? '' : 'disabled'} style="${s.ladder === k ? 'background:#3a2118' : ''}"><span><b>${l.length} cities</b><span>${l.map((id) => ARMS[id].name).join(', ')}</span></span></button>`).join('')}${room.host ? `<button class="go" data-a="start">Start</button>` : '<div class="tip">The host starts the game.</div>'}</div></div><button class="plain" data-a="leave" style="margin-top:12px">Leave the room</button>`;
}
let queued = false; function draw() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; for (const id of ['city', 'lab', 'friends']) $(id).hidden = app.tab !== id; patch($('top'), top()); if (app.tab === 'city') { patch($('hud'), hud()); patch($('side'), side()); } else if (app.tab === 'lab') patch($('lab'), lab()); else patch($('friends'), friends()); }); }
function go(tab) { app.tab = tab; app.reset = false; if (g) { if (tab === 'city') g.start(); else if (!g.state.firing) g.pause(); } draw(); }

// ---------- friends ----------
function onState(s) {
  if (s.phase === 'play' && roundOn !== `${s.round}:${s.seed}`) { roundOn = `${s.round}:${s.seed}`; app.tab = 'city'; g?.start(); const me = room.player(room.me); if (!me?.done) begin(s.seed, { spots: 4 }); }
  if (s.phase === 'lobby' && roundOn) { roundOn = null; go('friends'); } draw();
}
async function enter(kind) {
  const name = $('name').value.trim() || 'Player', code = $('code').value.trim().toUpperCase(); write('oe-name', name); app.error = null; if (kind === 'join' && code.length !== 5) { app.error = 'Room codes have 5 letters and numbers.'; return draw(); }
  app.busy = kind; draw(); const r = new Room({ local: LOCAL, token, onState: (s) => { if (room === r) onState(s); }, onEnd: (why) => { if (room === r) quit(why); } }); room = r; roundOn = null; try { await (kind === 'host' ? r.open(name) : r.join(code, name)); } catch (e) { if (room === r) room = null; app.error = e.message; } app.busy = null; if (room?.s) onState(room.s); else draw();
}
function quit(why) { const was = duel(); room?.leave(); room = null; roundOn = null; app.error = why || null; go('friends'); if (was) solo(); }

const acts = {
  tab: (v) => go(v), zoom: (v) => g?.zoom(+v), turn: () => g?.turn(Math.PI / 4), next: () => { if (stage.bill && !duel()) solo(); }, arm: (v) => { if (g?.state.firing || !save.have[v]) return; save.key = v; arm(); store(); },
  pick: (v) => { app.pick = v; }, take: (v) => { save.key = v; app.pick = v; arm(); store(); go('city'); }, research: (v) => { if (K.research(save, v)) { app.pick = v; if (!duel()) arm(); store(); } }, up: (v, d) => { if (K.upgrade(save, v, +d.i)) { app.pick = v; if (!duel()) arm(); store(); } }, perk: (v) => { if (K.buyPerk(save, v)) store(); },
  reset: () => { app.reset = true; }, keep: () => { app.reset = false; }, wipe: () => { save = K.fresh(); app.reset = false; app.pick = null; store(); if (!duel()) solo(); },
  host: () => enter('host'), join: () => enter('join'), ladder: (v) => room.ladder(v), start: () => room.begin(), advance: () => room.advance(), again: () => room.again(), leave: () => quit(),
  copy: async () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', room.code); if (LOCAL) u.searchParams.set('local', '1'); try { await navigator.clipboard.writeText(u.toString()); app.copied = true; setTimeout(() => { app.copied = false; draw(); }, 2000); draw(); } catch { app.error = `Send this link: ${u}`; draw(); } },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; acts[b.dataset.a]?.(b.dataset.v, b.dataset); draw(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'code') acts.join(); });
addEventListener('beforeunload', (e) => { if (room?.host && room.s.players.length > 1) e.preventDefault(); });

if (params.has('room')) app.tab = 'friends';
draw(); solo();
if (LOCAL) window.rubble = { app, stage, get g() { return g; }, get save() { return save; }, set save(s) { save = K.tidy(s); store(); arm(); draw(); }, get room() { return room; }, begin, shoot, draw };
