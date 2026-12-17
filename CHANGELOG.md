# Changelog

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
