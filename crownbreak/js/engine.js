// Crownbreak rules. Plain JSON state, advanced one game second at a time by the host.
// s.t is the game clock in seconds; s.last is the wall clock (ms) it was last advanced to.
import {
  CLASSES, SHARED, SHARED_MAX, CLASS_MAX, WALLS, ATTACKS, LEVELS, LIMIT, ENGINE_COST, CAMP_CAP,
} from './data.js';

export class RuleError extends Error {}
const no = (m) => { throw new RuleError(m); };

// Balance knobs, set with test/crown-sim.mjs
export const TUNE = { hp: 0.16, loss: 2.4, crowd: 0.7, band: 0.045, swing: 0.75, few: [0, 1.25, 1.12, 1.06, 1], party: [0, 0.135, 0.4, 0.7, 1], stack: [0, 1, 1.7, 2.2, 2.6] };
export const AWAY_AFTER = 120;        // seconds without a sign of life (wall clock)
export const STANDIN_IDLE = 600;      // an AI stands in after this long idle...
export const STANDIN_OFFLINE = 180;   // ...or this long disconnected

// ---------------- lobby ----------------

export function newLobby() {
  return { phase: 'lobby', rev: 1, hostId: null, rules: { level: 'knight', speed: 1 }, players: [], t: 0, last: 0, paused: false };
}
export const player = (s, id) => s.players.find((p) => p.id === id);
const freeClass = (s) => [0, 1, 4, 5, 3, 7, 2, 6].find((c) => !s.players.some((p) => p.cls === c)) ?? 0;

export function addPlayer(s, id, name) {
  if (s.phase !== 'lobby') no('The siege has already started.');
  if (s.players.length >= 4) no('The war band is full.');
  const p = { id, name: String(name).trim().slice(0, 16) || 'Player', cls: freeClass(s), ai: false, online: true };
  s.players.push(p); s.hostId ??= id; s.rev++;
  return p;
}
export function addAlly(s) {
  const used = new Set(s.players.map((p) => p.name));
  const name = ['Aldric', 'Maud', 'Osric', 'Hilda', 'Wulf'].find((n) => !used.has(n)) || 'Ally';
  const p = addPlayer(s, `ai${Math.random().toString(36).slice(2, 8)}`, name);
  p.ai = true; return p;
}
export function removePlayer(s, id) {
  if (s.phase !== 'lobby') no('The siege has already started.');
  s.players = s.players.filter((p) => p.id !== id); s.rev++;
}
export function setClass(s, id, cls) {
  if (s.phase !== 'lobby') no('Classes are locked once the siege starts.');
  if (!CLASSES[cls]) no('No such class.');
  const p = player(s, id); if (!p) no('No such player.');
  p.cls = cls; s.rev++;
}
export function setRules(s, r) {
  if (s.phase !== 'lobby') no('Settings are locked once the siege starts.');
  if (r.level != null) { if (!Object.hasOwn(LEVELS, r.level)) no('No such difficulty.'); s.rules.level = r.level; }
  if (r.speed != null) { if (![1, 1.5, 2].includes(Number(r.speed))) no('No such speed.'); s.rules.speed = Number(r.speed); }
  s.rev++;
}

export function startGame(s, now) {
  if (s.phase !== 'lobby') no('The siege has already started.');
  if (!s.players.length) no('Nobody is here.');
  Object.assign(s, {
    phase: 'playing', t: 0, last: now, paused: false, stone: 30, food: 30, gold: 24, sh: [1, 1, 1, 1], cl: {}, front: { men: 5 * s.players.length, eng: s.players.length / 4 }, march: [], nextId: 1,
    wall: 0, hp: 0, full: 0, morale: 1, camp: 100, storm: 0, smoke: 0, barrel: true, cancel: true, faith: false, miracle: false,
    attack: null, log: [], breaches: [], dps: { men: 0, eng: 0 }, lossRate: 0, lost: 0, recent: [], result: null,
  });
  for (const p of s.players) {
    s.cl[p.cls] ??= [0, 0, 0];
    Object.assign(p, { men: 0, pts: 0, sk: [], job: null, sentAt: 0, seen: now, away: 0, standin: false, left: false, back: null, quota: 30 / s.players.length, spent: { eng: 0, build: 0 }, stats: { men: 0, eng: 0, built: 0, answers: 0 } });
  }
  raiseWall(s, 0);
  say(s, 'Your vanguard is at the walls. Send them help!', 'good');
  s.rev++;
}

