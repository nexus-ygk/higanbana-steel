// Higanbana Steel v1.0: the game around the simulation. Renderer and camera, keyboard / mouse / gamepad input, the stance
// indicator and HUD, effects and sound from sim events, menus (fighter select, armory, settings, how to play), the modes
// (Duel, Gauntlet with its shop, Brawl 2v2, Training yard), end screens, saved settings and progress (localStorage), and the main
// loop. The sim runs at a fixed 60 ticks a second; online, a client draws the host's snapshots instead (see netgame.js).
'use strict';
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug'), NORENDER = Q.has('norender');
const VERSION = '1.0.0';
const R = window.HGSRules, S = window.HGSSim, AI = window.HGSAI, RG = window.HGSRag, MD = HGSModels, AU = window.HGSAudio, NET = window.HGSNet;
const DT = S.DT;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ---------------------------------------------------------------- settings and profile (localStorage)
const SKEY = 'hgs_settings_v1', PKEY = 'hgs_profile_v1';
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const settings = Object.assign({ sens: 1, invertY: false, master: 0.8, sfx: 1, music: 0.45, blood: true, shake: true, shadows: true, showFps: false, name: 'Player', cls: 'ronin', arena: 'courtyard', diff: 1, opp: 'random' }, load(SKEY));
const profile = Object.assign({ wins: 0, losses: 0, duels: 0, duelWins: 0, brawls: 0, brawlWins: 0, online: 0, onlineWins: 0, gauntletBest: 0, gauntletRuns: 0, kills: 0, cos: {} }, load(PKEY));
function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* private mode */ } }
function saveProfile() { try { localStorage.setItem(PKEY, JSON.stringify(profile)); } catch (e) { /* private mode */ } }
function applyVolumes() { if (AU) AU.setVolumes(settings.master, settings.sfx, settings.music); }
function cosOf(cls) { return Object.assign({}, MD.DEFAULT_COS[cls], profile.cos[cls] || {}); }
const unlocked = (need) => profile.wins >= need;

// ---------------------------------------------------------------- renderer
let renderer = null, scene = null, camera = null, AR = null, FXS = null;
const canvas = $('c'), ov = $('ov'), og = ov.getContext('2d');
function initRenderer() {
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !NORENDER, powerPreference: 'high-performance' }); }
  catch (e) { const m = document.createElement('div'); m.id = 'nogl'; m.className = 'nogl'; m.textContent = 'WebGL is not available in this browser, so the game cannot start.'; document.body.appendChild(m); return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !!settings.shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
  camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 400);
  onResize(); window.addEventListener('resize', onResize);
  return true;
}
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  if (renderer) renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ov.width = w; ov.height = h; if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
}
let sceneArena = null;
function newScene(arenaId) {
  if (AR && AR.env) AR.env.dispose();
  scene = new THREE.Scene(); AR = MD.buildArena(arenaId, scene, renderer); sceneArena = arenaId;
  FXS = MD.FX(scene); FXS.blood = !!settings.blood;
  renderer.shadowMap.enabled = !!settings.shadows; AR.sun.castShadow = !!settings.shadows;
}

// ---------------------------------------------------------------- state
let M = null;            // the running match
let views = [];          // fighter models
let meId = -1;           // my fighter
let kind = 'none';       // attract | preview | duel | brawl | gauntlet | training | online
let paused = false, run = null, lastCfg = null, evQ = [], overT = -1, endShown = false;
const floats = []; let shakeT = 0, shakeK = 0;
const NETS = { role: null, remoteInput: null, afterTick: null, clientFrame: null };
const me = () => (M && meId >= 0 ? M.fighters[meId] : null);
const TEAM_RING = [0x5aa0ff, 0xff4a4a];

function buildViews() {
  for (const v of views) scene.remove(v.FM.root);
  views = M.fighters.map((f) => {
    const tiers = {}; for (const l of R.LOCS) tiers[l] = f.armor[l].tier;
    const ring = kind === 'brawl' || kind === 'online' && M.fighters.length > 2 ? (f.id === meId ? 0xffd060 : TEAM_RING[f.team]) : (kind === 'gauntlet' && f.id === meId ? 0xffd060 : null);
    const FM = MD.build({ cls: f.cls, cos: f.cos, armor: tiers, peasant: f.peasant, wTier: f.wTier, id: f.id, ring: kind === 'attract' || kind === 'preview' ? null : ring });
    scene.add(FM.root);
    return { f, FM, step: Math.floor(f.walkPh / Math.PI) };
  });
}
function startMatch(cfg, k, opts) {
  opts = opts || {};
  kind = k; lastCfg = cfg; paused = false; evQ = []; overT = -1; endShown = false; floats.length = 0;
  M = S.createMatch(cfg);
  meId = opts.myId != null ? opts.myId : M.fighters.findIndex((f) => f.ctrl === 'player');
  newScene(cfg.arena);
  buildViews();
  camState.init = true;
  if (k !== 'attract' && k !== 'preview') { AU && AU.stopMusic(); AU && AU.crowd(cfg.arena === 'pit'); showScreen('hud'); input.stanceV = [0, 0]; input.stance = 1; input.lock = true; lockMouse(); }
  else AU && AU.crowd(false);
  $('train').style.display = k === 'training' ? 'block' : 'none';
  $('gHead').style.display = k === 'gauntlet' ? 'block' : 'none';
  $('rTop').style.display = k === 'training' ? 'none' : 'flex';
  if (k === 'training') renderTrain();
  return M;
}

