// Peisajul din meniu: o imagine fixă, gata desenată (pics/, făcută cu app/vista-gen.js), ca să nu ceară nimic de la telefon.
// Până se încarcă cea mare se vede aceeași imagine micșorată, din posters.js; tot micșorate sunt și pe cartonașele hărților.
const VISTA = (() => {
  const small = {}, big = new Map(), Z = { w: 825 / 1240, n: 1 }; // Z: cât din înălțimea imaginii mari e partea văzută deasupra panoului
  const fetchPic = src => { const i = new Image(); i.src = src; i.done = i.decode().then(() => { i.ok = true; menuArt(); }, () => { }); return i; };
  const pic = (mi, k) => small[k + mi] ||= fetchPic('data:image/webp;base64,' + POSTERS[k][mi]);
  const full = (mi, k) => { const id = k + mi; let i = big.get(id); if (i) big.delete(id); else i = fetchPic(`pics/${id}.webp`); big.set(id, i); if (big.size > 4) big.delete(big.keys().next().value); return i; };
  const kind = (w, z) => w / z > 1.8 ? 'w' : 'n';
  const deckTop = () => { const m = $('menu'), d = document.querySelector('.deck'), H = m.clientHeight || 1; return Math.max(H * .34, Math.min(H, d.getBoundingClientRect().top + m.scrollTop)) / H; };
  // z = înălțimea părții văzute; orizontul e mereu la 66% din ea
  function put(c, w, h, z, i, part) {
    const ih = i.naturalHeight * part, k = Math.max(z / ih, w / i.naturalWidth), W = i.naturalWidth * k, x = (w - W) / 2, y = (z - ih * k) * .66, H = i.naturalHeight * k; c.imageSmoothingQuality = 'high'; c.drawImage(i, x, y, W, H);
    if (y + H < h) { c.drawImage(i, 0, i.naturalHeight - 2, i.naturalWidth, 2, x, y + H - 1, W, h - y - H + 1); c.fillStyle = '#0a0608aa'; if (part === 1) c.fillRect(0, z, w, h - z); }
  }
  function back(c, w, h) {
    const mi = save.map, z = h * deckTop(), k = kind(w, z), b = full(mi, k), s = pic(mi, k);
    if (b.ok) put(c, w, h, z, b, Z[k]); else if (s.ok) { put(c, w, h, z, s, 1); const g = c.createLinearGradient(0, z * .56, 0, z * .88); g.addColorStop(0, '#0000'); g.addColorStop(1, '#0003'); c.fillStyle = g; c.fillRect(0, z * .56, w, h); } else { c.fillStyle = MAPS[mi].sky[1]; c.fillRect(0, 0, w, h); }
  }
  const load = () => { const M = $('menu'), k = kind(M.clientWidth, M.clientHeight * deckTop()), L = [pic(save.map, k), full(save.map, k)]; for (let j = 0; j < 6; j++) L.push(pic((save.map / 6 | 0) * 6 + j, 'w')); return Promise.all(L.map(i => i.done)); };
  return { back, load, sharp: () => [...big.values()].at(-1)?.ok, poster(c, w, h, mi) { const i = pic(mi, 'w'); if (i.ok) put(c, w, h, h, i, 1); } };
})();
