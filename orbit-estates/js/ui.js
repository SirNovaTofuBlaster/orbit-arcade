// Rendering. Everything here turns state into HTML; clicks are handled in main.js
// through data-act attributes.

import { TILES, COLORS, SETS, SET_NAMES, OWNABLE, DOCKS, UTILITIES, JAIL_FINE } from './board.js';
import * as E from './engine.js';
import * as A from '../../shared/art.js';
import { PLAYER_COLORS, BADGE_KEYS } from './board.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `₵${Number(n).toLocaleString('en-GB')}`;

// ---------------- home ----------------

export function home({ name, code, saved, busy, error, local, other }) {
  return `
  <main class="center-page">
    <div class="row" style="justify-content:space-between"><a class="allgames" href="../">← All games</a>${other ? `<a class="allgames" href="${esc(other.href)}">${esc(other.text)}</a>` : ''}</div>
    <div class="hero" style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">
      ${A.logoMark(130)}
      <div><h1 style="margin:0">${A.wordmark(58)}</h1>
      <p>Buy up the space station, build domes and towers, and bankrupt your friends. 2–4 players, each on their own device.</p></div>
    </div>
    ${error ? `<div class="warnbox" role="alert">${esc(error)}</div>` : ''}
    <section class="panel">
      <label class="label" for="name">Your name</label>
      <input id="name" type="text" maxlength="16" value="${esc(name)}" placeholder="e.g. Nova" autocomplete="nickname">
    </section>
    <section class="panel">
      <h2 style="margin:0;font-size:20px">Join a game</h2>
      <div class="row">
        <label class="sr" for="code">Room code</label>
        <input id="code" type="text" maxlength="6" value="${esc(code)}" placeholder="Room code, e.g. VEGA7" style="flex:2 1 180px;text-transform:uppercase;letter-spacing:3px">
        <button class="btn primary" data-act="join" ${busy ? 'disabled' : ''}>${busy === 'join' ? 'Connecting…' : 'Join'}</button>
      </div>
    </section>
    <section class="panel">
      <h2 style="margin:0;font-size:20px">Host a game</h2>
      <p class="soft" style="margin:0;font-size:14px;line-height:1.5">Your browser runs the game, so keep this tab open while you play. Friends join with the room code.</p>
      <div class="row">
        <button class="btn primary" data-act="host" ${busy ? 'disabled' : ''}>${busy === 'host' ? 'Opening room…' : 'Host a new game'}</button>
        ${saved ? `<button class="btn" data-act="resume" ${busy ? 'disabled' : ''}>Resume game ${esc(saved)}</button>` : ''}
      </div>
    </section>
    ${local ? '<p class="muted" style="font-size:13px">Local test mode: tabs in this browser connect to each other without the internet.</p>' : ''}
  </main>`;
}

// ---------------- lobby ----------------

