// AI empires. The host calls aiStep() every few seconds for each AI player.
// The AI plays by the same rules as everyone else: it only issues normal actions.

import * as E from './engine.js';
import { UNITS, SHIP_KEYS, TECHS } from './data.js';

const LEVEL = {
  easy: { yard: 3, lab: 2, def: 0.5, margin: 2.2, army: 0.6, scoutEvery: 5 * 60000 },
  normal: { yard: 4, lab: 4, def: 1, margin: 1.5, army: 1, scoutEvery: 3 * 60000 },
  hard: { yard: 5, lab: 5, def: 1.4, margin: 1.2, army: 1.4, scoutEvery: 2 * 60000 },
};
const RESEARCH = ['energy', 'mining', 'weapons', 'shields', 'armour', 'drives', 'logistics', 'automation', 'astro', 'cargo', 'fortification', 'espionage', 'nanite'];
const WARSHIPS = ['fighter', 'frigate', 'battleship'];

export function strength(units, techs = {}) {
  const w = 1 + 0.1 * (techs.weapons || 0); const sh = 1 + 0.1 * (techs.shields || 0); const ar = 1 + 0.1 * (techs.armour || 0);
  const fort = 1 + 0.15 * (techs.fortification || 0);
  let s = 0;
  for (const [k, n] of Object.entries(units || {})) {
    const u = UNITS[k]; const fx = u.kind === 'defence' ? fort : 1;
    s += n * u.atk * w * (u.hull * ar * fx + u.sh * sh * fx * 3);
  }
  return s / 1e5;
}

const MAX_SCOUTS = 14;

