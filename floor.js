// Etajul: pe fiecare hartă o podea de lemn printre coroanele copacilor, cu o scară lungă de lemn, încuiată. Cheia e într-un cufăr de aur, iar unul dintre merele de aur e sus.
// Tot aici: harta mare, care se deschide când apeși pe cea din dreapta sus.
const UPW = 9, UPB = 7; // terasa, în casete: marginea din spate, 4 rânduri de podea, 2 rânduri de zid; scara pornește din zid și coboară mult în afară
// alege un loc liber pentru terasă, fără să rupă vreun drum, și o sapă în hartă; întoarce unde e și unde stă cheia
function carveFloor(g, m, start, arena, door, spots) { for (const n of [6, 5, 4, 3, 2]) { const u = carveAt(g, m, start, arena, door, spots, n + 5); if (u) return u; } return null; } // scara cea mai lungă care încape
function carveAt(g, m, start, arena, door, spots, UPH) {
  const I = (x, y) => y * W + x, away = (p, x, y) => Math.hypot(Math.max(x - p.x, 0, p.x - x - UPW + 1), Math.max(y - p.y, 0, p.y - y - UPH + 1)), L = [];
  const R0 = flow(g, start.x, start.y), kind = (x, y) => y > 4 ? x > 2 && x < 6 ? y === UPH - 2 ? LOCK : STEP : y < UPB || x === 2 || x === 6 || y === UPB || y === UPH - 2 && x % 8 === 0 ? LEDGE : null : !y || !x || x === UPW - 1 ? LEDGE : DECK;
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
const hard = t => t === SOLID || t === GATE || t === LEDGE || t === LOCK || t === HANG || t === undefined; // oprește loviturile și privirea

/* ---------- desenele terasei ---------- */
const PIECE = new Map();
const WOODC = { 2: '#8a7258', 3: '#6a4834', 9: '#6e5c4a', 6: '#96683c', 10: '#a07a50' }, upWood = () => WOODC[G.m.b] || '#80552f'; // lemnul, după lume
// o scândură cu fibră, luminată de sus; along: fibra merge în jos
function plank(c, r, x, y, w, h, l, along) {
  const col = upWood(), q = k => shift(col, 0, k * l), g = along ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, q(1.3)); g.addColorStop(.16, q(1.06)); g.addColorStop(.8, q(.92)); g.addColorStop(1, q(.62)); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 1.2); c.fillStyle = g; c.fill(); c.clip(); c.lineWidth = .55;
  const L = along ? h : w, B = along ? w : h, P = (a, b) => along ? [x + b, y + a] : [x + a, y + b], kn = r() < .3 ? [L * (.2 + r() * .6), B * (.35 + r() * .3)] : null;
  for (let i = 0; i < B / 1.5; i++) { const b = (i + r()) * 1.5; c.strokeStyle = r() < .3 ? `rgba(255,226,180,${.1 + r() * .12})` : `rgba(24,10,2,${.12 + r() * .3})`; c.beginPath(); for (let a = -2; a <= L + 3; a += 4) { let o = Math.sin(a * .09 + i) * .5; if (kn) { const d = (a - kn[0]) / 5; o += (b > kn[1] ? 1 : -1) * 1.7 * Math.exp(-d * d); } c.lineTo(...P(a, b + o)); } c.stroke(); }
  if (kn) { const [X, Y] = P(...kn); c.fillStyle = 'rgba(30,12,3,.7)'; c.beginPath(); c.ellipse(X, Y, along ? 1 : 1.9, along ? 1.9 : 1, 0, 0, TAU); c.fill(); } c.restore();
}
const nail = (c, x, y) => { c.fillStyle = 'rgba(16,8,4,.75)'; c.beginPath(); c.arc(x, y, .85, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,240,210,.5)'; c.beginPath(); c.arc(x - .3, y - .3, .35, 0, TAU); c.fill(); };
// stâlp rotund, cu capătul tăiat; rope: legat cu frânghie
function woodPost(c, r, x, y, w, h, l, rope) { plank(c, r, x, y, w, h, l, true); c.fillStyle = shift(upWood(), 0, l * 1.6); c.beginPath(); c.ellipse(x + w / 2, y + .5, w / 2, w * .24, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,18,6,.5)'; c.lineWidth = .6; c.beginPath(); c.ellipse(x + w / 2, y + .5, w / 4, w * .12, 0, 0, TAU); c.stroke(); if (rope) for (let i = 0; i < 3; i++) { box(c, x - .8, y + rope + i * 2.1, w + 1.6, 1.9, .9, i % 2 ? '#c9ab74' : '#b39259'); } }
// o bucată din casa din copaci; k: f podea, b balustrada din spate, L/R marginile, c fața cu stâlpii de dedesubt, s trepte, p/q balustrada scării, e/g stâlpul de jos
const woodTint = () => ({ 2: '#eef2f8', 3: '#b09a92', 6: '#fff0d6', 9: '#cfccc8', 10: '#fff6e2' })[G.m.b]; const woodTint0 = () => { const q = rgb(hue(upWood())), e = Math.max(...q); return `rgb(${q.map(v => 255 * (.42 + .58 * v / e) * .94 | 0)})`; };
function pieceArt(k, v) {
  const r = rng(k.charCodeAt(0) * 31 + v * 7 + 3), [w, h] = k === 's' ? [144, 48] : k === 'c' ? [48, 108] : [48, 48], Z = DECOR.ok() ? 3 : 2.4, cv = document.createElement('canvas'); cv.width = w * Z; cv.height = h * Z; const c = cv.getContext('2d'); c.scale(Z, Z);
  if (DECOR.ok() && k !== 'u') { const n = 't' + k + (k === 'f' ? v % 4 : k === 's' ? v % 3 : 'LRcpq'.includes(k) ? v % 2 : ''), A = DECOR.AT[n]; c.imageSmoothingQuality = 'high'; c.drawImage(DECOR.art(n, woodTint()), A[4], A[5], A[6], A[7]); return cv; }
  const shade = (x, y, X, Y, a, b = [0, 0, w, h]) => { const g = c.createLinearGradient(x, y, X, Y); g.addColorStop(0, `rgba(10,4,2,${a})`); g.addColorStop(1, 'rgba(10,4,2,0)'); c.fillStyle = g; c.fillRect(...b); };
  const deck = (x0, y0, x1, y1) => { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); c.fillStyle = '#1a0c05'; c.fillRect(x0, y0, x1 - x0, y1 - y0); for (let i = 0; i < 4; i++) { const J = 8 + (i * 17 + v * 11) % 32; plank(c, r, i * 12 + .4, -1, 11.2, J, .9 + r() * .24, true); plank(c, r, i * 12 + .4, J - .2, 11.2, 51 - J, .9 + r() * .24, true); for (const y of [J - 4, J + 3]) for (const x of [3, 9]) nail(c, i * 12 + x, y); } c.restore(); };
    lit(() => {
    if (k === 'f') deck(0, 0, 48, 48);
    if (k === 'b') { deck(0, 24, 48, 48); shade(0, 24, 0, 40, .5, [0, 24, 48, 24]); for (const x of [6, 18, 30, 42]) plank(c, r, x - 1.6, 6, 3.2, 19, .82, true); plank(c, r, 0, 22, 48, 4, .72); plank(c, r, 0, 4, 48, 6, 1.12); woodPost(c, r, 20.5, 1, 7, 25, 1, 8); }
    if (k === 'L' || k === 'R') { const f = k === 'R'; c.save(); if (f) { c.translate(48, 0); c.scale(-1, 1); } deck(16, 0, 48, 48); shade(18, 0, 34, 0, .55, [16, 0, 32, 48]); plank(c, r, 12, 0, 5, 48, .66, true); plank(c, r, 9, -1, 7, 50, 1.16, true); woodPost(c, r, 8, 6, 9, 14, 1.1, 5); c.restore(); }
    if (k === 'u') { const e = v >> 1; v &= 1; const g = c.createLinearGradient(0, 0, 0, 48); g.addColorStop(0, `rgba(7,5,4,${v ? .66 : .94})`); g.addColorStop(1, `rgba(7,5,4,${v ? 0 : .66})`); c.fillStyle = g; c.fillRect(0, 0, 48, 48); if (e) { const g = c.createLinearGradient(e === 1 ? 0 : 48, 0, e === 1 ? 30 : 18, 0); g.addColorStop(0, 'rgba(0,0,0,.15)'); g.addColorStop(1, '#000'); c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(0, 0, 48, 48); c.globalCompositeOperation = 'source-over'; } } // întunericul de sub podea
    if (k === 'c') { deck(0, 0, 48, 27);
      plank(c, r, 0, 26, 48, 9, .98); plank(c, r, 0, 35, 48, 3, .5); for (const x of [6, 18, 30, 42]) nail(c, x, 30.5); for (const x of [6, 18, 30, 42]) plank(c, r, x - 1.6, 8, 3.2, 19, .95, true); plank(c, r, 0, 4, 48, 6, 1.28); woodPost(c, r, 20, 1, 8, 28, 1.14, 9); }
    if (k === 's') { c.fillStyle = '#120804'; c.fillRect(0, 0, 144, 48); for (let i = 0; i < 4; i++) { const y = i * 12, z = 1.22 - v * .03; plank(c, r, 9, y + .2, 126, 7.6, z * (.92 + r() * .16)); c.fillStyle = 'rgba(255,232,190,.35)'; c.fillRect(9, y + 7.2, 126, .7); plank(c, r, 9, y + 7.9, 126, 2.2, z * .5); for (const x of [15, 129]) { nail(c, x, y + 2.6); nail(c, x, y + 5.4); } const g = c.createLinearGradient(40, 0, 104, 0); g.addColorStop(0, 'rgba(255,236,200,0)'); g.addColorStop(.5, 'rgba(255,236,200,.12)'); g.addColorStop(1, 'rgba(255,236,200,0)'); c.fillStyle = g; c.fillRect(9, y, 126, 7.6); }
      for (const x of [0, 135]) plank(c, r, x, -1, 9, 50, .8, true); shade(9, 0, 24, 0, .5, [9, 0, 126, 48]); }
    if (k === 'p' || k === 'q' || k === 'e' || k === 'g') { const end = k === 'e' || k === 'g'; c.save(); if (k === 'q' || k === 'g') { c.translate(48, 0); c.scale(-1, 1); } shade(48, 0, 12, 0, .8, [0, 0, 48, end ? 42 : 48]); plank(c, r, 38, -1, 10, end ? 40 : 50, .6, true); for (const y of end ? [2] : [2, 26]) plank(c, r, 34, y, 5, 22, .8, true); plank(c, r, 30, -1, 8, end ? 14 : 50, 1.26, true); if (end) { ell(c, 34, 45, 13, 4, 'rgba(0,0,0,.45)'); woodPost(c, r, 26, 4, 16, 41, 1.05, 9); } else woodPost(c, r, 29, 8, 10, 16, 1.16, 6); c.restore(); }
  }); return cv;
}

/* ---------- copacii din jurul etajului ---------- */
// copacii lumii, unde are; altfel stejari
const TREES = { 0: [0, 1], 2: [0, 1], 3: [2, 5], 4: [0, 1], 9: [0, 3], 10: [0, 1] };
const treeArt = v => { const L = TREES[G.m.b]; return propArt(L ? G.mi : 0, L ? L[v] : [1, 3][v], 3.6); };
function upTrees() {
  const U = G.M.up; if (!U) return []; return U.trees ||= [[.5, .75, 2.1, 0], [2.7, .42, 1.75, 1], [4.6, .3, 2.05, 0], [6.5, .42, 1.7, 1], [8.5, .75, 2.15, 1], [-.75, 4.3, 1.95, 1], [9.75, 4.5, 1.9, 0], [-1.25, U.h - 1.6, 1.7, 0], [10.3, U.h - 1.5, 1.7, 1]].map(([x, y, z, v], i) => ({ x: (U.x + x) * T, y: (U.y + y) * T, z, v, f: i % 2 ? -1 : 1 }));
}
// ce crește și ce a căzut în jur: bușteni, copăcei, tufe, cioturi, pietre
const WPIC = new Map(), wildArt = (k, v) => { if (k === 'leg' && DECOR.ok() && DECOR.AT['leg' + v]) return DECOR.get('leg' + v, woodTint()); const b = [2, 3, 6, 9].includes(G.m.b) ? G.m.b : 0, q = b + k + v; let c = WPIC.get(q); if (!c && (c = NATPIC.wild(b, k, v))) { if (WPIC.size > 30) WPIC.clear(); WPIC.set(q, c); } return c || NAT.wild(b, k, v); };
const WILDS = [['log', 0, 1.05, 7.72], ['log', 1, 8.0, 7.74], ['young', 0, -.25, 7.5], ['young', 1, 9.35, 7.45], ['bush', 1, 1.95, 7.5], ['bush', 0, 7.08, 7.55], ['young', 1, 1.55, 8.75], ['young', 0, 7.5, 8.85], ['log2', 0, 8.55, 9.75], ['stump', 0, .5, 9.6], ['rocks', 0, 1.6, 10.3], ['rocks', 0, 7.4, 10.5], ['bush', 0, 2.05, 11.0], ['bush', 1, 6.95, 11.02], ['bush', 1, -.45, 2.3], ['young', 1, -.6, 1.2], ['bush', 0, 9.5, 2.2], ['bush', 0, -.4, 6.4], ['bush', 1, 9.45, 6.3], ['rocks', 0, -.35, 5.6]];
function upWild() { const U = G.M.up; if (!U) return []; return U.wild ||= WILDS.map(([k, v, x, y]) => ({ k, v, x: (U.x + x) * T, y: (U.y + (y > UPB + 1 ? y + U.h - 11 : y)) * T, f: k === 'log' ? 1 : x > 4 ? -1 : 1 })).filter(o => o.y > (U.y + UPB) * T - 40 || o.x < U.x * T || o.x > (U.x + UPW) * T).filter(o => ![LIQ, BRIDGE, PATH, SOLID].includes(tile(o.x, o.y))); }
function drawWild(c, o, land) { const [w, h, a, b] = NAT.wildBox(o.k); if (land) return LAND.spr('wild' + o.k + o.v, () => wildArt(o.k, o.v), -a, -b, w, h, o.x, o.y, 1, o.f, 0, 1, 0, .3); c.save(); c.translate(o.x, o.y); c.scale(o.f, 1); c.drawImage(wildArt(o.k, o.v), -a, -b, w, h); c.restore(); }
function drawTree(c, o, land) {
  const hide = G.ps?.some(p => Math.abs(p.x - o.x) < 34 * o.z && p.y < o.y && p.y > o.y - 82 * o.z), a = hide ? .38 : 1, w = STAGE.rich && !calm ? Math.sin(G.t * .9 + o.x * .02) * .012 : 0; o.a = c === C ? (o.a ?? a) + (a - (o.a ?? a)) * .12 : a;
  if (land) return LAND.spr('uptree' + o.v, () => treeArt(o.v), -58, -105, 116, 120, o.x, o.y, o.a, o.z * o.f, o.z * o.f * w, o.z, 0, .3); c.save(); c.globalAlpha = o.a; c.translate(o.x, o.y); c.transform(1, 0, w, 1, 0, 0); c.scale(o.z * o.f, o.z); c.drawImage(treeArt(o.v), -58, -105, 116, 120); c.restore();
}
const piece = (k, v = 0) => { const n = G.mi + k + v; let p = PIECE.get(n); if (!p) { if (PIECE.size > 40) PIECE.clear(); PIECE.set(n, p = pieceArt(k, v)); } return p; };
// toate bucățile terasei; put(cheie, imagine, x, y, w, h)
function upParts(put) {
  const U = G.M.up, X = U.x * T, Y = U.y * T; for (let y = 1; y < 5; y++) for (let x = 1; x < 8; x++) { const v = (x * 3 + y * 5) % 4; put('f' + v, () => piece('f', v), X + x * T, Y + y * T, T, T); }
  for (let y = 0; y < 5; y++) { put('L' + y % 2, () => piece('L', y % 2), X, Y + y * T, T, T); put('R' + y % 2, () => piece('R', y % 2), X + 8 * T, Y + y * T, T, T); } for (let x = 0; x < 9; x++) put('b', () => piece('b'), X + x * T, Y, T, T);
  // sub podea: trunchiuri cu rădăcini, cele din spate mai în întuneric
  const leg = (x, y, v) => { const [w, h, a, b] = NAT.wildBox('leg'); put('leg' + v, () => wildArt('leg', v), X + x * T - a, Y + y * T - b, w, h); }; for (const [x, v] of [[1.25, 2], [7.75, 2]]) leg(x, 6.45, v); for (let x = 0; x < 9; x++) for (const q of [0, 1]) { const v = q + (x === 0 ? 2 : x === 8 ? 4 : 0); put('u' + v, () => piece('u', v), X + x * T, Y + (5 + q) * T, T, T); } for (const [x, y, v] of [[.42, 7.12, 0], [2.3, 7.04, 1], [6.7, 7.06, 0], [8.58, 7.14, 1]]) leg(x, y, v);
  for (const x of [0, 1, 2, 6, 7, 8]) put('c' + x % 2, () => piece('c', x % 2), X + x * T, Y + 5 * T - 12, T, 108); for (let y = 5; y < U.h; y++) { const v = DECOR.ok() ? (y - 5) % 3 : y - 5; put('s' + v, () => piece('s', v), X + 3 * T, Y + y * T, 144, T); if (y < UPB) continue; for (const x of [2, 6]) { const k = 'pqeg'[(y === U.h - 1) * 2 + (x > 2)]; put(k + v % 2, () => piece(k, v % 2), X + x * T, Y + y * T, T, T); } }
}
function drawFloor(c, land, near) {
  const U = G.M.up; if (!U || near && !near(U.x * T + UPW * 24, U.y * T + U.h * 24, UPW * 24 + 10, U.h * 24 + 20)) return false;
  upParts((k, f, x, y, w, h) => land ? LAND.spr('up' + k, f, 0, 0, w, h, x, y) : c.drawImage(f(), x, y, w, h)); return true;
}
// poarta de lemn din capul scării, cu lacăt
function grilleArt(c) {
  const r = rng(77); lit(() => { for (const X of [10, 73]) { for (let i = 0; i < 5; i++) plank(c, r, X + i * 12.2, -26 - (X < 50 ? i : 4 - i) * 2.4, 11.8, 58 + (X < 50 ? i : 4 - i) * 2.4, .92 + r() * .2, true); for (const y of [-14, 18]) { box(c, X, y, 61, 5.5, 1, '#3c3a42'); for (let i = 0; i < 5; i++) ell(c, X + 6 + i * 12.2, y + 2.7, 1.5, 1.5, '#9a98a4'); } }
    for (const x of [0, 134]) woodPost(c, r, x, -34, 10, 72, 1.05, 10); c.lineWidth = 4; c.strokeStyle = '#c8ccd2'; c.beginPath(); c.arc(72, 0, 8, Math.PI, 0); c.stroke(); box(c, 60, 0, 24, 20, 4, '#d8a23a'); }); ell(c, 72, 8, 3.2, 3.2, '#3a2410'); box(c, 70.6, 9, 2.8, 7, 1, '#3a2410');
}
function drawGrille(c, land) { const U = G.M.up, x = (U.x + 3) * T, y = (U.y + U.h - 2) * T; if (DECOR.ok()) return DECOR.put(c, land, 'grille', x + 72, y + 33, 1, 1, woodTint()); if (land) LAND.spr('grille', LAND.art(148, 86, 2, 46, grilleArt, 2.4), -2, -46, 148, 86, x, y); else { c.save(); c.translate(x, y); grilleArt(c); c.restore(); } }
// felinarele de pe stâlpii scării
const torches = () => { const U = G.M.up; return U ? [[2.71, U.h - .88], [6.29, U.h - .88], [2.5, 4.8], [6.5, 4.8]].map(([x, y]) => [(U.x + x) * T, (U.y + y) * T + 2]) : []; };
function drawTorches(c, land) {
  torches().forEach(([x, y], i) => { const f = calm ? 0 : Math.sin(G.t * 9 + i * 2) * 1.2; if (DECOR.ok()) { if (land) LAND.halo(x, y - 14, 60 + f * 3, '#ffb050'); else glow(c, x, y - 14, 46, '#ffb050'); return DECOR.put(c, land, 'lantern', x, y - 3); } if (land) { LAND.halo(x, y - 14, 60 + f * 3, '#ffb050'); LAND.spr('lantern', LAND.art(20, 32, 10, 29, lanternArt), -10, -29, 20, 32, x, y); LAND.el(x, y - 12, 2.2, 4 + f * .4, '#fff2c0'); } else { glow(c, x, y - 14, 46, '#ffb050'); c.save(); c.translate(x, y); lanternArt(c); c.restore(); ell(c, x, y - 12, 2.2, 4 + f * .4, '#fff2c0'); } });
}
function lanternArt(c) { lit(() => { c.strokeStyle = '#2c2a30'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -22, 4.5, Math.PI, 0); c.stroke(); box(c, -6, -23, 12, 4, 1.5, '#3c3a42'); box(c, -5, -19, 10, 14, 1.5, '#ffb648'); for (const x of [-5.6, 4.2]) box(c, x, -19, 1.5, 14, .5, '#3c3a42'); box(c, -6.5, -5, 13, 4, 1.2, '#3c3a42'); }); }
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
  if (G.upOpen || !G.M.up) return; G.upOpen = 1; G.key = 0; const g = G.M.g; g.forEach((t, i) => { if (t === LOCK) { g[i] = STEP; if (!quiet) bits(i % W * T + 24, (i / W | 0) * T + 24, '#ffcf4a', 10); miniDot(i); } }); G.big = null; if (quiet) return; SFX.gate(); SFX.apple(); G.shake = calm ? 0 : 6; say('The stairs are open. A power against the boss waits up in the trees', 4);
}
// gazda (sau jocul de unul singur): cine are cheia și ajunge la scară o deschide
function stairs(dt) {
  if (G.upOpen || !G.M.up) return; const q = upLock(), p = G.ps.find(p => !p.down && Math.abs(p.x - q.x) < 80 && p.y > q.y - 30 && p.y - q.y < 44); G.hint = Math.max(0, (G.hint || 0) - dt); if (!p) return;
  if (G.key) openStairs(); else if (!G.hint) { G.hint = 6; say('The stairs are locked. Find the key in the golden chest', 3); }
}
// spre ce arată săgeata: mărul cel mai apropiat, sau cheia ori scara dacă mărul e sus
function goal(p) {
  if (G.ck && G.car && !G.car.st && !G.boss) return { x: hangar().x, y: hangar().y + 30 }; const w = G.pow ? null : powChest(); if (G.gateOpen) return G.boss || G.won ? null : w; let b = null, m = 1e9; if (w && G.upOpen) { if ([STEP, DECK].includes(tile(p.x, p.y))) return w; m = dist(w, p); b = w; } for (const o of G.loot) { if (o.k !== 'apple') continue; const q = G.M.up && o.i === G.M.up.i && !G.upOpen ? G.key ? upLock() : G.loot.find(c => c.key && !c.open) || upLock() : o, d = dist(q, p); if (d < m) { m = d; b = q; } } return b;
}

