// Higanbana Steel v2.0: synthesized sound (WebAudio only, no audio files). Steel clangs and parry rings, cuts and blunt hits,
// armor pings, swing whooshes that get louder and sharper with swing power, grunts and pain voices with a pitch per fighter,
// footsteps, body falls, crowd, round drums and a sparse menu tune. Buses: effects and music into master -> compressor.
// World sounds are panned by where they happen relative to the camera. Exposes window.HGSAudio.
(function () {
'use strict';
let AC = null, master = null, sfx = null, music = null, NB = null, crowdG = null;
const vol = { master: 0.8, sfx: 1, music: 0.45 };
function init() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return true; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = AC.createGain(); master.connect(comp); comp.connect(AC.destination);
    sfx = AC.createGain(); sfx.connect(master); music = AC.createGain(); music.connect(master);
    NB = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVol(); return true;
  } catch (e) { AC = null; return false; }
}
function applyVol() { if (!AC) return; master.gain.value = vol.master; sfx.gain.value = vol.sfx; music.gain.value = vol.music * 0.6; }
function setVolumes(m, s, mu) { vol.master = m; vol.sfx = s; vol.music = mu; applyVol(); }
function out(pan, g, bus) { const gn = AC.createGain(); gn.gain.value = g; if (AC.createStereoPanner && pan) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); gn.connect(p); p.connect(bus || sfx); } else gn.connect(bus || sfx); return gn; }
function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function nz(o, t, dur, type, f, q, peak, a, f2) { const s = AC.createBufferSource(); s.buffer = NB; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; const g = AC.createGain(); env(g, t, peak, a || 0.002, dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 1.5); s.stop(t + dur + (a || 0.002) + 0.05); }
function osc(o, t, type, f0, f1, dur, peak, a) { const x = AC.createOscillator(); x.type = type; x.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) x.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); const g = AC.createGain(); env(g, t, peak, a || 0.003, dur); x.connect(g); g.connect(o); x.start(t); x.stop(t + dur + (a || 0.003) + 0.05); }
const rv = (x, k) => x * (1 + (Math.random() - 0.5) * k);
// metal: inharmonic partials
function ring(o, t, f, g, dur) { [1, 2.32, 3.86, 5.41, 7.1].forEach((m, i) => osc(o, t, 'sine', f * m * rv(1, 0.02), f * m * 0.995, dur * (1 - i * 0.15), g / (1 + i * 1.2), 0.001)); }
// voice: sawtooth through two formant filters
function voice(o, t, pitch, dur, g, vowel, glide) {
  const F = { a: [750, 1200], u: [450, 900], e: [550, 1800], o: [520, 950], h: [800, 1500] }[vowel || 'u'];
  const x = AC.createOscillator(); x.type = 'sawtooth'; x.frequency.setValueAtTime(pitch, t); x.frequency.exponentialRampToValueAtTime(pitch * (glide || 0.8), t + dur);
  const vib = AC.createOscillator(); vib.frequency.value = 6 + Math.random() * 3; const vg = AC.createGain(); vg.gain.value = pitch * 0.02; vib.connect(vg); vg.connect(x.frequency);
  const mix = AC.createGain(); mix.gain.value = 1;
  for (const f of F) { const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * rv(1, 0.1); bp.Q.value = 6; x.connect(bp); bp.connect(mix); }
  const gg = AC.createGain(); env(gg, t, g, 0.02, dur); mix.connect(gg); gg.connect(o);
  x.start(t); vib.start(t); x.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  nz(o, t, dur * 0.8, 'bandpass', F[0] * 1.5, 1, g * 0.35, 0.02);
}
const S = {
  clang: (o, t, k) => { ring(o, t, rv(820, 0.15), 0.35 * k, 0.7); nz(o, t, 0.05, 'highpass', 3500, 1, 0.9 * k); nz(o, t, 0.12, 'bandpass', 1800, 3, 0.4 * k); },
  parry: (o, t) => { ring(o, t, rv(1240, 0.05), 0.45, 1.4); ring(o, t + 0.01, 620, 0.25, 1.0); nz(o, t, 0.08, 'highpass', 4000, 1, 1.0); osc(o, t, 'sine', 2400, 2350, 0.8, 0.12); },
  cut: (o, t, k) => { nz(o, t, 0.09, 'bandpass', rv(1400, 0.3), 1.5, 0.9 * k, 0.002, 500); nz(o, t + 0.02, 0.16, 'lowpass', 700, 1, 0.6 * k); osc(o, t, 'sine', 150, 70, 0.12, 0.5 * k); },
  blunt: (o, t, k) => { osc(o, t, 'sine', 120, 45, 0.25, 1.1 * k); nz(o, t, 0.15, 'lowpass', 600, 0.8, 1.0 * k, 0.002, 150); nz(o, t, 0.04, 'bandpass', 2000, 2, 0.3 * k); },
  armor: (o, t, k) => { ring(o, t, rv(560, 0.2), 0.3 * k, 0.45); nz(o, t, 0.08, 'bandpass', 2600, 2, 0.6 * k); osc(o, t, 'sine', 110, 60, 0.15, 0.6 * k); },
  armorOff: (o, t) => { ring(o, t, 700, 0.3, 0.6); for (let i = 0; i < 3; i++) ring(o, t + 0.35 + i * 0.16, rv(900, 0.2), 0.12 / (i + 1), 0.25); },
  whoosh: (o, t, k, heavy) => { nz(o, t, heavy ? 0.32 : 0.2, 'bandpass', heavy ? 380 : 650, 1.2, 0.5 * k, 0.04, (heavy ? 1500 : 2600) * k); },
  footstep: (o, t, k) => { nz(o, t, 0.06, 'lowpass', 500, 1, 0.25 * k); },
  dodge: (o, t) => { nz(o, t, 0.25, 'bandpass', 500, 0.8, 0.4, 0.03, 1600); nz(o, t + 0.2, 0.06, 'lowpass', 400, 1, 0.35); },
  fall: (o, t) => { osc(o, t, 'sine', 90, 35, 0.4, 1.0); nz(o, t, 0.35, 'lowpass', 400, 0.7, 0.9, 0.003, 100); nz(o, t + 0.1, 0.2, 'lowpass', 300, 1, 0.4); },
  grab: (o, t) => { nz(o, t, 0.15, 'bandpass', 900, 1, 0.5, 0.01); osc(o, t, 'sine', 140, 90, 0.1, 0.4); },
  shove: (o, t) => { osc(o, t, 'sine', 100, 50, 0.2, 0.9); nz(o, t, 0.12, 'lowpass', 500, 1, 0.8); },
  wall: (o, t) => { osc(o, t, 'sine', 70, 35, 0.35, 1.1); nz(o, t, 0.3, 'lowpass', 350, 0.8, 1.0, 0.003, 90); nz(o, t, 0.1, 'bandpass', 1500, 1, 0.3); },
  spikes: (o, t) => { nz(o, t, 0.25, 'bandpass', 900, 1.2, 0.9, 0.002, 300); osc(o, t, 'sine', 160, 60, 0.3, 0.7); nz(o, t + 0.05, 0.2, 'lowpass', 600, 1, 0.6); },
  feint: (o, t) => { nz(o, t, 0.1, 'highpass', 2000, 1, 0.25, 0.01); },
  gong: (o, t) => { ring(o, t, 110, 0.6, 3.5); osc(o, t, 'sine', 55, 54, 3, 0.4, 0.01); },
  drum: (o, t, k) => { osc(o, t, 'sine', 95, 45, 0.5, 1.0 * (k || 1)); nz(o, t, 0.2, 'lowpass', 300, 0.8, 0.6 * (k || 1)); },
  click: (o, t) => { osc(o, t, 'triangle', 900, 700, 0.05, 0.18); },
  buy: (o, t) => { [0, 0.06, 0.12].forEach((d, i) => ring(o, t + d, 1200 + i * 300, 0.12, 0.4)); },
  locked: (o, t) => { osc(o, t, 'square', 180, 140, 0.12, 0.12); },
  shield: (o, t, k) => { nz(o, t, 0.14, 'lowpass', 900, 1.2, 0.5 * k, 0.002, 200); osc(o, t, 'sine', 130, 70, 0.18, 0.4 * k); ring(o, t + 0.005, 520, 0.06 * k, 0.35); },
  clash: (o, t, k) => { ring(o, t, 760 * rv(1, 0.08), 0.22 * k, 0.9); ring(o, t + 0.04, 990 * rv(1, 0.08), 0.14 * k, 0.7); nz(o, t, 0.08, 'highpass', 3000, 0.7, 0.3 * k); },
  fire: (o, t, k) => { for (let i = 0; i < 5; i++) nz(o, t + Math.random() * 0.3, 0.03, 'bandpass', 1800 + Math.random() * 2000, 2, 0.12 * k); nz(o, t, 0.5, 'lowpass', 500, 0.7, 0.08 * k, 0.05); },
  wood: (o, t, k) => { nz(o, t, 0.18, 'bandpass', 700, 1.5, 0.6 * k); osc(o, t, 'triangle', 220, 90, 0.12, 0.25 * k); nz(o, t + 0.05, 0.25, 'bandpass', 1500, 3, 0.2 * k); },
  grip: (o, t) => { nz(o, t, 0.2, 'bandpass', 4000, 6, 0.12, 0.02, 2500); },
};
function play(name, o) {
  if (!AC) return; o = o || {}; const t = AC.currentTime + (o.delay || 0);
  const d = o.dist == null ? 0 : o.dist; const g = (o.vol == null ? 1 : o.vol) / (1 + d * d * 0.012);
  if (g < 0.02) return;
  const bus = out(o.pan || 0, g, o.music ? music : sfx); const fn = S[name]; if (fn) fn(bus, t, o.k == null ? 1 : o.k, o.heavy);
}
// voices: kind effort | pain | death | fall; v = fighter voice pitch factor
function vox(kind, v, o) {
  if (!AC) return; o = o || {}; const t = AC.currentTime + (o.delay || 0); const d = o.dist || 0; const g = (o.vol == null ? 1 : o.vol) / (1 + d * d * 0.012);
  const bus = out(o.pan || 0, g); const p = 115 * (v || 1) * rv(1, 0.12);
  if (kind === 'effort') voice(bus, t, p * 1.05, 0.18 + Math.random() * 0.08, 0.32, Math.random() < 0.5 ? 'h' : 'a', 0.85);
  else if (kind === 'heavy') voice(bus, t, p * 0.95, 0.32, 0.4, 'a', 0.75);
  else if (kind === 'pain') voice(bus, t, p * 1.25, 0.2 + Math.random() * 0.1, 0.36, Math.random() < 0.5 ? 'u' : 'e', 0.7);
  else if (kind === 'death') { voice(bus, t, p * 1.1, 0.75, 0.42, 'a', 0.5); }
  else if (kind === 'fall') voice(bus, t, p * 1.4, 1.3, 0.38, 'a', 0.35);
  else if (kind === 'breath') nz(bus, t, 0.35, 'bandpass', 900, 0.8, 0.12, 0.08);
}
// crowd murmur (mud pit) that swells on big moments
function crowd(on) {
  if (!AC) return;
  if (on && !crowdG) {
    crowdG = AC.createGain(); crowdG.gain.value = 0.0; crowdG.connect(sfx);
    const s = AC.createBufferSource(); s.buffer = NB; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; s.connect(f); f.connect(crowdG); s.start(); crowdG._src = s;
    crowdG.gain.setTargetAtTime(0.08, AC.currentTime, 1);
  } else if (!on && crowdG) { const g = crowdG; crowdG = null; g.gain.setTargetAtTime(0, AC.currentTime, 0.3); setTimeout(() => { try { g._src.stop(); } catch (e) { /* */ } }, 1500); }
}
function cheer(k) { if (!AC || !crowdG) return; const t = AC.currentTime; crowdG.gain.cancelScheduledValues(t); crowdG.gain.setTargetAtTime(0.08 + 0.35 * (k || 1), t, 0.08); crowdG.gain.setTargetAtTime(0.08, t + 0.8, 0.8); }
// sparse menu tune: a frame drum, a low drone and a dorian recorder line
let musicT = null, musicOn = false;
const PENTA = [293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33]; // D dorian
function flute(o, t, f, dur) { const x = AC.createOscillator(); x.type = 'triangle'; x.frequency.setValueAtTime(f * 0.97, t); x.frequency.linearRampToValueAtTime(f, t + 0.08); const vib = AC.createOscillator(); vib.frequency.value = 5; const vg = AC.createGain(); vg.gain.value = f * 0.012; vib.connect(vg); vg.connect(x.frequency); const g = AC.createGain(); env(g, t, 0.12, 0.12, dur); x.connect(g); g.connect(o); x.start(t); vib.start(t); x.stop(t + dur + 0.2); vib.stop(t + dur + 0.2); nz(o, t, dur * 0.6, 'bandpass', f * 2, 4, 0.03, 0.1); }
function startMusic() {
  if (!AC || musicOn) return; musicOn = true; let step = 0;
  const tick = () => {
    if (!musicOn) return; const t = AC.currentTime + 0.05; const o = out(0, 1, music);
    if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6) S.drum(o, t, step % 8 === 0 ? 0.8 : 0.45);
    if (step % 4 === 0 && Math.random() < 0.7) flute(o, t, PENTA[(Math.random() * PENTA.length) | 0], 0.9 + Math.random());
    if (step % 16 === 0) { osc(o, t, 'sawtooth', 73.4, 73.4, 5.2, 0.025, 0.8); osc(o, t, 'sawtooth', 110, 110, 5.2, 0.015, 0.8); }
    step++; musicT = setTimeout(tick, 330);
  };
  tick();
}
function stopMusic() { musicOn = false; if (musicT) clearTimeout(musicT); }
window.HGSAudio = { init, setVolumes, play, vox, crowd, cheer, startMusic, stopMusic, get ctx() { return AC; } };
})();
