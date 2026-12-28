// Pornirea aplicației de iPhone. iOS poate șterge localStorage când rămâne fără spațiu,
// așa că progresul se ține și în memoria aplicației (Preferences) și se pune la loc înainte de joc.
// iOS dă uneori paginii un ecran mai scurt decât cel real (scade bara cu ora) și lasă o fâșie goală jos.
// Din iconiță se întinde tot jocul până la margine; în Safari se întinde doar imaginea, iar butoanele rămân la locul lor.
// Mărimile se așază uneori abia după pornire sau după rotire, fără să anunțe, așa că se mai verifică din când în când.
let fillSig = ''; const fillScreen = () => {
  const land = innerWidth > innerHeight, a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), H0 = land ? a : b, gap = H0 - innerHeight, r = document.documentElement;
  const ios = navigator.standalone !== undefined, icon = navigator.standalone === true || ios && matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches, whole = Math.abs(innerWidth - (land ? b : a)) < 3 && gap > 0 && gap < 121; // toată lățimea: nu e o fereastră mică pe iPad
  const on = icon && whole, bleed = ios && !icon && whole, H = on || bleed ? H0 : 0, sig = [on, bleed, H, innerWidth, innerHeight].join(); if (sig === fillSig) return; const first = !fillSig; fillSig = sig;
  r.classList.toggle('full', on); r.classList.toggle('bleed', bleed); r.style.setProperty('--full', H0 + 'px'); window.fullH = H; if (!first && window.LOBBY) resize();
};
fillScreen(); for (const t of ['resize', 'orientationchange', 'pageshow', 'focus']) addEventListener(t, fillScreen); window.visualViewport?.addEventListener('resize', fillScreen); setInterval(fillScreen, 700);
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
