// Contul: progresul rămâne și dacă ștergi aplicația sau schimbi telefonul.
// Google + Firebase (planul gratuit). Cele trei valori sunt publice; cât lipsesc, butonul Google nu apare, dar copia în fișier merge.
const CLOUD = { client: '908412974106-6p2knk09ulajhrhh72dihuaihd5ie9r3.apps.googleusercontent.com', key: 'AIzaSyBEtHXNuAWN9QIZgq0fYINOP2YmH099IRI', project: 'rai-studio-69d94', ...window.CLOUD_TEST }, ACC = 'emberwild-account', cloudOn = () => /^http/.test(location.protocol) && !!(CLOUD.client && CLOUD.key && CLOUD.project);
let acc = null, syncing = false, again = false, said = '', pushT = 0; try { acc = JSON.parse(localStorage.getItem(ACC)); } catch { }
const keepAcc = () => { try { acc ? localStorage.setItem(ACC, JSON.stringify(acc)) : localStorage.removeItem(ACC); } catch { } };

/* ---------- ce se păstrează ---------- */
const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, whole = (v, m) => clamp(Math.floor(+v) || 0, 0, m);
// doar progresul, verificat; setările de sunet rămân ale fiecărui telefon
function progress(d) {
  d = plain(d); const r = { coins: whole(d.coins, 1e6), up: {}, open: whole(d.open, MAPS.length - 1), done: {}, hero: whole(d.hero, HEROES.length - 1), map: whole(d.map, MAPS.length - 1), bags: {}, skins: {}, day: dayIn(d.day) };
  for (const [k] of UPS) r.up[k] = whole(plain(d.up)[k], 10); MAPS.forEach((_, i) => { const t = +plain(d.done)[i]; if (t > 0) r.done[i] = Math.round(t); });
  for (const { id } of HEROES) { const b = plain(d.bags)[id], w = plain(d.skins)[id]; if (b) r.bags[id] = bagIn(b); if (w && typeof w === 'object') { const own = [...new Set([0, ...(Array.isArray(w.own) ? w.own : []).filter(i => SKINS[i]).map(Number)])].sort((a, b) => a - b); r.skins[id] = { own, on: own.includes(w.on) ? w.on : 0 }; } } return r;
}
// două salvări diferite: se păstrează tot ce e mai bun din amândouă
function blend(a, b) {
  const r = progress(a); b = progress(b); r.day = dayBlend(r.day, b.day); r.coins = Math.max(r.coins, b.coins); r.open = Math.max(r.open, b.open); for (const k in r.up) r.up[k] = Math.max(r.up[k], b.up[k]); for (const k in b.done) r.done[k] = Math.min(r.done[k] || 1e9, b.done[k]);
  for (const k in b.bags) r.bags[k] = r.bags[k] ? r.bags[k].map((v, i) => Math.max(v, b.bags[k][i])) : b.bags[k]; for (const k in b.skins) r.skins[k] = r.skins[k] ? { own: [...new Set([...r.skins[k].own, ...b.skins[k].own])].sort((x, y) => x - y), on: r.skins[k].on } : b.skins[k]; return r;
}
function apply(d) { save = { ...save, ...progress(d) }; store(); wd = Math.min(save.map, save.open) / 6 | 0; HEROES.forEach(h => { h.warm = false; }); drawMenu(); menuArt(); center(); }