export function lobby(state, me, isHost, code, inviteUrl) {
  const r = state.rules;
  const seats = [0, 1, 2, 3].map((i) => {
    const p = state.players[i];
    if (!p) return `<div class="seatcard"><span class="empty">${A.icon('M12 5v14M5 12h14', { size: 28, color: '#5a6a86' })}</span><span class="soft">Waiting for a player…</span><span class="muted" style="font-size:13px">Share code ${esc(code)}</span></div>`;
    const bn = A.BADGES[p.badge]?.name || '';
    return `<div class="seatcard${p.id === me ? ' me' : ''}">${A.badge(p, 72, p.color)}
      <span class="display" style="font-size:20px;font-weight:700">${esc(p.name)}${p.id === me ? ' (you)' : ''}</span>
      <span class="muted" style="font-size:13px">${esc(bn)}${p.id === state.hostId ? ' · host' : ''}${p.online ? '' : ' · offline'}</span>
      ${isHost && p.id !== me ? `<button class="btn small" data-act="kick" data-id="${esc(p.id)}">Remove</button>` : ''}</div>`;
  }).join('');
  const meP = state.players.find((p) => p.id === me);
  const takenBy = (k, v) => state.players.find((p) => p.id !== me && p[k] === v);
  const picker = meP ? `<section class="panel hi">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h2 style="margin:0;font-size:22px">Pick your badge</h2>
      <span class="muted" style="font-size:14px">It's your piece on the board.</span></div>
      <div class="picker">${BADGE_KEYS.map((k) => {
        const t = takenBy('badge', k); const sel = meP.badge === k;
        return `<button class="pickb" data-act="pickBadge" data-badge="${k}" aria-pressed="${sel}" ${t ? 'disabled' : ''}>
          <span class="badge" style="width:50px;height:50px;background:${sel ? meP.color : t ? '#3a4a66' : '#9aa8bf'}">${A.icon(A.BADGES[k].d, { size: 30, color: '#0e1420', width: 2 })}</span>
          ${esc(A.BADGES[k].name)}${t ? ` · ${esc(t.name)}` : ''}</button>`;
      }).join('')}</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span class="soft" style="font-size:14px;margin-right:4px">Colour</span>
      ${PLAYER_COLORS.map((c) => { const t = takenBy('color', c); return `<button class="swatch" style="background:${c}" data-act="pickColor" data-color="${c}" aria-pressed="${meP.color === c}" aria-label="${t ? `Colour taken by ${esc(t.name)}` : 'Pick this colour'}" ${t ? 'disabled' : ''}></button>`; }).join('')}</div>
    </section>` : '';
  const dis = isHost ? '' : 'disabled';
  return `
  <main class="center-page">
    <div class="hero" style="display:flex;align-items:center;gap:16px">${A.logoMark(84)}<div><span class="label" style="color:var(--accent)">Lobby</span><h1 style="font-size:40px">Gather your crew</h1></div></div>
    <section class="panel">
      <span class="label">Room code</span>
      <div class="row" style="align-items:center">
        <span class="code">${esc(code)}</span>
        <button class="btn" data-act="copyLink" data-url="${esc(inviteUrl)}" style="flex:0 0 auto">Copy invite link</button>
      </div>
      <span class="soft" style="font-size:14px">Friends open the site and type the code, or use the invite link.</span>
    </section>
    <section class="seats" aria-label="Players (${state.players.length} of 4)">${seats}</section>
    ${picker}
    <section class="panel">
      <span class="label">House rules ${isHost ? '' : '· set by the host'}</span>
      <label class="toggle"><input type="checkbox" data-rule="jackpot" ${r.jackpot ? 'checked' : ''} ${dis}> Taxes and fines go to a Zero-G Lounge jackpot</label>
      <label class="toggle"><input type="checkbox" data-rule="doubleLaunch" ${r.doubleLaunch ? 'checked' : ''} ${dis}> Landing exactly on Launch pays double (₵400)</label>
      <label class="toggle"><input type="checkbox" data-rule="auctions" ${r.auctions ? 'checked' : ''} ${dis}> Unbought properties go to auction</label>
      <label class="toggle">Starting cash
        <select data-rule="startCash" ${dis} style="margin-left:auto">
          ${[1000, 1500, 2000, 2500].map((v) => `<option value="${v}" ${r.startCash === v ? 'selected' : ''}>${money(v)}</option>`).join('')}
        </select></label>
    </section>
    <div class="row">
      ${isHost ? `<button class="btn primary" data-act="start" ${state.players.length < 2 ? 'disabled' : ''}>${state.players.length < 2 ? 'Waiting for players…' : `Start with ${state.players.length} players`}</button>` : '<div class="okbox" style="flex:1">Waiting for the host to start the game…</div>'}
      <button class="btn" data-act="arcade" style="flex:0 0 auto">All games</button>
      <button class="btn danger" data-act="leave" style="flex:0 0 auto">Leave</button>
    </div>
  </main>`;
}

// ---------------- board ----------------

function pos(i) {
  if (i === 0) return [11, 11]; if (i < 10) return [11, 11 - i];
  if (i === 10) return [11, 1]; if (i < 20) return [21 - i, 1];
  if (i === 20) return [1, 1]; if (i < 30) return [1, i - 19];
  if (i === 30) return [1, 11]; return [i - 29, 11];
}

