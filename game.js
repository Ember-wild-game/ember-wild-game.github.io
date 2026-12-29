// Logica jocului: hărți generate, luptă, căpetenii, magazin, salvare.
const $ = i => document.getElementById(i), T = 48, W = 76, H = 57; // harta: W pe H casete de T
const FLOOR = 0, PATH = 1, SOLID = 2, LIQ = 3, BRIDGE = 4, GATE = 5, LEDGE = 6, STEP = 7, LOCK = 8, DECK = 9, HANG = 10; // ultimele patru: etajul (floor.js)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const DIFF = [['Easy', .75, .55], ['Normal', 1, 1], ['Hard', 1.3, 1.45]];
const UPS = [['dmg', 'Sharp edge', '+15% attack'], ['hp', 'Armor', '+20 health'], ['spd', 'Swift boots', '+3% speed'], ['cd', 'Charm', 'power recharges 10% faster']];
let save = { coins: 0, up: { dmg: 0, hp: 0, spd: 0, cd: 0 }, open: 0, done: {}, hero: 0, hero2: 1, duo: false, map: 0, diff: 1, mute: false, music: true, bags: {}, skins: {} };
const load = d => { if (d && d.up) { save = { ...save, ...d, up: { ...save.up, ...d.up } }; for (const k in save.done) save.open = Math.max(save.open, Math.min(MAPS.length - 1, +k + 1)); } };
try { load(JSON.parse(localStorage.getItem('taramul-zmeilor'))); } catch { }
const store = () => { const s = JSON.stringify(save); try { localStorage.setItem('taramul-zmeilor', s); } catch { } window.onSave?.(s); window.onCloud?.(); }; // onSave: aplicația de iPhone

/* ---------- sunet ---------- */
let AC;
const wake = () => { try { if (!AC) { AC = window.earlyAC ?? new (window.AudioContext || window.webkitAudioContext)(); AC.addEventListener('statechange', () => music(1)); } if (AC.state !== 'running') AC.resume().catch(() => { }); } catch { } };
function tone(f, d, type = 'triangle', v = .12, to = f, at = 0) {
  if (!AC || save.mute || AC.state !== 'running') return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
}
const SFX = {
  swing: () => tone(420, .1, 'sawtooth', .04, 150), shoot: () => tone(620, .1, 'triangle', .08, 300), hit: () => tone(190, .09, 'square', .06, 80), kill: () => tone(260, .22, 'square', .06, 50),
  hurt: () => tone(150, .25, 'sawtooth', .13, 60), coin: () => { tone(988, .07, 'square', .035); tone(1318, .14, 'square', .035, 1318, .06); }, dash: () => tone(260, .16, 'sine', .12, 700),
  bagIn: () => { tone(320, .3, 'sine', .07, 90); tone(90, .16, 'square', .08, 45, .32); tone(160, .3, 'sawtooth', .03, 900, .62); }, bagOut: () => { tone(900, .28, 'sawtooth', .03, 180); tone(200, .4, 'sine', .08, 760, .36); },
  zip: () => { tone(160, .34, 'sawtooth', .03, 900); tone(240, .2, 'triangle', .05, 120, .34); },
  apple: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .12, f, i * .09)), power: () => tone(140, .5, 'sawtooth', .1, 720), boom: () => tone(110, .35, 'square', .12, 30), gate: () => tone(70, .9, 'sawtooth', .14, 45), heal: () => tone(520, .3, 'sine', .12, 880)
};

/* ---------- harta ---------- */
function noise(r, s) {
  const g = Array.from({ length: 20 * 20 }, r), f = (x, y) => g[(y % 20) * 20 + x % 20];
  return (x, y) => { x /= s; y /= s; const i = x | 0, j = y | 0, e = v => v * v * (3 - 2 * v), u = e(x - i), v = e(y - j); return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v; };
}
function makeMap(m) {
  const r = rng(m.seed), a = noise(r, 3.4), b = noise(r, 5.5), g = new Uint8Array(W * H), I = (x, y) => y * W + x;
  const arena = { x: W - 10, y: 9 }, gate = { x: W - 10, y: 18 }, start = { x: 5, y: H - 6 }, fort = m.kind === 'fort';
  const spots = [[{ x: 8, y: 9 }, { x: 34, y: 25 }, { x: W - 9, y: H - 7 }], [{ x: 9, y: 19 }, { x: 31, y: 9 }, { x: W - 8, y: H - 13 }], [{ x: 7, y: 7 }, { x: 38, y: 37 }, { x: W - 8, y: 39 }]][m.set || 0];
  const dA = (x, y) => fort ? Math.max(Math.abs(x - arena.x), Math.abs(y - arena.y)) : Math.hypot(x - arena.x, y - arena.y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let t = b(x + 9, y + 3) < m.liq ? LIQ : a(x, y) > m.solid ? SOLID : FLOOR;
    if (fort) { const vx = x % 9 === 1, hy = y % 8 === 1; if (vx || hy) t = (vx && y % 8 > 3 && y % 8 < 7) || (hy && x % 9 > 4 && x % 9 < 8) ? FLOOR : SOLID; else if (x % 9 === 5 && y % 8 === 5 && r() < .5) t = SOLID; }
    if (x < 2 || y < 2 || x > W - 3 || y > H - 3) t = SOLID; g[I(x, y)] = t;
  }
  const clear = (p, R) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - p.x, y - p.y) < R && x > 1 && y > 1 && x < W - 2 && y < H - 2) g[I(x, y)] = FLOOR; };
  clear(start, 3.5); spots.forEach(p => clear(p, 3.6)); clear(gate, 2.6);
  // drumuri: cel mai ieftin traseu între puncte, ocolind arena
  const cost = Array.from({ length: W * H }, (_, i) => { const x = i % W, y = i / W | 0; return x < 3 || y < 3 || x > W - 4 || y > H - 4 || dA(x, y) < 8 ? 1e6 : (g[i] === SOLID ? 7 : g[i] === LIQ ? 6 : 1) + r() * 3; });
  const road = (p, q) => {
    const D = new Float64Array(W * H).fill(1e9), P = new Int32Array(W * H).fill(-1), open = new Set([I(p.x, p.y)]); D[I(p.x, p.y)] = 0; const end = I(q.x, q.y);
    while (open.size) { let c = -1; for (const o of open) if (c < 0 || D[o] < D[c]) c = o; open.delete(c); if (c === end) break; for (const d of [1, -1, W, -W]) { const n = c + d; if (n < 0 || n >= W * H) continue; const v = D[c] + cost[n]; if (v < D[n]) { D[n] = v; P[n] = c; open.add(n); } } }
    for (let c = end; c >= 0; c = P[c]) for (const d of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) { const n = c + d; if (g[n] === LIQ) g[n] = BRIDGE; else if (g[n] !== BRIDGE) g[n] = PATH; }
  };
  road(start, spots[1]); road(spots[1], spots[0]); road(start, spots[2]); road(spots[1], gate); road(spots[2], gate);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const d = dA(x, y); if (d <= 5.6) g[I(x, y)] = FLOOR; else if (d <= 7.2) g[I(x, y)] = SOLID; if (Math.abs(x - arena.x) < 2 && y > arena.y + 4 && y < gate.y) g[I(x, y)] = d > 5.6 && d <= 7.2 ? GATE : PATH; }
  const [fx, fy] = m.flip || [0, 0], at = p => { if (fx) p.x = W - 1 - p.x; if (fy) p.y = H - 1 - p.y; return p; }, door = { x: arena.x, y: arena.y + 6.5 }; // oglindire
  if (fx || fy) { const o = g.slice(); o.forEach((t, i) => { g[I(fx ? W - 1 - i % W : i % W, fy ? H - 1 - (i / W | 0) : i / W | 0)] = t; }); [start, arena, door, ...spots].forEach(at); }
  const up = carveFloor(g, m, start, arena, door, spots);
  const car = carveCar(g, m, start, arena, door, spots, up);
  const px = p => ({ x: p.x * T + T / 2, y: p.y * T + T / 2 });
  const reach = flow(g, start.x, start.y);
  return { g, arena: px(arena), side: fy ? -1 : 1, gate: px(door), start: px(start), spots: spots.map(px), up: up && { ...up, key: px(up.key) }, car: car && { ...car, key: px(car.key) }, reach };
}
function flow(g, x, y, more = []) { const D = new Int16Array(W * H).fill(-1), q = [y * W + x]; for (const p of more) q.push((p.y / T | 0) * W + (p.x / T | 0)); for (const i of q) D[i] = 0; for (let i = 0; i < q.length; i++) for (const d of [1, -1, W, -W]) { const n = q[i] + d; if (D[n] === -1 && walk(g[n])) { D[n] = D[q[i]] + 1; q.push(n); } } return D; }
const walk = t => t === FLOOR || t === PATH || t === BRIDGE || t === STEP || t === DECK;

function props(mi) { return [0, 1, 2, 3, 4, 5].map(v => propArt(mi, v, 3)); }

/* ---------- starea ---------- */
let G = null, mode = 'menu', cam = { x: 0, y: 0, s: 1 }, vw = 0, vh = 0, dpr = 1;
const cv = $('cv'), C = cv.getContext('2d'), mini = $('mini').getContext('2d');
const stick = () => ({ id: null, x: 0, y: 0, dx: 0, dy: 0 }), key = {}, key2 = {}, joy = stick(), joy2 = stick(), mouse = { on: false, x: 0, y: 0 }; let hold = false, sayT = 0;
const touching = () => document.body.classList.contains('touch');
const duo = () => G && G.ps.length > 1 && G.ps[1].ctl === 1; // doi pe același ecran
// comenzile unui jucător de pe acest ecran; pe telefon, în doi, atacul pornește singur lângă dușmani
function localInput(i) {
  const k = i ? key2 : key, j = i ? joy2 : joy; let x = j.dx + (k.right ? 1 : 0) - (k.left ? 1 : 0), y = j.dy + (k.down ? 1 : 0) - (k.up ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  let act = !!(k.act || (!i && hold)); if (!act && duo() && touching()) { const p = G.ps[i]; act = !!as(p, () => near(p.h.atk.t === 'arc' ? p.h.atk.R + 8 : Math.min(p.h.range || 300, 300), f => sees(p, f))); } return { x, y, act };
}
// rulează ceva din punctul de vedere al unui jucător
function as(p, fn) { const a = G.p, b = G.h; G.p = p; G.h = p.h; try { return fn(); } finally { if (G) { G.p = a; G.h = b; } } }
function makePlayer(o, x, y) { const h = HEROES[o.hero], max = h.hp + save.up.hp * 20; const skin = local(o) ? wardrobe(o.hero).on : skinOf(o.skin); return { ...o, h, skin, look: lookOf(o.hero, skin), x, y, r: 13, swim: 1, hp: max, max, vx: 0, vy: 0, fx: 1, fy: 0, face: 1, up: false, mv: false, atk: 0, cool: 0, sp: 0, dash: 0, dcd: 0, inv: 1, hurt: 0, rage: 0, van: 0, shield: 0, song: 0, lunge: 0, tick: 0, rev: 0, down: false, regen: 0, sharp: 0, iron: 0, bp: 0, bag: [...bagOf(o)], item: -1, ht: 0, used: false, lamp: local(o) && !!save.lamp }; }

// tot ce poate apărea pe hartă, în toate stările lui: se sculptează la încărcare, ca în joc să nu sacadeze nimic când îl vezi prima dată
function cast(m, ps) {
  const L = [], st = { t: 1, mv: false, atk: 0 }, sea = m.lava ? [] : [SEA.gator.includes(m.b) ? 'gator' : 'shark'], foes = [...new Set([...m.foes, BOSSES[m.boss].add, ...sea])].filter(k => FOES[k]);
  for (const p of ps) { const l = p.look; for (const o of [{ lamp: true }, { lamp: false }]) for (const s of [st, { ...st, atk: .5 }, { ...st, mv: true, gv: 160 }]) L.push(() => D3.man({ ...l, ...o }, s)); L.push(() => D3.man({ ...l, swim: 1 }, st), () => D3.man({ ...l, weapon: 'none', cape: null }, st), () => D3.man({ ...l, sit: 1, weapon: 'none', lamp: false, item: -1 }, st)); for (let i = 0; i < ITEMS.length; i++) L.push(() => D3.man({ ...l, lamp: false, item: i, ht: .5 }, st)); }
  if (ps.some(p => p.h.sp === 'pets')) L.push(() => D3.wolf(['#a8845c', '#7a5a3c', '#f0dcc0'], { t: 1, atk: 0 }));
  L.push(() => D3.car({ t: 0, spin: 0, turn: 0, v: 0, lights: 0, paint: '#ffffff', who: ps.map(p => p.look) })); for (const k of ['wood', 'key', 'car', 'pow']) L.push(() => D3.chest(k, 1));
  for (const k of foes) for (const w of [0, 1]) L.push(() => tinted(FOES[k], () => D3.foe(FOES[k], { t: 1, atk: w * .5, wind: w }))); return L;
}
// bossul stă departe, deci se sculptează bucată cu bucată după ce a pornit jocul
const castBoss = m => [0, 1].map(w => () => tinted(BOSSES[m.boss], () => D3.boss(BOSSES[m.boss].art || m.boss, { t: 1, atk: w * .5, wind: w }, BOSSES[m.boss].pic)));
function bossLater() { const L = G.later; if (!L || !L.length || !D3.on() || (G.lf = (G.lf || 0) + 1) % 5) return; try { if (D3.step(L[0])) L.shift(); } catch (e) { console.warn('later', e); L.shift(); } }
const wilds = () => { if (!G.M.up) return; [0, 1].forEach(treeArt); for (const [k, v] of WILDS) wildArt(k, v); };
// pașii pregătirii; după ei begin() pornește aproape imediat
function prep(mi, hero) {
  const m = MAPS[mi], g = { mi, m, t: 0, ps: [] }, inG = f => () => { const o = G; G = g; try { f(); } finally { G = o; } }, ps = party().map(o => ({ look: lookOf(o.hero), h: HEROES[o.hero] })); if (ps.length === 1) ps[0] = { look: lookOf(hero), h: HEROES[hero] };
  return [inG(() => { g.M = makeMap(m); }), inG(() => tinted(m, () => { g.ground = paintGround(mi, g.M); })), inG(() => { g.props = m.kind === 'fort' ? null : props(mi); g.walls = g.props ? null : wallArt(m); }), inG(wilds), inG(() => castShadows()), inG(() => plant()), inG(() => LAND.load()), ...cast(m, ps).map(f => inG(() => D3.warm([f])))];
}
// intră pe o hartă cu ecranul de încărcare; bara merge, nimic nu pare blocat
let LOADING = false;
// pozele unei hărți și ale eroilor
const assets = (mi, hero) => Promise.all([...[...MAPS[mi].foes.map(k => FOES[k]), FOES[BOSSES[MAPS[mi].boss].add], BOSSES[MAPS[mi].boss], ...(MAPS[mi].lava ? [] : [FOES[SEA.gator.includes(MAPS[mi].b) ? 'gator' : 'shark']])].filter(o => o?.pic).map(o => PHOTO.load(o.pic)), D3.skins(), SOILPIC.load(MAPS[mi].b), NATPIC.load(MAPS[mi].b), ...[HEROES[hero], ...party().map(o => HEROES[o.hero])].map(h => PHOTO.load(h.look.fit))]);
// cât stai în meniu, harta aleasă se pregătește singură, câte puțin, ca jocul să pornească aproape imediat; se oprește cât atingi ecranul
const AHEAD = { key: '', mi: -1, L: null, i: 0, ok: false, touch: 0, done: -1 }, aheadKey = (mi, hero) => mi + '|' + hero + '|' + party().map(o => o.hero);
function ahead() {
  if (mode !== 'menu' || LOADING || window.booting || document.hidden || guest() || !D3.on()) return; const mi = save.map, hero = save.hero, k = aheadKey(mi, hero), now = performance.now();
  if (AHEAD.key !== k) { Object.assign(AHEAD, { key: k, mi, L: null, i: 0, ok: false, touch: now }); return; }
  if (now - AHEAD.touch < 700) return; if (!AHEAD.ok) { if (AHEAD.wait !== k) { AHEAD.wait = k; assets(mi, hero).then(() => { if (AHEAD.wait === k) AHEAD.wait = ''; if (AHEAD.key === k) AHEAD.ok = true; }); } return; }
  try { AHEAD.L ||= prep(mi, hero); if (AHEAD.i < AHEAD.L.length) { AHEAD.done = -1; do AHEAD.L[AHEAD.i++](); while (AHEAD.i < AHEAD.L.length && performance.now() - now < 10); if (AHEAD.i === AHEAD.L.length) AHEAD.done = mi; } } catch (e) { console.warn('ahead', e); AHEAD.i = AHEAD.L ? AHEAD.L.length : 0; }
}
setInterval(ahead, 90); for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(n, () => { AHEAD.touch = performance.now(); }, { passive: true, capture: true });
async function enterMap(mi, hero) {
  const k = aheadKey(mi, hero), mine = AHEAD.key === k && AHEAD.L;
  if (LOADING) return; if (!D3.on() || GROUND.mi === mi && AHEAD.done === mi) return begin(mi, hero); LOADING = true; const q = $('ld'), bar = q.querySelector('i'), was = mode, nap = () => new Promise(r => requestAnimationFrame(() => setTimeout(r))); q.querySelector('b').textContent = MAPS[mi].name; bar.style.transform = 'scaleX(.03)'; q.hidden = false; music(4); await nap();
  try { if (!mine) await Promise.race([assets(mi, hero), new Promise(r => setTimeout(r, 4000))]); const L = mine || prep(mi, hero); let t = performance.now(); for (let i = mine ? AHEAD.i : 0; i < L.length; i++) { L[i](); if (performance.now() - t > 60) { bar.style.transform = `scaleX(${.05 + .85 * (i + 1) / L.length})`; music(3); await nap(); t = performance.now(); } } } catch (e) { console.warn('prep', e); }
  if (mode === was && !guest()) begin(mi, hero); await nap(); LOADING = false; last = performance.now(); q.hidden = true;
}
function begin(mi, hero, got = [], who = party(), pow = 0) {
  shutBag(); shutMap(); Object.assign(AHEAD, { key: '', L: null, i: 0, ok: false, done: mi }); if (hosting()) NET.run++; if (who.length === 1 && !online()) who[0].hero = hero; const m = MAPS[mi], M = makeMap(m), h = HEROES[who[0].hero];
  G = { mi, m, M, h, hero, D: DIFF[save.diff], t: 0, stop: 0, shake: 0, foes: [], shots: [], bits: [], loot: [], loot2: [], pals: [], fx2: [], fx: [], nums: [], amb: [], got: [], boss: null, gateOpen: false, kills: 0, coins: 0, flowT: 0, F: null,
    uid: 0, last: 0, gone: [], tough: 1 + (who.length - 1) * .4, ps: who.map((o, i) => makePlayer(o, M.start.x + (i % 2 ? 26 : 0), M.start.y + (i > 1 ? 26 : 0))) };
  G.car = newCar(); G.ck = 0; requestAnimationFrame(drawIcon);
  G.me = G.p = G.ps.find(p => p.peer && p.peer === NET.me) || G.ps[0]; G.h = G.me.h; G.hero = G.me.hero;
  tinted(m, () => { G.ground = paintGround(mi, M); }); G.props = m.kind === 'fort' ? null : props(mi); G.walls = G.props ? null : wallArt(m); castShadows(); plant(); LAND.load();
  { const t = D3.tick(); wilds(); D3.warm(cast(m, G.ps)); if (D3.on()) D3.sweep(t); G.later = castBoss(m); }
  const r = rng(m.seed + 99), free = []; M.reach.forEach((d, i) => { if (d > 11 && M.g[i] !== BRIDGE && M.g[i] !== STEP) free.push({ x: i % W * T + 24, y: (i / W | 0) * T + 24 }); });
  const at = () => free[r() * free.length | 0];
  M.spots.forEach((s, i) => { if (got.includes(i)) { G.got.push(i); return; } G.loot.push({ k: 'apple', i, ...s, t: 0 }); for (let j = 0; j < 4; j++) { const a = j * TAU / 4 + .7; foe(m.foes[j % 3], s.x + Math.cos(a) * 85, s.y + Math.sin(a) * 85); } });
  for (let i = 0; i < m.n * 2; i++) { const q = at(); foe(m.foes[r() * 3 | 0], q.x, q.y); }
  if (M.up) { G.loot.push({ k: 'chest', pow: 1, x: (M.up.x + 2) * T, y: (M.up.y + 2.3) * T, t: 0, ...(pow ? { open: 1 } : {}) }); G.pow = pow; if (got.includes(M.up.i)) openStairs(true); else G.loot.push({ k: 'chest', key: 1, ...M.up.key, t: 0 }); }
  if (M.car) G.loot.push({ k: 'chest', ck: 1, ...M.car.key, t: 0 });
  for (let i = 0; i < 12; i++) G.loot.push({ k: 'chest', ...at(), t: 0, ra: onMap() });
  pondInit(); for (let i = 0; i < 50; i++) G.amb.push({ x: Math.random(), y: Math.random(), s: .4 + Math.random(), p: Math.random() * 9 });
  const c = G.miniBase = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  M.g.forEach((t, i) => { x.fillStyle = miniCol(t); x.fillRect(i % W, i / W | 0, 1, 1); });
  mode = 'play'; $('menu').hidden = true; $('game').hidden = false; $('veil').hidden = true; $('bb').hidden = true; $('sname').textContent = G.h.special.toLowerCase(); document.body.classList.toggle('duo', duo()); if (duo()) $('sname2').textContent = G.ps[1].h.special.toLowerCase(); $('mates').replaceChildren(); $('bname').textContent = '';
  tag(G.loot); resize(); rehearse(); cam.x = G.p.x; cam.y = G.p.y; if (G.got.length === 3) openGate(); else say(`${m.name}. Find ${3 - G.got.length} golden apple${G.got.length === 2 ? '' : 's'}${M.up && !G.upOpen ? '. Find the key: a boss power is up in the trees' : ''}`, 5); hud();
}
// desenează o dată, pe ascuns, locurile cu piese proprii (casa din copac, hangarul), ca imaginile lor să fie deja pe placa video
function rehearse() {
  if (!D3.on() || !vw) return; if (G.M.up && LAND.ok()) for (const [k, v] of WILDS) LAND.pack('wild' + k + v, () => wildArt(k, v)); const p = G.me, x = p.x, y = p.y, U = G.M.up, h = G.M.car && hangar();
  try { for (const o of [U && { x: (U.x + 4) * T, y: (U.y + 4) * T }, U && { x: (U.x + 4) * T, y: (U.y + U.h) * T }, h && h.x && h, { x, y }]) if (o) { p.x = cam.x = o.x; p.y = cam.y = o.y; render(); } } catch (e) { console.warn('rehearse', e); } p.x = x; p.y = y; cam.v = 0; cam.px = x; cam.py = y; G.nums.length = 0; G.steps = [];
}
const tag = L => { for (const o of L) o.id ??= ++G.uid; };
function addFx(o) { o.own = G.p; o.id = ++G.uid; o.t0 = G.t; G.fx.push(o); }
function foe(k, x, y, wake = false) { const d = FOES[k], [, a, b] = G.D; const f = { ...d, k, x, y, hx: x, hy: y, id: ++G.uid, max: d.hp * a * G.tough, hp: d.hp * a * G.tough, dmg: d.dmg * b, t: Math.random() * 9, wind: 0, atk: 0, cool: Math.random(), hurt: 0, face: 1, mv: false, on: wake, kx: 0, ky: 0 }; G.foes.push(f); return f; }
function say(t, d = 3) { $('say').textContent = t; $('say').style.opacity = 1; sayT = d; }
function openGate() { G.gateOpen = true; const g = G.M.g; g.forEach((t, i) => { if (t === GATE) { g[i] = PATH; bits(i % W * T + 24, (i / W | 0) * T + 24, '#e2b45c', 8); miniDot(i); } }); G.big = null; SFX.gate(); G.shake = 8; say(powChest() ? 'The gate is open. Take the power up in the trees, then fight the boss' : `The gate is open. ${BOSSES[G.m.boss].name} is waiting`, 4); }
// scânteile stinse se refolosesc, nu se fac altele noi (mai puțin gunoi de strâns = fără sacadări)
const BITS = [];
function sift(L, keep, pool) { let n = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; if (keep(o)) L[n++] = o; else if (pool && pool.length < 300) pool.push(o); } L.length = n; }
function bits(x, y, col, n, sp = 130) { for (let i = 0; i < n && G.bits.length < 260; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); const b = BITS.pop() || {}; b.x = x; b.y = y - 12; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v - 40; b.l = .3 + Math.random() * .4; b.m = .7; b.col = col; b.r = 2 + Math.random() * 3; G.bits.push(b); } }
function num(x, y, t, col = '#fff') { G.nums.push({ x: x + Math.random() * 16 - 8, y: y - 50, t, col, l: .7 }); }

