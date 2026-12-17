// Higanbana Steel v1.0: combat rules. Pure data and functions, no rendering, so the same file runs in the browser and in Node tests.
// Fighter classes and their moves, armor and weapon tiers, how an attack resolves against a defender (block, parry, dodge, hit),
// damage by hit location and swing power, armor dents, bleeding, limb injuries, stamina, guard breaks, and the Gauntlet shop.
(function (root) {
'use strict';
// Stances are from the fighter's own point of view: 0 = left, 1 = top, 2 = right.
// An attack from my right side arrives on the defender's left, so to block it they guard the mirrored side.
const DIRS = ['left', 'top', 'right'];
const mirror = (d) => (d === 1 ? 1 : 2 - d);
const LOCS = ['head', 'torso', 'arms', 'legs'];
const C = {
  DT: 1 / 60,
  STAM_MAX: 100, STAM_REGEN: 26, STAM_DELAY: 0.75, EXHAUST_RECOVER: 45, // exhausted until stamina is back to 45
  PARRY_WIN: 0.22,       // a heavy started this long (or less) before an incoming hit, in the right direction, parries it
  GB_RANGE: 1.75, GB_STARTUP: 0.14, GB_COUNTER_WIN: 0.34, GB_HOLD: 0.95, GB_STAM: 12,
  DODGE_T: 0.38, DODGE_IFR0: 0.03, DODGE_IFR1: 0.30, DODGE_STAM: 12, DODGE_DIST: 2.4,
  FEINT_STAM: 8, BLOCK_STAM_L: 5, BLOCK_STAM_H: 9, PARRIED_STAM: 22, PARRY_GAIN: 8,
  HEAVY_CHIP: 0.12,      // blocked heavies still take this share of their damage
  LIMP_AT: 28, WEAK_AT: 28,
  DOWN_T: 1.7, GETUP_T: 0.95, EXEC_RANGE: 2.3, EXEC_T: 1.35, EXEC_HP: 45,
  THROW_SPEED: 7.5, THROW_T: 0.45, SHOVE_STAM: 20,
  SPIKE_DMG: 45, WALL_SPLAT_T: 1.0,
  POWER_MIN: 0.75, POWER_MAX: 1.35,
};
const LOC_MULT = { head: 1.45, torso: 1, arms: 0.7, legs: 0.8 };
const ARMOR_TIERS = [
  { name: 'None', red: 0, hp: 0, cost: 0 },
  { name: 'Leather', red: 0.15, hp: 35, cost: 30 },
  { name: 'Mail', red: 0.28, hp: 60, cost: 80 },
  { name: 'Plate', red: 0.42, hp: 95, cost: 160 },
];
const WEAPON_TIERS = [
  { name: 'Rusty', mult: 0.85, cost: 0 },
  { name: 'Iron', mult: 1, cost: 40 },
  { name: 'Steel', mult: 1.15, cost: 100 },
  { name: 'Masterwork', mult: 1.3, cost: 200 },
];
// Move fields: kind light|heavy|shove, windup (s to impact), recover (s after), dmg, stam, reach (m), arc (deg half-angle),
// feintBy (heavies: can feint until this many s into the windup), flags: unblockable, blunt, thrust, cleave, trip, hyper (s into windup
// from which hits don't interrupt), lunge (m forward during windup), dirs (allowed stances; forced to top if [1]), lowSides (side
// versions aim at the legs), push (shove distance).
const CLASSES = {
  ronin: {
    name: 'Ronin', weapon: 'Katana', role: 'Fast cuts, light armor, a dash-draw that can\'t be blocked.',
    hp: 110, speed: 1.06, scale: 0.98, voice: 1.12, cut: true,
    wLen: 0.98, butt: 0.28, grip: 0.17, twoHand: true,
    armor: { head: 1, torso: 1, arms: 1, legs: 0 },
    moves: {
      light: { name: 'Light cut', kind: 'light', windup: 0.44, recover: 0.32, dmg: 12, stam: 9, reach: 2.0, arc: 55 },
      light2: { name: 'Follow cut', kind: 'light', windup: 0.38, recover: 0.30, dmg: 11, stam: 8, reach: 2.0, arc: 55 },
      heavy: { name: 'Heavy cut', kind: 'heavy', windup: 0.72, recover: 0.50, dmg: 27, stam: 16, reach: 2.1, arc: 55, feintBy: 0.52 },
      finisher: { name: 'Kesa-giri', kind: 'heavy', windup: 0.62, recover: 0.50, dmg: 31, stam: 16, reach: 2.1, arc: 55, feintBy: 0.44, note: 'Heavy right after a light' },
      dodgeLight: { name: 'Wind-step cut', kind: 'light', windup: 0.30, recover: 0.36, dmg: 10, stam: 9, reach: 2.0, arc: 60, lunge: 1.0, note: 'Light during a dodge' },
      special: { name: 'Flash draw', kind: 'heavy', windup: 0.60, recover: 0.62, dmg: 24, stam: 20, reach: 2.3, arc: 45, unblockable: true, lunge: 1.9, feintBy: 0, note: 'Heavy during a dodge. Unblockable dash cut (parry or dodge it)' },
    },
  },
  knight: {
    name: 'Knight-Errant', weapon: 'Longsword', role: 'Balanced, heavy plate, a pommel strike that dents armor and a shoulder bash.',
    hp: 115, speed: 0.98, scale: 1.0, voice: 0.92, cut: true,
    wLen: 1.08, butt: 0.26, grip: 0.2, twoHand: true,
    armor: { head: 3, torso: 3, arms: 2, legs: 2 },
    moves: {
      light: { name: 'Light cut', kind: 'light', windup: 0.48, recover: 0.34, dmg: 12, stam: 9, reach: 2.15, arc: 52 },
      light2: { name: 'Second cut', kind: 'light', windup: 0.42, recover: 0.32, dmg: 11, stam: 8, reach: 2.15, arc: 52 },
      heavy: { name: 'Heavy cut', kind: 'heavy', windup: 0.82, recover: 0.52, dmg: 28, stam: 16, reach: 2.2, arc: 52, feintBy: 0.6 },
      finisher: { name: 'Murder stroke', kind: 'heavy', windup: 0.70, recover: 0.55, dmg: 30, stam: 17, reach: 1.9, arc: 50, blunt: true, dirs: [1], feintBy: 0.48, note: 'Heavy after a light. Pommel-first overhead, dents armor, can knock down' },
      dodgeLight: { name: 'Rising thrust', kind: 'light', windup: 0.34, recover: 0.38, dmg: 11, stam: 9, reach: 2.3, arc: 40, thrust: true, lunge: 0.8, note: 'Light during a dodge. Thrust that finds armor gaps' },
      special: { name: 'Shoulder bash', kind: 'shove', windup: 0.30, recover: 0.50, dmg: 4, stam: 18, reach: 1.5, arc: 50, push: 3.2, unblockable: true, lunge: 1.4, note: 'Heavy during a dodge. Shove: drains stamina, throws them back' },
    },
  },
  sohei: {
    name: 'Sōhei', weapon: 'Naginata', role: 'Warrior monk. Longest reach, low sweeps that trip, a spinning wheel strike.',
    hp: 105, speed: 1.0, scale: 1.0, voice: 1.0, cut: true,
    wLen: 1.55, butt: 0.55, grip: 0.55, twoHand: true, pole: true,
    armor: { head: 0, torso: 1, arms: 0, legs: 1 },
    moves: {
      light: { name: 'Thrust / slash', kind: 'light', windup: 0.5, recover: 0.36, dmg: 11, stam: 9, reach: 2.75, arc: 45, thrustTop: true },
      light2: { name: 'Second thrust', kind: 'light', windup: 0.45, recover: 0.34, dmg: 10, stam: 8, reach: 2.75, arc: 45, thrustTop: true },
      heavy: { name: 'Heavy sweep', kind: 'heavy', windup: 0.88, recover: 0.55, dmg: 26, stam: 16, reach: 2.9, arc: 60, lowSides: true, trip: true, feintBy: 0.62, note: 'Side heavies sweep the legs and trip' },
      finisher: { name: 'Wheel strike', kind: 'heavy', windup: 0.72, recover: 0.60, dmg: 27, stam: 18, reach: 2.7, arc: 85, cleave: true, feintBy: 0.5, note: 'Heavy after a light. Wide spinning cut, hits everyone in front' },
      dodgeLight: { name: 'Butt strike', kind: 'light', windup: 0.30, recover: 0.32, dmg: 8, stam: 8, reach: 1.7, arc: 55, blunt: true, note: 'Light during a dodge' },
      special: { name: 'Temple kick', kind: 'shove', windup: 0.32, recover: 0.45, dmg: 3, stam: 15, reach: 1.55, arc: 45, push: 2.7, unblockable: true, lunge: 0.6, note: 'Heavy during a dodge. Front kick that pushes them away' },
    },
  },
  reaver: {
    name: 'Reaver', weapon: 'Great maul', role: 'Slow brute. Huge blunt hits, heavies can\'t be interrupted, a bull rush.',
    hp: 130, speed: 0.9, scale: 1.08, voice: 0.78, cut: false,
    wLen: 1.12, butt: 0.22, grip: 0.3, twoHand: true,
    armor: { head: 2, torso: 2, arms: 1, legs: 1 },
    moves: {
      light: { name: 'Haft swing', kind: 'light', windup: 0.56, recover: 0.40, dmg: 15, stam: 11, reach: 2.05, arc: 55, blunt: true },
      light2: { name: 'Back swing', kind: 'light', windup: 0.5, recover: 0.38, dmg: 14, stam: 10, reach: 2.05, arc: 55, blunt: true },
      heavy: { name: 'Crushing blow', kind: 'heavy', windup: 1.0, recover: 0.62, dmg: 36, stam: 19, reach: 2.15, arc: 60, blunt: true, hyper: 0.22, cleave: true, feintBy: 0.7, note: 'Uninterruptible after the start' },
      finisher: { name: 'Skull splitter', kind: 'heavy', windup: 0.9, recover: 0.66, dmg: 40, stam: 20, reach: 2.1, arc: 50, blunt: true, hyper: 0.2, dirs: [1], feintBy: 0.6, note: 'Heavy after a light. Overhead, uninterruptible' },
      dodgeLight: { name: 'Haft jab', kind: 'light', windup: 0.32, recover: 0.36, dmg: 10, stam: 9, reach: 1.8, arc: 45, blunt: true, thrust: true, note: 'Light during a dodge' },
      special: { name: 'Bull rush', kind: 'shove', windup: 0.42, recover: 0.6, dmg: 6, stam: 22, reach: 1.6, arc: 50, push: 3.6, unblockable: true, lunge: 2.8, hyper: 0.05, note: 'Heavy during a dodge. Charging shove' },
    },
  },
};
const CLASS_IDS = Object.keys(CLASSES);

// ---------------------------------------------------------------- stamina
function spendStam(f, amt) {
  f.stam -= amt; f.stamCd = C.STAM_DELAY;
  if (f.stam <= 0) { f.stam = 0; f.exhausted = true; }
}
function regenStam(f, dt) {
  if (f.stamCd > 0) { f.stamCd -= dt; return; }
  const rate = C.STAM_REGEN * (f.exhausted ? 0.8 : 1) * (f.state === 'idle' ? 1 : f.state === 'attack' ? 0 : 0.5);
  f.stam = Math.min(C.STAM_MAX, f.stam + rate * dt);
  if (f.exhausted && f.stam >= C.EXHAUST_RECOVER) f.exhausted = false;
}

// ---------------------------------------------------------------- swing power
// Mouse travel (px) during the windup in a direction that fits the swing raises power; bots get a value from their difficulty.
function powerFromMouse(travel, sprinting) {
  const p = 0.85 + Math.min(0.5, Math.max(0, travel) / 600) + (sprinting ? 0.06 : 0);
  return clampPower(p);
}
const clampPower = (p) => Math.max(C.POWER_MIN, Math.min(C.POWER_MAX, p));

// ---------------------------------------------------------------- attack resolution
// def snapshot fields used: state, st (time in state), guard (stance, -1 when guard is down), move (current move or null), moveDir,
// stam, iframe (bool), facingOk (attacker is in front of the defender), hyperOn.
function canBlock(def) {
  if (def.guard < 0 || !def.facingOk) return false;
  return def.state === 'idle' || def.state === 'blockstun' || def.state === 'gbHold';
}
function resolveAttack(def, move, dir) {
  if (def.state === 'dead' || def.state === 'fall' || def.state === 'exec' || def.state === 'execVictim') return 'none';
  if (def.iframe || def.state === 'getup') return 'dodge';
  const side = mirror(dir);
  if (move.kind !== 'shove' && def.state === 'attack' && def.move && def.move.kind === 'heavy' && !def.feinted && def.moveDir === side && def.st <= C.PARRY_WIN && def.facingOk) return 'parry';
  if (move.unblockable) return 'hit';
  if (canBlock(def) && def.guard === side) return def.stam <= 0 ? 'crush' : 'block';
  return 'hit';
}
// guard break: att grabs def
function resolveGB(def) {
  if (def.iframe) return 'whiff';
  if (['dead', 'fall', 'down', 'getup', 'gbHeld', 'gbHold', 'exec', 'execVictim', 'thrown'].includes(def.state)) return 'whiff';
  if (def.state === 'attack' && def.move && def.st < def.move.windupEff) return 'bounce';
  return 'grab';
}
const gbCountered = (heldFor, pressed) => pressed && heldFor <= C.GB_COUNTER_WIN;

// ---------------------------------------------------------------- damage
// att: {cls, wTier, weakArm, exhausted}; def: {armor:{loc:{tier,int}}}. Returns the numbers, and mutates nothing.
function computeDamage(att, def, move, loc, power) {
  const cls = CLASSES[att.cls];
  let raw = move.dmg * clampPower(power || 1) * WEAPON_TIERS[att.wTier | 0].mult * LOC_MULT[loc];
  if (att.weakArm) raw *= 0.78;
  if (att.exhausted) raw *= 0.8;
  const piece = def.armor && def.armor[loc];
  let red = 0, armorDmg = 0, pieceOff = false;
  if (piece && piece.tier > 0 && piece.int > 0) {
    const T = ARMOR_TIERS[piece.tier];
    red = T.red * (0.35 + 0.65 * piece.int);
    if (move.blunt) red *= 0.5; else if (move.thrust) red *= 0.65;
    armorDmg = (raw * (move.blunt ? 1.9 : move.thrust ? 1.25 : 1)) / T.hp;
    pieceOff = piece.int - armorDmg <= 0;
  }
  const dmg = raw * (1 - red);
  const cutting = !move.blunt && cls.cut !== false;
  const bleed = cutting && red < 0.2 && dmg >= 6 ? Math.min(3, dmg * 0.03) : 0;
  return { dmg, raw, red, armorDmg, pieceOff, bleed, loc };
}
// apply a damage result to the defender's mutable fields
function applyDamage(def, res) {
  def.hp -= res.dmg;
  const piece = def.armor && def.armor[res.loc];
  if (piece && piece.tier > 0 && piece.int > 0) { piece.int = Math.max(0, piece.int - res.armorDmg); if (piece.int <= 0) piece.tier = 0; }
  if (res.bleed) def.bleed = Math.min(4, (def.bleed || 0) + res.bleed);
  if (res.loc === 'legs') { def.legDmg = (def.legDmg || 0) + res.raw; if (def.legDmg >= C.LIMP_AT) def.limp = true; }
  if (res.loc === 'arms') { def.armDmg = (def.armDmg || 0) + res.raw; if (def.armDmg >= C.WEAK_AT) def.weakArm = true; }
  return def.hp <= 0;
}
// does this hit knock the defender down?
function knocksDown(def, move, loc, power, blocked) {
  if (blocked || move.kind === 'light') return false;
  if (def.exhausted) return true;
  if (move.trip && loc === 'legs') return true;
  if (loc === 'head' && power >= 1.12 && (move.blunt || !(def.armor && def.armor.head && def.armor.head.tier >= 2))) return true;
  return false;
}
// default hit location when geometry gives none (also used by tests)
function locWeights(move, dir) {
  if (move.lowSides && dir !== 1) return { legs: 0.75, torso: 0.2, arms: 0.05, head: 0 };
  if (move.kind === 'shove') return { torso: 1, head: 0, arms: 0, legs: 0 };
  if (dir === 1) return move.thrust || move.thrustTop ? { head: 0.3, torso: 0.6, arms: 0.1, legs: 0 } : { head: 0.55, torso: 0.3, arms: 0.15, legs: 0 };
  return { head: 0.12, torso: 0.5, arms: 0.28, legs: 0.1 };
}
function pickLoc(w, r) { let acc = 0; for (const l of LOCS) { acc += w[l] || 0; if (r < acc) return l; } return 'torso'; }

// effective move timing for a fighter
function moveTiming(f, move) {
  const cls = CLASSES[f.cls];
  let k = 1 / cls.speed;
  if (f.weakArm) k *= 1.12;
  if (f.exhausted) k *= 1.18;
  return { windup: move.windup * k, recover: move.recover * k };
}
const moveSpeed = (f) => {
  let s = CLASSES[f.cls].speed; if (f.limp) s *= 0.68; if (f.exhausted) s *= 0.75; return s;
};
function newArmor(spec) { const a = {}; for (const l of LOCS) { const t = (spec && spec[l]) | 0; a[l] = { tier: t, int: t > 0 ? 1 : 0, max: t }; } return a; }

// ---------------------------------------------------------------- Gauntlet (run state, shop, waves)
function newRun(cls) {
  return { cls: CLASSES[cls] ? cls : 'ronin', gold: 0, wave: 1, armor: { head: 0, torso: 0, arms: 0, legs: 0 }, wTier: 0, hpFrac: 1, kills: 0, bandages: 0 };
}
const SLOT_NAMES = { head: 'Helmet', torso: 'Body armor', arms: 'Arm guards', legs: 'Leg guards' };
function shopItems(run) {
  const out = [];
  for (const l of LOCS) {
    const t = run.armor[l];
    if (t < 3) { const T = ARMOR_TIERS[t + 1]; out.push({ id: 'armor:' + l, name: `${T.name} ${SLOT_NAMES[l].toLowerCase()}`, cost: T.cost, desc: `${SLOT_NAMES[l]}: cuts ${Math.round(T.red * 100)}% of hits there until it breaks`, can: run.gold >= T.cost }); }
  }
  if (run.wTier < 3) { const W = WEAPON_TIERS[run.wTier + 1]; out.push({ id: 'weapon', name: `${W.name} ${CLASSES[run.cls].weapon.toLowerCase()}`, cost: W.cost, desc: `Weapon damage x${W.mult}`, can: run.gold >= W.cost }); }
  out.push({ id: 'bandage', name: 'Bandages', cost: 15, desc: 'Heal 40% of your health now', can: run.gold >= 15 && run.hpFrac < 1 });
  for (const c of CLASS_IDS) if (c !== run.cls) out.push({ id: 'class:' + c, name: `Swap to ${CLASSES[c].name} (${CLASSES[c].weapon})`, cost: 50, desc: 'Change fighter, keeps your armor and weapon quality', can: run.gold >= 50 });
  return out;
}
function buy(run, id) {
  const it = shopItems(run).find((x) => x.id === id);
  if (!it) return { ok: false, msg: 'Not for sale' };
  if (run.gold < it.cost) return { ok: false, msg: 'Not enough gold' };
  if (id === 'bandage' && run.hpFrac >= 1) return { ok: false, msg: 'Already at full health' };
  run.gold -= it.cost;
  if (id.startsWith('armor:')) run.armor[id.slice(6)]++;
  else if (id === 'weapon') run.wTier++;
  else if (id === 'bandage') run.hpFrac = Math.min(1, run.hpFrac + 0.4);
  else if (id.startsWith('class:')) run.cls = id.slice(6);
  return { ok: true, msg: 'Bought ' + it.name };
}
const TIER_NAMES = ['Peasant', 'Militia', 'Man-at-arms', 'Knight', 'Champion'];
function waveSpec(n, rand) {
  rand = rand || Math.random;
  const tier = Math.min(4, Math.floor((n - 1) / 2));
  const count = n >= 9 ? 3 : n >= 4 ? 2 : 1;
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = Math.max(0, tier - (i > 0 && n < 12 ? 1 : 0));
    const cls = t === 0 ? (rand() < 0.5 ? 'sohei' : 'reaver') : CLASS_IDS[Math.floor(rand() * CLASS_IDS.length)];
    const a = Math.min(3, t);
    const armor = { head: Math.max(0, a - (rand() < 0.5 ? 1 : 0)), torso: a, arms: Math.max(0, a - 1), legs: Math.max(0, a - 1) };
    out.push({ cls, tier: t, title: TIER_NAMES[t], armor, wTier: Math.min(3, t), diff: t <= 0 ? 0 : t <= 2 ? 1 : 2, hpMult: t === 0 ? 0.7 : t === 1 ? 0.85 : 1 + (t - 2) * 0.1, peasant: t === 0 });
  }
  return out;
}
const killGold = (tier) => 20 + 15 * tier;
const waveGold = (n) => 25 + 10 * n;

const API = { DIRS, LOCS, mirror, C, LOC_MULT, ARMOR_TIERS, WEAPON_TIERS, CLASSES, CLASS_IDS, spendStam, regenStam, powerFromMouse, clampPower, canBlock, resolveAttack, resolveGB, gbCountered, computeDamage, applyDamage, knocksDown, locWeights, pickLoc, moveTiming, moveSpeed, newArmor, newRun, shopItems, buy, waveSpec, killGold, waveGold, TIER_NAMES, SLOT_NAMES };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HGSRules = API;
})(typeof window !== 'undefined' ? window : globalThis);
