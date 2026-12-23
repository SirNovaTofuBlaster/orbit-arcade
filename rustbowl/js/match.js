// The tournament: who is driving, what they own, prize money and the order of play. Plain data, no clock of its own.
import { Sim, build } from './sim.js';

export class RuleError extends Error {}
export const PARTS = [
  ['ram', 'Front ram', 'Hit harder, dent less at the front'], ['sides', 'Side plates', 'For when you get T-boned'], ['rear', 'Rear guard', 'Reverse into people safely'], ['cage', 'Roll cage', 'Less damage from everything'],
  ['engine', 'Engine', 'More speed and pull'], ['tyres', 'Tyres', 'More grip on the dirt'], ['steering', 'Steering', 'Tighter turns'], ['bottle', 'Nitro tank', 'Nitro lasts longer'], ['tank', 'Blast shield', 'Explosions hurt you less'], ['welder', 'On-board welder', 'Slowly patches itself up'],
];
export const COST = [300, 700, 1500];
export const PAINTS = [['Red', '#e2402c'], ['Blue', '#2f7fe0'], ['Yellow', '#f2b81c'], ['Bone', '#ece6d8'], ['Green', '#3f8f4f'], ['Purple', '#7d5bbf'], ['Orange', '#e07a2f'], ['Teal', '#2ba6a0'], ['Pink', '#d1588c'], ['Slate', '#4a5058'], ['Brown', '#8b4a2b'], ['Olive', '#5a6b2f']];
export const BODIES = ['Saloon', 'Estate', 'Pickup'];
export const SKILLS = ['Easy', 'Normal', 'Hard'];
export const ROUND_TIME = 180, WAIT = 3.4, GARAGE_MS = 60000, RESULTS_MS = 14000, START_CASH = 1000;
const BOTS = ['Bruiser', 'Violet', 'Rusty', 'Hearse', 'Tealeaf', 'Magda', 'Biscuit', 'Moss', 'Clanger', 'Duchess', 'Sprocket', 'Grim'];
const ORDER = ['ram', 'sides', 'engine', 'cage', 'tyres', 'rear', 'tank', 'steering', 'bottle', 'welder'];
const PLACE = [600, 400, 250, 100];

export const stripeOf = (paint) => (paint === 3 ? '#d6331f' : [2, 7, 9].includes(paint) ? '#22201f' : '#f5efe0');
export const look = (d) => ({ colour: PAINTS[d.paint][1], stripe: stripeOf(d.paint), number: d.number, style: d.body, up: d.up });
const cleanName = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Driver';
const freePaint = (s) => { for (let i = 0; i < PAINTS.length; i++) if (!s.drivers.some((d) => d.paint === i)) return i; return Math.floor(Math.random() * PAINTS.length); };

export function newLobby() { return { rev: 1, phase: 'lobby', round: 0, rules: { rounds: 5, cars: 12, skill: 1 }, hostId: null, drivers: [], until: 0, results: null }; }
export const driver = (s, id) => s.drivers.find((d) => d.id === id);
export const people = (s) => s.drivers.filter((d) => !d.bot);
const blank = (s) => ({ number: 2 + Math.floor(Math.random() * 97), body: s.drivers.length % 3, paint: freePaint(s), up: {}, cash: START_CASH, score: 0, wrecks: 0, ready: false });

export function addPlayer(s, id, name) {
  if (people(s).length >= 4) throw new RuleError('This room is full (4 players).');
  const d = { id, name: cleanName(name), bot: false, online: true, ...blank(s) };
  if (s.phase !== 'lobby') { // latecomers take over a computer car's seat for the next round, with the going rate to spend
    const seat = s.drivers.filter((o) => o.bot).sort((a, b) => a.score - b.score)[0], live = people(s);
    d.cash = START_CASH + (s.round - 1) * 900; d.late = s.phase === 'race'; d.score = live.length ? Math.min(...live.map((o) => o.score)) : 0; if (seat) s.drivers.splice(s.drivers.indexOf(seat), 1);
  }
  if (!s.hostId) s.hostId = id; s.drivers.splice(people(s).length, 0, d); s.rev++; return d;
}
export function removePlayer(s, id) { s.drivers = s.drivers.filter((d) => d.id !== id); s.rev++; }
export function setRule(s, key, value) {
  if (s.phase !== 'lobby') throw new RuleError('Settings can only change before the game.'); const ok = { rounds: [1, 3, 5, 7], cars: [4, 6, 8, 10, 12], skill: [0, 1, 2] }[key], v = Number(value);
  if (!ok?.includes(v)) throw new RuleError("That setting isn't available."); s.rules[key] = v; s.rev++;
}
export function setLook(s, id, o) {
  const d = driver(s, id); if (!d || !['lobby', 'garage', 'results'].includes(s.phase)) throw new RuleError('You can only change your car in the garage.');
  if (BODIES[o.body]) d.body = o.body; if (PAINTS[o.paint]) d.paint = o.paint; s.rev++;
}
export function buy(s, id, part) {
  const d = driver(s, id); if (!d || s.phase !== 'garage') throw new RuleError('The garage is closed.'); if (!PARTS.some((p) => p[0] === part)) return;
  const l = d.up[part] || 0; if (l >= 3) throw new RuleError('That part is fully upgraded.'); if (d.cash < COST[l]) throw new RuleError("You can't afford that yet.");
  d.cash -= COST[l]; d.up[part] = l + 1; s.rev++;
}
export function sell(s, id, part) { const d = driver(s, id), l = d?.up[part] || 0; if (!l || s.phase !== 'garage') return; d.cash += COST[l - 1]; d.up[part] = l - 1; s.rev++; }