/* ---------- coliziuni ---------- */
const tile = (x, y) => G.M.g[(y / T | 0) * W + (x / T | 0)];
const stops = (t, e) => hard(t) || (e.aqua ? t !== LIQ : t === LIQ && !e.lavaOk && (e.dry || G.m.lava || !(e.swim || e.wheels))) || e.wheels && (t === STEP || t === DECK);
function hitWall(e, x, y) { const r = e.r * .85; for (const a of [-r, r]) for (const b of [-r * .6, r * .6]) if (stops(tile(x + a, y + b), e)) return true; return false; }
function move(e, dx, dy) {
  if (e.fly) { e.x = clamp(e.x + dx, T * 2, (W - 2) * T); e.y = clamp(e.y + dy, T * 2, (H - 2) * T); return true; }
  let ok = true; if (!hitWall(e, e.x + dx, e.y)) e.x += dx; else ok = false; if (!hitWall(e, e.x, e.y + dy)) e.y += dy; else ok = false; return ok;
}
const sees = (a, b) => { const n = Math.ceil(dist(a, b) / 20); for (let i = 1; i < n; i++) if (hard(tile(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n))) return false; return true; };

/* ---------- lupta ---------- */
const power = () => G.h.dmg * (1 + save.up.dmg * .15) * (G.p.van > 0 ? 2 : 1) * (G.p.sharp > 0 ? 1.5 : 1);
const all = () => G.boss ? [...G.foes, G.boss] : G.foes;
function near(R, ok = () => true) { let b = null, d = R; for (const f of all()) { const q = dist(f, G.p) - f.r; if (q < d && ok(f)) { d = q; b = f; } } return b; }
function hurt(f, d, x, y, kb = 160) {
  if (f.hp <= 0 || f.boss && (f.st === 'intro' || f.st === 'dive')) return; const crit = Math.random() < .12; d = Math.round(d * (.9 + Math.random() * .2) * (crit ? 1.8 : 1)); f.hp -= d; f.hurt = .12; f.on = true;
  const l = Math.hypot(f.x - x, f.y - y) || 1; if (!f.boss) { f.kx = (f.x - x) / l * kb; f.ky = (f.y - y) / l * kb; }
  num(f.x, f.y - (f.boss ? 50 : 0), d, crit ? '#ffcf4a' : '#fff'); bits(f.x, f.y, crit ? '#ffcf4a' : '#fff3df', 4); SFX.hit(); G.stop = Math.max(G.stop, crit ? .05 : .025);
  if (f.hp <= 0) f.boss ? win() : die(f);
}
function die(f) {
  if (f.aqua) splash(f.x, f.y, 1.1); SFX.kill(); bits(f.x, f.y, shift((f.col || [f.look.skin])[0], f.hue || 0, f.lum || 1), 14); G.kills++; G.foes.splice(G.foes.indexOf(f), 1);
  const n = f.summoned ? 1 : 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) G.loot.push({ k: 'coin', x: f.x, y: f.y, vx: Math.random() * 200 - 100, vy: Math.random() * 200 - 100, t: 0 });
  if (Math.random() < .2) G.loot.push({ k: 'heart', x: f.x, y: f.y, vx: 0, vy: 0, t: 0 }); if (!f.summoned && Math.random() < .07) G.loot.push(dropItem(f.x, f.y));
}
function ouch(d, x, y, p = G.p) {
  if (p.down || p.inv > 0 || mode !== 'play') return; d = Math.round(d * (p.iron > 0 ? .5 : 1) * (p.ride ? .5 : 1)); p.hp -= d; p.inv = .7; p.hurt = .2; G.shake = calm ? 0 : 7; SFX.hurt(); num(p.x, p.y, '-' + d, '#ff8a7a');
  const l = Math.hypot(p.x - x, p.y - y) || 1; p.vx += (p.x - x) / l * 220; p.vy += (p.y - y) / l * 220; if (p.hp <= 0) { p.hp = 0; if (feather(p)) return; if (G.ps.every(q => q.down || q === p)) return lose(); p.down = true; p.rev = 0; p.rage = p.van = p.shield = p.song = 0; say(`${p.h.name} is down. Stand close to help`, 3); }
}
// ținta unui dușman: cel mai apropiat jucător în picioare și vizibil
function aim(f) { let b = null, m = 1e9; for (const p of G.ps) if (!p.down) { const d = dist(p, f) + (p.van > 0 ? 5000 : 0); if (d < m) { m = d; b = p; } } return b || G.me; }
function attack() {
  const p = G.p, h = G.h; if (p.cool > 0) return; p.cool = h.rate * (p.rage > 0 ? .5 : 1); p.atk = 1;
  if (mouse.on && p.ctl === 0) { const x = (mouse.x - vw / 2) / (cam.s * (cam.z || 1)) + cam.x - p.x, y = (mouse.y - vh / 2) / (cam.s * (cam.z || 1)) + cam.y - p.y + 14, l = Math.hypot(x, y) || 1; p.fx = x / l; p.fy = y / l; }
  else { const e = near(h.atk.t === 'arc' ? h.atk.R + 45 : h.range || 360, f => sees(p, f)); if (e) { const l = dist(e, p) || 1; p.fx = (e.x - p.x) / l; p.fy = (e.y - p.y) / l; } }
  if (Math.abs(p.fx) > .2) p.face = Math.sign(p.fx); p.up = p.fy < -.75; const a = Math.atan2(p.fy, p.fx), A = h.atk;
  if (A.t === 'arc') {
    SFX.swing(); addFx({ k: 'arc', a, l: .16, m: .16, side: p.face, R: A.R - 8, w: A.c > .8 ? .22 : A.c < 0 ? 1.7 : 1, thrust: A.c > .8 });
    for (const f of [...all()]) { const d = dist(f, p) - f.r; if (d < A.R && (d < 14 || Math.cos(Math.atan2(f.y - p.y, f.x - p.x) - a) > A.c)) { hurt(f, power(), p.x, p.y, 240); if (A.steal) p.hp = Math.min(p.max, p.hp + power() * A.steal); } } return;
  }
  if (A.t === 'chain') {
    tone(900, .09, 'square', .05, 200); const P = [[p.x + p.fx * 16, p.y - 14]], hit = []; let from = p, f = near(h.range, q => sees(p, q));
    while (f && hit.length < 4) { hit.push(f); P.push([f.x, f.y - 16]); from = f; f = all().filter(q => !hit.includes(q) && dist(q, from) < 150).sort((x, y) => dist(x, from) - dist(y, from))[0]; }
    if (!hit.length) P.push([p.x + p.fx * 90, p.y - 14 + p.fy * 90]); addFx({ k: 'zap', P, l: .16, m: .16, s: G.t * 99 | 0 }); hit.forEach((q, i) => hurt(q, power() * .85 ** i, p.x, p.y, 90)); return;
  }
  if (A.t === 'pulse') { [523, 659, 784].forEach((n, i) => tone(n, .14, 'triangle', .05, n, i * .03)); addFx({ k: 'ring', l: .3, m: .3, R: A.R + 8 }); for (const f of [...all()]) if (dist(f, p) - f.r < A.R) hurt(f, power(), p.x, p.y, 130); return; }
  SFX.shoot(); const n = A.n || 1; for (let i = 0; i < n; i++) shoot(A.k, a + (i - (n - 1) / 2) * (A.s || 0));
}
function shoot(k, a, mul = 1, o = G.p) { const d = SHOT[k]; G.shots.push({ id: ++G.uid, t0: G.t, own: G.p, k, x: o.x + Math.cos(a) * 16, y: o.y + Math.sin(a) * 10, vx: Math.cos(a) * d.v, vy: Math.sin(a) * d.v, l: d.l, d: power() * mul, hits: [], n: d.n || (d.back ? 99 : 1), r: d.r }); }
const area = (R, fn) => { for (const f of [...all()]) if (dist(f, G.p) < R + f.r) fn(f); };
const stun = (f, t) => { f.stun = t; if (!f.boss) f.wind = 0; };
const SPECIAL = {
  spin: p => { p.inv = Math.max(p.inv, .6); addFx({ k: 'spin', l: .55, m: .55, tick: 0 }); },
  whirl: p => { p.inv = Math.max(p.inv, 1.3); addFx({ k: 'spin', l: 1.3, m: 1.3, tick: 0, mul: .55 }); },
  bloom: p => { const v = Math.round(p.max * .35); p.hp = Math.min(p.max, p.hp + v); num(p.x, p.y, '+' + v, '#9be36a'); SFX.heal(); addFx({ k: 'bloom', x: p.x, y: p.y, l: .7, m: .7 }); area(170, f => hurt(f, power() * 3, p.x, p.y, 420)); },
  burst: () => { for (let i = 0; i < 20; i++) shoot('arrow', i * TAU / 20, 1.5); }, discs: () => { for (let i = 0; i < 10; i++) shoot('disc', i * TAU / 10, 1.4); }, crows: () => { for (let i = 0; i < 12; i++) shoot('crow', i * TAU / 12, 2); },
  volley: p => { const a = Math.atan2(p.fy, p.fx); for (let i = 0; i < 13; i++) shoot('quarrel', a + (i - 6) * .075, .9); },
  bolts: p => all().filter(f => dist(f, p) < 420).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 6).forEach((f, i) => { addFx({ k: 'bolt', x: f.x, y: f.y, l: .35, m: .35, s: i * 7 + 1 }); hurt(f, power() * 2.6, p.x, p.y, 200); SFX.boom(); }),
  quake: p => { SFX.boom(); G.shake = calm ? 0 : 12; addFx({ k: 'quake', x: p.x, y: p.y, l: .5, m: .5 }); area(185, f => { stun(f, 2); hurt(f, power() * 2.6, p.x, p.y, 260); }); },
  wave: p => { addFx({ k: 'quake', water: 1, x: p.x, y: p.y, l: .6, m: .6 }); area(210, f => { stun(f, 1.1); hurt(f, power() * 3, p.x, p.y, 620); }); G.shots = G.shots.filter(s => !s.e || dist(s, p) > 230); },
  sleep: p => { addFx({ k: 'sleep', x: p.x, y: p.y, l: .8, m: .8 }); area(360, f => { stun(f, 4.5); hurt(f, power() * 1.2, p.x, p.y, 0); }); },
  rage: p => { p.rage = 5; }, song: p => { p.song = 5; SFX.heal(); }, vanish: p => { p.van = 3.2; p.inv = 3.2; for (const f of G.foes) { f.on = false; f.wind = 0; } bits(p.x, p.y, '#5a2a78', 26); }, shield: p => { p.shield = 4; p.inv = 4; },
  lunge: p => { p.lunge = .3; p.dash = .3; p.inv = Math.max(p.inv, .5); p.cut = []; },
  turret: p => { G.pals.push({ id: ++G.uid, own: p, k: 'turret', x: p.x, y: p.y, l: 9, m: 9, cool: 0, face: 1, r: 12, t: 0 }); }, pets: p => { for (const q of [-1, 1]) G.pals.push({ id: ++G.uid, own: p, k: 'wolf', x: p.x + q * 24, y: p.y, l: 11, m: 11, cool: 0, face: 1, r: 12, t: q, mv: false, fly: 1 }); },
  fires: p => { for (let i = 0; i < 7; i++) { const a = i * TAU / 6, R = i < 6 ? 82 : 0; addFx({ k: 'pool', fire: 1, x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R, l: 4, m: 4, tick: i * .05, mul: 1.1 }); } },
  hole: p => { const f = near(320), x = f ? f.x : p.x + p.fx * 130, y = f ? f.y : p.y + p.fy * 130; addFx({ k: 'hole', x, y, l: 2.6, m: 2.6, tick: 0 }); },
  meteor: p => { const F = all().filter(f => dist(f, p) < 430); for (let i = 0; i < 10; i++) { const f = F[i % (F.length || 1)], q = i < F.length ? 20 : 110; addFx({ k: 'meteor', x: (f || p).x + (Math.random() - .5) * q * 2, y: (f || p).y + (Math.random() - .5) * q * 2, l: .5 + i * .13, m: .5 }); } },
};
function special() { const p = G.p, h = G.h; if (p.sp > 0) return; p.sp = p.spm = h.cd * .9 ** save.up.cd; p.atk = 1; SFX.power(); G.shake = calm ? 0 : 6; SPECIAL[h.sp](p); }
function pals(dt) { // ajutoarele eroilor: turela și lupii
  G.pals = G.pals.filter(o => as(o.own, () => {
    o.l -= dt; o.t += dt; o.cool -= dt; o.mv = false; let b = null, m = o.k === 'turret' ? 330 : 420; for (const f of all()) { const d = dist(f, o); if (d < m && (o.k === 'wolf' || sees(o, f))) { m = d; b = f; } }
    if (b) { o.face = b.x > o.x ? 1 : -1; if (o.k === 'turret') { if (o.cool <= 0) { o.cool = .28; shoot('gear', Math.atan2(b.y - o.y, b.x - o.x), .9, o); SFX.shoot(); } } else if (m > b.r + 18) { o.mv = true; move(o, (b.x - o.x) / m * 270 * dt, (b.y - o.y) / m * 270 * dt); } else if (o.cool <= 0) { o.cool = .45; hurt(b, power() * 1.5, o.x, o.y, 120); } }
    else if (o.k === 'wolf') { const d = dist(o, G.p); if (d > 70) { o.mv = true; o.face = G.p.x > o.x ? 1 : -1; move(o, (G.p.x - o.x) / d * 240 * dt, (G.p.y - o.y) / d * 240 * dt); } }
    if (o.l <= 0) bits(o.x, o.y, '#fff3df', 10); return o.l > 0;
  }));
}
function dash() { const p = G.p; if (p.dcd > 0) return; p.dcd = 1; p.dash = .2; p.inv = Math.max(p.inv, .32); SFX.dash(); bits(p.x, p.y + 10, '#fff3df', 6, 60); }

