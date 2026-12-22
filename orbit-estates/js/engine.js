// Orbit Estates rules engine. Pure functions over a JSON state object.
// The host runs every action through apply(); clients only render state.

import {
  TILES, SETS, DOCKS, UTILITIES, AIRLOCK, JAIL_FINE, OWNABLE,
  SIGNAL_CARDS, CARGO_CARDS, PLAYER_COLORS, BADGE_KEYS,
} from './board.js';

export const DEFAULT_RULES = { jackpot: true, doubleLaunch: true, auctions: true, startCash: 1500 };
export const AUCTION_SECONDS = 10;
const LOG_MAX = 40;

export class RuleError extends Error {}
const fail = (msg) => { throw new RuleError(msg); };

// ---------- setup ----------

export function newLobby(hostName) {
  return {
    v: 1,
    phase: 'lobby',
    rules: { ...DEFAULT_RULES },
    players: [],
    props: {},
    turn: null,
    auction: null,
    trades: [],
    decks: null,
    jackpot: 0,
    log: [],
    lastCard: null,
    lastRoll: null,
    winner: null,
    nextTradeId: 1,
    hostId: null,
    hostName,
  };
}

export function addPlayer(state, id, name) {
  if (state.phase !== 'lobby') fail('The game has already started.');
  if (state.players.length >= 4) fail('The room is full (4 players).');
  const used = new Set(state.players.map((p) => p.color));
  const color = PLAYER_COLORS.find((c) => !used.has(c));
  const usedB = new Set(state.players.map((p) => p.badge));
  const badge = BADGE_KEYS.find((k) => !usedB.has(k));
  let clean = String(name || '').trim().slice(0, 16) || 'Player';
  const names = new Set(state.players.map((p) => p.name.toLowerCase()));
  let n = 2; const base = clean;
  while (names.has(clean.toLowerCase())) clean = `${base} ${n++}`;
  state.players.push({
    id, name: clean, color, badge, cash: 0, pos: 0, inJail: false, jailTurns: 0,
    passes: 0, bankrupt: false, online: true, debtTo: null,
  });
  if (!state.hostId) state.hostId = id;
  return state;
}

export function setLook(state, id, { badge, color } = {}) {
  if (state.phase !== 'lobby') fail('You can only change your badge in the lobby.');
  const p = player(state, id); if (!p) fail('Unknown player.');
  if (badge !== undefined) {
    if (!BADGE_KEYS.includes(badge)) fail('Unknown badge.');
    if (state.players.some((o) => o.id !== id && o.badge === badge)) fail('Someone else has that badge.');
    p.badge = badge;
  }
  if (color !== undefined) {
    if (!PLAYER_COLORS.includes(color)) fail('Unknown colour.');
    if (state.players.some((o) => o.id !== id && o.color === color)) fail('Someone else has that colour.');
    p.color = color;
  }
  return state;
}

export function removePlayer(state, id) {
  if (state.phase !== 'lobby') return state;
  state.players = state.players.filter((p) => p.id !== id);
  return state;
}