/* ---------- Google și Firebase ---------- */
const home = () => location.origin + location.pathname.replace(/index\.html$/, ''), rnd = () => [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, '0')).join('');
function signIn() { const state = rnd(), nonce = rnd(); localStorage.setItem(ACC + '-ask', JSON.stringify({ state, nonce })); location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CLOUD.client, redirect_uri: home(), response_type: 'id_token', scope: 'openid email', state, nonce, prompt: 'select_account' }); }
async function call(url, o) { const r = await fetch(url, o), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'HTTP ' + r.status), { code: r.status }); return j; }
const post = (url, body) => call(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), idUrl = m => `https://identitytoolkit.googleapis.com/v1/accounts:${m}?key=${CLOUD.key}`;
// întoarcerea de la Google: răspunsul e în adresă, după #; se verifică și se șterge imediat din adresă
async function comeBack() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state') || !q.has('id_token') && !q.has('error')) return; history.replaceState(null, '', home()); let ask = null; try { ask = JSON.parse(localStorage.getItem(ACC + '-ask')); } catch { } localStorage.removeItem(ACC + '-ask');
  if (q.has('error')) return; try {
    const t = q.get('id_token'), me = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (!ask || ask.state !== q.get('state') || me.nonce !== ask.nonce) throw new Error('state');
    const r = await post(idUrl('signInWithIdp'), { postBody: new URLSearchParams({ id_token: t, providerId: 'google.com' }).toString(), requestUri: 'http://localhost', returnSecureToken: true }); acc = { uid: r.localId, rt: r.refreshToken, email: r.email || '', v: '', last: '' }; keepAcc(); await shown(); await sync(); cloudPanel();
  } catch (e) { console.warn('sign in', e.message); if (!acc) { await shown(); said = 'Signing in did not work. Please try again.'; if (mode === 'menu') cloudPanel(); } }
}
let tok = null; const shown = async () => { while (!$('start').hidden) await new Promise(r => setTimeout(r, 120)); };
async function token() {
  if (tok && tok.uid === acc.uid && tok.end > Date.now()) return tok.id; let r; try { r = await call('https://securetoken.googleapis.com/v1/token?key=' + CLOUD.key, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: acc.rt }) }); } catch (e) { if (e.code === 400) { acc = null; keepAcc(); said = 'Please sign in again.'; } throw e; }
  acc.rt = r.refresh_token; keepAcc(); tok = { uid: acc.uid, id: r.id_token, end: Date.now() + 5e4 * 60 }; return tok.id;
}
const docUrl = () => `https://firestore.googleapis.com/v1/projects/${CLOUD.project}/databases/(default)/documents/saves/${acc.uid}`;
// ia salvarea de pe net și o trimite pe a noastră; dacă s-a jucat pe două telefoane, le îmbină
async function sync() {
  if (!acc || !cloudOn()) return; if (syncing) { again = true; return; } syncing = true; again = false; clearTimeout(pushT); const who = acc;
  try {
    const h = { Authorization: 'Bearer ' + await token() }; let far = null; try { const r = await call(docUrl(), { headers: h, cache: 'no-store' }); far = { v: r.updateTime, d: progress(JSON.parse(r.fields.data.stringValue)) }; } catch (e) { if (e.code !== 404) throw e; } if (acc !== who) return;
    const mine = JSON.stringify(progress(save)); if (far && far.v !== acc.v) { if (mode !== 'menu') { again = true; return; } apply(!acc.v || mine !== acc.last ? blend(save, far.d) : far.d); }
    const now = JSON.stringify(progress(save)); let v = far?.v; if (!far || now !== JSON.stringify(far.d)) v = (await call(docUrl() + '?' + new URLSearchParams(far ? { 'currentDocument.updateTime': far.v } : { 'currentDocument.exists': 'false' }), { method: 'PATCH', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { data: { stringValue: now } } }) })).updateTime;
    if (acc !== who) return; acc.v = v; acc.last = now; keepAcc(); said = 'Your progress is saved online.';
  } catch (e) { console.warn('sync', e.message); if (acc) said = navigator.onLine === false ? 'No internet. Your progress will be saved online later.' : 'Could not save online yet. It will try again.'; if (e.code === 409 || /precondition/i.test(e.message)) again = true; }
  finally { syncing = false; if (again) later(8000); if (!$('veil').hidden && $('veil').cloud) cloudPanel(); }
}
const later = (ms = 5000) => { clearTimeout(pushT); if (acc) pushT = setTimeout(sync, ms); };
window.onCloud = () => { if (acc && !syncing && JSON.stringify(progress(save)) !== acc.last) later(); };
async function forget() { const old = acc; try { const id = await token(); await call(docUrl(), { method: 'DELETE', headers: { Authorization: 'Bearer ' + id } }); await post(idUrl('delete'), { idToken: id }); if (acc === old) { acc = null; tok = null; keepAcc(); } said = 'Your account and online save are deleted. This phone keeps its progress.'; } catch { said = 'Could not delete it now. Check your internet and try again.'; } cloudPanel(); }

/* ---------- copia în fișier ---------- */
async function saveCopy() {
  const f = new File([JSON.stringify({ game: 'emberwild', ...progress(save) })], 'emberwild-save.json', { type: 'application/json' }); try { if (navigator.canShare?.({ files: [f] }) && document.body.classList.contains('touch')) { await navigator.share({ files: [f] }); said = 'Copy made. Keep the file somewhere safe.'; return cloudPanel(); } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); said = 'Copy made. Keep the file somewhere safe.'; cloudPanel();
}
function loadCopy() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json,text/plain'; i.onchange = async () => { try { const f = i.files[0]; if (!f || f.size > 1e5) throw 0; const d = JSON.parse(await f.text()); if (d.game !== 'emberwild') throw 0; apply(blend(save, d)); said = 'Your progress is back.'; } catch { said = 'This file is not an Emberwild save.'; } cloudPanel(); }; i.click();
}

/* ---------- fereastra și butonul ---------- */
function cloudPanel() {
  if (mode !== 'menu') return; const on = cloudOn(), copy = [['Save a copy', saveCopy, 1], ['Load a copy', loadCopy, 1]], t = said; said = ''; let text, acts;
  if (acc && on) { text = `Signed in as ${acc.email}. ${t || 'Your progress is saved online by itself.'}`; acts = [['Done', closePanel], ['Sign out', () => { acc = null; tok = null; keepAcc(); cloudPanel(); }, 1], ['Delete account', () => { panel('Delete account?', 'This deletes your account and online save. This phone keeps its progress.', [['Keep it', cloudPanel], ['Delete', forget, 1]]); }, 1]]; }
  else { text = (t ? t + ' ' : '') + (on ? 'Sign in and your coins, maps, skins and backpack stay safe, even on a new phone.' : 'The game saves by itself on this phone. Make a copy to keep your coins, maps, skins and backpack if you delete the game or change phones.'); acts = [...(on ? [['Continue with Google', signIn]] : []), ...copy, ['Close', closePanel, 1]]; }
  panel('Your progress', text, acts); $('veil').cloud = true;
}
{ const p = panel; window.panel = (...a) => { $('veil').cloud = false; p(...a); }; const b = document.createElement('button'); b.id = 'bacc'; b.setAttribute('aria-label', 'Your progress'); b.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7.4" r="4.6"/><path d="M2.8 21.4c.5-5 4.3-7.8 9.2-7.8s8.7 2.8 9.2 7.8z"/></svg>'; b.onclick = () => { wake(); cloudPanel(); }; $('bmusic').before(b); }
addEventListener('online', () => later(500)); document.addEventListener('visibilitychange', () => { if (acc) document.hidden ? onCloud() : later(800); });
if (cloudOn()) comeBack().then(sync);