const PIPS = {
  1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
function die(n) {
  const on = new Set(PIPS[n] || []);
  return `<div class="die" role="img" aria-label="${n}">${[...Array(9).keys()].map((k) => `<span class="pip" style="background:${on.has(k) ? '#121a29' : 'transparent'}"></span>`).join('')}</div>`;
}

function board(state, ui) {
  const colorOf = Object.fromEntries(state.players.map((p) => [p.id, p.color]));
  const tiles = TILES.map((t, i) => {
    const [row, col] = pos(i);
    const pr = state.props[i];
    const corner = i % 10 === 0;
    const toks = state.players.filter((p) => !p.bankrupt && p.pos === i)
      .map((p) => `<span class="token" style="background:${p.color}" title="${esc(p.name)}${p.inJail ? ' (in the Airlock)' : ''}">${A.icon((A.BADGES[p.badge] || A.BADGES.comet).d, { color: '#0e1420', width: 2.4 })}</span>`).join('');
    const art = A.tileArt(t);
    const pic = A.tileImg(t);
    const visual = pic ? `<img class="tp${pic.ringed ? ' ring' : ''}${pic.key === 'lounge' ? ' big' : ''}" src="${pic.src}" alt="" loading="eager" decoding="async">` : A.icon(art.d, { cls: 'ti', color: art.color });
    let strip = '';
    if (t.set) {
      const lv = pr.level;
      const builds = lv === 5 ? '<span class="tower"></span>' : '<span class="dome"></span>'.repeat(lv);
      strip = `<div class="strip" style="background:${COLORS[t.set]}">${builds}</div>`;
    }
    const sub = t.price ? (pr.owner ? (pr.mortgaged ? 'mortgaged' : '') : money(t.price)) : (t.sub || (t.amount ? `pay ${money(t.amount)}` : ''));
    const label = `${t.name}${t.price ? `, ${pr.owner ? `owned by ${state.players.find((p) => p.id === pr.owner)?.name}` : `for sale ${money(t.price)}`}` : ''}`;
    return `<button class="tile${corner ? ' corner' : ''}${pr?.mortgaged ? ' mort' : ''}${ui.selected === i ? ' sel' : ''}" style="grid-row:${row};grid-column:${col}" data-act="select" data-tile="${i}" aria-label="${esc(label)}">
      ${strip}<div class="body">${visual}<span class="nm">${esc(corner ? t.name.toUpperCase() : t.name)}</span>${sub ? `<span class="sb">${esc(sub)}</span>` : ''}${toks ? `<div class="tokens">${toks}</div>` : ''}</div>
      <div class="own" style="background:${pr?.owner ? colorOf[pr.owner] : 'transparent'}"></div></button>`;
  }).join('');

  const roll = state.lastRoll;
  const roller = roll && state.players.find((p) => p.id === roll.by);
  const card = state.lastCard;
  const mid = `<div class="mid">
    <img class="orbit-bg" src="${A.NEBULA}" alt="">
    <img src="${A.LOUNGE_IMG}" alt="" style="width:26cqw;height:26cqw;margin:-5cqw 0 -6cqw">
    <div style="display:flex;flex-direction:column;align-items:center"><span class="title">ORBIT</span><span class="display" style="font-size:2.4cqw;letter-spacing:1.2cqw;color:var(--gold);font-weight:500">ESTATES</span></div>
    <div class="dice">${roll ? die(roll.dice[0]) + die(roll.dice[1]) : die(1) + die(1)}</div>
    <div class="soft" style="font-size:max(12px,1.6cqw)">${roll ? `${esc(roller?.name)} rolled ${roll.dice[0] + roll.dice[1]}` : 'Roll to begin'}</div>
    ${card ? `<div class="card-drawn ${card.deck}">${A.icon(A.SPECIAL[card.deck].d, { size: 28, color: card.deck === 'signal' ? '#e5daff' : '#d8f0ff' })}<strong>${card.deck === 'signal' ? 'SIGNAL' : 'CARGO DROP'}</strong><br>${esc(card.text)}</div>` : ''}
    ${state.rules.jackpot ? `<div><div class="label">Lounge jackpot</div><div class="jackpot">${money(state.jackpot)}</div></div>` : ''}
  </div>`;
  return `<div class="board">${tiles}${mid}</div>`;
}

// ---------------- side panels ----------------

export function propCard(state, i, highlightLevel = true) {
  const t = TILES[i]; const pr = state.props[i];
  const head = t.set ? COLORS[t.set] : '#46536b';
  let rows = '';
  if (t.type === 'property') {
    const labels = ['Rent', '1 dome', '2 domes', '3 domes', '4 domes', 'Tower'];
    rows = t.rent.map((r, k) => `<span class="${highlightLevel && pr.owner && pr.level === k ? 'on' : ''}">${labels[k]} ${money(r)}</span>`).join('')
      + `<span>Dome ${money(t.build)}</span>`;
  } else if (t.type === 'dock') {
    rows = [25, 50, 100, 200].map((r, k) => `<span>${k + 1} dock${k ? 's' : ''} ${money(r)}</span>`).join('');
  } else if (t.type === 'utility') {
    rows = '<span>1 owned: 4× dice</span><span>Both: 10× dice</span>';
  }
  const art = A.tileArt(t);
  const pic = A.tileImg(t);
  const vis = pic ? `<img src="${pic.src}" alt="" style="width:${pic.ringed ? 72 : 52}px;height:${pic.ringed ? 72 : 52}px;margin:${pic.ringed ? '-14px 0 -12px' : '-4px 0 -2px'}">` : A.icon(art.d, { size: 26, color: t.set ? '#fff' : art.color });
  return `<div class="prop-card"><div class="hd" style="background:${head}">${vis}${esc(t.name)}</div><div class="bd">${rows}<span>Mortgage ${money(t.price / 2)}</span></div></div>`;
}

export function turnPanel(state, me, isHost) {
  const cur = E.currentPlayer(state);
  const mine = cur.id === me;
  const p = E.player(state, me);
  const t = state.turn;
  if (!p || p.bankrupt) {
    return `<section class="panel"><span class="label">Spectating</span><span class="soft">You're out of the game. ${esc(cur.name)} is playing.</span></section>`;
  }
  if (!mine) {
    const debt = p.cash < 0 ? `<div class="warnbox">You owe ${money(-p.cash)}. Sell domes, mortgage or trade before your turn, or declare bankruptcy.</div>
      <button class="btn danger" data-act="bankrupt">Declare bankruptcy</button>` : '';
    const skip = isHost && !cur.online ? `<button class="btn" data-act="forceEndTurn">${esc(cur.name)} is offline — skip their turn</button>` : '';
    return `<section class="panel"><span class="label">Round ${t.round}</span>
      <div style="display:flex;align-items:center;gap:10px">${A.badge(cur, 34)}<span style="font-size:18px;font-weight:600">${esc(cur.name)}'s turn</span></div>
      <span class="soft" style="font-size:14px">${state.auction ? 'Auction in progress.' : t.pending?.type === 'buy' ? `Deciding whether to buy ${esc(TILES[t.pending.tile].name)}.` : t.rolled ? 'Managing properties…' : 'About to roll.'}</span>
      ${debt}${skip}</section>`;
  }

  let body = '';
  const st = E.turnStatus(state);
  if (t.pending?.type === 'buy') {
    const i = t.pending.tile; const tile = TILES[i];
    const afford = p.cash >= tile.price;
    const setNote = tile.set ? setHint(state, me, tile.set) : '';
    body = `<div style="display:flex;gap:14px">${propCard(state, i, false)}
      <div style="display:flex;flex-direction:column;gap:8px"><span class="display" style="font-size:22px;font-weight:700;line-height:1.2">${esc(tile.name)} is for sale</span>
      <span class="soft" style="font-size:14px;line-height:1.5">${money(tile.price)}${tile.set ? ` · ${SET_NAMES[tile.set]} district` : ''}. ${esc(setNote)}</span></div></div>
      <div class="row"><button class="btn primary" data-act="buy" ${afford ? '' : 'disabled'}>${afford ? `Buy for ${money(tile.price)}` : `Can't afford (${money(tile.price)})`}</button>
      <button class="btn" data-act="decline">${state.rules.auctions ? 'Send to auction' : "Don't buy"}</button></div>`;
  } else if (st.blocked === 'debt') {
    body = `<div class="warnbox">You owe ${money(-p.cash)}. Sell domes, mortgage properties or make a trade to get back to zero. If you can't, declare bankruptcy.</div>
      <button class="btn danger" data-act="bankrupt">Declare bankruptcy</button>`;
  } else if (st.blocked === 'auction') {
    body = '<span class="soft">Waiting for the auction to finish.</span>';
  } else if (st.canRoll) {
    if (st.inJail) {
      body = `<span class="soft" style="font-size:15px;line-height:1.5">You're in the Airlock (try ${p.jailTurns + 1} of 3). Roll doubles to get out, or pay.</span>
      <div class="row"><button class="btn primary" data-act="roll">Roll for doubles</button>
      <button class="btn" data-act="payFine" ${p.cash >= JAIL_FINE ? '' : 'disabled'}>Pay ${money(JAIL_FINE)}</button>
      ${p.passes ? '<button class="btn" data-act="usePass">Use override pass</button>' : ''}</div>`;
    } else {
      body = `<button class="btn primary" data-act="roll" style="min-height:56px;font-size:18px">${t.canRollAgain ? 'Doubles! Roll again' : 'Roll the dice'}</button>`;
    }
  } else if (st.canEnd) {
    body = `<span class="soft" style="font-size:14px">Build, trade or mortgage now, or end your turn.</span>
      <button class="btn primary" data-act="endTurn">End turn</button>`;
  }
  return `<section class="panel hi"><span class="label" style="color:var(--accent)">Your turn · round ${t.round}</span>${body}</section>`;
}

function setHint(state, me, set) {
  const ids = SETS[set];
  const owners = ids.map((i) => state.props[i].owner).filter(Boolean);
  const mineN = owners.filter((o) => o === me).length;
  const other = owners.find((o) => o !== me);
  if (mineN === ids.length - 1) return 'Buy this to complete the set!';
  if (other && owners.every((o) => o === other) && owners.length === ids.length - 1) {
    return `${state.players.find((p) => p.id === other)?.name} needs this to finish the set — buy it to block them.`;
  }
  if (mineN) return `You own ${mineN} of ${ids.length} in this set.`;
  return '';
}

export function auctionPanel(state, me, clockOffset) {
  const au = state.auction; if (!au) return '';
  const t = TILES[au.tile];
  const left = Math.max(0, Math.ceil((au.endsAt - (Date.now() + clockOffset)) / 1000));
  const p = E.player(state, me);
  const out = au.out.includes(me) || !p || p.bankrupt;
  const rows = state.players.filter((x) => !x.bankrupt).map((x) => {
    const b = au.bids[x.id];
    const status = au.out.includes(x.id) ? 'dropped out' : b ? money(b) : '—';
    return `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #222d44;font-size:14px"><span style="color:${x.color}">${esc(x.name)}${x.id === me ? ' (you)' : ''}</span><span>${status}</span></div>`;
  }).join('');
  const steps = [10, 50, 100].map((s) => {
    const amt = au.high + s;
    return `<button class="btn gold" data-act="bid" data-amount="${amt}" ${out || !p || amt > p.cash ? 'disabled' : ''}>+${money(s)}</button>`;
  }).join('');
  return `<section class="panel gold">
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="label" style="color:var(--gold)">Live auction</span><span class="timer" data-auction-timer>0:${String(left).padStart(2, '0')}</span></div>
    <div style="display:flex;gap:14px;align-items:center">${propCard(state, au.tile, false)}
      <div style="display:flex;flex-direction:column;gap:4px"><span class="muted" style="font-size:13px">List price ${money(t.price)}</span>
      <span class="display" style="font-size:34px;font-weight:700">${money(au.high)}</span>
      <span style="font-size:14px">${au.highBidder ? `Highest bid: ${esc(E.player(state, au.highBidder)?.name)}` : 'No bids yet'}</span></div></div>
    <div>${rows}</div>
    <div class="row">${steps}</div>
    <button class="btn" data-act="auctionOut" ${out || au.highBidder === me ? 'disabled' : ''}>Drop out</button>
    <span class="muted" style="font-size:12px">Each bid resets the timer to 10 seconds.</span>
  </section>`;
}