// ---------------- what everything adds up to ----------------

const cap01 = (x) => Math.min(1, x);
export function countOf(s, cls) { return s.players.filter((p) => p.cls === cls).length; }
export function bondsOf(s) { return CLASSES.map((_, i) => countOf(s, i) > 0 && countOf(s, (i + 1) % 8) > 0); }

const cache = new WeakMap();
// recomputed when something changes, and every 5 seconds
function quick(s) {
  const c = cache.get(s);
  if (c && c.rev === s.rev && s.t - c.t < 5) return c.m;
  const m = mods(s); cache.set(s, { rev: s.rev, t: s.t, m }); return m;
}

export function mods(s) {
  const n = s.players.length; const cnt = CLASSES.map((_, i) => countOf(s, i)); const bond = bondsOf(s);
  const B = (c, i) => TUNE.stack[cnt[c]] * (s.cl[c]?.[i] || 0);
  const K = (c, i) => TUNE.stack[s.players.filter((p) => p.cls === c && p.sk.includes(i)).length];
  const kinds = cnt.filter(Boolean).length; const nb = bond.filter(Boolean).length;
  const w = s.wall; const m = { n, bond, K, B };
  m.band = TUNE.few[n] * (1 + 0.07 * (kinds - 1)) * (1 + 0.03 * nb);
  m.atk = (1 + 0.02 * B(0, 1) + 0.03 * B(1, 0) + 0.02 * B(1, 1)) * (bond[0] ? 1.18 : 1) * (1 + 0.035 * K(0, 2)) * (1 + 0.08 * K(1, 0)) * (1 + 0.035 * K(6, 5)) * (1 + 0.2 * K(1, 6))
    * (s.morale > 0.8 ? 1 + 0.25 * K(0, 6) : 1) * (w === 2 || w === 4 ? 1 + 0.15 * K(1, 3) : 1 + 0.08 * K(5, 1));
  m.eng = (1 + 0.14 * B(2, 0) + 0.08 * B(2, 1) + 0.05 * B(2, 2) + 0.02 * B(3, 2) + 0.07 * B(6, 1)) * (bond[1] ? 1.2 : 1) * (bond[2] ? 1.2 : 1)
    * (1 + 0.08 * K(3, 2)) * (1 + 0.15 * K(2, 3)) * (1 + 0.05 * K(6, 4)) * (1 + 0.03 * K(6, 1)) * (s.hp < s.full / 2 ? 1 + 0.1 * K(2, 1) : 1) * (w === 2 ? 1 + 0.4 * K(2, 5) : 1);
  m.arrow = (1 - 0.05 * B(5, 1)) * 0.9 ** K(0, 0) * 0.88 ** K(5, 4) * (s.smoke > s.t ? 0 : 1);
  m.melee = (1 - 0.04 * B(1, 2)) * (1 - 0.02 * B(0, 2)) * 0.92 ** K(1, 1) * 0.8 ** K(1, 4);
  m.hurt = (1 - Math.min(0.45, 0.015 * B(7, 1) + 0.05 * K(7, 1) + 0.03 * K(7, 4))) * (bond[6] ? 0.78 : 1);
  m.fear = [1, 0.66, 0.84, 0.92, 1][n] * (1 - 0.02 * B(7, 0)) * (bond[7] ? 0.7 : 1) * 0.9 ** K(4, 3);
  m.often = (1 - 0.06 * B(5, 2)) * (1 - 0.05 * K(5, 0));
  m.raid = (1 - 0.06 * B(3, 1)) * 0.85 ** K(3, 1);
  m.fever = Math.max(0.05, 1 - 0.1 * B(6, 2)) * Math.max(0.1, 1 - 0.05 * B(7, 2)) * 0.75 ** K(6, 2) * 0.8 ** K(7, 2);
  m.burst = 0.01 * B(6, 0) * (bond[5] ? 2.2 : 1) + 0.04 * K(6, 0) + 0.08 * K(3, 6);
  m.road = Math.max(60, 240 - 12 * B(4, 2) - (bond[3] ? 60 : 0) - 30 * K(4, 2));
  m.engRoad = (K(4, 5) ? m.road : m.road + 60) / (K(2, 0) ? 2 : 1);
  m.wage = (1 - 0.02 * (s.sh[2] - 1)) * (1 - 0.08 * Math.min(2, K(4, 1)));
  m.warn = 60 + (K(5, 0) ? 30 : 0);
  const g = n / 4;
  m.stone = (3 + 5 * s.sh[0]) * g * (1 + 0.06 * B(3, 0)) * (1 + 0.12 * K(3, 0));
  m.food = (4 + 8 * s.sh[1]) * g * (1 + 0.07 * B(4, 0) + 0.03 * B(5, 0)) * (bond[4] ? 1.3 : 1) * (1 + 0.1 * K(4, 0)) * (1 + 0.1 * K(5, 2));
  m.gold = (3 + 6 * s.sh[3]) * g * (1 + 0.04 * B(0, 0) + 0.02 * B(4, 1));
  return m;
}

