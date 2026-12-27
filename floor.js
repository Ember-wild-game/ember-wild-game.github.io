// Etajul: pe fiecare hartă o terasă de piatră cu o scară încuiată. Cheia e într-un cufăr de aur, iar unul dintre merele de aur e sus.
// Tot aici: harta mare, care se deschide când apeși pe cea din dreapta sus.
const UPW = 9, UPB = 7; // terasa, în casete: marginea din spate, 4 rânduri de podea, 2 rânduri de zid; scara pornește din zid și coboară mult în afară
// alege un loc liber pentru terasă, fără să rupă vreun drum, și o sapă în hartă; întoarce unde e și unde stă cheia
function carveFloor(g, m, start, arena, door, spots) { for (const n of [6, 5, 4, 3, 2]) { const u = carveAt(g, m, start, arena, door, spots, n + 5); if (u) return u; } return null; } // scara cea mai lungă care încape
function carveAt(g, m, start, arena, door, spots, UPH) {
  const I = (x, y) => y * W + x, away = (p, x, y) => Math.hypot(Math.max(x - p.x, 0, p.x - x - UPW + 1), Math.max(y - p.y, 0, p.y - y - UPH + 1)), L = [];
  const R0 = flow(g, start.x, start.y), kind = (x, y) => y > 4 ? x > 2 && x < 6 ? y === UPH - 2 ? LOCK : STEP : y < UPB || x === 2 || x === 6 ? LEDGE : null : !y || !x || x === UPW - 1 ? LEDGE : DECK;
  for (let y = 2; y < H - UPH - 4; y++) for (let x = 2; x < W - UPW - 1; x++) {
    if (away(arena, x, y) < 9 || away(start, x, y) < 5 || away(door, x, y) < 4 || spots.some(p => away(p, x, y) < 4)) continue;
    let c = (x * 7919 + y * 104729 + m.seed * 31) % 97 / 24; for (let b = 0; b < UPH + 1; b++) for (let a = 0; a < UPW; a++) { const t = g[I(x + a, y + b)]; c += t === PATH || t === BRIDGE ? 3 : t === LIQ ? 1.2 : 0; } L.push([c, x, y]);
  }
  L.sort((a, b) => a[0] - b[0]);
  for (const [, x, y] of L) {
    const q = g.slice(); for (let b = 0; b < UPH; b++) for (let a = 0; a < UPW; a++) { const i = I(x + a, y + b), k = kind(a, b); if (k !== null) q[i] = k; else if (q[i] === SOLID) q[i] = FLOOR; }
    for (let b = UPH; b < UPH + 2; b++) for (let a = 2; a < 7; a++) { const n = I(x + a, y + b); if (y + b < H - 2 && q[n] !== PATH) q[n] = a > 2 && a < 6 ? PATH : FLOOR; }
    const R = flow(q, start.x, start.y); if (R[I(x + 4, y + UPH)] < 0) continue; let lost = 0; R0.forEach((d, i) => { const a = i % W - x, b = (i / W | 0) - y; if (d >= 0 && R[i] < 0 && !(a >= 0 && a < UPW && b >= 0 && b < UPH && kind(a, b) !== null)) lost += g[i] === FLOOR ? 1 : 99; }); if (lost > 14) continue;
    g.set(q); const far = spots.map((p, i) => [Math.hypot(p.x - x - 4, p.y - y - 3), i]).sort((a, b) => a[0] - b[0]), i = far[1][1], key = { ...spots[i] }; spots[i].x = x + 4; spots[i].y = y + 2.5; return { x, y, h: UPH, i, key };
  }
  return null;
}
const hard = t => t === SOLID || t === GATE || t === LEDGE || t === LOCK || t === undefined; // oprește loviturile și privirea

