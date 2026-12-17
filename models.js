// Higanbana Steel v1.0: everything you see, built in code. Canvas textures, fighter bodies that follow the ragdoll points, class
// armor and weapons, cosmetics, the three arenas, and the effects (sparks, blood, dust, armor pieces flying off, blood decals).
// There are no image or model files.
'use strict';
const HGSModels = (function () {
const T = THREE;
// ---------------------------------------------------------------- materials and textures
const MATS = new Map();
function M(color, o) {
  o = o || {}; const k = color + '|' + JSON.stringify(o, (key, v) => (v && v.isTexture ? v.uuid : v));
  if (!MATS.has(k)) MATS.set(k, new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.72, metalness: 0.02 }, o)));
  return MATS.get(k);
}
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
}
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const TEX = {};
function noise(g, w, h, n, a, cols) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a * rnd(); const s = 1 + rnd() * 3; g.fillRect(rnd() * w, rnd() * h, s, s); } g.globalAlpha = 1; }
function texInit() {
  if (TEX.flag) return;
  TEX.flag = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3c3833'; g.fillRect(0, 0, w, h);
    let y = 0; while (y < h) { const rh = 50 + rnd() * 40; let x = -rnd() * 60; while (x < w) { const rw = 60 + rnd() * 70; const v = 92 + rnd() * 38; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(x + 3, y + 3, rw - 6, rh - 6); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, y + rh - 9, rw - 6, 6); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 3, y + 3, rw - 6, 4); x += rw; } y += rh; }
    noise(g, w, h, 6000, 0.25, ['#000', '#fff', '#4a5a30']);
    g.fillStyle = 'rgba(60,80,40,0.35)'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 30, 2);
  }, [5, 5]);
  TEX.wall = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2e2a26'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) { const y = r * 32; for (let x = (r % 2) * -40; x < w; x += 80) { const v = 84 + rnd() * 34; g.fillStyle = `rgb(${v},${v - 5},${v - 12})`; g.fillRect(x + 2, y + 2, 76, 28); } }
    noise(g, w, h, 4000, 0.3, ['#000', '#fff', '#556b3a']);
  }, [3, 1]);
  TEX.planks = canvasTex(512, 512, (g, w, h) => {
    for (let i = 0; i < 8; i++) { const v = rnd() * 22; g.fillStyle = `rgb(${132 + v},${88 + v * 0.7},${52 + v * 0.4})`; g.fillRect(i * 64, 0, 64, h); g.fillStyle = 'rgba(40,20,8,0.55)'; g.fillRect(i * 64, 0, 2, h); const cut = rnd() * h; g.fillRect(i * 64, cut, 64, 2);
      g.strokeStyle = 'rgba(70,40,20,0.25)'; for (let k = 0; k < 9; k++) { g.beginPath(); const x0 = i * 64 + 6 + rnd() * 52; g.moveTo(x0, 0); g.bezierCurveTo(x0 + rnd() * 8 - 4, h * 0.3, x0 + rnd() * 8 - 4, h * 0.6, x0 + rnd() * 6 - 3, h); g.stroke(); } }
    noise(g, w, h, 3000, 0.15, ['#000', '#fff']);
  }, [3, 3]);
  TEX.shoji = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, 0.08, ['#a08060']);
    g.fillStyle = '#3a2614'; for (let i = 0; i <= 4; i++) g.fillRect(i * 64 - 4, 0, 8, h); for (let j = 0; j <= 6; j++) g.fillRect(0, j * 43 - 3, w, 6);
  }, [1, 1]);
  TEX.mud = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3d2c1e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? 'rgba(25,16,10,0.35)' : 'rgba(95,72,50,0.25)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 40, 4 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(70,80,90,0.25)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 30, 6 + rnd() * 14, rnd() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(20,12,6,0.4)'; for (let i = 0; i < 60; i++) { g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 30 - 15); g.stroke(); }
    noise(g, w, h, 5000, 0.25, ['#000', '#a08060']);
  }, [4, 4]);
  TEX.mail = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8ccd4'; g.lineWidth = 1.6; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 8 + (y % 2) * 4, y * 8, 3.4, 0, 7); g.stroke(); } }, [6, 6]);
  TEX.lamellar = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#fff'; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 12); g.fillStyle = '#888'; g.fillRect(x * 16 + 1, y * 16 + 11, 14, 2); } g.fillStyle = '#c33'; for (let y = 0; y < 8; y++) g.fillRect(0, y * 16 + 13, w, 3); }, [3, 3]);
  TEX.fur = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4a3520'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const v = rnd(); g.strokeStyle = v < 0.5 ? 'rgba(30,20,10,0.6)' : 'rgba(140,110,70,0.5)'; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + rnd() * 4 - 2, y + 4 + rnd() * 6); g.stroke(); } }, [2, 2]);
  TEX.cloth = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 64; i += 2) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } noise(g, w, h, 300, 0.1, ['#000']); }, [4, 4]);
  TEX.wrap = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#1a1414'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e0d0'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 8); g.lineTo(16, i * 8 + 4); g.lineTo(0, i * 8 + 8); g.fill(); g.beginPath(); g.moveTo(32, i * 8); g.lineTo(16, i * 8 + 4); g.lineTo(32, i * 8 + 8); g.fill(); } }, [1, 3]);
  TEX.bamboo = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5a7a2a'); gr.addColorStop(0.5, '#9ab850'); gr.addColorStop(1, '#4a6a22'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#3a5018'; for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 5); }, [1, 4]);
  TEX.blood = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(110,8,10,0.9)'; g.beginPath(); g.arc(64, 64, 26, 0, 7); g.fill(); for (let i = 0; i < 18; i++) { const a = rnd() * 7, r = 20 + rnd() * 38; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + rnd() * 9, 0, 7); g.fill(); } g.fillStyle = 'rgba(60,0,0,0.5)'; g.beginPath(); g.arc(60, 60, 14, 0, 7); g.fill(); });
  TEX.blood.wrapS = TEX.blood.wrapT = T.ClampToEdgeWrapping;
  TEX.dot = canvasTex(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.shadow = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
}
function banner(color, sym) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 30, w, 30);
    g.strokeStyle = '#d8b060'; g.lineWidth = 4; g.strokeRect(8, 14, w - 16, h - 52);
    // spider lily emblem
    g.save(); g.translate(64, 110); g.strokeStyle = sym || '#f4e6c0'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(10, -20, 26, -30, 34, -22); g.stroke(); g.beginPath(); g.moveTo(4, -6); g.lineTo(18, -40); g.stroke(); }
    g.restore(); g.fillStyle = '#d8b060'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(i * 28, h); g.lineTo(i * 28 + 14, h - 20); g.lineTo(i * 28 + 28, h); g.fill(); }
  });
}
function heraldry(c1, c2) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.fillStyle = '#e8d080'; g.save(); g.translate(64, 80); for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.ellipse(0, -14, 6, 14, 0, 0, 7); g.fill(); } g.restore();
    g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, h - 20, w, 20); noise(g, w, h, 600, 0.1, ['#000']);
  });
}
// a soft-gradient environment so metal has something to reflect
function setupEnv(renderer, scene, top, bottom) {
  const tex = canvasTex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.5, '#d8d0c0'); gr.addColorStop(0.55, '#6a5a48'); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,210,0.9)'; g.beginPath(); g.arc(60, 30, 10, 0, 7); g.fill(); });
  tex.mapping = T.EquirectangularReflectionMapping;
  const pm = new T.PMREMGenerator(renderer); const rt = pm.fromEquirectangular(tex); pm.dispose(); tex.dispose();
  scene.environment = rt.texture; return rt;
}

