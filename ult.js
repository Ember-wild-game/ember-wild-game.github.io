// Puterea împotriva căpeteniei: e într-un cufăr mare, sus pe terasă. Cine o ia are un buton nou, care se reîncarcă singur.
// n nume, c culori (deschis, plin, închis), m cât ține, h momentele loviturilor
const ULTCD = 12, ULTPART = .15; // o folosire ia cam 15% din viața căpeteniei
const ULTS = [
  { n: 'Thunder', c: ['#eaf6ff', '#6fb8ff', '#1d3f86'], m: 1.6, h: [.15, .4, .65, .9, 1.15] },
  { n: 'Sunfire', c: ['#fff6cf', '#ffc23e', '#8a4a10'], m: 1.8, h: [.35, .6, .85, 1.1, 1.35] },
  { n: 'Fire star', c: ['#ffe9a0', '#ff7a2e', '#7c1c14'], m: 1.9, h: [.8, 1.05, 1.3, 1.55] },
  { n: 'Frost', c: ['#f2fdff', '#7fdcf2', '#1f5a82'], m: 2.7, h: [.3, 2.3] },
  { n: 'Spirit blades', c: ['#f4ecff', '#b48aff', '#40246e'], m: 1.8, h: [.5, .62, .74, .86, .98, 1.1, 1.22, 1.34] },
  { n: 'Earth spikes', c: ['#fff0c8', '#c9a060', '#4e3218'], m: 1.8, h: [.2, .5, .8] },
];
const ultOf = mi => (mi % 6 + (mi / 6 | 0)) % 6; // fiecare hartă are puterea ei
const powChest = () => G.loot.find(o => o.pow && !o.open);
function takePow(o, quiet) {
  if (G.pow) return; const u = ULTS[ultOf(G.mi)]; G.pow = 1; if (quiet) return; G.fx.push({ k: 'gift', id: 0, t0: -9, x: o.x, y: o.y, l: 1.8, m: 1.8 }); bits(o.x, o.y, u.c[1], 34, 210); SFX.apple(); SFX.power(); say(`${u.n} is yours. Use it against the boss`, 4);
}
// folosirea: lovește căpetenia, sau cel mai apropiat dușman
function ult() {
  const p = G.p, u = ULTS[ultOf(G.mi)], b = G.boss; if (!G.pow || p.down || p.bp > 0 || b && (b.st === 'intro' || b.st === 'dive')) return; const f = b && dist(b, p) < 800 ? b : near(420);
  p.bp = ULTCD; p.atk = 1; if (f) p.face = f.x > p.x ? 1 : -1; addFx({ k: 'ult', s: ultOf(G.mi), x: f ? f.x : p.x + p.fx * 130, y: f ? f.y : p.y + p.fy * 130, l: u.m, m: u.m, i: 0, big: f && f.boss ? 1 : 0 }); SFX.power(); num(p.x, p.y, u.n, u.c[1]);
}
const ultFollow = e => { if (e.big && G.boss) { e.x = G.boss.x; e.y = G.boss.y; } };
// rulează la gazdă; la prieten (quiet) rămân doar sunetul și scânteile
function ultStep(e, quiet) {
  const u = ULTS[e.s]; if (!u) return; ultFollow(e); const t = e.m - e.l;
  while ((e.i || 0) < u.h.length && t >= u.h[e.i || 0]) {
    e.i = (e.i || 0) + 1; SFX.boom(); G.shake = calm ? 0 : Math.max(G.shake, e.s === 2 && e.i === 1 ? 12 : 5); bits(e.x, e.y - 10, u.c[e.i % 2], e.s === 2 && e.i === 1 || e.s === 3 ? 30 : 9, 230); if (quiet) continue;
    const st = G.stop; for (const f of [...all()]) if (f.hp > 0 && dist(f, e) < 135 + f.r) { if (f.boss) { stun(f, 1); if (e.s === 3 && e.i === 1) f.ice = 2; hurt(f, BOSSES[f.id].hp * G.D[1] * ULTPART / u.h.length, e.x, e.y, 0); } else { stun(f, e.s === 3 ? 2 : .8); hurt(f, power() * 4 / u.h.length, e.x, e.y, 60); } } G.stop = st; if (mode !== 'play') return;
  }
}

