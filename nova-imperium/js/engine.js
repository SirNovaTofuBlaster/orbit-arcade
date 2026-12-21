// Nova Imperium rules engine. Real time, OGame style: everything runs on timers.
// The host owns the state; every action and every clock tick goes through here.
// All times are milliseconds on the host's clock.

import {
  PLANET_TYPES, CAPITALS, NEUTRALS, BUILDINGS, BUILDING_KEYS, TECHS, TECH_KEYS,
  UNITS, SHIP_KEYS, DEF_KEYS, MISSIONS, PLAYER_COLORS, BADGE_KEYS, AI_NAMES,
} from './data.js';

export class RuleError extends Error {}
const fail = (m) => { throw new RuleError(m); };
const LOG_MAX = 60;
const REPORT_MAX = 80;

// ---------------- lobby ----------------

export function newLobby() {
  return {
    v: 1, phase: 'lobby', rev: 1, rules: { speed: 4, minutes: 60 },
    players: [], planets: [], fleets: [], reports: [], log: [],
    hostId: null, nextId: 1, startedAt: 0, endsAt: 0, paused: false, pausedAt: 0, winner: null,
  };
}

export function addPlayer(s, id, name) {
  if (s.phase !== 'lobby') fail('The game has already started.');
  if (s.players.length >= 4) fail('The room is full (4 players).');
  const usedC = new Set(s.players.map((p) => p.color)); const usedB = new Set(s.players.map((p) => p.badge));
  let clean = String(name || '').trim().slice(0, 16) || 'Player';
  const names = new Set(s.players.map((p) => p.name.toLowerCase())); let n = 2; const base = clean;
  while (names.has(clean.toLowerCase())) clean = `${base} ${n++}`;
  s.players.push({
    id, name: clean, color: PLAYER_COLORS.find((c) => !usedC.has(c)), badge: BADGE_KEYS.find((b) => !usedB.has(b)),
    online: true, res: { min: 0, cr: 0 }, last: 0, techs: {}, research: null, spent: 0, out: false,
  });
  if (!s.hostId) s.hostId = id;
  s.rev++;
  return s.players[s.players.length - 1];
}

export const AI_LEVELS = { easy: { bonus: 0.8, think: 9000 }, normal: { bonus: 1, think: 5000 }, hard: { bonus: 1.3, think: 2500 } };
export function addAI(s, level = 'normal') {
  if (!AI_LEVELS[level]) level = 'normal';
  const taken = new Set(s.players.map((p) => p.name));
  const name = AI_NAMES.find((n) => !taken.has(n)) || `AI ${s.players.length + 1}`;
  const p = addPlayer(s, `ai-${Math.random().toString(36).slice(2, 8)}`, name);
  p.ai = level; p.bonus = AI_LEVELS[level].bonus; p.name = name;
  return p;
}

export function removePlayer(s, id) {
  if (s.phase !== 'lobby') return;
  s.players = s.players.filter((p) => p.id !== id); s.rev++;
}

export function setLook(s, id, { badge, color } = {}) {
  if (s.phase !== 'lobby') fail('You can only change your badge in the lobby.');
  const p = player(s, id) || fail('Unknown player.');
  if (badge !== undefined) {
    if (!BADGE_KEYS.includes(badge)) fail('Unknown badge.');
    if (s.players.some((o) => o.id !== id && o.badge === badge)) fail('Someone else has that badge.');
    p.badge = badge;
  }
  if (color !== undefined) {
    if (!PLAYER_COLORS.includes(color)) fail('Unknown colour.');
    if (s.players.some((o) => o.id !== id && o.color === color)) fail('Someone else has that colour.');
    p.color = color;
  }
  s.rev++;
}

export function setRules(s, rules) {
  if (s.phase !== 'lobby') fail('Rules are set in the lobby.');
  if (rules.speed !== undefined) s.rules.speed = [1, 2, 4, 8].includes(Number(rules.speed)) ? Number(rules.speed) : 4;
  if (rules.minutes !== undefined) s.rules.minutes = [0, 30, 45, 60, 90, 120].includes(Number(rules.minutes)) ? Number(rules.minutes) : 60;
  s.rev++;
}