function tradeSummary(state, side, ownerName) {
  const parts = side.props.map((i) => `<div class="mine"><span class="sw" style="background:${TILES[i].set ? COLORS[TILES[i].set] : '#9aa8bf'}"></span><span class="nm">${esc(TILES[i].name)}${state.props[i].mortgaged ? ' <span class="muted">(mortgaged)</span>' : ''}</span></div>`);
  if (side.cash) parts.push(`<div class="mine"><span class="sw" style="background:var(--gold)"></span><span class="nm">${money(side.cash)} cash</span></div>`);
  return parts.join('') || `<span class="muted" style="font-size:14px">Nothing from ${esc(ownerName)}</span>`;
}

export function tradePanels(state, me) {
  return state.trades.filter((t) => t.status === 'open' && (t.to === me || t.from === me)).map((t) => {
    const from = E.player(state, t.from); const to = E.player(state, t.to);
    if (t.to === me) {
      return `<section class="panel" style="border-color:${from.color}">
        <div style="display:flex;align-items:center;gap:10px">${A.badge(from, 30)}<span class="label" style="color:${from.color}">Trade offer from ${esc(from.name)}</span></div>
        <div class="trade-cols"><div><span class="muted" style="font-size:13px">You get</span>${tradeSummary(state, t.give, from.name)}</div>
        <div><span class="muted" style="font-size:13px">You give</span>${tradeSummary(state, t.get, 'you')}</div></div>
        <div class="row"><button class="btn primary" data-act="acceptTrade" data-id="${t.id}">Accept</button>
        <button class="btn" data-act="counterTrade" data-id="${t.id}">Counter-offer</button>
        <button class="btn danger" data-act="declineTrade" data-id="${t.id}">Decline</button></div></section>`;
    }
    return `<section class="panel"><span class="label">Your offer to ${esc(to.name)}</span>
      <span class="soft" style="font-size:14px">Waiting for ${esc(to.name)} to answer.</span>
      <button class="btn small" data-act="cancelTrade" data-id="${t.id}">Cancel offer</button></section>`;
  }).join('');
}

