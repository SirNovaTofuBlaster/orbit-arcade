// Crownbreak game data: classes, buildings, research, walls and castle attacks.
// Rates are per game minute. Class buildings go to level 5, shared ones to level 10.

export const CLASSES = [
  {"name": "Captain", "key": "captain", "role": "Leads the men", "color": "#d8574a", "b": [{"name": "Mercenary Hall", "img": "hall", "text": "+{}% gold", "per": 4}, {"name": "Drill Yard", "img": "drill", "text": "Men hit {}% harder", "per": 2}, {"name": "War Tent", "img": "wartent", "text": "{}% fewer lost up close", "per": 2}], "tree": [{"name": "Shield Wall", "text": "10% fewer lost to arrows", "icon": "shield"}, {"name": "Loot Rights", "text": "60 gold for every wall broken", "icon": "coin"}, {"name": "Battle Cry", "text": "New arrivals hit 10% harder", "icon": "sword"}, {"name": "Hold the Line", "text": "The last 20 men take half damage", "icon": "shield"}, {"name": "Old Comrades", "text": "Every 10th man is free", "icon": "coin"}, {"name": "Rally", "text": "+5% morale when 50 men arrive", "icon": "banner"}, {"name": "Warlord", "text": "Above 80% morale, men hit 25% harder", "icon": "crown"}]},
  {"name": "Blacksmith", "key": "blacksmith", "role": "Arms the men", "color": "#e8843a", "b": [{"name": "Forge", "img": "forge", "text": "Men hit {}% harder", "per": 3}, {"name": "Grindstone", "img": "grind", "text": "Men hit {}% harder", "per": 2}, {"name": "Armoury", "img": "armoury", "text": "{}% fewer lost up close", "per": 4}], "tree": [{"name": "Hard Steel", "text": "Men hit 8% harder", "icon": "sword"}, {"name": "Mail Shirts", "text": "8% fewer lost up close", "icon": "shield"}, {"name": "Hot Coals", "text": "Your buildings cost 20% less", "icon": "fire"}, {"name": "Armour Piercing", "text": "+15% in the Town and the Hall", "icon": "sword"}, {"name": "Full Plate", "text": "One in five blows is blocked", "icon": "shield"}, {"name": "Salvage", "text": "1 gold back for each man lost", "icon": "coin"}, {"name": "Masterwork", "text": "Every man you send hits 20% harder", "icon": "crown"}]},
  {"name": "Engineer", "key": "engineer", "role": "Builds engines", "color": "#5fa3c4", "b": [{"name": "Siege Workshop", "img": "siege", "text": "Engines hit {}% harder", "per": 14}, {"name": "Rope Walk", "img": "rope", "text": "Engines hit {}% harder", "per": 8}, {"name": "Ranging Tower", "img": "range", "text": "Engines hit {}% harder", "per": 5}], "tree": [{"name": "Greased Axles", "text": "Engines arrive twice as fast", "icon": "boot"}, {"name": "Weak Points", "text": "+10% on walls below half health", "icon": "crack"}, {"name": "Tarpaulins", "text": "Storms slow engines half as much", "icon": "rain"}, {"name": "Quick Loading", "text": "Engines fire 15% faster", "icon": "gear"}, {"name": "Clean Breach", "text": "Lose no engines when a wall falls", "icon": "crack"}, {"name": "Street Carts", "text": "Engines hit 40% harder in the Town", "icon": "gear"}, {"name": "Great Trebuchet", "text": "One giant engine worth five", "icon": "crown"}]},
  {"name": "Mason", "key": "mason", "role": "Stone and defence", "color": "#a794ae", "b": [{"name": "Stonecutters’ Lodge", "img": "lodge", "text": "+{}% stone", "per": 6}, {"name": "Rampart", "img": "rampart", "text": "Night raids do {}% less", "per": 6}, {"name": "Sappers’ Tunnel", "img": "tunnel", "text": "Engines hit {}% harder", "per": 2}], "tree": [{"name": "Deep Quarry", "text": "+12% stone", "icon": "stone"}, {"name": "Thick Walls", "text": "Night raids do 15% less", "icon": "shield"}, {"name": "Picks and Props", "text": "Engines hit 8% harder", "icon": "hammer"}, {"name": "Spare Blocks", "text": "Upgrades cost 10% less stone", "icon": "stone"}, {"name": "Murder Holes", "text": "Beaten raids cost the castle 100 health", "icon": "crack"}, {"name": "Undermine", "text": "The castle can’t repair itself", "icon": "hammer"}, {"name": "Fallen Tower", "text": "Each wall starts 8% broken", "icon": "crown"}]},
  {"name": "Quartermaster", "key": "quartermaster", "role": "Food and supplies", "color": "#d8aa45", "b": [{"name": "Granary", "img": "granary", "text": "+{}% food", "per": 7}, {"name": "Market", "img": "market", "text": "+{}% gold", "per": 2}, {"name": "Wagon Yard", "img": "wagon", "text": "Men arrive {} seconds sooner", "per": 12}], "tree": [{"name": "Salted Meat", "text": "+10% food", "icon": "food"}, {"name": "Haggling", "text": "Men cost 8% less", "icon": "coin"}, {"name": "Spare Horses", "text": "Men arrive 30 seconds sooner", "icon": "boot"}, {"name": "Full Bellies", "text": "Morale falls 10% slower", "icon": "food"}, {"name": "War Loans", "text": "Go up to 100 gold in debt", "icon": "coin"}, {"name": "Pack Mules", "text": "Engines march as fast as men", "icon": "boot"}, {"name": "Endless Column", "text": "20% more men in every group", "icon": "crown"}]},
  {"name": "Ranger", "key": "ranger", "role": "Scouts and archers", "color": "#6fae6c", "b": [{"name": "Hunting Lodge", "img": "hunt", "text": "+{}% food", "per": 3}, {"name": "Shield Fletcher", "img": "fletch", "text": "{}% fewer lost to arrows", "per": 5}, {"name": "Watchtower", "img": "watch", "text": "{}% fewer castle attacks", "per": 6}], "tree": [{"name": "Keen Eyes", "text": "Warnings come 30 seconds sooner", "icon": "eye"}, {"name": "Long Bows", "text": "Men hit walls 8% harder", "icon": "bow"}, {"name": "Foraging", "text": "+10% food", "icon": "food"}, {"name": "Counter Ambush", "text": "Half of all ambushes fail", "icon": "eye"}, {"name": "Pick Off Archers", "text": "12% fewer lost to arrows", "icon": "bow"}, {"name": "Trackers", "text": "Supply raids take nothing", "icon": "boot"}, {"name": "Ghost Scout", "text": "Cancel one castle attack per wall", "icon": "crown"}]},
  {"name": "Alchemist", "key": "alchemist", "role": "Fire and powder", "color": "#93c74e", "b": [{"name": "Powder Mill", "img": "powder", "text": "Walls start {}% broken", "per": 1}, {"name": "Fire Still", "img": "still", "text": "Engines hit {}% harder", "per": 7}, {"name": "Apothecary", "img": "apoth", "text": "{}% less camp fever", "per": 10}], "tree": [{"name": "Black Powder", "text": "Opening blast 4% bigger", "icon": "crack"}, {"name": "Sticky Fire", "text": "Fires burn twice as long", "icon": "fire"}, {"name": "Tonics", "text": "25% less camp fever", "icon": "flask"}, {"name": "Smoke Pots", "text": "No arrows for 1 minute after a blast", "icon": "rain"}, {"name": "Fire Arrows", "text": "Engines also burn the wall", "icon": "bow"}, {"name": "Courage Draught", "text": "Men hit 10% harder at first", "icon": "flask"}, {"name": "Dragon Barrel", "text": "Once per wall, burn 10% of it", "icon": "crown"}]},
  {"name": "Priest", "key": "priest", "role": "Heals and inspires", "color": "#e9cf7c", "b": [{"name": "Chapel", "img": "chapel", "text": "Morale falls {}% slower", "per": 2}, {"name": "Field Hospital", "img": "hosp", "text": "{}% of the fallen return", "per": 1.5}, {"name": "Wayside Shrine", "img": "shrine", "text": "{}% fewer fever deaths", "per": 5}], "tree": [{"name": "Morning Prayer", "text": "+3% morale every 20 minutes", "icon": "sun"}, {"name": "Bandages", "text": "5% more of the fallen return", "icon": "heart"}, {"name": "Clean Water", "text": "20% less camp fever", "icon": "flask"}, {"name": "Unbroken Faith", "text": "Once, broken morale resets to 15%", "icon": "sun"}, {"name": "Walking Wounded", "text": "The healed go straight back to the front", "icon": "boot"}, {"name": "Sanctuary", "text": "Night raids can’t hurt morale", "icon": "shield"}, {"name": "Miracle", "text": "Once, half of the recent dead return", "icon": "crown"}]},
];
// Classes sit on a wheel in this order: neighbours form a bond (bond i joins class i and i + 1).
export const BONDS = [
  {"name": "Arms for Hire", "text": "Men hit 18% harder"},
  {"name": "Iron-shod Engines", "text": "Engines do 20% more damage"},
  {"name": "Shaped Shot", "text": "Engines do 20% more damage"},
  {"name": "Paved Road", "text": "Men reach the front 1 minute sooner"},
  {"name": "Hunting Parties", "text": "+30% food"},
  {"name": "Fire Arrows", "text": "Opening blasts are 2.2 times as strong"},
  {"name": "Field Surgeons", "text": "22% fewer men lost everywhere"},
  {"name": "Blessed Banners", "text": "Morale falls 30% slower"},
];
export const ICONS = {"shield": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "sword": "M19 3l-1 5-9 9-3-3 9-9zM5 13l6 6M4 20l3.5-3.5", "coin": "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8v8M9.5 9.5h4a1.3 1.3 0 0 1 0 2.6h-3a1.3 1.3 0 0 0 0 2.6h4", "boot": "M8 3v10l-3 4v3h15v-2c0-2-3-2-5-3l-1-3V3zM8 7h6", "banner": "M6 21V3M6 4h12l-3 4 3 4H6", "hammer": "M4 8l5-5 5 5-3 3zM10 10l10 10", "fire": "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 2 2 2 4 1-2 1-5 1-8z", "gear": "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2", "crack": "M3 5h18v14H3zM13 5l-3 5 4 3-3 6", "rain": "M7 13a4 4 0 0 1 .5-8A5 5 0 0 1 17 6a3.5 3.5 0 0 1 0 7M8 16l-1 4M12 16l-1 4M16 16l-1 4", "stone": "M4 18l2-9 6-4 7 4 1 9zM6 9l6 3 7-3M12 12v6", "food": "M12 21V8M12 8c-3 0-4-2-4-5 3 0 4 2 4 5zM12 8c3 0 4-2 4-5-3 0-4 2-4 5zM12 15c-3 0-5-1-5-4 3 0 5 1 5 4zM12 15c3 0 5-1 5-4-3 0-5 1-5 4z", "eye": "M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6", "bow": "M6 3c9 2 13 9 15 15M6 3l15 15M4 20L15 9M4 20v-4M4 20h4", "flask": "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9", "heart": "M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1C21 12 19 15 12 20z", "sun": "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2", "crown": "M3 18V7l5 4 4-7 4 7 5-4v11z"};

