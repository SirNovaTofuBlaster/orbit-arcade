// Board data for Orbit Estates. Positions 0–39, clockwise from Launch.

export const COLORS = {
  brown: '#9c6b4e', lblue: '#7cc7e8', pink: '#e879b9', orange: '#f29a4a',
  red: '#e5534b', yellow: '#f2cc4a', green: '#4caf7a', dblue: '#4a6fe0',
};

export const SET_NAMES = {
  brown: 'Scrapyard', lblue: 'Hydroponics', pink: 'Neon Quarter', orange: 'Freight Yards',
  red: 'Sunward Side', yellow: 'Gold Belt', green: 'Biodomes', dblue: 'Command Deck',
};

const P = (name, set, price, rent, build) => ({ type: 'property', name, set, price, rent, build });
const DOCK = (name) => ({ type: 'dock', name, price: 200 });
const UTIL = (name) => ({ type: 'utility', name, price: 150 });

export const TILES = [
  { type: 'launch', name: 'Launch', sub: 'collect ₵200' },
  P('Scrap Row', 'brown', 60, [2, 10, 30, 90, 160, 250], 50),
  { type: 'cargo', name: 'Cargo Drop' },
  P('Rust Alley', 'brown', 60, [4, 20, 60, 180, 320, 450], 50),
  { type: 'tax', name: 'Hull Tax', amount: 200 },
  DOCK('Dock A'),
  P('Hydro Lane', 'lblue', 100, [6, 30, 90, 270, 400, 550], 50),
  { type: 'signal', name: 'Signal' },
  P('Kelp Farms', 'lblue', 100, [6, 30, 90, 270, 400, 550], 50),
  P('Algae Court', 'lblue', 120, [8, 40, 100, 300, 450, 600], 50),
  { type: 'airlock', name: 'Airlock', sub: 'just visiting' },
  P('Neon Strip', 'pink', 140, [10, 50, 150, 450, 625, 750], 100),
  UTIL('Reactor'),
  P('Arcade Deck', 'pink', 140, [10, 50, 150, 450, 625, 750], 100),
  P('Holo Plaza', 'pink', 160, [12, 60, 180, 500, 700, 900], 100),
  DOCK('Dock B'),
  P('Cargo Walk', 'orange', 180, [14, 70, 200, 550, 750, 950], 100),
  { type: 'cargo', name: 'Cargo Drop' },
  P('Freight Ring', 'orange', 180, [14, 70, 200, 550, 750, 950], 100),
  P('Dock Market', 'orange', 200, [16, 80, 220, 600, 800, 1000], 100),
  { type: 'lounge', name: 'Zero-G Lounge', sub: 'jackpot' },
  P('Solar Gardens', 'red', 220, [18, 90, 250, 700, 875, 1050], 150),
  { type: 'signal', name: 'Signal' },
  P('Sunward Terrace', 'red', 220, [18, 90, 250, 700, 875, 1050], 150),
  P('Flare Heights', 'red', 240, [20, 100, 300, 750, 925, 1100], 150),
  DOCK('Dock C'),
  P('Gold Ring', 'yellow', 260, [22, 110, 330, 800, 975, 1150], 150),
  P('Prospector Way', 'yellow', 260, [22, 110, 330, 800, 975, 1150], 150),
  UTIL('Oxygen Plant'),
  P('Asteroid Exchange', 'yellow', 280, [24, 120, 360, 850, 1025, 1200], 150),
  { type: 'breach', name: 'Security Breach', sub: 'go to Airlock' },
  P('Biodome East', 'green', 300, [26, 130, 390, 900, 1100, 1275], 200),
  P('Biodome West', 'green', 300, [26, 130, 390, 900, 1100, 1275], 200),
  { type: 'cargo', name: 'Cargo Drop' },
  P('Canopy Spire', 'green', 320, [28, 150, 450, 1000, 1200, 1400], 200),
  DOCK('Dock D'),
  { type: 'signal', name: 'Signal' },
  P('Observatory', 'dblue', 350, [35, 175, 500, 1100, 1300, 1500], 200),
  { type: 'tax', name: 'Air Tax', amount: 100 },
  P("Captain's Bridge", 'dblue', 400, [50, 200, 600, 1400, 1700, 2000], 200),
];