export function sharedCost(s, i, disc = 1) { return Math.max(1, Math.round(10 * 1.35 ** (s.sh[i] - 1) * s.players.length / 4 * disc)); }
export function classCost(s, cls, i, disc = 1) { return Math.max(1, Math.round(9 * 1.5 ** (s.cl[cls]?.[i] || 0) * disc)); }
export function discount(s, cls = null) {
  const K = (c, i) => TUNE.stack[s.players.filter((p) => p.cls === c && p.sk.includes(i)).length];
  return 0.9 ** K(3, 3) * (cls === 1 ? 1 - 0.2 * cap01(K(1, 2)) : 1);
}
export const jobTime = () => 90;
export const skillCost = (i) => (i === 6 ? 2 : 1);
export const skillOpen = (p, i) => !p.sk.includes(i) && (i < 3 || (i < 6 ? p.sk.includes(i - 3) : [3, 4, 5].filter((k) => p.sk.includes(k)).length >= 2));

function say(s, text, kind = '') { s.log.unshift({ t: Math.floor(s.t), text, kind }); s.log.length = Math.min(s.log.length, 12); }

function raiseWall(s, i) {
  const f = WALLS[i].hp * TUNE.party[s.players.length] * TUNE.hp * Math.sqrt(LEVELS[s.rules.level].diff);
  s.wall = i; s.full = f; const m = mods(s); s.hp = f * (1 - Math.min(0.6, i ? m.burst : 0));
  s.barrel = true; s.cancel = true;
}

// ---------------- time ----------------

export function tick(s, now, rng = Math.random) {
  if (s.phase !== 'playing') return false;
  if (s.paused) { s.last = now; return false; }
  const rev = s.rev;
  // a sleeping laptop shouldn't lose the siege: skip anything over 90 seconds
  if (now - s.last > 90000) s.last = now - 90000;
  presence(s, now);
  const stepMs = 1000 / s.rules.speed;
  while (now - s.last >= stepMs && s.phase === 'playing') { s.last += stepMs; step(s, rng); }
  return s.rev !== rev;
}

