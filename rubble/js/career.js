// The solo career: money, research and what a finished city pays. No drawing in here, so it can be tested.
import { ARMS, LIST, PERKS } from './data.js';
export const fresh = () => ({ v: 1, money: 0, have: { trebuchet: [0, 0, 0] }, perk: { map: 0, domino: 0, cover: 0 }, key: 'trebuchet', cities: 0, best: 0, total: 0 });
export function tidy(s) { // whatever was in storage, turn it into a save that works
  const f = fresh(); if (!s || typeof s !== 'object') return f; const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), lv = (v) => Math.min(3, num(v)); f.money = num(s.money); f.cities = num(s.cities); f.best = num(s.best); f.total = num(s.total);
  for (const q of LIST) if (Array.isArray(s.have?.[q.id])) f.have[q.id] = [0, 1, 2].map((i) => lv(s.have[q.id][i])); for (const p of PERKS) f.perk[p.id] = lv(s.perk?.[p.id]); if (f.have[s.key]) f.key = s.key; return f;
}
export const open = (s, q) => q.needs.every((id) => s.have[id]);
export const next = (s) => LIST.filter((q) => !s.have[q.id] && open(s, q)).sort((a, b) => a.cost - b.cost);
export const upCost = (id, level) => Math.round(Math.max(40000, ARMS[id].cost) * 0.18 * (level + 1) / 1000) * 1000;
export const perkCost = (p, level) => p.cost * (level + 1) ** 2;
export const least = (s) => 10000 * (1 + s.perk.cover) ** 2;
export function research(s, id) { const q = ARMS[id]; if (!q || s.have[id] || !open(s, q) || s.money < q.cost) return false; s.money -= q.cost; s.have[id] = [0, 0, 0]; s.key = id; return true; }
export function upgrade(s, id, i) { const u = s.have[id]; if (!u || !(i in u) || u[i] > 2) return false; const c = upCost(id, u[i]); if (s.money < c) return false; s.money -= c; u[i]++; return true; }
export function buyPerk(s, id) { const p = PERKS.find((q) => q.id === id), l = s.perk[id]; if (!p || l > 2 || s.money < perkCost(p, l)) return false; s.money -= perkCost(p, l); s.perk[id]++; return true; }
// a finished city: what was smashed, plus up to half again for how much of the city is down
export function payout(s, { smashed, jackpots, down, of }) {
  const raw = Math.round(smashed + jackpots), share = of ? down / of : 0, bonus = Math.round(raw * Math.min(0.5, share)), clean = share >= 0.95 ? 250000 : 0, sub = raw + bonus + clean, top = Math.max(0, least(s) - sub); return { smashed: Math.round(smashed), jackpots, down, of, share, bonus, clean, top, earned: sub + top };
}
export function bank(s, p) { s.money += p.earned; s.total += p.earned; s.cities++; const record = p.earned > s.best && s.cities > 1; s.best = Math.max(s.best, p.earned); return record; }