/* ---------- căpetenii ---------- */
function wakeBoss() {
  const d = BOSSES[G.m.boss], [, a, b] = G.D; G.boss = { ...d, boss: true, id: G.m.boss, x: G.M.arena.x, y: G.M.arena.y - 60, hp: d.hp * a * (G.tough * 1.75 - .75), max: d.hp * a * (G.tough * 1.75 - .75), dmg: d.dmg * b, t: 0, st: 'intro', tm: 1.6, i: 0, face: -1, hurt: 0, wind: 0, atk: 0, mv: false };
  G.foes = G.foes.filter(f => dist(f, G.boss) > 330); $('bb').hidden = false; $('bname').textContent = d.name; say(d.name, 2); SFX.gate(); G.shake = calm ? 0 : 10;
}
function shotE(x, y, a, v, d, col, r = 8) { v *= FOEV; G.shots.push({ id: ++G.uid, t0: G.t, e: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 3, d, col, r }); }
function bossAI(b, dt) {
  if (b.ice > 0) { b.ice -= dt; b.hurt -= dt; b.mv = false; return; } // înghețată
  if (b.stun > 0) { b.stun -= dt; dt *= .4; }
  const p = aim(b), ang = Math.atan2(p.y - b.y, p.x - b.x), rage = b.hp < b.max / 2 ? 1.35 : 1; b.t += dt; b.tm -= dt * (b.st === 'chase' ? rage : 1); b.hurt -= dt; b.atk = Math.max(0, b.atk - dt * 3); b.mv = false; if (b.st !== 'charge') b.face = p.x > b.x ? 1 : -1;
  if (b.st === 'intro') { if (b.tm < 0) { b.st = 'chase'; b.tm = 1.2; } return; }
  if (b.st === 'chase') { b.mv = true; if (dist(b, p) > b.r + 14) move(b, Math.cos(ang) * b.spd * FOEV * rage * dt, Math.sin(ang) * b.spd * FOEV * rage * dt); if (b.tm < 0) { b.mvk = b.moves[b.i++ % b.moves.length]; b.st = 'wind'; b.wind = 1; b.tm = .75; b.a = ang; if (b.mvk === 'slam') for (let i = 0; i < 3 + (rage > 1 ? 2 : 0); i++) addFx({ k: 'slam', x: p.x + (i ? Math.random() * 240 - 120 : 0), y: p.y + (i ? Math.random() * 240 - 120 : 0), R: 62, l: .95 + i * .12, m: .95 + i * .12, d: b.dmg, col: b.shot }); if (b.mvk === 'charge') addFx({ k: 'lane', b, a: ang, l: .75, m: .75 }); } }
  else if (b.st === 'wind') { if (b.tm < 0) { b.wind = 0; b.atk = 1; b.st = 'chase'; b.tm = 1.5; const n = rage > 1 ? 18 : 13;
      if (b.mvk === 'ring') { for (let i = 0; i < n; i++) shotE(b.x, b.y - 10, i * TAU / n + b.t, 170, b.dmg * .8, b.shot, 9); SFX.boom(); }
      if (b.mvk === 'fan') { for (let i = -3; i < 4; i++) shotE(b.x, b.y - 10, ang + i * .17, 270, b.dmg * .8, b.shot, 10); SFX.boom(); }
      if (b.mvk === 'summon' && G.foes.filter(f => f.summoned).length < 6) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + b.t, x = G.M.arena.x + Math.cos(a) * 150, y = G.M.arena.y + Math.sin(a) * 150; foe(b.add, x, y, true).summoned = 1; bits(x, y, b.shot, 12); }
      if (b.mvk === 'spiral') { b.st = 'spiral'; b.tm = 1.7; b.n = 0; SFX.power(); }
      if (b.mvk === 'dive') { b.st = 'dive'; b.tm = 1.05; b.x0 = p.x; b.y0 = p.y; const u = { r: b.r }; if (hitWall(u, p.x, p.y)) { b.x0 = G.M.arena.x; b.y0 = G.M.arena.y; } bits(b.x, b.y, b.shot, 26, 200); SFX.dash(); addFx({ k: 'slam', x: b.x0, y: b.y0, R: 82, l: 1, m: 1, d: b.dmg, col: b.shot }); }
      if (b.mvk === 'charge') { b.st = 'charge'; b.tm = .7; SFX.power(); } } }
  else if (b.st === 'charge') { b.mv = true; if (!move(b, Math.cos(b.a) * 520 * dt, Math.sin(b.a) * 520 * dt) || b.tm < 0) { b.st = 'chase'; b.tm = 1.7; G.shake = calm ? 0 : 9; SFX.boom(); bits(b.x, b.y, '#d8c0a0', 14); } }
  else if (b.st === 'spiral') { b.wind = 1; if ((b.n -= dt) < 0) { b.n = .1; for (let i = 0; i < 3; i++) shotE(b.x, b.y - 10, b.tm * 2.6 + i * TAU / 3, 185, b.dmg * .7, b.shot, 8); } if (b.tm < 0) { b.wind = 0; b.st = 'chase'; b.tm = 1.6; } }
  else if (b.st === 'dive') { if (b.tm < 0) { b.x = b.x0; b.y = b.y0; b.st = 'chase'; b.tm = 1.3; b.atk = 1; for (let i = 0; i < 10; i++) shotE(b.x, b.y - 10, i * TAU / 10, 190, b.dmg * .7, b.shot, 8); } return; }
  if (dist(b, p) < b.r + p.r) ouch(b.dmg * (b.st === 'charge' ? 1.3 : .8), b.x, b.y, p);
}

/* ---------- pasul de joc ---------- */
function walkPlayer(p, dt, i) {
  let { x: ix, y: iy } = i; const l = Math.hypot(ix, iy); p.mv = l > .15;
  if (p.mv && p.atk < .3) { p.fx = ix / l; p.fy = iy / l; if (Math.abs(ix) > .2) p.face = Math.sign(ix); p.up = p.fy < -.75; }
  const sp = p.h.spd * HEROV * (1 + save.up.spd * .03) * (p.song > 0 ? 1.3 : 1) * (tile(p.x, p.y) === STEP ? .66 : 1) * (1 - .4 * (p.deep || 0)), ds = p.dash > 0; if (ds && !p.mv || p.lunge > 0) { ix = p.fx; iy = p.fy; } const v = p.lunge > 0 ? 980 : ds ? 560 : sp * (i.act ? .85 : 1), x0 = p.x, y0 = p.y;
  move(p, (ix * v + p.vx) * dt, (iy * v + p.vy) * dt); p.vx *= .0008 ** dt; p.vy *= .0008 ** dt; if (ds && Math.random() < .6) addFx({ k: 'trail', x: p.x, y: p.y, l: .2, m: .2, face: p.face });
  if (duo()) { const o = G.ps[1 - p.ctl], mx = (vw - 120) / (cam.b * .6), my = (vh - 190) / (cam.b * .6); if (Math.abs(p.x - o.x) > mx && Math.abs(p.x - o.x) > Math.abs(x0 - o.x)) p.x = x0; if (Math.abs(p.y - o.y) > my && Math.abs(p.y - o.y) > Math.abs(y0 - o.y)) p.y = y0; }
}
function stepPlayer(p, dt) {
  const i = p.peer ? netInput(p) : localInput(p.ctl);
  if (p.down) { if (p.item >= 0) { putBack(p); keepBag(p); } p.mv = false; const by = G.ps.some(q => !q.down && dist(q, p) < 62); p.rev = clamp(p.rev + (by ? dt : -dt), 0, 2.5); if (p.rev >= 2.5) { p.down = false; p.hp = Math.round(p.max * .4); p.inv = 2; p.rev = 0; SFX.heal(); bits(p.x, p.y, '#9be36a', 20); num(p.x, p.y, '+' + p.hp, '#9be36a'); } return; }
  if (i.use >= 0) { useItem(p, i.use); } holdStep(p, dt); if (mode !== 'play') return;
  if (i.car) carUse(p); if (p.ride) { p.ci = i; } else { if (i.dash) dash(); if (i.special) special(); if (i.ult) ult(); walkPlayer(p, dt, i); }
  for (const k of ['cool', 'sp', 'dash', 'dcd', 'inv', 'hurt', 'rage', 'van', 'shield', 'song', 'lunge', 'regen', 'sharp', 'iron', 'bp']) p[k] = Math.max(0, p[k] - dt); p.atk = Math.max(0, p.atk - dt * 4.5); if (p.regen > 0) p.hp = Math.min(p.max, p.hp + p.max * .05 * dt);
  if (p.lunge > 0) for (const f of [...all()]) if (!p.cut.includes(f) && dist(f, p) < 34 + f.r) { p.cut.push(f); hurt(f, power() * 3, p.x, p.y, 200); }
  if ((p.tick -= dt) < 0) { p.tick = .3; if (p.shield > 0) area(62, f => hurt(f, power() * .6, p.x, p.y, 200)); if (p.song > 0) for (const q of G.ps) if (!q.down && q.hp < q.max && dist(q, p) < 200) { q.hp = Math.min(q.max, q.hp + q.max * .025); bits(q.x, q.y, '#9be36a', 2, 60); } }
  if (i.act && !p.ride) attack();
}
function sparks(dt) { sift(G.bits, b => { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 220 * dt; return b.l > 0; }, BITS); G.nums = G.nums.filter(n => { n.l -= dt; n.y -= 46 * dt; return n.l > 0; }); }
function update(dt) {
  const was = new Set(G.shots.map(s => s.id));
  G.t += dt; if ((sayT -= dt) < 0) $('say').style.opacity = 0; G.shake = Math.max(0, G.shake - dt * 24); G.p = G.me; G.h = G.me.h;
  for (const p of G.ps) { as(p, () => stepPlayer(p, dt)); if (mode !== 'play') return; } carStep(dt); carDust(dt); seaTick(dt); seaSpawn(dt); if (mode !== 'play') return; pals(dt); if (mode !== 'play') return; const up = G.ps.filter(p => !p.down);
  if ((G.flowT -= dt) < 0) { G.flowT = .35; G.F = flow(G.M.g, up[0].x / T | 0, up[0].y / T | 0, up.slice(1)); }
  if (G.gateOpen && !G.boss && !G.won && up.some(p => dist(p, G.M.arena) < 235)) wakeBoss();
  // dușmani
  for (const f of [...G.foes]) {
    const p = aim(f);
    f.t += dt; f.hurt -= dt; f.cool -= dt; f.atk = Math.max(0, f.atk - dt * 4); f.mv = false; const d = dist(f, p); if (d > 900) continue;
    move(f, f.kx * dt, f.ky * dt); f.kx *= .002 ** dt; f.ky *= .002 ** dt;
    if (f.stun > 0) { f.stun -= dt; continue; }
    if (f.aqua) { fishAI(f, dt); if (mode !== 'play') return; continue; }
    if (!f.on) { if (d < 260 && p.van <= 0 && (f.fly || sees(f, p))) { f.on = true; num(f.x, f.y, '!', '#ffcf4a'); for (const o of G.foes) if (dist(o, f) < 130) o.on = true; } else { const a = f.t * .5, s = Math.sin(f.t * .8) > .3; if (s) { f.mv = true; f.face = Math.cos(a) > 0 ? 1 : -1; move(f, Math.cos(a) * 30 * dt, Math.sin(a) * 30 * dt); } } continue; }
    if (d > 620 && !f.summoned) { f.on = false; continue; } f.face = p.x > f.x ? 1 : -1;
    if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { f.wind = 0; f.atk = 1; f.cool = f.range ? 1.7 : .8; if (f.range) { shotE(f.x, f.y - 8, Math.atan2(p.y - f.y, p.x - f.x), 235, f.dmg, f.shot); SFX.shoot(); } else if (d < f.r + p.r + 24) ouch(f.dmg, f.x, f.y, p); if (mode !== 'play') return; } continue; }
    const los = f.fly || sees(f, p), reach = f.range ? (los ? f.range : 0) : f.r + p.r + 10;
    if (d < reach && f.cool <= 0) { f.wind = f.range ? .5 : .36; continue; }
    let a = Math.atan2(p.y - f.y, p.x - f.x); if (f.range && los && d < f.range * .6) a += Math.PI; else if (d < reach) continue;
    if (!los || !f.fly && d > 90) { const i = (f.y / T | 0) * W + (f.x / T | 0); let b = -1, q = G.F[i] < 0 ? 1e4 : G.F[i]; if (!los || G.F[i] > d / T * 1.6) { for (const n of [1, -1, W, -W]) if (G.F[i + n] >= 0 && G.F[i + n] < q) { q = G.F[i + n]; b = i + n; } if (b >= 0) a = Math.atan2((b / W | 0) * T + 24 - f.y, b % W * T + 24 - f.x); } }
    let ax = Math.cos(a), ay = Math.sin(a); for (const o of G.foes) if (o !== f) { const q = dist(o, f); if (q < f.r + o.r && q > .1) { ax += (f.x - o.x) / q * .8; ay += (f.y - o.y) / q * .8; } }
    f.mv = true; move(f, ax * f.spd * FOEV * dt, ay * f.spd * FOEV * dt);
  }
  if (G.boss) bossAI(G.boss, dt); if (mode !== 'play') return;
  // proiectile
  G.shots = G.shots.filter(s => {
    const p = s.own || G.me; G.p = p; G.h = p.h; s.l -= dt; const K = SHOT[s.k] || {}; if (K.home) { let b = null, m = 230; for (const f of all()) { const d = dist(f, s); if (d < m && f.on !== false) { m = d; b = f; } } if (b) { const a = Math.atan2(b.y - 12 - s.y, b.x - s.x); s.vx += Math.cos(a) * 1900 * dt; s.vy += Math.sin(a) * 1900 * dt; const q = 400 / Math.hypot(s.vx, s.vy); s.vx *= q; s.vy *= q; } if (s.k === 'light' && Math.random() < .5) G.bits.push({ x: s.x, y: s.y - 14, vx: 0, vy: -10, l: .3, m: .4, col: '#ffe08a', r: 3 }); }
    if (K.bounce) { if (hard(tile(s.x + s.vx * dt, s.y))) s.vx *= -1; if (hard(tile(s.x, s.y + s.vy * dt))) s.vy *= -1; }
    if (K.back) { // buzduganul se întoarce la stăpân
      if (!s.back && (s.l < 0 || hard(tile(s.x + s.vx * dt, s.y + s.vy * dt)))) { s.back = 1; s.hits = []; s.age = 0; }
      if (s.back) { const q = dist(s, p) || 1; if (q < 26 || (s.age += dt) > 2) return false; s.vx = (p.x - s.x) / q * 720; s.vy = (p.y - s.y) / q * 720; }
      s.x += s.vx * dt; s.y += s.vy * dt; for (const f of [...all()]) if (!s.hits.includes(f) && dist(f, s) < f.r + s.r) { s.hits.push(f); hurt(f, s.d, s.x - s.vx, s.y - s.vy, 150); } return true;
    }
    s.x += s.vx * dt; s.y += s.vy * dt; const t = tile(s.x, s.y);
    const boom = () => { if (K.pool) { addFx({ k: 'pool', x: s.x, y: s.y, l: 2.6, m: 2.6, tick: .4 }); bits(s.x, s.y, '#b8e05a', 14); tone(300, .2, 'sine', .1, 90); for (const f of [...all()]) if (dist(f, s) < 52 + f.r) hurt(f, s.d, s.x, s.y, 60); } else if (K.boom) { addFx({ k: 'ice', fire: s.k === 'fire', x: s.x, y: s.y, l: .3, m: .3 }); SFX.boom(); for (const f of [...all()]) if (dist(f, s) < K.boom + f.r) hurt(f, s.d, s.x, s.y, 180); } else bits(s.x, s.y, s.col || '#ffe9b8', 5, 80); return false; };
    if (s.l < 0 || hard(t)) return boom();
    if (s.e) { for (const q of G.ps) if (!q.down && dist(s, q) < s.r + q.r - 2 && q.inv <= 0) { ouch(s.d, s.x, s.y, q); return boom(); } return true; }
    for (const f of [...all()]) if (!s.hits.includes(f) && dist(f, s) < f.r + s.r) { if (K.boom) return boom(); s.hits.push(f); hurt(f, s.d, s.x - s.vx, s.y - s.vy, 130); if (!--s.n) return false; if (K.bounce) { const a = Math.atan2(s.y - f.y, s.x - f.x) + (Math.random() - .5); s.vx = Math.cos(a) * K.v; s.vy = Math.sin(a) * K.v; s.hits = [f]; } }
    return true;
  });
  G.p = G.me; G.h = G.me.h; if (mode !== 'play') return;
  G.gone = G.gone.filter(q => q[1] > G.t); { const live = new Set(G.shots.map(s => s.id)); for (const id of was) if (!live.has(id)) G.gone.push([id, G.t + .3]); if (G.gone.length > 40) G.gone.splice(0, G.gone.length - 40); }
  // efecte
  G.fx = G.fx.filter(e => { const p = e.own || G.me; G.p = p; G.h = p.h; e.l -= dt; if (e.k === 'ult') { ultStep(e); if (mode !== 'play') return false; } if (e.k === 'pool' && (e.tick -= dt) < 0) { e.tick = .45; const st = G.stop; for (const f of [...all()]) if (dist(f, e) < 50 + f.r) hurt(f, power() * .3 * (e.mul || 1), e.x, e.y, 0); G.stop = st; }
    if (e.k === 'hole') { const st = G.stop, go = (e.tick -= dt) < 0; if (go) e.tick = .3; for (const f of [...all()]) { const d = dist(f, e); if (d < 210) { if (!f.boss && d > 12) { f.stun = .15; move(f, (e.x - f.x) / d * 230 * dt, (e.y - f.y) / d * 230 * dt); } if (go && d < 90 + f.r) hurt(f, power() * .42, e.x, e.y, 0); } } G.stop = st; }
    if (e.k === 'meteor' && e.l <= 0) { SFX.boom(); G.shake = calm ? 0 : 6; bits(e.x, e.y, '#ff9a3c', 12, 190); G.fx2.push({ own: G.p, id: ++G.uid, t0: G.t, k: 'ice', fire: 1, x: e.x, y: e.y, l: .3, m: .3 }); for (const f of [...all()]) if (dist(f, e) < 68 + f.r) hurt(f, power() * 1.5 * (e.mul || 1), e.x, e.y, 150); } if (e.k === 'spin' && (e.tick -= dt) < 0) { e.tick = .13; SFX.swing(); for (const f of [...all()]) if (dist(f, p) < 105 + f.r) hurt(f, power() * 1.1 * (e.mul || 1), p.x, p.y, 200); } if (e.k === 'slam' && e.l <= 0) { SFX.boom(); G.shake = calm ? 0 : 7; bits(e.x, e.y, e.col, 16, 200); for (const q of G.ps) if (dist(e, q) < e.R + 6) ouch(e.d, e.x, e.y, q); } return e.l > 0; }).concat(G.fx2.splice(0)); G.p = G.me; G.h = G.me.h; if (mode !== 'play') return;
  sparks(dt);
  // pradă
  G.loot = G.loot.filter(o => {
    let p = up[0]; for (const q of G.ps) if (!q.down && (dist(q, o) < dist(p, o) || o.k === 'heart' && p.hp >= p.max && q.hp < q.max)) p = q;
    o.t += dt; const d = p.ride ? Math.max(1, dist(o, p) - 24) : dist(o, p); if (o.vx !== undefined) { const nx = o.x + o.vx * dt, ny = o.y + o.vy * dt; if (walk(tile(nx, ny))) { o.x = nx; o.y = ny; } o.vx *= .01 ** dt; o.vy *= .01 ** dt; if (d < 110 && o.t > .35 && !(o.k === 'item' && p.bag[o.it] >= BAGMAX) && !(o.k === 'heart' && p.hp >= p.max)) { o.x += (p.x - o.x) / d * 330 * dt; o.y += (p.y - o.y) / d * 330 * dt; } }
    if (o.k === 'chest') { if (d < 38 && !o.open) { o.open = 1; SFX.apple(); bits(o.x, o.y, '#ffcf6a', 14); if (o.key) takeKey(o); if (o.pow) takePow(o); if (o.ck) takeCarKey(o); const ra = o.ra || 0; if (ra) say(RAR[ra].name + ' chest!', 2); for (let i = 0; i < [12, 18, 26, 36, 50][ra]; i++) G.loot2.push({ k: 'coin', x: o.x, y: o.y + 6, vx: Math.random() * 260 - 130, vy: Math.random() * 200 - 60, t: 0 }); G.loot2.push({ k: 'heart', x: o.x, y: o.y + 14, vx: 0, vy: 90, t: 0 }, ...(o.key || o.pow || o.ck ? [] : Array.from({ length: [1, 1, 2, 2, 3][ra] }, () => dropItem(o.x, o.y + 10)))); } return true; }
    if (d > 26) return true;
    if (o.k === 'heart') { if (p.hp >= p.max) return true; const v = Math.round(p.max * .18); p.hp = Math.min(p.max, p.hp + v); num(p.x, p.y, '+' + v, '#9be36a'); SFX.heal(); return false; }
    if (o.k === 'item') return !takeItem(p, o.it);
    if (o.k === 'coin') { G.coins++; save.coins++; SFX.coin(); return false; }
    G.got.push(o.i); SFX.apple(); bits(o.x, o.y, '#ffcf4a', 24); if (G.got.length === 3) openGate(); else say(`Golden apple ${G.got.length} of 3`, 2); return false;
  }).concat(G.loot2.splice(0)); tag(G.loot); stairs(dt);
}
function hud() {
  const p = duo() ? G.ps[0] : G.me; $('hp').style.width = p.hp / p.max * 100 + '%'; $('hpt').textContent = `${Math.ceil(p.hp)} / ${p.max}`; $('apples').textContent = `${G.got.length}/3`; $('coins').textContent = save.coins; if ($('keyi').hidden === !!G.key) $('keyi').hidden = !G.key;
  const s = p.sp / (p.spm || 1) * 100 + '%', d = p.dcd * 100 + '%'; $('ks').style.width = s; $('kd').style.width = d; $('ps').firstChild.style.height = s; $('pd').firstChild.style.height = d;
  if (duo()) { const q = G.ps[1], s = q.sp / (q.spm || 1) * 100 + '%', d = q.dcd * 100 + '%'; $('ks2').style.width = s; $('kd2').style.width = d; [['q1d', G.ps[0], 1], ['q1s', G.ps[0]], ['q2d', q, 1], ['q2s', q]].forEach(([id, o, x]) => $(id).firstChild.style.height = (x ? o.dcd : o.sp / (o.spm || 1)) * 100 + '%'); }
  const L = $('mates'), O = G.ps.filter(q => q !== p); while (L.children.length > O.length) L.lastChild.remove(); while (L.children.length < O.length) { const b = document.createElement('div'); b.className = 'bar'; b.append(document.createElement('i'), document.createElement('b')); L.append(b); }
  O.forEach((q, i) => { const b = L.children[i]; b.style.setProperty('--c', TINT[G.ps.indexOf(q)]); b.firstChild.style.width = q.hp / q.max * 100 + '%'; const t = q.h.name + (q.down ? ': down' : ''); if (b.lastChild.textContent !== t) b.lastChild.textContent = t; });
  if (G.boss) $('bhp').style.width = Math.max(0, G.boss.hp / G.boss.max * 100) + '%';
  { const t = [['sharp', 'Sharp blade'], ['iron', 'Iron skin'], ['regen', 'Healing']].filter(([k]) => p[k] > 0).map(([k, n]) => guest() ? n : `${n} ${Math.ceil(p[k])}`).join(' · '); if ($('buffs').textContent !== t) $('buffs').textContent = t; } powHud(); carHud(); if (BAG.up) drawBag();
  if (G.mt && G.t - G.mt < .1 && G.t >= G.mt) return; G.mt = G.t || .001; mini.imageSmoothingEnabled = false; mini.drawImage(G.miniBase, 0, 0, mini.canvas.width, mini.canvas.height); const k = mini.canvas.width / (W * T);
  marks(mini, k, 1);
}

