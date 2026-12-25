// Everything that can be bought for the house and for yourself: prices, when each one opens up, and how much a level is worth.
// out: it goes in the yard. at: another part of the list. from: the first wave it's sold. grow: how fast the price climbs. end: no levels after the fifth. max: most you can hold
export const FULL = 5, SOON = 5;
export const WORKS = { windows: { name: 'Metal windows', cost: 400, about: 'Boards take far more hits before they break.' }, walls: { name: 'Stronger walls', cost: 450, about: 'Low walls outside each window that zombies must break first.' }, wire: { name: 'Barbed wire', cost: 350, about: 'Slows zombies down and cuts them.', out: true }, spikes: { name: 'Spike traps', cost: 500, about: 'Spikes shoot up under the windows.', out: true }, fence: { name: 'Electric fence', cost: 800, about: 'Shocks zombies that touch it.', out: true }, mines: { name: 'Landmines', cost: 450, about: 'Blow up when stepped on. New ones every wave.', out: true }, tools: { name: 'Power tools', cost: 300, about: 'Everyone boards up windows faster.' }, tar: { name: 'Tar pit', cost: 400, about: 'Sticky ground that slows everything crossing it.', out: true }, saws: { name: 'Saw blades', cost: 900, about: 'Blades run round the house taking off legs.', out: true }, flames: { name: 'Flame jets', cost: 700, about: 'Fire bursts out when zombies crowd a window.', out: true }, sentries: { name: 'Sentry guns', cost: 1000, about: 'Guns on the corners that shoot by themselves.', at: 'heavy' }, drones: { name: 'Repair drones', cost: 600, about: 'Drones fix broken boards by themselves.', end: true }, cleaner: { name: 'Cleaner', cost: 700, about: 'Mops up the blood. Everyone moves and boards up 10% faster.', end: true }, medbay: { name: 'Medbay', cost: 500, about: 'Everyone heals slowly, and gets back up without help.' }, armoury: { name: 'Armoury', cost: 800, about: 'Every gun does 15% more damage per level.' } };
Object.assign(WORKS, {
  razors: { name: 'Wall razors', cost: 600, out: true, about: 'Cuts anything that climbs in, by the window or over the wall.', end: true }, barrels: { name: 'Fire barrels', cost: 550, out: true, about: 'Blow up in flames when zombies get close. New ones every wave.' }, lights: { name: 'Searchlights', cost: 750, out: true, about: 'Zombies in the beam slow down and take 30% more damage.' }, cars: { name: 'Car barricade', cost: 850, out: true, about: 'Wrecks in the street that zombies have to climb over.', end: true },
  trench: { name: 'Trench', cost: 1100, out: true, about: 'Zombies fall in and get stuck. Bodies slowly fill it up.', end: true }, burner: { name: 'Corpse burner', cost: 1200, out: true, about: 'Burns a pile down before it is high enough to climb.', end: true }, towers: { name: 'Watchtowers', cost: 1500, at: 'heavy', about: 'Snipers pick off the toughest zombies.' }, mortar: { name: 'Mortar pit', cost: 1900, at: 'heavy', about: 'Shells the biggest crowd by itself.' },
});
Object.assign(WORKS, {
  shutters: { name: 'Storm shutters', cost: 2500, grow: 2, from: 16, about: 'Steel drops over a window when its boards are gone.' },
  press: { name: 'Ammo press', cost: 6500, grow: 1.9, from: 18, about: 'Everyone shoots 7% faster per level.' },
  rounds: { name: 'Explosive rounds', cost: 9000, grow: 1.8, from: 21, about: 'Some bullets blow up when they hit.' },
  floor: { name: 'Shock floor', cost: 9000, grow: 1.8, from: 23, about: 'Plates in the floor shock zombies that get in.' },
  medic: { name: 'Medic drone', cost: 12000, grow: 1.7, from: 25, about: 'Heals whoever is worst off and gets them back up.' },
  stand: { name: 'Last stand', cost: 12000, grow: 1.7, from: 20, max: 3, about: 'If you all go down, everyone gets up. Once.' },
  gas: { name: 'Gas vents', cost: 3000, grow: 2, from: 16, out: true, about: 'Poison gas pours out at the busiest windows.' },
  rams: { name: 'Steel rams', cost: 5000, grow: 1.9, from: 18, out: true, about: 'Plates punch out and throw zombies off the windows.' },
  cryo: { name: 'Cryo sprinklers', cost: 10000, grow: 1.7, from: 22, out: true, about: 'Freezes everything on the busiest side.' },
  acid: { name: 'Acid sprayers', cost: 13000, grow: 1.7, from: 24, out: true, about: 'Burns zombies in the road and softens them up.' },
  lasers: { name: 'Laser grid', cost: 16000, grow: 1.7, from: 25, out: true, about: 'Beams round the yard cut legs off.' },
  dogs: { name: 'Robot dogs', cost: 18000, grow: 1.7, from: 27, out: true, about: 'Run round the house and tear zombies down.' },
  siren: { name: 'Decoy siren', cost: 15000, grow: 1.7, from: 28, out: true, about: 'Draws a crowd away from the house.' },
  sonic: { name: 'Sonic blaster', cost: 26000, grow: 1.7, from: 32, out: true, about: 'A wall of sound throws everything back.' },
  squad: { name: 'Rifle squad', cost: 8000, grow: 1.9, from: 19, at: 'heavy', about: 'Hired guns who shoot whatever reaches a window.' },
  tesla: { name: 'Tesla towers', cost: 14000, grow: 1.7, from: 22, at: 'heavy', about: 'Lightning jumps from zombie to zombie.' },
  swarm: { name: 'Drone swarm', cost: 22000, grow: 1.7, from: 29, at: 'heavy', about: 'Small drones dive into the crowd and blow up.' },
  rail: { name: 'Rail cannon', cost: 30000, grow: 1.7, from: 31, at: 'heavy', about: 'One shot goes through everything in a line.' },
  gravity: { name: 'Gravity well', cost: 38000, grow: 1.6, from: 34, at: 'heavy', about: 'Pulls a crowd into one spot and crushes it.' },
  heli: { name: 'Attack helicopter', cost: 45000, grow: 1.6, from: 36, at: 'heavy', about: 'Circles the house and strafes the horde.' },
  dome: { name: 'Shield dome', cost: 60000, grow: 1.5, from: 39, at: 'mega', about: 'Takes the hits for your windows, then recharges.' },
  silo: { name: 'Missile silo', cost: 90000, grow: 1.5, from: 42, at: 'mega', about: 'Fires a missile at the biggest crowd.' },
  orbital: { name: 'Orbital laser', cost: 150000, grow: 1.4, from: 46, at: 'mega', about: 'A beam from space burns through the horde.' },
  moon: { name: 'Spare Moon', cost: 250000, grow: 1.5, from: 45, at: 'mega', max: 99, about: 'One more Moon to drop.' },
  command: { name: 'Command centre', cost: 110000, grow: 1.5, from: 38, at: 'mega', about: 'Heavy weapons fire 8% faster per level.' },
  reactor: { name: 'Reactor', cost: 180000, grow: 1.5, from: 43, at: 'mega', about: 'Powers heavy weapons: 25% more damage per level.' },
  bunker: { name: 'Armour plating', cost: 240000, grow: 1.5, from: 47, at: 'mega', about: 'Plates the whole house. Windows and crew take 10% less.' },
  bounty: { name: 'Bounty office', cost: 4000, grow: 2, from: 17, at: 'money', about: 'Kills pay 8% more per level.' },
  workshop: { name: 'Workshop', cost: 7000, grow: 2, from: 19, at: 'money', about: 'House upgrades cost 3% less per level.' },
  bank: { name: 'Bank vault', cost: 7000, grow: 1.9, from: 20, at: 'money', end: true, about: 'Team money earns 4% interest per level between waves.' },
  supply: { name: 'Supply drops', cost: 8000, grow: 1.9, from: 20, at: 'money', about: 'A crate of cash for everyone, every wave.' },
});
export const PLACES = [['in', 'Inside'], ['out', 'Outside'], ['heavy', 'Heavy weapons'], ['mega', 'Mega projects'], ['money', 'Money']], placeOf = (w) => w.at || (w.out ? 'out' : 'in');
// how much of your own money one press gives to the team
export const giveStep = (cash) => (cash < 5000 ? 500 : cash < 25000 ? 2000 : cash < 100000 ? 10000 : 25000);
const tidy = (n) => { const s = n < 1e4 ? 50 : n < 1e5 ? 500 : 5000; return Math.round(n / s) * s; }, day = (s) => s.wave + (s.rest > 0 ? 1 : 0);
// after the fifth level a level is worth a little less, but there is always another
export const eff = (l) => (l <= FULL ? l : FULL + (l - FULL) * 0.4), over3 = (l) => Math.max(0, eff(l) - 3);
export const workCost = (k, l, cut = 1) => { const w = WORKS[k], g = w.grow || 2.4; return tidy(w.cost * cut * (w.max ? g ** l : g ** Math.min(l, 4) * (l < FULL ? 1 : 1.25 * 1.17 ** (l - FULL)))); };
export const cutOf = (s) => (s.cut || 1) * 0.97 ** eff(s.works.workshop); // the engineer and the workshop
export const priceOf = (s, k) => workCost(k, s.works[k] + (k === 'stand' ? s.arms.used : 0), cutOf(s));
export const topOf = (k) => WORKS[k].max || (WORKS[k].end ? FULL : Infinity);
// the wave the next level opens on, 0 if it's open now
export const opens = (s, k) => { const l = s.works[k], w = WORKS[k], n = !l ? w.from || 0 : w.from ? 0 : l < 3 ? 0 : l === 3 ? 16 : l === 4 ? 22 : 28; return n > day(s) ? n : 0; };
export const shown = (s, k) => s.works[k] > 0 || opens(s, k) - day(s) <= SOON;
// boards and the low walls
export const PLANK = 26, plankHp = (l) => PLANK * (l < 4 ? 1 + l * 0.75 : l === 4 ? 6 : 10 * 1.1 ** (l - 5)), wallHp = (l) => (l < 5 ? [0, 150, 320, 600, 1500][l] : 3200 * 1.1 ** (l - 5));

// ---------- for yourself, with your own money ----------
export const PERKS = {
  health: { name: 'Max health', cost: 2000, about: '15% more health.' }, armour: { name: 'Body armour', cost: 2500, about: 'You take 6% less damage.' }, rate: { name: 'Fast hands', cost: 3500, about: 'You shoot 6% faster.' },
  skill: { name: 'Quick skills', cost: 3000, about: 'Skills come back 6% sooner.' }, speed: { name: 'Running shoes', cost: 1500, max: 10, about: 'You move 4% faster.' }, rise: { name: 'Second wind', cost: 4000, max: 10, about: 'You get back up by yourself, sooner each level.' },
};
export const PERK_WAVE = 16, perkCost = (k, l) => tidy(PERKS[k].cost * 1.32 ** l), perksOpen = (s) => (day(s) >= PERK_WAVE ? 0 : PERK_WAVE), perksSoon = (s) => PERK_WAVE - day(s) <= SOON;
export const perks = () => Object.fromEntries(Object.keys(PERKS).map((k) => [k, 0]));
export const upPrice = (l) => (l < 10 ? Math.round(300 * 1.72 ** l / 50) * 50 : tidy(42000 * 1.1 ** (l - 10)));
