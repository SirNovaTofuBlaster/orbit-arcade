// Win chance for every war band (1 to 4 players), from whole games of AI allies on Knight.
// node tools/crown_odds.mjs GAMES [shard shards] > odds.json, or run every shard and merge.
import { play } from '../test/crown-lib.mjs';
const [,, N = '150', shard = '0', shards = '1'] = process.argv; const out = {}; const teams = [];
const go = (t, from) => { if (t.length) teams.push(t); if (t.length < 4) for (let c = from; c < 8; c++) go([...t, c], c); };
go([], 0);
teams.forEach((t, i) => {
  if (i % shards !== Number(shard)) return;
  let w = 0; const T = [];
  for (let k = 0; k < N; k++) { const s = play(t, { seed: i * 1000 + k }); if (s.result.win) { w++; T.push(s.t / 60); } }
  T.sort((a, b) => a - b); out[t.join('')] = [Math.round(100 * w / N), Math.round(T[T.length >> 1] || 0)];
});
console.log(JSON.stringify(out));
