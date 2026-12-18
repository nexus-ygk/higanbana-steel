// Higanbana Steel v2.0: story mode, "The Red Banner". Three chapters, ten missions, an original plot. Pure data and a mission controller
// that runs alongside the sim (spawns waves, watches goals, boss phases, checkpoints) plus save-progress helpers. Browser and Node.
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const S = isNode ? require('./sim.js') : root.HGSSim;
const DIFFS = [
  { id: 'squire', name: 'Squire', desc: 'Forgiving. Slower, weaker enemies, and you can take more punishment.', bot: 0, hp: 0.8, boss: 1, player: 1.6 },
  { id: 'knight', name: 'Knight', desc: 'The intended fight. As the hero you take a little more punishment than a duelist.', bot: 1, hp: 1, boss: 2, player: 1.3 },
  { id: 'warlord', name: 'Warlord', desc: 'Hard bots, tougher enemies, no hero bonus.', bot: 2, hp: 1.2, boss: 2, player: 1 },
];
// ---------------------------------------------------------------- troops
const T = (cls, weapon, off, gear, title, body, look) => ({ cls, weapon, off, gear, title, body, look });
const G = (head, body, arms, legs, gloves, boots, tabard) => ({ head, body, arms, legs, gloves, boots, tabard });
const TROOPS = {
  boar_raider: T('wolfcoat', 'hand_axe', null, G('cap', 'leather', null, 'wraps', null, 'leather_boots', null), 'Black Boar raider', { h: 178, w: 82, m: 0.55 }, { p: 'black', s: 'russet', emblem: 'boar', hair: 'wild', beard: 'full' }),
  boar_brute: T('reaver', 'wood_axe', null, G(null, 'gambeson', 'bracers', 'leather_legs', null, 'leather_boots', null), 'Black Boar brute', { h: 188, w: 104, m: 0.6 }, { p: 'black', s: 'russet', emblem: 'boar', hair: 'shaved', beard: 'long' }),
  boar_spear: T('halberdier', 'spear', null, G('kettle', 'gambeson', null, 'wraps', null, 'leather_boots', null), 'Black Boar spearman', { h: 176, w: 76, m: 0.5 }, { p: 'black', s: 'russet', emblem: 'boar', hair: 'short', beard: 'stubble' }),
  boar_club: T('warden', 'cudgel', 'buckler', G('hood', 'tunic', null, 'wraps', null, null, null), 'Black Boar cutthroat', { h: 172, w: 70, m: 0.45 }, { p: 'russet', s: 'black', hair: 'long', beard: 'stubble' }),
  thorn_soldier: T('warden', 'arming_sword', 'round_shield', G('nasal', 'mail', null, 'leather_legs', 'leather_gloves', 'leather_boots', 'tabard'), 'Thorn soldier', { h: 180, w: 82, m: 0.55 }, { p: 'black', s: 'crimson', pattern: 'fess', emblem: 'thorn' }),
  thorn_halberd: T('halberdier', 'halberd', null, G('kettle', 'brigandine', 'mail_sleeves', 'leather_legs', 'leather_gloves', 'leather_boots', 'tabard'), 'Thorn halberdier', { h: 184, w: 86, m: 0.6 }, { p: 'black', s: 'crimson', pattern: 'pale', emblem: 'thorn' }),
  thorn_knight: T('knight', 'longsword', null, G('bascinet', 'plate', 'mail_sleeves', 'mail_legs', 'gauntlets', 'sabatons', 'surcoat'), 'Thorn knight', { h: 182, w: 86, m: 0.6 }, { p: 'black', s: 'crimson', pattern: 'chevron', emblem: 'thorn' }),
  thorn_mace: T('thornbrother', 'flanged_mace', 'heater', G('greathelm', 'brigandine', 'mail_sleeves', 'mail_legs', 'mail_mitts', 'leather_boots', 'surcoat'), 'Thorn brother', { h: 180, w: 88, m: 0.6 }, { p: 'ivory', s: 'black', pattern: 'cross', emblem: 'thorn' }),
  lancer: T('knight', 'bastard', null, G('greathelm', 'mail', 'plate_arms', 'mail_legs', 'gauntlets', 'sabatons', 'surcoat'), 'Tourney knight', { h: 182, w: 84, m: 0.6 }, { p: 'azure', s: 'gold', pattern: 'quarterly', emblem: 'star' }),
  lancer2: T('warden', 'falchion', 'heater', G('bascinet', 'brigandine', 'mail_sleeves', 'mail_legs', 'gauntlets', 'sabatons', 'tabard'), 'Tourney knight', { h: 178, w: 80, m: 0.6 }, { p: 'vert', s: 'ivory', pattern: 'bend', emblem: 'tower' }),
};
// story cast
const CAST = {
  kaito: { cls: 'ronin', name: 'Kaito', title: 'Lily exile', look: { p: 'lily', s: 'black', emblem: 'lily' } },
  kaede: { cls: 'sohei', name: 'Sister Kaede', title: 'Abbess of the Lily', weapon: 'naginata', look: { p: 'ivory', s: 'lily', emblem: 'lily', scar: 'brow' } },
  anselm: { cls: 'sohei', name: 'Brother Anselm', title: 'Hedge priest', weapon: 'cudgel', gear: G('hood', 'robe', null, 'wraps', null, null, null), body: { h: 170, w: 74, m: 0.3 }, look: { p: 'russet', s: 'ivory', hair: 'tonsure', beard: 'full', hairC: 6 } },
  gerrit: { cls: 'wolfcoat', name: 'Gerrit Half-Ear', title: 'Captain of the Black Boar', weapon: 'bearded_axe', off: 'dual', gear: G('horned', 'scale', 'bracers', 'leather_legs', 'leather_gloves', 'leather_boots', null), body: { h: 192, w: 112, m: 0.85 }, look: { p: 'black', s: 'russet', emblem: 'boar', scar: 'eye', hair: 'shaved', beard: 'forked', hairC: 1 } },
  aldric: { cls: 'halberdier', name: 'Sir Aldric', title: 'the Black Lance', weapon: 'halberd', gear: G('greathelm', 'plate', 'plate_arms', 'plate_legs', 'gauntlets', 'sabatons', 'surcoat'), body: { h: 190, w: 94, m: 0.75 }, look: { p: 'black', s: 'ivory', pattern: 'pale', emblem: 'sword' } },
  morcant: { cls: 'thornbrother', name: 'Duke Morcant', title: 'the Thorn King', weapon: 'morning_star', off: 'kite', gear: G('bascinet', 'plate', 'plate_arms', 'plate_legs', 'gauntlets', 'sabatons', 'surcoat'), body: { h: 186, w: 96, m: 0.75 }, look: { p: 'black', s: 'gold', pattern: 'bordure', emblem: 'crown', extras: { gold: true, cape: true } } },
};
// ---------------------------------------------------------------- campaign
// objective: waves (clear every stage), escort (keep the NPC alive to the end of its path), hold (keep enemies out of a zone until the
// timer runs out), duel (beat each challenger in turn), boss (kill the boss; it changes at its phase marks). Stages with cp: true are checkpoints.
const CAMPAIGN = [
  { id: 'c1', title: 'Chapter I: Ash on the Ford', intro: 'The old Count is dead, poisoned at his own table. His cousin Morcant wears the thorn crown now, and his hired swords, the Black Boar company, burn every village that kept faith with the Count.',
    missions: [
      { id: 'c1m1', title: 'The Burning of Edda\'s Ford', arena: 'village', type: 'waves',
        brief: [['', 'Edda\'s Ford, at dusk. You came for a bed and a hot meal. The Black Boar came for everything else.'], ['Boar raider', 'Burn it all! The Duke pays by the roof!'], ['', 'Survive three waves of raiders. Stay out of the fires.']],
        stages: [{ foes: ['boar_club'] }, { foes: ['boar_club', 'boar_raider'], cp: true }, { foes: ['boar_brute', 'boar_raider'] }] },
      { id: 'c1m2', title: 'The Miller\'s Road', arena: 'forest', type: 'escort',
        brief: [['Brother Anselm', 'You fight like the Count\'s own wardens. Walk with me to the old chapel and I will tell you who still keeps his faith.'], ['', 'Escort Brother Anselm across the clearing. Raiders wait in the trees.']],
        escort: { who: 'anselm', path: [[-6, -6], [-2, -4], [1, 0], [3, 5.5], [-1, 8.2]] },
        stages: [{ foes: ['boar_raider'], at: 0 }, { foes: ['boar_spear', 'boar_club'], at: 12, cp: true }, { foes: ['boar_brute'], at: 26 }] },
      { id: 'c1m3', title: 'Half-Ear', arena: 'pit', type: 'boss',
        brief: [['', 'The Boar company keeps a fighting pit at their camp. Anselm says their captain cannot refuse a challenge in front of his men.'], ['Gerrit Half-Ear', 'A nobody with a borrowed blade. I\'ll wear your ear next to my own.'], ['', 'Defeat Gerrit Half-Ear. When he bleeds, his men will join in.']],
        boss: 'gerrit', bossHp: 1.6, phases: [{ at: 0.5, speed: 1.15, summon: ['boar_club'], line: 'Gerrit roars and his men climb into the pit!' }] },
    ] },
  { id: 'c2', title: 'Chapter II: The Red Banner', intro: 'Anselm leads you east into the hills, to the hall of the Lily exiles: swordsmen from across the sea who served the old Count for three generations under a red spider-lily banner, the flower of the dead.',
    missions: [
      { id: 'c2m1', title: 'The Lily Temple', arena: 'dojo', type: 'hold', zone: { x: 0, z: 3.5, r: 2.2 }, time: 70, breach: 10, allies: ['kaito'],
        brief: [['Kaito', 'Thorn soldiers on the cliff path. Hold the shrine with me. If they reach it, they burn the banner.'], ['', 'Keep the Duke\'s men off the shrine (the ring) for 70 seconds.']],
        stages: [{ foes: ['thorn_soldier', 'thorn_soldier'], at: 0 }, { foes: ['thorn_halberd'], at: 20, cp: true }, { foes: ['thorn_soldier', 'thorn_mace'], at: 40 }] },
      { id: 'c2m2', title: 'Trial of the Lily', arena: 'dojo', type: 'duel',
        brief: [['Sister Kaede', 'Kaito vouches for you. I do not. The banner is carried by those who can keep it.'], ['', 'Beat Sister Kaede in a duel. Her naginata sweeps the legs.']],
        stages: [{ foes: ['@kaede'] }] },
      { id: 'c2m3', title: 'The Tourney at Varrow', arena: 'lists', type: 'duel',
        brief: [['Sister Kaede', 'The Duke holds a tourney at Varrow to show his strength. Enter it under a plain shield and win, and every knight there will see the Lily is not dead.'], ['Herald', 'Three bouts! The victor faces the Duke\'s own champion... next season!'], ['', 'Win three bouts in a row. Each win is a checkpoint.']],
        stages: [{ foes: ['lancer2'] }, { foes: ['lancer'], cp: true }, { foes: ['thorn_knight'], cp: true }] },
    ] },
  { id: 'c3', title: 'Chapter III: Crown of Thorns', intro: 'The tourney crowd chanted for the stranger with the red flower. Lords who bent the knee to Morcant are wavering. Now, while his men are drunk on the festival, the Lily goes for the castle.',
    missions: [
      { id: 'c3m1', title: 'The Gatehouse', arena: 'courtyard', type: 'waves', allies: ['kaito', 'kaede'],
        brief: [['Kaito', 'Over the broken battlement, into the yard. Keep your back away from the edge.'], ['', 'Clear the courtyard with Kaito and Sister Kaede: three waves.']],
        stages: [{ foes: ['thorn_soldier', 'thorn_soldier', 'thorn_halberd'] }, { foes: ['thorn_knight', 'thorn_soldier', 'thorn_mace'], cp: true }, { foes: ['thorn_knight', 'thorn_halberd', 'thorn_mace'] }] },
      { id: 'c3m2', title: 'Hold the Portcullis', arena: 'courtyard', type: 'hold', zone: { x: 7.4, z: 0, r: 2.0 }, time: 60, breach: 9, allies: ['kaito'],
        brief: [['Sister Kaede', 'I\'ll raise the portcullis for the lords outside. Hold the winch until it\'s up!'], ['', 'Keep the Duke\'s men off the winch (the ring by the portcullis) for 60 seconds.']],
        stages: [{ foes: ['thorn_soldier', 'thorn_halberd'], at: 0 }, { foes: ['thorn_knight', 'thorn_soldier'], at: 18, cp: true }, { foes: ['thorn_mace', 'thorn_halberd'], at: 36 }] },
      { id: 'c3m3', title: 'The Black Lance', arena: 'hall', type: 'boss',
        brief: [['Sir Aldric', 'I unhorsed forty men at Varrow. You will not be the first I lose to.'], ['', 'Defeat Sir Aldric, the Black Lance. Use the pillars: his halberd needs room.']],
        boss: 'aldric', bossHp: 1.8, phases: [{ at: 0.4, speed: 1.12, summon: ['thorn_soldier', 'thorn_soldier'], line: 'Aldric calls the hall guard!' }] },
      { id: 'c3m4', title: 'The Thorn King', arena: 'hall', type: 'boss', allies: [],
        brief: [['Duke Morcant', 'My cousin died slowly. I wanted him to see the crown on my head.'], ['Kaito', 'The banner is yours to carry. End it.'], ['', 'Defeat Duke Morcant, the Thorn King.']],
        boss: 'morcant', bossHp: 2.2, phases: [{ at: 0.6, speed: 1.0, summon: ['thorn_knight'], line: 'Morcant: Guards! Kill this peasant!' }, { at: 0.3, speed: 1.22, summon: [], line: 'The Thorn King throws off his cloak. He fights like a madman now!' }] },
    ] },
];
const EPILOGUE = 'Morcant falls among the braziers of his own hall. At dawn the red spider-lily flies over the keep beside the old Count\'s colors, and the wardens of the Lily kneel to the nobody who carried it.';
const MISSIONS = []; for (const ch of CAMPAIGN) for (const ms of ch.missions) { ms.chapter = ch.id; MISSIONS.push(ms); }
const missionById = (id) => MISSIONS.find((x) => x.id === id) || null;
// ---------------------------------------------------------------- specs
function troopSpec(key, diff, team) {
  const D = DIFFS[diff] || DIFFS[1];
  if (key[0] === '@') return castSpec(key.slice(1), diff, team == null ? 1 : team, true);
  const t = TROOPS[key];
  return { cls: t.cls, weapon: t.weapon, off: t.off, gear: Object.assign({}, t.gear), body: t.body, look: Object.assign({}, t.look), title: t.title, name: t.title.split(' ').slice(-1)[0].replace(/^./, (c) => c.toUpperCase()), team: team == null ? 1 : team, ctrl: 'bot', diff: Math.max(0, D.bot - (key.startsWith('boar') ? 1 : 0)) + (diff >= 2 && key.startsWith('thorn') ? 0 : 0), hpMult: D.hp };
}
function castSpec(key, diff, team, foe) {
  const c = CAST[key], D = DIFFS[diff] || DIFFS[1];
  return { cls: c.cls, name: c.name, title: c.title, weapon: c.weapon, off: c.off, gear: c.gear ? Object.assign({}, c.gear) : undefined, body: c.body, look: c.look, team, ctrl: 'bot', diff: foe ? D.boss : 2, hpMult: foe ? D.hp * 1.15 : 1.1, cast: key };
}
// spawn points along the far edge (away from the player) and for allies near the player
function spawnSpot(arena, i, n, side) {
  const A = S.ARENAS[arena]; const z0 = A.shape === 'circle' ? A.r - 2.2 : A.hd - 2.0, w = A.shape === 'circle' ? 5 : Math.min(7, A.hw - 2);
  const x = n <= 1 ? 0 : -w / 2 + (w * i) / (n - 1); return [x, side * z0];
}
// build the match config and controller state for a mission (from a checkpoint stage)
function startMission(ms, diff, player, cp) {
  cp = cp || 0; const D = DIFFS[diff] || DIFFS[1];
  const fighters = [Object.assign({}, player, { team: 0, ctrl: 'player', hpMult: (player.hpMult || 1) * (D.player || 1) })];
  for (const a of ms.allies || []) fighters.push(castSpec(a, diff, 0, false));
  const st = { id: ms.id, type: ms.type, diff, stage: cp, spawned: -1, t: 0, breachT: 0, done: false, status: null, escortId: -1, bossId: -1, phase: 0, msg: '', cp, pathI: 0, lastCp: cp };
  if (ms.type === 'escort') { const e = castSpec(ms.escort.who, diff, 0, false); e.role = 'escort'; e.hpMult = 1.8; fighters.push(e); st.escortId = fighters.length - 1; }
  if (ms.type === 'boss') { const b = castSpec(ms.boss, diff, 1, true); b.hpMult = (ms.bossHp || 1.5) * D.hp; b.boss = { phases: ms.phases || [] }; fighters.push(b); st.bossId = fighters.length - 1; }
  if (ms.type === 'hold' || ms.type === 'escort') { st.t = ms.stages[cp] ? ms.stages[cp].at || 0 : 0; }
  return { cfg: { mode: 'story', arena: ms.arena, seed: (Math.random() * 1e9) | 0, roundTime: 0, winsNeeded: 1, fighters }, st };
}
// place allies / escort at the start (call once after createMatch)
function placeMission(ms, st, m) {
  const pl = m.fighters[0]; pl.x = 0; pl.z = spawnSpot(ms.arena, 0, 1, -1)[1] * 0.7; pl.yaw = 0;
  let ai = 0;
  for (const f of m.fighters) {
    if (f.id === 0) continue;
    if (f.team === 0) { f.x = (ai % 2 ? 1 : -1) * (1.6 + Math.floor(ai / 2) * 1.4); f.z = pl.z - 0.6; f.yaw = 0; ai++; }
    if (f.spec.role === 'escort') { f.role = 'escort'; const p0 = ms.escort.path[0]; f.x = p0[0]; f.z = p0[1]; pl.x = p0[0] + 1.4; pl.z = p0[1] - 0.6; f.goal = { x: ms.escort.path[1][0], z: ms.escort.path[1][1] }; st.pathI = 1; }
    if (f.boss) { f.x = 0; f.z = -pl.z; f.yaw = Math.PI; }
    S.updateRag(m, f, true);
  }
}
function aliveFoes(m) { return m.fighters.filter((f) => f.team === 1 && S.alive(f)); }
function spawnStage(ms, st, m) {
  const sg = ms.stages[st.stage]; if (!sg) return;
  const n = sg.foes.length;
  sg.foes.forEach((k, i) => {
    const sp = troopSpec(k, st.diff, 1); const [x, z] = spawnSpot(ms.arena, i, n, 1);
    const f = S.spawnFighter(m, sp, x, z, Math.PI);
    if (ms.type === 'hold') f.goal = { x: ms.zone.x, z: ms.zone.z };
  });
  st.spawned = st.stage;
  if (sg.cp) st.lastCp = st.stage;
}
// Advance the mission one tick (call after S.step). Returns { status: 'win' | 'lose' | null, msg, events[] }
function tick(ms, st, m) {
  const out = { status: null, msg: '', events: [] };
  if (st.done) { out.status = st.status; return out; }
  if (m.phase !== 'fight') return out;
  st.t += S.DT;
  const pl = m.fighters[0];
  const finish = (s, why) => { st.done = true; st.status = s; st.why = why || ''; m.over = true; m.winner = s === 'win' ? 0 : 1; out.status = s; out.events.push({ type: s, why }); };
  if (!S.alive(pl)) { finish('lose', 'You fell.'); return out; }
  const stages = ms.stages || [];
  if (ms.type === 'waves' || ms.type === 'duel') {
    if (st.spawned < st.stage) { spawnStage(ms, st, m); out.events.push({ type: 'stage', n: st.stage + 1, of: stages.length }); }
    if (!aliveFoes(m).length) { if (st.stage + 1 >= stages.length) { finish('win'); return out; } st.stage++; }
    out.msg = ms.type === 'duel' ? (stages.length > 1 ? `Bout ${st.stage + 1} of ${stages.length}` : 'Win the duel') : `Wave ${st.stage + 1} of ${stages.length} · ${aliveFoes(m).length} left`;
  } else if (ms.type === 'hold' || ms.type === 'escort') {
    while (st.stage < stages.length && st.t >= (stages[st.stage].at || 0)) { if (st.spawned < st.stage) { spawnStage(ms, st, m); out.events.push({ type: 'stage', n: st.stage + 1, of: stages.length }); } st.stage++; }
    if (ms.type === 'hold') {
      const z = ms.zone; const inR = (f) => Math.hypot(f.x - z.x, f.z - z.z) < z.r;
      const foes = aliveFoes(m), inZ = foes.some(inR), held = m.fighters.some((f) => f.team === 0 && S.alive(f) && f.role !== 'escort' && Math.hypot(f.x - z.x, f.z - z.z) < z.r + 0.8);
      // contested ground does not count; allies go for whoever is closest to the ring
      if (inZ && !held) st.breachT += S.DT; else st.breachT = Math.max(0, st.breachT - S.DT * (inZ ? 0 : 0.5));
      const near = foes.slice().sort((a, b) => Math.hypot(a.x - z.x, a.z - z.z) - Math.hypot(b.x - z.x, b.z - z.z))[0];
      if (near && Math.hypot(near.x - z.x, near.z - z.z) < z.r + 4) for (const f of m.fighters) if (f.team === 0 && f.ctrl === 'bot' && S.alive(f)) f.target = near.id;
      if (st.breachT >= ms.breach) { finish('lose', 'They took the ' + (ms.arena === 'dojo' ? 'shrine.' : 'winch.')); return out; }
      const left = Math.max(0, ms.time - st.t);
      if (left <= 0 && st.stage >= stages.length) { finish('win'); return out; }
      out.msg = `Hold: ${Math.ceil(left)}s` + (st.breachT > 0.05 ? ` · enemy in the ring ${st.breachT.toFixed(1)} / ${ms.breach}s` : '');
      out.zone = z; out.breach = st.breachT / ms.breach;
    } else {
      const e = m.fighters[st.escortId];
      if (!e || !S.alive(e)) { finish('lose', 'Brother Anselm was killed.'); return out; }
      const path = ms.escort.path; const g = path[st.pathI];
      const threat = aliveFoes(m).some((f) => S.dist(f, e) < 2.6);
      // raiders turn on the player when the player is close
      for (const f of aliveFoes(m)) if (S.alive(pl) && S.dist(f, pl) < 5) f.target = pl.id;
      e.goal = threat ? { x: e.x, z: e.z } : { x: g[0], z: g[1] };
      if (Math.hypot(e.x - g[0], e.z - g[1]) < 0.6) { st.pathI++; if (st.pathI >= path.length) { if (!aliveFoes(m).length && st.stage >= stages.length) { finish('win'); return out; } st.pathI = path.length - 1; } }
      let tot = 0, done = 0; for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); tot += l; if (i < st.pathI) done += l; else if (i === st.pathI) done += Math.max(0, l - Math.hypot(e.x - path[i][0], e.z - path[i][1])); }
      out.msg = `Escort Brother Anselm: ${Math.round(100 * done / tot)}%` + (threat ? ' · he is under attack!' : '') + (st.pathI >= path.length - 1 && aliveFoes(m).length ? ' · clear the last raiders' : '');
      out.escort = e.id;
    }
  } else if (ms.type === 'boss') {
    const b = m.fighters[st.bossId];
    if (!b || !S.alive(b)) { finish('win'); return out; }
    const ph = (ms.phases || [])[st.phase];
    if (ph && b.hp / b.maxHp <= ph.at) {
      st.phase++; b.bossSpeed = ph.speed || b.bossSpeed; b.bossPhase = st.phase;
      (ph.summon || []).forEach((k, i, arr) => { const [x, z] = spawnSpot(ms.arena, i, arr.length, Math.sign(b.z || 1) || 1); S.spawnFighter(m, troopSpec(k, st.diff, 1), x, z, Math.PI); });
      out.events.push({ type: 'phase', text: ph.line });
    }
    out.msg = `${b.name}: ${Math.max(0, Math.ceil(100 * b.hp / b.maxHp))}%` + (aliveFoes(m).length > 1 ? ` · ${aliveFoes(m).length - 1} guards` : '');
    out.boss = b.id;
  }
  st.msg = out.msg;
  return out;
}
// ---------------------------------------------------------------- progress (saved by the game in localStorage)
function newProgress() { return { done: {}, cp: {}, diff: 1 }; }
function isUnlocked(prog, id) { const i = MISSIONS.findIndex((x) => x.id === id); if (i <= 0) return i === 0; return !!(prog && prog.done && prog.done[MISSIONS[i - 1].id] != null); }
function complete(prog, id, diff) { prog.done[id] = Math.max(prog.done[id] == null ? -1 : prog.done[id], diff | 0); delete prog.cp[id]; return prog; }
function setCheckpoint(prog, id, stage) { if (stage > 0) prog.cp[id] = stage; return prog; }
function doneCount(prog) { return Object.keys((prog && prog.done) || {}).length; }
function nextMission(prog) { return MISSIONS.find((x) => !(prog.done && prog.done[x.id] != null)) || null; }
const API = { DIFFS, TROOPS, CAST, CAMPAIGN, MISSIONS, EPILOGUE, missionById, troopSpec, castSpec, startMission, placeMission, tick, newProgress, isUnlocked, complete, setCheckpoint, doneCount, nextMission };
if (isNode) module.exports = API; else root.HGSStory = API;
})(typeof window !== 'undefined' ? window : globalThis);
