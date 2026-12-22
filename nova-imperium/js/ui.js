// Nova Imperium screens. Pure functions: view state in, HTML out.
// Live numbers (resources, countdowns, progress bars, moving fleets) carry data-* attributes
// that main.js updates every quarter second without a full redraw.

import * as E from './engine.js';
import {
  PLANET_TYPES, BUILDINGS, BUILDING_KEYS, TECHS, TECH_KEYS, UNITS, SHIP_KEYS, DEF_KEYS, MISSIONS, PLAYER_COLORS, BADGE_KEYS, MAP_W, MAP_H,
} from './data.js';
import * as A from '../../shared/art.js';
import { sprite } from './sprites.js';

const BIMG = (k) => new URL(`../img/b-${k}.webp`, import.meta.url).href;
const AI_LABEL = { easy: 'Easy AI', normal: 'Normal AI', hard: 'Hard AI' };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.floor(n).toLocaleString('en-GB');
export function fmt(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
const img = (k) => A.planetImg(k);

const IC = {
  minerals: 'M7 4h10l4 5.5L12 21 3 9.5zM3 9.5h18M9.5 4L8 9.5 12 21l4-11.5L14.5 4',
  credits: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM14.5 9.2c-.6-.8-1.5-1.2-2.5-1.2-1.7 0-2.8.9-2.8 2s1 1.6 2.8 2 2.8.9 2.8 2-1.1 2-2.8 2c-1 0-1.9-.4-2.5-1.2M12 6.5v1.5M12 16v1.5',
  energy: 'M13 2L4.5 13.5H11L10 22l8.5-11.5H12z',
  research: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 14h10',
  galaxy: 'M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM12 3c5 0 8 3 8 6s-3 4-8 3-8-4-8-6 3-3 8-3zM12 21c-5 0-8-3-8-6s3-4 8-3 8 4 8 6-3 3-8 3z',
  planet: A.BADGES.planet.d,
  ship: 'M3 12l7-7v4h8l3 3-3 3h-8v4z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  report: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3 2',
  up: 'M12 19V5M6 11l6-6 6 6',
  alert: 'M12 3l9.5 17h-19zM12 9.5v5M12 17.2v.3',
  mine: 'M14.5 5.5a4 4 0 0 0-5.3 5.3L3.5 16.5l3 3 5.7-5.7a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.3-.7-.7-2.3z',
  hub: 'M3 7.5l9-4 9 4-9 4-9-4zM3 7.5v9l9 4 9-4v-9M12 11.5v9',
  fusion: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  lab: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 14h10',
  shipyard: 'M3 12l7-7v4h8l3 3-3 3h-8v4z',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z',
};
const ic = (k, size = 18, color = 'currentColor', w = 1.8) => A.icon(IC[k] || A.BADGES[k]?.d || IC.planet, { size, color, width: w });
const TECH_IC = { weapons: 'energy', shields: 'shield', armour: 'shield', drives: 'ship', mining: 'mine', astro: 'galaxy', logistics: 'hub', nanite: 'up', automation: 'shipyard', energy: 'fusion', cargo: 'hub', fortification: 'shield', espionage: 'galaxy' };
const UNIT_IC = { scout: 'galaxy', fighter: 'ship', hauler: 'hub', frigate: 'ship', carrier: 'shield', colony: 'planet', battleship: 'ship', missile: 'energy', laser: 'energy', railgun: 'energy' };
const costHtml = (c, pl) => `<span class="cost"><span class="${pl && pl.res.min < c.min ? 'no' : ''}">${num(c.min)} min</span>${c.cr ? ` · <span class="${pl && pl.res.cr < c.cr ? 'no' : ''}">${num(c.cr)} cr</span>` : ''}</span>`;
const unitIcon = (k, size = 26) => `<span class="ic spr-ic">${sprite(k, UNITS[k].kind === 'ship' ? '#6fd3ff' : '#f29a4a', size)}</span>`;
const unitsLine = (o) => Object.entries(o || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${UNITS[k].name}${n > 1 ? 's' : ''}`).join(', ') || 'none';
const playerById = (v, id) => v.players.find((p) => p.id === id);

// ---------------- home and lobby ----------------

export function home({ name, code, saved, soloSaved, solo, busy, error, local }) {
  const opt = (k, list, cur) => `<select data-solo="${k}" id="solo-${k}">${list.map(([n, l]) => `<option value="${n}" ${String(cur) === String(n) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<main class="center-page">
    <a class="allgames" href="../">← All games</a>
    <div class="hero" style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
      <img src="${img('lounge')}" alt="" style="width:130px;height:130px">
      <div><h1>NOVA <span>IMPERIUM</span></h1>
      <p>Build an empire across the stars in real time. Grow your economy, research technology, send fleets across the galaxy and take your friends' planets. Play solo against AI empires, or with up to 3 friends.</p></div>
    </div>
    ${error ? `<div class="panel" style="border-color:#6b3a3a;color:#ffd2c6" role="alert">${esc(error)}</div>` : ''}
    <section class="panel"><label class="label" for="name">Your name</label>
      <input id="name" type="text" maxlength="16" value="${esc(name)}" placeholder="e.g. Nova" autocomplete="nickname"></section>
    <section class="panel hi"><h2 style="margin:0;font-size:20px">Play solo</h2>
      <p class="soft" style="margin:0;font-size:14px;line-height:1.5">Conquer the galaxy against computer-run empires. No internet connection needed once the page has loaded. The galaxy pauses while this tab is hidden.</p>
      <div class="solo-grid">
        <label class="soft">Rival empires${opt('ais', [[1, '1 rival'], [2, '2 rivals'], [3, '3 rivals']], solo.ais)}</label>
        <label class="soft">Difficulty${opt('level', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], solo.level)}</label>
        <label class="soft">Game speed${opt('speed', [[1, 'Slow (1×)'], [2, 'Normal (2×)'], [4, 'Fast (4×)'], [8, 'Blitz (8×)']], solo.speed)}</label>
        <label class="soft">Time limit${opt('minutes', [[30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [0, 'No limit']], solo.minutes)}</label>
      </div>
      <div class="row"><button class="btn primary" data-act="solo" ${busy ? 'disabled' : ''}>Start solo game</button>
      ${soloSaved ? '<button class="btn" data-act="soloResume">Resume solo game</button>' : ''}</div></section>
    <section class="panel"><h2 style="margin:0;font-size:20px">Join a game</h2>
      <div class="row"><label class="sr" for="code">Room code</label>
      <input id="code" type="text" maxlength="6" value="${esc(code)}" placeholder="Room code" style="flex:2 1 180px;text-transform:uppercase;letter-spacing:3px">
      <button class="btn primary" data-act="join" ${busy ? 'disabled' : ''} style="flex:1 1 100px">${busy === 'join' ? 'Connecting…' : 'Join'}</button></div></section>
    <section class="panel"><h2 style="margin:0;font-size:20px">Host a game</h2>
      <p class="soft" style="margin:0;font-size:14px;line-height:1.5">Your browser runs the galaxy's clock, so keep this tab open while you play. You can pause for breaks.</p>
      <div class="row"><button class="btn primary" data-act="host" ${busy ? 'disabled' : ''}>${busy === 'host' ? 'Opening room…' : 'Host a new game'}</button>
      ${saved ? `<button class="btn" data-act="resume" ${busy ? 'disabled' : ''}>Resume game ${esc(saved)}</button>` : ''}
      <button class="btn" data-act="tutorial">How to play</button></div></section>
    ${local ? '<p class="muted" style="font-size:13px">Local test mode: tabs in this browser connect without the internet.</p>' : ''}
  </main>`;
}

export function lobby(v, me, isHost, code, inviteUrl) {
  const seats = [0, 1, 2, 3].map((i) => {
    const p = v.players[i];
    if (!p) return `<div class="seatcard"><span class="badge" style="width:64px;height:64px;border:2px dashed var(--line2)">${A.icon('M12 5v14M5 12h14', { size: 24, color: '#5d6b82' })}</span><span class="soft">Waiting…</span><span class="muted" style="font-size:12px">Code ${esc(code)}</span></div>`;
    return `<div class="seatcard${p.id === me ? ' me' : ''}">${A.badge(p, 64, p.color)}<strong class="display" style="font-size:18px">${esc(p.name)}${p.id === me ? ' (you)' : ''}</strong>
      <span class="muted" style="font-size:12px">${p.ai ? `<span class="chip ai">${AI_LABEL[p.ai]}</span>` : `${esc(A.BADGES[p.badge]?.name || '')}${p.id === v.hostId ? ' · host' : ''}${p.online ? '' : ' · offline'}`}</span>
      ${isHost && p.id !== me ? `<button class="btn small" data-act="kick" data-id="${esc(p.id)}">Remove</button>` : ''}</div>`;
  }).join('');
  const mp = v.players.find((p) => p.id === me);
  const taken = (k, val) => v.players.find((p) => p.id !== me && p[k] === val);
  const picker = mp ? `<section class="panel"><h2 style="margin:0;font-size:20px">Your badge and colour</h2>
    <div class="picker">${BADGE_KEYS.map((k) => { const t = taken('badge', k); const sel = mp.badge === k;
      return `<button class="pickb" data-act="pickBadge" data-badge="${k}" aria-pressed="${sel}" ${t ? 'disabled' : ''}><span class="badge" style="width:44px;height:44px;background:${sel ? mp.color : t ? '#3a4a66' : '#9aa8bf'}">${A.icon(A.BADGES[k].d, { size: 26, color: '#05080f', width: 2 })}</span>${esc(A.BADGES[k].name)}${t ? ` · ${esc(t.name)}` : ''}</button>`; }).join('')}</div>
    <div class="row">${PLAYER_COLORS.map((c) => { const t = taken('color', c); return `<button class="swatch" style="background:${c}" data-act="pickColor" data-color="${c}" aria-pressed="${mp.color === c}" aria-label="${t ? 'Taken' : 'Pick colour'}" ${t ? 'disabled' : ''}></button>`; }).join('')}</div></section>` : '';
  const dis = isHost ? '' : 'disabled';
  return `<main class="center-page">
    <div class="hero" style="display:flex;align-items:center;gap:16px"><img src="${img('lounge')}" alt="" style="width:90px;height:90px"><div><span class="label" style="color:var(--accent)">Lobby</span><h1 style="font-size:36px;letter-spacing:1px">Assemble the empires</h1></div></div>
    <section class="panel"><span class="label">Room code</span>
      <div class="row"><span class="display" style="font-size:38px;font-weight:700;letter-spacing:6px">${esc(code)}</span>
      <button class="btn" data-act="copyLink" data-url="${esc(inviteUrl)}">Copy invite link</button></div></section>
    <section class="seats">${seats}</section>
    ${isHost && v.players.length < 4 ? `<section class="panel"><span class="label">Fill empty seats with AI empires</span><div class="row">${['easy', 'normal', 'hard'].map((l) => `<button class="btn small" data-act="addAI" data-level="${l}">+ ${AI_LABEL[l]}</button>`).join('')}</div><span class="muted" style="font-size:13px">AI empires build, research, colonise and attack on their own. Remove them before starting if more friends turn up.</span></section>` : ''}
    ${picker}
    <section class="panel"><span class="label">Game settings ${isHost ? '' : '· set by the host'}</span>
      <label class="row" style="justify-content:space-between">Game speed
        <select data-rule="speed" ${dis}>${[[1, 'Slow (1×)'], [2, 'Normal (2×)'], [4, 'Fast (4×)'], [8, 'Blitz (8×)']].map(([n, l]) => `<option value="${n}" ${v.rules.speed === n ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="row" style="justify-content:space-between">Time limit
        <select data-rule="minutes" ${dis}>${[[30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1½ hours'], [120, '2 hours'], [0, 'No limit']].map(([n, l]) => `<option value="${n}" ${v.rules.minutes === n ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <span class="muted" style="font-size:13px">When time runs out, the highest score wins. Taking every homeworld wins early.</span></section>
    <div class="row">
      ${isHost ? `<button class="btn primary" data-act="start" ${v.players.length < 2 ? 'disabled' : ''} style="flex:1">${v.players.length < 2 ? 'Waiting for players…' : `Start with ${v.players.length} empires`}</button>` : '<div class="panel" style="flex:1">Waiting for the host to start…</div>'}
      <button class="btn" data-act="tutorial">How to play</button>
      <button class="btn" data-act="arcade">All games</button>
      <button class="btn danger" data-act="leave">Leave</button></div>
  </main>`;
}

// ---------------- game shell ----------------

const TABS = [['galaxy', 'Galaxy', 'galaxy'], ['planet', 'Planets', 'planet'], ['shipyard', 'Shipyard', 'ship'], ['research', 'Research', 'research'], ['fleets', 'Fleets', 'ship'], ['reports', 'Reports', 'report']];

export function game(v, me, isHost, code, ui) {
  const pl = playerById(v, me);
  const r = pl && !pl.out ? E.rates(v, me) : { min: 0, cr: 0 };
  const S = v.rules.speed;
  const hostile = v.fleets.filter((f) => f.hostile);
  const unread = v.reports.filter((x) => x.t > (ui.seenReports || 0) && x.kind !== 'notice').length;
  const tabs = TABS.map(([k, n, i]) => `<button class="tab" data-act="tab" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(i, 17)}${n}${k === 'reports' && unread ? '<span class="dot" aria-label="new"></span>' : ''}${k === 'fleets' && hostile.length ? '<span class="dot" aria-label="incoming"></span>' : ''}</button>`).join('');
  const resv = pl?.res ? `
    <div class="res">${ic('minerals', 18, '#7cc7e8')}<div><div class="k">Minerals</div><div class="v" data-res="min">${num(pl.res.min)}</div></div><span class="r">+${num(r.min * S)}/m</span></div>
    <div class="res">${ic('credits', 18, '#f2cc4a')}<div><div class="k">Credits</div><div class="v" data-res="cr">${num(pl.res.cr)}</div></div><span class="r">+${num(r.cr * S)}/m</span></div>` : '';
  const clock = v.endsAt ? `<span data-cd="${v.endsAt}" data-cd-prefix="">${fmt(v.endsAt - ui.now)}</span> left` : `<span data-up="${v.startedAt}">${fmt(ui.now - v.startedAt)}</span> played`;
  const alert = hostile.length ? `<div class="alert" role="alert">${ic('alert', 18, '#ffb4a8')}<strong>Incoming!</strong> ${hostile.map((f) => `${esc(playerById(v, f.owner)?.name)}'s ${f.mission === 'spy' ? 'scouts' : 'fleet'} → ${esc(E.planet(v, f.to)?.name)} in <span data-cd="${f.arriveAt}">${fmt(f.arriveAt - ui.now)}</span>`).join(' · ')}</div>` : '';
  let body = '';
  if (!pl || pl.out) body = `<div class="panel" style="margin-bottom:14px"><strong>Your empire has fallen.</strong><span class="soft">You can keep watching the galaxy.</span></div>` + galaxy(v, me, ui);
  else if (ui.tab === 'planet') body = planetTab(v, me, ui);
  else if (ui.tab === 'shipyard') body = shipyardTab(v, me, ui);
  else if (ui.tab === 'research') body = researchTab(v, me, ui);
  else if (ui.tab === 'fleets') body = fleetsTab(v, me, ui);
  else if (ui.tab === 'reports') body = reportsTab(v, me);
  else body = galaxy(v, me, ui);
  return `<header class="top">
      <div class="row" style="gap:16px"><span class="brand">NOVA <span>IMPERIUM</span></span><nav class="tabs" aria-label="Game">${tabs}</nav></div>
      <div class="resbar">${resv}</div>
    </header>
    <div class="sub">
      <div class="row" style="gap:14px">${pl ? A.badge(pl, 28) : ''}<strong>${esc(pl?.name || '')}</strong>
      <span class="muted">${code ? `Room ${esc(code)}` : 'Solo game'} · ${S}× speed</span>
      <span class="row" style="gap:6px">${ic('clock', 16, '#f2cc4a')} ${clock}</span>
      ${v.paused ? '<strong style="color:var(--gold)">PAUSED</strong>' : ''}</div>
      <div class="row">
        ${isHost ? `<button class="btn small" data-act="${v.paused ? 'resumeGame' : 'pauseGame'}">${v.paused ? 'Resume' : 'Pause'}</button>` : ''}
        <button class="btn small" data-act="tutorial">How to play</button>
        <button class="btn small" data-act="arcade">All games</button>
        <button class="btn small" data-act="leave">Leave</button></div>
    </div>
    ${alert}
    <div class="wrap">${body}</div>
    ${v.phase === 'over' ? gameOver(v, me, isHost, !code) : ''}`;
}

// ---------------- galaxy ----------------

function fleetPos(v, f) {
  const a = E.planet(v, f.from); const b = E.planet(v, f.to);
  return f.returning
    ? { x1: b.x, y1: b.y, x2: a.x, y2: a.y, t1: f.arriveAt, t2: f.returnAt }
    : { x1: a.x, y1: a.y, x2: b.x, y2: b.y, t1: f.departAt, t2: f.arriveAt };
}

function galaxy(v, me, ui) {
  const sel = ui.sel != null ? E.planet(v, ui.sel) : null;
  const lines = v.fleets.map((f) => {
    const p = fleetPos(v, f); const c = f.hostile ? '#e5534b' : playerById(v, f.owner)?.color;
    return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${c}" stroke-width="2" stroke-dasharray="6 6" opacity=".7"/>`;
  }).join('');
  const planets = v.planets.map((pt) => {
    const o = pt.owner && playerById(v, pt.owner);
    const ring = o ? `box-shadow:0 0 0 3px ${o.color}` : 'box-shadow:0 0 0 1px rgba(200,210,230,.35)';
    return `<button class="pl${sel && sel.id === pt.id ? ' sel' : ''}" style="left:${pt.x / MAP_W * 100}%;top:${pt.y / MAP_H * 100}%" data-act="sel" data-id="${pt.id}" aria-label="${esc(pt.name)}${o ? `, ${esc(o.name)}` : ', unclaimed'}">
      <span class="orb" style="${ring}"><img src="${img(pt.img)}" alt="">${pt.capital ? `<span class="cap">${ic('crown', 14, o ? o.color : '#f2cc4a', 2.2)}</span>` : ''}</span>
      <span class="nm" style="color:${o ? o.color : '#c4cfdf'}">${esc(pt.name)}</span></button>`;
  }).join('');
  const fleets = v.fleets.map((f) => {
    const p = fleetPos(v, f); const c = f.hostile ? '#e5534b' : playerById(v, f.owner)?.color;
    const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1) * 180 / Math.PI + 90;
    let key = 'fighter'; let tag = '?';
    if (!f.hostile && f.ships) {
      const ks = Object.keys(f.ships).filter((k) => f.ships[k] > 0);
      key = ks.sort((x, y) => (UNITS[y].min + UNITS[y].cr) - (UNITS[x].min + UNITS[x].cr))[0] || 'fighter';
      tag = String(ks.reduce((n, k) => n + f.ships[k], 0));
    } else if (f.mission === 'spy') key = 'scout';
    return `<span class="fleet${f.hostile ? ' hostile' : ''}" style="color:${c}" data-fleet data-x1="${p.x1}" data-y1="${p.y1}" data-x2="${p.x2}" data-y2="${p.y2}" data-t1="${p.t1}" data-t2="${p.t2}"><span class="fl-s" style="transform:rotate(${ang.toFixed(0)}deg)">${sprite(key, c, 30)}</span><span class="fl-n">${tag}</span></span>`;
  }).join('');
  const map = `<div class="map-scroll"><div class="map"><img class="neb" src="${A.NEBULA}" alt="">
    <svg class="lines" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
    ${planets}${fleets}
    <div class="legend">${v.players.map((p) => `<span style="color:${p.color}">● ${esc(p.name)}</span>`).join('')}<span style="color:#e5534b">● incoming</span></div></div></div>`;
  return `<div class="cols"><div class="main-col">${map}</div><aside class="side-col">${sel ? planetSide(v, me, sel) : '<div class="panel"><span class="soft">Click a planet to see it and send fleets.</span></div>'}${empires(v, me)}${logPanel(v)}</aside></div>`;
}

function planetSide(v, me, pt) {
  const o = pt.owner && playerById(v, pt.owner);
  const T = PLANET_TYPES[pt.type];
  const bonus = [['min', 'minerals'], ['cr', 'credits'], ['en', 'energy']].filter(([k]) => T[k] !== 1).map(([k, n]) => `<span class="chip ${T[k] > 1 ? 'on' : ''}">${T[k] > 1 ? '+' : ''}${Math.round((T[k] - 1) * 100)}% ${n}</span>`).join('');
  const mine = pt.owner === me;
  let body = '';
  if (mine) {
    const pl = playerById(v, me); const p = E.production(pt, pl);
    body = `<div class="line">Buildings <span class="muted" style="margin-left:auto">${BUILDING_KEYS.map((k) => `${BUILDINGS[k].name.split(' ')[0]} ${pt.b[k]}`).join(' · ')}</span></div>
      <div class="line">Fleet here <span class="muted" style="margin-left:auto;text-align:right">${esc(unitsLine(pt.ships))}</span></div>
      <div class="line">Defences <span class="muted" style="margin-left:auto;text-align:right">${esc(unitsLine(pt.defs))}</span></div>
      <div class="line">Energy <span class="muted" style="margin-left:auto">${num(p.enMake)} / ${num(p.enUse)} used${p.factor < 1 ? ` · mines at ${Math.round(p.factor * 100)}%` : ''}</span></div>
      <div class="row"><button class="btn primary small" data-act="openPlanet" data-id="${pt.id}">Manage planet</button><button class="btn small" data-act="sendFrom" data-id="${pt.id}">Send fleet from here</button></div>`;
  } else {
    const spies = v.planets.filter((x) => x.owner === me && x.ships?.scout);
    body = `<span class="soft" style="font-size:14px">${o ? `Owned by <strong style="color:${o.color}">${esc(o.name)}</strong>. Spy on it to see what's there.` : 'Unclaimed. Send a Colony Ship to settle it.'}</span>
      <div class="row"><button class="btn primary small" data-act="sendTo" data-id="${pt.id}">${o ? 'Send fleet here' : 'Send colony ship'}</button>
      ${spies.length ? `<button class="btn small" data-act="quickSpy" data-id="${pt.id}" data-n="${o ? 5 : 1}">Quick spy (${o ? 'up to 5 scouts' : '1 scout'})</button>` : ''}</div>
      ${o ? '<span class="muted" style="font-size:12px">Their defences and warships shoot down 1 scout for every 3 of them, so send extra.</span>' : ''}`;
  }
  return `<section class="panel hi"><div class="row" style="gap:12px;flex-wrap:nowrap"><img src="${img(pt.img)}" alt="" style="width:64px;height:64px">
    <div><h2 style="margin:0;font-size:22px">${esc(pt.name)}</h2><span class="muted" style="font-size:13px">${esc(T.label)}</span></div></div>
    ${bonus ? `<div class="chips">${bonus}</div>` : ''}${body}</section>`;
}

function empires(v, me) {
  const ranked = [...v.players].sort((a, b) => (b.score || 0) - (a.score || 0));
  return `<section class="panel" style="gap:2px"><span class="label" style="margin-bottom:6px">Empires</span>${ranked.map((p) => `<div class="line">${A.badge(p, 30)}<div style="flex:1;display:flex;flex-direction:column"><strong style="font-size:14px">${esc(p.name)}${p.id === me ? ' (you)' : ''}</strong><span class="muted" style="font-size:12px">${p.out ? 'fallen' : `${p.planets} planet${p.planets === 1 ? '' : 's'}`}${p.ai ? ` · ${AI_LABEL[p.ai]}` : p.online ? '' : ' · offline'}</span></div><span class="mono" style="font-size:14px">${num(p.score || 0)} pts</span></div>`).join('')}</section>`;
}

function logPanel(v) {
  return `<section class="panel"><span class="label">Galaxy news</span><div style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--soft);max-height:200px;overflow:auto">${v.log.slice(0, 20).map((l) => `<span>${esc(l.text)}</span>`).join('') || '<span class="muted">Quiet so far.</span>'}</div></section>`;
}

// ---------------- planets ----------------

function myPlanets(v, me) { return v.planets.filter((p) => p.owner === me); }
function planetPicker(v, me, cur, act) {
  return `<div class="row" role="tablist" aria-label="Your planets">${myPlanets(v, me).map((p) => `<button class="btn small" data-act="${act}" data-id="${p.id}" aria-pressed="${p.id === cur.id}" style="${p.id === cur.id ? 'border-color:var(--accent);color:var(--accent)' : ''}"><img src="${img(p.img)}" alt="" style="width:22px;height:22px">${esc(p.name)}${p.build ? ' ·' : ''}</button>`).join('')}</div>`;
}
const curPlanet = (v, me, ui) => { const mine = myPlanets(v, me); return mine.find((p) => p.id === ui.planet) || mine[0]; };

function planetTab(v, me, ui) {
  const pt = curPlanet(v, me, ui); if (!pt) return '<div class="panel">You have no planets.</div>';
  const pl = playerById(v, me); const S = v.rules.speed; const p = E.production(pt, pl); const T = PLANET_TYPES[pt.type];
  const cap = E.queueCap(pl); const used = (pt.build ? 1 : 0) + (pt.bq?.length || 0); const slot = used < cap;
  const cards = BUILDING_KEYS.map((k) => {
    const d = BUILDINGS[k]; const L = pt.b[k]; const next = E.nextLevel(pt, k); const c = E.buildingCost(k, next); const busy = pt.build?.key === k;
    const queued = (pt.bq || []).filter((q) => q.key === k).length;
    // fixed layout: a progress bar, one status line and one button on every card, so nothing jumps
    const bar = busy ? `<i data-bar data-s="${pt.build.startedAt}" data-e="${pt.build.endsAt}"></i>` : '';
    const status = busy ? `Upgrading to ${L + 1} · <span data-cd="${pt.build.endsAt}">${fmt(pt.build.endsAt - ui.now)}</span>${queued ? ` · ${queued} more queued` : ''}`
      : queued ? `${queued} upgrade${queued > 1 ? 's' : ''} queued` : '';
    const label = !slot ? 'Queue full' : pt.build ? `Queue level ${next + 1}` : `Upgrade to ${next + 1}`;
    const action = `<div class="bar${busy ? '' : ' idle'}">${bar}</div><span class="soft bstat">${status}</span>
      <button class="btn small" data-act="build" data-key="${k}" data-id="${pt.id}" ${!slot || pl.res.min < c.min || pl.res.cr < c.cr ? 'disabled' : ''}>${ic('up', 14)}${label}${slot ? ` · ${fmt(E.buildMs(c, S, pl))}` : ''}</button>`;
    return `<div class="card bcard${busy ? ' busy' : ''}"><div class="bimg"><img src="${BIMG(k)}" alt="" loading="lazy"><span class="lvl">Lv ${L}</span></div><strong>${d.name}</strong>
      <span class="soft" style="font-size:13px">${d.desc}</span>${costHtml(c, pl)}${action}</div>`;
  }).join('');
  const qItems = [pt.build && { ...pt.build, active: true }, ...(pt.bq || [])].filter(Boolean);
  const queuePanel = `<section class="panel hi bq"><div class="row" style="justify-content:space-between"><span class="label" style="color:var(--accent)">Construction queue · ${used}/${cap} slots</span>
      <button class="btn small" data-act="cancelBuild" data-id="${pt.id}" ${qItems.length ? '' : 'disabled'}>Cancel last (full refund)</button></div>
    ${Array.from({ length: cap }, (_, i) => qItems[i] || null).map((q, i) => !q ? `<div class="line"><span class="qempty"></span><span class="muted" style="flex:1">${i + 1}. Empty slot</span></div>` : `<div class="line"><img src="${BIMG(q.key)}" alt="" style="width:34px;height:34px;border-radius:8px"><span style="flex:1">${i + 1}. ${BUILDINGS[q.key].name}</span>${q.active ? `<span class="mono" style="font-size:13px"><span data-cd="${q.endsAt}">${fmt(q.endsAt - ui.now)}</span></span>` : '<span class="muted" style="font-size:12px">waiting</span>'}</div>`).join('')}
    ${cap === 1 ? '<span class="muted" style="font-size:12px">Research Construction Logistics to queue more than one upgrade.</span>' : ''}</section>`;
  return `${planetPicker(v, me, pt, 'pickPlanet')}
    <div class="planet-head" style="margin-top:12px"><img class="neb" src="${A.NEBULA}" alt="">
      <img src="${img(pt.img)}" alt="" style="width:170px;height:170px">
      <div style="flex:1 1 300px;display:flex;flex-direction:column;gap:8px">
        <span class="label" style="color:var(--accent)">${esc(T.label)}${pt.capital && pt.type !== 'capital' ? ' · homeworld' : ''}</span>
        <h1 style="margin:0;font-size:38px">${esc(pt.name)}</h1>
        <div class="row">
          <span class="stat">${ic('minerals', 16, '#7cc7e8')}<span class="mono">+${num(p.min * S)}/m</span></span>
          <span class="stat">${ic('credits', 16, '#f2cc4a')}<span class="mono">+${num(p.cr * S)}/m</span></span>
          <span class="stat">${ic('energy', 16, '#f29a4a')}<span class="mono">${num(p.enMake)} / ${num(p.enUse)}</span>${p.factor < 1 ? `<span style="color:var(--warn);font-size:12px">low power: ${Math.round(p.factor * 100)}%</span>` : ''}</span>
        </div>
        <span class="muted" style="font-size:13px">Upgrades build one at a time per planet; queued ones start automatically. Energy must keep up with your mines and hubs.</span>
      </div></div>
    ${queuePanel}
    <h2 style="margin:16px 0 10px;font-size:20px">Buildings</h2><div class="grid">${cards}</div>`;
}

// ---------------- shipyard ----------------

function shipyardTab(v, me, ui) {
  const pt = curPlanet(v, me, ui); if (!pt) return '<div class="panel">You have no planets.</div>';
  const pl = playerById(v, me); const S = v.rules.speed;
  const row = (k) => {
    const u = UNITS[k]; const why = E.unitReqProblem(v, pl, pt, k); const q = ui.qty?.[k] ?? 1;
    const stats = `${u.atk} atk · ${u.sh} shield · ${u.hull} hull${u.kind === 'ship' ? ` · speed ${u.speed}${u.cargo ? ` · cargo ${num(E.cargoOf(pl, { [k]: 1 }))}` : ''}` : ''}`;
    const have = (u.kind === 'ship' ? pt.ships : pt.defs)[k] || 0;
    return `<div class="card${why ? ' locked' : ''}"><div class="hd">${unitIcon(k, 40)}<div style="flex:1"><strong>${u.name}</strong><div class="muted" style="font-size:12px">${have} here</div></div></div>
      <span class="soft" style="font-size:13px">${u.desc}</span><span class="muted" style="font-size:12px">${stats}</span>
      ${costHtml({ min: u.min, cr: u.cr }, pl)}<span class="muted" style="font-size:12px">${fmt(E.unitMs(k, pt.b.shipyard, S, pl))} each</span>
      ${why ? `<span style="color:var(--warn);font-size:12px">${esc(why)}</span>` : `<div class="row"><label class="sr" for="q-${k}">How many ${u.name}s</label><input id="q-${k}" type="number" min="1" max="999" value="${q}" data-qty="${k}"><button class="btn small primary" data-act="buildUnits" data-unit="${k}" data-id="${pt.id}">Build</button></div>`}</div>`;
  };
  const queue = pt.queue.length ? pt.queue.map((q, i) => {
    const doneBy = i === 0 ? q.nextAt + (q.left - 1) * q.unitMs : 0;
    return `<div class="line">${sprite(q.unit, '#6fd3ff', 30)}<div style="flex:1;display:flex;flex-direction:column;gap:4px"><span>${q.left} of ${q.count} ${UNITS[q.unit].name}${q.count > 1 ? 's' : ''}</span>${i === 0 ? `<div class="bar"><i data-bar data-s="${q.nextAt - q.unitMs}" data-e="${q.nextAt}"></i></div>` : ''}</div><span class="muted mono" style="font-size:12px">${i === 0 ? `next <span data-cd="${q.nextAt}">${fmt(q.nextAt - ui.now)}</span> · all <span data-cd="${doneBy}">${fmt(doneBy - ui.now)}</span>` : 'waiting'}</span></div>`;
  }).join('') : '<span class="muted">Nothing being built.</span>';
  return `${planetPicker(v, me, pt, 'pickPlanet')}
    <div class="cols" style="margin-top:12px"><div class="main-col">
      <h2 style="margin:0;font-size:20px">Ships <span class="muted" style="font-size:13px;font-weight:400">Shipyard level ${pt.b.shipyard} on ${esc(pt.name)}</span></h2><div class="grid">${SHIP_KEYS.map(row).join('')}</div>
      <h2 style="margin:6px 0 0;font-size:20px">Defences <span class="muted" style="font-size:13px;font-weight:400">stay on the planet and fight anyone who attacks it</span></h2><div class="grid">${DEF_KEYS.map(row).join('')}</div>
    </div><aside class="side-col">
      <section class="panel hi"><span class="label" style="color:var(--accent)">Build queue · ${esc(pt.name)}</span>${queue}</section>
      <section class="panel"><span class="label">Stationed here</span><div class="line">Ships <span class="muted" style="margin-left:auto;text-align:right">${esc(unitsLine(pt.ships))}</span></div><div class="line">Defences <span class="muted" style="margin-left:auto;text-align:right">${esc(unitsLine(pt.defs))}</span></div>
      <button class="btn small" data-act="sendFrom" data-id="${pt.id}">Send a fleet from ${esc(pt.name)}</button></section>
    </aside></div>`;
}

// ---------------- research ----------------

function researchTab(v, me, ui) {
  const pl = playerById(v, me); const S = v.rules.speed; const lab = E.maxLab(v, me);
  const cards = TECH_KEYS.map((k) => {
    const d = TECHS[k]; const L = pl.techs[k] || 0; const c = E.techCost(k, L); const busy = pl.research?.tech === k;
    const maxed = d.max != null && L >= d.max;
    let action;
    if (maxed) action = '<span style="color:#7fd99a;font-size:12px">Fully researched</span>';
    else if (busy) action = `<div class="bar"><i data-bar data-s="${pl.research.startedAt}" data-e="${pl.research.endsAt}"></i></div><span class="soft" style="font-size:12px">Researching level ${L + 1} · <span data-cd="${pl.research.endsAt}">${fmt(pl.research.endsAt - ui.now)}</span></span>`;
    else if (lab < d.lab) action = `<span style="color:var(--warn);font-size:12px">Needs a Research Lab at level ${d.lab}</span>`;
    else action = `<button class="btn small" data-act="research" data-tech="${k}" ${pl.research || pl.res.min < c.min || pl.res.cr < c.cr ? 'disabled' : ''}>${ic('up', 14)}Research level ${L + 1} · ${fmt(E.techMs(c, lab, S))}</button>`;
    return `<div class="card${busy ? ' busy' : ''}${lab < d.lab ? ' locked' : ''}"><div class="hd"><span class="ic">${ic(TECH_IC[k], 20, '#c39bff')}</span><div style="flex:1"><strong>${d.name}</strong><div class="muted" style="font-size:12px">Level ${L}${d.max != null ? ` of ${d.max}` : ''}</div></div></div>
      <span class="soft" style="font-size:13px">${d.desc}</span>${maxed ? '' : costHtml(c, pl)}${action}</div>`;
  }).join('');
  return `<div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:12px"><h1 style="margin:0;font-size:26px">Research</h1>
    <span class="muted" style="font-size:13px">One project at a time across your empire · your best lab is level ${lab} · you can hold ${E.maxPlanets(pl)} planets</span></div>
    <div class="grid">${cards}</div>
    <p class="muted" style="font-size:13px;margin-top:14px">Some ships need research too: Frigates need Drives 2, Battleships need Weapons 3 and Drives 4, Laser Turrets need Weapons 2, Rail Guns need Weapons 4.</p>`;
}

// ---------------- fleets ----------------

function fleetsTab(v, me, ui) {
  const pl = playerById(v, me); const S = v.rules.speed; const d = ui.draft;
  const mine = myPlanets(v, me);
  const from = E.planet(v, d.from) && E.planet(v, d.from).owner === me ? E.planet(v, d.from) : mine[0];
  const to = d.to != null ? E.planet(v, d.to) : null;
  const avail = from?.ships || {};
  const shipRows = SHIP_KEYS.filter((k) => avail[k]).map((k) => `<div class="line">${sprite(k, pl.color, 30)}<span style="flex:1">${UNITS[k].name} <span class="muted">(${avail[k]} here)</span></span>
      <label class="sr" for="s-${k}">${UNITS[k].name}s to send</label><input id="s-${k}" type="number" min="0" max="${avail[k]}" value="${Math.min(avail[k], d.ships[k] || 0)}" data-ship="${k}">
      <button class="btn small" data-act="allShip" data-ship="${k}" data-n="${avail[k]}">All</button></div>`).join('') || `<span class="muted">No ships at ${esc(from?.name || '')}. Build some in the Shipyard.</span>`;
  const chosen = Object.fromEntries(SHIP_KEYS.map((k) => [k, Math.min(avail[k] || 0, d.ships[k] || 0)]).filter(([, n]) => n > 0));
  let travel = '';
  if (from && to && Object.keys(chosen).length && from.id !== to.id) {
    const ms = E.travelMs(E.distance(from, to), E.fleetSpeed(pl, chosen), S);
    const cargo = E.cargoOf(pl, chosen);
    travel = `<div class="line">${ic('clock', 16, '#f2cc4a')} Flight time <strong style="margin-left:auto" class="mono">${fmt(ms)}</strong></div>
      <div class="line">Loot capacity <span class="mono" style="margin-left:auto">${num(cargo)}</span></div>`;
  }
  const opts = (sel) => v.planets.map((p) => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${esc(p.name)}${p.owner ? ` — ${esc(playerById(v, p.owner)?.name)}` : ' — unclaimed'}</option>`).join('');
  const missions = Object.entries(MISSIONS).map(([k, m]) => `<option value="${k}" ${d.mission === k ? 'selected' : ''}>${m.name}</option>`).join('');
  const own = v.fleets.filter((f) => f.owner === me).map((f) => {
    const t = f.returning ? f.returnAt : f.arriveAt; const a = E.planet(v, f.from); const b = E.planet(v, f.to);
    const cargo = f.cargo && (f.cargo.min || f.cargo.cr) ? ` · carrying ${num(f.cargo.min)} min, ${num(f.cargo.cr)} cr` : '';
    return `<div class="line"><div style="flex:1;display:flex;flex-direction:column;gap:3px"><strong style="font-size:14px">${MISSIONS[f.mission].name}: ${esc(a.name)} → ${esc(b.name)}</strong><span class="muted" style="font-size:12px">${esc(unitsLine(f.ships))}${cargo}</span>
      <div class="bar"><i data-bar data-s="${f.returning ? f.arriveAt : f.departAt}" data-e="${t}"></i></div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><span class="mono" style="font-size:13px">${f.returning ? 'home in ' : 'arrives '}<span data-cd="${t}">${fmt(t - ui.now)}</span></span>${f.returning ? '' : `<button class="btn small" data-act="recall" data-id="${f.id}">Recall</button>`}</div></div>`;
  }).join('') || '<span class="muted">No fleets in flight.</span>';
  const hostile = v.fleets.filter((f) => f.hostile).map((f) => `<div class="line" style="color:#ffd2c6">${ic('alert', 16, '#e5534b')}<span style="flex:1">${esc(playerById(v, f.owner)?.name)}'s ${f.mission === 'spy' ? 'scouts' : 'fleet'} → ${esc(E.planet(v, f.to).name)}</span><span class="mono" data-cd="${f.arriveAt}">${fmt(f.arriveAt - ui.now)}</span></div>`).join('');
  const help = MISSIONS[d.mission]?.desc || '';
  const spyWarn = to && to.owner && to.owner !== me && d.mission === 'spy' ? '<span style="color:var(--warn);font-size:12px">Every 3 defences or armed ships at the target shoot down 1 scout. If all your scouts fall, you learn nothing, so send plenty. Espionage research makes some of their shots miss.</span>' : '';
  const need = to && d.mission === 'invade' ? `<span class="muted" style="font-size:12px">${to.capital ? 'Homeworlds need 5 Troop Carriers to survive the battle.' : 'Spy first to see how many Troop Carriers this planet needs.'}</span>` : '';
  return `<div class="cols"><div class="main-col">
    <section class="panel hi"><h2 style="margin:0;font-size:20px">Send a fleet</h2>
      <div class="row">
        <label style="display:flex;flex-direction:column;gap:4px;flex:1 1 180px" class="soft">From<select data-draft="from">${mine.map((p) => `<option value="${p.id}" ${from?.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label style="display:flex;flex-direction:column;gap:4px;flex:1 1 220px" class="soft">To<select data-draft="to"><option value="">Pick a planet…</option>${opts(to?.id)}</select></label>
        <label style="display:flex;flex-direction:column;gap:4px;flex:1 1 140px" class="soft">Mission<select data-draft="mission">${missions}</select></label>
      </div>
      <span class="muted" style="font-size:13px">${esc(help)}</span>${need}${spyWarn}
      <div>${shipRows}</div>
      ${travel}
      <div class="row"><button class="btn primary" data-act="sendFleet" style="flex:1">Launch fleet</button><button class="btn" data-act="clearDraft">Clear</button></div>
    </section></div>
    <aside class="side-col">
      ${hostile ? `<section class="panel" style="border-color:#6b3a3a"><span class="label" style="color:#ffb4a8">Incoming</span>${hostile}<span class="muted" style="font-size:12px">You can't see what's coming. Build defences or bring your fleet home.</span></section>` : ''}
      <section class="panel"><span class="label">Your fleets</span>${own}</section>
      <section class="panel"><span class="label">How battles work</span><span class="soft" style="font-size:13px;line-height:1.5">When a fleet arrives it fights every ship and defence on the planet, for up to 6 rounds. Shields soak up hits and recharge each round. Win and you bring home up to half of that planet's share of the owner's stockpile, as much as your ships can carry. 70% of destroyed defences get repaired.</span></section>
    </aside></div>`;
}

// ---------------- reports ----------------

function unitTable(before, after) {
  const keys = Object.keys({ ...before });
  if (!keys.length) return '<span class="muted">Nothing there.</span>';
  return `<table class="units"><tr><th>Unit</th><th>Before</th><th>After</th><th>Lost</th></tr>${keys.map((k) => `<tr><td>${UNITS[k].name}</td><td>${before[k]}</td><td>${after[k] || 0}</td><td style="color:${before[k] - (after[k] || 0) ? 'var(--warn)' : 'var(--muted)'}">${before[k] - (after[k] || 0)}</td></tr>`).join('')}</table>`;
}

function reportsTab(v, me) {
  const items = v.reports.map((r) => {
    if (r.kind === 'notice') return `<div class="report"><span class="muted mono" style="font-size:12px">${new Date(r.t).toLocaleTimeString('en-GB')}</span><span>${esc(r.text)}</span></div>`;
    if (r.kind === 'spyfail') {
      return `<div class="report loss"><div class="row" style="justify-content:space-between"><strong class="display" style="font-size:18px">Scouts lost over ${esc(r.name)}</strong><span class="muted mono" style="font-size:12px">${new Date(r.t).toLocaleTimeString('en-GB')}</span></div>
        <span class="soft">All ${r.lost} scout${r.lost > 1 ? 's were' : ' was'} shot down before reporting back. Their defences fire at 1 scout for every 3 armed units, so try again with more than ${r.lost}.</span>
        <div class="row"><button class="btn small" data-act="quickSpy" data-id="${r.planet}" data-n="${Math.min(99, r.lost * 2 + 2)}">Send ${Math.min(99, r.lost * 2 + 2)} scouts</button></div></div>`;
    }
    if (r.kind === 'spy') {
      const b = r.b; const res = r.res;
      return `<div class="report"><div class="row" style="justify-content:space-between"><strong class="display" style="font-size:18px">Spy report: ${esc(r.name)}</strong><span class="muted mono" style="font-size:12px">${new Date(r.t).toLocaleTimeString('en-GB')}</span></div>
        ${r.lost ? `<span style="color:var(--warn);font-size:13px">${r.lost} of ${r.sent} scouts were shot down getting this report.</span>` : ''}
        <span class="soft">${r.ownerName ? `Owner: ${esc(r.ownerName)} · their stockpile share here: ${num(res.min)} minerals, ${num(res.cr)} credits` : 'Unclaimed planet.'}</span>
        <span class="muted" style="font-size:13px">Buildings: ${BUILDING_KEYS.map((k) => `${BUILDINGS[k].name} ${b[k]}`).join(' · ')}</span>
        <span>Ships: <span class="soft">${esc(unitsLine(r.ships))}</span></span><span>Defences: <span class="soft">${esc(unitsLine(r.defs))}</span></span>
        ${r.ownerName ? `<span class="muted" style="font-size:13px">Their tech: Weapons ${r.techs.weapons} · Shields ${r.techs.shields} · Armour ${r.techs.armour} · Fortification ${r.techs.fortification || 0} · Invasion needs ${r.need} Troop Carrier${r.need > 1 ? 's' : ''}</span>` : ''}
        <div class="row"><button class="btn small" data-act="sendTo" data-id="${r.planet}">Send fleet here</button></div></div>`;
    }
    const iAtt = r.attackerId === me; const won = (r.winner === 'attacker') === iAtt && r.winner !== 'draw';
    const head = r.captured ? `${esc(r.attacker)} captured ${esc(r.name)}` : r.winner === 'draw' ? `Draw at ${esc(r.name)}` : `${esc(r.winner === 'attacker' ? r.attacker : r.defender)} won at ${esc(r.name)}`;
    return `<div class="report ${r.winner === 'draw' ? '' : won ? 'win' : 'loss'}"><div class="row" style="justify-content:space-between"><strong class="display" style="font-size:18px">${head}</strong><span class="muted mono" style="font-size:12px">${new Date(r.t).toLocaleTimeString('en-GB')}</span></div>
      <span class="soft">${esc(r.attacker)} attacked ${esc(r.defender)} · ${r.rounds} round${r.rounds > 1 ? 's' : ''}${r.loot && (r.loot.min || r.loot.cr) ? ` · loot ${num(r.loot.min)} minerals, ${num(r.loot.cr)} credits` : ''}${Object.keys(r.repaired || {}).length ? ` · repaired ${esc(unitsLine(r.repaired))}` : ''}</span>
      <div class="cols" style="gap:12px"><div style="flex:1 1 260px"><span class="label">Attacker · ${esc(r.attacker)}</span>${unitTable(r.before.att, r.after.att)}</div>
      <div style="flex:1 1 260px"><span class="label">Defender · ${esc(r.defender)}</span>${unitTable(r.before.def, r.after.def)}</div></div></div>`;
  }).join('');
  return `<h1 style="margin:0 0 12px;font-size:26px">Reports</h1><div style="display:flex;flex-direction:column;gap:10px;max-width:900px">${items || '<span class="muted">No reports yet. Battles, spy reports and finished builds show up here.</span>'}</div>`;
}

// ---------------- overlays ----------------

function gameOver(v, me, isHost, solo) {
  const w = playerById(v, v.winner);
  const ranked = [...v.players].sort((a, b) => (b.score || 0) - (a.score || 0));
  return `<div class="modal-bg"><div class="modal" style="text-align:center"><span class="label" style="color:var(--gold)">${v.endedBy === 'time' ? "Time's up" : 'Conquest'}</span>
    <div style="display:flex;justify-content:center">${w ? A.badge(w, 90, w.color) : ''}</div>
    <h2 style="margin:0;font-size:36px;color:${w?.color}">${esc(w?.name)} wins!</h2>
    <div>${ranked.map((p, i) => `<div class="line">${A.badge(p, 28)}<span style="flex:1;text-align:left">${i + 1}. ${esc(p.name)}</span><span class="muted">${p.out ? 'fallen' : `${p.planets} planets`}</span><span class="mono">${num(p.score || 0)} pts</span></div>`).join('')}</div>
    ${solo ? '<div class="row" style="justify-content:center"><button class="btn primary" data-act="newGame">Play again</button><button class="btn" data-act="leave">Main menu</button></div>' : isHost ? '<button class="btn primary" data-act="newGame">Back to the lobby</button>' : '<span class="soft">The host can start a new game.</span>'}</div></div>`;
}

export function tutorial() {
  return `<div class="modal-bg" data-act="closeTutBg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="tut-h">
    <div class="row" style="justify-content:space-between"><h2 id="tut-h" style="margin:0;font-size:24px">How to play</h2><button class="btn small" data-act="closeTut">Close</button></div>
    <ol class="tut" style="margin:0;padding-left:20px">
      <li><strong>Grow your economy.</strong> On the Planets tab, upgrade Mineral Mines and Trade Hubs for income, and Fusion Plants so they have enough energy. Everything takes real time to build.</li>
      <li><strong>Research.</strong> Build a Research Lab, then research Weapons, Shields and Armour to win fights, Drives for faster fleets and Astrophysics to hold more planets. Construction Logistics lets you queue building upgrades.</li>
      <li><strong>Build ships and defences</strong> in the Shipyard. Defences guard the planet they're built on.</li>
      <li><strong>Send fleets</strong> from the Fleets tab: Spy to scout (defences shoot down 1 scout per 3 guns, so send several), Attack to raid for resources, Colonize empty planets, Invade to take enemy planets with Troop Carriers. Fleets take time to fly there and back.</li>
      <li><strong>Battles happen automatically</strong> when a fleet arrives: your ships against every ship and defence there, for up to 6 rounds. Check Reports for the result.</li>
      <li><strong>Win</strong> by taking every homeworld, or by having the highest score when time runs out. Score comes from everything you've built and researched.</li>
    </ol>
    <span class="muted" style="font-size:13px">Playing solo? The rival empires are run by the computer. They grow, scout and attack just like a person would. Tip: watch for the red "Incoming!" bar. It means someone's fleet is heading for one of your planets.</span>
    <button class="btn primary" data-act="closeTut">Got it, let's play</button>
  </div></div>`;
}