/* ---------- desenele terasei ---------- */
const PIECE = new Map();
const upStone = () => { const c = G.m.kind === 'fort' ? (G.m.wall || ['', '', '#66525b'])[2] : shift(G.m.path2, 0, 1, .3), p = rgb(c); return shift(c, 0, (G.m.b === 2 ? 118 : G.m.kind === 'fort' ? 100 : 92) / Math.max(40, (Math.max(...p) + Math.min(...p)) / 2)); };
// o bucată de zidărie; k: f podea, b marginea din spate, L/R marginile laterale, c zidul din față, s scara
function pieceArt(k, v) {
  const col = upStone(), r = rng(k.charCodeAt(0) * 31 + v * 7 + 3), [w, h] = k === 's' ? [144, 48] : k === 'c' ? [48, 108] : [48, 48], Z = 2.1, cv = document.createElement('canvas'); cv.width = w * Z; cv.height = h * Z; const c = cv.getContext('2d'); c.scale(Z, Z); const q = l => shift(col, 0, l);
  const slabs = () => { c.fillStyle = q(.45); c.fillRect(0, 0, 48, 48); for (const [x, y, a, b] of v % 2 ? [[0, 0, 26, 24], [26, 0, 22, 24], [0, 24, 18, 24], [18, 24, 30, 24]] : [[0, 0, 18, 24], [18, 0, 30, 24], [0, 24, 28, 24], [28, 24, 20, 24]]) box(c, x + .6, y + .6, a - 1.2, b - 1.2, 1.6, q(.98 + r() * .22)); };
  const shade = (x, y, X, Y, a) => { const g = c.createLinearGradient(x, y, X, Y); g.addColorStop(0, `rgba(8,5,10,${a})`); g.addColorStop(1, 'rgba(8,5,10,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  const bricks = (y0, y1, l) => { c.fillStyle = q(.32); c.fillRect(0, y0, w, y1 - y0); for (let y = y0, j = 0; y < y1; y += 12, j++) for (let x = -24; x < w; x += 24) box(c, x + j % 2 * 12 + .7, y + .7, 22.6, Math.min(12, y1 - y) - 1.4, 1.6, q(l * (.86 + r() * .3))); };
  lit(() => {
    if (k === 'f') slabs();
    if (k === 'b') { slabs(); shade(0, 26, 0, 46, .55); bricks(12, 27, .62); box(c, -1, 1, 50, 12, 1.5, q(1.32)); }
    if (k === 'L' || k === 'R') { slabs(); const x = k === 'L' ? 0 : 28; shade(k === 'L' ? 18 : 28, 0, k === 'L' ? 42 : 10, 0, .7); c.fillStyle = q(.3); c.fillRect(x - .8, -2, 21.6, 52); for (const y of [0, 24]) box(c, x + .4, y + .4, 19.2, 23.2, 2.4, q(1.38 + r() * .12)); }
    if (k === 'c') { bricks(22, 108, .72); const g = c.createLinearGradient(0, 22, 0, 108); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.18, 'rgba(0,0,0,.04)'); g.addColorStop(.7, 'rgba(0,0,0,.12)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = g; c.fillRect(0, 22, 48, 86); box(c, -1, 12, 50, 11, 1.5, q(1.28)); box(c, 3, 0, 18, 13, 1.5, q(1.42)); box(c, 27, 0, 18, 13, 1.5, q(1.36)); for (const x of [3, 27]) { c.fillStyle = 'rgba(8,5,10,.5)'; c.fillRect(x, 10.5, 18, 2.5); } }
    if (k === 's') { for (let i = 0; i < 4; i++) { const y = i * 12; c.fillStyle = q(.4); c.fillRect(0, y, 144, 12); for (let x = 12, j = 0; x < 132; j++) { const a = Math.min(132 - x, 34 + r() * 16); box(c, x + .5, y + .3, a - 1, 6.6, 1, q(1.36 - v * .05 - i * .012 + r() * .08)); box(c, x + .5, y + 7, a - 1, 4.8, .6, q(.6 - v * .035)); x += a; } }
      for (const x of [0, 132]) { c.fillStyle = q(.5); c.fillRect(x, 0, 12, 48); for (let i = 0; i < 2; i++) box(c, x + .3, i * 24 + .4, 11.4, 23.2, 2, q(1.24 - v * .04)); } let g = c.createLinearGradient(12, 0, 30, 0); g.addColorStop(0, 'rgba(8,5,10,.45)'); g.addColorStop(1, 'rgba(8,5,10,0)'); c.fillStyle = g; c.fillRect(12, 0, 120, 48); }
    if (k === 'p') { c.fillStyle = q(.34); c.fillRect(3, -1, 45, 50); for (const y of [0, 24]) { box(c, 4, y + .4, 40, 23.2, 2.4, q(1.4 - v * .05 + r() * .1)); box(c, 10, y + 4, 28, 15, 2, q(1.24 - v * .05 + r() * .06)); } } // balustrada scării
    if (k === 'e') { bricks(14, 48, .74); shade(0, 48, 0, 24, .5); box(c, 0, -10, 48, 26, 3, q(1.42)); box(c, 6, -7, 36, 18, 3, q(1.22)); }
  });
  c.save(); c.scale(.5, .5); c.fillStyle = c.createPattern(tileArt('rock', ['#808080', '#5c5c5c', '#a4a4a4'], rng(9)), 'repeat'); c.translate(-v * 60, 0); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .7; c.beginPath(); c.rect(v * 60, k === 'c' ? 24 : 0, w * 2, h * 2); c.fill(); c.restore(); return cv;
}
const piece = (k, v = 0) => { const n = G.mi + k + v; let p = PIECE.get(n); if (!p) { if (PIECE.size > 40) PIECE.clear(); PIECE.set(n, p = pieceArt(k, v)); } return p; };
// toate bucățile terasei; put(cheie, imagine, x, y, w, h)
function upParts(put) {
  const U = G.M.up, X = U.x * T, Y = U.y * T; for (let y = 1; y < 5; y++) for (let x = 1; x < 8; x++) { const v = (x * 3 + y * 5) % 4; put('f' + v, () => piece('f', v), X + x * T, Y + y * T, T, T); }
  for (let y = 0; y < 5; y++) { put('L' + y % 2, () => piece('L', y % 2), X, Y + y * T, T, T); put('R' + y % 2, () => piece('R', y % 2), X + 8 * T, Y + y * T, T, T); } for (let x = 0; x < 9; x++) put('b', () => piece('b'), X + x * T, Y, T, T);
  for (const x of [0, 1, 2, 6, 7, 8]) put('c' + x % 2, () => piece('c', x % 2), X + x * T, Y + 5 * T - 12, T, 108); for (let y = 5; y < U.h; y++) { const v = y - 5; put('s' + v, () => piece('s', v), X + 3 * T, Y + y * T, 144, T); if (y < UPB) continue; const k = y === U.h - 1 ? 'e' : 'p'; for (const x of [2, 6]) put(k + v, () => piece(k, v), X + x * T, Y + y * T, T, T); }
}
function drawFloor(c, land, near) {
  const U = G.M.up; if (!U || near && !near(U.x * T + UPW * 24, U.y * T + U.h * 24, UPW * 24 + 10, U.h * 24 + 20)) return false;
  upParts((k, f, x, y, w, h) => land ? LAND.spr('up' + k, f, 0, 0, w, h, x, y) : c.drawImage(f(), x, y, w, h)); return true;
}
// poarta de fier din capul scării, cu lacăt
function grilleArt(c) {
  lit(() => { for (const x of [0, 134]) { box(c, x, -34, 10, 72, 2, '#4a4650'); ell(c, x + 5, -36, 6.5, 6.5, '#c9973c'); } for (let i = 0; i < 9; i++) { const x = 16 + i * 14; box(c, x - 2, -28 + Math.abs(i - 4) * 2, 4, 62 - Math.abs(i - 4) * 2, 1.5, '#5a5864'); poly(c, [[x - 4, -27 + Math.abs(i - 4) * 2], [x, -38 + Math.abs(i - 4) * 2], [x + 4, -27 + Math.abs(i - 4) * 2]], '#8a8794'); } for (const y of [-14, 22]) box(c, 8, y, 128, 5, 1, '#474450');
    c.lineWidth = 4; c.strokeStyle = '#c8ccd2'; c.beginPath(); c.arc(72, 0, 8, Math.PI, 0); c.stroke(); box(c, 60, 0, 24, 20, 4, '#d8a23a'); }); ell(c, 72, 8, 3.2, 3.2, '#3a2410'); box(c, 70.6, 9, 2.8, 7, 1, '#3a2410');
}
function drawGrille(c, land) { const U = G.M.up, x = (U.x + 3) * T, y = (U.y + U.h - 2) * T; if (land) LAND.spr('grille', LAND.art(148, 86, 2, 46, grilleArt, 2.4), -2, -46, 148, 86, x, y); else { c.save(); c.translate(x, y); grilleArt(c); c.restore(); } }
// torțele de pe stâlpii scării
const torches = () => { const U = G.M.up; return U ? [[2.5, U.h - 1], [6.5, U.h - 1], [2.8, 5], [6.2, 5]].map(([x, y]) => [(U.x + x) * T, (U.y + y) * T + 2]) : []; };
function drawTorches(c, land) {
  torches().forEach(([x, y], i) => { const f = calm ? 0 : Math.sin(G.t * 11 + i * 2) * 1.5;
    if (land) { LAND.halo(x, y - 26, 58 + f * 2, '#ff9a3c'); LAND.rect(x - 2.5, y - 22, 5, 20, '#3a2418'); LAND.rect(x - 6, y - 24, 12, 4, '#6a5a4a'); LAND.el(x, y - 30, 5, 8.5 + f, '#ff7a1e'); LAND.el(x, y - 28, 2.7, 5 + f, '#ffe9a0'); }
    else { glow(c, x, y - 26, 46, '#ff9a3c'); box(c, x - 2.5, y - 22, 5, 20, 1, '#3a2418'); box(c, x - 6, y - 24, 12, 4, 1, '#6a5a4a'); ell(c, x, y - 30, 5, 8.5 + f, '#ff7a1e'); ell(c, x, y - 28, 2.7, 5 + f, '#ffe9a0'); } });
}
function keyArt(c, z = 1) { c.save(); c.scale(z, z); c.lineCap = 'round'; for (const [k, w] of [['#4a2a08', 6.4], ['#ffcf4a', 3.4]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(-7, 0, 5, 0, TAU); c.moveTo(-2, 0); c.lineTo(12, 0); c.moveTo(11, 0); c.lineTo(11, 5); c.moveTo(6, 0); c.lineTo(6, 4); c.stroke(); } c.restore(); }
// cufărul de aur cu cheia
function keyChestArt(c, x, y, open, b) {
  if (!open) for (let i = 0; i < 3; i++) ell(c, x, y - 8, 38 - i * 9, 38 - i * 9, 'rgba(255,214,110,.13)'); ell(c, x, y + 14, 25, 7, 'rgba(0,0,0,.34)'); box(c, x - 21, y - 7, 42, 22, 3, '#23506e');
  if (open) { box(c, x - 21, y - 25, 42, 13, 5, '#1a3c54'); box(c, x - 19, y - 12, 38, 8, 1, '#120a10'); box(c, x - 21, y - 26, 42, 3, 1, '#e8b840'); } else { box(c, x - 22, y - 21, 44, 16, 8, '#2c6488'); box(c, x - 22, y - 8, 44, 4, 1, '#e8b840'); box(c, x - 5, y - 10, 10, 12, 2, '#ffd75a'); ell(c, x, y - 5, 1.8, 1.8, '#3a2008'); box(c, x - .9, y - 5, 1.8, 5, 0, '#3a2008'); }
  for (const q of [-18, 13]) box(c, x + q, y - 6, 5, 21, 0, '#e8b840'); box(c, x - 21, y + 11, 42, 4, 1, '#c9912c'); if (!open) { c.save(); c.translate(x - 2, y - 38 + b); keyArt(c, 1.25); c.restore(); }
}

/* ---------- cheia și scara ---------- */
const upLock = () => { const U = G.M.up; return { x: (U.x + 4.5) * T, y: (U.y + U.h - 1) * T }; };
function takeKey(o) { if (G.key || G.upOpen) return; G.key = 1; say('You found the key. Now open the stairs', 4); num(o.x, o.y, 'Key', '#ffcf4a'); }
function openStairs(quiet) {
  if (G.upOpen || !G.M.up) return; G.upOpen = 1; G.key = 0; const g = G.M.g; g.forEach((t, i) => { if (t === LOCK) { g[i] = STEP; if (!quiet) bits(i % W * T + 24, (i / W | 0) * T + 24, '#ffcf4a', 10); miniDot(i); } }); G.big = null; if (quiet) return; SFX.gate(); SFX.apple(); G.shake = calm ? 0 : 6; say('The stairs are open. A power against the boss waits up there', 4);
}
// gazda (sau jocul de unul singur): cine are cheia și ajunge la scară o deschide
function stairs(dt) {
  if (G.upOpen || !G.M.up) return; const q = upLock(), p = G.ps.find(p => !p.down && Math.abs(p.x - q.x) < 80 && p.y > q.y - 30 && p.y - q.y < 44); G.hint = Math.max(0, (G.hint || 0) - dt); if (!p) return;
  if (G.key) openStairs(); else if (!G.hint) { G.hint = 6; say('The stairs are locked. Find the key in the golden chest', 3); }
}
// spre ce arată săgeata: mărul cel mai apropiat, sau cheia ori scara dacă mărul e sus
function goal(p) {
  const w = G.pow ? null : powChest(); if (G.gateOpen) return G.boss || G.won ? null : w; let b = null, m = 1e9; if (w && G.upOpen) { if ([STEP, DECK].includes(tile(p.x, p.y))) return w; m = dist(w, p); b = w; } for (const o of G.loot) { if (o.k !== 'apple') continue; const q = G.M.up && o.i === G.M.up.i && !G.upOpen ? G.key ? upLock() : G.loot.find(c => c.key && !c.open) || upLock() : o, d = dist(q, p); if (d < m) { m = d; b = q; } } return b;
}

/* ---------- harta mică și harta mare ---------- */
const MAP = { up: false };
const miniCol = t => { const m = G.m; return t === SOLID ? m.mini[1] : t === LIQ ? m.mini[2] : t === GATE || t === LOCK ? '#c4243a' : t === LEDGE ? '#5a4e52' : t === DECK ? '#cbbd9c' : t === STEP ? '#fff3df' : t === PATH || t === BRIDGE ? m.path2 : m.mini[0]; };
function miniDot(i) { if (!G.miniBase) return; const c = G.miniBase.getContext('2d'); c.fillStyle = miniCol(G.M.g[i]); c.fillRect(i % W, i / W | 0, 1, 1); }
const stairIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#2a1220'); const s = r * .24; c.fillStyle = G.upOpen ? '#9be36a' : '#fff3df'; for (let i = 0; i < 4; i++) c.fillRect(x - s * 2.3 + i * s * 1.15, y + s * 1.9 - (i + 1) * s * .98, s * 1.15, (i + 1) * s * .98); };
const keyIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#2a1220'); c.save(); c.translate(x - r * .12, y - r * .08); keyArt(c, r / 15); c.restore(); };
const appleIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#5a2a10'); ell(c, x, y, r * .72, r * .72, '#ffc23e'); };
// semnele de pe hartă; z = cât de mari
function marks(c, k, z) {
  const at = (o, f, r) => f(c, o.x * k, o.y * k, r * z), dot = (o, r, col) => ell(c, o.x * k, o.y * k, r * z, r * z, col), U = G.M.up; for (const f of G.foes) if (f.on || z > 2) dot(f, z > 2 ? 2 : 3, '#ff5a4a');
  if (U) at(upLock(), stairIcon, 11); for (const o of G.loot) if (o.k === 'apple') at(o, appleIcon, 7); else if (o.key && !o.open) at(o, keyIcon, 12); else if (o.pow && !o.open) at(o, (c, x, y, r) => { c.save(); c.translate(x, y); powIcon(c, ultOf(G.mi), r); c.restore(); }, 11); if (G.gateOpen) { dot(G.M.arena, 8, '#fff'); dot(G.M.arena, 6, '#e23b4e'); }
  G.ps.forEach((q, i) => { dot(q, 7, '#2a1220'); dot(q, 5, q.down ? '#e23b4e' : G.ps.length > 1 ? TINT[i] : '#fff'); });
}
// fundalul hărții mari: pământul adevărat, cu copacii sau zidurile lui, micșorat
function bigBase() {
  if (G.big) return G.big; const cv = document.createElement('canvas'), k = .4, g = G.M.g; cv.width = W * T * k; cv.height = H * T * k; const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.scale(k, k); c.drawImage(G.ground, 0, 0, W * T, H * T);
  tinted(G.m, () => { let up = !G.M.up; g.forEach((t, i) => { const x = i % W, y = i / W | 0; if (!up && y > G.M.up.y + G.M.up.h) up = drawFloor(c, false); if (t === SOLID) { if (G.props) { const p = propAt(i); c.save(); c.translate(p.X, p.Y); c.scale(p.z * p.f, p.z); c.drawImage(G.props[p.v], -58, -105, 116, 120); c.restore(); } else c.drawImage(G.walls[(i * 7919 >> 3) % 4 + (g[i + W] !== SOLID ? 4 : 0)], x * T, y * T - 26, T, 74); } if (t === GATE) gateArt(c, x * T, y * T); }); if (!up) drawFloor(c, false); if (G.M.up && !G.upOpen) drawGrille(c, false); }); return G.big = cv;
}
function drawBig() { const cv = $('bigc'), c = cv.getContext('2d'), k = cv.width / (W * T); c.imageSmoothingQuality = 'high'; c.drawImage(bigBase(), 0, 0, cv.width, cv.height); marks(c, k, clamp(cv.width / (cv.clientWidth || 800) * 1.35, 2.2, 5)); }
function openMap() {
  if (mode !== 'play' || BAG.up || MAP.up || !G) return; release(); MAP.up = true; MAP.at = performance.now(); if (!online()) mode = 'map'; $('bigmap').hidden = false; drawBig(); MAP.at = performance.now(); $('bigx').focus({ preventScroll: true }); SFX.zip();
  $('bigmap').querySelectorAll('.lg canvas').forEach((cv, i) => { const c = cv.getContext('2d'); c.clearRect(0, 0, 48, 48); [() => { ell(c, 24, 24, 17, 17, '#2a1220'); ell(c, 24, 24, 12, 12, '#fff'); }, () => appleIcon(c, 24, 24, 17), () => keyIcon(c, 24, 24, 23), () => stairIcon(c, 24, 24, 22), () => { c.save(); c.translate(24, 24); powIcon(c, ultOf(G.mi), 19); c.restore(); }, () => ell(c, 24, 24, 9, 9, '#ff5a4a')][i](); });
}
function shutMap() { if (!MAP.up) return; MAP.up = false; $('bigmap').hidden = true; if (mode === 'map') { mode = 'play'; last = performance.now(); } }
function initMap() {
  $('bigmap').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Map"><canvas id="bigc" width="1230" height="922"></canvas><div class="lgs">${['You', 'Golden apple', 'Key', 'Stairs', 'Boss power', 'Enemy'].map(t => `<span class="lg"><canvas width="48" height="48"></canvas>${t}</span>`).join('')}</div></div><button class="big" id="bigx">Close</button>`;
  $('mini').addEventListener('click', () => { wake(); openMap(); }); $('bigmap').addEventListener('click', () => { if (performance.now() - MAP.at > 350) shutMap(); });
}
function mapKey(e) { if (e.code === 'Tab' && (MAP.up || mode === 'play' && !BAG.up)) { e.preventDefault(); if (!e.repeat) MAP.up ? shutMap() : openMap(); return true; } if (!MAP.up) return false; if (e.code === 'Escape') shutMap(); else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); shutMap(); } return mode !== 'play' || e.code === 'Escape'; }
