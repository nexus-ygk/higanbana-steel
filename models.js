// Higanbana Steel v2.0: everything you see, built in code, in a PS2-era style. Low-res canvas textures with nearest filtering and no
// mipmaps, faceted low-poly meshes, flat shading, colors and soft shading baked into vertex colors. Fighters are shaped from their
// body (height, weight, muscle) with a face, hair, beard and scars painted on a per-fighter 128 px texture atlas together with their
// heraldry; armor is built per piece, every weapon and shield has its own model. Each body part is merged into a few meshes (one per
// material) and arenas are merged per material, so draw calls stay low. There are no image or model files.
'use strict';
const HGSModels = (function () {
const T = THREE, GE = window.HGSGear;
const NEAR = T.NearestFilter;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ---------------------------------------------------------------- pixel textures
function pix(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, w, h);
  const t = new T.CanvasTexture(c); t.magFilter = NEAR; t.minFilter = NEAR; t.generateMipmaps = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
function speck(g, w, h, n, a, cols, s) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a * (0.4 + rnd() * 0.6); const z = s || 1; g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, z, z); } g.globalAlpha = 1; }
const gray = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
const TX = {};
function texInit() {
  if (TX.stone) return; seed = 11;
  TX.stone = pix(64, 64, (g) => { g.fillStyle = gray(100); g.fillRect(0, 0, 64, 64); for (let r = 0; r < 4; r++) for (let x = (r % 2) * -8; x < 64; x += 16) { const v = 150 + rnd() * 50; g.fillStyle = gray(v); g.fillRect(x + 1, r * 16 + 1, 14, 14); g.fillStyle = gray(v + 25); g.fillRect(x + 1, r * 16 + 1, 14, 2); g.fillStyle = gray(v - 35); g.fillRect(x + 1, r * 16 + 13, 14, 2); } speck(g, 64, 64, 300, 0.35, ['#000', '#fff']); });
  TX.cobble = pix(64, 64, (g) => { g.fillStyle = gray(95); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 46; i++) { const x = rnd() * 64, y = rnd() * 64, r = 3 + rnd() * 4, v = 130 + rnd() * 70; g.fillStyle = gray(v); g.fillRect((x - r) | 0, (y - r * 0.8) | 0, (r * 2) | 0, (r * 1.6) | 0); g.fillStyle = gray(v + 30); g.fillRect((x - r) | 0, (y - r * 0.8) | 0, (r * 2) | 0, 1); } speck(g, 64, 64, 200, 0.3, ['#000']); });
  TX.flag = pix(64, 64, (g) => { g.fillStyle = gray(105); g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 21) for (let x = 0; x < 64; x += 32) { const v = 140 + rnd() * 45; g.fillStyle = gray(v); g.fillRect(x + 1, y + 1, 30, 19); } speck(g, 64, 64, 260, 0.3, ['#000', '#fff']); });
  TX.plaster = pix(64, 64, (g) => { g.fillStyle = gray(225); g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 400, 0.25, ['#a09080', '#fff'], 2); });
  TX.timber = pix(64, 64, (g) => { g.fillStyle = gray(190); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { g.fillStyle = gray(120 + rnd() * 50); g.fillRect(i, 0, 1, 64); } for (let i = 0; i < 5; i++) { g.fillStyle = gray(70); g.fillRect((rnd() * 60) | 0, (rnd() * 60) | 0, 3, 2); } });
  TX.planks = pix(64, 64, (g) => { for (let i = 0; i < 4; i++) { const v = 150 + rnd() * 50; g.fillStyle = gray(v); g.fillRect(i * 16, 0, 16, 64); g.fillStyle = gray(v - 60); g.fillRect(i * 16, 0, 1, 64); g.fillRect(i * 16, (rnd() * 64) | 0, 16, 1); for (let k = 0; k < 4; k++) { g.fillStyle = gray(v - 25); g.fillRect(i * 16 + 2 + ((rnd() * 12) | 0), 0, 1, 64); } } });
  TX.thatch = pix(64, 64, (g) => { g.fillStyle = gray(150); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 500; i++) { g.fillStyle = gray(110 + rnd() * 120); g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1, 3 + ((rnd() * 4) | 0)); } for (let y = 0; y < 64; y += 8) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, 64, 1); } });
  TX.mud = pix(64, 64, (g) => { g.fillStyle = gray(185); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 40; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.12)'; g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 2 + ((rnd() * 8) | 0), 1 + ((rnd() * 4) | 0)); } speck(g, 64, 64, 400, 0.3, ['#000', '#fff']); });
  TX.grass = pix(64, 64, (g) => { g.fillStyle = gray(190); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 700; i++) { g.fillStyle = gray(140 + rnd() * 100); g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1, 2); } });
  TX.dirt = pix(64, 64, (g) => { g.fillStyle = gray(195); g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 900, 0.35, ['#000', '#fff', '#888']); for (let i = 0; i < 20; i++) { g.fillStyle = gray(200); g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 2, 1); } });
  TX.sand = pix(64, 64, (g) => { g.fillStyle = gray(200); g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 900, 0.25, ['#000', '#fff']); });
  TX.bark = pix(32, 64, (g) => { g.fillStyle = gray(175); g.fillRect(0, 0, 32, 64); for (let i = 0; i < 32; i += 3) { g.fillStyle = gray(110 + rnd() * 60); g.fillRect(i, 0, 1, 64); } speck(g, 32, 64, 120, 0.4, ['#000']); });
  TX.leaves = pix(64, 64, (g) => { g.fillStyle = gray(175); g.fillRect(0, 0, 64, 64); for (let i = 0; i < 260; i++) { g.fillStyle = gray(110 + rnd() * 140); g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 3, 2); } });
  TX.roof = pix(64, 64, (g) => { for (let r = 0; r < 8; r++) for (let x = (r % 2) * -4; x < 64; x += 8) { const v = 140 + rnd() * 60; g.fillStyle = gray(v); g.fillRect(x, r * 8, 8, 8); g.fillStyle = gray(v - 60); g.fillRect(x, r * 8 + 7, 8, 1); g.fillRect(x + 7, r * 8, 1, 8); } });
  TX.iron = pix(32, 32, (g) => { g.fillStyle = gray(150); g.fillRect(0, 0, 32, 32); speck(g, 32, 32, 200, 0.3, ['#000', '#fff']); });
  TX.shoji = pix(64, 64, (g) => { g.fillStyle = gray(235); g.fillRect(0, 0, 64, 64); g.fillStyle = gray(70); for (let i = 0; i <= 4; i++) g.fillRect(i * 16 - 1, 0, 2, 64); for (let j = 0; j <= 4; j++) g.fillRect(0, j * 16 - 1, 64, 2); });
  TX.bamboo = pix(16, 64, (g) => { g.fillStyle = gray(190); g.fillRect(0, 0, 16, 64); g.fillStyle = gray(230); g.fillRect(5, 0, 3, 64); g.fillStyle = gray(110); for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 16, 2); });
  TX.cloth = pix(32, 32, (g) => { g.fillStyle = gray(220); g.fillRect(0, 0, 32, 32); for (let i = 0; i < 32; i += 2) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(i, 0, 1, 32); g.fillRect(0, i, 32, 1); } });
  TX.stripe = pix(32, 32, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? gray(255) : gray(120); g.fillRect(i * 8, 0, 8, 32); } });
  TX.dot = pix(16, 16, (g) => { const cols = [0, 0.25, 0.6, 1, 0.6, 0.25, 0]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; const a = d > 1 ? 0 : d > 0.7 ? 0.25 : d > 0.4 ? 0.65 : 1; if (a) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, 1, 1); } } });
  TX.flame = pix(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot((x - 7.5) * 1.3, (y - 9) * 0.8) / 8; if (d < 1) { g.fillStyle = `rgba(255,255,255,${d < 0.45 ? 1 : d < 0.75 ? 0.6 : 0.25})`; g.fillRect(x, y, 1, 1); } } });
  TX.blood = pix(32, 32, (g) => { g.fillStyle = 'rgb(110,10,12)'; for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = rnd() * 11; const s = 2 + ((rnd() * 5) | 0); g.fillRect((16 + Math.cos(a) * r - s / 2) | 0, (16 + Math.sin(a) * r - s / 2) | 0, s, s); } g.fillStyle = 'rgb(70,0,0)'; g.fillRect(12, 12, 8, 8); }); TX.blood.wrapS = TX.blood.wrapT = T.ClampToEdgeWrapping;
  TX.shadow = pix(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; if (d < 1) { g.fillStyle = `rgba(0,0,0,${d < 0.5 ? 0.5 : d < 0.8 ? 0.3 : 0.12})`; g.fillRect(x, y, 1, 1); } } });
}
const MATS = new Map();
function LM(map, o) { const k = (map ? map.uuid : '-') + JSON.stringify(o || {}); if (!MATS.has(k)) MATS.set(k, new T.MeshLambertMaterial(Object.assign({ map: map || null, vertexColors: true, flatShading: true }, o || {}))); return MATS.get(k); }
// ---------------------------------------------------------------- heraldry (pixel art)
function drawEmblem(g, id, cx, cy, s, col) {
  g.fillStyle = col; const R = (x, y, w, h) => g.fillRect(Math.round(cx + x * s), Math.round(cy + y * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  if (id === 'lily') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; for (let k = 1; k < 9; k++) R(Math.cos(a) * k - 0.5, Math.sin(a) * k - 0.5 - k * k * 0.04, 1.2, 1.2); for (let k = 3; k < 12; k++) R(Math.cos(a + 0.25) * k, Math.sin(a + 0.25) * k - 2, 0.6, 0.6); } R(-1.5, -1.5, 3, 3); R(-0.5, 2, 1, 9); }
  else if (id === 'star') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; for (let k = 0; k < (i % 2 ? 6 : 10); k++) R(Math.cos(a) * k - 1, Math.sin(a) * k - 1, 2, 2); } }
  else if (id === 'cross') { R(-2, -9, 4, 18); R(-9, -2, 18, 4); R(-4, -9, 8, 2); R(-4, 7, 8, 2); R(-9, -4, 2, 8); R(7, -4, 2, 8); }
  else if (id === 'tower') { R(-5, -4, 10, 13); R(-6, -8, 3, 4); R(-1.5, -8, 3, 4); R(3, -8, 3, 4); g.fillStyle = 'rgba(0,0,0,0.6)'; R(-1.5, 3, 3, 6); }
  else if (id === 'boar') { R(-7, -3, 12, 8); R(4, -2, 4, 5); R(-6, -6, 3, 3); R(2, -6, 3, 3); g.fillStyle = '#fff'; R(6, 2, 1, 3); R(4, 2, 1, 3); }
  else if (id === 'sword') { R(-1, -10, 2, 15); R(-5, 4, 10, 2); R(-1, 6, 2, 3); R(-2, 9, 4, 2); }
  else if (id === 'moon') { for (let a = 0; a < 7; a += 0.2) { const r = 8; R(Math.cos(a) * r - 1, Math.sin(a) * r - 1, 2.4, 2.4); } g.fillStyle = 'rgba(0,0,0,0)'; }
  else if (id === 'axe') { for (const sg of [-1, 1]) { for (let k = -8; k < 9; k++) R(k * sg - 0.5, k - 0.5, 1.5, 1.5); R(sg * 5 - 3, -9, 6, 4); } }
  else if (id === 'crown') { R(-8, 0, 16, 5); R(-8, -5, 3, 5); R(-1.5, -7, 3, 7); R(5, -5, 3, 5); }
  else if (id === 'wolf') { R(-6, -2, 12, 7); R(-6, -7, 3, 5); R(3, -7, 3, 5); R(-3, 5, 6, 3); g.fillStyle = 'rgba(0,0,0,0.7)'; R(-4, 0, 2, 2); R(2, 0, 2, 2); }
  else if (id === 'thorn') { for (let a = 0; a < 6.28; a += 0.35) { R(Math.cos(a) * 8 - 1, Math.sin(a) * 8 - 1, 2, 2); R(Math.cos(a + 0.17) * 10.5, Math.sin(a + 0.17) * 10.5, 1, 1); } }
}
function drawHerald(g, x0, y0, w, h, look) {
  const pc = hex(palC(look.p)), sc = hex(palC(look.s)), pat = look.pattern || 'plain';
  g.fillStyle = pc; g.fillRect(x0, y0, w, h); g.fillStyle = sc;
  const R = (x, y, ww, hh) => g.fillRect(x0 + Math.round(x * w), y0 + Math.round(y * h), Math.round(ww * w), Math.round(hh * h));
  if (pat === 'pale') R(0.5, 0, 0.5, 1); else if (pat === 'fess') R(0, 0.5, 1, 0.5); else if (pat === 'quarterly') { R(0.5, 0, 0.5, 0.5); R(0, 0.5, 0.5, 0.5); }
  else if (pat === 'chequy') { for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) R(i / 6, j / 6, 1 / 6, 1 / 6); }
  else if (pat === 'paly') { for (let i = 1; i < 6; i += 2) R(i / 6, 0, 1 / 6, 1); } else if (pat === 'bordure') { R(0, 0, 1, 0.1); R(0, 0.9, 1, 0.1); R(0, 0, 0.1, 1); R(0.9, 0, 0.1, 1); }
  else if (pat === 'cross') { R(0.42, 0, 0.16, 1); R(0, 0.36, 1, 0.16); }
  else if (pat === 'bend' || pat === 'saltire' || pat === 'chevron') { for (let i = 0; i < w; i++) { const t = i / w; if (pat !== 'chevron') g.fillRect(x0 + i, y0 + Math.round(t * h) - 4, 1, 9); if (pat === 'saltire') g.fillRect(x0 + i, y0 + Math.round((1 - t) * h) - 4, 1, 9); if (pat === 'chevron') g.fillRect(x0 + i, y0 + Math.round(h * 0.75 - Math.abs(t - 0.5) * h * 0.9) - 4, 1, 9); } }
  const em = look.emblem || 'none';
  if (em !== 'none') { const ec = (look.p === 'gold' || look.s === 'gold') ? '#f0ece0' : look.p === 'ivory' ? '#1a1418' : '#e8c050'; drawEmblem(g, em, x0 + w / 2, y0 + h * 0.42, w / 34, ec); }
  speck(g, w, h, 0, 0, ['#000']);
}
function palC(id) { const p = GE.PALETTE.find((x) => x.id === id); return p ? p.c : 0x777777; }
function metalC(id) { const p = GE.METALS.find((x) => x.id === id); return p ? p.c : 0xc4c9d0; }
// ---------------------------------------------------------------- per-fighter atlas (128 x 128): face wrap, heraldry, material swatches
const REG = { face: [0, 0, 64, 32], herald: [0, 32, 64, 64], cloth: [64, 0, 16, 16], mail: [80, 0, 16, 16], plate: [96, 0, 16, 16], leather: [112, 0, 16, 16], wood: [64, 16, 16, 16], fur: [80, 16, 16, 16], wrap: [96, 16, 16, 16], lamellar: [112, 16, 16, 16],
  quilt: [64, 32, 16, 16], scale: [80, 32, 16, 16], skin: [96, 32, 16, 16], hair: [112, 32, 16, 16], straw: [64, 48, 16, 16], studs: [80, 48, 16, 16], blade: [96, 48, 16, 16], flat: [112, 48, 16, 16], dark: [64, 64, 16, 16], gold: [80, 64, 16, 16] };
