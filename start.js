// Pornirea: bara ține ascuns meniul până sunt gata eroii care se văd, apoi numele zboară la locul lui și meniul intră în scenă.
// iPhone-ul dă voie la sunet abia după o atingere: prima, oriunde ar fi, pornește muzica
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, function f() { wake(); if (AC?.state === 'running') removeEventListener(t, f, true); }, true);
(async () => {
  const s = $('start'), bar = $('startbar'), nap = (ms = 0) => new Promise(r => requestAnimationFrame(() => setTimeout(r, ms)));
  window.booting = true; const box = $('heroes'), L = HEROES.filter((h, i) => { const q = $('h' + i); return q.offsetLeft < box.scrollLeft + box.clientWidth && q.offsetLeft + q.clientWidth > box.scrollLeft; });
  for (let i = 0; i < L.length; i++) { bar.style.width = 30 + 65 * i / L.length + '%'; await nap(); try { D3.on() && D3.warm([() => D3.man(lookOf(HEROES.indexOf(L[i])), { t: 1, mv: false, up: false, atk: 0 })]); L[i].warm = true; } catch (e) { console.warn('start', e); } }
  await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1000))]); await Promise.race([VISTA.load(), new Promise(r => setTimeout(r, 1500))]); bar.style.width = '100%'; await nap(Math.max(0, 900 - performance.now())); // numele studioului se vede măcar o clipă
  wake(); try { MX ??= mixer(AC); } catch { } await nap(); window.booting = false; music(1); await nap(); // unde e voie, muzica pornește singură; pe iPhone, la prima atingere
  try { await enter(); } catch (e) { console.warn('enter', e); } s.hidden = true;
  // harta aleasă se pregătește în spate, pe bucăți mici, cât te uiți la meniu; Play face singur ce a mai rămas
  const mi = save.map; await nap(250); for (const f of prep(mi)) { if (mode !== 'menu' || save.map !== mi) break; music(2.5); try { f(); } catch (e) { console.warn('prep', e); break; } await nap(90); }
})();
// cam o secundă: numele urcă în colț, peisajul se așază, eroii sar pe rând, panoul urcă de jos
async function enter() {
  const s = $('start'), out = { duration: 450, easing: 'ease-out', fill: 'forwards' }; s.classList.add('go'); if (calm || !s.animate) return s.animate?.([{ opacity: 1 }, { opacity: 0 }], out).finished;
  const logo = s.querySelector('b'), h1 = document.querySelector('h1'), a = logo.getBoundingClientRect(), b = h1.getBoundingClientRect(), k = parseFloat(getComputedStyle(h1).fontSize) / parseFloat(getComputedStyle(logo).fontSize);
  const up = (el, from, delay, duration = 520, easing = 'cubic-bezier(.2,.9,.3,1.25)') => el && el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { delay, duration, easing, fill: 'backwards' });
  s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, delay: 90, easing: 'ease-in-out', fill: 'both', pseudoElement: '::before' }); h1.style.visibility = 'hidden';
  $('back').animate([{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 1050, easing: 'cubic-bezier(.2,.7,.2,1)' });
  document.querySelectorAll('header>:not(h1)').forEach((q, i) => up(q, 'translateY(-26px)', 460 + i * 45, 380, 'ease-out')); const box = $('heroes'); let n = 0; HEROES.forEach((_, i) => { const q = $('h' + i), x = q.offsetLeft - box.scrollLeft; if (x + q.clientWidth > 0 && x < box.clientWidth) up(q, 'translateY(70px) scale(.8)', 260 + n++ * 70); });
  for (const i of ['hprev', 'hnext']) up($(i), 'scale(.4)', 640, 340, 'ease-out'); up(document.querySelector('.deck'), 'translateY(130px)', 300, 620, 'cubic-bezier(.2,.8,.2,1)');
  await logo.animate([{ transform: 'none' }, { transform: 'scale(1.07)', offset: .2 }, { transform: `translate(${b.left - a.left}px,${b.top + b.height / 2 - a.top - a.height * k / 2}px) scale(${k})` }], { duration: 760, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards' }).finished; h1.style.visibility = '';
}
