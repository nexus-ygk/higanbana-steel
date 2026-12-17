// Higanbana Steel tests: node tests/run.js
// Unit tests for the combat rules and simulation tests (every class's moves, blocks, parries, guard breaks, throws into hazards,
// ragdoll knockdown and get-up, executions, bot duels to a winner, Gauntlet shop).
'use strict';
const R = require('../rules.js'), S = require('../sim.js'), AI = require('../ai.js'), RG = require('../ragdoll.js');
let pass = 0, fail = 0; const fails = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { fail++; fails.push(name + ': ' + (e && e.message)); } }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || ''} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); }
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
const mv = R.CLASSES.knight.moves;
const def = (o) => Object.assign({ state: 'idle', st: 0, guard: 1, move: null, moveDir: 1, stam: 100, iframe: false, facingOk: true, feinted: false }, o);

// ---------------------------------------------------------------- rules
t('mirror', () => { eq(R.mirror(0), 2); eq(R.mirror(2), 0); eq(R.mirror(1), 1); });
t('block when guarding the mirrored side', () => { eq(R.resolveAttack(def({ guard: 0 }), mv.light, 2), 'block'); eq(R.resolveAttack(def({ guard: 2 }), mv.light, 0), 'block'); eq(R.resolveAttack(def({ guard: 1 }), mv.heavy, 1), 'block'); });
t('wrong guard is a hit', () => { eq(R.resolveAttack(def({ guard: 2 }), mv.light, 2), 'hit'); eq(R.resolveAttack(def({ guard: 1 }), mv.light, 0), 'hit'); });
t('no guard (not locked / sprinting) is a hit', () => eq(R.resolveAttack(def({ guard: -1 }), mv.light, 1), 'hit'));
t('attack from behind is not blocked', () => eq(R.resolveAttack(def({ guard: 1, facingOk: false }), mv.light, 1), 'hit'));
t('blocking with no stamina is a guard crush', () => eq(R.resolveAttack(def({ guard: 1, stam: 0 }), mv.light, 1), 'crush'));
t('can block during blockstun', () => eq(R.resolveAttack(def({ guard: 1, state: 'blockstun' }), mv.light, 1), 'block'));
t('cannot block while attacking', () => eq(R.resolveAttack(def({ guard: 1, state: 'attack', move: { kind: 'light' }, st: 0.5 }), mv.light, 1), 'hit'));
t('parry: heavy from the matching side inside the window', () => { eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 0, st: 0.1 }), mv.light, 2), 'parry'); eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 1, st: 0.2 }), mv.heavy, 1), 'parry'); });
t('parry too late is a hit', () => eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 0, st: R.C.PARRY_WIN + 0.05 }), mv.light, 2), 'hit'));
t('parry from the wrong side is a hit', () => eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 2, st: 0.1 }), mv.light, 2), 'hit'));
t('a light never parries', () => eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'light' }, moveDir: 0, st: 0.05 }), mv.light, 2), 'hit'));
t('a feinted heavy does not parry', () => eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 0, st: 0.05, feinted: true }), mv.light, 2), 'hit'));
t('unblockable ignores guard but can be parried', () => { const u = R.CLASSES.ronin.moves.special; eq(R.resolveAttack(def({ guard: 1 }), u, 1), 'hit'); eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 1, st: 0.1 }), u, 1), 'parry'); });
t('shoves cannot be parried', () => eq(R.resolveAttack(def({ state: 'attack', move: { kind: 'heavy' }, moveDir: 1, st: 0.1 }), mv.special, 1), 'hit'));
t('dodge i-frames and get-up avoid hits', () => { eq(R.resolveAttack(def({ iframe: true }), mv.heavy, 1), 'dodge'); eq(R.resolveAttack(def({ state: 'getup' }), mv.heavy, 1), 'dodge'); });
t('dead fighters are not hit', () => eq(R.resolveAttack(def({ state: 'dead' }), mv.heavy, 1), 'none'));
t('guard break grabs an idle or blocking fighter', () => { eq(R.resolveGB(def({})), 'grab'); eq(R.resolveGB(def({ state: 'blockstun' })), 'grab'); eq(R.resolveGB(def({ state: 'stagger' })), 'grab'); });
t('guard break bounces off an attack windup', () => eq(R.resolveGB(def({ state: 'attack', move: { kind: 'heavy', windupEff: 0.8 }, st: 0.3 })), 'bounce'));
t('guard break lands during attack recovery', () => eq(R.resolveGB(def({ state: 'attack', move: { kind: 'light', windupEff: 0.4 }, st: 0.6 })), 'grab'));
t('guard break whiffs on dodge / down', () => { eq(R.resolveGB(def({ iframe: true })), 'whiff'); eq(R.resolveGB(def({ state: 'down' })), 'whiff'); });
t('guard break counter window', () => { ok(R.gbCountered(0.2, true)); ok(!R.gbCountered(0.5, true)); ok(!R.gbCountered(0.1, false)); });
const A = { cls: 'knight', wTier: 1 };
const naked = () => ({ armor: R.newArmor({}) });
t('hit location multipliers: head > torso > legs > arms', () => {
  const d = (l) => R.computeDamage(A, naked(), mv.heavy, l, 1).dmg;
  ok(d('head') > d('torso') && d('torso') > d('legs') && d('legs') > d('arms'), [d('head'), d('torso'), d('legs'), d('arms')].join(','));
  eq(Math.round(d('torso') * 100), Math.round(mv.heavy.dmg * 100));
});
t('swing power scales damage', () => { const lo = R.computeDamage(A, naked(), mv.heavy, 'torso', 0.8).dmg, hi = R.computeDamage(A, naked(), mv.heavy, 'torso', 1.3).dmg; ok(Math.abs(hi / lo - 1.3 / 0.8) < 1e-6); });
t('power is clamped', () => { const a = R.computeDamage(A, naked(), mv.heavy, 'torso', 5).dmg; eq(Math.round(a * 1000), Math.round(mv.heavy.dmg * R.C.POWER_MAX * 1000)); });
t('mouse travel sets power', () => { eq(R.powerFromMouse(0), 0.85); ok(R.powerFromMouse(300) > 1.2); eq(R.powerFromMouse(99999), R.C.POWER_MAX); });
t('armor reduces damage, blunt goes through more and dents faster', () => {
  const plate = () => ({ armor: R.newArmor({ torso: 3 }) });
  const cut = R.computeDamage(A, plate(), mv.heavy, 'torso', 1), raw = R.computeDamage(A, naked(), mv.heavy, 'torso', 1);
  const blunt = R.computeDamage(A, plate(), Object.assign({}, mv.heavy, { blunt: true }), 'torso', 1);
  ok(cut.dmg < raw.dmg * 0.65, 'plate cuts damage'); ok(blunt.dmg > cut.dmg, 'blunt penetrates'); ok(blunt.armorDmg > cut.armorDmg * 1.5, 'blunt dents');
  const thrust = R.computeDamage(A, plate(), Object.assign({}, mv.heavy, { thrust: true }), 'torso', 1); ok(thrust.dmg > cut.dmg && thrust.dmg < raw.dmg, 'thrust partial');
});
t('armor dents and breaks off', () => {
  const d = { armor: R.newArmor({ head: 1 }), hp: 999 };
  let off = false; for (let i = 0; i < 10 && !off; i++) { const r = R.computeDamage(A, d, mv.heavy, 'head', 1.2); off = r.pieceOff; R.applyDamage(d, r); }
  ok(off, 'piece came off'); eq(d.armor.head.tier, 0); eq(d.armor.head.int, 0);
});
t('damaged armor protects less', () => { const a = { armor: R.newArmor({ torso: 2 }) }, b = { armor: R.newArmor({ torso: 2 }) }; b.armor.torso.int = 0.2; ok(R.computeDamage(A, b, mv.heavy, 'torso', 1).dmg > R.computeDamage(A, a, mv.heavy, 'torso', 1).dmg); });
t('bleeding: unarmored cuts bleed, blunt and plate do not', () => {
  ok(R.computeDamage(A, naked(), mv.heavy, 'torso', 1).bleed > 0);
  eq(R.computeDamage({ cls: 'reaver', wTier: 1 }, naked(), R.CLASSES.reaver.moves.heavy, 'torso', 1).bleed, 0);
  eq(R.computeDamage(A, { armor: R.newArmor({ torso: 3 }) }, mv.heavy, 'torso', 1).bleed, 0);
});
t('leg damage makes a limp, arm damage a weak arm', () => {
  const d = { armor: R.newArmor({}), hp: 500 }; for (let i = 0; i < 3; i++) R.applyDamage(d, R.computeDamage(A, d, mv.light, 'legs', 1)); ok(d.limp, 'limp');
  for (let i = 0; i < 4; i++) R.applyDamage(d, R.computeDamage(A, d, mv.light, 'arms', 1)); ok(d.weakArm, 'weak arm');
  ok(R.moveSpeed({ cls: 'knight', limp: true }) < R.moveSpeed({ cls: 'knight' }));
  ok(R.computeDamage({ cls: 'knight', wTier: 1, weakArm: true }, naked(), mv.light, 'torso', 1).dmg < R.computeDamage(A, naked(), mv.light, 'torso', 1).dmg);
});
t('weapon tiers', () => ok(R.computeDamage({ cls: 'knight', wTier: 3 }, naked(), mv.light, 'torso', 1).dmg > R.computeDamage({ cls: 'knight', wTier: 0 }, naked(), mv.light, 'torso', 1).dmg));
t('knockdowns', () => {
  ok(R.knocksDown({ exhausted: true, armor: R.newArmor({}) }, mv.heavy, 'torso', 1, false), 'exhausted heavy');
  ok(!R.knocksDown({ exhausted: true, armor: R.newArmor({}) }, mv.light, 'torso', 1, false), 'lights never');
  ok(R.knocksDown({ armor: R.newArmor({}) }, R.CLASSES.sohei.moves.heavy, 'legs', 1, false), 'trip');
  ok(R.knocksDown({ armor: R.newArmor({}) }, mv.heavy, 'head', 1.2, false), 'hard head hit');
  ok(!R.knocksDown({ armor: R.newArmor({ head: 3 }) }, mv.heavy, 'head', 1.2, false), 'helmet saves it');
  ok(R.knocksDown({ armor: R.newArmor({ head: 3 }) }, R.CLASSES.reaver.moves.heavy, 'head', 1.2, false), 'blunt through helmet');
  ok(!R.knocksDown({ exhausted: true, armor: R.newArmor({}) }, mv.heavy, 'torso', 1, true), 'not when blocked');
});
t('stamina and exhaustion', () => {
  const f = { stam: 20, stamCd: 0, exhausted: false, state: 'idle' }; R.spendStam(f, 30); eq(f.stam, 0); ok(f.exhausted);
  for (let i = 0; i < 60 * 5; i++) R.regenStam(f, 1 / 60); ok(!f.exhausted, 'recovered'); ok(f.stam >= R.C.EXHAUST_RECOVER);
});
t('exhausted fighters are slower and weaker', () => { ok(R.moveTiming({ cls: 'ronin', exhausted: true }, mv.light).windup > R.moveTiming({ cls: 'ronin' }, mv.light).windup); ok(R.computeDamage({ cls: 'knight', wTier: 1, exhausted: true }, naked(), mv.light, 'torso', 1).dmg < R.computeDamage(A, naked(), mv.light, 'torso', 1).dmg); });
t('every class has the six moves with sane numbers', () => {
  for (const c of R.CLASS_IDS) for (const k of ['light', 'light2', 'heavy', 'finisher', 'dodgeLight', 'special']) { const m = R.CLASSES[c].moves[k]; ok(m && m.windup > 0.2 && m.recover > 0.2 && m.reach > 1 && m.stam > 0, c + ' ' + k); if (m.kind === 'heavy' && m.feintBy) ok(m.feintBy < m.windup, c + ' feint'); }
});
t('shop: buying needs gold and upgrades gear', () => {
  const run = R.newRun('ronin'); eq(R.buy(run, 'armor:head').ok, false); run.gold = 400;
  ok(R.buy(run, 'armor:head').ok); eq(run.armor.head, 1); eq(run.gold, 370);
  ok(R.buy(run, 'weapon').ok); eq(run.wTier, 1); eq(run.gold, 330);
  ok(R.buy(run, 'armor:head').ok); eq(run.armor.head, 2);
  run.hpFrac = 0.5; ok(R.buy(run, 'bandage').ok); ok(Math.abs(run.hpFrac - 0.9) < 1e-9);
  ok(R.buy(run, 'class:reaver').ok); eq(run.cls, 'reaver');
  eq(R.buy(run, 'nonsense').ok, false);
  run.gold = 0; eq(R.buy(run, 'weapon').ok, false);
});
t('gauntlet waves get tougher', () => {
  const w1 = R.waveSpec(1, () => 0.3), w5 = R.waveSpec(5, () => 0.3), w10 = R.waveSpec(10, () => 0.3);
  eq(w1.length, 1); eq(w1[0].tier, 0); ok(w1[0].peasant); ok(w5.length >= 2); ok(w10.length === 3); ok(w10[0].tier > w5[0].tier); ok(w10[0].armor.torso >= 3);
  ok(R.killGold(3) > R.killGold(0));
});