export function startGame(s, now = Date.now(), rng = Math.random) {
  if (s.phase !== 'lobby') fail('The game has already started.');
  if (s.players.length < 2) fail('You need at least 2 players.');
  s.planets = [];
  const order = [...s.players];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  CAPITALS.forEach((c, i) => {
    const p = order[i];
    s.planets.push(newPlanet(s, c.name, c.x, c.y, p ? 'capital' : 'jungle', c.img, p ? p.id : null, !!p));
  });
  for (const [name, x, y, type] of NEUTRALS) s.planets.push(newPlanet(s, name, x, y, type, PLANET_TYPES[type].img, null, false));
  for (const p of s.planets) if (p.capital) Object.assign(p.b, { mine: 1, hub: 1, fusion: 1 });
  for (const p of s.players) Object.assign(p, { res: { min: 1500, cr: 1000 }, last: now, techs: {}, research: null, spent: 0, out: false });
  s.fleets = []; s.reports = []; s.log = []; s.winner = null; s.paused = false;
  s.phase = 'playing'; s.startedAt = now; s.endsAt = s.rules.minutes ? now + s.rules.minutes * 60000 : 0;
  log(s, now, 'The game begins. Build up your homeworld!');
  s.rev++;
}

function newPlanet(s, name, x, y, type, img, owner, capital) {
  return {
    id: s.nextId++, name, x, y, type, img, owner, capital,
    b: Object.fromEntries(BUILDING_KEYS.map((k) => [k, 0])), build: null, bq: [], queue: [],
    ships: {}, defs: {},
  };
}

// ---------------- helpers ----------------

export const player = (s, id) => s.players.find((p) => p.id === id);
export const planet = (s, id) => s.planets.find((p) => p.id === Number(id));
export const owned = (s, pid) => s.planets.filter((p) => p.owner === pid);
const tech = (p, k) => p.techs[k] || 0;
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
const add = (a, b, n = 1) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] || 0) + v * n; return a; };
const clean = (o) => { for (const k of Object.keys(o)) if (!o[k]) delete o[k]; return o; };

function log(s, t, text) {
  s.log.unshift({ t, text });
  if (s.log.length > LOG_MAX) s.log.length = LOG_MAX;
}
function report(s, r) {
  r.id = s.nextId++;
  s.reports.unshift(r);
  if (s.reports.length > REPORT_MAX) s.reports.length = REPORT_MAX;
  return r;
}

export function buildingCost(key, level) {
  const d = BUILDINGS[key];
  return { min: Math.round(d.min * d.f ** level), cr: Math.round(d.cr * d.f ** level) };
}
export function techCost(key, level) {
  const d = TECHS[key];
  return { min: Math.round(d.min * d.f ** level), cr: Math.round(d.cr * d.f ** level) };
}
export const unitCost = (k) => ({ min: UNITS[k].min, cr: UNITS[k].cr });
export const buildMs = (c, speed, pl) => Math.max(3, (c.min + c.cr) / 25) * 1000 / speed * Math.max(0.5, 1 - 0.1 * ((pl && pl.techs && pl.techs.nanite) || 0));
export const techMs = (c, lab, speed) => Math.max(5, (c.min + c.cr) / (20 * (1 + lab))) * 1000 / speed;
export const unitMs = (k, yard, speed, pl) => Math.max(1, (UNITS[k].min + UNITS[k].cr) / (15 * (1 + yard))) * 1000 / speed * Math.max(0.5, 1 - 0.1 * ((pl && pl.techs && pl.techs.automation) || 0));
export const queueCap = (pl) => 1 + ((pl.techs && pl.techs.logistics) || 0);
export const cargoOf = (pl, ships) => Object.entries(ships).reduce((a, [k, n]) => a + (UNITS[k].cargo || 0) * n, 0) * (1 + 0.2 * ((pl.techs && pl.techs.cargo) || 0));
export function nextLevel(pt, key) {
  return pt.b[key] + (pt.build && pt.build.key === key ? 1 : 0) + (pt.bq || []).filter((q) => q.key === key).length;
}
export const maxLab = (s, pid) => Math.max(0, ...owned(s, pid).map((p) => p.b.lab));
export const maxPlanets = (pl) => 2 + tech(pl, 'astro');
const canAfford = (pl, c) => pl.res.min >= c.min - 1e-6 && pl.res.cr >= c.cr - 1e-6;
function pay(pl, c) { pl.res.min -= c.min; pl.res.cr -= c.cr; pl.spent += c.min + c.cr; }

