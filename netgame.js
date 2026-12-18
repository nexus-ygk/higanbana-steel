// Higanbana Steel v2.0: online play, peer-to-peer over WebRTC (PeerJS, same approach as Higanbana Strike v3 and Gates).
// The host's browser runs the whole fight (sim, ragdolls and bots). Clients send their input about 30 times a second and draw
// snapshots the host sends 20 times a second (fighter state plus every ragdoll point, smoothed between snapshots).
// 1v1 Duel or 2v2 Brawl; bots fill empty slots; if a player leaves, a bot takes over their fighter. Each player brings a stock fighter or
// one of their own characters (body, gear, weapon, heraldry); the host cleans it with sanitizeChar before anyone sees it.
'use strict';
const SNAP_DT = 1 / 20, IN_DT = 1 / 30, MAXP = 4;
let net = null, pendingJoin = null;
const cleanName = (n) => String(n || '').replace(/[^\w .\-\[\]]/g, '').slice(0, 16) || 'Player';
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const STATES = ['idle', 'attack', 'blockstun', 'stagger', 'parried', 'dodge', 'gb', 'gbMiss', 'gbHold', 'gbHeld', 'thrown', 'down', 'getup', 'exec', 'execVictim', 'dead', 'fall', 'recoil', 'emote', 'regrip'];
const MOVEKEYS = ['', 'light', 'light2', 'heavy', 'finisher', 'dodgeLight', 'special', 'exec'];
function mpStatus(t, bad) { const e = $('mpStatus'); if (e) { e.textContent = t; e.className = bad ? 'bad' : ''; } }
$('mMulti').onclick = () => { click(); showScreen('mp'); renderMp(); };
$('mpBack').onclick = () => { if (net && !net.started) netLeave(); toMenu(); };
window.openMpJoin = function (code) { pendingJoin = NET ? NET.cleanCode(code) : code; showScreen('mp'); renderMp(); if (pendingJoin) setTimeout(() => mpJoin(pendingJoin), 300); };
function lobbyPlayers() {
  if (!net) return [];
  if (net.role === 'client') return net.players || [];
  const out = [Object.assign({ pid: 'host', host: true, ping: 0, cls: net.me.char.cls }, net.me)];
  for (const p of net.peers.values()) out.push({ pid: p.pid, name: p.name, team: p.team, cls: p.char.cls, char: p.char, ping: p.ping | 0 });
  return out;
}
const perTeam = () => (net && net.cfg.mode === 'brawl' ? 2 : 1);
const teamCount = (t) => lobbyPlayers().filter((p) => p.team === t).length;
function renderMp() {
  const box = $('mpBody'); if (!box) return;
  if (!net || !net.code) {
    box.innerHTML = `<div class="set"><span>Your name</span><input id="mpName" maxlength="16" value="${esc(settings.name)}"></div>
      <div class="mpcols"><div><h3>Host a game</h3><p>Creates a room in your browser. You get a short code and a link to send a friend. 1v1 Duel or 2v2 Brawl; bots fill empty slots.</p><button class="pbtn" id="mpHost">Host a game</button></div>
      <div><h3>Join a game</h3><p>Type the code your friend sent, or open their link.</p><input id="mpCode" maxlength="8" placeholder="CODE" value="${esc(pendingJoin || '')}" style="text-transform:uppercase;width:120px"> <button class="pbtn" id="mpJoin">Join</button></div></div>
      <div id="mpStatus"></div>
      <div class="mpnote">Online play is peer-to-peer (WebRTC). The free public PeerJS server only introduces the browsers; the host's browser runs the fight. Some strict networks (some school, office or mobile networks) block direct connections and joining can fail there.</div>`;
    $('mpName').oninput = (e) => { settings.name = cleanName(e.target.value); saveSettings(); };
    $('mpHost').onclick = () => mpHost(); $('mpJoin').onclick = () => mpJoin($('mpCode').value);
    return;
  }
  const host = net.role === 'host', mine = host ? 'host' : net.myPid;
  const share = location.origin + location.pathname + '?join=' + net.code;
  const rows = lobbyPlayers().map((p) => `<tr><td>${esc(p.name)}${p.host ? ' <span class="dim">HOST</span>' : ''}${p.pid === mine ? ' (you)' : ''}</td><td style="color:${p.team ? '#ff8a80' : '#8ab8ff'}">${p.team ? 'Red' : 'Blue'}</td><td>${p.char ? esc(p.char.name) + ' <span class="dim">(' + R.CLASSES[p.char.cls].name + ', ' + GE.WEAPONS[p.char.weapon].name + ')</span>' : '-'}</td><td>${p.host ? '' : (p.ping | 0) + ' ms'}</td></tr>`).join('');
  const me2 = lobbyPlayers().find((p) => p.pid === mine) || {};
  const cfg = net.cfg;
  box.innerHTML = `<div class="mpcode">Room code <b>${esc(net.code)}</b> <button class="pbtn sm" id="mpCopy">Copy invite link</button></div><div class="mplink">${esc(share)}</div>
    <table class="st"><tr><th>Player (${lobbyPlayers().length}/${MAXP})</th><th>Team</th><th>Fighter</th><th>Ping</th></tr>${rows}</table>
    <div class="set"><span>Mode${host ? '' : ' (host picks)'}</span><span>${[['duel', 'Duel 1v1 (best of 5)'], ['brawl', 'Brawl 2v2 (best of 3)']].map(([k, n]) => `<button class="tog ${cfg.mode === k ? 'on' : ''}" ${host ? `data-mode="${k}"` : 'disabled'}>${n}</button>`).join('')}</span></div>
    <div class="set"><span>Arena${host ? '' : ' (host picks)'}</span><span>${S.ARENA_IDS.map((a) => `<button class="tog ${cfg.arena === a ? 'on' : ''}" ${host ? `data-ar="${a}"` : 'disabled'}>${S.ARENAS[a].name}</button>`).join('')}</span></div>
    <div class="set"><span>Bots${host ? '' : ' (host picks)'}</span><span>${AI.DIFF.map((d, i) => `<button class="tog ${cfg.diff === i ? 'on' : ''}" ${host ? `data-diff="${i}"` : 'disabled'}>${d.name}</button>`).join('')}</span></div>
    <div class="set"><span>Your team</span><span><button class="tog ${me2.team === 0 ? 'on' : ''}" data-mt="0">Blue</button><button class="tog ${me2.team === 1 ? 'on' : ''}" data-mt="1">Red</button></span></div>
    <div class="set slot"><span>Your fighter</span><span>${R.CLASS_IDS.map((c) => `<button class="tog ${settings.pick === 'c:' + c ? 'on' : ''}" data-cl="c:${c}">${R.CLASSES[c].name}</button>`).join('')}${profile.chars.map((c, i) => `<button class="tog ${settings.pick === 'u:' + i ? 'on' : ''}" data-cl="u:${i}">${esc(c.name)}</button>`).join('')}</span></div>
    <div id="mpStatus">${net.started ? 'Fight in progress' : host ? 'Send the link, then press Start. Empty slots get bots.' : 'Waiting for the host to start...'}</div>
    ${host ? `<button class="pbtn" id="mpStart" ${net.started ? 'disabled' : ''}>Start fight</button> ` : ''}<button class="pbtn" id="mpLeave">${host ? 'Close room' : 'Leave'}</button>
    <div class="mpnote">Peer-to-peer over WebRTC with the public PeerJS broker. No game server: if the host leaves, the fight ends.</div>`;
  $('mpCopy').onclick = () => { try { navigator.clipboard.writeText(share); mpStatus('Invite link copied'); } catch (e) { mpStatus(share); } };
  box.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { cfg.mode = b.dataset.mode; fixTeams(); lobbyBroadcast(); renderMp(); }));
  box.querySelectorAll('[data-ar]').forEach((b) => (b.onclick = () => { cfg.arena = b.dataset.ar; lobbyBroadcast(); renderMp(); }));
  box.querySelectorAll('[data-diff]').forEach((b) => (b.onclick = () => { cfg.diff = +b.dataset.diff; lobbyBroadcast(); renderMp(); }));
  box.querySelectorAll('[data-mt]').forEach((b) => (b.onclick = () => mpSetTeam(+b.dataset.mt)));
  box.querySelectorAll('[data-cl]').forEach((b) => (b.onclick = () => mpPick(b.dataset.cl)));
  if ($('mpStart')) $('mpStart').onclick = () => { if (!net.started) mpStart(); };
  $('mpLeave').onclick = () => { netLeave(); renderMp(); };
}
function fixTeams() { if (!net || net.role !== 'host') return; const pt = perTeam(); const all = lobbyPlayers(); for (const t of [0, 1]) { let n = 0; for (const p of all) if (p.team === t) { n++; if (n > pt) { const q = p.pid === 'host' ? net.me : net.peers.get(p.pid); if (q) q.team = 1 - t; } } } }
// ---------------------------------------------------------------- host
async function mpHost() {
  if (!NET) return mpStatus('Networking failed to load', true);
  AU && AU.init(); mpStatus('Creating a room...');
  try {
    const code = await NET.host({ msg: hostMsg, open: () => {}, close: hostPeerClosed, error: (e) => mpStatus('Network error: ' + (e && e.type || e), true) });
    net = { role: 'host', code, peers: new Map(), cfg: { mode: 'duel', arena: settings.arena, diff: settings.diff }, started: false, me: { name: settings.name, team: 0, char: GE.sanitizeChar(charFromPick(settings.pick)) }, snapT: 0 };
    NETS.role = 'host'; renderMp();
  } catch (e) { mpStatus(String(e && e.message || e), true); }
}
function mpSetTeam(t) {
  if (!net) return; click();
  if (net.role === 'host') { if (!net.started && (net.me.team === t || teamCount(t) < perTeam())) { net.me.team = t; lobbyBroadcast(); renderMp(); } }
  else NET.toHost({ t: 'team', team: t });
}
function mpPick(pk) {
  if (!net) return; if (!R.CLASSES[pk]) { /* v2 picks: c:<class> or u:<index> */ } else pk = 'c:' + pk;
  click(); settings.pick = pk; const ch = GE.sanitizeChar(charFromPick(pk)); settings.cls = ch.cls; saveSettings();
  if (net.role === 'host') { net.me.char = ch; lobbyBroadcast(); renderMp(); } else NET.toHost({ t: 'pick', char: ch });
}
function lobbyBroadcast() { if (!net || net.role !== 'host') return; NET.broadcast({ t: 'lobby', players: lobbyPlayers(), cfg: net.cfg, started: net.started, code: net.code }); if ($('mp').style.display !== 'none') renderMp(); }
function okChar(c, name) { const ch = GE.sanitizeChar(c && typeof c === 'object' ? c : {}); if (name) ch.name = cleanName(name); return ch; }
function hostMsg(pid, m) {
  if (!m || typeof m !== 'object' || !net) return;
  let p = net.peers.get(pid);
  if (m.t === 'hello') {
    if (m.ver !== VERSION) { NET.send(pid, { t: 'reject', why: `Version mismatch: host has ${VERSION}, you have ${m.ver}. Reload the page.` }); NET.kick(pid); return; }
    if (net.peers.size + 1 >= MAXP) { NET.send(pid, { t: 'reject', why: 'The room is full (4 players).' }); NET.kick(pid); return; }
    const team = teamCount(0) <= teamCount(1) ? 0 : 1;
    p = { pid, lastSeen: performance.now(), name: cleanName(m.name), team, char: okChar(m.char || { cls: m.cls }), ping: 0, fid: -1, inp: S.blankInput() };
    net.peers.set(pid, p); NET.send(pid, { t: 'welcome', you: pid });
    if (net.started) joinRunning(p); else { fixTeams(); lobbyBroadcast(); }
    return;
  }
  if (!p) return;
  p.lastSeen = performance.now();
  switch (m.t) {
    case 'team': if (!net.started && (m.team === 0 || m.team === 1) && (p.team === m.team || teamCount(m.team) < perTeam())) { p.team = m.team; lobbyBroadcast(); } break;
    case 'pick': if (!net.started) { p.char = okChar(m.char || { cls: m.cls }); lobbyBroadcast(); } break;
    case 'ping': NET.send(pid, { t: 'pong', ts: m.ts }); p.ping = Math.max(0, Math.min(999, +m.rtt || 0)); break;
    case 'in': if (net.started && m.i && typeof m.i === 'object') {
      const i = m.i, q = p.inp; const n = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
      q.mx = n(i.mx, -1, 1); q.mz = n(i.mz, -1, 1); q.stance = (i.st | 0) % 3; q.lock = !!i.lk; q.target = i.tg | 0; q.sprint = !!i.sp; q.mt += n(i.mt, 0, 2000);
      for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge', 'grip']) if (i[a]) q[a] = true;
      if (i.em) q.emote = Math.max(0, Math.min(5, i.em | 0));
    } break;
  }
}
function hostPeerClosed(pid) {
  if (!net || net.role !== 'host') return; const p = net.peers.get(pid); if (!p) return; net.peers.delete(pid);
  if (net.started && M && p.fid >= 0) { const f = M.fighters[p.fid]; if (f) { f.ctrl = 'bot'; f.pid = null; f.diff = net.cfg.diff; f.ai = null; addFeedText(`${p.name} left, a bot took over`); } }
  lobbyBroadcast();
}
function addFeedText(t) { const el = document.createElement('div'); el.className = 'kf'; el.textContent = t; $('feed').appendChild(el); setTimeout(() => el.remove(), 6000); }
function buildCfg() {
  const pt = perTeam(), used = [];
  const fighters = [];
  const humans = lobbyPlayers();
  for (const t of [0, 1]) {
    const hs = humans.filter((h) => h.team === t).slice(0, pt);
    for (const h of hs) { const ch = h.pid === 'host' ? net.me.char : net.peers.get(h.pid).char; fighters.push(specFromChar(ch, { team: t, ctrl: h.pid === 'host' ? 'player' : 'remote', pid: h.pid, name: h.name })); used.push(h.name); }
    for (let i = hs.length; i < pt; i++) { const b = botSpec(pick(R.CLASS_IDS), t, net.cfg.diff, used, { p: t ? 'crimson' : 'azure', s: pick(GE.PALETTE).id }); b.name += ' (bot)'; fighters.push(b); }
  }
  return { mode: net.cfg.mode, arena: net.cfg.arena, seed: (Math.random() * 1e9) | 0, fighters };
}
function mpStart() {
  if (!net || net.role !== 'host' || net.started) return;
  const cfg = buildCfg(); net.started = true; net.matchCfg = cfg;
  NETS.remoteInput = hostRemoteInput; NETS.afterTick = hostAfterTick; NETS.role = 'host';
  const myId = cfg.fighters.findIndex((f) => f.pid === 'host');
  startMatch(cfg, 'online', { myId });
  for (const p of net.peers.values()) { p.fid = cfg.fighters.findIndex((f) => f.pid === p.pid); p.inp = S.blankInput(); NET.send(p.pid, { t: 'start', cfg: viewCfg(cfg), you: p.fid }); }
  lobbyBroadcast();
}
const viewCfg = (cfg) => Object.assign({}, cfg, { fighters: cfg.fighters.map((f) => Object.assign({}, f, { ctrl: 'view' })) });
function joinRunning(p) {
  const humans = (t) => M.fighters.filter((f) => f.team === t && (f.ctrl === 'player' || f.ctrl === 'remote')).length;
  const team = humans(0) <= humans(1) ? 0 : 1;
  const bot = M.fighters.find((f) => f.team === team && f.ctrl === 'bot') || M.fighters.find((f) => f.ctrl === 'bot');
  if (!bot) { NET.send(p.pid, { t: 'reject', why: 'No free slot' }); NET.kick(p.pid); net.peers.delete(p.pid); return; }
  bot.ctrl = 'remote'; bot.pid = p.pid; bot.name = p.name; bot.ai = null; p.fid = bot.id; p.team = bot.team; p.inp = S.blankInput();
  net.matchCfg.fighters[bot.id] = Object.assign({}, net.matchCfg.fighters[bot.id], { ctrl: 'remote', pid: p.pid, name: p.name });
  NET.send(p.pid, { t: 'start', cfg: viewCfg(net.matchCfg), you: bot.id, late: true });
  addFeedText(`${p.name} joined and took over a bot`);
}
function hostRemoteInput(f) {
  const p = net && [...net.peers.values()].find((x) => x.pid === f.pid);
  if (!p) { f.ctrl = 'bot'; return AI.think(M, f); }
  const q = p.inp; const out = Object.assign({}, q);
  for (const a of ['light', 'heavy', 'feint', 'gb', 'dodge', 'grip']) q[a] = false; q.mt = 0; q.emote = 0;
  return out;
}
function hostAfterTick() {
  if (!net || net.role !== 'host' || !net.started) return;
  net.evBuf = net.evBuf || []; for (const e of M.events) net.evBuf.push(e);
  net.snapT += DT; if (net.snapT < SNAP_DT) return; net.snapT = 0;
  const now = performance.now();
  for (const p of [...net.peers.values()]) if (now - (p.lastSeen || now) > 20000) { hostPeerClosed(p.pid); NET.kick(p.pid); }
  const ev = net.evBuf.splice(0).filter((e) => e.type !== 'whiff').map((e) => { const o = {}; for (const k in e) { const v = e[k]; o[k] = typeof v === 'number' ? r2(v) : v; } return o; });
  const fs = M.fighters.map((f) => {
    const flags = (f.exhausted ? 1 : 0) | (f.limp ? 2 : 0) | (f.weakArm ? 4 : 0) | (f.lock ? 8 : 0) | (f.iframe ? 16 : 0) | (f.sprint ? 32 : 0) | (f.feinted ? 64 : 0) | (f.alt ? 128 : 0) | (f.inFire ? 256 : 0);
    const arm = []; for (const l of R.LOCS) arm.push(f.armor[l].tier, r2(f.armor[l].int));
    const pts = Array.from(f.rag.p, r3);
    return [f.id, STATES.indexOf(f.state), r2(f.st), r2(f.hp), r2(f.stam), flags, r2(f.x), r2(f.z), r2(f.yaw), f.guard, f.stance, f.moveDir, MOVEKEYS.indexOf(f.move && f.move.exec ? 'exec' : f.moveKey), r2(f.windupEff), r2(f.recoverEff), f.target, r2(f.bleed), arm, r2(f.walkPh), r2(f.walkAmt), f.partner, pts, f.name, f.ctrl === 'bot' ? 1 : 0, r2(f.travel), f.stats.dmg | 0, f.stats.hits, f.stats.blocks, f.stats.parries, f.stats.gbs, f.stats.kills, f.emoteId | 0];
  });
  const pr = M.props.map((p) => [r2(p.x), r2(p.z), r2(p.rot), r2(p.roll), p.broken ? 1 : 0]);
  const snap = { t: 's', ph: M.phase, pt: r2(M.phaseT), sc: M.score, rd: M.round, rt: r2(M.rt), sl: r2(M.slowT), ov: M.over ? 1 : 0, w: M.winner, f: fs, ev, pr };
  NET.broadcast(snap);
}
window.netMatchOver = function () {
  if (!net) return;
  const f = me(); const won = f && M.winner === f.team; const before = profile.wins;
  profile.online++; if (won) { profile.onlineWins++; profile.wins++; } else profile.losses++; saveProfile();
  if (net.role === 'host') { net.started = false; NET.broadcast({ t: 'over', w: M.winner, sc: M.score }); lobbyBroadcast(); }
  const t = f ? f.team : 0;
  showEnd(`<h1 class="${won ? 'gold' : 'bad'}">${won ? 'Victory' : 'Defeat'}</h1><p style="text-align:center">${M.score[t]} - ${M.score[1 - t]} · online</p>${newUnlocks(before)}${statsTable()}`, () => { showScreen('mp'); renderMp(); });
  $('endAgain').textContent = 'Back to the room';
};
// ---------------------------------------------------------------- client
async function mpJoin(code) {
  if (!NET) return mpStatus('Networking failed to load', true);
  code = NET.cleanCode(code); if (!code) return mpStatus('Type the room code first', true);
  AU && AU.init(); mpStatus('Connecting to ' + code + '...');
  try {
    await NET.join(code, { msg: clientMsg, open: () => {}, close: () => clientLost('The host closed the room (or the connection dropped).'), error: () => {} });
    net = { role: 'client', code, players: [], cfg: { mode: 'duel', arena: 'courtyard', diff: 1 }, started: false, myPid: null, rtt: 0, snaps: [], inT: 0 };
    NETS.role = 'client'; pendingJoin = null;
    net.pingTimer = setInterval(() => { if (net && net.role === 'client') NET.toHost({ t: 'ping', ts: performance.now(), rtt: net.rtt | 0 }); }, 2000);
    NET.toHost({ t: 'hello', name: settings.name, ver: VERSION, char: GE.sanitizeChar(charFromPick(settings.pick)) });
    renderMp();
  } catch (e) { mpStatus(String(e && e.message || e), true); }
}
function clientMsg(pid, m) {
  if (!m || typeof m !== 'object' || !net) return;
  switch (m.t) {
    case 'welcome': net.myPid = m.you; break;
    case 'reject': mpStatus(m.why || 'Rejected', true); netLeave(); break;
    case 'lobby': net.players = m.players || []; net.cfg = m.cfg || net.cfg; net.started = !!m.started; if (kind !== 'online' && $('mp').style.display !== 'none') renderMp(); break;
    case 'pong': net.rtt = performance.now() - m.ts; break;
    case 'start': clientStart(m); break;
    case 's': if (kind === 'online' && M) net.snaps.push(m); break;
    case 'over': if (kind === 'online' && M) { M.over = true; M.winner = m.w; M.score = m.sc; } break;
  }
}
function clientStart(m) {
  NETS.role = 'client'; NETS.clientFrame = clientFrame; NETS.remoteInput = null; NETS.afterTick = null;
  startMatch(m.cfg, 'online', { myId: m.you }); net.started = true; net.snaps = []; net.lerp = null;
}
function clientLost(why) {
  if (!net || net.role !== 'client') return;
  const wasGame = kind === 'online'; netLeave();
  if (wasGame) toMenu(); showScreen('mp'); renderMp(); mpStatus(why, true);
}
function applySnap(s) {
  M.phase = s.ph; M.phaseT = s.pt; M.score = s.sc; M.rt = s.rt; M.slowT = s.sl; M.winner = s.w;
  if (s.rd !== M.round) { M.round = s.rd; }
  for (const a of s.f) {
    const f = M.fighters[a[0]]; if (!f) continue;
    f.state = STATES[a[1]] || 'idle'; f.st = a[2]; f.hp = a[3]; f.stam = a[4];
    const fl = a[5]; f.exhausted = !!(fl & 1); f.limp = !!(fl & 2); f.weakArm = !!(fl & 4); f.lock = !!(fl & 8); f.iframe = !!(fl & 16); f.sprint = !!(fl & 32); f.inFire = !!(fl & 256);
    if (!!(fl & 128) !== !!f.alt) S.setAlt(f, !!(fl & 128));
    f.x = a[6]; f.z = a[7]; f.yaw = a[8]; f.guard = a[9]; f.stance = a[10]; f.moveDir = a[11];
    const mk = MOVEKEYS[a[12]] || ''; f.moveKey = mk; f.move = mk === 'exec' ? S.execMove(f) : mk ? f.moves[mk] : null; f.windupEff = a[13]; f.recoverEff = a[14];
    f.target = a[15]; f.bleed = a[16];
    R.LOCS.forEach((l, i) => { f.armor[l].tier = a[17][i * 2]; f.armor[l].int = a[17][i * 2 + 1]; });
    f.walkPh = a[18]; f.walkAmt = a[19]; f.partner = a[20];
    f.netFrom = Float32Array.from(f.rag.p); f.netTo = Float32Array.from(a[21]); f.netK = 0;
    f.name = a[22]; f.travel = a[24];
    f.stats.dmg = a[25]; f.stats.hits = a[26]; f.stats.blocks = a[27]; f.stats.parries = a[28]; f.stats.gbs = a[29]; f.stats.kills = a[30]; f.emoteId = a[31] | 0;
  }
  if (s.pr) s.pr.forEach((q, i) => { const p = M.props[i]; if (p) { p.x = q[0]; p.z = q[1]; p.rot = q[2]; p.roll = q[3]; p.broken = !!q[4]; } });
  for (const e of s.ev) evQ.push(e);
  if (s.ov && !M.over) { M.over = true; }
}
function clientFrame(dt) {
  if (!net || net.role !== 'client') return;
  if (net.snaps.length) { const list = net.snaps.splice(0); for (const s of list) applySnap(s); }
  for (const f of M.fighters) {
    if (!f.netTo) continue; f.netK = Math.min(1, f.netK + dt / SNAP_DT); const k = f.netK, p = f.rag.p, a = f.netFrom, b = f.netTo;
    for (let i = 0; i < p.length; i++) p[i] = a[i] + (b[i] - a[i]) * k;
    if (f.state === 'attack' || f.state === 'exec') f.st += dt; // keeps the windup meter moving between snapshots
  }
  const mine = me(); if (mine && mine.lock && mine.guard >= 0) mine.guard = input.stance;
  net.inT += dt;
  if (net.inT >= IN_DT) {
    net.inT = 0; const i = playerInput();
    NET.toHost({ t: 'in', i: { mx: r2(i.mx), mz: r2(i.mz), st: i.stance, lk: i.lock ? 1 : 0, tg: i.target, sp: i.sprint ? 1 : 0, mt: Math.round(i.mt), light: i.light ? 1 : 0, heavy: i.heavy ? 1 : 0, feint: i.feint ? 1 : 0, gb: i.gb ? 1 : 0, dodge: i.dodge ? 1 : 0, grip: i.grip ? 1 : 0, em: i.emote | 0 } });
  }
  if (M.over && !endShown) { /* game loop shows the end screen */ }
}
window.netQuit = function () { netLeave(); };
function netLeave() {
  if (net && net.role === 'host') NET.broadcast({ t: 'lobby', players: [], cfg: net.cfg, started: false, closed: true });
  if (net && net.pingTimer) clearInterval(net.pingTimer);
  try { NET && NET.leave(); } catch (e) { /* ignore */ }
  net = null; NETS.role = null; NETS.remoteInput = null; NETS.afterTick = null; NETS.clientFrame = null;
}
if (DEBUG && window.__hgs) { Object.assign(window.__hgs, { mpHost, mpJoin, mpStart, mpSetTeam, mpPick, netLeave }); Object.defineProperty(window.__hgs, 'net', { get() { return net; } }); }