/* ---------- desen ---------- */
function resize() { frame.s = 0; dpr = Math.min(2, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight; cv.width = vw * dpr; cv.height = vh * dpr; cam.b = cam.s = clamp(Math.sqrt(vw * vh / (15 * 9.5 * T * T)), .85, 2.2); menuArt(); }
function gateArt(c, X, Y) { for (let j = 0; j < 4; j++) { box(c, X + j * 12 + 1, Y - 20, 10, 64, 2, j % 2 ? '#7d5130' : '#8f6038'); poly(c, [[X + j * 12 + 1, Y - 19], [X + j * 12 + 6, Y - 28], [X + j * 12 + 11, Y - 19]], '#6b4527'); } box(c, X, Y - 6, T, 7, 0, '#3d3238'); box(c, X, Y + 24, T, 7, 0, '#3d3238'); for (let j = 0; j < 3; j++) ell(c, X + 8 + j * 16, Y - 2.5, 2, 2, '#c9b8a2'); }
// banul, inima și mărul de aur, ca obiecte 3D; întoarce false dacă e altceva
function loot3(c, land, o, b) { if (!DECOR.ok()) return false; if (o.k === 'coin') { DECOR.put(c, land, 'coin' + Math.round(Math.abs(Math.cos(o.t * 4)) * 5), o.x, o.y + 4); return true; } if (o.k === 'heart') { DECOR.put(c, land, 'heart', o.x, o.y + 6 + b * .5); return true; } if (o.k === 'apple') { if (land) LAND.halo(o.x, o.y - 12, 46 + b * 2, '#ffcf5a', .8); else glow(c, o.x, o.y - 12, 46, '#ffcf5a'); DECOR.put(c, land, 'mar', o.x, o.y + 13); return true; } return false; }
function lootArt(c, o) { const b = Math.sin(o.t * 4) * 3; if (loot3(c, false, o, b)) return;
    if (o.k === 'coin') { ell(c, o.x, o.y + 5, 5, 2, 'rgba(0,0,0,.25)'); const w = 5.5 * Math.abs(Math.cos(o.t * 4)) + 1; ell(c, o.x, o.y - 3, w, 5.5, '#d8932f'); ell(c, o.x - .5, o.y - 3.5, w * .7, 4, '#ffdc7a'); }
    if (o.k === 'item') { ell(c, o.x, o.y + 7, 12, 4, 'rgba(0,0,0,.28)'); ell(c, o.x, o.y - 8 + b, 21, 21, o.it < 4 ? 'rgba(155,227,106,.3)' : 'rgba(255,140,70,.3)'); c.save(); c.translate(o.x, o.y - 8 + b); drawItem(c, o.it); c.restore(); }
    if (o.k === 'heart') { c.save(); c.translate(o.x, o.y - 4 + b * .5); c.fillStyle = '#e23b4e'; c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-14, -2, -7, -11, 0, -4); c.bezierCurveTo(7, -11, 14, -2, 0, 8); c.fill(); ell(c, -4, -3, 2, 1.6, '#ff9a94'); c.restore(); }
    if (o.k === 'apple') { for (let i = 0; i < 3; i++) ell(c, o.x, o.y - 10 + b, 34 - i * 8, 34 - i * 8, 'rgba(255,207,90,.13)'); ell(c, o.x, o.y + 12, 17, 6, 'rgba(0,0,0,.28)'); box(c, o.x - 15, o.y - 1, 30, 14, 4, '#7d6a6c'); box(c, o.x - 18, o.y - 5, 36, 7, 3, '#a8969a'); const Y = o.y - 20 + b; ell(c, o.x - 4, Y, 10, 11, '#f0a52e'); ell(c, o.x + 4, Y, 10, 11, '#ffc23e'); ell(c, o.x + 6, Y - 4, 3, 4, '#fff0b8'); line(c, [[o.x, Y - 9], [o.x + 2, Y - 16]], '#5b3b26', 2.5); ell(c, o.x + 8, Y - 15, 6, 3, '#7fb14a', -.4); }
    if (o.k === 'chest' && o.pow) powChestArt(c, o, b); else if (o.k === 'chest' && o.key) keyChestArt(c, o.x, o.y, o.open, b); else if (o.k === 'chest' && o.ck) carChestArt(c, o.x, o.y, o.open, b); else if (o.k === 'chest') { ell(c, o.x, o.y + 13, 21, 6, 'rgba(0,0,0,.3)'); box(c, o.x - 18, o.y - 6, 36, 19, 3, '#8a4f28'); if (o.open) { box(c, o.x - 18, o.y - 20, 36, 11, 4, '#6b3a1d'); box(c, o.x - 16, o.y - 9, 32, 6, 1, '#2a1410'); } else { box(c, o.x - 19, o.y - 17, 38, 14, 7, '#a5622f'); box(c, o.x - 4, o.y - 7, 8, 9, 2, '#ffcf6a'); } box(c, o.x - 14, o.y - 5, 4, 18, 0, '#e0a93a'); box(c, o.x + 10, o.y - 5, 4, 18, 0, '#e0a93a'); } }
// aceleași lucruri, trimise plăcii video (desenate o dată, apoi refolosite)
function lootGL(o) {
  if (loot3(null, true, o, Math.sin(o.t * 4) * 3)) return; const b = Math.sin(o.t * 4) * 3, B = Math.round(b), as = (key, w, h, ox, oy, t) => LAND.spr('loot' + key, LAND.art(w, h, ox, oy, c => lit(() => lootArt(c, { ...o, x: 0, y: 0, t }))), -ox, -oy, w, h, o.x, o.y), at = v => Math.asin(clamp(v / 3, -1, 1)) / 4;
  if (o.k === 'coin') { const k = Math.round(Math.abs(Math.cos(o.t * 4)) * 5); return as('c' + k, 16, 20, 8, 11, Math.acos(k / 5) / 4); } if (o.k === 'item') return as('i' + o.it + '/' + (B >> 1), 46, 52, 23, 36, at(B)); if (o.k === 'heart') return as('h' + B, 26, 28, 13, 16, at(B)); if (o.k === 'apple') return as('a' + B, 74, 70, 37, 50, at(B)); if (o.pow) return as('w' + ultOf(G.mi) + (o.open ? 'o' : B >> 1), 110, 110, 55, 78, at(B)); if (o.key || o.ck) return as((o.ck ? 'r' : 'k') + (o.open ? 'o' : B >> 1), 84, 80, 42, 56, at(B)); as('x' + !!o.open, 44, 44, 22, 23, 0);
}
function wallGL(c, x, y, i) { const g = G.M.g, front = g[i + W] !== SOLID, v = (i * 7919 >> 3) % 4 + (front ? 4 : 0); if (DECOR.ok()) { LAND.spr('wall' + v, G.walls[v], 0, 0, T, front ? 74 : T, x, y - 26); if (g[i - 1] !== SOLID) LAND.rect(x, y - 26, 1.3, T, '#fff0d8', .3); if (g[i + 1] !== SOLID) LAND.rect(x + T - 1.6, y - 26, 1.6, front ? 74 : T, '#000000', .4); if (front) { LAND.rect(x, y + 20.4, T, 1.2, '#fff0d8', .3); LAND.rect(x, y + 40, T, 8, '#000000', .28); } if (front && i % 5 === 0) torchAt(c, true, x + 24, y + 45, i); return; } LAND.spr('wall' + v, G.walls[v], 0, 0, T, 74, x, y - 26); if (g[i - 1] !== SOLID) LAND.rect(x, y - 26, 1.6, T, '#ffe8cd', .34); if (g[i - W] !== SOLID) LAND.rect(x, y - 26, T, 1.8, '#ffe8cd', .34); if (g[i + 1] !== SOLID) LAND.rect(x + T - 2, y - 26, 2, T, '#000000', .5); if (front && i % 5 === 0) { const f = Math.sin(G.t * 11 + i) * 1.5; LAND.halo(x + 24, y + 26, 62 + f * 2, '#ff9a3c'); LAND.rect(x + 22, y + 31, 4, 12, '#3a2418'); LAND.rect(x + 20, y + 29, 8, 3, '#4a4a50'); LAND.el(x + 24, y + 24, 4.4, 7.5 + f, '#ff7a1e'); LAND.el(x + 24, y + 26, 2.4, 4.5 + f, '#ffe9a0'); } }
function groundFx() { const { el, hoop, rect } = LAND; for (const e of G.fx) { const z = 1 - e.l / e.m;
  if (e.k === 'pool') { const a = Math.min(1, e.l * 2) * .75; el(e.x, e.y, 54, 38, e.fire ? '#a82a1c' : '#4f7a24', a); el(e.x, e.y - 2, 47, 32, e.fire ? '#ff7a2e' : '#8fcf3a', a); for (let i = 0; i < 5; i++) { const q = (G.t * .9 + i * .37) % 1; el(e.x + Math.cos(i * 2.4) * 28, e.y + Math.sin(i * 2.4) * 18 - q * 7, 5 * q * (e.fire ? 1.6 : 1), 5 * q * (e.fire ? 2.4 : 1), e.fire ? '#ffd04a' : '#d8f58a', a); } }
  if (e.k === 'quake') { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const R = Math.max(1, 195 * z - i * 22 - j * 3); hoop(e.x, e.y + 6, R, R * .8, (e.water ? ['#2f9ad0', '#8ae0f5', '#eafcff'] : ['#ffcf6a', '#fff3df', '#8a5226'])[i], 1 - z); } if (!e.water) for (let i = 0; i < 9; i++) rect(24, -2, 126, 4, '#2a1220', 1 - z, i * TAU / 9, e.x, e.y); }
  if (e.k === 'hole') { const R = 90 * Math.min(1, z * 6, e.l * 4); for (let i = 0; i < 3; i++) el(e.x, e.y, R * (1.5 - i * .3), R * (1.2 - i * .24), ['#5a3a9a40', '#7a4ac070', '#2a1450'][i]); for (let i = 0; i < 9; i++) { const q = 1 - (G.t * .9 + i / 9) % 1, a = i * 2.4 + G.t * 5; el(e.x + Math.cos(a) * R * 1.6 * q, e.y + Math.sin(a) * R * 1.28 * q, 4, 3.2, i % 2 ? '#ff8ad0' : '#ffe08a'); } el(e.x, e.y, R * .4, R * .32, '#0d0512'); }
  if (e.k === 'meteor') { const q = clamp(1 - e.l / .5, 0, 1); el(e.x, e.y, 62 * q, 48 * q, '#ff8c32', .28); }
  if (e.k === 'sleep') { el(e.x, e.y, 380 * z, 310 * z, '#8a6ab0', (1 - z) * .55); el(e.x, e.y, 300 * z, 245 * z, '#b8a0d8', (1 - z) * .55); }
  if (e.k === 'slam') { el(e.x, e.y, e.R, e.R * .8, '#e22832', .22); el(e.x, e.y, e.R * z, e.R * .8 * z, '#e22832', .4); hoop(e.x, e.y, e.R, e.R * .8, '#ff6a5a'); }
  if (e.k === 'lane') { rect(0, -30, 370, 60, '#e22832', .25, e.a, e.b.x, e.b.y); rect(0, -30, 370 * z, 60, '#e22832', .35, e.a, e.b.x, e.b.y); } } }