export function unitReqProblem(s, pl, pt, k) {
  for (const [r, lv] of Object.entries(UNITS[k].req)) {
    if (r === 'shipyard') { if (pt.b.shipyard < lv) return `Needs Shipyard ${lv} on this planet`; } else if (tech(pl, r) < lv) return `Needs ${TECHS[r].name} ${lv}`;
  }
  return null;
}

// production per minute for one planet
export function production(pt, pl) {
  const T = PLANET_TYPES[pt.type]; const b = pt.b;
  const g = (base, L) => base * L * 1.1 ** L;
  const use = g(10, b.mine) + g(10, b.hub);
  const make = g(20, b.fusion) * T.en * (1 + 0.1 * tech(pl, 'energy'));
  const factor = use > 0 ? Math.min(1, make / use) : 1;
  const bonus = (1 + 0.1 * tech(pl, 'mining')) * (pl.bonus || 1);
  return {
    min: (20 + g(30, b.mine) * factor * T.min) * bonus,
    cr: (10 + g(20, b.hub) * factor * T.cr) * bonus,
    enMake: make, enUse: use, factor,
  };
}

export function rates(s, pid) {
  const pl = player(s, pid); const r = { min: 0, cr: 0 };
  if (!pl || pl.out) return r;
  for (const pt of owned(s, pid)) { const p = production(pt, pl); r.min += p.min; r.cr += p.cr; }
  return r; // per minute at speed 1
}

export function score(s, pl) { return Math.floor(pl.spent / 100); }

export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function fleetSpeed(pl, ships) {
  const sp = Math.min(...Object.keys(ships).filter((k) => ships[k] > 0).map((k) => UNITS[k].speed));
  return sp * (1 + 0.1 * tech(pl, 'drives'));
}
// the galaxy is 1500 wide; 20 keeps a corner-to-corner flight close to the old 920-wide map's
export const travelMs = (dist, speed, gameSpeed) => (10 + dist * 20 / speed) * 1000 / gameSpeed;
export function invadeNeed(pt) {
  if (pt.capital) return 5;
  return Math.max(1, Math.ceil(sum(pt.b) / 10));
}

// ---------------- clock ----------------

function accrue(s, t) {
  const S = s.rules.speed;
  for (const pl of s.players) {
    if (pl.out) { pl.last = t; continue; }
    const dt = Math.max(0, t - pl.last);
    if (dt) { const r = rates(s, pl.id); pl.res.min += r.min * dt / 60000 * S; pl.res.cr += r.cr * dt / 60000 * S; }
    pl.last = t;
  }
}

function nextEvent(s) {
  let best = null;
  const consider = (t, kind, ref) => { if (t && (!best || t < best.t)) best = { t, kind, ref }; };
  for (const pt of s.planets) {
    if (pt.build) consider(pt.build.endsAt, 'build', pt);
    if (pt.queue.length) consider(pt.queue[0].nextAt, 'unit', pt);
  }
  for (const pl of s.players) if (pl.research) consider(pl.research.endsAt, 'research', pl);
  for (const f of s.fleets) consider(f.returning ? f.returnAt : f.arriveAt, f.returning ? 'return' : 'arrive', f);
  if (s.endsAt) consider(s.endsAt, 'end', null);
  return best;
}

// Advance the game to `now`, resolving every timer that has run out, in order.
export function tick(s, now = Date.now(), rng = Math.random) {
  if (s.phase !== 'playing' || s.paused) return false;
  let changed = false;
  for (let guard = 0; guard < 20000; guard++) {
    const ev = nextEvent(s);
    if (!ev || ev.t > now) break;
    accrue(s, ev.t);
    handle(s, ev, rng);
    changed = true;
    if (s.phase !== 'playing') break;
  }
  if (s.phase === 'playing') accrue(s, now);
  if (changed) s.rev++;
  return changed;
}

