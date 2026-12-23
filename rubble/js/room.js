// Friends mode. Everyone gets the same city and the same weapon and plays on their own screen;
// the host only keeps the scores and says when the next city starts.
import { hostRoom, joinRoom } from '../../shared/net.js';
import { ARMS } from './data.js';
const PREFIX = 'rubble-v1-', MAX = 4;
export const LADDERS = { short: ['broadside', 'quake', 'atomic'], full: ['broadside', 'rockets', 'quake', 'tornado', 'atomic', 'blackhole'] };
const code5 = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => A[b % A.length]).join(''); };
const seed = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 1e9;
const clean = (n) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player', money = (v) => (Number.isFinite(v) ? Math.min(1e8, Math.max(0, Math.round(v))) : 0);

export class Room {
  constructor({ local, token, onState, onEnd }) { Object.assign(this, { local, token, onState, onEnd, s: null, me: null, host: false, net: null, ids: new Map() }); }
  // ---------- host ----------
  async open(name) {
    this.host = true; this.code = code5(); this.me = 'p0'; this.s = { code: this.code, phase: 'lobby', ladder: 'short', round: 0, seed: 0, weapon: null, players: [this.seat('p0', name)] }; this.tokens = { [this.token]: 'p0' };
    this.net = await hostRoom(this.code, this.local, { onData: (c, m) => this.heard(c, m), onClose: (c) => { const p = this.player(this.ids.get(c)); this.ids.delete(c); if (p && ![...this.ids.values()].includes(p.id)) { p.on = false; if (this.s.phase === 'lobby') { this.s.players = this.s.players.filter((q) => q !== p); for (const t in this.tokens) if (this.tokens[t] === p.id) delete this.tokens[t]; } this.push(); } } }, PREFIX); this.push();
  }
  seat(id, name) { return { id, name: clean(name), on: true, scores: [], live: 0, left: 2, done: false }; }
  player(id) { return this.s?.players.find((p) => p.id === id); }
  heard(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') {
      const token = String(m.token || '').slice(0, 80), id = Object.hasOwn(this.tokens, token) ? this.tokens[token] : null; let p = id && this.player(id);
      if (!p) { if (this.s.phase !== 'lobby') return this.net.send(c, { t: 'no', why: 'That game has already started.' }); if (this.s.players.length >= MAX) return this.net.send(c, { t: 'no', why: 'That room is full.' }); let n = 1; while (this.player('p' + n)) n++; p = this.seat('p' + n, m.name); this.s.players.push(p); this.tokens[token] = p.id; }
      p.on = true; this.ids.set(c, p.id); this.net.send(c, { t: 'you', id: p.id }); return this.push();
    }
    const p = this.player(this.ids.get(c)); if (p) this.report(p, m);
  }
  report(p, m) { if (this.s.phase !== 'play' || m.round !== this.s.round || p.done) return; p.live = money(m.v); p.left = m.left > 0 ? Math.min(2, Math.floor(m.left)) : 0; if (m.t === 'done') { p.done = true; p.left = 0; p.scores[this.s.round] = p.live; } this.push(); }
  ladder(k) { if (LADDERS[k] && this.s.phase !== 'play') { this.s.ladder = k; this.push(); } }
  begin() { this.s.round = -1; for (const p of this.s.players) p.scores = []; this.advance(); }
  advance() { // also the way past someone who has gone quiet: they score what they had
    const l = LADDERS[this.s.ladder]; if (this.s.round >= 0) for (const p of this.s.players) p.scores[this.s.round] ??= p.live; if (this.s.round + 1 >= l.length) { this.s.phase = 'over'; return this.push(); }
    this.s.round++; this.s.phase = 'play'; this.s.seed = seed(); this.s.weapon = l[this.s.round]; this.s.rounds = l.length; for (const p of this.s.players) Object.assign(p, { live: 0, left: 2, done: false }); this.push();
  }
  again() { this.s.phase = 'lobby'; this.s.players = this.s.players.filter((p) => p.on); for (const p of this.s.players) Object.assign(p, { scores: [], live: 0, left: 2, done: false }); this.push(); }
  push() { this.net?.broadcast({ t: 'state', s: this.s }); this.onState(this.s); }
  // ---------- friend ----------
  async join(code, name) {
    this.code = code; let hello; const heard = new Promise((ok, no) => { hello = { ok, no }; });
    this.net = await joinRoom(code, this.local, { onData: (m) => { if (m.t === 'you') { this.me = m.id; hello.ok(); } else if (m.t === 'end') { if (!this.shut) this.onEnd('The host closed the room.'); } else if (m.t === 'no') hello.no(new Error(m.why)); else if (m.t === 'state' && m.s?.players && (!m.s.weapon || ARMS[m.s.weapon])) { this.s = m.s; if (this.me) this.onState(m.s); } }, onClose: () => { if (!this.shut) this.onEnd('Lost the connection to the host.'); } }, PREFIX);
    this.net.send({ t: 'hi', name: clean(name), token: this.token }); const late = setTimeout(() => hello.no(new Error("The room didn't answer. Check the code with the host.")), 9000);
    try { await heard; } catch (e) { this.leave(); throw e; } finally { clearTimeout(late); } if (this.s) this.onState(this.s);
  }
  // ---------- both ----------
  tell(kind, v, left) { const m = { t: kind, v: money(v), left, round: this.s.round }; if (this.host) this.report(this.player('p0'), m); else this.net.send(m); }
  total(p) { return p.scores.reduce((a, v) => a + (v || 0), 0) + (p.done || this.s.phase !== 'play' ? 0 : p.live); }
  table() { return [...this.s.players].sort((a, b) => this.total(b) - this.total(a)); }
  allDone() { return this.s.players.every((p) => p.done || !p.on); }
  leave() { this.shut = true; const n = this.net; this.net = null; if (this.host) { n?.broadcast({ t: 'end' }); setTimeout(() => n?.close(), 300); } else n?.close(); }
}
