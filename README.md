# Higanbana Steel

**Play it online: https://nexus-ygk.github.io/higanbana-steel/** (once GitHub Pages is turned on for this repo)

Higanbana Steel: a medieval melee game in the browser by w8eyzzz, with a PS2-era look. Directional guard stances, parries, feints and guard breaks on top of active-ragdoll bodies. Your height, weight and muscle change how you fight, armor weighs you down, 31 weapons and 4 shields each have their own length, weight and balance, and blades and shields physically meet when you block. Play the story campaign *The Red Banner*, climb a career from the peasant pit in rags to Champion of the Realm, or fight duels, brawls and the Gauntlet, alone or online.

All fighters, names, story, art and sound are original. It plays like the directional-guard sword fighting games and the physics brawlers, but uses none of their names, characters or assets.

## Play / download
- **Online:** open the link above in Chrome, Edge or Firefox (needs WebGL). Click the game to capture the mouse; Esc pauses.
- **Offline copy:** go to [Releases](https://github.com/nexus-ygk/higanbana-steel/releases), download **higanbana-steel-site-vX.Y.Z.zip** (or Source code zip) from the latest release, unzip it and serve the folder (for example `python3 -m http.server`, then open http://localhost:8000). The first load needs internet once for three.js from unpkg.

Plain static files: `index.html`, `audio.js`, `net.js`, `gear.js`, `rules.js`, `ragdoll.js`, `sim.js`, `ai.js`, `story.js`, `career.js`, `models.js`, `game.js`, `menus.js`, `netgame.js` (three.js r159 from unpkg, no build step; PeerJS 1.5.4 from unpkg is loaded only when you go online). Everything is procedural: code-built models, low-resolution canvas textures, WebAudio sound. There are no image, model or audio files. Changes per version are in [CHANGELOG.md](CHANGELOG.md).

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
| R | Switch grip: half-sword on longswords, bastard swords and greatswords |
| 1 to 5 | Emotes (salute, raise weapon, shield bash, bow, roar) |
| Esc | Pause |
| Gamepad | Left stick move, right stick stance (locked) or camera, RB light, RT heavy, A dodge, X guard break, B feint, LB lock on, L3 sprint |

## How fighting works
- **Stances.** You and your opponent each hold a guard: left, top or right. The indicator around your target shows your guard (filled) and theirs (red outline). Attacks come from the side you're holding.
- **Parry.** Start a heavy from the side the attack is coming from, just before it lands (inside about 0.22 s). The attacker staggers and loses a chunk of stamina. Orange flashes are unblockable: parry or dodge those.
- **Feints, guard breaks, dodges** work as in v1: E cancels a heavy (or F feints into a grab), F grabs a guarding or recovering fighter (counter with F right away), Space dashes with a moment of invulnerability. Dodge attacks and class specials come out of the dodge.
- **Stamina.** Attacks, blocks, dodges, guard breaks and feints cost stamina. At zero you're exhausted: slower, weaker, any heavy knocks you down and your guard can be broken.
- **Swing power.** During your windup, sweep the mouse along the swing. A fast sweep hits up to 35% harder, a lazy one about 15% weaker.

## Blocking (reworked in v2)
- **Directional guard** still blocks an attack from the side you hold.
- **Physical contact.** The sim also sweeps the attacker's blade path against your weapon and shield. If the blade actually meets your blade or shield it is blocked even if your guard was on another side; a shield blocks on contact even with the guard down. Two blades meeting while both fighters wind up is a **clash**: both recoil.
- **Block strength.** Each block compares the force behind the attack (square root of weapon weight x swing power x strength, x1.55 for heavies, more for hooking axes) with the force of your guard (weapon weight, two hands, or the shield's block value, x your strength). A strong block costs little stamina and bounces a light attacker into a **recoil**. A weak block costs more, stuns longer and lets **chip damage** through. A maul heavy into a dagger guard hurts; the same hit into a kite shield barely does.
- **Shields** soak hits for about 70% of the stamina and cut chip by more than half, but flails wrap around them (weaker shield block, extra chip) and hooking axes drain extra stamina.
- **Guard break by exhaustion.** If a block takes your last stamina, your guard is broken and the hit comes through at 75%.
- **Perfect deflect.** Move your guard onto the right side within about 0.14 s of the hit (a bit longer with career Skill) and it is deflected: no stamina cost, you gain stamina, the attacker recoils.
- **Feedback.** Sparks fly from the real contact point, steel rings (wood thuds for shields), weak blocks show a "weak block" tag and the chip damage, and the weapon and body get kicked back by the force.

## Bodies: height, weight and muscle (Half Sword style)
Every character has a height (155 to 205 cm), weight (50 to 140 kg) and muscle (0 to 100), plus the weight of the armor and weapons they carry. These change the actual physics and combat numbers (a 180 cm, 80 kg, 50-muscle body is the neutral reference):
- **Mass** = body weight + armor + weapons. Heavier fighters are thrown less far, pushed less in clashes and need a harder hit to be knocked down (knockdown resistance = mass / 95). A maul heavy topples a light peasant that a big armored fighter takes standing.
- **Strength** comes from muscle, plus a little from weight and height. It raises damage (up to +30%), block strength and swing power, and lets you swing heavy weapons faster.
- **Speed** drops with body weight and carried load and rises a little with height and muscle.
- **Stamina:** muscle speeds up stamina recovery; armor weight and extra body weight slow it down and make every action cost more.
- **Health** rises with weight and muscle.
- **Weapon weight vs strength:** a heavy weapon in weak arms winds up slower (swing speed is shown in the creator per weapon).
The character sheet in the creator and in career camp shows all of these numbers live as you drag the sliders.

## Bodies: damage
- Every fighter is an **active ragdoll**: 17 jointed points pulled toward an animation pose. Hits knock the body around, knockdowns drop it under gravity, and it gets up in one of several ways. Dead fighters go limp.
- **Hit location** comes from where the blade is on the body: head (x1.45), body, arms (x0.7), legs (x0.8). Hit reactions differ by body part.
- **Armor** per slot (helmet, body, arms, legs, gloves, boots, tabard) in cloth, leather, mail or plate cuts damage, dents, protects less as it wears and flies off when it breaks. Blunt weapons get through more and dent faster; thrusts, the half-sword grip and hammer beaks find the gaps in plate.
- **Bleeding, limps, weak arms, finishers** and **hazards** (ledges, spikes, fire, mud, pillars, breakable crates) as before, with new hazards in the new arenas.

## Fighters (8 classes)
The class sets your special move and finisher style; your weapon sets the rest of your moves (light, chained light, heavy, heavy finisher, dodge attack). Every class can carry any weapon in the creator.

| Class | Default weapon | Default body | Special | Style |
|---|---|---|---|---|
| Ronin | Katana | 176 cm / 72 kg / muscle 50 | Flash draw | Fast cuts, light armor, an unblockable dash cut |
| Knight-Errant | Longsword | 180 cm / 84 kg / muscle 55 | Shoulder bash | Balanced, heavy plate, murder stroke, half-sword grip (R) |
| Sōhei | Naginata | 180 cm / 78 kg / muscle 50 | Temple kick | Warrior monk. Longest reach, leg sweeps that trip, wheel strike |
| Reaver | Great maul | 194 cm / 112 kg / muscle 80 | Bull rush | Slow brute, huge blunt hits, heavies can't be interrupted |
| Warden | Arming sword + heater shield | 178 cm / 82 kg / muscle 60 | Shield bash | Sword and board: the shield soaks hits cheaply and blocks on contact |
| Wolfcoat | Two bearded axes | 186 cm / 96 kg / muscle 85 | Leaping chop | Berserker. Chops dent armor and hook guards |
| Halberdier | Halberd | 184 cm / 88 kg / muscle 60 | Hook trip | Reach, cleaving chops, a hook that trips anyone lighter than you |
| Thornbrother | Flail + kite shield | 182 cm / 90 kg / muscle 65 | Shield charge | Armored zealot. The chain wraps around blocks |

## Character creator
Main menu > **Character creator** (also from the fighter select, story and career screens). Save as many characters as you like and pick them in any mode.
- **Body:** build presets (lean, average, athletic, stocky, heavy, giant), height, weight, muscle, voice pitch, fighting style (class).
- **Face & hair:** 8 skin tones, 6 face presets, 9 hair styles, 8 hair colors, 7 beards, 6 scars.
- **Armor:** a piece (or none) for each of the 7 slots: 12 helmets, 12 body armors, 5 arm pieces, 5 leg pieces, 4 gloves, 4 boots, 3 tabards (western and Lily-exile styles).
- **Colors & heraldry:** main and second color, metal finish, heraldic field (11 patterns), emblem (12 charges), crest / plume, cape, gold trim, ornate fittings. Shields, tabards, surcoats and banners carry your arms.
- **Weapon:** any of the 31 weapons, plus an off hand (shield, a second one-handed weapon, or none), with the full move list for that weapon.
- **Unlocks by play only.** Colors, patterns, emblems and extras unlock with renown (wins, story missions, career promotions). Nothing costs real money.

## Weapons (31 + 4 shields)
Weight sets windup, recovery, stamina cost and damage (heavier = slower, harder hitting, more momentum into blocks); length sets reach; balance toward the tip makes a weapon hit harder but come around slower. Longswords, bastard swords and greatswords can switch to the **half-sword grip** (R): shorter reach, piercing thrusts into the gaps of plate and a murder-stroke overhead.

| Weapon | Family | kg | Length | Balance (toward tip) | Hands | Damage |
|---|---|---|---|---|---|---|
| Rusty knife | Dagger | 0.3 | 0.32 m | 25% | 1 | thrust |
| Rondel dagger | Dagger | 0.45 | 0.42 m | 30% | 1 | thrust (pierces) |
| Long seax | Dagger | 0.6 | 0.5 m | 35% | 1 | thrust / cut |
| Cudgel | Club | 1.2 | 0.8 m | 60% | 1 | blunt |
| Arming sword | One-handed sword | 1.1 | 0.92 m | 25% | 1 | cut / thrust |
| Falchion | One-handed sword | 1.35 | 0.86 m | 45% | 1 | cut |
| Great messer | Saber | 1.3 | 1.0 m | 40% | 1 | cut |
| Steppe saber | Saber | 1.0 | 0.92 m | 35% | 1 | cut |
| Katana | Katana | 1.2 | 0.98 m | 30% | 2 | cut |
| Nodachi | Katana | 1.9 | 1.28 m | 35% | 2 | cut |
| Longsword | Longsword | 1.5 | 1.08 m | 22% | 2, half-sword | cut / thrust |
| Bastard sword | Longsword | 1.4 | 1.0 m | 25% | 2, half-sword | cut / thrust |
| Greatsword | Longsword | 2.8 | 1.42 m | 30% | 2, half-sword | cut / thrust |
| Hand axe | Axe | 0.9 | 0.6 m | 60% | 1 | cut (dents) |
| Bearded axe | Axe | 1.1 | 0.72 m | 62% | 1 | cut, hooks guards |
| Wood axe | Great axe | 1.6 | 0.95 m | 65% | 2 | cut |
| Dane axe | Great axe | 1.8 | 1.35 m | 70% | 2 | cut, cleaves |
| Flanged mace | Mace | 1.4 | 0.68 m | 70% | 1 | blunt |
| Morning star | Mace | 1.7 | 0.78 m | 75% | 1 | blunt, spiked |
| War hammer | War hammer | 2.2 | 1.05 m | 70% | 2 | blunt / beak pierces |
| Lucerne hammer | War hammer | 2.9 | 1.6 m | 75% | 2 | blunt / beak pierces |
| Great maul | Maul | 4.5 | 1.12 m | 85% | 2 | blunt, uninterruptible heavies |
| Flail | Flail | 1.6 | 0.9 m | 80% | 1 | blunt, wraps blocks |
| War flail | Flail | 2.3 | 1.45 m | 80% | 2 | blunt, wraps blocks |
| Pitchfork | Spear | 1.8 | 1.55 m | 50% | 2 | thrust |
| Spear | Spear | 2.0 | 1.7 m | 45% | 2 | thrust |
| Boar spear | Spear | 2.4 | 1.6 m | 50% | 2 | thrust |
| Naginata | Polearm | 2.2 | 1.55 m | 55% | 2 | cut, sweeps legs |
| Glaive | Polearm | 2.4 | 1.6 m | 60% | 2 | cut, sweeps legs |
| Halberd | Halberd | 3.0 | 1.75 m | 65% | 2 | cut / thrust, hook trip |
| Bardiche | Halberd | 2.6 | 1.6 m | 68% | 2 | cut / thrust |

Shields: **Buckler** (1.0 kg, small), **Round shield** (3.4 kg), **Heater shield** (3.0 kg), **Kite shield** (4.5 kg, strongest block, heaviest).

## Animations
Stance idles by class (calm, twitchy, heavy), walk / strafe / run cycles, attack animations per weapon family (side cuts, overheads, thrusts, chops, stabs, low sweeps, spinning flail and wheel strikes, rising blows), blade and shield recoils, staggers, hit reactions by body part (head snap, body fold, arm and leg buckle), several get-up variations, finishers per class (iai draw, thrust, overhead, crush, axe), and five emotes (keys 1 to 5).

## Modes
- **Story: The Red Banner** (see below).
- **Career** (see below).
- **Duel:** 1v1 against a bot, best of 5 rounds. Pick the arena, difficulty and opponent class.
- **Gauntlet:** one life, from a rusty weapon and no armor against waves up to champions, with gold (in-game only) for armor and steel between waves.
- **Brawl 2v2:** you and a bot ally against two bots, best of 3.
- **Training yard:** a shielded dummy that stands, blocks, parries or attacks, with the move list and your last hit.
- **Multiplayer:** online Duel or Brawl, see below.

## Story: The Red Banner
An original campaign in three chapters. The old Count is poisoned, his cousin Duke Morcant takes the thorn crown with the Black Boar mercenaries, and a nobody from a burned village ends up carrying the red spider-lily banner of the Lily exiles against him. Each mission opens with a briefing cutscene shot in-engine (camera moves between the speakers, typed dialogue, skip with Esc).

| Chapter | Missions |
|---|---|
| I: Ash on the Ford | 1. The Burning of Edda's Ford (survive 3 waves, Burning Village) · 2. The Miller's Road (escort Brother Anselm, Forest Clearing) · 3. Half-Ear (boss: Gerrit Half-Ear with two axes, Mud Pit) |
| II: The Red Banner | 1. The Lily Temple (hold the shrine for 70 s with Kaito, Lily Temple) · 2. Trial of the Lily (champion duel vs Sister Kaede) · 3. The Tourney at Varrow (three tournament bouts, Tournament Lists) |
| III: Crown of Thorns | 1. The Gatehouse (3 waves with allies, Castle Courtyard) · 2. Hold the Portcullis (hold the winch for 60 s) · 3. The Black Lance (boss: Sir Aldric, Great Hall) · 4. The Thorn King (boss: Duke Morcant, two phases, Great Hall) |

Three difficulties (Squire, Knight, Warlord); as the hero you get extra health on Squire (x1.6) and Knight (x1.3), none on Warlord. When several enemies face you alone (story waves, Gauntlet) they take turns: while one swings, the others hang back in sight instead of piling on. Bosses change at health marks (faster, call guards). Missions with stages save **checkpoints**; progress, checkpoints and the best difficulty per mission are saved in localStorage. Missions unlock in order. Fight as any class or any character you made.

## Career (rags to champion)
Pick a person (any class or one of your characters), name them, choose a rusty knife or a cudgel and whether **permadeath** is on. You start in rags with 10 gold and Strength, Endurance, Skill and Vitality at 1.
- **Rank ladder:** Peasant Pit (3 fights) > Town Brawls (3) > Squire Bouts (3) > Knights' Tournament (4) > Champion of the Realm (1 fight in the Great Hall). Each rank ends with its champion. Opponents get better armor, steel, bodies and skill as you climb.
- **Gold is in-game only.** Purses pay gold you spend at the **merchant** (weapons, shields and armor; stock grows with rank; sell back for 40%), the **smith** (mend dented armor), the **physician** (bandages, or a surgeon to heal fully and set a limp or weak arm) and **trainers** (raise a stat for gold and a day). There is no real-money purchase anywhere and nothing can be cashed out.
- **Stat growth:** wins give experience that raises your stats in turn; training raises the one you choose. Strength adds muscle, Endurance stamina, Skill a longer perfect-deflect window and faster swings, Vitality health.
- **Injuries carry over:** health, a limp, a weak arm and the condition of every armor piece carry from fight to fight until you rest, pay the physician or the smith.
- **Losing** costs gold and leaves you hurt. With permadeath on, dying ends the career and your fighter goes to the hall of the fallen.

## Arenas (7)
- **Castle Courtyard:** grey stone keep with timber hoardings and banners. Broken battlement (ledge) north, spiked portcullis east, a well, barrels and crates.
- **Lily Temple:** the Lily exiles' hall on a cliff (the v1 dojo, rebuilt). Open veranda ledge, bamboo spike rack.
- **Mud Pit:** peasant fighting pit with a palisade, sharpened stakes and a jeering crowd.
- **Tournament Lists** (new): fenced tilting ground, pavilions, stands full of spectators, pennants, a rack of pikes on the west fence.
- **Burning Village** (new): timber houses and thatch on fire at dusk, smoke, patches of fire that burn, mud that slows, a stake palisade.
- **Great Hall** (new): stone pillars to throw people into, braziers at both ends, banners overhead.
- **Forest Clearing** (new): old oaks at dusk, a ravine ledge to the south, a muddy stream.

## Look (PS2 mode)
On by default: the scene renders at about 480 lines and is upscaled with nearest-neighbor, with an ordered dither and 15-bit color, like a PS2 on a CRT. Textures are small canvas textures with nearest filtering, lighting is baked into vertex colors where possible, and every arena has distance fog. Characters are low-poly but shaped: faces with eyes, nose and brows, beards and hair, hands, tapered limbs and torsos. Turn PS2 mode off in Settings for full resolution. Draw calls stay around 60 to 75 per frame in a duel (measured in all seven arenas; meshes are merged per texture).

## Bots
Easy, Normal and Hard. They read your attack direction after a reaction delay (about 0.36 / 0.23 / 0.16 s) and guard that side with a chance by difficulty, so fast lights get through Easy bots and heavies rarely get through Hard ones. Hard bots parry, Normal and Hard feint, counter guard breaks, dodge unblockables, attack from sides you aren't guarding, chain after a hit, back off to get stamina back, stay away from ledges and spikes, and try to throw you into them.

## Multiplayer (peer-to-peer)
1. Main menu > **Multiplayer**. Type your name.
2. **Host a game.** You get a room code and an invite link (`https://nexus-ygk.github.io/higanbana-steel/?join=CODE`).
3. Your friend opens the link (it connects on its own) or types the code and presses **Join**.
4. Pick teams and fighters: any class or any character you made in the creator (body, weight, gear, weapon, shield and heraldry go to everyone; the host checks them). The host picks the mode (Duel 1v1 or Brawl 2v2), arena and bot difficulty, then presses **Start fight**. Bots fill empty slots (up to 4 players).
- The host's browser runs the fight and sends every fighter's state and ragdoll 20 times a second. Your input goes to the host about 30 times a second, so you react with a delay equal to your ping.
- A friend can join a fight in progress and takes over a bot. If a friend leaves (or the host hears nothing from them for 20 s), a bot takes over. If the host leaves, the fight ends.
- **How it connects:** the free public PeerJS broker (0.peerjs.com) introduces the browsers, then they talk directly over WebRTC. No game server. Some strict networks (some school, office or mobile networks) block direct connections and joining can fail there. Everyone needs the same game version.

## Settings and saves
Mouse sensitivity, invert camera Y, master / effects / music volume, PS2 look on or off, blood, camera shake, shadows (turn off for speed), FPS counter. Settings, characters, cosmetics unlocks, story progress, your career and your record are saved in localStorage.

## Tests
`node tests/run.js` runs 112 Node tests: combat rules, the simulation (every class's moves, blocks, parries, guard breaks, throws into hazards, knockdowns and get-ups, finishers, bot duels to a winner in every arena), the 31 weapons and the half-sword grip, height / weight / muscle and armor weight, the blocking rework (physical contact, block strength, chip, guard break, perfect deflect, clashes), story missions and progress, enemies taking turns in group fights, and the career economy. No dependencies.

## Known limits (v2.0)
- The ragdoll is a point-and-stick body without joint angle limits: limbs can bend oddly in a bad fall. Bodies push apart but don't collide limb against limb; blades only physically collide with blades and shields (for blocking), not with bodies.
- Physical blocking checks the attacker's blade path against the defender's weapon and shield at the moment of impact; it is a sweep test, not a full rigid-body simulation.
- Story allies and bosses are bots with mission scripting, not hand-animated set pieces; cutscenes are camera moves and dialogue over the live scene, without lip sync or voice acting.
- Online play has no client-side prediction. It was tested between browsers on one machine with a local PeerJS broker, not across real networks or with the public broker.
- Frame rate on real hardware hasn't been measured (headless tests use a software renderer). Turn shadows or PS2 mode off if it struggles.
- Sound is synthesized; not checked on real speakers or Safari.
