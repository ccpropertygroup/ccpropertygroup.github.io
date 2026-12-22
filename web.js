/* Aanmelden, databank (Firestore), foto's en bestanden, downloads en de brug naar Google Agenda */
import {initializeApp, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, getDoc, getDocFromCache, Bytes} from './vendor/firebase.js';
import {config, MAIL, AGENDA, KOPIE} from './config.js';

const app = initializeApp(config);
const auth = initializeAuth(app, {persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver});
const fs = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()}), ignoreUndefinedProperties: true});
const slaap = ms => new Promise(r => setTimeout(r, ms)), login = document.getElementById('login'), lf = document.getElementById('lf');

const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');

/* ---- aanmelden ---- */
const toonLogin = t => { login.hidden = false; login.dataset.stap = 'in'; lf.textContent = t || ''; };
document.getElementById('lg').onclick = async () => {
  const p = new GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'}); lf.textContent = '';
  try { await signInWithPopup(auth, p); } catch (e) {
    if (!/cancelled|closed-by-user/.test(e?.code || '')) lf.textContent = {'auth/popup-blocked': 'Je browser hield het venster van Google tegen. Sta pop-ups toe en probeer opnieuw.', 'auth/network-request-failed': 'Geen internet. Probeer opnieuw als je verbinding hebt.', 'auth/unauthorized-domain': 'Dit webadres mag nog niet inloggen. Vraag Claude om het toe te voegen.'}[e?.code] || 'Inloggen lukte niet. Probeer opnieuw.';
  }
};
login.querySelectorAll('[data-wie]').forEach(b => b.onclick = () => { try { localStorage.setItem('cc-ik', b.dataset.wie); } catch {} login.hidden = true; geef('db', db); });
let wie = null;
onAuthStateChanged(auth, async u => {
  if (!u) { if (wie) return location.reload(); return toonLogin(lf.textContent); }
  if (await hash((u.email || '').toLowerCase()) !== MAIL) { await signOut(auth); return toonLogin(`Je koos ${u.email}. Log in met de CC-mail.`); }
  wie = u;
  let ik = ''; try { ik = localStorage.getItem('cc-ik'); } catch {}
  if (!ik) { login.hidden = false; login.dataset.stap = 'wie'; } else { login.hidden = true; geef('db', db); }
});
window.uitloggen = async () => { try { localStorage.removeItem('cc-ik'); } catch {} await signOut(auth); location.reload(); };

/* ---- databank ---- zonder internet blijft alles lokaal staan en gaat het later vanzelf door */
const later = p => { let klaar = false; p.then(() => klaar = true, e => { if (klaar === 'door') window.melding?.('Een wijziging is niet bewaard. Log opnieuw in en probeer nog eens.'); }); return Promise.race([p, slaap(navigator.onLine ? 2500 : 60).then(() => { if (!klaar) klaar = 'door'; })]); };
const db = {
  doc: p => { const r = doc(fs, p); return {set: d => later(setDoc(r, d)), update: d => later(updateDoc(r, d)), delete: () => later(deleteDoc(r)), onSnapshot: (f, e) => onSnapshot(r, f, e)}; },
  collection: c => ({onSnapshot: (f, e) => onSnapshot(collection(fs, c), f, e)})
};

