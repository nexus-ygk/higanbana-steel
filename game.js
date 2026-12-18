// Higanbana Steel v2.0: the game around the simulation. Renderer (with the PS2-style low-resolution + dither pass) and camera (with
// in-engine cutscene shots), keyboard / mouse / gamepad input, the stance indicator and HUD, effects and sound from sim events, props,
// mid-fight spawns, saved settings and progress (localStorage), and the main loop. Menus and modes live in menus.js. The sim runs at a
// fixed 60 ticks a second; online, a client draws the host's snapshots instead (see netgame.js).
'use strict';
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug'), NORENDER = Q.has('norender');
const VERSION = '2.0.0';
const R = window.HGSRules, S = window.HGSSim, AI = window.HGSAI, RG = window.HGSRag, MD = HGSModels, AU = window.HGSAudio, NET = window.HGSNet, GE = window.HGSGear, ST = window.HGSStory, CA = window.HGSCareer;
const DT = S.DT;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ---------------------------------------------------------------- settings and profile (localStorage)
const SKEY = 'hgs_settings_v1', PKEY = 'hgs_profile_v1', CKEY = 'hgs_career_v2';
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const settings = Object.assign({ sens: 1, invertY: false, master: 0.8, sfx: 1, music: 0.45, blood: true, shake: true, shadows: true, showFps: false, ps2: true, name: 'Player', cls: 'ronin', pick: 'c:ronin', arena: 'courtyard', diff: 1, opp: 'random', storyDiff: 1 }, load(SKEY));
const profile = Object.assign({ wins: 0, losses: 0, duels: 0, duelWins: 0, brawls: 0, brawlWins: 0, online: 0, onlineWins: 0, gauntletBest: 0, gauntletRuns: 0, kills: 0, cos: {}, chars: [], story: null, promos: 0, fallen: [], champions: 0 }, load(PKEY));
if (!profile.story) profile.story = ST.newProgress();
profile.chars = (profile.chars || []).map((c) => GE.sanitizeChar(c)).slice(0, 8);
function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* private mode */ } }
function saveProfile() { try { localStorage.setItem(PKEY, JSON.stringify(profile)); } catch (e) { /* private mode */ } }
function applyVolumes() { if (AU) AU.setVolumes(settings.master, settings.sfx, settings.music); }
// renown unlocks cosmetics: wins, story missions (2 each) and career promotions (3 each). Never real money.
const renown = () => profile.wins + 2 * ST.doneCount(profile.story) + 3 * (profile.promos | 0);
const unlocked = (need) => renown() >= need;
// a fighter pick: 'c:<class>' (stock fighter) or 'u:<index>' (one of your characters) -> sim spec
function charFromPick(pick) { if (pick && pick.startsWith('u:')) { const c = profile.chars[+pick.slice(2)]; if (c) return GE.sanitizeChar(c); } const cls = pick && pick.startsWith('c:') ? pick.slice(2) : settings.cls; return GE.defaultChar(R.CLASSES[cls] ? cls : 'ronin'); }
function specFromChar(c, extra) { return Object.assign({ cls: c.cls, name: c.name, weapon: c.weapon, off: c.off, gear: Object.assign({}, c.gear), body: Object.assign({}, c.body), look: c.look }, extra || {}); }
function pickName(pick) { const c = charFromPick(pick); return pick && pick.startsWith('u:') ? c.name : R.CLASSES[c.cls].name; }
const cosOf = (cls) => GE.defaultChar(cls).look;
// ---------------------------------------------------------------- renderer (+ PS2 pass: render at ~480 lines, nearest upscale, ordered dither, 15-bit color)
let renderer = null, scene = null, camera = null, AR = null, FXS = null, PS = null;
const canvas = $('c'), ov = $('ov'), og = ov.getContext('2d');
function initRenderer() {
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { const m = document.createElement('div'); m.id = 'nogl'; m.className = 'nogl'; m.textContent = 'WebGL is not available in this browser, so the game cannot start.'; document.body.appendChild(m); return false; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = !!settings.shadows; renderer.shadowMap.type = THREE.BasicShadowMap;
  camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 400);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(640, 480) } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
        for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0; return 0.0; }
      void main(){ vec2 px = floor(vUv * res); vec4 c = texture2D(tDiffuse, (px + 0.5) / res);
        vec3 s = pow(max(c.rgb, 0.0), vec3(1.0 / 2.2)); float d = bayer(px) - 0.5; s = floor(s * 31.0 + 0.5 + d * 0.9) / 31.0;
        gl_FragColor = vec4(pow(clamp(s, 0.0, 1.0), vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }` }));
  quad.frustumCulled = false;
  PS = { rt: null, scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad, h: 480 };
  PS.scene.add(quad);
  onResize(); window.addEventListener('resize', onResize);
  return true;
}
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  if (renderer) {
    if (settings.ps2) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); const ih = Math.min(PS.h, h), iw = Math.round(ih * w / h); if (PS.rt) PS.rt.dispose(); PS.rt = new THREE.WebGLRenderTarget(iw, ih, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); PS.quad.material.uniforms.tDiffuse.value = PS.rt.texture; PS.quad.material.uniforms.res.value.set(iw, ih); }
    else { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(w, h, false); }
  }
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ov.width = w; ov.height = h; if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
}
function renderFrame() {
  if (settings.ps2 && PS.rt) { renderer.setRenderTarget(PS.rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(PS.scene, PS.cam); }
  else renderer.render(scene, camera);
}
let sceneArena = null, propViews = [], zoneMesh = null;
function newScene(arenaId) {
  if (scene) scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.color && !o.isInstancedMesh && o.parent === (AR && AR.group)) o.geometry.dispose(); });
  scene = new THREE.Scene(); AR = MD.buildArena(arenaId, scene); sceneArena = arenaId;
  FXS = MD.FX(scene); FXS.blood = !!settings.blood; FXS.setEmitters(AR.flames);
  renderer.shadowMap.enabled = !!settings.shadows; AR.sun.castShadow = !!settings.shadows;
  propViews = []; zoneMesh = null;
}
function syncProps() {
  if (!M || !M.props) return;
  while (propViews.length < M.props.length) { const p = M.props[propViews.length]; const g = MD.propMesh(p.type); scene.add(g); propViews.push({ g, broken: false }); }
  M.props.forEach((p, i) => {
    const v = propViews[i]; if (p.broken && !v.broken) { v.broken = true; v.g.visible = false; if (p.type === 'crate' && FXS) FXS.planks(p.x, p.z); }
    if (!p.broken && v.broken) { v.broken = false; v.g.visible = true; }
    v.g.position.set(p.x, 0, p.z); v.g.rotation.y = p.rot || 0; if (p.type === 'log') v.g.rotation.x = 0; if (p.type === 'barrel') v.g.rotation.z = Math.sin(p.roll || 0) * 0.04;
  });
}
function setZone(z) {
  if (!z) { if (zoneMesh) { scene.remove(zoneMesh); zoneMesh = null; } return; }
  if (!zoneMesh) { zoneMesh = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.12, z.r, 24), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.6, depthWrite: false })); zoneMesh.rotation.x = -Math.PI / 2; zoneMesh.position.set(z.x, 0.03, z.z); scene.add(zoneMesh); }
}

// ---------------------------------------------------------------- state
let M = null;            // the running match
let views = [];          // fighter models
let meId = -1;           // my fighter
let kind = 'none';       // attract | preview | duel | brawl | gauntlet | training | online | story | career
let paused = false, run = null, lastCfg = null, evQ = [], overT = -1, endShown = false;
const floats = []; let shakeT = 0, shakeK = 0;
const NETS = { role: null, remoteInput: null, afterTick: null, clientFrame: null };
const MODE = { story: null, career: null, cine: null, hud: '' }; // story mission controller, career fight, cutscene
const me = () => (M && meId >= 0 ? M.fighters[meId] : null);
const TEAM_RING = [0x5aa0ff, 0xff4a4a];
const passive = () => kind === 'attract' || kind === 'preview';
function viewSpec(f) {
  const ring = kind === 'brawl' || kind === 'story' || (kind === 'online' && M.fighters.length > 2) ? (f.id === meId ? 0xffd060 : TEAM_RING[f.team]) : (kind === 'gauntlet' && f.id === meId ? 0xffd060 : null);
  return { cls: f.cls, weapon: f.wid, off: f.off, gear: f.gear, body: f.body, look: f.cos, peasant: f.peasant, wTier: f.wTier, id: f.id, ring: passive() ? null : ring };
}
function buildViews() {
  for (const v of views) { scene.remove(v.FM.root); MD.dispose(v.FM); }
  views = M.fighters.map((f) => makeView(f));
}
function makeView(f) { const FM = MD.build(viewSpec(f)); scene.add(FM.root); return { f, FM, step: Math.floor(f.walkPh / Math.PI) }; }
function startMatch(cfg, k, opts) {
  opts = opts || {};
  kind = k; lastCfg = cfg; paused = false; evQ = []; overT = -1; endShown = false; floats.length = 0; $('feed').innerHTML = ''; banner(''); ov.width = ov.width; MODE.boss = null; MODE.breach = 0; setZone(null);
  M = S.createMatch(cfg);
  meId = opts.myId != null ? opts.myId : M.fighters.findIndex((f) => f.ctrl === 'player');
  if (opts.place) opts.place(M);
  newScene(cfg.arena);
  buildViews(); syncProps();
  camState.init = true;
  if (!passive()) { AU && AU.stopMusic(); AU && AU.crowd(['pit', 'lists'].includes(cfg.arena)); showScreen('hud'); input.stanceV = [0, 0]; input.stance = 1; input.lock = true; if (!opts.noLock) lockMouse(); }
  else AU && AU.crowd(false);
  $('train').style.display = k === 'training' ? 'block' : 'none';
  $('gHead').style.display = k === 'gauntlet' || k === 'story' || k === 'career' ? 'block' : 'none';
  $('rTop').style.display = k === 'training' || k === 'story' ? 'none' : 'flex';
  if (k === 'training') renderTrain();
  return M;
}

// ---------------------------------------------------------------- input
const keys = {};
const input = { stance: 1, stanceV: [0, 0], lock: true, target: -1, edges: {}, mt: 0, camYaw: 0, camPitch: 0.25, gp: null, emote: 0 };
const EDGE = (a) => { input.edges[a] = true; };
function inGame() { return M && !passive() && !paused && !MODE.cine && $('hud').style.display !== 'none'; }
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (MODE.cine && $('hud').style.display !== 'none') { if (e.code === 'Escape') cineSkip(); else if (e.code === 'Space' || e.code === 'Enter') { cineNext(); e.preventDefault(); } return; }
  if (e.code === 'Escape') { if (inGame()) setPause(true); else if (paused) setPause(false); return; }
  if (!inGame()) return;
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  switch (e.code) {
    case 'KeyF': EDGE('gb'); break; case 'KeyE': EDGE('feint'); break; case 'Space': EDGE('dodge'); e.preventDefault(); break;
    case 'KeyQ': input.lock = !input.lock; break; case 'Tab': cycleTarget(); e.preventDefault(); break;
    case 'ArrowLeft': input.stance = 0; break; case 'ArrowUp': input.stance = 1; break; case 'ArrowRight': input.stance = 2; break;
    case 'KeyR': EDGE('grip'); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': input.emote = +e.code.slice(5); break;
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('contextmenu', (e) => { if (inGame()) e.preventDefault(); });
canvas.addEventListener('mousedown', (e) => {
  if (MODE.cine) { cineNext(); return; }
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
  const now = { rb: b(5), rt: b(7) || (gp.buttons[7] && gp.buttons[7].value > 0.5), a: b(0), x: b(2), bb: b(1), lb: b(4), l3: b(10), st: b(9), y: b(3), du: b(12), dd: b(13), dl: b(14), dr: b(15) };
  if (MODE.cine && now.a && !prev.a) cineNext();
  if (inGame()) {
    if (now.rb && !prev.rb) EDGE('light'); if (now.rt && !prev.rt) EDGE('heavy'); if (now.a && !prev.a) EDGE('dodge'); if (now.x && !prev.x) EDGE('gb'); if (now.bb && !prev.bb) EDGE('feint'); if (now.lb && !prev.lb) input.lock = !input.lock;
    if (now.y && !prev.y) EDGE('grip'); ['du', 'dr', 'dd', 'dl'].forEach((k, i) => { if (now[k] && !prev[k]) input.emote = i + 1; });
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
  for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge', 'grip']) { inp[a] = !!input.edges[a]; input.edges[a] = false; }
  inp.emote = input.emote; input.emote = 0;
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
    else if (f.ctrl === 'view') inputs[f.id] = Object.assign(S.blankInput(), { lock: false });
  }
  if (MODE.cine) { for (const k in inputs) if (M.fighters[k] && M.fighters[k].ctrl === 'player') inputs[k] = S.blankInput(); }
  S.step(M, inputs);
  if (HOOK.afterTick) HOOK.afterTick();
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
    if (M.over && !endShown && !passive()) { if (overT < 0) overT = now; if (now - overT > 1200) { endShown = true; onMatchOver(); } }
  }
  if (!M || !scene) return;
  updateViews(dt); syncProps();
  if (MODE.cine) cineUpdate(dt);
  updateCamera(dt);
  if (FXS) FXS.update(dt * (M.slowT > 0 ? 0.35 : 1));
  if (AR) MD.animateArena(AR, now / 1000, dt);
  if (!NORENDER) renderFrame();
  drawOverlay(dt);
  if (!passive()) updateHUD();
}
const HOOK = { afterTick: null };
function updateViews(dt) {
  while (views.length < M.fighters.length) views.push(makeView(M.fighters[views.length]));
  for (const v of views) {
    MD.pose(v.FM, v.f.rag);
    const off = MD.syncArmor(v.FM, v.f.armor);
    if (off.length && FXS) { const a = S.byId(M, v.f.lastHitBy); FXS.debris(off, a ? v.f.x - a.x : Math.random() - 0.5, a ? v.f.z - a.z : Math.random() - 0.5); }
    // footsteps
    const st = Math.floor(v.f.walkPh / Math.PI);
    if (st !== v.step) { v.step = st; if (v.f.walkAmt > 0.25 && S.alive(v.f) && !passive()) snd('footstep', v.f.x, v.f.z, { k: 0.6 + v.f.walkAmt * 0.4 }); }
  }
}

// ---------------------------------------------------------------- camera
const camState = { yaw: 0, pos: new THREE.Vector3(0, 3, -6), look: new THREE.Vector3(), init: true, fov: 55, orbit: 0 };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function updateCamera(dt) {
  const f = me(); const k = 1 - Math.exp(-dt * 9);
  let pos = _v, look = _w;
  if (MODE.cine && MODE.cine.pos) { pos.copy(MODE.cine.pos); look.copy(MODE.cine.look); }
  else if (kind === 'attract' || kind === 'preview' || !f || (f.state === 'dead' && M.phase !== 'fight') || (kind === 'online' && !f)) {
    camState.orbit += dt * (kind === 'preview' ? 0.25 : 0.1);
    let cx = 0, cz = 0, n = 0; for (const o of M.fighters) if (S.alive(o) || kind === 'preview') { cx += o.x; cz += o.z; n++; } if (n) { cx /= n; cz /= n; }
    if (kind === 'preview') { const o = M.fighters[0]; const zoom = window.__prevZoom || 1; const a = o.yaw + 0.35 + 0.55 * Math.sin(camState.orbit) + (window.__prevYaw || 0); const r = 2.9 * zoom, hy = zoom < 0.7 ? 1.55 : 1.2; pos.set(o.x + Math.sin(a) * r, hy + 0.25, o.z + Math.cos(a) * r); const dx = -Math.sin(a), dz = -Math.cos(a); look.set(o.x + dz * 0.85 * zoom, hy - (zoom < 0.7 ? 0 : 0.2), o.z - dx * 0.85 * zoom); }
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
  if (!MODE.cine) {
    if (ar.shape === 'rect') { const lx = ar.hw + 0.2, lz = ar.hd + 0.2; if (S.hazardAt(ar, pos.x, pos.z) !== 'ledge') { pos.x = clamp(pos.x, -lx, lx); pos.z = clamp(pos.z, -lz, lz); } }
    else { const r = Math.hypot(pos.x, pos.z); if (r > ar.r + 0.1 && S.hazardAt(ar, pos.x, pos.z) !== 'ledge') { pos.x *= (ar.r + 0.1) / r; pos.z *= (ar.r + 0.1) / r; } }
  }
  if (window.__camOv) { pos.set(...window.__camOv.pos); look.set(...window.__camOv.look); camState.init = true; }
  if (camState.init) { camState.pos.copy(pos); camState.look.copy(look); camState.init = false; }
  camState.pos.lerp(pos, k); camState.look.lerp(look, k * 1.2);
  camera.position.copy(camState.pos);
  if (shakeT > 0 && settings.shake) { shakeT -= dt; const a = shakeK * Math.max(0, shakeT) * 2; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a; }
  camera.lookAt(camState.look);
  const fov = MODE.cine ? (MODE.cine.fov || 40) : M.slowT > 0 && kind !== 'attract' ? 45 : 55; camState.fov += (fov - camState.fov) * Math.min(1, dt * 5); if (Math.abs(camera.fov - camState.fov) > 0.05) { camera.fov = camState.fov; camera.updateProjectionMatrix(); }
}
function shake(k, t) { shakeK = Math.max(shakeK * (shakeT > 0 ? 1 : 0), k); shakeT = Math.max(shakeT, t || 0.25); }

// ---------------------------------------------------------------- events -> effects and sound
function snd(name, x, z, o) {
  if (!AU || passive()) return; o = o || {};
  const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz) || 1;
  const cy = camState.yaw; const rx = -Math.cos(cy), rz = Math.sin(cy);
  o.pan = clamp((dx * rx + dz * rz) / d, -1, 1) * 0.7; o.dist = Math.max(0, d - 2); AU.play(name, o);
}
function vox(kindV, f, o) { if (!AU || passive()) return; o = o || {}; const dx = f.x - camera.position.x, dz = f.z - camera.position.z; o.dist = Math.max(0, Math.hypot(dx, dz) - 2); AU.vox(kindV, R.CLASSES[f.cls].voice * ((f.cos && f.cos.voice) || 1) * (f.peasant ? 1.05 : 1), o); }
const cheer = (k) => { if (AR && ['pit', 'lists'].includes(AR.id)) { AR.cheer = Math.max(AR.cheer || 0, k); if (AU) AU.cheer(k); } };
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
      if (e.heavy) cheer(0.5);
      if (kind === 'training' && mine(a)) trainStat.last = `${LOC_NAME[e.loc]} for ${e.dmg} (power ${Math.round(e.power * 100)}%)`;
      break;
    }
    case 'block': {
      if (e.shield) snd('shield', e.x, e.z, { k: e.heavy ? 1 : 0.75 }); else snd('clang', e.x, e.z, { k: e.heavy ? 1 : 0.75 });
      if (FXS) { FXS.sparks(e.x, e.y, e.z, (e.heavy ? 22 : 10) + (e.weak ? 10 : 0), e.heavy); FXS.flash(e.x, e.y, e.z, e.heavy); }
      if (mine(f) || mine(a)) shake(e.weak ? 0.06 : 0.03, 0.12);
      if (mine(f) && e.weak) floatText(e.x, e.y + 0.35, e.z, e.chip > 0.4 ? `weak block -${Math.round(e.chip)}` : 'weak block', '#ffb070');
      if (mine(a) && e.ratio >= 1.15) floatText(e.x, e.y + 0.35, e.z, 'bounced off', '#ffb0a0');
      if (kind === 'training' && mine(f)) trainStat.blocks++; break;
    }
    case 'parry': snd('parry', e.x, e.z); if (FXS) { FXS.sparks(e.x, e.y, e.z, 40, true); FXS.flash(e.x, e.y, e.z, true); } if (mine(f)) { floatText(e.x, e.y + 0.4, e.z, 'PARRY', '#7fd0ff', true); } if (mine(a)) floatText(e.x, e.y + 0.4, e.z, 'PARRIED', '#ff7070', true); shake(0.05, 0.2); if (kind === 'training' && mine(f)) trainStat.parries++; cheer(0.7); break;
    case 'deflect': snd(e.shield ? 'shield' : 'parry', e.x, e.z, { k: 0.9 }); if (FXS) { FXS.sparks(e.x, e.y, e.z, 30, true); FXS.flash(e.x, e.y, e.z, true); } if (mine(f)) floatText(e.x, e.y + 0.4, e.z, 'DEFLECT', '#9fe0ff', true); if (mine(a)) floatText(e.x, e.y + 0.4, e.z, 'DEFLECTED', '#ff8080', true); shake(0.04, 0.15); if (kind === 'training' && mine(f)) trainStat.deflects = (trainStat.deflects || 0) + 1; cheer(0.5); break;
    case 'clash': snd('clash', e.x, e.z); if (FXS) { FXS.sparks(e.x, e.y, e.z, 36, true); FXS.flash(e.x, e.y, e.z, true); } if (mine(f) || mine(a)) { floatText(e.x, e.y + 0.4, e.z, 'CLASH', '#ffe08a', true); shake(0.06, 0.2); } break;
    case 'guardBroken': snd('clang', e.x, e.z, { k: 1.2 }); if (FXS) FXS.sparks(e.x, e.y, e.z, 26, true); if (f) floatText(e.x, e.y + 0.5, e.z, 'GUARD BROKEN', mine(f) ? '#ff7070' : '#ffd060', true); break;
    case 'burn': if (FXS) FXS.burst(e.x, e.y, e.z, e.big ? 30 : 6); if (e.big || Math.random() < 0.25) snd('fire', e.x, e.z, { k: e.big ? 1 : 0.5 }); if (f && (e.big || Math.random() < 0.15)) vox('pain', f); if (mine(f) && e.big) shake(0.08, 0.25); break;
    case 'propBreak': snd('wood', e.x, e.z); cheer(0.4); break;
    case 'propHit': snd('wood', e.x, e.z, { k: 0.5 }); break;
    case 'emote': if (f) { vox(e.e === 'roar' || e.e === 'raise' ? 'heavy' : 'effort', f); if (e.e === 'bash') setTimeout(() => f && snd(f.shield ? 'shield' : 'clang', f.x, f.z, { k: 0.5 }), 150); if (e.e === 'raise' || e.e === 'roar') cheer(0.4); } break;
    case 'grip': if (f) { snd('grip', f.x, f.z); if (mine(f)) floatText(f.x, 2.0, f.z, e.alt ? 'half-sword grip' : 'full grip', '#ddd'); } break;
    case 'spawn': if (FXS) FXS.dust(e.x, e.z, 10, 0.8); break;
    case 'trip': if (f) floatText(f.x, 2.0, f.z, 'TRIPPED', mine(f) ? '#ff7070' : '#ffd060', true); break;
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
      cheer(1);
      break;
    }
    case 'fall': if (f) vox('fall', f); break;
    case 'spikes': snd('spikes', e.x, e.z); if (FXS) FXS.bloodSpray(e.x, e.y, e.z, 0, 0, 40); shake(0.1, 0.3); if (f) vox('pain', f); break;
    case 'wall': snd('wall', e.x, e.z); if (FXS) FXS.dust(e.x, e.z, 14, 1); shake(0.06, 0.2); break;
    case 'armorOff': snd('armorOff', e.x, e.z); break;
    case 'drip': if (FXS) FXS.drip(e.x, e.y, e.z); break;
    case 'execStart': if (f) floatText(f.x, 2.2, f.z, 'FINISHER', '#ff5050', true); break;
    case 'hyper': if (f && f.target === meId) floatText(f.x, 2.2, f.z, 'uninterruptible', '#ffb070'); break;
    case 'round': if (!passive()) { buildViews(); if (FXS) FXS.clear(); if (kind !== 'story') banner(kind === 'training' ? '' : kind === 'career' ? MODE.career && MODE.career.title || '' : `Round ${M.round}`, roundSub()); AU && AU.play('drum', { k: 1 }); } break;
    case 'fight': if (!passive() && kind !== 'training') { banner('Fight', ''); AU && AU.play('gong', { vol: 0.8 }); } break;
    case 'roundEnd': if (!passive() && kind !== 'gauntlet' && kind !== 'career') { const myTeam = me() ? me().team : 0; banner(e.team === myTeam ? 'Round won' : 'Round lost', `${M.score[myTeam]} - ${M.score[1 - myTeam]}`); } break;
    case 'timeout': banner('Time', ''); break;
  }
}
function roundSub() { if (kind === 'gauntlet' && run) return `Wave ${run.wave}`; if (kind === 'career') return MODE.career ? MODE.career.sub : ''; const t = me() ? me().team : 0; return `${M.score[t]} - ${M.score[1 - t]} · first to ${M.winsNeeded}`; }
function addFeed(by, f, how) {
  const el = document.createElement('div'); el.className = 'kf';
  const how2 = { fall: 'threw', spikes: 'impaled', exec: 'executed', bleed: 'bled out', finisher: 'cut down', fire: 'burned' }[how] || 'killed';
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
  if (!M || passive()) return;
  if (MODE.cine) return;
  storyOverlay();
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
    og.fillText(o.name + (o.title ? ` · ${o.title}` : '') + (o.role === 'escort' ? ' (protect)' : ''), s.x, s.y - 5);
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
  if (kind === 'career') { $('rL').textContent = 'You'; $('rR').textContent = M.fighters[1] ? M.fighters[1].name : ''; }
  const left = M.roundTime ? Math.max(0, M.roundTime - M.rt) : 0; $('rTimer').textContent = M.roundTime ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : '';
  if (kind === 'gauntlet' && run) $('gHead').innerHTML = `<b>Gauntlet</b> · wave ${run.wave} · <span class="gold">${run.gold} gold</span>`;
  if (kind === 'story' || kind === 'career') { const h = MODE.hud || ''; if ($('gHead').dataset.h !== h) { $('gHead').innerHTML = h; $('gHead').dataset.h = h; } }
  if (!f) { $('meBox').style.display = 'none'; return; }
  $('meBox').style.display = 'flex';
  $('meName').textContent = `${f.name} · ${GE.WEAPONS[f.wid].name}${f.off === 'dual' ? ' (pair)' : f.shield ? ' + ' + f.shield.name.toLowerCase() : ''}`;
  $('hpF').style.width = (100 * Math.max(0, f.hp) / f.maxHp) + '%'; $('hpT').textContent = `${Math.max(0, Math.ceil(f.hp))} / ${f.maxHp}`;
  $('stF').style.width = f.stam + '%'; $('stT').textContent = f.exhausted ? 'EXHAUSTED' : `stamina ${Math.round(f.stam)}`; $('stBar').className = 'bar' + (f.exhausted ? ' ex' : '');
  const chips = []; if (f.bleed > 0.05) chips.push(`<span class="chip">Bleeding</span>`); if (f.limp) chips.push(`<span class="chip">Limping</span>`); if (f.weakArm) chips.push(`<span class="chip">Weak arm</span>`); if (f.exhausted) chips.push(`<span class="chip y">Exhausted</span>`); if (f.inFire) chips.push(`<span class="chip">Burning</span>`); if (f.mudK < 1) chips.push(`<span class="chip y">Mud</span>`); if (f.alt) chips.push(`<span class="chip y">Half-sword</span>`); if (!f.lock) chips.push(`<span class="chip y">Not locked on (Q)</span>`);
  const ch = chips.join(''); if ($('chips').innerHTML !== ch) $('chips').innerHTML = ch;
  drawDoll(f);
  // prompts
  let pr = '';
  if (f.state === 'gbHeld' && f.st < R.C.GB_COUNTER_WIN) pr = 'Grabbed! Press F to counter';
  else if (f.state === 'gbHold') pr = (S.byId(M, f.partner) || {}).hp <= 25 ? 'F: finisher · click: free hit' : 'Click: free hit · F (+ direction): throw';
  else if (f.state === 'idle' && S.enemies(M, f).some((o) => (o.state === 'down' && o.st > 0.25) && S.dist(f, o) <= R.C.EXEC_RANGE)) pr = 'F: finisher';
  else if (f.state === 'down') pr = 'Knocked down';
  else if (f.state === 'dead' && M.phase === 'fight' && kind !== 'training' && kind !== 'story') pr = 'You are down. Watching your team.';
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

