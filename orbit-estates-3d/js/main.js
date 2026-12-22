// Orbit Estates 3D: the same game as ../../orbit-estates (rules, rooms, saves, screens),
// drawn on a 3D board. This file keeps the board in step with the game and lays the panels over it.
import * as E from '../../orbit-estates/js/engine.js';
import * as UI from '../../orbit-estates/js/ui.js';
import { TILES } from '../../orbit-estates/js/board.js';
import { icon, SPECIAL } from '../../shared/art.js';
import { view } from '../../orbit-estates/js/view.js';
import { create } from './scene.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('board'), tags = $('tags');
const small = matchMedia('(max-width: 860px)');
const { esc } = UI;

let board = null;      // the 3D scene; false when this browser can't do 3D
let app = null;        // the game's own app object (from main.js)
let shown = null;      // the state on screen: lags behind the real one while a move plays out
let fed = '';          // last real state seen, as text
let queue = [], busy = null, card = null, total = null, epoch = 0;
let tab = innerWidth < 1340 ? null : 'space', zoomed = false, follow = small.matches;
const flat = view.game;

// ---------- keeping the board in step ----------

function build() {
  if (board !== null) return;
  try {
    board = create(canvas, {
      onSelect: (i) => { app.ui.selected = i; tab = 'space'; scrolls.space = 0; document.querySelector('[data-scroll=space]')?.scrollTo(0, 0); view.refresh(); },
      onZoom: (on, wasFollowing) => { if (zoomed !== on || wasFollowing) { zoomed = on; follow = false; view.refresh(); } },
      onStep: (id, left) => { total = left ? { text: String(left), id } : null; },
      onFrame: tagFrame,
    });
  } catch (e) { console.warn('No 3D here, using the flat board.', e); board = false; stage.hidden = true; }
}

function paint(s) { // put a state on the board, no animation
  const colour = Object.fromEntries(s.players.map((p) => [p.id, p.color]));
  TILES.forEach((t, i) => {
    const pr = s.props[i]; if (!pr) return;
    board.setOwner(i, pr.owner ? colour[pr.owner] : null); board.setMortgaged(i, pr.mortgaged); if (t.set) board.setLevel(i, pr.level);
  });
  board.setPieces(s.players.filter((p) => !p.bankrupt).map((p) => ({ id: p.id, kind: p.badge, colour: p.color, pos: p.pos, jail: p.inJail })));
  if (s.lastRoll) board.setDice(...s.lastRoll.dice);
}

const rollKey = (s) => (s?.lastRoll ? s.lastRoll.n ?? JSON.stringify([s.lastRoll, s.turn?.round, s.turn?.doubles]) : 0);

function show(next) {
  const before = shown; shown = next; paint(next);
  if (before) for (const p of next.players) {
    const old = before.players.find((o) => o.id === p.id); const d = old ? p.cash - old.cash : 0;
    if (d) moneyFloat(p.id, d);
  }
}

function feed(state) {
  const text = JSON.stringify(state); if (text === fed) return; fed = text;
  const next = JSON.parse(text);
  if (!shown) { shown = next; paint(next); return; }
  if (!busy && !queue.length && rollKey(next) === rollKey(shown)) { show(next); return; }
  queue.push(next); if (!busy) pump();
}

const wait = (ms, mine) => new Promise((r) => { const stop = Date.now() + ms; const t = setInterval(() => { if (Date.now() >= stop || document.hidden || mine !== epoch) { clearInterval(t); r(); } }, 60); });

async function pump() {
  const mine = epoch;
  while (queue.length && mine === epoch) {
    const next = queue.shift();
    if (rollKey(next) !== rollKey(shown)) {
      const behind = queue.filter((q, i) => rollKey(q) !== rollKey(queue[i - 1] || next)).length > 1; // several rolls behind: catch up
      if (!behind && !document.hidden) { busy = next.lastRoll; await Promise.resolve(); view.refresh(); await play(next, mine); if (mine !== epoch) return; }
    }
    busy = null; card = null; total = null; show(next); view.refresh();
  }
}

async function play(next, mine) {
  const { dice, by, path } = next.lastRoll, sum = dice[0] + dice[1];
  await board.roll(...dice); if (mine !== epoch) return;
  total = { text: `${sum}`, dice: true }; await wait(650, mine); total = null;
  const end = next.players.find((p) => p.id === by);
  for (const s of path || (end && !end.bankrupt ? [{ to: end.pos, how: end.inJail ? 'jail' : 'walk' }] : [])) {
    if (mine !== epoch) return;
    if (s.how === 'card') { card = s; view.refresh(); await wait(2300, mine); card = null; view.refresh(); } else { await board.go(by, s.to, s.how); await wait(180, mine); }
  }
}

// ---------- name tags, dice total and money over the board ----------

