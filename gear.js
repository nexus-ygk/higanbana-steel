// Higanbana Steel v2.0: gear and bodies. Pure data and functions (browser and Node). Weapon families and their movesets, 31 weapons
// and 4 shields with their own length, weight, balance and damage type, armor pieces for seven slots, the eight fighter classes,
// cosmetics (colors, heraldry, hair, faces) and Half Sword-style body stats: height, weight and muscle (plus the armor you carry)
// turn into mass, strength, speed, stamina, swing power and how hard you are to knock down.
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ---------------------------------------------------------------- weapon families (movesets). Numbers are for the family's reference weapon.
// anim: side | top | thrust | low | wheel | chop | stab | spin | rising (attack animation keys in ragdoll.js)
const FAM = {
  katana: { name: 'Katana', pose: 'sword', ref: 'katana', moves: {
    light: { name: 'Light cut', kind: 'light', windup: 0.44, recover: 0.32, dmg: 12, stam: 9, reach: 2.0, arc: 55 },
    light2: { name: 'Follow cut', kind: 'light', windup: 0.38, recover: 0.30, dmg: 11, stam: 8, reach: 2.0, arc: 55 },
    heavy: { name: 'Heavy cut', kind: 'heavy', windup: 0.72, recover: 0.50, dmg: 27, stam: 16, reach: 2.1, arc: 55, feintBy: 0.52 },
    finisher: { name: 'Kesa-giri', kind: 'heavy', windup: 0.62, recover: 0.50, dmg: 31, stam: 16, reach: 2.1, arc: 55, feintBy: 0.44, note: 'Heavy right after a light' },
    dodgeLight: { name: 'Wind-step cut', kind: 'light', windup: 0.30, recover: 0.36, dmg: 10, stam: 9, reach: 2.0, arc: 60, lunge: 1.0, note: 'Light during a dodge' } } },
  longsword: { name: 'Longsword', pose: 'sword', ref: 'longsword', alt: 'half', moves: {
    light: { name: 'Light cut', kind: 'light', windup: 0.48, recover: 0.34, dmg: 12, stam: 9, reach: 2.15, arc: 52 },
    light2: { name: 'Second cut', kind: 'light', windup: 0.42, recover: 0.32, dmg: 11, stam: 8, reach: 2.15, arc: 52 },
    heavy: { name: 'Heavy cut', kind: 'heavy', windup: 0.82, recover: 0.52, dmg: 28, stam: 16, reach: 2.2, arc: 52, feintBy: 0.6 },
    finisher: { name: 'Murder stroke', kind: 'heavy', windup: 0.70, recover: 0.55, dmg: 30, stam: 17, reach: 1.9, arc: 50, blunt: true, dirs: [1], feintBy: 0.48, note: 'Heavy after a light. Pommel-first overhead, dents armor, can knock down' },
    dodgeLight: { name: 'Rising thrust', kind: 'light', windup: 0.34, recover: 0.38, dmg: 11, stam: 9, reach: 2.3, arc: 40, thrust: true, lunge: 0.8, note: 'Light during a dodge. Thrust that finds armor gaps' } } },
  half: { name: 'Half-sword grip', pose: 'half', ref: 'longsword', moves: {
    light: { name: 'Half-sword thrust', kind: 'light', windup: 0.40, recover: 0.30, dmg: 11, stam: 8, reach: 1.75, arc: 35, thrust: true, pierce: true },
    light2: { name: 'Second thrust', kind: 'light', windup: 0.36, recover: 0.30, dmg: 10, stam: 7, reach: 1.75, arc: 35, thrust: true, pierce: true },
    heavy: { name: 'Half-sword drive', kind: 'heavy', windup: 0.70, recover: 0.50, dmg: 25, stam: 15, reach: 1.8, arc: 35, thrust: true, pierce: true, feintBy: 0.5, note: 'Point into the gaps of plate' },
    finisher: { name: 'Murder stroke', kind: 'heavy', windup: 0.66, recover: 0.55, dmg: 30, stam: 17, reach: 1.9, arc: 50, blunt: true, dirs: [1], feintBy: 0.46 },
    dodgeLight: { name: 'Pommel strike', kind: 'light', windup: 0.30, recover: 0.32, dmg: 8, stam: 8, reach: 1.4, arc: 45, blunt: true } } },
  polearm: { name: 'Polearm', pose: 'pole', ref: 'naginata', moves: {
    light: { name: 'Thrust / slash', kind: 'light', windup: 0.5, recover: 0.36, dmg: 11, stam: 9, reach: 2.75, arc: 45, thrustTop: true },
    light2: { name: 'Second thrust', kind: 'light', windup: 0.45, recover: 0.34, dmg: 10, stam: 8, reach: 2.75, arc: 45, thrustTop: true },
    heavy: { name: 'Heavy sweep', kind: 'heavy', windup: 0.88, recover: 0.55, dmg: 26, stam: 16, reach: 2.9, arc: 60, lowSides: true, trip: true, feintBy: 0.62, note: 'Side heavies sweep the legs and trip' },
    finisher: { name: 'Wheel strike', kind: 'heavy', windup: 0.72, recover: 0.60, dmg: 27, stam: 18, reach: 2.7, arc: 85, cleave: true, anim: 'wheel', feintBy: 0.5, note: 'Heavy after a light. Wide spinning cut, hits everyone in front' },
    dodgeLight: { name: 'Butt strike', kind: 'light', windup: 0.30, recover: 0.32, dmg: 8, stam: 8, reach: 1.7, arc: 55, blunt: true, note: 'Light during a dodge' } } },
  maul: { name: 'Maul', pose: 'maul', ref: 'great_maul', moves: {
    light: { name: 'Haft swing', kind: 'light', windup: 0.56, recover: 0.40, dmg: 15, stam: 11, reach: 2.05, arc: 55, blunt: true },
    light2: { name: 'Back swing', kind: 'light', windup: 0.5, recover: 0.38, dmg: 14, stam: 10, reach: 2.05, arc: 55, blunt: true },
    heavy: { name: 'Crushing blow', kind: 'heavy', windup: 1.0, recover: 0.62, dmg: 36, stam: 19, reach: 2.15, arc: 60, blunt: true, hyper: 0.22, cleave: true, feintBy: 0.7, note: 'Uninterruptible after the start' },
    finisher: { name: 'Skull splitter', kind: 'heavy', windup: 0.9, recover: 0.66, dmg: 40, stam: 20, reach: 2.1, arc: 50, blunt: true, hyper: 0.2, dirs: [1], feintBy: 0.6, note: 'Heavy after a light. Overhead, uninterruptible' },
    dodgeLight: { name: 'Haft jab', kind: 'light', windup: 0.32, recover: 0.36, dmg: 10, stam: 9, reach: 1.8, arc: 45, blunt: true, thrust: true, note: 'Light during a dodge' } } },
  sword1h: { name: 'One-handed sword', pose: 'one', ref: 'arming_sword', moves: {
    light: { name: 'Quick cut', kind: 'light', windup: 0.42, recover: 0.30, dmg: 11, stam: 8, reach: 1.95, arc: 52 },
    light2: { name: 'Return cut', kind: 'light', windup: 0.38, recover: 0.28, dmg: 10, stam: 7, reach: 1.95, arc: 52 },
    heavy: { name: 'Strong cut', kind: 'heavy', windup: 0.76, recover: 0.50, dmg: 25, stam: 15, reach: 2.0, arc: 52, feintBy: 0.55 },
    finisher: { name: 'Thrust home', kind: 'heavy', windup: 0.62, recover: 0.48, dmg: 27, stam: 15, reach: 2.05, arc: 40, thrust: true, feintBy: 0.44, note: 'Heavy after a light. A thrust into the gaps' },
    dodgeLight: { name: 'Low cut', kind: 'light', windup: 0.32, recover: 0.34, dmg: 9, stam: 8, reach: 1.9, arc: 55, lowSides: true, note: 'Light during a dodge. Side versions go for the legs' } } },
  saber: { name: 'Saber', pose: 'one', ref: 'saber', moves: {
    light: { name: 'Flick cut', kind: 'light', windup: 0.40, recover: 0.28, dmg: 11, stam: 8, reach: 1.95, arc: 58 },
    light2: { name: 'Snap cut', kind: 'light', windup: 0.35, recover: 0.27, dmg: 10, stam: 7, reach: 1.95, arc: 58 },
    heavy: { name: 'Drawing cut', kind: 'heavy', windup: 0.72, recover: 0.48, dmg: 25, stam: 15, reach: 2.0, arc: 58, feintBy: 0.52 },
    finisher: { name: 'Moulinet', kind: 'heavy', windup: 0.60, recover: 0.50, dmg: 27, stam: 16, reach: 2.0, arc: 70, cleave: true, anim: 'wheel', feintBy: 0.42, note: 'Heavy after a light. Circling cut, hits several' },
    dodgeLight: { name: 'Draw cut', kind: 'light', windup: 0.30, recover: 0.34, dmg: 10, stam: 8, reach: 2.0, arc: 60, lunge: 0.9 } } },
  axe1h: { name: 'Axe', pose: 'one', ref: 'bearded_axe', moves: {
    light: { name: 'Chop', kind: 'light', windup: 0.48, recover: 0.34, dmg: 13, stam: 9, reach: 1.85, arc: 50, anim: 'chop', dent: 1.4 },
    light2: { name: 'Back chop', kind: 'light', windup: 0.44, recover: 0.32, dmg: 12, stam: 8, reach: 1.85, arc: 50, anim: 'chop', dent: 1.4 },
    heavy: { name: 'Cleaving chop', kind: 'heavy', windup: 0.84, recover: 0.54, dmg: 30, stam: 17, reach: 1.9, arc: 55, feintBy: 0.6, anim: 'chop', dent: 1.6 },
    finisher: { name: 'Hooking chop', kind: 'heavy', windup: 0.70, recover: 0.52, dmg: 28, stam: 16, reach: 1.9, arc: 50, feintBy: 0.5, anim: 'chop', hook: true, note: 'Heavy after a light. Hooks a shield or blade: blocking it costs a lot of stamina' },
    dodgeLight: { name: 'Beard cut', kind: 'light', windup: 0.32, recover: 0.34, dmg: 10, stam: 8, reach: 1.8, arc: 55 } } },
  axe2h: { name: 'Great axe', pose: 'maul', ref: 'dane_axe', moves: {
    light: { name: 'Long chop', kind: 'light', windup: 0.56, recover: 0.40, dmg: 15, stam: 11, reach: 2.4, arc: 55, anim: 'chop', dent: 1.3 },
    light2: { name: 'Return chop', kind: 'light', windup: 0.50, recover: 0.38, dmg: 14, stam: 10, reach: 2.4, arc: 55, anim: 'chop', dent: 1.3 },
    heavy: { name: 'Great cleave', kind: 'heavy', windup: 0.98, recover: 0.60, dmg: 35, stam: 19, reach: 2.5, arc: 60, cleave: true, hyper: 0.3, feintBy: 0.68, anim: 'chop', dent: 1.4, note: 'Hits everyone in front, uninterruptible late in the swing' },
    finisher: { name: 'Headsman', kind: 'heavy', windup: 0.88, recover: 0.62, dmg: 38, stam: 20, reach: 2.4, arc: 50, dirs: [1], hyper: 0.25, feintBy: 0.6, note: 'Heavy after a light. Overhead chop' },
    dodgeLight: { name: 'Haft jab', kind: 'light', windup: 0.32, recover: 0.36, dmg: 9, stam: 9, reach: 1.8, arc: 45, blunt: true, thrust: true } } },
  mace: { name: 'Mace', pose: 'one', ref: 'flanged_mace', moves: {
    light: { name: 'Mace blow', kind: 'light', windup: 0.50, recover: 0.36, dmg: 13, stam: 9, reach: 1.75, arc: 50, blunt: true },
    light2: { name: 'Back blow', kind: 'light', windup: 0.46, recover: 0.34, dmg: 12, stam: 8, reach: 1.75, arc: 50, blunt: true },
    heavy: { name: 'Crushing swing', kind: 'heavy', windup: 0.86, recover: 0.55, dmg: 29, stam: 17, reach: 1.8, arc: 55, blunt: true, feintBy: 0.6 },
    finisher: { name: 'Crown breaker', kind: 'heavy', windup: 0.74, recover: 0.56, dmg: 32, stam: 18, reach: 1.75, arc: 45, blunt: true, dirs: [1], feintBy: 0.52, note: 'Heavy after a light. Overhead that rings helmets' },
    dodgeLight: { name: 'Rising blow', kind: 'light', windup: 0.32, recover: 0.34, dmg: 10, stam: 8, reach: 1.7, arc: 50, blunt: true, anim: 'rising' } } },
  hammer: { name: 'War hammer', pose: 'maul', ref: 'war_hammer', moves: {
    light: { name: 'Hammer blow', kind: 'light', windup: 0.52, recover: 0.38, dmg: 13, stam: 10, reach: 2.0, arc: 50, blunt: true },
    light2: { name: 'Beak hook', kind: 'light', windup: 0.48, recover: 0.36, dmg: 12, stam: 9, reach: 2.0, arc: 50, thrust: true, pierce: true, anim: 'chop' },
    heavy: { name: 'Beak strike', kind: 'heavy', windup: 0.90, recover: 0.58, dmg: 31, stam: 18, reach: 2.05, arc: 50, thrust: true, pierce: true, feintBy: 0.62, anim: 'chop', note: 'The beak punches through plate' },
    finisher: { name: 'Steeple', kind: 'heavy', windup: 0.80, recover: 0.60, dmg: 34, stam: 19, reach: 2.0, arc: 45, blunt: true, dirs: [1], feintBy: 0.55 },
    dodgeLight: { name: 'Butt spike', kind: 'light', windup: 0.32, recover: 0.36, dmg: 9, stam: 9, reach: 1.6, arc: 45, thrust: true } } },
  flail: { name: 'Flail', pose: 'one', ref: 'flail', moves: {
    light: { name: 'Chain lash', kind: 'light', windup: 0.55, recover: 0.40, dmg: 14, stam: 10, reach: 2.0, arc: 60, blunt: true, flail: true },
    light2: { name: 'Return lash', kind: 'light', windup: 0.50, recover: 0.38, dmg: 13, stam: 9, reach: 2.0, arc: 60, blunt: true, flail: true },
    heavy: { name: 'Whirling blow', kind: 'heavy', windup: 1.0, recover: 0.60, dmg: 33, stam: 19, reach: 2.1, arc: 65, blunt: true, flail: true, feintBy: 0.7, anim: 'spin', note: 'The chain wraps around shields and blades' },
    finisher: { name: 'Ball and chain', kind: 'heavy', windup: 0.86, recover: 0.62, dmg: 35, stam: 19, reach: 2.05, arc: 75, blunt: true, flail: true, cleave: true, feintBy: 0.6, anim: 'spin' },
    dodgeLight: { name: 'Low lash', kind: 'light', windup: 0.34, recover: 0.38, dmg: 10, stam: 9, reach: 1.9, arc: 60, blunt: true, flail: true, lowSides: true } } },
  spear: { name: 'Spear', pose: 'pole', ref: 'spear', moves: {
    light: { name: 'Spear thrust', kind: 'light', windup: 0.46, recover: 0.34, dmg: 11, stam: 9, reach: 2.8, arc: 30, thrust: true },
    light2: { name: 'Second thrust', kind: 'light', windup: 0.42, recover: 0.32, dmg: 10, stam: 8, reach: 2.8, arc: 30, thrust: true },
    heavy: { name: 'Lunging thrust', kind: 'heavy', windup: 0.82, recover: 0.52, dmg: 26, stam: 16, reach: 3.0, arc: 30, thrust: true, lunge: 0.9, feintBy: 0.58 },
    finisher: { name: 'Skewer', kind: 'heavy', windup: 0.72, recover: 0.55, dmg: 30, stam: 17, reach: 2.95, arc: 28, thrust: true, feintBy: 0.5 },
    dodgeLight: { name: 'Butt strike', kind: 'light', windup: 0.30, recover: 0.32, dmg: 8, stam: 8, reach: 1.7, arc: 55, blunt: true } } },
  halberd: { name: 'Halberd', pose: 'pole', ref: 'halberd', moves: {
    light: { name: 'Halberd chop', kind: 'light', windup: 0.56, recover: 0.40, dmg: 14, stam: 10, reach: 2.7, arc: 50, anim: 'chop' },
    light2: { name: 'Spike thrust', kind: 'light', windup: 0.50, recover: 0.38, dmg: 12, stam: 9, reach: 2.85, arc: 30, thrust: true },
    heavy: { name: 'Axe blade', kind: 'heavy', windup: 0.95, recover: 0.60, dmg: 33, stam: 19, reach: 2.8, arc: 60, cleave: true, feintBy: 0.66, anim: 'chop', dent: 1.3 },
    finisher: { name: 'Hook and drag', kind: 'heavy', windup: 0.80, recover: 0.60, dmg: 22, stam: 17, reach: 2.7, arc: 55, trip: true, lowSides: true, feintBy: 0.55, note: 'Heavy after a light. Side versions hook the legs and trip' },
    dodgeLight: { name: 'Butt spike', kind: 'light', windup: 0.32, recover: 0.34, dmg: 9, stam: 8, reach: 1.7, arc: 50, thrust: true } } },
  dagger: { name: 'Dagger', pose: 'one', ref: 'rondel', moves: {
    light: { name: 'Stab', kind: 'light', windup: 0.32, recover: 0.26, dmg: 8, stam: 6, reach: 1.45, arc: 45, thrust: true, anim: 'stab' },
    light2: { name: 'Second stab', kind: 'light', windup: 0.30, recover: 0.25, dmg: 8, stam: 6, reach: 1.45, arc: 45, thrust: true, anim: 'stab' },
    heavy: { name: 'Dagger drive', kind: 'heavy', windup: 0.60, recover: 0.42, dmg: 22, stam: 12, reach: 1.5, arc: 40, thrust: true, pierce: true, feintBy: 0.42, anim: 'stab' },
    finisher: { name: 'Gap strike', kind: 'heavy', windup: 0.55, recover: 0.42, dmg: 25, stam: 13, reach: 1.5, arc: 40, thrust: true, pierce: true, feintBy: 0.38, anim: 'stab' },
    dodgeLight: { name: 'Slash', kind: 'light', windup: 0.26, recover: 0.30, dmg: 7, stam: 6, reach: 1.5, arc: 60 } } },
  club: { name: 'Club', pose: 'one', ref: 'cudgel', moves: {
    light: { name: 'Club swing', kind: 'light', windup: 0.50, recover: 0.36, dmg: 11, stam: 9, reach: 1.85, arc: 52, blunt: true },
    light2: { name: 'Back swing', kind: 'light', windup: 0.46, recover: 0.34, dmg: 10, stam: 8, reach: 1.85, arc: 52, blunt: true },
    heavy: { name: 'Overhand bash', kind: 'heavy', windup: 0.84, recover: 0.54, dmg: 25, stam: 16, reach: 1.9, arc: 55, blunt: true, feintBy: 0.6 },
    finisher: { name: 'Head knock', kind: 'heavy', windup: 0.72, recover: 0.55, dmg: 27, stam: 16, reach: 1.85, arc: 45, blunt: true, dirs: [1], feintBy: 0.5 },
    dodgeLight: { name: 'Jab', kind: 'light', windup: 0.30, recover: 0.32, dmg: 8, stam: 8, reach: 1.6, arc: 45, blunt: true, thrust: true } } },
};
// ---------------------------------------------------------------- weapons. kg weight, len (hand to tip, m), bal (balance point toward the tip, 0..1),
// butt (behind the hand), grip (hand spacing for two hands), hands, dmg (multiplier), price (in-game gold), look (model style)
const W = (id, name, fam, kg, len, bal, o) => Object.assign({ id, name, fam, kg, len, bal, butt: 0.2, grip: 0.18, hands: 1, dmg: 1, price: 50, look: fam }, o || {});
const WEAPONS = {};
[
  W('rusty_knife', 'Rusty knife', 'dagger', 0.3, 0.32, 0.25, { dmg: 0.8, price: 0, look: 'knife', rusty: true, desc: 'What you could find. Short, quick, weak.' }),
  W('rondel', 'Rondel dagger', 'dagger', 0.45, 0.42, 0.3, { price: 40, look: 'rondel', desc: 'Stiff spike of a blade for the gaps in plate.' }),
  W('seax', 'Long seax', 'dagger', 0.6, 0.5, 0.35, { dmg: 1.05, price: 55, look: 'seax', desc: 'Heavy single-edged knife.' }),
  W('cudgel', 'Cudgel', 'club', 1.2, 0.8, 0.6, { dmg: 0.9, price: 0, look: 'club', desc: 'A knotted stick. Better than fists.' }),
  W('arming_sword', 'Arming sword', 'sword1h', 1.1, 0.92, 0.25, { price: 90, look: 'arming', desc: 'The knightly side sword. Fast, good with a shield.' }),
  W('falchion', 'Falchion', 'sword1h', 1.35, 0.86, 0.45, { dmg: 1.08, price: 110, look: 'falchion', desc: 'Broad chopping blade, weight near the tip.' }),
  W('messer', 'Great messer', 'saber', 1.3, 1.0, 0.4, { price: 120, look: 'messer', desc: 'Long knife with a sword\'s reach.' }),
  W('saber', 'Steppe saber', 'saber', 1.0, 0.92, 0.35, { price: 100, look: 'saber', desc: 'Curved, light and quick.' }),
  W('katana', 'Katana', 'katana', 1.2, 0.98, 0.3, { hands: 2, grip: 0.17, butt: 0.28, price: 150, look: 'katana', east: true, desc: 'Curved two-hander of the Lily exiles.' }),
  W('nodachi', 'Nodachi', 'katana', 1.9, 1.28, 0.35, { hands: 2, grip: 0.22, butt: 0.36, price: 220, look: 'nodachi', east: true, desc: 'Field sword, long and slow to come around.' }),
  W('longsword', 'Longsword', 'longsword', 1.5, 1.08, 0.22, { hands: 2, grip: 0.2, butt: 0.26, alt: true, price: 160, look: 'longsword', desc: 'Two-handed sword. Press R for the half-sword grip.' }),
  W('bastard', 'Bastard sword', 'longsword', 1.4, 1.0, 0.25, { hands: 2, grip: 0.18, butt: 0.24, alt: true, price: 140, look: 'bastard', desc: 'Hand-and-a-half sword. R for half-sword.' }),
  W('greatsword', 'Greatsword', 'longsword', 2.8, 1.42, 0.3, { hands: 2, grip: 0.26, butt: 0.36, alt: true, dmg: 1.05, price: 260, look: 'greatsword', desc: 'Huge, slow, terrifying reach. R for half-sword.' }),
  W('hand_axe', 'Hand axe', 'axe1h', 0.9, 0.6, 0.6, { dmg: 0.92, price: 40, look: 'handaxe', desc: 'Small axe. Quick chops.' }),
  W('bearded_axe', 'Bearded axe', 'axe1h', 1.1, 0.72, 0.62, { price: 70, look: 'beard', desc: 'Hooked blade that pulls shields down.' }),
  W('wood_axe', 'Wood axe', 'axe2h', 1.6, 0.95, 0.65, { hands: 2, grip: 0.28, butt: 0.12, dmg: 0.85, price: 15, look: 'woodaxe', desc: 'A woodcutter\'s tool turned weapon.' }),
  W('dane_axe', 'Dane axe', 'axe2h', 1.8, 1.35, 0.7, { hands: 2, grip: 0.32, butt: 0.15, price: 150, look: 'dane', desc: 'Long-hafted war axe. Huge cleaving chops.' }),
  W('flanged_mace', 'Flanged mace', 'mace', 1.4, 0.68, 0.7, { price: 90, look: 'mace', desc: 'Flanged iron head that dents plate.' }),
  W('morning_star', 'Morning star', 'mace', 1.7, 0.78, 0.75, { dmg: 1.05, price: 110, look: 'star', desc: 'Spiked ball on a haft.' }),
  W('war_hammer', 'War hammer', 'hammer', 2.2, 1.05, 0.7, { hands: 2, grip: 0.3, butt: 0.2, price: 170, look: 'hammer', desc: 'Hammer face and a beak that pierces plate.' }),
  W('lucerne', 'Lucerne hammer', 'hammer', 2.9, 1.6, 0.75, { hands: 2, grip: 0.5, butt: 0.45, pose: 'pole', price: 240, look: 'lucerne', desc: 'Pole hammer. Reach and a beak for armor.' }),
  W('great_maul', 'Great maul', 'maul', 4.5, 1.12, 0.85, { hands: 2, grip: 0.3, butt: 0.22, price: 180, look: 'maul', desc: 'A block of iron on a pole. Slow, crushing, unstoppable.' }),
  W('flail', 'Flail', 'flail', 1.6, 0.9, 0.8, { price: 120, look: 'flail', desc: 'Ball and chain. Wraps around blocks.' }),
  W('war_flail', 'War flail', 'flail', 2.3, 1.45, 0.8, { hands: 2, grip: 0.3, butt: 0.2, pose: 'maul', price: 90, look: 'warflail', desc: 'Threshing flail with iron bands. Two hands.' }),
  W('pitchfork', 'Pitchfork', 'spear', 1.8, 1.55, 0.5, { hands: 2, grip: 0.5, butt: 0.55, dmg: 0.85, price: 10, look: 'fork', desc: 'Farm tool. Long, at least.' }),
  W('spear', 'Spear', 'spear', 2.0, 1.7, 0.45, { hands: 2, grip: 0.55, butt: 0.6, price: 60, look: 'spear', desc: 'Long reach, fast thrusts.' }),
  W('boar_spear', 'Boar spear', 'spear', 2.4, 1.6, 0.5, { hands: 2, grip: 0.55, butt: 0.55, dmg: 1.08, price: 100, look: 'boar', desc: 'Winged spear, heavy head.' }),
  W('naginata', 'Naginata', 'polearm', 2.2, 1.55, 0.55, { hands: 2, grip: 0.55, butt: 0.55, price: 180, look: 'naginata', east: true, desc: 'Curved blade on a pole. Sweeps the legs.' }),
  W('glaive', 'Glaive', 'polearm', 2.4, 1.6, 0.6, { hands: 2, grip: 0.55, butt: 0.5, price: 150, look: 'glaive', desc: 'Big knife on a pole.' }),
  W('halberd', 'Halberd', 'halberd', 3.0, 1.75, 0.65, { hands: 2, grip: 0.55, butt: 0.5, price: 200, look: 'halberd', desc: 'Axe, spike and hook on a pole.' }),
  W('bardiche', 'Bardiche', 'halberd', 2.6, 1.6, 0.68, { hands: 2, grip: 0.55, butt: 0.5, price: 160, look: 'bardiche', desc: 'Long crescent axe on a pole.' }),
].forEach((w) => (WEAPONS[w.id] = w));
const WEAPON_IDS = Object.keys(WEAPONS);
// shields: block = how much force it soaks, r = radius (m)
const SHIELDS = {
  buckler: { id: 'buckler', name: 'Buckler', kg: 1.0, r: 0.17, block: 1.05, price: 30, look: 'buckler', desc: 'Small fist shield. Light, little cover.' },
  round_shield: { id: 'round_shield', name: 'Round shield', kg: 3.4, r: 0.38, block: 1.45, price: 60, look: 'round', desc: 'Wooden round shield with an iron boss.' },
  heater: { id: 'heater', name: 'Heater shield', kg: 3.0, r: 0.32, block: 1.4, price: 80, look: 'heater', desc: 'Knightly shield, painted with your arms.' },
  kite: { id: 'kite', name: 'Kite shield', kg: 4.5, r: 0.36, block: 1.7, price: 110, look: 'kite', desc: 'Tall shield that covers to the knee. Heavy.' },
};
const SHIELD_IDS = Object.keys(SHIELDS);
const isShield = (id) => !!SHIELDS[id];
// ---------------------------------------------------------------- armor pieces. tier 0..3 (protection), kg, style (model), east = Lily exile style
const SLOTS = ['head', 'body', 'arms', 'legs', 'gloves', 'boots', 'tabard'];
const SLOT_NAME = { head: 'Helmet', body: 'Body', arms: 'Arms', legs: 'Legs', gloves: 'Gloves', boots: 'Boots', tabard: 'Tabard' };
const A = (id, slot, name, tier, kg, style, price, o) => Object.assign({ id, slot, name, tier, kg, style, price }, o || {});
const ARMOR = {};
[
  A('hood', 'head', 'Cloth hood', 0, 0.3, 'hood', 5), A('pelt', 'head', 'Wolf pelt', 0, 0.8, 'pelt', 20), A('cap', 'head', 'Leather cap', 1, 1.0, 'cap', 30),
  A('jingasa', 'head', 'Iron jingasa', 1, 1.2, 'jingasa', 35, { east: true }), A('kabuto_l', 'head', 'Lacquered kabuto', 1, 1.5, 'kabuto', 40, { east: true }),
  A('kettle', 'head', 'Kettle hat', 2, 2.2, 'kettle', 80), A('nasal', 'head', 'Nasal helm', 2, 2.0, 'nasal', 75), A('horned', 'head', 'Horned spangenhelm', 2, 2.4, 'horned', 90),
  A('kabuto', 'head', 'Iron kabuto', 2, 2.5, 'kabuto', 85, { east: true }), A('greathelm', 'head', 'Great helm', 3, 3.2, 'greathelm', 160), A('bascinet', 'head', 'Visored bascinet', 3, 3.0, 'bascinet', 170),
  A('kabuto_great', 'head', 'Great kabuto', 3, 3.0, 'kabuto', 160, { east: true }),
  A('rags', 'body', 'Rags', 0, 0.5, 'rags', 0), A('tunic', 'body', 'Wool tunic', 0, 0.8, 'tunic', 8), A('robe', 'body', 'Monk\'s robe', 0, 1.0, 'robe', 10, { east: true }),
  A('gambeson', 'body', 'Gambeson', 1, 3.5, 'gambeson', 35), A('leather', 'body', 'Leather jerkin', 1, 4.0, 'leather', 35), A('lamellar_l', 'body', 'Leather lamellar', 1, 4.0, 'lamellar', 40, { east: true }),
  A('mail', 'body', 'Mail hauberk', 2, 9.0, 'mail', 90), A('brigandine', 'body', 'Brigandine', 2, 8.0, 'brigandine', 95), A('scale', 'body', 'Iron scale vest', 2, 8.5, 'scale', 85),
  A('lamellar', 'body', 'Iron lamellar', 2, 8.5, 'lamellar', 90, { east: true }), A('plate', 'body', 'Plate cuirass', 3, 11, 'plate', 170), A('do', 'body', 'Iron dō', 3, 10, 'do', 165, { east: true }),
  A('bracers', 'arms', 'Leather bracers', 1, 1.0, 'bracers', 20), A('sode_l', 'arms', 'Lacquered sode', 1, 1.5, 'sode', 25, { east: true }), A('mail_sleeves', 'arms', 'Mail sleeves', 2, 3.0, 'mailarms', 55),
  A('sode', 'arms', 'Iron sode', 2, 3.0, 'sode', 55, { east: true }), A('plate_arms', 'arms', 'Plate vambraces', 3, 4.5, 'platearms', 110),
  A('wraps', 'legs', 'Leg wraps', 0, 0.3, 'wraps', 3), A('leather_legs', 'legs', 'Leather chausses', 1, 2.0, 'leatherlegs', 25), A('suneate_l', 'legs', 'Lacquered suneate', 1, 1.5, 'suneate', 25, { east: true }),
  A('mail_legs', 'legs', 'Mail chausses', 2, 4.5, 'maillegs', 60), A('plate_legs', 'legs', 'Plate greaves', 3, 6.0, 'platelegs', 120),
  A('leather_gloves', 'gloves', 'Leather gloves', 1, 0.4, 'gloves', 12), A('tekko', 'gloves', 'Tekko', 1, 0.6, 'tekko', 15, { east: true }), A('mail_mitts', 'gloves', 'Mail mittens', 2, 0.9, 'mitts', 30),
  A('gauntlets', 'gloves', 'Plate gauntlets', 3, 1.6, 'gauntlets', 60),
  A('waraji', 'boots', 'Straw sandals', 0, 0.2, 'waraji', 3, { east: true }), A('leather_boots', 'boots', 'Leather boots', 1, 0.8, 'boots', 12), A('riding_boots', 'boots', 'Riding boots', 1, 1.0, 'tallboots', 18),
  A('sabatons', 'boots', 'Sabatons', 3, 1.8, 'sabatons', 55),
  A('tabard', 'tabard', 'Tabard', 0, 0.6, 'tabard', 15), A('surcoat', 'tabard', 'Surcoat', 0, 0.9, 'surcoat', 20), A('kesa', 'tabard', 'Kesa sash', 0, 0.3, 'kesa', 10, { east: true }),
].forEach((a) => (ARMOR[a.id] = a));
const LOC_OF = { head: 'head', body: 'torso', arms: 'arms', legs: 'legs' };
// gear (slot -> item id or null) -> combat armor spec per hit location: tier plus a small bonus from gloves / boots / tabard
function armorSpecFromGear(gear) {
  const out = { head: 0, torso: 0, arms: 0, legs: 0, bonus: { head: 0, torso: 0, arms: 0, legs: 0 } };
  for (const s of ['head', 'body', 'arms', 'legs']) { const it = ARMOR[gear && gear[s]]; if (it && it.slot === s) out[LOC_OF[s]] = it.tier; }
  const g = ARMOR[gear && gear.gloves], b = ARMOR[gear && gear.boots], t = ARMOR[gear && gear.tabard];
  if (g && g.slot === 'gloves') out.bonus.arms = 0.03 * g.tier; if (b && b.slot === 'boots') out.bonus.legs = 0.025 * b.tier; if (t && t.slot === 'tabard') out.bonus.torso = 0.02;
  return out;
}
function armorKg(gear) { let k = 0; for (const s of SLOTS) { const it = ARMOR[gear && gear[s]]; if (it && it.slot === s) k += it.kg; } return k; }
// legacy armor tiers {head,torso,arms,legs} (Gauntlet, tests) -> gear pieces in the fighter's style
const TIER_GEAR = {
  west: { head: [null, 'cap', 'nasal', 'greathelm'], body: ['tunic', 'leather', 'mail', 'plate'], arms: [null, 'bracers', 'mail_sleeves', 'plate_arms'], legs: [null, 'leather_legs', 'mail_legs', 'plate_legs'] },
  east: { head: [null, 'kabuto_l', 'kabuto', 'kabuto_great'], body: ['robe', 'lamellar_l', 'lamellar', 'do'], arms: [null, 'sode_l', 'sode', 'plate_arms'], legs: [null, 'suneate_l', 'mail_legs', 'plate_legs'] },
};
function gearFromTiers(t, faction, peasant) {
  t = t || {}; const G = TIER_GEAR[faction === 'east' ? 'east' : 'west'], k = (x) => Math.max(0, Math.min(3, x | 0));
  const g = { head: G.head[k(t.head)], body: G.body[k(t.torso)], arms: G.arms[k(t.arms)], legs: G.legs[k(t.legs)], gloves: null, boots: null, tabard: null };
  if (peasant && !k(t.torso)) g.body = 'rags';
  const a = k(t.arms); g.gloves = a >= 3 ? 'gauntlets' : a >= 2 ? 'mail_mitts' : a >= 1 ? (faction === 'east' ? 'tekko' : 'leather_gloves') : null;
  const l = k(t.legs); g.boots = l >= 3 ? 'sabatons' : peasant ? (faction === 'east' ? 'waraji' : null) : faction === 'east' ? 'waraji' : 'leather_boots';
  if (peasant && !l) g.legs = 'wraps';
  return g;
}
// ---------------------------------------------------------------- cosmetics (unlock with renown: wins + story missions + career promotions; never real money)
const PALETTE = [
  { id: 'crimson', name: 'Crimson', c: 0x8e1a1e, need: 0 }, { id: 'indigo', name: 'Indigo', c: 0x23305e, need: 0 }, { id: 'ash', name: 'Ash', c: 0x55524c, need: 0 }, { id: 'pine', name: 'Pine', c: 0x2c4a2e, need: 0 },
  { id: 'russet', name: 'Russet', c: 0x7a4a26, need: 0 }, { id: 'ivory', name: 'Ivory', c: 0xd8cfb8, need: 1 }, { id: 'ochre', name: 'Ochre', c: 0xa8752a, need: 2 }, { id: 'plum', name: 'Plum', c: 0x5a2448, need: 3 },
  { id: 'azure', name: 'Azure', c: 0x2a5aa8, need: 4 }, { id: 'teal', name: 'Teal', c: 0x1f5c60, need: 5 }, { id: 'gold', name: 'Or (gold)', c: 0xc89a30, need: 6 }, { id: 'black', name: 'Sable black', c: 0x17161a, need: 7 },
  { id: 'vert', name: 'Vert green', c: 0x2e7a34, need: 9 }, { id: 'lily', name: 'Spider-lily red', c: 0xd01e2a, need: 10 },
];
const PATTERNS = [
  { id: 'plain', name: 'Plain', need: 0 }, { id: 'pale', name: 'Per pale', need: 0 }, { id: 'fess', name: 'Per fess', need: 0 }, { id: 'quarterly', name: 'Quarterly', need: 1 },
  { id: 'bend', name: 'Bend', need: 2 }, { id: 'chevron', name: 'Chevron', need: 3 }, { id: 'saltire', name: 'Saltire', need: 4 }, { id: 'cross', name: 'Cross', need: 5 },
  { id: 'chequy', name: 'Chequy', need: 7 }, { id: 'paly', name: 'Paly', need: 8 }, { id: 'bordure', name: 'Bordure', need: 6 },
];
const EMBLEMS = [
  { id: 'none', name: 'None', need: 0 }, { id: 'lily', name: 'Spider lily', need: 0 }, { id: 'star', name: 'Star', need: 0 }, { id: 'cross', name: 'Cross pattée', need: 1 },
  { id: 'tower', name: 'Tower', need: 2 }, { id: 'boar', name: 'Boar\'s head', need: 3 }, { id: 'sword', name: 'Sword', need: 4 }, { id: 'moon', name: 'Crescent', need: 5 },
  { id: 'axe', name: 'Axes crossed', need: 6 }, { id: 'crown', name: 'Crown', need: 8 }, { id: 'wolf', name: 'Wolf', need: 9 }, { id: 'thorn', name: 'Thorn ring', need: 12 },
];
const EXTRAS = [
  { id: 'crest', name: 'Helmet crest / plume', need: 2 }, { id: 'cape', name: 'Cape', need: 4 }, { id: 'gold', name: 'Gold trim', need: 8 }, { id: 'ornate', name: 'Ornate weapon fittings', need: 12 },
];
const METALS = [{ id: 'steel', name: 'Bright steel', c: 0xc4c9d0, need: 0 }, { id: 'dark', name: 'Blackened', c: 0x3a3a40, need: 3 }, { id: 'rust', name: 'Rusty', c: 0x8a6048, need: 0 }, { id: 'gilt', name: 'Gilded', c: 0xd0a850, need: 11 }];
const SKINS = [0xe8c4a0, 0xd8a880, 0xc99a76, 0xb07850, 0x8a5a3a, 0x6a4028, 0xe0b090, 0xa87048];
const HAIRC = [0x1a120c, 0x3a2414, 0x6a4020, 0xa87838, 0xd8c080, 0x8a2a14, 0x888888, 0xdddddd];
const HAIRS = ['bald', 'short', 'long', 'topknot', 'tonsure', 'mohawk', 'braids', 'wild', 'shaved'];
const BEARDS = ['none', 'stubble', 'short', 'full', 'long', 'moustache', 'forked'];
const SCARS = ['none', 'cheek', 'eye', 'lip', 'brow', 'cross'];
const FACES = ['Plain', 'Hard', 'Young', 'Gaunt', 'Broad', 'Old'];
const BODY_TYPES = { lean: { w: 68, m: 0.45 }, average: { w: 80, m: 0.5 }, athletic: { w: 84, m: 0.75 }, stocky: { w: 95, m: 0.65 }, heavy: { w: 112, m: 0.6 }, giant: { w: 125, m: 0.85 } };
const BODY_LIM = { h: [155, 205], w: [50, 140], m: [0, 1] };
// ---------------------------------------------------------------- classes. Moves: the weapon family gives light, light2, heavy, finisher and dodge light; the class gives its special.
const CLASSES = {
  ronin: { name: 'Ronin', faction: 'east', role: 'Fast cuts, light armor, a dash-draw that can\'t be blocked.', hp: 110, speed: 1.06, voice: 1.12, icon: '刀',
    weapon: 'katana', off: null, body: { h: 176, w: 72, m: 0.5 }, gear: { head: 'kabuto_l', body: 'lamellar_l', arms: 'sode_l', legs: null, gloves: 'tekko', boots: 'waraji', tabard: null },
    look: { skin: 2, face: 1, hair: 'topknot', hairC: 0, beard: 'stubble', scar: 'cheek', p: 'crimson', s: 'black', metal: 'dark', pattern: 'plain', emblem: 'lily' }, exec: 'iai',
    special: { name: 'Flash draw', kind: 'heavy', windup: 0.60, recover: 0.62, dmg: 24, stam: 20, reach: 2.3, arc: 45, unblockable: true, lunge: 1.9, feintBy: 0, note: 'Heavy during a dodge. Unblockable dash cut (parry or dodge it)' } },
  knight: { name: 'Knight-Errant', faction: 'west', role: 'Balanced, heavy plate, a pommel strike that dents armor and a shoulder bash. Half-sword grip (R).', hp: 115, speed: 0.98, voice: 0.92, icon: '✠',
    weapon: 'longsword', off: null, body: { h: 180, w: 84, m: 0.55 }, gear: { head: 'greathelm', body: 'plate', arms: 'mail_sleeves', legs: 'mail_legs', gloves: 'gauntlets', boots: 'sabatons', tabard: 'tabard' },
    look: { skin: 0, face: 0, hair: 'short', hairC: 3, beard: 'short', scar: 'none', p: 'indigo', s: 'ivory', metal: 'steel', pattern: 'quarterly', emblem: 'star' }, exec: 'thrust',
    special: { name: 'Shoulder bash', kind: 'shove', windup: 0.30, recover: 0.50, dmg: 4, stam: 18, reach: 1.5, arc: 50, push: 3.2, unblockable: true, lunge: 1.4, note: 'Heavy during a dodge. Shove: drains stamina, throws them back' } },
  sohei: { name: 'Sōhei', faction: 'east', role: 'Warrior monk. Longest reach, low sweeps that trip, a spinning wheel strike.', hp: 105, speed: 1.0, voice: 1.0, icon: '薙',
    weapon: 'naginata', off: null, body: { h: 180, w: 78, m: 0.5 }, gear: { head: 'hood', body: 'lamellar_l', arms: null, legs: 'suneate_l', gloves: null, boots: 'waraji', tabard: 'kesa' },
    look: { skin: 3, face: 3, hair: 'bald', hairC: 0, beard: 'none', scar: 'brow', p: 'ivory', s: 'ochre', metal: 'dark', pattern: 'plain', emblem: 'lily' }, exec: 'overhead',
    special: { name: 'Temple kick', kind: 'shove', windup: 0.32, recover: 0.45, dmg: 3, stam: 15, reach: 1.55, arc: 45, push: 2.7, unblockable: true, lunge: 0.6, note: 'Heavy during a dodge. Front kick that pushes them away' } },
  reaver: { name: 'Reaver', faction: 'west', role: 'Slow brute. Huge blunt hits, heavies can\'t be interrupted, a bull rush.', hp: 130, speed: 0.9, voice: 0.78, icon: '⚒',
    weapon: 'great_maul', off: null, body: { h: 194, w: 112, m: 0.8 }, gear: { head: 'horned', body: 'scale', arms: 'bracers', legs: 'leather_legs', gloves: 'leather_gloves', boots: 'leather_boots', tabard: null },
    look: { skin: 1, face: 4, hair: 'braids', hairC: 5, beard: 'forked', scar: 'eye', p: 'ash', s: 'crimson', metal: 'dark', pattern: 'plain', emblem: 'axe' }, exec: 'crush',
    special: { name: 'Bull rush', kind: 'shove', windup: 0.42, recover: 0.6, dmg: 6, stam: 22, reach: 1.6, arc: 50, push: 3.6, unblockable: true, lunge: 2.8, hyper: 0.05, note: 'Heavy during a dodge. Charging shove' } },
  warden: { name: 'Warden', faction: 'west', role: 'Sword and heater shield. The shield soaks hits for little stamina and covers more than your guard. Shield bash.', hp: 115, speed: 1.0, voice: 0.95, icon: '⛨',
    weapon: 'arming_sword', off: 'heater', body: { h: 178, w: 82, m: 0.6 }, gear: { head: 'nasal', body: 'mail', arms: 'bracers', legs: 'mail_legs', gloves: 'leather_gloves', boots: 'leather_boots', tabard: 'surcoat' },
    look: { skin: 1, face: 0, hair: 'short', hairC: 2, beard: 'full', scar: 'none', p: 'azure', s: 'gold', metal: 'steel', pattern: 'bend', emblem: 'tower' }, exec: 'thrust',
    special: { name: 'Shield bash', kind: 'shove', windup: 0.28, recover: 0.46, dmg: 5, stam: 16, reach: 1.45, arc: 50, push: 2.6, unblockable: true, lunge: 1.1, note: 'Heavy during a dodge. Shield to the face: drains stamina, shoves them back' } },
  wolfcoat: { name: 'Wolfcoat', faction: 'west', role: 'Berserker with two bearded axes. Chops dent armor and hook guards, a leaping chop that can\'t be interrupted.', hp: 125, speed: 1.04, voice: 0.82, icon: '⚔',
    weapon: 'bearded_axe', off: 'dual', body: { h: 186, w: 96, m: 0.85 }, gear: { head: 'pelt', body: 'leather', arms: 'bracers', legs: 'wraps', gloves: null, boots: 'leather_boots', tabard: null },
    look: { skin: 0, face: 4, hair: 'wild', hairC: 4, beard: 'long', scar: 'cross', p: 'russet', s: 'black', metal: 'dark', pattern: 'plain', emblem: 'wolf' }, exec: 'axe',
    special: { name: 'Leaping chop', kind: 'heavy', windup: 0.64, recover: 0.6, dmg: 27, stam: 20, reach: 2.0, arc: 50, lunge: 2.3, hyper: 0.1, dirs: [1], feintBy: 0, anim: 'chop', note: 'Heavy during a dodge. Jumping overhead chop, uninterruptible' } },
  halberdier: { name: 'Halberdier', faction: 'west', role: 'Gate guard with a halberd. Reach, cleaving chops and a hook that trips anyone lighter than you.', hp: 112, speed: 0.97, voice: 0.9, icon: '⚚',
    weapon: 'halberd', off: null, body: { h: 184, w: 88, m: 0.6 }, gear: { head: 'kettle', body: 'brigandine', arms: 'mail_sleeves', legs: 'leather_legs', gloves: 'leather_gloves', boots: 'leather_boots', tabard: 'tabard' },
    look: { skin: 2, face: 5, hair: 'short', hairC: 6, beard: 'moustache', scar: 'lip', p: 'ochre', s: 'black', metal: 'steel', pattern: 'paly', emblem: 'none' }, exec: 'overhead',
    special: { name: 'Hook trip', kind: 'shove', windup: 0.36, recover: 0.5, dmg: 4, stam: 16, reach: 2.3, arc: 45, push: -0.8, unblockable: true, hookTrip: true, note: 'Heavy during a dodge. Hooks the legs and pulls: trips anyone lighter than you, staggers the rest' } },
  thornbrother: { name: 'Thornbrother', faction: 'west', role: 'Armored zealot with a flail and kite shield. The chain wraps around blocks; a shield charge bowls people over.', hp: 120, speed: 0.95, voice: 0.88, icon: '✙',
    weapon: 'flail', off: 'kite', body: { h: 182, w: 90, m: 0.65 }, gear: { head: 'bascinet', body: 'brigandine', arms: 'mail_sleeves', legs: 'mail_legs', gloves: 'gauntlets', boots: 'sabatons', tabard: 'surcoat' },
    look: { skin: 0, face: 3, hair: 'tonsure', hairC: 1, beard: 'short', scar: 'none', p: 'ivory', s: 'black', metal: 'steel', pattern: 'cross', emblem: 'thorn' }, exec: 'crush',
    special: { name: 'Shield charge', kind: 'shove', windup: 0.38, recover: 0.55, dmg: 6, stam: 20, reach: 1.55, arc: 55, push: 3.2, unblockable: true, lunge: 2.2, hyper: 0.05, note: 'Heavy during a dodge. Running shield charge' } },
};
const CLASS_IDS = Object.keys(CLASSES);
// ---------------------------------------------------------------- movesets
const MOVE_KEYS = ['light', 'light2', 'heavy', 'finisher', 'dodgeLight', 'special'];
const _mc = {};
function weaponOf(id) { return WEAPONS[id] || WEAPONS.longsword; }
function famOf(w, alt) { return alt && w.alt ? FAM.half : FAM[w.fam]; }
function poseKind(w, alt) { if (alt && w.alt) return 'half'; if (w.pose) return w.pose; const f = FAM[w.fam]; if (f.pose === 'one' && w.hands === 2) return 'sword'; return f.pose; }
// family moves scaled to this weapon (length, weight, balance) plus the class special
function buildMoves(cls, wid, alt) {
  const key = cls + '|' + wid + '|' + (alt ? 1 : 0); if (_mc[key]) return _mc[key];
  const C = CLASSES[cls] || CLASSES.ronin, w = weaponOf(wid), F = famOf(w, alt), ref = WEAPONS[F.ref];
  const kr = w.kg / ref.kg, k = clamp(Math.pow(kr, 0.28) * (1 + (w.bal - ref.bal) * 0.5), 0.75, 1.5);
  const out = {};
  for (const mk of MOVE_KEYS.slice(0, 5)) {
    const b = F.moves[mk], m = Object.assign({}, b);
    if (w !== ref) {
      m.windup = +(b.windup * k).toFixed(3); m.recover = +(b.recover * Math.pow(k, 0.8)).toFixed(3);
      m.dmg = +(b.dmg * Math.pow(kr, 0.35) * w.dmg).toFixed(2); m.stam = +(b.stam * Math.pow(kr, 0.4)).toFixed(2);
      if (mk !== 'dodgeLight' || !b.blunt) m.reach = +Math.max(1.2, b.reach + (w.len - ref.len) * (alt ? 0.4 : 0.85)).toFixed(2);
      if (b.feintBy) m.feintBy = +(b.feintBy * k).toFixed(3);
    } else if (w.dmg !== 1) m.dmg = +(b.dmg * w.dmg).toFixed(2);
    if (w.look === 'star') m.spiked = true;
    out[mk] = m;
  }
  out.special = Object.assign({}, C.special);
  return (_mc[key] = out);
}
for (const c of CLASS_IDS) { const C = CLASSES[c]; C.moves = buildMoves(c, C.weapon, false); C.weaponName = WEAPONS[C.weapon].name; }
// ---------------------------------------------------------------- body stats (Half Sword style). Reference body: 180 cm, 80 kg, muscle 0.5 -> every multiplier is 1.
function bodyStats(body, gear, wid, off, extra) {
  body = body || {}; extra = extra || {};
  const h = clamp(body.h || 180, BODY_LIM.h[0], BODY_LIM.h[1]), wt = clamp(body.w || 80, BODY_LIM.w[0], BODY_LIM.w[1]);
  const mu = clamp((body.m == null ? 0.5 : body.m) + (extra.strBonus || 0), 0, 1.4);
  const w = weaponOf(wid), sh = SHIELDS[off], dual = off === 'dual';
  const aKg = armorKg(gear), carry = w.kg + (sh ? sh.kg : 0) + (dual ? w.kg : 0);
  const mass = wt + aKg + carry;
  const str = clamp(0.35 + 0.9 * mu + (wt - 80) * 0.004 + (h - 180) * 0.002, 0.2, 1.8), strRel = str / 0.8;
  const load = aKg + carry * 0.5;
  const speedMul = clamp((1 - (wt - 80) * 0.0032) * (1 - (load - 1.5) * 0.004) * Math.pow(h / 180, 0.25) * (1 + (mu - 0.5) * 0.06), 0.62, 1.2);
  const stamRegenMul = clamp((0.85 + 0.3 * mu) * (1 - (aKg - 6) * 0.006) * (1 - Math.max(0, wt - 80) * 0.0025) * (1 + (extra.end || 0) * 0.04), 0.5, 1.5);
  const stamCostMul = clamp(1 + (aKg - 6) * 0.005 + Math.max(0, wt - 85) * 0.002 - (mu - 0.5) * 0.15, 0.75, 1.5);
  const hpMul = clamp(1 + (wt - 80) * 0.003 + (mu - 0.5) * 0.08 + (extra.vit || 0) * 0.04, 0.8, 1.5);
  const dmgMul = clamp(Math.pow(strRel, 0.45), 0.75, 1.3);
  const swingMul = clamp(1 + (0.8 / str - 1) * (0.25 + 0.1 * w.kg) - (extra.skill || 0) * 0.02, 0.8, 1.45);
  const poise = mass / 95;
  return { h, w: wt, m: mu, scale: h / 180, mass, armorKg: aKg, carryKg: carry, str, strRel, speedMul, stamRegenMul, stamCostMul, hpMul, dmgMul, swingMul, poise,
    stamMax: 100 + (extra.end || 0) * 6, perfectWin: 0.14 + (extra.skill || 0) * 0.008 };
}
// ---------------------------------------------------------------- characters: a class (moves), a weapon and off hand, gear, a body and a look
const pickId = (list, id, def) => (list.some((x) => (x.id || x) === id) ? id : def);
function defaultChar(cls) {
  const C = CLASSES[cls] || CLASSES.ronin; cls = CLASSES[cls] ? cls : 'ronin';
  return { cls, name: C.name, weapon: C.weapon, off: C.off, gear: Object.assign({}, C.gear), body: Object.assign({}, C.body), look: Object.assign({ voice: 1, extras: {} }, C.look) };
}
// clean a character from storage or the network: unknown ids fall back to the class default, numbers are clamped
function sanitizeChar(c) {
  c = c && typeof c === 'object' ? c : {}; const d = defaultChar(c.cls); const o = defaultChar(d.cls);
  o.name = String(c.name || d.name).replace(/[^\w .'\-]/g, '').slice(0, 18) || d.name;
  o.weapon = WEAPONS[c.weapon] ? c.weapon : d.weapon;
  o.off = c.off === null || c.off === 'none' ? null : c.off === 'dual' || SHIELDS[c.off] ? c.off : (c.off === undefined ? d.off : null);
  if (WEAPONS[o.weapon].hands === 2) o.off = null;
  if (o.off === 'dual' && WEAPONS[o.weapon].kg > 1.8) o.off = null;
  const g = c.gear && typeof c.gear === 'object' ? c.gear : d.gear;
  for (const s of SLOTS) { const id = g[s]; o.gear[s] = id && ARMOR[id] && ARMOR[id].slot === s ? id : (id === null || id === '' ? null : d.gear[s]); }
  const b = c.body || {}; o.body = { h: clamp(+b.h || d.body.h, BODY_LIM.h[0], BODY_LIM.h[1]), w: clamp(+b.w || d.body.w, BODY_LIM.w[0], BODY_LIM.w[1]), m: clamp(b.m == null ? d.body.m : +b.m || 0, 0, 1) };
  const l = c.look || {}, L = d.look;
  o.look = {
    skin: clamp(l.skin == null ? L.skin : l.skin | 0, 0, SKINS.length - 1), face: clamp(l.face == null ? L.face : l.face | 0, 0, FACES.length - 1),
    hair: HAIRS.includes(l.hair) ? l.hair : L.hair, hairC: clamp(l.hairC == null ? L.hairC : l.hairC | 0, 0, HAIRC.length - 1), beard: BEARDS.includes(l.beard) ? l.beard : L.beard,
    scar: SCARS.includes(l.scar) ? l.scar : L.scar, voice: clamp(+l.voice || 1, 0.75, 1.3),
    p: pickId(PALETTE, l.p, L.p), s: pickId(PALETTE, l.s, L.s), metal: pickId(METALS, l.metal, L.metal), pattern: pickId(PATTERNS, l.pattern, L.pattern), emblem: pickId(EMBLEMS, l.emblem, L.emblem), extras: {},
  };
  for (const x of EXTRAS) if (l.extras && l.extras[x.id]) o.look.extras[x.id] = true;
  return o;
}
const API = { FAM, WEAPONS, WEAPON_IDS, SHIELDS, SHIELD_IDS, isShield, ARMOR, SLOTS, SLOT_NAME, LOC_OF, armorSpecFromGear, armorKg, gearFromTiers, PALETTE, PATTERNS, EMBLEMS, EXTRAS, METALS, SKINS, HAIRC, HAIRS, BEARDS, SCARS, FACES, BODY_TYPES, BODY_LIM,
  CLASSES, CLASS_IDS, MOVE_KEYS, weaponOf, famOf, poseKind, buildMoves, bodyStats, defaultChar, sanitizeChar };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HGSGear = API;
})(typeof window !== 'undefined' ? window : globalThis);
