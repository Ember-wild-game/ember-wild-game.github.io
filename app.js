// Pornirea aplicației de iPhone. iOS poate șterge localStorage când rămâne fără spațiu,
// așa că progresul se ține și în memoria aplicației (Preferences) și se pune la loc înainte de joc.
// Din iconiță, iOS pornește pagina mai scurtă cu cât are bara cu ora și nu desenează nimic sub ea. Se întinde singur până jos (sub o secundă)
// numai dacă rădăcina cere tot timpul 100vh (vezi app.css); de aceea clasa „app” nu se scoate niciodată, iar totul se așază după mărimea dată de iOS.
const ICON = navigator.standalone === true || navigator.standalone !== undefined && matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
if (ICON) document.documentElement.classList.add('app');
{ let w = innerWidth, h = innerHeight, tries = 0; const r = document.documentElement;
  // iOS își schimbă uneori mărimea fără să anunțe: atunci se anunță de aici
  const look = () => { if (innerWidth !== w || innerHeight !== h) { w = innerWidth; h = innerHeight; dispatchEvent(new Event('resize')); } if (scrollY) scrollTo(0, 0); };
  addEventListener('resize', () => { w = innerWidth; h = innerHeight; }); for (const t of ['orientationchange', 'pageshow', 'focus']) addEventListener(t, () => { tries = 0; look(); }); window.visualViewport?.addEventListener('resize', look);
  // dacă tot e mai scurtă, un pixel în plus pentru o clipă îl face să măsoare din nou
  const short = () => { const g = (innerWidth > innerHeight ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height)) - innerHeight; return g > 0 && g < 80; };
  setInterval(() => { look(); if (ICON && tries < 12 && short()) { tries++; r.style.height = 'calc(100vh + 1px)'; setTimeout(() => { r.style.height = ''; }, 120); } }, 600); }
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
