// Higanbana Steel v2.0: bots. A bot fills in the same input object a player's keyboard and mouse would, so it plays by the same
// rules. It reads the incoming attack direction after a reaction delay and guards the matching side (or parries / dodges), counters
// guard breaks, picks attack directions you aren't guarding (on higher difficulty), feints, chains, watches its stamina, keeps
// its distance, stays off ledges, out of fires and around pillars, tries to throw you into hazards, switches to the half-sword grip
// against plate, taunts after a win, and follows story goals (walk to a gate, escort a path). Also drives the training dummy. Runs in Node.
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const R = isNode ? require('./rules.js') : root.HGSRules;
const S = isNode ? require('./sim.js') : root.HGSSim;
const C = R.C;
const DIFF = [
  { name: 'Easy', react: 0.36, block: 0.45, parry: 0, feint: 0, cgb: 0.08, dodgeUB: 0.2, aggr: 0.55, gb: 0.05, read: 0, pw: [0.85, 1.0], care: 0, chain: 0.2, hazard: 0 },
  { name: 'Normal', react: 0.23, block: 0.72, parry: 0.08, feint: 0.12, cgb: 0.35, dodgeUB: 0.45, aggr: 0.75, gb: 0.1, read: 0.4, pw: [0.92, 1.15], care: 1, chain: 0.45, hazard: 0.4 },
  { name: 'Hard', react: 0.16, block: 0.9, parry: 0.35, feint: 0.3, cgb: 0.7, dodgeUB: 0.7, aggr: 0.9, gb: 0.14, read: 0.85, pw: [1.0, 1.3], care: 1, chain: 0.6, hazard: 0.85 },
];
function brain(m, f) {
  if (!f.ai) f.ai = { q: [], seen: {}, nextAtk: m.t + 0.6 + m.rand() * 0.6, strafe: m.rand() < 0.5 ? 1 : -1, strafeT: 0, stance: 1, held: false, feintAt: -1, after: null, oppBlocks: 0, lastRes: '', retreat: 0, special: 0 };
  return f.ai;
}
function think(m, f) {
  const inp = S.blankInput();
  if (f.state === 'dead' || f.state === 'fall') return inp;
  const D = DIFF[Math.max(0, Math.min(2, f.diff | 0))];
  const ai = brain(m, f), now = m.t, rnd = m.rand;
  if (f.ctrl === 'dummy') return dummy(m, f, ai, inp);
  // story roles: an escorted NPC walks its path and never attacks; raiders head for a goal until someone stands in the way
  if (f.role === 'escort') return walkTo(m, f, inp, f.goal, 0.75);
  let T = S.byId(m, f.target) || S.nearestEnemy(m, f);
  if (f.goal && f.state === 'idle') { const n = S.nearestEnemy(m, f); if (!n || S.dist(f, n) > 3.4) return walkTo(m, f, inp, f.goal, 1); }
  if (!T || !S.alive(T)) {
    inp.stance = ai.stance;
    // won the round: a taunt now and then
    if (m.phase === 'roundEnd' && f.state === 'idle' && !ai.taunted && S.alive(f)) { ai.taunted = true; if (rnd() < 0.6) inp.emote = 1 + Math.floor(rnd() * 5); }
    return inp;
  }
  if (m.phase === 'cut') { inp.lock = false; return inp; }
  if (m.phase === 'intro') { ai.taunted = false; if (!ai.introT) { ai.introT = 1; if (rnd() < 0.3) inp.emote = rnd() < 0.5 ? 1 : 4; } }
  inp.target = T.id; inp.lock = true;
  const d = S.dist(f, T), reach = f.moves.light.reach;
  // half-sword grip against plate, back to the full grip against soft targets
  if (f.state === 'idle' && R.GE.WEAPONS[f.wid].alt && f.diff >= 1 && now > (ai.gripT || 0)) {
    ai.gripT = now + 3 + rnd() * 3; const plate = T.armor.torso.tier >= 3 && T.armor.torso.int > 0.3;
    if (plate !== f.alt && rnd() < 0.7) { inp.grip = true; return inp; }
  }
  const press = (a, at) => ai.q.push({ t: at == null ? now : at, a });
  // ---------------- read incoming attacks
  for (const E of S.enemies(m, f)) {
    if (E.state !== 'attack' || !E.move || ai.seen[E.atkId]) continue;
    if (S.dist(E, f) > E.move.reach + 1.2) continue;
    if (E.target !== f.id && !E.move.cleave && S.byId(m, E.target) && S.alive(S.byId(m, E.target))) continue;
    ai.seen[E.atkId] = 1;
    const impactAt = now + (E.windupEff - E.st);
    const react = D.react * (0.8 + rnd() * 0.5) * (f.exhausted ? 1.3 : 1);
    if (now + react > impactAt - 0.02) continue; // too fast to read
    const side = R.mirror(E.moveDir);
    const r = rnd();
    if (E.move.unblockable || E.move.kind === 'shove') {
      if (r < D.parry * 0.8 && E.move.kind !== 'shove' && impactAt - (now + react) > 0.1) { ai.q.push({ t: impactAt - 0.13, a: 'parry', side }); }
      else if (rnd() < D.dodgeUB) ai.q.push({ t: Math.max(now + react, impactAt - 0.2), a: 'dodge' });
      continue;
    }
    if (r < D.parry && E.move.kind !== 'shove' && f.stam > 25 && impactAt - (now + react) > 0.1) ai.q.push({ t: impactAt - 0.13, a: 'parry', side });
    else if (r < D.parry + D.block * (1 - D.parry)) ai.q.push({ t: now + react, a: 'stance', side });
    else ai.q.push({ t: now + react, a: 'stance', side: (side + 1 + (rnd() < 0.5 ? 1 : 0)) % 3 });
  }
  // being guard-broken
  if (f.state === 'gbHeld' && !ai.held) {
    ai.held = true;
    if (rnd() < D.cgb) ai.q.push({ t: now + Math.min(C.GB_COUNTER_WIN - 0.04, D.react * 0.7), a: 'gb' });
  }
  if (f.state !== 'gbHeld') ai.held = false;
  // ---------------- scheduled actions
  ai.q.sort((a, b) => a.t - b.t);
  while (ai.q.length && ai.q[0].t <= now) {
    const q = ai.q.shift();
    if (q.a === 'stance') ai.stance = q.side;
    else if (q.a === 'parry') { if (f.state === 'idle' || f.state === 'blockstun') { ai.stance = q.side; inp.stance = q.side; f.botPower = 1; inp.heavy = true; ai.parryTry = now; } else ai.stance = q.side; }
    else if (q.a === 'dodge') { const [rx, rz] = S.rightOf(f); const s = rnd() < 0.5 ? 1 : -1; inp.mx = rx * s; inp.mz = rz * s; inp.dodge = true; }
    else inp[q.a] = true;
  }
  // a parry heavy that didn't parry turns into a feint so the bot isn't stuck swinging
  if (ai.parryTry && f.state === 'attack' && f.moveKey === 'heavy' && now - ai.parryTry > 0.3 && f.st < f.windupEff * 0.5) { inp.feint = true; ai.parryTry = 0; }
  if (ai.parryTry && now - ai.parryTry > 0.6) ai.parryTry = 0;
  inp.stance = ai.stance;
  // ---------------- offense
  if (f.state === 'gbHold' && f.st > C.GB_COUNTER_WIN + 0.05 && !ai.didHold) {
    ai.didHold = true;
    const hz = nearestHazard(m, T);
    if (hz && hz.d < 4 && rnd() < D.hazard) { const dx = hz.x - f.x, dz = hz.z - f.z, l = Math.hypot(dx, dz) || 1; inp.mx = dx / l; inp.mz = dz / l; inp.gb = true; }
    else if (T.hp <= 25 && rnd() < 0.5) inp.gb = true; // finisher on a low enemy (gb again near a held, low target executes)
    else { f.botPower = lerp(D.pw, rnd()); inp.heavy = true; }
  }
  if (f.state !== 'gbHold') ai.didHold = false;
  if (f.state === 'idle') {
    // finish a downed enemy
    if (T.state === 'down' && d < C.EXEC_RANGE - 0.2 && T.st > 0.3) inp.gb = true;
    // feint plan from a heavy
  }
  if (f.state === 'attack' && ai.feintAt > 0 && f.moveKey === 'heavy' && f.st >= ai.feintAt) {
    ai.feintAt = -1; if (rnd() < 0.5) inp.gb = true; else inp.feint = true; ai.after = rnd() < 0.6 ? 'light' : null; ai.afterT = now + 0.05;
  }
  if (ai.after && f.state === 'idle' && now >= ai.afterT) { f.botPower = lerp(D.pw, rnd()); inp[ai.after] = true; ai.after = null; }
  // chain after a light that landed
  if (f.state === 'attack' && f.hitDone && !ai.chained && f.lastResult === 'hit' && f.chain >= 1 && f.chain < 3) {
    ai.chained = true;
    if (rnd() < D.chain) { f.botPower = lerp(D.pw, rnd()); if (rnd() < 0.5) inp.light = true; else inp.heavy = true; }
  }
  if (f.state !== 'attack') ai.chained = false;
  if (f.state === 'attack' && f.lastResult === 'block' && f.move && f.move.kind === 'light') ai.oppBlocks++;
  const lowStam = D.care && f.stam < 28;
  // outnumbering a lone fighter (story waves, Gauntlet, career): take turns. While a teammate is swinging at the same target, or swung
  // in the last moment, wait and circle instead of piling on, so a group fight is hard but readable
  if (f.state === 'idle' && now >= ai.nextAtk && (m.mode === 'story' || m.mode === 'gauntlet') && !m.cfg.freeForAll && T.team === 0 && f.team !== 0) {
    const busy = m.fighters.some((o) => o !== f && o.team === f.team && S.alive(o) && o.ctrl === 'bot' && (o.target === T.id || S.nearestEnemy(m, o) === T) && (o.state === 'attack' || (o.ai && now - (o.ai.atkAt || -9) < 0.75)));
    if (busy) { ai.nextAtk = now + 0.35 + rnd() * 0.5; ai.waitT = ai.nextAtk; }
  }
  if (f.state === 'idle' && now >= ai.nextAtk && d <= reach + 0.35 && !lowStam && m.phase === 'fight' && T.state !== 'down' && T.state !== 'getup') {
    const r = rnd();
    let dir = Math.floor(rnd() * 3);
    if (T.guard >= 0 && rnd() < D.read) { const opts = [0, 1, 2].filter((x) => R.mirror(x) !== T.guard); dir = opts[Math.floor(rnd() * opts.length)]; }
    ai.stance = dir; inp.stance = dir; f.stance = dir;
    f.botPower = lerp(D.pw, rnd());
    const gbRate = D.gb + Math.min(0.25, ai.oppBlocks * 0.04) + (T.state === 'blockstun' ? 0.1 : 0);
    if (r < gbRate && d < C.GB_RANGE - 0.15) { inp.gb = true; ai.oppBlocks = 0; }
    else if (r < gbRate + 0.07 && d < 2.6 && f.stam > 40) { const [fx, fz] = S.fwd(f); inp.mx = fx; inp.mz = fz; inp.dodge = true; ai.special = now; }
    else if (r < gbRate + 0.37) { inp.heavy = true; if (rnd() < D.feint) ai.feintAt = 0.25 + rnd() * 0.15; }
    else inp.light = true;
    ai.atkAt = now; ai.nextAtk = now + (0.45 + rnd() * 1.0) / D.aggr;
    return finishMove(m, f, T, ai, inp, d, reach, D, true);
  }
  if (ai.special && f.state === 'dodge' && f.st > 0.1) { inp.heavy = true; ai.special = 0; }
  return finishMove(m, f, T, ai, inp, d, reach, D, false);
}
const lerp = (r, t) => r[0] + (r[1] - r[0]) * t;
function nearestHazard(m, f) {
  const a = S.distToHazard(m.arena, f.x, f.z, 'ledge'), b = S.distToHazard(m.arena, f.x, f.z, 'spikes'), c = S.distToHazard(m.arena, f.x, f.z, 'fire');
  let h = a.d < b.d ? a : b; if (c.d < h.d) h = c; return h.d < 1e8 ? h : null;
}
function walkTo(m, f, inp, g, sp) {
  inp.lock = false; if (!g) return inp;
  let mx = g.x - f.x, mz = g.z - f.z; const l = Math.hypot(mx, mz); if (l < 0.3) return inp;
  mx /= l; mz /= l; const av = avoid(m, f); mx += av[0]; mz += av[1]; const l2 = Math.hypot(mx, mz) || 1;
  inp.mx = mx / l2 * sp; inp.mz = mz / l2 * sp; return inp;
}
// steer away from fires and around pillars / trees
function avoid(m, f) {
  let ax = 0, az = 0; const ar = m.arena;
  for (const z of ar.fires || []) { const dx = f.x - z.x, dz = f.z - z.z, d = Math.hypot(dx, dz) || 1e-3, e = d - z.r; if (e < 1.8) { const w = (1.8 - e) / 1.8 * 1.6; ax += dx / d * w; az += dz / d * w; } }
  for (const o of ar.obstacles || []) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || 1e-3, e = d - o.r; if (e < 1.0) { const w = (1.0 - e) * 0.8; ax += dx / d * w; az += dz / d * w; } }
  return [ax, az];
}
function finishMove(m, f, T, ai, inp, d, reach, D, attacking) {
  if (inp.dodge) return inp;
  const now = m.t;
  ai.strafeT -= S.DT; if (ai.strafeT <= 0) { ai.strafeT = 1.2 + m.rand() * 2; ai.strafe = m.rand() < 0.5 ? 1 : -1; }
  let lf = 0, lr = 0;
  const lowStam = D.care && f.stam < 28;
  if (lowStam || f.exhausted) { lf = d < 4 ? -1 : 0; lr = ai.strafe * 0.6; }
  else if (now < (ai.waitT || 0)) { const hold = reach + 1.4; lf = d > hold + 0.4 ? 0.6 : d < hold ? -0.7 : 0; lr = ai.strafe * 0.3; } // waiting its turn: hang back in sight
  else if (d > reach + 0.15) lf = 1;
  else if (d < 1.1) lf = -0.8;
  else { lr = ai.strafe * 0.55; lf = d > reach - 0.2 ? 0.3 : 0; }
  if (attacking) lf = Math.max(lf, 0);
  const [fx, fz] = S.fwd(f), [rx, rz] = S.rightOf(f);
  let mx = fx * lf + rx * lr, mz = fz * lf + rz * lr;
  // stay away from hazards
  const hz = nearestHazard(m, f);
  if (hz && hz.d < 2.6) { const ax = f.x - hz.x, az = f.z - hz.z, l = Math.hypot(ax, az) || 1; const w = (2.6 - hz.d) / 2.6; mx += ax / l * w * 1.5; mz += az / l * w * 1.5; }
  const av = avoid(m, f); mx += av[0]; mz += av[1];
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  inp.mx = mx; inp.mz = mz;
  return inp;
}
function dummy(m, f, ai, inp) {
  const mode = m.dummyMode || 'idle';
  const T = S.nearestEnemy(m, f); if (!T) return inp;
  inp.target = T.id; inp.lock = mode !== 'idle'; inp.stance = ai.stance;
  if (mode === 'block' || mode === 'parry') {
    if (T.state === 'attack' && T.move && !ai.seen[T.atkId]) {
      ai.seen[T.atkId] = 1; const side = R.mirror(T.moveDir);
      if (mode === 'block') ai.stance = side;
      else if (T.move.kind !== 'shove') ai.q.push({ t: m.t + (T.windupEff - T.st) - 0.13, side });
    }
    while (ai.q.length && ai.q[0].t <= m.t) { const q = ai.q.shift(); ai.stance = q.side; if (f.state === 'idle') { inp.heavy = true; f.botPower = 1; ai.ptry = m.t; } }
    if (ai.ptry && f.state === 'attack' && m.t - ai.ptry > 0.3 && f.st < f.windupEff * 0.5) { inp.feint = true; ai.ptry = 0; }
    inp.stance = ai.stance;
  } else if (mode === 'attack') {
    if (f.state === 'idle' && m.t >= ai.nextAtk && S.dist(f, T) < 3) { ai.stance = Math.floor(m.rand() * 3); inp.stance = ai.stance; f.stance = ai.stance; inp.light = m.rand() < 0.7; inp.heavy = !inp.light; f.botPower = 1; ai.nextAtk = m.t + 2.2; }
  }
  return inp;
}
const API = { DIFF, think };
if (isNode) module.exports = API; else root.HGSAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
