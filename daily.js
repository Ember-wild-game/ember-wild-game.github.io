// Zilnic: șirul de zile, misiunile și cuferele de 5 rarități. Totul e gratis, se câștigă doar jucând.
const RAR = [
  { name: 'Common', c: '#c9a27a', d: '#5a3a22', kind: 'wood', coins: [60, 110], items: 1, skin: 0 },
  { name: 'Rare', c: '#6fe08a', d: '#1f5a34', kind: 'r1', coins: [150, 240], items: 2, skin: .12 },
  { name: 'Epic', c: '#c08aff', d: '#46207e', kind: 'r2', coins: [320, 480], items: 3, skin: .4 },
  { name: 'Mythic', c: '#ff6a4a', d: '#6e1410', kind: 'r3', gem: '#ff3a2a', coins: [650, 900], items: 4, skin: .8 },
  { name: 'Legendary', c: '#ffd64a', d: '#9a5a08', kind: 'r4', gem: '#4ae8ff', coins: [1500, 2200], items: 5, skin: 1 },
];
// cele 7 zile: monede sau un cufăr; după a șaptea, șirul merge mai departe cu cufere mai bune
const GIFTS = [{ n: 200 }, { n: 500 }, { r: 1 }, { n: 800 }, { r: 2 }, { n: 1200 }, { r: 4 }], GIFTS2 = [{ n: 400 }, { n: 700 }, { r: 2 }, { n: 1000 }, { r: 3 }, { n: 1500 }, { r: 4 }];
const giftOf = d => (d > 7 ? GIFTS2 : GIFTS)[(d - 1) % 7];
const roll = w => { let v = Math.random() * w.reduce((a, b) => a + b); return Math.max(0, w.findIndex(q => (v -= q) < 0)); }, FREE = [62, 25, 9, 3, 1], QUEST = [0, 55, 30, 12, 3], onMap = () => roll([64, 22, 9, 4, 1]);
const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };

/* ---------- ce se ține minte ---------- */
const POOL = [
  [['kill', 40, 'Beat 40 enemies'], ['open', 5, 'Open 5 chests on maps'], ['coin', 120, 'Collect 120 coins on maps'], ['swim', 20, 'Swim for 20 seconds']],
  [['apple', 3, 'Find 3 golden apples'], ['pow', 12, 'Use your hero power 12 times'], ['drive', 40, 'Drive the car for 40 seconds'], ['kill', 80, 'Beat 80 enemies']],
  [['boss', 1, 'Defeat a boss'], ['hero', 1, 'Defeat a boss as '], ['coin', 350, 'Collect 350 coins on maps'], ['open', 12, 'Open 12 chests on maps']],
], PAY = [100, 150, 250];
const dnum = (v, m) => Math.max(0, Math.min(m, Math.floor(+v) || 0));
// starea zilnică, verificată; last = ultima zi luată, run = câte zile la rând, m = misiunile zilei
function dayIn(d) { d = d && typeof d === 'object' ? d : {}; const m = d.m && typeof d.m === 'object' ? d.m : {}, A = q => Array.isArray(q) ? q : []; return { last: dnum(d.last, 1e6), run: dnum(d.run, 1e5), best: dnum(d.best, 1e5), box: RAR.map((_, i) => dnum(A(d.box)[i], 999)), m: { d: dnum(m.d, 1e6), v: [0, 1, 2].map(i => dnum(A(m.v)[i], 9999)), got: [0, 1, 2, 3].map(i => +!!A(m.got)[i]) } }; }
const day = () => { if (!save.day?.ok) { save.day = dayIn(save.day); Object.defineProperty(save.day, 'ok', { value: true }); } const D = save.day, t = today(); if (D.m.d < t) D.m = { d: t, v: [0, 0, 0], got: [0, 0, 0, 0] }; return D; };
const tasks = () => { const r = rng(day().m.d * 7919 + 13); let used = ''; return POOL.map(P => { let q = P[r() * P.length | 0]; while (q[0] === used || used.includes(q[0])) q = P[r() * P.length | 0]; used += q[0] + ' '; return q[0] === 'hero' ? [...q.slice(0, 2), q[2] + HEROES[r() * HEROES.length | 0].name] : q; }); };
const canClaim = () => day().last < today(), runNow = () => { const D = day(), t = today(); return D.last >= t ? D.run : D.last === t - 1 ? D.run + 1 : 1; };
const readyQ = () => { const D = day(), L = tasks(); return L.filter((q, i) => D.m.v[i] >= q[1] && !D.m.got[i]).length + +(D.m.got[0] && D.m.got[1] && D.m.got[2] && !D.m.got[3]); };
// două telefoane: rămâne șirul mai nou, fără să se dubleze nimic
function dayBlend(a, b) { a = dayIn(a); b = dayIn(b); const n = a.last > b.last || a.last === b.last && a.run >= b.run ? a : b, m = a.m.d === b.m.d ? { d: a.m.d, v: a.m.v.map((v, i) => Math.max(v, b.m.v[i])), got: a.m.got.map((v, i) => v | b.m.got[i]) } : a.m.d > b.m.d ? a.m : b.m; return { last: n.last, run: n.run, best: Math.max(a.best, b.best), box: a.box.map((v, i) => Math.max(v, b.box[i])), m }; }