function presence(s, now) {
  for (const p of s.players) {
    if (p.ai) continue;
    const idle = (now - p.seen) / 1000; const away = p.left || !p.online || idle > AWAY_AFTER;
    if (away && !p.away) { p.away = now - Math.min(idle, AWAY_AFTER) * 1000; p.awaySent = 0; p.awayPts = p.pts; s.rev++; }
    const st = away && (p.left || idle > (p.online ? STANDIN_IDLE : STANDIN_OFFLINE));
    if (st !== p.standin) { p.standin = st; if (st) say(s, `${p.name} is away, so an AI is standing in.`); s.rev++; }
  }
}
export function hello(s, id, now) {
  const p = player(s, id); if (!p || p.ai) return;
  p.seen = now;
  if (s.phase === 'playing' && p.away) {
    const secs = Math.round((now - p.away) / 1000);
    if (secs >= AWAY_AFTER) p.back = { secs, sent: Math.floor(p.awaySent), standin: p.standin };
    p.away = 0; p.standin = false; p.left = false; s.rev++;
  }
}
export function pause(s, now) { if (s.phase !== 'playing' || s.paused) return; tick(s, now); s.paused = true; s.pausedAt = now; s.rev++; }
export function resume(s, now) { if (!s.paused) return; const gap = now - s.pausedAt; for (const p of s.players) { p.seen += gap; if (p.away) p.away += gap; } s.paused = false; s.last = now; s.rev++; }
// after the host reopens a saved game
export function reopen(s, now, savedAt) { if (s.paused) { s.pausedAt += now - savedAt; }  const gap = now - savedAt; for (const p of s.players) { if (p.seen) p.seen += gap; if (p.away) p.away += gap; } s.last = now; s.rev++; }

function sendOff(s, p, men, eng, m) {
  if (men > 0) { s.march.push({ id: s.nextId++, by: p.id, men, eng: 0, from: s.t, at: s.t + m.road }); p.stats.men += men; }
  if (eng > 0) { s.march.push({ id: s.nextId++, by: p.id, men: 0, eng, from: s.t, at: s.t + m.engRoad }); p.stats.eng += eng; }
}

function step(s, rng) {
  s.t += 1; const L = LEVELS[s.rules.level].diff; const m = quick(s); const { K, n } = m; const t = s.t;
  // research points
  if (t % 1200 === 0) { for (const p of s.players) p.pts++; s.rev++; }
  // stores, then hiring: food and gold turn into men waiting in each player's camp
  s.stone += m.stone / 60; const here = s.players.filter((p) => !p.away || p.standin); for (const p of here) p.quota += m.stone / 60 / here.length; s.food += m.food / 60; s.gold += m.gold / 60;
  // spare food is traded for gold, three for one
  const spare = Math.min(Math.max(0, s.food - 30), m.food / 60);
  if (s.gold < 5 && spare > 0) { s.food -= spare; s.gold += spare / 3; }
  const loan = K(4, 4) ? 100 * n / 4 : 0;
  let hire = Math.max(0, Math.min(s.food / (2 * m.wage), (s.gold + loan) / (1.5 * m.wage)));
  const room = s.players.filter((p) => p.men < CAMP_CAP);
  if (room.length && hire > 0) {
    // stores fill evenly, so one full camp doesn't stop the others
    const bonus = (1 + 0.1 * K(0, 4)); const each = Math.min(hire / room.length, 0.5);
    for (const p of room) { const a = Math.min(each, (CAMP_CAP - p.men) / bonus); p.men += a * bonus; s.food -= a * 2 * m.wage; s.gold -= a * 1.5 * m.wage; }
  }
  // building jobs
  for (const p of s.players) if (p.job && p.job.at <= t) {
    const { kind, i } = p.job;
    if (kind === 'sh') { s.sh[i]++; say(s, `${p.name} raised the ${SHARED[i].name} to level ${s.sh[i]}.`); } else { s.cl[p.cls][i]++; say(s, `${p.name} raised the ${CLASSES[p.cls].b[i].name} to level ${s.cl[p.cls][i]}.`); }
    p.job = null; p.stats.built++; s.rev++;
  }
  // standing order: at least one man a minute from everyone, even with empty stores
  for (const p of s.players) if (t - p.sentAt >= 60) { p.sentAt = t; p.men = Math.max(0, p.men - 1); sendOff(s, p, 1, 0, m); if (p.away) p.awaySent++; }
  // arrivals
  const f = s.front;
  for (const g of s.march) if (g.at <= t) {
    f.men += g.men * (1 + 0.2 * K(4, 6)); f.eng += g.eng;
    s.morale = Math.min(1, s.morale + 0.05 * K(0, 5) * g.men / 50 * 0.3);
  }
  if (s.march.some((g) => g.at <= t)) { s.march = s.march.filter((g) => g.at > t); s.rev++; }
  s.morale += 0.0015 * K(7, 0) / 60;
  attacks(s, m, rng, L);
  if (s.phase === 'playing') fight(s, m, rng, L);
  if (s.phase === 'playing' && t >= LIMIT) finish(s, false, 'time');
}