/* ---------- harta mică și harta mare ---------- */
const MAP = { up: false };
const miniCol = t => { const m = G.m; return t === SOLID ? m.mini[1] : t === LIQ ? m.mini[2] : t === GATE || t === LOCK ? '#c4243a' : t === HANG ? '#c23a28' : t === LEDGE ? '#4a2f1a' : t === DECK ? '#b98a55' : t === STEP ? '#e8c48a' : t === PATH || t === BRIDGE ? m.path2 : m.mini[0]; };
function miniDot(i) { if (!G.miniBase) return; const c = G.miniBase.getContext('2d'); c.fillStyle = miniCol(G.M.g[i]); c.fillRect(i % W, i / W | 0, 1, 1); }
const stairIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#2a1220'); const s = r * .24; c.fillStyle = G.upOpen ? '#9be36a' : '#fff3df'; for (let i = 0; i < 4; i++) c.fillRect(x - s * 2.3 + i * s * 1.15, y + s * 1.9 - (i + 1) * s * .98, s * 1.15, (i + 1) * s * .98); };
const keyIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#2a1220'); c.save(); c.translate(x - r * .12, y - r * .08); keyArt(c, r / 15); c.restore(); };
const appleIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#5a2a10'); ell(c, x, y, r * .72, r * .72, '#ffc23e'); };
// semnele de pe hartă; z = cât de mari
function marks(c, k, z) {
  const at = (o, f, r) => f(c, o.x * k, o.y * k, r * z), dot = (o, r, col) => ell(c, o.x * k, o.y * k, r * z, r * z, col), U = G.M.up; for (const f of G.foes) if (f.on || z > 2) dot(f, z > 2 ? 2 : 3, '#ff5a4a');
  if (U) at(upLock(), stairIcon, 11); if (G.car && !G.car.seats.length) at(G.car.st > 1 ? G.car : { x: hangar().x, y: hangar().y - 70 }, carIcon, 12); for (const o of G.loot) if (o.k === 'apple') at(o, appleIcon, 7); else if (o.key && !o.open) at(o, keyIcon, 12); else if (o.ck && !o.open) at(o, carKeyIcon, 12 + (z > 1 || calm ? 0 : Math.sin(G.t * 4))); else if (o.pow && !o.open) at(o, (c, x, y, r) => { c.save(); c.translate(x, y); powIcon(c, ultOf(G.mi), r); c.restore(); }, 11); if (G.gateOpen) { dot(G.M.arena, 8, '#fff'); dot(G.M.arena, 6, '#e23b4e'); }
  G.ps.forEach((q, i) => { dot(q, 7, '#2a1220'); dot(q, 5, q.down ? '#e23b4e' : G.ps.length > 1 ? TINT[i] : '#fff'); });
}
// fundalul hărții mari: pământul adevărat, cu copacii sau zidurile lui, micșorat
function bigBase() {
  if (G.big) return G.big; const cv = document.createElement('canvas'), k = .4, g = G.M.g; cv.width = W * T * k; cv.height = H * T * k; const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.scale(k, k); c.drawImage(G.ground, 0, 0, W * T, H * T);
  tinted(G.m, () => { let up = !G.M.up; g.forEach((t, i) => { const x = i % W, y = i / W | 0; if (!up && y > G.M.up.y + G.M.up.h) up = drawFloor(c, false); if (t === SOLID) { if (G.props) { const p = propAt(i); c.save(); c.translate(p.X, p.Y); c.scale(p.z * p.f, p.z); c.drawImage(G.props[p.v], -58, -105, 116, 120); c.restore(); } else c.drawImage(G.walls[(i * 7919 >> 3) % 4 + (g[i + W] !== SOLID ? 4 : 0)], x * T, y * T - 26, T, 74); } if (t === GATE) gateArt(c, x * T, y * T); }); if (!up) drawFloor(c, false); if (G.M.up && !G.upOpen) drawGrille(c, false); if (G.M.car) { const h = hangar(); c.save(); c.translate(h.x, h.y); hangarArt(c); c.translate(0, -78); hangarDoor(c); c.restore(); } for (const o of upWild()) drawWild(c, o, false); const ps = G.ps; G.ps = []; for (const o of upTrees()) drawTree(c, o, false); G.ps = ps; }); return G.big = cv;
}
function drawBig() { const cv = $('bigc'), c = cv.getContext('2d'), k = cv.width / (W * T); c.imageSmoothingQuality = 'high'; c.drawImage(bigBase(), 0, 0, cv.width, cv.height); marks(c, k, clamp(cv.width / (cv.clientWidth || 800) * 1.35, 2.2, 5)); }
function openMap() {
  if (mode !== 'play' || BAG.up || MAP.up || !G) return; release(); MAP.up = true; MAP.at = performance.now(); if (!online()) mode = 'map'; $('bigmap').hidden = false; drawBig(); MAP.at = performance.now(); $('bigx').focus({ preventScroll: true }); SFX.zip();
  $('bigmap').querySelectorAll('.lg canvas').forEach((cv, i) => { const c = cv.getContext('2d'); c.clearRect(0, 0, 48, 48); [() => { ell(c, 24, 24, 17, 17, '#2a1220'); ell(c, 24, 24, 12, 12, '#fff'); }, () => appleIcon(c, 24, 24, 17), () => keyIcon(c, 24, 24, 23), () => stairIcon(c, 24, 24, 22), () => { c.save(); c.translate(24, 24); powIcon(c, ultOf(G.mi), 19); c.restore(); }, () => carKeyIcon(c, 24, 24, 21), () => carIcon(c, 24, 24, 22), () => ell(c, 24, 24, 9, 9, '#ff5a4a')][i](); });
}
function shutMap() { if (!MAP.up) return; MAP.up = false; $('bigmap').hidden = true; if (mode === 'map') { mode = 'play'; last = performance.now(); } }
function initMap() {
  $('bigmap').innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Map"><canvas id="bigc" width="1230" height="922"></canvas><div class="lgs">${['You', 'Golden apple', 'Key', 'Stairs', 'Boss power', 'Car key', 'Car', 'Enemy'].map(t => `<span class="lg"><canvas width="48" height="48"></canvas>${t}</span>`).join('')}</div></div><button class="big" id="bigx">Close</button>`;
  $('mini').addEventListener('click', () => { wake(); openMap(); }); $('bigmap').addEventListener('click', () => { if (performance.now() - MAP.at > 350) shutMap(); });
}
function mapKey(e) { if (e.code === 'Tab' && (MAP.up || mode === 'play' && !BAG.up)) { e.preventDefault(); if (!e.repeat) MAP.up ? shutMap() : openMap(); return true; } if (!MAP.up) return false; if (e.code === 'Escape') shutMap(); else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); shutMap(); } return mode !== 'play' || e.code === 'Escape'; }