export function selectedPanel(state, me, i) {
  if (i == null) return '';
  const t = TILES[i]; const pr = state.props[i];
  if (!t.price) {
    const info = {
      launch: `Collect ₵200 each time you pass.${state.rules.doubleLaunch ? ' Land exactly on it for ₵400.' : ''}`,
      airlock: `Just visiting, unless you were sent here. To leave: roll doubles, pay ${money(JAIL_FINE)}, or use an override pass.`,
      lounge: state.rules.jackpot ? `Land here to scoop the jackpot (${money(state.jackpot)}).` : 'Free parking. Nothing happens.',
      breach: 'Go straight to the Airlock. Do not pass Launch.',
      tax: `Pay ${money(t.amount)}${state.rules.jackpot ? ' into the Lounge jackpot' : ''}.`,
      signal: 'Draw a Signal card.', cargo: 'Draw a Cargo Drop card.',
    }[t.type];
    return `<section class="panel"><span class="label">${esc(t.name)}</span><span class="soft" style="font-size:14px;line-height:1.5">${esc(info)}</span></section>`;
  }
  const owner = pr.owner && E.player(state, pr.owner);
  const rent = E.rentFor(state, i, 7);
  return `<section class="panel"><div style="display:flex;gap:14px">${propCard(state, i)}
    <div style="display:flex;flex-direction:column;gap:6px;font-size:14px">
      <span class="display" style="font-size:20px;font-weight:700">${esc(t.name)}</span>
      <span class="soft">${owner ? `Owned by <strong style="color:${owner.color}">${esc(owner.name)}</strong>` : `For sale · ${money(t.price)}`}</span>
      ${owner && !pr.mortgaged ? `<span class="soft">Rent now: ${t.type === 'utility' ? `${UTILITIES.filter((u) => state.props[u].owner === pr.owner).length === 2 ? 10 : 4}× the dice` : money(rent)}</span>` : ''}
      ${pr.mortgaged ? '<span class="soft">Mortgaged — no rent</span>' : ''}
      ${t.type === 'dock' && owner ? `<span class="muted">${owner.name} owns ${DOCKS.filter((d) => state.props[d].owner === pr.owner).length} of 4 docks</span>` : ''}
    </div></div></section>`;
}

