/* Werkt ook zonder internet. Eigen bestanden: eerst het net (dus altijd de nieuwste versie), anders de kopie. */
const C = 'cc-6', VAST = ['./', 'index.html', 'voor.js', 'web.js', 'config.js', 'kern.js', 'cc.js', 'kempenstede.js', 'agenda.js', 'geld.js', 'rit.js', 'dossier.js', 'melden.js', 'start.js', 'logo.webp', 'merk.webp', 'icoon-192.png', 'badge.png', 'manifest.webmanifest', 'vendor/firebase.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => Promise.all(VAST.map(f => fetch(f + '?t=' + Date.now(), {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error(f); return c.put(f, r); })))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), eigen = u.origin === location.origin, letters = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (!eigen && !letters)) return;
  const bewaar = r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; };
  const oud = () => caches.match(e.request, {ignoreSearch: eigen});
  if (letters || u.pathname.includes('/vendor/')) { e.respondWith(oud().then(r => r || fetch(e.request).then(bewaar))); return; }
  e.respondWith((async () => {
    const v = new URL(u); v.searchParams.set('t', Math.floor(Date.now() / 3e4)); // GitHub Pages bewaart bestanden 10 minuten: met een wisselend adres krijg je altijd de nieuwste
    const net = fetch(v.href, {cache: 'no-store'}).then(bewaar); net.catch(() => {});
    const snel = await Promise.race([net.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]);
    return snel || await oud() || (e.request.mode === 'navigate' && await caches.match('./')) || net;
  })());
});
/* meldingen van het script CC herinneringen */
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json().data || {}; } catch {}
  e.waitUntil(registration.showNotification(m.titel || 'CC Property Group', {body: m.tekst || '', icon: 'icoon-192.png', badge: 'badge.png', tag: m.tag || undefined, lang: 'nl-BE', data: m.waar || ''}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = new URL('./' + (/^#[\w-]+$/.test(e.notification.data) ? e.notification.data : ''), location.href).href;
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(async l => { const c = l[0]; if (!c) return clients.openWindow(u); await c.focus().catch(() => {}); return c.navigate(u).catch(() => clients.openWindow(u)); }));
});
