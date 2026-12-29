// Mașina: pe fiecare hartă stă încuiată într-un hangar. Cheia ei e într-un cufăr roșu, arătat pe harta mică.
// Cu ea mergi repede și lovești dușmanii. Gazda (sau jocul de unul singur) o mișcă, prietenii o văd.
const HGW = 5, HGB = 5, HGH = 8; // locul hangarului, în casete: 5 lățime, 5 rânduri de clădire, 3 rânduri de drum în față
// alege un loc pentru hangar, îl sapă în hartă, îl leagă de cel mai apropiat drum și alege unde stă cheia
function carveCar(g, m, start, arena, door, spots, up) {
  const I = (x, y) => y * W + x, away = (p, x, y) => Math.hypot(Math.max(x - p.x, 0, p.x - x - HGW + 1), Math.max(y - p.y, 0, p.y - y - HGH + 1)), fort = m.kind === 'fort', dA = (x, y) => fort ? Math.max(Math.abs(x - arena.x), Math.abs(y - arena.y)) : Math.hypot(x - arena.x, y - arena.y), R0 = flow(g, start.x, start.y), L = [];
  const near = new Int16Array(W * H).fill(-1), q0 = []; g.forEach((t, i) => { if (t === PATH && R0[i] >= 0) { near[i] = 0; q0.push(i); } }); for (let k = 0; k < q0.length; k++) for (const d of [1, -1, W, -W]) { const n = q0[k] + d; if (near[n] === -1) { near[n] = near[q0[k]] + 1; q0.push(n); } }
  for (let y = 2; y < H - HGH - 2; y++) for (let x = 2; x < W - HGW - 2; x++) {
    if (away(arena, x, y) < 9 || away(start, x, y) < 7 || away(door, x, y) < 5 || spots.some(p => away(p, x, y) < 3.5) || up && (away(up.key, x, y) < 3.5 || x < up.x + UPW + 1 && x + HGW + 1 > up.x && y < up.y + up.h + 3 && y + HGH + 1 > up.y)) continue;
    let c = (x * 6007 + y * 90001 + m.seed * 17) % 89 / 22 + Math.abs(near[I(x + 2, y + 7)] - 2) * .6; for (let b = 0; b < HGH; b++) for (let a = 0; a < HGW; a++) { const t = g[I(x + a, y + b)]; c += t === PATH || t === BRIDGE ? b < HGB ? 3 : .2 : t === LIQ ? .8 : 0; } L.push([c, x, y]);
  }
  L.sort((a, b) => a[0] - b[0]);
  for (const [, x, y] of L) {
    const q = g.slice(); for (let b = 0; b < HGH; b++) for (let a = 0; a < HGW; a++) q[I(x + a, y + b)] = b < HGB ? HANG : PATH;
    // drumul spre hangar: cel mai ieftin, fără să atingă terasa sau arena
    const inn = i => { const a = i % W - x, b = (i / W | 0) - y; return a >= 0 && a < HGW && b >= 0 && b < HGH; }, ok = i => [FLOOR, PATH, SOLID, LIQ, BRIDGE].includes(q[i]) && dA(i % W, i / W | 0) > 7.5, D = new Map([[I(x + 2, y + HGB + 1), 0]]), P = new Map(), open = new Set(D.keys()); let end = -1;
    while (open.size) { let c = -1; for (const o of open) if (c < 0 || D.get(o) < D.get(c)) c = o; open.delete(c); if (!inn(c) && g[c] === PATH && R0[c] >= 0) { end = c; break; } for (const d of [1, -1, W, -W]) { const n = c + d, X = n % W, Y = n / W | 0; if (X < 3 || Y < 3 || X > W - 4 || Y > H - 4 || !ok(n)) continue; const v = D.get(c) + (q[n] === SOLID ? 3 : q[n] === LIQ ? 5 : 1); if (v < (D.get(n) ?? 1e9)) { D.set(n, v); P.set(n, c); open.add(n); } } }
    if (end < 0) continue; for (let c = end; c !== undefined; c = P.get(c)) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const n = c + b * W + a; if (!ok(n) || (n % W) < 2 || n % W > W - 3) continue; if (q[n] === LIQ) q[n] = BRIDGE; else if (q[n] !== BRIDGE) q[n] = PATH; }
    const R = flow(q, start.x, start.y); if (R[I(x + 2, y + HGB + 1)] < 0) continue; let lost = 0; R0.forEach((d, i) => { if (d >= 0 && R[i] < 0 && !inn(i)) lost += g[i] === FLOOR ? 1 : 99; }); if (lost > 14) continue;
    // cheia: departe de hangar și de început, într-un loc deschis
    const K = []; for (let j = 3; j < H - 3; j++) for (let i = 3; i < W - 3; i++) { const n = I(i, j); if (R[n] < 16 || Math.hypot(i - x - 2, j - y - 6) < 17 || dA(i, j) < 10 || spots.some(p => Math.hypot(p.x - i, p.y - j) < 5) || up && Math.hypot(up.key.x - i, up.key.y - j) < 6) continue; let f = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (walk(q[n + b * W + a]) && q[n + b * W + a] !== BRIDGE) f++; if (f === 9) K.push([(i * 7001 + j * 50021 + m.seed * 13) % 101, i, j]); }
    if (!K.length) continue; K.sort((a, b) => a[0] - b[0]); g.set(q); return { x, y, key: { x: K[0][1], y: K[0][2] } };
  }
  return null;
}

