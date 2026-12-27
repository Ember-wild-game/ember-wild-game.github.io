// Ghiozdanul: fiecare erou are al lui. Fața se deschide ca o copertă de carte; în stânga vindecarea, în dreapta lupta.
// Conținutul e o listă de numere (0-9), în ordinea din ITEMS; primele 4 și trusa medicală (ultima) sunt pentru vindecare.
const ITEMS = [
  { name: 'Bandage', text: 'Restores 25% health', w: 5 }, { name: 'Healing potion', text: 'Restores 60% health', w: 3 }, { name: 'Warm stew', text: 'Heals 50% over 10 s', w: 3 }, { name: 'Phoenix feather', text: 'Saves you when you fall', w: 1 },
  { name: 'Fire bomb', text: 'Hits nearest enemy', w: 4 }, { name: 'Whetstone', text: '+50% attack for 15 s', w: 3 }, { name: 'Iron tonic', text: 'Half damage for 15 s', w: 3 }, { name: 'Storm scroll', text: 'Lightning on 6 enemies', w: 2 },
  { name: 'Medkit', text: 'Restores full health', w: 0 }, // doar din magazin
];
const BAGMAX = 9, KIT = [2, 1, 0, 0, 1, 1, 0, 0];
const bagIn = v => { const a = Array.isArray(v) ? v : [...String(v ?? '')]; return ITEMS.map((_, i) => clamp(Math.floor(+a[i]) || 0, 0, BAGMAX)); };
// rucsacul salvat al unui erou de pe acest ecran; la fiecare hartă există măcar un bandaj
function bagFor(hero) { const id = HEROES[hero].id, B = save.bags = save.bags && typeof save.bags === 'object' ? save.bags : {}, b = B[id] = bagIn(B[id] || KIT); b[0] = Math.max(1, b[0]); return b; }
const local = p => !p.peer || p.peer === NET.me;
function bagOf(o) { if (local(o)) return bagFor(o.hero); const b = bagIn(NET.peers.find(q => q.peer === o.peer)?.presence.b); b[0] = Math.max(1, b[0]); return b; }
const keepBag = p => { if (local(p)) { save.bags[p.h.id] = p.bag; store(); } };
function randomItem() { let n = Math.random() * ITEMS.reduce((s, t) => s + t.w, 0); return Math.max(0, ITEMS.findIndex(t => (n -= t.w) < 0)); }
const dropItem = (x, y) => ({ k: 'item', it: randomItem(), x, y, vx: Math.random() * 120 - 60, vy: 90, t: 0 });

/* ---------- folosirea ---------- */
// de ce nu se poate folosi acum un obiect ('' = se poate)
function blocked(p, i) {
  if (!p.bag[i]) return 'Empty'; if (i === 3) return 'Automatic'; if ((i < 3 || i === MEDKIT) && p.hp >= p.max) return 'Full health';
  if (i === 2 && p.regen > 0 || i === 5 && p.sharp > 0 || i === 6 && p.iron > 0) return 'Active';
  if ((i === 4 || i === 7) && !as(p, () => near(400))) return 'No enemy near'; return '';
}
function useItem(p, i) {
  if (i === 20) return toggleLamp(p); if (!ITEMS[i] || p.down || blocked(p, i)) return; p.bag[i]--; keepBag(p);
  as(p, () => {
    if (i < 2 || i === MEDKIT) { const v = Math.min(p.max - p.hp, Math.round(p.max * [.25, .6][i] || p.max)); p.hp += v; num(p.x, p.y, '+' + Math.ceil(v), '#9be36a'); bits(p.x, p.y, '#9be36a', 14); SFX.heal(); }
    if (i === 2) { p.regen = 10; SFX.heal(); } if (i === 5) { p.sharp = 15; SFX.power(); } if (i === 6) { p.iron = 15; SFX.power(); }
    if (i === 4) { const f = near(400); addFx({ k: 'meteor', x: f.x, y: f.y, l: .5, m: .5, mul: 3 }); SFX.shoot(); }
    if (i === 7) { SFX.power(); SPECIAL.bolts(p); }
  });
}
// pana de phoenix: true dacă l-a salvat pe jucător
function feather(p) { if (!p.bag[3]) return false; p.bag[3]--; p.hp = Math.round(p.max * .5); p.inv = 2.5; keepBag(p); bits(p.x, p.y, '#ff9a3c', 40, 240); num(p.x, p.y, '+' + p.hp, '#ffcf4a'); SFX.apple(); say('The phoenix feather saved you', 2.5); return true; }
function takeItem(p, it) { if (p.bag[it] >= BAGMAX) return false; p.bag[it]++; keepBag(p); SFX.coin(); if (local(p)) say(`${ITEMS[it].name} added to the backpack`, 1.8); return true; }

/* ---------- desene ---------- */
const LEATHER = ['#a5622f', '#8a4f28', '#6b3a1d'];
HEROES.forEach(h => { h.look.bag = h.look.trim || '#e0a93a'; });
// iconița de pe buton
function bagIcon(c, o) { box(c, -9, -39, 18, 6, 3, '#e6d3a8'); box(c, -10.5, -34, 21, 21, 6, LEATHER[1]); box(c, -7, -24, 14, 9, 3, LEATHER[0]); box(c, -10.5, -35, 21, 11, 6, o.bag); box(c, -1.8, -27, 3.6, 5.5, 1, '#ffe9b0'); }

