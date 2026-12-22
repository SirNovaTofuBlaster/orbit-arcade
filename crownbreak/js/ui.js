// Every screen as an HTML string. main.js patches the page so buttons never vanish mid-click.
import * as E from './engine.js';
import { CLASSES, BONDS, ICONS, SHARED, SHARED_MAX, CLASS_MAX, WALLS, ATTACKS, LEVELS, LIMIT, ENGINE_COST, CAMP_CAP, TEAM } from './data.js';
import { ODDS } from './odds.js';

const IMG = (n) => new URL(`../img/${n}.webp`, import.meta.url).href;
const FACE = (c) => IMG(`c-${CLASSES[c].key}`);
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clock = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600); const m = Math.floor(s / 60) % 60; const x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const N = (x) => Math.floor(x + 1e-6).toLocaleString('en-GB');
const dis = (b) => (b ? 'disabled' : '');

export function home({ name, code, saved, soloSaved, busy, error }) {
  return `<main class="home"><img class="bg" src="${IMG('hero')}" alt=""><div class="wrap">
    <a class="allgames" href="../">← All games</a><div><h1>Crownbreak</h1><p class="tag">Break five walls and kill the king before his relief army arrives. A real-time siege for you and up to three friends.</p></div>
    ${error ? `<div class="danger" role="alert">${esc(error)}</div>` : ''}
    <div class="panel col"><label for="name"><strong>Your name</strong></label><input type="text" id="name" maxlength="16" value="${esc(name)}" placeholder="Type your name" autocomplete="nickname"></div>
    <div class="opts">
      <section class="panel col"><h2>Play solo</h2><span class="soft">Lead a band of AI allies. No connection needed.</span><button class="btn main" data-act="solo" ${dis(busy)}>Start solo</button>${soloSaved ? '<button class="btn" data-act="soloResume">Resume your siege</button>' : ''}</section>
      <section class="panel col"><h2>Host a siege</h2><span class="soft">Friends join with a code. Keep your tab open.</span><button class="btn main" data-act="host" ${dis(busy)}>${busy === 'host' ? 'Opening…' : 'Host'}</button>${saved ? `<button class="btn" data-act="resume" ${dis(busy)}>Resume room ${esc(saved)}</button>` : ''}</section>
      <section class="panel col"><h2>Join a siege</h2><label for="code" class="soft">Room code</label><input type="text" id="code" maxlength="6" value="${esc(code)}" autocomplete="off" style="text-transform:uppercase"><button class="btn main" data-act="join" ${dis(busy)}>${busy === 'join' ? 'Joining…' : 'Join'}</button></section>
    </div>
    <div class="row"><button class="btn sm" data-act="help">How to play</button></div>
  </div></main>`;
}

// ---------------- war band ----------------

const AT = CLASSES.map((_, i) => [230 + 175 * Math.cos(-Math.PI / 2 + i * Math.PI / 4 + Math.PI / 8), 230 + 175 * Math.sin(-Math.PI / 2 + i * Math.PI / 4 + Math.PI / 8)]);
const line = ([x, y], [x2, y2], on, half) => `<div class="edge${on ? ' on' : ''}" style="left:${x.toFixed(1)}px;top:${(y - half).toFixed(1)}px;width:${Math.hypot(x2 - x, y2 - y).toFixed(1)}px;transform:rotate(${(Math.atan2(y2 - y, x2 - x) * 180 / Math.PI).toFixed(2)}deg)"></div>`;