// făclia de pe zid: suport de fier 3D și flacără care pâlpâie
const flameArt = c => { for (const [w, h, a, b] of [[7, 13, 'rgba(255,96,20,.85)', 'rgba(255,60,10,0)'], [4.6, 9.5, 'rgba(255,190,70,1)', 'rgba(255,120,20,0)'], [2.6, 6, 'rgba(255,250,215,1)', 'rgba(255,220,120,0)']]) { c.save(); c.translate(0, -h * .62); c.scale(w, h); const g = c.createRadialGradient(0, .28, 0, 0, 0, 1); g.addColorStop(0, a); g.addColorStop(.45, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(.35, -.45, .85, -.05, .72, .45); c.bezierCurveTo(.6, .95, -.6, .95, -.72, .45); c.bezierCurveTo(-.85, -.05, -.35, -.45, 0, -1); c.fill(); c.restore(); } };
function torchAt(c, land, X, Y, i) { const t = calm ? 0 : G.t, f = Math.sin(t * 11 + i) * .1 + Math.sin(t * 17 + i * 2) * .06, k = Math.sin(t * 7 + i) * .12, y = Y - 21; if (land) { LAND.halo(X, y - 4, 64 + f * 20, '#ff9a3c'); DECOR.put(c, true, 'torch', X, Y - 7); LAND.spr('flame', LAND.art(20, 24, 10, 20, flameArt, 4), -10, -20, 20, 24, X, y + 1, 1, 1, k, 1 + f); } else { glow(c, X, y - 4, 64, '#ff9a3c'); DECOR.put(c, false, 'torch', X, Y - 7); c.save(); c.translate(X, y + 1); c.transform(1, 0, k, 1 + f, 0, 0); flameArt(c); c.restore(); } }
// ce stă pe pământ: podul, cercul arenei; pietrele și mărunțișurile intră în rând cu eroii, după adâncime
function decoFlat(c, land, x0, x1, y0, y1) {
  const B = G.M.br ||= bridges(G.M), g = G.M.g; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (g[i] !== BRIDGE) continue; DECOR.put(c, land, 'p' + B.D.get(i) + (i * 7919 >> 3) % 3 + (g[i + W] === LIQ ? 'f' : ''), x * T, y * T); }
  for (const [n, x, y, o] of G.ground.ring || []) if (x > x0 * T - 20 && x < x1 * T + 68 && y > y0 * T - 20 && y < y1 * T + 68) DECOR.put(c, land, n, x, y, 1, 1, o);
}
function decoUp(c, Q, land, inUp) {
  for (const [n, x, y, f, z, o, s] of G.ground.deco || []) if (inUp(x, y, 30, 30)) Q.push([y - 2, () => DECOR.put(c, land, n, x, y, f, z, o, s)]);
  for (const [x, y] of G.M.br?.P || []) if (inUp(x, y, 20, 40)) Q.push([y, () => DECOR.put(c, land, 'post', x, y)]);
  if (!G.gateOpen) { const e = G.M.gt ||= (() => { let a = W, b = 0, u = H, v = 0; G.M.g.forEach((t, i) => { if (t === GATE) { const x = i % W, y = i / W | 0; a = Math.min(a, x); b = Math.max(b, x + 1); u = Math.min(u, y); v = Math.max(v, y + 1); } }); return b > a ? [(a + b) / 2 * T, G.M.side > 0 ? v * T - 14 : (u + v) / 2 * T + 6, (b - a) / 3] : [0, 0, 0]; })(); if (e[2] && inUp(e[0], e[1] - 40, 110, 90)) Q.push([e[1], () => DECOR.put(c, land, 'gate', e[0], e[1], 1, e[2])]); }
}
// bilă lucioasă, cu lumină și umbră; ținută minte pe culoare
const BALLS = new Map(); function orb(c, r, col, x = 0, y = 0, aura = 1) { let v = BALLS.get(col); if (!v) { const [R, g, b] = rgb(col.length > 7 ? col.slice(0, 7) : col), m = (k, w) => `rgb(${[R, g, b].map(q => Math.min(255, q * k + w) | 0)})`; v = document.createElement('canvas'); v.width = v.height = 128; const d = v.getContext('2d'); d.translate(64, 64); let q = d.createRadialGradient(0, 0, 26, 0, 0, 62); q.addColorStop(0, `rgba(${R},${g},${b},.6)`); q.addColorStop(1, `rgba(${R},${g},${b},0)`); v.aura = q; const o = document.createElement('canvas'); o.width = o.height = 128; const e = o.getContext('2d'); e.translate(64, 64); e.fillStyle = q; e.fillRect(-64, -64, 128, 128); q = d.createRadialGradient(-10, -12, 2, 0, 0, 33); q.addColorStop(0, m(1.15, 90)); q.addColorStop(.4, m(1, 14)); q.addColorStop(.78, m(.55, 0)); q.addColorStop(.92, m(.3, 0)); q.addColorStop(1, m(.62, 10)); d.fillStyle = q; d.beginPath(); d.arc(0, 0, 32, 0, TAU); d.fill(); q = d.createRadialGradient(-11, -14, 0, -11, -14, 11); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.35, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); d.fillStyle = q; d.beginPath(); d.arc(0, 0, 32, 0, TAU); d.fill(); v = [v, o]; if (BALLS.size > 30) BALLS.clear(); BALLS.set(col, v); } const k = r * 2; if (aura) c.drawImage(v[1], x - k, y - k, k * 2, k * 2); c.drawImage(v[0], x - k, y - k, k * 2, k * 2); }
function wallBlock(c, x, y, i) { if (DECOR.ok()) { const f = G.M.g[i + W] !== SOLID; c.drawImage(G.walls[(i * 7919 >> 3) % 4 + (f ? 4 : 0)], x, y - 26, T, f ? 74 : T); if (f && i % 5 === 0) torchAt(c, false, x + 24, y + 45, i); return; } const front = G.M.g[i + W] !== SOLID; c.drawImage(G.walls[(i * 7919 >> 3) % 4 + (front ? 4 : 0)], x, y - 26, T, 74); const o = d => G.M.g[i + d] !== SOLID; c.fillStyle = 'rgba(255,232,205,.34)'; if (o(-1)) c.fillRect(x, y - 26, 1.6, T); if (o(-W)) c.fillRect(x, y - 26, T, 1.8); if (o(1)) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x + T - 2, y - 26, 2, T); } if (front && i % 5 === 0) { const f = Math.sin(G.t * 11 + i) * 1.5; glow(c, x + 24, y + 26, 62 + f * 2, '#ff9a3c'); line(c, [[x + 24, y + 42], [x + 24, y + 31]], '#3a2418', 4); box(c, x + 20, y + 29, 8, 3, 1, '#4a4a50'); ell(c, x + 24, y + 24, 4.4, 7.5 + f, '#ff7a1e'); ell(c, x + 24, y + 26, 2.4, 4.5 + f, '#ffe9a0'); } }
const FOEINK = [.8, .77, .76, 1]; // monștrii: aceeași lumină ca eroii fotografiați, fără să se albească la soare
function drawActor(c, e, fn, sc = 1) { c.save(); c.translate(e.x + e.r * .3, e.y + 8); c.scale(e.r * 1.7, e.r * .62); c.fillStyle = unit(c, 'g', '#05030c'); c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.fill(); c.restore(); c.save(); c.translate(e.x, e.y + 8); c.scale(e.face * sc, sc); if (e.hurt > 0) { c.translate(Math.sin(e.t * 90) * 2, 0); c.globalAlpha = .6; } actor(c, e, q => fn(q || c), sc, ['wolf', 'bat'].includes(e.art) || e.id === 'gnarl' || e.k === 'wolf'); c.restore(); }
// pașii: cât s-a mișcat fiecare de la cadrul trecut; de aici iau picioarele faza, iar pământul urmele
const NOFEET = /shark|gator|bat|ghost|bird|spirit|worm/;
const HEROV = .58, FOEV = .66; // cât din viteza scrisă în tabel se folosește: eroii merg, nu zboară, iar monștrii țin pasul cu ei
function strides() {
  const dt = clamp(G.t - (G.gl ?? G.t), 0, .1), S = G.steps ||= []; G.gl = G.t; if (!dt) return;
  const one = (e, z, hero) => {
    const dx = e.x - (e.gx ?? e.x), dy = e.y - (e.gy ?? e.y), l0 = Math.hypot(dx, dy), l = Math.hypot(dx, dy * (hero ? 1.08 : 1.25)) / z, on = e.mv && l0 < 70 && l / dt > 10; e.gx = e.x; e.gy = e.y; e.gv = (e.gv || 0) + ((on ? l / dt : 0) - (e.gv || 0)) * (1 - Math.exp(-dt * 12)); e.ga = (e.ga || 0) + ((on ? 1 : 0) - (e.ga || 0)) * (1 - Math.exp(-dt * 14)); e.gp ??= 0; e.gt ??= e.t || 0; if (!on) return;
    const pic = !hero && e.pic && PHOTO.has(e.pic), [L, d, slow = 1] = pic ? PHOTO.stride(e.pic, e.gv) : (hero ? PHOTO : D3).pace(e.gv), was = Math.floor(e.gp * 2); e.gp += l * slow / (2 * L / d * (hero ? PHOTO.fit(e.look.fit) : 1)); e.gt += l / 110; e.gdx = dx / l0; e.gdy = dy / l0; const n = Math.floor(e.gp * 2); if (n === was) return; e.sn = n;
    if (calm || e.boss || NOFEET.test(e.m3 || e.art || '') || Math.abs(e.x - G.cx) > 700 || Math.abs(e.y - G.cy) > 700) return; const g = tile(e.x, e.y); if (g !== FLOOR && g !== PATH) return; const q = n % 2 ? -1 : 1; S.push({ x: e.x + e.gdx * L * z * .8 - e.gdy * 3.4 * q * z, y: e.y + 7 + e.gdy * L * z * .5 + e.gdx * 2.2 * q * z, a: Math.atan2(e.gdy * .7, e.gdx), z, t: G.t }); if (S.length > 420) S.shift();
  };
  for (const p of G.ps) if (!p.ride && !p.down) one(p, 1, 1); for (const f of G.foes) one(f, f.z3 || f.size || (f.art === 'imp' && !f.m3 ? .84 : 1)); for (const o of G.pals) if (o.k === 'wolf') one(o, 1); if (G.boss) one(G.boss, G.boss.pic ? 1.35 : D3.bossZ(G.boss.art || G.boss.id)); G.steps = S.filter(o => G.t - o.t < 5);
}
function render() {
  if (!vw) return; const c = C, p = G.me, { g } = G.M, two = duo() ? G.ps : null; const vr = p.ride ? 26 + G.car.v * .24 : 26; let ax = p.x + p.fx * vr, ay = p.y - 14 + p.fy * vr * .8;
  const F = film(), boss = G.boss?.st === 'intro' ? F : 0; if (boss) { ax += (G.boss.x - ax) * boss; ay += (G.boss.y - 30 - ay) * boss; }
  if (two) { const [a, b] = two; ax = (a.x + b.x) / 2; ay = (a.y + b.y) / 2 - 14; if (a.ride) { ax += a.fx * vr; ay += a.fy * vr * .8; } const z = clamp(Math.min((vw - 110) / (Math.abs(a.x - b.x) + 1), (vh - 180) / (Math.abs(a.y - b.y) + 1)), cam.b * .6, cam.b); cam.s += (z - cam.s) * .08; } // camera de film: urmărește lin, la fel pe orice ecran, și se depărtează puțin când alergi sau te eschivezi
  const now = performance.now(), dt = clamp((now - (cam.t || now)) / 1000, 0, .1); cam.t = now; { const v = dt ? Math.hypot(p.x - (cam.px ?? p.x), p.y - (cam.py ?? p.y)) / dt : 0; if (v > 1200) cam.v = 0; cam.px = p.x; cam.py = p.y; cam.v = (cam.v || 0) + ((v > 1200 ? 0 : v) - (cam.v || 0)) * (1 - Math.exp(-5 * dt)); cam.z = (cam.z || 1) + ((calm || two ? 1 : 1.05 - .17 * clamp(cam.v / 420, 0, 1)) - (cam.z || 1)) * (1 - Math.exp(-2.4 * dt)); }
  const s = cam.s * cam.z * (1 + F * .22) * (1 + .1 * (G.punch || 0) ** 2), three = D3.on();
  const hx = vw / 2 / s, hy = vh / 2 / s, k = 1 - Math.exp(-7 * dt); cam.x += (ax - cam.x) * k; cam.y += (ay - cam.y) * k;
  cam.x = hx * 2 > W * T ? W * T / 2 : clamp(cam.x, hx, W * T - hx); cam.y = hy * 2 > H * T ? H * T / 2 : clamp(cam.y, hy, H * T - hy);
  const land = LAND.ok(); if (LAND.shown !== land) { LAND.shown = land; D3.cv.hidden = !land; } c.setTransform(dpr, 0, 0, dpr, 0, 0); if (land) c.clearRect(0, 0, vw, vh); else { c.fillStyle = G.m.mini[1]; c.fillRect(0, 0, vw, vh); }
  c.translate(vw / 2 + (Math.random() - .5) * G.shake, vh / 2 + (Math.random() - .5) * G.shake); c.scale(s, s); c.translate(-cam.x, -cam.y);
  const inUp = (x, y, a, b) => Math.abs(x - cam.x) < hx + a && Math.abs(y - cam.y) < hy + b; let up = false;
  G.cx = cam.x; G.cy = cam.y; const L = cam.x - hx, U = cam.y - hy, q = G.ground.width / (W * T); if (land) { LAND.open(c); drawPads(L, U, hx * 2, hy * 2); if (DECOR.ok()) decoFlat(c, true, Math.max(0, (L / T | 0) - 1), Math.min(W - 1, ((L + hx * 2) / T | 0) + 1), Math.max(0, (U / T | 0) - 2), Math.min(H - 1, ((U + hy * 2) / T | 0) + 1)); up = drawFloor(c, true, inUp); LAND.prints(); drawDust(c, true); groundFx(); } else { const x = Math.max(0, L - 12), y = Math.max(0, U - 12), w = Math.min(W * T - x, hx * 2 + 24), h = Math.min(H * T - y, hy * 2 + 24); c.drawImage(G.ground, x * q, y * q, w * q, h * q, x, y, w, h); }
  const x0 = Math.max(0, (L / T | 0) - 1), x1 = Math.min(W - 1, ((L + hx * 2) / T | 0) + 1), y0 = Math.max(0, (U / T | 0) - 1), y1 = Math.min(H - 1, ((U + hy * 2) / T | 0) + 3), Q = [];
  if (!land) { G.soil ||= c.createPattern(detail(G.m.b), 'repeat'); G.soil.setTransform(new DOMMatrix().scale(.3)); c.fillStyle = G.soil; c.fillRect(L, U, hx * 2, hy * 2); } const wet = land || drawWater(c, s, x0, x1, y0, y1);
  if (up || !land && drawFloor(c, false, inUp)) { if (!G.upOpen) Q.push([(G.M.up.y + G.M.up.h - 2) * T + 40, () => drawGrille(c, land)]); Q.push([(G.M.up.y + G.M.up.h) * T - 60, () => drawTorches(c, land)]); if (DECOR.ok() && DECOR.AT.grinda) { const U = G.M.up, by = (U.y + U.h) * T - 172; Q.push([by, () => DECOR.put(c, land, 'grinda', (U.x + 4.5) * T, by, 1, 1, woodTint())]); if ([0, 4, 8, 9].includes(G.m.b)) for (const [x, y, v, f] of [[2.72, 1.9, 0, 1], [6.3, 1.4, 1, -1], [2.75, 4.6, 2, -1], [6.28, 3.4, 0, -1], [6.3, 5.6, 2, 1]]) { const Y = (U.y + U.h - y) * T; Q.push([Y + 20, () => DECOR.put(c, land, 'ied' + v, (U.x + x) * T, Y, f)]); } } }
  if (!land) drawDust(c, false); drawHangar(c, Q, land, inUp);
  for (const o of upWild()) if (inUp(o.x, o.y - 20, 60, 60)) Q.push([o.y - (o.k === 'log' ? 6 : 0), () => drawWild(c, o, land)]);
  for (const o of upTrees()) if (inUp(o.x, o.y - 50 * o.z, 58 * o.z, 60 * o.z)) Q.push([o.y, () => drawTree(c, o, land)]);
  if (G.grass) for (let j = Math.max(0, U / 16 | 0); j <= Math.min(H * 3 - 1, (U + hy * 2 + 34) / 16 | 0); j++) { const L2 = G.grass[j]; if (L2.length) Q.push([j * 16 + 12, () => land ? grassGL(L2, L - 24, L + hx * 2 + 24) : drawGrass(c, L2, L - 24, L + hx * 2 + 24)]); }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x, t = g[i];
    if (t === LIQ && !calm && !wet) { const a = G.t * 1.2 + i * 1.7, z = (Math.sin(a) + 1) / 2; c.globalAlpha = z * .6; ell(c, x * T + 24 + Math.cos(i) * 12, y * T + 26, 7 * z, 2 * z, G.m.lava ? '#ffe08a' : '#fff'); c.globalAlpha = 1; }
    if (t === SOLID) Q.push([y * T + 40, () => { if (!G.props) return (land ? wallGL : wallBlock)(c, x * T, y * T, i); const { v, X, Y, z, f } = propAt(i), hide = G.ps.some(p => Math.abs(p.x - X) < 30 && p.y < Y && p.y > Y - 75); if (land) { const w = STAGE.rich && !calm && ![2, 3, 5, 6, 7, 8, 9].includes(G.m.b) ? Math.sin(G.t * 1.1 + X * .02 + Y * .01) * .018 : 0; return LAND.spr('prop' + v, G.props[v], -58, -105, 116, 120, X, Y, hide ? .45 : 1, z * f, z * f * w, z, 0, .3); } if (hide) c.globalAlpha = .45; c.save(); c.translate(X, Y); c.scale(z * f, z); { if (STAGE.rich && !calm && ![2, 3, 5, 6, 7, 8, 9].includes(G.m.b)) c.transform(1, 0, Math.sin(G.t * 1.1 + X * .02 + Y * .01) * .018, 1, 0, 0); c.drawImage(G.props[v], -58, -105, 116, 120); }; c.restore(); c.globalAlpha = 1; }]);
    if (t === GATE && !DECOR.ok()) Q.push([y * T + 40, () => land ? LAND.spr('gate', LAND.art(52, 76, 2, 30, c => gateArt(c, 0, 0)), -2, -30, 52, 76, x * T, y * T) : gateArt(c, x * T, y * T)]); }
  if (DECOR.ok()) { if (!land) decoFlat(c, false, x0, x1, y0, y1); decoUp(c, Q, land, inUp); }
  if (!land) for (const e of G.fx) { const z = 1 - e.l / e.m;
    if (e.k === 'pool') { c.globalAlpha = Math.min(1, e.l * 2) * .75; ell(c, e.x, e.y, 54, 38, e.fire ? '#a82a1c' : '#4f7a24'); ell(c, e.x, e.y - 2, 47, 32, e.fire ? '#ff7a2e' : '#8fcf3a'); for (let i = 0; i < 5; i++) { const q = (G.t * .9 + i * .37) % 1; ell(c, e.x + Math.cos(i * 2.4) * 28, e.y + Math.sin(i * 2.4) * 18 - q * 7, 5 * q * (e.fire ? 1.6 : 1), 5 * q * (e.fire ? 2.4 : 1), e.fire ? '#ffd04a' : '#d8f58a'); } c.globalAlpha = 1; }
    if (e.k === 'quake') { c.globalAlpha = 1 - z; for (let i = 0; i < 3; i++) { c.strokeStyle = (e.water ? ['#2f9ad0', '#8ae0f5', '#eafcff'] : ['#ffcf6a', '#fff3df', '#8a5226'])[i]; c.lineWidth = 12 - i * 3; const R = Math.max(1, 195 * z - i * 22); c.beginPath(); c.ellipse(e.x, e.y + 6, R, R * .8, 0, 0, TAU); c.stroke(); } if (!e.water) for (let i = 0; i < 9; i++) { const a = i * TAU / 9, x = Math.cos(a), y = Math.sin(a) * .8; line(c, [[e.x + x * 24, e.y + y * 24], [e.x + x * 80 - y * 14, e.y + y * 80 + x * 14], [e.x + x * 150, e.y + y * 150]], '#2a1220', 4); } c.globalAlpha = 1; }
    if (e.k === 'hole') { const R = 90 * Math.min(1, z * 6, e.l * 4); c.save(); c.translate(e.x, e.y); c.scale(1, .8); for (let i = 0; i < 3; i++) ell(c, 0, 0, R * (1.5 - i * .3), R * (1.5 - i * .3), ['#5a3a9a40', '#7a4ac070', '#2a1450'][i]); for (let i = 0; i < 9; i++) { const q = 1 - (G.t * .9 + i / 9) % 1, a = i * 2.4 + G.t * 5; ell(c, Math.cos(a) * R * 1.6 * q, Math.sin(a) * R * 1.6 * q, 4, 4, i % 2 ? '#ff8ad0' : '#ffe08a'); } ell(c, 0, 0, R * .4, R * .4, '#0d0512'); c.restore(); }
    if (e.k === 'meteor') { const q = clamp(1 - e.l / .5, 0, 1); ell(c, e.x, e.y, 62 * q, 48 * q, 'rgba(255,140,50,.28)'); }
    if (e.k === 'sleep') { c.globalAlpha = (1 - z) * .55; ell(c, e.x, e.y, 380 * z, 310 * z, '#8a6ab0'); ell(c, e.x, e.y, 300 * z, 245 * z, '#b8a0d8'); c.globalAlpha = 1; }
    if (e.k === 'slam') { ell(c, e.x, e.y, e.R, e.R * .8, 'rgba(226,40,50,.22)'); ell(c, e.x, e.y, e.R * z, e.R * .8 * z, 'rgba(226,40,50,.4)'); c.strokeStyle = '#ff6a5a'; c.lineWidth = 3; c.beginPath(); c.ellipse(e.x, e.y, e.R, e.R * .8, 0, 0, TAU); c.stroke(); }
    if (e.k === 'lane') { c.save(); c.translate(e.b.x, e.b.y); c.rotate(e.a); c.fillStyle = 'rgba(226,40,50,.25)'; c.fillRect(0, -30, 370, 60); c.fillStyle = 'rgba(226,40,50,.35)'; c.fillRect(0, -30, 370 * z, 60); c.restore(); } }
  for (const o of G.loot) if (Math.abs(o.x - cam.x) < hx + 60 && Math.abs(o.y - cam.y) < hy + 60) if (!three || o.k !== 'chest') Q.push([o.y, () => land ? lootGL(o) : lootArt(c, o)]);
  strides(); if (three) D3.begin(); const seen = (o, m) => Math.abs(o.x - cam.x) < hx + 60 && Math.abs(o.y - cam.y) < hy + m, Z0 = s * dpr * (land ? LAND.res() : STAGE.rich ? 1 : .7), [ZF, Z3] = three ? D3.room([...G.loot.filter(o => o.k === 'chest' && seen(o, 60)).map(o => [o.pow || o.ra > 3 ? 1.3 : 1]), ...G.foes.filter(f => seen(f, 80)).map(f => [f.aqua ? 1.4 : 1]), ...G.pals.map(() => [1]), ...(G.car?.st && inUp(G.car.x, G.car.y - 20, 110, 90) ? [[1.95, 1]] : []), ...(G.boss && G.boss.st !== 'dive' ? [[1.95, 1]] : []), ...G.ps.filter(p => !p.ride).map(() => [1, 1])], Z0) : [Z0, Z0]; if (three) for (const o of G.loot) if (o.k === 'chest' && Math.abs(o.x - cam.x) < hx + 60 && Math.abs(o.y - cam.y) < hy + 60) drawChest(c, o, Q, ZF, land, dt); const put3 = (e, q) => { if (land && !NOFEET.test(e.m3 || e.art || '')) LAND.feet(e, e.boss ? D3.bossZ(e.art || e.id) : 1); if (land) return LAND.hero(q, e.x + (e.hurt > 0 ? Math.sin(e.t * 90) * 2 : 0), e.y + 8, e.hurt > 0 ? .6 : 1, e.aqua, e.hurt > 0 ? undefined : FOEINK); const a = c.globalAlpha; if (e.hurt > 0) c.globalAlpha = a * .6; D3.put(c, q, e.x + (e.hurt > 0 ? Math.sin(e.t * 90) * 2 : 0), e.y + 8); c.globalAlpha = a; };
  for (const f of G.foes) if (Math.abs(f.x - cam.x) < hx + 60 && Math.abs(f.y - cam.y) < hy + 80) { const q3 = three && (f.aqua ? D3.add(ZF, yawFoe(f), 1.4, () => D3.pose(f.sk || 0, f.pt || 0, 0, true, () => D3.foe(f, f))) : D3.add(ZF, yawFoe(f), 1, () => tinted(f, () => D3.foe(f, f)))); Q.push([f.y + 8, () => { const fy = f.y + (q3 && f.pic ? PHOTO.short(f.pic) : 0); if (q3) { if (land && f.m3 === 'spirit') LAND.halo(f.x, f.y - 24, 46 + Math.sin(f.t * 3) * 3, f.c3[0]); else if (f.m3 === 'spirit') { const R = 44 + Math.sin(f.t * 3) * 3, h = c.createRadialGradient(f.x, f.y - 24, 4, f.x, f.y - 24, R); h.addColorStop(0, f.c3[0] + '88'); h.addColorStop(.5, f.c3[0] + '30'); h.addColorStop(1, f.c3[0] + '00'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = h; c.fillRect(f.x - R, f.y - 24 - R, R * 2, R * 2); c.restore(); } put3(f, q3); } else drawActor(c, f, c => tinted(f, () => drawFoe(c, f, f))); if (f.hp < f.max) { box(c, f.x - 17, fy - 67, 34, 6, 3, '#1b0a14'); box(c, f.x - 16, fy - 66, Math.max(2, 32 * f.hp / f.max), 4, 2, '#e23b4e'); } if (f.stun > 0) for (let i = 0; i < 3; i++) { const a = G.t * 5 + i * TAU / 3; ell(c, f.x + Math.cos(a) * 14, fy - 52 + Math.sin(a) * 4, 3, 3, '#ffe08a'); } if (f.wind) { box(c, f.x - 2.5, fy - 88, 5, 11, 2, '#ffcf4a'); ell(c, f.x, fy - 73, 2.8, 2.8, '#ffcf4a'); } }]); }
  for (const o of G.pals) { const x = o.x - (o.lx ?? o.x), y = o.y - (o.ly ?? o.y); o.lx = o.x; o.ly = o.y; const q3 = three && D3.add(ZF, o.k === 'wolf' ? Math.hypot(x, y) > .15 ? yawOf(o, x, y) : o.yw ?? 0 : o.face * 1.3, 1, () => o.k === 'wolf' ? D3.wolf(['#a8845c', '#7a5a3c', '#f0dcc0'], o) : D3.turret(o)); Q.push([o.y + 8, () => { if (o.l < 1.5 && Math.sin(o.l * 20) > 0) return; if (q3) return put3(o, q3); if (o.k === 'wolf') return drawActor(c, o, c => wolf(c, ['#a8845c', '#7a5a3c', '#f0dcc0'], o)); drawActor(c, o, c => { [-12, 0, 12].forEach(x => line(c, [[0, -16], [x, 0]], '#5a3a24', 4)); box(c, -11, -31, 22, 17, 4, '#c98a3a'); ell(c, 0, -22, 5, 5, '#e0a93a'); box(c, 6, -28, 19, 8, 2, '#6a4a34'); if (o.cool > .18) ell(c, 28, -24, 6, 5, '#ffe08a'); }); }]); }
  drawCar(c, Q, three, Z3, land, inUp, put3); drawSplash(c, Q, land);
  if (G.boss && G.boss.st !== 'dive') { const b = G.boss, q3 = three && D3.add(Z3, yawFoe(b), 1.95, () => tinted(b, () => D3.boss(b.art || b.id, b))); Q.push([b.y + 8, () => q3 ? put3(b, q3) : drawActor(c, b, c => tinted(b, () => drawBoss(c, b.art || b.id, b)))]); }
  G.ps.forEach((p, pi) => { if (p.ride) return; const spin = G.fx.find(e => e.k === 'spin' && e.own === p), show = p.item >= 0 && !p.mv && !p.atk, yw = yawOf(p, show ? p.fx * .5 : p.fx, show ? 1 : p.fy), look3 = { ...p.look, lamp: p.lamp, item: p.item, ht: p.ht, who: pi, aim: Math.atan2(p.fy, Math.abs(p.fx) + .15), swim: (p.deep || 0) > .5 && !p.jump ? 1 : 0 }, wet = (p.deep || 0) > .04, ju = p.jump > 0 ? Math.sin((1 - p.jump / .36) * Math.PI) : 0, py = (p.sk || 0) + (p.lift || 0) + ju * 19, pa = ju * .5 + (wet && p.mv && !p.atk ? .28 * p.deep : 0); // cu ceva în mână, eroul stă cu fața spre tine if (p.down) { look3.weapon = 'none'; look3.cape = null; } else if (G.shots.some(s => SHOT[s.k]?.back && s.own === p)) look3.weapon = 'none';
    const q3 = three && D3.add(Z3, p.down ? 1.25 : spin ? spin.l * 24 : yw, 1, () => D3.pose(p.down ? wet ? -4 : 0 : py, p.down ? 0 : pa, 0, wet, () => D3.man(look3, p.down ? { t: 1, mv: false, atk: 0 } : { t: G.t, mv: p.mv, atk: p.atk, ga: p.ga, gp: p.gp, gv: p.gv })), 1, p.down ? -Math.PI / 2 : 0); Q.push([p.y + 8 + ((p.lift || 0) > .5 ? 26 : 0), () => { const many = G.ps.length > 1; if (many && land) LAND.hoop(p.x, p.y + 9, 21, 9.5, TINT[pi]); else if (many) { c.strokeStyle = TINT[pi]; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x, p.y + 9, 21, 9.5, 0, 0, TAU); c.stroke(); }
    if (p.down) { if (q3) { if (land) LAND.hero(q3, p.x, p.y + 6, .8); else { c.globalAlpha = .8; D3.put(c, q3, p.x, p.y + 6); c.globalAlpha = 1; } } else { c.save(); c.translate(p.x - 22, p.y + 6); c.rotate(Math.PI / 2 - .12); c.scale(.95, -.95); c.globalAlpha = .75; human(c, { ...p.look, weapon: 'none', cape: null }, { t: 1, mv: false, up: false, atk: 0 }); c.restore(); } c.lineWidth = 6; c.strokeStyle = '#1b0a14'; c.beginPath(); c.arc(p.x, p.y - 34, 14, 0, TAU); c.stroke(); c.strokeStyle = '#9be36a'; c.beginPath(); c.arc(p.x, p.y - 34, 14, -Math.PI / 2, -Math.PI / 2 + TAU * p.rev / 2.5); c.stroke(); line(c, [[p.x - 5, p.y - 34], [p.x + 5, p.y - 34]], '#fff', 3); line(c, [[p.x, p.y - 39], [p.x, p.y - 29]], '#fff', 3); return; }
    const sp = G.fx.find(e => e.k === 'spin' && e.own === p); c.globalAlpha = 1; if (p.inv > 0 && !sp && Math.sin(G.t * 40) > .3 && G.t > 1) c.globalAlpha = .55; if (p.shield > 0) c.globalAlpha = 1; if (p.van > 0) c.globalAlpha = .35; if (q3 && land) { if (!wet && !p.jump) LAND.feet(p, 1, c.globalAlpha); LAND.hero(q3, p.x, p.y + 8, c.globalAlpha, wet); } else if (q3) D3.put(c, q3, p.x, p.y + 8); else drawActor(c, { ...p, t: G.t, face: sp ? (Math.sin(sp.l * 40) > 0 ? 1 : -1) : p.face, hurt: 0 }, c => human(c, G.shots.some(s => SHOT[s.k]?.back && s.own === p) ? { ...p.look, weapon: 'none' } : p.look, { t: G.t, mv: p.mv, up: p.up, atk: p.atk, gp: p.gp })); if (!q3 && p.item >= 0) { c.save(); c.translate(p.x + 17, p.y - 20); c.scale(.6, .6); drawItem(c, p.item); c.restore(); } else if (!q3 && p.lamp) { c.save(); c.translate(p.x + p.face * 15, p.y - 11); c.rotate(Math.atan2(p.fy, p.fx)); line(c, [[-6, 0], [5, 0]], '#30343a', 5); line(c, [[5, 0], [9, 0]], '#b08a3e', 8); ell(c, 10, 0, 2.5, 4.5, '#fff6d0'); c.restore(); } c.globalAlpha = 1; if (p.shield > 0) { ell(c, p.x, p.y - 16, 46, 46, 'rgba(255,207,74,.22)'); c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 + G.t; c.lineTo(p.x + Math.cos(a) * 46, p.y - 16 + Math.sin(a) * 46); } c.stroke(); } if (p.rage > 0) for (let i = 0; i < 4; i++) { const a = G.t * 9 + i * TAU / 4, x = p.x + Math.cos(a) * 24, y = p.y - 18 + Math.sin(a) * 22; line(c, [[x, y], [x + 5, y - 7], [x + 2, y - 7], [x + 7, y - 15]], '#8ff4ff', 2.2); } if (p.song > 0) for (let i = 0; i < 3; i++) { const q = (G.t * .8 + i / 3) % 1, x = p.x - 22 + i * 22, y = p.y - 34 - q * 30; ell(c, x, y, 4, 3.2, '#ffcf4a', -.4); line(c, [[x + 3.5, y], [x + 3.5, y - 11]], '#ffcf4a', 2); } }]); }); if (three) D3.end(darkness(), land);
  Q.sort((a, b) => a[0] - b[0]); lit(() => { for (const z of Q) z[1](); });
  for (const S of G.shots) { if (!inUp(S.x, S.y, 90, 90)) continue; c.save(); c.translate(S.x, S.y - 14); const a = Math.atan2(S.vy, S.vx);
    if (S.e) orb(c, S.r + 1, S.col);
    else if (S.k === 'bubble') { ell(c, 0, 0, 13, 13, 'rgba(160,232,255,.5)'); c.strokeStyle = '#eafcff'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 12.5, 0, TAU); c.stroke(); ell(c, -4, -5, 3.4, 2.4, '#fff', -.6); }
    else if (S.k === 'flame') { const q = clamp(S.l / .42, .2, 1); c.rotate(a); ell(c, 0, 0, 17 - q * 5, 12 - q * 4, '#ff6a2ec0'); ell(c, 2, 0, 9, 6, '#ffb03b'); ell(c, 4, 0, 4, 3, '#fff0b0'); }
    else if (S.k === 'disc') { c.rotate(G.t * 22); ARMS.disc(c, 0); }
    else if (S.k === 'star') { c.rotate(G.t * 3); ell(c, 0, 0, 24, 24, 'rgba(255,138,208,.25)'); const P = []; for (let i = 0; i < 10; i++) { const g = i * Math.PI / 5, R = i % 2 ? 8 : 18; P.push([Math.cos(g) * R, Math.sin(g) * R]); } poly(c, P, '#ffcf4a'); ell(c, 0, 0, 6, 6, '#fff3df'); }
    else if (S.k === 'feather') { c.rotate(a); poly(c, [[-14, 0], [-4, -4.5], [14, 0], [-4, 4.5]], '#2b2538'); line(c, [[-14, 0], [11, 0]], '#e2503a', 1.4); }
    else if (S.k === 'quarrel') { c.rotate(a); line(c, [[-20, 0], [12, 0]], '#e2503a', 3.4); poly(c, [[11, -5.5], [23, 0], [11, 5.5]], '#eef4f3'); line(c, [[-46, 0], [-22, 0]], '#ffffff60', 2.4); }
    else if (S.k === 'fire') { c.rotate(a); poly(c, [[-26, 0], [-4, -11], [-4, 11]], '#ff6a2e'); orb(c, 12, '#ff7a2e'); }
    else if (S.k === 'gear' && DECOR.ok()) { c.rotate(G.t * 18); c.scale(.95, .95); const [x, y, w, h] = DECOR.AT.gear; c.drawImage(NATPIC.I.get('nd'), x + 16, y + 18, w - 32, h - 40, -10, -11 * .75, 20, 16); }
    else if (S.k === 'gear') { c.rotate(G.t * 18); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); box(c, -2.5, -10, 5, 6, 1, '#c98a3a'); } ell(c, 0, 0, 7, 7, '#e0a93a'); ell(c, 0, 0, 2.6, 2.6, '#5a3a24'); }
    else if (S.k === 'crow') { c.scale(S.vx < 0 ? -1 : 1, 1); const f = Math.sin(G.t * 22 + S.d) * 8; poly(c, [[-3, 0], [-13, -8 - f], [5, -1]], '#3a3448'); ell(c, 0, 0, 9, 5, '#1f1b28'); ell(c, 8, -3, 4.4, 4, '#1f1b28'); poly(c, [[11, -4], [18, -2], [11, -1]], '#e0a93a'); ell(c, 9, -4, 1.2, 1.2, '#ff5a4a'); poly(c, [[-1, 0], [-6, -14 - f], [7, 0]], '#2b2538'); }
    else if (S.k === 'arrow') { c.rotate(a); line(c, [[-16, 0], [10, 0]], '#8a5226', 2.5); poly(c, [[9, -4], [18, 0], [9, 4]], '#eef4f3'); poly(c, [[-18, -4], [-10, 0], [-18, 4]], '#c4243a'); }
    else if (S.k === 'light') { orb(c, 8, '#ffd76a'); }
    else if (S.k === 'mace') { c.rotate(G.t * 20); line(c, [[-20, 0], [4, 0]], '#4a2b20', 4); for (let i = 0; i < 8; i++) { const g = i * TAU / 8; poly(c, [[8 + Math.cos(g - .3) * 8, Math.sin(g - .3) * 8], [8 + Math.cos(g) * 15, Math.sin(g) * 15], [8 + Math.cos(g + .3) * 8, Math.sin(g + .3) * 8]], '#d8c9b4'); } orb(c, 9.5, '#7d7274', 8, 0, 0); }
    else if (S.k === 'potion') { c.translate(0, -Math.sin(clamp(S.l / .72, 0, 1) * Math.PI) * 26); c.rotate(G.t * 14); ell(c, 0, 0, 9, 9, '#dff5c8'); ell(c, 0, 1, 7, 6.4, '#8fcf3a'); box(c, -2.5, -15, 5, 8, 1, '#dff5c8'); box(c, -3, -17, 6, 4, 1, '#8a5226'); }
    else { ell(c, 0, 0, 16, 16, 'rgba(143,227,224,.3)'); c.rotate(G.t * 12); poly(c, [[-9, -5], [0, -11], [9, -5], [9, 5], [0, 11], [-9, 5]], '#c9fbf7'); poly(c, [[0, -11], [9, -5], [9, 5], [0, 0]], '#7fd0d4'); } c.restore(); }
  for (const e of G.fx) { const z = e.l / e.m, p = e.own || G.me; if (e.k === 'ult') { ultArt(c, e); continue; } if (e.k === 'gift') { giftArt(c, e); continue; }
    if (e.k === 'arc' || e.k === 'spin') { const R = e.k === 'spin' ? 92 : e.R, a = e.k === 'spin' ? e.l * 24 : e.a + (z - .5) * -1.8 * e.side; c.save(); c.translate(p.x, p.y - 12); c.globalAlpha = Math.min(1, z * 1.6); for (let i = 0; i < 3; i++) { c.strokeStyle = ['#ffcf6a', '#fff3df', '#fff'][i]; c.lineWidth = [22, 13, 5][i] * (.4 + z * .6); c.lineCap = 'round'; const h = (e.k === 'spin' ? 2.4 : e.w) - i * .06; c.beginPath(); c.arc(0, 0, R - 6 + i * 4, a - h, a + h); c.stroke(); } c.restore(); }
    if (e.k === 'arc' && e.thrust) { c.globalAlpha = z; line(c, [[p.x + Math.cos(e.a) * 26, p.y - 12 + Math.sin(e.a) * 26], [p.x + Math.cos(e.a) * e.R, p.y - 12 + Math.sin(e.a) * e.R]], '#fff', 5 * z + 1); c.globalAlpha = 1; }
    if (e.k === 'zap') { const r = rng(e.s), P = []; e.P.forEach((q, i) => { const o = e.P[i - 1]; if (o) for (let j = 1; j < 5; j++) P.push([o[0] + (q[0] - o[0]) * j / 5 + (r() - .5) * 18, o[1] + (q[1] - o[1]) * j / 5 + (r() - .5) * 18]); P.push(q); }); c.globalAlpha = Math.min(1, z * 1.5); line(c, P, '#4ad8f0', 8); line(c, P, '#fff', 3); c.globalAlpha = 1; }
    if (e.k === 'ring') { c.globalAlpha = z; for (let i = 0; i < 2; i++) { c.strokeStyle = i ? '#fff3df' : '#f08ab0'; c.lineWidth = i ? 3 : 9; c.beginPath(); c.arc(p.x, p.y - 10, e.R * (1 - z * .7), 0, TAU); c.stroke(); } for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + z * 2, x = p.x + Math.cos(a) * e.R * (1 - z * .7), y = p.y - 10 + Math.sin(a) * e.R * (1 - z * .7); ell(c, x, y, 4.6, 3.6, '#ffcf4a', -.4); line(c, [[x + 4, y - 1], [x + 4, y - 13], [x + 9, y - 10]], '#ffcf4a', 2); } c.globalAlpha = 1; }
    if (e.toss) { const q = clamp(1 - e.l / e.m, 0, 1); c.save(); c.translate(e.px + (e.x - e.px) * q, e.py + (e.y - e.py) * q - Math.sin(q * Math.PI) * 80); c.rotate(q * 9); c.scale(.72, .72); drawItem(c, 4); c.restore(); } else if (e.k === 'meteor' && e.l < .5) { const q = e.l / .5, x = e.x - q * 150, y = e.y - q * 380; poly(c, [[x - 34, y - 80], [x - 15, y + 5], [x + 15, y - 5]], '#ff7a2ea0'); ell(c, x, y, 17, 17, '#5a2a24'); ell(c, x + 4, y + 4, 11, 11, '#ff7a2e'); ell(c, x + 6, y + 6, 5, 5, '#ffe08a'); }
    if (e.k === 'trail') { c.globalAlpha = z * .35; ell(c, e.x, e.y - 18, 12, 24, '#fff3df'); c.globalAlpha = 1; }
    if (e.k === 'bloom') { c.save(); c.translate(e.x, e.y - 8); c.globalAlpha = z; c.rotate((1 - z) * .6); for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); ell(c, 0, -60 - 100 * (1 - z), 17, 42, i % 2 ? '#ffd76e' : '#ff8a7a'); } c.restore(); }
    if (e.k === 'ice') { c.globalAlpha = z; ell(c, e.x, e.y - 8, 66 * (1.1 - z), 54 * (1.1 - z), e.fire ? 'rgba(255,130,50,.65)' : 'rgba(169,243,238,.6)'); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, d = 66 * (1 - z) + 8; poly(c, [[e.x + Math.cos(a) * d - 4, e.y - 8 + Math.sin(a) * d], [e.x + Math.cos(a) * d, e.y - 22 + Math.sin(a) * d], [e.x + Math.cos(a) * d + 4, e.y - 8 + Math.sin(a) * d]], e.fire ? '#ffd04a' : '#eaffff'); } c.globalAlpha = 1; }
    if (e.k === 'bolt') { const r = rng(e.s), P = []; for (let i = 0; i <= 9; i++) P.push([e.x + (i < 9 ? (r() - .5) * 46 : 0), e.y - 10 - (9 - i) * 40]); c.globalAlpha = z; line(c, P, '#8fe3e0', 11); line(c, P, '#fff', 4); ell(c, e.x, e.y, 34, 14, 'rgba(200,255,250,.6)'); c.globalAlpha = 1; } }
  for (const b of G.bits) { if (!inUp(b.x, b.y, 8, 8)) continue; c.globalAlpha = Math.min(1, b.l / b.m * 1.6); ell(c, b.x, b.y, b.r, b.r, b.col); } c.globalAlpha = 1;
  lights(c, s, vw / 2, vh / 2); if (land) { motes(s, dt); LAND.flush(); } grade(c, s); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(vw / 2, vh / 2); c.scale(s, s); c.translate(-cam.x, -cam.y);
  c.textAlign = 'center'; for (const n of G.nums) { if (!inUp(n.x, n.y, 80, 30)) continue; c.globalAlpha = Math.min(1, n.l * 3); c.font = '800 20px "Alegreya Sans",sans-serif'; c.lineWidth = 4; c.strokeStyle = '#2a1220'; c.strokeText(n.t, n.x, n.y); c.fillStyle = n.col; c.fillText(n.t, n.x, n.y); } c.globalAlpha = 1;
  // vremea și săgeata spre țintă, în coordonate de ecran
  c.setTransform(dpr, 0, 0, dpr, 0, 0); if (!calm) for (const a of G.amb) { const k = G.m.amb, up = k !== 'leaf' && k !== 'snow', x = ((a.x * vw + Math.sin(G.t * a.s + a.p) * 30 - cam.x * s * .3 + G.t * (k === 'snow' ? -50 : 12)) % vw + vw) % vw, y = ((a.y * vh + G.t * (up ? -22 : k === 'snow' ? 60 : 26) * a.s - cam.y * s * .3) % vh + vh) % vh; if (k === 'leaf') { if (a.p % 1 > .4) continue; const w = 2.9 * a.s, h = Math.max(.35, Math.abs(Math.sin(G.t * a.s * 1.7 + a.p))) * 1.5 * a.s, q = G.t * a.s + a.p; ell(c, x, y, w, h, a.p > 5 ? '#8a6428e0' : '#5f7233e0', q); line(c, [[x - Math.cos(q) * w, y - Math.sin(q) * w], [x + Math.cos(q) * w, y + Math.sin(q) * w]], '#2e331acc', .5); } else ell(c, x, y, 2.2 * a.s, 2.2 * a.s, { snow: '#ffffffd0', ember: '#ffae4ad0', dust: '#ffe0c055', spark: '#8ff0e8a0', sugar: '#ffffffc0', spore: '#d8b0ffb0', firefly: Math.sin(G.t * 2 + a.p) > 0 ? '#eaff8ae0' : '#eaff8a40' }[k]); }
  let q2 = goal(p); if (G.gateOpen && !G.boss && !q2) q2 = (p.y - G.M.gate.y) * G.M.side > 0 ? G.M.gate : G.M.arena;
  if (q2) { const X = (q2.x - cam.x) * s, Y = (q2.y - cam.y) * s; if (Math.abs(X) > vw / 2 - 30 || Math.abs(Y) > vh / 2 - 30) { const a = Math.atan2(Y, X), R = Math.min((vw / 2 - 46) / Math.abs(Math.cos(a) || .01), (vh / 2 - 130) / Math.abs(Math.sin(a) || .01)); c.save(); c.translate(vw / 2 + Math.cos(a) * R, vh / 2 + Math.sin(a) * R); c.rotate(a); ell(c, 0, 0, 20, 20, '#2a1220e0'); poly(c, [[14, 0], [-6, -10], [-2, 0], [-6, 10]], G.gateOpen && !q2.pow ? '#ff6a5a' : '#ffcf4a'); c.restore(); } }
  seaLens(c); bars(c); if (!calm) { const q = (now - (G.born ??= now)) / 620; if (q < 1) { const e = 1 - (1 - q) ** 2.2, R = Math.hypot(vw, vh) * .52 * e; c.fillStyle = '#12060e'; c.beginPath(); c.rect(0, 0, vw, vh); c.arc(vw / 2, vh / 2, R, 0, TAU); c.fill('evenodd'); c.lineWidth = 7 * (1 - q); c.strokeStyle = '#ffcf4a'; c.beginPath(); c.arc(vw / 2, vh / 2, R, 0, TAU); c.stroke(); } } // intrarea pe hartă: un cerc care se deschide
  for (const j of [joy, joy2]) if (j.id !== null) { ell(c, j.x, j.y, 56, 56, '#fff3df22'); c.strokeStyle = '#fff3df88'; c.lineWidth = 3; c.beginPath(); c.arc(j.x, j.y, 56, 0, TAU); c.stroke(); ell(c, j.x + j.dx * 42, j.y + j.dy * 42, 25, 25, '#fff3dfcc'); }
}

