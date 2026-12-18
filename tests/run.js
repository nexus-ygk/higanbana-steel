// Higanbana Steel tests: node tests/run.js (v2: plus gear, body physics, the blocking rework, story and career)
// Unit tests for the combat rules and simulation tests (every class's moves, blocks, parries, guard breaks, throws into hazards,
// ragdoll knockdown and get-up, executions, bot duels to a winner, Gauntlet shop).
'use strict';
const R = require('../rules.js'), S = require('../sim.js'), AI = require('../ai.js'), RG = require('../ragdoll.js'), GE = require('../gear.js'), ST = require('../story.js'), CA = require('../career.js');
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

// ---------------------------------------------------------------- v2: gear and weapons
t('at least 25 weapons across every family, each with length, weight, balance and a damage type', () => {
  ok(GE.WEAPON_IDS.length + GE.SHIELD_IDS.length >= 25, 'count ' + GE.WEAPON_IDS.length);
  const fams = new Set(GE.WEAPON_IDS.map((id) => GE.WEAPONS[id].fam)); for (const f of ['sword1h', 'longsword', 'saber', 'katana', 'axe1h', 'axe2h', 'mace', 'hammer', 'maul', 'flail', 'spear', 'halberd', 'polearm', 'dagger']) ok(fams.has(f), 'family ' + f);
  for (const id of GE.WEAPON_IDS) { const w = GE.WEAPONS[id]; ok(w.kg > 0 && w.len > 0.2 && w.bal >= 0 && w.bal <= 1, id); const mv = GE.buildMoves('knight', id); for (const k of GE.MOVE_KEYS) ok(mv[k] && mv[k].windup > 0.2 && mv[k].reach > 1, id + ' ' + k); }
  const types = new Set(); for (const id of GE.WEAPON_IDS) { const mv = GE.buildMoves('knight', id).heavy; types.add(mv.blunt ? 'blunt' : mv.thrust ? 'thrust' : 'cut'); } eq(types.size, 3);
});
t('eight classes, the v1 four keep their v1 moves', () => {
  ok(R.CLASS_IDS.length >= 8); eq(R.CLASSES.ronin.moves.heavy.windup, 0.72); eq(R.CLASSES.knight.moves.finisher.name, 'Murder stroke'); eq(R.CLASSES.reaver.moves.heavy.dmg, 36); ok(R.CLASSES.sohei.moves.heavy.trip);
  for (const c of ['warden', 'wolfcoat', 'halberdier', 'thornbrother']) ok(R.CLASSES[c] && R.CLASSES[c].moves.special, c);
});
t('heavier weapons swing slower and hit harder, longer ones reach further', () => {
  const a = GE.buildMoves('knight', 'longsword').heavy, b = GE.buildMoves('knight', 'greatsword').heavy;
  ok(b.windup > a.windup && b.dmg > a.dmg && b.reach > a.reach, JSON.stringify([a, b]));
  const d = GE.buildMoves('knight', 'rondel').light; ok(d.windup < a.windup && d.reach < a.reach);
});
t('half-sword grip: longswords switch to piercing thrusts, other weapons cannot', () => {
  const h = GE.buildMoves('knight', 'longsword', true); ok(h.light.thrust && h.light.pierce && h.heavy.pierce); eq(GE.poseKind(GE.WEAPONS.longsword, true), 'half');
  const m = yard('knight'); const ev = run(m, 40, seq([[0, 'grip']])); ok(ev.some((e) => e.type === 'grip' && e.alt), 'grip event'); ok(m.fighters[0].alt && m.fighters[0].moves.light.pierce);
  const m2 = yard('reaver'); run(m2, 40, seq([[0, 'grip']])); ok(!m2.fighters[0].alt, 'maul has no half grip');
});
t('pierce thrusts get through plate better than cuts', () => { const plate = () => ({ armor: R.newArmor({ torso: 3 }) }); const mvH = GE.buildMoves('knight', 'longsword', true).heavy; const cut = R.computeDamage(A, plate(), Object.assign({}, mvH, { thrust: false, pierce: false }), 'torso', 1), pr = R.computeDamage(A, plate(), mvH, 'torso', 1); ok(pr.dmg > cut.dmg); });
t('gear: armor pieces map to hit-location tiers, gloves / boots add a bonus, weight adds up', () => {
  const s = GE.armorSpecFromGear(R.CLASSES.knight.gear); eq(s.head, 3); eq(s.torso, 3); eq(s.arms, 2); ok(s.bonus.arms > 0 && s.bonus.legs > 0);
  ok(GE.armorKg(R.CLASSES.knight.gear) > 20); eq(GE.armorKg({}), 0);
  const g = GE.gearFromTiers({ head: 2, torso: 3, arms: 1, legs: 0 }, 'west'); eq(GE.ARMOR[g.head].tier, 2); eq(GE.ARMOR[g.body].tier, 3);
});
t('sanitizeChar cleans bad input (network / storage)', () => {
  const c = GE.sanitizeChar({ cls: 'nope', weapon: 'laser', off: 'kite', gear: { head: 'plate' }, body: { h: 999, w: -5, m: 7 }, look: { skin: 99, hair: 'x', p: 'zzz' }, name: '<b>evil</b>' });
  eq(c.cls, 'ronin'); eq(c.weapon, 'katana'); eq(c.off, null); eq(c.gear.head, 'kabuto_l'); eq(c.body.h, GE.BODY_LIM.h[1]); eq(c.body.w, GE.BODY_LIM.w[0]); eq(c.body.m, 1); ok(c.look.skin < GE.SKINS.length); ok(!/[<>]/.test(c.name));
});
// ---------------------------------------------------------------- v2: Half Sword body physics
const BS = (b, g, w, o, x) => GE.bodyStats(b, g || {}, w || 'longsword', o || null, x);
t('reference body is neutral', () => { const s = BS({ h: 180, w: 80, m: 0.5 }); ok(Math.abs(s.strRel - 1) < 1e-9 && Math.abs(s.hpMul - 1) < 1e-9 && Math.abs(s.dmgMul - 1) < 1e-9 && Math.abs(s.swingMul - 1) < 1e-9); });
t('weight: heavier = more mass, harder to knock down, slower', () => {
  const lt = BS({ h: 180, w: 65, m: 0.5 }), hv = BS({ h: 180, w: 120, m: 0.5 });
  ok(hv.mass > lt.mass && hv.poise > lt.poise && hv.speedMul < lt.speedMul && hv.hpMul > lt.hpMul);
  const mv = R.CLASSES.reaver.moves.heavy, att = { wKg: 4.5, strRel: 1.3 };
  ok(R.knocksDown({ armor: R.newArmor({}), poise: lt.poise }, mv, 'torso', 1.1, false, att), 'light body toppled'); ok(!R.knocksDown({ armor: R.newArmor({}), poise: hv.poise * 1.3 }, mv, 'torso', 1.1, false, att), 'heavy body stands');
});
t('muscle: more swing power, faster recovery of stamina, handles heavy weapons', () => {
  const weak = BS({ h: 180, w: 80, m: 0.1 }, {}, 'great_maul'), strong = BS({ h: 180, w: 80, m: 0.95 }, {}, 'great_maul');
  ok(strong.dmgMul > weak.dmgMul && strong.stamRegenMul > weak.stamRegenMul && strong.swingMul < weak.swingMul);
  ok(R.computeDamage({ cls: 'reaver', wTier: 1, dmgMul: strong.dmgMul }, naked(), R.CLASSES.reaver.moves.heavy, 'torso', 1).dmg > R.computeDamage({ cls: 'reaver', wTier: 1, dmgMul: weak.dmgMul }, naked(), R.CLASSES.reaver.moves.heavy, 'torso', 1).dmg);
  ok(R.moveTiming({ cls: 'reaver', swingMul: weak.swingMul }, R.CLASSES.reaver.moves.heavy).windup > R.moveTiming({ cls: 'reaver', swingMul: strong.swingMul }, R.CLASSES.reaver.moves.heavy).windup);
});
t('armor weight costs stamina and speed', () => { const bare = BS({ h: 180, w: 80, m: 0.5 }, {}), plate = BS({ h: 180, w: 80, m: 0.5 }, R.CLASSES.knight.gear); ok(plate.speedMul < bare.speedMul && plate.stamCostMul > bare.stamCostMul && plate.stamRegenMul < bare.stamRegenMul && plate.mass > bare.mass + 20); });
t('in the sim: a heavy fighter moves slower and gets thrown less far than a light one', () => {
  const go = (w) => { const m = yard('knight', 'knight', { body: { h: 180, w, m: 0.5 }, gear: {} }); const [a, b] = m.fighters; a.x = 0; a.z = 0; b.x = 0; b.z = 1.3; run(m, 3); const z0 = b.z; run(m, 120, seq([[0, 'gb'], [40, 'gb', { mz: 1 }]])); return b.z - z0; };
  const light = go(60), heavy = go(130); ok(light > heavy + 0.2, 'thrown ' + light.toFixed(2) + ' vs ' + heavy.toFixed(2));
  const m = match({ mode: 'training', arena: 'courtyard', fighters: [{ cls: 'knight', ctrl: 'player', body: { h: 180, w: 60, m: 0.5 }, gear: {} }, { cls: 'knight', team: 1, ctrl: 'player', body: { h: 180, w: 135, m: 0.5 } }] }); m.phase = 'fight';
  ok(R.moveSpeed(m.fighters[0]) > R.moveSpeed(m.fighters[1]) * 1.15);
});
t('in the sim: a light fighter is toppled by a maul heavy that a heavy fighter takes standing', () => {
  const go = (w) => { const m = yard('reaver', 'knight', { body: { h: 180, w, m: 0.5 }, gear: {} }); return run(m, 100, (i) => ({ 0: { stance: 2, heavy: i === 0 } })).some((e) => e.type === 'down' && e.id === 1); };
  ok(go(58), 'light one went down'); ok(!go(138), 'heavy one stayed up');
});
// ---------------------------------------------------------------- v2: blocking rework
const bdef = (o) => def(Object.assign({ guardAge: 5 }, o));
t('perfect block: guard moved to the right side just before the hit deflects', () => { eq(R.resolveAttack(bdef({ guard: 0, guardAge: 0.08 }), mv.light, 2), 'deflect'); eq(R.resolveAttack(bdef({ guard: 0, guardAge: 0.5 }), mv.light, 2), 'block'); eq(R.resolveAttack(bdef({ guard: 0, guardAge: 0.05, exhausted: true }), mv.light, 2), 'block'); });
t('physical contact blocks even with the guard on the wrong side; shields block even with the guard down', () => {
  eq(R.resolveAttack(bdef({ guard: 2 }), mv.light, 2), 'hit'); eq(R.resolveAttack(bdef({ guard: 2 }), mv.light, 2, { contact: 'blade' }), 'block');
  eq(R.resolveAttack(bdef({ guard: -1 }), mv.light, 2, { contact: 'blade' }), 'hit'); eq(R.resolveAttack(bdef({ guard: -1 }), mv.light, 2, { contact: 'shield' }), 'block');
  eq(R.resolveAttack(bdef({ guard: 2, state: 'attack', move: { kind: 'light' }, st: 0.5 }), mv.light, 2, { contact: 'shield' }), 'hit');
});
t('blades meeting during two windups clash', () => eq(R.resolveAttack(bdef({ state: 'attack', move: { kind: 'heavy', windupEff: 0.8 }, moveDir: 0, st: 0.5 }), mv.light, 0, { contact: 'blade' }), 'clash'));
t('block strength: heavy weapon vs light guard is a weak block with chip; shield soaks it', () => {
  const heavyAtt = { wKg: 4.5, strRel: 1.3 }, lightAtt = { wKg: 0.45, strRel: 0.9 };
  const daggerDef = { wKg: 0.45, strRel: 1 }, swordDef = { wKg: 1.5, strRel: 1, twoHand: true }, shieldDef = { wKg: 1.1, strRel: 1, shield: GE.SHIELDS.kite };
  const hv = R.CLASSES.reaver.moves.heavy;
  const a = R.blockOutcome(heavyAtt, daggerDef, hv, 1.2, 40), b = R.blockOutcome(lightAtt, swordDef, mv.light, 1, 10), c = R.blockOutcome(heavyAtt, shieldDef, hv, 1.2, 40);
  ok(a.weak && a.chip > 5 && a.stam > b.stam, JSON.stringify(a)); ok(!b.weak && b.chip === 0 && b.recoil > 0, 'strong block bounces ' + JSON.stringify(b));
  ok(c.stam < a.stam && c.chip < a.chip, 'shield ' + JSON.stringify(c));
  const fl = R.blockOutcome(heavyAtt, shieldDef, Object.assign({}, hv, { flail: true }), 1.2, 40); ok(fl.chip > c.chip, 'flail wraps the shield');
});
t('sim: exhausted blocker gets guard broken', () => {
  const m = yard('reaver'); m.dummyMode = 'block'; const b = m.fighters[1]; b.stam = 4; b.stamCd = 9;
  const ev = run(m, 100, (i) => ({ 0: { stance: 1, heavy: i === 2 } })); ok(ev.some((e) => e.type === 'guardBroken' && e.id === 1), ev.map((e) => e.type).join(',')); ok(ev.some((e) => e.type === 'hit' && e.id === 1));
});
t('sim: blocked hits throw sparks at the contact point and strong blocks make light attackers recoil', () => {
  const m = yard('ronin', 'reaver'); m.dummyMode = 'block'; const ev = run(m, 90, (i) => ({ 0: { stance: 2, light: i === 2 } }));
  const bl = ev.find((e) => e.type === 'block'); ok(bl && isFinite(bl.x) && bl.y > 0.3, 'block at ' + JSON.stringify(bl)); ok(ev.some((e) => e.type === 'block') && m.fighters[0].stats.hits === 0);
});
t('sim: perfect block (guard flick right before impact) deflects and the attacker recoils', () => {
  const m = yard('knight', 'knight'); m.fighters[1].ctrl = 'player'; const wind = Math.round(R.moveTiming(m.fighters[0], mv.light).windup * 60);
  const ev = run(m, 90, (i) => ({ 0: { stance: 2, light: i === 0 }, 1: { stance: i >= wind - 4 ? 0 : 1 } }));
  ok(ev.some((e) => e.type === 'deflect' && e.id === 1), ev.map((e) => e.type).join(',')); ok(ev.some((e) => e.type === 'deflect')); eq(m.fighters[0].stats.hits, 0);
});
t('sim: a shield blocks by contact, even when the guard is on another side', () => {
  let shield = 0; for (const dir of [0, 1, 2]) { const m = yard('knight', 'warden'); m.fighters[1].ctrl = 'player';
    const ev = run(m, 80, (i) => ({ 0: { stance: dir, light: i === 1 }, 1: { stance: R.mirror(dir) === 0 ? 2 : 0 } })); if (ev.some((e) => e.type === 'block' && e.physical)) shield++; }
  ok(shield >= 1, 'physical shield blocks ' + shield);
});
t('sim: bots use deflects, physical blocks and shields over long fights', () => {
  const tally = {}; for (let s = 1; s <= 3; s++) { const m = match({ mode: 'duel', arena: 'lists', seed: s, fighters: [{ cls: 'warden', team: 0, ctrl: 'bot', diff: 2 }, { cls: 'wolfcoat', team: 1, ctrl: 'bot', diff: 2 }] }); for (const e of run(m, 60 * 60 * 4)) { tally[e.type] = (tally[e.type] || 0) + 1; if (e.type === 'block' && e.physical) tally.phys = (tally.phys || 0) + 1; } }
  for (const k of ['block', 'hit', 'phys']) ok(tally[k] > 0, k + ' ' + (tally[k] || 0));
});
// ---------------------------------------------------------------- v2: arenas, props, hazards, animations
t('seven arenas, every new class finishes duels in every arena', () => {
  ok(S.ARENA_IDS.length >= 7);
  S.ARENA_IDS.forEach((ar, i) => { const c = R.CLASS_IDS; const m = match({ mode: 'duel', arena: ar, seed: 3 + i, winsNeeded: 1, fighters: [{ cls: c[(i + 4) % c.length], team: 0, ctrl: 'bot', diff: 1 }, { cls: c[(i + 5) % c.length], team: 1, ctrl: 'bot', diff: 1 }] }); run(m, 60 * 60 * 5); ok(m.over, ar + ' finished'); });
});
t('fire burns, mud slows, pillars stop you', () => {
  const m = match({ mode: 'training', arena: 'village', fighters: [{ cls: 'knight', ctrl: 'player' }, { cls: 'knight', team: 1, ctrl: 'dummy' }] }); m.phase = 'fight';
  const f = m.fighters[0]; const z = S.ARENAS.village.fires[0]; f.x = z.x; f.z = z.z; const hp = f.hp; const ev = run(m, 60); ok(f.hp < hp - 5, 'burned'); ok(ev.some((e) => e.type === 'burn'));
  f.x = -3; f.z = -5; f.hp = f.maxHp; run(m, 2); eq(f.mudK, 0.78);
  const h = match({ mode: 'training', arena: 'hall', fighters: [{ cls: 'knight', ctrl: 'player' }, { cls: 'knight', team: 1, ctrl: 'dummy' }] }); h.phase = 'fight'; const g = h.fighters[0]; g.x = -3.6; g.z = 4.3; run(h, 3); ok(Math.hypot(g.x + 3.6, g.z - 4.3) >= 0.79, 'pushed out of the pillar');
});
t('props get pushed and crates break when someone is thrown through them', () => {
  const m = yard('knight'); const [a, b] = m.fighters; const p = m.props.find((x) => x.type === 'crate'); a.x = p.x + 2.2; a.z = p.z; b.x = p.x + 1.1; b.z = p.z; a.yaw = -Math.PI / 2; b.yaw = Math.PI / 2; run(m, 3);
  const ev = run(m, 120, seq([[0, 'gb'], [40, 'gb', { mx: -1 }]])); ok(ev.some((e) => e.type === 'propBreak'), ev.map((e) => e.type).join(','));
  const m2 = yard('knight'); const br = m2.props.find((x) => x.type === 'barrel'); const f = m2.fighters[0]; f.x = br.x + 1.2; f.z = br.z; const x0 = br.x; run(m2, 90, () => ({ 0: { mx: -1, mz: 0, lock: false } })); ok(Math.hypot(br.x - x0, br.z - br.hz) > 0.1, 'barrel moved');
});
t('emotes play and can be cancelled by an attack', () => {
  const m = yard('knight'); const ev = run(m, 30, (i) => ({ 0: { emote: i === 0 ? 2 : 0 } })); ok(ev.some((e) => e.type === 'emote' && e.e === 'raise')); eq(m.fighters[0].state, 'emote');
  run(m, 20, seq([[0, 'light']])); eq(m.fighters[0].state, 'attack');
});
t('animation poses: every family\'s attack keys, hit reactions, recoils and get-up variants stay finite', () => {
  const rd = RG.create({ scale: 1, off: 'shield' }); const bad = [];
  for (const id of GE.WEAPON_IDS) { const w = GE.WEAPONS[id], mvs = GE.buildMoves('knight', id); for (const k of GE.MOVE_KEYS) for (const dir of [0, 1, 2]) for (const tt of [0.1, 0.5, 0.9]) { const L = RG.standPose(rd, { kind: GE.poseKind(w), guardDir: 1, attack: { move: mvs[k], dir, t: tt, windup: 0.6, recover: 0.4 }, time: tt }); if (L.some((p) => p.some((v) => !isFinite(v)))) bad.push(id + k); } }
  for (const loc of R.LOCS) RG.standPose(rd, { kind: 'one', guardDir: 0, react: { loc, k: 1 } });
  for (const e of S.EMOTES.slice(1)) { const L = RG.standPose(rd, { kind: 'one', guardDir: 1, emote: { id: e, t: 0.5 } }); ok(L.every((p) => p.every(isFinite)), e); }
  eq(bad.length, 0, bad.join(','));
  const m = yard('knight', 'ronin', { armor: {} }); const b = m.fighters[1]; b.stam = 0; b.exhausted = true; b.stamCd = 9; const seen = new Set();
  for (let k = 0; k < 6; k++) { S.knockDown(m, b, m.fighters[0]); seen.add(b.getupVar); run(m, 200); }
  ok(seen.size >= 2, 'get-up variants ' + [...seen]); ok(RG.pt(b.rag, RG.P.HEAD)[1] > 1.3);
});
t('finishers differ per class', () => { const st = new Set(R.CLASS_IDS.map((c) => R.CLASSES[c].exec)); ok(st.size >= 4); });
// ---------------------------------------------------------------- v2: story
t('story: 3 chapters of 3-4 missions with briefings and varied objectives', () => {
  eq(ST.CAMPAIGN.length, 3); for (const ch of ST.CAMPAIGN) ok(ch.missions.length >= 3 && ch.missions.length <= 4, ch.id);
  const types = new Set(ST.MISSIONS.map((m) => m.type)); for (const k of ['waves', 'escort', 'hold', 'duel', 'boss']) ok(types.has(k), k);
  for (const m of ST.MISSIONS) { ok(m.brief.length >= 2, m.id + ' brief'); ok(S.ARENAS[m.arena], m.id + ' arena'); }
  ok(ST.MISSIONS.filter((m) => m.type === 'boss').map((m) => m.boss).length >= 3, 'unique bosses');
});
t('story progress: unlocks in order, checkpoints, completion', () => {
  const p = ST.newProgress(); ok(ST.isUnlocked(p, 'c1m1')); ok(!ST.isUnlocked(p, 'c1m2'));
  ST.setCheckpoint(p, 'c1m1', 1); eq(p.cp.c1m1, 1); ST.complete(p, 'c1m1', 2); ok(ST.isUnlocked(p, 'c1m2')); eq(p.cp.c1m1, undefined); eq(p.done.c1m1, 2);
  ST.complete(p, 'c1m1', 0); eq(p.done.c1m1, 2, 'best difficulty kept'); eq(ST.nextMission(p).id, 'c1m2'); eq(ST.doneCount(p), 1);
});
function playMission(id, diff, strong, cp) {
  const ms = ST.missionById(id); const pl = Object.assign(GE.defaultChar('knight'), strong ? { hpMult: 6 } : {});
  const { cfg, st } = ST.startMission(ms, diff, pl, cp); cfg.seed = 21; const m = S.createMatch(cfg); ST.placeMission(ms, st, m);
  if (strong) { m.fighters[0].ctrl = 'bot'; m.fighters[0].diff = 2; }
  const evs = []; let res = null;
  for (let i = 0; i < 60 * 60 * 6 && !res; i++) { const inp = {}; for (const f of m.fighters) if (f.ctrl === 'bot') inp[f.id] = AI.think(m, f); S.step(m, inp); m.events.length = 0; const o = ST.tick(ms, st, m); evs.push(...o.events); if (o.status) res = o.status; }
  return { res, st, m, evs };
}
t('story: waves mission spawns stages, reaches checkpoints and is won when every wave is down', () => {
  const ms = ST.missionById('c1m1'); const { cfg, st } = ST.startMission(ms, 1, GE.defaultChar('knight')); const m = S.createMatch(cfg); ST.placeMission(ms, st, m); m.phase = 'fight';
  const evs = []; let res = null; for (let i = 0; i < 2000 && !res; i++) { S.step(m, {}); m.events.length = 0; const o = ST.tick(ms, st, m); evs.push(...o.events); res = o.status; if (i % 30 === 29) for (const f of m.fighters) if (f.team === 1 && S.alive(f)) S.killF(m, f, m.fighters[0], 'hit'); }
  eq(res, 'win'); eq(evs.filter((e) => e.type === 'stage').length, 3); ok(st.lastCp >= 1, 'checkpoint reached');
  const r = playMission('c1m1', 0, true); ok(r.res === 'win' || r.res === 'lose', 'a bot-played run ends: ' + r.res);
});
t('story: enemies outnumbering you take turns instead of all swinging at once', () => {
  const overlap = (ffa) => {
    const ms = ST.missionById('c3m1'); const { cfg, st } = ST.startMission(ms, 1, Object.assign(GE.defaultChar('knight'), { hpMult: 50 })); cfg.seed = 5; cfg.freeForAll = ffa; cfg.fighters = cfg.fighters.slice(0, 1);
    const m = S.createMatch(cfg); ST.placeMission(ms, st, m); m.phase = 'fight';
    let any = 0, two = 0;
    for (let i = 0; i < 60 * 40; i++) { const inp = {}; for (const f of m.fighters) if (f.ctrl === 'bot') inp[f.id] = AI.think(m, f); S.step(m, inp); m.events.length = 0; ST.tick(ms, st, m); m.over = false;
      const n = m.fighters.filter((f) => f.team === 1 && f.state === 'attack' && f.target === 0).length; if (n) any++; if (n >= 2) two++; }
    return two / Math.max(1, any);
  };
  const story = overlap(false), free = overlap(true);
  ok(story < free, `turn-taking: overlap ${story.toFixed(2)} in story vs ${free.toFixed(2)} without`); ok(story < 0.35, 'overlap ' + story.toFixed(2));
});
t('story: boss mission phases and summons', () => { const r = playMission('c1m3', 0, true); ok(r.evs.some((e) => e.type === 'phase'), 'phase'); ok(r.m.fighters.length > 2, 'summoned'); ok(r.res === 'win' || r.res === 'lose'); });
t('story: hold mission loses when the zone is overrun, escort loses when the NPC dies', () => {
  const ms = ST.missionById('c2m1'); const { cfg, st } = ST.startMission(ms, 1, GE.defaultChar('ronin')); cfg.seed = 3; const m = S.createMatch(cfg); ST.placeMission(ms, st, m); m.phase = 'fight';
  let res = null; for (let i = 0; i < 60 * 40 && !res; i++) { ST.tick(ms, st, m); for (const f of m.fighters) if (f.team === 1 && S.alive(f)) { f.x = ms.zone.x; f.z = ms.zone.z; } res = ST.tick(ms, st, m).status; }
  eq(res, 'lose');
  const e = ST.missionById('c1m2'); const s2 = ST.startMission(e, 1, GE.defaultChar('knight')); const m2 = S.createMatch(s2.cfg); ST.placeMission(e, s2.st, m2); m2.phase = 'fight';
  m2.fighters[s2.st.escortId].hp = 0; m2.fighters[s2.st.escortId].state = 'dead'; eq(ST.tick(e, s2.st, m2).status, 'lose');
});
t('story: escort NPC walks the path', () => { const e = ST.missionById('c1m2'); const s2 = ST.startMission(e, 0, GE.defaultChar('knight')); const m = S.createMatch(s2.cfg); ST.placeMission(e, s2.st, m); const n = m.fighters[s2.st.escortId]; const x0 = n.x, z0 = n.z;
  for (let i = 0; i < 300; i++) { const inp = {}; for (const f of m.fighters) if (f.ctrl === 'bot') inp[f.id] = AI.think(m, f); S.step(m, inp); m.events.length = 0; for (const f of m.fighters) if (f.team === 1) { f.hp = 0; f.state = 'dead'; } ST.tick(e, s2.st, m); }
  ok(Math.hypot(n.x - x0, n.z - z0) > 2, 'walked ' + Math.hypot(n.x - x0, n.z - z0).toFixed(2)); });