/* ---------- desene ---------- */
const ultCol = (h, a) => { const p = rgb(h); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; };
function ultGlow(c, x, y, a, b, col, al) { c.save(); c.translate(x, y); c.scale(a, b); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, ultCol(col, al)); g.addColorStop(.45, ultCol(col, al * .42)); g.addColorStop(1, ultCol(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore(); }
function ultBolt(c, x0, y0, x1, y1, r, w) {
  const P = [[x0, y0]], n = 11; for (let i = 1; i < n; i++) P.push([x0 + (x1 - x0) * i / n + (r() - .5) * 46, y0 + (y1 - y0) * i / n + (r() - .5) * 14]); P.push([x1, y1]); for (const [k, z, a] of [['#3f7dff', 15, .22], ['#8cc6ff', 7, .6], ['#ffffff', 2.8, 1]]) { c.globalAlpha = a; line(c, P, k, z * w); }
  if (w > .6) for (const i of [3, 5, 8]) { const s = r() < .5 ? -1 : 1, B = [P[i]]; for (let j = 1; j < 4; j++) B.push([P[i][0] + s * j * (12 + r() * 9), P[i][1] + j * (13 + r() * 12)]); c.globalAlpha = .75; line(c, B, '#bfe0ff', 2.2); }
}
const ultPeak = (c, x, y, w, h, tilt, A, B) => { poly(c, [[x - w, y], [x + tilt, y - h], [x + w * .1, y + w * .35]], A); poly(c, [[x + w, y], [x + tilt, y - h], [x + w * .1, y + w * .35]], B); };
function ultArt(c, e) {
  const u = ULTS[e.s]; if (!u) return; ultFollow(e); const t = e.m - e.l, end = clamp(e.l / .35, 0, 1), [A, B, D] = u.c, { x, y } = e, add = f => { c.save(); c.globalCompositeOperation = 'lighter'; f(); c.restore(); }, r = rng(e.s * 97 + 5); c.save(); c.lineCap = c.lineJoin = 'round';
  if (e.s === 0) { // nor de furtună și fulgere
    const k = clamp(t / .15, 0, 1) * end, Y = y - 235; for (let i = 0; i < 9; i++) ultGlow(c, x + (i - 4) * 27 + Math.sin(t * 2 + i) * 5, Y + (i % 3 - 1) * 13, 58, 34, i % 2 ? '#1a2036' : '#3a4562', .85 * k);
    u.h.forEach((h, i) => { const q = (t - h + .04) / .24; if (q < 0 || q > 1) return; const s = rng(i * 31 + (t * 28 | 0) + 3); add(() => { c.globalAlpha = 1; ultGlow(c, x, Y + 8, 110, 46, '#9cc8ff', (1 - q) * .8); ultGlow(c, x, y, 130, 72, '#8cc0ff', (1 - q) * .75); c.save(); ultBolt(c, x + (s() - .5) * 90, Y + 14, x + (s() - .5) * 14, y - 4, s, 1.1 - q * .7); c.restore(); }); });
  }
  if (e.s === 1) { // stâlp de lumină
    const k = clamp(t / .35, 0, 1) ** 2 * end, w = 74 * k + 2, f = calm ? 1 : .94 + Math.sin(t * 34) * .06; add(() => {
      ultGlow(c, x, y + 4, 170, 86, B, .75 * k); for (const [z, col, a] of [[1, B, .5], [.62, A, .6], [.3, '#ffffff', .85]]) { const W = w * z * f, g = c.createLinearGradient(x - W, 0, x + W, 0); g.addColorStop(0, ultCol(col, 0)); g.addColorStop(.5, ultCol(col, a * k)); g.addColorStop(1, ultCol(col, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(x - W * .75, y - 620); c.lineTo(x + W * .75, y - 620); c.lineTo(x + W, y); c.ellipse(x, y, W, W * .42, 0, 0, Math.PI); c.fill(); }
      for (let i = 0; i < 16; i++) { const q = (t * (.7 + r() * .8) + r()) % 1, a = r() * TAU, R = 18 + r() * 52; ultGlow(c, x + Math.cos(a + t * 2) * R, y + Math.sin(a + t * 2) * R * .45 - q * 150, 5, 5, A, k * (1 - q)); }
      c.strokeStyle = ultCol(A, .8 * k); c.lineWidth = 3; for (const h of u.h) { const q = (t - h) / .4; if (q > 0 && q < 1) { c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(x, y + 4, 130 * q + 20, 60 * q + 9, 0, 0, TAU); c.stroke(); } } });
  }
  if (e.s === 2) { // steaua de foc cade și lasă flăcări
    const h = u.h[0]; if (t < h) { const q = t / h, k = q * q, X = x + 250 * (1 - k), Y = y - 10 - 560 * (1 - k); ell(c, x, y + 4, 90 * q, 42 * q, 'rgba(20,4,0,.35)'); c.strokeStyle = ultCol(B, .7 * q); c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 4, 100, 47, 0, 0, TAU); c.stroke();
      add(() => { for (let i = 0; i < 16; i++) { const z = i / 16; ultGlow(c, X + z * 116 + Math.sin(t * 30 + i) * 5, Y - z * 258, 46 * (1 - z) + 8, 46 * (1 - z) + 8, i < 5 ? A : B, .55 * (1 - z)); } }); const g = c.createRadialGradient(X - 8, Y + 9, 3, X, Y, 32); g.addColorStop(0, '#fff3c0'); g.addColorStop(.35, '#ff9a3c'); g.addColorStop(.75, '#8a2a16'); g.addColorStop(1, '#3a1210'); c.fillStyle = g; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + t * 3, R = 30 + (i % 3) * 3; c.lineTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); } c.fill(); }
    else { const q = t - h, b = clamp(1 - q / .5, 0, 1), k = end; ultGlow(c, x, y + 4, 120, 58, '#120402', .7 * k); add(() => { ultGlow(c, x, y - 22, 80 + q * 260, 60 + q * 190, A, b); c.strokeStyle = ultCol('#ffd890', b); c.lineWidth = 12 * b + 1; c.beginPath(); c.ellipse(x, y + 4, 40 + q * 300, 19 + q * 142, 0, 0, TAU); c.stroke();
      for (let i = 0; i < 20; i++) { const a = i * 2.4, R = 14 + r() * 88, z = (t * 1.7 + r()) % 1, H = 40 + r() * 34, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R * .46; ultGlow(c, X + Math.sin(t * 9 + i) * 4, Y - z * H, 17 * (1 - z) + 3, 25 * (1 - z) + 4, z < .35 ? A : B, .75 * k * (1 - z)); } }); }
  }
  if (e.s === 3) { // închisoare de gheață
    const h = u.h[1], k = clamp(t / .3, 0, 1), up = 1 - (1 - k) ** 3; ultGlow(c, x, y + 4, 140, 66, B, .5 * end); if (t < h) { ell(c, x, y + 6, 104 * up, 46 * up, 'rgba(214,244,252,.55)'); const L = []; for (let i = 0; i < 15; i++) { const a = i * TAU / 15 + r() * .3, R = 58 + r() * 34; L.push([x + Math.cos(a) * R, y + 6 + Math.sin(a) * R * .46, 9 + r() * 9, (46 + r() * 74) * up, Math.cos(a) * 20]); } L.sort((a, b) => a[1] - b[1]); for (const [X, Y, w, H, z] of L) { c.globalAlpha = .84; ultPeak(c, X, Y, w, H, z, '#d9f6fd', '#6fbfdc'); c.globalAlpha = .9; line(c, [[X - w * .3, Y - 4], [X + z * .84, Y - H * .84]], '#ffffff', 1.4); } c.globalAlpha = 1; add(() => ultGlow(c, x, y - 40, 92, 110, B, .28 + .06 * Math.sin(t * 6))); }
    else { const q = (t - h) / (e.m - h); for (let i = 0; i < 26; i++) { const a = r() * TAU, R = 40 + r() * 190 * q, H = 60 * r() + 110 * q - 190 * q * q, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R * .5 - H, w = 4 + r() * 8; c.globalAlpha = 1 - q; poly(c, [[X, Y - w], [X + w * .7, Y + w * .3], [X - w * .5, Y + w * .8]], i % 2 ? '#eafaff' : '#8fd6ee'); } add(() => ultGlow(c, x, y - 20, 160, 110, A, (1 - q) * .8)); }
  }
  if (e.s === 4) { // opt săbii de lumină se rotesc și cad pe rând
    add(() => ultGlow(c, x, y + 4, 140, 66, B, .5 * end)); u.h.forEach((h, i) => { const a = i * TAU / 8 + Math.min(t, h) * 1.6, q = clamp((t - h + .13) / .13, 0, 1), f = clamp((t - h) / .4, 0, 1), k = clamp(t * 4 - i * .1, 0, 1) * (1 - f); if (k <= 0) return; const R = 104 * (1 - q) + 20 * q, X = x + Math.cos(a) * R, Y = y - 150 * (1 - q * q) - 6 + Math.sin(a) * R * .46; c.save(); c.translate(X, Y); c.rotate(-Math.cos(a) * .5 * (1 - q)); c.globalAlpha = k; add(() => ultGlow(c, 0, -34, 24, 62, B, .8 * k)); poly(c, [[-6, -62], [0, 6], [0, -66]], '#f7f0ff'); poly(c, [[6, -62], [0, 6], [0, -66]], '#b79aea'); box(c, -14, -68, 28, 5, 2, '#e0b84a'); box(c, -2.5, -86, 5, 18, 2, '#5a3a86'); ell(c, 0, -89, 4.4, 4.4, '#ffd75a'); c.restore(); if (f > 0) add(() => { c.globalAlpha = 1 - f; line(c, [[x - 60 * Math.cos(a), y - 20 - 50 * Math.sin(a)], [x + 60 * Math.cos(a), y - 20 + 50 * Math.sin(a)]], '#efe2ff', 7 * (1 - f) + 1); }); });
  }
  if (e.s === 5) { // țepi de stâncă, din mijloc spre margine
    ultGlow(c, x, y + 6, 150, 72, '#1a0e06', .6 * end); const L = []; u.h.forEach((h, j) => { const n = [5, 9, 13][j]; for (let i = 0; i < n; i++) { const a = i * TAU / n + j * .4 + r() * .3, R = [22, 62, 104][j] + r() * 12, k = clamp((t - h) / .14, 0, 1), H = (92 - j * 14 + r() * 30) * (1 - (1 - k) ** 2) * end; L.push([x + Math.cos(a) * R, y + 6 + Math.sin(a) * R * .48, 11 + r() * 7, H, Math.cos(a) * 24, k]); } }); L.sort((a, b) => a[1] - b[1]); for (const [X, Y, w, H, z, k] of L) if (H > 1) { ell(c, X, Y + 2, w * 1.5, w * .6, 'rgba(20,10,4,.55)'); ultPeak(c, X, Y, w, H, z, '#c8ab7e', '#6e5236'); line(c, [[X - w * .35, Y - 5], [X + z * .8, Y - H * .8]], 'rgba(255,238,200,.7)', 1.5); if (k < 1) ultGlow(c, X, Y, 26, 16, '#e8d2a8', .8); }
  }
  c.restore();
}
// semnul puterii: o piatră rotundă care luminează
function powIcon(c, s, R) {
  const [A, B, D] = ULTS[s].c, g = c.createRadialGradient(-R * .3, -R * .4, R * .1, 0, 0, R); g.addColorStop(0, B); g.addColorStop(.6, D); g.addColorStop(1, '#120a16'); ell(c, 0, 0, R * 1.1, R * 1.1, '#e8b840'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.save(); c.scale(R / 20, R / 20); c.lineCap = c.lineJoin = 'round';
  if (s === 0) poly(c, [[3, -15], [-9, 2], [-1, 2], [-4, 15], [9, -4], [1, -4]], A); if (s === 1) { ell(c, 0, 0, 6.5, 6.5, A); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(c, [[Math.cos(a) * 9.5, Math.sin(a) * 9.5], [Math.cos(a) * 14, Math.sin(a) * 14]], A, 2.8); } }
  if (s === 2) { for (const [o, w] of [[-3, 4], [0, 6], [3, 4]]) poly(c, [[-6 + o, 5 - w], [14, -14 + o], [-3 + o, 8]], B); ell(c, -4, 5, 8, 8, A); ell(c, -4, 5, 4.5, 4.5, '#ff9a3c'); } if (s === 3) for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a); line(c, [[-x * 14, -y * 14], [x * 14, y * 14]], A, 2.6); for (const q of [-1, 1]) for (const z of [-.6, .6]) line(c, [[q * x * 8, q * y * 8], [q * (x * 8 + Math.cos(a + z) * 5), q * (y * 8 + Math.sin(a + z) * 5)]], A, 2); }
  if (s === 4) for (const q of [-1, 1]) { c.save(); c.rotate(q * .75); poly(c, [[-2.6, 5], [-2.6, -12], [0, -16], [2.6, -12], [2.6, 5]], A); line(c, [[-6, 6], [6, 6]], '#ffd75a', 2.6); line(c, [[0, 7], [0, 13]], B, 3); c.restore(); } if (s === 5) for (const [x, h, w] of [[-8, 13, 5], [8, 15, 5], [0, 24, 6]]) ultPeak(c, x, 10, w, h, 0, A, B); c.restore();
}
// cufărul puterii: piatră albă, aur și o nestemată în culoarea puterii
function powChestArt(c, o, b) {
  const s = ultOf(G.mi), [A, B, D] = ULTS[s].c, { x, y } = o; if (!o.open) for (let i = 0; i < 4; i++) ell(c, x, y - 12, 48 - i * 9, 48 - i * 9, ultCol(B, .12)); ell(c, x, y + 17, 34, 9, 'rgba(0,0,0,.36)'); box(c, x - 31, y + 8, 62, 10, 3, '#8f8794'); box(c, x - 27, y - 10, 54, 22, 3, '#e6dfd2');
  if (o.open) { box(c, x - 27, y - 33, 54, 17, 7, '#bdb4a6'); box(c, x - 24, y - 16, 48, 9, 1, D); ell(c, x, y - 12, 20, 4, B); box(c, x - 27, y - 34, 54, 4, 1, '#e8b840'); } else { box(c, x - 28, y - 28, 56, 20, 10, '#f4eee2'); box(c, x - 28, y - 12, 56, 4, 1, '#e8b840'); }
  for (const q of [-24, 18]) box(c, x + q, y - (o.open ? 9 : 27), 6, o.open ? 21 : 39, 1, '#e8b840'); box(c, x - 27, y + 8, 54, 4, 1, '#c9912c'); ell(c, x, y - 3, 8.5, 8.5, '#e8b840'); ell(c, x, y - 3, 6, 6, D); ell(c, x - 1, y - 4, 4, 4, B); ell(c, x - 2, y - 5.4, 1.5, 1.5, '#fff');
  if (!o.open) { c.save(); c.translate(x, y - 54 + b); powIcon(c, s, 15); c.restore(); }
}
// la deschidere puterea se ridică din cufăr și intră în erou
function giftArt(c, e) {
  const s = ultOf(G.mi), t = 1 - e.l / e.m, p = G.me, q = clamp((t - .6) / .4, 0, 1) ** 2, x = e.x + (p.x - e.x) * q, y = e.y - 30 - 58 * Math.sin(Math.min(1, t / .5) * Math.PI / 2) * (1 - q) + (p.y + 10 - e.y) * q; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + t * 3, L = 74 * (1 - q); c.globalAlpha = .35 * (1 - q); poly(c, [[x, y], [x + Math.cos(a - .1) * L, y + Math.sin(a - .1) * L], [x + Math.cos(a + .1) * L, y + Math.sin(a + .1) * L]], ULTS[s].c[1]); } c.globalAlpha = 1; ultGlow(c, x, y, 58, 58, ULTS[s].c[1], .8 * (1 - q * .5)); c.restore(); c.save(); c.translate(x, y); powIcon(c, s, 21 * (1 - q * .7)); c.restore();
}

