# Orbit Arcade

**Play: https://sirnovatofublaster.github.io/orbit-arcade/**

Multiplayer browser games for 2–4 friends. One person hosts from their browser, everyone else joins with a room code. It's a static site with no server and no accounts. Players connect directly to each other over WebRTC (via [PeerJS](https://peerjs.com)).

- **Homepage:** `index.html` lists the games.
- **Orbit Estates:** `orbit-estates/`, a space-station property trading game.
- **Orbit Estates 3D:** `orbit-estates-3d/`, the same game on a 3D board. Both versions can join the same room.
- **Nova Imperium:** `nova-imperium/`, a real-time space empire game (OGame style): build, research, send fleets, raid and invade. Play solo against AI empires or with friends.
- **Crownbreak:** `crownbreak/`, a real-time co-op castle siege. Play solo with AI allies or with friends.
- **Rustbowl:** `rustbowl/`, a 3D demolition derby. Play solo against computer drivers or with friends.
- **Rubble:** `rubble/`, a 3D city-flattening game. Two shots per random city, 28 weapons to research, saves in the browser. Play solo or see who does the most damage to the same city.
- **Boarded Up:** `boarded-up/`, a 3D zombie survival game for 1 to 4 players in the Rubble city. Eight classes, 13 guns, 22 house upgrades, 12 kinds of zombie and up to 520 of them at once. Rubble's weapons outside. Bodies pile up against the walls. The computer plays empty spots.
- **Shared code:** `shared/` holds the networking (`net.js`), artwork (`art.js`), rendered planets (`img/`) and PeerJS (`vendor/`).

Old Orbit Estates invite links that point at the site root are forwarded to the game automatically.

---

# Orbit Estates

A space-station property trading game for 2–4 friends, played in the browser. Buy up the station, build domes and towers, trade, and bankrupt your crew.

It's a static site: no server and no accounts. One player hosts from their browser and the others join with a room code. The browsers connect directly to each other over WebRTC (via [PeerJS](https://peerjs.com)).

## How to play with friends

1. Open the site (your GitHub Pages link).
2. **Host:** type your name and click **Host a new game**. Share the room code or the invite link.
3. **Everyone else:** open the site, type your name and the code, and click **Join**.
4. Everyone picks a badge and colour, the host picks the house rules and clicks **Start**.

**The host's tab must stay open for the whole game.** It runs the game. If it closes by accident, open the site again on the same browser and click **Resume game** — everyone reconnects automatically.

If a friend's connection drops, they reload the page and rejoin their seat. If they're gone for good, the host can skip their turns.

## Rules

Classic property-trading rules, renamed for space:

| Here | Classic |
| --- | --- |
| Launch | Go |
| Airlock | Jail |
| Security Breach | Go to Jail |
| Zero-G Lounge | Free Parking |
| Docks A–D | Stations |
| Reactor, Oxygen Plant | Utilities |
| Signal / Cargo Drop | Chance / Community Chest |
| Domes / Tower | Houses / Hotel |
| Districts (Scrapyard … Command Deck) | Colour sets |
| ₵ (credits) | Money |

- Buy what you land on, or send it to auction. Each bid resets a 10-second timer.
- Own a whole colour set to double its base rent and to build. Build evenly.
- Mortgage for half the price; paying it off costs that plus 10%.
- Trade properties and cash with anyone, any time. Properties in a set with domes can't be traded.
- Three doubles in a row sends you to the Airlock. To get out, roll doubles, pay ₵50, or use an override pass. After three failed rolls you pay and move.
- If you can't pay, sell domes, mortgage or trade. If that isn't enough, declare bankruptcy. Your properties go to whoever you owed.

House rules the host can toggle: Lounge jackpot (taxes and fines go to the Zero-G Lounge), double money for landing exactly on Launch, auctions, and starting cash.

## Testing locally

Serve the folder with any static server and open it with `?local=1`, for example:

```sh
python3 -m http.server 8000
# open http://localhost:8000/orbit-estates/?local=1 in several tabs
```

In local mode, tabs in the same browser talk to each other directly, without the internet.

Rules engine tests (Node 18+):

```sh
npm test
```

This plays hundreds of random bot games and checks rent, building, auctions, trades, the Airlock and bankruptcy.

## Files

- `orbit-estates/js/board.js` — spaces, prices, rents and cards
- `orbit-estates/js/engine.js` — the rules (pure functions; the host runs every move through them)
- `orbit-estates/js/ui.js` — screens
- `orbit-estates/js/main.js` — hosting, joining, reconnecting and wiring the clicks
- `shared/net.js` — PeerJS and local-tab connections, used by every game
- `shared/art.js` — logo, player badges and space icons (inline SVG)
- `shared/img/` — rendered planets, stars and the nebula background
- `shared/vendor/peerjs.min.js` — PeerJS 1.5.5 (MIT licence, see `PEERJS-LICENSE`)
- `tools/render_space.py` — renders the planets (`python3 tools/render_space.py shared/img`, needs numpy and Pillow)
- `orbit-estates-3d/js/scene.js` — the 3D board: station, pieces, dice, camera and animations (no rules)
- `orbit-estates-3d/js/main.js` — keeps the 3D board in step with the game and lays the panels over it. Rules, rooms and screens come from `orbit-estates/js/`, through `view.js`
- `shared/vendor/three-kit.js` — the parts of three.js the board needs (rebuild with `tools/three-kit/build.sh`)
- `test/orbit-sim.mjs` — rules tests (`npm test`)

---

# Nova Imperium

A real-time space empire game for 1–4 players: play **solo** against 1–3 computer empires (easy, normal or hard), or with friends, with AI empires filling any empty seats. Everything runs on timers: buildings, research, ship production and fleet flights. The host's browser keeps the galaxy's clock, and the host can pause for breaks.

