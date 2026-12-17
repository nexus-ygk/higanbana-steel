// Higanbana Steel v1.0: active ragdoll bodies. Every fighter is 17 Verlet points (pelvis, chest, neck, head, shoulders, elbows,
// hands, hips, knees, feet and the weapon tip) held together by bone-length constraints. Each tick an animation pose is computed
// from the fighter's state and every point is pulled toward its pose target with a per-point stiffness. High stiffness = the body
// follows the animation; a hit lowers it for a moment and kicks the points (the body reacts); knocked down, stiffness drops to
// almost nothing and gravity takes over (it falls), then ramps back up as it climbs to its feet. Dead or falling off a ledge = zero.
// Pure math, no rendering: runs in the browser and in Node tests.
(function (root) {
'use strict';
const P = { PELVIS: 0, CHEST: 1, NECK: 2, HEAD: 3, SHL: 4, ELBL: 5, HANDL: 6, SHR: 7, ELBR: 8, HANDR: 9, HIPL: 10, KNEEL: 11, FOOTL: 12, HIPR: 13, KNEER: 14, FOOTR: 15, TIP: 16 };
const N = 17;
const RAD = [0.09, 0.1, 0.06, 0.11, 0.06, 0.05, 0.045, 0.06, 0.05, 0.045, 0.07, 0.06, 0.045, 0.07, 0.06, 0.045, 0.02];
const UPPER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 16];
// rest pose, local (right, up, forward), 1.8 m tall
const REST = [
  [0, 0.98, 0], [0, 1.36, 0.02], [0, 1.54, 0.02], [0, 1.70, 0.03],
  [-0.2, 1.47, 0], [-0.24, 1.2, 0.04], [-0.22, 0.96, 0.12],
  [0.2, 1.47, 0], [0.24, 1.2, 0.04], [0.22, 0.96, 0.12],
  [-0.11, 0.94, 0], [-0.12, 0.52, 0.03], [-0.13, 0.07, 0],
  [0.11, 0.94, 0], [0.12, 0.52, 0.03], [0.13, 0.07, 0],
  [0.22, 0.96, 1.1],
];
const LIE = [
  [0, 0.13, 0], [0, 0.15, -0.38], [0, 0.13, -0.56], [0, 0.12, -0.72],
  [-0.2, 0.13, -0.47], [-0.42, 0.1, -0.36], [-0.56, 0.06, -0.18],
  [0.2, 0.13, -0.47], [0.42, 0.1, -0.36], [0.56, 0.06, -0.18],
  [-0.11, 0.12, 0.04], [-0.15, 0.1, 0.47], [-0.2, 0.06, 0.9],
  [0.11, 0.12, 0.04], [0.16, 0.1, 0.47], [0.22, 0.06, 0.9],
  [0.95, 0.03, 0.4],
];
const KNEEL = [
  [0, 0.6, 0], [0, 0.98, 0.1], [0, 1.14, 0.13], [0, 1.28, 0.2],
  [-0.2, 1.07, 0.08], [-0.26, 0.82, 0.2], [-0.2, 0.62, 0.38],
  [0.2, 1.07, 0.08], [0.28, 0.8, 0.2], [0.3, 0.56, 0.36],
  [-0.11, 0.57, 0], [-0.14, 0.08, -0.1], [-0.15, 0.06, -0.5],
  [0.11, 0.57, 0], [0.14, 0.5, 0.42], [0.15, 0.07, 0.44],
  [0.45, 0.03, 1.2],
];
// bones [a, b, weight]; the weight-0.5 ones are the two-hand grip (switched off when a hand lets go)
const BONES = [
  [0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 7], [4, 5], [5, 6], [7, 8], [8, 9],
  [0, 10], [0, 13], [10, 13], [10, 11], [11, 12], [13, 14], [14, 15], [9, 16],
  [4, 0], [7, 0], [10, 1], [13, 1], [3, 1], [3, 4], [3, 7],
];

// ---------------------------------------------------------------- vector helpers (arrays [x,y,z])
const v3 = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeIn = (t) => t * t;
function slerp(a, b, t) {
  a = norm(a); b = norm(b); const d = Math.max(-1, Math.min(1, dot(a, b)));
  if (d > 0.9995) return norm(lerp(a, b, t));
  if (d < -0.999) { const mid = norm(cross(a, [0, 1, 0.01])); return t < 0.5 ? slerp(a, mid, t * 2) : slerp(mid, b, t * 2 - 1); }
  const th = Math.acos(d), s = Math.sin(th);
  return add(mul(a, Math.sin((1 - t) * th) / s), mul(b, Math.sin(t * th) / s));
}
// two-bone IK: from root s to target h with lengths a and b, bending toward pole
function ik(s, h, a, b, pole) {
  let d = sub(h, s); let dl = len(d); const maxL = a + b - 0.005;
  if (dl > maxL) { d = mul(d, maxL / dl); dl = maxL; h = add(s, d); }
  if (dl < 0.02) dl = 0.02;
  const n = mul(d, 1 / dl);
  const x = (a * a - b * b + dl * dl) / (2 * dl); const y = Math.sqrt(Math.max(0, a * a - x * x));
  let p = sub(pole, mul(n, dot(pole, n))); p = norm(p);
  return { mid: add(add(s, mul(n, x)), mul(p, y)), end: h };
}

// ---------------------------------------------------------------- weapon poses (torso space, before twist)
const PIV = [0, 1.4, 0.0];
const GUARD = {
  sword: [[[-0.10, 1.18, 0.34], [-0.35, 0.8, 0.3]], [[0.06, 1.52, 0.22], [-0.25, 0.45, 0.7]], [[0.16, 1.18, 0.34], [0.35, 0.8, 0.3]], [[0.14, 1.0, 0.3], [0.1, -0.25, 1]]],
  pole: [[[0.02, 1.05, 0.14], [-0.4, 0.35, 0.85]], [[0.1, 1.25, 0.1], [0, 0.55, 0.85]], [[0.16, 1.05, 0.15], [0.42, 0.35, 0.85]], [[0.16, 0.98, 0.1], [0.05, 0.08, 1]]],
  maul: [[[-0.05, 1.1, 0.3], [-0.5, 0.8, 0.22]], [[0.1, 1.42, 0.15], [0.05, 0.92, 0.2]], [[0.2, 1.1, 0.3], [0.5, 0.8, 0.22]], [[0.2, 0.95, 0.25], [0.3, -0.6, 0.7]]],
};
const KEYS = {
  side: [[[0.32, 1.48, -0.02], [0.55, 0.55, -0.6]], [[0.06, 1.28, 0.48], [-0.55, 0.1, 0.83]], [[-0.28, 1.05, 0.32], [-0.9, -0.25, 0.2]]],
  top: [[[0.05, 1.78, 0.02], [0.05, 0.55, -0.83]], [[0.03, 1.35, 0.5], [0, 0.05, 1]], [[0.0, 0.9, 0.42], [0, -0.75, 0.66]]],
  thrust: [[[0.12, 1.15, -0.05], [0, 0.08, 1]], [[0.06, 1.3, 0.55], [0, 0.02, 1]], [[0.06, 1.28, 0.5], [0, 0.0, 1]]],
  low: [[[0.3, 1.3, -0.05], [0.7, 0.2, -0.6]], [[0.05, 0.95, 0.4], [-0.6, -0.45, 0.65]], [[-0.3, 0.85, 0.3], [-0.9, -0.4, 0.1]]],
  wheel: [[[0.35, 1.3, -0.1], [0.9, 0.15, -0.4]], [[0.0, 1.2, 0.5], [-0.2, 0.0, 1]], [[-0.35, 1.2, -0.1], [-0.9, 0.1, -0.5]]],
  shove: [[[0.12, 1.2, 0.05], [0.1, 0.95, 0.1]], [[0.12, 1.25, 0.42], [0.05, 0.95, 0.25]], [[0.12, 1.22, 0.35], [0.05, 0.95, 0.2]]],
  exec: [[[0.05, 1.72, 0.3], [0, -0.35, 0.94]], [[0.02, 0.95, 0.55], [0, -0.92, 0.38]], [[0.02, 0.95, 0.55], [0, -0.92, 0.38]]],
};
const mirK = (k) => [[-k[0][0], k[0][1], k[0][2]], [-k[1][0], k[1][1], k[1][2]]];
function lerpPose(p, q, t) {
  const hp = sub(p[0], PIV), hq = sub(q[0], PIV);
  const d = slerp(hp, hq, t), l = len(hp) + (len(hq) - len(hp)) * t;
  return [add(PIV, mul(d, l)), slerp(p[1], q[1], t)];
}
function attackKeys(move, dir) {
  let k;
  if (move.kind === 'shove') k = KEYS.shove;
  else if (move.exec) k = KEYS.exec;
  else if (move.cleave && move.name === 'Wheel strike') k = KEYS.wheel;
  else if (move.thrust || (move.thrustTop && dir === 1)) k = KEYS.thrust;
  else if (move.lowSides && dir !== 1) k = KEYS.low;
  else if (dir === 1) k = KEYS.top;
  else k = KEYS.side;
  if (dir === 0 && k !== KEYS.top && k !== KEYS.thrust && k !== KEYS.shove && k !== KEYS.exec) k = k.map(mirK);
  return k;
}

// ---------------------------------------------------------------- body
function create(spec) {
  const s = spec.scale || 1;
  const rd = { s, wLen: spec.wLen || 1, grip: spec.grip || 0.18, pole: !!spec.pole, p: new Float32Array(N * 3), q: new Float32Array(N * 3), t: new Float32Array(N * 3), k: new Float32Array(N), bones: [], gripOn: true, tipSpeed: 0, ground: null };
  const rest = REST.map((r) => mul(r, s)); rest[16] = add(rest[9], [0, 0, rd.wLen]);
  for (const [a, b] of BONES) rd.bones.push([a, b, len(sub(rest[a], rest[b])), 1]);
  rd.gripBone = [6, 9, rd.grip, 0.6]; rd.gripTip = [6, 16, rd.pole ? rd.wLen - rd.grip : rd.wLen + rd.grip, 0.6];
  rd.upper = len(sub(REST[4], REST[5])) * s; rd.fore = len(sub(REST[5], REST[6])) * s; rd.thigh = len(sub(REST[10], REST[11])) * s; rd.shin = len(sub(REST[11], REST[12])) * s;
  return rd;
}
// place every point at its target (spawn / round reset)
function snap(rd) { rd.p.set(rd.t); rd.q.set(rd.t); }
function toWorld(rd, L, x, z, yaw, y0) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
  for (let i = 0; i < N; i++) { const l = L[i]; rd.t[i * 3] = x + l[0] * rx + l[2] * fx; rd.t[i * 3 + 1] = (y0 || 0) + l[1]; rd.t[i * 3 + 2] = z + l[0] * rz + l[2] * fz; }
}
const rotY = (p, a, c) => { const ca = Math.cos(a), sa = Math.sin(a), r = p[0] - c[0], f = p[2] - c[2]; return [c[0] + r * ca - f * sa, p[1], c[2] + r * sa + f * ca]; };