/* ---------- misiunile se numără singure, din ce se întâmplă pe hartă ---------- */
const Q = { g: null, t: 0 };
function questTick(dt) {
  const p = G.me, now = { kill: G.kills, coin: G.coins, apple: G.got.length, open: G.loot.reduce((n, o) => n + (o.k === 'chest' && o.open ? 1 : 0), 0), boss: G.won ? 1 : 0, pow: p.sp > 0 ? 1 : 0 };
  if (Q.g !== G) { Q.g = G; Q.was = now; Q.part = {}; return; } const add = {}; for (const k in now) if (now[k] > Q.was[k]) add[k] = now[k] - Q.was[k]; if (p.sp > (Q.sp || 0) + .5) add.pow = 1; else delete add.pow; Q.sp = p.sp; Q.was = now;
  if (mode === 'play') for (const [k, on] of [['swim', p.deep > .3], ['drive', !!p.ride]]) if (on) { Q.part[k] = (Q.part[k] || 0) + dt; if (Q.part[k] >= 1) { Q.part[k]--; add[k] = 1; } }
  if (add.boss) add.hero = 1; if (!Object.keys(add).length) return; const D = day(); let hit = 0;
  tasks().forEach(([k, n, t], i) => { if (!add[k] || D.m.v[i] >= n || k === 'hero' && !t.endsWith(' as ' + p.h.name)) return; D.m.v[i] = Math.min(n, D.m.v[i] + add[k]); hit = 1; if (D.m.v[i] >= n) { say('Mission done: ' + t, 3); SFX.apple(); store(); } }); if (hit && performance.now() - Q.t > 4000) { Q.t = performance.now(); store(); }
}

/* ---------- ce e în cufăr ---------- */
function loot(r) {
  const K = RAR[r], out = [{ k: 'coin', n: Math.round((K.coins[0] + Math.random() * (K.coins[1] - K.coins[0])) / 10) * 10 }], hero = save.hero, b = bagFor(hero), cnt = {}; save.coins += out[0].n;
  for (let i = 0; i < K.items; i++) { const it = i === 0 && r > 1 ? MEDKIT : randomItem(); if (b[it] < BAGMAX) { b[it]++; cnt[it] = (cnt[it] || 0) + 1; } else { save.coins += 20; out[0].n += 20; } } for (const it in cnt) out.push({ k: 'item', it: +it, n: cnt[it] });
  if (Math.random() < K.skin) { const L = []; HEROES.forEach((h, i) => { const w = wardrobe(i); SKINS.forEach((s, j) => { if (j && !w.own.includes(j) && (r < 4 ? j < [0, 3, 6, 7][r] : j > 4)) L.push([i, j]); }); }); const mine = L.filter(q => q[0] === hero), P = mine.length && Math.random() < .5 ? mine : L; if (P.length) { const [h, s] = P[Math.random() * P.length | 0]; wardrobe(h).own.push(s); out.push({ k: 'skin', h, s }); } else { const n = [0, 100, 250, 500, 900][r]; save.coins += n; out[0].n += n; } }
  store(); return out;
}