/* ---------- materiale realiste: textură, lumină din stânga-sus, umbre ---------- */
const TEX = {}, tone2 = (col, l) => shift(col, 0, l), px = (n, f) => { const cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), d = c.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = clamp(f(x, y), 0, 255), i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); return cv; };
// relief gri (128 = neutru), repetabil; se pune peste culoare cu „overlay”
function texture(k) {
  if (TEX[k]) return TEX[k]; const n = 256, r = rng(k === 'leather' ? 11 : 23), h = new Float32Array(n * n), at = (x, y) => h[(y & 255) * n + (x & 255)];
  if (k === 'leather') { const g = 28, q = n / g, P = Array.from({ length: g * g }, () => [r(), r()]); // boabele pielii: celule cu șanțuri între ele
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / q, Y = y / q, a = X | 0, e = Y | 0; let A = 9, B = 9; for (let v = e - 1; v < e + 2; v++) for (let u = a - 1; u < a + 2; u++) { const p = P[(v + g) % g * g + (u + g) % g], d = Math.hypot(u + p[0] - X, v + p[1] - Y); if (d < A) { B = A; A = d; } else if (d < B) B = d; } h[y * n + x] = Math.min(1, (B - A) * 2.6) + r() * .12; }
    return TEX[k] = px(n, (x, y) => 112 + (at(x + 1, y + 1) - at(x - 1, y - 1)) * 62 + at(x, y) * 20); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / 8, v = y / 8, su = Math.sin(Math.PI * (u % 1)), sv = Math.sin(Math.PI * (v % 1)); h[y * n + x] = ((u | 0) + (v | 0)) % 2 ? sv * (.55 + .45 * su) : su * (.55 + .45 * sv); } // pânză țesută
  return TEX[k] = px(n, (x, y) => 84 + at(x, y) * 78 + (at(x + 1, y + 1) - at(x - 1, y - 1)) * 26 + r() * 20);
}
// umple forma „path” cu un material
function skin(c, path, col, k = 'leather', z = .5, amt = 1) {
  c.save(); c.beginPath(); path(c); c.fillStyle = col; c.fill(); c.shadowColor = 'transparent'; c.clip(); const p = c.createPattern(texture(k), 'repeat'); p.setTransform(new DOMMatrix().scale(z)); c.globalCompositeOperation = 'overlay'; c.globalAlpha = amt; c.fillStyle = p; c.beginPath(); path(c); c.fill(); c.restore();
}
const drop = (c, blur, y, a = .55) => { const q = c.getTransform().a; c.shadowColor = `rgba(10,3,2,${a})`; c.shadowBlur = blur * q; c.shadowOffsetY = y * q; c.shadowOffsetX = y * q * .35; }, flat = c => { c.shadowColor = 'transparent'; };
const lin = (c, x, y, X, Y, S) => { const g = c.createLinearGradient(x, y, X, Y); S.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (S.length - 1), s)); return g; };
const paint = (c, path, f) => { c.beginPath(); path(c); c.fillStyle = f; c.fill(); };
const rr = (x, y, w, h, r) => c => c.roundRect(x, y, w, h, r), oval = (x, y, a, b, t = 0) => c => c.ellipse(x, y, a, b, t, 0, TAU), shape = P => c => { P.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); };
// sferă luminată; g = cât de lucioasă e
function ball(c, x, y, a, b, col, g = .5) { const q = c.createRadialGradient(x - a * .35, y - b * .4, a * .05, x, y, Math.max(a, b) * 1.08); q.addColorStop(0, tone2(col, 1.45)); q.addColorStop(.45, col); q.addColorStop(1, tone2(col, .38)); paint(c, oval(x, y, a, b), q); if (g) { c.save(); c.globalAlpha *= g; const s = c.createRadialGradient(x - a * .4, y - b * .48, 0, x - a * .4, y - b * .48, a * .36); s.addColorStop(0, '#fff'); s.addColorStop(1, '#fff0'); paint(c, oval(x - a * .4, y - b * .48, a * .36, b * .3), s); c.restore(); } }
// cilindru vertical luminat din stânga
const tube = (c, x, y, w, h, r, col) => paint(c, rr(x, y, w, h, r), lin(c, x, 0, x + w, 0, [[0, tone2(col, .55)], [.28, tone2(col, 1.28)], [.55, col], [1, tone2(col, .38)]]));
const METAL = { brass: ['#7a5218', '#f7e2a0', '#c9973c', '#8a5e1e', '#e8c46a', '#6a4512'], steel: ['#4a525a', '#f2f7fa', '#a8b4be', '#5c6670', '#cdd7de', '#3c444c'] };
const metal = (c, x, y, X, Y, k = 'brass') => lin(c, x, y, X, Y, METAL[k]);
// puncte la distanțe egale pe un traseu: [x, y, unghi]
function along(P, step) { const O = []; let left = step / 2; for (let i = 1; i < P.length; i++) { const [x, y] = P[i - 1], [X, Y] = P[i], d = Math.hypot(X - x, Y - y), a = Math.atan2(Y - y, X - x); let t = left; for (; t <= d; t += step) O.push([x + (X - x) * t / d, y + (Y - y) * t / d, a]); left = t - d; } return O; }
const arc = (x, y, r, a, b) => Array.from({ length: 9 }, (_, i) => [x + Math.cos(a + (b - a) * i / 8) * r, y + Math.sin(a + (b - a) * i / 8) * r]);
const quad = (x, y, X, Y, a, b) => Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t; return [u * u * x + 2 * u * t * X + t * t * a, u * u * y + 2 * u * t * Y + t * t * b]; });
// cusătură: gaură, umbră, ață răsucită cu luciu
function stitch(c, P, z = 1, col = '#e2c58c') { for (const [x, y, a] of along(P, 6.2 * z)) { c.save(); c.translate(x, y); c.rotate(a + .12); line(c, [[-2.3 * z, .7 * z], [2.3 * z, .7 * z]], 'rgba(18,6,2,.75)', 2 * z); line(c, [[-1.9 * z, 0], [1.9 * z, 0]], tone2(col, .72), 1.5 * z); line(c, [[-1.5 * z, -.3 * z], [1.4 * z, -.3 * z]], col, .7 * z); c.restore(); } }
function rivet(c, x, y, r) { c.save(); drop(c, r, r * .4); paint(c, oval(x, y, r, r), '#5a3a10'); c.restore(); paint(c, oval(x, y, r, r), metal(c, x - r, y - r, x + r, y + r)); ball(c, x, y, r * .66, r * .66, '#c9973c', .9); }