// Rubber band: villagers rally to an army that falls behind, and the king calls up guards against one that races ahead.
const PAR = [0, 17, 50, 68, 89, 101];
export function rally(s) {
  const done = PAR[s.wall] + (1 - Math.max(0, s.hp) / s.full) * (PAR[s.wall + 1] - PAR[s.wall]);
  return Math.max(0.6, Math.min(1.7, 1 + (s.t / 60 - done) * TUNE.band));
}

function fight(s, m, rng, L) {
  const { K, n } = m; const W = WALLS[s.wall]; const f = s.front;
  // fortune drifts over about ten minutes, so no siege is a foregone conclusion
  s.tide ??= 0; if (s.t % 60 === 1) s.tide = s.tide * 0.9 + (rng() + rng() + rng() - 1.5) * TUNE.swing;
  s.luck = Math.exp(s.tide);
  // only so many can reach the wall: past 40 a player, extra men count for less
  const room = 40 * n; const men = f.men <= room ? f.men : room * (f.men / room) ** TUNE.crowd;
  s.dps = { men: 0, eng: 0 }; s.lossRate = 0;
  if (f.men >= 0.5) {
    const engines = f.eng + (K(2, 6) ? 5 * K(2, 6) * n / 4 : 0);
    const wet = s.storm > s.t ? 1 - 0.65 * s.stormHit * (1 - 0.5 * cap01(K(2, 2))) : 1;
    const back = s.fallback > s.t ? 0.6 : 1; const help = rally(s);
    const all = m.band * s.luck * (0.55 + 0.45 * s.morale) * back * help * (s.skill || 1);
    s.dps = { men: W.men * men * m.atk * 0.052 * all, eng: W.eng * engines * m.eng * wet * 0.105 * all };
    const x = W.arrow * m.arrow + W.melee * m.melee;
    let loss = (1.55 * L * TUNE.loss * (0.21 + 0.28 * s.wall) * 4 * TUNE.party[n] * x * Math.min(1, 0.25 + f.men / (22 * n)) + 0.035 * f.men * x) / m.band * m.hurt * back / help;
    if (f.men <= 20) loss *= 1 - 0.5 * cap01(K(0, 3));
    loss = Math.min(loss, f.men * 6);
    s.lossRate = loss;
    const share = loss / (f.men + 1); loss /= 60; f.men = Math.max(0, f.men - loss); s.lost += loss; s.gold += loss * Math.min(1.5, K(1, 5));
    if (s.t % 60 === 0) { s.recent.unshift(s.lossRate); s.recent.length = Math.min(5, s.recent.length); }
    f.eng *= 0.985 ** (1 / 60);
    s.morale -= ((0.008 + 0.085 * Math.min(0.19, share)) * m.fear * Math.sqrt(L * TUNE.loss) / help - 0.006) * (s.morale < 0.4 ? 0.3 + 1.75 * s.morale : 1) / 60;
    if (K(7, 6) && !s.miracle && s.wall >= 3) { s.miracle = true; const back2 = 0.5 * s.recent.reduce((a, b) => a + b, 0); f.men += back2; say(s, `Miracle! ${Math.round(back2)} of the fallen stand up again.`, 'good'); s.rev++; }
    s.hp -= (s.dps.men + s.dps.eng) / 60;
  } else s.morale -= 0.008 * m.fear / 60;
  if (s.barrel && K(6, 6) && s.hp < s.full * 0.7) { s.barrel = false; s.hp -= 0.1 * s.full * Math.min(1.5, K(6, 6)); say(s, 'The Dragon Barrel goes up under the wall!', 'good'); s.rev++; }
  if (!K(3, 5)) s.hp += 0.0025 * s.full / 60;
  s.hp = Math.min(s.full, s.hp); s.morale = Math.min(1, s.morale);
  if (s.hp <= 0) breach(s, m);
  else if (s.morale <= 0) {
    if (K(7, 3) && !s.faith) { s.faith = true; s.morale = 0.15; say(s, 'Unbroken Faith: the army holds!', 'good'); s.rev++; } else finish(s, false, 'morale');
  }
}

