// Higanbana Steel v2.0: menus and modes. Main menu, fighter select, the character creator (body, face, gear, heraldry, weapon, with a
// live character sheet), story mode (chapters, briefings as in-engine cutscenes, missions, checkpoints), career mode (create a nobody,
// fight up the ranks, merchant, smith, physician, training, permadeath), Duel, Gauntlet with its shop, Brawl, Training yard, end
// screens, settings and boot. Shares globals with game.js.
'use strict';
const SCREENS = ['menu', 'select', 'creator', 'story', 'career', 'hud', 'end', 'shop', 'mp', 'pause'];
function showScreen(id) {
  for (const s of SCREENS) $(s).style.display = 'none';
  const el = $(id); if (!el) return;
  el.style.display = id === 'menu' ? 'flex' : id === 'hud' ? 'block' : (id === 'end' || id === 'shop' || id === 'mp' || id === 'pause') ? 'flex' : 'block';
  if (id !== 'hud' && id !== 'pause' && document.pointerLockElement) document.exitPointerLock();
  if (id !== 'hud') { $('cut').style.display = 'none'; ov.width = ov.width; }
  ov.style.visibility = id === 'hud' ? 'visible' : 'hidden';
}
function setPause(p) {
  if (kind === 'online') { if (p) { showScreen('pause'); paused = false; $('pauseBody').innerHTML = settingsHTML(true); wireSettings($('pauseBody')); } else { showScreen('hud'); lockMouse(); } return; }
  paused = p;
  if (p) { showScreen('pause'); $('pauseBody').innerHTML = (kind === 'story' && MODE.story ? `<div class="dim" style="margin-bottom:8px">${esc(MODE.story.ms.title)} · ${esc(MODE.hud || '')}</div>` : '') + settingsHTML(true) + (me() ? charSheetHTML(me()) : ''); wireSettings($('pauseBody')); $('pRetry').style.display = kind === 'story' ? '' : 'none'; }
  else { showScreen('hud'); lockMouse(); }
}
$('pResume').onclick = () => setPause(false);
$('pQuit').onclick = () => { paused = false; if (kind === 'online' && window.netQuit) window.netQuit(); if (kind === 'story') return openStory(); if (kind === 'career') return openCareer(); toMenu(); };
$('pRetry').onclick = () => { paused = false; if (MODE.story) startMission(MODE.story.ms.id, true); };
$('pMoves').onclick = () => { const f = me(); showMoves(f ? f.cls : settings.cls, f ? f.wid : null, f ? f.alt : false); };
$('movesClose').onclick = () => ($('moves').style.display = 'none');
function toMenu() { kind = 'none'; run = null; MODE.story = null; MODE.career = null; MODE.cine = null; MODE.hud = ''; HOOK.afterTick = null; showScreen('menu'); renderMenuStats(); startAttract(); AU && AU.crowd(false); AU && AU.startMusic(); }
function renderMenuStats() {
  const nx = ST.nextMission(profile.story);
  $('menuStats').innerHTML = `Renown ${renown()} · Wins ${profile.wins} · Story ${ST.doneCount(profile.story)}/${ST.MISSIONS.length}${nx ? ` (next: ${esc(nx.title)})` : ' (complete)'} · Best Gauntlet wave ${profile.gauntletBest} · Kills ${profile.kills}`;
}
function startAttract() {
  const cl = R.CLASS_IDS, a = cl[(Math.random() * cl.length) | 0], b = cl[(Math.random() * cl.length) | 0];
  const arena = S.ARENA_IDS[(Math.random() * S.ARENA_IDS.length) | 0];
  startMatch({ mode: 'duel', arena, winsNeeded: 1, roundTime: 60, fighters: [specFromChar(GE.defaultChar(a), { team: 0, ctrl: 'bot', diff: 2 }), specFromChar(GE.defaultChar(b), { team: 1, ctrl: 'bot', diff: 2 })] }, 'attract');
}
// preview a character (select, creator, career). Keeps the scene when only the fighter changed.
function startPreview(spec, arena) {
  arena = arena || 'courtyard';
  const cfg = { mode: 'training', arena, fighters: [Object.assign({}, spec, { team: 0, ctrl: 'view', diff: 1 }), { cls: 'knight', team: 1, ctrl: 'view', peasant: true }] };
  if (kind === 'preview' && scene && sceneArena === arena) {
    M = S.createMatch(cfg); meId = -1; buildViews(); syncProps();
  } else startMatch(cfg, 'preview');
  views[1].FM.root.visible = false; M.fighters[1].x = 0; M.fighters[1].z = 30;
  M.phase = 'fight';
  if (!scene.getObjectByName('fill')) { const l = new THREE.DirectionalLight(0xfff4e0, 1.4); l.name = 'fill'; l.position.set(1.5, 2.5, 6); scene.add(l); }
}
// ---------------------------------------------------------------- move lists and character sheets
function moveRows(cls, wid, alt) {
  const w = GE.WEAPONS[wid] || GE.WEAPONS[R.CLASSES[cls].weapon], mv = GE.buildMoves(cls, w.id, !!alt);
  const inp = { light: 'LMB', light2: 'LMB after a light', heavy: 'RMB', finisher: 'RMB after a light', dodgeLight: 'Space, then LMB', special: 'Space, then RMB' };
  return Object.keys(inp).map((k) => { const m = mv[k]; const tags = [m.unblockable ? 'unblockable' : '', m.blunt ? 'blunt' : '', m.pierce ? 'pierces plate' : m.thrust ? 'thrust' : '', !m.blunt && !m.thrust && m.kind !== 'shove' ? 'cut' : '', m.cleave ? 'hits several' : '', m.trip ? 'trips' : '', m.flail ? 'wraps blocks' : '', m.hook ? 'hooks blocks' : '', m.hyper != null ? 'uninterruptible' : '', m.kind === 'shove' ? 'shove' : ''].filter(Boolean).join(', ');
    return `<tr><td>${inp[k]}</td><td><b>${esc(m.name)}</b> · ${m.kind === 'shove' ? 'stamina drain' : Math.round(m.dmg) + ' dmg'} · ${Math.round(m.windup * 1000)} ms · ${m.reach.toFixed(1)} m${tags ? ' · ' + tags : ''}${m.note ? `<br><span class="dim">${esc(m.note)}</span>` : ''}</td></tr>`; }).join('')
    + (w.alt ? `<tr><td>R</td><td><b>Half-sword grip</b> · hands on the blade: short piercing thrusts that find the gaps in plate. R again for the full grip</td></tr>` : '')
    + `<tr><td>F</td><td><b>Guard break</b> · then click for a free hit or F (+ direction) to throw</td></tr><tr><td>F near a downed foe</td><td><b>Finisher</b> · kills at ${R.C.EXEC_HP} health or less, otherwise a heavy stab</td></tr><tr><td>E</td><td><b>Feint</b> a heavy (E) or feint into a guard break (F)</td></tr><tr><td>1 - 5</td><td><b>Emotes</b> · salute, raise weapon, bash shield, bow, roar</td></tr>`;
}
function showMoves(cls, wid, alt) { const w = GE.WEAPONS[wid] || GE.WEAPONS[R.CLASSES[cls].weapon]; $('movesTitle').textContent = `Move list: ${R.CLASSES[cls].name} with ${w.name}`; $('movesBody').innerHTML = `<table>${moveRows(cls, w.id, alt)}</table>`; $('moves').style.display = 'block'; }
const pct = (x) => Math.round(x * 100) + '%';
function statBar(label, v, max, txt, good) { const k = clamp(v / max, 0, 1); return `<div class="sbar"><span>${label}</span><i><b style="width:${(k * 100).toFixed(0)}%;background:${good === false ? '#c06040' : '#c8a050'}"></b></i><em>${txt}</em></div>`; }
function sheetFor(c, train) {
  const bs = GE.bodyStats(c.body, c.gear, c.weapon, c.off, train || {}); const hp = Math.round(R.CLASSES[c.cls].hp * bs.hpMul);
  return `<div class="sheet"><div class="dim" style="margin-bottom:3px">Character sheet (weight and muscle change the physics)</div>`
    + statBar('Mass', bs.mass, 170, `${bs.mass.toFixed(0)} kg (body ${bs.w} + gear ${(bs.armorKg + bs.carryKg).toFixed(1)})`)
    + statBar('Armor weight', bs.armorKg, 32, `${bs.armorKg.toFixed(1)} kg`, bs.armorKg < 22)
    + statBar('Strength', bs.str, 1.6, bs.str.toFixed(2))
    + statBar('Health', hp, 180, String(hp))
    + statBar('Move speed', bs.speedMul * R.CLASSES[c.cls].speed, 1.25, pct(bs.speedMul * R.CLASSES[c.cls].speed))
    + statBar('Swing power', bs.dmgMul, 1.3, pct(bs.dmgMul))
    + statBar('Swing speed', 2 - bs.swingMul, 1.25, pct(1 / bs.swingMul) + ` with ${GE.WEAPONS[c.weapon].name.toLowerCase()} (${GE.WEAPONS[c.weapon].kg} kg)`)
    + statBar('Stamina regen', bs.stamRegenMul, 1.5, pct(bs.stamRegenMul))
    + statBar('Stamina cost', 2 - bs.stamCostMul, 1.3, pct(bs.stamCostMul), bs.stamCostMul < 1.12)
    + statBar('Knockdown resist', bs.poise, 1.8, bs.poise.toFixed(2))
    + `</div>`;
}
function charSheetHTML(f) { return sheetFor({ cls: f.cls, body: f.body, gear: f.gear, weapon: f.wid, off: f.off }, f.train); }
// ---------------------------------------------------------------- fighter select (Duel / Brawl / Training / Gauntlet)
let selMode = 'duel';
function pickCards(cur) {
  const stock = R.CLASS_IDS.map((c) => `<div class="ccard ${cur === 'c:' + c ? 'on' : ''}" data-p="c:${c}"><i>${R.CLASSES[c].icon}</i><b>${R.CLASSES[c].name}</b><span>${GE.WEAPONS[R.CLASSES[c].weapon].name}</span></div>`).join('');
  const mine = profile.chars.map((c, i) => `<div class="ccard mine ${cur === 'u:' + i ? 'on' : ''}" data-p="u:${i}"><i>${R.CLASSES[c.cls].icon}</i><b>${esc(c.name)}</b><span>${GE.WEAPONS[c.weapon].name}</span></div>`).join('');
  return `<div class="cgrid">${stock}</div>${mine ? `<div class="dim" style="font-size:12px">Your characters</div><div class="cgrid">${mine}</div>` : ''}`;
}
function openSelect(modeName) {
  selMode = modeName; AU && AU.init(); applyVolumes(); click();
  if (!charFromPick(settings.pick)) settings.pick = 'c:ronin';
  showScreen('select'); renderSelect(); startPreview(specFromChar(charFromPick(settings.pick)), settings.arena);
}
function renderSelect() {
  const c = charFromPick(settings.pick), C = R.CLASSES[c.cls];
  const title = { duel: 'Duel', brawl: 'Brawl 2v2', training: 'Training yard', gauntlet: 'Gauntlet' }[selMode];
  const blurb = { duel: 'One on one against a bot. First to 3 rounds.', brawl: 'You and a bot ally against two bots. First to 2 rounds.', training: 'A dummy that stands still, blocks, parries or attacks. Practice moves and read the move list.', gauntlet: 'Start as a nobody with a rusty weapon and no armor. Beat each wave of fighters, spend the gold (in-game only) on armor and steel, see how far you get. One life.' }[selMode];
  const showArena = selMode !== 'gauntlet', showDiff = selMode === 'duel' || selMode === 'brawl';
  $('selBody').innerHTML = `<h2>${title}</h2><div class="dim">${blurb}</div>${pickCards(settings.pick)}
    <div><b style="font-size:16px;color:#f4e6c0">${esc(settings.pick.startsWith('u:') ? c.name : C.name)}</b> <span class="dim">· ${C.name} moves · ${GE.WEAPONS[c.weapon].name}${c.off === 'dual' ? ' (pair)' : c.off ? ' + ' + GE.SHIELDS[c.off].name : ''}</span><div style="margin:4px 0 8px">${esc(C.role)}</div></div>
    <table class="st mvl">${moveRows(c.cls, c.weapon)}</table>
    ${showArena ? `<div class="set"><span>Arena</span><span>${S.ARENA_IDS.map((a) => `<button class="tog ${settings.arena === a ? 'on' : ''}" data-a="${a}">${S.ARENAS[a].name}</button>`).join('')}</span></div><div class="dim" style="font-size:12px">${esc(S.ARENAS[settings.arena].desc)}</div>` : ''}
    ${showDiff ? `<div class="set"><span>Bot difficulty</span><span>${AI.DIFF.map((d, i) => `<button class="tog ${settings.diff === i ? 'on' : ''}" data-d="${i}">${d.name}</button>`).join('')}</span></div>` : ''}
    ${selMode === 'duel' ? `<div class="set"><span>Opponent</span><span><button class="tog ${settings.opp === 'random' ? 'on' : ''}" data-o="random">Random</button>${R.CLASS_IDS.map((k) => `<button class="tog ${settings.opp === k ? 'on' : ''}" data-o="${k}">${R.CLASSES[k].name}</button>`).join('')}</span></div>` : ''}
    <div class="btns"><button class="pbtn big" id="selGo">${selMode === 'gauntlet' ? 'Start run' : 'Fight'}</button><button class="pbtn" id="selArm">Character creator</button><button class="pbtn" id="selBack">Back</button></div>`;
  const B = $('selBody');
  B.querySelectorAll('[data-p]').forEach((el) => (el.onclick = () => { settings.pick = el.dataset.p; settings.cls = charFromPick(settings.pick).cls; saveSettings(); click(); renderSelect(); startPreview(specFromChar(charFromPick(settings.pick)), settings.arena); }));
  B.querySelectorAll('[data-a]').forEach((el) => (el.onclick = () => { settings.arena = el.dataset.a; saveSettings(); click(); renderSelect(); startPreview(specFromChar(charFromPick(settings.pick)), settings.arena); }));
  B.querySelectorAll('[data-d]').forEach((el) => (el.onclick = () => { settings.diff = +el.dataset.d; saveSettings(); click(); renderSelect(); }));
  B.querySelectorAll('[data-o]').forEach((el) => (el.onclick = () => { settings.opp = el.dataset.o; saveSettings(); click(); renderSelect(); }));
  $('selGo').onclick = () => { click(); launch(selMode); };
  $('selArm').onclick = () => openCreator(settings.pick.startsWith('u:') ? +settings.pick.slice(2) : -1);
  $('selBack').onclick = () => { click(); toMenu(); };
}
const pick = (a) => a[(Math.random() * a.length) | 0];
const BOT_NAMES = ['Gorou', 'Isolde', 'Haruki', 'Bram', 'Kaede', 'Ulric', 'Tomoe', 'Osric', 'Ren', 'Sigrid', 'Daisuke', 'Ingram', 'Mitsu', 'Halvard', 'Akane', 'Wulf', 'Aldo', 'Maud', 'Gunnar', 'Berenice'];
function botName(used) { const n = BOT_NAMES.filter((x) => !used.includes(x)); const r = pick(n.length ? n : BOT_NAMES); used.push(r); return r; }
function botSpec(cls, team, diff, used, lookOver) { const d = GE.defaultChar(cls); const look = Object.assign({}, d.look, lookOver || { p: pick(GE.PALETTE).id, s: pick(GE.PALETTE).id }); return specFromChar(d, { team, ctrl: 'bot', diff, name: botName(used), look }); }
function myFighter(extra) { const c = charFromPick(settings.pick); return specFromChar(c, Object.assign({ team: 0, ctrl: 'player', name: settings.pick.startsWith('u:') ? c.name : (settings.name || 'You') }, extra || {})); }
function launch(m) {
  const used = [];
  const mine = myFighter();
  if (m === 'duel') {
    const oc = settings.opp === 'random' ? pick(R.CLASS_IDS) : settings.opp;
    startMatch({ mode: 'duel', arena: settings.arena, fighters: [mine, botSpec(oc, 1, settings.diff, used)] }, 'duel');
  } else if (m === 'brawl') {
    startMatch({ mode: 'brawl', arena: settings.arena, fighters: [mine, botSpec(pick(R.CLASS_IDS), 0, settings.diff, used, { p: 'azure', s: pick(GE.PALETTE).id }), botSpec(pick(R.CLASS_IDS), 1, settings.diff, used, { p: 'crimson', s: pick(GE.PALETTE).id }), botSpec(pick(R.CLASS_IDS), 1, settings.diff, used, { p: 'crimson', s: pick(GE.PALETTE).id })] }, 'brawl');
  } else if (m === 'training') {
    trainStat.blocks = 0; trainStat.parries = 0; trainStat.deflects = 0; trainStat.last = '';
    startMatch({ mode: 'training', arena: settings.arena, fighters: [mine, { cls: 'warden', team: 1, ctrl: 'dummy', diff: 1, name: 'Training dummy', weapon: 'arming_sword', off: 'round_shield', armor: { head: 2, torso: 3, arms: 1, legs: 1 }, hpMult: 2, look: { p: 'russet', s: 'ivory', pattern: 'fess', emblem: 'none' } }] }, 'training');
    M.phase = 'fight'; M.dummyMode = trainStat.mode || 'idle';
  } else if (m === 'gauntlet') {
    run = R.newRun(charFromPick(settings.pick).cls); run.pick = settings.pick; profile.gauntletRuns++; saveProfile(); startWave();
  }
}
// ---------------------------------------------------------------- Gauntlet
function startWave() {
  const used = [];
  const specs = R.waveSpec(run.wave);
  const arena = S.ARENA_IDS[(run.wave - 1) % S.ARENA_IDS.length];
  const c = charFromPick(run.pick); const sameCls = c.cls === run.cls;
  const mine = { cls: run.cls, team: 0, ctrl: 'player', name: settings.name || 'You', weapon: sameCls ? c.weapon : undefined, off: sameCls ? c.off : undefined, body: sameCls ? c.body : undefined, look: sameCls ? c.look : cosOf(run.cls), armor: Object.assign({}, run.armor), wTier: run.wTier, hpFrac: run.hpFrac };
  const foes = specs.map((sp) => ({ cls: sp.cls, team: 1, ctrl: 'bot', diff: sp.diff, name: botName(used), title: sp.title, armor: sp.armor, wTier: sp.wTier, hpMult: sp.hpMult, peasant: sp.peasant, look: Object.assign({}, cosOf(sp.cls), { p: pick(GE.PALETTE).id, s: pick(GE.PALETTE).id }) }));
  run.lastFoes = specs;
  startMatch({ mode: 'gauntlet', arena, winsNeeded: 1, roundTime: 0, fighters: [mine].concat(foes) }, 'gauntlet');
}
function gauntletOver() {
  const f = me(); const won = M.winner === 0;
  if (won) {
    const kills = M.fighters.filter((o) => o.team === 1).length; let gold = R.waveGold(run.wave); for (const sp of run.lastFoes) gold += R.killGold(sp.tier);
    run.gold += gold; run.kills += kills; run.hpFrac = Math.min(1, Math.max(0, f.hp) / f.maxHp + 0.35);
    profile.gauntletBest = Math.max(profile.gauntletBest, run.wave);
    let newWin = false; if (run.wave % 3 === 0) { profile.wins++; newWin = true; }
    saveProfile();
    run.wave++; run.lastGold = gold; run.newWin = newWin;
    showScreen('shop'); renderShop();
  } else {
    profile.gauntletBest = Math.max(profile.gauntletBest, run.wave - 1); saveProfile();
    showEnd(`<h1 class="bad">Fallen</h1><p style="text-align:center">You died on wave ${run.wave}. Best: wave ${profile.gauntletBest}. Kills this run: ${run.kills}.</p>${statsTable()}`, () => launch('gauntlet'));
  }
}
function openShop() { showScreen('shop'); renderShop(); }
function renderShop() {
  const items = R.shopItems(run);
  const gear = R.LOCS.map((l) => `${R.SLOT_NAMES[l]}: <b>${R.ARMOR_TIERS[run.armor[l]].name}</b>`).join(' · ');
  $('shopBody').innerHTML = `<h2 style="margin-top:0">Wave ${run.wave - 1} cleared <span class="gold">+${run.lastGold} gold</span></h2>
    ${run.newWin ? '<div class="good">That counts as a win for renown (cosmetic unlocks).</div>' : ''}
    <div>${R.CLASSES[run.cls].name} · ${R.WEAPON_TIERS[run.wTier].name} weapon · health ${Math.round(run.hpFrac * 100)}%</div><div class="dim" style="font-size:12.5px;margin:4px 0 10px">${gear}</div>
    <div style="font-size:18px" class="gold">${run.gold} gold <span class="dim" style="font-size:12px">(in-game only)</span></div>
    <div id="shopList">${items.map((it) => `<div class="sitem"><div><b>${esc(it.name)}</b><div class="dim" style="font-size:12px">${esc(it.desc)}</div></div><div><span class="pr">${it.cost}</span><button class="pbtn sm" data-buy="${it.id}" ${it.can ? '' : 'disabled'}>Buy</button></div></div>`).join('')}</div>
    <div id="shopMsg" class="dim"></div>
    <div class="btns"><button class="pbtn big" id="shopNext">Next: wave ${run.wave}</button><button class="pbtn" id="shopQuit">Give up</button></div>`;
  $('shopBody').querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => shopBuy(b.dataset.buy)));
  $('shopNext').onclick = () => { click(); startWave(); };
  $('shopQuit').onclick = () => { click(); toMenu(); };
}
function shopBuy(id) { const r = R.buy(run, id); if (r.ok) AU && AU.play('buy'); else AU && AU.play('locked'); renderShop(); $('shopMsg').textContent = r.msg; return r; }
// ---------------------------------------------------------------- training
const trainStat = { blocks: 0, parries: 0, deflects: 0, last: '', mode: 'idle' };
function renderTrain() {
  const f = me(); if (!f) return;
  $('train').innerHTML = `<b>Training yard</b> · ${esc(f.name)} · ${GE.WEAPONS[f.wid].name}<div class="set"><span>Dummy</span><span>${[['idle', 'Stands'], ['block', 'Blocks'], ['parry', 'Parries'], ['attack', 'Attacks']].map(([k, n]) => `<button class="tog ${M.dummyMode === k ? 'on' : ''}" data-dm="${k}">${n}</button>`).join('')}</span></div>
    <div id="trainStats" class="dim"></div>
    <div class="btns"><button class="tog" id="tReset">Reset dummy</button><button class="tog" id="tMoves">Move list</button><button class="tog" id="tClass">Change fighter</button></div>
    <div class="dim" style="font-size:11.5px;margin-top:6px">Block: hold your guard on the side the red arrow shows. Deflect: move your guard there just before the hit. Parry: heavy from that side just before the hit. The dummy's shield also blocks anything that physically meets it.</div>`;
  $('train').querySelectorAll('[data-dm]').forEach((b) => (b.onclick = () => { M.dummyMode = b.dataset.dm; trainStat.mode = M.dummyMode; renderTrain(); }));
  $('tReset').onclick = () => { const d = M.fighters.find((o) => o.ctrl === 'dummy'); if (d) { const x = d.x, z = d.z; S.resetFighter(M, d); d.x = x; d.z = z; d.yaw = Math.PI; buildViews(); } };
  $('tMoves').onclick = () => showMoves(f.cls, f.wid, f.alt);
  $('tClass').onclick = () => openSelect('training');
}
setInterval(() => { if (kind === 'training' && $('trainStats')) { const d = M.fighters.find((o) => o.ctrl === 'dummy'); $('trainStats').innerHTML = `Dummy health ${d ? Math.ceil(d.hp) : 0} · blocks ${trainStat.blocks} · deflects ${trainStat.deflects || 0} · parries ${trainStat.parries}<br>${trainStat.last ? 'Last hit: ' + esc(trainStat.last) : ''}`; } }, 250);
// ---------------------------------------------------------------- end of match
function statsTable() {
  return `<table class="st"><tr><th>Fighter</th><th>Weapon</th><th>Damage</th><th>Hits</th><th>Blocks</th><th>Parries</th><th>Guard breaks</th><th>Kills</th></tr>${M.fighters.map((f) => `<tr style="${f.id === meId ? 'background:rgba(255,210,80,.1)' : ''}"><td style="color:${f.team === (me() ? me().team : 0) ? '#9cc8ff' : '#ffb0a0'}">${esc(f.name)}</td><td>${GE.WEAPONS[f.wid].name}</td><td>${Math.round(f.stats.dmg)}</td><td>${f.stats.hits}</td><td>${f.stats.blocks}</td><td>${f.stats.parries}</td><td>${f.stats.gbs}</td><td>${f.stats.kills}</td></tr>`).join('')}</table>`;
}
function newUnlocks(before) {
  const now = renown(), out = [];
  for (const p of GE.PALETTE) if (p.need > before && p.need <= now) out.push(`${p.name} color`);
  for (const p of GE.PATTERNS) if (p.need > before && p.need <= now) out.push(`${p.name} pattern`);
  for (const p of GE.EMBLEMS) if (p.need > before && p.need <= now) out.push(`${p.name} emblem`);
  for (const x of GE.EXTRAS) if (x.need > before && x.need <= now) out.push(x.name);
  for (const x of GE.METALS) if (x.need > before && x.need <= now) out.push(x.name + ' metal');
  return out.length ? `<p class="good" style="text-align:center">Unlocked in the character creator: ${out.join(', ')}</p>` : '';
}
let againFn = null;
function showEnd(html, again, againLabel, extra) { showScreen('end'); $('endBody').innerHTML = html; againFn = again; $('endAgain').textContent = againLabel || 'Play again'; $('endAgain').style.display = again ? '' : 'none'; $('endExtra').innerHTML = extra || ''; }
$('endAgain').onclick = () => { click(); if (againFn) againFn(); };
$('endMenu').onclick = () => { click(); if (kind === 'online' && window.netQuit) window.netQuit(); if (kind === 'story') return openStory(); if (kind === 'career') return openCareer(); toMenu(); };
function onMatchOver() {
  if (kind === 'gauntlet') return gauntletOver();
  if (kind === 'story') return storyEnd();
  if (kind === 'career') return careerOver();
  if (kind === 'online') { if (window.netMatchOver) window.netMatchOver(); return; }
  const f = me(); const won = f && M.winner === f.team; const before = renown();
  if (kind === 'duel') { profile.duels++; if (won) profile.duelWins++; }
  if (kind === 'brawl') { profile.brawls++; if (won) profile.brawlWins++; }
  if (won) profile.wins++; else profile.losses++;
  saveProfile();
  const t = f ? f.team : 0;
  showEnd(`<h1 class="${won ? 'gold' : 'bad'}">${won ? 'Victory' : 'Defeat'}</h1><p style="text-align:center">${M.score[t]} - ${M.score[1 - t]}</p>${newUnlocks(before)}${statsTable()}`, () => startMatch(lastCfg, kind));
}
// ---------------------------------------------------------------- character creator
const CR = { idx: -1, c: null, tab: 'body' };
function openCreator(idx) {
  click(); CR.idx = idx == null ? -1 : idx; CR.c = CR.idx >= 0 && profile.chars[CR.idx] ? GE.sanitizeChar(profile.chars[CR.idx]) : Object.assign(GE.defaultChar(settings.cls || 'knight'), { name: 'New fighter' });
  showScreen('creator'); renderCreator(); startPreview(specFromChar(CR.c), 'courtyard');
}
function crPreview() { startPreview(specFromChar(CR.c), 'courtyard'); }
function swatches(list, cur, key, extraCls) { return list.map((p) => { const lock = p.need != null && !unlocked(p.need); return `<span class="sw ${cur === p.id ? 'on' : ''} ${lock ? 'lock' : ''} ${extraCls || ''}" style="background:#${(p.c >>> 0).toString(16).padStart(6, '0')}" title="${esc(p.name)}${lock ? ` (renown ${p.need})` : ''}" data-k="${key}" data-v="${p.id}"></span>`; }).join(''); }
function togs(list, cur, key, label) { return list.map((x) => { const id = typeof x === 'string' ? x : x.id, nm = typeof x === 'string' ? x : x.name; const lock = x.need != null && !unlocked(x.need); return `<button class="tog ${cur === id ? 'on' : ''}" ${lock ? 'disabled title="renown ' + x.need + '"' : ''} data-k="${key}" data-v="${id}">${esc(label ? label(x) : nm)}${lock ? ' 🔒' : ''}</button>`; }).join(''); }
function renderCreator() {
  const c = CR.c, L = c.look, tab = CR.tab;
  const tabs = [['body', 'Body'], ['face', 'Face & hair'], ['gear', 'Armor'], ['arms', 'Colors & heraldry'], ['weapon', 'Weapon']];
  let body = '';
  if (tab === 'body') {
    body = `<div class="set"><span>Build</span><span>${Object.keys(GE.BODY_TYPES).map((k) => `<button class="tog" data-bt="${k}">${k}</button>`).join('')}</span></div>
      <div class="set"><span>Height <b>${c.body.h} cm</b></span><input type="range" min="${GE.BODY_LIM.h[0]}" max="${GE.BODY_LIM.h[1]}" step="1" value="${c.body.h}" data-b="h"></div>
      <div class="set"><span>Weight <b>${c.body.w} kg</b></span><input type="range" min="${GE.BODY_LIM.w[0]}" max="${GE.BODY_LIM.w[1]}" step="1" value="${c.body.w}" data-b="w"></div>
      <div class="set"><span>Muscle <b>${Math.round(c.body.m * 100)}</b></span><input type="range" min="0" max="1" step="0.01" value="${c.body.m}" data-b="m"></div>
      <div class="set"><span>Voice pitch <b>${L.voice.toFixed(2)}</b></span><input type="range" min="0.75" max="1.3" step="0.01" value="${L.voice}" data-lv="voice"></div>
      <div class="dim" style="font-size:12px;margin:6px 0">Fighting style (moves and special):</div><div>${R.CLASS_IDS.map((k) => `<button class="tog ${c.cls === k ? 'on' : ''}" data-cls="${k}" title="${esc(R.CLASSES[k].special.name)}">${R.CLASSES[k].name}</button>`).join('')}</div>
      <div class="dim" style="font-size:12px;margin-top:4px">Special: <b>${esc(R.CLASSES[c.cls].special.name)}</b> · ${esc(R.CLASSES[c.cls].special.note || '')}</div>`;
  } else if (tab === 'face') {
    body = `<div class="set"><span>Skin</span><span>${GE.SKINS.map((s, i) => `<span class="sw ${L.skin === i ? 'on' : ''}" style="background:#${s.toString(16).padStart(6, '0')}" data-lk="skin" data-v="${i}"></span>`).join('')}</span></div>
      <div class="set"><span>Face</span><span>${GE.FACES.map((n, i) => `<button class="tog ${L.face === i ? 'on' : ''}" data-lk="face" data-v="${i}">${n}</button>`).join('')}</span></div>
      <div class="set"><span>Hair</span><span>${togs(GE.HAIRS, L.hair, 'hair')}</span></div>
      <div class="set"><span>Hair color</span><span>${GE.HAIRC.map((s, i) => `<span class="sw ${L.hairC === i ? 'on' : ''}" style="background:#${s.toString(16).padStart(6, '0')}" data-lk="hairC" data-v="${i}"></span>`).join('')}</span></div>
      <div class="set"><span>Beard</span><span>${togs(GE.BEARDS, L.beard, 'beard')}</span></div>
      <div class="set"><span>Scars</span><span>${togs(GE.SCARS, L.scar, 'scar')}</span></div>`;
  } else if (tab === 'gear') {
    body = GE.SLOTS.map((s) => { const items = Object.values(GE.ARMOR).filter((a) => a.slot === s); return `<div class="set slot"><span>${GE.SLOT_NAME[s]}</span><span><button class="tog ${!c.gear[s] ? 'on' : ''}" data-g="${s}" data-v="">None</button>${items.map((a) => `<button class="tog ${c.gear[s] === a.id ? 'on' : ''}" data-g="${s}" data-v="${a.id}" title="${a.kg} kg, protection ${a.tier}">${esc(a.name)} <span class="dim">${a.tier ? 'T' + a.tier + ' ' : ''}${a.kg}kg</span></button>`).join('')}</span></div>`; }).join('')
      + `<div class="dim" style="font-size:12px">Protection tier per hit location (helmet, body, arms, legs). Gloves, boots and tabards add a little. Every kilo costs stamina and speed.</div>`;
  } else if (tab === 'arms') {
    body = `<div class="dim" style="font-size:12px">Renown ${renown()}: colors, patterns and emblems unlock as you win fights, finish story missions and climb the career ranks. Nothing costs real money.</div>
      <div class="set"><span>Main color</span><span>${swatches(GE.PALETTE, L.p, 'p')}</span></div><div class="set"><span>Second color</span><span>${swatches(GE.PALETTE, L.s, 's')}</span></div>
      <div class="set"><span>Metal</span><span>${swatches(GE.METALS, L.metal, 'metal')}</span></div>
      <div class="set"><span>Field</span><span>${togs(GE.PATTERNS, L.pattern, 'pattern')}</span></div>
      <div class="set"><span>Emblem</span><span>${togs(GE.EMBLEMS, L.emblem, 'emblem')}</span></div>
      ${GE.EXTRAS.map((x) => `<div class="set"><span>${x.name}</span><span>${unlocked(x.need) ? `<button class="tog ${L.extras[x.id] ? 'on' : ''}" data-x="${x.id}">${L.extras[x.id] ? 'On' : 'Off'}</button>` : `<span class="dim">🔒 renown ${x.need}</span>`}</span></div>`).join('')}
      <canvas id="heraldPrev" width="64" height="64" style="width:96px;height:96px;image-rendering:pixelated;border:1px solid #6a5530"></canvas>`;
  } else if (tab === 'weapon') {
    const fams = {}; for (const id of GE.WEAPON_IDS) { const w = GE.WEAPONS[id]; (fams[w.fam] = fams[w.fam] || []).push(w); }
    const W = GE.WEAPONS[c.weapon];
    body = Object.keys(fams).map((f) => `<div class="set slot"><span>${GE.FAM[f].name}</span><span>${fams[f].map((w) => `<button class="tog ${c.weapon === w.id ? 'on' : ''}" data-w="${w.id}" title="${esc(w.desc)}">${esc(w.name)} <span class="dim">${w.kg}kg ${w.len}m</span></button>`).join('')}</span></div>`).join('')
      + `<div class="set"><span>Off hand</span><span><button class="tog ${!c.off ? 'on' : ''}" data-off="">None</button>${W.hands === 1 ? GE.SHIELD_IDS.map((s) => `<button class="tog ${c.off === s ? 'on' : ''}" data-off="${s}">${GE.SHIELDS[s].name} <span class="dim">${GE.SHIELDS[s].kg}kg</span></button>`).join('') + (W.kg <= 1.8 ? `<button class="tog ${c.off === 'dual' ? 'on' : ''}" data-off="dual">Second ${esc(W.name.toLowerCase())}</button>` : '') : '<span class="dim">two-handed weapon</span>'}</span></div>
      <div class="dim" style="font-size:12.5px">${esc(W.desc)} · ${W.kg} kg, ${W.len} m, balance ${Math.round(W.bal * 100)}% toward the tip · ${GE.FAM[W.fam].name}</div>
      <table class="st mvl">${moveRows(c.cls, c.weapon)}</table>`;
  }
  const slots = profile.chars.map((x, i) => `<button class="tog ${CR.idx === i ? 'on' : ''}" data-slot="${i}">${esc(x.name)}</button>`).join('') + `<button class="tog ${CR.idx < 0 ? 'on' : ''}" data-slot="-1">+ New</button>`;
  $('crBody').innerHTML = `<h2>Character creator</h2><div class="set"><span>Characters</span><span>${slots}</span></div>
    <div class="set"><span>Name</span><input id="crName" maxlength="18" value="${esc(c.name)}"></div>
    <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div class="tabbody">${body}</div>${sheetFor(c)}
    <div class="btns"><button class="pbtn" id="crSave">${CR.idx >= 0 ? 'Save' : 'Save new character'}</button>${CR.idx >= 0 ? '<button class="pbtn" id="crCopy">Save as copy</button><button class="pbtn" id="crDel">Delete</button>' : ''}<button class="pbtn" id="crUse">Fight with this one</button><button class="pbtn" id="crBack">Back</button></div><div id="crMsg" class="dim"></div>`;
  const B = $('crBody');
  const re = (pv) => { renderCreator(); if (pv !== false) crPreview(); };
  B.querySelectorAll('[data-tab]').forEach((el) => (el.onclick = () => { click(); CR.tab = el.dataset.tab; re(false); }));
  B.querySelectorAll('[data-slot]').forEach((el) => (el.onclick = () => { openCreator(+el.dataset.slot); }));
  B.querySelectorAll('[data-bt]').forEach((el) => (el.onclick = () => { const t = GE.BODY_TYPES[el.dataset.bt]; c.body.w = t.w; c.body.m = t.m; click(); re(); }));
  B.querySelectorAll('[data-b]').forEach((el) => { el.oninput = () => { c.body[el.dataset.b] = +el.value; const lab = el.previousElementSibling.querySelector('b'); if (lab) lab.textContent = el.dataset.b === 'm' ? Math.round(c.body.m * 100) : c.body[el.dataset.b] + (el.dataset.b === 'h' ? ' cm' : ' kg'); }; el.onchange = () => re(); });
  B.querySelectorAll('[data-lv]').forEach((el) => { el.onchange = () => { L.voice = +el.value; re(false); if (AU) { AU.init(); AU.vox('effort', R.CLASSES[c.cls].voice * L.voice, {}); } }; });
  B.querySelectorAll('[data-cls]').forEach((el) => (el.onclick = () => { click(); c.cls = el.dataset.cls; re(); }));
  B.querySelectorAll('[data-lk]').forEach((el) => (el.onclick = () => { click(); L[el.dataset.lk] = +el.dataset.v; re(); }));
  B.querySelectorAll('[data-k]').forEach((el) => (el.onclick = () => { if (el.classList.contains('lock') || el.disabled) { AU && AU.play('locked'); return; } click(); L[el.dataset.k] = el.dataset.v; re(); }));
  B.querySelectorAll('[data-g]').forEach((el) => (el.onclick = () => { click(); c.gear[el.dataset.g] = el.dataset.v || null; re(); }));
  B.querySelectorAll('[data-x]').forEach((el) => (el.onclick = () => { click(); L.extras[el.dataset.x] = !L.extras[el.dataset.x]; re(); }));
  B.querySelectorAll('[data-w]').forEach((el) => (el.onclick = () => { click(); c.weapon = el.dataset.w; if (GE.WEAPONS[c.weapon].hands === 2 || (c.off === 'dual' && GE.WEAPONS[c.weapon].kg > 1.8)) c.off = null; re(); }));
  B.querySelectorAll('[data-off]').forEach((el) => (el.onclick = () => { click(); c.off = el.dataset.off || null; re(); }));
  $('crName').oninput = (e) => { c.name = String(e.target.value).replace(/[^\w .'\-]/g, '').slice(0, 18) || 'Fighter'; };
  const hp = $('heraldPrev'); if (hp) { const g = hp.getContext('2d'); g.imageSmoothingEnabled = false; MD.drawHerald(g, 0, 0, 64, 64, L); }
  const msg = (t) => { $('crMsg').textContent = t; };
  $('crSave').onclick = () => { click(); const s = GE.sanitizeChar(c); if (CR.idx >= 0) profile.chars[CR.idx] = s; else { if (profile.chars.length >= 8) return msg('You can keep 8 characters. Delete one first.'); profile.chars.push(s); CR.idx = profile.chars.length - 1; } saveProfile(); msg('Saved.'); renderCreator(); };
  if ($('crCopy')) $('crCopy').onclick = () => { if (profile.chars.length >= 8) return msg('You can keep 8 characters.'); profile.chars.push(GE.sanitizeChar(Object.assign({}, c, { name: c.name + ' II' }))); CR.idx = profile.chars.length - 1; saveProfile(); renderCreator(); };
  if ($('crDel')) $('crDel').onclick = () => { profile.chars.splice(CR.idx, 1); if (settings.pick === 'u:' + CR.idx) settings.pick = 'c:' + c.cls; saveProfile(); saveSettings(); openCreator(-1); };
  $('crUse').onclick = () => { $('crSave').onclick(); if (CR.idx >= 0) { settings.pick = 'u:' + CR.idx; settings.cls = c.cls; saveSettings(); openSelect('duel'); } };
  $('crBack').onclick = () => { click(); toMenu(); };
}
// ---------------------------------------------------------------- story
let storySel = null;
function openStory() {
  click(); kind = 'none'; MODE.story = null; MODE.cine = null; HOOK.afterTick = null;
  if (!storySel || !ST.isUnlocked(profile.story, storySel)) storySel = (ST.nextMission(profile.story) || ST.MISSIONS[ST.MISSIONS.length - 1]).id;
  showScreen('story'); renderStory();
  const ms = ST.missionById(storySel); startPreview(specFromChar(charFromPick(settings.pick)), ms.arena);
}
function renderStory() {
  const P = profile.story, ms = ST.missionById(storySel);
  const medal = (d) => (d == null ? '' : ` <span class="medal m${d}">${ST.DIFFS[d].name}</span>`);
  const chapters = ST.CAMPAIGN.map((ch) => `<div class="chap"><b>${esc(ch.title)}</b>${ch.missions.map((m, i) => { const un = ST.isUnlocked(P, m.id); return `<div class="mis ${storySel === m.id ? 'on' : ''} ${un ? '' : 'locked'}" ${un ? `data-ms="${m.id}"` : ''}>${un ? '' : '🔒 '}${i + 1}. ${esc(m.title)}${medal(P.done[m.id])}${P.cp[m.id] ? ' <span class="dim">(checkpoint)</span>' : ''}</div>`; }).join('')}</div>`).join('');
  const ch = ST.CAMPAIGN.find((c) => c.id === ms.chapter);
  const obj = { waves: 'Survive the waves', escort: 'Escort', hold: 'Hold the ground', duel: 'Duel', boss: 'Boss fight' }[ms.type];
  $('storyBody').innerHTML = `<h2>The Red Banner</h2><div class="dim" style="margin-bottom:8px">Story mode · ${ST.doneCount(P)} of ${ST.MISSIONS.length} missions</div>
    <div class="storycols"><div class="chaps">${chapters}</div>
    <div class="msinfo"><div class="dim" style="font-size:12px">${esc(ch.title)}</div><h3 style="margin:2px 0 6px">${esc(ms.title)}</h3><div class="dim" style="font-size:12.5px;margin-bottom:6px">${esc(ch.intro)}</div>
      <div><b>${obj}</b> · ${esc(S.ARENAS[ms.arena].name)}</div><div style="margin:6px 0">${esc(ms.brief[ms.brief.length - 1][1])}</div>
      <div class="set"><span>Difficulty</span><span>${ST.DIFFS.map((d, i) => `<button class="tog ${settings.storyDiff === i ? 'on' : ''}" data-sd="${i}" title="${esc(d.desc)}">${d.name}</button>`).join('')}</span></div>
      <div class="dim" style="font-size:12px">Fight as:</div>${pickCards(settings.pick)}
      <div class="btns"><button class="pbtn big" id="stPlay">${P.cp[ms.id] ? 'Start over' : 'Play'}</button>${P.cp[ms.id] ? '<button class="pbtn big" id="stCp">Continue from checkpoint</button>' : ''}<button class="pbtn" id="stBack">Back</button></div></div></div>`;
  const B = $('storyBody');
  B.querySelectorAll('[data-ms]').forEach((el) => (el.onclick = () => { click(); storySel = el.dataset.ms; renderStory(); startPreview(specFromChar(charFromPick(settings.pick)), ST.missionById(storySel).arena); }));
  B.querySelectorAll('[data-sd]').forEach((el) => (el.onclick = () => { click(); settings.storyDiff = +el.dataset.sd; saveSettings(); renderStory(); }));
  B.querySelectorAll('[data-p]').forEach((el) => (el.onclick = () => { click(); settings.pick = el.dataset.p; saveSettings(); renderStory(); startPreview(specFromChar(charFromPick(settings.pick)), ms.arena); }));
  $('stPlay').onclick = () => { click(); delete P.cp[ms.id]; saveProfile(); startMission(ms.id, false); };
  if ($('stCp')) $('stCp').onclick = () => { click(); startMission(ms.id, true); };
  $('stBack').onclick = () => { click(); toMenu(); };
}
function startMission(id, fromCp) {
  const ms = ST.missionById(id); const cp = fromCp ? (profile.story.cp[id] || 0) : 0;
  const pl = myFighter();
  const { cfg, st } = ST.startMission(ms, settings.storyDiff, pl, cp);
  MODE.story = { ms, st, cp, diff: settings.storyDiff }; MODE.hud = '';
  startMatch(cfg, 'story', { place: (m) => ST.placeMission(ms, st, m), noLock: true });
  HOOK.afterTick = storyAfterTick;
  M.phase = 'cut';
  const lines = (!fromCp && ms.id === ST.CAMPAIGN.find((c) => c.id === ms.chapter).missions[0].id ? [['', ST.CAMPAIGN.find((c) => c.id === ms.chapter).intro]] : []).concat(fromCp ? [['', `Checkpoint. ${ms.brief[ms.brief.length - 1][1]}`]] : ms.brief);
  startCine(lines);
}
function storyAfterTick() {
  if (kind !== 'story' || !MODE.story || !M || M.phase === 'cut' || MODE.story.st.done) return;
  const S0 = MODE.story, o = ST.tick(S0.ms, S0.st, M);
  if (S0.st.done) return;
  MODE.hud = `<b>${esc(S0.ms.title)}</b> · ${esc(o.msg || S0.st.msg || '')}`; MODE.boss = o.boss; MODE.escort = o.escort; MODE.breach = o.breach;
  if (o.zone) setZone(o.zone);
  for (const e of o.events) {
    if (e.type === 'stage' && e.of > 1) banner(S0.ms.type === 'duel' ? `Bout ${e.n}` : S0.ms.type === 'waves' ? `Wave ${e.n}` : 'Reinforcements', `${e.n} of ${e.of}`);
    if (e.type === 'phase') { banner(`${M.fighters[S0.st.bossId].name}`, e.text); feedText(e.text); }
  }
  const cpNow = S0.st.lastCp | 0;
  if (cpNow > (profile.story.cp[S0.ms.id] || 0) && cpNow > S0.cp) { ST.setCheckpoint(profile.story, S0.ms.id, cpNow); saveProfile(); feedText('Checkpoint reached'); }
}
function feedText(t) { const el = document.createElement('div'); el.className = 'kf'; el.textContent = t; $('feed').appendChild(el); setTimeout(() => el.remove(), 6000); }
function storyOverlay() {
  if (kind !== 'story' || !MODE.story) return;
  if (MODE.boss != null) { const b = M.fighters[MODE.boss]; if (b) { const w = Math.min(520, ov.width * 0.5), x = ov.width / 2 - w / 2, y = 14; og.fillStyle = 'rgba(0,0,0,0.6)'; og.fillRect(x - 3, y - 3, w + 6, 18); og.fillStyle = '#7a1010'; og.fillRect(x, y, w, 12); og.fillStyle = '#e04040'; og.fillRect(x, y, w * Math.max(0, b.hp / b.maxHp), 12); for (const ph of MODE.story.ms.phases || []) { og.fillStyle = '#ffd060'; og.fillRect(x + w * ph.at - 1, y - 2, 2, 16); } og.font = '700 14px Georgia,serif'; og.textAlign = 'center'; og.fillStyle = '#f4e6c0'; og.fillText(`${b.name}, ${b.title}`, ov.width / 2, y + 30); } }
  if (MODE.breach > 0.01) { const w = 200, x = ov.width / 2 - w / 2, y = 52; og.fillStyle = 'rgba(0,0,0,0.6)'; og.fillRect(x - 2, y - 2, w + 4, 10); og.fillStyle = '#ff8040'; og.fillRect(x, y, w * Math.min(1, MODE.breach), 6); og.font = '12px system-ui'; og.textAlign = 'center'; og.fillStyle = '#ffd0b0'; og.fillText('enemy in the ring', ov.width / 2, y + 20); }
}
function storyEnd() {
  const S0 = MODE.story; if (!S0) return toMenu();
  const won = S0.st.status === 'win'; const before = renown();
  if (won) { ST.complete(profile.story, S0.ms.id, S0.diff); saveProfile(); }
  const idx = ST.MISSIONS.indexOf(S0.ms), next = ST.MISSIONS[idx + 1];
  const why = (S0.st.done && !won && M.fighters[0] && !S.alive(M.fighters[0])) ? 'You fell.' : '';
  if (won) showEnd(`<h1 class="gold">Mission complete</h1><p style="text-align:center"><b>${esc(S0.ms.title)}</b> · ${ST.DIFFS[S0.diff].name}</p>${!next ? `<p style="text-align:center;max-width:620px;margin:10px auto">${esc(ST.EPILOGUE)}</p><p class="gold" style="text-align:center">The Red Banner is finished. Thank you for playing.</p>` : ''}${newUnlocks(before)}${statsTable()}`,
    next ? () => { storySel = next.id; startMission(next.id, false); } : null, next ? `Next: ${next.title}` : '', `<button class="pbtn" onclick="openStory()">Story menu</button>`);
  else { const cp = profile.story.cp[S0.ms.id] || 0; showEnd(`<h1 class="bad">Mission failed</h1><p style="text-align:center">${esc(S0.ms.title)} · ${esc(why || S0.st.why || 'The objective was lost.')}</p>${statsTable()}`, () => startMission(S0.ms.id, cp > 0), cp > 0 ? 'Retry from checkpoint' : 'Retry', `<button class="pbtn" onclick="startMission('${S0.ms.id}', false)">Restart mission</button><button class="pbtn" onclick="openStory()">Story menu</button>`); }
}
// ---------------------------------------------------------------- cutscenes: briefing lines over in-engine camera shots
function startCine(lines) { $('hud').classList.add('cine'); MODE.cine = { lines, i: 0, t: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, shot: null }; $('cut').style.display = 'block'; cineShot(); cineText(); }
function speakerFighter(name) { if (!name) return null; const n = name.toLowerCase(); return M.fighters.find((f) => f.name.toLowerCase() === n || (f.title && f.title.toLowerCase().includes(n.replace(/^the /, '')))) || M.fighters.find((f) => f.team === 1 && n.includes('raider') && f.title && /raider|boar/i.test(f.title)) || (/herald/i.test(n) ? null : M.fighters.find((f) => f.team === 1)); }
function cineShot() {
  const c = MODE.cine; const [who] = c.lines[c.i]; const f = speakerFighter(who); const k = c.i;
  c.shot = f ? { type: 'on', id: f.id, side: k % 2 ? 1 : -1 } : { type: 'wide', a0: k * 1.9 + 0.6 };
}
function cineText() { const c = MODE.cine; const [who, text] = c.lines[c.i]; c.t = 0; c.full = text; $('cutWho').textContent = who || ''; $('cutWho').style.display = who ? '' : 'none'; $('cutText').textContent = ''; $('cutHint').textContent = c.i < c.lines.length - 1 ? 'Click / Space: next · Esc: skip' : 'Click / Space: fight · Esc: skip'; }
function cineUpdate(dt) {
  const c = MODE.cine; if (!c) return; c.t += dt; const sh = c.shot;
  const n = Math.min(c.full.length, Math.floor(c.t * 55)); const el = $('cutText'); if (el.textContent.length !== n) el.textContent = c.full.slice(0, n);
  if (sh.type === 'on') { const f = M.fighters[sh.id]; const hd = RG.pt(f.rag, RG.P.HEAD); const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), rx = -fz, rz = fx; const d = 2.4 - Math.min(0.3, c.t * 0.05); c.pos.set(hd[0] + fx * d + rx * 0.7 * sh.side, hd[1] + 0.12, hd[2] + fz * d + rz * 0.7 * sh.side); c.look.set(hd[0] - rx * 0.3 * sh.side, hd[1] - 0.22, hd[2] - rz * 0.3 * sh.side); c.fov = 40; }
  else { const A = M.arena, r = A.shape === 'circle' ? A.r * 0.95 : Math.min(A.hw, A.hd) * 1.1; const a = sh.a0 + c.t * 0.06; c.pos.set(Math.cos(a) * r, 3.6 - Math.min(0.8, c.t * 0.1), Math.sin(a) * r); c.look.set(0, 1.0, 0); c.fov = 50; }
}
function cineNext() { const c = MODE.cine; if (!c) return; if ($('cutText').textContent.length < c.full.length) { c.t = 99; return; } c.i++; if (c.i >= c.lines.length) return cineEnd(); cineShot(); cineText(); camState.init = true; }
function cineSkip() { cineEnd(); }
function cineEnd() { $('hud').classList.remove('cine'); MODE.cine = null; $('cut').style.display = 'none'; camState.init = true; if (M && M.phase === 'cut') { M.phase = 'intro'; M.phaseT = 0; } lockMouse(); }
// ---------------------------------------------------------------- career
let CAREER = null, careerTab = 'fight';
function loadCareer() { const c = load(CKEY); CAREER = c && c.v === 1 && c.char ? c : null; if (CAREER) CAREER.char = GE.sanitizeChar(CAREER.char); return CAREER; }
function saveCareer() { try { if (CAREER) localStorage.setItem(CKEY, JSON.stringify(CAREER)); else localStorage.removeItem(CKEY); } catch (e) { /* private mode */ } }
function openCareer() {
  click(); kind = 'none'; MODE.career = null; HOOK.afterTick = null; loadCareer();
  showScreen('career'); renderCareer();
  if (CAREER && CAREER.alive) startPreview(CA.fighterSpec(CAREER), 'courtyard'); else startPreview(specFromChar(charFromPick(settings.pick)), 'pit');
}
const careerNew = { pick: null, starter: 'rusty_knife', permadeath: false, name: '' };
function renderCareer() {
  const B = $('careerBody');
  if (!CAREER || !CAREER.alive) {
    const dead = CAREER && !CAREER.alive ? CAREER : null;
    careerNew.pick = careerNew.pick || settings.pick;
    B.innerHTML = `<h2>Career</h2>${dead ? `<div class="grave"><b>${esc(dead.char.name)}</b> fell in the ${esc(CA.RANKS[dead.rank].name)} on day ${dead.day}. ${dead.wins} wins, ${dead.kills} kills.</div>` : ''}
      <div class="dim">Start from nothing: rags, a rusty knife or a club, and 10 gold. Fight in the peasant pit, then town brawls, squire bouts, the knights' tournament and finally for the champion's title. Purses are <b>in-game gold only</b>: nothing here can be bought with real money and nothing can be cashed out.</div>
      <div class="dim" style="font-size:12px;margin-top:8px">Who are you? (your look and body come from this character; make your own in the creator)</div>${pickCards(careerNew.pick)}
      <div class="set"><span>Name</span><input id="cnName" maxlength="18" value="${esc(careerNew.name || pickName(careerNew.pick))}"></div>
      <div class="set"><span>Start with</span><span>${Object.keys(CA.STARTERS).map((k) => `<button class="tog ${careerNew.starter === k ? 'on' : ''}" data-st="${k}">${CA.STARTERS[k]}</button>`).join('')}</span></div>
      <div class="set"><span>Permadeath</span><button class="tog ${careerNew.permadeath ? 'on' : ''}" id="cnPd">${careerNew.permadeath ? 'On: die once and it\'s over' : 'Off: a loss costs gold and leaves you hurt'}</button></div>
      <div class="btns"><button class="pbtn big" id="cnGo">Begin</button><button class="pbtn" id="cnCr">Character creator</button><button class="pbtn" id="cnBack">Back</button></div>
      ${profile.fallen.length ? `<div class="dim" style="margin-top:10px;font-size:12px">Hall of the fallen: ${profile.fallen.slice(-6).map((x) => esc(x)).join(' · ')}</div>` : ''}`;
    B.querySelectorAll('[data-p]').forEach((el) => (el.onclick = () => { click(); careerNew.pick = el.dataset.p; careerNew.name = ''; renderCareer(); startPreview(specFromChar(charFromPick(careerNew.pick)), 'pit'); }));
    B.querySelectorAll('[data-st]').forEach((el) => (el.onclick = () => { click(); careerNew.starter = el.dataset.st; renderCareer(); }));
    $('cnName').oninput = (e) => { careerNew.name = String(e.target.value).replace(/[^\w .'\-]/g, '').slice(0, 18); };
    $('cnPd').onclick = () => { click(); careerNew.permadeath = !careerNew.permadeath; renderCareer(); };
    $('cnGo').onclick = () => { click(); const ch = charFromPick(careerNew.pick); ch.name = careerNew.name || pickName(careerNew.pick); CAREER = CA.newCareer(ch, { starter: careerNew.starter, permadeath: careerNew.permadeath }); CAREER.nextFoe = CA.opponent(CAREER); saveCareer(); careerTab = 'fight'; renderCareer(); startPreview(CA.fighterSpec(CAREER), 'courtyard'); };
    $('cnCr').onclick = () => openCreator(-1); $('cnBack').onclick = () => { click(); toMenu(); };
    return;
  }
  const c = CAREER, RK = CA.RANKS[c.rank]; if (!c.nextFoe) { c.nextFoe = CA.opponent(c); saveCareer(); }
  const msg = (t) => { const m = $('caMsg'); if (m) m.textContent = t; };
  const act = (r) => { if (r && r.msg) { AU && AU.play(r.ok ? 'buy' : 'locked'); } saveCareer(); renderCareer(); msg(r ? r.msg : ''); startPreview(CA.fighterSpec(c), 'courtyard'); };
  const tabs = [['fight', 'Next fight'], ['merchant', 'Merchant'], ['smith', 'Smith'], ['physician', 'Physician'], ['train', 'Training'], ['log', 'Log']];
  let body = '';
  if (careerTab === 'fight') {
    const o = c.nextFoe, oa = GE.armorSpecFromGear(o.gear);
    body = `<div class="foe"><b style="font-size:16px">${esc(o.name)}</b> <span class="dim">· ${esc(o.title)}</span><div>${GE.WEAPONS[o.weapon].name}${o.off ? ' + ' + GE.SHIELDS[o.off].name : ''} · ${o.body.h} cm, ${o.body.w} kg · armor: head ${oa.head}, body ${oa.torso}, arms ${oa.arms}, legs ${oa.legs}</div><div class="dim">${esc(RK.name)} · fight ${c.fight + 1} of ${RK.fights} · purse ${RK.purse[0]}-${RK.purse[1]} gold${c.fight === RK.fights - 1 ? ' + champion\'s bonus' : ''}</div></div>
      <div class="dim" style="font-size:12px;margin:6px 0">${esc(RK.blurb)}</div>
      <div class="btns"><button class="pbtn big" id="caFight" ${c.hpFrac < 0.15 ? 'disabled' : ''}>Fight</button><button class="pbtn" id="caRest">Rest a day</button></div>${c.hpFrac < 0.35 ? '<div class="bad">You are badly hurt. See the physician or rest first.</div>' : ''}`;
  } else if (careerTab === 'merchant') {
    const st = CA.stock(c); const group = (k, f) => st.filter(f).map((it) => `<div class="sitem"><div><b>${esc(it.name)}</b> <span class="dim">${it.kind === 'weapon' ? `${GE.WEAPONS[it.id].kg} kg · ${GE.WEAPONS[it.id].len} m · ${GE.FAM[GE.WEAPONS[it.id].fam].name}` : it.kind === 'shield' ? `${GE.SHIELDS[it.id].kg} kg shield` : `${GE.SLOT_NAME[it.slot]} · protection ${GE.ARMOR[it.id].tier} · ${GE.ARMOR[it.id].kg} kg`}</span></div><div><span class="pr">${it.price}</span>${c.owned.includes(it.id) ? '<span class="dim">owned</span>' : `<button class="pbtn sm" data-cbuy="${it.id}" ${c.gold >= it.price ? '' : 'disabled'}>Buy</button>`}</div></div>`).join('');
    const owned = c.owned.map((id) => { const eq = c.equip.weapon === id || c.equip.off === id || Object.values(c.equip.gear).includes(id); const nm = (GE.WEAPONS[id] || GE.SHIELDS[id] || GE.ARMOR[id]).name; return `<button class="tog ${eq ? 'on' : ''}" data-ceq="${id}" title="${eq ? 'equipped' : 'click to equip'}">${esc(nm)}</button>${eq && GE.WEAPONS[id] ? '' : `<button class="tog" data-csell="${id}" title="sell for ${Math.floor(CA.itemPrice(id) * 0.4)} gold">sell</button>`}`; }).join(' ');
    body = `<div class="dim" style="font-size:12px">The merchant's stock grows with your rank. Gold is in-game only.</div><h4>Your gear</h4><div>${owned}</div><div class="btns"><button class="tog" id="caOffNone">Empty off hand</button>${GE.SLOTS.map((s) => c.equip.gear[s] ? `<button class="tog" data-cun="${s}">take off ${GE.SLOT_NAME[s].toLowerCase()}</button>` : '').join('')}</div>
      <h4>Weapons</h4>${group('w', (x) => x.kind === 'weapon')}<h4>Shields</h4>${group('s', (x) => x.kind === 'shield')}<h4>Armor</h4>${group('a', (x) => x.kind === 'armor')}`;
  } else if (careerTab === 'smith') {
    const cost = CA.repairCost(c);
    body = `<div>Armor condition:</div>${GE.SLOTS.filter((s) => c.equip.gear[s] && c.armorInt[s] != null).map((s) => `<div class="sbar"><span>${GE.ARMOR[c.equip.gear[s]].name}</span><i><b style="width:${Math.round(c.armorInt[s] * 100)}%;background:${c.armorInt[s] < 0.5 ? '#c06040' : '#c8a050'}"></b></i><em>${Math.round(c.armorInt[s] * 100)}%</em></div>`).join('') || '<div class="dim">No armor worth mending.</div>'}
      <div class="btns"><button class="pbtn" id="caRepair" ${cost && c.gold >= cost ? '' : 'disabled'}>Mend all (${cost} gold)</button></div><div class="dim" style="font-size:12px">Dents stay from fight to fight and weaken the armor; a piece beaten to nothing is lost.</div>`;
  } else if (careerTab === 'physician') {
    body = `<div>Health ${Math.round(c.hpFrac * 100)}%${c.limp ? ' · <span class="bad">limping</span>' : ''}${c.weakArm ? ' · <span class="bad">weak arm</span>' : ''}</div>
      ${Object.keys(CA.HEALS).map((k) => `<div class="sitem"><div><b>${CA.HEALS[k].name}</b><div class="dim" style="font-size:12px">${CA.HEALS[k].desc}</div></div><div><span class="pr">${CA.HEALS[k].cost}</span><button class="pbtn sm" data-heal="${k}">Pay</button></div></div>`).join('')}
      <div class="sitem"><div><b>Rest a day</b><div class="dim" style="font-size:12px">Free. +25% health, injuries may heal.</div></div><div><button class="pbtn sm" id="caRest2">Rest</button></div></div>`;
  } else if (careerTab === 'train') {
    body = Object.keys(CA.STATS).map((k) => `<div class="sitem"><div><b>${CA.STATS[k]} ${c.stats[k]}/${CA.STAT_MAX}</b><div class="dim" style="font-size:12px">${{ str: 'More muscle: swing power, heavier weapons swing faster', end: 'More stamina and faster recovery', skill: 'Faster swings, wider deflect window', vit: 'More health' }[k]}</div></div><div><span class="pr">${CA.trainCost(c, k)}</span><button class="pbtn sm" data-train="${k}" ${c.stats[k] < CA.STAT_MAX && c.gold >= CA.trainCost(c, k) ? '' : 'disabled'}>Train (1 day)</button></div></div>`).join('') + '<div class="dim" style="font-size:12px">Fighting also makes you better: every few wins a stat rises on its own.</div>';
  } else body = `<div class="log">${c.log.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
  const sp = CA.fighterSpec(c);
  B.innerHTML = `<h2>${esc(c.char.name)}${c.champion ? ' <span class="gold">· Champion</span>' : ''}</h2>
    <div class="carhead"><span class="rank">${esc(RK.name)}</span> · day ${c.day} · <span class="gold">${c.gold} gold</span> <span class="dim" style="font-size:11px">(in-game)</span> · ${c.wins} W / ${c.losses} L · ${c.permadeath ? '<span class="bad">permadeath</span>' : 'no permadeath'}</div>
    <div class="sbar"><span>Health</span><i><b style="width:${Math.round(c.hpFrac * 100)}%;background:#c04040"></b></i><em>${Math.round(c.hpFrac * 100)}%${c.limp ? ' · limp' : ''}${c.weakArm ? ' · weak arm' : ''}</em></div>
    <div class="dim" style="font-size:12px">Strength ${c.stats.str} · Endurance ${c.stats.end} · Skill ${c.stats.skill} · Vitality ${c.stats.vit}</div>
    <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${careerTab === k ? 'on' : ''}" data-ctab="${k}">${n}</button>`).join('')}</div><div class="tabbody">${body}</div><div id="caMsg" class="good"></div>
    ${sheetFor({ cls: sp.cls, body: sp.body, gear: sp.gear, weapon: sp.weapon, off: sp.off }, sp.train)}
    <div class="btns"><button class="pbtn" id="caBack">Back to menu</button><button class="pbtn" id="caQuit">Retire this fighter</button></div>`;
  B.querySelectorAll('[data-ctab]').forEach((el) => (el.onclick = () => { click(); careerTab = el.dataset.ctab; renderCareer(); }));
  B.querySelectorAll('[data-cbuy]').forEach((el) => (el.onclick = () => act(CA.buy(c, el.dataset.cbuy))));
  B.querySelectorAll('[data-csell]').forEach((el) => (el.onclick = () => act(CA.sell(c, el.dataset.csell))));
  B.querySelectorAll('[data-ceq]').forEach((el) => (el.onclick = () => act(CA.equip(c, el.dataset.ceq))));
  B.querySelectorAll('[data-cun]').forEach((el) => (el.onclick = () => act(CA.unequip(c, el.dataset.cun))));
  if ($('caOffNone')) $('caOffNone').onclick = () => act(CA.unequip(c, 'off'));
  B.querySelectorAll('[data-heal]').forEach((el) => (el.onclick = () => act(CA.heal(c, el.dataset.heal))));
  B.querySelectorAll('[data-train]').forEach((el) => (el.onclick = () => act(CA.train(c, el.dataset.train))));
  if ($('caRepair')) $('caRepair').onclick = () => act(CA.repair(c));
  for (const id of ['caRest', 'caRest2']) if ($(id)) $(id).onclick = () => act(CA.rest(c));
  if ($('caFight')) $('caFight').onclick = () => { click(); careerFight(); };
  $('caBack').onclick = () => { click(); toMenu(); };
  $('caQuit').onclick = () => { if (!confirm('Retire this fighter? The career ends.')) return; profile.fallen.push(`${c.char.name} (retired, ${CA.RANKS[c.rank].name})`); saveProfile(); CAREER = null; saveCareer(); renderCareer(); };
}
function careerFight() {
  const c = CAREER, RK = CA.RANKS[c.rank];
  const mine = Object.assign(CA.fighterSpec(c), { team: 0, ctrl: 'player' });
  MODE.career = { title: RK.name, sub: `Fight ${c.fight + 1} of ${RK.fights}` }; MODE.hud = `<b>${esc(RK.name)}</b> · fight ${c.fight + 1} of ${RK.fights} · vs ${esc(c.nextFoe.name)}`;
  startMatch({ mode: 'career', arena: RK.arena, winsNeeded: 1, roundTime: 0, fighters: [mine, Object.assign({}, c.nextFoe)] }, 'career');
}
function careerOver() {
  const c = CAREER; const f = M.fighters[0]; const won = M.winner === 0; const died = !S.alive(f);
  const armorInt = {}; for (const l of R.LOCS) if (f.armor[l].max > 0) armorInt[l] = f.armor[l].tier > 0 ? f.armor[l].int : 0;
  const rank0 = c.rank, before = renown();
  const lines = CA.applyResult(c, { won, died, hpFrac: Math.max(0, f.hp) / f.maxHp, limp: f.limp, weakArm: f.weakArm, armorInt, kills: f.stats.kills });
  if (c.rank > rank0) profile.promos = (profile.promos | 0) + 1;
  if (c.champion && won && rank0 === CA.RANKS.length - 1) profile.champions = (profile.champions | 0) + 1;
  if (won) profile.wins++; else profile.losses++;
  if (!c.alive) profile.fallen.push(`${c.char.name} (day ${c.day}, ${CA.RANKS[c.rank].name})`);
  c.nextFoe = c.alive ? CA.opponent(c) : null; saveCareer(); saveProfile();
  showEnd(`<h1 class="${won ? 'gold' : 'bad'}">${won ? 'Victory' : c.alive ? 'Beaten' : 'Dead'}</h1><div style="max-width:620px;margin:0 auto">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>${newUnlocks(before)}${statsTable()}`, () => openCareer(), c.alive ? 'Back to camp' : 'Career over');
}
// ---------------------------------------------------------------- settings
function settingsHTML(inGameP) {
  const rng = (k, label, min, max, step) => `<div class="set"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${settings[k]}" data-s="${k}"></div>`;
  const tg = (k, label) => `<div class="set"><span>${label}</span><button class="tog ${settings[k] ? 'on' : ''}" data-t="${k}">${settings[k] ? 'On' : 'Off'}</button></div>`;
  return rng('sens', 'Mouse sensitivity', 0.2, 3, 0.05) + tg('invertY', 'Invert camera Y') + rng('master', 'Master volume', 0, 1, 0.05) + rng('sfx', 'Effects volume', 0, 1, 0.05) + rng('music', 'Music volume', 0, 1, 0.05)
    + tg('ps2', 'PS2 look (480p + dither)') + tg('blood', 'Blood') + tg('shake', 'Camera shake') + tg('shadows', 'Shadows (off = faster)') + tg('showFps', 'Show FPS')
    + (inGameP ? '' : `<div class="set"><span>Your name</span><input id="setName" maxlength="16" value="${esc(settings.name)}"></div>`);
}
function wireSettings(box) {
  box.querySelectorAll('[data-s]').forEach((el) => (el.oninput = () => { settings[el.dataset.s] = +el.value; saveSettings(); applyVolumes(); }));
  box.querySelectorAll('[data-t]').forEach((el) => (el.onclick = () => { const k = el.dataset.t; settings[k] = !settings[k]; saveSettings(); el.classList.toggle('on', settings[k]); el.textContent = settings[k] ? 'On' : 'Off'; if (FXS) FXS.blood = settings.blood; if (k === 'ps2') onResize(); if (k === 'shadows' && renderer) { renderer.shadowMap.enabled = settings.shadows; if (AR) AR.sun.castShadow = settings.shadows; scene && scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } }));
  const n = box.querySelector('#setName'); if (n) n.oninput = () => { settings.name = String(n.value).replace(/[^\w .\-\[\]]/g, '').slice(0, 16) || 'Player'; saveSettings(); };
}
function click() { AU && AU.init(); applyVolumes(); AU && AU.play('click'); }
// ---------------------------------------------------------------- boot
function boot() {
  if (!initRenderer()) return;
  $('verTag').textContent = 'v' + VERSION + ' · by w8eyzzz';
  $('mStory').onclick = () => openStory(); $('mCareer').onclick = () => openCareer();
  $('mDuel').onclick = () => openSelect('duel'); $('mGauntlet').onclick = () => openSelect('gauntlet'); $('mBrawl').onclick = () => openSelect('brawl'); $('mTrain').onclick = () => openSelect('training');
  $('mArmory').onclick = () => openCreator(settings.pick.startsWith('u:') ? +settings.pick.slice(2) : -1);
  $('mSettings').onclick = () => { click(); $('setBody').innerHTML = settingsHTML(false); wireSettings($('setBody')); $('settings').style.display = 'block'; };
  $('setClose').onclick = () => { $('settings').style.display = 'none'; };
  $('mHow').onclick = () => { click(); $('how').style.display = 'block'; }; $('howClose').onclick = () => ($('how').style.display = 'none');
  document.addEventListener('pointerdown', () => { if (AU && AU.init()) { applyVolumes(); if (kind === 'attract' || kind === 'none') AU.startMusic(); } }, { once: true });
  showScreen('menu'); renderMenuStats(); startAttract();
  requestAnimationFrame(frame);
  const j = Q.get('join'); if (j && window.openMpJoin) setTimeout(() => window.openMpJoin(j), 200);
  window.__hgs = window.__hgs || {};
}
// test hooks (?debug=1)
if (DEBUG) {
  window.__hgs = {
    get M() { return M; }, get kind() { return kind; }, get meId() { return meId; }, get run() { return run; }, get views() { return views; }, get fps() { return fps; }, input, keys, settings, profile, MODE, CR,
    get career() { return CAREER; }, set career(v) { CAREER = v; }, launch, startMatch, openSelect, openShop, shopBuy, startWave, toMenu, showScreen, setPause, handleEvent, trainStat, openCreator, renderCreator, renderSelect, edge: EDGE, mouseDelta,
    openStory, startMission, cineNext, cineSkip, openCareer, careerFight, renderCareer, saveCareer, startPreview,
    step: (n) => { for (let i = 0; i < (n || 1); i++) simTick(); handleEvents(); },
    get camera() { return camera; }, get renderer() { return renderer; }, get scene() { return scene; }, S, R, AI, RG, GE, ST, CA,
  };
}
window.NETS = NETS;