// ---------------------------------------------------------------- geometry helpers
const _m = new T.Matrix4(), _a = new T.Vector3(), _b = new T.Vector3(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3();
function mk(geo, mat, p, s, r) { const o = new T.Mesh(geo, mat); if (p) o.position.set(p[0], p[1], p[2]); if (s != null) { if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(s[0], s[1], s[2]); } if (r) o.rotation.set(r[0], r[1], r[2]); o.castShadow = true; return o; }
function grp(p, r) { const g = new T.Group(); if (p) g.position.set(p[0], p[1], p[2]); if (r) g.rotation.set(r[0], r[1], r[2]); return g; }
const G = {};
function geoInit() {
  if (G.box) return;
  G.box = new T.BoxGeometry(1, 1, 1); G.sph = new T.SphereGeometry(1, 16, 12); G.sphLo = new T.SphereGeometry(1, 10, 8); G.cyl = new T.CylinderGeometry(1, 1, 1, 14); G.cone = new T.ConeGeometry(1, 1, 12); G.cone4 = new T.ConeGeometry(1, 1, 4);
  G.hemi = new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); G.tor = new T.TorusGeometry(1, 0.25, 6, 18);
}
// a limb piece built along +Y from 0 to len
function limbGeo(len, r0, r1, seg) { const g = new T.CylinderGeometry(r1, r0, len, seg || 10, 1); g.translate(0, len / 2, 0); return g; }
function capGeo(len, r) { const g = new T.CapsuleGeometry(r, Math.max(0.01, len - r * 1.2), 4, 10); g.translate(0, len / 2, 0); return g; }
// put obj at a, pointing its +Y at b, with +X along ref (orthogonalized)
function orient(obj, a, b, ref) {
  _y.subVectors(b, a); const l = _y.length(); if (l < 1e-5) return 0; _y.multiplyScalar(1 / l);
  _x.copy(ref).addScaledVector(_y, -ref.dot(_y)); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).addScaledVector(_y, -_y.x); _x.normalize();
  _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m); obj.position.copy(a); return l;
}
// blade: thin diamond-section strip along +Y, edge toward +Z, curved back by `curve`
function bladeGeo(len, w0, w1, curve, th, y0) {
  const n = 14, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = (y0 || 0) + t * len, w = i === n ? 0.001 : w0 + (w1 - w0) * t, back = -curve * t * t, tip = i === n ? 0 : 1;
    const zE = back + w * 0.5 + (i === n ? -w0 * 0.2 : 0), zS = back - w * 0.5 * tip;
    pos.push(0, y, zE, th * tip, y, back, 0, y, zS, -th * tip, y, back);
  }
  for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- cosmetics
const PALETTE = [
  { id: 'crimson', name: 'Crimson', c: 0x8e1a1e, need: 0 }, { id: 'indigo', name: 'Indigo', c: 0x23305e, need: 0 }, { id: 'ash', name: 'Ash', c: 0x55524c, need: 0 }, { id: 'pine', name: 'Pine', c: 0x2c4a2e, need: 0 },
  { id: 'ivory', name: 'Ivory', c: 0xd8cfb8, need: 1 }, { id: 'ochre', name: 'Ochre', c: 0xa8752a, need: 2 }, { id: 'plum', name: 'Plum', c: 0x5a2448, need: 3 }, { id: 'teal', name: 'Teal', c: 0x1f5c60, need: 5 },
  { id: 'black', name: 'Lacquer black', c: 0x17161a, need: 7 }, { id: 'lily', name: 'Spider-lily red', c: 0xd01e2a, need: 10 },
];
const EXTRAS = [
  { id: 'crest', name: 'Helmet crest / plume', need: 2 }, { id: 'cape', name: 'Cape', need: 4 }, { id: 'altHelm', name: 'Alternate helmet', need: 6 },
  { id: 'gold', name: 'Gold trim', need: 8 }, { id: 'ornate', name: 'Ornate weapon fittings', need: 12 },
];
const palC = (id, def) => (PALETTE.find((p) => p.id === id) || PALETTE.find((p) => p.id === def) || PALETTE[0]).c;
const DEFAULT_COS = { ronin: { p: 'crimson', s: 'black' }, knight: { p: 'indigo', s: 'ivory' }, sohei: { p: 'ivory', s: 'ochre' }, reaver: { p: 'ash', s: 'crimson' } };