function handle(s, ev, rng) {
  const t = ev.t;
  if (ev.kind === 'build') {
    const pt = ev.ref; const key = pt.build.key;
    pt.b[key] += 1; pt.build = null;
    report(s, { kind: 'notice', t, to: [pt.owner], text: `${BUILDINGS[key].name} level ${pt.b[key]} finished on ${pt.name}.` });
    const nx = (pt.bq || []).shift();
    if (nx) pt.build = { key: nx.key, cost: nx.cost, startedAt: t, endsAt: t + buildMs(nx.cost, s.rules.speed, player(s, pt.owner)) };
  } else if (ev.kind === 'unit') {
    const pt = ev.ref; const q = pt.queue[0];
    const bucket = UNITS[q.unit].kind === 'ship' ? pt.ships : pt.defs;
    bucket[q.unit] = (bucket[q.unit] || 0) + 1;
    q.left -= 1;
    if (q.left > 0) q.nextAt = t + q.unitMs;
    else {
      pt.queue.shift();
      if (pt.queue.length) pt.queue[0].nextAt = t + pt.queue[0].unitMs;
    }
  } else if (ev.kind === 'research') {
    const pl = ev.ref; const k = pl.research.tech;
    pl.techs[k] = tech(pl, k) + 1; pl.research = null;
    report(s, { kind: 'notice', t, to: [pl.id], text: `Research finished: ${TECHS[k].name} ${pl.techs[k]}.` });
  } else if (ev.kind === 'arrive') {
    arrive(s, ev.ref, t, rng);
  } else if (ev.kind === 'return') {
    fleetHome(s, ev.ref, t);
  } else if (ev.kind === 'end') {
    endGame(s, t, 'time');
  }
}

// ---------------- fleets ----------------

function sendBack(f, t) {
  f.returning = true;
  f.returnAt = t + (t - f.departAt);
}

function fleetHome(s, f, t) {
  s.fleets = s.fleets.filter((x) => x !== f);
  const pl = player(s, f.owner);
  if (!pl || pl.out) return;
  let home = planet(s, f.from);
  if (!home || home.owner !== f.owner) home = owned(s, f.owner)[0];
  if (!home) return;
  add(home.ships, f.ships);
  pl.res.min += f.cargo.min; pl.res.cr += f.cargo.cr;
  if (f.cargo.min || f.cargo.cr) {
    report(s, { kind: 'notice', t, to: [f.owner], text: `Fleet back at ${home.name} with ${Math.floor(f.cargo.min)} minerals and ${Math.floor(f.cargo.cr)} credits.` });
  }
}