// Compute local pose targets for a standing fighter. o: {cls weapon kind, guardDir (-1 none), attack {move, dir, t, windup, recover},
// walk {ph, mr, mf, amt}, crouch, leanF, leanR, twist, sprint, exhausted, dodge {r,f,amt}, grab, held}
function standPose(rd, o) {
  const s = rd.s, L = REST.map((r) => r.slice());
  const crouch = (o.crouch || 0) + (o.dodge ? 0.12 * o.dodge.amt : 0);
  const w = o.walk || { ph: 0, mr: 0, mf: 0, amt: 0 };
  const bob = -0.035 * Math.abs(Math.sin(w.ph * 2)) * w.amt;
  const pel = [0, 0.98 - crouch + bob, 0];
  // legs
  const stride = 0.26 * Math.min(1.4, w.amt);
  const sw = Math.sin(w.ph), lift = Math.cos(w.ph);
  const baseL = [-0.16, 0.07, 0.11], baseR = [0.16, 0.07, -0.12];
  if (o.guardDir < 0) { baseL[2] = 0.03; baseR[2] = -0.03; baseL[0] = -0.13; baseR[0] = 0.13; }
  const fL = add(baseL, [w.mr * stride * sw, Math.max(0, lift) * 0.13 * Math.min(1, w.amt), w.mf * stride * sw]);
  const fR = add(baseR, [-w.mr * stride * sw, Math.max(0, -lift) * 0.13 * Math.min(1, w.amt), -w.mf * stride * sw]);
  if (o.dodge) { fL[0] -= o.dodge.r * 0.15 * o.dodge.amt; fR[0] -= o.dodge.r * 0.15 * o.dodge.amt; }
  const hipL = add(pel, [-0.11, -0.04, 0]), hipR = add(pel, [0.11, -0.04, 0]);
  const kl = ik(mul(hipL, 1), fL, rd.thigh / s, rd.shin / s, [-0.15, 0, 1]), kr = ik(hipR, fR, rd.thigh / s, rd.shin / s, [0.15, 0, 1]);
  L[0] = pel; L[10] = hipL; L[13] = hipR; L[11] = kl.mid; L[12] = kl.end; L[14] = kr.mid; L[15] = kr.end;
  // upper body
  let lf = 0.03 + (o.leanF || 0) + (o.sprint ? 0.14 : 0) + (o.exhausted ? 0.06 : 0) + (o.dodge ? o.dodge.f * 0.12 * o.dodge.amt : 0);
  let lr = (o.leanR || 0) + (o.dodge ? o.dodge.r * 0.12 * o.dodge.amt : 0);
  const up = (h) => [lr * h, 0, lf * h];
  const chest = add(add(pel, [0, 0.38, 0.0]), up(1)), neck = add(add(pel, [0, 0.56, 0]), up(1.4)), head = add(add(pel, [0, 0.72, 0.02]), up(1.8));
  let shL = add(add(pel, [-0.2, 0.49, -0.0]), up(1.3)), shR = add(add(pel, [0.2, 0.49, 0]), up(1.3));
  // weapon pose
  const kind = o.kind || 'sword', G = GUARD[kind];
  let gp = o.guardDir >= 0 ? G[o.guardDir] : G[3];
  if (o.exhausted && o.guardDir >= 0) gp = lerpPose(gp, G[3], 0.3);
  if (o.sprint) gp = G[3];
  let wp = gp, tw = 0;
  const A = o.attack;
  if (A) {
    const K = attackKeys(A.move, A.dir);
    const heavy = A.move.kind === 'heavy';
    const split = heavy ? 0.78 : 0.62;
    const twW = A.dir === 2 ? -0.55 : A.dir === 0 ? 0.55 : 0;
    if (A.t < A.windup) {
      const u = A.t / A.windup;
      if (u < split) { const v = smooth(u / split); wp = lerpPose(gp, K[0], v); tw = twW * v; }
      else { const v = easeIn((u - split) / (1 - split)); wp = lerpPose(K[0], K[1], v); tw = twW + (-twW * 1.6) * v; }
      lf += A.move.kind === 'shove' ? 0.25 * smooth(u) : 0.06 * smooth(u);
    } else {
      const v = Math.min(1, (A.t - A.windup) / A.recover);
      if (v < 0.35) { const x = v / 0.35; wp = lerpPose(K[1], K[2], x); tw = -twW * 0.6 * (1 - x) + -twW * 0.9 * x; }
      else { const x = smooth((v - 0.35) / 0.65); wp = lerpPose(K[2], gp, x); tw = -twW * 0.9 * (1 - x); }
      lf += A.move.kind === 'shove' ? 0.25 * (1 - v) : 0.06 * (1 - v);
    }
  }
  if (o.twist) tw += o.twist;
  // apply lean change from the attack
  const extra = lf - (0.03 + (o.leanF || 0) + (o.sprint ? 0.14 : 0) + (o.exhausted ? 0.06 : 0) + (o.dodge ? o.dodge.f * 0.12 * o.dodge.amt : 0));
  const ex = (p, h) => add(p, [0, 0, extra * h]);
  let hR = ex(wp[0], 1.3), dir = norm(wp[1]);
  // arms
  let hL;
  if (o.grab) { hL = ex([-0.08, 1.28, 0.55], 1.3); hR = ex([0.25, 1.0, 0.2], 1.3); dir = norm([0.15, -0.3, 1]); }
  else if (o.held) { hL = [-0.3, 1.45, 0.25]; hR = [0.3, 1.4, 0.2]; dir = norm([0.3, 0.6, 0.6]); }
  else hL = rd.pole ? add(hR, mul(dir, rd.grip / s)) : add(hR, mul(dir, -rd.grip / s));
  const aR = ik(shR, hR, rd.upper / s, rd.fore / s, [0.7, -0.7, -0.3]);
  const aL = ik(shL, hL, rd.upper / s, rd.fore / s, [-0.7, -0.7, -0.3]);
  hR = aR.end;
  L[1] = ex(chest, 1); L[2] = ex(neck, 1.4); L[3] = ex(head, 1.8); L[4] = ex(shL, 1.3); L[7] = ex(shR, 1.3);
  L[5] = aL.mid; L[6] = aL.end; L[8] = aR.mid; L[9] = hR; L[16] = add(hR, mul(dir, rd.wLen / s));
  // twist the upper body around the pelvis
  if (tw) { const c = pel; for (const i of [1, 2, 4, 5, 6, 7, 8, 9, 16]) L[i] = rotY(L[i], tw, c); L[3] = rotY(L[3], tw * 0.4, c); }
  for (let i = 0; i < N; i++) L[i] = mul(L[i], s);
  return L;
}
function lerpPoseArr(A, B, t) { return A.map((a, i) => lerp(a, B[i], t)); }
const scaled = (arr, s) => arr.map((r) => mul(r, s));