// ---------------------------------------------------------------- fighter model
// armor material by tier, style varies a little per class
function tierMat(t, cls, sec) {
  if (cls === 'ronin') return t === 1 ? M(0x4a2a1c, { map: TEX.lamellar, roughness: 0.6, color: 0x6a3a26 }) : M(0x222024, { map: TEX.lamellar, roughness: 0.35, metalness: 0.4 });
  if (t === 1) return M(0x6b4428, { roughness: 0.85 });
  if (t === 2) return M(0x9aa0a8, { map: TEX.mail, metalness: 0.75, roughness: 0.45 });
  return M(0xc4c9d0, { metalness: 0.92, roughness: 0.26 });
}
function build(spec) {
  texInit(); geoInit();
  const R = window.HGSRules, cls = spec.cls, C = R.CLASSES[cls], s = C.scale;
  const cos = Object.assign({}, DEFAULT_COS[cls], spec.cos || {});
  const prim = palC(cos.p, DEFAULT_COS[cls].p), sec = palC(cos.s, DEFAULT_COS[cls].s);
  const peasant = !!spec.peasant;
  const skin = M(spec.skinTone || [0xc99a76, 0xb07850, 0xe0b090, 0x8a5a3a][(spec.id || 0) % 4], { roughness: 0.65 });
  const cloth = peasant ? M([0x6a5038, 0x5a4a3a, 0x7a6448][(spec.id || 0) % 3], { map: TEX.cloth, roughness: 0.95 }) : M(prim, { map: TEX.cloth, roughness: 0.9 });
  const cloth2 = peasant ? M(0x4a3a2a, { map: TEX.cloth, roughness: 0.95 }) : M(sec, { map: TEX.cloth, roughness: 0.9 });
  const leather = M(0x4a3020, { roughness: 0.8 }), dark = M(0x1e1c1c, { roughness: 0.7 }), gold = M(0xc8a050, { metalness: 0.9, roughness: 0.3 });
  const trim = cos.gold ? gold : M(0x6a6a70, { metalness: 0.7, roughness: 0.4 });
  const steel = spec.wTier === 0 ? M(0x8a6a50, { metalness: 0.6, roughness: 0.7 }) : M(0xd6dbe2, { metalness: 1, roughness: spec.wTier >= 3 ? 0.12 : 0.22 });
  const root = new T.Group();
  const P = {}; const armor = { head: [], torso: [], arms: [], legs: [] };
  const armorMat = {};
  const tiers = spec.armor || { head: 0, torso: 0, arms: 0, legs: 0 };
  for (const l of ['head', 'torso', 'arms', 'legs']) { const t = tiers[l] | 0; armorMat[l] = t > 0 ? tierMat(t, cls, sec).clone() : null; }
  const add = (part, mesh, loc) => { P[part].add(mesh); if (loc) armor[loc].push(mesh); return mesh; };
  // torso group: origin pelvis, +Y up the spine, +X to the fighter's left, +Z forward
  P.torso = grp(); root.add(P.torso);
  const tl = 0.56 * s;
  const torsoGeo = new T.CylinderGeometry(0.2 * s, 0.15 * s, tl * 0.78, 10, 1); torsoGeo.translate(0, tl * 0.5, 0); torsoGeo.scale(1, 1, 0.68);
  const bare = cls === 'reaver' && !(tiers.torso > 0);
  P.torso.add(mk(torsoGeo, bare ? skin : cloth));
  P.torso.add(mk(G.box, leather, [0, 0.03 * s, 0], [0.3 * s, 0.1 * s, 0.2 * s])); // belt / hips
  P.torso.add(mk(G.box, trim, [0, 0.03 * s, 0.105 * s], [0.06 * s, 0.06 * s, 0.01]));
  const shG = new T.CapsuleGeometry(0.075 * s, 0.26 * s, 4, 10); shG.rotateZ(Math.PI / 2); shG.scale(1, 1, 1.05); const shoulderBar = mk(shG, bare ? skin : cloth, [0, tl * 0.86, 0]); P.torso.add(shoulderBar);
  // skirts per class
  if (cls === 'ronin') { const g = new T.CylinderGeometry(0.17 * s, 0.32 * s, 0.6 * s, 12, 1, true); P.torso.add(mk(g, M(peasant ? 0x4a3a2a : sec, { map: TEX.cloth, side: T.DoubleSide, roughness: 0.9 }), [0, -0.28 * s, 0])); }
  if (cls === 'sohei') { const g = new T.CylinderGeometry(0.17 * s, 0.34 * s, 0.75 * s, 12, 1, true); P.torso.add(mk(g, M(peasant ? 0x5a4a3a : prim, { map: TEX.cloth, side: T.DoubleSide, roughness: 0.9 }), [0, -0.36 * s, 0])); }
  if (cls === 'knight' && !peasant) { const g = new T.CylinderGeometry(0.17 * s, 0.26 * s, 0.34 * s, 12, 1, true); P.torso.add(mk(g, M(0x8a9098, { map: TEX.mail, metalness: 0.7, roughness: 0.5, side: T.DoubleSide }), [0, -0.14 * s, 0])); }
  if (cls === 'reaver') { const g = new T.CylinderGeometry(0.17 * s, 0.24 * s, 0.3 * s, 10, 1, true); P.torso.add(mk(g, M(0x3a2a1c, { map: TEX.fur, side: T.DoubleSide }), [0, -0.12 * s, 0])); }
  // torso armor
  const tm = armorMat.torso;
  if (tm) {
    if (cls === 'knight') {
      const g = new T.SphereGeometry(0.2 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62); g.scale(1, 1.25, 0.8); g.rotateX(Math.PI); g.translate(0, tl * 0.82, 0.0);
      add('torso', mk(g, tm), 'torso');
      const tab = heraldry('#' + prim.toString(16).padStart(6, '0'), '#' + sec.toString(16).padStart(6, '0'));
      add('torso', mk(G.box, M(0xffffff, { map: tab, roughness: 0.9 }), [0, tl * 0.25, 0.115 * s], [0.3 * s, 0.62 * s, 0.015]), 'torso');
    } else if (cls === 'ronin' || cls === 'sohei') {
      if (cls === 'sohei' && tiers.torso < 3) { tm.map = TEX.lamellar; tm.needsUpdate = true; }
      add('torso', mk(new T.CylinderGeometry(0.2 * s, 0.175 * s, 0.44 * s, 12, 1).translate(0, tl * 0.52, 0).scale(1, 1, 0.74), tm), 'torso');
      for (let i = 0; i < 3; i++) add('torso', mk(G.box, tm, [(i - 1) * 0.12 * s, -0.1 * s, 0.1 * s], [0.12 * s, 0.24 * s, 0.03 * s], [0.1, 0, (i - 1) * -0.15]), 'torso');
      add('torso', mk(G.box, M(sec, {}), [0, tl * 0.3, 0.13 * s], [0.38 * s, 0.025 * s, 0.01]), 'torso');
    } else if (cls === 'reaver') {
      add('torso', mk(new T.CylinderGeometry(0.21 * s, 0.19 * s, tl * 0.8, 12, 1).translate(0, tl * 0.48, 0).scale(1, 1, 0.75), tm), 'torso');
    } else {
      add('torso', mk(G.box, tm, [0, tl * 0.55, 0.02 * s], [0.36 * s, 0.36 * s, 0.24 * s]), 'torso');
    }
  }
  if (cls === 'reaver') { // fur mantle
    const furM = M(0x9a7a58, { map: TEX.fur, roughness: 1 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; P.torso.add(mk(G.sphLo, furM, [Math.sin(a) * 0.2 * s, tl * 0.9 + Math.cos(a * 2) * 0.01, Math.cos(a) * 0.13 * s], [0.1 * s, 0.07 * s, 0.09 * s])); }
  }
  if (cls === 'sohei') { // prayer beads
    const beads = new T.Group(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; beads.add(mk(G.sphLo, M(0x3a1a0a, { roughness: 0.4 }), [Math.cos(a) * 0.17 * s, 0, Math.sin(a) * 0.14 * s], 0.022 * s)); }
    beads.position.set(0, tl * 0.72, 0.02); beads.rotation.x = 0.5; P.torso.add(beads);
    P.torso.add(mk(G.box, cloth2, [0, tl * 0.5, 0.1 * s], [0.08 * s, 0.5 * s, 0.02], [0, 0, 0.6])); // kesa sash
  }
  if (cos.cape && !peasant) {
    const capeG = new T.PlaneGeometry(0.42 * s, 0.95 * s, 1, 4); capeG.translate(0, -0.47 * s, 0);
    const pa = capeG.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, -0.04 * Math.sin(-pa.getY(i) * 3));
    P.cape = mk(capeG, M(prim, { side: T.DoubleSide, map: TEX.cloth }), [0, tl * 0.88, -0.12 * s]); P.cape.rotation.x = 0.12; P.torso.add(P.cape);
  }
  // head group: origin head center, +Y up, +Z face
  P.head = grp(); root.add(P.head);
  const hr = 0.105 * s;
  P.head.add(mk(G.sph, skin, [0, 0, 0], [hr * 0.92, hr * 1.06, hr]));
  P.head.add(mk(G.box, skin, [0, -0.015 * s, hr * 0.95], [0.025 * s, 0.035 * s, 0.03 * s])); // nose
  for (const sx of [-1, 1]) P.head.add(mk(G.sphLo, dark, [sx * 0.035 * s, 0.018 * s, hr * 0.86], 0.012 * s));
  P.head.add(mk(G.box, M(0x5a3020), [0, -0.05 * s, hr * 0.85], [0.04 * s, 0.008, 0.01]));
  const hm = armorMat.head;
  const alt = !!cos.altHelm;
  if (hm) {
    if (cls === 'knight') {
      if (!alt) { // great helm
        add('head', mk(new T.CylinderGeometry(hr * 1.12, hr * 1.18, hr * 2.3, 14), hm, [0, hr * 0.1, 0]), 'head');
        add('head', mk(G.cyl, hm, [0, hr * 1.25, 0], [hr * 1.12, 0.012, hr * 1.12]), 'head');
        add('head', mk(G.box, dark, [0, hr * 0.25, hr * 1.12], [hr * 1.7, 0.012 * s, 0.01]), 'head');
        add('head', mk(G.box, hm, [0, -hr * 0.2, hr * 1.17], [0.02 * s, hr * 1.4, 0.02 * s]), 'head');
        for (let i = 0; i < 4; i++) add('head', mk(G.box, dark, [0.04 * s, -hr * (0.3 + i * 0.15), hr * 1.15], [0.012 * s, 0.006, 0.01]), 'head');
      } else { // bascinet with pointed visor
        add('head', mk(new T.SphereGeometry(hr * 1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), hm, [0, 0.01, 0], [1, 1.15, 1]), 'head');
        add('head', mk(G.cone, hm, [0, -0.01 * s, hr * 1.15], [hr * 0.8, hr * 1.1, hr * 0.8], [Math.PI / 2, 0, 0]), 'head');
        add('head', mk(G.box, dark, [0, 0.01 * s, hr * 1.4], [hr * 1.0, 0.01, 0.04 * s]), 'head');
      }
      if (cos.crest) add('head', mk(G.sph, M(sec, {}), [0, hr * 1.55, -0.02], [0.03 * s, 0.09 * s, 0.11 * s]), 'head');
    } else if (cls === 'ronin') {
      add('head', mk(G.hemi, hm, [0, hr * 0.15, 0], [hr * 1.15, hr * 1.1, hr * 1.15]), 'head');
      add('head', mk(new T.CylinderGeometry(hr * 1.15, hr * 1.7, hr * 0.7, 14, 1, true, Math.PI * 0.75, Math.PI * 1.5), M(0x222024, { map: TEX.lamellar, roughness: 0.4, side: T.DoubleSide }), [0, -hr * 0.15, -0.01]), 'head');
      add('head', mk(G.box, M(0x5a1010), [0, -hr * 0.45, hr * 0.92], [hr * 1.3, hr * 0.55, 0.03 * s]), 'head'); // menpo
      if (!alt) add('head', mk(new T.TorusGeometry(hr * 0.9, 0.012 * s, 4, 16, Math.PI), cos.gold ? gold : M(0xc8a050, { metalness: 0.9, roughness: 0.3 }), [0, hr * 0.75, hr * 0.85], 1, [0, 0, 0]), 'head');
      else for (const sx of [-1, 1]) add('head', mk(G.cone, gold, [sx * hr * 0.6, hr * 1.2, hr * 0.5], [0.02 * s, 0.22 * s, 0.02 * s], [0.2, 0, -sx * 0.5]), 'head');
      if (cos.crest) add('head', mk(G.sph, M(sec, {}), [0, hr * 1.3, -0.02], [0.02 * s, 0.05 * s, 0.07 * s]), 'head');
    } else if (cls === 'sohei') {
      // jingasa (conical hat)
      add('head', mk(G.cone, alt ? M(0x2a2a2a, { roughness: 0.5, metalness: 0.4 }) : hm, [0, hr * 1.0, 0], [hr * 2.7, hr * 0.9, hr * 2.7]), 'head');
      if (cos.crest) add('head', mk(G.sph, gold, [0, hr * 1.5, 0], 0.025 * s), 'head');
    } else {
      // reaver: spangenhelm with horns
      add('head', mk(new T.ConeGeometry(hr * 1.15, hr * 1.6, 8, 1, true), hm, [0, hr * 0.75, 0]), 'head');
      add('head', mk(G.cyl, trim, [0, hr * 0.05, 0], [hr * 1.16, 0.03 * s, hr * 1.16]), 'head');
      add('head', mk(G.box, hm, [0, -hr * 0.25, hr * 1.12], [0.025 * s, hr * 0.9, 0.02]), 'head');
      if (!alt) for (const sx of [-1, 1]) { const h = grp([sx * hr * 1.0, hr * 0.4, 0], [0, 0, -sx * 1.0]); h.add(mk(G.cone, M(0xd8ccb0, { roughness: 0.5 }), [0, 0.1 * s, 0], [0.03 * s, 0.22 * s, 0.03 * s])); P.head.add(h); armor.head.push(h); }
      else add('head', mk(G.box, hm, [0, -hr * 0.4, hr * 0.95], [hr * 1.6, hr * 0.8, 0.02 * s]), 'head');
      if (cos.crest) add('head', mk(G.cone, M(sec, {}), [0, hr * 1.7, -0.02], [0.03 * s, 0.14 * s, 0.03 * s]), 'head');
    }
  } else {
    // no helmet: hair, hood or bandana
    if (cls === 'sohei' && !peasant) { P.head.add(mk(G.sph, M(prim, { map: TEX.cloth }), [0, 0.01, -0.01], [hr * 1.12, hr * 1.12, hr * 1.12])); P.head.add(mk(G.box, M(prim, { map: TEX.cloth }), [0, -hr * 0.55, hr * 0.7], [hr * 1.7, hr * 0.7, hr * 0.6])); }
    else if (peasant && (spec.id || 0) % 2) P.head.add(mk(G.cone, M(0xc8a860, { roughness: 1 }), [0, hr * 0.85, 0], [hr * 2.4, hr * 0.7, hr * 2.4]));
    else { P.head.add(mk(G.hemi, M(0x1a120c, { roughness: 0.9 }), [0, hr * 0.12, -0.01], [hr * 1.02, hr * 1.0, hr * 1.05])); if (cls === 'ronin') P.head.add(mk(G.box, M(0x1a120c), [0, hr * 1.05, -hr * 0.3], [0.03 * s, 0.03 * s, 0.1 * s])); }
  }
  // limbs
  const lim = (name, a, b, r0, r1, mat) => { P[name] = grp(); root.add(P[name]); const l = lenOf(a, b) * s; P[name].add(mk(capGeo(l, (r0 + r1) / 2 * s), mat)); P[name].userData.len = l; };
  const RG = window.HGSRag, RP = RG.P, REST = RG.REST;
  const lenOf = (a, b) => Math.hypot(REST[a][0] - REST[b][0], REST[a][1] - REST[b][1], REST[a][2] - REST[b][2]);
  const armBare = cls === 'reaver';
  const sleeve = armBare ? skin : cloth, legC = cls === 'knight' && !peasant ? M(0x50545c, { map: TEX.mail, metalness: 0.6, roughness: 0.5 }) : cls === 'reaver' ? M(0x3a3028, { map: TEX.cloth }) : cls === 'sohei' ? (peasant ? cloth2 : M(prim, { map: TEX.cloth, roughness: 0.9 })) : cloth2;
  for (const sd of ['L', 'R']) {
    lim('ua' + sd, RP['SH' + sd], RP['ELB' + sd], 0.055, 0.048, sleeve);
    lim('fa' + sd, RP['ELB' + sd], RP['HAND' + sd], 0.047, 0.038, armBare ? skin : sleeve);
    lim('th' + sd, RP['HIP' + sd], RP['KNEE' + sd], 0.075, 0.06, legC);
    lim('sh' + sd, RP['KNEE' + sd], RP['FOOT' + sd], 0.058, 0.045, legC);
    P['hand' + sd] = grp(); root.add(P['hand' + sd]); P['hand' + sd].add(mk(G.box, cls === 'knight' && tiers.arms >= 2 ? (armorMat.arms || leather) : leather, [0, 0.03 * s, 0], [0.075 * s, 0.09 * s, 0.07 * s]));
    P['foot' + sd] = grp(); root.add(P['foot' + sd]); P['foot' + sd].add(mk(G.box, cls === 'ronin' || cls === 'sohei' ? M(0x2a2420) : leather, [0, 0.0, 0.05 * s], [0.095 * s, 0.075 * s, 0.25 * s]));
    const am = armorMat.arms, lm = armorMat.legs, sg = sd === 'L' ? 1 : -1;
    const ual = P['ua' + sd].userData.len, fal = P['fa' + sd].userData.len, thl = P['th' + sd].userData.len, shl = P['sh' + sd].userData.len;
    if (am) {
      if (cls === 'ronin') add('ua' + sd, mk(G.box, am, [sg * 0.03 * s, ual * 0.35, 0], [0.025 * s, ual * 0.75, 0.15 * s], [0, 0, sg * 0.2]), 'arms'); // sode plates
      else if (cls === 'knight') add('ua' + sd, mk(G.hemi, am, [sg * 0.01, ual * 0.08, 0], [0.09 * s, 0.11 * s, 0.09 * s], [0, 0, sg * 0.4]), 'arms');
      else add('ua' + sd, mk(G.cyl, am, [0, ual * 0.3, 0], [0.06 * s, ual * 0.4, 0.06 * s]), 'arms');
      add('fa' + sd, mk(new T.CylinderGeometry(0.052 * s, 0.044 * s, fal * 0.7, 10), am, [0, fal * 0.5, 0]), 'arms');
    }
    if (lm) {
      add('sh' + sd, mk(new T.CylinderGeometry(0.06 * s, 0.05 * s, shl * 0.62, 10), lm, [0, shl * 0.45, 0.005]), 'legs');
      add('sh' + sd, mk(G.sphLo, lm, [0, shl * 0.97, 0.025 * s], [0.06 * s, 0.05 * s, 0.05 * s]), 'legs');
      if (cls !== 'sohei') add('th' + sd, mk(new T.CylinderGeometry(0.075 * s, 0.068 * s, thl * 0.5, 10), lm, [0, thl * 0.45, 0.01]), 'legs');
    }
    if (cls === 'sohei' && !peasant) P['sh' + sd].add(mk(new T.CylinderGeometry(0.05 * s, 0.048 * s, shl * 0.3, 8), M(0xe8e0d0, { map: TEX.cloth }), [0, shl * 0.25, 0])); // leg wraps
  }
  P.neck = grp(); root.add(P.neck); P.neck.add(mk(capGeo(0.17 * s, 0.045 * s), bare ? skin : skin));
  // weapon
  P.weapon = grp(); root.add(P.weapon);
  buildWeapon(P.weapon, cls, C, steel, cos.ornate ? gold : trim, peasant, spec.wTier);
  // team marker ring (brawl / online)
  if (spec.ring != null) { const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 32), new T.MeshBasicMaterial({ color: spec.ring, transparent: true, opacity: 0.55, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; ring.renderOrder = 2; root.add(ring); P.ring = ring; }
  const blob = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; root.add(blob); P.blob = blob;
  root.traverse((o) => { if (o.isMesh && o !== blob && o !== P.ring) o.castShadow = true; });
  return { root, P, armor, armorMat, cls, s, dentSeen: { head: 1, torso: 1, arms: 1, legs: 1 } };
}
function buildWeapon(W, cls, C, steel, fit, peasant, wTier) {
  const L = C.wLen, wood = M(0x4a2e18, { roughness: 0.7 }), lac = M(0x1c1010, { roughness: 0.35 });
  if (cls === 'ronin') {
    W.add(mk(new T.CylinderGeometry(0.017, 0.017, 0.27, 8), M(0xffffff, { map: TEX.wrap, roughness: 0.8 }), [0, -0.1, 0]));
    W.add(mk(G.cyl, fit, [0, 0.03, 0], [0.045, 0.012, 0.045]));
    W.add(mk(G.cyl, fit, [0, -0.24, 0], [0.019, 0.02, 0.019]));
    W.add(mk(bladeGeo(L - 0.05, 0.032, 0.026, 0.05, 0.006, 0.045), steel));
  } else if (cls === 'knight') {
    W.add(mk(G.cyl, leather(), [0, -0.1, 0], [0.018, 0.22, 0.018]));
    W.add(mk(G.sph, fit, [0, -0.24, 0], [0.032, 0.032, 0.032]));
    W.add(mk(G.box, fit, [0, 0.02, 0], [0.02, 0.025, 0.26]));
    W.add(mk(bladeGeo(L - 0.04, 0.05, 0.022, 0, 0.007, 0.035), steel));
  } else if (cls === 'sohei') {
    if (peasant) { // farm spear
      W.add(mk(G.cyl, M(0x6a4a2a), [0, (L - 0.3 - C.butt) / 2, 0], [0.02, L - 0.3 + C.butt, 0.02]));
      W.add(mk(G.cone4, steel, [0, L - 0.15, 0], [0.03, 0.3, 0.01]));
    } else {
      W.add(mk(G.cyl, lac, [0, (L - 0.48 - C.butt) / 2, 0], [0.019, L - 0.48 + C.butt, 0.019]));
      W.add(mk(G.cyl, fit, [0, -C.butt, 0], [0.022, 0.05, 0.022]));
      W.add(mk(G.cyl, fit, [0, L - 0.5, 0], [0.024, 0.05, 0.024]));
      W.add(mk(bladeGeo(0.5, 0.05, 0.04, 0.09, 0.006, L - 0.5), steel));
    }
  } else {
    W.add(mk(G.cyl, wood, [0, (L - 0.1 - C.butt) / 2, 0], [0.022, L - 0.1 + C.butt, 0.022]));
    for (let i = 0; i < 3; i++) W.add(mk(G.cyl, leather(), [0, -0.12 + i * 0.12, 0], [0.025, 0.05, 0.025]));
    if (peasant) { // woodcutter's axe
      W.add(mk(G.box, steel, [0, L - 0.08, 0.07], [0.03, 0.16, 0.16]));
    } else {
      const hy = L - 0.06;
      W.add(mk(G.box, M(0x5a5e66, { metalness: 0.85, roughness: 0.4 }), [0, hy, 0], [0.13, 0.15, 0.27]));
      W.add(mk(G.box, fit, [0, hy, 0], [0.14, 0.03, 0.28]));
      W.add(mk(G.cone4, M(0x5a5e66, { metalness: 0.85, roughness: 0.4 }), [0, hy, -0.2], [0.05, 0.16, 0.05], [-Math.PI / 2, 0, 0]));
      W.add(mk(G.cone4, M(0x5a5e66, { metalness: 0.85, roughness: 0.4 }), [0, hy + 0.12, 0], [0.035, 0.12, 0.035]));
    }
  }
}
const leather = () => M(0x4a3020, { roughness: 0.8 });
// ---------------------------------------------------------------- pose the model from the ragdoll points
const V = () => new T.Vector3();
const pv = Array.from({ length: 17 }, V), tA = V(), tB = V(), tL = V(), tU = V(), tF = V();
function pose(FM, rd) {
  const p = rd.p; for (let i = 0; i < 17; i++) pv[i].set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  const P = FM.P;
  // torso basis
  tU.subVectors(pv[2], pv[0]).normalize(); tL.subVectors(pv[4], pv[7]); tL.addScaledVector(tU, -tL.dot(tU)).normalize(); tF.crossVectors(tL, tU);
  _m.makeBasis(tL, tU, tF); P.torso.quaternion.setFromRotationMatrix(_m); P.torso.position.copy(pv[0]);
  // head: up from neck to head, forward from torso
  tA.subVectors(pv[3], pv[2]).normalize(); _x.copy(tL).addScaledVector(tA, -tL.dot(tA)).normalize(); _z.crossVectors(_x, tA); _m.makeBasis(_x, tA, _z); P.head.quaternion.setFromRotationMatrix(_m); P.head.position.copy(pv[3]);
  orient(P.neck, pv[1].clone().lerp(pv[2], 0.4), pv[3], tL);
  const seg = (name, a, b) => orient(P[name], pv[a], pv[b], tL);
  seg('uaL', 4, 5); seg('faL', 5, 6); seg('uaR', 7, 8); seg('faR', 8, 9); seg('thL', 10, 11); seg('shL', 11, 12); seg('thR', 13, 14); seg('shR', 14, 15);
  orient(P.handL, pv[6], tA.subVectors(pv[6], pv[5]).add(pv[6]), tL); orient(P.handR, pv[9], tB.subVectors(pv[9], pv[8]).add(pv[9]), tL);
  // feet: flat, pointing where the torso faces
  _z.set(tF.x, 0, tF.z).normalize(); _y.set(0, 1, 0); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z);
  P.footL.quaternion.setFromRotationMatrix(_m); P.footR.quaternion.setFromRotationMatrix(_m); P.footL.position.copy(pv[12]); P.footR.position.copy(pv[15]);
  P.footL.position.y = Math.max(0.035, pv[12].y - 0.01); P.footR.position.y = Math.max(0.035, pv[15].y - 0.01);
  // weapon: grip at the right hand, pointing at the tip
  orient(P.weapon, pv[9], pv[16], tL);
  P.blob.position.set(pv[0].x, 0.012, pv[0].z); if (P.ring) P.ring.position.set(pv[0].x, 0.015, pv[0].z);
  const h = Math.max(0, pv[0].y); P.blob.material.opacity = Math.max(0.15, 1 - h * 0.3);
  if (P.cape) P.cape.rotation.x = 0.12 + Math.min(0.9, rd.tipSpeed * 0.0) + 0.1 * Math.sin(performance.now() * 0.002);
}
// armor state from the sim: dents darken and twist pieces, broken ones fly off (caller spawns debris from the returned meshes)
function syncArmor(FM, armorState) {
  const off = [];
  for (const l of ['head', 'torso', 'arms', 'legs']) {
    const a = armorState[l], mat = FM.armorMat[l]; if (!mat) continue;
    if (a.tier <= 0 || a.int <= 0) { for (const m of FM.armor[l]) if (m.visible) { m.visible = false; off.push(m); } continue; }
    if (a.int < FM.dentSeen[l] - 0.05) {
      FM.dentSeen[l] = a.int; if (!mat.userData.base) mat.userData.base = mat.color.clone();
      mat.color.copy(mat.userData.base).multiplyScalar(0.55 + 0.45 * a.int); mat.roughness = Math.min(0.9, mat.roughness + 0.06);
      for (const m of FM.armor[l]) { m.rotation.z += (Math.random() - 0.5) * 0.12 * (1 - a.int); m.rotation.x += (Math.random() - 0.5) * 0.08 * (1 - a.int); }
    }
  }
  return off;
}