function arrive(s, f, t, rng) {
  const pt = planet(s, f.to); const att = player(s, f.owner);
  const m = f.mission;
  if (m === 'deploy') {
    if (pt.owner === f.owner) { add(pt.ships, f.ships); s.fleets = s.fleets.filter((x) => x !== f); return; }
    sendBack(f, t); return;
  }
  if (m === 'colonize') {
    if (!pt.owner && owned(s, f.owner).length < maxPlanets(att) && f.ships.colony) {
      f.ships.colony -= 1; clean(f.ships);
      pt.owner = f.owner;
      add(pt.ships, f.ships);
      s.fleets = s.fleets.filter((x) => x !== f);
      log(s, t, `${att.name} colonized ${pt.name}.`);
      report(s, { kind: 'notice', t, to: [f.owner], text: `${pt.name} is now your colony.` });
      return;
    }
    report(s, { kind: 'notice', t, to: [f.owner], text: `Colony ship couldn't settle ${pt.name}${pt.owner ? ' — someone got there first' : ' — you are at your planet limit'}. It's coming home.` });
    sendBack(f, t); return;
  }
  if (m === 'spy') {
    const owner = pt.owner && player(s, pt.owner);
    const sent = f.ships.scout || 0;
    let down = 0;
    if (owner && owner.id !== f.owner) {
      const armed = sum(pt.defs) + Object.entries(pt.ships).reduce((a, [k, n]) => a + (UNITS[k].atk > 0 ? n : 0), 0);
      const miss = Math.min(0.9, 0.15 * Math.max(0, tech(att, 'espionage') - tech(owner, 'espionage')));
      down = Math.min(sent, Math.round(Math.floor(armed / 3) * (1 - miss)));
      if (down) { f.ships.scout -= down; clean(f.ships); }
    }
    if (sent && !f.ships.scout) {
      report(s, { kind: 'spyfail', t, to: [f.owner], planet: pt.id, name: pt.name, sent, lost: down });
      report(s, { kind: 'notice', t, to: [owner.id], text: `Your defences at ${pt.name} shot down all ${down} scouts sent by ${att.name}.` });
      if (sum(f.ships)) sendBack(f, t); else s.fleets = s.fleets.filter((x) => x !== f);
      return;
    }
    const share = owner ? 1 / Math.max(1, owned(s, owner.id).length) : 0;
    report(s, {
      kind: 'spy', t, to: [f.owner], planet: pt.id, name: pt.name, ownerName: owner ? owner.name : null,
      res: owner ? { min: Math.floor(owner.res.min * share), cr: Math.floor(owner.res.cr * share) } : { min: 0, cr: 0 },
      b: { ...pt.b }, ships: { ...pt.ships }, defs: { ...pt.defs },
      techs: owner ? { weapons: tech(owner, 'weapons'), shields: tech(owner, 'shields'), armour: tech(owner, 'armour'), fortification: tech(owner, 'fortification') } : {},
      need: invadeNeed(pt), sent, lost: down,
    });
    if (owner && owner.id !== f.owner) report(s, { kind: 'notice', t, to: [owner.id], text: down ? `Your defences at ${pt.name} shot down ${down} of ${sent} scouts from ${att.name}, but some got through.` : `${att.name}'s scouts were spotted over ${pt.name}.` });
    sendBack(f, t); return;
  }
  // attack or invade
  if (!pt.owner || pt.owner === f.owner) {
    if (pt.owner === f.owner) { add(pt.ships, f.ships); s.fleets = s.fleets.filter((x) => x !== f); return; }
    sendBack(f, t); return;
  }
  const def = player(s, pt.owner);
  const defUnits = { ...pt.ships, ...pt.defs };
  const before = { att: { ...f.ships }, def: { ...defUnits } };
  const res = battle(f.ships, att.techs, defUnits, def.techs, rng);
  // defender losses; 70% of destroyed defences are repaired if the planet holds
  const newShips = {}; const newDefs = {}; const repaired = {};
  for (const [k, n] of Object.entries(res.def)) (UNITS[k].kind === 'ship' ? newShips : newDefs)[k] = n;
  for (const k of DEF_KEYS) {
    const lost = (pt.defs[k] || 0) - (newDefs[k] || 0);
    if (lost > 0) { let r = 0; for (let i = 0; i < lost; i++) if (rng() < 0.7) r++; if (r) repaired[k] = r; }
  }
  pt.ships = clean(newShips);
  f.ships = clean({ ...res.att });
  let loot = { min: 0, cr: 0 }; let captured = false;
  if (res.winner === 'attacker') {
    const cap = cargoOf(att, f.ships);
    const share = 1 / Math.max(1, owned(s, def.id).length);
    const avail = { min: Math.max(0, def.res.min) * share * 0.5, cr: Math.max(0, def.res.cr) * share * 0.5 };
    const total = avail.min + avail.cr;
    const k = total > 0 ? Math.min(1, cap / total) : 0;
    loot = { min: Math.floor(avail.min * k), cr: Math.floor(avail.cr * k) };
    def.res.min -= loot.min; def.res.cr -= loot.cr;
    if (m === 'invade' && (f.ships.carrier || 0) >= invadeNeed(pt)) {
      captured = true;
      f.ships.carrier -= invadeNeed(pt); clean(f.ships);
      pt.owner = att.id; pt.build = null; pt.bq = []; pt.queue = []; pt.defs = {};
      pt.ships = { ...f.ships };
      att.res.min += loot.min; att.res.cr += loot.cr;
      s.fleets = s.fleets.filter((x) => x !== f);
    }
  }
  if (!captured) pt.defs = clean(add(newDefs, repaired));
  const r = report(s, {
    kind: 'battle', t, to: [att.id, def.id], planet: pt.id, name: pt.name, attacker: att.name, defender: def.name,
    attackerId: att.id, defenderId: def.id, before, after: { att: { ...res.att }, def: { ...res.def } },
    rounds: res.rounds, winner: res.winner, loot, captured, repaired, mission: m,
  });
  log(s, t, captured ? `${att.name} invaded ${pt.name} and took it from ${def.name}!`
    : `Battle at ${pt.name}: ${res.winner === 'attacker' ? `${att.name} won` : res.winner === 'defender' ? `${def.name} held` : 'a draw'}.`);
  if (!captured) {
    if (sum(f.ships) > 0) { f.cargo = loot; sendBack(f, t); } else s.fleets = s.fleets.filter((x) => x !== f);
  }
  if (captured) checkOut(s, def, t);
  return r;
}