// ---------------------------------------------------------------- input
const keys = {};
const input = { stance: 1, stanceV: [0, 0], lock: true, target: -1, edges: {}, mt: 0, camYaw: 0, camPitch: 0.25, gp: null };
const EDGE = (a) => { input.edges[a] = true; };
function inGame() { return M && kind !== 'attract' && kind !== 'preview' && !paused && $('hud').style.display !== 'none'; }
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape') { if (inGame()) setPause(true); else if (paused) setPause(false); return; }
  if (!inGame()) return;
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  switch (e.code) {
    case 'KeyF': EDGE('gb'); break; case 'KeyE': EDGE('feint'); break; case 'Space': EDGE('dodge'); e.preventDefault(); break;
    case 'KeyQ': input.lock = !input.lock; break; case 'Tab': cycleTarget(); e.preventDefault(); break;
    case 'ArrowLeft': input.stance = 0; break; case 'ArrowUp': input.stance = 1; break; case 'ArrowRight': input.stance = 2; break;
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('contextmenu', (e) => { if (inGame()) e.preventDefault(); });
canvas.addEventListener('mousedown', (e) => {
  if (!inGame()) return;
  if (document.pointerLockElement !== canvas) { lockMouse(); }
  if (e.button === 0) EDGE('light'); else if (e.button === 2) EDGE('heavy');
});
addEventListener('wheel', (e) => { if (inGame()) cycleTarget(e.deltaY > 0 ? 1 : -1); });
function lockMouse() { if (NORENDER || DEBUG && Q.has('nolock')) return; try { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed now */ } }
addEventListener('mousemove', (e) => {
  if (!inGame()) return;
  const locked = document.pointerLockElement === canvas;
  const dx = locked ? e.movementX : 0, dy = locked ? e.movementY : 0;
  mouseDelta(dx, dy);
});
function mouseDelta(dx, dy) {
  const s = settings.sens;
  const f = me();
  if (input.lock && f && f.lock) {
    // stance from mouse direction: the vector drifts back to center so the next flick reads cleanly
    input.stanceV[0] = clamp(input.stanceV[0] + dx * 0.012 * s, -1, 1); input.stanceV[1] = clamp(input.stanceV[1] + dy * 0.012 * s, -1, 1);
    const [vx, vy] = input.stanceV; const l = Math.hypot(vx, vy);
    if (l > 0.45) { if (vy < 0 && -vy > Math.abs(vx) * 0.8) input.stance = 1; else input.stance = vx < 0 ? 0 : 2; }
    // swing power: mouse travel along the swing during the windup
    if (f.state === 'attack' && f.st < f.windupEff) { const d = f.moveDir; const along = d === 2 ? -dx : d === 0 ? dx : dy; input.mt += Math.max(0, along) * s; }
  } else {
    input.camYaw -= dx * 0.0032 * s; input.camPitch = clamp(input.camPitch + dy * 0.0028 * s * (settings.invertY ? -1 : 1), -0.35, 0.9);
    if (f && f.state === 'attack' && f.st < f.windupEff) input.mt += Math.hypot(dx, dy) * 0.6 * s;
  }
}
function cycleTarget(dir) {
  const f = me(); if (!f) return; const en = S.enemies(M, f); if (!en.length) return;
  en.sort((a, b) => a.id - b.id); const i = en.findIndex((o) => o.id === f.target);
  const n = en[(i + (dir || 1) + en.length) % en.length]; input.target = n.id; input.lock = true;
}
function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const g of gps) if (g && g.connected) { gp = g; break; }
  if (!gp) { input.gp = null; return; }
  const prev = input.gpPrev || {}; const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const now = { rb: b(5), rt: b(7) || (gp.buttons[7] && gp.buttons[7].value > 0.5), a: b(0), x: b(2), bb: b(1), lb: b(4), l3: b(10), st: b(9) };
  if (inGame()) {
    if (now.rb && !prev.rb) EDGE('light'); if (now.rt && !prev.rt) EDGE('heavy'); if (now.a && !prev.a) EDGE('dodge'); if (now.x && !prev.x) EDGE('gb'); if (now.bb && !prev.bb) EDGE('feint'); if (now.lb && !prev.lb) input.lock = !input.lock;
  }
  if (now.st && !prev.st) { if (inGame()) setPause(true); else if (paused) setPause(false); }
  input.gpPrev = now;
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
  input.gp = { lx: dz(gp.axes[0] || 0), ly: dz(gp.axes[1] || 0), rx: dz(gp.axes[2] || 0), ry: dz(gp.axes[3] || 0), sprint: now.l3 };
  if (inGame()) {
    const f = me();
    if (input.lock && f && f.lock) {
      const { rx, ry } = input.gp; if (Math.hypot(rx, ry) > 0.5) { if (ry < 0 && -ry > Math.abs(rx) * 0.8) input.stance = 1; else input.stance = rx < 0 ? 0 : 2; }
      if (f.state === 'attack' && f.st < f.windupEff) input.mt += Math.hypot(rx - (input.gpR || [0, 0])[0], ry - (input.gpR || [0, 0])[1]) * 60;
      input.gpR = [rx, ry];
    } else mouseDelta(input.gp.rx * 14, input.gp.ry * 10);
  }
}
function playerInput() {
  const inp = S.blankInput();
  let fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), rt = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (input.gp) { fwd -= input.gp.ly; rt += input.gp.lx; }
  const cy = camState.yaw; const cf = [Math.sin(cy), Math.cos(cy)], cr = [-Math.cos(cy), Math.sin(cy)];
  let mx = cf[0] * fwd + cr[0] * rt, mz = cf[1] * fwd + cr[1] * rt; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  inp.mx = mx; inp.mz = mz; inp.stance = input.stance; inp.lock = input.lock; inp.target = input.target;
  inp.sprint = !!(keys.ShiftLeft || keys.ShiftRight || (input.gp && input.gp.sprint));
  for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge']) { inp[a] = !!input.edges[a]; input.edges[a] = false; }
  inp.mt = input.mt; input.mt = 0;
  return inp;
}

// ---------------------------------------------------------------- loop
let lastT = performance.now(), acc = 0, fpsT = 0, fpsN = 0, fps = 0;
function simTick() {
  const inputs = {};
  for (const f of M.fighters) {
    if (f.id === meId && f.ctrl === 'player') inputs[f.id] = playerInput();
    else if (f.ctrl === 'bot' || f.ctrl === 'dummy') inputs[f.id] = AI.think(M, f);
    else if (f.ctrl === 'remote' && NETS.remoteInput) inputs[f.id] = NETS.remoteInput(f);
  }
  S.step(M, inputs);
  if (NETS.afterTick) NETS.afterTick();
  if (M.events.length) { for (const e of M.events) evQ.push(e); M.events.length = 0; }
}
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  fpsT += dt; fpsN++; if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  pollGamepad();
  if (M && !paused) {
    if (NETS.role === 'client' && kind === 'online') { if (NETS.clientFrame) NETS.clientFrame(dt); }
    else {
      const sdt = dt * (M.slowT > 0 ? 0.3 : 1); acc += sdt; let n = 0;
      while (acc >= DT && n < 8) { simTick(); acc -= DT; n++; }
      if (n === 8) acc = 0;
    }
    handleEvents();
    if (M.over && kind === 'attract') { startAttract(); return; }
    if (M.over && !endShown && kind !== 'attract' && kind !== 'preview') { if (overT < 0) overT = now; if (now - overT > 1200) { endShown = true; onMatchOver(); } }
  }
  if (!M || !scene) return;
  updateViews(dt);
  updateCamera(dt);
  if (FXS) FXS.update(dt * (M.slowT > 0 ? 0.35 : 1));
  if (AR) MD.animateArena(AR, now / 1000);
  if (!NORENDER) renderer.render(scene, camera);
  drawOverlay(dt);
  if (kind !== 'attract' && kind !== 'preview') updateHUD();
}
function updateViews(dt) {
  const f0 = me();
  for (const v of views) {
    MD.pose(v.FM, v.f.rag);
    const off = MD.syncArmor(v.FM, v.f.armor);
    if (off.length && FXS) { const a = S.byId(M, v.f.lastHitBy); FXS.debris(off, a ? v.f.x - a.x : Math.random() - 0.5, a ? v.f.z - a.z : Math.random() - 0.5); }
    // footsteps
    const st = Math.floor(v.f.walkPh / Math.PI);
    if (st !== v.step) { v.step = st; if (v.f.walkAmt > 0.25 && S.alive(v.f) && kind !== 'attract' && kind !== 'preview') snd('footstep', v.f.x, v.f.z, { k: 0.6 + v.f.walkAmt * 0.4 }); }
  }
}