// ---------------------------------------------------------------- simulation helpers
function match(cfg) { return S.createMatch(Object.assign({ seed: 7 }, cfg)); }
function run(m, ticks, inFn, collect) {
  const evs = collect || [];
  for (let i = 0; i < ticks; i++) {
    const inp = {}; for (const f of m.fighters) { if (f.ctrl === 'bot' || f.ctrl === 'dummy') inp[f.id] = AI.think(m, f); }
    if (inFn) { const o = inFn(i, m) || {}; for (const k in o) inp[k] = Object.assign(S.blankInput(), o[k]); }
    S.step(m, inp); for (const e of m.events) evs.push(e); m.events.length = 0;
    if (m.over) break;
  }
  return evs;
}
function yard(cls, dummyCls, extra) {
  const m = match({ mode: 'training', arena: 'courtyard', fighters: [{ cls, team: 0, ctrl: 'player' }, Object.assign({ cls: dummyCls || 'knight', team: 1, ctrl: 'dummy', hpMult: 5 }, extra || {})] });
  m.phase = 'fight';
  const [a, b] = m.fighters; a.x = 0; a.z = 0; a.yaw = 0; b.x = 0; b.z = 1.5; b.yaw = Math.PI;
  run(m, 5); return m;
}
const press = (k, extra) => (i) => ({ 0: Object.assign({ [k]: i === 0 }, extra || {}) });
const seq = (list) => (i) => { const o = { 0: {} }; for (const [tick, k, ex] of list) if (i === tick) Object.assign(o[0], { [k]: true }, ex || {}); return o; };

