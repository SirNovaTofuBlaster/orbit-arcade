import * as E from '../crownbreak/js/engine.js';
import { aiStep } from '../crownbreak/js/ai.js';
export function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// A whole siege played by AI allies. away: [player index, from minute, minutes] leaves that seat with only the standing order.
export function play(classes, { level = 'knight', seed = 1, away = [], skill = null, onStep } = {}) {
  const rng = seeded(seed); const s = E.newLobby();
  classes.forEach((c, i) => { E.addPlayer(s, `b${i}`, `B${i}`); s.players[i].ai = true; s.players[i].cls = c; });
  E.setRules(s, { level }); E.startGame(s, 0);
  const g = () => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(6.283 * rng());
  s.skill = skill ?? Math.exp(0.16 * g());
  let now = 0;
  while (s.phase === 'playing') {
    now += 10000; E.tick(s, now, rng);
    s.players.forEach((p, i) => { const m = s.t / 60; p.away = away.some(([k, f, d]) => k === i && m >= f && m < f + d) ? 1 : 0; if (!p.away) aiStep(s, p, rng); });
    onStep?.(s);
  }
  return s;
}