// ---------------------------------------------------------------- simulation
const G = 9.8;
function step(rd, dt, groundAt) {
  const p = rd.p, q = rd.q, t = rd.t, k = rd.k;
  const damp = 0.965, g = G * dt * dt;
  for (let i = 0; i < N; i++) {
    const j = i * 3;
    for (let a = 0; a < 3; a++) { const x = p[j + a], v = (x - q[j + a]) * damp; q[j + a] = x; p[j + a] = x + v; }
    p[j + 1] -= g;
  }
  for (let i = 0; i < N; i++) { const j = i * 3, kk = k[i]; if (kk <= 0) continue; p[j] += (t[j] - p[j]) * kk; p[j + 1] += (t[j + 1] - p[j + 1]) * kk; p[j + 2] += (t[j + 2] - p[j + 2]) * kk; }
  const extra = rd.gripOn ? [rd.gripBone, rd.gripTip] : [];
  for (let it = 0; it < 4; it++) {
    for (const bl of [extra, rd.bones]) for (const b of bl) {
      const a = b[0] * 3, c = b[1] * 3;
      const dx = p[c] - p[a], dy = p[c + 1] - p[a + 1], dz = p[c + 2] - p[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const diff = ((d - b[2]) / d) * 0.5 * b[3];
      // the weapon tip is light: the hand moves it, not the other way round
      if (b[1] === 16) { p[c] -= dx * diff * 2; p[c + 1] -= dy * diff * 2; p[c + 2] -= dz * diff * 2; continue; }
      p[a] += dx * diff; p[a + 1] += dy * diff; p[a + 2] += dz * diff; p[c] -= dx * diff; p[c + 1] -= dy * diff; p[c + 2] -= dz * diff;
    }
    for (let i = 0; i < N; i++) {
      const j = i * 3; const gy = groundAt ? groundAt(p[j], p[j + 2]) : 0; const r = RAD[i];
      if (p[j + 1] < gy + r) {
        p[j + 1] = gy + r;
        if (it === 3) { q[j] = p[j] - (p[j] - q[j]) * 0.55; q[j + 2] = p[j + 2] - (p[j + 2] - q[j + 2]) * 0.55; if (q[j + 1] < p[j + 1] - 0.0) q[j + 1] = p[j + 1] - (p[j + 1] - q[j + 1]) * 0.3; }
      }
    }
  }
  // the blade is rigid: put the tip back at its exact length from the hand
  { const h = 9 * 3, tp = 16 * 3, L = rd.bones[17][2]; const dx = p[tp] - p[h], dy = p[tp + 1] - p[h + 1], dz = p[tp + 2] - p[h + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; p[tp] = p[h] + dx / d * L; p[tp + 1] = p[h + 1] + dy / d * L; p[tp + 2] = p[h + 2] + dz / d * L; }
  const j = 16 * 3; rd.tipSpeed = Math.hypot(p[j] - q[j], p[j + 1] - q[j + 1], p[j + 2] - q[j + 2]) / dt;
}
function setK(rd, base, upperMul, legsK) {
  for (let i = 0; i < N; i++) rd.k[i] = base;
  if (upperMul != null) for (const i of UPPER) rd.k[i] = base * upperMul;
  if (legsK != null) for (const i of [10, 11, 12, 13, 14, 15]) rd.k[i] = legsK;
}
// kick a point (and its neighbours a bit): velocity change in m/s
function impulse(rd, i, vx, vy, vz, dt) {
  const kick = (n, s) => { const j = n * 3; rd.q[j] -= vx * dt * s; rd.q[j + 1] -= vy * dt * s; rd.q[j + 2] -= vz * dt * s; };
  kick(i, 1);
  for (const b of rd.bones) { if (b[0] === i) kick(b[1], 0.45); else if (b[1] === i) kick(b[0], 0.45); }
}
function pt(rd, i) { const j = i * 3; return [rd.p[j], rd.p[j + 1], rd.p[j + 2]]; }
// distance from point x to segment ab
function segDist(x, a, b) { const ab = sub(b, a); const tt = Math.max(0, Math.min(1, dot(sub(x, a), ab) / (dot(ab, ab) || 1e-6))); return len(sub(x, add(a, mul(ab, tt)))); }
// closest distance between two segments (sampled; fine for short bones)
function segSegDist(a, b, c, d) { let best = 1e9; for (let i = 0; i <= 8; i++) { const x = lerp(a, b, i / 8); best = Math.min(best, segDist(x, c, d)); } return best; }
// which body part of rd is closest to the blade (hand -> tip of the attacker)
const PART_SEGS = { head: [[3, 2]], torso: [[0, 1], [1, 2], [4, 7]], arms: [[4, 5], [5, 6], [7, 8], [8, 9]], legs: [[10, 11], [11, 12], [13, 14], [14, 15]] };
function closestPart(rd, hand, tip) {
  let best = null, bd = 1e9;
  for (const part in PART_SEGS) for (const [a, b] of PART_SEGS[part]) {
    let d = segSegDist(hand, tip, pt(rd, a), pt(rd, b)); if (part === 'head') d -= 0.06; if (part === 'arms') d += 0.04;
    if (d < bd) { bd = d; best = part; }
  }
  return { part: best, dist: bd };
}
const API = { P, N, REST, LIE, KNEEL, BONES, RAD, create, snap, toWorld, standPose, lerpPoseArr, scaled, step, setK, impulse, pt, closestPart, segDist, v: { add, sub, mul, len, norm, dot, cross, lerp, slerp, smooth } };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HGSRag = API;
})(typeof window !== 'undefined' ? window : globalThis);