// ---------------------------------------------------------------- simulation tests
for (const c of R.CLASS_IDS) {
  t(`${c}: every move fires and resolves`, () => {
    const st = { stance: 2 };
    const cases = { light: seq([[0, 'light', st]]), light2: seq([[0, 'light', st], [30, 'light', st]]), heavy: seq([[0, 'heavy', st]]), finisher: seq([[0, 'light', st], [30, 'heavy', st]]), dodgeLight: seq([[0, 'dodge', { mz: 1 }], [8, 'light', st]]), special: seq([[0, 'dodge', { mz: 1 }], [8, 'heavy', st]]) };
    for (const key in cases) {
      const m = yard(c); const ev = run(m, 150, cases[key]);
      const at = ev.find((e) => e.type === 'attack' && e.key === key); ok(at, `${key} never started (${ev.filter((e) => e.type === 'attack').map((e) => e.key)})`);
      const res = ev.find((e) => ['hit', 'block', 'parry', 'shove', 'dodged', 'whiff'].includes(e.type) && (e.att === 0 || e.id === 0));
      ok(res, `${key} did not resolve`); ok(res.type === 'hit' || res.type === 'shove', `${key} resolved as ${res.type}`);
    }
  });
}
t('blocking in the sim: dummy guards the right side', () => {
  for (const dir of [0, 1, 2]) {
    const m = yard('knight'); m.dummyMode = 'block';
    const ev = run(m, 90, (i) => ({ 0: { stance: dir, light: i === 2 } }));
    ok(ev.some((e) => e.type === 'block' && e.id === 1), 'blocked from ' + dir); ok(!ev.some((e) => e.type === 'hit' && e.id === 1), 'no hit');
  }
});
t('parry in the sim: dummy parries, attacker staggers and loses stamina', () => {
  const m = yard('ronin'); m.dummyMode = 'parry';
  const ev = run(m, 90, (i) => ({ 0: { stance: 2, heavy: i === 2 } }));
  ok(ev.some((e) => e.type === 'parry' && e.id === 1), 'parried'); const a = m.fighters[0];
  ok(a.stam < 100 - R.CLASSES.ronin.moves.heavy.stam - 10, 'stamina hit ' + a.stam);
});
t('parry window by hand: heavy started just before impact parries, early does not', () => {
  const m = yard('knight', 'knight'); const b = m.fighters[1]; b.ctrl = 'player';
  const wind = R.moveTiming(m.fighters[0], R.CLASSES.knight.moves.light).windup; const impact = Math.round(wind * 60);
  const ev = run(m, 100, (i) => ({ 0: { stance: 2, light: i === 0 }, 1: { stance: 0, heavy: i === impact - 8 } }));
  ok(ev.some((e) => e.type === 'parry'), 'late heavy parries');
  const m2 = yard('knight', 'knight'); m2.fighters[1].ctrl = 'player';
  const ev2 = run(m2, 100, (i) => ({ 0: { stance: 2, light: i === 3 }, 1: { stance: 0, heavy: i === 0 } }));
  ok(!ev2.some((e) => e.type === 'parry'), 'early heavy does not parry');
});
t('feint cancels a heavy back to guard', () => {
  const m = yard('knight'); const ev = run(m, 40, seq([[0, 'heavy'], [10, 'feint']]));
  ok(ev.some((e) => e.type === 'feint'), 'feint event'); ok(!ev.some((e) => e.type === 'hit'), 'no hit'); eq(m.fighters[0].state, 'idle');
});
t('feint into guard break', () => { const m = yard('ronin'); const ev = run(m, 40, seq([[0, 'heavy'], [10, 'gb']])); ok(ev.some((e) => e.type === 'feint')); ok(ev.some((e) => e.type === 'gb'), 'grabbed'); });
t('guard break, free hit', () => {
  const m = yard('knight'); const ev = run(m, 120, seq([[0, 'gb'], [40, 'heavy']]));
  ok(ev.some((e) => e.type === 'gb' && e.id === 1), 'grab'); const h = ev.find((e) => e.type === 'hit' && e.id === 1); ok(h && h.free, 'free hit lands');
});
t('guard break counter', () => {
  const m = yard('knight', 'knight'); m.fighters[1].ctrl = 'player';
  const ev = run(m, 60, (i) => ({ 0: { gb: i === 0 }, 1: { gb: i === 14 } }));
  ok(ev.some((e) => e.type === 'gbCounter' && e.id === 1), 'countered'); eq(m.fighters[1].state, 'idle');
});
t('guard break bounces off an attack', () => {
  const m = yard('knight', 'knight'); m.fighters[1].ctrl = 'player';
  const ev = run(m, 30, (i) => ({ 0: { gb: i === 2 }, 1: { heavy: i === 0 } }));
  ok(ev.some((e) => e.type === 'gbBounce'), 'bounced');
});
t('throw off the ledge kills', () => {
  const m = yard('knight'); const [a, b] = m.fighters; a.x = 0; a.z = 7.6; a.yaw = 0; b.x = 0; b.z = 8.8; b.yaw = Math.PI; run(m, 3);
  const ev = run(m, 200, seq([[0, 'gb'], [40, 'gb', { mz: 1 }]]));
  ok(ev.some((e) => e.type === 'throw'), 'thrown'); ok(ev.some((e) => e.type === 'fall' && e.id === 1), 'fell'); const d = ev.find((e) => e.type === 'death' && e.id === 1); ok(d && d.how === 'fall', 'died from the fall');
  ok(RG.pt(b.rag, RG.P.PELVIS)[1] < -2, 'body went over the edge');
});
t('throw into the spikes hurts (or impales)', () => {
  const m = yard('knight', 'knight', { hpMult: 1 }); const [a, b] = m.fighters; a.x = 7.8; a.z = 0; a.yaw = Math.PI / 2; b.x = 9.0; b.z = 0; b.yaw = -Math.PI / 2; run(m, 3);
  const hp0 = b.hp; const ev = run(m, 120, seq([[0, 'gb'], [40, 'gb', { mx: 1 }]]));
  ok(ev.some((e) => e.type === 'spikes' && e.id === 1), 'spiked'); ok(b.hp <= hp0 - R.C.SPIKE_DMG + 1, 'damage');
});
t('wall splat staggers', () => {
  const m = yard('knight'); const [a, b] = m.fighters; a.x = -7.8; a.z = 0; a.yaw = -Math.PI / 2; b.x = -9.0; b.z = 0; b.yaw = Math.PI / 2; run(m, 3);
  const ev = run(m, 90, seq([[0, 'gb'], [40, 'gb', { mx: -1 }]])); ok(ev.some((e) => e.type === 'wall' && e.id === 1), 'wall');
});
t('ragdoll: knocked down, falls, gets up', () => {
  const m = yard('reaver', 'knight', { armor: { head: 0, torso: 0, arms: 0, legs: 0 } }); const b = m.fighters[1]; b.stam = 0; b.exhausted = true; b.stamCd = 5;
  const ev = run(m, 90, seq([[0, 'heavy']]));
  ok(ev.some((e) => e.type === 'down' && e.id === 1), 'knocked down');
  const lowest = []; const ev2 = run(m, 60 * 4, (i) => { lowest.push(RG.pt(b.rag, RG.P.PELVIS)[1]); return {}; });
  ok(Math.min(...lowest) < 0.3, 'pelvis hit the ground ' + Math.min(...lowest).toFixed(2));
  ok(RG.pt(b.rag, RG.P.HEAD)[1] > 1.4, 'standing again, head at ' + RG.pt(b.rag, RG.P.HEAD)[1].toFixed(2)); eq(b.state, 'idle');
  ok(ev2.some((e) => e.type === 'getup'), 'getup event');
});
t('ragdoll stays together (bone lengths) through a whole bot duel', () => {
  const m = match({ mode: 'duel', arena: 'pit', fighters: [{ cls: 'reaver', team: 0, ctrl: 'bot', diff: 2 }, { cls: 'sohei', team: 1, ctrl: 'bot', diff: 2 }] });
  let worst = 0; run(m, 60 * 60, () => { for (const f of m.fighters) for (const b of f.rag.bones) { const d = RG.v.len(RG.v.sub(RG.pt(f.rag, b[0]), RG.pt(f.rag, b[1]))); worst = Math.max(worst, Math.abs(d - b[2])); } return {}; });
  ok(worst < 0.08, 'max bone stretch ' + worst.toFixed(3));
  for (const f of m.fighters) for (const v of f.rag.p) ok(isFinite(v), 'finite');
});
t('a hit kicks the ragdoll (reaction)', () => {
  const m = yard('knight', 'ronin', { armor: {} }); const b = m.fighters[1]; const before = RG.pt(b.rag, RG.P.HEAD);
  let maxMove = 0; run(m, 60, (i) => { if (i > 20) { const h = RG.pt(b.rag, RG.P.HEAD); maxMove = Math.max(maxMove, Math.hypot(h[0] - before[0], h[2] - before[2])); } return { 0: { stance: 1, heavy: i === 0 } }; });
  ok(maxMove > 0.08, 'head moved ' + maxMove.toFixed(3));
});
t('finisher on a downed enemy', () => {
  const m = yard('knight', 'ronin', { hpMult: 0.7, armor: {} }); const b = m.fighters[1]; b.stam = 0; b.exhausted = true; b.stamCd = 5;
  const ev = run(m, 240, seq([[0, 'heavy'], [80, 'gb']]));
  ok(ev.some((e) => e.type === 'down'), 'down'); ok(ev.some((e) => e.type === 'execStart'), 'finisher started'); const d = ev.find((e) => e.type === 'death' && e.id === 1); ok(d && d.how === 'exec', 'executed');
});
t('dodge avoids a hit in the sim', () => {
  const m = yard('knight', 'knight'); m.fighters[1].ctrl = 'player';
  const wind = Math.round(R.moveTiming(m.fighters[0], R.CLASSES.knight.moves.heavy).windup * 60);
  const ev = run(m, 90, (i) => ({ 0: { heavy: i === 0 }, 1: { dodge: i === wind - 6, mx: 1 } }));
  ok(ev.some((e) => e.type === 'dodged' || e.type === 'whiff'), 'avoided'); ok(!ev.some((e) => e.type === 'hit'), 'no hit');
});
t('bleeding drains health over time', () => {
  const m = yard('ronin', 'knight', { armor: {} }); run(m, 60, seq([[0, 'heavy']])); const b = m.fighters[1]; ok(b.bleed > 0, 'bleeding'); const hp = b.hp; run(m, 120); ok(b.hp < hp, 'lost health');
});
t('exhaustion from spamming', () => { const m = yard('reaver'); run(m, 400, (i) => ({ 0: { heavy: i % 20 === 0 } })); ok(m.fighters[0].exhausted || m.fighters[0].stam < 40, 'stamina ' + m.fighters[0].stam); });
t('full bot duels run to a winner (best of 5)', () => {
  const pairs = [['ronin', 'knight', 2, 1, 'courtyard'], ['sohei', 'reaver', 1, 1, 'pit'], ['knight', 'reaver', 2, 2, 'dojo'], ['ronin', 'sohei', 0, 2, 'dojo']];
  for (const [a, b, da, db, ar] of pairs) {
    const m = match({ mode: 'duel', arena: ar, seed: 11, fighters: [{ cls: a, team: 0, ctrl: 'bot', diff: da }, { cls: b, team: 1, ctrl: 'bot', diff: db }] });
    const ev = run(m, 60 * 60 * 12);
    ok(m.over, `${a} v ${b} finished`); ok(m.winner === 0 || m.winner === 1); eq(m.score[m.winner], 3);
    ok(ev.filter((e) => e.type === 'roundEnd').length >= 3, 'at least 3 rounds');
  }
});
t('hard bots beat easy bots most of the time', () => {
  let hard = 0; for (let s = 1; s <= 6; s++) { const m = match({ mode: 'duel', arena: 'courtyard', seed: s, fighters: [{ cls: 'knight', team: 0, ctrl: 'bot', diff: 2 }, { cls: 'knight', team: 1, ctrl: 'bot', diff: 0 }] }); run(m, 60 * 60 * 12); if (m.winner === 0) hard++; }
  ok(hard >= 4, 'hard won ' + hard + '/6');
});
t('bots block, parry (hard), feint and guard break', () => {
  const tally = {}; for (let s = 1; s <= 4; s++) { const m = match({ mode: 'duel', arena: 'courtyard', seed: s, fighters: [{ cls: 'ronin', team: 0, ctrl: 'bot', diff: 2 }, { cls: 'knight', team: 1, ctrl: 'bot', diff: 2 }] }); for (const e of run(m, 60 * 60 * 6)) tally[e.type] = (tally[e.type] || 0) + 1; }
  for (const k of ['block', 'parry', 'feint', 'gb', 'dodge', 'hit']) ok(tally[k] > 0, k + ' seen ' + (tally[k] || 0));
});
t('brawl 2v2 with bots finishes', () => {
  const m = match({ mode: 'brawl', arena: 'courtyard', seed: 5, fighters: [{ cls: 'ronin', team: 0, ctrl: 'bot', diff: 1 }, { cls: 'knight', team: 0, ctrl: 'bot', diff: 1 }, { cls: 'sohei', team: 1, ctrl: 'bot', diff: 1 }, { cls: 'reaver', team: 1, ctrl: 'bot', diff: 1 }] });
  run(m, 60 * 60 * 12); ok(m.over, 'over'); eq(m.score[m.winner], 2);
});
t('gauntlet wave match resolves', () => {
  const specs = R.waveSpec(4, () => 0.4);
  const m = match({ mode: 'gauntlet', arena: 'pit', winsNeeded: 1, roundTime: 0, fighters: [{ cls: 'knight', team: 0, ctrl: 'bot', diff: 2, armor: { head: 3, torso: 3, arms: 2, legs: 2 }, wTier: 3 }].concat(specs.map((s) => ({ cls: s.cls, team: 1, ctrl: 'bot', diff: s.diff, armor: s.armor, wTier: s.wTier, hpMult: s.hpMult, peasant: s.peasant }))) });
  run(m, 60 * 60 * 5); ok(m.over, 'over');
});
t('same seed, same fight (deterministic sim)', () => {
  const go = () => { const m = match({ mode: 'duel', arena: 'dojo', seed: 99, fighters: [{ cls: 'ronin', team: 0, ctrl: 'bot', diff: 2 }, { cls: 'reaver', team: 1, ctrl: 'bot', diff: 2 }] }); run(m, 60 * 30); return m.fighters.map((f) => f.hp.toFixed(4) + f.state).join('|'); };
  eq(go(), go());
});

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL ' + f);
process.exit(fail ? 1 : 0);