// ---------------------------------------------------------------- camera
const camState = { yaw: 0, pos: new THREE.Vector3(0, 3, -6), look: new THREE.Vector3(), init: true, fov: 55, orbit: 0 };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function updateCamera(dt) {
  const f = me(); const k = 1 - Math.exp(-dt * 9);
  let pos = _v, look = _w;
  if (kind === 'attract' || kind === 'preview' || !f || (f.state === 'dead' && M.phase !== 'fight') || (kind === 'online' && !f)) {
    camState.orbit += dt * (kind === 'preview' ? 0.25 : 0.1);
    let cx = 0, cz = 0, n = 0; for (const o of M.fighters) if (S.alive(o) || kind === 'preview') { cx += o.x; cz += o.z; n++; } if (n) { cx /= n; cz /= n; }
    if (kind === 'preview') { const o = M.fighters[0]; const a = o.yaw + 0.35 + 0.55 * Math.sin(camState.orbit); pos.set(o.x + Math.sin(a) * 2.9, 1.45, o.z + Math.cos(a) * 2.9); const dx = -Math.sin(a), dz = -Math.cos(a); look.set(o.x + dz * 0.85, 1.0, o.z - dx * 0.85); }
    else { const r = kind === 'attract' ? 6.5 : 7.5; pos.set(cx + Math.cos(camState.orbit) * r, 2.6, cz + Math.sin(camState.orbit) * r); look.set(cx, 1.1, cz); }
    camState.yaw = Math.atan2(look.x - pos.x, look.z - pos.z);
  } else {
    const T = f.lock ? S.byId(M, f.target) : null;
    if (T && f.state !== 'dead') {
      const want = Math.atan2(T.x - f.x, T.z - f.z); camState.yaw += S.angDiff(camState.yaw, want) * Math.min(1, dt * 8);
      input.camYaw = camState.yaw; input.camPitch = 0.25;
    } else camState.yaw = input.camYaw;
    const cy = camState.yaw, fx = Math.sin(cy), fz = Math.cos(cy), rx = -Math.cos(cy), rz = Math.sin(cy);
    const p = RG.pt(f.rag, RG.P.CHEST); const baseX = f.state === 'down' || f.state === 'dead' ? p[0] : f.x, baseZ = f.state === 'down' || f.state === 'dead' ? p[2] : f.z;
    const dist = 3.3, pitch = T ? 0.22 : input.camPitch;
    pos.set(baseX - fx * dist * Math.cos(pitch) + rx * 0.75, 1.55 + Math.sin(pitch) * dist, baseZ - fz * dist * Math.cos(pitch) + rz * 0.75);
    if (T) { const tp = RG.pt(T.rag, RG.P.CHEST); look.set(baseX + (tp[0] - baseX) * 0.55 + rx * 0.35, 1.25, baseZ + (tp[2] - baseZ) * 0.55 + rz * 0.35); }
    else look.set(baseX + fx * 2.5 + rx * 0.3, 1.35, baseZ + fz * 2.5 + rz * 0.3);
  }
  // keep the camera inside the arena walls (except over ledges)
  const ar = M.arena;
  if (ar.shape === 'rect') { const lx = ar.hw + 0.2, lz = ar.hd + 0.2; if (S.hazardAt(ar, pos.x, pos.z) !== 'ledge') { pos.x = clamp(pos.x, -lx, lx); pos.z = clamp(pos.z, -lz, lz); } }
  else { const r = Math.hypot(pos.x, pos.z); if (r > ar.r + 0.1) { pos.x *= (ar.r + 0.1) / r; pos.z *= (ar.r + 0.1) / r; } }
  if (window.__camOv) { pos.set(...window.__camOv.pos); look.set(...window.__camOv.look); camState.init = true; }
  if (camState.init) { camState.pos.copy(pos); camState.look.copy(look); camState.init = false; }
  camState.pos.lerp(pos, k); camState.look.lerp(look, k * 1.2);
  camera.position.copy(camState.pos);
  if (shakeT > 0 && settings.shake) { shakeT -= dt; const a = shakeK * Math.max(0, shakeT) * 2; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a; }
  camera.lookAt(camState.look);
  const fov = M.slowT > 0 && kind !== 'attract' ? 45 : 55; camState.fov += (fov - camState.fov) * Math.min(1, dt * 5); if (Math.abs(camera.fov - camState.fov) > 0.05) { camera.fov = camState.fov; camera.updateProjectionMatrix(); }
}
function shake(k, t) { shakeK = Math.max(shakeK * (shakeT > 0 ? 1 : 0), k); shakeT = Math.max(shakeT, t || 0.25); }

// ---------------------------------------------------------------- events -> effects and sound
function snd(name, x, z, o) {
  if (!AU || kind === 'attract' || kind === 'preview') return; o = o || {};
  const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz) || 1;
  const cy = camState.yaw; const rx = -Math.cos(cy), rz = Math.sin(cy);
  o.pan = clamp((dx * rx + dz * rz) / d, -1, 1) * 0.7; o.dist = Math.max(0, d - 2); AU.play(name, o);
}
function vox(kindV, f, o) { if (!AU || kind === 'attract' || kind === 'preview') return; o = o || {}; const dx = f.x - camera.position.x, dz = f.z - camera.position.z; o.dist = Math.max(0, Math.hypot(dx, dz) - 2); AU.vox(kindV, R.CLASSES[f.cls].voice * (f.peasant ? 1.05 : 1), o); }
function floatText(x, y, z, text, color, big) { floats.push({ x, y, z, text, color: color || '#fff', t: 0, big }); if (floats.length > 30) floats.shift(); }
const LOC_NAME = { head: 'HEAD', torso: 'BODY', arms: 'ARM', legs: 'LEG' };
function handleEvents() {
  if (!evQ.length) return;
  const list = evQ.splice(0);
  if (DEBUG) { window.__evlog = (window.__evlog || []).concat(list.map((e) => e.type + ':' + e.id + (e.att != null ? '<' + e.att : '') + (e.key ? ':' + e.key : ''))).slice(-300); }
  for (const e of list) handleEvent(e);
}
function handleEvent(e) {
  const F = (id) => (M && id != null && id >= 0 ? M.fighters[id] : null);
  const f = F(e.id), a = F(e.att);
  const mine = (x) => x && x.id === meId;
  switch (e.type) {
    case 'hit': {
      const blunt = e.blunt;
      if (e.armored) snd('armor', e.x, e.z, { k: 0.7 + e.power * 0.3 }); else snd(blunt ? 'blunt' : 'cut', e.x, e.z, { k: 0.7 + e.power * 0.3 });
      if (blunt && !e.armored) snd('blunt', e.x, e.z, { k: 0.8 });
      if (f && Math.random() < 0.85) vox('pain', f, { delay: 0.03 });
      if (FXS) {
        const dx = a ? f.x - a.x : 0, dz = a ? f.z - a.z : 0, l = Math.hypot(dx, dz) || 1;
        if (e.armored) FXS.sparks(e.x, e.y, e.z, 14, e.heavy);
        if (!e.armored || e.bleed) FXS.bloodSpray(e.x, e.y, e.z, dx / l, dz / l, e.heavy ? 40 : 18);
        if (e.exec) FXS.bloodSpray(e.x, e.y, e.z, dx / l, dz / l, 60);
      }
      if (mine(a)) { floatText(e.x, e.y + 0.25, e.z, `${LOC_NAME[e.loc]} ${Math.round(e.dmg)}${e.power >= 1.15 ? ' !' : ''}`, e.loc === 'head' ? '#ffd060' : '#fff', e.heavy); shake(e.heavy ? 0.06 : 0.03, 0.18); }
      if (mine(f)) shake(e.heavy ? 0.12 : 0.06, 0.25);
      if (M.arena.id === 'pit' && AU && e.heavy) AU.cheer(0.5);
      if (kind === 'training' && mine(a)) trainStat.last = `${LOC_NAME[e.loc]} for ${e.dmg} (power ${Math.round(e.power * 100)}%)`;
      break;
    }
    case 'block': snd('clang', e.x, e.z, { k: e.heavy ? 1 : 0.75 }); if (FXS) FXS.sparks(e.x, e.y, e.z, e.heavy ? 24 : 12, e.heavy); if (mine(f) || mine(a)) shake(0.03, 0.12); if (kind === 'training' && mine(f)) trainStat.blocks++; break;
    case 'parry': snd('parry', e.x, e.z); if (FXS) FXS.sparks(e.x, e.y, e.z, 40, true); if (mine(f)) { floatText(e.x, e.y + 0.4, e.z, 'PARRY', '#7fd0ff', true); } if (mine(a)) floatText(e.x, e.y + 0.4, e.z, 'PARRIED', '#ff7070', true); shake(0.05, 0.2); if (kind === 'training' && mine(f)) trainStat.parries++; if (M.arena.id === 'pit' && AU) AU.cheer(0.7); break;
    case 'whoosh': if (f) { snd('whoosh', f.x, f.z, { k: 0.6 + (e.power - 0.75) * 1.2, heavy: e.heavy }); if (e.heavy || Math.random() < 0.3) vox(e.heavy ? 'heavy' : 'effort', f); } break;
    case 'attack': if (f && e.unblockable && f.target === meId && !mine(f)) floatText(f.x, 2.1, f.z, 'UNBLOCKABLE', '#ffa040'); break;
    case 'feint': if (f) snd('feint', f.x, f.z); if (mine(f)) floatText(f.x, 2.0, f.z, 'feint', '#ccc'); break;
    case 'gb': if (f) { snd('grab', f.x, f.z); vox('effort', a || f); } if (mine(a)) floatText(f.x, 2.0, f.z, 'GUARD BREAK', '#fff', true); break;
    case 'gbCounter': if (f) { snd('clang', f.x, f.z, { k: 0.6 }); floatText(f.x, 2.0, f.z, 'COUNTERED', mine(f) ? '#7fd0ff' : '#ff7070', true); } break;
    case 'gbBounce': if (f && mine(f)) floatText(f.x, 2.0, f.z, 'bounced off their attack', '#ff9090'); break;
    case 'throw': if (f) { snd('grab', f.x, f.z); vox('effort', a || f); } break;
    case 'shove': snd('shove', e.x, e.z); if (f) vox('pain', f); if (mine(f)) shake(0.08, 0.25); break;
    case 'dodge': if (f) { snd('dodge', f.x, f.z); if (FXS) FXS.dust(f.x, f.z, 6, 0.6); } break;
    case 'dodged': if (f && mine(f)) floatText(f.x, 2.0, f.z, 'dodged', '#aaf'); break;
    case 'down': if (f) { setTimeout(() => { if (M && f) { snd('fall', f.x, f.z); if (FXS) FXS.dust(f.x, f.z, 18, 1.2); } }, 260); if (mine(f)) shake(0.1, 0.35); } break;
    case 'getup': if (f) vox('breath', f); break;
    case 'death': {
      if (f) { if (e.how !== 'fall') vox('death', f, { delay: 0.05 }); setTimeout(() => { if (M && f && e.how !== 'fall') { snd('fall', f.x, f.z); if (FXS) FXS.dust(f.x, f.z, 16, 1); } }, 500); }
      const by = F(e.by); addFeed(by, f, e.how);
      if (by && by.id === meId) { profile.kills++; }
      if (M.arena.id === 'pit' && AU) AU.cheer(1);
      break;
    }
    case 'fall': if (f) vox('fall', f); break;
    case 'spikes': snd('spikes', e.x, e.z); if (FXS) FXS.bloodSpray(e.x, e.y, e.z, 0, 0, 40); shake(0.1, 0.3); if (f) vox('pain', f); break;
    case 'wall': snd('wall', e.x, e.z); if (FXS) FXS.dust(e.x, e.z, 14, 1); shake(0.06, 0.2); break;
    case 'armorOff': snd('armorOff', e.x, e.z); break;
    case 'drip': if (FXS) FXS.drip(e.x, e.y, e.z); break;
    case 'execStart': if (f) floatText(f.x, 2.2, f.z, 'FINISHER', '#ff5050', true); break;
    case 'hyper': if (f && f.target === meId) floatText(f.x, 2.2, f.z, 'uninterruptible', '#ffb070'); break;
    case 'round': if (kind !== 'attract' && kind !== 'preview') { buildViews(); if (FXS) FXS.clear(); banner(kind === 'training' ? '' : `Round ${M.round}`, roundSub()); AU && AU.play('drum', { k: 1 }); } break;
    case 'fight': if (kind !== 'attract' && kind !== 'preview' && kind !== 'training') { banner('Fight', ''); AU && AU.play('gong', { vol: 0.8 }); } break;
    case 'roundEnd': if (kind !== 'attract' && kind !== 'preview' && kind !== 'gauntlet') { const myTeam = me() ? me().team : 0; banner(e.team === myTeam ? 'Round won' : 'Round lost', `${M.score[myTeam]} - ${M.score[1 - myTeam]}`); } break;
    case 'timeout': banner('Time', ''); break;
  }
}
function roundSub() { if (kind === 'gauntlet' && run) return `Wave ${run.wave}`; const t = me() ? me().team : 0; return `${M.score[t]} - ${M.score[1 - t]} · first to ${M.winsNeeded}`; }
function addFeed(by, f, how) {
  const el = document.createElement('div'); el.className = 'kf';
  const how2 = { fall: 'threw', spikes: 'impaled', exec: 'executed', bleed: 'bled out', finisher: 'cut down' }[how] || 'killed';
  el.innerHTML = how === 'bleed' ? `${esc(f.name)} bled out` : by ? `${esc(by.name)} <span class="bad">${how2}</span> ${esc(f.name)}${how === 'fall' ? ' off the edge' : ''}` : `${esc(f.name)} ${how === 'fall' ? 'fell' : 'died'}`;
  $('feed').appendChild(el); setTimeout(() => el.remove(), 6000);
}
let bannerT = null;
function banner(t, sub) { const b = $('banner'); if (!t) { b.classList.remove('show'); return; } b.innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : ''); b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 1600); }

