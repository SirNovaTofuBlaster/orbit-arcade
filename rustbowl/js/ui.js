import * as M from './match.js';
import { POWERS } from './sim.js';
import { POWER_COL } from './scene.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cash = (n) => `$${Math.round(n).toLocaleString('en-GB')}`, num = (n) => Math.round(n).toLocaleString('en-GB');
const dot = (c) => `<span class="dot" style="background:${c}"></span>`, paint = (d) => M.PAINTS[d.paint][1];
const ink = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 125 ? '#14110e' : '#ffffff'; };
const opts = (list, cur) => list.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('');

export function home({ name, code, saved, solo, busy, error, no3d }) {
  const off = busy || no3d ? 'disabled' : '';
  return `<main class="front"><div class="title"><h1>Rustbowl</h1><p style="margin-top:6px;font-size:18px">Smash everyone else to scrap. Spend the prize money on armour. Do it again.</p></div>
    ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}${no3d ? '<p class="err" role="alert">Rustbowl needs 3D graphics, and they\'re switched off in this browser. Try Chrome, Edge or Firefox with hardware acceleration on.</p>' : ''}
    <div class="panel"><label class="f" style="max-width:320px">Your name<input type="text" id="name" maxlength="14" value="${esc(name)}" autocomplete="nickname"></label></div>
    <div class="cards">
      <div class="panel"><h2>Solo</h2><p>You against the computer drivers.</p>${solo ? `<button class="btn" data-act="soloResume" ${off}>Carry on</button>` : ''}<button class="btn main" data-act="solo" ${off}>Play solo</button></div>
      <div class="panel"><h2>Host</h2><p>Open a room for up to 3 friends. Keep your tab open while you play.</p>${saved ? `<button class="btn" data-act="resume" ${off}>Resume room ${esc(saved)}</button>` : ''}<button class="btn main" data-act="host" ${off}>${busy === 'host' ? 'Opening…' : 'Host a game'}</button></div>
      <div class="panel"><h2>Join</h2><label class="f">Room code<input type="text" id="code" maxlength="6" value="${esc(code)}" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"></label><button class="btn main" data-act="join" ${off}>${busy === 'join' ? 'Joining…' : 'Join'}</button></div>
    </div>
    <div class="row between"><a class="btn" href="../">All games</a></div></main>`;
}
export const waiting = (t) => `<main class="front"><div class="panel" style="align-self:center">${esc(t)}</div></main>`;

const looks = (d) => `<div class="pick" role="group" aria-label="Body">${M.BODIES.map((n, i) => `<button class="btn small" data-act="look" data-body="${i}" aria-pressed="${d.body === i}">${n}</button>`).join('')}</div>
  <div class="pick" role="group" aria-label="Paint">${M.PAINTS.map(([n, c], i) => `<button class="paint" style="background:${c}" data-act="look" data-paint="${i}" aria-label="${n}" aria-pressed="${d.paint === i}"></button>`).join('')}</div>`;
const stats = (d) => `<div class="stats">${M.stats(d.up).map(([n, v]) => `<span>${n}</span><span class="bar"><i style="width:${v}%"></i></span>`).join('')}</div>`;

export function lobby(s, me, host, solo, url) {
  const d = M.driver(s, me), n = M.people(s).length, r = s.rules;
  return `<main class="shop" data-k="lobby"><div class="head"><h1>Rustbowl</h1></div><div class="under panel">${looks(d)}</div>
    <section class="side"><div class="inline col">${looks(d)}</div>
      ${solo ? '<h2>Solo game</h2>' : `<div class="row between"><div><span class="soft">Room code</span><div class="code">${esc(s.code)}</div></div><button class="btn" data-act="copy" data-url="${esc(url)}">Copy invite link</button></div>
      <div>${M.people(s).map((p) => `<div class="who">${dot(paint(p))}<strong>${esc(p.name)}${p.id === me ? ' (you)' : ''}</strong>${p.online ? '' : '<span class="soft">offline</span>'}${host && p.id !== me ? `<button class="btn small" data-act="kick" data-id="${esc(p.id)}">Remove</button>` : ''}</div>`).join('')}</div>`}
      <div class="rules"><label class="f">Rounds<select data-rule="rounds" ${host ? '' : 'disabled'}>${opts([1, 3, 5, 7].map((v) => [v, v]), r.rounds)}</select></label><label class="f">Cars<select data-rule="cars" ${host ? '' : 'disabled'}>${opts([4, 6, 8, 10, 12].map((v) => [v, v]), r.cars)}</select></label><label class="f">Computer<select data-rule="skill" ${host ? '' : 'disabled'}>${opts(M.SKILLS.map((v, i) => [i, v]), r.skill)}</select></label></div>
      <p class="soft">${r.cars - n > 0 ? `${r.cars - n} computer driver${r.cars - n > 1 ? 's' : ''} will fill the other cars.` : 'No computer drivers.'} You start with ${cash(M.START_CASH)} to spend.</p>
      ${host ? '<button class="btn main" data-act="start">Start</button>' : '<p>Waiting for the host to start.</p>'}
      <div class="row"><button class="btn small" data-act="help">How to play</button><button class="btn small" data-act="leave">Leave</button><button class="btn small" data-act="arcade">All games</button></div></section></main>`;
}