/* ---------- ferestre ---------- */
function panel(title, text, acts, shop) {
  shutBag(); shutMap(); $('join').hidden = true; $('shop').className = ''; $('vt').textContent = title; $('vp').textContent = text; $('shop').hidden = !shop; if (shop) (shop === true ? drawShop : shop)();
  $('va').replaceChildren(...acts.map(([t, fn, alt]) => { const b = document.createElement('button'); b.className = alt ? 'alt' : 'big'; b.textContent = t; b.onclick = fn; return b; })); $('veil').hidden = false; $('va').firstChild.focus({ preventScroll: true });
}
function drawShop() {
  $('shop').innerHTML = UPS.map(([k, n, t]) => { const l = save.up[k], c = 30 * (l + 1); return `<button id="up-${k}" ${l > 9 || save.coins < c ? 'disabled' : ''}><span>${n}<small>${t}</small></span><span class="pips">${[...Array(10).keys()].map(i => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span><span class="cost">${l > 9 ? 'max' : `<i class="coin"></i>${c}`}</span></button>`; }).join('') + `<p style="text-align:center">You have ${save.coins} coins</p>`;
  UPS.forEach(([k]) => $('up-' + k).onclick = () => { save.coins -= 30 * (save.up[k] + 1); save.up[k]++; SFX.apple(); store(); drawShop(); drawMenu(); });
}
const release = () => { hold = false; for (const K of [key, key2]) for (const k in K) K[k] = false; for (const j of [joy, joy2]) { j.id = null; j.dx = j.dy = 0; } };
function pause() { if (mode !== 'play') return; shutBag(); mode = 'pause'; release(); store(); const mt = () => save.mute ? 'Turn sound on' : 'Turn sound off', mu = () => save.music ? 'Turn music off' : 'Turn music on'; panel('Paused', touching() ? (duo() ? 'Each player uses one half of the screen: drag to move, tap Dodge and Power. Tap a hero to open the backpack. Attacks start by themselves near enemies.' : 'Drag on the left side to move. Attack, dodge and use your power with the buttons on the right. Tap your hero to open the backpack, or the small map to enlarge it. The red chest on the map holds the key to the car in the hangar.') : duo() ? 'Player 1: W A S D, Space to attack, left Shift to dodge, E for power, B for the backpack. Player 2: arrow keys, K or Enter to attack, L or right Shift to dodge, O for power, I for the backpack.' : 'Move: W A S D or arrow keys. Attack: Space or click. Dodge: Shift. Power: E. Get in the car: C. Backpack: B, or click your hero. Map: Tab, or click the small map.', [['Resume', resume], [mt(), e => { save.mute = !save.mute; store(); e.target.textContent = mt(); }, 1], [mu(), e => { save.music = !save.music; store(); e.target.textContent = mu(); drawMusic(); }, 1], ...(guest() ? [['Leave room', () => leaveRoom(), 1]] : [['Restart map', () => begin(G.mi, G.hero), 1], ['Menu', toMenu, 1]])]); NET.acc = 9; }
function resume() { $('veil').hidden = true; mode = 'play'; last = performance.now(); }
function lose() { mode = 'over'; release(); store(); const c = G.coins; setTimeout(() => G && mode === 'over' && panel('You were defeated', `You keep the ${c} coins you collected. Buy an upgrade and try again.`, [['Try again', () => begin(G.mi, G.hero)], ['Menu', toMenu, 1]], true), 700); }
function reward(mi, t) { const old = save.done[mi], best = !old || t < old; if (best) save.done[mi] = t; if (mi <= save.open) save.open = Math.max(save.open, Math.min(MAPS.length - 1, mi + 1)); store(); return { old, best }; }
function win() {
  const b = G.boss; G.won = true; mode = 'over'; release(); b.hp = 0; bits(b.x, b.y, '#ffcf4a', 60, 320); SFX.apple(); SFX.boom(); G.shake = calm ? 0 : 14; G.coins += 60; save.coins += 60; const t = Math.round(G.t), nx = G.mi + 1, { best, old } = reward(G.mi, t); if (nx < MAPS.length && D3.on()) assets(nx, G.hero); if (nx < MAPS.length) save.map = nx; store();
  const tm = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`, end = nx >= MAPS.length, ask = window.FEEDBACK && !old && (G.mi === 0 || G.mi % 6 === 2 || end); G.boss = null; // FEEDBACK: adresa paginii, doar pe itch.io; întreabă rar, la prima trecere $('bb').hidden = true;
  setTimeout(() => G && mode === 'over' && panel(end ? 'You saved Emberwild' : 'Map cleared', `${b.name} is defeated. Time ${tm}${best && old ? ', a new record' : ''}, ${G.kills} enemies beaten, ${G.coins} coins earned.` + (end ? ' Try another hero, or play on Hard.' : ` Next: ${MAPS[nx].name}.`) + (ask ? ' Enjoying Emberwild? A comment on the game page helps a lot.' : ''), (end ? [['Menu', toMenu]] : [['Next map', () => enterMap(nx, G.hero)], ['Menu', toMenu, 1]]).concat(ask ? [['Leave a comment', () => window.open(window.FEEDBACK, '_blank', 'noopener'), 1]] : []), true), 1100);
}

/* ---------- meniu ---------- */
function toMenu() { shutBag(); shutMap(); release(); document.body.classList.remove('duo', 'drive'); $('pc').sig = ''; mode = 'menu'; G = null; $('veil').hidden = true; $('game').hidden = true; $('menu').hidden = false; wd = save.map / 6 | 0; drawMenu(); menuArt(); center(); }
const fit = (cv, r = Math.min(2, devicePixelRatio || 1)) => { const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * r)) cv.width = Math.round(w * r); if (cv.height !== Math.round(h * r)) cv.height = Math.round(h * r); const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); return [c, w, h]; };
$('heroes').innerHTML = HEROES.map((h, i) => `<button id="h${i}" aria-label="${h.name}"><canvas></canvas></button>`).join('');
$('maps').innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<button id="m${i}"><canvas></canvas><span><b></b><small></small></span></button>`).join(''); let wd = 0; // lumea afișată
// eroul nou se vede din prima clipă, cu tălpile pe stâncă; vecinii lui se încarcă din timp, ca următorul să apară pe loc
const center = () => { const i = heroNow(), n = HEROES.length; for (const j of [i, (i + 1) % n, (i + n - 1) % n]) { PHOTO.load(HEROES[j].look.fit); heroPic(j, wardrobe(j).on); } if (window.LOBBY && mode === 'menu') menuHeroes(performance.now()); };
$('diff').innerHTML = DIFF.map((d, i) => `<button id="d${i}">${d[0]}</button>`).join('');
const drawMusic = () => { const on = save.music && !save.mute; $('bmusic').setAttribute('aria-pressed', on); $('bmusic').setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on'); };
function drawMenu() {
  drawMusic();
  const h = HEROES[heroNow()]; drawParty(); save.map = Math.min(save.map, save.open); $('coins0').textContent = save.coins; $('hname').textContent = h.name; $('htext').textContent = h.text;
  $('stats').innerHTML = [['Health', h.hp / 175], ['Attack', Math.min(1, h.dmg * (h.atk.n ? 3 : 1) / h.rate / 62)], ['Speed', (h.spd - 110) / 90]].map(([n, v]) => `<span>${n}</span><i style="--v:${v * 100}%"></i>`).join('');
  HEROES.forEach((_, i) => $('h' + i).setAttribute('aria-pressed', i === heroNow())); DIFF.forEach((_, i) => $('d' + i).setAttribute('aria-pressed', i === save.diff));
  $('wname').textContent = `World ${wd + 1}: ${WORLDS[wd]}`; $('wprev').disabled = !wd; $('wnext').disabled = wd === WORLDS.length - 1;
  drawBadges(); for (let j = 0; j < 6; j++) { const i = wd * 6 + j, m = MAPS[i], b = $('m' + j), d = save.done[i]; b.disabled = i > save.open; b.setAttribute('aria-pressed', i === save.map); b.querySelector('b').textContent = m.name; b.querySelector('small').textContent = i > save.open ? 'Locked' : d ? `Best ${d / 60 | 0}:${String(d % 60).padStart(2, '0')}` : BOSSES[m.boss].name; }
}
// în meniu se vede un singur erou, cel ales, în picioare pe stânca din fotografie (vista.js); până i se încarcă poza ține locul foaia gata făcută pics/s*.webp
const heroZ = (w, h) => Math.min(w / 56, h / 82), FEET = 14.5; // mărimea eroului și cât stă deasupra marginii de jos
// tălpile: se citește o dată, pentru fiecare erou, unde atinge fiecare gheată (sau toiagul) stânca; acolo vine umbra de contact
const SOLES = new Map();
function soles(key, draw) {
  let o = SOLES.get(key); if (o) return o; const S = 5, W = 60 * S, H = 16 * S, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const k = cv.getContext('2d', { willReadFrequently: true }); k.setTransform(S, 0, 0, S, W / 2, 11 * S); k.imageSmoothingQuality = 'high'; draw(k);
  const d = k.getImageData(0, 0, W, H).data, low = []; for (let x = 0; x < W; x++) { low[x] = -99; for (let y = H - 1; y >= 0; y--) if (d[(y * W + x) * 4 + 3] > 150) { low[x] = (y + 1) / S - 11; break; } }
  const max = Math.max(...low); if (max < -8) return { dy: 0, pts: [] }; // încă nu s-a desenat nimic
  // bucăți legate de margine de jos, fără salturi; tivul rochiei și poalele stau prea sus ca să atingă
  const segs = []; let q = null; for (let x = 0; x < W; x++) { if (low[x] < max - 6) { q = null; continue; } if (!q || Math.abs(low[x] - low[x - 1]) > .9) segs.push(q = []); q.push([(x + .5 - W / 2) / S, low[x]]); }
  const pts = segs.flatMap(L => { const m = Math.max(...L.map(p => p[1])); return L.filter(p => p[1] > m - 2.4); });
  o = { dy: 1.2 - max, pts }; const layer = f => { const v = document.createElement('canvas'), s = 10; v.width = 60 * s; v.height = 20 * s; const c = v.getContext('2d'); c.setTransform(s, 0, 0, s, 30 * s, 11 * s); f(c); return v; };
  o.shade = layer(c => { const dab = (x, y, rx, ry, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(12,9,6,${a})`); g.addColorStop(.5, `rgba(12,9,6,${a * .5})`); g.addColorStop(1, 'rgba(12,9,6,0)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    pts.forEach(([x, y], n) => { if (n % 3) return; if (n % 15 === 0) dab(x + 2, y + .3, 6, 1.6, .3); dab(x + .4, y, 2.1, .95, .34); dab(x, y - .1, 1, .55, .7); }); });
  if (SOLES.size > 40) SOLES.clear(); SOLES.set(key, o); return o;
}
function stand(c, key, draw) { const o = soles(key, draw); c.translate(0, o.dy); if (o.shade) c.drawImage(o.shade, -30, -11, 60, 20); draw(c); }
let LASTH = null;
let SEEN = 0;
function menuHeroes(now) {
  if (window.LOBBY && Math.abs(now - SEEN) > 200) { SEEN = now; scene(); } // panoul se poate muta fără să-și schimbe mărimea; fundalul merge după el
  const t = calm ? 1 : now / 1000, three = D3.on(), i = heroNow(), cv = $('h' + i).firstChild; if (!cv.clientWidth) return; const s = wardrobe(i).on, look = lookOf(i), real = !three || modelOk(i, s), pic = real ? null : heroPic(i, s);
  // cât încă nu e gata eroul nou, rămâne pe stâncă cel dinainte, ca locul să nu fie gol nicio clipă
  if (three && !real && !pic) { if (LASTH && LASTH !== cv && cv.sig !== LASTH) { cv.width = LASTH.width; cv.height = LASTH.height; cv.getContext('2d').drawImage(LASTH, 0, 0); cv.sig = LASTH; } return; } LASTH = cv;
  const sig = [i, s, !!pic, cv.clientWidth, cv.clientHeight].join(); if (!real && cv.sig === sig) return; cv.sig = real ? '' : sig; const [c, w, H] = fit(cv), z = heroZ(w, H), st = { t: t + i, mv: false, up: false, atk: 0 }; c.clearRect(0, 0, w, H); c.translate(w / 2, H - FEET * z); c.scale(z, z); c.imageSmoothingQuality = 'high';
  if (real && three) { D3.begin(); const q = D3.add(Math.min(z * dpr, PHOTO.has(look.fit) ? 11 : 4.1), PHOTO.has(look.fit) ? 0 : .35, 1, () => D3.man(look, st)); if (q) q.low = true; D3.end(); if (q) stand(c, `${i}|${s}`, k => D3.put(k, q, 0, 0)); } else if (pic) stand(c, `${i}|${s}|p`, k => drawPic(k, pic)); else if (!three) { ell(c, 0, -1, 17, 4, 'rgba(10,5,15,.4)'); human(c, look, st); }
}
function menuArt() { if (mode === 'menu') { scene(true); thumbs(); } }
// scena ține de sus până la panou și se mută odată cu el; se redesenează numai când i se schimbă mărimea sau locul eroului
function scene(force) {
  const M = $('menu').getBoundingClientRect(), D = document.querySelector('.deck').getBoundingClientRect(), H = $('heroes').getBoundingClientRect(), b = $('back'), top = M.top - $('menu').scrollTop; if (!H.width) return;
  const ch = H.height, z = heroZ(H.width, ch), h = Math.ceil(D.top - top) + 6, x = H.left + H.width / 2 - M.left, y = H.bottom - top - FEET * z, sig = [M.width, h, x, y, z].map(v => Math.round(v * 2)).join(); if (!force && b.sig === sig) return; b.sig = sig;
  b.style.height = h + 'px'; const [c, w] = fit(b, Math.min(3, devicePixelRatio || 1)); VISTA.back(c, w, h, x, y, z);
}
window.LOBBY = true; if (window.ResizeObserver) { const o = new ResizeObserver(() => { if (mode === 'menu') scene(); }); for (const q of [$('heroes'), document.querySelector('.deck'), document.querySelector('.wrap'), $('menu')]) o.observe(q); }
function thumbs() { for (let j = 0; j < 6; j++) { const [c, w, h] = fit($('m' + j).firstChild); c.clearRect(0, 0, w, h); VISTA.poster(c, w, h, wd * 6 + j); } }
for (let j = 0; j < 6; j++) $('m' + j).onclick = () => { save.map = wd * 6 + j; store(); drawMenu(); menuArt(); };
function choose(i) { i = (i + HEROES.length) % HEROES.length; if (pickP && save.duo && !online()) save.hero2 = i; else save.hero = i; store(); NET.acc = 9; drawMenu(); center(); }
{ let x0 = null, y0 = 0; const s = $('heroes'); s.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; }); addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (mode === 'menu' && Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.3) choose(heroNow() + (dx < 0 ? 1 : -1)); }); addEventListener('pointercancel', () => x0 = null); }
$('hprev').onclick = () => choose(heroNow() - 1); $('hnext').onclick = () => choose(heroNow() + 1); $('bfriends').onclick = () => { wake(); friendsPanel(); }; $('wprev').onclick = () => { wd--; drawMenu(); thumbs(); }; $('wnext').onclick = () => { wd++; drawMenu(); thumbs(); }; DIFF.forEach((_, i) => $('d' + i).onclick = () => { save.diff = i; store(); drawMenu(); });
$('bmusic').onclick = () => { if (save.music && !save.mute) save.music = false; else { save.music = true; save.mute = false; } store(); drawMusic(); }; for (const k of ['click', 'touchend', 'keydown']) document.addEventListener(k, wake); // iPhone-ul pornește sunetul doar la o atingere
document.addEventListener('visibilitychange', () => { if (!document.hidden && AC) wake(); });
$('play').onclick = () => { if (guest()) return; wake(); enterMap(save.map, save.hero); }; $('bshop').onclick = () => { wake(); panel('Upgrades', 'Spend the coins you collect on maps. Upgrades apply to every hero.', [['Done', () => $('veil').hidden = true]], true); }; $('bstore').onclick = openShop; $('bpause').onclick = pause;

/* ---------- comenzi ---------- */
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'act', KeyJ: 'act' };
const KEYS2 = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyK: 'act', Enter: 'act' };
function press(i, what) { // eschivă sau putere; prietenul din rețea o cere gazdei
  if (mode !== 'play' || BAG.up || MAP.up) return; const p = duo() ? G.ps[i] : G.me; if (p.down) return; if (p.ride) return;
  if (guest()) { if (what === 'dash') { if (p.dcd <= 0) { dash(); NET.nd++; } } else if (p.sp <= 0) NET.ns++; NET.acc = 9; } else as(p, what === 'dash' ? dash : special);
}
addEventListener('keydown', e => { if (bagKey(e) || mapKey(e)) return; if (mode === 'menu' && $('veil').hidden && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); return choose(heroNow() + (e.key === 'ArrowLeft' ? -1 : 1)); } if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return resume(); if (mode !== 'play') return; wake(); if (duo()) { const k = KEYS2[e.code]; if (k) { key2[k] = true; return e.preventDefault(); } if (!e.repeat) { if (e.code === 'KeyO') return press(1, 'special'); if (e.code === 'KeyL' || e.code === 'ShiftRight') return press(1, 'dash'); } } const k = KEYS[e.code]; if (k) { key[k] = true; if (k === 'act') mouse.on = false; e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyF') lampKey(); if (e.code === 'KeyQ') powPress(); if (e.code === 'KeyC') carPress(); if (e.code === 'KeyE' || e.code === 'KeyK') press(0, 'special'); if (e.key === 'Shift' || e.code === 'KeyL') press(0, 'dash'); if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (e.code === 'KeyM') { save.mute = !save.mute; store(); say(save.mute ? 'Sound off' : 'Sound on', 1); } });
addEventListener('keyup', e => { const k = KEYS[e.code], k2 = KEYS2[e.code]; if (k) key[k] = false; if (k2) key2[k2] = false; }); addEventListener('blur', () => { release(); if (!online()) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); pause(); NET.acc = 9; netTick(0); } });
const touch = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touch();
const steer = (e, j) => { const x = (e.clientX - j.x) / 50, y = (e.clientY - j.y) / 50, l = Math.max(1, Math.hypot(x, y)); j.dx = x / l; j.dy = y / l; };
let tap = null; // atingere scurtă pe erou: deschide rucsacul
cv.addEventListener('pointerdown', e => { wake(); const on = heroAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 0 : 10); if (e.pointerType === 'mouse' && e.button === 0 && on >= 0) return openBag(on); tap = on >= 0 && e.pointerType !== 'mouse' ? { id: e.pointerId, on, x: e.clientX, y: e.clientY, t: e.timeStamp } : tap;
  if (e.pointerType === 'mouse') { mouse.on = true; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 2) press(0, 'special'); else hold = true; } else { touch(); mouse.on = false; const j = duo() && e.clientX > vw / 2 ? joy2 : joy; if (j.id === null) { j.id = e.pointerId; j.x = e.clientX; j.y = e.clientY; j.dx = j.dy = 0; try { cv.setPointerCapture(e.pointerId); } catch { } } } });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; } else for (const j of [joy, joy2]) if (e.pointerId === j.id) steer(e, j); });
const lift = e => { for (const j of [joy, joy2]) if (e.pointerId === j.id) { j.id = null; j.dx = j.dy = 0; } if (e.pointerType === 'mouse') hold = false; }; addEventListener('pointerup', e => { lift(e); if (tap?.id === e.pointerId) { if (e.timeStamp - tap.t < 300 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) openBag(tap.on); tap = null; } }); addEventListener('pointercancel', lift); $('game').addEventListener('contextmenu', e => e.preventDefault());
[['pu', powPress], ['pc', carPress], ['pa', () => hold = true], ['ps', () => press(0, 'special')], ['pd', () => press(0, 'dash')], ['q1s', () => press(0, 'special')], ['q1d', () => press(0, 'dash')], ['q2s', () => press(1, 'special')], ['q2d', () => press(1, 'dash')]].forEach(([i, f]) => $(i).addEventListener('pointerdown', e => { e.preventDefault(); wake(); mouse.on = false; if (mode === 'play' && !BAG.up && !MAP.up) f(); })); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('pa').addEventListener(n, () => hold = false);

/* ---------- bucla ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); if (LOADING) { last = now; return; } if (BOX.up) { last = now; netTick(0); music(); boxFrame(); return; } if (mode === 'play') { pace(now - last); if (G) bossLater(); } const dt = Math.max(0, Math.min(.033, (now - last) / 1000)); last = now;
  netTick(dt); music(); if (mode === 'menu') { if (window.booting || now - (frame.m || 0) < 28) return; frame.m = now; if (storeFrame()) return; menuHeroes(now); return; }
  if (!G) return;
  if (mode === 'play') { if (guest()) guestUpdate(dt); else if (G.stop > 0) G.stop -= dt; else { let q = dt; if (G.slow > 0) { G.slow -= dt; q *= .42 + .58 * (1 - Math.min(1, G.slow * 4)); } update(q); } }
  else if (mode === 'over') { G.t += dt; G.shake = Math.max(0, G.shake - dt * 24); sift(G.bits, b => { b.l -= dt * .6; b.x += b.vx * dt; b.y += b.vy * dt; return b.l > 0; }, BITS); }
  carSound(); rainSound(); if (G) questTick(dt); if (G) { if (mode === 'pause' || mode === 'map') frame.s = (frame.s || 0) + 1; else frame.s = 0; if (frame.s < 40) render(); hud(); if (MAP.up && online() && now - (MAP.t || 0) > 150) { MAP.t = now; drawBig(); } }
}
let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(resize, 60); }).observe(document.documentElement);
const boot = d => { if (d?.save) load(d.save); save.map = Math.min(save.map, save.open); save.hero = HEROES[save.hero] ? save.hero : 0; wd = save.map / 6 | 0; drawMenu(); resize(); center(); if (d?.run) { begin(d.run.mi, d.run.hero, d.run.got, undefined, d.run.pow ? 1 : 0); pause(); } requestAnimationFrame(frame); };
initBag(); initMap(); initDaily(); const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save, run: G && !online() && !G.won && mode !== 'over' ? { mi: G.mi, hero: G.hero, got: G.got, pow: G.pow } : null })); hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