function checkOut(s, pl, t) {
  if (pl.out || owned(s, pl.id).length) return;
  pl.out = true; pl.research = null;
  s.fleets = s.fleets.filter((f) => f.owner !== pl.id);
  log(s, t, `${pl.name}'s empire has fallen.`);
  const alive = s.players.filter((p) => !p.out);
  if (alive.length === 1) endGame(s, t, 'conquest');
}

function endGame(s, t, why) {
  accrue(s, t);
  const alive = s.players.filter((p) => !p.out);
  const ranked = [...alive].sort((a, b) => score(s, b) - score(s, a));
  s.winner = ranked[0]?.id || null;
  s.phase = 'over'; s.endedBy = why;
  log(s, t, why === 'time' ? `Time's up! ${ranked[0]?.name} wins on points.` : `${ranked[0]?.name} rules the galaxy!`);
}

// ---------------- combat ----------------
// OGame-style: up to 6 rounds; every unit fires at a random enemy; shields absorb first
// and recharge each round; damaged hulls may explode.

export function battle(attShips, attTechs, defUnits, defTechs, rng = Math.random) {
  const make = (units, tc) => {
    const out = [];
    const w = 1 + 0.1 * (tc.weapons || 0); const sh = 1 + 0.1 * (tc.shields || 0); const ar = 1 + 0.1 * (tc.armour || 0);
    const fort = 1 + 0.15 * (tc.fortification || 0);
    for (const [k, n] of Object.entries(units)) {
      const u = UNITS[k]; const fx = u.kind === 'defence' ? fort : 1;
      for (let i = 0; i < n; i++) out.push({ k, atk: u.atk * w, shMax: u.sh * sh * fx, sh: 0, hull: u.hull * ar * fx, hullMax: u.hull * ar * fx });
    }
    return out;
  };
  let A = make(attShips, attTechs || {}); let D = make(defUnits, defTechs || {});
  let rounds = 0;
  const fire = (from, to) => {
    for (const u of from) {
      if (u.atk <= 0 || !to.length) continue;
      const tgt = to[Math.floor(rng() * to.length)];
      if (tgt.hull <= 0) continue;
      let dmg = u.atk;
      if (dmg < tgt.shMax * 0.01) continue;
      if (tgt.sh >= dmg) { tgt.sh -= dmg; continue; }
      dmg -= tgt.sh; tgt.sh = 0; tgt.hull -= dmg;
      if (tgt.hull > 0 && tgt.hull < tgt.hullMax * 0.7 && rng() < 1 - tgt.hull / tgt.hullMax) tgt.hull = 0;
    }
  };
  while (rounds < 6 && A.length && D.length) {
    rounds++;
    for (const u of A) u.sh = u.shMax;
    for (const u of D) u.sh = u.shMax;
    fire(A, D); fire(D, A);
    A = A.filter((u) => u.hull > 0); D = D.filter((u) => u.hull > 0);
  }
  const count = (L) => L.reduce((o, u) => { o[u.k] = (o[u.k] || 0) + 1; return o; }, {});
  const winner = A.length && !D.length ? 'attacker' : !A.length && D.length ? 'defender' : !A.length && !D.length ? 'defender' : 'draw';
  return { att: count(A), def: count(D), rounds, winner };
}

