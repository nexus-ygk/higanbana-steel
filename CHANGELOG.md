# Changelog

## v2.0.0 (2026-12-18)
A much bigger, more medieval game with a PS2-era look, a story campaign, a career mode and Half Sword-style bodies.
### Added
- **Story mode, "The Red Banner":** an original 3-chapter campaign, 10 missions (waves, escort, hold the ground, champion duels, tournament bouts, three bosses with phases and summons), in-engine briefing cutscenes, three difficulties, checkpoints and saved progress.
- **Career mode:** pick a person, start in rags with a rusty knife or a cudgel and 10 gold, climb Peasant Pit > Town Brawls > Squire Bouts > Knights' Tournament > Champion of the Realm. In-game gold only (no real money, no cash-out) for the merchant, smith, physician and trainers. Stats grow with wins and training, injuries and dented armor carry over until healed or mended, optional permadeath with a hall of the fallen.
- **Character creator:** body build, height, weight, muscle, voice pitch, class; skin, 6 faces, 9 hair styles, hair colors, 7 beards, 6 scars; armor in 7 slots (helmet, body, arms, legs, gloves, boots, tabard); colors, metal finish, heraldic fields and emblems shown on shields, tabards and banners; weapon and off hand; a live character sheet. Save several characters and use them in every mode, online too.
- **Height, weight and muscle** change mass, knockdown resistance, strength, damage, swing speed with heavy weapons, movement speed, stamina regen and cost, and health. **Armor weight** costs stamina and speed.
- **4 new classes** (8 total): Warden (sword and heater shield), Wolfcoat (two bearded axes), Halberdier (halberd, hook trip), Thornbrother (flail and kite shield).
- **31 weapons and 4 shields** in 17 families (daggers, clubs, swords, sabers, katanas, longswords, axes, great axes, maces, war hammers, maul, flails, spears, polearms, halberds) with their own weight, length, balance and damage type; weight scales windup, recovery, stamina, damage and reach. **Half-sword grip** (R) on longswords, bastard swords and greatswords.
- **Blocking rework:** physical blade and shield contact (blocks even off-guard; shields block on contact), clashes, block strength from weapon weight, strength and shields, chip damage on weak blocks, recoil on strong blocks, guard break when a block takes your last stamina, a perfect-deflect window, shield stamina drain, flails wrapping shields, hooking axes; sparks at the contact point.
- **More animation:** class stance idles, walk/run cycles, per-family attack animations (chops, stabs, thrusts, spins, rising blows, wheel strikes), recoils, staggers, hit reactions by body part, get-up variations, finishers per class, 5 emotes (keys 1-5).
- **4 new arenas:** Tournament Lists (stands with a crowd, pavilions), Burning Village (fire that burns, mud that slows, smoke), Great Hall (pillars, braziers, banners), Forest Clearing (ravine ledge, muddy stream). Breakable crates and pushable barrels, hay and logs.
- **PS2 look:** ~480-line internal resolution with nearest upscale, ordered dither and 15-bit color (toggle in Settings), low-res canvas textures with nearest filtering, fog and baked vertex lighting in every arena, low-poly shaped characters with painted faces, hands and tapered limbs.
- Cosmetics unlock with renown from wins, story missions and career promotions. Never real money.
- Group fights against you alone (story waves, Gauntlet) are turn-based: enemies wait their turn and hang back instead of all swinging at once. Story difficulty gives the hero extra health (Squire x1.6, Knight x1.3).
- Tests: 112 (weight and muscle, the blocking rework, weapons, story missions and progress, turn-taking, career economy).
### Changed
- The three v1 arenas are rebuilt as medieval places: Castle Courtyard (stone keep, timber hoarding, banners, torches), Lily Temple (the former Bamboo Dojo), Mud Pit (palisade, crowd). The Japanese fighters are now the Lily exiles faction.
- Armor is per slot instead of four tiers; the Gauntlet maps its tiers onto pieces.
- Online lobbies send each player's full character (sanitized by the host).
### Known limits
- No joint limits on the ragdoll and no limb-on-limb collision; physical blocking is a blade-path sweep test against weapons and shields. Online is untested across real networks. Frame rate not measured on real hardware.

## v1.0.0 (2026-12-17)
First release.
### Added
- **Third-person duel combat** in the browser: over-the-shoulder camera, lock-on (Q), target switching, sprint.
- **Guard stances** (left / top / right) chosen with the mouse or right stick, an on-screen stance indicator showing your guard, the enemy's guard, incoming attacks (red, orange for unblockable) and a timing ring.
- **Light and heavy attacks**, chains, heavy finishers, feints (E, or feint into a guard break with F), **parries** (heavy from the right side just before the hit lands), **guard breaks** with counter window, free hits and directional throws, **dodges** with i-frames, dodge attacks and class specials.
- **Stamina** for every action, exhaustion (slower, weaker, knocked down by heavies).
- **Swing power** from mouse travel along the swing during the windup (75% to 135% damage) with an on-screen meter.
- **Active ragdolls:** 17-point Verlet bodies pulled toward animation poses; hit reactions, staggers, knockdowns that fall under gravity, get-ups, limp deaths.
- **Hit locations** from blade position (head, body, arms, legs), **armor** pieces in three tiers that dent and fly off, blunt and thrust armor rules, **bleeding**, **limb injuries** (limp, weak arm), finishers on downed or badly hurt enemies.
- **Four fighters** with their own models, armor and weapons: Ronin (katana), Knight-Errant (longsword), Sōhei (naginata), Reaver (great maul). Six moves each plus the shared guard break, throw, feint and finisher.
- **Modes:** Duel (best of 5) vs bot, Gauntlet (waves from peasants to champions, gold and a shop for armor, weapon quality, bandages and fighter swaps), Brawl 2v2 with bots, Training yard with a dummy (stand / block / parry / attack) and move lists.
- **Bots** on Easy, Normal and Hard: read stances, block, parry (Hard), feint, counter guard breaks, dodge unblockables, manage stamina, keep distance, avoid hazards and throw you into them.
- **Arenas:** Castle Courtyard (ledge, spiked portcullis), Bamboo Dojo (veranda ledge, bamboo spikes), Mud Pit (stakes, crowd). Ledge falls and spike impalements kill; walls stagger.
- **Juice:** hit stop, camera shake, slow motion and zoom on finishers and killing blows, sparks on blocks and parries, blood sprays and decals (blood can be turned off), dust, flying armor.
- **Sound:** all WebAudio: steel clangs, parry rings, cuts, blunt hits, armor pings, swing whooshes by power, grunts and pain voices per fighter, footsteps, body falls, crowd, drums and a menu tune.
- **Armory:** cosmetic colors and pieces (crest/plume, cape, alternate helmet, gold trim, ornate fittings) unlocked by wins.
- **Online play** (peer-to-peer, PeerJS, same approach as Higanbana Strike v3 and Gates): room code and `?join=CODE` link, host-authoritative, 1v1 Duel or 2v2 Brawl, bots fill, mid-fight join takes over a bot, a bot takes over when someone leaves.
- Gamepad support, settings (sensitivity, invert Y, volumes, blood, shake, shadows, FPS), localStorage saves.
- `tests/run.js`: Node tests for the combat rules and the simulation.
### Known limits
- Ragdoll without joint limits, no body-to-body collision. No client-side prediction online; not tested across real networks. Not measured on real hardware for frame rate.
