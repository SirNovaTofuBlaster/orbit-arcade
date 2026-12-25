// Who's in, who plays what, and passing messages between browsers.
import { hostRoom, joinRoom } from '../../shared/net.js';
import { CLASSES } from './sim.js';
const PREFIX = 'boarded-v5-', KEYS = Object.keys(CLASSES), code5 = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(5))].map((b) => A[b % A.length]).join(''); };
export const clean = (n) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
export class Room {
  constructor(o) { Object.assign(this, o, { host: false, net: null, me: null, s: null, conns: new Map(), tokens: {} }); }
  who(id) { return this.s?.players.find((p) => p.id === id); }
  free(want) { const used = this.s.players.map((p) => p.k); const ok = (k) => KEYS.includes(k) && !used.includes(k) && (this.s.phase === 'lobby' || !this.team || this.team.includes(k)); return ok(want) ? want : KEYS.find(ok); }
  async open(name, k) { this.host = true; this.code = code5(); this.me = 'p0'; this.tokens[this.token] = 'p0'; this.s = { code: this.code, phase: 'lobby', players: [{ id: 'p0', name: clean(name), k, on: true }] }; this.net = await hostRoom(this.code, this.local, { onData: (c, m) => this.heard(c, m), onClose: (c) => { const p = this.who(this.conns.get(c)); this.conns.delete(c); if (p && ![...this.conns.values()].includes(p.id)) { p.on = false; if (this.s.phase === 'lobby') this.s.players = this.s.players.filter((q) => q !== p); this.onGone?.(p); this.push(); } } }, PREFIX); this.push(); }
  heard(c, m) {
    if (!m || typeof m !== 'object') return; if (m.t === 'hi') { const token = String(m.token || '').slice(0, 80), id = Object.hasOwn(this.tokens, token) ? this.tokens[token] : null; let p = id && this.who(id); if (!p) { if (this.s.players.length >= 4) return this.net.send(c, { t: 'no', why: 'That room is full.' }); let n = 1; while (this.who('p' + n)) n++; p = { id: 'p' + n, name: clean(m.name), k: this.free(m.k), on: true }; this.s.players.push(p); this.tokens[token] = p.id; } p.on = true; this.conns.set(c, p.id); this.net.send(c, { t: 'you', id: p.id }); this.push(); if (this.s.phase === 'play') this.onJoin?.(p, c); return; }
    const p = this.who(this.conns.get(c)); if (!p) return; if (m.t === 'pick') return this.pick(p, m.k); this.onInput?.(p, m, c);
  }
  pick(p, k) { if (this.s.phase !== 'lobby' || !KEYS.includes(k) || this.s.players.some((q) => q.k === k)) return; p.k = k; this.push(); }
  choose(k) { if (this.host) this.pick(this.who('p0'), k); else this.net.send({ t: 'pick', k }); }
  phase(v) { this.s.phase = v; if (v === 'lobby') this.s.players = this.s.players.filter((p) => p.on); this.push(); }
  push() { this.net?.broadcast({ t: 'room', s: this.s }); this.onRoom(this.s); }
  async join(code, name, k) {
    this.code = code; let ok, no; const heard = new Promise((a, b) => { ok = a; no = b; }); this.net = await joinRoom(code, this.local, { onData: (m) => { if (!m || typeof m !== 'object') return; if (m.t === 'you') { this.me = m.id; ok(); } else if (m.t === 'no') no(new Error(m.why)); else if (m.t === 'end') { if (!this.shut) this.onEnd('The host closed the room.'); } else if (m.t === 'room') { this.s = m.s; if (this.me) this.onRoom(m.s); } else this.onHost?.(m); }, onClose: () => { if (!this.shut) this.onEnd('Lost the connection to the host.'); } }, PREFIX);
    this.net.send({ t: 'hi', name: clean(name), token: this.token, k }); const late = setTimeout(() => no(new Error("The room didn't answer. Check the code.")), 9000); try { await heard; } catch (e) { this.leave(); throw e; } finally { clearTimeout(late); } if (this.s) this.onRoom(this.s);
  }
  leave() { this.shut = true; const n = this.net; this.net = null; if (this.host) { n?.broadcast({ t: 'end' }); setTimeout(() => n?.close(), 300); } else n?.close(); }
}