/* ---------- deschiderea ---------- */
const BOX = { up: false, r: 0, t: 0, st: '', got: [], then: null, bits: [], bake: [], mid: [], shut: null, full: null, cards: [], f: -1 };
// Cufărul se desenează 3D dinainte, cât așteaptă atingerea (câte o planșă pe cadru); la deschidere doar se schimbă pozele, iar mișcarea o face CSS.
const LID = Array.from({ length: 18 }, (_, i) => { const t = (i + 1) / 18, q = t * t * (3 - 2 * t); return q + .09 * Math.sin(Math.PI * Math.max(0, t * 1.6 - .6)); }), LU = .75, BW = 120 * LU, BH = 104 * LU, BX = 45 * LU, BY = 82 * LU;
function boxPics(lids, z) { // întoarce câte o pânză pentru fiecare deschidere a capacului
  const K = RAR[BOX.r]; let Q = []; if (D3.on()) { D3.begin(); Q = lids.map(o => D3.add(z, .34, LU, () => D3.chest(K.kind, o, K.gem || null))); D3.end(); }
  return lids.map((o, i) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(BW * z); c.height = Math.round(BH * z); x.setTransform(z, 0, 0, z, BX * z, BY * z); if (Q[i]) D3.put(x, Q[i], 0, 0); else { x.translate(0, -12); x.scale(1.2, 1.2); lootArt(x, { k: 'chest', x: 0, y: 0, t: 0, open: o > .5 ? 1 : 0 }); } return c; });
}
function boxShow(p) { const c = $('boxp'), x = c.getContext('2d'); if (!p) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, c.width, c.height); }
function boxSize() { const w = innerWidth, h = innerHeight, z = Math.min(w / 58, h / 60, 10), q = $('box').style; q.setProperty('--z', z + 'px'); q.setProperty('--op', Math.min(1, h * .37 / 43 / z)); q.setProperty('--ray', Math.hypot(w, h) * 1.24 + 'px'); BOX.z = z; }
function boxRays(col) { // razele și lumina: desenate o dată, apoi doar rotite
  const c = $('boxy'), n = c.width = c.height = 1024, x = c.getContext('2d'), R = n / 2, g = x.createRadialGradient(R, R, 8, R, R, R); g.addColorStop(0, col + 'e0'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.translate(R, R); const rays = new Path2D(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; rays.moveTo(0, 0); rays.lineTo(Math.cos(a - .1) * R, Math.sin(a - .1) * R); rays.lineTo(Math.cos(a + .1) * R, Math.sin(a + .1) * R); } x.translate(-R, -R); x.save(); x.translate(R, R); x.clip(rays); x.translate(-R, -R); x.fillRect(0, 0, n, n); x.restore();
}
function openBox(r, then) {
  const D = day(); if (!D.box[r]) return then?.(); D.box[r]--; const got = loot(r), q = $('box'), K = RAR[r], Z = Math.min(13, 1100 / BH); Object.assign(BOX, { up: true, r, t: 0, st: 'wait', got, then, bits: [], last: performance.now(), tap: 0, mid: [], shut: null, full: null, cards: [], f: -1 });
  q.hidden = false; q.className = ''; for (const [k, v] of [['rc', K.c], ['rd', K.d], ['sd', .5 + r * .14 + 's']]) q.style.setProperty('--' + k, v); $('boxn').textContent = K.name + ' chest'; $('boxt').textContent = 'Tap to open'; $('boxr').replaceChildren(); $('boxok').hidden = true; boxSize(); boxRays(K.c);
  const c = $('boxp'); c.width = Math.round(BW * Z); c.height = Math.round(BH * Z); BOX.shut = boxPics([0], Z)[0]; boxShow(BOX.shut); const [bc, w, h] = fit($('boxc'), Math.min(1.5, devicePixelRatio || 1)); bc.clearRect(0, 0, w, h);
  BOX.bake = [() => BOX.full = boxPics([1], Z)[0], ...[0, 6, 12].map(i => () => BOX.mid.push(...boxPics(LID.slice(i, i + 6), Z / 2))), ...got.map((g, i) => () => BOX.cards.push(gotCard(g, i)))]; BOX.gap = 0; drawMenu(); q.focus({ preventScroll: true });
}
function hitBox() { if (!BOX.up || BOX.st !== 'wait' || BOX.t < .35) return; BOX.tap++; BOX.st = 'shake'; BOX.t = 0; $('boxt').textContent = ''; $('box').className = 'shake'; SFX.zip(); if (BOX.r > 2) SFX.power(); }
function shutBox() { if (BOX.st !== 'done') return; const f = BOX.then; Object.assign(BOX, { up: false, mid: [], shut: null, full: null, cards: [], bake: [] }); $('box').hidden = true; $('boxp').width = $('boxy').width = 1; f?.(); drawMenu(); }
function gotCard(g, i) {
  const d = document.createElement('div'), c = document.createElement('canvas'), b = document.createElement('b'), s = document.createElement('small'); c.width = c.height = 144; d.style.animationDelay = .3 + i * .16 + 's'; const x = c.getContext('2d'); x.scale(2, 2);
    if (g.k === 'coin') { coinPile(x); b.textContent = '+' + g.n; s.textContent = 'Coins'; } else if (g.k === 'item') { x.translate(36, 36); x.scale(1.75, 1.75); drawItem(x, g.it); b.textContent = 'x' + g.n; s.textContent = g.it === MEDKIT ? 'Medkit' : ITEMS[g.it].name; } else { d.className = 'sk'; b.textContent = SKINS[g.s].name + ' skin'; s.textContent = HEROES[g.h].name; const l = lookOf(g.h, g.s), st = { t: 1, mv: false, up: false, atk: 0 }; let q = null; if (D3.on()) { D3.begin(); q = D3.add(1.75, .35, 1, () => D3.man(l, st)); D3.end(); } x.translate(36, 67); x.scale(.88, .88); if (q) D3.put(x, q, 0, 0); else human(x, l, st); }
    d.append(c, b, s); return d;
}
function showGot() {
  $('boxr').replaceChildren(...BOX.cards); setTimeout(() => { if (BOX.up && BOX.st === 'open') { BOX.st = 'done'; const n = $('boxok'); n.hidden = false; n.textContent = 'Collect'; n.focus({ preventScroll: true }); } }, 600 + BOX.got.length * 160);
  BOX.got.forEach((g, i) => setTimeout(() => BOX.up && (g.k === 'skin' ? SFX.apple() : SFX.coin()), 320 + i * 160));
}
function coinPile(c, x = 36, y = 46, k = 1) { for (const [a, b] of [[-15, 4], [15, 5], [0, 8], [-8, -5], [9, -4], [0, -14]]) { c.save(); c.translate(x + a * k, y + b * k); c.scale(k, k * .8); ell(c, 0, 3, 12, 12, '#8a5410'); ell(c, 0, 0, 12, 12, '#ffcf4a'); ell(c, 0, 0, 8.6, 8.6, '#f0b030'); ell(c, -3, -3.4, 4, 3, '#fff0b0'); c.restore(); } }
// cadrul: pregătește pozele rămase, schimbă poza capacului și mișcă scânteile
function boxFrame() {
  if (!BOX.up) return false; const now = performance.now(), B = BOX, K = RAR[B.r], dt = Math.min(.05, (now - B.last) / 1000), need = calm ? .1 : .5 + B.r * .14; B.last = now; B.t += dt;
  if (B.bake.length && (B.st === 'shake' || B.t > .62) && ++B.gap > 2) { B.gap = 0; B.bake.shift()(); }
  if (B.st === 'shake' && B.t > need && !B.bake.length) { B.st = 'open'; B.t = 0; $('box').className = 'open'; SFX.boom(); SFX.apple(); if (!calm) for (let i = 0; i < 34 + B.r * 16; i++) { const a = -Math.PI * (.12 + .76 * Math.random()), v = 260 + Math.random() * 520; B.bits.push({ x: innerWidth / 2 + (Math.random() - .5) * 20 * B.z, y: innerHeight * .64 - 14 * B.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.3, l: 1 + Math.random() * .8, r: 3 + Math.random() * 5, c: i % 3 ? '#ffcf4a' : K.c, a: Math.random() * 9 }); } showGot(); }
  if (B.st === 'open' || B.st === 'done') { const f = calm || !D3.on() ? LID.length : Math.min(LID.length, Math.floor(B.t / .38 * LID.length)); if (f !== B.f) { B.f = f; boxShow(B.mid[f] || B.full); } }
  if (B.bits.length) { const [c, w, h] = fit($('boxc'), Math.min(1.5, devicePixelRatio || 1)); c.clearRect(0, 0, w, h); B.bits = B.bits.filter(b => { b.l -= dt; b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 9; if (b.l <= 0 || b.y > h + 20) return false; c.globalAlpha = Math.min(1, b.l * 2); c.fillStyle = b.c; c.beginPath(); c.ellipse(b.x, b.y, b.r * (Math.abs(Math.cos(b.a)) * .8 + .2), b.r, 0, 0, TAU); c.fill(); return true; }); c.globalAlpha = 1; }
  return true;
}
addEventListener('resize', () => BOX.up && boxSize());

/* ---------- fereastra: darul zilei, misiunile, cuferele ---------- */
const chestPic = (cv, r, open = 0) => { const c = cv.getContext('2d'), w = cv.width, h = cv.height, K = RAR[r]; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); const z = Math.min(w / 50, h / 38); let q = null; if (D3.on()) { D3.begin(); q = D3.add(z, .38, 1, () => D3.chest(K.kind, open, K.gem || null)); D3.end(); } c.translate(w / 2 - z, h * .87); c.scale(z, z); if (q) D3.put(c, q, 0, 0); else { c.translate(0, -13); lootArt(c, { k: 'chest', x: 0, y: 0, t: 0, open }); } };
let picOf = {}; const chestUrl = r => { if (picOf[r] && picOf[r][0] === D3.on()) return picOf[r][1]; const c = document.createElement('canvas'); c.width = 200; c.height = 160; chestPic(c, r); const u = c.toDataURL(); picOf[r] = [D3.on(), u]; return u; };
function openDaily() { wake(); panel('Daily gifts', '', [['Done', closePanel]], drawDaily); $('veil').day = true; }
function drawDaily() {
  const D = day(), n = runNow(), can = canClaim(), w0 = Math.floor((n - 1) / 7) * 7, lost = can && D.last && n === 1 && D.run > 1;
  $('vp').textContent = can ? lost ? `You missed a day, so your ${D.run} day streak starts again.` : 'Come back every day. Miss a day and the streak starts again.' : `See you tomorrow for day ${n + 1}. Miss a day and the streak starts again.`;
  $('shop').className = 'daily'; $('shop').innerHTML = `<p class="run"><b>${n}</b> day streak${D.best > 1 ? `<small>Best: ${Math.max(D.best, n)}</small>` : ''}</p><div class="week">${[1, 2, 3, 4, 5, 6, 7].map(i => { const d = w0 + i, g = giftOf(d), done = d < n || d === n && !can, now = d === n && can; return `<div class="${done ? 'done' : now ? 'now' : ''}${i === 7 ? ' big7' : ''}"${g.r !== undefined ? ` style="--rc:${RAR[g.r].c}"` : ''}><small>Day ${d}</small>${g.n ? '<canvas class="cp" width="112" height="112"></canvas>' : `<img alt="" src="${chestUrl(g.r)}">`}<b>${g.n || RAR[g.r].name}</b>${done ? '<i class="ok" role="img" aria-label="Collected"></i>' : ''}</div>`; }).join('')}</div>
<button class="big" id="dclaim" ${can ? '' : 'disabled'}>${can ? `Collect day ${n} + free chest` : 'Collected today'}</button>${D.box.some(Boolean) ? `<h3>Your chests</h3><div class="boxes">${D.box.map((v, r) => v ? `<button data-r="${r}" style="--rc:${RAR[r].c}"><img alt="" src="${chestUrl(r)}"><b>${RAR[r].name}</b><small>Open${v > 1 ? ' (' + v + ')' : ''}</small></button>` : '').join('')}</div>` : ''}`;
  document.querySelectorAll('.cp').forEach(c => { const x = c.getContext('2d'); x.scale(1.55, 1.55); coinPile(x, 36, 42, 1.05); });
  $('dclaim').onclick = claim; document.querySelectorAll('.boxes button').forEach(b => b.onclick = () => openBox(+b.dataset.r, drawDaily));
}
function claim() {
  if (!canClaim()) return; const D = day(), n = runNow(), g = giftOf(n), r = roll(FREE); D.run = n; D.best = Math.max(D.best, n); D.last = today(); D.box[r]++; if (g.n) { save.coins += g.n; SFX.coin(); } else D.box[g.r]++; store(); drawDaily(); drawMenu();
  if (g.n) coinRain(g.n); setTimeout(() => $('veil').hidden || openBox(r, () => { drawDaily(); if (g.r !== undefined) openBox(g.r, drawDaily); }), g.n && !calm ? 1000 : 150);
}
function coinRain(n) { const d = document.createElement('div'); d.className = 'plus'; d.innerHTML = `<i class="coin"></i>+${n}`; $('veil').append(d); setTimeout(() => d.remove(), 1500); if (!calm) for (let i = 1; i < 6; i++) setTimeout(SFX.coin, i * 90); }

