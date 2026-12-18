// Higanbana Steel v2.0: combat rules. Pure data and functions, no rendering, so the same file runs in the browser and in Node tests.
// Fighter classes and their moves, armor and weapon tiers, how an attack resolves against a defender (block, parry, dodge, hit),
// damage by hit location and swing power, armor dents, bleeding, limb injuries, stamina, guard breaks, and the Gauntlet shop.
(function (root) {
'use strict';
const GE = (typeof module !== 'undefined' && module.exports) ? require('./gear.js') : root.HGSGear;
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
  PERFECT_WIN: 0.14,     // guard moved to the right side this recently before the hit = deflect (perfect block)
  DEFLECT_STUN: 0.45, CLASH_STUN: 0.36, TOPPLE: 3.4, FIRE_DPS: 9,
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
// Classes, weapons, armor pieces and bodies live in gear.js. A class's .moves is its moveset with its default weapon; a fighter's
// own moveset (f.moves) comes from GE.buildMoves(class, weapon, half-sword grip).
// Move fields: kind light|heavy|shove, windup (s to impact), recover (s after), dmg, stam, reach (m), arc (deg half-angle),
// feintBy (heavies: can feint until this many s into the windup), flags: unblockable, blunt, thrust, pierce (thrust that finds plate gaps),
// cleave, trip, hyper (s into windup from which hits don't interrupt), lunge (m forward during windup), dirs (allowed stances), lowSides,
// push (shove distance), flail (wraps around blocks), hook (hooks blocks: big stamina drain), dent (armor damage multiplier), anim.
const CLASSES = GE.CLASSES;
const CLASS_IDS = GE.CLASS_IDS;

// ---------------------------------------------------------------- stamina (max, regen and costs scale with body, armor weight and endurance)
function spendStam(f, amt) {
  f.stam -= amt * (f.stamCost || 1); f.stamCd = C.STAM_DELAY;
  if (f.stam <= 0) { f.stam = 0; f.exhausted = true; }
}
function regenStam(f, dt) {
  if (f.stamCd > 0) { f.stamCd -= dt; return; }
  const rate = C.STAM_REGEN * (f.regenMul || 1) * (f.exhausted ? 0.8 : 1) * (f.state === 'idle' ? 1 : f.state === 'attack' ? 0 : 0.5);
  f.stam = Math.min(f.stamMax || C.STAM_MAX, f.stam + rate * dt);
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
// def snapshot fields used: state, st (time in state), guard (stance, -1 when guard is down), guardAge (s since the guard moved to this
// side), move (current move or null), moveDir, stam, iframe (bool), facingOk (attacker is in front), feinted, perfectWin, exhausted.
// ctx (from the sim's blade sweep): contact = 'blade' | 'shield' | '' when the attacking weapon physically met the defender's weapon or shield.
function canBlockState(def) { return def.facingOk && (def.state === 'idle' || def.state === 'blockstun' || def.state === 'gbHold'); }
function canBlock(def) { return def.guard >= 0 && canBlockState(def); }
function resolveAttack(def, move, dir, ctx) {
  ctx = ctx || {};
  if (def.state === 'dead' || def.state === 'fall' || def.state === 'exec' || def.state === 'execVictim') return 'none';
  if (def.iframe || def.state === 'getup') return 'dodge';
  const side = mirror(dir);
  if (move.kind !== 'shove' && def.state === 'attack' && def.move && def.move.kind === 'heavy' && !def.feinted && def.moveDir === side && def.st <= C.PARRY_WIN && def.facingOk) return 'parry';
  if (move.unblockable) return 'hit';
  // blades crossing while both swing: a clash, both recoil
  if (ctx.contact === 'blade' && move.kind !== 'shove' && def.state === 'attack' && def.move && def.move.kind !== 'shove' && !def.hyperOn && def.st >= (def.move.windupEff || 0) * 0.45 && def.st < (def.move.windupEff || 0)) return 'clash';
  const ruled = canBlock(def) && def.guard === side;
  // physical contact blocks even when the guard is on another side (rules are the fallback when nothing touched)
  const physical = !!ctx.contact && canBlockState(def) && (def.guard >= 0 || ctx.contact === 'shield');
  if (!ruled && !physical) return 'hit';
  if (def.stam <= 0) return 'crush';
  if (ruled && !def.exhausted && def.guardAge != null && def.guardAge <= (def.perfectWin || C.PERFECT_WIN) && move.kind !== 'shove') return 'deflect';
  return 'block';
}
// How a block goes, from the force behind the attack (weapon weight, power, strength, heavy or light) against the force of the guard
// (weapon weight or shield, strength). Strong blocks cost little and bounce the attacker; weak blocks cost more, let damage through
// (chip) and stun longer. att/def: {wKg, strRel, shield {block}, twoHand, stamCost}.
function blockOutcome(att, def, move, power, dmg) {
  const heavy = move.kind === 'heavy';
  const aF = Math.sqrt(att.wKg || 1.5) * (power || 1) * (att.strRel || 1) * (heavy ? 1.55 : 1) * (move.hook ? 1.25 : 1);
  let dF = def.shield ? def.shield.block * 1.15 : Math.sqrt(def.wKg || 1.5) * (def.twoHand ? 1.1 : 0.85);
  dF *= (def.strRel || 1); if (def.exhausted) dF *= 0.7;
  if (move.flail && def.shield) dF *= 0.7;
  const r = dF / aF;
  let stam = (heavy ? C.BLOCK_STAM_H : C.BLOCK_STAM_L) * clamp(1.45 - 0.55 * r, 0.35, 1.9) * (def.shield ? 0.72 : 1) * (move.hook ? 1.8 : 1);
  let chipF = Math.max(heavy ? C.HEAVY_CHIP * 0.5 : 0, (1 - r) * 0.35); if (def.shield && !move.flail) chipF *= 0.45; if (move.flail) chipF += 0.08;
  chipF = clamp(chipF, 0, 0.35);
  const stun = (heavy ? 0.32 : 0.18) * clamp(1.3 - 0.3 * r, 0.7, 1.6);
  return { ratio: r, stam, chip: (dmg || 0) * chipF, chipF, stun, recoil: r >= 1.15 ? (heavy ? 0.4 : 0.3) : 0, weak: r < 0.8 };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// guard break: att grabs def
function resolveGB(def) {
  if (def.iframe) return 'whiff';
  if (['dead', 'fall', 'down', 'getup', 'gbHeld', 'gbHold', 'exec', 'execVictim', 'thrown'].includes(def.state)) return 'whiff';
  if (def.state === 'attack' && def.move && def.st < def.move.windupEff) return 'bounce';
  return 'grab';
}
const gbCountered = (heldFor, pressed) => pressed && heldFor <= C.GB_COUNTER_WIN;

// ---------------------------------------------------------------- damage
// att: {cls, wTier, weakArm, exhausted, dmgMul (strength)}; def: {armor:{loc:{tier,int,bonus}}}. Returns the numbers, mutates nothing.
function computeDamage(att, def, move, loc, power) {
  let raw = move.dmg * clampPower(power || 1) * WEAPON_TIERS[att.wTier == null ? 1 : att.wTier | 0].mult * LOC_MULT[loc] * (att.dmgMul || 1);
  if (att.weakArm) raw *= 0.78;
  if (att.exhausted) raw *= 0.8;
  const piece = def.armor && def.armor[loc];
  let red = 0, armorDmg = 0, pieceOff = false;
  if (piece && piece.tier > 0 && piece.int > 0) {
    const T = ARMOR_TIERS[piece.tier];
    red = T.red * (0.35 + 0.65 * piece.int);
    if (move.blunt) red *= 0.5; else if (move.pierce) red *= 0.45; else if (move.thrust) red *= 0.65;
    armorDmg = (raw * (move.blunt ? 1.9 : move.pierce ? 1.4 : move.thrust ? 1.25 : 1) * (move.dent || 1)) / T.hp;
    pieceOff = piece.int - armorDmg <= 0;
  }
  if (piece && piece.bonus) red += piece.bonus * (move.blunt ? 0.5 : 1);
  const dmg = raw * (1 - red);
  const cutting = !move.blunt || move.spiked;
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
// momentum of a hit: weapon weight, swing power and the attacker's strength
const hitImpact = (att, move, power) => Math.sqrt(att.wKg || 1.5) * (power || 1) * (att.strRel || 1) * (move.kind === 'heavy' ? 1 : 0.45);
// does this hit knock the defender down? Heavy, strong hits topple light fighters (def.poise = mass / 95)
function knocksDown(def, move, loc, power, blocked, att) {
  if (blocked || move.kind === 'light') return false;
  if (def.exhausted) return true;
  if (move.trip && loc === 'legs') return true;
  if (loc === 'head' && power >= 1.12 && (move.blunt || !(def.armor && def.armor.head && def.armor.head.tier >= 2))) return true;
  if (att && move.kind === 'heavy' && loc !== 'arms' && hitImpact(att, move, power) > C.TOPPLE * (def.poise || 1.3)) return true;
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

// effective move timing for a fighter: class speed, how well their strength handles the weapon (swingMul), injuries, exhaustion
function moveTiming(f, move) {
  const cls = CLASSES[f.cls];
  let k = 1 / cls.speed;
  if (move.kind !== 'shove') k *= (f.swingMul || 1);
  if (f.weakArm) k *= 1.12;
  if (f.exhausted) k *= 1.18;
  if (f.bossSpeed) k /= f.bossSpeed;
  return { windup: move.windup * k, recover: move.recover * k };
}
const moveSpeed = (f) => {
  let s = CLASSES[f.cls].speed * (f.speedMul || 1); if (f.limp) s *= 0.68; if (f.exhausted) s *= 0.75; if (f.bossSpeed) s *= f.bossSpeed; return s;
};
function newArmor(spec) { const a = {}; for (const l of LOCS) { const t = (spec && spec[l]) | 0; a[l] = { tier: t, int: t > 0 ? 1 : 0, max: t, bonus: (spec && spec.bonus && spec.bonus[l]) || 0 }; } return a; }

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
  if (run.wTier < 3) { const W = WEAPON_TIERS[run.wTier + 1]; out.push({ id: 'weapon', name: `${W.name} ${GE.WEAPONS[CLASSES[run.cls].weapon].name.toLowerCase()}`, cost: W.cost, desc: `Weapon damage x${W.mult}`, can: run.gold >= W.cost }); }
  out.push({ id: 'bandage', name: 'Bandages', cost: 15, desc: 'Heal 40% of your health now', can: run.gold >= 15 && run.hpFrac < 1 });
  for (const c of CLASS_IDS) if (c !== run.cls) out.push({ id: 'class:' + c, name: `Swap to ${CLASSES[c].name} (${GE.WEAPONS[CLASSES[c].weapon].name})`, cost: 50, desc: 'Change fighter, keeps your armor and weapon quality', can: run.gold >= 50 });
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

const API = { GE, canBlockState, blockOutcome, hitImpact, DIRS, LOCS, mirror, C, LOC_MULT, ARMOR_TIERS, WEAPON_TIERS, CLASSES, CLASS_IDS, spendStam, regenStam, powerFromMouse, clampPower, canBlock, resolveAttack, resolveGB, gbCountered, computeDamage, applyDamage, knocksDown, locWeights, pickLoc, moveTiming, moveSpeed, newArmor, newRun, shopItems, buy, waveSpec, killGold, waveGold, TIER_NAMES, SLOT_NAMES };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HGSRules = API;
})(typeof window !== 'undefined' ? window : globalThis);