export function playersPanel(state, me) {
  const cur = E.currentPlayer(state);
  const rows = state.players.map((p) => {
    const owned = OWNABLE.filter((i) => state.props[i].owner === p.id);
    const sets = Object.keys(SETS).filter((s) => E.ownsSet(state, p.id, s)).map((s) => SET_NAMES[s]);
    const info = p.bankrupt ? 'bankrupt' : [
      `${owned.length} propert${owned.length === 1 ? 'y' : 'ies'}`,
      sets.length ? `full set: ${sets.join(', ')}` : '',
      p.inJail ? 'in the Airlock' : '',
      p.passes ? `${p.passes} pass` : '',
      p.online ? '' : 'offline',
    ].filter(Boolean).join(' · ');
    const canTrade = !p.bankrupt && p.id !== me && !E.player(state, me)?.bankrupt;
    return `<div class="pl${p.bankrupt ? ' out' : ''}">
      ${A.badge(p, 38, p.id === cur.id && !p.bankrupt ? p.color : '')}
      <div style="flex:1;display:flex;flex-direction:column;min-width:0"><span style="font-weight:600">${esc(p.name)}${p.id === me ? ' (you)' : ''} ${p.id === cur.id && !p.bankrupt ? '<span class="turnmark">● playing</span>' : ''}</span>
      <span class="muted" style="font-size:12px">${esc(info)}</span></div>
      ${canTrade ? `<button class="btn small" data-act="openTrade" data-id="${esc(p.id)}">Trade</button>` : ''}
      <span class="cash" style="${p.cash < 0 ? 'color:var(--warn)' : ''}">${money(p.cash)}</span></div>`;
  }).join('');
  return `<section class="panel" style="gap:4px"><span class="label" style="margin-bottom:4px">Crew</span>${rows}</section>`;
}