/* ---------- starea și comenzile ---------- */
const CARC = ['#9a3f22', '#56616c', '#2f6480', '#3a3438', '#5c6e34', '#5f3c80', '#b8702a', '#c05a80', '#3f7078', '#ad5a1c', '#2c8890', '#8a5a34']; // vopseaua, după lume
const hangar = () => { const U = G.M.car; return U && { x: (U.x + HGW / 2) * T, y: (U.y + HGB) * T }; };
function newCar() { const h = hangar(); return h ? { st: 0, t: 0, x: h.x, y: h.y - 34, a: Math.PI / 2, v: 0, seats: [], spin: 0, turn: 0, r: 28, wheels: 1, dust: 0 } : null; }
function takeCarKey(o) { if (G.ck) return; G.ck = 1; say('You found the car key. The hangar is on the map', 4); num(o.x, o.y, 'Car key', '#ff8a5a'); }
function openHangar() { const c = G.car; if (!c || c.st) return; c.st = 1; c.t = 0; SFX.gate(); say('The hangar is open. Get in the car', 4); }
const seatFree = p => { const c = G.car; return !!c && c.st === 2 && !p.down && !p.ride && c.seats.length < 4 && dist(p, c) < 92; };
function rideOut(p) {
  const c = G.car; p.ride = false; c.seats = c.seats.filter(q => q !== p); p.vx = p.vy = 0; p.inv = Math.max(p.inv, .6);
  for (const ok of [walk, t => t === LIQ && !G.m.lava]) for (const R of [50, 64, 80, 100, 130]) for (let k = 0; k < 12; k++) { const a = c.a + Math.PI / 2 * (k % 2 ? -1 : 1) + (k >> 1) * .5, x = c.x + Math.cos(a) * R, y = c.y + Math.sin(a) * R * .8; if (!hitWall(p, x, y) && ok(tile(x, y)) && !G.ps.some(q => q !== p && !q.ride && Math.hypot(q.x - x, q.y - y) < 20)) { p.x = x; p.y = y; return; } }
}
// urcă sau coboară; în doi pe același ecran, amândoi odată
function carUse(p) {
  const c = G.car; if (!c || p.down) return; const L = duo() ? G.ps.filter(q => !q.down) : [p]; if (p.ride) { L.forEach(q => q.ride && rideOut(q)); SFX.zip(); return; }
  if (!seatFree(p)) return; for (const q of L) { q.ride = true; q.x = c.x; q.y = c.y; q.dash = q.lunge = 0; c.seats.push(q); } SFX.power(); say(touching() ? 'Drag to drive. Run the enemies over' : 'Drive with the move keys. Run the enemies over', 3);
}
function carPress() { if (mode !== 'play' || BAG.up || MAP.up || !G.car) return; const p = duo() ? G.ps.find(q => q.ride) || G.ps.find(seatFree) || G.me : G.me; if (guest()) { NET.nc = (NET.nc || 0) + 1; NET.acc = 9; } else as(p, () => carUse(p)); }
// botul și spatele mașinii: o ating copacii și zidurile
// camera se uită de sus, aplecată: pe pământ mașina e întoarsă altfel decât se vede direcția pe ecran
const CTILT = .408, carYaw = a => Math.atan2(Math.cos(a), Math.sin(a) / CTILT), carG = a => Math.atan2(Math.sin(a) / CTILT, Math.cos(a)), carA = g => Math.atan2(Math.sin(g) * CTILT, Math.cos(g)), angTo = q => { q %= TAU; return q > Math.PI ? q - TAU : q < -Math.PI ? q + TAU : q; };
const carEnds = (c, x, y) => { const g = carG(c.a); return [1, -1].some(k => { const e = { r: 13, wheels: 1 }; return hitWall(e, x + Math.cos(g) * 34 * k, y + Math.sin(g) * 15 * k); }); };
// ajutor la volan: din direcțiile apropiate de cea cerută, o alege pe cea care rămâne pe mijlocul drumului și nu dă în copaci
function roadAim(c, want, wide) {
  const road = (x, y) => { const k = tile(x, y); return k === PATH || k === BRIDGE; }; let b = -1e9, A = want;
  for (let i = -6; i <= 6; i++) { const o = i * (wide ? .26 : .1), a = want + o, C = Math.cos(a), Z = Math.sin(a); let s = -Math.abs(o) * (wide ? 2 : 4.6); for (const [R, w] of [[45, .8], [85, 1], [130, .9], [180, .7]]) { const x = c.x + C * R, y = c.y + Z * R; if (hitWall({ r: 24, wheels: 1, dry: 1 }, x, y)) { s -= R < 100 ? 4 : 1.6; if (R < 100) break; } else if (road(x, y)) s += w * ((road(x - Z * 34, y + C * 34) ? .5 : 0) + (road(x + Z * 34, y - C * 34) ? .5 : 0) + .4); } if (wide && c.road !== undefined && Math.abs(angTo(a - c.road)) < .3) s += 1.2; if (s > b) { b = s; A = a; } }
  return A;
}
function carMove(c, dx, dy) { const was = carEnds(c, c.x, c.y), ok = (x, y) => !hitWall(c, x, y) && (was || !carEnds(c, x, y)); let r = true; if (dx) { if (ok(c.x + dx, c.y)) c.x += dx; else r = false; } if (dy) { if (ok(c.x, c.y + dy)) c.y += dy; else r = false; } return r; }
// urmele roților din spate, din loc în loc
function carTracks(c, g) { const S = G.steps ||= []; if (c.mx !== undefined && Math.hypot(c.x - c.mx, c.y - c.my) < 9) return; c.mx = c.x; c.my = c.y; if ([BRIDGE, LIQ].includes(tile(c.x, c.y))) return; for (const q of [-1, 1]) S.push({ x: c.x - Math.cos(g) * 30 - Math.sin(g) * 22 * q, y: c.y + 7 + (-Math.sin(g) * 30 + Math.cos(g) * 22 * q) * CTILT, a: c.a, z: 1.15, t: G.t }); }
function carRoll(c) { // iese singură din hangar, după ce se ridică ușa
  const h = hangar(), k = clamp((c.t - 1) / 1.1, 0, 1), e = k * k * (3 - 2 * k), y = h.y - 34 + 100 * e; c.v = k > 0 && k < 1 ? 100 : 0; c.spin += (y - c.y) / 11; c.x = h.x; c.y = y; c.a = Math.PI / 2; return k >= 1;
}
function carStep(dt) {
  const c = G.car; if (!c) return; if (c.st < 1) { // hangar încuiat
    const h = hangar(), p = G.ps.find(p => !p.down && Math.abs(p.x - h.x) < 90 && p.y > h.y - 20 && p.y < h.y + 62); G.hint2 = Math.max(0, (G.hint2 || 0) - dt); if (p) { if (G.ck) openHangar(); else if (!G.hint2) { G.hint2 = 6; say('The hangar is locked. The car key is in the red chest on the map', 3.5); } } return; }
  if (c.st === 1) { c.t += dt; if (carRoll(c)) { c.st = 2; c.v = 0; } return; }
  for (const p of [...c.seats]) if (!G.ps.includes(p)) c.seats.splice(c.seats.indexOf(p), 1); else if (p.down) rideOut(p);
  const d = c.seats[0], i = d?.ci || { x: 0, y: 0 }, l = d ? Math.min(1, Math.hypot(i.x, i.y)) : 0; c.st2 ??= 0; c.rev = Math.max(0, (c.rev || 0) - dt); c.wait = Math.max(0, (c.wait || 0) - dt);
  // roțile din față virează, iar mașina se rotește doar cât merge, în jurul punții din spate, ca una adevărată
  let g = carG(c.a), top = 0, aim = 0; if (l > .15) {
    const want = Math.atan2(i.y, i.x); c.look = (c.look || 0) - dt; if (c.look <= 0 || c.want === undefined || Math.abs(angTo(want - c.want)) > .12) { c.look = .07; c.want = want; c.road = roadAim(c, want, c.jam > .3 || c.wide > 0); } c.lead = c.lead === undefined ? c.road : c.lead + angTo(c.road - c.lead) * (1 - Math.exp(-dt * 12));
    const q = angTo(carG(c.lead) - g), Q = Math.abs(q), M = .75 / (1 + Math.abs(c.v) / 400); if (!c.rev && !c.wait && (Q > 2.1 && c.v < 40 || c.jam > .35)) { c.rev = .95; c.jam = 0; c.wide = 3; c.v = Math.min(c.v, 0); } if (c.rev && Q < 1 && c.rev < .6) c.rev = 0;
    if (c.rev) { top = -95; aim = -Math.sign(q || 1) * M; c.wait = 1; } else { top = (c.deep > .25 ? 105 : 250) * l * (1 - .58 * Math.min(1, Q / 1.5)); aim = clamp(q * 1.5, -M, M); }
    c.v += (top - c.v) * (1 - Math.exp(-dt * (Math.abs(top) < Math.abs(c.v) || top * c.v < 0 ? 3.4 : 1.7)));
  } else { c.v *= Math.exp(-dt * 2.3); c.want = c.lead = undefined; c.rev = c.jam = 0; }
  c.st2 += clamp(aim - c.st2, -5 * dt, 5 * dt); c.turn = clamp(c.st2, -.6, .6); if (l <= .15 && Math.abs(c.v) < 4) c.v = 0; c.wide = Math.max(0, (c.wide || 0) - dt);
  // merge cu adevărat? dacă în .5 s abia s-a mișcat, e blocată și dă înapoi
  if (l > .15 && !c.rev && !c.wait) { c.pt = (c.pt || 0) + dt; if (c.pt > .5) { if (c.px !== undefined && Math.hypot(c.x - c.px, c.y - c.py) < 7) c.jam = 1; c.pt = 0; c.px = c.x; c.py = c.y; } } else { c.pt = 0; c.px = undefined; }
  // după o întoarcere botul poate intra puțin într-un copac: mașina se dă singură înapoi
  for (const k of [1, -1]) { const e = { r: 13, wheels: 1 }; if (hitWall(e, c.x + Math.cos(g) * 30 * k, c.y + Math.sin(g) * 13 * k)) { const x = -Math.cos(c.a) * k * 90 * dt, y = -Math.sin(c.a) * k * 90 * dt; if (!hitWall(c, c.x + x, c.y)) c.x += x; if (!hitWall(c, c.x, c.y + y)) c.y += y; if (c.v * k > 50) c.v = 50 * k; } }
  const n = Math.ceil(Math.abs(c.v) * dt / 7) || 0; let hit = false; for (let j = 0; j < n; j++) { const e = c.v * dt / n, w = e * Math.tan(c.st2) / 61, a = c.a, g1 = g + w, f = 1 - .16 * Math.abs(Math.sin(c.a)); c.a = carA(g1); if (carMove(c, Math.cos(c.a) * e * f + (Math.cos(g1) - Math.cos(g)) * 30, Math.sin(c.a) * e * f + (Math.sin(g1) - Math.sin(g)) * 30 * CTILT)) g = g1; else { hit = true; g = carG(c.a); } }
  if (hit && c.rev && c.v < 0) { c.rev = 0; c.wait = 1.2; } c.jam = hit && l > .15 ? (c.jam || 0) + dt : Math.max(0, (c.jam || 0) - dt * .5);
  if (hit) { if (c.v > 185) { SFX.boom(); G.shake = calm ? 0 : 6; bits(c.x + Math.cos(c.a) * 44, c.y + Math.sin(c.a) * 22, '#ffcf6a', 10, 170); } c.v *= Math.exp(-dt * 9) * (c.v > 185 ? .5 : 1); } c.spin += c.v * dt / 10.4; carTracks(c, g);
  // lovește ce are în față
  if (d && c.v > 70) as(d, () => { for (const f of [...all()]) { if (f.ram > G.t || ![0, 30, -30].some(k => Math.hypot(f.x - c.x - Math.cos(c.a) * k, (f.y - c.y - Math.sin(c.a) * k * .7) * 1.15) < f.r + 23)) continue; f.ram = G.t + (f.boss ? .9 : .4); const v = c.v; hurt(f, power() * (f.boss ? 1.6 : 1.2) * (.6 + v / 110), c.x - Math.cos(c.a) * 40, c.y - Math.sin(c.a) * 40, 260 + v * .9); c.v *= f.boss ? .3 : f.hp > 0 ? .84 : .93; if (!calm) G.shake = Math.max(G.shake, f.boss ? 7 : 3.5); tone(120, .16, 'square', .09, 48); if (mode !== 'play') return; } });
  for (const p of c.seats) { p.x = c.x; p.y = c.y; p.mv = false; p.fx = Math.cos(c.a); p.fy = Math.sin(c.a); if (Math.abs(p.fx) > .2) p.face = Math.sign(p.fx); }
}
// prietenul din rețea: mașina alunecă lin spre locul trimis de gazdă
function carGuest(dt) {
  const c = G.car; if (!c || !c.st) return; if (c.st === 1) { c.t += dt; carRoll(c); return; } if (c.tx === undefined) return; const k = 1 - Math.exp(-dt * 13), far = Math.hypot(c.tx - c.x, c.ty - c.y) > 300; c.x += (c.tx - c.x) * (far ? 1 : k); c.y += (c.ty - c.y) * (far ? 1 : k); let q = (c.ta - c.a) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; c.a += q * k; c.turn += (clamp(q * 3, -.5, .5) - c.turn) * k * .5; c.spin += c.v * dt / 11; for (const p of c.seats) { p.x = c.x; p.y = c.y; p.mv = false; p.fx = Math.cos(c.a); p.fy = Math.sin(c.a); }
}
const carOut = () => { const c = G.car; return c ? [c.st, R1(c.x), R1(c.y), R1(c.a % TAU * 100), R1(c.v), 0, 0, G.ck ? 1 : 0, c.seats.map(p => G.ps.indexOf(p))] : 0; };
function carIn(s, fresh) {
  const c = G.car; if (!c || !Array.isArray(s)) return; if (s[7] && !G.ck) { if (fresh) G.ck = 1; else takeCarKey(G.loot.find(o => o.ck) || G.me); } const st = clamp(N(s[0]) | 0, 0, 2);
  if (st === 1 && !c.st) openHangar(); if (st === 2 && c.st < 2) { c.st = 2; c.x = N(s[1]); c.y = N(s[2]); c.a = N(s[3]) / 100; } if (st < 2) return; c.tx = clamp(N(s[1]), 0, W * T); c.ty = clamp(N(s[2]), 0, H * T); c.ta = N(s[3]) / 100; c.v = clamp(N(s[4]), -200, 700);
  c.seats = (Array.isArray(s[8]) ? s[8] : []).slice(0, 4).map(i => G.ps[i | 0]).filter(Boolean); for (const p of G.ps) p.ride = c.seats.includes(p);
}
// praful din urma roților
function carDust(dt) {
  const c = G.car, L = G.dusts ||= []; for (const p of L) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.g * dt; } G.dusts = L.filter(p => p.l > 0); if (!c || c.st < 1 || calm || c.v < 60 || (c.dust -= dt * (c.v / 200 + Math.abs(c.turn) * 2)) > 0) return; c.dust = .045;
  const wet = [BRIDGE, LIQ].includes(tile(c.x, c.y)); if (wet) return; for (const k of [-1, 1]) { const x = c.x - Math.cos(c.a) * 40 + Math.sin(c.a) * 20 * k, y = c.y + 6 - Math.sin(c.a) * 20 - Math.cos(c.a) * 9 * k; if (G.dusts.length < 46) G.dusts.push({ x, y, vx: -Math.cos(c.a) * 34 + Math.random() * 30 - 15, vy: -Math.sin(c.a) * 24 - 10 * Math.random(), r: 6 + Math.random() * 5, g: 26 + c.v * .05, l: .75, m: .75 }); }
}
const dustC = () => G.dustC ||= shift(G.m.path2 || G.m.path, 0, 1.3, .5);
function drawDust(c, land) { for (const p of G.dusts || []) { const a = p.l / p.m * .42; if (land) LAND.halo(p.x, p.y, p.r * 1.7, dustC(), Math.min(1, a * 2.2)); else { c.globalAlpha = a; ell(c, p.x, p.y, p.r, p.r * .72, dustC()); c.globalAlpha = 1; } } }