export function garage(s, me, solo, left) {
  const d = M.driver(s, me), others = M.people(s).filter((p) => p.id !== me);
  const parts = M.PARTS.map(([k, name, text]) => { const l = d.up[k] || 0, full = l === 3, c = M.COST[l]; return `<div class="part"><div><h3>${name}</h3><p>${text}</p></div><div class="pips" role="img" aria-label="Level ${l} of 3">${[0, 1, 2].map((i) => `<i class="${l > i ? 'on' : ''}"></i>`).join('')}</div><button class="minus" data-act="sell" data-part="${k}" aria-label="Take one level off ${name}" ${l ? '' : 'disabled'}>−</button><button class="buy" data-act="buy" data-part="${k}" aria-label="${full ? `${name} is full` : `Upgrade ${name} for ${cash(c)}`}" ${full || c > d.cash ? 'disabled' : ''}>${full ? 'Full' : cash(c)}</button></div>`; }).join('');
  return `<main class="shop" data-k="garage"><div class="head"><h2>Round ${s.round} of ${s.rules.rounds}</h2><button class="btn small" data-act="arcade">All games</button><button class="btn small" data-act="leave">Leave</button></div>
    <div class="under panel">${stats(d)}${looks(d)}</div>
    <section class="side"><div class="row between"><div><span class="soft">To spend</span><div class="num" style="font-size:42px;color:var(--yellow)">${cash(d.cash)}</div></div><button class="btn main" data-act="ready" aria-pressed="${d.ready}">${solo ? 'Race' : d.ready ? 'Waiting…' : `Ready (${left})`}</button></div>
      ${others.length ? `<div>${others.map((p) => `<div class="who">${dot(paint(p))}<strong>${esc(p.name)}</strong><span class="soft">${!p.online ? 'offline' : p.ready ? 'Ready' : 'In the garage'}</span></div>`).join('')}</div>` : ''}
      <div data-k="parts">${parts}</div><div class="inline col">${looks(d)}</div></section></main>`;
}

const tone = (v) => (v > 70 ? '#8fd694' : v > 40 ? '#f2b81c' : v > 8 ? '#f0672c' : '#8c1d14');
export function hud({ s, sim, me, watching, feed, big, muted, lag }) {
  const c = sim.cars[me], left = Math.max(0, Math.ceil(sim.left)), humans = sim.cars.filter((o) => o.human), list = (humans.length > 1 ? humans : [...sim.cars].sort((a, b) => b.score - a.score).slice(0, 4)).slice().sort((a, b) => b.score - a.score); if (humans.length < 2 && c && !list.includes(c)) list[3] = c;
  const alive = sim.cars.filter((o) => !o.out).length, it = c && !c.out && c.item;
  return `<div class="hud" data-k="hud"><section class="panel scores" aria-label="Scores">${list.map((o) => `<div class="who${o.out ? ' out' : ''}">${dot(o.colour)}<strong>${esc(o === c ? 'You' : o.name)}</strong><span class="num">${num(o.score)}</span></div>`).join('')}<div class="left soft">${alive} of ${sim.cars.length} cars running</div></section>
    <div class="panel clock num">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div>
    <div class="menu"><button class="btn small" data-act="mute" aria-pressed="${muted}">${muted ? 'Sound off' : 'Sound on'}</button><button class="btn small" data-act="leave">Leave</button></div>
    <div class="feed" aria-live="polite">${feed.map((f) => `<div>${esc(f.text)}</div>`).join('')}${lag ? '<div>Connection is slow</div>' : ''}</div>
    ${c && !c.out ? `<div class="panel mycar"><svg width="58" height="96" viewBox="0 0 62 104" role="img" aria-label="Front ${Math.round(c.zone.f)}, back ${Math.round(c.zone.b)}, left ${Math.round(c.zone.l)}, right ${Math.round(c.zone.r)} percent"><path d="M14 4h34l4 24H10z" fill="${tone(c.zone.f)}"></path><path d="M10 76h42l-4 24H14z" fill="${tone(c.zone.b)}"></path><path d="M9 31h13v42H9z" fill="${tone(c.zone.l)}"></path><path d="M40 31h13v42H40z" fill="${tone(c.zone.r)}"></path><path d="M25 31h12v42H25z" fill="#6d6256"></path></svg><div><div class="num">${Math.ceil(c.hull)}%</div><span class="soft">car left</span></div></div>` : `<div class="panel mycar"><strong>${c ? 'You\'re out.' : 'You join next round.'} ${watching ? `Watching ${esc(watching)}` : ''}</strong></div>`}
    ${it ? `<button class="item" data-act="use" style="background:${POWER_COL[it]}"><b>${POWERS[it].name}</b>Press E to use</button>` : ''}
    ${big ? `<div class="big">${big}</div>` : ''}</div>`;
}