// buttons for managing one of your own spaces
export function ownButtons(state, me, i) {
  const t = TILES[i]; const pr = state.props[i];
  const btn = (act, label, why) => `<button class="btn small" data-act="${act}" data-tile="${i}" ${why ? `disabled title="${esc(why)}"` : ''}>${label}</button>`;
  const buttons = [];
  if (t.type === 'property' && E.ownsSet(state, me, t.set)) {
    buttons.push(btn('build', pr.level === 4 ? 'Tower' : '+ Dome', E.canBuild(state, me, i)));
    if (pr.level) buttons.push(btn('sell', 'Sell', E.canSell(state, me, i)));
  }
  buttons.push(pr.mortgaged
    ? btn('unmortgage', `Unmortgage ${money(E.unmortgageCost(i))}`, E.canUnmortgage(state, me, i))
    : btn('mortgage', `Mortgage +${money(t.price / 2)}`, E.canMortgage(state, me, i)));
  return buttons.join('');
}

export function myProps(state, me) {
  const p = E.player(state, me);
  if (!p || p.bankrupt) return '';
  const owned = OWNABLE.filter((i) => state.props[i].owner === me);
  if (!owned.length) return '';
  const rows = owned.map((i) => {
    const t = TILES[i]; const pr = state.props[i];
    const sw = t.set ? COLORS[t.set] : '#9aa8bf';
    const lv = pr.level === 5 ? 'tower' : pr.level ? `${pr.level} dome${pr.level > 1 ? 's' : ''}` : '';
    return `<div class="mine"><span class="sw" style="background:${sw}"></span>
      <span class="nm">${esc(t.name)}${lv ? ` <span class="muted">· ${lv}</span>` : ''}${pr.mortgaged ? ' <span class="muted">· mortgaged</span>' : ''}</span>
      <span class="row" style="gap:6px;flex-wrap:nowrap">${ownButtons(state, me, i)}</span></div>`;
  }).join('');
  return `<section class="panel" style="gap:4px"><span class="label" style="margin-bottom:4px">Your properties</span>${rows}
    <span class="muted" style="font-size:12px;margin-top:6px">Domes can only be built on your turn, evenly across a full set.</span></section>`;
}

export function logPanel(state) {
  return `<section class="panel"><span class="label">Activity</span><div class="log">${state.log.slice(0, 25).map((l) => `<span>${esc(l.text)}</span>`).join('')}</div></section>`;
}

export function game(state, me, isHost, code, ui) {
  const r = state.rules;
  const rules = [r.jackpot && 'Lounge jackpot', r.doubleLaunch && 'double on Launch', r.auctions && 'auctions'].filter(Boolean).join(', ') || 'standard';
  const online = state.players.filter((p) => p.online && !p.bankrupt).length;
  return `
  <div class="game">
    <header class="topbar">
      <div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap"><span class="brandrow">${A.smallMark(32)}<span class="name">ORBIT <span>ESTATES</span></span></span>
      <span class="muted" style="font-size:14px">Room ${esc(code)} · House rules: ${esc(rules)}</span></div>
      <div style="display:flex;align-items:center;gap:12px"><span class="muted" style="font-size:13px">${isHost ? 'Hosted by you — keep this tab open' : 'Connected'} · ${online} online</span>
      <button class="btn small" data-act="arcade">All games</button><button class="btn small" data-act="leave">Leave</button></div>
    </header>
    <div class="layout">
      <div class="board-wrap">${board(state, ui)}</div>
      <aside class="side">
        ${tradePanels(state, me)}
        ${auctionPanel(state, me, ui.clockOffset)}
        ${turnPanel(state, me, isHost)}
        ${selectedPanel(state, me, ui.selected)}
        ${playersPanel(state, me)}
        ${myProps(state, me)}
        ${logPanel(state)}
      </aside>
    </div>
  </div>
  ${state.phase === 'over' ? gameOver(state, me, isHost) : ''}`;
}