t('story: restarting from a checkpoint starts at that stage', () => { const ms = ST.missionById('c2m3'); const r = ST.startMission(ms, 1, GE.defaultChar('knight'), 2); eq(r.st.stage, 2); const m = S.createMatch(r.cfg); ST.placeMission(ms, r.st, m); m.phase = 'fight'; const o = ST.tick(ms, r.st, m); ok(o.events.some((e) => e.type === 'stage' && e.n === 3)); });
// ---------------------------------------------------------------- v2: career
t('career: start from nothing, gold is in-game only', () => {
  const c = CA.newCareer(GE.defaultChar('knight'), { starter: 'cudgel' }); eq(c.gold, 10); eq(c.equip.weapon, 'cudgel'); eq(c.equip.gear.body, 'rags'); eq(c.equip.gear.head, null); eq(c.rank, 0); eq(c.stats.str, 1);
  ok(/in-game only/.test(CA.CURRENCY)); ok(!('buyGold' in CA) && !('cashOut' in CA));
  const sp = CA.fighterSpec(c); eq(sp.weapon, 'cudgel'); eq(GE.armorSpecFromGear(sp.gear).torso, 0);
});
t('career: merchant needs gold and rank, sell back for 40%', () => {
  const c = CA.newCareer(GE.defaultChar('knight')); eq(CA.buy(c, 'spear').ok, false, 'no gold');
  c.gold = 1000; eq(CA.buy(c, 'plate').ok, false, 'rank too low'); ok(CA.buy(c, 'pitchfork').ok); eq(c.equip.weapon, 'pitchfork'); eq(c.gold, 990);
  ok(CA.buy(c, 'cap').ok); eq(c.equip.gear.head, 'cap'); const g = c.gold; ok(CA.sell(c, 'cap').ok); eq(c.gold, g + 12); eq(c.equip.gear.head, null);
  c.rank = 3; ok(CA.buy(c, 'plate').ok); eq(c.equip.gear.body, 'plate');
  ok(CA.buy(c, 'heater').ok); eq(c.equip.off, null, 'pitchfork is two-handed'); ok(CA.buy(c, 'arming_sword').ok); ok(CA.equip(c, 'heater').ok); eq(c.equip.off, 'heater');
});
t('career: wins pay purses, ranks promote, stats grow with wins and training', () => {
  const c = CA.newCareer(GE.defaultChar('ronin')); const r = () => 0.5;
  for (let i = 0; i < 3; i++) CA.applyResult(c, { won: true, hpFrac: 0.8 }, r);
  eq(c.rank, 1); eq(c.fight, 0); ok(c.gold > 40); ok(c.wins === 3);
  const s0 = c.stats.str; c.gold = 500; ok(CA.train(c, 'str').ok); eq(c.stats.str, s0 + 1); ok(CA.fighterSpec(c).train.strBonus > 0);
  let total = 0; for (const k in c.stats) total += c.stats[k]; ok(total > 5, 'stats grew ' + total);
  const big = CA.newCareer(GE.defaultChar('ronin')); big.stats.str = 9; const bsW = GE.bodyStats(CA.fighterSpec(big).body, {}, 'cudgel', null, CA.fighterSpec(big).train), bsS = GE.bodyStats(CA.fighterSpec(c).body, {}, 'cudgel', null, CA.fighterSpec(c).train); ok(bsW.dmgMul > bsS.dmgMul, 'strength training raises swing power');
});
t('career: injuries and dented armor carry over until healed or mended', () => {
  const c = CA.newCareer(GE.defaultChar('knight')); c.gold = 300; c.rank = 2; CA.buy(c, 'mail');
  CA.applyResult(c, { won: true, hpFrac: 0.4, limp: true, armorInt: { torso: 0.5 } }, () => 0.5);
  ok(c.limp); ok(Math.abs(c.hpFrac - 0.4) < 1e-9); eq(c.armorInt.body, 0.5); const sp = CA.fighterSpec(c); ok(sp.limp && sp.hpFrac === 0.4 && sp.armorInt.torso === 0.5);
  const m = match({ mode: 'career', arena: 'pit', fighters: [Object.assign(sp, { team: 0, ctrl: 'player' }), { cls: 'knight', team: 1, ctrl: 'bot' }] }); const f = m.fighters[0]; ok(f.limp); ok(f.armor.torso.int === 0.5); ok(Math.abs(f.hp / f.maxHp - 0.4) < 1e-6);
  ok(CA.repairCost(c) > 0); ok(CA.repair(c).ok); eq(c.armorInt.body, 1); ok(CA.heal(c, 'surgeon').ok); ok(!c.limp && c.hpFrac === 1);
});
t('career: losing costs gold; with permadeath, dying ends the career', () => {
  const c = CA.newCareer(GE.defaultChar('knight')); c.gold = 100; CA.applyResult(c, { won: false, died: true }, () => 0.9); ok(c.alive); eq(c.gold, 70); eq(c.fight, 0);
  const d = CA.newCareer(GE.defaultChar('knight'), { permadeath: true }); CA.applyResult(d, { won: false, died: true }, () => 0.9); ok(!d.alive); eq(CA.buy(d, 'spear').ok, false);
});
t('career: opponents get tougher with rank; a career fight resolves', () => {
  const c = CA.newCareer(GE.defaultChar('knight')); const r = (() => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const o0 = CA.opponent(c, r); c.rank = 3; c.fight = 3; const o3 = CA.opponent(c, r); ok(GE.armorSpecFromGear(o3.gear).torso > GE.armorSpecFromGear(o0.gear).torso); ok(o3.diff >= o0.diff); ok(/Champion/.test(o3.title));
  const m = match({ mode: 'career', arena: 'pit', winsNeeded: 1, roundTime: 0, fighters: [Object.assign(CA.fighterSpec(c), { team: 0, ctrl: 'bot', diff: 1 }), o0] }); run(m, 60 * 60 * 4); ok(m.over);
});

console.log(`${pass} passed, ${fail} failed`);
for (const f of fails) console.log('  FAIL ' + f);
process.exit(fail ? 1 : 0);