export function start(s, now) {
  if (s.phase !== 'lobby') return; s.drivers = people(s);
  const names = [...BOTS].sort(() => Math.random() - 0.5); while (s.drivers.length < s.rules.cars) s.drivers.push({ id: `bot${s.drivers.length}`, name: names[s.drivers.length % names.length], bot: true, online: true, ...blank(s) });
  for (const d of s.drivers) Object.assign(d, { up: {}, cash: START_CASH, score: 0, wrecks: 0 }); s.round = 0; s.results = null; garage(s, now);
}
export function garage(s, now) {
  s.phase = 'garage'; s.round++; s.until = now + GARAGE_MS; for (const d of s.drivers) { d.ready = d.bot; d.late = false; if (d.bot) shop(s, d); }
  while (s.drivers.length > s.rules.cars && s.drivers.some((d) => d.bot)) s.drivers.splice(s.drivers.findLastIndex((d) => d.bot), 1); s.rev++;
}
// computer drivers spend part of their winnings, more of it on harder settings
function shop(s, d) {
  const keep = d.cash * [0.65, 0.3, 0][s.rules.skill], want = [...ORDER].sort(() => Math.random() - 0.5);
  for (let i = 0; i < 12; i++) { const p = want.filter((k) => (d.up[k] || 0) < 3 && COST[d.up[k] || 0] <= d.cash - keep).sort((a, b) => (d.up[a] || 0) - (d.up[b] || 0) - (Math.random() < 0.4 ? 1 : 0))[0]; if (!p) break; d.cash -= COST[d.up[p] || 0]; d.up[p] = (d.up[p] || 0) + 1; }
}
export function setReady(s, id, on) { const d = driver(s, id); if (d && s.phase === 'garage') { d.ready = !!on; s.rev++; } }
export const allReady = (s) => people(s).filter((d) => d.online).every((d) => d.ready);

export function carList(s) { return s.drivers.filter((d) => !d.late).map((d) => ({ id: d.id, name: d.name, human: !d.bot, bot: d.bot || !d.online, skill: d.bot ? s.rules.skill : 1, ...look(d), up: { ...d.up } })); }
export function race(s) { s.phase = 'race'; s.race = carList(s); s.raceId = `${s.round}-${Math.random().toString(36).slice(2, 7)}`; s.rev++; return new Sim({ cars: s.race.map(({ id, ...c }) => ({ ...c, who: id })), time: ROUND_TIME, wait: WAIT }); }

// over when one car is left, time runs out, or no person is still driving
export function finished(sim) {
  const alive = sim.cars.filter((c) => !c.out), over = alive.length < 2 || sim.left <= 0 || (sim.cars.some((c) => c.human) && !alive.some((c) => c.human && !c.gone));
  if (!over) { sim.doneAt = 0; return false; } sim.doneAt ||= sim.t; return sim.t - sim.doneAt > (sim.left <= 0 ? 0.5 : 3.5);
}
export function settle(s, sim, now) {
  sim.cars.filter((c) => !c.out).sort((a, b) => b.hull - a.hull).forEach((c, i) => { c.place = i + 1; });
  s.results = sim.cars.map((c) => {
    const d = driver(s, c.who), bonus = PLACE[c.place - 1] || 0, score = c.score + bonus, prize = Math.round((400 + score * 0.3) / 10) * 10; if (d) { d.score += score; d.wrecks += c.wrecks; d.cash += prize; }
    return { id: c.who, name: c.name, colour: c.colour, place: c.place, wrecks: c.wrecks, hits: c.score, bonus, score, prize, total: d?.score ?? score, human: c.human };
  }).sort((a, b) => b.score - a.score); s.phase = 'results'; s.until = now + RESULTS_MS; s.rev++;
}
export function next(s, now) { if (s.phase !== 'results') return; if (s.round >= s.rules.rounds) { s.phase = 'over'; s.rev++; } else garage(s, now); }
export const standings = (s) => [...s.drivers].sort((a, b) => b.score - a.score);
export function again(s) { if (s.phase !== 'over') return; s.phase = 'lobby'; s.round = 0; s.results = null; s.drivers = people(s).filter((d) => d.online); for (const d of s.drivers) Object.assign(d, { up: {}, cash: START_CASH, score: 0, wrecks: 0, ready: false }); s.rev++; }
export const stats = (up) => { const b = build(up), pc = (v, lo, hi) => Math.round(Math.max(6, Math.min(100, (v - lo) / (hi - lo) * 100))); return [['Speed', pc(b.top, 17, 28)], ['Pull', pc(b.power, 9, 26)], ['Grip', pc(b.grip, 3.5, 9.2)], ['Armour', pc(4 - (b.front + b.side + b.rear) * b.all, 0.7, 2.7)], ['Hitting power', pc(b.ram * b.mass, 0.7, 2.6)]]; };