export function gameOver(state, me, isHost) {
  const w = E.player(state, state.winner);
  const ranked = [...state.players].sort((a, b) => E.netWorth(state, b) - E.netWorth(state, a));
  return `<div class="overlay-win"><div class="modal" style="width:min(520px,100%);text-align:center">
    <span class="label" style="color:var(--gold)">Game over</span>
    <div style="display:flex;justify-content:center">${w ? A.badge(w, 96, w.color) : ''}</div>
    <h2 style="margin:0;font-size:40px;color:${w?.color}">${esc(w?.name)} wins!</h2>
    <div>${ranked.map((p, k) => `<div class="pl">${A.badge(p, 30)}<span style="flex:1;text-align:left">${k + 1}. ${esc(p.name)}</span><span class="muted">${p.bankrupt ? 'bankrupt' : money(E.netWorth(state, p))}</span></div>`).join('')}</div>
    ${isHost ? '<button class="btn primary" data-act="newGame">Back to the lobby</button>' : '<span class="soft">The host can start a new game.</span>'}
  </div></div>`;
}

// ---------------- trade composer ----------------

export function tradeModal(state, me, draft) {
  const other = E.player(state, draft.to);
  const you = E.player(state, me);
  const list = (pid, side) => {
    const owned = OWNABLE.filter((i) => state.props[i].owner === pid);
    if (!owned.length) return '<span class="muted" style="font-size:14px">No properties</span>';
    return owned.map((i) => {
      const t = TILES[i];
      const blocked = t.set && E.setHasBuildings(state, t.set);
      return `<label class="pick${blocked ? ' dis' : ''}"><input type="checkbox" data-trade="${side}" value="${i}" ${draft[side].props.includes(i) ? 'checked' : ''} ${blocked ? 'disabled' : ''}>
        <span style="width:8px;height:22px;border-radius:4px;background:${t.set ? COLORS[t.set] : '#9aa8bf'}"></span>
        <span style="flex:1">${esc(t.name)}${state.props[i].mortgaged ? ' <span class="muted">(mortgaged)</span>' : ''}${blocked ? ' <span class="muted">(has domes)</span>' : ''}</span></label>`;
    }).join('');
  };
  return `<div class="modal-bg" data-act="closeTradeBg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="trade-title">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
      <h2 id="trade-title" style="margin:0;font-size:26px">Trade with <span style="color:${other.color}">${esc(other.name)}</span></h2>
      <button class="btn small" data-act="closeTrade" aria-label="Close">Close</button></div>
    <div class="trade-cols">
      <div><span class="label">You give</span>${list(me, 'give')}
        <label class="toggle" style="margin-top:6px">Cash ₵<input type="number" min="0" max="${Math.max(0, you.cash)}" step="10" data-trade-cash="give" value="${draft.give.cash || 0}" style="width:120px"></label>
        <span class="muted" style="font-size:12px">You have ${money(you.cash)}</span></div>
      <div><span class="label">You get</span>${list(other.id, 'get')}
        <label class="toggle" style="margin-top:6px">Cash ₵<input type="number" min="0" max="${Math.max(0, other.cash)}" step="10" data-trade-cash="get" value="${draft.get.cash || 0}" style="width:120px"></label>
        <span class="muted" style="font-size:12px">${esc(other.name)} has ${money(other.cash)}</span></div>
    </div>
    <span class="muted" style="font-size:13px">Properties in a set with domes can't be traded. Sell the domes first.</span>
    <div class="row"><button class="btn primary" data-act="sendTrade">Send offer</button><button class="btn" data-act="closeTrade">Cancel</button></div>
  </div></div>`;
}