function breach(s, m) {
  const name = WALLS[s.wall].name; s.breaches.push(Math.floor(s.t)); s.rev++;
  for (const p of s.players) p.pts++;
  s.gold += 60 * m.K(0, 1) * m.n / 4; s.morale = Math.min(1, s.morale + 0.22);
  if (s.wall === 4) { finish(s, true, 'king'); return; }
  s.front.men *= 0.93; if (!m.K(2, 4)) s.front.eng *= 0.8;
  if (m.K(6, 3)) s.smoke = s.t + 60;
  say(s, `${name} has fallen!`, 'good');
  raiseWall(s, s.wall + 1);
}

function finish(s, win, why) { s.phase = 'over'; s.result = { win, why, t: Math.floor(s.t), wall: s.wall }; s.attack = null; s.hp = Math.max(0, s.hp); s.rev++; }

// ---------------- the castle strikes back ----------------

function attacks(s, m, rng, L) {
  const a = s.attack;
  if (a) { if (s.t >= a.at) { s.attack = null; land(s, a, m, rng, L); s.rev++; } return; }
  if (s.t < 180 || rng() >= 0.14 * m.often / 60) return;
  if (m.K(5, 6) && s.cancel) { s.cancel = false; say(s, 'Your Ghost Scout stopped a castle attack before it began.', 'good'); s.rev++; return; }
  let x = rng() * 100; let kind = 'raid';
  for (const [k, v] of Object.entries(ATTACKS)) { if (x < v.weight) { kind = k; break; } x -= v.weight; }
  s.attack = { kind, at: s.t + m.warn, from: s.t, answers: [] }; s.rev++;
}

function land(s, a, m, rng, L) {
  const { K, n } = m; const f = s.front; const hit = 1.3 * (1 - 0.75 * a.answers.length / n); // everyone answering cuts it to a third
  const lvl = hit > 0.9 ? 'bad' : ''; const good = a.answers.length === n;
  const men0 = f.men;
  if (a.kind === 'raid') {
    const dmg = (10 + 15 * rng()) * Math.sqrt(L * TUNE.loss) * (0.4 + 0.15 * n) * m.raid * hit;
    s.camp = Math.max(0, s.camp - dmg); if (!K(7, 5)) s.morale -= 0.03 * m.fear * hit;
    if (K(3, 4)) s.hp -= 0.045 * s.full;
    say(s, good ? `Night raid beaten off. Camp damage: ${Math.round(dmg)}%.` : `Night raid! The camp took ${Math.round(dmg)}% damage.`, good ? '' : 'bad');
    if (s.camp <= 0) finish(s, false, 'camp');
  } else if (a.kind === 'fever') {
    f.men *= Math.max(0.4, 1 - (0.22 * rng() + 0.03) * m.fever * hit); s.morale -= 0.05 * m.fear * hit;
    say(s, `Camp fever took ${Math.round(men0 - f.men)} men.`, lvl);
  } else if (a.kind === 'supply') {
    if (K(5, 5)) say(s, 'A supply raid came away with nothing.');
    else {
      // stores are usually spent on men at once, so raiders also take men waiting in camp
      const take = Math.min(0.9, 0.45 * hit); s.food *= 1 - take; if (s.gold > 0) s.gold *= 1 - take; s.stone *= 1 - take * 0.4; let lost = 0;
      for (const p of s.players) { const k = p.men * take * 0.6; p.men -= k; lost += k; }
      say(s, `Supply raid! ${Math.round(lost)} waiting men and ${Math.round(take * 100)}% of your stores lost.`, lvl);
    }
  } else if (a.kind === 'storm') { s.storm = s.t + 240; s.stormHit = Math.min(1, hit); say(s, 'A storm breaks. Engines are slowed for 4 minutes.', lvl); } else {
    const h = hit * (1 - 0.5 * cap01(K(5, 3))); f.men *= 1 - 0.14 * h; f.eng *= 1 - 0.15 * h; s.morale -= 0.05 * m.fear * h;
    if (a.answers.length) s.fallback = s.t + 20;
    say(s, `Boiling oil! ${Math.round(men0 - f.men)} men lost.`, lvl);
  }
}