- **Economy:** Mineral Mines and Trade Hubs produce resources and need energy from Fusion Plants. Each planet type has its own bonuses.
- **Research:** Weapons, Shields and Armour make units stronger in battle. Drives speed up fleets, Mining boosts income, and Astrophysics lets you hold more planets. Construction Logistics lets you queue building upgrades, Nanite Construction and Shipyard Automation speed up building, Energy Technology boosts Fusion Plants, Cargo Bays carry more loot, Fortification toughens defences and Espionage helps scouts get through.
- **Scouting:** a planet's defences and armed ships shoot down 1 scout for every 3 of them, so you need to send more scouts to well-defended planets. If any survive, you get the full report.
- **Fleets:** send them to Spy, Attack (raid for loot), Colonize, Invade (take a planet with Troop Carriers) or Deploy. They take real time to fly there and back, and you can recall them.
- **Combat:** fleets fight on arrival against every ship and defence on the planet, for up to 6 rounds. Shields recharge each round, damaged ships can explode, and 70% of destroyed defences are repaired afterwards.
- **Winning:** take every homeworld, or have the highest score when time runs out.
- **Fog of war:** you only see your own fleets, enemy fleets heading for your planets, and what your scouts report.
- **AI empires:** they build their economy, research, scout, colonise, raid and invade on their own (`nova-imperium/js/ai.js`). Hard AIs get a production bonus and think faster; easy ones are slower and get less. Solo games run entirely in your browser and pause while the tab is hidden.

Files: `nova-imperium/js/data.js` (all the numbers), `engine.js` (rules, clock, combat), `ai.js` (computer empires), `ui.js` (screens), `sprites.js` (ship art), `main.js` (hosting, solo mode and live updates). Building art is in `nova-imperium/img/`, drawn by `tools/render_buildings.py`. Tests: `test/nova-sim.mjs` and `test/nova-ai.mjs` (whole games between AI empires). To try it alone, open `nova-imperium/?local=1` in several tabs.

---

# Crownbreak

A real-time co-op siege for 1–4 players. Break five walls and kill the king within two hours of game time (the host can pick 1.5× or 2× speed). AI allies can fill empty seats.

- **Supply:** food and gold hire men into each player's camp by themselves. Send them to the front, where they arrive after a few minutes. Stone is shared, and pays for siege engines and upgrades. AI allies only spend their own share of it.
- **Walls:** the Palisade, Outer Wall, Lower Town, Inner Keep and King's Hall. Engines break stone walls, men win streets and halls.
- **Classes:** eight, each with three buildings and a seven-skill research tree. Neighbours on the wheel form a bond, and mixed bands fight better.
- **Buildings:** four shared ones go to level 10 and class ones to level 5. Every level adds to the building's buff.
- **The castle strikes back** about every seven minutes: night raids, camp fever, supply raids, storms and boiling oil. The more players press the red button, the less it hurts.
- **Going away:** everyone always sends at least one man a minute, even while away. Up to 60 men wait in camp and research points are saved. After 10 minutes idle (3 if disconnected, at once if you leave) an AI stands in until you come back.
- **Rubber band:** villagers rally to an army that falls behind, and the king calls up guards against one that races ahead.
- **Losing:** time runs out, morale reaches zero or the camp burns down.

Files: `crownbreak/js/data.js` (all the numbers), `engine.js` (rules and clock), `ai.js` (allies and stand-ins), `battle.js` (the animated battlefield), `ui.js` (screens), `main.js` (hosting, joining, solo) and `odds.js` (win chances shown when picking classes, made by `tools/crown_odds.mjs`). The art in `crownbreak/img/` was drawn with the scripts in `tools/crownbreak/`. Tests: `test/crown-sim.mjs`. To try multiplayer alone, open `crownbreak/?local=1` in several tabs.

---

# Rustbowl

A demolition derby for 1–4 players in a 3D arena, with computer drivers filling the other cars (4–12 in all). A game is 1, 3, 5 or 7 rounds of up to three minutes. Prize money buys upgrades in the garage between rounds, and the best total score wins.

- **Scoring:** damage dealt, 500 for each wreck and a bonus for the last four cars running.
- **Damage:** every hit pushes in the car's actual mesh where it landed. Panels bend, then tear off. Front damage slows a car and side damage makes it pull to one side.
- **Upgrades:** ten parts with three levels each. Most of them show on the car.
- **Online:** the host's browser runs the physics and sends 20 updates a second. Each friend's browser runs a ghost copy, rewinds it to every update and replays the inputs the host hasn't used yet, so steering feels instant. Dents are sent as hits, so every screen shows the same wreck.
- **Dropping out:** a computer driver takes over until you're back. Latecomers watch, then take a computer driver's place in the next round. If the host's tab closes, **Resume** restarts the current round from the garage.

Files: `rustbowl/js/sim.js` (crash physics, power-ups, computer drivers), `match.js` (rounds, money, upgrades), `wire.js` (updates and lag hiding), `car.js` (car models, denting and tearing), `scene.js` (arena and garage in 3D), `sound.js` (generated sounds), `input.js` (keys, mouse, touch, gamepad), `ui.js` and `main.js`. Tests: `test/rust-sim.mjs`. To try multiplayer alone, open `rustbowl/?local=1` in several tabs.

## Credits

The people in Boarded Up (Ultra) are from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence, see `boarded-up/people/LICENSE.txt`. `tools/people` turns them into game files. The monsters are the same people reshaped, and the hound is Rocketbox's German shepherd. Wall and roof surfaces in Ultra are CC0 photographs from ambientCG and Poly Haven, see `rubble/real/LICENSE.txt`.
