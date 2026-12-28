// Magazinul: ținute noi pentru eroi și truse medicale, plătite doar cu monedele strânse în joc.
// O ținută recolorează hainele, pielăria și metalul; fața, părul și mâinile rămân ale eroului.
const SKINS = [
  { name: 'Classic', cost: 0 },
  { name: 'Crimson', cost: 150, cloth: '#a81f2c', leather: '#5a1c1e', metal: '#d8a640' },
  { name: 'Jade', cost: 200, cloth: '#1f8a62', leather: '#1c4a3c', metal: '#c08a4a' },
  { name: 'Frost', cost: 280, cloth: '#8fc4e0', leather: '#4a7496', metal: '#dce8f0' },
  { name: 'Ember', cost: 330, cloth: '#d2601c', leather: '#4a2418', metal: '#e8a04a' },
  { name: 'Shadow', cost: 380, cloth: '#38324a', leather: '#1c1a24', metal: '#8a5ad0' },
  { name: 'Royal', cost: 500, cloth: '#5a2ca8', leather: '#d8cbb4', metal: '#e8b840' },
  { name: 'Golden', cost: 800, cloth: '#f0dca8', leather: '#c8902c', metal: '#ffcf4a' },
], MEDKIT = 8, MEDCOST = 40;
const wardrobe = hero => { const id = HEROES[hero].id, S = save.skins = save.skins && typeof save.skins === 'object' ? save.skins : {}, w = S[id] = S[id] && typeof S[id] === 'object' ? S[id] : {}; w.own = (Array.isArray(w.own) ? w.own : []).filter(i => SKINS[i]); if (!w.own.includes(0)) w.own.push(0); if (!w.own.includes(w.on)) w.on = 0; return w; };
const LOOKS = new Map(), skinOf = v => SKINS[v | 0] ? v | 0 : 0;
// înfățișarea unui erou cu ținuta lui; fără al doilea număr = ținuta purtată pe acest aparat
function lookOf(hero, s = wardrobe(hero).on) { const h = HEROES[hero]; if (!s) return h.look; const k = hero * 100 + s; let l = LOOKS.get(k); if (!l) LOOKS.set(k, l = { ...h.look, dye: s, bag: SKINS[s].cloth }); return l; }
const DYES = new Map();
// culoarea unei bucăți din ținută: păstrează lumina ei, schimbă doar nuanța
function dyed(c, s, metal) {
  if (typeof c !== 'string' || c[0] !== '#') return c; const n = s + (metal ? 'm' : '') + c; let v = DYES.get(n); if (v) return v; let q = c.slice(1); if (q.length < 5) q = [...q].map(x => x + x).join('');
  const p = [0, 2, 4].map(i => parseInt(q.slice(i, i + 2), 16)), M = Math.max(...p), m = Math.min(...p), L = (p[0] * .3 + p[1] * .59 + p[2] * .11) / 255, brown = M - m > 14 && p[0] >= p[1] && p[1] >= p[2] && (p[1] - m) / (M - m) < .8, K = SKINS[s], t = K[metal ? 'metal' : brown ? 'leather' : 'cloth'], f = Math.min(1.5, Math.max(.42, (L / (metal ? .5 : .28)) ** .55));
  v = '#' + [1, 3, 5].map((i, j) => Math.round(Math.min(255, parseInt(t.slice(i, i + 2), 16) * f * .92 + p[j] * .08)).toString(16).padStart(2, '0')).join('') + q.slice(6); DYES.set(n, v); return v;
}
// pentru desenele 2D: aceleași culori, puse direct pe haine
function dyeLook(o) { const r = { ...o, dye: 0 }; for (const k of ['shirt', 'vest', 'pants', 'boot', 'belt', 'cape', 'robe', 'skirt', 'trim', 'hoodc']) if (r[k] && r[k] !== o.skin) r[k] = dyed(r[k], o.dye, k === 'trim'); return r; }

// pozele gata făcute ale eroilor: o foaie pe erou, cu toate ținutele; din ea se păstrează doar ce s-a cerut
const TILE = [-32, -80, 80, 88], TILES = new Map(), SHEETS = new Map(), picFile = async n => { const i = new Image(); i.src = `pics/${n}.webp`; await i.decode(); try { return await createImageBitmap(i); } catch { return i; } };
function heroPic(h, s) {
  const k = h + '|' + s, t = TILES.get(k); if (t !== undefined) return t; TILES.set(k, null); let p = SHEETS.get(h); if (!p) { SHEETS.set(h, p = picFile('s' + h)); p.finally(() => setTimeout(() => { SHEETS.delete(h); p.then(b => b.close?.(), () => { }); }, 4000)).catch(() => { }); }
  p.then(b => { const c = document.createElement('canvas'), w = b.width / 8; c.width = w; c.height = b.height; c.getContext('2d').drawImage(b, s * w, 0, w, b.height, 0, 0, w, b.height); TILES.set(k, c); }).catch(() => setTimeout(() => TILES.delete(k), 5000)); return null;
}
const picReady = async (h, s, ms = 2500) => { const e = performance.now() + ms; while (!heroPic(h, s) && performance.now() < e) await new Promise(r => setTimeout(r, 40)); return heroPic(h, s); };
const drawPic = (c, t) => { c.imageSmoothingQuality = 'high'; c.drawImage(t, ...TILE); };
const MODELS = new Map(), modelOk = (h, s) => { const k = h + '|' + s, g = D3.gen() + '|' + (D3.swept?.() || 0); if (MODELS.get(k) === g) return true; if (D3.step(() => D3.man(lookOf(h, s), { t: 1, mv: false, up: false, atk: 0 }))) { MODELS.set(k, g); return true; } return false; };