const tagEls = new Map();
function tagFrame() {
  if (!shown) return;
  const cur = shown.phase === 'playing' ? E.currentPlayer(shown)?.id : null, [w, h] = board.size();
  const taken = []; // tags on the same space stack up instead of covering each other
  const stack = (at, wide) => { if (!at) return at; for (let k = 0; k < 4; k++) { const hit = taken.find(([x, y, r]) => Math.abs(x - at[0]) < r + wide && Math.abs(y - at[1]) < 27); if (!hit) break; at = [at[0], hit[1] - 28]; } taken.push([at[0], at[1], wide]); return at; };
  const put = (el, at) => { if (!at || at[0] < 0 || at[1] < 0 || at[0] > w || at[1] > h) { el.style.visibility = 'hidden'; return; } el.style.visibility = 'visible'; el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(-50%,-100%)`; };
  for (const p of shown.players) {
    let el = tagEls.get(p.id); if (!el) { el = document.createElement('div'); el.className = 'tag'; tags.append(el); tagEls.set(p.id, el); }
    const count = total && total.id === p.id ? total.text : ''; const text = p.id === app.me ? 'You' : p.name;
    if (el.dataset.k !== text + count) { el.dataset.k = text + count; el.textContent = text; if (count) { const b = document.createElement('b'); b.textContent = count; el.append(b); } }
    el.style.background = p.color; el.classList.toggle('turn', p.id === cur); put(el, p.bankrupt ? null : stack(board.where(p.id), el.offsetWidth / 2 + 2));
  }
  for (const [id, el] of tagEls) if (!shown.players.some((p) => p.id === id)) { el.remove(); tagEls.delete(id); }
  let d = $('dice-total'); if (total?.dice) { if (!d) { d = document.createElement('div'); d.id = 'dice-total'; tags.append(d); } d.textContent = total.text; put(d, board.dicePoint()); } else d?.remove();
}

function moneyFloat(id, amount) {
  const at = board.where(id); if (!at || document.hidden) return;
  const el = document.createElement('div'); el.className = `float ${amount > 0 ? 'up' : 'down'}`; el.textContent = `${amount > 0 ? '+' : '−'}₵${Math.abs(amount).toLocaleString('en-GB')}`;
  el.style.left = `${at[0]}px`; el.style.top = `${at[1] - 30}px`; tags.append(el); setTimeout(() => el.remove(), 2200);
}

// ---------- panels ----------

const I = {
  left: 'M4 11a8 8 0 1 1 2.5 6.5M3 5v6h6', right: 'M20 11a8 8 0 1 0-2.5 6.5M21 5v6h-6',
};

function turnBox(s, isHost) {
  if (busy) {
    const p = E.player(shown, busy.by); const mine = p?.id === app.me;
    return `<section class="panel hi"><span style="font-size:18px;font-weight:600">${mine ? 'You are' : `${esc(p?.name)} is`} on the move…</span></section>`;
  }
  const drawn = s.lastCard ? `<div class="last-card ${s.lastCard.deck}">${icon(SPECIAL[s.lastCard.deck].d, { size: 22 })}<span>${esc(s.lastCard.text)}</span></div>` : '';
  return drawn + UI.turnPanel(s, app.me, isHost);
}

function spaceTab(s) {
  const i = app.ui.selected ?? s.turn?.pending?.tile ?? E.player(s, app.me)?.pos ?? 0;
  board.select(app.ui.selected ?? s.turn?.pending?.tile ?? null);
  return `<label class="sr" for="space">Pick a space</label><select id="space" data-space>${TILES.map((t, k) => `<option value="${k}" ${k === i ? 'selected' : ''}>${k}. ${esc(t.name)}</option>`).join('')}</select>
    ${UI.selectedPanel(s, app.me, i)}
    ${s.props[i]?.owner === app.me ? `<div class="row">${UI.ownButtons(s, app.me, i)}</div>` : ''}`;
}

// phones have no room for Trade buttons beside the names, so they live in the Properties tab
function tradeRow(s) {
  if (!small.matches || E.player(s, app.me)?.bankrupt) return '';
  return `<div class="row">${s.players.filter((p) => p.id !== app.me && !p.bankrupt).map((p) => `<button class="btn small" data-act="openTrade" data-id="${esc(p.id)}">Trade with ${esc(p.name)}</button>`).join('')}</div>`;
}

function lower(s, isHost) {
  const name = { space: 'Space', mine: 'Properties', log: 'Activity' };
  const body = { space: () => spaceTab(s), mine: () => tradeRow(s) + (UI.myProps(s, app.me) || '<p class="soft" style="margin:0">You don\'t own anything yet.</p>'), log: () => UI.logPanel(s) }[tab];
  if (!body || tab !== 'space') board.select(s.turn?.pending?.tile ?? null);
  const bidding = small.matches && s.auction && !busy; // on a phone the auction needs the room
  return `${bidding ? '' : `<div class="bl">${turnBox(s, isHost)}</div>`}
    <div class="br" data-scroll="br">${UI.tradePanels(s, app.me)}${busy ? '' : UI.auctionPanel(s, app.me, app.ui.clockOffset)}
      <section class="panel tabs"><div class="tabrow">${Object.entries(name).map(([k, n]) => `<button data-tab="${k}" aria-expanded="${tab === k}">${n}</button>`).join('')}</div>
      ${body ? `<div class="tabbody" data-scroll="${tab}">${body()}</div>` : ''}</section></div>`;
}

const scrolls = {};
view.other = (q) => ({ href: `../orbit-estates/${q.size ? `?${q}` : ''}`, text: 'Play the flat version' });
view.game = (a) => {
  app = a; const isHost = a.role === 'host';
  if (board === null) { setTimeout(() => { build(); view.refresh(); }, 30); return '<main class="center-page"><div class="okbox">Building the station…</div></main>'; }
  if (!board) return `<p class="no3d">3D is switched off in this browser, so you're playing on the flat board.</p>${flat(a)}`;
  feed(a.state);
  document.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[el.dataset.scroll] = el.scrollTop; });
  const s = shown, cur = s.phase === 'playing' ? E.currentPlayer(s) : null;
  board.follow(follow ? busy?.by || cur?.id || a.me : null);
  const jackpot = s.rules.jackpot ? `<span>Jackpot <strong>₵${s.jackpot.toLocaleString('en-GB')}</strong></span>` : '';
  return `<div class="hud">
    <div class="tl"><div class="room"><span>Room <strong>${esc(a.code)}</strong></span>${jackpot}</div>${UI.playersPanel(s, a.me)}</div>
    <div class="tr" role="group" aria-label="View and menu">
      <button class="btn sq" data-v="left" aria-label="Turn the board left">${icon(I.left, { size: 22, width: 2 })}</button>
      <button class="btn sq" data-v="right" aria-label="Turn the board right">${icon(I.right, { size: 22, width: 2 })}</button>
      <button class="btn" data-v="cam">${follow || zoomed ? 'Whole board' : 'Follow pieces'}</button>
      <button class="btn" data-act="arcade">All games</button><button class="btn" data-act="leave">Leave</button>
    </div>
    <div class="lower" data-scroll="lower">${lower(s, isHost)}</div>
  </div>
  ${card ? `<div class="bigcard ${card.deck}" role="status">${icon(SPECIAL[card.deck].d, { size: 44 })}<strong>${card.deck === 'signal' ? 'Signal' : 'Cargo Drop'}</strong><span>${esc(card.text)}</span></div>` : ''}
  ${s.phase === 'over' && !busy ? UI.gameOver(s, a.me, isHost) : ''}`;
};