/* ---- foto's en bestanden: in stukken van 900 kB in bestanden/<id>, bestanden/<id>_1, … ---- */
const STUK = 9e5, MAX = 8e6, beeld = new Map();
const assets = {
  async upload(b, o) {
    if (b.size > MAX) throw new Error('het is groter dan 8 MB. Zet het in Google Drive en plak de link.');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10), a = new Uint8Array(await b.arrayBuffer()), n = Math.ceil(a.length / STUK) || 1, type = o?.type || b.type;
    const w = [...Array(n)].map((_, i) => setDoc(doc(fs, 'bestanden', i ? id + '_' + i : id), {type, n, op: new Date().toISOString(), b: Bytes.fromUint8Array(a.slice(i * STUK, (i + 1) * STUK))}));
    const alles = Promise.all(w); alles.catch(() => {}); await Promise.race([alles, slaap(navigator.onLine ? 30000 : 300)]);
    beeld.set(id, Promise.resolve(new Blob([a], {type}))); return {id};
  },
  lees: id => haalBestand(id),
  async delete(id) { const d = await stuk(id).catch(() => null); for (let i = 0; i < (d?.n || 1); i++) deleteDoc(doc(fs, 'bestanden', i ? id + '_' + i : id)).catch(() => {}); beeld.delete(id); }
};
async function stuk(id) { const r = doc(fs, 'bestanden', id); const c = await getDocFromCache(r).catch(() => null); const s = c?.exists() ? c : await getDoc(r); if (!s.exists()) throw new Error('weg'); return s.data(); }
const haalBestand = id => { if (!beeld.has(id)) { const p = (async () => { const d = await stuk(id), r = [d]; for (let i = 1; i < d.n; i++) r.push(await stuk(id + '_' + i)); return new Blob(r.map(x => x.b.toUint8Array()), {type: d.type}); })(); p.catch(() => beeld.delete(id)); beeld.set(id, p); } return beeld.get(id); };
const adressen = new Map(), adresVan = async id => { if (!adressen.has(id)) adressen.set(id, URL.createObjectURL(await haalBestand(id))); return adressen.get(id); };
const vul = () => document.querySelectorAll('img[data-b]:not([src])').forEach(async i => { try { const a = await adresVan(i.dataset.b); i.src = a; } catch { i.alt = 'Foto niet geladen'; } });
new MutationObserver(vul).observe(document.body, {childList: true, subtree: true});
document.addEventListener('click', async e => {
  const a = e.target.closest('a[data-best]'); if (!a) return; e.preventDefault();
  try { const b = await haalBestand(a.dataset.best); if (b.type.startsWith('image/')) window.toonBeeld(await adresVan(a.dataset.best), a.dataset.naam); else bewaarBestand((a.dataset.naam || 'document').replace(/[\\/:*?"<>|]/g, ' ') + '.pdf', b); } catch { window.melding('Het bestand is nu niet bereikbaar.'); }
});
function bewaarBestand(naam, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = naam; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }

/* ---- meldingen ---- het adres van dit toestel bij Firebase, pas geladen als je meldingen aanzet */
/* elke stap heeft een grens in tijd: blijft er een hangen, dan zegt melden.js welke (laden, worker of adres) */
let ma = null;
const binnen = (p, ms, stap) => Promise.race([p, slaap(ms).then(() => { throw new Error(stap); })]);
window.meldAdres = async () => {
  const m = await binnen(import('./vendor/melding.js'), 20000, 'laden').catch(() => { throw new Error('laden'); }); if (!await binnen(m.isSupported(), 5000, 'laden')) throw new Error('kan niet');
  const w = navigator.serviceWorker, reg = await binnen(w.ready, 4000, 'worker').catch(() => binnen(w.register('sw.js', {updateViaCache: 'none'}).then(() => w.ready), 20000, 'worker')).catch(() => { throw new Error('worker'); });
  ma ||= m.getMessaging(m.initializeApp(config)); const vraag = () => binnen(m.getToken(ma, {serviceWorkerRegistration: reg}), 20000, 'adres');
  try { return await vraag(); } catch { await binnen(reg.pushManager.getSubscription().then(s => s?.unsubscribe()), 5000, 'adres').catch(() => {}); return vraag(); }
};

/* ---- Google Agenda en reservekopie, via twee Apps Scripts in het CC-account ---- */
const mcp = AGENDA ? {async callTool(_, actie, invoer) {
  if (!navigator.onLine) throw {code: 'offline'};
  const r = await fetch(/^(reservekopie|bestand|rit)$/.test(actie) ? KOPIE : AGENDA, {method: 'POST', body: JSON.stringify({token: await wie.getIdToken(), sleutel: config.apiKey, actie, invoer})}), j = await r.json();
  if (j.fout) throw {code: j.fout}; return {payload: j};
}} : null;

geef('user', {isOwner: async () => false}); geef('assets', assets); geef('downloads', {save: async o => bewaarBestand(o.filename, o.data)}); geef('mcp', mcp); geef('desktop', null);
