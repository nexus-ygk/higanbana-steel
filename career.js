// Higanbana Steel v2.0: career mode (Half Sword style). Start as a nobody in rags with a rusty knife or a club and fight up a ladder of
// ranks: the peasant pit, town brawls, squire bouts, the knights' tournament and the champion. Purses are in-game gold only: there is
// no real money anywhere, nothing to buy with it and nothing to cash out. Spend gold at the smithy and the merchant, on the physician
// and on training. Injuries and dented armor carry from fight to fight. Optional permadeath. Pure functions, browser and Node.
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const GE = isNode ? require('./gear.js') : root.HGSGear;
const CURRENCY = 'gold (in-game only)';
const RANKS = [
  { id: 'pit', name: 'Peasant Pit', arena: 'pit', fights: 3, purse: [14, 24], tier: 0, diff: 0, champ: 'Mad Oswin, king of the pit', blurb: 'Bare-knuckle mud and rusty iron. Win three and the pit boss lets you go to town.' },
  { id: 'town', name: 'Town Brawls', arena: 'village', fights: 3, purse: [28, 44], tier: 1, diff: 0, champ: 'Big Hennick the tanner', blurb: 'Market-square fights for drunk crowds and a purse.' },
  { id: 'squire', name: 'Squire Bouts', arena: 'courtyard', fights: 3, purse: [55, 80], tier: 2, diff: 1, champ: 'Ser Pell, the castle\'s best squire', blurb: 'Castle yard bouts against men who can afford mail.' },
  { id: 'knight', name: 'Knights\' Tournament', arena: 'lists', fights: 4, purse: [95, 140], tier: 3, diff: 1, champ: 'Lady Ysolde of the Seven Swords', blurb: 'The lists. Plate, good steel, a noble crowd.' },
  { id: 'champion', name: 'Champion of the Realm', arena: 'hall', fights: 1, purse: [450, 450], tier: 3, diff: 2, champ: 'Gaspard the Undefeated', blurb: 'One fight in the Great Hall for the title.' },
];
const STATS = { str: 'Strength', end: 'Endurance', skill: 'Skill', vit: 'Vitality' };
const STAT_MAX = 10;
const STARTERS = { rusty_knife: 'Rusty knife', cudgel: 'Cudgel' };
// what the merchant sells, by the rank it unlocks at
const minRankOf = (item) => { const p = item.price || 0; return p <= 40 ? 0 : p <= 90 ? 1 : p <= 150 ? 2 : 3; };
function stock(c) {
  const out = [];
  for (const id of GE.WEAPON_IDS) { const w = GE.WEAPONS[id]; if (w.price > 0 && minRankOf(w) <= c.rank) out.push({ id, kind: 'weapon', name: w.name, price: w.price, slot: 'weapon' }); }
  for (const id of GE.SHIELD_IDS) { const s = GE.SHIELDS[id]; if (minRankOf(s) <= c.rank) out.push({ id, kind: 'shield', name: s.name, price: s.price, slot: 'off' }); }
  for (const id in GE.ARMOR) { const a = GE.ARMOR[id]; if (a.price > 0 && minRankOf(a) <= c.rank) out.push({ id, kind: 'armor', name: a.name, price: a.price, slot: a.slot }); }
  return out;
}
function newCareer(charSpec, opts) {
  opts = opts || {}; const ch = GE.sanitizeChar(charSpec);
  const starter = STARTERS[opts.starter] ? opts.starter : 'rusty_knife';
  const gear = { head: null, body: 'rags', arms: null, legs: 'wraps', gloves: null, boots: null, tabard: null };
  ch.weapon = starter; ch.off = null; ch.gear = gear;
  return { v: 1, char: ch, stats: { str: 1, end: 1, skill: 1, vit: 1 }, xp: 0, gold: 10, rank: 0, fight: 0, day: 1, wins: 0, losses: 0, kills: 0,
    owned: [starter, 'rags', 'wraps'], equip: { weapon: starter, off: null, gear }, armorInt: {}, hpFrac: 1, limp: false, weakArm: false, permadeath: !!opts.permadeath,
    alive: true, champion: false, log: [`Day 1. You have rags, a ${GE.WEAPONS[starter].name.toLowerCase()} and 10 gold.`] };
}
const itemPrice = (id) => (GE.WEAPONS[id] || GE.SHIELDS[id] || GE.ARMOR[id] || { price: 0 }).price;
function buy(c, id) {
  if (!c.alive) return { ok: false, msg: 'This career is over' };
  const it = stock(c).find((x) => x.id === id); if (!it) return { ok: false, msg: 'Not sold at your rank yet' };
  if (c.owned.includes(id)) return { ok: false, msg: 'You already own it' };
  if (c.gold < it.price) return { ok: false, msg: 'Not enough gold' };
  c.gold -= it.price; c.owned.push(id); equip(c, id);
  return { ok: true, msg: `Bought ${it.name} for ${it.price} gold` };
}
function sell(c, id) {
  const i = c.owned.indexOf(id); if (i < 0) return { ok: false, msg: 'You don\'t own that' };
  if (c.equip.weapon === id && c.owned.filter((x) => GE.WEAPONS[x]).length <= 1) return { ok: false, msg: 'You can\'t sell your only weapon' };
  const v = Math.floor(itemPrice(id) * 0.4); c.owned.splice(i, 1); c.gold += v;
  if (c.equip.weapon === id) c.equip.weapon = c.owned.find((x) => GE.WEAPONS[x]);
  if (c.equip.off === id) c.equip.off = null;
  for (const s of GE.SLOTS) if (c.equip.gear[s] === id) { c.equip.gear[s] = null; delete c.armorInt[s]; }
  fixOff(c);
  return { ok: true, msg: `Sold for ${v} gold` };
}
function fixOff(c) { const w = GE.WEAPONS[c.equip.weapon]; if (w.hands === 2 && c.equip.off) c.equip.off = null; if (c.equip.off === 'dual' && !(c.owned.filter((x) => x === c.equip.weapon).length >= 1 && w.kg <= 1.8)) c.equip.off = null; }
function equip(c, id) {
  if (id !== null && !c.owned.includes(id)) return { ok: false, msg: 'Not owned' };
  if (GE.WEAPONS[id]) { c.equip.weapon = id; fixOff(c); }
  else if (GE.SHIELDS[id]) { if (GE.WEAPONS[c.equip.weapon].hands === 2) return { ok: false, msg: 'Your weapon needs both hands' }; c.equip.off = id; }
  else if (GE.ARMOR[id]) { const s = GE.ARMOR[id].slot; c.equip.gear[s] = id; c.armorInt[s] = 1; }
  return { ok: true, msg: 'Equipped' };
}
function unequip(c, slot) { if (slot === 'off') c.equip.off = null; else if (GE.SLOTS.includes(slot)) { c.equip.gear[slot] = null; delete c.armorInt[slot]; } return { ok: true }; }
// smith: dented armor (condition below 1) is mended for 40% of the piece's price per point of missing condition
function repairCost(c) { let g = 0; for (const s of GE.SLOTS) { const id = c.equip.gear[s]; if (id && c.armorInt[s] != null && c.armorInt[s] < 1) g += (1 - c.armorInt[s]) * GE.ARMOR[id].price * 0.4; } return Math.ceil(g); }
function repair(c) { const g = repairCost(c); if (!g) return { ok: false, msg: 'Nothing to mend' }; if (c.gold < g) return { ok: false, msg: 'Not enough gold' }; c.gold -= g; for (const s in c.armorInt) c.armorInt[s] = 1; return { ok: true, msg: `Armor mended for ${g} gold` }; }
// physician and rest
const HEALS = { bandage: { name: 'Bandages and a stitch', cost: 8, desc: '+30% health' }, surgeon: { name: 'Surgeon', cost: 40, desc: 'Full health, sets limbs: cures a limp and a weak arm' } };
function heal(c, kind) {
  const H = HEALS[kind]; if (!H) return { ok: false, msg: '?' };
  if (c.gold < H.cost) return { ok: false, msg: 'Not enough gold' };
  if (kind === 'bandage' && c.hpFrac >= 1) return { ok: false, msg: 'You are not hurt' };
  if (kind === 'surgeon' && c.hpFrac >= 1 && !c.limp && !c.weakArm) return { ok: false, msg: 'Nothing for the surgeon to do' };
  c.gold -= H.cost;
  if (kind === 'bandage') c.hpFrac = Math.min(1, c.hpFrac + 0.3); else { c.hpFrac = 1; c.limp = false; c.weakArm = false; }
  return { ok: true, msg: H.name + ': done' };
}
function rest(c, rand) { rand = rand || Math.random; c.day++; c.hpFrac = Math.min(1, c.hpFrac + 0.25); if (c.limp && rand() < 0.3) c.limp = false; if (c.weakArm && rand() < 0.3) c.weakArm = false; return { ok: true, msg: `Day ${c.day}. You rest.` }; }
// training: pay a trainer and spend a day
const trainCost = (c, stat) => 12 + c.stats[stat] * 10;
function train(c, stat) {
  if (!STATS[stat]) return { ok: false, msg: '?' };
  if (c.stats[stat] >= STAT_MAX) return { ok: false, msg: 'Already at the top' };
  const cost = trainCost(c, stat); if (c.gold < cost) return { ok: false, msg: 'Not enough gold' };
  c.gold -= cost; c.stats[stat]++; c.day++; c.hpFrac = Math.min(1, c.hpFrac + 0.1);
  return { ok: true, msg: `${STATS[stat]} ${c.stats[stat]} (day ${c.day})` };
}
// ---------------------------------------------------------------- fights
function fighterSpec(c) {
  const ch = c.char;
  return { cls: ch.cls, name: ch.name, weapon: c.equip.weapon, off: c.equip.off, gear: Object.assign({}, c.equip.gear), body: Object.assign({}, ch.body), look: ch.look,
    train: { strBonus: (c.stats.str - 1) * 0.05, end: c.stats.end - 1, skill: c.stats.skill - 1, vit: c.stats.vit - 1 }, hpFrac: c.hpFrac, limp: c.limp, weakArm: c.weakArm, armorInt: armorIntByLoc(c) };
}
function armorIntByLoc(c) { const o = {}; for (const s of ['head', 'body', 'arms', 'legs']) if (c.equip.gear[s] && c.armorInt[s] != null) o[GE.LOC_OF[s]] = c.armorInt[s]; return o; }
const FOE_NAMES = ['Wat', 'Jory', 'Cuthbert', 'Mabel', 'Dunstan', 'Agnes', 'Hob', 'Rafe', 'Tibb', 'Ivo', 'Godric', 'Elsbeth', 'Piers', 'Alard', 'Benedek', 'Orrin', 'Sabine', 'Tancred'];
const POOL = [
  ['cudgel', 'rusty_knife', 'pitchfork', 'wood_axe', 'hand_axe'],
  ['hand_axe', 'spear', 'cudgel', 'seax', 'wood_axe', 'flanged_mace', 'war_flail'],
  ['arming_sword', 'bearded_axe', 'spear', 'flanged_mace', 'messer', 'falchion', 'saber', 'bastard'],
  ['longsword', 'war_hammer', 'halberd', 'morning_star', 'katana', 'dane_axe', 'flail', 'glaive'],
  ['greatsword', 'longsword', 'war_hammer', 'halberd'],
];
function rngPick(a, r) { return a[Math.floor(r() * a.length) % a.length]; }
function opponent(c, rand) {
  rand = rand || Math.random; const R = RANKS[c.rank]; const champ = c.fight === R.fights - 1;
  const wid = rngPick(POOL[Math.min(4, c.rank + (champ ? 1 : 0))], rand), w = GE.WEAPONS[wid];
  const cls = rngPick(GE.CLASS_IDS, rand);
  const t = Math.min(3, R.tier + (champ && R.tier < 3 ? 1 : 0)); const rt = () => Math.max(0, Math.min(3, t - (rand() < 0.45 ? 1 : 0)));
  const gear = GE.gearFromTiers({ head: rt(), torso: t, arms: rt(), legs: rt() }, GE.CLASSES[cls].faction, t === 0);
  let off = null; if (w.hands === 1 && c.rank >= 1) off = rand() < 0.5 ? rngPick(['buckler', 'round_shield', 'heater', 'kite'].slice(0, 1 + c.rank), rand) : null;
  const body = { h: 165 + Math.floor(rand() * 32), w: 62 + Math.floor(rand() * 45), m: +(0.3 + rand() * 0.5 + c.rank * 0.05).toFixed(2) };
  const name = champ ? R.champ : rngPick(FOE_NAMES, rand);
  return { cls, name, title: champ ? 'Champion of ' + R.name : R.name, weapon: wid, off, gear, body, look: { p: rngPick(GE.PALETTE, rand).id, s: rngPick(GE.PALETTE, rand).id, skin: Math.floor(rand() * 8), hair: rngPick(GE.HAIRS, rand), beard: rngPick(GE.BEARDS, rand), pattern: rngPick(GE.PATTERNS, rand).id, emblem: rngPick(GE.EMBLEMS, rand).id },
    team: 1, ctrl: 'bot', diff: Math.min(2, R.diff + (champ ? 1 : 0)), hpMult: (champ ? 1.15 : 0.9) + c.rank * 0.05, peasant: t === 0 && c.rank === 0, train: { strBonus: c.rank * 0.04, end: c.rank, skill: c.rank, vit: c.rank } };
}
// result of a fight: {won, died, hpFrac, limp, weakArm, armorInt (by location), kills}
function applyResult(c, r, rand) {
  rand = rand || Math.random; const R = RANKS[c.rank]; const lines = [];
  for (const s of ['head', 'body', 'arms', 'legs']) { const loc = GE.LOC_OF[s]; if (c.equip.gear[s] && GE.ARMOR[c.equip.gear[s]].tier > 0 && r.armorInt && r.armorInt[loc] != null) { c.armorInt[s] = Math.max(0, r.armorInt[loc]); if (c.armorInt[s] <= 0.02) { lines.push(`${GE.ARMOR[c.equip.gear[s]].name} destroyed: it's gone.`); c.owned.splice(c.owned.indexOf(c.equip.gear[s]), 1); c.equip.gear[s] = null; delete c.armorInt[s]; } } }
  c.limp = !!r.limp || c.limp; c.weakArm = !!r.weakArm || c.weakArm; c.kills += r.kills || 0; c.day++;
  if (r.won) {
    const purse = Math.round(R.purse[0] + (R.purse[1] - R.purse[0]) * rand()) + (c.fight === R.fights - 1 ? R.purse[1] : 0);
    c.gold += purse; c.wins++; c.xp += 1 + c.rank; c.hpFrac = Math.max(0.1, Math.min(1, r.hpFrac));
    lines.unshift(`Won fight ${c.fight + 1} of ${R.fights} in the ${R.name}. Purse: ${purse} gold.`);
    // fighting makes you better: every 3 experience, the next stat in turn goes up
    while (c.xp >= 3) { c.xp -= 3; const order = ['skill', 'end', 'str', 'vit']; const k = order[(c.wins + c.rank) % 4]; if (c.stats[k] < STAT_MAX) { c.stats[k]++; lines.push(`Experience: ${STATS[k]} rises to ${c.stats[k]}.`); } }
    c.fight++;
    if (c.fight >= R.fights) {
      if (c.rank >= RANKS.length - 1) { c.champion = true; lines.push('You are the Champion of the Realm.'); c.fight = R.fights - 1; }
      else { c.rank++; c.fight = 0; lines.push(`Promoted: ${RANKS[c.rank].name}. The merchant has new stock for you.`); }
    }
  } else {
    c.losses++;
    if (r.died && c.permadeath) { c.alive = false; c.hpFrac = 0; lines.unshift(`Killed in the ${R.name} on day ${c.day}. Permadeath: this career is over.`); }
    else { const lost = Math.floor(c.gold * 0.3); c.gold -= lost; c.hpFrac = 0.25; lines.unshift(`Beaten in the ${R.name}${r.died ? ' and dragged out half dead' : ''}. Lost ${lost} gold to the healers and the house.`); if (rand() < 0.35) { c.limp = true; lines.push('Your leg is hurt: you limp until it heals.'); } }
  }
  c.log = lines.concat(c.log).slice(0, 30);
  return lines;
}
const API = { CURRENCY, RANKS, STATS, STAT_MAX, STARTERS, HEALS, stock, newCareer, buy, sell, equip, unequip, repairCost, repair, heal, rest, train, trainCost, fighterSpec, opponent, applyResult, itemPrice };
if (isNode) module.exports = API; else root.HGSCareer = API;
})(typeof window !== 'undefined' ? window : globalThis);