/* ---------- motorul ---------- */
let ENG = null;
function carSound() {
  const c = G?.car, on = !!c && mode === 'play' && !save.mute && AC && AC.state === 'running' && (c.seats.length > 0 || c.st === 1 && c.t > .9); if (!on && !ENG) return;
  if (!ENG) { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(AC.destination); o.start(); o2.start(); ENG = { o, o2, f, g }; }
  const t = AC.currentTime, v = on ? Math.abs(c.v) : 0, h = 44 + v * .17; ENG.o.frequency.setTargetAtTime(h, t, .08); ENG.o2.frequency.setTargetAtTime(h * .502, t, .08); ENG.f.frequency.setTargetAtTime(260 + v * 1.6, t, .1); ENG.g.gain.setTargetAtTime(on ? .035 + v * .00005 : 0, t, .07);
}

/* ---------- butoanele ---------- */
// butonul mașinii: ramă de crom cu nituri și sticlă închisă; volan la urcare, ușă deschisă la coborâre
function carButton(v, out) {
  const c = v.getContext('2d'), lg = (a, b, K) => { const g = c.createLinearGradient(0, a, 0, b); K.forEach((k, i) => g.addColorStop(i / (K.length - 1), k)); return g; }, disc = (r, f, y = 50) => { c.fillStyle = f; c.beginPath(); c.arc(50, y, r, 0, TAU); c.fill(); }; c.setTransform(2.4, 0, 0, 2.4, 0, 0); c.clearRect(0, 0, 100, 100); c.lineCap = c.lineJoin = 'round';
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 9; c.shadowOffsetY = 5; disc(45, '#15110f', 49); c.restore();
  disc(45.5, lg(4, 95, ['#fbfdff', '#a9b2ba', '#59616a', '#d3dade', '#6d757d', '#2c3137']), 49); disc(40.5, lg(9, 90, ['#23272c', '#8b949b', '#eef2f4']), 49); disc(38.6, '#0b0908', 49);
  const g = c.createRadialGradient(50, 34, 4, 50, 49, 38); (out ? ['#e2503a', '#a3241a', '#4b0b0a'] : ['#5b8f3c', '#33622a', '#122b14']).forEach((k, i) => g.addColorStop(i / 2, k)); disc(37.4, g, 49);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16, x = 50 + Math.cos(a) * 43, y = 49 + Math.sin(a) * 43; c.fillStyle = '#23272b'; c.beginPath(); c.arc(x, y + .4, 1.5, 0, TAU); c.fill(); c.fillStyle = '#f2f5f7'; c.beginPath(); c.arc(x - .3, y - .3, .8, 0, TAU); c.fill(); }
  c.save(); c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 5; c.shadowOffsetY = 4; const st = (w, k, P) => { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  if (!out) { // volan: cerc îmbrăcat în piele, trei spițe de metal, claxon
    const m = lg(18, 58, ['#fff', '#aeb6bc', '#e6eaed']); st(5, m, [[33, 37], [67, 37]]); st(5, m, [[50, 38], [50, 55]]); c.lineWidth = 5.6; c.strokeStyle = '#1b1512'; c.beginPath(); c.arc(50, 38, 18, 0, TAU); c.stroke(); c.shadowColor = 'transparent'; c.lineWidth = 3.6; c.strokeStyle = lg(18, 58, ['#c98a4c', '#7c4a24', '#5a3216']); c.stroke(); c.lineWidth = .9; c.strokeStyle = 'rgba(255,236,205,.75)'; c.beginPath(); c.arc(50, 38, 19, -2.6, -.6); c.stroke();
    disc(6.6, '#1b1512', 38); disc(5.4, lg(32, 44, ['#ffe08a', '#c8862a']), 38);
  } else { // ușă deschisă și săgeata spre afară
    st(3.4, '#fff3df', [[46, 18], [33, 18], [33, 57], [46, 57]]); c.fillStyle = '#fff3df'; c.beginPath(); c.moveTo(33, 18); c.lineTo(43, 22.5); c.lineTo(43, 61); c.lineTo(33, 57); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = '#7d1a12'; c.beginPath(); c.arc(40.4, 41, 1.4, 0, TAU); c.fill();
    c.shadowColor = 'rgba(0,0,0,.65)'; st(6, '#ffd45a', [[50, 38], [66, 38]]); c.fillStyle = '#ffd45a'; c.beginPath(); c.moveTo(63, 27.5); c.lineTo(76, 38); c.lineTo(63, 48.5); c.closePath(); c.fill();
  } c.restore();
  // luciul sticlei
  c.save(); c.beginPath(); c.arc(50, 49, 37.4, 0, TAU); c.clip(); const s = c.createLinearGradient(0, 11, 0, 45); s.addColorStop(0, 'rgba(255,255,255,.34)'); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.beginPath(); c.ellipse(50, 22, 33, 17, 0, 0, TAU); c.fill(); c.restore();
}
function carHud() {
  const b = $('pc'), c = G.car, p = duo() ? G.ps.find(q => q.ride) || G.ps[0] : G.me, ride = !!p.ride, on = !!c && (ride || (duo() ? G.ps.some(seatFree) : seatFree(p))), sig = [on, ride].join(); if (b.sig !== sig) { b.sig = sig; b.hidden = !on; $('kcar').hidden = !on; $('kcarn').textContent = ride ? 'get out' : 'drive'; b.lastChild.textContent = ride ? 'Get out' : 'Drive'; if (on) carButton(b.firstChild, ride); document.body.classList.toggle('drive', ride); }
  if ($('ckeyi').hidden === !!(G.ck && c && !c.st)) $('ckeyi').hidden = !(G.ck && c && !c.st);
}