// ---------------------------------------------------------------- overlay: stance indicator, target info, floating text
const _p = new THREE.Vector3();
function proj(x, y, z) { _p.set(x, y, z).project(camera); return { x: (_p.x * 0.5 + 0.5) * ov.width, y: (-_p.y * 0.5 + 0.5) * ov.height, vis: _p.z < 1 && _p.z > -1 }; }
const SIDE_ANG = [Math.PI, -Math.PI / 2, 0];
function chevron(cx, cy, side, r, fill, stroke, lw) {
  const a = SIDE_ANG[side]; const ca = Math.cos(a), sa = Math.sin(a);
  const pt = (u, v) => [cx + ca * u - sa * v, cy + sa * u + ca * v];
  const p = [pt(r, -r * 0.55), pt(r * 1.45, 0), pt(r, r * 0.55), pt(r * 1.12, 0)];
  og.beginPath(); og.moveTo(...p[0]); og.lineTo(...p[1]); og.lineTo(...p[2]); og.lineTo(...p[3]); og.closePath();
  if (fill) { og.fillStyle = fill; og.fill(); } if (stroke) { og.strokeStyle = stroke; og.lineWidth = lw || 2; og.stroke(); }
}
function drawOverlay(dt) {
  og.clearRect(0, 0, ov.width, ov.height);
  if (!M || kind === 'attract' || kind === 'preview') return;
  const f = me();
  // name tags and health for others
  for (const o of M.fighters) {
    if (o.id === meId || o.state === 'dead' || o.state === 'fall') continue;
    const hp = RG.pt(o.rag, RG.P.HEAD); const s = proj(hp[0], hp[1] + 0.42, hp[2]); if (!s.vis) continue;
    const ally = f && o.team === f.team; const isT = f && o.id === f.target && f.lock;
    const w = isT ? 120 : 70; og.fillStyle = 'rgba(0,0,0,0.55)'; og.fillRect(s.x - w / 2 - 1, s.y - 1, w + 2, 8);
    og.fillStyle = ally ? '#5aa0ff' : '#e04848'; og.fillRect(s.x - w / 2, s.y, w * Math.max(0, o.hp / o.maxHp), 6);
    if (isT) { og.fillStyle = o.exhausted ? '#ff8040' : '#e8d8a0'; og.fillRect(s.x - w / 2, s.y + 8, w * o.stam / 100, 3); }
    og.font = '600 12px system-ui'; og.textAlign = 'center'; og.fillStyle = ally ? '#9cc8ff' : '#ffd0c0';
    og.fillText(o.name + (o.title ? ` · ${o.title}` : ''), s.x, s.y - 5);
  }
  // stance indicator around my target
  if (f && f.lock && S.alive(f)) {
    const T = S.byId(M, f.target);
    if (T && S.alive(T)) {
      const c = RG.pt(T.rag, RG.P.CHEST); const s = proj(c[0], c[1] + 0.05, c[2]);
      if (s.vis) {
        const r = clamp(300 / Math.max(2, S.dist(f, T) + 2.5), 22, 44);
        for (let i = 0; i < 3; i++) chevron(s.x, s.y, i, r, 'rgba(0,0,0,0.25)', 'rgba(255,255,255,0.25)', 1.5);
        // enemy guard (shown on the side it faces me)
        if (T.guard >= 0) chevron(s.x, s.y, R.mirror(T.guard), r * 1.08, null, 'rgba(255,90,80,0.9)', 3);
        // my guard
        if (f.guard >= 0) chevron(s.x, s.y, f.guard, r * 0.9, 'rgba(160,210,255,0.85)', '#fff', 1.5);
        else chevron(s.x, s.y, input.stance, r * 0.9, 'rgba(160,210,255,0.3)', null);
        // incoming attacks (from anyone aimed at me)
        for (const E of S.enemies(M, f)) {
          if (E.state === 'attack' && E.move && E.st < E.windupEff && (E.target === meId || E.move.cleave)) {
            const side = R.mirror(E.moveDir), k = E.st / E.windupEff, pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.03);
            const col = E.move.unblockable || E.move.kind === 'shove' ? `rgba(255,150,40,${pulse})` : `rgba(255,40,40,${pulse})`;
            if (E === T) {
              chevron(s.x, s.y, side, r * (E.move.kind === 'heavy' ? 1.25 : 1.12), col, '#fff', 2);
              og.beginPath(); og.arc(s.x, s.y, r * (2.2 - 1.2 * k), 0, Math.PI * 2); og.strokeStyle = col; og.lineWidth = 2; og.stroke();
            } else {
              const ec = RG.pt(E.rag, RG.P.CHEST); const es = proj(ec[0], ec[1], ec[2]); if (es.vis) chevron(es.x, es.y, side, 28, col, '#fff', 1.5);
              else { og.fillStyle = col; og.font = '700 16px system-ui'; og.fillText('! attack from behind', ov.width / 2, ov.height * 0.62); }
            }
          }
          if (E.state === 'gb' && E.target === meId) { og.font = '700 15px system-ui'; og.fillStyle = '#fff'; og.textAlign = 'center'; og.fillText('GRAB', s.x, s.y - r * 1.7); }
        }
        if (T.exhausted) { og.font = '700 12px system-ui'; og.fillStyle = '#ff9050'; og.textAlign = 'center'; og.fillText('EXHAUSTED', s.x, s.y + r * 1.75); }
      }
    }
  }
  // swing power meter during my windup
  if (f && f.state === 'attack' && f.st < f.windupEff && f.move && f.move.kind !== 'shove') {
    const p = R.powerFromMouse(f.ctrl === 'player' || f.ctrl === 'remote' ? f.travel + input.mt : 0, f.sprintAtk);
    const w = 120, x = ov.width / 2 - w / 2, y = ov.height * 0.7;
    og.fillStyle = 'rgba(0,0,0,0.5)'; og.fillRect(x - 2, y - 2, w + 4, 10); og.fillStyle = p >= 1.15 ? '#ffd060' : '#c8c0a8'; og.fillRect(x, y, w * (p - 0.75) / 0.6, 6);
    og.font = '11px system-ui'; og.textAlign = 'center'; og.fillStyle = '#ddd'; og.fillText('swing ' + Math.round(p * 100) + '%', ov.width / 2, y - 5);
  }
  // floating texts
  for (let i = floats.length - 1; i >= 0; i--) {
    const t = floats[i]; t.t += dt; if (t.t > 1.2) { floats.splice(i, 1); continue; }
    const s = proj(t.x, t.y + t.t * 0.5, t.z); if (!s.vis) continue;
    og.globalAlpha = Math.min(1, (1.2 - t.t) * 2.5); og.font = `800 ${t.big ? 22 : 15}px system-ui`; og.textAlign = 'center'; og.lineWidth = 3; og.strokeStyle = 'rgba(0,0,0,0.8)'; og.strokeText(t.text, s.x, s.y); og.fillStyle = t.color; og.fillText(t.text, s.x, s.y); og.globalAlpha = 1;
  }
  // low health / exhaustion vignette
  if (f && S.alive(f)) {
    const lo = 1 - f.hp / f.maxHp; const ex = f.exhausted ? 0.35 : 0;
    if (lo > 0.55 || ex) { const g = og.createRadialGradient(ov.width / 2, ov.height / 2, ov.height * 0.35, ov.width / 2, ov.height / 2, ov.height * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, f.exhausted ? `rgba(40,20,0,${ex + 0.2})` : `rgba(120,0,0,${(lo - 0.55) * 1.2})`); og.fillStyle = g; og.fillRect(0, 0, ov.width, ov.height); }
  }
  if (settings.showFps) { og.font = '12px monospace'; og.textAlign = 'left'; og.fillStyle = '#9f9'; og.fillText(Math.round(fps) + ' fps', 10, ov.height - 130); }
}

