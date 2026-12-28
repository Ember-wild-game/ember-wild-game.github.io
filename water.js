// Apa: eroii și mașina pot intra în ea. Se afundă treptat, înoată, iar în lacurile mai mari pândesc rechini sau aligatori.
// Tot aici: stropii, cercurile de pe apă, picăturile de pe ecran și denivelările (cufere, bușteni, pietre).
const SEA = { gator: [0, 4, 6, 8, 9], sink: 33 };
const inSea = () => G && !G.m.lava, seaKind = () => SEA.gator.includes(G.m.b) ? 'gator' : 'shark';
// cât de adâncă e apa într-un punct: 0 la mal, 1 în larg
function depthAt(x, y) {
  if (!inSea() || x < 0 || y < 0 || x >= W * T || y >= H * T) return 0; const t = tile(x, y); if (t === BRIDGE || t !== LIQ && t !== FLOOR && t !== PATH) return 0; const f = G.ground?.field; if (!f) return t === LIQ ? 1 : 0;
  const v = f.L[Math.min(f.fh - 1, y / (H * T) * f.fh | 0) * f.fw + Math.min(f.fw - 1, x / (W * T) * f.fw | 0)]; return clamp((v - .44) / .3, 0, 1) * (t === LIQ ? 1 : .5);
}
/* ---------- lacurile ---------- */
function pondInit() {
  const g = G.M.g, P = new Int16Array(W * H), L = [null]; if (!inSea()) { G.ponds = { P, L }; return; }
  for (let i = 0; i < g.length; i++) { if (g[i] !== LIQ || P[i]) continue; const q = [i], o = { n: 0, deep: [], wait: 0 }; L.push(o); P[i] = L.length - 1; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const j = q[k] + d; if (g[j] === LIQ && !P[j]) { P[j] = P[i]; q.push(j); } } o.n = q.length; o.deep = q.filter(j => [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W].filter(d => g[j + d] === LIQ).length > 6); }
  G.ponds = { P, L }; if (guest()) return; const r = rng(G.m.seed + 5); L.forEach((o, id) => { if (!o || o.deep.length < 2) return; for (let k = Math.min(3, 1 + (o.n / 55 | 0)); k > 0; k--) addFish(id, o.deep[r() * o.deep.length | 0]); });
}
const pondAt = (x, y) => G.ponds?.P[(y / T | 0) * W + (x / T | 0)] || 0;
function addFish(id, i) { const f = foe(seaKind(), i % W * T + 24, (i / W | 0) * T + 24); f.pond = id; f.hd = i; f.sk = 0; return f; }
/* ---------- prădătorii ---------- */
const wetP = p => !p.down && (p.ride ? (G.car?.deep || 0) > .3 : (p.deep || 0) > .4);
function fishAI(f, dt) {
  const O = G.ponds.L[f.pond]; if (!O) return; f.atk = Math.min(1, f.atk + (f.atk > 0 ? dt * 2.2 : 0)); let p = null, m = 780; for (const q of G.ps) if (wetP(q) && q.van <= 0 && pondAt(q.x, q.y) === f.pond) { const d = dist(q, f); if (d < m) { m = d; p = q; } }
  const go = (a, v) => { // caută apă adâncă în față; altfel cotește
    const cur = Math.atan2(f.vy || 0, f.vx || 1); let b = null; for (const o of [0, .35, -.35, .75, -.75, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6]) { const A = a + o, C = Math.cos(A), Z = Math.sin(A); if ([14, 34].every(R => tile(f.x + C * R, f.y + Z * R * .85) === LIQ) && depthAt(f.x + C * 26, f.y + Z * 22) > .35) { b = A; break; } }
    if (b === null) { f.way = null; v *= .25; b = a; } const t = cur + clamp(((b - cur + Math.PI * 5) % TAU) - Math.PI, -dt * 5, dt * 5); f.v = (f.v || 0) + (v - (f.v || 0)) * (1 - Math.exp(-dt * 5)); f.vx = Math.cos(t); f.vy = Math.sin(t); f.mv = true; move(f, f.vx * f.v * dt, f.vy * f.v * dt * .9);
  };
  if (p && !f.on) { f.on = true; num(f.x, f.y, '!', '#ffcf4a'); if (!G.seaSaid) { G.seaSaid = 1; say(f.k === 'shark' ? 'A shark is coming. Fight it or get out of the water' : 'An alligator is coming. Fight it or get out of the water', 4); } tone(82, .5, 'sawtooth', .07, 78); tone(87, .5, 'sawtooth', .07, 82, .55); }
  if (f.lg > 0) { // saltul: țâșnește din apă spre pradă
    f.lg -= dt; f.mv = true; move(f, f.vx * 430 * dt, f.vy * 380 * dt); for (const q of G.ps) if (!q.down && !f.bit && dist(q, f) < f.r + q.r + (q.ride ? 34 : 14) && (wetP(q) || depthAt(q.x, q.y) > .05)) { f.bit = 1; ouch(f.dmg, f.x, f.y, q); splash(q.x, q.y, .7); if (mode !== 'play') return; } if (f.lg <= 0) { splash(f.x, f.y, .8); f.away = 1.3; } return;
  }
  if (f.wind > 0) { f.wind -= dt; if (p) { const a = Math.atan2(p.y - f.y, p.x - f.x); f.vx = Math.cos(a); f.vy = Math.sin(a); } if (f.wind <= 0) { f.wind = 0; f.atk = 1; f.lg = .34; f.bit = 0; f.cool = 2.1; splash(f.x, f.y, .75); } return; }
  if (!p) { f.on = false; if (!f.way || Math.hypot(f.way[0] - f.x, f.way[1] - f.y) < 40 || (f.wt -= dt) < 0) { const i = O.deep[Math.random() * O.deep.length | 0]; f.way = [i % W * T + 24, (i / W | 0) * T + 24]; f.wt = 7; } return go(Math.atan2(f.way[1] - f.y, f.way[0] - f.x), 46); }
  if (f.away > 0) { f.away -= dt; return go(Math.atan2(f.y - p.y, f.x - p.x) + .9, 150); }
  if (m < 125 && f.cool <= 0 && G.t > (p.seaT || 0)) { f.wind = .5; p.seaT = G.t + 1.7; return; } // câte unul pe rând
  // drumul prin apă spre pradă
  let a = Math.atan2(p.y - f.y, p.x - f.x); if (m > 90) { let ok = true; for (let k = 1; k < 8 && ok; k++) ok = tile(f.x + (p.x - f.x) * k / 8, f.y + (p.y - f.y) * k / 8) === LIQ; if (!ok) { const F = seaFlow(p), i = (f.y / T | 0) * W + (f.x / T | 0); let q = F[i] < 0 ? 1e4 : F[i], b = -1; for (const d of [1, -1, W, -W]) if (F[i + d] >= 0 && F[i + d] < q) { q = F[i + d]; b = i + d; } if (b >= 0) a = Math.atan2((b / W | 0) * T + 24 - f.y, b % W * T + 24 - f.x); } }
  if (m < 125) a += 1.25; go(a, m < 125 ? 110 : f.spd);
}
function seaFlow(p) { const i = (p.y / T | 0) * W + (p.x / T | 0); if (G.sf?.i === i) return G.sf.D; const g = G.M.g, D = new Int16Array(W * H).fill(-1), q = [i]; D[i] = 0; for (let k = 0; k < q.length; k++) for (const d of [1, -1, W, -W]) { const n = q[k] + d; if (D[n] === -1 && g[n] === LIQ) { D[n] = D[q[k]] + 1; q.push(n); } } G.sf = { i, D }; return D; }
/* ---------- stropii ---------- */
// k = cât de mare: .3 un pas în apă, 1 un salt, 1.8 mașina
function splash(x, y, k = 1, a = null) {
  const L = G.spl ||= [], R = G.rip ||= []; R.push([x, y, G.t, Math.min(1.6, k)]); if (R.length > 10) R.shift(); if (Math.abs(x - G.me.x) > 900 || Math.abs(y - G.me.y) > 700) return; splashSnd(k); if (calm) return;
  const D = [], n = Math.round(18 + 70 * k), V = 95 + 125 * k; for (let i = 0; i < n; i++) { const g = Math.random() * TAU, w = Math.random(), jet = i < n * .45, s = (jet ? .5 + .25 * w : .25 + .95 * w) * V * .62, up = (jet ? 1.15 + .55 * Math.random() : .35 + 1.1 * Math.random()) * V; D.push({ x: Math.cos(g) * 9 * k, y: Math.sin(g) * 4 * k, vx: Math.cos(g) * s + (a !== null ? Math.cos(a) * 60 * k : 0), vy: Math.sin(g) * s * .42 + (a !== null ? Math.sin(a) * 30 * k : 0), vh: up, r: (jet ? 1.5 + 1.8 * w : .7 + 1.7 * Math.random() ** 2) * (.4 + .22 * k), d: jet ? 0 : Math.random() * .07 }); }
  L.push({ x, y, k, t: G.t, D, v: Math.random() * 3 | 0, f: Math.random() < .5 ? -1 : 1 }); if (L.length > 7) L.shift();
}
const ripple = (x, y, k) => { const R = G.rip ||= []; if (R.length > 9) R.shift(); R.push([x, y, G.t, k]); };
let SPLB = null;
function splashSnd(k) {
  if (save.mute || !AC || AC.state !== 'running') return; const n = AC.sampleRate; if (!SPLB) { SPLB = AC.createBuffer(1, n, n); const d = SPLB.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), l = .3 + .5 * Math.min(1.5, k); s.buffer = SPLB; f.type = 'bandpass'; f.Q.value = .5; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + .07); f.frequency.exponentialRampToValueAtTime(480, t + l); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 + .15 * Math.min(1.5, k), t + .025); g.gain.exponentialRampToValueAtTime(.0005, t + l); s.connect(f).connect(g).connect(AC.destination); s.start(t); s.stop(t + l); if (k > .6) tone(105, .28, 'sine', .11 * Math.min(1.4, k), 38);
}
const seaCol = () => G.seaC ||= G.m.b === 7 ? ['#c08a5e', '#f0cfae', '#8a5632'] : [shift(G.m.liq2, 0, 1.12, .45), '#ffffff', shift(G.m.liqc, 0, 1.05, .7)];
// coroana de apă: foi subțiri cu vârfuri rupte și stropi
function crownArt(c, v) {
  const r = rng(301 + v * 17), K = seaCol(), J = []; for (let i = 0; i < 46; i++) { const u = i / 45 * 2 - 1, e = Math.sqrt(1 - u * u * .85); J.push([u, (.45 + .6 * r()) * (.55 + .5 * e), .6 + r() * 1.4]); } c.lineCap = 'round';
  for (const [w, al, col] of [[5.2, .16, K[2]], [3.1, .34, K[0]], [1.3, .75, K[1]]]) for (const [u, h, z] of J) { const x0 = u * 27, x1 = u * 47 + (r() - .5) * 5, y0 = Math.sqrt(1 - u * u * .98) * 7 + r() * 3 - 2, y1 = -h * 62, g = c.createLinearGradient(0, y0 + 1, 0, y1); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.14, K[1]); g.addColorStop(.4, col); g.addColorStop(1, col); c.globalAlpha = al * (.6 + .4 * r()); c.strokeStyle = g; for (let k = 0; k < 5; k++) { const a = k / 5, b = (k + 1.1) / 5, P = q => [x0 + (x1 - x0) * q ** 1.4, y0 + (y1 - y0) * (1 - (1 - q) ** 1.7)]; c.lineWidth = w * z * (1 - a * .78); c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(Math.min(1, b))); c.stroke(); } }
  for (let i = 0; i < 190; i++) { const u = r() * 2 - 1, h = r(), x = u * (28 + 26 * h), y = -h * 74 * (1 - u * u * .4), a = .4 + r() ** 3 * 2.2; c.globalAlpha = .35 + .6 * r(); c.fillStyle = r() < .7 ? K[1] : K[0]; c.beginPath(); c.ellipse(x, y, a, a * 1.3, u * .6, 0, TAU); c.fill(); }
  const f = c.createRadialGradient(0, 0, 2, 0, 0, 36); f.addColorStop(0, K[1]); f.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = .5; c.save(); c.scale(1, .32); c.fillStyle = f; c.beginPath(); c.arc(0, 0, 36, 0, TAU); c.fill(); c.restore(); c.globalAlpha = 1;
}
function dropArt(c) { const K = seaCol(), g = c.createRadialGradient(-2.4, -3, .5, 0, 0, 10); g.addColorStop(0, '#ffffff'); g.addColorStop(.32, K[1]); g.addColorStop(.7, K[0]); g.addColorStop(1, K[2]); c.fillStyle = g; c.globalAlpha = .92; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.globalAlpha = 1; }
const G2 = 560; // căderea stropilor
function drawSplash(c, Q, land) {
  const L = G.spl; if (!L?.length) return; G.spl = L.filter(e => G.t - e.t < 1.25);
  for (const e of G.spl) {
    const t = G.t - e.t, k = e.k, crown = back => { const q = t / (.34 + .2 * k); if (q >= 1) return; const h = Math.sin(Math.min(1, q * 1.25 + .12) * Math.PI * .72) * (.52 + .52 * k), w = (.42 + .55 * q ** .6) * (.6 + .62 * k), al = (back ? .62 : .8) * (1 - q ** 2.2), v = 'crown' + (e.v + back) % 3; if (land) LAND.spr(v, LAND.art(120, 92, 60, 80, c => crownArt(c, (e.v + back) % 3), 3), -60, -80, 120, 92, e.x, e.y + 8 + (back ? -5 : 4) * k, al, w * e.f * (back ? -.92 : 1), 0, h * (back ? .92 : .8)); else { c.save(); c.globalAlpha = al; c.translate(e.x, e.y + 8); c.scale(w, h); crownArt(c, (e.v + back) % 3); c.restore(); } };
    const drops = back => { for (const d of e.D) { if (d.vy < 0 !== back) continue; const s = t - d.d, h = d.vh * s - G2 * s * s / 2; if (s < 0 || h < -2) continue; const x = e.x + d.x + d.vx * s, y = e.y + 8 + d.y + d.vy * s - h * .91, vy = d.vy - (d.vh - G2 * s) * .91, l = Math.hypot(d.vx, vy) || 1, z = 1 + Math.min(1.6, l / 150), a = d.vx / l, b = vy / l, r = d.r / 10; if (land) LAND.blob('drop', LAND.art(20, 20, 10, 10, dropArt, 2), -10, 20, x, y, a * r * z, b * r * z, -b * r, a * r, .9); else ell(c, x, y, d.r, d.r * z, seaCol()[1]); } }, mist = () => { if (land && t < .8 && k > .45) for (let i = 0; i < 3; i++) LAND.halo(e.x + (i - 1) * 22 * k, e.y - (14 + 26 * t) * k, (22 + 46 * t) * k, seaCol()[1], .34 * (1 - t / .8)); };
    Q.push([e.y + 2, () => { crown(1); drops(true); }], [e.y + 26, () => { crown(0); drops(false); mist(); }]);
  }
}
/* ---------- picături pe obiectivul camerei ---------- */
function wetLens(k) { if (calm) return; const L = G.lens ||= []; for (let i = 0; i < 9 * k; i++) L.push({ x: .06 + Math.random() * .88, y: .08 + Math.random() * .7, r: 5 + Math.random() ** 2 * 17, t: performance.now() + Math.random() * 160, l: 900 + Math.random() * 1100, v: 14 + Math.random() * 46 }); if (L.length > 30) L.splice(0, L.length - 30); }
function seaLens(c) {
  const L = G.lens; if (!L?.length) return; const n = performance.now(); G.lens = L.filter(d => n - d.t < d.l); for (const d of G.lens) { const q = (n - d.t) / d.l; if (q < 0) continue; const x = d.x * vw, y = d.y * vh + d.v * q * q * 2, r = d.r * Math.min(1, q * 14), a = 1 - q ** 3; c.save(); c.translate(x, y); c.scale(1, 1.14); const g = c.createRadialGradient(-r * .25, -r * .35, r * .1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(.72, 'rgba(215,240,250,.14)'); g.addColorStop(.93, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(20,50,70,.18)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(-r * .36, -r * .42, r * .2, r * .11, -.7, 0, TAU); c.fill(); c.restore(); }
}
/* ---------- denivelări ---------- */
const HUMP = { log: [34, 13, 8], rocks: [20, 12, 6], stump: [14, 9, 9] };
function bumps() { if (G.hump?.t > G.t - .5 && G.hump.t <= G.t) return G.hump.L; const L = []; for (const o of G.loot) if (o.k === 'chest') { const z = o.pow ? 1.3 : 1; L.push([o.x, o.y + 3, 25 * z, 15 * z, 12.5 * z, o]); } if (G.M.up) for (const o of upWild()) if (HUMP[o.k]) L.push([o.x, o.y, ...HUMP[o.k]]); G.hump = { t: G.t, L }; return L; }
function bumpAt(x, y) { let h = 0; for (const [a, b, rx, ry, z] of bumps()) { const u = (x - a) / rx, v = (y - b) / ry, q = 1 - u * u - v * v; if (q > 0) { const s = Math.min(1, q * 1.7); h = Math.max(h, z * s * s * (3 - 2 * s)); } } return h; }
/* ---------- cuferele, în 3D ---------- */
function drawChest(c, o, Q, Z3, land, dt) {
  const kind = o.pow ? 'pow' : o.key ? 'key' : o.ck ? 'car' : RAR[o.ra || 0].kind, K = !o.pow && !o.key && !o.ck && o.ra ? RAR[o.ra] : null, z = o.pow ? 1.3 : 1.04 + (o.ra || 0) * .05; o.op ??= o.open && o.t < .2 ? 1 : 0; o.op = clamp(o.op + (o.open ? dt * 2.6 : -dt), 0, 1); const e = 1 - (1 - o.op) ** 3, k = Math.min(1, e * (1 + .12 * Math.sin(o.op * Math.PI))), yaw = ((o.id || 1) * 37 % 7 - 3) * .11, col = o.pow ? ULTS[ultOf(G.mi)].c[1] : K ? K.c : { key: '#ffd66e', car: '#ff6e46' }[kind], b = Math.sin(o.t * 4) * 3, q = D3.add(Z3, yaw, z > 1.2 ? 1.3 : 1, () => D3.chest(kind, k, o.pow ? ULTS[ultOf(G.mi)].c[1] : K?.gem || null), z);
  if (!q) return Q.push([o.y, () => land ? lootGL(o) : lootArt(c, o)]);
  Q.push([o.y + 11, () => { const h = (x, y, r, a) => land ? LAND.halo(x, y, r, col || '#ffd66e', a) : glow(c, x, y, r, col || '#ffd66e'); if (col && !o.open) h(o.x, o.y - 8, 62 + b * 2, .75); if (land) { LAND.hero(q, o.x, o.y + 12); } else D3.put(c, q, o.x, o.y + 12); if (o.op > .02 && o.op < 1) h(o.x, o.y - 12, 60, .9 * Math.sin(o.op * Math.PI)); if (o.open || kind === 'wood' || K) return;
    if (o.pow) { if (land) LAND.spr('cpow' + ultOf(G.mi), LAND.art(44, 44, 22, 22, c => powIcon(c, ultOf(G.mi), 15)), -22, -22, 44, 44, o.x, o.y - 56 + b); else { c.save(); c.translate(o.x, o.y - 56 + b); powIcon(c, ultOf(G.mi), 15); c.restore(); } } else if (land) LAND.spr('ckey', LAND.art(44, 28, 22, 14, c => keyArt(c, 1.25)), -22, -14, 44, 28, o.x - 2, o.y - 42 + b); else { c.save(); c.translate(o.x - 2, o.y - 42 + b); keyArt(c, 1.25); c.restore(); } }]);
}
/* ---------- în fiecare cadru ---------- */
function seaTick(dt) {
  for (const p of G.ps) {
    if (p.ride) { p.deep = 0; p.sk = 0; p.lift = 0; p.jump = 0; continue; } const was = p.deep || 0, d = depthAt(p.x, p.y), mine = p === G.me || duo(); p.deep = d; const v = Math.hypot(p.x - (p.ox ?? p.x), p.y - (p.oy ?? p.y)) / (dt || 1); p.ox = p.x; p.oy = p.y;
    if (d > .3 && was <= .3 && !(p.wetT > G.t) && !p.down) { p.jump = .36; p.jm = v > 60 ? 1 : .6; SFX.dash(); } p.wetT = d > .3 ? G.t + .5 : p.wetT || 0;
    if (p.jump > 0) { p.jump -= dt; if (p.jump <= 0) { p.jump = 0; if (d > .12) { splash(p.x, p.y, p.jm); p.sv = -150; if (mine) { wetLens(p.jm); if (p.jm >= 1 && !calm) { G.punch = 1; if (!online()) G.slow = .5; } } } } }
    if (d < .12 && was >= .12 && !p.jump) { splash(p.x, p.y, .32); p.drip = 2.4; } if (p.drip > 0 && !calm) { p.drip -= dt; if (Math.random() < dt * 16 * p.drip) G.bits.push({ x: p.x + Math.random() * 18 - 9, y: p.y - 6 - Math.random() * 26, vx: 0, vy: 10, l: .28, m: .4, col: seaCol()[0], r: 1.5 }); }
    const to = p.jump > 0 ? 0 : -d * SEA.sink + (d > .5 ? Math.sin(G.t * 2.6 + p.r) * 1.5 : 0); p.sk ??= 0; p.sv = (p.sv || 0) + ((to - p.sk) * 95 - (p.sv || 0) * 11) * dt; p.sk = clamp(p.sk + p.sv * dt, -44, 4); if (d < .05 && Math.abs(p.sk) < .4) p.sk = p.sv = 0;
    if (d > .25 && p.mv && !p.jump && (p.wk = (p.wk || 0) - dt) < 0) { p.wk = .34; ripple(p.x - p.fx * 8, p.y - p.fy * 5, .34); if (Math.random() < .5) splash(p.x + p.fx * 14, p.y + p.fy * 8, .16); } else if (d > .4 && !p.mv && (p.wk = (p.wk || 0) - dt) < 0) { p.wk = 1.1; ripple(p.x, p.y, .16); }
    const h = p.down || G.fx.some(e => e.k === 'spin' && e.own === p) ? 0 : bumpAt(p.x, p.y), o = p.lift || 0; p.lift = o + (h - o) * (1 - Math.exp(-dt * 17)); if (p.lift < .05) p.lift = 0;
  }
  for (const f of G.foes) if (f.aqua) { if (guest()) { if (f.wind > 0) f.pw = 1; else if (f.pw) { f.pw = 0; splash(f.x, f.y, .75); } } const t = f.wind > 0 ? -13 : f.lg > 0 || f.atk > .3 ? 7 : f.k === 'gator' ? 2 : .6; f.sk = (f.sk || 0) + (t - (f.sk || 0)) * (1 - Math.exp(-dt * (t > 0 ? 16 : 6))); f.pt = (f.pt || 0) + ((f.atk > .3 ? -.42 : 0) - (f.pt || 0)) * (1 - Math.exp(-dt * 12)); if ((f.wk = (f.wk || Math.random()) - dt) < 0) { f.wk = f.on ? .22 : .6; ripple(f.x, f.y, f.on ? .42 : .2); } }
  const c = G.car; if (c && c.st === 2) {
    const d = depthAt(c.x, c.y), was = c.deep || 0, v = Math.abs(c.v); c.deep = d; if (d > .3 && was <= .3 && v > 25 && !(c.wetT > G.t)) { splash(c.x + Math.cos(c.a) * 30, c.y + Math.sin(c.a) * 18, clamp(.8 + v / 200, .8, 1.8), c.a); splash(c.x, c.y, 1, c.a); if (c.seats.includes(G.me)) { wetLens(1.6); if (!calm) { G.punch = 1; G.shake = 5; if (!online()) G.slow = .55; } } } if (d > .3) c.wetT = G.t + .8;
    if (d > .2 && v > 26 && (c.wk = (c.wk || 0) - dt) < 0) { c.wk = .15; const s = Math.random() < .5 ? 1 : -1; splash(c.x + Math.cos(c.a) * 40 - Math.sin(c.a) * 18 * s, c.y + Math.sin(c.a) * 24 + Math.cos(c.a) * 12 * s, .2 + v / 420, c.a); ripple(c.x - Math.cos(c.a) * 30, c.y - Math.sin(c.a) * 18, .5); }
    // fiecare roată urcă peste ce are sub ea, iar arcurile o leagănă
    const g = carG(c.a), C = Math.cos(g), Z = Math.sin(g), w = (f, s) => { const x = c.x + C * 30 * f - Z * 23 * s, y = c.y + 6 + (Z * 30 * f + C * 23 * s) * CTILT, off = tile(x, y) === FLOOR ? 1 : tile(x, y) === BRIDGE ? .55 : .25; return Math.max(bumpAt(x, y), .85 * bumpAt(c.x + C * 30 * f, c.y + 4 + Z * 30 * f * CTILT)) * 1.2 + (calm ? 0 : (Math.sin(x * .13 + y * .07) + Math.sin(x * .051 - y * .17)) * 1.1 * off) - depthAt(x, y) * 25; }, H4 = [w(1, 1), w(1, -1), w(-1, 1), w(-1, -1)], to = [(H4[0] + H4[1] + H4[2] + H4[3]) / 4, Math.atan2(H4[2] + H4[3] - H4[0] - H4[1], 122), Math.atan2(H4[1] + H4[3] - H4[0] - H4[2], 92)], S = c.sus ||= [0, 0, 0], V = c.susv ||= [0, 0, 0];
    for (let i = 0; i < 3; i++) { V[i] += ((to[i] - S[i]) * 520 - V[i] * 25) * Math.min(dt, .02); S[i] += V[i] * Math.min(dt, .02); } S[0] = clamp(S[0], -27, 20); S[1] = clamp(S[1], -.4, .4); S[2] = clamp(S[2], -.4, .4); const top = Math.max(...H4), hit = bumpAt(c.x + Math.cos(c.a) * 30, c.y + 6 + Math.sin(c.a) * 14) > 3; if (hit && !c.onb && v > 45) { tone(75, .16, 'square', .1, 42); if (!calm && c.seats.includes(G.me)) G.shake = Math.max(G.shake, 3); } c.onb = hit; c.top = top;
  }
  G.punch = Math.max(0, (G.punch || 0) - dt * 1.5);
}
// după ce toți prădătorii unui lac au fost învinși, apare altul abia peste un timp
function seaSpawn(dt) { for (const p of G.ps) { if (!wetP(p)) continue; const id = pondAt(p.x, p.y), O = G.ponds?.L[id]; if (!O || O.deep.length < 2 || G.foes.some(f => f.pond === id)) { if (O) O.wait = 0; continue; } if ((O.wait += dt) > 16) { O.wait = 0; let b = O.deep[0], m = 0; for (const i of O.deep) { const d = Math.min(500, Math.hypot(i % W * T - p.x, (i / W | 0) * T - p.y)); if (d > m) { m = d; b = i; } } if (m > 130) addFish(id, b); } } }