export const OWNABLE = TILES.map((t, i) => (t.price ? i : -1)).filter((i) => i >= 0);
export const SETS = {};
TILES.forEach((t, i) => { if (t.set) (SETS[t.set] ||= []).push(i); });
export const DOCKS = [5, 15, 25, 35];
export const UTILITIES = [12, 28];
export const AIRLOCK = 10;
export const JAIL_FINE = 50;

// Cards. kind: money (+/-), move (to), back, jail, pass, repairs, each (pay/collect per player), nearestDock
export const SIGNAL_CARDS = [
  { text: 'Warp to Launch.', kind: 'move', to: 0 },
  { text: 'Fly to Flare Heights.', kind: 'move', to: 24 },
  { text: "Summoned to Captain's Bridge.", kind: 'move', to: 39 },
  { text: 'Fly to Neon Strip.', kind: 'move', to: 11 },
  { text: 'Hitch a ride to the nearest Dock. Pay the owner double rent.', kind: 'nearestDock' },
  { text: 'Engine stall — drift back 3 spaces.', kind: 'back', n: 3 },
  { text: 'Security breach! Go straight to the Airlock.', kind: 'jail' },
  { text: 'Station dividend pays out: collect ₵50.', kind: 'money', amount: 50 },
  { text: 'Fuel subsidy matures: collect ₵150.', kind: 'money', amount: 150 },
  { text: 'Hull breach — pay ₵100 for repairs.', kind: 'money', amount: -100 },
  { text: 'Shuttle speeding fine: pay ₵15.', kind: 'money', amount: -15 },
  { text: 'Maintenance sweep: pay ₵25 per dome and ₵100 per tower.', kind: 'repairs', dome: 25, tower: 100 },
  { text: 'Elected station rep: pay each player ₵50.', kind: 'each', amount: -50 },
  { text: 'Airlock override pass. Keep it until you need it.', kind: 'pass' },
];

export const CARGO_CARDS = [
  { text: 'Tailwind! Advance to Launch.', kind: 'move', to: 0 },
  { text: 'Station computer glitch in your favour: collect ₵200.', kind: 'money', amount: 200 },
  { text: 'Med bay visit: pay ₵50.', kind: 'money', amount: -50 },
  { text: 'Sold surplus ore: collect ₵50.', kind: 'money', amount: 50 },
  { text: 'Airlock override pass. Keep it until you need it.', kind: 'pass' },
  { text: 'Customs found contraband. Go to the Airlock.', kind: 'jail' },
  { text: 'Shore-leave fund matures: collect ₵100.', kind: 'money', amount: 100 },
  { text: 'Tax refund: collect ₵20.', kind: 'money', amount: 20 },
  { text: "It's your launch-day: collect ₵10 from every player.", kind: 'each', amount: 10 },
  { text: 'Life-support insurance matures: collect ₵100.', kind: 'money', amount: 100 },
  { text: 'Pay the hospital deck ₵100.', kind: 'money', amount: -100 },
  { text: 'Flight school fees: pay ₵50.', kind: 'money', amount: -50 },
  { text: 'Consulting fee: collect ₵25.', kind: 'money', amount: 25 },
  { text: 'Habitat repairs: pay ₵40 per dome and ₵115 per tower.', kind: 'repairs', dome: 40, tower: 115 },
  { text: 'Second prize in the hydroponics contest: collect ₵10.', kind: 'money', amount: 10 },
  { text: 'You inherit a cargo crate: collect ₵100.', kind: 'money', amount: 100 },
];

export const PLAYER_COLORS = ['#4fd1c5', '#f29a4a', '#c39bff', '#f4f6fa', '#7cc7e8', '#e879b9', '#f2cc4a', '#4caf7a'];
export const BADGE_KEYS = ['comet', 'rocket', 'ufo', 'helmet', 'satellite', 'moon', 'alien', 'planet'];
