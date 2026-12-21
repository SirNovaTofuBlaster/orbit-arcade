// Run: node test/sim.mjs
// Plays many random 2–4 player games and checks the rules hold, plus a few targeted cases.
import assert from 'node:assert/strict';
import * as E from '../orbit-estates/js/engine.js';
import { TILES, OWNABLE, SETS } from '../orbit-estates/js/board.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

function makeGame(n, rng, rules = {}) {
  const s = E.newLobby('host');
  for (let i = 0; i < n; i++) E.addPlayer(s, `p${i}`, `P${i}`);
  Object.assign(s.rules, rules);
  E.startGame(s, rng);
  return s;
}

function check(s) {
  for (const i of OWNABLE) {
    const pr = s.props[i];
    assert.ok(pr.level >= 0 && pr.level <= 5, 'level range');
    if (pr.owner) {
      const o = E.player(s, pr.owner);
      assert.ok(o && !o.bankrupt, `${TILES[i].name} owned by missing/bankrupt player`);
    } else assert.equal(pr.level, 0);
    if (pr.mortgaged) assert.equal(pr.level, 0);
  }
  for (const set of Object.keys(SETS)) {
    const lv = SETS[set].map((i) => s.props[i].level);
    if (Math.max(...lv) > 0) {
      assert.ok(Math.max(...lv) - Math.min(...lv) <= 1, `uneven build in ${set}: ${lv}`);
      assert.ok(E.ownsSet(s, s.props[SETS[set][0]].owner, set), 'built without full set');
    }
  }
  for (const p of s.players) {
    assert.ok(p.pos >= 0 && p.pos < 40);
    if (p.bankrupt) assert.equal(p.cash, 0);
    assert.ok(Number.isFinite(p.cash));
  }
  assert.ok(s.jackpot >= 0);
}

function tryAct(s, a, pid, rng, now) {
  try { E.apply(s, a, pid, rng, now); return true; } catch (e) {
    if (e instanceof E.RuleError) return false;
    throw e;
  }
}

function botTurn(s, rng, now) {
  // every bot may poke at assets or trades
  for (const p of s.players.filter((x) => !x.bankrupt)) {
    if (rng() < 0.3) {
      const mine = OWNABLE.filter((i) => s.props[i].owner === p.id);
      const i = mine[Math.floor(rng() * mine.length)];
      if (i !== undefined) {
        const t = ['build', 'build', 'sell', 'mortgage', 'unmortgage'][Math.floor(rng() * 5)];
        tryAct(s, { type: t, tile: i }, p.id, rng, now);
      }
    }
    if (rng() < 0.05) {
      const others = s.players.filter((x) => !x.bankrupt && x.id !== p.id);
      const o = others[Math.floor(rng() * others.length)];
      if (o) {
        const mine = OWNABLE.filter((i) => s.props[i].owner === p.id);
        const theirs = OWNABLE.filter((i) => s.props[i].owner === o.id);
        tryAct(s, { type: 'proposeTrade', to: o.id, give: { props: mine.slice(0, 1), cash: 0 }, get: { props: theirs.slice(0, 1), cash: Math.floor(rng() * 50) } }, p.id, rng, now);
      }
    }
    for (const tr of s.trades.filter((t) => t.status === 'open' && t.to === p.id)) {
      tryAct(s, { type: 'respondTrade', id: tr.id, accept: rng() < 0.5 }, p.id, rng, now);
    }
  }
  if (s.phase !== 'playing') return;
  if (s.auction) {
    for (const p of s.players.filter((x) => !x.bankrupt)) {
      if (rng() < 0.5) tryAct(s, { type: 'bid', amount: s.auction ? s.auction.high + 10 : 0 }, p.id, rng, now);
      else tryAct(s, { type: 'auctionOut' }, p.id, rng, now);
      if (!s.auction) break;
    }
    tryAct(s, { type: 'auctionTick' }, 'host-system', rng, now + 60000);
    return;
  }
  const cur = E.currentPlayer(s);
  if (cur.inJail && !s.turn.rolled && rng() < 0.3) tryAct(s, { type: cur.passes ? 'usePass' : 'payFine' }, cur.id, rng, now);
  if (s.turn.pending?.type === 'buy') {
    if (!(rng() < 0.7 && tryAct(s, { type: 'buy' }, cur.id, rng, now))) tryAct(s, { type: 'decline' }, cur.id, rng, now);
    return;
  }
  if (cur.cash < 0) {
    const mine = OWNABLE.filter((i) => s.props[i].owner === cur.id);
    let fixed = false;
    for (const i of mine) if (tryAct(s, { type: 'sell', tile: i }, cur.id, rng, now)) { fixed = true; break; }
    if (!fixed) for (const i of mine) if (tryAct(s, { type: 'mortgage', tile: i }, cur.id, rng, now)) { fixed = true; break; }
    if (!fixed) tryAct(s, { type: 'bankrupt' }, cur.id, rng, now);
    return;
  }
  if (!tryAct(s, { type: 'roll' }, cur.id, rng, now)) tryAct(s, { type: 'endTurn' }, cur.id, rng, now);
}