function openTasks() { wake(); panel('Missions', 'Three new missions every day.', [['Done', closePanel]], drawTasks); }
function drawTasks() {
  const D = day(), L = tasks(), all = D.m.got.slice(0, 3).every(Boolean), left = Math.max(1, Math.ceil((864e5 - (Date.now() - new Date().getTimezoneOffset() * 6e4) % 864e5) / 36e5));
  $('vp').textContent = `Three new missions every day. New ones in ${left} ${left === 1 ? 'hour' : 'hours'}.`; $('shop').className = 'daily'; $('shop').innerHTML = L.map(([, n, t], i) => { const v = Math.min(n, D.m.v[i]), ok = v >= n, got = D.m.got[i]; return `<div class="task${got ? ' got' : ''}"><div><b>${t}</b><span class="pb"><i style="width:${v / n * 100}%"></i><em>${v} / ${n}</em></span></div><button class="big" data-i="${i}" ${ok && !got ? '' : 'disabled'}>${got ? 'Done' : `<i class="coin"></i>${PAY[i]}`}</button></div>`; }).join('') + `<div class="task all" style="--rc:${RAR[2].c}"><img alt="" src="${chestUrl(2)}"><div><b>Finish all three</b><small>Rare, Epic, Mythic or Legendary chest</small></div><button class="big" data-i="3" ${all && !D.m.got[3] ? '' : 'disabled'}>${D.m.got[3] ? 'Done' : 'Open'}</button></div>`;
  document.querySelectorAll('.task button').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (D.m.got[i]) return; D.m.got[i] = 1; if (i < 3) { save.coins += PAY[i]; store(); coinRain(PAY[i]); drawTasks(); drawMenu(); } else { const r = roll(QUEST); D.box[r]++; store(); drawTasks(); openBox(r, drawTasks); } });
}