// ---------------- what players can do ----------------

export function apply(s, a, id, now) {
  if (s.phase !== 'playing') no('The siege is not running.');
  const p = player(s, id); if (!p) no('You are not in this siege.');
  if (now != null) hello(s, id, now);
  if (a.type === 'here') return;
  if (a.type === 'seenBack') { p.back = null; s.rev++; return; }
  if (s.paused) no('The siege is paused.');
  const i = Number(a.i);
  switch (a.type) {
    case 'send': {
      const k = a.n === 'all' ? Math.floor(p.men) : Math.floor(Number(a.n));
      if (!(k >= 1)) no('No men are ready yet.');
      if (k > Math.floor(p.men)) no(`Only ${Math.floor(p.men)} men are ready.`);
      p.men -= k; p.sentAt = s.t; p.back = null; sendOff(s, p, k, 0, mods(s)); break;
    }
    case 'engine': {
      const k = Math.min(10, Math.max(1, Math.floor(Number(a.n) || 1)));
      if (s.stone < ENGINE_COST * k) no('Not enough stone.');
      s.stone -= ENGINE_COST * k; p.spent.eng += ENGINE_COST * k; sendOff(s, p, 0, k, mods(s)); break;
    }
    case 'shared': case 'class': {
      const sh = a.type === 'shared';
      if (!(sh ? SHARED[i] : CLASSES[p.cls].b[i])) no('No such building.');
      if (p.job) no('You can only raise one building at a time.');
      const lvl = sh ? s.sh[i] : s.cl[p.cls][i];
      if (lvl >= (sh ? SHARED_MAX : CLASS_MAX)) no('It is fully upgraded.');
      if (s.players.some((q) => q.job && q.job.kind === (sh ? 'sh' : 'cl') && q.job.i === i && (sh || q.cls === p.cls))) no('Someone is already working on it.');
      const c = sh ? sharedCost(s, i, discount(s)) : classCost(s, p.cls, i, discount(s, p.cls));
      if (s.stone < c) no('Not enough stone.');
      s.stone -= c; p.spent.build += c; p.job = { kind: sh ? 'sh' : 'cl', i, from: s.t, at: s.t + jobTime() }; break;
    }
    case 'learn': {
      if (!CLASSES[p.cls].tree[i]) no('No such skill.');
      if (!skillOpen(p, i)) no('That skill isn’t open yet.');
      if (p.pts < skillCost(i)) no('Not enough research points.');
      p.pts -= skillCost(i); p.sk.push(i); say(s, `${p.name} learned ${CLASSES[p.cls].tree[i].name}.`); break;
    }
    case 'answer':
      if (!s.attack) no('The danger has passed.');
      if (s.attack.answers.includes(id)) return;
      s.attack.answers.push(id); p.stats.answers++; break;
    default: no('Unknown order.');
  }
  s.rev++;
}

export function leave(s, id) { const p = player(s, id); if (p && s.phase === 'playing') { p.left = true; p.online = false; s.rev++; } }

// a latecomer takes over an AI ally mid-siege
export function takeSeat(s, id, name, now) {
  const p = player(s, id); if (!p?.ai) no('That seat is taken.');
  Object.assign(p, { ai: false, online: true, name: String(name).trim().slice(0, 16) || 'Player', seen: now, away: 0, standin: false, left: false, back: null });
  say(s, `${p.name} joins the siege.`, 'good'); s.rev++;
}