// ---------------------------------------------------------------- arenas
function sky(scene, top, mid, bot) {
  const g = new T.SphereGeometry(160, 24, 12); const col = []; const pa = g.attributes.position;
  const ct = new T.Color(top), cm = new T.Color(mid), cb = new T.Color(bot), c = new T.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 160; if (y > 0.05) c.copy(cm).lerp(ct, Math.min(1, (y - 0.05) * 2.2)); else c.copy(cm).lerp(cb, Math.min(1, -y * 3 + 0.15)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; scene.add(m); return m;
}
function torch(group, x, y, z, lights) {
  group.add(mk(G.cyl, M(0x3a2a1a), [x, y - 0.25, z], [0.04, 0.5, 0.04]));
  group.add(mk(G.cyl, M(0x2a2a2a, { metalness: 0.6 }), [x, y, z], [0.09, 0.12, 0.09]));
  const fl = new T.Sprite(new T.SpriteMaterial({ map: TEX.dot, color: 0xffa040, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); fl.position.set(x, y + 0.18, z); fl.scale.set(0.45, 0.6, 1); group.add(fl);
  const fl2 = new T.Sprite(new T.SpriteMaterial({ map: TEX.dot, color: 0xffe0a0, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); fl2.position.set(x, y + 0.12, z); fl2.scale.set(0.2, 0.3, 1); group.add(fl2);
  if (lights) { const l = new T.PointLight(0xff9040, 6, 9, 1.6); l.position.set(x, y + 0.3, z); group.add(l); lights.push({ l, fl, base: 6, ph: Math.random() * 10 }); }
  else lightsNo.push({ fl, ph: Math.random() * 10 });
}
const lightsNo = [];
function instanced(geo, mat, list, cast) {
  const im = new T.InstancedMesh(geo, mat, list.length); const o = new T.Object3D();
  list.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(t[3] || 0, t[4] || 0, t[5] || 0); o.scale.set(t[6] || 1, t[7] || 1, t[8] || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (t[9] != null) im.setColorAt(i, new T.Color(t[9])); });
  im.castShadow = !!cast; im.receiveShadow = true; return im;
}
function buildArena(id, scene, renderer) {
  texInit(); geoInit(); seed = 7;
  const A = window.HGSSim.ARENAS[id];
  const g = new T.Group(); scene.add(g);
  const lights = [];
  let env;
  const hemi = new T.HemisphereLight(0xcfd8ff, 0x3a3024, 0.9); g.add(hemi);
  const sun = new T.DirectionalLight(0xfff0dd, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  g.add(sun); g.add(sun.target);
  if (id === 'courtyard') {
    sun.position.set(-12, 22, -8); scene.fog = new T.Fog(0x8a8478, 30, 120); sky(g, 0x5d7290, 0xc8b8a0, 0x403830);
    env = setupEnv(renderer, scene, '#7088a8', '#3a342c');
    const fl = mk(new T.PlaneGeometry(20, 20), M(0xffffff, { map: TEX.flag, roughness: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.castShadow = false; g.add(fl);
    const wallM = M(0xffffff, { map: TEX.wall, roughness: 0.95 });
    const wall = (x, z, w, d, h) => { const m = mk(G.box, wallM, [x, h / 2, z], [w, h, d]); m.receiveShadow = true; g.add(m); for (let i = 0; i < Math.max(w, d) / 1.2; i++) { const t = -Math.max(w, d) / 2 + 0.6 + i * 1.2; g.add(mk(G.box, wallM, [x + (w > d ? t : 0), h + 0.35, z + (w > d ? 0 : t)], [w > d ? 0.7 : w, 0.7, w > d ? d : 0.7])); } };
    wall(0, -10.6, 22.4, 1.2, 5); wall(-10.6, 0, 1.2, 20, 5);
    wall(10.6, -6.5, 1.2, 7, 5); wall(10.6, 6.5, 1.2, 7, 5);
    // north: broken battlement, drop beyond
    wall(-8, 10.6, 6, 1.2, 3.2); wall(8, 10.6, 6, 1.2, 3.2);
    for (let i = 0; i < 9; i++) g.add(mk(G.box, wallM, [-4.6 + i * 1.15 + rnd() * 0.3, 0.12 + rnd() * 0.1, 10.15 + rnd() * 0.2], [0.5 + rnd() * 0.5, 0.25 + rnd() * 0.15, 0.4], [rnd() * 0.3, rnd(), 0]));
    const cliff = mk(G.box, M(0x3a342c, { map: TEX.wall }), [0, -10, 10.5 + 0.5], [10.6, 20, 1]); g.add(cliff);
    const below = mk(new T.PlaneGeometry(300, 200), M(0x4a5a3a, { roughness: 1 }), [0, -38, 100]); below.rotation.x = -Math.PI / 2; g.add(below);
    for (let i = 0; i < 14; i++) { const x = -90 + i * 14 + rnd() * 8; g.add(mk(G.cone, M(0x55606a, { roughness: 1 }), [x, -38 + 14, 120 + rnd() * 30], [14 + rnd() * 12, 30 + rnd() * 30, 14])); }
    for (let i = 0; i < 40; i++) g.add(mk(G.cone, M(0x2e4a2a), [-60 + rnd() * 120, -36, 30 + rnd() * 50], [1.5, 4 + rnd() * 3, 1.5]));
    // spiked portcullis on the east
    const iron = M(0x2a2a2e, { metalness: 0.8, roughness: 0.5 });
    for (let i = 0; i < 9; i++) g.add(mk(G.box, iron, [10.25, 1.8, -3 + i * 0.75], [0.08, 3.6, 0.08]));
    for (let j = 0; j < 5; j++) g.add(mk(G.box, iron, [10.25, 0.3 + j * 0.8, 0], [0.08, 0.08, 6.2]));
    const spikes = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) spikes.push([9.95, 0.5 + j * 0.5, -3 + i * 0.75, 0, 0, Math.PI / 2, 0.05, 0.55, 0.05]);
    g.add(instanced(G.cone4, M(0x8a8a90, { metalness: 0.9, roughness: 0.3 }), spikes, true));
    g.add(mk(G.box, wallM, [10.6, 4.2, 0], [1.2, 1.6, 6.4]));
    // banners, torches, props
    for (const [x, z, ry] of [[-4, -9.95, 0], [4, -9.95, 0], [-9.95, -4, Math.PI / 2], [-9.95, 4, Math.PI / 2]]) { const b = mk(new T.PlaneGeometry(1.2, 2.6), M(0xffffff, { map: banner('#7a1418'), side: T.DoubleSide, roughness: 0.9 }), [x, 3.0, z], 1, [0, ry, 0]); g.add(b); }
    torch(g, -9.9, 2.2, -8, lights); torch(g, 9.9, 2.2, 8, lights); torch(g, -9.9, 2.2, 8, null); torch(g, 9.9, 2.2, -8, null); torch(g, 0, 2.2, -9.9, null);
    for (const [x, z] of [[-9.2, -9.2], [9.2, -9.2]]) { g.add(mk(G.cyl, M(0x6a4a2a, { roughness: 0.8 }), [x, 0.45, z], [0.35, 0.9, 0.35])); g.add(mk(G.cyl, M(0x3a3a3a, { metalness: 0.6 }), [x, 0.75, z], [0.36, 0.05, 0.36])); }
    g.add(mk(G.box, M(0xc8a860, { roughness: 1 }), [-9.3, 0.35, 9.0], [1.0, 0.7, 0.8], [0, 0.3, 0]));
  } else if (id === 'dojo') {
    sun.position.set(10, 20, -14); sun.intensity = 1.6; scene.fog = new T.Fog(0xb8c0b0, 25, 110); sky(g, 0x7a9ab8, 0xe8dcc8, 0xa8b0a0);
    env = setupEnv(renderer, scene, '#a0b8d0', '#4a3a28');
    hemi.intensity = 1.1;
    const fl = mk(new T.PlaneGeometry(18, 14), M(0xffffff, { map: TEX.planks, roughness: 0.55 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.castShadow = false; g.add(fl);
    const wood = M(0x3a2414, { roughness: 0.6 }), shojiM = M(0xffffff, { map: TEX.shoji, roughness: 0.9, side: T.DoubleSide, emissive: 0x302820 });
    g.add(mk(G.box, wood, [0, -1.53, 0], [18.4, 3, 14.2])); // platform
    // north wall: shoji panels + scroll alcove; west wall: shoji
    for (let i = 0; i < 9; i++) { const p = mk(new T.PlaneGeometry(2, 3), shojiM, [-8 + i * 2, 1.5, 7.2]); p.rotation.y = Math.PI; g.add(p); }
    for (let i = 0; i < 7; i++) { const p = mk(new T.PlaneGeometry(2, 3), shojiM, [-9.2, 1.5, -6 + i * 2]); p.rotation.y = Math.PI / 2; g.add(p); }
    g.add(mk(G.box, M(0xe8e0c8), [0, 1.8, 7.12], [1.0, 1.8, 0.02])); g.add(mk(G.box, M(0x1a1010), [0, 1.9, 7.1], [0.12, 1.2, 0.01]));
    // east wall: dark wood with a bamboo spike rack
    g.add(mk(G.box, wood, [9.25, 1.5, -4.75], [0.3, 3, 4.5])); g.add(mk(G.box, wood, [9.25, 1.5, 4.75], [0.3, 3, 4.5])); g.add(mk(G.box, wood, [9.35, 1.5, 0], [0.2, 3, 5]));
    const bam = M(0xffffff, { map: TEX.bamboo, roughness: 0.6 });
    const stakes = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) stakes.push([9.0, 0.45 + j * 0.55, -2.4 + i * 0.43, 0, 0, Math.PI / 2 + 0.25, 0.035, 0.9, 0.035]);
    g.add(instanced(G.cone, bam, stakes, true));
    for (let j = 0; j < 3; j++) g.add(mk(G.box, wood, [9.2, 0.45 + j * 0.55, 0], [0.12, 0.1, 5.2]));
    // posts, roof beams, lanterns
    for (const [x, z] of [[-9.1, -7.0], [9.1, -7.0], [-9.1, 7.1], [9.1, 7.1], [-3, -7], [3, -7], [-3, 7.1], [3, 7.1], [-6.2, -7], [6.2, -7]]) g.add(mk(G.box, wood, [x, 2.2, z], [0.28, 4.4, 0.28]));
    for (let i = 0; i < 6; i++) g.add(mk(G.box, wood, [0, 4.4, -7 + i * 2.82], [18.6, 0.22, 0.22]));
    g.add(mk(G.box, M(0x2a2422, { roughness: 0.7 }), [0, 5.0, 0], [20, 0.2, 16], [0, 0, 0]));
    for (const [x, z] of [[-5, -5.5], [5, -5.5], [-5, 5.5], [5, 5.5]]) {
      g.add(mk(G.cyl, M(0x111111), [x, 4.1, z], [0.01, 0.6, 0.01]));
      g.add(mk(G.sph, M(0xc83020, { emissive: 0xff5020, emissiveIntensity: 0.8 }), [x, 3.6, z], [0.28, 0.38, 0.28]));
      const l = new T.PointLight(0xffa060, 4, 10, 1.6); l.position.set(x, 3.4, z); g.add(l); lights.push({ l, base: 4, ph: rnd() * 10 });
    }
    // veranda edge and the gorge to the south
    g.add(mk(G.box, wood, [-7.6, 0.35, -7.0], [3.2, 0.7, 0.3])); g.add(mk(G.box, wood, [7.6, 0.35, -7.0], [3.2, 0.7, 0.3]));
    const gorge = mk(new T.PlaneGeometry(300, 200), M(0x40583a, { roughness: 1 }), [0, -45, -100]); gorge.rotation.x = -Math.PI / 2; g.add(gorge);
    const cliffM = M(0x5a5048, { roughness: 1 });
    g.add(mk(G.box, cliffM, [0, -24, -2], [26, 42, 20]));
    for (let i = 0; i < 12; i++) g.add(mk(G.cone, M(0x6a7a8a, { roughness: 1 }), [-100 + i * 18 + rnd() * 8, -45 + 22, -150 - rnd() * 30], [18 + rnd() * 10, 45 + rnd() * 30, 18]));
    // bamboo groves
    const stems = []; for (let i = 0; i < 160; i++) { const a = rnd() * Math.PI * 2, r = 13 + rnd() * 14; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < -9) continue; stems.push([x, 3.5, z, rnd() * 0.06, 0, rnd() * 0.06, 0.08 + rnd() * 0.04, 7 + rnd() * 3, 0.08]); }
    g.add(instanced(G.cyl, bam, stems, false));
    const leaves = stems.map((s) => [s[0] + rnd() - 0.5, s[7] - 1 + rnd(), s[2] + rnd() - 0.5, 0, rnd() * 3, 0, 0.8 + rnd(), 0.6, 0.8 + rnd(), 0x4a7a2a]); g.add(instanced(G.sphLo, M(0x5a8a30, { roughness: 0.9 }), leaves, false));
    for (let i = 0; i < 60; i++) { const x = -9 + rnd() * 18; const lily = mk(G.cone4, M(0xd01e2a, { emissive: 0x400000 }), [x, 0.12, 7.6 + rnd() * 0.8], [0.06, 0.2, 0.06], [0, rnd(), 0]); g.add(lily); }
  } else {
    sun.position.set(-8, 18, 10); sun.intensity = 1.2; scene.fog = new T.Fog(0x5a5850, 20, 90); sky(g, 0x4a5058, 0x8a8478, 0x3a3428);
    env = setupEnv(renderer, scene, '#606870', '#2a2420');
    hemi.intensity = 0.8;
    const fl = mk(new T.CircleGeometry(10.8, 48), M(0xffffff, { map: TEX.mud, roughness: 0.75, metalness: 0.05 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.castShadow = false; g.add(fl);
    const outer = mk(new T.RingGeometry(10.8, 40, 48), M(0x4a4030, { roughness: 1 })); outer.rotation.x = -Math.PI / 2; outer.position.y = 2.6; g.add(outer);
    const logs = [], stakes = [];
    const A2 = window.HGSSim.ARENAS.pit;
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2, r = 10.45; const h = 2.6 + rnd() * 0.4;
      logs.push([Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, 0, 0, 0.17, h, 0.17]);
      let spike = false; for (const hz of A2.hazards) if (a >= hz.a0 && a <= hz.a1) spike = true;
      if (spike && i % 1 === 0) for (let j = 0; j < 3; j++) { const rr = 10.05; const yy = 0.45 + j * 0.55; stakes.push([Math.cos(a) * rr, yy, Math.sin(a) * rr, 0, -a, Math.PI / 2 + 0.2, 0.05, 0.8, 0.05]); }
    }
    g.add(instanced(G.cyl, M(0x5a4028, { roughness: 0.9 }), logs, true));
    g.add(instanced(G.cone4, M(0x9a7a50, { roughness: 0.7 }), logs.map((l) => [l[0], l[7] + 0.15, l[2], 0, 0, 0, 0.17, 0.3, 0.17]), false));
    g.add(instanced(G.cone, M(0x8a6a48, { roughness: 0.8 }), stakes, true));
    // blood on the stakes
    g.add(instanced(G.sphLo, M(0x5a0a0a, { roughness: 0.4 }), stakes.filter((x, i) => i % 4 === 0).map((s) => [s[0] * 0.98, s[1], s[2] * 0.98, 0, 0, 0, 0.08, 0.04, 0.08]), false));
    // crowd on the stands
    const crowd = []; const heads = [];
    for (let i = 0; i < 140; i++) { const a = rnd() * Math.PI * 2, r = 11.6 + rnd() * 3.5; const y = 2.6 + (r - 11.6) * 0.5; const c = [0x6a4a3a, 0x4a5a6a, 0x7a6a4a, 0x5a3a3a, 0x3a4a3a][(rnd() * 5) | 0]; crowd.push([Math.cos(a) * r, y + 0.55, Math.sin(a) * r, 0, -a, 0, 0.45, 1.1, 0.3, c]); heads.push([Math.cos(a) * r, y + 1.25, Math.sin(a) * r, 0, 0, 0, 0.13, 0.15, 0.13, 0xb08060]); }
    g.add(instanced(G.box, M(0xffffff, { roughness: 1 }), crowd, false)); g.add(instanced(G.sphLo, M(0xffffff, { roughness: 1 }), heads, false));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; torch(g, Math.cos(a) * 11.2, 3.6, Math.sin(a) * 11.2, i % 2 ? lights : null); g.add(mk(G.cyl, M(0x3a2a1a), [Math.cos(a) * 11.2, 2.6, Math.sin(a) * 11.2], [0.06, 2, 0.06])); }
  }
  // only walls, spikes and stakes throw shadows; roofs, floors and far scenery don't
  g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && (id !== 'courtyard' || o.position.y > 4.5 || o.position.y < -1)) o.castShadow = false; if (o.isMesh) o.receiveShadow = true; });
  return { group: g, lights, env, sun, id };
}
function animateArena(AR, t) {
  for (const L of AR.lights) { const f = 0.85 + 0.15 * Math.sin(t * 9 + L.ph) + 0.08 * Math.sin(t * 23 + L.ph * 2); L.l.intensity = L.base * f; if (L.fl) L.fl.scale.set(0.45 * f, 0.6 * f, 1); }
}

// ---------------------------------------------------------------- effects
function FX(scene) {
  texInit(); geoInit();
  const mkSys = (n, blend, size) => {
    const geo = new T.BufferGeometry(); const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({ size, map: TEX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: blend, sizeAttenuation: true });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    return { n, pos, col, geo, pts, v: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), c0: new Float32Array(n * 3), grav: new Float32Array(n), i: 0, drag: new Float32Array(n) };
  };
  const sparks = mkSys(400, T.AdditiveBlending, 0.07), blood = mkSys(500, T.NormalBlending, 0.06), dust = mkSys(300, T.NormalBlending, 0.5);
  const decals = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: TEX.blood, transparent: true, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), 180);
  decals.count = 0; decals.frustumCulled = false; decals.renderOrder = 1; scene.add(decals); let dIdx = 0;
  const debris = [];
  function emit(S, x, y, z, vx, vy, vz, life, r, g, b, grav, drag) {
    const i = S.i; S.i = (S.i + 1) % S.n;
    S.pos[i * 3] = x; S.pos[i * 3 + 1] = y; S.pos[i * 3 + 2] = z; S.v[i * 3] = vx; S.v[i * 3 + 1] = vy; S.v[i * 3 + 2] = vz; S.life[i] = life; S.max[i] = life; S.c0[i * 3] = r; S.c0[i * 3 + 1] = g; S.c0[i * 3 + 2] = b; S.grav[i] = grav; S.drag[i] = drag || 0;
  }
  const rs = () => Math.random() - 0.5;
  const api = {
    blood: true,
    sparks(x, y, z, n, big) { for (let k = 0; k < n; k++) { const s = (big ? 6 : 4) * (0.4 + Math.random()); emit(sparks, x, y, z, rs() * s, Math.random() * s * 0.8, rs() * s, 0.25 + Math.random() * 0.35, 1, 0.75 + Math.random() * 0.25, 0.35, 9, 1); } },
    bloodSpray(x, y, z, dx, dz, n) {
      if (!api.blood) { for (let k = 0; k < n / 3; k++) emit(dust, x, y, z, rs() * 0.8, Math.random() * 0.5, rs() * 0.8, 0.5, 0.6, 0.58, 0.5, 0, 2); return; }
      for (let k = 0; k < n; k++) { const s = 1.5 + Math.random() * 3; emit(blood, x, y, z, dx * s + rs() * 2, Math.random() * 2.5, dz * s + rs() * 2, 0.6 + Math.random() * 0.6, 0.45 + Math.random() * 0.15, 0.02, 0.03, 9.8, 0.5); }
    },
    drip(x, y, z) { if (!api.blood) return; emit(blood, x + rs() * 0.1, y, z + rs() * 0.1, rs() * 0.3, -0.5, rs() * 0.3, 0.8, 0.4, 0.02, 0.02, 9.8, 0); if (Math.random() < 0.35) api.decal(x + rs() * 0.3, z + rs() * 0.3, 0.12 + Math.random() * 0.12); },
    dust(x, z, n, s) { for (let k = 0; k < n; k++) { const sp = (s || 1) * (0.5 + Math.random()); emit(dust, x + rs() * 0.4, 0.1, z + rs() * 0.4, rs() * sp * 2, Math.random() * sp * 0.6, rs() * sp * 2, 0.8 + Math.random() * 0.6, 0.55, 0.5, 0.42, -0.2, 2.5); } },
    decal(x, z, size) {
      if (!api.blood) return; const o = new T.Object3D(); o.position.set(x, 0.012 + (dIdx % 20) * 0.0004, z); o.rotation.y = Math.random() * 6.28; o.scale.set(size, 1, size); o.updateMatrix();
      decals.setMatrixAt(dIdx % 180, o.matrix); dIdx++; decals.count = Math.min(180, dIdx); decals.instanceMatrix.needsUpdate = true;
    },
    debris(meshes, vx, vz) {
      for (const m of meshes) {
        const c = m.clone(); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
        scene.add(c); const l = Math.hypot(vx, vz) || 1; debris.push({ o: c, v: new T.Vector3(vx / l * (2 + Math.random() * 2), 2.5 + Math.random() * 2, vz / l * (2 + Math.random() * 2)), w: new T.Vector3(rs() * 12, rs() * 12, rs() * 12), t: 0 });
      }
    },
    clear() { for (const S of [sparks, blood, dust]) { S.life.fill(0); } decals.count = 0; dIdx = 0; for (const d of debris) scene.remove(d.o); debris.length = 0; },
    update(dt) {
      for (const S of [sparks, blood, dust]) {
        for (let i = 0; i < S.n; i++) {
          const j = i * 3;
          if (S.life[i] <= 0) { S.pos[j + 1] = -999; continue; }
          S.life[i] -= dt; const k = Math.max(0, S.life[i] / S.max[i]);
          S.v[j + 1] -= S.grav[i] * dt; const dr = Math.max(0, 1 - S.drag[i] * dt); S.v[j] *= dr; S.v[j + 1] *= dr; S.v[j + 2] *= dr;
          S.pos[j] += S.v[j] * dt; S.pos[j + 1] += S.v[j + 1] * dt; S.pos[j + 2] += S.v[j + 2] * dt;
          if (S.pos[j + 1] < 0.01) { S.pos[j + 1] = 0.01; if (S === blood) { if (Math.random() < 0.15) api.decal(S.pos[j], S.pos[j + 2], 0.1 + Math.random() * 0.25); S.life[i] = 0; } else { S.v[j + 1] *= -0.3; S.v[j] *= 0.6; S.v[j + 2] *= 0.6; } }
          const f = S === dust ? k * 0.55 : k; S.col[j] = S.c0[j] * f; S.col[j + 1] = S.c0[j + 1] * f; S.col[j + 2] = S.c0[j + 2] * f;
        }
        S.geo.attributes.position.needsUpdate = true; S.geo.attributes.color.needsUpdate = true;
      }
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i]; d.t += dt;
        if (d.o.position.y > 0.05 || d.v.y > 0) { d.v.y -= 9.8 * dt; d.o.position.addScaledVector(d.v, dt); d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt; }
        if (d.o.position.y < 0.05) { d.o.position.y = 0.05; d.v.y = -d.v.y * 0.3; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.6); if (Math.abs(d.v.y) < 0.4) d.v.y = 0; }
        if (d.t > 12) { scene.remove(d.o); debris.splice(i, 1); }
      }
    },
  };
  return api;
}
return { build, pose, syncArmor, buildArena, animateArena, FX, PALETTE, EXTRAS, DEFAULT_COS, palC, texInit, M };
})();