const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
export function results(s, me, host, solo, left) {
  const r = s.results, mine = r.find((q) => q.id === me), top = r.slice(0, 8), list = mine && !top.includes(mine) ? [...top.slice(0, 7), mine] : top;
  return `<div class="overlay" data-k="results"><section class="panel" role="dialog" aria-modal="true" aria-label="Round results"><h2>Round ${s.round}: ${r[0].id === me ? 'you won it' : `${esc(r[0].name)} won it`}</h2>
    ${table(['', 'Driver', 'Hits', 'Wrecks', 'Bonus', 'Score', 'Prize'], list.map((q) => `<tr class="${q.id === me ? 'me' : ''}"><td>${r.indexOf(q) + 1}</td><td>${dot(q.colour)}${esc(q.name)}</td><td>${num(q.hits - q.wrecks * 500)}</td><td>${q.wrecks}</td><td>${num(q.bonus)}</td><td>${num(q.score)}</td><td>${cash(q.prize)}</td></tr>`).join(''))}
    ${host ? `<button class="btn main" data-act="next">${s.round >= s.rules.rounds ? 'Final scores' : 'To the garage'}${solo ? '' : ` (${left})`}</button>` : `<p class="soft">${s.round >= s.rules.rounds ? 'Final scores' : 'Garage opens'} in ${left}</p>`}</section></div>`;
}
export function over(s, me, host) {
  const r = M.standings(s), mine = r.findIndex((d) => d.id === me), top = r.slice(0, 8), list = mine >= 8 ? [...top.slice(0, 7), r[mine]] : top;
  return `<div class="overlay" data-k="over"><section class="panel" role="dialog" aria-modal="true" aria-label="Final scores"><h1>${r[0].id === me ? 'You win!' : `${esc(r[0].name)} wins`}</h1><p>${mine === 0 ? '' : mine > 0 ? `You came ${mine + 1}${['th', 'st', 'nd', 'rd'][(mine + 1) % 10 > 3 || (mine + 1 > 10 && mine + 1 < 14) ? 0 : (mine + 1) % 10]} of ${r.length}.` : ''}</p>
    ${table(['', 'Driver', 'Wrecks', 'Score'], list.map((d) => `<tr class="${d.id === me ? 'me' : ''}"><td>${r.indexOf(d) + 1}</td><td>${dot(paint(d))}${esc(d.name)}</td><td>${d.wrecks}</td><td>${num(d.score)}</td></tr>`).join(''))}
    <div class="row">${host ? '<button class="btn main" data-act="again">Play again</button>' : '<span>Waiting for the host.</span>'}<button class="btn" data-act="leave">Leave</button><button class="btn" data-act="arcade">All games</button></div></section></div>`;
}
export const help = () => `<div class="overlay" data-act="helpBg" data-k="help"><section class="panel" role="dialog" aria-modal="true" aria-label="How to play"><h2>How to play</h2>
  <p><strong>Hit people.</strong> Points come from damage, and 500 more for each wreck. The last cars running get a bonus.</p>
  <p><strong>Aim for the side.</strong> Your front is tough and their doors aren't. The faster car does more damage and takes less.</p>
  <p><strong>Watch your car.</strong> A smashed front makes you slow, and a smashed side pulls you that way.</p>
  <p><strong>Grab power-ups.</strong> You can hold one at a time. Red barrels explode.</p>
  <p><strong>Spend your prize money</strong> in the garage between rounds. Your car is fixed for free, and the best total score wins.</p>
  ${table(['', 'Controls', ''], [['Drive', 'W A S D or arrow keys'], ['Drift', 'Space'], ['Use power-up', 'E or right-click'], ['Mouse', 'Hold the left button where you want to go'], ['Phone', 'Turn it sideways and use the stick'], ['Gamepad', 'Stick, triggers, B to drift, X for power-up']].map(([a, b]) => `<tr><td></td><td>${a}</td><td>${b}</td></tr>`).join(''))}
  <button class="btn main" data-act="helpClose">Got it</button></section></div>`;
export { ink };