// level l gives base + per * l
export const SHARED = [
  { name: 'Quarry', img: 'quarry', text: '{} stone a minute', per: 5, base: 3 },
  { name: 'Farm', img: 'farm', text: '{} food a minute', per: 8, base: 4 },
  { name: 'Tavern', img: 'tavern', text: 'Men cost {}% less', per: 2, base: -2 },
  { name: 'Treasury', img: 'treasury', text: '{} gold a minute', per: 6, base: 3 },
];
export const SHARED_MAX = 10;
export const CLASS_MAX = 5;

// The five walls. men / eng: how much each counts. arrow / melee: how your men die.
export const WALLS = [
  { name: 'The Palisade', hp: 340, men: 1, eng: 0.8, arrow: 0.8, melee: 0.35, tip: 'Anything works' },
  { name: 'The Outer Wall', hp: 1600, men: 0.55, eng: 1.5, arrow: 1.1, melee: 0.45, tip: 'Bring engines' },
  { name: 'The Lower Town', hp: 3500, men: 1.25, eng: 0.8, arrow: 0.7, melee: 0.95, tip: 'Bring men' },
  { name: 'The Inner Keep', hp: 5200, men: 0.65, eng: 1.35, arrow: 1.15, melee: 0.8, tip: 'Bring engines' },
  { name: 'The King’s Hall', hp: 4600, men: 1.35, eng: 0.6, arrow: 0.4, melee: 1.6, tip: 'Bring men' },
];

// What the castle does to you, and the one-click answer.
export const ATTACKS = {
  raid: { name: 'Night raid', text: 'They’re coming for your camp', button: 'Defend', weight: 30 },
  fever: { name: 'Camp fever', text: 'Your men are falling sick', button: 'Treat the sick', weight: 18 },
  supply: { name: 'Supply raid', text: 'They want your food and gold', button: 'Guard the carts', weight: 18 },
  storm: { name: 'Storm', text: 'Engines will struggle in the rain', button: 'Cover the engines', weight: 16 },
  oil: { name: 'Boiling oil', text: 'They’re heating it over the gate', button: 'Fall back', weight: 18 },
};

export const LEVELS = {
  squire: { name: 'Squire', text: 'Easy', diff: 0.7 },
  knight: { name: 'Knight', text: 'Normal', diff: 1 },
  warlord: { name: 'Warlord', text: 'Hard', diff: 1.4 },
};
export const LIMIT = 120 * 60;        // two hours of game time, in seconds
export const ENGINE_COST = 12;
export const CAMP_CAP = 60;           // men each player can keep waiting
export const TEAM = ['#3d87ad', '#d9a03a', '#5c9659', '#9560ad'];