// ---------------- actions ----------------

export function apply(s, a, pid, now = Date.now(), rng = Math.random) {
  if (s.phase !== 'playing') fail('The game is not running.');
  if (s.paused) fail('The game is paused.');
  tick(s, now, rng);
  if (s.phase !== 'playing') fail('The game is over.');
  const pl = player(s, pid) || fail('Unknown player.');
  if (pl.out) fail('Your empire has fallen.');
  const S = s.rules.speed;
  switch (a?.type) {
    case 'build': {
      const pt = planet(s, a.planet);
      if (!pt || pt.owner !== pid) fail("That isn't your planet.");
      if (!BUILDINGS[a.key]) fail('Unknown building.');
      pt.bq = pt.bq || [];
      if (pt.build && 1 + pt.bq.length >= queueCap(pl)) fail(queueCap(pl) === 1 ? `${pt.name} is already building. Research Construction Logistics to queue upgrades.` : `${pt.name}'s building queue is full.`);
      const c = buildingCost(a.key, nextLevel(pt, a.key));
      if (!canAfford(pl, c)) fail('Not enough resources.');
      pay(pl, c);
      if (!pt.build) pt.build = { key: a.key, cost: c, startedAt: now, endsAt: now + buildMs(c, S, pl) };
      else pt.bq.push({ key: a.key, cost: c });
      break;
    }
    case 'cancelBuild': {
      const pt = planet(s, a.planet);
      if (!pt || pt.owner !== pid) fail("That isn't your planet.");
      let c;
      if (pt.bq && pt.bq.length) c = pt.bq.pop().cost;
      else if (pt.build) { c = pt.build.cost || buildingCost(pt.build.key, pt.b[pt.build.key]); pt.build = null; } else fail('Nothing to cancel.');
      pl.res.min += c.min; pl.res.cr += c.cr; pl.spent -= c.min + c.cr;
      break;
    }
    case 'research': {
      if (!TECHS[a.tech]) fail('Unknown research.');
      if (pl.research) fail('You are already researching something.');
      if (TECHS[a.tech].max && tech(pl, a.tech) >= TECHS[a.tech].max) fail('That research is maxed out.');
      const lab = maxLab(s, pid);
      if (lab < TECHS[a.tech].lab) fail(`Needs a Research Lab at level ${TECHS[a.tech].lab}.`);
      const c = techCost(a.tech, tech(pl, a.tech));
      if (!canAfford(pl, c)) fail('Not enough resources.');
      pay(pl, c);
      pl.research = { tech: a.tech, startedAt: now, endsAt: now + techMs(c, lab, S) };
      break;
    }
    case 'units': {
      const pt = planet(s, a.planet);
      if (!pt || pt.owner !== pid) fail("That isn't your planet.");
      if (!UNITS[a.unit]) fail('Unknown unit.');
      const n = Math.floor(Number(a.count));
      if (!(n >= 1 && n <= 999)) fail('Build between 1 and 999.');
      const why = unitReqProblem(s, pl, pt, a.unit); if (why) fail(why + '.');
      const c = { min: UNITS[a.unit].min * n, cr: UNITS[a.unit].cr * n };
      if (!canAfford(pl, c)) fail('Not enough resources.');
      if (pt.queue.length >= 8) fail('The shipyard queue is full.');
      pay(pl, c);
      const ms = unitMs(a.unit, pt.b.shipyard, S, pl);
      pt.queue.push({ unit: a.unit, count: n, left: n, unitMs: ms, nextAt: pt.queue.length ? 0 : now + ms, queuedAt: now });
      break;
    }
    case 'send': {
      const from = planet(s, a.from); const to = planet(s, a.to);
      if (!from || from.owner !== pid) fail('Send from one of your planets.');
      if (!to) fail('Pick a target planet.');
      if (from.id === to.id) fail('Pick a different planet.');
      if (!MISSIONS[a.mission]) fail('Pick a mission.');
      const ships = {};
      for (const k of SHIP_KEYS) {
        const n = Math.floor(Number(a.ships?.[k] || 0));
        if (n < 0) fail('Bad ship count.');
        if (n > (from.ships[k] || 0)) fail(`Only ${from.ships[k] || 0} ${UNITS[k].name}s at ${from.name}.`);
        if (n) ships[k] = n;
      }
      if (!sum(ships)) fail('Pick some ships.');
      const m = a.mission;
      if (m === 'spy' && !ships.scout) fail('Spying needs at least one Scout.');
      if (m === 'colonize') {
        if (!ships.colony) fail('Colonizing needs a Colony Ship.');
        if (to.owner) fail(`${to.name} is already taken.`);
      }
      if ((m === 'attack' || m === 'invade') && (!to.owner || to.owner === pid)) fail('Attack an enemy planet.');
      if (m === 'invade' && !ships.carrier) fail('Invading needs Troop Carriers.');
      if (m === 'deploy' && to.owner !== pid) fail('Deploy only to your own planets.');
      for (const [k, n] of Object.entries(ships)) { from.ships[k] -= n; }
      clean(from.ships);
      const ms = travelMs(distance(from, to), fleetSpeed(pl, ships), S);
      s.fleets.push({ id: s.nextId++, owner: pid, from: from.id, to: to.id, mission: m, ships, cargo: { min: 0, cr: 0 }, departAt: now, arriveAt: now + ms, returning: false, returnAt: 0 });
      break;
    }
    case 'recall': {
      const f = s.fleets.find((x) => x.id === Number(a.fleet));
      if (!f || f.owner !== pid) fail('No such fleet.');
      if (f.returning) fail('That fleet is already heading home.');
      sendBack(f, now);
      break;
    }
    default: fail('Unknown action.');
  }
  s.rev++;
  return s;
}