/* ---------- fereastra ---------- */
const SHOP = { up: false, hero: 0, pick: 0, todo: [] };
function openShop() { wake(); SHOP.hero = heroNow(); SHOP.pick = wardrobe(SHOP.hero).on; SHOP.up = true; panel('Shop', 'Pay with the coins you collect on maps.', [['Done', closePanel]], drawStore); }
function drawStore() {
  const h = HEROES[SHOP.hero], w = wardrobe(SHOP.hero), s = SKINS[SHOP.pick], own = w.own.includes(SHOP.pick), on = w.on === SHOP.pick, n = bagFor(SHOP.hero)[MEDKIT], miss = c => save.coins < c ? `Need ${c - save.coins} more coins` : '';
  $('shop').className = 'store'; $('shop').innerHTML = `<div class="st"><div class="fit"><button id="sprev" aria-label="Previous hero">&#8249;</button><div><canvas id="sbig"></canvas><b>${h.name}: ${s.name}</b></div><button id="snext" aria-label="Next hero">&#8250;</button></div>
<div class="side"><p class="have"><i class="coin"></i>${save.coins} coins</p><div class="skins" role="group" aria-label="Skins">${SKINS.map((k, i) => `<button id="sk${i}" aria-pressed="${i === SHOP.pick}"><canvas></canvas><b>${k.name}</b><small>${w.on === i ? 'Wearing' : w.own.includes(i) ? 'Owned' : `<i class="coin"></i>${k.cost}`}</small></button>`).join('')}</div>
<button class="big" id="sbuy" ${on || !own && save.coins < s.cost ? 'disabled' : ''}>${on ? 'Wearing' : own ? `Wear ${s.name}` : miss(s.cost) || `Buy ${s.name} for ${s.cost} coins`}</button>
<div class="med"><canvas id="smed" width="112" height="112"></canvas><span><b>Medkit</b><small>Full health. In the backpack: ${n} of ${BAGMAX}</small></span><button class="big" id="sbuym" ${n >= BAGMAX || save.coins < MEDCOST ? 'disabled' : ''}>${n >= BAGMAX ? 'Full' : `Buy<i class="coin"></i>${MEDCOST}`}</button></div></div></div>`;
  const go = d => { SHOP.hero = (SHOP.hero + d + HEROES.length) % HEROES.length; SHOP.pick = wardrobe(SHOP.hero).on; drawStore(); $(d > 0 ? 'snext' : 'sprev').focus({ preventScroll: true }); }; $('sprev').onclick = () => go(-1); $('snext').onclick = () => go(1);
  SKINS.forEach((_, i) => $('sk' + i).onclick = () => { const y = $('veil').scrollTop; SHOP.pick = i; drawStore(); $('sk' + i).focus({ preventScroll: true }); $('veil').scrollTop = y; });
  $('sbuy').onclick = () => { if (!w.own.includes(SHOP.pick)) { if (save.coins < s.cost) return; save.coins -= s.cost; w.own.push(SHOP.pick); SFX.apple(); } else SFX.zip(); w.on = SHOP.pick; NET.acc = 9; done2(); };
  $('sbuym').onclick = () => { const b = bagFor(SHOP.hero); if (save.coins < MEDCOST || b[MEDKIT] >= BAGMAX) return; save.coins -= MEDCOST; b[MEDKIT]++; SFX.heal(); NET.acc = 9; done2(); };
  const done2 = () => { const y = $('veil').scrollTop; store(); drawStore(); drawMenu(); $('veil').scrollTop = y; }, c = $('smed').getContext('2d'); c.translate(56, 56); c.scale(2.9, 2.9); drawItem(c, MEDKIT); SHOP.todo = []; SKINS.forEach((_, i) => skinPic($('sk' + i).firstChild, i, .35, true) || SHOP.todo.push(i));
}
// un erou într-o ținută, pe o pânză din magazin
function skinPic(cv, s, yaw, still) {
  const pic = heroPic(SHOP.hero, s), real = !still && (!D3.on() || modelOk(SHOP.hero, s)); if (!real && !pic) return false;
  const [c, w, h] = fit(cv), z = Math.min(w / 50, h / 78), look = lookOf(SHOP.hero, s), st = { t: calm ? 1 : performance.now() / 1000, mv: false, up: false, atk: 0 }; if (!w) return false; let q = null; if (D3.on() && real) { D3.begin(); q = D3.add(Math.min(z * dpr, PHOTO.has(look.fit) ? 11 : 4.1), yaw, 1, () => D3.man(look, st)); D3.end(); } c.clearRect(0, 0, w, h); c.translate(w / 2 - z, h - 8 * z / 1.6); c.scale(z, z); if (q) D3.put(c, q, 0, 0); else if (pic) drawPic(c, pic); else human(c, look, st); return true;
}
// câte o ținută pe cadru, ca fereastra să nu înghețe cât se fac modelele
function storeFrame() { if (!SHOP.up) return false; if ($('veil').hidden || !$('sbig')) { SHOP.up = false; $('shop').className = ''; return false; } SHOP.todo = SHOP.todo.filter(i => !skinPic($('sk' + i).firstChild, i, .35, true)); skinPic($('sbig'), SHOP.pick, calm ? .35 : performance.now() / 1000 * .9); return true; }