/* ---------- desene ---------- */
const carGlyph = (c, k, col) => { c.save(); c.scale(k, k); c.fillStyle = col; c.beginPath(); c.moveTo(-13, 5); c.lineTo(-13, -1); c.lineTo(-7, -2.5); c.lineTo(-3, -8); c.lineTo(5, -8); c.lineTo(8, -2.5); c.lineTo(13, -1); c.lineTo(13, 5); c.closePath(); c.fill(); for (const x of [-7.5, 7.5]) { c.fillStyle = '#2a1220'; c.beginPath(); c.arc(x, 5, 4.6, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, 5, 3, 0, TAU); c.fill(); } c.restore(); };
const carIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#2a1220'); c.save(); c.translate(x, y); carGlyph(c, r / 19, G.car?.st ? '#9be36a' : '#fff3df'); c.restore(); };
const carKeyIcon = (c, x, y, r) => { ell(c, x, y, r, r, '#fff3df'); ell(c, x, y, r * .86, r * .86, '#b3261c'); c.save(); c.translate(x - r * .12, y - r * .08); keyArt(c, r / 16); c.restore(); };
function carChestArt(c, x, y, open, b) { // cufăr de scule, roșu
  if (!open) for (let i = 0; i < 3; i++) ell(c, x, y - 8, 40 - i * 9, 40 - i * 9, 'rgba(255,110,70,.14)'); ell(c, x, y + 14, 26, 7, 'rgba(0,0,0,.34)'); box(c, x - 23, y - 7, 46, 22, 2, '#a8241a'); for (const q of [0, 7, 14]) box(c, x - 20, y - 4 + q * .9, 40, 5, 1, '#c23526');
  if (open) { box(c, x - 23, y - 24, 46, 12, 3, '#7c1810'); box(c, x - 21, y - 12, 42, 7, 1, '#140808'); } else { box(c, x - 24, y - 19, 48, 13, 4, '#cf3b2a'); box(c, x - 9, y - 25, 18, 4, 2, '#3c3a42'); for (const q of [-9, 6]) box(c, x + q, y - 25, 3, 7, 1, '#3c3a42'); box(c, x - 5, y - 10, 10, 9, 2, '#d8dce0'); }
  for (const q of [-23, 18]) box(c, x + q, y - 6, 5, 21, 1, '#c9ced2'); if (!open) { c.save(); c.translate(x - 2, y - 40 + b); keyArt(c, 1.25); c.restore(); }
}
// hangarul: tablă ondulată, acoperiș rotund, uşă care se ridică; (0, 0) e mijlocul peretelui din față, jos
function hangarArt(c) {
  const b = G.m.b, r = rng(G.m.seed + 40), base = { 2: '#7d8a92', 3: '#4c4448', 6: '#b08a5c', 7: '#c88aa4', 10: '#a8a08a', 5: '#5a5670', 8: '#5c6472', 9: '#6a6052', 11: '#75614c' }[b] || '#77807a', col = k => shift(base, 0, k), arch = dy => { c.beginPath(); c.moveTo(-118, dy); c.lineTo(-118, dy - 38); c.ellipse(0, dy - 38, 118, 78, 0, Math.PI, TAU); c.lineTo(118, dy); c.closePath(); };
  lit(() => {
    ell(c, 0, 4, 128, 12, 'rgba(0,0,0,.4)');
    for (let j = 146; j > 0; j -= 2) { const q = .5 + .5 * Math.cos(j / 8 * TAU), z = .62 + q * .42, g = c.createLinearGradient(-118, 0, 118, 0); g.addColorStop(0, col(z * .86)); g.addColorStop(.26, col(z * 1.36)); g.addColorStop(.5, col(z * 1.08)); g.addColorStop(.8, col(z * .7)); g.addColorStop(1, col(z * .44)); arch(-j); c.fillStyle = g; c.fill(); }
    // rugină și petice pe acoperiș
    for (let i = 0; i < 26; i++) { const x = -96 + r() * 192, up = 38 + 78 * Math.sqrt(1 - (x / 118) ** 2), y = -up - 6 - r() * 132, h = 6 + r() * 26; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(122,56,20,${.2 + r() * .35})`); g.addColorStop(1, 'rgba(122,56,20,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + r() * 7, h); }
    for (const [x, y, w, h] of [[-62, -188, 30, 20], [34, -160, 26, 24]]) { box(c, x, y, w, h, 1, col(.95)); for (const a of [2, w - 3]) for (const e of [2, h - 3]) ell(c, x + a, y + e, 1, 1, '#2a2624'); }
    for (const [x, y] of [[-30, -222], [44, -206]]) { ell(c, x, y + 5, 11, 4, 'rgba(0,0,0,.4)'); box(c, x - 6, y - 8, 12, 13, 2, col(.8)); ell(c, x, y - 9, 9, 4, col(1.25)); }
    // peretele din față
    c.save(); arch(0); c.clip(); for (let x = -120; x < 120; x += 6) { const g = c.createLinearGradient(x, 0, x + 6, 0); g.addColorStop(0, col(.7)); g.addColorStop(.35, col(1.2)); g.addColorStop(1, col(.62)); c.fillStyle = g; c.fillRect(x, -120, 6.3, 122); } const s = c.createLinearGradient(0, -118, 0, 0); s.addColorStop(0, 'rgba(255,240,210,.12)'); s.addColorStop(1, 'rgba(12,6,4,.42)'); c.fillStyle = s; c.fillRect(-120, -120, 240, 122);
    for (let i = 0; i < 20; i++) { const x = -116 + r() * 230, y = -100 + r() * 70, h = 14 + r() * 40, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(128,58,20,${.25 + r() * .35})`); g.addColorStop(1, 'rgba(128,58,20,0)'); c.fillStyle = g; c.fillRect(x, y, 1.5 + r() * 5, h); } c.restore();
    arch(0); c.lineWidth = 6; c.strokeStyle = col(.5); c.stroke(); arch(-1.5); c.lineWidth = 2; c.strokeStyle = col(1.45); c.stroke();
    // interiorul, tocul ușii cu dungi galbene, ferestrele
    { const g = c.createLinearGradient(0, -80, 0, 2); g.addColorStop(0, '#080606'); g.addColorStop(.7, '#1b1512'); g.addColorStop(1, '#3a2c20'); c.fillStyle = g; c.fillRect(-64, -78, 128, 80); c.fillStyle = 'rgba(255,190,100,.12)'; c.beginPath(); c.moveTo(-8, -78); c.lineTo(8, -78); c.lineTo(46, 2); c.lineTo(-46, 2); c.fill(); for (const x of [-56, 44]) for (const y of [-60, -44]) box(c, x, y, 12, 3, 0, '#4a3a2c'); }
    for (const x of [-71, 64]) box(c, x, -80, 7, 82, 1, '#4a4c52'); box(c, -74, -90, 148, 12, 1, '#2c2a2c'); c.save(); c.beginPath(); c.rect(-73, -89, 146, 10); c.clip(); for (let x = -90; x < 90; x += 16) poly(c, [[x, -78], [x + 8, -78], [x + 18, -90], [x + 10, -90]], '#e0a62a'); c.restore();
    for (const x of [-42, -14, 14]) { box(c, x, -109, 28, 15, 1, '#3c3a3e'); box(c, x + 2, -107, 24, 11, 0, '#ffd48a'); line(c, [[x + 14, -107], [x + 14, -96]], '#3c3a3e', 1.4); }
    box(c, 78, -72, 32, 22, 2, '#a8281c'); box(c, 79.5, -70.5, 29, 19, 1.5, '#c23a28'); for (const q of [-1, 1]) { box(c, q * 92 - 7, -90, 14, 5, 2, '#3a3a40'); ell(c, q * 92, -84, 5, 2.6, '#fff0b8'); }
    // cauciucuri, butoi și ladă lângă perete
    for (let i = 0; i < 3; i++) { ell(c, -97, 5 - i * 8, 16, 7.5, '#17161a'); ell(c, -97, 3 - i * 8, 15, 6.6, '#2b2a30'); ell(c, -97, 3 - i * 8, 7, 3, '#0c0b0e'); } box(c, 84, -28, 24, 34, 3, '#8a3a1e'); for (const y of [-20, -8]) box(c, 83, y, 26, 2.4, 1, '#5a2410'); ell(c, 96, -28, 12, 4.4, '#a85030'); box(c, 106, -10, 18, 17, 1, '#7a5a38'); line(c, [[107, -9], [123, 6]], '#4e3820', 2);
    if (b === 2 || b === 7) { const w = b === 7 ? '#ffe4ee' : '#f2f7fb'; const X = y => [-74 + Math.sin(y * .09) * 9 + Math.sin(y * .21) * 5, 52 + Math.sin(y * .07 + 2) * 12 + Math.sin(y * .19) * 5], top = x => 38 + 78 * Math.sqrt(1 - (x / 118) ** 2); c.save(); c.beginPath(); for (let j = 150; j > 2; j -= 4) { const x = X(j)[0]; c.lineTo(x, -top(x) - j - 3); } for (let x = -74; x < 56; x += 5) c.lineTo(x, -top(x) + 3 + Math.sin(x * .3) * 2.5); for (let j = 2; j < 150; j += 4) { const x = X(j)[1]; c.lineTo(x, -top(x) - j - 3); } for (let x = 50; x > -76; x -= 5) c.lineTo(x, -top(x) - 151); c.closePath(); const g = c.createLinearGradient(-90, 0, 66, 0); g.addColorStop(0, shift(w, 0, .82)); g.addColorStop(.35, w); g.addColorStop(.7, shift(w, 0, .95)); g.addColorStop(1, shift(w, 0, .74)); c.shadowColor = 'rgba(10,14,30,.5)'; c.shadowBlur = 6; c.shadowOffsetY = 4; c.fillStyle = g; c.fill(); c.shadowColor = 'transparent'; c.clip(); for (let i = 0; i < 40; i++) { const x = -80 + r() * 130, y = -top(x) - r() * 146; c.fillStyle = shift(w, 0, r() < .5 ? .9 : 1.04); c.globalAlpha = .28; c.beginPath(); c.ellipse(x, y, 9 + r() * 14, 3 + r() * 4, x / 160, 0, TAU); c.fill(); } c.restore(); for (let i = 0; i < 9; i++) { const x = -60 + i * 14, y = -38 - 78 * Math.sqrt(1 - (x / 118) ** 2); poly(c, [[x - 3, y], [x + 3, y], [x, y + 9 + r() * 9]], w); } }
    if ([0, 4, 8].includes(b)) for (let i = 0; i < 70; i++) { const q = r() < .5 ? -1 : 1, y = -8 - r() * 84, x = q * (106 + r() * 14 - Math.max(0, -y - 50) * .5), k = [.6, .85, 1.1][r() * 3 | 0]; ell(c, x, y, 5 + r() * 4, 3.4 + r() * 2, shift(b === 8 ? '#4a6a70' : '#4c6a30', 0, k), r() * 3); }
  }); c.save(); c.translate(94, -61); carGlyph(c, .82, '#fff3df'); c.restore();
}
function hangarDoor(c) { // ușa rulantă, cu lacăt; (0, 0) e marginea de sus
  const r = rng(9); lit(() => { for (let i = 0; i < 11; i++) { const y = i * 7.2, g = c.createLinearGradient(0, y, 0, y + 7.2); g.addColorStop(0, '#c2bfb4'); g.addColorStop(.4, '#96948c'); g.addColorStop(1, '#4e4c4a'); c.fillStyle = g; c.fillRect(-64, y, 128, 7.3); } for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(128,58,20,${.12 + r() * .25})`; c.fillRect(-62 + r() * 120, r() * 50, 2 + r() * 6, 8 + r() * 22); }
    c.save(); c.beginPath(); c.rect(-64, 68, 128, 11); c.clip(); c.fillStyle = '#26221f'; c.fillRect(-64, 68, 128, 11); for (let x = -80; x < 80; x += 16) poly(c, [[x, 79], [x + 8, 79], [x + 18, 68], [x + 10, 68]], '#e0a62a'); c.restore();
    c.lineWidth = 3; c.strokeStyle = '#c8ccd2'; c.beginPath(); c.arc(0, 53, 6.5, Math.PI, 0); c.stroke(); box(c, -10, 53, 20, 16, 3, '#d8a23a'); }); for (let i = -5; i < 6; i++) if (Math.abs(i) > 1) { c.lineWidth = 1.8; c.strokeStyle = '#d0d4d8'; c.beginPath(); c.ellipse(i * 7, 57 + (5 - Math.abs(i)) * .8, 4.4, 2.5, 0, 0, TAU); c.stroke(); } ell(c, 0, 59, 2.4, 2.4, '#3a2410'); box(c, -1.1, 60, 2.2, 5.5, 0, '#3a2410');
}
let HGA = {}; // fără placă video: desenele hangarului, păstrate
function drawHangar(c, Q, land, inUp) {
  const h = hangar(); if (!h || !inUp(h.x, h.y - 120, 134, 160)) return; const art = (k, w, H0, ox, oy, fn, z) => HGA[k] ||= LAND.art(w, H0, ox, oy, fn, z)(), k0 = 'hangar' + G.mi, o = k => clamp(k, 0, 1), t = G.car.st > 1 ? 1 : G.car.st ? o(G.car.t) : 0, d = 1 - t * .9; if (HGA.mi !== G.mi) HGA = { mi: G.mi };
  if (DECOR.ok()) { const n = '#c3c8bd'; Q.push([h.y - 60, () => { DECOR.put(c, land, 'hangar', h.x, h.y, 1, 1, n); if (land) for (const q of [-1, 1]) LAND.halo(h.x + q * 82, h.y - 54, 40, '#ffd890', .6); }]); Q.push([h.y + 1, () => { if (land) LAND.spr('hdoor', () => DECOR.art('hdoor', n), -64, 0, 128, 80, h.x, h.y - 78, 1, 1, 0, d); else c.drawImage(DECOR.get('hdoor', n), h.x - 64, h.y - 78, 128, 80 * d); }]); return; }
  Q.push([h.y - 60, () => { if (land) { LAND.spr(k0, LAND.art(268, 290, 134, 266, hangarArt, 1.6), -134, -266, 268, 290, h.x, h.y); for (const q of [-1, 1]) LAND.halo(h.x + q * 92, h.y - 80, 40, '#ffd890', .6); } else c.drawImage(art('b', 268, 290, 134, 266, hangarArt, 1.6), h.x - 134, h.y - 266, 268, 290); }]);
  Q.push([h.y + 1, () => { if (land) LAND.spr('hdoor', LAND.art(128, 80, 64, 0, hangarDoor, 2), -64, 0, 128, 80, h.x, h.y - 78, 1, 1, 0, d); else c.drawImage(art('d', 128, 80, 64, 0, hangarDoor, 2), h.x - 64, h.y - 78, 128, 80 * d); }]);
}
// mașina 3D; fără placă video se desenează din cutii simple
function drawCar(c, Q, three, Z3, land, inUp, put) {
  const k = G.car; if (!k || !k.st || k.st === 1 && k.t < .15 || !inUp(k.x, k.y - 20, 110, 90)) return; const lights = k.seats.length > 0 || k.st === 1, s = { t: G.t, spin: k.spin, turn: k.turn, v: k.v, lights, paint: CARC[G.m.b] || CARC[0], who: k.seats.map(p => p.look) }, q3 = three && D3.add(Z3, carYaw(k.a), 1.95, () => D3.pose(k.sus?.[0] || 0, k.sus?.[1] || 0, k.sus?.[2] || 0, k.deep > .05, () => D3.car(s)));
  Q.push([k.y + 14 + (k.top > 2 ? 26 : 0), () => { if (q3 && land) LAND.car(q3, k, lights); else if (q3) put({ x: k.x, y: k.y, hurt: 0, t: 0 }, q3); else carFlat(c, k, s); }]);
}
function carFlat(c, k, s) {
  const C0 = Math.cos(k.a), S0 = Math.sin(k.a), pt = (x, y, z) => [k.x + C0 * z + S0 * x, k.y + 6 + (S0 * z - C0 * x) * .5 - y * .92], B = [], dk = (h, q) => shift(h, 0, q), bx = (x, y, z, a, b, e, col) => B.push([x, y, z, a, b, e, col]);
  ell(c, k.x + 8, k.y + 8, 30 + 26 * Math.abs(C0), 17 + 12 * Math.abs(S0), 'rgba(0,0,0,.35)'); for (const q of [-1, 1]) for (const z of [31, -30]) bx(q * 23, 10, z, 5, 10, 10, '#1d1b1c'); bx(0, 15, 0, 17, 5, 46, '#3a322c'); bx(0, 25, 31, 14, 7, 18, s.paint); bx(0, 21, 50, 12, 8, 2, '#4a4644'); for (const q of [-1, 1]) { bx(q * 13, 26, 51, 3.4, 3.4, 2, s.lights ? '#fff0b8' : '#c8c4b0'); bx(q * 19, 25, -4, 2, 9, 14, s.paint); bx(q * 19, 27, -34, 2, 8, 16, s.paint); bx(q * 23, 23, 31, 5, 3, 13, dk(s.paint, .8)); bx(q * 23, 23, -30, 5, 3, 13, dk(s.paint, .8)); bx(q * 16, 42, 10, 1, 10, 1, '#4a4644'); bx(q * 16, 40, -20, 1.4, 12, 1.4, '#4a4644'); } bx(0, 30, -17, 14, 10, 3, '#4a2c1c'); bx(0, 34, -26, 12, 5, 5, '#6a4026'); bx(0, 20, -35, 18, 2, 15, '#7a5a38'); bx(0, 26, -51, 18, 8, 1.5, '#9a6a3a'); bx(0, 34, 30, 5, 4, 7, '#a0a4aa');
  s.who.slice(0, 2).forEach((L, i) => { const x = i ? -8 : 8; bx(x, 36, -8, 6, 9, 5, L.vest || L.shirt); bx(x, 51, -7, 5, 6, 5, L.skin); bx(x, 57, -8, 5.4, 2.4, 5.4, L.hair || '#3a2a20'); });
  B.sort((a, b) => S0 * a[2] - C0 * a[0] + a[1] * .3 - (S0 * b[2] - C0 * b[0] + b[1] * .3)); for (const [x, y, z, a, b, e, col] of B) { const f = (P, q) => { c.fillStyle = dk(col, q); c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...pt(...p)) : c.moveTo(...pt(...p))); c.closePath(); c.fill(); };
    for (const q of [-1, 1]) { if (S0 * q > 0) f([[x - a, y - b, z + e * q], [x + a, y - b, z + e * q], [x + a, y + b, z + e * q], [x - a, y + b, z + e * q]], .78); if (-C0 * q > 0) f([[x + a * q, y - b, z - e], [x + a * q, y - b, z + e], [x + a * q, y + b, z + e], [x + a * q, y + b, z - e]], .92 + q * S0 * .1); } f([[x - a, y + b, z - e], [x + a, y + b, z - e], [x + a, y + b, z + e], [x - a, y + b, z + e]], 1.25); }
  { const P = pt(-15, 28, -48), Q = pt(-15, 82, -50); line(c, [P, Q], '#4a4644', 2); const w = Math.sin(s.t * 9) * 3; poly(c, [Q, [Q[0] - C0 * 32 - 5, Q[1] + w - S0 * 12], [Q[0] - C0 * 30 - 5, Q[1] + 17 + w - S0 * 12], [Q[0], Q[1] + 17]], '#b81c1c'); }
}
// farurile, ca o lanternă mai mare
const lamps = () => { const k = G.car, L = G.ps.filter(p => !p.ride); if (k && k.st && (k.seats.length || k.st === 1)) L.push({ x: k.x, y: k.y, yw: Math.atan2(Math.cos(k.a), Math.sin(k.a)), lamp: true, down: false, car: 1 }); return L; };