// ---- random games ----
let finished = 0; let steps = 0;
const GAMES = 400;
for (let g = 0; g < GAMES; g++) {
  const rng = seeded(g + 1);
  const n = 2 + (g % 3);
  const s = makeGame(n, rng, { jackpot: g % 2 === 0, doubleLaunch: g % 3 === 0, auctions: g % 4 !== 0 });
  let now = 1e12;
  for (let k = 0; k < 3000 && s.phase === 'playing'; k++) {
    botTurn(s, rng, now); now += 1000; steps++;
    check(s);
    // a turn must never be stuck: the current player always has something legal to do
    if (s.phase === 'playing' && !s.auction) {
      const st = E.turnStatus(s);
      assert.ok(st.canRoll || st.canEnd || st.blocked, 'stuck turn');
    }
    if (k % 200 === 0) JSON.parse(JSON.stringify(s)); // must stay serialisable
  }
  if (s.phase === 'over') finished++;
}
console.log(`random games: ${GAMES}, finished with a winner: ${finished}, steps: ${steps}`);

// ---- targeted cases ----
{
  const s = makeGame(2, seeded(5));
  s.turn.current = 0; const [a, b] = s.players;
  s.props[1].owner = a.id; s.props[3].owner = a.id;
  assert.equal(E.rentFor(s, 1), 4, 'full set doubles base rent');
  s.props[3].owner = b.id;
  assert.equal(E.rentFor(s, 1), 2);
  s.props[5].owner = a.id; s.props[15].owner = a.id; s.props[25].owner = a.id;
  assert.equal(E.rentFor(s, 5), 100, 'three docks');
  s.props[12].owner = a.id; s.props[28].owner = a.id;
  assert.equal(E.rentFor(s, 12, 8), 80, 'both utilities x10');
  console.log('rent: ok');
}
{
  const s = makeGame(2, seeded(9));
  s.turn.current = 0; const [a] = s.players;
  s.props[1].owner = a.id; s.props[3].owner = a.id;
  E.apply(s, { type: 'build', tile: 1 }, a.id);
  assert.throws(() => E.apply(s, { type: 'build', tile: 1 }, a.id), /evenly/);
  E.apply(s, { type: 'build', tile: 3 }, a.id);
  assert.throws(() => E.apply(s, { type: 'mortgage', tile: 1 }, a.id), /domes/);
  assert.equal(a.cash, 1500 - 100);
  console.log('building: ok');
}
{
  // jail: three failed rolls then forced fine
  const s = makeGame(2, seeded(3));
  s.turn.current = 0; const [a] = s.players;
  a.pos = 10; a.inJail = true;
  let rolls = 0; const noDoubles = (() => { const seq = [0.0, 0.5]; let i = 0; return () => seq[i++ % 2]; })();
  for (let k = 0; k < 2; k++) {
    E.apply(s, { type: 'roll' }, a.id, noDoubles); rolls++;
    assert.ok(a.inJail);
    s.turn = { ...s.turn, rolled: false };
  }
  E.apply(s, { type: 'roll' }, a.id, noDoubles);
  assert.ok(!a.inJail, 'released after third try');
  assert.ok(a.cash <= 1500 - 50 + 400);
  console.log('airlock: ok');
}
{
  // trade + bankruptcy to creditor
  const s = makeGame(3, seeded(4));
  const [a, b] = s.players;
  s.props[6].owner = a.id; s.props[11].owner = b.id;
  E.apply(s, { type: 'proposeTrade', to: b.id, give: { props: [6], cash: 50 }, get: { props: [11], cash: 0 } }, a.id);
  const id = s.trades[0].id;
  assert.throws(() => E.apply(s, { type: 'respondTrade', id, accept: true }, a.id), /No such/);
  E.apply(s, { type: 'respondTrade', id, accept: true }, b.id);
  assert.equal(s.props[6].owner, b.id); assert.equal(s.props[11].owner, a.id);
  assert.equal(a.cash, 1450); assert.equal(b.cash, 1550);
  a.cash = -100; a.debtTo = b.id;
  E.apply(s, { type: 'bankrupt' }, a.id);
  assert.ok(a.bankrupt); assert.equal(s.props[11].owner, b.id);
  assert.equal(b.cash, 1450, 'creditor loses the unpaid part');
  console.log('trade + bankruptcy: ok');
}
{
  // auction flow
  const s = makeGame(3, seeded(8));
  const cur = E.currentPlayer(s);
  s.turn.pending = { type: 'buy', tile: 24 }; s.turn.rolled = true;
  E.apply(s, { type: 'decline' }, cur.id, Math.random, 0);
  const [x, y, z] = s.players;
  E.apply(s, { type: 'bid', amount: 100 }, x.id, Math.random, 1000);
  E.apply(s, { type: 'bid', amount: 150 }, y.id, Math.random, 2000);
  assert.throws(() => E.apply(s, { type: 'bid', amount: 120 }, z.id, Math.random, 3000), /more than/);
  assert.throws(() => E.apply(s, { type: 'endTurn' }, cur.id), /auction/);
  E.apply(s, { type: 'auctionTick' }, 'host-system', Math.random, 5000);
  assert.ok(s.auction, 'timer not up yet');
  E.apply(s, { type: 'auctionTick' }, 'host-system', Math.random, 13000);
  assert.equal(s.props[24].owner, y.id);
  assert.equal(y.cash, 1350);
  console.log('auction: ok');
}
{
  // double money for landing exactly on Launch
  const s = makeGame(2, seeded(2), { doubleLaunch: true });
  s.turn.current = 0; const [a] = s.players; a.pos = 33;
  // roll 3+4 = 7 → lands on 0
  const seq = [2.5 / 6, 3.5 / 6]; let i = 0;
  E.apply(s, { type: 'roll' }, a.id, () => seq[i++]);
  assert.equal(a.pos, 0); assert.equal(a.cash, 1900);
  console.log('double on Launch: ok');
}
console.log('ALL TESTS PASSED');
