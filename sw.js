/* De app start meteen uit de kopie op het toestel, ook zonder internet. Een paar seconden na het openen (bericht 'kijk' uit voor.js) vergelijkt
   deze worker alle eigen bestanden met het net. Is er iets veranderd, dan vervangt hij ze samen en krijgt de app het bericht 'nieuw'. */
const C = 'cc-7', EIGEN = ['./', 'index.html', 'voor.js', 'web.js', 'config.js', 'kern.js', 'cc.js', 'kempenstede.js', 'agenda.js', 'geld.js', 'rit.js', 'dossier.js', 'melden.js', 'start.js', 'manifest.webmanifest'];
const VAST = [...EIGEN, 'logo.webp', 'merk.webp', 'icoon-192.png', 'badge.png', 'letters/jost.woff2', 'letters/marcellus.woff2', 'letters/bodoni.woff2', 'vendor/firebase.js']; // VAST buiten EIGEN: enkel opnieuw geladen als C verhoogt
const vers = f => fetch(f + '?t=' + Date.now(), {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error(f); return r; }); // GitHub Pages bewaart bestanden 10 minuten: ?t= omzeilt dat
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => Promise.all(VAST.map(f => vers(f).then(r => c.put(f, r))))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), oud = await c.match(e.request, {ignoreSearch: true}) || (e.request.mode === 'navigate' && await c.match('./')); if (oud) return oud;
    const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()).catch(() => {}); return r;
  })());
});
let bezig = null;
async function kijk() {
  const c = await caches.open(C), l = await Promise.all(EIGEN.map(async f => { const r = await vers(f), k = await c.match(f); return {f, r, anders: !k || await k.text() !== await r.clone().text()}; }));
  const n = l.filter(x => x.anders); if (!n.length) return;
  await Promise.all(n.map(x => c.put(x.f, x.r))); for (const w of await clients.matchAll({type: 'window'})) w.postMessage('nieuw');
}
self.addEventListener('message', e => { if (e.data === 'kijk') e.waitUntil(bezig ||= kijk().catch(() => {}).finally(() => { bezig = null; })); });
/* meldingen van het script CC herinneringen */
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json().data || {}; } catch {}
  e.waitUntil(registration.showNotification(m.titel || 'CC Property Group', {body: m.tekst || '', icon: 'icoon-192.png', badge: 'badge.png', tag: m.tag || undefined, lang: 'nl-BE', data: m.waar || ''}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = new URL('./' + (/^#[\w-]+$/.test(e.notification.data) ? e.notification.data : ''), location.href).href;
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(async l => { const c = l[0]; if (!c) return clients.openWindow(u); await c.focus().catch(() => {}); return c.navigate(u).catch(() => clients.openWindow(u)); }));
});