// ---------------------------------------------------------------- HUD
function updateHUD() {
  const f = me();
  const t = f ? f.team : 0;
  const pips = (n, of) => Array.from({ length: of }, (_, i) => `<i class="pip ${i < n ? 'on' : ''}"></i>`).join('');
  if (kind !== 'training' && kind !== 'gauntlet') { $('rL').innerHTML = (kind === 'brawl' || M.fighters.length > 2 ? 'Your team ' : 'You ') + pips(M.score[t], M.winsNeeded); $('rR').innerHTML = pips(M.score[1 - t], M.winsNeeded) + ' Enemy'; }
  else if (kind === 'gauntlet') { $('rL').textContent = `Wave ${run ? run.wave : 1}`; $('rR').textContent = `${S.enemies(M, f || M.fighters[0]).length} left`; }
  const left = M.roundTime ? Math.max(0, M.roundTime - M.rt) : 0; $('rTimer').textContent = M.roundTime ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : '';
  if (kind === 'gauntlet' && run) $('gHead').innerHTML = `<b>Gauntlet</b> · wave ${run.wave} · <span class="gold">${run.gold} gold</span>`;
  if (!f) { $('meBox').style.display = 'none'; return; }
  $('meBox').style.display = 'flex';
  $('meName').textContent = `${f.name} · ${R.CLASSES[f.cls].name}`;
  $('hpF').style.width = (100 * Math.max(0, f.hp) / f.maxHp) + '%'; $('hpT').textContent = `${Math.max(0, Math.ceil(f.hp))} / ${f.maxHp}`;
  $('stF').style.width = f.stam + '%'; $('stT').textContent = f.exhausted ? 'EXHAUSTED' : `stamina ${Math.round(f.stam)}`; $('stBar').className = 'bar' + (f.exhausted ? ' ex' : '');
  const chips = []; if (f.bleed > 0.05) chips.push(`<span class="chip">Bleeding</span>`); if (f.limp) chips.push(`<span class="chip">Limping</span>`); if (f.weakArm) chips.push(`<span class="chip">Weak arm</span>`); if (f.exhausted) chips.push(`<span class="chip y">Exhausted</span>`); if (!f.lock) chips.push(`<span class="chip y">Not locked on (Q)</span>`);
  const ch = chips.join(''); if ($('chips').innerHTML !== ch) $('chips').innerHTML = ch;
  drawDoll(f);
  // prompts
  let pr = '';
  if (f.state === 'gbHeld' && f.st < R.C.GB_COUNTER_WIN) pr = 'Grabbed! Press F to counter';
  else if (f.state === 'gbHold') pr = (S.byId(M, f.partner) || {}).hp <= 25 ? 'F: finisher · click: free hit' : 'Click: free hit · F (+ direction): throw';
  else if (f.state === 'idle' && S.enemies(M, f).some((o) => (o.state === 'down' && o.st > 0.25) && S.dist(f, o) <= R.C.EXEC_RANGE)) pr = 'F: finisher';
  else if (f.state === 'down') pr = 'Knocked down';
  else if (f.state === 'dead' && M.phase === 'fight' && kind !== 'training') pr = 'You are down. Watching your team.';
  if ($('prompt').textContent !== pr) $('prompt').textContent = pr;
  $('lockHint').style.display = !NORENDER && !DEBUG && document.pointerLockElement !== canvas && inGame() ? 'block' : 'none';
}
function drawDoll(f) {
  const c = $('doll'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const col = (l) => { const a = f.armor[l]; if (a.tier <= 0) return 'rgba(120,110,100,0.5)'; const k = a.int; return `rgb(${Math.round(90 + 110 * k)},${Math.round(90 + 110 * k)},${Math.round(100 + 110 * k)})`; };
  const hurt = (l) => (l === 'legs' && f.limp) || (l === 'arms' && f.weakArm);
  const part = (l, fn) => { g.fillStyle = col(l); fn(); g.fill(); if (hurt(l)) { g.strokeStyle = '#ff4040'; g.lineWidth = 2; g.stroke(); } };
  part('head', () => { g.beginPath(); g.arc(23, 10, 7, 0, 7); });
  part('torso', () => { g.beginPath(); g.rect(15, 19, 16, 26); });
  part('arms', () => { g.beginPath(); g.rect(7, 20, 6, 24); g.rect(33, 20, 6, 24); });
  part('legs', () => { g.beginPath(); g.rect(15, 47, 7, 32); g.rect(24, 47, 7, 32); });
}

// ---------------------------------------------------------------- screens
const SCREENS = ['menu', 'select', 'armory', 'hud', 'end', 'shop', 'mp', 'pause'];
function showScreen(id) {
  for (const s of SCREENS) $(s).style.display = 'none';
  const el = $(id); if (!el) return;
  el.style.display = id === 'menu' ? 'flex' : id === 'hud' ? 'block' : (id === 'end' || id === 'shop' || id === 'mp' || id === 'pause') ? 'flex' : 'block';
  if (id !== 'hud' && id !== 'pause' && document.pointerLockElement) document.exitPointerLock();
}
function setPause(p) {
  if (kind === 'online') { if (p) { showScreen('pause'); paused = false; $('pauseBody').innerHTML = settingsHTML(true); wireSettings($('pauseBody')); } else { showScreen('hud'); lockMouse(); } return; }
  paused = p; if (p) { showScreen('pause'); $('pauseBody').innerHTML = settingsHTML(true); wireSettings($('pauseBody')); } else { showScreen('hud'); lockMouse(); }
}
$('pResume').onclick = () => setPause(false);
$('pQuit').onclick = () => { paused = false; if (kind === 'online' && window.netQuit) window.netQuit(); toMenu(); };
$('pMoves').onclick = () => showMoves(me() ? me().cls : settings.cls);
$('movesClose').onclick = () => ($('moves').style.display = 'none');
function toMenu() { kind = 'none'; run = null; showScreen('menu'); renderMenuStats(); startAttract(); AU && AU.crowd(false); AU && AU.startMusic(); }
function renderMenuStats() {
  $('menuStats').innerHTML = `Wins ${profile.wins} · Duels ${profile.duelWins}/${profile.duels} · Brawls ${profile.brawlWins}/${profile.brawls} · Best Gauntlet wave ${profile.gauntletBest} · Kills ${profile.kills}`;
}
function startAttract() {
  const cl = R.CLASS_IDS, a = cl[(Math.random() * 4) | 0], b = cl[(Math.random() * 4) | 0];
  const arena = S.ARENA_IDS[(Math.random() * 3) | 0];
  startMatch({ mode: 'duel', arena, winsNeeded: 1, roundTime: 60, fighters: [{ cls: a, team: 0, ctrl: 'bot', diff: 2, cos: cosOf(a) }, { cls: b, team: 1, ctrl: 'bot', diff: 2, cos: MD.DEFAULT_COS[b] }] }, 'attract');
}
function startPreview(cls, cos) {
  const arena = settings.arena && S.ARENAS[settings.arena] ? settings.arena : 'courtyard';
  startMatch({ mode: 'training', arena, fighters: [{ cls, team: 0, ctrl: 'view', diff: 1, cos }, { cls: 'knight', team: 1, ctrl: 'view', peasant: true }] }, 'preview');
  views[1].FM.root.visible = false; M.fighters[1].x = 0; M.fighters[1].z = 30;
  M.phase = 'fight';
}
// fighter select (Duel / Brawl / Training / Gauntlet)
let selMode = 'duel';
const CLASS_ICON = { ronin: '刀', knight: '✠', sohei: '薙', reaver: '⚒' };
function moveRows(cls) {
  const C = R.CLASSES[cls], mv = C.moves;
  const inp = { light: 'LMB', light2: 'LMB after a light', heavy: 'RMB', finisher: 'RMB after a light', dodgeLight: 'Space, then LMB', special: 'Space, then RMB' };
  return Object.keys(inp).map((k) => { const m = mv[k]; const tags = [m.unblockable ? 'unblockable' : '', m.blunt ? 'blunt' : '', m.thrust ? 'thrust' : '', m.cleave ? 'hits several' : '', m.trip ? 'trips' : '', m.hyper != null ? 'uninterruptible' : '', m.kind === 'shove' ? 'shove' : ''].filter(Boolean).join(', ');
    return `<tr><td>${inp[k]}</td><td><b>${esc(m.name)}</b> · ${m.kind === 'shove' ? 'stamina drain' : m.dmg + ' dmg'} · ${Math.round(m.windup * 1000)} ms${tags ? ' · ' + tags : ''}${m.note ? `<br><span class="dim">${esc(m.note)}</span>` : ''}</td></tr>`; }).join('')
    + `<tr><td>F</td><td><b>Guard break</b> · then click for a free hit or F (+ direction) to throw</td></tr><tr><td>F near a downed foe</td><td><b>Finisher</b> · kills at ${R.C.EXEC_HP} health or less, otherwise a heavy stab</td></tr><tr><td>E</td><td><b>Feint</b> a heavy (E) or feint into a guard break (F)</td></tr>`;
}
function showMoves(cls) { $('movesTitle').textContent = `Move list: ${R.CLASSES[cls].name} (${R.CLASSES[cls].weapon})`; $('movesBody').innerHTML = `<table>${moveRows(cls)}</table>`; $('moves').style.display = 'block'; }
function openSelect(modeName) {
  selMode = modeName; AU && AU.init(); applyVolumes(); click();
  showScreen('select'); renderSelect(); startPreview(settings.cls, cosOf(settings.cls));
}
function renderSelect() {
  const C = R.CLASSES[settings.cls];
  const title = { duel: 'Duel', brawl: 'Brawl 2v2', training: 'Training yard', gauntlet: 'Gauntlet' }[selMode];
  const blurb = { duel: 'One on one against a bot. First to 3 rounds.', brawl: 'You and a bot ally against two bots. First to 2 rounds.', training: 'A dummy that stands still, blocks, parries or attacks. Practice moves and read the move list.', gauntlet: 'Start as a nobody with a rusty weapon and no armor. Beat each wave of fighters, spend the gold on armor and steel, see how far you get. One life.' }[selMode];
  const showArena = selMode !== 'gauntlet', showDiff = selMode === 'duel' || selMode === 'brawl';
  $('selBody').innerHTML = `<h2>${title}</h2><div class="dim">${blurb}</div>
    <div class="cgrid">${R.CLASS_IDS.map((c) => `<div class="ccard ${c === settings.cls ? 'on' : ''}" data-c="${c}"><i>${CLASS_ICON[c]}</i><b>${R.CLASSES[c].name}</b><span>${R.CLASSES[c].weapon}</span></div>`).join('')}</div>
    <div><b style="font-size:16px;color:#f4e6c0">${C.name}</b> <span class="dim">· ${C.weapon} · ${C.hp} health · speed ${C.speed}</span><div style="margin:4px 0 8px">${esc(C.role)}</div></div>
    <table class="st mvl">${moveRows(settings.cls)}</table>
    ${showArena ? `<div class="set"><span>Arena</span><span>${S.ARENA_IDS.map((a) => `<button class="tog ${settings.arena === a ? 'on' : ''}" data-a="${a}">${S.ARENAS[a].name}</button>`).join('')}</span></div><div class="dim" style="font-size:12px">${esc(S.ARENAS[settings.arena].desc)}</div>` : ''}
    ${showDiff ? `<div class="set"><span>Bot difficulty</span><span>${AI.DIFF.map((d, i) => `<button class="tog ${settings.diff === i ? 'on' : ''}" data-d="${i}">${d.name}</button>`).join('')}</span></div>` : ''}
    ${selMode === 'duel' ? `<div class="set"><span>Opponent</span><span><button class="tog ${settings.opp === 'random' ? 'on' : ''}" data-o="random">Random</button>${R.CLASS_IDS.map((c) => `<button class="tog ${settings.opp === c ? 'on' : ''}" data-o="${c}">${R.CLASSES[c].name}</button>`).join('')}</span></div>` : ''}
    <div class="btns"><button class="pbtn big" id="selGo">${selMode === 'gauntlet' ? 'Start run' : 'Fight'}</button><button class="pbtn" id="selArm">Armory</button><button class="pbtn" id="selBack">Back</button></div>`;
  const B = $('selBody');
  B.querySelectorAll('[data-c]').forEach((el) => (el.onclick = () => { settings.cls = el.dataset.c; saveSettings(); click(); renderSelect(); startPreview(settings.cls, cosOf(settings.cls)); }));
  B.querySelectorAll('[data-a]').forEach((el) => (el.onclick = () => { settings.arena = el.dataset.a; saveSettings(); click(); renderSelect(); startPreview(settings.cls, cosOf(settings.cls)); }));
  B.querySelectorAll('[data-d]').forEach((el) => (el.onclick = () => { settings.diff = +el.dataset.d; saveSettings(); click(); renderSelect(); }));
  B.querySelectorAll('[data-o]').forEach((el) => (el.onclick = () => { settings.opp = el.dataset.o; saveSettings(); click(); renderSelect(); }));
  $('selGo').onclick = () => { click(); launch(selMode); };
  $('selArm').onclick = () => openArmory();
  $('selBack').onclick = () => { click(); toMenu(); };
}
const pick = (a) => a[(Math.random() * a.length) | 0];
const BOT_NAMES = ['Gorou', 'Isolde', 'Haruki', 'Bram', 'Kaede', 'Ulric', 'Tomoe', 'Osric', 'Ren', 'Sigrid', 'Daisuke', 'Ingram', 'Mitsu', 'Halvard', 'Akane', 'Wulf'];
function botName(used) { const n = BOT_NAMES.filter((x) => !used.includes(x)); const r = pick(n.length ? n : BOT_NAMES); used.push(r); return r; }
function launch(m) {
  const used = [];
  const mine = { cls: settings.cls, team: 0, ctrl: 'player', name: settings.name || 'You', cos: cosOf(settings.cls) };
  if (m === 'duel') {
    const oc = settings.opp === 'random' ? pick(R.CLASS_IDS) : settings.opp;
    startMatch({ mode: 'duel', arena: settings.arena, fighters: [mine, { cls: oc, team: 1, ctrl: 'bot', diff: settings.diff, name: botName(used), cos: { p: pick(MD.PALETTE).id, s: pick(MD.PALETTE).id } }] }, 'duel');
  } else if (m === 'brawl') {
    const b = (team) => { const c = pick(R.CLASS_IDS); return { cls: c, team, ctrl: 'bot', diff: settings.diff, name: botName(used), cos: { p: team ? 'crimson' : 'indigo', s: pick(MD.PALETTE).id } }; };
    startMatch({ mode: 'brawl', arena: settings.arena, fighters: [mine, b(0), b(1), b(1)] }, 'brawl');
  } else if (m === 'training') {
    trainStat.blocks = 0; trainStat.parries = 0; trainStat.last = '';
    startMatch({ mode: 'training', arena: settings.arena, fighters: [mine, { cls: 'knight', team: 1, ctrl: 'dummy', diff: 1, name: 'Training dummy', peasant: true, armor: { head: 2, torso: 3, arms: 1, legs: 1 }, hpMult: 2 }] }, 'training');
    M.phase = 'fight'; M.dummyMode = trainStat.mode || 'idle';
  } else if (m === 'gauntlet') {
    run = R.newRun(settings.cls); profile.gauntletRuns++; saveProfile(); startWave();
  }
}
// ---------------------------------------------------------------- Gauntlet
function startWave() {
  const used = [];
  const specs = R.waveSpec(run.wave);
  const arena = S.ARENA_IDS[(run.wave - 1) % 3];
  const mine = { cls: run.cls, team: 0, ctrl: 'player', name: settings.name || 'You', cos: cosOf(run.cls), armor: Object.assign({}, run.armor), wTier: run.wTier, hpFrac: run.hpFrac, peasant: false };
  const foes = specs.map((sp) => ({ cls: sp.cls, team: 1, ctrl: 'bot', diff: sp.diff, name: botName(used), title: sp.title, armor: sp.armor, wTier: sp.wTier, hpMult: sp.hpMult, peasant: sp.peasant, cos: { p: pick(MD.PALETTE).id, s: pick(MD.PALETTE).id } }));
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
    openShop();
  } else {
    profile.gauntletBest = Math.max(profile.gauntletBest, run.wave - 1); saveProfile();
    showEnd(`<h1 class="bad">Fallen</h1><p style="text-align:center">You died on wave ${run.wave}. Best: wave ${profile.gauntletBest}. Kills this run: ${run.kills}.</p>${statsTable()}`, () => launch('gauntlet'));
  }
}
function openShop() {
  showScreen('shop'); renderShop();
}
function renderShop() {
  const items = R.shopItems(run);
  const gear = R.LOCS.map((l) => `${R.SLOT_NAMES[l]}: <b>${R.ARMOR_TIERS[run.armor[l]].name}</b>`).join(' · ');
  $('shopBody').innerHTML = `<h2 style="margin-top:0">Wave ${run.wave - 1} cleared <span class="gold">+${run.lastGold} gold</span></h2>
    ${run.newWin ? '<div class="good">That counts as a win for the Armory unlocks.</div>' : ''}
    <div>${R.CLASSES[run.cls].name} · ${R.WEAPON_TIERS[run.wTier].name} ${R.CLASSES[run.cls].weapon.toLowerCase()} · health ${Math.round(run.hpFrac * 100)}%</div><div class="dim" style="font-size:12.5px;margin:4px 0 10px">${gear}</div>
    <div style="font-size:18px" class="gold">${run.gold} gold</div>
    <div id="shopList">${items.map((it) => `<div class="sitem"><div><b>${esc(it.name)}</b><div class="dim" style="font-size:12px">${esc(it.desc)}</div></div><div><span class="pr">${it.cost}</span><button class="pbtn sm" data-buy="${it.id}" ${it.can ? '' : 'disabled'}>Buy</button></div></div>`).join('')}</div>
    <div id="shopMsg" class="dim"></div>
    <div class="btns"><button class="pbtn big" id="shopNext">Next: wave ${run.wave}</button><button class="pbtn" id="shopQuit">Give up</button></div>`;
  $('shopBody').querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => shopBuy(b.dataset.buy)));
  $('shopNext').onclick = () => { click(); startWave(); };
  $('shopQuit').onclick = () => { click(); toMenu(); };
}
function shopBuy(id) { const r = R.buy(run, id); if (r.ok) AU && AU.play('buy'); else AU && AU.play('locked'); renderShop(); $('shopMsg').textContent = r.msg; return r; }
// ---------------------------------------------------------------- training
const trainStat = { blocks: 0, parries: 0, last: '', mode: 'idle' };
function renderTrain() {
  const f = me(); if (!f) return;
  $('train').innerHTML = `<b>Training yard</b> · ${R.CLASSES[f.cls].name}<div class="set"><span>Dummy</span><span>${[['idle', 'Stands'], ['block', 'Blocks'], ['parry', 'Parries'], ['attack', 'Attacks']].map(([k, n]) => `<button class="tog ${M.dummyMode === k ? 'on' : ''}" data-dm="${k}">${n}</button>`).join('')}</span></div>
    <div id="trainStats" class="dim"></div>
    <div class="btns"><button class="tog" id="tReset">Reset dummy</button><button class="tog" id="tMoves">Move list</button><button class="tog" id="tClass">Change fighter</button></div>
    <div class="dim" style="font-size:11.5px;margin-top:6px">Blocking: hold your guard (mouse) on the side the red arrow shows. Parry: heavy (RMB) from that side just before the hit. Swing power: sweep the mouse along your swing during the windup.</div>`;
  $('train').querySelectorAll('[data-dm]').forEach((b) => (b.onclick = () => { M.dummyMode = b.dataset.dm; trainStat.mode = M.dummyMode; renderTrain(); }));
  $('tReset').onclick = () => { const d = M.fighters.find((o) => o.ctrl === 'dummy'); if (d) { const x = d.x, z = d.z; S.resetFighter(M, d); d.x = x; d.z = z; d.yaw = Math.PI; buildViews(); } };
  $('tMoves').onclick = () => showMoves(f.cls);
  $('tClass').onclick = () => openSelect('training');
}
setInterval(() => { if (kind === 'training' && $('trainStats')) { const d = M.fighters.find((o) => o.ctrl === 'dummy'); $('trainStats').innerHTML = `Dummy health ${d ? Math.ceil(d.hp) : 0} · your blocks ${trainStat.blocks} · parries ${trainStat.parries}<br>${trainStat.last ? 'Last hit: ' + esc(trainStat.last) : ''}`; } }, 250);
// ---------------------------------------------------------------- end of match
function statsTable() {
  return `<table class="st"><tr><th>Fighter</th><th>Class</th><th>Damage</th><th>Hits</th><th>Blocks</th><th>Parries</th><th>Guard breaks</th><th>Kills</th></tr>${M.fighters.map((f) => `<tr style="${f.id === meId ? 'background:rgba(255,210,80,.1)' : ''}"><td style="color:${f.team === (me() ? me().team : 0) ? '#9cc8ff' : '#ffb0a0'}">${esc(f.name)}</td><td>${R.CLASSES[f.cls].name}</td><td>${Math.round(f.stats.dmg)}</td><td>${f.stats.hits}</td><td>${f.stats.blocks}</td><td>${f.stats.parries}</td><td>${f.stats.gbs}</td><td>${f.stats.kills}</td></tr>`).join('')}</table>`;
}
function newUnlocks(before) {
  const out = []; for (const p of MD.PALETTE) if (p.need > before && p.need <= profile.wins) out.push(`${p.name} color`); for (const x of MD.EXTRAS) if (x.need > before && x.need <= profile.wins) out.push(x.name);
  return out.length ? `<p class="good" style="text-align:center">Unlocked in the Armory: ${out.join(', ')}</p>` : '';
}
let againFn = null;
function showEnd(html, again) { showScreen('end'); $('endBody').innerHTML = html; againFn = again; }
$('endAgain').onclick = () => { click(); if (againFn) againFn(); };
$('endMenu').onclick = () => { click(); if (kind === 'online' && window.netQuit) window.netQuit(); toMenu(); };
function onMatchOver() {
  if (kind === 'gauntlet') return gauntletOver();
  if (kind === 'online') { if (window.netMatchOver) window.netMatchOver(); return; }
  const f = me(); const won = f && M.winner === f.team; const before = profile.wins;
  if (kind === 'duel') { profile.duels++; if (won) profile.duelWins++; }
  if (kind === 'brawl') { profile.brawls++; if (won) profile.brawlWins++; }
  if (won) profile.wins++; else profile.losses++;
  saveProfile();
  const t = f ? f.team : 0;
  showEnd(`<h1 class="${won ? 'gold' : 'bad'}">${won ? 'Victory' : 'Defeat'}</h1><p style="text-align:center">${M.score[t]} - ${M.score[1 - t]}</p>${newUnlocks(before)}${statsTable()}`, () => startMatch(lastCfg, kind));
}
// ---------------------------------------------------------------- armory
let armCls = null;
function openArmory() { armCls = armCls || settings.cls; showScreen('armory'); renderArmory(); startPreview(armCls, cosOf(armCls)); }
function renderArmory() {
  const cos = cosOf(armCls);
  const sw = (key) => MD.PALETTE.map((p) => `<span class="sw ${cos[key] === p.id ? 'on' : ''} ${unlocked(p.need) ? '' : 'lock'}" style="background:#${p.c.toString(16).padStart(6, '0')}" title="${p.name}${unlocked(p.need) ? '' : ` (win ${p.need} matches)`}" data-k="${key}" data-v="${p.id}"></span>`).join('');
  $('armBody').innerHTML = `<h2>Armory</h2><div class="dim">Cosmetic only. New colors and pieces unlock as you win (duels, brawls, online matches, and every 3rd Gauntlet wave). Wins: <b class="gold">${profile.wins}</b></div>
    <div class="cgrid">${R.CLASS_IDS.map((c) => `<div class="ccard ${c === armCls ? 'on' : ''}" data-c="${c}"><i>${CLASS_ICON[c]}</i><b>${R.CLASSES[c].name}</b><span>${R.CLASSES[c].weapon}</span></div>`).join('')}</div>
    <div class="set"><span>Main color</span><span>${sw('p')}</span></div><div class="set"><span>Second color</span><span>${sw('s')}</span></div>
    ${MD.EXTRAS.map((x) => `<div class="set"><span>${x.name}</span><span>${unlocked(x.need) ? `<button class="tog ${cos[x.id] ? 'on' : ''}" data-x="${x.id}">${cos[x.id] ? 'On' : 'Off'}</button>` : `<span class="dim">🔒 win ${x.need} matches</span>`}</span></div>`).join('')}
    <div class="btns"><button class="pbtn" id="armReset">Default look</button><button class="pbtn" id="armBack">Back</button></div>`;
  const B = $('armBody'); const save = (c) => { profile.cos[armCls] = c; saveProfile(); renderArmory(); startPreview(armCls, c); };
  B.querySelectorAll('[data-c]').forEach((el) => (el.onclick = () => { armCls = el.dataset.c; click(); renderArmory(); startPreview(armCls, cosOf(armCls)); }));
  B.querySelectorAll('[data-k]').forEach((el) => (el.onclick = () => { if (el.classList.contains('lock')) { AU && AU.play('locked'); return; } click(); const c = cosOf(armCls); c[el.dataset.k] = el.dataset.v; save(c); }));
  B.querySelectorAll('[data-x]').forEach((el) => (el.onclick = () => { click(); const c = cosOf(armCls); c[el.dataset.x] = !c[el.dataset.x]; save(c); }));
  $('armReset').onclick = () => { click(); save(Object.assign({}, MD.DEFAULT_COS[armCls])); };
  $('armBack').onclick = () => { click(); if (selMode && $('select')) { toMenu(); } };
}
// ---------------------------------------------------------------- settings
function settingsHTML(inGameP) {
  const rng = (k, label, min, max, step) => `<div class="set"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${settings[k]}" data-s="${k}"></div>`;
  const tg = (k, label) => `<div class="set"><span>${label}</span><button class="tog ${settings[k] ? 'on' : ''}" data-t="${k}">${settings[k] ? 'On' : 'Off'}</button></div>`;
  return rng('sens', 'Mouse sensitivity', 0.2, 3, 0.05) + tg('invertY', 'Invert camera Y') + rng('master', 'Master volume', 0, 1, 0.05) + rng('sfx', 'Effects volume', 0, 1, 0.05) + rng('music', 'Music volume', 0, 1, 0.05)
    + tg('blood', 'Blood') + tg('shake', 'Camera shake') + tg('shadows', 'Shadows (off = faster)') + tg('showFps', 'Show FPS')
    + (inGameP ? '' : `<div class="set"><span>Your name</span><input id="setName" maxlength="16" value="${esc(settings.name)}"></div>`);
}
function wireSettings(box) {
  box.querySelectorAll('[data-s]').forEach((el) => (el.oninput = () => { settings[el.dataset.s] = +el.value; saveSettings(); applyVolumes(); }));
  box.querySelectorAll('[data-t]').forEach((el) => (el.onclick = () => { const k = el.dataset.t; settings[k] = !settings[k]; saveSettings(); el.classList.toggle('on', settings[k]); el.textContent = settings[k] ? 'On' : 'Off'; if (FXS) FXS.blood = settings.blood; if (k === 'shadows' && renderer) { renderer.shadowMap.enabled = settings.shadows; if (AR) AR.sun.castShadow = settings.shadows; scene && scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } }));
  const n = box.querySelector('#setName'); if (n) n.oninput = () => { settings.name = String(n.value).replace(/[^\w .\-\[\]]/g, '').slice(0, 16) || 'Player'; saveSettings(); };
}
function click() { AU && AU.init(); applyVolumes(); AU && AU.play('click'); }
// ---------------------------------------------------------------- boot
function boot() {
  if (!initRenderer()) return;
  $('verTag').textContent = 'v' + VERSION + ' · by w8eyzzz';
  $('mDuel').onclick = () => openSelect('duel'); $('mGauntlet').onclick = () => openSelect('gauntlet'); $('mBrawl').onclick = () => openSelect('brawl'); $('mTrain').onclick = () => openSelect('training');
  $('mArmory').onclick = () => { click(); openArmory(); };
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
    get M() { return M; }, get kind() { return kind; }, get meId() { return meId; }, get run() { return run; }, get views() { return views; }, get fps() { return fps; }, input, keys, settings, profile,
    launch, startMatch, openSelect, openShop, shopBuy, startWave, toMenu, showScreen, setPause, handleEvent, trainStat, openArmory, renderSelect, edge: EDGE, mouseDelta,
    step: (n) => { for (let i = 0; i < (n || 1); i++) simTick(); handleEvents(); },
    get camera() { return camera; }, get renderer() { return renderer; }, S, R, AI, RG,
  };
}
window.NETS = NETS;
