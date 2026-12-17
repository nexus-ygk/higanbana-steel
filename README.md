# Higanbana Steel

**Play it online: https://nexus-ygk.github.io/higanbana-steel/** (once GitHub Pages is turned on for this repo)

Higanbana Steel: a browser melee duel game by w8eyzzz. Directional guard stances, parries, feints and guard breaks, on top of active-ragdoll bodies: where a hit lands matters, armor dents and flies off, cuts bleed, a leg wound makes you limp, and a good throw sends someone off a ledge or into a wall of spikes.

All fighters, names, art and sound are original. It plays like the directional-guard sword fighting games and the physics brawlers, but uses none of their names, characters or assets.

## Play / download
- **Online:** open the link above in Chrome, Edge or Firefox (needs WebGL). Click the game to capture the mouse; Esc pauses.
- **Offline copy:** go to [Releases](https://github.com/nexus-ygk/higanbana-steel/releases), download **higanbana-steel-site-vX.Y.Z.zip** (or Source code zip) from the latest release, unzip it and serve the folder (for example `python3 -m http.server`, then open http://localhost:8000). The first load needs internet once for three.js from unpkg.

Plain static files: `index.html`, `audio.js`, `net.js`, `rules.js`, `ragdoll.js`, `sim.js`, `ai.js`, `models.js`, `game.js`, `netgame.js` (three.js r159 from unpkg, no build step; PeerJS 1.5.4 from unpkg is loaded only when you go online). Everything is procedural: code-built models, canvas textures, WebAudio sound. There are no image, model or audio files. Changes per version are in [CHANGELOG.md](CHANGELOG.md).

## Controls
| Key | Action |
|---|---|
| W A S D | Move. While locked on you strafe around your target |
| Mouse | Locked on: pick your guard stance (move toward left, top or right). Not locked: turn the camera |
| Left click | Light attack (fast, chains) |
| Right click | Heavy attack (slow, hits hard). Also your parry, see below |
| E | Feint: cancel a heavy before it commits |
| F | Guard break (grab). Press F right after you get grabbed to counter. Holding someone: click for a free hit, F (+ a direction) to throw. Next to a downed or badly hurt enemy: finisher |
| Space (+ direction) | Dodge. Light during a dodge = dodge attack, heavy during a dodge = class special |
| Q | Lock on / off |
| Tab or mouse wheel | Switch target (Brawl, Gauntlet) |
| Shift | Sprint (your guard drops) |
| Arrow keys | Also set your stance (left / up / right) |
| Esc | Pause |
| Gamepad | Left stick move, right stick stance (locked) or camera, RB light, RT heavy, A dodge, X guard break, B feint, LB lock on, L3 sprint |

## How fighting works
- **Stances.** You and your opponent each hold a guard: left, top or right. The indicator around your target shows your guard (filled, blue-white) and theirs (red outline). Attacks come from the side you're holding.
- **Blocking.** An incoming attack flashes red on the side it's coming from, with a ring closing in until it lands. Hold your guard on that side and it's blocked (heavies still chip a little). Blocking costs stamina; with no stamina left your guard gets crushed.
- **Parry.** Start a heavy from the side the attack is coming from, just before it lands (inside about 0.22 s). The attacker staggers and loses a chunk of stamina. Orange flashes are unblockable: parry or dodge those.
- **Feints.** Cancel a heavy with E before it commits, or feint straight into a guard break with F.
- **Guard break.** F grabs someone who's guarding or recovering. It bounces off a fighter who's winding up an attack. The grabbed fighter can counter with F right away. Otherwise you get a free hit or a throw.
- **Dodge.** Short dash with a moment of invulnerability. Dodge attacks and class specials come out of it.
- **Stamina.** Attacks, blocks, dodges, guard breaks and feints cost stamina; it only refills when you stop attacking. At zero you're exhausted: slower, weaker, and any heavy knocks you down.
- **Swing power.** During your windup, sweep the mouse along the swing: leftward for a swing from your right, rightward from your left, downward for an overhead. A fast sweep hits up to 35% harder, a lazy one about 15% weaker. A meter shows it under the crosshair area.

## Bodies (the physics part)
- Every fighter is an **active ragdoll**: 17 jointed points pulled toward an animation pose. Hits knock the body around, knockdowns drop it under gravity, and it climbs back up (kneel, then stand). Dead fighters go limp.
- **Hit location** comes from where the blade actually is on the body when it lands: head (x1.45), body, arms (x0.7), legs (x0.8).
- **Armor** (head, body, arms, legs; leather, mail or plate) cuts damage, dents (darker, twisted) as it takes hits, protects less as it wears, and flies off when it breaks. Blunt weapons get through more and dent faster; thrusts find gaps.
- **Bleeding** from cuts on bare or leather spots drains health over time and drips blood.
- **Injuries:** enough leg damage and you limp (slower, shorter dodges). Enough arm damage and your attacks are weaker and slower.
- **Knockdowns:** heavies on an exhausted fighter, trips (Sōhei leg sweeps), hard head hits without a good helmet (blunt goes through helmets). A downed fighter can be finished (F): it kills at 45 health or less, otherwise it's a heavy stab.
- **Hazards:** each arena has a ledge or spikes (or both). Throws and shoves send people into them: off a ledge is death, into spikes is a lot of damage (often death). Throws into walls stagger.

## Fighters
| Fighter | Weapon | Style |
|---|---|---|
| Ronin | Katana | Fastest. Light armor. Kesa-giri heavy finisher after a light, Wind-step cut dodge attack, **Flash draw**: unblockable dash cut |
| Knight-Errant | Longsword | Balanced, plate armor. **Murder stroke**: pommel-first overhead that dents armor and can knock down, Rising thrust that finds gaps, **Shoulder bash** shove |
| Sōhei | Naginata | Warrior monk. Longest reach. Side heavies **sweep the legs and trip**, Wheel strike hits everyone in front, Temple kick shove |
| Reaver | Great maul | Slow brute, most health. Blunt hits, **heavies can't be interrupted**, cleaving side heavies, Skull splitter overhead, **Bull rush** charge |

Every fighter has light, chained light, heavy, heavy finisher (heavy right after a light), dodge attack and special, plus guard break, throw, feint and finisher. The full list with timings is in the fighter select screen and the pause menu.

## Modes
- **Duel:** 1v1 against a bot, best of 5 rounds (first to 3). Pick the arena, difficulty and opponent.
- **Gauntlet:** one life. You start with a rusty weapon and no armor against peasants, then militia, men-at-arms, knights and champions, up to three at once. Between fights you get gold (in-game only) to buy armor pieces (leather, mail, plate per slot), better steel, bandages or a different fighter. Health carries over (plus a little rest).
- **Brawl 2v2:** you and a bot ally against two bots, best of 3. Team rings under everyone's feet.
- **Training yard:** a dummy that stands, blocks, parries or attacks. Shows your last hit (location, damage, swing power) and the move list.
- **Multiplayer:** see below.

## Arenas
- **Castle Courtyard:** stone yard. A broken battlement on the north side is a ledge over a long drop; a spiked portcullis on the east.
- **Bamboo Dojo:** wooden hall on a cliff with shoji walls and lanterns. The open veranda on the south is a ledge into the gorge; a bamboo spike rack on the east wall.
- **Mud Pit:** round pit with a palisade, a crowd, and two stretches of sharpened stakes.

## Bots
Easy, Normal and Hard. They read your attack direction after a reaction delay (about 0.36 / 0.23 / 0.16 s) and guard that side with a chance by difficulty, so fast lights get through Easy bots and heavies rarely get through Hard ones. Hard bots parry, Normal and Hard feint, counter guard breaks, dodge unblockables, attack from sides you aren't guarding, chain after a hit, back off to get stamina back, stay away from ledges and spikes, and try to throw you into them.

## Armory (cosmetics)
Main and second colors and extra pieces per fighter: helmet crest or plume, cape, alternate helmet, gold trim, ornate weapon fittings. They unlock as you win: duels, brawls and online matches count, and so does every 3rd Gauntlet wave. Cosmetic only, nothing costs real money.

## Multiplayer (peer-to-peer)
1. Main menu > **Multiplayer**. Type your name.
2. **Host a game.** You get a room code and an invite link (`https://nexus-ygk.github.io/higanbana-steel/?join=CODE`).
3. Your friend opens the link (it connects on its own) or types the code and presses **Join**.
4. Pick teams and fighters. The host picks the mode (Duel 1v1 or Brawl 2v2), arena and bot difficulty, then presses **Start fight**. Bots fill empty slots (up to 4 players).
- The host's browser runs the fight and sends every fighter's state and ragdoll 20 times a second. Your input goes to the host about 30 times a second, so you react with a delay equal to your ping.
- A friend can join a fight in progress and takes over a bot. If a friend leaves (or the host hears nothing from them for 20 s), a bot takes over. If the host leaves, the fight ends.
- **How it connects:** the free public PeerJS broker (0.peerjs.com) introduces the browsers, then they talk directly over WebRTC. No game server. Some strict networks (some school, office or mobile networks) block direct connections and joining can fail there. Everyone needs the same game version.

## Settings and saves
Mouse sensitivity, invert camera Y, master / effects / music volume, blood on or off, camera shake, shadows (turn off for speed), FPS counter. Settings, cosmetics and your record (wins, duels, brawls, best Gauntlet wave, kills) are saved in localStorage.

## Tests
`node tests/run.js` runs the combat rule unit tests and simulation tests (every fighter's moves, blocks, parries, guard breaks and counters, throws off ledges and into spikes, knockdown and get-up, finishers, bleeding, full bot duels to a winner, brawl, Gauntlet shop). No dependencies.

## Known limits (v1.0)
- The ragdoll is a point-and-stick body without joint angle limits: limbs can bend oddly when someone falls badly. Bodies don't collide with each other, only push apart; weapons pass through bodies visually.
- Hit detection decides block/parry/hit by rules (direction, timing, reach and angle) at the moment of impact; the blade position only decides where the hit lands.
- Online play has no client-side prediction. It was tested between two browsers on one machine with a local PeerJS broker, not across real networks or with the public broker.
- Frame rate on real hardware hasn't been measured; it was built for 60 fps on a mid laptop (simple meshes, one shadow light, a few hundred particles). Turn shadows off in Settings if it struggles.
- Sound is all synthesized; it hasn't been checked on real speakers or on Safari.