/* ---------- butonul ---------- */
const powUser = () => duo() ? G.ps.find(p => !p.down && !(p.bp > 0)) || G.ps[0] : G.me; // în doi pe același ecran, butonul e al amândurora
function powPress() { if (mode !== 'play' || BAG.up || MAP.up || !G.pow) return; const p = powUser(); if (p.down || p.ride) return; if (guest()) { if (!(p.bp > 0)) { NET.nb = (NET.nb || 0) + 1; NET.acc = 9; } } else as(p, ult); }
function powHud() {
  const b = $('pu'), on = !!G.pow; if (b.hidden === on) b.hidden = !on; if ($('kult').hidden === on) $('kult').hidden = !on; if (!on) return; const s = ultOf(G.mi), h = clamp((powUser().bp || 0) / ULTCD, 0, 1) * 100 + '%';
  if (b.sig !== s) { b.sig = s; const c = b.querySelector('canvas').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 144, 144); c.translate(72, 72); powIcon(c, s, 62); b.setAttribute('aria-label', ULTS[s].n); $('kultn').textContent = ULTS[s].n.toLowerCase(); } b.querySelector('i').style.height = h; $('ku').style.width = h; const hot = !!G.boss && h === '0%'; if (b.hot !== hot) { b.hot = hot; b.classList.toggle('hot', hot); }
}