function drawSwatches(g) {
  const at = (r, f) => { const [x, y, w, h] = REG[r]; g.save(); g.translate(x, y); f(w, h); g.restore(); };
  at('cloth', (w, h) => { g.fillStyle = gray(225); g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 2) { g.fillStyle = gray(195); g.fillRect(i, 0, 1, h); } });
  at('mail', (w, h) => { g.fillStyle = gray(70); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) for (let x = (y / 2) % 2; x < w; x += 2) { g.fillStyle = gray(215); g.fillRect(x, y, 1, 1); } });
  at('plate', (w, h) => { g.fillStyle = gray(200); g.fillRect(0, 0, w, h); g.fillStyle = gray(250); g.fillRect(3, 0, 2, h); g.fillStyle = gray(150); g.fillRect(12, 0, 2, h); g.fillRect(0, 15, w, 1); });
  at('leather', (w, h) => { g.fillStyle = gray(190); g.fillRect(0, 0, w, h); speck(g, w, h, 40, 0.4, ['#000', '#fff']); g.fillStyle = gray(130); g.fillRect(0, 0, w, 1); g.fillRect(0, 7, w, 1); });
  at('wood', (w, h) => { g.fillStyle = gray(170); g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { g.fillStyle = gray(130); g.fillRect(i, 0, 1, h); } });
  at('fur', (w, h) => { g.fillStyle = gray(160); g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = gray(90 + rnd() * 150); g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1, 2); } });
  at('wrap', (w, h) => { g.fillStyle = gray(60); g.fillRect(0, 0, w, h); g.fillStyle = gray(220); for (let y = 0; y < h; y += 4) { g.fillRect(0, y, w / 2, 2); g.fillRect(w / 2, y + 2, w / 2, 2); } });
  at('lamellar', (w, h) => { g.fillStyle = gray(40); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 3) { g.fillStyle = gray(210); g.fillRect(x, y, 2, 3); } g.fillStyle = '#c03030'; for (let y = 3; y < h; y += 4) g.fillRect(0, y, w, 1); });
  at('quilt', (w, h) => { g.fillStyle = gray(215); g.fillRect(0, 0, w, h); g.fillStyle = gray(160); for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); });
  at('scale', (w, h) => { g.fillStyle = gray(80); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) for (let x = (y / 3 % 2) * 2; x < w; x += 4) { g.fillStyle = gray(200); g.fillRect(x, y, 3, 2); g.fillStyle = gray(240); g.fillRect(x, y, 3, 1); } });
  at('skin', (w, h) => { g.fillStyle = gray(235); g.fillRect(0, 0, w, h); speck(g, w, h, 10, 0.15, ['#000']); });
  at('hair', (w, h) => { g.fillStyle = gray(200); g.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { g.fillStyle = gray(130 + rnd() * 120); g.fillRect(x, 0, 1, h); } });
  at('straw', (w, h) => { g.fillStyle = gray(200); g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = gray(140 + rnd() * 110); g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1, 3); } });
  at('studs', (w, h) => { g.fillStyle = gray(180); g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) { g.fillStyle = gray(255); g.fillRect(x, y, 1, 1); g.fillStyle = gray(90); g.fillRect(x + 1, y + 1, 1, 1); } });
  at('blade', (w, h) => { g.fillStyle = gray(205); g.fillRect(0, 0, w, h); g.fillStyle = gray(255); g.fillRect(0, 0, 3, h); g.fillStyle = gray(160); g.fillRect(8, 0, 1, h); });
  at('flat', (w, h) => { g.fillStyle = gray(255); g.fillRect(0, 0, w, h); });
  at('dark', (w, h) => { g.fillStyle = gray(25); g.fillRect(0, 0, w, h); });
  at('gold', (w, h) => { g.fillStyle = '#c8a040'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe08a'; g.fillRect(2, 0, 2, h); });
}
// the head wrap: 64 x 32, u around the head (face at u = 0.25), v up
function drawFace(g, look, cov) {
  const sk = GE.SKINS[look.skin | 0] || GE.SKINS[2], hc = GE.HAIRC[look.hairC | 0] || GE.HAIRC[0];
  const S = (c, k) => { const r = ((c >> 16) & 255) * k, gg = ((c >> 8) & 255) * k, b = (c & 255) * k; return `rgb(${clamp(r, 0, 255) | 0},${clamp(gg, 0, 255) | 0},${clamp(b, 0, 255) | 0})`; };
  g.fillStyle = S(sk, 1); g.fillRect(0, 0, 64, 32);
  g.fillStyle = S(sk, 0.86); g.fillRect(32, 0, 32, 32); // back of head is in shade
  const f = look.face | 0, hair = look.hair, beard = look.beard;
  // hair on the scalp
  const hairCol = S(hc, 1), hairDk = S(hc, 0.7);
  if (hair !== 'bald' && hair !== 'tonsure') { g.fillStyle = hair === 'shaved' ? S(hc, 1) : hairCol; g.globalAlpha = hair === 'shaved' ? 0.45 : 1; g.fillRect(0, 0, 64, 7); g.fillRect(28, 0, 36, hair === 'long' || hair === 'braids' || hair === 'wild' ? 22 : 13); g.fillRect(0, 0, 6, 12); g.globalAlpha = 1; g.fillStyle = hairDk; g.fillRect(8, 6, 16, 1); }
  if (hair === 'tonsure') { g.fillStyle = hairCol; g.fillRect(0, 5, 64, 5); g.fillRect(30, 5, 34, 9); }
  // eyes, brows, nose, mouth
  const eyeY = 14, bw = f === 1 || f === 4 ? 2 : 1;
  g.fillStyle = S(sk, 0.72); g.fillRect(10, eyeY - 1, 12, 3);
  g.fillStyle = '#f0ece0'; g.fillRect(11, eyeY, 3, 1); g.fillRect(18, eyeY, 3, 1);
  g.fillStyle = '#1a1410'; g.fillRect(12, eyeY, 1, 1); g.fillRect(19, eyeY, 1, 1);
  g.fillStyle = hairDk; g.fillRect(10, eyeY - 3, 5, bw); g.fillRect(17, eyeY - 3, 5, bw); if (f === 1) { g.fillRect(14, eyeY - 2, 1, 1); g.fillRect(17, eyeY - 2, 1, 1); }
  g.fillStyle = S(sk, 0.7); g.fillRect(15, eyeY + 1, 2, 4); g.fillRect(f === 4 ? 13 : 14, eyeY + 4, f === 4 ? 6 : 4, 1);
  g.fillStyle = S(sk, 0.62); g.fillRect(13, eyeY + 7, 6, 1); g.fillStyle = '#7a3a30'; g.fillRect(14, eyeY + 7, 4, 1);
  if (f === 3) { g.fillStyle = S(sk, 0.75); g.fillRect(9, eyeY + 3, 2, 4); g.fillRect(21, eyeY + 3, 2, 4); }
  if (f === 5) { g.fillStyle = S(sk, 0.7); g.fillRect(10, eyeY + 2, 3, 1); g.fillRect(19, eyeY + 2, 3, 1); g.fillRect(12, eyeY - 6, 8, 1); g.fillRect(13, eyeY + 5, 1, 2); g.fillRect(18, eyeY + 5, 1, 2); }
  if (f === 2) { g.fillStyle = 'rgba(220,120,110,0.35)'; g.fillRect(10, eyeY + 3, 3, 2); g.fillRect(19, eyeY + 3, 3, 2); }
  // ears
  g.fillStyle = S(sk, 0.8); g.fillRect(1, eyeY - 1, 2, 4); g.fillRect(29, eyeY - 1, 2, 4);
  // beard (painted part)
  const bc = S(hc, 0.95);
  if (beard === 'stubble' || beard === 'short' || beard === 'full' || beard === 'long' || beard === 'forked') { g.fillStyle = bc; g.globalAlpha = beard === 'stubble' ? 0.35 : 1; g.fillRect(6, eyeY + 4, 20, 10); g.fillStyle = S(sk, 1); g.globalAlpha = 1; if (beard !== 'stubble') { g.fillRect(14, eyeY + 6, 4, 2); } g.globalAlpha = 1; }
  if (beard === 'moustache' || beard === 'full' || beard === 'long' || beard === 'forked') { g.fillStyle = bc; g.fillRect(12, eyeY + 6, 8, 1); if (beard === 'moustache') { g.fillRect(11, eyeY + 7, 1, 2); g.fillRect(20, eyeY + 7, 1, 2); } }
  if (beard !== 'none' && beard !== 'stubble') { g.fillStyle = '#7a3a30'; g.fillRect(14, eyeY + 7, 4, 1); }
  // scars
  g.fillStyle = '#d88a80'; const sc = look.scar;
  if (sc === 'cheek' || sc === 'cross') for (let i = 0; i < 6; i++) g.fillRect(20 + (i >> 1), eyeY + 1 + i, 1, 1);
  if (sc === 'eye' || sc === 'cross') { for (let i = 0; i < 9; i++) g.fillRect(11 + (i >> 2), eyeY - 4 + i, 1, 1); if (sc === 'eye') { g.fillStyle = '#c8c0b0'; g.fillRect(12, eyeY, 1, 1); } }
  if (sc === 'lip') { g.fillStyle = '#d88a80'; g.fillRect(16, eyeY + 6, 1, 3); }
  if (sc === 'brow') for (let i = 0; i < 5; i++) g.fillRect(17 + i, eyeY - 5 + (i % 2), 1, 1);
  if (cov) { g.fillStyle = '#111'; g.fillRect(0, 0, 64, 32); }
}
function fighterAtlas(look) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  seed = 5; drawSwatches(g); drawFace(g, look); const [hx, hy, hw, hh] = REG.herald; drawHerald(g, hx, hy, hw, hh, look);
  const t = new T.CanvasTexture(c); t.magFilter = NEAR; t.minFilter = NEAR; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; t.flipY = true; return t;
}
// ---------------------------------------------------------------- mesh builder: geometry pieces into merged meshes per key
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p3 = new T.Vector3(), _s3 = new T.Vector3();
function X(px, py, pz, rx, ry, rz, sx, sy, sz) { _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p3.set(px || 0, py || 0, pz || 0); _s3.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz); return new T.Matrix4().compose(_p3, _q, _s3); }
const GC = {};
const gBox = () => GC.box || (GC.box = new T.BoxGeometry(1, 1, 1));
const gCyl = (n) => GC['c' + n] || (GC['c' + n] = new T.CylinderGeometry(1, 1, 1, n || 8, 1));
const gCone = (n) => GC['k' + n] || (GC['k' + n] = new T.ConeGeometry(1, 1, n || 8, 1));
const gSph = (a, b) => GC['s' + a + b] || (GC['s' + a + b] = new T.SphereGeometry(1, a || 8, b || 6));
const gHemi = (a) => GC['h' + a] || (GC['h' + a] = new T.SphereGeometry(1, a || 8, 4, 0, Math.PI * 2, 0, Math.PI / 2));
function tcyl(r0, r1, len, n) { const k = `t${r0.toFixed(3)}|${r1.toFixed(3)}|${len.toFixed(3)}|${n}`; if (!GC[k]) { const g = new T.CylinderGeometry(r1, r0, len, n || 6, 1); g.translate(0, len / 2, 0); GC[k] = g; } return GC[k]; }
// rings: [[y, half-width x, half-depth z, z offset], ...] -> closed faceted shell (torso, breastplates)
function ringsGeo(rings, n) {
  n = n || 8; const pos = [], uv = [];
  const P = (r, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r[1], r[0], Math.cos(a) * r[2] + r[3]]; };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = P(rings[k], i), b = P(rings[k], i + 1), c = P(rings[k + 1], i + 1), d = P(rings[k + 1], i);
    const u0 = i / n, u1 = (i + 1) / n, v0 = k / (rings.length - 1), v1 = (k + 1) / (rings.length - 1);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  for (const [k, top] of [[0, false], [rings.length - 1, true]]) { const r = rings[k], c = [0, r[0], r[3]]; for (let i = 0; i < n; i++) { const a = P(r, i), b = P(r, i + 1); if (top) pos.push(...c, ...a, ...b); else pos.push(...c, ...b, ...a); uv.push(0.5, 0.5, 0, 0, 1, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// thin blade: diamond section along +Y, edge toward +Z, curved back by `curve`
function bladeGeo(len, w0, w1, curve, th, y0, n) {
  n = n || 6; const pos = [], idx = [], uv = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = (y0 || 0) + t * len, w = i === n ? 0.002 : w0 + (w1 - w0) * t, back = -curve * t * t, tip = i === n ? 0 : 1;
    pos.push(0, y, back + w * 0.5, th * tip, y, back, 0, y, back - w * 0.5 * tip, -th * tip, y, back); uv.push(0, t, 0.5, t, 1, t, 0.5, t);
  }
  for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const _c = new T.Color();
function prep(geo, m4, reg, color, atlas) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m4);
  const uv = g.attributes.uv, n = g.attributes.position.count;
  if (uv && reg) { const [x, y, w, h] = reg, S = atlas || 128; for (let i = 0; i < n; i++) { let u = uv.getX(i), v = uv.getY(i); u = u - Math.floor(u * 0.9999); v = v - Math.floor(v * 0.9999); uv.setXY(i, (x + 0.5 + u * (w - 1)) / S, 1 - (y + 0.5 + (1 - v) * (h - 1)) / S); } }
  _c.set(color == null ? 0xffffff : color); _c.convertSRGBToLinear();
  const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new T.BufferGeometry(); const A = { position: 3, normal: 3, uv: 2, color: 3 };
  for (const k in A) { const arr = new Float32Array(n * A[k]); let o = 0; for (const g of list) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(arr, A[k])); }
  out.computeBoundingSphere(); return out;
}
// ---------------------------------------------------------------- fighter
function charOf(spec) {
  const C = GE.CLASSES[spec.cls] || GE.CLASSES.ronin, d = GE.defaultChar(spec.cls);
  const gear = spec.armor ? GE.gearFromTiers(spec.armor, C.faction, spec.peasant) : Object.assign({}, spec.gear || d.gear);
  const look = Object.assign({}, d.look, spec.cos || {}, spec.look || {}); look.extras = Object.assign({}, (spec.look && spec.look.extras) || (spec.cos && spec.cos.extras) || {});
  if (spec.cos) for (const x of GE.EXTRAS) if (spec.cos[x.id]) look.extras[x.id] = true;
  let weapon = GE.WEAPONS[spec.weapon] ? spec.weapon : spec.peasant ? ({ sohei: 'pitchfork', reaver: 'wood_axe', halberdier: 'pitchfork', wolfcoat: 'hand_axe' }[spec.cls] || 'cudgel') : C.weapon;
  let off = spec.off !== undefined && !spec.peasant ? spec.off : spec.peasant ? null : C.off; if (GE.WEAPONS[weapon].hands === 2) off = null;
  if (spec.peasant) { look.p = ['russet', 'ash', 'pine', 'ochre'][(spec.id || 0) % 4]; look.s = 'russet'; look.extras = {}; }
  return { cls: spec.cls, gear, look, weapon, off, body: Object.assign({}, d.body, spec.body || {}), peasant: !!spec.peasant, wTier: spec.wTier == null ? 1 : spec.wTier };
}
const REST = () => window.HGSRag.REST;
function boneLen(a, b, s, wide) { const R0 = REST(); const ax = [4, 7, 10, 13].includes(a) ? R0[a][0] * wide : R0[a][0], bx = [4, 7, 10, 13].includes(b) ? R0[b][0] * wide : R0[b][0]; return Math.hypot(ax - bx, R0[a][1] - R0[b][1], R0[a][2] - R0[b][2]) * s; }
function build(spec) {
  texInit();
  const ch = charOf(spec), look = ch.look, gear = ch.gear, body = ch.body;
  const s = clamp(body.h, 150, 210) / 180, wide = 1 + (body.w - 80) * 0.0025 + (body.m - 0.5) * 0.08;
  const girth = clamp(1 + (body.w - 80) * 0.007 + (body.m - 0.5) * 0.3, 0.75, 1.5), belly = clamp((body.w - 88) * 0.0045 - (body.m - 0.5) * 0.06, 0, 0.12), chest = clamp((body.m - 0.4) * 0.05, 0, 0.04);
  const atlas = fighterAtlas(look);
  const base = new T.MeshLambertMaterial({ map: atlas, vertexColors: true, flatShading: true });
  const armorMat = {}; for (const l of ['head', 'torso', 'arms', 'legs']) armorMat[l] = base.clone();
  const root = new T.Group();
  const P = {}, lists = {};
  const parts = ['torso', 'head', 'neck', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR', 'handL', 'handR', 'footL', 'footR', 'weapon', 'off'];
  for (const p of parts) { P[p] = new T.Group(); root.add(P[p]); lists[p] = {}; }
  const add = (part, key, geo, m4, reg, color) => { (lists[part][key] = lists[part][key] || []).push(prep(geo, m4, REG[reg] || REG.flat, color)); };
  const skinC = GE.SKINS[look.skin | 0] || GE.SKINS[2], hairC = GE.HAIRC[look.hairC | 0] || GE.HAIRC[0];
  const pc = palC(look.p), sc = palC(look.s), mc = metalC(look.metal), gold = 0xd8b050, darkC = 0x2a2420, leatherC = 0x7a5232, leatherD = 0x4a3020;
  const it = (slot) => GE.ARMOR[gear[slot]] || null, sty = (slot) => (it(slot) ? it(slot).style : 'none');
  const bodyS = sty('body'), headS = sty('head'), armsS = sty('arms'), legsS = sty('legs'), glovesS = sty('gloves'), bootsS = sty('boots'), tabS = sty('tabard');
  const east = (GE.CLASSES[ch.cls] || {}).faction === 'east';
  // ---- torso
  const tw = wide, td = clamp(0.95 + (body.w - 80) * 0.006, 0.8, 1.35);
  const torsoRings = [[-0.07, 0.15, 0.1, 0], [0.05, 0.155, 0.105, 0.005 + belly * 0.4], [0.19, 0.135 + belly * 0.4, 0.095 + belly * 0.5, 0.01 + belly], [0.33, 0.16 + chest, 0.11, 0.012 + chest], [0.44, 0.19, 0.105, 0], [0.52, 0.1, 0.07, 0]].map((r) => [r[0] * s, r[1] * s * tw, r[2] * s * td, r[3] * s]);
  const bare = bodyS === 'rags' ? false : (bodyS === 'none');
  const shirtC = bodyS === 'rags' ? 0x8a7a60 : bodyS === 'tunic' || bodyS === 'robe' ? pc : bodyS === 'none' ? skinC : (east ? 0x2a2a30 : 0xa89878);
  add('torso', 'b', ringsGeo(torsoRings, 8), X(), bodyS === 'none' ? 'skin' : 'cloth', shirtC);
  add('torso', 'b', gBox(), X(0, 0.02 * s, 0, 0, 0, 0, 0.32 * s * tw, 0.07 * s, 0.22 * s * td), 'leather', leatherD); // belt
  add('torso', 'b', gBox(), X(0, 0.02 * s, 0.11 * s * td, 0, 0, 0, 0.05 * s, 0.05 * s, 0.01), 'flat', 0xb0a080);
  const armBare = (['leather', 'scale', 'none'].includes(bodyS) && armsS === 'none' && !east) || ch.cls === 'wolfcoat' && armsS !== 'mailarms' && armsS !== 'platearms';
  const sleeveC = armBare ? skinC : shirtC;
  for (const sx of [-1, 1]) add('torso', 'b', gSph(6, 4), X(sx * 0.18 * s * tw, 0.455 * s, 0, 0, 0, 0, 0.075 * s * girth, 0.07 * s * girth, 0.075 * s * girth), armBare ? 'skin' : 'cloth', sleeveC);
  // body armor (torso location: flies off when broken)
  const shell = (k, reg, col, extraZ) => torsoRings.slice(0, 5).map((r, i) => [r[0], r[1] * k, r[2] * k * 1.04, r[3] + (extraZ || 0) * (i >= 2 ? 1 : 0)]);
  const skirt = (len, r0, r1, reg, col, loc) => add('torso', loc || 'torso', tcyl(r1 * s * tw, r0 * s * tw, len * s, 8), X(0, -len * s - 0.02 * s, 0, 0, 0, 0, 1, 1, td * 0.9), reg, col);
  if (bodyS === 'rags') { for (let i = 0; i < 5; i++) add('torso', 'b', gCone(3), X((i - 2) * 0.06 * s, -0.12 * s, 0.09 * s, Math.PI, 0, 0, 0.035 * s, 0.1 * s, 0.01), 'cloth', shirtC); skirt(0.16, 0.16, 0.18, 'cloth', shirtC, 'b'); }
  if (bodyS === 'tunic') skirt(0.24, 0.16, 0.21, 'cloth', pc, 'b');
  if (bodyS === 'robe') { skirt(0.55, 0.16, 0.3, 'cloth', pc, 'b'); add('torso', 'b', gBox(), X(0, 0.3 * s, 0.12 * s * td, 0, 0, 0.5, 0.05 * s, 0.5 * s, 0.01), 'cloth', sc); }
  if (bodyS === 'gambeson') { add('torso', 'torso', ringsGeo(shell(1.1), 8), X(), 'quilt', 0xc8b890); skirt(0.26, 0.17, 0.22, 'quilt', 0xc8b890); }
  if (bodyS === 'leather') { add('torso', 'torso', ringsGeo(shell(1.09), 8), X(), 'leather', leatherC); for (const sx of [-1, 1]) add('torso', 'torso', gBox(), X(sx * 0.19 * s * tw, 0.47 * s, 0, 0, 0, sx * -0.4, 0.12 * s, 0.03 * s, 0.17 * s), 'leather', leatherD); add('torso', 'torso', gSph(6, 3), X(0, 0.5 * s, -0.02 * s, 0, 0, 0, 0.17 * s * tw, 0.05 * s, 0.11 * s), 'fur', 0x8a6a48); }
  if (bodyS === 'lamellar') { add('torso', 'torso', ringsGeo(shell(1.1), 8), X(), 'lamellar', it('body').tier >= 2 ? 0x606068 : pc); for (let i = 0; i < 4; i++) add('torso', 'torso', gBox(), X((i - 1.5) * 0.085 * s * tw, -0.1 * s, 0.07 * s, 0.12, 0, (i - 1.5) * -0.1, 0.085 * s, 0.22 * s, 0.03 * s), 'lamellar', it('body').tier >= 2 ? 0x606068 : pc); for (const sx of [-1, 1]) add('torso', 'torso', gBox(), X(sx * 0.13 * s * tw, -0.1 * s, -0.04 * s, -0.1, 0, sx * 0.25, 0.1 * s, 0.22 * s, 0.03 * s), 'lamellar', 0x504848); }
  if (bodyS === 'mail') { add('torso', 'torso', ringsGeo(shell(1.08), 8), X(), 'mail', mc); skirt(0.3, 0.17, 0.24, 'mail', mc); }
  if (bodyS === 'brigandine') { add('torso', 'torso', ringsGeo(shell(1.1, 0, 0, 0.004 * s), 8), X(), 'studs', pc); skirt(0.18, 0.17, 0.21, 'mail', mc); }
  if (bodyS === 'scale') { add('torso', 'torso', ringsGeo(shell(1.09), 8), X(), 'scale', mc); add('torso', 'torso', gSph(7, 3), X(0, 0.5 * s, -0.01 * s, 0, 0, 0, 0.2 * s * tw, 0.07 * s, 0.13 * s), 'fur', 0x9a7a58); skirt(0.2, 0.17, 0.22, 'leather', leatherD); }
  if (bodyS === 'plate' || bodyS === 'do') {
    const pcol = bodyS === 'do' ? 0x2a2a30 : mc;
    add('torso', 'torso', ringsGeo(shell(1.12, 0, 0, 0.012 * s), 8), X(), bodyS === 'do' ? 'lamellar' : 'plate', pcol);
    for (let i = 0; i < 3; i++) add('torso', 'torso', tcyl((0.17 + i * 0.012) * s * tw, (0.18 + i * 0.012) * s * tw, 0.06 * s, 8), X(0, (-0.02 - i * 0.055) * s, 0.005 * s, 0, 0, 0, 1, 1, td * 0.8), 'plate', pcol);
    add('torso', 'torso', tcyl(0.09 * s, 0.075 * s, 0.07 * s, 8), X(0, 0.5 * s, 0), 'plate', pcol); // gorget
    if (bodyS === 'plate') skirt(0.16, 0.17, 0.2, 'mail', mc);
  }
  // tabard / surcoat / kesa (cosmetic)
  if (tabS === 'tabard' || tabS === 'surcoat') {
    const L = tabS === 'surcoat' ? 0.95 : 0.78, W = tabS === 'surcoat' ? 0.36 : 0.3, top = 0.47 * s, zf = (0.13 + chest + belly * 0.7) * s * td;
    add('torso', 'b', gBox(), X(0, top - L * s / 2, zf, -0.04 - belly, 0, 0, W * s * tw, L * s, 0.012), 'herald', 0xffffff);
    add('torso', 'b', gBox(), X(0, top - L * s / 2, -0.12 * s * td, 0.04, 0, 0, W * s * tw, L * s, 0.012), 'herald', 0xffffff);
    for (const sx of [-1, 1]) add('torso', 'b', gBox(), X(sx * 0.1 * s * tw, 0.47 * s, 0.0, 0, 0, 0, 0.07 * s, 0.012, 0.26 * s * td), 'cloth', pc);
  }
  if (tabS === 'kesa') add('torso', 'b', gBox(), X(0, 0.28 * s, 0.13 * s * td, 0, 0, 0.6, 0.08 * s, 0.55 * s, 0.012), 'cloth', sc);
  if (look.extras.cape && !ch.peasant) { const cg = new T.PlaneGeometry(0.44 * s, 1.0 * s, 1, 3); cg.translate(0, -0.5 * s, 0); const pa = cg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, -0.05 * Math.sin(-pa.getY(i) * 3)); add('torso', 'b', cg, X(0, 0.48 * s, -0.13 * s * td, 0.12, 0, 0), 'cloth', pc); add('torso', 'b', cg, X(0, 0.48 * s, -0.135 * s * td, 0.12, Math.PI, 0), 'cloth', sc); }
  // ---- neck and head
  add('neck', 'b', tcyl(0.05 * s * girth, 0.045 * s * girth, 0.17 * s, 6), X(), 'skin', skinC);
  const hr = 0.105 * s, f = look.face | 0;
  const hw = [0.92, 0.98, 0.88, 0.86, 1.02, 0.9][f], hj = [1, 1.1, 0.92, 0.95, 1.12, 1][f];
  const coverFace = headS === 'greathelm' || headS === 'bascinet' || (headS === 'kabuto' && it('head').tier >= 3);
  add('head', 'b', gSph(10, 7), X(0, 0, 0, 0, 0, 0, hr * hw, hr * 1.06, hr), 'face', 0xffffff);
  add('head', 'b', gBox(), X(0, -hr * 0.62, hr * 0.32, 0.25, 0, 0, hr * 1.15 * hj, hr * 0.5, hr * 0.95), 'skin', skinC); // jaw
  add('head', 'b', gCone(4), X(0, -hr * 0.08, hr * 1.0, Math.PI / 2 + 0.25, Math.PI / 4, 0, hr * (f === 4 ? 0.2 : 0.15), hr * 0.32, hr * 0.15), 'skin', skinC); // nose
  for (const sx of [-1, 1]) add('head', 'b', gBox(), X(sx * hr * 0.93 * hw, -hr * 0.05, -hr * 0.02, 0, 0, 0, hr * 0.12, hr * 0.32, hr * 0.22), 'skin', skinC);
  // hair
  const helmCovers = headS !== 'none' && headS !== 'hood' ? true : false;
  if (!helmCovers || headS === 'jingasa' || headS === 'cap' || headS === 'kettle') {
    const H = look.hair, k = 'hair';
    if (H === 'short' || H === 'long' || H === 'topknot' || H === 'braids' || H === 'wild') add('head', 'b', gHemi(8), X(0, hr * 0.12, -hr * 0.06, -0.15, 0, 0, hr * 1.06 * hw, hr * (H === 'wild' ? 1.12 : 0.98), hr * 1.08), k, hairC);
    if (H === 'long') add('head', 'b', gBox(), X(0, -hr * 0.55, -hr * 0.75, 0.1, 0, 0, hr * 1.7 * hw, hr * 1.5, hr * 0.35), k, hairC);
    if (H === 'topknot' && !helmCovers) { add('head', 'b', gSph(6, 4), X(0, hr * 1.05, -hr * 0.45, 0, 0, 0, hr * 0.3, hr * 0.28, hr * 0.42), k, hairC); add('head', 'b', gBox(), X(0, hr * 1.0, -hr * 0.05, 0.4, 0, 0, hr * 0.14, hr * 0.12, hr * 0.5), 'flat', 0xffffff); }
    if (H === 'braids') for (const sx of [-1, 1]) add('head', 'b', tcyl(hr * 0.12, hr * 0.08, hr * 2.2, 4), X(sx * hr * 0.55, -hr * 2.2, -hr * 0.6, 0.15, 0, 0), k, hairC);
    if (H === 'wild') for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add('head', 'b', gCone(4), X(Math.sin(a) * hr * 0.9, hr * 0.5, Math.cos(a) * hr * 0.8 - hr * 0.2, Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1, hr * 0.25, hr * 0.6, hr * 0.25), k, hairC); }
    if (H === 'mohawk') add('head', 'b', gBox(), X(0, hr * 0.85, -hr * 0.2, 0, 0, 0, hr * 0.25, hr * 0.55, hr * 1.7), k, hairC);
    if (H === 'tonsure') add('head', 'b', tcyl(hr * 1.02, hr * 0.95, hr * 0.42, 10), X(0, hr * 0.2, -hr * 0.05), k, hairC);
  }
  // beard meshes
  if (!coverFace) {
    const B = look.beard, k = 'hair';
    if (B === 'short' || B === 'full' || B === 'long' || B === 'forked') add('head', 'b', gBox(), X(0, -hr * 0.85, hr * 0.55, 0.3, 0, 0, hr * 1.05 * hj, hr * (B === 'short' ? 0.4 : 0.6), hr * 0.55), k, hairC);
    if (B === 'long') add('head', 'b', gCone(4), X(0, -hr * 1.55, hr * 0.62, Math.PI + 0.2, Math.PI / 4, 0, hr * 0.55, hr * 1.2, hr * 0.4), k, hairC);
    if (B === 'forked') for (const sx of [-1, 1]) add('head', 'b', gCone(4), X(sx * hr * 0.3, -hr * 1.45, hr * 0.62, Math.PI + 0.25, 0, sx * 0.15, hr * 0.2, hr * 0.9, hr * 0.2), k, hairC);
    if (B === 'full') for (const sx of [-1, 1]) add('head', 'b', gBox(), X(sx * hr * 0.78, -hr * 0.35, hr * 0.12, 0, 0, 0, hr * 0.22, hr * 0.7, hr * 0.6), k, hairC);
  }
  // helmets (head location)
  const hm = (geo, m4, reg, col) => add('head', 'head', geo, m4, reg, col);
  const hcol = it('head') && it('head').tier >= 2 ? mc : leatherC;
  if (headS === 'hood') { hm(gHemi(8), X(0, hr * 0.08, -hr * 0.05, -0.2, 0, 0, hr * 1.2 * hw, hr * 1.18, hr * 1.22), 'cloth', east ? pc : 0x6a5a48); hm(tcyl(hr * 1.25, hr * 1.1, hr * 0.9, 8), X(0, -hr * 1.1, -hr * 0.1), 'cloth', east ? pc : 0x6a5a48); }
  if (headS === 'pelt') { hm(gHemi(8), X(0, hr * 0.15, -hr * 0.05, -0.2, 0, 0, hr * 1.2, hr * 1.1, hr * 1.25), 'fur', 0x8a7a68); hm(gBox(), X(0, hr * 0.85, hr * 0.85, -0.3, 0, 0, hr * 0.7, hr * 0.45, hr * 0.9), 'fur', 0x8a7a68); for (const sx of [-1, 1]) hm(gCone(4), X(sx * hr * 0.55, hr * 1.15, hr * 0.15, 0, 0, sx * -0.3, hr * 0.22, hr * 0.45, hr * 0.15), 'fur', 0x6a5a48); hm(gBox(), X(0, -hr * 0.4, -hr * 1.3, 0.2, 0, 0, hr * 1.8, hr * 1.6, hr * 0.15), 'fur', 0x8a7a68); }
  if (headS === 'cap') { hm(gHemi(8), X(0, hr * 0.18, -hr * 0.04, -0.12, 0, 0, hr * 1.12 * hw, hr * 0.95, hr * 1.14), 'leather', leatherC); hm(tcyl(hr * 1.14 * hw, hr * 1.14 * hw, hr * 0.12, 8), X(0, hr * 0.1, -hr * 0.04), 'leather', leatherD); }
  if (headS === 'jingasa') { hm(gCone(6), X(0, hr * 1.05, 0, 0, 0, 0, hr * 2.7, hr * 0.85, hr * 2.7), 'lamellar', 0x303034); hm(gCyl(6), X(0, hr * 0.62, 0, 0, 0, 0, hr * 2.68, hr * 0.06, hr * 2.68), 'flat', 0x202024); }
  if (headS === 'kettle') { hm(gHemi(8), X(0, hr * 0.2, 0, 0, 0, 0, hr * 1.2, hr * 1.15, hr * 1.2), 'plate', mc); hm(tcyl(hr * 2.0, hr * 1.7, hr * 0.18, 10), X(0, hr * 0.12, 0), 'plate', mc); }
  if (headS === 'nasal') { hm(gCone(8), X(0, hr * 0.85, -hr * 0.02, 0, 0, 0, hr * 1.17, hr * 1.4, hr * 1.2), 'plate', mc); hm(tcyl(hr * 1.18, hr * 1.18, hr * 0.42, 8), X(0, hr * 0.0, -hr * 0.02), 'plate', mc); hm(gBox(), X(0, -hr * 0.2, hr * 1.18, 0, 0, 0, hr * 0.22, hr * 0.85, hr * 0.12), 'plate', mc); hm(gCone(8), X(0, -hr * 0.85, -hr * 0.2, Math.PI, 0, 0, hr * 1.25, hr * 1.0, hr * 1.25), 'mail', mc); }
  if (headS === 'horned') { hm(gCone(6), X(0, hr * 0.9, 0, 0, 0, 0, hr * 1.18, hr * 1.5, hr * 1.2), 'plate', 0x6a6a70); hm(tcyl(hr * 1.2, hr * 1.2, hr * 0.3, 6), X(0, hr * 0.05, 0), 'gold', gold); hm(gBox(), X(0, -hr * 0.25, hr * 1.15, 0, 0, 0, hr * 0.25, hr * 0.9, hr * 0.12), 'plate', 0x6a6a70); for (const sx of [-1, 1]) { hm(gCone(5), X(sx * hr * 1.35, hr * 0.75, 0, 0, 0, -sx * 0.9, hr * 0.28, hr * 1.25, hr * 0.28), 'flat', 0xe0d4b8); hm(gCone(5), X(sx * hr * 1.85, hr * 1.45, 0, 0, 0, -sx * 0.1, hr * 0.17, hr * 0.7, hr * 0.17), 'flat', 0xe8dcc0); } }
  if (headS === 'kabuto') { const t3 = it('head').tier; hm(gHemi(10), X(0, hr * 0.15, 0, 0, 0, 0, hr * 1.2, hr * 1.12, hr * 1.2), 'lamellar', t3 >= 2 ? 0x2a2a30 : 0x5a2018); hm(tcyl(hr * 1.75, hr * 1.2, hr * 0.7, 10), X(0, -hr * 0.55, -hr * 0.12, 0, 0, 0, 1, 1, 0.9), 'lamellar', 0x2a2a30); for (const sx of [-1, 1]) hm(gCone(4), X(sx * hr * 0.55, hr * 1.25, hr * 0.6, 0.3, 0, -sx * 0.55, hr * 0.12, hr * 1.4, hr * 0.06), 'gold', gold); if (t3 >= 2) hm(gBox(), X(0, -hr * 0.45, hr * 0.95, 0, 0, 0, hr * 1.25, hr * 0.6, hr * 0.15), 'flat', 0x6a1010); }
  if (headS === 'greathelm') { hm(tcyl(hr * 1.2, hr * 1.22, hr * 2.3, 8), X(0, -hr * 1.05, 0), 'plate', mc); hm(gCyl(8), X(0, hr * 1.27, 0, 0, 0, 0, hr * 1.2, 0.01, hr * 1.2), 'plate', mc); hm(gBox(), X(0, hr * 0.22, hr * 1.2, 0, 0, 0, hr * 1.7, hr * 0.12, 0.02), 'dark', 0x111111); hm(gBox(), X(0, -hr * 0.2, hr * 1.24, 0, 0, 0, hr * 0.2, hr * 1.5, 0.02), look.extras.gold ? 'gold' : 'plate', look.extras.gold ? gold : mc); for (let i = 0; i < 3; i++) hm(gBox(), X(hr * 0.45, -hr * (0.3 + i * 0.22), hr * 1.22, 0, 0, 0, hr * 0.12, hr * 0.06, 0.02), 'dark', 0x111111); }
  if (headS === 'bascinet') { hm(gSph(8, 6), X(0, hr * 0.25, -hr * 0.1, 0, 0, 0, hr * 1.2, hr * 1.35, hr * 1.3), 'plate', mc); hm(gCone(6), X(0, -hr * 0.05, hr * 1.2, Math.PI / 2, 0, 0, hr * 0.85, hr * 1.2, hr * 0.85), 'plate', mc); hm(gBox(), X(0, hr * 0.12, hr * 1.38, 0, 0, 0, hr * 1.05, hr * 0.1, hr * 0.3), 'dark', 0x111111); hm(gCone(8), X(0, -hr * 1.05, -hr * 0.15, Math.PI, 0, 0, hr * 1.45, hr * 1.0, hr * 1.4), 'mail', mc); }
  if (look.extras.crest && helmCovers) hm(gSph(5, 4), X(0, hr * (headS === 'greathelm' ? 1.6 : 1.55), -hr * 0.1, 0, 0, 0, hr * 0.3, hr * 0.85, hr * 1.1), 'cloth', sc);
  // ---- limbs
  const g8 = girth;
  const LEN = { ua: boneLen(4, 5, s, wide), fa: boneLen(5, 6, s, wide), th: boneLen(10, 11, s, wide), sh: boneLen(11, 12, s, wide) };
  const legC = ch.peasant ? 0x5a4a38 : (legsS === 'none' || legsS === 'wraps') ? (east ? 0x2a2a34 : sc) : 0x4a4038;
  for (const sd of ['L', 'R']) {
    const sg = sd === 'L' ? 1 : -1;
    add('ua' + sd, 'b', tcyl(0.056 * s * g8, 0.046 * s * g8, LEN.ua, 6), X(), armBare ? 'skin' : 'cloth', sleeveC);
    add('ua' + sd, 'b', gSph(6, 4), X(0, LEN.ua * 0.45, 0.012 * s, 0, 0, 0, 0.05 * s * g8, LEN.ua * 0.3, 0.052 * s * g8), armBare ? 'skin' : 'cloth', sleeveC);
    add('fa' + sd, 'b', tcyl(0.047 * s * g8, 0.035 * s * g8, LEN.fa, 6), X(), armBare || bodyS === 'rags' ? 'skin' : 'cloth', armBare || bodyS === 'rags' ? skinC : sleeveC);
    add('th' + sd, 'b', tcyl(0.082 * s * g8, 0.058 * s * g8, LEN.th, 6), X(), 'cloth', legC);
    add('sh' + sd, 'b', tcyl(0.058 * s * g8, 0.04 * s * g8, LEN.sh, 6), X(), 'cloth', legC);
    add('sh' + sd, 'b', gSph(6, 4), X(0, LEN.sh * 0.72, -0.012 * s, 0, 0, 0, 0.055 * s * g8, LEN.sh * 0.22, 0.055 * s * g8), 'cloth', legC);
    // arms armor
    const am = (part, geo, m4, reg, col) => add(part, 'arms', geo, m4, reg, col);
    if (armsS === 'bracers') am('fa' + sd, tcyl(0.052 * s * g8, 0.042 * s * g8, LEN.fa * 0.7, 6), X(0, LEN.fa * 0.25, 0), 'leather', leatherC);
    if (armsS === 'mailarms') { am('ua' + sd, tcyl(0.062 * s * g8, 0.052 * s * g8, LEN.ua, 6), X(), 'mail', mc); am('fa' + sd, tcyl(0.053 * s * g8, 0.044 * s * g8, LEN.fa * 0.85, 6), X(), 'mail', mc); }
    if (armsS === 'platearms') { am('ua' + sd, gHemi(6), X(sg * 0.01 * s, LEN.ua * 0.05, 0, 0, 0, sg * 0.5, 0.1 * s * g8, 0.11 * s, 0.1 * s * g8), 'plate', mc); am('ua' + sd, tcyl(0.06 * s * g8, 0.05 * s * g8, LEN.ua * 0.7, 6), X(0, LEN.ua * 0.28, 0), 'plate', mc); am('fa' + sd, gSph(6, 4), X(0, 0, -0.015 * s, 0, 0, 0, 0.055 * s * g8, 0.05 * s, 0.06 * s * g8), 'plate', mc); am('fa' + sd, tcyl(0.054 * s * g8, 0.044 * s * g8, LEN.fa * 0.75, 6), X(0, LEN.fa * 0.2, 0), 'plate', mc); }
    if (armsS === 'sode') { const col = it('arms').tier >= 2 ? 0x34343c : pc; am('ua' + sd, gBox(), X(sg * 0.045 * s, LEN.ua * 0.3, 0, 0, 0, sg * 0.15, 0.025 * s, LEN.ua * 0.75, 0.15 * s), 'lamellar', col); am('fa' + sd, tcyl(0.05 * s * g8, 0.042 * s * g8, LEN.fa * 0.75, 6), X(0, LEN.fa * 0.2, 0), 'lamellar', 0x303038); }
    // legs armor
    const lm = (part, geo, m4, reg, col) => add(part, 'legs', geo, m4, reg, col);
    if (legsS === 'wraps') add('sh' + sd, 'b', tcyl(0.05 * s * g8, 0.043 * s * g8, LEN.sh * 0.55, 6), X(0, LEN.sh * 0.08, 0), 'cloth', 0xc8bca0);
    if (legsS === 'leatherlegs') { lm('th' + sd, tcyl(0.086 * s * g8, 0.064 * s * g8, LEN.th * 0.8, 6), X(0, LEN.th * 0.12, 0), 'leather', leatherC); lm('sh' + sd, tcyl(0.062 * s * g8, 0.046 * s * g8, LEN.sh * 0.7, 6), X(0, LEN.sh * 0.15, 0), 'leather', leatherC); }
    if (legsS === 'suneate') lm('sh' + sd, gBox(), X(0, LEN.sh * 0.45, 0.04 * s, 0, 0, 0, 0.1 * s * g8, LEN.sh * 0.65, 0.04 * s), 'lamellar', 0x303038);
    if (legsS === 'maillegs') { lm('th' + sd, tcyl(0.088 * s * g8, 0.064 * s * g8, LEN.th, 6), X(), 'mail', mc); lm('sh' + sd, tcyl(0.064 * s * g8, 0.047 * s * g8, LEN.sh, 6), X(), 'mail', mc); }
    if (legsS === 'platelegs') { lm('th' + sd, tcyl(0.09 * s * g8, 0.066 * s * g8, LEN.th * 0.75, 6), X(0, LEN.th * 0.12, 0.005), 'plate', mc); lm('sh' + sd, gSph(6, 4), X(0, 0, 0.03 * s, 0, 0, 0, 0.06 * s, 0.055 * s, 0.055 * s), 'plate', mc); lm('sh' + sd, tcyl(0.066 * s * g8, 0.048 * s * g8, LEN.sh * 0.78, 6), X(0, LEN.sh * 0.12, 0), 'plate', mc); }
    // hands: +Y out of the wrist
    const glove = glovesS === 'gloves' ? ['leather', leatherD] : glovesS === 'tekko' ? ['skin', skinC] : glovesS === 'mitts' ? ['mail', mc] : glovesS === 'gauntlets' ? ['plate', mc] : ['skin', skinC];
    add('hand' + sd, 'b', gBox(), X(0, 0.035 * s, 0, 0, 0, 0, 0.075 * s, 0.07 * s, 0.035 * s), glove[0], glove[1]);
    add('hand' + sd, 'b', gBox(), X(0, 0.08 * s, 0.012 * s, 0.5, 0, 0, 0.074 * s, 0.045 * s, 0.045 * s), glove[0], glove[1]);
    add('hand' + sd, 'b', gBox(), X(sg * 0.035 * s, 0.045 * s, 0.025 * s, 0.4, 0, sg * 0.5, 0.025 * s, 0.05 * s, 0.025 * s), glove[0], glove[1]);
    if (glovesS === 'gauntlets' || glovesS === 'tekko') add('hand' + sd, 'b', tcyl(0.055 * s, 0.045 * s, 0.07 * s, 6), X(0, -0.04 * s, 0), glovesS === 'tekko' ? 'lamellar' : 'plate', glovesS === 'tekko' ? 0x303038 : mc);
    // feet: +Z forward, origin at the ankle
    const bootC = bootsS === 'boots' || bootsS === 'tallboots' ? ['leather', 0x5a3a22] : bootsS === 'sabatons' ? ['plate', mc] : bootsS === 'waraji' ? ['skin', skinC] : ['skin', skinC];
    const fg = new T.BoxGeometry(0.095 * s, 0.075 * s, 0.25 * s, 1, 1, 2); const fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) if (fp.getZ(i) > 0.03 * s && fp.getY(i) > 0) fp.setY(i, fp.getY(i) * 0.1); fg.computeVertexNormals();
    add('foot' + sd, 'b', fg, X(0, 0, 0.05 * s), bootC[0], bootC[1]);
    add('foot' + sd, 'b', gBox(), X(0, -0.035 * s, 0.05 * s, 0, 0, 0, 0.1 * s, 0.015 * s, 0.26 * s), bootsS === 'waraji' ? 'straw' : 'dark', bootsS === 'waraji' ? 0xd8c890 : 0x2a2018);
    if (bootsS === 'tallboots' || bootsS === 'sabatons') add('sh' + sd, 'b', tcyl(0.06 * s * g8, 0.052 * s * g8, LEN.sh * 0.35, 6), X(0, LEN.sh * 0.65, 0), bootC[0], bootC[1]);
    if (bootsS === 'boots') add('sh' + sd, 'b', tcyl(0.052 * s * g8, 0.048 * s * g8, LEN.sh * 0.22, 6), X(0, LEN.sh * 0.78, 0), bootC[0], bootC[1]);
  }
  // ---- weapon and off hand
  const ornate = !!look.extras.ornate, wcol = ch.wTier === 0 || GE.WEAPONS[ch.weapon].rusty ? 0x8a6048 : look.metal === 'gilt' ? 0xd8c890 : 0xd8dce2;
  weaponPieces((geo, m4, reg, col) => add('weapon', 'b', geo, m4, reg, col), ch.weapon, { metal: wcol, fit: ornate || look.extras.gold ? gold : 0x5a5a60, wood: 0x6a4a2a, ornate });
  if (ch.off === 'dual') weaponPieces((geo, m4, reg, col) => add('off', 'b', geo, m4, reg, col), ch.weapon, { metal: wcol, fit: ornate ? gold : 0x5a5a60, wood: 0x6a4a2a, ornate });
  else if (GE.SHIELDS[ch.off]) shieldPieces((geo, m4, reg, col) => add('off', 'b', geo, m4, reg, col), ch.off, { metal: mc, fit: look.extras.gold ? gold : 0x6a6a70, wood: 0x7a5a38 });
  // assemble: one mesh per part per material key
  const armor = { head: [], torso: [], arms: [], legs: [] };
  for (const p of parts) for (const key in lists[p]) {
    const mesh = new T.Mesh(merge(lists[p][key]), key === 'b' ? base : armorMat[key]); mesh.castShadow = true; P[p].add(mesh);
    if (armor[key]) armor[key].push(mesh);
  }
  P.handL.userData.len = 1;
  if (spec.ring != null) { const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 16), new T.MeshBasicMaterial({ color: spec.ring, transparent: true, opacity: 0.6, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; ring.renderOrder = 2; root.add(ring); P.ring = ring; }
  const blob = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: TX.shadow, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; root.add(blob); P.blob = blob;
  P.off.visible = !!ch.off;
  return { root, P, armor, armorMat, base, atlas, cls: ch.cls, s, off: ch.off, dentSeen: { head: 1, torso: 1, arms: 1, legs: 1 } };
}
// ---------------------------------------------------------------- weapons (+Y from the hand along the blade, edge toward +Z)
function weaponPieces(add, id, c) {
  const w = GE.WEAPONS[id] || GE.WEAPONS.longsword, L = w.len, B = w.butt, lk = w.look, M = c.metal, F = c.fit, Wd = c.wood;
  const grip = (len, r) => add(tcyl(r || 0.016, r || 0.016, len, 6), X(0, -len + 0.02, 0), 'wrap', 0xffffff);
  const haft = (y0, y1, r) => add(tcyl(r || 0.018, (r || 0.018) * 0.9, y1 - y0, 6), X(0, y0, 0), 'wood', Wd);
  const pommel = (y, r) => add(gSph(6, 4), X(0, y, 0, 0, 0, 0, r, r, r), c.ornate ? 'gold' : 'plate', F);
  const guard = (y, wz, h) => add(gBox(), X(0, y, 0, 0, 0, 0, 0.022, h || 0.025, wz), c.ornate ? 'gold' : 'plate', F);
  const blade = (len, w0, w1, curve, th, y0) => add(bladeGeo(len, w0, w1, curve, th, y0, 6), X(), 'blade', M);
  if (lk === 'knife') { grip(0.1, 0.015); guard(0.01, 0.05, 0.015); blade(L - 0.02, 0.026, 0.018, 0.01, 0.004, 0.02); }
  else if (lk === 'rondel') { grip(0.11, 0.014); for (const y of [0.012, -0.1]) add(gCyl(8), X(0, y, 0, 0, 0, 0, 0.032, 0.012, 0.032), 'plate', F); blade(L - 0.02, 0.016, 0.01, 0, 0.007, 0.02); }
  else if (lk === 'seax') { grip(0.12, 0.016); guard(0.01, 0.045, 0.012); blade(L - 0.02, 0.036, 0.03, -0.015, 0.005, 0.02); }
  else if (lk === 'club') { add(tcyl(0.022, 0.045, L + B, 6), X(0, -B, 0), 'wood', 0x7a5a38); for (let i = 0; i < 4; i++) add(gSph(5, 3), X((i % 2 ? 1 : -1) * 0.03, L * (0.5 + i * 0.13), 0.01, 0, 0, 0, 0.022, 0.03, 0.022), 'wood', 0x5a4028); }
  else if (lk === 'arming' || lk === 'longsword' || lk === 'bastard' || lk === 'greatsword') {
    const gl = lk === 'arming' ? 0.1 : lk === 'greatsword' ? 0.34 : lk === 'bastard' ? 0.18 : 0.22;
    grip(gl, lk === 'greatsword' ? 0.02 : 0.017); pommel(-gl, lk === 'greatsword' ? 0.04 : 0.032); guard(0.012, lk === 'greatsword' ? 0.4 : lk === 'arming' ? 0.2 : 0.26);
    if (lk === 'greatsword') for (const sz of [-1, 1]) add(gCone(4), X(0, 0.12, sz * 0.035, 0, 0, 0, 0.012, 0.03, 0.012), 'plate', F);
    blade(L - 0.03, lk === 'greatsword' ? 0.06 : 0.048, 0.02, 0, 0.007, 0.03);
  }
  else if (lk === 'falchion') { grip(0.11, 0.017); pommel(-0.11, 0.03); guard(0.012, 0.16); blade(L - 0.03, 0.042, 0.065, 0.035, 0.006, 0.03); }
  else if (lk === 'messer') { add(gBox(), X(0, -0.06, 0, 0, 0, 0, 0.024, 0.14, 0.034), 'wood', 0x4a3020); guard(0.012, 0.15); add(gCone(4), X(0.02, 0.03, 0, 0, 0, -1.4, 0.008, 0.04, 0.008), 'plate', F); blade(L - 0.03, 0.042, 0.034, 0.05, 0.005, 0.03); }
  else if (lk === 'saber') { grip(0.11, 0.016); add(gBox(), X(0, -0.11, 0.015, 0, 0, 0, 0.02, 0.025, 0.05), 'plate', F); guard(0.012, 0.11); blade(L - 0.03, 0.032, 0.026, 0.1, 0.005, 0.03); }
  else if (lk === 'katana' || lk === 'nodachi') { const gl = lk === 'katana' ? 0.27 : 0.36; grip(gl, 0.017); add(gCyl(8), X(0, -gl, 0, 0, 0, 0, 0.019, 0.02, 0.019), c.ornate ? 'gold' : 'plate', F); add(gCyl(8), X(0, 0.03, 0, 0, 0, 0, 0.046, 0.012, 0.046), c.ornate ? 'gold' : 'dark', c.ornate ? F : 0x222222); blade(L - 0.05, 0.032, 0.026, lk === 'katana' ? 0.05 : 0.07, 0.006, 0.045); }
  else if (['handaxe', 'beard', 'woodaxe', 'dane'].includes(lk)) {
    haft(-B, L + 0.02, lk === 'dane' ? 0.019 : 0.017); const hy = L - (lk === 'dane' ? 0.1 : 0.06), hw = lk === 'handaxe' ? 0.1 : lk === 'dane' ? 0.24 : lk === 'woodaxe' ? 0.14 : 0.16, hh = lk === 'dane' ? 0.2 : lk === 'handaxe' ? 0.08 : 0.11;
    add(gBox(), X(0, hy, hw / 2 + 0.01, 0, 0, 0, 0.022, hh * 0.6, hw), 'plate', M); add(gBox(), X(0, hy, hw + 0.012, 0, 0, 0, 0.012, hh, 0.03), 'blade', M);
    if (lk === 'beard' || lk === 'dane') add(gCone(4), X(0, hy - hh * 0.45, hw * 0.85, 0, 0, 0.15, 0.012, hh * 0.7, 0.05), 'blade', M);
    add(gBox(), X(0, hy, -0.02, 0, 0, 0, 0.03, 0.05, 0.03), 'plate', M);
    if (lk !== 'woodaxe') for (let i = 0; i < 3; i++) add(tcyl(0.021, 0.021, 0.04, 6), X(0, -B + 0.03 + i * 0.07, 0), 'wrap', 0xffffff);
  }
  else if (lk === 'mace') { haft(-B, L - 0.04, 0.016); add(tcyl(0.02, 0.02, 0.1, 6), X(0, -0.08, 0), 'wrap', 0xffffff); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(gBox(), X(Math.sin(a) * 0.03, L - 0.06, Math.cos(a) * 0.03, 0, a, 0, 0.006, 0.11, 0.05), 'plate', M); } add(gCone(6), X(0, L + 0.02, 0, 0, 0, 0, 0.025, 0.05, 0.025), 'plate', M); }
  else if (lk === 'star') { haft(-B, L - 0.05, 0.018); add(tcyl(0.021, 0.021, 0.1, 6), X(0, -0.08, 0), 'wrap', 0xffffff); add(gSph(6, 4), X(0, L - 0.02, 0, 0, 0, 0, 0.06, 0.06, 0.06), 'iron', M); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = i % 2 ? 0.5 : -0.5; add(gCone(4), X(Math.sin(a) * Math.cos(b) * 0.07, L - 0.02 + Math.sin(b) * 0.06, Math.cos(a) * Math.cos(b) * 0.07, Math.cos(a) * 1.57 * Math.cos(b), 0, -Math.sin(a) * 1.57, 0.012, 0.045, 0.012), 'plate', M); } }
  else if (lk === 'hammer' || lk === 'lucerne') { haft(-B, L + 0.02, 0.019); const hy = L - 0.08; add(gBox(), X(0, hy, -0.06, 0, 0, 0, 0.05, 0.06, 0.09), 'plate', M); add(gCone(4), X(0, hy, 0.09, Math.PI / 2, 0, 0, 0.025, 0.16, 0.025), 'plate', M); add(gCone(4), X(0, L + 0.08, 0, 0, 0, 0, 0.02, lk === 'lucerne' ? 0.28 : 0.13, 0.02), 'blade', M); for (const y of [hy - 0.08, hy + 0.06]) add(tcyl(0.023, 0.023, 0.02, 6), X(0, y, 0), 'plate', F); }
  else if (lk === 'maul') { haft(-B, L - 0.06, 0.022); for (let i = 0; i < 3; i++) add(tcyl(0.025, 0.025, 0.05, 6), X(0, -0.12 + i * 0.12, 0), 'wrap', 0xffffff); add(gBox(), X(0, L - 0.06, 0, 0, 0, 0, 0.13, 0.15, 0.27), 'iron', 0x5a5e66); add(gBox(), X(0, L - 0.06, 0, 0, 0, 0, 0.14, 0.03, 0.28), 'plate', F); add(gCone(4), X(0, L + 0.06, 0, 0, 0, 0, 0.035, 0.12, 0.035), 'iron', 0x5a5e66); }
  else if (lk === 'flail' || lk === 'warflail') {
    const hl = lk === 'flail' ? L * 0.5 : L * 0.62; haft(-B, hl, lk === 'flail' ? 0.017 : 0.02); add(tcyl(0.02, 0.02, 0.1, 6), X(0, -0.08, 0), 'wrap', 0xffffff);
    if (lk === 'flail') { for (let i = 0; i < 4; i++) add(gBox(), X(0, hl + 0.03 + i * 0.05, 0, 0, i * 0.8, 0, 0.012, 0.04, 0.025), 'iron', 0x6a6a70); add(gSph(6, 4), X(0, L - 0.02, 0, 0, 0, 0, 0.055, 0.055, 0.055), 'iron', 0x5a5a60); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(gCone(4), X(Math.sin(a) * 0.065, L - 0.02, Math.cos(a) * 0.065, Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57, 0.012, 0.04, 0.012), 'plate', M); } }
    else { add(gBox(), X(0, hl + 0.02, 0, 0, 0, 0, 0.03, 0.04, 0.03), 'iron', 0x5a5a60); add(tcyl(0.026, 0.026, L - hl - 0.04, 6), X(0, hl + 0.04, 0.02, 0.12, 0, 0), 'wood', 0x5a4028); for (let i = 0; i < 3; i++) add(tcyl(0.03, 0.03, 0.025, 6), X(0, hl + 0.1 + i * 0.15, 0.03, 0.12, 0, 0), 'iron', 0x6a6a70); }
  }
  else if (lk === 'fork') { haft(-B, L - 0.22, 0.017); add(gBox(), X(0, L - 0.22, 0, 0, 0, 0, 0.02, 0.025, 0.16), 'iron', M); for (const z of [-0.07, 0, 0.07]) add(gCone(4), X(0, L - 0.1, z, 0, 0, 0, 0.008, 0.24, 0.008), 'iron', M); }
  else if (lk === 'spear' || lk === 'boar') { haft(-B, L - 0.28, 0.017); add(gCone(6), X(0, L - 0.3, 0, Math.PI, 0, 0, 0.022, 0.06, 0.022), 'iron', M); add(bladeGeo(0.3, 0.05, 0.03, 0, 0.008, L - 0.3, 5), X(), 'blade', M); if (lk === 'boar') add(gBox(), X(0, L - 0.32, 0, 0, 0, 0, 0.015, 0.02, 0.16), 'iron', M); add(gCone(6), X(0, -B, 0, Math.PI, 0, 0, 0.02, 0.05, 0.02), 'iron', 0x6a6a70); }
  else if (lk === 'naginata' || lk === 'glaive') { haft(-B, L - 0.48, lk === 'glaive' ? 0.019 : 0.018); add(gCyl(6), X(0, L - 0.5, 0, 0, 0, 0, 0.024, 0.05, 0.024), c.ornate ? 'gold' : 'plate', F); add(gCyl(6), X(0, -B, 0, 0, 0, 0, 0.022, 0.05, 0.022), 'plate', F); add(bladeGeo(0.5, lk === 'glaive' ? 0.07 : 0.05, 0.045, 0.09, 0.006, L - 0.5, 6), X(), 'blade', M); }
  else if (lk === 'halberd' || lk === 'bardiche') {
    haft(-B, L - 0.1, 0.019); const hy = L - 0.25;
    if (lk === 'halberd') { add(gBox(), X(0, hy, 0.09, 0, 0, 0, 0.012, 0.2, 0.16), 'blade', M); add(gCone(4), X(0, hy, -0.12, -Math.PI / 2 - 0.3, 0, 0, 0.015, 0.14, 0.015), 'iron', M); add(bladeGeo(0.35, 0.04, 0.025, 0, 0.007, L - 0.2, 5), X(), 'blade', M); }
    else { add(gBox(), X(0, hy - 0.05, 0.08, 0, 0, 0, 0.012, 0.5, 0.12), 'blade', M); add(gCone(4), X(0, hy + 0.22, 0.08, 0, 0, 0, 0.01, 0.12, 0.06), 'blade', M); }
    for (const y of [hy - 0.2, hy + 0.1]) add(tcyl(0.023, 0.023, 0.03, 6), X(0, y, 0), 'plate', F);
  }
  else { grip(0.2); blade(L, 0.05, 0.02, 0, 0.007, 0.03); }
}
// shields: +Z out of the face, +Y up, origin at the hand
function shieldUV(geo) { geo.computeBoundingBox(); const b = geo.boundingBox, uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y)); return geo; }
function shieldShape(kind) {
  const s = new T.Shape();
  if (kind === 'heater') { s.moveTo(-0.28, 0.3); s.lineTo(0.28, 0.3); s.lineTo(0.28, 0.05); s.quadraticCurveTo(0.26, -0.3, 0, -0.45); s.quadraticCurveTo(-0.26, -0.3, -0.28, 0.05); s.closePath(); }
  else { s.moveTo(0, 0.42); s.quadraticCurveTo(0.31, 0.42, 0.31, 0.16); s.quadraticCurveTo(0.28, -0.3, 0, -0.62); s.quadraticCurveTo(-0.28, -0.3, -0.31, 0.16); s.quadraticCurveTo(-0.31, 0.42, 0, 0.42); }
  return s;
}
function shieldPieces(add, id, c) {
  const sh = GE.SHIELDS[id]; const z0 = 0.05;
  if (id === 'buckler') { add(gCyl(10), X(0, 0, z0, Math.PI / 2, 0, 0, sh.r, 0.02, sh.r), 'plate', c.metal); add(gHemi(8), X(0, 0, z0 + 0.01, Math.PI / 2, 0, 0, 0.06, 0.04, 0.06), 'plate', c.fit); return; }
  if (id === 'round_shield') {
    add(gCyl(12), X(0, 0, z0, Math.PI / 2, 0, 0, sh.r, 0.022, sh.r), 'wood', c.wood);
    add(shieldUV(new T.CircleGeometry(sh.r * 0.96, 12)), X(0, 0, z0 + 0.022), 'herald', 0xffffff);
    add(tcyl(sh.r + 0.012, sh.r + 0.012, 0.03, 12), X(0, 0, z0 - 0.015, Math.PI / 2, 0, 0), 'iron', 0x5a5a60);
    add(gHemi(8), X(0, 0, z0 + 0.012, Math.PI / 2, 0, 0, 0.075, 0.06, 0.075), 'plate', c.fit); return;
  }
  const shp = shieldShape(id === 'kite' ? 'kite' : 'heater');
  const ext = new T.ExtrudeGeometry(shp, { depth: 0.03, bevelEnabled: false, curveSegments: 3 }); add(ext, X(0, -0.02, z0 - 0.03), 'wood', c.wood);
  add(shieldUV(new T.ShapeGeometry(shp, 3)), X(0, -0.02, z0 + 0.008), 'herald', 0xffffff);
}
// ---------------------------------------------------------------- pose the model from the ragdoll points
const _m = new T.Matrix4(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3();
function orient(obj, a, b, ref) {
  _y.subVectors(b, a); const l = _y.length(); if (l < 1e-5) return 0; _y.multiplyScalar(1 / l);
  _x.copy(ref).addScaledVector(_y, -ref.dot(_y)); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).addScaledVector(_y, -_y.x); _x.normalize();
  _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m); obj.position.copy(a); return l;
}
const V = () => new T.Vector3();
const pv = Array.from({ length: 18 }, V), tA = V(), tB = V(), tL = V(), tU = V(), tF = V(), up = new T.Vector3(0, 1, 0);
function pose(FM, rd) {
  const p = rd.p; for (let i = 0; i < 18; i++) pv[i].set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  const P = FM.P;
  tU.subVectors(pv[2], pv[0]).normalize(); tL.subVectors(pv[4], pv[7]); tL.addScaledVector(tU, -tL.dot(tU)).normalize(); tF.crossVectors(tL, tU);
  _m.makeBasis(tL, tU, tF); P.torso.quaternion.setFromRotationMatrix(_m); P.torso.position.copy(pv[0]);
  tA.subVectors(pv[3], pv[2]).normalize(); _x.copy(tL).addScaledVector(tA, -tL.dot(tA)).normalize(); _z.crossVectors(_x, tA); _m.makeBasis(_x, tA, _z); P.head.quaternion.setFromRotationMatrix(_m); P.head.position.copy(pv[3]);
  orient(P.neck, pv[1].clone().lerp(pv[2], 0.4), pv[3], tL);
  const seg = (name, a, b) => orient(P[name], pv[a], pv[b], tL);
  seg('uaL', 4, 5); seg('faL', 5, 6); seg('uaR', 7, 8); seg('faR', 8, 9); seg('thL', 10, 11); seg('shL', 11, 12); seg('thR', 13, 14); seg('shR', 14, 15);
  orient(P.handL, pv[6], tA.subVectors(pv[6], pv[5]).add(pv[6]), tL); orient(P.handR, pv[9], tB.subVectors(pv[9], pv[8]).add(pv[9]), tL);
  _z.set(tF.x, 0, tF.z).normalize(); _y.set(0, 1, 0); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z);
  P.footL.quaternion.setFromRotationMatrix(_m); P.footR.quaternion.setFromRotationMatrix(_m); P.footL.position.copy(pv[12]); P.footR.position.copy(pv[15]);
  P.footL.position.y = Math.max(0.04 * FM.s, pv[12].y - 0.01); P.footR.position.y = Math.max(0.04 * FM.s, pv[15].y - 0.01);
  orient(P.weapon, pv[9], pv[16], tL);
  if (FM.off === 'dual') orient(P.off, pv[6], pv[17], tL);
  else if (FM.off) { _z.subVectors(pv[17], pv[6]).normalize(); _y.copy(up).addScaledVector(_z, -up.dot(_z)); if (_y.lengthSq() < 1e-4) _y.copy(tU); _y.normalize(); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z); P.off.quaternion.setFromRotationMatrix(_m); P.off.position.copy(pv[6]); }
  P.blob.position.set(pv[0].x, 0.012, pv[0].z); if (P.ring) P.ring.position.set(pv[0].x, 0.015, pv[0].z);
  const h = Math.max(0, pv[0].y); P.blob.material.opacity = Math.max(0.15, 1 - h * 0.3);
}
function syncArmor(FM, armorState) {
  const off = [];
  for (const l of ['head', 'torso', 'arms', 'legs']) {
    const a = armorState[l], mat = FM.armorMat[l]; if (!FM.armor[l].length) continue;
    if (a.tier <= 0 || a.int <= 0) { for (const m of FM.armor[l]) if (m.visible) { m.visible = false; off.push(m); } continue; }
    if (a.int < FM.dentSeen[l] - 0.05) {
      FM.dentSeen[l] = a.int; mat.color.setScalar(0.5 + 0.5 * a.int);
      for (const m of FM.armor[l]) { m.rotation.z += (Math.random() - 0.5) * 0.1 * (1 - a.int); m.rotation.x += (Math.random() - 0.5) * 0.06 * (1 - a.int); }
    }
  }
  return off;
}
function dispose(FM) { FM.root.traverse((o) => { if (o.isMesh && o.geometry && !Object.values(GC).includes(o.geometry)) o.geometry.dispose(); }); FM.atlas.dispose(); FM.base.dispose(); for (const k in FM.armorMat) FM.armorMat[k].dispose(); }
// a standalone weapon (weapon racks, menus)
let _gen = null;
function genericMat() { if (!_gen) { texInit(); _gen = new T.MeshLambertMaterial({ map: fighterAtlas(GE.CLASSES.knight.look), vertexColors: true, flatShading: true }); } return _gen; }
function weaponMesh(id) { const list = []; const addw = (geo, m4, reg, col) => list.push(prep(geo, m4, REG[reg] || REG.flat, col)); if (GE.SHIELDS[id]) shieldPieces(addw, id, { metal: 0xc4c9d0, fit: 0x6a6a70, wood: 0x7a5a38 }); else weaponPieces(addw, id, { metal: GE.WEAPONS[id].rusty ? 0x8a6048 : 0xd8dce2, fit: 0x5a5a60, wood: 0x6a4a2a }); const m = new T.Mesh(merge(list), genericMat()); m.castShadow = true; return m; }
// ---------------------------------------------------------------- arena builder: pieces merged per texture, shading baked into vertex colors
function boxG(w, h, d, tile) {
  const g = new T.BoxGeometry(w, h, d); const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const f = dims[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * f[0] / tile, uv.getY(i) * f[1] / tile); } return g;
}
function AB() { this.m = new Map(); this.cust = new Map(); }
AB.prototype.add = function (tex, geo, m4, tint, o) {
  o = o || {}; const key = (typeof tex === 'string' ? tex : tex.uuid) + (o.shadow ? '|s' : '') + (o.basic ? '|b' : '') + (o.side ? '|d' : '');
  if (typeof tex !== 'string') this.cust.set(key, tex);
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m4);
  if (o.su || o.sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (o.su || 1), uv.getY(i) * (o.sv || 1)); }
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3); _c.set(tint == null ? 0xffffff : tint).convertSRGBToLinear();
  const j = 1 + (rnd() - 0.5) * (o.jit == null ? 0.12 : o.jit);
  for (let i = 0; i < n; i++) { const y = p.getY(i); const ao = o.noAo ? 1 : 0.66 + 0.34 * clamp((y - (o.y0 || 0)) / (o.aoH || 2.4) + 0.08, 0, 1); col[i * 3] = _c.r * ao * j; col[i * 3 + 1] = _c.g * ao * j; col[i * 3 + 2] = _c.b * ao * j; }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!this.m.has(key)) this.m.set(key, { tex, list: [], o }); this.m.get(key).list.push(g);
};
AB.prototype.box = function (tex, x, y, z, w, h, d, ry, tint, o) { o = o || {}; this.add(tex, boxG(w, h, d, o.tile || 2), X(x, y, z, o.rx || 0, ry || 0, o.rz || 0), tint, o); };
AB.prototype.cyl = function (tex, x, y, z, r0, r1, h, n, tint, o) { o = o || {}; const g = new T.CylinderGeometry(r1, r0, h, n || 8, 1, !!o.open); this.add(tex, g, X(x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0), tint, Object.assign({ su: Math.max(1, Math.round(2 * Math.PI * Math.max(r0, r1) / (o.tile || 2))), sv: h / (o.tile || 2) }, o)); };
AB.prototype.cone = function (tex, x, y, z, r, h, n, tint, o) { o = o || {}; this.add(tex, new T.ConeGeometry(r, h, n || 8, 1), X(x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0), tint, Object.assign({ su: Math.max(1, Math.round(r * 3)), sv: Math.max(1, h / 2) }, o)); };
AB.prototype.plane = function (tex, x, y, z, w, d, tint, o) { o = o || {}; const g = new T.PlaneGeometry(w, d, o.seg || 1, o.seg || 1); g.rotateX(-Math.PI / 2); this.add(tex, g, X(x, y, z, 0, o.ry || 0, 0), tint, Object.assign({ su: w / (o.tile || 2), sv: d / (o.tile || 2), noAo: true }, o)); };
AB.prototype.done = function (group) {
  for (const [key, e] of this.m) {
    const map = typeof e.tex === 'string' ? TX[e.tex] : e.tex; const mat = e.o.basic ? new T.MeshBasicMaterial({ map, vertexColors: true, side: e.o.side ? T.DoubleSide : T.FrontSide, fog: true }) : LM(map, e.o.side ? { side: T.DoubleSide } : null);
    const mesh = new T.Mesh(merge(e.list), mat); mesh.castShadow = !!e.o.shadow; mesh.receiveShadow = true; group.add(mesh);
  }
};
function sky(g, top, mid, bot) {
  const geo = new T.SphereGeometry(160, 16, 10); const col = []; const pa = geo.attributes.position; const ct = new T.Color(top), cm = new T.Color(mid), cb = new T.Color(bot), c = new T.Color();
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 160; if (y > 0.02) c.copy(cm).lerp(ct, Math.min(1, (y - 0.02) * 2.4)); else c.copy(cm).lerp(cb, Math.min(1, -y * 4 + 0.1)); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; g.add(m); return m;
}
const bannerCache = new Map();
function bannerTex(look) { const k = JSON.stringify(look); if (!bannerCache.has(k)) bannerCache.set(k, pix(32, 64, (g) => { drawHerald(g, 0, 0, 32, 54, look); g.fillStyle = hex(palC(look.s)); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 8, 54); g.lineTo(i * 8 + 4, 62); g.lineTo(i * 8 + 8, 54); g.fill(); } })); return bannerCache.get(k); }
// low-poly crowd figure (instanced)
let crowdGeo = null;
function crowdFigure() { if (crowdGeo) return crowdGeo; const list = []; const a = (geo, m4, col) => list.push(prep(geo, m4, null, col)); a(tcyl(0.17, 0.2, 0.75, 5), X(0, 0, 0), 0xffffff); a(gSph(5, 4), X(0, 0.88, 0, 0, 0, 0, 0.12, 0.14, 0.12), 0xe0b090); a(gBox(), X(0.2, 0.6, 0.05, 0, 0, 0.3, 0.07, 0.35, 0.07), 0xffffff); a(gBox(), X(-0.2, 0.6, 0.05, 0, 0, -0.3, 0.07, 0.35, 0.07), 0xffffff); crowdGeo = merge(list); return crowdGeo; }
const SCOL = [0x7a4a3a, 0x4a5a6a, 0x8a7a4a, 0x6a3a3a, 0x3a5a3a, 0x8a8070, 0x5a4a6a, 0x9a6a3a];
function crowdMesh(list, tint) { const geo = crowdFigure(); const im = new T.InstancedMesh(geo, LM(TX.cloth), list.length); const o = new T.Object3D(); list.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(0, t[3], 0); const sc = 0.85 + rnd() * 0.25; o.scale.set(sc, sc, sc); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new T.Color(tint || SCOL[(rnd() * SCOL.length) | 0])); }); im.userData.base = list.map((t) => t.slice()); return im; }
function buildArena(id, scene) {
  texInit(); seed = 7;
  const A = window.HGSSim.ARENAS[id] || window.HGSSim.ARENAS.courtyard;
  const g = new T.Group(); scene.add(g); const B = new AB();
  const lights = [], flames = [], crowds = [];
  const hemi = new T.HemisphereLight(0xc8d0e8, 0x605040, 1.0); g.add(hemi);
  const sun = new T.DirectionalLight(0xfff0dd, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc2 = sun.shadow.camera; sc2.left = -15; sc2.right = 15; sc2.top = 15; sc2.bottom = -15; sc2.near = 1; sc2.far = 70; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; g.add(sun); g.add(sun.target);
  const torch = (x, y, z, light) => { B.cyl('timber', x, y - 0.5, z, 0.04, 0.05, 0.55, 5, 0x4a3420); B.cyl('iron', x, y, z, 0.1, 0.07, 0.12, 6, 0x3a3a3a); flames.push({ x, y: y + 0.14, z, r: 0.06, rate: 14, s: 0.7 }); if (light) addLight(x, y + 0.35, z, 0xff9040, 5, 10); };
  const addLight = (x, y, z, c, i, d) => { if (lights.length >= 3) return; const l = new T.PointLight(c, i, d, 1.5); l.position.set(x, y, z); g.add(l); lights.push({ l, base: i, ph: rnd() * 10 }); };
  const banner = (x, y, z, ry, look, w, h) => B.add(bannerTex(look), new T.PlaneGeometry(w || 1.1, h || 2.4), X(x, y, z, 0, ry, 0), 0xffffff, { side: true, noAo: true });
  const fireZones = () => { for (const f of A.fires || []) { B.cyl('dirt', f.x, 0.005, f.z, f.r * 1.05, f.r, 0.02, 10, 0x2a1a10, { noAo: true }); for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, r = rnd() * f.r * 0.7; B.box('timber', f.x + Math.cos(a) * r, 0.06, f.z + Math.sin(a) * r, 0.1, 0.1, 0.6, a, 0x2a1a10, { rx: 0.1 }); } flames.push({ x: f.x, y: 0.1, z: f.z, r: f.r * 0.8, rate: 50 * f.r, s: 1.6, smoke: true }); addLight(f.x, 1.2, f.z, 0xff7a30, 7, 12); } };
  const mudZones = (col) => { for (const z of A.mud || []) { const geo = new T.CircleGeometry(z.r, 10); geo.rotateX(-Math.PI / 2); B.add('mud', geo, X(z.x, 0.01, z.z), col || 0x3a2a1a, { noAo: true, su: z.r, sv: z.r }); } };
  const obstacleProps = (kind) => { for (const o of A.obstacles || []) { if (kind === 'pillar') { B.cyl('stone', o.x, 0, o.z, o.r + 0.12, o.r + 0.12, 0.4, 8, 0x8a8478); B.cyl('stone', o.x, 0.4, o.z, o.r, o.r * 0.92, 5.4, 8, 0xa8a090, { shadow: true, tile: 1.5 }); B.cyl('stone', o.x, 5.8, o.z, o.r * 0.95, o.r + 0.2, 0.4, 8, 0x8a8478); } } };
  const house = (x, z, w, d, h, ry, burning, col) => {
    const c = Math.cos(ry), s = Math.sin(ry), P2 = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    B.box('plaster', x, h / 2, z, w, h, d, ry, col || 0xe0d8c0, { shadow: true, aoH: h });
    for (const lx of [-w / 2, 0, w / 2]) { const [px, pz] = P2(lx, d / 2 + 0.03); B.box('timber', px, h / 2, pz, 0.16, h, 0.06, ry, 0x3a2414); const [qx, qz] = P2(lx, -d / 2 - 0.03); B.box('timber', qx, h / 2, qz, 0.16, h, 0.06, ry, 0x3a2414); }
    for (const yy of [0.1, h - 0.08, h * 0.5]) for (const sd of [1, -1]) { const [px, pz] = P2(0, sd * (d / 2 + 0.035)); B.box('timber', px, yy, pz, w, 0.14, 0.05, ry, 0x3a2414); }
    for (const sd of [1, -1]) { const [px, pz] = P2(0, sd * d * 0.27); B.box('thatch', px, h + d * 0.22, pz, w + 0.5, 0.18, d * 0.62, ry, burning ? 0x6a5030 : 0xb09060, { rx: sd * 0.62, shadow: true }); }
    const [dx, dz] = P2(w * 0.2, d / 2 + 0.04); B.box('planks', dx, 0.85, dz, 0.8, 1.7, 0.06, ry, 0x5a3a20);
    if (burning) { const [fx, fz] = P2(rnd() - 0.5, 0); flames.push({ x: fx, y: h + d * 0.3, z: fz, r: w * 0.3, rate: 30, s: 1.4, smoke: true }); }
  };
  const tree = (x, z, sc, dark) => { B.cyl('bark', x, 0, z, 0.22 * sc, 0.16 * sc, 4.2 * sc, 6, 0x6a5038, { shadow: true }); for (let i = 0; i < 3; i++) B.cone('leaves', x + (rnd() - 0.5) * 0.4, (2.4 + i * 1.3) * sc, z + (rnd() - 0.5) * 0.4, (1.9 - i * 0.45) * sc, 2.4 * sc, 7, dark ? 0x2a4a28 : 0x3a6a30, { shadow: i === 0 }); };
  const rect = A.shape === 'rect';
  if (id === 'courtyard') {
    sun.position.set(-12, 22, -8); scene.fog = new T.Fog(0x9a948a, 22, 95); sky(g, 0x5a6e90, 0xc8bca8, 0x504838);
    B.plane('cobble', 0, 0, 0, 20.4, 20.4, 0xb8b0a0, { tile: 2.5 });
    for (let i = 0; i < 9; i++) { const geo = new T.CircleGeometry(0.6 + rnd() * 1.1, 7); geo.rotateX(-Math.PI / 2); B.add('mud', geo, X(-8 + rnd() * 16, 0.008, -8 + rnd() * 15), 0x9a8468, { noAo: true }); }
    const wallRun = (x, z, w, d, h) => { B.box('stone', x, h / 2, z, w, h, d, 0, 0xb8b0a0, { shadow: true, aoH: h }); const n = Math.floor(Math.max(w, d) / 1.2); for (let i = 0; i < n; i++) { const t = -Math.max(w, d) / 2 + 0.6 + i * 1.2; B.box('stone', x + (w > d ? t : 0), h + 0.35, z + (w > d ? 0 : t), w > d ? 0.7 : w, 0.7, w > d ? d : 0.7, 0, 0xb0a898, { shadow: true }); } };
    wallRun(0, -10.6, 22.4, 1.2, 5.5); wallRun(-10.6, 0, 1.2, 20, 5.5); wallRun(10.6, -6.5, 1.2, 7, 5.5); wallRun(10.6, 6.5, 1.2, 7, 5.5); wallRun(-8, 10.6, 6, 1.2, 3.4); wallRun(8, 10.6, 6, 1.2, 3.4);
    for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { B.cyl('stone', x, 0, z, 1.9, 1.7, 8.5, 8, 0xa8a090, { shadow: true, aoH: 8 }); B.cone('roof', x, 8.5, z, 2.2, 3.2, 8, 0x5a3a3a); }
    B.box('stone', 10.6, 6.2, 0, 1.6, 2.4, 7.4, 0, 0xa8a090, { shadow: true }); B.cone('roof', 10.6, 7.4, 0, 1.4, 1.6, 4, 0x5a3a3a, { ry: Math.PI / 4 });
    for (let i = 0; i < 9; i++) B.box('iron', 10.25, 1.9, -3 + i * 0.75, 0.08, 3.8, 0.08, 0, 0x3a3a3e);
    for (let j = 0; j < 5; j++) B.box('iron', 10.25, 0.3 + j * 0.85, 0, 0.08, 0.08, 6.2, 0, 0x3a3a3e);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) B.cone('iron', 9.95, 0.5 + j * 0.5, -3 + i * 0.75, 0.05, 0.5, 4, 0xa0a0a8, { rz: Math.PI / 2 });
    for (let i = 0; i < 11; i++) B.box('stone', -4.8 + i * 0.95 + rnd() * 0.3, 0.12 + rnd() * 0.12, 10.15 + rnd() * 0.3, 0.45 + rnd() * 0.5, 0.25 + rnd() * 0.2, 0.4, rnd(), 0x9a9488, { rx: rnd() * 0.3 });
    B.box('stone', 0, -10, 11.0, 10.6, 20, 1, 0, 0x6a645a);
    B.plane('grass', 0, -38, 100, 300, 200, 0x5a6a40, { tile: 8 });
    for (let i = 0; i < 12; i++) B.cone('dirt', -90 + i * 16 + rnd() * 8, -38, 125 + rnd() * 30, 16 + rnd() * 10, 30 + rnd() * 26, 6, 0x5a6470);
    for (let i = 0; i < 36; i++) B.cone('leaves', -60 + rnd() * 120, -37, 32 + rnd() * 50, 1.6, 4 + rnd() * 3, 6, 0x2e4a2a, { noAo: true });
    for (let i = 0; i < 7; i++) house(-30 + i * 9 + rnd() * 3, 55 + rnd() * 10, 4, 3.5, 2.6, rnd(), false);
    // timber hoarding and a lean-to along the west wall, the well, a weapon rack
    for (let i = 0; i < 4; i++) B.box('timber', -9.7, 1.4, -6 + i * 4, 0.2, 2.8, 0.2, 0, 0x4a3018, { shadow: true });
    B.box('planks', -9.4, 2.9, 0, 1.6, 0.12, 16, 0, 0x6a4a2a, { rz: -0.25, shadow: true });
    B.cyl('stone', 6.4, 0, -5.6, 0.85, 0.85, 0.85, 10, 0x8a8478, { shadow: true }); B.cyl('dirt', 6.4, 0.84, -5.6, 0.62, 0.62, 0.02, 10, 0x101820, { noAo: true });
    for (const sx of [-1, 1]) B.box('timber', 6.4 + sx * 0.7, 1.1, -5.6, 0.1, 2.2, 0.1, 0, 0x4a3018); B.box('timber', 6.4, 2.2, -5.6, 1.6, 0.1, 0.1, 0, 0x4a3018); B.cone('roof', 6.4, 2.2, -5.6, 1.1, 0.7, 4, 0x6a4030, { ry: Math.PI / 4 });
    B.box('timber', -6.0, 0.9, -9.7, 3.2, 0.1, 0.1, 0, 0x9a7048); B.box('timber', -6.0, 0.25, -9.6, 3.2, 0.1, 0.3, 0, 0x9a7048); for (const sx of [-1.5, 1.5]) B.box('timber', -6.0 + sx, 0.55, -9.7, 0.1, 1.1, 0.25, 0, 0x9a7048);
    B.box('planks', -2.6, 0.72, -9.45, 2.6, 0.06, 0.5, 0, 0x7a5a38); for (const sx of [-1.15, 1.15]) B.box('timber', -2.6 + sx, 0.36, -9.45, 0.08, 0.72, 0.45, 0, 0x4a3018);
    addLight(-6.0, 2.4, -8.4, 0xffc890, 4, 7);
    rack = { x: -6.0, z: -9.62, ids: ['longsword', 'halberd', 'flanged_mace', 'arming_sword', 'dane_axe', 'spear', 'war_hammer', 'bastard', 'morning_star'] };
    for (const [x, z, ry] of [[-4, -9.95, 0], [4, -9.95, 0], [-9.95, -4, Math.PI / 2], [-9.95, 4, Math.PI / 2]]) banner(x, 3.4, z, ry, { p: 'crimson', s: 'gold', pattern: 'plain', emblem: 'lily' });
    torch(-9.9, 2.2, -8, true); torch(9.9, 2.2, 8, true); torch(-9.9, 2.2, 8); torch(9.9, 2.2, -8); torch(0, 2.2, -9.9);
  } else if (id === 'dojo') {
    sun.position.set(10, 20, -14); sun.intensity = 1.3; scene.fog = new T.Fog(0xc0c4b4, 20, 100); sky(g, 0x7a9ab8, 0xe8dcc8, 0xa8b0a0); hemi.intensity = 1.1;
    B.plane('planks', 0, 0, 0, 18, 14, 0xc89a68, { tile: 2 }); B.box('timber', 0, -1.53, 0, 18.4, 3, 14.2, 0, 0x4a2a14);
    for (let i = 0; i < 9; i++) B.add('shoji', new T.PlaneGeometry(2, 3), X(-8 + i * 2, 1.5, 7.2, 0, Math.PI, 0), 0xfff4dc, { side: true, noAo: true });
    for (let i = 0; i < 7; i++) B.add('shoji', new T.PlaneGeometry(2, 3), X(-9.2, 1.5, -6 + i * 2, 0, Math.PI / 2, 0), 0xfff4dc, { side: true, noAo: true });
    B.box('flat' in TX ? 'plaster' : 'plaster', 0, 1.8, 7.1, 1.0, 1.8, 0.02, 0, 0xe8e0c8); banner(0, 2.0, 7.05, Math.PI, { p: 'ivory', s: 'lily', pattern: 'plain', emblem: 'lily' }, 0.8, 1.7);
    B.box('timber', 9.25, 1.5, -4.75, 0.3, 3, 4.5, 0, 0x3a2414); B.box('timber', 9.25, 1.5, 4.75, 0.3, 3, 4.5, 0, 0x3a2414); B.box('timber', 9.35, 1.5, 0, 0.2, 3, 5, 0, 0x3a2414);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) B.cone('bamboo', 9.0, 0.45 + j * 0.55, -2.4 + i * 0.43, 0.035, 0.9, 4, 0xb8d070, { rz: Math.PI / 2 + 0.25 });
    for (let j = 0; j < 3; j++) B.box('timber', 9.2, 0.45 + j * 0.55, 0, 0.12, 0.1, 5.2, 0, 0x3a2414);
    for (const [x, z] of [[-9.1, -7.0], [9.1, -7.0], [-9.1, 7.1], [9.1, 7.1], [-3, -7], [3, -7], [-3, 7.1], [3, 7.1], [-6.2, -7], [6.2, -7]]) B.box('timber', x, 2.2, z, 0.28, 4.4, 0.28, 0, 0x5a1a14, { shadow: true });
    for (let i = 0; i < 6; i++) B.box('timber', 0, 4.4, -7 + i * 2.82, 18.6, 0.22, 0.22, 0, 0x3a2414);
    B.box('roof', 0, 5.0, 0, 20, 0.2, 16, 0, 0x4a4442); B.box('roof', 0, 5.8, 3, 21, 0.2, 10, 0, 0x4a4442, { rx: -0.25 }); B.box('roof', 0, 5.8, -3, 21, 0.2, 10, 0, 0x4a4442, { rx: 0.25 });
    for (const [x, z] of [[-5, -5.5], [5, -5.5], [-5, 5.5], [5, 5.5]]) { B.cyl('iron', x, 3.9, z, 0.01, 0.01, 0.5, 4, 0x111111); B.add('cloth', new T.SphereGeometry(1, 6, 5), X(x, 3.6, z, 0, 0, 0, 0.28, 0.38, 0.28), 0xff5a30, { noAo: true, basic: true }); addLight(x, 3.4, z, 0xffa060, 3.5, 10); }
    B.box('timber', -7.6, 0.35, -7.0, 3.2, 0.7, 0.3, 0, 0x3a2414); B.box('timber', 7.6, 0.35, -7.0, 3.2, 0.7, 0.3, 0, 0x3a2414);
    B.plane('grass', 0, -45, -100, 300, 200, 0x48603a, { tile: 8 }); B.box('dirt', 0, -24, -2, 26, 42, 20, 0, 0x6a5a48);
    for (let i = 0; i < 12; i++) B.cone('dirt', -100 + i * 18 + rnd() * 8, -45, -150 - rnd() * 30, 18 + rnd() * 10, 45 + rnd() * 30, 6, 0x6a7a8a);
    for (let i = 0; i < 120; i++) { const a = rnd() * Math.PI * 2, r = 13 + rnd() * 14; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < -9) continue; const h = 7 + rnd() * 3; B.cyl('bamboo', x, -1, z, 0.08, 0.07, h, 5, 0xb8d070, { noAo: true }); B.add('leaves', new T.IcosahedronGeometry(1, 0), X(x, h - 1.5, z, 0, rnd() * 3, 0, 1 + rnd(), 0.7, 1 + rnd()), 0x5a8a30); }
    for (let i = 0; i < 50; i++) B.cone('flat' in TX ? 'cloth' : 'cloth', -9 + rnd() * 18, 0, 7.5 + rnd() * 0.8, 0.06, 0.25, 4, 0xe02030, { noAo: true });
  } else if (id === 'pit') {
    sun.position.set(-8, 18, 10); sun.intensity = 1.1; scene.fog = new T.Fog(0x6a6050, 18, 80); sky(g, 0x3a4048, 0x9a8c74, 0x3a3428); hemi.intensity = 0.95;
    const fl = new T.CircleGeometry(10.8, 20); fl.rotateX(-Math.PI / 2); B.add('mud', fl, X(), 0x9a7a58, { noAo: true, su: 6, sv: 6 });
    const outer = new T.RingGeometry(10.8, 40, 20); outer.rotateX(-Math.PI / 2); B.add('dirt', outer, X(0, 2.6, 0), 0x5a4a34, { noAo: true, su: 10, sv: 10 });
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, r = 10.45, h = 2.6 + rnd() * 0.5; B.cyl('bark', Math.cos(a) * r, 0, Math.sin(a) * r, 0.2, 0.18, h, 5, 0x7a5a38, { shadow: true }); B.cone('bark', Math.cos(a) * r, h, Math.sin(a) * r, 0.18, 0.35, 5, 0x9a7a50); let spike = false; for (const hz of A.hazards) if (a >= hz.a0 && a <= hz.a1) spike = true; if (spike) for (let j = 0; j < 3; j++) B.cone('bark', Math.cos(a) * 10.05, 0.45 + j * 0.55, Math.sin(a) * 10.05, 0.05, 0.8, 4, 0x9a7a50, { ry: -a, rz: Math.PI / 2 + 0.2 }); }
    const cl = []; for (let i = 0; i < 150; i++) { const a = rnd() * Math.PI * 2, r = 11.6 + rnd() * 3.5; cl.push([Math.cos(a) * r, 2.6 + (r - 11.6) * 0.5, Math.sin(a) * r, -a - Math.PI / 2]); } crowds.push(crowdMesh(cl));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; B.cyl('timber', Math.cos(a) * 11.2, 2.6, Math.sin(a) * 11.2, 0.06, 0.06, 2, 5, 0x4a3018); flames.push({ x: Math.cos(a) * 11.2, y: 4.7, z: Math.sin(a) * 11.2, r: 0.1, rate: 16, s: 0.9 }); if (i % 2) addLight(Math.cos(a) * 11.2, 5, Math.sin(a) * 11.2, 0xff9040, 5, 14); }
    for (let i = 0; i < 8; i++) { const a = rnd() * 6.28, r = 22 + rnd() * 8; house(Math.cos(a) * r, Math.sin(a) * r, 4, 3.5, 2.4, -a, false, 0xb8ae98); }
  } else if (id === 'lists') {
    sun.position.set(8, 26, -10); sun.intensity = 1.7; scene.fog = new T.Fog(0xb8c4cc, 30, 120); sky(g, 0x5a80b8, 0xd8dce0, 0x8a9a6a); hemi.intensity = 1.05;
    B.plane('sand', 0, 0, 0, 23, 15, 0xd0b888, { tile: 3 }); B.plane('grass', 0, -0.01, 0, 120, 120, 0x6a8a48, { tile: 4 });
    const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); const n = Math.ceil(L / 2); for (let i = 0; i <= n; i++) { const t = i / n; B.box('timber', x0 + (x1 - x0) * t, 0.6, z0 + (z1 - z0) * t, 0.14, 1.2, 0.14, ry, 0x6a4a2a); } for (const y of [0.45, 1.0]) B.box('planks', (x0 + x1) / 2, y, (z0 + z1) / 2, 0.08, 0.14, L, ry, 0xd8c8a0); };
    fence(-11.1, -7.1, 11.1, -7.1); fence(-11.1, 7.1, 11.1, 7.1); fence(-11.1, -7.1, -11.1, 7.1); fence(11.1, -7.1, 11.1, 7.1);
    for (let i = 0; i < 14; i++) B.cyl('timber', -11.35, 0, -2.4 + i * 0.37, 0.025, 0.02, 2.6, 4, 0x6a4a2a, { rz: -0.25 }); for (let i = 0; i < 14; i++) B.cone('iron', -11.35 + 0.62, 2.45, -2.4 + i * 0.37, 0.04, 0.3, 4, 0xb0b0b8, { rz: -0.25 }); B.box('timber', -11.3, 0.9, 0, 0.12, 0.12, 5.4, 0, 0x4a3018);
    const stand = (z, dir, look) => { const cl = []; for (let r = 0; r < 4; r++) { B.box('planks', 0, 0.6 + r * 0.6, z + dir * (1.2 + r * 0.9), 20, 0.15, 0.9, 0, 0x8a6a40, { shadow: true }); B.box('planks', 0, 0.3 + r * 0.6, z + dir * (1.62 + r * 0.9), 20, 0.6 + r * 0.6, 0.06, 0, 0x6a4a28); for (let i = 0; i < 26; i++) if (rnd() < 0.8) cl.push([-9.5 + i * 0.76 + rnd() * 0.2, 0.68 + r * 0.6, z + dir * (1.2 + r * 0.9), dir > 0 ? Math.PI : 0]); } for (let i = 0; i < 6; i++) { B.box('timber', -10 + i * 4, 2.6, z + dir * 4.6, 0.15, 5.2, 0.15, 0, 0x4a3018); } B.add(TX.stripe, new T.PlaneGeometry(20.5, 3.6), X(0, 5.0, z + dir * 3.0, dir * (Math.PI / 2 - 0.35) , 0, 0), 0xffffff, { side: true, noAo: true, su: 6, sv: 1 }); crowds.push(crowdMesh(cl)); for (let i = 0; i < 5; i++) banner(-8 + i * 4, 4.0, z + dir * 1.0, dir > 0 ? Math.PI : 0, look[i % look.length], 0.9, 1.8); };
    const looks = [{ p: 'azure', s: 'gold', pattern: 'quarterly', emblem: 'star' }, { p: 'crimson', s: 'ivory', pattern: 'chevron', emblem: 'tower' }, { p: 'vert', s: 'gold', pattern: 'bend', emblem: 'crown' }, { p: 'black', s: 'gold', pattern: 'pale', emblem: 'sword' }];
    stand(7.6, 1, looks); stand(-7.6, -1, looks.slice().reverse());
    for (const [x, z, c] of [[16, 3, 0xffffff], [16, -4, 0xffffff], [-16, 4, 0xffffff], [-17, -3, 0xffffff]]) { B.cyl(TX.stripe, x, 0, z, 1.8, 1.8, 2.0, 8, c, { su: 8, sv: 1 }); B.cone(TX.stripe, x, 2.0, z, 2.2, 1.8, 8, c, { su: 8, sv: 1 }); B.cyl('timber', x, 3.8, z, 0.04, 0.04, 1.0, 4, 0x4a3018); }
    for (let i = 0; i < 20; i++) tree(-50 + i * 5 + rnd() * 3, 40 + rnd() * 15, 1.4 + rnd() * 0.6);
    for (let i = 0; i < 12; i++) B.cone('dirt', -100 + i * 18, -2, 110 + rnd() * 20, 20, 30 + rnd() * 20, 6, 0x6a7a8a);
  } else if (id === 'village') {
    sun.position.set(-10, 16, 12); sun.intensity = 0.8; sun.color.set(0xffb070); scene.fog = new T.Fog(0x4a3028, 14, 64); sky(g, 0x1a1420, 0x7a3420, 0x201814); hemi.intensity = 0.85; hemi.color.set(0xb08878); hemi.groundColor.set(0x5a3a28);
    B.plane('dirt', 0, 0, 0, 22, 22, 0x7a6448, { tile: 2.5 }); B.plane('grass', 0, -0.01, 0, 100, 100, 0x3a3a24, { tile: 5 }); mudZones(0x3a2a18);
    house(-14, -6, 5, 4, 2.8, 0.1, true); house(-14, 3, 4.5, 4, 2.6, -0.1, false); house(-12.5, 12, 5, 4, 3, 0.5, true); house(0, 14, 6, 4, 3.2, 0, true); house(10, 14, 5, 4, 2.8, -0.2, false);
    house(14, 4, 4.5, 4, 2.8, Math.PI / 2 + 0.1, true); house(14, -5, 5, 4, 3, Math.PI / 2, false); house(-4, -15, 6, 4, 3, 0, true); house(8, -16, 5, 4, 2.6, 0.2, false);
    for (let i = -10; i <= 10; i += 2.5) B.box('timber', i, 0.6, -10.7, 0.12, 1.2, 0.12, 0, 0x4a3018); B.box('planks', 0, 0.8, -10.7, 21, 0.1, 0.05, 0, 0x6a4a28);
    for (let i = 0; i < 16; i++) B.cone('timber', -4 + i * 0.53, 0.1, -10.05, 0.06, 1.4, 4, 0x6a4a28, { rx: -1.0 });
    for (const sx of [-10.6, 10.6]) for (let i = -10; i <= 10; i += 2) B.box('timber', sx, 0.6, i, 0.12, 1.2, 0.12, 0, 0x4a3018);
    B.box('planks', 10.6, 0.8, 0, 0.05, 0.1, 21, 0, 0x6a4a28); B.box('planks', -10.6, 0.8, 0, 0.05, 0.1, 21, 0, 0x6a4a28); B.box('planks', 0, 0.8, 10.6, 21, 0.1, 0.05, 0, 0x6a4a28);
    B.box('planks', 5.2, 0.6, 4.6, 1.2, 0.15, 2.2, 0.4, 0x6a4a28, { shadow: true }); for (const sz of [-0.8, 0.8]) B.cyl('timber', 5.2 + sz * 0.39, 0.45, 4.6 + sz * 0.92, 0.45, 0.45, 0.08, 8, 0x4a3018, { rz: Math.PI / 2, ry: 0.4 }); B.box('thatch', 5.2, 0.9, 4.6, 1.0, 0.4, 1.8, 0.4, 0xb09060);
    fireZones(); torch(-10.6, 1.8, 5, false);
    for (let i = 0; i < 3; i++) banner(-6 + i * 6, 2.6, 10.62, Math.PI, { p: 'black', s: 'russet', pattern: 'plain', emblem: 'boar' }, 0.8, 1.5);
  } else if (id === 'hall') {
    sun.position.set(4, 20, 2); sun.intensity = 0.5; scene.fog = new T.Fog(0x3a2c20, 16, 54); hemi.intensity = 0.9; hemi.color.set(0xe8c8a0); hemi.groundColor.set(0x6a4a30);
    B.plane('flag', 0, 0, 0, 24.6, 14.6, 0xa89880, { tile: 2 }); B.plane('cloth', 0, 0.01, 0, 18, 3.2, 0x7a1418, { tile: 3 });
    B.box('stone', 0, 4, 7.9, 26, 8, 0.8, 0, 0x9a9080, { aoH: 8 }); B.box('stone', 0, 4, -7.9, 26, 8, 0.8, 0, 0x9a9080, { aoH: 8 }); B.box('stone', -12.9, 4, 0, 0.8, 8, 16.6, 0, 0x9a9080, { aoH: 8 }); B.box('stone', 12.9, 4, 0, 0.8, 8, 16.6, 0, 0x9a9080, { aoH: 8 });
    for (const z of [7.48, -7.48]) for (let i = 0; i < 5; i++) { B.box('stone', -9.6 + i * 4.8, 4.6, z, 1.0, 2.6, 0.05, 0, 0x203050, { basic: true, noAo: true }); B.cone('stone', -9.6 + i * 4.8, 5.9, z, 0.5, 0.6, 4, 0x203050, { basic: true, noAo: true, ry: Math.PI / 4 }); }
    for (const z of [6.9, -6.9]) { B.box('planks', 0, 0.75, z, 20, 0.12, 1.0, 0, 0x6a4a2a, { shadow: true }); for (let i = 0; i < 6; i++) B.box('timber', -9 + i * 3.6, 0.35, z, 0.12, 0.7, 0.8, 0, 0x4a3018); B.box('planks', 0, 0.45, z - Math.sign(z) * 0.75, 20, 0.08, 0.35, 0, 0x5a3a20); }
    for (let i = 0; i < 9; i++) B.box('timber', -12 + i * 3, 7.4, 0, 0.3, 0.4, 16, 0, 0x3a2414);
    B.box('stone', 12.3, 0.25, 0, 1.4, 0.5, 4, 0, 0x8a8070); B.box('planks', 12.4, 1.4, 0, 0.5, 2.4, 1.2, 0, 0x4a2a14); B.box('cloth', 12.15, 0.95, 0, 0.6, 0.12, 1.0, 0, 0x7a1418);
    obstacleProps('pillar'); fireZones();
    for (const f of A.fires) { B.cyl('iron', f.x, 0, f.z, 0.25, 0.4, 0.75, 8, 0x3a3a3e); B.cyl('iron', f.x, 0.75, f.z, 0.65, 0.5, 0.25, 8, 0x3a3a3e); }
    for (let i = 0; i < 6; i++) banner(-10 + i * 4, 5.2, i % 2 ? 7.4 : -7.4, i % 2 ? Math.PI : 0, i % 3 === 0 ? { p: 'black', s: 'gold', pattern: 'bordure', emblem: 'crown' } : { p: 'black', s: 'crimson', pattern: 'chevron', emblem: 'thorn' }, 1.0, 2.8);
    for (const x of [-6, 6]) { B.cyl('iron', x, 6.2, 0, 1.0, 1.0, 0.08, 8, 0x3a3a3e, { open: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; flames.push({ x: x + Math.cos(a), y: 6.4, z: Math.sin(a), r: 0.02, rate: 4, s: 0.35 }); } addLight(x, 5.8, 0, 0xffb060, 3, 12); }
  } else if (id === 'forest') {
    sun.position.set(-14, 12, 8); sun.intensity = 1.1; sun.color.set(0xffb080); scene.fog = new T.Fog(0x6a5a70, 14, 70); sky(g, 0x2a2a50, 0xc87a5a, 0x2a2a30); hemi.intensity = 0.95; hemi.color.set(0xb0a0c0); hemi.groundColor.set(0x4a5030);
    const fl = new T.CircleGeometry(10.6, 20); fl.rotateX(-Math.PI / 2); B.add('grass', fl, X(), 0x5a7a3a, { noAo: true, su: 6, sv: 6 });
    const outer = new T.RingGeometry(10.6, 60, 20, 1, 0, 4.25); outer.rotateX(-Math.PI / 2); B.add('grass', outer, X(), 0x3a5028, { noAo: true, su: 18, sv: 18 }); const outer2 = new T.RingGeometry(10.6, 60, 6, 1, 5.2, 6.283 - 5.2); outer2.rotateX(-Math.PI / 2); B.add('grass', outer2, X(), 0x3a5028, { noAo: true, su: 18, sv: 18 });
    mudZones(0x3a3020);
    for (const z of A.mud) for (let i = 0; i < 4; i++) B.cyl('stone', z.x + (rnd() - 0.5) * z.r * 1.5, 0, z.z + (rnd() - 0.5) * z.r * 1.5, 0.15 + rnd() * 0.2, 0.1, 0.15, 5, 0x7a7a70);
    for (const o of A.obstacles) tree(o.x, o.z, 1.1 + rnd() * 0.3, false);
    for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, r = 12 + rnd() * 22; if (a > 4.15 && a < 5.3 && r < 20) continue; tree(Math.cos(a) * r, Math.sin(a) * r, 1.2 + rnd() * 0.9, true); }
    B.box('dirt', 0, -20, -16, 20, 40, 8, 0, 0x4a4030); for (let i = 0; i < 10; i++) { const a = 4.25 + rnd() * 0.95; B.cone('stone', Math.cos(a) * 11.5, -2 - rnd() * 3, Math.sin(a) * 11.5, 0.6 + rnd(), 2 + rnd() * 2, 5, 0x6a6a60, { rx: rnd() * 0.4 }); }
    B.plane('grass', 0, -30, -60, 200, 80, 0x2a3a20, { tile: 10 }); for (let i = 0; i < 40; i++) B.cone('leaves', -60 + rnd() * 120, -30, -30 - rnd() * 50, 2, 6 + rnd() * 4, 6, 0x1e2e1a, { noAo: true });
    for (let i = 0; i < 5; i++) { const a = 1.0 + i * 0.35; B.box('stone', Math.cos(a) * 12.5, 1.2, Math.sin(a) * 12.5, 0.8, 2.4 + rnd(), 0.5, -a, 0x8a8a80, { shadow: true }); }
    torch(-3.5, 1.4, 9.6, true);
  }
  hemi.intensity *= 2.1; sun.intensity *= 1.7;
  B.done(g);
  for (const c of crowds) g.add(c);
  let rackG = null;
  if (id === 'courtyard' && rack) {
    rackG = new T.Group(); rack.ids.forEach((wid, i) => { const m = weaponMesh(wid); const w = GE.WEAPONS[wid]; m.position.set(rack.x - 1.4 + i * 0.35, 0.05 + w.butt, rack.z + 0.08); m.rotation.set(-0.16, 0, 0.05 * (i % 2 ? 1 : -1)); rackG.add(m); });
    [['round_shield', -7.9, 1.9], ['heater', -9.0, 1.6], ['kite', -6.0, 2.6]].forEach(([sid, x, y]) => { const m = weaponMesh(sid); m.position.set(x, y, -9.98); rackG.add(m); });
    ['rondel', 'seax', 'flanged_mace', 'hand_axe'].forEach((wid, i) => { const m = weaponMesh(wid); m.position.set(-3.5 + i * 0.6, 0.78, -9.35); m.rotation.set(-Math.PI / 2, 0, 0.4 + i * 0.3); rackG.add(m); });
    g.add(rackG); rack = null;
  }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { group: g, lights, flames, crowds, sun, hemi, id };
}
let rack = null;
function animateArena(AR, t, dt) {
  for (const L of AR.lights) { const f = 0.85 + 0.15 * Math.sin(t * 9 + L.ph) + 0.08 * Math.sin(t * 23 + L.ph * 2); L.l.intensity = L.base * f; }
  for (const c of AR.crowds) { c.userData.t = (c.userData.t || 0) + dt; if (c.userData.t < 0.1) continue; c.userData.t = 0; const o = new T.Object3D(), base = c.userData.base, k = (AR.cheer || 0); for (let i = 0; i < base.length; i++) { const b = base[i]; o.position.set(b[0], b[1] + Math.max(0, Math.sin(t * (6 + (i % 5)) + i)) * (0.04 + k * 0.25), b[2]); o.rotation.set(0, b[3], 0); o.updateMatrix(); c.setMatrixAt(i, o.matrix); } c.instanceMatrix.needsUpdate = true; }
  if (AR.cheer > 0) AR.cheer = Math.max(0, AR.cheer - dt * 0.8);
}
// ---------------------------------------------------------------- props
function propMesh(type) {
  texInit(); const list = []; const a = (tex, geo, m4, col) => list.push({ tex, g: prep(geo, m4, null, col) });
  if (type === 'barrel') { a('planks', new T.CylinderGeometry(0.3, 0.27, 0.85, 8), X(0, 0.425, 0), 0x9a7048); for (const y of [0.15, 0.7]) a('iron', new T.CylinderGeometry(0.305, 0.305, 0.05, 8), X(0, y, 0), 0x3a3a3a); }
  else if (type === 'crate') { a('planks', gBox(), X(0, 0.4, 0, 0, 0, 0, 0.8, 0.8, 0.8), 0xa07848); a('timber', gBox(), X(0, 0.4, 0.405, 0, 0, 0.78, 0.1, 1.05, 0.02), 0x5a3a20); }
  else if (type === 'hay') a('thatch', gBox(), X(0, 0.4, 0, 0, 0, 0, 1.1, 0.8, 0.8), 0xd8b060);
  else if (type === 'log') a('bark', new T.CylinderGeometry(0.22, 0.25, 1.8, 7), X(0, 0.24, 0, 0, 0, Math.PI / 2), 0x7a5a38);
  const byT = {}; for (const e of list) (byT[e.tex] = byT[e.tex] || []).push(e.g);
  const grp = new T.Group(); for (const k in byT) { const m = new T.Mesh(merge(byT[k]), LM(TX[k])); m.castShadow = true; m.receiveShadow = true; grp.add(m); } return grp;
}
// ---------------------------------------------------------------- effects
function FX(scene) {
  texInit();
  const mkSys = (n, blend, size, map) => {
    const geo = new T.BufferGeometry(); const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({ size, map: map || TX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: blend, sizeAttenuation: true, alphaTest: 0.05 });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    return { n, pos, col, geo, pts, v: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), c0: new Float32Array(n * 3), grav: new Float32Array(n), i: 0, drag: new Float32Array(n) };
  };
  const sparks = mkSys(400, T.AdditiveBlending, 0.08), blood = mkSys(500, T.NormalBlending, 0.07), dust = mkSys(300, T.NormalBlending, 0.5), fire = mkSys(700, T.AdditiveBlending, 0.42, TX.flame), smoke = mkSys(300, T.NormalBlending, 1.4);
  const decals = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: TX.blood, transparent: true, depthWrite: false, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), 180);
  decals.count = 0; decals.frustumCulled = false; decals.renderOrder = 1; scene.add(decals); let dIdx = 0;
  const debris = []; let emitters = [];
  function emit(S, x, y, z, vx, vy, vz, life, r, g, b, grav, drag) {
    const i = S.i; S.i = (S.i + 1) % S.n;
    S.pos[i * 3] = x; S.pos[i * 3 + 1] = y; S.pos[i * 3 + 2] = z; S.v[i * 3] = vx; S.v[i * 3 + 1] = vy; S.v[i * 3 + 2] = vz; S.life[i] = life; S.max[i] = life; S.c0[i * 3] = r; S.c0[i * 3 + 1] = g; S.c0[i * 3 + 2] = b; S.grav[i] = grav; S.drag[i] = drag || 0;
  }
  const rs = () => Math.random() - 0.5;
  const api = {
    blood: true,
    setEmitters(list) { emitters = (list || []).map((e) => Object.assign({ acc: 0 }, e)); },
    sparks(x, y, z, n, big) { for (let k = 0; k < n; k++) { const s = (big ? 6 : 4) * (0.4 + Math.random()); emit(sparks, x, y, z, rs() * s, Math.random() * s * 0.8, rs() * s, 0.25 + Math.random() * 0.35, 1, 0.75 + Math.random() * 0.25, 0.35, 9, 1); } },
    flash(x, y, z, big) { for (let k = 0; k < (big ? 10 : 5); k++) emit(fire, x + rs() * 0.1, y + rs() * 0.1, z + rs() * 0.1, rs() * 0.5, rs() * 0.5, rs() * 0.5, 0.12, 1, 0.95, 0.8, 0, 3); },
    burst(x, y, z, n) { for (let k = 0; k < n; k++) emit(fire, x + rs() * 0.4, y + Math.random() * 0.6, z + rs() * 0.4, rs() * 1.5, 1 + Math.random() * 2, rs() * 1.5, 0.4 + Math.random() * 0.3, 1, 0.55, 0.15, -1, 1); },
    bloodSpray(x, y, z, dx, dz, n) {
      if (!api.blood) { for (let k = 0; k < n / 3; k++) emit(dust, x, y, z, rs() * 0.8, Math.random() * 0.5, rs() * 0.8, 0.5, 0.6, 0.58, 0.5, 0, 2); return; }
      for (let k = 0; k < n; k++) { const s = 1.5 + Math.random() * 3; emit(blood, x, y, z, dx * s + rs() * 2, Math.random() * 2.5, dz * s + rs() * 2, 0.6 + Math.random() * 0.6, 0.45 + Math.random() * 0.15, 0.02, 0.03, 9.8, 0.5); }
    },
    drip(x, y, z) { if (!api.blood) return; emit(blood, x + rs() * 0.1, y, z + rs() * 0.1, rs() * 0.3, -0.5, rs() * 0.3, 0.8, 0.4, 0.02, 0.02, 9.8, 0); if (Math.random() < 0.35) api.decal(x + rs() * 0.3, z + rs() * 0.3, 0.12 + Math.random() * 0.12); },
    dust(x, z, n, s) { for (let k = 0; k < n; k++) { const sp = (s || 1) * (0.5 + Math.random()); emit(dust, x + rs() * 0.4, 0.1, z + rs() * 0.4, rs() * sp * 2, Math.random() * sp * 0.6, rs() * sp * 2, 0.8 + Math.random() * 0.6, 0.55, 0.5, 0.42, -0.2, 2.5); } },
    decal(x, z, size) {
      if (!api.blood) return; const o = new T.Object3D(); o.position.set(x, 0.014 + (dIdx % 20) * 0.0004, z); o.rotation.y = Math.random() * 6.28; o.scale.set(size, 1, size); o.updateMatrix();
      decals.setMatrixAt(dIdx % 180, o.matrix); dIdx++; decals.count = Math.min(180, dIdx); decals.instanceMatrix.needsUpdate = true;
    },
    debris(meshes, vx, vz) {
      for (const m of meshes) {
        const c = m.clone(); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
        scene.add(c); const l = Math.hypot(vx, vz) || 1; debris.push({ o: c, v: new T.Vector3(vx / l * (2 + Math.random() * 2), 2.5 + Math.random() * 2, vz / l * (2 + Math.random() * 2)), w: new T.Vector3(rs() * 12, rs() * 12, rs() * 12), t: 0 });
      }
    },
    planks(x, z) { const geo = boxG(0.7, 0.06, 0.14, 1); const mat = LM(TX.planks); for (let k = 0; k < 7; k++) { const m = new T.Mesh(geo, mat); m.position.set(x + rs() * 0.4, 0.4 + Math.random() * 0.4, z + rs() * 0.4); scene.add(m); debris.push({ o: m, v: new T.Vector3(rs() * 5, 2 + Math.random() * 3, rs() * 5), w: new T.Vector3(rs() * 14, rs() * 14, rs() * 14), t: 0 }); } },
    clear() { for (const S of [sparks, blood, dust]) { S.life.fill(0); } decals.count = 0; dIdx = 0; for (const d of debris) scene.remove(d.o); debris.length = 0; },
    update(dt) {
      for (const e of emitters) { e.acc += e.rate * dt; while (e.acc >= 1) { e.acc -= 1; const a = Math.random() * 6.28, r = Math.random() * e.r; emit(fire, e.x + Math.cos(a) * r, e.y, e.z + Math.sin(a) * r, rs() * 0.3, 0.8 + Math.random() * 1.2 * e.s, rs() * 0.3, 0.35 + Math.random() * 0.4 * e.s, 1, 0.5 + Math.random() * 0.3, 0.12, -0.6, 1.5); if (e.smoke && Math.random() < 0.25) emit(smoke, e.x + rs() * e.r, e.y + 0.8 * e.s, e.z + rs() * e.r, rs() * 0.3, 0.8 + Math.random() * 0.6, rs() * 0.3, 2.5 + Math.random() * 1.5, 0.16, 0.14, 0.13, -0.15, 0.3); } }
      for (const S of [sparks, blood, dust, fire, smoke]) {
        for (let i = 0; i < S.n; i++) {
          const j = i * 3;
          if (S.life[i] <= 0) { S.pos[j + 1] = -999; continue; }
          S.life[i] -= dt; const k = Math.max(0, S.life[i] / S.max[i]);
          S.v[j + 1] -= S.grav[i] * dt; const dr = Math.max(0, 1 - S.drag[i] * dt); S.v[j] *= dr; S.v[j + 1] *= dr; S.v[j + 2] *= dr;
          S.pos[j] += S.v[j] * dt; S.pos[j + 1] += S.v[j + 1] * dt; S.pos[j + 2] += S.v[j + 2] * dt;
          if (S.pos[j + 1] < 0.01 && S !== smoke && S !== fire) { S.pos[j + 1] = 0.01; if (S === blood) { if (Math.random() < 0.15) api.decal(S.pos[j], S.pos[j + 2], 0.1 + Math.random() * 0.25); S.life[i] = 0; } else { S.v[j + 1] *= -0.3; S.v[j] *= 0.6; S.v[j + 2] *= 0.6; } }
          const f = S === dust ? k * 0.55 : S === smoke ? Math.min(k, (1 - k) * 4) * 0.7 : S === fire ? Math.min(1, k * 1.4) : k;
          S.col[j] = S.c0[j] * f; S.col[j + 1] = S.c0[j + 1] * f * (S === fire ? 0.6 + 0.4 * k : 1); S.col[j + 2] = S.c0[j + 2] * f;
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
return { build, pose, syncArmor, dispose, buildArena, animateArena, propMesh, weaponMesh, FX, texInit, palC, metalC, bannerTex, drawHerald, TX };
})();