/* ---------- meniul ---------- */
function drawBadges() { const a = canClaim() || day().box.some(Boolean), b = readyQ(), set = (id, on, t) => { const q = $(id).querySelector('u'); q.hidden = !on; q.textContent = t; }; set('bdaily', a, canClaim() ? '!' : day().box.reduce((x, y) => x + y)); set('btasks', b, b); set('bshop', UPS.some(([k]) => save.up[k] < 10 && save.coins >= 30 * (save.up[k] + 1)), '+'); $('dayn').textContent = canClaim() ? 'Daily' : `Day ${day().run}`; }
// darul zilei se deschide singur, o dată pe zi, când ești în meniu și nu e altă fereastră
let shownDay = 0; const dayTick = () => { if (mode !== 'menu' || window.booting || window.NODAILY || document.hidden || !$('veil').hidden || BOX.up || $('start') && !$('start').hidden || online()) return; if (shownDay !== today()) { if (canClaim()) openDaily(); if (shownDay) drawMenu(); shownDay = today(); } };
// pielea meniului: bucăți din pozele rucsacului, vopsite în alte culori
function skinMenu() {
  const R = document.documentElement, V = (k, u) => R.style.setProperty('--' + k, `url(${u})`), dye = (m, col, up = 1) => { const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d'); x.drawImage(m, 0, 0); if (col) { const I = x.getImageData(0, 0, c.width, c.height), D = I.data, t = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)); for (let i = 0; i < D.length; i += 4) { const L = (D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11) / 58 * up; for (let j = 0; j < 3; j++) D[i + j] = Math.min(255, t[j] * Math.min(1, L) + 255 * Math.max(0, L - 1) * .22); } x.putImageData(I, 0, 0); } return c.toDataURL(); };
  V('lea', dye(PIC.in1)); V('dark', dye(PIC.tt0)); V('redl', dye(PIC.tt1, '#c81e30')); V('goldl', dye(PIC.tt1, '#d08a22')); V('pock', dye(PIC.pk1)); R.classList.add('lea'); menuIcons();
}
function menuIcons() {
  const at = (id, f) => { const c = $(id).firstChild.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 128, 104); c.imageSmoothingQuality = 'high'; f(c); }, pic = m => c => { const k = Math.min(116 / m.width, 90 / m.height), w = m.width * k, h = m.height * k; c.shadowColor = '#000a'; c.shadowBlur = 7; c.shadowOffsetY = 4; c.drawImage(m, 64 - w / 2, 54 - h / 2, w, h); c.shadowColor = 'transparent'; };
  at('btasks', c => { pic(PIC.i7)(c); }); at('bshop', pic(PIC.i5)); at('bstore', c => { c.scale(1.7, 1.7); coinPile(c, 37.6, 33, 1.12); }); at('bdaily', c => { const m = new Image(); m.onload = () => c.drawImage(m, 4, 4, 120, 96); m.src = chestUrl(4); });
  at('bfriends', c => { let L = []; if (D3.on()) { D3.begin(); L = [[1, 40, .5], [0, 86, .1]].map(([h, x, y]) => [D3.add(2.4, y, 1, () => D3.man(lookOf(h, 0), { t: 1, mv: false, up: false, atk: 0 })), x]); D3.end(); } for (const [q, x] of L) if (q) { c.save(); c.beginPath(); c.rect(0, 0, 128, 98); c.clip(); c.translate(x, 172); c.scale(2.4, 2.4); D3.put(c, q, 0, 0); c.restore(); } if (!L.length) for (const [x, h] of [[40, 1], [86, 0]]) { c.save(); c.translate(x, 172); c.scale(2.4, 2.4); human(c, lookOf(h, 0), { t: 1, mv: false, up: false, atk: 0 }); c.restore(); } });
}
function initDaily() { $('bdaily').onclick = openDaily; $('btasks').onclick = openTasks; $('box').onclick = e => { if (e.target.id !== 'boxok') hitBox(); }; $('box').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); BOX.st === 'done' ? shutBox() : hitBox(); } }; $('boxok').onclick = shutBox; setInterval(dayTick, 700); }