// shift every timer (used when pausing and when the host resumes a saved game)
export function shiftTimes(s, d) {
  if (!d) return;
  for (const pl of s.players) { pl.last += d; if (pl.research) { pl.research.startedAt += d; pl.research.endsAt += d; } }
  for (const pt of s.planets) {
    if (pt.build) { pt.build.startedAt += d; pt.build.endsAt += d; }
    for (const q of pt.queue) { if (q.nextAt) q.nextAt += d; q.queuedAt += d; }
  }
  for (const f of s.fleets) { f.departAt += d; f.arriveAt += d; if (f.returnAt) f.returnAt += d; }
  if (s.endsAt) s.endsAt += d;
  s.startedAt += d;
}

export function pause(s, now) { if (s.phase === 'playing' && !s.paused) { tick(s, now); s.paused = true; s.pausedAt = now; s.rev++; } }
export function resume(s, now) { if (s.paused) { shiftTimes(s, now - s.pausedAt); s.paused = false; s.rev++; } }

// ---------------- what each player is allowed to see ----------------

export function view(s, pid) {
  const v = JSON.parse(JSON.stringify(s));
  if (v.phase === 'lobby') return v;
  for (const p of v.players) {
    p.score = score(s, player(s, p.id));
    p.planets = s.planets.filter((x) => x.owner === p.id).length;
    delete p.mem;
    if (p.id !== pid) { p.res = null; p.techs = null; p.research = null; p.spent = null; }
  }
  for (const pt of v.planets) {
    if (pt.owner !== pid) { pt.b = null; pt.build = null; pt.bq = null; pt.queue = null; pt.ships = null; pt.defs = null; }
  }
  v.fleets = v.fleets.filter((f) => f.owner === pid || (!f.returning && planet(s, f.to)?.owner === pid && f.mission !== 'deploy'))
    .map((f) => (f.owner === pid ? f : { id: f.id, owner: f.owner, from: f.from, to: f.to, mission: f.mission === 'spy' ? 'spy' : 'hostile', departAt: f.departAt, arriveAt: f.arriveAt, returning: false, hostile: true }));
  v.reports = v.reports.filter((r) => r.to.includes(pid));
  return v;
}
