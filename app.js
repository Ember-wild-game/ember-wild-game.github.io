// Pornirea aplicației de iPhone. iOS poate șterge localStorage când rămâne fără spațiu,
// așa că progresul se ține și în memoria aplicației (Preferences) și se pune la loc înainte de joc.
// Deschis din iconiță, iOS scade uneori bara cu ora din înălțimea paginii și lasă o fâșie goală jos.
const fillScreen = () => {
  const land = innerWidth > innerHeight, H = land ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height), gap = H - innerHeight, r = document.documentElement;
  const on = navigator.standalone === true && gap > 0 && gap < 80; r.classList.toggle('full', on); r.style.setProperty('--full', H + 'px'); window.fullH = on ? H : 0;
};
fillScreen(); addEventListener('resize', fillScreen);
// o atingere cât se încarcă ajunge ca iPhone-ul să dea voie la sunet: muzica începe apoi exact când apare meniul
window.booting = true; const soundTap = () => { try { window.earlyAC ??= new (window.AudioContext || window.webkitAudioContext)(); if (earlyAC.state !== 'running') earlyAC.resume().catch(() => { }); } catch { } };
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, soundTap, { capture: true, once: true });
(async () => {
  const KEY = 'taramul-zmeilor', P = window.capacitorPreferences?.Preferences;
  try { const { value } = await Promise.race([P.get({ key: KEY }), new Promise(r => setTimeout(r, 2000, {}))]); if (value) localStorage.setItem(KEY, value); } catch { }
  window.onSave = json => { P?.set({ key: KEY, value: json }).catch(() => { }); };
  // toate deodată, dar rulate în ordine
  let n = 0;
  await Promise.all(['art.js', 'world.js', 'music.js', 'net.js', 'bagart.js', 'bag.js', 'shop.js', 'daily.js', 'floor.js', 'ult.js', 'car.js', 'water.js', 'real.js', 'nature.js', 'photo.js', 'model.js', 'light.js', 'posters.js', 'vista.js', 'game.js', 'cloud.js'].map(src => new Promise((ok, no) => { const s = document.createElement('script'); s.async = false; s.src = src; s.onload = () => { document.getElementById('startbar').style.width = 6 + ++n * 1.9 + '%'; ok(); }; s.onerror = no; document.body.append(s); })));
  // fără online: butonul pornește direct jocul în doi pe același ecran
  const b = $('bfriends'); b.querySelector('b').textContent = '2 players'; b.onclick = () => { wake(); save.duo = true; pickP = 1; store(); drawMenu(); center(); };
  store(); document.body.append(Object.assign(document.createElement('script'), { src: 'start.js' }));
})();