export function lobby(v, me, isHost, code, invite, sel) {
  const has = (c) => v.players.some((p) => p.cls === c); const bonds = E.bondsOf(v); const act = BONDS.filter((_, i) => bonds[i]);
  const odds = ODDS[v.players.map((p) => p.cls).sort().join('')]; const cur = E.player(v, sel) || E.player(v, me);
  const seat = (p) => { const can = p.id === me || (isHost && p.ai); return `<div class="col" style="gap:6px"><${can ? 'button' : 'div'} class="seat${p.id === cur?.id ? ' sel' : ''}" ${can ? `data-act="seat" data-id="${p.id}" aria-pressed="${p.id === cur?.id}"` : ''}><img src="${FACE(p.cls)}" alt=""><strong>${esc(p.name)}${p.id === me ? ' (you)' : ''}</strong><span class="soft">${CLASSES[p.cls].name}</span></${can ? 'button' : 'div'}>${isHost && p.id !== me ? `<button class="btn sm" data-act="kick" data-id="${p.id}">Remove</button>` : ''}</div>`; };
  const empty = Array.from({ length: 4 - v.players.length }, (_, i) => (isHost ? `<button class="seat empty" data-act="ally" aria-label="Add an AI ally to seat ${v.players.length + i + 1}">+ AI ally</button>` : '<div class="seat empty">Empty</div>')).join('');
  const opt = (k, o, val) => `<select data-rule="${k}" id="r-${k}" ${dis(!isHost)}>${o.map(([x, l]) => `<option value="${x}" ${String(x) === String(val) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const hard = v.rules.level !== 'knight';
  return `<header class="top"><span class="brand ser">Crownbreak</span><span class="row" style="margin-left:auto"><button class="btn sm" data-act="help">How to play</button><button class="btn sm" data-act="arcade">All games</button><button class="btn sm" data-act="leave">Leave</button></span></header>
  <main class="wrap"><section class="pick"><div class="col" style="gap:22px"><h1>Pick your war band</h1>
    ${code ? `<div class="row"><span>Room code <strong style="font-size:30px;letter-spacing:4px;color:var(--gold)">${esc(code)}</strong></span><button class="btn sm" data-act="copy" data-url="${esc(invite)}">Copy invite link</button></div>` : ''}
    <div class="seats">${v.players.map(seat).join('')}${empty}</div>
    ${odds ? `<div class="row" style="gap:22px"><strong style="font-size:76px;line-height:.95;color:${odds[0] >= 65 ? 'var(--good)' : odds[0] >= 40 ? '#ffcf6b' : 'var(--bad)'}">${odds[0]}%</strong><span style="font-size:20px">chance to win${hard ? ' on Knight' : ''},<br>${odds[1] ? `about ${Math.round(odds[1] / v.rules.speed)} minutes` : 'a desperate fight'}</span></div>` : ''}
    <div class="set"><label for="r-level">Difficulty${opt('level', Object.entries(LEVELS).map(([k, l]) => [k, `${l.name} (${l.text.toLowerCase()})`]), v.rules.level)}</label><label for="r-speed">Length${opt('speed', [[1, 'Up to 2 hours'], [1.5, 'Up to 80 minutes'], [2, 'Up to 1 hour']], v.rules.speed)}</label></div>
    ${isHost ? '<button class="btn main" style="font-size:21px;min-height:56px" data-act="start">Begin the siege</button>' : '<span class="soft">Waiting for the host to begin.</span>'}</div>
    <div class="scroll"><div class="wheel">${AT.map((p, i) => line(p, AT[(i + 1) % 8], bonds[i], 5)).join('')}${CLASSES.map((c, i) => `<img src="${FACE(i)}" alt="${c.name}" class="${has(i) ? 'on' : ''}" style="left:${(AT[i][0] - 42).toFixed(1)}px;top:${(AT[i][1] - 42).toFixed(1)}px">`).join('')}<div class="mid"><span class="ser" style="font-size:32px">${act.length === 0 ? 'No bonds' : act.length === 1 ? '1 bond' : `${act.length} bonds`}</span>${act.map((b) => `<span><strong class="gold">${b.name}</strong><br><span style="font-size:15px">${b.text}</span></span>`).join('')}</div></div></div></section>
  <section class="col"><span style="font-size:20px">Choosing for <strong>${esc(cur?.name)}</strong>. Mix your classes: neighbours on the wheel form a bond.</span>
    <div class="classes">${CLASSES.map((c, i) => `<button class="cls${has(i) ? ' on' : ''}" data-act="cls" data-i="${i}" aria-pressed="${cur?.cls === i}"><img src="${FACE(i)}" alt=""><span class="ser">${c.name}</span><span class="soft">${c.role}</span></button>`).join('')}</div></section></main>`;
}

// ---------------- the siege ----------------

export function game(v, me, isHost, code, ui, t) {
  const p = E.player(v, me); const m = E.mods(v); const free = !p.job; const left = Math.max(0, LIMIT - t) / v.rules.speed;
  const canLearn = CLASSES[p.cls].tree.some((_, i) => E.skillOpen(p, i) && p.pts >= E.skillCost(i));
  const tab = (k, l, dot) => `<button data-act="tab" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${l}${dot ? `<span class="dot">${dot}</span>` : ''}</button>`;
  const res = (n, x, r) => `<span title="${r}"><span class="soft">${n}</span> <strong>${N(Math.max(0, x))}</strong></span>`;
  const body = ui.tab === 'camp' ? camp(v, p, m, ui, t) : ui.tab === 'research' ? research(v, p) : siege(v, p, m, ui, t, left);
  return `<header class="top"><span class="brand ser">Crownbreak</span><nav aria-label="Main">${tab('siege', 'Siege', v.attack && ui.tab !== 'siege' && !v.attack.answers.includes(me) ? '!' : '')}${tab('camp', 'Camp')}${tab('research', 'Research', canLearn ? p.pts : '')}</nav>
    <div class="res">${res('Stone', v.stone, `+${Math.round(m.stone)} a minute`)}${res('Food', v.food, `+${Math.round(m.food)} a minute`)}${res('Gold', v.gold, `+${Math.round(m.gold)} a minute`)}<span><span class="soft">Morale</span> <strong class="${v.morale < 0.35 ? 'bad' : ''}">${Math.round(v.morale * 100)}%</strong></span><span><span class="soft">Camp</span> <strong class="${v.camp < 35 ? 'bad' : ''}">${Math.round(v.camp)}%</strong></span></div>
    <span class="row" style="gap:8px">${isHost && v.phase === 'playing' ? `<button class="btn sm" data-act="${v.paused ? 'resumeGame' : 'pauseGame'}">${v.paused ? 'Resume' : 'Pause'}</button>` : ''}<button class="btn sm" data-act="help">Help</button><button class="btn sm" data-act="arcade">All games</button><button class="btn sm" data-act="leave">Leave</button></span></header>
    ${v.paused ? `<div class="danger" style="border-radius:0;justify-content:center"><strong>The siege is paused.</strong>${isHost ? '<button class="btn sm" data-act="resumeGame">Resume</button>' : ''}</div>` : ''}
    ${ui.tab !== 'siege' && v.attack && v.phase === 'playing' ? `<div style="max-width:1384px;margin:14px auto 0;padding:0 28px">${danger(v, p, t)}</div>` : ''}${body}${code && ui.tab === 'siege' ? `<p class="soft" style="text-align:center;margin:-20px 0 24px">Room ${esc(code)}</p>` : ''}${free ? '' : ''}`;
}

function danger(v, p, t) {
  const a = v.attack; if (!a) return `<div class="danger calm"><span>${v.storm > t ? `<strong>Storm.</strong> Engines are slowed for ${clock((v.storm - t) / v.rules.speed)}.` : 'The castle is quiet. For now.'}</span></div>`;
  const A = ATTACKS[a.kind]; const done = a.answers.includes(p.id);
  return `<div class="danger" role="alert"><span><strong style="display:block;font-size:21px">${A.name} in ${clock((a.at - t) / v.rules.speed)}</strong>${A.text}. ${a.answers.length} of ${v.players.length} ready.</span><button class="btn" data-act="answer" ${dis(done)}>${done ? 'Ready' : A.button}</button></div>`;
}

function siege(v, p, m, ui, t, left) {
  const W = WALLS[v.wall]; const pct = Math.max(0, Math.min(100, v.hp / v.full * 100)); const sp = v.rules.speed;
  const road = v.march.filter((g) => g.at > t); const men = road.reduce((a, g) => a + g.men, 0); const eng = road.reduce((a, g) => a + g.eng, 0);
  const first = road.length ? Math.min(...road.map((g) => g.at)) - t : 0; const inMin = road.filter((g) => g.at - t <= 60).reduce((a, g) => a + g.men, 0);
  const k = Math.floor(p.men); const total = v.dps.men + v.dps.eng;
  const send = (n, l) => `<button class="btn${n === 'all' ? ' main' : ''}" style="flex:1 1 90px" data-act="send" data-n="${n}" ${dis(n === 'all' ? k < 1 : k < n)}>${l}</button>`;
  return `<section class="field" aria-label="The battlefield"><canvas id="field" width="1600" height="827" data-keep aria-hidden="true"></canvas>
    <div class="over l"><div class="row between"><h2 style="font-size:36px">${W.name}</h2><strong style="font-size:24px">${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%</strong></div><div class="hp" role="img" aria-label="Wall health ${Math.round(pct)} percent"><i style="width:${pct.toFixed(1)}%"></i></div><div class="five" role="img" aria-label="Wall ${v.wall + 1} of 5">${WALLS.map((_, i) => `<i class="${i < v.wall || v.result?.win ? 'done' : i === v.wall ? 'now' : ''}"></i>`).join('')}</div><div class="row between" style="margin-top:10px;gap:6px"><strong class="gold">${W.tip}</strong><span class="soft">${v.front.men < 1 ? 'Nobody is fighting!' : total > v.full * 0.0025 ? '' : 'Your army is too weak to dent it'}</span></div></div>
    <div class="over r"><strong style="display:block;font-size:34px;line-height:1.05">${clock(left)}</strong><span>to kill the king</span></div>
    ${ui.fallen ? `<div class="fallen ser" role="status">${esc(ui.fallen)}</div>` : ''}</section>
  <main class="wrap"><div class="grid3">
    <section class="col"><h2 style="font-size:30px">Send men: ${k} ready</h2><div class="row" style="gap:10px">${send(10, '10')}${send(25, '25')}${send('all', 'All')}</div>
      <div class="row" style="gap:10px"><button class="btn" style="flex:1" data-act="engine" data-n="1" ${dis(v.stone < ENGINE_COST)}>Build engine: ${ENGINE_COST} stone</button><button class="btn" data-act="engine" data-n="5" ${dis(v.stone < ENGINE_COST * 5)}>×5</button></div>
      <span class="soft">${k >= CAMP_CAP ? '<strong class="bad">Your camp is full.</strong> Send some men!' : 'You always send at least 1 man a minute, even while you’re away.'}</span></section>
    <section class="col"><div class="nums"><div><strong>${N(v.front.men)}</strong><span class="soft">men fighting</span></div><div><strong class="good">+${N(inMin)}</strong><span class="soft">arriving in a minute</span></div><div><strong class="bad">-${N(v.lossRate)}</strong><span class="soft">lost a minute</span></div></div>
      <span>${Math.round(v.front.eng)} engines at the wall. <span class="soft">${men || eng ? `On the road: ${[men ? `${N(men)} men` : '', eng ? `${eng} engine${eng === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ')}, first in ${clock(first / sp)}.` : 'Nobody on the road.'}</span></span></section>
    <section class="col">${danger(v, p, t)}<ul class="log">${v.log.slice(0, 4).map((l) => `<li class="${l.kind}"><span class="soft">${clock(l.t / sp)}</span> ${esc(l.text)}</li>`).join('')}</ul></section>
  </div><section class="team" aria-label="Your war band">${v.players.map((q, i) => `<div class="mate${q.away ? ' away' : ''}"><img src="${FACE(q.cls)}" alt="" style="border-color:${TEAM[i]}"><span><strong>${esc(q.name)}${q.id === p.id ? ' (you)' : ''}</strong><span class="soft">${q.ai ? `${CLASSES[q.cls].name}, AI ally` : q.standin ? 'Away, AI standing in' : q.away ? 'Away, still sending men' : `${CLASSES[q.cls].name}, ${N(q.men)} men ready`}</span></span></div>`).join('')}</section></main>`;
}

// ---------------- camp ----------------

const one = (x) => String(Math.round(x * 10) / 10);
function card(v, p, b, l, max, cost, kind, i, t, mult, own) {
  const val = (x) => b.text.replace('{}', one((b.base || 0) + b.per * x * mult)); const w = v.players.find((q) => q.job && q.job.kind === (kind === 'shared' ? 'sh' : 'cl') && q.job.i === i && (kind === 'shared' || q.cls === own));
  const mine = kind === 'shared' || own === p.cls; const full = l >= max;
  const foot = w ? `<div class="prog"><i style="width:${Math.min(100, (t - w.job.from) / (w.job.at - w.job.from) * 100).toFixed(1)}%"></i><span>${w.id === p.id ? 'Building' : esc(w.name)}: ${clock((w.job.at - t) / v.rules.speed)}</span></div>`
    : !mine ? `<span class="soft">Only a ${CLASSES[own].name} can build this.</span>` : `<button class="btn${!full && v.stone >= cost && !p.job ? ' main' : ''}" data-act="build" data-kind="${kind}" data-i="${i}" ${dis(full || p.job || v.stone < cost)}>${full ? 'Done' : `${l ? 'Upgrade' : 'Build'}: ${cost} stone`}</button>`;
  return `<article class="card"><img src="${IMG(`b-${b.img}`)}" alt=""><div class="in"><div class="row between"><h3>${b.name}</h3><strong class="gold">${l ? `Lv ${l}` : 'New'}</strong></div><div class="pips" aria-hidden="true">${Array.from({ length: max }, (_, k) => `<i class="${k < l ? 'on' : w && k === l ? 'work' : ''}"></i>`).join('')}</div><strong>${l ? val(l) : 'Not built yet'}</strong><span class="next">${full ? 'Fully upgraded' : `Next: ${val(l + 1)}`}</span>${foot}</div></article>`;
}
function camp(v, p, m, ui, t) {
  const c = v.cl[ui.cls] ? ui.cls : p.cls; const cs = [...new Set(v.players.map((q) => q.cls))].sort(); const k = E.countOf(v, c); const g = v.players.length / 4;
  return `<main class="wrap"><section class="col"><div class="row between"><h1>Camp</h1><span class="soft">${p.job ? 'You’re already building something.' : 'You can raise one building at a time.'}</span></div><div class="cards">${SHARED.map((b, i) => { const x = i === 2 ? b : { ...b, per: b.per * g, base: b.base * g }; return card(v, p, x, v.sh[i], SHARED_MAX, E.sharedCost(v, i, E.discount(v)), 'shared', i, t, 1); }).join('')}</div></section>
  <section class="col"><h2 style="font-size:40px">Class buildings</h2><div class="chips">${cs.map((x) => `<button class="chipb" data-act="view" data-i="${x}" aria-pressed="${x === c}"><img src="${FACE(x)}" alt="">${CLASSES[x].name}</button>`).join('')}</div>${k > 1 ? `<span class="soft">${k} ${CLASSES[c].name}s work these together, so they’re ${one(E.TUNE.stack[k])} times as strong.</span>` : ''}<div class="cards">${CLASSES[c].b.map((b, i) => card(v, p, b, v.cl[c][i], CLASS_MAX, E.classCost(v, c, i, E.discount(v, c)), 'class', i, t, E.TUNE.stack[k], c)).join('')}</div></section></main>`;
}

// ---------------- research ----------------

const POS = [[330, 24], [330, 214], [330, 404], [640, 24], [640, 214], [640, 404], [950, 214]];
function research(v, p) {
  const T = CLASSES[p.cls].tree; const has = (i) => p.sk.includes(i); const L = (i) => [POS[i][0], POS[i][1] + 71]; const R = (i) => [POS[i][0] + 264, POS[i][1] + 71];
  const nextPt = 1200 - v.t % 1200;
  return `<main class="wrap"><section class="row between"><div class="col" style="gap:4px"><h1>Research</h1><span style="font-size:20px">Earn a point for every wall you break and every ${Math.round(20 / v.rules.speed)} minutes.</span></div><span style="font-size:20px"><strong style="font-size:44px;color:var(--amber);line-height:1">${p.pts}</strong> point${p.pts === 1 ? '' : 's'} to spend<br><span class="soft">Next in ${clock(nextPt / v.rules.speed)}</span></span></section>
  <div class="scroll"><div class="tree">${[0, 1, 2].map((i) => line([250, 285], L(i), has(i), 3)).join('')}${[0, 1, 2].map((i) => line(R(i), L(i + 3), has(i + 3), 3)).join('')}${[3, 4, 5].map((i) => line(R(i), L(6), has(6) && has(i), 3)).join('')}
  <div class="hero"><img src="${FACE(p.cls)}" alt=""><span class="ser" style="font-size:36px">${CLASSES[p.cls].name}</span></div>
  ${T.map((n, i) => { const on = has(i); const can = !on && E.skillOpen(p, i) && p.pts >= E.skillCost(i); return `<button class="node${on ? ' on' : can ? ' can' : ''}" style="left:${POS[i][0]}px;top:${POS[i][1]}px" data-act="learn" data-i="${i}" ${dis(!can)}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n.icon]}"></path></svg>${i === 6 && !on ? '<span class="cost">2 points</span>' : ''}<strong>${n.name}</strong><span>${n.text}</span></button>`; }).join('')}</div></div></main>`;
}

// ---------------- pop-ups ----------------

export function welcomeBack(v, p) {
  const b = p.back; const mins = Math.max(1, Math.round(b.secs / 60)); const k = Math.floor(p.men); const row = (x, l) => `<div class="big"><strong>${x}</strong><span>${l}</span></div>`;
  return `<div class="modal" role="dialog" aria-modal="true" aria-label="Welcome back"><div class="box split"><img src="${FACE(p.cls)}" alt=""><div class="in"><div><h2 style="font-size:46px">Welcome back</h2><span class="soft" style="font-size:20px">You were away for ${mins} minute${mins === 1 ? '' : 's'}.${b.standin ? ' An AI stood in for you.' : ''}</span></div>${row(b.sent, `m${b.sent === 1 ? 'an' : 'en'} marched without you`)}${row(k, 'men waiting in your camp')}${row(p.pts, `research point${p.pts === 1 ? '' : 's'} to spend`)}
  ${k ? `<button class="btn main" style="min-height:56px;font-size:21px" data-act="backSend">Send all ${k} now</button>` : ''}<button class="btn" data-act="backClose">Back to the siege</button></div></div></div>`;
}
const WHY = { time: 'The relief army arrived. The castle is saved.', morale: 'Your army lost heart and fled.', camp: 'Your camp burned to the ground.' };
export function over(v, isHost, solo) {
  const r = v.result; const h = (x) => `<th scope="col">${x}</th>`;
  return `<div class="modal" role="dialog" aria-modal="true" aria-label="${r.win ? 'Victory' : 'Defeat'}"><div class="box"><div class="in"><div class="row" style="gap:22px;flex-wrap:nowrap"><img src="${IMG('c-king')}" alt="The king" style="width:120px;height:140px;object-fit:cover;object-position:50% 20%;border-radius:10px;flex:none;${r.win ? 'filter:grayscale(1) brightness(.6);transform:rotate(-8deg)' : ''}"><div><h2 style="font-size:46px;color:${r.win ? 'var(--amber)' : 'var(--bad)'}">${r.win ? 'The king is dead' : 'The king still sits'}</h2><span style="font-size:20px">${r.win ? `You broke all five walls in ${clock(r.t / v.rules.speed)}.` : `${WHY[r.why]} You reached ${WALLS[r.wall].name.replace('The ', 'the ')}.`}</span></div></div>
  <table><thead><tr>${h('')}${h('Men sent')}${h('Engines')}${h('Upgrades')}${h('Attacks answered')}</tr></thead><tbody>${v.players.map((p) => `<tr><td>${esc(p.name)} <span class="soft">${CLASSES[p.cls].name}</span></td><td>${N(p.stats.men)}</td><td>${p.stats.eng}</td><td>${p.stats.built}</td><td>${p.stats.answers}</td></tr>`).join('')}</tbody></table>
  <div class="row">${isHost ? '<button class="btn main" data-act="again">Back to the war band</button>' : '<span class="soft">Waiting for the host to start again.</span>'}<button class="btn" data-act="leave">${solo ? 'Main menu' : 'Leave'}</button></div></div></div></div>`;
}
export function help() {
  return `<div class="modal" data-act="helpBg" role="dialog" aria-modal="true" aria-label="How to play"><div class="box"><div class="in"><h2 style="font-size:42px">How to play</h2><ol>
    <li><strong>Send men.</strong> Food and gold hire men into your camp by themselves. Send them to the front often: they take a few minutes to get there, and the castle never stops killing.</li>
    <li><strong>Match the wall.</strong> Stone walls fall to engines, which cost stone. Streets and halls are won by men. The Siege screen tells you which to bring.</li>
    <li><strong>Upgrade.</strong> Every building in Camp gives the whole army a buff. Stone is shared, so talk about what to spend it on. AI allies only use their own share.</li>
    <li><strong>Research.</strong> Each class has its own skills. You get about eight points in a siege.</li>
    <li><strong>Answer attacks.</strong> When the castle strikes back, press the red button. The more of you who do, the less it hurts.</li>
    <li><strong>You win</strong> by breaking all five walls. You lose if time runs out, morale hits zero or your camp burns down. If you fall behind, villagers rally to help. If you race ahead, the king calls up more guards.</li></ol>
    <span class="soft">Need a break? Your camp keeps sending a man a minute, and the rest wait for you. If you’re gone for 10 minutes, an AI stands in until you come back.</span>
    <button class="btn main" data-act="helpClose">Got it</button></div></div></div>`;
}