view.after = (a) => {
  app = a; window.orbit = { app, board, view }; const inGame = a.mode !== 'home' && a.state && a.state.phase !== 'lobby';
  document.body.classList.toggle('in3d', !!inGame && !!board);
  if (!inGame) {
    if (shown) { epoch++; shown = null; fed = ''; queue = []; busy = card = total = null; }
    if (a.state?.phase === 'lobby' && board === null) setTimeout(build, 200); // get the station ready while people pick badges
  }
  if (!board) { stage.hidden = true; return; }
  stage.hidden = !inGame; if (inGame) board.start(); else { board.stop(); return; }
  document.querySelectorAll('[data-scroll]').forEach((el) => { el.scrollTop = scrolls[el.dataset.scroll] || 0; });
  if (small.matches) {
    const top = document.querySelector('.tr')?.getBoundingClientRect().bottom || 0, low = document.querySelector('.lower')?.getBoundingClientRect().top || innerHeight;
    board.insets({ t: top, b: Math.max(0, innerHeight - low), l: 0, r: 0 });
  } else { const side = innerWidth < 1340 ? innerWidth * 0.045 : 0; board.insets({ t: 12, b: 0, l: side, r: side }); }
};

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-tab]'); if (t) { tab = tab === t.dataset.tab ? null : t.dataset.tab; view.refresh(); return; }
  const v = ev.target.closest('[data-v]')?.dataset.v; if (!v || !board) return;
  if (v === 'left') board.turn(-1); else if (v === 'right') board.turn(1); else if (follow || zoomed) { follow = zoomed = false; board.follow('none'); board.follow(null); view.refresh(); } else { follow = true; view.refresh(); }
});
document.addEventListener('change', (ev) => { if (ev.target.matches('[data-space]')) { app.ui.selected = Number(ev.target.value); view.refresh(); } });
document.addEventListener('visibilitychange', () => board && board.finish(document.hidden)); // background tabs don't animate: jump to the result
addEventListener('resize', () => app && board && shown && view.refresh());

await Promise.race([document.fonts.load('700 40px "Space Grotesk"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
await import('../../orbit-estates/js/main.js');