/* ---------- obiectele: desenate o dată la rezoluție mare, apoi folosite ca imagini ---------- */
const ART = [
  c => { // rolă de bandaj
    drop(c, 1, .6); tube(c, -10.5, -5, 21, 15, 3, '#e9dfcb'); flat(c); paint(c, oval(0, 10, 10.5, 3.6), lin(c, -10, 0, 10, 0, ['#8a8068', '#efe6d2', '#c9bea4', '#6a604c'])); for (let i = 0; i < 9; i++) line(c, [[-10, -2 + i * 1.6], [0, .6 + i * 1.6], [10, -2 + i * 1.6]], 'rgba(90,76,52,.16)', .45); paint(c, oval(0, -5, 10.5, 3.8), '#d8ccb2'); c.lineWidth = .7; for (let r = 9.6; r > 1; r -= 1.5) { c.strokeStyle = r % 3 > 1.5 ? '#8f8468' : '#fbf5e6'; c.beginPath(); c.ellipse(0, -5, r, r * .36, 0, 0, TAU); c.stroke(); } paint(c, oval(0, -5, 1.6, .7), '#4a4232');
    paint(c, c => { c.moveTo(6, -3); c.quadraticCurveTo(14, 0, 13, 9); c.lineTo(8, 11); c.quadraticCurveTo(10, 3, 5, -1); }, lin(c, 5, 0, 14, 8, ['#fffaf0', '#d8ccb2', '#a89c80'])); c.globalAlpha = .9; paint(c, rr(-5.3, 1.2, 7.6, 2.3, .4), '#b3202c'); paint(c, rr(-2.65, -1.4, 2.3, 7.5, .4), '#b3202c'); c.globalAlpha = 1; },
  c => { // poțiune în sticlă
    drop(c, 1.2, .7); paint(c, oval(0, 4.5, 10.3, 9.8), 'rgba(190,215,220,.5)'); flat(c); c.save(); c.beginPath(); c.ellipse(0, 4.5, 8.9, 8.5, 0, 0, TAU); c.clip(); const g = c.createRadialGradient(3, 9, 1, 0, 4, 11); g.addColorStop(0, '#ff6a58'); g.addColorStop(.45, '#c4142a'); g.addColorStop(1, '#4a0412'); paint(c, rr(-10, 0, 20, 15, 0), g); paint(c, oval(0, 0, 8.4, 1.7), '#e8485a'); c.restore(); for (const [x, y, r] of [[3, 5, .8], [-2, 8, 1], [4.5, 8.5, .6], [0, 3, .6]]) { ball(c, x, y, r, r, '#f0808a', .8); }
    paint(c, rr(-3.2, -10, 6.4, 6.5, 1), lin(c, -3, 0, 3, 0, ['#8fa6ac', '#f2fbff', '#a8bcc2', '#5f757c'])); paint(c, rr(-4.2, -10.6, 8.4, 2, 1), lin(c, -4, 0, 4, 0, ['#7f969c', '#fff', '#8fa6ac'])); tube(c, -2.9, -15, 5.8, 5, 1, '#b98a58'); for (const [x, y] of [[-1, -13.5], [1.2, -12], [.3, -14.2], [-1.6, -11.8]]) paint(c, oval(x, y, .4, .3), '#6a4522'); line(c, [[-3.4, -5], [3.4, -5]], '#c9a868', 1.1);
    c.globalAlpha = .8; curve(c, [-7.4, 7, -8.6, 0, -4.6, -3], '#fff', 1.3); c.globalAlpha = .35; curve(c, [5, 11.5, 9, 8, 8.2, 3], '#ffd0d0', 1); c.globalAlpha = 1; },
  c => { // tocană în castron de lemn
    c.save(); c.filter = 'blur(1px)'; c.globalAlpha = .5; for (const x of [-5, 0, 5]) curve(c, [x, -4, x + 4, -9, x - 1, -14], '#fff', 1.7); c.restore(); drop(c, 1.2, .8); paint(c, c => { c.moveTo(-14, -1); c.bezierCurveTo(-13, 9, -7, 13, 0, 13); c.bezierCurveTo(7, 13, 13, 9, 14, -1); }, lin(c, -14, 0, 14, 6, ['#6a3c1c', '#b87a44', '#8a5228', '#3a1c0c'])); flat(c); for (let i = 0; i < 4; i++) curve(c, [-12 + i, 2.5 + i * 2.5, 0, 6 + i * 2.6, 12 - i, 2.5 + i * 2.5], 'rgba(50,22,8,.32)', .5);
    paint(c, oval(0, -1, 14, 4.8), lin(c, -14, 0, 14, 0, ['#d09a60', '#8a5228', '#c08a50'])); paint(c, oval(0, -.7, 12.2, 3.8), '#4a1c08'); paint(c, oval(0, -.2, 11.6, 3.2), lin(c, -10, -3, 10, 3, ['#d8702a', '#a8441a', '#7a2c10'])); for (const [x, y, r, k] of [[-6, -.6, 2.2, '#e08a2a'], [-1, .6, 2.4, '#8a4a28'], [4, -.8, 2, '#e08a2a'], [7, .4, 1.6, '#c8b068'], [-3, -1.6, 1.4, '#5f8a34'], [1.6, -1.8, 1.2, '#5f8a34']]) ball(c, x, y, r, r * .62, k, .5); },
  c => { // pană de phoenix
    c.rotate(.55); const g = c.createRadialGradient(0, -2, 1, 0, -2, 15); g.addColorStop(0, 'rgba(255,170,50,.5)'); g.addColorStop(1, 'rgba(255,120,20,0)'); paint(c, oval(0, -2, 15, 15), g); for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const t = i / 43, y = 9 - t * 23, w = Math.sin(Math.PI * Math.min(1, .12 + t * .9)) * 7.2 * (i % 11 === 5 ? .7 : 1), k = t < .3 ? '#8a1408' : t < .55 ? '#d8380c' : t < .8 ? '#f5861c' : '#ffd04a'; curve(c, [0, y, s * w * .6, y - 1.6, s * w, y - 5], tone2(k, s < 0 ? 1.12 : .82), .85); } line(c, [[0, 15], [0, 0], [.3, -14]], '#5a2408', 1.3); line(c, [[-.3, 14], [-.3, 0], [0, -12]], '#ffe0a0', .5); },
  c => { // bombă de fier
    drop(c, 1.4, .8); ball(c, -1, 3, 10.8, 10.8, '#34343c', .75); flat(c); c.globalAlpha = .25; curve(c, [-9, 8, -1, 16, 8, 8], '#9ab0c8', 1.1); c.globalAlpha = 1; c.save(); c.translate(4.2, -7); c.rotate(.5); paint(c, rr(-3.6, -2.6, 7.2, 5, 1), lin(c, -3.6, 0, 3.6, 0, ['#23232a', '#8a8a98', '#3c3c46', '#141418'])); c.restore(); curve(c, [5.6, -9.5, 7, -14, 11, -12.4], '#4a3216', 2.1); curve(c, [5.6, -9.7, 7, -14.2, 11, -12.6], '#c9a46a', 1.1);
    const g = c.createRadialGradient(11, -12, .2, 11, -12, 5.5); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe27a'); g.addColorStop(.55, 'rgba(255,120,20,.75)'); g.addColorStop(1, 'rgba(255,80,0,0)'); paint(c, oval(11, -12, 5.5, 5.5), g); for (let i = 0; i < 7; i++) { const a = i * .9 + .3; line(c, [[11 + Math.cos(a) * 2, -12 + Math.sin(a) * 2], [11 + Math.cos(a) * 4.4, -12 + Math.sin(a) * 4.4]], '#ffd860', .45); } },
  c => { // piatră de ascuțit și cuțit
    const r = rng(5); drop(c, 1.2, .8); paint(c, shape([[-14, 5], [-8, 0], [14, 0], [9, 5]]), lin(c, -14, 0, 14, 4, ['#b8b4ac', '#8f8c86', '#a29e96'])); paint(c, shape([[-14, 5], [9, 5], [9, 12.5], [-14, 12.5]]), lin(c, 0, 5, 0, 12.5, ['#7c7972', '#4c4a46'])); flat(c); paint(c, shape([[9, 5], [14, 0], [14, 7], [9, 12.5]]), '#3a3835'); for (let i = 0; i < 130; i++) { const x = -13 + r() * 22, y = 5.5 + r() * 6.5; paint(c, oval(x, y, .3 + r() * .35, .3), r() < .5 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.35)'); }
    c.save(); c.translate(-6, 1); c.rotate(-.62); drop(c, 1, .7); paint(c, c => { c.moveTo(0, -1.8); c.lineTo(15, -2); c.quadraticCurveTo(20, -1, 22, 2); c.lineTo(0, 2); }, lin(c, 0, -2, 0, 2.2, ['#6a747c', '#cfd8de', '#ffffff', '#9aa6ae'])); flat(c); line(c, [[1, .8], [19, 1.1]], 'rgba(60,70,80,.45)', .35); paint(c, rr(-1.2, -2.6, 1.8, 5.2, .5), metal(c, 0, -2.6, 0, 2.6)); paint(c, rr(-8, -2.1, 7, 4.2, 1.4), lin(c, 0, -2, 0, 2, ['#a86a3a', '#6a3a1a', '#2e1608'])); for (const x of [-6, -3]) paint(c, oval(x, 0, .6, .6), '#e8c46a'); c.restore(); },
  c => { // tonic de fier: ploscă de oțel
    drop(c, 1.3, .8); paint(c, c => { c.moveTo(-9, -4); c.quadraticCurveTo(-9, -8, -4, -8.5); c.lineTo(4, -8.5); c.quadraticCurveTo(9, -8, 9, -4); c.lineTo(9.6, 10); c.quadraticCurveTo(9, 13.5, 5, 13.5); c.lineTo(-5, 13.5); c.quadraticCurveTo(-9, 13.5, -9.6, 10); }, lin(c, -9.6, 0, 9.6, 0, [[0, '#3c444c'], [.14, '#aeb9c2'], [.3, '#f6fafc'], [.46, '#9aa6b0'], [.74, '#59636c'], [.9, '#aab6be'], [1, '#30373d']])); flat(c); paint(c, rr(-3.4, -12, 6.8, 4, .6), metal(c, -3.4, 0, 3.4, 0, 'steel')); paint(c, rr(-4.2, -15, 8.4, 4, 1), metal(c, -4.2, 0, 4.2, 0)); for (let i = 0; i < 8; i++) line(c, [[-3.6 + i, -14.4], [-3.6 + i, -11.6]], 'rgba(60,30,0,.4)', .3);
    const S = c => { c.moveTo(-4.8, -3.4); c.quadraticCurveTo(0, -3.4, 0, -5); c.quadraticCurveTo(0, -3.4, 4.8, -3.4); c.quadraticCurveTo(5, 5, 0, 8.4); c.quadraticCurveTo(-5, 5, -4.8, -3.4); }; paint(c, S, lin(c, -5, -4, 5, 8, ['#4c565e', '#8a96a0', '#dfe7ec'])); c.lineWidth = .7; c.strokeStyle = '#eef4f7'; c.beginPath(); S(c); c.stroke(); line(c, [[0, -3], [0, 6.6]], '#3c454c', .8); line(c, [[-3.6, .4], [3.6, .4]], '#3c454c', .8); for (const y of [-6, 11]) line(c, [[-8.6, y], [8.6, y]], 'rgba(20,28,34,.35)', .5); },
  c => { // pergament cu sigiliu
    c.rotate(-.08); drop(c, 1.3, .8); paint(c, rr(-10, -10, 20, 20, 0), lin(c, -10, -10, 10, 10, ['#f3e3ba', '#e2cb94', '#c8a868'])); flat(c); const r = rng(9); for (let i = 0; i < 26; i++) { c.globalAlpha = .12; paint(c, oval(-9 + r() * 18, -9 + r() * 18, r() * 2.4, r() * 1.4), '#7a4a18'); } c.globalAlpha = 1; for (let i = 0; i < 4; i++) line(c, [[-7.5, -4.8 + i * 2.6], [-3 + (i % 2) * 1.6, -4.8 + i * 2.6]], 'rgba(60,32,12,.6)', .55); paint(c, shape([[4, -7], [-1.6, 1], [2, .8], [.4, 7], [7, -1.6], [3.4, -1.4]]), '#1d5a86'); for (const y of [-12.6, 8.8]) { drop(c, .8, .5); paint(c, rr(-13, y, 26, 5, 2.5), lin(c, 0, y, 0, y + 5, ['#c8a868', '#fff2cc', '#d8bc80', '#7a5a2a'])); flat(c); for (const x of [-13, 13]) { ball(c, x, y + 2.5, 1.9, 2.6, '#7a4522', .5); } } ball(c, -5, 6.4, 2.7, 2.6, '#a8182a', .7); paint(c, oval(-5, 6.4, 1.3, 1.2), 'rgba(70,0,10,.45)'); },
  c => { // trusă medicală: cutie roșie cu cruce albă
    drop(c, 1.4, .8); c.lineWidth = 2.6; c.strokeStyle = '#4a3a30'; c.beginPath(); c.roundRect(-5.5, -13.5, 11, 9, 3); c.stroke(); paint(c, rr(-14.5, -8, 29, 20.5, 3.6), lin(c, -14, -8, 14, 12, ['#f0525a', '#c4202c', '#6e0c16'])); flat(c); paint(c, rr(-14.5, -8, 29, 6, 3), lin(c, 0, -8, 0, -2, ['rgba(255,230,220,.5)', 'rgba(255,255,255,0)'])); line(c, [[-14.3, -1.2], [14.3, -1.2]], 'rgba(50,0,6,.65)', .9); paint(c, oval(0, 3, 7.6, 7.6), '#fffaf0'); paint(c, rr(-1.7, -2, 3.4, 10, .6), '#c8202c'); paint(c, rr(-5, 1.3, 10, 3.4, .6), '#c8202c'); for (const x of [-10.6, 10.6]) paint(c, rr(x - 1.7, -3.2, 3.4, 4.4, .8), metal(c, x - 2, -3, x + 2, 1.4, 'steel')); },
];
function drawItem(c, i) { let s = ART[i].cv; if (!s) { s = ART[i].cv = document.createElement('canvas'); s.width = s.height = 252; const q = s.getContext('2d'); q.scale(7, 7); q.translate(18, 18); ART[i](q); } c.imageSmoothingQuality = 'high'; c.drawImage(s, -18, -18, 36, 36); }

/* ---------- ghiozdanul ---------- */
// fața: piele cu bob, clapă, curele cu catarame de alamă, ecuson cu eroul
// pe telefonul ținut drept coperta e înaltă, iar închisă se vede turtită; de aceea e desenată alungit
function drawCover(cv, look) {
  const [c, w, h] = fit(cv), z = w / 100, k = h > w * 2 ? .47 : 1; c.clearRect(0, 0, w, h); c.scale(z, z / k); const H = h / z * k, F = H * .34, D = F + H * .27, R = [4, 11, 11, 4], tz = .24, body = rr(0, 0, 100, H, R), flap = c => { c.moveTo(2, 9); c.quadraticCurveTo(2, 2, 9, 2); c.lineTo(91, 2); c.quadraticCurveTo(98, 2, 98, 9); c.lineTo(98, F); c.quadraticCurveTo(50, D, 2, F); };
  skin(c, body, '#6e3d1e', 'leather', tz); c.save(); c.beginPath(); body(c); c.clip(); paint(c, rr(0, 0, 100, H, 0), lin(c, 0, 0, 100, H, ['rgba(255,220,170,.22)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.5)'])); for (const [q, a] of [[7, .45], [4, .35], [1.6, .5]]) { c.strokeStyle = `rgba(16,5,1,${a})`; c.lineWidth = q; c.beginPath(); body(c); c.stroke(); } c.restore();
  // buzunarul din față, umflat
  const P = rr(12, H * .56, 76, H * .36, [4, 4, 11, 11]); c.save(); drop(c, 4, 2.2, .75); paint(c, P, '#5a3015'); c.restore(); skin(c, P, '#8a4e27', 'leather', tz); const g = c.createRadialGradient(42, H * .7, 4, 50, H * .74, 50); g.addColorStop(0, 'rgba(255,214,160,.34)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(12,3,0,.62)'); paint(c, P, g); stitch(c, [[15, H * .58], [15, H * .92 - 11], ...arc(23, H * .92 - 11, 8, Math.PI, Math.PI / 2), ...arc(77, H * .92 - 11, 8, Math.PI / 2, 0), [85, H * .58]], .42);
  // clapa
  c.save(); drop(c, 5, 3, .8); paint(c, flap, '#4a2814'); c.restore(); const col = tone2(look.bag, .74); skin(c, flap, col, 'leather', tz); paint(c, flap, lin(c, 0, 0, 60, D, ['rgba(255,240,215,.3)', 'rgba(0,0,0,0)', 'rgba(20,6,0,.48)'])); c.save(); c.beginPath(); flap(c); c.clip(); c.lineWidth = 3.4; c.strokeStyle = 'rgba(25,8,2,.5)'; c.beginPath(); flap(c); c.stroke(); c.lineWidth = .8; c.strokeStyle = 'rgba(255,235,200,.35)'; c.stroke(); c.restore(); stitch(c, [[5.5, 8], [5.5, F - 2], ...quad(5.5, F - 2, 50, D - 6, 94.5, F - 2), [94.5, 8]], .42, '#f0dcae');
  // curele și catarame
  for (const x of [22, 78]) { const Y = H * .6; c.save(); drop(c, 2.4, 1.2, .7); paint(c, rr(x - 5, 1, 10, Y + 14, [0, 0, 5, 5]), '#2e1609'); c.restore(); skin(c, rr(x - 5, 1, 10, Y + 14, [0, 0, 5, 5]), '#4e2a14', 'leather', tz * .8); paint(c, rr(x - 5, 1, 10, Y + 14, [0, 0, 5, 5]), lin(c, x - 5, 0, x + 5, 0, ['rgba(0,0,0,.5)', 'rgba(255,215,170,.24)', 'rgba(0,0,0,.02)', 'rgba(0,0,0,.5)'])); for (const s of [-3.4, 3.4]) stitch(c, [[x + s, 4], [x + s, Y - 5]], .3); for (let i = 0; i < 3; i++) paint(c, oval(x, Y + 5 + i * 3.2, .8, .8), '#120603');
    c.save(); drop(c, 1.8, 1, .8); c.lineWidth = 2.6; c.strokeStyle = metal(c, x - 8, Y - 8, x + 8, Y + 5); c.beginPath(); c.roundRect(x - 7.4, Y - 7, 14.8, 11, 2); c.stroke(); c.restore(); c.lineWidth = .5; c.strokeStyle = 'rgba(255,250,225,.75)'; c.beginPath(); c.roundRect(x - 8.1, Y - 7.7, 16.2, 12.4, 2.4); c.stroke(); line(c, [[x - 6.4, Y - 1.4], [x + 1, Y - 1.4]], '#5a3a10', 1.9); line(c, [[x - 6.4, Y - 1.8], [x + .8, Y - 1.8]], '#f0d080', .9); }
  // ecusonul
  const y = H * .24; c.save(); drop(c, 2.6, 1.3, .7); paint(c, oval(50, y, 17.6, 17.6), '#5a3a10'); c.restore(); paint(c, oval(50, y, 17.6, 17.6), metal(c, 36, y - 16, 64, y + 16)); c.save(); c.beginPath(); c.arc(50, y, 15, 0, TAU); c.fillStyle = '#a89a80'; c.fill(); c.clip(); c.save(); c.translate(47.4, y + 127); c.scale(2.3, 2.3); if (D3.on()) { D3.begin(); const q = D3.add(8, .35, 1, () => D3.man({ ...look, weapon: 'none' }, { t: 1, mv: false, atk: 0 })); D3.end(); D3.put(c, q, 0, 0); } else human(c, { ...look, weapon: 'none' }, { t: 1, mv: false, up: false, atk: 0 }); c.restore(); const s = c.createRadialGradient(48, y - 4, 7, 50, y, 16); s.addColorStop(0, 'rgba(255,240,210,.12)'); s.addColorStop(1, 'rgba(40,16,4,.62)'); paint(c, oval(50, y, 15, 15), s); c.restore();
  for (const q of [8, 92]) rivet(c, q, H - 8, 2);
}
// pozele din bagart.js; până se încarcă, rucsacul se desenează fără ele și se reface singur
const PIC = {}; let picsOk = false;
function loadPics() { const L = Object.entries(BAGPIC), S = $('bag').style; return Promise.all(L.map(([k, d]) => { const m = PIC[k] = new Image(), u = 'data:image/webp;base64,' + d; if (['tt0', 'tt1', 'hinge', 'strap', 'close'].includes(k)) S.setProperty('--' + k, `url(${u})`); m.src = u; return m.decode(); })).then(() => { picsOk = true; BAG.size = BAG.sig = ''; $('torch').sig = ''; ITEMS.forEach((_, i) => { $('it' + i).firstChild.sig = ''; }); if (BAG.up) drawBag(); }).catch(e => console.warn('bag', e)); }
// o poză întinsă la orice mărime: colțurile rămân la fel, se lungește doar mijlocul
function nine(c, m, w, h, [l, t, r, b], k, x = 0, y = 0) {
  const X = [0, l, m.width - r, m.width], Y = [0, t, m.height - b, m.height], U = [x, x + l * k, x + w - r * k, x + w], V = [y, y + t * k, y + h - b * k, y + h];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const a = X[i + 1] - X[i], d = Y[j + 1] - Y[j]; if (a > 0 && d > 0) c.drawImage(m, X[i], Y[j], a, d, U[i], V[j], U[i + 1] - U[i] + .4, V[j + 1] - V[j] + .4); }
}
// o jumătate de rucsac: pânză verde sau piele, cu rama cusută
function drawInside(cv, side) {
  const [c, w, h] = fit(cv), k = clamp(Math.min(w / 317, h / 520), .42, .9); c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; const B = rr(12 * k, 12 * k, w - 24 * k, h - 24 * k, 16 * k); if (!picsOk) return paint(c, B, side ? '#7a4a28' : '#3c3a28');
  c.save(); c.beginPath(); B(c); c.clip(); const m = PIC['in' + side], z = Math.max(w / m.width, h / m.height, k), W = m.width * z, H = m.height * z; c.drawImage(m, (w - W) / 2, (h - H) / 2, W, H);
  const g = c.createRadialGradient(w / 2, h * .4, Math.min(w, h) * .2, w / 2, h / 2, Math.hypot(w, h) * .56); g.addColorStop(0, side ? 'rgba(255,205,140,.14)' : 'rgba(215,225,170,.1)'); g.addColorStop(1, 'rgba(8,3,0,.5)'); paint(c, rr(0, 0, w, h, 0), g); c.restore(); nine(c, PIC['fr' + side], w, h, [42, 42, 42, 42], k);
}
const OLD = {}; function aged(i) { let v = OLD[i]; if (!v) { v = OLD[i] = document.createElement('canvas'); v.width = v.height = 252; const q = v.getContext('2d'); q.scale(7, 7); q.translate(18, 18); drawItem(q, i); q.globalCompositeOperation = 'source-atop'; paint(q, rr(-18, -18, 36, 36, 0), 'rgba(74,40,14,.36)'); } return v; }
// un buzunar și lucrurile care ies din el: câte ai, atâtea se văd (cel mult 3)
function drawPocket(cv, i, n) {
  const [c, w, h] = fit(cv), y = cv.nextElementSibling.offsetTop, H = h - y; c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; if (!picsOk) return paint(c, rr(0, y, w, H, 8), '#4a2a18');
  const k = clamp(w / 259, .42, .8), m = PIC[i === MEDKIT ? 'pk2' : i < 4 ? 'pk0' : 'pk1'], sag = 5 * k, pic = PIC['i' + i], own = i === MEDKIT || i === 7 && n > 0, q = i === 7 && !n ? 1 : Math.min(3, n);
  if (q && y > 6) { // trusa și pergamentul scris nu sunt în poză: rămân desenate de joc, puțin mai închise la culoare
    const iw = own ? 34 : pic.width, ih = own ? 29 : pic.height, s = Math.min((y + sag) / ih, w * .92 / iw, own ? 2.4 : k * 1.15), W = iw * s, st = Math.min(W * .97, (w * .94 - W) / Math.max(1, q - 1));
    for (let j = 0; j < q; j++) { c.save(); c.translate(w / 2 + (j - (q - 1) / 2) * st, y + sag); drop(c, 5, 2, .75); if (own) { c.translate(0, -12.5 * s); c.rotate((j % 2 ? 1 : -1) * .05 * (q > 1)); c.scale(s, s); c.drawImage(aged(i), -18, -18, 36, 36); } else c.drawImage(pic, -W / 2, -ih * s, W, ih * s); c.restore(); }
    paint(c, rr(w * .07, y - 5, w * .86, 12, 0), lin(c, 0, y - 5, 0, y + 6, ['rgba(0,0,0,0)', 'rgba(10,3,0,.4)'])); }
  // întâi buzunarul întreg, apoi umbra lui: altfel fiecare bucată ar face umbră peste vecina ei
  const o = document.createElement('canvas'), z = cv.width / w; o.width = cv.width; o.height = cv.height; const q2 = o.getContext('2d'); q2.scale(z, z); q2.imageSmoothingQuality = 'high'; nine(q2, m, w - 6, H - 6, i === MEDKIT ? [22, 32, 24, 26] : [24, 24, 24, 24], k, 3, y); c.save(); drop(c, 3, 2, .7); c.drawImage(o, 0, 0, w, h); c.restore();
}
// fiola cu viață: lichidul scade cu viața
function drawVial(cv, v) {
  const [c, w, h] = fit(cv); c.clearRect(0, 0, w, h); if (!picsOk) return; const k = h / 45, L = 40 * k, R = w - 43 * k, x = L + (R - L) * clamp(v, 0, 1), y = 10.5 * k, H = 25 * k; c.imageSmoothingQuality = 'high'; nine(c, PIC.vial, w, h, [40, 0, 43, 0], k);
  if (x < R - .5) { paint(c, rr(x, y, R - x, H, 0), lin(c, 0, y, 0, y + H, ['#6d6a62', '#2b2523', '#191413', '#2e2826', '#4a4540'])); paint(c, rr(x, y + H * .16, R - x, H * .1, 0), 'rgba(255,250,235,.35)'); paint(c, rr(x - 1.2, y + 1, 1.6, H - 2, 0), 'rgba(255,170,160,.6)'); }
}
// lanterna de alamă prinsă în curea; aprinsă, luminează spre scris
function drawLamp(cv, on) {
  const [c, w, h] = fit(cv); c.clearRect(0, 0, w, h); if (!picsOk) return paint(c, rr(0, 0, w, h, 6), '#4a2a18'); const k = h / 76; c.imageSmoothingQuality = 'high'; nine(c, PIC.torch, w, h, [152, 14, 14, 14], k);
  if (on) { const x = 142 * k, y = 36 * k; c.save(); c.globalCompositeOperation = 'lighter'; c.beginPath(); c.roundRect(3 * k, 3 * k, w - 6 * k, h - 6 * k, 8 * k); c.clip(); let g = c.createRadialGradient(x, y, 1, x, y, 34 * k); g.addColorStop(0, 'rgba(255,232,160,.95)'); g.addColorStop(.35, 'rgba(255,190,90,.4)'); g.addColorStop(1, 'rgba(255,150,40,0)'); paint(c, oval(x, y, 34 * k, 34 * k), g); g = lin(c, x, 0, w, 0, ['rgba(255,205,110,.3)', 'rgba(255,180,80,0)']); paint(c, shape([[x, y - 18 * k], [w, y - 40 * k], [w, y + 40 * k], [x, y + 18 * k]]), g); c.restore(); }
}
// săgeți, sabie și scuturi prinse sub o curea (doar decor)
function drawMess(cv) { const [c, w, h] = fit(cv); c.clearRect(0, 0, w, h); if (!h || !picsOk) return; const m = PIC.mess, s = Math.min(w / m.width, h / m.height), W = m.width * s, H = m.height * s; c.imageSmoothingQuality = 'high'; drop(c, 4, 2, .6); c.drawImage(m, (w - W) / 2, h - H, W, H); }

