// Higanbana Steel v2.0: the fight simulation. Fixed 60 ticks a second. Fighters with their own weapon, off hand, armor and body
// (mass, strength), their state machine (guard, attacks, chains, feints, parries, deflects, clashes, blocks decided by blade and shield
// contact, recoils, guard breaks and throws, dodges, staggers, knockdowns, get-ups, finishers, emotes, deaths), movement and lock-on,
// arenas with ledges, spike walls, fires, mud, pillars and physics props, rounds, mid-fight spawns (story), and the active-ragdoll bodies.
// Players, bots and online players all drive a fighter through the same input object, so the host can run everything. No rendering.
(function (root) {
'use strict';
const R = (typeof module !== 'undefined' && module.exports) ? require('./rules.js') : root.HGSRules;
const RG = (typeof module !== 'undefined' && module.exports) ? require('./ragdoll.js') : root.HGSRag;
const GE = R.GE;
const C = R.C, DT = C.DT;
const RP = RG.P;

// shape rect (hw, hd) or circle (r). hazards on the boundary: ledge / spikes. Inside: obstacles (circles you can't walk through),
// fires (burn), mud (slows), props (barrels, crates, hay: pushed around, crates break).
const ARENAS = {
  courtyard: { id: 'courtyard', name: 'Castle Courtyard', shape: 'rect', hw: 10, hd: 10, hazards: [{ type: 'ledge', side: 'n', a: -5, b: 5 }, { type: 'spikes', side: 'e', a: -3, b: 3 }],
    obstacles: [{ x: 6.4, z: -5.6, r: 0.85 }], props: [{ type: 'barrel', x: -8.6, z: -8.5 }, { type: 'barrel', x: -7.8, z: -8.9 }, { type: 'crate', x: -8.7, z: -6.9 }, { type: 'crate', x: 8.6, z: 8.3 }, { type: 'barrel', x: -8.8, z: 6.2 }],
    desc: 'Grey stone keep. A broken battlement (ledge) on the north, a spiked portcullis on the east, a well, barrels and crates.' },
  dojo: { id: 'dojo', name: 'Lily Temple', shape: 'rect', hw: 9, hd: 7, hazards: [{ type: 'ledge', side: 's', a: -6, b: 6 }, { type: 'spikes', side: 'e', a: -2.5, b: 2.5 }],
    props: [{ type: 'barrel', x: -8.2, z: 6.2 }, { type: 'barrel', x: -7.4, z: 6.4 }], desc: 'Hall of the Lily exiles on a cliff: an open veranda (ledge) and a bamboo spike rack.' },
  pit: { id: 'pit', name: 'Mud Pit', shape: 'circle', r: 10, hazards: [{ type: 'spikes', a0: 0.35, a1: 1.25 }, { type: 'spikes', a0: 3.5, a1: 4.4 }],
    props: [{ type: 'barrel', x: -6.8, z: 6.6 }], desc: 'Peasant fighting pit, palisade walls with two stretches of sharpened stakes, a jeering crowd.' },
  lists: { id: 'lists', name: 'Tournament Lists', shape: 'rect', hw: 11, hd: 7, hazards: [{ type: 'spikes', side: 'w', a: -2.5, b: 2.5 }],
    props: [{ type: 'hay', x: 9.8, z: 5.8 }, { type: 'hay', x: 9.8, z: -5.8 }, { type: 'hay', x: -9.6, z: 5.6 }, { type: 'barrel', x: 10.2, z: 4.6 }, { type: 'crate', x: -9.9, z: -5.8 }],
    desc: 'Fenced tilting ground before the stands. Nobles watch, a rack of pikes waits on the west fence.' },
  village: { id: 'village', name: 'Burning Village', shape: 'rect', hw: 10, hd: 10, hazards: [{ type: 'spikes', side: 's', a: -4, b: 4 }],
    fires: [{ x: -5.5, z: 5.2, r: 1.3 }, { x: 6.2, z: -4.4, r: 1.1 }, { x: 1.8, z: 7.3, r: 0.9 }], mud: [{ x: -3, z: -5, r: 2.6 }], obstacles: [{ x: 5.2, z: 4.6, r: 1.0 }],
    props: [{ type: 'crate', x: -8.4, z: -8.2 }, { type: 'crate', x: -7.3, z: -8.6 }, { type: 'barrel', x: 8.3, z: 8.2 }, { type: 'barrel', x: -8.5, z: 1.5 }, { type: 'crate', x: 8.6, z: -8.5 }, { type: 'barrel', x: 3.2, z: -8.6 }],
    desc: 'Thatch burns on every side. Patches of fire hurt, the mud slows you, a palisade of stakes on the south.' },
  hall: { id: 'hall', name: 'Great Hall', shape: 'rect', hw: 12, hd: 7, hazards: [],
    obstacles: [{ x: -8.6, z: 4.3, r: 0.45 }, { x: -3.6, z: 4.3, r: 0.45 }, { x: 3.6, z: 4.3, r: 0.45 }, { x: 8.6, z: 4.3, r: 0.45 }, { x: -8.6, z: -4.3, r: 0.45 }, { x: -3.6, z: -4.3, r: 0.45 }, { x: 3.6, z: -4.3, r: 0.45 }, { x: 8.6, z: -4.3, r: 0.45 }],
    fires: [{ x: -10.6, z: 0, r: 0.8 }, { x: 10.6, z: 0, r: 0.8 }], props: [{ type: 'barrel', x: -11, z: 6 }, { type: 'barrel', x: 11, z: -6 }, { type: 'crate', x: 11, z: 6 }],
    desc: 'The Duke\'s hall: stone pillars to throw people into, braziers burning at both ends, banners overhead.' },
  forest: { id: 'forest', name: 'Forest Clearing', shape: 'circle', r: 10.5, hazards: [{ type: 'ledge', a0: 4.25, a1: 5.2 }],
    obstacles: [{ x: -7.4, z: 3.6, r: 0.55 }, { x: 6.9, z: 5.0, r: 0.6 }, { x: 7.8, z: -2.6, r: 0.5 }, { x: -6.2, z: -2.4, r: 0.5 }], mud: [{ x: 2.6, z: 3.4, r: 2.0 }, { x: 4.6, z: 1.4, r: 1.6 }],
    props: [{ type: 'log', x: -3.5, z: 7.5 }, { type: 'barrel', x: 8.2, z: 2.2 }], desc: 'Dusk among old oaks. A ravine drops away on the south, a muddy stream crosses the clearing.' },
};
const ARENA_IDS = Object.keys(ARENAS);
function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const turnTo = (a, b, max) => { const d = angDiff(a, b); return a + Math.max(-max, Math.min(max, d)); };
const blankInput = () => ({ mx: 0, mz: 0, stance: 1, lock: true, target: -1, light: false, heavy: false, feint: false, gb: false, dodge: false, sprint: false, mt: 0, grip: false, emote: 0 });
const weaponKind = (cls) => GE.poseKind(GE.weaponOf((GE.CLASSES[cls] || GE.CLASSES.ronin).weapon), false);
const EMOTES = ['', 'salute', 'raise', 'bash', 'bow', 'roar'];
const PROP_R = { barrel: 0.32, crate: 0.42, hay: 0.55, log: 0.45 }, PROP_KG = { barrel: 30, crate: 25, hay: 40, log: 60 };
// interior zones (fires, mud): the zone containing (x, z), and the nearest zone edge
function inZones(list, x, z, pad) { if (!list) return null; for (const zn of list) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + (pad || 0)) return zn; return null; }
function nearestZone(list, x, z) { let best = null; if (list) for (const zn of list) { const d = Math.hypot(x - zn.x, z - zn.z) - zn.r; if (!best || d < best.d) best = { d, x: zn.x, z: zn.z, r: zn.r }; } return best; }

// ---------------------------------------------------------------- arena helpers
function hazardAt(ar, x, z) {
  if (ar.shape === 'rect') {
    const ex = Math.abs(x) / ar.hw, ez = Math.abs(z) / ar.hd;
    let side, along; if (ex > ez) { side = x > 0 ? 'e' : 'w'; along = z; } else { side = z > 0 ? 'n' : 's'; along = x; }
    for (const h of ar.hazards) if (h.side === side && along >= h.a && along <= h.b) return h.type;
    return 'wall';
  }
  let a = Math.atan2(z, x); if (a < 0) a += Math.PI * 2;
  for (const h of ar.hazards) if (a >= h.a0 && a <= h.a1) return h.type;
  return 'wall';
}
// how far outside the boundary (positive = outside), and the inward normal
function outside(ar, x, z, pad) {
  if (ar.shape === 'rect') {
    const ox = Math.abs(x) - (ar.hw - pad), oz = Math.abs(z) - (ar.hd - pad);
    if (ox > oz) return { d: ox, nx: -Math.sign(x), nz: 0 };
    return { d: oz, nx: 0, nz: -Math.sign(z) };
  }
  const r = Math.hypot(x, z) || 1e-6; return { d: r - (ar.r - pad), nx: -x / r, nz: -z / r };
}
function groundFn(ar) {
  return (x, z) => { const o = outside(ar, x, z, 0); if (o.d > 0.15 && hazardAt(ar, x, z) === 'ledge') return -40; return 0; };
}
function distToHazard(ar, x, z, type) {
  if (type === 'fire') { const n = nearestZone(ar.fires, x, z); return n ? { d: Math.max(0, n.d), x: n.x, z: n.z } : { d: 1e9, x: 0, z: 0 }; }
  // sample the boundary
  let best = 1e9, bx = 0, bz = 0;
  if (ar.shape === 'rect') {
    for (const h of ar.hazards) {
      if (h.type !== type) continue;
      for (let i = 0; i <= 10; i++) {
        const t = h.a + (h.b - h.a) * i / 10; let px, pz;
        if (h.side === 'n') { px = t; pz = ar.hd; } else if (h.side === 's') { px = t; pz = -ar.hd; } else if (h.side === 'e') { px = ar.hw; pz = t; } else { px = -ar.hw; pz = t; }
        const d = Math.hypot(px - x, pz - z); if (d < best) { best = d; bx = px; bz = pz; }
      }
    }
  } else {
    for (const h of ar.hazards) {
      if (h.type !== type) continue;
      for (let i = 0; i <= 10; i++) { const a = h.a0 + (h.a1 - h.a0) * i / 10; const px = Math.cos(a) * ar.r, pz = Math.sin(a) * ar.r; const d = Math.hypot(px - x, pz - z); if (d < best) { best = d; bx = px; bz = pz; } }
    }
  }
  return { d: best, x: bx, z: bz };
}

// ---------------------------------------------------------------- match
function createMatch(cfg) {
  const m = {
    cfg, mode: cfg.mode || 'duel', arena: ARENAS[cfg.arena] || ARENAS.courtyard, t: 0, rt: 0, phase: 'intro', phaseT: 0,
    fighters: [], events: [], rand: mulberry(cfg.seed || (Math.random() * 1e9) | 0), atkSeq: 0,
    score: [0, 0], round: 1, winsNeeded: cfg.winsNeeded || (cfg.mode === 'duel' ? 3 : cfg.mode === 'brawl' ? 2 : 1), winner: -1, roundWinner: -1,
    hitstop: 0, slowT: 0, roundTime: cfg.roundTime != null ? cfg.roundTime : (cfg.mode === 'duel' || cfg.mode === 'brawl' ? 120 : 0), dummyMode: 'idle', over: false, props: [],
  };
  m.ground = groundFn(m.arena);
  (cfg.fighters || []).forEach((s, i) => m.fighters.push(makeFighter(m, s, i)));
  resetRound(m, true);
  return m;
}
function resetProps(m) { m.props = (m.arena.props || []).map((p, i) => ({ id: i, type: p.type, x: p.x, z: p.z, r: PROP_R[p.type] || 0.4, kg: PROP_KG[p.type] || 30, vx: 0, vz: 0, rot: 0, roll: 0, broken: false, hx: p.x, hz: p.z })); }
// a fighter spec: cls (moves and special), weapon, off ('dual' | shield id | null), gear (slot -> armor id) or legacy armor tiers, body {h, w, m},
// look (cosmetics), hpMult, hpFrac, wTier, peasant, title, boss, train {strBonus, end, skill, vit} (career), limp / weakArm / armorInt (carried injuries)
const PEASANT_WEAPON = { sohei: 'pitchfork', reaver: 'wood_axe', halberdier: 'pitchfork', wolfcoat: 'hand_axe' };
function makeFighter(m, spec, id) {
  const cls = R.CLASSES[spec.cls] ? spec.cls : 'ronin', CL = R.CLASSES[cls];
  const f = {
    id, team: spec.team | 0, cls, name: spec.name || CL.name, ctrl: spec.ctrl || 'bot', diff: spec.diff == null ? 1 : spec.diff,
    spec, role: spec.role || null, hpMult: spec.hpMult || 1, cos: spec.look || spec.cos || null, peasant: !!spec.peasant, title: spec.title || '', pid: spec.pid || null, boss: spec.boss || null,
    stats: { dmg: 0, hits: 0, blocks: 0, parries: 0, gbs: 0, kills: 0, taken: 0 }, ai: null,
  };
  f.wid = GE.WEAPONS[spec.weapon] ? spec.weapon : spec.peasant && !spec.weapon ? (PEASANT_WEAPON[cls] || 'cudgel') : CL.weapon;
  const w = GE.WEAPONS[f.wid];
  f.off = spec.off !== undefined && !spec.peasant ? spec.off : spec.peasant ? null : CL.off;
  if (w.hands === 2 || !(f.off === 'dual' || GE.SHIELDS[f.off])) f.off = null;
  f.gear = spec.armor ? GE.gearFromTiers(spec.armor, CL.faction, f.peasant) : Object.assign({}, spec.gear || CL.gear);
  f.body = Object.assign({}, CL.body, spec.body || {});
  f.train = spec.train || {};
  f.bs = GE.bodyStats(f.body, f.gear, f.wid, f.off, f.train);
  Object.assign(f, { wKg: w.kg, twoHand: w.hands === 2, shield: GE.SHIELDS[f.off] || null, dual: f.off === 'dual', mass: f.bs.mass, strRel: f.bs.strRel, dmgMul: f.bs.dmgMul, swingMul: f.bs.swingMul,
    speedMul: f.bs.speedMul, regenMul: f.bs.stamRegenMul, stamCost: f.bs.stamCostMul, stamMax: f.bs.stamMax, poise: f.bs.poise, perfectWin: f.bs.perfectWin });
  f.alt = false; f.moves = GE.buildMoves(cls, f.wid, false); f.kind = GE.poseKind(w, false);
  const pole = f.kind === 'pole';
  f.rag = RG.create({ scale: f.bs.scale, wide: 1 + (f.body.w - 80) * 0.0025 + (f.body.m - 0.5) * 0.08, wLen: w.len, grip: w.grip, pole, off: f.shield ? 'shield' : f.dual ? 'dual' : null, wLen2: f.dual ? w.len : 0.25 });
  resetFighter(m, f);
  return f;
}
function resetFighter(m, f) {
  const cls = R.CLASSES[f.cls];
  const sp = f.spec;
  if (f.alt) setAlt(f, false);
  Object.assign(f, {
    maxHp: Math.round(cls.hp * f.hpMult * f.bs.hpMul), stam: f.stamMax, stamCd: 0, exhausted: false, x: 0, z: 0, yaw: 0, vx: 0, vz: 0,
    state: 'idle', st: 0, move: null, moveKey: '', moveDir: 1, windupEff: 0, recoverEff: 0, power: 1, travel: 0, hitDone: false, whooshed: false, chain: 0, chainT: 0, atkId: 0, feinted: false,
    stance: 1, guard: 1, stanceAt: -9, target: -1, lock: true, armor: R.newArmor(GE.armorSpecFromGear(f.gear)), wTier: sp.wTier == null ? 1 : sp.wTier,
    bleed: 0, bleedFx: 0, legDmg: 0, armDmg: 0, limp: !!sp.limp, weakArm: !!sp.weakArm, iframe: false, hurtT: 0, hurtLoc: '', leanF: 0, leanR: 0, walkPh: 0, walkAmt: 0, mr: 0, mf: 0, sprint: false,
    partner: -1, throwVx: 0, throwVz: 0, downYaw: 0, stunT: 0, lastHitBy: -1, buf: null, bufT: 0, dodgeX: 0, dodgeZ: 0, deathHow: '', execDown: false, lastAtkKind: '',
    trail: [], execImmune: 0, recoilMove: null, recoilDir: 1, emoteId: 0, getupVar: 0, getupT: C.GETUP_T, burnFx: 0, inFire: false, bossSpeed: 0, bossPhase: 0, goal: null,
  });
  if (sp.armorInt) for (const l of R.LOCS) if (f.armor[l].tier > 0 && sp.armorInt[l] != null) { f.armor[l].int = Math.max(0, Math.min(1, +sp.armorInt[l])); if (f.armor[l].int <= 0.02) { f.armor[l].tier = 0; f.armor[l].int = 0; } }
  f.hp = f.maxHp * (sp.hpFrac == null ? 1 : Math.max(0.15, sp.hpFrac));
}
// switch the half-sword grip on or off
function setAlt(f, on) {
  const w = GE.WEAPONS[f.wid]; if (!w.alt && on) return;
  f.alt = !!on; f.moves = GE.buildMoves(f.cls, f.wid, f.alt); f.kind = GE.poseKind(w, f.alt);
  RG.setGrip(f.rag, f.alt ? 0.48 : w.grip, f.alt);
}
// add a fighter mid-match (story waves, reinforcements, boss summons)
function spawnFighter(m, spec, x, z, yaw) {
  const f = makeFighter(m, spec, m.fighters.length); m.fighters.push(f);
  f.x = x; f.z = z; f.yaw = yaw == null ? Math.atan2(-x, -z) : yaw;
  const n = nearestEnemy(m, f); f.target = n ? n.id : -1;
  updateRag(m, f, true); RG.snap(f.rag);
  ev(m, 'spawn', { id: f.id, x, z });
  return f;
}
function spawnPoints(m) {
  const fs = m.fighters, t0 = fs.filter((f) => f.team === 0), t1 = fs.filter((f) => f.team === 1);
  const d = m.arena.shape === 'circle' ? 4.2 : Math.min(4.5, m.arena.hd - 2);
  const place = (list, z, yaw) => list.forEach((f, i) => { const n = list.length; f.x = (i - (n - 1) / 2) * 2.6; f.z = z; f.yaw = yaw; });
  place(t0, -d, 0); place(t1, d, Math.PI);
}
function resetRound(m, first) {
  resetProps(m);
  for (const f of m.fighters) { resetFighter(m, f); if (!first) f.spec.hpFrac = 1; }
  if (!first) for (const f of m.fighters) f.hp = f.maxHp;
  spawnPoints(m);
  for (const f of m.fighters) { f.target = nearestEnemy(m, f) ? nearestEnemy(m, f).id : -1; updateRag(m, f, true); RG.snap(f.rag); f.ai = null; }
  m.phase = 'intro'; m.phaseT = 0; m.rt = 0; m.roundWinner = -1;
  m.events.push({ type: 'round', round: m.round });
}
const alive = (f) => f.state !== 'dead' && f.state !== 'fall';
function enemies(m, f) { return m.fighters.filter((o) => o.team !== f.team && alive(o)); }
function nearestEnemy(m, f) { let b = null, bd = 1e9; for (const o of enemies(m, f)) { const d = Math.hypot(o.x - f.x, o.z - f.z); if (d < bd) { bd = d; b = o; } } return b; }
const byId = (m, id) => m.fighters[id] || null;
const fwd = (f) => [Math.sin(f.yaw), Math.cos(f.yaw)];
const rightOf = (f) => [-Math.cos(f.yaw), Math.sin(f.yaw)];
function inFront(f, o, deg) { const dx = o.x - f.x, dz = o.z - f.z; const a = Math.atan2(dx, dz); return Math.abs(angDiff(f.yaw, a)) <= deg * Math.PI / 180; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function ev(m, type, o) { o = o || {}; o.type = type; m.events.push(o); return o; }
function setState(f, s) { f.state = s; f.st = 0; }

// ---------------------------------------------------------------- step
function step(m, inputs) {
  if (m.over) return;
  if (m.hitstop > 0) {
    m.hitstop -= DT;
    // keep presses made during hit stop in the action buffer
    if (inputs) for (const f of m.fighters) { const i = inputs[f.id]; if (i) for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge', 'grip']) if (i[a]) { f.buf = a; f.bufT = 0.3; } }
    return;
  }
  if (m.slowT > 0) m.slowT -= DT;
  m.t += DT; m.phaseT += DT;
  if (m.phase === 'intro' && m.phaseT >= 1.4) { m.phase = 'fight'; m.phaseT = 0; ev(m, 'fight'); }
  if (m.phase === 'fight') m.rt += DT;
  for (const f of m.fighters) updateFighter(m, f, (inputs && inputs[f.id]) || blankInput());
  separate(m);
  for (const f of m.fighters) { confine(m, f); updateRag(m, f, false); recordTrail(f); }
  updateProps(m);
  roundLogic(m);
}
function recordTrail(f) {
  const p = f.rag.p; f.trail.push([[p[27], p[28], p[29]], [p[48], p[49], p[50]]]); if (f.trail.length > 7) f.trail.shift();
}
function roundLogic(m) {
  if (m.mode === 'story') return; // the story controller (story.js) decides when a mission is won or lost
  if (m.mode === 'training') {
    for (const f of m.fighters) if (f.ctrl === 'dummy' && f.state === 'dead' && f.st > 1.6) { const x = f.x, z = f.z; resetFighter(m, f); f.x = x; f.z = z; f.yaw = Math.PI; updateRag(m, f, true); RG.snap(f.rag); }
    return;
  }
  if (m.phase === 'fight') {
    const t0 = m.fighters.some((f) => f.team === 0 && alive(f)), t1 = m.fighters.some((f) => f.team === 1 && alive(f));
    let w = -1;
    if (!t0 || !t1) w = t0 ? 0 : t1 ? 1 : 1;
    else if (m.roundTime && m.rt >= m.roundTime) { const hp = (t) => m.fighters.filter((f) => f.team === t && alive(f)).reduce((s, f) => s + f.hp / f.maxHp, 0); w = hp(0) >= hp(1) ? 0 : 1; ev(m, 'timeout', { team: w }); }
    if (w >= 0) { m.phase = 'roundEnd'; m.phaseT = 0; m.roundWinner = w; m.score[w]++; ev(m, 'roundEnd', { team: w, score: m.score.slice() }); }
  } else if (m.phase === 'roundEnd' && m.phaseT >= 2.8) {
    if (m.score[m.roundWinner] >= m.winsNeeded) { m.phase = 'over'; m.over = true; m.winner = m.roundWinner; ev(m, 'matchEnd', { team: m.winner }); }
    else { m.round++; resetRound(m, false); }
  }
}

// ---------------------------------------------------------------- fighter update
function isHyper(d) { return d.state === 'attack' && d.move && d.move.hyper != null && d.st >= d.move.hyper * (d.windupEff / d.move.windup) && d.st < d.windupEff; }
function defSnap(def, att, mt) {
  return {
    state: def.state, st: def.st, guard: def.guard, move: def.move ? { kind: def.move.kind, windupEff: def.windupEff } : null, moveDir: def.moveDir, stam: def.stam,
    iframe: def.iframe, facingOk: inFront(def, att, 80), feinted: def.feinted, guardAge: mt != null ? mt - def.stanceAt : 99, perfectWin: def.perfectWin, exhausted: def.exhausted, hyperOn: isHyper(def),
  };
}
const attInfo = (f) => ({ wKg: f.wKg, strRel: f.strRel, cls: f.cls, wTier: f.wTier, weakArm: f.weakArm, exhausted: f.exhausted, dmgMul: f.dmgMul, mass: f.mass });
const defInfo = (d) => ({ wKg: d.wKg, strRel: d.strRel, shield: d.shield, twoHand: d.twoHand, exhausted: d.exhausted });
function updateFighter(m, f, inp) {
  f.st += DT;
  if (f.hurtT > 0) f.hurtT -= DT;
  if (f.chainT > 0) { f.chainT -= DT; if (f.chainT <= 0) f.chain = 0; }
  if (f.state === 'dead' || f.state === 'fall') { if (f.state === 'fall' && f.st > 1.3 && !f.deathHow) killF(m, f, null, 'fall'); return; }
  R.regenStam(f, DT);
  // fire and mud
  const ar = m.arena;
  f.inFire = !!inZones(ar.fires, f.x, f.z, -0.1) && f.state !== 'thrown';
  if (f.inFire) {
    f.hp -= C.FIRE_DPS * DT; f.burnFx += DT; f.lastHitBy = f.thrownBy != null && f.thrownBy >= 0 && f.st < 3 ? f.thrownBy : f.lastHitBy;
    if (f.burnFx > 0.25) { f.burnFx = 0; const p = RG.pt(f.rag, RP.CHEST); ev(m, 'burn', { id: f.id, x: p[0], y: p[1] - 0.4, z: p[2] }); }
    if (f.hp <= 0) { killF(m, f, byId(m, f.lastHitBy), 'fire', 'torso'); return; }
  }
  f.mudK = inZones(ar.mud, f.x, f.z, 0) ? 0.78 : 1;
  if (f.bleed > 0) {
    f.hp -= f.bleed * DT; f.bleed = Math.max(0, f.bleed - 0.22 * DT); f.bleedFx += DT;
    if (f.bleedFx > 0.3) { f.bleedFx = 0; const p = RG.pt(f.rag, RP.CHEST); ev(m, 'drip', { id: f.id, x: p[0], y: p[1], z: p[2] }); }
    if (f.hp <= 0) { killF(m, f, byId(m, f.lastHitBy), 'bleed'); return; }
  }
  const fighting = m.phase === 'fight' || m.mode === 'training';
  // target and lock
  const tg = inp.target >= 0 ? byId(m, inp.target) : null;
  if (tg && tg.team !== f.team && alive(tg)) f.target = tg.id;
  let T = byId(m, f.target);
  if (!T || !alive(T)) { const n = nearestEnemy(m, f); f.target = n ? n.id : -1; T = n; }
  f.lock = !!inp.lock && !!T;
  f.sprint = !!inp.sprint && (Math.abs(inp.mx) + Math.abs(inp.mz) > 0.2) && !f.exhausted && f.state === 'idle';
  const st0 = f.stance;
  if (f.lock) f.stance = inp.stance | 0;
  else f.stance = 1;
  if (f.stance !== st0) f.stanceAt = m.t;
  f.guard = (f.lock && !f.sprint && (f.state === 'idle' || f.state === 'blockstun' || f.state === 'gbHold')) ? f.stance : -1;
  f.iframe = f.state === 'dodge' && f.st >= C.DODGE_IFR0 && f.st <= C.DODGE_IFR1;
  // actions (buffered for 0.3 s)
  if (fighting) {
    for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge', 'grip']) if (inp[a]) { f.buf = a; f.bufT = 0.3; }
    if (inp.emote && f.state === 'idle' && !f.sprint) startEmote(m, f, inp.emote | 0);
    if (f.bufT > 0) { f.bufT -= DT; if (f.buf && tryAction(m, f, f.buf, inp, T)) { f.buf = null; f.bufT = 0; } } else f.buf = null;
  }
  if (f.state === 'attack') f.travel += Math.abs(inp.mt || 0);
  // state machines
  let wantV = [0, 0], turnRate = 12;
  switch (f.state) {
    case 'idle': case 'blockstun': {
      if (f.state === 'blockstun' && f.st >= f.stunT) setState(f, 'idle');
      const sp = (f.sprint ? 5.4 : f.lock ? 2.45 : 3.3) * R.moveSpeed(f) * f.mudK * (fighting || m.phase === 'roundEnd' ? 1 : 0);
      wantV = [inp.mx * sp, inp.mz * sp];
      if (f.state === 'blockstun') wantV = [wantV[0] * 0.3, wantV[1] * 0.3];
      break;
    }
    case 'attack': {
      const mv = f.move;
      if (f.st < f.windupEff) {
        turnRate = mv.kind === 'light' ? 7 : 4.5;
        if (mv.lunge && T) { const d = dist(f, T); if (d > 0.95) { const s = mv.lunge / f.windupEff; const [fx, fz] = fwd(f); wantV = [fx * s, fz * s]; } }
        if (!f.whooshed && f.st >= f.windupEff - 0.13) { f.whooshed = true; ev(m, 'whoosh', { id: f.id, heavy: mv.kind === 'heavy', power: R.clampPower(f.ctrl === 'player' || f.ctrl === 'remote' ? R.powerFromMouse(f.travel, f.sprintAtk) : f.power) }); }
      } else {
        turnRate = 1.5;
        if (!f.hitDone) { f.hitDone = true; impact(m, f, T); if (f.state !== 'attack') break; }
        if (f.st >= f.windupEff + f.recoverEff) { setState(f, 'idle'); f.move = null; f.partner = -1; f.freeHit = false; }
      }
      break;
    }
    case 'recoil': { turnRate = 2; if (f.st >= f.stunT) { setState(f, 'idle'); f.recoilMove = null; } break; }
    case 'emote': { turnRate = 3; wantV = [inp.mx * 0.6, inp.mz * 0.6]; if (f.st >= (f.emoteId >= 4 ? 2.1 : 1.6)) { setState(f, 'idle'); f.emoteId = 0; } break; }
    case 'regrip': { turnRate = 6; if (f.st >= 0.28) { setAlt(f, !f.alt); setState(f, 'idle'); ev(m, 'grip', { id: f.id, alt: f.alt }); } break; }
    case 'stagger': case 'parried': {
      turnRate = 2;
      const k = Math.max(0, 1 - f.st / Math.max(0.1, f.stunT)); wantV = [f.throwVx * k, f.throwVz * k];
      if (f.st >= f.stunT) setState(f, 'idle');
      break;
    }
    case 'dodge': {
      turnRate = 6;
      const k = 1 - f.st / C.DODGE_T; const sp = (C.DODGE_DIST / C.DODGE_T) * 2 * Math.max(0, k) * (f.limp ? 0.7 : 1);
      wantV = [f.dodgeX * sp, f.dodgeZ * sp];
      if (f.st >= C.DODGE_T) setState(f, 'idle');
      break;
    }
    case 'gb': {
      const [fx, fz] = fwd(f); wantV = [fx * 4, fz * 4];
      if (f.st >= C.GB_STARTUP) gbConnect(m, f, T);
      break;
    }
    case 'gbMiss': if (f.st >= 0.4) setState(f, 'idle'); break;
    case 'gbHold': {
      turnRate = 0;
      const v = byId(m, f.partner);
      if (!v || v.state !== 'gbHeld' || v.partner !== f.id) { setState(f, 'idle'); break; }
      const [fx, fz] = fwd(f); v.x = f.x + fx * 0.78; v.z = f.z + fz * 0.78; v.yaw = f.yaw + Math.PI;
      if (f.st >= C.GB_HOLD) throwF(m, f, v, fwd(f));
      break;
    }
    case 'gbHeld': {
      turnRate = 0;
      const a = byId(m, f.partner);
      if (!a || (a.state !== 'gbHold' && !(a.state === 'attack' && a.partner === f.id))) { setState(f, 'idle'); f.partner = -1; break; }
      if (a.state === 'attack') { const [fx, fz] = fwd(a); f.x = a.x + fx * 0.85; f.z = a.z + fz * 0.85; if (a.st > a.windupEff + 0.05 || f.st > 1.6) { setState(f, 'idle'); f.partner = -1; } }
      break;
    }
    case 'thrown': {
      turnRate = 0;
      const k = Math.max(0, 1 - f.st / C.THROW_T); wantV = [f.throwVx * k, f.throwVz * k];
      f.vx = wantV[0]; f.vz = wantV[1];
      if (f.st >= C.THROW_T) { if (f.exhausted) knockDown(m, f, null); else { setState(f, 'stagger'); f.stunT = 0.45; f.throwVx = f.throwVz = 0; } }
      break;
    }
    case 'down': {
      turnRate = 0; const p = RG.pt(f.rag, RP.PELVIS); f.x = p[0]; f.z = p[2];
      if (f.st >= C.DOWN_T * (f.boss ? 0.75 : 1)) { setState(f, 'getup'); ev(m, 'getup', { id: f.id, v: f.getupVar }); }
      break;
    }
    case 'getup': turnRate = 3; if (f.st >= f.getupT) setState(f, 'idle'); break;
    case 'exec': {
      turnRate = 0; const v = byId(m, f.partner);
      if (v && v.state === 'execVictim') { const [fx, fz] = fwd(f); const d = v.execDown ? 0.75 : 0.95; v.x = f.x + fx * d; v.z = f.z + fz * d; }
      if (!f.hitDone && f.st >= 0.82) { f.hitDone = true; execHit(m, f, v); }
      if (f.st >= C.EXEC_T) { setState(f, 'idle'); f.partner = -1; f.move = null; }
      break;
    }
    case 'execVictim': turnRate = 0; if (f.st > C.EXEC_T + 0.3) setState(f, 'idle'); break;
  }
  // facing
  if (turnRate > 0) {
    if (f.lock && T && f.state !== 'down') f.yaw = turnTo(f.yaw, Math.atan2(T.x - f.x, T.z - f.z), turnRate * DT);
    else if (Math.hypot(wantV[0], wantV[1]) > 0.3 && f.state === 'idle') f.yaw = turnTo(f.yaw, Math.atan2(wantV[0], wantV[1]), 10 * DT);
  }
  // velocity
  if (f.state !== 'thrown' && f.state !== 'down' && f.state !== 'gbHeld' && f.state !== 'execVictim') {
    const acc = f.state === 'dodge' || f.state === 'gb' ? 1 : Math.min(1, 12 * DT);
    f.vx += (wantV[0] - f.vx) * acc; f.vz += (wantV[1] - f.vz) * acc;
    f.x += f.vx * DT; f.z += f.vz * DT;
  } else if (f.state === 'thrown') { f.x += f.vx * DT; f.z += f.vz * DT; }
  else { f.vx = f.vz = 0; }
  // walk cycle
  const sp = Math.hypot(f.vx, f.vz);
  f.walkAmt += (Math.min(1.6, sp / 2.4) - f.walkAmt) * Math.min(1, 10 * DT);
  f.walkPh += sp * DT * 4.0;
  if (sp > 0.05) { const [fx, fz] = fwd(f), [rx, rz] = rightOf(f); f.mf = (f.vx * fx + f.vz * fz) / sp; f.mr = (f.vx * rx + f.vz * rz) / sp; }
}
function tryAction(m, f, a, inp, T) {
  const s = f.state;
  if (s === 'idle') {
    if (a === 'light' || a === 'heavy') {
      let key = a;
      if (a === 'light' && f.chain >= 1 && f.chainT > 0) key = 'light2';
      if (a === 'heavy' && f.chain >= 1 && f.chainT > 0) key = 'finisher';
      startAttack(m, f, key, T); return true;
    }
    if (a === 'gb') { const v = execTarget(m, f); if (v) { startExec(m, f, v); return true; } startGB(m, f); return true; }
    if (a === 'dodge') { startDodge(m, f, inp); return true; }
    if (a === 'grip') { if (GE.WEAPONS[f.wid].alt) { setState(f, 'regrip'); return true; } return true; }
    if (a === 'feint') return true;
    return false;
  }
  if (s === 'emote' && f.st > 0.15 && a !== 'feint' && a !== 'grip') { setState(f, 'idle'); f.emoteId = 0; return tryAction(m, f, a, inp, T); }
  if (s === 'attack') {
    const mv = f.move, inWind = f.st < f.windupEff;
    if (inWind && mv.kind === 'heavy' && mv.feintBy > 0 && f.st < mv.feintBy * (f.windupEff / mv.windup)) {
      if (a === 'feint' || a === 'gb') {
        R.spendStam(f, C.FEINT_STAM); f.stam = Math.min(C.STAM_MAX, f.stam + mv.stam * 0.5);
        ev(m, 'feint', { id: f.id }); f.feinted = true; setState(f, 'idle'); f.move = null;
        if (a === 'gb') startGB(m, f);
        return true;
      }
    }
    if (!inWind) {
      const r = (f.st - f.windupEff) / f.recoverEff;
      if ((a === 'light' || a === 'heavy') && r >= 0.4 && f.chain >= 1 && f.chain < 3 && f.lastResult !== 'parried') {
        const key = a === 'light' ? 'light2' : 'finisher'; startAttack(m, f, key, T); return true;
      }
      if (a === 'dodge' && r >= 0.5) { startDodge(m, f, inp); return true; }
    }
    return false;
  }
  if (s === 'dodge' && f.st > 0.07 && f.st < C.DODGE_T - 0.04) {
    if (a === 'light') { startAttack(m, f, 'dodgeLight', T); return true; }
    if (a === 'heavy') { startAttack(m, f, 'special', T); return true; }
    return false;
  }
  if (s === 'gbHold' && f.st > C.GB_COUNTER_WIN) {
    const v = byId(m, f.partner);
    if (a === 'light' || a === 'heavy') { startAttack(m, f, a, T); f.partner = v ? v.id : -1; f.freeHit = true; return true; }
    if (a === 'gb' && v && v.hp <= 25 && Math.hypot(inp.mx, inp.mz) < 0.3) { startExec(m, f, v); return true; }
    if (a === 'gb' && v) {
      let d = fwd(f); const mag = Math.hypot(inp.mx, inp.mz); if (mag > 0.3) d = [inp.mx / mag, inp.mz / mag];
      throwF(m, f, v, d); return true;
    }
    return false;
  }
  if (s === 'gbHeld' && a === 'gb') {
    if (f.st <= C.GB_COUNTER_WIN) {
      const att = byId(m, f.partner); setState(f, 'idle'); f.partner = -1; f.stats.gbs++;
      if (att) { setState(att, 'stagger'); att.stunT = 0.45; const [fx, fz] = fwd(att); att.throwVx = -fx * 2; att.throwVz = -fz * 2; att.partner = -1; }
      ev(m, 'gbCounter', { id: f.id, att: att ? att.id : -1 }); return true;
    }
    return true; // too late, eat the input
  }
  return false;
}
function startEmote(m, f, id) {
  if (id < 1 || id >= EMOTES.length) return;
  setState(f, 'emote'); f.emoteId = id; f.move = null; ev(m, 'emote', { id: f.id, e: EMOTES[id] });
}
function startAttack(m, f, key, T) {
  const mv = f.moves[key];
  const dir = mv.dirs ? mv.dirs[0] : f.stance;
  const tm = R.moveTiming(f, mv);
  R.spendStam(f, mv.stam);
  f.move = mv; f.moveKey = key; f.moveDir = dir; f.windupEff = tm.windup; f.recoverEff = tm.recover; setState(f, 'attack');
  f.hitDone = false; f.whooshed = false; f.travel = 0; f.feinted = false; f.atkId = ++m.atkSeq; f.freeHit = false; f.sprintAtk = f.sprint; f.lastResult = '';
  if (key === 'light' || key === 'light2' || key === 'dodgeLight') { f.chain = Math.min(3, f.chain + 1); f.chainT = tm.windup + tm.recover + 0.35; }
  else { f.chain = 0; f.chainT = 0; }
  if (f.ctrl === 'bot' || f.ctrl === 'dummy') f.power = R.clampPower(f.botPower || 1);
  f.lastAtkKind = mv.kind;
  ev(m, 'attack', { id: f.id, key, dir, kind: mv.kind, unblockable: !!mv.unblockable });
}
function targetsFor(m, f, mv, T) {
  const reach = mv.reach + 0.45, list = [];
  for (const o of enemies(m, f)) {
    if (o.state === 'down' && mv.kind === 'shove') continue;
    const d = dist(f, o); if (d > reach) continue;
    if (!inFront(f, o, mv.arc)) continue;
    list.push(o);
  }
  if (mv.cleave) return list;
  if (T && list.includes(T)) return [T];
  list.sort((a, b) => dist(f, a) - dist(f, b));
  return list.slice(0, 1);
}
// Did the attacking weapon's swing (its last few frames) physically meet the defender's shield, blade or second weapon?
function contactWith(f, d) {
  if (f.trail.length < 3 || !alive(d) || d.state === 'down') return { contact: '', pt: null };
  const tr = f.trail.slice(-6);
  if (d.shield) { const c = RG.pt(d.rag, RP.HANDL), n = RG.v.sub(RG.pt(d.rag, RP.TIPL), c); const r = RG.sweepDisk(tr, c, n, d.shield.r); if (r.hit) return { contact: 'shield', pt: r.pt }; }
  const h = RG.pt(d.rag, RP.HANDR), tp = RG.pt(d.rag, RP.TIP);
  const base = RG.v.lerp(h, tp, d.twoHand ? 0.05 : 0.12);
  let r = RG.sweepSeg(tr, base, tp, 0.075); if (r.hit) return { contact: 'blade', pt: r.pt };
  if (d.dual) { r = RG.sweepSeg(tr, RG.pt(d.rag, RP.HANDL), RG.pt(d.rag, RP.TIPL), 0.075); if (r.hit) return { contact: 'blade', pt: r.pt }; }
  return { contact: '', pt: null };
}
function recoil(m, f, t) { if (!alive(f) || f.state === 'down') return; f.recoilMove = f.move; f.recoilDir = f.moveDir; setState(f, 'recoil'); f.stunT = t; f.move = null; f.chain = 0; f.chainT = 0; f.partner = -1;
  const [fx, fz] = fwd(f); RG.impulse(f.rag, RP.TIP, -fx * 3, 1.2, -fz * 3, DT); RG.impulse(f.rag, RP.HANDR, -fx * 1.2, 0.4, -fz * 1.2, DT); }
function impact(m, f, T) {
  const mv = f.move, dir = f.moveDir;
  if (f.ctrl === 'player' || f.ctrl === 'remote') f.power = R.powerFromMouse(f.travel, f.sprintAtk);
  const power = mv.kind === 'shove' ? 1 : R.clampPower(f.power);
  const list = targetsFor(m, f, mv, T);
  if (!list.length) { f.lastResult = 'whiff'; ev(m, 'whiff', { id: f.id }); return; }
  for (const d of list) {
    const ct = mv.kind === 'shove' ? { contact: '', pt: null } : contactWith(f, d);
    const out = R.resolveAttack(defSnap(d, f, m.t), mv, dir, ct);
    f.lastResult = out;
    if (out === 'none') continue;
    if (out === 'dodge') { ev(m, 'dodged', { id: d.id, att: f.id }); continue; }
    const mp = midpoint(f, d), cp = ct.pt || [mp[0], 1.3, mp[1]];
    if (out === 'parry') {
      d.stats.parries++;
      setState(f, 'parried'); f.stunT = mv.kind === 'heavy' ? 0.8 : 0.6; f.throwVx = 0; f.throwVz = 0; f.chain = 0;
      R.spendStam(f, C.PARRIED_STAM);
      setState(d, 'idle'); d.move = null; d.stam = Math.min(d.stamMax, d.stam + C.PARRY_GAIN + 10);
      ev(m, 'parry', { id: d.id, att: f.id, x: cp[0], y: Math.max(1.0, cp[1]), z: cp[2] }); m.hitstop = Math.max(m.hitstop, 0.11);
      return;
    }
    if (out === 'clash') {
      R.spendStam(f, 6); R.spendStam(d, 6); recoil(m, f, C.CLASH_STUN); recoil(m, d, C.CLASH_STUN);
      ev(m, 'clash', { id: d.id, att: f.id, x: cp[0], y: cp[1], z: cp[2] }); m.hitstop = Math.max(m.hitstop, 0.1);
      return;
    }
    if (out === 'deflect') {
      d.stats.blocks++; d.stats.parries++;
      d.stam = Math.min(d.stamMax, d.stam + 6); setState(d, 'blockstun'); d.stunT = 0.1;
      R.spendStam(f, mv.kind === 'heavy' ? 12 : 8); recoil(m, f, C.DEFLECT_STUN);
      ev(m, 'deflect', { id: d.id, att: f.id, x: cp[0], y: cp[1], z: cp[2], shield: ct.contact === 'shield' }); m.hitstop = Math.max(m.hitstop, 0.1);
      return;
    }
    if (out === 'block') {
      const est = R.computeDamage(attInfo(f), { armor: {} }, mv, 'torso', power).dmg;
      const bo = R.blockOutcome(attInfo(f), defInfo(d), mv, power, est);
      const wasEx = d.exhausted;
      R.spendStam(d, bo.stam);
      if (d.exhausted && !wasEx) {
        // guard broken: the blocker ran dry on this block, the hit comes through
        ev(m, 'guardBroken', { id: d.id, att: f.id, x: cp[0], y: cp[1], z: cp[2] });
        landHit(m, f, d, mv, dir, power * 0.75, true);
        continue;
      }
      d.stats.blocks++;
      setState(d, 'blockstun'); d.stunT = bo.stun;
      if (bo.chip > 0.3) { d.hp -= bo.chip; f.stats.dmg += bo.chip; d.lastHitBy = f.id; if (d.hp <= 0) { killF(m, d, f, 'hit'); } }
      f.chain = 0; f.chainT = 0;
      const [fx, fz] = fwd(f); RG.impulse(d.rag, d.shield ? RP.HANDL : RP.HANDR, fx * (1.5 + bo.chipF * 6), 0.2, fz * (1.5 + bo.chipF * 6), DT); RG.impulse(d.rag, RP.CHEST, fx * 0.6 / Math.max(0.6, bo.ratio), 0, fz * 0.6 / Math.max(0.6, bo.ratio), DT);
      if (bo.recoil) recoil(m, f, bo.recoil); else if (mv.kind === 'light') f.recoverEff += 0.12;
      ev(m, 'block', { id: d.id, att: f.id, heavy: mv.kind === 'heavy', x: cp[0], y: cp[1], z: cp[2], shield: ct.contact === 'shield' || (!!d.shield && !ct.contact), physical: !!ct.contact, weak: bo.weak, chip: Math.round(bo.chip * 10) / 10, ratio: Math.round(bo.ratio * 100) / 100 });
      m.hitstop = Math.max(m.hitstop, mv.kind === 'heavy' ? 0.08 : 0.05);
      continue;
    }
    // hit or guard crush
    if (mv.kind === 'shove') { shove(m, f, d, mv); continue; }
    landHit(m, f, d, mv, dir, power, out === 'crush');
  }
}
function midpoint(a, b) { return [(a.x + b.x) / 2, (a.z + b.z) / 2]; }
function landHit(m, f, d, mv, dir, power, crush) {
  // where did it land: the body part of the defender closest to the blade right now
  const hand = RG.pt(f.rag, RP.HANDR), tip = RG.pt(f.rag, RP.TIP);
  let loc;
  if (mv.lowSides && dir !== 1) loc = m.rand() < 0.8 ? 'legs' : 'torso';
  else if (d.state === 'down') loc = m.rand() < 0.6 ? 'torso' : 'legs';
  else { const c = RG.closestPart(d.rag, hand, tip); loc = c.dist < 0.55 ? c.part : R.pickLoc(R.locWeights(mv, dir), m.rand()); }
  const res = R.computeDamage(attInfo(f), d, mv, loc, power);
  if (d.state === 'down') res.dmg *= 0.6;
  const hadPiece = d.armor[loc] && d.armor[loc].tier > 0;
  const killed = R.applyDamage(d, res);
  d.lastHitBy = f.id; f.stats.dmg += res.dmg; f.stats.hits++; d.stats.taken += res.dmg;
  const pIdx = loc === 'head' ? RP.HEAD : loc === 'arms' ? (dir === 2 ? RP.ELBL : RP.ELBR) : loc === 'legs' ? (m.rand() < 0.5 ? RP.KNEEL : RP.KNEER) : RP.CHEST;
  const hp = RG.pt(d.rag, pIdx);
  if (hadPiece && res.pieceOff) ev(m, 'armorOff', { id: d.id, loc, x: hp[0], y: hp[1], z: hp[2], vx: d.x - f.x, vz: d.z - f.z });
  else if (hadPiece) ev(m, 'armorDent', { id: d.id, loc, int: d.armor[loc].int });
  const heavy = mv.kind === 'heavy';
  ev(m, 'hit', { id: d.id, att: f.id, loc, dmg: Math.round(res.dmg * 10) / 10, heavy, blunt: !!mv.blunt, power, armored: hadPiece, x: hp[0], y: hp[1], z: hp[2], bleed: res.bleed > 0, free: !!f.freeHit });
  // ragdoll reaction: kick the hit point along the swing
  const [fx, fz] = fwd(f), [rx, rz] = rightOf(f);
  const side = dir === 2 ? -1 : dir === 0 ? 1 : 0;
  const mr = Math.sqrt(Math.max(0.5, Math.min(2, (f.wKg * 18 + f.mass * 0.4) / (d.mass * 0.9))));
  const mag = (heavy ? 4.2 : 2.4) * power * mr;
  RG.impulse(d.rag, pIdx, (fx * 0.8 + rx * side * 0.7) * mag, (dir === 1 ? -0.6 : 0.1) * mag, (fz * 0.8 + rz * side * 0.7) * mag, DT);
  d.hurtT = 0.35; d.hurtLoc = loc;
  if (killed) { killF(m, d, f, heavy ? 'finisher' : 'hit', loc); return; }
  const hyper = isHyper(d);
  if (R.knocksDown(d, mv, loc, power, false, attInfo(f))) { knockDown(m, d, f); return; }
  if (hyper && !crush) { ev(m, 'hyper', { id: d.id }); return; }
  if (d.state === 'execVictim' || d.state === 'down' || d.state === 'getup') return;
  d.partner = -1;
  setState(d, 'stagger'); d.stunT = (heavy ? 0.55 : 0.32) + (loc === 'head' && mv.blunt ? 0.25 : 0) + (crush ? 0.3 : 0); d.move = null;
  const kb = (heavy ? 1.6 : 0.8) * mr; d.throwVx = fx * kb; d.throwVz = fz * kb;
  if (heavy) m.hitstop = Math.max(m.hitstop, 0.1); else m.hitstop = Math.max(m.hitstop, 0.06);
}
function shove(m, f, d, mv) {
  R.spendStam(d, C.SHOVE_STAM); d.hp -= mv.dmg; d.lastHitBy = f.id; f.stats.hits++;
  const [fx, fz] = fwd(f);
  const p = RG.pt(d.rag, RP.CHEST); ev(m, 'shove', { id: d.id, att: f.id, x: p[0], y: p[1], z: p[2] });
  RG.impulse(d.rag, RP.CHEST, fx * 4, 0.5, fz * 4, DT);
  if (d.hp <= 0) { killF(m, d, f, 'hit'); return; }
  if (mv.hookTrip) {
    if (f.mass >= d.mass * 0.95 || d.exhausted) { knockDown(m, d, f); d.throwVx = d.throwVz = 0; ev(m, 'trip', { id: d.id, att: f.id }); return; }
    setState(d, 'stagger'); d.move = null; d.stunT = 0.5; d.throwVx = -fx * 1.2; d.throwVz = -fz * 1.2; d.partner = -1; return;
  }
  const mk = Math.max(0.55, Math.min(1.5, Math.pow(f.mass / d.mass, 0.6)));
  setState(d, 'thrown'); d.move = null; const sp = (mv.push / C.THROW_T) * 2 * mk; d.throwVx = fx * sp; d.throwVz = fz * sp; d.partner = -1; d.thrownBy = f.id;
}
function startGB(m, f) { R.spendStam(f, C.GB_STAM); setState(f, 'gb'); ev(m, 'gbStart', { id: f.id }); }
function gbConnect(m, f, T) {
  let v = null;
  for (const o of enemies(m, f)) { if (dist(f, o) <= C.GB_RANGE && inFront(f, o, 60)) { if (!v || o === T || dist(f, o) < dist(f, v)) v = o; } }
  if (!v) { setState(f, 'gbMiss'); ev(m, 'whiff', { id: f.id }); return; }
  const r = R.resolveGB(defSnap(v, f));
  if (r === 'grab') {
    setState(f, 'gbHold'); f.partner = v.id; setState(v, 'gbHeld'); v.partner = f.id; v.move = null; f.stats.gbs++;
    f.yaw = Math.atan2(v.x - f.x, v.z - f.z);
    ev(m, 'gb', { id: v.id, att: f.id });
  } else if (r === 'bounce') { setState(f, 'stagger'); f.stunT = 0.35; f.throwVx = f.throwVz = 0; ev(m, 'gbBounce', { id: f.id }); }
  else { setState(f, 'gbMiss'); ev(m, 'whiff', { id: f.id }); }
}
function throwF(m, f, v, d) {
  setState(f, 'idle'); f.partner = -1;
  const k = Math.max(0.65, Math.min(1.25, Math.sqrt(f.strRel * 95 / v.mass)));
  setState(v, 'thrown'); v.partner = -1; v.thrownBy = f.id; v.throwVx = d[0] * C.THROW_SPEED * k; v.throwVz = d[1] * C.THROW_SPEED * k; v.vx = v.throwVx; v.vz = v.throwVz;
  R.spendStam(v, 10);
  ev(m, 'throw', { id: v.id, att: f.id });
}
function startDodge(m, f, inp) {
  R.spendStam(f, C.DODGE_STAM);
  let dx = inp.mx, dz = inp.mz; const mag = Math.hypot(dx, dz);
  if (mag < 0.3) { const [fx, fz] = fwd(f); dx = -fx; dz = -fz; } else { dx /= mag; dz /= mag; }
  f.dodgeX = dx; f.dodgeZ = dz; setState(f, 'dodge'); f.move = null;
  ev(m, 'dodge', { id: f.id, x: f.x, z: f.z });
}
function knockDown(m, d, by) {
  setState(d, 'down'); d.move = null; d.downYaw = d.yaw; d.partner = -1; d.emoteId = 0;
  d.getupVar = Math.floor(m.rand() * 3); d.getupT = C.GETUP_T * Math.max(0.85, Math.min(1.3, Math.sqrt(d.mass / 95)));
  const [fx, fz] = by ? fwd(by) : [-Math.sin(d.yaw), -Math.cos(d.yaw)];
  RG.impulse(d.rag, RP.CHEST, fx * 3.5, 1.5, fz * 3.5, DT); RG.impulse(d.rag, RP.HEAD, fx * 3, 1, fz * 3, DT);
  ev(m, 'down', { id: d.id, x: d.x, z: d.z });
}
function execTarget(m, f) {
  for (const o of enemies(m, f)) {
    if (dist(f, o) > C.EXEC_RANGE) continue;
    if (o.execImmune > m.t) continue;
    if (o.state === 'down' && o.st > 0.25) return o;
    if (o.state === 'gbHeld' && o.partner === f.id && o.hp <= 25) return o;
  }
  return null;
}
function startExec(m, f, v) {
  const wasHeld = v.state === 'gbHeld';
  setState(f, 'exec'); f.partner = v.id; f.hitDone = false; f.move = execMove(f); f.moveDir = 1;
  f.yaw = Math.atan2(v.x - f.x, v.z - f.z);
  v.execDown = !wasHeld; setState(v, 'execVictim'); v.partner = f.id; v.move = null; if (!wasHeld) v.downYaw = v.yaw;
  ev(m, 'execStart', { id: v.id, att: f.id });
  m.slowT = Math.max(m.slowT, 1.2);
}
const execMove = (f) => ({ name: 'Finisher', kind: 'heavy', exec: true, style: R.CLASSES[f.cls].exec || 'overhead' });
function execHit(m, f, v) {
  if (!v || v.state !== 'execVictim') return;
  const p = RG.pt(v.rag, RP.CHEST);
  if (v.hp <= C.EXEC_HP) { v.hp = 0; killF(m, v, f, 'exec', 'torso'); ev(m, 'hit', { id: v.id, att: f.id, loc: 'torso', dmg: 99, heavy: true, power: 1.3, x: p[0], y: p[1], z: p[2], bleed: true, exec: true }); }
  else { v.hp -= 30; f.stats.dmg += 30; ev(m, 'hit', { id: v.id, att: f.id, loc: 'torso', dmg: 30, heavy: true, power: 1.2, x: p[0], y: p[1], z: p[2], bleed: true }); v.bleed = Math.min(4, v.bleed + 1); knockDown(m, v, f); v.execImmune = m.t + 4; }
  m.hitstop = Math.max(m.hitstop, 0.12);
}
function killF(m, f, by, how, loc) {
  if (f.state === 'dead') return;
  const wasFall = f.state === 'fall';
  setState(f, wasFall ? 'fall' : 'dead'); f.hp = 0; f.move = null; f.partner = -1; f.deathHow = how; f.downYaw = f.yaw;
  if (wasFall) f.state = 'fall';
  if (by && by !== f) by.stats.kills++;
  ev(m, 'death', { id: f.id, by: by ? by.id : -1, how, loc: loc || '' });
  if (how === 'finisher' || how === 'exec' || how === 'spikes' || how === 'fire') m.slowT = Math.max(m.slowT, 1.0);
  if (how !== 'fall') { const [fx, fz] = by ? fwd(by) : [0, 0]; RG.impulse(f.rag, RP.CHEST, fx * 3, 1, fz * 3, DT); }
}
// ---------------------------------------------------------------- bounds, hazards, separation
function separate(m) {
  const fs = m.fighters;
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j];
    if (!alive(a) || !alive(b) || a.state === 'down' || b.state === 'down') continue;
    if (a.partner === b.id || b.partner === a.id) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, min = 0.78;
    if (d < min) { const ka = b.mass / (a.mass + b.mass), push = (min - d); a.x -= dx / d * push * ka; a.z -= dz / d * push * ka; b.x += dx / d * push * (1 - ka); b.z += dz / d * push * (1 - ka); }
  }
}
// pillars, trees, wells: push out; flying into one is like hitting a wall
function obstacleHit(m, f) {
  const obs = m.arena.obstacles; if (!obs) return;
  for (const o of obs) {
    let dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz); const min = o.r + 0.35;
    if (d >= min) continue;
    if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
    f.x = o.x + dx / d * min; f.z = o.z + dz / d * min;
    if (f.state === 'thrown' && Math.hypot(f.vx, f.vz) > 2.5) { ev(m, 'wall', { id: f.id, x: f.x, z: f.z }); if (f.exhausted) knockDown(m, f, null); else { setState(f, 'stagger'); f.stunT = C.WALL_SPLAT_T; f.throwVx = f.throwVz = 0; f.vx = f.vz = 0; } }
  }
}
// barrels, crates, hay and logs: fighters push them, thrown bodies send them flying, crates break
function updateProps(m) {
  const ar = m.arena;
  for (const p of m.props) {
    if (p.broken) continue;
    for (const f of m.fighters) {
      if (f.state === 'dead' && f.st > 1) continue;
      const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1e-4, min = p.r + 0.32;
      if (d >= min) continue;
      const sp = Math.hypot(f.vx, f.vz);
      if ((f.state === 'thrown' && sp > 3) && p.type === 'crate') { p.broken = true; ev(m, 'propBreak', { pid: p.id, type: p.type, x: p.x, z: p.z }); f.hp -= 4; break; }
      const nx = dx / d, nz = dz / d, over = min - d, k = f.mass / (f.mass + p.kg);
      p.x += nx * over * k; p.z += nz * over * k; f.x -= nx * over * (1 - k); f.z -= nz * over * (1 - k);
      const push = Math.max(0, f.vx * nx + f.vz * nz) * (f.state === 'thrown' ? 1.4 : 0.9) * k;
      p.vx += nx * push; p.vz += nz * push;
      if (f.state === 'thrown' && sp > 3) ev(m, 'propHit', { pid: p.id, type: p.type, x: p.x, z: p.z });
    }
    const fr = p.type === 'barrel' || p.type === 'log' ? 1.6 : 4; const sp = Math.hypot(p.vx, p.vz);
    if (sp > 0) { const ns = Math.max(0, sp - fr * DT); p.vx *= ns / sp; p.vz *= ns / sp; }
    p.x += p.vx * DT; p.z += p.vz * DT; p.roll += sp * DT / p.r; if (sp > 0.05) p.rot = Math.atan2(p.vx, p.vz);
    const o = outside(ar, p.x, p.z, p.r);
    if (o.d > 0) { if (hazardAt(ar, p.x, p.z) === 'ledge' && o.d > 0.5) { p.broken = true; ev(m, 'propFall', { pid: p.id }); continue; } p.x += o.nx * o.d; p.z += o.nz * o.d; const vn = p.vx * o.nx + p.vz * o.nz; if (vn < 0) { p.vx -= 1.5 * vn * o.nx; p.vz -= 1.5 * vn * o.nz; } }
    if (ar.obstacles) for (const ob of ar.obstacles) { const dx = p.x - ob.x, dz = p.z - ob.z, d = Math.hypot(dx, dz) || 1e-4, min = ob.r + p.r; if (d < min) { p.x = ob.x + dx / d * min; p.z = ob.z + dz / d * min; p.vx *= -0.4; p.vz *= -0.4; } }
  }
  for (let i = 0; i < m.props.length; i++) for (let j = i + 1; j < m.props.length; j++) {
    const a = m.props[i], b = m.props[j]; if (a.broken || b.broken) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, min = a.r + b.r; if (d >= min) continue;
    const push = (min - d) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push;
  }
}
function confine(m, f) {
  if (f.state === 'fall') { f.x += f.vx * DT; f.z += f.vz * DT; return; }
  if (f.state === 'dead') return;
  obstacleHit(m, f);
  if (f.state === 'thrown' && !f.fireHit && inZones(m.arena.fires, f.x, f.z, -0.2)) { f.fireHit = true; f.hp -= 12; const p = RG.pt(f.rag, RP.CHEST); ev(m, 'burn', { id: f.id, x: p[0], y: p[1], z: p[2], big: true }); if (f.hp <= 0) { killF(m, f, byId(m, f.thrownBy), 'fire', 'torso'); return; } }
  if (f.state !== 'thrown') f.fireHit = false;
  const ar = m.arena, pad = 0.4;
  const o = outside(ar, f.x, f.z, pad);
  if (o.d <= 0) return;
  const hz = hazardAt(ar, f.x, f.z);
  const flying = f.state === 'thrown';
  if (hz === 'ledge' && (flying || f.state === 'down')) {
    if (o.d > 0.45) { setState(f, 'fall'); f.deathHow = ''; f.vx = f.vx || o.nx * -3; f.vz = f.vz || o.nz * -3; f.vx *= 0.6; f.vz *= 0.6; ev(m, 'fall', { id: f.id, by: f.thrownBy == null ? -1 : f.thrownBy }); f.lastHitBy = f.thrownBy == null ? f.lastHitBy : f.thrownBy; }
    return;
  }
  f.x += o.nx * o.d; f.z += o.nz * o.d;
  if (flying) {
    const sp = Math.hypot(f.vx, f.vz);
    if (hz === 'spikes') {
      f.hp -= C.SPIKE_DMG; f.bleed = Math.min(4, f.bleed + 1.5); f.lastHitBy = f.thrownBy == null ? f.lastHitBy : f.thrownBy;
      const p = RG.pt(f.rag, RP.CHEST); ev(m, 'spikes', { id: f.id, x: p[0], y: p[1], z: p[2] });
      const by = byId(m, f.thrownBy);
      if (f.hp <= 0) { killF(m, f, by, 'spikes', 'torso'); return; }
      setState(f, 'stagger'); f.stunT = C.WALL_SPLAT_T + 0.3; f.throwVx = f.throwVz = 0; f.vx = f.vz = 0;
    } else if (sp > 2.5) {
      ev(m, 'wall', { id: f.id, x: f.x, z: f.z });
      if (f.exhausted) knockDown(m, f, null); else { setState(f, 'stagger'); f.stunT = C.WALL_SPLAT_T; f.throwVx = f.throwVz = 0; f.vx = f.vz = 0; }
    }
  }
}
// ---------------------------------------------------------------- ragdoll driving
const IDLE_STYLE = { wolfcoat: 'twitchy', reaver: 'heavy', ronin: 'calm' };
function poseOpts(m, f) {
  const o = { kind: f.kind, guardDir: f.guard, walk: { ph: f.walkPh, mr: f.mr, mf: f.mf, amt: f.walkAmt }, crouch: f.guard >= 0 ? 0.05 : 0.01, leanF: 0, leanR: 0, sprint: f.sprint, exhausted: f.exhausted,
    time: m.t + f.id * 1.7, idle: IDLE_STYLE[f.cls] || 'calm' };
  if (f.state === 'attack' && f.move) o.attack = { move: f.move, dir: f.moveDir, t: f.st, windup: f.windupEff, recover: f.recoverEff };
  if (f.state === 'exec') o.attack = { move: f.move, dir: 1, t: f.st * (0.82 / 0.82), windup: 0.82, recover: C.EXEC_T - 0.82 };
  if (f.state === 'dodge') { const [fx, fz] = fwd(f), [rx, rz] = rightOf(f); o.dodge = { f: f.dodgeX * fx + f.dodgeZ * fz, r: f.dodgeX * rx + f.dodgeZ * rz, amt: Math.sin(Math.min(1, f.st / C.DODGE_T) * Math.PI) }; }
  if (f.state === 'stagger' || f.state === 'parried') { const k = Math.max(0, 1 - f.st / Math.max(0.1, f.stunT)); o.leanF = -0.22 * k; o.guardDir = -1; o.twist = (f.id % 2 ? 0.3 : -0.3) * k; }
  if (f.state === 'recoil') { const k = Math.max(0, 1 - f.st / Math.max(0.1, f.stunT)); o.recoil = { move: f.recoilMove, dir: f.recoilDir, k }; o.guardDir = -1; o.twist = (f.recoilDir === 2 ? 0.25 : f.recoilDir === 0 ? -0.25 : 0) * k; }
  if (f.state === 'blockstun') { const k = Math.max(0, 1 - f.st / Math.max(0.05, f.stunT)); o.leanF = -0.08 * k; o.block = k; }
  if (f.hurtT > 0 && f.hurtLoc) o.react = { loc: f.hurtLoc, k: Math.min(1, f.hurtT / 0.35) };
  if (f.state === 'emote') o.emote = { id: EMOTES[f.emoteId], t: f.st };
  if (f.state === 'regrip') o.guardDir = -1;
  if (f.state === 'gb') { o.grab = true; o.leanF = 0.12; }
  if (f.state === 'gbHold') o.grab = true;
  if (f.state === 'gbHeld') { o.held = true; o.leanF = -0.1; }
  if (f.state === 'thrown') { o.held = true; o.leanF = -0.25; }
  if (f.state === 'gbMiss') { o.grab = true; o.leanF = 0.18 * Math.max(0, 1 - f.st / 0.4); }
  if (f.limp) o.leanR = (f.legDmg > 0 ? 0.05 : 0) * Math.sin(f.walkPh);
  return o;
}
const LIE_TYPES = ['down', 'dead', 'fall'];
// kneeling on the other knee (mirrored), get-up variant
const MIRROR_IDX = [0, 1, 2, 3, 7, 8, 9, 4, 5, 6, 13, 14, 15, 10, 11, 12, 16, 17];
const KNEEL_M = MIRROR_IDX.map((j, i) => { const k = RG.KNEEL[j]; return i >= 16 ? RG.KNEEL[i].slice() : [-k[0], k[1], k[2]]; });
function updateRag(m, f, init) {
  const rd = f.rag, s = rd.s, cls = R.CLASSES[f.cls];
  rd.gripOn = (f.twoHand || f.alt) && !['gb', 'gbHold', 'gbHeld', 'down', 'dead', 'fall', 'thrown', 'getup', 'execVictim', 'gbMiss', 'emote'].includes(f.state);
  let L, rx = f.x, rz = f.z, yaw = f.yaw;
  if (f.state === 'down' || f.state === 'dead' || f.state === 'fall' || (f.state === 'execVictim' && f.execDown)) {
    const p = RG.pt(rd, RP.PELVIS); if (!init) { rx = p[0]; rz = p[2]; }
    L = RG.scaled(RG.LIE, s); yaw = f.downYaw;
    // keep the pelvis where physics put it: the lying target only shapes the rest of the body
    RG.toWorld(rd, L, rx, rz, yaw, 0);
    if (f.state === 'down') RG.setK(rd, f.st < 0.5 ? 0.012 : 0.03, 1, null);
    else if (f.state === 'execVictim') RG.setK(rd, 0.05, 1, null);
    else if (f.state === 'fall' || f.deathHow === 'spikes') RG.setK(rd, 0, 1, null);
    else RG.setK(rd, f.st < 0.6 ? 0.004 : 0.012, 1, null);
    rd.k[RP.PELVIS] = 0;
  } else if (f.state === 'getup') {
    const u = Math.min(1, f.st / f.getupT);
    const stand = RG.standPose(rd, poseOpts(m, f));
    const mid = f.getupVar === 1 ? RG.SIT : f.getupVar === 2 ? KNEEL_M : RG.KNEEL, sp = f.getupVar === 1 ? 0.42 : 0.5;
    L = u < sp ? RG.lerpPoseArr(RG.scaled(RG.LIE, s), RG.scaled(mid, s), RG.v.smooth(u / sp)) : RG.lerpPoseArr(RG.scaled(mid, s), stand, RG.v.smooth((u - sp) / (1 - sp)));
    if (f.st < DT * 1.5) { f.yaw = f.downYaw; }
    RG.toWorld(rd, L, f.x, f.z, f.downYaw, 0); f.yaw = f.downYaw;
    RG.setK(rd, 0.06 + 0.36 * u, 1, null);
  } else if (f.state === 'execVictim') {
    RG.toWorld(rd, RG.scaled(RG.KNEEL, s), f.x, f.z, f.yaw, 0); RG.setK(rd, 0.3, 1, null);
  } else {
    L = RG.standPose(rd, poseOpts(m, f));
    RG.toWorld(rd, L, f.x, f.z, f.yaw, 0);
    let base = 0.42, up = 1, legs = null;
    if (f.hurtT > 0) up = 0.3;
    if (f.state === 'thrown') { base = 0.1; up = 0.8; }
    else if (f.state === 'stagger' || f.state === 'parried') up = Math.min(up, 0.55);
    else if (f.state === 'gbHeld') up = 0.6;
    if (f.state === 'attack') up = Math.max(up, 0.85);
    RG.setK(rd, base, up, legs);
  }
  if (init) { RG.snap(rd); return; }
  RG.step(rd, DT, m.ground);
  // keep body parts out of walls (not past ledges)
  const ar = m.arena, p = rd.p;
  for (let i = 0; i < RG.N; i++) {
    const j = i * 3; const o = outside(ar, p[j], p[j + 2], 0.05);
    if (o.d > 0 && !(hazardAt(ar, p[j], p[j + 2]) === 'ledge' && (f.state === 'fall' || f.state === 'thrown' || f.state === 'dead' || f.state === 'down'))) { p[j] += o.nx * o.d; p[j + 2] += o.nz * o.d; }
    if (ar.obstacles && f.state !== 'fall') for (const ob of ar.obstacles) { const dx = p[j] - ob.x, dz = p[j + 2] - ob.z, d = Math.hypot(dx, dz); if (d < ob.r + 0.04 && d > 1e-4) { p[j] = ob.x + dx / d * (ob.r + 0.04); p[j + 2] = ob.z + dz / d * (ob.r + 0.04); } }
  }
}

const API = { ARENAS, ARENA_IDS, EMOTES, createMatch, step, blankInput, resetRound, resetFighter, nearestEnemy, enemies, alive, byId, hazardAt, outside, distToHazard, inZones, nearestZone, inFront, angDiff, turnTo, fwd, rightOf, dist, DT, weaponKind, makeFighter, spawnFighter, setAlt, execMove, knockDown, killF, contactWith, isHyper, updateRag };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HGSSim = API;
})(typeof window !== 'undefined' ? window : globalThis);
