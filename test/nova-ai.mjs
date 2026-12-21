// Run: node test/nova-ai.mjs — AI empires play whole games against each other (and an idle human).
import assert from 'node:assert/strict';
import * as E from '../nova-imperium/js/engine.js';
import { aiStep, thinkEvery } from '../nova-imperium/js/ai.js';
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

function play(seed, levels, human, minutes = 60, speed = 8) {
  const rng = seeded(seed);
  const s = E.newLobby();
  if (human) E.addPlayer(s, 'me', 'Human');
  for (const l of levels) E.addAI(s, l);
  E.setRules(s, { speed, minutes });
  let now = 1e12; E.startGame(s, now, rng);
  const next = {};
  while (s.phase === 'playing') {
    now += 1000;
    E.tick(s, now, rng);
    for (const p of s.players) if (p.ai && !p.out && (next[p.id] || 0) <= now) { aiStep(s, p.id, now, rng); next[p.id] = now + thinkEvery(s, p); }
    for (const p of s.players) assert.ok(p.res.min > -1 && p.res.cr > -1, 'negative resources');
  }
  const stats = {
    winner: E.player(s, s.winner)?.name, by: s.endedBy,
    battles: s.log.filter((l) => /^Battle at/.test(l.text)).length,
    invasions: s.log.filter((l) => /invaded/.test(l.text)).length,
    colonies: s.log.filter((l) => /colonized/.test(l.text)).length,
    planets: Object.fromEntries(s.players.map((p) => [p.name, E.owned(s, p.id).length])),
    scores: Object.fromEntries(s.players.map((p) => [p.name, E.score(s, p)])),
    spyfails: s.reports.filter((r) => r.kind === 'spyfail').length,
  };
  return stats;
}
console.log('4 AIs normal:', play(1, ['normal', 'normal', 'normal', 'normal'], false));
console.log('easy vs hard:', play(2, ['easy', 'hard'], false));
console.log('idle human vs 3 hard:', play(3, ['hard', 'hard', 'hard'], true, 90));
console.log('idle human vs 1 easy:', play(4, ['easy'], true, 60));
console.log('AI GAMES OK');