function shuffled(n, rng) {
  const a = [...Array(n).keys()];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startGame(state, rng = Math.random) {
  if (state.phase !== 'lobby') fail('The game has already started.');
  if (state.players.length < 2) fail('You need at least 2 players.');
  state.phase = 'playing';
  for (const p of state.players) {
    Object.assign(p, { cash: state.rules.startCash, pos: 0, inJail: false, jailTurns: 0, passes: 0, bankrupt: false, debtTo: null });
  }
  state.props = {};
  for (const i of OWNABLE) state.props[i] = { owner: null, level: 0, mortgaged: false };
  state.decks = { signal: shuffled(SIGNAL_CARDS.length, rng), cargo: shuffled(CARGO_CARDS.length, rng) };
  state.jackpot = 0;
  state.trades = [];
  state.auction = null;
  state.winner = null;
  state.lastCard = null;
  state.lastRoll = null;
  state.log = [];
  const first = Math.floor(rng() * state.players.length);
  state.turn = freshTurn(first);
  log(state, `The game begins. ${state.players[first].name} goes first.`);
  return state;
}

function freshTurn(current) {
  return { current, rolled: false, canRollAgain: false, doubles: 0, pending: null, round: 1 };
}

// ---------- helpers ----------

export const player = (s, id) => s.players.find((p) => p.id === id);
export const currentPlayer = (s) => s.players[s.turn.current];
const name = (p) => p.name;
const money = (n) => `₵${n}`;

function log(state, text) {
  state.log.unshift({ t: Date.now(), text });
  if (state.log.length > LOG_MAX) state.log.length = LOG_MAX;
}

export function ownsSet(state, ownerId, set) {
  return SETS[set].every((i) => state.props[i].owner === ownerId);
}

export function setHasBuildings(state, set) {
  return SETS[set].some((i) => state.props[i].level > 0);
}

export function rentFor(state, i, diceTotal = 7) {
  const t = TILES[i]; const pr = state.props[i];
  if (!pr || !pr.owner || pr.mortgaged) return 0;
  if (t.type === 'property') {
    if (pr.level > 0) return t.rent[pr.level];
    return ownsSet(state, pr.owner, t.set) ? t.rent[0] * 2 : t.rent[0];
  }
  if (t.type === 'dock') {
    const n = DOCKS.filter((d) => state.props[d].owner === pr.owner).length;
    return 25 * 2 ** (n - 1);
  }
  if (t.type === 'utility') {
    const n = UTILITIES.filter((u) => state.props[u].owner === pr.owner).length;
    return diceTotal * (n === 2 ? 10 : 4);
  }
  return 0;
}

export function netWorth(state, p) {
  let w = p.cash;
  for (const i of OWNABLE) {
    const pr = state.props[i];
    if (pr.owner !== p.id) continue;
    const t = TILES[i];
    w += pr.mortgaged ? 0 : t.price / 2;
    if (t.build) w += (pr.level * t.build) / 2;
  }
  return w;
}

function pay(state, from, amount, to, reason) {
  // to: player object, 'bank' or 'jackpot'
  from.cash -= amount;
  if (to === 'jackpot') {
    if (state.rules.jackpot) state.jackpot += amount;
  } else if (to && to !== 'bank') {
    to.cash += amount;
  }
  if (from.cash < 0 && !from.debtTo) from.debtTo = to && to !== 'bank' && to !== 'jackpot' ? to.id : 'bank';
  if (reason) log(state, reason);
}

function settleDebt(p) {
  if (p.cash >= 0) p.debtTo = null;
}

const alive = (s) => s.players.filter((p) => !p.bankrupt);

// ---------- action validation (shared with the UI) ----------

export function canBuild(state, pid, i) {
  const t = TILES[i]; const pr = state.props[i];
  if (state.phase !== 'playing') return 'The game is not running.';
  if (t.type !== 'property') return 'Only properties take domes.';
  if (pr.owner !== pid) return "You don't own this.";
  if (currentPlayer(state).id !== pid) return 'You can only build on your turn.';
  if (!ownsSet(state, pid, t.set)) return 'You need the whole colour set first.';
  if (SETS[t.set].some((j) => state.props[j].mortgaged)) return 'Pay off the mortgages in this set first.';
  if (pr.level >= 5) return 'Already has a tower.';
  const min = Math.min(...SETS[t.set].map((j) => state.props[j].level));
  if (pr.level > min) return 'Build evenly across the set.';
  if (player(state, pid).cash < t.build) return `You need ${money(t.build)}.`;
  return null;
}

export function canSell(state, pid, i) {
  const t = TILES[i]; const pr = state.props[i];
  if (state.phase !== 'playing') return 'The game is not running.';
  if (t.type !== 'property' || pr.owner !== pid) return "You don't own this.";
  if (pr.level === 0) return 'Nothing to sell here.';
  const max = Math.max(...SETS[t.set].map((j) => state.props[j].level));
  if (pr.level < max) return 'Sell evenly across the set.';
  return null;
}

export function canMortgage(state, pid, i) {
  const t = TILES[i]; const pr = state.props[i];
  if (state.phase !== 'playing') return 'The game is not running.';
  if (!pr || pr.owner !== pid) return "You don't own this.";
  if (pr.mortgaged) return 'Already mortgaged.';
  if (t.set && setHasBuildings(state, t.set)) return 'Sell the domes in this set first.';
  return null;
}

export function canUnmortgage(state, pid, i) {
  const pr = state.props[i];
  if (state.phase !== 'playing') return 'The game is not running.';
  if (!pr || pr.owner !== pid) return "You don't own this.";
  if (!pr.mortgaged) return 'Not mortgaged.';
  if (player(state, pid).cash < unmortgageCost(i)) return `You need ${money(unmortgageCost(i))}.`;
  return null;
}

export const unmortgageCost = (i) => Math.ceil((TILES[i].price / 2) * 1.1);

export function tradeProblem(state, trade) {
  const a = player(state, trade.from); const b = player(state, trade.to);
  if (!a || !b || a.bankrupt || b.bankrupt) return 'That player is no longer in the game.';
  if (a.id === b.id) return "You can't trade with yourself.";
  for (const [p, side] of [[a, trade.give], [b, trade.get]]) {
    if (!Number.isInteger(side.cash) || side.cash < 0) return 'Cash amounts must be whole numbers.';
    if (side.cash > Math.max(0, p.cash)) return `${p.name} doesn't have ${money(side.cash)}.`;
    for (const i of side.props) {
      const pr = state.props[i];
      if (!pr || pr.owner !== p.id) return `${p.name} no longer owns ${TILES[i]?.name}.`;
      if (TILES[i].set && setHasBuildings(state, TILES[i].set)) return `${TILES[i].name}'s set has domes on it; sell them first.`;
    }
  }
  if (!trade.give.props.length && !trade.get.props.length && !trade.give.cash && !trade.get.cash) return 'The trade is empty.';
  return null;
}

// What the current player is allowed to do with the dice right now.
export function turnStatus(state) {
  const p = currentPlayer(state); const t = state.turn;
  if (state.auction) return { blocked: 'auction' };
  if (t.pending?.type === 'buy') return { blocked: 'buy' };
  if (p.cash < 0) return { blocked: 'debt' };
  if (!t.rolled || t.canRollAgain) return { canRoll: true, inJail: p.inJail && !t.rolled };
  return { canEnd: true };
}

// ---------- the action dispatcher ----------

export function apply(state, action, actorId, rng = Math.random, now = Date.now()) {
  const a = action || {};
  if (state.phase === 'over' && a.type !== 'chat') fail('The game is over.');
  if (state.phase !== 'playing') fail('The game is not running.');
  const me = player(state, actorId);
  if (!me && actorId !== 'host-system') fail('Unknown player.');
  if (me?.bankrupt) fail("You're out of the game.");
  const myTurn = me && currentPlayer(state).id === me.id;

  switch (a.type) {
    case 'roll': {
      if (!myTurn) fail("It's not your turn.");
      const st = turnStatus(state);
      if (!st.canRoll) fail(st.blocked === 'debt' ? 'Raise money before rolling.' : "You can't roll right now.");
      doRoll(state, me, rng);
      break;
    }
    case 'payFine': {
      if (!myTurn || !me.inJail || state.turn.rolled) fail("You can't pay the fine now.");
      if (me.cash < JAIL_FINE) fail(`You need ${money(JAIL_FINE)}.`);
      pay(state, me, JAIL_FINE, 'jackpot', `${name(me)} paid ${money(JAIL_FINE)} to leave the Airlock.`);
      me.inJail = false; me.jailTurns = 0;
      break;
    }
    case 'usePass': {
      if (!myTurn || !me.inJail || state.turn.rolled) fail("You can't use a pass now.");
      if (me.passes < 1) fail("You don't have an override pass.");
      me.passes -= 1; me.inJail = false; me.jailTurns = 0;
      const held = state.decks.held?.shift();
      if (held) state.decks[held.deck].push(held.idx);
      log(state, `${name(me)} used an Airlock override pass.`);
      break;
    }
    case 'buy': {
      const pend = state.turn.pending;
      if (!myTurn || pend?.type !== 'buy') fail('Nothing to buy right now.');
      const t = TILES[pend.tile];
      if (me.cash < t.price) fail(`You need ${money(t.price)}.`);
      pay(state, me, t.price, 'bank', `${name(me)} bought ${t.name} for ${money(t.price)}.`);
      state.props[pend.tile].owner = me.id;
      state.turn.pending = null;
      break;
    }
    case 'decline': {
      const pend = state.turn.pending;
      if (!myTurn || pend?.type !== 'buy') fail('Nothing to decline.');
      state.turn.pending = null;
      if (state.rules.auctions) {
        state.auction = {
          tile: pend.tile, high: 0, highBidder: null,
          bids: {}, out: [], endsAt: now + AUCTION_SECONDS * 1000 * 2,
        };
        log(state, `${name(me)} passed on ${TILES[pend.tile].name}. It goes to auction.`);
      } else {
        log(state, `${name(me)} passed on ${TILES[pend.tile].name}.`);
      }
      break;
    }
    case 'bid': {
      const au = state.auction;
      if (!au) fail('No auction is running.');
      if (au.out.includes(me.id)) fail("You've dropped out of this auction.");
      const amount = Math.floor(Number(a.amount));
      if (!(amount > au.high)) fail(`Bid more than ${money(au.high)}.`);
      if (amount > me.cash) fail("You can't bid more than your cash.");
      au.high = amount; au.highBidder = me.id; au.bids[me.id] = amount;
      au.endsAt = now + AUCTION_SECONDS * 1000;
      maybeCloseAuction(state);
      break;
    }
    case 'auctionOut': {
      const au = state.auction;
      if (!au) fail('No auction is running.');
      if (au.out.includes(me.id)) fail('Already out.');
      if (au.highBidder === me.id) fail("You're the highest bidder.");
      au.out.push(me.id);
      log(state, `${name(me)} dropped out of the auction.`);
      maybeCloseAuction(state);
      break;
    }
    case 'auctionTick': {
      if (actorId !== 'host-system') fail('Only the host clock ends auctions.');
      if (state.auction && now >= state.auction.endsAt) closeAuction(state);
      break;
    }
    case 'build': {
      const why = canBuild(state, me.id, a.tile); if (why) fail(why);
      const t = TILES[a.tile];
      pay(state, me, t.build, 'bank');
      state.props[a.tile].level += 1;
      log(state, `${name(me)} built ${state.props[a.tile].level === 5 ? 'a tower' : 'a dome'} on ${t.name}.`);
      break;
    }
    case 'sell': {
      const why = canSell(state, me.id, a.tile); if (why) fail(why);
      const t = TILES[a.tile];
      state.props[a.tile].level -= 1;
      me.cash += t.build / 2;
      settleDebt(me);
      log(state, `${name(me)} sold a building on ${t.name} for ${money(t.build / 2)}.`);
      break;
    }
    case 'mortgage': {
      const why = canMortgage(state, me.id, a.tile); if (why) fail(why);
      const t = TILES[a.tile];
      state.props[a.tile].mortgaged = true;
      me.cash += t.price / 2;
      settleDebt(me);
      log(state, `${name(me)} mortgaged ${t.name} for ${money(t.price / 2)}.`);
      break;
    }
    case 'unmortgage': {
      const why = canUnmortgage(state, me.id, a.tile); if (why) fail(why);
      const cost = unmortgageCost(a.tile);
      pay(state, me, cost, 'bank', `${name(me)} paid off the mortgage on ${TILES[a.tile].name} (${money(cost)}).`);
      state.props[a.tile].mortgaged = false;
      break;
    }
    case 'endTurn': {
      if (!myTurn) fail("It's not your turn.");
      const st = turnStatus(state);
      if (!st.canEnd) {
        fail({ auction: 'Wait for the auction to finish.', buy: 'Buy the property or send it to auction first.', debt: "You're in debt: sell, mortgage or declare bankruptcy." }[st.blocked] || 'Roll first.');
      }
      nextTurn(state);
      break;
    }
    case 'forceEndTurn': {
      if (me?.id !== state.hostId) fail('Only the host can skip a turn.');
      const cur = currentPlayer(state);
      if (cur.online) fail(`${cur.name} is still connected.`);
      state.turn.pending = null;
      log(state, `The host skipped ${cur.name}'s turn (disconnected).`);
      if (!state.auction) nextTurn(state);
      break;
    }
    case 'bankrupt': {
      if (me.cash >= 0) fail("You aren't in debt.");
      goBankrupt(state, me);
      break;
    }
    case 'proposeTrade': {
      const trade = {
        id: state.nextTradeId++, from: me.id, to: String(a.to),
        give: cleanSide(a.give), get: cleanSide(a.get), status: 'open',
      };
      const why = tradeProblem(state, trade); if (why) fail(why);
      if (state.trades.some((t) => t.status === 'open' && t.from === me.id)) fail('You already have an open offer. Cancel it first.');
      state.trades.push(trade);
      log(state, `${name(me)} offered a trade to ${name(player(state, trade.to))}.`);
      break;
    }
    case 'cancelTrade': {
      const tr = state.trades.find((t) => t.id === a.id && t.status === 'open');
      if (!tr || tr.from !== me.id) fail('No such offer.');
      tr.status = 'cancelled';
      break;
    }
    case 'respondTrade': {
      const tr = state.trades.find((t) => t.id === a.id && t.status === 'open');
      if (!tr || tr.to !== me.id) fail('No such offer.');
      if (!a.accept) {
        tr.status = 'declined';
        log(state, `${name(me)} declined ${name(player(state, tr.from))}'s trade.`);
        break;
      }
      const why = tradeProblem(state, tr);
      if (why) { tr.status = 'void'; fail(`Trade cancelled: ${why}`); }
      executeTrade(state, tr);
      break;
    }
    default:
      fail('Unknown action.');
  }
  // tidy old trades
  state.trades = state.trades.filter((t) => t.status === 'open').concat(
    state.trades.filter((t) => t.status !== 'open').slice(-5),
  );
  return state;
}

function cleanSide(side) {
  const props = [...new Set((side?.props || []).map(Number))].filter((i) => Number.isInteger(i));
  return { props, cash: Math.floor(Number(side?.cash) || 0) };
}

// ---------- turn mechanics ----------

function doRoll(state, p, rng) {
  const d1 = 1 + Math.floor(rng() * 6); const d2 = 1 + Math.floor(rng() * 6);
  const doubles = d1 === d2; const total = d1 + d2;
  const t = state.turn;
  // n counts rolls; path lists where the piece went, so a board can animate it
  state.lastRoll = { dice: [d1, d2], by: p.id, n: (state.rolls = (state.rolls || 0) + 1), path: [] };
  t.rolled = true; t.canRollAgain = false;

  if (p.inJail) {
    if (doubles) {
      p.inJail = false; p.jailTurns = 0;
      log(state, `${name(p)} rolled ${d1}+${d2} — doubles! Out of the Airlock.`);
      move(state, p, total, total);
      return; // no extra roll after escaping
    }
    p.jailTurns += 1;
    if (p.jailTurns >= 3) {
      pay(state, p, JAIL_FINE, 'jackpot', `${name(p)} failed a third time and paid ${money(JAIL_FINE)} to leave the Airlock.`);
      p.inJail = false; p.jailTurns = 0;
      move(state, p, total, total);
      return;
    }
    log(state, `${name(p)} rolled ${d1}+${d2} and stays in the Airlock.`);
    return;
  }

  if (doubles) {
    t.doubles += 1;
    if (t.doubles >= 3) {
      log(state, `${name(p)} rolled doubles three times — Security Breach!`);
      sendToAirlock(state, p);
      return;
    }
  }
  log(state, `${name(p)} rolled ${d1}+${d2}${doubles ? ' (doubles)' : ''}.`);
  move(state, p, total, total);
  if (doubles && !p.inJail && !p.bankrupt) t.canRollAgain = true;
}

function move(state, p, steps, diceTotal) {
  const from = p.pos;
  const to = (from + steps + 40) % 40;
  if (steps > 0 && to < from) passLaunch(state, p, to === 0);
  p.pos = to; step(state, { to, how: 'walk' });
  land(state, p, diceTotal);
}

const step = (state, s) => { state.lastRoll?.path?.push(s); };

function moveTo(state, p, to, diceTotal, passPays = true) {
  if (passPays && to <= p.pos) passLaunch(state, p, to === 0);
  p.pos = to; step(state, { to, how: 'walk' });
  land(state, p, diceTotal);
}

function passLaunch(state, p, exact) {
  let amount = 200;
  if (exact && state.rules.doubleLaunch) amount = 400;
  p.cash += amount; settleDebt(p);
  log(state, `${name(p)} ${exact ? 'landed on' : 'passed'} Launch and collected ${money(amount)}.`);
}

function sendToAirlock(state, p) {
  p.pos = AIRLOCK; p.inJail = true; p.jailTurns = 0; step(state, { to: AIRLOCK, how: 'jail' });
  state.turn.canRollAgain = false;
  log(state, `${name(p)} is locked in the Airlock.`);
}

function land(state, p, diceTotal, rentMultiplier = 1) {
  const i = p.pos; const t = TILES[i];
  switch (t.type) {
    case 'property': case 'dock': case 'utility': {
      const pr = state.props[i];
      if (!pr.owner) { state.turn.pending = { type: 'buy', tile: i }; return; }
      if (pr.owner === p.id) return;
      const owner = player(state, pr.owner);
      if (pr.mortgaged) { log(state, `${t.name} is mortgaged — no rent.`); return; }
      if (owner.bankrupt) return;
      const rent = rentFor(state, i, diceTotal) * rentMultiplier;
      pay(state, p, rent, owner, `${name(p)} paid ${name(owner)} ${money(rent)} rent on ${t.name}.`);
      return;
    }
    case 'tax':
      pay(state, p, t.amount, 'jackpot', `${name(p)} paid ${money(t.amount)} ${t.name}.`);
      return;
    case 'signal': case 'cargo':
      drawCard(state, p, t.type, diceTotal);
      return;
    case 'breach':
      sendToAirlock(state, p);
      return;
    case 'lounge':
      if (state.rules.jackpot && state.jackpot > 0) {
        p.cash += state.jackpot; settleDebt(p);
        log(state, `${name(p)} scooped the Zero-G Lounge jackpot: ${money(state.jackpot)}!`);
        state.jackpot = 0;
      }
      return;
    default:
  }
}

function drawCard(state, p, deck, diceTotal) {
  const cards = deck === 'signal' ? SIGNAL_CARDS : CARGO_CARDS;
  const order = state.decks[deck];
  // the override pass leaves the deck while someone holds it
  const idx = order.shift();
  const card = cards[idx];
  if (card.kind !== 'pass') order.push(idx);
  else (state.decks.held ||= []).push({ deck, idx });
  state.lastCard = { deck, text: card.text, by: p.id };
  step(state, { how: 'card', deck, text: card.text });
  log(state, `${name(p)} drew ${deck === 'signal' ? 'a Signal' : 'a Cargo Drop'} card: “${card.text}”`);
  switch (card.kind) {
    case 'money':
      if (card.amount >= 0) { p.cash += card.amount; settleDebt(p); }
      else pay(state, p, -card.amount, 'jackpot');
      break;
    case 'move': moveTo(state, p, card.to, diceTotal); break;
    case 'back': p.pos = (p.pos - card.n + 40) % 40; step(state, { to: p.pos, how: 'back' }); land(state, p, diceTotal); break;
    case 'jail': sendToAirlock(state, p); break;
    case 'pass': p.passes += 1; break;
    case 'repairs': {
      let cost = 0;
      for (const i of OWNABLE) {
        const pr = state.props[i];
        if (pr.owner !== p.id) continue;
        cost += pr.level === 5 ? card.tower : pr.level * card.dome;
      }
      if (cost) pay(state, p, cost, 'jackpot', `${name(p)} paid ${money(cost)} in repairs.`);
      break;
    }
    case 'each': {
      for (const o of alive(state)) {
        if (o.id === p.id) continue;
        if (card.amount < 0) pay(state, p, -card.amount, o);
        else pay(state, o, card.amount, p);
      }
      settleDebt(p);
      break;
    }
    case 'nearestDock': {
      const to = DOCKS.find((d) => d > p.pos) ?? DOCKS[0];
      if (to < p.pos) passLaunch(state, p, false);
      p.pos = to; step(state, { to, how: 'walk' });
      land(state, p, diceTotal, 2);
      break;
    }
    default:
  }
}

function nextTurn(state) {
  const n = state.players.length;
  let i = state.turn.current;
  for (let k = 0; k < n; k++) {
    i = (i + 1) % n;
    if (!state.players[i].bankrupt) break;
  }
  const round = state.turn.round + (i <= state.turn.current ? 1 : 0);
  state.turn = freshTurn(i);
  state.turn.round = round;
  state.lastCard = null;
  for (const tr of state.trades) if (tr.status === 'open' && tradeProblem(state, tr)) tr.status = 'void';
}

// ---------- auctions ----------

function maybeCloseAuction(state) {
  const au = state.auction;
  const bidders = alive(state).filter((p) => !au.out.includes(p.id));
  if (bidders.length === 0) closeAuction(state);
  else if (bidders.length === 1 && au.highBidder === bidders[0].id) closeAuction(state);
}

function closeAuction(state) {
  const au = state.auction; const t = TILES[au.tile];
  state.auction = null;
  if (!au.highBidder) { log(state, `Nobody bid on ${t.name}. It stays with the bank.`); return; }
  const w = player(state, au.highBidder);
  if (w.bankrupt || w.cash < au.high) { log(state, `The auction for ${t.name} fell through.`); return; }
  pay(state, w, au.high, 'bank', `${name(w)} won ${t.name} at auction for ${money(au.high)}.`);
  state.props[au.tile].owner = w.id;
}

// ---------- trades ----------

function executeTrade(state, tr) {
  const a = player(state, tr.from); const b = player(state, tr.to);
  for (const i of tr.give.props) state.props[i].owner = b.id;
  for (const i of tr.get.props) state.props[i].owner = a.id;
  a.cash += tr.get.cash - tr.give.cash;
  b.cash += tr.give.cash - tr.get.cash;
  settleDebt(a); settleDebt(b);
  tr.status = 'accepted';
  log(state, `${name(b)} accepted ${name(a)}'s trade.`);
}

// ---------- bankruptcy ----------

function goBankrupt(state, p) {
  const creditor = p.debtTo && p.debtTo !== 'bank' ? player(state, p.debtTo) : null;
  if (creditor && !creditor.bankrupt) {
    // the creditor was credited in full when the debt happened; take back what was never there
    creditor.cash += p.cash;
    for (const i of OWNABLE) {
      const pr = state.props[i];
      if (pr.owner !== p.id) continue;
      creditor.cash += (pr.level * (TILES[i].build || 0)) / 2;
      pr.level = 0; pr.owner = creditor.id;
    }
    creditor.passes += p.passes;
    log(state, `${name(p)} went bankrupt. ${name(creditor)} takes their properties.`);
  } else {
    for (const i of OWNABLE) {
      const pr = state.props[i];
      if (pr.owner !== p.id) continue;
      pr.owner = null; pr.level = 0; pr.mortgaged = false;
    }
    log(state, `${name(p)} went bankrupt. Their properties return to the bank.`);
  }
  p.cash = 0; p.bankrupt = true; p.passes = 0; p.debtTo = null; p.inJail = false;
  for (const tr of state.trades) if (tr.status === 'open' && (tr.from === p.id || tr.to === p.id)) tr.status = 'void';
  if (state.auction) {
    if (!state.auction.out.includes(p.id)) state.auction.out.push(p.id);
    if (state.auction.highBidder === p.id) { state.auction.highBidder = null; state.auction.high = 0; }
    maybeCloseAuction(state);
  }
  const left = alive(state);
  if (left.length === 1) {
    state.phase = 'over';
    state.winner = left[0].id;
    log(state, `${name(left[0])} wins Orbit Estates!`);
    return;
  }
  if (currentPlayer(state).id === p.id) {
    state.turn.pending = null;
    if (!state.auction) nextTurn(state);
  }
}

export function abandon(state, id) {
  // used by the host if a player leaves for good
  const p = player(state, id);
  if (!p || p.bankrupt || state.phase !== 'playing') return state;
  p.cash = Math.min(p.cash, -1); p.debtTo = 'bank';
  goBankrupt(state, p);
  return state;
}