export function aiStep(s, pid, now, rng = Math.random) {
  const pl = E.player(s, pid);
  if (!pl || pl.out || !pl.ai || s.phase !== 'playing' || s.paused) return;
  const L = LEVEL[pl.ai] || LEVEL.normal;
  const mem = (pl.mem ||= { lastScout: 0, scouted: {} });
  const act = (a) => { try { E.apply(s, a, pid, now, rng); return true; } catch (e) { if (!(e instanceof E.RuleError)) throw e; return false; } };
  const mine = E.owned(s, pid);
  if (!mine.length) return;
  const gameMin = (now - s.startedAt) / 60000 * s.rules.speed;
  const home = mine.find((p) => p.capital) || [...mine].sort((a, b) => b.b.shipyard - a.b.shipyard)[0];
  const afford = (c, keep = 1) => pl.res.min >= c.min * keep && pl.res.cr >= c.cr * keep;
  const hostileTo = new Set(s.fleets.filter((f) => f.owner !== pid && !f.returning && (f.mission === 'attack' || f.mission === 'invade') && E.planet(s, f.to)?.owner === pid).map((f) => f.to));

  // ---- buildings ----
  const pickBuild = (pt) => {
    const lvl = (k) => E.nextLevel(pt, k);
    const prod = E.production(pt, pl);
    const wants = [];
    if (prod.factor < 0.98 && !(pt.build?.key === 'fusion') && !(pt.bq || []).some((q) => q.key === 'fusion')) wants.push('fusion');
    if (lvl('shipyard') < (pt === home ? L.yard : 2) && lvl('mine') >= 2 * lvl('shipyard') + 1) wants.push('shipyard');
    if (pt === home && lvl('lab') < L.lab && lvl('mine') >= 2 * lvl('lab') + 2) wants.push('lab');
    // credits are usually the bottleneck: keep hubs close to mines
    const creditShort = prod.cr < prod.min * 0.7 || lvl('hub') + 1 < lvl('mine') || (pl.res.min > 4000 && pl.res.cr < pl.res.min * 0.25);
    wants.push(creditShort ? 'hub' : 'mine');
    return wants.find((k) => afford(E.buildingCost(k, lvl(k)))) || wants[wants.length - 1];
  };
  for (const pt of mine) {
    const free = !pt.build || 1 + (pt.bq?.length || 0) < E.queueCap(pl);
    if (free) act({ type: 'build', planet: pt.id, key: pickBuild(pt) });
  }

  // keep enough back for the next upgrade on the homeworld
  const nextKey = home ? pickBuild(home) : 'mine';
  const reserve = home && !home.build ? E.buildingCost(nextKey, E.nextLevel(home, nextKey)) : { min: 0, cr: 0 };
  const spare = () => ({ min: Math.max(0, pl.res.min - reserve.min), cr: Math.max(0, pl.res.cr - reserve.cr) });
  const canSpend = (c, n = 1) => { const sp = spare(); return sp.min >= c.min * n && sp.cr >= c.cr * n; };

  // ---- defences first when under threat ----
  for (const pt of mine) {
    if (hostileTo.has(pt.id) && pt.b.shipyard >= 1 && pt.queue.length < 3) {
      const k = (pl.techs.weapons || 0) >= 2 && pt.b.shipyard >= 2 && canSpend(E.unitCost('laser')) ? 'laser' : 'missile';
      const c = E.unitCost(k); const sp = spare();
      const n = Math.min(10, Math.floor(Math.min(sp.min / Math.max(1, c.min), c.cr ? sp.cr / c.cr : 99)));
      if (n >= 1) act({ type: 'units', planet: pt.id, unit: k, count: n });
    }
  }

  // ---- research ----
  if (!pl.research) {
    const lab = E.maxLab(s, pid);
    const options = RESEARCH.map((k, i) => ({ k, score: (pl.techs[k] || 0) + i * 0.25 }))
      .filter(({ k }) => lab >= TECHS[k].lab && !(TECHS[k].max && (pl.techs[k] || 0) >= TECHS[k].max))
      .sort((a, b) => a.score - b.score);
    for (const { k } of options.slice(0, 3)) if (act({ type: 'research', tech: k })) break;
  }

  // ---- standing defences grow with time ----
  for (const pt of mine) {
    if (pt.b.shipyard < 1 || pt.queue.length >= 2) continue;
    const want = Math.floor(Math.min(gameMin * 0.25, 60) * L.def * (pt === home ? 1 : 0.5));
    const have = (pt.defs.missile || 0) + 3 * (pt.defs.laser || 0) + 12 * (pt.defs.railgun || 0);
    if (have < want) {
      const k = (pl.techs.weapons || 0) >= 4 && pt.b.shipyard >= 4 && rng() < 0.3 ? 'railgun' : (pl.techs.weapons || 0) >= 2 && pt.b.shipyard >= 2 && rng() < 0.5 ? 'laser' : 'missile';
      if (canSpend(E.unitCost(k), 2)) act({ type: 'units', planet: pt.id, unit: k, count: Math.min(5, want - have) });
    }
  }

  if (!home || home.b.shipyard < 1) return;

  // ---- scouts ----
  mem.need ||= {}; mem.fort ||= {};
  // learn from scouting failures (each report once): send more next time, or give up on fortresses for a while
  for (const r of s.reports) {
    if (r.kind !== 'spyfail' || !r.to.includes(pid) || r.t <= (mem.seen || 0)) continue;
    const need = r.lost * 2 + 2;
    if (need > MAX_SCOUTS) { mem.fort[r.planet] = now; delete mem.need[r.planet]; } else mem.need[r.planet] = Math.max(mem.need[r.planet] || 0, need);
  }
  mem.seen = Math.max(mem.seen || 0, ...s.reports.map((r) => r.t));
  const scoutsQueued = home.queue.filter((q) => q.unit === 'scout').reduce((n, q) => n + q.left, 0);
  const scoutWant = Math.min(MAX_SCOUTS, 3 + Math.max(0, ...Object.values(mem.need)));
  if ((home.ships.scout || 0) + scoutsQueued < scoutWant && home.queue.length < 4 && canSpend(E.unitCost('scout'), 3)) act({ type: 'units', planet: home.id, unit: 'scout', count: 3 });

  // ---- colonize ----
  const flying = s.fleets.filter((f) => f.owner === pid);
  const unowned = s.planets.filter((p) => !p.owner && !flying.some((f) => f.to === p.id));
  let saving = false;
  if (mem.wantCarriers && home.b.shipyard >= 3) {
    const have = (home.ships.carrier || 0) + home.queue.filter((q) => q.unit === 'carrier').reduce((n, q) => n + q.left, 0);
    if (have < mem.wantCarriers) {
      const n = mem.wantCarriers - have;
      if (canSpend(E.unitCost('carrier'), n)) act({ type: 'units', planet: home.id, unit: 'carrier', count: n }); else saving = true;
    }
  }
  if (mine.length < E.maxPlanets(pl) && unowned.length) {
    const withShip = mine.find((p) => p.ships.colony);
    if (withShip) {
      const to = [...unowned].sort((a, b) => E.distance(withShip, a) - E.distance(withShip, b))[0];
      act({ type: 'send', from: withShip.id, to: to.id, mission: 'colonize', ships: { colony: 1 } });
    } else if (home.b.shipyard >= 2 && !flying.some((f) => f.mission === 'colonize') && !home.queue.some((q) => q.unit === 'colony') && canSpend(E.unitCost('colony'))) {
      act({ type: 'units', planet: home.id, unit: 'colony', count: 1 });
    } else if (home.b.shipyard >= 2 && !flying.some((f) => f.mission === 'colonize') && !home.queue.some((q) => q.unit === 'colony')) saving = true;
  }

  // ---- army ----
  if (home.queue.length < 2 && !saving) {
    const k = home.b.shipyard >= 5 && (pl.techs.weapons || 0) >= 3 && (pl.techs.drives || 0) >= 4 ? 'battleship'
      : home.b.shipyard >= 3 && (pl.techs.drives || 0) >= 2 ? 'frigate' : 'fighter';
    const c = E.unitCost(k); const sp = spare();
    const n = Math.floor(Math.min(sp.min / c.min, c.cr ? sp.cr / c.cr : 99) * 0.6 * L.army);
    if (n >= 1 && gameMin > 6) act({ type: 'units', planet: home.id, unit: k, count: Math.min(n, 40) });
  }

  // ---- spy on enemies now and then ----
  const fortWait = (L.scoutEvery * 6) / s.rules.speed;
  const enemies = s.planets.filter((p) => p.owner && p.owner !== pid && !(now - (mem.fort[p.id] || -Infinity) < fortWait));
  if (now - mem.lastScout > L.scoutEvery / s.rules.speed && (home.ships.scout || 0) >= 1 && enemies.length) {
    const target = [...enemies].sort((a, b) => (mem.scouted[a.id] || 0) - (mem.scouted[b.id] || 0) || E.distance(home, a) - E.distance(home, b))[0];
    const n = Math.min(home.ships.scout, mem.fort[target.id] ? MAX_SCOUTS : Math.max(2, mem.need[target.id] || 0));
    if (n >= (mem.need[target.id] || 1) && act({ type: 'send', from: home.id, to: target.id, mission: 'spy', ships: { scout: n } })) { mem.lastScout = now; mem.scouted[target.id] = now; }
  }

  // ---- attack the weakest scouted target ----
  if (flying.some((f) => f.mission === 'attack' || f.mission === 'invade')) return;
  const army = Object.fromEntries(Object.entries(home.ships).filter(([k]) => WARSHIPS.includes(k) || k === 'carrier' || k === 'hauler'));
  const mine_str = strength(Object.fromEntries(Object.entries(army).filter(([k]) => WARSHIPS.includes(k))), pl.techs);
  if (mine_str < 2) return;
  const intel = {};
  for (const r of s.reports) if (r.kind === 'spy' && r.to.includes(pid) && r.ownerName && !intel[r.planet] && now - r.t < 10 * 60000 / s.rules.speed) intel[r.planet] = r;
  let best = null;
  for (const r of Object.values(intel)) {
    const pt = E.planet(s, r.planet);
    if (!pt || !pt.owner || pt.owner === pid) continue;
    const def = strength({ ...r.ships, ...r.defs }, r.techs);
    if (mine_str > def * L.margin + 0.5 && (!best || def < best.def)) best = { pt, def, need: r.need };
  }
  if (!best && mine_str > 40 * L.margin && rng() < 0.15) {
    const near = [...enemies].sort((x, y) => E.distance(home, x) - E.distance(home, y))[0];
    if (near) best = { pt: near, def: 0, need: E.invadeNeed(near) };
  }
  if (!best) return;
  const ships = { ...army };
  delete ships.scout;
  if (!Object.keys(ships).length) return;
  const invade = (ships.carrier || 0) >= best.need;
  if (!invade) { delete ships.carrier; mem.wantCarriers = Math.min(8, best.need + 1); } else mem.wantCarriers = 0;
  act({ type: 'send', from: home.id, to: best.pt.id, mission: invade ? 'invade' : 'attack', ships });
}

export function thinkEvery(s, pl) {
  const base = E.AI_LEVELS[pl.ai]?.think || 5000;
  return base / Math.max(1, s.rules.speed / 2);
}
export { SHIP_KEYS };