/* ---------- fereastra ---------- */
const BAG = { up: false, i: 0, timer: 0, sig: '' };
function initBag() { // pornit de game.js, când totul e încărcat
$('bag').innerHTML = `<div id="bagtabs" role="group" aria-label="Player"></div><div class="book" id="book" role="dialog" aria-modal="true" aria-label="Backpack" tabindex="-1"><i class="strap"></i><i class="strap"></i>
<div class="pg right"><canvas class="gut" id="gut1"></canvas><h2>For battle</h2><p id="bagatk"></p><canvas class="mess" id="mess1"></canvas><div class="its" id="its1"></div></div>
<div class="leaf"><canvas id="bagcover"></canvas><div class="pg left"><canvas class="gut" id="gut0"></canvas><h2>Healing</h2><p id="vial"><canvas></canvas><b id="baghpt"></b></p><button id="torch"><canvas></canvas><span><b>Flashlight</b><em></em></span></button><div class="its" id="its0"></div></div></div><i class="hinge"></i><i class="hinge"></i></div><button class="big" id="bagx">Close</button>`;
ITEMS.forEach((t, i) => {
  const b = document.createElement('button'); b.id = 'it' + i; b.innerHTML = `<canvas></canvas><span><b>${t.name}</b><strong></strong><small>${t.text}</small><em></em></span>`; $(i < 4 || i === MEDKIT ? 'its0' : 'its1').append(b);
  b.onclick = () => tapItem(i);
});
{ const c = $('bagicon').getContext('2d'); c.translate(34, 70); c.scale(1.6, 1.6); c.translate(0, 13.5); c.scale(1.25, 1.25); lit(() => bagIcon(c, { bag: '#c9973c' })); }
loadPics();
$('torch').onclick = () => { const p = bagger(); if (!BAG.up || early()) return; if (guest()) lampKey(); else toggleLamp(p); drawBag(); };
$('bagx').onclick = () => { if (!early()) closeBag(); }; $('bbag').onclick = () => { wake(); openBag(0); }; $('bag').addEventListener('pointerdown', e => { if (e.target === $('bag')) closeBag(); });
}
const early = () => performance.now() - BAG.at < 450; // atingerea care a deschis cartea nu apasă și ce apare sub deget
const bagger = () => duo() ? G.ps[BAG.i] : G.me;
function openBag(i = 0) {
  if (mode !== 'play' || BAG.up || MAP.up || !G) return; BAG.i = duo() ? i : 0; if (bagger().down) { if (duo() && !G.ps[1 - BAG.i].down) BAG.i = 1 - BAG.i; else return; }
  clearTimeout(BAG.timer); release(); BAG.up = true; BAG.at = performance.now(); BAG.sig = ''; if (!online()) mode = 'bag'; // cu prietenii în rețea jocul nu se oprește
  $('bag').hidden = false; drawCover($('bagcover'), bagger().look); drawBag(); void $('book').offsetWidth; $('bag').classList.add('open'); $('book').focus({ preventScroll: true }); SFX.bagIn();
  BAG.timer = setTimeout(() => $('bag').classList.add('flat'), calm ? 0 : 1260);
}
// închide imediat (altă fereastră, hartă nouă, meniu)
function shutBag() { clearTimeout(BAG.timer); BAG.up = false; $('bag').classList.remove('open', 'flat', 'shut'); $('bag').hidden = true; if (mode === 'bag') { mode = 'play'; last = performance.now(); } }
function closeBag(then) {
  if (!BAG.up || !$('bag').classList.contains('open')) return; clearTimeout(BAG.timer); $('bag').classList.remove('flat'); void $('book').offsetWidth; $('bag').classList.remove('open'); flyTo(); $('bag').classList.add('shut'); SFX.bagOut();
  BAG.timer = setTimeout(() => { shutBag(); if (mode === 'play') then?.(); }, calm ? 0 : 860);
}
// la închidere ghiozdanul se strânge și zboară înapoi în butonul lui
function flyTo() { const a = $('book').parentNode.getBoundingClientRect(), b = $('bbag').getBoundingClientRect(), s = $('book').style; s.setProperty('--fx', b.x + b.width / 2 - a.x - a.width / 2 + 'px'); s.setProperty('--fy', b.y + b.height / 2 - a.y - a.height / 2 + 'px'); if (!calm) { $('bbag').classList.remove('bump'); void $('bbag').offsetWidth; $('bbag').classList.add('bump'); } }
function tapItem(i) {
  const p = bagger(); if (!BAG.up || early() || !$('bag').classList.contains('open') || blocked(p, i)) return;
  const go = () => { if (guest()) { NET.nu = [NET.nu[0] + 1, i]; NET.acc = 9; } else useItem(p, i); };
  if (i < 4 || i === MEDKIT) { go(); drawBag(); } else closeBag(go); // obiectele de luptă închid cartea, ca să vezi ce fac
}
function drawBag() {
  const p = bagger(); if (p.down) return shutBag(); const why = ITEMS.map((_, i) => blocked(p, i)), atk = Math.round(as(p, power)), sig = [BAG.i, Math.ceil(p.hp), p.max, atk, p.bag, why, vw, vh, p.lamp].join(); if (sig === BAG.sig) return; BAG.sig = sig;
  drawVial($('vial').firstChild, p.hp / p.max); $('baghpt').textContent = `${Math.ceil(p.hp)} / ${p.max}`; $('bagatk').textContent = `${p.h.name}: attack ${atk}`;
  ITEMS.forEach((_, i) => { const b = $('it' + i); b.setAttribute('aria-disabled', !!why[i]); b.classList.toggle('none', !p.bag[i]); b.querySelector('em').textContent = why[i] || 'Use'; b.querySelector('strong').textContent = '×' + p.bag[i];  });
  { const b = $('torch'), k = [p.lamp, vw, vh].join(); b.setAttribute('aria-pressed', !!p.lamp); b.querySelector('em').textContent = p.lamp ? 'On' : 'Off'; requestAnimationFrame(() => { if (b.sig !== k) { b.sig = k; drawLamp(b.firstChild, p.lamp); } }); }
  const L = $('bagtabs'); L.hidden = !duo(); if (duo()) L.replaceChildren(...G.ps.map((q, i) => { const b = document.createElement('button'); b.className = 'tag'; b.style.setProperty('--c', TINT[i]); b.textContent = `Player ${i + 1}: ${q.h.name}`; b.disabled = q.down; b.setAttribute('aria-pressed', i === BAG.i); b.onclick = () => { BAG.i = i; drawCover($('bagcover'), lookOf(q.hero, q.skin)); drawBag(); SFX.zip(); }; return b; }));
  const size = [vw, vh, duo()].join(); if (BAG.size !== size) { BAG.size = size; for (const s of [0, 1]) drawInside($('gut' + s), s); drawMess($('mess1')); $('torch').sig = ''; }
  ITEMS.forEach((_, i) => { const cv = $('it' + i).firstChild, s = [p.bag[i], vw, vh, duo()].join(); if (cv.sig !== s) { cv.sig = s; drawPocket(cv, i, p.bag[i]); } });
}
// true dacă tasta a fost pentru rucsac
function bagKey(e) {
  if (BAG.up) { if (e.repeat) return true; if (['Escape', 'KeyB', 'KeyI'].includes(e.code)) closeBag(); const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) tapItem(n[1] - 1); return true; }
  if (mode === 'play' && !e.repeat && (e.code === 'KeyB' || e.code === 'KeyI')) { wake(); openBag(e.code === 'KeyI' ? 1 : 0); return true; } return false;
}
// ce erou de pe acest ecran se află sub deget; -1 = niciunul
function heroAt(x, y, pad) { if (mode !== 'play') return -1; const X = (x - vw / 2) / (cam.s * (cam.z || 1)) + cam.x, Y = (y - vh / 2) / (cam.s * (cam.z || 1)) + cam.y; return (duo() ? G.ps : [G.me]).findIndex(p => !p.down && Math.abs(X - p.x) < 20 + pad && Y > p.y - 50 - pad && Y < p.y + 12 + pad); }
